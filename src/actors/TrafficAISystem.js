import * as THREE from 'three';
import {
  buildRoadNetwork,
  junctionAhead,
  inJunction,
  lightAllowsLane,
  stopLinePos,
  wrapPosition,
} from '../world/RoadNetwork.js';
import { SpatialGrid2D } from '../engine/SpatialGrid.js';
import { SeededRandom, SIM_SEEDS } from '../engine/SeededRandom.js';
import { AI_STATES } from './AgentPerception.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class TrafficAISystem {
  constructor(worldBuilder = null, junctions = [], seed = SIM_SEEDS.traffic) {
    this.worldBuilder = worldBuilder;
    this.junctions = junctions;
    this.rng = new SeededRandom(seed);
    this.grid = new SpatialGrid2D(16);
    this._queryOut = [];
    this._pedQueryOut = [];
    this._honksScratch = [];
    this._tVelScratch = new THREE.Vector3();
    this._stopPosScratch = new THREE.Vector3();
    this.cars = [];
    this.lanes = buildRoadNetwork(252, 30, 6);
    this.protectedVehicles = new Map();
    this.metrics = {
      recoveries: 0,
      honks: 0,
      yields: 0,
      redStops: 0,
    };
  }

  spawn(count = 12, palette = [0x7396a6, 0xc6a16b, 0x5f6f87, 0xb9bab1, 0x3e796f]) {
    this.cars = [];
    const lanes = this.lanes.filter((l) => Math.abs(l.lane) <= 90);
    for (let i = 0; i < count; i++) {
      let lane = lanes[Math.floor(this.rng.next() * lanes.length)];
      let x = 0;
      let z = 0;
      let yaw = 0;
      for (let attempt = 0; attempt < 16; attempt++) {
        lane = lanes[Math.floor(this.rng.next() * lanes.length)];
        const t = this.rng.range(-108, 108);
        const lateral = lane.dir > 0 ? 3.2 : -3.2;
        if (lane.axis === 'x') {
          x = t;
          z = lane.lane + lateral;
          yaw = lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          x = lane.lane + lateral;
          z = t;
          yaw = lane.dir > 0 ? 0 : Math.PI;
        }
        if (!this.worldBuilder || !this.worldBuilder.collidesWithBuildings(v3(x, 0, z), 1.4)) break;
      }
      const baseSpeed = this.rng.range(5.5, 9.5);
      this.cars.push({
        id: `traffic.${i}`,
        index: i,
        position: v3(x, 0, z),
        axis: lane.axis,
        lane: lane.lane,
        dir: lane.dir,
        speed: baseSpeed,
        baseSpeed,
        yaw,
        color: palette[i % palette.length],
        targetAxis: lane.axis,
        targetLane: lane.lane,
        targetDir: lane.dir,
        targetPos: v3(
          lane.axis === 'x' ? x + lane.dir * 20 : x,
          0,
          lane.axis === 'z' ? z + lane.dir * 20 : z,
        ),
        state: AI_STATES.PATROL,
        crashTimer: 0,
        blockedTimer: 0,
        recoveryTimer: 0,
        honkCooldown: 0,
        hijacked: false,
        missionCritical: false,
        braking: false,
      });
    }
    this.rebuildGrid();
    return this.cars;
  }

  markMissionCritical(car, critical = true) {
    if (!car) return;
    car.missionCritical = Boolean(critical);
    if (critical) {
      this.protectedVehicles.set(car.id || `mission.car.${this.protectedVehicles.size}`, car);
    }
  }

  syncProtectedVehiclesToStore(offChunkStore, isAiActiveFn = null) {
    if (!offChunkStore) return;
    for (const [id, car] of this.protectedVehicles.entries()) {
      if (!car || !car.position) continue;
      const active = typeof isAiActiveFn === 'function' ? isAiActiveFn(car.position.x, car.position.z) : true;
      if (!active) {
        offChunkStore.setRecord(id, {
          type: 'mission_vehicle',
          x: car.position.x,
          z: car.position.z,
          yaw: car.yaw,
          axis: car.axis,
          lane: car.lane,
          dir: car.dir,
          speed: car.speed,
          missionCritical: true,
        });
      } else if (offChunkStore.hasRecord(id)) {
        const rec = offChunkStore.getRecord(id);
        if (rec) {
          car.position.set(rec.x, 0, rec.z);
          car.yaw = rec.yaw ?? car.yaw;
          car.axis = rec.axis ?? car.axis;
          car.lane = rec.lane ?? car.lane;
          car.dir = rec.dir ?? car.dir;
        }
        offChunkStore.removeRecord(id);
      }
    }
  }

  rebuildGrid() {
    this.grid.clear();
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (!c.hijacked) {
        this.grid.insert(c, c.position.x, c.position.z, 2.0);
      }
    }
  }

  _trySwitchPerpendicularLane(car) {
    const snapped = Math.round((car.axis === 'x' ? car.position.x : car.position.z) / 30) * 30;
    const clampedLane = Math.max(-90, Math.min(90, snapped));
    const newAxis = car.axis === 'x' ? 'z' : 'x';
    const newDir = this.rng.next() < 0.5 ? 1 : -1;
    const lateral = newDir > 0 ? 3.2 : -3.2;

    car.axis = newAxis;
    car.lane = clampedLane;
    car.dir = newDir;
    car.targetAxis = newAxis;
    car.targetLane = clampedLane;
    car.targetDir = newDir;

    if (newAxis === 'x') {
      car.position.z = clampedLane + lateral;
      car.yaw = newDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      car.position.x = clampedLane + lateral;
      car.yaw = newDir > 0 ? 0 : Math.PI;
    }
  }

  /**
   * Updates all traffic vehicles deterministically.
   * Returns { honks: Array<car> } for ambient audio triggers.
   */
  update(dt, {
    focusPos = null,
    inVehicle = false,
    playerCar = null,
    playerVelVec = null,
    playerMass = 1.2,
    physics = null,
    pedestrians = null,
    densityScale = 1.0,
    activeCount = null,
    onPlayerImpact = null,
    onHonk = null,
  } = {}) {
    const safeDt = Math.min(0.05, Math.max(0.0005, dt || 1 / 60));
    this.rebuildGrid();
    this.metrics.yields = 0;
    this.metrics.redStops = 0;
    const honks = this._honksScratch;
    honks.length = 0;

    const maxActive = activeCount !== null ? activeCount : this.cars.length;

    for (let i = 0; i < this.cars.length; i++) {
      const t = this.cars[i];
      if (t.hijacked || (!t.missionCritical && i >= maxActive)) continue;

      if (t.honkCooldown > 0) t.honkCooldown = Math.max(0, t.honkCooldown - safeDt);

      const baseTargetSpeed = (t.baseSpeed || 7.5) * Math.max(0.45, densityScale);
      let speed = baseTargetSpeed;
      let mustStop = false;
      let blockedByObstacle = false;
      t.braking = false;

      if (t.crashTimer > 0) {
        t.crashTimer -= safeDt;
        speed = -5.2;
        t.yaw += 1.15 * safeDt;
        t.state = AI_STATES.INVESTIGATE;
        if (t.crashTimer <= 0) {
          this._trySwitchPerpendicularLane(t);
          t.state = AI_STATES.PATROL;
        }
      } else if (t.recoveryTimer > 0) {
        t.recoveryTimer -= safeDt;
        speed = -4.2;
        t.state = AI_STATES.PATROL;
        if (t.recoveryTimer <= 0) {
          this._trySwitchPerpendicularLane(t);
          t.blockedTimer = 0;
        }
      } else {
        // Already inside the physical intersection asphalt (+/- 6.5m) -> clear through instead of freezing on yellow/red
        let currentlyInside = false;
        for (let jIdx = 0; jIdx < this.junctions.length; jIdx++) {
          const j = this.junctions[jIdx];
          if (Math.abs(t.position.x - j.x) < 6.5 && Math.abs(t.position.z - j.z) < 6.5) {
            currentlyInside = true;
            break;
          }
        }
        const ahead = !currentlyInside
          ? junctionAhead(t.position, t.dir, t, this.junctions, 28)
          : null;

        if (ahead) {
          const { junction, dist } = ahead;
          const lightAllows = lightAllowsLane(junction, t);
          if (!lightAllows && dist <= 13.5 && dist >= 6.5) {
            mustStop = true;
            this.metrics.redStops++;
          } else if (!lightAllows && dist < 18) {
            speed *= Math.max(0.25, (dist - 10) / 8);
          } else if (lightAllows && dist < 12) {
            speed *= Math.max(0.65, Math.min(1, dist / 12));
          }
        }

        // Player obstacle / yield detection + ambient honk
        if (focusPos && !mustStop) {
          const fwdDist = t.axis === 'x'
            ? (focusPos.x - t.position.x) * t.dir
            : (focusPos.z - t.position.z) * t.dir;
          const lateralDist = t.axis === 'x'
            ? Math.abs(focusPos.z - t.position.z)
            : Math.abs(focusPos.x - t.position.x);

          if (fwdDist > 0 && fwdDist < 14 && lateralDist < 4.4) {
            this.metrics.yields++;
            if (fwdDist < 6.8) {
              speed = 0;
              blockedByObstacle = true;
              t.braking = true;
            } else {
              speed *= 0.35;
              t.braking = true;
            }
            if (t.honkCooldown <= 0 && fwdDist < 11) {
              t.honkCooldown = 4.5;
              this.metrics.honks++;
              honks.push(t);
              if (typeof onHonk === 'function') onHonk(t);
            }
          }
        }

        // Spatial-grid neighbor traffic detection ahead along lane
        const nearCars = this.grid.queryRadius(t.position.x, t.position.z, 11.5, this._queryOut);
        for (let j = 0; j < nearCars.length; j++) {
          const other = nearCars[j];
          if (other === t) continue;
          const fwd = t.axis === 'x'
            ? (other.position.x - t.position.x) * t.dir
            : (other.position.z - t.position.z) * t.dir;
          const lat = t.axis === 'x'
            ? Math.abs(other.position.z - t.position.z)
            : Math.abs(other.position.x - t.position.x);
          if (fwd > 0 && fwd < 10.5 && lat < 2.6) {
            this.metrics.yields++;
            if (fwd < 5.6) {
              speed = 0;
              blockedByObstacle = true;
              t.braking = true;
            } else {
              speed = Math.min(speed, other.speed * 0.8);
              t.braking = true;
            }
          }
        }

        // Near pedestrian obstacle check (never run over pedestrians at intersections)
        if (pedestrians && typeof pedestrians.queryNearby === 'function' && !mustStop) {
          const nearPeds = pedestrians.queryNearby(
            t.position.x + Math.sin(t.yaw) * 4.5,
            t.position.z + Math.cos(t.yaw) * 4.5,
            3.2,
            this._pedQueryOut,
          );
          let pedInPath = false;
          for (let pIdx = 0; pIdx < nearPeds.length; pIdx++) {
            if (!nearPeds[pIdx].dead) { pedInPath = true; break; }
          }
          if (pedInPath) {
            speed = 0;
            blockedByObstacle = true;
            t.braking = true;
          }
        }

        if (mustStop) {
          speed = 0;
          t.braking = true;
          t.state = AI_STATES.IDLE;
          t.blockedTimer = 0;
          if (ahead) {
            const stopPos = stopLinePos(t.position, ahead.junction, t, t.dir, this._stopPosScratch);
            const dx2 = stopPos.x - t.position.x;
            const dz2 = stopPos.z - t.position.z;
            if (Math.hypot(dx2, dz2) > 1.2) {
              const targetYaw = t.axis === 'x' ? (t.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (t.dir > 0 ? 0 : Math.PI);
              let diff = targetYaw - t.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              t.yaw += diff * safeDt * 2.5;
            }
          }
        } else if (blockedByObstacle || speed < 0.35) {
          t.state = AI_STATES.IDLE;
          t.blockedTimer += safeDt;
          if (t.blockedTimer >= 2.6) {
            // Deadlock recovery: reverse slightly & swap onto perpendicular clear lane
            t.recoveryTimer = 0.75;
            t.blockedTimer = 0;
            this.metrics.recoveries++;
          }
        } else {
          t.state = AI_STATES.PATROL;
          t.blockedTimer = 0;
          // Align smoothly to lane heading
          const laneYaw = t.axis === 'x' ? (t.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (t.dir > 0 ? 0 : Math.PI);
          let diff = laneYaw - t.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          t.yaw += diff * Math.min(1, safeDt * 4.5);
          // Re-center laterally in lane
          const lateral = t.dir > 0 ? 3.2 : -3.2;
          if (t.axis === 'x') t.position.z += (t.lane + lateral - t.position.z) * Math.min(1, safeDt * 2.5);
          else t.position.x += (t.lane + lateral - t.position.x) * Math.min(1, safeDt * 2.5);
        }
      }

      t.speed = speed;
      if (t.axis === 'x') t.position.x += speed * t.dir * safeDt;
      else t.position.z += speed * t.dir * safeDt;
      wrapPosition(t.position, t, 236);
      t.position.y = 0;

      if (t.targetPos) {
        t.targetPos.set(
          t.position.x + (t.axis === 'x' ? t.dir * 16 : 0),
          0,
          t.position.z + (t.axis === 'z' ? t.dir * 16 : 0),
        );
      }

      if (t.crashTimer <= 0 && t.recoveryTimer <= 0 && this.worldBuilder && this.worldBuilder.collidesWithBuildings(t.position, 1.25)) {
        t.crashTimer = 1.2;
        this.metrics.recoveries++;
      }

      // Momentum impulse vs player vehicle
      if (inVehicle && physics && playerCar && playerVelVec) {
        const tVel = this._tVelScratch.set(t.axis === 'x' ? t.speed * t.dir : 0, 0, t.axis === 'z' ? t.speed * t.dir : 0);
        const impact = physics.resolveCircleImpulse(
          playerCar.position, playerVelVec, playerMass, 1.55,
          t.position, tVel, 1.1, 1.55, 0.45,
        );
        if (impact > 0) {
          t.crashTimer = 2.0;
          t.speed = Math.hypot(tVel.x, tVel.z) * 0.5;
          if (typeof onPlayerImpact === 'function') onPlayerImpact(impact, t);
        }
      }
    }

    return { honks };
  }

  getCars() { return this.cars; }

  getDebugSummary() {
    const counts = { patrol: 0, idle: 0, investigate: 0, hijacked: 0 };
    for (const c of this.cars) {
      if (c.hijacked) { counts.hijacked++; continue; }
      const s = c.state || AI_STATES.PATROL;
      counts[s] = (counts[s] || 0) + 1;
    }
    return { counts, metrics: { ...this.metrics } };
  }
}
