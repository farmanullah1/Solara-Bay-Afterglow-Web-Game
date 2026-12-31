import * as THREE from 'three';
import { clamp, lerp } from '../engine/Time.js';
import { MOVEMENT_CONFIG } from '../data/movement-config.js';

const V3 = new THREE.Vector3();

// Clone a position/vector defensively (handles plain-object test mocks that
// lack THREE.Vector3.clone) so the sequence never throws on minimal inputs.
function _cloneVec(v) {
  if (!v) return null;
  if (typeof v.clone === 'function') return v.clone();
  return new THREE.Vector3(Number(v.x) || 0, Number(v.y) || 0, Number(v.z) || 0);
}

// High-speed bailout threshold (m/s). Above this, exit becomes a shoulder-roll bail.
const BAIL_SPEED_THRESHOLD = 14;

// Approach durations per transition style (seconds).
const STYLE_ENTRY_DURATION = {
  door: 0.95,
  straddle: 0.65,
  'open-cab': 0.6,
  none: 0.35,
};
const STYLE_EXIT_DURATION = {
  door: 0.5,
  straddle: 0.45,
  'open-cab': 0.4,
  none: 0.3,
};
const HIJACK_ENTRY_DURATION = 1.25;

/**
 * Pure, cycle-free computation of vehicle entry/exit mount sequences.
 *
 * Owns timing/phase/door/interrupt logic but performs no scene-graph or DOM
 * mutation. The caller (GameApp) applies the returned desired state each frame:
 * player position/yaw, door angle, camera targeting, and completion handoff.
 *
 * Importing this module from GameApp creates no import cycle: it only depends
 * on three.js, engine/Time.js, and data/movement-config.js.
 */
export class VehicleMountSequence {
  constructor(worldBuilder = null, audio = null) {
    this.worldBuilder = worldBuilder || null;
    this.audio = audio || null;

    // Active entry sequence state.
    this.entry = {
      active: false,
      phase: null, // 'approach' | 'enter' | 'seated' | 'complete'
      defId: null,
      kind: 'car',
      mesh: null,
      yaw: 0,
      pos: null,
      doorSide: 'driver',
      rush: false,
      occupied: false,
      trafficMesh: null,
      trafficIdx: -1,
      trafficColor: null,
      heatReported: false,
      parkedRecord: null,
      startTime: 0,
      duration: 0,
      style: 'door',
      healthOverride: null,
    };

    // Active exit sequence state.
    this.exit = {
      active: false,
      phase: null, // 'check' | 'step' | 'bail' | 'complete'
      defId: null,
      kind: 'car',
      mesh: null,
      yaw: 0,
      speed: 0,
      doorSide: 'driver',
      bail: false,
      startTime: 0,
      duration: 0,
      style: 'door',
    };
  }

  // ------------------------------------------------------------------
  // Entry
  // ------------------------------------------------------------------

  /**
   * Begin a non-instant, interruptible vehicle entry sequence.
   * Cancellable before seated by moving (WASD) or tapping the vehicle key again.
   */
  beginEntry(opts = {}) {
    if (this.entry.active) this.cancelEntry();
    if (this.exit.active) return false;

    const defId = opts.defId || 'vehicle.coupe';
    const meta = opts.entryMeta || (opts.def && opts.def.entry) || {
      transitionStyle: 'door',
      doorSide: 'driver',
      doorSwingRad: 1.5,
      entryDuration: 0.8,
      rushDuration: 0.45,
      exitDuration: 0.5,
    };
    const style = meta.transitionStyle || 'door';
    const rush = Boolean(opts.rush);
    const duration = rush
      ? (meta.rushDuration || STYLE_ENTRY_DURATION[style] * 0.55)
      : (opts.occupied ? HIJACK_ENTRY_DURATION : (meta.entryDuration || STYLE_ENTRY_DURATION[style]));

    this.entry = {
      active: true,
      phase: 'approach',
      defId,
      kind: opts.kind || 'car',
      mesh: opts.mesh || null,
      yaw: Number(opts.yaw || 0),
      pos: _cloneVec(opts.pos),
      doorSide: meta.doorSide || 'driver',
      rush,
      occupied: Boolean(opts.occupied),
      trafficMesh: opts.trafficMesh || null,
      trafficIdx: Number(opts.trafficIdx || -1),
      trafficColor: opts.trafficColor || null,
      heatReported: Boolean(opts.heatReported),
      parkedRecord: opts.parkedRecord || null,
      startTime: Number(opts.now || 0),
      duration: Math.max(0.05, duration),
      style,
      healthOverride: opts.healthOverride != null ? opts.healthOverride : null,
    };
    return true;
  }

