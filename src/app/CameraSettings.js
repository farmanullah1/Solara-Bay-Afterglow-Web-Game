const clampNum = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

const DEFAULT = {
  sensitivity: 0.0022,
  invertY: false,
  shakeIntensity: 1,
};

export class CameraSettings {
  constructor() {
    this._values = { ...DEFAULT };
  }

  /** Read a single camera setting. */
  get(key) {
    const v = this._values[key];
    return v;
  }

  /** Set a camera setting. Saved out of band by the app's save layer if it wants. */
  set(key, value) {
    if (key === 'sensitivity') {
      this._values.sensitivity = clampNum(value, 0.0004, 0.02, DEFAULT.sensitivity);
    } else if (key === 'invertY') {
      this._values.invertY = !!value;
    } else if (key === 'shakeIntensity') {
      this._values.shakeIntensity = clampNum(value, 0, 1, DEFAULT.shakeIntensity);
    } else {
      this._values[key] = value;
    }
  }

  /** Return a serializable snapshot of the camera settings. */
  toSaveData() {
    return {
      cameraSensitivity: this._values.sensitivity,
      cameraInvertY: this._values.invertY,
      cameraShakeIntensity: this._values.shakeIntensity,
    };
  }

  /** Restore camera settings from save data. */
  fromSaveData(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.cameraSensitivity === 'number') this.set('sensitivity', data.cameraSensitivity);
    if (typeof data.cameraInvertY === 'boolean') this.set('invertY', data.cameraInvertY);
    if (typeof data.cameraShakeIntensity === 'number') this.set('shakeIntensity', data.cameraShakeIntensity);
  }

  /** Camera yaw delta contribution for a given mouse movement X, with inversion. */
  yawDelta(mouseX) {
    const sign = this._values.invertY ? -1 : 1;
    return -mouseX * this._values.sensitivity * sign;
  }

  /** Camera pitch delta contribution for a given mouse movement Y, clamped by pitch limits externally. */
  pitchDelta(mouseY) {
    const sign = this._values.invertY ? 1 : -1;
    return mouseY * this._values.sensitivity * sign;
  }
}

export const DEFAULT_CAMERA_SENSITIVITY = DEFAULT.sensitivity;
export const DEFAULT_CAMERA_SHAKE_INTENSITY = DEFAULT.shakeIntensity;
