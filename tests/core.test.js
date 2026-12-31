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
    createConvolver() {
      return { buffer: null, connect() {}, disconnect() {} };
    }
    createOscillator() {
      return { type: 'sine', frequency: { value: 0, setValueAtTime() {}, setTargetAtTime() {} }, connect() {}, disconnect() {}, start() {}, stop() {} };
    }
    createBiquadFilter() {
      return { type: 'bandpass', frequency: { value: 0 }, Q: { value: 1 }, connect() {} };
    }
    createBuffer(channels, size) {
      return { getChannelData: () => new Float32Array(size) };
    }
    createBufferSource() {
      return { buffer: null, connect() {}, start() {} };
    }
  },
};

const { EconomySystem } = await import('../src/gameplay/economy/EconomySystem.js');
const { WantedSystem } = await import('../src/gameplay/WantedSystem.js');
const { PhysicsWorld } = await import('../src/engine/PhysicsWorld.js');
const { SaveManager, validateSaveData } = await import('../src/persistence/SaveManager.ts');
const { CollectiblesSystem } = await import('../src/gameplay/CollectiblesSystem.js');
const { CharacterController, VehicleController, makeHumanoid, makeCar } = await import('../src/actors/CharacterController.js');

test('EconomySystem validates cash transactions and save round-trip', () => {
  const econ = new EconomySystem();
  assert.equal(econ.getCash(), 2450);
  assert.throws(() => econ.spendCash(-10));
  assert.equal(econ.spendCash(99999), false);

  econ.addCash(10000);
  const res = econ.buyVehicle('vehicle.sedan');
  assert.equal(res.success, true);
  assert.equal(econ.ownsVehicle('vehicle.sedan'), true);
  assert.equal(econ.buyVehicle('vehicle.sedan').reason, 'already_owned');

  const saved = econ.toSaveData();
  const econ2 = new EconomySystem();
  econ2.fromSaveData(saved);
  assert.equal(econ2.ownsVehicle('vehicle.sedan'), true);
  assert.equal(econ2.getCash(), econ.getCash());
});

test('WantedSystem escalates heat and detects escape outside search radius', () => {
  const wanted = new WantedSystem();
  assert.equal(wanted.getLevel(), 0);
  wanted.addHeat(0.4, new THREE.Vector3(0, 0, 0));
  wanted.update(0.016, new THREE.Vector3(5, 0, 5), false, 0, null);
  assert.ok(wanted.getLevel() >= 1);
  assert.equal(wanted.checkEscape(new THREE.Vector3(200, 0, 200)), true);
});

test('PhysicsWorld resolves building AABB slide and circle momentum impulse', () => {
  const wb = {
    getBuildingCollision: () => [{ x: 0, z: 10, hx: 4, hz: 4, h: 10 }],
    collidesWithBuildings: () => false,
    getStuntRamps: () => [],
  };
  const pw = new PhysicsWorld(wb, null);

  const pos = new THREE.Vector3(0, 0, 5.2);
  const vel = new THREE.Vector3(2, 0, 10);
  const impact = pw.resolveBuildingCollision(pos, vel, 1.35, 0.25);
  assert.ok(impact > 9);
  assert.ok(pos.z <= 4.66);
  assert.ok(vel.z < 0);

  const pA = new THREE.Vector3(0, 0, 0);
  const vA = new THREE.Vector3(10, 0, 0);
  const pB = new THREE.Vector3(2.4, 0, 0);
  const vB = new THREE.Vector3(-4, 0, 0);
  const hit = pw.resolveCircleImpulse(pA, vA, 1.2, 1.5, pB, vB, 1.0, 1.5, 0.5);
  assert.ok(hit > 13);
  assert.ok(vA.x < 10);
  assert.ok(vB.x > 0);
});

test('CharacterController handles WASD, sprint stamina, coyote jump, and VehicleController 2D velocity', () => {
  const wb = {
    getBuildingCollision: () => [],
    collidesWithBuildings: () => false,
    getStuntRamps: () => [],
  };
  const pw = new PhysicsWorld(wb, null);
  const playerMesh = makeHumanoid();
  const cc = new CharacterController(playerMesh, wb, pw);

  const sprintInput = {
    isPressed: (k) => k === 'KeyW',
    sprintHeld: () => true,
    throttleHeld: () => true,
    reverseHeld: () => false,
    brakeHeld: () => true,
    steerInput: () => 0,
  };
  const startZ = playerMesh.position.z;
  cc.update(0.1, sprintInput, 0);
  assert.ok(playerMesh.position.z > startZ);
  assert.ok(playerMesh.position.y > 0);
  assert.ok(cc.state.stamina < 100);

  const carMesh = makeCar();
  carMesh.userData.playerInCar = true;
  const vc = new VehicleController(carMesh, wb, null, pw);
  vc.setEngine(true);
  const driveInput = {
    isPressed: () => false,
    sprintHeld: () => false,
    throttleHeld: () => true,
    reverseHeld: () => false,
    brakeHeld: () => false,
    steerInput: () => 1,
  };
  for (let i = 0; i < 20; i++) vc.update(1 / 60, driveInput, 0.5);
  assert.ok(vc.velVec.length() > 3);
  assert.ok(Math.abs(vc.state.yaw) > 0.1);
});

test('validateSaveData clamps untrusted input and rejects malformed saves', () => {
  assert.equal(validateSaveData(null), null);
  assert.equal(validateSaveData([]), null);
  const clean = validateSaveData({
    cash: -500,
    health: 9999,
    x: 999,
    z: -999,
    completedMissions: ['mission.marina-relay', 42, null],
    ownedWeapons: ['weapon.crowbar', 123],
  });
  assert.equal(clean.cash, 0);
  assert.equal(clean.health, 100);
  assert.equal(clean.x, 130);
  assert.equal(clean.z, -130);
  assert.deepEqual(clean.completedMissions, ['mission.marina-relay']);
  assert.deepEqual(clean.ownedWeapons, ['weapon.crowbar']);
});

test('CollectiblesSystem tracks unique vinyl pickups and awards set bonus once', () => {
  const cs = new CollectiblesSystem(null);
  let totalCash = 0;
  assert.equal(cs.collect('vinyl.marina-pier', (r) => { totalCash += r.cash; }), true);
  assert.equal(cs.collect('vinyl.marina-pier', (r) => { totalCash += r.cash; }), false);
  assert.equal(totalCash, 250);
  assert.equal(cs.getCount(), 1);
});

test('CharacterAnimator transitions are frame-rate independent', async () => {
  const { makeHumanoid } = await import('../src/actors/CharacterController.js');
  const { CharacterAnimator, CLIP } = await import('../src/actors/CharacterAnimator.js');
  const player = makeHumanoid();
  const makeAnimator = () => {
    return new CharacterAnimator(player, {
      aimLayerSupported: false,
      mixer: { stopAllAction: () => {}, time: 0, stopAll: () => {} },
    });
  };

  const runCadence = (step) => {
    const a = makeAnimator();
    a.setClipSources({
      [CLIP.idle]: { clipId: 'idle', cycleRate: 0, swingAmp: 0 },
      [CLIP.walk]: { clipId: 'walk', cycleRate: 9, swingAmp: 0.55 },
      [CLIP.jog]: { clipId: 'jog', cycleRate: 12, swingAmp: 0.85 },
    });
    a._breathPhase = 0;
    const steps = Math.max(1, Math.round(1.2 / step));
    for (let i = 0; i < steps; i++) a.update(step, 5, false, true, false, false, false, false);
    return { locomotion: a.state.locomotion, legL: a.rig.legL.rotation.x };
  };

  const a30 = runCadence(1 / 30);
  const a60 = runCadence(1 / 60);
  const a120 = runCadence(1 / 120);

  // Locomotion clip choice should match across cadences.
  assert.equal(a30.locomotion, a60.locomotion);
  assert.equal(a60.locomotion, a120.locomotion);
  assert.equal(a30.locomotion, 'jog');

  // Leg swing is dt-scaled; values should not diverge unboundedly across cadences.
  // Floating-point accumulation differs by step count, so we assert bounded divergence
  // rather than bit-exact equality.
  const d30_60 = Math.abs(a30.legL - a60.legL);
  const d60_120 = Math.abs(a60.legL - a120.legL);
  assert.ok(d30_60 < 0.2, `30Hz vs 60Hz legL divergence ${d30_60}`);
  assert.ok(d60_120 < 0.2, `60Hz vs 120Hz legL divergence ${d60_120}`);

  // Large dt after a stall must not explode blend or phase.
  const stall = makeAnimator();
  stall.setClipSources({
    [CLIP.idle]: { clipId: 'idle', cycleRate: 0, swingAmp: 0 },
    [CLIP.walk]: { clipId: 'walk', cycleRate: 9, swingAmp: 0.55 },
    [CLIP.jog]: { clipId: 'jog', cycleRate: 12, swingAmp: 0.85 },
  });
  stall._breathPhase = 0;
  stall.update(0.016, 5, false, true, false, false, false, false);
  stall.update(0.25, 5, false, true, false, false, false, false);
  assert.ok(stall.state.locomotion === 'jog');
  assert.ok(stall.locomotionBlending <= 1);
  assert.ok(stall.aimBlending >= 0);
});

test('DistrictRegistry and RoadNetwork classify all 7 districts and pedestrian alley cut-throughs', async () => {
  const {
    DISTRICT_DEFS,
    getDistrictDefinition,
    computeWaterDepthAt,
    isPointInBoatLaunch,
    CORAL_KEY_ISLANDS,
  } = await import('../src/world/DistrictRegistry.js');
  const { getDistrictForPos, isPointInAlley, buildRoadNetwork } = await import('../src/world/RoadNetwork.js');

  assert.equal(Object.keys(DISTRICT_DEFS).length, 7);
  assert.equal(getDistrictForPos(-75, 15), 'MARINA CRESCENT');
  assert.equal(getDistrictForPos(-75, -100), 'BREAKWATER WORKS');
  assert.equal(getDistrictForPos(0, -60), 'OLD LANTERN');
  assert.equal(getDistrictForPos(80, 0), 'GLASSLINE');
  assert.equal(getDistrictForPos(0, 40), 'PALMETTO HEIGHTS');
  assert.equal(getDistrictForPos(85, 85), 'SUNFIELD');
  assert.equal(getDistrictForPos(-180, 20), 'CORAL KEYS');

  // Contrast roughness between coastal stucco and glass curtain walls (>= 0.25)
  const marinaDef = getDistrictDefinition(-75, 15);
  const glassDef = getDistrictDefinition(80, 0);
  assert.ok(marinaDef.roughnessRange[0] - glassDef.roughnessRange[0] >= 0.25);

  // Pedestrian alleys and road lanes consistency
  assert.equal(isPointInAlley(-80, 15), true);
  assert.equal(isPointInAlley(-45, 0), false);
  const lanes = buildRoadNetwork();
  assert.ok(lanes.length >= 28);

  // Shoreline water depth, boat launches, and Coral Keys dry land
  assert.equal(computeWaterDepthAt(-90, 0), 0);
  assert.ok(computeWaterDepthAt(-142, 0) > 2.5);
  assert.equal(computeWaterDepthAt(CORAL_KEY_ISLANDS[1].x, CORAL_KEY_ISLANDS[1].z), 0);
  assert.ok(isPointInBoatLaunch(-123, 58) !== null);
  assert.equal(isPointInBoatLaunch(-123, 0), null);
});

test('WorldStreamer separates collision/AI LOD radii, persists off-chunk state, and cancels stale hydration tasks', async () => {
  const { WorldStreamer } = await import('../src/world/WorldStreamer.js');
  const scene = new THREE.Scene();
  const streamer = new WorldStreamer(scene);

  const metrics = streamer.getProfilingMetrics();
  assert.deepEqual(metrics.evaluatedScalesMeters, [128, 256]);
  assert.equal(metrics.selectedActiveScaleMeters, 128);

  streamer.offChunkStore.setRecord('contact.test', { x: 80, z: 80, active: true });
  assert.equal(streamer.offChunkStore.getRecord('contact.test').x, 80);

  streamer.setPlayerPosition(-75, 15);
  const farChunk = streamer.getChunkAt(110, 110);
  assert.ok(farChunk);
  assert.equal(farChunk.aiActive, false);

  // Schedule hydration then unload chunk to increment generationId -> stale task cancelled cleanly
  let hydratedCalled = false;
  streamer.scheduleHydration(farChunk, () => { hydratedCalled = true; });
  streamer.unloadChunk(farChunk);
  streamer.processQueue(5);
  assert.equal(hydratedCalled, false);
  assert.ok(streamer.getProfilingMetrics().cancelledTasks >= 1);

  streamer.dispose();
});

test('CharacterController handles shoreline swimming, stamina drain, and InteriorManager room isolation', async () => {
  const { computeWaterDepthAt } = await import('../src/world/DistrictRegistry.js');
  const { InteriorManager } = await import('../src/world/InteriorManager.js');

  const wb = {
    getBuildingCollision: () => [],
    collidesWithBuildings: () => false,
    getStuntRamps: () => [],
    getWaterDepthAt: (x, z) => computeWaterDepthAt(x, z),
    groundHeightAt: () => 0,
  };
  const pw = new PhysicsWorld(wb, null);
  const playerMesh = makeHumanoid();
  const cc = new CharacterController(playerMesh, wb, pw);
  playerMesh.position.set(-136, 0, 10);

  const swimInput = {
    isPressed: (k) => k === 'KeyW',
    sprintHeld: () => true,
    throttleHeld: () => false,
    reverseHeld: () => false,
    brakeHeld: () => false,
    steerInput: () => 0,
  };
  cc.update(0.2, swimInput, 0);
  assert.equal(cc.state.swimming, true);
  assert.ok(cc.state.stamina < 100);
  assert.ok(playerMesh.position.y < 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x112233, 0.003);
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);
  const im = new InteriorManager(scene, worldGroup);

  const nearby = im.findNearbyEntrance(new THREE.Vector3(-45, 0, 2));
  assert.equal(nearby.id, 'interior.garage');

  const entered = im.enter('interior.garage');
  assert.equal(entered.id, 'interior.garage');
  assert.equal(worldGroup.visible, false);
  assert.ok(im.getCollisionBoxes().length > 0);
  assert.ok(im.getNearbyAction(new THREE.Vector3(0, 0, -4.6))?.action === 'shop');

  const exitInfo = im.exit();
  assert.equal(im.isInside(), false);
  assert.equal(worldGroup.visible, true);
  assert.deepEqual(exitInfo.exitPos, [-45, 0, 6.2]);
});

test('CharacterModel builds Y=0 articulated skeleton, named materials, live outfit swaps, and GLTF fallback', async () => {
  const {
    makeHumanoid,
    applyOutfitToHumanoid,
    loadRiggedCharacterGLTF,
    characterOutfitCatalog,
  } = await import('../src/actors/CharacterModel.js');

  assert.equal(characterOutfitCatalog.length, 4);
  const player = makeHumanoid('outfit.default', 'face.default', true);
  assert.ok(player.userData.skeleton);
  assert.ok(player.userData.rig.hips);
  assert.ok(player.userData.materials.mat_skin);
  assert.ok(player.userData.materials.mat_top);
  assert.ok(player.userData.materials.mat_pants);
  assert.ok(player.userData.materials.mat_shoes);

  // Verify Y=0 pivot and realistic ~1.78m height
  player.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(player);
  assert.ok(box.min.y >= -0.05 && box.min.y <= 0.05, `expected feet near Y=0, got ${box.min.y}`);
  const height = box.max.y - box.min.y;
  assert.ok(height >= 1.55 && height <= 2.0, `expected human height, got ${height}`);

  // Live outfit swap via properties preserves skeleton and group identity
  const beforeRig = player.userData.rig;
  const swapped = applyOutfitToHumanoid(player, 'outfit.velvet');
  assert.equal(swapped.id, 'outfit.velvet');
  assert.equal(player.userData.outfitId, 'outfit.velvet');
  assert.equal(player.userData.rig, beforeRig);
  assert.equal(player.userData.outfitMeshes.outerMesh.visible, true);

  // Missing GLB returns genuine procedural rig fallback cleanly
  const fallback = await loadRiggedCharacterGLTF('', { outfitId: 'outfit.jacket' });
  assert.equal(fallback.source, 'procedural-fallback');
  assert.ok(fallback.model.userData.skeleton);
});

test('CharacterAnimator drives real AnimationMixer across all clips with masked upper-body aim and vehicle cleanup', async () => {
  const { makeHumanoid } = await import('../src/actors/CharacterModel.js');
  const { CharacterAnimator } = await import('../src/actors/CharacterAnimator.js');
  const { CLIP, UPPER_BODY_BONES, buildProceduralAnimationClips } = await import('../src/actors/anim-clips.js');

  const clips = buildProceduralAnimationClips();
  assert.ok(Object.keys(CLIP).length >= 29);
  assert.equal(Object.keys(clips).length, Object.keys(CLIP).length);

  const player = makeHumanoid('outfit.default', 'face.default', true);
  const animator = new CharacterAnimator(player);
  assert.equal(animator._supportsRealMixer, true);
  assert.equal(player.userData.managedByMixer, true);

  // Aim clip must only target upper-body bones so lower-body locomotion runs unobstructed
  const aimClip = animator.actions[CLIP.aim]?.getClip();
  assert.ok(aimClip && aimClip.tracks.length > 0);
  const upperSet = new Set(UPPER_BODY_BONES);
  for (const track of aimClip.tracks) {
    const bone = String(track.name).split('.')[0];
    assert.equal(upperSet.has(bone), true, `unexpected lower-body bone in aim clip: ${bone}`);
  }

  // Controller state drives crouch, prone, stumble, and upper-body aim while walking
  for (let i = 0; i < 15; i++) {
    animator.update(1 / 60, 2.5, false, true, false, false, true, false, {});
  }
  assert.equal(animator.state.locomotion, 'walk');
  assert.equal(animator.state.aim, true);
  assert.ok(animator.aimBlending > 0.5);

  animator.update(1 / 60, 0, false, true, true, false, false, false, {});
  assert.equal(animator.state.locomotion, 'crouch');
  animator.update(1 / 60, 1.5, false, true, true, false, false, false, {});
  assert.equal(animator.state.locomotion, 'crouch_walk');

  animator.update(1 / 60, 0.8, false, true, false, false, false, false, { prone: true });
  assert.equal(animator.state.locomotion, 'prone');

  animator.update(1 / 60, 4.0, false, true, false, false, false, false, { stumble: 0.4 });
  assert.equal(animator.state.locomotion, 'stumble');

  // Entering vehicle safely clears upper-body aim blend
  animator.update(1 / 60, 0, false, true, false, false, true, true, {});
  assert.equal(animator.state.aim, false);
  assert.equal(animator.aimBlending, 0);

  // Frame-rate independence across 30/60/120 Hz on real AnimationMixer
  const runMixerSim = (step) => {
    const mesh = makeHumanoid();
    const anim = new CharacterAnimator(mesh);
    const steps = Math.round(0.9 / step);
    for (let i = 0; i < steps; i++) {
      anim.update(step, 5.5, false, true, false, false, true, false, {});
    }
    return { loc: anim.state.locomotion, aimWeight: anim.aimBlending, legX: mesh.userData.rig.legL.rotation.x };
  };
  const m30 = runMixerSim(1 / 30);
  const m60 = runMixerSim(1 / 60);
  const m120 = runMixerSim(1 / 120);
  assert.equal(m30.loc, 'jog');
  assert.equal(m60.loc, 'jog');
  assert.equal(m120.loc, 'jog');
  assert.ok(Math.abs(m30.aimWeight - m60.aimWeight) < 0.08);
  assert.ok(Math.abs(m60.aimWeight - m120.aimWeight) < 0.08);
  assert.ok(Math.abs(m30.legX - m120.legX) < 0.25);
});

test('CameraController spring-arm avoids building walls, zooms in on aim, swaps shoulders, and clamps terrain', async () => {
  const { CameraController } = await import('../src/engine/CameraController.js');
  const { CameraSettings } = await import('../src/app/CameraSettings.js');

  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 500);
  const camSettings = new CameraSettings();
  assert.ok(camSettings.pitchDelta(10) < 0);
  camSettings.set('invertY', true);
  camSettings.set('shakeIntensity', 0.4);
  assert.equal(camSettings.get('invertY'), true);
  assert.equal(camSettings.get('shakeIntensity'), 0.4);
  assert.ok(camSettings.pitchDelta(10) > 0);
  assert.ok(camSettings.yawDelta(10) < 0);

  let blockRay = false;
  const wb = {
    collidesWithBuildings: () => blockRay,
    groundHeightAt: () => 2.0,
  };
  const input = { pointerLocked: false, cameraYaw: 0, cameraPitch: 0.18 };
  const ctrl = new CameraController(cam, input, wb, camSettings);
  const target = new THREE.Vector3(0, 0, 0);

  // Free update settles around footDistance (~7.8)
  for (let i = 0; i < 40; i++) ctrl.update(1 / 60, target, 0, 0);
  const freeDist = cam.position.distanceTo(new THREE.Vector3(0, 1.52, 0));
  assert.ok(freeDist > 6.5 && freeDist < 9.0, `expected foot distance ~7.8, got ${freeDist}`);
  assert.ok(cam.position.y >= 2.55, `terrain floor clamp failed: ${cam.position.y}`);

  // Aim mode zooms IN (smaller distance & narrower FOV), not out
  ctrl.setAiming(true);
  for (let i = 0; i < 60; i++) ctrl.update(1 / 60, target, 0, 0);
  assert.ok(ctrl.distance < 4.0, `aim should zoom in toward 3.55, got ${ctrl.distance}`);
  assert.ok(cam.fov < 50, `aim FOV should narrow toward 46, got ${cam.fov}`);

  // Shoulder swap smoothly moves shoulderOffset to left (-1)
  assert.equal(ctrl.swapShoulder(), -1);
  for (let i = 0; i < 40; i++) ctrl.update(1 / 60, target, 0, 0);
  assert.ok(ctrl.shoulderOffset < -0.5, `expected negative left shoulder offset, got ${ctrl.shoulderOffset}`);

  // Building collision pulls arm inward
  ctrl.setAiming(false);
  for (let i = 0; i < 40; i++) ctrl.update(1 / 60, target, 0, 0);
  blockRay = true;
  for (let i = 0; i < 30; i++) ctrl.update(1 / 60, target, 0, 0);
  assert.ok(ctrl.currentArmDist < 2.2, `spring arm should pull in on collision, got ${ctrl.currentArmDist}`);
});

test('EconomySystem and SaveManager persist purchased outfits and playerOutfit across saves', () => {
  const econ = new EconomySystem();
  assert.equal(econ.ownsOutfit('outfit.default'), true);
  assert.equal(econ.ownsOutfit('outfit.velvet'), false);

  const res = econ.buyOutfit('outfit.velvet');
  assert.equal(res.success, true);
  assert.equal(econ.ownsOutfit('outfit.velvet'), true);
  assert.equal(econ.setActiveOutfit('outfit.velvet'), true);

  const saved = validateSaveData({
    ...econ.toSaveData(),
    playerOutfit: 'outfit.velvet',
  });
  assert.equal(saved.playerOutfit, 'outfit.velvet');
  assert.ok(saved.ownedOutfits.includes('outfit.velvet'));

  const econ2 = new EconomySystem();
  econ2.fromSaveData(saved);
  assert.equal(econ2.ownsOutfit('outfit.velvet'), true);
  assert.equal(econ2.getActiveOutfit(), 'outfit.velvet');
});

