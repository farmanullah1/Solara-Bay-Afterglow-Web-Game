import * as THREE from 'three';

const v3v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (min, max) => min + Math.random() * (max - min);

const STATE_IDLE = 'idle';
const STATE_WALK = 'walk';
const STATE_FLEE = 'flee';
const STATE_CROSS = 'cross';

// Sidewalk/idle points around the district for pedestrians to use.
// These are positions along road edges where pedestrians can walk or loiter.
const SIDEWALK_POINTS = [
  // West promenade
  { x: -112, z: -100 }, { x: -112, z: -70 }, { x: -112, z: -40 }, { x: -112, z: -10 },
  { x: -112, z: 20 }, { x: -112, z: 50 }, { x: -112, z: 80 },
  // North sidewalk
  { x: -90, z: 112 }, { x: -60, z: 112 }, { x: -30, z: 112 }, { x: 0, z: 112 },
  { x: 30, z: 112 }, { x: 60, z: 112 }, { x: 90, z: 112 },
  // East sidewalk
  { x: 112, z: 90 }, { x: 112, z: 60 }, { x: 112, z: 30 }, { x: 112, z: 0 },
  { x: 112, z: -30 }, { x: 112, z: -60 }, { x: 112, z: -90 },
  // South sidewalk
  { x: 90, z: -112 }, { x: 60, z: -112 }, { x: 30, z: -112 }, { x: 0, z: -112 },
  { x: -30, z: -112 }, { x: -60, z: -112 }, { x: -90, z: -112 },
];

// Crosswalk crossing points: pairs of sidewalk points across a road.
const CROSSWALKS = [
  { a: { x: -90, z: 112 }, b: { x: -90, z: 90 } },
  { a: { x: 30, z: 112 }, b: { x: 30, z: 90 } },
  { a: { x: 112, z: 60 }, b: { x: 90, z: 60 } },
  { a: { x: 112, z: 0 }, b: { x: 90, z: 0 } },
  { a: { x: 30, z: -112 }, b: { x: 30, z: -90 } },
];

export class PedestrianAI {
  constructor(worldBuilder, junctions = []) {
    this.worldBuilder = worldBuilder;
    this.junctions = junctions;
    this.npcs = [];
    this.tempVec = new THREE.Vector3();
    this.groupPairs = new Map(); // npc index -> partner npc index
  }

  spawn(count) {
    for (let i = 0; i < count; i++) {
      this.npcs.push(this.createNPC(i));
    }
    // Form walking groups: pair up some NPCs
    for (let i = 0; i < this.npcs.length - 1; i += 2) {
      if (Math.random() < 0.4) {
        this.groupPairs.set(i, i + 1);
        this.groupPairs.set(i + 1, i);
      }
    }
    return this.npcs;
  }

  createNPC(index) {
    let x = 0, z = 0, attempts = 0;
    // Try to spawn near a sidewalk point
    if (SIDEWALK_POINTS.length > 0 && Math.random() < 0.7) {
      const sp = SIDEWALK_POINTS[Math.floor(Math.random() * SIDEWALK_POINTS.length)];
      x = sp.x + (Math.random() - 0.5) * 4;
      z = sp.z + (Math.random() - 0.5) * 4;
    } else {
      do { x = rand(-72, 85); z = rand(-100, 100); attempts++; } while (this.worldBuilder.collidesWithBuildings(v3v(x, 0, z), .8) && attempts < 60);
    }
    return {
      index,
      position: v3v(x, 0, z),
      direction: rand(0, Math.PI * 2),
      speed: rand(.35, 1.1),
      change: rand(2.5, 6),
      phase: Math.random() * 6,
      state: STATE_IDLE,
      stateTimer: rand(2, 6),
      fleeFrom: null,
      homeX: x,
      homeZ: z,
      targetSidewalk: null,
      isCrossing: false,
      groupPartner: this.groupPairs.has(index) ? this.groupPairs.get(index) : -1,
    };
  }

