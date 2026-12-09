import * as THREE from 'three';
import { equipmentCatalog } from '../../data/combat/equipment-catalog.js';

export class MuzzleFlashPool {
  constructor(scene, maxFlashes = 16) {
    this.scene = scene;
    this.max = Math.max(1, maxFlashes);
    this.flashes = [];
    this.cursor = 0;

    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffcc66,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.scene) this.scene.add(this.mesh);

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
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
      this.mesh.setMatrixAt(i, zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();
  }

  spawn(origin, direction, config) {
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
      (Math.random() - 0.5) * Math.PI * 2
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
    const fadeScale = Math.max(0.05, 1 - progress * 1.5);
    const s = flash.scale * fadeScale;

    this._tmpObj.position.copy(flash.pos);
    this._tmpObj.rotation.copy(flash.rot);
    this._tmpObj.scale.set(s, s, s);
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
        const zero = new THREE.Matrix4().makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, zero);
      } else {
        this._writeMatrix(flash, i);
        if (this.mesh.instanceColor) {
          const progress = 1 - flash.life / Math.max(0.001, flash.maxLife);
          const alpha = Math.max(0, 1 - progress * 2);
          const color = flash.color.clone().multiplyScalar(alpha);
          this.mesh.setColorAt(i, color);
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

    const geo = new THREE.SphereGeometry(0.08, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe29a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.scene) this.scene.add(this.mesh);

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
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
      this.mesh.setMatrixAt(i, zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();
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
      normal.z * (config.velScale || 2) + (Math.random() - 0.5) * 1.5
    );
    effect.type = config.type || 'spark';

    this._writeMatrix(effect, idx);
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
      normal.z * 1.5 + (Math.random() - 0.5) * 2
    );
    effect.type = 'debris';

    this._writeMatrix(effect, idx);
    this.mesh.instanceMatrix.needsUpdate = true;

    if (this.mesh.instanceColor) {
      this.mesh.setColorAt(idx, effect.color);
      this.mesh.instanceColor.needsUpdate = true;
    }

    return { index: idx, effect };
  }

  _writeMatrix(effect, idx) {
    const progress = 1 - effect.life / Math.max(0.001, effect.maxLife);
    const fadeScale = effect.type === 'debris' ? 1 : Math.max(0.1, 1 - progress * 1.2);
    const s = effect.scale * fadeScale;

    if (effect.type === 'debris') {
      effect.vel.y -= 9.8 * 0.016;
      effect.pos.addScaledVector(effect.vel, 0.016);
    } else {
      effect.pos.addScaledVector(effect.vel, 0.016);
      effect.vel.y -= 9.8 * 0.016;
      effect.vel.multiplyScalar(0.95);
    }

    this._tmpObj.position.copy(effect.pos);
    this._tmpObj.scale.set(s, s, s);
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
        const zero = new THREE.Matrix4().makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, zero);
      } else {
        this._writeMatrix(effect, i);
        if (this.mesh.instanceColor) {
          const progress = 1 - effect.life / Math.max(0.001, effect.maxLife);
          const alpha = effect.type === 'debris' ? Math.max(0.3, 1 - progress) : Math.max(0, 1 - progress * 1.5);
          const color = effect.color.clone().multiplyScalar(alpha);
          this.mesh.setColorAt(i, color);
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