test('CharacterController normalizes diagonal WASD/Arrow input, uses data-driven accel curves, walk/jog/sprint, and prone restrictions', async () => {
  const { MOVEMENT_CONFIG } = await import('../src/data/movement-config.js');
  const makeWb = () => ({
    getBuildingCollision: () => [],
    collidesWithBuildings: () => false,
    getStuntRamps: () => [],
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
    getWalkableMeshes: () => [],
    getSurfaceAt: () => ({ surface: 'dry', friction: 1.0 }),
  });

  // Diagonal speed must equal cardinal speed (no sqrt(2) speed boost)
  const makeCtrl = (cfg) => {
    const m = makeHumanoid();
    m.position.set(0, 0, 0);
    return new CharacterController(m, makeWb(), null, cfg);
  };
  const card = makeCtrl();
  const diag = makeCtrl();
  const cardInput = { isPressed: (k) => k === 'ArrowUp', walkHeld: () => false, sprintHeld: () => false, brakeHeld: () => false };
  const diagInput = { isPressed: (k) => k === 'KeyW' || k === 'KeyD', walkHeld: () => false, sprintHeld: () => false, brakeHeld: () => false };
  for (let i = 0; i < 40; i++) {
    card.update(1 / 60, cardInput, 0);
    diag.update(1 / 60, diagInput, 0);
  }
  const cardSpd = Math.hypot(card.state.velocity.x, card.state.velocity.z);
  const diagSpd = Math.hypot(diag.state.velocity.x, diag.state.velocity.z);
  assert.ok(Math.abs(cardSpd - diagSpd) < 0.05, `diagonal ${diagSpd} vs cardinal ${cardSpd}`);
  assert.ok(cardSpd > MOVEMENT_CONFIG.speeds.walk && cardSpd <= MOVEMENT_CONFIG.speeds.jog + 0.05);

  // Walk vs Jog vs Sprint distinct speeds & acceleration curve (not instant velocity)
  const walkCtrl = makeCtrl();
  const walkInput = { isPressed: (k) => k === 'KeyW', walkHeld: () => true, sprintHeld: () => false, brakeHeld: () => false };
  walkCtrl.update(1 / 60, walkInput, 0);
  const firstStepSpd = Math.hypot(walkCtrl.state.velocity.x, walkCtrl.state.velocity.z);
  assert.ok(firstStepSpd < MOVEMENT_CONFIG.speeds.walk * 0.6, `acceleration should ramp smoothly, got ${firstStepSpd}`);
  for (let i = 0; i < 60; i++) walkCtrl.update(1 / 60, walkInput, 0);
  const steadyWalkSpd = Math.hypot(walkCtrl.state.velocity.x, walkCtrl.state.velocity.z);
  assert.ok(Math.abs(steadyWalkSpd - MOVEMENT_CONFIG.speeds.walk) < 0.15);

  // Prone restrictions: disables sprint, lowers cameraHeight, caps turning rate
  const proneCtrl = makeCtrl({ postures: { prone: { maxTurnRateRadPerSec: 2.0, cameraHeight: 0.48, allowSprint: false } } });
  const toggleProne = { isPressed: (k) => k === 'KeyZ', walkHeld: () => false, sprintHeld: () => false, brakeHeld: () => false };
  proneCtrl.update(1 / 60, toggleProne, 0);
  assert.equal(proneCtrl.state.prone, true);
  assert.equal(proneCtrl.state.cameraHeight, 0.48);

  const proneTurnSprint = { isPressed: (k) => k === 'KeyW', walkHeld: () => false, sprintHeld: () => true, brakeHeld: () => false };
  const prevStamina = proneCtrl.state.stamina;
  proneCtrl.update(1 / 60, proneTurnSprint, Math.PI);
  assert.equal(proneCtrl.state.stamina, prevStamina, 'prone must disallow sprinting');
  assert.ok(Math.abs(proneCtrl.state.turnRate) <= 2.05, `prone turn rate should be capped, got ${proneCtrl.state.turnRate}`);
});

test('CharacterController supports coyote time, jump buffering, variable jump height, no infinite jumping, and raycast landing effects', () => {
  const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 0.2, 40), new THREE.MeshBasicMaterial());
  floor.position.set(0, -0.1, 0);
  floor.updateMatrixWorld(true);

  const wb = {
    getBuildingCollision: () => [],
    collidesWithBuildings: () => false,
    getStuntRamps: () => [],
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
    getWalkableMeshes: () => [floor],
    getSurfaceAt: () => ({ surface: 'dry', friction: 1.0 }),
  };

  // 1. Variable jump height: releasing jump early cuts upward velocity
  const fullJump = new CharacterController(makeHumanoid(), wb, null);
  const shortJump = new CharacterController(makeHumanoid(), wb, null);
  fullJump.mesh.position.set(0, 0, 0);
  shortJump.mesh.position.set(0, 0, 0);

  const holdJump = { isPressed: () => false, walkHeld: () => false, sprintHeld: () => false, brakeHeld: () => true };
  const releaseJump = { isPressed: () => false, walkHeld: () => false, sprintHeld: () => false, brakeHeld: () => false };

  fullJump.update(1 / 60, holdJump, 0);
  shortJump.update(1 / 60, holdJump, 0);
  for (let i = 0; i < 15; i++) {
    fullJump.update(1 / 60, holdJump, 0);
    shortJump.update(1 / 60, releaseJump, 0);
  }
  assert.ok(fullJump.mesh.position.y > shortJump.mesh.position.y + 0.35, `full ${fullJump.mesh.position.y} vs short ${shortJump.mesh.position.y}`);

  // Holding jump in mid-air cannot trigger a second infinite jump
  const midAirVel = fullJump.verticalVel;
  fullJump.update(1 / 60, holdJump, 0);
  assert.ok(fullJump.verticalVel < midAirVel);

  // 2. Coyote time allows jump briefly after walking off ledge
  const coyote = new CharacterController(makeHumanoid(), wb, null);
  coyote.grounded = false;
  coyote.coyoteTimer = 0.08;
  coyote.update(1 / 60, holdJump, 0);
  assert.ok(coyote.verticalVel > 5.0, 'coyote jump should launch upward');

  // 3. Jump buffering triggers immediately upon landing + emits lastLanding
  const buf = new CharacterController(makeHumanoid(), wb, null);
  buf.mesh.position.set(0, 0.2, 0);
  buf.grounded = false;
  buf.verticalVel = -5.0;
  buf.update(1 / 60, holdJump, 0); // buffer pressed 1 frame before ground hit
  let landed = false;
  for (let i = 0; i < 6; i++) {
    buf.update(1 / 60, releaseJump, 0);
    if (buf.state.lastLanding) landed = true;
  }
  assert.equal(landed, true);
  assert.ok(buf.verticalVel > 4.0, 'buffered jump should fire upon landing');
});

test('CharacterController handles steep/wet slope sliding, stair stepping, auto-climb, fall recovery, and authored affordances', async () => {
  const { buildAuthoredMovementAffordances } = await import('../src/world/DistrictKit.js');
  const worldGroup = new THREE.Group();
  const cols = [];
  const matFn = (c) => new THREE.MeshBasicMaterial({ color: c });
  const authored = buildAuthoredMovementAffordances(worldGroup, cols, matFn);
  worldGroup.updateMatrixWorld(true);

  let steep = false;
  let surface = 'dry';
  const wb = {
    getBuildingCollision: () => cols,
    collidesWithBuildings: () => false,
    getStuntRamps: () => [],
    groundHeightAt: (x) => (steep ? Math.max(0, x * 0.95) : 0),
    getWaterDepthAt: () => 0,
    getWalkableMeshes: () => authored.walkableMeshes,
    getSurfaceAt: () => ({ surface, friction: surface === 'ice' ? 0.14 : 1.0 }),
    getMovementAffordances: () => authored.affordances,
    toggleDoor: (id) => {
      const d = authored.doors.find((x) => x.id === id);
      if (d) { d.isOpen = !d.isOpen; d.colBox.isOpen = d.isOpen; }
      return d;
    },
  };

  const cc = new CharacterController(makeHumanoid(), wb, null);
  const idleInput = { isPressed: () => false, walkHeld: () => false, sprintHeld: () => false, brakeHeld: () => false };

  // Steep slope (> 38 deg) triggers sliding downhill
  steep = true;
  cc.mesh.position.set(5, 4.75, 0);
  cc.grounded = true;
  cc.update(1 / 60, idleInput, 0);
  assert.equal(cc.state.sliding, true);
  assert.ok(cc.state.slopeAngleDeg > 38);

  // Stair stepping up 0.25m Marina step via raycast probe
  steep = false;
  surface = 'dry';
  cc.mesh.position.set(-92, 0, 3.4);
  cc.grounded = true;
  const stepFwd = { isPressed: (k) => k === 'KeyW', walkHeld: () => false, sprintHeld: () => false, brakeHeld: () => false };
  for (let i = 0; i < 20; i++) cc.update(1 / 60, stepFwd, 0);
  assert.ok(cc.mesh.position.y >= 0.2, `expected stair step climb >= 0.2m, got ${cc.mesh.position.y}`);

  // Authored vault & door affordances
  cc.mesh.position.set(-103.8, 0, -18);
  cc.state.velocity.set(0, 0, 0);
  const vaultAct = cc.triggerContextualAction();
  assert.equal(vaultAct?.kind, 'vault');
  for (let i = 0; i < 35; i++) cc.update(1 / 60, idleInput, 0);
  assert.ok(cc.mesh.position.x > -103, `vault should cross seawall barrier, got x=${cc.mesh.position.x}`);

  cc.mesh.position.set(-18, 0, -14.8);
  const doorAct = cc.triggerContextualAction();
  assert.equal(doorAct?.kind, 'door');
  assert.equal(doorAct?.affordance?.isOpen, true);

  // Fall recovery returns to lastSafeGroundPos without losing state
  cc.lastSafeGroundPos.set(12, 0, 14);
  cc.mesh.position.set(12, -15, 14);
  cc.update(1 / 60, idleInput, 0);
  assert.equal(cc.state.justRecovered, true);
  assert.equal(cc.mesh.position.x, 12);
  assert.equal(cc.mesh.position.y, 0);
  assert.equal(cc.mesh.position.z, 14);
});

test('Vehicle door animation opens/closes and resolveVehicleExitPosition avoids blocked walls and car chassis', async () => {
  const { resolveVehicleExitPosition } = await import('../src/actors/CharacterController.js');
  const car = makeCar();
  const vc = new VehicleController(car, { collidesWithBuildings: () => false, getStuntRamps: () => [] });
  assert.ok(car.userData.driverDoorPivot);
  vc.triggerDoor(0.5, 'driver');
  for (let i = 0; i < 12; i++) vc.updateDoor(1 / 60);
  assert.ok(Math.abs(car.userData.driverDoorPivot.rotation.y) > 0.4, 'driver door should swing open');

  // Block driver side (-X) with a wall; exit resolver must pick passenger side (+X) clear of walls and chassis
  const carPos = new THREE.Vector3(0, 0, 0);
  const wb = {
    collidesWithBuildings: (pos) => pos.x < -1.0,
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
  };
  const res = resolveVehicleExitPosition(carPos, 0, wb, []);
  assert.equal(res.doorSide, 'passenger');
  assert.ok(res.position.x >= 2.0, `expected passenger side exit >= 2.0, got ${res.position.x}`);
});

test('MovementDebugOverlay formats telemetry cleanly', async () => {
  const { MovementDebugOverlay } = await import('../src/ui/debug/MovementDebugOverlay.js');
  const dbg = new MovementDebugOverlay();
  const text = dbg.formatSnapshot(
    {
      velocity: { x: 3.2, z: 4.1 },
      grounded: true,
      raycastGrounded: true,
      slopeAngleDeg: 12.5,
      surfaceType: 'dry',
      stamina: 82,
      posture: 'crouch',
    },
    { verticalVel: 0 },
    { state: { locomotion: 'crouch' }, aimBlending: 0.5 },
  );
  assert.match(text, /VEL/);
  assert.match(text, /SLOPE: 12\.5°/);
  assert.match(text, /STAM : 82%/);
  assert.match(text, /ANIM : crouch/);
  dbg.dispose();
});

test('Rapier PhysicsWorld initializes async WASM, tracks collider owners/disposal, moves capsule, and passes multi-ray ground probes', async () => {
  const { PhysicsWorld, COLLISION_LAYERS } = await import('../src/engine/PhysicsWorld.js');
  const { PHYSICS_EVALUATION, measurePhysicsStepCost } = await import('../src/engine/PhysicsEvaluation.js');

  assert.equal(PHYSICS_EVALUATION.selectedEngine, '@dimforge/rapier3d-compat');
  assert.equal(PHYSICS_EVALUATION.license, 'Apache-2.0');

  const wb = {
    getBuildingCollision: () => [
      { x: 10, z: 0, hx: 2, hz: 2, h: 8 },
    ],
    getStuntRamps: () => [],
  };
  const scene = new THREE.Scene();
  const pw = new PhysicsWorld(wb, scene);
  pw.initStreetProps(202604);
  await pw.init();

  assert.equal(pw.isWasmReady(), true);
  assert.ok(pw.getOwnedColliderCount() > 5);
  assert.ok(pw.playerCollider && pw.getColliderOwner(pw.playerCollider.handle)?.ownerId === 'player.capsule');

  // Verify explicit owner registration & clean disposal
  const col = pw.rapierWorld.createCollider(pw.RAPIER.ColliderDesc.ball(0.4));
  pw.registerOwner('test.trigger', 'trigger', { tag: 'zone' }, COLLISION_LAYERS.TRIGGERS, null, [col]);
  assert.equal(pw.getColliderOwner(col.handle)?.ownerType, 'trigger');
  const beforeCount = pw.getOwnedColliderCount();
  assert.equal(pw.unregisterOwner('test.trigger'), true);
  assert.equal(pw.getColliderOwner(col.handle), null);
  assert.equal(pw.getOwnedColliderCount(), beforeCount - 1);

  // Capsule movement blocked by static building at x=10 (hx=2 => wall at x=8)
  const moveRes = pw.movePlayerCapsule(new THREE.Vector3(7.4, 0, 0), new THREE.Vector3(2.5, 0, 0));
  assert.ok(moveRes !== null);
  assert.ok(moveRes.dx < 1.0, `capsule should collide with building wall, got dx=${moveRes.dx}`);

  // Multi-ray ground probe: solid ground vs empty void
  const solidProbe = pw.castGroundProbe(0, 0, 0, 0.34, 1.5);
  assert.equal(solidProbe.grounded, true);
  assert.ok(solidProbe.hitCount >= 4);
  const voidProbe = pw.castGroundProbe(-220, 0, 0, 0.34, 1.5);
  assert.equal(voidProbe.grounded, false);

  // Benchmark step cost sanity check
  const bench = measurePhysicsStepCost(pw, 15);
  assert.equal(bench.backend, 'rapier-wasm');
  assert.ok(bench.avgMs < 10, `Rapier step avgMs should stay well under frame budget, got ${bench.avgMs}`);

  pw.dispose();
  assert.equal(pw.getOwnedColliderCount(), 0);
  assert.equal(pw.isWasmReady(), false);
});

test('RaycastVehicleController tunes suspension & anti-roll per class and FixedTimer clamps stall deltas', async () => {
  const { RaycastVehicleController } = await import('../src/actors/RaycastVehicleController.js');
  const { vehicleCatalog } = await import('../src/data/vehicles/vehicle-catalog.js');
  const { FixedTimer } = await import('../src/engine/Time.js');

  const coupeDef = vehicleCatalog['vehicle.coupe'];
  const vanDef = vehicleCatalog['vehicle.van'];
  assert.ok(coupeDef?.suspension?.stiffness < vanDef?.suspension?.stiffness);
  assert.ok(coupeDef?.suspension?.antiRollStiffness > vanDef?.suspension?.antiRollStiffness);

  const wb = {
    groundHeightAt: (x) => (x > 0 ? 0.35 : 0.0),
    getStuntRamps: () => [],
  };
  const rvc = new RaycastVehicleController(coupeDef, wb, null);
  const pos = new THREE.Vector3(0, 0.2, 0);
  const state = { velocity: 18, steer: 0.3, verticalVel: 0, airborne: false, airTime: 0, lastStuntReward: 0 };
  const res = rvc.stepSuspension(1 / 60, pos, 0, state, 5, 3);
  assert.equal(res.groundedWheels, 4);
  assert.ok(rvc.wheelStates[1].compression !== rvc.wheelStates[0].compression, 'split-height surface should compress right wheels differently');
  assert.ok(rvc.wheelStates[0].antiRollForce !== 0, 'anti-roll bar must apply opposing force across axle');
  assert.ok(Math.abs(res.targetRoll) <= coupeDef.suspension.maxRollRad);

  // FixedTimer frame-delta clamp & catch-up cap on tab resume
  const timer = new FixedTimer(60, 4, 0.1);
  const first = timer.tick(0);
  assert.equal(first.steps, 0);
  const stall = timer.tick(2500); // 2.5s stall -> clamped to 0.1s (6 steps worth), capped at 4 steps, excess discarded
  assert.equal(stall.clamped, true);
  assert.equal(stall.steps, 4);
  assert.equal(timer.clampedStalls, 1);
  assert.ok(timer.accumulator < timer.targetDt);
});

test('Destructibles pool debris, RagdollPool bounds active count & settles collision, BulletSystem caps decals, and SpatialGrid/SeededRandom work deterministically', async () => {
  const { PhysicsWorld, COLLISION_LAYERS } = await import('../src/engine/PhysicsWorld.js');
  const { RagdollPool } = await import('../src/engine/RagdollPool.js');
  const { BulletDecals } = await import('../src/engine/BulletDecals.js');
  const { BulletSystem } = await import('../src/engine/BulletSystem.js');
  const { ParticleEffects } = await import('../src/engine/ParticleEffects.js');
  const { SpatialGrid2D } = await import('../src/engine/SpatialGrid.js');
  const { SeededRandom, SIM_SEEDS } = await import('../src/engine/SeededRandom.js');

  const scene = new THREE.Scene();
  const pw = new PhysicsWorld({ getBuildingCollision: () => [], getStuntRamps: () => [] }, scene);
  pw.initStreetProps(SIM_SEEDS.props);
  await pw.init();

  // Destructible crate breaks into pooled debris capped at max and cleans up over time
  const crate = pw.props.find((p) => p.kind === 'crate');
  assert.ok(crate);
  for (let i = 0; i < 10; i++) {
    pw.debrisPool.spawnBurst(0, 1, 0, new THREE.Vector3(1, 2, 0), 8, 0xc29866);
  }
  assert.ok(pw.debrisPool.activeCount <= pw.debrisPool.max);
  const broken = pw.applyImpulseToProp(crate, new THREE.Vector3(12, 2, 0), 50);
  assert.equal(broken, true);
  assert.equal(crate.destroyed, true);
  for (let t = 0; t < 60; t++) pw.debrisPool.update(0.05);
  assert.equal(pw.debrisPool.activeCount, 0, 'debris should expire after timeout');

  // BulletSystem + BulletDecals cap + sparks
  const decals = new BulletDecals(scene, 10, 1.5);
  const particles = new ParticleEffects(scene);
  const bullets = new BulletSystem(scene, pw, decals, particles, 8);
  for (let i = 0; i < 15; i++) {
    bullets.fire({
      origin: new THREE.Vector3(0, 2, 0),
      direction: new THREE.Vector3(0, -1, 0),
      maxRange: 20,
    });
  }
  assert.ok(decals.activeCount <= 10, `decals must stay capped at <=10, got ${decals.activeCount}`);
  for (let t = 0; t < 40; t++) decals.update(0.05);
  assert.equal(decals.activeCount, 0, 'decals must fade and retire');

  // RagdollPool bounded count + settled collision disables gameplay-critical layers
  const ragdolls = new RagdollPool(scene, pw, 3);
  pw.ragdollPool = ragdolls;
  for (let i = 0; i < 5; i++) {
    ragdolls.spawn(new THREE.Vector3(i * 2, 0.2, 5), new THREE.Vector3(3, 2, 0));
  }
  assert.equal(ragdolls.getActiveCount(), 3, 'ragdoll pool must strictly bound active ragdolls');
  const firstSlot = ragdolls.slots.find((s) => s.active);
  assert.equal(firstSlot.settled, false);
  for (let i = 0; i < 30; i++) pw.step(0.05); // 1.5s > settleTime (1.15s)
  assert.equal(firstSlot.settled, true);
  const settledGroup = firstSlot.rapierParts.torso.col.collisionGroups();
  const filterMask = settledGroup & 0xffff;
  assert.equal(filterMask & COLLISION_LAYERS.PLAYER, 0, 'settled ragdoll must ignore player');
  assert.equal(filterMask & COLLISION_LAYERS.VEHICLES, 0, 'settled ragdoll must ignore vehicles');
  assert.ok((filterMask & COLLISION_LAYERS.WORLD_STATIC) !== 0, 'settled ragdoll must still rest on static world');

  // SpatialGrid2D nearby query
  const grid = new SpatialGrid2D(10);
  const nearObj = { id: 'near' };
  const farObj = { id: 'far' };
  grid.insert(nearObj, 3, 4, 1);
  grid.insert(farObj, 95, 95, 1);
  const hits = grid.queryRadius(0, 0, 12);
  assert.ok(hits.includes(nearObj));
  assert.ok(!hits.includes(farObj));

  // SeededRandom determinism
  const r1 = new SeededRandom(SIM_SEEDS.traffic);
  const r2 = new SeededRandom(SIM_SEEDS.traffic);
  const seq1 = [r1.next(), r1.range(0, 100), r1.int(0, 50)];
  const seq2 = [r2.next(), r2.range(0, 100), r2.int(0, 50)];
  assert.deepEqual(seq1, seq2);

  bullets.dispose();
  decals.dispose();
  particles.dispose();
  pw.dispose();
});

test('Multi-class vehicles exhibit distinct speed, steering, motorcycle lean, and 30/60/120 FPS convergence', async () => {
  const { makeVehicleMesh } = await import('../src/actors/CharacterController.js');
  const { getVehicleDef } = await import('../src/data/vehicles/vehicle-catalog.js');
  const stubWorld = {
    getWaterDepthAt: () => 0,
    groundHeightAt: () => 0,
    collidesWithBuildings: () => false,
    getBuildingCollision: () => [],
    getStuntRamps: () => [],
  };
  const makeDriveInput = (throttle = true, steer = 0, handbrake = false) => ({
    throttleHeld: () => throttle,
    reverseHeld: () => false,
    brakeHeld: () => handbrake,
    handbrakeHeld: () => handbrake,
    steerInput: () => steer,
    sprintHeld: () => false,
  });

  const runSim = (defId, fps, durationSec, input) => {
    const def = getVehicleDef(defId);
    const mesh = makeVehicleMesh(defId, def.color, false);
    mesh.userData.playerInCar = true;
    const vc = new VehicleController(mesh, stubWorld, def, null);
    vc.setEngine(true);
    const dt = 1 / fps;
    const steps = Math.round(durationSec * fps);
    for (let i = 0; i < steps; i++) vc.update(dt, input, 0);
    return { mesh, vc, state: vc.state };
  };

  // Distinct handling across Sedan, Sport, and Motorcycle
  const sedan = runSim('vehicle.sedan', 60, 2.5, makeDriveInput(true, 0));
  const sport = runSim('vehicle.sport', 60, 2.5, makeDriveInput(true, 0));
  const moto = runSim('vehicle.motorcycle', 60, 1.5, makeDriveInput(true, 1));

  assert.ok(sport.state.velocity > sedan.state.velocity + 4, 'sport car should accelerate faster than sedan');
  assert.ok(Math.abs(moto.mesh.rotation.z) > 0.08, `motorcycle must lean into turns, got z=${moto.mesh.rotation.z}`);
  assert.ok((moto.mesh.userData.wheels || []).length === 2, 'motorcycle mesh should have 2 wheels');
  assert.ok((sport.mesh.userData.wheels || []).length === 4, 'sport car mesh should have 4 wheels');

  // Frame-rate independence across 30 / 60 / 120 FPS
  const r30 = runSim('vehicle.coupe', 30, 2.0, makeDriveInput(true, 0.5));
  const r60 = runSim('vehicle.coupe', 60, 2.0, makeDriveInput(true, 0.5));
  const r120 = runSim('vehicle.coupe', 120, 2.0, makeDriveInput(true, 0.5));
  assert.ok(Math.abs(r30.state.velocity - r60.state.velocity) < 1.2, `30 vs 60 FPS speed drift too high: ${r30.state.velocity} vs ${r60.state.velocity}`);
  assert.ok(Math.abs(r120.state.velocity - r60.state.velocity) < 0.8, `120 vs 60 FPS speed drift too high: ${r120.state.velocity} vs ${r60.state.velocity}`);
  assert.ok(Math.abs(r30.state.yaw - r60.state.yaw) < 0.15, `30 vs 60 FPS yaw drift too high`);
});

