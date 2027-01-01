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
const { validateSaveData, CURRENT_SAVE_SCHEMA_VERSION } = await import('../src/persistence/SaveManager.ts');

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

test('Palm Mirage 1985 radio stations include 5 stations, DJ banter, and satirical commercials', async () => {
  assert.equal(RADIO_STATION_LIST.length, 6);
  assert.ok(RADIO_STATION_LIST.includes('radio.neon-drive'));
  for (const id of RADIO_STATION_LIST) {
    assert.ok(RADIO_STATION_LABELS[id]);
    if (id !== 'none') {
      const station = audioCatalog.radio[id];
      assert.ok(station, `missing radio station ${id}`);
      assert.ok(Array.isArray(station.cues) && station.cues.length >= 2);
    }
  }
  const { getRadioStationMeta, selectDjNewsFlash } = await import('../src/audio/AudioManager.js');
  const neonMeta = getRadioStationMeta('radio.neon-drive');
  assert.equal(neonMeta.frequency, '93.7 FM');
  assert.match(neonMeta.segmentTitle, /KAI VOLTAGE/);
  assert.match(selectDjNewsFlash('wanted:changed', { level: 3 }, 'radio.neon-drive').text, /KAI VOLTAGE/);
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
  assert.equal(Object.keys(MINIGAME_DEFS).length, 7);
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
  const { eventBus } = await import('../src/app/EventBus.ts');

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
  const { sanitizeVehiclePlate } = await import('../src/persistence/SaveManager.ts');
  const { CUSTOM_PLATE_FEE } = await import('../src/gameplay/economy/EconomySystem.js');
  const { computeDynoStep, QUARTER_MILE_METERS, SIXTY_MPH_MS, DYNO_TRIAL_BONUS } = await import('../src/app/ShopController.js');
  const { eventBus } = await import('../src/app/EventBus.ts');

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
  const { eventBus } = await import('../src/app/EventBus.ts');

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
  const { eventBus, EVENT_CONTRACTS } = await import('../src/app/EventBus.ts');
  const { buildSavePayloadFromApp } = await import('../src/app/SaveStateMapper.js');
  const { isPointInSpotlightCone, makeSwatVanMesh, makePoliceChopperMesh } = await import('../src/actors/PoliceController.js');
  const { wantedSystem } = await import('../src/gameplay/WantedSystem.js');
  const { computeWetGripScale } = await import('../src/actors/CharacterController.js');
  const { selectDjNewsFlash } = await import('../src/audio/AudioManager.js');
  const { computeSpeedTargetZoom } = await import('../src/ui/Minimap.js');

  const eventNames = Object.keys(EVENT_CONTRACTS);
  assert.equal(eventNames.length, 63);
  assert.ok(eventNames.includes('gig:completed'));
  assert.ok(eventNames.includes('race:completed'));
  assert.ok(eventNames.includes('heist:completed'));
  assert.ok(eventNames.includes('spray:used'));
  assert.ok(eventNames.includes('speedTrap:triggered'));
  assert.ok(eventNames.includes('safehouse:decorated'));
  assert.ok(eventNames.includes('streetEvent:completed'));
  assert.ok(eventNames.includes('career:medalUnlocked'));
  assert.ok(eventNames.includes('pursuit:spikeStrip'));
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
  const { sanitizeVehicleStyle, sanitizeVehicleStyles, validateSaveData } = await import('../src/persistence/SaveManager.ts');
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
  const { EventBus } = await import('../src/app/EventBus.ts');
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
    PHOTO_GRAIN_LEVELS,
    getPhotoGrainLevel,
    PolaroidStore,
    buildPolaroidCaption,
  } = await import('../src/persistence/PolaroidStore.js');

  assert.equal(PHOTO_FILTERS.length, 8);
  assert.ok(PHOTO_FILTERS.some((f) => f.id === 'ektachrome'));
  assert.ok(PHOTO_FILTERS.some((f) => f.id === 'polaroid600'));
  assert.ok(PHOTO_FILTERS.some((f) => f.id === 'super8'));
  assert.equal(PHOTO_GRAIN_LEVELS.length, 4);
  assert.equal(getPhotoGrainLevel('off').amount, 0);
  assert.ok(getPhotoGrainLevel('heavy').amount > getPhotoGrainLevel('classic').amount);
  assert.equal(getPhotoGrainLevel('missing').id, 'off');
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
  const { EventBus } = await import('../src/app/EventBus.ts');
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
  const { validateSaveData } = await import('../src/persistence/SaveManager.ts');
  const { makeVehicleMesh, applyVehicleStyleToMesh } = await import('../src/actors/CharacterController.js');
  const { buildWeaponMesh, applyWeaponModsToMesh } = await import('../src/actors/CharacterModel.js');
  const { eventBus } = await import('../src/app/EventBus.ts');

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

test('Kodak-85 cinema grade, slanted rain/ripples/lightning, and vehicle night lighting FX work cleanly', async () => {
  const { KodakGradeShader } = await import('../src/engine/PostProcessor.js');
  const { DayNightSystem, VISUAL_MOODS } = await import('../src/engine/DayNightSystem.js');
  const { WeatherSystem } = await import('../src/engine/WeatherSystem.js');
  const { makeVehicleMesh, VehicleController } = await import('../src/actors/CharacterController.js');

  // 1. Kodak-85 shader uniforms & mood presets
  assert.equal(KodakGradeShader.name, 'KodakGradeShader');
  assert.ok(KodakGradeShader.uniforms.uShadowTint && KodakGradeShader.uniforms.uHighlightTint);
  assert.ok(KodakGradeShader.uniforms.uSunScreenPos && KodakGradeShader.uniforms.uLightningFlash);
  assert.equal(VISUAL_MOODS.postcard.cinemaGrade.highlightTint, 0xffd1a1);
  assert.equal(VISUAL_MOODS.postcard.cinemaGrade.shadowTint, 0x14253b);

  let lastGrade = null;
  let lastFlare = null;
  let lastFlash = null;
  const mockPost = {
    setCinemaGrade(g) { lastGrade = g; },
    setSunFlare(f) { lastFlare = f; },
    setLightningFlash(a) { lastFlash = a; },
  };
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 400);
  cam.position.set(0, 5, 0);
  cam.lookAt(100, 15, 36);
  cam.updateMatrixWorld();

  const dn = new DayNightSystem();
  dn.setVisualMood('postcard');
  dn.update({
    gameSeconds: 17 * 3600,
    totalTime: 10,
    overcast: 0,
    wetness: 0,
    lightningFlash: 0.65,
    district: 'MARINA CRESCENT',
    rendererWrapper: { camera: cam, postProcessor: mockPost, hemi: { color: new THREE.Color(), groundColor: new THREE.Color(), intensity: 1 } },
    waterUniforms: null,
    worldBuilder: null,
  });
  assert.equal(lastGrade.highlightTint, 0xffd1a1);
  assert.equal(lastFlash, 0.65);
  assert.ok(lastFlare && lastFlare.visibility >= 0 && lastFlare.visibility <= 1);
  const expWithFlash = dn.exposure;
  dn.update({
    gameSeconds: 17 * 3600,
    totalTime: 10,
    overcast: 0,
    wetness: 0,
    lightningFlash: 0,
    district: 'MARINA CRESCENT',
    rendererWrapper: { camera: cam, postProcessor: mockPost, hemi: { color: new THREE.Color(), groundColor: new THREE.Color(), intensity: 1 } },
    waterUniforms: null,
    worldBuilder: null,
  });
  assert.ok(expWithFlash > dn.exposure);

  // 2. Tropical storm slanted rain streaks, puddle ripples, quality scaling & lightning pulse
  const scene = new THREE.Scene();
  const weather = new WeatherSystem(scene, null, null);
  assert.equal(weather.rainParticles.isLineSegments, true);
  assert.ok(weather.rippleMesh && weather.rippleMesh.isInstancedMesh);
  weather.setQuality('high');
  assert.equal(weather.activeRainCount, weather.rainCount);
  assert.equal(weather.activeRippleCount, weather.rippleCount);
  weather.setQuality('low');
  assert.equal(weather.activeRippleCount, 0);
  assert.equal(weather.rippleMesh.visible, false);

  weather.setQuality('medium');
  weather.setWeather('rain');
  weather.wetness = 0.9;
  weather.overcast = 0.9;
  weather.triggerLightning({ playSound: false });
  weather.update(0.08, { x: 0, z: 0 });
  assert.ok(weather.getLightningFlash() > 0.7);
  assert.equal(weather.rippleMesh.visible, true);
  weather.update(0.08, { x: 0, z: 0 });
  weather.dispose();
  assert.equal(weather.rainParticles, null);
  assert.equal(weather.rippleMesh, null);

  // 3. Vehicle volumetric headlight cones, brake-light glow halos & exhaust backfire
  const carMesh = makeVehicleMesh('vehicle.coupe', 0xd54d46, false);
  assert.ok(carMesh.userData.headlightBeams);
  assert.ok(carMesh.userData.taillightHalos);
  assert.ok(carMesh.userData.exhaustFlashes);

  let backfireFired = 0;
  const vc = new VehicleController(carMesh, null, null, null, null, {
    onBackfire: () => { backfireFired += 1; },
  });
  vc.setEngine(true);
  vc.setAmbientNightFactor(0.9);
  vc._syncLightEmissives(true, true);
  assert.equal(carMesh.userData.headlightBeams.visible, true);
  assert.ok(carMesh.userData.headlightBeams.userData.beamMaterial.opacity > 0.45);
  assert.ok(carMesh.userData.taillightHalos.userData.haloMaterial.opacity > 0.7);

  vc.setAmbientNightFactor(0.05);
  vc._syncLightEmissives(false, true);
  assert.equal(carMesh.userData.headlightBeams.visible, false);

  vc.triggerBackfire();
  assert.equal(backfireFired, 1);
  assert.equal(carMesh.userData.exhaustFlashes.visible, true);
});

test('Art Deco neon pulse, rooftop aviation beacons, bayou fireflies, and shockwave explosions work cleanly', async () => {
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  const { ParticleEffects } = await import('../src/engine/ParticleEffects.js');
  const { CombatSystem } = await import('../src/gameplay/combat/CombatSystem.js');

  // 1. WorldBuilder: aviation beacons on heroLods, bayou fireflies, and staggered neon pulse
  const worldGroup = new THREE.Group();
  const wb = new WorldBuilder(worldGroup, new THREE.Scene());
  const neonA = new THREE.MeshStandardMaterial({ color: 0xff3fa4, emissive: 0xff3fa4, emissiveIntensity: 1.5 });
  const neonB = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 1.2 });

  // Build full world with minimal canvas mock
  const origDoc = globalThis.document;
  const mockCtx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '',
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillRect() {}, clearRect() {}, strokeRect() {}, fillText() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {},
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    setLineDash() {}, drawImage() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    getImageData() { return { data: new Uint8ClampedArray(16) }; },
    putImageData() {},
  };
  globalThis.document = {
    createElement() {
      return { width: 64, height: 64, style: {}, getContext: () => mockCtx };
    },
  };
  try {
    wb.build();
  } finally {
    globalThis.document = origDoc;
  }

  const ud = worldGroup.userData;
  const aviationBeacons = (ud.harborBeacons || []).filter((b) => b.isAviationBeacon);
  assert.equal(aviationBeacons.length, 3);
  const b0 = aviationBeacons[0];
  wb.updateBeacons(0.0);
  const i0 = b0.lightMesh.material.emissiveIntensity;
  wb.updateBeacons(1.2);
  const i1 = b0.lightMesh.material.emissiveIntensity;
  assert.notEqual(i0, i1);

  assert.ok(ud.bayouFireflies && ud.bayouFireflies.mesh.isInstancedMesh);
  assert.equal(ud.bayouFireflies.seeds.length, 36);

  // Midday hides fireflies
  wb.setAtmosphereQuality('high');
  wb.updateAtmosphereVisuals(1.0, 0.92, 0, 0, {});
  assert.equal(ud.bayouFireflies.mesh.visible, false);

  // Dusk reveals fireflies & fades opacity in
  wb.updateAtmosphereVisuals(2.0, 0.22, 0, 0, {});
  assert.equal(ud.bayouFireflies.mesh.visible, true);
  assert.ok(ud.bayouFireflies.material.opacity > 0.7);

  // Low quality hides fireflies & freezes neon pulse cleanly at base ratio
  ud.neonMaterials = [neonA, neonB];
  wb.updateTimeOfDayMaterials(1.65 * 1.4, 1.0);
  const steadyA = neonA.emissiveIntensity;
  wb.setAtmosphereQuality('high');
  wb.updateAtmosphereVisuals(1.1, 0.22, 0, 0, { reducedMotion: false });
  assert.notEqual(neonA.emissiveIntensity, steadyA);
  wb.updateAtmosphereVisuals(1.1, 0.22, 0, 0, { reducedMotion: true });
  assert.ok(Math.abs(neonA.emissiveIntensity - steadyA) < 1e-6);
  wb.setAtmosphereQuality('low');
  wb.updateAtmosphereVisuals(1.1, 0.22, 0, 0, { reducedMotion: false });
  assert.equal(ud.bayouFireflies.mesh.visible, false);
  assert.ok(Math.abs(neonA.emissiveIntensity - steadyA) < 1e-6);

  // 2. ParticleEffects: shockwave ring, embers, sparks, and blast flash PointLight
  const fxScene = new THREE.Scene();
  const fx = new ParticleEffects(fxScene);
  assert.equal(fx.shockwavePool.length, 6);
  assert.ok(fx.emberMesh && fx.emberMesh.isInstancedMesh);
  assert.ok(fx._blastLight && fx._blastLight.isPointLight);

  fx.emitExplosion({ x: 10, y: 0.2, z: -5 }, { radius: 9.0, intensity: 1.0 });
  const ring = fx.shockwavePool[0];
  assert.equal(ring.active, true);
  assert.equal(ring.mesh.visible, true);
  assert.ok(fx._blastLight.intensity > 5);
  assert.ok(fx.embers.some((e) => e.active));

  const cam = new THREE.PerspectiveCamera(60, 1, 0.5, 200);
  for (let i = 0; i < 40; i++) fx.update(0.05, cam);
  assert.equal(ring.active, false);
  assert.equal(ring.mesh.visible, false);
  assert.equal(fx._blastLight.intensity, 0);

  fx.dispose();
  assert.equal(fx.emberMesh, null);
  assert.equal(fx.shockwavePool.length, 0);
  assert.equal(fx._blastLight, null);

  // 3. CombatSystem._detonateExplosion delegates to particles.emitExplosion
  let calledArgs = null;
  const mockApp = {
    particles: {
      emitExplosion(pos, opts) { calledArgs = { pos, opts }; },
    },
    cameraController: { addShake() {} },
    audioManager: { playGunshot3D() {} },
  };
  const combat = new CombatSystem(mockApp);
  combat._detonateExplosion({ x: 3, y: 1, z: 4 }, { blastRadius: 10, damage: 120 }, [], [], []);
  assert.ok(calledArgs);
  assert.equal(calledArgs.pos.x, 3);
  assert.equal(calledArgs.opts.radius, 10);
});







test('All-pillar expansion: StreetEventSystem, character/boat styling, HUD config, ambient audio, spike strips, career medals, adaptive scaler, and cloud sanitizers', async () => {
  const { StreetEventSystem } = await import('../src/gameplay/StreetEventSystem.js');
  const {
    sanitizeCharacterStyle,
    sanitizeBoatStyle,
    sanitizeTransomText,
  } = await import('../src/data/economy/customization-catalog.js');
  const { makeHumanoid, applyCharacterStyle } = await import('../src/actors/CharacterModel.js');
  const { makeBoat, applyBoatStyle } = await import('../src/actors/BoatController.js');
  const {
    HUD_THEME_IDS,
    getHudTheme,
    sanitizeCrosshairStyle,
    formatSpeed,
    formatDistance,
    projectWorldToScreen,
  } = await import('../src/data/hud-config.js');
  const { computeAmbientMix } = await import('../src/audio/AudioSystem.js');
  const { PoliceController } = await import('../src/actors/PoliceController.js');
  const {
    evaluateCareerMedals,
    sanitizeCareerStats,
    sanitizeMedals,
  } = await import('../src/gameplay/CareerSystem.js');
  const { AdaptiveQualityScaler } = await import('../src/engine/AdaptiveQualityScaler.js');
  const {
    sanitizeDisplayName,
    sanitizeBoardId,
    sanitizeCloudSlot,
    buildCompactCloudPayload,
  } = await import('../src/persistence/CloudSyncService.js');
  const { validateSaveData } = await import('../src/persistence/SaveManager.ts');

  // 1. StreetEventSystem lifecycle
  const evScene = new THREE.Scene();
  const ses = new StreetEventSystem(evScene, { initialCooldownSec: 5 });
  const spawned = ses.spawnEvent('event.armored-courier', { x: 10, y: 0, z: 20 });
  assert.equal(spawned.id, 'event.armored-courier');
  assert.ok(ses.getWaypoint());
  assert.equal(ses._markerGroup.visible, true);
  ses.update(0.1, { x: 10, z: 20 }, { paused: true });
  assert.equal(ses._markerGroup.visible, false);
  const done = ses.update(0.1, { x: 10, z: 20 }, { paused: false });
  assert.ok(done && done.completed && done.completed.id === 'event.armored-courier');
  assert.equal(ses.getActiveEvent(), null);
  ses.spawnEvent('event.bayou-drop', { x: 90, y: 0, z: 40 });
  ses.clearEvent('timeout');
  assert.equal(ses.getActiveEvent(), null);
  ses.dispose();
  assert.equal(ses._markerGroup, null);

  // 2. Character & boat styling + SaveManager round-trip
  const charStyle = sanitizeCharacterStyle({
    shadesId: 'aviators',
    hatId: 'fedora',
    hairId: 'pompadour',
    hairColorId: 'sunlit',
    ownedAccessories: ['aviators', 'fedora', 'invalid-id'],
  });
  assert.equal(charStyle.shadesId, 'aviators');
  assert.equal(charStyle.hatId, 'fedora');
  assert.equal(charStyle.hairId, 'pompadour');
  assert.equal(charStyle.ownedAccessories.includes('invalid-id'), false);
  const hum = makeHumanoid('outfit.default', 'face.default', true);
  applyCharacterStyle(hum, charStyle);
  const accGroup = hum.userData.rig.headPivot.getObjectByName('character_custom_accessories');
  assert.ok(accGroup && accGroup.children.length >= 3);

  const boatStyle = sanitizeBoatStyle({
    hullColorId: 'coral',
    stripeStyleId: 'chevron',
    stripeColorId: 'cyan',
    transomText: 'vice wave!!!',
    ownedBoatStyles: ['coral', 'chevron'],
  });
  assert.equal(boatStyle.transomText, 'VICE WAVE');
  assert.equal(sanitizeTransomText('***', 'SUN RUNNER'), 'SUN RUNNER');
  const origDoc = globalThis.document;
  globalThis.document = {
    createElement() {
      return {
        width: 256,
        height: 64,
        getContext() {
          return {
            clearRect() {}, fillRect() {}, strokeRect() {}, fillText() {},
            fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          };
        },
      };
    },
  };
  try {
    const boat = makeBoat();
    applyBoatStyle(boat, boatStyle);
    assert.equal(boat.userData.boatStyle.stripeStyleId, 'chevron');
    assert.equal(boat.userData.boatStyle.transomText, 'VICE WAVE');
    assert.equal(boat.userData.chevronStripe.visible, true);
    assert.equal(boat.userData.twinStripe.visible, false);
  } finally {
    globalThis.document = origDoc;
  }

  const validated = validateSaveData({
    cash: 1200,
    characterStyle: charStyle,
    boatStyle,
    careerStats: { eventsCompleted: 4, totalDriftMeters: 350.4, topSpeedKmh: 175.2 },
    medals: { 'medal.street-runner': { tier: 'bronze', unlockedAt: '2026-01-01T00:00:00.000Z' } },
  });
  assert.equal(validated.characterStyle.hatId, 'fedora');
  assert.equal(validated.boatStyle.hullColorId, 'coral');
  assert.equal(validated.careerStats.eventsCompleted, 4);
  assert.equal(validated.medals['medal.street-runner'].tier, 'bronze');

  // 3. HUD themes, crosshairs, speed/distance units, and 3D projection clamping
  assert.equal(HUD_THEME_IDS.length, 4);
  assert.equal(getHudTheme('cyan').id, 'cyan');
  assert.equal(getHudTheme('missing').id, 'sunset');
  assert.equal(sanitizeCrosshairStyle('chevron'), 'chevron');
  assert.equal(sanitizeCrosshairStyle('bogus'), 'cross');
  assert.equal(formatSpeed(27.78, 'kmh').value, 100);
  assert.equal(formatSpeed(26.8224, 'mph').unitLabel, 'MPH');
  assert.equal(formatSpeed(26.8224, 'mph').value, 60);
  assert.match(formatDistance(150, 'kmh'), /M$/);
  assert.match(formatDistance(2000, 'kmh'), /KM$/);
  assert.match(formatDistance(50, 'mph'), /FT$/);
  assert.match(formatDistance(1609, 'mph'), /MI$/);
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 200);
  cam.position.set(0, 5, 10);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const behindProj = projectWorldToScreen({ x: 0, y: 0, z: 50 }, cam, 1280, 720, new THREE.Vector3());
  assert.equal(behindProj.behind, true);
  assert.equal(behindProj.clamped, true);

  // 4. Procedural ambient audio mix
  const coastMix = computeAmbientMix({ district: 'MARINA DISTRICT', wetness: 0.4, dayFactor: 0.9, wantedLevel: 0 });
  const bayouMix = computeAmbientMix({ district: 'GATOR MIST BAYOU', wetness: 0, dayFactor: 0.1, wantedLevel: 0 });
  const chaseMix = computeAmbientMix({ district: 'DOWNTOWN', wetness: 0, dayFactor: 0.2, wantedLevel: 4, speedRatio: 0.8 });
  assert.ok(coastMix.surf > bayouMix.surf);
  assert.ok(bayouMix.crickets > coastMix.crickets);
  assert.ok(chaseMix.pursuitPulse > 0.7 && chaseMix.distantSirens > 0.5);

  // 5. Police 3+ star roadblocks, 4+ star spike strips, puncture detection, cleanup
  const pScene = new THREE.Scene();
  const mockGameApp = { renderer: { scene: pScene }, difficulty: { policeSpeedMultiplier: 1, policeAggressionMultiplier: 1 } };
  const pc = new PoliceController(mockGameApp);
  const unitMesh = new THREE.Group();
  unitMesh.visible = false;
  pScene.add(unitMesh);
  pc.addUnit(unitMesh);
  pc._spawnRoadblockProps(new THREE.Vector3(0, 0, 0), 0, true);
  assert.ok(pc.roadblockFlares.length >= 2);
  assert.ok(pc.spikeStrips.length >= 1);
  const strip = pc.spikeStrips[0];
  assert.equal(pc.checkSpikeStripHit({ x: strip.x, z: strip.z }, 1.2), true);
  assert.equal(pc.checkSpikeStripHit({ x: strip.x + 80, z: strip.z + 80 }, 1.2), false);
  pc.deactivateAll();
  assert.equal(pc.spikeStrips.length, 0);
  assert.equal(pc.roadblockFlares.length, 0);

  // 6. CareerSystem medals & AdaptiveQualityScaler hysteresis/cooldown
  const stats = sanitizeCareerStats({ eventsCompleted: 6, pursuitsEscaped: 2, totalDriftMeters: 3100, stuntCount: 1, totalEarnings: 25000, topSpeedKmh: 215 });
  const evalRes = evaluateCareerMedals(stats, sanitizeMedals({}));
  assert.equal(evalRes.medals['medal.street-runner'].tier, 'silver');
  assert.equal(evalRes.medals['medal.heat-breaker'].tier, 'bronze');
  assert.equal(evalRes.medals['medal.drift-artist'].tier, 'gold');
  assert.equal(evalRes.medals['medal.vice-mogul'].tier, 'silver');
  assert.equal(evalRes.medals['medal.top-gun'].tier, 'gold');
  assert.equal(evalRes.unlockedCount, 5);

  const scaler = new AdaptiveQualityScaler({ windowSize: 12, cooldownSec: 3.0 });
  let steppedDown = false;
  for (let i = 0; i < 12; i++) {
    const r = scaler.recordFrame(0.032); // 32ms -> high frame time
    if (r.changed) steppedDown = true;
  }
  assert.equal(steppedDown, true);
  assert.ok(scaler.scale < 1.0);
  const cooled = scaler.recordFrame(0.032);
  assert.equal(cooled.changed, false); // cooldown blocks thrashing

  // 7. CloudSyncService sanitizers
  assert.equal(sanitizeDisplayName('Mako<script>!'), 'Makoscript');
  assert.equal(sanitizeBoardId('nonexistent'), 'dyno-quarter-mile');
  assert.equal(sanitizeCloudSlot('slot99'), 'autosave');
  const compact = buildCompactCloudPayload({
    schemaVersion: 3,
    cash: 5000,
    completedMissions: ['m1'],
    extraJunk: 'should-be-dropped',
  });
  assert.equal(compact.cash, 5000);
  assert.ok(Object.keys(compact).length < 64);
  assert.equal('extraJunk' in compact, false);
});

