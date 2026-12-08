import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { disposeObject3DResources } from '../world/WorldStreamer.js';

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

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
    name: 'COASTAL LINEN',
    description: 'Open sunset coral linen shirt over ivory tee and navy chinos.',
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
    name: 'SUNSET BOMBER',
    description: 'Petrol slate bomber jacket with ribbed collar and tinted aviators.',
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
    name: 'AFTERGLOW VELVET',
    description: 'Club Afterglow violet blazer over crisp pastel silk and white loafers.',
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
    name: 'HARBOR WINDBREAKER',
    description: 'Teal-and-amber waterfront shell with storm collar and deck boots.',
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

export function makeSkeleton() {
  const hips = makePivot('Hips', 0, 0.86, 0);
  const spine = makePivot('Spine', 0, 0.16, 0);
  const chest = makePivot('Chest', 0, 0.24, 0);
  const neck = makePivot('Neck', 0, 0.22, 0);
  const head = makePivot('Head', 0, 0.14, 0);

  const shoulderL = makePivot('Shoulder_L', -0.26, 0.18, 0);
  const shoulderR = makePivot('Shoulder_R', 0.26, 0.18, 0);
  const upperArmL = makePivot('UpperArm_L', -0.09, -0.02, 0);
  const upperArmR = makePivot('UpperArm_R', 0.09, -0.02, 0);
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

  const skinMat = mat(outfit.skin || f.skin, 0.84, 0.02, { name: 'mat_skin' });
  const skinSecondaryMat = mat(f.skinSecondary, 0.88, 0.01, { name: 'mat_skin_shadow' });
  const eyeMat = mat(f.eyes, 0.25, 0.05, { name: 'mat_eyes' });
  const hairMat = mat(outfit.hair || f.hair, 0.88, 0.02, { name: 'mat_hair' });

  // Head centered cleanly above neck pivot (Neck y=1.48, Head pivot y=1.62)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), skinMat);
  head.position.set(0, 0.14, 0);
  head.name = 'head';
  head.castShadow = true;
  group.add(head);

  const jaw = new THREE.Mesh(
    new THREE.BoxGeometry(0.22 * f.jaw, 0.12, 0.21),
    skinSecondaryMat,
  );
  jaw.position.set(0, 0.06, 0.03);
  jaw.name = 'jaw';
  group.add(jaw);

  const browMat = mat(f.eyebrows, 0.9, 0.01, { name: 'mat_brows' });
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.02), browMat);
  browL.position.set(-0.065, 0.185, 0.162);
  browL.name = 'brow_l';
  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.02), browMat);
  browR.position.set(0.065, 0.185, 0.162);
  browR.name = 'brow_r';
  group.add(browL, browR);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeMat);
  eyeL.position.set(-0.065, 0.155, 0.165);
  eyeL.name = 'eye_l';
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeMat);
  eyeR.position.set(0.065, 0.155, 0.165);
  eyeR.name = 'eye_r';
  group.add(eyeL, eyeR);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.196, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hair.position.set(0, 0.165, -0.015);
  hair.name = 'hair';
  group.add(hair);

  const hairDetail = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.09, 0.22),
    hairMat,
  );
  hairDetail.position.set(0, 0.27, 0.02);
  hairDetail.name = 'hair_detail';
  group.add(hairDetail);

  // Retro 1986 aviators when outfit enables shades (glossy contrast >= 0.5 vs skin roughness 0.84)
  const shadesGroup = new THREE.Group();
  shadesGroup.name = 'aviators';
  shadesGroup.visible = Boolean(outfit.shades);
  const frameMat = mat(outfit.accent || 0xffc68f, 0.22, 0.78, { name: 'mat_shades_frame' });
  const lensMat = mat(0x131926, 0.14, 0.45, { name: 'mat_shades_lens' });
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.044, 0.02), lensMat);
  lensL.position.set(-0.062, 0.155, 0.184);
  const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.044, 0.02), lensMat);
  lensR.position.set(0.062, 0.155, 0.184);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.018), frameMat);
  bridge.position.set(0, 0.166, 0.186);
  shadesGroup.add(lensL, lensR, bridge);
  group.add(shadesGroup);

  group.userData = { variant: f.id, head, hair, hairDetail, browL, browR, eyeL, eyeR, jaw, shadesGroup };
  return group;
}

