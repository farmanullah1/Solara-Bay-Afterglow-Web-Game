import * as THREE from 'three';
import { clamp } from '../engine/Time.js';
import { AI_STATES, canPerceiveTarget } from './AgentPerception.js';
import { computePitIntercept } from '../gameplay/TacticalPursuitSystem.js';
import { eventBus } from '../app/EventBus.js';

export function isPointInSpotlightCone(targetPos, chopperPos, spotTargetPos, coneRadius = 11.5) {
  if (!targetPos || !chopperPos || !spotTargetPos) return false;
  const r = Math.max(0.5, Number(coneRadius) || 11.5);
  const dx = (targetPos.x || 0) - (spotTargetPos.x || 0);
  const dz = (targetPos.z || 0) - (spotTargetPos.z || 0);
  if (dx * dx + dz * dz > r * r) return false;
  const cx = (chopperPos.x || 0) - (spotTargetPos.x || 0);
  const cz = (chopperPos.z || 0) - (spotTargetPos.z || 0);
  return cx * cx + cz * cz <= 64 * 64;
}

export function makeSwatVanMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x151e2e, roughness: 0.52, metalness: 0.45 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.8 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.55, 5.2), bodyMat);
  chassis.position.set(0, 1.15, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.25), bodyMat);
  hood.position.set(0, 0.85, 2.95);
  hood.castShadow = true;
  g.add(hood);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 4.9), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 }));
  stripe.position.set(0, 1.18, -0.05);
  g.add(stripe);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.58, 0.14), glassMat);
  windshield.position.set(0, 1.52, 2.58);
  windshield.rotation.x = -0.18;
  g.add(windshield);

  const bullBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.24), trimMat);
  bullBar.position.set(0, 0.72, 3.68);
  g.add(bullBar);

  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 3.2), trimMat);
  roofRack.position.set(0, 1.98, -0.4);
  g.add(roofRack);

  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelCoords = [
    [-1.12, 0.46, 2.05],
    [1.12, 0.46, 2.05],
    [-1.12, 0.46, -1.55],
    [1.12, 0.46, -1.55],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    g.add(w);
  }

  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
  for (const sx of [-0.75, 0.75]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), headMat);
    hl.position.set(sx, 0.9, 3.59);
    g.add(hl);
  }

  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.28), trimMat);
  barBase.position.set(0, 2.04, 1.65);
  g.add(barBase);
  const redLight = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.24), new THREE.MeshBasicMaterial({ color: 0xff2b4a }));
  redLight.position.set(-0.34, 2.12, 1.65);
  redLight.visible = false;
  g.add(redLight);
  const blueLight = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.24), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  blueLight.position.set(0.34, 2.12, 1.65);
  blueLight.visible = false;
  g.add(blueLight);

  g.userData.siren = [redLight, blueLight];
  g.userData.paintMeshes = [chassis, hood];
  g.userData.baseColor = 0x151e2e;
  g.userData.isSwatVan = true;
  g.userData.health = 160;
  return g;
}

export function makePoliceChopperMesh() {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.42, metalness: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.75, transparent: true, opacity: 0.72 });

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 4.4), hullMat);
  fuselage.position.set(0, 0, 0);
  g.add(fuselage);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.36, 4.1), stripeMat);
  belly.position.set(0, -0.52, 0.05);
  g.add(belly);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.2, 1.5), glassMat);
  nose.position.set(0, 0.04, 2.55);
  g.add(nose);

  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 5.2), hullMat);
  tailBoom.position.set(0, 0.22, -4.4);
  g.add(tailBoom);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.85, 1.1), stripeMat);
  fin.position.set(0, 0.86, -6.75);
  g.add(fin);

  const tailPlane = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.55), darkMat);
  tailPlane.position.set(0, 0.28, -6.2);
  g.add(tailPlane);

  for (const sx of [-1.05, 1.05]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 4.5), darkMat);
    skid.position.set(sx, -1.35, 0.2);
    g.add(skid);
    for (const sz of [-0.95, 1.15]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.14), darkMat);
      strut.position.set(sx * 0.85, -1.02, sz);
      g.add(strut);
    }
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 8), darkMat);
  mast.position.set(0, 1.15, 0.2);
  g.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.58, 0.2);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.08, 0.36), darkMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 10.6), darkMat);
  mainRotor.add(blade1, blade2);
  g.add(mainRotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.28, 1.2, -6.95);
  const tBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.18), darkMat);
  const tBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 1.9), darkMat);
  tailRotor.add(tBlade1, tBlade2);
  g.add(tailRotor);

  const redStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.32), new THREE.MeshBasicMaterial({ color: 0xff2b4a }));
  redStrobe.position.set(0, 1.72, -6.75);
  g.add(redStrobe);
  const blueStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.32), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  blueStrobe.position.set(0, -0.82, 0.8);
  g.add(blueStrobe);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfffbe0 }));
  lamp.position.set(0, -0.86, 2.45);
  g.add(lamp);

  // Additive volumetric beam cone anchored at the searchlight lens
  const coneGeo = new THREE.ConeGeometry(10.5, 32, 20, 1, true);
  coneGeo.translate(0, -16, 0);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xe6f6ff,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.set(0, -0.9, 2.45);
  g.add(cone);

  // Ground pool disc managed separately in scene coordinates
  const poolGeo = new THREE.CircleGeometry(10.5, 24);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xfffbe0,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.visible = false;

  g.visible = false;
  g.userData.mainRotor = mainRotor;
  g.userData.tailRotor = tailRotor;
  g.userData.siren = [redStrobe, blueStrobe];
  g.userData.spotlightCone = cone;
  g.userData.spotlightPool = pool;
  g.userData.isChopper = true;
  return g;
}

