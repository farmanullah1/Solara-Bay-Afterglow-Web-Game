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
  assert.equal(Object.keys(MINIGAME_DEFS).length, 3);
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