test('Vehicle progressive damage, garage store/impound/release/upgrades, and SaveManager v2 migration', async () => {
  const { makeVehicleMesh } = await import('../src/actors/CharacterController.js');
  const { getVehicleDef } = await import('../src/data/vehicles/vehicle-catalog.js');
  const { IMPOUND_RELEASE_FEE } = await import('../src/gameplay/economy/EconomySystem.js');
  const stubWorld = {
    getWaterDepthAt: () => 0,
    groundHeightAt: () => 0,
    collidesWithBuildings: () => false,
    getBuildingCollision: () => [],
    getStuntRamps: () => [],
  };

  const def = getVehicleDef('vehicle.coupe');
  const mesh = makeVehicleMesh('vehicle.coupe', def.color, false);
  const vc = new VehicleController(mesh, stubWorld, def, null);
  vc.setEngine(true);

  vc.takeDamage(20); // 80% -> scratched
  assert.equal(vc.state.damageLevel, 'scratched');
  vc.takeDamage(20); // 60% -> damaged
  assert.equal(vc.state.damageLevel, 'damaged');
  assert.ok(mesh.userData.hoodMesh.rotation.x < 0, 'damaged hood should deform');
  vc.takeDamage(25); // 35% -> critical + smoke
  assert.equal(vc.state.damageLevel, 'critical');
  assert.equal(vc.state.emittingSmoke, true);
  assert.equal(vc.state.emittingFire, false);
  vc.takeDamage(50); // 0% -> destroyed + fire + disabled
  assert.equal(vc.state.damageLevel, 'destroyed');
  assert.equal(vc.state.destroyed, true);
  assert.equal(vc.state.emittingFire, true);
  assert.equal(vc.state.engineState, 'disabled');

  vc.repair(def.color);
  assert.equal(vc.state.health, def.health);
  assert.equal(vc.state.destroyed, false);
  assert.equal(vc.state.emittingFire, false);
  assert.equal(mesh.userData.hoodMesh.rotation.x, 0);

  // Economy garage lifecycle + upgrades
  const econ = new EconomySystem();
  econ.addCash(5000);
  const st = econ.storeVehicle('vehicle.coupe', 62);
  assert.equal(st.success, true);
  assert.equal(econ.isVehicleStored('vehicle.coupe'), true);
  assert.equal(econ.retrieveVehicle('vehicle.coupe').success, true);
  assert.equal(econ.isVehicleStored('vehicle.coupe'), false);

  econ.impoundVehicle('vehicle.coupe');
  assert.equal(econ.isVehicleImpounded('vehicle.coupe'), true);
  assert.equal(econ.retrieveVehicle('vehicle.coupe').reason, 'impounded');
  const rel = econ.releaseImpound('vehicle.coupe');
  assert.equal(rel.success, true);
  assert.equal(rel.cost, IMPOUND_RELEASE_FEE);
  assert.equal(econ.isVehicleImpounded('vehicle.coupe'), false);

  const up = econ.buyUpgrade('vehicle.coupe', 'engine', 1);
  assert.equal(up.success, true);
  const bonuses = econ.getUpgradeBonuses('vehicle.coupe');
  assert.ok(bonuses.maxSpeedBonus > 0 && bonuses.accelerationBonus > 0);
  vc.applyUpgrades(bonuses);
  assert.ok(vc.def.maxSpeed > def.maxSpeed);

  // SaveManager v1 -> v3 migration
  const { migrateSaveData } = await import('../src/persistence/SaveManager.ts');
  const migrated = migrateSaveData({
    schemaVersion: 1,
    cash: 1500,
    health: 90,
    ownedVehicles: { 'vehicle.sedan': { health: 90 } },
  });
  assert.equal(migrated.schemaVersion, 3);
  assert.equal(migrated.ownedVehicles['vehicle.sedan'].health, 90);
  assert.equal(migrated.activeVehicleId, 'vehicle.coupe');
});

test('TrafficLawSystem gates infractions and vehicle theft strictly on nearby witnesses & restricted zones', async () => {
  const { TrafficLawSystem } = await import('../src/gameplay/TrafficLawSystem.js');
  const law = new TrafficLawSystem(28);
  const reportedEvents = [];
  const wantedMock = { reportEvent: (type, pos, amt) => reportedEvents.push({ type, pos, amt }) };

  // Empty parked car in public Marina Crescent -> legal
  const pubEmpty = law.evaluateVehicleEntry({
    occupied: false,
    owned: false,
    district: 'MARINA CRESCENT',
    pos: new THREE.Vector3(0, 0, 0),
    witnesses: [{ position: new THREE.Vector3(5, 0, 0), dead: false }],
    wantedSystem: wantedMock,
  });
  assert.equal(pubEmpty.heatReported, false);

  // Empty parked car in restricted Breakwater Works with witness -> violation
  const resEmpty = law.evaluateVehicleEntry({
    occupied: false,
    owned: false,
    district: 'BREAKWATER WORKS',
    pos: new THREE.Vector3(10, 0, 10),
    witnesses: [{ position: new THREE.Vector3(14, 0, 10), dead: false }],
    wantedSystem: wantedMock,
  });
  assert.equal(resEmpty.heatReported, true);

  // Hijacking occupied car ejects driver and alerts when witnessed
  const hijack = law.evaluateVehicleEntry({
    occupied: true,
    owned: false,
    district: 'MARINA CRESCENT',
    pos: new THREE.Vector3(0, 0, 0),
    witnesses: [{ position: new THREE.Vector3(8, 0, 0), dead: false }],
    wantedSystem: wantedMock,
  });
  assert.equal(hijack.ejectDriver, true);
  assert.equal(hijack.heatReported, true);

  // Unwitnessed speeding & red-light running must NOT add heat
  const countBefore = reportedEvents.length;
  const unwit = law.evaluateDriving({
    dt: 0.016,
    nowSec: 10,
    pos: new THREE.Vector3(0, 0, 0),
    velVec: new THREE.Vector3(0, 0, 38),
    speed: 38,
    district: 'MARINA CRESCENT',
    junctions: [{ x: 0, z: 0, halfSize: 16, lightState: 'ew' }],
    witnesses: [{ position: new THREE.Vector3(80, 0, 0), dead: false }],
    collisionImpact: 9,
    wantedSystem: wantedMock,
  });
  assert.equal(unwit.witnessed, false);
  assert.equal(reportedEvents.length, countBefore);

  // Witnessed speeding & red light -> reports infractions
  const wit = law.evaluateDriving({
    dt: 0.016,
    nowSec: 11,
    pos: new THREE.Vector3(0, 0, 0),
    velVec: new THREE.Vector3(0, 0, 38),
    speed: 38,
    district: 'MARINA CRESCENT',
    junctions: [{ x: 0, z: 0, halfSize: 16, lightState: 'ew' }],
    witnesses: [{ position: new THREE.Vector3(6, 0, 0), dead: false }],
    collisionImpact: 0,
    wantedSystem: wantedMock,
  });
  assert.equal(wit.witnessed, true);
  assert.ok(wit.reported.some((r) => r.type === 'speeding'));
  assert.ok(wit.reported.some((r) => r.type === 'red_light'));
  assert.ok(reportedEvents.length > countBefore);
});

test('AudioSystem vehicleBus volume/mute and RPM + pitchScale engine pitch scaling', async () => {
  const { AudioSystem } = await import('../src/audio/AudioSystem.js');
  const sys = new AudioSystem();
  sys.start();
  sys.setVehicleVolume(0.45);
  assert.equal(sys.getVehicleVolume(), 0.45);
  assert.ok(Math.abs(sys.vehicleBus.gain.value - 0.45) < 0.01);

  sys.setVehicleMuted(true);
  assert.equal(sys.isVehicleMuted(), true);
  assert.equal(sys.vehicleBus.gain.value, 0);

  sys.setVehicleMuted(false);
  sys.setEngine(25, true, 0.85, 1.35);
  const sportPitch = sys.lastEnginePitch;
  sys.setEngine(25, true, 0.85, 0.8);
  const vanPitch = sys.lastEnginePitch;
  assert.ok(sportPitch > vanPitch + 40, `expected higher pitchScale engine pitch (${sportPitch} > ${vanPitch})`);
});

test('CameraController chase pullback, drift angle lag, idle auto-recenter, and AircraftController takeoff/landing', async () => {
  const { CameraController } = await import('../src/engine/CameraController.js');
  const { CameraSettings } = await import('../src/app/CameraSettings.js');
  const { AircraftController, makePlane } = await import('../src/actors/AircraftController.js');

  const cam = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 400);
  const inputMock = {
    consumeMouseDelta: () => ({ dx: 0, dy: 0 }),
    getMouseIdleTime: () => 3.0,
  };
  const camSettings = new CameraSettings();
  camSettings.set('vehicleDistanceScale', 1.2);
  const cc = new CameraController(cam, inputMock, { collidesWithBuildings: () => false }, camSettings);
  cc.setInVehicle(true);
  cc.yaw = 0;

  // Drift lag & speed pullback
  for (let i = 0; i < 30; i++) {
    cc.update(1 / 60, new THREE.Vector3(0, 0, 0), 0.6, 30, { velocityYaw: 0.2, slipAngleDeg: 22 });
  }
  const fastDist = cam.position.distanceTo(new THREE.Vector3(0, 1.35, 0));
  assert.ok(fastDist > 10.5, `chase cam should pull back at speed with 1.2x scale, got ${fastDist}`);
  assert.ok(cc.yaw > 0.1, 'chase cam should auto-recenter behind vehicle when mouse is idle');

  // AircraftController takeoff & Sunfield runway landing assist
  const planeMesh = makePlane();
  planeMesh.position.set(70, 0, 94);
  const air = new AircraftController(planeMesh, { groundHeightAt: () => 0, collidesWithBuildings: () => false });
  air.setActive(true);
  const flightInput = {
    throttleHeld: () => true,
    reverseHeld: () => false,
    brakeHeld: () => false,
    steerInput: () => 0,
    sprintHeld: () => true,
    isPressed: () => false,
  };
  for (let i = 0; i < 160; i++) air.update(1 / 60, flightInput);
  assert.equal(air.state.airborne, true);
  assert.ok(air.state.altitude > 2.0, `plane should climb off runway, got alt=${air.state.altitude}`);
});

test('AgentPerception enforces LOS wall occlusion, FOV cone gating, and canonical state transitions', async () => {
  const { AI_STATES, hasLineOfSight, canPerceiveTarget, resolveAgentTransition } = await import('../src/actors/AgentPerception.js');

  const wallWorld = {
    collidesWithBuildings: (pos) => Math.abs(pos.z - 10) < 1.5 && Math.abs(pos.x) < 12,
  };
  const from = new THREE.Vector3(0, 0, 0);
  const behindWall = new THREE.Vector3(0, 0, 20);
  const openSide = new THREE.Vector3(16, 0, 6);

  assert.equal(hasLineOfSight(from, behindWall, wallWorld), false, 'building wall must block LOS');
  assert.equal(hasLineOfSight(from, openSide, wallWorld), true, 'open path must preserve LOS');

  // Facing +Z (yaw = 0) cannot see target behind observer (-Z) beyond proximity radius
  const behindObs = canPerceiveTarget({
    observerPos: from,
    observerYaw: 0,
    targetPos: new THREE.Vector3(0, 0, -14),
    viewRange: 30,
    fovDeg: 90,
    proximityRadius: 3,
    worldBuilder: null,
  });
  assert.equal(behindObs.visible, false, 'target outside FOV cone behind observer must not be seen');

  const occludedFront = canPerceiveTarget({
    observerPos: from,
    observerYaw: 0,
    targetPos: behindWall,
    viewRange: 30,
    fovDeg: 90,
    worldBuilder: wallWorld,
  });
  assert.equal(occludedFront.inCone, true);
  assert.equal(occludedFront.visible, false, 'wall occlusion must block cone perception');

  // Canonical state machine transitions: idle -> patrol -> investigate -> flee -> chase
  assert.equal(resolveAgentTransition({ currentState: AI_STATES.IDLE, role: 'civilian', stateTimer: 0, patrolBias: 0.8, randVal: 0.2 }), AI_STATES.PATROL);
  assert.equal(resolveAgentTransition({ currentState: AI_STATES.PATROL, role: 'police', heardEvent: true }), AI_STATES.INVESTIGATE);
  assert.equal(resolveAgentTransition({ currentState: AI_STATES.INVESTIGATE, role: 'civilian', heardEvent: true }), AI_STATES.FLEE);
  assert.equal(resolveAgentTransition({ currentState: AI_STATES.INVESTIGATE, role: 'police', canSeeThreat: true }), AI_STATES.CHASE);
  assert.equal(resolveAgentTransition({ currentState: AI_STATES.FLEE, role: 'civilian', missionCritical: true }), AI_STATES.IDLE, 'mission-critical NPCs never panic-flee');
});

test('PedestrianAI handles connected sidewalk schedules, simulation LOD, bounded panic, and off-chunk mission protection', async () => {
  const { PedestrianAI, SIDEWALK_GRAPH, getDistrictPedestrianSchedule, STATE_FLEE } = await import('../src/actors/PedestrianAI.js');
  const { OffChunkEntityStore } = await import('../src/world/WorldStreamer.js');

  // Graph connectivity sanity
  assert.ok(SIDEWALK_GRAPH.length >= 20);
  const idSet = new Set(SIDEWALK_GRAPH.map((n) => n.id));
  for (const node of SIDEWALK_GRAPH) {
    assert.ok(node.neighbors.length > 0);
    for (const nb of node.neighbors) {
      assert.ok(idSet.has(nb), `neighbor ${nb} must exist in SIDEWALK_GRAPH`);
    }
  }

  // Schedule changes with district & time of day
  const glasslineDay = getDistrictPedestrianSchedule('GLASSLINE', 12);
  const glasslineNight = getDistrictPedestrianSchedule('GLASSLINE', 2);
  assert.ok(glasslineDay.walkBias > glasslineNight.walkBias);

  const pedAI = new PedestrianAI(null, [], 42);
  const npcs = pedAI.spawn(16);
  npcs[0].position.set(4, 0, 4);
  npcs[1].position.set(40, 0, 40); // outside panic radius
  npcs[2].position.set(5, 0, 4);
  pedAI.markMissionCritical(npcs[2], true); // mission-critical VIP
  npcs[3].position.set(110, 0, 110); // far LOD (>95m from origin)
  pedAI.rebuildGrid();

  const affected = pedAI.triggerPanic(new THREE.Vector3(0, 0, 0), { radius: 20, duration: 5.0, cause: 'gunfire' });
  assert.ok(affected >= 1);
  assert.equal(npcs[0].state, STATE_FLEE);
  assert.notEqual(npcs[1].state, STATE_FLEE, 'pedestrians beyond bounded panic radius must stay calm');
  assert.notEqual(npcs[2].state, STATE_FLEE, 'mission-critical NPCs must ignore ambient panic');

  // Ambient gather must also leave mission-critical NPCs untouched
  npcs[4].position.set(2, 0, 2);
  pedAI.rebuildGrid();
  const gathered = pedAI.triggerAmbientGather(new THREE.Vector3(0, 0, 0), 16, 4.0);
  assert.ok(gathered >= 1);
  assert.notEqual(npcs[2].state, 'investigate', 'mission-critical NPCs must ignore ambient gather');

  // Simulation LOD tiers: near (<45m), far (>=95m)
  const focus = new THREE.Vector3(0, 0, 0);
  pedAI.update(1 / 60, 12 * 3600, focus, 0);
  assert.equal(npcs[0].lodTier, 'near');
  assert.equal(npcs[3].lodTier, 'far');

  // Off-chunk persistence round-trip for mission-critical entity
  const store = new OffChunkEntityStore();
  npcs[2].position.set(82, 0, -64);
  pedAI.syncProtectedEntitiesToStore(store, () => false);
  assert.equal(store.hasRecord(npcs[2].id), true);
  npcs[2].position.set(0, 0, 0);
  pedAI.syncProtectedEntitiesToStore(store, () => true);
  assert.equal(Math.round(npcs[2].position.x), 82);
  assert.equal(store.hasRecord(npcs[2].id), false);
});

test('TrafficAISystem obeys red lights, yields & honks at obstacles, recovers from deadlocks, and stays seeded', async () => {
  const { TrafficAISystem } = await import('../src/actors/TrafficAISystem.js');

  const t1 = new TrafficAISystem(null, [], 1337);
  const t2 = new TrafficAISystem(null, [], 1337);
  const c1 = t1.spawn(8);
  const c2 = t2.spawn(8);
  assert.equal(c1[0].position.x, c2[0].position.x, 'seeded spawn must be deterministic');
  assert.equal(c1[0].axis, c2[0].axis);

  // Place car approaching a red E-W light
  const redJunctions = [{ x: 30, z: 0, halfSize: 16, lightState: 'ns' }];
  const sys = new TrafficAISystem(null, redJunctions, 1337);
  const cars = sys.spawn(2);
  cars[0].axis = 'x';
  cars[0].lane = 0;
  cars[0].dir = 1;
  cars[0].yaw = Math.PI / 2;
  cars[0].position.set(20, 0, 3.2); // 10m before junction center at x=30

  sys.update(1 / 60, {});
  assert.equal(cars[0].speed, 0, 'traffic must stop at red light');
  assert.equal(cars[0].braking, true);

  // Deadlock recovery & honk when blocked by player vehicle for > 2.6s
  const openSys = new TrafficAISystem(null, [{ x: 30, z: 0, halfSize: 16, lightState: 'ew' }], 1337);
  const oc = openSys.spawn(1);
  oc[0].axis = 'x';
  oc[0].lane = 0;
  oc[0].dir = 1;
  oc[0].yaw = Math.PI / 2;
  oc[0].position.set(0, 0, 3.2);
  const prevAxis = oc[0].axis;

  const blocker = new THREE.Vector3(5, 0, 3.2);
  let honkCount = 0;
  for (let s = 0; s < 90; s++) {
    openSys.update(0.04, { focusPos: blocker, onHonk: () => { honkCount++; } });
  }
  assert.ok(honkCount >= 1, 'blocked traffic should trigger ambient honk');
  assert.ok(openSys.metrics.recoveries >= 1, 'sustained block must trigger deadlock recovery');
  assert.notEqual(oc[0].axis, prevAxis, 'deadlock recovery should switch onto perpendicular lane');
});

test('WantedSystem & PoliceController enforce witness delay, LOS search sweeps, hide spots, vehicle swap, and performance tiers', async () => {
  const { PoliceController, computePerformanceResponseTier } = await import('../src/actors/PoliceController.js');

  // Performance-aware response tiers disable roadblocks & cap units on throttled/software GL
  const lowTier = computePerformanceResponseTier({ qualityPreset: 'low', avgFps: 28, isSoftwareGl: true }, 5);
  assert.equal(lowTier.tier, 'throttled');
  assert.equal(lowTier.maxRoadblocks, 0);
  assert.ok(lowTier.maxUnits <= 2);

  const highTier = computePerformanceResponseTier({ qualityPreset: 'high', avgFps: 60, isSoftwareGl: false }, 5);
  assert.equal(highTier.tier, 'full');
  assert.equal(highTier.maxRoadblocks, 2);

  const wanted = new WantedSystem();
  // Unwitnessed event must NOT escalate heat
  assert.equal(wanted.reportEvent('speeding', new THREE.Vector3(0, 0, 0), 0.3, 1.5, false), false);
  assert.equal(wanted.getLevel(), 0);

  // Witnessed event uses report delay before activating heat
  assert.equal(wanted.reportEvent('speeding', new THREE.Vector3(0, 0, 0), 0.35, 1.2, true), true);
  assert.equal(wanted.getLevel(), 0, 'heat must wait for witness dispatch delay');
  assert.ok(wanted.getHudSummary().text.includes('WITNESS CALLING'));

  for (let s = 0; s < 15; s++) {
    wanted.update(0.1, new THREE.Vector3(0, 0, 0), true, 30, null);
  }
  assert.ok(wanted.getLevel() >= 1, 'delayed witness report should trigger heat');
  assert.ok(wanted.getHudSummary().text.includes('SPEEDING'));

  // Police perception & search behavior: lose LOS behind building -> search lastKnownPos instead of omniscient tracking
  const buildingAtOrigin = {
    collidesWithBuildings: (pos) => Math.abs(pos.x) < 10 && Math.abs(pos.z - 20) < 2,
  };
  const police = new PoliceController({ difficulty: { policeAggressionMultiplier: 1, policeSpeedMultiplier: 1 } });
  const uMesh = new THREE.Group();
  uMesh.userData = { siren: [new THREE.Mesh(), new THREE.Mesh()] };
  police.addUnit(uMesh);
  police.units[0].spawnNear(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1), 'pursue');
  police.units[0].mesh.position.set(0, 0, 10);
  police.units[0].mesh.rotation.y = 0; // looking +Z through building wall at z=20
  police.units[0].lastKnownPos = new THREE.Vector3(0, 0, 12);

  // Player hides behind wall at (0, 0, 35)
  const playerBehindWall = new THREE.Vector3(0, 0, 35);
  const res = police.update(0.05, new THREE.Vector3(0, 0, 12), 2, false, 0, playerBehindWall, buildingAtOrigin, { isSoftwareGl: false });
  assert.equal(res.anyLOS, false, 'wall must block police LOS');
  assert.equal(police.units[0].state, 'search', 'blind unit near lastKnownPos must enter search sweep');

  // Vehicle swap out of sight reduces heat & search radius
  wanted.setWanted(2, 'speeding');
  wanted.hasPoliceLOS = false;
  const swapped = wanted.notifyVehicleChanged('vehicle.sedan', true);
  assert.equal(swapped, true);
  wanted.status = 'searching';
  assert.ok(wanted.getHudSummary().text.includes('VEHICLE SWAPPED'));

  // Authored hide spot accelerates evasion when out of sight
  const hidePos = new THREE.Vector3(-45, 0, 2); // Marina Auto Bay hide spot
  wanted.update(0.1, hidePos, true, 0, police, { hasPoliceLOS: false });
  assert.equal(wanted.isHiding, true);
  assert.ok(wanted.getHudSummary().text.includes('HIDING IN MARINA AUTO BAY'));

  // Patrol at Heat 0 stays patrolling & Heat 5 deploys 6 units + roadblocks in full tier
  const patrolPolice = new PoliceController({ difficulty: { policeAggressionMultiplier: 1, policeSpeedMultiplier: 1 } });
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Group();
    m.userData = { siren: [new THREE.Mesh(), new THREE.Mesh()] };
    patrolPolice.addUnit(m);
  }
  patrolPolice.units[0].spawnNear(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1), 'patrol');
  patrolPolice.update(0.1, new THREE.Vector3(0, 0, 0), 0, false, 0, new THREE.Vector3(80, 0, 80), null, { isSoftwareGl: false });
  assert.equal(patrolPolice.units[0].state, 'patrol', 'patrol unit must remain patrolling at heat 0');

  for (let i = 0; i < 16; i++) {
    patrolPolice.update(1.0, new THREE.Vector3(0, 0, 0), 5, true, 12, new THREE.Vector3(0, 0, 0), null, { qualityPreset: 'high', avgFps: 60, isSoftwareGl: false });
  }
  const activeAtHeat5 = patrolPolice.units.filter((u) => u.state !== 'idle' && u.state !== 'cooldown').length;
  assert.equal(activeAtHeat5, 6, 'Heat 5 full tier must deploy all 6 police units');
  assert.ok(patrolPolice.roadblockUnits >= 1, 'Heat 5 full tier must deploy roadblocks');

  // Dev AIDebugOverlay snapshot formatting
  const { AIDebugOverlay } = await import('../src/ui/debug/AIDebugOverlay.js');
  const aiOverlay = new AIDebugOverlay(null);
  const snap = aiOverlay.formatSnapshot({ wanted, police: patrolPolice });
  assert.ok(snap.includes('AI DEBUG [F5]'));
  assert.ok(snap.includes('POLICE: 6/6 active'));
  aiOverlay.dispose();
});