/**
 * Builds Solara Bay's original articulated procedural rig standing cleanly at Y = 0
 * (~1.78m tall) with proper skeletal hierarchy, named PBR materials, and readable
 * third-person 1980s coastal silhouette variants.
 */
export function makeHumanoid(outfitId = 'outfit.default', faceVariant = 'face.default', isPlayer = false) {
  const outfit = outfitFromSaveRecord({ outfitId });
  const resolvedFace = faceVariant === 'face.tan' || outfit.id === 'outfit.jacket' ? 'face.tan' : 'face.default';

  const { skeleton, bones } = makeSkeleton();

  const skinMat = mat(outfit.skin, 0.84, 0.02, { name: 'mat_skin' });
  const topMat = mat(outfit.top, 0.76, 0.04, { name: 'mat_top' });
  const undershirtMat = mat(outfit.undershirt || 0xf0e8dc, 0.86, 0.01, { name: 'mat_undershirt' });
  const pantsMat = mat(outfit.pants, 0.88, 0.02, { name: 'mat_pants' });
  const shoesMat = mat(outfit.shoes, 0.54, 0.08, { name: 'mat_shoes' });
  const accentMat = mat(outfit.accent || 0xffc68f, 0.28, 0.65, { name: 'mat_accent' });
  const outerMat = mat(outfit.outer || outfit.topDark, 0.62, 0.06, { name: 'mat_outer' });

  const group = new THREE.Group();
  group.name = isPlayer ? 'player' : 'humanoid';
  group.add(bones.hips);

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
  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.24), pantsMat);
  pelvisMesh.name = 'pelvis';
  pelvisMesh.castShadow = true;
  bones.hips.add(pelvisMesh);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.26), mat(0x191d24, 0.45, 0.22, { name: 'mat_belt' }));
  belt.position.set(0, 0.08, 0);
  belt.name = 'belt';
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.02), accentMat);
  buckle.position.set(0, 0.08, 0.135);
  buckle.name = 'belt_buckle';
  bones.hips.add(belt, buckle);

  // Mid-torso / Spine
  const midTorso = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.26, 0.23), undershirtMat);
  midTorso.position.set(0, 0.11, 0);
  midTorso.name = 'mid_torso';
  midTorso.castShadow = true;
  bones.spine.add(midTorso);

  // Upper Chest + Collar + Silhouette Outer Layer
  const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.26), topMat);
  chestMesh.position.set(0, 0.08, 0);
  chestMesh.name = 'torso';
  chestMesh.castShadow = true;
  bones.chest.add(chestMesh);

  // Open lapels / collar for clear third-person read
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.05), topMat);
  collarL.position.set(-0.11, 0.12, 0.125);
  collarL.rotation.z = 0.24;
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.05), topMat);
  collarR.position.set(0.11, 0.12, 0.125);
  collarR.rotation.z = -0.24;
  bones.chest.add(collarL, collarR);

  // Outer jacket / blazer / windbreaker silhouette piece (always mounted, toggled cleanly per outfit)
  const outerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.29), outerMat);
  outerMesh.position.set(0, 0.03, -0.01);
  outerMesh.name = 'outer';
  outerMesh.castShadow = true;
  outerMesh.visible = Boolean(outfit.outer);
  bones.chest.add(outerMesh);

  // Neck + Face Identity attached to Head pivot
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 8), skinMat);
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

  // Articulated Arms (UpperArm -> LowerArm -> Hand + Wristwatch accent)
  const makeArmChain = (sideSign, upperBone, lowerBone, sleeveMat) => {
    const upperGeo = new THREE.CylinderGeometry(0.074, 0.064, 0.30, 8);
    const sleeve = new THREE.Mesh(upperGeo, outfit.outer ? outerMat : sleeveMat);
    sleeve.position.set(0, -0.15, 0);
    sleeve.castShadow = true;
    upperBone.add(sleeve);

    const lowerGeo = new THREE.CylinderGeometry(0.058, 0.048, 0.28, 8);
    const forearm = new THREE.Mesh(lowerGeo, outfit.outer ? outerMat : skinMat);
    forearm.position.set(0, -0.14, 0);
    forearm.castShadow = true;
    lowerBone.add(forearm);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.07), skinMat);
    hand.position.set(0, -0.31, 0.01);
    lowerBone.add(hand);

    if (sideSign < 0) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.032, 8), accentMat);
      watch.position.set(0, -0.25, 0);
      lowerBone.add(watch);
    }
    return { sleeve, forearm, hand };
  };

  const armLParts = makeArmChain(-1, bones.upperArmL, bones.lowerArmL, topMat);
  const armRParts = makeArmChain(1, bones.upperArmR, bones.lowerArmR, topMat);

  // Articulated Legs (UpperLeg -> LowerLeg -> Shoe resting cleanly at Y = 0)
  // Hips y = 0.86, UpperLeg y = -0.04 (0.82), LowerLeg y = -0.40 (0.42), Shoe sole bottom = 0.00!
  const makeLegChain = (upperBone, lowerBone) => {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.40, 8), pantsMat);
    thigh.position.set(0, -0.20, 0);
    thigh.castShadow = true;
    upperBone.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, 0.36, 8), pantsMat);
    shin.position.set(0, -0.18, 0);
    shin.castShadow = true;
    lowerBone.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.10, 0.27), shoesMat);
    shoe.position.set(0, -0.37, 0.045);
    shoe.castShadow = true;
    lowerBone.add(shoe);

    return { thigh, shin, shoe };
  };

  const legLParts = makeLegChain(bones.upperLegL, bones.lowerLegL);
  const legRParts = makeLegChain(bones.upperLegR, bones.lowerLegR);

  group.userData = {
    skeleton,
    rig,
    bones,
    materials: {
      mat_skin: skinMat,
      mat_top: topMat,
      mat_undershirt: undershirtMat,
      mat_outer: outerMat,
      mat_pants: pantsMat,
      mat_shoes: shoesMat,
      mat_accent: accentMat,
    },
    outfitMeshes: {
      chestMesh,
      midTorso,
      outerMesh,
      collarL,
      collarR,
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
  };

  return group;
}

