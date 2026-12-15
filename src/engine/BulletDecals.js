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

function makeSkidTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 64, 64);
  const drawStrip = (x, w) => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(18, 20, 24, 0)');
    g.addColorStop(0.2, 'rgba(18, 20, 24, 0.72)');
    g.addColorStop(0.8, 'rgba(18, 20, 24, 0.72)');
    g.addColorStop(1, 'rgba(18, 20, 24, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, 64);
  };
  drawStrip(6, 16);
  drawStrip(42, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const SCORCH = makeScorchTexture();
const SKID_TEX = makeSkidTexture();

/**
 * Pooled bullet impact decal and vehicle drift tire skid mark system.
 * Caps visible decals and skids via ring buffers and fades them cleanly.
 */
export class BulletDecals {
  constructor(scene, maxDecals = 48, defaultLife = 4.5, maxSkids = 96) {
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

    // Pooled vehicle tire skid marks
    this.maxSkids = Math.max(8, maxSkids);
    this.skids = [];
    this.skidCursor = 0;
    const skidGeo = new THREE.PlaneGeometry(1.5, 1.15);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      map: SKID_TEX,
      color: 0x1a1e24,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.scene) this.scene.add(this.skidMesh);
    for (let i = 0; i < this.maxSkids; i++) {
      this.skids.push({
        active: false,
        life: 0,
        maxLife: 10.0,
        pos: new THREE.Vector3(),
        yaw: 0,
        scale: 1,
      });
      this.skidMesh.setMatrixAt(i, ZERO_MATRIX);
      this.skidMesh.setColorAt(i, white);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;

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

  addSkidSegment(x, y, z, yaw = 0, scale = 1, maxLife = 10.0) {
    if (!this.skidMesh || this.skids.length === 0) return;
    const idx = this.skidCursor;
    const sk = this.skids[idx];
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
    sk.active = true;
    sk.life = maxLife;
    sk.maxLife = maxLife;
    sk.pos.set(x, (y || 0) + 0.03, z);
    sk.yaw = yaw;
    sk.scale = scale;
    this._tmpObj.position.copy(sk.pos);
    this._tmpObj.rotation.set(0, yaw, 0);
    this._tmpObj.scale.set(scale, 1, scale);
    this._tmpObj.updateMatrix();
    this.skidMesh.setMatrixAt(idx, this._tmpObj.matrix);
    if (this.skidMesh.instanceColor) {
      this.skidMesh.setColorAt(idx, _color.setRGB(1, 1, 1));
      this.skidMesh.instanceColor.needsUpdate = true;
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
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

    if (this.skidMesh) {
      let skidDirty = false;
      let skidColorDirty = false;
      for (let i = 0; i < this.maxSkids; i++) {
        const sk = this.skids[i];
        if (!sk.active) continue;
        sk.life -= safeDt;
        if (sk.life <= 0) {
          sk.active = false;
          this.skidMesh.setMatrixAt(i, ZERO_MATRIX);
          skidDirty = true;
          continue;
        }
        const progress = 1 - sk.life / Math.max(0.001, sk.maxLife);
        if (progress > 0.65 && this.skidMesh.instanceColor) {
          const fade = Math.max(0.08, 1 - (progress - 0.65) / 0.35);
          this.skidMesh.setColorAt(i, _color.setRGB(fade, fade, fade));
          skidColorDirty = true;
        }
      }
      if (skidDirty) this.skidMesh.instanceMatrix.needsUpdate = true;
      if (skidColorDirty && this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    if (this.mesh) {
      if (this.scene) this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    if (this.skidMesh) {
      if (this.scene) this.scene.remove(this.skidMesh);
      this.skidMesh.geometry.dispose();
      this.skidMesh.material.dispose();
      this.skidMesh = null;
    }
    this.items = [];
    this.skids = [];
    this.activeCount = 0;
  }
}