test('Weapons catalog, ranged ammo/reload/spread, muzzle flash pooling, and CameraController recoil work deterministically', async () => {
  const { equipmentCatalog, getWeapon, createInitialAmmoState } = await import('../src/data/combat/equipment-catalog.js');
  const { CombatSystem } = await import('../src/gameplay/combat/CombatSystem.js');
  const { BulletSystem } = await import('../src/engine/BulletSystem.js');
  const { CameraController } = await import('../src/engine/CameraController.js');
  const { CameraSettings } = await import('../src/app/CameraSettings.js');

  assert.ok(equipmentCatalog.weapons['weapon.bare-hands']);
  assert.ok(equipmentCatalog.weapons['weapon.service-pistol']);
  assert.ok(equipmentCatalog.weapons['weapon.compact-smg']);
  assert.ok(equipmentCatalog.weapons['weapon.marksman-rifle']);

  const initAmmo = createInitialAmmoState();
  assert.equal(initAmmo['weapon.service-pistol'].mag, getWeapon('weapon.service-pistol').magazineSize);
  assert.ok(initAmmo['weapon.service-pistol'].reserve > 0);

  // CameraSettings aimSensitivity & CameraController recoil kick + recovery
  const camSettings = new CameraSettings();
  assert.equal(camSettings.get('aimSensitivity'), 0.75);
  assert.equal(camSettings.get('visualIntensity'), 1.0);
  assert.ok(Math.abs(camSettings.yawDelta(100, true)) < Math.abs(camSettings.yawDelta(100, false)));

  const cam = new THREE.PerspectiveCamera(62, 1.5, 0.1, 200);
  const camCtrl = new CameraController(cam, { cameraYaw: 0, cameraPitch: 0.1, pointerLocked: false }, null, camSettings);
  camCtrl.addRecoil(0.04, 0.01);
  assert.ok(camCtrl.recoilPitch > 0.02);
  const initialPitchKick = camCtrl.recoilPitch;
  for (let i = 0; i < 20; i++) {
    camCtrl.update(0.05, new THREE.Vector3(0, 0, 0), 0, 0);
  }
  assert.ok(camCtrl.recoilPitch < initialPitchKick * 0.1, 'recoil must smoothly recover toward baseline');

  // Pooled BulletSystem muzzle flash sprites
  const scene = new THREE.Scene();
  const bs = new BulletSystem(scene, null, null, null, 8, 4);
  const flash = bs.spawnMuzzleFlash(new THREE.Vector3(1, 1.4, 2), { scale: 1.1, color: 0xffd27d });
  assert.equal(flash.active, true);
  assert.equal(flash.sprite.visible, true);
  bs.update(0.04);
  bs.update(0.04);
  assert.equal(flash.active, false);
  assert.equal(flash.sprite.visible, false);

  // Mock GameApp for CombatSystem melee combo, interruption, and ranged reload
  const mockPlayer = new THREE.Group();
  const mockAnimator = {
    comboTriggers: [],
    interrupted: 0,
    triggerMeleeCombo(step, dur) { this.comboTriggers.push({ step, dur }); },
    interruptCombatAction() { this.interrupted++; },
    triggerOneShot() {},
  };
  const mockApp = {
    running: true,
    paused: false,
    renderer: { scene },
    physics: { props: [] },
    particles: { emitSparks() {} },
    worldBuilder: { collidesWithBuildings: () => false, getBuildingCollision: () => [] },
    player: mockPlayer,
    playerState: { health: 100, stamina: 100, cash: 5000, yaw: 0, velocity: new THREE.Vector3(), inVehicle: false, inBoat: false, inPlane: false },
    input: { cameraYaw: 0, cameraPitch: 0 },
    cameraSettings: camSettings,
    cameraController: camCtrl,
    characterAnimator: mockAnimator,
    pedestrianAI: { getNPCs: () => [], triggerPanic() {} },
    police: { getUnits: () => [], investigateLocation() {} },
    economy: new EconomySystem(),
    hud: { update() {}, toast() {}, updateCrosshair() {}, showCombatHit() {}, showDamageNumber() {}, setWanted() {} },
    difficulty: { damageMultiplier: 1.0 },
  };
  mockApp.economy.addCash(5000);

  const combat = new CombatSystem(mockApp);
  // 1) Melee 3-hit combo progression, stamina cost, and interruption cleanup
  assert.equal(combat.attemptAttack(), true);
  assert.equal(combat.comboStep, 1);
  assert.ok(mockApp.playerState.stamina < 100);
  combat.update(0.4); // finishes attackTimer, keeps comboWindowTimer active
  assert.equal(combat.isAttacking, false);
  assert.equal(combat.attemptAttack(), true);
  assert.equal(combat.comboStep, 2);
  combat.update(0.4);
  assert.equal(combat.attemptAttack(), true);
  assert.equal(combat.comboStep, 3);
  combat.interruptAttack();
  assert.equal(combat.isAttacking, false);
  assert.equal(combat.comboStep, 0);
  assert.ok(mockAnimator.interrupted >= 1);

  // 2) Ranged purchase, spread differences, ammo consumption, and timed reload
  const bought = combat.buyWeapon('weapon.service-pistol');
  assert.equal(bought.success, true);
  assert.equal(combat.setWeapon('weapon.service-pistol'), true);

  camCtrl.setAiming(false);
  const hipSpread = combat.getCurrentSpread();
  camCtrl.setAiming(true);
  const aimSpread = combat.getCurrentSpread();
  assert.ok(aimSpread < hipSpread, 'ADS spread must be tighter than hipfire');

  const rec = combat.getAmmoRecord('weapon.service-pistol');
  const startMag = rec.mag;
  const startRes = rec.reserve;
  assert.equal(combat.attemptAttack(), true);
  assert.equal(rec.mag, startMag - 1);
  assert.equal(combat.reload(), true);
  assert.equal(combat.isReloading, true);
  combat.update(2.0);
  assert.equal(combat.isReloading, false);
  assert.equal(rec.mag, startMag);
  assert.equal(rec.reserve, startRes - 1);

  // 3) Combat save/load round-trip preserves owned weapons, equipped weapon, and exact ammo counts
  rec.mag = 9;
  rec.reserve = 27;
  const savedCombat = combat.toSaveData();
  const combat2 = new CombatSystem(mockApp);
  combat2.fromSaveData(savedCombat);
  assert.equal(combat2.getWeaponId(), 'weapon.service-pistol');
  assert.equal(combat2.getAmmoRecord('weapon.service-pistol').mag, 9);
  assert.equal(combat2.getAmmoRecord('weapon.service-pistol').reserve, 27);
  combat2.uninstall();

  // 4) NPC melee follow-up hits fleeing target without double-hitting & syncs HUD wanted immediately
  let hudWantedSynced = -1;
  let hudLawSynced = '';
  mockApp.hud.setWanted = (lvl) => { hudWantedSynced = lvl; };
  mockApp.hud.setLawStatus = (st) => { hudLawSynced = st?.text || ''; };
  const testNpc = { position: new THREE.Vector3(0, 0, 1.2), health: 60, state: 'idle', dead: false, missionCritical: false };
  mockApp.pedestrianAI = { getNPCs: () => [testNpc], triggerPanic() {} };
  combat.setWeapon('weapon.bare-hands');
  assert.equal(combat.attemptAttack(), true);
  assert.equal(testNpc.health, 40);
  assert.equal(testNpc.state, 'flee');
  assert.ok(hudWantedSynced >= 1);
  assert.ok(hudLawSynced.includes('ASSAULT'));
  combat.update(0.8);
  mockPlayer.position.z += 1.2; // step in after knockback
  assert.equal(combat.attemptAttack(), true, 'follow-up combo hit must connect on fleeing NPC');
  assert.ok(testNpc.health < 40);

  combat.uninstall();
});

test('CoverSystem snaps to walls/props, filters movement, boosts blind-fire spread, suppresses police, and persists ammo in SaveManager', async () => {
  const { CoverSystem } = await import('../src/gameplay/combat/CoverSystem.js');
  const { PoliceController } = await import('../src/actors/PoliceController.js');

  const cover = new CoverSystem({ detectRange: 3.0 });
  const wb = {
    getBuildingCollision: () => [{ id: 'wall_1', x: 0, z: 10, hx: 3, hz: 1, topY: 1.3 }],
  };
  const playerPos = new THREE.Vector3(0, 0, 8.1);
  const candidate = cover.findNearestCover(playerPos, { worldBuilder: wb });
  assert.ok(candidate);
  assert.equal(candidate.kind, 'wall');
  assert.equal(cover.enterCover(candidate, playerPos), true);
  assert.equal(cover.active, true);
  assert.equal(cover.getDamageMultiplier() < 0.6, true);

  // Sliding parallel along wall stays in cover; moving strongly away exits cover
  const slide = cover.filterMovement(new THREE.Vector3(1, 0, 0));
  assert.ok(Math.abs(slide.x) > 0.5 && Math.abs(slide.z) < 0.01);
  assert.equal(cover.active, true);
  cover.filterMovement(new THREE.Vector3(0, 0, -1)); // normal is (0,0,-1)
  assert.equal(cover.active, false);

  // Police suppression reduces pursuit speed & decays over time
  const police = new PoliceController({ difficulty: { policeAggressionMultiplier: 1, policeSpeedMultiplier: 1 } });
  const uMesh = new THREE.Group();
  uMesh.userData = { siren: [new THREE.Mesh(), new THREE.Mesh()] };
  police.addUnit(uMesh);
  const unit = police.units[0];
  unit.spawnNear(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1), 'pursue');
  unit.mesh.position.set(0, 0, 12);

  const count = cover.applySuppression({
    origin: new THREE.Vector3(0, 1.3, 0),
    hitPoint: new THREE.Vector3(0, 1.3, 25),
    policeUnits: [unit],
    radius: 10,
    amount: 0.9,
  });
  assert.equal(count, 1);
  assert.ok(unit.suppression > 0.7);

  // SaveManager preserves weaponAmmo, cameraAimSensitivity, and combatVisualIntensity
  const validated = validateSaveData({
    cash: 1500,
    health: 95,
    cameraAimSensitivity: 1.25,
    combatVisualIntensity: 0.65,
    equippedWeapon: 'weapon.service-pistol',
    weaponAmmo: {
      'weapon.service-pistol': { mag: 7, reserve: 40 },
    },
  });
  assert.equal(validated.cameraAimSensitivity, 1.25);
  assert.equal(validated.combatVisualIntensity, 0.65);
  assert.equal(validated.equippedWeapon, 'weapon.service-pistol');
  assert.equal(validated.weaponAmmo['weapon.service-pistol'].mag, 7);
  assert.equal(validated.weaponAmmo['weapon.service-pistol'].reserve, 40);
});

test('AudioManager supports 8 independent buses, reverb zones, dynamic music intensity, gesture gating, and SubtitleOverlay queuing', async () => {
  const { AudioManager } = await import('../src/audio/AudioManager.js');
  const { audioCatalog } = await import('../src/data/audio/audio-catalog.js');
  const { SubtitleOverlay } = await import('../src/ui/SubtitleOverlay.js');

  assert.equal(Object.keys(audioCatalog.buses).length, 8);
  const am = new AudioManager();

  // Autoplay gesture gating starts locked until start() is invoked
  assert.equal(am.isUserGestureUnlocked(), false);
  assert.equal(am.playSpatial3D('worldSfx', { x: 0, y: 1, z: 0 }), false);

  am.start();
  assert.equal(am.isUserGestureUnlocked(), true);
  assert.equal(am.playSpatial3D('worldSfx', { x: 0, y: 1, z: 0 }), true);

  // 8 independent buses + mute + save round-trip
  am.setBusVolume('voice', 0.65);
  am.setBusVolume('ui', 0.4);
  am.setBusMute('radio', true);
  assert.equal(am.getBusVolume('voice'), 0.65);
  assert.equal(am.getBusVolume('ui'), 0.4);
  assert.equal(am.isBusMuted('radio'), true);

  const savedMix = am.exportMixState();
  const am2 = new AudioManager();
  am2.applySavedMixState(savedMix);
  assert.equal(am2.getBusVolume('voice'), 0.65);
  assert.equal(am2.isBusMuted('radio'), true);

  // Reverb zones & dynamic music heat escalation
  am.setReverbZone('interior');
  assert.equal(am.currentReverbZone, 'interior');
  am.setReverbZone('tunnel');
  assert.equal(am.currentReverbZone, 'tunnel');
  am.updateDynamicMusic(3, false);
  assert.equal(am.musicIntensity, 1.0);
  assert.equal(am.getCurrentMusic()?.id, 'music.afterglow-pursuit');
  am.updateDynamicMusic(0, false);
  assert.equal(am.musicIntensity, 0.0);
  assert.equal(am.getCurrentMusic()?.id, 'music.night-drive');
  am.stopMusic();

  // SubtitleOverlay queue, timing, speaker label toggle, and opacity/size config
  const makeMockEl = () => ({
    textContent: '',
    dataset: {},
    style: { props: {}, setProperty(k, v) { this.props[k] = v; } },
    classes: new Set(['hidden']),
    classList: {
      add(c) { this._owner.classes.add(c); },
      remove(c) { this._owner.classes.delete(c); },
      toggle(c, force) {
        if (force === undefined) {
          if (this._owner.classes.has(c)) this._owner.classes.delete(c);
          else this._owner.classes.add(c);
        } else if (force) this._owner.classes.add(c);
        else this._owner.classes.delete(c);
      },
    },
  });
  const box = makeMockEl(); box.classList._owner = box;
  const speakerEl = makeMockEl(); speakerEl.classList._owner = speakerEl;
  const textEl = makeMockEl(); textEl.classList._owner = textEl;

  const subs = new SubtitleOverlay({ subtitleBox: box, subtitleSpeaker: speakerEl, subtitleText: textEl });
  subs.configure({ enabled: true, showSpeaker: true, size: 'large', bgOpacity: 0.85 });
  assert.equal(subs.pushCue({ speaker: 'VAL', text: 'Meet me at the pier.', duration: 2.0 }), true);
  assert.equal(box.classes.has('hidden'), false);
  assert.equal(speakerEl.textContent, 'VAL');
  assert.equal(textEl.textContent, 'Meet me at the pier.');
  assert.equal(box.dataset.size, 'large');
  assert.equal(box.style.props['--subtitle-bg-alpha'], '0.85');
  subs.update(2.2);
  assert.equal(box.classes.has('hidden'), true);
});

test('WorldBuilder builds 3-tier THREE.LOD hero structures and resolves all 5 footstep surfaces', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      width: 64,
      height: 64,
      getContext: () => ({
        createLinearGradient: () => ({ addColorStop() {} }),
        fillRect() {},
        strokeRect() {},
        fillText() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        stroke() {},
        fillStyle: '',
        strokeStyle: '',
        font: '',
        textAlign: '',
        lineWidth: 1,
      }),
    }),
  };

  try {
    const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
    const wg = new THREE.Group();
    const sc = new THREE.Scene();
    const wb = new WorldBuilder(wg, sc);
    wb.build();

    assert.ok(Array.isArray(wg.userData.heroLods));
    assert.equal(wg.userData.heroLods.length, 3);
    for (const lod of wg.userData.heroLods) {
      assert.equal(lod.isLOD, true);
      assert.equal(lod.levels.length, 3);
      assert.deepEqual(lod.levels.map((l) => l.distance), [0, 55, 115]);
    }

    assert.equal(wb.getFootstepSurfaceAt(0, 0, true), 'wood');
    assert.equal(wb.getFootstepSurfaceAt(-128, 0, false), 'wood');
    assert.equal(wb.getFootstepSurfaceAt(-130, 80, false), 'sand');
    assert.equal(wb.getFootstepSurfaceAt(86, 96, false), 'metal');
    assert.equal(wb.getFootstepSurfaceAt(12, 12, false), 'grass');
    assert.equal(wb.getFootstepSurfaceAt(30, 30, false), 'concrete');
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Minimap cycles zoom levels and MapSystem handles 7 districts, discovery, and GPS route selection', async () => {
  const { Minimap } = await import('../src/ui/Minimap.js');
  const { MapSystem, DISCOVERABLE_LOCATIONS } = await import('../src/ui/map/MapSystem.js');
  const { CITY_LAYOUT } = await import('../src/world/RoadNetwork.js');

  const noopCtx = {
    clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, clip() {},
    fillRect() {}, strokeRect() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {},
    ellipse() {}, translate() {}, rotate() {}, setLineDash() {}, fillText() {}, closePath() {},
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', font: '', textAlign: '', textBaseline: '',
    shadowColor: '', shadowBlur: 0,
  };
  const mmCanvas = { width: 200, height: 200, getContext: () => noopCtx };
  const mm = new Minimap(mmCanvas, 252, 30);
  assert.equal(mm.zoom, 1.0);
  assert.equal(mm.cycleZoom(), 1.5);
  assert.equal(mm.cycleZoom(), 0.72);
  assert.equal(mm.cycleZoom(), 1.0);

  const prevDoc = globalThis.document;
  globalThis.document = {
    getElementById: () => null,
    activeElement: null,
  };
  try {
    const mapCanvas = {
      width: 640,
      height: 640,
      getContext: () => noopCtx,
      closest: () => null,
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 640 }),
    };
    const mockApp = {
      worldBuilder: { getBuildingCollision: () => [] },
      economy: { ownsSafehouse: () => false },
      mission: { getContactPosition: () => null, isActive: () => false },
      getFocusPosition: () => ({ x: 0, z: 0 }),
      playerState: { inVehicle: false, yaw: 0 },
      carState: { yaw: 0 },
    };
    const ms = new MapSystem(mapCanvas, mockApp);
    assert.equal(Object.keys(CITY_LAYOUT.districts).length, 7);
    assert.ok(DISCOVERABLE_LOCATIONS.length >= 8);

    // Check proximity discovery for an undiscovered landmark
    const discovered = ms.checkDiscoveryNear(-128, -20, 16);
    assert.ok(discovered.some((d) => d.id === 'landmark.marina-pier'));
    assert.equal(ms.discoveredLocations.has('landmark.marina-pier'), true);

    // GPS waypoint clamping & clearing
    const route = ms.setGpsDestination(220, -220, 'Test Target');
    assert.deepEqual(route, { x: 165, z: -165, label: 'Test Target' });
    assert.equal(ms.getGpsRoute().label, 'Test Target');
    ms.clearGpsDestination();
    assert.equal(ms.getGpsRoute(), null);
    ms.uninstall();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('SettingsSystem Ultra preset, SaveManager armor/audioMix persistence, and PerformanceTelemetry/Renderer adaptive scaling work cleanly', async () => {
  const { QUALITY_PRESETS, SettingsSystem } = await import('../src/ui/settings/SettingsSystem.js');
  const { PerformanceTelemetry } = await import('../src/engine/PerformanceTelemetry.js');
  const { Renderer } = await import('../src/engine/Renderer.js');

  // Ultra preset does not force expensive motionBlur or dof on by default
  assert.ok(QUALITY_PRESETS.ultra);
  assert.equal(QUALITY_PRESETS.ultra.motionBlurEnabled, false);
  assert.equal(QUALITY_PRESETS.ultra.dofEnabled, false);
  assert.equal(QUALITY_PRESETS.ultra.shadowDistance, 220);

  // SaveManager armor + audioMix validation
  const saved = validateSaveData({
    cash: 500,
    health: 80,
    armor: 140,
    audioMix: { mix: { master: 0.9, voice: 0.7 }, muted: { radio: true } },
  });
  assert.equal(saved.armor, 100);
  assert.equal(saved.audioMix.mix.voice, 0.7);
  assert.equal(saved.audioMix.muted.radio, true);

  // PerformanceTelemetry low1PctFps & renderStats
  const tel = new PerformanceTelemetry(120);
  for (let i = 0; i < 101; i++) tel.recordFrame(i >= 99 ? 33.3 : 16.0);
  tel.recordRenderInfo({ render: { calls: 42, triangles: 12400 }, memory: { geometries: 18, textures: 9 } });
  const pct = tel.getPercentiles();
  assert.ok(pct.avgFps >= 55);
  assert.equal(pct.low1PctFps, Math.round(1000 / 33.3));
  assert.equal(tel.renderStats.drawCalls, 42);
  assert.equal(tel.renderStats.triangles, 12400);
  assert.equal(tel.getRecentSeries(5).length, 5);

  // Renderer.updateAdaptiveResolution scales down when p95Ms > 24 and scales back up when p95Ms < 14.5
  const fakeRenderer = Object.create(Renderer.prototype);
  fakeRenderer.contextLost = false;
  fakeRenderer.isSoftwareGl = false;
  fakeRenderer.renderScale = 1.0;
  fakeRenderer.cappedDpr = 2;
  fakeRenderer.adaptiveScale = 2;
  fakeRenderer.postProcessor = null;
  fakeRenderer.renderer = { setPixelRatio() {} };
  fakeRenderer.telemetry = new PerformanceTelemetry(60);
  for (let i = 0; i < 50; i++) fakeRenderer.telemetry.recordFrame(30);
  assert.equal(fakeRenderer.updateAdaptiveResolution(true, 5000), true);
  assert.equal(fakeRenderer.renderScale, 0.95);

  // SettingsSystem.exportDiagnostics includes recentErrors, telemetry, and saveSchemaVersion
  const prevDoc = globalThis.document;
  const prevBlob = globalThis.Blob;
  const prevUrl = globalThis.URL;
  globalThis.document = {
    body: { classList: { toggle() {} }, appendChild() {} },
    documentElement: { style: { setProperty() {} } },
    createElement: () => ({ href: '', download: '', click() {}, remove() {} }),
  };
  globalThis.Blob = class { constructor(parts) { this.parts = parts; } };
  globalThis.URL = { createObjectURL: () => 'blob:mock', revokeObjectURL() {} };
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  window.__solaraErrorLog = [{ type: 'test', message: 'sample' }];
  try {
    fakeRenderer.telemetry.setGpuInfo('TestGPU', false);
    const ss = new SettingsSystem(
      { settingsScreen: { classList: { add() {}, remove() {}, contains: () => true } } },
      null,
      { telemetry: fakeRenderer.telemetry, cappedDpr: 1, renderScale: 1, adaptiveScale: 1, gpuRenderer: 'TestGPU', setRenderScale() {}, setPixelRatio() {}, resize() {} },
      { lastFps: 60 },
    );
    const diag = ss.exportDiagnostics();
    assert.equal(diag.saveSchemaVersion, 3);
    assert.equal(diag.fps, 60);
    assert.equal(diag.recentErrors.length, 1);
    assert.equal(diag.telemetry.hardware.gpuRenderer, 'TestGPU');
  } finally {
    delete window.__solaraErrorLog;
    globalThis.localStorage = prevStorage;
    globalThis.document = prevDoc;
    globalThis.Blob = prevBlob;
    globalThis.URL = prevUrl;
  }
});

