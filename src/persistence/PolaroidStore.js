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
  { id: 'ektachrome', label: 'Ektachrome 64', css: 'contrast(1.15) saturate(1.22) hue-rotate(-10deg) brightness(1.02)', tint: 'rgba(95,185,255,0.08)', grain: 0.05, vignette: 0.2 },
  { id: 'polaroid600', label: 'Polaroid 600', css: 'contrast(0.95) saturate(1.12) sepia(0.22) brightness(1.05)', tint: 'rgba(255,214,158,0.1)', grain: 0.08, vignette: 0.26 },
  { id: 'mirage', label: 'Mirage Neon', css: 'contrast(1.16) saturate(1.38) hue-rotate(-8deg)', tint: 'rgba(255,80,155,0.09)', grain: 0.04, vignette: 0.28 },
  { id: 'vhs', label: 'VHS Sunset', css: 'contrast(1.08) saturate(1.2) sepia(0.24)', tint: 'rgba(255,140,80,0.12)', grain: 0.1, vignette: 0.32 },
  { id: 'super8', label: 'Super 8 Home', css: 'contrast(1.12) saturate(1.16) sepia(0.32) brightness(0.98)', tint: 'rgba(255,168,88,0.11)', grain: 0.14, vignette: 0.44 },
  { id: 'noir', label: 'Noir Vice', css: 'grayscale(1) contrast(1.32) brightness(0.96)', tint: 'rgba(18,26,38,0.12)', grain: 0.09, vignette: 0.42 },
]);

export const PHOTO_GRAIN_LEVELS = Object.freeze([
  { id: 'off', label: 'Off', amount: 0 },
  { id: 'fine', label: 'Fine', amount: 0.06 },
  { id: 'classic', label: 'Classic', amount: 0.14 },
  { id: 'heavy', label: 'Heavy', amount: 0.24 },
]);

export const PHOTO_FRAME_STYLES = Object.freeze([
  { id: 'cream', label: 'Cream', bg: '#f5f1e8', border: '#e7dfd0', ink: '#25211c', brand: '#8b5e4b' },
  { id: 'vice-pink', label: 'Vice Pink', bg: '#f8d7e6', border: '#eab6cf', ink: '#3b0f26', brand: '#be185d' },
  { id: 'midnight', label: 'Midnight', bg: '#141923', border: '#2a3345', ink: '#f1f5f9', brand: '#2dd4bf' },
  { id: 'sunset-gold', label: 'Gold', bg: '#f2dfba', border: '#dcc192', ink: '#3c260d', brand: '#b45309' },
]);

export function getPhotoFilter(filterId) {
  return PHOTO_FILTERS.find((f) => f.id === filterId) || PHOTO_FILTERS[0];
}

export function getPhotoGrainLevel(grainId) {
  return PHOTO_GRAIN_LEVELS.find((g) => g.id === grainId) || PHOTO_GRAIN_LEVELS[0];
}

export function getPhotoFrameStyle(frameStyleId) {
  return PHOTO_FRAME_STYLES.find((s) => s.id === frameStyleId) || PHOTO_FRAME_STYLES[0];
}

export function sanitizeCaption(text, fallback = 'Palm Mirage · 1985') {
  const cleaned = String(text ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 64);
  return cleaned || fallback;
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
  grainId = 'auto',
  frameStyleId = 'cream',
  exposure = 1.0,
  vignette = null,
  frameStamp = true,
  postcardStamp = false,
  caption = 'Palm Mirage · 1985',
} = {}) {
  if (typeof document === 'undefined' || !sourceCanvas) return null;
  const filter = getPhotoFilter(filterId);
  const frameStyle = getPhotoFrameStyle(frameStyleId);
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
    // Styled instant-film cardstock backing
    ctx.fillStyle = frameStyle.bg;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.fillStyle = frameStyle.border;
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

  const resolvedVig = vignette !== null && Number.isFinite(Number(vignette))
    ? Math.max(0, Math.min(0.75, Number(vignette)))
    : (filter.vignette || 0);
  if (resolvedVig > 0) {
    const grad = ctx.createRadialGradient(
      padX + width * 0.5,
      padTop + height * 0.5,
      Math.min(width, height) * 0.28,
      padX + width * 0.5,
      padTop + height * 0.5,
      Math.max(width, height) * 0.68,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(8,10,16,${resolvedVig})`);
    ctx.fillStyle = grad;
    ctx.fillRect(padX, padTop, width, height);
  }

  if (filter.id === 'vhs') {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = padTop; y < padTop + height; y += 4) {
      ctx.fillRect(padX, y, width, 1);
    }
  }

  if (filter.id === 'super8') {
    ctx.strokeStyle = 'rgba(18,12,8,0.52)';
    ctx.lineWidth = 22;
    ctx.strokeRect(padX, padTop, width, height);
    ctx.fillStyle = 'rgba(255,205,130,0.06)';
    ctx.fillRect(padX, padTop, 28, height);
  }

  const resolvedGrain = grainId === 'auto'
    ? (filter.grain || 0)
    : getPhotoGrainLevel(grainId).amount;
  if (resolvedGrain > 0) {
    const speckleCount = Math.min(2600, Math.round(resolvedGrain * 9000));
    let seed = (width * 31 + height * 17 + filter.id.length * 131) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const alpha = Math.min(0.28, resolvedGrain * 1.15);
    for (let i = 0; i < speckleCount; i += 1) {
      const gx = padX + rand() * width;
      const gy = padTop + rand() * height;
      const light = rand() > 0.48;
      ctx.fillStyle = light ? `rgba(255,248,230,${alpha.toFixed(3)})` : `rgba(12,10,14,${alpha.toFixed(3)})`;
      ctx.fillRect(gx, gy, rand() > 0.78 ? 2 : 1, rand() > 0.78 ? 2 : 1);
    }
  }
  if (postcardStamp) {
    ctx.save();
    ctx.translate(padX + width - 92, padTop + 72);
    ctx.rotate(-0.14);
    ctx.strokeStyle = 'rgba(255,95,143,0.88)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(253,224,71,0.78)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 41, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,241,215,0.94)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 12px "DM Mono", monospace';
    ctx.fillText('PALM MIRAGE', 0, -11);
    ctx.font = '700 18px "DM Mono", monospace';
    ctx.fillStyle = 'rgba(255,95,143,0.95)';
    ctx.fillText('1985', 0, 6);
    ctx.font = '600 9px "DM Mono", monospace';
    ctx.fillStyle = 'rgba(253,224,71,0.92)';
    ctx.fillText('AIR MAIL', 0, 22);
    ctx.restore();
  }
  ctx.restore();

  if (frameStamp) {
    ctx.fillStyle = frameStyle.ink;
    ctx.font = '600 22px "DM Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(sanitizeCaption(caption), padX + 4, padTop + height + padBottom * 0.52, width - 160);
    ctx.fillStyle = frameStyle.brand;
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
