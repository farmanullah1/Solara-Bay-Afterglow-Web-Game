import * as THREE from 'three';

/**
 * Co-op style AI Crew Allies:
 *   - Up to 2 recruitable wingmen (Javi Morales · Enforcer, Tessa Cruz · Wheelman)
 *   - Follow player in formation or defend assigned owned Empire fronts during Turf Wars
 *   - Fire tracer bursts at nearby raiders/hostiles and recover HP between waves
 */

export const CREW_ROSTER_DEFS = Object.freeze([
  {
    id: 'ally.javi',
    name: 'Javi Morales',
    role: 'Enforcer',
    hireCost: 1200,
    damage: 24,
    fireRateSec: 1.15,
    range: 26,
    maxHp: 140,
    jacketColor: 0x0d9488,
    accentColor: 0x5eead4,
  },
  {
    id: 'ally.tessa',
    name: 'Tessa Cruz',
    role: 'Wheelman',
    hireCost: 1600,
    damage: 20,
    fireRateSec: 0.9,
    range: 29,
    maxHp: 125,
    jacketColor: 0xd97706,
    accentColor: 0xfcd34d,
  },
]);

export function computeAllyFormationTarget(playerPos, playerYaw = 0, slotIndex = 0) {
  const px = Number(playerPos?.x) || 0;
  const pz = Number(playerPos?.z) || 0;
  const yaw = Number(playerYaw) || 0;
  const side = slotIndex % 2 === 0 ? -1 : 1;
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  return {
    x: px - fwdX * 3.1 + rightX * side * 2.4,
    z: pz - fwdZ * 3.1 + rightZ * side * 2.4,
  };
}

function buildAllyMesh(def) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: def.jacketColor, roughness: 0.52, metalness: 0.25 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68b59, roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 });
  const accentMat = new THREE.MeshBasicMaterial({ color: def.accentColor });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.28), darkMat);
  legs.position.y = 0.42;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.34), bodyMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), skinMat);
  head.position.y = 1.72;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.18), accentMat);
  visor.position.set(0, 1.74, 0.12);
  const chevron = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), accentMat);
  chevron.position.y = 2.28;
  chevron.name = 'ally_marker';

  g.add(legs, torso, head, visor, chevron);
  g.userData.allyId = def.id;
  return g;
}

export class CrewAllySystem {
  constructor(scene = null) {
    this.scene = scene;
    this._root = scene ? new THREE.Group() : null;
    if (this._root) {
      this._root.name = 'crew_allies_layer';
      scene.add(this._root);
    }
    this.allies = CREW_ROSTER_DEFS.map((def, idx) => ({
      ...def,
      slotIndex: idx,
      recruited: false,
      mode: 'follow', // 'follow' | 'defend' | 'standby'
      assignedFrontId: null,
      hp: def.maxHp,
      x: 0,
      z: 0,
      yaw: 0,
      fireCooldown: 0,
      shotsFired: 0,
      mesh: null,
    }));
    this._tracers = [];
  }

  getAlly(id) {
    return this.allies.find((a) => a.id === id) || null;
  }

  getRecruitedAllies() {
    return this.allies.filter((a) => a.recruited);
  }

  recruit(id, economy = null, spawnPos = null) {
    const ally = this.getAlly(id);
    if (!ally) return { success: false, reason: 'not_found' };
    if (ally.recruited) return { success: false, reason: 'already_recruited' };
    if (economy && !economy.spendCash(ally.hireCost, `crew:hire:${ally.id}`)) {
      return { success: false, reason: 'insufficient_funds', cost: ally.hireCost };
    }
    ally.recruited = true;
    ally.mode = 'follow';
    ally.hp = ally.maxHp;
    if (spawnPos) {
      const f = computeAllyFormationTarget(spawnPos, 0, ally.slotIndex);
      ally.x = f.x;
      ally.z = f.z;
    }
    this._syncMesh(ally);
    return { success: true, ally: this._snapshotAlly(ally) };
  }

  setAllyMode(id, mode, frontId = null) {
    const ally = this.getAlly(id);
    if (!ally || !ally.recruited) return false;
    ally.mode = ['follow', 'defend', 'standby'].includes(mode) ? mode : 'follow';
    ally.assignedFrontId = ally.mode === 'defend' ? (frontId || ally.assignedFrontId) : null;
    return true;
  }

  _syncMesh(ally) {
    if (!this._root) return;
    if (ally.recruited && !ally.mesh) {
      ally.mesh = buildAllyMesh(ally);
      ally.mesh.position.set(ally.x, 0, ally.z);
      this._root.add(ally.mesh);
    } else if (!ally.recruited && ally.mesh) {
      this._root.remove(ally.mesh);
      ally.mesh = null;
    }
  }

