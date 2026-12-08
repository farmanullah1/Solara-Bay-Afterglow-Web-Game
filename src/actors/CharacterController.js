import * as THREE from 'three';
import { clamp, lerp } from '../engine/Time.js';
import { AnimationGraph } from './AnimationGraph.js';
import { audio } from '../audio/AudioSystem.js';
import { makeHumanoid as makeSkeletonHumanoid, outfitFromSaveRecord } from './CharacterModel.js';
import { MOVEMENT_CONFIG, mergeMovementConfig } from '../data/movement-config.js';
import { RaycastVehicleController } from './RaycastVehicleController.js';

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3(0, -1, 0);
const _probeDir = new THREE.Vector3();
const _slopeNormal = new THREE.Vector3(0, 1, 0);
const _downhill = new THREE.Vector3();
const _worldNormalMat = new THREE.Matrix3();
const _downVec = new THREE.Vector3(0, -1, 0);

const expBlend = (rate, dt) => 1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt));
const lerpAngle = (a, b, t) => {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

export function makeHumanoid(clothing = 0x315c67, isPlayer = false, outfitId = 'outfit.default', faceVariant = 'face.default') {
  const outfit = outfitFromSaveRecord({ outfitId });
  const group = makeSkeletonHumanoid(outfitId, faceVariant, isPlayer);
  if (typeof clothing === 'number') {
    const top = group.userData.rig && group.userData.rig.chest;
    if (top && top.material) top.material.color.setHex(clothing);
  }
  return group;
}

export function makeCar(color = 0xd54d46, police = false) {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.18,
    metalness: 0.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 1.0,
    ior: 1.5,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 4.15), paint);
  body.position.y = 0.76;
  body.castShadow = true;
  group.add(body);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.64, 0.72, 2.12),
    mat(police ? 0x2b3540 : 0x7e9ca5, 0.26, 0.16, { transparent: true, opacity: 0.8 }),
  );
  cabin.position.set(0, 1.37, -0.18);
  cabin.castShadow = true;
  group.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.13, 1.8), paint);
  roof.position.set(0, 1.76, -0.18);
  group.add(roof);
  const bump = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.18, 0.3), mat(0x242d35, 0.55, 0.25));
  bump.position.set(0, 0.48, 2.08);
  group.add(bump);
  const bump2 = bump.clone();
  bump2.position.z = -2.08;
  group.add(bump2);

  // Articulated hinged doors on driver (-X) and passenger (+X) sides for enter/exit animation
  const doorMat = paint.clone();
  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(-1.06, 0.82, 0.62);
  const driverDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 1.24), doorMat);
  driverDoorLeaf.position.set(0, 0, -0.62);
  driverDoorPivot.add(driverDoorLeaf);
  group.add(driverDoorPivot);

  const passengerDoorPivot = new THREE.Group();
  passengerDoorPivot.position.set(1.06, 0.82, 0.62);
  const passengerDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 1.24), doorMat);
  passengerDoorLeaf.position.set(0, 0, -0.62);
  passengerDoorPivot.add(passengerDoorLeaf);
  group.add(passengerDoorPivot);

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
  const wheels = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, mat(0x15191e, 0.95));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 1.08, 0.46, sz * 1.3);
      wheel.castShadow = true;
      group.add(wheel);
      wheels.push(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 10), mat(0x9da7aa, 0.35, 0.6));
      hub.rotation.z = Math.PI / 2;
      hub.position.copy(wheel.position);
      group.add(hub);
    }
  }
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffefcb, emissive: 0xffc36d, emissiveIntensity: 0.85 });
  for (const x of [-0.7, 0.7]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), headMat);
    light.position.set(x, 0.84, 2.11);
    group.add(light);
  }
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff655d, emissive: 0xd83232, emissiveIntensity: 0.7 });
  for (const x of [-0.7, 0.7]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), tailMat);
    light.position.set(x, 0.84, -2.11);
    group.add(light);
  }
  if (police) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 0.3), mat(0x1c2632));
    bar.position.set(0, 1.88, -0.15);
    group.add(bar);
    const red = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff404b, emissive: 0xff1026, emissiveIntensity: 1.7 }),
    );
    red.position.set(-0.25, 1.98, -0.15);
    group.add(red);
    const blue = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x409bff, emissive: 0x165aff, emissiveIntensity: 1.7 }),
    );
    blue.position.set(0.25, 1.98, -0.15);
    group.add(blue);
    group.userData.siren = [red, blue];
  }
  group.userData.wheels = wheels;
  group.userData.driverDoorPivot = driverDoorPivot;
  group.userData.passengerDoorPivot = passengerDoorPivot;
  group.userData.doorTargetAngle = 0;
  group.userData.doorAngle = 0;
  group.userData.doorHoldTimer = 0;
  return group;
}

export class CharacterController {
  constructor(mesh, worldBuilder, physics = null, configOverrides = null) {
    this.mesh = mesh;
    this.worldBuilder = worldBuilder;
    this.physics = physics;
    this.config = mergeMovementConfig(configOverrides);
    this.state = {
      velocity: v3(),
      yaw: 0,
      health: 100,
      stamina: this.config.stamina.max,
      cash: 2450,
      wanted: 0,
      inVehicle: false,
      inBoat: false,
      moving: false,
      swimming: false,
      crouch: false,
      prone: false,
      walking: false,
      stumble: false,
      sliding: false,
      grounded: true,
      coyoteActive: false,
      posture: 'stand',
      cameraHeight: this.config.postures.stand.cameraHeight,
      slopeAngleDeg: 0,
      surfaceType: 'dry',
      turnRate: 0,
      traversalType: null,
      justRecovered: false,
      lastLanding: null,
      raycastGrounded: false,
      groundSupportCount: 5,
    };
    this.mesh.position.set(0, 0, 53);
    this.verticalVel = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this._prevJumpHeld = false;
    this._prevProneHeld = false;
    this._jumpCutApplied = false;
    this.sprintExhausted = false;
    this.crouch = false;
    this.crouchTimer = 0;
    this.prone = false;
    this.stumbleTimer = 0;
    this.customCollisionBoxes = null;
    this.customBounds = null;
    this._raycaster = new THREE.Raycaster();
    this._walkableMeshes = [];
    this._traversal = null;
    this.lastSafeGroundPos = new THREE.Vector3(0, 0, 53);
    this._wetness = 0;
    this.anim = new AnimationGraph(this.mesh.userData);
  }

  setConfig(overrides) {
    this.config = mergeMovementConfig(overrides);
  }

  setWalkableMeshes(meshes) {
    this._walkableMeshes = Array.isArray(meshes) ? meshes.filter(Boolean) : [];
  }

