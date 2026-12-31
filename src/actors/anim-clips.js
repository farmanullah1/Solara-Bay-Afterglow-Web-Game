import * as THREE from 'three';

// Clip identity names — stable IDs used by the animator, GLTF brief, and save/state paths.
export const CLIP = {
  // Core 29 clips
  idle: 'idle',
  walk: 'walk',
  jog: 'jog',
  sprint: 'sprint',
  jump: 'jump',
  crouch: 'crouch',
  prone: 'prone',
  turn: 'turn',
  start: 'start',
  stop: 'stop',
  stumble: 'stumble',
  enterVehicle: 'enter_vehicle',
  exitVehicle: 'exit_vehicle',
  aim: 'aim',
  hitReaction: 'hit_reaction',
  melee1: 'melee_1',
  melee2: 'melee_2',
  melee3: 'melee_3',
  coverIdle: 'cover_idle',
  coverPeek: 'cover_peek',
  dodgeRoll: 'dodge_roll',
  guard: 'guard',
  parry: 'parry',
  reload: 'reload',
  finisher: 'finisher',
  strafeLeft: 'strafe_left',
  strafeRight: 'strafe_right',
  walkBack: 'walk_back',
  telegraphWindup: 'telegraph_windup',

  // Expanded idle variants
  idleShift: 'idle_shift',
  idleShades: 'idle_shades',
  idleLook: 'idle_look',

  // Directional crouch & pivot
  pivot180: 'pivot_180',
  crouchWalk: 'crouch_walk',
  crouchStrafeL: 'crouch_strafe_left',
  crouchStrafeR: 'crouch_strafe_right',
  crouchBack: 'crouch_back',

  // Swimming, diving, climb-out & traversal
  swimIdle: 'swim_idle',
  swim: 'swim',
  swimSprint: 'swim_sprint',
  swimDive: 'swim_dive',
  climbOut: 'climb_out',
  vaultMantle: 'vault_mantle',
  landAbsorb: 'land_absorb',
  getupFaceUp: 'getup_faceup',
  getupFaceDown: 'getup_facedown',

  // Vehicle, motorcycle, boat & Sunbird seaplane
  vehicleSteer: 'vehicle_steer',
  vehicleHorn: 'vehicle_horn',
  vehicleShift: 'vehicle_shift',
  vehicleBailout: 'vehicle_bailout',
  motoMount: 'moto_mount',
  boatHelm: 'boat_helm',
  planeEnter: 'plane_enter',
  planeYoke: 'plane_yoke',

  // Combat archetypes, cover peeks & lifestyle overlays
  weaponDraw: 'weapon_draw',
  weaponHolster: 'weapon_holster',
  reloadPistol: 'reload_pistol',
  reloadShotgun: 'reload_shotgun',
  reloadCarbine: 'reload_carbine',
  reloadRpg: 'reload_rpg',
  coverPeekLeft: 'cover_peek_left',
  coverPeekRight: 'cover_peek_right',
  wave: 'wave',
  phoneCheck: 'phone_check',
  drinkColada: 'drink_colada',
  armorStrap: 'armor_strap',
};

export const UPPER_BODY_BONES = [
  'Spine',
  'Chest',
  'Neck',
  'Head',
  'Shoulder_L',
  'Shoulder_R',
  'UpperArm_L',
  'UpperArm_R',
  'LowerArm_L',
  'LowerArm_R',
];

export const UPPER_BODY_CLIP_IDS = new Set([
  CLIP.aim,
  CLIP.melee1,
  CLIP.melee2,
  CLIP.melee3,
  CLIP.guard,
  CLIP.parry,
  CLIP.reload,
  CLIP.reloadPistol,
  CLIP.reloadShotgun,
  CLIP.reloadCarbine,
  CLIP.reloadRpg,
  CLIP.weaponDraw,
  CLIP.weaponHolster,
  CLIP.finisher,
  CLIP.telegraphWindup,
  CLIP.wave,
  CLIP.phoneCheck,
  CLIP.drinkColada,
  CLIP.armorStrap,
  CLIP.idleShades,
  CLIP.idleLook,
  CLIP.vehicleHorn,
  CLIP.vehicleShift,
]);

export const ONE_SHOT_CLIP_IDS = new Set([
  CLIP.jump,
  CLIP.turn,
  CLIP.pivot180,
  CLIP.start,
  CLIP.stop,
  CLIP.stumble,
  CLIP.enterVehicle,
  CLIP.exitVehicle,
  CLIP.vehicleBailout,
  CLIP.motoMount,
  CLIP.planeEnter,
  CLIP.climbOut,
  CLIP.vaultMantle,
  CLIP.landAbsorb,
  CLIP.getupFaceUp,
  CLIP.getupFaceDown,
  CLIP.hitReaction,
  CLIP.melee1,
  CLIP.melee2,
  CLIP.melee3,
  CLIP.dodgeRoll,
  CLIP.parry,
  CLIP.reload,
  CLIP.reloadPistol,
  CLIP.reloadShotgun,
  CLIP.reloadCarbine,
  CLIP.reloadRpg,
  CLIP.weaponDraw,
  CLIP.weaponHolster,
  CLIP.finisher,
  CLIP.telegraphWindup,
  CLIP.wave,
  CLIP.phoneCheck,
  CLIP.drinkColada,
  CLIP.armorStrap,
  CLIP.idleShift,
  CLIP.idleShades,
  CLIP.idleLook,
  CLIP.vehicleHorn,
  CLIP.vehicleShift,
]);

export const PHASE_MATCH_CLIPS = new Set([
  CLIP.walk,
  CLIP.jog,
  CLIP.sprint,
  CLIP.strafeLeft,
  CLIP.strafeRight,
  CLIP.walkBack,
  CLIP.crouchWalk,
  CLIP.crouchStrafeL,
  CLIP.crouchStrafeR,
  CLIP.crouchBack,
  CLIP.swim,
  CLIP.swimSprint,
]);

// Locomotion speed bands (m/s), cycle rates, and urgency-scaled crossfade durations (0.12-0.22 s)
export const LOCOMOTION = {
  [CLIP.idle]:           { min: 0,    max: 0.35, cycleRate: 0,    swingAmp: 0,    transition: 0.22 },
  [CLIP.idleShift]:      { min: 0,    max: 0.35, cycleRate: 0,    swingAmp: 0,    transition: 0.22 },
  [CLIP.idleShades]:     { min: 0,    max: 0.35, cycleRate: 0,    swingAmp: 0,    transition: 0.20 },
  [CLIP.idleLook]:       { min: 0,    max: 0.35, cycleRate: 0,    swingAmp: 0,    transition: 0.20 },
  [CLIP.walk]:           { min: 0.35, max: 4.2,  cycleRate: 9,    swingAmp: 0.55, transition: 0.16 },
  [CLIP.jog]:            { min: 4.2,  max: 7.5,  cycleRate: 12,   swingAmp: 0.85, transition: 0.18 },
  [CLIP.sprint]:         { min: 7.5,  max: 100,  cycleRate: 16,   swingAmp: 1.10, transition: 0.18 },
  [CLIP.jump]:           { min: 0,    max: 100,  cycleRate: 0,    swingAmp: 0,    transition: 0.13 },
  [CLIP.landAbsorb]:     { min: 0,    max: 20,   cycleRate: 0,    swingAmp: 0,    transition: 0.12 },
  [CLIP.vaultMantle]:    { min: 0,    max: 16,   cycleRate: 0,    swingAmp: 0,    transition: 0.12 },
  [CLIP.climbOut]:       { min: 0,    max: 8,    cycleRate: 0,    swingAmp: 0,    transition: 0.16 },
  [CLIP.crouch]:         { min: 0,    max: 10,   cycleRate: 6,    swingAmp: 0.35, transition: 0.16 },
  [CLIP.crouchWalk]:     { min: 0.35, max: 10,   cycleRate: 6.5,  swingAmp: 0.38, transition: 0.16 },
  [CLIP.crouchStrafeL]:  { min: 0,    max: 8,    cycleRate: 6.2,  swingAmp: 0.30, transition: 0.16 },
  [CLIP.crouchStrafeR]:  { min: 0,    max: 8,    cycleRate: 6.2,  swingAmp: 0.30, transition: 0.16 },
  [CLIP.crouchBack]:     { min: 0,    max: 8,    cycleRate: 6.0,  swingAmp: 0.32, transition: 0.16 },
  [CLIP.prone]:          { min: 0,    max: 5,    cycleRate: 4,    swingAmp: 0.22, transition: 0.18 },
  [CLIP.turn]:           { min: 0,    max: 6,    cycleRate: 8,    swingAmp: 0.25, transition: 0.14 },
  [CLIP.pivot180]:       { min: 0,    max: 16,   cycleRate: 10,   swingAmp: 0.40, transition: 0.12 },
  [CLIP.start]:          { min: 0,    max: 6,    cycleRate: 10,   swingAmp: 0.50, transition: 0.12 },
  [CLIP.stop]:           { min: 0,    max: 6,    cycleRate: 6,    swingAmp: 0.20, transition: 0.14 },
  [CLIP.stumble]:        { min: 0,    max: 12,   cycleRate: 10,   swingAmp: 0.60, transition: 0.12 },
  [CLIP.getupFaceUp]:    { min: 0,    max: 8,    cycleRate: 0,    swingAmp: 0,    transition: 0.16 },
  [CLIP.getupFaceDown]:  { min: 0,    max: 8,    cycleRate: 0,    swingAmp: 0,    transition: 0.16 },
  [CLIP.enterVehicle]:   { min: 0,    max: 10,   cycleRate: 0,    swingAmp: 0,    transition: 0.20 },
  [CLIP.exitVehicle]:    { min: 0,    max: 10,   cycleRate: 0,    swingAmp: 0,    transition: 0.20 },
  [CLIP.vehicleSteer]:   { min: 0,    max: 100,  cycleRate: 0,    swingAmp: 0,    transition: 0.20 },
  [CLIP.vehicleBailout]: { min: 0,    max: 100,  cycleRate: 0,    swingAmp: 0,    transition: 0.12 },
  [CLIP.motoMount]:      { min: 0,    max: 10,   cycleRate: 0,    swingAmp: 0,    transition: 0.18 },
  [CLIP.boatHelm]:       { min: 0,    max: 100,  cycleRate: 0,    swingAmp: 0,    transition: 0.20 },
  [CLIP.planeEnter]:     { min: 0,    max: 10,   cycleRate: 0,    swingAmp: 0,    transition: 0.20 },
  [CLIP.planeYoke]:      { min: 0,    max: 100,  cycleRate: 0,    swingAmp: 0,    transition: 0.20 },
  [CLIP.swimIdle]:       { min: 0,    max: 1,    cycleRate: 3.2,  swingAmp: 0.30, transition: 0.22 },
  [CLIP.swim]:           { min: 0.35, max: 6,    cycleRate: 8.5,  swingAmp: 0.72, transition: 0.18 },
  [CLIP.swimSprint]:     { min: 3.5,  max: 12,   cycleRate: 12.5, swingAmp: 0.96, transition: 0.16 },
  [CLIP.swimDive]:       { min: 0,    max: 10,   cycleRate: 7.0,  swingAmp: 0.65, transition: 0.14 },
  [CLIP.coverIdle]:      { min: 0,    max: 10,   cycleRate: 4,    swingAmp: 0.18, transition: 0.18 },
  [CLIP.coverPeek]:      { min: 0,    max: 10,   cycleRate: 4,    swingAmp: 0.16, transition: 0.14 },
  [CLIP.coverPeekLeft]:  { min: 0,    max: 10,   cycleRate: 4,    swingAmp: 0.16, transition: 0.14 },
  [CLIP.coverPeekRight]: { min: 0,    max: 10,   cycleRate: 4,    swingAmp: 0.16, transition: 0.14 },
  [CLIP.dodgeRoll]:      { min: 0,    max: 18,   cycleRate: 0,    swingAmp: 0,    transition: 0.12 },
  [CLIP.strafeLeft]:     { min: 0,    max: 8,    cycleRate: 8.5,  swingAmp: 0.42, transition: 0.18 },
  [CLIP.strafeRight]:    { min: 0,    max: 8,    cycleRate: 8.5,  swingAmp: 0.42, transition: 0.18 },
  [CLIP.walkBack]:       { min: 0,    max: 8,    cycleRate: 8.5,  swingAmp: 0.48, transition: 0.20 },
};

