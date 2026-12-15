import * as THREE from 'three';
import { COLLISION_LAYERS, interactionGroups } from './PhysicsWorld.js';

const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpOffset = new THREE.Vector3();

/**
 * Pooled articulated ragdoll system with bounded active count.
 * Uses Rapier dynamic rigid bodies + spherical joints when WASM is ready (falling back
 * to damped multi-limb ballistics otherwise). After `settleTime`, ragdoll colliders drop
 * collision against gameplay-critical entities (player, vehicles, NPCs) while resting on static world.
 */
export class RagdollPool {
  constructor(scene, physicsWorld = null, maxRagdolls = 6) {
    this.scene = scene;
    this.physics = physicsWorld;
    this.max = Math.max(1, maxRagdolls);
    this.slots = [];
    this.cursor = 0;

    this._geos = {
      torso: new THREE.BoxGeometry(0.42, 0.56, 0.24),
      head: new THREE.SphereGeometry(0.16, 8, 6),
      arm: new THREE.BoxGeometry(0.14, 0.44, 0.14),
      leg: new THREE.BoxGeometry(0.16, 0.52, 0.16),
    };
    this._skinMat = new THREE.MeshStandardMaterial({ color: 0xd5a47f, roughness: 0.86 });

    for (let i = 0; i < this.max; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x476b8b, roughness: 0.85 });
      const legMat = new THREE.MeshStandardMaterial({ color: 0x243140, roughness: 0.9 });

      const torso = new THREE.Mesh(this._geos.torso, bodyMat);
      const head = new THREE.Mesh(this._geos.head, this._skinMat);
      const armL = new THREE.Mesh(this._geos.arm, bodyMat);
      const armR = new THREE.Mesh(this._geos.arm, bodyMat);
      const legL = new THREE.Mesh(this._geos.leg, legMat);
      const legR = new THREE.Mesh(this._geos.leg, legMat);
      group.add(torso, head, armL, armR, legL, legR);
      if (this.scene) this.scene.add(group);