  setWetness(wetness = 0) {
    this._wetness = clamp(Number(wetness) || 0, 0, 1);
  }

  setInteriorCollision(boxes, bounds) {
    this.customCollisionBoxes = boxes;
    this.customBounds = bounds;
  }

  clearInteriorCollision() {
    this.customCollisionBoxes = null;
    this.customBounds = null;
  }

  _getWalkableList() {
    if (this._walkableMeshes.length > 0) return this._walkableMeshes;
    if (this.worldBuilder && typeof this.worldBuilder.getWalkableMeshes === 'function') {
      return this.worldBuilder.getWalkableMeshes();
    }
    return [];
  }

  _sampleGround(x, z, currentY) {
    let groundY = 0;
    let raycastHit = false;
    let slopeDeg = 0;
    _slopeNormal.set(0, 1, 0);

    const inInterior = Boolean(this.customCollisionBoxes);
    if (!inInterior && this.worldBuilder && typeof this.worldBuilder.groundHeightAt === 'function') {
      groundY = this.worldBuilder.groundHeightAt(x, z);
      // Estimate analytic slope angle via small finite-difference stencil
      const eps = 0.35;
      const hx1 = this.worldBuilder.groundHeightAt(x + eps, z);
      const hx0 = this.worldBuilder.groundHeightAt(x - eps, z);
      const hz1 = this.worldBuilder.groundHeightAt(x, z + eps);
      const hz0 = this.worldBuilder.groundHeightAt(x, z - eps);
      const dx = (hx1 - hx0) / (2 * eps);
      const dz = (hz1 - hz0) / (2 * eps);
      if (Math.abs(dx) > 0.001 || Math.abs(dz) > 0.001) {
        _slopeNormal.set(-dx, 1, -dz).normalize();
        slopeDeg = Math.acos(clamp(_slopeNormal.y, -1, 1)) * (180 / Math.PI);
      }
    }

    if (!inInterior && this.worldBuilder && typeof this.worldBuilder.getStuntRamps === 'function') {
      const ramps = this.worldBuilder.getStuntRamps() || [];
      for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        const dx = x - r.x;
        const dz = z - r.z;
        if (Math.abs(dx) < r.hx && Math.abs(dz) < r.hz) {
          const t = clamp((dz + r.hz) / (r.hz * 2), 0, 1);
          const rampH = t * r.height;
          if (rampH > groundY) {
            groundY = rampH;
            const slopeRad = Math.atan2(r.height, r.hz * 2);
            _slopeNormal.set(0, Math.cos(slopeRad), -Math.sin(slopeRad)).normalize();
            slopeDeg = slopeRad * (180 / Math.PI);
          }
        }
      }
    }

    // Multi-ray ground detection (center + 4 edge rim probes) across Three.js walkable meshes & Rapier world
    let supportCount = 0;
    const walkables = !inInterior ? this._getWalkableList() : [];
    const probeOffsets = [
      [0, 0],
      [0.32, 0],
      [-0.32, 0],
      [0, 0.32],
      [0, -0.32],
    ];

    if (walkables.length > 0) {
      const castStartY = Math.max(currentY, groundY) + this.config.stepping.maxClimbableLedgeHeight + 0.6;
      let walkableCenterHit = false;
      let walkableHits = 0;
      let bestWalkY = groundY;
      for (let pIdx = 0; pIdx < probeOffsets.length; pIdx++) {
        const [ox, oz] = probeOffsets[pIdx];
        _rayOrigin.set(x + ox, castStartY, z + oz);
        this._raycaster.set(_rayOrigin, _rayDir);
        this._raycaster.near = 0.01;
        this._raycaster.far = castStartY + 4.0;
        const hits = this._raycaster.intersectObjects(walkables, true);
        for (let i = 0; i < hits.length; i++) {
          const hit = hits[i];
          const hitY = hit.point.y;
          if (hitY <= currentY + this.config.stepping.maxStepHeight + 0.08 && hitY >= groundY - 0.05) {
            walkableHits++;
            if (pIdx === 0) walkableCenterHit = true;
            if (hitY > bestWalkY) bestWalkY = hitY;
            if (pIdx === 0 && hit.face && hit.object) {
              _worldNormalMat.getNormalMatrix(hit.object.matrixWorld);
              _slopeNormal.copy(hit.face.normal).applyMatrix3(_worldNormalMat).normalize();
              if (_slopeNormal.y < 0) _slopeNormal.negate();
              slopeDeg = Math.acos(clamp(_slopeNormal.y, -1, 1)) * (180 / Math.PI);
            }
            break;
          }
        }
      }
      // Require center support OR at least 2 edge rays to prevent false grounding on a thin edge
      if (walkableCenterHit || walkableHits >= 2) {
        groundY = bestWalkY;
        raycastHit = true;
        supportCount = Math.max(supportCount, walkableHits);
      }
    }

    if (!inInterior && this.physics && typeof this.physics.castGroundProbe === 'function' && this.physics.isWasmReady()) {
      const probe = this.physics.castGroundProbe(x, currentY, z, 0.34, 1.6);
      if (probe && probe.grounded && probe.groundY !== null) {
        if (probe.groundY >= groundY - 0.05 && probe.groundY <= currentY + this.config.stepping.maxStepHeight + 0.08) {
          groundY = probe.groundY;
          raycastHit = true;
          supportCount = Math.max(supportCount, probe.hitCount);
          if (probe.normal && slopeDeg < 1) {
            _slopeNormal.copy(probe.normal);
            slopeDeg = Math.acos(clamp(_slopeNormal.y, -1, 1)) * (180 / Math.PI);
          }
        }
      }
    }

    // Also evaluate authored steppable/climbable collision tops if player is standing atop them
    if (!inInterior && this.worldBuilder && typeof this.worldBuilder.getBuildingCollision === 'function') {
      const cols = this.worldBuilder.getBuildingCollision();
      for (let i = 0; i < cols.length; i++) {
        const b = cols[i];
        if (!b || b.isOpen || (!b.steppable && !b.climbable)) continue;
        const topY = b.topY ?? b.h ?? 0;
        if (Math.abs(x - b.x) <= b.hx + 0.2 && Math.abs(z - b.z) <= b.hz + 0.2) {
          if (currentY >= topY - this.config.stepping.maxStepHeight - 0.05 && topY > groundY) {
            groundY = topY;
            raycastHit = true;
            supportCount = Math.max(supportCount, 3);
          }
        }
      }
    }