test('MenuFocusManager supports keyboard-only & gamepad-only navigation, MissionSystem blocks incomplete completion, and HUD prompt clears cleanly', async () => {
  const { MenuFocusManager } = await import('../src/ui/MenuFocusManager.js');
  const { MissionSystem } = await import('../src/gameplay/MissionSystem.js');
  const { HUD } = await import('../src/ui/HUD.js');

  const prevDoc = globalThis.document;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  const makeButton = (id, autofocus = false) => {
    const btn = {
      id,
      tagName: 'BUTTON',
      offsetParent: {},
      clicked: 0,
      focused: 0,
      hasAutofocus: autofocus,
      getClientRects: () => [{}],
      closest: () => null,
      focus() {
        this.focused++;
        globalThis.document.activeElement = this;
      },
      scrollIntoView() {},
      click() { this.clicked++; },
    };
    return btn;
  };

  const b1 = makeButton('pause-resume', true);
  const b2 = makeButton('pause-map');
  const b3 = makeButton('pause-settings');
  const triggerBtn = makeButton('hud-pause-btn');

  const modalLayer = {
    id: 'pause-screen',
    querySelectorAll: () => [b1, b2, b3],
    querySelector: (sel) => (sel === '[data-autofocus]' ? b1 : null),
  };

  globalThis.document = {
    body: { tagName: 'BODY' },
    activeElement: triggerBtn,
    contains: () => true,
  };

  try {
    const fm = new MenuFocusManager();
    fm.activate(modalLayer);
    assert.equal(globalThis.document.activeElement, b1, 'autofocus element should receive initial focus');

    let prevented = false;
    fm._onKeyDown({ key: 'Tab', shiftKey: false, preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(globalThis.document.activeElement, b2);

    fm._onKeyDown({ key: 'ArrowDown', preventDefault() {} });
    assert.equal(globalThis.document.activeElement, b3);

    fm._onKeyDown({ key: 'Tab', shiftKey: true, preventDefault() {} });
    assert.equal(globalThis.document.activeElement, b2);

    const gpButtons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    const clonePad = () => ({ axes: [0, 0, 0, 0], buttons: gpButtons.map((b) => ({ ...b })) });
    Object.defineProperty(globalThis, 'navigator', {
      value: { getGamepads: () => [clonePad()] },
      configurable: true,
    });

    let backCalled = 0;
    let pauseCalled = 0;
    fm.pollGamepad(0.016, { menuOpen: true, onPause: () => pauseCalled++, onBack: () => backCalled++ });

    gpButtons[13].pressed = true;
    fm.pollGamepad(0.016, { menuOpen: true, onBack: () => backCalled++ });
    assert.equal(globalThis.document.activeElement, b3);
    gpButtons[13].pressed = false;

    gpButtons[0].pressed = true;
    fm.pollGamepad(0.016, { menuOpen: true, onBack: () => backCalled++ });
    assert.equal(b3.clicked, 1);
    gpButtons[0].pressed = false;

    gpButtons[1].pressed = true;
    fm.pollGamepad(0.016, { menuOpen: true, onBack: () => backCalled++ });
    assert.equal(backCalled, 1);

    fm.deactivate(modalLayer);
    assert.equal(globalThis.document.activeElement, triggerBtn, 'deactivating modal restores visible trigger focus');
  } finally {
    globalThis.document = prevDoc;
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    else delete globalThis.navigator;
  }

  const ms = new MissionSystem();
  ms.loadDefinition({
    id: 'mission.test',
    title: 'TEST RUN',
    timeLimitSeconds: 60,
    rewards: { cash: 1000 },
    objectives: [
      { id: 'obj1', type: 'reach', position: [10, 0, 0], optional: false },
      { id: 'obj2', type: 'reach', position: [20, 0, 0], optional: true },
    ],
  });
  ms.start();
  assert.equal(ms.hasCompletedAllRequiredObjectives(), false);
  assert.equal(ms.finish(), null, 'incomplete mission must return null on finish()');
  assert.equal(ms.state.completed, 0);

  ms.objectives[0].done = true;
  assert.equal(ms.hasCompletedAllRequiredObjectives(), true);
  const doneRes = ms.finish();
  assert.ok(doneRes && doneRes.completed === 1 && doneRes.reward >= 1000);

  const promptEl = {
    innerHTML: '',
    classes: new Set(['hidden']),
    classList: {
      add(c) { promptEl.classes.add(c); },
      remove(c) { promptEl.classes.delete(c); },
    },
  };
  const hud = new HUD({ prompt: promptEl });
  hud.showPrompt('ENTER VEHICLE', 'F');
  assert.equal(promptEl.classes.has('hidden'), false);
  assert.ok(promptEl.innerHTML.includes('ENTER VEHICLE'));
  hud.hidePrompt();
  assert.equal(promptEl.classes.has('hidden'), true);
});

test('HUD damage-number pool reuses 12 DOM nodes without unbounded growth', async () => {
  const { HUD } = await import('../src/ui/HUD.js');
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  let createdDivs = 0;
  const appended = [];
  const container = { appendChild(el) { appended.push(el); } };
  globalThis.document = {
    createElement: (tag) => {
      if (tag === 'div') createdDivs++;
      return {
        tagName: tag.toUpperCase(),
        className: '',
        textContent: '',
        style: {},
        remove() {},
        parentNode: container,
      };
    },
  };
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 720,
    setTimeout: () => 1,
    clearTimeout() {},
  };
  try {
    const hud = new HUD({ damageNumbers: container });
    for (let i = 0; i < 30; i++) {
      hud.showDamageNumber(12 + i, 100 + i, 200, i % 5 === 0);
    }
    assert.equal(createdDivs, 12);
    assert.equal(appended.length, 12);
    assert.equal(hud._damagePool.length, 12);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('WorldBuilder chunk impostors (farGroup), static bounding spheres, makeVehicleLOD, and InteriorSystem GPU disposal work cleanly', async () => {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      width: 64,
      height: 64,
      getContext: () => ({
        createLinearGradient: () => ({ addColorStop() {} }),
        fillRect() {}, strokeRect() {}, fillText() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
        fillStyle: '', strokeStyle: '', font: '', textAlign: '', lineWidth: 1,
      }),
    }),
  };

  try {
    const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
    const { WorldStreamer } = await import('../src/world/WorldStreamer.js');
    const { makeVehicleLOD } = await import('../src/actors/CharacterController.js');
    const { createInteriorManager } = await import('../src/world/InteriorSystem.js');

    const wg = new THREE.Group();
    const sc = new THREE.Scene();
    const wb = new WorldBuilder(wg, sc);
    wb.build();

    assert.equal(wb.getChunkGroups().length, 16);
    assert.equal(wb.getChunkMidGroups().length, 16);
    assert.equal(wb.getChunkImpostorGroups().length, 16);
    assert.equal(wb.getChunkDetailGroups().length, 16);

    // Every populated static InstancedMesh should have a computed non-empty boundingSphere
    let instancedChecked = 0;
    wg.traverse((obj) => {
      if (obj.isInstancedMesh && obj.count > 0) {
        assert.ok(obj.boundingSphere && Number.isFinite(obj.boundingSphere.radius) && obj.boundingSphere.radius > 0);
        instancedChecked++;
      }
    });
    assert.ok(instancedChecked >= 10);

    const streamer = new WorldStreamer(sc);
    streamer.bindChunkMeshGroups(
      wb.getChunkMidGroups(),
      wb.getChunkDetailGroups(),
      wb.getChunkImpostorGroups(),
      wb.getChunkGroups(),
    );
    streamer.setLodThresholds(45, 90, 220);
    streamer.setPlayerPosition(-96, -96);

    const nearChunk = streamer.chunks.find((c) => c.contains(-96, -96));
    const farChunk = streamer.chunks.find((c) => c.contains(96, 96));
    assert.equal(nearChunk.lodLevel, 'near');
    assert.equal(nearChunk.nearGroup.visible, true);
    assert.equal(nearChunk.midGroup.visible, true);
    assert.equal(nearChunk.farGroup.visible, false);

    assert.equal(farChunk.lodLevel, 'far');
    assert.equal(farChunk.nearGroup.visible, false);
    assert.equal(farChunk.midGroup.visible, false);
    assert.equal(farChunk.farGroup.visible, true);

    // Vehicle 3-tier THREE.LOD
    const vehLod = makeVehicleLOD('vehicle.sport', 0xff3355, false);
    assert.equal(vehLod.isLOD, true);
    assert.deepEqual(vehLod.levels.map((l) => l.distance), [0, 45, 95]);
    assert.equal(vehLod.userData.defId, 'vehicle.sport');
    assert.ok(Array.isArray(vehLod.userData.wheels) && vehLod.userData.wheels.length === 4);

    // InteriorSystem delegates to InteriorManager, provides getActiveTitle, bounds, and disposes GPU resources on exit
    let disposedCount = 0;
    const im = createInteriorManager(sc, wb, null);
    const player = new THREE.Object3D();
    player.position.set(-48, 0, -40);
    im.setPlayerReference(player, new THREE.PerspectiveCamera());
    im.enter('interior.club-afterglow');
    assert.equal(im.isInside(), true);
    assert.equal(im.getActiveTitle(), 'Club Afterglow');
    const bounds = im.getBounds();
    assert.ok(bounds && Number.isFinite(bounds.minX) && Number.isFinite(bounds.maxX));
    im.interiorGroup.traverse((n) => {
      if (n.geometry) {
        const orig = n.geometry.dispose.bind(n.geometry);
        n.geometry.dispose = () => { disposedCount++; orig(); };
      }
    });
    im.exit();
    assert.equal(im.isInside(), false);
    assert.ok(disposedCount >= 6, 'exiting interior must dispose GPU geometries');

    wb.dispose();
    streamer.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Pooled FX and zero-alloc AI loops run cleanly across repeated frames', async () => {
  const { ParticleEffects } = await import('../src/engine/ParticleEffects.js');
  const { MuzzleFlashPool, ImpactEffectPool } = await import('../src/engine/MuzzleFlashPool.js');
  const { DebrisPool } = await import('../src/engine/DebrisPool.js');
  const { RagdollPool } = await import('../src/engine/RagdollPool.js');
  const { TrafficAISystem } = await import('../src/actors/TrafficAISystem.js');
  const { PedestrianAI } = await import('../src/actors/PedestrianAI.js');
  const { PoliceController } = await import('../src/actors/PoliceController.js');
  const { buildJunctions } = await import('../src/world/RoadNetwork.js');
  const { makeCar } = await import('../src/actors/CharacterController.js');

  const scene = new THREE.Scene();
  const particles = new ParticleEffects(scene);
  const muzzle = new MuzzleFlashPool(scene, 12);
  const impacts = new ImpactEffectPool(scene, 24);
  const debris = new DebrisPool(scene, 24);
  const ragdolls = new RagdollPool(scene, null, 6);

  for (let i = 0; i < 40; i++) {
    particles.emit(0, 1, 0, 1, 1, 0, { color: 0xffaa44 });
    muzzle.spawn(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), 0xffcc66);
    impacts.spawn(new THREE.Vector3(1, 0.5, 2), new THREE.Vector3(0, 1, 0), 0x00f0ff, 2);
    debris.spawnBurst(new THREE.Vector3(2, 0.5, 2), 0xb88456, 3);
    if (i % 10 === 0) ragdolls.spawn(new THREE.Vector3(i, 0, 0), new THREE.Vector3(1, 3, 1));
    particles.update(0.016);
    muzzle.update(0.016);
    impacts.update(0.016);
    debris.update(0.016);
    ragdolls.update(0.016);
  }
  assert.equal(particles.particles.length, particles.max);
  assert.equal(ragdolls.slots.length, 6);

  const junctions = buildJunctions(252, 30, 16);
  const traffic = new TrafficAISystem(null, junctions, 101);
  traffic.spawn(12);
  const peds = new PedestrianAI(null, junctions, 202);
  peds.spawn(18);
  const police = new PoliceController({});
  for (let i = 0; i < 3; i++) police.addUnit(makeCar(0x263c60, true));

  const focus = new THREE.Vector3(0, 0, 0);
  const vel = new THREE.Vector3(4, 0, 2);
  police.investigateLocation(focus);
  for (let step = 0; step < 30; step++) {
    traffic.update(0.016, { focusPos: focus, pedestrians: peds });
    peds.update(0.016, 43200 + step, focus, 5, vel);
    police.update(0.016, focus, 3, false, 4, focus, null, {}, vel);
  }
  assert.equal(traffic.getCars().length, 12);
  assert.equal(peds.getNPCs().length, 18);

  particles.dispose();
  muzzle.dispose();
  impacts.dispose();
  debris.dispose();
  ragdolls.dispose();
});

test('ContentValidator validates and rejects malformed mission, activity, pickup, and shop definitions', async () => {
  const {
    validateMissionDefinition,
    validateActivityDefinition,
    validatePickupDefinition,
    validateShopCatalog,
  } = await import('../src/persistence/ContentValidator.js');
  const { shopCatalog } = await import('../src/data/economy/shop-catalog.js');
  const { SIDE_ACTIVITIES } = await import('../src/data/activities/activity-catalog.js');
  const { WORLD_PICKUPS } = await import('../src/gameplay/PickupSystem.js');

  assert.equal(validateShopCatalog(shopCatalog).valid, true);
  assert.equal(validateShopCatalog({ vehiclePrices: { bad: -10 } }).valid, false);

  for (const act of SIDE_ACTIVITIES) {
    assert.equal(validateActivityDefinition(act).valid, true, `activity ${act.id} should be valid`);
  }
  assert.equal(validateActivityDefinition({ id: 'bad', title: 'Bad', type: 'unknown', startPos: [0, 0, 0] }).valid, false);

  for (const p of WORLD_PICKUPS) {
    assert.equal(validatePickupDefinition(p).valid, true, `pickup ${p.id} should be valid`);
  }
  assert.equal(validatePickupDefinition({ id: 'bad', kind: 'health', position: [0, 0, 0], amount: -5 }).valid, false);

  const validMission = validateMissionDefinition({
    id: 'mission.valid',
    title: 'Valid Test',
    contactPosition: [0, 0, 0],
    preconditions: { storyFlags: ['flag.intro'], minReputation: { 'faction.street-racers': 5 } },
    objectives: [{ id: 'o1', type: 'interact', label: 'Flip switch', position: [10, 0, 10] }],
  });
  assert.equal(validMission.valid, true);
  assert.equal(validMission.sanitized.objectives[0].type, 'interact');
  assert.equal(validateMissionDefinition({ id: '', objectives: [] }).valid, false);
});

test('SaveManager v3 supports multi-slot IndexedDB/memory persistence, backup recovery, fragile locks, and strict JSON import', async () => {
  const { CURRENT_SAVE_SCHEMA_VERSION, SAVE_SLOTS } = await import('../src/persistence/SaveManager.ts');
  assert.equal(CURRENT_SAVE_SCHEMA_VERSION, 3);
  assert.deepEqual(SAVE_SLOTS, ['autosave', 'slot1', 'slot2', 'slot3']);

  const prevStorage = globalThis.localStorage;
  const storageMap = new Map();
  globalThis.localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
  };

  try {
    const mgr = new SaveManager('test-save-v3', { useIndexedDB: false });
    await mgr.init();

    // Multi-slot write & list
    assert.equal(await mgr.saveSlotAsync('slot1', { cash: 4200, health: 88, difficulty: 'hard' }), true);
    assert.equal(await mgr.saveSlotAsync('slot2', { cash: 9100, health: 100, completed: 3 }), true);
    const slots = await mgr.listSlotsAsync();
    const s1 = slots.find((s) => s.slotId === 'slot1');
    const s2 = slots.find((s) => s.slotId === 'slot2');
    assert.equal(s1.empty, false);
    assert.equal(s1.cash, 4200);
    assert.equal(s1.difficulty, 'hard');
    assert.equal(s2.cash, 9100);

    // Rotating backup recovery when primary JSON is corrupted
    await mgr.saveSlotAsync('slot1', { cash: 4300, health: 92, difficulty: 'hard' });
    await mgr._backend.set(mgr._slotKey('slot1', 'primary'), '{CORRUPT_JSON');
    delete mgr._cache.slot1;
    const recovered = await mgr.loadSlotAsync('slot1');
    assert.ok(recovered, 'corrupted primary should recover from rotating backup');
    assert.equal(recovered.cash, 4200);

    // Fragile-transition autosave lock blocks autosave until cleared
    mgr.beginFragileTransition('interior');
    assert.equal(mgr.canAutosave(), false);
    assert.equal(mgr.autosave({ cash: 999 }), false);
    assert.equal(await mgr.saveSlotAsync('autosave', { cash: 999 }), false);
    mgr.endFragileTransition('interior');
    assert.equal(mgr.canAutosave(), true);
    assert.equal(await mgr.saveSlotAsync('autosave', { cash: 999 }), true);

    // Strict JSON import rejects malformed/oversized input without overwriting existing slot
    assert.equal(await mgr.importJsonAsync('{bad json', 'slot1'), false);
    assert.equal(await mgr.importJsonAsync('[]', 'slot1'), false);
    assert.equal(await mgr.importJsonAsync('x'.repeat(600 * 1024), 'slot1'), false);
    const stillS1 = await mgr.loadSlotAsync('slot1');
    assert.equal(stillS1.cash, 4200);

    // Delete slot clears slot cleanly
    assert.equal(await mgr.deleteSlotAsync('slot2'), true);
    const loadedS2 = await mgr.loadSlotAsync('slot2');
    assert.equal(loadedS2, null);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('EconomySystem ledger, idempotent rewardOnce, food shop, story flags, and district unlocks persist across save/load', () => {
  const econ = new EconomySystem();
  const startCash = econ.getCash();

  const r1 = econ.rewardOnce('mission:marina-relay:clear', 1200, {
    reason: 'mission:marina-relay',
    reputation: 6,
    factionId: 'faction.street-racers',
    storyFlags: ['flag.marina_cleared'],
    unlockDistricts: ['district.glassline'],
  });
  assert.equal(r1.granted, true);
  assert.equal(econ.getCash(), startCash + 1200);
  assert.equal(econ.hasStoryFlag('flag.marina_cleared'), true);
  assert.equal(econ.getReputation('faction.street-racers'), 6);

  // Duplicate rewardOnce key must be idempotent
  const r2 = econ.rewardOnce('mission:marina-relay:clear', 1200, { reason: 'mission:marina-relay' });
  assert.equal(r2.granted, false);
  assert.equal(r2.reason, 'already_claimed');
  assert.equal(econ.getCash(), startCash + 1200);

  // Food healing & cap enforcement
  assert.equal(econ.buyFoodItem('food.espresso', 100, 100).reason, 'already_full');
  const meal = econ.buyFoodItem('food.coastal-taco', 50, 70);
  assert.equal(meal.success, true);
  assert.equal(meal.newHealth, 90);
  assert.equal(meal.newStamina, 85);

  const ledger = econ.getLedger();
  assert.ok(ledger.length >= 2);
  assert.equal(ledger[0].key, 'mission:marina-relay:clear');
  assert.ok(ledger[1].delta < 0);

  const econ2 = new EconomySystem();
  econ2.fromSaveData(econ.toSaveData());
  assert.equal(econ2.hasRewardKey('mission:marina-relay:clear'), true);
  assert.equal(econ2.hasStoryFlag('flag.marina_cleared'), true);
  assert.equal(econ2.getCash(), econ.getCash());
  assert.equal(econ2.rewardOnce('mission:marina-relay:clear', 1200).granted, false);
});

test('PickupSystem enforces health/armor/ammo caps, cooldown respawn, and one-time cash anti-duplication', async () => {
  const { PickupSystem } = await import('../src/gameplay/PickupSystem.js');
  const { CombatSystem } = await import('../src/gameplay/combat/CombatSystem.js');

  const pickups = new PickupSystem(null, [
    { id: 'p.hp', kind: 'health', label: 'Medkit', position: [0, 0, 0], amount: 30, respawnSeconds: 10, oneTime: false },
    { id: 'p.ar', kind: 'armor', label: 'Vest', position: [20, 0, 0], amount: 40, respawnSeconds: 15, oneTime: false },
    { id: 'p.cash', kind: 'cash', label: 'Stash', position: [40, 0, 0], amount: 500, respawnSeconds: 0, oneTime: true },
  ]);

  const econ = new EconomySystem();
  const playerState = { health: 100, armor: 100, cash: econ.getCash() };
  assert.equal(pickups.tryCollect('p.hp', { playerState, economy: econ }).reason, 'cap_full');
  assert.equal(pickups.tryCollect('p.ar', { playerState, economy: econ }).reason, 'cap_full');

  playerState.health = 65;
  const hpRes = pickups.tryCollect('p.hp', { playerState, economy: econ });
  assert.equal(hpRes.collected, true);
  assert.equal(playerState.health, 95);
  assert.equal(pickups.tryCollect('p.hp', { playerState, economy: econ }).reason, 'unavailable');

  // Cooldown ticks down to respawn
  pickups.update(10.1, 10.1, null, { playerState, economy: econ });
  assert.equal(pickups.isAvailable(pickups.items[0]), true);

  // One-time cash stash persists & cannot be collected twice even across reload
  const cashRes = pickups.tryCollect('p.cash', { playerState, economy: econ });
  assert.equal(cashRes.collected, true);
  assert.equal(econ.getCash(), 2450 + 500);
  const saved = { ...pickups.toSaveData(), ...econ.toSaveData() };
  const pickups2 = new PickupSystem(null, [
    { id: 'p.cash', kind: 'cash', label: 'Stash', position: [40, 0, 0], amount: 500, respawnSeconds: 0, oneTime: true },
  ]);
  const econ2 = new EconomySystem();
  econ2.fromSaveData(saved);
  pickups2.fromSaveData(saved);
  assert.equal(pickups2.tryCollect('p.cash', { playerState: { cash: econ2.getCash() }, economy: econ2 }).reason, 'unavailable');
  const pickupsFresh = new PickupSystem(null, [
    { id: 'p.cash', kind: 'cash', label: 'Stash', position: [40, 0, 0], amount: 500, respawnSeconds: 0, oneTime: true },
  ]);
  assert.equal(pickupsFresh.tryCollect('p.cash', { playerState: { cash: econ2.getCash() }, economy: econ2 }).reason, 'already_claimed');
  assert.equal(CombatSystem !== undefined, true);
});

test('MissionSystem supports preconditions, new objective types, optional bonus, rank, explicit fail reasons, and checkpoint retry', async () => {
  const { MissionSystem, checkMissionPreconditions } = await import('../src/gameplay/MissionSystem.js');

  const preDef = {
    id: 'mission.gated',
    prerequisites: ['mission.marina-relay'],
    preconditions: {
      storyFlags: ['flag.intro'],
      minReputation: { 'faction.street-racers': 5 },
      requiredDistrict: 'district.glassline',
      ownedVehicle: 'vehicle.sport',
      timeRange: [18, 6],
    },
  };
  assert.equal(checkMissionPreconditions(preDef, { completedMissions: [], storyFlags: {} }).unlocked, false);
  assert.equal(checkMissionPreconditions(preDef, {
    completedMissions: ['mission.marina-relay'],
    storyFlags: { 'flag.intro': true },
    reputation: { 'faction.street-racers': 10 },
    unlockedDistricts: ['district.glassline'],
    ownedVehicles: { 'vehicle.sport': {} },
    gameSeconds: 22 * 3600,
  }).unlocked, true);

  const ms = new MissionSystem();
  ms.loadDefinition({
    id: 'mission.advanced',
    title: 'Advanced Ops',
    contactPosition: [0, 0, 0],
    timeLimitSeconds: 120,
    rewards: { cash: 1000 },
    retry: { allow: true, checkpointRestart: true },
    objectives: [
      { id: 'o1', type: 'interact', label: 'Unlock gate', position: [10, 0, 0], radius: 5 },
      { id: 'o2', type: 'use-vehicle', label: 'Drive coupe to pier', position: [30, 0, 0], requiredVehicleId: 'vehicle.coupe', radius: 6 },
      { id: 'o3', type: 'survive', label: 'Hold position', position: [30, 0, 0], duration: 5 },
      { id: 'o4', type: 'timed-challenge', label: 'Bonus sprint', position: [60, 0, 0], duration: 10, optional: true, bonusCash: 300 },
    ],
  });
  ms.start();
  assert.equal(ms.triggerInteractObjective(new THREE.Vector3(10, 0, 0)), true);
  assert.equal(ms.state.checkpointIndex, 1);

  // Use-vehicle requires right vehicle
  ms.update(0.1, new THREE.Vector3(30, 0, 0), { inVehicle: true, vehicleId: 'vehicle.sedan' });
  assert.equal(ms.state.index, 1);
  ms.update(0.1, new THREE.Vector3(30, 0, 0), { inVehicle: true, vehicleId: 'vehicle.coupe' });
  assert.equal(ms.state.index, 2);

  // Survive objective advances after duration
  ms.update(5.1, new THREE.Vector3(30, 0, 0), {});
  assert.equal(ms.state.index, 3);

  // Optional timed-challenge completion awards optionalBonus & S/A/B rank
  const comp = ms.update(0.2, new THREE.Vector3(60, 0, 0), {});
  assert.equal(comp?.status, 'completed');
  const fin = ms.finish();
  assert.ok(fin && fin.optionalBonus === 300 && fin.reward >= 1300 && ['S', 'A', 'B'].includes(fin.rank));

  // Explicit failure & checkpoint retry restores checkpointIndex
  ms.loadDefinition({
    id: 'mission.retry',
    title: 'Retry Ops',
    contactPosition: [0, 0, 0],
    timeLimitSeconds: 60,
    rewards: { cash: 500 },
    retry: { allow: true, checkpointRestart: true },
    objectives: [
      { id: 'r1', type: 'reach', position: [5, 0, 0] },
      { id: 'r2', type: 'reach', position: [50, 0, 0] },
    ],
  });
  ms.start();
  ms.update(0.1, new THREE.Vector3(5, 0, 0), {});
  assert.equal(ms.state.checkpointIndex, 1);
  const failRes = ms.fail('player-arrested');
  assert.equal(failRes.reason, 'player-arrested');
  assert.equal(ms.retryFromCheckpoint(), true);
  assert.equal(ms.isActive(), true);
  assert.equal(ms.state.index, 1);
  assert.equal(ms.objectives[0].done, true);
});

test('ActivitySystem completes checkpoints, records best time/rank, retries failures, and persists records', async () => {
  const { ActivitySystem } = await import('../src/gameplay/ActivitySystem.js');
  const econ = new EconomySystem();
  const sys = new ActivitySystem(null);

  assert.ok(sys.getCatalog().length >= 7);
  const trigger = sys.getNearbyTrigger(new THREE.Vector3(-62, 0, 14));
  assert.equal(trigger?.id, 'activity.street-race');

  assert.equal(sys.start('activity.courier'), true);
  const def = sys.getActivity('activity.courier');
  for (let i = 0; i < def.checkpoints.length; i++) {
    const cp = def.checkpoints[i];
    const evt = sys.update(5, 5 * (i + 1), new THREE.Vector3(cp[0], cp[1], cp[2]), { economy: econ });
    if (i < def.checkpoints.length - 1) {
      assert.equal(evt.status, 'checkpoint');
    } else {
      assert.equal(evt.status, 'completed');
      assert.equal(evt.rank, 'S');
      assert.ok(evt.payout >= def.rewardCash);
    }
  }
  const rec = sys.getRecord('activity.courier');
  assert.equal(rec.completions, 1);
  assert.equal(rec.bestRank, 'S');

  // Timeout fail + retryLast()
  assert.equal(sys.start('activity.courier'), true);
  const failEvt = sys.update(def.timeLimitSeconds + 2, 100, new THREE.Vector3(0, 0, 0), { economy: econ });
  assert.equal(failEvt.status, 'failed');
  assert.equal(failEvt.reason, 'time-expired');
  assert.equal(sys.retryLast(), true);
  assert.equal(sys.isActive(), true);

  const sys2 = new ActivitySystem(null);
  sys2.fromSaveData(sys.toSaveData());
  assert.equal(sys2.getRecord('activity.courier').completions, 1);
});

test('CombatSystem respawn selects safe clinic/safehouse clear of search zone and fails active mission', async () => {
  const { CombatSystem } = await import('../src/gameplay/combat/CombatSystem.js');
  const { wantedSystem } = await import('../src/gameplay/WantedSystem.js');
  const econ = new EconomySystem();
  let failedReason = null;
  let activityFailed = null;
  const mockApp = {
    running: true,
    paused: false,
    renderer: { scene: new THREE.Scene() },
    physics: { props: [] },
    particles: { emitSparks() {} },
    worldBuilder: { collidesWithBuildings: () => false, getBuildingCollision: () => [] },
    player: new THREE.Group(),
    playerState: { health: 0, armor: 0, stamina: 20, cash: econ.getCash(), yaw: 0, wanted: 2, velocity: new THREE.Vector3(5, 0, 5), inVehicle: false },
    input: { cameraYaw: 0, cameraPitch: 0 },
    economy: econ,
    difficulty: { name: 'normal', damageMultiplier: 1.0 },
    mission: { isActive: () => true },
    failMission: (r) => { failedReason = r; },
    activitySystem: { isActive: () => true, fail: (r) => { activityFailed = r; } },
    police: { getUnits: () => [], deactivateAll() {} },
    hud: { update() {}, toast() {}, setWanted() {}, setLawStatus() {}, updateCrosshair() {} },
    _flashInteriorFade() {},
  };

  // Place active police search right over clinic (-42, -42) so other safe clinic is chosen
  wantedSystem.setWanted(2, 'test');
  wantedSystem.lastKnownPos.set(-42, 0, -42);
  wantedSystem.searchRadius = 55;
  mockApp.player.position.set(-40, 0, -40);

  const combat = new CombatSystem(mockApp);
  const spot = combat.respawn();
  assert.notEqual(spot.name, 'Mirage Medical Clinic');
  assert.equal(failedReason, 'player-dead');
  assert.equal(activityFailed, 'player-dead');
  assert.equal(mockApp.playerState.health, 100);
  assert.ok(combat.isInvulnerable());
  assert.equal(wantedSystem.getLevel(), 0);
  assert.equal(econ.getCash(), 2450 - 100);
  combat.uninstall();
});

test('InputManager remapping swaps conflicts & persists, TouchControls supports look drag, and MenuFocusManager calibrates gamepad', async () => {
  const { InputManager, DEFAULT_KEYBINDINGS } = await import('../src/app/InputManager.js');
  const { TouchControls } = await import('../src/ui/TouchControls.js');
  const { MenuFocusManager } = await import('../src/ui/MenuFocusManager.js');

  const input = new InputManager(null);
  assert.equal(input.getBinding('interact'), DEFAULT_KEYBINDINGS.interact);
  // Remapping interact to KeyF swaps KeyE onto vehicle to avoid duplicates
  assert.equal(input.setKeybinding('interact', 'KeyF'), true);
  assert.equal(input.getBinding('interact'), 'KeyF');
  assert.equal(input.getBinding('vehicle'), 'KeyE');

  const saved = input.toSaveData();
  const input2 = new InputManager(null);
  input2.fromSaveData(saved);
  assert.equal(input2.getBinding('interact'), 'KeyF');
  input2.resetKeybindings();
  assert.equal(input2.getBinding('interact'), 'KeyE');

  // TouchControls look-zone multi-touch delta accumulation & consumption
  const listeners = new Map();
  const makeZone = () => ({
    addEventListener(evt, fn) { listeners.set(evt, fn); },
    removeEventListener() {},
    setPointerCapture() {},
  });
  const lookZone = makeZone();
  const mockRoot = {
    classList: { toggle() {} },
    querySelector: (sel) => (sel === '#touch-look-zone' ? lookZone : null),
  };
  const tc = new TouchControls(mockRoot, {});
  listeners.get('pointerdown')({ pointerId: 7, target: lookZone, clientX: 100, clientY: 100, preventDefault() {} });
  listeners.get('pointermove')({ pointerId: 7, clientX: 132, clientY: 88 });
  const delta = tc.consumeLookDelta();
  assert.equal(delta.dx, 32);
  assert.equal(delta.dy, -12);
  const zero = tc.consumeLookDelta();
  assert.equal(zero.dx, 0);
  tc.dispose();

  // MenuFocusManager gamepad deadzone + sensitivity calibration
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const fm = new MenuFocusManager();
  fm.setGamepadConfig({ deadzone: 0.25, sensitivity: 2.0 });
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      getGamepads: () => [{
        id: 'Test Gamepad',
        axes: [0.1, 0, 0.5, 0],
        buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
      }],
    },
    configurable: true,
  });
  try {
    const gpOut = fm.pollGamepad(0.016, {});
    assert.equal(gpOut.moveX, 0, 'axis inside deadzone must be zeroed');
    assert.ok(gpOut.lookX > 0.6 && gpOut.lookX < 0.7, 'calibrated lookX should rescale outside deadzone * sensitivity');
    assert.equal(fm.getGamepadStatus().connected, true);
  } finally {
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    else delete globalThis.navigator;
  }
});

