import * as THREE from 'three';
import { clamp, lerp } from '../engine/Time.js';
import { AnimationGraph } from './AnimationGraph.js';
import { audio } from '../audio/AudioSystem.js';
import { makeHumanoid as makeSkeletonHumanoid, createContactShadowDisc, updateContactShadowHeight } from './CharacterModel.js';
import { MOVEMENT_CONFIG, mergeMovementConfig } from '../data/movement-config.js';
import { RaycastVehicleController } from './RaycastVehicleController.js';
import { getPaintFinishDef, getWindowTintDef } from '../data/economy/customization-catalog.js';
import { WORLD_BOUNDS } from '../data/world-bounds.js';

export function computeWetGripScale(wetness = 0) {
  const w = Math.max(0, Math.min(1, Number(wetness) || 0));
  if (w <= 0.25) return 1.0;
  const t = (w - 0.25) / 0.75;
  return 1.0 - t * 0.24;
}

const STRIPE_HEX_MAP = Object.freeze({
  cyan: 0x00f0ff,
  gold: 0xffb347,
  magenta: 0xff3fa4,
});
const UNDERGLOW_HEX_MAP = Object.freeze({
  cyan: 0x00f0ff,
  magenta: 0xff3fa4,
  amber: 0xffb347,
  emerald: 0x4ade80,
});
let _underglowGlowTex = null;
function getUnderglowTexture() {
  if (_underglowGlowTex || typeof document === 'undefined') return _underglowGlowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.38)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _underglowGlowTex = tex;
  return tex;
}

let _headlightBeamTex = null;
function getHeadlightBeamTexture() {
  if (_headlightBeamTex || typeof document === 'undefined') return _headlightBeamTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.createLinearGradient !== 'function') return null;
  const grad = ctx.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, 'rgba(255,232,189,0.58)');
  grad.addColorStop(0.42, 'rgba(255,226,175,0.22)');
  grad.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.globalCompositeOperation = 'destination-in';
  const side = ctx.createLinearGradient(0, 0, 128, 0);
  side.addColorStop(0, 'rgba(255,255,255,0)');
  side.addColorStop(0.28, 'rgba(255,255,255,1)');
  side.addColorStop(0.72, 'rgba(255,255,255,1)');
  side.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, 128, 128);
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _headlightBeamTex = tex;
  return tex;
}

let _tailHaloTex = null;
function getTailHaloTexture() {
  if (_tailHaloTex || typeof document === 'undefined') return _tailHaloTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.createRadialGradient !== 'function') return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,65,80,0.95)');
  grad.addColorStop(0.45, 'rgba(255,35,60,0.42)');
  grad.addColorStop(1, 'rgba(255,20,40,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _tailHaloTex = tex;
  return tex;
}

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3(0, -1, 0);
const _probeDir = new THREE.Vector3();
const _slopeNormal = new THREE.Vector3(0, 1, 0);
const _downhill = new THREE.Vector3();
const _worldNormalMat = new THREE.Matrix3();
const _downVec = new THREE.Vector3(0, -1, 0);
const _moveAxes = { forward: 0, right: 0 };
const _dodgeFallback = new THREE.Vector3();

const expBlend = (rate, dt) => 1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt));
export function makeHumanoid(clothing = 0x315c67, isPlayer = false, outfitId = 'outfit.default', faceVariant = 'face.default') {
  const group = makeSkeletonHumanoid(outfitId, faceVariant, isPlayer);
  if (typeof clothing === 'number') {
    const top = group.userData.rig && group.userData.rig.chest;
    if (top && top.material) top.material.color.setHex(clothing);
  }
  return group;
}

function makeExtrudedBoxGeometry(width, height, length, radius = 0.12, bevel = 0.05) {
  const hw = (width - bevel * 2) * 0.5;
  const hl = (length - bevel * 2) * 0.5;
  const r = Math.min(radius, hw * 0.45, hl * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hl);
  s.lineTo(hw - r, -hl);
  s.quadraticCurveTo(hw, -hl, hw, -hl + r);
  s.lineTo(hw, hl - r);
  s.quadraticCurveTo(hw, hl, hw - r, hl);
  s.lineTo(-hw + r, hl);
  s.quadraticCurveTo(-hw, hl, -hw, hl - r);
  s.lineTo(-hw, -hl + r);
  s.quadraticCurveTo(-hw, -hl, -hw + r, -hl);
  const geo = new THREE.ExtrudeGeometry(s, {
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

export function makeVehicleMesh(defId = 'vehicle.coupe', color = 0xd54d46, police = false) {
  const group = new THREE.Group();
  const isBike = defId === 'vehicle.motorcycle';
  const isSport = defId === 'vehicle.sport';
  const isMuscle = defId === 'vehicle.muscle';
  const isGolfCart = defId === 'vehicle.golf-cart';
  const isFlatbed = defId === 'vehicle.flatbed';
  const isVan = defId === 'vehicle.van';
  const isCompact = defId === 'vehicle.compact';

  const paint = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.14,
    metalness: 0.56,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    ior: 1.5,
    envMapIntensity: 1.25,
  });

  const wheels = [];
  const wheelSteerPivots = [];
  const rimMeshes = [];
  const headlightMats = [];
  const taillightMats = [];
  const paintMeshes = [];

  if (isBike) {
    // 2-wheel coastal motorcycle with front fork steering pivot, fuel tank, seat & exhaust
    const frameMat = mat(0x20262e, 0.48, 0.52);
    const chromeMat = mat(0xdce6f0, 0.12, 0.96, { envMapIntensity: 1.35 });
    const frame = new THREE.Mesh(makeExtrudedBoxGeometry(0.28, 0.36, 1.38, 0.06, 0.025), frameMat);
    frame.position.set(0, 0.54, 0);
    frame.castShadow = true;
    group.add(frame);

    const tank = new THREE.Mesh(makeExtrudedBoxGeometry(0.46, 0.32, 0.72, 0.12, 0.045), paint);
    tank.position.set(0, 0.84, 0.24);
    tank.castShadow = true;
    group.add(tank);
    paintMeshes.push(tank);

    const cowl = new THREE.Mesh(makeExtrudedBoxGeometry(0.44, 0.28, 0.52, 0.10, 0.04), paint);
    cowl.position.set(0, 0.86, 0.68);
    cowl.rotation.x = 0.25;
    group.add(cowl);
    paintMeshes.push(cowl);

    const seat = new THREE.Mesh(makeExtrudedBoxGeometry(0.36, 0.15, 0.78, 0.08, 0.025), mat(0x16191e, 0.86, 0.04));
    seat.position.set(0, 0.76, -0.34);
    group.add(seat);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x88c8d8,
      roughness: 0.1,
      metalness: 0.12,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.76,
    });
    const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.05), glassMat);
    windscreen.position.set(0, 1.08, 0.78);
    windscreen.rotation.x = -0.45;
    group.add(windscreen);

    for (const sx of [-0.22, 0.22]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.94, 10), chromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(sx, 0.34, -0.52);
      group.add(pipe);
    }

    // Front steering fork + wheel pivot
    const forkPivot = new THREE.Group();
    forkPivot.position.set(0, 0.38, 0.86);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.66, 0.10), chromeMat);
    fork.position.set(0, 0.3, -0.06);
    fork.rotation.x = -0.24;
    forkPivot.add(fork);
    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.055, 0.075), frameMat);
    handlebar.position.set(0, 0.64, -0.1);
    forkPivot.add(handlebar);

    const tireMat = mat(0x13171c, 0.92, 0.04);
    const makeMotoWheel = () => {
      const wGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.18, 16), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.195, 12), chromeMat);
      rim.rotation.z = Math.PI / 2;
      wGroup.add(tire, rim);
      return wGroup;
    };
    const frontWheel = makeMotoWheel();
    forkPivot.add(frontWheel);
    wheels.push(frontWheel);
    wheelSteerPivots.push(forkPivot);
    group.add(forkPivot);

    const rearWheel = makeMotoWheel();
    rearWheel.position.set(0, 0.38, -0.84);
    group.add(rearWheel);
    wheels.push(rearWheel);

    const headMat = new THREE.MeshStandardMaterial({ color: 0xffefcb, emissive: 0xffc36d, emissiveIntensity: 0.9 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), headMat);
    head.position.set(0, 0.86, 0.92);
    group.add(head);
    headlightMats.push(headMat);

    const tailMat = new THREE.MeshStandardMaterial({ color: 0xff655d, emissive: 0xd83232, emissiveIntensity: 0.7 });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.08), tailMat);
    tail.position.set(0, 0.72, -0.96);
    group.add(tail);
    taillightMats.push(tailMat);

    const contactShadow = createContactShadowDisc(0.75, 1.45);
    group.add(contactShadow);

    group.userData = {
      defId,
      vehicleClass: 'motorcycle',
      baseColor: color,
      contactShadow,
      wheels,
      wheelSteerPivots,
      paintMeshes,
      bodyMesh: tank,
      hoodMesh: cowl,
      glassMesh: windscreen,
      headlightMats,
      taillightMats,
      doorTargetAngle: 0,
      doorAngle: 0,
      doorHoldTimer: 0,
    };
    return group;
  }

  // Four-wheeled vehicles (coupe, sedan, compact, sport, muscle, golf-cart, van, flatbed)
  const bodyW = isGolfCart ? 1.56 : (isFlatbed ? 2.28 : (isVan ? 2.18 : 2.1));
  const bodyH = isGolfCart ? 0.44 : (isFlatbed ? 0.56 : (isVan ? 0.94 : (isSport ? 0.50 : 0.62)));
  const bodyL = isGolfCart ? 3.05 : (isFlatbed ? 5.25 : (isSport ? 4.35 : (isMuscle ? 4.42 : (isCompact ? 3.55 : (isVan ? 4.45 : 4.15)))));
  const bodyY = isGolfCart ? 0.58 : (isFlatbed ? 0.78 : (isVan ? 0.92 : (isSport ? 0.68 : 0.76)));

  const trimMat = mat(0x192029, 0.82, 0.16);
  const chromeMat = mat(0xdce6f0, 0.12, 0.96, { envMapIntensity: 1.35 });
  const rotorMat = mat(0x6e7884, 0.36, 0.78);

  const body = new THREE.Mesh(makeExtrudedBoxGeometry(bodyW, bodyH, bodyL, 0.16, 0.055), paint);
  body.position.y = bodyY;
  body.castShadow = true;
  group.add(body);
  paintMeshes.push(body);

  // Side rocker skirts & wheel arch contrast trim
  const skirtGeo = new THREE.BoxGeometry(bodyW + 0.05, 0.12, bodyL * 0.52);
  const skirt = new THREE.Mesh(skirtGeo, trimMat);
  skirt.position.set(0, bodyY - bodyH * 0.42, 0);
  group.add(skirt);

  // Hood detail (beveled power bulge; tilts slightly when damaged)
  const hood = new THREE.Mesh(makeExtrudedBoxGeometry(bodyW * 0.82, 0.10, bodyL * 0.29, 0.12, 0.025), paint);
  hood.position.set(0, bodyY + bodyH * 0.5 + 0.02, bodyL * 0.28);
  hood.castShadow = true;
  group.add(hood);
  paintMeshes.push(hood);

  // Front grille + rear license plate recess
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.08), trimMat);
  grille.position.set(0, bodyY + 0.02, bodyL * 0.5 + 0.01);
  group.add(grille);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.04), mat(0xefe6d4, 0.62, 0.05));
  plate.position.set(0, bodyY - 0.06, -(bodyL * 0.5 + 0.02));
  group.add(plate);

  // Twin chrome exhaust tips
  for (const ex of [-0.52, 0.52]) {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.18, 10), chromeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(ex, 0.38, -(bodyL * 0.5 + 0.03));
    group.add(tip);
  }

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: police ? 0x1d2834 : 0x5c8b99,
    roughness: 0.08,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.84,
  });
  const cabinW = isGolfCart ? 1.38 : (isFlatbed ? 1.98 : (isVan ? 1.94 : (isSport ? 1.56 : 1.64)));
  const cabinH = isGolfCart ? 0.85 : (isFlatbed ? 0.96 : (isVan ? 0.78 : (isSport ? 0.54 : 0.72)));
  const cabinL = isGolfCart ? 1.85 : (isFlatbed ? 1.55 : (isVan ? 2.95 : (isCompact ? 1.92 : 2.12)));
  const cabinZ = isGolfCart ? -0.15 : (isFlatbed ? 1.48 : (isVan ? -0.35 : -0.18));
  if (isGolfCart) {
    // Open-air golf cart canopy posts + beige bench seat + rear bag rack
    const postMat = mat(0xd8dde4, 0.35, 0.65);
    for (const px of [-0.62, 0.62]) {
      for (const pz of [-0.92, 0.62]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.02, 6), postMat);
        post.position.set(px, bodyY + bodyH * 0.5 + 0.48, pz);
        group.add(post);
      }
    }
    const seat = new THREE.Mesh(makeExtrudedBoxGeometry(1.24, 0.24, 0.74, 0.05, 0.02), mat(0xd6bf9b, 0.85, 0.02));
    seat.position.set(0, bodyY + bodyH * 0.5 + 0.14, -0.12);
    const bagRack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.48), mat(0x2d4a5c, 0.7, 0.1));
    bagRack.position.set(0, bodyY + bodyH * 0.5 + 0.24, -1.12);
    group.add(seat, bagRack);
  }
  const cabin = new THREE.Mesh(makeExtrudedBoxGeometry(cabinW, isGolfCart ? 0.14 : cabinH, cabinL, 0.18, 0.045), glassMat);
  cabin.position.set(0, isGolfCart ? bodyY + bodyH * 0.5 + 0.94 : bodyY + bodyH * 0.5 + cabinH * 0.45, cabinZ);
  cabin.castShadow = true;
  if (!isGolfCart) group.add(cabin);

  // Sculpted cabin pillars & roof cap
  const roof = new THREE.Mesh(makeExtrudedBoxGeometry(cabinW * 0.96, 0.12, cabinL * (isGolfCart ? 1.02 : 0.84), 0.14, 0.03), paint);
  roof.position.set(0, isGolfCart ? bodyY + bodyH * 0.5 + 1.02 : cabin.position.y + cabinH * 0.48 + 0.03, cabinZ);
  group.add(roof);
  paintMeshes.push(roof);

  // Side mirrors
  for (const mx of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.12), trimMat);
    mirror.position.set(mx * (bodyW * 0.52), bodyY + bodyH * 0.5 + 0.08, cabinZ + cabinL * 0.34);
    group.add(mirror);
  }

  if (isSport) {
    // Low aero front splitter & rear wing spoiler
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.1, 0.34), trimMat);
    splitter.position.set(0, 0.36, bodyL * 0.5 + 0.08);
    group.add(splitter);
    const wing = new THREE.Mesh(makeExtrudedBoxGeometry(1.96, 0.08, 0.34, 0.04, 0.015), paint);
    wing.position.set(0, bodyY + bodyH * 0.5 + 0.28, -bodyL * 0.46);
    group.add(wing);
    paintMeshes.push(wing);
  }

  if (isMuscle) {
    // Chrome supercharger blower scoop + twin racing stripes + ducktail spoiler
    const blower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.56), chromeMat);
    blower.position.set(0, bodyY + bodyH * 0.5 + 0.14, bodyL * 0.22);
    const stripeMat = mat(0xf5f5f0, 0.3, 0.1);
    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, bodyL * 0.32), stripeMat);
    stripeL.position.set(-0.22, bodyY + bodyH * 0.5 + 0.08, bodyL * 0.28);
    const stripeR = stripeL.clone();
    stripeR.position.x = 0.22;
    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 0.22), paint);
    ducktail.position.set(0, bodyY + bodyH * 0.5 + 0.09, -bodyL * 0.45);
    group.add(blower, stripeL, stripeR, ducktail);
    paintMeshes.push(ducktail);
  }

  if (isFlatbed) {
    // Steel cargo flatbed deck + hazard side rails + winch bulkhead
    const deck = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.06, 0.16, 3.15), mat(0x283340, 0.72, 0.45));
    deck.position.set(0, bodyY + bodyH * 0.5 + 0.08, -0.92);
    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.92, 0.85, 0.14), trimMat);
    bulkhead.position.set(0, bodyY + bodyH * 0.5 + 0.45, 0.58);
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x7a4b00, emissiveIntensity: 0.4, roughness: 0.4 });
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 3.1), railMat);
    railL.position.set(-(bodyW * 0.5 - 0.08), bodyY + bodyH * 0.5 + 0.24, -0.92);
    const railR = railL.clone();
    railR.position.x = bodyW * 0.5 - 0.08;
    group.add(deck, bulkhead, railL, railR);
  }

  const bump = new THREE.Mesh(makeExtrudedBoxGeometry(bodyW + 0.06, 0.18, 0.28, 0.06, 0.02), trimMat);
  bump.position.set(0, 0.48, bodyL * 0.5);
  group.add(bump);
  const bump2 = bump.clone();
  bump2.position.z = -bodyL * 0.5;
  group.add(bump2);

  // Articulated hinged doors on driver (-X) and passenger (+X) sides for enter/exit animation
  const doorMat = paint.clone();
  paintMeshes.push({ material: doorMat });
  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(-bodyW * 0.505, bodyY + 0.06, 0.62);
  const driverDoorLeaf = new THREE.Mesh(makeExtrudedBoxGeometry(0.08, 0.50, 1.18, 0.02, 0.012), doorMat);
  driverDoorLeaf.position.set(0, 0, -0.59);
  const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.16), chromeMat);
  handleL.position.set(-0.045, 0.12, -0.95);
  driverDoorPivot.add(driverDoorLeaf, handleL);
  group.add(driverDoorPivot);

  const passengerDoorPivot = new THREE.Group();
  passengerDoorPivot.position.set(bodyW * 0.505, bodyY + 0.06, 0.62);
  const passengerDoorLeaf = new THREE.Mesh(makeExtrudedBoxGeometry(0.08, 0.50, 1.18, 0.02, 0.012), doorMat);
  passengerDoorLeaf.position.set(0, 0, -0.59);
  const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.16), chromeMat);
  handleR.position.set(0.045, 0.12, -0.95);
  passengerDoorPivot.add(passengerDoorLeaf, handleR);
  group.add(passengerDoorPivot);

  const wheelRadius = isGolfCart ? 0.32 : (isFlatbed ? 0.48 : (isVan ? 0.45 : (isCompact ? 0.40 : 0.42)));
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 16);
  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, 0.295, 12);
  const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.48, wheelRadius * 0.48, 0.24, 10);
  const tireMat = mat(0x13171c, 0.94, 0.04);
  const wheelZ = bodyL * 0.31;
  const wheelX = bodyW * 0.5 + 0.03;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(sx * wheelX, wheelRadius + 0.04, sz * wheelZ);
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      wheelPivot.add(wheel);
      const hub = new THREE.Mesh(rimGeo, chromeMat);
      hub.rotation.z = Math.PI / 2;
      hub.userData.baseRadius = wheelRadius;
      wheelPivot.add(hub);
      rimMeshes.push(hub);
      const rotor = new THREE.Mesh(rotorGeo, rotorMat);
      rotor.rotation.z = Math.PI / 2;
      wheelPivot.add(rotor);
      group.add(wheelPivot);
      wheels.push(wheel);
      if (sz > 0) wheelSteerPivots.push(wheelPivot);
    }
  }

  const headMat = new THREE.MeshStandardMaterial({ color: 0xffefcb, emissive: 0xffc36d, emissiveIntensity: 0.9 });
  headlightMats.push(headMat);
  for (const x of [-0.7, 0.7]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), headMat);
    light.position.set(x, bodyY + 0.08, bodyL * 0.5 + 0.03);
    group.add(light);
  }
  // Dual soft additive headlight beam cones projected gently onto the road ahead
  const beamGroup = new THREE.Group();
  beamGroup.name = 'headlight_beams';
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe8bd,
    map: getHeadlightBeamTexture(),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const x of [-0.7, 0.7]) {
    const cone = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 12.5), beamMat);
    cone.rotation.x = -Math.PI * 0.5;
    cone.position.set(x * 1.18, 0.09, bodyL * 0.5 + 6.35);
    cone.renderOrder = 2;
    beamGroup.add(cone);
  }
  beamGroup.visible = false;
  beamGroup.userData.beamMaterial = beamMat;
  group.add(beamGroup);

  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff655d, emissive: 0xd83232, emissiveIntensity: 0.75 });
  taillightMats.push(tailMat);
  for (const x of [-0.7, 0.7]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), tailMat);
    light.position.set(x, bodyY + 0.08, -(bodyL * 0.5 + 0.03));
    group.add(light);
  }
  // Rear brake/reverse glow halo sprites
  const tailHaloGroup = new THREE.Group();
  tailHaloGroup.name = 'taillight_halos';
  const tailHaloMat = new THREE.MeshBasicMaterial({
    color: 0xff2942,
    map: getTailHaloTexture(),
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const x of [-0.7, 0.7]) {
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.85), tailHaloMat);
    halo.position.set(x, bodyY + 0.08, -(bodyL * 0.5 + 0.11));
    halo.renderOrder = 2;
    tailHaloGroup.add(halo);
  }
  tailHaloGroup.userData.haloMaterial = tailHaloMat;
  group.add(tailHaloGroup);

  // Exhaust backfire pop cones at twin tailpipes
  const exhaustFlashGroup = new THREE.Group();
  exhaustFlashGroup.name = 'exhaust_flashes';
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xff9f38,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const x of [-0.52, 0.52]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 7), flashMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(x, 0.32, -(bodyL * 0.5 + 0.36));
    exhaustFlashGroup.add(flame);
  }
  exhaustFlashGroup.visible = false;
  exhaustFlashGroup.userData.flashMaterial = flashMat;
  group.add(exhaustFlashGroup);
  if (police) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.28), trimMat);
    bar.position.set(0, roof.position.y + 0.11, -0.15);
    group.add(bar);
    const red = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xff404b, emissive: 0xff1026, emissiveIntensity: 1.7 }),
    );
    red.position.set(-0.25, roof.position.y + 0.21, -0.15);
    group.add(red);
    const blue = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x409bff, emissive: 0x165aff, emissiveIntensity: 1.7 }),
    );
    blue.position.set(0.25, roof.position.y + 0.21, -0.15);
    group.add(blue);
    group.userData.siren = [red, blue];
  }
  const contactShadow = createContactShadowDisc(bodyW * 0.68, bodyL * 0.58);
  group.add(contactShadow);

  group.userData.defId = defId;
  group.userData.vehicleClass = isSport
    ? 'sports'
    : (isMuscle ? 'muscle'
      : (isGolfCart ? 'golf-cart'
        : (isFlatbed ? 'flatbed'
          : (isVan ? 'utility-van'
            : (isCompact ? 'compact' : 'sedan')))));
  group.userData.baseColor = color;
  group.userData.contactShadow = contactShadow;
  group.userData.wheels = wheels;
  group.userData.rimMeshes = rimMeshes;
  group.userData.wheelSteerPivots = wheelSteerPivots;
  group.userData.paintMeshes = paintMeshes;
  group.userData.bodyDims = { w: bodyW, h: bodyH, l: bodyL, y: bodyY };
  group.userData.bodyMesh = body;
  group.userData.hoodMesh = hood;
  group.userData.glassMesh = cabin;
  group.userData.plateMesh = plate;
  group.userData.headlightMats = headlightMats;
  group.userData.taillightMats = taillightMats;
  group.userData.headlightBeams = beamGroup;
  group.userData.taillightHalos = tailHaloGroup;
  group.userData.exhaustFlashes = exhaustFlashGroup;
  group.userData.driverDoorPivot = driverDoorPivot;
  group.userData.passengerDoorPivot = passengerDoorPivot;
  group.userData.doorTargetAngle = 0;
  group.userData.doorAngle = 0;
  group.userData.doorHoldTimer = 0;
  return group;
}