  update(dt, gameSeconds, focusPos, playerSpeed) {
    const hour = (gameSeconds / 3600) % 24;
    const isNight = hour < 6 || hour > 20;
    const isDay = !isNight;

    // Density scaling: fewer active pedestrians at night
    const nightScale = isNight ? 0.6 : 1.0;

    for (const npc of this.npcs) {
      // Group walking: follow partner if nearby
      if (npc.groupPartner >= 0 && npc.groupPartner < this.npcs.length) {
        const partner = this.npcs[npc.groupPartner];
        const pd = npc.position.distanceTo(partner.position);
        if (pd < 15 && npc.state !== STATE_FLEE && partner.state !== STATE_FLEE) {
          // Move toward partner if too far
          if (pd > 4) {
            const dir = new THREE.Vector3().subVectors(partner.position, npc.position).normalize();
            npc.direction = Math.atan2(dir.x, dir.z);
            npc.state = STATE_WALK;
            npc.speed = 1.0;
            this.updateMovement(npc, dt);
            npc.phase += dt * 5;
            continue;
          }
        }
      }

      // Reckless driving detection: player close and moving fast
      if (focusPos && npc.state !== STATE_FLEE) {
        const d = npc.position.distanceTo(focusPos);
        if (d < 12 && playerSpeed > 6) {
          npc.state = STATE_FLEE;
          npc.stateTimer = rand(4, 8);
          npc.fleeFrom = focusPos.clone();
          npc.targetSidewalk = null;
        }
      }

      npc.stateTimer -= dt;

      if (npc.state === STATE_FLEE) {
        this.updateFlee(npc, dt);
        if (npc.stateTimer <= 0) {
          npc.state = STATE_IDLE;
          npc.stateTimer = rand(2, 5);
          npc.fleeFrom = null;
        }
        npc.phase += dt * 5;
        continue;
      }

      // State transitions
      if (npc.stateTimer <= 0) {
        if (isNight) {
          npc.state = STATE_IDLE;
          npc.stateTimer = rand(3, 7);
          npc.targetSidewalk = null;
        } else {
          const roll = Math.random();
          if (roll < 0.5) {
            npc.state = STATE_WALK;
            npc.stateTimer = rand(4, 10);
            this.pickSidewalkTarget(npc);
          } else if (roll < 0.75) {
            npc.state = STATE_IDLE;
            npc.stateTimer = rand(3, 7);
            npc.targetSidewalk = null;
          } else {
            // Try to cross at a crosswalk
            npc.state = STATE_CROSS;
            npc.stateTimer = rand(5, 10);
            this.pickCrosswalkTarget(npc);
          }
        }
      }

      // Execute movement based on state
      if (npc.state === STATE_IDLE) {
        npc.speed = 0;
        // Occasional idle animation (look around)
        npc.direction += Math.sin(npc.phase) * 0.02;
      } else if (npc.state === STATE_WALK) {
        this.updateMovement(npc, dt);
      } else if (npc.state === STATE_CROSS) {
        this.updateCrossing(npc, dt);
      }
      npc.phase += dt * 5;
    }
  }

  pickSidewalkTarget(npc) {
    if (SIDEWALK_POINTS.length === 0) return;
    // Pick a sidewalk point not too far away
    const candidates = SIDEWALK_POINTS.filter(sp => {
      const d = npc.position.distanceTo(sp);
      return d > 8 && d < 60;
    });
    if (candidates.length > 0) {
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      npc.targetSidewalk = { x: target.x, z: target.z };
      npc.direction = Math.atan2(target.x - npc.position.x, target.z - npc.position.z);
    } else {
      npc.direction = rand(0, Math.PI * 2);
    }
  }

