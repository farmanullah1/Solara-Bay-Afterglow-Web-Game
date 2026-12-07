import * as THREE from 'three';
import { clamp } from '../engine/Time.js';

const v3v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class WantedSystem {
  constructor() {
    this.level = 0;
    this.maxLevel = 5;
    this.active = false;
    this.heat = 0; // 0..1 continuous heat
    this.decayRate = 0.15; // per second when not escalating
    this.wantedStars = 0;
    this.lastKnownPos = null;
    this.searchRadius = 0;
    this.searchTimer = 0;
    this.evidenceReports = [];
    this.witnessReportDelay = 2.0;
  }

  // Call each frame. Returns true if heat level changed.
  update(dt, playerPos, playerInVehicle, playerSpeed, policeController) {
    let changed = false;

    // Decay heat over time
    if (this.heat > 0) {
      this.heat = Math.max(0, this.heat - this.decayRate * dt);
      changed = true;
    }

    // Process evidence reports
    const now = dt; // caller passes accumulated time
    this.evidenceReports = this.evidenceReports.filter(r => r.expiresAt > now);
    for (const report of this.evidenceReports) {
      const escalation = this.addHeat(report.amount, playerPos);
      if (escalation) changed = true;
    }

    // Compute level from heat
    const newLevel = Math.floor(this.heat * this.maxLevel) + (this.heat >= 1 ? 1 : 0);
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
          }
        } else {
          this.searchTimer = 5.0; // reset search while player in radius
        }
      }
    }

    return changed;
  }

  addHeat(amount, pos) {
    const oldHeat = this.heat;
    this.heat = Math.min(1.0, this.heat + amount);
    if (pos) this.lastKnownPos = pos.clone();
    return this.heat !== oldHeat;
  }

  // Report a witnessed event (called by pedestrians / systems)
  reportEvent(type, pos, amount = 0.25, delay = 2.0) {
    const now = 0; // caller manages absolute time
    this.evidenceReports.push({
      type,
      pos: pos ? pos.clone() : null,
      amount,
      expiresAt: now + delay,
    });
  }

  setWanted(level) {
    this.level = clamp(level, 0, this.maxLevel);
    this.active = this.level > 0;
    this.heat = this.level / this.maxLevel;
    return this.level;
  }

  getLevel() { return this.level; }
  isActive() { return this.active; }
  getHeat() { return this.heat; }

  setSearch(pos, radius) {
    this.lastKnownPos = pos ? pos.clone() : null;
    this.searchRadius = radius || 0;
    this.searchTimer = 10.0;
  }

  clearSearch() {
    this.lastKnownPos = null;
    this.searchRadius = 0;
    this.searchTimer = 0;
  }

  getLastKnownPos() { return this.lastKnownPos; }
  getSearchRadius() { return this.searchRadius; }

  // Escape: player broke line of sight and left search radius
  checkEscape(playerPos) {
    if (!this.lastKnownPos || !playerPos) return false;
    return playerPos.distanceTo(this.lastKnownPos) > this.searchRadius;
  }
}

export const wantedSystem = new WantedSystem();
