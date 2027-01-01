import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { disposeObject3DResources } from '../world/WorldStreamer.js';
import { getWeaponSkinDef, sanitizeWeaponMod } from '../data/economy/customization-catalog.js';

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

let _contactShadowGeo = null;
let _contactShadowMat = null;

export function createContactShadowDisc(radiusX = 0.52, radiusZ = radiusX) {
  if (!_contactShadowGeo) {
    _contactShadowGeo = new THREE.CircleGeometry(1, 20);
    _contactShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!_contactShadowMat) {
    const size = 64;
    const data = new Uint8Array(size * size * 4);
    const half = (size - 1) * 0.5;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - half) / half;
        const dy = (y - half) / half;
        const r = Math.min(1, Math.hypot(dx, dy));
        const soft = Math.max(0, 1 - r);
        const alpha = (soft * soft * (0.48 + 0.14 * soft)) * 0.94;
        const idx = (y * size + x) * 4;
        data[idx] = 5;
        data[idx + 1] = 8;
        data[idx + 2] = 16;
        data[idx + 3] = Math.round(Math.min(1, alpha) * 255);
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.needsUpdate = true;
    _contactShadowMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
  }
  const disc = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
  disc.name = 'contact_shadow';
  disc.position.y = 0.02;
  disc.scale.set(radiusX, 1, radiusZ);
  disc.renderOrder = 1;
  disc.userData.sharedResource = true;
  return disc;
}

const REQUIRED_CLIPS = [
  'idle',
  'walk',
  'jog',
  'sprint',
  'jump',
  'crouch',
  'prone',
  'turn',
  'start',
  'stop',
  'stumble',
  'enter_vehicle',
  'exit_vehicle',
  'aim',
  'hit_reaction',
];

const OUTFIT_LIST = [
  {
    id: 'outfit.default',
    alias: 'default',
    name: 'MAKO VICE LINEN',
    description: 'Marco "Mako" Vargas in an open 1985 pastel coral linen shirt over ivory tee and navy chinos.',
    unlockedByDefault: true,
    cost: 0,
    skin: 0xd5a47f,
    top: 0xc27d55,
    topDark: 0x9a5d3c,
    undershirt: 0xf0e8dc,
    pants: 0x202a36,
    shoes: 0x15191e,
    outer: null,
    accent: 0xffc68f,
    hair: 0x2a2020,
    shades: false,
    silhouette: 'linen',
  },
  {
    id: 'outfit.jacket',
    alias: 'jacket',
    name: 'PALM SUNSET BOMBER',
    description: '1985 petrol slate bomber jacket with ribbed collar and tinted gold-frame aviators.',
    unlockedByDefault: true,
    cost: 0,
    skin: 0xd2a178,
    top: 0x3b495c,
    topDark: 0x232d3b,
    undershirt: 0xe69f7b,
    pants: 0x1e2632,
    shoes: 0x181c22,
    outer: 0x2f3b4d,
    accent: 0xffb48a,
    hair: 0x322521,
    shades: true,
    silhouette: 'bomber',
  },
  {
    id: 'outfit.velvet',
    alias: 'velvet',
    name: 'CLUB MIRAGE BLAZER',
    description: 'Club Mirage violet blazer over pastel silk with white loafers and shades.',
    unlockedByDefault: false,
    cost: 600,
    skin: 0xd5a47f,
    top: 0x674b8c,
    topDark: 0x473164,
    undershirt: 0xffcbb0,
    pants: 0x26293d,
    shoes: 0xe8e2d8,
    outer: 0x5c3f80,
    accent: 0xff7fa8,
    hair: 0x221918,
    shades: true,
    silhouette: 'blazer',
  },
  {
    id: 'outfit.harbor',
    alias: 'harbor',
    name: 'BAYOU WINDBREAKER',
    description: '1985 teal-and-amber waterfront shell with storm collar and deck boots.',
    unlockedByDefault: false,
    cost: 450,
    skin: 0xcf9b76,
    top: 0x2b6a78,
    topDark: 0x1d4b57,
    undershirt: 0xf4cfa4,
    pants: 0x364454,
    shoes: 0x23272c,
    outer: 0x245d6a,
    accent: 0x5eead4,
    hair: 0x2b211f,
    shades: false,
    silhouette: 'windbreaker',
  },
];

const OUTFIT_MATERIAL_PROFILES = Object.freeze({
  linen: { topRough: 0.86, outerRough: 0.86, pantsRough: 0.88, shoesRough: 0.48, topMetal: 0.01, outerMetal: 0.01 },
  bomber: { topRough: 0.56, outerRough: 0.38, pantsRough: 0.82, shoesRough: 0.40, topMetal: 0.06, outerMetal: 0.14 },
  blazer: { topRough: 0.64, outerRough: 0.58, pantsRough: 0.78, shoesRough: 0.28, topMetal: 0.04, outerMetal: 0.06 },
  windbreaker: { topRough: 0.40, outerRough: 0.32, pantsRough: 0.80, shoesRough: 0.52, topMetal: 0.08, outerMetal: 0.12 },
});

const LONG_GUN_IDS = new Set([
  'weapon.compact-smg',
  'weapon.marksman-rifle',
  'weapon.shotgun',
  'weapon.assault-rifle',
  'weapon.launcher',
]);

const _wetColorScratch = new THREE.Color();

const OUTFITS = {};
for (const entry of OUTFIT_LIST) {
  OUTFITS[entry.id] = entry;
  OUTFITS[entry.alias] = entry;
}

const FACE_VARIANTS = {
  'face.default': {
    id: 'face.default',
    name: 'DEFAULT',
    skin: 0xd5a47f,
    skinSecondary: 0xc08a65,
    eyebrows: 0x2a2020,
    eyes: 0x3a2c26,
    hair: 0x2a2020,
    hairLight: 0x3a2c28,
    jaw: 1.0,
  },
  'face.tan': {
    id: 'face.tan',
    name: 'TAN',
    skin: 0xd2a178,
    skinSecondary: 0xb97a4e,
    eyebrows: 0x241c18,
    eyes: 0x2c201c,
    hair: 0x1d1614,
    hairLight: 0x2c211d,
    jaw: 1.05,
  },
};
FACE_VARIANTS.default = FACE_VARIANTS['face.default'];
FACE_VARIANTS.tan = FACE_VARIANTS['face.tan'];

export const characterOutfits = OUTFITS;
export const characterOutfitCatalog = OUTFIT_LIST;
export const characterFaceVariants = FACE_VARIANTS;
export const REQUIRED_CHARACTER_CLIPS = REQUIRED_CLIPS;

function makePivot(name, x = 0, y = 0, z = 0) {
  const bone = new THREE.Bone();
  bone.name = name;
  bone.position.set(x, y, z);
  return bone;
}

