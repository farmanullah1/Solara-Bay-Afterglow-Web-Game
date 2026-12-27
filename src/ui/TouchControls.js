export class TouchControls {
  constructor(rootEl, handlers = {}) {
    this.root = rootEl;
    this.handlers = handlers;
    this.mode = 'auto'; // 'auto' | 'on' | 'off'
    this.stickOuter = rootEl ? rootEl.querySelector('#touch-joystick') : null;
    this.stickKnob = rootEl ? rootEl.querySelector('#touch-joystick-knob') : null;
    this.lookZone = rootEl ? rootEl.querySelector('#touch-look-zone') : null;

    this.axis = { x: 0, y: 0 };
    this.lookDelta = { x: 0, y: 0 };
    this._lookConsumeOut = { dx: 0, dy: 0 };
    this.pressed = {
      sprint: false,
      attack: false,
      aim: false,
      brake: false,
    };
    this._stickPointerId = null;
    this._lookPointerId = null;
    this._lastLookPos = { x: 0, y: 0 };
    this._stickCenter = { x: 0, y: 0, r: 46 };
    this._bound = [];
    this._install();
    this.refreshVisibility();
  }

  setMode(mode = 'auto') {
    this.mode = mode === 'on' || mode === 'off' ? mode : 'auto';
    this.refreshVisibility();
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
      this.mode === 'on' || (this.mode === 'auto' && this.isTouchDevice())
    );
    this.root.classList.toggle('hidden', !shouldShow);
  }

  consumeLookDelta() {
    this._lookConsumeOut.dx = this.lookDelta.x;
    this._lookConsumeOut.dy = this.lookDelta.y;
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    return this._lookConsumeOut;
  }

  _bind(el, evt, fn, opts) {
    if (!el) return;
    el.addEventListener(evt, fn, opts);
    this._bound.push([el, evt, fn, opts]);
  }

  _install() {
    if (!this.root) return;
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
        try { this.stickOuter.setPointerCapture(e.pointerId); } catch {}
        this._updateStick(e.clientX, e.clientY);
      });
      this._bind(this.stickOuter, 'pointermove', (e) => {
        if (e.pointerId !== this._stickPointerId) return;
        this._updateStick(e.clientX, e.clientY);
      });
      const releaseStick = (e) => {
        if (e.pointerId !== this._stickPointerId) return;
        this._stickPointerId = null;
        this.axis.x = 0;
        this.axis.y = 0;
        if (this.stickKnob) {
          this.stickKnob.style.transform = 'translate(0px, 0px)';
        }
      };
      this._bind(this.stickOuter, 'pointerup', releaseStick);
      this._bind(this.stickOuter, 'pointercancel', releaseStick);
    }

    const holdBtn = (selector, prop) => {
      const btn = this.root.querySelector(selector);
      if (!btn) return;
      this._bind(btn, 'pointerdown', (e) => {
        e.preventDefault();
        this.pressed[prop] = true;
        btn.classList.add('active');
      });
      const up = () => {
        this.pressed[prop] = false;
        btn.classList.remove('active');
      };
      this._bind(btn, 'pointerup', up);
      this._bind(btn, 'pointercancel', up);
      this._bind(btn, 'pointerleave', up);
    };

    const tapBtn = (selector, cbName) => {
      const btn = this.root.querySelector(selector);
      if (!btn) return;
      this._bind(btn, 'pointerdown', (e) => {
        e.preventDefault();
        if (typeof this.handlers[cbName] === 'function') this.handlers[cbName]();
      });
    };

    holdBtn('[data-touch="attack"]', 'attack');
    holdBtn('[data-touch="aim"]', 'aim');
    holdBtn('[data-touch="sprint"]', 'sprint');
    tapBtn('[data-touch="vehicle"]', 'onVehicle');
    tapBtn('[data-touch="interact"]', 'onInteract');
    tapBtn('[data-touch="cover"]', 'onCover');
    tapBtn('[data-touch="map"]', 'onMap');
    tapBtn('[data-touch="phone"]', 'onPhone');
    tapBtn('[data-touch="career"]', 'onCareer');
    tapBtn('[data-touch="radio"]', 'onRadio');
  }

  _updateStick(clientX, clientY) {
    const dx = clientX - this._stickCenter.x;
    const dy = clientY - this._stickCenter.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this._stickCenter.r;
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clamped : 0;
    this.axis.x = Math.max(-1, Math.min(1, kx / maxR));
    this.axis.y = Math.max(-1, Math.min(1, ky / maxR));
    if (this.stickKnob) {
      this.stickKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
    }
  }

  clear() {
    this._stickPointerId = null;
    this._lookPointerId = null;
    this.axis.x = 0;
    this.axis.y = 0;
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    this.pressed.sprint = false;
    this.pressed.attack = false;
    this.pressed.aim = false;
    this.pressed.brake = false;
    if (this.stickKnob) {
      this.stickKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  dispose() {
    for (const [el, evt, fn, opts] of this._bound) {
      el.removeEventListener(evt, fn, opts);
    }
    this._bound = [];
  }
}
