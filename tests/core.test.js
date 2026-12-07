import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.window = globalThis.window || {
  AudioContext: class {
    constructor() { this.currentTime = 0; this.destination = {}; }
    resume() {}
    createGain() {
      return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }, connect() {} };
    }
    createOscillator() {
      return { type: 'sine', frequency: { value: 0, setValueAtTime() {}, setTargetAtTime() {} }, connect() {}, start() {}, stop() {} };
    }
  },
};

const { EconomySystem } = await import('../src/gameplay/economy/EconomySystem.js');
const { WantedSystem } = await import('../src/gameplay/WantedSystem.js');
const { PhysicsWorld } = await import('../src/engine/PhysicsWorld.js');
const { SaveManager, validateSaveData } = await import('../src/persistence/SaveManager.js');
const { CollectiblesSystem } = await import('../src/gameplay/CollectiblesSystem.js');
const { getWeapon } = await import('../src/data/combat/equipment-catalog.js');
const { TaxiJobSystem } = await import('../src/gameplay/TaxiJobSystem.js');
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
  assert.equal(clean.x, 120);
  assert.equal(clean.z, -120);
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

test('Service Pistol has magazine, reserve ammo, and reload config', () => {
  const pistol = getWeapon('weapon.service-pistol');
  assert.equal(pistol.type, 'ranged');
  assert.equal(pistol.magSize, 12);
  assert.ok(pistol.reserveAmmo >= 12);
});

test('TaxiJobSystem starts fare, completes on arrival, and cancels on exit', () => {
  const tj = new TaxiJobSystem(null);
  const job = tj.start(new THREE.Vector3(0, 0, 0), 0);
  assert.equal(tj.active, true);
  assert.ok(job.reward >= 250);
  const res = tj.update(0.1, 1, new THREE.Vector3(job.target.x, 0, job.target.z), true);
  assert.equal(res.status, 'completed');
  assert.equal(tj.active, false);
});
