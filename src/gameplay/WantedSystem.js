import * as THREE from 'three';
import { clamp } from '../engine/Time.js';

const v3v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Heat level thresholds (0..1 continuous heat -> star level)
const HEAT_THRESHOLDS = [0, 0.16, 0.34, 0.52, 0.70, 1.0];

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
    this.decayRate = 0.10; // per second base decay
    this.wantedStars = 0;
    this.lastKnownPos = null;
    this.searchRadius = 0;
    this.searchTimer = 0;
    this.evidenceReports = [];
    this.witnessReportDelay = 2.0;
    this.evasionTimer = 0; // seconds since last sighting
    this.cooldownTimer = 0; // seconds before heat can decay after last sighting
  }

  // Call each frame. Returns true if heat level changed.
  update(dt, playerPos, playerInVehicle, playerSpeed, policeController) {
    let changed = false;
    const now = Date.now() * 0.001;

    // Track evasion: if player is away from last known position, evasion timer grows
    if (this.lastKnownPos && playerPos) {
      const d = playerPos.distanceTo(this.lastKnownPos);
      if (d > (this.searchRadius || 40)) {
        this.evasionTimer += dt;
      } else {
        this.evasionTimer = 0;
      }
    } else {
      this.evasionTimer += dt;
    }

    // Cooldown: after being spotted, heat decays slower for a while
    if (this.cooldownTimer > 0) {
      this.cooldownTimer -= dt;
    }

    // Decay heat over time (slower during cooldown, faster during successful evasion)
    if (this.heat > 0) {
      const effectiveDecay = this.decayRate * dt;
      if (this.cooldownTimer > 0) {
        this.heat = Math.max(0, this.heat - effectiveDecay * 0.3); // slow decay while hunted
      } else if (this.evasionTimer > 8) {
        this.heat = Math.max(0, this.heat - effectiveDecay * 2.0); // fast decay after long evasion
      } else {
        this.heat = Math.max(0, this.heat - effectiveDecay);
      }
      changed = true;
    }

    // Process evidence reports
    this.evidenceReports = this.evidenceReports.filter(r => r.expiresAt > now);
    for (const report of this.evidenceReports) {
      const escalation = this.addHeat(report.amount, playerPos);
      if (escalation) changed = true;
    }

    // Compute level from heat
    const newLevel = heatToLevel(this.heat);
    const clamped = clamp(newLevel, 0, this.maxLevel);
    if (clamped !== this.level) {
      this.level = clamped;
      this.active = this.level > 0;
      changed = true;
    }

    // Manage search state
    if (this.active && policeController) {
      if (playerPos && this.lastKnownPos) {
        const d = playerPos.distanceTo(this.lastKnownPos);
        if (d > this.searchRadius) {
          // Player escaped search radius
          this.searchTimer -= dt;
          if (this.searchTimer <= 0) {
            this.lastKnownPos = null;
            this.searchRadius = 0;
            this.cooldownTimer = 12.0; // cooldown after losing contact
          }
        } else {
          this.searchTimer = 5.0; // reset search while player in radius
          this.cooldownTimer = 6.0; // keep cooldown while being searched
        }
      } else if (!this.lastKnownPos && this.searchTimer > 0) {
        this.searchTimer -= dt;
      }
    }

    return changed;
  }

  addHeat(amount, pos) {
    const oldHeat = this.heat;
    this.heat = Math.min(1.0, this.heat + amount);
    if (pos) {
      this.lastKnownPos = pos.clone();
      this.searchRadius = 40 + amount * 30; // larger radius for bigger crimes
      this.searchTimer = 15.0;
      this.cooldownTimer = 8.0;
      this.evasionTimer = 0;
    }
    return this.heat !== oldHeat;
  }

  // Report a witnessed event (called by pedestrians / systems)
  reportEvent(type, pos, amount = 0.25, delay = 2.0) {
    const now = Date.now() * 0.001;
    this.evidenceReports.push({
      type,
      pos: pos ? pos.clone() : null,
      amount,
      expiresAt: now + delay,
    });
    // Immediate heat spike for serious crimes
    if (type === 'player_arrested' || type === 'vehicle_theft_witnessed') {
      this.addHeat(amount * 2, pos);
    }
  }

  setWanted(level) {
    this.level = clamp(level, 0, this.maxLevel);
    this.active = this.level > 0;
    this.heat = this.level / this.maxLevel;
    if (this.level > 0) {
      this.searchTimer = 15.0;
      this.cooldownTimer = 8.0;
    }
    return this.level;
  }

  getLevel() { return this.level; }
  isActive() { return this.active; }
  getHeat() { return this.heat; }
  getStars() { return this.level; }

  setSearch(pos, radius) {
    this.lastKnownPos = pos ? pos.clone() : null;
    this.searchRadius = radius || 40;
    this.searchTimer = 15.0;
    this.cooldownTimer = 8.0;
  }

  clearSearch() {
    this.lastKnownPos = null;
    this.searchRadius = 0;
    this.searchTimer = 0;
    this.cooldownTimer = 0;
    this.evasionTimer = 0;
  }

  getLastKnownPos() { return this.lastKnownPos; }
  getSearchRadius() { return this.searchRadius; }
  getEvasionTimer() { return this.evasionTimer; }
  getCooldownTimer() { return this.cooldownTimer; }

  // Escape: player broke line of sight and left search radius
  checkEscape(playerPos) {
    if (!this.lastKnownPos || !playerPos) return false;
    return playerPos.distanceTo(this.lastKnownPos) > this.searchRadius;
  }

  // Heat level name for UI
  getLevelName() {
    const names = ['CLEAN', 'HEAT 1', 'HEAT 2', 'HEAT 3', 'HEAT 4', 'HEAT 5'];
    return names[clamp(this.level, 0, 5)];
  }
}

export const wantedSystem = new WantedSystem();