// Frame-accurate normalized animation event markers [0..1] fired strictly once per cycle
export const CLIP_EVENTS = {
  [CLIP.walk]:           [{ marker: 'footPlantL', t: 0.24 }, { marker: 'footPlantR', t: 0.74 }],
  [CLIP.jog]:            [{ marker: 'footPlantL', t: 0.23 }, { marker: 'footPlantR', t: 0.73 }],
  [CLIP.sprint]:         [{ marker: 'footPlantL', t: 0.22 }, { marker: 'footPlantR', t: 0.72 }],
  [CLIP.strafeLeft]:     [{ marker: 'footPlantL', t: 0.25 }, { marker: 'footPlantR', t: 0.75 }],
  [CLIP.strafeRight]:    [{ marker: 'footPlantR', t: 0.25 }, { marker: 'footPlantL', t: 0.75 }],
  [CLIP.walkBack]:       [{ marker: 'footPlantL', t: 0.25 }, { marker: 'footPlantR', t: 0.75 }],
  [CLIP.crouchWalk]:     [{ marker: 'footPlantL', t: 0.26 }, { marker: 'footPlantR', t: 0.76 }],
  [CLIP.crouchStrafeL]:  [{ marker: 'footPlantL', t: 0.26 }, { marker: 'footPlantR', t: 0.76 }],
  [CLIP.crouchStrafeR]:  [{ marker: 'footPlantR', t: 0.26 }, { marker: 'footPlantL', t: 0.76 }],
  [CLIP.crouchBack]:     [{ marker: 'footPlantL', t: 0.26 }, { marker: 'footPlantR', t: 0.76 }],
  [CLIP.start]:          [{ marker: 'footPlantL', t: 0.45 }],
  [CLIP.stop]:           [{ marker: 'footPlantR', t: 0.32 }],
  [CLIP.pivot180]:       [{ marker: 'footPlantL', t: 0.30 }, { marker: 'footPlantR', t: 0.78 }],
  [CLIP.enterVehicle]:   [{ marker: 'doorOpen', t: 0.18 }, { marker: 'doorClose', t: 0.86 }],
  [CLIP.exitVehicle]:    [{ marker: 'doorOpen', t: 0.14 }, { marker: 'doorClose', t: 0.84 }],
  [CLIP.planeEnter]:     [{ marker: 'doorOpen', t: 0.20 }, { marker: 'doorClose', t: 0.85 }],
  [CLIP.vaultMantle]:    [{ marker: 'vaultApex', t: 0.48 }],
  [CLIP.climbOut]:       [{ marker: 'vaultApex', t: 0.56 }],
  [CLIP.melee1]:         [{ marker: 'meleeImpact', t: 0.58 }],
  [CLIP.melee2]:         [{ marker: 'meleeImpact', t: 0.56 }],
  [CLIP.melee3]:         [{ marker: 'meleeImpact', t: 0.62 }],
  [CLIP.finisher]:       [{ marker: 'meleeImpact', t: 0.54 }],
  [CLIP.reload]:         [{ marker: 'magOut', t: 0.30 }, { marker: 'magIn', t: 0.70 }, { marker: 'reloadDone', t: 0.96 }],
  [CLIP.reloadPistol]:   [{ marker: 'magOut', t: 0.28 }, { marker: 'magIn', t: 0.68 }, { marker: 'reloadDone', t: 0.95 }],
  [CLIP.reloadShotgun]:  [{ marker: 'magOut', t: 0.25 }, { marker: 'magIn', t: 0.58 }, { marker: 'reloadDone', t: 0.94 }],
  [CLIP.reloadCarbine]:  [{ marker: 'magOut', t: 0.32 }, { marker: 'magIn', t: 0.72 }, { marker: 'reloadDone', t: 0.96 }],
  [CLIP.reloadRpg]:      [{ marker: 'magOut', t: 0.24 }, { marker: 'magIn', t: 0.66 }, { marker: 'reloadDone', t: 0.96 }],
  [CLIP.aim]:            [{ marker: 'weaponRelease', t: 0.25 }],
};

export function getClipMeta(clipId) {
  const loco = LOCOMOTION[clipId];
  return {
    id: clipId,
    layer: UPPER_BODY_CLIP_IDS.has(clipId) ? 'upper' : 'base',
    loop: !ONE_SHOT_CLIP_IDS.has(clipId),
    transition: loco ? loco.transition : 0.16,
    events: CLIP_EVENTS[clipId] || [],
  };
}

