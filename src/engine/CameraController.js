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
    this.distance = 7.8;
    this.height = 3.5;
    this.damping = 8;
    this.inVehicle = false;
  }

  setInVehicle(inVehicle) {
    this.inVehicle = inVehicle;
    this.distance = inVehicle ? 10.5 : 7.8;
    this.height = inVehicle ? 4.6 : 3.5;
    this.shoulderOffset = inVehicle ? 0 : 0.5;
  }

  update(dt, targetPos, targetYaw) {
    this.yaw = lerpAngle(this.yaw, targetYaw, clamp(dt * this.damping, 0, 1));
    this.pitch = clamp(this.pitch, -0.05, 0.58);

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

    // Collision avoidance: pull the camera in if a building blocks the view.
    if (this.worldBuilder && this.worldBuilder.collidesWithBuildings) {
      const dir = new THREE.Vector3().subVectors(desired, camTarget);
      const fullDist = dir.length();
      dir.normalize();
      let safeDist = fullDist;
      const steps = 8;
      for (let i = 1; i <= steps; i++) {
        const testDist = (fullDist * i) / steps;
        const testPos = camTarget.clone().addScaledVector(dir, testDist);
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
  }
}
