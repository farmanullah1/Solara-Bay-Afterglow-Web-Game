import * as THREE from 'three';
import { clamp, lerp } from '../engine/Time.js';
import { COLLISION_LAYERS } from '../engine/PhysicsWorld.js';

const DEFAULT_SUSPENSION = {
  restLength: 0.58,
  stiffness: 36.0,
  dampingCompression: 4.4,
  dampingRebound: 5.4,
  antiRollStiffness: 14.0,
  lateralGrip: 7.8,
  driftGrip: 2.1,
  wheelRadius: 0.42,
  halfTrack: 1.05,
  halfWheelbase: 1.30,
  maxPitchRad: 0.09,
  maxRollRad: 0.13,
};

const _rayOrigin = new THREE.Vector3();
const _rayDir = { x: 0, y: -1, z: 0 };

/**
 * Resolve which stunt ramp a landing corresponds to, preferring the ramp
 * recorded at launch over a landing proximity heuristic.
 */
export function resolveStuntLandingRamp(ramps, state, landingPos, fallbackMaxDist = 28) {
  if (!Array.isArray(ramps) || ramps.length === 0) return null;
  if (state?.lastLaunchRampId) {
    const launched = ramps.find((r) => r.id === state.lastLaunchRampId);
    if (launched) return launched;
  }
  if (!landingPos) return null;
  if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
    console.warn('Stunt ramp resolution fell back to landing proximity heuristic (lastLaunchRampId missing)');
  }
  let best = null;
  let bestDist = fallbackMaxDist;
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const d = Math.hypot(landingPos.x - r.x, landingPos.z - r.z);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

/**
 * Authoritative Vertical & Suspension Physics Solver (complementary to VehicleController).
 *
 * Physics Division of Responsibilities:
 * - VehicleController (src/actors/CharacterController.js) owns horizontal planar kinematics:
 *   throttle, multi-gear torque, braking, handbrake drift slip, yaw steering, and wall/prop impacts.
 * - RaycastVehicleController (this module) owns 4-wheel ground sampling (Rapier rays + analytic
 *   groundHeightAt + stunt ramps), spring-damper compression, anti-roll bars, stunt ramp lip launch
 *   attribution, chassis Y integration, and pitch/roll targets (gated by VehicleController.flags.useRaycastVehicle).
 */
export class RaycastVehicleController {
  constructor(vehicleDef, worldBuilder, physics = null) {
    this.def = vehicleDef || {};
    this.suspension = { ...DEFAULT_SUSPENSION, ...(this.def.suspension || {}) };
    this.worldBuilder = worldBuilder;
    this.physics = physics;

    // Wheel order: 0=FL, 1=FR, 2=RL, 3=RR
    this.wheelStates = [
      { id: 'FL', sx: -1, sz: 1, grounded: true, compression: 0.15, prevCompression: 0.15, springForce: 0, antiRollForce: 0, groundY: 0 },
      { id: 'FR', sx: 1, sz: 1, grounded: true, compression: 0.15, prevCompression: 0.15, springForce: 0, antiRollForce: 0, groundY: 0 },
      { id: 'RL', sx: -1, sz: -1, grounded: true, compression: 0.15, prevCompression: 0.15, springForce: 0, antiRollForce: 0, groundY: 0 },
      { id: 'RR', sx: 1, sz: -1, grounded: true, compression: 0.15, prevCompression: 0.15, springForce: 0, antiRollForce: 0, groundY: 0 },
    ];
    this.groundedWheels = 4;
    this.raycastSuspended = true;
  }

  _sampleWheelGround(wx, wy, wz) {
    const rest = this.suspension.restLength;
    const radius = this.suspension.wheelRadius;
    const castTop = wy + rest + 0.35;
    const maxLen = rest + radius + 0.65;

    let groundY = 0;
    if (this.physics && this.physics.isWasmReady()) {
      _rayOrigin.set(wx, castTop, wz);
      const hit = this.physics.castRay(
        _rayOrigin,
        _rayDir,
        maxLen,
        COLLISION_LAYERS.WORLD_STATIC | COLLISION_LAYERS.PROPS,
      );
      if (hit) {
        groundY = hit.point.y;
      }
    }

    if (this.worldBuilder && typeof this.worldBuilder.groundHeightAt === 'function') {
      const analyticY = this.worldBuilder.groundHeightAt(wx, wz);
      if (analyticY > groundY) groundY = analyticY;
    }

    if (this.worldBuilder && typeof this.worldBuilder.getStuntRamps === 'function') {
      const ramps = this.worldBuilder.getStuntRamps() || [];
      for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        const dx = wx - r.x;
        const dz = wz - r.z;
        if (Math.abs(dx) < r.hx && Math.abs(dz) < r.hz) {
          const t = clamp((dz + r.hz) / (r.hz * 2), 0, 1);
          const rampH = t * r.height;
          if (rampH > groundY) groundY = rampH;
        }
      }
    }