    let surfaceType = 'dry';
    let friction = 1.0;
    if (!inInterior && this.worldBuilder && typeof this.worldBuilder.getSurfaceAt === 'function') {
      const s = this.worldBuilder.getSurfaceAt(x, z);
      surfaceType = s.surface || 'dry';
      friction = s.friction ?? 1.0;
    }
    if (surfaceType === 'dry' && this._wetness > 0.45) {
      surfaceType = 'wet';
      friction = Math.min(friction, 0.55);
    }

    return {
      groundY,
      raycastHit,
      supportCount: raycastHit ? supportCount : 5,
      slopeDeg,
      normal: _slopeNormal,
      surfaceType,
      friction,
    };
  }

  _probeStepAndLedge(pos, moveDir) {
    if (moveDir.lengthSq() < 0.001) return null;
    const cfg = this.config.stepping;
    const probeDist = cfg.stepProbeDistance;
    _probeDir.copy(moveDir).normalize();

    // Check raycast against walkable step/ledge meshes at ankle vs step height vs ledge height
    const walkables = this._getWalkableList();
    if (walkables.length > 0) {
      _rayOrigin.set(pos.x, pos.y + 0.1, pos.z);
      this._raycaster.set(_rayOrigin, _probeDir);
      this._raycaster.near = 0.05;
      this._raycaster.far = probeDist;
      const lowHits = this._raycaster.intersectObjects(walkables, true);
      if (lowHits.length > 0) {
        // Test if clear above maxStepHeight
        _rayOrigin.set(pos.x, pos.y + cfg.maxStepHeight + 0.06, pos.z);
        this._raycaster.set(_rayOrigin, _probeDir);
        const stepHits = this._raycaster.intersectObjects(walkables, true);
        if (stepHits.length === 0) {
          // Cast down at lookahead point to find exact step top
          const lx = pos.x + _probeDir.x * probeDist;
          const lz = pos.z + _probeDir.z * probeDist;
          const downSample = this._sampleGround(lx, lz, pos.y + cfg.maxStepHeight);
          const stepDelta = downSample.groundY - pos.y;
          if (stepDelta > 0.04 && stepDelta <= cfg.maxStepHeight + 0.04) {
            return { kind: 'step', targetY: downSample.groundY };
          }
        }
        // Test if clear above maxClimbableLedgeHeight
        _rayOrigin.set(pos.x, pos.y + cfg.maxClimbableLedgeHeight + 0.06, pos.z);
        this._raycaster.set(_rayOrigin, _probeDir);
        const ledgeHits = this._raycaster.intersectObjects(walkables, true);
        if (ledgeHits.length === 0) {
          const obj = lowHits[0].object;
          const box = new THREE.Box3().setFromObject(obj);
          const climbH = box.max.y - pos.y;
          if (climbH > cfg.maxStepHeight && climbH <= cfg.maxClimbableLedgeHeight + 0.05) {
            return {
              kind: 'auto-climb',
              targetY: box.max.y,
              targetX: pos.x + _probeDir.x * 0.72,
              targetZ: pos.z + _probeDir.z * 0.72,
            };
          }
        }
      }
    }

    // Fallback: inspect authored steppable/climbable collision AABBs ahead
    if (this.worldBuilder && typeof this.worldBuilder.getBuildingCollision === 'function') {
      const cols = this.worldBuilder.getBuildingCollision();
      const px = pos.x + _probeDir.x * 0.58;
      const pz = pos.z + _probeDir.z * 0.58;
      for (let i = 0; i < cols.length; i++) {
        const b = cols[i];
        if (!b || b.isOpen || (!b.steppable && !b.climbable)) continue;
        if (Math.abs(px - b.x) <= b.hx + 0.35 && Math.abs(pz - b.z) <= b.hz + 0.35) {
          const topY = b.topY ?? b.h ?? 0;
          const delta = topY - pos.y;
          if (delta > 0.04 && delta <= cfg.maxStepHeight + 0.04) {
            return { kind: 'step', targetY: topY };
          }
          if (b.climbable && delta > cfg.maxStepHeight && delta <= cfg.maxClimbableLedgeHeight + 0.05) {
            return {
              kind: 'auto-climb',
              targetY: topY,
              targetX: pos.x + _probeDir.x * 0.78,
              targetZ: pos.z + _probeDir.z * 0.78,
            };
          }
        }
      }
    }

    return null;
  }

  findNearbyAffordance() {
    if (this.customCollisionBoxes || this.state.inVehicle || this.state.swimming) return null;
    if (!this.worldBuilder || typeof this.worldBuilder.getMovementAffordances !== 'function') return null;
    const list = this.worldBuilder.getMovementAffordances();
    const pos = this.mesh.position;
    let best = null;
    let bestDist = Infinity;

    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const reach = a.type === 'door'
        ? this.config.interactions.doorReach
        : (a.type === 'vault' ? this.config.interactions.vaultReach : this.config.interactions.ledgeReach);
      const dx = pos.x - a.x;
      const dz = pos.z - a.z;
      const distEdge = Math.hypot(
        Math.max(0, Math.abs(dx) - (a.hx || 0.5)),
        Math.max(0, Math.abs(dz) - (a.hz || 0.5)),
      );
      if (distEdge <= reach && distEdge < bestDist) {
        best = a;
        bestDist = distEdge;
      }
    }
    return best;
  }

  triggerContextualAction() {
    if (this._traversal) return null;
    const aff = this.findNearbyAffordance();
    if (!aff) return null;

    if (aff.type === 'door' && this.worldBuilder && typeof this.worldBuilder.toggleDoor === 'function') {
      const toggled = this.worldBuilder.toggleDoor(aff.id);
      return { kind: 'door', affordance: toggled || aff };
    }

    const pos = this.mesh.position;
    if (aff.type === 'vault') {
      // Hop cleanly across the low barrier from current side to opposite side
      const dx = aff.x - pos.x;
      const dz = aff.z - pos.z;
      const alongX = (aff.hx || 0.4) < (aff.hz || 0.4);
      const sx = alongX ? (dx >= 0 ? 1 : -1) : 0;
      const sz = alongX ? 0 : (dz >= 0 ? 1 : -1);
      const endPos = new THREE.Vector3(
        alongX ? aff.x + sx * ((aff.hx || 0.35) + 0.85) : pos.x,
        0,
        alongX ? pos.z : aff.z + sz * ((aff.hz || 0.35) + 0.85),
      );
      if (this.worldBuilder && this.worldBuilder.groundHeightAt) {
        endPos.y = this.worldBuilder.groundHeightAt(endPos.x, endPos.z);
      }
      this._traversal = {
        type: 'vault',
        startPos: pos.clone(),
        endPos,
        peakY: (aff.topY || 0.85) + 0.38,
        elapsed: 0,
        duration: this.config.interactions.vaultDuration,
      };
      this.state.traversalType = 'vault';
      this.prone = false;
      this.crouch = false;
      return { kind: 'vault', affordance: aff };
    }

    if (aff.type === 'ledge') {
      if ((aff.topY || 0) - pos.y > this.config.stepping.maxClimbableLedgeHeight + 0.2) return null;
      const dirX = aff.x - pos.x;
      const dirZ = aff.z - pos.z;
      const len = Math.max(0.01, Math.hypot(dirX, dirZ));
      const endPos = new THREE.Vector3(
        clamp(pos.x + (dirX / len) * 1.05, aff.x - aff.hx + 0.25, aff.x + aff.hx - 0.25),
        aff.topY || 1.0,
        clamp(pos.z + (dirZ / len) * 1.05, aff.z - aff.hz + 0.25, aff.z + aff.hz - 0.25),
      );
      this._traversal = {
        type: 'climb',
        startPos: pos.clone(),
        endPos,
        peakY: (aff.topY || 1.0) + 0.2,
        elapsed: 0,
        duration: this.config.interactions.climbDuration,
      };
      this.state.traversalType = 'climb';
      this.prone = false;
      this.crouch = false;
      return { kind: 'climb', affordance: aff };
    }

    return null;
  }

  recoverToSafeGround() {
    this.mesh.position.copy(this.lastSafeGroundPos);
    this.state.velocity.set(0, 0, 0);
    this.verticalVel = 0;
    this.grounded = true;
    this.state.grounded = true;
    this.state.sliding = false;
    this.state.justRecovered = true;
    this._traversal = null;
    this.state.traversalType = null;
  }

  update(dt, input, cameraYaw) {
    if (this.state.inVehicle || this.state.inBoat) return;
    const safeDt = clamp(dt || 0.016, 0.0005, 0.05);
    this.state.justRecovered = false;
    this.state.lastLanding = null;

    // Active authored vault / ledge climb traversal arc
    if (this._traversal) {
      const tr = this._traversal;
      tr.elapsed += safeDt;
      const u = clamp(tr.elapsed / Math.max(0.05, tr.duration), 0, 1);
      this.mesh.position.x = lerp(tr.startPos.x, tr.endPos.x, u);
      this.mesh.position.z = lerp(tr.startPos.z, tr.endPos.z, u);
      const baseY = lerp(tr.startPos.y, tr.endPos.y, u);
      const arc = Math.sin(u * Math.PI) * Math.max(0.15, tr.peakY - baseY);
      this.mesh.position.y = baseY + arc;
      this.verticalVel = 0;
      this.grounded = u >= 1;
      this.state.grounded = this.grounded;
      this.state.traversalType = tr.type;
      if (u >= 1) {
        this.mesh.position.copy(tr.endPos);
        this._traversal = null;
        this.state.traversalType = null;
      }
      return;
    }

    this.crouchTimer = Math.max(0, this.crouchTimer - safeDt);
    this.stumbleTimer = Math.max(0, this.stumbleTimer - safeDt);

    if (typeof input.isPressed === 'function' && input.isPressed('KeyC')) {
      this.crouchTimer = Math.max(this.crouchTimer, 0.25);
      this.prone = false;
    }
    const proneHeld = typeof input.isPressed === 'function' && input.isPressed('KeyZ');
    if (proneHeld && !this._prevProneHeld) {
      this.prone = !this.prone;
      if (this.prone) this.crouchTimer = 0;
    }
    this._prevProneHeld = proneHeld;

    const inInterior = Boolean(this.customCollisionBoxes);
    const waterDepth = (!inInterior && this.worldBuilder && this.worldBuilder.getWaterDepthAt)
      ? this.worldBuilder.getWaterDepthAt(this.mesh.position.x, this.mesh.position.z)
      : 0;
    const isSwimming = waterDepth > 0.75;
    this.state.swimming = isSwimming;
    if (this.mesh.userData) this.mesh.userData.swimming = isSwimming;

    // 1. Camera-relative WASD + Arrow movement with normalized diagonal input
    _forward.set(Math.sin(cameraYaw), 0, Math.cos(cameraYaw));
    _right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    _move.set(0, 0, 0);
    if (input.isPressed('KeyW') || input.isPressed('ArrowUp')) _move.add(_forward);
    if (input.isPressed('KeyS') || input.isPressed('ArrowDown')) _move.sub(_forward);
    if (input.isPressed('KeyD') || input.isPressed('ArrowRight')) _move.add(_right);
    if (input.isPressed('KeyA') || input.isPressed('ArrowLeft')) _move.sub(_right);
    this.state.moving = _move.lengthSq() > 0.001;
    if (this.state.moving) _move.normalize();

    const walkMode = typeof input.walkHeld === 'function' ? input.walkHeld() : false;
    const wantSprint = typeof input.sprintHeld === 'function' && input.sprintHeld() && this.state.moving && !this.prone && !this.crouch;
    const cfgStam = this.config.stamina;
    if (this.state.stamina === undefined) this.state.stamina = cfgStam.max;

    if (isSwimming) {
      const drainRate = wantSprint ? cfgStam.swimSprintDrainPerSec : cfgStam.swimDrainPerSec;
      this.state.stamina = Math.max(0, this.state.stamina - drainRate * safeDt);
      if (this.state.stamina <= 0) {
        this.state.health = Math.max(0, (this.state.health ?? 100) - cfgStam.exhaustedHealthDrainPerSec * safeDt);
      }
      this.sprintExhausted = this.state.stamina <= 0;
    } else if (wantSprint && !this.sprintExhausted && this.state.stamina > 0) {
      this.state.stamina = Math.max(0, this.state.stamina - cfgStam.sprintDrainPerSec * safeDt);
      if (this.state.stamina === 0) this.sprintExhausted = true;
    } else {
      const regenMult = this.prone
        ? cfgStam.proneRegenBonus
        : (this.crouch ? cfgStam.crouchRegenBonus : 1.0);
      this.state.stamina = Math.min(cfgStam.max, this.state.stamina + cfgStam.regenPerSec * regenMult * safeDt);
      if (this.state.stamina >= cfgStam.recoveryThreshold) this.sprintExhausted = false;
    }

    const postureCfg = this.prone
      ? this.config.postures.prone
      : (this.crouch ? this.config.postures.crouch : this.config.postures.stand);
    const sprint = wantSprint && postureCfg.allowSprint && !this.sprintExhausted && !this.state.sliding;
    this.state.walking = Boolean(walkMode && !sprint && !this.crouch && !this.prone && this.state.moving);

    // 2. Sample current surface & slope before steering velocity
    const preSample = isSwimming
      ? { groundY: -0.35, raycastHit: false, slopeDeg: 0, normal: _downVec, surfaceType: 'water', friction: 1.0 }
      : this._sampleGround(this.mesh.position.x, this.mesh.position.z, this.mesh.position.y);

    this.state.slopeAngleDeg = preSample.slopeDeg;
    this.state.surfaceType = preSample.surfaceType;
    this.state.raycastGrounded = preSample.raycastHit;

    const slopeCfg = this.config.slope;
    const slideThreshold = preSample.surfaceType === 'ice'
      ? slopeCfg.iceSlideThresholdDeg
      : (preSample.surfaceType === 'wet' ? slopeCfg.wetSlideThresholdDeg : slopeCfg.maxWalkableAngleDeg);
    const isTooSteep = !isSwimming && this.grounded && preSample.slopeDeg > slideThreshold && preSample.slopeDeg >= slopeCfg.minSlideAngleDeg;
    this.state.sliding = isTooSteep;

    // 3. Separate walk / jog / sprint / crouch / prone speeds with slope speed modulation & exponential accel/decel curves
    let baseSpeed = isSwimming
      ? (sprint ? this.config.speeds.swimSprint : this.config.speeds.swim)
      : (this.prone
          ? this.config.speeds.prone
          : (this.crouch
              ? this.config.speeds.crouch
              : (sprint
                  ? this.config.speeds.sprint
                  : (walkMode ? this.config.speeds.walk : this.config.speeds.jog))));

    if (!isSwimming && this.grounded && preSample.slopeDeg > 4 && this.state.moving) {
      // Moving uphill against slope normal reduces speed proportionally
      const uphillDot = -(_move.x * preSample.normal.x + _move.z * preSample.normal.z);
      if (uphillDot > 0) {
        const slopeFrac = clamp(preSample.slopeDeg / Math.max(1, slopeCfg.maxWalkableAngleDeg), 0, 1);
        baseSpeed *= clamp(1 - uphillDot * slopeFrac * slopeCfg.uphillSpeedPenalty, 0.35, 1.0);
      }
    }

    _desired.copy(_move).multiplyScalar(baseSpeed);

    const accCfg = this.config.acceleration;
    let curveRate;
    if (isSwimming) {
      curveRate = accCfg.swimAccelRate;
    } else if (isTooSteep) {
      curveRate = accCfg.slideAccelRate;
      _downhill.set(preSample.normal.x, 0, preSample.normal.z);
      if (_downhill.lengthSq() > 0.0001) {
        _downhill.normalize();
        const slideSpeed = slopeCfg.slideGravityAccel * clamp((preSample.slopeDeg - slideThreshold * 0.5) / 35, 0.35, 1.2);
        _desired.addScaledVector(_downhill, slideSpeed);
      }
    } else if (!this.grounded) {
      curveRate = this.state.moving ? accCfg.airAccelRate : accCfg.airDecelRate;
      if (this.state.moving) {
        // Keep jump momentum; allow limited air control without snapping
        _desired.lerp(this.state.velocity, 1 - this.config.jump.airControl);
      } else {
        _desired.copy(this.state.velocity);
      }
    } else {
      const frictionScale = preSample.surfaceType === 'ice' ? 0.35 : (preSample.surfaceType === 'wet' ? 0.78 : 1.0);
      curveRate = (this.state.moving ? accCfg.groundAccelRate : accCfg.groundDecelRate) * frictionScale;
    }

    const alpha = expBlend(curveRate, safeDt);
    this.state.velocity.x = lerp(this.state.velocity.x, _desired.x, alpha);
    this.state.velocity.z = lerp(this.state.velocity.z, _desired.z, alpha);

    // 4. Raycast stair-stepping & small-obstacle auto-climb before moving horizontally
    let steppedY = null;
    if (!isSwimming && this.grounded && this.state.moving && !this.prone) {
      const stepRes = this._probeStepAndLedge(this.mesh.position, _move);
      if (stepRes && stepRes.kind === 'step') {
        steppedY = stepRes.targetY;
      } else if (stepRes && stepRes.kind === 'auto-climb' && !this._traversal) {
        this._traversal = {
          type: 'climb',
          startPos: this.mesh.position.clone(),
          endPos: new THREE.Vector3(stepRes.targetX, stepRes.targetY, stepRes.targetZ),
          peakY: stepRes.targetY + 0.16,
          elapsed: 0,
          duration: this.config.stepping.autoClimbDuration,
        };
        this.state.traversalType = 'climb';
        return;
      }
    }

    const desiredDx = this.state.velocity.x * safeDt;
    const desiredDz = this.state.velocity.z * safeDt;
    const capsuleMove = (!inInterior && this.physics && typeof this.physics.movePlayerCapsule === 'function' && this.physics.isWasmReady())
      ? this.physics.movePlayerCapsule(this.mesh.position, { x: desiredDx, y: 0, z: desiredDz })
      : null;

    if (capsuleMove) {
      this.mesh.position.x += capsuleMove.dx;
      this.mesh.position.z += capsuleMove.dz;
    } else {
      this.mesh.position.x += desiredDx;
      this.mesh.position.z += desiredDz;
    }
    if (steppedY !== null && steppedY > this.mesh.position.y) {
      this.mesh.position.y = lerp(this.mesh.position.y, steppedY, expBlend(this.config.stepping.stepSmoothRate, safeDt));
    }

    if (this.physics) {
      const colOpts = inInterior
        ? {
            customBoxes: this.customCollisionBoxes,
            minX: this.customBounds.minX,
            maxX: this.customBounds.maxX,
            minZ: this.customBounds.minZ,
            maxZ: this.customBounds.maxZ,
          }
        : { allowWater: true };
      const impact = this.physics.resolveBuildingCollision(
        this.mesh.position,
        this.state.velocity,
        postureCfg.colliderRadius,
        0.05,
        colOpts,
      );
      if (impact > 7.5 && sprint) this.stumbleTimer = Math.max(this.stumbleTimer, 0.48);
      if (!inInterior) this.physics.collideWithProps(this.mesh.position, this.state.velocity, 0.5);
    } else if (!inInterior && this.worldBuilder && this.worldBuilder.collidesWithBuildings) {
      if (this.worldBuilder.collidesWithBuildings(v3(this.mesh.position.x, this.mesh.position.y, this.mesh.position.z), postureCfg.colliderRadius, { allowWater: true, y: this.mesh.position.y })) {
        this.mesh.position.x -= desiredDx;
        this.mesh.position.z -= desiredDz;
        this.state.velocity.set(0, 0, 0);
      }
    }

    // 5. Vertical physics, coyote time, jump buffer, variable jump height & raycast grounding
    if (isSwimming) {
      this.verticalVel = 0;
      this.grounded = true;
      this.crouch = false;
      this.prone = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.mesh.position.y = lerp(this.mesh.position.y, -0.35, expBlend(8, safeDt));
    } else {
      const jCfg = this.config.jump;
      const jumpHeld = typeof input.brakeHeld === 'function' ? input.brakeHeld() : false;
      if (jumpHeld && !this._prevJumpHeld) {
        this.jumpBufferTimer = jCfg.bufferTime;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - safeDt);
      }
      // Variable jump height: releasing jump key early while ascending cuts upward velocity once
      if (!jumpHeld && this._prevJumpHeld && this.verticalVel > 0 && !this._jumpCutApplied) {
        this.verticalVel *= jCfg.variableCutFactor;
        this._jumpCutApplied = true;
      }
      this._prevJumpHeld = jumpHeld;

      if (this.grounded && !this.state.sliding) {
        this.coyoteTimer = jCfg.coyoteTime;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - safeDt);
      }
      this.state.coyoteActive = !this.grounded && this.coyoteTimer > 0;

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.state.sliding) {
        this.verticalVel = jCfg.velocity;
        this.grounded = false;
        this.prone = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this._jumpCutApplied = false;
      }

      const prevVertVel = this.verticalVel;
      const wasGrounded = this.grounded;
      this.verticalVel -= jCfg.gravity * safeDt;
      this.mesh.position.y += this.verticalVel * safeDt;

      const postSample = this._sampleGround(this.mesh.position.x, this.mesh.position.z, this.mesh.position.y);
      const groundY = steppedY !== null ? Math.max(postSample.groundY, steppedY) : postSample.groundY;
      this.state.slopeAngleDeg = postSample.slopeDeg;
      this.state.surfaceType = postSample.surfaceType;
      this.state.raycastGrounded = postSample.raycastHit;
      this.state.groundSupportCount = postSample.supportCount ?? 5;

      const frEarly = this.config.fallRecovery;
      const outOfWorldNow = this.mesh.position.y < frEarly.outOfWorldY ||
        (!inInterior && (Math.abs(this.mesh.position.x) > frEarly.maxHorizontalBound || Math.abs(this.mesh.position.z) > frEarly.maxHorizontalBound));

      if (
        !outOfWorldNow &&
        this.mesh.position.y >= groundY - 2.5 &&
        this.mesh.position.y <= groundY + (wasGrounded && this.verticalVel <= 0 ? 0.04 : 0)
      ) {
        if (!wasGrounded && prevVertVel < -jCfg.effectLandThreshold) {
          this.state.lastLanding = {
            speed: Math.abs(prevVertVel),
            x: this.mesh.position.x,
            y: groundY,
            z: this.mesh.position.z,
            isWater: waterDepth > 0.1,
            surfaceType: postSample.surfaceType,
          };
        }
        if (!wasGrounded && prevVertVel < -jCfg.hardLandThreshold) {
          this.stumbleTimer = Math.max(this.stumbleTimer, 0.5);
        }
        this.mesh.position.y = groundY;
        this.verticalVel = 0;
        this.grounded = true;
        this._jumpCutApplied = false;
      } else {
        this.grounded = false;
      }

      if (this.crouchTimer > 0 && this.grounded && !this.prone) {
        this.crouch = true;
        this.crouchTimer = Math.max(0, this.crouchTimer - safeDt);
      } else {
        this.crouch = false;
      }
    }

    // 6. Track safe ground position & trigger fall recovery when out of world / unreachable
    const frCfg = this.config.fallRecovery;
    if (
      !inInterior &&
      this.grounded &&
      !isSwimming &&
      !this.state.sliding &&
      waterDepth < 0.35 &&
      this.mesh.position.y >= frCfg.safeGroundMinY &&
      Math.abs(this.mesh.position.x) < frCfg.maxHorizontalBound - 4 &&
      Math.abs(this.mesh.position.z) < frCfg.maxHorizontalBound - 4 &&
      (!this.worldBuilder || !this.worldBuilder.collidesWithBuildings || !this.worldBuilder.collidesWithBuildings(this.mesh.position, 0.45, { allowWater: false, y: this.mesh.position.y }))
    ) {
      this.lastSafeGroundPos.copy(this.mesh.position);
    }

    if (
      this.mesh.position.y < frCfg.outOfWorldY ||
      (!inInterior && (Math.abs(this.mesh.position.x) > frCfg.maxHorizontalBound || Math.abs(this.mesh.position.z) > frCfg.maxHorizontalBound))
    ) {
      this.recoverToSafeGround();
    }

    // 7. Yaw update with prone turn-rate restriction
    const prevYaw = this.state.yaw || 0;
    const desiredYaw = this.state.moving ? Math.atan2(this.state.velocity.x, this.state.velocity.z) : cameraYaw;
    const maxTurn = postureCfg.maxTurnRateRadPerSec * safeDt;
    const yawDiff = ((desiredYaw - prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const clampedStep = clamp(yawDiff, -maxTurn, maxTurn);
    const nextYaw = prevYaw + clampedStep;
    this.state.turnRate = safeDt > 0.0001 ? clampedStep / safeDt : 0;
    this.state.yaw = nextYaw;
    this.state.grounded = this.grounded;
    this.state.crouch = this.crouch;
    this.state.prone = this.prone;
    this.state.stumble = this.stumbleTimer > 0;
    this.state.posture = this.prone ? 'prone' : (this.crouch ? 'crouch' : 'stand');
    this.state.cameraHeight = this.prone
      ? this.config.postures.prone.cameraHeight
      : (this.crouch ? this.config.postures.crouch.cameraHeight : this.config.postures.stand.cameraHeight);

    this.mesh.rotation.y = this.state.yaw;
    const speed = Math.hypot(this.state.velocity.x, this.state.velocity.z);
    if (!this.mesh.userData || !this.mesh.userData.managedByMixer) {
      this.anim.setSpeed(speed, sprint);
      this.anim.update(safeDt, speed);
    }
  }
}

