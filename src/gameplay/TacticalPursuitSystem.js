import * as THREE from 'three';
import { wantedSystem } from './WantedSystem.js';

/**
 * Pure helper computing a flanking PIT-maneuver intercept point for pursuing cruisers.
 * Zero allocations; safe for headless tests.
 */
export function computePitIntercept(unitPos, targetPos, playerVel, wantedLevel = 0) {
  const lv = Math.max(0, Math.min(5, Math.round(Number(wantedLevel) || 0)));
  const tx = Number(targetPos?.x) || 0;
  const tz = Number(targetPos?.z) || 0;
  if (lv < 2) return { x: tx, z: tz, mode: 'trail' };

  const vx = Number(playerVel?.x) || 0;
  const vz = Number(playerVel?.z) || 0;
  const spd = Math.hypot(vx, vz);
  if (spd < 4) return { x: tx, z: tz, mode: 'box-in' };

  const fx = vx / spd;
  const fz = vz / spd;
  const rightX = fz;
  const rightZ = -fx;

  const ux = Number(unitPos?.x) || 0;
  const uz = Number(unitPos?.z) || 0;
  const sideDot = (ux - tx) * rightX + (uz - tz) * rightZ;
  const side = sideDot >= 0 ? 1 : -1;

  if (lv === 2) {
    // Box-in: slightly ahead and to the side
    return {
      x: tx + fx * 3.8 + rightX * side * 2.8,
      z: tz + fz * 3.8 + rightZ * side * 2.8,
      mode: 'box-in',
    };
  }
  // PIT-maneuver (Heat 3+): aim at rear quarter panel to spin tail
  return {
    x: tx - fx * 1.6 + rightX * side * 1.9,
    z: tz - fz * 1.6 + rightZ * side * 1.9,
    mode: 'pit-maneuver',
  };
}

/**
 * Computes roadblock spawn position ahead of the player with a passable high-speed gap.
 */
export function computeRoadblockPlan(playerPos, playerVel, seed = 0) {
  const px = Number(playerPos?.x) || 0;
  const pz = Number(playerPos?.z) || 0;
  const vx = Number(playerVel?.x) || 0;
  const vz = Number(playerVel?.z) || 0;
  const spd = Math.hypot(vx, vz);
  const fx = spd > 1 ? vx / spd : 0;
  const fz = spd > 1 ? vz / spd : 1;
  const yaw = Math.atan2(fx, fz);
  const distAhead = 46 + (Math.abs(Math.sin(seed * 2.3)) * 12);
  return {
    x: Math.max(-165, Math.min(165, px + fx * distAhead)),
    z: Math.max(-165, Math.min(165, pz + fz * distAhead)),
    yaw,
    gapWidth: 4.8,
    barWidth: 3.4,
  };
}

export class TacticalPursuitSystem {
  constructor(scene = null) {
    this.scene = scene;
    this.roadblocks = [];
    this.flares = [];
    this.chopperLockIntensity = 0;
    this._spawnCooldown = 0;
    this._beaconPhase = 0;
    this._seed = 1;
    this._root = scene ? new THREE.Group() : null;
    if (this._root) {
      this._root.name = 'tactical_pursuit_layer';
      scene.add(this._root);
    }
    this._sharedGeos = null;
    this._sharedMats = null;
  }