  cancelEntry() {
    if (!this.entry || !this.entry.active) return false;
    this.entry = {
      active: false, phase: null, defId: null, mesh: null, yaw: 0, pos: null,
      doorSide: 'driver', rush: false, occupied: false, trafficMesh: null, trafficIdx: -1,
      trafficColor: null, heatReported: false, parkedRecord: null, kind: 'car',
      startTime: 0, duration: 0, style: 'door', healthOverride: null,
    };
    return true;
  }

  isEntryActive() {
    return Boolean(this.entry && this.entry.active);
  }

  getEntryPhase() {
    return this.entry ? this.entry.phase : null;
  }

  /**
   * Advance the entry sequence by dt. Returns a desired-state object the
   * caller applies to the scene, plus a `complete` flag when mounting finishes.
   */
  updateEntry(dt, now, inputMoving) {
    const e = this.entry;
    if (!e || !e.active) return { active: false, complete: false };

    const t = clamp((now - e.startTime) / Math.max(0.001, e.duration), 0, 1);
    const out = {
      active: true,
      phase: e.phase,
      progress: t,
      complete: false,
      completeOpts: null,
      doorAngle: 0,
      doorSide: e.doorSide,
      style: e.style,
      playerOffset: null,
      playerYaw: e.yaw,
      cameraTargetDist: null,
      hijack: e.occupied,
      rush: e.rush,
    };

    // Interrupt before seated: player moves away or taps vehicle key again
    // (only honoured during approach/enter, never mid-hijack pull-out).
    if ((e.phase === 'approach' || e.phase === 'enter') && !e.rush && inputMoving) {
      this.cancelEntry();
      return { active: false, complete: false, cancelled: true };
    }

    if (e.phase === 'approach') {
      // Door swings open; Mako approaches / duck-sits / straddles per class.
      out.doorAngle = this._easeDoor(t, 0, 1);
      if (e.style === 'door') {
        out.cameraTargetDist = lerp(7.8, 3.2, clamp(t * 1.6, 0, 1));
      }
      if (t >= 0.45) {
        e.phase = 'enter';
        e.startTime = now;
        e.duration = Math.max(0.2, e.duration * 0.5);
      }
      return out;
    }

    if (e.phase === 'enter') {
      // Dolly into seat; upper-body aim stays disabled during entry.
      out.doorAngle = this._easeDoor(1, 1, 1); // hold fully open
      if (e.style === 'door') {
        out.playerOffset = V3.set(0, 0, lerp(1.6, -0.55, t));
        out.playerYaw = e.yaw;
      } else if (e.style === 'straddle') {
        out.playerOffset = V3.set(0, 0.1, lerp(1.0, -0.35, t));
        out.playerYaw = e.yaw;
      } else {
        out.playerOffset = V3.set(0, 0.02, lerp(1.2, -0.3, t));
        out.playerYaw = e.yaw;
      }
      if (t >= 1.0) {
        e.phase = 'seated';
        e.startTime = now;
        e.duration = e.occupied ? 0.3 : 0.35;
      }
      return out;
    }

    if (e.phase === 'seated') {
      // Door latches, engine ignition rumble, then handoff to GameApp mount.
      out.doorAngle = this._easeDoor(clamp(t * 2, 0, 1), 1, 0); // close door
      out.cameraTargetDist = lerp(3.2, 7.8, clamp(t * 1.75, 0, 1));
      if (t >= 1.0) {
        e.phase = 'complete';
        e.completeOpts = {
          defId: e.defId,
          kind: e.kind,
          mesh: e.mesh,
          pos: e.pos ? e.pos.clone() : null,
          yaw: e.yaw,
          parkedRecord: e.parkedRecord,
          trafficIdx: e.trafficIdx,
          trafficMesh: e.trafficMesh,
          occupied: e.occupied,
          healthOverride: e.healthOverride,
        };
        out.complete = true;
        out.completeOpts = e.completeOpts;
      }
      return out;
    }

    if (e.phase === 'complete') {
      out.complete = true;
      out.completeOpts = e.completeOpts || null;
      return out;
    }

    return out;
  }

  // ------------------------------------------------------------------
  // Exit
  // ------------------------------------------------------------------