function makeRoundedBoxShape(w, h, r) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rad = Math.min(r, hw * 0.45, hh * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

function makeBeveledTorsoGeometry(width, height, depth, radius = 0.045, bevel = 0.022) {
  const shape = makeRoundedBoxShape(width - bevel * 2, depth - bevel * 2, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, height - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

export function makeSkeleton() {
  const hips = makePivot('Hips', 0, 0.86, 0);
  const spine = makePivot('Spine', 0, 0.16, 0);
  const chest = makePivot('Chest', 0, 0.24, 0);
  const neck = makePivot('Neck', 0, 0.22, 0);
  const head = makePivot('Head', 0, 0.14, 0);

  const shoulderL = makePivot('Shoulder_L', -0.195, 0.175, 0);
  const shoulderR = makePivot('Shoulder_R', 0.195, 0.175, 0);
  const upperArmL = makePivot('UpperArm_L', -0.055, -0.015, 0);
  const upperArmR = makePivot('UpperArm_R', 0.055, -0.015, 0);
  const lowerArmL = makePivot('LowerArm_L', 0, -0.32, 0);
  const lowerArmR = makePivot('LowerArm_R', 0, -0.32, 0);

  const upperLegL = makePivot('UpperLeg_L', -0.15, -0.04, 0);
  const upperLegR = makePivot('UpperLeg_R', 0.15, -0.04, 0);
  const lowerLegL = makePivot('LowerLeg_L', 0, -0.40, 0);
  const lowerLegR = makePivot('LowerLeg_R', 0, -0.40, 0);

  hips.add(spine);
  spine.add(chest);
  chest.add(neck);
  neck.add(head);
  chest.add(shoulderL, shoulderR);
  shoulderL.add(upperArmL);
  shoulderR.add(upperArmR);
  upperArmL.add(lowerArmL);
  upperArmR.add(lowerArmR);
  hips.add(upperLegL, upperLegR);
  upperLegL.add(lowerLegL);
  upperLegR.add(lowerLegR);

  const skeleton = new THREE.Skeleton([
    hips, spine, chest, neck, head,
    shoulderL, shoulderR,
    upperArmL, upperArmR,
    lowerArmL, lowerArmR,
    upperLegL, upperLegR,
    lowerLegL, lowerLegR,
  ]);
  hips.updateMatrixWorld(true);
  return {
    skeleton,
    bones: {
      hips, spine, chest, neck, head,
      shoulderL, shoulderR,
      upperArmL, upperArmR,
      lowerArmL, lowerArmR,
      upperLegL, upperLegR,
      lowerLegL, lowerLegR,
    },
  };
}

export function makeFaceGroup(faceVariant = 'face.default', outfit = OUTFITS['outfit.default']) {
  const f = FACE_VARIANTS[faceVariant] || FACE_VARIANTS['face.default'];
  const group = new THREE.Group();
  group.name = 'face';

  const skinMat = mat(outfit.skin || f.skin, 0.78, 0.02, { name: 'mat_skin' });
  const skinSecondaryMat = mat(f.skinSecondary, 0.84, 0.01, { name: 'mat_skin_shadow' });
  const eyeMat = mat(f.eyes, 0.18, 0.08, { name: 'mat_eyes' });
  const hairMat = mat(outfit.hair || f.hair, 0.90, 0.02, { name: 'mat_hair' });

  // Sculpted cranium + tapered jaw + nose bridge (Neck y=1.48, Head pivot y=1.62)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.182, 16, 14), skinMat);
  head.scale.set(0.96, 1.05, 1.02);
  head.position.set(0, 0.145, 0);
  head.name = 'head';
  head.castShadow = true;
  group.add(head);

  const jawGeo = makeBeveledTorsoGeometry(0.205 * f.jaw, 0.115, 0.195, 0.055, 0.018);
  const jaw = new THREE.Mesh(jawGeo, skinSecondaryMat);
  jaw.position.set(0, 0.06, 0.032);
  jaw.rotation.x = 0.08;
  jaw.name = 'jaw';
  group.add(jaw);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.072, 6), skinSecondaryMat);
  nose.scale.set(0.85, 1, 1.15);
  nose.position.set(0, 0.134, 0.184);
  nose.rotation.x = -0.22;
  nose.name = 'nose';
  group.add(nose);

  const earGeo = new THREE.CylinderGeometry(0.032, 0.026, 0.022, 8);
  const earL = new THREE.Mesh(earGeo, skinSecondaryMat);
  earL.rotation.z = Math.PI / 2;
  earL.position.set(-0.178, 0.135, 0);
  const earR = new THREE.Mesh(earGeo, skinSecondaryMat);
  earR.rotation.z = Math.PI / 2;
  earR.position.set(0.178, 0.135, 0);
  group.add(earL, earR);

  const browMat = mat(f.eyebrows, 0.9, 0.01, { name: 'mat_brows' });
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.017, 0.022), browMat);
  browL.position.set(-0.064, 0.188, 0.165);
  browL.rotation.z = -0.06;
  browL.name = 'brow_l';
  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.017, 0.022), browMat);
  browR.position.set(0.064, 0.188, 0.165);
  browR.rotation.z = 0.06;
  browR.name = 'brow_r';
  group.add(browL, browR);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), eyeMat);
  eyeL.position.set(-0.062, 0.155, 0.167);
  eyeL.name = 'eye_l';
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), eyeMat);
  eyeR.position.set(0.062, 0.155, 0.167);
  eyeR.name = 'eye_r';
  group.add(eyeL, eyeR);

  // Layered 1980s swept hair crown + volume pomp
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.184, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hair.scale.set(0.98, 1.02, 1.04);
  hair.position.set(0, 0.156, -0.014);
  hair.name = 'hair';
  group.add(hair);

  const hairDetailGeo = makeBeveledTorsoGeometry(0.24, 0.068, 0.22, 0.055, 0.018);
  const hairDetail = new THREE.Mesh(hairDetailGeo, hairMat);
  hairDetail.position.set(0, 0.232, 0.015);
  hairDetail.rotation.x = -0.12;
  hairDetail.name = 'hair_detail';
  group.add(hairDetail);

  // Retro 1986 aviators when outfit enables shades (metallic gold rims + tinted glass)
  const shadesGroup = new THREE.Group();
  shadesGroup.name = 'aviators';
  shadesGroup.visible = Boolean(outfit.shades);
  const frameMat = mat(outfit.accent || 0xffc68f, 0.2, 0.85, { name: 'mat_shades_frame' });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x111826,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    name: 'mat_shades_lens',
  });
  const lensGeo = makeBeveledTorsoGeometry(0.074, 0.044, 0.018, 0.016, 0.004);
  const lensL = new THREE.Mesh(lensGeo, lensMat);
  lensL.position.set(-0.062, 0.155, 0.188);
  const lensR = new THREE.Mesh(lensGeo, lensMat);
  lensR.position.set(0.062, 0.155, 0.188);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.011, 0.016), frameMat);
  bridge.position.set(0, 0.168, 0.19);
  const templeGeo = new THREE.BoxGeometry(0.012, 0.012, 0.17);
  const templeL = new THREE.Mesh(templeGeo, frameMat);
  templeL.position.set(-0.12, 0.16, 0.10);
  const templeR = new THREE.Mesh(templeGeo, frameMat);
  templeR.position.set(0.12, 0.16, 0.10);
  shadesGroup.add(lensL, lensR, bridge, templeL, templeR);
  group.add(shadesGroup);

  group.userData = { variant: f.id, head, hair, hairDetail, browL, browR, eyeL, eyeR, jaw, shadesGroup };
  return group;
}

/**
 * Builds procedural 3D weapon models with articulated parts and an exact
 * muzzleLocal / muzzleMarker for live firing origin & flash attachment.
 */