test('Next-wave upgrades: CityServicesSystem, upgraded StreetEventSystem combos/props, safehouse decor & trophy wall, speed-demon medal, and speed-traps board', async () => {
  const { CityServicesSystem, PAY_N_SPRAY_BAYS, SPEED_RADAR_TRAPS, computeSpeedTrapReward } = await import('../src/gameplay/CityServicesSystem.js');
  const { StreetEventSystem } = await import('../src/gameplay/StreetEventSystem.js');
  const { sanitizeSafehouseDecor, createDefaultSafehouseDecor } = await import('../src/data/economy/safehouse-decor-catalog.js');
  const { createInteriorManager } = await import('../src/world/InteriorSystem.js');
  const { evaluateCareerMedals, sanitizeCareerStats, sanitizeMedals, CAREER_MEDAL_DEFS } = await import('../src/gameplay/CareerSystem.js');
  const { validateSaveData } = await import('../src/persistence/SaveManager.ts');
  const { sanitizeBoardId, buildCompactCloudPayload } = await import('../src/persistence/CloudSyncService.js');

  // 1. CityServicesSystem: Pay 'n' Spray proximity/cooldown & Speed Radar Traps
  const svcScene = new THREE.Scene();
  const svc = new CityServicesSystem(svcScene);
  assert.equal(svc.bays.length, PAY_N_SPRAY_BAYS.length);
  assert.equal(svc.traps.length, SPEED_RADAR_TRAPS.length);
  assert.equal(svc.getWaypoints(0).length, 0);
  assert.equal(svc.getWaypoints(2).length, 1);

  const bay0 = PAY_N_SPRAY_BAYS[0];
  const hitBay = svc.getNearestSprayBay({ x: bay0.x, z: bay0.z });
  assert.ok(hitBay && hitBay.bay.id === bay0.id);
  svc.markBayUsed(bay0.id);
  assert.equal(svc.update(0.1, { x: bay0.x, z: bay0.z }, { inVehicle: true }).sprayBay, null);

  const trap0 = SPEED_RADAR_TRAPS[0];
  assert.equal(computeSpeedTrapReward(trap0, trap0.minKmh - 10), null);
  assert.equal(computeSpeedTrapReward(trap0, trap0.minKmh + 5).tier, 'bronze');
  assert.equal(computeSpeedTrapReward(trap0, trap0.silverKmh + 5).tier, 'silver');
  assert.equal(computeSpeedTrapReward(trap0, trap0.goldKmh + 5).tier, 'gold');

  const trapOut = svc.update(0.05, { x: trap0.x, z: trap0.z }, { inVehicle: true, speedKmh: trap0.goldKmh + 12 });
  assert.ok(trapOut.triggeredTrap && trapOut.triggeredTrap.tier === 'gold');
  const trapCooldownOut = svc.update(0.05, { x: trap0.x, z: trap0.z }, { inVehicle: true, speedKmh: trap0.goldKmh + 12 });
  assert.equal(trapCooldownOut.triggeredTrap, null);
  svc.dispose();
  assert.equal(svc._root, null);

  // 2. StreetEventSystem: 3D props, 3-stage sprint combo, heat payout bonus
  const evScene = new THREE.Scene();
  const ses = new StreetEventSystem(evScene, { initialCooldownSec: 5 });
  const sprint = ses.spawnEvent('event.checkpoint-sprint');
  assert.equal(sprint.totalStages, 3);
  assert.ok(ses._propGroup && ses._propGroup.children.length > 0);
  const s1 = ses.update(0.05, sprint.stages[0], { paused: false, wantedLevel: 2 });
  assert.ok(s1 && s1.stageAdvanced && s1.stage === 2);
  const s2 = ses.update(0.05, sprint.stages[1], { paused: false, wantedLevel: 2 });
  assert.ok(s2 && s2.stageAdvanced && s2.stage === 3);
  const s3 = ses.update(0.05, sprint.stages[2], { paused: false, wantedLevel: 2 });
  assert.ok(s3 && s3.completed && s3.completed.heatBonusApplied === true);
  assert.ok(s3.completed.reward > sprint.reward);
  ses.dispose();
  assert.equal(ses._propGroup, null);

  // 3. Safehouse decor catalog + SaveManager round-trip + InteriorManager trophy wall
  const defDecor = createDefaultSafehouseDecor();
  assert.equal(defDecor.neonId, 'vice-palm');
  const cleanDecor = sanitizeSafehouseDecor({ neonId: 'invalid', loungeId: 'emerald-velvet', showcaseVehicleId: 'vehicle.sport' });
  assert.equal(cleanDecor.neonId, 'vice-palm');
  assert.equal(cleanDecor.loungeId, 'emerald-velvet');
  assert.equal(cleanDecor.showcaseVehicleId, 'vehicle.sport');
  const saved = validateSaveData({ cash: 500, safehouseDecor: cleanDecor });
  assert.equal(saved.safehouseDecor.loungeId, 'emerald-velvet');

  const imScene = new THREE.Scene();
  const im = createInteriorManager(imScene, null, null);
  im.enter('interior.safehouse', new THREE.Vector3(0, 0, 0));
  const trophyEval = evaluateCareerMedals(sanitizeCareerStats({ speedTrapsCleared: 14 }), sanitizeMedals({}));
  im.applySafehouseDecor(cleanDecor, trophyEval.medals);
  const wall = im.interiorGroup.getObjectByName('safehouse_trophy_wall');
  assert.ok(wall && wall.children.length >= 7);
  im.exit();
  im.dispose();

  // 4. CareerSystem 9 medals & CloudSyncService speed-traps board
  assert.equal(CAREER_MEDAL_DEFS.length, 9);
  assert.equal(trophyEval.medals['medal.speed-demon'].tier, 'gold');
  assert.equal(sanitizeBoardId('speed-traps'), 'speed-traps');
  const cloud = buildCompactCloudPayload({ schemaVersion: 3, cash: 900, safehouseDecor: cleanDecor });
  assert.equal(cloud.safehouseDecor.loungeId, 'emerald-velvet');
});

test('Heist, Side Gigs, AI Street Races, physical safehouse showroom vehicle, and new cloud boards', async () => {
  const { SideGigSystem, SIDE_GIG_DEFS } = await import('../src/gameplay/SideGigSystem.js');
  const { StreetRaceSystem, STREET_RACE_CIRCUITS } = await import('../src/gameplay/StreetRaceSystem.js');
  const { VaultHeistSystem } = await import('../src/gameplay/VaultHeistSystem.js');
  const { createInteriorManager } = await import('../src/world/InteriorSystem.js');
  const { evaluateCareerMedals, sanitizeCareerStats, sanitizeMedals } = await import('../src/gameplay/CareerSystem.js');
  const { sanitizeBoardId } = await import('../src/persistence/CloudSyncService.js');

  // 1. SideGigSystem lifecycle + streak payout + dispose
  const gigScene = new THREE.Scene();
  const gs = new SideGigSystem(gigScene);
  assert.equal(SIDE_GIG_DEFS.length, 3);
  const g0 = gs.start('gig.taxi');
  assert.ok(g0 && gs.isActive());
  const step1 = gs.update(0.1, g0.target, { wantedLevel: 1 });
  assert.ok(step1 && step1.stepAdvanced && step1.step === 2);
  const gDone = gs.update(0.1, gs.activeGig.target, { wantedLevel: 1 });
  assert.ok(gDone && gDone.completed && gDone.completed.streak === 1);
  assert.equal(gs.isActive(), false);
  gs.dispose();
  assert.equal(gs._marker, null);

  // 2. StreetRaceSystem: 3 AI rivals moving along circuit + lap/finish + dispose
  const raceScene = new THREE.Scene();
  const rs = new StreetRaceSystem(raceScene);
  assert.equal(STREET_RACE_CIRCUITS.length, 3);
  const race = rs.start('race.strip');
  assert.equal(race.rivals.length, 3);
  const initZ = race.rivals[0].mesh.position.z;
  rs.update(0.1, { x: race.waypoints[0].x, z: race.waypoints[0].z });
  assert.notEqual(race.rivals[0].mesh.position.z, initZ);
  let finished = null;
  for (let i = 0; i < 8; i++) {
    const out = rs.update(0.05, rs.activeRace.target);
    if (out?.completed) { finished = out.completed; break; }
  }
  assert.ok(finished && finished.place >= 1 && finished.place <= 4 && finished.reward > 0);
  rs.dispose();
  assert.equal(rs._gateGroup, null);

  // 3. VaultHeistSystem: 4-stage breach hold timer + 3-star heat trigger + payout + dispose
  const hScene = new THREE.Scene();
  const hs = new VaultHeistSystem(hScene);
  const st1 = hs.start();
  assert.equal(st1.id, 'keycard');
  const adv1 = hs.update(0.05, { x: st1.x, z: st1.z });
  assert.ok(adv1 && adv1.stageAdvanced && adv1.stage === 2);
  const st2 = hs.getCurrentStage();
  let crackingSeen = false;
  let breached = null;
  for (let i = 0; i < 50; i++) {
    const o = hs.update(0.1, { x: st2.x, z: st2.z });
    if (o?.cracking) crackingSeen = true;
    if (o?.stageAdvanced) { breached = o; break; }
  }
  assert.equal(crackingSeen, true);
  assert.ok(breached && breached.heatLevel === 3 && breached.stage === 3);
  const st3 = hs.getCurrentStage();
  const adv3 = hs.update(0.05, { x: st3.x, z: st3.z });
  assert.ok(adv3 && adv3.stageAdvanced && adv3.stage === 4);
  const st4 = hs.getCurrentStage();
  const hDone = hs.update(0.05, { x: st4.x, z: st4.z }, { wantedLevel: 3 });
  assert.ok(hDone && hDone.completed && hDone.completed.reward >= 5500);
  hs.dispose();
  assert.equal(hs._marker, null);

  // 4. Physical rotating safehouse showroom plinth + factory swap
  let factoryCalls = 0;
  const imScene = new THREE.Scene();
  const im = createInteriorManager(imScene, null, null);
  im.setVehicleMeshFactory((id) => {
    factoryCalls += 1;
    const g = new THREE.Group();
    g.name = `factory_${id}`;
    return g;
  });
  im.enter('interior.safehouse');
  im.applySafehouseDecor({ neonId: 'cyan-wave', loungeId: 'midnight-chrome', showcaseVehicleId: 'vehicle.sport' }, {});
  const plinth = im.interiorGroup.getObjectByName('safehouse_showcase_plinth');
  assert.ok(plinth);
  const rot0 = plinth.rotation.y;
  im.update(0.1);
  assert.ok(plinth.rotation.y > rot0);
  assert.ok(factoryCalls >= 2);
  im.exit();
  im.dispose();

  // 5. CareerSystem Hustler & Mastermind medals + new CloudSync boards
  const ev = evaluateCareerMedals(sanitizeCareerStats({ gigsCompleted: 6, heistsCompleted: 1 }), sanitizeMedals({}));
  assert.equal(ev.medals['medal.hustler'].tier, 'silver');
  assert.equal(ev.medals['medal.mastermind'].tier, 'bronze');
  assert.equal(sanitizeBoardId('street-races'), 'street-races');
  assert.equal(sanitizeBoardId('vault-heist'), 'vault-heist');
});

test('Polish pass: WorldTriggers, AmbientTrafficLife, heist vault guard/crate props, race start lights, and MapSystem pin snap', async () => {
  const { WorldTriggers, getWorldTriggerDefs } = await import('../src/gameplay/WorldTriggers.js');
  const { AmbientTrafficLife } = await import('../src/world/AmbientTrafficLife.js');
  const { VaultHeistSystem } = await import('../src/gameplay/VaultHeistSystem.js');
  const { StreetRaceSystem } = await import('../src/gameplay/StreetRaceSystem.js');
  const { MapSystem } = await import('../src/ui/map/MapSystem.js');
  const { VAULT_HEIST_ANCHOR } = await import('../src/gameplay/VaultHeistSystem.js');

  // 1. WorldTriggers start rings
  const tScene = new THREE.Scene();
  const wt = new WorldTriggers(tScene);
  assert.equal(wt.triggers.length, getWorldTriggerDefs().length);
  assert.ok(wt.triggers.length >= 7);
  const foundHeist = wt.findNearbyTrigger({ x: VAULT_HEIST_ANCHOR.x, z: VAULT_HEIST_ANCHOR.z });
  assert.ok(foundHeist && foundHeist.kind === 'heist');
  assert.equal(wt.findNearbyTrigger({ x: VAULT_HEIST_ANCHOR.x, z: VAULT_HEIST_ANCHOR.z }, { activeMode: true }), null);
  wt.update(0.1, { hidden: true });
  assert.equal(wt._root.visible, false);
  wt.dispose();
  assert.equal(wt._root, null);

  // 2. AmbientTrafficLife cruising boats & sunset aircraft
  const aScene = new THREE.Scene();
  const amb = new AmbientTrafficLife(aScene);
  assert.equal(amb.boats.length, 3);
  assert.equal(amb.planes.length, 2);
  const b0x = amb.boats[0].mesh.position.x;
  const p0x = amb.planes[0].mesh.position.x;
  amb.update(0.1, { paused: false, reducedMotion: false });
  assert.notEqual(amb.boats[0].mesh.position.x, b0x);
  assert.notEqual(amb.planes[0].mesh.position.x, p0x);
  amb.dispose();
  assert.equal(amb._root, null);

  // 3. VaultHeistSystem 3D vault crate & security guard on breach stage
  const hScene = new THREE.Scene();
  const hs = new VaultHeistSystem(hScene);
  const s1 = hs.start();
  hs.update(0.05, { x: s1.x, z: s1.z });
  assert.ok(hs._propGroup && hs._propGroup.getObjectByName('heist_guard'));
  hs.dispose();
  assert.equal(hs._propGroup, null);

  // 4. StreetRaceSystem countdown lights & justLaunched signal
  const rScene = new THREE.Scene();
  const rs = new StreetRaceSystem(rScene);
  assert.equal(rs._startLights.length, 3);
  rs.start('race.strip');
  let launched = false;
  for (let i = 0; i < 24; i++) {
    const out = rs.update(0.1, { x: 0, z: 0 });
    if (out?.justLaunched) launched = true;
  }
  assert.equal(launched, true);
  rs.dispose();

  // 5. MapSystem click-to-GPS pin snapping
  const prevDoc = globalThis.document;
  globalThis.document = { getElementById: () => null, activeElement: null };
  try {
    const ms = new MapSystem({
      width: 640,
      height: 640,
      getContext: () => ({ clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, clip() {}, fillRect() {}, strokeRect() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {}, ellipse() {}, translate() {}, rotate() {}, setLineDash() {}, fillText() {}, closePath() {} }),
      closest: () => null,
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 640 }),
    }, {
      worldBuilder: { getBuildingCollision: () => [] },
      economy: { ownsSafehouse: () => false },
      mission: { getContactPosition: () => null, isActive: () => false },
      getFocusPosition: () => ({ x: 0, z: 0 }),
      playerState: { inVehicle: false, yaw: 0 },
      carState: { yaw: 0 },
    });
    const snapped = ms._findNearestPin(VAULT_HEIST_ANCHOR.x + 2, VAULT_HEIST_ANCHOR.z - 2, 11);
    assert.ok(snapped && snapped.label === VAULT_HEIST_ANCHOR.title);
    ms.uninstall();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('AirSeaRaceSystem, WorldInteractables, and headless-safe HUD.showCashPopup', async () => {
  const { AirSeaRaceSystem, AIR_SEA_RACE_DEFS } = await import('../src/gameplay/AirSeaRaceSystem.js');
  const { WorldInteractables, NITRO_BOOST_PADS, JUICE_KIOSKS } = await import('../src/gameplay/WorldInteractables.js');
  const { HUD } = await import('../src/ui/HUD.js');

  // 1. AirSeaRaceSystem gate progression, completion + speed bonus, and dispose
  assert.equal(AIR_SEA_RACE_DEFS.length, 2);
  const aScene = new THREE.Scene();
  const asr = new AirSeaRaceSystem(aScene);
  assert.equal(asr.isActive(), false);
  const started = asr.start('air.sky-rings');
  assert.ok(started && asr.isActive());
  assert.ok(asr.getWaypoint() && asr.getHudState());
  let completed = null;
  for (const gate of started.gates) {
    const out = asr.update(0.1, { x: gate.x, y: gate.y, z: gate.z });
    assert.equal(out.gateHit, true);
    if (out.completed) completed = out.completed;
  }
  assert.ok(completed);
  assert.equal(completed.id, 'air.sky-rings');
  assert.ok(completed.speedBonus > 0);
  assert.equal(completed.totalPayout, started.reward + completed.speedBonus);
  assert.equal(asr.isActive(), false);
  asr.dispose();
  assert.equal(asr.group, null);

  // 2. WorldInteractables boost pads, juice kiosks, cooldowns, and dispose
  assert.equal(NITRO_BOOST_PADS.length, 4);
  assert.equal(JUICE_KIOSKS.length, 3);
  const wScene = new THREE.Scene();
  const wi = new WorldInteractables(wScene);
  const pad0 = NITRO_BOOST_PADS[0];
  const hit1 = wi.update(0.1, { x: pad0.x, z: pad0.z }, { inVehicle: true });
  assert.equal(hit1.boostPadHit?.id, pad0.id);
  const hit2 = wi.update(0.1, { x: pad0.x, z: pad0.z }, { inVehicle: true });
  assert.equal(hit2.boostPadHit, null);

  const kiosk0 = JUICE_KIOSKS[0];
  assert.equal(wi.findNearbyKiosk({ x: kiosk0.x, z: kiosk0.z })?.id, kiosk0.id);
  wi.markKioskUsed(kiosk0.id);
  assert.equal(wi.findNearbyKiosk({ x: kiosk0.x, z: kiosk0.z }), null);
  wi.dispose();
  assert.equal(wi.group, null);

  // 3. HUD.showCashPopup safely no-ops without document
  const hud = new HUD({});
  assert.doesNotThrow(() => hud.showCashPopup('+$1,200', 'cash'));
});

test('Round 5 polish: Air/Sea triggers, night searchlights, drive cam toggle, nitro FOV kick, career PBs, and map snapping', async () => {
  const { getWorldTriggerDefs } = await import('../src/gameplay/WorldTriggers.js');
  const { AmbientTrafficLife } = await import('../src/world/AmbientTrafficLife.js');
  const { CameraController } = await import('../src/engine/CameraController.js');
  const { sanitizeCareerStats } = await import('../src/gameplay/CareerSystem.js');
  const { HUD } = await import('../src/ui/HUD.js');
  const { MapSystem } = await import('../src/ui/map/MapSystem.js');
  const { NITRO_BOOST_PADS, JUICE_KIOSKS } = await import('../src/gameplay/WorldInteractables.js');

  // 1. WorldTriggers includes both Air & Sea race start rings
  const trigs = getWorldTriggerDefs();
  const airTrig = trigs.find((t) => t.id === 'air.sky-rings');
  const seaTrig = trigs.find((t) => t.id === 'sea.regatta');
  assert.ok(airTrig && airTrig.kind === 'airsea');
  assert.ok(seaTrig && seaTrig.kind === 'airsea');

  // 2. AmbientTrafficLife sweeping night searchlights fade by dayFactor & dispose cleanly
  const sScene = new THREE.Scene();
  const atl = new AmbientTrafficLife(sScene);
  assert.equal(atl.searchlights.length, 3);
  atl.update(0.2, { paused: false, reducedMotion: false, dayFactor: 0.95 });
  assert.equal(atl.searchlights[0].pivot.visible, false);
  atl.update(0.2, { paused: false, reducedMotion: false, dayFactor: 0.1 });
  assert.equal(atl.searchlights[0].pivot.visible, true);
  assert.ok(atl.searchlights[0].beamMat.opacity > 0.1);
  atl.dispose();
  assert.equal(atl.searchlights.length, 0);

  // 3. CameraController cycles drive camera modes & kicks FOV when boosting
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 400);
  const cc = new CameraController(cam, null, null, null);
  cc.inVehicle = true;
  assert.equal(cc.driveCameraMode, 'chase');
  assert.equal(cc.cycleDriveCameraMode(), 'hood');
  assert.equal(cc.cycleDriveCameraMode(), 'cinematic');
  assert.equal(cc.cycleDriveCameraMode(), 'chase');
  const fovBefore = cam.fov;
  cc.update(0.05, new THREE.Vector3(0, 0, 0), 0, 20, { boosting: true });
  assert.ok(cam.fov > fovBefore);

  // 4. CareerSystem sanitizes new Air/Sea, drift combo PB, and boost pad stats
  const stats = sanitizeCareerStats({
    bestSkyRingSec: 34.567,
    bestRegattaSec: 29.1,
    bestDriftComboCash: 480.4,
    boostPadsHit: 7.9,
    airSeaCompleted: 3,
  });
  assert.equal(stats.bestSkyRingSec, 34.57);
  assert.equal(stats.bestRegattaSec, 29.1);
  assert.equal(stats.bestDriftComboCash, 480);
  assert.equal(stats.boostPadsHit, 7);
  assert.equal(stats.airSeaCompleted, 3);

  // 5. HUD.updateDriftCombo safely no-ops without document
  const hud = new HUD({});
  assert.doesNotThrow(() => hud.updateDriftCombo({ active: true, mult: 2.5, dist: 64, holdRatio: 0.8 }));
  assert.doesNotThrow(() => hud.updateDriftCombo(null));

  // 6. MapSystem snaps click-to-GPS onto Boost Pads, Juice Kiosks, and Air/Sea starts
  const prevDoc = globalThis.document;
  globalThis.document = { getElementById: () => null, activeElement: null };
  try {
    const ms = new MapSystem({
      width: 640,
      height: 640,
      getContext: () => ({ clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, clip() {}, fillRect() {}, strokeRect() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {}, ellipse() {}, translate() {}, rotate() {}, setLineDash() {}, fillText() {}, closePath() {} }),
      closest: () => null,
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 640 }),
    }, {
      worldBuilder: { getBuildingCollision: () => [] },
      economy: { ownsSafehouse: () => false },
      mission: { getContactPosition: () => null, isActive: () => false },
      getFocusPosition: () => ({ x: 0, z: 0 }),
      playerState: { inVehicle: false, yaw: 0 },
      carState: { yaw: 0 },
    });
    assert.ok(ms._findNearestPin(NITRO_BOOST_PADS[0].x + 1, NITRO_BOOST_PADS[0].z, 11)?.label.includes('Boost Pad'));
    assert.equal(ms._findNearestPin(JUICE_KIOSKS[0].x, JUICE_KIOSKS[0].z + 1, 11)?.label, JUICE_KIOSKS[0].label);
    assert.equal(ms._findNearestPin(96, 92, 11)?.label, 'Sunfield Sky Ring Race');
    ms.uninstall();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Creative & FX wave: TrailEffects skids/contrails, Polaroid frames/captions, and Photo Mode time/weather preview restore', async () => {
  const { TrailEffects } = await import('../src/engine/TrailEffects.js');
  const {
    PHOTO_FRAME_STYLES,
    getPhotoFrameStyle,
    sanitizeCaption,
  } = await import('../src/persistence/PolaroidStore.js');
  const { PhotoModeController } = await import('../src/app/PhotoModeController.js');

  // 1. TrailEffects pooled drift skids and plane contrails
  const scene = new THREE.Scene();
  const trails = new TrailEffects(scene, { maxSkids: 12, maxContrails: 8 });
  assert.equal(trails.emitDriftSkid({ x: 10, y: 0, z: 20 }, 0.4), true);
  assert.equal(trails.emitWingContrail({ x: 40, y: 24, z: -10 }, 0.2), true);
  const c1 = trails.getActiveCount();
  assert.equal(c1.skids, 2);
  assert.equal(c1.contrails, 2);
  trails.update(0.05);
  assert.equal(trails.emitDriftSkid({ x: 11, y: 0, z: 21 }, 0.4), false); // cooldown active
  trails.dispose();
  assert.equal(trails.group, null);

  // 2. Polaroid frame styles & caption sanitization
  assert.equal(PHOTO_FRAME_STYLES.length, 4);
  assert.equal(getPhotoFrameStyle('vice-pink').id, 'vice-pink');
  assert.equal(getPhotoFrameStyle('midnight').ink, '#f1f5f9');
  assert.equal(getPhotoFrameStyle('missing').id, 'cream');
  assert.equal(sanitizeCaption('  Sunset\nCruising\t1985  '), 'Sunset Cruising 1985');
  assert.equal(sanitizeCaption('   ', 'Fallback 85'), 'Fallback 85');
  assert.equal(sanitizeCaption('X'.repeat(90)).length, 64);

  // 3. PhotoModeController saves & restores gameSeconds and weather on exit
  let currentWeather = 'clear';
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 400);
  const mockApp = {
    gameSeconds: 15 * 3600,
    paused: false,
    renderer: { camera: cam },
    weather: {
      getWeather: () => currentWeather,
      setWeather: (w) => { currentWeather = w; },
      update() {},
    },
    playerState: { inVehicle: false, yaw: 0 },
    getFocusPosition: () => ({ x: 0, y: 0, z: 0 }),
    districtFor: () => 'MARINA CRESCENT',
    updateWorldLighting() {},
  };
  const pm = new PhotoModeController(mockApp);
  assert.equal(pm.enter(), true);
  pm.setPreviewTime('midnight');
  assert.equal(mockApp.gameSeconds, 23.5 * 3600);
  pm.setPreviewWeather('storm');
  assert.equal(currentWeather, 'storm');
  pm.setFrameStyle('midnight');
  assert.equal(pm.frameStyleId, 'midnight');
  assert.equal(pm.exit(), true);
  assert.equal(mockApp.gameSeconds, 15 * 3600);
  assert.equal(currentWeather, 'clear');
});



test('Round 7 wave: DestructibleProps, lighthouse/fireworks, Car Wash, HotContractSystem, Photo grid/stamp, and Minimap orientation', async () => {
  const { DestructibleProps } = await import('../src/gameplay/DestructibleProps.js');
  const { HotContractSystem, pickDailyContracts } = await import('../src/gameplay/HotContractSystem.js');
  const { AmbientTrafficLife } = await import('../src/world/AmbientTrafficLife.js');
  const { WorldInteractables, CAR_WASH_BAYS } = await import('../src/gameplay/WorldInteractables.js');
  const { PhotoModeController } = await import('../src/app/PhotoModeController.js');
  const { Minimap } = await import('../src/ui/Minimap.js');

  // 1. DestructibleProps smash, combo multiplier, and cleanup
  const scene = new THREE.Scene();
  const dp = new DestructibleProps(scene, {
    spots: [
      { id: 't.1', kind: 'cone', x: 0, z: 0 },
      { id: 't.2', kind: 'crate', x: 1, z: 0 },
      { id: 't.3', kind: 'stanchion', x: 2, z: 0 },
    ],
  });
  const hits = dp.update(0.05, { x: 1, z: 0 }, { speedMs: 14, inVehicle: true });
  assert.equal(hits.length, 3);
  assert.ok(hits[2].multiplier >= 2);
  assert.equal(dp.getIntactCount(), 0);
  dp.dispose();
  assert.equal(dp.group, null);

  // 2. AmbientTrafficLife lighthouse beam & midnight fireworks
  const atl = new AmbientTrafficLife(scene);
  assert.ok(atl.lighthouse?.lampPivot);
  assert.equal(atl.fireworks.length, 6);
  const startRot = atl.lighthouse.lampPivot.rotation.y;
  assert.equal(atl.triggerFirework(-150, 42, -8), true);
  atl.update(0.1, { dayFactor: 0.12 });
  assert.notEqual(atl.lighthouse.lampPivot.rotation.y, startRot);
  atl.dispose();

  // 3. WorldInteractables Sunset Car Wash drive-through hit & cooldown
  const wi = new WorldInteractables(scene);
  const wash = CAR_WASH_BAYS[0];
  const w1 = wi.update(0.05, { x: wash.x, z: wash.z }, { inVehicle: true });
  assert.equal(w1.carWashHit?.id, wash.id);
  const w2 = wi.update(0.05, { x: wash.x, z: wash.z }, { inVehicle: true });
  assert.equal(w2.carWashHit, null);
  wi.dispose();

  // 4. HotContractSystem deterministic picks, progress, claim, streak
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const pickedA = pickDailyContracts('2026-12-25');
  const pickedB = pickDailyContracts('2026-12-25');
  assert.equal(pickedA.length, 3);
  assert.deepEqual(pickedA.map((x) => x.id), pickedB.map((x) => x.id));
  const hc = new HotContractSystem({ dayStamp: '2026-12-25', storage });
  const target = hc.contracts[0];
  const ready = hc.recordEvent(target.eventKey, target.target);
  assert.ok(ready.some((c) => c.id === target.id));
  const claimed = hc.claim(target.id);
  assert.equal(claimed.ok, true);
  assert.equal(hc.streak, 1);
  assert.equal(hc.claim(target.id).ok, false);

  // 5. PhotoModeController gridMode + postcardStamp + Minimap orientationMode
  const pm = new PhotoModeController({});
  pm.setGridMode('golden');
  assert.equal(pm.gridMode, 'golden');
  pm.setGridMode('invalid');
  assert.equal(pm.gridMode, 'off');
  const fakeCanvas = {
    width: 220,
    height: 220,
    getContext: () => ({
      clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, clip() {},
      fillRect() {}, strokeRect() {}, translate() {}, rotate() {}, moveTo() {}, lineTo() {},
      stroke() {}, fill() {}, ellipse() {}, fillText() {}, closePath() {}, setLineDash() {},
    }),
  };
  const mm = new Minimap(fakeCanvas, 260, 42);
  assert.equal(mm.orientationMode, 'heading');
  assert.equal(mm.toggleOrientationMode(), 'north');
  assert.equal(mm.toggleOrientationMode(), 'heading');
});