export class VehicleController {
  constructor(mesh, worldBuilder, vehicleDef, physics = null) {
    this.mesh = mesh;
    this.worldBuilder = worldBuilder;
    this.physics = physics;
    this.def = vehicleDef || {
      maxSpeed: 42,
      acceleration: 25,
      reverseMax: -13,
      brakeForce: 4.8,
      steerRate: 5.5,
      steerMult: 1.55,
      tractionMin: 0.25,
      tractionMax: 1.25,
      mass: 1.0,
      health: 100,
    };
    this._lastImpact = 0;
    this.velVec = v3();
    this.state = {
      velocity: 0,
      yaw: 0,
      steer: 0,
      maxSpeed: this.def.maxSpeed,
      boost: 100,
      boosting: false,
      verticalVel: 0,
      airborne: false,
      airTime: 0,
      driftTime: 0,
      health: this.def.health,
      damaged: false,
      engineOn: false,
      gear: 1,
      groundedWheels: 4,
      raycastSuspended: true,
    };
    this.raycastVehicle = new RaycastVehicleController(this.def, this.worldBuilder, this.physics);
  }

  setEngine(on) {
    this.state.engineOn = on;
  }

  triggerDoor(holdSeconds = 0.55, side = 'driver') {
    if (!this.mesh || !this.mesh.userData) return;
    this.mesh.userData.doorHoldTimer = Math.max(this.mesh.userData.doorHoldTimer || 0, holdSeconds);
    this.mesh.userData.doorSide = side;
    this.mesh.userData.doorTargetAngle = side === 'passenger'
      ? -MOVEMENT_CONFIG.vehicle.doorOpenAngle
      : MOVEMENT_CONFIG.vehicle.doorOpenAngle;
  }

