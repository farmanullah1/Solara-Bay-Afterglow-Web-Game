/**
 * Client-side 1985 Polaroid Snapshot Store backed by IndexedDB with safe
 * in-memory fallback when IndexedDB is unavailable (e.g. headless/tests).
 */

export const MAX_POLAROIDS = 18;
const DB_NAME = 'palm-mirage-polaroids';
const DB_VERSION = 1;
const STORE_NAME = 'prints';

export const PHOTO_FILTERS = Object.freeze([
  { id: 'natural', label: 'Natural 85', css: 'contrast(1.04) saturate(1.08)', tint: null, grain: 0.03, vignette: 0.14 },
  { id: 'kodachrome', label: 'Kodachrome', css: 'contrast(1.18) saturate(1.26) sepia(0.14)', tint: 'rgba(255,190,115,0.08)', grain: 0.06, vignette: 0.24 },
  { id: 'mirage', label: 'Mirage Neon', css: 'contrast(1.16) saturate(1.38) hue-rotate(-8deg)', tint: 'rgba(255,80,155,0.09)', grain: 0.04, vignette: 0.28 },
  { id: 'vhs', label: 'VHS Sunset', css: 'contrast(1.08) saturate(1.2) sepia(0.24)', tint: 'rgba(255,140,80,0.12)', grain: 0.1, vignette: 0.32 },
  { id: 'noir', label: 'Noir Vice', css: 'grayscale(1) contrast(1.32) brightness(0.96)', tint: 'rgba(18,26,38,0.12)', grain: 0.09, vignette: 0.42 },
]);

export function getPhotoFilter(filterId) {
  return PHOTO_FILTERS.find((f) => f.id === filterId) || PHOTO_FILTERS[0];
}

export function buildPolaroidCaption({ district = 'Palm Mirage', vehicleName = '', gameTimeLabel = '18:00', year = 1985 } = {}) {
  const cleanDistrict = String(district || 'Palm Mirage').trim() || 'Palm Mirage';
  const parts = [cleanDistrict];
  const cleanVeh = String(vehicleName || '').trim();
  if (cleanVeh) parts.push(cleanVeh);
  parts.push(String(gameTimeLabel || '18:00'));
  parts.push(String(year));
  return parts.join(' · ');
}

export function enforcePrintCap(prints, max = MAX_POLAROIDS) {
  const sorted = [...prints].sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  return sorted.slice(0, Math.max(1, max));
}