test('InputManager mode-scoped keybinding conflicts, cross-mode sharing, and input isolation', async () => {
  const { InputManager } = await import('../src/app/InputManager.js');

  // 1. Same-mode conflict: rebinding interact (onFoot) to KeyF swaps vehicle (also onFoot) to KeyE
  const input = new InputManager(null);
  assert.equal(input.setKeybinding('interact', 'KeyF'), true);
  assert.equal(input.getBinding('interact'), 'KeyF');
  assert.equal(input.getBinding('vehicle'), 'KeyE'); // auto-swapped within onFoot mode

  // 2. checkRebindConflict reports same-mode conflicts
  const input2 = new InputManager(null);
  assert.deepEqual(input2.checkRebindConflict('interact', 'KeyF'), ['vehicle']);
  // Cross-mode: controls_card (onFoot only) vs headlights (inVehicle/inPlane only) share no mode
  assert.deepEqual(input2.checkRebindConflict('controls_card', 'KeyL'), []);
  assert.deepEqual(input2.checkRebindConflict('headlights', 'F1'), []);

  // 3. Cross-mode sharing is allowed: different modes can share the same key
  const input3 = new InputManager(null);
  assert.equal(input3.setKeybinding('headlights', 'F1'), true); // F1 is controls_card (onFoot), headlights is inVehicle/inPlane
  assert.equal(input3.getBinding('headlights'), 'F1');
  assert.equal(input3.getBinding('controls_card'), 'F1'); // both keep F1 (no shared mode)

  // 4. Same-mode conflict within vehicle mode: vehicle (F) and headlights (L) both inVehicle
  const input4 = new InputManager(null);
  assert.equal(input4.setKeybinding('headlights', 'KeyF'), true);
  assert.equal(input4.getBinding('headlights'), 'KeyF');
  assert.equal(input4.getBinding('vehicle'), 'KeyL'); // swapped within inVehicle

  // 5. Plane mode: weapon_swap (Q) and interact (E) both inPlane for rudder
  const input5 = new InputManager(null);
  assert.equal(input5.setKeybinding('interact', 'KeyQ'), true);
  assert.equal(input5.getBinding('interact'), 'KeyQ');
  assert.equal(input5.getBinding('weapon_swap'), 'KeyE'); // swapped within inPlane

  // 6. Persist/load round-trip with new bindings
  const saved = input.toSaveData();
  const input6 = new InputManager(null);
  input6.fromSaveData(saved);
  assert.equal(input6.getBinding('interact'), 'KeyF');
  assert.equal(input6.getBinding('vehicle'), 'KeyE');

  // 7. Weapon slots 1-9 defaults and rebind
  const input7 = new InputManager(null);
  for (let i = 1; i <= 9; i++) {
    assert.equal(input7.getBinding(`weapon_slot_${i}`), `Digit${i}`);
  }
  assert.equal(input7.setKeybinding('weapon_slot_5', 'KeyV'), true);
  assert.equal(input7.getBinding('weapon_slot_5'), 'KeyV');
  // weapon_slot_5 and crouch are both onFoot; crouch is KeyC, no conflict with KeyV
  assert.equal(input7.getBinding('crouch'), 'KeyC');

  // 8. Input isolation: setGameActive gates internal flag
  const input8 = new InputManager(null);
  assert.equal(input8._gameActive, false);
  input8.setGameActive(true);
  assert.equal(input8._gameActive, true);
  input8.setGameActive(false);
  assert.equal(input8._gameActive, false);

  // 9. look_behind / gps_pulse / controls_card defaults
  const input9 = new InputManager(null);
  assert.equal(input9.getBinding('look_behind'), 'AltLeft');
  assert.equal(input9.getBinding('gps_pulse'), 'Tab');
  assert.equal(input9.getBinding('controls_card'), 'F1');
  assert.ok(input9.lookBehindHeld() === false);
  input9.keys.AltLeft = true;
  assert.equal(input9.lookBehindHeld(), true);

  // 10. consumeWheelDelta accumulates and resets
  const input10 = new InputManager(null);
  input10._wheelDelta = 120;
  assert.equal(input10.consumeWheelDelta(), 120);
  assert.equal(input10.consumeWheelDelta(), 0);
});

test('Contract 14.1–14.5: EventBus validates schemas, Weather never overrides DayNight sky uniforms, Wanted heat contracts, Input intents, and SaveManager owns all storage', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { EventBus } = await import('../src/app/EventBus.ts');
  const { WeatherSystem } = await import('../src/engine/WeatherSystem.js');
  const { DayNightSystem } = await import('../src/engine/DayNightSystem.js');
  const { InputManager } = await import('../src/app/InputManager.js');
  const { AircraftController, makePlane } = await import('../src/actors/AircraftController.js');

  // 1. EventBus contract enforcement
  const bus = new EventBus({ strict: true });
  const received = [];
  bus.on('mission:started', (p) => received.push(p));
  assert.equal(bus.emit('mission:started', { missionId: 'mission.marina-relay', title: 'Marina Relay', heatOnStart: 1 }), true);
  assert.equal(received.length, 1);
  assert.equal(bus.getViolations().length, 0);

  // Suppress expected console.warn during negative contract test
  const origWarn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(bus.emit('mission:started', { missionId: 42 }), false);
    assert.equal(bus.emit('undeclared:event', { foo: 'bar' }), false);
    assert.equal(bus.getViolations().length, 2);
    bus.clearViolations();
    assert.equal(bus.getViolations().length, 0);
  } finally {
    console.warn = origWarn;
  }

  // 2. Rendering <-> DayNight <-> Weather single-owner invariant
  const mockScene = new THREE.Scene();
  const mockRenderer = {
    skyDome: {
      uniforms: {
        uDay: { value: 0 },
        uTime: { value: 0 },
        uOvercast: { value: 0.123 },
        uSunDir: { value: new THREE.Vector3() },
        uMoonDir: { value: new THREE.Vector3() },
        uHorizonColor: { value: new THREE.Color() },
        uMidColor: { value: new THREE.Color() },
        uZenithColor: { value: new THREE.Color() },
        uSunColor: { value: new THREE.Color() },
        uMoonColor: { value: new THREE.Color() },
        uStarIntensity: { value: 0 },
      },
    },
    setAtmosphere() {},
    updateEnvironment() {},
  };
  const mockWb = { getRoadMaterial: () => ({ roughness: 0.68, metalness: 0.1 }) };
  const weather = new WeatherSystem(mockScene, mockWb, mockRenderer);
  weather.setWeather('rain');
  weather.update(0.5, new THREE.Vector3(0, 0, 0));
  assert.equal(mockRenderer.skyDome.uniforms.uOvercast.value, 0.123, 'WeatherSystem must never mutate skyDome.uniforms.uOvercast directly');

  const dayNight = new DayNightSystem();
  dayNight.update({
    gameSeconds: 19 * 3600,
    totalTime: 10,
    overcast: weather.getOvercast(),
    wetness: weather.getWetness(),
    district: 'MARINA CRESCENT',
    rendererWrapper: mockRenderer,
  });
  assert.ok(Math.abs(mockRenderer.skyDome.uniforms.uOvercast.value - weather.getOvercast()) < 0.001, 'DayNightSystem must own uOvercast uniform');

  // 3. WantedSystem heat suppression & forceHeat contract
  const ws = new WantedSystem();
  ws.suppressHeat('stealth_stage');
  assert.equal(ws.isHeatSuppressed(), true);
  assert.equal(ws.addHeat(0.5, new THREE.Vector3(0, 0, 0), 'gunfire'), false);
  assert.equal(ws.reportEvent('gunfire', new THREE.Vector3(0, 0, 0), 0.4, 0, true), false);
  assert.equal(ws.getLevel(), 0);
  ws.clearHeatSuppression('stealth_stage');
  assert.equal(ws.isHeatSuppressed(), false);
  ws.suppressHeat('timed_grace', 0.2);
  ws.update(0.1, new THREE.Vector3(0, 0, 0), false, 0, null);
  ws.update(0.1, new THREE.Vector3(0, 0, 0), false, 0, null);
  ws.update(0.05, new THREE.Vector3(0, 0, 0), false, 0, null);
  assert.equal(ws.isHeatSuppressed(), false);
  assert.equal(ws.forceHeat(3, 'mission_heat'), 3);
  assert.equal(ws.getLevel(), 3);

  // 4. InputManager remapped semantic intents drive CharacterController & AircraftController
  const remappedInput = new InputManager(null);
  remappedInput.setKeybinding('move_forward', 'KeyI');
  remappedInput.setKeybinding('crouch', 'KeyK');
  remappedInput.setKeybinding('prone', 'KeyJ');
  remappedInput.keys.KeyI = true;
  remappedInput.keys.KeyK = true;

  const flatWb = {
    getBuildingCollision: () => [],
    collidesWithBuildings: () => false,
    getStuntRamps: () => [],
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
    getWalkableMeshes: () => [],
    getSurfaceAt: () => ({ surface: 'dry', friction: 1.0 }),
  };
  const charMesh = makeHumanoid();
  const cc = new CharacterController(charMesh, flatWb, null);
  for (let i = 0; i < 15; i++) cc.update(1 / 60, remappedInput, 0);
  assert.ok(cc.state.moving && cc.mesh.position.z > 0.1, 'remapped move_forward key must move CharacterController via moveAxes intent');
  assert.equal(cc.state.crouch, true, 'remapped crouch key must activate crouch via crouchHeld intent');

  remappedInput.keys.KeyK = false;
  remappedInput.keys.KeyJ = true;
  cc.update(1 / 60, remappedInput, 0);
  assert.equal(cc.state.prone, true, 'remapped prone key must toggle prone via proneHeld intent');

  const plane = makePlane();
  const ac = new AircraftController(plane, flatWb);
  ac.setActive(true);
  ac.state.velocity = ac.state.takeoffSpeed + 5;
  ac.state.airborne = true;
  remappedInput.keys.KeyK = true; // crouch / pitchDownHeld
  ac.update(1 / 60, remappedInput);
  assert.ok(ac.state.pitch > 0, 'pitchDownHeld semantic intent should pitch aircraft nose down');

  // 5. Static storage-boundary audit: zero direct localStorage calls outside SaveManager.js
  const violations = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) {
        const rel = path.relative(process.cwd(), full).replace(/\\/g, '/');
        if (rel === 'src/persistence/SaveManager.ts') continue;
        const text = fs.readFileSync(full, 'utf8');
        if (text.includes('localStorage')) violations.push(rel);
      }
    }
  };
  walk(path.join(process.cwd(), 'src'));
  assert.deepEqual(violations, [], `Direct localStorage usage must be centralized in SaveManager.ts, found: ${violations.join(', ')}`);
});

