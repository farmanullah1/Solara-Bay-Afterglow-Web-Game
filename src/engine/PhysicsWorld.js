import * as THREE from 'three';
import { DebrisPool } from './DebrisPool.js';
import { SpatialGrid2D } from './SpatialGrid.js';
import { SeededRandom, SIM_SEEDS } from './SeededRandom.js';

/**
 * 16-bit collision layer bitmasks packed into Rapier 32-bit interaction groups:
 *   groups = (membershipMask << 16) | filterMask
 */
export const COLLISION_LAYERS = {
  PLAYER: 1 << 0,
  VEHICLES: 1 << 1,
  WORLD_STATIC: 1 << 2,
  PROPS: 1 << 3,
  NPCS: 1 << 4,
  BULLETS: 1 << 5,
  TRIGGERS: 1 << 6,
  RAGDOLL: 1 << 7,
  ALL: 0xffff,
};

export function interactionGroups(membershipMask, filterMask) {
  return (((membershipMask & 0xffff) << 16) | (filterMask & 0xffff)) >>> 0;
}

const MAX_LINEAR_SPEED = 68;
const MAX_ANGULAR_SPEED = 24;

let cachedRapier = null;

async function loadRapier() {
  if (cachedRapier) return cachedRapier;
  const mod = await import('@dimforge/rapier3d-compat');
  const RAPIER = mod.default || mod;
  await RAPIER.init();
  cachedRapier = RAPIER;
  return RAPIER;
}

/**
 * Physics simulation world backed by @dimforge/rapier3d-compat (WASM) with collision
 * layer bitmasks, owner-tracked colliders/disposal, player capsule character controller,
 * multi-ray ground queries, destructible street props, and spatial-grid broadphase helpers.
 *
 * Also preserves deterministic analytic methods so synchronous callers & tests work
 * seamlessly even prior to async WASM hydration.
 */
export class PhysicsWorld {
  constructor(worldBuilder, scene = null) {
    this.worldBuilder = worldBuilder;
    this.scene = scene;
    this.gravity = 22;

    /** @type {any|null} Loaded RAPIER module */
    this.RAPIER = null;
    /** @type {any|null} RAPIER.World instance */
    this.rapierWorld = null;
    this._wasmReady = false;
    this._initPromise = null;

    // Owner & disposal tracking for every Rapier collider/rigid-body
    /** @type {Map<number, { ownerId: string, ownerType: string, ownerRef: any, layer: number }>} */
    this._colliderOwners = new Map();
    /** @type {Map<string, { ownerId: string, ownerType: string, ownerRef: any, layer: number, body: any|null, colliders: Array<any>, joints: Array<any>, disposed: boolean }>} */
    this._ownerRegistry = new Map();
    /** @type {Map<string, any>} Door ID -> Rapier collider */
    this._doorColliders = new Map();

    // Player capsule & character controller
    this.playerBody = null;
    this.playerCollider = null;
    this.characterController = null;
    this.playerCapsuleRadius = 0.44;
    this.playerCapsuleHalfHeight = 0.46;

    // Destructible & knockable street props (cones, bins, crates)
    this.props = [];
    this.propGrid = new SpatialGrid2D(18);
    this.actorGrid = new SpatialGrid2D(18);
    this.propMeshes = {};
    this.debrisPool = this.scene ? new DebrisPool(this.scene, 48) : null;
    this.ragdollPool = null;
    this._tempObj = new THREE.Object3D();
    this._tempQuat = new THREE.Quaternion();
    this._tempGridOut = [];
    this._seed = SIM_SEEDS.props;
  }

  isWasmReady() {
    return Boolean(this._wasmReady && this.rapierWorld && this.RAPIER);
  }

  /**
   * Initialize Rapier WASM world, static world colliders, player capsule, and props.
   */
  async init() {
    if (this._wasmReady) return true;
    if (this._initPromise) return this._initPromise;
    this._initPromise = (async () => {
      const RAPIER = await loadRapier();
      this.RAPIER = RAPIER;
      this.rapierWorld = new RAPIER.World({ x: 0, y: -this.gravity, z: 0 });
      this._buildStaticWorldColliders();
      this._initPlayerCapsule();
      this._attachRapierBodiesToExistingProps();
      // Initial step populates Rapier scene query BVH immediately
      this.rapierWorld.timestep = 1 / 60;
      this.rapierWorld.step();
      this._wasmReady = true;
      return true;
    })();
    return this._initPromise;
  }

