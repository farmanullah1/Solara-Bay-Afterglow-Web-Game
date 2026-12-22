import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.window = globalThis.window || {
  performance: globalThis.performance,
  crypto: globalThis.crypto,
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  addEventListener() {},
  removeEventListener() {},
  AudioContext: class {
    constructor() { this.currentTime = 0; this.sampleRate = 44100; this.state = 'suspended'; this.destination = {}; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    createGain() {
      return { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }, connect() {}, disconnect() {} };
    }
    createDynamicsCompressor() {
      return {
        threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 },
        attack: { value: 0 }, release: { value: 0 }, connect() {}, disconnect() {},
      };
    }
    createConvolver() { return { buffer: null, connect() {}, disconnect() {} }; }
    createOscillator() {
      return { type: 'sine', frequency: { value: 0, setValueAtTime() {}, setTargetAtTime() {} }, connect() {}, disconnect() {}, start() {}, stop() {} };
    }
    createBiquadFilter() { return { type: 'bandpass', frequency: { value: 0 }, Q: { value: 1 }, connect() {} }; }
    createBuffer(channels, size) { return { getChannelData: () => new Float32Array(size) }; }
    createBufferSource() { return { buffer: null, connect() {}, start() {} }; }
  },
};

const { getVehicleDef, vehicleCatalog } = await import('../src/data/vehicles/vehicle-catalog.js');
const { makeVehicleMesh } = await import('../src/actors/CharacterController.js');
const { DISTRICT_DEFS, getZoneDisplayName, isInGatorMistBayou } = await import('../src/world/DistrictRegistry.js');
const { RADIO_STATION_LIST, RADIO_STATION_LABELS, SATIRICAL_ADS_1985, audioCatalog } = await import('../src/data/audio/audio-catalog.js');
const { equipmentCatalog } = await import('../src/data/combat/equipment-catalog.js');
const { getMission, getMissionIds, isMissionUnlocked } = await import('../src/data/missions/index.js');
const { validateMissionDefinition } = await import('../src/persistence/ContentValidator.js');
const { MissionSystem } = await import('../src/gameplay/MissionSystem.js');
const { EconomySystem } = await import('../src/gameplay/economy/EconomySystem.js');
const { EmpireSystem, EMPIRE_FRONTS } = await import('../src/gameplay/economy/EmpireSystem.js');
const { MiniGameSystem, MINIGAME_DEFS } = await import('../src/gameplay/MiniGameSystem.js');
const { validateSaveData, CURRENT_SAVE_SCHEMA_VERSION } = await import('../src/persistence/SaveManager.js');

test('Palm Mirage 1985 vehicle catalog and mesh factory build new vehicle classes', () => {
  for (const id of ['vehicle.coupe', 'vehicle.sedan', 'vehicle.sport', 'vehicle.muscle', 'vehicle.motorcycle', 'vehicle.golf-cart', 'vehicle.flatbed']) {
    assert.ok(vehicleCatalog[id], `missing vehicle ${id}`);
    const def = getVehicleDef(id);
    assert.equal(def.id, id);
    const mesh = makeVehicleMesh(id, def.color, false);
    assert.ok(mesh instanceof THREE.Group);
    assert.ok(mesh.children.length > 0, `${id} mesh should have parts`);
  }
});

test('Palm Mirage DistrictRegistry maps zones including Gator Mist Bayou while keeping 7 DISTRICT_DEFS', () => {
  assert.equal(Object.keys(DISTRICT_DEFS).length, 7);
  assert.equal(getZoneDisplayName(-80, 0), 'OCEAN MIRAGE STRIP');
  assert.equal(getZoneDisplayName(10, -70), 'HAVANA QUARTER');
  assert.equal(getZoneDisplayName(80, 0), 'MIRAGE DOWNTOWN');
  assert.equal(getZoneDisplayName(10, 50), 'ESTATE HEIGHTS');
  assert.equal(getZoneDisplayName(-80, -100), 'BREAKWATER DOCKS');
  assert.equal(getZoneDisplayName(-150, 0), 'CORAL CAYS');
  assert.equal(isInGatorMistBayou(98, 44), true);
  assert.equal(getZoneDisplayName(98, 44), 'GATOR MIST BAYOU');
});

test('Palm Mirage 1985 radio stations include 4 stations, DJ banter, and satirical commercials', () => {
  assert.equal(RADIO_STATION_LIST.length, 5);
  for (const id of RADIO_STATION_LIST) {
    assert.ok(RADIO_STATION_LABELS[id]);
    if (id !== 'none') {
      const station = audioCatalog.radio[id];
      assert.ok(station, `missing radio station ${id}`);
      assert.ok(Array.isArray(station.cues) && station.cues.length >= 2);
    }
  }
  assert.ok(SATIRICAL_ADS_1985.length >= 4);
});

test('Palm Mirage arsenal defines 12-gauge Pump Shotgun, M4-85 Carbine, and RPG-85 Launcher', () => {
  const shotgun = equipmentCatalog.weapons['weapon.shotgun'];
  const rifle = equipmentCatalog.weapons['weapon.assault-rifle'];
  const rpg = equipmentCatalog.weapons['weapon.launcher'];
  assert.equal(shotgun.pellets, 6);
  assert.ok(shotgun.spreadAngle > 0);
  assert.equal(rifle.magazineSize, 30);
  assert.equal(rpg.explosive, true);
  assert.ok(rpg.blastRadius >= 6);
});

test('Palm Mirage 5-mission story arc validates and MissionSystem runs destroy-target & assassinate', async () => {
  const storyIds = [
    'mission.stolen-sunset',
    'mission.sals-debt',
    'mission.camila-sting',
    'mission.chrome-vendetta',
    'mission.kingpin-mansion',
  ];
  const allIds = getMissionIds();
  for (const id of storyIds) {
    assert.ok(allIds.includes(id), `expected ${id} in mission index`);
    const def = await getMission(id);
    assert.ok(def);
    const val = validateMissionDefinition(def);
    assert.equal(val.valid, true, `mission ${id} invalid: ${JSON.stringify(val.errors)}`);
  }

  assert.equal(await isMissionUnlocked('mission.stolen-sunset', []), true);
  assert.equal(await isMissionUnlocked('mission.sals-debt', []), false);
  assert.equal(await isMissionUnlocked('mission.sals-debt', ['mission.stolen-sunset']), true);

  const ms = new MissionSystem();
  ms.loadDefinition({
    id: 'mission.test-targets',
    title: 'Test Targets',
    heatOnStart: 1,
    timeLimitSeconds: 180,
    rewards: { cash: 1500 },
    contactPosition: [0, 0, 0],
    objectives: [
      { id: 'obj-1', type: 'destroy-target', label: 'Wreck Van', position: [10, 0, 10], targetHp: 100 },
      { id: 'obj-2', type: 'assassinate', label: 'Clear Guard', position: [20, 0, 20], targetHp: 60 },
    ],
  });
  ms.start();
  const hit1 = ms.reportTargetDamage(60);
  assert.equal(hit1.status, 'damaged');
  assert.equal(hit1.hp, 40);
  const hit2 = ms.reportTargetDamage(45);
  assert.equal(hit2.status, 'target-destroyed');
  assert.equal(ms.getCurrentObjective().id, 'obj-2');
  const hit3 = ms.reportTargetDamage(60);
  assert.equal(hit3.status, 'completed');
  const fin = ms.finish();
  assert.ok(fin.reward >= 1500);
});

test('EmpireSystem handles purchase, upgrade, daily accrual, vault cap, collection, and save round-trip', () => {
  assert.equal(Object.keys(EMPIRE_FRONTS).length, 4);
  const econ = new EconomySystem();
  econ.addCash(50000);
  const empire = new EmpireSystem(econ);

  const buyRes = empire.buyFront('empire.club-mirage');
  assert.equal(buyRes.success, true);
  assert.equal(empire.ownsFront('empire.club-mirage'), true);
  assert.equal(empire.getOwnedCount(), 1);
  assert.ok(empire.getTotalVaultCash() > 0);

  const upRes = empire.upgradeFront('empire.club-mirage');
  assert.equal(upRes.success, true);
  assert.equal(upRes.tier, 2);

  const dayRes = empire.advanceDay(2);
  assert.ok(dayRes.accrued > 0);

  const beforeCash = econ.getCash();
  const colRes = empire.collectAllVaults();
  assert.equal(colRes.success, true);
  assert.equal(econ.getCash(), beforeCash + colRes.amount);
  assert.equal(empire.getTotalVaultCash(), 0);

  const saved = empire.toSaveData();
  const empire2 = new EmpireSystem(econ);
  empire2.fromSaveData(saved);
  assert.equal(empire2.ownsFront('empire.club-mirage'), true);
  assert.equal(empire2.getFrontState('empire.club-mirage').tier, 2);
});

