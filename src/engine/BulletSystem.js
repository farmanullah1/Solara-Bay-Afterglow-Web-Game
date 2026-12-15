import * as THREE from 'three';
import { COLLISION_LAYERS } from './PhysicsWorld.js';

const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _fireDir = new THREE.Vector3();
const _negDir = new THREE.Vector3();
const _probe = new THREE.Vector3();
const _center = new THREE.Vector3();
const _bestPoint = new THREE.Vector3();
const _bestNormal = new THREE.Vector3();
const _propImpulse = new THREE.Vector3();
const _headCenter = new THREE.Vector3();
const _hitPtTmp = new THREE.Vector3();

function raySphereIntersect(origin, dir, center, radius, maxRange) {
  const ocX = origin.x - center.x;
  const ocY = origin.y - center.y;
  const ocZ = origin.z - center.z;
  const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
  const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t >= 0.05 && t <= maxRange) return t;
  return null;
}

function makeMuzzleFlashTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 64, 64);
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 240, 1)');
  grad.addColorStop(0.28, 'rgba(255, 215, 130, 0.92)');
  grad.addColorStop(0.65, 'rgba(255, 145, 70, 0.4)');
  grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();
  // Four subtle directional flare spikes
  ctx.fillStyle = 'rgba(255, 248, 220, 0.85)';
  ctx.beginPath();
  ctx.ellipse(32, 32, 28, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(32, 32, 3.2, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const MUZZLE_TEXTURE = makeMuzzleFlashTexture();

/**
 * Pooled bullet raycast, muzzle flash sprite, and instanced tracer streak system.
 * Fires raycasts against Rapier static/prop colliders, vehicles, pedestrians, and police,
 * spawning pooled tracers, pooled muzzle flash sprites, impact decals, and sparks.
 */
export class BulletSystem {
  constructor(scene, physics = null, decals = null, particles = null, maxTracers = 32, maxFlashes = 12) {
    this.scene = scene;
    this.physics = physics;
    this.decals = decals;
    this.particles = particles;
    this.max = Math.max(1, maxTracers);
    this.tracers = [];
    this.cursor = 0;
    this.visualIntensity = 1.0;

    const geo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe29a,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.scene) this.scene.add(this.mesh);

    for (let i = 0; i < this.max; i++) {
      this.tracers.push({ active: false, life: 0, maxLife: 0.12, start: new THREE.Vector3(), end: new THREE.Vector3() });
      this.mesh.setMatrixAt(i, ZERO_MATRIX);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this._tmpObj = new THREE.Object3D();

    // Pooled THREE.Sprite muzzle flash ring buffer
    this.maxFlashes = Math.max(2, maxFlashes);
    this.flashes = [];
    this.flashCursor = 0;
    for (let i = 0; i < this.maxFlashes; i++) {
      const sMat = new THREE.SpriteMaterial({
        map: MUZZLE_TEXTURE,
        color: 0xffd27d,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(sMat);
      sprite.visible = false;
      sprite.scale.set(0.65, 0.65, 0.65);
      if (this.scene) this.scene.add(sprite);
      this.flashes.push({ active: false, life: 0, maxLife: 0.065, baseScale: 0.65, sprite });
    }
  }

  setVisualIntensity(intensity = 1.0) {
    const n = Number(intensity);
    this.visualIntensity = Number.isFinite(n) ? Math.max(0.1, Math.min(1.5, n)) : 1.0;
  }

  spawnMuzzleFlash(pos, { scale = 1.0, color = 0xffd27d, reducedMotion = false } = {}) {
    if (!pos || this.flashes.length === 0) return null;
    const item = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % this.maxFlashes;
    const intensityScale = reducedMotion ? Math.min(0.45, this.visualIntensity * 0.45) : this.visualIntensity;
    item.active = true;
    item.maxLife = reducedMotion ? 0.04 : 0.065;
    item.life = item.maxLife;
    item.baseScale = Math.max(0.28, 0.68 * scale * intensityScale);
    item.sprite.position.copy(pos);
    item.sprite.material.color.setHex(color);
    item.sprite.material.opacity = Math.min(1, 0.92 * intensityScale);
    item.sprite.material.rotation = Math.random() * Math.PI * 2;
    item.sprite.scale.set(item.baseScale, item.baseScale, 1);
    item.sprite.visible = true;
    return item;
  }

  _spawnTracer(start, end) {
    const idx = this.cursor;
    const tr = this.tracers[idx];
    this.cursor = (this.cursor + 1) % this.max;
    tr.active = true;
    tr.maxLife = 0.12;
    tr.life = 0.12;
    tr.start.copy(start);
    tr.end.copy(end);
    this._writeTracerMatrix(tr, idx);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  _writeTracerMatrix(tr, idx) {
    _dir.subVectors(tr.end, tr.start);
    const len = _dir.length();
    if (len < 0.05) {
      this.mesh.setMatrixAt(idx, ZERO_MATRIX);
      return;
    }
    _dir.divideScalar(len);
    _mid.addVectors(tr.start, tr.end).multiplyScalar(0.5);
    _quat.setFromUnitVectors(UP, _dir);
    const thickness = Math.max(0.15, (tr.life / tr.maxLife) * Math.min(1.25, this.visualIntensity));
    this._tmpObj.position.copy(_mid);
    this._tmpObj.quaternion.copy(_quat);
    this._tmpObj.scale.set(thickness, len, thickness);
    this._tmpObj.updateMatrix();
    this.mesh.setMatrixAt(idx, this._tmpObj.matrix);
  }

  /**
   * Cast a bullet ray, spawn a tracer + optional muzzle flash, place impact decals & sparks, and apply physical impulse.
   */
  fire({
    origin,
    direction,
    maxRange = 65,
    npcs = [],
    policeUnits = [],
    vehicles = [],
    worldBuilder = null,
    damage = 25,
    impulse = 7.5,
    headMult = 2.0,
    muzzleScale = 1.0,
    muzzleColor = 0xffd27d,
    reducedMotion = false,
    spawnFlash = true,
  }) {
    const dir = _fireDir.copy(direction).normalize();
    _negDir.copy(dir).negate();
    _bestPoint.copy(origin).addScaledVector(dir, maxRange);
    _bestNormal.copy(_negDir);
    const bestHit = {
      type: 'none',
      distance: maxRange,
      point: _bestPoint,
      normal: _bestNormal,
      target: null,
      hitzone: null,
      damageMult: 1.0,
    };

    // 1. Rapier raycast against static world & destructible props
    if (this.physics && typeof this.physics.isWasmReady === 'function' && this.physics.isWasmReady()) {
      const rHit = this.physics.castRay(
        origin,
        dir,
        maxRange,
        COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PROPS,
        this.physics.playerCollider ? this.physics.playerCollider.handle : null,
      );
      if (rHit && rHit.distance < bestHit.distance) {
        const isProp = rHit.owner && rHit.owner.ownerType === 'prop';
        bestHit.type = isProp ? 'prop' : 'world';
        bestHit.distance = rHit.distance;
        _bestPoint.copy(rHit.point);
        _bestNormal.copy(rHit.normal);
        bestHit.target = isProp ? rHit.owner.ownerRef : null;
      }
    } else if (worldBuilder && typeof worldBuilder.collidesWithBuildings === 'function') {
      // Analytic ray march fallback against building AABBs when pre-WASM
      const step = 1.25;
      for (let d = 1.0; d <= maxRange; d += step) {
        _probe.copy(origin).addScaledVector(dir, d);
        if (_probe.y <= 0) {
          bestHit.type = 'world';
          bestHit.distance = d;
          _bestPoint.set(_probe.x, 0.02, _probe.z);
          _bestNormal.set(0, 1, 0);
          bestHit.target = null;
          break;
        }
        if (worldBuilder.collidesWithBuildings(_probe, 0.2, { allowWater: true, y: _probe.y })) {
          bestHit.type = 'world';
          bestHit.distance = d;
          _bestPoint.copy(_probe);
          _bestNormal.copy(_negDir);
          bestHit.target = null;
          break;
        }
      }
    }

    // 2. Analytic ray-sphere against destructible props (ensures pre-WASM hits too)
    if (this.physics && Array.isArray(this.physics.props)) {
      for (let i = 0; i < this.physics.props.length; i++) {
        const p = this.physics.props[i];
        if (!p || p.destroyed) continue;
        const d = raySphereIntersect(origin, dir, p.pos, p.radius + 0.12, bestHit.distance);
        if (d !== null && d < bestHit.distance) {
          bestHit.type = 'prop';
          bestHit.distance = d;
          _bestPoint.copy(origin).addScaledVector(dir, d);
          _bestNormal.copy(_bestPoint).sub(p.pos).normalize();
          bestHit.target = p;
        }
      }
    }

    // 3. NPCs (head + torso/limb hitzones)
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (!npc || npc.dead) continue;
      _headCenter.set(npc.position.x, npc.position.y + 1.6, npc.position.z);
      const dHead = raySphereIntersect(origin, dir, _headCenter, 0.27, bestHit.distance);
      _center.set(npc.position.x, npc.position.y + 0.92, npc.position.z);
      const dBody = raySphereIntersect(origin, dir, _center, 0.56, bestHit.distance);
      let d = null;
      let forceHead = false;
      if (dHead !== null && (dBody === null || dHead <= dBody + 0.08)) {
        d = dHead;
        forceHead = true;
      } else if (dBody !== null) {
        d = dBody;
      }
      if (d !== null && d < bestHit.distance) {
        bestHit.type = 'npc';
        bestHit.distance = d;
        _bestPoint.copy(origin).addScaledVector(dir, d);
        _bestNormal.copy(_negDir);
        bestHit.target = npc;
        const relY = _bestPoint.y - npc.position.y;
        if (forceHead || relY >= 1.44) {
          bestHit.hitzone = 'head';
          bestHit.damageMult = headMult;
        } else if (relY < 0.72) {
          bestHit.hitzone = 'limb';
          bestHit.damageMult = 0.78;
        } else {
          bestHit.hitzone = 'torso';
          bestHit.damageMult = 1.0;
        }
      }
    }

    // 4. Police units (head + torso/limb hitzones)
    for (let i = 0; i < policeUnits.length; i++) {
      const unit = policeUnits[i];
      if (!unit || unit.state === 'idle' || !unit.mesh) continue;
      _headCenter.set(unit.mesh.position.x, unit.mesh.position.y + 1.62, unit.mesh.position.z);
      const dHead = raySphereIntersect(origin, dir, _headCenter, 0.28, bestHit.distance);
      _center.set(unit.mesh.position.x, unit.mesh.position.y + 0.95, unit.mesh.position.z);
      const dBody = raySphereIntersect(origin, dir, _center, 1.55, bestHit.distance);
      let d = null;
      let forceHead = false;
      if (dHead !== null && (dBody === null || dHead <= dBody + 0.15)) {
        d = dHead;
        forceHead = true;
      } else if (dBody !== null) {
        d = dBody;
      }
      if (d !== null && d < bestHit.distance) {
        bestHit.type = 'police';
        bestHit.distance = d;
        _bestPoint.copy(origin).addScaledVector(dir, d);
        _bestNormal.copy(_negDir);
        bestHit.target = unit;
        const relY = _bestPoint.y - unit.mesh.position.y;
        if (forceHead || relY >= 1.45) {
          bestHit.hitzone = 'head';
          bestHit.damageMult = headMult;
        } else if (relY < 0.68) {
          bestHit.hitzone = 'limb';
          bestHit.damageMult = 0.8;
        } else {
          bestHit.hitzone = 'torso';
          bestHit.damageMult = 1.0;
        }
      }
    }

    // 5. Parked / world vehicles (engine / tire / body hitzones)
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const vPos = v && (v.position || v.mesh?.position);
      if (!vPos) continue;
      _center.set(vPos.x, (vPos.y || 0) + 0.85, vPos.z);
      const d = raySphereIntersect(origin, dir, _center, 1.65, bestHit.distance);
      if (d !== null && d < bestHit.distance) {
        bestHit.type = 'vehicle';
        bestHit.distance = d;
        _bestPoint.copy(origin).addScaledVector(dir, d);
        _bestNormal.copy(_negDir);
        bestHit.target = v;
        _hitPtTmp.copy(_bestPoint).sub(vPos);
        if (_hitPtTmp.y < 0.52) {
          bestHit.hitzone = 'vehicleTire';
          bestHit.damageMult = 1.35;
        } else if (Math.abs(_hitPtTmp.z) > 1.05 || Math.abs(_hitPtTmp.x) > 1.05) {
          bestHit.hitzone = 'vehicleEngine';
          bestHit.damageMult = 1.55;
        } else {
          bestHit.hitzone = 'vehicleBody';
          bestHit.damageMult = 1.0;
        }
      }
    }

    if (spawnFlash) {
      this.spawnMuzzleFlash(origin, { scale: muzzleScale, color: muzzleColor, reducedMotion });
    }
    this._spawnTracer(origin, bestHit.point);

    if (bestHit.type !== 'none') {
      if (this.decals && (bestHit.type === 'world' || bestHit.type === 'prop' || bestHit.type === 'vehicle' || bestHit.type === 'police')) {
        this.decals.addPoint(bestHit.point.x, bestHit.point.y, bestHit.point.z, bestHit.normal);
      }
      if (this.particles && (bestHit.type === 'world' || bestHit.type === 'vehicle' || bestHit.type === 'police' || bestHit.type === 'prop')) {
        this.particles.emitSparks(bestHit.point, this.visualIntensity);
      }
      if (bestHit.type === 'prop' && bestHit.target && this.physics) {
        _propImpulse.copy(dir).multiplyScalar(impulse);
        this.physics.applyImpulseToProp(bestHit.target, _propImpulse, damage);
      }
    }

    return bestHit;
  }

  update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    if (safeDt <= 0) return;
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      const tr = this.tracers[i];
      if (!tr.active) continue;
      dirty = true;
      tr.life -= safeDt;
      if (tr.life <= 0) {
        tr.active = false;
        this.mesh.setMatrixAt(i, ZERO_MATRIX);
      } else {
        this._writeTracerMatrix(tr, i);
      }
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      if (!f.active) continue;
      f.life -= safeDt;
      if (f.life <= 0) {
        f.active = false;
        f.sprite.visible = false;
        f.sprite.material.opacity = 0;
      } else {
        const u = f.life / f.maxLife;
        const s = f.baseScale * (0.7 + 0.5 * u);
        f.sprite.scale.set(s, s, 1);
        f.sprite.material.opacity = u * 0.9;
      }
    }
  }

  dispose() {
    if (this.mesh) {
      if (this.scene) this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      if (f.sprite) {
        if (this.scene) this.scene.remove(f.sprite);
        f.sprite.material.dispose();
      }
    }
    this.flashes = [];
    this.tracers = [];
  }
}
