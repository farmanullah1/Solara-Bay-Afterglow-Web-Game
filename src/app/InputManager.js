const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const DEFAULT_KEYBINDINGS = Object.freeze({
  move_forward: 'KeyW',
  move_backward: 'KeyS',
  move_left: 'KeyA',
  move_right: 'KeyD',
  sprint: 'ShiftLeft',
  walk_toggle: 'KeyX',
  jump_brake: 'Space',
  vehicle: 'KeyF',
  interact: 'KeyE',
  cover: 'KeyG',
  reload: 'KeyR',
  weapon_swap: 'KeyQ',
  crouch: 'KeyC',
  dodge: 'ControlLeft',
  prone: 'KeyZ',
  shoulder_swap: 'KeyV',
  map: 'KeyM',
  pause: 'Escape',
  settings: 'Slash',
  radio: 'KeyB',
  headlights: 'KeyL',
  horn: 'KeyH',
  weather: 'KeyT',
  quick_save: 'KeyP',
  phone: 'KeyN',
});

export const REBINDABLE_ACTIONS = Object.freeze([
  { action: 'move_forward', label: 'Move Forward / Accelerate' },
  { action: 'move_backward', label: 'Move Back / Reverse' },
  { action: 'move_left', label: 'Move / Steer Left' },
  { action: 'move_right', label: 'Move / Steer Right' },
  { action: 'sprint', label: 'Sprint / Boost' },
  { action: 'jump_brake', label: 'Jump / Handbrake' },
  { action: 'vehicle', label: 'Enter / Exit Vehicle' },
  { action: 'interact', label: 'Interact / Talk' },
  { action: 'cover', label: 'Take Cover' },
  { action: 'reload', label: 'Reload Weapon' },
  { action: 'weapon_swap', label: 'Swap Weapon' },
  { action: 'crouch', label: 'Crouch' },
  { action: 'dodge', label: 'Dodge Roll' },
  { action: 'prone', label: 'Prone' },
  { action: 'shoulder_swap', label: 'Shoulder Swap' },
  { action: 'map', label: 'City Map' },
  { action: 'phone', label: 'Brick Cell Phone' },
  { action: 'settings', label: 'Settings' },
]);

export function formatKeyCode(code) {
  if (!code || typeof code !== 'string') return '-';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map = {
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    Space: 'SPACE',
    Escape: 'ESC',
    Slash: '/',
    Backquote: '`',
    Tab: 'TAB',
    Enter: 'ENTER',
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT',
  };
  return map[code] || code.toUpperCase();
}

/**
 * InputManager handles keyboard and mouse input for the game.
 * Supports persisted remappable desktop keybindings, pointer lock,
 * and movement/vehicle control polling.
 */
export class InputManager {
  /**
   * Create a new InputManager instance.
   * @param {HTMLCanvasElement} canvas - Canvas element for pointer lock
   */
  constructor(canvas) {
    /** @type {HTMLCanvasElement} Canvas element for pointer lock */
    this.canvas = canvas;
    /** @type {Object} Key state map (key code -> boolean) */
    this.keys = Object.create(null);
    /** @type {Object<string, string>} Action -> key code bindings */
    this.bindings = { ...DEFAULT_KEYBINDINGS };
    /** @type {boolean} Walk pace toggle state */
    this.walkToggled = false;
    /** @type {boolean} Whether pointer lock is active */
    this.pointerLocked = false;
    /** @type {number} Camera yaw angle */
    this.cameraYaw = 0;
    /** @type {number} Camera pitch angle */
    this.cameraPitch = 0.18;
    /** @type {number} Seconds since last manual mouse look movement */
    this.mouseIdleTime = 99;
    /** @type {boolean} Whether player is currently aiming down sights */
    this.aiming = false;
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
    this._onClick = this._onClick.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
  }

  /** Advance per-frame input timers (e.g., mouse idle for chase auto-recenter). */
  update(dt) {
    this.mouseIdleTime = Math.min(99, this.mouseIdleTime + Math.max(0, dt || 0));
  }

  getBinding(action) {
    return this.bindings[action] || DEFAULT_KEYBINDINGS[action] || null;
  }

  getBindingLabel(action) {
    return formatKeyCode(this.getBinding(action));
  }

  getAllBindings() {
    return { ...this.bindings };
  }

