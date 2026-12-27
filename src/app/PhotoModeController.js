import * as THREE from 'three';
import {
  MAX_POLAROIDS,
  PHOTO_FILTERS,
  PHOTO_GRAIN_LEVELS,
  PHOTO_FRAME_STYLES,
  PolaroidStore,
  buildPolaroidCaption,
  getPhotoFilter,
  getPhotoFrameStyle,
  getPhotoGrainLevel,
  renderPolaroidCanvas,
  sanitizeCaption,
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
    this.dockTab = 'look';

    this.filterId = 'natural';
    this.grainId = 'classic';
    this.frameStyleId = 'cream';
    this.customCaption = '';
    this.previewTimeId = 'live';
    this.previewWeatherId = 'live';
    this.galleryFilterStock = 'all';
    this.galleryFilterDistrict = 'all';
    this.fov = 52;
    this.rollDeg = 0;
    this.exposure = 1.0;
    this.vignette = null; // null = film stock default, else 0..0.75
    this.gallerySortMode = 'newest'; // newest | district | stock
    this.frameStamp = true;
    this.gridMode = 'off'; // off | thirds | golden
    this.postcardStamp = false;
    this._slideshowTimer = null;
    this._slideshowIndex = 0;
    this._slideshowPaused = false;
    this._slideshowPrints = [];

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
    this._savedGameSeconds = null;
    this._savedWeather = null;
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
      grainRow: document.getElementById('photo-grain-row'),
      frameRow: document.getElementById('photo-frame-row'),
      timeRow: document.getElementById('photo-time-row'),
      weatherRow: document.getElementById('photo-weather-row'),
      captionInput: document.getElementById('photo-caption-input'),
      grainOverlay: document.getElementById('photo-grain-overlay'),
      fovInput: document.getElementById('photo-fov'),
      fovVal: document.getElementById('photo-fov-val'),
      rollInput: document.getElementById('photo-roll'),
      rollVal: document.getElementById('photo-roll-val'),
      expInput: document.getElementById('photo-exposure'),
      expVal: document.getElementById('photo-exp-val'),
      vigInput: document.getElementById('photo-vignette'),
      vigVal: document.getElementById('photo-vig-val'),
      vigOverlay: document.getElementById('photo-vignette-overlay'),
      stampBtn: document.getElementById('photo-stamp-toggle'),
      postcardBtn: document.getElementById('photo-postcard-toggle'),
      gridRow: document.getElementById('photo-grid-row'),
      gridOverlay: document.getElementById('photo-grid-overlay'),
      postcardPreview: document.getElementById('photo-postcard-preview'),
      snapBtn: document.getElementById('photo-snap-btn'),
      resetBtn: document.getElementById('photo-reset-btn'),
      galleryBtn: document.getElementById('photo-open-gallery-btn'),
      exitBtn: document.getElementById('photo-exit-btn'),
      flash: document.getElementById('photo-shutter-flash'),
      framePreview: document.getElementById('photo-frame-preview'),
      previewCaption: document.getElementById('photo-preview-caption'),
      galleryModal: document.getElementById('polaroid-gallery-modal'),
      galleryFilters: document.getElementById('polaroid-gallery-filters'),
      galleryGrid: document.getElementById('polaroid-gallery-grid'),
      galleryCount: document.getElementById('polaroid-gallery-count'),
      galleryEmpty: document.getElementById('polaroid-gallery-empty'),
      galleryClose: document.getElementById('polaroid-gallery-close'),
      gallerySortBtn: document.getElementById('polaroid-sort-btn'),
      slideshowBtn: document.getElementById('polaroid-slideshow-btn'),
      slideshowPrevBtn: document.getElementById('polaroid-prev-btn'),
      slideshowPauseBtn: document.getElementById('polaroid-pause-btn'),
      slideshowNextBtn: document.getElementById('polaroid-next-btn'),
      slideshowStage: document.getElementById('polaroid-slideshow-stage'),
      slideshowImg: document.getElementById('polaroid-slideshow-img'),
      slideshowCap: document.getElementById('polaroid-slideshow-caption'),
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

    if (this._dom.grainRow) {
      this._dom.grainRow.innerHTML = '';
      const label = document.createElement('span');
      label.className = 'photo-grain-label';
      label.textContent = 'Grain';
      this._dom.grainRow.appendChild(label);
      for (const g of PHOTO_GRAIN_LEVELS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'photo-grain-btn';
        btn.dataset.grainId = g.id;
        btn.textContent = g.label;
        btn.addEventListener('click', () => this.setGrain(g.id));
        this._dom.grainRow.appendChild(btn);
      }
    }

    if (this._dom.frameRow) {
      this._dom.frameRow.innerHTML = '';
      const label = document.createElement('span');
      label.className = 'photo-grain-label';
      label.textContent = 'Frame';
      this._dom.frameRow.appendChild(label);
      for (const s of PHOTO_FRAME_STYLES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'photo-grain-btn';
        btn.dataset.frameStyleId = s.id;
        btn.textContent = s.label;
        btn.addEventListener('click', () => this.setFrameStyle(s.id));
        this._dom.frameRow.appendChild(btn);
      }
    }

    if (this._dom.timeRow) {
      this._dom.timeRow.innerHTML = '';
      const label = document.createElement('span');
      label.className = 'photo-grain-label';
      label.textContent = 'Time';
      this._dom.timeRow.appendChild(label);
      const timePresets = [
        { id: 'live', label: 'Live' },
        { id: 'dawn', label: 'Dawn' },
        { id: 'noon', label: 'Noon' },
        { id: 'sunset', label: 'Sunset' },
        { id: 'midnight', label: 'Night' },
      ];
      for (const t of timePresets) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'photo-grain-btn';
        btn.dataset.timeId = t.id;
        btn.textContent = t.label;
        btn.addEventListener('click', () => this.setPreviewTime(t.id));
        this._dom.timeRow.appendChild(btn);
      }
    }

    if (this._dom.weatherRow) {
      this._dom.weatherRow.innerHTML = '';
      const label = document.createElement('span');
      label.className = 'photo-grain-label';
      label.textContent = 'Sky';
      this._dom.weatherRow.appendChild(label);
      const weatherPresets = [
        { id: 'live', label: 'Live' },
        { id: 'clear', label: 'Clear' },
        { id: 'rain', label: 'Rain' },
        { id: 'storm', label: 'Storm' },
      ];
      for (const w of weatherPresets) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'photo-grain-btn';
        btn.dataset.weatherId = w.id;
        btn.textContent = w.label;
        btn.addEventListener('click', () => this.setPreviewWeather(w.id));
        this._dom.weatherRow.appendChild(btn);
      }
    }

    this._dom.captionInput?.addEventListener('input', (e) => {
      this.customCaption = String(e.target.value || '').slice(0, 64);
      this._updateCaption();
    });

    this._dom.toggleDockBtn?.addEventListener('click', () => this.toggleDock());
    if (this._dom.dock) {
      for (const tabBtn of this._dom.dock.querySelectorAll('[data-photo-tab]')) {
        tabBtn.addEventListener('click', () => {
          this.setDockTab(tabBtn.dataset.photoTab);
          if (this.dockCollapsed) this.toggleDock();
        });
      }
      this.setDockTab(this.dockTab);
    }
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
    this._dom.vigInput?.addEventListener('input', (e) => {
      this.vignette = Math.max(0, Math.min(0.75, Number(e.target.value) || 0));
      if (this._dom.vigVal) this._dom.vigVal.textContent = `${Math.round(this.vignette * 100)}%`;
      this._syncPreviewStyle();
    });
    this._dom.gallerySortBtn?.addEventListener('click', () => {
      this.cycleGallerySort();
    });
    if (this._dom.gridRow) {
      this._dom.gridRow.innerHTML = '';
      const label = document.createElement('span');
      label.className = 'photo-grain-label';
      label.textContent = 'Grid';
      this._dom.gridRow.appendChild(label);
      for (const mode of [{ id: 'off', label: 'Off' }, { id: 'thirds', label: '3×3' }, { id: 'golden', label: 'Golden' }]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'photo-grain-btn';
        btn.dataset.gridMode = mode.id;
        btn.textContent = mode.label;
        btn.addEventListener('click', () => this.setGridMode(mode.id));
        this._dom.gridRow.appendChild(btn);
      }
    }

    this._dom.stampBtn?.addEventListener('click', () => {
      this.frameStamp = !this.frameStamp;
      this._syncControls();
    });
    this._dom.postcardBtn?.addEventListener('click', () => {
      this.postcardStamp = !this.postcardStamp;
      this._syncControls();
      this._syncPreviewStyle();
    });
    this._dom.slideshowBtn?.addEventListener('click', () => this.toggleSlideshow());
    this._dom.slideshowPrevBtn?.addEventListener('click', () => this.stepSlideshow(-1));
    this._dom.slideshowPauseBtn?.addEventListener('click', () => this.toggleSlideshowPause());
    this._dom.slideshowNextBtn?.addEventListener('click', () => this.stepSlideshow(1));
    this._dom.snapBtn?.addEventListener('click', () => { void this.captureSnapshot(); });
    this._dom.resetBtn?.addEventListener('click', () => this.resetAdjustments());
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
      if (this.galleryOpen && this._slideshowPrints.length && this._slideshowActive()) {
        if (e.code === 'ArrowRight') { e.preventDefault(); this.stepSlideshow(1); return; }
        if (e.code === 'ArrowLeft') { e.preventDefault(); this.stepSlideshow(-1); return; }
        if (e.code === 'Space') { e.preventDefault(); this.toggleSlideshowPause(); return; }
      }
      if (!this.active || this.galleryOpen) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.code === 'Escape') e.target.blur();
        return;
      }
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
    this._savedGameSeconds = Number.isFinite(this.app.gameSeconds) ? this.app.gameSeconds : null;
    this._savedWeather = this.app.weather?.getWeather?.() || null;
    this.previewTimeId = 'live';
    this.previewWeatherId = 'live';
    this.customCaption = '';
    if (this._dom.captionInput) this._dom.captionInput.value = '';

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

    if (typeof document !== 'undefined') {
      document.body?.classList?.add('photo-mode-active');
    }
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
    if (this._savedGameSeconds !== null) {
      this.app.gameSeconds = this._savedGameSeconds;
      this._savedGameSeconds = null;
    }
    if (this._savedWeather && this.app.weather?.setWeather) {
      this.app.weather.setWeather(this._savedWeather);
      this._savedWeather = null;
    }
    this.previewTimeId = 'live';
    this.previewWeatherId = 'live';
    this.app.paused = this._wasPaused;
    if (typeof document !== 'undefined') {
      document.body?.classList?.remove('photo-mode-active');
    }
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

  setDockTab(tabId = 'look') {
    const valid = tabId === 'scene' || tabId === 'frame' ? tabId : 'look';
    this.dockTab = valid;
    const dock = this._dom.dock || (typeof document !== 'undefined' ? document.getElementById('photo-dock') : null);
    if (!dock) return valid;
    for (const btn of dock.querySelectorAll('[data-photo-tab]')) {
      const isActive = btn.dataset.photoTab === valid;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    }
    for (const panel of dock.querySelectorAll('[data-photo-panel]')) {
      panel.classList.toggle('hidden', panel.dataset.photoPanel !== valid);
    }
    return valid;
  }

  setFilter(filterId) {
    this.filterId = PHOTO_FILTERS.some((f) => f.id === filterId) ? filterId : 'natural';
    this._syncControls();
    this._syncPreviewStyle();
  }

  setGrain(grainId) {
    this.grainId = PHOTO_GRAIN_LEVELS.some((g) => g.id === grainId) ? grainId : 'off';
    this._syncControls();
    this._syncPreviewStyle();
  }

  setFrameStyle(frameStyleId) {
    this.frameStyleId = PHOTO_FRAME_STYLES.some((s) => s.id === frameStyleId) ? frameStyleId : 'cream';
    this._syncControls();
    this._syncPreviewStyle();
  }

  resetAdjustments() {
    this.filterId = 'natural';
    this.grainId = 'classic';
    this.frameStyleId = 'cream';
    this.fov = 52;
    this.rollDeg = 0;
    this.exposure = 1.0;
    this.vignette = null;
    this.gridMode = 'off';
    this.postcardStamp = false;
    this.setPreviewTime('live');
    this.setPreviewWeather('live');
    this._syncControls();
    this._syncPreviewStyle();
    this._updateCaption();
    return true;
  }

  setPreviewTime(timeId) {
    const map = { dawn: 6.5 * 3600, noon: 12.5 * 3600, sunset: 18.25 * 3600, midnight: 23.5 * 3600 };
    this.previewTimeId = timeId in map ? timeId : 'live';
    if (this.previewTimeId === 'live' && this._savedGameSeconds !== null) {
      this.app.gameSeconds = this._savedGameSeconds;
    } else if (this.previewTimeId in map) {
      this.app.gameSeconds = map[this.previewTimeId];
    }
    this.app?.updateWorldLighting?.(0.016);
    this._syncControls();
    this._updateCaption();
  }

  setPreviewWeather(weatherId) {
    const allowed = ['live', 'clear', 'rain', 'storm'];
    this.previewWeatherId = allowed.includes(weatherId) ? weatherId : 'live';
    if (this.app?.weather?.setWeather) {
      if (this.previewWeatherId === 'live' && this._savedWeather) {
        this.app.weather.setWeather(this._savedWeather);
      } else if (this.previewWeatherId !== 'live') {
        this.app.weather.setWeather(this.previewWeatherId);
      }
      this.app.weather.update?.(0.05, this.app.getFocusPosition?.());
    }
    this.app?.updateWorldLighting?.(0.016);
    this._syncControls();
  }

  setGridMode(mode) {
    this.gridMode = ['off', 'thirds', 'golden'].includes(mode) ? mode : 'off';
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
    if (this._dom.grainRow) {
      for (const btn of this._dom.grainRow.querySelectorAll('.photo-grain-btn')) {
        const isActive = btn.dataset.grainId === this.grainId;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      }
    }
    if (this._dom.frameRow) {
      for (const btn of this._dom.frameRow.querySelectorAll('.photo-grain-btn')) {
        const isActive = btn.dataset.frameStyleId === this.frameStyleId;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      }
    }
    if (this._dom.timeRow) {
      for (const btn of this._dom.timeRow.querySelectorAll('.photo-grain-btn')) {
        const isActive = btn.dataset.timeId === this.previewTimeId;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      }
    }
    if (this._dom.weatherRow) {
      for (const btn of this._dom.weatherRow.querySelectorAll('.photo-grain-btn')) {
        const isActive = btn.dataset.weatherId === this.previewWeatherId;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      }
    }
    if (this._dom.gridRow) {
      for (const btn of this._dom.gridRow.querySelectorAll('.photo-grain-btn')) {
        const isActive = btn.dataset.gridMode === this.gridMode;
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
    if (this._dom.vigInput) {
      const f = PHOTO_FILTERS.find((x) => x.id === this.filterId) || PHOTO_FILTERS[0];
      const v = this.vignette !== null ? this.vignette : (f.vignette || 0);
      this._dom.vigInput.value = String(v);
      if (this._dom.vigVal) this._dom.vigVal.textContent = `${Math.round(v * 100)}%`;
    }
    if (this._dom.gallerySortBtn) {
      const labels = { newest: 'Sort: Newest', district: 'Sort: Area', stock: 'Sort: Film' };
      this._dom.gallerySortBtn.textContent = labels[this.gallerySortMode] || 'Sort: Newest';
    }
    if (this._dom.stampBtn) {
      this._dom.stampBtn.classList.toggle('active', this.frameStamp);
      this._dom.stampBtn.setAttribute('aria-pressed', String(this.frameStamp));
      this._dom.stampBtn.textContent = this.frameStamp ? 'Frame: On' : 'Frame: Off';
    }
    if (this._dom.postcardBtn) {
      this._dom.postcardBtn.classList.toggle('active', this.postcardStamp);
      this._dom.postcardBtn.setAttribute('aria-pressed', String(this.postcardStamp));
      this._dom.postcardBtn.textContent = this.postcardStamp ? 'Stamp: 85' : 'Stamp: Off';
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
    if (this._dom.grainOverlay) {
      const g = getPhotoGrainLevel(this.grainId);
      const showGrain = this.active && g.amount > 0;
      this._dom.grainOverlay.classList.toggle('active', showGrain);
      this._dom.grainOverlay.dataset.grain = this.grainId;
      this._dom.grainOverlay.style.opacity = showGrain ? String(Math.min(0.45, g.amount * 1.65)) : '0';
    }
    if (this._dom.framePreview) {
      const style = getPhotoFrameStyle(this.frameStyleId);
      this._dom.framePreview.style.borderColor = style.bg;
    }
    if (this._dom.previewCaption) {
      const style = getPhotoFrameStyle(this.frameStyleId);
      this._dom.previewCaption.style.color = style.ink;
    }
    if (this._dom.gridOverlay) {
      this._dom.gridOverlay.dataset.mode = this.active ? this.gridMode : 'off';
      this._dom.gridOverlay.classList.toggle('hidden', !this.active || this.gridMode === 'off');
    }
    if (this._dom.postcardPreview) {
      this._dom.postcardPreview.classList.toggle('hidden', !this.active || !this.postcardStamp);
    }
    if (this._dom.vigOverlay) {
      const vigVal = this.vignette !== null ? this.vignette : (f.vignette || 0);
      this._dom.vigOverlay.style.opacity = this.active ? String(vigVal) : '0';
    }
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
    const autoCaption = buildPolaroidCaption({
      district: this._getCurrentDistrict(),
      vehicleName: this._getCurrentVehicleLabel(),
      gameTimeLabel: this._getGameTimeLabel(),
      year: 1985,
    });
    const caption = sanitizeCaption(this.customCaption, autoCaption);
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
      grainId: this.grainId,
      frameStyleId: this.frameStyleId,
      exposure: this.exposure,
      vignette: this.vignette,
      frameStamp: this.frameStamp,
      postcardStamp: this.postcardStamp,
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
      grainId: this.grainId,
      frameStyleId: this.frameStyleId,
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
    this.stopSlideshow();
    this.galleryOpen = false;
    this._dom.galleryModal?.classList.add('hidden');
  }

  _slideshowActive() {
    return Boolean(this._slideshowTimer || (this._dom.slideshowStage && !this._dom.slideshowStage.classList.contains('hidden')));
  }

  _startSlideshowTimer() {
    if (this._slideshowTimer) clearInterval(this._slideshowTimer);
    this._slideshowTimer = setInterval(() => {
      if (this._slideshowPaused) return;
      if (!this._slideshowPrints.length) {
        this.stopSlideshow();
        return;
      }
      this._slideshowIndex = (this._slideshowIndex + 1) % this._slideshowPrints.length;
      this._renderSlideshowFrame();
    }, 3500);
  }

  toggleSlideshow() {
    if (this._slideshowTimer) {
      this.stopSlideshow();
      return false;
    }
    if (!this._slideshowPrints.length) return false;
    this._slideshowIndex = 0;
    this._slideshowPaused = false;
    this._renderSlideshowFrame();
    this._dom.slideshowStage?.classList.remove('hidden');
    if (this._dom.slideshowBtn) this._dom.slideshowBtn.textContent = 'Stop Show';
    if (this._dom.slideshowPauseBtn) this._dom.slideshowPauseBtn.textContent = 'Pause';
    this._startSlideshowTimer();
    return true;
  }

  stepSlideshow(delta = 1) {
    if (!this._slideshowPrints.length) return -1;
    const len = this._slideshowPrints.length;
    this._slideshowIndex = (this._slideshowIndex + Math.trunc(delta || 1) + len) % len;
    this._renderSlideshowFrame();
    return this._slideshowIndex;
  }

  toggleSlideshowPause() {
    this._slideshowPaused = !this._slideshowPaused;
    if (this._dom.slideshowPauseBtn) {
      this._dom.slideshowPauseBtn.textContent = this._slideshowPaused ? 'Resume' : 'Pause';
    }
    return this._slideshowPaused;
  }

  stopSlideshow() {
    if (this._slideshowTimer) {
      clearInterval(this._slideshowTimer);
      this._slideshowTimer = null;
    }
    this._slideshowPaused = false;
    this._dom.slideshowStage?.classList.add('hidden');
    if (this._dom.slideshowBtn) this._dom.slideshowBtn.textContent = 'Slideshow';
    if (this._dom.slideshowPauseBtn) this._dom.slideshowPauseBtn.textContent = 'Pause';
  }

  _renderSlideshowFrame() {
    const p = this._slideshowPrints[this._slideshowIndex];
    if (!p) return;
    if (this._dom.slideshowImg) this._dom.slideshowImg.src = p.dataUrl;
    if (this._dom.slideshowCap) {
      const pauseTag = this._slideshowPaused ? ' · PAUSED' : '';
      this._dom.slideshowCap.textContent = `${p.caption || 'Palm Mirage · 1985'} (${this._slideshowIndex + 1}/${this._slideshowPrints.length})${pauseTag}`;
    }
  }

  resetGalleryFilters() {
    this.galleryFilterStock = 'all';
    this.galleryFilterDistrict = 'all';
    void this.renderGallery();
  }

  cycleGallerySort() {
    const order = ['newest', 'district', 'stock'];
    const idx = order.indexOf(this.gallerySortMode);
    this.gallerySortMode = order[(idx + 1) % order.length];
    this._syncControls();
    void this.renderGallery();
    return this.gallerySortMode;
  }

  async renderGallery() {
    const prints = await this.store.list();
    this._printCount = prints.length;
    this._syncControls();
    const filtered = prints.filter((p) => {
      if (this.galleryFilterStock !== 'all' && p.filterId !== this.galleryFilterStock) return false;
      if (this.galleryFilterDistrict !== 'all' && (p.district || 'Palm Mirage') !== this.galleryFilterDistrict) return false;
      return true;
    });
    if (this.gallerySortMode === 'district') {
      filtered.sort((a, b) => String(a.district || '').localeCompare(String(b.district || '')));
    } else if (this.gallerySortMode === 'stock') {
      filtered.sort((a, b) => String(a.filterId || '').localeCompare(String(b.filterId || '')));
    } else {
      filtered.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
    }
    this._slideshowPrints = filtered;
    if (this._dom.galleryCount) {
      this._dom.galleryCount.textContent = filtered.length === prints.length
        ? `${prints.length} / ${MAX_POLAROIDS} prints`
        : `${filtered.length} shown · ${prints.length} / ${MAX_POLAROIDS} prints`;
    }
    if (this._dom.galleryEmpty) {
      this._dom.galleryEmpty.classList.toggle('hidden', filtered.length > 0);
      if (prints.length > 0 && filtered.length === 0) {
        this._dom.galleryEmpty.textContent = 'No prints match these filters.';
      } else {
        this._dom.galleryEmpty.textContent = 'No prints yet — press P to frame a shot.';
      }
    }

    if (this._dom.galleryFilters) {
      const fBar = this._dom.galleryFilters;
      fBar.innerHTML = '';
      if (prints.length > 0) {
        const stocks = ['all', ...new Set(prints.map((p) => p.filterId).filter(Boolean))];
        for (const sid of stocks) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `photo-grain-btn${this.galleryFilterStock === sid ? ' active' : ''}`;
          chip.textContent = sid === 'all' ? 'All Stocks' : getPhotoFilter(sid).label;
          chip.addEventListener('click', () => {
            this.galleryFilterStock = sid;
            void this.renderGallery();
          });
          fBar.appendChild(chip);
        }
        const districts = ['all', ...new Set(prints.map((p) => p.district || 'Palm Mirage'))];
        for (const dist of districts) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `photo-grain-btn${this.galleryFilterDistrict === dist ? ' active' : ''}`;
          chip.textContent = dist === 'all' ? 'All Areas' : dist;
          chip.addEventListener('click', () => {
            this.galleryFilterDistrict = dist;
            void this.renderGallery();
          });
          fBar.appendChild(chip);
        }
        if (this.galleryFilterStock !== 'all' || this.galleryFilterDistrict !== 'all') {
          const clearChip = document.createElement('button');
          clearChip.type = 'button';
          clearChip.className = 'photo-grain-btn';
          clearChip.textContent = 'Clear Filters';
          clearChip.addEventListener('click', () => this.resetGalleryFilters());
          fBar.appendChild(clearChip);
        }
      }
    }

    const grid = this._dom.galleryGrid;
    if (!grid) return;
    grid.innerHTML = '';

    for (const p of filtered) {
      const style = getPhotoFrameStyle(p.frameStyleId);
      const card = document.createElement('article');
      card.className = 'polaroid-card';
      card.style.background = style.bg;
      card.style.color = style.ink;

      const img = document.createElement('img');
      img.src = p.dataUrl;
      img.alt = p.caption || 'Palm Mirage snapshot';
      img.referrerPolicy = 'no-referrer';
      img.className = 'polaroid-card-img';

      const cap = document.createElement('div');
      cap.className = 'polaroid-card-caption';
      cap.style.color = style.ink;
      cap.textContent = p.caption || 'Palm Mirage · 1985';

      const actions = document.createElement('div');
      actions.className = 'polaroid-card-actions';

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'polaroid-action-btn';
      dlBtn.style.color = style.ink;
      dlBtn.style.borderColor = style.border;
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

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'polaroid-action-btn';
      copyBtn.style.color = style.ink;
      copyBtn.style.borderColor = style.border;
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', () => {
        const text = p.caption || 'Palm Mirage · 1985';
        if (navigator?.clipboard?.writeText) {
          void navigator.clipboard.writeText(text).then(() => {
            this.app?.hud?.toast?.('CAPTION COPIED');
          }).catch(() => {});
        } else {
          this.app?.hud?.toast?.(`CAPTION: ${text}`);
        }
      });

      actions.append(copyBtn, dlBtn, delBtn);
      card.append(img, cap, actions);
      grid.appendChild(card);
    }
  }

  dispose() {
    this.stopSlideshow();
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
