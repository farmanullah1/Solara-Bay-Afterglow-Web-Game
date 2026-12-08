import * as THREE from 'three';

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const humanPalette = {
  skin: 0xd5a47f,
  skinDark: 0xc08a65,
  hair: 0x2a2020,
  hairLight: 0x3a2c28,
  eyes: 0x3a2c26,
  shirt: 0xc27d55,
  shirtDark: 0x9a5d3c,
  pants: 0x202a36,
  shoes: 0x15191e,
  jacket: 0x4a4f5a,
  jacketDark: 0x2f3338,
};

const legGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.76, 7);
const armGeo = new THREE.CylinderGeometry(0.105, 0.13, 0.7, 7);
const torsoGeo = new THREE.BoxGeometry(0.64, 0.78, 0.36);
const headGeo = new THREE.SphereGeometry(0.22, 12, 10);
const hairGeo = new THREE.SphereGeometry(0.225, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.54);

const OUTFITS = {
  default: {
    id: 'outfit.default',
    name: 'DEFAULT',
    skin: humanPalette.skin,
    top: humanPalette.shirt,
    topDark: humanPalette.shirtDark,
    pants: humanPalette.pants,
    shoes: humanPalette.shoes,
    outer: null,
    hair: humanPalette.hair,
  },
  jacket: {
    id: 'outfit.jacket',
    name: 'JACKET',
    skin: humanPalette.skinDark,
    top: humanPalette.jacket,
    topDark: humanPalette.jacketDark,
    pants: humanPalette.pants,
    shoes: humanPalette.shoes,
    outer: humanPalette.jacketDark,
    hair: humanPalette.hairLight,
  },
};

const FACE_VARIANTS = {
  default: {
    id: 'face.default',
    name: 'DEFAULT',
    skin: humanPalette.skin,
    skinSecondary: humanPalette.skinDark,
    eyebrows: 0x2a2020,
    eyes: humanPalette.eyes,
    hair: humanPalette.hair,
    hairLight: humanPalette.hairLight,
    jaw: 1.0,
  },
  tan: {
    id: 'face.tan',
    name: 'TAN',
    skin: 0xd2a178,
    skinSecondary: 0xb97a4e,
    eyebrows: 0x241c18,
    eyes: 0x2c201c,
    hair: 0x1d1614,
    hairLight: 0x2c211d,
    jaw: 1.06,
  },
};

const FACE_BY_OUTFIT = {
  [OUTFITS.default.id]: FACE_VARIANTS.default,
  [OUTFITS.jacket.id]: FACE_VARIANTS.tan,
};

export const characterOutfits = OUTFITS;
export const characterFaceVariants = FACE_VARIANTS;

const makeBone = (name) => {
  const bone = new THREE.Bone();
  bone.name = name;
  return bone;
};

export function makeSkeleton() {
  const hips = makeBone('Hips');
  hips.position.set(0, 0.82, 0);

  const spine = makeBone('Spine');
  spine.position.set(0, 0.42, 0);

  const chest = makeBone('Chest');
  chest.position.set(0, 0.32, 0);

  const neck = makeBone('Neck');
  neck.position.set(0, 0.2, 0);

  const head = makeBone('Head');
  head.position.set(0, 0.18, 0);

  const shoulderL = makeBone('Shoulder_L');
  shoulderL.position.set(-0.42, 0.34, 0);
  const shoulderR = makeBone('Shoulder_R');
  shoulderR.position.set(0.42, 0.34, 0);

  const upperArmL = makeBone('UpperArm_L');
  upperArmL.position.set(0, -0.34, 0);
  const upperArmR = makeBone('UpperArm_R');
  upperArmR.position.set(0, -0.34, 0);

  const upperLegL = makeBone('UpperLeg_L');
  upperLegL.position.set(-0.17, -0.38, 0);
  const upperLegR = makeBone('UpperLeg_R');
  upperLegR.position.set(0.17, -0.38, 0);

  hips.add(spine);
  spine.add(chest);
  chest.add(neck);
  neck.add(head);
  chest.add(shoulderL);
  chest.add(shoulderR);
  shoulderL.add(upperArmL);
  shoulderR.add(upperArmR);
  hips.add(upperLegL);
  hips.add(upperLegR);

  const skeleton = new THREE.Skeleton([
    hips, spine, chest, neck, head,
    shoulderL, shoulderR,
    upperArmL, upperArmR,
    upperLegL, upperLegR,
  ]);

  hips.updateMatrixWorld(true);
  return skeleton;
}

