import * as THREE from 'three';
import { COLLISION_LAYERS } from './PhysicsWorld.js';

const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();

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

/**
 * Pooled bullet raycast + instanced tracer streak system.
 * Fires raycasts against Rapier static/prop colliders, vehicles, pedestrians, and police,
 * spawning pooled tracers, impact decals, and sparks.
 */
export class BulletSystem {
  constructor(scene, physics = null, decals = null, particles = null, maxTracers = 32) {
    this.scene = scene;
    this.physics = physics;
    this.decals = decals;
    this.particles = particles;
    this.max = Math.max(1, maxTracers);
    this.tracers = [];
    this.cursor = 0;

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
    const thickness = Math.max(0.15, tr.life / tr.maxLife);
    this._tmpObj.position.copy(_mid);
    this._tmpObj.quaternion.copy(_quat);
    this._tmpObj.scale.set(thickness, len, thickness);
    this._tmpObj.updateMatrix();
    this.mesh.setMatrixAt(idx, this._tmpObj.matrix);
  }

  /**
   * Cast a bullet ray, spawn a tracer, place impact decals & sparks, and apply physical impulse.
   */
  fire({ origin, direction, maxRange = 65, npcs = [], policeUnits = [], vehicles = [], worldBuilder = null, damage = 25, impulse = 7.5 }) {
    const dir = direction.clone().normalize();
    let bestHit = {
      type: 'none',
      distance: maxRange,
      point: origin.clone().addScaledVector(dir, maxRange),
      normal: dir.clone().negate(),
      target: null,
    };

    // 1. Rapier raycast against static world & destructible props
    if (this.physics && this.physics.isWasmReady()) {
      const rHit = this.physics.castRay(
        origin,
        dir,
        maxRange,
        COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PROPS,
        this.physics.playerCollider ? this.physics.playerCollider.handle : null,
      );
      if (rHit && rHit.distance < bestHit.distance) {
        const isProp = rHit.owner && rHit.owner.ownerType === 'prop';
        bestHit = {
          type: isProp ? 'prop' : 'world',
          distance: rHit.distance,
          point: rHit.point,
          normal: rHit.normal,
          target: isProp ? rHit.owner.ownerRef : null,
        };
      }
    } else if (worldBuilder && typeof worldBuilder.collidesWithBuildings === 'function') {
      // Analytic ray march fallback against building AABBs when pre-WASM
      const step = 1.25;
      const probe = new THREE.Vector3();
      for (let d = 1.0; d <= maxRange; d += step) {
        probe.copy(origin).addScaledVector(dir, d);
        if (probe.y <= 0) {
          bestHit = { type: 'world', distance: d, point: new THREE.Vector3(probe.x, 0.02, probe.z), normal: new THREE.Vector3(0, 1, 0), target: null };
          break;
        }
        if (worldBuilder.collidesWithBuildings(probe, 0.2, { allowWater: true, y: probe.y })) {
          bestHit = { type: 'world', distance: d, point: probe.clone(), normal: dir.clone().negate(), target: null };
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
          const hitPt = origin.clone().addScaledVector(dir, d);
          bestHit = {
            type: 'prop',
            distance: d,
            point: hitPt,
            normal: hitPt.clone().sub(p.pos).normalize(),
            target: p,
          };
        }
      }
    }

    // 3. NPCs
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (!npc || npc.dead) continue;
      const center = new THREE.Vector3(npc.position.x, npc.position.y + 0.95, npc.position.z);
      const d = raySphereIntersect(origin, dir, center, 0.55, bestHit.distance);
      if (d !== null && d < bestHit.distance) {
        const hitPt = origin.clone().addScaledVector(dir, d);
        bestHit = { type: 'npc', distance: d, point: hitPt, normal: dir.clone().negate(), target: npc };
      }
    }

    // 4. Police units
    for (let i = 0; i < policeUnits.length; i++) {
      const unit = policeUnits[i];
      if (!unit || unit.state === 'idle' || !unit.mesh) continue;
      const center = new THREE.Vector3(unit.mesh.position.x, unit.mesh.position.y + 0.95, unit.mesh.position.z);
      const d = raySphereIntersect(origin, dir, center, 1.55, bestHit.distance);
      if (d !== null && d < bestHit.distance) {
        const hitPt = origin.clone().addScaledVector(dir, d);
        bestHit = { type: 'police', distance: d, point: hitPt, normal: dir.clone().negate(), target: unit };
      }
    }

    // 5. Parked / world vehicles
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const vPos = v && (v.position || v.mesh?.position);
      if (!vPos) continue;
      const center = new THREE.Vector3(vPos.x, (vPos.y || 0) + 0.85, vPos.z);
      const d = raySphereIntersect(origin, dir, center, 1.65, bestHit.distance);
      if (d !== null && d < bestHit.distance) {
        const hitPt = origin.clone().addScaledVector(dir, d);
        bestHit = { type: 'vehicle', distance: d, point: hitPt, normal: dir.clone().negate(), target: v };
      }
    }

    this._spawnTracer(origin, bestHit.point);

    if (bestHit.type !== 'none') {
      if (this.decals) {
        this.decals.addPoint(bestHit.point.x, bestHit.point.y, bestHit.point.z, bestHit.normal);
      }
      if (this.particles && (bestHit.type === 'world' || bestHit.type === 'vehicle' || bestHit.type === 'police' || bestHit.type === 'prop')) {
        this.particles.emitSparks(bestHit.point);
      }
      if (bestHit.type === 'prop' && bestHit.target && this.physics) {
        this.physics.applyImpulseToProp(bestHit.target, dir.clone().multiplyScalar(impulse), damage);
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
  }

  dispose() {
    if (this.mesh) {
      if (this.scene) this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    this.tracers = [];
  }
}