  registerOwner(ownerId, ownerType, ownerRef, layer, body = null, colliders = [], joints = []) {
    if (!ownerId) return null;
    if (this._ownerRegistry.has(ownerId)) {
      this.unregisterOwner(ownerId);
    }
    const entry = {
      ownerId,
      ownerType,
      ownerRef,
      layer,
      body,
      colliders: [...colliders],
      joints: [...joints],
      disposed: false,
    };
    this._ownerRegistry.set(ownerId, entry);
    for (const col of entry.colliders) {
      if (col && typeof col.handle === 'number') {
        this._colliderOwners.set(col.handle, { ownerId, ownerType, ownerRef, layer });
      }
    }
    return entry;
  }

  getColliderOwner(colliderHandle) {
    return this._colliderOwners.get(colliderHandle) || null;
  }

  getOwnerRecord(ownerId) {
    return this._ownerRegistry.get(ownerId) || null;
  }

  getOwnedColliderCount() {
    return this._colliderOwners.size;
  }

  unregisterOwner(ownerId) {
    const entry = this._ownerRegistry.get(ownerId);
    if (!entry || entry.disposed) return false;
    entry.disposed = true;
    if (this.rapierWorld) {
      for (const j of entry.joints) {
        try {
          if (j && typeof this.rapierWorld.removeImpulseJoint === 'function') {
            this.rapierWorld.removeImpulseJoint(j, true);
          }
        } catch {}
      }
      for (const col of entry.colliders) {
        if (col && typeof col.handle === 'number') {
          this._colliderOwners.delete(col.handle);
          try {
            if (!entry.body && typeof this.rapierWorld.removeCollider === 'function') {
              this.rapierWorld.removeCollider(col, true);
            }
          } catch {}
        }
      }
      if (entry.body && typeof this.rapierWorld.removeRigidBody === 'function') {
        try {
          this.rapierWorld.removeRigidBody(entry.body);
        } catch {}
      }
    } else {
      for (const col of entry.colliders) {
        if (col && typeof col.handle === 'number') this._colliderOwners.delete(col.handle);
      }
    }
    this._ownerRegistry.delete(ownerId);
    return true;
  }

  _buildStaticWorldColliders() {
    if (!this.rapierWorld || !this.RAPIER) return;
    const RAPIER = this.RAPIER;
    const staticFilter = COLLISION_LAYERS.PLAYER | COLLISION_LAYERS.VEHICLES | COLLISION_LAYERS.PROPS | COLLISION_LAYERS.NPCS | COLLISION_LAYERS.BULLETS | COLLISION_LAYERS.RAGDOLL;
    const staticGroups = interactionGroups(COLLISION_LAYERS.WORLD_STATIC, staticFilter);

    // Ground slab (covers main city & islands; water edge at x < -128 slopes down)
    const groundCol = this.rapierWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(128, 0.5, 132)
        .setTranslation(0, -0.5, 0)
        .setFriction(0.95)
        .setCollisionGroups(staticGroups),
    );
    this.registerOwner('world.ground', 'world-static', this.worldBuilder, COLLISION_LAYERS.WORLD_STATIC, null, [groundCol]);

    if (!this.worldBuilder) return;

    // Building, wall, alley, and authored ledge/step/door colliders
    const cols = typeof this.worldBuilder.getBuildingCollision === 'function'
      ? this.worldBuilder.getBuildingCollision()
      : [];
    for (let i = 0; i < cols.length; i++) {
      const b = cols[i];
      if (!b || b.vehicleOnly) continue;
      const h = Math.max(0.2, b.topY ?? b.h ?? 8);
      const col = this.rapierWorld.createCollider(
        RAPIER.ColliderDesc.cuboid(Math.max(0.1, b.hx), h * 0.5, Math.max(0.1, b.hz))
          .setTranslation(b.x, h * 0.5, b.z)
          .setCollisionGroups(staticGroups),
      );
      const ownerId = b.doorId ? `door.${b.doorId}` : `world.building.${i}`;
      this.registerOwner(ownerId, b.doorId ? 'door' : 'building', b, COLLISION_LAYERS.WORLD_STATIC, null, [col]);
      if (b.doorId) {
        this._doorColliders.set(b.doorId, col);
        if (b.isOpen) col.setEnabled(false);
      }
    }