test('Round 8 wave: CassetteHuntSystem, BountyConvoySystem, safehouse spotlights/turntable, MapSystem wash/lighthouse pins, and Photo sort', async () => {
  const { CassetteHuntSystem, CASSETTE_COMPLETE_BONUS } = await import('../src/gameplay/CassetteHuntSystem.js');
  const { BountyConvoySystem, CONVOY_REWARD_CASH } = await import('../src/gameplay/BountyConvoySystem.js');
  const { SAFEHOUSE_SPOTLIGHT_OPTIONS, sanitizeSafehouseDecor } = await import('../src/data/economy/safehouse-decor-catalog.js');
  const { MapSystem } = await import('../src/ui/map/MapSystem.js');
  const { PhotoModeController } = await import('../src/app/PhotoModeController.js');

  // 1. CassetteHuntSystem pickup, completion bonus, persistence & cleanup
  const scene = new THREE.Scene();
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const ch = new CassetteHuntSystem(scene, {
    storage,
    tapes: [
      { id: 'tape.a', title: 'Track A', district: 'Strip', x: 0, y: 1, z: 0, reward: 250 },
      { id: 'tape.b', title: 'Track B', district: 'Marina', x: 10, y: 1, z: 0, reward: 250 },
    ],
  });
  assert.equal(ch.getRemainingPins().length, 2);
  const p1 = ch.update(0.05, { x: 0, z: 0 });
  assert.equal(p1.picked?.id, 'tape.a');
  assert.equal(p1.completedSet, false);
  const p2 = ch.update(0.05, { x: 10, z: 0 });
  assert.equal(p2.picked?.id, 'tape.b');
  assert.equal(p2.completedSet, true);
  assert.equal(p2.bonus, CASSETTE_COMPLETE_BONUS);
  assert.equal(ch.getRemainingPins().length, 0);
  ch.dispose();
  assert.equal(ch.group, null);

  // 2. BountyConvoySystem patrol movement, damage, takedown payout & respawn
  const bc = new BountyConvoySystem(scene);
  const startZ = bc.z;
  bc.update(0.5, null, {});
  assert.notEqual(bc.z, startZ);
  const d1 = bc.damage(60);
  assert.equal(d1.hit, true);
  assert.equal(d1.destroyed, false);
  const d2 = bc.damage(60);
  assert.equal(d2.destroyed, true);
  assert.equal(d2.reward, CONVOY_REWARD_CASH);
  assert.equal(bc.getWaypoint(), null);
  bc.respawnNow();
  assert.equal(bc.active, true);
  assert.ok(bc.getWaypoint());
  bc.dispose();
  assert.equal(bc.group, null);

  // 3. Safehouse spotlight & turntable sanitization
  assert.equal(SAFEHOUSE_SPOTLIGHT_OPTIONS.length, 4);
  const cleanDecor = sanitizeSafehouseDecor({ spotlightId: 'vice-pink', turntableSpeed: 'slow' });
  assert.equal(cleanDecor.spotlightId, 'vice-pink');
  assert.equal(cleanDecor.turntableSpeed, 'slow');
  assert.ok(cleanDecor.ownedSpotlights.includes('vice-pink'));

  // 4. MapSystem snaps to Sunset Car Wash & Coral Keys Lighthouse
  const ms = Object.create(MapSystem.prototype);
  assert.equal(ms._findNearestPin(-46, -26)?.label, 'Sunset Foam Car Wash');
  assert.equal(ms._findNearestPin(-158, -56)?.label, 'Coral Keys Lighthouse');

  // 5. PhotoModeController gallery sort toggle
  const pm = new PhotoModeController({});
  assert.equal(pm.gallerySortMode, 'newest');
  assert.equal(pm.cycleGallerySort(), 'district');
  assert.equal(pm.cycleGallerySort(), 'stock');
  assert.equal(pm.cycleGallerySort(), 'newest');
});

test('Round 9 wave: AmbientTrafficLife buoys/lanterns, MapSystem quickPins & nearest tape GPS, and HUD convoy bar safety', async () => {
  const { AmbientTrafficLife } = await import('../src/world/AmbientTrafficLife.js');
  const { MapSystem } = await import('../src/ui/map/MapSystem.js');
  const { HUD } = await import('../src/ui/HUD.js');

  // 1. Harbor regatta buoys & boardwalk lanterns animate & dispose cleanly
  const scene = new THREE.Scene();
  const atl = new AmbientTrafficLife(scene);
  assert.equal(atl.buoys.length, 6);
  assert.equal(atl.lanterns.length, 8);
  const y0 = atl.buoys[0].holder.position.y;
  atl.update(0.2, { dayFactor: 0.15 });
  assert.notEqual(atl.buoys[0].holder.position.y, y0);
  atl.dispose();
  assert.equal(atl.buoys.length, 0);
  assert.equal(atl.lanterns.length, 0);

  // 2. MapSystem quickPins & gpsNearestTape preserve layerFilters contract
  let lastGps = null;
  const ms = Object.create(MapSystem.prototype);
  ms.layerFilters = { safehouses: true, empire: true, ramps: true, payphones: true, contraband: true, services: true };
  ms.quickPins = { tapes: true, convoy: true, landmarks: true };
  ms.isVisible = () => false;
  ms.setGpsRoute = (x, z, label) => { lastGps = { x, z, label }; };
  ms.app = {
    getFocusPosition: () => ({ x: 0, z: 0 }),
    cassetteHunt: {
      getRemainingPins: () => [
        { x: 100, z: 100, title: 'Far Tape' },
        { x: 12, z: -8, title: 'Close Tape' },
      ],
    },
    hud: { toast() {} },
  };
  assert.equal(ms.toggleQuickPin('tapes'), false);
  assert.equal(ms.toggleQuickPin('tapes'), true);
  assert.equal(ms.toggleQuickPin('invalid'), false);
  assert.equal(ms.gpsNearestTape()?.title, 'Close Tape');
  assert.equal(lastGps?.label, 'Close Tape');
  assert.deepEqual(Object.keys(ms.layerFilters), ['safehouses', 'empire', 'ramps', 'payphones', 'contraband', 'services']);

  // 3. HUD.updateConvoyBar is headless-safe
  const hud = Object.create(HUD.prototype);
  assert.doesNotThrow(() => hud.updateConvoyBar({ hpRatio: 0.6 }, 30));
});

test('FirebaseClient uses long polling in iframes, auto-detect top-level, and falls back cleanly', async () => {
  const { createFirestoreDb, ensureFirebase, testConnection } = await import('../src/persistence/FirebaseClient.js');

  const prevWindow = globalThis.window;
  const calls = [];
  const fakeFs = {
    initializeFirestore: (app, settings, dbId) => {
      calls.push({ kind: 'init', app, settings, dbId });
      return { initialized: true, settings, dbId };
    },
    getFirestore: (app, dbId) => {
      calls.push({ kind: 'get', app, dbId });
      return { fallback: true, dbId };
    },
  };

  try {
    // Headless Node check
    delete globalThis.window;
    const st = await ensureFirebase();
    assert.equal(st.available, false);
    assert.equal(await testConnection(fakeFs), false);

    // Top-level window uses auto-detect long polling
    const topObj = {};
    globalThis.window = { self: topObj, top: topObj };
    const topDb = createFirestoreDb(fakeFs, 'app-1', 'db-1');
    assert.deepEqual(topDb.settings, { experimentalAutoDetectLongPolling: true });
    assert.equal(topDb.dbId, 'db-1');

    // Iframe window forces long polling to prevent WebChannel stalls
    globalThis.window = { self: {}, top: topObj };
    const iframeDb = createFirestoreDb(fakeFs, 'app-2', 'db-2');
    assert.deepEqual(iframeDb.settings, { experimentalForceLongPolling: true });
    assert.equal(iframeDb.dbId, 'db-2');

    // Already-initialized fallback calls getFirestore with explicit dbId
    const throwingFs = {
      initializeFirestore: () => { throw new Error('already initialized'); },
      getFirestore: fakeFs.getFirestore,
    };
    const fbDb = createFirestoreDb(throwingFs, 'app-3', 'db-3');
    assert.equal(fbDb.fallback, true);
    assert.equal(fbDb.dbId, 'db-3');
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test('Round 10 wave: boat wakes/plane trails, nitro streaks, convoy ram bonus, cassette nearest, sweep bonus, Photo controls, and HUD heading', async () => {
  const { AmbientTrafficLife } = await import('../src/world/AmbientTrafficLife.js');
  const { TrailEffects } = await import('../src/engine/TrailEffects.js');
  const { BountyConvoySystem, CONVOY_REWARD_CASH } = await import('../src/gameplay/BountyConvoySystem.js');
  const { CassetteHuntSystem } = await import('../src/gameplay/CassetteHuntSystem.js');
  const { HotContractSystem, DAILY_SWEEP_BONUS } = await import('../src/gameplay/HotContractSystem.js');
  const { DestructibleProps } = await import('../src/gameplay/DestructibleProps.js');
  const { PhotoModeController } = await import('../src/app/PhotoModeController.js');
  const { HUD } = await import('../src/ui/HUD.js');

  // 1. AmbientTrafficLife boat wakes & plane vapor trails
  const scene = new THREE.Scene();
  const atl = new AmbientTrafficLife(scene);
  assert.ok(atl.boats[0].mesh.getObjectByName('boat_wake_l'));
  assert.ok(atl.boats[0].mesh.getObjectByName('boat_wake_r'));
  assert.ok(atl.planes[0].mesh.getObjectByName('wing_trail_l'));
  assert.ok(atl.planes[0].mesh.getObjectByName('wing_trail_r'));
  atl.update(0.16, { dayFactor: 0.2 });
  assert.ok(atl.buoys[0].capMat.opacity >= 0.35);
  atl.dispose();

  // 2. TrailEffects nitro exhaust streaks + tinted skids
  const fx = new TrailEffects(scene);
  assert.equal(fx.emitNitroFlame({ x: 0, y: 0, z: 0 }, 0), true);
  assert.equal(fx.emitDriftSkid({ x: 2, y: 0, z: 0 }, 0.3, 0xff4fa3), true);
  const counts = fx.getActiveCount();
  assert.equal(counts.nitro, 2);
  assert.equal(counts.skids, 2);
  for (let i = 0; i < 6; i += 1) fx.update(0.1);
  assert.equal(fx.getActiveCount().nitro, 0);
  fx.dispose();

  // 3. BountyConvoySystem high-speed ram bonus & status summary
  const bc = new BountyConvoySystem(scene);
  const summary = bc.getStatusSummary({ x: bc.x + 10, z: bc.z });
  assert.equal(summary.active, true);
  assert.equal(Math.round(summary.distance), 10);
  const takedown = bc.damage(200, 24);
  assert.equal(takedown.destroyed, true);
  assert.equal(takedown.ramBonus, 800);
  assert.equal(takedown.reward, CONVOY_REWARD_CASH + 800);
  bc.dispose();

  // 4. CassetteHuntSystem findNearest & locator beam
  const memTape = new Map();
  const ch = new CassetteHuntSystem(scene, {
    storage: { getItem: (k) => memTape.get(k) ?? null, setItem: (k, v) => memTape.set(k, v) },
    tapes: [
      { id: 't.far', title: 'Far', district: 'A', x: 100, y: 1, z: 0, reward: 250 },
      { id: 't.near', title: 'Near', district: 'B', x: 12, y: 1, z: 0, reward: 250 },
    ],
  });
  const nearest = ch.findNearest({ x: 0, z: 0 });
  assert.equal(nearest?.tape.id, 't.near');
  assert.equal(Math.round(nearest?.distance || 0), 12);
  ch.dispose();

  // 5. HotContractSystem daily sweep bonus
  const memHc = new Map();
  const hc = new HotContractSystem({
    dayStamp: '2026-12-26',
    storage: { getItem: (k) => memHc.get(k) ?? null, setItem: (k, v) => memHc.set(k, v) },
  });
  assert.equal(hc.canClaimSweepBonus(), false);
  for (const c of hc.contracts) {
    hc.recordEvent(c.eventKey, c.target);
    assert.equal(hc.claim(c.id).ok, true);
  }
  assert.equal(hc.canClaimSweepBonus(), true);
  const sweep = hc.claimSweepBonus();
  assert.equal(sweep.ok, true);
  assert.equal(sweep.cash, DAILY_SWEEP_BONUS.cash);
  assert.equal(hc.claimSweepBonus().ok, false);

  // 6. DestructibleProps combo state helper
  const dp = new DestructibleProps(scene, { spots: [{ id: 'p.1', kind: 'cone', x: 0, z: 0 }] });
  dp.update(0.05, { x: 0, z: 0 }, { speedMs: 12, inVehicle: true });
  const cState = dp.getComboState();
  assert.equal(cState.count, 1);
  assert.equal(cState.totalSmashed, 1);
  assert.ok(cState.timerRatio > 0);
  dp.dispose();

  // 7. PhotoModeController resetAdjustments & slideshow stepping/pause
  const pm = new PhotoModeController({});
  pm.filterId = 'synthwave85';
  pm.exposure = 1.35;
  pm.vignette = 0.5;
  pm.gridMode = 'thirds';
  assert.equal(pm.resetAdjustments(), true);
  assert.equal(pm.filterId, 'natural');
  assert.equal(pm.exposure, 1.0);
  assert.equal(pm.vignette, null);
  assert.equal(pm.gridMode, 'off');
  pm._slideshowPrints = [{ dataUrl: 'a', caption: 'A' }, { dataUrl: 'b', caption: 'B' }];
  pm._slideshowIndex = 0;
  assert.equal(pm.stepSlideshow(1), 1);
  assert.equal(pm.stepSlideshow(-1), 0);
  assert.equal(pm.toggleSlideshowPause(), true);
  assert.equal(pm.toggleSlideshowPause(), false);

  // 8. HUD cardinal heading helper
  const hud = Object.create(HUD.prototype);
  assert.equal(hud.formatHeadingCardinal(0), 'N');
  assert.equal(hud.formatHeadingCardinal(Math.PI / 2), 'E');
  assert.equal(hud.formatHeadingCardinal(Math.PI), 'S');
});

test('Round 11 wave: optimized district/banner imagery, soaring coastal seagulls, and Kodak halation shader', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { DISTRICT_ART_CARDS } = await import('../src/ui/map/MapSystem.js');
  const { AmbientTrafficLife } = await import('../src/world/AmbientTrafficLife.js');
  const { KodakGradeShader } = await import('../src/engine/PostProcessor.js');

  // 1. All 11 district art cards + Career banner exist and are optimized (< 350KB)
  assert.equal(DISTRICT_ART_CARDS.length, 11);
  const pathsToCheck = [
    ...DISTRICT_ART_CARDS.map((c) => c.img.replace('./', 'public/')),
    'public/assets/images/career_lounge_banner.jpg',
    'public/assets/images/garage_showroom_banner_1797420114851.jpg',
    'public/assets/images/loft_terminal_art_1797420114358.jpg',
    'public/assets/images/solara_hero_art_1797420111256.jpg',
  ];
  for (const rel of pathsToCheck) {
    const abs = path.resolve(rel);
    assert.equal(fs.existsSync(abs), true, `Missing image asset: ${rel}`);
    const stat = fs.statSync(abs);
    assert.ok(stat.size > 20_000 && stat.size < 350_000, `Unexpected size for ${rel}: ${stat.size}`);
  }

  // 2. AmbientTrafficLife soaring coastal seagulls animate & dispose cleanly
  const scene = new THREE.Scene();
  const atl = new AmbientTrafficLife(scene);
  assert.equal(atl.gulls.length, 5);
  const gx0 = atl.gulls[0].holder.position.x;
  atl.update(0.2, { dayFactor: 0.55 });
  assert.notEqual(atl.gulls[0].holder.position.x, gx0);
  atl.dispose();
  assert.equal(atl.gulls.length, 0);

  // 3. KodakGradeShader includes subtle 1985 film halation
  assert.ok(KodakGradeShader.fragmentShader.includes('halation'));
});

test('Round 12 wave: adaptive shadow throttling, weather budget scaling, and minimal Pause menu layout', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { AdaptiveQualityScaler } = await import('../src/engine/AdaptiveQualityScaler.js');
  const { Renderer } = await import('../src/engine/Renderer.js');
  const { WeatherSystem } = await import('../src/engine/WeatherSystem.js');

  // 1. AdaptiveQualityScaler exposes getBudget() and enables shadowThrottle=2 once scale <= 0.85
  const scaler = new AdaptiveQualityScaler({ windowSize: 12, cooldownSec: 0.05 });
  assert.deepEqual(scaler.getBudget(), {
    scale: 1.0,
    entityBudget: 1.0,
    shadowThrottle: 1,
    enabled: true,
  });
  let throttled = false;
  for (let i = 0; i < 200; i++) {
    const res = scaler.recordFrame(0.04);
    if (res.shadowThrottle === 2) {
      throttled = true;
      assert.ok(res.scale <= 0.85);
      break;
    }
  }
  assert.equal(throttled, true, 'Expected shadowThrottle to step to 2 under sustained slow frames');
  assert.equal(scaler.getBudget().shadowThrottle, 2);
  scaler.reset();
  assert.equal(scaler.getBudget().shadowThrottle, 1);
  assert.equal(scaler.getBudget().scale, 1.0);

  // 2. Renderer.setShadowThrottleFrames clamps 1..4 and toggles shadowMap.autoUpdate
  const fakeRenderer = Object.create(Renderer.prototype);
  fakeRenderer.renderer = { shadowMap: { autoUpdate: true, needsUpdate: false } };
  fakeRenderer.setShadowThrottleFrames(2);
  assert.equal(fakeRenderer.shadowThrottleFrames, 2);
  assert.equal(fakeRenderer.renderer.shadowMap.autoUpdate, false);
  assert.equal(fakeRenderer.renderer.shadowMap.needsUpdate, true);
  fakeRenderer.setShadowThrottleFrames(9);
  assert.equal(fakeRenderer.shadowThrottleFrames, 4);
  fakeRenderer.setShadowThrottleFrames(0);
  assert.equal(fakeRenderer.shadowThrottleFrames, 1);
  assert.equal(fakeRenderer.renderer.shadowMap.autoUpdate, true);

  // 3. WeatherSystem.setBudgetScale scales rain/ripple pools and clamps to [0.45, 1.0]
  let drawRangeCount = null;
  const fakeWeather = Object.create(WeatherSystem.prototype);
  fakeWeather.qualityTier = 'medium';
  fakeWeather.rainParticles = {
    geometry: {
      setDrawRange: (_start, count) => {
        drawRangeCount = count;
      },
    },
  };
  assert.equal(fakeWeather.setBudgetScale(0.5), 280);
  assert.equal(drawRangeCount, 560);
  assert.equal(fakeWeather.activeRippleCount, 16);
  assert.equal(fakeWeather.setBudgetScale(0.1), 252);
  assert.equal(fakeWeather.activeRippleCount, 14);
  assert.equal(fakeWeather.setBudgetScale(2.0), 560);
  assert.equal(fakeWeather.activeRippleCount, 32);

  // 4. Minimal Pause menu preserves pause-grid and every existing button ID
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('class="pause-grid"'));
  const requiredPauseIds = [
    'resume-button',
    'pause-phone-button',
    'pause-map-button',
    'pause-activities-button',
    'pause-career-button',
    'pause-photo-button',
    'pause-gallery-button',
    'pause-settings-button',
    'save-button',
    'pause-quickload-button',
    'pause-diag-button',
  ];
  for (const id of requiredPauseIds) {
    assert.ok(html.includes(`id="${id}"`), `Missing pause button id: ${id}`);
  }
});

test('Round 13 wave: tabbed minimal Photo dock, Palmetto Heights & Activities art, zero-GC DayNight, Venus belt sky, and water SSS', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { DISTRICT_ART_CARDS } = await import('../src/ui/map/MapSystem.js');
  const { PhotoModeController } = await import('../src/app/PhotoModeController.js');
  const { DayNightSystem } = await import('../src/engine/DayNightSystem.js');

  // 1. New images exist and are optimized (< 350KB)
  assert.ok(DISTRICT_ART_CARDS.some((c) => c.id === 'PALMETTO HEIGHTS'));
  for (const rel of ['public/assets/images/palmetto_heights_card.jpg', 'public/assets/images/activities_board_banner.jpg']) {
    const stat = fs.statSync(path.resolve(rel));
    assert.ok(stat.size > 20_000 && stat.size < 350_000, `Unexpected size for ${rel}: ${stat.size}`);
  }

  // 2. PhotoModeController.setDockTab switches tabs cleanly and preserves all Photo Mode IDs in index.html
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('activities_board_banner.jpg'));
  for (const tab of ['look', 'scene', 'frame']) {
    assert.ok(html.includes(`data-photo-tab="${tab}"`), `Missing photo tab button: ${tab}`);
    assert.ok(html.includes(`data-photo-panel="${tab}"`), `Missing photo panel: ${tab}`);
  }
  const pm = new PhotoModeController({});
  assert.equal(pm.dockTab, 'look');
  assert.equal(pm.setDockTab('scene'), 'scene');
  assert.equal(pm.setDockTab('frame'), 'frame');
  assert.equal(pm.setDockTab('invalid'), 'look');

  // 3. No backdrop-filter blur on .photo-dock-body over active WebGL canvas
  const css = fs.readFileSync(path.resolve('src/style.css'), 'utf8');
  assert.ok(!/\.photo-dock-body\{[^}]*backdrop-filter/.test(css));
  assert.ok(css.includes('.photo-dock-tabs'));
  assert.ok(css.includes('.activities-banner'));

  // 4. DayNightSystem overcast blending has zero .clone() allocations in update()
  const dayNightSrc = fs.readFileSync(path.resolve('src/engine/DayNightSystem.js'), 'utf8');
  assert.ok(!dayNightSrc.includes('stormHorizon.clone()'));
  const dns = new DayNightSystem();
  dns.update({ gameSeconds: 18.5 * 3600, totalTime: 10, overcast: 0.8 });
  assert.ok(Number.isFinite(dns.fogDensity) && dns.fogDensity > 0);

  // 5. SkyDome anti-solar Venus belt and coastal water subsurface scatter shaders present
  const procSrc = fs.readFileSync(path.resolve('src/engine/ProceduralTextures.js'), 'utf8');
  const worldSrc = fs.readFileSync(path.resolve('src/world/WorldBuilder.js'), 'utf8');
  assert.ok(procSrc.includes('venusBelt'));
  assert.ok(worldSrc.includes('float sss = pow'));
});

test('Round 14 wave: tabbed Settings, collapsible Map legend, Breakwater Docks card, shared buoy/lantern geos, and lighthouse gallery', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { DISTRICT_ART_CARDS, MapSystem } = await import('../src/ui/map/MapSystem.js');
  const { SettingsSystem } = await import('../src/ui/settings/SettingsSystem.js');
  const { AmbientTrafficLife } = await import('../src/world/AmbientTrafficLife.js');

  // 1. Breakwater Docks card exists and is optimized (< 350KB)
  assert.ok(DISTRICT_ART_CARDS.some((c) => c.id === 'BREAKWATER WORKS'));
  const bwStat = fs.statSync(path.resolve('public/assets/images/breakwater_docks_card.jpg'));
  assert.ok(bwStat.size > 20_000 && bwStat.size < 350_000, `Unexpected size for breakwater_docks_card.jpg: ${bwStat.size}`);

  // 2. Collapsible Map legend & tabbed Settings DOM contracts in index.html
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('id="map-legend-toggle"'));
  assert.ok(html.includes('id="map-legend" class="map-legend hidden"'));
  for (const tab of ['graphics', 'audio', 'controls', 'save']) {
    assert.ok(html.includes(`data-settings-tab-btn="${tab}"`), `Missing settings tab btn: ${tab}`);
    assert.ok(html.includes(`data-settings-tab="${tab}"`), `Missing settings tab group: ${tab}`);
  }

  // 3. Headless MapSystem.toggleLegend & SettingsSystem.setActiveTab behavior
  const fakeMap = Object.create(MapSystem.prototype);
  fakeMap.legendOpen = false;
  assert.equal(fakeMap.toggleLegend(), true);
  assert.equal(fakeMap.toggleLegend(false), false);

  const fakeSettings = Object.create(SettingsSystem.prototype);
  fakeSettings.panel = null;
  assert.equal(fakeSettings.setActiveTab('audio'), 'audio');
  assert.equal(fakeSettings.setActiveTab('controls'), 'controls');
  assert.equal(fakeSettings.setActiveTab('save'), 'save');
  assert.equal(fakeSettings.setActiveTab('unknown'), 'graphics');

  // 4. AmbientTrafficLife shares buoy/lantern geometries & adds lighthouse gallery + glass collar
  const scene = new THREE.Scene();
  const atl = new AmbientTrafficLife(scene);
  assert.equal(atl.buoys.length, 6);
  assert.equal(atl.lanterns.length, 8);
  assert.equal(atl.buoys[0].holder.children[0].geometry, atl.buoys[1].holder.children[0].geometry);
  assert.equal(atl.lanterns[0].holder.children[0].geometry, atl.lanterns[1].holder.children[0].geometry);
  assert.equal(atl.lighthouse.group.children.length, 6);
  atl.dispose();
  assert.equal(atl.buoys.length, 0);
  assert.equal(atl.lanterns.length, 0);
});

