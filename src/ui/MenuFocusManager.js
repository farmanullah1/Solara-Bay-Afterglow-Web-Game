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
    this._gpPrevButtons = [];
    this._gpCooldown = 0;
  }

  install() {
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown, true);
    }
  }

  uninstall() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown, true);
    }
  }

  getFocusable(container) {
    if (!container) return [];
    return [...container.querySelectorAll(FOCUSABLE_SELECTOR)].filter((el) => {
      if (el.offsetParent === null && el.getClientRects().length === 0) return false;
      return true;
    });
  }

  activate(layerEl) {
    if (!layerEl) return;
    if (this.activeLayer !== layerEl && typeof document !== 'undefined') {
      if (!this.restoreTarget && document.activeElement && document.activeElement !== document.body) {
        this.restoreTarget = document.activeElement;
      }
      this.activeLayer = layerEl;
      const items = this.getFocusable(layerEl);
      if (items.length > 0) {
        const preferred = layerEl.querySelector('[data-autofocus]') || items[0];
        preferred.focus({ preventScroll: true });
      }
    }
  }

  deactivate(layerEl = null) {
    if (layerEl && this.activeLayer && layerEl !== this.activeLayer) return;
    this.activeLayer = null;
    if (this.restoreTarget && typeof this.restoreTarget.focus === 'function' && document.contains(this.restoreTarget)) {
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
    if (!gp) return null;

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

    const deadzone = (v) => (Math.abs(v) < 0.16 ? 0 : v);
    return {
      moveX: deadzone(gp.axes[0] || 0),
      moveY: deadzone(gp.axes[1] || 0),
      lookX: deadzone(gp.axes[2] || 0),
      lookY: deadzone(gp.axes[3] || 0),
      throttle: gp.buttons[7]?.value || 0,
      brake: gp.buttons[6]?.value || 0,
      sprint: btn(0),
      vehicle: edge(3),
      interact: edge(2),
      attack: (gp.buttons[7]?.value || 0) > 0.5 || btn(5),
      aim: (gp.buttons[6]?.value || 0) > 0.4,
      jump: btn(0),
    };
  }
}
