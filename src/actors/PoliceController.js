import * as THREE from 'three';
import { clamp } from '../engine/Time.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

export class PoliceUnit {
  constructor(mesh, gameApp) {
    this.mesh = mesh;
    this.app = gameApp;
    this.mesh.visible = false;
    this.state = 'idle'; // idle | pursue | search | roadblock | arrest
    this.velocity = 0;
    this.lastSiren = 0;
    this.targetPos = null;
    this.searchTimer = 0;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.pursuitAggression = 1.0;
    // Startup art, light, and brake behavior
    this.startupTimer = 0;
    this.lightBarOn = false;
    this.brakePitch = 0;
  }

  spawnNear(pos, dir) {
    this.mesh.position.copy(pos).addScaledVector(dir, -42);
    this.mesh.position.y = 0;
    this.mesh.visible = true;
    this.state = 'pursue';
    this.velocity = 0;
    this.targetPos = pos.clone();
    this.searchTimer = 0;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.pursuitAggression = 1.0;
    // Startup sequence: light bar off for a short beat after arrival
    this.startupTimer = 0.35;
    this.lightBarOn = false;
    this.brakePitch = 0;
    const [red, blue] = this.mesh.userData.siren || [];
    if (red) red.visible = false;
    if (blue) blue.visible = false;
  }

  pursue(dt, targetPos, heatLevel, worldBuilder = null) {
    this.targetPos = targetPos.clone();
    const toTarget = v3(targetPos.x - this.mesh.position.x, 0, targetPos.z - this.mesh.position.z);
    const distance = toTarget.length();
    if (distance > 1) {
      const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
      const aggMulti = this.app && this.app.difficulty ? this.app.difficulty.policeAggressionMultiplier : 1.0;
      this.mesh.rotation.y = lerpAngle(this.mesh.rotation.y, desiredYaw, clamp(dt * 1.4 * this.pursuitAggression * aggMulti, 0, 1));
      const speedMulti = this.app && this.app.difficulty ? this.app.difficulty.policeSpeedMultiplier : 1.0;
      const maxSpeed = (14 + heatLevel * 3) * speedMulti; // faster at higher heat
      this.velocity = Math.min(this.velocity + dt * 6.0, maxSpeed);
      const forward = v3(Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y));
      const next = this.mesh.position.clone().addScaledVector(forward, this.velocity * dt);
      if (worldBuilder && worldBuilder.collidesWithBuildings(next, 1.35)) {
        this.mesh.rotation.y += 1.4 * dt;
        this.velocity *= 0.6;
      } else {
        this.mesh.position.copy(next);
      }
    }
    return distance;
  }

  search(dt) {
    if (!this.targetPos) return;
    const toTarget = v3(this.targetPos.x - this.mesh.position.x, 0, this.targetPos.z - this.mesh.position.z);
    const distance = toTarget.length();
    this.searchTimer += dt;
    if (distance > 1) {
      const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
      this.mesh.rotation.y = lerpAngle(this.mesh.rotation.y, desiredYaw, clamp(dt * 0.6, 0, 1));
      this.velocity = Math.min(this.velocity + dt * 0.3, 10);
      const forward = v3(Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y));
      const next = this.mesh.position.clone().addScaledVector(forward, this.velocity * dt);
      this.mesh.position.copy(next);
    } else {
      this.velocity = 0;
    }
  }

  roadblock(dt) {
    // Roadblock units hold position and flash sirens
    this.roadblockTimer += dt;
    this.velocity = 0;
  }

  updateSiren(dt, velocity) {
    const [red, blue] = this.mesh.userData.siren || [];

    // Startup sequence: light bar off for a short beat after arrival
    if (this.startupTimer > 0) {
      this.startupTimer -= dt;
      if (this.startupTimer <= 0) {
        this.lightBarOn = true;
        if (red) red.visible = true;
        if (blue) blue.visible = true;
      }
      return;
    }

    // Strong siren pulse once idle (stopped)
    const isStopped = velocity < 0.5;
    const interval = isStopped ? 0.10 : 0.20;
    this.lastSiren += dt;
    if (this.lastSiren >= interval && this.lightBarOn) {
      this.lastSiren = 0;
      if (red && blue) {
        red.visible = Math.floor(Date.now() * 0.008) % 2 === 0;
        blue.visible = !red.visible;
      }
    }

    // Brake/neutral behavior for stopped units: slight nose-down pitch when halted
    if (isStopped && this.lightBarOn) {
      this.brakePitch = Math.min(1, this.brakePitch + dt * 2.2);
    } else {
      this.brakePitch = Math.max(0, this.brakePitch - dt * 2.2);
    }
    const pitch = -this.brakePitch * 0.02;
    this.mesh.rotation.x = lerpAngle(this.mesh.rotation.x, pitch, clamp(dt * 4, 0, 1));
  }

  deactivate() {
    this.state = 'idle';
    this.mesh.visible = false;
    this.velocity = 0;
    this.targetPos = null;
    this.searchTimer = 0;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.pursuitAggression = 1.0;
    const [red, blue] = this.mesh.userData.siren || [];
    if (red) red.visible = false;
    if (blue) blue.visible = false;
    this.startupTimer = 0;
    this.lightBarOn = false;
    this.brakePitch = 0;
    this.mesh.rotation.x = 0;
  }
}

