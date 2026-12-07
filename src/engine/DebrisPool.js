import * as THREE from 'three';

const TEMP_VEL = new THREE.Vector3();
const TEMP_QUAT = new THREE.Quaternion();
const TEMP_SCALE = new THREE.Vector3();
const ZERO_SCALE = new THREE.Vector3(0, 0, 0);

export class DebrisPool {
  constructor(scene, maxDebris = 60) {
    this.scene = scene;
    this.max = maxDebris;
    this.items = [];
    this.cursor = 0;
    this.disposeMe = [];

    const geo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc8c8c8,
      roughness: 0.72,
      metalness: 0.12,
      transparent: true,
      opacity: 1,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.mesh);

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.max; i++) {
      this.items.push({
        active: false,
        life: 0,
        maxLife: 2.2,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotSpeed: 0,
        scale: 1,
        spinAxis: new THREE.Vector3(),
      });
      this.mesh.setMatrixAt(i, zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();
    this._tmpQuat = new THREE.Quaternion();
  }

  spawn(x, y, z, dirVec, speed = 4.5, size = 1) {
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    item.active = true;
    item.life = item.maxLife;
    item.pos.set(x, y, z);
    TEMP_VEL.copy(dirVec).normalize().multiplyScalar(speed * (0.6 + Math.random() * 0.8));
    TEMP_VEL.y += Math.random() * 2.2 + 1.0;
    item.vel.copy(TEMP_VEL);
    item.rotSpeed = (Math.random() - 0.5) * 9;
    item.scale = size * (0.6 + Math.random() * 0.5);
    item.spinAxis.set(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
    this._writeMatrix(item, this.cursor === 0 ? this.max - 1 : this.cursor - 1);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  _writeMatrix(item, idx) {
    const t = 1 - item.life / item.maxLife;
    const s = item.scale * (1 - t * 0.5);
    TEMP_QUAT.identity();
    if (item.rotSpeed !== 0) {
      TEMP_QUAT.setFromAxisAngle(item.spinAxis, item.rotSpeed * item.life * 1.6);
    }
    this._tmpObj.position.copy(item.pos);
    TEMP_SCALE.set(s, s, s);
    this._tmpObj.scale.copy(TEMP_SCALE);
    this._tmpObj.quaternion.copy(TEMP_QUAT);
    this._tmpObj.updateMatrix();
    this.mesh.setMatrixAt(idx, this._tmpObj.matrix);
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      const item = this.items[i];
      if (!item.active) continue;
      dirty = true;
      item.life -= dt;
      if (item.life <= 0) {
        item.active = false;
        this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
        continue;
      }
      item.pos.addScaledVector(item.vel, dt);
      item.vel.y -= 9.8 * dt;
      this._writeMatrix(item, i);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
  }
}
