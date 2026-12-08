import * as THREE from 'three';

const FORWARD = new THREE.Vector3(0, 0, 1);
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const _quat = new THREE.Quaternion();
const _color = new THREE.Color();

function makeScorchTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(26, 26, 28, 0.96)');
  g.addColorStop(0.42, 'rgba(58, 58, 62, 0.62)');
  g.addColorStop(1, 'rgba(90, 90, 96, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const SCORCH = makeScorchTexture();

/**
 * Pooled bullet impact decal system.
 * Caps total visible decals at `maxDecals` via a circular ring buffer and fades/retires decals over time.
 */
export class BulletDecals {
  constructor(scene, maxDecals = 48, defaultLife = 4.5) {
    this.scene = scene;
    this.max = Math.max(1, maxDecals);
    this.defaultLife = defaultLife;
    this.items = [];
    this.cursor = 0;
    this.activeCount = 0;

    const geo = new THREE.PlaneGeometry(0.42, 0.42);
    const mat = new THREE.MeshBasicMaterial({
      map: SCORCH,
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.scene) this.scene.add(this.mesh);

    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < this.max; i++) {
      this.items.push({
        active: false,
        life: 0,
        maxLife: defaultLife,
        pos: new THREE.Vector3(),
        normal: new THREE.Vector3(0, 0, 1),
        size: 1,
      });
      this.mesh.setMatrixAt(i, ZERO_MATRIX);
      this.mesh.setColorAt(i, white);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();
  }

  addPoint(x, y, z, normal, size = 1, maxLife = this.defaultLife) {
    const idx = this.cursor;
    const item = this.items[idx];
    this.cursor = (this.cursor + 1) % this.max;
    if (!item.active) this.activeCount++;
    item.active = true;
    item.maxLife = maxLife;
    item.life = maxLife;
    item.size = size;
    item.normal.copy(normal || FORWARD).normalize();
    item.pos.set(
      x + item.normal.x * 0.02,
      y + item.normal.y * 0.02,
      z + item.normal.z * 0.02,
    );
    this._writeMatrix(item, idx);
    if (this.mesh.instanceColor) {
      this.mesh.setColorAt(idx, _color.setRGB(1, 1, 1));
      this.mesh.instanceColor.needsUpdate = true;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  _writeMatrix(item, idx) {
    const progress = 1 - item.life / Math.max(0.001, item.maxLife);
    const fadeScale = progress > 0.7 ? Math.max(0.05, 1 - (progress - 0.7) / 0.3) : 1;
    const s = item.size * fadeScale;
    _quat.setFromUnitVectors(FORWARD, item.normal);
    this._tmpObj.position.copy(item.pos);
    this._tmpObj.scale.set(s, s, s);
    this._tmpObj.quaternion.copy(_quat);
    this._tmpObj.updateMatrix();
    this.mesh.setMatrixAt(idx, this._tmpObj.matrix);
  }

  update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    if (safeDt <= 0) return;
    let dirty = false;
    let colorDirty = false;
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
      const progress = 1 - item.life / Math.max(0.001, item.maxLife);
      const fade = progress > 0.6 ? Math.max(0.1, 1 - (progress - 0.6) / 0.4) : 1;
      this._writeMatrix(item, i);
      if (this.mesh.instanceColor) {
        _color.setRGB(fade, fade, fade);
        this.mesh.setColorAt(i, _color);
        colorDirty = true;
      }
    }
    this.activeCount = active;
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
    if (colorDirty && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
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
