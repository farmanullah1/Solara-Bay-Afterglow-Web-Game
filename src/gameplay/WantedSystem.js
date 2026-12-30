import { clamp } from '../engine/Time.js';

// Heat level thresholds (0..1 continuous heat -> star level 0..5)
const HEAT_THRESHOLDS = [0, 0.12, 0.30, 0.50, 0.70, 0.88];

export const DISPATCH_PROFILES = Object.freeze({
  0: { units: 0, speedScale: 1.0, searchRadius: 0, roadblocks: 0, backupInterval: 99, label: 'CLEAR' },
  1: { units: 1, speedScale: 1.0, searchRadius: 42, roadblocks: 0, backupInterval: 14, label: 'LOCAL PATROL' },
  2: { units: 2, speedScale: 1.08, searchRadius: 52, roadblocks: 0, backupInterval: 11, label: 'UNIT RESPONSE' },
  3: { units: 3, speedScale: 1.15, searchRadius: 64, roadblocks: 0, backupInterval: 8.5, label: 'INTERCEPT UNITS' },
  4: { units: 4, speedScale: 1.24, searchRadius: 76, roadblocks: 1, backupInterval: 7.0, label: 'ROADBLOCKS DEPLOYED' },
  5: { units: 6, speedScale: 1.32, searchRadius: 90, roadblocks: 2, backupInterval: 5.5, label: 'CITYWIDE LOCKDOWN' },
});

export const HIDE_SPOTS = Object.freeze([
  { id: 'hide.marina-garage', name: 'Marina Auto Bay', x: -45, z: 6.5, radius: 7.5 },
  { id: 'hide.marina-alcove', name: 'Marina Cove Alcove', x: -78, z: -56, radius: 6.5 },
  { id: 'hide.lantern-arcade', name: 'Old Lantern Arcade', x: -16, z: -54, radius: 6.5 },
  { id: 'hide.breakwater-shed', name: 'Breakwater Warehouse', x: -86, z: -104, radius: 7.5 },
  { id: 'hide.palmetto-grove', name: 'Palmetto Carport', x: 14, z: 76, radius: 6.5 },
]);

const REASON_LABELS = {
  speeding: 'SPEEDING',
  red_light: 'RED LIGHT',
  reckless_collision: 'RECKLESS CRASH',
  vehicle_theft_witnessed: 'VEHICLE HIJACK',
  restricted_vehicle_entry: 'RESTRICTED ZONE',
  pedestrian_hit: 'HIT & RUN',
  assault: 'ASSAULT',
  officer_attacked: 'OFFICER ATTACKED',
  gunfire: 'PUBLIC GUNFIRE',
  mission_heat: 'ALERTED DISPATCH',
};

function heatToLevel(heat) {
  for (let l = 5; l >= 0; l--) {
    if (heat >= HEAT_THRESHOLDS[l]) return l;
  }
  return 0;
}

export class WantedSystem {
  constructor() {
    this.level = 0;
    this.maxLevel = 5;
    this.active = false;
    this.heat = 0; // 0..1 continuous heat
    this.decayRate = 0.085;
    this.status = 'clean'; // 'clean' | 'pursuit' | 'searching' | 'cooldown'
    this.lastKnownPos = null;
    this.searchRadius = 0;
    this.searchTimer = 0;
    this.evidenceReports = [];
    this.witnessReportDelay = 1.8;
    this.evasionTimer = 0;
    this.cooldownTimer = 0;
    this.lastHeatReason = '';
    this.hasPoliceLOS = false;
    this.isHiding = false;
    this.activeHideSpot = null;
    this.vehicleSignature = 'vehicle.coupe';
    this.vehicleChangedOutOfSight = false;
    this.suppressedUntil = 0;
    this.suppressedReasons = new Set();
  }

  suppressHeat(reason = 'mission', durationSec = 0) {
    const cleanReason = String(reason || 'mission');
    if (durationSec > 0) {
      this.suppressedUntil = Math.max(this.suppressedUntil, durationSec);
    } else {
      this.suppressedReasons.add(cleanReason);
    }
    this.evidenceReports = [];
    if (this.level > 0 || this.heat > 0) {
      this.setWanted(0, cleanReason);
    }
    return true;
  }

  clearHeatSuppression(reason = null) {
    if (reason) {
      this.suppressedReasons.delete(String(reason));
    } else {
      this.suppressedReasons.clear();
      this.suppressedUntil = 0;
    }
    return !this.isHeatSuppressed();
  }

  isHeatSuppressed() {
    return this.suppressedUntil > 0 || this.suppressedReasons.size > 0;
  }

