import { readClientPref, writeClientPref } from '../persistence/SaveManager.js';

const STORAGE_KEY = 'palm-mirage-hot-contracts-v1';
export const DAILY_SWEEP_BONUS = Object.freeze({ cash: 1000, rep: 100 });

export const HOT_CONTRACT_POOL = Object.freeze([
  { id: 'hc.smash', title: 'Boardwalk Wrecking Crew', desc: 'Smash 6 roadside cones, crates, or stanchions', eventKey: 'smash', target: 6, cash: 320, rep: 25 },
  { id: 'hc.boost', title: 'Chevron Speed Rush', desc: 'Hit 3 glowing Nitro Boost Pads', eventKey: 'boost', target: 3, cash: 350, rep: 25 },
  { id: 'hc.wash', title: 'Coastal Shine Run', desc: 'Drive through the Sunset Car Wash once', eventKey: 'wash', target: 1, cash: 220, rep: 15 },
  { id: 'hc.drift', title: 'Neon Sideways Drift', desc: 'Bank 2 drift combos', eventKey: 'drift', target: 2, cash: 400, rep: 30 },
  { id: 'hc.event', title: 'Street Heat Specialist', desc: 'Complete 1 live street event or stunt', eventKey: 'event', target: 1, cash: 450, rep: 35 },
  { id: 'hc.race', title: 'Vice Circuit Podium', desc: 'Finish 1 street, air, or sea race', eventKey: 'race', target: 1, cash: 550, rep: 45 },
  { id: 'hc.fuel', title: 'Mirage Pit Stop', desc: 'Refuel your ride at any coastal gas station', eventKey: 'fuel', target: 1, cash: 260, rep: 20 },
  { id: 'hc.carnival', title: 'Boardwalk Ringer', desc: 'Score a ringer at Ring Toss 85 on the Pier', eventKey: 'carnival', target: 1, cash: 380, rep: 30 },
  { id: 'hc.ghost', title: 'Chasing Afterimages', desc: 'Complete 1 timed Ghost Replay challenge', eventKey: 'ghost', target: 1, cash: 500, rep: 40 },
  { id: 'hc.roadblock', title: 'Barricade Runner', desc: 'Thread past a Heat 2+ police roadblock', eventKey: 'roadblock', target: 1, cash: 600, rep: 50 },
]);

export function getDayStamp(dateObj = new Date()) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function pickDailyContracts(dayStamp = getDayStamp()) {
  let hash = 0;
  for (let i = 0; i < dayStamp.length; i += 1) {
    hash = ((hash * 31) + dayStamp.charCodeAt(i)) >>> 0;
  }
  const pool = [...HOT_CONTRACT_POOL];
  const picks = [];
  for (let i = 0; i < 3 && pool.length > 0; i += 1) {
    const idx = (hash + i * 7) % pool.length;
    picks.push(pool.splice(idx, 1)[0]);
  }
  return picks;
}

/**
 * Deterministic daily rotating Hot Contracts for the Phone with live progress,
 * streak bonus multiplier, claimable cash/rep rewards, and SaveManager storage.
 */
export class HotContractSystem {
  constructor(options = {}) {
    this._dayStamp = options.dayStamp || getDayStamp();
    this._storage = options.storage !== undefined ? options.storage : null;
    this.streak = 0;
    this.sweepClaimed = false;
    this.contracts = [];
    this._load();
  }

  _defaultState(dayStamp) {
    return {
      dayStamp,
      streak: this.streak || 0,
      sweepClaimed: false,
      contracts: pickDailyContracts(dayStamp).map((def) => ({
        ...def,
        progress: 0,
        claimed: false,
      })),
    };
  }

  _load() {
    let parsed = null;
    try {
      const raw = this._storage?.getItem
        ? this._storage.getItem(STORAGE_KEY)
        : readClientPref(STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (parsed && parsed.dayStamp === this._dayStamp && Array.isArray(parsed.contracts)) {
      this.streak = Math.max(0, Number(parsed.streak) || 0);
      this.sweepClaimed = Boolean(parsed.sweepClaimed);
      this.contracts = parsed.contracts.map((c) => {
        const def = HOT_CONTRACT_POOL.find((d) => d.id === c.id) || c;
        return {
          ...def,
          progress: Math.max(0, Math.min(def.target, Number(c.progress) || 0)),
          claimed: Boolean(c.claimed),
        };
      });
      return;
    }
    if (parsed && Number.isFinite(parsed.streak)) {
      this.streak = Math.max(0, Number(parsed.streak) || 0);
    }
    this.sweepClaimed = false;
    const fresh = this._defaultState(this._dayStamp);
    this.contracts = fresh.contracts;
    this._save();
  }

  _save() {
    try {
      const serialized = JSON.stringify({
        dayStamp: this._dayStamp,
        streak: this.streak,
        sweepClaimed: this.sweepClaimed,
        contracts: this.contracts.map((c) => ({
          id: c.id,
          progress: c.progress,
          claimed: c.claimed,
        })),
      });
      if (this._storage?.setItem) {
        this._storage.setItem(STORAGE_KEY, serialized);
      } else {
        writeClientPref(STORAGE_KEY, serialized);
      }
    } catch {
      // ignore storage quota errors
    }
  }

  getStreakMultiplier() {
    return Math.min(2.0, 1 + Math.floor(this.streak / 3) * 0.25);
  }

  recordEvent(eventKey, amount = 1) {
    const add = Math.max(1, Number(amount) || 1);
    const newlyReady = [];
    let dirty = false;
    for (const c of this.contracts) {
      if (c.claimed || c.eventKey !== eventKey || c.progress >= c.target) continue;
      c.progress = Math.min(c.target, c.progress + add);
      dirty = true;
      if (c.progress >= c.target) newlyReady.push(c);
    }
    if (dirty) this._save();
    return newlyReady;
  }

  claim(contractId) {
    const c = this.contracts.find((item) => item.id === contractId);
    if (!c) return { ok: false, reason: 'missing' };
    if (c.claimed) return { ok: false, reason: 'already_claimed' };
    if (c.progress < c.target) return { ok: false, reason: 'incomplete' };
    c.claimed = true;
    this.streak += 1;
    const mult = this.getStreakMultiplier();
    const cash = Math.round(c.cash * mult);
    const rep = Math.round(c.rep * mult);
    this._save();
    return { ok: true, id: c.id, title: c.title, cash, rep, streak: this.streak, mult };
  }

  isAllClaimed() {
    return this.contracts.length > 0 && this.contracts.every((c) => c.claimed);
  }

  canClaimSweepBonus() {
    return this.isAllClaimed() && !this.sweepClaimed;
  }

  claimSweepBonus() {
    if (!this.isAllClaimed()) return { ok: false, reason: 'incomplete' };
    if (this.sweepClaimed) return { ok: false, reason: 'already_claimed' };
    this.sweepClaimed = true;
    this._save();
    return {
      ok: true,
      cash: DAILY_SWEEP_BONUS.cash,
      rep: DAILY_SWEEP_BONUS.rep,
      streak: this.streak,
    };
  }

  getSnapshot() {
    return {
      dayStamp: this._dayStamp,
      streak: this.streak,
      mult: this.getStreakMultiplier(),
      allClaimed: this.isAllClaimed(),
      sweepClaimed: this.sweepClaimed,
      sweepReady: this.canClaimSweepBonus(),
      sweepBonus: DAILY_SWEEP_BONUS,
      contracts: this.contracts.map((c) => ({ ...c, ready: !c.claimed && c.progress >= c.target })),
    };
  }
}
