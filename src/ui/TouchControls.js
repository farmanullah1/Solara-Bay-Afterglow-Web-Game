const PRONE_LONG_PRESS_MS = 420;
const DOUBLE_TAP_MS = 300;
const BAILOUT_DOUBLE_TAP_MS = 900;
const SPRINT_LOCK_ANGLE_MIN = -0.78 * Math.PI;
const SPRINT_LOCK_ANGLE_MAX = -0.22 * Math.PI;
const RING_CIRCUMFERENCE = 125.66; // 2 * PI * 20

export const TOUCH_MODES = Object.freeze([
  'on-foot',
  'swimming',
  'vehicle',
  'boat',
  'plane',
  'hidden-in-modal',
]);

export class TouchControls {
  constructor(rootEl) {
    this.root = rootEl;

    // Context mode: 'on-foot' | 'swimming' | 'vehicle' | 'boat' | 'plane' | 'hidden-in-modal'
    this.mode = 'on-foot';
    // Display policy: 'auto' | 'always' | 'on' | 'off' (from Settings touchControlsMode)
    this.displayMode = 'auto';

    this.stickOuter = rootEl ? rootEl.querySelector('#touch-joystick') : null;
    this.stickKnob = rootEl ? rootEl.querySelector('#touch-joystick-knob') : null;
    this.lookZone = rootEl ? rootEl.querySelector('#touch-look-zone') : null;
    this.planeThrottleEl = rootEl ? rootEl.querySelector('#touch-plane-throttle') : null;

    this.axis = { x: 0, y: 0 };
    this.lookDelta = { x: 0, y: 0 };
    this._lookConsumeOut = { dx: 0, dy: 0 };
    this.planeThrottle = 0; // -1..1
    this.pressed = {
      attack: false,
      aim: false,
      sprint: false,
      dodge: false,
      jump: false,
      dive: false,
      boost: false,
      'steer-left': false,
      'steer-right': false,
      'rudder-left': false,
      'rudder-right': false,
    };
    this.justPressed = new Set();
    this._stickPointerId = null;
    this._lookPointerId = null;
    this._lastLookPos = { x: 0, y: 0 };
    this._stickCenter = { x: 0, y: 0, r: 46 };
    this._bound = [];
    this._btnPointers = new Map(); // pointerId -> action
    this._weaponDragPointerId = null;
    this._onWeaponDrag = null; // optional { start, move, end } bridge to WeaponWheel

    this._settings = {
      leftHandedFlip: false,
      touchOpacity: 100,
      touchScale: 100,
      touchLookSensitivity: 100,
      touchSteerMode: 'joystick', // 'joystick' | 'arrows'
      touchHaptics: true,
      autoSprintLock: false,
      autoAccelerate: false,
      deviceOrientationSteer: false,
      reducedMotion: false,
    };
    this._sprintLocked = false;
    this._sprintLastDown = 0;
    this._sprintPointerId = null;
    this._sprintToggled = false;
    this._coverDownTime = 0;
    this._coverPointerId = null;
    this._bailoutLastTap = 0;
    this._tilt = { beta: 0, gamma: 0 };
    this._tiltOffset = { beta: 0, gamma: 0 };
    this._tiltRaf = null;
    this._stickDownX = 0;
    this._stickDownY = 0;
    this._stickDownTime = 0;
    this._stickTapTimes = [];
    this._ctxCache = {
      nearVehicle: false,
      nearInteractable: false,
      canReload: false,
      nearDock: false,
    };

    this._install();
    this.applySettings(this._settings);
    this.refreshVisibility(true);
  }

  /** Attach live WeaponWheel touch hold-and-drag callbacks so thumb can drag from WPN onto wedges. */
  setWeaponWheelBridge(bridge = null) {
    this._onWeaponDrag = bridge;
  }

  // ---- mode / display policy ---------------------------------------------

  setMode(mode = 'on-foot') {
    this.mode = TOUCH_MODES.includes(mode) ? mode : 'on-foot';
    this._applyModeClass();
    this._refreshButtonGroups();
    this.clear();
  }