test('MiniGameSystem and SaveManager v3 handle Palm Mirage records, stuntJumps, and retroFilter', () => {
  assert.equal(Object.keys(MINIGAME_DEFS).length, 4);
  const mg = new MiniGameSystem(null);
  assert.equal(mg.start('arcade'), true);
  assert.equal(mg.isActive(), true);
  mg.stop(false);
  assert.equal(mg.isActive(), false);
  const recs = mg.toSaveData();
  assert.equal(recs.miniGameRecords.plays, 1);

  const validated = validateSaveData({
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    x: 0,
    z: 0,
    cash: 5000,
    stuntJumps: ['ramp.ocean-pier', 'ramp.bad-not-a-string', 123].filter((s) => typeof s === 'string'),
    retroFilter: 'subtle',
    empireState: {
      daysElapsed: 3,
      fronts: {
        'empire.sunburst-taxi': { owned: true, tier: 2, vaultCash: 900, totalCollected: 1200, completedAssetMissions: ['Cross-Town Fare War'] },
      },
    },
    miniGameRecords: { arcadeHighScore: 420, rangeBestScore: 180, rcBestTime: 19.4, plays: 5 },
  });
  assert.equal(validated.retroFilter, 'subtle');
  assert.deepEqual(validated.stuntJumps, ['ramp.ocean-pier', 'ramp.bad-not-a-string']);
  assert.equal(validated.empireState.daysElapsed, 3);
  assert.equal(validated.empireState.fronts['empire.sunburst-taxi'].tier, 2);
  assert.equal(validated.miniGameRecords.arcadeHighScore, 420);
  assert.equal(validated.miniGameRecords.rcBestTime, 19.4);
});

test('Regression 1.1: Coral Cays coordinates (-200, 0) survive SaveManager sanitize and save bounds clamp within ±1m', async () => {
  const { clampSavePosition } = await import('../src/persistence/save-bounds.js');
  const saved = validateSaveData({
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    x: -200,
    z: 0,
    cash: 1000,
  });
  assert.ok(Math.abs(saved.x - (-200)) <= 1, `expected validated x near -200, got ${saved.x}`);
  assert.ok(Math.abs(saved.z - 0) <= 1, `expected validated z near 0, got ${saved.z}`);
  const clamped = clampSavePosition(saved.x, saved.z);
  assert.ok(Math.abs(clamped.x - (-200)) <= 1, `expected clamped x near -200, got ${clamped.x}`);
  assert.ok(Math.abs(clamped.z - 0) <= 1, `expected clamped z near 0, got ${clamped.z}`);
});

test('Regression 1.3: Stunt ramp jump attributes to launch ramp even when landing near a different ramp', async () => {
  const { RaycastVehicleController, resolveStuntLandingRamp } = await import('../src/actors/RaycastVehicleController.js');
  const rampA = { id: 'stunt.downtown-overpass', name: 'Mirage Plaza Skyjump', bonusCash: 750, x: 62, z: -48, hx: 3.2, hz: 5.5, height: 3.0 };
  const rampB = { id: 'stunt.mansion-wall-vault', name: 'Estate Hedge Launcher', bonusCash: 850, x: 28, z: 74, hx: 3.2, hz: 5.2, height: 3.1 };
  const ramps = [rampA, rampB];
  const wb = {
    groundHeightAt: () => 0,
    getStuntRamps: () => ramps,
  };
  const rc = new RaycastVehicleController({ maxSpeed: 40, mass: 1 }, wb, null);
  const chassisPos = new THREE.Vector3(62, 2.5, -44.0);
  const state = {
    velocity: 24,
    verticalVel: 0,
    steer: 0,
    airborne: false,
    airTime: 0,
    lastStuntReward: 0,
    lastLaunchRampId: null,
  };

  // Step on launch lip of rampA (t > 0.78, speed > 13)
  rc.stepSuspension(0.016, chassisPos, 0, state, 0, 0);
  assert.equal(state.airborne, true);
  assert.equal(state.lastLaunchRampId, 'stunt.downtown-overpass');

  // Fly over across town for >0.55s and land directly beside rampB
  chassisPos.set(28, 3.0, 74);
  for (let i = 0; i < 120; i++) {
    rc.stepSuspension(0.02, chassisPos, 0, state, 0, 0);
    if (!state.airborne && state.lastStuntReward > 0) break;
  }
  assert.ok(state.lastStuntReward > 0, 'expected stunt reward on landing');
  const resolved = resolveStuntLandingRamp(ramps, state, chassisPos);
  assert.equal(resolved?.id, 'stunt.downtown-overpass');
});

test('Phase 3.3: Empire asset takeover missions resolve, validate, and upgrade owned fronts free on completion', async () => {
  const { buildEmpireAssetMissionDef, resolveEmpireMissionById, getEmpireMissionId } = await import('../src/gameplay/economy/EmpireSystem.js');
  const econ = new EconomySystem();
  econ.addCash(50000);
  const empire = new EmpireSystem(econ);
  assert.equal(empire.buyFront('empire.club-mirage').success, true);

  const summary = empire.getSummary().find((f) => f.id === 'empire.club-mirage');
  assert.ok(summary.nextAssetMission);
  assert.equal(summary.nextAssetMission.tier, 2);

  const missionId = getEmpireMissionId('empire.club-mirage', 2);
  const resolvedDef = resolveEmpireMissionById(missionId);
  const builtDef = buildEmpireAssetMissionDef('empire.club-mirage', 2);
  assert.deepEqual(resolvedDef, builtDef);
  assert.equal(builtDef.empireFrontId, 'empire.club-mirage');

  const validation = validateMissionDefinition(builtDef);
  assert.equal(validation.valid, true, `empire mission invalid: ${JSON.stringify(validation.errors)}`);

  const ms = new MissionSystem();
  ms.loadDefinition(builtDef);
  ms.start();
  const r1 = ms.reportTargetDamage(builtDef.objectives[0].targetHp);
  assert.equal(r1.status, 'target-destroyed');
  const posObj2 = builtDef.objectives[1].position;
  ms.update(0.1, new THREE.Vector3(posObj2[0], posObj2[1], posObj2[2]));
  assert.equal(ms.state.active, false);

  const cashBefore = econ.getCash();
  const upRes = empire.upgradeFront('empire.club-mirage', { freeFromMission: true });
  assert.equal(upRes.success, true);
  assert.equal(upRes.tier, 2);
  assert.equal(upRes.cost, 0);
  assert.ok(econ.getCash() > cashBefore, 'takeover reward cash paid on mission upgrade');
  assert.ok(empire.getFrontState('empire.club-mirage').completedAssetMissions.includes(builtDef.title));
});

test('Phase 3.4: VehicleController + RaycastVehicleController produce deterministic 120-step fixed-dt trajectory', async () => {
  const { VehicleController } = await import('../src/actors/CharacterController.js');
  const wb = {
    groundHeightAt: () => 0,
    getStuntRamps: () => [],
    collidesWithBuildings: () => false,
    getWaterDepthAt: () => 0,
  };
  const makeInput = (step) => ({
    throttleHeld: () => step < 90,
    reverseHeld: () => step >= 90,
    handbrakeHeld: () => false,
    brakeHeld: () => false,
    steerInput: () => (step >= 30 && step < 75 ? 0.6 : 0),
    sprintHeld: () => false,
  });

  const run120Steps = (useRaycastVehicle = true) => {
    const mesh = makeVehicleMesh('vehicle.coupe', 0x00f0ff, false);
    mesh.userData.playerInCar = true;
    const def = getVehicleDef('vehicle.coupe');
    const vc = new VehicleController(mesh, wb, def, null, null, { useRaycastVehicle });
    vc.setEngine(true);
    for (let s = 0; s < 120; s++) {
      vc.update(1 / 60, makeInput(s), 0);
    }
    return {
      x: mesh.position.x,
      y: mesh.position.y,
      z: mesh.position.z,
      yaw: vc.state.yaw,
      velocity: vc.state.velocity,
      gear: vc.state.gear,
      groundedWheels: vc.state.groundedWheels,
      raycastSuspended: vc.state.raycastSuspended,
    };
  };

  const runA = run120Steps(true);
  const runB = run120Steps(true);
  assert.equal(runA.raycastSuspended, true);
  assert.equal(runA.groundedWheels, 4);
  assert.ok(runA.z > 10 && Math.abs(runA.yaw) > 0.2);
  assert.deepEqual(runA, runB, '120-step fixed-dt simulation must be bit-deterministic');

  const fallbackRun = run120Steps(false);
  assert.equal(fallbackRun.raycastSuspended, false);
  assert.equal(fallbackRun.y, 0);
});

