import * as THREE from 'three';

const TEMP_VEL = new THREE.Vector3();
const TEMP_JITTER = new THREE.Vector3();
const TEMP_QUAT = new THREE.Quaternion();
const TEMP_SCALE = new THREE.Vector3();
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Debris pool for managing instanced debris objects (splintered crates, bent bins, cones).
 * Caps active debris count, handles ground bounce/friction, and automatically retires items after timeout.
 */
export class DebrisPool {
  /**
   * @param {THREE.Scene|null} scene - Three.js scene to add debris mesh to
   * @param {number} maxDebris - Maximum number of pooled debris objects (default: 48)
   */
  constructor(scene, maxDebris = 48) {
    this.scene = scene;
    this.max = Math.max(1, maxDebris);
    this.items = [];
    this.cursor = 0;
    this.activeCount = 0;

    const geo = new THREE.BoxGeometry(0.32, 0.24, 0.32);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.14,
      transparent: true,
      opacity: 1,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.scene) this.scene.add(this.mesh);

    const white = new THREE.Color(0xd8c3a5);
    for (let i = 0; i < this.max; i++) {
      this.items.push({
        active: false,
        life: 0,
        maxLife: 2.4,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotSpeed: 0,
        scale: 1,
        spinAxis: new THREE.Vector3(0, 1, 0),
      });
      this.mesh.setMatrixAt(i, ZERO_MATRIX);
      this.mesh.setColorAt(i, white);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
  }

  /**
   * Spawn a debris chunk at a position with impulse direction and optional color.
   */
  spawn(x, y, z, dirVec, speed = 5.5, size = 1, color = 0xc8a477, maxLife = 2.4) {
    const idx = this.cursor;
    const item = this.items[idx];
    this.cursor = (this.cursor + 1) % this.max;
    if (!item.active) this.activeCount++;
    item.active = true;
    item.maxLife = maxLife;
    item.life = maxLife;
    item.pos.set(x, y, z);
    if (dirVec && dirVec.lengthSq() > 0.0001) {
      TEMP_VEL.copy(dirVec).normalize().multiplyScalar(speed * (0.65 + Math.random() * 0.65));
    } else {
      TEMP_VEL.set((Math.random() - 0.5) * speed, speed * 0.5, (Math.random() - 0.5) * speed);
    }
    TEMP_VEL.y += 1.8 + Math.random() * 2.5;
    item.vel.copy(TEMP_VEL);
    item.rotSpeed = (Math.random() - 0.5) * 11;
    item.scale = size * (0.65 + Math.random() * 0.5);
    item.spinAxis.set(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();

    if (this.mesh.instanceColor) {
      this._tmpColor.setHex(color);
      this.mesh.setColorAt(idx, this._tmpColor);
      this.mesh.instanceColor.needsUpdate = true;
    }
    this._writeMatrix(item, idx);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  spawnBurst(x, y, z, impulseDir, count = 6, color = 0xc8a477) {
    const clampedCount = Math.min(count, this.max);
    for (let i = 0; i < clampedCount; i++) {
      TEMP_JITTER.set(
        (impulseDir?.x || 0) + (Math.random() - 0.5) * 2.2,
        0.5 + Math.random() * 1.4,
        (impulseDir?.z || 0) + (Math.random() - 0.5) * 2.2,
      );
      this.spawn(
        x + (Math.random() - 0.5) * 0.45,
        y + 0.25 + Math.random() * 0.45,
        z + (Math.random() - 0.5) * 0.45,
        TEMP_JITTER,
        4.5 + Math.random() * 4.5,
        0.85,
        color,
      );
    }
  }

  _writeMatrix(item, idx) {
    const t = 1 - item.life / item.maxLife;
    const shrink = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    const s = Math.max(0.01, item.scale * shrink);
    TEMP_QUAT.setFromAxisAngle(item.spinAxis, item.rotSpeed * (item.maxLife - item.life));
    this._tmpObj.position.copy(item.pos);
    TEMP_SCALE.set(s, s, s);
    this._tmpObj.scale.copy(TEMP_SCALE);
    this._tmpObj.quaternion.copy(TEMP_QUAT);
    this._tmpObj.updateMatrix();
    this.mesh.setMatrixAt(idx, this._tmpObj.matrix);
  }

  update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    if (safeDt <= 0) return;
    let dirty = false;
    let active = 0;
    for (let i = 0; i < this.max; i++) {
      const item = this.items[i];
      if (!item.active) continue;
      dirty = true;
      item.life -= safeDt;
      if (item.life <= 0) {
        item.active = false;
        this.mesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }
      active++;
      item.vel.y -= 18.0 * safeDt;
      item.pos.addScaledVector(item.vel, safeDt);
      if (item.pos.y < 0.12) {
        item.pos.y = 0.12;
        if (item.vel.y < -1.0) {
          item.vel.y = -item.vel.y * 0.38;
        } else {
          item.vel.y = 0;
        }
        item.vel.x *= Math.max(0, 1 - safeDt * 5.2);
        item.vel.z *= Math.max(0, 1 - safeDt * 5.2);
        item.rotSpeed *= Math.max(0, 1 - safeDt * 4.0);
      }
      this._writeMatrix(item, i);
    }
    this.activeCount = active;
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    if (this.mesh) {
      if (this.scene) this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    this.items = [];
    this.activeCount = 0;
  }
}