test('Round 15 wave: pulsing neon district signs and interactive headlight-reactive puddles', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { DISTRICT_SIGN_SPECS, PUDDLE_SPOTS, NightNeonPuddles } = await import('../src/world/NightNeonPuddles.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');

  // 1. Spec counts
  assert.equal(DISTRICT_SIGN_SPECS.length, 6);
  assert.equal(PUDDLE_SPOTS.length, 18);

  // 2. Build creates 6 sign groups and 1 InstancedMesh with instanced attributes
  const scene = new THREE.Scene();
  const nnp = new NightNeonPuddles(scene).build();
  assert.equal(nnp.signGroups.length, 6);
  assert.ok(nnp.puddleMesh instanceof THREE.InstancedMesh);
  assert.equal(nnp.puddleMesh.name, 'interactive_puddles');
  assert.equal(nnp.puddleMesh.count, 18);
  assert.ok(nnp.puddleMesh.geometry.getAttribute('aNeonColor'));
  assert.ok(nnp.puddleMesh.geometry.getAttribute('aPhase'));

  // 3. Night update drives headlight uniforms, damp coastal sheen, and stronger sign emissive vs midday
  nnp.update({
    timeSec: 1.5,
    dayFactor: 0.95,
    wetness: 0,
    headlightIntensity: 0,
  });
  const dayEmissive = nnp.signAnimEntries[0].faceMat.emissiveIntensity;

  nnp.update({
    timeSec: 1.5,
    dayFactor: 0.1,
    wetness: 0,
    headlightPosX: -88,
    headlightPosY: 0.9,
    headlightPosZ: -6,
    headlightDirX: 0,
    headlightDirZ: -1,
    headlightIntensity: 1.0,
    carPosX: -88,
    carPosZ: -8,
  });
  const nightState = nnp.getState();
  const nightEmissive = nnp.signAnimEntries[0].faceMat.emissiveIntensity;
  assert.equal(nightState.headlightActive, true);
  assert.ok(nightState.wetFactor >= 0.5, `Expected night wetFactor >= 0.5, got ${nightState.wetFactor}`);
  assert.equal(nnp.puddleMesh.visible, true);
  assert.equal(nnp.puddleUniforms.uHeadlightPos.value.x, -88);
  assert.equal(nnp.puddleUniforms.uHeadlightPos.value.z, -6);
  assert.equal(nnp.puddleUniforms.uHeadlightDir.value.z, -1);
  assert.equal(nnp.puddleUniforms.uHeadlightIntensity.value, 1.0);
  assert.ok(nightEmissive > dayEmissive, `Expected night emissive (${nightEmissive}) > day emissive (${dayEmissive})`);

  // 4. Rain wetness drives wetFactor to 1.0
  nnp.update({ timeSec: 2.0, dayFactor: 0.5, wetness: 1.0, headlightIntensity: 0 });
  assert.equal(nnp.getState().wetFactor, 1.0);

  // 5. Quality tier toggles puddles cleanly
  nnp.setQuality('low');
  assert.equal(nnp.puddleMesh.visible, false);
  nnp.setQuality('medium');
  nnp.update({ timeSec: 2.2, dayFactor: 0.1, wetness: 0.4, headlightIntensity: 0.8 });
  assert.equal(nnp.puddleMesh.visible, true);

  // 6. Dispose cleans up groups, mesh, and state counts
  nnp.dispose();
  assert.equal(nnp.signGroups.length, 0);
  assert.equal(nnp.puddleMesh, null);
  assert.equal(nnp.getState().signCount, 0);
  assert.equal(nnp.getState().puddleCount, 0);

  // 7. WorldBuilder and GameApp integration hooks present
  assert.equal(typeof WorldBuilder.prototype.getNightNeonPuddles, 'function');
  const gameAppSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  assert.ok(gameAppSrc.includes('getNightNeonPuddles'));
});

test('Round 16 wave: Marina Ferris wheel, sky blimp, rooftop billboards, beach props, radar/runway strobes, shooting stars, and Pier Wheel pin', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { BILLBOARD_SPECS, UMBRELLA_SPOTS, TIKI_SPOTS, CityLandmarksExtras } = await import('../src/world/CityLandmarksExtras.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  const { DISCOVERABLE_LOCATIONS } = await import('../src/ui/map/MapSystem.js');

  assert.equal(BILLBOARD_SPECS.length, 3);
  assert.equal(UMBRELLA_SPOTS.length, 6);
  assert.equal(TIKI_SPOTS.length, 6);
  assert.ok(DISCOVERABLE_LOCATIONS.some((l) => l.id === 'landmark.pier-wheel' && l.reward === 175 && l.district === 'MARINA CRESCENT'));

  const scene = new THREE.Scene();
  const extras = new CityLandmarksExtras(scene).build();
  assert.ok(extras.ferrisWheel);
  assert.equal(extras.ferrisWheel.gondolas.length, 10);
  assert.ok(extras.blimp);
  assert.equal(extras.billboards.length, 3);
  assert.ok(extras.lifeguardTower);
  assert.equal(extras.umbrellas.length, 6);
  assert.equal(extras.tikiTorches.length, 6);
  assert.ok(extras.radarTower);
  assert.equal(extras.runwayLights.length, 8);
  assert.equal(extras.shootingStars.length, 2);

  // Night update rotates wheel, counter-rotates gondolas to stay upright, moves blimp, and boosts billboard glow
  extras.update({ timeSec: 0.5, dt: 0.05, dayFactor: 0.95 });
  const dayBb = extras.billboards[0].faceMat.emissiveIntensity;
  const x0 = extras.getState().blimpX;

  extras.update({ timeSec: 4.5, dt: 0.05, dayFactor: 0.1 });
  const nightState = extras.getState();
  const nightBb = extras.billboards[0].faceMat.emissiveIntensity;
  assert.ok(nightState.wheelAngle > 0);
  assert.equal(extras.ferrisWheel.gondolas[0].rotation.z, -extras.ferrisWheel.spinner.rotation.z);
  assert.notEqual(nightState.blimpX, x0);
  assert.ok(nightBb > dayBb, `Expected night billboard glow (${nightBb}) > day (${dayBb})`);

  // Shooting stars trigger and advance cleanly; low quality hides active streaks
  assert.equal(extras.triggerShootingStar(0), true);
  extras.update({ timeSec: 4.6, dt: 0.1, dayFactor: 0.1 });
  assert.equal(extras.getState().activeStars, 1);
  extras.setQuality('low');
  assert.equal(extras.shootingStars[0].mesh.visible, false);

  // Dispose clears all references and counts
  extras.dispose();
  assert.equal(extras.ferrisWheel, null);
  assert.equal(extras.blimp, null);
  assert.equal(extras.billboards.length, 0);
  assert.equal(extras.umbrellas.length, 0);
  assert.equal(extras.tikiTorches.length, 0);
  assert.equal(extras.runwayLights.length, 0);
  assert.equal(extras.getState().gondolaCount, 0);

  // WorldBuilder and GameApp wiring present
  assert.equal(typeof WorldBuilder.prototype.getCityLandmarksExtras, 'function');
  const gameAppSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  assert.ok(gameAppSrc.includes('getCityLandmarksExtras'));
});

test('Round 17 wave: puddle underglow and storm lightning reflections, wash rollers, boost chase, pier festoons, and surf foam', async () => {
  const { NightNeonPuddles } = await import('../src/world/NightNeonPuddles.js');
  const { WorldInteractables, CAR_WASH_BAYS } = await import('../src/gameplay/WorldInteractables.js');
  const { CityLandmarksExtras } = await import('../src/world/CityLandmarksExtras.js');

  // 1. Puddles reflect live vehicle underglow color and storm lightning flash
  const pScene = new THREE.Scene();
  const nnp = new NightNeonPuddles(pScene).build();
  nnp.update({
    timeSec: 1.0,
    dayFactor: 0.1,
    wetness: 0.9,
    carPosX: -90,
    carPosZ: -12,
    underglowColor: new THREE.Color(0x00f0ff),
    underglowIntensity: 0.72,
    lightningFlash: 0.85,
  });
  assert.equal(nnp.getState().underglowActive, true);
  assert.equal(nnp.getState().lightningActive, true);
  assert.equal(nnp.puddleUniforms.uUnderglowIntensity.value, 0.72);
  assert.equal(nnp.puddleUniforms.uLightningFlash.value, 0.85);
  assert.ok(nnp.puddleUniforms.uUnderglowColor.value.b > 0.8);
  nnp.dispose();

  // 2. WorldInteractables boost pad chevron chase & spinning Car Wash rollers
  const wScene = new THREE.Scene();
  const wi = new WorldInteractables(wScene);
  assert.equal(wi.padVisuals[0].chevronMats.length, 3);
  assert.equal(wi.washVisuals[0].rollers.length, 3);
  const r0Before = wi.washVisuals[0].rollers[0].rotation.y;
  wi.update(0.1, { x: CAR_WASH_BAYS[0].x, z: CAR_WASH_BAYS[0].z }, { inVehicle: true });
  assert.ok(wi.washVisuals[0].rollers[0].rotation.y > r0Before);
  wi.dispose();

  // 3. CityLandmarksExtras Marina Pier festoon garlands & coastal surf foam ribbons
  const eScene = new THREE.Scene();
  const extras = new CityLandmarksExtras(eScene).build();
  assert.equal(extras.festoons.length, 2);
  assert.equal(extras.surfRibbons.length, 3);
  const surfX0 = extras.surfRibbons[0].mesh.position.x;
  extras.update({ timeSec: 1.35, dt: 0.05, dayFactor: 0.15 });
  assert.notEqual(extras.surfRibbons[0].mesh.position.x, surfX0);
  extras.dispose();
  assert.equal(extras.festoons.length, 0);
  assert.equal(extras.surfRibbons.length, 0);
  assert.equal(extras.getState().festoonCount, 0);
  assert.equal(extras.getState().surfRibbonCount, 0);
});

test('Left/right controls match right-handed camera direction on foot and in vehicles', async () => {
  const { CharacterController, VehicleController, makeVehicleMesh } = await import('../src/actors/CharacterController.js');
  const { BoatController } = await import('../src/actors/BoatController.js');

  const wb = {
    collidesWithBuildings: () => false,
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
  };

  // On-foot facing +Z (cameraYaw = 0): pressing D (right) moves toward -X (screen right)
  const pMesh = new THREE.Group();
  const cc = new CharacterController(pMesh, wb, null, null);
  const rightInput = {
    moveAxes: (out) => { out.forward = 0; out.right = 1; return out; },
    walkHeld: () => false,
    sprintHeld: () => false,
    brakeHeld: () => false,
  };
  for (let i = 0; i < 15; i += 1) cc.update(1 / 60, rightInput, 0);
  assert.ok(pMesh.position.x < -0.1, `Expected D strafe toward -X (screen right), got x=${pMesh.position.x}`);

  // On-foot pressing A (left) moves toward +X (screen left)
  const pMeshL = new THREE.Group();
  const ccL = new CharacterController(pMeshL, wb, null, null);
  const leftInput = {
    moveAxes: (out) => { out.forward = 0; out.right = -1; return out; },
    walkHeld: () => false,
    sprintHeld: () => false,
    brakeHeld: () => false,
  };
  for (let i = 0; i < 15; i += 1) ccL.update(1 / 60, leftInput, 0);
  assert.ok(pMeshL.position.x > 0.1, `Expected A strafe toward +X (screen left), got x=${pMeshL.position.x}`);

  // Car steering right (steerInput = +1) decreases yaw (matches BoatController)
  const carMesh = makeVehicleMesh('vice_coupe', 0xff4fa3, false);
  carMesh.userData.playerInCar = true;
  const vc = new VehicleController(carMesh, wb, null, null);
  vc.setEngine(true);
  const steerRight = {
    isPressed: () => false,
    sprintHeld: () => false,
    throttleHeld: () => true,
    reverseHeld: () => false,
    brakeHeld: () => false,
    steerInput: () => 1,
  };
  for (let i = 0; i < 25; i += 1) vc.update(1 / 60, steerRight, 0);
  assert.ok(vc.state.yaw < -0.05, `Expected car steering right to decrease yaw, got yaw=${vc.state.yaw}`);

  const boatMesh = new THREE.Group();
  boatMesh.position.set(-160, 0, 0);
  const boat = new BoatController(boatMesh, wb);
  boat.state.active = true;
  for (let i = 0; i < 25; i += 1) boat.update(1 / 60, steerRight, 0);
  assert.ok(boat.state.yaw < -0.05, `Expected boat steering right to decrease yaw, got yaw=${boat.state.yaw}`);
});

test('Round 18 wave: StreetDetailKit bollards, shelters, rooftops, sailboats, spans, motes, and optimized Mirage Pier / Car Wash art', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { StreetDetailKit, BOLLARD_SPOTS, BUS_SHELTER_SPOTS, ROOFTOP_DETAIL_SPOTS, SAILBOAT_SPOTS, CABLE_SPAN_SPOTS } = await import('../src/world/StreetDetailKit.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  const { DISTRICT_ART_CARDS } = await import('../src/ui/map/MapSystem.js');

  assert.equal(BOLLARD_SPOTS.length, 16);
  assert.equal(BUS_SHELTER_SPOTS.length, 4);
  assert.equal(ROOFTOP_DETAIL_SPOTS.length, 8);
  assert.equal(SAILBOAT_SPOTS.length, 3);
  assert.equal(CABLE_SPAN_SPOTS.length, 4);
  assert.ok(DISTRICT_ART_CARDS.some((c) => c.id === 'MIRAGE PIER'));

  // Verify both new image assets are present and optimized (< 350 KB)
  for (const fname of ['mirage_pier_wheel_card.jpg', 'sunset_car_wash_banner.jpg']) {
    const stat = fs.statSync(path.resolve('public/assets/images', fname));
    assert.ok(stat.size > 20_000 && stat.size < 350_000, `Unexpected size for ${fname}: ${stat.size}`);
  }
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('sunset_car_wash_banner.jpg'));
  assert.ok(html.includes('activities-banner-row'));

  // StreetDetailKit builds instanced bollards/motes, shelters, rooftop units, sailboats & spans
  const scene = new THREE.Scene();
  const sdk = new StreetDetailKit(scene).build();
  assert.equal(sdk.bollardMesh.count, 16);
  assert.equal(sdk.moteMesh.count, 48);
  assert.equal(sdk.busShelters.length, 4);
  assert.equal(sdk.rooftopUnits.length, 8);
  assert.equal(sdk.sailboats.length, 3);
  assert.equal(sdk.cableSpans.length, 4);

  const boatY0 = sdk.sailboats[0].group.position.y;
  sdk.update({ timeSec: 1.2, dayFactor: 0.15 });
  assert.notEqual(sdk.sailboats[0].group.position.y, boatY0);
  sdk.setQuality('low');
  assert.equal(sdk.moteMesh.visible, false);
  sdk.setQuality('medium');
  sdk.update({ timeSec: 1.4, dayFactor: 0.4 });
  assert.equal(sdk.moteMesh.visible, true);

  sdk.dispose();
  assert.equal(sdk.bollardMesh, null);
  assert.equal(sdk.moteMesh, null);
  assert.equal(sdk.busShelters.length, 0);
  assert.equal(sdk.rooftopUnits.length, 0);
  assert.equal(sdk.sailboats.length, 0);
  assert.equal(sdk.cableSpans.length, 0);

  // WorldBuilder and GameApp integration hooks present
  assert.equal(typeof WorldBuilder.prototype.getStreetDetailKit, 'function');
  const gameAppSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  assert.ok(gameAppSrc.includes('getStreetDetailKit'));
});

test('Round 19 wave: HarborAndAvenueDetails, new artwork banners, minimal Zen HUD, time cycle presets, and live heading compass', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    HarborAndAvenueDetails,
    PLANTER_SPOTS,
    CLEAT_SPOTS,
    CROSSWALK_SPOTS,
    CHANNEL_BUOY_SPOTS,
  } = await import('../src/world/HarborAndAvenueDetails.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  const { GameApp } = await import('../src/app/GameApp.ts');
  const { DISTRICT_ART_CARDS, DISCOVERABLE_LOCATIONS } = await import('../src/ui/map/MapSystem.js');

  // 1. Spec counts
  assert.equal(PLANTER_SPOTS.length, 16);
  assert.equal(CLEAT_SPOTS.length, 12);
  assert.equal(CROSSWALK_SPOTS.length, 12);
  assert.equal(CHANNEL_BUOY_SPOTS.length, 6);

  // 2. HarborAndAvenueDetails builds, animates, toggles quality, and disposes cleanly
  const scene = new THREE.Scene();
  const had = new HarborAndAvenueDetails(scene).build();
  assert.ok(had.fountain);
  assert.equal(had.fountainDroplets.count, 18);
  assert.ok(had.pierArch);
  assert.ok(had.helipadBarge);
  assert.equal(had.helipadBeacons.count, 8);
  assert.equal(had.cleatMesh.count, 12);
  assert.equal(had.planterMesh.count, 16);
  assert.equal(had.planterCrownMesh.count, 16);
  assert.equal(had.crosswalkMesh.count, 12);
  assert.equal(had.buoys.length, 6);

  const buoyY0 = had.buoys[0].group.position.y;
  had.update({ timeSec: 1.1, dayFactor: 0.2, reducedMotion: false });
  assert.notEqual(had.buoys[0].group.position.y, buoyY0);

  had.setQuality('low');
  assert.equal(had.fountainDroplets.visible, false);
  had.setQuality('medium');
  had.update({ timeSec: 1.3, dayFactor: 0.35, reducedMotion: false });
  assert.equal(had.fountainDroplets.visible, true);

  had.dispose();
  assert.equal(had.fountain, null);
  assert.equal(had.fountainDroplets, null);
  assert.equal(had.pierArch, null);
  assert.equal(had.helipadBarge, null);
  assert.equal(had.helipadBeacons, null);
  assert.equal(had.cleatMesh, null);
  assert.equal(had.planterMesh, null);
  assert.equal(had.planterCrownMesh, null);
  assert.equal(had.crosswalkMesh, null);
  assert.equal(had.buoys.length, 0);
  const disposedState = had.getState();
  for (const val of Object.values(disposedState)) assert.equal(val, 0);

  // 3. MapSystem art card & discoverable landmarks
  assert.ok(DISTRICT_ART_CARDS.some((c) => c.id === 'PLAZA FOUNTAIN'));
  const pierArchLoc = DISCOVERABLE_LOCATIONS.find((l) => l.id === 'landmark.pier-arch');
  const fountainLoc = DISCOVERABLE_LOCATIONS.find((l) => l.id === 'landmark.plaza-fountain');
  assert.ok(pierArchLoc && pierArchLoc.reward === 125);
  assert.ok(fountainLoc && fountainLoc.reward === 150);

  // 4. New optimized artwork images (< 350 KB)
  for (const fname of [
    'ocean_mirage_loft_card.jpg',
    'solara_night_cruise_banner.jpg',
    'mirage_fountain_plaza_card.jpg',
  ]) {
    const stat = fs.statSync(path.resolve('public/assets/images', fname));
    assert.ok(stat.size > 20_000 && stat.size < 350_000, `Unexpected size for ${fname}: ${stat.size}`);
  }

  // 5. HTML & CSS contracts for banners, compass, pause actions, and minimal Zen HUD
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  for (const needle of [
    'ocean_mirage_loft_card.jpg',
    'solara_night_cruise_banner.jpg',
    'hud-heading-cardinal',
    'pause-time-button',
    'pause-zen-button',
  ]) {
    assert.ok(html.includes(needle), `Missing index.html contract: ${needle}`);
  }
  const css = fs.readFileSync(path.resolve('src/style.css'), 'utf8');
  assert.ok(css.includes('data-hud-minimal="true"'));
  assert.ok(css.includes('.brief-banner'));

  // 6. Headless GameApp time preset cycling & minimal Zen HUD toggle
  const toasts = [];
  const fakeApp = Object.create(GameApp.prototype);
  fakeApp.gameSeconds = 6.5 * 3600;
  fakeApp.ui = { clock: { textContent: '' } };
  fakeApp.hud = { toast: (msg) => toasts.push(msg) };
  fakeApp.updateWorldLighting = () => {};
  const nextPreset = fakeApp.cycleTimeOfDayPreset();
  assert.equal(nextPreset.label, 'NOON');
  assert.equal(fakeApp.ui.clock.textContent, '12:30');
  assert.ok(toasts.some((t) => t.includes('NOON')));

  fakeApp.gameSeconds = 23.25 * 3600;
  assert.equal(fakeApp.cycleTimeOfDayPreset().label, 'DAWN');

  fakeApp.minimalHud = false;
  assert.equal(fakeApp.toggleMinimalHud(), true);
  assert.equal(fakeApp.toggleMinimalHud(false), false);

  // 7. WorldBuilder and GameApp integration hooks present
  assert.equal(typeof WorldBuilder.prototype.getHarborAndAvenueDetails, 'function');
  const gameAppSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  assert.ok(gameAppSrc.includes('getHarborAndAvenueDetails'));
});

test('Round 20 wave: BoardwalkAndSkylineDetails, new artwork banners, interactive HUD controls, and cached 3D waypoints', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    BoardwalkAndSkylineDetails,
    BENCH_SPOTS,
    GANTRY_SPOTS,
  } = await import('../src/world/BoardwalkAndSkylineDetails.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  const { DISTRICT_ART_CARDS, DISCOVERABLE_LOCATIONS } = await import('../src/ui/map/MapSystem.js');

  // 1. Spec counts
  assert.equal(BENCH_SPOTS.length, 16);
  assert.equal(GANTRY_SPOTS.length, 4);

  // 2. BoardwalkAndSkylineDetails builds, animates, switches quality, and disposes cleanly
  const scene = new THREE.Scene();
  const basd = new BoardwalkAndSkylineDetails(scene).build();
  assert.ok(basd.cafe);
  assert.ok(basd.crane);
  assert.equal(basd.dolphins.length, 3);
  assert.equal(basd.benchWoodMesh.count, 16);
  assert.equal(basd.benchFrameMesh.count, 16);
  assert.equal(basd.benchBackMesh.count, 16);
  assert.equal(basd.gantries.length, 4);
  assert.ok(basd.clockTower);

  const d0x = basd.dolphins[0].group.position.x;
  const trolley0 = basd.crane.trolley.position.x;
  basd.update({ timeSec: 1.4, dayFactor: 0.2, reducedMotion: false });
  assert.notEqual(basd.dolphins[0].group.position.x, d0x);
  assert.notEqual(basd.crane.trolley.position.x, trolley0);

  basd.setQuality('low');
  assert.equal(basd.dolphins[0].group.visible, false);
  basd.setQuality('medium');
  basd.update({ timeSec: 1.6, dayFactor: 0.3, reducedMotion: false });
  assert.equal(basd.dolphins[0].group.visible, true);

  basd.dispose();
  assert.equal(basd.cafe, null);
  assert.equal(basd.crane, null);
  assert.equal(basd.dolphins.length, 0);
  assert.equal(basd.benchWoodMesh, null);
  assert.equal(basd.benchFrameMesh, null);
  assert.equal(basd.benchBackMesh, null);
  assert.equal(basd.gantries.length, 0);
  assert.equal(basd.clockTower, null);
  for (const val of Object.values(basd.getState())) assert.equal(val, 0);

  // 3. MapSystem art card & discoverable landmarks
  assert.ok(DISTRICT_ART_CARDS.some((c) => c.id === 'BOARDWALK CAFE'));
  const cafeLoc = DISCOVERABLE_LOCATIONS.find((l) => l.id === 'landmark.boardwalk-cafe');
  const craneLoc = DISCOVERABLE_LOCATIONS.find((l) => l.id === 'landmark.harbor-crane');
  assert.ok(cafeLoc && cafeLoc.reward === 125);
  assert.ok(craneLoc && craneLoc.reward === 150);

  // 4. All 3 new Round 20 artwork images exist and are optimized (< 350 KB)
  for (const fname of [
    'boardwalk_cafe_card.jpg',
    'sunset_bay_dolphins_banner.jpg',
    'auto_works_detail_card.jpg',
  ]) {
    const stat = fs.statSync(path.resolve('public/assets/images', fname));
    assert.ok(stat.size > 20_000 && stat.size < 350_000, `Unexpected size for ${fname}: ${stat.size}`);
  }

  // 5. HTML/CSS/HUD/GameApp contracts
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('auto_works_detail_card.jpg'));
  assert.ok(html.includes('sunset_bay_dolphins_banner.jpg'));
  assert.ok(html.includes('id="radio-badge" class="radio-badge hud-link hidden" role="button" tabindex="0"'));

  const hudSrc = fs.readFileSync(path.resolve('src/ui/HUD.js'), 'utf8');
  assert.ok(hudSrc.includes('this._wpLayerEl'));
  assert.ok(hudSrc.includes('node._wpDm'));

  assert.equal(typeof WorldBuilder.prototype.getBoardwalkAndSkylineDetails, 'function');
  const gameAppSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  assert.ok(gameAppSrc.includes('getBoardwalkAndSkylineDetails'));
  assert.ok(gameAppSrc.includes('bindButtonKey(ui.radioBadge'));
});

test('Round 21 wave: new vehicles, boss mission, pier arcade interior, dice-85 betting, rival crew, tactical police, CoastalLifeAndPolish, cockpit view, and artwork', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { vehicleCatalog } = await import('../src/data/vehicles/vehicle-catalog.js');
  const { getMissionIds, getMission } = await import('../src/data/missions/index.js');
  const { INTERIOR_ENTRANCES } = await import('../src/world/DistrictRegistry.js');
  const { STREET_EVENT_DEFS } = await import('../src/gameplay/StreetEventSystem.js');
  const { WantedSystem } = await import('../src/gameplay/WantedSystem.js');
  const { CoastalLifeAndPolish, REFLECTOR_SPOTS, COAST_ROCK_SPOTS, SKY_LANTERN_SPOTS } = await import('../src/world/CoastalLifeAndPolish.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  const { DISTRICT_ART_CARDS, DISCOVERABLE_LOCATIONS } = await import('../src/ui/map/MapSystem.js');
  const { GameApp } = await import('../src/app/GameApp.ts');

  // 1. Three new vehicles across land, sea, and air
  assert.equal(vehicleCatalog['vehicle.interceptor']?.class, 'pursuit');
  assert.equal(vehicleCatalog['vehicle.hydrofoil']?.class, 'boat');
  assert.equal(vehicleCatalog['vehicle.seaplane']?.class, 'aircraft');

  // 2. Syndicate Showdown finale boss mission
  assert.ok(getMissionIds().includes('mission.syndicate-showdown'));
  const showdown = await getMission('mission.syndicate-showdown');
  assert.ok(showdown);
  assert.equal(showdown.rewards.cash, 18500);
  const bossObj = showdown.objectives.find((o) => o.targetId === 'target.viktor-reyes');
  assert.ok(bossObj && bossObj.targetHp === 420);

  // 3. Mirage Pier Arcade enterable interior entrance
  const pierEnt = INTERIOR_ENTRANCES.find((e) => e.id === 'interior.pier-arcade');
  assert.ok(pierEnt);
  assert.deepEqual(pierEnt.pos, [-112, 0, -28]);

  // 4. Mirage Dice 85 betting mini-game & save/load round-trip
  assert.ok(MINIGAME_DEFS['dice-85']);
  const mg = new MiniGameSystem(null);
  assert.equal(mg.start('dice-85'), true);
  const seq = [0.5, 0.34]; // 4 + 3 = 7
  let si = 0;
  const rollWin = mg.rollDice85('seven', 50, () => seq[si++ % seq.length]);
  assert.equal(rollWin.sum, 7);
  assert.equal(rollWin.won, true);
  assert.equal(rollWin.payout, 250);
  assert.equal(rollWin.net, 200);
  assert.equal(mg.records.diceProfit, 200);
  const rollLose = mg.rollDice85('under', 40, () => 0.9); // 6 + 6 = 12
  assert.equal(rollLose.won, false);
  assert.equal(rollLose.net, -40);
  const saved = mg.toSaveData();
  assert.equal(saved.miniGameRecords.diceProfit, 160);
  const mg2 = new MiniGameSystem(null);
  mg2.fromSaveData(saved);
  assert.equal(mg2.records.diceProfit, 160);
  mg.stop(false);

  // 5. Rival street crew ambush event
  assert.ok(STREET_EVENT_DEFS.some((ev) => ev.id === 'event.rival-crew-ambush'));

  // 6. Smarter tactical police escalation
  const ws = new WantedSystem();
  const r2 = ws.getTacticalResponse(2);
  assert.equal(r2.tactic, 'box-in');
  assert.equal(r2.airSupport, false);
  const r5 = ws.getTacticalResponse(5);
  assert.equal(r5.tactic, 'swat-air-support');
  assert.equal(r5.spikeStrips, true);
  assert.equal(r5.airSupport, true);

  // 7. CoastalLifeAndPolish builds, animates, switches quality, and disposes cleanly
  assert.equal(REFLECTOR_SPOTS.length, 24);
  assert.equal(COAST_ROCK_SPOTS.length, 10);
  assert.equal(SKY_LANTERN_SPOTS.length, 4);
  const scene = new THREE.Scene();
  const clap = new CoastalLifeAndPolish(scene).build();
  assert.ok(clap.arcade);
  assert.equal(clap.reflectorMesh.count, 24);
  assert.equal(clap.rockMesh.count, 10);
  assert.ok(clap.gunboat);
  assert.equal(clap.lanterns.length, 4);

  const gx0 = clap.gunboat.group.position.x;
  clap.update({ timeSec: 1.8, dayFactor: 0.15, reducedMotion: false });
  assert.notEqual(clap.gunboat.group.position.x, gx0);

  clap.setQuality('low');
  assert.equal(clap.lanterns[0].mesh.visible, false);
  clap.setQuality('medium');
  clap.update({ timeSec: 2.0, dayFactor: 0.25, reducedMotion: false });
  assert.equal(clap.lanterns[0].mesh.visible, true);

  clap.dispose();
  assert.equal(clap.arcade, null);
  assert.equal(clap.reflectorMesh, null);
  assert.equal(clap.rockMesh, null);
  assert.equal(clap.gunboat, null);
  assert.equal(clap.lanterns.length, 0);
  for (const val of Object.values(clap.getState())) assert.equal(val, 0);

  // 8. MapSystem art card & discoverable landmarks
  assert.ok(DISTRICT_ART_CARDS.some((c) => c.id === 'MIRAGE ARCADE'));
  const arcadeLand = DISCOVERABLE_LOCATIONS.find((l) => l.id === 'landmark.pier-arcade');
  const dockLand = DISCOVERABLE_LOCATIONS.find((l) => l.id === 'landmark.syndicate-dock');
  assert.ok(arcadeLand && arcadeLand.reward === 125);
  assert.ok(dockLand && dockLand.reward === 175);

  // 9. All 3 new Round 21 showcase JPEGs exist and are optimized (< 350 KB)
  for (const fname of [
    'mirage_pier_arcade_card.jpg',
    'syndicate_showdown_banner.jpg',
    'neon_dice_lounge_card.jpg',
  ]) {
    const stat = fs.statSync(path.resolve('public/assets/images', fname));
    assert.ok(stat.size > 20_000 && stat.size < 350_000, `Unexpected size for ${fname}: ${stat.size}`);
  }

  // 10. HTML, WorldBuilder, and GameApp contracts for cockpit view, quick-hub & mobile view toggle
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  for (const token of [
    'id="cockpit-overlay"',
    'id="pause-cockpit-button"',
    'neon_dice_lounge_card.jpg',
    'syndicate_showdown_banner.jpg',
    'data-touch="view"',
  ]) {
    assert.ok(html.includes(token), `Missing Round 21 HTML token: ${token}`);
  }

  assert.equal(typeof WorldBuilder.prototype.getCoastalLifeAndPolish, 'function');
  const gameAppSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  assert.ok(gameAppSrc.includes('getCoastalLifeAndPolish'));

  const fakeApp = Object.create(GameApp.prototype);
  fakeApp.cockpitMode = false;
  fakeApp.hud = { toast: () => {} };
  assert.equal(fakeApp.toggleCockpitView(), true);
  assert.equal(fakeApp.cockpitMode, true);
  assert.equal(fakeApp.toggleCockpitView(false), false);
  assert.equal(fakeApp.cockpitMode, false);
});