test('PhoneController Corrupt Precinct Bribe, Remote Impound Tow, and District Signal Bars', async () => {
  const {
    PhoneController,
    computeBribeCost,
    evaluateBribeAvailability,
    computeDistrictSignalBars,
  } = await import('../src/app/PhoneController.js');
  const { wantedSystem } = await import('../src/gameplay/WantedSystem.js');
  const { REMOTE_IMPOUND_TOW_FEE } = await import('../src/gameplay/economy/EconomySystem.js');
  const { eventBus } = await import('../src/app/EventBus.js');

  assert.equal(computeBribeCost(0), 0);
  assert.equal(computeBribeCost(2), 600);
  assert.equal(computeBribeCost(3), 600);
  assert.equal(computeBribeCost(4), 1200);
  assert.equal(computeBribeCost(5), 1200);

  assert.equal(computeDistrictSignalBars('MIRAGE DOWNTOWN'), 5);
  assert.equal(computeDistrictSignalBars('CORAL CAYS'), 3);
  assert.equal(computeDistrictSignalBars('GATOR MIST BAYOU'), 3);
  assert.equal(computeDistrictSignalBars('HAVANA QUARTER'), 4);

  assert.equal(evaluateBribeAvailability({ wantedLevel: 2, cash: 2000, missionActive: true }).reason, 'mission_locked');
  assert.equal(evaluateBribeAvailability({ wantedLevel: 0, cash: 2000, missionActive: false }).reason, 'no_heat');
  assert.equal(evaluateBribeAvailability({ wantedLevel: 2, cash: 2000, nowMs: 1000, cooldownUntil: 5000 }).reason, 'cooldown');
  assert.equal(evaluateBribeAvailability({ wantedLevel: 4, cash: 900, nowMs: 1000, cooldownUntil: 0 }).reason, 'insufficient_funds');
  assert.equal(evaluateBribeAvailability({ wantedLevel: 4, cash: 1500, nowMs: 1000, cooldownUntil: 0 }).allowed, true);

  const econ = new EconomySystem();
  econ.addCash(3000);
  econ.impoundVehicle('vehicle.coupe');
  wantedSystem.forceHeat(2, 'test_heat');

  const bribeEvents = [];
  const offBribe = eventBus.on('bribe:applied', (ev) => bribeEvents.push(ev));
  const toasts = [];
  const mockApp = {
    economy: econ,
    mission: { isActive: () => false },
    bribeCooldownUntil: 0,
    playerState: { cash: econ.getCash(), wanted: 2 },
    hud: {
      toast: (msg) => toasts.push(msg),
      setWanted: (lvl) => { mockApp.playerState.wanted = lvl; },
      setLawStatus: () => {},
    },
    police: { coolDownAll: () => {}, deactivateAll: () => {} },
    trafficLaw: { reset: () => {}, getHudLabel: () => 'CLEAR' },
    updateHUD: () => {},
    saveGame: () => {},
    shopController: { spawnOrRetrieveOwnedVehicle: () => {} },
  };
  const pc = new PhoneController(mockApp);
  pc.render = async () => {};

  try {
    const bribeRes = pc.executeCorruptBribe();
    assert.equal(bribeRes.success, true);
    assert.equal(wantedSystem.getLevel(), 0);
    assert.equal(mockApp.playerState.wanted, 0);
    assert.ok(mockApp.bribeCooldownUntil > Date.now());
    assert.equal(bribeEvents.length, 1);
    assert.equal(bribeEvents[0].cost, 600);
    assert.equal(bribeEvents[0].prevLevel, 2);

    // Cooldown rejects immediate second bribe
    wantedSystem.forceHeat(3, 'test_heat_2');
    const bribeBlocked = pc.executeCorruptBribe();
    assert.equal(bribeBlocked.success, false);
    assert.equal(bribeBlocked.reason, 'cooldown');

    // Remote impound tow releases vehicle for $250
    const cashBeforeTow = econ.getCash();
    const towRes = pc.executeRemoteImpoundTow('vehicle.coupe');
    assert.equal(towRes.success, true);
    assert.equal(econ.isVehicleImpounded('vehicle.coupe'), false);
    assert.equal(econ.getCash(), cashBeforeTow - REMOTE_IMPOUND_TOW_FEE);
    const towAgain = pc.executeRemoteImpoundTow('vehicle.coupe');
    assert.equal(towAgain.success, false);
    assert.equal(towAgain.reason, 'not_impounded');
  } finally {
    wantedSystem.setWanted(0, 'test_cleanup');
    offBribe();
  }
});

test('Custom License Plates, 1/4-Mile Dyno Trial, and SaveManager v3 schema round-trip', async () => {
  const { sanitizeVehiclePlate } = await import('../src/persistence/SaveManager.js');
  const { CUSTOM_PLATE_FEE } = await import('../src/gameplay/economy/EconomySystem.js');
  const { computeDynoStep, QUARTER_MILE_METERS, SIXTY_MPH_MS, DYNO_TRIAL_BONUS } = await import('../src/app/ShopController.js');
  const { eventBus } = await import('../src/app/EventBus.js');

  assert.equal(sanitizeVehiclePlate('vice85!@#'), 'VICE85');
  assert.equal(sanitizeVehiclePlate('  palm mirage 99 '), 'PALM MI');
  assert.equal(sanitizeVehiclePlate('***', ''), '');

  const econ = new EconomySystem();
  econ.addCash(2000);
  const plateEvents = [];
  const dynoEvents = [];
  const offPlate = eventBus.on('plate:customized', (ev) => plateEvents.push(ev));
  const offDyno = eventBus.on('dyno:completed', (ev) => dynoEvents.push(ev));

  try {
    const pBad = econ.setVehiclePlate('vehicle.coupe', '!!!', CUSTOM_PLATE_FEE);
    assert.equal(pBad.success, false);
    assert.equal(pBad.reason, 'invalid_plate');

    const cashBefore = econ.getCash();
    const pOk = econ.setVehiclePlate('vehicle.coupe', 'sun 85', CUSTOM_PLATE_FEE);
    assert.equal(pOk.success, true);
    assert.equal(pOk.plate, 'SUN 85');
    assert.equal(econ.getCash(), cashBefore - CUSTOM_PLATE_FEE);
    assert.equal(plateEvents.length, 1);
    assert.equal(plateEvents[0].plate, 'SUN 85');

    const pSame = econ.setVehiclePlate('vehicle.coupe', 'SUN 85', CUSTOM_PLATE_FEE);
    assert.equal(pSame.success, false);
    assert.equal(pSame.reason, 'unchanged');

    // Dyno step accumulation & 0-60 mph detection
    const s1 = computeDynoStep({
      prevX: 0, prevZ: 0, curX: 0, curZ: 120,
      accumulatedMeters: 0, speedMs: SIXTY_MPH_MS + 1, elapsedSec: 3.45, zeroSixtySec: null,
    });
    assert.equal(s1.zeroSixtySec, 3.45);
    assert.equal(s1.finished, false);

    const s2 = computeDynoStep({
      prevX: 0, prevZ: 120, curX: 0, curZ: 120 + QUARTER_MILE_METERS,
      accumulatedMeters: s1.distanceMeters, speedMs: 40, elapsedSec: 11.2, zeroSixtySec: s1.zeroSixtySec,
    });
    assert.equal(s2.finished, true);

    const cashBeforeDyno = econ.getCash();
    const d1 = econ.recordDynoRun('vehicle.coupe', 12.5, 4.1, DYNO_TRIAL_BONUS);
    assert.equal(d1.isNewRecord, true);
    assert.equal(d1.bonus, DYNO_TRIAL_BONUS);
    assert.equal(econ.getCash(), cashBeforeDyno + DYNO_TRIAL_BONUS);
    assert.equal(dynoEvents.length, 1);

    // Second faster run updates PB without paying first-run bonus twice
    const d2 = econ.recordDynoRun('vehicle.coupe', 11.8, 3.9, DYNO_TRIAL_BONUS);
    assert.equal(d2.isNewRecord, true);
    assert.equal(d2.bonus, 0);
    assert.equal(econ.getDynoRecord('vehicle.coupe').bestQuarterMileSec, 11.8);

    const saved = validateSaveData({
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      x: 0,
      z: 0,
      cash: econ.getCash(),
      onboardingSeen: true,
      bribeCooldownUntil: 1234567,
      ...econ.toSaveData(),
    });
    assert.equal(saved.vehiclePlates['vehicle.coupe'], 'SUN 85');
    assert.equal(saved.dynoRecords['vehicle.coupe'].bestQuarterMileSec, 11.8);
    assert.equal(saved.onboardingSeen, true);
    assert.equal(saved.bribeCooldownUntil, 1234567);
  } finally {
    offPlate();
    offDyno();
  }
});

