import * as THREE from 'three';
import { validateMissionDefinition } from '../persistence/ContentValidator.js';

const v3v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createMarker(color = 0xffb78e) {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.1, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  group.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.65, 6.5, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
  beam.position.y = 3.3;
  group.add(beam);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  core.position.y = 1.1;
  group.add(core);
  group.userData = { ring, beam, core, baseY: 0 };
  return group;
}

export function markerAnimate(marker, elapsed, offset = 0) {
  if (!marker.visible) return;
  marker.rotation.y = elapsed * 0.6 + offset;
  marker.userData.core.position.y = 1.1 + Math.sin(elapsed * 2.2 + offset) * 0.28;
  marker.userData.beam.material.opacity = 0.12 + (Math.sin(elapsed * 2.5 + offset) + 1) * 0.035;
}

const TYPE_REACH = 'reach';
const TYPE_FOLLOW = 'follow';
const TYPE_COLLECT = 'collect';
const TYPE_DELIVER = 'deliver';
const TYPE_PROTECT = 'protect';
const TYPE_RACE = 'race';
const TYPE_ESCAPE = 'escape';
const TYPE_SEARCH = 'search';
const TYPE_INTERACT = 'interact';
const TYPE_USE_VEHICLE = 'use-vehicle';
const TYPE_SURVIVE = 'survive';
const TYPE_TIMED_CHALLENGE = 'timed-challenge';
const TYPE_DESTROY_TARGET = 'destroy-target';
const TYPE_ASSASSINATE = 'assassinate';
const TYPE_PICKUP = 'pickup';

export function checkMissionPreconditions(definition, context = {}) {
  if (!definition) return { unlocked: false, reasons: ['Mission missing'] };
  const reasons = [];
  const completedMissions = context.completedMissions || [];
  const prereqs = definition.prerequisites || [];
  for (const p of prereqs) {
    if (!completedMissions.includes(p)) {
      reasons.push(`Complete ${p}`);
    }
  }

  const pc = definition.preconditions || {};
  if (Array.isArray(pc.storyFlags)) {
    const flags = context.storyFlags || {};
    for (const f of pc.storyFlags) {
      if (!flags[f]) reasons.push(`Requires story flag: ${f}`);
    }
  }
  if (pc.minReputation && typeof pc.minReputation === 'object') {
    const rep = context.reputation || {};
    for (const [factionId, minVal] of Object.entries(pc.minReputation)) {
      if ((rep[factionId] || 0) < minVal) {
        reasons.push(`Need ${minVal} reputation (${factionId})`);
      }
    }
  }
  if (pc.requiredDistrict && Array.isArray(context.unlockedDistricts)) {
    if (!context.unlockedDistricts.includes(pc.requiredDistrict)) {
      reasons.push(`District locked: ${pc.requiredDistrict}`);
    }
  }
  if (pc.ownedVehicle && context.ownedVehicles) {
    if (!context.ownedVehicles[pc.ownedVehicle]) {
      reasons.push(`Requires vehicle: ${pc.ownedVehicle}`);
    }
  }
  if (Array.isArray(pc.timeRange) && pc.timeRange.length === 2 && Number.isFinite(context.gameSeconds)) {
    const hour = (context.gameSeconds / 3600) % 24;
    const [startH, endH] = pc.timeRange;
    const inWindow = startH <= endH
      ? (hour >= startH && hour <= endH)
      : (hour >= startH || hour <= endH);
    if (!inWindow) {
      reasons.push(`Available ${startH}:00–${endH}:00`);
    }
  }

  return { unlocked: reasons.length === 0, reasons };
}

export class MissionSystem {
  constructor() {
    this.missionContact = createMarker(0xffba8d);
    this.missionContact.visible = false;
    this.checkpointMarker = createMarker(0xb8a0ff);
    this.checkpointMarker.visible = false;
    this.definition = null;
    this.state = {
      active: false,
      index: 0,
      elapsed: 0,
      objectiveElapsed: 0,
      completed: 0,
      lastFailReason: null,
      checkpointIndex: 0,
      checkpointElapsed: 0,
    };
    this.objectives = [];
    this.heldItem = null; // for collect/deliver
    this.protectedTarget = null; // for protect
    this.followTarget = null; // for follow
    this.raceStartTime = null; // for race
    this.protectedVehicles = new Set();
    this.protectedProps = new Set();
    this.lastFailedMissionId = null;
  }

  getContact() { return this.missionContact; }
  getCheckpointMarker() { return this.checkpointMarker; }
  getContactPosition() { return this.definition ? this.definition.contactPosition : null; }
  getDefinition() { return this.definition; }
  getObjectives() { return this.objectives; }
  getState() { return this.state; }
  isCarrying() { return this.heldItem !== null; }

