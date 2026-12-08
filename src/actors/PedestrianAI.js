import * as THREE from 'three';
import { SeededRandom, SIM_SEEDS } from '../engine/SeededRandom.js';
import { SpatialGrid2D } from '../engine/SpatialGrid.js';

const v3v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const STATE_IDLE = 'idle';
const STATE_WALK = 'walk';
const STATE_FLEE = 'flee';
const STATE_CROSS = 'cross';

const SIDEWALK_POINTS = [
  { x: -112, z: -100 }, { x: -112, z: -70 }, { x: -112, z: -40 }, { x: -112, z: -10 },
  { x: -112, z: 20 }, { x: -112, z: 50 }, { x: -112, z: 80 },
  { x: -90, z: 112 }, { x: -60, z: 112 }, { x: -30, z: 112 }, { x: 0, z: 112 },
  { x: 30, z: 112 }, { x: 60, z: 112 }, { x: 90, z: 112 },
  { x: 112, z: 90 }, { x: 112, z: 60 }, { x: 112, z: 30 }, { x: 112, z: 0 },
  { x: 112, z: -30 }, { x: 112, z: -60 }, { x: 112, z: -90 },
  { x: 90, z: -112 }, { x: 60, z: -112 }, { x: 30, z: -112 }, { x: 0, z: -112 },
  { x: -30, z: -112 }, { x: -60, z: -112 }, { x: -90, z: -112 },
];

const CROSSWALKS = [
  { a: { x: -90, z: 112 }, b: { x: -90, z: 90 } },
  { a: { x: 30, z: 112 }, b: { x: 30, z: 90 } },
  { a: { x: 112, z: 60 }, b: { x: 90, z: 60 } },
  { a: { x: 112, z: 0 }, b: { x: 90, z: 0 } },
  { a: { x: 30, z: -112 }, b: { x: 30, z: -90 } },
];

export class PedestrianAI {
  constructor(worldBuilder, junctions = [], seed = SIM_SEEDS.pedestrians) {
    this.worldBuilder = worldBuilder;
    this.junctions = junctions;
    this.npcs = [];
    this.tempVec = new THREE.Vector3();
    this.groupPairs = new Map();
    this.rng = new SeededRandom(seed);
    this.spatialGrid = new SpatialGrid2D(18);
    this._tickCount = 0;
    this._queryScratch = [];
    this.lodMetrics = { near: 0, mid: 0, far: 0, skippedUpdates: 0 };
  }

  _rand(min = 0, max = 1) {
    return this.rng.range(min, max);
  }

  spawn(count) {
    this.npcs = [];
    this.groupPairs.clear();
    for (let i = 0; i < count; i++) {
      this.npcs.push(this.createNPC(i));
    }
    for (let i = 0; i < this.npcs.length - 1; i += 2) {
      if (this.rng.next() < 0.4) {
        this.groupPairs.set(i, i + 1);
        this.groupPairs.set(i + 1, i);
        this.npcs[i].groupPartner = i + 1;
        this.npcs[i + 1].groupPartner = i;
      }
    }
    this.rebuildGrid();
    return this.npcs;
  }

  createNPC(index) {
    let x = 0, z = 0, attempts = 0;
    if (SIDEWALK_POINTS.length > 0 && this.rng.next() < 0.7) {
      const sp = SIDEWALK_POINTS[Math.floor(this.rng.next() * SIDEWALK_POINTS.length)];
      x = sp.x + this._rand(-2, 2);
      z = sp.z + this._rand(-2, 2);
    } else {
      do {
        x = this._rand(-72, 85);
        z = this._rand(-100, 100);
        attempts++;
      } while (this.worldBuilder && this.worldBuilder.collidesWithBuildings(v3v(x, 0, z), 0.8) && attempts < 60);
    }
    return {
      index,
      position: v3v(x, 0, z),
      direction: this._rand(0, Math.PI * 2),
      speed: this._rand(0.35, 1.1),
      change: this._rand(2.5, 6),
      phase: this._rand(0, 6),
      state: STATE_IDLE,
      stateTimer: this._rand(2, 6),
      fleeFrom: null,
      homeX: x,
      homeZ: z,
      targetSidewalk: null,
      isCrossing: false,
      dead: false,
      lodTier: 'near',
      accumulatedDt: 0,
      groupPartner: this.groupPairs.has(index) ? this.groupPairs.get(index) : -1,
    };
  }

