import * as THREE from 'three';
import {
  FACTION_IDS,
  TURF_RAID_CONSTANTS,
  clampReputation,
  getFactionIdForFront,
  getFactionLabel,
  getFactionTier,
  getRaidWaveConfig,
} from '../data/economy/turf-catalog.js';
import { EMPIRE_FRONTS } from '../gameplay/economy/EmpireSystem.js';
import { disposeObject3DResources } from '../world/WorldStreamer.js';
import { audio } from '../audio/AudioSystem.js';
import { eventBus } from './EventBus.ts';

function makeRivalRaidMesh(isLieutenant = false) {
  const group = new THREE.Group();
  const bodyColor = isLieutenant ? 0x1b1f2a : 0x2b1d28;
  const accentColor = isLieutenant ? 0xffb347 : 0xff5f8f;

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.42, metalness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b111c, roughness: 0.14, metalness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: isLieutenant ? 1.5 : 1.0,
    roughness: 0.25,
    metalness: 0.35,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.88, metalness: 0.1 });

  // Primary silhouette: chassis
  const length = isLieutenant ? 4.8 : 4.2;
  const width = isLieutenant ? 2.05 : 1.85;
  const height = isLieutenant ? 1.05 : 0.78;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), bodyMat);
  chassis.position.y = 0.72 + (isLieutenant ? 0.12 : 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Secondary read: cabin / armored roof
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.86, isLieutenant ? 0.72 : 0.56, length * (isLieutenant ? 0.62 : 0.52)),
    glassMat,
  );
  cabin.position.set(0, chassis.position.y + height * 0.5 + (isLieutenant ? 0.32 : 0.24), -0.2);
  group.add(cabin);

  // Accent detail: side syndicate stripe & roof beacon bar
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, length * 0.88), trimMat);
  stripeL.position.set(-width * 0.5 - 0.01, chassis.position.y, 0);
  const stripeR = stripeL.clone();
  stripeR.position.x = width * 0.5 + 0.01;
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(width * 0.54, 0.12, 0.24), trimMat);
  beacon.position.set(0, cabin.position.y + (isLieutenant ? 0.42 : 0.34), 0.1);
  group.add(stripeL, stripeR, beacon);

  // Headlights
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffd18a, emissiveIntensity: 1.6, roughness: 0.2 });
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headMat);
  headL.position.set(-width * 0.32, chassis.position.y, length * 0.5 + 0.02);
  const headR = headL.clone();
  headR.position.x = width * 0.32;
  group.add(headL, headR);

  // 4 grounded wheels
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12);
  wheelGeo.rotateZ(Math.PI * 0.5);
  const wheelOffsets = [
    [-width * 0.48, 0.38, length * 0.31],
    [width * 0.48, 0.38, length * 0.31],
    [-width * 0.48, 0.38, -length * 0.31],
    [width * 0.48, 0.38, -length * 0.31],
  ];
  for (const [wx, wy, wz] of wheelOffsets) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    group.add(w);
  }

  group.userData.isTurfRaider = true;
  group.userData.isLieutenant = isLieutenant;
  return group;
}

function makeContrabandCrateMesh() {
  const group = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2a, roughness: 0.78, metalness: 0.15 });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff9f2e,
    emissiveIntensity: 1.2,
    roughness: 0.28,
    metalness: 0.65,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.85), crateMat);
  base.position.y = 0.42;
  base.castShadow = true;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 0.9), bandMat);
  strap.position.y = 0.46;
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), bandMat);
  beacon.position.y = 1.28;
  beacon.name = 'crateBeacon';
  group.add(base, strap, beacon);
  return group;
}

/**
 * Manages Turf Wars & Rival Faction Raids against owned Empire fronts,
 * faction reputation tiers (0–100) with shop discounts, raid waves, and contraband crates.
 */
