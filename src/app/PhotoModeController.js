import * as THREE from 'three';
import {
  MAX_POLAROIDS,
  PHOTO_FILTERS,
  PolaroidStore,
  buildPolaroidCaption,
  renderPolaroidCanvas,
} from '../persistence/PolaroidStore.js';
import { getVehicleDef } from '../data/vehicles/vehicle-catalog.js';
import { audio } from '../audio/AudioSystem.js';
import { eventBus } from './EventBus.js';

/**
 * 1985 Photo Mode & Saved Polaroid Gallery controller.
 * Freezes simulation time, offers a damped free-orbit camera with film stocks,
 * stamps prints onto an offscreen canvas, and persists them via PolaroidStore.
 */
export class PhotoModeController {
  constructor(app, options = {}) {
    this.app = app;
    this.store = options.store || new PolaroidStore();
    this.active = false;
    this.galleryOpen = false;
    this.dockCollapsed = false;

    this.filterId = 'natural';
    this.fov = 52;
    this.rollDeg = 0;
    this.exposure = 1.0;
    this.frameStamp = true;

    this.orbitYaw = 0;
    this.orbitPitch = 0.22;
    this.orbitDist = 6.5;
    this.targetYaw = 0;
    this.targetPitch = 0.22;
    this.targetDist = 6.5;
    this._panOffset = new THREE.Vector3();
    this._panTarget = new THREE.Vector3();

    this._savedCamPos = new THREE.Vector3();
    this._savedCamQuat = new THREE.Quaternion();
    this._savedCamFov = 58;
    this._wasPaused = false;
    this._dragging = false;
    this._lastPtrX = 0;
    this._lastPtrY = 0;
    this._keys = new Set();

    // Scratch vectors (zero GC per frame)
    this._pivot = new THREE.Vector3();
    this._desiredCam = new THREE.Vector3();
    this._lookAt = new THREE.Vector3();
    this._rollAxis = new THREE.Vector3(0, 0, 1);
    this._rollQuat = new THREE.Quaternion();

    this._dom = {};
    this._bound = false;
    this._printCount = 0;
  }

  isOpen() {
    return this.active || this.galleryOpen;
  }

