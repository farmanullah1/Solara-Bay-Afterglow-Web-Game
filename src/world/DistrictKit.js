import * as THREE from 'three';
import { ALLEY_SEGMENTS, BOAT_LAUNCH_ZONES, CORAL_KEY_ISLANDS, INTERIOR_ENTRANCES } from './RoadNetwork.js';
import {
  createBoardwalkPlankTextures,
  createCobblestoneTextures,
  createCorrugatedSteelNormal,
  createRunwayMarkingsTextures,
  createSandShoreTextures,
  createStuccoTextures,
} from '../engine/ProceduralTextures.js';

const tempObj = new THREE.Object3D();
const tempCol = new THREE.Color();

function makeSignTexture(label, sublabel, bg = '#152538', border = '#ffbd91', text = '#ffe6cc') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = text;
  ctx.font = '800 22px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, sublabel ? 44 : 56);
  if (sublabel) {
    ctx.fillStyle = border;
    ctx.font = '700 13px Arial';
    ctx.fillText(sublabel, 128, 72);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildPedestrianAlleys(worldGroup, collisionList, matFn) {
  const cobbleTex = createCobblestoneTextures(128);
  const alleyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cobbleTex.map,
    roughnessMap: cobbleTex.roughnessMap,
    normalMap: cobbleTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.86,
    metalness: 0.04,
  });
  const bollardMat = matFn(0x273647, 0.48, 0.45);
  const alleyGeo = new THREE.BoxGeometry(1, 0.04, 1);
  const alleyMesh = new THREE.InstancedMesh(alleyGeo, alleyMat, ALLEY_SEGMENTS.length);
  alleyMesh.receiveShadow = true;
  alleyMesh.castShadow = false;

  const bollardGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.85, 8);
  const bollardSpots = [];

  ALLEY_SEGMENTS.forEach((a, i) => {
    const len = a.max - a.min;
    const mid = (a.min + a.max) * 0.5;
    if (a.axis === 'x') {
      tempObj.position.set(mid, -0.075, a.fixed);
      tempObj.scale.set(len, 1, a.width);
      bollardSpots.push({ x: a.min + 0.8, z: a.fixed - 1.1 }, { x: a.min + 0.8, z: a.fixed + 1.1 });
      bollardSpots.push({ x: a.max - 0.8, z: a.fixed - 1.1 }, { x: a.max - 0.8, z: a.fixed + 1.1 });
    } else {
      tempObj.position.set(a.fixed, -0.075, mid);
      tempObj.scale.set(a.width, 1, len);
      bollardSpots.push({ x: a.fixed - 1.1, z: a.min + 0.8 }, { x: a.fixed + 1.1, z: a.min + 0.8 });
      bollardSpots.push({ x: a.fixed - 1.1, z: a.max - 0.8 }, { x: a.fixed + 1.1, z: a.max - 0.8 });
    }
    tempObj.rotation.set(0, 0, 0);
    tempObj.updateMatrix();
    alleyMesh.setMatrixAt(i, tempObj.matrix);
  });

  alleyMesh.instanceMatrix.needsUpdate = true;
  alleyMesh.computeBoundingSphere();
  worldGroup.add(alleyMesh);

  if (bollardSpots.length) {
    const bollards = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardSpots.length);
    bollards.castShadow = false;
    bollardSpots.forEach((b, i) => {
      tempObj.position.set(b.x, 0.42, b.z);
      tempObj.rotation.set(0, 0, 0);
      tempObj.scale.set(1, 1, 1);
      tempObj.updateMatrix();
      bollards.setMatrixAt(i, tempObj.matrix);
      collisionList.push({ x: b.x, z: b.z, hx: 0.35, hz: 0.35, h: 0.9, vehicleOnly: true });
    });
    bollards.instanceMatrix.needsUpdate = true;
    bollards.computeBoundingSphere();
    worldGroup.add(bollards);
  }
}