test('Round 22 wave: dynamic audio harmonics/Doppler, tactical pursuit barricades/PIT, crew allies, ghost replays, mod bays, 3D cockpit rig, wet-night life, smart HUD, and rules sync', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { computeEngineHarmonics, computeSirenDoppler, computeAmbientMix } = await import('../src/audio/AudioSystem.js');
  const { TacticalPursuitSystem, computePitIntercept } = await import('../src/gameplay/TacticalPursuitSystem.js');
  const { CrewAllySystem, CREW_ROSTER_DEFS } = await import('../src/gameplay/CrewAllySystem.js');
  const {
    GhostReplaySystem,
    encodeGhostPath,
    decodeGhostPath,
    sampleGhostAtTime,
    computeSplitDelta,
  } = await import('../src/gameplay/GhostReplaySystem.js');
  const { ShopController, MOD_BAY_SPOTS } = await import('../src/app/ShopController.js');
  const { CockpitRig } = await import('../src/world/CockpitRig.js');
  const { WetNightLifeDetails, STROLLER_COUNT } = await import('../src/world/WetNightLifeDetails.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  const { GameApp } = await import('../src/app/GameApp.ts');
  const { sanitizeGhostBoardId } = await import('../src/persistence/CloudSyncService.js');

  // 1. Dynamic engine harmonics, Doppler siren, and urban cityHum ambient mix
  const hCalm = computeEngineHarmonics({ speed: 12, rpm: 0.35, gear: 2, turboLevel: 0 });
  const hBoost = computeEngineHarmonics({ speed: 46, rpm: 0.92, gear: 5, boosting: true, turboLevel: 3 });
  assert.ok(hBoost.fundamentalHz > hCalm.fundamentalHz);
  assert.ok(hBoost.turboGain > 0);
  const sWail = computeSirenDoppler({ distance: 45, closingSpeed: 0, wantedLevel: 2, timeSec: 0.25 });
  const sYelp = computeSirenDoppler({ distance: 12, closingSpeed: 20, wantedLevel: 4, timeSec: 0.25 });
  assert.equal(sWail.mode, 'wail');
  assert.equal(sYelp.mode, 'yelp');
  assert.ok(sYelp.gain > sWail.gain);
  assert.ok(computeAmbientMix({ district: 'DOWNTOWN', dayFactor: 0.1 }).cityHum > 0.5);

  // 2. TacticalPursuitSystem PIT intercept, barricades, flares & Heat 5 chopper lock
  const pit2 = computePitIntercept({ x: 5, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 18 }, 2);
  const pit4 = computePitIntercept({ x: 5, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 18 }, 4);
  assert.equal(pit2.mode, 'box-in');
  assert.equal(pit4.mode, 'pit-maneuver');
  const scene = new THREE.Scene();
  const tac = new TacticalPursuitSystem(scene);
  const s5 = tac.update(0.1, {
    wantedLevel: 5,
    playerPos: { x: 0, z: 0 },
    playerVel: { x: 0, z: 14 },
    spotlightLocked: true,
    inVehicle: true,
  });
  assert.equal(s5.tactic, 'swat-air-support');
  assert.equal(s5.roadblockCount, 1);
  assert.equal(s5.flareCount, 1);
  assert.ok(s5.chopperLockIntensity > 0);
  tac.update(0.1, { wantedLevel: 0, playerPos: { x: 0, z: 0 }, inVehicle: false });
  assert.equal(tac.roadblocks.length, 0);
  tac.dispose();

  // 3. CrewAllySystem recruitment, combat fire, save/load round-trip & dispose
  assert.equal(CREW_ROSTER_DEFS.length, 2);
  const econ = new EconomySystem(4000);
  const crew = new CrewAllySystem(scene);
  const hired = crew.recruit('ally.javi', econ, { x: 0, z: 0 });
  assert.equal(hired.success, true);
  let dmgTaken = 0;
  const mockHostile = { x: 5, z: 0, alive: true, onAllyHit: (d) => { dmgTaken += d; } };
  crew.update(0.05, { playerPos: { x: 0, z: 0 }, hostiles: [mockHostile] });
  assert.ok(dmgTaken > 0);
  const savedCrew = crew.toSaveData();
  const crew2 = new CrewAllySystem(null);
  crew2.fromSaveData(savedCrew);
  assert.equal(crew2.getRecruitedAllies().length, 1);
  crew.dispose();

  // 4. GhostReplaySystem encode/decode, interpolation, split delta, run lifecycle & sanitizer
  const rawSamples = [
    { x: 0, z: 0, yaw: 0 },
    { x: 2.4, z: -12.6, yaw: 0.12 },
    { x: 5.0, z: -26.0, yaw: 0.25 },
  ];
  const enc = encodeGhostPath(rawSamples);
  assert.ok(enc.length > 0 && /^[0-9,\-|]+$/.test(enc));
  const dec = decodeGhostPath(enc, 8);
  assert.equal(dec.length, 3);
  const mid = sampleGhostAtTime(dec, dec[1].t * 0.5);
  assert.ok(mid.z < -4 && mid.z > -8);
  const sp = computeSplitDelta(4.5, 200, 400, 10.0);
  assert.equal(sp.ahead, true);
  assert.equal(sp.label, '-0.50s');
  const gr = new GhostReplaySystem(scene);
  gr.startRun('dyno-quarter-mile');
  gr.recordTick(0.1, { x: -102, z: 100 }, Math.PI);
  gr.recordTick(0.15, { x: -102, z: 80 }, Math.PI);
  const fin = gr.finishRun(9.4, { displayName: 'MAKO', vehicleLabel: 'VIPER' });
  assert.equal(fin.isPersonalBest, true);
  assert.equal(sanitizeGhostBoardId('street-races'), 'street-races');
  assert.equal(sanitizeGhostBoardId('invalid'), 'dyno-quarter-mile');
  gr.dispose();

  // 5. Drive-In Mod Bay locations & proximity detection
  assert.equal(MOD_BAY_SPOTS.length, 2);
  const fakeShop = Object.create(ShopController.prototype);
  const foundBay = fakeShop.findNearbyModBay({ x: -95, z: 7 });
  assert.ok(foundBay && foundBay.id === 'modbay.auto-works');

  // 6. 3D CockpitRig steering wheel, dial needles, mirror police flash, rain streaks & dispose
  const cam = new THREE.PerspectiveCamera();
  const rig = new CockpitRig(cam);
  rig.update({ active: true, speed: 30, maxSpeed: 50, rpm: 0.8, steerAngle: 0.4, wetness: 0.7, wantedLevel: 3, timeSec: 1.2 });
  assert.equal(rig.root.visible, true);
  assert.notEqual(rig.wheelGroup.rotation.z, 0);
  assert.equal(rig.rainPlane.visible, true);
  rig.setQuality('low');
  rig.update({ active: true, wetness: 0.9 });
  assert.equal(rig.rainPlane.visible, false);
  rig.dispose();
  assert.equal(rig.wheelGroup, null);

  // 7. WetNightLifeDetails builds, animates, switches quality & disposes cleanly
  const wnl = new WetNightLifeDetails(scene).build();
  assert.equal(wnl.modBays.length, 2);
  assert.equal(wnl.cruisers.length, 4);
  assert.equal(wnl.strollerBodyMesh.count, STROLLER_COUNT);
  const cx0 = wnl.cruisers[0].group.position.x;
  wnl.update({ timeSec: 2.5, dayFactor: 0.15, wetness: 0.85, reducedMotion: false });
  assert.notEqual(wnl.cruisers[0].group.position.x, cx0);
  assert.equal(wnl.wetSheenMeshes[0].mesh.visible, true);
  wnl.setQuality('low');
  assert.equal(wnl.cruisers[0].group.visible, false);
  wnl.dispose();
  for (const val of Object.values(wnl.getState())) assert.equal(val, 0);

  // 8. Smart HUD Mode cycling & auto-fade
  const fakeApp = Object.create(GameApp.prototype);
  fakeApp.hud = { toast: () => {} };
  assert.equal(fakeApp.setHudMode('smart'), 'smart');
  assert.equal(fakeApp.updateSmartHudAutoFade(0.1, { speed: 10 }), false);
  for (let i = 0; i < 45; i++) fakeApp.updateSmartHudAutoFade(0.1, { speed: 12 });
  assert.equal(fakeApp._hudCalm, true);
  assert.equal(fakeApp.updateSmartHudAutoFade(0.1, { wantedLevel: 2 }), false);
  assert.equal(fakeApp.cycleHudMode(), 'minimal');
  assert.equal(fakeApp.cycleHudMode(), 'diegetic');

  // 9. Blueprint, Firestore Rules, HTML, WorldBuilder contracts
  const bp = JSON.parse(fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8'));
  assert.equal(bp.entities.LeaderboardEntry.properties.boardId.enum.length, 7);
  assert.ok(bp.entities.GhostReplay && bp.firestore['/ghosts/{boardId}/entries/{userId}']);
  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.ok(rules.includes('match /ghosts/{boardId}/entries/{userId}'));
  assert.ok(rules.includes('isValidGhostReplay'));
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  for (const tok of ['id="ghost-split-badge"', 'id="pause-hudmode-button"', 'id="pause-modbay-button"', 'id="pause-crew-button"']) {
    assert.ok(html.includes(tok), `Missing Round 22 HTML token: ${tok}`);
  }
  assert.equal(typeof WorldBuilder.prototype.getWetNightLifeDetails, 'function');
});

test('Round 23 wave: realism/world settings presets & toggles, fuel & smoke damage, slow-mo stunt replay, ring toss carnival & prize booth, 10 daily bounties, living city details, and ghost challenger picker', async () => {
  const { WORLD_REALISM_TOGGLE_KEYS, REALISM_PRESETS } = await import('../src/ui/settings/SettingsSystem.js');
  const { GAS_STATION_SPOTS, computeFuelBurnRate, getDamageSmokeState, FuelAndDamageSystem } = await import('../src/gameplay/FuelAndDamageSystem.js');
  const { StuntReplaySystem, REPLAY_MAX_SAMPLES } = await import('../src/gameplay/StuntReplaySystem.js');
  const { CARNIVAL_PRIZES, MiniGameSystem: MGClass, MINIGAME_DEFS: MGDefs } = await import('../src/gameplay/MiniGameSystem.js');
  const { HOT_CONTRACT_POOL } = await import('../src/gameplay/HotContractSystem.js');
  const { LivingCityDetails } = await import('../src/world/LivingCityDetails.js');

  // 1. Settings presets & 8 toggles
  assert.equal(WORLD_REALISM_TOGGLE_KEYS.length, 14);
  assert.equal(REALISM_PRESETS.arcade.fuelEnabled, false);
  assert.equal(REALISM_PRESETS.balanced.fuelEnabled, true);
  assert.equal(REALISM_PRESETS.sim.autoPromptsEnabled, false);

  // 2. Fuel & engine smoke damage
  assert.ok(GAS_STATION_SPOTS.length >= 3);
  assert.ok(computeFuelBurnRate(40, 1, true) > computeFuelBurnRate(20, 0.5, false));
  assert.equal(getDamageSmokeState(90), 'none');
  assert.equal(getDamageSmokeState(60), 'steam');
  assert.equal(getDamageSmokeState(35), 'smoke');
  assert.equal(getDamageSmokeState(15), 'critical');
  const fuelSys = new FuelAndDamageSystem(null);
  fuelSys.setFuel('coupe', 0.5);
  const s1 = fuelSys.stepVehicle({ vehicleId: 'coupe', speedAbs: 40, throttleAbs: 1, boostActive: true, healthPct: 20, dt: 0.25 });
  assert.equal(s1.empty, true);
  assert.equal(s1.throttleMult, 0.22);
  assert.equal(s1.smokeState, 'critical');
  let cash = 200;
  const mockEcon = { get cash() { return cash; }, spend(n) { cash -= n; }, addCash(n) { cash += n; }, getCash() { return cash; }, spendCash(n) { if (cash < n) return false; cash -= n; return true; } };
  const ref = fuelSys.refuelAtStation('coupe', mockEcon);
  assert.equal(ref.refueled, true);
  assert.equal(fuelSys.getFuel('coupe'), 100);
  fuelSys.dispose();

  // 3. Stunt replay camera & ring buffer
  const rep = new StuntReplaySystem();
  for (let i = 0; i < 40; i++) {
    rep.captureFrame({ x: i * 1.2, y: 0, z: i * 0.4, yaw: 0.2, speed: 28, tag: i === 20 ? 'AIR STUNT' : null }, 0.05);
  }
  assert.ok(rep.samples.length <= REPLAY_MAX_SAMPLES && rep.samples.length >= 30);
  const openRes = rep.openReplay();
  assert.equal(openRes.opened, true);
  assert.equal(openRes.tag, 'AIR STUNT');
  assert.equal(rep.setSpeedScale(0.25), 0.25);
  const pose = rep.stepPlayback(0.05);
  assert.ok(pose && Number.isFinite(pose.camPos.x) && Number.isFinite(pose.lookAt.z));
  rep.scrubTo(0.8);
  assert.ok(rep.getProgressRatio() > 0.75);
  rep.closeReplay();

  // 4. Ring Toss 85 carnival game & prize booth persistence
  assert.ok(MGDefs['ring-toss-85']);
  assert.ok(CARNIVAL_PRIZES.length >= 3);
  const mg = new MGClass(null);
  assert.equal(mg.start('ring-toss-85'), true);
  const goldHit = mg.tossRing85(0, 0.72);
  assert.equal(goldHit.ok, true);
  assert.equal(goldHit.tier, 'gold');
  assert.ok(goldHit.ticketsEarned >= 180);
  const prizeRes = mg.redeemCarnivalPrize('prize.cash-600', mockEcon);
  assert.equal(prizeRes.ok, true);
  const savedRecs = mg.toSaveData();
  const mg2 = new MGClass(null);
  mg2.fromSaveData(savedRecs);
  assert.equal(mg2.records.tickets, mg.records.tickets);
  mg.stop(false);

  // 5. Daily bounty pool expanded to 10
  assert.equal(HOT_CONTRACT_POOL.length, 10);
  for (const id of ['hc.fuel', 'hc.carnival', 'hc.ghost', 'hc.roadblock']) {
    assert.ok(HOT_CONTRACT_POOL.some((c) => c.id === id), `Missing bounty ${id}`);
  }

  // 6. Toggleable LivingCityDetails & storm power flicker
  const lcd = new LivingCityDetails(null);
  lcd.setSettings({ trafficSignalsEnabled: false, windSwayEnabled: false, storefrontPropsEnabled: false, safehousePhotoWallEnabled: false });
  assert.equal(lcd._signalGroup.visible, false);
  assert.equal(lcd._palmGroup.visible, false);
  assert.equal(lcd._storefrontGroup.visible, false);
  assert.equal(lcd._photoWallGroup.visible, false);
  lcd.setSettings({ trafficSignalsEnabled: true, windSwayEnabled: true, storefrontPropsEnabled: true, safehousePhotoWallEnabled: true, stormPowerFlickerEnabled: true });
  lcd.setQuality('low');
  assert.equal(lcd._fogGroup.visible, false);
  lcd.setQuality('high');
  assert.equal(lcd._fogGroup.visible, true);
  const upd = lcd.update(0.15, { stormIntensity: 0.9 });
  assert.ok(upd.flickerFactor >= 0.35 && upd.flickerFactor <= 1);
  lcd.dispose();

  // 7. Integration contracts (HTML, CSS, WorldBuilder, GameApp, CareerCloudController)
  const fs = await import('node:fs');
  const path = await import('node:path');
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  for (const tok of ['data-settings-tab-btn="realism"', 'data-settings-tab="realism"', 'data-realism-preset="arcade"', 'data-realism-toggle="safehousePhotoWallEnabled"', 'id="fuel-readout"', 'id="replay-overlay"', 'id="pause-replay-button"']) {
    assert.ok(html.includes(tok), `Missing Round 23 HTML token: ${tok}`);
  }
  const cloudSrc = fs.readFileSync(path.resolve('src/app/CareerCloudController.js'), 'utf8');
  assert.ok(cloudSrc.includes('refreshGhostBoard') && cloudSrc.includes('raceGhostChallenger') && cloudSrc.includes('shareLocalGhostPB'));
  const shopSrc = fs.readFileSync(path.resolve('src/app/ShopController.js'), 'utf8');
  assert.ok(shopSrc.includes("ghostSystem?.startRun?.('dyno-quarter-mile')"));
  const appSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  assert.ok(appSrc.includes('toggleStuntReplay') && appSrc.includes("ghostSystem?.startRun?.('street-races')"));
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  assert.equal(typeof WorldBuilder.prototype.getLivingCityDetails, 'function');
});

test('Round 24 wave: 14 realism toggles, pink-slip duels & unique cars, coast guard heli rescue, cassette jukebox, wet hydroplaning & pop-up lights/roof, boardwalk life/diner/vending, claw-catch-85, and postcard badges', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { WORLD_REALISM_TOGGLE_KEYS, REALISM_PRESETS } = await import('../src/ui/settings/SettingsSystem.js');
  const { vehicleCatalog } = await import('../src/data/vehicles/vehicle-catalog.js');
  const { INTERIOR_ENTRANCES } = await import('../src/world/DistrictRegistry.js');
  const { PINK_SLIP_RIVALS, PinkSlipDuelSystem } = await import('../src/gameplay/PinkSlipDuelSystem.js');
  const { ROOFTOP_HELIPAD_SPOT, DISTRESS_FLARE_SPOTS, CoastGuardRescueSystem } = await import('../src/gameplay/CoastGuardRescueSystem.js');
  const { TAPE_TRACK_PROFILES, CassetteJukeboxSystem } = await import('../src/gameplay/CassetteJukeboxSystem.js');
  const { computeWetGripPhysics, VehicleHardwareController } = await import('../src/gameplay/VehicleHardwareAndGrip.js');
  const { VENDING_MACHINE_SPOTS, DINER_MEALS, CoastalBoardwalkLife } = await import('../src/world/CoastalBoardwalkLife.js');
  const { MiniGameSystem: MGClass, MINIGAME_DEFS: MGDefs } = await import('../src/gameplay/MiniGameSystem.js');
  const { POSTCARD_BADGE_DEFS, evaluatePostcardBadges, composePostcardDataUrl } = await import('../src/gameplay/PostcardBadgeSystem.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');

  // 1. Expanded Settings toggles & presets
  assert.equal(WORLD_REALISM_TOGGLE_KEYS.length, 14);
  for (const key of ['hydroplaningEnabled', 'headlightsAutoEnabled', 'coastalLifeEnabled', 'jukeboxAutoPlayEnabled', 'pinkSlipHardMode', 'dinerBuffsEnabled']) {
    assert.ok(WORLD_REALISM_TOGGLE_KEYS.includes(key), `Missing toggle key ${key}`);
  }
  assert.equal(REALISM_PRESETS.arcade.hydroplaningEnabled, false);
  assert.equal(REALISM_PRESETS.sim.pinkSlipHardMode, true);
  assert.equal(REALISM_PRESETS.sim.headlightsAutoEnabled, false);

  // 2. Pink-Slip reward vehicles & Coral Star Diner interior
  const catalogIds = Object.keys(vehicleCatalog);
  for (const vid of ['vehicle.pink-sunset', 'vehicle.pink-obsidian', 'vehicle.pink-cobalt']) {
    assert.ok(catalogIds.includes(vid), `Missing reward vehicle ${vid}`);
  }
  assert.ok(INTERIOR_ENTRANCES.some((e) => e.id === 'interior.coral-diner'));

  // 3. Pink-Slip Duel System
  assert.equal(PINK_SLIP_RIVALS.length, 3);
  let wallet = 5000;
  const mockEcon = {
    get cash() { return wallet; },
    getCash() { return wallet; },
    spendCash(n) { if (wallet < n) return false; wallet -= n; return true; },
    addCash(n) { wallet += n; },
  };
  const duels = new PinkSlipDuelSystem();
  duels.cancelDuel();
  duels.setHardMode(false);
  const startNormal = duels.startDuel('duel.rico-sunset', mockEcon);
  assert.equal(startNormal.ok, true);
  assert.equal(startNormal.duel.feePaid, 600);
  let finalDuelRes = null;
  for (const wp of startNormal.duel.waypoints) {
    finalDuelRes = duels.update(0.1, wp);
  }
  assert.ok(finalDuelRes?.completed?.won === true);
  assert.equal(duels.getRivals().find((r) => r.id === 'duel.rico-sunset').carUnlocked, true);
  duels.setHardMode(true);
  const startHard = duels.startDuel('duel.jax-causeway', mockEcon);
  assert.equal(startHard.ok, true);
  assert.equal(startHard.duel.feePaid, Math.round(1100 * 1.4));
  duels.cancelDuel();

  // 4. Coast Guard Rescue System
  assert.equal(ROOFTOP_HELIPAD_SPOT.id, 'helipad.mirage-tower');
  assert.equal(DISTRESS_FLARE_SPOTS.length, 3);
  assert.equal(CoastGuardRescueSystem.prototype.isNearHelipad({ x: 42, z: -14 }), true);
  const cg = new CoastGuardRescueSystem();
  const rStart = cg.startRescue('flare.reef-1');
  assert.equal(rStart.ok, true);
  const flare = DISTRESS_FLARE_SPOTS[0];
  let hoisted = false;
  for (let i = 0; i < 20; i++) {
    const u = cg.update(0.2, { x: flare.x, z: flare.z }, 8, 0);
    if (u?.hoisted) hoisted = true;
  }
  assert.equal(hoisted, true);
  const rDone = cg.update(0.2, { x: ROOFTOP_HELIPAD_SPOT.x, z: ROOFTOP_HELIPAD_SPOT.z }, 5, 0);
  assert.equal(rDone?.completed?.success, true);

  // 5. Cassette Deck Jukebox
  assert.equal(Object.keys(TAPE_TRACK_PROFILES).length, 8);
  const juke = new CassetteJukeboxSystem();
  const mockHunt = { collected: new Set(['tape.strip-01', 'tape.marina-02']) };
  assert.equal(juke.getUnlockedTapes(mockHunt).length, 2);
  juke.setShuffle(false);
  juke.setRepeat(true);
  assert.equal(juke.play('tape.strip-01', mockHunt)?.id, 'tape.strip-01');
  assert.equal(juke.next(mockHunt)?.id, 'tape.marina-02');
  juke.update(0.2);
  assert.ok(juke.elapsedSec > 0);
  juke.dispose();

  // 6. Wet hydroplaning & vehicle hardware (pop-up lights + convertible roof)
  const dry = computeWetGripPhysics({ speedAbs: 45, wetness: 0, hydroplaningEnabled: true, hydroplaningStrength: 70 });
  assert.equal(dry.gripMultiplier, 1.0);
  assert.equal(dry.hydroplaning, false);
  const wet = computeWetGripPhysics({ speedAbs: 45, wetness: 1, hydroplaningEnabled: true, hydroplaningStrength: 85, inPuddle: true });
  assert.ok(wet.gripMultiplier < 0.8);
  assert.equal(wet.hydroplaning, true);
  const vh = new VehicleHardwareController();
  assert.equal(vh.toggleHeadlights(), true);
  assert.equal(vh.toggleRoof(), true);
  const vhState = vh.update(0.2, { dayFactor: 0.8, speedAbs: 40, wetness: 0.9, settings: { headlightsAutoEnabled: false, hydroplaningEnabled: true, hydroplaningStrength: 75 } });
  assert.ok(vhState.headlightAnim > 0.5 && vhState.roofAnim > 0.5);

  // 7. Boardwalk life, helipad beacon, diner meals & vending machines
  assert.equal(VENDING_MACHINE_SPOTS.length, 4);
  assert.equal(DINER_MEALS.length, 2);
  const life = new CoastalBoardwalkLife(null);
  life.setSettings({ coastalLifeEnabled: false, dinerBuffsEnabled: true });
  assert.equal(life._lifeGroup.visible, false);
  life.setSettings({ coastalLifeEnabled: true });
  life.setQuality('low');
  assert.equal(life._lifeGroup.visible, false);
  life.setQuality('high');
  assert.equal(life._lifeGroup.visible, true);
  const player = { health: 40, armor: 0 };
  assert.equal(life.useVendingMachine('vending.strip', mockEcon, player).ok, true);
  assert.ok(player.health > 40);
  assert.equal(life.buyDinerMeal('meal.combo', mockEcon, player).ok, true);
  assert.equal(player.health, 100);
  assert.equal(player.armor, 20);
  life.update(0.12);
  life.dispose();

  // 8. Claw Catch 85 mini-game & persistence
  assert.ok(MGDefs['claw-catch-85']);
  const mg = new MGClass(null);
  assert.equal(mg.start('claw-catch-85'), true);
  const grab = mg.dropClaw85(320);
  assert.equal(grab.ok, true);
  assert.ok(grab.ticketsEarned > 0);
  assert.ok(mg.records.clawGrabs >= 1);
  const savedMG = mg.toSaveData();
  const mg2 = new MGClass(null);
  mg2.fromSaveData(savedMG);
  assert.equal(mg2.records.clawGrabs, mg.records.clawGrabs);
  mg.stop(false);

  // 9. Postcard badges & headless postcard export fallback
  assert.equal(POSTCARD_BADGE_DEFS.length, 6);
  const badgeRes = evaluatePostcardBadges({
    pinkSlipWins: 1,
    rescuedTotal: 1,
    tapesCollected: 4,
    clawGrabs: 1,
    stormRider: true,
    dinerVisits: 1,
  });
  assert.equal(badgeRes.unlockedCount, 6);
  const cardRes = composePostcardDataUrl({ caption: 'Test Card', district: 'Ocean Mirage Strip' });
  assert.equal(cardRes.ok, false);
  assert.equal(cardRes.reason, 'no_canvas_env');

  // 10. HTML, WorldBuilder, and GameApp integration contracts
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  for (const tok of [
    'id="slider-hydroplaning-strength"',
    'data-realism-toggle="dinerBuffsEnabled"',
    'id="jukebox-overlay"',
    'id="pause-jukebox-button"',
    'id="pause-roof-button"',
    'id="pause-pinkslip-button"',
    'id="pause-rescue-button"',
    'id="polaroid-postcard-export-btn"',
    'id="postcard-badge-shelf"',
  ]) {
    assert.ok(html.includes(tok), `Missing Round 24 HTML token: ${tok}`);
  }
  assert.equal(typeof WorldBuilder.prototype.getCoastalBoardwalkLife, 'function');
  const appSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  for (const fn of ['toggleJukebox', 'toggleRoofAndLights', 'startNextPinkSlipDuel', 'startCoastGuardRescue', 'exportCurrentPostcard']) {
    assert.ok(appSrc.includes(fn), `Missing GameApp handler: ${fn}`);
  }
});

