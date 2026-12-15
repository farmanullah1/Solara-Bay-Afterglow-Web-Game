import * as THREE from 'three';

// Clip identity names — stable IDs used by the animator, GLTF brief, and save/state paths.
export const CLIP = {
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

// Locomotion speed bands (m/s) and base cycle metadata
export const LOCOMOTION = {
  [CLIP.idle]:   { min: 0,    max: 0.35, cycleRate: 0,  swingAmp: 0,    transition: 0.22 },
  [CLIP.walk]:   { min: 0.35, max: 4.2,  cycleRate: 9,  swingAmp: 0.55, transition: 0.26 },
  [CLIP.jog]:    { min: 4.2,  max: 7.5,  cycleRate: 12, swingAmp: 0.85, transition: 0.28 },
  [CLIP.sprint]: { min: 7.5,  max: 100,  cycleRate: 16, swingAmp: 1.10, transition: 0.30 },
  [CLIP.jump]:   { min: 0,    max: 100,  cycleRate: 0,  swingAmp: 0,    transition: 0.16 },
  [CLIP.crouch]: { min: 0,    max: 10,   cycleRate: 6,  swingAmp: 0.35, transition: 0.24 },
  [CLIP.prone]:  { min: 0,    max: 5,    cycleRate: 4,  swingAmp: 0.22, transition: 0.32 },
  [CLIP.turn]:   { min: 0,    max: 6,    cycleRate: 8,  swingAmp: 0.25, transition: 0.18 },
  [CLIP.start]:  { min: 0,    max: 6,    cycleRate: 10, swingAmp: 0.5,  transition: 0.16 },
  [CLIP.stop]:   { min: 0,    max: 6,    cycleRate: 6,  swingAmp: 0.2,  transition: 0.18 },
  [CLIP.stumble]:{ min: 0,    max: 12,   cycleRate: 10, swingAmp: 0.6,  transition: 0.14 },
  [CLIP.enterVehicle]: { min: 0, max: 10, cycleRate: 0, swingAmp: 0,   transition: 0.20 },
  [CLIP.exitVehicle]:  { min: 0, max: 10, cycleRate: 0, swingAmp: 0,   transition: 0.20 },
  [CLIP.coverIdle]:    { min: 0, max: 10, cycleRate: 4, swingAmp: 0.18,transition: 0.18 },
  [CLIP.coverPeek]:    { min: 0, max: 10, cycleRate: 4, swingAmp: 0.16,transition: 0.14 },
  [CLIP.dodgeRoll]:    { min: 0, max: 18, cycleRate: 0, swingAmp: 0,   transition: 0.10 },
  [CLIP.strafeLeft]:   { min: 0, max: 8,  cycleRate: 8.5, swingAmp: 0.42, transition: 0.20 },
  [CLIP.strafeRight]:  { min: 0, max: 8,  cycleRate: 8.5, swingAmp: 0.42, transition: 0.20 },
  [CLIP.walkBack]:     { min: 0, max: 8,  cycleRate: 8.5, swingAmp: 0.48, transition: 0.22 },
};

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

function qTrack(boneName, times, eulerXYZList) {
  const values = [];
  for (let i = 0; i < eulerXYZList.length; i++) {
    const [rx, ry, rz] = eulerXYZList[i];
    _e.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    values.push(_q.x, _q.y, _q.z, _q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

function posTrack(boneName, times, xyzList) {
  const values = [];
  for (let i = 0; i < xyzList.length; i++) {
    values.push(xyzList[i][0], xyzList[i][1], xyzList[i][2]);
  }
  return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
}

function makeCycleClip(name, duration, ampLeg, ampArm, leanX = 0.04, hipDrop = 0.03) {
  const t = [0, duration * 0.25, duration * 0.5, duration * 0.75, duration];
  return new THREE.AnimationClip(name, duration, [
    posTrack('Hips', t, [
      [0, 0.86, 0],
      [0, 0.86 - hipDrop, 0],
      [0, 0.86, 0],
      [0, 0.86 - hipDrop, 0],
      [0, 0.86, 0],
    ]),
    qTrack('Spine', t, [[leanX, 0, 0], [leanX, 0.05, 0], [leanX, 0, 0], [leanX, -0.05, 0], [leanX, 0, 0]]),
    qTrack('Chest', t, [[leanX * 0.5, -0.04, 0], [leanX * 0.5, 0.06, 0], [leanX * 0.5, -0.04, 0], [leanX * 0.5, -0.06, 0], [leanX * 0.5, -0.04, 0]]),
    qTrack('UpperLeg_L', t, [[0, 0, 0], [ampLeg, 0, 0], [0, 0, 0], [-ampLeg, 0, 0], [0, 0, 0]]),
    qTrack('UpperLeg_R', t, [[0, 0, 0], [-ampLeg, 0, 0], [0, 0, 0], [ampLeg, 0, 0], [0, 0, 0]]),
    qTrack('LowerLeg_L', t, [[0.06, 0, 0], [0.42 * ampLeg, 0, 0], [0.06, 0, 0], [0.12, 0, 0], [0.06, 0, 0]]),
    qTrack('LowerLeg_R', t, [[0.06, 0, 0], [0.12, 0, 0], [0.06, 0, 0], [0.42 * ampLeg, 0, 0], [0.06, 0, 0]]),
    qTrack('UpperArm_L', t, [[0, 0, 0], [-ampArm, 0, 0], [0, 0, 0], [ampArm, 0, 0], [0, 0, 0]]),
    qTrack('UpperArm_R', t, [[0, 0, 0], [ampArm, 0, 0], [0, 0, 0], [-ampArm, 0, 0], [0, 0, 0]]),
    qTrack('LowerArm_L', t, [[-0.25, 0, 0], [-0.45, 0, 0], [-0.25, 0, 0], [-0.15, 0, 0], [-0.25, 0, 0]]),
    qTrack('LowerArm_R', t, [[-0.25, 0, 0], [-0.15, 0, 0], [-0.25, 0, 0], [-0.45, 0, 0], [-0.25, 0, 0]]),
  ]);
}

function makeStrafeClip(name, duration, dirSign) {
  const t = [0, duration * 0.25, duration * 0.5, duration * 0.75, duration];
  const roll = 0.24 * dirSign;
  return new THREE.AnimationClip(name, duration, [
    posTrack('Hips', t, [[0, 0.84, 0], [0, 0.80, 0], [0, 0.84, 0], [0, 0.80, 0], [0, 0.84, 0]]),
    qTrack('Spine', t, [[0.06, 0, 0], [0.06, 0, 0.05 * dirSign], [0.06, 0, 0], [0.06, 0, -0.05 * dirSign], [0.06, 0, 0]]),
    qTrack('UpperLeg_L', t, [[-0.14, 0, 0.06], [-0.16, 0, roll], [-0.14, 0, 0.06], [-0.12, 0, -roll * 0.55], [-0.14, 0, 0.06]]),
    qTrack('UpperLeg_R', t, [[-0.14, 0, -0.06], [-0.12, 0, -roll * 0.55], [-0.14, 0, -0.06], [-0.16, 0, roll], [-0.14, 0, -0.06]]),
    qTrack('LowerLeg_L', t, [[0.22, 0, 0], [0.36, 0, 0], [0.22, 0, 0], [0.28, 0, 0], [0.22, 0, 0]]),
    qTrack('LowerLeg_R', t, [[0.22, 0, 0], [0.28, 0, 0], [0.22, 0, 0], [0.36, 0, 0], [0.22, 0, 0]]),
  ]);
}

/**
 * Generates real THREE.AnimationClip definitions for all procedural character states
 * targeting our articulated rig skeleton hierarchy.
 */
export function buildProceduralAnimationClips() {
  const tIdle = [0, 1.1, 2.2];
  const tPose = [0, 0.5];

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
    [CLIP.walk]: makeCycleClip(CLIP.walk, 0.85, 0.52, 0.42, 0.04, 0.02),
    [CLIP.jog]: makeCycleClip(CLIP.jog, 0.62, 0.82, 0.72, 0.11, 0.045),
    [CLIP.sprint]: makeCycleClip(CLIP.sprint, 0.46, 1.05, 0.96, 0.22, 0.065),
    [CLIP.jump]: new THREE.AnimationClip(CLIP.jump, 0.5, [
      posTrack('Hips', tPose, [[0, 0.92, 0], [0, 0.90, 0]]),
      qTrack('Spine', tPose, [[0.08, 0, 0], [0.10, 0, 0]]),
      qTrack('UpperLeg_L', tPose, [[-0.55, 0, 0], [-0.45, 0, 0]]),
      qTrack('LowerLeg_L', tPose, [[0.85, 0, 0], [0.75, 0, 0]]),
      qTrack('UpperLeg_R', tPose, [[-0.18, 0, 0], [-0.24, 0, 0]]),
      qTrack('LowerLeg_R', tPose, [[0.38, 0, 0], [0.42, 0, 0]]),
      qTrack('UpperArm_L', tPose, [[-0.65, 0, 0.25], [-0.55, 0, 0.25]]),
      qTrack('UpperArm_R', tPose, [[-0.65, 0, -0.25], [-0.55, 0, -0.25]]),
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
    [CLIP.enterVehicle]: new THREE.AnimationClip(CLIP.enterVehicle, 0.45, [
      posTrack('Hips', [0, 0.25, 0.45], [[0, 0.86, 0], [0, 0.65, 0], [0, 0.55, 0]]),
      qTrack('Spine', [0, 0.25, 0.45], [[0.1, 0, 0], [0.22, -0.25, 0], [0.05, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.25, 0.45], [[0, 0, 0], [-0.95, 0, 0], [-1.25, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.25, 0.45], [[0, 0, 0], [-0.75, 0, 0], [-1.25, 0, 0]]),
    ]),
    [CLIP.exitVehicle]: new THREE.AnimationClip(CLIP.exitVehicle, 0.45, [
      posTrack('Hips', [0, 0.25, 0.45], [[0, 0.55, 0], [0, 0.72, 0], [0, 0.86, 0]]),
      qTrack('Spine', [0, 0.25, 0.45], [[0.08, 0, 0], [0.16, 0.2, 0], [0.02, 0, 0]]),
      qTrack('UpperLeg_L', [0, 0.25, 0.45], [[-1.2, 0, 0], [-0.55, 0, 0], [0, 0, 0]]),
      qTrack('UpperLeg_R', [0, 0.25, 0.45], [[-1.2, 0, 0], [-0.45, 0, 0], [0, 0, 0]]),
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
    // Upper-body hit reaction flinch
    [CLIP.hitReaction]: new THREE.AnimationClip(CLIP.hitReaction, 0.35, [
      qTrack('Spine', [0, 0.12, 0.35], [[0, 0, 0], [-0.28, 0.16, -0.08], [0, 0, 0]]),
      qTrack('Chest', [0, 0.12, 0.35], [[0, 0, 0], [-0.22, 0.12, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.12, 0.35], [[0, 0, 0], [-0.24, -0.15, 0], [0, 0, 0]]),
    ]),
    // Upper-body 3-hit melee combo overlays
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
    // Upper-body combat guard & parry overlays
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
    // Upper-body enemy/police pre-attack telegraph raise
    [CLIP.telegraphWindup]: new THREE.AnimationClip(CLIP.telegraphWindup, 0.45, [
      qTrack('Chest', [0, 0.28, 0.45], [[0, 0, 0], [-0.18, 0.35, 0], [-0.12, 0.28, 0]]),
      qTrack('UpperArm_R', [0, 0.28, 0.45], [[0, 0, 0], [-2.25, -0.15, -0.25], [-2.05, -0.12, -0.22]]),
      qTrack('LowerArm_R', [0, 0.28, 0.45], [[-0.2, 0, 0], [-0.75, 0, 0], [-0.65, 0, 0]]),
    ]),
  };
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
  { prone = false, stumble = false, turnRate = 0, enterExit = null, cover = false, peeking = false, dodge = false, aim = false, strafeX = 0, strafeZ = 0 } = {},
) {
  if (enterExit === 'enter') return CLIP.enterVehicle;
  if (enterExit === 'exit') return CLIP.exitVehicle;
  if (dodge) return CLIP.dodgeRoll;
  if (stumble) return CLIP.stumble;
  if (!grounded || jump) return CLIP.jump;
  if (prone) return CLIP.prone;
  if (cover) return peeking ? CLIP.coverPeek : CLIP.coverIdle;
  if (crouch) return CLIP.crouch;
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
