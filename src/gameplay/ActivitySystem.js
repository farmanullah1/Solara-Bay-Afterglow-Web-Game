import * as THREE from 'three';
import { SIDE_ACTIVITIES } from '../data/activities/activity-catalog.js';
import { validateActivityDefinition } from '../persistence/ContentValidator.js';
import { createMarker, markerAnimate } from './MissionSystem.js';
import { audio } from '../audio/AudioSystem.js';

export class ActivitySystem {
  constructor(scene = null, definitions = SIDE_ACTIVITIES) {
    this.scene = scene;
    this.catalog = [];
    for (const raw of definitions) {
      const res = validateActivityDefinition(raw);
      if (res.valid && res.sanitized) {
        this.catalog.push(res.sanitized);
      }
    }

    this.active = null; // { def, index, elapsed, timeLeft }
    this.lastFailedId = null;
    this.lastCompleted = null;
    this.records = {}; // { [id]: { completions, bestTime, bestRank, lastPlayedAt } }

    this.checkpointMarker = scene ? createMarker(0x5eead4) : null;
    if (this.checkpointMarker) {
      this.checkpointMarker.visible = false;
      this.scene.add(this.checkpointMarker);
    }

    this.startMarkers = new Map();
    if (this.scene) {
      const geo = new THREE.CylinderGeometry(1.4, 1.4, 0.25, 20);
      for (const act of this.catalog) {
        if (act.type === 'regatta' || act.type === 'sky-rings') continue;
        const mat = new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.7 });
        const m = new THREE.Mesh(geo, mat);
        m.position.set(act.startPos[0], 0.14, act.startPos[2]);
        this.scene.add(m);
        this.startMarkers.set(act.id, m);
      }
    }
  }

  getCatalog() {
    return this.catalog;
  }

  getActivity(id) {
    return this.catalog.find((a) => a.id === id) || null;
  }

  getRecord(id) {
    return this.records[id] || { completions: 0, bestTime: null, bestRank: null, lastPlayedAt: null };
  }

  isActive() {
    return Boolean(this.active);
  }

  getNearbyTrigger(pos, { inBoat = false, inPlane = false } = {}) {
    if (!pos || this.active) return null;
    for (const act of this.catalog) {
      if (act.type === 'regatta' && !inBoat) continue;
      if (act.type === 'sky-rings' && !inPlane) continue;
      const d = Math.hypot(pos.x - act.startPos[0], pos.z - act.startPos[2]);
      if (d <= (act.triggerRadius || 6.5)) return act;
    }
    return null;
  }

  getBriefing(id) {
    const def = this.getActivity(id);
    if (!def) return null;
    return {
      ...def,
      record: this.getRecord(id),
    };
  }

  start(id) {
    const def = this.getActivity(id);
    if (!def) return false;
    this.active = {
      def,
      index: 0,
      elapsed: 0,
      timeLeft: def.timeLimitSeconds,
    };
    this.lastFailedId = null;
    if (this.checkpointMarker && def.checkpoints.length > 0) {
      const cp = def.checkpoints[0];
      this.checkpointMarker.position.set(cp[0], cp[1] || 0, cp[2]);
      this.checkpointMarker.visible = true;
    }
    for (const m of this.startMarkers.values()) m.visible = false;
    audio.playBeep(680, 'triangle', 0.12);
    return true;
  }

  retryLast() {
    if (!this.lastFailedId) return false;
    return this.start(this.lastFailedId);
  }

  fail(reason = 'time-expired') {
    if (!this.active) return null;
    const failedId = this.active.def.id;
    const title = this.active.def.title;
    this.lastFailedId = failedId;
    this.active = null;
    if (this.checkpointMarker) this.checkpointMarker.visible = false;
    for (const m of this.startMarkers.values()) m.visible = true;
    audio.playBeep(190, 'sawtooth', 0.22);
    return { status: 'failed', id: failedId, title, reason };
  }

  abort() {
    return this.fail('aborted');
  }

  _computeRank(def, elapsed) {
    if (elapsed <= def.parTimeSeconds) return 'S';
    if (elapsed <= def.parTimeSeconds * 1.25) return 'A';
    if (elapsed <= def.timeLimitSeconds * 0.85) return 'B';
    return 'C';
  }

  update(dt, totalTime, pos, { economy = null, rewardMultiplier = 1.0 } = {}) {
    if (this.checkpointMarker && this.checkpointMarker.visible) {
      markerAnimate(this.checkpointMarker, totalTime || 0, 0.8);
    }
    if (!this.active || !pos) return null;

    const safeDt = Math.max(0, dt || 0);
    this.active.elapsed += safeDt;
    this.active.timeLeft = Math.max(0, this.active.def.timeLimitSeconds - this.active.elapsed);

    if (this.active.timeLeft <= 0) {
      return this.fail('time-expired');
    }

    const cp = this.active.def.checkpoints[this.active.index];
    if (!cp) return null;
    const radius = this.active.def.type === 'sky-rings' ? 9.5 : (this.active.def.type === 'regatta' ? 7.5 : 5.8);
    const dist = this.active.def.type === 'sky-rings'
      ? Math.hypot(pos.x - cp[0], (pos.y || 0) - (cp[1] || 0), pos.z - cp[2])
      : Math.hypot(pos.x - cp[0], pos.z - cp[2]);

    if (dist <= radius) {
      this.active.index++;
      audio.playBeep(720 + this.active.index * 55, 'triangle', 0.11);

      if (this.active.index >= this.active.def.checkpoints.length) {
        const def = this.active.def;
        const elapsed = Number(this.active.elapsed.toFixed(2));
        const rank = this._computeRank(def, elapsed);
        const rankBonus = rank === 'S' ? 1.35 : (rank === 'A' ? 1.15 : 1.0);
        const payout = Math.round(def.rewardCash * rankBonus * rewardMultiplier);

        const prev = this.records[def.id] || { completions: 0, bestTime: null, bestRank: null, lastPlayedAt: null };
        const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
        const bestTime = prev.bestTime === null ? elapsed : Math.min(prev.bestTime, elapsed);
        const bestRank = !prev.bestRank || (rankOrder[rank] > (rankOrder[prev.bestRank] || 0)) ? rank : prev.bestRank;
        const isNewBest = prev.bestTime === null || elapsed < prev.bestTime;

        this.records[def.id] = {
          completions: prev.completions + 1,
          bestTime,
          bestRank,
          lastPlayedAt: new Date().toISOString(),
        };

        if (economy) {
          economy.addCash(payout, `activity:${def.id}`);
          if (def.reputation) economy.changeReputation(def.factionId || 'faction.street-racers', def.reputation);
          if (economy.stats) economy.stats.activitiesCompleted = (economy.stats.activitiesCompleted || 0) + 1;
        }

        this.active = null;
        if (this.checkpointMarker) this.checkpointMarker.visible = false;
        for (const m of this.startMarkers.values()) m.visible = true;
        this.lastCompleted = { id: def.id, title: def.title, elapsed, rank, payout, isNewBest, bestTime };
        return { status: 'completed', ...this.lastCompleted };
      }

      const nextCp = this.active.def.checkpoints[this.active.index];
      if (this.checkpointMarker && nextCp) {
        this.checkpointMarker.position.set(nextCp[0], nextCp[1] || 0, nextCp[2]);
      }
      return {
        status: 'checkpoint',
        index: this.active.index,
        total: this.active.def.checkpoints.length,
        timeLeft: this.active.timeLeft,
      };
    }

    return null;
  }

  getHudState() {
    if (!this.active) return null;
    const { def, index, timeLeft } = this.active;
    return {
      id: def.id,
      title: def.title,
      index,
      total: def.checkpoints.length,
      timeLeft,
      progress: def.checkpoints.length > 0 ? index / def.checkpoints.length : 0,
      checkpoint: def.checkpoints[index] || null,
    };
  }

  toSaveData() {
    return {
      activityRecords: { ...this.records },
    };
  }

  fromSaveData(data) {
    if (!data || !data.activityRecords || typeof data.activityRecords !== 'object') return;
    this.records = { ...data.activityRecords };
  }
}