export function applyPlateTextureToVehicle(mesh, plateText = 'PALM 85', maxAnisotropy = 4) {
  const target = mesh?.userData?.lod0 || mesh;
  const plateMesh = target?.userData?.plateMesh || mesh?.userData?.plateMesh;
  if (!plateMesh || !plateMesh.material) return false;
  const text = String(plateText || 'PALM 85').toUpperCase().slice(0, 7) || 'PALM 85';
  plateMesh.userData.plateText = text;
  if (typeof document === 'undefined') return true;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.fillStyle = '#f6efe0';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#ff6b35';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#0c8a88';
  ctx.fillRect(10, 10, 236, 24);
  ctx.fillStyle = '#fff5e6';
  ctx.font = '700 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PALM MIRAGE · 85', 128, 22);
  ctx.fillStyle = '#112233';
  ctx.font = '900 44px monospace';
  ctx.fillText(text, 128, 78);

  if (plateMesh.userData.plateTexture && typeof plateMesh.userData.plateTexture.dispose === 'function') {
    plateMesh.userData.plateTexture.dispose();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, Number(maxAnisotropy) || 4));
  tex.needsUpdate = true;
  plateMesh.userData.plateTexture = tex;
  plateMesh.material.map = tex;
  plateMesh.material.color.setHex(0xffffff);
  plateMesh.material.needsUpdate = true;
  return true;
}

