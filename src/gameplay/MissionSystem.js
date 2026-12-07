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

export class MissionSystem {
  constructor() {
    this.missionContact = createMarker(0xffba8d);
    this.checkpointMarker = createMarker(0xb8a0ff);
    this.checkpointMarker.visible = false;
    this.definition = null;
    this.state = { active: false, index: 0, elapsed: 0, completed: 0 };
    this.objectives = [];
  }

  getContact() { return this.missionContact; }
  getCheckpointMarker() { return this.checkpointMarker; }
  getContactPosition() { return this.definition ? this.definition.contactPosition : null; }
  getDefinition() { return this.definition; }

  loadDefinition(definition) {
    this.definition = definition;
    this.objectives = (definition.objectives || []).map(o => ({
      id: o.id,
      type: o.type,
      targetId: o.targetId,
      position: v3v(...o.position),
      optional: !!o.optional,
    }));
  }

  start() {
    if (!this.definition) return;
    if (this.state.active) return;
    this.state.active = true; this.state.index = 0; this.state.elapsed = 0;
    this.missionContact.visible = false;
    this.checkpointMarker.visible = true;
    if (this.objectives.length) this.checkpointMarker.position.copy(this.objectives[0].position);
  }

  update(dt, pos) {
    if (!this.state.active) return null;
    this.state.elapsed += dt;
    const target = this.objectives[this.state.index].position;
    if (pos.distanceTo(target) < 5.2) {
      this.state.index++;
      if (this.state.index >= this.objectives.length) {
        this.state.active = false;
        this.checkpointMarker.visible = false;
        return { status: 'completed', reward: this.definition.rewards.cash };
      }
      this.checkpointMarker.position.copy(this.objectives[this.state.index].position);
    }
    if (this.state.elapsed > this.definition.timeLimitSeconds) {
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
  getTimeLeft() { return Math.max(0, this.definition.timeLimitSeconds - this.state.elapsed); }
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
