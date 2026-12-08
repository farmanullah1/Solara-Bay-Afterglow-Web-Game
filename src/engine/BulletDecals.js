import * as THREE from 'three';

const FORWARD = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Create a canvas texture for scorch/decal marks.
 * @returns {THREE.CanvasTexture} A canvas texture with a radial gradient scorch mark
 */
function makeScorchTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(38, 38, 40, 0.95)');
  g.addColorStop(0.45, 'rgba(70, 70, 72, 0.55)');
  g.addColorStop(1, 'rgba(110, 110, 112, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const SCORCH = makeScorchTexture();

/**
 * Bullet decal system for impact marks on surfaces.
 * Uses instanced meshes for efficient rendering of many decals.
 */
export class BulletDecals {
  /**
   * Create a new BulletDecals instance.
   * @param {THREE.Scene} scene - Three.js scene to add decals to
   * @param {number} maxDecals - Maximum number of active decals (default: 40)
   */
  constructor(scene, maxDecals = 40) {
    /** @type {THREE.Scene} Scene to add decals to */
    this.scene = scene;
    /** @type {number} Maximum number of active decals */
    this.max = maxDecals;
    /** @type {Array} Decal item data array */
    this.items = [];
    /** @type {number} Circular buffer cursor for decal reuse */
    this.cursor = 0;

    const geo = new THREE.PlaneGeometry(0.7, 0.7);
    const mat = new THREE.MeshBasicMaterial({
      map: SCORCH,
      transparent: true,
      depthWrite: false,
      opacity: 1,
      blending: THREE.NormalBlending,
      depthTest: true,
    });
    /** @type {THREE.InstancedMesh} Instanced mesh for decal rendering */
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.mesh);

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.max; i++) {
      this.items.push({
        active: false,
        life: 0,
        maxLife: 1.2,
        pos: new THREE.Vector3(),
        normal: new THREE.Vector3(0, 0, 1),
        matrix: new THREE.Matrix4(),
      });
      this.mesh.setMatrixAt(i, zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();
  }

  /**
   * Add a decal at a position with a surface normal.
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {number} z - Z position
   * @param {THREE.Vector3} normal - Surface normal direction
   */
  addPoint(x, y, z, normal) {
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    item.active = true;
    item.life = item.maxLife;
    item.pos.set(x, y, z);
    item.normal.copy(normal).normalize();
    this._writeMatrix(item, this.cursor === 0 ? this.max - 1 : this.cursor - 1);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Write decal matrix to instanced mesh at given index.
   * @param {Object} item - Decal item data
   * @param {number} idx - Index in instanced mesh
   * @private
   */
  _writeMatrix(item, idx) {
    const t = 1 - item.life / item.maxLife;
    const s = 1 - t * 0.18;
    const quat = new THREE.Quaternion().setFromUnitVectors(FORWARD, item.normal);
    this._tmpObj.position.copy(item.pos);
    this._tmpObj.scale.set(s, s, s);
    this._tmpObj.quaternion.copy(quat);
    this._tmpObj.updateMatrix();
    this.mesh.setMatrixAt(idx, this._tmpObj.matrix);
  }

  /**
   * Update all active decals (fade out over time).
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
      const fade = 1 - (1 - item.life / item.maxLife) * 0.45;
      this._writeMatrix(item, i);
      if (this.mesh.instanceColor) {
        const c = new THREE.Color(1, 1, 1).multiplyScalar(fade);
        this.mesh.setColorAt(i, c);
        this.mesh.instanceColor.needsUpdate = true;
      }
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Dispose of decal system resources.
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