  setDisplayMode(mode = 'auto') {
    if (mode === 'always' || mode === 'on') this.displayMode = mode;
    else if (mode === 'off') this.displayMode = 'off';
    else this.displayMode = 'auto';
    this.refreshVisibility(this.mode !== 'hidden-in-modal');
  }

  applySettings(settings = {}) {
    const steerMode = settings.touchSteerMode === 'arrows' ? 'arrows' : 'joystick';
    const rawScale = Number(settings.touchScale);
    const rawOpacity = Number(settings.touchOpacity);
    const rawLookSens = Number(settings.touchLookSensitivity);
    this._settings = {
      leftHandedFlip: Boolean(settings.leftHandedFlip),
      touchOpacity: Math.max(30, Math.min(100, Number.isFinite(rawOpacity) && rawOpacity > 0 ? rawOpacity : 100)),
      touchScale: Math.max(80, Math.min(130, Number.isFinite(rawScale) && rawScale > 0 ? rawScale : 100)),
      touchLookSensitivity: Math.max(40, Math.min(200, Number.isFinite(rawLookSens) && rawLookSens > 0 ? rawLookSens : 100)),
      touchSteerMode: steerMode,
      touchHaptics: settings.touchHaptics !== false,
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
    // Compensate box size so bottom/right anchored controls never clip off-screen when scaled.
    if (Math.abs(scale - 1) > 0.005) {
      const invPct = `${(100 / scale).toFixed(3)}%`;
      this.root.style.width = invPct;
      this.root.style.height = invPct;
      this.root.style.right = 'auto';
      this.root.style.bottom = 'auto';
    } else {
      this.root.style.width = '';
      this.root.style.height = '';
      this.root.style.right = '';
      this.root.style.bottom = '';
    }
    this.root.classList.toggle('flip', this._settings.leftHandedFlip);
    this.root.classList.toggle('auto-sprint-lock', this._settings.autoSprintLock);
    this.root.classList.toggle('tilt-steer', this._settings.deviceOrientationSteer);
    this.root.classList.toggle('steer-arrows', steerMode === 'arrows');
    if (this._settings.deviceOrientationSteer) this._startTiltLoop(); else this._stopTiltLoop();
    this._applyModeClass();
    this._refreshButtonGroups();
  }

  _applyModeClass() {
    if (!this.root) return;
    for (const m of TOUCH_MODES) {
      this.root.classList.toggle(`mode-${m}`, this.mode === m);
    }
    this._refreshButtonGroups();
  }

  _refreshButtonGroups() {
    if (!this.root || typeof this.root.querySelectorAll !== 'function') return;
    for (const grp of this.root.querySelectorAll('.touch-buttons')) {
      const modes = (grp.getAttribute('data-mode') || '').split(/\s+/).filter(Boolean);
      const show = modes.length === 0 || modes.includes(this.mode);
      grp.classList.toggle('hidden', !show);
    }
  }

  /** Toggle contextual on-foot / swim buttons without per-frame DOM thrash. */
  setContextualVisibility({ nearVehicle = false, nearInteractable = false, canReload = false, nearDock = false } = {}) {
    if (!this.root || typeof this.root.querySelectorAll !== 'function') return;
    const c = this._ctxCache;
    if (c.nearVehicle !== Boolean(nearVehicle)) {
      c.nearVehicle = Boolean(nearVehicle);
      for (const el of this.root.querySelectorAll('[data-context="vehicle"]')) {
        el.classList.toggle('hidden', !c.nearVehicle);
      }
    }
    if (c.nearInteractable !== Boolean(nearInteractable)) {
      c.nearInteractable = Boolean(nearInteractable);
      for (const el of this.root.querySelectorAll('[data-context="interact"]')) {
        el.classList.toggle('hidden', !c.nearInteractable);
      }
    }
    if (c.canReload !== Boolean(canReload)) {
      c.canReload = Boolean(canReload);
      for (const el of this.root.querySelectorAll('[data-context="reload"]')) {
        el.classList.toggle('hidden', !c.canReload);
      }
    }
    if (c.nearDock !== Boolean(nearDock)) {
      c.nearDock = Boolean(nearDock);
      for (const el of this.root.querySelectorAll('[data-context="dock"]')) {
        el.classList.toggle('hidden', !c.nearDock);
      }
    }
  }

  /** Update circular SVG cooldown rings on dodge, aim/parry, and boost buttons (0 = ready, 1 = full CD). */
  setCooldowns({ dodge = 0, parry = 0, boost = 0 } = {}) {
    if (!this.root || typeof this.root.querySelectorAll !== 'function') return;
    const apply = (action, frac) => {
      const v = Math.max(0, Math.min(1, Number(frac) || 0));
      const offset = (RING_CIRCUMFERENCE * (1 - v)).toFixed(2);
      for (const btn of this.root.querySelectorAll(`[data-touch="${action}"]`)) {
        const ring = btn.querySelector ? btn.querySelector('.cd-ring-fill') : null;
        if (ring && ring.style) {
          ring.style.strokeDashoffset = v > 0.01 ? offset : String(RING_CIRCUMFERENCE);
          ring.style.opacity = v > 0.01 ? '1' : '0';
        }
        btn.classList?.toggle?.('on-cooldown', v > 0.01);
      }
    };
    apply('dodge', dodge);
    apply('aim', parry);
    apply('boost', boost);
  }

  /** Require a double-tap within 900ms to bail out when flying high in the Sunbird. */
  confirmPlaneBailout(altitude = 0, nowMs = null) {
    if ((Number(altitude) || 0) <= 8) return { confirmed: true, armed: false };
    const now = nowMs !== null ? nowMs : (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
    if (this._bailoutLastTap > 0 && now - this._bailoutLastTap <= BAILOUT_DOUBLE_TAP_MS) {
      this._bailoutLastTap = 0;
      return { confirmed: true, armed: false };
    }
    this._bailoutLastTap = now;
    return { confirmed: false, armed: true };
  }

  isTouchDevice() {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const narrow = window.innerWidth <= 900 && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
    return Boolean(coarse || narrow);
  }

  refreshVisibility(gameplayActive = true) {
    if (!this.root) return;
    const forcedOn = this.displayMode === 'always' || this.displayMode === 'on';
    const shouldShow = Boolean(
      gameplayActive
      && this.mode !== 'hidden-in-modal'
      && (forcedOn || (this.displayMode === 'auto' && this.isTouchDevice())),
    );
    this.root.classList.toggle('hidden', !shouldShow);
  }

  // ---- look delta ---------------------------------------------------------

  consumeLookDelta() {
    const sens = (this._settings.touchLookSensitivity || 100) / 100;
    this._lookConsumeOut.dx = this.lookDelta.x * sens;
    this._lookConsumeOut.dy = this.lookDelta.y * sens;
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
    if (this._settings.touchSteerMode === 'arrows' && (this.mode === 'vehicle' || this.mode === 'boat')) {
      return (this.pressed['steer-right'] ? 1 : 0) - (this.pressed['steer-left'] ? 1 : 0);
    }
    return this.axis.x;
  }

  isSprintHeld() {
    return Boolean(this.pressed.sprint || this._sprintLocked || this._sprintToggled);
  }

  getPlaneThrottle() {
    if (this.pressed.attack) return 1;
    if (this.pressed.aim) return -1;
    return this.planeThrottle;
  }

  // ---- haptics ------------------------------------------------------------

  _haptic(ms = 12) {
    if (this._settings.reducedMotion || this._settings.touchHaptics === false) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(ms); } catch {}
    }
  }

