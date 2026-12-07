import * as THREE from 'three';
import { clamp } from '../engine/Time.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

export class PoliceController {
  constructor(mesh) {
    this.mesh = mesh;
    this.mesh.visible = false;
    this.state = { active: false, velocity: 0, lastSiren: 0 };
  }

  update(dt, targetPos, inVehicle) {
    if (!this.state.active) return;
    const toTarget = v3(targetPos.x - this.mesh.position.x, 0, targetPos.z - this.mesh.position.z);
    const distance = toTarget.length();
    if (distance > 1) {
      const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
      this.mesh.rotation.y = lerpAngle(this.mesh.rotation.y, desiredYaw, clamp(dt * 1.4, 0, 1));
      this.state.velocity = lerp(this.state.velocity, 17, dt * .42);
      const forward = v3(Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y));
      const next = this.mesh.position.clone().addScaledVector(forward, this.state.velocity * dt);
      this.mesh.position.copy(next);
    }
    this.state.lastSiren += dt;
    if (this.state.lastSiren > .22) {
      this.state.lastSiren = 0;
      const [red, blue] = this.mesh.userData.siren || [];
      if (red && blue) { red.visible = Math.floor(Date.now() * 0.008) % 2 === 0; blue.visible = !red.visible; }
    }
    if (distance < 4.5 && inVehicle) {
      // slow player slightly
    }
  }

  spawnNear(pos, dir) {
    this.mesh.position.copy(pos).addScaledVector(dir, -42);
    this.mesh.position.y = 0;
    this.mesh.visible = true;
    this.state.active = true;
    this.state.velocity = 0;
  }

  deactivate() {
    this.state.active = false;
    this.mesh.visible = false;
  }
}