export function applyVehicleStyleToMesh(mesh, style = null) {
  const target = mesh?.userData?.lod0 || mesh;
  if (!target || typeof target.add !== 'function') return false;
  const stripeId = typeof style?.stripeId === 'string' ? style.stripeId : 'none';
  const underglowId = typeof style?.underglowId === 'string' ? style.underglowId : 'none';
  const paintFinish = typeof style?.paintFinish === 'string' ? style.paintFinish : 'gloss';
  const rimStyle = typeof style?.rimStyle === 'string' ? style.rimStyle : 'stock';
  const spoilerStyle = typeof style?.spoilerStyle === 'string' ? style.spoilerStyle : 'none';
  const windowTint = typeof style?.windowTint === 'string' ? style.windowTint : 'clear';
  const hornTone = typeof style?.hornTone === 'string' ? style.hornTone : 'stock';

  // Apply paint finish (gloss / metallic / matte / pearl) across body paint materials
  const finishDef = getPaintFinishDef(paintFinish);
  if (Array.isArray(target.userData?.paintMeshes)) {
    for (const pm of target.userData.paintMeshes) {
      const m = pm?.material;
      if (!m || !m.isMeshPhysicalMaterial) continue;
      m.roughness = finishDef.roughness;
      m.metalness = finishDef.metalness;
      m.clearcoat = finishDef.clearcoat;
      m.clearcoatRoughness = finishDef.clearcoatRoughness;
      m.envMapIntensity = finishDef.envMapIntensity !== undefined ? finishDef.envMapIntensity : 1.25;
      m.needsUpdate = true;
    }
  }

  // Apply window tint level & metallic mirror sheen
  const tintDef = getWindowTintDef(windowTint);
  const glassMat = target.userData?.glassMesh?.material;
  if (glassMat) {
    glassMat.color.setHex(tintDef.color);
    glassMat.opacity = tintDef.opacity;
    glassMat.roughness = tintDef.roughness;
    glassMat.metalness = tintDef.metalness;
    glassMat.needsUpdate = true;
  }

  // Apply custom wheel rim style (color/metalness + visual profile scale)
  if (Array.isArray(target.userData?.rimMeshes) && target.userData.rimMeshes.length > 0) {
    const rimPalette = {
      stock: { color: 0xdce6f0, roughness: 0.12, metalness: 0.96, scale: 1.0 },
      'five-spoke': { color: 0xeef5fc, roughness: 0.08, metalness: 0.98, scale: 1.08 },
      'deep-dish': { color: 0xe3b857, roughness: 0.18, metalness: 0.92, scale: 1.12 },
      wire: { color: 0xcbd5e1, roughness: 0.14, metalness: 0.95, scale: 1.04 },
      'turbo-fan': { color: 0x1ee2f0, roughness: 0.24, metalness: 0.82, scale: 1.15 },
    };
    const rp = rimPalette[rimStyle] || rimPalette.stock;
    for (const rim of target.userData.rimMeshes) {
      if (!rim) continue;
      if (!rim.userData.customRimMat) {
        rim.material = rim.material.clone();
        rim.userData.customRimMat = true;
      }
      rim.material.color.setHex(rp.color);
      rim.material.roughness = rp.roughness;
      rim.material.metalness = rp.metalness;
      rim.scale.set(rp.scale, 1.0, rp.scale);
    }
  }

  // Build / toggle rear spoiler kit on 4-wheel vehicles
  const dims = target.userData?.bodyDims;
  if (dims) {
    let spoilerGroup = target.userData?.spoilerGroup || null;
    if (spoilerStyle !== 'none') {
      if (!spoilerGroup) {
        spoilerGroup = new THREE.Group();
        spoilerGroup.name = 'custom_spoiler';
        target.add(spoilerGroup);
        target.userData.spoilerGroup = spoilerGroup;
      }
      while (spoilerGroup.children.length > 0) {
        const ch = spoilerGroup.children.pop();
        if (ch.geometry) ch.geometry.dispose();
        if (ch.material) ch.material.dispose();
      }
      const deckY = dims.y + dims.h * 0.5;
      const deckZ = -(dims.l * 0.45);
      const wingMat = target.userData.bodyMesh?.material
        ? target.userData.bodyMesh.material.clone()
        : new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.25, metalness: 0.65 });
      const strutMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.5, metalness: 0.7 });

      if (spoilerStyle === 'lip') {
        const lip = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.9, 0.08, 0.2), wingMat);
        lip.position.set(0, deckY + 0.05, deckZ);
        lip.castShadow = true;
        spoilerGroup.add(lip);
      } else if (spoilerStyle === 'street-wing') {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.96, 0.07, 0.34), wingMat);
        blade.position.set(0, deckY + 0.24, deckZ);
        blade.rotation.x = 0.08;
        blade.castShadow = true;
        for (const sx of [-dims.w * 0.28, dims.w * 0.28]) {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.16), strutMat);
          strut.position.set(sx, deckY + 0.12, deckZ);
          spoilerGroup.add(strut);
        }
        spoilerGroup.add(blade);
      } else if (spoilerStyle === 'gt-wing') {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 1.12, 0.06, 0.44), wingMat);
        blade.position.set(0, deckY + 0.44, deckZ - 0.08);
        blade.rotation.x = 0.14;
        blade.castShadow = true;
        for (const sx of [-dims.w * 0.34, dims.w * 0.34]) {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.2), strutMat);
          strut.position.set(sx, deckY + 0.22, deckZ - 0.05);
          spoilerGroup.add(strut);
        }
        for (const ex of [-dims.w * 0.56, dims.w * 0.56]) {
          const plate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.46), strutMat);
          plate.position.set(ex, deckY + 0.44, deckZ - 0.08);
          spoilerGroup.add(plate);
        }
        spoilerGroup.add(blade);
      }
      spoilerGroup.visible = true;
    } else if (spoilerGroup) {
      spoilerGroup.visible = false;
    }
  }

  // Ensure twin racing-stripe overlay group
  let stripeGroup = target.userData?.stripeGroup || null;
  const stripeHex = STRIPE_HEX_MAP[stripeId] ?? null;
  if (stripeHex !== null) {
    if (!stripeGroup) {
      stripeGroup = new THREE.Group();
      stripeGroup.name = 'racing_stripes';
      const sMat = new THREE.MeshStandardMaterial({
        color: stripeHex,
        roughness: 0.28,
        metalness: 0.25,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const hoodL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 4.18), sMat);
      hoodL.position.set(-0.22, 0.96, 0);
      const hoodR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 4.18), sMat);
      hoodR.position.set(0.22, 0.96, 0);
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 1.92), sMat);
      roofL.position.set(-0.22, 1.49, -0.18);
      const roofR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 1.92), sMat);
      roofR.position.set(0.22, 1.49, -0.18);
      stripeGroup.add(hoodL, hoodR, roofL, roofR);
      stripeGroup.userData.stripeMat = sMat;
      target.add(stripeGroup);
      target.userData.stripeGroup = stripeGroup;
    } else if (stripeGroup.userData?.stripeMat) {
      stripeGroup.userData.stripeMat.color.setHex(stripeHex);
    }
    stripeGroup.visible = true;
  } else if (stripeGroup) {
    stripeGroup.visible = false;
  }

  // Ensure soft ground-projected neon underglow plane (no PointLight overhead)
  let underglowMesh = target.userData?.underglowMesh || null;
  const glowHex = UNDERGLOW_HEX_MAP[underglowId] ?? null;
  if (glowHex !== null) {
    if (!underglowMesh) {
      const geo = new THREE.PlaneGeometry(3.2, 5.6);
      geo.rotateX(-Math.PI / 2);
      const glowMat = new THREE.MeshBasicMaterial({
        color: glowHex,
        map: getUnderglowTexture(),
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      underglowMesh = new THREE.Mesh(geo, glowMat);
      underglowMesh.name = 'neon_underglow';
      underglowMesh.position.set(0, 0.06, 0);
      target.add(underglowMesh);
      target.userData.underglowMesh = underglowMesh;
    } else if (underglowMesh.material) {
      underglowMesh.material.color.setHex(glowHex);
    }
    underglowMesh.visible = true;
  } else if (underglowMesh) {
    underglowMesh.visible = false;
  }

  target.userData.vehicleStyle = { stripeId, underglowId, paintFinish, rimStyle, spoilerStyle, windowTint, hornTone };
  return true;
}

export function makeCar(color = 0xd54d46, police = false, defId = 'vehicle.coupe') {
  return makeVehicleMesh(defId, color, police);
}

/**
 * Wraps a vehicle mesh in a 3-tier THREE.LOD (LOD0 full hero, LOD1 2-part body+cabin,
 * LOD2 unlit impostor box) and mirrors LOD0 userData so paint/door/wheel helpers remain intact.
 */
export function makeVehicleLOD(defId = 'vehicle.coupe', color = 0xd54d46, police = false) {
  const lod = new THREE.LOD();
  const lod0 = makeVehicleMesh(defId, color, police);
  const vClass = lod0.userData.vehicleClass || 'sedan';
  const isMoto = vClass === 'motorcycle';
  const isSport = vClass === 'sports';
  const isMuscle = vClass === 'muscle';
  const isGolfCart = vClass === 'golf-cart';
  const isFlatbed = vClass === 'flatbed';
  const isVan = vClass === 'utility-van';
  const isCompact = vClass === 'compact';

  const bw = isMoto ? 0.64 : (isGolfCart ? 1.56 : (isFlatbed ? 2.28 : (isVan ? 2.18 : 2.1)));
  const bh = isMoto ? 0.68 : (isGolfCart ? 0.44 : (isFlatbed ? 0.56 : (isVan ? 0.94 : (isSport ? 0.50 : 0.62))));
  const bl = isMoto ? 2.05 : (isGolfCart ? 3.05 : (isFlatbed ? 5.25 : (isSport ? 4.35 : (isMuscle ? 4.42 : (isCompact ? 3.55 : (isVan ? 4.45 : 4.15))))));
  const by = isMoto ? 0.62 : (isGolfCart ? 0.58 : (isFlatbed ? 0.78 : (isVan ? 0.92 : (isSport ? 0.68 : 0.76))));

  // LOD1: simplified 2-box chassis + cabin mesh (45m+)
  const lod1 = new THREE.Group();
  const midMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25 });
  const body1 = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bl), midMat);
  body1.position.y = by;
  body1.castShadow = true;
  lod1.add(body1);
  if (!isMoto) {
    const cab1 = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.78, bh * 0.92, bl * 0.52),
      new THREE.MeshStandardMaterial({ color: police ? 0x2b3540 : 0x5c7680, roughness: 0.4 }),
    );
    cab1.position.set(0, by + bh * 0.85, -0.15);
    lod1.add(cab1);
  }

  // LOD2: single unlit box impostor (95m+)
  const lod2 = new THREE.Mesh(
    new THREE.BoxGeometry(bw, bh * 1.45, bl),
    new THREE.MeshBasicMaterial({ color }),
  );
  lod2.position.y = by + bh * 0.2;

  lod.addLevel(lod0, 0);
  lod.addLevel(lod1, 45);
  lod.addLevel(lod2, 95);
  lod.userData = { ...lod0.userData, lodGroup: lod, lod0 };
  return lod;
}


export class CharacterController {
  constructor(mesh, worldBuilder, physics = null, configOverrides = null) {
    this.mesh = mesh;
    this.worldBuilder = worldBuilder;
    this.physics = physics;
    this.config = mergeMovementConfig(configOverrides);
    this.state = {
      velocity: v3(),
      yaw: 0,
      health: 100,
      stamina: this.config.stamina.max,
      cash: 2450,
      wanted: 0,
      inVehicle: false,
      inBoat: false,
      moving: false,
      swimming: false,
      crouch: false,
      prone: false,
      walking: false,
      stumble: false,
      sliding: false,
      grounded: true,
      coyoteActive: false,
      posture: 'stand',
      cameraHeight: this.config.postures.stand.cameraHeight,
      slopeAngleDeg: 0,
      surfaceType: 'dry',
      turnRate: 0,
      traversalType: null,
      justRecovered: false,
      lastLanding: null,
      raycastGrounded: false,
       groundSupportCount: 5,
       dodging: false,
       dodgeIFrames: false,
       heavyBreathing: 0,
       sprintBank: 0,
       pivotLean: 0,
       leanRoll: 0,
       leanPitch: 0,
       footBobOffset: 0,
       recoveryPuff: false,
       sprinting: false,
       skidding: false,
       swimState: 'dry',
       landingKind: null,
       lastFallDamage: 0,
       footPlantSide: 'left',
     };
    this.mesh.position.set(0, 0, 53);
    this.verticalVel = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this._prevJumpHeld = false;
    this._prevProneHeld = false;
    this._wasSwimming = false;
    this._dockClimbTarget = null;
    this._jumpCutApplied = false;
    this.sprintExhausted = false;
    this.crouch = false;
    this.crouchTimer = 0;
    this.prone = false;
    this.stumbleTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeDuration = 0.38;
    this.dodgeIFramesTimer = 0;
    this.dodgeCooldownTimer = 0;
    this.dodgeSpeed = 12.2;
    this._dodgeDir = new THREE.Vector3(0, 0, 1);
    this.customCollisionBoxes = null;
    this.customBounds = null;
    this._raycaster = new THREE.Raycaster();
    this._walkableMeshes = [];
    this._traversal = null;
    this.lastSafeGroundPos = new THREE.Vector3(0, 0, 53);
    this._wetness = 0;
    this.coverSystem = null;
    this.anim = new AnimationGraph(this.mesh.userData);
    // Mako movement-feel scratch state (zero-allocation, reused).
    this._pivotTimer = 0;
    this._pivotDustEmitted = false;
    this._crouchSprintBurstTimer = 0;
    this._footPlantPhase = 0;
    this._lastMoveDir = new THREE.Vector2(0, 0);
    this._sprintBank = 0;
    this._prevSpeed = 0;
    this._wasSprinting = false;
    this._breathPhase = 0;
  }

  isDodging() {
    return this.dodgeTimer > 0;
  }

  hasDodgeIFrames() {
    return this.dodgeIFramesTimer > 0;
  }

  dodgeRoll(dirVec = null, opts = {}) {
    if (this.state.inVehicle || this.state.inBoat || this.state.swimming) return false;
    if (!this.grounded || this._traversal || this.dodgeTimer > 0 || this.dodgeCooldownTimer > 0) return false;
    const duration = Math.max(0.22, Number(opts.duration) || 0.38);
    const iFrames = Math.max(0.15, Number(opts.iFrameDuration) || 0.34);
    const cooldown = Math.max(duration, Number(opts.cooldown) || 0.55);
    const speed = Math.max(6, Number(opts.speed) || 12.2);

    if (dirVec && (dirVec.x * dirVec.x + dirVec.z * dirVec.z) > 0.001) {
      this._dodgeDir.set(dirVec.x, 0, dirVec.z).normalize();
    } else if ((this.state.velocity.x * this.state.velocity.x + this.state.velocity.z * this.state.velocity.z) > 0.05) {
      this._dodgeDir.set(this.state.velocity.x, 0, this.state.velocity.z).normalize();
    } else {
      const yaw = this.state.yaw || 0;
      this._dodgeDir.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    }

    // Wall-safe dodge: disallow rolling head-first into an immediate solid wall
    if (this.worldBuilder && typeof this.worldBuilder.collidesWithBuildings === 'function') {
      _dodgeFallback.set(
        this.mesh.position.x + this._dodgeDir.x * 0.95,
        this.mesh.position.y,
        this.mesh.position.z + this._dodgeDir.z * 0.95,
      );
      if (this.worldBuilder.collidesWithBuildings(_dodgeFallback, 0.42, { allowWater: true, y: this.mesh.position.y })) {
        return false;
      }
    }

    this.dodgeDuration = duration;
    this.dodgeTimer = duration;
    this.dodgeIFramesTimer = iFrames;
    this.dodgeCooldownTimer = cooldown;
    this.dodgeSpeed = speed;
    this.prone = false;
    this.crouchTimer = 0;
    this.state.dodging = true;
    this.state.dodgeIFrames = true;
    if (this.coverSystem && this.coverSystem.active && typeof this.coverSystem.exitCover === 'function') {
      this.coverSystem.exitCover();
    }
    return true;
  }

  setCoverSystem(coverSystem) {
    this.coverSystem = coverSystem || null;
  }

  setConfig(overrides) {
    this.config = mergeMovementConfig(overrides);
  }

  setWalkableMeshes(meshes) {
    this._walkableMeshes = Array.isArray(meshes) ? meshes.filter(Boolean) : [];
  }

  setWetness(wetness = 0) {
    this._wetness = clamp(Number(wetness) || 0, 0, 1);
  }

  setInteriorCollision(boxes, bounds) {
    this.customCollisionBoxes = boxes;
    this.customBounds = bounds;
  }

  clearInteriorCollision() {
    this.customCollisionBoxes = null;
    this.customBounds = null;
  }

  _getWalkableList() {
    if (this._walkableMeshes.length > 0) return this._walkableMeshes;
    if (this.worldBuilder && typeof this.worldBuilder.getWalkableMeshes === 'function') {
      return this.worldBuilder.getWalkableMeshes();
    }
    return [];
  }

  _sampleGround(x, z, currentY) {
    let groundY = 0;
    let raycastHit = false;
    let slopeDeg = 0;
    _slopeNormal.set(0, 1, 0);

    const inInterior = Boolean(this.customCollisionBoxes);
    if (!inInterior && this.worldBuilder && typeof this.worldBuilder.groundHeightAt === 'function') {
      groundY = this.worldBuilder.groundHeightAt(x, z);
      // Estimate analytic slope angle via small finite-difference stencil
      const eps = 0.35;
      const hx1 = this.worldBuilder.groundHeightAt(x + eps, z);
      const hx0 = this.worldBuilder.groundHeightAt(x - eps, z);
      const hz1 = this.worldBuilder.groundHeightAt(x, z + eps);
      const hz0 = this.worldBuilder.groundHeightAt(x, z - eps);
      const dx = (hx1 - hx0) / (2 * eps);
      const dz = (hz1 - hz0) / (2 * eps);
      if (Math.abs(dx) > 0.001 || Math.abs(dz) > 0.001) {
        _slopeNormal.set(-dx, 1, -dz).normalize();
        slopeDeg = Math.acos(clamp(_slopeNormal.y, -1, 1)) * (180 / Math.PI);
      }
    }

    if (!inInterior && this.worldBuilder && typeof this.worldBuilder.getStuntRamps === 'function') {
      const ramps = this.worldBuilder.getStuntRamps() || [];
      for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        const dx = x - r.x;
        const dz = z - r.z;
        if (Math.abs(dx) < r.hx && Math.abs(dz) < r.hz) {
          const t = clamp((dz + r.hz) / (r.hz * 2), 0, 1);
          const rampH = t * r.height;
          if (rampH > groundY) {
            groundY = rampH;
            const slopeRad = Math.atan2(r.height, r.hz * 2);
            _slopeNormal.set(0, Math.cos(slopeRad), -Math.sin(slopeRad)).normalize();
            slopeDeg = slopeRad * (180 / Math.PI);
          }
        }
      }
    }

    // Multi-ray ground detection (center + 4 edge rim probes) across Three.js walkable meshes & Rapier world
    let supportCount = 0;
    const walkables = !inInterior ? this._getWalkableList() : [];
    const probeOffsets = [
      [0, 0],
      [0.32, 0],
      [-0.32, 0],
      [0, 0.32],
      [0, -0.32],
    ];