test('Payphone booths, Coral Cays/Bayou connected SIDEWALK_GRAPH, and Bayou ambient life bounds', async () => {
  const { getPayphoneBooths, getSideActivity } = await import('../src/data/activities/activity-catalog.js');
  const { MissionEncounterController } = await import('../src/app/MissionEncounterController.js');
  const { SIDEWALK_GRAPH } = await import('../src/actors/PedestrianAI.js');
  const { WAYPOINT_MANSION_LOOP, computeBayouGatorPos } = await import('../src/app/WorldLoopController.js');
  const { BAYOU_ZONE } = await import('../src/world/DistrictRegistry.js');
  const { eventBus } = await import('../src/app/EventBus.js');

  const booths = getPayphoneBooths();
  assert.equal(booths.length, 3);
  for (const booth of booths) {
    assert.ok(Array.isArray(booth.contractIds) && booth.contractIds.length >= 1);
    for (const cid of booth.contractIds) {
      assert.ok(getSideActivity(cid), `missing payphone activity ${cid}`);
    }
  }

  // Payphone answer triggers activity, emits contract event, and sets cooldown
  const payEvents = [];
  const offPay = eventBus.on('payphone:answered', (ev) => payEvents.push(ev));
  const started = [];
  const mockApp = {
    mission: { isActive: () => false },
    activitySystem: {
      isActive: () => false,
      start: (id) => { started.push(id); return true; },
      getHudState: () => null,
    },
    hud: { toast: () => {}, updateMission: () => {} },
    updatePrompt: () => {},
  };
  try {
    const enc = new MissionEncounterController(mockApp);
    const boothFail = { ...booths[0], cooldownTimer: 0, contractCursor: 0, posVec: new THREE.Vector3(...booths[0].position) };
    mockApp.activitySystem.start = () => false;
    assert.equal(enc.answerPayphone(boothFail), false);
    assert.equal(boothFail.cooldownTimer, 0);
    assert.equal(boothFail.contractCursor, 0);
    assert.equal(payEvents.length, 0);

    mockApp.activitySystem.start = (id) => { started.push(id); return true; };
    const booth = { ...booths[0], cooldownTimer: 0, contractCursor: 0, posVec: new THREE.Vector3(...booths[0].position) };
    assert.equal(enc.answerPayphone(booth), true);
    assert.equal(started.length, 1);
    assert.equal(booth.cooldownTimer, 45);
    assert.equal(payEvents.length, 1);
    assert.equal(payEvents[0].payphoneId, booths[0].id);
  } finally {
    offPay();
  }

  // Full bidirectional & connected SIDEWALK_GRAPH verification (includes Coral Keys & Bayou)
  const nodeMap = new Map(SIDEWALK_GRAPH.map((n) => [n.id, n]));
  assert.ok(nodeMap.has('sw.ck.north') && nodeMap.has('sw.ck.mid') && nodeMap.has('sw.ck.south'), 'Coral Keys nodes must be in SIDEWALK_GRAPH');
  assert.ok(nodeMap.has('sw.bayou.0') && nodeMap.has('sw.bayou.1') && nodeMap.has('sw.bayou.2'), 'Bayou boardwalk nodes must be in SIDEWALK_GRAPH');
  for (const node of SIDEWALK_GRAPH) {
    for (const nb of node.neighbors) {
      const peer = nodeMap.get(nb);
      assert.ok(peer, `missing node ${nb}`);
      assert.ok(peer.neighbors.includes(node.id), `edge ${node.id} -> ${nb} must be bidirectional`);
    }
  }
  const visited = new Set([SIDEWALK_GRAPH[0].id]);
  const queue = [SIDEWALK_GRAPH[0].id];
  while (queue.length > 0) {
    const cur = nodeMap.get(queue.shift());
    for (const nb of cur.neighbors) {
      if (!visited.has(nb)) {
        visited.add(nb);
        queue.push(nb);
      }
    }
  }
  assert.equal(visited.size, SIDEWALK_GRAPH.length, 'SIDEWALK_GRAPH must be a single connected component');

  // Mansion guard loop & Bayou alligator spline bounds
  assert.equal(WAYPOINT_MANSION_LOOP.length, 4);
  for (let p = 0; p < 24; p++) {
    const pos = computeBayouGatorPos(95, 42, p * 0.3, 8.5, 6.5);
    assert.ok(pos.x >= BAYOU_ZONE.minX + 4 && pos.x <= BAYOU_ZONE.maxX - 4);
    assert.ok(pos.z >= BAYOU_ZONE.minZ + 4 && pos.z <= BAYOU_ZONE.maxZ - 4);
    assert.ok(Number.isFinite(pos.yaw));
  }
});

test('Wave 2: SaveStateMapper, EventBus 39 contracts, 5-star chopper spotlight lock, DJ news, and wet-road grip', async () => {
  const { eventBus, EVENT_CONTRACTS } = await import('../src/app/EventBus.js');
  const { buildSavePayloadFromApp } = await import('../src/app/SaveStateMapper.js');
  const { isPointInSpotlightCone, makeSwatVanMesh, makePoliceChopperMesh } = await import('../src/actors/PoliceController.js');
  const { wantedSystem } = await import('../src/gameplay/WantedSystem.js');
  const { computeWetGripScale } = await import('../src/actors/CharacterController.js');
  const { selectDjNewsFlash } = await import('../src/audio/AudioManager.js');
  const { computeSpeedTargetZoom } = await import('../src/ui/Minimap.js');

  const eventNames = Object.keys(EVENT_CONTRACTS);
  assert.equal(eventNames.length, 49);
  assert.ok(eventNames.includes('pursuit:spotlightLock'));
  assert.ok(eventNames.includes('radio:newsFlash'));
  assert.ok(eventNames.includes('vehicle:styled'));
  assert.ok(eventNames.includes('weapon:customized'));
  assert.ok(eventNames.includes('turf:raidStarted'));
  assert.ok(eventNames.includes('photo:captured'));
  assert.ok(eventBus);

  const econ = new EconomySystem();
  econ.addCash(5000);
  econ.setVehicleStyle('vehicle.coupe', { stripeId: 'cyan', underglowId: 'magenta' }, 200);
  const payload = buildSavePayloadFromApp({
    economy: econ,
    getFocusPosition: () => ({ x: 10, z: -20 }),
    playerState: { health: 92, armor: 40, inVehicle: false, yaw: 1.2 },
    carState: { yaw: 0 },
    mission: { state: { completed: 3 } },
    _completedMissions: ['m1'],
    settings: { settings: { difficulty: 'hard' } },
    adsMode: 'toggle',
    playerOutfit: 'outfit.default',
    radioStation: 'radio.wave-85',
    cameraSettings: { toSaveData: () => ({ cameraSensitivity: 1.1 }) },
    collectibles: { toSaveData: () => ({}) },
    completedStuntJumps: new Set(['sj1']),
    bribeCooldownUntil: 12345,
    onboardingSeen: true,
    focusManager: { gamepadDeadzone: 0.2, gamepadSensitivity: 1.2 },
  });
  assert.equal(payload.vehicleStyles['vehicle.coupe'].stripeId, 'cyan');
  assert.equal(payload.vehicleStyles['vehicle.coupe'].underglowId, 'magenta');
  assert.equal(payload.onboardingSeen, true);
  assert.deepEqual(payload.stuntJumps, ['sj1']);

  const swat = makeSwatVanMesh();
  assert.equal(swat.userData.isSwatVan, true);
  assert.equal(swat.userData.siren.length, 2);
  const chopper = makePoliceChopperMesh();
  assert.equal(chopper.userData.isChopper, true);
  assert.ok(chopper.userData.mainRotor && chopper.userData.tailRotor && chopper.userData.spotlightCone && chopper.userData.spotlightPool);
  assert.equal(isPointInSpotlightCone({ x: 10, z: 10 }, { x: 20, z: 10 }, { x: 12, z: 12 }, 11.5), true);
  assert.equal(isPointInSpotlightCone({ x: 40, z: 40 }, { x: 20, z: 10 }, { x: 12, z: 12 }, 11.5), false);

  try {
    wantedSystem.forceHeat(5, 'test_spotlight');
    const heatBefore = wantedSystem.heat;
    wantedSystem.update(1.0, new THREE.Vector3(0, 0, 0), true, 12, null, {
      ownedSafehouses: [],
      hasPoliceLOS: false,
      spotlightLocked: true,
    });
    assert.equal(wantedSystem.spotlightLocked, true);
    assert.equal(wantedSystem.heat, heatBefore);
    assert.match(wantedSystem.getHudSummary().text, /SPOTLIGHT LOCK/);
  } finally {
    wantedSystem.setWanted(0, 'test_cleanup');
  }

  assert.equal(computeWetGripScale(0), 1.0);
  assert.equal(computeWetGripScale(0.25), 1.0);
  assert.ok(Math.abs(computeWetGripScale(1.0) - 0.76) < 1e-6);

  assert.equal(selectDjNewsFlash('wanted:changed', { level: 2 }, 'radio.wave-85'), null);
  assert.match(selectDjNewsFlash('wanted:changed', { level: 5 }, 'radio.wave-85').headline, /CHOPPER/);
  assert.match(selectDjNewsFlash('mission:completed', { title: 'Neon Drop', reward: 1500 }, 'radio.mirage-beat').text, /VERA VOLT/);
  assert.match(selectDjNewsFlash('dyno:completed', { timeSec: 11.42 }, 'radio.sunset-shred').text, /11\.42s/);

  assert.equal(computeSpeedTargetZoom(0, false), 1.15);
  assert.equal(computeSpeedTargetZoom(2, true), 1.1);
  assert.ok(Math.abs(computeSpeedTargetZoom(40, true) - 0.7) < 1e-6);
});

