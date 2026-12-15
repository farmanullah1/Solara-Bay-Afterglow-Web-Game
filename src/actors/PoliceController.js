import * as THREE from 'three';
import { clamp } from '../engine/Time.js';
import { AI_STATES, canPerceiveTarget } from './AgentPerception.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const lerpAngle = (a, b, t) => {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

export function computePerformanceResponseTier(perfContext = {}, heatLevel = 0) {
  const preset = perfContext.qualityPreset || 'auto';
  const avgFps = Number.isFinite(perfContext.avgFps) ? perfContext.avgFps : 60;
  const p95Ms = Number.isFinite(perfContext.p95Ms) ? perfContext.p95Ms : 16;
  const isSoftware = Boolean(perfContext.isSoftwareGl);

  let tier = 'full';
  if (preset === 'low' || isSoftware || (avgFps > 0 && avgFps < 36) || p95Ms > 28) {
    tier = 'throttled';
  } else if (preset === 'medium' || (avgFps > 0 && avgFps < 48) || p95Ms > 21) {
    tier = 'balanced';
  }

  const baseDesired = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 6 }[clamp(heatLevel, 0, 5)] || 0;
  if (tier === 'throttled') {
    return {
      tier,
      maxUnits: Math.min(2, baseDesired),
      maxRoadblocks: 0,
      backupCooldown: 14,
    };
  }
  if (tier === 'balanced') {
    return {
      tier,
      maxUnits: Math.min(3, baseDesired),
      maxRoadblocks: heatLevel >= 4 ? 1 : 0,
      backupCooldown: 10,
    };
  }
  return {
    tier,
    maxUnits: baseDesired,
    maxRoadblocks: heatLevel >= 4 ? 2 : 0,
    backupCooldown: 7.5,
  };
}

export class PoliceUnit {
  constructor(mesh, gameApp, index = 0) {
    this.index = index;
    this.id = `police.${index}`;
    this.mesh = mesh;
    this.app = gameApp;
    this.mesh.visible = false;
    this.state = 'idle'; // idle | patrol | investigate | pursue | intercept | search | roadblock | arrest | cooldown
    this.aiState = AI_STATES.IDLE;
    this.velocity = 0;
    this.lastSiren = 0;
    this.targetPos = null;
    this.lastKnownPos = null;
    this.searchTimer = 0;
    this.searchOrbitAngle = index * 1.9;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.investigateTimer = 0;
    this.cooldownTimer = 0;
    this.pursuitAggression = 1.0;
    this.viewRange = 46;
    this.fovDeg = 115;
    this.hasLOS = false;
    this.lastPerceptionDist = Infinity;
    this.suppression = 0;
    this.suppressionTimer = 0;
    this.stagger = 0;
    this.staggerTimer = 0;
    this.attackTelegraphTimer = 0;
    this.attackCooldown = 0;
    this.telegraphActive = false;
    this.patrolLaneCoord = [-60, -30, 0, 30, 60][index % 5];
    this.patrolDir = index % 2 === 0 ? 1 : -1;
    this._targetPosVec = new THREE.Vector3();
    this._lastKnownPosVec = new THREE.Vector3();
    this._safeDir = new THREE.Vector3();
    this._toTarget = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._next = new THREE.Vector3();
    this._aim = new THREE.Vector3();
    this._sweep = new THREE.Vector3();
    this._wp = new THREE.Vector3();
  }

  spawnNear(pos, dir, role = 'pursue') {
    const safeDir = dir && dir.lengthSq() > 0.001
      ? this._safeDir.copy(dir).normalize()
      : this._safeDir.set(0, 0, 1);
    const sideOffset = (this.index % 3 - 1) * 8;
    const distBack = role === 'roadblock' ? 46 : (36 + (this.index % 3) * 6);
    const sx = clamp(pos.x - safeDir.x * distBack - safeDir.z * sideOffset, -112, 112);
    const sz = clamp(pos.z - safeDir.z * distBack + safeDir.x * sideOffset, -112, 112);
    this.mesh.position.set(sx, 0, sz);
    this.mesh.rotation.y = Math.atan2(pos.x - sx, pos.z - sz);
    this.mesh.visible = true;
    this.state = role;
    this.aiState = role === 'roadblock' ? AI_STATES.PATROL : AI_STATES.CHASE;
    this.velocity = role === 'roadblock' ? 0 : 6;
    this._targetPosVec.copy(pos);
    this.targetPos = this._targetPosVec;
    this._lastKnownPosVec.copy(pos);
    this.lastKnownPos = this._lastKnownPosVec;
    this.searchTimer = 0;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.investigateTimer = 0;
    this.cooldownTimer = 0;
    this.pursuitAggression = 1.0;
    this.hasLOS = false;
    this.suppression = 0;
    this.suppressionTimer = 0;
    this.stagger = 0;
    this.staggerTimer = 0;
    this.attackTelegraphTimer = 0;
    this.attackCooldown = 0;
    this.telegraphActive = false;
    this.mesh.userData.health = 100;
  }