    if (walkables.length > 0) {
      const castStartY = Math.max(currentY, groundY) + this.config.stepping.maxClimbableLedgeHeight + 0.6;
      let walkableCenterHit = false;
      let walkableHits = 0;
      let bestWalkY = groundY;
      for (let pIdx = 0; pIdx < probeOffsets.length; pIdx++) {
        const [ox, oz] = probeOffsets[pIdx];
        _rayOrigin.set(x + ox, castStartY, z + oz);
        this._raycaster.set(_rayOrigin, _rayDir);
        this._raycaster.near = 0.01;
        this._raycaster.far = castStartY + 4.0;
        const hits = this._raycaster.intersectObjects(walkables, true);
        for (let i = 0; i < hits.length; i++) {
          const hit = hits[i];
          const hitY = hit.point.y;
          if (hitY <= currentY + this.config.stepping.maxStepHeight + 0.08 && hitY >= groundY - 0.05) {
            walkableHits++;
            if (pIdx === 0) walkableCenterHit = true;
            if (hitY > bestWalkY) bestWalkY = hitY;
            if (pIdx === 0 && hit.face && hit.object) {
              _worldNormalMat.getNormalMatrix(hit.object.matrixWorld);
              _slopeNormal.copy(hit.face.normal).applyMatrix3(_worldNormalMat).normalize();
              if (_slopeNormal.y < 0) _slopeNormal.negate();
              slopeDeg = Math.acos(clamp(_slopeNormal.y, -1, 1)) * (180 / Math.PI);
            }
            break;
          }
        }
      }
      // Require center support OR at least 2 edge rays to prevent false grounding on a thin edge
      if (walkableCenterHit || walkableHits >= 2) {
        groundY = bestWalkY;
        raycastHit = true;
        supportCount = Math.max(supportCount, walkableHits);
      }
    }

    if (!inInterior && this.physics && typeof this.physics.castGroundProbe === 'function' && this.physics.isWasmReady()) {
      const probe = this.physics.castGroundProbe(x, currentY, z, 0.34, 1.6);
      if (probe && probe.grounded && probe.groundY !== null) {
        if (probe.groundY >= groundY - 0.05 && probe.groundY <= currentY + this.config.stepping.maxStepHeight + 0.08) {
          groundY = probe.groundY;
          raycastHit = true;
          supportCount = Math.max(supportCount, probe.hitCount);
          if (probe.normal && slopeDeg < 1) {
            _slopeNormal.copy(probe.normal);
            slopeDeg = Math.acos(clamp(_slopeNormal.y, -1, 1)) * (180 / Math.PI);
          }
        }
      }
    }

    // Also evaluate authored steppable/climbable collision tops if player is standing atop them
    if (!inInterior && this.worldBuilder && typeof this.worldBuilder.getBuildingCollision === 'function') {
      const cols = this.worldBuilder.getBuildingCollision();
      for (let i = 0; i < cols.length; i++) {
        const b = cols[i];
        if (!b || b.isOpen || (!b.steppable && !b.climbable)) continue;
        const topY = b.topY ?? b.h ?? 0;
        if (Math.abs(x - b.x) <= b.hx + 0.2 && Math.abs(z - b.z) <= b.hz + 0.2) {
          if (currentY >= topY - this.config.stepping.maxStepHeight - 0.05 && topY > groundY) {
            groundY = topY;
            raycastHit = true;
            supportCount = Math.max(supportCount, 3);
          }
        }
      }
    }

    let surfaceType = 'dry';
    let friction = 1.0;
    if (!inInterior && this.worldBuilder && typeof this.worldBuilder.getSurfaceAt === 'function') {
      const s = this.worldBuilder.getSurfaceAt(x, z);
      surfaceType = s.surface || 'dry';
      friction = s.friction ?? 1.0;
    }
    if (surfaceType === 'dry' && this._wetness > 0.45) {
      surfaceType = 'wet';
      friction = Math.min(friction, 0.55);
    }

