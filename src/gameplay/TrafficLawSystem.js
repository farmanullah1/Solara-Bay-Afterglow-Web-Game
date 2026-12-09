import * as THREE from 'three';

export const DISTRICT_SPEED_LIMITS = {
  'MARINA CRESCENT': 24,
  'OLD LANTERN': 20,
  'GLASSLINE': 28,
  'PALMETTO HEIGHTS': 22,
  'BREAKWATER WORKS': 24,
  'SUNFIELD': 34,
  'CORAL KEYS': 22,
};

export const RESTRICTED_DISTRICTS = new Set([
  'BREAKWATER WORKS',
  'SUNFIELD',
]);

export class TrafficLawSystem {
  constructor(witnessRange = 28) {
    this.witnessRange = witnessRange;
    this.cooldowns = new Map();
    this.statusLabel = 'CLEAR';
    this.statusTimer = 0;
  }

  getSpeedLimit(district) {
    return DISTRICT_SPEED_LIMITS[district] || 24;
  }

  findNearestWitness(pos, witnesses = []) {
    if (!pos || !Array.isArray(witnesses) || witnesses.length === 0) return null;
    let best = null;
    let bestDist = Infinity;
    const rangeSq = this.witnessRange * this.witnessRange;
    for (let i = 0; i < witnesses.length; i++) {
      const w = witnesses[i];
      if (!w || w.dead) continue;
      const wp = w.position || (w.mesh && w.mesh.position);
      if (!wp) continue;
      const dx = wp.x - pos.x;
      const dz = wp.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= rangeSq && d2 < bestDist) {
        bestDist = d2;
        best = { witness: w, pos: wp, dist: Math.sqrt(d2) };
      }
    }
    return best;
  }

  _canReport(key, nowSec, minIntervalSec = 4.0) {
    const last = this.cooldowns.get(key);
    if (last !== undefined && nowSec - last < minIntervalSec) return false;
    this.cooldowns.set(key, nowSec);
    return true;
  }

  /**
   * Evaluates entering a parked or occupied vehicle.
   * Entering an empty parked vehicle is legal in public districts, and only a crime
   * in restricted zones (Breakwater Works / Sunfield) or during mission locks if witnessed.
   * Hijacking an occupied traffic vehicle ejects its driver and always reports theft if witnessed.
   */
  evaluateVehicleEntry({
    occupied = false,
    owned = false,
    district = 'MARINA CRESCENT',
    restrictedOverride = false,
    pos = null,
    witnesses = [],
    wantedSystem = null,
  } = {}) {
    const nearest = this.findNearestWitness(pos, witnesses);
    const witnessed = Boolean(nearest);

    if (occupied) {
      if (witnessed && wantedSystem && typeof wantedSystem.reportEvent === 'function') {
        wantedSystem.reportEvent('vehicle_theft_witnessed', nearest.pos || pos, 0.35, 1.5);
        this.statusLabel = 'VIOLATION · VEHICLE HIJACK';
        this.statusTimer = 4.0;
      } else {
        this.statusLabel = 'UNWITNESSED TAKEOVER';
        this.statusTimer = 2.5;
      }
      return {
        allowed: true,
        ejectDriver: true,
        crime: 'vehicle_hijack',
        witnessed,
        heatReported: witnessed,
      };
    }

    const restricted = Boolean(restrictedOverride || RESTRICTED_DISTRICTS.has(district));
    if (!owned && restricted && witnessed) {
      if (wantedSystem && typeof wantedSystem.reportEvent === 'function') {
        wantedSystem.reportEvent('restricted_vehicle_entry', nearest.pos || pos, 0.25, 2.0);
      }
      this.statusLabel = 'VIOLATION · RESTRICTED LOT';
      this.statusTimer = 3.5;
      return {
        allowed: true,
        ejectDriver: false,
        crime: 'restricted_entry',
        witnessed: true,
        heatReported: true,
      };
    }

    return {
      allowed: true,
      ejectDriver: false,
      crime: null,
      witnessed,
      heatReported: false,
    };
  }

  /**
   * Evaluates driving infractions (speeding, red-light running, reckless collision).
   * Only witnessed infractions trigger law penalties; unwitnessed driving stays clean.
   */
  evaluateDriving({
    dt = 0.016,
    nowSec = 0,
    pos = null,
    velVec = null,
    speed = 0,
    district = 'MARINA CRESCENT',
    junctions = [],
    witnesses = [],
    collisionImpact = 0,
    wantedSystem = null,
  } = {}) {
    if (this.statusTimer > 0) {
      this.statusTimer = Math.max(0, this.statusTimer - dt);
      if (this.statusTimer === 0) this.statusLabel = 'CLEAR';
    }

    if (!pos) return { infractions: [], witnessed: false, label: this.statusLabel };

    const infractions = [];
    const absSpeed = Math.abs(speed);
    const speedLimit = this.getSpeedLimit(district);

    // 1. Speeding check (+6 m/s grace over district posted limit)
    if (absSpeed > speedLimit + 6.0) {
      infractions.push({ type: 'speeding', amount: 0.18, label: 'SPEEDING' });
    }

    // 2. Red-light running check at active junctions
    if (absSpeed > 6.5 && Array.isArray(junctions) && velVec) {
      const vx = Math.abs(velVec.x || 0);
      const vz = Math.abs(velVec.z || 0);
      const movingAxis = vx >= vz ? 'x' : 'z';
      for (let i = 0; i < junctions.length; i++) {
        const j = junctions[i];
        if (!j) continue;
        const half = j.halfSize || 16;
        if (Math.abs(pos.x - j.x) < half - 2 && Math.abs(pos.z - j.z) < half - 2) {
          const green = (movingAxis === 'z' && j.lightState === 'ns') || (movingAxis === 'x' && j.lightState === 'ew');
          if (!green) {
            infractions.push({ type: 'red_light', amount: 0.24, label: 'RED LIGHT' });
          }
          break;
        }
      }
    }

    // 3. Reckless high-speed collision
    if (collisionImpact >= 6.0) {
      infractions.push({ type: 'reckless_collision', amount: 0.28, label: 'RECKLESS COLLISION' });
    }

    if (infractions.length === 0) {
      return { infractions: [], witnessed: false, label: this.statusLabel };
    }

    const nearest = this.findNearestWitness(pos, witnesses);
    if (!nearest) {
      return { infractions, witnessed: false, reported: [], label: this.statusLabel };
    }

    const reported = [];
    for (const inf of infractions) {
      if (this._canReport(inf.type, nowSec, inf.type === 'reckless_collision' ? 2.5 : 5.0)) {
        reported.push(inf);
        if (wantedSystem && typeof wantedSystem.reportEvent === 'function') {
          wantedSystem.reportEvent(inf.type, nearest.pos || pos, inf.amount, 2.0);
        }
        this.statusLabel = `VIOLATION · ${inf.label}`;
        this.statusTimer = 3.5;
      }
    }

    return {
      infractions,
      witnessed: true,
      reported,
      label: this.statusLabel,
    };
  }

  getHudLabel() {
    return this.statusLabel;
  }
}