export function buildModularStorefrontsAndNeon(worldGroup, neonCollector, matFn) {
  // Modular Ocean Drive / Marina Crescent & Old Lantern storefronts + retro neon signs
  const awningGeo = new THREE.BoxGeometry(4.6, 0.22, 1.8);
  const awningMat = matFn(0xffffff, 0.78, 0.05);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  neonCollector.push(trimMat);

  const storefrontSpots = [
    { x: -94, z: -32, rotY: Math.PI / 2, awning: 0xe88a84, trim: 0x5eead4, label: 'BOARDWALK ARMORY', sub: 'GEAR & RANGE' },
    { x: -96, z: 42, rotY: Math.PI / 2, awning: 0xa88bc9, trim: 0xff7fa8, label: 'CLUB AFTERGLOW', sub: 'MIRAGE NIGHTCLUB' },
    { x: -110, z: 30, rotY: Math.PI / 2, awning: 0xf0a68b, trim: 0xffbd91, label: 'MARINA LOFT', sub: 'SAFEHOUSE RESIDENCE' },
    { x: -72, z: -18, rotY: 0, awning: 0x3b6e84, trim: 0xffbd91, label: 'SUNSET DINER', sub: 'OPEN 24 HRS' },
    { x: -72, z: 18, rotY: Math.PI, awning: 0xd89aa8, trim: 0xb7a0ff, label: 'PALM ARCADE', sub: 'OCEAN MIRAGE' },
    { x: -45, z: 2, rotY: 0, awning: 0xf0a68b, trim: 0xffd2a4, label: "SAL'S AUTO WORKS", sub: 'GARAGE & PAINT' },
    { x: -16, z: -42, rotY: Math.PI / 2, awning: 0xc77d76, trim: 0xffb878, label: 'HAVANA QUARTER', sub: 'MARKET ALLEY' },
    { x: 78, z: -22, rotY: 0, awning: 0xff5fd2, trim: 0x00f0ff, label: 'PALM MALL', sub: 'ARCADE & RC TRACK' },
    { x: 46, z: 106, rotY: Math.PI, awning: 0x6e432b, trim: 0xffb347, label: "SAL'S EDGE BAR", sub: 'SAL BELLINI' },
    { x: 16, z: -64, rotY: 0, awning: 0xffc857, trim: 0xffe066, label: 'SUNBURST TAXI CO.', sub: 'DISPATCH FRONT' },
    { x: -20, z: -68, rotY: Math.PI, awning: 0x5eead4, trim: 0xff5fd2, label: 'MIRAGE PRINT SHOP', sub: 'PRESS & PLATES' },
  ];

  const awnings = new THREE.InstancedMesh(awningGeo, awningMat, storefrontSpots.length);
  const trims = new THREE.InstancedMesh(new THREE.BoxGeometry(4.8, 0.14, 0.16), trimMat, storefrontSpots.length);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b8799,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.78,
  });
  const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 2.4, 0.15), glassMat, storefrontSpots.length);

  storefrontSpots.forEach((s, i) => {
    const nx = Math.sin(s.rotY);
    const nz = Math.cos(s.rotY);
    tempObj.position.set(s.x + nx * 1.1, 3.1, s.z + nz * 1.1);
    tempObj.rotation.set(0.22, s.rotY, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    awnings.setMatrixAt(i, tempObj.matrix);
    awnings.setColorAt(i, tempCol.setHex(s.awning));

    tempObj.position.set(s.x + nx * 0.25, 3.65, s.z + nz * 0.25);
    tempObj.rotation.set(0, s.rotY, 0);
    tempObj.updateMatrix();
    trims.setMatrixAt(i, tempObj.matrix);
    trims.setColorAt(i, tempCol.setHex(s.trim));

    tempObj.position.set(s.x + nx * 0.18, 1.45, s.z + nz * 0.18);
    tempObj.updateMatrix();
    windows.setMatrixAt(i, tempObj.matrix);

    // Individual readable Ocean Drive neon sign board (restrained emissive glow)
    const signTex = makeSignTexture(s.label, s.sub, '#161b30', `#${s.trim.toString(16).padStart(6, '0')}`, '#fff2e2');
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(s.trim),
      emissiveIntensity: 1.05,
      roughness: 0.35,
    });
    neonCollector.push(signMat);
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.6), signMat);
    signMesh.position.set(s.x + nx * 0.35, 4.75, s.z + nz * 0.35);
    signMesh.rotation.y = s.rotY;
    worldGroup.add(signMesh);
  });

  awnings.instanceMatrix.needsUpdate = true;
  if (awnings.instanceColor) awnings.instanceColor.needsUpdate = true;
  awnings.computeBoundingSphere();
  trims.instanceMatrix.needsUpdate = true;
  if (trims.instanceColor) trims.instanceColor.needsUpdate = true;
  trims.computeBoundingSphere();
  windows.instanceMatrix.needsUpdate = true;
  windows.computeBoundingSphere();
  worldGroup.add(awnings, trims, windows);

  // Subtle glowing doorway threshold markers for the 4 enterable interiors
  for (const ent of INTERIOR_ENTRANCES) {
    const padMat = new THREE.MeshStandardMaterial({
      color: ent.color,
      emissive: ent.color,
      emissiveIntensity: 1.15,
      roughness: 0.4,
      transparent: true,
      opacity: 0.85,
    });
    neonCollector.push(padMat);
    const pad = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 24), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(ent.pos[0], 0.04, ent.pos[2]);
    worldGroup.add(pad);
  }
}

export function buildRoadSignage(worldGroup, matFn) {
  const poleMat = matFn(0x3a4959, 0.45, 0.55);
  const signs = [
    { x: -102, z: -48, rotY: Math.PI / 2, label: 'OCEAN MIRAGE', sub: 'ART DECO STRIP' },
    { x: -108, z: 58, rotY: Math.PI / 2, label: 'CORAL MARINA', sub: 'BOAT ACCESS ↓' },
    { x: -22, z: -22, rotY: 0, label: 'HAVANA QUARTER', sub: 'SUBURBS & ALLEYS' },
    { x: 40, z: -22, rotY: -Math.PI / 2, label: 'MIRAGE DOWNTOWN', sub: 'PALM MALL →' },
    { x: 18, z: 40, rotY: Math.PI, label: 'ESTATE HEIGHTS', sub: 'KINGPIN PENINSULA' },
    { x: -52, z: -78, rotY: 0, label: 'BREAKWATER DOCKS', sub: 'INDUSTRIAL PORT ↑' },
    { x: 56, z: 54, rotY: -Math.PI * 0.75, label: 'GATOR MIST BAYOU', sub: 'SWAMP & AIRSTRIP →' },
  ];

  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 3.1, 6), poleMat, signs.length);
  signs.forEach((s, i) => {
    tempObj.position.set(s.x, 1.55, s.z);
    tempObj.rotation.set(0, 0, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    poles.setMatrixAt(i, tempObj.matrix);

    const tex = makeSignTexture(s.label, s.sub, '#153442', '#ffd1a3', '#ffffff');
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.95, 0.08),
      [
        poleMat, poleMat, poleMat, poleMat,
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 }),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 }),
      ]
    );
    board.position.set(s.x, 2.9, s.z);
    board.rotation.y = s.rotY;
    worldGroup.add(board);
  });
  poles.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  worldGroup.add(poles);
}