const lerpAngle = (a, b, t) => {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

export function computePerformanceResponseTier(perfContext = {}, heatLevel = 0) {
  const preset = perfContext.qualityPreset || 'auto';
  const avgFps = Number.isFinite(perfContext.avgFps) ? perfContext.avgFps : 60;
  const p95Ms = Number.isFinite(perfContext.p95Ms) ? perfContext.p95Ms : 16;
  const isSoftware = Boolean(perfContext.isSoftwareGl);

  let tier = 'full';
  if (preset === 'low' || isSoftware || (avgFps > 0 && avgFps < 36) || p95Ms > 28) {
    tier = 'throttled';
  } else if (preset === 'medium' || (avgFps > 0 && avgFps < 48) || p95Ms > 21) {
    tier = 'balanced';
  }

  const baseDesired = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 6 }[clamp(heatLevel, 0, 5)] || 0;
  if (tier === 'throttled') {
    return {
      tier,
      maxUnits: Math.min(2, baseDesired),
      maxRoadblocks: 0,
      backupCooldown: 14,
    };
  }
  if (tier === 'balanced') {
    return {
      tier,
      maxUnits: Math.min(3, baseDesired),
      maxRoadblocks: heatLevel >= 4 ? 1 : 0,
      backupCooldown: 10,
    };
  }
  return {
    tier,
    maxUnits: baseDesired,
    maxRoadblocks: heatLevel >= 4 ? 2 : 0,
    backupCooldown: 7.5,
  };
}

export class PoliceUnit {
  constructor(mesh, gameApp, index = 0) {
    this.index = index;
    this.id = `police.${index}`;
    this.mesh = mesh;
    this.app = gameApp;
    this.mesh.visible = false;
    this.state = 'idle'; // idle | patrol | investigate | pursue | intercept | search | roadblock | arrest | cooldown
    this.aiState = AI_STATES.IDLE;
    this.velocity = 0;
    this.lastSiren = 0;
    this.targetPos = null;
    this.lastKnownPos = null;
    this.searchTimer = 0;
    this.searchOrbitAngle = index * 1.9;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.investigateTimer = 0;
    this.cooldownTimer = 0;
    this.pursuitAggression = 1.0;
    this.viewRange = 46;
    this.fovDeg = 115;
    this.hasLOS = false;
    this.lastPerceptionDist = Infinity;
    this.suppression = 0;
    this.suppressionTimer = 0;
    this.stagger = 0;
    this.staggerTimer = 0;
    this.attackTelegraphTimer = 0;
    this.attackCooldown = 0;
    this.telegraphActive = false;
    this.patrolLaneCoord = [-60, -30, 0, 30, 60][index % 5];
    this.patrolDir = index % 2 === 0 ? 1 : -1;
    this._targetPosVec = new THREE.Vector3();
    this._lastKnownPosVec = new THREE.Vector3();
    this._safeDir = new THREE.Vector3();
    this._toTarget = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._next = new THREE.Vector3();
    this._aim = new THREE.Vector3();
    this._sweep = new THREE.Vector3();
    this._wp = new THREE.Vector3();
  }

  spawnNear(pos, dir, role = 'pursue') {
    const safeDir = dir && dir.lengthSq() > 0.001
      ? this._safeDir.copy(dir).normalize()
      : this._safeDir.set(0, 0, 1);
    const sideOffset = (this.index % 3 - 1) * 8;
    const distBack = role === 'roadblock' ? 46 : (36 + (this.index % 3) * 6);
    const sx = clamp(pos.x - safeDir.x * distBack - safeDir.z * sideOffset, -112, 112);
    const sz = clamp(pos.z - safeDir.z * distBack + safeDir.x * sideOffset, -112, 112);
    this.mesh.position.set(sx, 0, sz);
    this.mesh.rotation.y = Math.atan2(pos.x - sx, pos.z - sz);
    this.mesh.visible = true;
    this.state = role;
    this.aiState = role === 'roadblock' ? AI_STATES.PATROL : AI_STATES.CHASE;
    this.velocity = role === 'roadblock' ? 0 : 6;
    this._targetPosVec.copy(pos);
    this.targetPos = this._targetPosVec;
    this._lastKnownPosVec.copy(pos);
    this.lastKnownPos = this._lastKnownPosVec;
    this.searchTimer = 0;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.investigateTimer = 0;
    this.cooldownTimer = 0;
    this.pursuitAggression = 1.0;
    this.hasLOS = false;
    this.suppression = 0;
    this.suppressionTimer = 0;
    this.stagger = 0;
    this.staggerTimer = 0;
    this.attackTelegraphTimer = 0;
    this.attackCooldown = 0;
    this.telegraphActive = false;
    this.mesh.userData.health = 100;
  }

