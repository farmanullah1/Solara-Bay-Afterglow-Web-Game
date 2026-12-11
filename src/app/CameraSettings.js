const clampNum = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

const DEFAULT = {
  sensitivity: 0.0022,
  aimSensitivity: 0.75,
  invertY: false,
  shakeIntensity: 1,
  vehicleDistanceScale: 1.0,
  visualIntensity: 1.0,
};

export class CameraSettings {
  constructor() {
    this._values = { ...DEFAULT };
  }

  /** Read a single camera setting. */
  get(key) {
    if (key && key.startsWith('camera.')) {
      return this._values[key.slice(7)];
    }
    return this._values[key];
  }

  /** Set a camera setting. Saved out of band by the app's save layer if it wants. */
  set(key, value) {
    const k = key && key.startsWith('camera.') ? key.slice(7) : key;
    if (k === 'sensitivity') {
      this._values.sensitivity = clampNum(value, 0.0004, 0.02, DEFAULT.sensitivity);
    } else if (k === 'aimSensitivity') {
      this._values.aimSensitivity = clampNum(value, 0.25, 2.0, DEFAULT.aimSensitivity);
    } else if (k === 'invertY') {
      this._values.invertY = !!value;
    } else if (k === 'shakeIntensity') {
      this._values.shakeIntensity = clampNum(value, 0, 1, DEFAULT.shakeIntensity);
    } else if (k === 'vehicleDistanceScale') {
      this._values.vehicleDistanceScale = clampNum(value, 0.75, 1.4, DEFAULT.vehicleDistanceScale);
    } else if (k === 'visualIntensity') {
      this._values.visualIntensity = clampNum(value, 0.2, 1.5, DEFAULT.visualIntensity);
    } else {
      this._values[k] = value;
    }
  }

  /** Return a serializable snapshot of the camera settings. */
  toSaveData() {
    return {
      cameraSensitivity: this._values.sensitivity,
      cameraAimSensitivity: this._values.aimSensitivity,
      cameraInvertY: this._values.invertY,
      cameraShakeIntensity: this._values.shakeIntensity,
      cameraVehicleDistance: this._values.vehicleDistanceScale,
      combatVisualIntensity: this._values.visualIntensity,
    };
  }

  /** Restore camera settings from save data. */
  fromSaveData(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.cameraSensitivity === 'number') this.set('sensitivity', data.cameraSensitivity);
    if (typeof data.cameraAimSensitivity === 'number') this.set('aimSensitivity', data.cameraAimSensitivity);
    if (typeof data.cameraInvertY === 'boolean') this.set('invertY', data.cameraInvertY);
    if (typeof data.cameraShakeIntensity === 'number') this.set('shakeIntensity', data.cameraShakeIntensity);
    if (typeof data.cameraVehicleDistance === 'number') this.set('vehicleDistanceScale', data.cameraVehicleDistance);
    if (typeof data.combatVisualIntensity === 'number') this.set('visualIntensity', data.combatVisualIntensity);
  }

  /** Camera yaw delta contribution for a given mouse movement X. */
  yawDelta(mouseX, aiming = false) {
    const scale = aiming ? this._values.aimSensitivity : 1.0;
    return -mouseX * this._values.sensitivity * scale;
  }

  /** Camera pitch delta contribution for a given mouse movement Y, with Y inversion. */
  pitchDelta(mouseY, aiming = false) {
    const sign = this._values.invertY ? 1 : -1;
    const scale = aiming ? this._values.aimSensitivity : 1.0;
    return mouseY * this._values.sensitivity * scale * sign;
  }
}

export const DEFAULT_CAMERA_SENSITIVITY = DEFAULT.sensitivity;
export const DEFAULT_CAMERA_AIM_SENSITIVITY = DEFAULT.aimSensitivity;
export const DEFAULT_CAMERA_SHAKE_INTENSITY = DEFAULT.shakeIntensity;
export const DEFAULT_VEHICLE_DISTANCE_SCALE = DEFAULT.vehicleDistanceScale;
export const DEFAULT_COMBAT_VISUAL_INTENSITY = DEFAULT.visualIntensity;