test('Wave 2: Neon Blackjack 1985 rules, vehicle styles persistence, and dyno PB ghost replay', async () => {
  const { BlackjackEngine, scoreHand, resolveRound, BLACKJACK_PHASES } = await import('../src/gameplay/BlackjackEngine.js');
  const { sanitizeVehicleStyle, sanitizeVehicleStyles, validateSaveData } = await import('../src/persistence/SaveManager.js');
  const { VEHICLE_STYLE_FEE } = await import('../src/gameplay/economy/EconomySystem.js');
  const { computeDynoGhostProgress, QUARTER_MILE_METERS } = await import('../src/app/ShopController.js');

  const soft17 = scoreHand([{ rank: 'A', suit: '♠' }, { rank: '6', suit: '♥' }]);
  assert.equal(soft17.total, 17);
  assert.equal(soft17.isSoft, true);
  const hard15 = scoreHand([{ rank: 'A', suit: '♠' }, { rank: '9', suit: '♦' }, { rank: '5', suit: '♣' }]);
  assert.equal(hard15.total, 15);
  assert.equal(hard15.isSoft, false);

  const bj = resolveRound([{ rank: 'A', suit: '♠' }, { rank: 'K', suit: '♥' }], [{ rank: '10', suit: '♣' }, { rank: '7', suit: '♦' }], 100);
  assert.equal(bj.outcome, 'blackjack');
  assert.equal(bj.payout, 250);
  assert.equal(bj.net, 150);

  const push = resolveRound([{ rank: '10', suit: '♠' }, { rank: '8', suit: '♥' }], [{ rank: 'Q', suit: '♣' }, { rank: '8', suit: '♦' }], 150);
  assert.equal(push.outcome, 'push');
  assert.equal(push.payout, 150);
  assert.equal(push.net, 0);

  const dblWin = resolveRound([{ rank: '9', suit: '♠' }, { rank: '2', suit: '♥' }, { rank: '9', suit: '♦' }], [{ rank: '10', suit: '♣' }, { rank: '8', suit: '♦' }], 50, { doubled: true });
  assert.equal(dblWin.outcome, 'win');
  assert.equal(dblWin.wager, 100);
  assert.equal(dblWin.payout, 200);

  const eng = new BlackjackEngine(50);
  eng.deal(Math.random, [
    { rank: '2', suit: '♣' },
    { rank: '8', suit: '♦' },
    { rank: '9', suit: '♥' },
    { rank: '10', suit: '♣' },
    { rank: '10', suit: '♠' },
  ]);
  assert.equal(eng.phase, BLACKJACK_PHASES.PLAYER_TURN);
  assert.equal(eng.canDouble(), true);
  eng.stand();
  assert.equal(eng.phase, BLACKJACK_PHASES.DEALER_TURN);
  eng.stepDealer();
  assert.equal(eng.phase, BLACKJACK_PHASES.ROUND_RESULT);
  assert.equal(eng.result.outcome, 'win');
  assert.equal(eng.sessionProfit, 50);

  assert.deepEqual(sanitizeVehicleStyle({ stripeId: 'cyan', underglowId: 'invalid' }), {
    stripeId: 'cyan',
    underglowId: 'none',
    paintFinish: 'gloss',
    rimStyle: 'stock',
    spoilerStyle: 'none',
    windowTint: 'clear',
    hornTone: 'stock',
    ownedParts: {},
  });
  assert.deepEqual(sanitizeVehicleStyles({ 'vehicle.coupe': { stripeId: 'gold', underglowId: 'emerald' } }), {
    'vehicle.coupe': {
      stripeId: 'gold',
      underglowId: 'emerald',
      paintFinish: 'gloss',
      rimStyle: 'stock',
      spoilerStyle: 'none',
      windowTint: 'clear',
      hornTone: 'stock',
      ownedParts: {},
    },
  });
  const validated = validateSaveData({
    version: 3,
    cash: 1200,
    vehicleStyles: { 'vehicle.coupe': { stripeId: 'magenta', underglowId: 'amber' } },
    miniGameRecords: { arcadeHighScore: 100, rangeBestScore: 50, rcBestTime: 22.5, blackjackProfit: -150, plays: 4 },
  });
  assert.equal(validated.vehicleStyles['vehicle.coupe'].stripeId, 'magenta');
  assert.equal(validated.vehicleStyles['vehicle.coupe'].underglowId, 'amber');
  assert.equal(validated.vehicleStyles['vehicle.coupe'].paintFinish, 'gloss');
  assert.equal(validated.miniGameRecords.blackjackProfit, -150);

  const econ = new EconomySystem();
  econ.addCash(1000);
  const cashBefore = econ.getCash();
  const sRes = econ.setVehicleStyle('vehicle.coupe', { stripeId: 'gold', underglowId: 'cyan' }, VEHICLE_STYLE_FEE);
  assert.equal(sRes.success, true);
  assert.equal(sRes.cost, VEHICLE_STYLE_FEE * 2);
  assert.equal(econ.getCash(), cashBefore - sRes.cost);
  const econ2 = new EconomySystem();
  econ2.fromSaveData(econ.toSaveData());
  assert.equal(econ2.getVehicleStyle('vehicle.coupe').stripeId, 'gold');
  assert.equal(econ2.getVehicleStyle('vehicle.coupe').underglowId, 'cyan');
  assert.equal(econ2.ownsVehicleStylePart('vehicle.coupe', 'stripeId', 'gold'), true);
  assert.equal(econ2.ownsVehicleStylePart('vehicle.coupe', 'underglowId', 'cyan'), true);

  assert.equal(computeDynoGhostProgress(1.0, null), null);
  const g0 = computeDynoGhostProgress(0, 12.0, 3.8);
  const gMid = computeDynoGhostProgress(6.0, 12.0, 3.8);
  const gEnd = computeDynoGhostProgress(12.5, 12.0, 3.8);
  assert.equal(g0.distanceMeters, 0);
  assert.ok(gMid.distanceMeters > 0 && gMid.distanceMeters < QUARTER_MILE_METERS);
  assert.equal(gEnd.distanceMeters, QUARTER_MILE_METERS);
  assert.equal(gEnd.finished, true);
});

test('Coral Keys Stilt Villa safehouse, boat slip, map pin, and SafehouseSystem animation', async () => {
  const { getSafehouse, getSafehouses } = await import('../src/data/economy/shop-catalog.js');
  const { BOAT_LAUNCH_ZONES } = await import('../src/world/DistrictRegistry.js');
  const { SafehouseSystem } = await import('../src/gameplay/economy/SafehouseSystem.js');
  const { DISCOVERABLE_LOCATIONS } = await import('../src/ui/map/MapSystem.js');

  const villa = getSafehouse('safehouse.coral-villa');
  assert.ok(villa, 'safehouse.coral-villa missing from catalog');
  assert.equal(Object.keys(getSafehouses()).length, 4);
  assert.equal(villa.cost, 11000);
  assert.deepEqual(villa.position, [-196, 1.8, 36]);
  assert.ok(villa.unlocks.includes('boat.slip'));

  const slip = BOAT_LAUNCH_ZONES.find((z) => z.id === 'launch.coral-villa-slip');
  assert.ok(slip, 'launch.coral-villa-slip missing from BOAT_LAUNCH_ZONES');
  assert.equal(slip.x, -174);
  assert.equal(slip.z, 36);

  const mapPin = DISCOVERABLE_LOCATIONS.find((l) => l.id === 'safehouse.coral-villa');
  assert.ok(mapPin, 'safehouse.coral-villa missing from DISCOVERABLE_LOCATIONS');

  const econ = new EconomySystem();
  const scene = new THREE.Scene();
  const sys = new SafehouseSystem(null, econ);
  sys.init(scene);
  const entry = sys.getSavehouse('safehouse.coral-villa');
  assert.ok(entry);
  assert.equal(entry.marker.position.y, 1.8);
  const ring0 = entry.marker.children[0].scale.x;
  const coreY0 = entry.marker.children[1].position.y;
  sys.update(0.7);
  assert.notEqual(entry.marker.children[0].scale.x, ring0);
  assert.notEqual(entry.marker.children[1].position.y, coreY0);
  assert.ok(entry.marker.children[0].material.opacity >= 0.55 && entry.marker.children[0].material.opacity <= 0.8);
});

test('ShopController.dispose removes and disposes both dyno gate and ghost meshes', async () => {
  const { ShopController } = await import('../src/app/ShopController.js');
  const removed = [];
  let disposedCount = 0;
  const makeDisposableMesh = () => ({
    geometry: { dispose() { disposedCount += 1; } },
    material: { dispose() { disposedCount += 1; } },
    traverse(fn) { fn(this); },
  });
  const app = {
    renderer: {
      scene: {
        remove(obj) { removed.push(obj); },
      },
    },
  };
  const sc = new ShopController(app);
  const gate = makeDisposableMesh();
  const ghost = makeDisposableMesh();
  sc._dynoGateMesh = gate;
  sc._dynoGhostMesh = ghost;
  sc.dynoTrial = { active: true };
  sc.dispose();
  assert.equal(removed.length, 2);
  assert.ok(removed.includes(gate) && removed.includes(ghost));
  assert.equal(disposedCount, 4);
  assert.equal(sc._dynoGateMesh, null);
  assert.equal(sc._dynoGhostMesh, null);
  assert.equal(sc.dynoTrial, null);
});