  setKeybinding(action, code) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_KEYBINDINGS, action)) return false;
    if (typeof code !== 'string' || !code.trim()) return false;
    const cleanCode = code.trim();
    const prevCode = this.bindings[action];
    if (prevCode === cleanCode) return true;
    // Prevent duplicate bindings by swapping with any conflicting action
    for (const [otherAction, otherCode] of Object.entries(this.bindings)) {
      if (otherAction !== action && otherCode === cleanCode) {
        this.bindings[otherAction] = prevCode;
      }
    }
    this.bindings[action] = cleanCode;
    return true;
  }

  resetKeybindings() {
    this.bindings = { ...DEFAULT_KEYBINDINGS };
    return this.getAllBindings();
  }

  matchesAction(action, code) {
    if (!code) return false;
    if (this.getBinding(action) === code) return true;
    // Secondary convenience keys preserved for standard movement & sprint
    if (action === 'move_forward' && code === 'ArrowUp') return true;
    if (action === 'move_backward' && code === 'ArrowDown') return true;
    if (action === 'move_left' && code === 'ArrowLeft') return true;
    if (action === 'move_right' && code === 'ArrowRight') return true;
    if (action === 'sprint' && code === 'ShiftRight' && this.bindings.sprint === 'ShiftLeft') return true;
    return false;
  }

  isActionPressed(action) {
    const code = this.getBinding(action);
    if (code && this.keys[code]) return true;
    if (action === 'move_forward' && this.keys.ArrowUp) return true;
    if (action === 'move_backward' && this.keys.ArrowDown) return true;
    if (action === 'move_left' && this.keys.ArrowLeft) return true;
    if (action === 'move_right' && this.keys.ArrowRight) return true;
    if (action === 'sprint' && this.bindings.sprint === 'ShiftLeft' && this.keys.ShiftRight) return true;
    return false;
  }

  toSaveData() {
    return {
      keybindings: { ...this.bindings },
    };
  }

  fromSaveData(data) {
    if (!data || !data.keybindings || typeof data.keybindings !== 'object') return;
    this.bindings = { ...DEFAULT_KEYBINDINGS };
    for (const [action, code] of Object.entries(data.keybindings)) {
      if (Object.prototype.hasOwnProperty.call(DEFAULT_KEYBINDINGS, action) && typeof code === 'string' && code.trim()) {
        this.bindings[action] = code.trim();
      }
    }
  }

  /**
   * Install input event listeners.
   */
  install() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    if (this.canvas) this.canvas.addEventListener('click', this._onClick);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('mousemove', this._onMouseMove);
  }

  /**
   * Uninstall input event listeners.
   */
  uninstall() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    if (this.canvas) this.canvas.removeEventListener('click', this._onClick);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('mousemove', this._onMouseMove);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  _onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (this.matchesAction('walk_toggle', e.code) && !this.keys[e.code]) {
      this.walkToggled = !this.walkToggled;
    }
    this.keys[e.code] = true;
  }

  _onKeyUp(e) {
    this.keys[e.code] = false;
  }

  _onBlur() {
    this.keys = Object.create(null);
  }

  _onClick() {
    if (this.canvas && this.canvas.requestPointerLock) {
      try {
        const p = this.canvas.requestPointerLock();
        if (p?.catch) p.catch(() => {});
      } catch {}
    }
  }

  _onPointerLockChange() {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  }

  _onMouseMove(e) {
    if (!this.pointerLocked) return;
    if (Math.abs(e.movementX) > 0 || Math.abs(e.movementY) > 0) {
      this.mouseIdleTime = 0;
    }
    if (this.cameraSettings && typeof this.cameraSettings.yawDelta === 'function') {
      this.cameraYaw += this.cameraSettings.yawDelta(e.movementX, this.aiming);
    } else {
      this.cameraYaw -= e.movementX * (this.aiming ? 0.00165 : 0.0022);
    }
    if (this.cameraSettings && typeof this.cameraSettings.pitchDelta === 'function') {
      this.cameraPitch = clamp(this.cameraPitch + this.cameraSettings.pitchDelta(e.movementY, this.aiming), -0.05, 0.58);
    } else {
      this.cameraPitch = clamp(this.cameraPitch + e.movementY * (this.aiming ? 0.0011 : 0.0015), -0.05, 0.58);
    }
  }

  isPressed(code) {
    return !!this.keys[code];
  }

  isAnyMovement() {
    return this.isActionPressed('move_forward')
      || this.isActionPressed('move_backward')
      || this.isActionPressed('move_left')
      || this.isActionPressed('move_right');
  }

  walkHeld() {
    return this.walkToggled || this.isPressed('AltLeft') || this.isPressed('AltRight');
  }

  sprintHeld() {
    return this.isActionPressed('sprint');
  }

  boostHeld() {
    return this.isActionPressed('sprint');
  }

  throttleHeld() {
    return this.isActionPressed('move_forward');
  }

  reverseHeld() {
    return this.isActionPressed('move_backward');
  }

  brakeHeld() {
    return this.isActionPressed('jump_brake');
  }

  handbrakeHeld() {
    return this.isActionPressed('jump_brake');
  }

  crouchHeld() {
    return this.isActionPressed('crouch');
  }

  proneHeld() {
    return this.isActionPressed('prone');
  }

  dodgeHeld() {
    return this.isActionPressed('dodge');
  }

  pitchDownHeld() {
    return this.isActionPressed('crouch') || this.isPressed('ControlLeft') || this.isPressed('ControlRight');
  }

  moveAxes(out = { forward: 0, right: 0 }) {
    out.forward = (this.isActionPressed('move_forward') ? 1 : 0) - (this.isActionPressed('move_backward') ? 1 : 0);
    out.right = (this.isActionPressed('move_right') ? 1 : 0) - (this.isActionPressed('move_left') ? 1 : 0);
    return out;
  }

  steerInput() {
    return (this.isActionPressed('move_right') ? 1 : 0) -
      (this.isActionPressed('move_left') ? 1 : 0);
  }
}