    return {
      groundY,
      raycastHit,
      supportCount: raycastHit ? supportCount : 5,
      slopeDeg,
      normal: _slopeNormal,
      surfaceType,
      friction,
    };
  }

  _probeStepAndLedge(pos, moveDir) {
    if (moveDir.lengthSq() < 0.001) return null;
    const cfg = this.config.stepping;
    const probeDist = cfg.stepProbeDistance;
    _probeDir.copy(moveDir).normalize();

    // Check raycast against walkable step/ledge meshes at ankle vs step height vs ledge height
    const walkables = this._getWalkableList();
    if (walkables.length > 0) {
      _rayOrigin.set(pos.x, pos.y + 0.1, pos.z);
      this._raycaster.set(_rayOrigin, _probeDir);
      this._raycaster.near = 0.05;
      this._raycaster.far = probeDist;
      const lowHits = this._raycaster.intersectObjects(walkables, true);
      if (lowHits.length > 0) {
        // Test if clear above maxStepHeight
        _rayOrigin.set(pos.x, pos.y + cfg.maxStepHeight + 0.06, pos.z);
        this._raycaster.set(_rayOrigin, _probeDir);
        const stepHits = this._raycaster.intersectObjects(walkables, true);
        if (stepHits.length === 0) {
          // Cast down at lookahead point to find exact step top
          const lx = pos.x + _probeDir.x * probeDist;
          const lz = pos.z + _probeDir.z * probeDist;
          const downSample = this._sampleGround(lx, lz, pos.y + cfg.maxStepHeight);
          const stepDelta = downSample.groundY - pos.y;
          if (stepDelta > 0.04 && stepDelta <= cfg.maxStepHeight + 0.04) {
            return { kind: 'step', targetY: downSample.groundY };
          }
        }
        // Test if clear above maxClimbableLedgeHeight
        _rayOrigin.set(pos.x, pos.y + cfg.maxClimbableLedgeHeight + 0.06, pos.z);
        this._raycaster.set(_rayOrigin, _probeDir);
        const ledgeHits = this._raycaster.intersectObjects(walkables, true);
        if (ledgeHits.length === 0) {
          const obj = lowHits[0].object;
          const box = new THREE.Box3().setFromObject(obj);
          const climbH = box.max.y - pos.y;
          if (climbH > cfg.maxStepHeight && climbH <= cfg.maxClimbableLedgeHeight + 0.05) {
            return {
              kind: 'auto-climb',
              targetY: box.max.y,
              targetX: pos.x + _probeDir.x * 0.72,
              targetZ: pos.z + _probeDir.z * 0.72,
            };
          }
        }
      }
    }

    // Fallback: inspect authored steppable/climbable collision AABBs ahead
    if (this.worldBuilder && typeof this.worldBuilder.getBuildingCollision === 'function') {
      const cols = this.worldBuilder.getBuildingCollision();
      const px = pos.x + _probeDir.x * 0.58;
      const pz = pos.z + _probeDir.z * 0.58;
      for (let i = 0; i < cols.length; i++) {
        const b = cols[i];
        if (!b || b.isOpen || (!b.steppable && !b.climbable)) continue;
        if (Math.abs(px - b.x) <= b.hx + 0.35 && Math.abs(pz - b.z) <= b.hz + 0.35) {
          const topY = b.topY ?? b.h ?? 0;
          const delta = topY - pos.y;
          if (delta > 0.04 && delta <= cfg.maxStepHeight + 0.04) {
            return { kind: 'step', targetY: topY };
          }
          if (b.climbable && delta > cfg.maxStepHeight && delta <= cfg.maxClimbableLedgeHeight + 0.05) {
            return {
              kind: 'auto-climb',
              targetY: topY,
              targetX: pos.x + _probeDir.x * 0.78,
              targetZ: pos.z + _probeDir.z * 0.78,
            };
          }
        }
      }
    }

    return null;
  }

  findNearbyAffordance() {
    if (this.customCollisionBoxes || this.state.inVehicle || this.state.swimming) return null;
    if (!this.worldBuilder || typeof this.worldBuilder.getMovementAffordances !== 'function') return null;
    const list = this.worldBuilder.getMovementAffordances();
    const pos = this.mesh.position;
    let best = null;
    let bestDist = Infinity;

    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const reach = a.type === 'door'
        ? this.config.interactions.doorReach
        : (a.type === 'vault' ? this.config.interactions.vaultReach : this.config.interactions.ledgeReach);
      const dx = pos.x - a.x;
      const dz = pos.z - a.z;
      const distEdge = Math.hypot(
        Math.max(0, Math.abs(dx) - (a.hx || 0.5)),
        Math.max(0, Math.abs(dz) - (a.hz || 0.5)),
      );
      if (distEdge <= reach && distEdge < bestDist) {
        best = a;
        bestDist = distEdge;
      }
    }
    return best;
  }

  triggerContextualAction() {
    if (this._traversal) return null;
    const aff = this.findNearbyAffordance();
    if (!aff) return null;

    if (aff.type === 'door' && this.worldBuilder && typeof this.worldBuilder.toggleDoor === 'function') {
      const toggled = this.worldBuilder.toggleDoor(aff.id);
      return { kind: 'door', affordance: toggled || aff };
    }

    const pos = this.mesh.position;
    if (aff.type === 'vault') {
      // Stamina micro-cost to vault; insufficient stamina refuses the vault.
      const vaultCost = this.config.vault?.staminaCost ?? 8;
      if (this.state.stamina !== undefined && this.state.stamina < vaultCost) return null;
      if (this.state.stamina !== undefined) this.state.stamina = Math.max(0, this.state.stamina - vaultCost);
      // Hop cleanly across the low barrier from current side to opposite side
      const dx = aff.x - pos.x;
      const dz = aff.z - pos.z;
      const alongX = (aff.hx || 0.4) < (aff.hz || 0.4);
      const sx = alongX ? (dx >= 0 ? 1 : -1) : 0;
      const sz = alongX ? 0 : (dz >= 0 ? 1 : -1);
      const endPos = new THREE.Vector3(
        alongX ? aff.x + sx * ((aff.hx || 0.35) + 0.85) : pos.x,
        0,
        alongX ? pos.z : aff.z + sz * ((aff.hz || 0.35) + 0.85),
      );
      if (this.worldBuilder && this.worldBuilder.groundHeightAt) {
        endPos.y = this.worldBuilder.groundHeightAt(endPos.x, endPos.z);
      }
      this._traversal = {
        type: 'vault',
        startPos: pos.clone(),
        endPos,
        peakY: (aff.topY || 0.85) + 0.38,
        elapsed: 0,
        duration: this.config.interactions.vaultDuration,
      };
      this.state.traversalType = 'vault';
      this.prone = false;
      this.crouch = false;
      return { kind: 'vault', affordance: aff };
    }

    if (aff.type === 'ledge') {
      if ((aff.topY || 0) - pos.y > this.config.stepping.maxClimbableLedgeHeight + 0.2) return null;
      const dirX = aff.x - pos.x;
      const dirZ = aff.z - pos.z;
      const len = Math.max(0.01, Math.hypot(dirX, dirZ));
      const endPos = new THREE.Vector3(
        clamp(pos.x + (dirX / len) * 1.05, aff.x - aff.hx + 0.25, aff.x + aff.hx - 0.25),
        aff.topY || 1.0,
        clamp(pos.z + (dirZ / len) * 1.05, aff.z - aff.hz + 0.25, aff.z + aff.hz - 0.25),
      );
      this._traversal = {
        type: 'climb',
        startPos: pos.clone(),
        endPos,
        peakY: (aff.topY || 1.0) + 0.2,
        elapsed: 0,
        duration: this.config.interactions.climbDuration,
      };
      this.state.traversalType = 'climb';
      this.prone = false;
      this.crouch = false;
      return { kind: 'climb', affordance: aff };
    }

    return null;
  }

  /**
   * Check whether Mako has overhead clearance to stand up (checks low ceilings,
   * overhangs, and parked/active vehicle canopies).
   */
  hasOverheadClearance(pos = this.mesh.position, requiredHeight = 1.75) {
    if (!pos) return true;
    if (this.worldBuilder && typeof this.worldBuilder.getCeilingHeightAt === 'function') {
      const ceil = this.worldBuilder.getCeilingHeightAt(pos.x, pos.z);
      if (Number.isFinite(ceil) && ceil - pos.y < requiredHeight) return false;
    }
    if (this.worldBuilder && typeof this.worldBuilder.getBuildingCollision === 'function') {
      const boxes = this.worldBuilder.getBuildingCollision();
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (!b || b.isOpen || !b.minY) continue;
        if (Math.abs(pos.x - b.x) <= (b.hx || 0) + 0.35 && Math.abs(pos.z - b.z) <= (b.hz || 0) + 0.35) {
          if (b.minY > pos.y + 0.25 && b.minY - pos.y < requiredHeight) return false;
        }
      }
    }
    return true;
  }

  /**
   * Detect a nearby dry dock, pier, Coral Keys boat slip, or shoreline edge
   * while swimming so Mako can climb out cleanly onto land.
   */
  findDockClimbTarget(pos = this.mesh.position) {
    if (!this.state.swimming || !this.worldBuilder || typeof this.worldBuilder.getWaterDepthAt !== 'function') {
      return null;
    }
    const reach = this.config.water?.dockClimbReach || 3.2;
    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [0.707, 0.707], [0.707, -0.707], [-0.707, 0.707], [-0.707, -0.707],
    ];
    for (let dist = 1.4; dist <= reach; dist += 0.9) {
      for (let i = 0; i < dirs.length; i++) {
        const tx = clamp(pos.x + dirs[i][0] * dist, WORLD_BOUNDS.minX + 1.5, WORLD_BOUNDS.maxX - 1.5);
        const tz = clamp(pos.z + dirs[i][1] * dist, WORLD_BOUNDS.minZ + 1.5, WORLD_BOUNDS.maxZ - 1.5);
        const depth = this.worldBuilder.getWaterDepthAt(tx, tz);
        if (depth <= 0.35) {
          const ty = typeof this.worldBuilder.groundHeightAt === 'function'
            ? Math.max(0, this.worldBuilder.groundHeightAt(tx, tz))
            : 0;
          _dodgeFallback.set(tx, ty, tz);
          const blocked = this.worldBuilder.collidesWithBuildings
            && this.worldBuilder.collidesWithBuildings(_dodgeFallback, 0.45, { allowWater: false, y: ty });
          if (!blocked) {
            return { x: tx, y: ty, z: tz, label: 'CLIMB DOCK' };
          }
        }
      }
    }
    return null;
  }

  climbOutOfWater() {
    if (!this.state.swimming || this._traversal) return false;
    const target = this.findDockClimbTarget(this.mesh.position);
    if (!target) return false;
    this._traversal = {
      type: 'climb',
      startPos: this.mesh.position.clone(),
      endPos: new THREE.Vector3(target.x, target.y, target.z),
      peakY: Math.max(target.y, this.mesh.position.y) + 0.45,
      elapsed: 0,
      duration: 0.46,
    };
    this.state.traversalType = 'climb';
    this.state.swimming = false;
    this._wasSwimming = false;
    this.state.swimState = 'dry';
    return true;
  }

  recoverToSafeGround() {
    this.mesh.position.copy(this.lastSafeGroundPos);
    this.state.velocity.set(0, 0, 0);
    this.verticalVel = 0;
    this.grounded = true;
    this.state.grounded = true;
    this.state.sliding = false;
    this.state.justRecovered = true;
    this._traversal = null;
    this.state.traversalType = null;
  }

  update(dt, input, cameraYaw) {
    if (this.state.inVehicle || this.state.inBoat) return;
    const safeDt = clamp(dt || 0.016, 0.0005, 0.05);
    this.state.justRecovered = false;
    this.state.lastLanding = null;

    // Active authored vault / ledge climb traversal arc
    if (this._traversal) {
      const tr = this._traversal;
      tr.elapsed += safeDt;
      const u = clamp(tr.elapsed / Math.max(0.05, tr.duration), 0, 1);
      this.mesh.position.x = lerp(tr.startPos.x, tr.endPos.x, u);
      this.mesh.position.z = lerp(tr.startPos.z, tr.endPos.z, u);
      const baseY = lerp(tr.startPos.y, tr.endPos.y, u);
      const arc = Math.sin(u * Math.PI) * Math.max(0.15, tr.peakY - baseY);
      this.mesh.position.y = baseY + arc;
      this.verticalVel = 0;
      this.grounded = u >= 1;
      this.state.grounded = this.grounded;
      this.state.traversalType = tr.type;
      if (u >= 1) {
        this.mesh.position.copy(tr.endPos);
        this._traversal = null;
        this.state.traversalType = null;
      }
      return;
    }

    this.crouchTimer = Math.max(0, this.crouchTimer - safeDt);
    this.stumbleTimer = Math.max(0, this.stumbleTimer - safeDt);
    this.dodgeCooldownTimer = Math.max(0, this.dodgeCooldownTimer - safeDt);
    this.dodgeIFramesTimer = Math.max(0, this.dodgeIFramesTimer - safeDt);
    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - safeDt);
    }
    this.state.dodging = this.dodgeTimer > 0;
    this.state.dodgeIFrames = this.dodgeIFramesTimer > 0;

    const crouchHeld = typeof input.crouchHeld === 'function'
      ? input.crouchHeld()
      : (typeof input.isPressed === 'function' && input.isPressed('KeyC'));
    if (crouchHeld) {
      this.crouchTimer = Math.max(this.crouchTimer, 0.25);
      this.prone = false;
    }
    const proneHeld = typeof input.proneHeld === 'function'
      ? input.proneHeld()
      : (typeof input.isPressed === 'function' && input.isPressed('KeyZ'));
    if (proneHeld && !this._prevProneHeld) {
      if (this.prone) {
        // Chain prone -> crouch -> stand smoothly
        this.prone = false;
        this.crouchTimer = Math.max(this.crouchTimer, 0.45);
      } else {
        this.prone = true;
        this.crouchTimer = 0;
      }
    }
    this._prevProneHeld = proneHeld;

    const inInterior = Boolean(this.customCollisionBoxes);
    const waterDepth = (!inInterior && this.worldBuilder && this.worldBuilder.getWaterDepthAt)
      ? this.worldBuilder.getWaterDepthAt(this.mesh.position.x, this.mesh.position.z)
      : 0;
    const wCfg = this.config.water || { wadeDepth: 0.45, swimDepth: 0.75, exitSwimDepth: 0.60 };
    const swimThreshold = this._wasSwimming ? (wCfg.exitSwimDepth ?? 0.60) : (wCfg.swimDepth ?? 0.75);
    const isSwimming = waterDepth > swimThreshold;
    this._wasSwimming = isSwimming;
    this.state.swimming = isSwimming;
    if (this.mesh.userData) this.mesh.userData.swimming = isSwimming;

    // 1. Camera-relative semantic movement axes with normalized diagonal input
    _forward.set(Math.sin(cameraYaw), 0, Math.cos(cameraYaw));
    _right.set(-Math.cos(cameraYaw), 0, Math.sin(cameraYaw));
    _move.set(0, 0, 0);
    if (typeof input.moveAxes === 'function') {
      input.moveAxes(_moveAxes);
      if (_moveAxes.forward !== 0) _move.addScaledVector(_forward, _moveAxes.forward);
      if (_moveAxes.right !== 0) _move.addScaledVector(_right, _moveAxes.right);
    } else if (typeof input.isPressed === 'function') {
      if (input.isPressed('KeyW') || input.isPressed('ArrowUp')) _move.add(_forward);
      if (input.isPressed('KeyS') || input.isPressed('ArrowDown')) _move.sub(_forward);
      if (input.isPressed('KeyD') || input.isPressed('ArrowRight')) _move.add(_right);
      if (input.isPressed('KeyA') || input.isPressed('ArrowLeft')) _move.sub(_right);
    }
    this.state.moving = _move.lengthSq() > 0.001;
    if (this.state.moving) _move.normalize();

    if (this.coverSystem && this.coverSystem.active && !isSwimming) {
      this.prone = false;
      this.crouchTimer = Math.max(this.crouchTimer, 0.16);
      const filtered = this.coverSystem.filterMovement(_move);
      if (filtered && filtered !== _move) {
        _move.copy(filtered);
        this.state.moving = _move.lengthSq() > 0.001;
        if (this.state.moving) _move.normalize();
      }
    }
    this.state.inCover = Boolean(this.coverSystem && this.coverSystem.active);
    this.state.peeking = Boolean(this.coverSystem && this.coverSystem.peeking);

    const walkMode = typeof input.walkHeld === 'function' ? input.walkHeld() : false;
    const wantSprint = typeof input.sprintHeld === 'function' && input.sprintHeld() && this.state.moving && !this.prone && !this.crouch;
    const cfgStam = this.config.stamina;
    if (this.state.stamina === undefined) this.state.stamina = cfgStam.max;

    if (isSwimming) {
      const drainRate = wantSprint ? cfgStam.swimSprintDrainPerSec : cfgStam.swimDrainPerSec;
      this.state.stamina = Math.max(0, this.state.stamina - drainRate * safeDt);
      if (this.state.stamina <= 0) {
        this.state.health = Math.max(0, (this.state.health ?? 100) - cfgStam.exhaustedHealthDrainPerSec * safeDt);
      }
      this.sprintExhausted = this.state.stamina <= 0;
    } else if (wantSprint && !this.sprintExhausted && this.state.stamina > 0) {
      this.state.stamina = Math.max(0, this.state.stamina - cfgStam.sprintDrainPerSec * safeDt);
      if (this.state.stamina === 0) this.sprintExhausted = true;
    } else {
      const regenMult = this.prone
        ? cfgStam.proneRegenBonus
        : (this.crouch ? cfgStam.crouchRegenBonus : 1.0);
      this.state.stamina = Math.min(cfgStam.max, this.state.stamina + cfgStam.regenPerSec * regenMult * safeDt);
      if (this.state.stamina >= cfgStam.recoveryThreshold) this.sprintExhausted = false;
    }

    // Heavy-breathing shoulder expansion signal (<25% stamina) for the animator.
    const stamFrac = cfgStam.max > 0 ? this.state.stamina / cfgStam.max : 1;
    this.state.heavyBreathing = stamFrac < 0.25 ? clamp((0.25 - stamFrac) / 0.25, 0, 1) : 0;

    const postureCfg = this.prone
      ? this.config.postures.prone
      : (this.crouch ? this.config.postures.crouch : this.config.postures.stand);
    const sprint = wantSprint && postureCfg.allowSprint && !this.sprintExhausted && !this.state.sliding;
    this.state.walking = Boolean(walkMode && !sprint && !this.crouch && !this.prone && this.state.moving);

    // Track distinct swim gait state (dry / wade / tread / freestyle / sprint)
    if (isSwimming) {
      this.state.swimState = !this.state.moving ? 'tread' : (sprint ? 'sprint' : 'freestyle');
    } else if (waterDepth > (wCfg.wadeDepth ?? 0.45)) {
      this.state.swimState = 'wade';
    } else {
      this.state.swimState = 'dry';
    }

    // 180° pivot brake: detect sprint-speed direction reversal and apply a
    // momentary brake + lean, emitting a skid/dust-puff signal.
    if (this.state.moving && this._lastMoveDir.lengthSq() > 0.001) {
      const dot = _move.x * this._lastMoveDir.x + _move.z * this._lastMoveDir.z;
      const angleDeg = Math.acos(clamp(dot, -1, 1)) * (180 / Math.PI);
      const brakeAngle = this.config.acceleration.pivotBrakeAngleDeg || 135;
      if (angleDeg >= brakeAngle && sprint && this._pivotTimer <= 0) {
        this._pivotTimer = this.config.acceleration.pivotBrakeDuration || 0.22;
        this._pivotDustEmitted = false;
        this.state.pivotLean = -1;
      }
    }
    this.state.skidding = this._pivotTimer > 0;
    if (this.state.moving) {
      this._lastMoveDir.set(_move.x, _move.z);
    } else if (this.state.velocity.x * this.state.velocity.x + this.state.velocity.z * this.state.velocity.z < 0.05) {
      this._lastMoveDir.set(0, 0);
    }

    // Crouch -> sprint burst window (lets Mako pop smoothly out of crouch)
    if (wantSprint && this.crouchTimer > 0 && this.hasOverheadClearance(this.mesh.position)) {
      this.crouchTimer = 0;
      this.crouch = false;
      this._crouchSprintBurstTimer = this.config.acceleration.crouchSprintBurstSeconds || 0.22;
    }

    // 2. Sample current surface & slope before steering velocity
    const preSample = isSwimming
      ? { groundY: -0.35, raycastHit: false, slopeDeg: 0, normal: _downVec, surfaceType: 'water', friction: 1.0 }
      : this._sampleGround(this.mesh.position.x, this.mesh.position.z, this.mesh.position.y);

    this.state.slopeAngleDeg = preSample.slopeDeg;
    this.state.surfaceType = preSample.surfaceType;
    this.state.raycastGrounded = preSample.raycastHit;

    const slopeCfg = this.config.slope;
    const slideThreshold = preSample.surfaceType === 'ice'
      ? slopeCfg.iceSlideThresholdDeg
      : (preSample.surfaceType === 'wet' ? slopeCfg.wetSlideThresholdDeg : slopeCfg.maxWalkableAngleDeg);
    const isTooSteep = !isSwimming && this.grounded && preSample.slopeDeg > slideThreshold && preSample.slopeDeg >= slopeCfg.minSlideAngleDeg;
    this.state.sliding = isTooSteep;

    // 3. Separate walk / jog / sprint / crouch / prone speeds with slope speed modulation & exponential accel/decel curves
    let baseSpeed = isSwimming
      ? (sprint ? this.config.speeds.swimSprint : this.config.speeds.swim)
      : (this.prone
          ? this.config.speeds.prone
          : (this.crouch
              ? this.config.speeds.crouch
              : (sprint
                  ? this.config.speeds.sprint
                  : (walkMode ? this.config.speeds.walk : this.config.speeds.jog))));

    if (!isSwimming && this.sprintExhausted && baseSpeed > this.config.speeds.walk) {
      baseSpeed *= this.config.feel?.exhaustedSpeedMult ?? 0.82;
    }

    if (!isSwimming && this.grounded && preSample.slopeDeg > 4 && this.state.moving) {
      // Moving uphill against slope normal reduces speed proportionally
      const uphillDot = -(_move.x * preSample.normal.x + _move.z * preSample.normal.z);
      if (uphillDot > 0) {
        const slopeFrac = clamp(preSample.slopeDeg / Math.max(1, slopeCfg.maxWalkableAngleDeg), 0, 1);
        baseSpeed *= clamp(1 - uphillDot * slopeFrac * slopeCfg.uphillSpeedPenalty, 0.35, 1.0);
      }
    }

    _desired.copy(_move).multiplyScalar(baseSpeed);

    const accCfg = this.config.acceleration;
    let curveRate;
    if (isSwimming) {
      curveRate = accCfg.swimAccelRate;
    } else if (isTooSteep) {
      curveRate = accCfg.slideAccelRate;
      _downhill.set(preSample.normal.x, 0, preSample.normal.z);
      if (_downhill.lengthSq() > 0.0001) {
        _downhill.normalize();
        const slideSpeed = slopeCfg.slideGravityAccel * clamp((preSample.slopeDeg - slideThreshold * 0.5) / 35, 0.35, 1.2);
        _desired.addScaledVector(_downhill, slideSpeed);
      }
    } else if (!this.grounded) {
      curveRate = this.state.moving ? accCfg.airAccelRate : accCfg.airDecelRate;
      if (this.state.moving) {
        // Keep jump momentum; allow limited air control without snapping
        _desired.lerp(this.state.velocity, 1 - this.config.jump.airControl);
      } else {
        _desired.copy(this.state.velocity);
      }
     } else {
       const frictionScale = preSample.surfaceType === 'ice' ? 0.35 : (preSample.surfaceType === 'wet' ? 0.78 : 1.0);
       // Per-posture accel/decel so walk/jog/sprint/crouch/prone each have
       // their own ~0.12s snappy start and weighty direction-change response.
       const postureKey = this.prone ? 'prone' : (this.crouch ? 'crouch' : (sprint ? 'sprint' : (walkMode ? 'walk' : 'jog')));
       const accelKey = postureKey + 'Accel';
       const decelKey = postureKey + 'Decel';
       curveRate = (this.state.moving ? (accCfg[accelKey] ?? accCfg.groundAccelRate) : (accCfg[decelKey] ?? accCfg.groundDecelRate)) * frictionScale;
       // Pivot-brake reversal: scrub momentum while re-planting during the brake window.
       if (this._pivotTimer > 0) {
         curveRate *= this.config.acceleration.pivotBrakeStrength || 0.55;
       }
     }

    const alpha = expBlend(curveRate, safeDt);
    if (this.dodgeTimer > 0) {
      const rollPhase = 1 - (this.dodgeTimer / Math.max(0.05, this.dodgeDuration));
      const burstSpeed = this.dodgeSpeed * (0.48 + 0.72 * Math.sin(rollPhase * Math.PI * 0.85));
      this.state.velocity.x = this._dodgeDir.x * burstSpeed;
      this.state.velocity.z = this._dodgeDir.z * burstSpeed;
    } else {
      this.state.velocity.x = lerp(this.state.velocity.x, _desired.x, alpha);
      this.state.velocity.z = lerp(this.state.velocity.z, _desired.z, alpha);
    }

    // 4. Raycast stair-stepping & small-obstacle auto-climb before moving horizontally
    let steppedY = null;
    if (!isSwimming && this.grounded && this.state.moving && !this.prone) {
      const stepRes = this._probeStepAndLedge(this.mesh.position, _move);
      if (stepRes && stepRes.kind === 'step') {
        steppedY = stepRes.targetY;
      } else if (stepRes && stepRes.kind === 'auto-climb' && !this._traversal) {
        this._traversal = {
          type: 'climb',
          startPos: this.mesh.position.clone(),
          endPos: new THREE.Vector3(stepRes.targetX, stepRes.targetY, stepRes.targetZ),
          peakY: stepRes.targetY + 0.16,
          elapsed: 0,
          duration: this.config.stepping.autoClimbDuration,
        };
        this.state.traversalType = 'climb';
        return;
      }
    }

    const desiredDx = this.state.velocity.x * safeDt;
    const desiredDz = this.state.velocity.z * safeDt;
    const capsuleMove = (!inInterior && this.physics && typeof this.physics.movePlayerCapsule === 'function' && this.physics.isWasmReady())
      ? this.physics.movePlayerCapsule(this.mesh.position, { x: desiredDx, y: 0, z: desiredDz })
      : null;

    if (capsuleMove) {
      this.mesh.position.x += capsuleMove.dx;
      this.mesh.position.z += capsuleMove.dz;
    } else {
      this.mesh.position.x += desiredDx;
      this.mesh.position.z += desiredDz;
    }
    if (steppedY !== null && steppedY > this.mesh.position.y) {
      this.mesh.position.y = lerp(this.mesh.position.y, steppedY, expBlend(this.config.stepping.stepSmoothRate, safeDt));
    }

    if (this.physics) {
      const colOpts = inInterior
        ? {
            customBoxes: this.customCollisionBoxes,
            minX: this.customBounds.minX,
            maxX: this.customBounds.maxX,
            minZ: this.customBounds.minZ,
            maxZ: this.customBounds.maxZ,
          }
        : { allowWater: true };
      const impact = this.physics.resolveBuildingCollision(
        this.mesh.position,
        this.state.velocity,
        postureCfg.colliderRadius,
        0.05,
        colOpts,
      );
      if (impact > 7.5 && sprint) this.stumbleTimer = Math.max(this.stumbleTimer, 0.48);
      if (!inInterior) this.physics.collideWithProps(this.mesh.position, this.state.velocity, 0.5);
    } else if (!inInterior && this.worldBuilder && this.worldBuilder.collidesWithBuildings) {
      if (this.worldBuilder.collidesWithBuildings(v3(this.mesh.position.x, this.mesh.position.y, this.mesh.position.z), postureCfg.colliderRadius, { allowWater: true, y: this.mesh.position.y })) {
        this.mesh.position.x -= desiredDx;
        this.mesh.position.z -= desiredDz;
        this.state.velocity.set(0, 0, 0);
      }
    }

    // 5. Vertical physics, coyote time, jump buffer, variable jump height & raycast grounding
    if (isSwimming) {
      this.verticalVel = 0;
      this.grounded = true;
      this.crouch = false;
      this.prone = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.mesh.position.y = lerp(this.mesh.position.y, -0.35, expBlend(8, safeDt));
    } else {
      const jCfg = this.config.jump;
      const jumpHeld = typeof input.brakeHeld === 'function' ? input.brakeHeld() : false;
      if (jumpHeld && !this._prevJumpHeld) {
        this.jumpBufferTimer = jCfg.bufferTime;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - safeDt);
      }
      // Variable jump height: releasing jump key early while ascending cuts upward velocity once
      if (!jumpHeld && this._prevJumpHeld && this.verticalVel > 0 && !this._jumpCutApplied) {
        this.verticalVel *= jCfg.variableCutFactor;
        this._jumpCutApplied = true;
      }
      this._prevJumpHeld = jumpHeld;

      if (this.grounded && !this.state.sliding) {
        this.coyoteTimer = jCfg.coyoteTime;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - safeDt);
      }
      this.state.coyoteActive = !this.grounded && this.coyoteTimer > 0;

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.state.sliding) {
        // Auto-detect low barrier/ledge vault when pressing Space near one
        const nearAff = this.findNearbyAffordance();
        if (nearAff && (nearAff.type === 'vault' || nearAff.type === 'ledge')) {
          const vaulted = this.triggerContextualAction();
          if (vaulted) {
            this.jumpBufferTimer = 0;
            this.coyoteTimer = 0;
            return;
          }
        }
        this.verticalVel = jCfg.velocity;
        this.grounded = false;
        this.prone = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this._jumpCutApplied = false;
      }

      const prevVertVel = this.verticalVel;
      const wasGrounded = this.grounded;
      this.verticalVel -= jCfg.gravity * safeDt;
      this.mesh.position.y += this.verticalVel * safeDt;

      const postSample = this._sampleGround(this.mesh.position.x, this.mesh.position.z, this.mesh.position.y);
      const groundY = steppedY !== null ? Math.max(postSample.groundY, steppedY) : postSample.groundY;
      this.state.slopeAngleDeg = postSample.slopeDeg;
      this.state.surfaceType = postSample.surfaceType;
      this.state.raycastGrounded = postSample.raycastHit;
      this.state.groundSupportCount = postSample.supportCount ?? 5;

      const frEarly = this.config.fallRecovery;
      const outOfWorldNow = this.mesh.position.y < frEarly.outOfWorldY ||
        (!inInterior && (Math.abs(this.mesh.position.x) > frEarly.maxHorizontalBound || Math.abs(this.mesh.position.z) > frEarly.maxHorizontalBound));

      if (
        !outOfWorldNow &&
        this.mesh.position.y >= groundY - 2.5 &&
        this.mesh.position.y <= groundY + (wasGrounded && this.verticalVel <= 0 ? 0.04 : 0)
      ) {
        this.state.lastFallDamage = 0;
        if (!wasGrounded && prevVertVel < -jCfg.effectLandThreshold) {
          const fallSpeed = Math.abs(prevVertVel);
          const landingKind = fallSpeed >= jCfg.hardLandThreshold
            ? 'heavy'
            : (fallSpeed >= (jCfg.tuckLandThreshold ?? 8.5) ? 'tuck' : 'soft');
          this.state.landingKind = landingKind;
          this.state.lastLanding = {
            speed: fallSpeed,
            kind: landingKind,
            x: this.mesh.position.x,
            y: groundY,
            z: this.mesh.position.z,
            isWater: waterDepth > 0.1,
            surfaceType: postSample.surfaceType,
          };
          // Fall damage only beyond safe rooftop drop speed threshold (waived over water)
          const dmgMin = jCfg.fallDamageMinSpeed ?? 15.5;
          if (waterDepth <= 0.35 && fallSpeed >= dmgMin) {
            const dmg = Math.min(
              jCfg.fallDamageMax ?? 65,
              Math.round((fallSpeed - dmgMin) * (jCfg.fallDamagePerSpeed ?? 3.2) + 8),
            );
            this.state.lastFallDamage = dmg;
            if (typeof this.state.health === 'number') {
              this.state.health = Math.max(1, this.state.health - dmg);
            }
          }
        }
        if (!wasGrounded && prevVertVel < -jCfg.hardLandThreshold) {
          this.stumbleTimer = Math.max(this.stumbleTimer, 0.5);
        }
        this.mesh.position.y = groundY;
        this.verticalVel = 0;
        this.grounded = true;
        this._jumpCutApplied = false;
      } else {
        this.grounded = false;
      }

      if (this.crouchTimer > 0 && this.grounded && !this.prone) {
        this.crouch = true;
        this.crouchTimer = Math.max(0, this.crouchTimer - safeDt);
      } else if (this.crouch && this.grounded && !this.prone && !this.hasOverheadClearance(this.mesh.position)) {
        // Keep crouched under low ceilings / overhangs / canopies
        this.crouch = true;
      } else {
        this.crouch = false;
      }
    }

    // 6. Track safe ground position & trigger fall recovery when out of world / unreachable
    const frCfg = this.config.fallRecovery;
    if (
      !inInterior &&
      this.grounded &&
      !isSwimming &&
      !this.state.sliding &&
      waterDepth < 0.35 &&
      this.mesh.position.y >= frCfg.safeGroundMinY &&
      Math.abs(this.mesh.position.x) < frCfg.maxHorizontalBound - 4 &&
      Math.abs(this.mesh.position.z) < frCfg.maxHorizontalBound - 4 &&
      (!this.worldBuilder || !this.worldBuilder.collidesWithBuildings || !this.worldBuilder.collidesWithBuildings(this.mesh.position, 0.45, { allowWater: false, y: this.mesh.position.y }))
    ) {
      this.lastSafeGroundPos.copy(this.mesh.position);
    }

    if (
      this.mesh.position.y < frCfg.outOfWorldY ||
      (!inInterior && (Math.abs(this.mesh.position.x) > frCfg.maxHorizontalBound || Math.abs(this.mesh.position.z) > frCfg.maxHorizontalBound))
    ) {
      this.recoverToSafeGround();
    }

    // 7. Yaw update with prone turn-rate restriction
    const prevYaw = this.state.yaw || 0;
    const desiredYaw = this.dodgeTimer > 0
      ? Math.atan2(this._dodgeDir.x, this._dodgeDir.z)
      : (this.state.moving ? Math.atan2(this.state.velocity.x, this.state.velocity.z) : cameraYaw);
    const maxTurn = postureCfg.maxTurnRateRadPerSec * safeDt;
    const yawDiff = ((desiredYaw - prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const clampedStep = clamp(yawDiff, -maxTurn, maxTurn);
    const nextYaw = prevYaw + clampedStep;
    this.state.turnRate = safeDt > 0.0001 ? clampedStep / safeDt : 0;
    this.state.yaw = nextYaw;
    this.state.grounded = this.grounded;
    this.state.crouch = this.crouch;
    this.state.prone = this.prone;
    this.state.stumble = this.stumbleTimer > 0;
    this.state.posture = this.prone ? 'prone' : (this.crouch ? 'crouch' : 'stand');
    this.state.cameraHeight = this.prone
      ? this.config.postures.prone.cameraHeight
      : (this.crouch ? this.config.postures.crouch.cameraHeight : this.config.postures.stand.cameraHeight);

    this.mesh.rotation.y = this.state.yaw;
    const speed = Math.hypot(this.state.velocity.x, this.state.velocity.z);

    // Mako movement-feel: decay timers, stride-phase for foot-plant L/R events,
    // sprint bank/lean, and pivot lean reset for the animator.
    if (this._pivotTimer > 0) {
      this._pivotTimer = Math.max(0, this._pivotTimer - safeDt);
      if (this._pivotTimer === 0) this.state.pivotLean = 0;
    } else {
      this.state.pivotLean = 0;
    }
    if (this._crouchSprintBurstTimer > 0) {
      this._crouchSprintBurstTimer = Math.max(0, this._crouchSprintBurstTimer - safeDt);
      this.state.sprintBank = clamp(this.state.sprintBank + safeDt * 4, 0, 1);
    } else {
      this.state.sprintBank *= Math.exp(-safeDt * 6);
    }
    // Speed-matched stride phase (fixes refSpeed object lookup so _footPlantPhase never becomes NaN).
    const feelCfg = this.config.feel || MOVEMENT_CONFIG.feel;
    this.state.sprinting = sprint;
    if (this._wasSprinting && !sprint && stamFrac < 0.65) {
      this.state.recoveryPuff = true;
    } else {
      this.state.recoveryPuff = false;
    }
    this._wasSprinting = sprint;

    if (this.state.moving && this.grounded && speed > 0.35 && !isSwimming && !this.prone && !this.crouch) {
      const refObj = this.config.locomotion?.refSpeed || MOVEMENT_CONFIG.locomotion.refSpeed;
      const ref = typeof refObj === 'number'
        ? refObj
        : (sprint ? refObj.sprint : (walkMode ? refObj.walk : refObj.jog)) || 7;
      const cycleRate = clamp(speed / Math.max(1, ref), 0.55, 1.55);
      const stepDelta = safeDt * cycleRate * Math.PI * 2;
      const prevPhase = ((this._footPlantPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      this._footPlantPhase += stepDelta;
      const phase = ((this._footPlantPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const side = phase < Math.PI ? 'left' : 'right';
      const withinStride = (phase % Math.PI) / Math.PI;
      const prevWithin = (prevPhase % Math.PI) / Math.PI;
      if (withinStride < prevWithin) {
        this.state.footPlantSide = side;
      }
      this.state.footPlantStride = withinStride;
      const bobScale = sprint ? 1.0 : (walkMode ? 0.35 : 0.65);
      this.state.footBobOffset = Math.sin(phase * 2) * (feelCfg?.footBobAmp ?? 0.042) * bobScale;
    } else {
      this.state.footPlantStride = 0;
      this.state.footBobOffset = lerp(this.state.footBobOffset || 0, 0, expBlend(12, safeDt));
    }

    // Directional torso lean into turns + acceleration/braking pitch tilt (zero-GC)
    const speedDelta = safeDt > 0.0001 ? (speed - this._prevSpeed) / safeDt : 0;
    this._prevSpeed = speed;
    const maxLean = feelCfg?.leanMaxRad ?? 0.14;
    const targetLeanRoll = this.grounded && !this.prone && !isSwimming
      ? clamp(-this.state.turnRate * 0.024 * clamp(speed / 7, 0, 1.3), -maxLean, maxLean)
      : 0;
    const targetLeanPitch = this.grounded && !this.prone && !isSwimming
      ? clamp(speedDelta * (speedDelta >= 0 ? (feelCfg?.pitchAccelScale ?? 0.011) : (feelCfg?.pitchBrakeScale ?? 0.014)), -0.14, 0.14)
      : 0;
    this.state.leanRoll = lerp(this.state.leanRoll || 0, targetLeanRoll, expBlend(10, safeDt));
    this.state.leanPitch = lerp(this.state.leanPitch || 0, targetLeanPitch, expBlend(9, safeDt));

    const bones = this.mesh?.userData?.bones;
    if (bones?.spine && !this.mesh.userData?.managedByMixer) {
      bones.spine.rotation.z = this.state.leanRoll;
      bones.spine.rotation.x = this.state.leanPitch;
    }
    if (bones?.chest) {
      // Stamina-aware shoulder heave breathing when winded
      this._breathPhase += safeDt * (2.6 + (this.state.heavyBreathing || 0) * 5.2);
      const heave = Math.sin(this._breathPhase) * (feelCfg?.staminaHeaveAmp ?? 0.036) * (0.18 + (this.state.heavyBreathing || 0) * 0.82);
      bones.chest.scale.set(1 + heave * 0.55, 1 + heave * 0.35, 1 + heave * 0.75);
    }

    // Scale soft contact shadow beneath Mako with jump height above ground
    const groundAtPos = this.worldBuilder?.groundHeightAt ? this.worldBuilder.groundHeightAt(this.mesh.position.x, this.mesh.position.z) : 0;
    updateContactShadowHeight(this.mesh, Math.max(0, this.mesh.position.y - groundAtPos));

    if (!this.mesh.userData || !this.mesh.userData.managedByMixer) {
      this.anim.setSpeed(speed, sprint);
      this.anim.update(safeDt, speed);
    }
  }
}

/**
 * Authoritative Horizontal Vehicle Kinematics & State Controller.
 * Owns planar velocity, gear torque, drift grip, steering yaw, collision response,
 * and delegates vertical 4-wheel suspension + ramp launches to RaycastVehicleController
 * when `this.flags.useRaycastVehicle` is enabled (default: true).
 */
export class VehicleController {
  constructor(mesh, worldBuilder, vehicleDef, physics = null, upgradeBonuses = null, options = {}) {
    this.mesh = mesh;
    this.worldBuilder = worldBuilder;
    this.physics = physics;
    this.flags = {
      useRaycastVehicle: options?.useRaycastVehicle !== false,
    };
    this.baseDef = vehicleDef || {
      id: 'vehicle.coupe',
      class: 'sports-coupe',
      maxSpeed: 42,
      acceleration: 25,
      reverseMax: -13,
      brakeForce: 4.8,
      handbrakeDrag: 1.15,
      steerRate: 5.5,
      steerMult: 1.55,
      tractionMin: 0.25,
      tractionMax: 1.25,
      mass: 1.0,
      health: 100,
      pitchScale: 1.0,
      gearRatios: [1.18, 1.04, 0.95, 0.88, 0.82],
    };
    this.def = { ...this.baseDef };
    this._lastImpact = 0;
    this._ambientNightFactor = 0.45;
    this._prevThrottle = false;
    this._prevBoosting = false;
    this._backfireTimer = 0;
    this._backfireCooldown = 0;
    this.onBackfire = typeof options?.onBackfire === 'function' ? options.onBackfire : null;
    this.velVec = v3();
    this.state = {
      velocity: 0,
      yaw: 0,
      steer: 0,
      maxSpeed: this.def.maxSpeed,
      boost: 100,
      boosting: false,
      verticalVel: 0,
      airborne: false,
      airTime: 0,
      driftTime: 0,
      slipAngleRad: 0,
      slipAngleDeg: 0,
      brakingLights: false,
      headlightsOn: true,
      health: this.def.health,
      maxHealth: this.def.health,
      damaged: false,
      damageLevel: 'intact',
      destroyed: false,
      emittingSmoke: false,
      emittingFire: false,
      engineOn: false,
      engineState: 'off',
      gear: 1,
      rpm: 0,
      groundedWheels: this.def.class === 'motorcycle' ? 2 : 4,
      raycastSuspended: this.flags.useRaycastVehicle,
    };
    this.raycastVehicle = new RaycastVehicleController(this.def, this.worldBuilder, this.physics);
    if (upgradeBonuses) this.applyUpgrades(upgradeBonuses);
  }

  setAmbientNightFactor(factor = 0.45) {
    this._ambientNightFactor = clamp(Number(factor) || 0, 0, 1);
  }

  triggerBackfire() {
    this._backfireTimer = 0.13;
    this._backfireCooldown = 0.85;
    const flashes = this.mesh?.userData?.exhaustFlashes;
    if (flashes) {
      flashes.visible = true;
      const matRef = flashes.userData?.flashMaterial;
      if (matRef) {
        matRef.color.setHex(Math.random() < 0.35 ? 0x7de8ff : 0xff9f38);
        matRef.opacity = 0.92;
      }
      flashes.scale.setScalar(0.9 + Math.random() * 0.45);
    }
    if (this.onBackfire && this.mesh?.position) {
      this.onBackfire(this.mesh.position, this.state.yaw);
    }
  }

  applyUpgrades(bonuses = {}) {
    this.def = {
      ...this.baseDef,
      maxSpeed: (this.baseDef.maxSpeed || 42) + (bonuses.maxSpeedBonus || 0),
      acceleration: (this.baseDef.acceleration || 25) + (bonuses.accelerationBonus || 0),
      brakeForce: (this.baseDef.brakeForce || 4.8) + (bonuses.brakeForceBonus || 0),
      steerMult: (this.baseDef.steerMult || 1.55) + (bonuses.steerMultBonus || 0),
    };
    this.state.maxSpeed = this.def.maxSpeed;
  }

  setEngine(on, delaySec = 0) {
    if (this.state.destroyed || this.state.health <= 0) {
      this.state.engineOn = false;
      this.state.engineState = 'disabled';
      this._ignitionTimer = 0;
      return;
    }
    if (on && delaySec > 0) {
      this._ignitionTimer = delaySec;
      this.state.engineOn = false;
      this.state.engineState = 'starting';
      return;
    }
    this._ignitionTimer = 0;
    this.state.engineOn = Boolean(on);
    this.state.engineState = this.state.engineOn ? 'idle' : 'off';
  }

  triggerDoor(holdSeconds = 0.55, side = 'driver') {
    if (!this.mesh || !this.mesh.userData) return;
    this.mesh.userData.doorHoldTimer = Math.max(this.mesh.userData.doorHoldTimer || 0, holdSeconds);
    this.mesh.userData.doorSide = side;
    this.mesh.userData.doorTargetAngle = side === 'passenger'
      ? -MOVEMENT_CONFIG.vehicle.doorOpenAngle
      : MOVEMENT_CONFIG.vehicle.doorOpenAngle;
  }

  updateDoor(dt) {
    updateVehicleDoorPivot(this.mesh, dt);
  }

  takeDamage(amount) {
    const maxH = this.def.health || 100;
    this.state.health = Math.max(0, this.state.health - Math.max(0, amount));
    this.state.maxHealth = maxH;
    const pct = (this.state.health / maxH) * 100;

    if (this.state.health <= 0) {
      this.state.damageLevel = 'destroyed';
      this.state.damaged = true;
      this.state.destroyed = true;
      this.state.emittingSmoke = true;
      this.state.emittingFire = true;
      this.state.engineOn = false;
      this.state.engineState = 'disabled';
    } else if (pct <= 40) {
      this.state.damageLevel = 'critical';
      this.state.damaged = true;
      this.state.emittingSmoke = true;
      this.state.emittingFire = false;
    } else if (pct <= 65) {
      this.state.damageLevel = 'damaged';
      this.state.damaged = true;
      this.state.emittingSmoke = false;
      this.state.emittingFire = false;
    } else if (pct <= 85) {
      this.state.damageLevel = 'scratched';
      this.state.emittingSmoke = false;
      this.state.emittingFire = false;
    } else {
      this.state.damageLevel = 'intact';
      this.state.damaged = false;
      this.state.emittingSmoke = false;
      this.state.emittingFire = false;
    }
    this.applyDamageVisuals();
  }

  repair(restoreColor = null) {
    const maxH = this.def.health || 100;
    this.state.health = maxH;
    this.state.maxHealth = maxH;
    this.state.damaged = false;
    this.state.destroyed = false;
    this.state.emittingSmoke = false;
    this.state.emittingFire = false;
    this.state.damageLevel = 'intact';
    this.state.engineState = this.state.engineOn ? 'idle' : 'off';

    const ud = this.mesh && this.mesh.userData ? this.mesh.userData : {};
    const targetHex = restoreColor ?? ud.baseColor ?? this.def.color ?? 0xd94d45;
    if (Array.isArray(ud.paintMeshes)) {
      for (const pm of ud.paintMeshes) {
        if (pm && pm.material) pm.material.color.setHex(targetHex);
      }
    }
    if (ud.hoodMesh) {
      ud.hoodMesh.rotation.x = 0;
      ud.hoodMesh.rotation.z = 0;
    }
    if (ud.glassMesh && ud.glassMesh.material) {
      ud.glassMesh.material.opacity = 0.8;
      ud.glassMesh.material.roughness = 0.24;
    }
  }

  applyDamageVisuals() {
    if (!this.mesh) return;
    const ud = this.mesh.userData || {};
    const lvl = this.state.damageLevel;

    if (ud.hoodMesh) {
      if (lvl === 'destroyed') {
        ud.hoodMesh.rotation.x = -0.22;
        ud.hoodMesh.rotation.z = 0.09;
      } else if (lvl === 'critical' || lvl === 'damaged') {
        ud.hoodMesh.rotation.x = -0.11;
        ud.hoodMesh.rotation.z = 0.05;
      } else {
        ud.hoodMesh.rotation.x = 0;
        ud.hoodMesh.rotation.z = 0;
      }
    }

    if (ud.glassMesh && ud.glassMesh.material) {
      if (lvl === 'destroyed') {
        ud.glassMesh.material.opacity = 0.28;
        ud.glassMesh.material.roughness = 0.85;
      } else if (lvl === 'critical') {
        ud.glassMesh.material.opacity = 0.48;
        ud.glassMesh.material.roughness = 0.65;
      } else {
        ud.glassMesh.material.opacity = 0.8;
        ud.glassMesh.material.roughness = 0.24;
      }
    }

    if (lvl === 'destroyed') {
      if (Array.isArray(ud.paintMeshes)) {
        for (const pm of ud.paintMeshes) {
          if (pm && pm.material) pm.material.color.setHex(0x282325);
        }
      }
    } else if (lvl === 'critical' || lvl === 'damaged') {
      const paint = ud.bodyMesh || this.mesh.children.find((c) => c.geometry && c.geometry.parameters && c.geometry.parameters.width === 2.1);
      if (paint && paint.material) paint.material.color.setHex(0x7a2d2d);
    }
  }

  _syncLightEmissives(brakingLights, headlightsOn) {
    const ud = this.mesh && this.mesh.userData;
    if (!ud) return;
    const engineActive = Boolean(this.state.engineOn && !this.state.destroyed);
    const beamOn = Boolean(headlightsOn && engineActive);
    if (Array.isArray(ud.taillightMats)) {
      const targetTail = brakingLights ? 2.85 : (engineActive ? 0.72 : 0.15);
      for (const m of ud.taillightMats) m.emissiveIntensity = targetTail;
    }
    if (Array.isArray(ud.headlightMats)) {
      const targetHead = beamOn ? 1.85 : 0.2;
      for (const m of ud.headlightMats) m.emissiveIntensity = targetHead;
    }
    if (ud.headlightBeams) {
      const showCones = beamOn && this._ambientNightFactor > 0.18;
      ud.headlightBeams.visible = showCones;
      const bm = ud.headlightBeams.userData?.beamMaterial;
      if (bm) {
        bm.opacity = showCones ? clamp(0.16 + this._ambientNightFactor * 0.42, 0.12, 0.56) : 0;
      }
    }
    if (ud.taillightHalos) {
      ud.taillightHalos.visible = engineActive;
      const hm = ud.taillightHalos.userData?.haloMaterial;
      if (hm) {
        const baseTail = 0.08 + this._ambientNightFactor * 0.18;
        hm.opacity = brakingLights ? clamp(0.58 + this._ambientNightFactor * 0.26, 0.55, 0.88) : (engineActive ? baseTail : 0);
      }
      const scale = brakingLights ? 1.28 : 0.88;
      ud.taillightHalos.scale.set(scale, scale, 1);
    }
    if (ud.exhaustFlashes && this._backfireTimer <= 0) {
      ud.exhaustFlashes.visible = false;
    }
  }

  update(dt, input, wetness = 0) {
    const safeDt = clamp(dt || 1 / 60, 0.0005, 0.05);
    this.updateDoor(safeDt);

    if (this.state.destroyed || this.state.health <= 0) {
      this.state.engineOn = false;
      this.state.engineState = 'disabled';
      const coastDecay = Math.exp(-2.8 * safeDt);
      this.velVec.multiplyScalar(coastDecay);
      this.state.velocity *= coastDecay;
      this.state.rpm = lerp(this.state.rpm || 0, 0, expBlend(8, safeDt));
      this._syncLightEmissives(false, false);
      return;
    }

    if (!this.mesh.userData.playerInCar) {
      // Empty vehicle coasts forward and decelerates via real drag/collision physics
      const parkDecay = Math.exp(-1.35 * safeDt);
      this.velVec.multiplyScalar(parkDecay);
      this.state.velocity *= parkDecay;
      if (this.velVec.lengthSq() > 0.02) {
        this.mesh.position.x = clamp(this.mesh.position.x + this.velVec.x * safeDt, WORLD_BOUNDS.minX + 1.5, WORLD_BOUNDS.maxX - 1.5);
        this.mesh.position.z = clamp(this.mesh.position.z + this.velVec.z * safeDt, WORLD_BOUNDS.minZ + 1.5, WORLD_BOUNDS.maxZ - 1.5);
        if (this.physics && typeof this.physics.resolveBuildingCollision === 'function') {
          this.physics.resolveBuildingCollision(this.mesh.position, this.velVec, 1.38, 0.28, { allowWater: true });
        } else if (this.worldBuilder && this.worldBuilder.collidesWithBuildings && this.worldBuilder.collidesWithBuildings(this.mesh.position, 1.38, { allowWater: true })) {
          this.mesh.position.x -= this.velVec.x * safeDt;
          this.mesh.position.z -= this.velVec.z * safeDt;
          this.velVec.multiplyScalar(-0.2);
          this.state.velocity *= -0.2;
        }
        const coastWheelR = (this.raycastVehicle?.suspension?.wheelRadius) || 0.42;
        const coastWheels = this.mesh.userData.wheels || [];
        for (let wi = 0; wi < coastWheels.length; wi++) {
          coastWheels[wi].rotation.x += (this.state.velocity * safeDt) / coastWheelR;
        }
      } else {
        this.velVec.set(0, 0, 0);
        this.state.velocity = 0;
      }
      this._ignitionTimer = 0;
      this.state.engineOn = false;
      this.state.engineState = 'off';
      this.state.rpm = lerp(this.state.rpm || 0, 0, expBlend(8, safeDt));
      this._syncLightEmissives(false, false);
      return;
    }
    if ((this._ignitionTimer || 0) > 0) {
      this._ignitionTimer = Math.max(0, this._ignitionTimer - safeDt);
      this.state.engineState = 'starting';
      this.state.rpm = lerp(this.state.rpm || 0, 0.36, expBlend(12, safeDt));
      if (this._ignitionTimer === 0) {
        this.state.engineOn = true;
        this.state.engineState = 'idle';
      }
      this._syncLightEmissives(false, this.state.headlightsOn);
      return;
    }
    if (!this.state.engineOn) {
      const idleDecay = Math.exp(-1.2 * safeDt);
      this.velVec.multiplyScalar(idleDecay);
      this.state.velocity *= idleDecay;
      this.state.engineState = 'off';
      this._syncLightEmissives(false, false);
      return;
    }

    const throttle = input.throttleHeld();
    const reverseKey = input.reverseHeld();
    const handbrake = typeof input.handbrakeHeld === 'function' ? input.handbrakeHeld() : input.brakeHeld();
    const steerInput = input.steerInput();
    const wantBoost = (typeof input.sprintHeld === 'function' && input.sprintHeld()) && throttle && (this.state.boost || 0) > 5;
    this.state.boosting = wantBoost;
    if (wantBoost) {
      this.state.boost = Math.max(0, (this.state.boost || 0) - 34 * safeDt);
    } else {
      this.state.boost = Math.min(100, (this.state.boost || 0) + 14 * safeDt);
    }

    const boostMult = wantBoost ? 1.38 : 1.0;
    const forward = v3(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
    const right = v3(-Math.cos(this.state.yaw), 0, Math.sin(this.state.yaw));

    let forwardSpeed = this.velVec.dot(forward);
    let lateralSpeed = this.velVec.dot(right);
    const prevVel = forwardSpeed;

    // Determine foot-braking vs reversing & multi-gear torque multiplier
    const footBraking = reverseKey && forwardSpeed > 1.5;
    const reversing = reverseKey && forwardSpeed <= 1.5;
    const gearRatios = this.def.gearRatios || [1.18, 1.04, 0.95, 0.88, 0.82];
    const currentGear = clamp(this.state.gear || 1, 1, gearRatios.length);
    const torqueMult = gearRatios[currentGear - 1] || 1.0;

    const susp = this.raycastVehicle.suspension;
    let accel = 0;
    if (throttle) {
      accel = this.def.acceleration * torqueMult * boostMult;
    } else if (reversing) {
      accel = -17;
    } else if (footBraking) {
      accel = -this.def.brakeForce * 4.5;
    }

    // Frame-rate-independent exponential drag & acceleration integration
    const speedNorm = Math.abs(forwardSpeed);
    const isDrifting = (handbrake && speedNorm > 7.5 && Math.abs(steerInput) > 0.1) || Math.abs(lateralSpeed) > 4.2;
    const drag = (handbrake && !isDrifting)
      ? this.def.brakeForce
      : (isDrifting ? (this.def.handbrakeDrag || 1.15) : (footBraking ? this.def.brakeForce * 0.8 : (throttle || reversing ? 0.55 : 1.45)));

    forwardSpeed += accel * safeDt;
    forwardSpeed *= Math.exp(-drag * safeDt);
    forwardSpeed = clamp(forwardSpeed, this.def.reverseMax, this.def.maxSpeed * boostMult);

    const baseGrip = (handbrake ? (susp.driftGrip || 2.1) : (susp.lateralGrip || 8.0))
      * computeWetGripScale(wetness)
      * clamp(Number.isFinite(this._extraGripMult) ? this._extraGripMult : 1.0, 0.35, 1.25);
    lateralSpeed *= Math.exp(-baseGrip * safeDt);

    this.state.steer = lerp(this.state.steer, steerInput, expBlend(this.def.steerRate * 1.4, safeDt));
    const traction = clamp(Math.abs(forwardSpeed) / 8, this.def.tractionMin, this.def.tractionMax);
    const driftTurnMult = (handbrake && Math.abs(forwardSpeed) > 7.5) ? 1.42 : 1.0;
    if (Math.abs(forwardSpeed) > 0.4) {
      this.state.yaw -= this.state.steer * safeDt * this.def.steerMult * driftTurnMult * Math.sign(forwardSpeed) * traction;
    }

    const newForward = v3(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
    const newRight = v3(-Math.cos(this.state.yaw), 0, Math.sin(this.state.yaw));
    this.velVec.copy(newForward).multiplyScalar(forwardSpeed).addScaledVector(newRight, lateralSpeed);

    const maxHorizSpeed = (this.def.maxSpeed || 42) * 1.55;
    if (this.velVec.length() > maxHorizSpeed) {
      this.velVec.setLength(maxHorizSpeed);
    }
    this.state.velocity = forwardSpeed;
    this.state.brakingLights = Boolean(handbrake || footBraking || reversing);
    this.state.engineState = Math.abs(forwardSpeed) < 0.4 && !throttle && !reversing
      ? 'idle'
      : (forwardSpeed < -0.3 || reversing ? 'reverse' : 'drive');

    const totalSpd = Math.hypot(this.velVec.x, this.velVec.z);
    if (totalSpd > 2.0) {
      const slipRad = Math.atan2(Math.abs(lateralSpeed), Math.max(0.5, Math.abs(forwardSpeed)));
      this.state.slipAngleRad = slipRad;
      this.state.slipAngleDeg = slipRad * (180 / Math.PI);
    } else {
      this.state.slipAngleRad = 0;
      this.state.slipAngleDeg = 0;
    }

    if (isDrifting || this.state.slipAngleDeg > 16) {
      this.state.driftTime += safeDt;
    } else if (this.state.driftTime > 0.8) {
      this.state.lastDriftReward = Math.min(250, Math.round(this.state.driftTime * 45));
      this.state.driftTime = 0;
    } else {
      this.state.driftTime = 0;
    }

    this.mesh.position.x += this.velVec.x * safeDt;
    this.mesh.position.z += this.velVec.z * safeDt;

    if (this.physics) {
      const impact = this.physics.resolveBuildingCollision(this.mesh.position, this.velVec, 1.38, 0.28, { allowWater: true });
      if (impact > 4.0) {
        this.takeDamage(Math.min(25, Math.round(impact * 0.65)));
        this.state.lastImpact = impact;
        const now = performance.now();
        if (!this._lastImpact || now - this._lastImpact > 400) {
          this._lastImpact = now;
          audio.playImpact();
        }
      }
      this.physics.collideWithProps(this.mesh.position, this.velVec, 1.38);
      this.state.velocity = this.velVec.dot(newForward);
    } else if (this.worldBuilder && this.worldBuilder.collidesWithBuildings && this.worldBuilder.collidesWithBuildings(this.mesh.position, 1.38, { allowWater: true })) {
      this.mesh.position.x -= this.velVec.x * safeDt;
      this.mesh.position.z -= this.velVec.z * safeDt;
      this.velVec.multiplyScalar(-0.25);
      this.state.velocity *= -0.25;
      this.takeDamage(5);
    }

    const waterDepth = (this.worldBuilder && this.worldBuilder.getWaterDepthAt)
      ? this.worldBuilder.getWaterDepthAt(this.mesh.position.x, this.mesh.position.z)
      : 0;
    if (waterDepth > 0.95) {
      this.state.waterDamaged = true;
      this.velVec.multiplyScalar(0.8);
      this.state.velocity *= 0.8;
    } else {
      this.state.waterDamaged = false;
    }

    // Spin wheels & pivot front wheels cleanly
    const wheelR = (susp && susp.wheelRadius) || 0.42;
    const wheels = this.mesh.userData.wheels || [];
    for (const wheel of wheels) wheel.rotation.x += (this.state.velocity * safeDt) / wheelR;
    const steerPivots = this.mesh.userData.wheelSteerPivots || [];
    for (const pivot of steerPivots) {
      pivot.rotation.y = -this.state.steer * (this.def.class === 'motorcycle' ? 0.36 : 0.45);
    }

    this._syncLightEmissives(this.state.brakingLights, this.state.headlightsOn);

    // Exhaust backfire pop timer & high-RPM throttle/boost lift-off detection
    if (this._backfireCooldown > 0) this._backfireCooldown = Math.max(0, this._backfireCooldown - safeDt);
    if (this._backfireTimer > 0) {
      this._backfireTimer = Math.max(0, this._backfireTimer - safeDt);
      const flashes = this.mesh?.userData?.exhaustFlashes;
      if (flashes) {
        if (this._backfireTimer <= 0) {
          flashes.visible = false;
        } else if (flashes.userData?.flashMaterial) {
          flashes.userData.flashMaterial.opacity = Math.max(0, (this._backfireTimer / 0.13) * 0.92);
        }
      }
    }
    const liftedThrottle = this._prevThrottle && !throttle && Math.abs(forwardSpeed) > 15 && (this.state.rpm || 0) > 0.56;
    const droppedBoost = this._prevBoosting && !wantBoost && Math.abs(forwardSpeed) > 12;
    if ((liftedThrottle || droppedBoost) && this._backfireCooldown <= 0 && !this.state.destroyed) {
      this.triggerBackfire();
    }
    this._prevThrottle = Boolean(throttle);
    this._prevBoosting = Boolean(wantBoost);

    const speedRatio = Math.abs(this.state.velocity) / Math.max(this.state.maxSpeed, 1);
    const gears = [0, 0.18, 0.36, 0.56, 0.78];
    let gear = 1;
    for (let g = gears.length - 1; g >= 1; g--) {
      if (speedRatio >= gears[g]) { gear = g + 1; break; }
    }
    this.state.gear = gear;
    const gearFloor = gears[gear - 1] || 0;
    const gearBand = Math.min(1, (speedRatio - gearFloor) / 0.25);
    const targetRPM = throttle
      ? clamp(0.28 + gearBand * 0.65 + (wantBoost ? 0.15 : 0), 0.18, 1.0)
      : clamp(0.14 + speedRatio * 0.72, 0.12, 0.95);
    this.state.rpm = lerp(this.state.rpm || 0, targetRPM, expBlend(10, safeDt));

    const accelDelta = (forwardSpeed - prevVel) / Math.max(safeDt, 0.001);
    this.state.raycastSuspended = Boolean(this.flags?.useRaycastVehicle);
    let suspOut;
    if (this.flags?.useRaycastVehicle && this.raycastVehicle) {
      suspOut = this.raycastVehicle.stepSuspension(safeDt, this.mesh.position, this.state.yaw, this.state, accelDelta, lateralSpeed);
    } else {
      const groundY = (this.worldBuilder && typeof this.worldBuilder.groundHeightAt === 'function')
        ? this.worldBuilder.groundHeightAt(this.mesh.position.x, this.mesh.position.z)
        : 0;
      this.mesh.position.y = groundY;
      this.state.verticalVel = 0;
      this.state.airborne = false;
      suspOut = {
        groundedWheels: this.def.class === 'motorcycle' ? 2 : 4,
        gripFactor: 1.0,
        targetPitch: 0,
        targetRoll: 0,
      };
    }
    this.state.groundedWheels = this.def.class === 'motorcycle'
      ? Math.min(2, suspOut.groundedWheels)
      : suspOut.groundedWheels;
    this.mesh.rotation.y = this.state.yaw;
    this.mesh.rotation.x = lerp(this.mesh.rotation.x, suspOut.targetPitch, expBlend(10, safeDt));

    if (this.def.class === 'motorcycle') {
      const leanMax = this.def.leanMaxRad || 0.44;
      const spdFrac = clamp(Math.abs(forwardSpeed) / 18, 0, 1);
      const targetLean = clamp(this.state.steer * spdFrac * leanMax, -leanMax, leanMax);
      this.mesh.rotation.z = lerp(this.mesh.rotation.z, targetLean, expBlend(9, safeDt));
    } else {
      this.mesh.rotation.z = lerp(this.mesh.rotation.z, suspOut.targetRoll, expBlend(10, safeDt));
    }
  }

  getHealth() { return this.state.health; }
  isDamaged() { return this.state.damaged; }
  getBoost() { return this.state.boost; }
  isBoosting() { return this.state.boosting; }
  getDrift() { return this.state.driftTime; }
  getRPM() { return this.state.rpm; }
  getGear() { return this.state.gear; }
  getMaxSpeed() { return this.state.maxSpeed; }
}

/**
 * Resolves a safe vehicle exit position outside the car body and clear of walls,
 * buildings, parked vehicles, and deep water. Tries driver side first, then
 * passenger side, then front/rear/diagonal safe offsets.
 */
/**
 * Animate hinged vehicle/aircraft door pivots cleanly even when the vehicle
 * is parked, traffic-driven, or mid-entry before VehicleController takes over.
 */
export function updateVehicleDoorPivot(mesh, dt) {
  if (!mesh || !mesh.userData) return;
  const ud = mesh.userData;
  if ((ud.doorHoldTimer || 0) > 0) {
    ud.doorHoldTimer = Math.max(0, ud.doorHoldTimer - dt);
    if (ud.doorHoldTimer === 0) ud.doorTargetAngle = 0;
  }
  const target = ud.doorTargetAngle || 0;
  const current = ud.doorAngle || 0;
  const next = lerp(current, target, expBlend(MOVEMENT_CONFIG.vehicle.doorAnimSpeed, dt));
  ud.doorAngle = Math.abs(next) < 0.005 && target === 0 ? 0 : next;
  if (ud.driverDoorPivot) {
    ud.driverDoorPivot.rotation.y = ud.doorSide === 'passenger' ? 0 : -ud.doorAngle;
  }
  if (ud.passengerDoorPivot) {
    ud.passengerDoorPivot.rotation.y = ud.doorSide === 'passenger' ? -ud.doorAngle : 0;
  }
}

export function resolveVehicleExitPosition(carPos, carYaw, worldBuilder, parkedVehicles = []) {
  const side = new THREE.Vector3(Math.cos(carYaw), 0, -Math.sin(carYaw));
  const fwd = new THREE.Vector3(Math.sin(carYaw), 0, Math.cos(carYaw));
  const cfg = MOVEMENT_CONFIG.vehicle;
  const sOff = cfg.exitSideOffset;
  const fbOff = cfg.exitFrontBackOffset;

  const candidates = [
    { offset: side.clone().multiplyScalar(-sOff), doorSide: 'driver' },
    { offset: side.clone().multiplyScalar(sOff), doorSide: 'passenger' },
    { offset: side.clone().multiplyScalar(-sOff - 0.35).addScaledVector(fwd, 1.35), doorSide: 'driver' },
    { offset: side.clone().multiplyScalar(sOff + 0.35).addScaledVector(fwd, 1.35), doorSide: 'passenger' },
    { offset: fwd.clone().multiplyScalar(-fbOff), doorSide: 'driver' },
    { offset: fwd.clone().multiplyScalar(fbOff), doorSide: 'driver' },
    { offset: side.clone().multiplyScalar(-2.0).addScaledVector(fwd, -2.2), doorSide: 'driver' },
    { offset: side.clone().multiplyScalar(2.0).addScaledVector(fwd, -2.2), doorSide: 'passenger' },
    { offset: new THREE.Vector3(0, 1.55, 0), doorSide: 'roof' },
  ];

  const isCandidateClear = (pos, allowShallowWater = false, isRoof = false) => {
    if (pos.x < WORLD_BOUNDS.minX + 1 || pos.x > WORLD_BOUNDS.maxX - 1 || pos.z < WORLD_BOUNDS.minZ + 1 || pos.z > WORLD_BOUNDS.maxZ - 1) {
      return false;
    }
    if (!isRoof) {
      // Must be outside current vehicle chassis (half width 1.05, half length 2.08 + radius 0.48)
      const dx = pos.x - carPos.x;
      const dz = pos.z - carPos.z;
      const localX = dx * side.x + dz * side.z;
      const localZ = dx * fwd.x + dz * fwd.z;
      if (Math.abs(localX) < 1.45 && Math.abs(localZ) < 2.45) return false;
    }

    if (worldBuilder && worldBuilder.collidesWithBuildings) {
      if (worldBuilder.collidesWithBuildings(pos, 0.55, { allowWater: allowShallowWater, y: pos.y || 0 })) {
        return false;
      }
    }
    if (!allowShallowWater && worldBuilder && worldBuilder.getWaterDepthAt) {
      if (worldBuilder.getWaterDepthAt(pos.x, pos.z) > 0.65) return false;
    }
    if (Array.isArray(parkedVehicles)) {
      for (let i = 0; i < parkedVehicles.length; i++) {
        const pv = parkedVehicles[i];
        const pm = pv && (pv.mesh || pv);
        if (!pm || !pm.position) continue;
        if (Math.hypot(pos.x - pm.position.x, pos.z - pm.position.z) < 2.15) return false;
      }
    }
    return true;
  };

  for (let pass = 0; pass < 2; pass++) {
    const allowWater = pass === 1;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const isRoof = c.doorSide === 'roof';
      const testPos = carPos.clone().add(c.offset);
      if (!isRoof) {
        testPos.y = worldBuilder && worldBuilder.groundHeightAt
          ? worldBuilder.groundHeightAt(testPos.x, testPos.z)
          : 0;
      }
      if (isCandidateClear(testPos, allowWater, isRoof)) {
        return { position: testPos, doorSide: c.doorSide };
      }
    }
  }

  const fallback = carPos.clone().addScaledVector(side, -sOff);
  fallback.x = clamp(fallback.x, WORLD_BOUNDS.minX + 1.5, WORLD_BOUNDS.maxX - 1.5);
  fallback.z = clamp(fallback.z, WORLD_BOUNDS.minZ + 1.5, WORLD_BOUNDS.maxZ - 1.5);
  fallback.y = worldBuilder && worldBuilder.groundHeightAt
    ? worldBuilder.groundHeightAt(fallback.x, fallback.z)
    : 0;
  return { position: fallback, doorSide: 'driver' };
}

