import * as THREE from 'three';

const v3v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createMarker(color = 0xffb78e) {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .92, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.1, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .12; group.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.28, .65, 6.5, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .16, side: THREE.DoubleSide })); beam.position.y = 3.3; group.add(beam);
  const core = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9 })); core.position.y = 1.1; group.add(core);
  group.userData = { ring, beam, core, baseY: 0 };
  return group;
}

export function markerAnimate(marker, elapsed, offset = 0) {
  if (!marker.visible) return;
  marker.rotation.y = elapsed * .6 + offset;
  marker.userData.core.position.y = 1.1 + Math.sin(elapsed * 2.2 + offset) * .28;
  marker.userData.beam.material.opacity = .12 + (Math.sin(elapsed * 2.5 + offset) + 1) * .035;
}

const TYPE_REACH = 'reach';
const TYPE_FOLLOW = 'follow';
const TYPE_COLLECT = 'collect';
const TYPE_DELIVER = 'deliver';
const TYPE_PROTECT = 'protect';
const TYPE_RACE = 'race';
const TYPE_ESCAPE = 'escape';
const TYPE_SEARCH = 'search';

export class MissionSystem {
  constructor() {
    this.missionContact = createMarker(0xffba8d);
    this.checkpointMarker = createMarker(0xb8a0ff);
    this.checkpointMarker.visible = false;
    this.definition = null;
    this.state = { active: false, index: 0, elapsed: 0, completed: 0 };
    this.objectives = [];
    this.heldItem = null; // for collect/deliver
    this.protectedTarget = null; // for protect
    this.followTarget = null; // for follow
    this.raceStartTime = null; // for race
  }

  getContact() { return this.missionContact; }
  getCheckpointMarker() { return this.checkpointMarker; }
  getContactPosition() { return this.definition ? this.definition.contactPosition : null; }
  getDefinition() { return this.definition; }
  getObjectives() { return this.objectives; }
  getState() { return this.state; }
  isCarrying() { return this.heldItem !== null; }

  loadDefinition(definition) {
    this.definition = definition;
    this.objectives = (definition.objectives || []).map(o => ({
      id: o.id,
      type: o.type,
      targetId: o.targetId,
      position: v3v(...o.position),
      optional: !!o.optional,
      done: false,
    }));
    this.heldItem = null;
    this.protectedTarget = null;
    this.followTarget = null;
    this.raceStartTime = null;
  }

  start() {
    if (!this.definition) return;
    if (this.state.active) return;
    this.state.active = true; this.state.index = 0; this.state.elapsed = 0;
    this.missionContact.visible = false;
    this.checkpointMarker.visible = true;
    this._updateMarkerForCurrentObjective();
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
      this.heldItem = obj.id;
      obj.done = true;
      this._advanceIfAllDone();
      return true;
    }
    return false;
  }

  deliverItem() {
    if (!this.heldItem) return false;
    const obj = this.objectives[this.state.index];
    if (obj && obj.type === TYPE_DELIVER && !obj.done && this.heldItem === obj.id) {
      obj.done = true;
      this.heldItem = null;
      this._advanceIfAllDone();
      return true;
    }
    return false;
  }

  _advanceIfAllDone() {
    // Check if all current-objective requirements met, then advance
    const obj = this.objectives[this.state.index];
    if (!obj) return;
    if (obj.done) {
      this.state.index++;
      if (this.state.index >= this.objectives.length) {
        this.state.active = false;
        this.checkpointMarker.visible = false;
        return { status: 'completed', reward: this.definition.rewards.cash };
      }
      this._updateMarkerForCurrentObjective();
    }
    return null;
  }

  update(dt, pos, focusEnt) {
    if (!this.state.active) return null;
    this.state.elapsed += dt;
    const obj = this.objectives[this.state.index];
    if (!obj) return null;

    // --- Objective-type specific logic ---
    if (obj.type === TYPE_REACH || obj.type === TYPE_SEARCH) {
      if (pos.distanceTo(obj.position) < 5.2) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    }

    if (obj.type === TYPE_FOLLOW) {
      if (focusEnt) {
        const d = pos.distanceTo(focusEnt.position);
        if (d < 8) obj.done = true;
      }
      if (obj.done) return this._advanceIfAllDone();
    }

    if (obj.type === TYPE_PROTECT) {
      // Protect target: if target is too far from player or takes damage, fail
      if (this.protectedTarget) {
        const d = pos.distanceTo(this.protectedTarget.position);
        if (d > 25) {
          this.state.active = false;
          this.checkpointMarker.visible = false;
          return { status: 'failed' };
        }
      }
      // Protect for duration
      if (obj.duration && this.state.elapsed >= obj.duration) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    }

    if (obj.type === TYPE_RACE) {
      const target = obj.position;
      if (pos.distanceTo(target) < 5.2) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    }

    if (obj.type === TYPE_ESCAPE) {
      if (obj.duration && this.state.elapsed >= obj.duration) {
        obj.done = true;
        return this._advanceIfAllDone();
      }
    }

    // --- Global time limit ---
    if (this.definition.timeLimitSeconds && this.state.elapsed > this.definition.timeLimitSeconds) {
      this.state.active = false;
      this.checkpointMarker.visible = false;
      return { status: 'failed' };
    }

    return null;
  }

  finish() {
    this.state.active = false;
    this.state.completed++;
    this.checkpointMarker.visible = false;
    this.missionContact.visible = true;
    const reward = this.definition.rewards.cash + Math.max(0, Math.round((this.definition.timeLimitSeconds - this.state.elapsed) * 7));
    return { completed: this.state.completed, reward, elapsed: this.state.elapsed };
  }

  fail() {
    this.state.active = false;
    this.checkpointMarker.visible = false;
    this.missionContact.visible = true;
  }

  isActive() { return this.state.active; }
  isCompleted() { return this.state.completed > 0; }
  getProgress() { return this.objectives.length ? this.state.index / this.objectives.length : 0; }
  getTimeLeft() { return Math.max(0, (this.definition.timeLimitSeconds || 0) - this.state.elapsed); }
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
