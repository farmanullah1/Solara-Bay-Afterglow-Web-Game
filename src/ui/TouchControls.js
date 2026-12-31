const HORN_LONG_PRESS_MS = 450;
const DOUBLE_TAP_MS = 300;
const SPRINT_LOCK_ANGLE_MIN = -0.78 * Math.PI;
const SPRINT_LOCK_ANGLE_MAX = -0.22 * Math.PI;

export class TouchControls {
  constructor(rootEl, handlers = {}) {
    this.root = rootEl;
    this.handlers = handlers;

    // Context mode: 'on-foot' | 'vehicle' | 'boat' | 'plane' | 'hidden-in-modal'
    this.mode = 'on-foot';
    // Display policy: 'auto' | 'always' | 'off' (from Settings touchControlsMode)
    this.displayMode = 'auto';

    this.stickOuter = rootEl ? rootEl.querySelector('#touch-joystick') : null;
    this.stickKnob = rootEl ? rootEl.querySelector('#touch-joystick-knob') : null;
    this.lookZone = rootEl ? rootEl.querySelector('#touch-look-zone') : null;

    this.axis = { x: 0, y: 0 };
    this.lookDelta = { x: 0, y: 0 };
    this._lookConsumeOut = { dx: 0, dy: 0 };
    this.pressed = {
      attack: false,
      aim: false,
      sprint: false,
    };
    this.justPressed = new Set();
    this._stickPointerId = null;
    this._lookPointerId = null;
    this._lastLookPos = { x: 0, y: 0 };
    this._stickCenter = { x: 0, y: 0, r: 46 };
    this._bound = [];
    this._btnPointers = new Map(); // pointerId -> data-touch action

    this._settings = {
      leftHandedFlip: false,
      touchOpacity: 100,
      touchScale: 100,
      autoSprintLock: false,
      autoAccelerate: false,
      deviceOrientationSteer: false,
      reducedMotion: false,
    };
    this._sprintLocked = false;
    this._sprintLastDown = 0;
    this._sprintPointerId = null;
    this._coverDownTime = 0;
    this._coverPointerId = null;
    this._tilt = { beta: 0, gamma: 0 };
    this._tiltOffset = { beta: 0, gamma: 0 };
    this._tiltRaf = null;
    this._stickDownX = 0;
    this._stickDownY = 0;
    this._stickDownTime = 0;
    this._stickTapTimes = [];

    this._install();
    this.applySettings(this._settings);
    this.refreshVisibility(true);
  }

  // ---- mode / display policy ---------------------------------------------

  setMode(mode = 'on-foot') {
    const valid = ['on-foot', 'vehicle', 'boat', 'plane', 'hidden-in-modal'];
    this.mode = valid.includes(mode) ? mode : 'on-foot';
    this._applyModeClass();
    this._refreshButtonGroups();
    this.clear();
  }

  setDisplayMode(mode = 'auto') {
    this.displayMode = mode === 'on' || mode === 'off' ? mode : 'auto';
    this.refreshVisibility(true);
  }

  applySettings(settings = {}) {
    this._settings = {
      leftHandedFlip: Boolean(settings.leftHandedFlip),
      touchOpacity: Math.max(30, Math.min(100, Number(settings.touchOpacity) || 100)),
      touchScale: Math.max(85, Math.min(125, Number(settings.touchScale) || 100)),
      autoSprintLock: Boolean(settings.autoSprintLock),
      autoAccelerate: Boolean(settings.autoAccelerate),
      deviceOrientationSteer: Boolean(settings.deviceOrientationSteer),
      reducedMotion: Boolean(settings.reducedMotion),
    };
    if (!this.root || !this.root.style || !this.root.classList) return;
    this.root.style.opacity = String(this._settings.touchOpacity / 100);
    const scale = this._settings.touchScale / 100;
    this.root.style.transformOrigin = '0 0';
    this.root.style.transform = `scale(${scale.toFixed(2)})`;
    this.root.classList.toggle('flip', this._settings.leftHandedFlip);
    this.root.classList.toggle('auto-sprint-lock', this._settings.autoSprintLock);
    this.root.classList.toggle('tilt-steer', this._settings.deviceOrientationSteer);
    if (this._settings.deviceOrientationSteer) this._startTiltLoop(); else this._stopTiltLoop();
    this._applyModeClass();
    this._refreshButtonGroups();
  }

