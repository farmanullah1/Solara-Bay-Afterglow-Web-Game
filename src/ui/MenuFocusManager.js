const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'select:not([disabled])',
  'input:not([disabled])',
  'a[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export class MenuFocusManager {
  constructor() {
    this.activeLayer = null;
    this.restoreTarget = null;
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onGamepadConnected = this._onGamepadConnected.bind(this);
    this._onGamepadDisconnected = this._onGamepadDisconnected.bind(this);
    this._gpPrevButtons = [];
    this._gpCooldown = 0;
    this.gamepadDeadzone = 0.16;
    this.gamepadSensitivity = 1.0;
    this.connectedGamepadId = null;
    this.onGamepadChange = null;
  }

  install() {
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown, true);
      window.addEventListener('gamepadconnected', this._onGamepadConnected);
      window.addEventListener('gamepaddisconnected', this._onGamepadDisconnected);
      this._refreshConnectedGamepad();
    }
  }

  uninstall() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown, true);
      window.removeEventListener('gamepadconnected', this._onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', this._onGamepadDisconnected);
    }
  }

  setGamepadConfig({ deadzone, sensitivity } = {}) {
    if (Number.isFinite(Number(deadzone))) {
      this.gamepadDeadzone = Math.max(0.05, Math.min(0.4, Number(deadzone)));
    }
    if (Number.isFinite(Number(sensitivity))) {
      this.gamepadSensitivity = Math.max(0.25, Math.min(2.5, Number(sensitivity)));
    }
  }

  getGamepadStatus() {
    return {
      connected: Boolean(this.connectedGamepadId),
      id: this.connectedGamepadId,
      deadzone: this.gamepadDeadzone,
      sensitivity: this.gamepadSensitivity,
    };
  }

  _refreshConnectedGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    const gp = pads ? Array.from(pads).find(Boolean) : null;
    this.connectedGamepadId = gp ? gp.id : null;
  }

  _onGamepadConnected(e) {
    this.connectedGamepadId = e?.gamepad?.id || 'Gamepad';
    if (typeof this.onGamepadChange === 'function') {
      this.onGamepadChange({ connected: true, id: this.connectedGamepadId });
    }
  }

  _onGamepadDisconnected(e) {
    this._refreshConnectedGamepad();
    if (!this.connectedGamepadId && typeof this.onGamepadChange === 'function') {
      this.onGamepadChange({ connected: false, id: e?.gamepad?.id || 'Gamepad' });
    }
  }

  getFocusable(container) {
    if (!container) return [];
    return [...container.querySelectorAll(FOCUSABLE_SELECTOR)].filter((el) => {
      if (el.offsetParent === null && el.getClientRects().length === 0) return false;
      return true;
    });
  }

  _isVisibleEl(el) {
    if (!el || typeof document === 'undefined' || !document.contains?.(el)) return false;
    if (el.offsetParent === null && typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
    return !el.closest?.('.hidden');
  }

  activate(layerEl) {
    if (!layerEl) return;
    if (this.activeLayer !== layerEl && typeof document !== 'undefined') {
      if (!this.restoreTarget && document.activeElement && document.activeElement !== document.body && this._isVisibleEl(document.activeElement)) {
        this.restoreTarget = document.activeElement;
      }
      this.activeLayer = layerEl;
      const items = this.getFocusable(layerEl);
      if (items.length > 0) {
        const preferred = layerEl.querySelector('[data-autofocus]') || items[0];
        preferred.focus({ preventScroll: true });
        preferred.scrollIntoView?.({ block: 'nearest' });
      }
    }
  }

  deactivate(layerEl = null) {
    if (layerEl && this.activeLayer && layerEl !== this.activeLayer) return;
    this.activeLayer = null;
    if (this.restoreTarget && typeof this.restoreTarget.focus === 'function' && this._isVisibleEl(this.restoreTarget)) {
      this.restoreTarget.focus({ preventScroll: true });
    }
    this.restoreTarget = null;
  }

  _moveFocus(delta) {
    if (!this.activeLayer) return;
    const items = this.getFocusable(this.activeLayer);
    if (items.length === 0) return;
    const curIdx = items.indexOf(document.activeElement);
    const nextIdx = curIdx < 0
      ? (delta > 0 ? 0 : items.length - 1)
      : (curIdx + delta + items.length) % items.length;
    items[nextIdx].focus({ preventScroll: true });
    items[nextIdx].scrollIntoView?.({ block: 'nearest' });
  }

  _onKeyDown(e) {
    if (!this.activeLayer) return;
    const tag = document.activeElement?.tagName;
    if (e.key === 'Tab') {
      const items = this.getFocusable(this.activeLayer);
      if (items.length === 0) return;
      e.preventDefault();
      this._moveFocus(e.shiftKey ? -1 : 1);
      return;
    }
    if (document.activeElement?.id === 'map-canvas') return;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && tag !== 'INPUT' && tag !== 'SELECT') {
      const items = this.getFocusable(this.activeLayer);
      if (items.length > 1) {
        e.preventDefault();
        this._moveFocus(e.key === 'ArrowDown' ? 1 : -1);
      }
    }
  }

  /**
   * Polls HTML5 Gamepad API for menu navigation & returns normalized gameplay axes.
   */
  pollGamepad(dt, { menuOpen = false, onPause = null, onBack = null } = {}) {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    const gp = pads ? Array.from(pads).find(Boolean) : null;
    if (!gp) {
      if (this.connectedGamepadId) {
        this.connectedGamepadId = null;
        if (typeof this.onGamepadChange === 'function') {
          this.onGamepadChange({ connected: false, id: null });
        }
      }
      return null;
    }
    if (gp.id && gp.id !== this.connectedGamepadId) {
      this.connectedGamepadId = gp.id;
      if (typeof this.onGamepadChange === 'function') {
        this.onGamepadChange({ connected: true, id: gp.id });
      }
    }

    const btn = (idx) => Boolean(gp.buttons[idx]?.pressed);
    const edge = (idx) => {
      const cur = btn(idx);
      const prev = Boolean(this._gpPrevButtons[idx]);
      return cur && !prev;
    };

    this._gpCooldown = Math.max(0, this._gpCooldown - Math.max(0, dt || 0));

    if (edge(9) && onPause) {
      onPause();
    }
    if (menuOpen) {
      const ly = gp.axes[1] || 0;
      if ((edge(12) || (ly < -0.65 && this._gpCooldown <= 0))) {
        this._moveFocus(-1);
        this._gpCooldown = 0.22;
      } else if ((edge(13) || (ly > 0.65 && this._gpCooldown <= 0))) {
        this._moveFocus(1);
        this._gpCooldown = 0.22;
      }
      if (edge(0) && document.activeElement && typeof document.activeElement.click === 'function') {
        document.activeElement.click();
      } else if (edge(1) && onBack) {
        onBack();
      }
    }

    for (let i = 0; i < gp.buttons.length; i++) {
      this._gpPrevButtons[i] = btn(i);
    }

    const dz = this.gamepadDeadzone;
    const rescaleAxis = (v) => {
      const av = Math.abs(v);
      if (av < dz) return 0;
      const norm = (av - dz) / Math.max(0.01, 1 - dz);
      return Math.sign(v) * Math.min(1, norm);
    };
    const sens = this.gamepadSensitivity;

    return {
      moveX: rescaleAxis(gp.axes[0] || 0),
      moveY: rescaleAxis(gp.axes[1] || 0),
      lookX: rescaleAxis(gp.axes[2] || 0) * sens,
      lookY: rescaleAxis(gp.axes[3] || 0) * sens,
      throttle: gp.buttons[7]?.value || 0,
      brake: gp.buttons[6]?.value || 0,
      sprint: btn(10) || btn(0),
      vehicle: edge(3),
      interact: edge(2),
      attack: (gp.buttons[7]?.value || 0) > 0.5 || btn(5),
      aim: (gp.buttons[6]?.value || 0) > 0.4,
      jump: btn(0),
    };
  }
}