export class TurfWarController {
  constructor(app = null) {
    this.app = app;
    this.factionReputation = {};
    for (const id of FACTION_IDS) {
      this.factionReputation[id] = 0;
    }
    this.raidCooldownSec = TURF_RAID_CONSTANTS.DEFAULT_COOLDOWN_SEC;
    this.suspendedFrontIds = new Set();
    this.totalRaidsWon = 0;
    this.totalRaidsLost = 0;
    this.lastRaidFrontId = null;

    this.raid = {
      active: false,
      frontId: null,
      frontName: '',
      factionId: null,
      wave: 0,
      totalWaves: 0,
      enemiesAlive: 0,
      timeRemainingSec: 0,
      frontPosition: [0, 0, 0],
      perimeterRadius: TURF_RAID_CONSTANTS.PERIMETER_RADIUS,
      inPerimeter: false,
    };
    this._raiders = [];
    this._crates = [];
    this._ramCooldown = 0;
    this._elapsed = 0;
    this._tempVec = new THREE.Vector3();
    this._tempDir = new THREE.Vector3();
    this._tempAlerts = [];
  }

  getReputation(factionId) {
    return clampReputation(this.factionReputation[factionId] || 0);
  }

  getTier(factionId) {
    return getFactionTier(this.getReputation(factionId));
  }

  getBestShopDiscountPct() {
    let best = 0;
    for (const id of FACTION_IDS) {
      const pct = this.getTier(id).discountPct;
      if (pct > best) best = pct;
    }
    return best;
  }

  getVaultMultiplier(frontId) {
    const factionId = getFactionIdForFront(frontId);
    return this.getTier(factionId).vaultMult || 1.0;
  }

  getFactionSummary() {
    return FACTION_IDS.map((id) => {
      const rep = this.getReputation(id);
      const tier = getFactionTier(rep);
      return {
        id,
        label: getFactionLabel(id),
        reputation: rep,
        tierId: tier.id,
        tierLabel: tier.label,
        discountPct: tier.discountPct,
        vaultMult: tier.vaultMult,
        raidCooldownMult: tier.raidCooldownMult,
      };
    });
  }

  addReputation(factionId, delta) {
    if (!factionId || !Object.prototype.hasOwnProperty.call(this.factionReputation, factionId)) return 0;
    const prevRep = this.getReputation(factionId);
    const prevTier = getFactionTier(prevRep);
    const nextRep = clampReputation(prevRep + (Number(delta) || 0));
    this.factionReputation[factionId] = nextRep;
    const nextTier = getFactionTier(nextRep);
    if (nextRep !== prevRep) {
      eventBus.emit('turf:reputationChanged', {
        factionId,
        reputation: nextRep,
        tier: nextTier.id,
        tierChanged: nextTier.id !== prevTier.id,
      });
    }
    return nextRep;
  }

  isRaidActive() {
    return Boolean(this.raid.active);
  }

  isFrontSuspended(frontId) {
    return this.suspendedFrontIds.has(frontId);
  }

  _syncSuspendedToEmpire() {
    const empire = this.app?.empireSystem;
    if (!empire) return;
    if (typeof empire.setSuspendedFronts === 'function') {
      empire.setSuspendedFronts(Array.from(this.suspendedFrontIds));
    }
  }

  _getOwnedFrontIds() {
    const empire = this.app?.empireSystem;
    if (!empire) return [];
    const out = [];
    for (const id of Object.keys(EMPIRE_FRONTS)) {
      if (empire.ownsFront(id)) out.push(id);
    }
    return out;
  }

  _computeNextCooldownSec(factionId = null) {
    const mult = factionId ? (this.getTier(factionId).raidCooldownMult || 1.0) : 1.0;
    return Math.max(
      TURF_RAID_CONSTANTS.MIN_COOLDOWN_SEC,
      Math.round(TURF_RAID_CONSTANTS.DEFAULT_COOLDOWN_SEC * mult),
    );
  }