test('Round 24 polish & deep wiring: Economy grantVehicle, Coral Star Diner interior, rescue waypoints, hydroplaning physics hook, vending prompts, jukebox auto-play, and live postcard frame capture', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { EconomySystem } = await import('../src/gameplay/economy/EconomySystem.js');
  const { CoastGuardRescueSystem, ROOFTOP_HELIPAD_SPOT } = await import('../src/gameplay/CoastGuardRescueSystem.js');
  const { HUD } = await import('../src/ui/HUD.js');

  // 1. Pink-slip reward cars actually unlock into ownedVehicles via grantVehicle
  const econ = new EconomySystem();
  const startCash = econ.getCash();
  assert.equal(econ.ownsVehicle('vehicle.pink-sunset'), false);
  const g1 = econ.grantVehicle('vehicle.pink-sunset');
  assert.equal(g1.success, true);
  assert.equal(g1.alreadyOwned, false);
  assert.equal(econ.ownsVehicle('vehicle.pink-sunset'), true);
  assert.equal(econ.getCash(), startCash);
  const g2 = econ.grantVehicle('vehicle.pink-sunset');
  assert.equal(g2.success, true);
  assert.equal(g2.alreadyOwned, true);

  // 2. Coast Guard rescue waypoints for flare hoist and helipad return
  const cg = new CoastGuardRescueSystem();
  assert.equal(cg.getWaypoint(), null);
  cg.startRescue('flare.reef-1');
  const flareWp = cg.getWaypoint();
  assert.ok(flareWp && flareWp.label.includes('HOIST'));
  cg.activeMission.phase = 'return';
  const padWp = cg.getWaypoint();
  assert.equal(padWp.id, ROOFTOP_HELIPAD_SPOT.id);
  assert.equal(padWp.position.x, ROOFTOP_HELIPAD_SPOT.x);

  // 3. Coral Star Diner & Claw Catch 85 interior stations
  const imSrc = fs.readFileSync(path.resolve('src/world/InteriorManager.js'), 'utf8');
  assert.ok(imSrc.includes("'interior.coral-diner':"));
  assert.ok(imSrc.includes("action: 'diner-coffee'"));
  assert.ok(imSrc.includes("action: 'diner-combo'"));
  assert.ok(imSrc.includes("action: 'claw-catch-85'"));

  // 4. Hydroplaning grip hook in VehiclePhysics (CharacterController.js)
  const ccSrc = fs.readFileSync(path.resolve('src/actors/CharacterController.js'), 'utf8');
  assert.ok(ccSrc.includes('this._extraGripMult'));

  // 5. GameApp wiring contracts
  const appSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  for (const needle of [
    'jukeboxAutoPlayEnabled',
    'buyDinerMeal',
    'useVendingMachine',
    'findNearbyVending',
    'this.vehicle._extraGripMult',
    'sourceImage: this.running ? liveCanvas : null',
    'pink-slip-gate',
    'this.coastGuardSystem?.getWaypoint?.()',
    'PINK-SLIP DUEL ·',
    'RESCUE ·',
  ]) {
    assert.ok(appSrc.includes(needle), `Missing GameApp wiring: ${needle}`);
  }

  // 6. HUD.updateMission custom subtitle/countLabel rendering
  const el = () => ({ textContent: '', style: { width: '' }, classList: { toggle() {}, add() {}, remove() {} } });
  const fakeUi = {
    missionTitle: el(),
    missionCopy: el(),
    missionProgress: el(),
    missionCount: el(),
  };
  const hud = new HUD(fakeUi);
  const fakeMission = { isActive: () => false, isCompleted: () => false, getDefinition: () => null, state: { completed: 0 } };
  hud.updateMission(fakeMission, {
    title: 'DUEL · RICO VEGA',
    subtitle: 'GATE 2/4 · RIVAL 31%',
    progress: 0.5,
    timeLeft: 19.2,
    countLabel: 'PINK-SLIP DUEL · 20 SEC LEFT',
  });
  assert.equal(fakeUi.missionTitle.textContent, 'DUEL · RICO VEGA');
  assert.equal(fakeUi.missionCopy.textContent, 'GATE 2/4 · RIVAL 31%');
  assert.equal(fakeUi.missionProgress.style.width, '50.0%');
  assert.equal(fakeUi.missionCount.textContent, 'PINK-SLIP DUEL · 20 SEC LEFT');
});

test('Round 25 wave: production SW shell caching, SW registration, MapSystem diner/helipad landmarks & live duel/rescue pins, and PhoneController records/duels/rescue hub', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { DISCOVERABLE_LOCATIONS } = await import('../src/ui/map/MapSystem.js');

  // 1. Service Worker uses production-safe shell assets & cache lifecycle
  const swSrc = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.ok(!swSrc.includes('/src/main.js'), 'SW must not precache dev path /src/main.js');
  assert.ok(!swSrc.includes('/src/style.css'), 'SW must not precache dev path /src/style.css');
  for (const tok of ["'/manifest.json'", 'skipWaiting', 'clients.claim', "addEventListener('activate'"]) {
    assert.ok(swSrc.includes(tok), `Missing SW token: ${tok}`);
  }
  const mainSrc = fs.readFileSync(path.resolve('src/main.js'), 'utf8');
  assert.ok(mainSrc.includes("serviceWorker.register('/sw.js')"));
  assert.ok(mainSrc.includes('import.meta.env?.PROD'));

  // 2. MapSystem discoverable Round 24 landmarks & live duel/rescue pins
  assert.ok(DISCOVERABLE_LOCATIONS.some((l) => l.id === 'landmark.coral-diner' && l.x === -22 && l.z === -34));
  assert.ok(DISCOVERABLE_LOCATIONS.some((l) => l.id === 'landmark.mirage-helipad' && l.x === 42 && l.z === -14));
  const mapSrc = fs.readFileSync(path.resolve('src/ui/map/MapSystem.js'), 'utf8');
  for (const tok of ['this.app?.pinkSlipSystem?.getWaypoint?.()', "fillText('DUEL'", 'this.app?.coastGuardSystem?.getWaypoint?.()', "'HELIPAD' : 'RESCUE'"]) {
    assert.ok(mapSrc.includes(tok), `Missing MapSystem token: ${tok}`);
  }

  // 3. PhoneController accurate arcade records + safe DOM + duels & rescue dispatch
  const phoneSrc = fs.readFileSync(path.resolve('src/app/PhoneController.js'), 'utf8');
  for (const tok of [
    "mg.id === 'dice-85'",
    "mg.id === 'ring-toss-85'",
    "mg.id === 'claw-catch-85'",
    'recs.clawGrabs',
    'Pink-Slip Street Duels',
    'Coast Guard Air Rescue',
    'app.pinkSlipSystem.startDuel',
    'app.startCoastGuardRescue?.()',
  ]) {
    assert.ok(phoneSrc.includes(tok), `Missing PhoneController token: ${tok}`);
  }
});