  _applyModeClass() {
    if (!this.root) return;
    for (const m of ['on-foot', 'vehicle', 'boat', 'plane', 'hidden-in-modal']) {
      this.root.classList.toggle(`mode-${m}`, this.mode === m);
    }
    this._refreshButtonGroups();
  }

  _refreshButtonGroups() {
    if (!this.root) return;
    for (const grp of this.root.querySelectorAll('.touch-buttons')) {
      const modes = (grp.getAttribute('data-mode') || '').split(/\s+/).filter(Boolean);
      const show = modes.length === 0 || modes.includes(this.mode);
      grp.classList.toggle('hidden', !show);
    }
  }

  isTouchDevice() {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const narrow = window.innerWidth <= 900 && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
    return Boolean(coarse || narrow);
  }

  refreshVisibility(gameplayActive = true) {
    if (!this.root) return;
    const shouldShow = gameplayActive && (
      this.displayMode === 'on' ||
      (this.displayMode === 'auto' && this.isTouchDevice() && this.mode !== 'hidden-in-modal')
    );
    this.root.classList.toggle('hidden', !shouldShow);
  }

  // ---- look delta ---------------------------------------------------------

  consumeLookDelta() {
    this._lookConsumeOut.dx = this.lookDelta.x;
    this._lookConsumeOut.dy = this.lookDelta.y;
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    return this._lookConsumeOut;
  }

  // ---- queries ------------------------------------------------------------

  isPressed(action) {
    return Boolean(this.pressed[action]);
  }

  isJustPressed(action) {
    return this.justPressed.has(action);
  }

  consumeJustPressed() {
    this.justPressed.clear();
  }

  getSteer() {
    return this.axis.x;
  }

  isSprintHeld() {
    return Boolean(this.pressed.sprint || this._sprintLocked);
  }

  // ---- haptics ------------------------------------------------------------