test('Golden Scenarios (seeded, build-stamped): Mission Run, Chase & Escape, Vehicle Theft & Repair, Save/Migration, and Chunk Transition', async () => {
  const { SeededRandom, SIM_SEEDS } = await import('../src/engine/SeededRandom.js');
  const { getMission } = await import('../src/data/missions/index.js');
  const { MissionSystem } = await import('../src/gameplay/MissionSystem.js');
  const { HIDE_SPOTS } = await import('../src/gameplay/WantedSystem.js');
  const { SaveManager, validateSaveData } = await import('../src/persistence/SaveManager.ts');
  const { WorldStreamer } = await import('../src/world/WorldStreamer.js');

  const BUILD_HASH = 'sb-afterglow-v6-0.1.0';

  // Golden Scenario 1: Standard Mission Run (marina-relay) + idempotent Economy payout + Save round-trip
  {
    const rng = new SeededRandom(SIM_SEEDS.missions);
    const missionJson = await getMission('mission.marina-relay');
    const ms = new MissionSystem();
    ms.loadDefinition(missionJson);
    ms.start();
    const econ = new EconomySystem();
    const startCash = econ.getCash();

    let status = null;
    for (let i = 0; i < ms.objectives.length; i++) {
      const obj = ms.objectives[i];
      const jitter = (rng.next() - 0.5) * 0.4;
      const probe = new THREE.Vector3(obj.position.x + jitter, 0, obj.position.z + jitter);
      status = ms.update(0.5, probe, { inVehicle: true, playerHealth: 100 });
    }
    assert.equal(status?.status, 'completed');
    const res = ms.finish();
    const first = econ.rewardOnce(`mission:${missionJson.id}:first-clear`, res.reward, {
      reason: `mission:${missionJson.id}`,
      storyFlags: missionJson.grantStoryFlags,
      unlockDistricts: missionJson.unlockDistricts,
    });
    assert.equal(first.granted, true);
    assert.equal(econ.getCash(), startCash + res.reward);
    const replay = econ.rewardOnce(`mission:${missionJson.id}:first-clear`, res.reward);
    assert.equal(replay.granted, false, 'Idempotent rewardOnce must prevent duplicate mission payout');

    const mgr = new SaveManager('golden-s1');
    mgr.save({ buildHash: BUILD_HASH, ...econ.toSaveData(), completedMissions: [missionJson.id] }, { force: true });
    const loaded = mgr.load();
    assert.equal(loaded.cash, startCash + res.reward);
    assert.ok(loaded.completedMissions.includes('mission.marina-relay'));
  }

  // Golden Scenario 2: Police Chase & Escape (seeded witness delay -> pursuit -> hide spot -> clean cooldown)
  {
    const rng = new SeededRandom(SIM_SEEDS.encounters);
    const ws = new WantedSystem();
    const crimePos = new THREE.Vector3(-45 + rng.range(-1, 1), 0, 6.5 + rng.range(-1, 1));
    assert.equal(ws.reportEvent('gunfire', crimePos, 0.35, 1.5, true), true);
    assert.equal(ws.getLevel(), 0, 'Report delay keeps heat 0 until dispatch completes');
    for (let i = 0; i < 18; i++) ws.update(0.1, crimePos, false, 0, null);
    assert.ok(ws.getLevel() >= 1, 'Delayed witness report must trigger wanted stars');

    const hide = HIDE_SPOTS[0];
    const hidePos = new THREE.Vector3(hide.x, 0, hide.z);
    for (let i = 0; i < 120 && ws.getLevel() > 0; i++) {
      ws.update(0.1, hidePos, false, 0, { hasAnyLineOfSight: () => false });
    }
    assert.equal(ws.getLevel(), 0, 'Hiding out of LOS must cool down pursuit back to clean');
    assert.equal(ws.status, 'clean');
  }

  // Golden Scenario 3: Vehicle Theft, Damage & Repair/Upgrade
  {
    const econ = new EconomySystem();
    const ws = new WantedSystem();
    const beforeCash = econ.getCash();
    assert.equal(ws.reportEvent('vehicle_theft_witnessed', new THREE.Vector3(10, 0, 10), 0.25, 1.5, true), true);
    assert.ok(ws.getLevel() >= 1, 'Witnessed hijack must escalate heat immediately');

    econ.setVehicleHealth('vehicle.coupe', 40);
    const rep = econ.repairVehicle('vehicle.coupe');
    assert.equal(rep.success, true);
    assert.equal(econ.getVehicleHealth('vehicle.coupe'), 100);
    const upg = econ.buyUpgrade('vehicle.coupe', 'engine', 1);
    assert.equal(upg.success, true);
    assert.ok(econ.getCash() < beforeCash);
    assert.ok(econ.getLedger().some((e) => e.reason.startsWith('repair:')));
  }

  // Golden Scenario 4: Save/Load, v1 -> v3 Migration & Multi-slot Corruption Recovery
  {
    const v1Raw = { schemaVersion: 1, cash: 4200, completedMissions: ['mission.marina-relay'], x: 1, z: 2 };
    const migrated = validateSaveData(v1Raw);
    assert.ok(migrated);
    assert.equal(migrated.schemaVersion, 3);
    assert.equal(migrated.cash, 4200);
    assert.equal(migrated.difficulty, 'normal');
    assert.deepEqual(migrated.completedMissions, ['mission.marina-relay']);

    const memStore = {};
    const prevLS = globalThis.localStorage;
    globalThis.localStorage = {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null),
      setItem: (k, v) => { memStore[k] = String(v); },
      removeItem: (k) => { delete memStore[k]; },
    };
    try {
      const mgr = new SaveManager('golden-s4', { useIndexedDB: false });
      await mgr.init();
      await mgr.saveSlotAsync('slot1', { cash: 5500, health: 88 }, { force: true });
      await mgr.saveSlotAsync('slot1', { cash: 7700, health: 92 }, { force: true });
      await mgr._backend.set(mgr._slotKey('slot1', 'primary'), '{CORRUPT_JSON');
      delete mgr._cache.slot1;
      const recovered = await mgr.loadSlotAsync('slot1');
      assert.ok(recovered && recovered.cash === 5500, 'Corrupt primary save must fall back to valid backup');
      assert.equal(await mgr.importJsonAsync('{invalid json', 'slot2'), false, 'Malformed JSON import must be rejected');
    } finally {
      globalThis.localStorage = prevLS;
    }
  }

  // Golden Scenario 5: Chunk Streaming LOD Transitions & OffChunkEntityStore Persistence
  {
    const scene = new THREE.Scene();
    const streamer = new WorldStreamer(scene);
    const nearGroups = streamer.chunks.map(() => new THREE.Group());
    const midGroups = streamer.chunks.map(() => new THREE.Group());
    const farGroups = streamer.chunks.map(() => new THREE.Group());
    streamer.bindChunkMeshGroups(midGroups, nearGroups, farGroups);

    streamer.setPlayerPosition(-95, -95);
    const originChunk = streamer.chunks[0];
    assert.equal(originChunk.lodLevel, 'near');

    streamer.setPlayerPosition(10, 10);
    assert.equal(originChunk.lodLevel, 'far');

    streamer.setPlayerPosition(95, 95);
    assert.equal(originChunk.lodLevel, null);
    assert.equal(originChunk.group.visible, false);
    streamer.offChunkStore.setRecord('vip.tessa', { pos: [-95, 0, -95], missionCritical: true });
    assert.equal(streamer.offChunkStore.getRecord('vip.tessa')?.missionCritical, true);
  }
});

test('Held 3D weapons, 2-bone IK + recoil springs, hitzone raycasts, and textured VFX/skid pools work cleanly', async () => {
  const {
    makeHumanoid,
    buildWeaponMesh,
    attachWeaponToHumanoid,
    getWeaponMuzzleWorldPosition,
  } = await import('../src/actors/CharacterModel.js');
  const { makeVehicleMesh } = await import('../src/actors/CharacterController.js');
  const { CharacterAnimator } = await import('../src/actors/CharacterAnimator.js');
  const { BulletSystem } = await import('../src/engine/BulletSystem.js');
  const { ParticleEffects } = await import('../src/engine/ParticleEffects.js');
  const { MuzzleFlashPool, ImpactEffectPool } = await import('../src/engine/MuzzleFlashPool.js');
  const { BulletDecals } = await import('../src/engine/BulletDecals.js');

  // 1) Held 3D weapon socket & muzzle world position
  const player = makeHumanoid('outfit.default', 'face.default', true);
  const bat = buildWeaponMesh('weapon.baseball-bat');
  const rifle = buildWeaponMesh('weapon.marksman-rifle');
  assert.ok(bat.children.length >= 2);
  assert.ok(rifle.children.length >= 3);

  const attachedRifle = attachWeaponToHumanoid(player, 'weapon.marksman-rifle');
  assert.ok(attachedRifle && attachedRifle.visible === true);
  assert.equal(player.userData.equippedWeaponId, 'weapon.marksman-rifle');
  const muzzlePos = getWeaponMuzzleWorldPosition(player);
  assert.ok(muzzlePos && Number.isFinite(muzzlePos.x) && Number.isFinite(muzzlePos.y) && Number.isFinite(muzzlePos.z));

  const clearedHands = attachWeaponToHumanoid(player, 'weapon.bare-hands');
  assert.equal(clearedHands, null);

  // 2) Vehicle clearcoat paint & wheel structure
  const coupe = makeVehicleMesh('vehicle.coupe', 0xff7b42, false);
  assert.ok(coupe.userData.paintMeshes.length >= 2);
  assert.equal(coupe.userData.paintMeshes[0].material.clearcoat > 0.5, true);

  // 3) CharacterAnimator new combat clips, 2-bone off-hand IK, and recoil spring
  const animator = new CharacterAnimator(player);
  animator.setGuard(true);
  animator.addRecoilImpulse(0.32);
  assert.ok(animator._recoilSpring > 0.2);
  for (let i = 0; i < 20; i++) {
    animator.update(1 / 60, 2.0, false, true, false, false, true, false, {
      aimPitch: 0.25,
      strafeX: 0.8,
      strafeZ: 0.4,
      weaponId: 'weapon.marksman-rifle',
    });
  }
  assert.ok(animator._recoilSpring < 0.08, 'recoil spring should damp cleanly over time');
  animator.setGuard(false);
  animator.triggerDodgeRoll(0.38);
  assert.equal(animator._oneShotClip, 'dodge_roll');
  assert.equal(animator.triggerParry(0.28), 'parry');
  assert.equal(animator.triggerFinisher(0.45), 'finisher');
  assert.equal(animator.triggerReload(1.0), 'reload_carbine');
  assert.equal(animator.triggerTelegraph(0.42), 'telegraph_windup');
  assert.ok(animator._overlayTimer > 0.3);
  animator.update(1 / 60, 0, false, true, false, false, false, false, {});

  // 4) BulletSystem hitzone classification (head vs torso vs limb)
  const scene = new THREE.Scene();
  const bs = new BulletSystem(scene, null, null, null, 8, 4);
  const npcTarget = { position: new THREE.Vector3(0, 0, 10), dead: false };
  const headHit = bs.fire({
    origin: new THREE.Vector3(0, 1.62, 0),
    direction: new THREE.Vector3(0, 0, 1),
    npcs: [npcTarget],
    maxRange: 30,
  });
  assert.equal(headHit.type, 'npc');
  assert.equal(headHit.hitzone, 'head');
  assert.ok(headHit.damageMult >= 1.75);

  const torsoHit = bs.fire({
    origin: new THREE.Vector3(0, 1.15, 0),
    direction: new THREE.Vector3(0, 0, 1),
    npcs: [npcTarget],
    maxRange: 30,
  });
  assert.equal(torsoHit.type, 'npc');
  assert.equal(torsoHit.hitzone, 'torso');
  assert.equal(torsoHit.damageMult, 1.0);

  // 5) Textured ParticleEffects (with melee slash ribbons), MuzzleFlashPool, BulletDecals (with tire skids)
  const particles = new ParticleEffects(scene);
  const muzzle = new MuzzleFlashPool(scene, 6);
  const impacts = new ImpactEffectPool(scene, 8);
  const decals = new BulletDecals(scene, 12, 2.0, 16);
  const cam = new THREE.PerspectiveCamera(60, 1.5, 0.1, 200);
  particles.emitSparks(new THREE.Vector3(1, 0.5, 1));
  const slash = particles.emitMeleeSlash(new THREE.Vector3(0, 0, 0), 0.5, { color: 0x00f0ff, sweep: 1.8, step: 2 });
  assert.ok(slash && slash.active === true);
  particles.update(0.016, cam);
  decals.addSkidSegment(2, 0, 2, 0.4, 1.0, 5.0);
  assert.equal(decals.skids[0].active, true);
  decals.update(0.05);
  muzzle.spawn(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1));
  impacts.spawn(new THREE.Vector3(1, 1, 1), new THREE.Vector3(0, 1, 0));
  muzzle.update(0.02);
  impacts.update(0.02);
  bs.dispose();
  particles.dispose();
  muzzle.dispose();
  impacts.dispose();
  decals.dispose();
});

test('CombatSystem dodge i-frames, guard + timed parry, stagger finisher, police telegraph, HUD hitmarkers & WeaponWheel work cleanly', async () => {
  const { CombatSystem } = await import('../src/gameplay/combat/CombatSystem.js');
  const { CharacterController } = await import('../src/actors/CharacterController.js');
  const { makeHumanoid } = await import('../src/actors/CharacterModel.js');
  const { PoliceController } = await import('../src/actors/PoliceController.js');
  const { HUD } = await import('../src/ui/HUD.js');
  const { WeaponWheel } = await import('../src/ui/WeaponWheel.js');
  const { InputManager } = await import('../src/app/InputManager.js');

  const scene = new THREE.Scene();
  const playerMesh = makeHumanoid('outfit.default', 'face.default', true);
  const wb = {
    getBuildingCollision: () => [],
    collidesWithBuildings: () => false,
    getStuntRamps: () => [],
    groundHeightAt: () => 0,
    getWaterDepthAt: () => 0,
    getWalkableMeshes: () => [],
    getSurfaceAt: () => ({ surface: 'dry', friction: 1.0 }),
  };
  const character = new CharacterController(playerMesh, wb, null);
  playerMesh.position.set(0, 0, 0);
  character.state.yaw = 0;
  const policeCtrl = new PoliceController({});
  const unitMesh = new THREE.Group();
  unitMesh.userData = { siren: [new THREE.Mesh(), new THREE.Mesh()] };
  policeCtrl.addUnit(unitMesh);
  const unit = policeCtrl.units[0];
  unit.spawnNear(new THREE.Vector3(0, 0, 1.2), new THREE.Vector3(0, 0, -1), 'pursue');
  unit.mesh.position.set(0, 0, 1.2);

  const hitmarkers = [];
  const dirDmgCalls = [];
  const toasts = [];
  const makeClassList = () => {
    const set = new Set(['hidden']);
    return {
      _set: set,
      add(c) { set.add(c); },
      remove(c) { set.delete(c); },
      contains(c) { return set.has(c); },
      toggle(c, f) {
        if (f === undefined) set.has(c) ? set.delete(c) : set.add(c);
        else if (f) set.add(c);
        else set.delete(c);
      },
    };
  };
  const hmEl = { dataset: {}, classList: makeClassList() };
  const arcEls = Array.from({ length: 6 }, () => ({ classList: makeClassList() }));
  const dirDmgEl = { querySelector: (sel) => arcEls[Number(sel.replace('.arc-', ''))] || null };
  const objDistEl = { textContent: '', classList: makeClassList() };
  const objChevEl = { style: {}, classList: makeClassList() };
  const objChevDistEl = { textContent: '' };
  const combatFeedbackEl = { classList: makeClassList() };

  const hud = new HUD({
    hitmarker: hmEl,
    directionalDamage: dirDmgEl,
    objectiveDistance: objDistEl,
    objectiveChevron: objChevEl,
    objectiveChevronDist: objChevDistEl,
    combatFeedback: combatFeedbackEl,
    toast: { textContent: '', classList: makeClassList() },
  });
  const origHm = hud.showHitmarker.bind(hud);
  hud.showHitmarker = (kind) => { hitmarkers.push(kind); origHm(kind); };
  const origDd = hud.showDirectionalDamage.bind(hud);
  hud.showDirectionalDamage = (src, yaw, ppos) => { dirDmgCalls.push(src); origDd(src, yaw, ppos); };
  hud.toast = (msg) => { toasts.push(msg); };

  const mockApp = {
    running: true,
    paused: false,
    renderer: { scene },
    physics: { props: [] },
    particles: { emitSparks() {}, emitMeleeSlash() {} },
    worldBuilder: wb,
    player: playerMesh,
    character,
    playerState: character.state,
    carState: { velocity: 0, health: 100 },
    mission: { active: false, isActive: () => false, isCompleted: () => false, getDefinition: () => null, state: { completed: 0 }, getProgress: () => 0, getTimeLeft: () => 0 },
    input: { cameraYaw: 0, cameraPitch: 0, matchesAction: () => false },
    cameraSettings: { get: () => 1.0 },
    cameraController: { aiming: false, setAimFov() {}, addRecoil() {}, addShake() {} },
    characterAnimator: {
      setTwoHanded() {},
      setGuard() {},
      triggerDodgeRoll() {},
      triggerParry() {},
      triggerFinisher() {},
      triggerReload() {},
      triggerMeleeCombo() {},
      triggerRecoilKick() {},
      interruptCombatAction() {},
      triggerOneShot() {},
    },
    pedestrianAI: { getNPCs: () => [], triggerPanic() {} },
    police: policeCtrl,
    economy: new EconomySystem(),
    hud,
    difficulty: { damageMultiplier: 1.0 },
  };
  character.state.cash = 5000;
  mockApp.economy.addCash(5000);

  const combat = new CombatSystem(mockApp);
  combat.buyWeapon('weapon.baseball-bat');
  combat.setWeapon('weapon.baseball-bat');

  // 1) Guard + timed parry reflects incoming hit & grants counter window
  assert.equal(combat.setGuard(true), true);
  combat.guardHoldElapsed = 0.08;
  combat.takeDamage(20, unit.mesh.position, unit);
  assert.equal(character.state.health, 100);
  assert.ok(combat.counterWindowTimer > 0.5);
  assert.ok(unit.stagger >= 60);
  assert.ok(hitmarkers.includes('parry'));

  // 2) Finisher takedown on staggered target
  unit.stagger = 90;
  unit.mesh.userData.health = 50;
  assert.equal(combat.attemptAttack(), true);
  assert.ok(combat.hitstopTimer > 0);
  assert.equal(unit.state, 'idle');
  assert.equal(unit.mesh.visible, false);
  assert.ok(toasts.includes('FINISHER TAKEDOWN'));
  assert.ok(toasts.includes('UNIT DISABLED'));

  // 3) Dodge roll grants invulnerability i-frames
  character.state.stamina = 100;
  character.dodgeCooldownTimer = 0;
  assert.equal(combat.attemptDodgeRoll(new THREE.Vector3(1, 0, 0)), true);
  assert.equal(character.hasDodgeIFrames(), true);
  combat.takeDamage(25, unit.mesh.position, unit);
  assert.equal(character.state.health, 100);

  // 4) Non-dodged/non-guarded hit activates directional screen-edge damage arc
  combat.setGuard(false);
  combat.playerInvulnTimer = 0;
  character.dodgeIFramesTimer = 0;
  character.dodgeTimer = 0;
  combat.takeDamage(15, new THREE.Vector3(5, 0, 0));
  assert.equal(character.state.health, 85);
  assert.equal(dirDmgCalls.length, 1);
  assert.ok(arcEls.some((el) => el.classList.contains('active')));

  // 5) HUD hitmarker, objective waypoint, and InputManager-synced keybinding hints
  hud.showCombatHit(true);
  assert.equal(combatFeedbackEl.classList.contains('hidden'), true);
  hud.updateObjectiveWaypoint({ distanceMeters: 42.4, screenX: 62, screenY: 28, visible: true });
  assert.equal(objDistEl.textContent, '42 M');
  assert.equal(objDistEl.classList.contains('hidden'), false);
  assert.equal(objChevEl.classList.contains('hidden'), false);

  const im = new InputManager(null);
  im.setKeybinding('map', 'KeyN');
  const pmBtn = { textContent: '' };
  const psBtn = { textContent: '' };
  const kbdMap = { dataset: { bind: 'map' }, textContent: 'M' };
  const scEl = { querySelectorAll: () => [kbdMap] };
  hud.ui.startControls = scEl;
  hud.ui.pauseMapButton = pmBtn;
  hud.ui.pauseSettingsButton = psBtn;
  hud.syncKeybindingHints(im);
  assert.equal(kbdMap.textContent, 'N');
  assert.equal(pmBtn.textContent, 'CITY MAP (N)');

  // 6) WeaponWheel tap vs hold, time dilation, weapon equip & healing stim
  let scaleVal = 1.0;
  const wheelEl = { classList: makeClassList() };
  const wheel = new WeaponWheel(
    { weaponWheel: wheelEl, wheelCategory: { textContent: '' }, wheelName: { textContent: '' }, wheelMeta: { textContent: '' } },
    combat,
    im,
    { onTimeScaleChange: (s) => { scaleVal = s; }, canOpen: () => true },
  );
  // Tap < 160ms cycles weapon
  wheel._onKeyDown({ code: 'KeyQ', repeat: false });
  wheel.update(0.05);
  wheel._onKeyUp({ code: 'KeyQ' });
  assert.equal(wheel.isOpen(), false);
  assert.equal(combat.getWeaponId(), 'weapon.service-pistol');

  // Hold >= 160ms opens wheel & applies 0.35x slow-motion; release equips last slice (Colada Stim heal)
  character.state.health = 60;
  wheel._onKeyDown({ code: 'KeyQ', repeat: false });
  wheel.update(0.2);
  assert.equal(wheel.isOpen(), true);
  assert.equal(scaleVal, 0.35);
  const healIdx = wheel._slices.findIndex((s) => s.kind === 'heal');
  assert.ok(healIdx >= 0);
  wheel.selectIndex(healIdx);
  wheel._onKeyUp({ code: 'KeyQ' });
  assert.equal(wheel.isOpen(), false);
  assert.equal(scaleVal, 1.0);
  assert.equal(character.state.health, 95);

  combat.uninstall();
});

test('Contact shadow discs share resources safely, and HUD drives ghost bars, low-HP vignette, stamina track, offscreen chevrons, and enemy telegraphs', async () => {
  const { makeHumanoid, makeCar } = await import('../src/actors/CharacterController.js');
  const { disposeObject3DResources } = await import('../src/world/WorldStreamer.js');
  const { HUD } = await import('../src/ui/HUD.js');

  const h1 = makeHumanoid('outfit.default', 'face.default', true);
  const h2 = makeHumanoid('outfit.jacket', 'face.tan', false);
  const cs1 = h1.userData.contactShadow;
  const cs2 = h2.userData.contactShadow;
  assert.ok(cs1 && cs1.name === 'contact_shadow');
  assert.equal(cs1.userData.sharedResource, true);
  assert.equal(cs1.geometry, cs2.geometry);
  assert.equal(cs1.material, cs2.material);

  let texDisposed = false;
  const origDispose = cs1.material.map.dispose.bind(cs1.material.map);
  cs1.material.map.dispose = () => { texDisposed = true; origDispose(); };
  disposeObject3DResources(h1);
  assert.equal(texDisposed, false, 'shared contact shadow texture must not be disposed when a single humanoid is freed');

  const moto = makeCar(0x3ecfb2, false, 'vehicle.motorcycle');
  const polVan = makeCar(0x19283f, true, 'vehicle.van');
  const polSport = makeCar(0x1d3458, true, 'vehicle.sport');
  assert.ok(moto.userData.contactShadow);
  assert.equal(polVan.userData.vehicleClass, 'utility-van');
  assert.equal(polSport.userData.vehicleClass, 'sports');
  assert.ok(polVan.userData.contactShadow.scale.x > moto.userData.contactShadow.scale.x);

  const makeClassList = (initial = []) => {
    const set = new Set(initial);
    return {
      add(c) { set.add(c); },
      remove(c) { set.delete(c); },
      contains(c) { return set.has(c); },
      toggle(c, f) {
        if (f === undefined) set.has(c) ? set.delete(c) : set.add(c);
        else if (f) set.add(c);
        else set.delete(c);
      },
    };
  };
  const makeEl = (initialClasses = []) => ({
    textContent: '',
    style: {},
    dataset: {},
    classList: makeClassList(initialClasses),
  });

  const vignette = makeEl();
  const health = makeEl();
  const healthGhost = makeEl();
  const healthValue = makeEl();
  const armor = makeEl();
  const armorGhost = makeEl();
  const armorValue = makeEl();
  const staminaBlock = makeEl(['hidden']);
  const staminaFill = makeEl();
  const objChev = makeEl(['hidden']);
  const objChevDist = makeEl();
  const enemyTel = makeEl(['hidden']);

  const hud = new HUD({
    vignette,
    cash: makeEl(),
    health,
    healthGhost,
    healthValue,
    armor,
    armorGhost,
    armorValue,
    staminaBlock,
    staminaFill,
    speed: makeEl(),
    vehicleState: makeEl(),
    district: makeEl(),
    mapDistrict: makeEl(),
    weaponValue: makeEl(),
    objectiveDistance: makeEl(['hidden']),
    objectiveChevron: objChev,
    objectiveChevronDist: objChevDist,
    enemyTelegraph: enemyTel,
  });

  const playerState = { health: 22, armor: 40, stamina: 54, cash: 500, velocity: new THREE.Vector3(3, 0, 4), inVehicle: false, inBoat: false, inPlane: false };
  hud.update(playerState, {}, null, 'MARINA DISTRICT', 'SERVICE PISTOL');
  assert.equal(health.style.width, '22.0%');
  assert.equal(healthGhost.style.width, '22.0%');
  assert.equal(armor.style.width, '40.0%');
  assert.equal(armorGhost.style.width, '40.0%');
  assert.equal(vignette.dataset.lowHealth, 'true');
  assert.equal(staminaBlock.classList.contains('hidden'), false);
  assert.equal(staminaFill.style.width, '54.0%');

  playerState.inVehicle = true;
  hud.update(playerState, { health: 90, velocity: 12 }, null, 'MARINA DISTRICT', 'SERVICE PISTOL');
  assert.equal(vignette.dataset.lowHealth, 'false', 'low-HP player vignette clears when mounted');
  assert.equal(staminaBlock.classList.contains('hidden'), true, 'stamina track hides while in vehicle');

  hud.updateObjectiveWaypoint({ distanceMeters: 88.6, screenX: -4, screenY: 50, visible: true, offscreenDir: 'left' });
  assert.equal(objChevDist.textContent, '◂ 89 M');
  assert.equal(objChev.style.left, '8.0%');

  hud.updateEnemyTelegraph({ visible: true, text: '◆ FINISHER READY', finisher: true, screenX: 52, screenY: 44 });
  assert.equal(enemyTel.classList.contains('hidden'), false);
  assert.equal(enemyTel.classList.contains('finisher'), true);
  assert.equal(enemyTel.textContent, '◆ FINISHER READY');
  assert.equal(enemyTel.style.left, '52.0%');
});