export function getReloadClipForWeapon(weaponId = '') {
  const id = String(weaponId || '').toLowerCase();
  if (id.includes('shotgun')) return CLIP.reloadShotgun;
  if (id.includes('launcher') || id.includes('rpg')) return CLIP.reloadRpg;
  if (id.includes('rifle') || id.includes('smg') || id.includes('carbine')) return CLIP.reloadCarbine;
  if (id.includes('pistol')) return CLIP.reloadPistol;
  return CLIP.reload;
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _prevQ = new THREE.Quaternion();

function qTrack(boneName, times, eulerXYZList) {
  const values = [];
  for (let i = 0; i < eulerXYZList.length; i++) {
    const [rx, ry, rz] = eulerXYZList[i];
    _e.set(
      Number.isFinite(rx) ? rx : 0,
      Number.isFinite(ry) ? ry : 0,
      Number.isFinite(rz) ? rz : 0,
      'XYZ',
    );
    _q.setFromEuler(_e).normalize();
    // Hemisphere consistency prevents long-arc quaternion flips/snaps
    if (i > 0 && _prevQ.dot(_q) < 0) {
      _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    }
    _prevQ.copy(_q);
    values.push(_q.x, _q.y, _q.z, _q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

function posTrack(boneName, times, xyzList) {
  const values = [];
  for (let i = 0; i < xyzList.length; i++) {
    values.push(
      Number.isFinite(xyzList[i][0]) ? xyzList[i][0] : 0,
      Number.isFinite(xyzList[i][1]) ? xyzList[i][1] : 0,
      Number.isFinite(xyzList[i][2]) ? xyzList[i][2] : 0,
    );
  }
  return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
}

function makeCycleClip(name, duration, ampLeg, ampArm, leanX = 0.04, hipDrop = 0.03, baseHipY = 0.86) {
  // 9-point smooth ease-in/out cycle avoids jagged linear reversals at stride peaks
  const t = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((u) => u * duration);
  const s = [0, 0.707, 1, 0.707, 0, -0.707, -1, -0.707, 0];
  const kneeL = [0.06, 0.18, 0.42 * ampLeg, 0.18, 0.06, 0.10, 0.14, 0.10, 0.06];
  const kneeR = [0.06, 0.10, 0.14, 0.10, 0.06, 0.18, 0.42 * ampLeg, 0.18, 0.06];
  return new THREE.AnimationClip(name, duration, [
    posTrack('Hips', t, t.map((_, idx) => [0, baseHipY - hipDrop * (1 - Math.abs(Math.cos(idx * Math.PI * 0.5))), 0])),
    qTrack('Spine', t, s.map((v) => [leanX, v * 0.055, v * 0.015])),
    qTrack('Chest', t, s.map((v) => [leanX * 0.55, -v * 0.065, -v * 0.012])),
    qTrack('UpperLeg_L', t, s.map((v) => [v * ampLeg, 0, 0])),
    qTrack('UpperLeg_R', t, s.map((v) => [-v * ampLeg, 0, 0])),
    qTrack('LowerLeg_L', t, kneeL.map((k) => [Math.max(0.02, k), 0, 0])),
    qTrack('LowerLeg_R', t, kneeR.map((k) => [Math.max(0.02, k), 0, 0])),
    qTrack('UpperArm_L', t, s.map((v) => [-v * ampArm, 0, 0.04])),
    qTrack('UpperArm_R', t, s.map((v) => [v * ampArm, 0, -0.04])),
    qTrack('LowerArm_L', t, s.map((v) => [-0.26 - Math.max(0, v) * 0.22, 0, 0])),
    qTrack('LowerArm_R', t, s.map((v) => [-0.26 - Math.max(0, -v) * 0.22, 0, 0])),
  ]);
}

function makeStrafeClip(name, duration, dirSign, crouch = false) {
  const t = [0, duration * 0.25, duration * 0.5, duration * 0.75, duration];
  const roll = (crouch ? 0.18 : 0.24) * dirSign;
  const hipHigh = crouch ? 0.58 : 0.84;
  const hipLow = crouch ? 0.54 : 0.80;
  const thighBase = crouch ? -0.82 : -0.14;
  const kneeBase = crouch ? 1.18 : 0.22;
  return new THREE.AnimationClip(name, duration, [
    posTrack('Hips', t, [[0, hipHigh, 0], [0, hipLow, 0], [0, hipHigh, 0], [0, hipLow, 0], [0, hipHigh, 0]]),
    qTrack('Spine', t, [[crouch ? 0.28 : 0.06, 0, 0], [crouch ? 0.30 : 0.06, 0, 0.05 * dirSign], [crouch ? 0.28 : 0.06, 0, 0], [crouch ? 0.30 : 0.06, 0, -0.05 * dirSign], [crouch ? 0.28 : 0.06, 0, 0]]),
    qTrack('UpperLeg_L', t, [[thighBase, 0, 0.06], [thighBase - 0.04, 0, roll], [thighBase, 0, 0.06], [thighBase + 0.03, 0, -roll * 0.55], [thighBase, 0, 0.06]]),
    qTrack('UpperLeg_R', t, [[thighBase, 0, -0.06], [thighBase + 0.03, 0, -roll * 0.55], [thighBase, 0, -0.06], [thighBase - 0.04, 0, roll], [thighBase, 0, -0.06]]),
    qTrack('LowerLeg_L', t, [[kneeBase, 0, 0], [kneeBase + 0.14, 0, 0], [kneeBase, 0, 0], [kneeBase + 0.06, 0, 0], [kneeBase, 0, 0]]),
    qTrack('LowerLeg_R', t, [[kneeBase, 0, 0], [kneeBase + 0.06, 0, 0], [kneeBase, 0, 0], [kneeBase + 0.14, 0, 0], [kneeBase, 0, 0]]),
  ]);
}

function makeSwimClip(name, duration, ampArm, ampLeg, pitch = 0.55, hipY = 0.72) {
  const t = [0, duration * 0.25, duration * 0.5, duration * 0.75, duration];
  return new THREE.AnimationClip(name, duration, [
    posTrack('Hips', t, [[0, hipY, 0], [0, hipY + 0.04, 0], [0, hipY, 0], [0, hipY - 0.03, 0], [0, hipY, 0]]),
    qTrack('Spine', t, [[pitch, -0.08, 0], [pitch + 0.05, 0.08, 0], [pitch, -0.08, 0], [pitch + 0.05, 0.08, 0], [pitch, -0.08, 0]]),
    qTrack('Chest', t, [[pitch * 0.4, 0.08, 0], [pitch * 0.4, -0.08, 0], [pitch * 0.4, 0.08, 0], [pitch * 0.4, -0.08, 0], [pitch * 0.4, 0.08, 0]]),
    qTrack('Head', t, [[-pitch * 0.65, 0, 0], [-pitch * 0.65, 0, 0], [-pitch * 0.65, 0, 0], [-pitch * 0.65, 0, 0], [-pitch * 0.65, 0, 0]]),
    qTrack('UpperArm_L', t, [[-0.9, 0.2, 0.35], [-1.95, 0.1, 0.2], [-0.4 + ampArm * 0.3, -0.1, 0.45], [0.25, 0, 0.3], [-0.9, 0.2, 0.35]]),
    qTrack('UpperArm_R', t, [[-0.4 + ampArm * 0.3, 0.1, -0.45], [0.25, 0, -0.3], [-0.9, -0.2, -0.35], [-1.95, -0.1, -0.2], [-0.4 + ampArm * 0.3, 0.1, -0.45]]),
    qTrack('LowerArm_L', t, [[-0.35, 0, 0], [-0.15, 0, 0], [-0.55, 0, 0], [-0.25, 0, 0], [-0.35, 0, 0]]),
    qTrack('LowerArm_R', t, [[-0.55, 0, 0], [-0.25, 0, 0], [-0.35, 0, 0], [-0.15, 0, 0], [-0.55, 0, 0]]),
    qTrack('UpperLeg_L', t, [[ampLeg, 0, 0], [-ampLeg, 0, 0], [ampLeg, 0, 0], [-ampLeg, 0, 0], [ampLeg, 0, 0]]),
    qTrack('UpperLeg_R', t, [[-ampLeg, 0, 0], [ampLeg, 0, 0], [-ampLeg, 0, 0], [ampLeg, 0, 0], [-ampLeg, 0, 0]]),
    qTrack('LowerLeg_L', t, [[0.22, 0, 0], [0.42, 0, 0], [0.22, 0, 0], [0.42, 0, 0], [0.22, 0, 0]]),
    qTrack('LowerLeg_R', t, [[0.42, 0, 0], [0.22, 0, 0], [0.42, 0, 0], [0.22, 0, 0], [0.42, 0, 0]]),
  ]);
}

/**
 * Generates real THREE.AnimationClip definitions for all procedural character states
 * targeting our articulated rig skeleton hierarchy with normalized hemisphere-consistent quaternions.
 */
export function buildProceduralAnimationClips() {
  const tIdle = [0, 1.1, 2.2];
  const tPose = [0, 0.25, 0.5];

  return {
    [CLIP.idle]: new THREE.AnimationClip(CLIP.idle, 2.2, [
      posTrack('Hips', tIdle, [[0, 0.86, 0], [0, 0.868, 0], [0, 0.86, 0]]),
      qTrack('Spine', tIdle, [[0.01, -0.02, 0], [0.03, 0.02, 0], [0.01, -0.02, 0]]),
      qTrack('Chest', tIdle, [[0.02, 0, 0], [0.05, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperLeg_L', tIdle, [[0, 0, 0.02], [0, 0, 0.02], [0, 0, 0.02]]),
      qTrack('UpperLeg_R', tIdle, [[0, 0, -0.02], [0, 0, -0.02], [0, 0, -0.02]]),
      qTrack('LowerLeg_L', tIdle, [[0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0]]),
      qTrack('LowerLeg_R', tIdle, [[0.03, 0, 0], [0.03, 0, 0], [0.03, 0, 0]]),
      qTrack('UpperArm_L', tIdle, [[0.04, 0, 0.06], [0.06, 0, 0.08], [0.04, 0, 0.06]]),
      qTrack('UpperArm_R', tIdle, [[0.04, 0, -0.06], [0.06, 0, -0.08], [0.04, 0, -0.06]]),
      qTrack('LowerArm_L', tIdle, [[-0.14, 0, 0], [-0.18, 0, 0], [-0.14, 0, 0]]),
      qTrack('LowerArm_R', tIdle, [[-0.14, 0, 0], [-0.18, 0, 0], [-0.14, 0, 0]]),
    ]),
    [CLIP.walk]: makeCycleClip(CLIP.walk, 0.85, 0.52, 0.42, 0.04, 0.022),
    [CLIP.jog]: makeCycleClip(CLIP.jog, 0.62, 0.82, 0.72, 0.11, 0.045),
    [CLIP.sprint]: makeCycleClip(CLIP.sprint, 0.46, 1.05, 0.96, 0.22, 0.065),
    [CLIP.jump]: new THREE.AnimationClip(CLIP.jump, 0.5, [
      posTrack('Hips', tPose, [[0, 0.89, 0], [0, 0.93, 0], [0, 0.90, 0]]),
      qTrack('Spine', tPose, [[0.06, 0, 0], [0.10, 0, 0], [0.08, 0, 0]]),
      qTrack('UpperLeg_L', tPose, [[-0.45, 0, 0], [-0.62, 0, 0], [-0.42, 0, 0]]),
      qTrack('LowerLeg_L', tPose, [[0.65, 0, 0], [0.92, 0, 0], [0.72, 0, 0]]),
      qTrack('UpperLeg_R', tPose, [[-0.12, 0, 0], [-0.26, 0, 0], [-0.20, 0, 0]]),
      qTrack('LowerLeg_R', tPose, [[0.24, 0, 0], [0.46, 0, 0], [0.38, 0, 0]]),
      qTrack('UpperArm_L', tPose, [[-0.55, 0, 0.22], [-0.72, 0, 0.28], [-0.52, 0, 0.24]]),
      qTrack('UpperArm_R', tPose, [[-0.55, 0, -0.22], [-0.72, 0, -0.28], [-0.52, 0, -0.24]]),
    ]),
    [CLIP.crouch]: new THREE.AnimationClip(CLIP.crouch, 0.9, [
      posTrack('Hips', [0, 0.45, 0.9], [[0, 0.58, 0], [0, 0.56, 0], [0, 0.58, 0]]),
      qTrack('Spine', [0, 0.45, 0.9], [[0.28, 0, 0], [0.30, 0, 0], [0.28, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.45, 0.9], [[-0.95, 0, 0], [-0.82, 0, 0], [-0.95, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.45, 0.9], [[1.35, 0, 0], [1.20, 0, 0], [1.35, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.45, 0.9], [[-0.85, 0, 0], [-0.98, 0, 0], [-0.85, 0, 0]]),
      qTrack('LowerLeg_R', [0, 0.45, 0.9], [[1.25, 0, 0], [1.38, 0, 0], [1.25, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.45, 0.9], [[-0.2, 0, 0.12], [-0.25, 0, 0.12], [-0.2, 0, 0.12]]),
      qTrack('UpperArm_R', [0, 0.45, 0.9], [[-0.2, 0, -0.12], [-0.25, 0, -0.12], [-0.2, 0, -0.12]]),
    ]),
    [CLIP.prone]: new THREE.AnimationClip(CLIP.prone, 1.1, [
      posTrack('Hips', [0, 0.55, 1.1], [[0, 0.24, 0], [0, 0.25, 0], [0, 0.24, 0]]),
      qTrack('Spine', [0, 0.55, 1.1], [[1.32, 0, 0], [1.28, 0.06, 0], [1.32, 0, 0]]),
      qTrack('Chest', [0, 0.55, 1.1], [[-0.25, 0, 0], [-0.22, -0.06, 0], [-0.25, 0, 0]]),
      qTrack('Head', [0, 0.55, 1.1], [[-0.85, 0, 0], [-0.82, 0, 0], [-0.85, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.55, 1.1], [[1.45, 0, 0.08], [1.40, 0, 0.08], [1.45, 0, 0.08]]),
      qTrack('UpperLeg_R', [0, 0.55, 1.1], [[1.45, 0, -0.08], [1.40, 0, -0.08], [1.45, 0, -0.08]]),
      qTrack('UpperArm_L', [0, 0.55, 1.1], [[-1.1, 0, 0.25], [-0.95, 0, 0.28], [-1.1, 0, 0.25]]),
      qTrack('UpperArm_R', [0, 0.55, 1.1], [[-1.1, 0, -0.25], [-0.95, 0, -0.28], [-1.1, 0, -0.25]]),
    ]),
    [CLIP.turn]: new THREE.AnimationClip(CLIP.turn, 0.45, [
      posTrack('Hips', [0, 0.22, 0.45], [[0, 0.85, 0], [0, 0.83, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.22, 0.45], [[0, -0.18, 0], [0, 0.18, 0], [0, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.22, 0.45], [[0, 0, 0], [-0.28, 0, 0], [0, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.22, 0.45], [[0, 0, 0], [0.22, 0, 0], [0, 0, 0]]),
    ]),
    [CLIP.start]: new THREE.AnimationClip(CLIP.start, 0.4, [
      posTrack('Hips', [0, 0.2, 0.4], [[0, 0.84, 0], [0, 0.82, 0], [0, 0.85, 0]]),
      qTrack('Spine', [0, 0.2, 0.4], [[0.18, 0, 0], [0.22, 0, 0], [0.10, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.2, 0.4], [[-0.35, 0, 0], [0.45, 0, 0], [0.20, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.2, 0.4], [[0.35, 0, 0], [-0.30, 0, 0], [-0.15, 0, 0]]),
    ]),
    [CLIP.stop]: new THREE.AnimationClip(CLIP.stop, 0.4, [
      posTrack('Hips', [0, 0.2, 0.4], [[0, 0.82, 0], [0, 0.84, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.2, 0.4], [[-0.12, 0, 0], [-0.04, 0, 0], [0, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.2, 0.4], [[0.32, 0, 0], [0.12, 0, 0], [0, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.2, 0.4], [[-0.24, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
    ]),
    [CLIP.stumble]: new THREE.AnimationClip(CLIP.stumble, 0.55, [
      posTrack('Hips', [0, 0.22, 0.55], [[0, 0.80, 0], [0, 0.72, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.22, 0.55], [[0.35, 0, 0.14], [-0.18, 0, -0.10], [0.02, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.22, 0.55], [[-0.5, 0, 0.5], [-0.2, 0, 0.3], [0, 0, 0.08]]),
      qTrack('UpperArm_R', [0, 0.22, 0.55], [[-0.4, 0, -0.5], [-0.1, 0, -0.3], [0, 0, -0.08]]),
      qTrack('UpperLeg_L', [0, 0.22, 0.55], [[-0.5, 0, 0], [0.35, 0, 0], [0, 0, 0]]),
    ]),
    [CLIP.enterVehicle]: new THREE.AnimationClip(CLIP.enterVehicle, 0.52, [
      posTrack('Hips', [0, 0.16, 0.36, 0.52], [[0, 0.86, 0], [0, 0.78, 0], [0, 0.62, 0], [0, 0.55, 0]]),
      qTrack('Spine', [0, 0.16, 0.36, 0.52], [[0.08, -0.12, 0], [0.24, -0.28, 0], [0.16, -0.15, 0], [0.05, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.16, 0.36, 0.52], [[-0.35, 0, 0.12], [-0.92, -0.32, 0.22], [-0.65, -0.2, 0.1], [-0.55, 0, 0.08]]),
      qTrack('UpperLeg_L', [0, 0.16, 0.36, 0.52], [[0, 0, 0], [-0.45, 0, 0.12], [-0.98, 0, 0.06], [-1.25, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.16, 0.36, 0.52], [[0, 0, 0], [-0.32, 0, 0], [-0.88, 0, 0], [-1.25, 0, 0]]),
    ]),
    [CLIP.exitVehicle]: new THREE.AnimationClip(CLIP.exitVehicle, 0.50, [
      posTrack('Hips', [0, 0.16, 0.34, 0.50], [[0, 0.55, 0], [0, 0.66, 0], [0, 0.78, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.16, 0.34, 0.50], [[0.06, 0, 0], [0.20, 0.24, 0], [0.10, 0.12, 0], [0.02, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.16, 0.34, 0.50], [[-0.55, 0, 0.1], [-0.98, -0.28, 0.24], [-0.55, -0.1, 0.12], [0.04, 0, 0.06]]),
      qTrack('UpperLeg_L', [0, 0.16, 0.34, 0.50], [[-1.2, 0, 0], [-0.82, 0, 0.08], [-0.32, 0, 0], [0, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.16, 0.34, 0.50], [[-1.2, 0, 0], [-0.72, 0, 0], [-0.28, 0, 0], [0, 0, 0]]),
    ]),
    // Upper-body ONLY mask: drives shoulders, arms, chest, neck, head; keeps hips & legs free!
    [CLIP.aim]: new THREE.AnimationClip(CLIP.aim, 0.4, [
      qTrack('Chest', [0, 0.4], [[0.06, -0.18, 0], [0.06, -0.18, 0]]),
      qTrack('Shoulder_R', [0, 0.4], [[0, -0.15, 0], [0, -0.15, 0]]),
      qTrack('UpperArm_R', [0, 0.4], [[-1.42, 0.08, -0.05], [-1.42, 0.08, -0.05]]),
      qTrack('LowerArm_R', [0, 0.4], [[-0.22, 0, 0], [-0.22, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.4], [[-1.12, -0.38, 0.12], [-1.12, -0.38, 0.12]]),
      qTrack('LowerArm_L', [0, 0.4], [[-0.55, 0, 0], [-0.55, 0, 0]]),
    ]),
    [CLIP.hitReaction]: new THREE.AnimationClip(CLIP.hitReaction, 0.35, [
      qTrack('Spine', [0, 0.12, 0.35], [[0, 0, 0], [-0.28, 0.16, -0.08], [0, 0, 0]]),
      qTrack('Chest', [0, 0.12, 0.35], [[0, 0, 0], [-0.22, 0.12, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.12, 0.35], [[0, 0, 0], [-0.24, -0.15, 0], [0, 0, 0]]),
    ]),
    [CLIP.melee1]: new THREE.AnimationClip(CLIP.melee1, 0.34, [
      qTrack('Chest', [0, 0.1, 0.24, 0.34], [[0, 0.18, 0], [0.12, -0.45, 0], [0.06, -0.25, 0], [0, 0, 0]]),
      qTrack('UpperArm_R', [0, 0.1, 0.24, 0.34], [[0.2, 0, -0.1], [-1.55, 0.12, -0.18], [-1.1, 0.05, -0.1], [0.04, 0, -0.06]]),
      qTrack('LowerArm_R', [0, 0.1, 0.24, 0.34], [[-0.85, 0, 0], [-0.15, 0, 0], [-0.45, 0, 0], [-0.14, 0, 0]]),
    ]),
    [CLIP.melee2]: new THREE.AnimationClip(CLIP.melee2, 0.36, [
      qTrack('Chest', [0, 0.11, 0.25, 0.36], [[0, -0.22, 0], [0.14, 0.52, 0], [0.08, 0.24, 0], [0, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.11, 0.25, 0.36], [[0.18, 0, 0.1], [-1.48, -0.2, 0.25], [-0.95, -0.1, 0.14], [0.04, 0, 0.06]]),
      qTrack('LowerArm_L', [0, 0.11, 0.25, 0.36], [[-0.9, 0, 0], [-0.22, 0, 0], [-0.5, 0, 0], [-0.14, 0, 0]]),
    ]),
    [CLIP.melee3]: new THREE.AnimationClip(CLIP.melee3, 0.44, [
      qTrack('Chest', [0, 0.14, 0.30, 0.44], [[-0.1, 0.42, 0], [0.34, -0.58, 0], [0.22, -0.22, 0], [0, 0, 0]]),
      qTrack('UpperArm_R', [0, 0.14, 0.30, 0.44], [[-2.1, -0.35, -0.28], [-1.25, 0.35, 0.15], [-0.75, 0.18, 0], [0.04, 0, -0.06]]),
      qTrack('LowerArm_R', [0, 0.14, 0.30, 0.44], [[-0.55, 0, 0], [-0.1, 0, 0], [-0.35, 0, 0], [-0.14, 0, 0]]),
    ]),
    [CLIP.coverIdle]: new THREE.AnimationClip(CLIP.coverIdle, 0.9, [
      posTrack('Hips', [0, 0.45, 0.9], [[0, 0.52, 0], [0, 0.50, 0], [0, 0.52, 0]]),
      qTrack('Spine', [0, 0.45, 0.9], [[0.36, 0, 0], [0.38, 0, 0], [0.36, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.45, 0.9], [[-1.08, 0, 0], [-1.04, 0, 0], [-1.08, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.45, 0.9], [[1.48, 0, 0], [1.44, 0, 0], [1.48, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.45, 0.9], [[-0.98, 0, 0], [-1.02, 0, 0], [-0.98, 0, 0]]),
      qTrack('LowerLeg_R', [0, 0.45, 0.9], [[1.38, 0, 0], [1.42, 0, 0], [1.38, 0, 0]]),
    ]),
    [CLIP.coverPeek]: new THREE.AnimationClip(CLIP.coverPeek, 0.45, [
      posTrack('Hips', [0, 0.45], [[0, 0.68, 0], [0, 0.68, 0]]),
      qTrack('Spine', [0, 0.45], [[0.14, -0.15, 0.1], [0.14, -0.15, 0.1]]),
      qTrack('UpperLeg_L', [0, 0.45], [[-0.65, 0, 0], [-0.65, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.45], [[0.92, 0, 0], [0.92, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.45], [[-0.55, 0, 0], [-0.55, 0, 0]]),
      qTrack('LowerLeg_R', [0, 0.45], [[0.82, 0, 0], [0.82, 0, 0]]),
    ]),
    [CLIP.dodgeRoll]: new THREE.AnimationClip(CLIP.dodgeRoll, 0.46, [
      posTrack('Hips', [0, 0.14, 0.28, 0.46], [[0, 0.78, 0], [0, 0.42, 0], [0, 0.50, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.14, 0.28, 0.46], [[0.55, 0, 0], [1.35, 0, 0], [0.75, 0, 0], [0.02, 0, 0]]),
      qTrack('Chest', [0, 0.14, 0.28, 0.46], [[0.4, 0, 0], [0.8, 0, 0], [0.45, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.14, 0.28, 0.46], [[-0.6, 0, 0], [-1.35, 0, 0], [-0.85, 0, 0], [0, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.14, 0.28, 0.46], [[0.9, 0, 0], [1.65, 0, 0], [1.1, 0, 0], [0.04, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.14, 0.28, 0.46], [[-0.6, 0, 0], [-1.35, 0, 0], [-0.85, 0, 0], [0, 0, 0]]),
      qTrack('LowerLeg_R', [0, 0.14, 0.28, 0.46], [[0.9, 0, 0], [1.65, 0, 0], [1.1, 0, 0], [0.04, 0, 0]]),
    ]),
    [CLIP.guard]: new THREE.AnimationClip(CLIP.guard, 0.5, [
      qTrack('Chest', [0, 0.5], [[0.10, -0.22, 0], [0.10, -0.22, 0]]),
      qTrack('UpperArm_L', [0, 0.5], [[-1.08, -0.45, 0.22], [-1.08, -0.45, 0.22]]),
      qTrack('LowerArm_L', [0, 0.5], [[-1.18, 0, -0.3], [-1.18, 0, -0.3]]),
      qTrack('UpperArm_R', [0, 0.5], [[-0.95, 0.35, -0.18], [-0.95, 0.35, -0.18]]),
      qTrack('LowerArm_R', [0, 0.5], [[-1.12, 0, 0.28], [-1.12, 0, 0.28]]),
    ]),
    [CLIP.parry]: new THREE.AnimationClip(CLIP.parry, 0.32, [
      qTrack('Chest', [0, 0.12, 0.32], [[0.08, -0.35, 0], [0.06, 0.28, 0], [0, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.12, 0.32], [[-1.1, -0.35, 0.2], [-1.35, -0.65, -0.4], [-0.2, 0, 0.1]]),
      qTrack('LowerArm_L', [0, 0.12, 0.32], [[-1.0, 0, 0], [-0.25, 0, 0], [-0.15, 0, 0]]),
      qTrack('UpperArm_R', [0, 0.12, 0.32], [[-0.85, 0.2, -0.15], [-1.2, 0.5, 0.25], [0.04, 0, -0.06]]),
    ]),
    [CLIP.reload]: new THREE.AnimationClip(CLIP.reload, 1.2, [
      qTrack('Chest', [0, 0.35, 0.85, 1.2], [[0.08, -0.12, 0], [0.14, 0.12, 0], [0.10, -0.15, 0], [0.06, -0.18, 0]]),
      qTrack('UpperArm_R', [0, 0.35, 0.85, 1.2], [[-1.2, 0.1, -0.05], [-0.95, 0.18, -0.12], [-1.25, 0.08, -0.05], [-1.42, 0.08, -0.05]]),
      qTrack('LowerArm_R', [0, 0.35, 0.85, 1.2], [[-0.35, 0, 0], [-0.65, 0, 0], [-0.30, 0, 0], [-0.22, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.35, 0.85, 1.2], [[-0.35, -0.15, 0.15], [0.18, -0.1, 0.18], [-1.05, -0.35, 0.12], [-1.12, -0.38, 0.12]]),
      qTrack('LowerArm_L', [0, 0.35, 0.85, 1.2], [[-0.75, 0, 0], [-0.95, 0, 0], [-0.62, 0, 0], [-0.55, 0, 0]]),
    ]),
    [CLIP.finisher]: new THREE.AnimationClip(CLIP.finisher, 0.56, [
      qTrack('Spine', [0, 0.16, 0.34, 0.56], [[-0.12, 0.38, 0], [0.42, -0.45, 0], [0.30, -0.25, 0], [0, 0, 0]]),
      qTrack('Chest', [0, 0.16, 0.34, 0.56], [[-0.18, 0.42, 0], [0.36, -0.58, 0], [0.22, -0.20, 0], [0, 0, 0]]),
      qTrack('UpperArm_R', [0, 0.16, 0.34, 0.56], [[-2.3, -0.28, -0.32], [-1.1, 0.38, 0.22], [-0.85, 0.18, 0.1], [0.04, 0, -0.06]]),
      qTrack('LowerArm_R', [0, 0.16, 0.34, 0.56], [[-0.7, 0, 0], [-0.08, 0, 0], [-0.24, 0, 0], [-0.14, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.16, 0.34, 0.56], [[-0.6, 0, 0.25], [-1.35, -0.25, 0.2], [-0.9, -0.1, 0.12], [0.04, 0, 0.06]]),
    ]),
    [CLIP.strafeLeft]: makeStrafeClip(CLIP.strafeLeft, 0.72, -1),
    [CLIP.strafeRight]: makeStrafeClip(CLIP.strafeRight, 0.72, 1),
    [CLIP.walkBack]: makeCycleClip(CLIP.walkBack, 0.85, -0.44, -0.32, -0.04, 0.02),
    [CLIP.telegraphWindup]: new THREE.AnimationClip(CLIP.telegraphWindup, 0.45, [
      qTrack('Chest', [0, 0.28, 0.45], [[0, 0, 0], [-0.18, 0.35, 0], [-0.12, 0.28, 0]]),
      qTrack('UpperArm_R', [0, 0.28, 0.45], [[0, 0, 0], [-2.25, -0.15, -0.25], [-2.05, -0.12, -0.22]]),
      qTrack('LowerArm_R', [0, 0.28, 0.45], [[-0.2, 0, 0], [-0.75, 0, 0], [-0.65, 0, 0]]),
    ]),

    // --- Idle variants ---
    [CLIP.idleShift]: new THREE.AnimationClip(CLIP.idleShift, 2.0, [
      posTrack('Hips', [0, 0.65, 1.35, 2.0], [[0, 0.86, 0], [0.035, 0.852, 0], [-0.03, 0.855, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.65, 1.35, 2.0], [[0.01, 0, 0], [0.02, 0.04, -0.05], [0.02, -0.03, 0.04], [0.01, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.65, 1.35, 2.0], [[0, 0, 0.02], [-0.08, 0, 0.05], [0.04, 0, 0.01], [0, 0, 0.02]]),
      qTrack('UpperLeg_R', [0, 0.65, 1.35, 2.0], [[0, 0, -0.02], [0.03, 0, -0.01], [-0.08, 0, -0.05], [0, 0, -0.02]]),
    ]),
    [CLIP.idleShades]: new THREE.AnimationClip(CLIP.idleShades, 1.15, [
      qTrack('Head', [0, 0.4, 0.78, 1.15], [[0, 0, 0], [-0.04, 0.08, 0], [-0.02, -0.04, 0], [0, 0, 0]]),
      qTrack('UpperArm_R', [0, 0.4, 0.78, 1.15], [[0.04, 0, -0.06], [-1.52, 0.25, 0.12], [-1.42, 0.22, 0.10], [0.04, 0, -0.06]]),
      qTrack('LowerArm_R', [0, 0.4, 0.78, 1.15], [[-0.14, 0, 0], [-1.15, 0, 0], [-1.05, 0, 0], [-0.14, 0, 0]]),
    ]),
    [CLIP.idleLook]: new THREE.AnimationClip(CLIP.idleLook, 2.1, [
      qTrack('Chest', [0, 0.6, 1.4, 2.1], [[0.02, 0, 0], [0.02, -0.18, 0], [0.02, 0.18, 0], [0.02, 0, 0]]),
      qTrack('Head', [0, 0.6, 1.4, 2.1], [[0, 0, 0], [-0.03, -0.45, 0], [0.02, 0.45, 0], [0, 0, 0]]),
    ]),

    // --- Pivot & 8-way crouch locomotion ---
    [CLIP.pivot180]: new THREE.AnimationClip(CLIP.pivot180, 0.44, [
      posTrack('Hips', [0, 0.18, 0.34, 0.44], [[0, 0.84, 0], [0, 0.74, 0], [0, 0.81, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.18, 0.34, 0.44], [[0.14, -0.35, -0.14], [0.18, 0.45, 0.12], [0.08, 0.18, 0], [0.02, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.18, 0.34, 0.44], [[0.38, -0.25, 0.12], [-0.52, 0.25, 0], [-0.18, 0.08, 0], [0, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.18, 0.34, 0.44], [[0.42, 0, 0], [0.78, 0, 0], [0.22, 0, 0], [0.04, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.18, 0.34, 0.44], [[-0.32, 0.2, -0.08], [0.35, -0.2, 0], [0.12, -0.05, 0], [0, 0, 0]]),
    ]),
    [CLIP.crouchWalk]: makeCycleClip(CLIP.crouchWalk, 0.92, 0.36, 0.24, 0.26, 0.024, 0.58),
    [CLIP.crouchStrafeL]: makeStrafeClip(CLIP.crouchStrafeL, 0.84, -1, true),
    [CLIP.crouchStrafeR]: makeStrafeClip(CLIP.crouchStrafeR, 0.84, 1, true),
    [CLIP.crouchBack]: makeCycleClip(CLIP.crouchBack, 0.94, -0.32, -0.20, 0.18, 0.02, 0.58),

    // --- Swim, Dive, Climb-out, Vault, Landing, Ragdoll Getups ---
    [CLIP.swimIdle]: makeSwimClip(CLIP.swimIdle, 1.4, 0.25, 0.18, 0.22, 0.78),
    [CLIP.swim]: makeSwimClip(CLIP.swim, 0.95, 0.85, 0.35, 0.55, 0.72),
    [CLIP.swimSprint]: makeSwimClip(CLIP.swimSprint, 0.62, 1.15, 0.52, 0.78, 0.68),
    [CLIP.swimDive]: new THREE.AnimationClip(CLIP.swimDive, 0.9, [
      posTrack('Hips', [0, 0.45, 0.9], [[0, 0.76, 0], [0, 0.60, 0], [0, 0.64, 0]]),
      qTrack('Spine', [0, 0.45, 0.9], [[0.45, 0, 0], [1.18, 0, 0], [0.95, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.45, 0.9], [[-2.15, 0.15, 0.1], [-2.55, 0.05, 0.05], [-2.25, 0.1, 0.08]]),
      qTrack('UpperArm_R', [0, 0.45, 0.9], [[-2.15, -0.15, -0.1], [-2.55, -0.05, -0.05], [-2.25, -0.1, -0.08]]),
      qTrack('UpperLeg_L', [0, 0.45, 0.9], [[0.22, 0, 0], [-0.28, 0, 0], [0.22, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.45, 0.9], [[-0.22, 0, 0], [0.28, 0, 0], [-0.22, 0, 0]]),
    ]),
    [CLIP.climbOut]: new THREE.AnimationClip(CLIP.climbOut, 0.72, [
      posTrack('Hips', [0, 0.28, 0.52, 0.72], [[0, 0.42, 0], [0, 0.78, 0], [0, 0.72, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.28, 0.52, 0.72], [[0.42, 0, 0], [0.55, 0, 0], [0.22, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.28, 0.52, 0.72], [[-1.65, 0, 0.18], [-0.95, 0, 0.25], [-0.35, 0, 0.12], [0.04, 0, 0.06]]),
      qTrack('UpperArm_R', [0, 0.28, 0.52, 0.72], [[-1.65, 0, -0.18], [-0.95, 0, -0.25], [-0.35, 0, -0.12], [0.04, 0, -0.06]]),
      qTrack('UpperLeg_L', [0, 0.28, 0.52, 0.72], [[-0.25, 0, 0], [-1.05, 0, 0], [-0.55, 0, 0], [0, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.28, 0.52, 0.72], [[0.45, 0, 0], [1.45, 0, 0], [0.85, 0, 0], [0.04, 0, 0]]),
    ]),
    [CLIP.vaultMantle]: new THREE.AnimationClip(CLIP.vaultMantle, 0.52, [
      posTrack('Hips', [0, 0.18, 0.34, 0.52], [[0, 0.82, 0], [0, 0.96, 0], [0, 0.84, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.18, 0.34, 0.52], [[0.42, 0, 0], [0.58, -0.18, 0.12], [0.22, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.18, 0.34, 0.52], [[-1.35, 0.1, 0.25], [-0.95, 0.2, 0.38], [-0.25, 0, 0.12], [0.04, 0, 0.06]]),
      qTrack('UpperArm_R', [0, 0.18, 0.34, 0.52], [[-0.4, 0, -0.25], [-0.85, -0.1, -0.35], [-0.25, 0, -0.12], [0.04, 0, -0.06]]),
      qTrack('UpperLeg_L', [0, 0.18, 0.34, 0.52], [[-0.85, 0, 0.12], [-1.18, 0, 0.25], [-0.4, 0, 0], [0, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.18, 0.34, 0.52], [[1.15, 0, 0], [1.45, 0, 0], [0.55, 0, 0], [0.04, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.18, 0.34, 0.52], [[-0.45, 0, -0.12], [-0.95, 0, 0.2], [-0.2, 0, 0], [0, 0, 0]]),
    ]),
    [CLIP.landAbsorb]: new THREE.AnimationClip(CLIP.landAbsorb, 0.36, [
      posTrack('Hips', [0, 0.14, 0.36], [[0, 0.80, 0], [0, 0.58, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.14, 0.36], [[0.18, 0, 0], [0.42, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.14, 0.36], [[-0.45, 0, 0], [-0.92, 0, 0], [0, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.14, 0.36], [[0.72, 0, 0], [1.38, 0, 0], [0.04, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.14, 0.36], [[-0.45, 0, 0], [-0.92, 0, 0], [0, 0, 0]]),
      qTrack('LowerLeg_R', [0, 0.14, 0.36], [[0.72, 0, 0], [1.38, 0, 0], [0.04, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.14, 0.36], [[-0.25, 0, 0.25], [-0.55, 0, 0.35], [0.04, 0, 0.06]]),
      qTrack('UpperArm_R', [0, 0.14, 0.36], [[-0.25, 0, -0.25], [-0.55, 0, -0.35], [0.04, 0, -0.06]]),
    ]),
    [CLIP.getupFaceUp]: new THREE.AnimationClip(CLIP.getupFaceUp, 0.95, [
      posTrack('Hips', [0, 0.35, 0.68, 0.95], [[0, 0.20, 0], [0, 0.42, 0], [0, 0.66, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.35, 0.68, 0.95], [[-1.35, 0, 0], [-0.45, 0.12, 0], [0.22, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.35, 0.68, 0.95], [[0.35, 0, 0.45], [0.65, 0, 0.25], [-0.25, 0, 0.12], [0.04, 0, 0.06]]),
      qTrack('UpperLeg_L', [0, 0.35, 0.68, 0.95], [[-0.25, 0, 0], [-0.95, 0, 0], [-0.55, 0, 0], [0, 0, 0]]),
      qTrack('LowerLeg_L', [0, 0.35, 0.68, 0.95], [[0.35, 0, 0], [1.45, 0, 0], [0.85, 0, 0], [0.04, 0, 0]]),
    ]),
    [CLIP.getupFaceDown]: new THREE.AnimationClip(CLIP.getupFaceDown, 0.95, [
      posTrack('Hips', [0, 0.35, 0.68, 0.95], [[0, 0.20, 0], [0, 0.44, 0], [0, 0.66, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.35, 0.68, 0.95], [[1.35, 0, 0], [0.65, 0, 0], [0.28, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.35, 0.68, 0.95], [[-0.85, 0, 0.35], [-1.1, 0, 0.2], [-0.25, 0, 0.12], [0.04, 0, 0.06]]),
      qTrack('UpperArm_R', [0, 0.35, 0.68, 0.95], [[-0.85, 0, -0.35], [-1.1, 0, -0.2], [-0.25, 0, -0.12], [0.04, 0, -0.06]]),
      qTrack('UpperLeg_R', [0, 0.35, 0.68, 0.95], [[0.15, 0, 0], [-0.88, 0, 0], [-0.45, 0, 0], [0, 0, 0]]),
      qTrack('LowerLeg_R', [0, 0.35, 0.68, 0.95], [[0.25, 0, 0], [1.35, 0, 0], [0.75, 0, 0], [0.04, 0, 0]]),
    ]),

    // --- Vehicle, Boat & Seaplane ---
    [CLIP.vehicleSteer]: new THREE.AnimationClip(CLIP.vehicleSteer, 0.8, [
      posTrack('Hips', [0, 0.8], [[0, 0.54, 0], [0, 0.54, 0]]),
      qTrack('Spine', [0, 0.8], [[-0.08, 0, 0], [-0.08, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.8], [[-1.32, 0, 0.06], [-1.32, 0, 0.06]]),
      qTrack('UpperLeg_R', [0, 0.8], [[-1.32, 0, -0.06], [-1.32, 0, -0.06]]),
      qTrack('LowerLeg_L', [0, 0.8], [[1.28, 0, 0], [1.28, 0, 0]]),
      qTrack('LowerLeg_R', [0, 0.8], [[1.28, 0, 0], [1.28, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.8], [[-1.08, -0.18, 0.14], [-1.08, -0.18, 0.14]]),
      qTrack('UpperArm_R', [0, 0.8], [[-1.08, 0.18, -0.14], [-1.08, 0.18, -0.14]]),
      qTrack('LowerArm_L', [0, 0.8], [[-0.42, 0, 0], [-0.42, 0, 0]]),
      qTrack('LowerArm_R', [0, 0.8], [[-0.42, 0, 0], [-0.42, 0, 0]]),
    ]),
    [CLIP.vehicleHorn]: new THREE.AnimationClip(CLIP.vehicleHorn, 0.32, [
      qTrack('UpperArm_R', [0, 0.14, 0.32], [[-1.08, 0.18, -0.14], [-1.28, 0.42, -0.08], [-1.08, 0.18, -0.14]]),
      qTrack('LowerArm_R', [0, 0.14, 0.32], [[-0.42, 0, 0], [-0.18, 0, 0], [-0.42, 0, 0]]),
    ]),
    [CLIP.vehicleShift]: new THREE.AnimationClip(CLIP.vehicleShift, 0.38, [
      qTrack('UpperArm_R', [0, 0.18, 0.38], [[-1.08, 0.18, -0.14], [-0.45, -0.22, -0.18], [-1.08, 0.18, -0.14]]),
      qTrack('LowerArm_R', [0, 0.18, 0.38], [[-0.42, 0, 0], [-0.65, 0, 0], [-0.42, 0, 0]]),
    ]),
    [CLIP.vehicleBailout]: new THREE.AnimationClip(CLIP.vehicleBailout, 0.65, [
      posTrack('Hips', [0, 0.22, 0.45, 0.65], [[0, 0.56, 0], [0, 0.72, 0], [0, 0.36, 0], [0, 0.52, 0]]),
      qTrack('Spine', [0, 0.22, 0.45, 0.65], [[0.25, 0, 0.2], [0.85, 0.45, 0.4], [1.25, 0.9, 0.25], [0.55, 0.15, 0]]),
      qTrack('UpperArm_L', [0, 0.22, 0.45, 0.65], [[-0.4, 0, 0.45], [-1.1, 0, 0.5], [-0.8, 0, 0.3], [-0.3, 0, 0.2]]),
      qTrack('UpperArm_R', [0, 0.22, 0.45, 0.65], [[-0.4, 0, -0.45], [-1.1, 0, -0.5], [-0.8, 0, -0.3], [-0.3, 0, -0.2]]),
    ]),
    [CLIP.motoMount]: new THREE.AnimationClip(CLIP.motoMount, 0.55, [
      posTrack('Hips', [0, 0.28, 0.55], [[0, 0.86, 0], [0, 0.92, 0], [0, 0.66, 0]]),
      qTrack('Spine', [0, 0.28, 0.55], [[0.1, 0, 0], [0.22, 0, 0], [0.28, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.28, 0.55], [[0, 0, 0], [-0.95, 0, -0.85], [-0.92, 0, -0.32]]),
      qTrack('UpperLeg_L', [0, 0.28, 0.55], [[0, 0, 0], [-0.25, 0, 0.12], [-0.92, 0, 0.32]]),
    ]),
    [CLIP.boatHelm]: new THREE.AnimationClip(CLIP.boatHelm, 0.9, [
      posTrack('Hips', [0, 0.45, 0.9], [[0, 0.82, 0], [0, 0.80, 0], [0, 0.82, 0]]),
      qTrack('Spine', [0, 0.45, 0.9], [[0.12, 0, 0], [0.16, 0, 0.04], [0.12, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.45, 0.9], [[-0.22, 0, 0.14], [-0.26, 0, 0.14], [-0.22, 0, 0.14]]),
      qTrack('UpperLeg_R', [0, 0.45, 0.9], [[-0.22, 0, -0.14], [-0.18, 0, -0.14], [-0.22, 0, -0.14]]),
      qTrack('UpperArm_L', [0, 0.45, 0.9], [[-1.02, -0.2, 0.12], [-1.05, -0.2, 0.12], [-1.02, -0.2, 0.12]]),
      qTrack('UpperArm_R', [0, 0.45, 0.9], [[-0.78, 0.22, -0.16], [-0.82, 0.22, -0.16], [-0.78, 0.22, -0.16]]),
    ]),
    [CLIP.planeEnter]: new THREE.AnimationClip(CLIP.planeEnter, 0.65, [
      posTrack('Hips', [0, 0.24, 0.48, 0.65], [[0, 0.86, 0], [0, 0.98, 0], [0, 0.62, 0], [0, 0.54, 0]]),
      qTrack('Spine', [0, 0.24, 0.48, 0.65], [[0.2, 0, 0], [0.35, -0.18, 0], [0.14, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.24, 0.48, 0.65], [[0, 0, 0], [-0.92, 0, 0.12], [-1.18, 0, 0], [-1.28, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.24, 0.48, 0.65], [[0, 0, 0], [-0.45, 0, 0], [-1.12, 0, 0], [-1.28, 0, 0]]),
    ]),
    [CLIP.planeYoke]: new THREE.AnimationClip(CLIP.planeYoke, 0.8, [
      posTrack('Hips', [0, 0.8], [[0, 0.54, 0], [0, 0.54, 0]]),
      qTrack('Spine', [0, 0.8], [[0.04, 0, 0], [0.04, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.8], [[-1.24, 0, 0.08], [-1.24, 0, 0.08]]),
      qTrack('UpperLeg_R', [0, 0.8], [[-1.24, 0, -0.08], [-1.24, 0, -0.08]]),
      qTrack('UpperArm_L', [0, 0.8], [[-1.12, -0.22, 0.12], [-1.12, -0.22, 0.12]]),
      qTrack('UpperArm_R', [0, 0.8], [[-1.12, 0.22, -0.12], [-1.12, 0.22, -0.12]]),
    ]),

    // --- Combat overlays & lifestyle actions ---
    [CLIP.weaponDraw]: new THREE.AnimationClip(CLIP.weaponDraw, 0.30, [
      qTrack('Chest', [0, 0.14, 0.30], [[0, -0.14, 0], [0.04, 0.08, 0], [0.06, -0.18, 0]]),
      qTrack('UpperArm_R', [0, 0.14, 0.30], [[0.25, 0.25, -0.22], [-0.85, 0.12, -0.1], [-1.42, 0.08, -0.05]]),
      qTrack('LowerArm_R', [0, 0.14, 0.30], [[-0.95, 0, 0], [-0.55, 0, 0], [-0.22, 0, 0]]),
    ]),
    [CLIP.weaponHolster]: new THREE.AnimationClip(CLIP.weaponHolster, 0.28, [
      qTrack('UpperArm_R', [0, 0.14, 0.28], [[-1.42, 0.08, -0.05], [-0.65, 0.22, -0.16], [0.04, 0, -0.06]]),
      qTrack('LowerArm_R', [0, 0.14, 0.28], [[-0.22, 0, 0], [-0.85, 0, 0], [-0.14, 0, 0]]),
    ]),
    [CLIP.reloadPistol]: new THREE.AnimationClip(CLIP.reloadPistol, 1.0, [
      qTrack('Chest', [0, 0.3, 0.7, 1.0], [[0.06, -0.15, 0], [0.12, 0.08, 0], [0.08, -0.12, 0], [0.06, -0.18, 0]]),
      qTrack('UpperArm_R', [0, 0.3, 0.7, 1.0], [[-1.25, 0.12, -0.05], [-1.05, 0.15, -0.08], [-1.32, 0.10, -0.05], [-1.42, 0.08, -0.05]]),
      qTrack('UpperArm_L', [0, 0.3, 0.7, 1.0], [[-0.45, -0.2, 0.18], [0.12, -0.1, 0.15], [-1.08, -0.32, 0.12], [-1.12, -0.38, 0.12]]),
      qTrack('LowerArm_L', [0, 0.3, 0.7, 1.0], [[-0.85, 0, 0], [-0.95, 0, 0], [-0.62, 0, 0], [-0.55, 0, 0]]),
    ]),
    [CLIP.reloadShotgun]: new THREE.AnimationClip(CLIP.reloadShotgun, 1.35, [
      qTrack('Chest', [0, 0.35, 0.78, 1.05, 1.35], [[0.10, -0.15, 0], [0.16, 0.10, 0], [0.12, -0.10, 0], [0.08, -0.16, 0], [0.06, -0.18, 0]]),
      qTrack('UpperArm_R', [0, 0.35, 0.78, 1.05, 1.35], [[-1.18, 0.1, -0.06], [-0.98, 0.14, -0.08], [-1.25, 0.08, -0.05], [-1.35, 0.08, -0.05], [-1.42, 0.08, -0.05]]),
      qTrack('UpperArm_L', [0, 0.35, 0.78, 1.05, 1.35], [[-0.65, -0.2, 0.14], [-0.28, -0.28, 0.16], [-1.15, -0.32, 0.12], [-0.88, -0.32, 0.12], [-1.12, -0.38, 0.12]]),
      qTrack('LowerArm_L', [0, 0.35, 0.78, 1.05, 1.35], [[-0.65, 0, 0], [-0.92, 0, 0], [-0.42, 0, 0], [-0.72, 0, 0], [-0.55, 0, 0]]),
    ]),
    [CLIP.reloadCarbine]: new THREE.AnimationClip(CLIP.reloadCarbine, 1.25, [
      qTrack('Chest', [0, 0.38, 0.85, 1.25], [[0.08, -0.16, 0], [0.16, 0.12, 0], [0.10, -0.18, 0], [0.06, -0.18, 0]]),
      qTrack('UpperArm_R', [0, 0.38, 0.85, 1.25], [[-1.22, 0.12, -0.06], [-1.02, 0.18, -0.10], [-1.28, 0.10, -0.06], [-1.42, 0.08, -0.05]]),
      qTrack('UpperArm_L', [0, 0.38, 0.85, 1.25], [[-0.52, -0.22, 0.12], [0.22, -0.12, 0.16], [-1.12, -0.38, 0.12], [-1.12, -0.38, 0.12]]),
      qTrack('LowerArm_L', [0, 0.38, 0.85, 1.25], [[-0.82, 0, 0], [-0.98, 0, 0], [-0.58, 0, 0], [-0.55, 0, 0]]),
    ]),
    [CLIP.reloadRpg]: new THREE.AnimationClip(CLIP.reloadRpg, 1.65, [
      qTrack('Chest', [0, 0.45, 1.15, 1.65], [[0.08, 0.18, 0], [0.14, 0.32, 0], [0.06, -0.10, 0], [0.04, -0.16, 0]]),
      qTrack('UpperArm_R', [0, 0.45, 1.15, 1.65], [[-1.85, 0.12, -0.28], [-1.65, 0.15, -0.32], [-1.52, 0.08, -0.20], [-1.45, 0.08, -0.18]]),
      qTrack('UpperArm_L', [0, 0.45, 1.15, 1.65], [[-0.55, -0.2, 0.28], [-1.95, -0.22, 0.22], [-1.22, -0.28, 0.14], [-1.10, -0.34, 0.12]]),
    ]),
    [CLIP.coverPeekLeft]: new THREE.AnimationClip(CLIP.coverPeekLeft, 0.45, [
      posTrack('Hips', [0, 0.45], [[0, 0.68, 0], [0, 0.68, 0]]),
      qTrack('Spine', [0, 0.45], [[0.14, 0.22, -0.18], [0.14, 0.22, -0.18]]),
      qTrack('UpperLeg_L', [0, 0.45], [[-0.65, 0, 0.08], [-0.65, 0, 0.08]]),
      qTrack('LowerLeg_L', [0, 0.45], [[0.92, 0, 0], [0.92, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.45], [[-0.55, 0, -0.05], [-0.55, 0, -0.05]]),
      qTrack('LowerLeg_R', [0, 0.45], [[0.82, 0, 0], [0.82, 0, 0]]),
    ]),
    [CLIP.coverPeekRight]: new THREE.AnimationClip(CLIP.coverPeekRight, 0.45, [
      posTrack('Hips', [0, 0.45], [[0, 0.68, 0], [0, 0.68, 0]]),
      qTrack('Spine', [0, 0.45], [[0.14, -0.22, 0.18], [0.14, -0.22, 0.18]]),
      qTrack('UpperLeg_L', [0, 0.45], [[-0.65, 0, 0.05], [-0.65, 0, 0.05]]),
      qTrack('LowerLeg_L', [0, 0.45], [[0.92, 0, 0], [0.92, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.45], [[-0.55, 0, -0.08], [-0.55, 0, -0.08]]),
      qTrack('LowerLeg_R', [0, 0.45], [[0.82, 0, 0], [0.82, 0, 0]]),
    ]),
    [CLIP.wave]: new THREE.AnimationClip(CLIP.wave, 0.9, [
      qTrack('UpperArm_R', [0, 0.25, 0.5, 0.72, 0.9], [[0.04, 0, -0.06], [-2.25, 0, -0.45], [-2.25, 0, -0.78], [-2.25, 0, -0.42], [0.04, 0, -0.06]]),
      qTrack('LowerArm_R', [0, 0.25, 0.5, 0.72, 0.9], [[-0.14, 0, 0], [-0.45, 0, 0.35], [-0.45, 0, -0.35], [-0.45, 0, 0.35], [-0.14, 0, 0]]),
    ]),
    [CLIP.phoneCheck]: new THREE.AnimationClip(CLIP.phoneCheck, 1.3, [
      qTrack('Head', [0, 0.35, 0.95, 1.3], [[0, 0, 0], [0.18, -0.14, 0], [0.18, -0.14, 0], [0, 0, 0]]),
      qTrack('UpperArm_R', [0, 0.35, 0.95, 1.3], [[0.04, 0, -0.06], [-1.35, 0.35, 0.14], [-1.35, 0.35, 0.14], [0.04, 0, -0.06]]),
      qTrack('LowerArm_R', [0, 0.35, 0.95, 1.3], [[-0.14, 0, 0], [-1.25, 0, 0], [-1.25, 0, 0], [-0.14, 0, 0]]),
    ]),
    [CLIP.drinkColada]: new THREE.AnimationClip(CLIP.drinkColada, 1.1, [
      qTrack('Head', [0, 0.35, 0.75, 1.1], [[0, 0, 0], [-0.22, 0, 0], [-0.25, 0, 0], [0, 0, 0]]),
      qTrack('UpperArm_R', [0, 0.35, 0.75, 1.1], [[0.04, 0, -0.06], [-1.62, 0.25, 0.12], [-1.68, 0.25, 0.12], [0.04, 0, -0.06]]),
      qTrack('LowerArm_R', [0, 0.35, 0.75, 1.1], [[-0.14, 0, 0], [-1.35, 0, 0], [-1.42, 0, 0], [-0.14, 0, 0]]),
    ]),
    [CLIP.armorStrap]: new THREE.AnimationClip(CLIP.armorStrap, 1.0, [
      qTrack('Chest', [0, 0.35, 0.7, 1.0], [[0.02, 0, 0], [0.18, 0, 0], [0.14, 0, 0], [0.02, 0, 0]]),
      qTrack('UpperArm_L', [0, 0.35, 0.7, 1.0], [[0.04, 0, 0.06], [-0.95, -0.45, 0.18], [-0.82, -0.52, 0.12], [0.04, 0, 0.06]]),
      qTrack('UpperArm_R', [0, 0.35, 0.7, 1.0], [[0.04, 0, -0.06], [-0.95, 0.45, -0.18], [-0.82, 0.52, -0.12], [0.04, 0, -0.06]]),
      qTrack('LowerArm_L', [0, 0.35, 0.7, 1.0], [[-0.14, 0, 0], [-1.1, 0, 0], [-1.25, 0, 0], [-0.14, 0, 0]]),
      qTrack('LowerArm_R', [0, 0.35, 0.7, 1.0], [[-0.14, 0, 0], [-1.1, 0, 0], [-1.25, 0, 0], [-0.14, 0, 0]]),
    ]),
  };
}

/**
 * Audits a clip map for finite durations, finite keyframe values, and normalized quaternions.
 */
export function validateClipRegistry(clips = buildProceduralAnimationClips()) {
  const issues = [];
  for (const [name, clip] of Object.entries(clips)) {
    if (!clip || !Number.isFinite(clip.duration) || clip.duration <= 0) {
      issues.push(`${name}: invalid duration`);
      continue;
    }
    if (!Array.isArray(clip.tracks) || clip.tracks.length === 0) {
      issues.push(`${name}: empty tracks`);
      continue;
    }
    for (const track of clip.tracks) {
      for (let i = 0; i < track.values.length; i++) {
        if (!Number.isFinite(track.values[i])) {
          issues.push(`${name}.${track.name}[${i}]: non-finite value`);
        }
      }
      if (track.name.endsWith('.quaternion')) {
        for (let i = 0; i < track.values.length; i += 4) {
          const x = track.values[i];
          const y = track.values[i + 1];
          const z = track.values[i + 2];
          const w = track.values[i + 3];
          const mag = Math.hypot(x, y, z, w);
          if (!Number.isFinite(mag) || Math.abs(mag - 1) > 1e-3) {
            issues.push(`${name}.${track.name}[${i / 4}]: unnormalized quat (${mag})`);
          }
        }
      }
    }
  }
  return issues;
}

export function createTemporaryClipSources() {
  return buildProceduralAnimationClips();
}

/**
 * Pure controller-driven locomotion selector. Animation never overrides physics.
 */
export function locomotionClipForState(
  speed,
  sprint,
  grounded,
  crouch,
  jump,
  {
    prone = false,
    stumble = false,
    turnRate = 0,
    enterExit = null,
    cover = false,
    peeking = false,
    peekSide = 0,
    dodge = false,
    aim = false,
    strafeX = 0,
    strafeZ = 0,
    swimming = false,
    swimSprint = false,
    diving = false,
    inBoat = false,
    inAircraft = false,
    inVehicle = false,
  } = {},
) {
  if (enterExit === 'enter') return inAircraft ? CLIP.planeEnter : CLIP.enterVehicle;
  if (enterExit === 'exit') return CLIP.exitVehicle;
  if (inAircraft) return CLIP.planeYoke;
  if (inBoat) return CLIP.boatHelm;
  if (inVehicle) return CLIP.vehicleSteer;
  if (dodge) return CLIP.dodgeRoll;
  if (stumble) return CLIP.stumble;
  if (swimming) {
    if (diving) return CLIP.swimDive;
    if (speed > 0.35) return swimSprint ? CLIP.swimSprint : CLIP.swim;
    return CLIP.swimIdle;
  }
  if (!grounded || jump) return CLIP.jump;
  if (prone) return CLIP.prone;
  if (cover) {
    if (!peeking) return CLIP.coverIdle;
    if (peekSide < 0) return CLIP.coverPeekLeft;
    if (peekSide > 0) return CLIP.coverPeekRight;
    return CLIP.coverPeek;
  }
  if (crouch) {
    if (speed > 0.35) {
      if (strafeZ < -0.35 && Math.abs(strafeZ) >= Math.abs(strafeX)) return CLIP.crouchBack;
      if (strafeX < -0.35 && Math.abs(strafeX) > Math.abs(strafeZ)) return CLIP.crouchStrafeL;
      if (strafeX > 0.35 && Math.abs(strafeX) > Math.abs(strafeZ)) return CLIP.crouchStrafeR;
      return CLIP.crouchWalk;
    }
    return CLIP.crouch;
  }
  if (speed > 0.35) {
    if (aim && !sprint) {
      if (strafeZ < -0.35 && Math.abs(strafeZ) >= Math.abs(strafeX)) return CLIP.walkBack;
      if (strafeX < -0.35 && Math.abs(strafeX) > Math.abs(strafeZ)) return CLIP.strafeLeft;
      if (strafeX > 0.35 && Math.abs(strafeX) > Math.abs(strafeZ)) return CLIP.strafeRight;
    }
    if (sprint) return CLIP.sprint;
    if (speed > 4.2) return CLIP.jog;
    return CLIP.walk;
  }
  if (Math.abs(turnRate) > 1.8) return CLIP.turn;
  return CLIP.idle;
}

export { CLIP as clipNames };