export function buildInstancedStreetKit(worldGroup, collisionList, neonCollector, matFn) {
  // 1. Parked cars along curbs (InstancedMesh hulls + cabins, pastel 80s colors)
  const parkedCoords = [
    [-82, -19.5, Math.PI / 2], [-66, -19.5, Math.PI / 2],
    [-82, 19.5, -Math.PI / 2], [-54, 19.5, -Math.PI / 2],
    [-101, -14, 0], [-101, 12, 0], [-101, 68, 0],
    [-22, -41, 0], [18, -41, Math.PI], [41, -12, Math.PI / 2],
    [11, 41, Math.PI], [-12, 72, 0],
  ];
  const carColors = [0xf0a68b, 0x73c2d9, 0xd89aa8, 0xf2e3c6, 0xa88bc9, 0x3b6e84];
  const hullMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.35, clearcoat: 0.85 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x3b5868, roughness: 0.18, metalness: 0.2 });

  const hulls = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.62, 4.0), hullMat, parkedCoords.length);
  const cabins = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.64, 2.0), cabinMat, parkedCoords.length);
  hulls.castShadow = true;
  hulls.receiveShadow = true;

  parkedCoords.forEach(([px, pz, rot], i) => {
    tempObj.position.set(px, 0.42, pz);
    tempObj.rotation.set(0, rot, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    hulls.setMatrixAt(i, tempObj.matrix);
    hulls.setColorAt(i, tempCol.setHex(carColors[i % carColors.length]));

    tempObj.position.set(px, 1.0, pz);
    tempObj.updateMatrix();
    cabins.setMatrixAt(i, tempObj.matrix);

    const rotX = Math.abs(Math.sin(rot)) > 0.5;
    collisionList.push({ x: px, z: pz, hx: rotX ? 2.1 : 1.05, hz: rotX ? 1.05 : 2.1, h: 1.5 });
  });
  hulls.instanceMatrix.needsUpdate = true;
  if (hulls.instanceColor) hulls.instanceColor.needsUpdate = true;
  hulls.computeBoundingSphere();
  cabins.instanceMatrix.needsUpdate = true;
  cabins.computeBoundingSphere();
  worldGroup.add(hulls, cabins);

  // 2. Street Vendor Carts + Pastel Umbrellas along Marina Promenade & Old Lantern
  const vendorSpots = [
    [-108, -46], [-108, -10], [-108, 18], [-108, 72], [-15, -62], [14, -44],
  ];
  const cartMat = matFn(0xe8a484, 0.72, 0.08);
  const canopyMat = matFn(0xffffff, 0.82, 0.02);
  const carts = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.95, 1.0), cartMat, vendorSpots.length);
  const umbrellas = new THREE.InstancedMesh(new THREE.ConeGeometry(1.25, 0.65, 6), canopyMat, vendorSpots.length);
  const umbColors = [0xff8a7a, 0x5eead4, 0xffd185, 0xb7a0ff];

  vendorSpots.forEach(([vx, vz], i) => {
    tempObj.position.set(vx, 0.48, vz);
    tempObj.rotation.set(0, i * 0.4, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    carts.setMatrixAt(i, tempObj.matrix);

    tempObj.position.set(vx, 2.05, vz);
    tempObj.updateMatrix();
    umbrellas.setMatrixAt(i, tempObj.matrix);
    umbrellas.setColorAt(i, tempCol.setHex(umbColors[i % umbColors.length]));

    collisionList.push({ x: vx, z: vz, hx: 0.95, hz: 0.65, h: 2.2 });
  });
  carts.instanceMatrix.needsUpdate = true;
  carts.computeBoundingSphere();
  umbrellas.instanceMatrix.needsUpdate = true;
  if (umbrellas.instanceColor) umbrellas.instanceColor.needsUpdate = true;
  umbrellas.computeBoundingSphere();
  worldGroup.add(carts, umbrellas);

  // 3. Bus Stops (shelter roof + back glass + steel frame)
  const busStopSpots = [
    [-82, 10, 0], [-50, -10, Math.PI], [-10, -40, Math.PI / 2], [40, 10, Math.PI], [-10, 40, -Math.PI / 2],
  ];
  const roofMat = matFn(0x284359, 0.38, 0.55);
  const shelterGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x73c2d9, roughness: 0.16, transparent: true, opacity: 0.6 });
  const stopRoofs = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.14, 1.4), roofMat, busStopSpots.length);
  const stopPanels = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 2.1, 0.08), shelterGlassMat, busStopSpots.length);

  busStopSpots.forEach(([bx, bz, rot], i) => {
    tempObj.position.set(bx, 2.3, bz);
    tempObj.rotation.set(0, rot, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    stopRoofs.setMatrixAt(i, tempObj.matrix);

    tempObj.position.set(bx - Math.sin(rot) * 0.5, 1.15, bz - Math.cos(rot) * 0.5);
    tempObj.updateMatrix();
    stopPanels.setMatrixAt(i, tempObj.matrix);
  });
  stopRoofs.instanceMatrix.needsUpdate = true;
  stopRoofs.computeBoundingSphere();
  stopPanels.instanceMatrix.needsUpdate = true;
  stopPanels.computeBoundingSphere();
  worldGroup.add(stopRoofs, stopPanels);

  // 4. Retro Phone Booths with illuminated cap
  const boothSpots = [[-99, -22], [-99, 36], [-21, -21], [21, -21], [-21, 39]];
  const boothFrameMat = matFn(0x1f364d, 0.42, 0.48);
  const boothCapMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x5eead4, emissiveIntensity: 1.3 });
  neonCollector.push(boothCapMat);
  const booths = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 2.25, 0.95), boothFrameMat, boothSpots.length);
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.98, 0.24, 0.98), boothCapMat, boothSpots.length);

  boothSpots.forEach(([px, pz], i) => {
    tempObj.position.set(px, 1.12, pz);
    tempObj.rotation.set(0, 0, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    booths.setMatrixAt(i, tempObj.matrix);

    tempObj.position.set(px, 2.34, pz);
    tempObj.updateMatrix();
    caps.setMatrixAt(i, tempObj.matrix);
    collisionList.push({ x: px, z: pz, hx: 0.55, hz: 0.55, h: 2.4 });
  });
  booths.instanceMatrix.needsUpdate = true;
  booths.computeBoundingSphere();
  caps.instanceMatrix.needsUpdate = true;
  caps.computeBoundingSphere();
  worldGroup.add(booths, caps);
}

