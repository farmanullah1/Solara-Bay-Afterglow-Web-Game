import * as THREE from 'three';

const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const _velDir = new THREE.Vector3();

function makeStarFlashTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 245, 1)');
  g.addColorStop(0.32, 'rgba(255, 212, 128, 0.9)');
  g.addColorStop(0.75, 'rgba(255, 130, 50, 0.25)');
  g.addColorStop(1, 'rgba(255, 110, 30, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  ctx.fillStyle = 'rgba(255, 248, 224, 0.9)';
  ctx.beginPath();
  ctx.ellipse(32, 32, 29, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(32, 32, 4, 29, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeImpactSparkTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(16, 32, 1, 16, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 248, 1)');
  g.addColorStop(0.4, 'rgba(255, 220, 140, 0.85)');
  g.addColorStop(1, 'rgba(255, 140, 55, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STAR_FLASH_TEX = makeStarFlashTexture();
const IMPACT_SPARK_TEX = makeImpactSparkTexture();

function buildCrossedFlashGeometry() {
  const p1 = new THREE.PlaneGeometry(1, 1);
  const p2 = new THREE.PlaneGeometry(1, 1);
  p2.rotateY(Math.PI * 0.5);
  const pos1 = p1.attributes.position.array;
  const pos2 = p2.attributes.position.array;
  const uv1 = p1.attributes.uv.array;
  const uv2 = p2.attributes.uv.array;
  const idx1 = p1.index.array;
  const idx2 = p2.index.array;

  const positions = new Float32Array(pos1.length + pos2.length);
  positions.set(pos1, 0);
  positions.set(pos2, pos1.length);

  const uvs = new Float32Array(uv1.length + uv2.length);
  uvs.set(uv1, 0);
  uvs.set(uv2, uv1.length);

  const vertOffset = pos1.length / 3;
  const indices = new Uint16Array(idx1.length + idx2.length);
  indices.set(idx1, 0);
  for (let i = 0; i < idx2.length; i++) {
    indices[idx1.length + i] = idx2[i] + vertOffset;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  p1.dispose();
  p2.dispose();
  return geo;
}

export class MuzzleFlashPool {
  constructor(scene, maxFlashes = 16) {
    this.scene = scene;
    this.max = Math.max(1, maxFlashes);
    this.flashes = [];
    this.cursor = 0;

    const geo = buildCrossedFlashGeometry();
    const mat = new THREE.MeshBasicMaterial({
      map: STAR_FLASH_TEX,
      color: 0xffcc66,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.scene) this.scene.add(this.mesh);

    for (let i = 0; i < this.max; i++) {
      this.flashes.push({
        active: false,
        life: 0,
        maxLife: 0.05,
        pos: new THREE.Vector3(),
        rot: new THREE.Euler(),
        scale: 1,
        color: new THREE.Color(0xffcc66),
      });
      this.mesh.setMatrixAt(i, ZERO_MATRIX);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
  }

  spawn(origin, direction, config = {}) {
    const idx = this.cursor;
    const flash = this.flashes[idx];
    this.cursor = (this.cursor + 1) % this.max;

    const maxLife = config.duration || 0.05;
    const scale = config.scale || 0.35;

    flash.active = true;
    flash.life = maxLife;
    flash.maxLife = maxLife;
    flash.scale = scale;
    flash.color.setHex(config.color || 0xffcc66);
    flash.pos.copy(origin);
    flash.rot.set(
      Math.atan2(-direction.y, Math.hypot(direction.x, direction.z)),
      Math.atan2(direction.x, direction.z),
      (Math.random() - 0.5) * Math.PI * 2,
    );

    this._writeMatrix(flash, idx);
    this.mesh.instanceMatrix.needsUpdate = true;

    if (this.mesh.instanceColor) {
      this.mesh.setColorAt(idx, flash.color);
      this.mesh.instanceColor.needsUpdate = true;
    }

    return { index: idx, flash };
  }

  _writeMatrix(flash, idx) {
    const progress = 1 - flash.life / Math.max(0.001, flash.maxLife);
    const fadeScale = Math.max(0.05, 1 - progress * 1.4);
    const s = flash.scale * fadeScale;

    this._tmpObj.position.copy(flash.pos);
    this._tmpObj.rotation.copy(flash.rot);
    this._tmpObj.scale.set(s, s, s * 1.35);
    this._tmpObj.updateMatrix();
    this.mesh.setMatrixAt(idx, this._tmpObj.matrix);
  }

  update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    if (safeDt <= 0) return;
    let dirty = false;

    for (let i = 0; i < this.max; i++) {
      const flash = this.flashes[i];
      if (!flash.active) continue;
      dirty = true;
      flash.life -= safeDt;
      if (flash.life <= 0) {
        flash.active = false;
        this.mesh.setMatrixAt(i, ZERO_MATRIX);
      } else {
        this._writeMatrix(flash, i);
        if (this.mesh.instanceColor) {
          const progress = 1 - flash.life / Math.max(0.001, flash.maxLife);
          const alpha = Math.max(0, 1 - progress * 2);
          this._tmpColor.copy(flash.color).multiplyScalar(alpha);
          this.mesh.setColorAt(i, this._tmpColor);
        }
      }
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    if (this.mesh) {
      if (this.scene) this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    this.flashes = [];
  }
}

export class ImpactEffectPool {
  constructor(scene, maxEffects = 24) {
    this.scene = scene;
    this.max = Math.max(1, maxEffects);
    this.effects = [];
    this.cursor = 0;

    const geo = new THREE.PlaneGeometry(0.14, 0.42);
    const mat = new THREE.MeshBasicMaterial({
      map: IMPACT_SPARK_TEX,
      color: 0xffe29a,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.scene) this.scene.add(this.mesh);

    for (let i = 0; i < this.max; i++) {
      this.effects.push({
        active: false,
        life: 0,
        maxLife: 0.3,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
        color: new THREE.Color(0xffe29a),
        type: 'spark',
      });
      this.mesh.setMatrixAt(i, ZERO_MATRIX);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
  }

  spawn(position, normal, config = {}) {
    const idx = this.cursor;
    const effect = this.effects[idx];
    this.cursor = (this.cursor + 1) % this.max;

    const maxLife = config.maxLife || 0.3;
    const scale = config.scale || 1;

    effect.active = true;
    effect.life = maxLife;
    effect.maxLife = maxLife;
    effect.scale = scale;
    effect.color.setHex(config.color || 0xffe29a);
    effect.pos.copy(position).addScaledVector(normal, 0.05);
    effect.vel.set(
      normal.x * (config.velScale || 2) + (Math.random() - 0.5) * 1.5,
      Math.abs(normal.y) * (config.velScale || 2) + Math.random() * 3 + (config.upward || 1),
      normal.z * (config.velScale || 2) + (Math.random() - 0.5) * 1.5,
    );
    effect.type = config.type || 'spark';

    this._writeMatrix(effect, idx, 0.016);
    this.mesh.instanceMatrix.needsUpdate = true;

    if (this.mesh.instanceColor) {
      this.mesh.setColorAt(idx, effect.color);
      this.mesh.instanceColor.needsUpdate = true;
    }

    return { index: idx, effect };
  }

  spawnDebris(position, normal, config = {}) {
    const idx = this.cursor;
    const effect = this.effects[idx];
    this.cursor = (this.cursor + 1) % this.max;

    const maxLife = config.maxLife || 1.5;
    const scale = config.scale || 0.5;

    effect.active = true;
    effect.life = maxLife;
    effect.maxLife = maxLife;
    effect.scale = scale;
    effect.color.setHex(config.color || 0x887766);
    effect.pos.copy(position).addScaledVector(normal, 0.1);
    effect.vel.set(
      normal.x * 1.5 + (Math.random() - 0.5) * 2,
      4 + Math.random() * 4,
      normal.z * 1.5 + (Math.random() - 0.5) * 2,
    );
    effect.type = 'debris';

    this._writeMatrix(effect, idx, 0.016);
    this.mesh.instanceMatrix.needsUpdate = true;

    if (this.mesh.instanceColor) {
      this.mesh.setColorAt(idx, effect.color);
      this.mesh.instanceColor.needsUpdate = true;
    }

    return { index: idx, effect };
  }

  _writeMatrix(effect, idx, dt = 0.016) {
    const progress = 1 - effect.life / Math.max(0.001, effect.maxLife);
    const fadeScale = effect.type === 'debris' ? 1 : Math.max(0.15, 1 - progress * 1.15);
    const s = effect.scale * fadeScale;

    effect.pos.addScaledVector(effect.vel, dt);
    effect.vel.y -= 9.8 * dt;
    if (effect.type !== 'debris') effect.vel.multiplyScalar(0.95);

    _velDir.copy(effect.vel);
    if (_velDir.lengthSq() > 0.001) {
      _velDir.normalize();
      this._tmpObj.quaternion.setFromUnitVectors(UP, _velDir);
    } else {
      this._tmpObj.quaternion.identity();
    }
    this._tmpObj.position.copy(effect.pos);
    this._tmpObj.scale.set(s, s * 1.3, 1);
    this._tmpObj.updateMatrix();
    this.mesh.setMatrixAt(idx, this._tmpObj.matrix);
  }

  update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    if (safeDt <= 0) return;
    let dirty = false;

    for (let i = 0; i < this.max; i++) {
      const effect = this.effects[i];
      if (!effect.active) continue;
      dirty = true;
      effect.life -= safeDt;
      if (effect.life <= 0) {
        effect.active = false;
        this.mesh.setMatrixAt(i, ZERO_MATRIX);
      } else {
        this._writeMatrix(effect, i, safeDt);
        if (this.mesh.instanceColor) {
          const progress = 1 - effect.life / Math.max(0.001, effect.maxLife);
          const alpha = effect.type === 'debris' ? Math.max(0.3, 1 - progress) : Math.max(0, 1 - progress * 1.5);
          this._tmpColor.copy(effect.color).multiplyScalar(alpha);
          this.mesh.setColorAt(i, this._tmpColor);
        }
      }
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    if (this.mesh) {
      if (this.scene) this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    this.effects = [];
  }
}