  _ensureSharedAssets() {
    if (this._sharedGeos || !this._root) return;
    this._sharedGeos = {
      barrier: new THREE.BoxGeometry(3.4, 1.05, 0.72),
      stripe: new THREE.BoxGeometry(3.44, 0.22, 0.76),
      beacon: new THREE.BoxGeometry(0.32, 0.26, 0.32),
      flare: new THREE.CylinderGeometry(0.14, 0.16, 0.24, 6),
    };
    this._sharedMats = {
      concrete: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.08 }),
      hazard: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55, roughness: 0.45 }),
      redBeacon: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      amberBeacon: new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
      flareMat: new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    };
  }

  spawnRoadblock(playerPos, playerVel) {
    if (this.roadblocks.length >= 2) return null;
    const plan = computeRoadblockPlan(playerPos, playerVel, this._seed++);
    const entry = {
      id: `rb-${this._seed}`,
      x: plan.x,
      z: plan.z,
      yaw: plan.yaw,
      gapWidth: plan.gapWidth,
      barWidth: plan.barWidth,
      ttl: 28,
      hitCooldown: 0,
      hasFlare: false,
      group: null,
      leftBeacon: null,
      rightBeacon: null,
    };

    if (this._root) {
      this._ensureSharedAssets();
      const g = new THREE.Group();
      g.position.set(plan.x, 0, plan.z);
      g.rotation.y = plan.yaw;

      const offset = plan.gapWidth * 0.5 + plan.barWidth * 0.5;
      const bLeft = new THREE.Mesh(this._sharedGeos.barrier, this._sharedMats.concrete);
      bLeft.position.set(-offset, 0.52, 0);
      const sLeft = new THREE.Mesh(this._sharedGeos.stripe, this._sharedMats.hazard);
      sLeft.position.set(-offset, 0.72, 0);
      const beaconL = new THREE.Mesh(this._sharedGeos.beacon, this._sharedMats.redBeacon);
      beaconL.position.set(-offset + 1.1, 1.2, 0);

      const bRight = new THREE.Mesh(this._sharedGeos.barrier, this._sharedMats.concrete);
      bRight.position.set(offset, 0.52, 0);
      const sRight = new THREE.Mesh(this._sharedGeos.stripe, this._sharedMats.hazard);
      sRight.position.set(offset, 0.72, 0);
      const beaconR = new THREE.Mesh(this._sharedGeos.beacon, this._sharedMats.amberBeacon);
      beaconR.position.set(offset - 1.1, 1.2, 0);

      g.add(bLeft, sLeft, beaconL, bRight, sRight, beaconR);
      this._root.add(g);
      entry.group = g;
      entry.leftBeacon = beaconL;
      entry.rightBeacon = beaconR;
    }

    this.roadblocks.push(entry);
    return entry;
  }

  spawnSpikeFlare(x, z, yaw = 0) {
    if (this.flares.length >= 4) return null;
    const flare = { x, z, yaw, ttl: 18, mesh: null };
    if (this._root) {
      this._ensureSharedAssets();
      const mesh = new THREE.Mesh(this._sharedGeos.flare, this._sharedMats.flareMat);
      mesh.position.set(x, 0.14, z);
      this._root.add(mesh);
      flare.mesh = mesh;
    }
    this.flares.push(flare);
    return flare;
  }

  checkBarricadeCollision(pos, radius = 1.4) {
    if (!pos) return null;
    for (let i = 0; i < this.roadblocks.length; i++) {
      const rb = this.roadblocks[i];
      if (rb.hitCooldown > 0) continue;
      const dx = (pos.x || 0) - rb.x;
      const dz = (pos.z || 0) - rb.z;
      const cos = Math.cos(-rb.yaw);
      const sin = Math.sin(-rb.yaw);
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;
      if (Math.abs(localZ) > 0.7 + radius) continue;
      const gapHalf = rb.gapWidth * 0.5;
      const outerHalf = gapHalf + rb.barWidth;
      if (Math.abs(localX) >= gapHalf - radius * 0.35 && Math.abs(localX) <= outerHalf + radius) {
        rb.hitCooldown = 0.85;
        return rb;
      }
    }
    return null;
  }

  update(dt, { wantedLevel = 0, playerPos = null, playerVel = null, spotlightLocked = false, inVehicle = false } = {}) {
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    this._beaconPhase += safeDt * 7.5;
    const response = wantedSystem.getTacticalResponse(wantedLevel);

    // Smooth chopper spotlight lock tension meter
    const targetLock = response.airSupport && spotlightLocked ? 1.0 : (response.airSupport ? 0.32 : 0);
    this.chopperLockIntensity += (targetLock - this.chopperLockIntensity) * Math.min(1, safeDt * 3.5);

    if (this._spawnCooldown > 0) this._spawnCooldown -= safeDt;
    if (response.roadblocks > 0 && inVehicle && playerPos && this._spawnCooldown <= 0 && this.roadblocks.length < Math.min(2, response.roadblocks)) {
      const rb = this.spawnRoadblock(playerPos, playerVel);
      if (rb && response.spikeStrips) {
        const fx = Math.sin(rb.yaw);
        const fz = Math.cos(rb.yaw);
        this.spawnSpikeFlare(rb.x - fx * 6.5, rb.z - fz * 6.5, rb.yaw);
        rb.hasFlare = true;
      }
      this._spawnCooldown = 14;
    }

    // Clear barricades promptly once heat drops below Heat 3
    const clearAll = response.level < 3;
    const flashOn = Math.sin(this._beaconPhase) > 0;
    for (let i = this.roadblocks.length - 1; i >= 0; i--) {
      const rb = this.roadblocks[i];
      rb.ttl -= safeDt;
      if (rb.hitCooldown > 0) rb.hitCooldown -= safeDt;
      const dist = playerPos ? Math.hypot((playerPos.x || 0) - rb.x, (playerPos.z || 0) - rb.z) : 0;
      if (rb.leftBeacon) rb.leftBeacon.visible = flashOn;
      if (rb.rightBeacon) rb.rightBeacon.visible = !flashOn;
      if (clearAll || rb.ttl <= 0 || dist > 115) {
        if (rb.group && this._root) this._root.remove(rb.group);
        this.roadblocks.splice(i, 1);
      }
    }

    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.ttl -= safeDt;
      if (f.mesh) {
        f.mesh.scale.setScalar(flashOn ? 1.25 : 0.85);
      }
      if (response.level < 4 || f.ttl <= 0) {
        if (f.mesh && this._root) this._root.remove(f.mesh);
        this.flares.splice(i, 1);
      }
    }

    return {
      tactic: response.tactic,
      roadblockCount: this.roadblocks.length,
      flareCount: this.flares.length,
      chopperLockIntensity: Number(this.chopperLockIntensity.toFixed(3)),
    };
  }

  dispose() {
    for (const rb of this.roadblocks) {
      if (rb.group && this._root) this._root.remove(rb.group);
    }
    for (const f of this.flares) {
      if (f.mesh && this._root) this._root.remove(f.mesh);
    }
    this.roadblocks = [];
    this.flares = [];
    if (this._sharedGeos) {
      for (const g of Object.values(this._sharedGeos)) g.dispose();
      this._sharedGeos = null;
    }
    if (this._sharedMats) {
      for (const m of Object.values(this._sharedMats)) m.dispose();
      this._sharedMats = null;
    }
    if (this._root && this.scene) {
      this.scene.remove(this._root);
      this._root = null;
    }
    this.chopperLockIntensity = 0;
  }
}