    return groundY;
  }

  /**
   * Solve 4-wheel suspension rays, spring/damper forces, and front/rear anti-roll bars.
   * Updates `chassisPos.y`, `state.verticalVel`, `state.airborne`, pitch/roll targets,
   * and returns aggregate suspension grip factor.
   */
  stepSuspension(dt, chassisPos, yaw, state, accelDelta, lateralSpeed) {
    const safeDt = clamp(dt || 1 / 60, 0.001, 0.05);
    const s = this.suspension;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const rightX = cosY;
    const rightZ = -sinY;
    const fwdX = sinY;
    const fwdZ = cosY;

    const mass = Math.max(0.5, this.def.mass || 1.0);
    const gravity = 22.0;

    let groundedCount = 0;
    let totalSuspensionForce = 0;
    let avgGroundY = 0;

    for (let i = 0; i < 4; i++) {
      const w = this.wheelStates[i];
      const wx = chassisPos.x + rightX * (w.sx * s.halfTrack) + fwdX * (w.sz * s.halfWheelbase);
      const wz = chassisPos.z + rightZ * (w.sx * s.halfTrack) + fwdZ * (w.sz * s.halfWheelbase);
      const groundY = this._sampleWheelGround(wx, chassisPos.y, wz);
      w.groundY = groundY;

      const anchorHeightAboveGround = (chassisPos.y + s.restLength * 0.65) - groundY;
      const distToGround = anchorHeightAboveGround - s.wheelRadius;

      w.prevCompression = w.compression;
      if (distToGround <= s.restLength) {
        w.grounded = true;
        groundedCount++;
        avgGroundY += groundY;
        const comp = clamp((s.restLength - distToGround) / Math.max(0.1, s.restLength), 0, 1.35);
        w.compression = comp;
        const compVel = (comp - w.prevCompression) / safeDt;
        const damper = compVel >= 0 ? s.dampingCompression : s.dampingRebound;
        const force = Math.max(0, comp * s.stiffness + compVel * damper);
        w.springForce = force;
        totalSuspensionForce += force;
      } else {
        w.grounded = false;
        w.compression = 0;
        w.springForce = 0;
      }
    }

    // Anti-roll bars on front (FL/FR) and rear (RL/RR) axles resist body roll
    const applyAntiRoll = (left, right) => {
      const diff = left.compression - right.compression;
      const antiRollForce = diff * s.antiRollStiffness;
      left.antiRollForce = -antiRollForce;
      right.antiRollForce = antiRollForce;
      if (left.grounded) left.springForce = Math.max(0, left.springForce + antiRollForce);
      if (right.grounded) right.springForce = Math.max(0, right.springForce - antiRollForce);
    };
    applyAntiRoll(this.wheelStates[0], this.wheelStates[1]);
    applyAntiRoll(this.wheelStates[2], this.wheelStates[3]);

    this.groundedWheels = groundedCount;
    const meanGroundY = groundedCount > 0 ? avgGroundY / groundedCount : 0;

    // Launch over ramp lip if traveling fast near ramp top
    if (this.worldBuilder && typeof this.worldBuilder.getStuntRamps === 'function') {
      const ramps = this.worldBuilder.getStuntRamps() || [];
      for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        const dx = chassisPos.x - r.x;
        const dz = chassisPos.z - r.z;
        if (Math.abs(dx) < r.hx && Math.abs(dz) < r.hz) {
          const t = clamp((dz + r.hz) / (r.hz * 2), 0, 1);
          if (t > 0.78 && Math.abs(state.velocity) > 13 && !state.airborne) {
            state.verticalVel = Math.min(13, Math.abs(state.velocity) * 0.42);
            state.airborne = true;
            state.airTime = 0;
            state.lastLaunchRampId = r.id || null;
            break;
          }
        }
      }
    }

    // Vertical suspension spring-damper integration
    if (state.airborne || groundedCount === 0) {
      state.airborne = true;
      state.airTime += safeDt;
      state.verticalVel = clamp(state.verticalVel - gravity * safeDt, -34, 18);
      chassisPos.y += state.verticalVel * safeDt;
      if (groundedCount > 0 && chassisPos.y <= meanGroundY) {
        chassisPos.y = meanGroundY;
        if (state.airTime > 0.55) {
          state.lastStuntReward = Math.min(450, Math.round(state.airTime * 180));
        } else {
          state.lastLaunchRampId = null;
        }
        state.verticalVel = 0;
        state.airborne = false;
        state.airTime = 0;
      }
    } else {
      const netAccelY = (totalSuspensionForce / (mass * 4) - gravity) * 0.35;
      state.verticalVel = clamp(state.verticalVel + netAccelY * safeDt, -10, 10);
      chassisPos.y = lerp(chassisPos.y, meanGroundY, clamp(safeDt * 15, 0, 1));
      if (Math.abs(chassisPos.y - meanGroundY) < 0.01) {
        chassisPos.y = meanGroundY;
        state.verticalVel = 0;
      }
    }

    // Derive chassis pitch from front vs rear ground/compression + longitudinal acceleration
    const frontGround = (this.wheelStates[0].groundY + this.wheelStates[1].groundY) * 0.5;
    const rearGround = (this.wheelStates[2].groundY + this.wheelStates[3].groundY) * 0.5;
    const terrainPitch = -Math.atan2(frontGround - rearGround, s.halfWheelbase * 2);
    const accelPitch = clamp(-accelDelta * 0.0024, -s.maxPitchRad, s.maxPitchRad);
    const targetPitch = state.airborne
      ? clamp(-state.verticalVel * 0.025, -0.32, 0.25)
      : clamp(terrainPitch + accelPitch, -0.35, 0.35);

    // Derive chassis roll from lateral load transfer damped by anti-roll stiffness
    const antiRollDamp = 1 / (1 + s.antiRollStiffness * 0.035);
    const steerRoll = -state.steer * (Math.abs(state.velocity) / Math.max(1, this.def.maxSpeed || 40)) * s.maxRollRad * antiRollDamp;
    const targetRoll = clamp(steerRoll + lateralSpeed * 0.0075 * antiRollDamp, -s.maxRollRad, s.maxRollRad);

    return {
      groundedWheels: groundedCount,
      gripFactor: groundedCount > 0 ? clamp(groundedCount / 4, 0.35, 1.0) : 0.12,
      targetPitch,
      targetRoll,
    };
  }
}