  forceHeat(level, reason = 'mission_heat') {
    this.clearHeatSuppression();
    return this.setWanted(level, reason);
  }

  getDispatchProfile(level = this.level) {
    return DISPATCH_PROFILES[clamp(level, 0, 5)] || DISPATCH_PROFILES[0];
  }

  isInHideSpot(playerPos, extraOwnedSafehouses = []) {
    if (!playerPos) return null;
    for (let i = 0; i < HIDE_SPOTS.length; i++) {
      const hs = HIDE_SPOTS[i];
      if (Math.hypot(playerPos.x - hs.x, playerPos.z - hs.z) <= hs.radius) {
        return hs;
      }
    }
    if (Array.isArray(extraOwnedSafehouses)) {
      for (const sh of extraOwnedSafehouses) {
        if (!sh || !Array.isArray(sh.pos)) continue;
        if (Math.hypot(playerPos.x - sh.pos[0], playerPos.z - sh.pos[1]) <= 7.5) {
          return { id: sh.id, name: sh.name || 'Safehouse', x: sh.pos[0], z: sh.pos[1], radius: 7.5 };
        }
      }
    }
    return null;
  }

  reportVisualContact(pos) {
    if (!pos) return;
    this.lastKnownPos = pos.clone();
    this.hasPoliceLOS = true;
    this.status = this.level > 0 ? 'pursuit' : this.status;
    this.evasionTimer = 0;
    this.searchTimer = 14.0;
    this.cooldownTimer = 6.5;
    const profile = this.getDispatchProfile(this.level);
    this.searchRadius = Math.max(this.searchRadius || 40, profile.searchRadius || 42);
  }

  /**
   * Call when the player enters a different vehicle. Breaking LOS and swapping
   * vehicles drops the heat signature & accelerates search expiration.
   */
  notifyVehicleChanged(newVehicleId, outOfSight = false) {
    if (!newVehicleId || newVehicleId === this.vehicleSignature) return false;
    this.vehicleSignature = newVehicleId;
    if (this.level > 0 && outOfSight && !this.hasPoliceLOS) {
      this.vehicleChangedOutOfSight = true;
      this.heat = Math.max(0, this.heat - 0.16);
      this.searchRadius = Math.max(24, (this.searchRadius || 40) * 0.68);
      this.searchTimer = Math.min(this.searchTimer, 4.0);
      this.evasionTimer += 3.0;
      const newLevel = heatToLevel(this.heat);
      this.level = clamp(newLevel, 0, this.maxLevel);
      this.active = this.level > 0;
      if (!this.active) this.clearSearch();
      return true;
    }
    return false;
  }