  evaluatePerception(playerPos, worldBuilder = null) {
    if (!playerPos || this.state === 'idle') {
      this.hasLOS = false;
      this.lastPerceptionDist = Infinity;
      return { visible: false, distance: Infinity, hasLOS: false };
    }
    const res = canPerceiveTarget({
      observerPos: this.mesh.position,
      observerYaw: this.mesh.rotation.y,
      targetPos: playerPos,
      viewRange: this.viewRange,
      fovDeg: this.fovDeg,
      proximityRadius: 6.5,
      worldBuilder,
    });
    this.hasLOS = res.visible;
    this.lastPerceptionDist = res.distance;
    if (res.visible) {
      this._lastKnownPosVec.copy(playerPos);
      this.lastKnownPos = this._lastKnownPosVec;
    }
    return res;
  }

  _driveToward(dt, destPos, maxSpeed, turnRate = 1.6, worldBuilder = null) {
    const toTarget = this._toTarget.set(destPos.x - this.mesh.position.x, 0, destPos.z - this.mesh.position.z);
    const distance = toTarget.length();
    if (distance > 1.0) {
      const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
      this.mesh.rotation.y = lerpAngle(this.mesh.rotation.y, desiredYaw, clamp(dt * turnRate, 0, 1));
      this.velocity = Math.min(this.velocity + dt * 7.5, maxSpeed);
      const forward = this._fwd.set(Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y));
      const next = this._next.copy(this.mesh.position).addScaledVector(forward, this.velocity * dt);
      if (worldBuilder && worldBuilder.collidesWithBuildings(next, 1.35)) {
        // Steer around corner obstacle rather than sticking
        this.mesh.rotation.y += (this.index % 2 === 0 ? 1 : -1) * 1.9 * dt;
        this.velocity *= 0.65;
      } else {
        next.x = clamp(next.x, -116, 116);
        next.z = clamp(next.z, -116, 116);
        this.mesh.position.copy(next);
      }
    } else {
      this.velocity = Math.max(0, this.velocity - dt * 10);
    }
    return distance;
  }

  pursue(dt, targetPos, heatLevel, worldBuilder = null, targetVel = null) {
    this.aiState = AI_STATES.CHASE;
    const aggMulti = this.app && this.app.difficulty ? this.app.difficulty.policeAggressionMultiplier : 1.0;
    const speedMulti = this.app && this.app.difficulty ? this.app.difficulty.policeSpeedMultiplier : 1.0;
    const sup = clamp(this.suppression || 0, 0, 1);
    const suppressionSpeedScale = 1 - sup * 0.42;
    const suppressionTurnScale = 1 - sup * 0.35;
    const maxSpeed = (14 + heatLevel * 3.1) * speedMulti * suppressionSpeedScale;

    const aimPos = this._aim.copy(targetPos);
    if (this.state === 'intercept' && targetVel) {
      aimPos.addScaledVector(targetVel, 0.75);
    } else if (heatLevel >= 2 && targetVel && this.mesh?.position) {
      const pit = computePitIntercept(this.mesh.position, targetPos, targetVel, heatLevel);
      aimPos.x = pit.x;
      aimPos.z = pit.z;
    }
    this._targetPosVec.copy(aimPos);
    this.targetPos = this._targetPosVec;
    return this._driveToward(dt, aimPos, maxSpeed, 1.65 * this.pursuitAggression * aggMulti * suppressionTurnScale, worldBuilder);
  }

  investigate(dt, worldBuilder = null) {
    this.aiState = AI_STATES.INVESTIGATE;
    this.investigateTimer += dt;
    if (!this.targetPos) return 999;
    return this._driveToward(dt, this.targetPos, 11, 1.3, worldBuilder);
  }

  search(dt, worldBuilder = null) {
    this.aiState = AI_STATES.INVESTIGATE;
    this.searchTimer += dt;
    const center = this.lastKnownPos || this.targetPos;
    if (!center) return;
    // Sweep circular search pattern around last-known position instead of cheating toward real player pos
    this.searchOrbitAngle += dt * 0.48;
    const radius = 16 + (this.index % 3) * 8;
    const sweepPoint = this._sweep.set(
      clamp(center.x + Math.cos(this.searchOrbitAngle) * radius, -114, 114),
      0,
      clamp(center.z + Math.sin(this.searchOrbitAngle) * radius, -114, 114),
    );
    this._targetPosVec.copy(sweepPoint);
    this.targetPos = this._targetPosVec;
    this._driveToward(dt, sweepPoint, 11.5, 1.4, worldBuilder);
  }

  patrol(dt, worldBuilder = null) {
    this.aiState = AI_STATES.PATROL;
    const nextZ = this.mesh.position.z + this.patrolDir * 8.5 * dt;
    if (Math.abs(nextZ) > 102) this.patrolDir *= -1;
    const wp = this._wp.set(this.patrolLaneCoord, 0, clamp(nextZ, -104, 104));
    this._targetPosVec.copy(wp);
    this.targetPos = this._targetPosVec;
    this._driveToward(dt, wp, 8.5, 1.2, worldBuilder);
  }

  roadblock(dt) {
    this.aiState = AI_STATES.PATROL;
    this.roadblockTimer += dt;
    this.velocity = 0;
  }

  cooldown(dt, worldBuilder = null) {
    this.aiState = AI_STATES.PATROL;
    this.cooldownTimer += dt;
    this.patrol(dt, worldBuilder);
  }

  updateSiren(dt) {
    this.lastSiren += dt;
    if (this.lastSiren > 0.20) {
      this.lastSiren = 0;
      const [red, blue] = this.mesh.userData.siren || [];
      if (red && blue) {
        const activeLights = this.state !== 'idle' && this.state !== 'patrol' && this.state !== 'cooldown';
        if (!activeLights) {
          red.visible = false;
          blue.visible = false;
        } else {
          red.visible = Math.floor(Date.now() * 0.008) % 2 === 0;
          blue.visible = !red.visible;
        }
      }
    }
  }

  deactivate() {
    this.state = 'idle';
    this.aiState = AI_STATES.IDLE;
    this.mesh.visible = false;
    this.velocity = 0;
    this.targetPos = null;
    this.lastKnownPos = null;
    this.searchTimer = 0;
    this.arrestTimer = 0;
    this.roadblockTimer = 0;
    this.investigateTimer = 0;
    this.cooldownTimer = 0;
    this.hasLOS = false;
    this.lastPerceptionDist = Infinity;
    this.pursuitAggression = 1.0;
    this.suppression = 0;
    this.suppressionTimer = 0;
    this.stagger = 0;
    this.staggerTimer = 0;
    this.attackTelegraphTimer = 0;
    this.attackCooldown = 0;
    this.telegraphActive = false;
    this.mesh.userData.health = 100;
    const [red, blue] = this.mesh.userData.siren || [];
    if (red) red.visible = false;
    if (blue) blue.visible = false;
  }
}