  /**
   * Begin exiting the vehicle. Above BAIL_SPEED_THRESHOLD m/s triggers a
   * shoulder-roll bailout.
   */
  beginExit(opts = {}) {
    if (this.exit.active) return false;
    if (this.entry && this.entry.active) this.cancelEntry();

    const defId = opts.defId || 'vehicle.coupe';
    const def = opts.def || null;
    const meta = (def && def.entry) || {
      transitionStyle: 'door',
      doorSide: 'driver',
      doorSwingRad: 1.5,
      entryDuration: 0.8,
      rushDuration: 0.45,
      exitDuration: 0.5,
    };
    const style = meta.transitionStyle || 'door';
    const speed = Number(opts.speed || 0);
    const bail = speed > BAIL_SPEED_THRESHOLD;
    const doorSide = opts.doorSide || this._pickExitSide(opts.mesh, opts.yaw);

    this.exit = {
      active: true,
      phase: bail ? 'bail' : 'check',
      defId,
      kind: opts.kind || 'car',
      mesh: opts.mesh || null,
      yaw: Number(opts.yaw || 0),
      speed,
      doorSide,
      bail,
      startTime: Number(opts.now || 0),
      duration: bail ? 0.5 : (meta.exitDuration || STYLE_EXIT_DURATION[style]),
      style,
    };
    return true;
  }

  isExitActive() {
    return Boolean(this.exit && this.exit.active);
  }

  getExitPhase() {
    return this.exit ? this.exit.phase : null;
  }

  /**
   * Advance the exit sequence by dt. Returns a desired-state object.
   */
  updateExit(dt, now) {
    const x = this.exit;
    if (!x || !x.active) return { active: false, complete: false };

    const t = clamp((now - x.startTime) / Math.max(0.001, x.duration), 0, 1);
    const out = {
      active: true,
      phase: x.phase,
      progress: t,
      complete: false,
      completeOpts: null,
      doorAngle: 0,
      doorSide: x.doorSide,
      style: x.style,
      bail: x.bail,
      playerOffset: null,
      playerYaw: x.yaw,
      exitPosition: null,
      exitYaw: x.yaw,
      exitDoorSide: x.doorSide,
    };

    if (x.phase === 'check') {
      x.doorSide = this._pickExitSide(x.mesh, x.yaw);
      out.doorSide = x.doorSide;
      x.phase = x.bail ? 'bail' : 'step';
      x.startTime = now;
      return out;
    }

    if (x.phase === 'step') {
      out.doorAngle = this._easeDoor(t, 0, 1); // open door
      if (t >= 1.0) {
        x.phase = 'complete';
        out.complete = true;
        out.completeOpts = { bail: false, doorSide: x.doorSide, yaw: x.yaw };
      }
      return out;
    }

    if (x.phase === 'bail') {
      out.doorAngle = this._easeDoor(clamp(t * 1.5, 0, 1), 0, 1); // yank door wide
      if (t >= 1.0) {
        x.phase = 'complete';
        out.complete = true;
        out.completeOpts = { bail: true, doorSide: x.doorSide, yaw: x.yaw, speed: x.speed };
      }
      return out;
    }

    if (x.phase === 'complete') {
      out.complete = true;
      return out;
    }

    return out;
  }

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  _easeDoor(t, from, to) {
    // Smoothstep open then hold; close uses same ease reversed.
    const s = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    return lerp(from, to, clamp(s, 0, 1));
  }

  /**
   * Raycast both driver- and passenger-side exit clearance. Driver side
   * preferred; passenger-side fallback when driver is blocked by walls,
   * railings, or deep water.
   */
  _pickExitSide(mesh, yaw) {
    const cfg = MOVEMENT_CONFIG.vehicle;
    const sOff = cfg.exitSideOffset || 2.15;
    const side = V3.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const sides = [
      { id: 'driver', offset: side.clone().multiplyScalar(-sOff) },
      { id: 'passenger', offset: side.clone().multiplyScalar(sOff) },
    ];
    for (const s of sides) {
      const base = mesh ? _cloneVec(mesh.position) : new THREE.Vector3();
      const pos = base.clone().add(s.offset);
      pos.y = this.worldBuilder && typeof this.worldBuilder.groundHeightAt === 'function'
        ? this.worldBuilder.groundHeightAt(pos.x, pos.z)
        : 0;
      const blocked = this.worldBuilder && this.worldBuilder.collidesWithBuildings &&
        this.worldBuilder.collidesWithBuildings(pos, 0.55, { allowWater: false, y: pos.y });
      const deepWater = this.worldBuilder && this.worldBuilder.getWaterDepthAt &&
        this.worldBuilder.getWaterDepthAt(pos.x, pos.z) > 0.65;
      if (!blocked && !deepWater) return s.id;
    }
    return 'driver';
  }

  dispose() {
    this.cancelEntry();
    this.exit = {
      active: false, phase: null, defId: null, mesh: null, yaw: 0, speed: 0,
      doorSide: 'driver', bail: false, startTime: 0, duration: 0, style: 'door',
    };
  }
}

export { BAIL_SPEED_THRESHOLD, STYLE_ENTRY_DURATION, STYLE_EXIT_DURATION, HIJACK_ENTRY_DURATION };