  pickCrosswalkTarget(npc) {
    if (CROSSWALKS.length === 0) {
      npc.state = STATE_IDLE;
      npc.stateTimer = rand(2, 5);
      return;
    }
    const cw = CROSSWALKS[Math.floor(Math.random() * CROSSWALKS.length)];
    // Pick the side closer to the npc
    const da = npc.position.distanceTo(cw.a);
    const db = npc.position.distanceTo(cw.b);
    const start = da < db ? cw.a : cw.b;
    const end = da < db ? cw.b : cw.a;
    npc.targetSidewalk = { x: start.x, z: start.z };
    npc.crosswalkEnd = { x: end.x, z: end.z };
    npc.direction = Math.atan2(start.x - npc.position.x, start.z - npc.position.z);
    npc.isCrossing = false;
  }

  updateMovement(npc, dt) {
    if (npc.state === STATE_IDLE) {
      npc.speed = 0;
      return;
    }
    let speed = npc.state === STATE_WALK ? npc.speed : 1.0;
    const dx = Math.sin(npc.direction) * speed * dt;
    const dz = Math.cos(npc.direction) * speed * dt;
    const next = npc.position.clone().add(new THREE.Vector3(dx, 0, dz));

    // Check if we've reached the sidewalk target
    if (npc.targetSidewalk) {
      const d = next.distanceTo(npc.targetSidewalk);
      if (d < 2) {
        npc.state = STATE_IDLE;
        npc.stateTimer = rand(2, 6);
        npc.targetSidewalk = null;
        npc.speed = 0;
        return;
      }
    }

    if (this.worldBuilder.collidesWithBuildings(next, .45) || Math.abs(next.x) > 112 || Math.abs(next.z) > 112) {
      npc.direction += Math.PI * rand(.65, 1.35);
    } else {
      npc.position.copy(next);
    }
  }

  updateCrossing(npc, dt) {
    // Move toward crosswalk start, then across to the other side
    const target = npc.isCrossing ? npc.crosswalkEnd : npc.targetSidewalk;
    if (!target) {
      npc.state = STATE_IDLE;
      npc.stateTimer = rand(2, 5);
      return;
    }

    const dx = Math.sin(npc.direction) * 1.0 * dt;
    const dz = Math.cos(npc.direction) * 1.0 * dt;
    const next = npc.position.clone().add(new THREE.Vector3(dx, 0, dz));
    const d = next.distanceTo(target);

    if (d < 1.5) {
      if (!npc.isCrossing) {
        // Reached crosswalk start, now cross to the other side
        npc.isCrossing = true;
        npc.direction = Math.atan2(npc.crosswalkEnd.x - npc.position.x, npc.crosswalkEnd.z - npc.position.z);
      } else {
        // Finished crossing
        npc.state = STATE_IDLE;
        npc.stateTimer = rand(3, 7);
        npc.targetSidewalk = null;
        npc.crosswalkEnd = null;
        npc.isCrossing = false;
      }
      return;
    }

    if (this.worldBuilder.collidesWithBuildings(next, .45)) {
      // Abort crossing if blocked
      npc.state = STATE_IDLE;
      npc.stateTimer = rand(2, 5);
      npc.targetSidewalk = null;
      npc.crosswalkEnd = null;
      npc.isCrossing = false;
      return;
    }

    npc.position.copy(next);
  }

  updateFlee(npc, dt) {
    if (!npc.fleeFrom) return;
    const away = new THREE.Vector3().subVectors(npc.position, npc.fleeFrom).normalize();
    npc.speed = 1.8;
    const dx = away.x * npc.speed * dt;
    const dz = away.z * npc.speed * dt;
    const next = npc.position.clone().add(new THREE.Vector3(dx, 0, dz));
    if (!this.worldBuilder.collidesWithBuildings(next, .45)) {
      npc.position.copy(next);
    } else {
      npc.direction = Math.atan2(away.x, away.z);
    }
    npc.direction = Math.atan2(away.x, away.z);
  }

  getNPCs() { return this.npcs; }
}

export { STATE_IDLE, STATE_WALK, STATE_FLEE, STATE_CROSS };
