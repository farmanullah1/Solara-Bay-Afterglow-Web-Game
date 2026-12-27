import * as THREE from 'three';

/**
 * Round 19 cohesive 1985 coastal & avenue detail kit for Palm Mirage:
 *   - Multi-tier Art Deco Fountain Plaza (-15, 0, -15) with pulsing aqua jet & 18 arcing droplets
 *   - Mirage Pier Grand Art Deco Archway (-112, 0, -24) welcoming visitors to the Ferris wheel
 *   - Offshore Coast Guard Helipad Barge (-146, 0.25, -56) with 8 pulsing beacons & animated windsock
 *   - 12 Instanced timber mooring cleats lining Marina Pier
 *   - 16 Instanced Art Deco terracotta sidewalk planters with sculpted tropical agave crowns
 *   - 12 Instanced zebra crosswalk decals with polygonOffset (zero Z-fighting, 1 draw call)
 *   - 6 Offshore channel marker buoys with bobbing motion & alternating red/aqua beacons
 */

export const PLANTER_SPOTS = Object.freeze([
  { x: -82, z: -14 }, { x: -82, z: 14 }, { x: -98, z: -14 }, { x: -98, z: 14 },
  { x: -8.2, z: -22 }, { x: 8.2, z: -22 }, { x: -8.2, z: 22 }, { x: 8.2, z: 22 },
  { x: -22, z: -8.2 }, { x: 22, z: -8.2 }, { x: -22, z: 8.2 }, { x: 22, z: 8.2 },
  { x: 52, z: -22 }, { x: 68, z: -22 }, { x: 52, z: 12 }, { x: 68, z: 12 },
]);

export const CLEAT_SPOTS = Object.freeze([
  { x: -125.6, z: -38 }, { x: -125.6, z: -30 }, { x: -125.6, z: -22 }, { x: -125.6, z: -14 },
  { x: -125.6, z: -6 }, { x: -125.6, z: 2 },
  { x: -130.8, z: -38 }, { x: -130.8, z: -30 }, { x: -130.8, z: -22 }, { x: -130.8, z: -14 },
  { x: -130.8, z: -6 }, { x: -130.8, z: 2 },
]);

export const CROSSWALK_SPOTS = Object.freeze([
  { x: 0, z: -7.6, rotY: 0 },
  { x: 0, z: 7.6, rotY: 0 },
  { x: -7.6, z: 0, rotY: Math.PI / 2 },
  { x: 7.6, z: 0, rotY: Math.PI / 2 },
  { x: -90, z: -7.6, rotY: 0 },
  { x: -90, z: 7.6, rotY: 0 },
  { x: -90, z: -37.6, rotY: 0 },
  { x: -90, z: 37.6, rotY: 0 },
  { x: 60, z: -7.6, rotY: 0 },
  { x: 60, z: 7.6, rotY: 0 },
  { x: 0, z: -37.6, rotY: 0 },
  { x: 0, z: 37.6, rotY: 0 },
]);

export const CHANNEL_BUOY_SPOTS = Object.freeze([
  { x: -168, z: -66, color: 0xff4fa3, phase: 0.0 },
  { x: -168, z: -28, color: 0x5eead4, phase: 1.1 },
  { x: -168, z: 12, color: 0xff4fa3, phase: 2.2 },
  { x: -186, z: -48, color: 0x5eead4, phase: 3.3 },
  { x: -186, z: -8, color: 0xff4fa3, phase: 4.4 },
  { x: -186, z: 34, color: 0x5eead4, phase: 5.5 },
]);

export const FOUNTAIN_CENTER = Object.freeze({ x: -15, z: -15 });
export const PIER_ARCH_POS = Object.freeze({ x: -112, z: -24 });
export const HELIPAD_BARGE_POS = Object.freeze({ x: -146, y: 0.28, z: -56 });

const _tmpObj = new THREE.Object3D();

function createCrosswalkTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (typeof ctx.clearRect === 'function') ctx.clearRect(0, 0, c.width, c.height);
  if (typeof ctx.fillRect === 'function') {
    ctx.fillStyle = 'rgba(244, 240, 232, 0.82)';
    const stripes = 6;
    const gap = c.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillRect(i * gap + 6, 4, gap - 14, c.height - 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHelipadTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, 256, 256);

  if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function' && typeof ctx.stroke === 'function') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (typeof ctx.beginPath === 'function' && typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function' && typeof ctx.stroke === 'function') {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(86, 72);
    ctx.lineTo(86, 184);
    ctx.moveTo(170, 72);
    ctx.lineTo(170, 184);
    ctx.moveTo(86, 128);
    ctx.lineTo(170, 128);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(77, 72, 18, 112);
    ctx.fillRect(161, 72, 18, 112);
    ctx.fillRect(86, 119, 84, 18);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createArchSignTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (typeof ctx.createLinearGradient === 'function') {
    const g = ctx.createLinearGradient(0, 0, 512, 128);
    g.addColorStop(0, '#0c1526');
    g.addColorStop(0.5, '#19223c');
    g.addColorStop(1, '#0c1526');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = '#0c1526';
  }
  if (typeof ctx.fillRect === 'function') ctx.fillRect(0, 0, 512, 128);
  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeStyle = '#ff7eb6';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 96);
  }
  if (typeof ctx.fillText === 'function') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fff8ee';
    ctx.font = '800 44px Manrope, sans-serif';
    ctx.fillText('MIRAGE PIER', 256, 54);
    ctx.shadowColor = '#ff7eb6';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffbd91';
    ctx.font = '700 18px "DM Mono", monospace';
    ctx.fillText('EST. 1985 · BOARDWALK & WHEEL', 256, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class HarborAndAvenueDetails {
  constructor(parentGroup) {
    this.parentGroup = parentGroup;
    this.root = new THREE.Group();
    this.root.name = 'harbor_and_avenue_details';

    this.fountain = null;
    this.fountainDroplets = null;
    this.dropletSeeds = [];
    this.pierArch = null;
    this.helipadBarge = null;
    this.helipadBeaconMat = null;
    this.helipadBeacons = null;
    this.windsock = null;
    this.cleatMesh = null;
    this.planterMesh = null;
    this.planterCrownMesh = null;
    this.crosswalkMesh = null;
    this.buoys = [];

    this._tier = 'medium';
    this._geos = [];
    this._mats = [];
    this._texs = [];
    this._state = {
      planterCount: 0,
      cleatCount: 0,
      crosswalkCount: 0,
      buoyCount: 0,
      dropletCount: 0,
      helipadBeaconCount: 0,
    };
  }

  _geo(g) { this._geos.push(g); return g; }
  _mat(m) { this._mats.push(m); return m; }
  _tex(t) { if (t) this._texs.push(t); return t; }

  build() {
    this._buildFountainPlaza();
    this._buildPierArchway();
    this._buildHelipadBarge();
    this._buildMooringCleats();
    this._buildPlanters();
    this._buildCrosswalks();
    this._buildChannelBuoys();
    if (this.parentGroup) this.parentGroup.add(this.root);
    this.update({ timeSec: 0, dayFactor: 0.35, reducedMotion: false });
    return this;
  }

  _buildFountainPlaza() {
    const g = new THREE.Group();
    g.name = 'mirage_fountain_plaza';
    g.position.set(FOUNTAIN_CENTER.x, 0, FOUNTAIN_CENTER.z);

    const marbleMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xf4eee6, roughness: 0.36, metalness: 0.08 }));
    const rimMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xd6cfc4, roughness: 0.52, metalness: 0.05 }));
    const waterMat = this._mat(new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
    }));
    const trimMat = this._mat(new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.72 }));

    const plinth = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(3.9, 4.2, 0.24, 12)), rimMat);
    plinth.position.y = 0.12;

    const basinWall = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(3.4, 3.6, 0.65, 16)), marbleMat);
    basinWall.position.y = 0.52;
    const poolSurface = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(3.15, 3.15, 0.08, 16)), waterMat);
    poolSurface.position.y = 0.84;
    const glowRing = new THREE.Mesh(this._geo(new THREE.TorusGeometry(3.25, 0.06, 6, 24)), trimMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.86;

    const stem = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(0.45, 0.65, 1.8, 10)), marbleMat);
    stem.position.y = 1.65;
    const tierBowl = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(1.55, 0.7, 0.45, 14)), marbleMat);
    tierBowl.position.y = 2.42;
    const topJet = new THREE.Mesh(
      this._geo(new THREE.CylinderGeometry(0.08, 0.28, 1.9, 8)),
      this._mat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })),
    );
    topJet.position.y = 3.55;

    g.add(plinth, basinWall, poolSurface, glowRing, stem, tierBowl, topJet);

    // 18 instanced arcing fountain droplets (1 draw call)
    const dropletCount = 18;
    const dropGeo = this._geo(new THREE.SphereGeometry(0.11, 5, 5));
    const dropMat = this._mat(new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const droplets = new THREE.InstancedMesh(dropGeo, dropMat, dropletCount);
    droplets.name = 'fountain_droplets';
    for (let i = 0; i < dropletCount; i++) {
      const ang = (i / dropletCount) * Math.PI * 2;
      const seed = { angle: ang, phase: (i % 6) / 6, speed: 0.85 + (i % 3) * 0.12 };
      this.dropletSeeds.push(seed);
      _tmpObj.position.set(Math.cos(ang) * 0.8, 2.8, Math.sin(ang) * 0.8);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      droplets.setMatrixAt(i, _tmpObj.matrix);
    }
    droplets.instanceMatrix.needsUpdate = true;
    droplets.computeBoundingSphere();
    g.add(droplets);

    this.root.add(g);
    this.fountain = { group: g, waterMat, trimMat, topJet };
    this.fountainDroplets = droplets;
    this._state.dropletCount = dropletCount;
  }

  _buildPierArchway() {
    const g = new THREE.Group();
    g.name = 'mirage_pier_archway';
    g.position.set(PIER_ARCH_POS.x, 0, PIER_ARCH_POS.z);
    g.rotation.y = Math.PI / 2;

    const stuccoMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xffe8d6, roughness: 0.65, metalness: 0.05 }));
    const coralMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xff7fa8, roughness: 0.35, emissive: new THREE.Color(0xff4fa3), emissiveIntensity: 0.8 }));
    const tealMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.32, emissive: new THREE.Color(0x00f0ff), emissiveIntensity: 0.7 }));

    const pillarGeo = this._geo(new THREE.BoxGeometry(1.1, 7.6, 1.1));
    const capGeo = this._geo(new THREE.BoxGeometry(1.5, 0.45, 1.5));
    const finGeo = this._geo(new THREE.BoxGeometry(0.18, 6.6, 1.25));

    for (const sx of [-4.2, 4.2]) {
      const p = new THREE.Mesh(pillarGeo, stuccoMat);
      p.position.set(sx, 3.8, 0);
      const base = new THREE.Mesh(capGeo, stuccoMat);
      base.position.set(sx, 0.22, 0);
      const cap = new THREE.Mesh(capGeo, stuccoMat);
      cap.position.set(sx, 7.75, 0);
      const fin = new THREE.Mesh(finGeo, sx < 0 ? coralMat : tealMat);
      fin.position.set(sx + (sx < 0 ? -0.58 : 0.58), 3.9, 0);
      g.add(p, base, cap, fin);
    }

    const header = new THREE.Mesh(this._geo(new THREE.BoxGeometry(9.6, 2.1, 0.9)), stuccoMat);
    header.position.y = 7.4;
    const crown = new THREE.Mesh(this._geo(new THREE.BoxGeometry(5.6, 0.65, 1.0)), coralMat);
    crown.position.y = 8.75;

    const signTex = this._tex(createArchSignTexture());
    const signMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: signTex || null,
      emissive: new THREE.Color(0x5eead4),
      emissiveMap: signTex || null,
      emissiveIntensity: 0.95,
      roughness: 0.3,
    }));
    const signGeo = this._geo(new THREE.PlaneGeometry(8.8, 1.75));
    const faceF = new THREE.Mesh(signGeo, signMat);
    faceF.position.set(0, 7.4, 0.47);
    const faceB = new THREE.Mesh(signGeo, signMat);
    faceB.position.set(0, 7.4, -0.47);
    faceB.rotation.y = Math.PI;

    g.add(header, crown, faceF, faceB);
    this.root.add(g);
    this.pierArch = { group: g, coralMat, tealMat, signMat };
  }

  _buildHelipadBarge() {
    const g = new THREE.Group();
    g.name = 'harbor_helipad_barge';
    g.position.set(HELIPAD_BARGE_POS.x, HELIPAD_BARGE_POS.y, HELIPAD_BARGE_POS.z);

    const hull = new THREE.Mesh(
      this._geo(new THREE.BoxGeometry(11.6, 1.1, 11.6)),
      this._mat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.48 })),
    );
    hull.position.y = -0.3;

    const padTex = this._tex(createHelipadTexture());
    const deck = new THREE.Mesh(
      this._geo(new THREE.PlaneGeometry(10.8, 10.8)),
      this._mat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: padTex || null, roughness: 0.72, metalness: 0.12 })),
    );
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = 0.27;

    // 8 instanced perimeter aviation beacons (1 draw call)
    const beaconGeo = this._geo(new THREE.SphereGeometry(0.18, 6, 6));
    const beaconMat = this._mat(new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 }));
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, 8);
    beacons.name = 'helipad_beacons';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      _tmpObj.position.set(Math.cos(a) * 5.0, 0.4, Math.sin(a) * 5.0);
      _tmpObj.rotation.set(0, 0, 0);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      beacons.setMatrixAt(i, _tmpObj.matrix);
    }
    beacons.instanceMatrix.needsUpdate = true;
    beacons.computeBoundingSphere();

    // Animated windsock pole
    const pole = new THREE.Mesh(
      this._geo(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6)),
      this._mat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.6 })),
    );
    pole.position.set(4.8, 1.9, -4.8);
    const sockPivot = new THREE.Group();
    sockPivot.position.set(4.8, 3.55, -4.8);
    const sock = new THREE.Mesh(
      this._geo(new THREE.ConeGeometry(0.28, 1.65, 8)),
      this._mat(new THREE.MeshStandardMaterial({ color: 0xff6b35, roughness: 0.72 })),
    );
    sock.rotation.z = -Math.PI / 2;
    sock.position.x = 0.85;
    sockPivot.add(sock);

    g.add(hull, deck, beacons, pole, sockPivot);
    this.root.add(g);
    this.helipadBarge = g;
    this.helipadBeaconMat = beaconMat;
    this.helipadBeacons = beacons;
    this.windsock = sockPivot;
    this._state.helipadBeaconCount = 8;
  }

  _buildMooringCleats() {
    const count = CLEAT_SPOTS.length;
    const cleatGeo = this._geo(new THREE.CylinderGeometry(0.2, 0.24, 0.7, 7));
    const cleatMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.88, metalness: 0.08 }));
    const mesh = new THREE.InstancedMesh(cleatGeo, cleatMat, count);
    mesh.name = 'pier_mooring_cleats';
    for (let i = 0; i < count; i++) {
      const s = CLEAT_SPOTS[i];
      _tmpObj.position.set(s.x, 0.35, s.z);
      _tmpObj.rotation.set(0, 0, 0);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      mesh.setMatrixAt(i, _tmpObj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.root.add(mesh);
    this.cleatMesh = mesh;
    this._state.cleatCount = count;
  }

  _buildPlanters() {
    const count = PLANTER_SPOTS.length;
    const potGeo = this._geo(new THREE.BoxGeometry(1.15, 0.72, 1.15));
    const potMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xc97b63, roughness: 0.82, metalness: 0.04 }));
    const crownGeo = this._geo(new THREE.DodecahedronGeometry(0.68, 0));
    const crownMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x2d7d5e, roughness: 0.78 }));

    const pots = new THREE.InstancedMesh(potGeo, potMat, count);
    pots.name = 'avenue_planter_pots';
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
    crowns.name = 'avenue_planter_crowns';

    const c = new THREE.Color();
    const greens = [0x2d7d5e, 0x38946e, 0x246b50, 0x45a376];
    for (let i = 0; i < count; i++) {
      const s = PLANTER_SPOTS[i];
      _tmpObj.position.set(s.x, 0.36, s.z);
      _tmpObj.rotation.set(0, (i % 4) * 0.12, 0);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      pots.setMatrixAt(i, _tmpObj.matrix);

      _tmpObj.position.set(s.x, 1.02, s.z);
      _tmpObj.rotation.set(0, i * 0.8, 0);
      const sc = 0.88 + (i % 3) * 0.12;
      _tmpObj.scale.set(sc, sc * 0.75, sc);
      _tmpObj.updateMatrix();
      crowns.setMatrixAt(i, _tmpObj.matrix);
      c.setHex(greens[i % greens.length]);
      crowns.setColorAt(i, c);
    }
    pots.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    pots.computeBoundingSphere();
    crowns.computeBoundingSphere();

    this.root.add(pots, crowns);
    this.planterMesh = pots;
    this.planterCrownMesh = crowns;
    this._state.planterCount = count;
  }

  _buildCrosswalks() {
    const count = CROSSWALK_SPOTS.length;
    const cwTex = this._tex(createCrosswalkTexture());
    const cwGeo = this._geo(new THREE.PlaneGeometry(10.6, 2.5));
    const cwMat = this._mat(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: cwTex || null,
      transparent: true,
      opacity: cwTex ? 0.78 : 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));
    const mesh = new THREE.InstancedMesh(cwGeo, cwMat, count);
    mesh.name = 'avenue_crosswalks';
    for (let i = 0; i < count; i++) {
      const s = CROSSWALK_SPOTS[i];
      _tmpObj.position.set(s.x, -0.075, s.z);
      _tmpObj.rotation.set(-Math.PI / 2, 0, s.rotY);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      mesh.setMatrixAt(i, _tmpObj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.root.add(mesh);
    this.crosswalkMesh = mesh;
    this._state.crosswalkCount = count;
  }

  _buildChannelBuoys() {
    const baseGeo = this._geo(new THREE.CylinderGeometry(0.45, 0.65, 1.15, 8));
    const mastGeo = this._geo(new THREE.CylinderGeometry(0.1, 0.14, 1.4, 6));
    const lightGeo = this._geo(new THREE.SphereGeometry(0.22, 6, 6));
    const steelMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 }));

    for (const s of CHANNEL_BUOY_SPOTS) {
      const g = new THREE.Group();
      g.position.set(s.x, -0.15, s.z);
      const base = new THREE.Mesh(baseGeo, this._mat(new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.5 })));
      base.position.y = 0.2;
      const mast = new THREE.Mesh(mastGeo, steelMat);
      mast.position.y = 1.2;
      const lightMat = this._mat(new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.85 }));
      const light = new THREE.Mesh(lightGeo, lightMat);
      light.position.y = 1.95;
      g.add(base, mast, light);
      this.root.add(g);
      this.buoys.push({ group: g, lightMat, phase: s.phase });
    }
    this._state.buoyCount = this.buoys.length;
  }

  setQuality(tier = 'medium') {
    this._tier = tier === 'low' || tier === 'high' ? tier : 'medium';
    if (this.fountainDroplets) this.fountainDroplets.visible = this._tier !== 'low';
  }

  update({ timeSec = 0, dayFactor = 0.35, reducedMotion = false } = {}) {
    const t = Number(timeSec) || 0;
    const df = Math.max(0, Math.min(1, Number(dayFactor)));
    const nightWeight = Math.max(0, Math.min(1, (0.68 - df) / 0.48));
    const animate = this._tier !== 'low' && !reducedMotion;

    if (this.fountain) {
      this.fountain.waterMat.emissiveIntensity = 0.2 + nightWeight * 0.75;
      this.fountain.trimMat.opacity = 0.35 + nightWeight * 0.52;
      if (animate) {
        const pulse = 0.92 + 0.14 * Math.sin(t * 4.2);
        this.fountain.topJet.scale.set(pulse, 0.94 + 0.12 * Math.sin(t * 6.0), pulse);
      }
    }

    if (this.fountainDroplets) {
      const show = this._tier !== 'low';
      this.fountainDroplets.visible = show;
      if (show) {
        for (let i = 0; i < this.dropletSeeds.length; i++) {
          const sd = this.dropletSeeds[i];
          const p = animate ? ((t * sd.speed + sd.phase) % 1) : sd.phase;
          const r = 0.35 + p * 2.45;
          const y = 2.6 + Math.sin(p * Math.PI) * 1.45 - p * 1.65;
          _tmpObj.position.set(Math.cos(sd.angle) * r, y, Math.sin(sd.angle) * r);
          _tmpObj.rotation.set(0, 0, 0);
          _tmpObj.scale.setScalar(0.65 + Math.sin(p * Math.PI) * 0.55);
          _tmpObj.updateMatrix();
          this.fountainDroplets.setMatrixAt(i, _tmpObj.matrix);
        }
        this.fountainDroplets.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.pierArch) {
      const wave = animate ? (0.88 + 0.14 * Math.sin(t * 1.9)) : 1.0;
      this.pierArch.coralMat.emissiveIntensity = (0.35 + nightWeight * 1.15) * wave;
      this.pierArch.tealMat.emissiveIntensity = (0.3 + nightWeight * 1.05) * (animate ? (0.88 + 0.14 * Math.cos(t * 1.9)) : 1.0);
      this.pierArch.signMat.emissiveIntensity = (0.38 + nightWeight * 1.25) * wave;
    }

    if (this.helipadBarge) {
      const bob = animate ? Math.sin(t * 0.95) * 0.08 : 0;
      this.helipadBarge.position.y = HELIPAD_BARGE_POS.y + bob;
    }
    if (this.helipadBeaconMat) {
      const pulse = animate ? (0.55 + 0.45 * Math.sin(t * 3.0)) : 0.85;
      this.helipadBeaconMat.opacity = (0.3 + nightWeight * 0.65) * pulse;
    }
    if (this.windsock) {
      this.windsock.rotation.y = animate ? Math.sin(t * 1.2) * 0.28 : 0;
    }

    for (let i = 0; i < this.buoys.length; i++) {
      const b = this.buoys[i];
      const wave = animate ? Math.sin(t * 1.55 + b.phase) : 0;
      b.group.position.y = -0.15 + wave * 0.16;
      b.group.rotation.z = wave * 0.06;
      const blink = animate ? (0.35 + 0.65 * Math.max(0, Math.sin(t * 2.4 + b.phase))) : 0.8;
      b.lightMat.opacity = (0.32 + nightWeight * 0.65) * blink;
    }
  }

  getState() {
    return { ...this._state };
  }

  dispose() {
    if (this.parentGroup && this.root) this.parentGroup.remove(this.root);
    for (const g of this._geos) g.dispose();
    for (const m of this._mats) m.dispose();
    for (const tex of this._texs) tex.dispose();
    this._geos = [];
    this._mats = [];
    this._texs = [];
    this.fountain = null;
    this.fountainDroplets = null;
    this.dropletSeeds = [];
    this.pierArch = null;
    this.helipadBarge = null;
    this.helipadBeaconMat = null;
    this.helipadBeacons = null;
    this.windsock = null;
    this.cleatMesh = null;
    this.planterMesh = null;
    this.planterCrownMesh = null;
    this.crosswalkMesh = null;
    this.buoys = [];
    for (const k of Object.keys(this._state)) this._state[k] = 0;
  }
}