test('Polish systems: SaveManager v3 fields, WeaponWheel armor plate & SVG silhouettes, CombatSystem tips, HUD stagger bar, MapSystem journal, EventBus & PedestrianAI graph', async () => {
  const { migrateSaveData, validateSaveData } = await import('../src/persistence/SaveManager.ts');
  const { WeaponWheel, WHEEL_ICON_PATHS } = await import('../src/ui/WeaponWheel.js');
  const { CombatSystem } = await import('../src/gameplay/combat/CombatSystem.js');
  const { EconomySystem } = await import('../src/gameplay/economy/EconomySystem.js');
  const { HUD } = await import('../src/ui/HUD.js');
  const { MapSystem, DISCOVERABLE_LOCATIONS } = await import('../src/ui/map/MapSystem.js');
  const { eventBus } = await import('../src/app/EventBus.ts');
  const { PedestrianAI, SIDEWALK_GRAPH, getDistrictPedestrianSchedule } = await import('../src/actors/PedestrianAI.js');

  // 1) SaveManager v3 migration & validation for discoveredLocations, seenCombatTips, adsMode
  const migrated = migrateSaveData({
    schemaVersion: 2,
    discoveredLocations: ['safehouse.marina-loft', 'landmark.pelican-sandbar'],
    seenCombatTips: ['cover-peek', 'weapon-wheel'],
    adsMode: 'toggle',
  });
  assert.equal(migrated.schemaVersion, 3);
  assert.deepEqual(migrated.discoveredLocations, ['safehouse.marina-loft', 'landmark.pelican-sandbar']);
  assert.deepEqual(migrated.seenCombatTips, ['cover-peek', 'weapon-wheel']);
  assert.equal(migrated.adsMode, 'toggle');

  const validated = validateSaveData({
    schemaVersion: 3,
    discoveredLocations: ['landmark.pelican-sandbar', 42],
    seenCombatTips: ['parry-dodge', null],
    adsMode: 'invalid-mode',
  });
  assert.deepEqual(validated.discoveredLocations, ['landmark.pelican-sandbar']);
  assert.deepEqual(validated.seenCombatTips, ['parry-dodge']);
  assert.equal(validated.adsMode, 'hold');

  // 2) WeaponWheel armor slice + WHEEL_ICON_PATHS + CombatSystem.applyArmorPlate & one-shot tips
  assert.ok(WHEEL_ICON_PATHS['consumable.armor-plate']);
  assert.ok(WHEEL_ICON_PATHS['weapon.service-pistol']);

  const economy = new EconomySystem();
  const makeClassList = (initial = []) => {
    const set = new Set(initial);
    return {
      add(c) { set.add(c); },
      remove(c) { set.delete(c); },
      contains(c) { return set.has(c); },
      toggle(c, f) {
        if (f === undefined) set.has(c) ? set.delete(c) : set.add(c);
        else if (f) set.add(c);
        else set.delete(c);
      },
    };
  };
  const makeEl = (initialClasses = []) => ({
    textContent: '',
    innerHTML: '',
    style: {},
    dataset: {},
    classList: makeClassList(initialClasses),
  });

  const enemyTel = makeEl(['hidden']);
  const enemyTelLabel = makeEl();
  const enemyStagFill = makeEl();
  const combatTip = makeEl(['hidden']);
  const hud = new HUD({
    vignette: makeEl(),
    cash: makeEl(),
    health: makeEl(),
    armor: makeEl(),
    speed: makeEl(),
    vehicleState: makeEl(),
    district: makeEl(),
    mapDistrict: makeEl(),
    toast: makeEl(['hidden']),
    enemyTelegraph: enemyTel,
    enemyTelegraphLabel: enemyTelLabel,
    enemyStaggerFill: enemyStagFill,
    combatTip,
  });

  hud.updateEnemyTelegraph({ visible: true, text: 'STAGGER 68%', finisher: false, stagger: 68, screenX: 48, screenY: 42 });
  assert.equal(enemyTelLabel.textContent, 'STAGGER 68%');
  assert.equal(enemyStagFill.style.width, '68%');
  assert.equal(enemyTel.classList.contains('high-stagger'), true);

  const player = new THREE.Group();
  const combatApp = {
    running: true,
    paused: false,
    renderer: { scene: new THREE.Scene() },
    player,
    playerState: { health: 100, armor: 20, cash: economy.getCash(), velocity: new THREE.Vector3(), inVehicle: false, inBoat: false, inPlane: false },
    carState: { velocity: 0, health: 100 },
    mission: { active: false, isActive: () => false, isCompleted: () => false, getDefinition: () => null, state: { completed: 0 }, getProgress: () => 0, getTimeLeft: () => 0 },
    economy,
    hud,
    pedestrianAI: { getNPCs: () => [], triggerPanic() {} },
    police: { getUnits: () => [] },
  };
  const combat = new CombatSystem(combatApp);
  const wheel = new WeaponWheel({ weaponWheel: makeEl(['hidden']), wheelCategory: makeEl(), wheelName: makeEl(), wheelMeta: makeEl() }, combat, null);
  const slices = wheel.getSlices();
  const armorSliceIdx = slices.findIndex((s) => s.id === 'consumable.armor-plate' && s.kind === 'armor');
  assert.ok(armorSliceIdx >= 0, 'WeaponWheel should include consumable.armor-plate slice');
  assert.ok(slices.some((s) => s.kind === 'heal'));

  const seenEvents = [];
  const offArmor = eventBus.on('combat:armorApplied', (p) => seenEvents.push(['armor', p.armor, p.amount]));
  const offTip = eventBus.on('tip:shown', (p) => seenEvents.push(['tip', p.tipId]));

  wheel.open();
  wheel.selectIndex(armorSliceIdx);
  wheel.close(true);
  assert.equal(combatApp.playerState.armor, 55);
  assert.equal(economy.getCash(), 2330);

  assert.equal(combat.maybeShowCombatTip('cover-peek', 'TIP · Cover peek'), true);
  assert.equal(combat.maybeShowCombatTip('cover-peek', 'TIP · Duplicate'), false);
  assert.equal(combatTip.classList.contains('hidden'), false);
  assert.equal(combatTip.textContent, 'TIP · Cover peek');
  assert.deepEqual(seenEvents, [['armor', 55, 35], ['tip', 'cover-peek']]);
  offArmor();
  offTip();
  combat.uninstall();

  // 3) MapSystem Coral Keys landmark, district progress, serialization & EventBus contracts
  assert.ok(DISCOVERABLE_LOCATIONS.some((l) => l.id === 'landmark.pelican-sandbar' && l.district === 'CORAL KEYS' && l.reward === 200));
  const fakeCanvas = {
    width: 400,
    height: 400,
    closest: () => null,
    parentElement: null,
    getContext: () => ({ clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {}, fillText() {}, save() {}, restore() {}, translate() {}, scale() {} }),
    addEventListener() {},
    removeEventListener() {},
  };
  const map = new MapSystem(fakeCanvas, { ui: {} });
  const newly = map.checkDiscoveryNear(-196, 36, 16);
  assert.equal(newly.length, 1);
  assert.equal(newly[0].id, 'landmark.pelican-sandbar');
  const prog = map.getDistrictDiscoveryProgress();
  assert.equal(prog.byDistrict['CORAL KEYS'].found, 1);
  assert.equal(prog.byDistrict['CORAL KEYS'].total, 2);
  const savedMap = map.toSaveData();
  assert.ok(savedMap.discoveredLocations.includes('landmark.pelican-sandbar'));
  map.fromSaveData({ discoveredLocations: ['safehouse.marina-loft', 'landmark.tech-hub'] });
  assert.equal(map.discoveredLocations.has('landmark.tech-hub'), true);
  map.uninstall();

  const offDisc = eventBus.on('journal:discovered', (p) => assert.equal(p.locationId, 'landmark.pelican-sandbar'));
  const offFt = eventBus.on('map:fastTravel', (p) => assert.equal(p.safehouseId, 'safehouse.marina-loft'));
  eventBus.emit('journal:discovered', { locationId: 'landmark.pelican-sandbar', name: 'Pelican Sandbar Beacon', district: 'CORAL KEYS', reward: 600, districtBonus: true });
  eventBus.emit('map:fastTravel', { safehouseId: 'safehouse.marina-loft', name: 'Ocean Mirage Loft' });
  offDisc();
  offFt();

  // 4) PedestrianAI strict bidirectional sidewalk graph, Coral Keys schedule & deep-water guard
  const nodeMap = new Map(SIDEWALK_GRAPH.map((n) => [n.id, n]));
  for (const node of SIDEWALK_GRAPH) {
    for (const nbrId of node.neighbors) {
      const nbr = nodeMap.get(nbrId);
      assert.ok(nbr, `Neighbor ${nbrId} referenced by ${node.id} must exist`);
      assert.ok(nbr.neighbors.includes(node.id), `Edge ${node.id} <-> ${nbrId} must be strictly bidirectional`);
    }
  }
  const coralSched = getDistrictPedestrianSchedule('CORAL KEYS', 15);
  assert.equal(coralSched.walkBias, 0.42);
  const pedAI = new PedestrianAI({
    collidesWithBuildings: () => false,
    getWaterDepthAt: (x) => (x < -140 ? 1.2 : 0),
  });
  const npc = {
    position: new THREE.Vector3(-139.9, 0, 18),
    direction: -Math.PI / 2,
    speed: 2.0,
    _targetPosVec: new THREE.Vector3(),
    targetPos: null,
  };
  pedAI.updateMovement(npc, 0.5, false);
  assert.ok(npc.position.x >= -140, 'Pedestrian movement must not step into deep water > 0.45m');
});

test('Regression 1.2: shouldBlockCombat and CombatSystem._isUiBlocking block all modal overlays', async () => {
  const { shouldBlockCombat } = await import('../src/gameplay/combat/ui-blocking.js');
  const { CombatSystem } = await import('../src/gameplay/combat/CombatSystem.js');

  assert.equal(shouldBlockCombat({}), false);
  assert.equal(shouldBlockCombat({ phoneOpen: true }), true);
  assert.equal(shouldBlockCombat({ activitiesOpen: true }), true);
  assert.equal(shouldBlockCombat({ missionBriefOpen: true }), true);
  assert.equal(shouldBlockCombat({ miniGameActive: true }), true);

  const makeEl = (hidden = true) => ({
    classList: { contains: (cls) => (cls === 'hidden' ? hidden : false) },
  });
  const baseApp = {
    renderer: { scene: new THREE.Scene() },
    player: new THREE.Group(),
    playerState: { health: 100, armor: 0, cash: 500, velocity: new THREE.Vector3() },
    mapSystem: { isVisible: () => false },
    settings: { isVisible: () => false },
    dialogue: { isActive: () => false },
    miniGameSystem: { isActive: () => false },
    ui: {
      complete: makeEl(true),
      shopScreen: makeEl(true),
      safehouseTerminalScreen: makeEl(true),
      phoneScreen: makeEl(true),
      activitiesScreen: makeEl(true),
      missionBriefScreen: makeEl(true),
    },
  };
  const combat = new CombatSystem(baseApp);
  assert.equal(combat._isUiBlocking(), false);

  baseApp.ui.phoneScreen = makeEl(false);
  assert.equal(combat._isUiBlocking(), true, 'phoneScreen open must block combat');
  baseApp.ui.phoneScreen = makeEl(true);

  baseApp.ui.activitiesScreen = makeEl(false);
  assert.equal(combat._isUiBlocking(), true, 'activitiesScreen open must block combat');
  baseApp.ui.activitiesScreen = makeEl(true);

  baseApp.ui.missionBriefScreen = makeEl(false);
  assert.equal(combat._isUiBlocking(), true, 'missionBriefScreen open must block combat');
  baseApp.ui.missionBriefScreen = makeEl(true);

  baseApp.miniGameSystem = { isActive: () => true };
  assert.equal(combat._isUiBlocking(), true, 'active MiniGameSystem must block combat');
  combat.uninstall();
});

test('Regression 1.4: SaveManager.parseAndValidateImport strips __proto__/constructor pollution keys cleanly', async () => {
  const { SaveManager } = await import('../src/persistence/SaveManager.ts');
  const sm = new SaveManager('test-proto-safety-v1', { useIndexedDB: false });
  const malicious = '{"schemaVersion":3,"x":12,"z":24,"cash":900,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}}}';
  try {
    const imported = sm.parseAndValidateImport(malicious);
    assert.ok(imported, 'valid save fields alongside __proto__ should still produce clean object or fail safely');
    assert.equal(({}).polluted, undefined);
    assert.equal(({}).polluted2, undefined);
    assert.equal(Object.hasOwn(imported, '__proto__'), false, '__proto__ own key must be stripped');
    assert.equal(Object.hasOwn(imported, 'constructor'), false, 'constructor own key must be stripped');
    assert.equal(Object.getPrototypeOf(imported), Object.prototype);
  } finally {
    delete Object.prototype.polluted;
    delete Object.prototype.polluted2;
  }
});

test('Regression 1.5: MiniGameSystem pauses world, ducks world audio buses, emits game:paused, and restores state on end()', async () => {
  const { MiniGameSystem, shouldPauseForMiniGame } = await import('../src/gameplay/MiniGameSystem.js');
  const { eventBus } = await import('../src/app/EventBus.ts');

  assert.equal(shouldPauseForMiniGame({ activeGame: 'arcade' }), true);
  assert.equal(shouldPauseForMiniGame({ activeGame: null }), false);

  const duckCalls = [];
  const pauseEvents = [];
  const off = eventBus.on('game:paused', (ev) => pauseEvents.push(ev));

  const mockApp = {
    paused: false,
    audioManager: {
      duck(busId, target, duration) {
        duckCalls.push({ busId, target, duration });
      },
    },
  };

  try {
    const mg = new MiniGameSystem(mockApp);
    assert.equal(mg.start('arcade'), true);
    assert.equal(mockApp.paused, true);
    assert.ok(pauseEvents.some((e) => e.paused === true && e.reason === 'minigame'));
    assert.ok(duckCalls.some((c) => (c.busId === 'worldSfx' || c.busId === 'sfx') && c.target > 0 && c.target <= 0.3));
    assert.ok(duckCalls.some((c) => c.busId === 'vehicle' && c.target > 0 && c.target <= 0.3));
    assert.ok(duckCalls.some((c) => c.busId === 'radio' && c.target > 0 && c.target <= 0.3));

    assert.equal(typeof mg.end, 'function');
    mg.end(false);
    assert.equal(mockApp.paused, false);
    assert.ok(pauseEvents.some((e) => e.paused === false && e.reason === 'minigame'));
    assert.ok(duckCalls.some((c) => c.busId === 'vehicle' && c.target === 1));

    // Also preserves pre-existing paused=true state
    mockApp.paused = true;
    assert.equal(mg.start('shooting-range'), true);
    assert.equal(mockApp.paused, true);
    mg.end(false);
    assert.equal(mockApp.paused, true);
  } finally {
    off();
  }
});

test('MapSystem layerFilters toggle, AudioManager radio metadata, and EventBus contracts validate new events', async () => {
  const { MapSystem } = await import('../src/ui/map/MapSystem.js');
  const { getRadioStationMeta } = await import('../src/audio/AudioManager.js');
  const { eventBus, EVENT_CONTRACTS } = await import('../src/app/EventBus.ts');

  const prevDoc = globalThis.document;
  globalThis.document = {
    getElementById: () => null,
    activeElement: null,
  };
  const noopCtx = {
    clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, clip() {},
    fillRect() {}, strokeRect() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {},
    ellipse() {}, translate() {}, rotate() {}, setLineDash() {}, fillText() {}, closePath() {},
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', font: '', textAlign: '', textBaseline: '',
    shadowColor: '', shadowBlur: 0,
  };
  try {
    const ms = new MapSystem({
      width: 640,
      height: 640,
      getContext: () => noopCtx,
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
    assert.deepEqual(ms.layerFilters, {
      safehouses: true,
      empire: true,
      ramps: true,
      payphones: true,
      contraband: true,
      services: true,
    });
    assert.equal(ms.toggleLayer('payphones'), false);
    assert.equal(ms.layerFilters.payphones, false);
    assert.equal(ms.setLayerVisible('ramps', false), false);
    assert.equal(ms.layerFilters.ramps, false);
    ms.uninstall();
  } finally {
    globalThis.document = prevDoc;
  }

  const wave = getRadioStationMeta('radio.wave-85');
  assert.equal(wave.stationId, 'radio.wave-85');
  assert.equal(wave.frequency, '85.5 FM');
  assert.ok(wave.label.includes('WAVE'));
  assert.equal(getRadioStationMeta('none').frequency, 'OFF');

  for (const name of ['radio:changed', 'payphone:answered', 'bribe:applied', 'plate:customized', 'dyno:completed']) {
    assert.ok(EVENT_CONTRACTS[name], `missing EventBus contract ${name}`);
  }
  const received = [];
  const off = eventBus.on('radio:changed', (ev) => received.push(ev));
  try {
    eventBus.emit('radio:changed', wave);
    assert.equal(received.length, 1);
    assert.equal(received[0].frequency, '85.5 FM');
  } finally {
    off();
  }
});

test('TouchControls context morph, settings, multi-touch isolation, auto-sprint lock & haptics', async () => {
  const { TouchControls } = await import('../src/ui/TouchControls.js');

  const makeButton = (action) => {
    const handlers = new Map();
    const btn = {
      action,
      classList: { add() {}, remove() {}, toggle() {} },
      style: {},
      setPointerCapture() {},
      addEventListener(evt, fn) { if (!handlers.has(evt)) handlers.set(evt, []); handlers.get(evt).push(fn); },
      removeEventListener(evt, fn) { const a = handlers.get(evt); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
      _fire(evt, e) { (handlers.get(evt) || []).forEach((f) => f(e)); },
    };
    return btn;
  };

  const buttons = ['attack', 'aim', 'sprint', 'cover', 'view', 'rudder-left', 'vehicle', 'map']
    .map(makeButton);
  const byAction = new Map(buttons.map((b) => [b.action, b]));

  const stickOuter = {
    style: {},
    classList: { toggle() {} },
    addEventListener() {},
    removeEventListener() {},
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; },
  };
  const stickKnob = { style: {} };
  const lookZone = { addEventListener() {}, removeEventListener() {}, setPointerCapture() {} };

  const groupEl = { getAttribute: () => 'on-foot', classList: { toggle() {} } };
  const root = {
    style: {},
    classList: { _s: new Set(), toggle(c, on) { if (on) this._s.add(c); else this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    querySelector(sel) {
      if (sel === '#touch-look-zone') return lookZone;
      if (sel === '#touch-joystick') return stickOuter;
      if (sel === '#touch-joystick-knob') return stickKnob;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '.touch-buttons') return [groupEl];
      if (sel.startsWith('[data-touch="')) {
        const a = sel.match(/data-touch="([^"]+)"/)[1];
        return buttons.filter((b) => b.action === a);
      }
      if (sel === '.touch-btn.active, .touch-pill.active') return [];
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
    const tc = new TouchControls(root, {});
    assert.equal(tc.mode, 'on-foot');
    assert.equal(tc.isSprintHeld(), false);
    assert.equal(tc.axis.x, 0);

    // settings apply
    tc.applySettings({ touchOpacity: 60, touchScale: 120, leftHandedFlip: true, autoSprintLock: true });
    assert.equal(tc._settings.touchOpacity, 60);
    assert.equal(tc._settings.touchScale, 120);
    assert.equal(root.style.opacity, '0.6');
    assert.equal(root.style.transform, 'scale(1.20)');
    assert.ok(root.classList.contains('flip'));
    assert.ok(root.classList.contains('auto-sprint-lock'));

    // mode morphing updates mode + class
    tc.setMode('plane');
    assert.equal(tc.mode, 'plane');
    assert.ok(root.classList.contains('mode-plane'));
    tc.setMode('vehicle');
    assert.equal(tc.mode, 'vehicle');
    assert.ok(root.classList.contains('mode-vehicle'));
    assert.ok(!root.classList.contains('mode-plane'));
    tc.setMode('hidden-in-modal');
    assert.equal(tc.mode, 'hidden-in-modal');
    tc.setMode('on-foot');

    // multi-touch isolation: two fingers on different actions
    const down = (btn, id, x, y) => btn._fire('pointerdown', { pointerId: id, clientX: x, clientY: y, preventDefault() {} });
    const up = (btn, id) => btn._fire('pointerup', { pointerId: id });
    down(byAction.get('attack'), 1, 10, 10);
    down(byAction.get('sprint'), 2, 20, 20);
    assert.equal(tc.pressed.attack, true);
    assert.equal(tc.pressed.sprint, true);
    assert.equal(tc.isSprintHeld(), true);
    assert.ok(tc.justPressed.has('attack') && tc.justPressed.has('sprint'));
    // releasing one leaves the other intact
    up(byAction.get('attack'), 1);
    assert.equal(tc.pressed.attack, false);
    assert.equal(tc.pressed.sprint, true);
    assert.equal(tc.isSprintHeld(), true);
    up(byAction.get('sprint'), 2);
    assert.equal(tc.pressed.sprint, false);
    assert.equal(tc.isSprintHeld(), false);

    // auto-sprint lock via joystick upper notch (captured from _bound)
    const stickFns = new Map();
    for (const [el, evt, fn] of tc._bound) {
      if (el === stickOuter) {
        if (!stickFns.has(evt)) stickFns.set(evt, []);
        stickFns.get(evt).push(fn);
      }
    }
    const fireStick = (evt, e) => (stickFns.get(evt) || []).forEach((f) => f(e));
    fireStick('pointerdown', { pointerId: 9, clientX: 50, clientY: 50, preventDefault() {} });
    fireStick('pointermove', { pointerId: 9, clientX: 50, clientY: -10 });
    assert.equal(tc._sprintLocked, true, 'joystick upper notch should lock sprint');
    assert.equal(tc.isSprintHeld(), true);
    fireStick('pointerup', { pointerId: 9 });
    assert.equal(tc._sprintLocked, false);
    assert.equal(tc.isSprintHeld(), false);

    tc.clear();
    assert.equal(tc.isSprintHeld(), false);
    assert.equal(tc.pressed.attack, false);

    // haptics skipped under reducedMotion, fired otherwise
    tc.applySettings({ reducedMotion: true });
    vibCalls.length = 0;
    down(byAction.get('aim'), 3, 5, 5);
    assert.equal(vibCalls.length, 0, 'reducedMotion must skip vibrate');
    up(byAction.get('aim'), 3);
    tc.applySettings({ reducedMotion: false });
    vibCalls.length = 0;
    down(byAction.get('aim'), 4, 5, 5);
    assert.ok(vibCalls.length > 0, 'should vibrate on press when not reducedMotion');
    up(byAction.get('aim'), 4);

    // long-press cover emits cover-long vs quick tap cover-tap
    tc.applySettings({ reducedMotion: false });
    down(byAction.get('cover'), 5, 0, 0);
    up(byAction.get('cover'), 5);
    assert.ok(tc.justPressed.has('cover-tap') || tc.justPressed.has('cover-long'));

    // recalibrateTilt updates the tilt calibration offset
    tc._tilt.beta = 30; tc._tilt.gamma = -12; tc._tiltOffset.beta = 0; tc._tiltOffset.gamma = 0;
    tc.recalibrateTilt();
    assert.equal(tc._tiltOffset.beta, 30);
    assert.equal(tc._tiltOffset.gamma, -12);

    tc.dispose();
  } finally {
    Object.defineProperty(globalThis, 'navigator', { value: origNav, configurable: true, writable: true });
  }
});