  rebuildGrid() {
    this.spatialGrid.clear();
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.dead) {
        this.spatialGrid.insert(npc, npc.position.x, npc.position.z, 0.5);
      }
    }
  }

  queryNearby(x, z, radius, out = []) {
    return this.spatialGrid.queryRadius(x, z, radius, out);
  }

  update(dt, gameSeconds, focusPos, playerSpeed) {
    const safeDt = Math.min(0.05, Math.max(0.0005, dt || 1 / 60));
    this._tickCount++;
    this.rebuildGrid();

    const hour = (gameSeconds / 3600) % 24;
    const isNight = hour < 6 || hour > 20;

    this.lodMetrics.near = 0;
    this.lodMetrics.mid = 0;
    this.lodMetrics.far = 0;

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (npc.dead) continue;

      const distSq = focusPos
        ? (npc.position.x - focusPos.x) ** 2 + (npc.position.z - focusPos.z) ** 2
        : 0;

      // Distance-based LOD scheduling & simplified collision/decision logic
      let lodTier = 'near';
      let stride = 1;
      if (distSq >= 95 * 95) {
        lodTier = 'far';
        stride = 8;
        this.lodMetrics.far++;
      } else if (distSq >= 45 * 45) {
        lodTier = 'mid';
        stride = 3;
        this.lodMetrics.mid++;
      } else {
        this.lodMetrics.near++;
      }
      npc.lodTier = lodTier;
      npc.accumulatedDt += safeDt;

      if (stride > 1 && (this._tickCount % stride) !== (i % stride)) {
        this.lodMetrics.skippedUpdates++;
        continue;
      }

      const stepDt = Math.min(0.2, npc.accumulatedDt);
      npc.accumulatedDt = 0;

      if (lodTier === 'far') {
        // Distant agents: simplified walk/idle toggle without expensive building collision or neighbor separation
        npc.stateTimer -= stepDt;
        if (npc.stateTimer <= 0) {
          npc.state = isNight || this.rng.next() < 0.45 ? STATE_IDLE : STATE_WALK;
          npc.stateTimer = this._rand(4, 10);
          if (npc.state === STATE_WALK) npc.direction = this._rand(0, Math.PI * 2);
        }
        if (npc.state === STATE_WALK) {
          const sp = Math.max(0.6, npc.speed || 0.8);
          const nx = npc.position.x + Math.sin(npc.direction) * sp * stepDt;
          const nz = npc.position.z + Math.cos(npc.direction) * sp * stepDt;
          if (Math.abs(nx) < 112 && Math.abs(nz) < 112) {
            npc.position.x = nx;
            npc.position.z = nz;
          } else {
            npc.direction += Math.PI;
          }
        }
        npc.phase += stepDt * 4;
        continue;
      }

      // Near & mid-range local separation via SpatialGrid2D (never N^2)
      if (lodTier === 'near') {
        const neighbors = this.spatialGrid.queryRadius(npc.position.x, npc.position.z, 1.4, this._queryScratch);
        for (let k = 0; k < neighbors.length; k++) {
          const other = neighbors[k];
          if (other === npc) continue;
          const dx = npc.position.x - other.position.x;
          const dz = npc.position.z - other.position.z;
          const d2 = dx * dx + dz * dz;
          if (d2 > 0.0001 && d2 < 0.85 * 0.85) {
            const d = Math.sqrt(d2);
            npc.position.x += (dx / d) * 0.6 * stepDt;
            npc.position.z += (dz / d) * 0.6 * stepDt;
          }
        }
      }

      if (npc.groupPartner >= 0 && npc.groupPartner < this.npcs.length) {
        const partner = this.npcs[npc.groupPartner];
        if (!partner.dead) {
          const pd = npc.position.distanceTo(partner.position);
          if (pd < 15 && npc.state !== STATE_FLEE && partner.state !== STATE_FLEE && pd > 4) {
            this.tempVec.subVectors(partner.position, npc.position).normalize();
            npc.direction = Math.atan2(this.tempVec.x, this.tempVec.z);
            npc.state = STATE_WALK;
            npc.speed = 1.0;
            this.updateMovement(npc, stepDt, lodTier === 'near');
            npc.phase += stepDt * 5;
            continue;
          }
        }
      }

      if (focusPos && npc.state !== STATE_FLEE && distSq < 12 * 12 && playerSpeed > 6) {
        npc.state = STATE_FLEE;
        npc.stateTimer = this._rand(4, 8);
        npc.fleeFrom = focusPos.clone();
        npc.targetSidewalk = null;
      }

      npc.stateTimer -= stepDt;

      if (npc.state === STATE_FLEE) {
        this.updateFlee(npc, stepDt);
        if (npc.stateTimer <= 0) {
          npc.state = STATE_IDLE;
          npc.stateTimer = this._rand(2, 5);
          npc.fleeFrom = null;
        }
        npc.phase += stepDt * 5;
        continue;
      }

      if (npc.stateTimer <= 0) {
        if (isNight) {
          npc.state = STATE_IDLE;
          npc.stateTimer = this._rand(3, 7);
          npc.targetSidewalk = null;
        } else {
          const roll = this.rng.next();
          if (roll < 0.5) {
            npc.state = STATE_WALK;
            npc.stateTimer = this._rand(4, 10);
            this.pickSidewalkTarget(npc);
          } else if (roll < 0.75) {
            npc.state = STATE_IDLE;
            npc.stateTimer = this._rand(3, 7);
            npc.targetSidewalk = null;
          } else {
            npc.state = STATE_CROSS;
            npc.stateTimer = this._rand(5, 10);
            this.pickCrosswalkTarget(npc);
          }
        }
      }

      if (npc.state === STATE_IDLE) {
        npc.speed = 0;
        npc.direction += Math.sin(npc.phase) * 0.02;
      } else if (npc.state === STATE_WALK) {
        this.updateMovement(npc, stepDt, lodTier === 'near');
      } else if (npc.state === STATE_CROSS) {
        this.updateCrossing(npc, stepDt);
      }
      npc.phase += stepDt * 5;
    }
  }

  pickSidewalkTarget(npc) {
    if (SIDEWALK_POINTS.length === 0) return;
    const candidates = SIDEWALK_POINTS.filter(sp => {
      const d = Math.hypot(npc.position.x - sp.x, npc.position.z - sp.z);
      return d > 8 && d < 60;
    });
    if (candidates.length > 0) {
      const target = candidates[Math.floor(this.rng.next() * candidates.length)];
      npc.targetSidewalk = { x: target.x, z: target.z };
      npc.direction = Math.atan2(target.x - npc.position.x, target.z - npc.position.z);
    } else {
      npc.direction = this._rand(0, Math.PI * 2);
    }
  }

  pickCrosswalkTarget(npc) {
    if (CROSSWALKS.length === 0) {
      npc.state = STATE_IDLE;
      npc.stateTimer = this._rand(2, 5);
      return;
    }
    const cw = CROSSWALKS[Math.floor(this.rng.next() * CROSSWALKS.length)];
    const da = Math.hypot(npc.position.x - cw.a.x, npc.position.z - cw.a.z);
    const db = Math.hypot(npc.position.x - cw.b.x, npc.position.z - cw.b.z);
    const start = da < db ? cw.a : cw.b;
    const end = da < db ? cw.b : cw.a;
    npc.targetSidewalk = { x: start.x, z: start.z };
    npc.crosswalkEnd = { x: end.x, z: end.z };
    npc.direction = Math.atan2(start.x - npc.position.x, start.z - npc.position.z);
    npc.isCrossing = false;
  }

  updateMovement(npc, dt, checkBuildings = true) {
    if (npc.state === STATE_IDLE) {
      npc.speed = 0;
      return;
    }
    const speed = npc.state === STATE_WALK ? Math.max(0.45, npc.speed) : 1.0;
    const dx = Math.sin(npc.direction) * speed * dt;
    const dz = Math.cos(npc.direction) * speed * dt;
    const next = v3v(npc.position.x + dx, npc.position.y, npc.position.z + dz);

    if (npc.targetSidewalk) {
      const d = Math.hypot(next.x - npc.targetSidewalk.x, next.z - npc.targetSidewalk.z);
      if (d < 2) {
        npc.state = STATE_IDLE;
        npc.stateTimer = this._rand(2, 6);
        npc.targetSidewalk = null;
        npc.speed = 0;
        return;
      }
    }

    const blocked = (checkBuildings && this.worldBuilder && this.worldBuilder.collidesWithBuildings(next, 0.45)) ||
      Math.abs(next.x) > 112 || Math.abs(next.z) > 112;
    if (blocked) {
      npc.direction += Math.PI * this._rand(0.65, 1.35);
    } else {
      npc.position.copy(next);
    }
  }

  updateCrossing(npc, dt) {
    const target = npc.isCrossing ? npc.crosswalkEnd : npc.targetSidewalk;
    if (!target) {
      npc.state = STATE_IDLE;
      npc.stateTimer = this._rand(2, 5);
      return;
    }

    const dx = Math.sin(npc.direction) * 1.0 * dt;
    const dz = Math.cos(npc.direction) * 1.0 * dt;
    const next = v3v(npc.position.x + dx, npc.position.y, npc.position.z + dz);
    const d = Math.hypot(next.x - target.x, next.z - target.z);

    if (d < 1.5) {
      if (!npc.isCrossing) {
        npc.isCrossing = true;
        npc.direction = Math.atan2(npc.crosswalkEnd.x - npc.position.x, npc.crosswalkEnd.z - npc.position.z);
      } else {
        npc.state = STATE_IDLE;
        npc.stateTimer = this._rand(3, 7);
        npc.targetSidewalk = null;
        npc.crosswalkEnd = null;
        npc.isCrossing = false;
      }
      return;
    }

    if (this.worldBuilder && this.worldBuilder.collidesWithBuildings(next, 0.45)) {
      npc.state = STATE_IDLE;
      npc.stateTimer = this._rand(2, 5);
      npc.targetSidewalk = null;
      npc.crosswalkEnd = null;
      npc.isCrossing = false;
      return;
    }

    npc.position.copy(next);
  }

  updateFlee(npc, dt) {
    if (!npc.fleeFrom) return;
    const away = v3v(npc.position.x - npc.fleeFrom.x, 0, npc.position.z - npc.fleeFrom.z).normalize();
    npc.speed = 1.8;
    const dx = away.x * npc.speed * dt;
    const dz = away.z * npc.speed * dt;
    const next = v3v(npc.position.x + dx, npc.position.y, npc.position.z + dz);
    if (!this.worldBuilder || !this.worldBuilder.collidesWithBuildings(next, 0.45)) {
      npc.position.copy(next);
    } else {
      npc.direction = Math.atan2(away.x, away.z);
    }
    npc.direction = Math.atan2(away.x, away.z);
  }

  getNPCs() { return this.npcs; }
}

export { STATE_IDLE, STATE_WALK, STATE_FLEE, STATE_CROSS };