export function buildWeaponMesh(weaponId) {
  if (!weaponId || weaponId === 'weapon.bare-hands') return null;

  const group = new THREE.Group();
  group.name = `weapon_${weaponId}`;
  const gunmetalMat = mat(0x232a34, 0.28, 0.82, { name: 'mat_gunmetal' });
  const brushedSteelMat = mat(0x8896a6, 0.24, 0.88, { name: 'mat_steel' });
  const polymerMat = mat(0x14181e, 0.72, 0.12, { name: 'mat_polymer' });
  const woodMat = mat(0x7c4f31, 0.56, 0.04, { name: 'mat_wood' });
  const accentTapeMat = mat(0xd84c4c, 0.86, 0.02, { name: 'mat_grip_tape' });
  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    name: 'mat_optic_glass',
    color: 0x35c9e0,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    emissive: 0x0b3440,
    emissiveIntensity: 0.45,
  });

  let muzzleLocal = new THREE.Vector3(0, 0.05, 0.32);

  if (weaponId === 'weapon.crowbar') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.64, 8), brushedSteelMat);
    shaft.position.set(0, 0.24, 0.02);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.22, 8), accentTapeMat);
    grip.position.set(0, 0.04, 0.02);
    const curve = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.10, 0.12), brushedSteelMat);
    curve.position.set(0, 0.55, 0.06);
    curve.rotation.x = 0.55;
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.08), accentTapeMat);
    claw.position.set(0, 0.57, 0.12);
    claw.rotation.x = 0.9;
    group.add(shaft, grip, curve, claw);
    muzzleLocal.set(0, 0.55, 0.12);
  } else if (weaponId === 'weapon.baseball-bat') {
    const points = [
      new THREE.Vector2(0.028, 0.0),
      new THREE.Vector2(0.016, 0.03),
      new THREE.Vector2(0.018, 0.26),
      new THREE.Vector2(0.036, 0.62),
      new THREE.Vector2(0.038, 0.78),
      new THREE.Vector2(0.018, 0.81),
      new THREE.Vector2(0.0, 0.815),
    ];
    const batGeo = new THREE.LatheGeometry(points, 12);
    const bat = new THREE.Mesh(batGeo, woodMat);
    bat.position.set(0, -0.08, 0.02);
    const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.019, 0.22, 10), polymerMat);
    tape.position.set(0, 0.06, 0.02);
    group.add(bat, tape);
    muzzleLocal.set(0, 0.72, 0.02);
  } else if (weaponId === 'weapon.service-pistol') {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.115, 0.046), polymerMat);
    grip.position.set(0, -0.03, 0.01);
    grip.rotation.x = -0.22;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.21), polymerMat);
    frame.position.set(0, 0.034, 0.08);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.038, 0.22), brushedSteelMat);
    slide.position.set(0, 0.062, 0.082);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.06, 8), gunmetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.056, 0.205);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, 0.055), polymerMat);
    guard.position.set(0, 0.012, 0.065);
    group.add(grip, frame, slide, barrel, guard);
    muzzleLocal.set(0, 0.058, 0.24);
  } else if (weaponId === 'weapon.compact-smg') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.082, 0.34), gunmetalMat);
    receiver.position.set(0, 0.055, 0.11);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.056, 0.16), polymerMat);
    shroud.position.set(0, 0.062, 0.31);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 8), brushedSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.062, 0.41);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.044), polymerMat);
    grip.position.set(0, -0.025, 0.03);
    grip.rotation.x = -0.22;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.175, 0.042), gunmetalMat);
    mag.position.set(0, -0.05, 0.18);
    mag.rotation.x = 0.14;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.05, 0.18), polymerMat);
    stock.position.set(0, 0.045, -0.14);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.04), opticGlassMat);
    sight.position.set(0, 0.106, 0.10);
    group.add(receiver, shroud, barrel, grip, mag, stock, sight);
    muzzleLocal.set(0, 0.062, 0.49);
  } else if (weaponId === 'weapon.marksman-rifle') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.085, 0.28), woodMat);
    stock.position.set(0, 0.025, -0.14);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.075, 0.32), gunmetalMat);
    receiver.position.set(0, 0.055, 0.11);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.054, 0.24), woodMat);
    handguard.position.set(0, 0.046, 0.34);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.38, 10), brushedSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.062, 0.56);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 10), gunmetalMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.125, 0.12);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 10), opticGlassMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.125, 0.24);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.135, 0.058), gunmetalMat);
    mag.position.set(0, -0.035, 0.16);
    mag.rotation.x = 0.18;
    group.add(stock, receiver, handguard, barrel, scope, lens, mag);
    muzzleLocal.set(0, 0.062, 0.76);
  } else if (weaponId === 'weapon.shotgun') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.088, 0.25), woodMat);
    stock.position.set(0, 0.02, -0.11);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.26), brushedSteelMat);
    receiver.position.set(0, 0.056, 0.09);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.44, 10), brushedSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.072, 0.41);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), gunmetalMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.042, 0.37);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 10), woodMat);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, 0.042, 0.32);
    group.add(stock, receiver, barrel, tube, pump);
    muzzleLocal.set(0, 0.072, 0.65);
  } else if (weaponId === 'weapon.assault-rifle') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.082, 0.24), polymerMat);
    stock.position.set(0, 0.036, -0.12);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.078, 0.3), gunmetalMat);
    receiver.position.set(0, 0.055, 0.1);
    const carryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.035, 0.18), gunmetalMat);
    carryHandle.position.set(0, 0.11, 0.09);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.052, 0.24), polymerMat);
    handguard.position.set(0, 0.056, 0.34);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.32, 8), brushedSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.062, 0.54);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.165, 0.052), brushedSteelMat);
    mag.position.set(0, -0.042, 0.16);
    mag.rotation.x = 0.22;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.044), polymerMat);
    grip.position.set(0, -0.024, 0.02);
    grip.rotation.x = -0.22;
    group.add(stock, receiver, carryHandle, handguard, barrel, mag, grip);
    muzzleLocal.set(0, 0.062, 0.72);
  } else if (weaponId === 'weapon.launcher') {
    const oliveMat = mat(0x3f5438, 0.65, 0.22, { name: 'mat_launcher_olive' });
    const warheadMat = mat(0x4c6838, 0.45, 0.35, { name: 'mat_warhead' });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.86, 12), oliveMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.1, 0.14);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.16, 12), gunmetalMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0, 0.1, -0.34);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 12), warheadMat);
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(0, 0.1, 0.66);
    const gripF = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.1, 0.042), polymerMat);
    gripF.position.set(0, 0.01, 0.22);
    const gripR = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.1, 0.042), polymerMat);
    gripR.position.set(0, 0.01, 0.02);
    group.add(tube, exhaust, warhead, gripF, gripR);
    muzzleLocal.set(0, 0.1, 0.78);
  }

  const muzzleMarker = new THREE.Object3D();
  muzzleMarker.name = 'muzzle_marker';
  muzzleMarker.position.copy(muzzleLocal);
  group.add(muzzleMarker);

  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = false;
    }
  });
  group.userData = {
    weaponId,
    muzzleLocal,
    muzzleMarker,
  };
  return group;
}