export function buildOuterDistrictLandmarks(worldGroup, collisionList, neonCollector, matFn, addPalmFn) {
  // 1. Coral Keys Islands offshore (playable sandy keys reachable by swim or boat)
  const sandTex = createSandShoreTextures(128);
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sandTex.map,
    roughnessMap: sandTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
  });
  const rockMat = matFn(0x5b5d66, 0.88, 0.05);
  const harborBeacons = worldGroup.userData.harborBeacons || (worldGroup.userData.harborBeacons = []);
  for (const isl of CORAL_KEY_ISLANDS) {
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(isl.rx * 0.72, isl.rx, isl.height + 0.5, 14), sandMat);
    mound.position.set(isl.x, (isl.height - 0.5) * 0.5, isl.z);
    mound.scale.set(1, 1, isl.rz / Math.max(1, isl.rx));
    mound.receiveShadow = true;
    worldGroup.add(mound);

    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), rockMat);
    rock.position.set(isl.x + isl.rx * 0.55, 0.6, isl.z - isl.rz * 0.35);
    worldGroup.add(rock);

    addPalmFn(isl.x - 3, isl.z + 2, 0.95);
    addPalmFn(isl.x + 4, isl.z - 3, 0.85);

    if (isl.hasBeacon) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 12, 10), matFn(0xf5ebe0, 0.75, 0.05));
      tower.position.set(isl.x, 6.5, isl.z);
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.7, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xffd185, emissive: 0xff9f59, emissiveIntensity: 2.2, roughness: 0.2 })
      );
      lamp.position.set(isl.x, 13.0, isl.z);
      harborBeacons.push({ mesh: lamp, baseY: 13.0, speed: 2.2, phase: 0, baseIntensity: 2.2, ampIntensity: 1.0, bobAmp: 0 });
      worldGroup.add(tower, lamp);
      collisionList.push({ x: isl.x, z: isl.z, hx: 1.9, hz: 1.9, h: 12 });
    }

    if (isl.id === 'key.mid') {
      // Composite Coral Keys Stilt Villa & eastern timber boat dock
      const villaGroup = new THREE.Group();
      const vx = isl.x - 8;
      const vz = isl.z - 5;
      const groundY = isl.height - 0.32;
      const stiltMat = matFn(0x6e513b, 0.92, 0.02);
      const deckMat = matFn(0x9c6e4b, 0.86, 0.03);
      const trimMat = matFn(0xf4efe6, 0.62, 0.05);
      const wallMat = matFn(0xf7ece0, 0.84, 0.02);
      const roofMat = matFn(0xd96b52, 0.74, 0.04);
      const shutterMat = matFn(0x2a9d8f, 0.52, 0.08);
      const metalMat = matFn(0xb8c4cc, 0.28, 0.86);
      const winMat = new THREE.MeshStandardMaterial({ color: 0xffdfa8, emissive: 0xffa857, emissiveIntensity: 1.4, roughness: 0.18 });
      neonCollector.push(winMat);

      // Stilts
      const stiltGeo = new THREE.CylinderGeometry(0.18, 0.22, 2.2, 8);
      for (const sx of [-2.8, 2.8]) {
        for (const sz of [-2.1, 2.1]) {
          const stilt = new THREE.Mesh(stiltGeo, stiltMat);
          stilt.position.set(sx, 0.85, sz);
          villaGroup.add(stilt);
        }
      }
      // Elevated coastal deck + perimeter rails
      const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 5.8), deckMat);
      deck.position.set(0, 1.9, 0);
      deck.receiveShadow = true;
      villaGroup.add(deck);
      const frontRail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 0.12), trimMat);
      frontRail.position.set(0, 2.65, 2.8);
      const backRail = frontRail.clone();
      backRail.position.z = -2.8;
      villaGroup.add(frontRail, backRail);
      // Villa body, roof, finial, shutters & warm window
      const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.5, 4.0), wallMat);
      body.position.set(0, 3.25, -0.2);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.65, 2.15, 4), roofMat);
      roof.position.set(0, 5.55, -0.2);
      roof.rotation.y = Math.PI / 4;
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.45, 8), metalMat);
      finial.position.set(0, 6.72, -0.2);
      const shutterL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 1.05), shutterMat);
      shutterL.position.set(-1.35, 3.35, 1.84);
      const shutterR = shutterL.clone();
      shutterR.position.x = 1.35;
      const winFront = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.05, 0.12), winMat);
      winFront.position.set(0, 3.35, 1.82);
      const winEast = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 1.5), winMat);
      winEast.position.set(2.62, 3.35, -0.2);
      villaGroup.add(body, roof, finial, shutterL, shutterR, winFront, winEast);
      villaGroup.position.set(vx, groundY, vz);
      worldGroup.add(villaGroup);
      collisionList.push({ x: vx, z: vz, hx: 3.8, hz: 3.1, h: 6.2 });

      // Eastern timber boat dock & slip pilings
      const dockGroup = new THREE.Group();
      const pier = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.24, 3.2), deckMat);
      pier.position.set(-175.5, 0.36, isl.z);
      pier.receiveShadow = true;
      dockGroup.add(pier);

      const pilingGeo = new THREE.CylinderGeometry(0.22, 0.26, 2.5, 8);
      const cleatGeo = new THREE.BoxGeometry(0.45, 0.16, 0.18);
      for (const px of [-181.5, -175.5, -169.5]) {
        for (const pz of [isl.z - 1.45, isl.z + 1.45]) {
          const piling = new THREE.Mesh(pilingGeo, stiltMat);
          piling.position.set(px, 0.15, pz);
          dockGroup.add(piling);
        }
        if (px !== -181.5) {
          const cleat = new THREE.Mesh(cleatGeo, metalMat);
          cleat.position.set(px, 0.56, isl.z + 1.3);
          dockGroup.add(cleat);
        }
      }
      // Dock lantern posts
      const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.45, 6);
      const globeGeo = new THREE.SphereGeometry(0.18, 8, 6);
      [-175.5, -169.5].forEach((lx, li) => {
        const post = new THREE.Mesh(postGeo, metalMat);
        post.position.set(lx, 1.15, isl.z - 1.45);
        const lanternMat = new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffa652, emissiveIntensity: 1.7, roughness: 0.22 });
        const globe = new THREE.Mesh(globeGeo, lanternMat);
        globe.position.set(lx, 1.92, isl.z - 1.45);
        harborBeacons.push({ mesh: globe, baseY: 1.92, speed: 1.8, phase: li * 1.4, baseIntensity: 1.7, ampIntensity: 0.45, bobAmp: 0 });
        dockGroup.add(post, globe);
      });
      // Floating harbor channel buoy east of slip
      const buoyGroup = new THREE.Group();
      const buoyBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.9, 10), matFn(0xd64545, 0.48, 0.25));
      const buoyMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.35, 8), metalMat);
      buoyMast.position.y = 1.05;
      const buoyLamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff4b3a, emissiveIntensity: 2.0, roughness: 0.2 })
      );
      buoyLamp.position.y = 1.8;
      buoyGroup.add(buoyBase, buoyMast, buoyLamp);
      buoyGroup.position.set(-164, 0.22, isl.z);
      harborBeacons.push({ mesh: buoyGroup, lightMesh: buoyLamp, baseY: 0.22, speed: 2.1, phase: 0.7, baseIntensity: 1.6, ampIntensity: 1.4, bobAmp: 0.12 });
      dockGroup.add(buoyGroup);
      worldGroup.add(dockGroup);
    }
  }

  // 2. Beach Boat Launch Ramp markers at Marina Crescent
  const rampMat = matFn(0x8e8377, 0.88, 0.05);
  for (const lz of BOAT_LAUNCH_ZONES) {
    if (lz.id === 'launch.beach-ramp') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(14, 0.25, 9), rampMat);
      slab.position.set(lz.x, -0.25, lz.z);
      slab.rotation.z = 0.08;
      slab.receiveShadow = true;
      worldGroup.add(slab);
    }
  }

  // 3. Breakwater Works Port Containers & Crane (Northwest)
  const containerColors = [0x8f5b58, 0x2a5772, 0xd49b6a, 0x3b6e84];
  const corrugatedNormal = createCorrugatedSteelNormal(128);
  const containerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: corrugatedNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.58,
    metalness: 0.42,
  });
  const containers = new THREE.InstancedMesh(new THREE.BoxGeometry(6.2, 2.6, 2.5), containerMat, 8);
  const stackPositions = [
    [-98, -104, 0], [-98, -108, 0], [-90, -104, 0], [-90, -108, 0],
    [-98, -104, 2.6], [-90, -108, 2.6], [-72, -106, 0], [-72, -106, 2.6],
  ];
  stackPositions.forEach(([cx, cz, cy], i) => {
    tempObj.position.set(cx, 1.3 + cy, cz);
    tempObj.rotation.set(0, 0, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    containers.setMatrixAt(i, tempObj.matrix);
    containers.setColorAt(i, tempCol.setHex(containerColors[i % containerColors.length]));
    if (cy === 0) collisionList.push({ x: cx, z: cz, hx: 3.2, hz: 1.3, h: 5.2 });
  });
  containers.instanceMatrix.needsUpdate = true;
  if (containers.instanceColor) containers.instanceColor.needsUpdate = true;
  containers.computeBoundingSphere();
  worldGroup.add(containers);

  // 4. Sunfield Airstrip Runway Markings (Southeast corner)
  const runwayTex = createRunwayMarkingsTextures(256, 128);
  const tarmac = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 20),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: runwayTex.map,
      roughnessMap: runwayTex.roughnessMap,
      normalMap: runwayTex.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.84,
      metalness: 0.08,
    })
  );
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.set(92, -0.07, 94);
  tarmac.receiveShadow = true;
  worldGroup.add(tarmac);

  const edgeStripMat = new THREE.MeshStandardMaterial({ color: 0xffe4b8, emissive: 0xffb366, emissiveIntensity: 1.25 });
  neonCollector.push(edgeStripMat);
  const runwayLights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.25, 0.45), edgeStripMat, 12);
  for (let i = 0; i < 6; i++) {
    const rx = 68 + i * 9.5;
    tempObj.position.set(rx, 0.08, 84.5);
    tempObj.rotation.set(0, 0, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    runwayLights.setMatrixAt(i * 2, tempObj.matrix);
    tempObj.position.set(rx, 0.08, 103.5);
    tempObj.updateMatrix();
    runwayLights.setMatrixAt(i * 2 + 1, tempObj.matrix);
  }
  runwayLights.instanceMatrix.needsUpdate = true;
  runwayLights.computeBoundingSphere();
  worldGroup.add(runwayLights);

  // Approach threshold marker bars on runway ends
  const thresholdMat = matFn(0xf3efe7, 0.72, 0.04);
  const thresholdBars = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.04, 0.48), thresholdMat, 7);
  for (let i = 0; i < 7; i++) {
    tempObj.position.set(68 + i * 8, -0.055, 94);
    tempObj.rotation.set(0, 0, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    thresholdBars.setMatrixAt(i, tempObj.matrix);
  }
  thresholdBars.instanceMatrix.needsUpdate = true;
  thresholdBars.computeBoundingSphere();
  worldGroup.add(thresholdBars);

  // 5. Gator Mist Swampy Bayou (Eastern Edge: x 76..122, z 16..70)
  const swampWater = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 54),
    new THREE.MeshPhysicalMaterial({
      color: 0x1b3a2c,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 0.7,
      transparent: true,
      opacity: 0.9,
    })
  );
  swampWater.rotation.x = -Math.PI / 2;
  swampWater.position.set(99, -0.09, 43);
  worldGroup.add(swampWater);

  // Elevated Bayou wooden plank boardwalks & stilt shacks
  const boardwalkTex = createBoardwalkPlankTextures(128);
  boardwalkTex.map.repeat.set(3, 1);
  boardwalkTex.roughnessMap.repeat.set(3, 1);
  boardwalkTex.normalMap.repeat.set(3, 1);
  const plankMat = new THREE.MeshStandardMaterial({
    color: 0xbda389,
    map: boardwalkTex.map,
    roughnessMap: boardwalkTex.roughnessMap,
    normalMap: boardwalkTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.9,
    metalness: 0.02,
  });
  const tinRoofMat = new THREE.MeshStandardMaterial({
    color: 0x5c6862,
    normalMap: corrugatedNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.56,
    metalness: 0.52,
  });
  const pilingMat = matFn(0x3a2b20, 0.95, 0.02);
  const bayouDecks = [
    { x: 90, z: 42, w: 18, d: 3.4 },
    { x: 102, z: 32, w: 3.4, d: 20 },
    { x: 108, z: 50, w: 14, d: 3.4 },
  ];
  for (const bd of bayouDecks) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(bd.w, 0.32, bd.d), plankMat);
    deck.position.set(bd.x, 0.18, bd.z);
    deck.receiveShadow = true;
    worldGroup.add(deck);
  }
  const shackSpots = [
    [88, 30], [112, 48], [104, 24],
  ];
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xffd185, emissive: 0xff9f43, emissiveIntensity: 1.9 });
  neonCollector.push(lanternMat);
  for (const [sx, sz] of shackSpots) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 4.0), plankMat);
    cabin.position.set(sx, 1.8, sz);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.55, 1.45, 4), tinRoofMat);
    roof.position.set(sx, 3.85, sz);
    roof.rotation.y = Math.PI / 4;
    const post = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.6, 4.4), pilingMat);
    post.position.set(sx, 0.25, sz);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lanternMat);
    lantern.position.set(sx - 2.3, 2.2, sz + 1.6);
    worldGroup.add(cabin, roof, post, lantern);
    collisionList.push({ x: sx, z: sz, hx: 2.3, hz: 2.1, h: 3.5 });
  }

  // Gnarled Bayou Cypress Trees + Moss Canopies + Hanging Spanish Moss Curtains
  const cypressTrunkMat = matFn(0x3b3026, 0.96, 0.01);
  const cypressLeafMat = matFn(0x2a4f38, 0.86, 0.02);
  const spanishMossMat = new THREE.MeshStandardMaterial({
    color: 0x5c6e56,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const cypressSpots = [
    [80, 22], [84, 58], [94, 64], [114, 22], [118, 36], [116, 62], [96, 20], [82, 40], [108, 60],
  ];
  const cyTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.68, 5.4, 7), cypressTrunkMat, cypressSpots.length);
  const cyCrowns = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 3.6, 7), cypressLeafMat, cypressSpots.length);
  const cyMoss = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5, 1.15, 2.1, 7, 1, true), spanishMossMat, cypressSpots.length);
  cypressSpots.forEach(([cx, cz], i) => {
    tempObj.position.set(cx, 2.6, cz);
    tempObj.rotation.set(0, i * 0.7, (i % 2 === 0 ? 0.05 : -0.05));
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    cyTrunks.setMatrixAt(i, tempObj.matrix);
    tempObj.position.set(cx, 5.6, cz);
    tempObj.updateMatrix();
    cyCrowns.setMatrixAt(i, tempObj.matrix);
    tempObj.position.set(cx, 3.7, cz);
    tempObj.updateMatrix();
    cyMoss.setMatrixAt(i, tempObj.matrix);
  });
  cyTrunks.instanceMatrix.needsUpdate = true;
  cyCrowns.instanceMatrix.needsUpdate = true;
  cyMoss.instanceMatrix.needsUpdate = true;
  cyTrunks.computeBoundingSphere();
  cyCrowns.computeBoundingSphere();
  cyMoss.computeBoundingSphere();
  worldGroup.add(cyTrunks, cyCrowns, cyMoss);

  // 6. Don Mateo Salazar's Fortified Mansion Compound (x: 18, z: 96)
  const stuccoTex = createStuccoTextures(128, [242, 224, 212]);
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe6d4c4,
    map: stuccoTex.map,
    roughnessMap: stuccoTex.roughnessMap,
    normalMap: stuccoTex.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    metalness: 0.03,
  });
  const villaMat = new THREE.MeshStandardMaterial({
    color: 0xfff2e8,
    map: stuccoTex.map,
    roughnessMap: stuccoTex.roughnessMap,
    normalMap: stuccoTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.76,
    metalness: 0.04,
  });
  const trimNeon = new THREE.MeshStandardMaterial({ color: 0xff5fd2, emissive: 0xff5fd2, emissiveIntensity: 1.5 });
  neonCollector.push(trimNeon);
  const ironMat = matFn(0x1f2832, 0.36, 0.78);

  const mansionBody = new THREE.Mesh(new THREE.BoxGeometry(16, 7.6, 11), villaMat);
  mansionBody.position.set(18, 3.8, 99);
  mansionBody.castShadow = true;
  mansionBody.receiveShadow = true;
  const mansionWingL = new THREE.Mesh(new THREE.BoxGeometry(6, 5.4, 8), villaMat);
  mansionWingL.position.set(8, 2.7, 97);
  const mansionWingR = new THREE.Mesh(new THREE.BoxGeometry(6, 5.4, 8), villaMat);
  mansionWingR.position.set(28, 2.7, 97);
  const mansionCrown = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.35, 11.4), trimNeon);
  mansionCrown.position.set(18, 7.75, 99);
  // Tiled pool border + water
  const poolCoping = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.14, 6.2), matFn(0xf2ece4, 0.65, 0.05));
  poolCoping.position.set(18, 0.02, 89);
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(9.5, 5.2),
    new THREE.MeshPhysicalMaterial({ color: 0x00e5ff, emissive: 0x0099bb, emissiveIntensity: 0.72, roughness: 0.12, clearcoat: 0.9 })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(18, 0.10, 89);
  // Wrought-iron balcony railing across front facade & courtyard entry pillars
  const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.85, 0.12), ironMat);
  balconyRail.position.set(18, 4.45, 93.3);
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.2, 1.4), villaMat);
  pillarL.position.set(12.2, 2.1, 81);
  const pillarR = pillarL.clone();
  pillarR.position.x = 23.8;
  const gateArch = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.35, 0.35), ironMat);
  gateArch.position.set(18, 4.15, 81);
  worldGroup.add(mansionBody, mansionWingL, mansionWingR, mansionCrown, poolCoping, pool, balconyRail, pillarL, pillarR, gateArch);
  collisionList.push({ x: 18, z: 99, hx: 8.2, hz: 5.7, h: 7.8 });
  collisionList.push({ x: 8, z: 97, hx: 3.2, hz: 4.2, h: 5.6 });
  collisionList.push({ x: 28, z: 97, hx: 3.2, hz: 4.2, h: 5.6 });

  // Perimeter security walls with front courtyard archway opening at z = 81
  const wallSegs = [
    { x: 6, z: 81, w: 12, d: 1.1 },
    { x: 30, z: 81, w: 12, d: 1.1 },
    { x: 0.5, z: 95, w: 1.1, d: 28 },
    { x: 35.5, z: 95, w: 1.1, d: 28 },
    { x: 18, z: 109, w: 36, d: 1.1 },
  ];
  for (const ws of wallSegs) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(ws.w, 3.2, ws.d), wallMat);
    seg.position.set(ws.x, 1.6, ws.z);
    seg.castShadow = true;
    worldGroup.add(seg);
    collisionList.push({ x: ws.x, z: ws.z, hx: ws.w * 0.5, hz: ws.d * 0.5, h: 3.2 });
  }
}