export class PoliceController {
  constructor(gameApp) {
    this.app = gameApp;
    this.units = [];
    this.maxUnitsByHeat = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 6 };
    this.roadblockUnits = 0;
    this.backupTimer = 0;
  }

  addUnit(mesh) {
    this.units.push(new PoliceUnit(mesh, this.app));
  }

  getUnitCountForHeat(heatLevel) {
    return this.maxUnitsByHeat[heatLevel] || 1;
  }

  spawnUnits(count, pos, dir) {
    let spawned = 0;
    for (const unit of this.units) {
      if (unit.state === 'idle' && spawned < count) {
        unit.spawnNear(pos, dir);
        spawned++;
      }
    }
    return spawned;
  }

  spawnRoadblock(pos, dir) {
    for (const unit of this.units) {
      if (unit.state === 'idle') {
        unit.spawnNear(pos, dir);
        unit.state = 'roadblock';
        this.roadblockUnits++;
        return true;
      }
    }
    return false;
  }

  update(dt, targetPos, heatLevel, playerInVehicle, playerSpeed, playerPos, worldBuilder = null) {
    const needed = this.getUnitCountForHeat(heatLevel);
    let activeCount = 0;

    // Spawn/activate units based on heat
    for (const unit of this.units) {
      if (unit.state !== 'idle') activeCount++;
    }

    // Backup spawn timer: at heat 3+, spawn additional backup periodically
    if (heatLevel >= 3 && activeCount < needed) {
      this.backupTimer += dt;
      if (this.backupTimer > 8.0) {
        this.backupTimer = 0;
        const dir = new THREE.Vector3(-1, 0, 1).normalize();
        this.spawnUnits(needed - activeCount, targetPos || playerPos, dir);
      }
    } else {
      this.backupTimer = 0;
    }

    // Spawn roadblocks at heat 4+
    if (heatLevel >= 4 && this.roadblockUnits < 2) {
      this.backupTimer += dt;
      if (this.backupTimer > 12.0 && targetPos) {
        this.backupTimer = 0;
        const dir = new THREE.Vector3(0, 0, -1).normalize();
        this.spawnRoadblock(targetPos, dir);
      }
    }

    // Deactivate if heat is 0
    if (heatLevel === 0) {
      for (const unit of this.units) unit.deactivate();
      this.roadblockUnits = 0;
      return { pursuitDistance: null, arrest: false, roadblocks: 0 };
    }

    // Update active units
    let closestDistance = null;
    let arrest = false;
    for (const unit of this.units) {
      if (unit.state === 'idle') continue;
      activeCount++;

      if (unit.state === 'pursue') {
        const dist = unit.pursue(dt, targetPos, heatLevel, worldBuilder);
        if (dist !== null && (closestDistance === null || dist < closestDistance)) {
          closestDistance = dist;
        }
        if (dist < 4.5 && playerInVehicle) {
          // Attempt arrest
          unit.arrestTimer += dt;
          if (unit.arrestTimer > 2.5) {
            arrest = true;
            unit.state = 'arrest';
          }
        } else {
          unit.arrestTimer = 0;
        }
      } else if (unit.state === 'search') {
        unit.search(dt);
        const dist = targetPos ? targetPos.distanceTo(unit.mesh.position) : 999;
        if (dist !== null && (closestDistance === null || dist < closestDistance)) {
          closestDistance = dist;
        }
      } else if (unit.state === 'roadblock') {
        unit.roadblock(dt);
        const dist = playerPos ? playerPos.distanceTo(unit.mesh.position) : 999;
        if (dist !== null && (closestDistance === null || dist < closestDistance)) {
          closestDistance = dist;
        }
      }

      unit.updateSiren(dt, unit.velocity);
    }

    return { pursuitDistance: closestDistance, arrest, roadblocks: this.roadblockUnits };
  }

  setSearch(pos, radius) {
    for (const unit of this.units) {
      if (unit.state !== 'idle') {
        unit.state = 'search';
        unit.targetPos = pos ? pos.clone() : null;
        unit.searchTimer = 0;
        unit.velocity = 0;
      }
    }
  }

  deactivateAll() {
    for (const unit of this.units) unit.deactivate();
    this.roadblockUnits = 0;
    this.backupTimer = 0;
  }

  getUnits() { return this.units; }
}