test('AudioManager reactive DJ news enforces 45s cooldown and cleanly disposes listeners', async () => {
  const { AudioManager, DJ_NEWS_COOLDOWN_MS } = await import('../src/audio/AudioManager.js');
  const { EventBus } = await import('../src/app/EventBus.js');
  const bus = new EventBus();
  const mgr = new AudioManager();
  mgr.currentRadio = 'wave';
  let flashes = 0;
  const onFlash = () => { flashes += 1; };

  assert.equal(DJ_NEWS_COOLDOWN_MS, 45000);
  const first = mgr.triggerReactiveNews('wanted:changed', { level: 3 }, onFlash, 10000);
  assert.ok(first);
  assert.equal(flashes, 1);

  const blocked = mgr.triggerReactiveNews('mission:completed', { title: 'Test' }, onFlash, 10000 + 20000);
  assert.equal(blocked, null);
  assert.equal(flashes, 1);

  const afterCooldown = mgr.triggerReactiveNews('mission:completed', { title: 'Test' }, onFlash, 10000 + 46000);
  assert.ok(afterCooldown);
  assert.equal(flashes, 2);

  mgr.attachReactiveNewsListeners(bus, onFlash);
  mgr.disposeReactiveNewsListeners();
  mgr._newsCooldownUntil = 0;
  bus.emit('wanted:changed', { level: 4, active: true });
  assert.equal(flashes, 2);
});

test('buildControlsCardRows reflects live remapped keybindings', async () => {
  const { buildControlsCardRows } = await import('../src/ui/settings/SettingsSystem.js');
  const bindings = {
    move_forward: 'ArrowUp',
    move_left: 'ArrowLeft',
    move_backward: 'ArrowDown',
    move_right: 'ArrowRight',
    interact: 'KeyH',
    vehicle: 'KeyV',
    phone: 'KeyU',
    radio: 'KeyJ',
    cover: 'KeyC',
    map: 'Tab',
    dodge: 'ShiftLeft',
    reload: 'KeyR',
  };
  const mockInput = { getBinding: (a) => bindings[a] };
  const rows = buildControlsCardRows(mockInput);
  assert.equal(rows.length, 10);
  assert.equal(rows.find((r) => r.label === 'Move').key, 'UP/LEFT/DOWN/RIGHT');
  assert.equal(rows.find((r) => r.label === 'Interact').key, 'H');
  assert.equal(rows.find((r) => r.label === 'Phone').key, 'U');
  assert.equal(rows.find((r) => r.label === 'Map').key, 'TAB');
  assert.ok(rows.every((r) => typeof r.gamepad === 'string' && r.gamepad.length > 0));
});

test('BlackjackEngine handles player bust and dealer multi-card draw to 17', async () => {
  const { BlackjackEngine, BLACKJACK_PHASES } = await import('../src/gameplay/BlackjackEngine.js');
  // deck.pop() draws from the END of fixedDeck:
  // deal order: player[0], dealer[0], player[1], dealer[1], then hit draws next popped card.
  const bustDeck = [
    { rank: '8', suit: 'S', value: 8 },  // hit card (player 17+8=25 BUST)
    { rank: '6', suit: 'C', value: 6 },  // d2
    { rank: '7', suit: 'D', value: 7 },  // p2
    { rank: '9', suit: 'H', value: 9 },  // d1
    { rank: '10', suit: 'S', value: 10 }, // p1
  ];
  const bustEng = new BlackjackEngine(150);
  bustEng.deal(Math.random, bustDeck);
  bustEng.hit();
  assert.equal(bustEng.phase, BLACKJACK_PHASES.ROUND_RESULT);
  assert.equal(bustEng.result.outcome, 'bust');
  assert.equal(bustEng.result.net, -150);

  // Deal order (popped from end): p1=10, d1=5, p2=7 (17), d2=5 (10), then dealer draws 2, 2, 4 (18 -> stand)
  const drawDeck = [
    { rank: '4', suit: 'H', value: 4 },  // d5 (18 -> stands)
    { rank: '2', suit: 'D', value: 2 },  // d4 (14)
    { rank: '2', suit: 'S', value: 2 },  // d3 (12)
    { rank: '5', suit: 'C', value: 5 },  // d2
    { rank: '7', suit: 'D', value: 7 },  // p2
    { rank: '5', suit: 'H', value: 5 },  // d1
    { rank: '10', suit: 'S', value: 10 }, // p1
  ];
  const drawEng = new BlackjackEngine(50);
  drawEng.deal(Math.random, drawDeck);
  drawEng.stand();
  assert.equal(drawEng.phase, BLACKJACK_PHASES.DEALER_TURN);
  drawEng.stepDealer(); // 12
  assert.equal(drawEng.phase, BLACKJACK_PHASES.DEALER_TURN);
  drawEng.stepDealer(); // 14
  assert.equal(drawEng.phase, BLACKJACK_PHASES.DEALER_TURN);
  drawEng.stepDealer(); // 18
  assert.equal(drawEng.phase, BLACKJACK_PHASES.DEALER_TURN);
  drawEng.stepDealer(); // >= 17 -> resolves round
  assert.equal(drawEng.phase, BLACKJACK_PHASES.ROUND_RESULT);
  assert.equal(drawEng.dealerHand.length, 5);
  assert.equal(drawEng.result.outcome, 'lose');
});

test('resolveBoatExitPosition lands on Coral Villa dock, island shore, or mainland boardwalk', async () => {
  const { resolveBoatExitPosition } = await import('../src/actors/BoatController.js');

  const dock = resolveBoatExitPosition({ x: -168.5, z: 36 });
  assert.equal(dock.zone, 'coral-villa-dock');
  assert.equal(dock.x, -175.5);
  assert.equal(dock.y, 0.48);

  const northKey = resolveBoatExitPosition({ x: -188, z: -38 }, { groundHeightAt: () => 1.15 });
  assert.equal(northKey.zone, 'key.north');
  assert.equal(northKey.y, 1.15);

  const mainland = resolveBoatExitPosition({ x: -131, z: -28 });
  assert.equal(mainland.zone, 'mainland');
  assert.ok(mainland.x >= -118 && mainland.x <= -104);
  assert.equal(mainland.y, 0);
});

test('InteriorManager.update animates Club Afterglow key light and station rings with clean exit reset', async () => {
  const { InteriorManager } = await import('../src/world/InteriorManager.js');
  const scene = new THREE.Scene();
  const mgr = new InteriorManager(scene, null);
  const entered = mgr.enter('interior.club-afterglow');
  assert.ok(entered);
  assert.ok(mgr._keyLight);
  assert.ok(mgr._stationRings.length >= 3);

  const light0 = mgr._keyLight.intensity;
  const scale0 = mgr._stationRings[0].scale.x;
  mgr.update(0.1);
  mgr.update(0.1);
  assert.notEqual(mgr._keyLight.intensity, light0);
  assert.notEqual(mgr._stationRings[0].scale.x, scale0);

  mgr.exit();
  assert.equal(mgr._keyLight, null);
  assert.equal(mgr._stationRings.length, 0);
  assert.equal(mgr._elapsed, 0);
});

test('turf-catalog resolves factions, tiers, discounts, and raid wave configs', async () => {
  const {
    getFactionIdForFront,
    getFactionTier,
    getDiscountedPrice,
    getRaidWaveConfig,
  } = await import('../src/data/economy/turf-catalog.js');

  assert.equal(getFactionIdForFront('empire.coral-marina'), 'faction.dockworkers');
  assert.equal(getFactionIdForFront('empire.mirage-print'), 'faction.city-council');
  assert.equal(getFactionIdForFront('empire.club-mirage'), 'faction.street-racers');

  assert.equal(getFactionTier(0).label, 'Neutral');
  assert.equal(getFactionTier(35).discountPct, 10);
  assert.equal(getFactionTier(80).discountPct, 20);
  assert.equal(getDiscountedPrice(1000, 20), 800);
  assert.equal(getDiscountedPrice(0, 20), 0);

  const w1 = getRaidWaveConfig(1, 1);
  assert.equal(w1.totalWaves, 2);
  assert.equal(w1.hasLieutenant, false);
  const wFinal = getRaidWaveConfig(3, 3);
  assert.equal(wFinal.totalWaves, 3);
  assert.equal(wFinal.hasLieutenant, true);
});

