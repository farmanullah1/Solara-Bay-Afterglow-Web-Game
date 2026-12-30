import { readJsonPref, writeJsonPref } from '../persistence/SaveManager.js';

const STORAGE_KEY = 'palm-mirage-pink-slip-v1';

export const PINK_SLIP_RIVALS = Object.freeze([
  {
    id: 'duel.rico-sunset',
    rivalName: 'Rico Vega',
    title: 'Strip Sunset Showdown',
    rewardVehicleId: 'vehicle.pink-sunset',
    rewardVehicleName: 'Diablo Sunset GT',
    entryFee: 600,
    targetTimeSec: 34,
    startX: -82,
    startZ: 28,
    waypoints: [
      { x: -82, z: -28 },
      { x: -24, z: -56 },
      { x: 32, z: -28 },
      { x: -82, z: 28 },
    ],
  },
  {
    id: 'duel.jax-causeway',
    rivalName: 'Jax Navarro',
    title: 'Causeway Apex Run',
    rewardVehicleId: 'vehicle.pink-obsidian',
    rewardVehicleName: 'Obsidian Apex RS',
    entryFee: 1100,
    targetTimeSec: 31,
    startX: -108,
    startZ: -12,
    waypoints: [
      { x: -42, z: -12 },
      { x: 24, z: -64 },
      { x: 64, z: 12 },
      { x: -42, z: 24 },
    ],
  },
  {
    id: 'duel.valentina-bay',
    rivalName: 'Queen Valentina',
    title: 'Bayfront Title Finals',
    rewardVehicleId: 'vehicle.pink-cobalt',
    rewardVehicleName: 'Cobalt Mirage Spider',
    entryFee: 1800,
    targetTimeSec: 29,
    startX: 16,
    startZ: 44,
    waypoints: [
      { x: 76, z: 18 },
      { x: 52, z: -58 },
      { x: -58, z: -58 },
      { x: 16, z: 44 },
    ],
  },
]);

/**
 * Pink-Slip head-to-head street duel system with unique reward cars,
 * fair rematch fee (never deletes starter ride), and centralized persistence.
 */
export class PinkSlipDuelSystem {
  constructor() {
    this.activeDuel = null;
    this.beatenIds = new Set();
    this.unlockedVehicleIds = new Set();
    this.wins = 0;
    this.losses = 0;
    this.hardMode = false;
    this._load();
  }

  _load() {
    try {
      const parsed = readJsonPref(STORAGE_KEY, null);
      if (!parsed || typeof parsed !== 'object') return;
      if (Array.isArray(parsed.beatenIds)) this.beatenIds = new Set(parsed.beatenIds.map(String));
      if (Array.isArray(parsed.unlockedVehicleIds)) this.unlockedVehicleIds = new Set(parsed.unlockedVehicleIds.map(String));
      this.wins = Math.max(0, Number(parsed.wins) || 0);
      this.losses = Math.max(0, Number(parsed.losses) || 0);
    } catch {}
  }

  _save() {
    try {
      writeJsonPref(STORAGE_KEY, {
        beatenIds: Array.from(this.beatenIds),
        unlockedVehicleIds: Array.from(this.unlockedVehicleIds),
        wins: this.wins,
        losses: this.losses,
      });
    } catch {}
  }

  setHardMode(enabled) {
    this.hardMode = Boolean(enabled);
  }

  getRivals() {
    return PINK_SLIP_RIVALS.map((r) => ({
      ...r,
      beaten: this.beatenIds.has(r.id),
      carUnlocked: this.unlockedVehicleIds.has(r.rewardVehicleId),
    }));
  }

  startDuel(duelId, economy = null) {
    const rival = PINK_SLIP_RIVALS.find((r) => r.id === duelId);
    if (!rival) return { ok: false, reason: 'missing' };
    if (this.activeDuel) return { ok: false, reason: 'already_active' };
    const fee = this.hardMode ? Math.round(rival.entryFee * 1.4) : rival.entryFee;
    if (economy?.spendCash && !economy.spendCash(fee, `pinkslip:${rival.id}`)) {
      return { ok: false, reason: 'insufficient_funds', fee };
    }
    const timeLimit = this.hardMode ? Math.max(20, rival.targetTimeSec - 4) : rival.targetTimeSec + 4;
    this.activeDuel = {
      ...rival,
      feePaid: fee,
      timeLeft: timeLimit,
      elapsed: 0,
      gateIndex: 0,
      rivalProgress: 0,
    };
    return { ok: true, duel: { ...this.activeDuel } };
  }

  update(dt, playerPos = null, opts = {}) {
    if (!this.activeDuel || opts.paused) return null;
    const d = this.activeDuel;
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    d.elapsed += safeDt;
    d.timeLeft = Math.max(0, d.timeLeft - safeDt);

    const rivalSpeed = (this.hardMode ? 1.12 : 0.96) / Math.max(12, d.targetTimeSec);
    d.rivalProgress = Math.min(1, d.elapsed * rivalSpeed);

    const wp = d.waypoints[d.gateIndex];
    if (wp && playerPos && Math.hypot((playerPos.x || 0) - wp.x, (playerPos.z || 0) - wp.z) <= 13) {
      d.gateIndex += 1;
      if (d.gateIndex >= d.waypoints.length) {
        const won = d.rivalProgress < 1 && d.timeLeft > 0;
        const finished = { ...d, won, prizeCash: won ? d.entryFee * 2 : 0 };
        this.activeDuel = null;
        if (won) {
          this.wins += 1;
          this.beatenIds.add(d.id);
          this.unlockedVehicleIds.add(d.rewardVehicleId);
        } else {
          this.losses += 1;
        }
        this._save();
        return { completed: finished, gateHit: true };
      }
      return { gateHit: true, gateIndex: d.gateIndex, totalGates: d.waypoints.length };
    }

    if (d.timeLeft <= 0 || d.rivalProgress >= 1) {
      const finished = { ...d, won: false, prizeCash: 0 };
      this.activeDuel = null;
      this.losses += 1;
      this._save();
      return { completed: finished, gateHit: false };
    }
    return null;
  }

  getWaypoint() {
    if (!this.activeDuel) return null;
    return this.activeDuel.waypoints[this.activeDuel.gateIndex] || null;
  }

  cancelDuel() {
    this.activeDuel = null;
  }

  getHudState() {
    if (!this.activeDuel) return null;
    const d = this.activeDuel;
    return {
      title: `DUEL · ${d.rivalName.toUpperCase()}`,
      subtitle: `GATE ${d.gateIndex + 1}/${d.waypoints.length} · RIVAL ${Math.round(d.rivalProgress * 100)}%`,
      timerSec: d.timeLeft,
    };
  }
}