test('Round 26 cinematic quality pass: PBR bark/terrazzo/brushed-metal/corrugated maps, interior parallax hook, unified wind, instanced grass, Bayou height fog, skyline horizon ring, and DayNight/PostProcessor calibration', async () => {
  const {
    createPalmBarkTextures,
    createTerrazzoTextures,
    createBrushedMetalTextures,
    createCorrugatedSteelNormal,
    createSkyDome,
  } = await import('../src/engine/ProceduralTextures.js');
  const {
    sampleUnifiedWind,
    applyInteriorParallaxHook,
    createInteriorParallaxMaterial,
    createBayouHeightFogMaterial,
  } = await import('../src/engine/CinematicShaders.js');
  const { CinematicPassDetails } = await import('../src/world/CinematicPassDetails.js');
  const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
  const { KodakGradeShader } = await import('../src/engine/PostProcessor.js');
  const THREE = await import('three');

  // 1. Offline procedural PBR texture maps (sRGB albedo + linear data maps)
  const bark = createPalmBarkTextures(32);
  assert.equal(bark.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(bark.roughnessMap.colorSpace, THREE.NoColorSpace);
  assert.equal(bark.normalMap.colorSpace, THREE.NoColorSpace);
  const terrazzo = createTerrazzoTextures(32);
  assert.equal(terrazzo.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(terrazzo.roughnessMap.colorSpace, THREE.NoColorSpace);
  const metal = createBrushedMetalTextures(32);
  assert.equal(metal.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(metal.roughnessMap.colorSpace, THREE.NoColorSpace);
  const corr = createCorrugatedSteelNormal(32);
  assert.equal(corr.colorSpace, THREE.NoColorSpace);

  // 2. Sky dome includes Rayleigh horizon scatter & self-shadowed clouds
  const sky = createSkyDome();
  assert.ok(sky.mesh.material.fragmentShader.includes('selfShadow'));
  assert.ok(sky.mesh.material.fragmentShader.includes('Rayleigh'));
  sky.mesh.geometry.dispose();
  sky.mesh.material.dispose();

  // 3. Unified wind vector (zero-allocation out buffer support)
  const windOut = { x: 0, z: 0, strength: 0, gust: 0 };
  const wDry = sampleUnifiedWind(2.5, 0, 0, windOut);
  assert.equal(wDry, windOut);
  const baseStrength = wDry.strength;
  const wStorm = sampleUnifiedWind(2.5, 0.9, 0.8);
  assert.ok(wStorm.strength > baseStrength);

  // 4. Interior parallax mapping & Bayou height fog shaders
  const testMat = new THREE.MeshStandardMaterial();
  const hookUniforms = applyInteriorParallaxHook(testMat);
  assert.ok(hookUniforms.uParallaxNight && hookUniforms.uParallaxTime);
  assert.equal(testMat.customProgramCacheKey(), 'interior-parallax-room-v1');
  testMat.dispose();
  const parallaxHero = createInteriorParallaxMaterial();
  assert.ok(parallaxHero.fragmentShader.includes('interiorUv'));
  parallaxHero.dispose();
  const bayouFogMat = createBayouHeightFogMaterial();
  assert.ok(bayouFogMat.fragmentShader.includes('uSunBacklight'));
  bayouFogMat.dispose();

  // 5. CinematicPassDetails grass, height fog, horizon ring, quality tiers, update & dispose
  const cine = new CinematicPassDetails(null);
  assert.ok(cine._grassMesh && cine._grassMesh.count > 200);
  assert.equal(cine._fogMats.length, 4);
  cine.setQuality('low');
  assert.equal(cine._grassGroup.visible, false);
  assert.equal(cine._fogGroup.visible, false);
  assert.equal(cine._horizonGroup.visible, true);
  cine.setQuality('high');
  assert.equal(cine._grassGroup.visible, true);
  assert.equal(cine._fogGroup.visible, true);
  const updWind = cine.update(0.1, { dayFactor: 0.35, overcast: 0.2, wetness: 0.3 });
  assert.ok(Number.isFinite(updWind.strength) && updWind.strength > 0);
  cine.dispose();

  // 6. WorldBuilder & KodakGradeShader contracts
  assert.equal(typeof WorldBuilder.prototype.getCinematicPassDetails, 'function');
  assert.equal(KodakGradeShader.uniforms.uShadowTint.value.getHex(), 0x11243a);
  assert.equal(KodakGradeShader.uniforms.uHighlightTint.value.getHex(), 0xffc994);
});

test('Round 26 Wave 2 cinematic pass: stucco/barnacled-piling/sand PBR maps, water neon reflections, palm SSS, cloth banners, and dust motes', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const THREE = await import('three');
  const {
    createStuccoTextures,
    createBarnacledPilingTextures,
    createSandShoreTextures,
  } = await import('../src/engine/ProceduralTextures.js');
  const { CinematicPassDetails } = await import('../src/world/CinematicPassDetails.js');

  // 1. Offline procedural PBR texture maps (sRGB albedo + linear roughness/normal)
  const stucco = createStuccoTextures(32);
  assert.equal(stucco.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(stucco.roughnessMap.colorSpace, THREE.NoColorSpace);
  assert.equal(stucco.normalMap.colorSpace, THREE.NoColorSpace);

  const piling = createBarnacledPilingTextures(32);
  assert.equal(piling.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(piling.roughnessMap.colorSpace, THREE.NoColorSpace);

  const sand = createSandShoreTextures(32);
  assert.equal(sand.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(sand.roughnessMap.colorSpace, THREE.NoColorSpace);

  // 2. Water neon reflection shimmer & palm golden-hour subsurface translucency
  const worldSrc = fs.readFileSync(path.resolve('src/world/WorldBuilder.js'), 'utf8');
  assert.ok(worldSrc.includes('nightReflect'), 'Expected dusk/night neon reflection shimmer in water shader');
  assert.ok(worldSrc.includes('palm-frond-sway-sss-v2'), 'Expected upgraded palm frond SSS cache key');
  assert.ok(worldSrc.includes('uSunTranslucency'), 'Expected uSunTranslucency uniform in palm shader');

  // 3. CinematicPassDetails full layer integrity (grass, height fog, horizon ring, cloth banners, dust motes)
  const cine = new CinematicPassDetails(null);
  assert.ok(cine._grassMesh && cine._grassMesh.count > 200);
  assert.equal(cine._fogMats.length, 4);
  assert.ok(cine._skylineMat && cine._oceanSkirtMat);
  assert.equal(cine._clothMats.length, 8);
  assert.ok(cine._moteMesh && cine._moteMesh.count === 48);

  cine.setQuality('low');
  assert.equal(cine._grassGroup.visible, false);
  assert.equal(cine._fogGroup.visible, false);
  assert.equal(cine._clothGroup.visible, false);
  assert.equal(cine._horizonGroup.visible, true);

  cine.setQuality('high');
  assert.equal(cine._grassGroup.visible, true);
  assert.equal(cine._fogGroup.visible, true);
  assert.equal(cine._clothGroup.visible, true);

  const wind = cine.update(0.1, { dayFactor: 0.35, overcast: 0.15, wetness: 0.2 });
  assert.ok(Number.isFinite(wind.strength) && wind.strength > 0);
  assert.ok(cine._clothMats[0].uTime.value > 0);
  cine.dispose();
  assert.equal(cine._disposables.length, 0);
});

test('VehicleMountSequence: door-blocked exit fallback picks passenger side', async () => {
  const { VehicleMountSequence } = await import('../src/actors/VehicleMountSequence.js');

  // Driver side blocked by a building; passenger side clear.
  const worldBuilder = {
    groundHeightAt: () => 0,
    collidesWithBuildings: (pos) => pos.x < 0,
    getWaterDepthAt: () => 0,
  };
  const mesh = { position: { x: 0, y: 0, z: 0 } };
  const seq = new VehicleMountSequence(worldBuilder, null);
  assert.equal(seq._pickExitSide(mesh, 0), 'passenger', 'Should fall back to passenger side when driver blocked');

  // Driver clear -> driver side.
  const openWorld = {
    groundHeightAt: () => 0,
    collidesWithBuildings: () => false,
    getWaterDepthAt: () => 0,
  };
  const seq2 = new VehicleMountSequence(openWorld, null);
  assert.equal(seq2._pickExitSide(mesh, 0), 'driver', 'Should prefer driver side when clear');

  // Deep water on both sides -> driver default.
  const waterWorld = {
    groundHeightAt: () => 0,
    collidesWithBuildings: () => false,
    getWaterDepthAt: () => 5,
  };
  const seq3 = new VehicleMountSequence(waterWorld, null);
  assert.equal(seq3._pickExitSide(mesh, 0), 'driver', 'Should default to driver when both sides water-blocked');
});

test('VehicleMountSequence: hijack entry uses longer duration and completion flags occupancy', async () => {
  const { VehicleMountSequence, HIJACK_ENTRY_DURATION } = await import('../src/actors/VehicleMountSequence.js');

  const mesh = { position: { x: 0, y: 0, z: 0 }, userData: {} };
  const seq = new VehicleMountSequence(null, null);
  const started = seq.beginEntry({
    defId: 'vehicle.sedan',
    mesh,
    pos: { x: 0, y: 0, z: 0 },
    yaw: 0,
    occupied: true,
    trafficIdx: 3,
    trafficColor: 0x7396a6,
    now: 0,
  });
  assert.equal(started, true);
  assert.equal(seq.entry.occupied, true);
  assert.equal(seq.entry.duration, HIJACK_ENTRY_DURATION, 'Hijack entry should use 1.25s duration');

  // Advance through the phases (each updateEntry handles one transition step).
  let now = 0;
  let out = seq.updateEntry(1 / 60, now, false);
  assert.equal(out.active, true);
  assert.equal(out.hijack, true);

  let done = null;
  for (let i = 0; i < 600 && !done; i++) {
    now += 1 / 60;
    out = seq.updateEntry(1 / 60, now, false);
    if (out.complete) done = out;
  }
  assert.ok(done, 'Should complete after advancing through all phases');
  assert.equal(done.completeOpts.occupied, true);
  assert.equal(done.completeOpts.trafficIdx, 3);
  assert.equal(done.completeOpts.defId, 'vehicle.sedan');
});

test('VehicleMountSequence: high-speed bailout flag and mid-approach cancel safety', async () => {
  const { VehicleMountSequence, BAIL_SPEED_THRESHOLD } = await import('../src/actors/VehicleMountSequence.js');

  // Bailout triggered above threshold.
  const seq = new VehicleMountSequence(null, null);
  seq.beginExit({
    defId: 'vehicle.coupe',
    mesh: { position: { x: 0, y: 0, z: 0 } },
    yaw: 0,
    speed: BAIL_SPEED_THRESHOLD + 1,
    now: 0,
  });
  assert.equal(seq.exit.bail, true, 'Exit above bail threshold should flag bail');
  assert.equal(seq.exit.phase, 'bail');

  // Just below threshold -> not bail, starts in 'check'.
  const seq2 = new VehicleMountSequence(null, null);
  seq2.beginExit({
    defId: 'vehicle.coupe',
    mesh: { position: { x: 0, y: 0, z: 0 } },
    yaw: 0,
    speed: BAIL_SPEED_THRESHOLD - 0.5,
    now: 0,
  });
  assert.equal(seq2.exit.bail, false);
  assert.equal(seq2.exit.phase, 'check');

  // Mid-approach cancel: moving input during approach cancels the sequence.
  const seq3 = new VehicleMountSequence(null, null);
  seq3.beginEntry({ defId: 'vehicle.coupe', mesh: { position: { x: 0, y: 0, z: 0 } }, pos: { x: 0, y: 0, z: 0 }, yaw: 0, now: 0 });
  assert.equal(seq3.isEntryActive(), true);
  const out = seq3.updateEntry(1 / 60, 0, true); // inputMoving = true during approach
  assert.equal(out.cancelled, true, 'Approaching with input should cancel entry');
  assert.equal(seq3.isEntryActive(), false, 'Entry should be inactive after cancel');

  // Rush (Shift) should NOT be cancelled by input during approach.
  const seq4 = new VehicleMountSequence(null, null);
  seq4.beginEntry({ defId: 'vehicle.coupe', mesh: { position: { x: 0, y: 0, z: 0 } }, pos: { x: 0, y: 0, z: 0 }, yaw: 0, now: 0, rush: true });
  const out4 = seq4.updateEntry(1 / 60, 0, true); // inputMoving but rush -> should not cancel
  assert.equal(Boolean(out4.cancelled), false, 'Rush entry should not be cancelled by input');
  assert.equal(seq4.isEntryActive(), true, 'Rush entry should remain active');
});

test('Cinematic Wave 3 & regression fixes: zero-alloc Weather tractionModifier, Aircraft quaternion/pitch fixes, no healthBlocked ref, and PBR curved palm fronds', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const THREE = await import('three');
  const { WeatherSystem } = await import('../src/engine/WeatherSystem.js');
  const { AircraftController, makePlane } = await import('../src/actors/AircraftController.js');

  // 1. WeatherSystem mutates tractionModifier in place (zero per-frame allocations)
  const wScene = new THREE.Scene();
  const ws = new WeatherSystem(wScene, { getRoadMaterial: () => null }, null);
  const ref = ws.tractionModifier;
  ws.setWeather('rain');
  ws.update(0.1, new THREE.Vector3(0, 0, 0));
  assert.equal(ws.tractionModifier, ref, 'tractionModifier must be mutated in place');
  assert.equal(ws.tractionModifier.lateral, 0.62);
  ws.setWeather('clear');
  ws.wetness = 0;
  ws.update(0.1, new THREE.Vector3(0, 0, 0));
  assert.equal(ws.tractionModifier, ref, 'tractionModifier reference must remain stable');
  assert.equal(ws.tractionModifier.lateral, 1.0);

  // 2. AircraftController quaternion orientation & throttleAxis/pitchDownHeld safety
  const plane = makePlane();
  const ac = new AircraftController(plane, { groundHeightAt: () => 0, collidesWithBuildings: () => false });
  ac.setActive(true);
  ac.state.velocity = 30;
  ac.state.airborne = true;
  plane.position.y = 12;
  ac.update(1 / 60, {
    aircraftThrottleAxis: () => 0,
    aircraftBankAxis: () => 1,
    aircraftYawAxis: () => 0,
    aircraftPitchAxis: () => 0,
    pitchDownHeld: () => true,
  });
  assert.ok(ac.state.pitch > 0, 'pitchDownHeld fallback should pitch nose down');
  assert.ok(ac.state.bank < 0, 'aircraftBankAxis should bank aircraft');
  assert.ok(Math.abs(plane.quaternion.length() - 1) < 1e-4, 'aircraft orientation must be a unit quaternion');

  // 3. GameApp has no undefined healthBlocked reference
  const appSrc = fs.readFileSync(path.resolve('src/app/GameApp.ts'), 'utf8');
  assert.ok(!appSrc.includes('healthBlocked('), 'GameApp must not reference undefined healthBlocked()');

  // 4. WorldBuilder palm bark PBR maps, curved fronds & golden-hour uSunTranslucency
  const wbSrc = fs.readFileSync(path.resolve('src/world/WorldBuilder.js'), 'utf8');
  assert.ok(wbSrc.includes('createPalmBarkTextures'), 'Expected createPalmBarkTextures on palm trunks');
  assert.ok(wbSrc.includes('createCurvedPalmFrondGeometry'), 'Expected sculpted curved palm frond geometry');
  assert.ok(wbSrc.includes('uSunTranslucency.value = goldenHour'), 'Expected dynamic golden-hour subsurface translucency');
});

test('Mako character upgrade: 4 outfit PBR profiles, joint caps, wetness gloss fix, weapon sling strap, contact shadow scaling, MOVEMENT_CONFIG.feel bounds, and finite foot-plant stride', async () => {
  const THREE = await import('three');
  const {
    makeHumanoid,
    applyOutfitToHumanoid,
    updateHumanoidWetness,
    updateContactShadowHeight,
    attachWeaponToHumanoid,
    characterOutfitCatalog,
  } = await import('../src/actors/CharacterModel.js');
  const { CharacterController } = await import('../src/actors/CharacterController.js');
  const { MOVEMENT_CONFIG, mergeMovementConfig } = await import('../src/data/movement-config.js');
  const { CameraController } = await import('../src/engine/CameraController.js');

  // 1. MOVEMENT_CONFIG.feel bounds & merge preservation
  assert.ok(MOVEMENT_CONFIG.feel);
  assert.ok(MOVEMENT_CONFIG.feel.leanMaxRad > 0 && MOVEMENT_CONFIG.feel.leanMaxRad <= 0.35);
  assert.ok(MOVEMENT_CONFIG.feel.exhaustedSpeedMult >= 0.5 && MOVEMENT_CONFIG.feel.exhaustedSpeedMult < 1);
  assert.ok(MOVEMENT_CONFIG.feel.sprintFovKick > 0 && MOVEMENT_CONFIG.feel.footBobAmp > 0);
  const merged = mergeMovementConfig({ feel: { sprintFovKick: 7 } });
  assert.equal(merged.feel.sprintFovKick, 7);
  assert.equal(merged.feel.dodgeFovKick, MOVEMENT_CONFIG.feel.dodgeFovKick);

  // 2. All 4 outfits build cleanly with joint caps, distinct roughness, and no NaN scales
  const roughByOutfit = {};
  for (const def of characterOutfitCatalog) {
    const h = makeHumanoid(def.id, 'face.default', true);
    assert.ok(h.userData.rig?.hips && h.userData.rig?.chest && h.userData.rightHandSocket);
    assert.ok(h.userData.outfitMeshes?.armLParts?.elbowCap);
    assert.ok(h.userData.outfitMeshes?.armRParts?.elbowCap);
    assert.ok(h.userData.outfitMeshes?.legLParts?.hipCap);
    assert.ok(h.userData.outfitMeshes?.legRParts?.knee);
    assert.ok(h.userData.outfitMeshes?.chainMesh);
    assert.ok(h.userData.outfitMeshes?.backSlingStrap);
    h.traverse((obj) => {
      assert.ok(Number.isFinite(obj.scale.x) && Number.isFinite(obj.scale.y) && Number.isFinite(obj.scale.z));
    });
    roughByOutfit[def.silhouette] = h.userData.materials.mat_outer.roughness;
  }
  assert.ok(roughByOutfit.linen > roughByOutfit.blazer);
  assert.ok(roughByOutfit.blazer > roughByOutfit.bomber);
  assert.ok(roughByOutfit.bomber > roughByOutfit.windbreaker);

  // 3. Wetness lowers roughness (glossier streetlight pickup in storms) & dries back
  const mako = makeHumanoid('outfit.jacket', 'face.default', true);
  const dryRough = mako.userData.materials.mat_outer.roughness;
  const dryColorHex = mako.userData.materials.mat_outer.color.getHex();
  for (let i = 0; i < 40; i++) updateHumanoidWetness(mako, 0.05, true, false);
  assert.ok(mako.userData.materials.mat_outer.roughness < dryRough, 'Wet jacket must become glossier (lower roughness)');
  assert.notEqual(mako.userData.materials.mat_outer.color.getHex(), dryColorHex, 'Wet jacket should darken slightly');
  applyOutfitToHumanoid(mako, 'outfit.velvet');
  assert.equal(mako.userData.outfitId, 'outfit.velvet');

  // 4. Weapon attachment anchors & back-slung strap visibility
  const pistol = attachWeaponToHumanoid(mako, 'weapon.service-pistol');
  assert.ok(pistol && pistol.userData.muzzleMarker);
  assert.equal(mako.userData.outfitMeshes.backSlingStrap.visible, false);
  const rifle = attachWeaponToHumanoid(mako, 'weapon.assault-rifle');
  assert.ok(rifle && Number.isFinite(rifle.userData.muzzleLocal.z));
  assert.equal(mako.userData.outfitMeshes.backSlingStrap.visible, true);
  attachWeaponToHumanoid(mako, 'weapon.bare-hands');
  assert.equal(mako.userData.outfitMeshes.backSlingStrap.visible, false);

  // 5. Contact shadow widens with jump height
  const baseScaleX = mako.userData.contactShadow.scale.x;
  updateContactShadowHeight(mako, 2.0);
  assert.ok(mako.userData.contactShadow.scale.x > baseScaleX);

  // 6. CharacterController stride phase stays finite (no refSpeed NaN bug) + Camera sprint FOV kick
  const wb = { collidesWithBuildings: () => false, groundHeightAt: () => 0, getWaterDepthAt: () => 0 };
  const cc = new CharacterController(mako, wb, null, null);
  const sprintInput = {
    moveAxes: (out) => { out.forward = 1; out.right = 0.25; return out; },
    walkHeld: () => false,
    sprintHeld: () => true,
    brakeHeld: () => false,
  };
  for (let i = 0; i < 20; i++) cc.update(1 / 60, sprintInput, 0);
  assert.ok(Number.isFinite(cc._footPlantPhase) && cc._footPlantPhase > 0, '_footPlantPhase must remain finite');
  assert.ok(Number.isFinite(cc.state.leanRoll) && Number.isFinite(cc.state.leanPitch));
  assert.ok(Number.isFinite(cc.state.footBobOffset));

  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.2, 400);
  const camCtrl = new CameraController(cam, { pointerLocked: false, mouseIdleTime: 99 }, wb);
  const baseFov = cam.fov;
  for (let i = 0; i < 20; i++) camCtrl.update(1 / 60, new THREE.Vector3(), 0, 10, { sprinting: true, footBob: 0.03 });
  assert.ok(cam.fov > baseFov + 1.0, 'Sprinting on foot should expand camera FOV');
});

test('Seamless multi-modal transitions: overhead clearance, prone chain, vault, fall damage, swim/dock climb, hijack pull-out, slide-across, empty-car coast, boat/plane boarding, and prompt glyphs', async () => {
  const { makeHumanoid } = await import('../src/actors/CharacterModel.js');
  const {
    CharacterController,
    VehicleController,
    makeCar,
    updateVehicleDoorPivot,
  } = await import('../src/actors/CharacterController.js');
  const { VehicleMountSequence } = await import('../src/actors/VehicleMountSequence.js');
  const { BoatController, makeBoat, resolveBoatExitPosition } = await import('../src/actors/BoatController.js');
  const { AircraftController, makePlane } = await import('../src/actors/AircraftController.js');
  const { promptActionForLabel } = await import('../src/ui/prompt-key.js');
  const { WORLD_BOUNDS } = await import('../src/data/world-bounds.js');

  const idleInput = (overrides = {}) => ({
    moveAxes: (out) => { out.forward = 0; out.right = 0; return out; },
    walkHeld: () => false,
    sprintHeld: () => false,
    brakeHeld: () => false,
    crouchHeld: () => false,
    proneHeld: () => false,
    jumpPressed: () => false,
    ...overrides,
  });

  // 1. Overhead clearance holds crouch under a low ceiling; prone Z chains prone -> crouch -> stand
  let ceilingY = 1.15;
  const wbLow = {
    collidesWithBuildings: () => false,
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
    getCeilingHeightAt: () => ceilingY,
  };
  const mako = makeHumanoid('outfit.linen', 'face.default', true);
  const cc = new CharacterController(mako, wbLow, null, null);
  cc.crouch = true;
  cc.grounded = true;
  cc.update(1 / 60, idleInput(), 0);
  assert.equal(cc.crouch, true, 'Must stay crouched under low ceiling');
  ceilingY = 10;
  assert.equal(cc.hasOverheadClearance(cc.mesh.position, 1.75), true);
  cc.prone = true;
  cc.crouch = true;
  cc.update(1 / 60, idleInput({ proneHeld: () => true }), 0);
  assert.equal(cc.prone, false, 'Prone toggle from prone should exit prone');
  assert.equal(cc.crouch, true, 'Prone toggle from prone should chain into crouch');

  // 2. Wall-safe dodgeRoll refuses rolling straight into a wall
  const wbWall = {
    collidesWithBuildings: (pos) => pos.z > 0.4,
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
  };
  const ccWall = new CharacterController(makeHumanoid('outfit.jacket', 'face.default', true), wbWall, null, null);
  ccWall.mesh.position.set(0, 0, 0.1);
  assert.equal(ccWall.dodgeRoll(0, 1, 0), false, 'dodgeRoll must not launch directly into a close wall');

  // 3. Auto-vault on jump near a low barrier + height-scaled landing & rooftop fall damage (waived in water)
  const wbVault = {
    collidesWithBuildings: () => false,
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
    getMovementAffordances: () => [{
      id: 'test-barrier',
      type: 'vault',
      x: 0,
      z: 1.0,
      hx: 1.4,
      hz: 0.35,
      height: 0.9,
    }],
  };
  const ccVault = new CharacterController(makeHumanoid('outfit.bomber', 'face.default', true), wbVault, null, null);
  ccVault.mesh.position.set(0, 0, 0);
  ccVault.update(1 / 60, idleInput({
    brakeHeld: () => true,
    moveAxes: (out) => { out.forward = 1; out.right = 0; return out; },
  }), 0);
  assert.equal(ccVault.state.traversalType, 'vault', 'Pressing jump near a vault affordance should auto-vault');

  // Fall damage & landingKind on dry ground
  const ccFall = new CharacterController(makeHumanoid('outfit.velvet', 'face.default', true), {
    collidesWithBuildings: () => false,
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
  }, null, null);
  ccFall.grounded = false;
  ccFall.mesh.position.y = 0.05;
  ccFall.verticalVel = -19.5;
  ccFall.update(1 / 60, idleInput(), 0);
  assert.equal(ccFall.state.landingKind, 'heavy');
  assert.ok(ccFall.state.lastFallDamage > 0, 'High dry rooftop drop should apply fall damage');

  // Same drop into deep water waives fall damage & enables CLIMB DOCK
  const ccWater = new CharacterController(makeHumanoid('outfit.velvet', 'face.default', true), {
    collidesWithBuildings: () => false,
    groundHeightAt: () => 0,
    getWaterDepthAt: (x) => (x < 1.0 ? 2.0 : 0.1),
  }, null, null);
  ccWater.mesh.position.set(0, 0.05, 0);
  ccWater.grounded = false;
  ccWater.verticalVel = -20;
  ccWater.update(1 / 60, idleInput(), 0);
  assert.equal(ccWater.state.lastFallDamage, 0, 'Water landing should waive fall damage');
  assert.equal(ccWater.state.swimming, true);
  assert.equal(ccWater.state.swimState, 'tread');
  const climbTarget = ccWater.findDockClimbTarget(ccWater.mesh.position);
  assert.ok(climbTarget && climbTarget.label === 'CLIMB DOCK', 'Should find nearby dry dock edge from water');
  assert.equal(ccWater.climbOutOfWater(), true);
  assert.equal(ccWater.state.traversalType, 'climb');
  assert.equal(ccWater.state.swimState, 'dry');

  // 4. VehicleMountSequence: slide-across fallback, hijack pullOutTriggered, gunwale/wing-step, cancelExit
  const wbDriverBlocked = {
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
    collidesWithBuildings: (pos) => pos.x < -0.5,
  };
  const seqSlide = new VehicleMountSequence(wbDriverBlocked, null);
  seqSlide.beginEntry({
    defId: 'vehicle.coupe',
    kind: 'car',
    mesh: { position: { x: 0, y: 0, z: 0 } },
    pos: { x: 0, y: 0, z: 0 },
    yaw: 0,
    now: 0,
    occupied: true,
  });
  assert.equal(seqSlide.entry.doorSide, 'passenger');
  assert.equal(seqSlide.entry.slideAcross, true);
  const hijackStep = seqSlide.updateEntry(0.016, seqSlide.entry.duration * 0.5, false);
  assert.equal(hijackStep.pullOutTriggered, true, 'Hijack must trigger physical NPC pull-out when door opens');

  const seqPlane = new VehicleMountSequence(null, null);
  seqPlane.beginEntry({ defId: 'aircraft.sunbird', kind: 'plane', pos: { x: 0, y: 0, z: 0 }, yaw: 0, now: 0 });
  assert.equal(seqPlane.entry.style, 'wing-step');
  const pOut = seqPlane.updateEntry(0.016, 0.25, false);
  assert.ok(pOut.propSpinFactor > 0, 'Sunbird boarding should smoothly ramp propSpinFactor');
  seqPlane.cancelEntry();
  seqPlane.beginExit({ defId: 'aircraft.sunbird', kind: 'plane', yaw: 0, speed: 0, now: 0 });
  assert.equal(seqPlane.isExitActive(), true);
  assert.equal(seqPlane.cancelExit(), true);
  assert.equal(seqPlane.isAnyActive(), false);

  // 5. VehicleController: ignition delay ('starting' -> 'idle'), empty-car coasting, door pivot helper
  const carMesh = makeCar('vehicle.coupe', 0xff3fa4);
  const vc = new VehicleController(carMesh, { collidesWithBuildings: () => false, groundHeightAt: () => 0 }, null, null);
  vc.setEngine(true, 0.28);
  assert.equal(vc.state.engineState, 'starting');
  assert.equal(vc.state.engineOn, false);
  carMesh.userData.playerInCar = true;
  for (let i = 0; i < 25; i++) vc.update(1 / 60, { throttleHeld: () => false, reverseHeld: () => false, steerInput: () => 0, brakeHeld: () => false });
  assert.equal(vc.state.engineOn, true);
  assert.equal(vc.state.engineState, 'idle');

  // Empty-car coasting (never stops dead on bailout)
  carMesh.userData.playerInCar = false;
  carMesh.position.set(0, 0, 0);
  vc.velVec.set(0, 0, 12);
  vc.update(1 / 60, { throttleHeld: () => false, reverseHeld: () => false, steerInput: () => 0, brakeHeld: () => false });
  assert.ok(carMesh.position.z > 0.1, 'Empty car must coast forward under momentum');
  assert.ok(vc.velVec.z < 12 && vc.velVec.z > 0, 'Empty car must decelerate via real drag');

  // Standalone door pivot animation before mounting
  carMesh.userData.doorTargetAngle = 1.1;
  updateVehicleDoorPivot(carMesh, 0.1);
  assert.ok(carMesh.userData.doorAngle > 0, 'updateVehicleDoorPivot should animate parked vehicle door hinge');

  // 6. BoatController throttleRamp, empty-boat coast, & WORLD_BOUNDS water exit
  const boat = new BoatController(makeBoat(), { isBoatLaunchAt: () => null, groundHeightAt: () => 0 });
  boat.state.active = true;
  boat.update(1 / 60, { throttleHeld: () => true, reverseHeld: () => false, steerInput: () => 0, brakeHeld: () => false }, 0);
  assert.ok(boat.state.throttleRamp > 0, 'Boat throttle should ramp smoothly');
  const openWaterExit = resolveBoatExitPosition({ x: -180, z: 0 });
  assert.equal(openWaterExit.zone, 'water');
  assert.ok(openWaterExit.x >= WORLD_BOUNDS.minX && openWaterExit.x <= WORLD_BOUNDS.maxX);
  const villaExit = resolveBoatExitPosition({ x: -174, z: 36 });
  assert.equal(villaExit.zone, 'coral-villa-dock');
  const dockExit = resolveBoatExitPosition({ x: -132, z: 0 });
  assert.equal(dockExit.zone, 'mainland');

  // 7. AircraftController cabin door pivot, canBoard(), isSafeExit(), propSpinFactor
  const planeMesh = makePlane();
  assert.ok(planeMesh.userData.driverDoorPivot?.name === 'sunbird_cabin_door');
  const ac = new AircraftController(planeMesh, { groundHeightAt: () => 0, collidesWithBuildings: () => false });
  assert.equal(ac.canBoard(), true);
  assert.equal(ac.isSafeExit(), true);
  ac.state.velocity = 14;
  assert.equal(ac.canBoard(), false);
  assert.equal(ac.isSafeExit(), false);
  ac.setActive(true);
  ac.update(0.05, { aircraftThrottleAxis: () => 0, aircraftBankAxis: () => 0, aircraftYawAxis: () => 0, aircraftPitchAxis: () => 0 });
  assert.ok(ac.state.propSpinFactor > 0, 'Aircraft propSpinFactor should spin up when active');

  // 8. promptActionForLabel covers all contextual multi-modal action labels
  for (const [label, expected] of [
    ['ENTER COUPE', 'vehicle'],
    ['HIJACK SEDAN', 'vehicle'],
    ['MOUNT MOTORCYCLE', 'vehicle'],
    ['MOUNT GOLF CART', 'vehicle'],
    ['BOARD SPEEDBOAT', 'vehicle'],
    ['BOARD SUNBIRD', 'vehicle'],
    ['BAIL OUT', 'vehicle'],
    ['CLIMB DOCK', 'interact'],
  ]) {
    assert.equal(promptActionForLabel(label), expected, `Label "${label}" should map to "${expected}"`);
  }
});

test('132: Laptop keyboard & trackpad controls, focus guards, context separation, and grouped controls UI', async () => {
  const { readFileSync } = await import('node:fs');
  const { InputManager, DEFAULT_KEYBINDINGS, isTextEntryFocused } = await import('../src/app/InputManager.js');
  const { BoatController, makeBoat } = await import('../src/actors/BoatController.js');
  const { AircraftController, makePlane } = await import('../src/actors/AircraftController.js');
  const { CombatSystem } = await import('../src/gameplay/combat/CombatSystem.js');
  const { buildControlsCardGroups, buildControlsCardRows } = await import('../src/ui/settings/SettingsSystem.js');

  // 1. Default laptop-safe key map (no P/F9, C/F2, H/Shift+H, [/]/B conflicts)
  assert.equal(DEFAULT_KEYBINDINGS.aim_guard, 'KeyI');
  assert.equal(DEFAULT_KEYBINDINGS.weapon_prev, 'BracketLeft');
  assert.equal(DEFAULT_KEYBINDINGS.weapon_next, 'BracketRight');
  assert.equal(DEFAULT_KEYBINDINGS.camera_look_left, 'Comma');
  assert.equal(DEFAULT_KEYBINDINGS.camera_look_right, 'Period');
  assert.equal(DEFAULT_KEYBINDINGS.quick_save, 'F9');
  assert.equal(DEFAULT_KEYBINDINGS.crouch, 'KeyC');
  assert.equal(DEFAULT_KEYBINDINGS.radio, 'KeyB');
  assert.equal(DEFAULT_KEYBINDINGS.gps_pulse, 'Tab');

  // 2. Text-entry focus guard ignores gameplay keys and skips preventDefault
  assert.equal(isTextEntryFocused({ tagName: 'INPUT', type: 'text' }), true);
  assert.equal(isTextEntryFocused({ tagName: 'TEXTAREA' }), true);
  assert.equal(isTextEntryFocused({ tagName: 'SELECT' }), true);
  assert.equal(isTextEntryFocused({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isTextEntryFocused({ tagName: 'CANVAS' }), false);
  assert.equal(isTextEntryFocused(null), false);

  const inp = new InputManager({});
  inp.setGameActive(true);
  let prevented = false;
  inp._onKeyDown({ code: 'KeyX', target: { tagName: 'INPUT', type: 'text' }, preventDefault() { prevented = true; } });
  inp._onKeyDown({ code: 'Space', target: { tagName: 'INPUT', type: 'text' }, preventDefault() { prevented = true; } });
  assert.equal(inp.walkToggled, false, 'Typing X in an input must not toggle walk');
  assert.equal(inp.keys.Space, undefined, 'Typing Space in an input must not be captured as held key');
  assert.equal(prevented, false, 'Typing Space in an input must not call preventDefault');

  // Gameplay Space prevents default when active and not typing
  inp._onKeyDown({ code: 'Space', target: { tagName: 'CANVAS' }, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(inp.keys.Space, true);
  inp.clearHeldKeys();
  assert.equal(Boolean(inp.keys.Space), false, 'clearHeldKeys must release held keys');

  // 3. Keyboard camera yaw look (, / .) & aimGuardHeld (I)
  inp.keys.Comma = true;
  assert.equal(inp.cameraLookYawAxis(), -1);
  inp.keys.Comma = false;
  inp.keys.Period = true;
  assert.equal(inp.cameraLookYawAxis(), 1);
  inp.keys.Period = false;
  inp.keys.KeyI = true;
  assert.equal(inp.aimGuardHeld(), true);
  inp.keys.KeyI = false;

  // 4. Aircraft throttle vs pitch separation & strict Q/E rudder isolation
  inp.setAircraftControls({ pitchOnWASD: true });
  inp.keys.KeyW = true;
  assert.equal(inp.aircraftThrottleAxis(), 0, 'When W/S pitches, W must not also apply throttle');
  assert.ok(inp.aircraftPitchAxis() !== 0, 'When W/S pitches, W should pitch');
  inp.keys.KeyW = false;
  inp.setAircraftControls({ pitchOnWASD: false });
  inp.keys.KeyW = true;
  assert.equal(inp.aircraftThrottleAxis(), 1, 'When arrows pitch, W applies throttle');
  inp.keys.KeyW = false;
  inp.setKeybinding('weapon_swap', 'KeyR');
  inp.keys.KeyR = true;
  assert.equal(inp.aircraftYawAxis(), 0, 'Rebinding weapon_swap must not leak into aircraft yaw');
  inp.keys.KeyR = false;
  inp.keys.KeyQ = true;
  assert.equal(inp.aircraftYawAxis(), -1);
  inp.keys.KeyQ = false;

  // 5. Boat Shift turbo trim
  const boatNormal = new BoatController(makeBoat(), { isBoatLaunchAt: () => null, groundHeightAt: () => 0 });
  const boatBoost = new BoatController(makeBoat(), { isBoatLaunchAt: () => null, groundHeightAt: () => 0 });
  boatNormal.state.active = true;
  boatBoost.state.active = true;
  for (let i = 0; i < 60; i++) {
    boatNormal.update(1 / 60, { throttleHeld: () => true, reverseHeld: () => false, steerInput: () => 0, brakeHeld: () => false, boostHeld: () => false }, 0);
    boatBoost.update(1 / 60, { throttleHeld: () => true, reverseHeld: () => false, steerInput: () => 0, brakeHeld: () => false, boostHeld: () => true }, 0);
  }
  assert.equal(boatBoost.state.turboTrim, true);
  assert.equal(boatNormal.state.turboTrim, false);
  assert.ok(boatBoost.state.velocity > boatNormal.state.velocity, 'Shift turbo trim should increase boat speed');

  // 6. Aircraft Space auto-level smoothly dampens pitch and bank
  const ac = new AircraftController(makePlane(), { groundHeightAt: () => 0, collidesWithBuildings: () => false });
  ac.setActive(true);
  ac.state.airborne = true;
  ac.state.velocity = 30;
  ac.state.pitch = 0.25;
  ac.state.bank = 0.45;
  for (let i = 0; i < 30; i++) {
    ac.update(1 / 60, {
      aircraftThrottleAxis: () => 0,
      aircraftBankAxis: () => 0,
      aircraftYawAxis: () => 0,
      aircraftPitchAxis: () => 0,
      flightAutoLevelHeld: () => true,
    });
  }
  assert.ok(Math.abs(ac.state.pitch) < 0.12, `Expected auto-level to flatten pitch, got ${ac.state.pitch}`);
  assert.ok(Math.abs(ac.state.bank) < 0.12, `Expected auto-level to flatten bank, got ${ac.state.bank}`);

  // 7. CombatSystem directional weapon cycling ([ / ]) & guards
  const { equipmentCatalog } = await import('../src/data/combat/equipment-catalog.js');
  const prevOwned = Object.fromEntries(Object.entries(equipmentCatalog.weapons).map(([k, w]) => [k, Boolean(w.owned)]));
  const combat = new CombatSystem({
    playerState: { inVehicle: false, inBoat: false, inPlane: false },
    input: new InputManager({}),
    hud: { toast() {}, updateWeapon() {}, update() {} },
    combatState: {},
    running: true,
    paused: false,
  });
  try {
    const ids = Object.keys(equipmentCatalog.weapons);
    assert.ok(ids.length >= 2, 'equipmentCatalog must have at least 2 weapons');
    equipmentCatalog.weapons[ids[0]].owned = true;
    equipmentCatalog.weapons[ids[1]].owned = true;
    combat.weaponId = ids[0];
    combat.cycleWeapon(1);
    assert.equal(combat.weaponId, ids[1], 'cycleWeapon(1) should advance to next owned weapon');
    combat.cycleWeapon(-1);
    assert.equal(combat.weaponId, ids[0], 'cycleWeapon(-1) should cycle back to previous owned weapon');
    // Text input and inPlane guards in _onKeyDown must block cycling
    combat._onKeyDown({ code: 'BracketRight', target: { tagName: 'INPUT', type: 'text' }, repeat: false });
    assert.equal(combat.weaponId, ids[0], 'CombatSystem must ignore weapon cycle while typing');
    combat.app.playerState.inPlane = true;
    combat._onKeyDown({ code: 'BracketRight', target: { tagName: 'CANVAS' }, repeat: false });
    assert.equal(combat.weaponId, ids[0], 'CombatSystem must ignore weapon cycle while flying Sunbird');
  } finally {
    for (const [k, wasOwned] of Object.entries(prevOwned)) {
      if (equipmentCatalog.weapons[k]) equipmentCatalog.weapons[k].owned = wasOwned;
    }
  }

  // 8. Grouped controls card UI reflects remapped bindings and preserves legacy 10-row helper
  const customInput = new InputManager({});
  customInput.setKeybinding('aim_guard', 'KeyU');
  customInput.setKeybinding('radio', 'KeyJ');
  const groups = buildControlsCardGroups(customInput);
  assert.equal(groups.length, 6);
  assert.deepEqual(groups.map((g) => g.id), ['onFoot', 'combat', 'landVehicle', 'boat', 'seaplane', 'system']);
  const combatGroup = groups.find((g) => g.id === 'combat');
  assert.ok(combatGroup.rows.some((r) => r.key.includes('U')), 'Combat group must reflect remapped aim_guard');
  assert.equal(buildControlsCardRows(customInput).length, 10, 'Legacy buildControlsCardRows contract preserved');

  // 9. GameApp.ts source invariants: C is no longer hijacked by Career, F2 opens Career, BracketRight not bound to radio
  const appSrc = readFileSync(new URL('../src/app/GameApp.ts', import.meta.url), 'utf8');
  assert.ok(!appSrc.includes("e.code === 'KeyC' && this.running"), 'KeyC must stay free for crouch');
  assert.ok(appSrc.includes("e.code === 'F2' && this.running"), 'Career modal should open on F2');
  assert.ok(appSrc.includes("e.shiftKey && e.code === 'KeyH'"), 'Stunt replay should use Shift+H so H horn never double-fires');
  assert.ok(!appSrc.includes("e.code === 'BracketRight'"), 'BracketRight must not cycle radio');
  assert.ok(appSrc.includes("isTextEntryFocused(e.target)"), 'GameApp keydown must ignore text inputs');
  assert.ok(appSrc.includes("this.touchControls?.isPressed?.('rudder-left')"), 'Plane loop must not reference out-of-scope tc');
});

test('133: Mobile touch controls 5-context layouts, modal auto-hide, arrows steering, haptics, bailout guard, and WeaponWheel drag', async () => {
  const { readFileSync } = await import('node:fs');
  const { TouchControls, TOUCH_MODES } = await import('../src/ui/TouchControls.js');
  const { WeaponWheel } = await import('../src/ui/WeaponWheel.js');

  assert.deepEqual([...TOUCH_MODES], ['on-foot', 'swimming', 'vehicle', 'boat', 'plane', 'hidden-in-modal']);

  const makeClassList = () => {
    const s = new Set();
    return {
      _s: s,
      add(c) { s.add(c); },
      remove(c) { s.delete(c); },
      toggle(c, on) { if (on === undefined) { if (s.has(c)) s.delete(c); else s.add(c); return s.has(c); } if (on) s.add(c); else s.delete(c); return on; },
      contains(c) { return s.has(c); },
    };
  };

  const makeGroup = (modeAttr) => ({
    _modeAttr: modeAttr,
    classList: makeClassList(),
    getAttribute(name) { return name === 'data-mode' ? this._modeAttr : null; },
  });

  const groups = ['on-foot', 'swimming', 'vehicle', 'boat', 'plane'].map(makeGroup);
  const makeBtn = (action, ctx = null) => {
    const handlers = new Map();
    const ring = { style: {} };
    const classList = makeClassList();
    if (ctx) classList.add('hidden');
    return {
      action,
      ctx,
      classList,
      style: {},
      setPointerCapture() {},
      querySelector(sel) { return sel === '.cd-ring-fill' ? ring : null; },
      _ring: ring,
      addEventListener(evt, fn) { if (!handlers.has(evt)) handlers.set(evt, []); handlers.get(evt).push(fn); },
      removeEventListener(evt, fn) { const a = handlers.get(evt); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
      _fire(evt, e) { (handlers.get(evt) || []).forEach((f) => f(e)); },
    };
  };
  const btns = [
    makeBtn('attack'), makeBtn('aim'), makeBtn('dodge'), makeBtn('boost'),
    makeBtn('steer-left'), makeBtn('steer-right'), makeBtn('weapon'),
    makeBtn('vehicle', 'vehicle'), makeBtn('interact', 'interact'),
    makeBtn('reload', 'reload'), makeBtn('interact', 'dock'),
  ];
  const root = {
    style: {},
    classList: makeClassList(),
    querySelector(sel) {
      if (sel === '#touch-joystick') return { style: {}, classList: makeClassList(), addEventListener() {}, removeEventListener() {}, setPointerCapture() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; } };
      if (sel === '#touch-joystick-knob') return { style: {} };
      if (sel === '#touch-look-zone') return { addEventListener() {}, removeEventListener() {}, setPointerCapture() {} };
      if (sel === '#touch-plane-throttle') return { value: '0', addEventListener() {}, removeEventListener() {} };
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '.touch-buttons') return groups;
      if (sel.startsWith('[data-context="')) {
        const ctx = sel.match(/data-context="([^"]+)"/)[1];
        return btns.filter((b) => b.ctx === ctx);
      }
      if (sel.startsWith('[data-touch="')) {
        const a = sel.match(/data-touch="([^"]+)"/)[1];
        return btns.filter((b) => b.action === a);
      }
      if (sel === '.touch-btn.active, .touch-pill.active') return btns.filter((b) => b.classList.contains('active'));
      return [];
    },
  };

  const vibCalls = [];
  const origNav = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {
    value: { ...origNav, vibrate: (ms) => vibCalls.push(ms) },
    configurable: true,
  });

  try {
    const tc = new TouchControls(root);
    // 1. Display mode 'always' vs 'off' vs hidden-in-modal
    tc.setDisplayMode('always');
    assert.equal(root.classList.contains('hidden'), false);
    tc.setMode('hidden-in-modal');
    tc.refreshVisibility(true);
    assert.equal(root.classList.contains('hidden'), true);
    tc.setMode('on-foot');
    tc.refreshVisibility(false);
    assert.equal(root.classList.contains('hidden'), true);
    tc.refreshVisibility(true);
    assert.equal(root.classList.contains('hidden'), false);
    tc.setDisplayMode('off');
    assert.equal(root.classList.contains('hidden'), true);
    tc.setDisplayMode('always');

    // 2. Context switching across all 5 states
    for (const m of ['on-foot', 'swimming', 'vehicle', 'boat', 'plane']) {
      tc.setMode(m);
      assert.ok(root.classList.contains(`mode-${m}`));
      for (const g of groups) {
        assert.equal(g.classList.contains('hidden'), g._modeAttr !== m, `Group ${g._modeAttr} visibility mismatch in mode ${m}`);
      }
    }

    // 3. Scale compensation keeps root inside viewport while preserving transform
    tc.applySettings({ touchScale: 120, touchSteerMode: 'arrows', touchHaptics: false });
    assert.equal(root.style.transform, 'scale(1.20)');
    assert.equal(root.style.width, '83.333%');
    assert.ok(root.classList.contains('steer-arrows'));

    // 4. Haptics toggle suppresses vibration when off
    tc.setMode('vehicle');
    const steerL = btns.find((b) => b.action === 'steer-left');
    const steerR = btns.find((b) => b.action === 'steer-right');
    steerL._fire('pointerdown', { pointerId: 21, preventDefault() {} });
    assert.equal(vibCalls.length, 0, 'touchHaptics: false must suppress vibrate');
    assert.equal(tc.getSteer(), -1);
    steerR._fire('pointerdown', { pointerId: 22, preventDefault() {} });
    assert.equal(tc.getSteer(), 0, 'Holding both steering arrows should net 0');
    steerL._fire('pointerup', { pointerId: 21 });
    assert.equal(tc.getSteer(), 1);
    steerR._fire('pointercancel', { pointerId: 22 });
    assert.equal(tc.getSteer(), 0, 'pointercancel must release steering cleanly');

    // 5. Plane bailout double-tap guard at altitude
    assert.equal(tc.confirmPlaneBailout(0, 1000).confirmed, true, 'Ground/water exit is immediate');
    assert.equal(tc.confirmPlaneBailout(45, 2000).confirmed, false, 'First tap at altitude should arm only');
    assert.equal(tc.confirmPlaneBailout(45, 2400).confirmed, true, 'Second tap within 900ms confirms bailout');

    // 6. Contextual visibility & cooldown ring updates
    tc.setContextualVisibility({ nearVehicle: true, nearInteractable: false, canReload: true, nearDock: true });
    assert.equal(btns.find((b) => b.ctx === 'vehicle').classList.contains('hidden'), false);
    assert.equal(btns.find((b) => b.ctx === 'interact').classList.contains('hidden'), true);
    assert.equal(btns.find((b) => b.ctx === 'reload').classList.contains('hidden'), false);
    assert.equal(btns.find((b) => b.ctx === 'dock').classList.contains('hidden'), false);
    tc.setCooldowns({ dodge: 0.5, parry: 0, boost: 1 });
    assert.equal(btns.find((b) => b.action === 'dodge').classList.contains('on-cooldown'), true);
    assert.equal(btns.find((b) => b.action === 'aim').classList.contains('on-cooldown'), false);
    assert.equal(btns.find((b) => b.action === 'boost')._ring.style.opacity, '1');

    // 7. WeaponWheel touch hold-and-drag equips on release & cancels on cancel
    let lastScale = 1;
    let equipped = 'weapon.bare-hands';
    const wheel = new WeaponWheel({}, {
      getOwnedWeaponIds: () => ['weapon.bare-hands', 'weapon.service-pistol', 'weapon.compact-smg'],
      getWeaponId: () => equipped,
      setWeapon: (id) => { equipped = id; },
    }, null, { onTimeScaleChange: (s) => { lastScale = s; } });
    assert.equal(wheel.handleTouchDragStart(195, 422, 77), true);
    assert.equal(wheel.isOpen(), true);
    assert.equal(lastScale, 0.35);
    wheel.handleTouchDragMove(350, 422, 77); // drag right onto another wedge
    wheel.handleTouchDragEnd(77, false); // cancelled -> should NOT equip
    assert.equal(wheel.isOpen(), false);
    assert.equal(lastScale, 1.0);
    assert.equal(equipped, 'weapon.bare-hands');

    // 8. Verify CSS has NO backdrop-filter and uses env(safe-area-inset-*)
    const cssSrc = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
    assert.ok(!cssSrc.includes('backdrop-filter'), 'src/style.css must stay free of backdrop-filter');
    assert.ok(cssSrc.includes('env(safe-area-inset-left'), 'Touch CSS must use standard safe-area-inset-*');
    assert.ok(cssSrc.includes('env(safe-area-inset-bottom'), 'Touch CSS must use standard safe-area-inset-bottom');

    tc.dispose();
  } finally {
    Object.defineProperty(globalThis, 'navigator', { value: origNav, configurable: true, writable: true });
  }
});

test('134: Animation audit, 66 normalized clips, events, 2-bone IK, AnimationGraph LOD, NPC poses & gator/guard animation', async () => {
  const { makeHumanoid, REQUIRED_CHARACTER_CLIPS } = await import('../src/actors/CharacterModel.js');
  const {
    CLIP,
    CLIP_EVENTS,
    UPPER_BODY_BONES,
    buildProceduralAnimationClips,
    getReloadClipForWeapon,
    validateClipRegistry,
  } = await import('../src/actors/anim-clips.js');
  const { CharacterAnimator } = await import('../src/actors/CharacterAnimator.js');
  const { AnimationGraph } = await import('../src/actors/AnimationGraph.js');
  const { PedestrianAI } = await import('../src/actors/PedestrianAI.js');
  const { WorldLoopController } = await import('../src/app/WorldLoopController.js');
  const THREE = await import('three');

  // 1. All REQUIRED_CHARACTER_CLIPS + all expanded CLIP entries exist and pass full audit (finite + normalized quaternions)
  const clips = buildProceduralAnimationClips();
  for (const req of REQUIRED_CHARACTER_CLIPS) {
    assert.ok(clips[req], `Missing required clip: ${req}`);
  }
  const issues = validateClipRegistry(clips);
  assert.deepEqual(issues, [], `Clip registry issues: ${issues.join('; ')}`);

  // 2. Every clip plays with strictly finite bone transforms across slow-mo (0.35x) and stall dt
  const player = makeHumanoid('outfit.default', 'face.default', true);
  const firedEvents = [];
  const animator = new CharacterAnimator(player, {
    groundSampler: (x) => Math.max(0, x * 0.15), // gentle ramp slope for 2-bone IK check
    onEvent: (marker) => firedEvents.push(marker),
  });
  for (const id of Object.keys(CLIP)) {
    animator.setLocomotion(id, 0.12);
    for (const dt of [0, 0.0058, 0.016, 0.25, NaN]) {
      animator.update(dt, 4.0, false, true, false, false, false, false, { weaponId: 'weapon.marksman-rifle' });
    }
    for (const bone of Object.values(player.userData.rig)) {
      if (!bone || !bone.rotation) continue;
      assert.ok(
        Number.isFinite(bone.rotation.x) && Number.isFinite(bone.rotation.y) && Number.isFinite(bone.rotation.z),
        `Non-finite rotation on bone ${bone.name || '?'} during clip ${id}`,
      );
      assert.ok(
        Number.isFinite(bone.position.x) && Number.isFinite(bone.position.y) && Number.isFinite(bone.position.z),
        `Non-finite position on bone ${bone.name || '?'} during clip ${id}`,
      );
    }
  }

  // 3. Upper-body reload archetypes + masking leave legs unobstructed
  assert.equal(getReloadClipForWeapon('weapon.service-pistol'), CLIP.reloadPistol);
  assert.equal(getReloadClipForWeapon('weapon.shotgun'), CLIP.reloadShotgun);
  assert.equal(getReloadClipForWeapon('weapon.assault-rifle'), CLIP.reloadCarbine);
  assert.equal(getReloadClipForWeapon('weapon.launcher'), CLIP.reloadRpg);
  const upperSet = new Set(UPPER_BODY_BONES);
  for (const id of [CLIP.reloadPistol, CLIP.reloadShotgun, CLIP.reloadCarbine, CLIP.reloadRpg, CLIP.drinkColada, CLIP.armorStrap, CLIP.phoneCheck, CLIP.wave]) {
    const act = animator.actions[id];
    assert.ok(act, `Missing action for ${id}`);
    for (const tr of act.getClip().tracks) {
      const node = String(tr.name).split('.')[0];
      assert.ok(upperSet.has(node), `Overlay ${id} must stay masked to upper body, found ${node}`);
    }
  }

  // 4. Footstep events fire strictly while grounded & moving (never airborne, swimming, seated, or standing still)
  firedEvents.length = 0;
  animator.setLocomotion(CLIP.walk, 0.12);
  for (let i = 0; i < 65; i++) {
    animator.update(0.016, 2.5, false, true, false, false, false, false, {});
  }
  const groundedSteps = firedEvents.filter((e) => e === 'footPlantL' || e === 'footPlantR');
  assert.ok(groundedSteps.includes('footPlantL') && groundedSteps.includes('footPlantR'), `Expected L/R foot plants while walking, got: ${groundedSteps}`);

  firedEvents.length = 0;
  for (let i = 0; i < 40; i++) {
    animator.update(0.016, 4.0, false, false, false, true, false, false, {}); // airborne
  }
  for (let i = 0; i < 40; i++) {
    animator.update(0.016, 0.0, false, true, false, false, false, false, {}); // stationary
  }
  for (let i = 0; i < 40; i++) {
    animator.update(0.016, 3.0, false, true, false, false, false, false, { swimming: true }); // swimming
  }
  for (let i = 0; i < 40; i++) {
    animator.update(0.016, 8.0, false, true, false, false, false, true, {}); // in vehicle
  }
  const invalidSteps = firedEvents.filter((e) => e === 'footPlantL' || e === 'footPlantR');
  assert.equal(invalidSteps.length, 0, `Footsteps must never fire while airborne/stationary/swimming/inVehicle, got: ${invalidSteps}`);

  // 5. Required event markers exist across CLIP_EVENTS
  const allMarkers = new Set(Object.values(CLIP_EVENTS).flat().map((e) => e.marker));
  for (const m of ['footPlantL', 'footPlantR', 'doorOpen', 'doorClose', 'weaponRelease', 'magOut', 'magIn', 'reloadDone', 'meleeImpact', 'vaultApex']) {
    assert.ok(allMarkers.has(m), `Missing required event marker: ${m}`);
  }

  // 6. Reload & melee events fire strictly once per cycle
  firedEvents.length = 0;
  animator.triggerReload(0.6, 'weapon.service-pistol');
  for (let i = 0; i < 45; i++) {
    animator.update(0.016, 0, false, true, false, false, false, false, {});
  }
  assert.equal(firedEvents.filter((e) => e === 'magOut').length, 1);
  assert.equal(firedEvents.filter((e) => e === 'magIn').length, 1);
  assert.equal(firedEvents.filter((e) => e === 'reloadDone').length, 1);

  // 7. Slow-mo 0.35x dt updates cleanly & AnimationGraph fixes speed bands + LOD culling (>55m)
  const rig = { legL: { rotation: { x: 0 } }, legR: { rotation: { x: 0 } }, armL: { rotation: { x: 0 } }, armR: { rotation: { x: 0 } }, torso: { rotation: { z: 0 } } };
  const graph = new AnimationGraph(rig);
  graph.setSpeed(2.0, false);
  assert.equal(graph.getState(), 'walk');
  graph.setSpeed(5.5, false);
  assert.equal(graph.getState(), 'jog');
  graph.setSpeed(8.5, false);
  assert.equal(graph.getState(), 'sprint');
  graph.update(0.016 * 0.35, 5.5, 0);
  assert.equal(graph.lodTier, 'near');
  graph.update(0.016, 5.5, 65 * 65);
  assert.equal(graph.lodTier, 'mid');
  graph.update(0.016, 5.5, 110 * 110);
  assert.equal(graph.lodTier, 'far');

  // 8. PedestrianAI poses & knockdown -> getup lifecycle
  const pedAI = new PedestrianAI(null, [], 42);
  pedAI.spawn(12);
  const p0 = pedAI.npcs[0];
  assert.ok(p0.cadence >= 0.8 && p0.cadence <= 1.25);
  assert.equal(pedAI.triggerKnockdown(p0, 0.8), true);
  for (let i = 0; i < 20; i++) pedAI.update(0.05, 43200, p0.position, 0);
  assert.equal(p0.pose, 'getup');
  for (let i = 0; i < 25; i++) pedAI.update(0.05, 43200, p0.position, 0);
  assert.equal(p0.pose, 'flee');

  // 9. WorldLoopController articulated Bayou gators (3-segment tail + jaw-snap telegraph) & mansion guards
  const scene = new THREE.Scene();
  const wlc = new WorldLoopController({ renderer: { scene } });
  wlc.initAmbientLife(scene);
  assert.equal(wlc.gators.length, 6);
  assert.equal(wlc.gators[0].tailSegments.length, 3);
  assert.ok(wlc.gators[0].jawPivot);
  assert.equal(wlc.mansionGuards.length, 4);
  assert.ok(wlc.mansionGuards[0].rifle);

  // Move focus right next to first gator to verify jaw-snap telegraph activates
  const g0 = wlc.gators[0];
  wlc.updateAmbientLife(0.04, new THREE.Vector3(g0.cx, 0, g0.cz));
  assert.equal(g0.state, 'telegraph');
  assert.ok(g0.jawPivot.rotation.x > 0.12);
  wlc.dispose();
  animator.dispose();
});

test('135: World density, 7-district props, breakables, parked fleet, pedestrian archetypes/schedules & Bayou wildlife', async () => {
  const {
    DISTRICT_PROP_SPECS,
    BREAKABLE_PROP_SPECS,
    PARKED_FLEET_SPECS,
    validateWorldPropBounds,
    DistrictPropsAndLandmarks,
  } = await import('../src/world/DistrictPropsAndLandmarks.js');
  const {
    SIDEWALK_GRAPH,
    PEDESTRIAN_ARCHETYPES,
    DISTRICT_CLUSTER_ANCHORS,
    getDistrictPedestrianSchedule,
    PedestrianAI,
  } = await import('../src/actors/PedestrianAI.js');
  const { BAYOU_ZONE } = await import('../src/world/DistrictRegistry.js');
  const { WorldLoopController, computeBayouGatorPos } = await import('../src/app/WorldLoopController.js');

  // 1. All 7 zones populated & zero bounds/door/intersection violations
  const districts = new Set(DISTRICT_PROP_SPECS.map((p) => p.district));
  assert.deepEqual(
    [...districts].sort(),
    ['BREAKWATER WORKS', 'CORAL KEYS', 'GLASSLINE', 'MARINA CRESCENT', 'OLD LANTERN', 'PALMETTO HEIGHTS', 'SUNFIELD'],
  );
  assert.deepEqual(validateWorldPropBounds(DISTRICT_PROP_SPECS), []);
  assert.deepEqual(validateWorldPropBounds(PARKED_FLEET_SPECS), []);
  assert.ok(PARKED_FLEET_SPECS.length >= 16);

  // 2. Breakable small props carry explicit vehicle-pass-through physics metadata
  assert.ok(BREAKABLE_PROP_SPECS.length >= 30);
  const breakKinds = new Set(BREAKABLE_PROP_SPECS.map((p) => p.kind));
  for (const requiredKind of ['trash_can', 'cone', 'wooden_crate', 'chair', 'newspaper_stand', 'mailbox', 'oil_drum', 'cooler', 'crawfish_trap']) {
    assert.ok(breakKinds.has(requiredKind), `Missing breakable prop kind: ${requiredKind}`);
  }
  for (const bp of BREAKABLE_PROP_SPECS) {
    assert.equal(bp.breakable, true);
    assert.equal(bp.movable, true);
    assert.equal(bp.vehiclePassThrough, true);
    assert.ok(bp.mass > 0);
  }

  // 3. DistrictPropsAndLandmarks attaches to chunk groups, animates windsock/radar/embers/pelicans, and disposes cleanly
  const worldGroup = new THREE.Group();
  const detailGroups = Array.from({ length: 16 }, () => new THREE.Group());
  const midGroups = Array.from({ length: 16 }, () => new THREE.Group());
  worldGroup.userData = { chunkDetailGroups: detailGroups, chunkMidGroups: midGroups };
  const cols = [];
  const neons = [];
  const kit = new DistrictPropsAndLandmarks(worldGroup).build(cols, neons);
  assert.equal(kit.propCount, DISTRICT_PROP_SPECS.length);
  assert.equal(kit.breakableCount, BREAKABLE_PROP_SPECS.length);
  assert.equal(kit.parkedCount, PARKED_FLEET_SPECS.length);
  assert.equal(worldGroup.userData.breakableProps.length, BREAKABLE_PROP_SPECS.length);
  assert.ok(detailGroups.some((g) => g.children.length > 0), 'Props must populate chunk detail groups');
  assert.ok(midGroups.some((g) => g.children.length > 0), 'Parked cars/landmarks must populate chunk mid groups');

  kit.update(1.2, 0.15, 0.4, 0.3);
  assert.ok(Number.isFinite(kit._windsockPivot.rotation.y));
  assert.ok(Number.isFinite(kit._radarPivot.rotation.y));
  assert.equal(kit._emberMesh.visible, true);
  assert.equal(kit._pelicanMesh.visible, true);
  assert.ok(cols.some((c) => c.id === 'park.mall.1'), 'Parked vehicles should register collision boxes');
  kit.dispose();
  assert.equal(kit._meshes.length, 0);
  assert.equal(kit._geos.length, 0);
  assert.equal(kit._mats.length, 0);
  assert.equal(detailGroups.every((g) => g.children.length === 0), true, 'Chunk detail groups must have zero orphaned children after dispose');
  assert.equal(midGroups.every((g) => g.children.length === 0), true, 'Chunk mid groups must have zero orphaned children after dispose');

  // 4. SIDEWALK_GRAPH full BFS connectivity intact
  const graphMap = new Map(SIDEWALK_GRAPH.map((n) => [n.id, n]));
  const visited = new Set([SIDEWALK_GRAPH[0].id]);
  const q = [SIDEWALK_GRAPH[0].id];
  while (q.length) {
    const id = q.shift();
    for (const nb of graphMap.get(id).neighbors) {
      if (graphMap.has(nb) && !visited.has(nb)) {
        visited.add(nb);
        q.push(nb);
      }
    }
  }
  assert.equal(visited.size, SIDEWALK_GRAPH.length, 'SIDEWALK_GRAPH must remain fully connected');

  // 5. Pedestrian archetypes, weather-aware schedules & 15 context clusters
  assert.ok(Object.keys(PEDESTRIAN_ARCHETYPES).length >= 13);
  const noonBeach = getDistrictPedestrianSchedule('CORAL KEYS', 12, 'clear');
  const nightClub = getDistrictPedestrianSchedule('MARINA CRESCENT', 23, 'clear');
  const rainDay = getDistrictPedestrianSchedule('GLASSLINE', 12, 'rain');
  assert.ok(noonBeach.crowdScale > 1.1);
  assert.equal(noonBeach.umbrellaChance, 0);
  assert.equal(nightClub.clubQueueActive, true);
  assert.ok(rainDay.crowdScale < getDistrictPedestrianSchedule('GLASSLINE', 12, 'clear').crowdScale);
  assert.ok(rainDay.umbrellaChance >= 0.7);

  const pedAI = new PedestrianAI(null, [], 1985);
  pedAI.setWeather('rain');
  const npcs = pedAI.spawn(42);
  assert.equal(npcs.length, 42);
  const spawnedArch = new Set(npcs.map((n) => n.archetype));
  assert.ok(spawnedArch.size >= 8);
  assert.equal(npcs.slice(0, DISTRICT_CLUSTER_ANCHORS.length).every((n) => Boolean(n.activityCluster)), true);
  pedAI.update(0.05, 12 * 3600, npcs[0].position, 0);
  assert.ok(npcs.some((n) => n.holdingUmbrella === true), 'Rain should trigger pedestrian umbrellas');

  // 6. All 6 Bayou alligators stay strictly within BAYOU_ZONE bounds across full orbits
  const scene = new THREE.Scene();
  const wlc = new WorldLoopController({ renderer: { scene } });
  wlc.initAmbientLife(scene);
  assert.equal(wlc.gators.length, 6);
  for (const g of wlc.gators) {
    for (let s = 0; s < 16; s++) {
      const pos = computeBayouGatorPos(g.cx, g.cz, s * 0.5, g.rx, g.rz);
      assert.ok(pos.x >= BAYOU_ZONE.minX && pos.x <= BAYOU_ZONE.maxX);
      assert.ok(pos.z >= BAYOU_ZONE.minZ && pos.z <= BAYOU_ZONE.maxZ);
    }
  }
  wlc.dispose();
});

test('visual fidelity: PBR procedural textures enforce sRGB albedo vs NoColorSpace normal/roughness', async () => {
  const texMod = await import('../src/engine/ProceduralTextures.js');
  const asphalt = texMod.createAsphaltTextures();
  assert.ok(asphalt.normalMap, 'asphalt normalMap must exist');
  assert.equal(asphalt.normalMap.colorSpace, THREE.NoColorSpace);
  if (asphalt.map) assert.equal(asphalt.map.colorSpace, THREE.SRGBColorSpace);
  if (asphalt.roughnessMap) assert.equal(asphalt.roughnessMap.colorSpace, THREE.NoColorSpace);

  const sidewalk = texMod.createSidewalkTextures();
  assert.ok(sidewalk.normalMap && sidewalk.roughnessMap, 'sidewalk normalMap and roughnessMap must exist');
  assert.equal(sidewalk.normalMap.colorSpace, THREE.NoColorSpace);
  assert.equal(sidewalk.roughnessMap.colorSpace, THREE.NoColorSpace);

  for (const name of [
    'createBayouPavementTextures',
    'createCobblestoneTextures',
    'createBoardwalkPlankTextures',
    'createRunwayMarkingsTextures',
    'createCheckeredDinerTextures',
    'createWoodBarTextures',
    'createGarageConcreteTextures',
    'createClubFloorTextures',
  ]) {
    const bundle = texMod[name]();
    assert.ok(bundle && bundle.map, `${name} must return a map`);
    assert.equal(bundle.map.colorSpace, THREE.SRGBColorSpace, `${name}.map must be SRGB`);
    if (bundle.normalMap) assert.equal(bundle.normalMap.colorSpace, THREE.NoColorSpace, `${name}.normalMap must be NoColorSpace`);
    if (bundle.roughnessMap) assert.equal(bundle.roughnessMap.colorSpace, THREE.NoColorSpace, `${name}.roughnessMap must be NoColorSpace`);
  }

  const puddle = texMod.createPuddleDecalTexture(64);
  const atlas = texMod.createWindowParallaxAtlasTexture(128);
  assert.ok(puddle && atlas);
  assert.equal(atlas.colorSpace, THREE.SRGBColorSpace);
});

test('visual fidelity: PostProcessor ultra preset enables SMAA, full AO, SSR and Weather ultra scales', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { WeatherSystem } = await import('../src/engine/WeatherSystem.js');
  const ppSrc = fs.readFileSync(path.resolve('src/engine/PostProcessor.js'), 'utf8');
  assert.ok(ppSrc.includes("preset === 'ultra'"), 'PostProcessor must handle ultra preset');
  assert.ok(ppSrc.includes("antiAliasing: 'smaa'"), 'PostProcessor ultra preset must configure SMAA');
  assert.ok(ppSrc.includes("aoQuality: 'full'"), 'PostProcessor ultra preset must configure full AO');
  assert.ok(ppSrc.includes("reflectionQuality: 'ssr'"), 'PostProcessor ultra preset must configure SSR');

  const weather = new WeatherSystem(new THREE.Scene());
  weather.setQuality('ultra');
  assert.equal(weather.qualityTier, 'ultra');
});

test('visual fidelity: MapSystem computeStreetRoute produces connected street-aligned waypoints', async () => {
  const { computeStreetRoute } = await import('../src/ui/map/MapSystem.js');
  const shortPts = computeStreetRoute(0, 0, 10, 5);
  assert.equal(shortPts.length, 2);

  const longPts = computeStreetRoute(-88, -58, 62, 58);
  assert.ok(longPts.length >= 4, 'long route must route along grid intersections');
  assert.equal(longPts[0].x, -88);
  assert.equal(longPts[0].z, -58);
  assert.equal(longPts[longPts.length - 1].x, 62);
  assert.equal(longPts[longPts.length - 1].z, 58);
  // Every intermediate grid segment moves orthogonally along an avenue
  for (let i = 1; i < longPts.length - 2; i++) {
    const dx = Math.abs(longPts[i + 1].x - longPts[i].x);
    const dz = Math.abs(longPts[i + 1].z - longPts[i].z);
    assert.ok(dx === 0 || dz === 0, `segment ${i} must be grid-aligned`);
  }
});

test('visual fidelity: InteriorManager constructs and enters all 8 upgraded rooms cleanly', async () => {
  const { InteriorManager } = await import('../src/world/InteriorManager.js');
  const scene = new THREE.Scene();
  const mgr = new InteriorManager(scene, new THREE.Group());
  const ids = [
    'interior.garage',
    'interior.safehouse',
    'interior.palm-mall',
    'interior.shop',
    'interior.club-afterglow',
    'interior.pier-arcade',
    'interior.sals-bar',
    'interior.coral-diner',
  ];
  for (const id of ids) {
    const info = mgr.enter(id);
    assert.ok(info, `enter('${id}') must succeed`);
    assert.equal(mgr.isInside(), true, `must be inside ${id}`);
    mgr.exit();
    assert.equal(mgr.isInside(), false, `must exit ${id} cleanly`);
  }
});