export class PoliceController {
  constructor(gameApp) {
    this.app = gameApp;
    this.units = [];
    this.maxUnitsByHeat = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 6 };
    this.roadblockUnits = 0;
    this.backupTimer = 0;
    this.lastTierInfo = computePerformanceResponseTier({}, 0);
    this._safeDir = new THREE.Vector3();
    this._negDir = new THREE.Vector3();
    this._aheadPos = new THREE.Vector3();
    this._spawnDir = new THREE.Vector3();
    this._roadDir = new THREE.Vector3();
    this.chopper = null;
    this.chopperPool = null;
    this.chopperActive = false;
    this.chopperAngle = 0;
    this.chopperSweepTime = 0;
    this.chopperSirenTimer = 0;
    this.chopperSpotlightPos = new THREE.Vector3();
    this.spotlightLocked = false;
    this._lastSpotlightLocked = false;
    this._chopperTarget = new THREE.Vector3();
    this._chopperSpotGoal = new THREE.Vector3();
    this._chopperBeamDir = new THREE.Vector3();
    this._chopperUpAxis = new THREE.Vector3(0, -1, 0);
    this.spikeStrips = [];
    this.roadblockFlares = [];
    this._lastRoadblockEmitCount = 0;
  }

  attachChopper(mesh, scene = null) {
    this.chopper = mesh;
    this.chopperPool = mesh?.userData?.spotlightPool || null;
    if (this.chopper) this.chopper.visible = false;
    if (this.chopperPool) {
      this.chopperPool.visible = false;
      if (scene && !this.chopperPool.parent) scene.add(this.chopperPool);
    }
  }

  addUnit(mesh) {
    this.units.push(new PoliceUnit(mesh, this.app, this.units.length));
  }

  getUnitCountForHeat(heatLevel, perfContext = {}) {
    return computePerformanceResponseTier(perfContext, heatLevel).maxUnits;
  }

  hasAnyLineOfSight(playerPos) {
    if (!playerPos) return false;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].state !== 'idle' && this.units[i].hasLOS) return true;
    }
    return false;
  }

  spawnUnits(count, pos, dir) {
    let spawned = 0;
    for (let i = 0; i < this.units.length; i++) {
      const unit = this.units[i];
      if ((unit.state === 'idle' || unit.state === 'patrol' || unit.state === 'cooldown') && spawned < count) {
        const role = spawned === 1 && count >= 2 ? 'intercept' : 'pursue';
        unit.spawnNear(pos, dir, role);
        spawned++;
      }
    }
    return spawned;
  }

  spawnRoadblock(pos, dir) {
    const safeDir = dir && dir.lengthSq() > 0.001
      ? this._safeDir.copy(dir).normalize()
      : this._safeDir.set(0, 0, 1);
    const aheadPos = this._aheadPos.copy(pos).addScaledVector(safeDir, 52);
    aheadPos.x = clamp(aheadPos.x, -108, 108);
    aheadPos.z = clamp(aheadPos.z, -108, 108);
    const negDir = this._negDir.copy(safeDir).negate();
    // Prefer armored SWAT van units for 4-5 star roadblocks
    const orderedUnits = this.units.slice().sort((a, b) => (b.mesh?.userData?.isSwatVan ? 1 : 0) - (a.mesh?.userData?.isSwatVan ? 1 : 0));
    for (const unit of orderedUnits) {
      if (unit.state === 'idle' || unit.state === 'cooldown') {
        unit.spawnNear(aheadPos, negDir, 'roadblock');
        unit.mesh.position.copy(aheadPos);
        const roadYaw = Math.atan2(pos.x - aheadPos.x, pos.z - aheadPos.z) + Math.PI * 0.5;
        unit.mesh.rotation.y = roadYaw;
        this.roadblockUnits++;
        this._spawnRoadblockProps(aheadPos, roadYaw, Boolean(this._includeSpikeStrips));
        eventBus.emit('pursuit:roadblock', {
          active: true,
          count: this.roadblockUnits,
        });
        return true;
      }
    }
    return false;
  }

  _spawnRoadblockProps(centerPos, roadYaw, withSpikeStrip = false) {
    const scene = this.app?.renderer?.scene || this.units[0]?.mesh?.parent || null;
    if (!scene) return;
    // Flashing red barricade flares flanking the cruiser
    const flareGeo = new THREE.SphereGeometry(0.16, 6, 5);
    const flareMat = new THREE.MeshBasicMaterial({ color: 0xff2b4a });
    for (const side of [-3.4, 3.4]) {
      if (this.roadblockFlares.length >= 12) break;
      const fx = centerPos.x + Math.cos(roadYaw) * side;
      const fz = centerPos.z - Math.sin(roadYaw) * side;
      const flare = new THREE.Mesh(flareGeo, flareMat);
      flare.name = 'roadblock_flare';
      flare.position.set(fx, 0.16, fz);
      scene.add(flare);
      this.roadblockFlares.push(flare);
    }

    // Lane-spanning spike strip at heat 4+ (up to 3 active strips)
    if (withSpikeStrip && this.spikeStrips.length < 3) {
      const stripGroup = new THREE.Group();
      stripGroup.name = 'police_spike_strip';
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.08, 0.52),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.4 }),
      );
      base.position.y = 0.04;
      stripGroup.add(base);
      const spikeGeo = new THREE.ConeGeometry(0.06, 0.18, 4);
      const spikeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.9 });
      for (let s = -2.8; s <= 2.8; s += 0.7) {
        const sp = new THREE.Mesh(spikeGeo, spikeMat);
        sp.position.set(s, 0.14, 0);
        stripGroup.add(sp);
      }
      const offsetX = centerPos.x + Math.cos(roadYaw) * 5.2;
      const offsetZ = centerPos.z - Math.sin(roadYaw) * 5.2;
      stripGroup.position.set(offsetX, 0, offsetZ);
      stripGroup.rotation.y = roadYaw;
      scene.add(stripGroup);
      this.spikeStrips.push({
        mesh: stripGroup,
        x: offsetX,
        z: offsetZ,
        yaw: roadYaw,
        halfLength: 3.4,
        halfWidth: 0.6,
        triggered: false,
      });
    }
  }

  checkSpikeStripHit(pos, radius = 1.2) {
    if (!pos || this.spikeStrips.length === 0) return false;
    for (let i = 0; i < this.spikeStrips.length; i++) {
      const st = this.spikeStrips[i];
      if (st.triggered) continue;
      const dx = (pos.x || 0) - st.x;
      const dz = (pos.z || 0) - st.z;
      const cos = Math.cos(-st.yaw);
      const sin = Math.sin(-st.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= st.halfLength + radius && Math.abs(lz) <= st.halfWidth + radius * 0.6) {
        st.triggered = true;
        if (st.mesh) st.mesh.visible = false;
        eventBus.emit('pursuit:spikeStrip', { hit: true, durationSec: 12 });
        return true;
      }
    }
    return false;
  }

  _clearRoadblockProps() {
    for (let i = 0; i < this.roadblockFlares.length; i++) {
      const fl = this.roadblockFlares[i];
      fl.parent?.remove?.(fl);
      fl.geometry?.dispose?.();
      fl.material?.dispose?.();
    }
    this.roadblockFlares = [];
    for (let i = 0; i < this.spikeStrips.length; i++) {
      const st = this.spikeStrips[i];
      if (st.mesh) {
        st.mesh.parent?.remove?.(st.mesh);
        st.mesh.traverse?.((c) => {
          c.geometry?.dispose?.();
          c.material?.dispose?.();
        });
      }
    }
    this.spikeStrips = [];
  }

  /**
   * Dispatches nearby idle/patrol units to investigate gunfire/noise without immediate wanted spike.
   */
  investigateLocation(pos) {
    if (!pos) return false;
    for (const unit of this.units) {
      if (unit.state === 'idle' || unit.state === 'patrol') {
        if (unit.state === 'idle') {
          this._spawnDir.set(-1, 0, 1);
          unit.spawnNear(pos, this._spawnDir, 'investigate');
        } else {
          unit.state = 'investigate';
          unit.aiState = AI_STATES.INVESTIGATE;
          unit._targetPosVec.copy(pos);
          unit.targetPos = unit._targetPosVec;
          unit.investigateTimer = 0;
        }
        return true;
      }
    }
    return false;
  }

  update(dt, lastKnownOrTargetPos, heatLevel, playerInVehicle, playerSpeed, actualPlayerPos, worldBuilder = null, perfContext = {}, playerVel = null) {
    const tierInfo = computePerformanceResponseTier(perfContext, heatLevel);
    this.lastTierInfo = tierInfo;

    const realPos = actualPlayerPos || lastKnownOrTargetPos;
    const searchPos = lastKnownOrTargetPos || realPos;

    // Sync active roadblock count in case units transitioned or deactivated
    let rbCount = 0;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].state === 'roadblock') rbCount++;
    }
    this.roadblockUnits = rbCount;

    if (heatLevel === 0) {
      let cooldownRemaining = 0;
      for (const unit of this.units) {
        if (unit.state === 'patrol') {
          unit.patrol(dt, worldBuilder);
          unit.evaluatePerception(realPos, worldBuilder);
          unit.updateSiren(dt);
          continue;
        }
        if (unit.state === 'investigate') {
          unit.evaluatePerception(realPos, worldBuilder);
          unit.investigate(dt, worldBuilder);
          if (unit.investigateTimer > 8) unit.deactivate();
          unit.updateSiren(dt);
          continue;
        }
        if (unit.state === 'cooldown') {
          cooldownRemaining++;
          unit.cooldown(dt, worldBuilder);
          if (unit.cooldownTimer > 5.0) unit.deactivate();
          unit.updateSiren(dt);
          continue;
        }
        if (unit.state !== 'idle') {
          unit.state = 'cooldown';
          unit.cooldownTimer = 0;
        }
      }
      if (cooldownRemaining === 0) this.roadblockUnits = 0;
      this._updateChopper(dt, 0, realPos, searchPos);
      return {
        pursuitDistance: null,
        arrest: false,
        roadblocks: 0,
        anyLOS: false,
        spotlightLocked: false,
        chopperActive: false,
        performanceTier: tierInfo.tier,
      };
    }

    let activeCount = 0;
    for (const unit of this.units) {
      if (unit.state !== 'idle' && unit.state !== 'cooldown') activeCount++;
    }

    // Performance-aware backup spawning
    if (activeCount < tierInfo.maxUnits && searchPos) {
      this.backupTimer += dt;
      if (activeCount === 0 || this.backupTimer >= tierInfo.backupCooldown) {
        this.backupTimer = 0;
        this._spawnDir.set(-1, 0, 1).normalize();
        this.spawnUnits(tierInfo.maxUnits - activeCount, searchPos, this._spawnDir);
      }
    } else {
      this.backupTimer = 0;
    }

    // Performance-aware roadblocks at Heat 3+ and spike strips at Heat 4+
    this._includeSpikeStrips = heatLevel >= 4;
    const minRoadblocks = heatLevel >= 3 ? Math.max(1, tierInfo.maxRoadblocks) : 0;
    if (heatLevel >= 3 && this.roadblockUnits < minRoadblocks && searchPos) {
      const roadDir = playerVel && playerVel.lengthSq() > 0.5
        ? this._roadDir.copy(playerVel).normalize()
        : this._roadDir.set(0, 0, 1);
      if (activeCount < this.units.length) {
        this.spawnRoadblock(searchPos, roadDir);
      }
    }

    let closestDistance = null;
    let arrest = false;
    let anyLOS = false;

    for (const unit of this.units) {
      if (unit.state === 'idle') continue;

      if (unit.suppressionTimer > 0) {
        unit.suppressionTimer = Math.max(0, unit.suppressionTimer - dt);
      } else if (unit.suppression > 0) {
        unit.suppression = Math.max(0, unit.suppression - dt * 0.38);
      }
      if (unit.staggerTimer > 0) {
        unit.staggerTimer = Math.max(0, unit.staggerTimer - dt);
      } else if (unit.stagger > 0) {
        unit.stagger = Math.max(0, unit.stagger - dt * 22);
      }
      if (unit.attackCooldown > 0) {
        unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
      }

      const perc = unit.evaluatePerception(realPos, worldBuilder);
      if (perc.visible) anyLOS = true;

      if (unit.state === 'search' && perc.visible) {
        unit.state = 'pursue';
      } else if ((unit.state === 'pursue' || unit.state === 'intercept') && !perc.visible && unit.lastKnownPos) {
        // After losing visual contact, follow last-known position -> switch into search sweep
        const distLkp = unit.mesh.position.distanceTo(unit.lastKnownPos);
        if (distLkp < 7.5 || perc.distance > unit.viewRange * 1.15) {
          unit.state = 'search';
          unit.searchTimer = 0;
        }
      }

      if (unit.state === 'pursue' || unit.state === 'intercept') {
        const dest = perc.visible && realPos ? realPos : (unit.lastKnownPos || searchPos);
        const dist = unit.pursue(dt, dest, heatLevel, worldBuilder, playerVel);
        if (dist !== null && (closestDistance === null || dist < closestDistance)) {
          closestDistance = dist;
        }
        const realDist = realPos ? unit.mesh.position.distanceTo(realPos) : dist;
        if (realDist < 4.8 && perc.visible && (playerSpeed < 4.5 || !playerInVehicle)) {
          unit.arrestTimer += dt;
          if (unit.arrestTimer > 2.2) {
            arrest = true;
            unit.state = 'arrest';
          }
        } else {
          unit.arrestTimer = 0;
        }
      } else if (unit.state === 'search') {
        unit.search(dt, worldBuilder);
        const dist = realPos ? realPos.distanceTo(unit.mesh.position) : 999;
        if (closestDistance === null || dist < closestDistance) closestDistance = dist;
      } else if (unit.state === 'investigate') {
        unit.investigate(dt, worldBuilder);
        if (perc.visible) unit.state = 'pursue';
      } else if (unit.state === 'roadblock') {
        unit.roadblock(dt);
        if (perc.visible && perc.distance < 18 && playerSpeed > 8) {
          // Join pursuit if suspect blows past roadblock
          unit.state = 'pursue';
        }
        const dist = realPos ? realPos.distanceTo(unit.mesh.position) : 999;
        if (closestDistance === null || dist < closestDistance) closestDistance = dist;
      } else if (unit.state === 'cooldown') {
        unit.cooldown(dt, worldBuilder);
        if (unit.cooldownTimer > 4.0) unit.deactivate();
      }

      unit.updateSiren(dt);
    }

    this._updateChopper(dt, heatLevel, realPos, searchPos);

    return {
      pursuitDistance: closestDistance,
      arrest,
      roadblocks: this.roadblockUnits,
      anyLOS,
      spotlightLocked: this.spotlightLocked,
      chopperActive: this.chopperActive,
      performanceTier: tierInfo.tier,
    };
  }

  _updateChopper(dt, heatLevel, realPos, searchPos) {
    const shouldFly = Boolean(this.chopper && heatLevel >= 5 && (searchPos || realPos));
    if (!shouldFly) {
      this.chopperActive = false;
      this.spotlightLocked = false;
      if (this.chopper) this.chopper.visible = false;
      if (this.chopperPool) this.chopperPool.visible = false;
      if (this._lastSpotlightLocked) {
        this._lastSpotlightLocked = false;
        eventBus.emit('pursuit:spotlightLock', { locked: false, level: heatLevel, distance: Infinity });
      }
      return;
    }

    const center = searchPos || realPos;
    this.chopperActive = true;
    this.chopperAngle = (this.chopperAngle + dt * 0.65) % (Math.PI * 2);
    this.chopperSweepTime += dt;
    this.chopperSirenTimer += dt;

    const orbitRadius = 22;
    const alt = 26;
    this._chopperTarget.set(
      clamp(center.x + Math.cos(this.chopperAngle) * orbitRadius, -112, 112),
      alt,
      clamp(center.z + Math.sin(this.chopperAngle) * orbitRadius, -112, 112),
    );
    if (!this.chopper.visible) {
      this.chopper.position.copy(this._chopperTarget);
      this.chopperSpotlightPos.set(center.x, 0.14, center.z);
      this.chopper.visible = true;
    } else {
      const followT = 1 - Math.exp(-2.8 * dt);
      this.chopper.position.lerp(this._chopperTarget, followT);
    }

    // Face tangent of orbit toward pursuit center
    this.chopper.rotation.y = Math.atan2(center.x - this.chopper.position.x, center.z - this.chopper.position.z);
    if (this.chopper.userData.mainRotor) this.chopper.userData.mainRotor.rotation.y += dt * 18;
    if (this.chopper.userData.tailRotor) this.chopper.userData.tailRotor.rotation.x += dt * 26;
    if (this.chopperSirenTimer > 0.16) {
      this.chopperSirenTimer = 0;
      const [red, blue] = this.chopper.userData.siren || [];
      if (red && blue) {
        red.visible = !red.visible;
        blue.visible = !red.visible;
      }
    }

    // Sweep spotlight around real position when near orbit center, otherwise around search center
    const trackReal = realPos && Math.hypot(realPos.x - center.x, realPos.z - center.z) < 42;
    const anchor = trackReal ? realPos : center;
    const sweepX = Math.sin(this.chopperSweepTime * 0.95) * 6.5;
    const sweepZ = Math.cos(this.chopperSweepTime * 0.62) * 5.2;
    this._chopperSpotGoal.set(anchor.x + sweepX, 0.14, anchor.z + sweepZ);
    this.chopperSpotlightPos.lerp(this._chopperSpotGoal, 1 - Math.exp(-3.4 * dt));

    const cone = this.chopper.userData.spotlightCone;
    if (cone) {
      this._chopperBeamDir.set(
        this.chopperSpotlightPos.x - this.chopper.position.x,
        this.chopperSpotlightPos.y - (this.chopper.position.y - 0.9),
        this.chopperSpotlightPos.z - this.chopper.position.z,
      );
      const beamLen = Math.max(8, this._chopperBeamDir.length());
      cone.scale.set(1, beamLen / 32, 1);
      // Transform world beam direction into chopper local space before orienting cone
      const cosY = Math.cos(-this.chopper.rotation.y);
      const sinY = Math.sin(-this.chopper.rotation.y);
      const lx = this._chopperBeamDir.x * cosY - this._chopperBeamDir.z * sinY;
      const lz = this._chopperBeamDir.x * sinY + this._chopperBeamDir.z * cosY;
      this._chopperBeamDir.set(lx, this._chopperBeamDir.y, lz).normalize();
      cone.quaternion.setFromUnitVectors(this._chopperUpAxis, this._chopperBeamDir);
    }

    if (this.chopperPool) {
      this.chopperPool.visible = true;
      this.chopperPool.position.set(this.chopperSpotlightPos.x, 0.14, this.chopperSpotlightPos.z);
    }

    const locked = Boolean(realPos && isPointInSpotlightCone(realPos, this.chopper.position, this.chopperSpotlightPos, 11.5));
    this.spotlightLocked = locked;
    if (locked !== this._lastSpotlightLocked) {
      this._lastSpotlightLocked = locked;
      const dist = realPos ? Math.hypot(realPos.x - this.chopperSpotlightPos.x, realPos.z - this.chopperSpotlightPos.z) : Infinity;
      eventBus.emit('pursuit:spotlightLock', { locked, level: heatLevel, distance: Number(dist.toFixed(1)) });
    }
  }

  setSearch(pos, _radius) {
    for (const unit of this.units) {
      if (unit.state !== 'idle' && unit.state !== 'roadblock') {
        unit.state = 'search';
        unit.aiState = AI_STATES.INVESTIGATE;
        if (pos) {
          unit._lastKnownPosVec.copy(pos);
          unit.lastKnownPos = unit._lastKnownPosVec;
          unit._targetPosVec.copy(pos);
          unit.targetPos = unit._targetPosVec;
        } else {
          unit.targetPos = null;
        }
        unit.searchTimer = 0;
      }
    }
  }

  deactivateAll() {
    for (const unit of this.units) unit.deactivate();
    this.roadblockUnits = 0;
    this.backupTimer = 0;
    this.chopperActive = false;
    this.spotlightLocked = false;
    this._clearRoadblockProps();
    if (this.chopper) this.chopper.visible = false;
    if (this.chopperPool) this.chopperPool.visible = false;
    if (this._lastSpotlightLocked) {
      this._lastSpotlightLocked = false;
      eventBus.emit('pursuit:spotlightLock', { locked: false, level: 0, distance: Infinity });
    }
  }

  getUnits() { return this.units; }

  getDebugUnits() {
    return this.units.map((u) => ({
      id: u.id,
      state: u.state,
      aiState: u.aiState,
      position: u.mesh.position.clone(),
      yaw: u.mesh.rotation.y,
      fovDeg: u.fovDeg,
      viewRange: u.viewRange,
      hasLOS: u.hasLOS,
      suppression: Number((u.suppression || 0).toFixed(2)),
      targetPos: u.targetPos ? u.targetPos.clone() : null,
      lastKnownPos: u.lastKnownPos ? u.lastKnownPos.clone() : null,
    }));
  }
}