  updateDoor(dt) {
    if (!this.mesh || !this.mesh.userData) return;
    const ud = this.mesh.userData;
    if ((ud.doorHoldTimer || 0) > 0) {
      ud.doorHoldTimer = Math.max(0, ud.doorHoldTimer - dt);
      if (ud.doorHoldTimer === 0) ud.doorTargetAngle = 0;
    }
    const target = ud.doorTargetAngle || 0;
    const current = ud.doorAngle || 0;
    const next = lerp(current, target, expBlend(MOVEMENT_CONFIG.vehicle.doorAnimSpeed, dt));
    ud.doorAngle = Math.abs(next) < 0.005 && target === 0 ? 0 : next;
    if (ud.driverDoorPivot) {
      ud.driverDoorPivot.rotation.y = ud.doorSide === 'passenger' ? 0 : -ud.doorAngle;
    }
    if (ud.passengerDoorPivot) {
      ud.passengerDoorPivot.rotation.y = ud.doorSide === 'passenger' ? -ud.doorAngle : 0;
    }
  }

  takeDamage(amount) {
    this.state.health = Math.max(0, this.state.health - amount);
    if (this.state.health <= 40 && !this.state.damaged) {
      this.state.damaged = true;
      this.applyDamageVisuals();
    }
  }

  applyDamageVisuals() {
    const paint = this.mesh.children.find((c) => c.geometry && c.geometry.parameters && c.geometry.parameters.width === 2.1);
    if (paint && paint.material) paint.material.color.setHex(0x7a2d2d);
  }