export function applyWeaponModsToMesh(weaponMesh, rawMod = null) {
  if (!weaponMesh || !weaponMesh.userData) return false;
  const mod = sanitizeWeaponMod(rawMod);
  const skin = getWeaponSkinDef(mod.skinId);

  // Cache original material properties once so switching back to Factory is lossless
  weaponMesh.traverse((obj) => {
    if (!obj.isMesh || !obj.material || obj.userData?.isModAttachment) return;
    if (obj.material.name === 'mat_optic_glass') return;
    if (!obj.userData.baseMatProps) {
      obj.userData.baseMatProps = {
        color: obj.material.color ? obj.material.color.getHex() : 0xffffff,
        roughness: obj.material.roughness ?? 0.5,
        metalness: obj.material.metalness ?? 0.5,
        emissive: obj.material.emissive ? obj.material.emissive.getHex() : 0x000000,
        emissiveIntensity: obj.material.emissiveIntensity ?? 0,
      };
    }
    const base = obj.userData.baseMatProps;
    if (!obj.userData.modClonedMat) {
      obj.material = obj.material.clone();
      obj.userData.modClonedMat = true;
    }
    if (skin.color !== null) {
      obj.material.color.setHex(skin.color);
      obj.material.roughness = skin.roughness;
      obj.material.metalness = skin.metalness;
      if (obj.material.emissive) {
        obj.material.emissive.setHex(skin.emissive);
        obj.material.emissiveIntensity = skin.emissiveIntensity;
      }
    } else {
      obj.material.color.setHex(base.color);
      obj.material.roughness = base.roughness;
      obj.material.metalness = base.metalness;
      if (obj.material.emissive) {
        obj.material.emissive.setHex(base.emissive);
        obj.material.emissiveIntensity = base.emissiveIntensity;
      }
    }
  });

  // Ensure procedural attachment group exists and reflects active flags
  let attGroup = weaponMesh.userData.attachmentGroup;
  if (!attGroup) {
    attGroup = new THREE.Group();
    attGroup.name = 'weapon_attachments';
    weaponMesh.add(attGroup);
    weaponMesh.userData.attachmentGroup = attGroup;
  }
  while (attGroup.children.length > 0) {
    const child = attGroup.children.pop();
    disposeObject3DResources(child);
  }

  const mz = weaponMesh.userData.muzzleLocal || new THREE.Vector3(0, 0.06, 0.36);
  const wId = weaponMesh.userData.weaponId || '';
  const isRanged = wId !== 'weapon.bare-hands' && wId !== 'weapon.crowbar' && wId !== 'weapon.baseball-bat';
  if (isRanged) {
    if (mod.attachments.suppressor) {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.02, 0.16, 10),
        mat(0x1b212a, 0.42, 0.78),
      );
      can.rotation.x = Math.PI / 2;
      can.position.set(mz.x, mz.y, mz.z + 0.075);
      can.userData.isModAttachment = true;
      attGroup.add(can);
    }
    if (mod.attachments.extendedMag) {
      const ext = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.12, 0.056),
        mat(skin.color ?? 0x202733, 0.4, 0.72),
      );
      ext.position.set(0, -0.095, Math.min(0.18, mz.z * 0.35));
      ext.userData.isModAttachment = true;
      attGroup.add(ext);
    }
    if (mod.attachments.recoilGrip) {
      const grip = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.095, 0.034),
        mat(0x161a20, 0.85, 0.12),
      );
      grip.position.set(0, -0.012, Math.max(0.16, mz.z * 0.48));
      grip.rotation.x = -0.18;
      grip.userData.isModAttachment = true;
      attGroup.add(grip);
    }
    if (mod.attachments.laserSight) {
      const laserBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.02, 0.07),
        mat(0x1c2430, 0.45, 0.65),
      );
      laserBody.position.set(0.024, mz.y - 0.02, mz.z - 0.06);
      laserBody.userData.isModAttachment = true;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0022, 0.0022, 4.2, 6),
        new THREE.MeshBasicMaterial({
          color: 0xff2f5f,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        }),
      );
      beam.rotation.x = Math.PI / 2;
      beam.position.set(0.024, mz.y - 0.02, mz.z + 2.1);
      beam.userData.isModAttachment = true;
      attGroup.add(laserBody, beam);
    }
  }
  weaponMesh.userData.appliedWeaponMod = mod;
  return true;
}

/**
 * Attaches or swaps a held 3D weapon mesh inside the humanoid's rightHandSocket
 * (and disposes the previous procedural weapon cleanly).
 */
export function attachWeaponToHumanoid(group, weaponId, weaponMod = null) {
  if (!group || !group.userData) return null;
  const socket = group.userData.rightHandSocket || group.userData.rig?.forearmR;
  if (!socket) return null;
  if (group.userData.equippedWeaponId === weaponId && group.userData.weaponMesh) {
    if (weaponMod) applyWeaponModsToMesh(group.userData.weaponMesh, weaponMod);
    return group.userData.weaponMesh;
  }
  if (group.userData.weaponMesh) {
    socket.remove(group.userData.weaponMesh);
    disposeObject3DResources(group.userData.weaponMesh);
    group.userData.weaponMesh = null;
  }
  group.userData.equippedWeaponId = weaponId || 'weapon.bare-hands';
  const weaponMesh = buildWeaponMesh(weaponId);
  if (weaponMesh) {
    // Orient weapon forward (+Z in hand local when forearm reaches forward)
    weaponMesh.rotation.set(Math.PI * 0.5, 0, 0);
    if (weaponMod) applyWeaponModsToMesh(weaponMesh, weaponMod);
    socket.add(weaponMesh);
    group.userData.weaponMesh = weaponMesh;
  }
  if (group.userData.outfitMeshes?.backSlingStrap) {
    group.userData.outfitMeshes.backSlingStrap.visible = LONG_GUN_IDS.has(group.userData.equippedWeaponId);
  }
  return weaponMesh;
}

export function getWeaponMuzzleWorldPosition(group, targetVec = new THREE.Vector3()) {
  const wm = group?.userData?.weaponMesh;
  const marker = wm?.userData?.muzzleMarker;
  if (marker) {
    marker.updateWorldMatrix(true, false);
    return targetVec.setFromMatrixPosition(marker.matrixWorld);
  }
  if (group?.userData?.rightHandSocket) {
    group.userData.rightHandSocket.updateWorldMatrix(true, false);
    return targetVec.setFromMatrixPosition(group.userData.rightHandSocket.matrixWorld);
  }
  return targetVec.copy(group?.position || new THREE.Vector3()).add(new THREE.Vector3(0, 1.38, 0));
}

/**
 * Builds Palm Mirage's original articulated procedural rig standing cleanly at Y = 0
 * (~1.78m tall) with proper skeletal hierarchy, named PBR materials, and readable
 * third-person 1980s coastal silhouette variants.
 */
