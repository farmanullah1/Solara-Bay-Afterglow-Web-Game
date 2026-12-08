const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

export class InputManager {
  constructor(canvas, cameraSettings = null) {
    this.canvas = canvas;
    this.keys = Object.create(null);
    this.pointerLocked = false;
    this.cameraYaw = 0;
    this.cameraPitch = 0.18;
    this.cameraSettings = cameraSettings;
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);
    this._onClick = this._onClick.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
  }

  install() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('click', this._onClick);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('mousemove', this._onMouseMove);
  }

  uninstall() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('click', this._onClick);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('mousemove', this._onMouseMove);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  _onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    this.keys[e.code] = true;
  }

  _onKeyUp(e) {
    this.keys[e.code] = false;
  }

  _onBlur() {
    this.keys = Object.create(null);
  }

  _onClick() {
    if (this.canvas.requestPointerLock) {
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
    if (this.cameraSettings && typeof this.cameraSettings.yawDelta === 'function') {
      this.cameraYaw += this.cameraSettings.yawDelta(e.movementX);
    } else {
      this.cameraYaw -= e.movementX * 0.0022;
    }
    if (this.cameraSettings && typeof this.cameraSettings.pitchDelta === 'function') {
      this.cameraPitch = clamp(this.cameraPitch + this.cameraSettings.pitchDelta(e.movementY), -0.05, 0.58);
    } else {
      this.cameraPitch = clamp(this.cameraPitch + e.movementY * 0.0015, -0.05, 0.58);
    }
  }

  isPressed(code) {
    return !!this.keys[code];
  }

  isAnyMovement() {
    return this.isPressed('KeyW') || this.isPressed('KeyS') || this.isPressed('KeyA') || this.isPressed('KeyD') ||
      this.isPressed('ArrowUp') || this.isPressed('ArrowDown') || this.isPressed('ArrowLeft') || this.isPressed('ArrowRight');
  }

  sprintHeld() {
    return this.isPressed('ShiftLeft') || this.isPressed('ShiftRight');
  }

  boostHeld() {
    return this.isPressed('ShiftLeft') || this.isPressed('ShiftRight');
  }

  throttleHeld() {
    return this.isPressed('KeyW') || this.isPressed('ArrowUp');
  }

  reverseHeld() {
    return this.isPressed('KeyS') || this.isPressed('ArrowDown');
  }

  brakeHeld() {
    return this.isPressed('Space');
  }

  steerInput() {
    return (this.isPressed('KeyD') || this.isPressed('ArrowRight') ? 1 : 0) -
      (this.isPressed('KeyA') || this.isPressed('ArrowLeft') ? 1 : 0);
  }
}
