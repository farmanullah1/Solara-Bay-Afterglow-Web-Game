import { readJsonPref, writeJsonPref } from '../persistence/SaveManager.js';

const STORAGE_KEY = 'palm-mirage-coast-guard-v1';

export const ROOFTOP_HELIPAD_SPOT = Object.freeze({
  id: 'helipad.mirage-tower',
  label: 'Mirage Tower Helipad',
  x: 42,
  y: 18,
  z: -14,
  radius: 13,
});

export const DISTRESS_FLARE_SPOTS = Object.freeze([
  { id: 'flare.reef-1', label: 'Coral Reef Swimmer', x: -124, z: 96, reward: 950, timeLimitSec: 75 },
  { id: 'flare.bay-2', label: 'Capsized Skiff', x: 112, z: 118, reward: 1200, timeLimitSec: 85 },
  { id: 'flare.lighthouse-3', label: 'Headland Beacon Crew', x: -158, z: -22, reward: 1350, timeLimitSec: 90 },
]);

/**
 * Coast Guard aerial rescue mission controller:
 * Hover steadily above offshore distress flares to hoist survivors,
 * then return to the Mirage Tower Rooftop Helipad to complete medevac.
 */
export class CoastGuardRescueSystem {
  constructor() {
    this.activeMission = null;
    this.rescuedTotal = 0;
    this.bestTimeSec = null;
    this._load();
  }

  _load() {
    try {
      const parsed = readJsonPref(STORAGE_KEY, null);
      if (!parsed || typeof parsed !== 'object') return;
      this.rescuedTotal = Math.max(0, Number(parsed.rescuedTotal) || 0);
      this.bestTimeSec = Number.isFinite(parsed.bestTimeSec) ? Number(parsed.bestTimeSec) : null;
    } catch {}
  }

  _save() {
    try {
      writeJsonPref(STORAGE_KEY, {
        rescuedTotal: this.rescuedTotal,
        bestTimeSec: this.bestTimeSec,
      });
    } catch {}
  }

  isNearHelipad(pos, padRadius = ROOFTOP_HELIPAD_SPOT.radius) {
    if (!pos) return false;
    return Math.hypot((pos.x || 0) - ROOFTOP_HELIPAD_SPOT.x, (pos.z || 0) - ROOFTOP_HELIPAD_SPOT.z) <= padRadius;
  }

  startRescue(spotId = null) {
    const spot = spotId
      ? DISTRESS_FLARE_SPOTS.find((s) => s.id === spotId)
      : DISTRESS_FLARE_SPOTS[this.rescuedTotal % DISTRESS_FLARE_SPOTS.length];
    if (!spot) return { ok: false, reason: 'missing' };
    this.activeMission = {
      ...spot,
      phase: 'hoist', // 'hoist' -> 'return'
      hoistPct: 0,
      timeLeft: spot.timeLimitSec,
      elapsed: 0,
      driftPhase: 0,
    };
    return { ok: true, mission: { ...this.activeMission } };
  }

  update(dt, pos = null, speedAbs = 0, stormIntensity = 0, opts = {}) {
    if (!this.activeMission || opts.paused) return null;
    const m = this.activeMission;
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    m.elapsed += safeDt;
    m.timeLeft = Math.max(0, m.timeLeft - safeDt);
    m.driftPhase += safeDt * (0.9 + Math.max(0, stormIntensity));

    const targetX = m.phase === 'hoist' ? m.x + Math.sin(m.driftPhase) * 2.5 * stormIntensity : ROOFTOP_HELIPAD_SPOT.x;
    const targetZ = m.phase === 'hoist' ? m.z + Math.cos(m.driftPhase) * 2.0 * stormIntensity : ROOFTOP_HELIPAD_SPOT.z;

    if (pos) {
      const dist = Math.hypot((pos.x || 0) - targetX, (pos.z || 0) - targetZ);
      if (m.phase === 'hoist' && dist <= 14 && speedAbs <= 18) {
        m.hoistPct = Math.min(100, m.hoistPct + safeDt * 38);
        if (m.hoistPct >= 100) {
          m.phase = 'return';
          return { hoisted: true, label: m.label };
        }
      } else if (m.phase === 'return' && dist <= ROOFTOP_HELIPAD_SPOT.radius + 3 && speedAbs <= 16) {
        this.rescuedTotal += 1;
        if (this.bestTimeSec === null || m.elapsed < this.bestTimeSec) {
          this.bestTimeSec = Number(m.elapsed.toFixed(1));
        }
        this._save();
        const done = { ...m, success: true, reward: m.reward, rescuedTotal: this.rescuedTotal };
        this.activeMission = null;
        return { completed: done };
      }
    }

    if (m.timeLeft <= 0) {
      const fail = { ...m, success: false, reward: 0 };
      this.activeMission = null;
      return { completed: fail };
    }
    return null;
  }

  cancel() {
    this.activeMission = null;
  }

  getWaypoint() {
    if (!this.activeMission) return null;
    const m = this.activeMission;
    if (m.phase === 'hoist') {
      return {
        id: `rescue:${m.id}`,
        label: `HOIST · ${m.label.toUpperCase()}`,
        position: { x: m.x, y: 1.5, z: m.z },
        color: 0xf97316,
      };
    }
    return {
      id: ROOFTOP_HELIPAD_SPOT.id,
      label: 'HELIPAD DROP',
      position: { x: ROOFTOP_HELIPAD_SPOT.x, y: ROOFTOP_HELIPAD_SPOT.y + 0.5, z: ROOFTOP_HELIPAD_SPOT.z },
      color: 0xfde047,
    };
  }

  getHudState() {
    if (!this.activeMission) return null;
    const m = this.activeMission;
    return {
      title: m.phase === 'hoist' ? 'COAST GUARD · HOIST' : 'RETURN TO HELIPAD',
      subtitle: m.phase === 'hoist'
        ? `${m.label} · Hoist ${Math.round(m.hoistPct)}%`
        : 'Land slowly on Mirage Tower Rooftop Helipad',
      timerSec: m.timeLeft,
    };
  }
}