  _haptic() {
    if (this._settings.reducedMotion) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(12); } catch {}
    }
  }

  // ---- event binding ------------------------------------------------------

  _bind(el, evt, fn, opts) {
    if (!el) return;
    el.addEventListener(evt, fn, opts);
    this._bound.push([el, evt, fn, opts]);
  }

  _install() {
    if (!this.root) return;

    // ---- look zone (right-thumb camera drag, pointerId isolated) ----
    if (this.lookZone) {
      this._bind(this.lookZone, 'pointerdown', (e) => {
        if (this._lookPointerId !== null) return;
        if (e.target !== this.lookZone) return;
        e.preventDefault();
        this._lookPointerId = e.pointerId;
        this._lastLookPos.x = e.clientX;
        this._lastLookPos.y = e.clientY;
        try { this.lookZone.setPointerCapture(e.pointerId); } catch {}
      });
      this._bind(this.lookZone, 'pointermove', (e) => {
        if (e.pointerId !== this._lookPointerId) return;
        const dx = e.clientX - this._lastLookPos.x;
        const dy = e.clientY - this._lastLookPos.y;
        this._lastLookPos.x = e.clientX;
        this._lastLookPos.y = e.clientY;
        this.lookDelta.x += dx;
        this.lookDelta.y += dy;
      });
      const releaseLook = (e) => {
        if (e.pointerId !== this._lookPointerId) return;
        this._lookPointerId = null;
      };
      this._bind(this.lookZone, 'pointerup', releaseLook);
      this._bind(this.lookZone, 'pointercancel', releaseLook);
    }

    // ---- joystick (left thumb; 2D on foot, horizontal steer in vehicle/boat/plane) ----
    if (this.stickOuter) {
      this._bind(this.stickOuter, 'pointerdown', (e) => {
        e.preventDefault();
        if (this._stickPointerId !== null) return;
        this._stickPointerId = e.pointerId;
        const rect = this.stickOuter.getBoundingClientRect();
        this._stickCenter = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          r: Math.max(28, rect.width * 0.42),
        };
        this._stickDownX = e.clientX;
        this._stickDownY = e.clientY;
        this._stickDownTime = performance.now ? performance.now() : 0;
        try { this.stickOuter.setPointerCapture(e.pointerId); } catch {}
        this._updateStick(e.clientX, e.clientY);
        this._haptic();
      });
      this._bind(this.stickOuter, 'pointermove', (e) => {
        if (e.pointerId !== this._stickPointerId) return;
        this._updateStick(e.clientX, e.clientY);
      });
      const releaseStick = (e) => {
        if (e.pointerId !== this._stickPointerId) return;
        this._stickPointerId = null;
        const now = performance.now ? performance.now() : 0;
        const moved = Math.hypot(e.clientX - this._stickDownX, e.clientY - this._stickDownY);
        const held = now - this._stickDownTime;
        if (moved < 10 && held < 350 && this._settings.deviceOrientationSteer) {
          this._stickTapTimes.push(now);
          this._stickTapTimes = this._stickTapTimes.filter((t) => now - t < 400);
          if (this._stickTapTimes.length >= 2) {
            this._stickTapTimes = [];
            this.recalibrateTilt();
          }
        }
        this.axis.x = 0;
        this.axis.y = 0;
        this._sprintLocked = false;
        if (this.stickKnob) {
          this.stickKnob.style.transform = 'translate(0px, 0px)';
        }
      };
      this._bind(this.stickOuter, 'pointerup', releaseStick);
      this._bind(this.stickOuter, 'pointercancel', releaseStick);
    }

    // ---- action buttons (each finger tracked by pointerId, never hijacked) ----
    const pressBtn = (action) => {
      this.pressed[action] = true;
      this.justPressed.add(action);
      this._haptic();
      if (typeof this.root.querySelectorAll === 'function') {
        for (const btn of this.root.querySelectorAll(`[data-touch="${action}"]`)) {
          btn.classList.add('active');
        }
      }
      if (action === 'cover') {
        this._coverDownTime = performance.now ? performance.now() : 0;
      }
    };
    const releaseBtn = (action, pointerId) => {
      this.pressed[action] = false;
      if (typeof this.root.querySelectorAll === 'function') {
        for (const btn of this.root.querySelectorAll(`[data-touch="${action}"]`)) {
          btn.classList.remove('active');
        }
      }
      if (action === 'cover') {
        const held = performance.now ? performance.now() - this._coverDownTime : 0;
        this._coverDownTime = 0;
        if (held < HORN_LONG_PRESS_MS) {
          this.justPressed.add('cover-tap');
        } else {
          this.justPressed.add('cover-long');
        }
      }
      if (action === 'sprint') {
        const now = performance.now ? performance.now() : 0;
        if (this._sprintLastDown && now - this._sprintLastDown <= DOUBLE_TAP_MS && this._sprintPointerId === pointerId) {
          this.justPressed.add('dodge');
        }
        this._sprintLastDown = 0;
        this._sprintPointerId = null;
        this._sprintLocked = false;
      }
    };

    const bindBtn = (selector, action) => {
      if (typeof this.root.querySelectorAll !== 'function') return;
      for (const btn of this.root.querySelectorAll(selector)) {
        this._bind(btn, 'pointerdown', (e) => {
          e.preventDefault();
          if (this._btnPointers.has(e.pointerId)) return;
          this._btnPointers.set(e.pointerId, action);
          try { btn.setPointerCapture(e.pointerId); } catch {}
          pressBtn(action);
          if (action === 'sprint') {
            this._sprintLastDown = performance.now ? performance.now() : 0;
            this._sprintPointerId = e.pointerId;
          }
        });
        const up = (e) => {
          if (this._btnPointers.get(e.pointerId) !== action) return;
          this._btnPointers.delete(e.pointerId);
          releaseBtn(action, e.pointerId);
        };
        this._bind(btn, 'pointerup', up);
        this._bind(btn, 'pointercancel', up);
        this._bind(btn, 'pointerleave', up);
      }
    };

    bindBtn('[data-touch="attack"]', 'attack');
    bindBtn('[data-touch="aim"]', 'aim');
    bindBtn('[data-touch="sprint"]', 'sprint');
    bindBtn('[data-touch="cover"]', 'cover');
    bindBtn('[data-touch="vehicle"]', 'vehicle');
    bindBtn('[data-touch="interact"]', 'interact');
    bindBtn('[data-touch="jump"]', 'jump');
    bindBtn('[data-touch="weapon"]', 'weapon');
    bindBtn('[data-touch="reload"]', 'reload');
    bindBtn('[data-touch="map"]', 'map');
    bindBtn('[data-touch="phone"]', 'phone');
    bindBtn('[data-touch="career"]', 'career');
    bindBtn('[data-touch="radio"]', 'radio');
    bindBtn('[data-touch="view"]', 'view');
    bindBtn('[data-touch="rudder-left"]', 'rudder-left');
    bindBtn('[data-touch="rudder-right"]', 'rudder-right');
    bindBtn('[data-touch="nav-lights"]', 'nav-lights');
    bindBtn('[data-touch="auto-level"]', 'auto-level');

    // ---- optional device-orientation tilt steering ----
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this._bind(window, 'deviceorientation', (e) => {
        this._tilt.beta = Number(e.beta) || 0;
        this._tilt.gamma = Number(e.gamma) || 0;
      });
    }
  }

  _startTiltLoop() {
    if (this._tiltRaf !== null || typeof requestAnimationFrame !== 'function') return;
    const loop = () => {
      this._tickTilt();
      this._tiltRaf = requestAnimationFrame(loop);
    };
    this._tiltRaf = requestAnimationFrame(loop);
  }

  _stopTiltLoop() {
    if (this._tiltRaf !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._tiltRaf);
    }
    this._tiltRaf = null;
    if (this._stickPointerId === null) {
      this.axis.x = 0;
      this.axis.y = 0;
    }
  }

  recalibrateTilt() {
    this._tiltOffset.beta = this._tilt.beta;
    this._tiltOffset.gamma = this._tilt.gamma;
  }

  _tickTilt() {
    if (!this._settings.deviceOrientationSteer || this._stickPointerId !== null) return;
    const dBeta = this._tilt.beta - this._tiltOffset.beta;
    const dGamma = this._tilt.gamma - this._tiltOffset.gamma;
    // gamma (roll) -> steer, beta (pitch) -> forward/back (clamped).
    const steer = Math.max(-1, Math.min(1, dGamma / 18));
    const fwd = Math.max(-1, Math.min(1, -dBeta / 18));
    this.axis.x = steer;
    this.axis.y = fwd;
  }

  _updateStick(clientX, clientY) {
    const dx = clientX - this._stickCenter.x;
    const dy = clientY - this._stickCenter.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this._stickCenter.r;
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    let kx = dist > 0.5 ? Math.cos(angle) * clamped : 0;
    let ky = dist > 0.5 ? Math.sin(angle) * clamped : 0;

    // Vehicle / boat: horizontal-only steer. Plane stays 2D (pitch & bank).
    if (this.mode === 'vehicle' || this.mode === 'boat') {
      ky = 0;
    }

    // Left-handed flip mirrors horizontal axis.
    if (this._settings.leftHandedFlip) kx = -kx;

    this.axis.x = Math.max(-1, Math.min(1, kx / maxR));
    this.axis.y = Math.max(-1, Math.min(1, ky / maxR));

    if (this.stickKnob) {
      this.stickKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
    }

    // Auto-sprint lock: thumb slid into upper notch locks sprint (independent of RUN button).
    if (this._settings.autoSprintLock) {
      const lockDist = dist > maxR * 0.6;
      const lockAngle = angle >= SPRINT_LOCK_ANGLE_MIN && angle <= SPRINT_LOCK_ANGLE_MAX;
      this._sprintLocked = Boolean(lockDist && lockAngle);
    }
  }

  // ---- lifecycle ----------------------------------------------------------

  clear() {
    this._stickPointerId = null;
    this._lookPointerId = null;
    this._btnPointers.clear();
    this.axis.x = 0;
    this.axis.y = 0;
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    this._stickTapTimes = [];
    for (const k in this.pressed) this.pressed[k] = false;
    this.justPressed.clear();
    this._sprintLocked = false;
    this._sprintLastDown = 0;
    this._sprintPointerId = null;
    this._coverDownTime = 0;
    this._coverPointerId = null;
    if (this.stickKnob) {
      this.stickKnob.style.transform = 'translate(0px, 0px)';
    }
    if (this.root && typeof this.root.querySelectorAll === 'function') {
      for (const btn of this.root.querySelectorAll('.touch-btn.active, .touch-pill.active')) {
        btn.classList.remove('active');
      }
    }
  }

  dispose() {
    for (const [el, evt, fn, opts] of this._bound) {
      el.removeEventListener(evt, fn, opts);
    }
    this._bound = [];
    this._btnPointers.clear();
    this.clear();
  }
}