  update(dt, playerPos, playerInVehicle, playerSpeed, policeController, opts = {}) {
    const safeDt = Math.min(0.1, Math.max(0, dt || 0));
    let changed = false;

    if (this.suppressedUntil > 0) {
      this.suppressedUntil = Math.max(0, this.suppressedUntil - safeDt);
    }
    if (this.isHeatSuppressed()) {
      this.evidenceReports = [];
      if (this.level > 0 || this.heat > 0) {
        this.heat = 0;
        this.level = 0;
        this.active = false;
        this.clearSearch();
        changed = true;
      }
      return changed;
    }

    // 1. Process delayed witness reports (never omniscient)
    if (this.evidenceReports.length > 0) {
      const nextReports = [];
      for (let i = 0; i < this.evidenceReports.length; i++) {
        const rep = this.evidenceReports[i];
        rep.remaining -= safeDt;
        if (rep.remaining <= 0) {
          if (this.addHeat(rep.amount, rep.pos || playerPos, rep.reason)) {
            changed = true;
          }
        } else {
          nextReports.push(rep);
        }
      }
      this.evidenceReports = nextReports;
    }

    // 2. Police visual contact + hide-spot evaluation
    const ownedSafehouses = opts.ownedSafehouses || [];
    const hideSpot = this.isInHideSpot(playerPos, ownedSafehouses);
    this.activeHideSpot = hideSpot;

    let anyLOS = Boolean(opts.hasPoliceLOS);
    if (!anyLOS && policeController && typeof policeController.hasAnyLineOfSight === 'function') {
      anyLOS = policeController.hasAnyLineOfSight(playerPos);
    }
    this.hasPoliceLOS = anyLOS;
    this.isHiding = Boolean(hideSpot && !anyLOS && this.level > 0);
    this.spotlightLocked = Boolean(opts.spotlightLocked && this.level >= 5 && !this.isHiding);
    const effectiveLOS = anyLOS || this.spotlightLocked;

    if (effectiveLOS && playerPos && this.level > 0) {
      this.reportVisualContact(playerPos);
    } else if (this.level > 0) {
      const outOfRadius = Boolean(this.lastKnownPos && playerPos && playerPos.distanceTo(this.lastKnownPos) > (this.searchRadius || 40));
      if (outOfRadius || this.isHiding) {
        this.evasionTimer += safeDt * (this.isHiding ? 3.2 : 1.0);
      } else {
        this.evasionTimer += safeDt * 0.35;
      }
    }

    if (this.cooldownTimer > 0) {
      const cdRate = this.isHiding ? 2.8 : 1.0;
      this.cooldownTimer = Math.max(0, this.cooldownTimer - safeDt * cdRate);
    }

    // 3. Search & heat decay lifecycle
    if (this.level > 0 && !effectiveLOS) {
      if (this.status === 'pursuit') {
        this.status = 'searching';
        if (policeController && typeof policeController.setSearch === 'function' && this.lastKnownPos) {
          policeController.setSearch(this.lastKnownPos, this.searchRadius);
        }
      }
      const escapedRadius = this.checkEscape(playerPos);
      if (escapedRadius || this.isHiding) {
        this.searchTimer = Math.max(0, this.searchTimer - safeDt * (this.isHiding ? 2.6 : 1.35));
        if (this.searchTimer <= 0) {
          this.status = 'cooldown';
        }
      }
    }

    if (this.heat > 0 && !effectiveLOS) {
      const effectiveDecay = this.decayRate * safeDt;
      if (this.isHiding) {
        this.heat = Math.max(0, this.heat - effectiveDecay * 3.4);
      } else if (this.status === 'cooldown' || this.evasionTimer > 6.5) {
        this.heat = Math.max(0, this.heat - effectiveDecay * 2.3);
      } else if (this.cooldownTimer > 0) {
        this.heat = Math.max(0, this.heat - effectiveDecay * 0.2);
      } else {
        this.heat = Math.max(0, this.heat - effectiveDecay * 0.9);
      }
      changed = true;
    }

    const newLevel = heatToLevel(this.heat);
    const clamped = clamp(newLevel, 0, this.maxLevel);
    if (clamped !== this.level) {
      this.level = clamped;
      this.active = this.level > 0;
      changed = true;
      if (!this.active) {
        this.clearSearch();
      }
    } else if (this.level === 0) {
      this.active = false;
      this.status = 'clean';
    }

    return changed;
  }

  addHeat(amount, pos, reason = '') {
    if (this.isHeatSuppressed()) return false;
    const oldHeat = this.heat;
    this.heat = Math.min(1.0, this.heat + Math.max(0, amount));
    if (reason) {
      this.lastHeatReason = REASON_LABELS[reason] || String(reason).toUpperCase();
    }
    const newLevel = clamp(heatToLevel(this.heat), 0, this.maxLevel);
    this.level = Math.max(this.level, newLevel);
    this.active = this.level > 0;
    const profile = this.getDispatchProfile(this.level);

    if (pos) {
      this.lastKnownPos = pos.clone();
      this.searchRadius = Math.max(profile.searchRadius || 42, 40 + amount * 30);
      this.searchTimer = 14.0;
      this.cooldownTimer = 7.5;
      this.evasionTimer = 0;
      this.status = 'pursuit';
    }
    return this.heat !== oldHeat;
  }

  /**
   * Witnessed crime reporting with dispatch delay (unwitnessed events never add heat).
   */
  reportEvent(type, pos, amount = 0.25, delay = 1.6, witnessed = true) {
    if (!witnessed || this.isHeatSuppressed()) return false;
    const reason = REASON_LABELS[type] || String(type || 'INFRACTION').toUpperCase();
    this.lastHeatReason = reason;

    if (type === 'player_arrested' || type === 'vehicle_theft_witnessed' || type === 'officer_attacked' || delay <= 0) {
      const spike = type === 'vehicle_theft_witnessed' ? amount * 1.4 : amount;
      this.addHeat(spike, pos, type);
      return true;
    }

    this.evidenceReports.push({
      type,
      reason,
      pos: pos ? pos.clone() : null,
      amount,
      remaining: Math.max(0.25, delay),
    });
    return true;
  }

