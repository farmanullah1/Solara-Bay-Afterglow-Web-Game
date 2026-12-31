import * as THREE from 'three';
import { clamp, lerp } from '../engine/Time.js';
import { MOVEMENT_CONFIG } from '../data/movement-config.js';
import { WORLD_BOUNDS } from '../data/world-bounds.js';

const V3 = new THREE.Vector3();
const _sideScratch = new THREE.Vector3();
const _fwdScratch = new THREE.Vector3();
const _testScratch = new THREE.Vector3();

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
  gunwale: 0.88,
  'wing-step': 1.12,
  none: 0.35,
};
const STYLE_EXIT_DURATION = {
  door: 0.5,
  straddle: 0.45,
  'open-cab': 0.4,
  gunwale: 0.65,
  'wing-step': 0.78,
  none: 0.3,
};
const HIJACK_ENTRY_DURATION = 1.25;

/**
 * Pure, cycle-free computation of vehicle/boat/plane entry and exit mount sequences.
 *
 * Owns timing/phase/door/slide-across/interrupt logic with zero scene-graph or DOM
 * mutation. The caller (GameApp) applies the returned desired state each frame:
 * player position/yaw, door angle, camera targeting, hijack pull-out handoff, and
 * completion.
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
      slideAcross: false,
      rush: false,
      occupied: false,
      pullOutEmitted: false,
      trafficMesh: null,
      trafficIdx: -1,
      trafficColor: null,
      heatReported: false,
      parkedRecord: null,
      startTime: 0,
      duration: 0,
      style: 'door',
      healthOverride: null,
      isPolice: false,
      lawEvaluated: false,
      vehicleLabel: 'VEHICLE',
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
   * Begin a non-instant, interruptible vehicle/boat/plane entry sequence.
   * Automatically checks driver-door clearance and falls back to passenger-side
   * slide-across when blocked by walls or deep water.
   */
  beginEntry(opts = {}) {
    if (this.entry.active) this.cancelEntry();
    if (this.exit.active) return false;

    const defId = opts.defId || 'vehicle.coupe';
    const kind = opts.kind || 'car';
    const meta = opts.entryMeta || (opts.def && opts.def.entry) || {
      transitionStyle: kind === 'boat' ? 'gunwale' : (kind === 'plane' ? 'wing-step' : 'door'),
      doorSide: 'driver',
      doorSwingRad: kind === 'car' ? 1.5 : 0,
      entryDuration: STYLE_ENTRY_DURATION[kind === 'boat' ? 'gunwale' : (kind === 'plane' ? 'wing-step' : 'door')],
      rushDuration: 0.45,
      exitDuration: 0.5,
    };
    const style = meta.transitionStyle || (kind === 'boat' ? 'gunwale' : (kind === 'plane' ? 'wing-step' : 'door'));
    const rush = Boolean(opts.rush);
    const yaw = Number(opts.yaw || 0);
    const pickedSide = (kind === 'car' && style === 'door' && opts.mesh)
      ? this._pickExitSide(opts.mesh, yaw)
      : (meta.doorSide || 'driver');
    const slideAcross = kind === 'car' && style === 'door' && pickedSide === 'passenger';

    const baseDuration = rush
      ? (meta.rushDuration || (STYLE_ENTRY_DURATION[style] || 0.8) * 0.55)
      : (opts.occupied ? HIJACK_ENTRY_DURATION : (meta.entryDuration || STYLE_ENTRY_DURATION[style] || 0.8));
    const duration = slideAcross ? baseDuration + 0.18 : baseDuration;

    this.entry = {
      active: true,
      phase: 'approach',
      defId,
      kind,
      mesh: opts.mesh || null,
      yaw,
      pos: _cloneVec(opts.pos),
      doorSide: pickedSide,
      slideAcross,
      rush,
      occupied: Boolean(opts.occupied),
      pullOutEmitted: false,
      trafficMesh: opts.trafficMesh || null,
      trafficIdx: Number(opts.trafficIdx ?? -1),
      trafficColor: opts.trafficColor || null,
      heatReported: Boolean(opts.heatReported),
      parkedRecord: opts.parkedRecord || null,
      startTime: Number(opts.now || 0),
      duration: Math.max(0.05, duration),
      style,
      healthOverride: opts.healthOverride != null ? opts.healthOverride : null,
      isPolice: Boolean(opts.isPolice),
      lawEvaluated: Boolean(opts.lawEvaluated),
      vehicleLabel: opts.vehicleLabel || 'VEHICLE',
    };
    return true;
  }

  cancelEntry() {
    if (!this.entry || !this.entry.active) return false;
    this.entry = {
      active: false, phase: null, defId: null, mesh: null, yaw: 0, pos: null,
      doorSide: 'driver', slideAcross: false, rush: false, occupied: false, pullOutEmitted: false,
      trafficMesh: null, trafficIdx: -1, trafficColor: null, heatReported: false, parkedRecord: null,
      kind: 'car', startTime: 0, duration: 0, style: 'door', healthOverride: null,
      isPolice: false, lawEvaluated: false, vehicleLabel: 'VEHICLE',
    };
    return true;
  }

  cancelExit() {
    if (!this.exit || !this.exit.active) return false;
    this.exit = {
      active: false, phase: null, defId: null, kind: 'car', mesh: null, yaw: 0,
      speed: 0, doorSide: 'driver', bail: false, startTime: 0, duration: 0, style: 'door',
    };
    return true;
  }

  isEntryActive() {
    return Boolean(this.entry && this.entry.active);
  }

  isAnyActive() {
    return Boolean((this.entry && this.entry.active) || (this.exit && this.exit.active));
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
      slideAcross: e.slideAcross,
      style: e.style,
      playerOffset: null,
      playerYaw: e.yaw,
      cameraTargetDist: null,
      hijack: e.occupied,
      pullOutTriggered: false,
      rush: e.rush,
      propSpinFactor: e.kind === 'plane' ? clamp(t * 0.65, 0, 1) : 0,
    };

    // Interrupt before seated: player moves away or taps vehicle key again
    // (only honoured during approach/enter, never mid-hijack pull-out).
    if ((e.phase === 'approach' || e.phase === 'enter') && !e.rush && !e.pullOutEmitted && inputMoving) {
      this.cancelEntry();
      return { active: false, complete: false, cancelled: true };
    }

    if (e.phase === 'approach') {
      out.doorAngle = this._easeDoor(t, 0, 1);
      if (e.style === 'door') {
        out.cameraTargetDist = lerp(7.8, 3.6, clamp(t * 1.5, 0, 1));
      } else if (e.style === 'wing-step') {
        out.cameraTargetDist = lerp(8.6, 5.2, clamp(t * 1.4, 0, 1));
      } else if (e.style === 'gunwale') {
        out.cameraTargetDist = lerp(8.2, 5.0, clamp(t * 1.4, 0, 1));
      }
      if (t >= 0.45) {
        e.phase = 'enter';
        e.startTime = now;
        e.duration = Math.max(0.2, e.duration * 0.5);
        // Trigger physical NPC pull-out right when door swings open on hijack
        if (e.occupied && !e.pullOutEmitted) {
          e.pullOutEmitted = true;
          out.pullOutTriggered = true;
        }
      }
      return out;
    }

    if (e.phase === 'enter') {
      out.doorAngle = this._easeDoor(1, 1, 1); // hold fully open
      const sideSign = e.doorSide === 'passenger' ? 1 : -1;
      if (e.style === 'door') {
        const lat = e.slideAcross ? lerp(sideSign * 1.65, -0.25, t) : lerp(sideSign * 1.55, -0.35, t);
        out.playerOffset = V3.set(lat, lerp(0, 0.05, t), lerp(0.2, -0.1, t));
        out.playerYaw = e.yaw + (e.slideAcross ? -Math.PI * 0.5 * (1 - t) : sideSign * -Math.PI * 0.35 * (1 - t));
      } else if (e.style === 'straddle') {
        // Leg-swing mounting arc for motorcycles
        out.playerOffset = V3.set(lerp(-1.1, 0, t), Math.sin(t * Math.PI) * 0.48 + lerp(0, 0.14, t), lerp(-0.2, -0.1, t));
        out.playerYaw = e.yaw;
      } else if (e.style === 'gunwale') {
        // Vault over boat gunwale onto the helm deck
        out.playerOffset = V3.set(lerp(-1.6, 0, t), Math.sin(t * Math.PI) * 0.62 + 0.42, lerp(0, -0.35, t));
        out.playerYaw = e.yaw;
      } else if (e.style === 'wing-step') {
        // Climb onto Sunbird float/wing step and duck into cabin
        out.playerOffset = V3.set(lerp(-2.2, 0, t), lerp(0.1, 1.38, Math.sin(t * Math.PI * 0.6)), lerp(0.2, 0.45, t));
        out.playerYaw = e.yaw;
      } else {
        // Open-cab low step (golf cart / convertibles)
        out.playerOffset = V3.set(lerp(-1.15, -0.18, t), Math.sin(t * Math.PI) * 0.22, lerp(0.1, -0.1, t));
        out.playerYaw = e.yaw;
      }
      if (e.kind === 'plane') out.propSpinFactor = lerp(0.25, 0.72, t);
      if (t >= 1.0) {
        e.phase = 'seated';
        e.startTime = now;
        e.duration = e.occupied ? 0.32 : (e.kind === 'plane' ? 0.42 : 0.32);
      }
      return out;
    }

    if (e.phase === 'seated') {
      // Door latches, engine ignition rumble / prop spin-up, then handoff.
      out.doorAngle = this._easeDoor(clamp(t * 2, 0, 1), 1, 0);
      out.cameraTargetDist = e.kind === 'plane'
        ? lerp(5.2, 13.5, clamp(t * 1.5, 0, 1))
        : (e.kind === 'boat' ? lerp(5.0, 9.2, clamp(t * 1.6, 0, 1)) : lerp(3.6, 7.8, clamp(t * 1.75, 0, 1)));
      if (e.kind === 'plane') out.propSpinFactor = lerp(0.72, 1.0, t);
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
          isPolice: e.isPolice,
          doorSide: e.doorSide,
          slideAcross: e.slideAcross,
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
   * Begin exiting the vehicle/boat/plane. Above BAIL_SPEED_THRESHOLD m/s triggers
   * a shoulder-roll / water bailout.
   */
  beginExit(opts = {}) {
    if (this.exit.active) return false;
    if (this.entry && this.entry.active) this.cancelEntry();

    const defId = opts.defId || 'vehicle.coupe';
    const kind = opts.kind || 'car';
    const def = opts.def || null;
    const defaultStyle = kind === 'boat' ? 'gunwale' : (kind === 'plane' ? 'wing-step' : 'door');
    const meta = opts.entryMeta || (def && def.entry) || {
      transitionStyle: defaultStyle,
      doorSide: 'driver',
      doorSwingRad: kind === 'car' ? 1.5 : 0,
      entryDuration: 0.8,
      rushDuration: 0.45,
      exitDuration: STYLE_EXIT_DURATION[defaultStyle] || 0.5,
    };
    const style = meta.transitionStyle || defaultStyle;
    const speed = Number(opts.speed || 0);
    const bail = kind === 'car' ? speed > BAIL_SPEED_THRESHOLD : Boolean(opts.bail);
    const doorSide = opts.doorSide || this._pickExitSide(opts.mesh, opts.yaw);

    this.exit = {
      active: true,
      phase: bail ? 'bail' : 'check',
      defId,
      kind,
      mesh: opts.mesh || null,
      yaw: Number(opts.yaw || 0),
      speed,
      doorSide,
      bail,
      startTime: Number(opts.now || 0),
      duration: bail ? 0.5 : (meta.exitDuration || STYLE_EXIT_DURATION[style] || 0.5),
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
      // Respect a previously picked valid doorSide if non-default, otherwise verify clearance.
      if (x.kind === 'car') {
        x.doorSide = this._pickExitSide(x.mesh, x.yaw);
      }
      out.doorSide = x.doorSide;
      x.phase = x.bail ? 'bail' : 'step';
      x.startTime = now;
      return out;
    }

    if (x.phase === 'step') {
      out.doorAngle = this._easeDoor(t, 0, 1);
      if (t >= 1.0) {
        x.phase = 'complete';
        out.complete = true;
        out.completeOpts = { bail: false, doorSide: x.doorSide, yaw: x.yaw };
      }
      return out;
    }

    if (x.phase === 'bail') {
      out.doorAngle = this._easeDoor(clamp(t * 1.5, 0, 1), 0, 1);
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
    const s = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    return lerp(from, to, clamp(s, 0, 1));
  }

  /**
   * Check driver-side then passenger-side exit clearance (inside WORLD_BOUNDS,
   * clear of walls and deep water). Driver side preferred; passenger side
   * fallback when driver is blocked by walls, railings, or deep water.
   */
  _pickExitSide(mesh, yaw) {
    const cfg = MOVEMENT_CONFIG.vehicle;
    const sOff = cfg.exitSideOffset || 2.15;
    _sideScratch.set(Math.cos(yaw), 0, -Math.sin(yaw));
    _fwdScratch.set(Math.sin(yaw), 0, Math.cos(yaw));
    const baseX = mesh && mesh.position ? Number(mesh.position.x) || 0 : 0;
    const baseZ = mesh && mesh.position ? Number(mesh.position.z) || 0 : 0;
    const sides = [
      { id: 'driver', sx: -sOff, fz: 0 },
      { id: 'passenger', sx: sOff, fz: 0 },
    ];
    for (let i = 0; i < sides.length; i++) {
      const s = sides[i];
      const px = baseX + _sideScratch.x * s.sx + _fwdScratch.x * s.fz;
      const pz = baseZ + _sideScratch.z * s.sx + _fwdScratch.z * s.fz;
      if (px < WORLD_BOUNDS.minX + 1 || px > WORLD_BOUNDS.maxX - 1 || pz < WORLD_BOUNDS.minZ + 1 || pz > WORLD_BOUNDS.maxZ - 1) {
        continue;
      }
      const py = this.worldBuilder && typeof this.worldBuilder.groundHeightAt === 'function'
        ? this.worldBuilder.groundHeightAt(px, pz)
        : 0;
      _testScratch.set(px, py, pz);
      const blocked = this.worldBuilder && this.worldBuilder.collidesWithBuildings &&
        this.worldBuilder.collidesWithBuildings(_testScratch, 0.55, { allowWater: false, y: py });
      const deepWater = this.worldBuilder && this.worldBuilder.getWaterDepthAt &&
        this.worldBuilder.getWaterDepthAt(px, pz) > 0.65;
      if (!blocked && !deepWater) return s.id;
    }
    return 'driver';
  }

  dispose() {
    this.cancelEntry();
    this.cancelExit();
  }
}

export { BAIL_SPEED_THRESHOLD, STYLE_ENTRY_DURATION, STYLE_EXIT_DURATION, HIJACK_ENTRY_DURATION };