  evaluatePerception(playerPos, worldBuilder = null) {
    if (!playerPos || this.state === 'idle') {
      this.hasLOS = false;
      this.lastPerceptionDist = Infinity;
      return { visible: false, distance: Infinity, hasLOS: false };
    }
    const res = canPerceiveTarget({
      observerPos: this.mesh.position,
      observerYaw: this.mesh.rotation.y,
      targetPos: playerPos,
      viewRange: this.viewRange,
      fovDeg: this.fovDeg,
      proximityRadius: 6.5,
      worldBuilder,
    });
    this.hasLOS = res.visible;
    this.lastPerceptionDist = res.distance;
    if (res.visible) {
      this._lastKnownPosVec.copy(playerPos);
      this.lastKnownPos = this._lastKnownPosVec;
    }
    return res;
  }

  _driveToward(dt, destPos, maxSpeed, turnRate = 1.6, worldBuilder = null) {
    const toTarget = this._toTarget.set(destPos.x - this.mesh.position.x, 0, destPos.z - this.mesh.position.z);
    const distance = toTarget.length();
    if (distance > 1.0) {
      const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
      this.mesh.rotation.y = lerpAngle(this.mesh.rotation.y, desiredYaw, clamp(dt * turnRate, 0, 1));
      this.velocity = Math.min(this.velocity + dt * 7.5, maxSpeed);
      const forward = this._fwd.set(Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y));
      const next = this._next.copy(this.mesh.position).addScaledVector(forward, this.velocity * dt);
      if (worldBuilder && worldBuilder.collidesWithBuildings(next, 1.35)) {
        // Steer around corner obstacle rather than sticking
        this.mesh.rotation.y += (this.index % 2 === 0 ? 1 : -1) * 1.9 * dt;
        this.velocity *= 0.65;
      } else {
        next.x = clamp(next.x, -116, 116);
        next.z = clamp(next.z, -116, 116);
        this.mesh.position.copy(next);
      }
    } else {
      this.velocity = Math.max(0, this.velocity - dt * 10);
    }
    return distance;
  }

  pursue(dt, targetPos, heatLevel, worldBuilder = null, targetVel = null) {
    this.aiState = AI_STATES.CHASE;
    const aggMulti = this.app && this.app.difficulty ? this.app.difficulty.policeAggressionMultiplier : 1.0;
    const speedMulti = this.app && this.app.difficulty ? this.app.difficulty.policeSpeedMultiplier : 1.0;
    const sup = clamp(this.suppression || 0, 0, 1);
    const suppressionSpeedScale = 1 - sup * 0.42;
    const suppressionTurnScale = 1 - sup * 0.35;
    const maxSpeed = (14 + heatLevel * 3.1) * speedMulti * suppressionSpeedScale;

    const aimPos = this._aim.copy(targetPos);
    if (this.state === 'intercept' && targetVel) {
      aimPos.addScaledVector(targetVel, 0.75);
    }
    this._targetPosVec.copy(aimPos);
    this.targetPos = this._targetPosVec;
    return this._driveToward(dt, aimPos, maxSpeed, 1.65 * this.pursuitAggression * aggMulti * suppressionTurnScale, worldBuilder);
  }

  investigate(dt, worldBuilder = null) {
    this.aiState = AI_STATES.INVESTIGATE;
    this.investigateTimer += dt;
    if (!this.targetPos) return 999;
    return this._driveToward(dt, this.targetPos, 11, 1.3, worldBuilder);
  }

  search(dt, worldBuilder = null) {
    this.aiState = AI_STATES.INVESTIGATE;
    this.searchTimer += dt;
    const center = this.lastKnownPos || this.targetPos;
    if (!center) return;
    // Sweep circular search pattern around last-known position instead of cheating toward real player pos
    this.searchOrbitAngle += dt * 0.48;
    const radius = 16 + (this.index % 3) * 8;
    const sweepPoint = this._sweep.set(
      clamp(center.x + Math.cos(this.searchOrbitAngle) * radius, -114, 114),
      0,
      clamp(center.z + Math.sin(this.searchOrbitAngle) * radius, -114, 114),
    );
    this._targetPosVec.copy(sweepPoint);
    this.targetPos = this._targetPosVec;
    this._driveToward(dt, sweepPoint, 11.5, 1.4, worldBuilder);
  }

  patrol(dt, worldBuilder = null) {
    this.aiState = AI_STATES.PATROL;
    const nextZ = this.mesh.position.z + this.patrolDir * 8.5 * dt;
    if (Math.abs(nextZ) > 102) this.patrolDir *= -1;
    const wp = this._wp.set(this.patrolLaneCoord, 0, clamp(nextZ, -104, 104));
    this._targetPosVec.copy(wp);
    this.targetPos = this._targetPosVec;
    this._driveToward(dt, wp, 8.5, 1.2, worldBuilder);
  }

  roadblock(dt) {
    this.aiState = AI_STATES.PATROL;
    this.roadblockTimer += dt;
    this.velocity = 0;
  }

  cooldown(dt, worldBuilder = null) {
    this.aiState = AI_STATES.PATROL;
    this.cooldownTimer += dt;
    this.patrol(dt, worldBuilder);
  }

  updateSiren(dt) {
    this.lastSiren += dt;
    if (this.lastSiren > 0.20) {
      this.lastSiren = 0;
      const [red, blue] = this.mesh.userData.siren || [];
      if (red && blue) {
        const activeLights = this.state !== 'idle' && this.state !== 'patrol' && this.state !== 'cooldown';
        if (!activeLights) {
          red.visible = false;
          blue.visible = false;
        } else {
          red.visible = Math.floor(Date.now() * 0.008) % 2 === 0;
          blue.visible = !red.visible;
        }
      }
    }
  }

  deactivate() {
    this.state = 'idle';
    this.aiState = AI_STATES.IDLE;
    this.mesh.visible = false;
    this.velocity = 0;
    this.targetPos = null;
    this.lastKnownPos = null;
    this.searchTimer = 0;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.investigateTimer = 0;
    this.cooldownTimer = 0;
    this.hasLOS = false;
    this.lastPerceptionDist = Infinity;
    this.pursuitAggression = 1.0;
    this.suppression = 0;
    this.suppressionTimer = 0;
    this.stagger = 0;
    this.staggerTimer = 0;
    this.attackTelegraphTimer = 0;
    this.attackCooldown = 0;
    this.telegraphActive = false;
    this.mesh.userData.health = 100;
    const [red, blue] = this.mesh.userData.siren || [];
    if (red) red.visible = false;
    if (blue) blue.visible = false;
  }
}