export function renderPolaroidCanvas(sourceCanvas, {
  width = 960,
  height = 540,
  filterId = 'natural',
  exposure = 1.0,
  frameStamp = true,
  caption = 'Palm Mirage · 1985',
} = {}) {
  if (typeof document === 'undefined' || !sourceCanvas) return null;
  const filter = getPhotoFilter(filterId);
  const exp = Math.max(0.65, Math.min(1.45, Number(exposure) || 1.0));
  const padX = frameStamp ? 34 : 0;
  const padTop = frameStamp ? 30 : 0;
  const padBottom = frameStamp ? 86 : 0;

  const out = document.createElement('canvas');
  out.width = width + padX * 2;
  out.height = height + padTop + padBottom;
  const ctx = out.getContext('2d');
  if (!ctx) return null;

  if (frameStamp) {
    // Classic warm instant-film cardstock backing
    ctx.fillStyle = '#f5f1e8';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.fillStyle = '#e7dfd0';
    ctx.fillRect(padX - 2, padTop - 2, width + 4, height + 4);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, padTop, width, height);
  ctx.clip();

  // Letterbox/cover-fit source frame cleanly
  const sw = sourceCanvas.width || width;
  const sh = sourceCanvas.height || height;
  const scale = Math.max(width / sw, height / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = padX + (width - dw) * 0.5;
  const dy = padTop + (height - dh) * 0.5;

  if (typeof ctx.filter === 'string') {
    ctx.filter = `${filter.css} brightness(${exp.toFixed(2)})`;
  }
  ctx.drawImage(sourceCanvas, dx, dy, dw, dh);
  if (typeof ctx.filter === 'string') ctx.filter = 'none';

  if (filter.tint) {
    ctx.fillStyle = filter.tint;
    ctx.fillRect(padX, padTop, width, height);
  }

  if (filter.vignette > 0) {
    const grad = ctx.createRadialGradient(
      padX + width * 0.5,
      padTop + height * 0.5,
      Math.min(width, height) * 0.28,
      padX + width * 0.5,
      padTop + height * 0.5,
      Math.max(width, height) * 0.68,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(8,10,16,${filter.vignette})`);
    ctx.fillStyle = grad;
    ctx.fillRect(padX, padTop, width, height);
  }

  if (filter.id === 'vhs') {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = padTop; y < padTop + height; y += 4) {
      ctx.fillRect(padX, y, width, 1);
    }
  }
  ctx.restore();

  if (frameStamp) {
    ctx.fillStyle = '#25211c';
    ctx.font = '600 22px "DM Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(caption, padX + 4, padTop + height + padBottom * 0.52, width - 160);
    ctx.fillStyle = '#8b5e4b';
    ctx.font = '700 14px "DM Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('PALM MIRAGE 85', padX + width - 4, padTop + height + padBottom * 0.52);
  }

  return out;
}

export class PolaroidStore {
  constructor(options = {}) {
    this.maxPrints = Math.max(1, Number(options.maxPrints) || MAX_POLAROIDS);
    this._memory = [];
    this._db = null;
    this._useMemory = typeof indexedDB === 'undefined';
  }

  async init() {
    if (this._useMemory) return false;
    if (this._db) return true;
    try {
      this._db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      });
      return true;
    } catch {
      this._useMemory = true;
      return false;
    }
  }

  async list() {
    await this.init();
    if (this._useMemory || !this._db) {
      return [...this._memory].sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
    }
    try {
      const items = await new Promise((resolve, reject) => {
        const tx = this._db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => reject(req.error);
      });
      return items.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
    } catch {
      return [...this._memory].sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
    }
  }

  async getCount() {
    const items = await this.list();
    return items.length;
  }

  async savePrint(record) {
    if (!record || typeof record !== 'object' || !record.dataUrl) {
      return { saved: false, evicted: 0, count: 0 };
    }
    const clean = {
      id: String(record.id || `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
      dataUrl: String(record.dataUrl),
      caption: String(record.caption || 'Palm Mirage · 1985'),
      district: String(record.district || 'Palm Mirage'),
      vehicleName: String(record.vehicleName || ''),
      filterId: String(record.filterId || 'natural'),
      gameTimeLabel: String(record.gameTimeLabel || '18:00'),
      timestampMs: Number.isFinite(record.timestampMs) ? record.timestampMs : Date.now(),
    };

    await this.init();
    if (this._useMemory || !this._db) {
      const prevCount = this._memory.length;
      this._memory.push(clean);
      this._memory = enforcePrintCap(this._memory, this.maxPrints);
      return {
        saved: true,
        record: clean,
        evicted: Math.max(0, prevCount + 1 - this._memory.length),
        count: this._memory.length,
      };
    }

    try {
      const existing = await this.list();
      const evictedIds = [];
      if (existing.length >= this.maxPrints) {
        const overflow = existing.slice(this.maxPrints - 1);
        for (const item of overflow) evictedIds.push(item.id);
      }
      await new Promise((resolve, reject) => {
        const tx = this._db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const id of evictedIds) store.delete(id);
        store.put(clean);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return {
        saved: true,
        record: clean,
        evicted: evictedIds.length,
        count: Math.min(this.maxPrints, existing.length + 1),
      };
    } catch {
      this._useMemory = true;
      this._memory.push(clean);
      this._memory = enforcePrintCap(this._memory, this.maxPrints);
      return { saved: true, record: clean, evicted: 0, count: this._memory.length };
    }
  }

  async deletePrint(id) {
    if (!id) return false;
    await this.init();
    if (this._useMemory || !this._db) {
      const before = this._memory.length;
      this._memory = this._memory.filter((p) => p.id !== id);
      return this._memory.length < before;
    }
    try {
      await new Promise((resolve, reject) => {
        const tx = this._db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch {
      return false;
    }
  }

  async clear() {
    await this.init();
    this._memory = [];
    if (this._useMemory || !this._db) return;
    try {
      await new Promise((resolve, reject) => {
        const tx = this._db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore cleanup failures
    }
  }
}