  markVehicleCritical(vehicleObj, protect = true) {
    if (!vehicleObj) return;
    if (protect) {
      vehicleObj.missionCritical = true;
      if (vehicleObj.userData) vehicleObj.userData.missionCritical = true;
      this.protectedVehicles.add(vehicleObj);
    } else {
      vehicleObj.missionCritical = false;
      if (vehicleObj.userData) vehicleObj.userData.missionCritical = false;
      this.protectedVehicles.delete(vehicleObj);
    }
  }

  markPropCritical(propObj, protect = true) {
    if (!propObj) return;
    if (protect) {
      propObj.missionCritical = true;
      this.protectedProps.add(propObj);
    } else {
      propObj.missionCritical = false;
      this.protectedProps.delete(propObj);
    }
  }

  clearCriticalProtections() {
    for (const v of this.protectedVehicles) {
      if (v) {
        v.missionCritical = false;
        if (v.userData) v.userData.missionCritical = false;
      }
    }
    for (const p of this.protectedProps) {
      if (p) p.missionCritical = false;
    }
    this.protectedVehicles.clear();
    this.protectedProps.clear();
  }

  loadDefinition(definition) {
    const validated = validateMissionDefinition(definition);
    const def = validated.valid ? validated.sanitized : definition;
    this.definition = def;
    this.objectives = (def.objectives || []).map(o => ({
      id: o.id,
      type: o.type,
      targetId: o.targetId,
      label: o.label || '',
      position: v3v(...o.position),
      radius: o.radius || 5.2,
      duration: o.duration,
      requiredVehicleId: o.requiredVehicleId,
      targetVehicleId: o.targetVehicleId,
      targetHp: o.targetHp,
      maxTargetHp: o.targetHp,
      enemyCount: o.enemyCount || 0,
      optional: !!o.optional,
      bonusCash: o.bonusCash || 0,
      done: false,
    }));
    this.heldItem = null;
    this.protectedTarget = null;
    this.followTarget = null;
    this.raceStartTime = null;
    this.state.checkpointIndex = 0;
    this.state.checkpointElapsed = 0;
    this.state.objectiveElapsed = 0;
    this.state.lastFailReason = null;
    if (Array.isArray(def?.contactPosition) && def.contactPosition.length >= 3) {
      this.missionContact.position.set(
        Number(def.contactPosition[0]) || 0,
        Number(def.contactPosition[1]) || 0,
        Number(def.contactPosition[2]) || 0,
      );
      this.missionContact.visible = !this.state.active;
    }
  }

  start() {
    if (!this.definition) return;
    if (this.state.active) return;
    this.state.active = true;
    this.state.index = 0;
    this.state.elapsed = 0;
    this.state.objectiveElapsed = 0;
    this.state.checkpointIndex = 0;
    this.state.checkpointElapsed = 0;
    this.state.lastFailReason = null;
    this.missionContact.visible = false;
    this.checkpointMarker.visible = true;
    this._updateMarkerForCurrentObjective();
  }

  canRetryCheckpoint() {
    return Boolean(this.definition?.retry?.allow && this.definition?.retry?.checkpointRestart && this.state.checkpointIndex > 0);
  }

  retryFromCheckpoint() {
    if (!this.definition || this.definition.retry?.allow === false) return false;
    const resumeIdx = this.definition.retry?.checkpointRestart
      ? Math.max(0, Math.min(this.state.checkpointIndex, Math.max(0, this.objectives.length - 1)))
      : 0;

    for (let i = 0; i < this.objectives.length; i++) {
      this.objectives[i].done = i < resumeIdx;
    }
    this.state.active = true;
    this.state.index = resumeIdx;
    this.state.elapsed = resumeIdx > 0 ? this.state.checkpointElapsed : 0;
    this.state.objectiveElapsed = 0;
    this.state.lastFailReason = null;
    this.heldItem = null;
    this.missionContact.visible = false;
    this.checkpointMarker.visible = true;
    this._updateMarkerForCurrentObjective();
    return true;
  }

  _updateMarkerForCurrentObjective() {
    const obj = this.objectives[this.state.index];
    if (!obj) { this.checkpointMarker.visible = false; return; }
    this.checkpointMarker.position.copy(obj.position);
    this.checkpointMarker.visible = true;
  }

  setFollowTarget(target) { this.followTarget = target; }
  setProtectedTarget(target) { this.protectedTarget = target; }
  setRaceStart() { this.raceStartTime = this.state.elapsed; }