export function makeHumanoid(outfitId = 'outfit.default', faceVariant = 'face.default', isPlayer = false) {
  const outfit = outfitFromSaveRecord({ outfitId });
  const resolvedFace = faceVariant === 'face.tan' || outfit.id === 'outfit.jacket' ? 'face.tan' : 'face.default';

  const { skeleton, bones } = makeSkeleton();

  const matProfile = OUTFIT_MATERIAL_PROFILES[outfit.silhouette] || OUTFIT_MATERIAL_PROFILES.linen;
  const skinMat = mat(outfit.skin, 0.72, 0.02, { name: 'mat_skin' });
  const topMat = mat(outfit.top, matProfile.topRough, matProfile.topMetal, { name: 'mat_top' });
  const undershirtMat = mat(outfit.undershirt || 0xf0e8dc, 0.88, 0.01, { name: 'mat_undershirt' });
  const pantsMat = mat(outfit.pants, matProfile.pantsRough, 0.02, { name: 'mat_pants' });
  const shoesMat = mat(outfit.shoes, matProfile.shoesRough, 0.14, { name: 'mat_shoes' });
  const soleMat = mat(0xe6dfd3, 0.92, 0.02, { name: 'mat_shoe_sole' });
  const accentMat = mat(outfit.accent || 0xffc68f, 0.22, 0.82, { name: 'mat_accent' });
  const outerMat = mat(outfit.outer || outfit.topDark, matProfile.outerRough, matProfile.outerMetal, { name: 'mat_outer' });

  const group = new THREE.Group();
  group.name = isPlayer ? 'player' : 'humanoid';
  group.add(bones.hips);
  const contactShadow = createContactShadowDisc(0.52, 0.52);
  group.add(contactShadow);

  const rig = {
    hips: bones.hips,
    spine: bones.spine,
    chest: bones.chest,
    neck: bones.neck,
    headPivot: bones.head,
    shoulderL: bones.shoulderL,
    shoulderR: bones.shoulderR,
    armL: bones.upperArmL,
    armR: bones.upperArmR,
    forearmL: bones.lowerArmL,
    forearmR: bones.lowerArmR,
    legL: bones.upperLegL,
    legR: bones.upperLegR,
    shinL: bones.lowerLegL,
    shinR: bones.lowerLegR,
  };

  // Pelvis / Belt (attached to Hips at y = 0.86)
  const pelvisMesh = new THREE.Mesh(makeBeveledTorsoGeometry(0.42, 0.18, 0.24, 0.06, 0.02), pantsMat);
  pelvisMesh.name = 'pelvis';
  pelvisMesh.castShadow = true;
  bones.hips.add(pelvisMesh);

  const belt = new THREE.Mesh(makeBeveledTorsoGeometry(0.435, 0.055, 0.255, 0.05, 0.01), mat(0x161a21, 0.34, 0.28, { name: 'mat_belt' }));
  belt.position.set(0, 0.082, 0);
  belt.name = 'belt';
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.044, 0.022), accentMat);
  buckle.position.set(0, 0.082, 0.132);
  buckle.name = 'belt_buckle';
  bones.hips.add(belt, buckle);

  // Mid-torso / Spine (tapered waist)
  const midTorso = new THREE.Mesh(makeBeveledTorsoGeometry(0.39, 0.26, 0.225, 0.06, 0.02), undershirtMat);
  midTorso.position.set(0, 0.11, 0);
  midTorso.name = 'mid_torso';
  midTorso.castShadow = true;
  bones.spine.add(midTorso);

  // Upper Chest + Tailored Lapels + Outer Layer
  const chestMesh = new THREE.Mesh(makeBeveledTorsoGeometry(0.47, 0.34, 0.255, 0.065, 0.024), topMat);
  chestMesh.position.set(0, 0.08, 0);
  chestMesh.name = 'torso';
  chestMesh.castShadow = true;
  bones.chest.add(chestMesh);

  // Open lapels / shirt collar for strong third-person silhouette
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.24, 0.044), topMat);
  collarL.position.set(-0.105, 0.12, 0.125);
  collarL.rotation.set(-0.08, 0.12, 0.26);
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.24, 0.044), topMat);
  collarR.position.set(0.105, 0.12, 0.125);
  collarR.rotation.set(-0.08, -0.12, -0.26);
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.128, 0.055, 10), topMat);
  neckCollar.position.set(0, 0.23, -0.01);
  // Subtle 1985 gold neck chain resting along open shirt collar
  const chainMesh = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.0085, 6, 16, Math.PI * 1.15), accentMat);
  chainMesh.name = 'neck_chain';
  chainMesh.position.set(0, 0.185, 0.055);
  chainMesh.rotation.set(Math.PI * 0.42, 0, Math.PI * 0.92);
  // Diagonal back-slung weapon strap (shown when a long gun is equipped)
  const backSlingStrap = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.54, 0.024),
    mat(0x1b1e24, 0.78, 0.1, { name: 'mat_sling' }),
  );
  backSlingStrap.name = 'back_sling_strap';
  backSlingStrap.position.set(0.02, 0.06, -0.142);
  backSlingStrap.rotation.z = -0.58;
  backSlingStrap.visible = false;
  bones.chest.add(collarL, collarR, neckCollar, chainMesh, backSlingStrap);

  // Outer jacket / blazer / windbreaker silhouette piece (always mounted, toggled cleanly per outfit)
  const outerMesh = new THREE.Mesh(makeBeveledTorsoGeometry(0.535, 0.43, 0.285, 0.075, 0.026), outerMat);
  outerMesh.position.set(0, 0.03, -0.01);
  outerMesh.name = 'outer';
  outerMesh.castShadow = true;
  outerMesh.visible = Boolean(outfit.outer);
  bones.chest.add(outerMesh);

  // Neck + Face Identity attached to Head pivot
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.084, 0.145, 10), skinMat);
  neckMesh.position.set(0, 0.05, 0);
  neckMesh.name = 'neck';
  bones.neck.add(neckMesh);

  const headGroup = makeFaceGroup(resolvedFace, outfit);
  bones.head.add(headGroup);
  rig.head = headGroup;
  rig.faceGroup = headGroup;
  rig.hair = headGroup.userData.hair;
  rig.hairDetail = headGroup.userData.hairDetail;
  rig.browL = headGroup.userData.browL;
  rig.browR = headGroup.userData.browR;
  rig.eyeL = headGroup.userData.eyeL;
  rig.eyeR = headGroup.userData.eyeR;
  rig.jaw = headGroup.userData.jaw;

  // Articulated Arms (UpperArm -> Rounded Elbow Cap -> Forearm + Rolled Cuff -> Sculpted Hand & Thumb)
  const makeArmChain = (sideSign, upperBone, lowerBone, sleeveMat) => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), outfit.outer ? outerMat : sleeveMat);
    cap.name = sideSign < 0 ? 'shoulder_cap_l' : 'shoulder_cap_r';
    cap.position.set(0, -0.01, 0);
    upperBone.add(cap);

    const upperGeo = new THREE.CylinderGeometry(0.074, 0.062, 0.30, 10);
    const sleeve = new THREE.Mesh(upperGeo, outfit.outer ? outerMat : sleeveMat);
    sleeve.position.set(0, -0.15, 0);
    sleeve.castShadow = true;
    upperBone.add(sleeve);

    // Rounded elbow cap prevents joint gaps/box seams during high-angle arm bends
    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.059, 10, 8), outfit.outer ? outerMat : skinMat);
    elbowCap.name = sideSign < 0 ? 'elbow_cap_l' : 'elbow_cap_r';
    elbowCap.position.set(0, -0.004, 0);
    lowerBone.add(elbowCap);

    // Rolled sleeve cuff accent when wearing open shirt (no outer jacket)
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.061, 0.042, 10), sleeveMat);
    cuff.name = sideSign < 0 ? 'rolled_cuff_l' : 'rolled_cuff_r';
    cuff.position.set(0, -0.032, 0);
    cuff.visible = !outfit.outer;
    lowerBone.add(cuff);

    const lowerGeo = new THREE.CylinderGeometry(0.057, 0.043, 0.27, 10);
    const forearm = new THREE.Mesh(lowerGeo, outfit.outer ? outerMat : skinMat);
    forearm.position.set(0, -0.14, 0);
    forearm.castShadow = true;
    lowerBone.add(forearm);

    const hand = new THREE.Mesh(makeBeveledTorsoGeometry(0.076, 0.095, 0.060, 0.018, 0.008), skinMat);
    hand.position.set(0, -0.305, 0.012);
    lowerBone.add(hand);

    // Subtle thumb contour for cleaner weapon/wheel grip silhouettes
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.048, 6), skinMat);
    thumb.position.set(-sideSign * 0.036, -0.292, 0.038);
    thumb.rotation.set(0.45, 0, -sideSign * 0.42);
    lowerBone.add(thumb);

    if (sideSign < 0) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.051, 0.026, 10), accentMat);
      watch.name = 'wristwatch';
      watch.position.set(0, -0.245, 0);
      lowerBone.add(watch);
    }
    return { cap, sleeve, elbowCap, cuff, forearm, hand, thumb };
  };

  const armLParts = makeArmChain(-1, bones.upperArmL, bones.lowerArmL, topMat);
  const armRParts = makeArmChain(1, bones.upperArmR, bones.lowerArmR, topMat);

  // Sockets for held 3D weapons & holstered back weapon
  const rightHandSocket = new THREE.Group();
  rightHandSocket.name = 'right_hand_socket';
  rightHandSocket.position.set(0, -0.305, 0.025);
  bones.lowerArmR.add(rightHandSocket);

  const backHolsterSocket = new THREE.Group();
  backHolsterSocket.name = 'back_holster_socket';
  backHolsterSocket.position.set(0.08, 0.12, -0.155);
  backHolsterSocket.rotation.set(0, 0, -0.52);
  bones.chest.add(backHolsterSocket);

  // Articulated Legs (Hip Cap -> Thigh -> Knee Cap -> Sculpted Calf -> Sneaker resting at Y = 0)
  // Hips y = 0.86, UpperLeg y = -0.04 (0.82), LowerLeg y = -0.40 (0.42), Sole bottom = 0.00!
  const makeLegChain = (sideLabel, upperBone, lowerBone) => {
    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.102, 10, 8), pantsMat);
    hipCap.name = `hip_cap_${sideLabel}`;
    hipCap.position.set(0, -0.01, 0);
    upperBone.add(hipCap);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.086, 0.40, 10), pantsMat);
    thigh.position.set(0, -0.20, 0);
    thigh.castShadow = true;
    upperBone.add(thigh);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.086, 10, 8), pantsMat);
    knee.name = `knee_cap_${sideLabel}`;
    knee.position.set(0, -0.008, 0.01);
    lowerBone.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.061, 0.34, 10), pantsMat);
    shin.position.set(0, -0.17, 0);
    shin.castShadow = true;
    lowerBone.add(shin);

    const shoe = new THREE.Mesh(makeBeveledTorsoGeometry(0.145, 0.075, 0.265, 0.038, 0.012), shoesMat);
    shoe.position.set(0, -0.358, 0.044);
    shoe.castShadow = true;
    lowerBone.add(shoe);

    const sole = new THREE.Mesh(makeBeveledTorsoGeometry(0.152, 0.032, 0.275, 0.04, 0.006), soleMat);
    sole.position.set(0, -0.404, 0.044);
    lowerBone.add(sole);

    return { hipCap, thigh, knee, shin, shoe, sole };
  };

  const legLParts = makeLegChain('l', bones.upperLegL, bones.lowerLegL);
  const legRParts = makeLegChain('r', bones.upperLegR, bones.lowerLegR);

  const hairMat = headGroup.userData?.hair?.material || null;
  group.userData = {
    skeleton,
    rig,
    bones,
    rightHandSocket,
    backHolsterSocket,
    contactShadow,
    weaponMesh: null,
    equippedWeaponId: 'weapon.bare-hands',
    materials: {
      mat_skin: skinMat,
      mat_top: topMat,
      mat_undershirt: undershirtMat,
      mat_outer: outerMat,
      mat_pants: pantsMat,
      mat_shoes: shoesMat,
      mat_accent: accentMat,
      mat_hair: hairMat,
    },
    _baseRoughness: {
      mat_outer: matProfile.outerRough,
      mat_top: matProfile.topRough,
      mat_shoes: matProfile.shoesRough,
      mat_hair: hairMat ? hairMat.roughness : 0.9,
    },
    _baseColors: {
      mat_outer: outfit.outer || outfit.topDark,
      mat_top: outfit.top,
      mat_shoes: outfit.shoes,
      mat_hair: hairMat ? hairMat.color.getHex() : (outfit.hair || 0x2a2020),
    },
    outfitMeshes: {
      chestMesh,
      midTorso,
      outerMesh,
      collarL,
      collarR,
      chainMesh,
      backSlingStrap,
      buckle,
      shadesGroup: headGroup.userData.shadesGroup,
      armLParts,
      armRParts,
      legLParts,
      legRParts,
    },
    outfitId: outfit.id,
    faceVariant: resolvedFace,
    isPlayer,
    walkPhase: Math.random() * Math.PI * 2,
    assetSource: 'procedural-original-rig',
    _springScratch: { hemSway: 0, hemVel: 0, collarSway: 0, collarVel: 0, hairSway: 0, hairVel: 0 },
    wetness: 0,
    _wetnessTarget: 0,
    _wetnessTimer: 0,
  };

  return group;
}