test('TurfWarController runs raids, awards rep/bounty/discounts, suspends fronts on loss, and persists state', async () => {
  const { TurfWarController } = await import('../src/app/TurfWarController.js');
  const { EconomySystem } = await import('../src/gameplay/economy/EconomySystem.js');
  const { EmpireSystem } = await import('../src/gameplay/economy/EmpireSystem.js');

  const economy = new EconomySystem();
  economy.addCash(50000, 'test-seed');
  const empire = new EmpireSystem(economy);
  const worldGroup = new THREE.Group();
  const mockApp = {
    economy,
    empireSystem: empire,
    playerState: { cash: economy.getCash(), inVehicle: false },
    renderer: { worldGroup },
    hud: { toast() {}, setTurfRaidStatus() {} },
    mission: { isActive: () => false },
    saveGame() {},
  };

  const turf = new TurfWarController(mockApp);
  economy.setShopDiscountResolver(() => turf.getBestShopDiscountPct());
  empire.setVaultMultiplierResolver((id) => turf.getVaultMultiplier(id));

  assert.equal(turf.triggerRaid().started, false);
  assert.ok(empire.buyFront('empire.coral-marina').success);
  const started = turf.triggerRaid('empire.coral-marina');
  assert.equal(started.started, true);
  assert.equal(turf.isRaidActive(), true);
  assert.ok(turf.getMinimapAlerts().length === 1);

  // Clear all waves by dealing lethal damage to every raider
  let safety = 0;
  while (turf.isRaidActive() && safety < 20) {
    turf.damageRaider(0, 999);
    safety += 1;
  }
  assert.equal(turf.isRaidActive(), false);
  assert.equal(turf.totalRaidsWon, 1);
  assert.ok(turf.getReputation('faction.dockworkers') >= 16);

  // Promote to Respected and verify discount + vault multiplier
  turf.addReputation('faction.dockworkers', 25);
  assert.equal(economy.getShopDiscountPct(), 10);
  assert.equal(economy.getDiscountedShopPrice(1000), 900);
  assert.ok(empire.getDailyIncome('empire.coral-marina') > 1450);

  // Fail a raid and verify income suspension + round-trip serialization
  assert.equal(turf.triggerRaid('empire.coral-marina').started, true);
  assert.equal(turf.failActiveRaid('expired'), true);
  assert.equal(turf.isFrontSuspended('empire.coral-marina'), true);
  assert.equal(empire.getDailyIncome('empire.coral-marina'), 0);

  const saved = turf.toSaveData();
  const turf2 = new TurfWarController(mockApp);
  turf2.fromSaveData(saved);
  assert.equal(turf2.totalRaidsWon, 1);
  assert.equal(turf2.totalRaidsLost, 1);
  assert.equal(turf2.isFrontSuspended('empire.coral-marina'), true);
  turf.dispose();
  turf2.dispose();
});

test('PolaroidStore enforces cap, ordering, delete, and caption/filter helpers', async () => {
  const {
    MAX_POLAROIDS,
    PHOTO_FILTERS,
    PolaroidStore,
    buildPolaroidCaption,
  } = await import('../src/persistence/PolaroidStore.js');

  assert.equal(PHOTO_FILTERS.length, 5);
  const cap = buildPolaroidCaption({
    district: 'Coral Keys',
    vehicleName: 'Mirage GT',
    gameTimeLabel: '18:42',
    year: 1985,
  });
  assert.equal(cap, 'Coral Keys · Mirage GT · 18:42 · 1985');

  const store = new PolaroidStore({ maxPrints: MAX_POLAROIDS });
  for (let i = 0; i < MAX_POLAROIDS + 3; i++) {
    await store.savePrint({
      id: `p_${i}`,
      dataUrl: `data:image/jpeg;base64,test${i}`,
      caption: `Shot ${i}`,
      timestampMs: 1000 + i,
    });
  }
  const items = await store.list();
  assert.equal(items.length, MAX_POLAROIDS);
  assert.equal(items[0].id, `p_${MAX_POLAROIDS + 2}`);
  assert.equal(await store.deletePrint(items[0].id), true);
  assert.equal(await store.getCount(), MAX_POLAROIDS - 1);
  await store.clear();
  assert.equal(await store.getCount(), 0);
});

test('StuntLoopController awards drift and unique stunt payouts with slow-mo apex', async () => {
  const { StuntLoopController } = await import('../src/app/StuntLoopController.js');
  const { EconomySystem } = await import('../src/gameplay/economy/EconomySystem.js');

  const economy = new EconomySystem();
  const startCash = economy.getCash();
  const toasts = [];
  let savedCount = 0;
  const mockApp = {
    economy,
    playerState: { cash: startCash },
    carState: { lastDriftReward: 120, lastStuntReward: 200, lastLaunchRampId: 'stunt.marina-leap' },
    playerCar: { position: new THREE.Vector3(-90, 0, -24) },
    worldBuilder: {
      getStuntRamps: () => [{ id: 'stunt.marina-leap', name: 'Marina Seawall Leap', bonusCash: 500, x: -90, z: -24 }],
    },
    completedStuntJumps: new Set(),
    hud: { toast: (m) => toasts.push(m) },
    saveGame: () => { savedCount += 1; },
  };

  const ctrl = new StuntLoopController(mockApp);
  ctrl.processVehicleBonuses();
  assert.equal(economy.getCash(), startCash + 120 + 200 + 500);
  assert.equal(mockApp.completedStuntJumps.has('stunt.marina-leap'), true);
  assert.equal(savedCount, 1);
  assert.ok(ctrl.getSimScale(0.1, 1.0) < 1.0);
  assert.ok(toasts.some((t) => t.includes('UNIQUE STUNT JUMP')));
});

test('EventBus validates new turf:* and photo:* contracts and PursuitLoopController instantiates cleanly', async () => {
  const { EventBus } = await import('../src/app/EventBus.js');
  const { PursuitLoopController } = await import('../src/app/PursuitLoopController.js');

  const bus = new EventBus({ strict: true });
  assert.equal(bus.emit('turf:raidStarted', {
    frontId: 'empire.club-mirage',
    frontName: 'Club Mirage Nightclub',
    factionId: 'faction.street-racers',
    wave: 1,
    totalWaves: 2,
  }), true);
  assert.equal(bus.emit('turf:raidWon', {
    frontId: 'empire.club-mirage',
    factionId: 'faction.street-racers',
    bounty: 950,
    reputation: 16,
  }), true);
  assert.equal(bus.emit('photo:captured', {
    id: 'snap_1',
    filterId: 'kodachrome',
    count: 1,
  }), true);
  assert.equal(bus.getViolations().length, 0);

  const pursuit = new PursuitLoopController({});
  assert.equal(typeof pursuit.update, 'function');
  assert.equal(typeof pursuit._handleArrest, 'function');
});

test('DayNightSystem visual moods modulate fog, exposure, neon, and skyDome uniforms', async () => {
  const { DayNightSystem, VISUAL_MOOD_IDS, VISUAL_MOODS } = await import('../src/engine/DayNightSystem.js');
  const { createSkyDome } = await import('../src/engine/ProceduralTextures.js');

  assert.deepEqual([...VISUAL_MOOD_IDS], ['postcard', 'neon', 'crisp']);
  for (const id of VISUAL_MOOD_IDS) {
    assert.ok(VISUAL_MOODS[id].cloudCoverage > 0);
    assert.ok(VISUAL_MOODS[id].godRayIntensity > 0);
    assert.ok(VISUAL_MOODS[id].lampConeOpacity > 0);
  }

  const sky = createSkyDome();
  assert.ok(sky.uniforms.uCloudCoverage);
  assert.ok(sky.uniforms.uGodRayIntensity);

  const dayNight = new DayNightSystem();
  const baseArgs = {
    gameSeconds: 19.7 * 3600,
    totalTime: 12.5,
    overcast: 0,
    wetness: 0.2,
    district: 'MARINA CRESCENT',
    rendererWrapper: { skyDome: sky },
    waterUniforms: null,
    worldBuilder: null,
  };

  dayNight.setVisualMood('postcard');
  dayNight.update(baseArgs);
  const postcardFog = dayNight.fogDensity;
  const postcardNeon = dayNight.neonIntensity;
  const postcardCloud = sky.uniforms.uCloudCoverage.value;

  dayNight.setVisualMood('neon');
  dayNight.update(baseArgs);
  assert.ok(dayNight.fogDensity > postcardFog);
  assert.ok(dayNight.neonIntensity > postcardNeon);
  assert.equal(sky.uniforms.uCloudCoverage.value, VISUAL_MOODS.neon.cloudCoverage);

  dayNight.setVisualMood('crisp');
  dayNight.update(baseArgs);
  assert.ok(dayNight.fogDensity < postcardFog);
  assert.ok(dayNight.neonIntensity < postcardNeon);
  assert.ok(postcardCloud > VISUAL_MOODS.crisp.cloudCoverage);

  // Invalid mood safely falls back to postcard
  assert.equal(dayNight.setVisualMood('invalid'), 'postcard');
});