  _spawnTracer(ax, az, tx, tz, colorHex) {
    if (!this._root) return;
    const pts = [new THREE.Vector3(ax, 1.35, az), new THREE.Vector3(tx, 1.15, tz)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this._root.add(line);
    this._tracers.push({ line, geo, mat, ttl: 0.14 });
  }

  update(dt, { playerPos = null, playerYaw = 0, inVehicle = false, hostiles = [], frontPositions = {} } = {}) {
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    let engagedCount = 0;

    for (let i = 0; i < this.allies.length; i++) {
      const ally = this.allies[i];
      if (!ally.recruited) continue;
      this._syncMesh(ally);

      // Slow passive recovery when not down
      if (ally.hp < ally.maxHp) ally.hp = Math.min(ally.maxHp, ally.hp + safeDt * 3.5);
      if (ally.fireCooldown > 0) ally.fireCooldown -= safeDt;

      // Determine anchor target based on follow vs defend mode
      let anchor = null;
      if (ally.mode === 'defend' && ally.assignedFrontId && frontPositions[ally.assignedFrontId]) {
        const fp = frontPositions[ally.assignedFrontId];
        anchor = {
          x: fp.x + (ally.slotIndex === 0 ? -3.2 : 3.2),
          z: fp.z + 2.6,
        };
      } else if (playerPos && ally.mode !== 'standby') {
        anchor = computeAllyFormationTarget(playerPos, playerYaw, ally.slotIndex);
      }

      if (anchor) {
        const dx = anchor.x - ally.x;
        const dz = anchor.z - ally.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 36 && inVehicle) {
          // Catch-up regroup when player drives fast across town
          ally.x = anchor.x;
          ally.z = anchor.z;
        } else if (dist > 0.45) {
          const speed = Math.min(inVehicle ? 22 : 10.5, 4.5 + dist * 1.4);
          const step = Math.min(dist, speed * safeDt);
          ally.x += (dx / dist) * step;
          ally.z += (dz / dist) * step;
          ally.yaw = Math.atan2(dx, dz);
        }
      }

      // Engage nearest hostile inside range
      let bestHostile = null;
      let bestDist = ally.range;
      for (const h of hostiles) {
        if (!h || h.alive === false) continue;
        const hx = Number(h.x ?? h.position?.x ?? 0);
        const hz = Number(h.z ?? h.position?.z ?? 0);
        const d = Math.hypot(hx - ally.x, hz - ally.z);
        if (d < bestDist) {
          bestDist = d;
          bestHostile = h;
        }
      }

      if (bestHostile) {
        engagedCount++;
        const hx = Number(bestHostile.x ?? bestHostile.position?.x ?? 0);
        const hz = Number(bestHostile.z ?? bestHostile.position?.z ?? 0);
        ally.yaw = Math.atan2(hx - ally.x, hz - ally.z);
        if (ally.fireCooldown <= 0) {
          ally.fireCooldown = ally.fireRateSec;
          ally.shotsFired++;
          if (typeof bestHostile.onAllyHit === 'function') {
            bestHostile.onAllyHit(ally.damage);
          } else if (Number.isFinite(bestHostile.hp)) {
            bestHostile.hp = Math.max(0, bestHostile.hp - ally.damage);
          }
          this._spawnTracer(ally.x, ally.z, hx, hz, ally.accentColor);
        }
      }

      if (ally.mesh) {
        ally.mesh.visible = !(inVehicle && ally.mode === 'follow' && !bestHostile);
        ally.mesh.position.set(ally.x, 0, ally.z);
        ally.mesh.rotation.y = ally.yaw;
      }
    }

    for (let i = this._tracers.length - 1; i >= 0; i--) {
      const tr = this._tracers[i];
      tr.ttl -= safeDt;
      if (tr.ttl <= 0) {
        this._root?.remove(tr.line);
        tr.geo.dispose();
        tr.mat.dispose();
        this._tracers.splice(i, 1);
      }
    }

    return { recruited: this.getRecruitedAllies().length, engaged: engagedCount };
  }

  _snapshotAlly(a) {
    return {
      id: a.id,
      name: a.name,
      role: a.role,
      recruited: Boolean(a.recruited),
      mode: a.mode,
      assignedFrontId: a.assignedFrontId || null,
      hp: Math.round(a.hp),
      maxHp: a.maxHp,
    };
  }

  getSummary() {
    return this.allies.map((a) => this._snapshotAlly(a));
  }

  toSaveData() {
    return {
      crewAllies: this.allies.map((a) => ({
        id: a.id,
        recruited: Boolean(a.recruited),
        mode: a.mode,
        assignedFrontId: a.assignedFrontId || null,
      })),
    };
  }

  fromSaveData(data = {}) {
    const list = Array.isArray(data?.crewAllies) ? data.crewAllies : [];
    for (const saved of list) {
      const ally = this.getAlly(saved?.id);
      if (!ally) continue;
      ally.recruited = Boolean(saved.recruited);
      ally.mode = ['follow', 'defend', 'standby'].includes(saved.mode) ? saved.mode : 'follow';
      ally.assignedFrontId = typeof saved.assignedFrontId === 'string' ? saved.assignedFrontId : null;
      this._syncMesh(ally);
    }
  }

  dispose() {
    for (const ally of this.allies) {
      if (ally.mesh && this._root) this._root.remove(ally.mesh);
      ally.mesh = null;
    }
    for (const tr of this._tracers) {
      this._root?.remove(tr.line);
      tr.geo.dispose();
      tr.mat.dispose();
    }
    this._tracers = [];
    if (this._root && this.scene) {
      this.scene.remove(this._root);
      this._root = null;
    }
  }
}