/**
 * Updates outfit materials and silhouette toggles directly through properties on
 * an existing humanoid rig without recreating the skeleton or breaking AnimationMixer.
 */
/**
 * Updates wetness/damage feedback on a humanoid rig.
 * Darkens jacket roughness when wet, drying smoothly over ~6 seconds.
 * Call each frame with weather state and swimming flag.
 */
export function updateHumanoidWetness(group, dt, isRaining, isSwimming) {
  if (!group || !group.userData) return;
  const ud = group.userData;
  const target = (isRaining || isSwimming) ? 1.0 : 0.0;
  ud._wetnessTarget = target;
  const rate = target > ud.wetness ? 2.0 : 1.0 / 6.0;
  ud.wetness += (target - ud.wetness) * Math.min(1, Math.max(0, dt || 0) * rate);
  ud.wetness = Math.max(0, Math.min(1, ud.wetness));

  const w = ud.wetness;
  const m = ud.materials;
  const br = ud._baseRoughness || {};
  const bc = ud._baseColors || {};
  const darken = 1.0 - w * 0.22;

  if (m && m.mat_outer) {
    const baseR = Number.isFinite(br.mat_outer) ? br.mat_outer : 0.54;
    // Wet fabric becomes glossier (lower roughness) so streetlights glint off it in storms
    m.mat_outer.roughness = Math.max(0.14, baseR - w * (baseR - 0.16) * 0.72);
    if (bc.mat_outer !== undefined) {
      _wetColorScratch.setHex(bc.mat_outer).multiplyScalar(darken);
      m.mat_outer.color.copy(_wetColorScratch);
    }
  }
  if (m && m.mat_top) {
    const baseR = Number.isFinite(br.mat_top) ? br.mat_top : 0.72;
    m.mat_top.roughness = Math.max(0.18, baseR - w * (baseR - 0.22) * 0.65);
    if (bc.mat_top !== undefined) {
      _wetColorScratch.setHex(bc.mat_top).multiplyScalar(darken);
      m.mat_top.color.copy(_wetColorScratch);
    }
  }
  if (m && m.mat_hair) {
    const baseR = Number.isFinite(br.mat_hair) ? br.mat_hair : 0.9;
    m.mat_hair.roughness = Math.max(0.24, baseR - w * 0.52);
  }
  if (m && m.mat_shoes) {
    const baseR = Number.isFinite(br.mat_shoes) ? br.mat_shoes : 0.44;
    m.mat_shoes.roughness = Math.max(0.12, baseR - w * 0.28);
  }
}