    // Stunt ramps approximated cleanly as sloped cuboids
    const ramps = typeof this.worldBuilder.getStuntRamps === 'function'
      ? this.worldBuilder.getStuntRamps()
      : [];
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const slopeAngle = Math.atan2(r.height, r.hz * 2);
      const slopeLen = Math.hypot(r.hz * 2, r.height);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-slopeAngle, 0, 0));
      const col = this.rapierWorld.createCollider(
        RAPIER.ColliderDesc.cuboid(r.hx, 0.14, slopeLen * 0.5)
          .setTranslation(r.x, r.height * 0.5 - 0.14, r.z)
          .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
          .setCollisionGroups(staticGroups),
      );
      this.registerOwner(`world.ramp.${i}`, 'ramp', r, COLLISION_LAYERS.WORLD_STATIC, null, [col]);
    }
  }

  setDoorColliderOpen(doorId, isOpen) {
    const col = this._doorColliders.get(doorId);
    if (col && typeof col.setEnabled === 'function') {
      col.setEnabled(!isOpen);
    }
  }

  _initPlayerCapsule() {
    if (!this.rapierWorld || !this.RAPIER) return;
    const RAPIER = this.RAPIER;
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, this.playerCapsuleHalfHeight + this.playerCapsuleRadius, 53);
    this.playerBody = this.rapierWorld.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.capsule(this.playerCapsuleHalfHeight, this.playerCapsuleRadius)
      .setCollisionGroups(interactionGroups(
        COLLISION_LAYERS.PLAYER,
        COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PROPS | COLLISION_LAYERS.VEHICLES | COLLISION_LAYERS.TRIGGERS,
      ));
    this.playerCollider = this.rapierWorld.createCollider(colDesc, this.playerBody);
    this.characterController = this.rapierWorld.createCharacterController(0.02);
    this.characterController.setUp({ x: 0, y: 1, z: 0 });
    this.characterController.setMaxSlopeClimbAngle((38 * Math.PI) / 180);
    this.characterController.setMinSlopeSlideAngle((40 * Math.PI) / 180);
    this.characterController.enableAutostep(0.42, 0.25, true);
    this.characterController.enableSnapToGround(0.32);
    this.characterController.setApplyImpulsesToDynamicBodies(true);
    this.registerOwner('player.capsule', 'player', null, COLLISION_LAYERS.PLAYER, this.playerBody, [this.playerCollider]);
  }

  /**
   * Moves the Rapier KinematicCharacterController capsule collider and returns
   * resolved translation delta and grounded status.
   */
  movePlayerCapsule(footPos, desiredDelta) {
    if (!this.isWasmReady() || !this.characterController || !this.playerCollider || !this.playerBody) {
      return null;
    }
    const centerOffset = this.playerCapsuleHalfHeight + this.playerCapsuleRadius;
    this.playerBody.setTranslation(
      {
        x: footPos.x,
        y: footPos.y + centerOffset,
        z: footPos.z,
      },
      false,
    );
    if (typeof this.rapierWorld.propagateModifiedBodyPositionsToColliders === 'function') {
      this.rapierWorld.propagateModifiedBodyPositionsToColliders();
    }
    this.characterController.computeColliderMovement(
      this.playerCollider,
      { x: desiredDelta.x, y: desiredDelta.y, z: desiredDelta.z },
      undefined,
      interactionGroups(COLLISION_LAYERS.PLAYER, COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PROPS),
    );
    const corr = this.characterController.computedMovement();
    const grounded = this.characterController.computedGrounded();
    this.playerBody.setNextKinematicTranslation({
      x: footPos.x + corr.x,
      y: footPos.y + centerOffset + corr.y,
      z: footPos.z + corr.z,
    });
    return {
      dx: corr.x,
      dy: corr.y,
      dz: corr.z,
      grounded,
    };
  }

  /**
   * Raycast against Rapier colliders matching `filterMask`.
   */
  castRay(origin, dir, maxDist = 60, filterMask = COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PROPS, excludeColliderHandle = null) {
    if (!this.isWasmReady()) return null;
    const len = Math.hypot(dir.x, dir.y, dir.z);
    if (len < 0.0001) return null;
    const nx = dir.x / len;
    const ny = dir.y / len;
    const nz = dir.z / len;
    const ray = new this.RAPIER.Ray({ x: origin.x, y: origin.y, z: origin.z }, { x: nx, y: ny, z: nz });
    const groups = interactionGroups(COLLISION_LAYERS.BULLETS | COLLISION_LAYERS.ALL, filterMask);
    const hit = this.rapierWorld.castRayAndGetNormal(
      ray,
      maxDist,
      true,
      undefined,
      groups,
      undefined,
      excludeColliderHandle !== null ? (c) => c.handle !== excludeColliderHandle : undefined,
    );
    if (!hit) return null;
    const d = hit.timeOfImpact;
    const owner = hit.collider ? this.getColliderOwner(hit.collider.handle) : null;
    return {
      hit: true,
      distance: d,
      point: new THREE.Vector3(origin.x + nx * d, origin.y + ny * d, origin.z + nz * d),
      normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
      colliderHandle: hit.collider ? hit.collider.handle : null,
      owner,
    };
  }

  /**
   * Multi-ray ground probe (center + 4 rim rays at foot radius) to avoid false grounded states
   * on steep ledges and narrow stair edges.
   */
  castGroundProbe(x, y, z, footRadius = 0.34, maxDrop = 1.6) {
    if (!this.isWasmReady()) return null;
    const offsets = [
      [0, 0],
      [footRadius, 0],
      [-footRadius, 0],
      [0, footRadius],
      [0, -footRadius],
    ];
    let hitCount = 0;
    let centerHit = null;
    let bestGroundY = -Infinity;
    const normalSum = new THREE.Vector3(0, 0, 0);
    const castStartY = y + 0.42;
    const maxDist = 0.42 + maxDrop;

    for (let i = 0; i < offsets.length; i++) {
      const [ox, oz] = offsets[i];
      const res = this.castRay(
        { x: x + ox, y: castStartY, z: z + oz },
        { x: 0, y: -1, z: 0 },
        maxDist,
        COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PROPS,
        this.playerCollider ? this.playerCollider.handle : null,
      );
      if (res && res.distance <= 0.42 + 0.16) {
        hitCount++;
        if (i === 0) centerHit = res;
        if (res.point.y > bestGroundY) bestGroundY = res.point.y;
        normalSum.add(res.normal);
      }
    }

    if (hitCount === 0) {
      return { grounded: false, hitCount: 0, centerSupported: false, groundY: null, normal: new THREE.Vector3(0, 1, 0) };
    }
    normalSum.normalize();
    // Require center ray OR at least 2 edge rays to report grounded so grazing 1 edge off a cliff does not falsely ground
    const grounded = Boolean(centerHit || hitCount >= 2);
    return {
      grounded,
      hitCount,
      centerSupported: Boolean(centerHit),
      groundY: centerHit ? centerHit.point.y : bestGroundY,
      normal: normalSum,
    };
  }

  /**
   * Deterministic initialization of knockable & destructible street props:
   * - Traffic cones (knockable)
   * - Sidewalk trash bins (destructible, splinter into metal/plastic debris)
   * - Harbor wooden crates (destructible, splinter into wood debris)
   */
  initStreetProps(seed = SIM_SEEDS.props) {
    this._seed = seed >>> 0;
    const rng = new SeededRandom(this._seed);
    this.props = [];
    this.propGrid.clear();

    const coneCoords = [];
    for (let gx = -2; gx <= 2; gx += 2) {
      for (let gz = -2; gz <= 2; gz += 2) {
        coneCoords.push({ x: gx * 30 + 7.2, z: gz * 30 + 7.2, kind: 'cone' });
      }
    }
    coneCoords.push({ x: -39, z: 4, kind: 'cone' }, { x: -39, z: -2, kind: 'cone' }, { x: -50, z: 6, kind: 'cone' });

    const crateCoords = [
      { x: -102, z: -28, kind: 'crate' }, { x: -102, z: -25.5, kind: 'crate' },
      { x: -102, z: 22, kind: 'crate' }, { x: -102, z: 24.5, kind: 'crate' },
      { x: -48, z: -4, kind: 'crate' }, { x: -50, z: -4, kind: 'crate' },
      { x: -68, z: -92, kind: 'crate' }, { x: -65, z: -92, kind: 'crate' },
    ];

    const binCoords = [
      { x: -96, z: -12, kind: 'bin' }, { x: -96, z: 12, kind: 'bin' },
      { x: -41, z: 8, kind: 'bin' }, { x: -20, z: -20, kind: 'bin' },
      { x: 20, z: -20, kind: 'bin' }, { x: -20, z: 20, kind: 'bin' },
    ];

    const specs = [
      ...coneCoords.map((c, idx) => ({ ...c, id: `prop.cone.${idx}`, mass: 0.25, radius: 0.4, halfY: 0.39, destructible: false, hp: 999, breakThreshold: 999, debrisColor: 0xff6a1a })),
      ...crateCoords.map((c, idx) => ({ ...c, id: `prop.crate.${idx}`, mass: 1.4, radius: 0.56, halfY: 0.45, destructible: true, hp: 35, breakThreshold: 7.5, debrisColor: 0xc29866 })),
      ...binCoords.map((c, idx) => ({ ...c, id: `prop.bin.${idx}`, mass: 1.1, radius: 0.42, halfY: 0.42, destructible: true, hp: 30, breakThreshold: 6.5, debrisColor: 0x4b6274 })),
    ];

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      this.props.push({
        id: s.id,
        kind: s.kind,
        typeIndex: 0,
        pos: new THREE.Vector3(s.x, s.halfY, s.z),
        baseY: s.halfY,
        vel: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        rot: new THREE.Euler(0, rng.range(0, 0.3), 0),
        angVel: new THREE.Vector3(),
        mass: s.mass,
        radius: s.radius,
        destructible: s.destructible,
        hp: s.hp,
        maxHp: s.hp,
        breakThreshold: s.breakThreshold,
        debrisColor: s.debrisColor,
        destroyed: false,
        awake: false,
        rapierBody: null,
        rapierCollider: null,
      });
    }

    if (this.scene) {
      const counts = { cone: 0, crate: 0, bin: 0 };
      for (const p of this.props) {
        p.typeIndex = counts[p.kind]++;
      }
      if (counts.cone > 0) {
        this.propMeshes.cone = new THREE.InstancedMesh(
          new THREE.ConeGeometry(0.32, 0.78, 8),
          new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0x331100, roughness: 0.45, metalness: 0.1 }),
          counts.cone,
        );
      }
      if (counts.crate > 0) {
        this.propMeshes.crate = new THREE.InstancedMesh(
          new THREE.BoxGeometry(0.9, 0.9, 0.9),
          new THREE.MeshStandardMaterial({ color: 0xc29866, roughness: 0.85, metalness: 0.05 }),
          counts.crate,
        );
      }
      if (counts.bin > 0) {
        this.propMeshes.bin = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.32, 0.28, 0.84, 8),
          new THREE.MeshStandardMaterial({ color: 0x3f5466, roughness: 0.58, metalness: 0.38 }),
          counts.bin,
        );
      }
      for (const mesh of Object.values(this.propMeshes)) {
        mesh.castShadow = true;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.scene.add(mesh);
      }
      // Preserve legacy `this.propMesh` alias pointing to cones
      this.propMesh = this.propMeshes.cone || null;
      this._syncAllPropInstances();
    }

    this._rebuildPropGrid();
    if (this.isWasmReady()) {
      this._attachRapierBodiesToExistingProps();
    }
  }

  _attachRapierBodiesToExistingProps() {
    if (!this.rapierWorld || !this.RAPIER) return;
    const RAPIER = this.RAPIER;
    const propGroups = interactionGroups(
      COLLISION_LAYERS.PROPS,
      COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PLAYER | COLLISION_LAYERS.VEHICLES | COLLISION_LAYERS.PROPS | COLLISION_LAYERS.BULLETS | COLLISION_LAYERS.RAGDOLL,
    );
    for (const p of this.props) {
      if (p.rapierBody || p.destroyed) continue;
      const body = this.rapierWorld.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(p.pos.x, p.pos.y, p.pos.z)
          .setLinearDamping(0.8)
          .setAngularDamping(1.2)
          .setCanSleep(true),
      );
      const colDesc = p.kind === 'crate'
        ? RAPIER.ColliderDesc.cuboid(0.45, 0.45, 0.45)
        : RAPIER.ColliderDesc.cylinder(p.baseY, p.radius * 0.85);
      colDesc.setMass(p.mass).setRestitution(0.32).setFriction(0.75).setCollisionGroups(propGroups);
      const col = this.rapierWorld.createCollider(colDesc, body);
      p.rapierBody = body;
      p.rapierCollider = col;
      this.registerOwner(p.id, 'prop', p, COLLISION_LAYERS.PROPS, body, [col]);
    }
  }

  _rebuildPropGrid() {
    this.propGrid.clear();
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (!p.destroyed) this.propGrid.insert(p, p.pos.x, p.pos.z, p.radius);
    }
  }

  _syncAllPropInstances() {
    for (const p of this.props) {
      const mesh = this.propMeshes[p.kind];
      if (!mesh) continue;
      if (p.destroyed) {
        this._tempObj.position.set(0, -100, 0);
        this._tempObj.scale.set(0, 0, 0);
      } else {
        this._tempObj.position.copy(p.pos);
        this._tempObj.rotation.copy(p.rot);
        this._tempObj.scale.set(1, 1, 1);
      }
      this._tempObj.updateMatrix();
      mesh.setMatrixAt(p.typeIndex, this._tempObj.matrix);
    }
    for (const mesh of Object.values(this.propMeshes)) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  destroyProp(prop, impulseDir) {
    if (!prop || prop.destroyed) return false;
    prop.destroyed = true;
    prop.awake = false;
    this.unregisterOwner(prop.id);
    prop.rapierBody = null;
    prop.rapierCollider = null;
    if (this.debrisPool) {
      this.debrisPool.spawnBurst(prop.pos.x, prop.pos.y, prop.pos.z, impulseDir, 6, prop.debrisColor);
    }
    const mesh = this.propMeshes[prop.kind];
    if (mesh) {
      this._tempObj.position.set(0, -100, 0);
      this._tempObj.scale.set(0, 0, 0);
      this._tempObj.updateMatrix();
      mesh.setMatrixAt(prop.typeIndex, this._tempObj.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
    return true;
  }

  applyImpulseToProp(prop, impulseVec, damage = 0) {
    if (!prop || prop.destroyed) return false;
    const speed = impulseVec.length();
    if (prop.destructible) {
      prop.hp -= damage > 0 ? damage : speed * 4.2;
      if (prop.hp <= 0 || speed >= prop.breakThreshold) {
        return this.destroyProp(prop, impulseVec);
      }
    }
    prop.vel.addScaledVector(impulseVec, 1 / Math.max(0.25, prop.mass));
    prop.vel.x = Math.max(-MAX_LINEAR_SPEED, Math.min(MAX_LINEAR_SPEED, prop.vel.x));
    prop.vel.y = Math.max(-20, Math.min(14, prop.vel.y));
    prop.vel.z = Math.max(-MAX_LINEAR_SPEED, Math.min(MAX_LINEAR_SPEED, prop.vel.z));
    prop.angVel.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 12);
    prop.awake = true;

    if (prop.rapierBody) {
      prop.rapierBody.wakeUp();
      prop.rapierBody.applyImpulse(
        { x: impulseVec.x, y: Math.max(0.8, impulseVec.y), z: impulseVec.z },
        true,
      );
      prop.rapierBody.applyTorqueImpulse(
        { x: (Math.random() - 0.5) * 1.6, y: (Math.random() - 0.5) * 1.2, z: (Math.random() - 0.5) * 1.6 },
        true,
      );
    }
    return false;
  }

  resolveBuildingCollision(pos, velVec, radius = 1.35, restitution = 0.25, opts = null) {
    let maxImpact = 0;

    const minX = (opts && opts.minX !== undefined ? opts.minX : (opts && opts.allowWater ? -240 : -120)) + radius;
    const maxX = (opts && opts.maxX !== undefined ? opts.maxX : 120) - radius;
    const minZ = (opts && opts.minZ !== undefined ? opts.minZ : -120) + radius;
    const maxZ = (opts && opts.maxZ !== undefined ? opts.maxZ : 120) - radius;

    if (pos.x < minX) {
      if (velVec.x < 0) { maxImpact = Math.max(maxImpact, -velVec.x); velVec.x = -velVec.x * restitution; }
      pos.x = minX;
    } else if (pos.x > maxX) {
      if (velVec.x > 0) { maxImpact = Math.max(maxImpact, velVec.x); velVec.x = -velVec.x * restitution; }
      pos.x = maxX;
    }
    if (pos.z < minZ) {
      if (velVec.z < 0) { maxImpact = Math.max(maxImpact, -velVec.z); velVec.z = -velVec.z * restitution; }
      pos.z = minZ;
    } else if (pos.z > maxZ) {
      if (velVec.z > 0) { maxImpact = Math.max(maxImpact, velVec.z); velVec.z = -velVec.z * restitution; }
      pos.z = maxZ;
    }

    const buildings = (opts && opts.customBoxes) ? opts.customBoxes : (this.worldBuilder ? this.worldBuilder.getBuildingCollision() : []);
    const isFoot = radius < 0.8;
    const footY = pos.y || 0;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.vehicleOnly && isFoot) continue;
      if (b.isOpen) continue;
      if (isFoot && (b.climbable || b.steppable) && footY >= (b.topY ?? b.h) - 0.08) continue;
      const ex = b.hx + radius;
      const ez = b.hz + radius;
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      if (Math.abs(dx) < ex && Math.abs(dz) < ez) {
        const penX = ex - Math.abs(dx);
        const penZ = ez - Math.abs(dz);
        if (penX < penZ) {
          const nx = dx >= 0 ? 1 : -1;
          pos.x += nx * penX;
          const vn = velVec.x * nx;
          if (vn < 0) {
            maxImpact = Math.max(maxImpact, -vn);
            velVec.x -= (1 + restitution) * vn * nx;
            velVec.z *= 0.92;
          }
        } else {
          const nz = dz >= 0 ? 1 : -1;
          pos.z += nz * penZ;
          const vn = velVec.z * nz;
          if (vn < 0) {
            maxImpact = Math.max(maxImpact, -vn);
            velVec.z -= (1 + restitution) * vn * nz;
            velVec.x *= 0.92;
          }
        }
      }
    }
    return maxImpact;
  }

  resolveCircleImpulse(posA, velA, massA, radA, posB, velB, massB, radB, restitution = 0.45) {
    const dx = posB.x - posA.x;
    const dz = posB.z - posA.z;
    const minDist = radA + radB;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist || distSq < 0.00001) return 0;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = minDist - dist;

    const invMassA = massA > 0 ? 1 / massA : 0;
    const invMassB = massB > 0 ? 1 / massB : 0;
    const totalInvMass = invMassA + invMassB;
    if (totalInvMass <= 0) return 0;

    posA.x -= nx * overlap * (invMassA / totalInvMass);
    posA.z -= nz * overlap * (invMassA / totalInvMass);
    posB.x += nx * overlap * (invMassB / totalInvMass);
    posB.z += nz * overlap * (invMassB / totalInvMass);

    const rvx = velB.x - velA.x;
    const rvz = velB.z - velA.z;
    const velAlongNormal = rvx * nx + rvz * nz;
    if (velAlongNormal > 0) return 0;

    const j = -(1 + restitution) * velAlongNormal / totalInvMass;
    velA.x -= j * invMassA * nx;
    velA.z -= j * invMassA * nz;
    velB.x += j * invMassB * nx;
    velB.z += j * invMassB * nz;

    // Velocity safety clamp so stacked collisions never launch bodies infinitely
    velA.x = Math.max(-MAX_LINEAR_SPEED, Math.min(MAX_LINEAR_SPEED, velA.x));
    velA.z = Math.max(-MAX_LINEAR_SPEED, Math.min(MAX_LINEAR_SPEED, velA.z));
    velB.x = Math.max(-MAX_LINEAR_SPEED, Math.min(MAX_LINEAR_SPEED, velB.x));
    velB.z = Math.max(-MAX_LINEAR_SPEED, Math.min(MAX_LINEAR_SPEED, velB.z));

    return -velAlongNormal;
  }

  /**
   * Spatial-grid accelerated collision against street props (cones, bins, crates).
   */
  collideWithProps(pos, velVec, radius = 1.35) {
    if (!this.props.length) return 0;
    const nearby = this.propGrid.size() > 0
      ? this.propGrid.queryRadius(pos.x, pos.z, radius + 1.2, this._tempGridOut)
      : this.props;
    let hits = 0;
    const speed = Math.hypot(velVec.x, velVec.z);

    for (let i = 0; i < nearby.length; i++) {
      const p = nearby[i];
      if (!p || p.destroyed) continue;
      const dx = p.pos.x - pos.x;
      const dz = p.pos.z - pos.z;
      const minD = radius + p.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.0001) {
        hits++;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        p.pos.x = pos.x + nx * minD;
        p.pos.z = pos.z + nz * minD;
        const impulse = new THREE.Vector3(
          velVec.x * 0.85 + nx * (2.2 + speed * 0.42),
          2.2 + Math.min(6, speed * 0.25),
          velVec.z * 0.85 + nz * (2.2 + speed * 0.42),
        );
        this.applyImpulseToProp(p, impulse, speed * 2.6);
      }
    }
    return hits;
  }

  /**
   * Step the Rapier WASM world, sync dynamic props & debris, and advance ragdolls.
   */
  step(dt) {
    const safeDt = Math.min(0.05, Math.max(0.0005, dt || 1 / 60));
    if (this.isWasmReady()) {
      this.rapierWorld.timestep = safeDt;
      this.rapierWorld.step();
    }
    this.updateProps(safeDt);
    if (this.debrisPool) this.debrisPool.update(safeDt);
    if (this.ragdollPool) this.ragdollPool.update(safeDt);
  }

  updateProps(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    if (safeDt <= 0) return;

    const dirtyTypes = new Set();
    let anyMoved = false;

    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.destroyed) continue;

      if (p.rapierBody && this.isWasmReady()) {
        if (p.rapierBody.isSleeping() && !p.awake) continue;
        const tr = p.rapierBody.translation();
        const rot = p.rapierBody.rotation();
        const lv = p.rapierBody.linvel();
        // Clamp extreme linear velocity to prevent explosion
        if (Math.hypot(lv.x, lv.y, lv.z) > MAX_LINEAR_SPEED) {
          const s = MAX_LINEAR_SPEED / Math.hypot(lv.x, lv.y, lv.z);
          p.rapierBody.setLinvel({ x: lv.x * s, y: lv.y * s, z: lv.z * s }, true);
        }
        p.pos.set(tr.x, Math.max(p.baseY, tr.y), tr.z);
        this._tempQuat.set(rot.x, rot.y, rot.z, rot.w);
        p.rot.setFromQuaternion(this._tempQuat);
        p.awake = !p.rapierBody.isSleeping();
        anyMoved = true;
        dirtyTypes.add(p.kind);
      } else if (p.awake) {
        anyMoved = true;
        dirtyTypes.add(p.kind);
        p.vel.y -= this.gravity * safeDt;
        p.pos.addScaledVector(p.vel, safeDt);
        p.rot.x += p.angVel.x * safeDt;
        p.rot.y += p.angVel.y * safeDt;
        p.rot.z += p.angVel.z * safeDt;
        if (p.pos.y <= p.baseY) {
          p.pos.y = p.baseY;
          p.vel.y = Math.abs(p.vel.y) > 1.2 ? -p.vel.y * 0.42 : 0;
          p.vel.x *= Math.max(0, 1 - safeDt * 5.5);
          p.vel.z *= Math.max(0, 1 - safeDt * 5.5);
          p.angVel.multiplyScalar(Math.max(0, 1 - safeDt * 6));
          if (p.vel.lengthSq() < 0.04 && Math.abs(p.vel.y) < 0.1) {
            p.vel.set(0, 0, 0);
            p.angVel.set(0, 0, 0);
            p.awake = false;
          }
        }
      } else {
        continue;
      }

      const mesh = this.propMeshes[p.kind];
      if (mesh) {
        this._tempObj.position.copy(p.pos);
        this._tempObj.rotation.copy(p.rot);
        this._tempObj.scale.set(1, 1, 1);
        this._tempObj.updateMatrix();
        mesh.setMatrixAt(p.typeIndex, this._tempObj.matrix);
      }
    }

    if (anyMoved) {
      this._rebuildPropGrid();
      for (const kind of dirtyTypes) {
        const mesh = this.propMeshes[kind];
        if (mesh) mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  dispose() {
    for (const key of Array.from(this._ownerRegistry.keys())) {
      this.unregisterOwner(key);
    }
    this._colliderOwners.clear();
    this._doorColliders.clear();

    if (this.debrisPool) {
      this.debrisPool.dispose();
      this.debrisPool = null;
    }
    if (this.ragdollPool) {
      this.ragdollPool.dispose();
      this.ragdollPool = null;
    }
    for (const mesh of Object.values(this.propMeshes)) {
      if (mesh) {
        if (this.scene) this.scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    this.propMeshes = {};
    this.propMesh = null;
    this.props = [];
    this.propGrid.clear();
    this.actorGrid.clear();

    if (this.rapierWorld) {
      try {
        if (this.characterController && typeof this.rapierWorld.removeCharacterController === 'function') {
          this.rapierWorld.removeCharacterController(this.characterController);
        }
        this.rapierWorld.free();
      } catch {}
      this.rapierWorld = null;
      this.characterController = null;
      this.playerBody = null;
      this.playerCollider = null;
      this._wasmReady = false;
    }
  }
}