  // ---- event binding ------------------------------------------------------

  _bind(el, evt, fn, opts) {
    if (!el || typeof el.addEventListener !== 'function') return;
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

    // ---- joystick (left thumb; 2D on foot/swim/plane, horizontal steer in vehicle/boat) ----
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
        this._stickDownTime = typeof performance !== 'undefined' && performance.now ? performance.now() : 0;
        this.stickOuter.classList?.add?.('active');
        try { this.stickOuter.setPointerCapture(e.pointerId); } catch {}
        this._updateStick(e.clientX, e.clientY);
        this._haptic(8);
      });
      this._bind(this.stickOuter, 'pointermove', (e) => {
        if (e.pointerId !== this._stickPointerId) return;
        this._updateStick(e.clientX, e.clientY);
      });
      const releaseStick = (e) => {
        if (e.pointerId !== this._stickPointerId) return;
        this._stickPointerId = null;
        this.stickOuter.classList?.remove?.('active');
        const now = typeof performance !== 'undefined' && performance.now ? performance.now() : 0;
        const moved = Math.hypot((e.clientX || 0) - this._stickDownX, (e.clientY || 0) - this._stickDownY);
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
        if (this.stickKnob?.style) {
          this.stickKnob.style.transform = 'translate(0px, 0px)';
        }
      };
      this._bind(this.stickOuter, 'pointerup', releaseStick);
      this._bind(this.stickOuter, 'pointercancel', releaseStick);
    }

    // ---- plane throttle slider ----
    if (this.planeThrottleEl) {
      this._bind(this.planeThrottleEl, 'input', (e) => {
        const val = Number(e.target?.value);
        if (Number.isFinite(val)) {
          this.planeThrottle = Math.max(-1, Math.min(1, val / 100));
        }
      });
    }

    // ---- action buttons (each finger tracked by pointerId, never hijacked) ----
    const pressBtn = (action, e) => {
      this.pressed[action] = true;
      this.justPressed.add(action);
      this._haptic();
      if (typeof this.root.querySelectorAll === 'function') {
        for (const btn of this.root.querySelectorAll(`[data-touch="${action}"]`)) {
          btn.classList?.add?.('active');
        }
      }
      if (action === 'cover') {
        this._coverDownTime = typeof performance !== 'undefined' && performance.now ? performance.now() : 0;
      }
      if (action === 'weapon' && this._onWeaponDrag?.start) {
        this._weaponDragPointerId = e?.pointerId ?? null;
        this._onWeaponDrag.start(e?.clientX, e?.clientY, e?.pointerId);
      }
    };
    const releaseBtn = (action, pointerId, cancelled = false) => {
      this.pressed[action] = false;
      if (typeof this.root.querySelectorAll === 'function') {
        for (const btn of this.root.querySelectorAll(`[data-touch="${action}"]`)) {
          btn.classList?.remove?.('active');
        }
      }
      if (action === 'cover') {
        const held = typeof performance !== 'undefined' && performance.now ? performance.now() - this._coverDownTime : 0;
        this._coverDownTime = 0;
        if (!cancelled) {
          if (held < PRONE_LONG_PRESS_MS) {
            this.justPressed.add('cover-tap');
          } else {
            this.justPressed.add('cover-long');
          }
        }
      }
      if (action === 'sprint') {
        const now = typeof performance !== 'undefined' && performance.now ? performance.now() : 0;
        if (!cancelled && this._sprintLastDown && now - this._sprintLastDown <= DOUBLE_TAP_MS && this._sprintPointerId === pointerId) {
          this.justPressed.add('dodge');
        }
        this._sprintLastDown = 0;
        this._sprintPointerId = null;
        this._sprintLocked = false;
      }
      if (action === 'weapon' && this._onWeaponDrag?.end && pointerId === this._weaponDragPointerId) {
        this._weaponDragPointerId = null;
        this._onWeaponDrag.end(pointerId, !cancelled);
      }
      // Keep arrow-steering synced cleanly to axis.x
      if (action === 'steer-left' || action === 'steer-right') {
        this.axis.x = (this.pressed['steer-right'] ? 1 : 0) - (this.pressed['steer-left'] ? 1 : 0);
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
          pressBtn(action, e);
          if (action === 'sprint') {
            this._sprintLastDown = typeof performance !== 'undefined' && performance.now ? performance.now() : 0;
            this._sprintPointerId = e.pointerId;
          }
          if (action === 'steer-left' || action === 'steer-right') {
            this.axis.x = (this.pressed['steer-right'] ? 1 : 0) - (this.pressed['steer-left'] ? 1 : 0);
          }
        });
        if (action === 'weapon') {
          this._bind(btn, 'pointermove', (e) => {
            if (this._weaponDragPointerId !== e.pointerId) return;
            if (this._onWeaponDrag?.move) {
              this._onWeaponDrag.move(e.clientX, e.clientY, e.pointerId);
            }
          });
        }
        const up = (e) => {
          if (this._btnPointers.get(e.pointerId) !== action) return;
          this._btnPointers.delete(e.pointerId);
          releaseBtn(action, e.pointerId, e.type === 'pointercancel');
        };
        this._bind(btn, 'pointerup', up);
        this._bind(btn, 'pointercancel', up);
        if (action !== 'weapon') {
          this._bind(btn, 'pointerleave', up);
        }
      }
    };

    const actions = [
      'attack', 'aim', 'sprint', 'dodge', 'cover', 'vehicle', 'interact',
      'jump', 'dive', 'boost', 'weapon', 'reload', 'map', 'phone', 'pause',
      'career', 'radio', 'horn', 'lights', 'view', 'steer-left', 'steer-right',
      'rudder-left', 'rudder-right', 'nav-lights', 'auto-level',
    ];
    for (const action of actions) {
      bindBtn(`[data-touch="${action}"]`, action);
    }

    // ---- auto-clear on tab hide / window blur / touchcancel so inputs never stick ----
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this._bind(document, 'visibilitychange', () => {
        if (document.hidden) this.clear();
      });
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this._bind(window, 'blur', () => this.clear());
      this._bind(window, 'touchcancel', () => this.clear());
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

    // Vehicle / boat: horizontal-only steer. Plane & swimming stay 2D.
    if (this.mode === 'vehicle' || this.mode === 'boat') {
      ky = 0;
    }

    // Left-handed flip mirrors horizontal axis.
    if (this._settings.leftHandedFlip) kx = -kx;

    this.axis.x = Math.max(-1, Math.min(1, kx / maxR));
    this.axis.y = Math.max(-1, Math.min(1, ky / maxR));

    if (this.stickKnob?.style) {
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
    if (this._weaponDragPointerId !== null && this._onWeaponDrag?.end) {
      const pid = this._weaponDragPointerId;
      this._weaponDragPointerId = null;
      this._onWeaponDrag.end(pid, false);
    }
    this._btnPointers.clear();
    this.axis.x = 0;
    this.axis.y = 0;
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    this.planeThrottle = 0;
    if (this.planeThrottleEl && 'value' in this.planeThrottleEl) {
      this.planeThrottleEl.value = '0';
    }
    this._stickTapTimes = [];
    for (const k in this.pressed) this.pressed[k] = false;
    this.justPressed.clear();
    this._sprintLocked = false;
    this._sprintToggled = false;
    this._sprintLastDown = 0;
    this._sprintPointerId = null;
    this._coverDownTime = 0;
    this._coverPointerId = null;
    this._bailoutLastTap = 0;
    this.stickOuter?.classList?.remove?.('active');
    if (this.stickKnob?.style) {
      this.stickKnob.style.transform = 'translate(0px, 0px)';
    }
    if (this.root && typeof this.root.querySelectorAll === 'function') {
      for (const btn of this.root.querySelectorAll('.touch-btn.active, .touch-pill.active')) {
        btn.classList?.remove?.('active');
      }
    }
  }

  dispose() {
    this._stopTiltLoop();
    for (const [el, evt, fn, opts] of this._bound) {
      el.removeEventListener(evt, fn, opts);
    }
    this._bound = [];
    this._btnPointers.clear();
    this.clear();
  }
}
