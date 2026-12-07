import * as THREE from 'three';

const v3v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (min, max) => min + Math.random() * (max - min);

const STATE_IDLE = 'idle';
const STATE_WALK = 'walk';
const STATE_FLEE = 'flee';

export class PedestrianAI {
  constructor(worldBuilder) {
    this.worldBuilder = worldBuilder;
    this.npcs = [];
    this.tempVec = new THREE.Vector3();
  }

  spawn(count) {
    for (let i = 0; i < count; i++) {
      this.npcs.push(this.createNPC());
    }
    return this.npcs;
  }

  createNPC() {
    let x = 0, z = 0, attempts = 0;
    do { x = rand(-72, 85); z = rand(-100, 100); attempts++; } while (this.worldBuilder.collidesWithBuildings(v3v(x, 0, z), .8) && attempts < 60);
    return {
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
    };
  }

  update(dt, gameSeconds, focusPos, playerSpeed) {
    const hour = (gameSeconds / 3600) % 24;
    const isNight = hour < 6 || hour > 20;
    const isDay = !isNight;

    for (const npc of this.npcs) {
      // Reckless driving detection: player close and moving fast
      if (focusPos && npc.state !== STATE_FLEE) {
        const d = npc.position.distanceTo(focusPos);
        if (d < 12 && playerSpeed > 6) {
          npc.state = STATE_FLEE;
          npc.stateTimer = rand(4, 8);
          npc.fleeFrom = focusPos.clone();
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
        continue;
      }

      if (npc.stateTimer <= 0) {
        if (isNight) {
          npc.state = STATE_IDLE;
          npc.stateTimer = rand(3, 7);
        } else {
          npc.state = Math.random() < 0.6 ? STATE_WALK : STATE_IDLE;
          npc.stateTimer = npc.state === STATE_WALK ? rand(3, 8) : rand(2, 5);
          if (npc.state === STATE_WALK) npc.direction = rand(0, Math.PI * 2);
        }
      }

      this.updateMovement(npc, dt);
      npc.phase += dt * 5;
    }
  }

  updateMovement(npc, dt) {
    if (npc.state === STATE_IDLE) {
      npc.speed = 0;
      return;
    }
    const dx = Math.sin(npc.direction) * npc.speed * dt;
    const dz = Math.cos(npc.direction) * npc.speed * dt;
    const next = npc.position.clone().add(new THREE.Vector3(dx, 0, dz));
    if (this.worldBuilder.collidesWithBuildings(next, .45) || Math.abs(next.x) > 112 || Math.abs(next.z) > 112) {
      npc.direction += Math.PI * rand(.65, 1.35);
    } else {
      npc.position.copy(next);
    }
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

export { STATE_IDLE, STATE_WALK, STATE_FLEE };
