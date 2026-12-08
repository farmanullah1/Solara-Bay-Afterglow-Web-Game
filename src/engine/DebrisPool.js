/**
 * Debris pool for managing instanced debris objects (crumpled metal, crates, etc.).
 * Uses instanced rendering for efficient rendering of many small debris pieces.
 */
export class DebrisPool {
  /**
   * Create a new DebrisPool instance.
   * @param {THREE.Scene} scene - Three.js scene to add debris mesh to
   * @param {number} maxDebris - Maximum number of debris objects (default: 60)
   */
  constructor(scene, maxDebris = 60) {
    /** @type {THREE.Scene} Scene to add debris mesh to */
    this.scene = scene;
    /** @type {number} Maximum number of debris objects */
    this.max = maxDebris;
    /** @type {Array} Debris item data array */
    this.items = [];
    /** @type {number} Circular buffer cursor for debris reuse */
    this.cursor = 0;
    /** @type {Array} Disposal queue */
    this.disposeMe = [];

    const geo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc8c8c8,
      roughness: 0.72,
      metalness: 0.12,
      transparent: true,
      opacity: 1,
    });
    /** @type {THREE.InstancedMesh} Instanced mesh for debris rendering */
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

  /**
   * Spawn a debris object at a position with direction.
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {number} z - Z position
   * @param {THREE.Vector3} dirVec - Direction vector
   * @param {number} [speed=4.5] - Initial speed
   * @param {number} [size=1] - Size multiplier
   */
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

  /**
   * Write debris matrix to instanced mesh at given index.
   * @param {Object} item - Debris item data
   * @param {number} idx - Index in instanced mesh
   * @private
   */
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

  /**
   * Update all active debris (positions, rotation, lifecycle).
   * @param {number} dt - Delta time in seconds
   */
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

  /**
   * Dispose of debris pool resources.
   */
  dispose() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
  }
}