  pickUpItem() {
    if (this.heldItem) return false;
    const obj = this.objectives[this.state.index];
    if (obj && obj.type === TYPE_COLLECT && !obj.done) {
      this.heldItem = obj.targetId || obj.id;
      obj.done = true;
      return this._advanceIfAllDone() || true;
    }
    return false;
  }

  deliverItem() {
    if (!this.heldItem) return false;
    const obj = this.objectives[this.state.index];
    if (obj && obj.type === TYPE_DELIVER && !obj.done) {
      obj.done = true;
      this.heldItem = null;
      return this._advanceIfAllDone() || true;
    }
    return false;
  }

  triggerInteractObjective(pos) {
    if (!this.state.active || !pos) return false;
    const obj = this.objectives[this.state.index];
    if (!obj || obj.type !== TYPE_INTERACT || obj.done) return false;
    if (pos.distanceTo(obj.position) <= (obj.radius || 5.5)) {
      obj.done = true;
      return this._advanceIfAllDone() || true;
    }
    return false;
  }

  completeCurrentObjective() {
    if (!this.state.active) return null;
    const obj = this.objectives[this.state.index];
    if (!obj || obj.done) return null;
    obj.done = true;
    return this._advanceIfAllDone() || { status: 'advanced' };
  }

  reportTargetDamage(damage = 0) {
    if (!this.state.active) return null;
    const obj = this.objectives[this.state.index];
    if (!obj || (obj.type !== TYPE_DESTROY_TARGET && obj.type !== TYPE_ASSASSINATE) || obj.done) return null;
    const curHp = Number.isFinite(obj.targetHp) ? obj.targetHp : 200;
    const nextHp = Math.max(0, curHp - Math.max(0, Number(damage) || 0));
    obj.targetHp = nextHp;
    if (nextHp <= 0) {
      obj.done = true;
      return this._advanceIfAllDone() || { status: 'target-destroyed' };
    }
    return { status: 'damaged', hp: nextHp, maxHp: obj.maxTargetHp || curHp };
  }

  _advanceIfAllDone() {
    const obj = this.objectives[this.state.index];
    if (!obj) return null;
    if (obj.done) {
      this.state.index++;
      this.state.objectiveElapsed = 0;
      if (this.definition?.retry?.checkpointRestart) {
        this.state.checkpointIndex = this.state.index;
        this.state.checkpointElapsed = this.state.elapsed;
      }
      if (this.state.index >= this.objectives.length) {
        this.state.active = false;
        this.checkpointMarker.visible = false;
        const cash = this.definition?.rewards?.cash ?? this.definition?.reward ?? 0;
        return { status: 'completed', reward: cash };
      }
      this._updateMarkerForCurrentObjective();
    }
    return null;
  }

