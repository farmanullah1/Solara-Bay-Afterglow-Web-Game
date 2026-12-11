const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

/**
 * InputManager handles keyboard and mouse input for the game.
 * Provides key state tracking, pointer lock for camera control,
 * and steering/throttle/brake input mapping.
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

  /**
   * Install input event listeners.
   */
  install() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('click', this._onClick);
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
    this.canvas.removeEventListener('click', this._onClick);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('mousemove', this._onMouseMove);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /**
   * Keydown event handler.
   * @param {KeyboardEvent} e - Keyboard event
   * @private
   */
  _onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyX' && !this.keys[e.code]) {
      this.walkToggled = !this.walkToggled;
    }
    this.keys[e.code] = true;
  }

  /**
   * Keyup event handler.
   * @param {KeyboardEvent} e - Keyboard event
   * @private
   */
  _onKeyUp(e) {
    this.keys[e.code] = false;
  }

  /**
   * Blur event handler - clears all keys.
   * @private
   */
  _onBlur() {
    this.keys = Object.create(null);
  }

  /**
   * Click event handler - requests pointer lock.
   * @private
   */
  _onClick() {
    if (this.canvas.requestPointerLock) {
      try {
        const p = this.canvas.requestPointerLock();
        if (p?.catch) p.catch(() => {});
      } catch {}
    }
  }

  /**
   * Pointer lock change handler.
   * @private
   */
  _onPointerLockChange() {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  }

  /**
   * Mouse move handler for camera rotation when pointer locked.
   * @param {MouseEvent} e - Mouse event
   * @private
   */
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

  /**
   * Check if a key is currently pressed.
   * @param {string} code - Key code (e.g., 'KeyW')
   * @returns {boolean} Whether the key is pressed
   */
  isPressed(code) {
    return !!this.keys[code];
  }

  /**
   * Check if any movement key is pressed.
   * @returns {boolean} Whether any movement key is pressed
   */
  isAnyMovement() {
    return this.isPressed('KeyW') || this.isPressed('KeyS') || this.isPressed('KeyA') || this.isPressed('KeyD') ||
      this.isPressed('ArrowUp') || this.isPressed('ArrowDown') || this.isPressed('ArrowLeft') || this.isPressed('ArrowRight');
  }

  /**
   * Check if walk pace is active (Alt held or KeyX toggle).
   * @returns {boolean}
   */
  walkHeld() {
    return this.walkToggled || this.isPressed('AltLeft') || this.isPressed('AltRight');
  }

  /**
   * Check if sprint key is held.
   * @returns {boolean} Whether sprint key is pressed
   */
  sprintHeld() {
    return this.isPressed('ShiftLeft') || this.isPressed('ShiftRight');
  }

  /**
   * Check if boost key is held (same as sprint).
   * @returns {boolean} Whether boost key is pressed
   */
  boostHeld() {
    return this.isPressed('ShiftLeft') || this.isPressed('ShiftRight');
  }

  /**
   * Check if throttle key is held.
   * @returns {boolean} Whether throttle key is pressed
   */
  throttleHeld() {
    return this.isPressed('KeyW') || this.isPressed('ArrowUp');
  }

  /**
   * Check if reverse key is held.
   * @returns {boolean} Whether reverse key is pressed
   */
  reverseHeld() {
    return this.isPressed('KeyS') || this.isPressed('ArrowDown');
  }

  /**
   * Check if brake key is held.
   * @returns {boolean} Whether brake key is pressed
   */
  brakeHeld() {
    return this.isPressed('Space');
  }

  /**
   * Check if handbrake key is held for vehicle drifting/braking.
   * @returns {boolean} Whether handbrake key is pressed
   */
  handbrakeHeld() {
    return this.isPressed('Space');
  }

  /**
   * Get steering input value (-1 to 1).
   * @returns {number} Steering input (-1 left, 0 center, 1 right)
   */
  steerInput() {
    return (this.isPressed('KeyD') || this.isPressed('ArrowRight') ? 1 : 0) -
      (this.isPressed('KeyA') || this.isPressed('ArrowLeft') ? 1 : 0);
  }
}