  bindUI() {
    if (this._bound || typeof document === 'undefined') return;
    this._bound = true;
    this._dom = {
      root: document.getElementById('photo-mode-overlay'),
      dock: document.getElementById('photo-dock'),
      toggleDockBtn: document.getElementById('photo-toggle-dock'),
      filterRow: document.getElementById('photo-filter-row'),
      fovInput: document.getElementById('photo-fov'),
      fovVal: document.getElementById('photo-fov-val'),
      rollInput: document.getElementById('photo-roll'),
      rollVal: document.getElementById('photo-roll-val'),
      expInput: document.getElementById('photo-exposure'),
      expVal: document.getElementById('photo-exp-val'),
      stampBtn: document.getElementById('photo-stamp-toggle'),
      snapBtn: document.getElementById('photo-snap-btn'),
      galleryBtn: document.getElementById('photo-open-gallery-btn'),
      exitBtn: document.getElementById('photo-exit-btn'),
      flash: document.getElementById('photo-shutter-flash'),
      framePreview: document.getElementById('photo-frame-preview'),
      previewCaption: document.getElementById('photo-preview-caption'),
      galleryModal: document.getElementById('polaroid-gallery-modal'),
      galleryGrid: document.getElementById('polaroid-gallery-grid'),
      galleryCount: document.getElementById('polaroid-gallery-count'),
      galleryEmpty: document.getElementById('polaroid-gallery-empty'),
      galleryClose: document.getElementById('polaroid-gallery-close'),
      pausePhotoBtn: document.getElementById('pause-photo-button'),
      pauseGalleryBtn: document.getElementById('pause-gallery-button'),
    };

    if (this._dom.filterRow) {
      this._dom.filterRow.innerHTML = '';
      for (const f of PHOTO_FILTERS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'photo-filter-btn';
        btn.dataset.filterId = f.id;
        btn.textContent = f.label;
        btn.addEventListener('click', () => this.setFilter(f.id));
        this._dom.filterRow.appendChild(btn);
      }
    }

    this._dom.toggleDockBtn?.addEventListener('click', () => this.toggleDock());
    this._dom.fovInput?.addEventListener('input', (e) => {
      this.fov = Math.max(24, Math.min(90, Number(e.target.value) || 52));
      if (this._dom.fovVal) this._dom.fovVal.textContent = `${Math.round(this.fov)}°`;
    });
    this._dom.rollInput?.addEventListener('input', (e) => {
      this.rollDeg = Math.max(-25, Math.min(25, Number(e.target.value) || 0));
      if (this._dom.rollVal) this._dom.rollVal.textContent = `${Math.round(this.rollDeg)}°`;
    });
    this._dom.expInput?.addEventListener('input', (e) => {
      this.exposure = Math.max(0.65, Math.min(1.45, Number(e.target.value) || 1.0));
      if (this._dom.expVal) this._dom.expVal.textContent = `${this.exposure.toFixed(2)}`;
      this._syncPreviewStyle();
    });
    this._dom.stampBtn?.addEventListener('click', () => {
      this.frameStamp = !this.frameStamp;
      this._syncControls();
    });
    this._dom.snapBtn?.addEventListener('click', () => { void this.captureSnapshot(); });
    this._dom.galleryBtn?.addEventListener('click', () => { void this.openGallery(); });
    this._dom.exitBtn?.addEventListener('click', () => this.exit());
    this._dom.galleryClose?.addEventListener('click', () => this.closeGallery());
    this._dom.pausePhotoBtn?.addEventListener('click', () => {
      this.app?.resumeGame?.();
      this.enter();
    });
    this._dom.pauseGalleryBtn?.addEventListener('click', () => {
      void this.openGallery();
    });

    const onPtrDown = (e) => {
      if (!this.active || this.galleryOpen) return;
      if (e.target.closest?.('#photo-dock')) return;
      this._dragging = true;
      this._lastPtrX = e.clientX;
      this._lastPtrY = e.clientY;
    };
    const onPtrMove = (e) => {
      if (!this._dragging || !this.active) return;
      const dx = e.clientX - this._lastPtrX;
      const dy = e.clientY - this._lastPtrY;
      this._lastPtrX = e.clientX;
      this._lastPtrY = e.clientY;
      this.targetYaw -= dx * 0.0065;
      this.targetPitch = Math.max(-0.2, Math.min(1.15, this.targetPitch + dy * 0.0055));
    };
    const onPtrUp = () => { this._dragging = false; };
    const onWheel = (e) => {
      if (!this.active || this.galleryOpen) return;
      if (e.target.closest?.('#photo-dock')) return;
      e.preventDefault();
      this.targetDist = Math.max(2.6, Math.min(24, this.targetDist + e.deltaY * 0.01));
    };
    const onKeyDown = (e) => {
      if (!this.active || this.galleryOpen) return;
      this._keys.add(e.code);
      if (e.code === 'KeyH') this.toggleDock();
      else if (e.code === 'Escape') { e.preventDefault(); this.exit(); }
      else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); void this.captureSnapshot(); }
    };
    const onKeyUp = (e) => { this._keys.delete(e.code); };

    this._handlers = { onPtrDown, onPtrMove, onPtrUp, onWheel, onKeyDown, onKeyUp };
    window.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    void this._refreshCount();
  }

  enter() {
    if (this.active || !this.app?.renderer?.camera) return false;
    this.active = true;
    this.dockCollapsed = false;
    this._wasPaused = Boolean(this.app.paused);
    this.app.paused = true;

    const cam = this.app.renderer.camera;
    this._savedCamPos.copy(cam.position);
    this._savedCamQuat.copy(cam.quaternion);
    this._savedCamFov = cam.fov;

    const baseYaw = this.app.playerState?.inVehicle
      ? (this.app.carState?.yaw || 0)
      : (this.app.playerState?.yaw || 0);
    this.orbitYaw = baseYaw + 0.65;
    this.targetYaw = this.orbitYaw;
    this.orbitPitch = 0.2;
    this.targetPitch = 0.2;
    this.orbitDist = this.app.playerState?.inVehicle ? 6.8 : 4.2;
    this.targetDist = this.orbitDist;
    this._panOffset.set(0, 0, 0);
    this._panTarget.set(0, 0, 0);
    this.fov = 52;
    this.rollDeg = 0;

    document.body?.classList?.add('photo-mode-active');
    this._dom.root?.classList.remove('hidden');
    this._syncControls();
    this._syncPreviewStyle();
    this._updateCaption();
    eventBus.emit('photo:entered', { district: this._getCurrentDistrict() });
    return true;
  }

  exit() {
    if (!this.active) return false;
    this.active = false;
    this._dragging = false;
    this._keys.clear();

    const cam = this.app?.renderer?.camera;
    if (cam) {
      cam.position.copy(this._savedCamPos);
      cam.quaternion.copy(this._savedCamQuat);
      cam.fov = this._savedCamFov;
      cam.updateProjectionMatrix();
    }
    this.app.paused = this._wasPaused;
    document.body?.classList?.remove('photo-mode-active');
    this._dom.root?.classList.add('hidden');
    if (this.app.canvas) this.app.canvas.style.filter = '';
    eventBus.emit('photo:exited', { printCount: this._printCount });
    return true;
  }

  toggle() {
    if (this.galleryOpen) {
      this.closeGallery();
      return;
    }
    if (this.active) this.exit();
    else this.enter();
  }

  toggleDock() {
    this.dockCollapsed = !this.dockCollapsed;
    this._dom.dock?.classList.toggle('collapsed', this.dockCollapsed);
    if (this._dom.toggleDockBtn) {
      this._dom.toggleDockBtn.textContent = this.dockCollapsed ? 'Show Controls' : 'Hide Controls';
    }
  }

  setFilter(filterId) {
    this.filterId = PHOTO_FILTERS.some((f) => f.id === filterId) ? filterId : 'natural';
    this._syncControls();
    this._syncPreviewStyle();
  }

  _syncControls() {
    if (this._dom.filterRow) {
      for (const btn of this._dom.filterRow.querySelectorAll('.photo-filter-btn')) {
        const isActive = btn.dataset.filterId === this.filterId;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      }
    }
    if (this._dom.fovInput) this._dom.fovInput.value = String(Math.round(this.fov));
    if (this._dom.fovVal) this._dom.fovVal.textContent = `${Math.round(this.fov)}°`;
    if (this._dom.rollInput) this._dom.rollInput.value = String(Math.round(this.rollDeg));
    if (this._dom.rollVal) this._dom.rollVal.textContent = `${Math.round(this.rollDeg)}°`;
    if (this._dom.expInput) this._dom.expInput.value = String(this.exposure);
    if (this._dom.expVal) this._dom.expVal.textContent = `${this.exposure.toFixed(2)}`;
    if (this._dom.stampBtn) {
      this._dom.stampBtn.classList.toggle('active', this.frameStamp);
      this._dom.stampBtn.setAttribute('aria-pressed', String(this.frameStamp));
      this._dom.stampBtn.textContent = this.frameStamp ? 'Frame: On' : 'Frame: Off';
    }
    if (this._dom.framePreview) {
      this._dom.framePreview.classList.toggle('hidden', !this.frameStamp);
    }
    if (this._dom.galleryBtn) {
      this._dom.galleryBtn.textContent = `Gallery (${this._printCount})`;
    }
  }

  _syncPreviewStyle() {
    if (!this.app?.canvas) return;
    const f = PHOTO_FILTERS.find((x) => x.id === this.filterId) || PHOTO_FILTERS[0];
    this.app.canvas.style.filter = this.active ? `${f.css} brightness(${this.exposure.toFixed(2)})` : '';
  }

  _getCurrentDistrict() {
    const focus = this.app?.getFocusPosition?.();
    if (!focus) return 'Palm Mirage';
    return this.app?.districtFor?.(focus) || 'Palm Mirage';
  }

  _getCurrentVehicleLabel() {
    if (!this.app?.playerState?.inVehicle) return '';
    const id = this.app.playerCar?.userData?.defId || '';
    const def = getVehicleDef(id);
    return def?.name || '';
  }

  _getGameTimeLabel() {
    const day = Number.isFinite(this.app?.day) ? this.app.day : 0.72;
    const hours = Math.floor(((day * 24) + 6) % 24);
    const mins = Math.floor((((day * 24) + 6) % 1) * 60);
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  _updateCaption() {
    const caption = buildPolaroidCaption({
      district: this._getCurrentDistrict(),
      vehicleName: this._getCurrentVehicleLabel(),
      gameTimeLabel: this._getGameTimeLabel(),
      year: 1985,
    });
    if (this._dom.previewCaption) this._dom.previewCaption.textContent = caption;
    return caption;
  }

  update(dt) {
    if (!this.active || !this.app?.renderer?.camera) return;
    const clampedDt = Math.min(0.05, Math.max(0.001, dt || 0.016));

    // Gentle WASD / arrow camera pan relative to camera yaw
    let panX = 0;
    let panZ = 0;
    if (this._keys.has('KeyA') || this._keys.has('ArrowLeft')) panX -= 1;
    if (this._keys.has('KeyD') || this._keys.has('ArrowRight')) panX += 1;
    if (this._keys.has('KeyW') || this._keys.has('ArrowUp')) panZ += 1;
    if (this._keys.has('KeyS') || this._keys.has('ArrowDown')) panZ -= 1;
    if (panX !== 0 || panZ !== 0) {
      const spd = 6.5 * clampedDt;
      const sinY = Math.sin(this.orbitYaw);
      const cosY = Math.cos(this.orbitYaw);
      this._panTarget.x += (cosY * panX - sinY * panZ) * spd;
      this._panTarget.z += (-sinY * panX - cosY * panZ) * spd;
      this._panTarget.x = Math.max(-10, Math.min(10, this._panTarget.x));
      this._panTarget.z = Math.max(-10, Math.min(10, this._panTarget.z));
    }

    this.orbitYaw = THREE.MathUtils.damp(this.orbitYaw, this.targetYaw, 10, clampedDt);
    this.orbitPitch = THREE.MathUtils.damp(this.orbitPitch, this.targetPitch, 10, clampedDt);
    this.orbitDist = THREE.MathUtils.damp(this.orbitDist, this.targetDist, 10, clampedDt);
    this._panOffset.x = THREE.MathUtils.damp(this._panOffset.x, this._panTarget.x, 8, clampedDt);
    this._panOffset.z = THREE.MathUtils.damp(this._panOffset.z, this._panTarget.z, 8, clampedDt);

    const focus = this.app.getFocusPosition ? this.app.getFocusPosition() : this._pivot.set(0, 0, 0);
    this._pivot.set(focus.x + this._panOffset.x, (focus.y || 0) + 1.05, focus.z + this._panOffset.z);

    const cp = Math.cos(this.orbitPitch);
    const sp = Math.sin(this.orbitPitch);
    this._desiredCam.set(
      this._pivot.x + Math.sin(this.orbitYaw) * cp * this.orbitDist,
      Math.max(0.65, this._pivot.y + sp * this.orbitDist),
      this._pivot.z + Math.cos(this.orbitYaw) * cp * this.orbitDist,
    );

    const cam = this.app.renderer.camera;
    cam.position.copy(this._desiredCam);
    cam.lookAt(this._lookAt.copy(this._pivot));
    if (Math.abs(this.rollDeg) > 0.05) {
      this._rollQuat.setFromAxisAngle(this._rollAxis, THREE.MathUtils.degToRad(this.rollDeg));
      cam.quaternion.multiply(this._rollQuat);
    }
    if (Math.abs(cam.fov - this.fov) > 0.1) {
      cam.fov = THREE.MathUtils.damp(cam.fov, this.fov, 10, clampedDt);
      cam.updateProjectionMatrix();
    }
  }

  async captureSnapshot() {
    if (!this.app?.canvas || !this.app?.renderer) return null;
    // Trigger one clean synchronous frame before reading WebGL buffer
    if (typeof this.app.renderer.render === 'function') {
      this.app.renderer.render();
    }
    const caption = this._updateCaption();
    const outCanvas = renderPolaroidCanvas(this.app.canvas, {
      filterId: this.filterId,
      exposure: this.exposure,
      frameStamp: this.frameStamp,
      caption,
    });
    if (!outCanvas) return null;
    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.82);

    this._triggerShutterFlash();
    audio.playBeep(980, 'square', 0.05);

    const res = await this.store.savePrint({
      dataUrl,
      caption,
      district: this._getCurrentDistrict(),
      vehicleName: this._getCurrentVehicleLabel(),
      filterId: this.filterId,
      gameTimeLabel: this._getGameTimeLabel(),
      timestampMs: Date.now(),
    });
    this._printCount = res.count || 0;
    this._syncControls();
    eventBus.emit('photo:captured', {
      id: res.record?.id || '',
      filterId: this.filterId,
      count: this._printCount,
    });
    const evictNote = res.evicted > 0 ? ' (oldest replaced)' : '';
    this.app.hud?.toast?.(`Snapshot saved · ${this._printCount}/${MAX_POLAROIDS}${evictNote}`);
    return res;
  }

  _triggerShutterFlash() {
    const el = this._dom.flash;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.classList.remove('active');
    void el.offsetWidth;
    el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), 190);
  }

  async _refreshCount() {
    this._printCount = await this.store.getCount();
    this._syncControls();
  }

  async openGallery() {
    this.galleryOpen = true;
    this._dom.galleryModal?.classList.remove('hidden');
    await this.renderGallery();
  }

  closeGallery() {
    this.galleryOpen = false;
    this._dom.galleryModal?.classList.add('hidden');
  }

  async renderGallery() {
    const prints = await this.store.list();
    this._printCount = prints.length;
    this._syncControls();
    if (this._dom.galleryCount) {
      this._dom.galleryCount.textContent = `${prints.length} / ${MAX_POLAROIDS} prints`;
    }
    if (this._dom.galleryEmpty) {
      this._dom.galleryEmpty.classList.toggle('hidden', prints.length > 0);
    }
    const grid = this._dom.galleryGrid;
    if (!grid) return;
    grid.innerHTML = '';

    for (const p of prints) {
      const card = document.createElement('article');
      card.className = 'polaroid-card';

      const img = document.createElement('img');
      img.src = p.dataUrl;
      img.alt = p.caption || 'Palm Mirage snapshot';
      img.referrerPolicy = 'no-referrer';
      img.className = 'polaroid-card-img';

      const cap = document.createElement('div');
      cap.className = 'polaroid-card-caption';
      cap.textContent = p.caption || 'Palm Mirage · 1985';

      const actions = document.createElement('div');
      actions.className = 'polaroid-card-actions';

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'polaroid-action-btn';
      dlBtn.textContent = 'Download';
      dlBtn.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = p.dataUrl;
        a.download = `palm-mirage-${String(p.district || 'snap').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'polaroid-action-btn danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        await this.store.deletePrint(p.id);
        eventBus.emit('photo:deleted', { id: p.id });
        await this.renderGallery();
      });

      actions.append(dlBtn, delBtn);
      card.append(img, cap, actions);
      grid.appendChild(card);
    }
  }

  dispose() {
    if (this.active) this.exit();
    if (this._handlers) {
      window.removeEventListener('pointerdown', this._handlers.onPtrDown);
      window.removeEventListener('pointermove', this._handlers.onPtrMove);
      window.removeEventListener('pointerup', this._handlers.onPtrUp);
      window.removeEventListener('wheel', this._handlers.onWheel);
      window.removeEventListener('keydown', this._handlers.onKeyDown);
      window.removeEventListener('keyup', this._handlers.onKeyUp);
      this._handlers = null;
    }
    this._bound = false;
  }
}