      this.slots.push({
        index: i,
        ownerId: `ragdoll.${i}`,
        active: false,
        settled: false,
        age: 0,
        settleTime: 1.15,
        despawnTime: 6.0,
        group,
        bodyMat,
        legMat,
        meshes: { torso, head, armL, armR, legL, legR },
        rapierParts: null,
        fallbackParts: null,
      });
    }
  }

  getActiveCount() {
    let n = 0;
    for (const s of this.slots) if (s.active) n++;
    return n;
  }

  _clearSlotBodies(slot) {
    if (this.physics) {
      const entry = this.physics.getOwnerRecord(slot.ownerId);
      if (entry && Array.isArray(entry.extraBodies) && this.physics.rapierWorld) {
        for (const rb of entry.extraBodies) {
          try { this.physics.rapierWorld.removeRigidBody(rb); } catch {}
        }
        entry.extraBodies = [];
      }
      this.physics.unregisterOwner(slot.ownerId);
    }
    slot.rapierParts = null;
    slot.fallbackParts = null;
  }

  spawn(pos, impulseVec, shirtColor = 0x476b8b, yaw = 0) {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;

    this._clearSlotBodies(slot);
    slot.active = true;
    slot.settled = false;
    slot.age = 0;
    slot.bodyMat.color.setHex(shirtColor);
    slot.group.visible = true;

    const imp = impulseVec ? impulseVec.clone() : new THREE.Vector3(0, 2, 0);
    if (imp.length() > 26) imp.setLength(26);

    const sx = Math.sin(yaw);
    const cz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const base = { x: pos.x, y: Math.max(0.1, pos.y), z: pos.z };

    if (this.physics && this.physics.isWasmReady()) {
      const RAPIER = this.physics.RAPIER;
      const w = this.physics.rapierWorld;
      const activeGroups = interactionGroups(
        COLLISION_LAYERS.RAGDOLL,
        COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PROPS | COLLISION_LAYERS.VEHICLES | COLLISION_LAYERS.PLAYER,
      );

      const makePart = (hx, hy, hz, offsetX, offsetY, offsetZ, mass, isSphere = false) => {
        const rb = w.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(
              base.x + rx * offsetX + sx * offsetZ,
              base.y + offsetY,
              base.z + rz * offsetX + cz * offsetZ,
            )
            .setLinearDamping(1.1)
            .setAngularDamping(1.8),
        );
        const desc = isSphere
          ? RAPIER.ColliderDesc.ball(hx)
          : RAPIER.ColliderDesc.cuboid(hx, hy, hz);
        desc.setMass(mass).setRestitution(0.15).setFriction(0.8).setCollisionGroups(activeGroups);
        const col = w.createCollider(desc, rb);
        rb.applyImpulse({ x: imp.x * mass * 0.45, y: Math.max(0.6, imp.y * mass * 0.35), z: imp.z * mass * 0.45 }, true);
        rb.applyTorqueImpulse({ x: (Math.random() - 0.5) * 1.4, y: (Math.random() - 0.5) * 1.0, z: (Math.random() - 0.5) * 1.4 }, true);
        return { rb, col };
      };

      const torso = makePart(0.21, 0.28, 0.12, 0, 1.02, 0, 2.2);
      const head = makePart(0.16, 0.16, 0.16, 0, 1.48, 0, 0.8, true);
      const armL = makePart(0.07, 0.22, 0.07, -0.30, 0.98, 0, 0.5);
      const armR = makePart(0.07, 0.22, 0.07, 0.30, 0.98, 0, 0.5);
      const legL = makePart(0.08, 0.26, 0.08, -0.12, 0.42, 0, 0.9);
      const legR = makePart(0.08, 0.26, 0.08, 0.12, 0.42, 0, 0.9);

      const joints = [
        w.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0.30, z: 0 }, { x: 0, y: -0.17, z: 0 }), torso.rb, head.rb, true),
        w.createImpulseJoint(RAPIER.JointData.spherical({ x: -0.24, y: 0.20, z: 0 }, { x: 0, y: 0.20, z: 0 }), torso.rb, armL.rb, true),
        w.createImpulseJoint(RAPIER.JointData.spherical({ x: 0.24, y: 0.20, z: 0 }, { x: 0, y: 0.20, z: 0 }), torso.rb, armR.rb, true),
        w.createImpulseJoint(RAPIER.JointData.spherical({ x: -0.11, y: -0.30, z: 0 }, { x: 0, y: 0.24, z: 0 }), torso.rb, legL.rb, true),
        w.createImpulseJoint(RAPIER.JointData.spherical({ x: 0.11, y: -0.30, z: 0 }, { x: 0, y: 0.24, z: 0 }), torso.rb, legR.rb, true),
      ];

      this.physics.registerOwner(
        slot.ownerId,
        'ragdoll',
        slot,
        COLLISION_LAYERS.RAGDOLL,
        null,
        [torso.col, head.col, armL.col, armR.col, legL.col, legR.col],
        joints,
      );
      slot.rapierParts = { torso, head, armL, armR, legL, legR };
      // Note: each part has its own body; track extra bodies on slot so _clearSlotBodies removes all 6
      const entry = this.physics.getOwnerRecord(slot.ownerId);
      if (entry) {
        entry.extraBodies = [torso.rb, head.rb, armL.rb, armR.rb, legL.rb, legR.rb];
      }
      this._syncRapierSlot(slot);
    } else {
      slot.fallbackParts = {
        pos: new THREE.Vector3(base.x, base.y + 0.95, base.z),
        vel: new THREE.Vector3(imp.x * 0.35, Math.max(2.2, imp.y * 0.35), imp.z * 0.35),
        pitch: 0,
        roll: 0,
        yaw,
        angVelX: (Math.random() > 0.5 ? 1 : -1) * 5.2,
        angVelZ: (Math.random() - 0.5) * 4.2,
      };
      this._syncFallbackSlot(slot);
    }

    return slot;
  }

  _setSettledCollisionGroups(slot) {
    if (slot.settled) return;
    slot.settled = true;
    if (slot.rapierParts) {
      // Disable collision with gameplay-critical entities (player, vehicles, NPCs); rest only on static world
      const settledGroups = interactionGroups(COLLISION_LAYERS.RAGDOLL, COLLISION_LAYERS.WORLD_STATIC);
      for (const part of Object.values(slot.rapierParts)) {
        if (part && part.col && typeof part.col.setCollisionGroups === 'function') {
          part.col.setCollisionGroups(settledGroups);
        }
      }
    }
  }

  _syncRapierSlot(slot) {
    for (const key of ['torso', 'head', 'armL', 'armR', 'legL', 'legR']) {
      const part = slot.rapierParts[key];
      const mesh = slot.meshes[key];
      if (!part || !mesh) continue;
      const tr = part.rb.translation();
      const r = part.rb.rotation();
      mesh.position.set(tr.x, tr.y, tr.z);
      _tmpQuat.set(r.x, r.y, r.z, r.w);
      mesh.quaternion.copy(_tmpQuat);
    }
  }

  _syncFallbackSlot(slot) {
    const f = slot.fallbackParts;
    const { torso, head, armL, armR, legL, legR } = slot.meshes;
    _tmpEuler.set(f.pitch, f.yaw, f.roll);
    const q = _tmpQuat.setFromEuler(_tmpEuler);
    const place = (mesh, ox, oy, oz) => {
      _tmpOffset.set(ox, oy, oz).applyQuaternion(q);
      mesh.position.set(f.pos.x + _tmpOffset.x, Math.max(0.14, f.pos.y + _tmpOffset.y), f.pos.z + _tmpOffset.z);
      mesh.quaternion.copy(q);
    };
    place(torso, 0, 0, 0);
    place(head, 0, 0.45, 0);
    place(armL, -0.3, -0.04, 0);
    place(armR, 0.3, -0.04, 0);
    place(legL, -0.12, -0.55, 0);
    place(legR, 0.12, -0.55, 0);
  }

  _retireSlot(slot) {
    slot.active = false;
    slot.group.visible = false;
    // Remove extra bodies explicitly if PhysicsWorld holds them
    if (this.physics) {
      const entry = this.physics.getOwnerRecord(slot.ownerId);
      if (entry && Array.isArray(entry.extraBodies) && this.physics.rapierWorld) {
        for (const rb of entry.extraBodies) {
          try { this.physics.rapierWorld.removeRigidBody(rb); } catch {}
        }
        entry.extraBodies = [];
      }
      this.physics.unregisterOwner(slot.ownerId);
    }
    slot.rapierParts = null;
    slot.fallbackParts = null;
  }

  update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    if (safeDt <= 0) return;

    for (const slot of this.slots) {
      if (!slot.active) continue;
      slot.age += safeDt;
      if (slot.age >= slot.despawnTime) {
        this._retireSlot(slot);
        continue;
      }
      if (!slot.settled && slot.age >= slot.settleTime) {
        this._setSettledCollisionGroups(slot);
      }

      if (slot.rapierParts && this.physics && this.physics.isWasmReady()) {
        this._syncRapierSlot(slot);
      } else if (slot.fallbackParts) {
        const f = slot.fallbackParts;
        f.vel.y -= 20 * safeDt;
        f.pos.addScaledVector(f.vel, safeDt);
        f.pitch = Math.min(Math.PI * 0.48, Math.max(-Math.PI * 0.48, f.pitch + f.angVelX * safeDt));
        f.roll += f.angVelZ * safeDt;
        if (f.pos.y <= 0.28) {
          f.pos.y = 0.28;
          f.vel.y = Math.abs(f.vel.y) > 1.2 ? -f.vel.y * 0.28 : 0;
          f.vel.x *= Math.max(0, 1 - safeDt * 6.5);
          f.vel.z *= Math.max(0, 1 - safeDt * 6.5);
          f.angVelX *= Math.max(0, 1 - safeDt * 7);
          f.angVelZ *= Math.max(0, 1 - safeDt * 7);
        }
        this._syncFallbackSlot(slot);
      }
    }
  }

  dispose() {
    for (const slot of this.slots) {
      this._retireSlot(slot);
      if (this.scene) this.scene.remove(slot.group);
      slot.bodyMat.dispose();
      slot.legMat.dispose();
    }
    this._geos.torso.dispose();
    this._geos.head.dispose();
    this._geos.arm.dispose();
    this._geos.leg.dispose();
    this._skinMat.dispose();
    this.slots = [];
  }
}