export class PoliceController {
  constructor(gameApp) {
    this.app = gameApp;
    this.units = [];
    this.maxUnitsByHeat = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 6 };
    this.roadblockUnits = 0;
    this.backupTimer = 0;
    this.lastTierInfo = computePerformanceResponseTier({}, 0);
    this._safeDir = new THREE.Vector3();
    this._negDir = new THREE.Vector3();
    this._aheadPos = new THREE.Vector3();
    this._spawnDir = new THREE.Vector3();
    this._roadDir = new THREE.Vector3();
  }

  addUnit(mesh) {
    this.units.push(new PoliceUnit(mesh, this.app, this.units.length));
  }

  getUnitCountForHeat(heatLevel, perfContext = {}) {
    return computePerformanceResponseTier(perfContext, heatLevel).maxUnits;
  }

  hasAnyLineOfSight(playerPos) {
    if (!playerPos) return false;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].state !== 'idle' && this.units[i].hasLOS) return true;
    }
    return false;
  }

  spawnUnits(count, pos, dir) {
    let spawned = 0;
    for (let i = 0; i < this.units.length; i++) {
      const unit = this.units[i];
      if ((unit.state === 'idle' || unit.state === 'patrol' || unit.state === 'cooldown') && spawned < count) {
        const role = spawned === 1 && count >= 2 ? 'intercept' : 'pursue';
        unit.spawnNear(pos, dir, role);
        spawned++;
      }
    }
    return spawned;
  }

  spawnRoadblock(pos, dir) {
    const safeDir = dir && dir.lengthSq() > 0.001
      ? this._safeDir.copy(dir).normalize()
      : this._safeDir.set(0, 0, 1);
    const aheadPos = this._aheadPos.copy(pos).addScaledVector(safeDir, 52);
    aheadPos.x = clamp(aheadPos.x, -108, 108);
    aheadPos.z = clamp(aheadPos.z, -108, 108);
    const negDir = this._negDir.copy(safeDir).negate();
    for (const unit of this.units) {
      if (unit.state === 'idle' || unit.state === 'cooldown') {
        unit.spawnNear(aheadPos, negDir, 'roadblock');
        unit.mesh.position.copy(aheadPos);
        unit.mesh.rotation.y = Math.atan2(pos.x - aheadPos.x, pos.z - aheadPos.z) + Math.PI * 0.5;
        this.roadblockUnits++;
        return true;
      }
    }
    return false;
  }

  /**
   * Dispatches nearby idle/patrol units to investigate gunfire/noise without immediate wanted spike.
   */
  investigateLocation(pos) {
    if (!pos) return false;
    for (const unit of this.units) {
      if (unit.state === 'idle' || unit.state === 'patrol') {
        if (unit.state === 'idle') {
          this._spawnDir.set(-1, 0, 1);
          unit.spawnNear(pos, this._spawnDir, 'investigate');
        } else {
          unit.state = 'investigate';
          unit.aiState = AI_STATES.INVESTIGATE;
          unit._targetPosVec.copy(pos);
          unit.targetPos = unit._targetPosVec;
          unit.investigateTimer = 0;
        }
        return true;
      }
    }
    return false;
  }

  update(dt, lastKnownOrTargetPos, heatLevel, playerInVehicle, playerSpeed, actualPlayerPos, worldBuilder = null, perfContext = {}, playerVel = null) {
    const tierInfo = computePerformanceResponseTier(perfContext, heatLevel);
    this.lastTierInfo = tierInfo;

    const realPos = actualPlayerPos || lastKnownOrTargetPos;
    const searchPos = lastKnownOrTargetPos || realPos;

    // Sync active roadblock count in case units transitioned or deactivated
    let rbCount = 0;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].state === 'roadblock') rbCount++;
    }
    this.roadblockUnits = rbCount;

    if (heatLevel === 0) {
      let cooldownRemaining = 0;
      for (const unit of this.units) {
        if (unit.state === 'patrol') {
          unit.patrol(dt, worldBuilder);
          unit.evaluatePerception(realPos, worldBuilder);
          unit.updateSiren(dt);
          continue;
        }
        if (unit.state === 'investigate') {
          unit.evaluatePerception(realPos, worldBuilder);
          unit.investigate(dt, worldBuilder);
          if (unit.investigateTimer > 8) unit.deactivate();
          unit.updateSiren(dt);
          continue;
        }
        if (unit.state === 'cooldown') {
          cooldownRemaining++;
          unit.cooldown(dt, worldBuilder);
          if (unit.cooldownTimer > 5.0) unit.deactivate();
          unit.updateSiren(dt);
          continue;
        }
        if (unit.state !== 'idle') {
          unit.state = 'cooldown';
          unit.cooldownTimer = 0;
        }
      }
      if (cooldownRemaining === 0) this.roadblockUnits = 0;
      return { pursuitDistance: null, arrest: false, roadblocks: 0, anyLOS: false, performanceTier: tierInfo.tier };
    }

    let activeCount = 0;
    for (const unit of this.units) {
      if (unit.state !== 'idle' && unit.state !== 'cooldown') activeCount++;
    }

    // Performance-aware backup spawning
    if (activeCount < tierInfo.maxUnits && searchPos) {
      this.backupTimer += dt;
      if (activeCount === 0 || this.backupTimer >= tierInfo.backupCooldown) {
        this.backupTimer = 0;
        this._spawnDir.set(-1, 0, 1).normalize();
        this.spawnUnits(tierInfo.maxUnits - activeCount, searchPos, this._spawnDir);
      }
    } else {
      this.backupTimer = 0;
    }

    // Performance-aware roadblocks at Heat 4+
    if (heatLevel >= 4 && this.roadblockUnits < tierInfo.maxRoadblocks && searchPos) {
      const roadDir = playerVel && playerVel.lengthSq() > 0.5
        ? this._roadDir.copy(playerVel).normalize()
        : this._roadDir.set(0, 0, 1);
      if (activeCount < this.units.length) {
        this.spawnRoadblock(searchPos, roadDir);
      }
    }

    let closestDistance = null;
    let arrest = false;
    let anyLOS = false;

    for (const unit of this.units) {
      if (unit.state === 'idle') continue;

      if (unit.suppressionTimer > 0) {
        unit.suppressionTimer = Math.max(0, unit.suppressionTimer - dt);
      } else if (unit.suppression > 0) {
        unit.suppression = Math.max(0, unit.suppression - dt * 0.38);
      }
      if (unit.staggerTimer > 0) {
        unit.staggerTimer = Math.max(0, unit.staggerTimer - dt);
      } else if (unit.stagger > 0) {
        unit.stagger = Math.max(0, unit.stagger - dt * 22);
      }
      if (unit.attackCooldown > 0) {
        unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
      }

      const perc = unit.evaluatePerception(realPos, worldBuilder);
      if (perc.visible) anyLOS = true;

      if (unit.state === 'search' && perc.visible) {
        unit.state = 'pursue';
      } else if ((unit.state === 'pursue' || unit.state === 'intercept') && !perc.visible && unit.lastKnownPos) {
        // After losing visual contact, follow last-known position -> switch into search sweep
        const distLkp = unit.mesh.position.distanceTo(unit.lastKnownPos);
        if (distLkp < 7.5 || perc.distance > unit.viewRange * 1.15) {
          unit.state = 'search';
          unit.searchTimer = 0;
        }
      }

      if (unit.state === 'pursue' || unit.state === 'intercept') {
        const dest = perc.visible && realPos ? realPos : (unit.lastKnownPos || searchPos);
        const dist = unit.pursue(dt, dest, heatLevel, worldBuilder, playerVel);
        if (dist !== null && (closestDistance === null || dist < closestDistance)) {
          closestDistance = dist;
        }
        const realDist = realPos ? unit.mesh.position.distanceTo(realPos) : dist;
        if (realDist < 4.8 && perc.visible && (playerSpeed < 4.5 || !playerInVehicle)) {
          unit.arrestTimer += dt;
          if (unit.arrestTimer > 2.2) {
            arrest = true;
            unit.state = 'arrest';
          }
        } else {
          unit.arrestTimer = 0;
        }
      } else if (unit.state === 'search') {
        unit.search(dt, worldBuilder);
        const dist = realPos ? realPos.distanceTo(unit.mesh.position) : 999;
        if (closestDistance === null || dist < closestDistance) closestDistance = dist;
      } else if (unit.state === 'investigate') {
        unit.investigate(dt, worldBuilder);
        if (perc.visible) unit.state = 'pursue';
      } else if (unit.state === 'roadblock') {
        unit.roadblock(dt);
        if (perc.visible && perc.distance < 18 && playerSpeed > 8) {
          // Join pursuit if suspect blows past roadblock
          unit.state = 'pursue';
        }
        const dist = realPos ? realPos.distanceTo(unit.mesh.position) : 999;
        if (closestDistance === null || dist < closestDistance) closestDistance = dist;
      } else if (unit.state === 'cooldown') {
        unit.cooldown(dt, worldBuilder);
        if (unit.cooldownTimer > 4.0) unit.deactivate();
      }

      unit.updateSiren(dt);
    }

    return {
      pursuitDistance: closestDistance,
      arrest,
      roadblocks: this.roadblockUnits,
      anyLOS,
      performanceTier: tierInfo.tier,
    };
  }

  setSearch(pos, radius) {
    for (const unit of this.units) {
      if (unit.state !== 'idle' && unit.state !== 'roadblock') {
        unit.state = 'search';
        unit.aiState = AI_STATES.INVESTIGATE;
        if (pos) {
          unit._lastKnownPosVec.copy(pos);
          unit.lastKnownPos = unit._lastKnownPosVec;
          unit._targetPosVec.copy(pos);
          unit.targetPos = unit._targetPosVec;
        } else {
          unit.targetPos = null;
        }
        unit.searchTimer = 0;
      }
    }
  }

  deactivateAll() {
    for (const unit of this.units) unit.deactivate();
    this.roadblockUnits = 0;
    this.backupTimer = 0;
  }

  getUnits() { return this.units; }

  getDebugUnits() {
    return this.units.map((u) => ({
      id: u.id,
      state: u.state,
      aiState: u.aiState,
      position: u.mesh.position.clone(),
      yaw: u.mesh.rotation.y,
      fovDeg: u.fovDeg,
      viewRange: u.viewRange,
      hasLOS: u.hasLOS,
      suppression: Number((u.suppression || 0).toFixed(2)),
      targetPos: u.targetPos ? u.targetPos.clone() : null,
      lastKnownPos: u.lastKnownPos ? u.lastKnownPos.clone() : null,
    }));
  }
}