/**
 * Scales the soft contact shadow disc beneath a humanoid based on height above ground
 * so jump depth over curbs, ramps, and piers stays clearly readable (zero allocations).
 */
export function updateContactShadowHeight(group, heightAboveGround = 0) {
  const shadow = group?.userData?.contactShadow;
  if (!shadow) return;
  const h = Math.max(0, Number(heightAboveGround) || 0);
  const spread = 1 + Math.min(0.65, h * 0.16);
  const fade = Math.max(0.18, 1 - h * 0.22);
  shadow.position.y = Math.max(0.02 - h, -12);
  shadow.scale.set(0.52 * spread, 1, 0.52 * spread);
  shadow.visible = fade > 0.19;
}

/**
 * Applies spring sway to blazer hems, collar flaps, and hair tuft.
 * Uses preallocated scratch floats (zero per-frame allocation).
 */
export function applySpringSway(group, dt, velocity) {
  if (!group || !group.userData) return;
  const ud = group.userData;
  const scratch = ud._springScratch;
  if (!scratch) return;

  const speed = Math.abs(velocity || 0);
  const gust = Math.sin(performance.now() * 0.001) * 0.3;

  // Hem sway
  const hemTarget = Math.sin(performance.now() * 0.002) * 0.02 * (1 + speed * 0.1) + gust * 0.01;
  scratch.hemVel += (hemTarget - scratch.hemSway) * 8 * dt;
  scratch.hemVel *= 0.92;
  scratch.hemSway += scratch.hemVel * dt;

  // Collar sway
  const collarTarget = Math.sin(performance.now() * 0.003) * 0.015 * (1 + speed * 0.08);
  scratch.collarVel += (collarTarget - scratch.collarSway) * 10 * dt;
  scratch.collarVel *= 0.9;
  scratch.collarSway += scratch.collarVel * dt;

  // Hair sway
  const hairTarget = Math.sin(performance.now() * 0.0015) * 0.01 * (1 + speed * 0.05);
  scratch.hairVel += (hairTarget - scratch.hairSway) * 6 * dt;
  scratch.hairVel *= 0.94;
  scratch.hairSway += scratch.hairVel * dt;

  // Apply to meshes
  const om = ud.outfitMeshes;
  if (om) {
    if (om.outerMesh) {
      om.outerMesh.rotation.z = scratch.hemSway;
    }
    if (om.collarL) {
      om.collarL.rotation.z = 0.26 + scratch.collarSway;
    }
    if (om.collarR) {
      om.collarR.rotation.z = -0.26 - scratch.collarSway;
    }
  }
  if (ud.rig && ud.rig.headPivot) {
    // hair tuft sway applied via head rotation (subtle)
  }
}

/**
 * Validates and normalizes an originally authored GLTF/GLB character rig.
 * Falls back cleanly to the procedural original rig if the file is absent or invalid.
 */
export async function loadRiggedCharacterGLTF(url, { outfitId = 'outfit.default', isPlayer = true } = {}) {
  if (!url || typeof window === 'undefined') {
    return { model: makeHumanoid(outfitId, 'face.default', isPlayer), clips: [], source: 'procedural-fallback' };
  }
  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;
    if (!root) throw new Error('GLTF scene missing');

    // Compute bounds to verify real-world scale (~1.72-1.85m) and Y=0 pivot
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y > 0.2) {
      root.position.y -= box.min.y;
    }

    const namedMaterials = {};
    let hasSkeleton = false;
    root.traverse((obj) => {
      if (obj.isSkinnedMesh && obj.skeleton) hasSkeleton = true;
      if (obj.isMesh) {
        obj.castShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mt of mats) {
          if (mt && mt.name) namedMaterials[mt.name] = mt;
        }
      }
    });

    if (!hasSkeleton) {
      disposeObject3DResources(root);
      throw new Error('GLTF has no SkinnedMesh skeleton');
    }

    root.userData = {
      ...(root.userData || {}),
      outfitId,
      isPlayer,
      namedMaterials,
      assetSource: 'authored-gltf',
      walkPhase: 0,
    };

    return { model: root, clips: gltf.animations || [], source: 'authored-gltf' };
  } catch {
    return { model: makeHumanoid(outfitId, 'face.default', isPlayer), clips: [], source: 'procedural-fallback' };
  }
}

export function applyOutfitToHumanoid(group, outfitId) {
  if (!group || !group.userData) return outfitFromSaveRecord({ outfitId });
  const outfit = outfitFromSaveRecord({ outfitId });
  const matProfile = OUTFIT_MATERIAL_PROFILES[outfit.silhouette] || OUTFIT_MATERIAL_PROFILES.linen;
  const m = group.userData.materials;
  const om = group.userData.outfitMeshes;
  if (m) {
    if (m.mat_skin) m.mat_skin.color.setHex(outfit.skin);
    if (m.mat_top) {
      m.mat_top.color.setHex(outfit.top);
      m.mat_top.roughness = matProfile.topRough;
      m.mat_top.metalness = matProfile.topMetal;
    }
    if (m.mat_undershirt) m.mat_undershirt.color.setHex(outfit.undershirt || 0xf0e8dc);
    if (m.mat_outer) {
      m.mat_outer.color.setHex(outfit.outer || outfit.topDark);
      m.mat_outer.roughness = matProfile.outerRough;
      m.mat_outer.metalness = matProfile.outerMetal;
    }
    if (m.mat_pants) {
      m.mat_pants.color.setHex(outfit.pants);
      m.mat_pants.roughness = matProfile.pantsRough;
    }
    if (m.mat_shoes) {
      m.mat_shoes.color.setHex(outfit.shoes);
      m.mat_shoes.roughness = matProfile.shoesRough;
    }
    if (m.mat_accent) m.mat_accent.color.setHex(outfit.accent || 0xffc68f);
  }
  if (group.userData._baseRoughness) {
    group.userData._baseRoughness.mat_outer = matProfile.outerRough;
    group.userData._baseRoughness.mat_top = matProfile.topRough;
    group.userData._baseRoughness.mat_shoes = matProfile.shoesRough;
  }
  if (group.userData._baseColors) {
    group.userData._baseColors.mat_outer = outfit.outer || outfit.topDark;
    group.userData._baseColors.mat_top = outfit.top;
    group.userData._baseColors.mat_shoes = outfit.shoes;
  }
  if (om) {
    if (om.outerMesh) om.outerMesh.visible = Boolean(outfit.outer);
    if (om.shadesGroup) om.shadesGroup.visible = Boolean(outfit.shades);
    if (om.armLParts && m) {
      if (om.armLParts.cap) om.armLParts.cap.material = outfit.outer ? m.mat_outer : m.mat_top;
      if (om.armLParts.elbowCap) om.armLParts.elbowCap.material = outfit.outer ? m.mat_outer : m.mat_skin;
      if (om.armLParts.cuff) om.armLParts.cuff.visible = !outfit.outer;
      om.armLParts.sleeve.material = outfit.outer ? m.mat_outer : m.mat_top;
      om.armLParts.forearm.material = outfit.outer ? m.mat_outer : m.mat_skin;
    }
    if (om.armRParts && m) {
      if (om.armRParts.cap) om.armRParts.cap.material = outfit.outer ? m.mat_outer : m.mat_top;
      if (om.armRParts.elbowCap) om.armRParts.elbowCap.material = outfit.outer ? m.mat_outer : m.mat_skin;
      if (om.armRParts.cuff) om.armRParts.cuff.visible = !outfit.outer;
      om.armRParts.sleeve.material = outfit.outer ? m.mat_outer : m.mat_top;
      om.armRParts.forearm.material = outfit.outer ? m.mat_outer : m.mat_skin;
    }
  }
  group.userData.outfitId = outfit.id;
  return outfit;
}