  triggerRaid(requestedFrontId = null) {
    if (this.raid.active) return { started: false, reason: 'already_active' };
    const owned = this._getOwnedFrontIds();
    if (owned.length === 0) return { started: false, reason: 'no_owned_fronts' };

    let chosenId = null;
    if (requestedFrontId && owned.includes(requestedFrontId)) {
      chosenId = requestedFrontId;
    } else {
      const suspendedOwned = owned.filter((id) => this.suspendedFrontIds.has(id));
      const pool = suspendedOwned.length > 0
        ? suspendedOwned
        : owned.filter((id) => id !== this.lastRaidFrontId);
      const candidates = pool.length > 0 ? pool : owned;
      chosenId = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const frontDef = EMPIRE_FRONTS[chosenId];
    if (!frontDef) return { started: false, reason: 'invalid_front' };
    const frontState = this.app?.empireSystem?.getFrontState?.(chosenId);
    const frontTier = frontState?.tier || 1;
    const waveCfg = getRaidWaveConfig(frontTier, 1);

    this.lastRaidFrontId = chosenId;
    this.raid = {
      active: true,
      frontId: chosenId,
      frontName: frontDef.name,
      frontTier,
      factionId: getFactionIdForFront(chosenId),
      wave: 1,
      totalWaves: waveCfg.totalWaves,
      enemiesAlive: waveCfg.enemyCount,
      timeRemainingSec: TURF_RAID_CONSTANTS.ENGAGE_TIMER_SEC,
      frontPosition: [frontDef.position[0] || 0, 0, frontDef.position[2] || 0],
      perimeterRadius: TURF_RAID_CONSTANTS.PERIMETER_RADIUS,
      inPerimeter: false,
      bounty: waveCfg.bounty,
    };

    this._clearRaiders();
    this._spawnWave(waveCfg);

    eventBus.emit('turf:raidStarted', {
      frontId: chosenId,
      frontName: frontDef.name,
      factionId: this.raid.factionId,
      wave: 1,
      totalWaves: waveCfg.totalWaves,
    });
    audio.playBeep(520, 'sawtooth', 0.12);
    this.app?.hud?.toast?.(`RAID AT ${frontDef.name.toUpperCase()} · ${TURF_RAID_CONSTANTS.ENGAGE_TIMER_SEC}s`);
    this.app?.hud?.setTurfRaidStatus?.(this.getHudStatus());
    return { started: true, frontId: chosenId, wave: 1, totalWaves: waveCfg.totalWaves };
  }

  _spawnWave(waveCfg) {
    const [fx, , fz] = this.raid.frontPosition;
    const group = this.app?.renderer?.worldGroup;
    for (let i = 0; i < waveCfg.enemyCount; i++) {
      const isLt = waveCfg.hasLieutenant && i === 0;
      const angle = (i / Math.max(1, waveCfg.enemyCount)) * Math.PI * 2 + this.raid.wave * 0.7;
      const spawnDist = 20 + (i % 2) * 6;
      const sx = fx + Math.cos(angle) * spawnDist;
      const sz = fz + Math.sin(angle) * spawnDist;
      const maxHp = isLt ? waveCfg.lieutenantHp : waveCfg.enemyHp;
      let mesh = null;
      if (group) {
        mesh = makeRivalRaidMesh(isLt);
        mesh.position.set(sx, 0, sz);
        mesh.rotation.y = Math.atan2(fx - sx, fz - sz);
        group.add(mesh);
      }
      this._raiders.push({
        id: `raider_${this.raid.wave}_${i}`,
        mesh,
        x: sx,
        z: sz,
        yaw: Math.atan2(fx - sx, fz - sz),
        hp: maxHp,
        maxHp,
        isLieutenant: isLt,
        fireCooldown: 1.5 + Math.random() * 1.6,
        orbitAngle: angle,
        orbitSpeed: isLt ? 0.55 : 0.72,
      });
    }
    this.raid.enemiesAlive = this._raiders.length;
  }

  onTargetHit(targetMesh, damage = 25) {
    if (!this.raid.active || !targetMesh) return false;
    const idx = this._raiders.findIndex((r) => r.mesh === targetMesh || (r.mesh && r.mesh.children?.includes(targetMesh)));
    if (idx === -1) return false;
    return this.damageRaider(idx, damage);
  }

  damageRaider(index, damage = 25) {
    const r = this._raiders[index];
    if (!r || r.hp <= 0) return false;
    r.hp = Math.max(0, r.hp - Math.max(1, Number(damage) || 0));
    if (r.mesh && this.app?.particles) {
      this.app.particles.emitSparks(r.mesh.position);
    }
    if (r.hp <= 0) {
      if (r.mesh) {
        if (this.app?.particles) this.app.particles.emitExplosion?.(r.mesh.position);
        this.app?.renderer?.worldGroup?.remove?.(r.mesh);
        disposeObject3DResources(r.mesh);
      }
      this._raiders.splice(index, 1);
      this.raid.enemiesAlive = this._raiders.length;
      audio.playImpact?.();
      if (this._raiders.length === 0) {
        this._advanceOrWinRaid();
      } else {
        this.app?.hud?.setTurfRaidStatus?.(this.getHudStatus());
      }
    }
    return true;
  }

  getRaiderMeshes() {
    const out = [];
    for (let i = 0; i < this._raiders.length; i++) {
      if (this._raiders[i].mesh) out.push(this._raiders[i].mesh);
    }
    return out;
  }

  _advanceOrWinRaid() {
    if (!this.raid.active) return;
    if (this.raid.wave < this.raid.totalWaves) {
      this.raid.wave += 1;
      const cfg = getRaidWaveConfig(this.raid.frontTier || 1, this.raid.wave);
      this.raid.timeRemainingSec = cfg.timerSec;
      this._spawnWave(cfg);
      eventBus.emit('turf:waveAdvanced', {
        frontId: this.raid.frontId,
        wave: this.raid.wave,
        totalWaves: this.raid.totalWaves,
        enemies: this._raiders.length,
      });
      audio.playBeep(640, 'triangle', 0.14);
      this.app?.hud?.toast?.(`WAVE ${this.raid.wave}/${this.raid.totalWaves} · ${this.raid.frontName.toUpperCase()}`);
      this.app?.hud?.setTurfRaidStatus?.(this.getHudStatus());
      return;
    }

    const frontId = this.raid.frontId;
    const factionId = this.raid.factionId;
    const bounty = this.raid.bounty || TURF_RAID_CONSTANTS.BASE_BOUNTY;
    const [fx, , fz] = this.raid.frontPosition;

    this.suspendedFrontIds.delete(frontId);
    this._syncSuspendedToEmpire();
    this.totalRaidsWon += 1;
    this.raidCooldownSec = this._computeNextCooldownSec(factionId);
    this.addReputation(factionId, TURF_RAID_CONSTANTS.REPUTATION_WIN_GAIN);

    if (this.app?.economy) {
      this.app.economy.addCash(bounty, `turf:win:${frontId}`);
      this.app.playerState.cash = this.app.economy.getCash();
    }
    this._spawnContrabandCrate(fx + 3.5, fz + 2.5, TURF_RAID_CONSTANTS.CONTRABAND_CRATE_BONUS);
    this._endRaidState();

    eventBus.emit('turf:raidWon', {
      frontId,
      factionId,
      bounty,
      reputation: this.getReputation(factionId),
    });
    audio.playBeep(820, 'triangle', 0.18);
    this.app?.hud?.toast?.(`TURF DEFENDED · +$${bounty.toLocaleString('en-US')} · +${TURF_RAID_CONSTANTS.REPUTATION_WIN_GAIN} ${getFactionLabel(factionId).toUpperCase()} REP`);
    this.app?.saveGame?.();
  }

  failActiveRaid(reason = 'expired') {
    if (!this.raid.active) return false;
    const frontId = this.raid.frontId;
    const frontName = this.raid.frontName;
    const factionId = this.raid.factionId;

    this.suspendedFrontIds.add(frontId);
    this._syncSuspendedToEmpire();
    this.totalRaidsLost += 1;
    this.raidCooldownSec = Math.round(TURF_RAID_CONSTANTS.MIN_COOLDOWN_SEC * 0.85);
    this.addReputation(factionId, -TURF_RAID_CONSTANTS.REPUTATION_LOSS_PENALTY);

    this._clearRaiders();
    this._endRaidState();

    eventBus.emit('turf:raidLost', { frontId, factionId, reason });
    this.app?.hud?.toast?.(`${frontName.toUpperCase()} INCOME SUSPENDED · DEFEND TO RECLAIM`);
    this.app?.saveGame?.();
    return true;
  }

  abortRaid() {
    this._clearRaiders();
    this._endRaidState();
  }

  _endRaidState() {
    this.raid = {
      active: false,
      frontId: null,
      frontName: '',
      factionId: null,
      wave: 0,
      totalWaves: 0,
      enemiesAlive: 0,
      timeRemainingSec: 0,
      frontPosition: [0, 0, 0],
      perimeterRadius: TURF_RAID_CONSTANTS.PERIMETER_RADIUS,
      inPerimeter: false,
    };
    this.app?.hud?.setTurfRaidStatus?.(null);
  }

  _spawnContrabandCrate(x, z, value) {
    const group = this.app?.renderer?.worldGroup;
    let mesh = null;
    if (group) {
      mesh = makeContrabandCrateMesh();
      mesh.position.set(x, 0, z);
      group.add(mesh);
    }
    this._crates.push({ x, z, value, mesh, lifeSec: 90 });
  }

  _clearRaiders() {
    const group = this.app?.renderer?.worldGroup;
    for (let i = 0; i < this._raiders.length; i++) {
      const m = this._raiders[i].mesh;
      if (m) {
        group?.remove?.(m);
        disposeObject3DResources(m);
      }
    }
    this._raiders.length = 0;
  }

  _clearCrates() {
    const group = this.app?.renderer?.worldGroup;
    for (let i = 0; i < this._crates.length; i++) {
      const m = this._crates[i].mesh;
      if (m) {
        group?.remove?.(m);
        disposeObject3DResources(m);
      }
    }
    this._crates.length = 0;
  }

  update(dt, focusPos, { missionActive = false, insideInterior = false } = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this._elapsed += dt;
    if (this._ramCooldown > 0) this._ramCooldown = Math.max(0, this._ramCooldown - dt);

    // Update contraband crates (spin beacon, pickup check, lifetime expiry)
    for (let i = this._crates.length - 1; i >= 0; i--) {
      const c = this._crates[i];
      c.lifeSec -= dt;
      if (c.mesh) {
        const b = c.mesh.getObjectByName('crateBeacon');
        if (b) {
          b.rotation.y += dt * 2.4;
          b.position.y = 1.28 + Math.sin(this._elapsed * 3.5 + i) * 0.14;
        }
      }
      let picked = false;
      if (focusPos) {
        const dist = Math.hypot(focusPos.x - c.x, focusPos.z - c.z);
        if (dist < 3.2) {
          picked = true;
          if (this.app?.economy) {
            this.app.economy.addCash(c.value, 'turf:contraband');
            this.app.playerState.cash = this.app.economy.getCash();
          }
          audio.playBeep(880, 'triangle', 0.12);
          this.app?.hud?.toast?.(`CONTRABAND CRATE · +$${c.value}`);
        }
      }
      if (picked || c.lifeSec <= 0) {
        if (c.mesh) {
          this.app?.renderer?.worldGroup?.remove?.(c.mesh);
          disposeObject3DResources(c.mesh);
        }
        this._crates.splice(i, 1);
      }
    }

    if (!this.raid.active) {
      if (missionActive || insideInterior) return;
      const owned = this._getOwnedFrontIds();
      if (owned.length === 0) return;
      this.raidCooldownSec -= dt;
      if (this.raidCooldownSec <= 0) {
        this.triggerRaid();
      }
      return;
    }

    // Active raid loop
    this.raid.timeRemainingSec = Math.max(0, this.raid.timeRemainingSec - dt);
    if (this.raid.timeRemainingSec <= 0) {
      this.failActiveRaid('expired');
      return;
    }

    const [fx, , fz] = this.raid.frontPosition;
    const distFromFront = focusPos ? Math.hypot(focusPos.x - fx, focusPos.z - fz) : Infinity;
    this.raid.inPerimeter = distFromFront <= this.raid.perimeterRadius;

    // Move rival raiders around the front perimeter (or toward player inside perimeter)
    const speedLimit = this.app?.playerState?.inVehicle ? Math.abs(this.app.carState?.velocity || 0) : 0;
    for (let i = this._raiders.length - 1; i >= 0; i--) {
      const r = this._raiders[i];
      r.orbitAngle += dt * r.orbitSpeed * (i % 2 === 0 ? 1 : -1);
      const targetX = this.raid.inPerimeter && focusPos ? focusPos.x + Math.cos(r.orbitAngle) * 11 : fx + Math.cos(r.orbitAngle) * 16;
      const targetZ = this.raid.inPerimeter && focusPos ? focusPos.z + Math.sin(r.orbitAngle) * 11 : fz + Math.sin(r.orbitAngle) * 16;
      const dx = targetX - r.x;
      const dz = targetZ - r.z;
      const len = Math.hypot(dx, dz) || 1;
      const moveSpeed = r.isLieutenant ? 7.4 : 8.6;
      const step = Math.min(len, moveSpeed * dt);
      r.x += (dx / len) * step;
      r.z += (dz / len) * step;
      r.yaw = Math.atan2(dx, dz);
      if (r.mesh) {
        r.mesh.position.set(r.x, 0, r.z);
        r.mesh.rotation.y = r.yaw;
      }

      // Allow high-speed ramming damage by player vehicle
      if (focusPos && this.app?.playerState?.inVehicle && speedLimit > 7 && this._ramCooldown <= 0) {
        const pDist = Math.hypot(focusPos.x - r.x, focusPos.z - r.z);
        if (pDist < 3.6) {
          this._ramCooldown = 0.42;
          const ramDmg = Math.min(72, Math.round(speedLimit * 2.6));
          this.app.cameraController?.addShake?.(0.28, 0.18);
          this.damageRaider(i, ramDmg);
          continue;
        }
      }

      // Light ranged skirmish pressure when player stands inside perimeter
      if (this.raid.inPerimeter && focusPos && !insideInterior) {
        r.fireCooldown -= dt;
        if (r.fireCooldown <= 0) {
          r.fireCooldown = r.isLieutenant ? 1.8 : 2.5 + Math.random() * 1.1;
          const dPlayer = Math.hypot(focusPos.x - r.x, focusPos.z - r.z);
          if (dPlayer < 32 && this.app?.combat?.applyPlayerDamage) {
            this.app.combat.applyPlayerDamage(r.isLieutenant ? 6 : 4);
          }
        }
      }
    }

    this.app?.hud?.setTurfRaidStatus?.(this.getHudStatus());
  }

  getHudStatus() {
    if (!this.raid.active) return null;
    return {
      frontName: this.raid.frontName,
      wave: this.raid.wave,
      totalWaves: this.raid.totalWaves,
      enemiesAlive: this.raid.enemiesAlive,
      timeRemainingSec: Math.ceil(this.raid.timeRemainingSec),
      inPerimeter: this.raid.inPerimeter,
    };
  }

  getMinimapAlerts() {
    this._tempAlerts.length = 0;
    if (this.raid.active) {
      this._tempAlerts.push({
        x: this.raid.frontPosition[0],
        z: this.raid.frontPosition[2],
        label: this.raid.frontName,
        kind: 'raid',
      });
    } else if (this.suspendedFrontIds.size > 0) {
      for (const id of this.suspendedFrontIds) {
        const def = EMPIRE_FRONTS[id];
        if (def?.position) {
          this._tempAlerts.push({ x: def.position[0], z: def.position[2], label: def.name, kind: 'suspended' });
        }
      }
    }
    return this._tempAlerts;
  }

  toSaveData() {
    return {
      factionReputation: { ...this.factionReputation },
      turfState: {
        raidCooldownSec: Math.max(30, Math.round(this.raidCooldownSec || TURF_RAID_CONSTANTS.DEFAULT_COOLDOWN_SEC)),
        suspendedFrontIds: Array.from(this.suspendedFrontIds),
        totalRaidsWon: this.totalRaidsWon,
        totalRaidsLost: this.totalRaidsLost,
        lastRaidFrontId: this.lastRaidFrontId,
      },
    };
  }

  fromSaveData(data) {
    if (!data || typeof data !== 'object') return;
    if (data.factionReputation && typeof data.factionReputation === 'object') {
      for (const id of FACTION_IDS) {
        if (data.factionReputation[id] !== undefined) {
          this.factionReputation[id] = clampReputation(data.factionReputation[id]);
        }
      }
    }
    const ts = data.turfState;
    if (ts && typeof ts === 'object') {
      if (Number.isFinite(ts.raidCooldownSec)) {
        this.raidCooldownSec = Math.max(30, ts.raidCooldownSec);
      }
      this.suspendedFrontIds = new Set(
        Array.isArray(ts.suspendedFrontIds) ? ts.suspendedFrontIds.filter((id) => typeof id === 'string') : [],
      );
      this.totalRaidsWon = Math.max(0, Math.floor(Number(ts.totalRaidsWon) || 0));
      this.totalRaidsLost = Math.max(0, Math.floor(Number(ts.totalRaidsLost) || 0));
      this.lastRaidFrontId = typeof ts.lastRaidFrontId === 'string' ? ts.lastRaidFrontId : null;
      this._syncSuspendedToEmpire();
    }
  }

  dispose() {
    this._clearRaiders();
    this._clearCrates();
  }
}