export function makeFaceGroup(faceVariant = 'default') {
  const f = FACE_VARIANTS[faceVariant] || FACE_VARIANTS.default;
  const group = new THREE.Group();
  group.name = 'face';

  const skinMat = mat(f.skin, 0.88);
  const skinSecondaryMat = mat(f.skinSecondary, 0.88);

  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 1.86;
  head.name = 'head';
  group.add(head);

  const jaw = new THREE.Mesh(
    new THREE.SphereGeometry(0.175 * f.jaw, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
    skinSecondaryMat,
  );
  jaw.position.set(0, 1.79, 0.09);
  jaw.name = 'jaw';
  group.add(jaw);

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.02), mat(f.eyebrows, 0.9));
  browL.position.set(-0.1, 1.9, 0.19);
  browL.name = 'brow_l';
  group.add(browL);

  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.02), mat(f.eyebrows, 0.9));
  browR.position.set(0.1, 1.9, 0.19);
  browR.name = 'brow_r';
  group.add(browR);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(f.eyes, 0.4));
  eyeL.position.set(-0.1, 1.88, 0.2);
  eyeL.name = 'eye_l';
  group.add(eyeL);

  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(f.eyes, 0.4));
  eyeR.position.set(0.1, 1.88, 0.2);
  eyeR.name = 'eye_r';
  group.add(eyeR);

  const hair = new THREE.Mesh(hairGeo, mat(f.hair, 0.85));
  hair.position.y = 1.94;
  hair.name = 'hair';
  group.add(hair);

  const hairDetail = new THREE.Mesh(
    new THREE.SphereGeometry(0.215, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.4),
    mat(f.hairLight, 0.9),
  );
  hairDetail.position.set(0, 1.92, 0.05);
  hairDetail.name = 'hair_detail';
  group.add(hairDetail);

  group.userData = { variant: faceVariant, head, hair, hairDetail, browL, browR, eyeL, eyeR, jaw };
  return group;
}

export function makeHumanoid(outfitId = 'outfit.default', faceVariant = 'face.default', isPlayer = false) {
  const outfit = characterOutfits[outfitId] || characterOutfits.default;
  const face = FACE_BY_OUTFIT[outfitId] || faceVariant;

  const skeleton = makeSkeleton();
  const skinMat = mat(outfit.skin, 0.88);
  const topMat = mat(outfit.top, 0.77, 0.02);
  const pantsMat = mat(outfit.pants, 0.9);
  const shoesMat = mat(outfit.shoes, 0.95);
  const outerMat = outfit.outer ? mat(outfit.outer, 0.8, 0.02) : null;

  const group = new THREE.Group();
  group.name = 'player';
  group.add(skeleton.bones[0]);

  const rig = {};

  const torso = new THREE.Mesh(torsoGeo, topMat);
  torso.position.y = 1.28;
  torso.name = 'torso';
  torso.castShadow = true;
  rig.chest = torso;
  group.add(torso);

  const outer = outerMat
    ? new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.4), outerMat)
    : null;
  if (outer) {
    outer.position.y = 1.28;
    outer.name = 'outer';
    outer.castShadow = true;
    rig.outer = outer;
    group.add(outer);
  }

  const headGroup = makeFaceGroup(face.id);
  headGroup.position.y = 0;
  rig.head = headGroup.userData.head;
  rig.hair = headGroup.userData.hair;
  rig.hairDetail = headGroup.userData.hairDetail;
  rig.browL = headGroup.userData.browL;
  rig.browR = headGroup.userData.browR;
  rig.eyeL = headGroup.userData.eyeL;
  rig.eyeR = headGroup.userData.eyeR;
  rig.jaw = headGroup.userData.jaw;
  group.add(headGroup);

  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.17, 0.38, 0);
  legL.name = 'leg_l';
  legL.castShadow = true;
  rig.legL = legL;
  group.add(legL);

  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.17, 0.38, 0);
  legR.name = 'leg_r';
  legR.castShadow = true;
  rig.legR = legR;
  group.add(legR);

  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.34), shoesMat);
  shoeL.position.set(-0.17, 0.18, 0.04);
  shoeL.name = 'shoe_l';
  rig.shoeL = shoeL;
  group.add(shoeL);

  const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.34), shoesMat);
  shoeR.position.set(0.17, 0.18, 0.04);
  shoeR.name = 'shoe_r';
  rig.shoeR = shoeR;
  group.add(shoeR);

  const armLM = new THREE.Mesh(armGeo, skinMat);
  armLM.position.set(-0.42, -0.34, 0);
  armLM.name = 'arm_l';
  armLM.castShadow = true;
  rig.armL = armLM;
  group.add(armLM);

  const armRM = new THREE.Mesh(armGeo, skinMat);
  armRM.position.set(0.42, -0.34, 0);
  armRM.name = 'arm_r';
  armRM.castShadow = true;
  rig.armR = armRM;
  group.add(armRM);

  group.userData = {
    skeleton,
    rig,
    outfitId,
    faceVariant: face.id,
    isPlayer,
    walkPhase: Math.random() * Math.PI * 2,
  };

  return group;
}

export function outfitFromSaveRecord(record) {
  if (!record || typeof record !== 'object') return characterOutfits.default;
  if (typeof record.outfitId === 'string' && characterOutfits[record.outfitId]) {
    return characterOutfits[record.outfitId];
  }
  if (typeof record.outfit === 'string' && characterOutfits[record.outfit]) {
    return characterOutfits[record.outfit];
  }
  return characterOutfits.default;
}

export function outfitSaveRecord(outfitId) {
  return {
    outfitId: characterOutfits[outfitId] ? outfitId : characterOutfits.default.id,
  };
}