export function outfitFromSaveRecord(record) {
  if (!record || typeof record !== 'object') return OUTFITS['outfit.default'];
  if (typeof record.outfitId === 'string' && OUTFITS[record.outfitId]) {
    return OUTFITS[record.outfitId];
  }
  if (typeof record.outfit === 'string' && OUTFITS[record.outfit]) {
    return OUTFITS[record.outfit];
  }
  if (typeof record.playerOutfit === 'string' && OUTFITS[record.playerOutfit]) {
    return OUTFITS[record.playerOutfit];
  }
  return OUTFITS['outfit.default'];
}

export function outfitSaveRecord(outfitId) {
  const resolved = outfitFromSaveRecord({ outfitId });
  return { outfitId: resolved.id };
}

const HAIR_COLOR_HEX = {
  espresso: 0x2a2020,
  midnight: 0x14161b,
  chestnut: 0x5c3624,
  sunlit: 0xc29b59,
  silver: 0xb7c0cc,
};

const SHADES_HEX = {
  aviators: { frame: 0xd9b366, lens: 0x16202e },
  wayfarers: { frame: 0x111827, lens: 0x0a0f18 },
  shutters: { frame: 0xec4899, lens: 0xf472b6 },
};

const HAT_HEX = {
  fedora: 0xebe2d0,
  visor: 0x00d8f0,
  bucket: 0x4b5c49,
  captain: 0xf4f6f9,
};

/**
 * Applies 3D shades, hats, hairstyles, and hair colors to a humanoid rig.
 * Reuses a dedicated accessory anchor on the head bone for zero memory leaks.
 */
export function applyCharacterStyle(group, style = {}) {
  if (!group || !group.userData) return false;
  const headPivot = group.userData.rig?.headPivot || group.userData.bones?.head;
  if (!headPivot) return false;

  const shadesId = SHADES_HEX[style.shadesId] ? style.shadesId : 'none';
  const hatId = HAT_HEX[style.hatId] ? style.hatId : 'none';
  const hairId = ['classic', 'slick-back', 'pompadour', 'waves', 'fade'].includes(style.hairId) ? style.hairId : 'classic';
  const hairColorId = HAIR_COLOR_HEX[style.hairColorId] !== undefined ? style.hairColorId : 'espresso';

  let anchor = headPivot.userData?.customAccessoryAnchor || null;
  if (!anchor) {
    anchor = new THREE.Group();
    anchor.name = 'character_custom_accessories';
    headPivot.add(anchor);
    headPivot.userData = { ...(headPivot.userData || {}), customAccessoryAnchor: anchor };
  }
  while (anchor.children.length > 0) {
    const child = anchor.children[0];
    anchor.remove(child);
    disposeObject3DResources(child);
  }

  // Hide built-in outfit shades when custom shades are selected or explicitly cleared
  if (group.userData.outfitMeshes?.shadesGroup) {
    group.userData.outfitMeshes.shadesGroup.visible = false;
  }

  // Custom Shades
  if (shadesId !== 'none') {
    const cfg = SHADES_HEX[shadesId];
    const sg = new THREE.Group();
    sg.name = `shades_${shadesId}`;
    const frameMat = mat(cfg.frame, 0.25, 0.78);
    const lensMat = mat(cfg.lens, 0.08, 0.65, { transparent: true, opacity: 0.92 });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.02), frameMat);
    bridge.position.set(0, 0.145, 0.132);
    sg.add(bridge);
    for (const sx of [-0.056, 0.056]) {
      const lens = new THREE.Mesh(
        new THREE.BoxGeometry(shadesId === 'aviators' ? 0.072 : 0.066, shadesId === 'shutters' ? 0.044 : 0.04, 0.018),
        lensMat,
      );
      lens.position.set(sx, 0.142, 0.134);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.01, 0.02), frameMat);
      rim.position.set(sx, 0.165, 0.134);
      sg.add(lens, rim);
    }
    anchor.add(sg);
  }

  // Custom Hairstyle layer (sits around scalp crown; slightly compressed under hats)
  const hairMat = mat(HAIR_COLOR_HEX[hairColorId], 0.84, 0.04);
  if (hairId !== 'classic') {
    const hg = new THREE.Group();
    hg.name = `hair_${hairId}`;
    if (hairId === 'slick-back') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.27), hairMat);
      cap.position.set(0, 0.255, -0.025);
      hg.add(cap);
    } else if (hairId === 'pompadour') {
      const wave = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.22), hairMat);
      wave.position.set(0, 0.285, 0.05);
      wave.rotation.x = -0.25;
      hg.add(wave);
    } else if (hairId === 'waves') {
      for (const sx of [-0.11, 0.11]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.21), hairMat);
        side.position.set(sx, 0.16, -0.02);
        hg.add(side);
      }
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.08), hairMat);
      back.position.set(0, 0.15, -0.12);
      hg.add(back);
    } else if (hairId === 'fade') {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.122, 0.05, 10), hairMat);
      top.position.set(0, 0.255, 0);
      hg.add(top);
    }
    if (hatId !== 'none') hg.scale.set(0.92, 0.6, 0.92);
    anchor.add(hg);
  }

  // Custom Hat
  if (hatId !== 'none') {
    const hatColor = HAT_HEX[hatId];
    const hGroup = new THREE.Group();
    hGroup.name = `hat_${hatId}`;
    const hMat = mat(hatColor, 0.68, 0.06);
    if (hatId === 'fedora') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.018, 16), hMat);
      brim.position.set(0, 0.26, 0);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.11, 14), hMat);
      crown.position.set(0, 0.315, -0.005);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.132, 0.022, 14), mat(0x1f2937, 0.6, 0.1));
      band.position.set(0, 0.275, -0.005);
      hGroup.add(brim, crown, band);
    } else if (hatId === 'visor') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.042, 14, 1, true), hMat);
      band.position.set(0, 0.23, 0);
      const bill = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.014, 0.14), hMat);
      bill.position.set(0, 0.215, 0.145);
      bill.rotation.x = 0.14;
      hGroup.add(band, bill);
    } else if (hatId === 'bucket') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.055, 14), hMat);
      brim.position.set(0, 0.255, 0);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.09, 14), hMat);
      top.position.set(0, 0.31, 0);
      hGroup.add(brim, top);
    } else if (hatId === 'captain') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.13, 0.085, 14), hMat);
      crown.position.set(0, 0.295, -0.01);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.016, 0.11), mat(0x111827, 0.3, 0.4));
      visor.position.set(0, 0.245, 0.125);
      const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.018), mat(0xffc857, 0.25, 0.85));
      emblem.position.set(0, 0.29, 0.135);
      hGroup.add(crown, visor, emblem);
    }
    anchor.add(hGroup);
  }

  group.userData.characterStyle = { shadesId, hatId, hairId, hairColorId };
  return true;
}

