import * as THREE from 'three';
import { clamp, lerp } from './Time.js';

const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

export class CameraController {
  constructor(camera, input, worldBuilder, settings = null) {
    this.camera = camera;
    this.input = input;
    this.worldBuilder = worldBuilder;
    this.settings = settings;
    this.yaw = 0;
    this.pitch = 0.18;
    this.shoulderOffset = 0.5;
    this.targetShoulder = 0.5;
    this.shoulderSide = 1;
    this.aiming = false;
    this.distance = 7.8;
    this.height = 3.5;
    this.baseDistance = 7.8;
    this.damping = 8;
    this.springDamping = 9;
    this.inVehicle = false;
    this.baseFov = 62;
    this.aimFov = 46;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this._pendingZoomDist = null;
    this._pendingShoulderSide = null;
  }

  addShake(intensity = 0.25, duration = 0.22) {
    if (document.body.classList.contains('reduced-motion')) return;
    const maxShake = this._maxShake();
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity * maxShake);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  _maxShake() {
    if (this.settings && typeof this.settings.get === 'function') {
      const v = this.settings.get('camera.shakeIntensity');
      if (typeof v === 'number') return Math.max(0, Math.min(1, v));
    }
    return 1;
  }

  setInVehicle(inVehicle) {
    this.inVehicle = inVehicle;
    this.distance = inVehicle ? 10.5 : 7.8;
    this.height = inVehicle ? 4.6 : 3.5;
    this.targetShoulder = inVehicle ? 0 : 0.55 * this.shoulderSide;
    if (inVehicle) this.aiming = false;
  }

  swapShoulder() {
    const side = this._pendingShoulderSide === null ? 1 : this._pendingShoulderSide;
    this._pendingShoulderSide = -(side || 1);
    return this._pendingShoulderSide;
  }

  setAiming(aiming) {
    this.aiming = !this.inVehicle && aiming;
    if (this.aiming) {
      this._pendingZoomDist = this.aimFov < this.baseFov ? this.aimFov : this.baseFov;
    } else {
      this._pendingZoomDist = null;
    }
  }

  update(dt, targetPos, targetYaw, speed = 0) {
    this.yaw = lerpAngle(this.yaw, targetYaw, clamp(dt * this.damping, 0, 1));
    this.pitch = clamp(this.pitch, -0.05, 0.58);

    const targetSide = this.inVehicle ? 0 : (this._pendingShoulderSide !== null ? this._pendingShoulderSide : this.shoulderSide);
    const targetShoulder = targetSide === 0 ? 0 : 0.55 * targetSide;
    this.shoulderOffset = lerp(this.shoulderOffset, targetShoulder, clamp(dt * this.springDamping * 1.1, 0, 1));

    const targetDist = this.inVehicle ? 10.5 : (this._pendingZoomDist !== null && this.aiming ? this._pendingZoomDist : this.baseDistance);
    this.baseDistance = targetDist;
    this.distance = lerp(this.distance, targetDist, clamp(dt * this.springDamping, 0, 1));

    // Dynamic speed FOV boost when driving/boating fast, or aim zoom FOV when aiming on foot.
    if (!document.body.classList.contains('reduced-motion')) {
      const targetFov = this.aiming
        ? this.aimFov
        : this.baseFov + clamp((Math.abs(speed) - 10) * 0.38, 0, 12);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = lerp(this.camera.fov, targetFov, clamp(dt * 6.5, 0, 1));
        this.camera.updateProjectionMatrix();
      }
    }

    const shoulder = new THREE.Vector3(Math.cos(this.yaw) * this.shoulderOffset, 0, -Math.sin(this.yaw) * this.shoulderOffset);
    const camTarget = targetPos.clone().add(shoulder);
    camTarget.y += this.inVehicle ? 1.2 : 1.45;

    const desired = new THREE.Vector3(
      camTarget.x - Math.sin(this.yaw) * this.distance,
      camTarget.y + this.height - this.pitch * 2.4,
      camTarget.z - Math.cos(this.yaw) * this.distance,
    );

    const smooth = 1 - Math.pow(0.001, dt);
    this.camera.position.lerp(desired, smooth);

    const look = camTarget.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 2, 0.25, Math.cos(this.yaw) * 2));
    this.camera.lookAt(look);

    // Collision avoidance: cast from camera target toward the desired camera position
    // and pull the camera in when something blocks the view.
    if (this.worldBuilder && this.worldBuilder.collidesWithBuildings) {
      const dir = new THREE.Vector3().subVectors(desired, camTarget);
      const fullDist = Math.max(0.0001, dir.length());
      const checkR = this.inVehicle ? 1.5 : 0.7;
      const stepCount = 16;
      let blockedDist = fullDist;
      for (let i = 1; i <= stepCount; i++) {
        const testDist = (fullDist * i) / stepCount;
        const testPos = camTarget.clone().addScaledVector(dir, testDist);
        if (this.worldBuilder.collidesWithBuildings(testPos, checkR)) {
          blockedDist = testDist - 0.5;
          break;
        }
      }
      if (blockedDist < fullDist) {
        const safeDist = Math.max(blockedDist, this.inVehicle ? 2.0 : 1.6);
        const clamped = camTarget.clone().addScaledVector(dir, safeDist);
        this.camera.position.copy(clamped);
        continue;
      }
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime > 0 ? this.shakeIntensity * (this.shakeTime / 0.25) : 0;
      this.camera.position.x += (Math.random() - 0.5) * decay;
      this.camera.position.y += (Math.random() - 0.5) * decay * 0.7;
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }
  }
}