/**
 * Builds authored contextual movement affordances:
 * - Low vault barriers along Marina Promenade & Sunset Plaza
 * - Walkable stair flights & climbable crate/terrace ledges
 * - Interactive hinged doors on alley courtyard & promenade gates
 * Returns { affordances, walkableMeshes, doors, slickZones }.
 */
export function buildAuthoredMovementAffordances(worldGroup, collisionList, matFn) {
  const affordances = [];
  const walkableMeshes = [];
  const doors = [];
  const slickZones = [
    // Boat launch wet concrete ramp & Breakwater slick pier edge
    { id: 'slick.boat-launch', x: -123, z: 58, hx: 8, hz: 6, surface: 'wet', friction: 0.35 },
    { id: 'slick.breakwater-ice', x: -82, z: -96, hx: 6, hz: 5, surface: 'ice', friction: 0.14 },
  ];

  const barrierMat = matFn(0xe8a484, 0.72, 0.08);
  const trimMat = matFn(0x284359, 0.48, 0.35);
  const stairMat = matFn(0xb8a99a, 0.84, 0.04);
  const crateMat = matFn(0x3b6e84, 0.62, 0.25);
  const doorFrameMat = matFn(0x222f3e, 0.45, 0.48);
  const doorPanelMat = matFn(0xd97d65, 0.52, 0.12);

  // 1. Low Vault Barriers (0.85m high)
  const vaultSpots = [
    { id: 'vault.marina-north', x: -103, z: -18, hx: 0.32, hz: 2.2, h: 0.85, label: 'VAULT SEAWALL BARRIER' },
    { id: 'vault.marina-south', x: -103, z: 24, hx: 0.32, hz: 2.2, h: 0.85, label: 'VAULT SEAWALL BARRIER' },
    { id: 'vault.plaza-rail', x: -72, z: -14, hx: 2.1, hz: 0.32, h: 0.82, label: 'VAULT PROMENADE RAIL' },
    { id: 'vault.alley-planter', x: -24, z: 12, hx: 1.8, hz: 0.35, h: 0.8, label: 'VAULT COURTYARD WALL' },
  ];
  for (const v of vaultSpots) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(v.hx * 2, v.h, v.hz * 2), barrierMat);
    body.position.set(v.x, v.h * 0.5, v.z);
    body.castShadow = true;
    body.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(v.hx * 2 + 0.06, 0.1, v.hz * 2 + 0.06), trimMat);
    cap.position.set(v.x, v.h + 0.03, v.z);
    worldGroup.add(body, cap);
    walkableMeshes.push(body, cap);

    collisionList.push({
      id: v.id,
      x: v.x,
      z: v.z,
      hx: v.hx,
      hz: v.hz,
      h: v.h,
      topY: v.h,
      climbable: true,
    });
    affordances.push({
      id: v.id,
      type: 'vault',
      x: v.x,
      z: v.z,
      hx: v.hx,
      hz: v.hz,
      topY: v.h,
      label: v.label,
    });
  }

  // 2. Walkable Stairway Steps (4 steps rising 0.25m each -> 1.0m total) at Marina Promenade Terrace
  const stairOriginX = -92;
  const stairOriginZ = 4;
  for (let i = 0; i < 4; i++) {
    const stepH = (i + 1) * 0.25;
    const sz = stairOriginZ + i * 0.9;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, stepH, 0.9), stairMat);
    stepMesh.position.set(stairOriginX, stepH * 0.5, sz);
    stepMesh.receiveShadow = true;
    stepMesh.castShadow = true;
    worldGroup.add(stepMesh);
    walkableMeshes.push(stepMesh);
    collisionList.push({
      id: `stair.marina-${i}`,
      x: stairOriginX,
      z: sz,
      hx: 1.7,
      hz: 0.45,
      h: stepH,
      topY: stepH,
      steppable: true,
    });
  }
  // Upper landing deck attached to stairs
  const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 3.0), stairMat);
  deckMesh.position.set(stairOriginX, 0.5, stairOriginZ + 4.2);
  deckMesh.receiveShadow = true;
  worldGroup.add(deckMesh);
  walkableMeshes.push(deckMesh);
  collisionList.push({
    id: 'ledge.marina-terrace',
    x: stairOriginX,
    z: stairOriginZ + 4.2,
    hx: 1.8,
    hz: 1.5,
    h: 1.0,
    topY: 1.0,
    climbable: true,
  });
  affordances.push({
    id: 'ledge.marina-terrace',
    type: 'ledge',
    x: stairOriginX,
    z: stairOriginZ + 4.2,
    hx: 1.8,
    hz: 1.5,
    topY: 1.0,
    label: 'CLIMB TERRACE LEDGE',
  });

  // 3. Authored Climbable Ledges (shipping crates / pier platforms ~0.95-1.08m high)
  const ledgeSpots = [
    { id: 'ledge.pier-platform', x: -116, z: -26, hx: 1.6, hz: 1.6, topY: 0.95, label: 'CLIMB PIER DECK' },
    { id: 'ledge.breakwater-crate', x: -76, z: -102, hx: 1.5, hz: 1.2, topY: 1.05, label: 'CLIMB CARGO CRATE' },
    { id: 'ledge.bayou-dock', x: 90, z: 42, hx: 9.0, hz: 1.7, topY: 0.34, label: 'STEP ON BAYOU BOARDWALK' },
    { id: 'ledge.bayou-spur', x: 102, z: 32, hx: 1.7, hz: 10.0, topY: 0.34, label: 'STEP ON BAYOU BOARDWALK' },
  ];
  for (const l of ledgeSpots) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(l.hx * 2, l.topY, l.hz * 2), crateMat);
    mesh.position.set(l.x, l.topY * 0.5, l.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
    walkableMeshes.push(mesh);

    collisionList.push({
      id: l.id,
      x: l.x,
      z: l.z,
      hx: l.hx,
      hz: l.hz,
      h: l.topY,
      topY: l.topY,
      climbable: true,
    });
    affordances.push({
      id: l.id,
      type: 'ledge',
      x: l.x,
      z: l.z,
      hx: l.hx,
      hz: l.hz,
      topY: l.topY,
      label: l.label,
    });
  }

  // 4. Interactive Authored Doors (alley gate & marina service courtyard door)
  const doorSpecs = [
    { id: 'door.alley-gate', x: -18, z: -16, rotY: 0, width: 1.6, height: 2.35, label: 'OPEN COURTYARD DOOR' },
    { id: 'door.marina-gate', x: -94, z: 28, rotY: Math.PI / 2, width: 1.6, height: 2.35, label: 'OPEN MARINA GATE' },
  ];
  for (const d of doorSpecs) {
    const frameGroup = new THREE.Group();
    frameGroup.position.set(d.x, 0, d.z);
    frameGroup.rotation.y = d.rotY;

    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, d.height + 0.15, 0.22), doorFrameMat);
    postL.position.set(-d.width * 0.5 - 0.08, (d.height + 0.15) * 0.5, 0);
    const postR = postL.clone();
    postR.position.x = d.width * 0.5 + 0.08;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(d.width + 0.32, 0.18, 0.24), doorFrameMat);
    lintel.position.set(0, d.height + 0.09, 0);

    const hingePivot = new THREE.Group();
    hingePivot.position.set(-d.width * 0.5, 0, 0);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(d.width, d.height, 0.1), doorPanelMat);
    leaf.position.set(d.width * 0.5, d.height * 0.5, 0);
    leaf.castShadow = true;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.16), trimMat);
    handle.position.set(d.width * 0.86, 1.05, 0);
    hingePivot.add(leaf, handle);

    frameGroup.add(postL, postR, lintel, hingePivot);
    worldGroup.add(frameGroup);

    const rotX = Math.abs(Math.sin(d.rotY)) > 0.5;
    const colBox = {
      id: d.id,
      x: d.x,
      z: d.z,
      hx: rotX ? 0.2 : d.width * 0.5,
      hz: rotX ? d.width * 0.5 : 0.2,
      h: d.height,
      isOpen: false,
    };
    collisionList.push(colBox);

    const doorRecord = {
      id: d.id,
      type: 'door',
      x: d.x,
      z: d.z,
      hx: colBox.hx,
      hz: colBox.hz,
      pivot: hingePivot,
      colBox,
      isOpen: false,
      angle: 0,
      targetAngle: 0,
      label: d.label,
    };
    doors.push(doorRecord);
    affordances.push(doorRecord);
  }

  return { affordances, walkableMeshes, doors, slickZones };
}