  update(dt, input, wetness = 0) {
    const safeDt = clamp(dt || 1 / 60, 0.0005, 0.05);
    this.updateDoor(safeDt);
    if (!this.mesh.userData.playerInCar) {
      this.velVec.multiplyScalar(Math.max(0, 1 - safeDt * 1.4));
      this.state.velocity = lerp(this.state.velocity, 0, safeDt * 0.8);
      this.state.engineOn = false;
      return;
    }
    if (!this.state.engineOn) {
      this.velVec.multiplyScalar(Math.max(0, 1 - safeDt * 1.0));
      this.state.velocity = lerp(this.state.velocity, 0, safeDt * 0.5);
      return;
    }
    const throttle = input.throttleHeld();
    const reverse = input.reverseHeld();
    const braking = input.brakeHeld();
    const steerInput = input.steerInput();
    const wantBoost = input.sprintHeld() && throttle && this.state.boost > 5;
    this.state.boosting = wantBoost;
    if (wantBoost) {
      this.state.boost = Math.max(0, this.state.boost - 34 * safeDt);
    } else {
      this.state.boost = Math.min(100, this.state.boost + 14 * safeDt);
    }

    const boostMult = wantBoost ? 1.38 : 1.0;
    const forward = v3(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
    const right = v3(Math.cos(this.state.yaw), 0, -Math.sin(this.state.yaw));

    let forwardSpeed = this.velVec.dot(forward);
    let lateralSpeed = this.velVec.dot(right);
    const prevVel = forwardSpeed;

    const susp = this.raycastVehicle.suspension;
    const accel = throttle ? this.def.acceleration * boostMult : reverse ? -17 : 0;
    forwardSpeed += accel * safeDt;

    const isDrifting = (braking && Math.abs(forwardSpeed) > 9 && Math.abs(steerInput) > 0.1) || Math.abs(lateralSpeed) > 4.5;
    const drag = (braking && !isDrifting) ? this.def.brakeForce : (isDrifting ? 1.05 : (throttle || reverse ? 0.65 : 1.55));
    forwardSpeed *= Math.max(0, 1 - safeDt * drag);
    forwardSpeed = clamp(forwardSpeed, this.def.reverseMax, this.def.maxSpeed * boostMult);

    const baseGrip = (braking ? (susp.driftGrip || 2.1) : (susp.lateralGrip || 7.8)) * (1 - wetness * 0.42);
    lateralSpeed *= Math.max(0, 1 - safeDt * baseGrip);

    this.state.steer = lerp(this.state.steer, steerInput, clamp(safeDt * this.def.steerRate, 0, 1));
    const traction = clamp(Math.abs(forwardSpeed) / 8, this.def.tractionMin, this.def.tractionMax);
    const driftTurnMult = (braking && Math.abs(forwardSpeed) > 9) ? 1.45 : 1.0;
    if (Math.abs(forwardSpeed) > 0.6) {
      this.state.yaw += this.state.steer * safeDt * this.def.steerMult * driftTurnMult * Math.sign(forwardSpeed) * traction;
    }

    const newForward = v3(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
    const newRight = v3(Math.cos(this.state.yaw), 0, -Math.sin(this.state.yaw));
    this.velVec.copy(newForward).multiplyScalar(forwardSpeed).addScaledVector(newRight, lateralSpeed);
    // Clamp horizontal speed to prevent physics explosion after stalls
    const maxHorizSpeed = (this.def.maxSpeed || 42) * 1.55;
    if (this.velVec.length() > maxHorizSpeed) {
      this.velVec.setLength(maxHorizSpeed);
    }
    this.state.velocity = forwardSpeed;

    if (isDrifting) {
      this.state.driftTime += safeDt;
    } else if (this.state.driftTime > 0.8) {
      this.state.lastDriftReward = Math.min(250, Math.round(this.state.driftTime * 45));
      this.state.driftTime = 0;
    } else {
      this.state.driftTime = 0;
    }

    this.mesh.position.x += this.velVec.x * safeDt;
    this.mesh.position.z += this.velVec.z * safeDt;

    if (this.physics) {
      const impact = this.physics.resolveBuildingCollision(this.mesh.position, this.velVec, 1.38, 0.28, { allowWater: true });
      if (impact > 4.0) {
        this.takeDamage(Math.min(25, Math.round(impact * 0.65)));
        this.state.lastImpact = impact;
        const now = performance.now();
        if (!this._lastImpact || now - this._lastImpact > 400) {
          this._lastImpact = now;
          audio.playImpact();
        }
      }
      this.physics.collideWithProps(this.mesh.position, this.velVec, 1.38);
      this.state.velocity = this.velVec.dot(newForward);
    } else if (this.worldBuilder.collidesWithBuildings(this.mesh.position, 1.38, { allowWater: true })) {
      this.mesh.position.x -= this.velVec.x * safeDt;
      this.mesh.position.z -= this.velVec.z * safeDt;
      this.velVec.multiplyScalar(-0.25);
      this.state.velocity *= -0.25;
      this.takeDamage(5);
    }

    const waterDepth = (this.worldBuilder && this.worldBuilder.getWaterDepthAt)
      ? this.worldBuilder.getWaterDepthAt(this.mesh.position.x, this.mesh.position.z)
      : 0;
    if (waterDepth > 0.95) {
      this.state.waterDamaged = true;
      this.velVec.multiplyScalar(0.8);
      this.state.velocity *= 0.8;
    } else {
      this.state.waterDamaged = false;
    }
    const wheels = this.mesh.userData.wheels || [];
    for (const wheel of wheels) wheel.rotation.x += this.state.velocity * safeDt * 1.6;

    const speedRatio = Math.abs(this.state.velocity) / Math.max(this.state.maxSpeed, 1);
    const targetRPM = Math.min(1, speedRatio * 1.18);
    this.state.rpm = lerp(this.state.rpm, targetRPM, safeDt * 8);
    const gears = [0, 0.16, 0.34, 0.52, 0.70, 0.88];
    let gear = 1;
    for (let g = gears.length - 1; g >= 1; g--) {
      if (speedRatio >= gears[g]) { gear = g; break; }
    }
    this.state.gear = gear;

    const accelDelta = (forwardSpeed - prevVel) / Math.max(safeDt, 0.001);
    const suspOut = this.raycastVehicle.stepSuspension(safeDt, this.mesh.position, this.state.yaw, this.state, accelDelta, lateralSpeed);
    this.state.groundedWheels = suspOut.groundedWheels;
    this.mesh.rotation.y = this.state.yaw;
    this.mesh.rotation.x = lerp(this.mesh.rotation.x, suspOut.targetPitch, clamp(safeDt * 10, 0, 1));
    this.mesh.rotation.z = lerp(this.mesh.rotation.z, suspOut.targetRoll, clamp(safeDt * 10, 0, 1));
  }

  getHealth() { return this.state.health; }
  isDamaged() { return this.state.damaged; }
  getBoost() { return this.state.boost; }
  isBoosting() { return this.state.boosting; }
  getDrift() { return this.state.driftTime; }
  getRPM() { return this.state.rpm; }
  getGear() { return this.state.gear; }
  getMaxSpeed() { return this.state.maxSpeed; }
}

/**
 * Resolves a safe vehicle exit position outside the car body and clear of walls,
 * buildings, parked vehicles, and deep water. Tries driver side first, then
 * passenger side, then front/rear/diagonal safe offsets.
 */
export function resolveVehicleExitPosition(carPos, carYaw, worldBuilder, parkedVehicles = []) {
  const side = new THREE.Vector3(Math.cos(carYaw), 0, -Math.sin(carYaw));
  const fwd = new THREE.Vector3(Math.sin(carYaw), 0, Math.cos(carYaw));
  const cfg = MOVEMENT_CONFIG.vehicle;
  const sOff = cfg.exitSideOffset;
  const fbOff = cfg.exitFrontBackOffset;

  const candidates = [
    { offset: side.clone().multiplyScalar(-sOff), doorSide: 'driver' },
    { offset: side.clone().multiplyScalar(sOff), doorSide: 'passenger' },
    { offset: side.clone().multiplyScalar(-sOff - 0.35).addScaledVector(fwd, 1.35), doorSide: 'driver' },
    { offset: side.clone().multiplyScalar(sOff + 0.35).addScaledVector(fwd, 1.35), doorSide: 'passenger' },
    { offset: fwd.clone().multiplyScalar(-fbOff), doorSide: 'driver' },
    { offset: fwd.clone().multiplyScalar(fbOff), doorSide: 'driver' },
    { offset: side.clone().multiplyScalar(-2.0).addScaledVector(fwd, -2.2), doorSide: 'driver' },
    { offset: side.clone().multiplyScalar(2.0).addScaledVector(fwd, -2.2), doorSide: 'passenger' },
  ];

  const isCandidateClear = (pos, allowShallowWater = false) => {
    // Must be outside current vehicle chassis (half width 1.05, half length 2.08 + radius 0.48)
    const dx = pos.x - carPos.x;
    const dz = pos.z - carPos.z;
    const localX = dx * side.x + dz * side.z;
    const localZ = dx * fwd.x + dz * fwd.z;
    if (Math.abs(localX) < 1.45 && Math.abs(localZ) < 2.45) return false;

    if (worldBuilder && worldBuilder.collidesWithBuildings) {
      if (worldBuilder.collidesWithBuildings(pos, 0.55, { allowWater: allowShallowWater, y: pos.y || 0 })) {
        return false;
      }
    }
    if (!allowShallowWater && worldBuilder && worldBuilder.getWaterDepthAt) {
      if (worldBuilder.getWaterDepthAt(pos.x, pos.z) > 0.65) return false;
    }
    if (Array.isArray(parkedVehicles)) {
      for (let i = 0; i < parkedVehicles.length; i++) {
        const pv = parkedVehicles[i];
        const pm = pv && (pv.mesh || pv);
        if (!pm || !pm.position) continue;
        if (Math.hypot(pos.x - pm.position.x, pos.z - pm.position.z) < 2.15) return false;
      }
    }
    return true;
  };

  for (let pass = 0; pass < 2; pass++) {
    const allowWater = pass === 1;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const testPos = carPos.clone().add(c.offset);
      testPos.y = worldBuilder && worldBuilder.groundHeightAt
        ? worldBuilder.groundHeightAt(testPos.x, testPos.z)
        : 0;
      if (isCandidateClear(testPos, allowWater)) {
        return { position: testPos, doorSide: c.doorSide };
      }
    }
  }

  const fallback = carPos.clone().addScaledVector(side, -sOff);
  fallback.y = worldBuilder && worldBuilder.groundHeightAt
    ? worldBuilder.groundHeightAt(fallback.x, fallback.z)
    : 0;
  return { position: fallback, doorSide: 'driver' };
}