  update(dt, pos, focusEntOrCtx = null) {
    if (!this.state.active) return null;
    const safeDt = Math.max(0, dt || 0);
    this.state.elapsed += safeDt;
    this.state.objectiveElapsed += safeDt;

    const obj = this.objectives[this.state.index];
    if (!obj) return null;

    const ctx = focusEntOrCtx && focusEntOrCtx.position ? { focusEnt: focusEntOrCtx } : (focusEntOrCtx || {});
    const focusEnt = ctx.focusEnt || null;
    const radius = obj.radius || 5.2;

    if (pos && Array.isArray(this.definition?.failConditions) && this.definition.failConditions.includes('out-of-bounds')) {
      if (Math.abs(pos.x) > 245 || Math.abs(pos.z) > 135) {
        return this.fail('out-of-bounds');
      }
    }

    if (obj.type === TYPE_REACH || obj.type === TYPE_SEARCH) {
      if (pos && pos.distanceTo(obj.position) < radius) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_COLLECT) {
      if (pos && pos.distanceTo(obj.position) < radius) {
        this.heldItem = obj.targetId || obj.id;
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_DELIVER) {
      if (pos && pos.distanceTo(obj.position) < radius) {
        this.heldItem = null;
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_FOLLOW) {
      const target = focusEnt || this.followTarget;
      if (target && target.position && pos) {
        const d = pos.distanceTo(target.position);
        if (d > 48) {
          return this.fail('target-lost');
        }
        if (d < 8) {
          obj.done = true;
        }
      }
      if (obj.done) return this._advanceIfAllDone();
    } else if (obj.type === TYPE_PROTECT) {
      if (this.protectedTarget) {
        if (this.protectedTarget.dead) {
          return this.fail('target-lost');
        }
        if (pos && this.protectedTarget.position && pos.distanceTo(this.protectedTarget.position) > 25) {
          return this.fail('target-lost');
        }
      }
      if (obj.duration && this.state.objectiveElapsed >= obj.duration) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_RACE) {
      if (pos && pos.distanceTo(obj.position) < radius) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_ESCAPE) {
      const wantedCleared = ctx.wantedLevel === 0;
      const reachedZone = Boolean(pos && pos.distanceTo(obj.position) < Math.max(radius, 8.5));
      if ((wantedCleared && reachedZone) || (obj.duration && this.state.objectiveElapsed >= obj.duration)) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_USE_VEHICLE) {
      const inReq = Boolean(ctx.inVehicle || ctx.inBoat || ctx.inPlane);
      const idMatches = !obj.requiredVehicleId || ctx.vehicleId === obj.requiredVehicleId;
      if (inReq && idMatches && pos && pos.distanceTo(obj.position) < radius) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_SURVIVE) {
      const dur = obj.duration || 20;
      if (this.state.objectiveElapsed >= dur) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_PICKUP) {
      if (pos && pos.distanceTo(obj.position) < radius) {
        this.heldItem = obj.targetId || obj.id;
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_DESTROY_TARGET || obj.type === TYPE_ASSASSINATE) {
      if (ctx.targetPosition) {
        obj.position.copy(ctx.targetPosition);
        this.checkpointMarker.position.copy(ctx.targetPosition);
      }
      if (ctx.targetDestroyed || (Number.isFinite(obj.targetHp) && obj.targetHp <= 0)) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    } else if (obj.type === TYPE_TIMED_CHALLENGE) {
      const subLimit = obj.duration || 25;
      if (pos && pos.distanceTo(obj.position) < radius) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
      if (this.state.objectiveElapsed > subLimit) {
        if (obj.optional) {
          // Skip optional bonus challenge cleanly
          this.state.index++;
          this.state.objectiveElapsed = 0;
          if (this.state.index >= this.objectives.length) {
            this.state.active = false;
            this.checkpointMarker.visible = false;
            return { status: 'completed', reward: this.definition?.rewards?.cash ?? 0 };
          }
          this._updateMarkerForCurrentObjective();
          return null;
        }
        return this.fail('timer-expired');
      }
    }

    // --- Global time limit ---
    if (this.definition.timeLimitSeconds && this.state.elapsed > this.definition.timeLimitSeconds) {
      return this.fail('timer-expired');
    }

    return null;
  }

  hasCompletedAllRequiredObjectives() {
    if (!this.definition || !Array.isArray(this.objectives) || this.objectives.length === 0) {
      return false;
    }
    return this.objectives.every((o) => Boolean(o.optional || o.done));
  }

  finish() {
    if (!this.hasCompletedAllRequiredObjectives()) {
      return null;
    }
    this.state.active = false;
    this.state.completed++;
    this.checkpointMarker.visible = false;
    this.missionContact.visible = true;
    this.clearCriticalProtections();
    const timeLimit = this.definition.timeLimitSeconds || 0;
    const baseCash = this.definition.rewards?.cash ?? this.definition.reward ?? 0;
    const timeBonus = Math.max(0, Math.round((timeLimit - this.state.elapsed) * 7));
    const optionalBonus = this.objectives.reduce((sum, o) => sum + (o.optional && o.done ? (o.bonusCash || 250) : 0), 0);
    const reward = baseCash + timeBonus + optionalBonus;

    let rank = 'B';
    const ratio = timeLimit > 0 ? (this.state.elapsed / timeLimit) : 0.5;
    if (ratio <= 0.45 && optionalBonus >= 0) rank = 'S';
    else if (ratio <= 0.7) rank = 'A';
    else if (ratio > 0.9) rank = 'C';

    return {
      completed: this.state.completed,
      reward,
      baseCash,
      timeBonus,
      optionalBonus,
      elapsed: this.state.elapsed,
      rank,
    };
  }

  fail(reason = 'timer-expired') {
    this.state.active = false;
    this.state.lastFailReason = reason;
    this.lastFailedMissionId = this.definition?.id || null;
    this.checkpointMarker.visible = false;
    this.missionContact.visible = true;
    this.clearCriticalProtections();
    return { status: 'failed', reason };
  }

  isActive() { return this.state.active; }
  isCompleted() { return this.state.completed > 0; }
  getProgress() { return this.objectives.length ? this.state.index / this.objectives.length : 0; }
  getTimeLeft() { return Math.max(0, (this.definition?.timeLimitSeconds || 0) - this.state.elapsed); }
  getCurrentObjective() { return this.objectives[this.state.index]; }
}

export class WantedSystem {
  constructor() {
    this.level = 0;
    this.active = false;
  }

  set(level) {
    this.level = Math.max(0, Math.min(5, level));
    return this.level;
  }

  get() { return this.level; }

  setActive(active) { this.active = active; }
  isActive() { return this.active; }
}