  setWanted(level, reason = 'mission_heat') {
    this.level = clamp(level, 0, this.maxLevel);
    this.active = this.level > 0;
    this.heat = this.level > 0 ? Math.max(HEAT_THRESHOLDS[this.level] + 0.04, this.level / this.maxLevel) : 0;
    this.heat = clamp(this.heat, 0, 1);
    if (this.level > 0) {
      const profile = this.getDispatchProfile(this.level);
      this.searchRadius = profile.searchRadius || 48;
      this.searchTimer = 15.0;
      this.cooldownTimer = 8.0;
      this.status = 'pursuit';
      this.lastHeatReason = REASON_LABELS[reason] || String(reason).toUpperCase();
    } else {
      this.clearSearch();
    }
    return this.level;
  }

  getLevel() { return this.level; }
  isActive() { return this.active; }
  getHeat() { return this.heat; }
  getStars() { return this.level; }

  setSearch(pos, radius) {
    this.lastKnownPos = pos ? pos.clone() : null;
    this.searchRadius = radius || 42;
    this.searchTimer = 14.0;
    this.cooldownTimer = 7.5;
    if (this.level > 0) this.status = 'searching';
  }

  clearSearch() {
    this.lastKnownPos = null;
    this.searchRadius = 0;
    this.searchTimer = 0;
    this.cooldownTimer = 0;
    this.evasionTimer = 0;
    this.evidenceReports = [];
    this.hasPoliceLOS = false;
    this.spotlightLocked = false;
    this.isHiding = false;
    this.vehicleChangedOutOfSight = false;
    if (this.level === 0) {
      this.status = 'clean';
      this.lastHeatReason = '';
    }
  }

  getLastKnownPos() { return this.lastKnownPos; }
  getSearchRadius() { return this.searchRadius; }
  getEvasionTimer() { return this.evasionTimer; }
  getCooldownTimer() { return this.cooldownTimer; }

  checkEscape(playerPos) {
    if (!this.lastKnownPos || !playerPos) return false;
    return playerPos.distanceTo(this.lastKnownPos) > (this.searchRadius || 40);
  }

  getHudSummary() {
    if (this.evidenceReports.length > 0 && this.level === 0) {
      const rep = this.evidenceReports[0];
      return {
        active: true,
        alert: true,
        text: `WITNESS CALLING · ${rep.reason}`,
      };
    }
    if (this.level <= 0) {
      return { active: false, alert: false, text: 'CLEAR' };
    }
    const reasonTag = this.lastHeatReason ? `${this.lastHeatReason} · ` : '';
    if (this.spotlightLocked) {
      return { active: true, alert: true, text: `${reasonTag}SPOTLIGHT LOCK · LOSE THE CHOPPER` };
    }
    if (this.isHiding) {
      const spotName = this.activeHideSpot?.name ? this.activeHideSpot.name.toUpperCase() : 'COVER';
      return { active: true, alert: false, text: `${reasonTag}HIDING IN ${spotName} · HEAT DROPPING` };
    }
    if (this.status === 'cooldown') {
      return { active: true, alert: false, text: `${reasonTag}EVADING · HEAT DROPPING` };
    }
    if (this.status === 'searching' && !this.hasPoliceLOS) {
      if (this.vehicleChangedOutOfSight) {
        return { active: true, alert: false, text: `${reasonTag}VEHICLE SWAPPED · SEARCH SHRINKING` };
      }
      return { active: true, alert: true, text: `${reasonTag}OUT OF SIGHT · LEAVE ${Math.round(this.searchRadius || 40)}M TO ESCAPE` };
    }
    if (this.status === 'searching' && this.hasPoliceLOS) {
      return { active: true, alert: true, text: `${reasonTag}SEEN · BREAK LINE OF SIGHT` };
    }
    return { active: true, alert: true, text: `${reasonTag}IN SIGHT · PURSUIT ACTIVE` };
  }

  getLevelName() {
    const names = ['CLEAN', 'HEAT 1', 'HEAT 2', 'HEAT 3', 'HEAT 4', 'HEAT 5'];
    return names[clamp(this.level, 0, 5)];
  }

  getTacticalResponse(levelOverride = null) {
    const lv = clamp(Math.round(levelOverride ?? this.level), 0, 5);
    const profile = DISPATCH_PROFILES[lv] || DISPATCH_PROFILES[0];
    const tactics = ['standby', 'patrol', 'box-in', 'pit-maneuver', 'spike-blockade', 'swat-air-support'];
    return {
      level: lv,
      tactic: tactics[lv],
      units: profile.units,
      speedScale: profile.speedScale,
      roadblocks: profile.roadblocks,
      spikeStrips: lv >= 4,
      airSupport: lv >= 5,
      aggressionMult: Number((1 + lv * 0.14).toFixed(2)),
      label: profile.label,
    };
  }
}

export const wantedSystem = new WantedSystem();