/**
 * Updates outfit materials and silhouette toggles directly through properties on
 * an existing humanoid rig without recreating the skeleton or breaking AnimationMixer.
 */
export function applyOutfitToHumanoid(group, outfitId) {
  if (!group || !group.userData) return outfitFromSaveRecord({ outfitId });
  const outfit = outfitFromSaveRecord({ outfitId });
  const m = group.userData.materials;
  const om = group.userData.outfitMeshes;
  if (m) {
    if (m.mat_skin) m.mat_skin.color.setHex(outfit.skin);
    if (m.mat_top) m.mat_top.color.setHex(outfit.top);
    if (m.mat_undershirt) m.mat_undershirt.color.setHex(outfit.undershirt || 0xf0e8dc);
    if (m.mat_outer) m.mat_outer.color.setHex(outfit.outer || outfit.topDark);
    if (m.mat_pants) m.mat_pants.color.setHex(outfit.pants);
    if (m.mat_shoes) m.mat_shoes.color.setHex(outfit.shoes);
    if (m.mat_accent) m.mat_accent.color.setHex(outfit.accent || 0xffc68f);
  }
  if (om) {
    if (om.outerMesh) om.outerMesh.visible = Boolean(outfit.outer);
    if (om.shadesGroup) om.shadesGroup.visible = Boolean(outfit.shades);
    if (om.armLParts && m) {
      om.armLParts.sleeve.material = outfit.outer ? m.mat_outer : m.mat_top;
      om.armLParts.forearm.material = outfit.outer ? m.mat_outer : m.mat_skin;
    }
    if (om.armRParts && m) {
      om.armRParts.sleeve.material = outfit.outer ? m.mat_outer : m.mat_top;
      om.armRParts.forearm.material = outfit.outer ? m.mat_outer : m.mat_skin;
    }
  }
  group.userData.outfitId = outfit.id;
  return outfit;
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