test('Vehicle mesh exposes high-clearcoat paint, contact shadow, and WorldBuilder atmosphere hooks work', async () => {
  const { makeVehicleMesh } = await import('../src/actors/CharacterController.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');

  const coupe = makeVehicleMesh('vehicle.coupe', 0xd54d46, false);
  const paintMat = coupe.userData.bodyMesh.material;
  assert.equal(paintMat.isMeshPhysicalMaterial, true);
  assert.equal(paintMat.clearcoat, 1.0);
  assert.ok(paintMat.clearcoatRoughness <= 0.06);
  assert.ok(paintMat.envMapIntensity >= 1.2);
  assert.ok(coupe.userData.contactShadow);
  assert.equal(coupe.userData.contactShadow.name, 'contact_shadow');

  // Verify WorldBuilder atmosphere update/quality hooks run cleanly without errors
  const dummyGroup = new THREE.Group();
  const dummyMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.14 });
  const dummyMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dummyMat, 2);
  const gullOrbits = [
    { cx: -140, cz: 0, radius: 18, baseY: 20, speed: 0.25, phase: 0, bobAmp: 1.0, flapFreq: 5.0, scale: 1.0 },
    { cx: -150, cz: 20, radius: 22, baseY: 24, speed: -0.2, phase: 1.2, bobAmp: 1.4, flapFreq: 4.5, scale: 0.9 },
  ];
  const gullMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dummyMat, 2);
  dummyGroup.userData = {
    waterUniforms: { uQuality: { value: 1.0 }, uWaveAmp: { value: 1.0 } },
    palmWindUniforms: { uWindTime: { value: 0 }, uWindStrength: { value: 1.0 } },
    lampCones: { mesh: dummyMesh, material: dummyMat },
    gullFlock: { mesh: gullMesh, orbits: gullOrbits },
  };

  const wb = new WorldBuilder(dummyGroup, new THREE.Scene());
  wb.setAtmosphereQuality('low');
  assert.equal(dummyGroup.userData.waterUniforms.uQuality.value, 0.0);
  assert.equal(dummyGroup.userData.waterUniforms.uWaveAmp.value, 0.0);
  assert.equal(gullMesh.visible, false);
  wb.updateAtmosphereVisuals(10.0, 0.1, 0.5, 0.3, { lampConeOpacity: 0.22 });
  assert.equal(dummyMesh.visible, false);

  wb.setAtmosphereQuality('high');
  assert.equal(dummyGroup.userData.waterUniforms.uQuality.value, 1.0);
  assert.equal(dummyGroup.userData.waterUniforms.uWaveAmp.value, 1.0);
  assert.equal(gullMesh.visible, true);
  wb.updateAtmosphereVisuals(10.0, 0.1, 0.5, 0.3, { lampConeOpacity: 0.22 });
  assert.equal(dummyMesh.visible, true);
  assert.ok(dummyMat.opacity > 0.2);
  assert.equal(dummyGroup.userData.palmWindUniforms.uWindTime.value, 10.0);
});

test('Auto Shop body mods and Armory weapon customization apply discounts, free re-equip, and save round-trips', async () => {
  const {
    computeEffectiveWeaponStats,
    sanitizeWeaponMod,
  } = await import('../src/data/economy/customization-catalog.js');
  const { validateSaveData } = await import('../src/persistence/SaveManager.js');
  const { makeVehicleMesh, applyVehicleStyleToMesh } = await import('../src/actors/CharacterController.js');
  const { buildWeaponMesh, applyWeaponModsToMesh } = await import('../src/actors/CharacterModel.js');
  const { eventBus } = await import('../src/app/EventBus.js');

  const pistol = { type: 'ranged', magazineSize: 12, baseSpread: 0.04, recoilPitch: 0.03, recoilYaw: 0.01 };
  const baseStats = computeEffectiveWeaponStats(pistol, null);
  const moddedStats = computeEffectiveWeaponStats(pistol, {
    skinId: 'gold',
    attachments: { extendedMag: true, suppressor: true, laserSight: true, recoilGrip: true },
  });
  assert.equal(baseStats.magazineSize, 12);
  assert.equal(moddedStats.magazineSize, Math.round(12 * 1.35));
  assert.ok(moddedStats.baseSpread < baseStats.baseSpread);
  assert.ok(moddedStats.recoilPitch < baseStats.recoilPitch);
  assert.equal(moddedStats.suppressed, true);
  assert.equal(moddedStats.hasLaser, true);
  assert.ok(moddedStats.bars.stealth > baseStats.bars.stealth);

  const sanitized = sanitizeWeaponMod({ skinId: 'invalid', ownedSkins: ['chrome', 'nope'], attachments: { suppressor: 1 } });
  assert.equal(sanitized.skinId, 'factory');
  assert.deepEqual(sanitized.ownedSkins, ['factory', 'chrome']);
  assert.equal(sanitized.attachments.suppressor, true);
  assert.equal(sanitized.attachments.laserSight, false);

  // Turf War discount + free re-equip of owned vehicle body parts & weapon skins
  const econ = new EconomySystem();
  econ.addCash(10000);
  econ.setShopDiscountResolver(() => 20);
  assert.equal(econ.getVehicleStylePartCost('vehicle.coupe', 'spoilerStyle', 'gt-wing'), Math.round(680 * 0.8));

  const buySpoiler = econ.setVehicleStyle('vehicle.coupe', {
    spoilerStyle: 'gt-wing',
    paintFinish: 'matte',
    rimStyle: 'deep-dish',
    windowTint: 'limo',
    hornTone: 'air-horn',
  });
  assert.equal(buySpoiler.success, true);
  assert.equal(buySpoiler.cost, Math.round(680 * 0.8) + Math.round(380 * 0.8) + Math.round(420 * 0.8) + Math.round(290 * 0.8) + Math.round(240 * 0.8));

  // Switch back to stock/none and re-equip gt-wing for free
  assert.equal(econ.setVehicleStyle('vehicle.coupe', { spoilerStyle: 'none' }).cost, 0);
  assert.equal(econ.setVehicleStyle('vehicle.coupe', { spoilerStyle: 'gt-wing' }).cost, 0);

  const received = [];
  const off = eventBus.on('weapon:customized', (p) => received.push(p));
  try {
    const skinCost = econ.getWeaponSkinCost('weapon.service-pistol', 'gold');
    assert.equal(skinCost, Math.round(520 * 0.8));
    const skinRes = econ.setWeaponSkin('weapon.service-pistol', 'gold');
    assert.equal(skinRes.success, true);
    assert.equal(skinRes.cost, skinCost);
    assert.equal(econ.setWeaponSkin('weapon.service-pistol', 'factory').cost, 0);
    assert.equal(econ.setWeaponSkin('weapon.service-pistol', 'gold').cost, 0);
    const attRes = econ.buyWeaponAttachment('weapon.service-pistol', 'suppressor');
    assert.equal(attRes.success, true);
    assert.equal(attRes.cost, Math.round(460 * 0.8));
    assert.equal(econ.buyWeaponAttachment('weapon.service-pistol', 'suppressor').success, false);
    assert.equal(received.length, 4);
  } finally {
    off();
  }

  // Save/load round-trip via validateSaveData
  const validated = validateSaveData({ version: 3, cash: econ.getCash(), ...econ.toSaveData() });
  assert.equal(validated.vehicleStyles['vehicle.coupe'].spoilerStyle, 'gt-wing');
  assert.equal(validated.vehicleStyles['vehicle.coupe'].hornTone, 'air-horn');
  assert.equal(validated.weaponMods['weapon.service-pistol'].skinId, 'gold');
  assert.equal(validated.weaponMods['weapon.service-pistol'].attachments.suppressor, true);

  // 3D vehicle body mods
  const car = makeVehicleMesh('vehicle.coupe', 0xd54d46, false);
  assert.equal(applyVehicleStyleToMesh(car, {
    paintFinish: 'matte',
    rimStyle: 'deep-dish',
    spoilerStyle: 'gt-wing',
    windowTint: 'limo',
    hornTone: 'synth-bass',
  }), true);
  assert.equal(car.userData.bodyMesh.material.roughness, 0.68);
  assert.equal(car.userData.glassMesh.material.opacity, 0.97);
  assert.ok(car.userData.spoilerGroup && car.userData.spoilerGroup.visible);
  assert.equal(car.userData.spoilerGroup.children.length, 5);
  assert.equal(car.userData.vehicleStyle.spoilerStyle, 'gt-wing');
  applyVehicleStyleToMesh(car, { spoilerStyle: 'none', paintFinish: 'gloss' });
  assert.equal(car.userData.spoilerGroup.visible, false);
  assert.equal(car.userData.bodyMesh.material.roughness, 0.14);

  // 3D weapon skins, attachments, lossless factory revert, and preserved optic lens
  const smg = buildWeaponMesh('weapon.compact-smg');
  const origSlideColor = smg.children[2].material.color.getHex();
  const opticMesh = smg.children.find((c) => c.material?.name === 'mat_optic_glass');
  assert.ok(opticMesh, 'SMG optic lens must keep mat_optic_glass name');
  const opticColor = opticMesh.material.color.getHex();
  assert.equal(applyWeaponModsToMesh(smg, {
    skinId: 'gold',
    attachments: { suppressor: true, extendedMag: true, laserSight: true, recoilGrip: true },
  }), true);
  assert.equal(smg.children[2].material.color.getHex(), 0xe5b852);
  assert.equal(opticMesh.material.color.getHex(), opticColor);
  assert.equal(smg.userData.attachmentGroup.children.length, 5); // can + extMag + grip + laserBody + beam
  applyWeaponModsToMesh(smg, { skinId: 'factory', attachments: {} });
  assert.equal(smg.children[2].material.color.getHex(), origSlideColor);
  assert.equal(smg.userData.attachmentGroup.children.length, 0);
});





