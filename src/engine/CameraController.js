import * as THREE from 'three';
import { clamp, lerp } from './Time.js';

const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

export class CameraController {
  constructor(camera, input, worldBuilder) {
    this.camera = camera;
    this.input = input;
    this.worldBuilder = worldBuilder;
    this.yaw = 0;
    this.pitch = 0.18;
    this.shoulderOffset = 0.5;
    this.targetShoulder = 0.5;
    this.shoulderSide = 1;
    this.aiming = false;
    this.distance = 7.8;
    this.height = 3.5;
    this.damping = 8;
    this.inVehicle = false;
    this.baseFov = 62;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    // Reusable temporaries to avoid per-frame allocations
    this._tmpLook = new THREE.Vector3();
    this._tmpDir = new THREE.Vector3();
    this._tmpTest = new THREE.Vector3();
  }

  addShake(intensity = 0.25, duration = 0.22) {
    if (document.body.classList.contains('reduced-motion')) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  setInVehicle(inVehicle) {
    this.inVehicle = inVehicle;
    this.distance = inVehicle ? 10.5 : 7.8;
    this.height = inVehicle ? 4.6 : 3.5;
    this.targetShoulder = inVehicle ? 0 : 0.55 * this.shoulderSide;
    if (inVehicle) this.aiming = false;
  }

  swapShoulder() {
    this.shoulderSide *= -1;
    if (!this.inVehicle) {
      this.targetShoulder = 0.55 * this.shoulderSide;
    }
    return this.shoulderSide;
  }

  setAiming(aiming) {
    this.aiming = !this.inVehicle && aiming;
  }

  update(dt, targetPos, targetYaw, speed = 0) {
    this.yaw = lerpAngle(this.yaw, targetYaw, clamp(dt * this.damping, 0, 1));
    this.pitch = clamp(this.pitch, -0.05, 0.58);

    this.shoulderOffset = lerp(this.shoulderOffset, this.inVehicle ? 0 : this.targetShoulder, clamp(dt * 10, 0, 1));
    const desiredDist = this.inVehicle ? 10.5 : (this.aiming ? 4.6 : 7.8);
    this.distance = lerp(this.distance, desiredDist, clamp(dt * 10, 0, 1));

    // Dynamic speed FOV boost when driving/boating fast, or aim zoom FOV when aiming on foot
    if (!document.body.classList.contains('reduced-motion')) {
      const targetFov = this.aiming
        ? 46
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

    const look = this._tmpLook.copy(camTarget);
    look.x += Math.sin(this.yaw) * 2; look.y += 0.25; look.z += Math.cos(this.yaw) * 2;
    this.camera.lookAt(look);

    // Collision avoidance: pull the camera in if a building blocks the view.
    if (this.worldBuilder && this.worldBuilder.collidesWithBuildings) {
      const dir = this._tmpDir.subVectors(desired, camTarget);
      const fullDist = dir.length();
      dir.normalize();
      let safeDist = fullDist;
      const steps = 8;
      for (let i = 1; i <= steps; i++) {
        const testDist = (fullDist * i) / steps;
        const testPos = this._tmpTest.copy(camTarget).addScaledVector(dir, testDist);
        if (this.worldBuilder.collidesWithBuildings(testPos, 0.5)) {
          safeDist = testDist - 0.6;
          break;
        }
      }
      if (safeDist < fullDist) {
        const clamped = camTarget.clone().addScaledVector(dir, Math.max(safeDist, 1.5));
        this.camera.position.copy(clamped);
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
