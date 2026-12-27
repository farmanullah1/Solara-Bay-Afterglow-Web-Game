import * as THREE from 'three';

/**
 * Round 20 cohesive 1985 coastal boardwalk, industrial harbor & skyline detail kit:
 *   - Art Deco Boardwalk Cafe Pergola (-118, 0, 4) with slatted canopy, 4 patio umbrella tables,
 *     warm string-light bar & glowing CAFE MIRAGE sign
 *   - Breakwater Harbor Container Gantry Crane (-108, 0, -96) with steel truss legs, boom,
 *     operator cab, hoist trolley cables & blinking red aviation beacon
 *   - Offshore Breaching Dolphin Pod (-176, 0, -22): 3 sculpted multi-part dolphins arcing smoothly
 *     through coastal waves (hidden cleanly on 'low' quality tier)
 *   - 16 Instanced Avenue & Plaza teak-slat benches (2 draw calls: slats + cast-iron frames)
 *   - 4 Overhead Traffic Signal Gantries at key boulevard intersections with live signal cycling
 *   - Rooftop Skyline Clock Tower Finial (46, 26, -48) with illuminated dial & sweeping hands
 */

export const CAFE_POS = Object.freeze({ x: -118, z: 4 });
export const CRANE_POS = Object.freeze({ x: -108, z: -96 });
export const DOLPHIN_POD_CENTER = Object.freeze({ x: -176, z: -22 });
export const CLOCK_TOWER_POS = Object.freeze({ x: 46, y: 26, z: -48 });

export const BENCH_SPOTS = Object.freeze([
  { x: -106, z: -12, rotY: Math.PI / 2 },
  { x: -106, z: 12, rotY: Math.PI / 2 },
  { x: -115, z: -14, rotY: 0 },
  { x: -115, z: 16, rotY: Math.PI },
  { x: -20.5, z: -15, rotY: Math.PI / 2 },
  { x: -9.5, z: -15, rotY: -Math.PI / 2 },
  { x: -15, z: -20.5, rotY: 0 },
  { x: -15, z: -9.5, rotY: Math.PI },
  { x: -83, z: -19, rotY: Math.PI / 2 },
  { x: -83, z: 19, rotY: Math.PI / 2 },
  { x: -97, z: -19, rotY: -Math.PI / 2 },
  { x: -97, z: 19, rotY: -Math.PI / 2 },
  { x: 46, z: -13.5, rotY: 0 },
  { x: 58, z: -13.5, rotY: 0 },
  { x: 46, z: 13.5, rotY: Math.PI },
  { x: 58, z: 13.5, rotY: Math.PI },
]);

export const GANTRY_SPOTS = Object.freeze([
  { x: -8, z: -8, rotY: 0, phase: 0.0 },
  { x: 8, z: 8, rotY: Math.PI, phase: 2.1 },
  { x: -98, z: -8, rotY: 0, phase: 4.2 },
  { x: 52, z: -8, rotY: 0, phase: 1.05 },
]);

const _tmpObj = new THREE.Object3D();

function createCafeSignTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (typeof ctx.createLinearGradient === 'function') {
    const g = ctx.createLinearGradient(0, 0, 512, 128);
    g.addColorStop(0, '#0f2027');
    g.addColorStop(0.5, '#19353c');
    g.addColorStop(1, '#0f2027');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = '#0f2027';
  }
  if (typeof ctx.fillRect === 'function') ctx.fillRect(0, 0, 512, 128);
  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.strokeStyle = '#ff9c83';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 96);
  }
  if (typeof ctx.fillText === 'function') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fff8ee';
    ctx.font = '800 42px Manrope, sans-serif';
    ctx.fillText('CAFE MIRAGE', 256, 54);
    ctx.shadowColor = '#ff9c83';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffbd91';
    ctx.font = '700 18px "DM Mono", monospace';
    ctx.fillText('ESPRESSO · SUNSET PATIO', 256, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createClockDialTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (typeof ctx.fillRect === 'function') {
    ctx.fillStyle = '#142033';
    ctx.fillRect(0, 0, 256, 256);
  }
  if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function' && typeof ctx.stroke === 'function') {
    ctx.fillStyle = '#f8f2e6';
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r0 = i % 3 === 0 ? 74 : 84;
      const r1 = 96;
      if (typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function') {
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
        ctx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class BoardwalkAndSkylineDetails {
  constructor(parentGroup) {
    this.parentGroup = parentGroup;
    this.root = new THREE.Group();
    this.root.name = 'boardwalk_and_skyline_details';

    this.cafe = null;
    this.crane = null;
    this.dolphins = [];
    this.benchWoodMesh = null;
    this.benchFrameMesh = null;
    this.gantries = [];
    this.clockTower = null;

    this._tier = 'medium';
    this._geos = [];
    this._mats = [];
    this._texs = [];
    this._state = {
      cafeBuilt: 0,
      craneBuilt: 0,
      dolphinCount: 0,
      benchCount: 0,
      gantryCount: 0,
      clockBuilt: 0,
    };
  }

  _geo(g) { this._geos.push(g); return g; }
  _mat(m) { this._mats.push(m); return m; }
  _tex(t) { if (t) this._texs.push(t); return t; }

  build() {
    this._buildBoardwalkCafe();
    this._buildHarborCrane();
    this._buildDolphinPod();
    this._buildAvenueBenches();
    this._buildSignalGantries();
    this._buildSkylineClockTower();
    if (this.parentGroup) this.parentGroup.add(this.root);
    return this;
  }

  _buildBoardwalkCafe() {
    const g = new THREE.Group();
    g.name = 'boardwalk_cafe_pergola';
    g.position.set(CAFE_POS.x, 0, CAFE_POS.z);

    // Timber patio deck
    const deckMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x6b5344, roughness: 0.88, metalness: 0.04 }));
    const deck = new THREE.Mesh(this._geo(new THREE.BoxGeometry(11.5, 0.36, 7.6)), deckMat);
    deck.position.y = 0.18;
    deck.receiveShadow = true;
    g.add(deck);

    // Slatted Art Deco pastel mint pergola
    const mintMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x8ecfc2, roughness: 0.56, metalness: 0.1 }));
    const postGeo = this._geo(new THREE.BoxGeometry(0.32, 3.8, 0.32));
    const postCoords = [
      [-5.2, -3.3], [5.2, -3.3], [-5.2, 3.3], [5.2, 3.3],
      [0, -3.3], [0, 3.3],
    ];
    for (const [px, pz] of postCoords) {
      const post = new THREE.Mesh(postGeo, mintMat);
      post.position.set(px, 2.08, pz);
      g.add(post);
    }

    const beamLongGeo = this._geo(new THREE.BoxGeometry(11.2, 0.28, 0.28));
    const frontBeam = new THREE.Mesh(beamLongGeo, mintMat);
    frontBeam.position.set(0, 3.92, -3.3);
    const backBeam = new THREE.Mesh(beamLongGeo, mintMat);
    backBeam.position.set(0, 3.92, 3.3);
    g.add(frontBeam, backBeam);

    const slatGeo = this._geo(new THREE.BoxGeometry(0.22, 0.16, 7.1));
    for (let i = -5; i <= 5; i++) {
      const slat = new THREE.Mesh(slatGeo, mintMat);
      slat.position.set(i * 0.98, 4.12, 0);
      g.add(slat);
    }

    // 4 patio tables & alternating coral/teal umbrellas
    const tableTopGeo = this._geo(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 10));
    const tableLegGeo = this._geo(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 6));
    const poleGeo = this._geo(new THREE.CylinderGeometry(0.05, 0.05, 2.45, 6));
    const umbGeo = this._geo(new THREE.ConeGeometry(1.45, 0.58, 8));
    const whiteMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xf6efe6, roughness: 0.45 }));
    const coralUmbMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xff7b6b, roughness: 0.72 }));
    const tealUmbMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x3ecfb2, roughness: 0.72 }));

    const tablePositions = [[-3.1, -1.3], [3.1, -1.3], [-3.1, 1.4], [3.1, 1.4]];
    for (let i = 0; i < tablePositions.length; i++) {
      const [tx, tz] = tablePositions[i];
      const tbl = new THREE.Mesh(tableTopGeo, whiteMat);
      tbl.position.set(tx, 1.24, tz);
      const leg = new THREE.Mesh(tableLegGeo, whiteMat);
      leg.position.set(tx, 0.78, tz);
      const pole = new THREE.Mesh(poleGeo, whiteMat);
      pole.position.set(tx, 2.15, tz);
      const umb = new THREE.Mesh(umbGeo, i % 2 === 0 ? coralUmbMat : tealUmbMat);
      umb.position.set(tx, 3.35, tz);
      g.add(tbl, leg, pole, umb);
    }

    // Glowing cafe fascia sign facing east toward Ocean Strip
    const signTex = this._tex(createCafeSignTexture());
    const signMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: signTex || null,
      emissive: 0x5eead4,
      emissiveMap: signTex || null,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }));
    const sign = new THREE.Mesh(this._geo(new THREE.BoxGeometry(5.2, 1.3, 0.18)), signMat);
    sign.position.set(5.38, 4.72, 0);
    sign.rotation.y = Math.PI / 2;
    g.add(sign);

    // Warm festoon light strip
    const bulbMat = this._mat(new THREE.MeshBasicMaterial({ color: 0xffd2a4, transparent: true, opacity: 0.78 }));
    const bulbBar = new THREE.Mesh(this._geo(new THREE.BoxGeometry(10.2, 0.1, 0.1)), bulbMat);
    bulbBar.position.set(0, 3.74, 0);
    g.add(bulbBar);

    this.root.add(g);
    this.cafe = { group: g, signMat, bulbMat };
    this._state.cafeBuilt = 1;
  }

  _buildHarborCrane() {
    const g = new THREE.Group();
    g.name = 'breakwater_harbor_crane';
    g.position.set(CRANE_POS.x, 0, CRANE_POS.z);

    const yellowMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.42, metalness: 0.45 }));
    const coralMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xe76f51, roughness: 0.48, metalness: 0.35 }));
    const darkSteel = this._mat(new THREE.MeshStandardMaterial({ color: 0x263241, roughness: 0.55, metalness: 0.65 }));

    // 4 tall gantry legs
    const legGeo = this._geo(new THREE.BoxGeometry(0.95, 22, 0.95));
    const legCoords = [[-4.2, -3.5], [4.2, -3.5], [-4.2, 3.5], [4.2, 3.5]];
    for (const [lx, lz] of legCoords) {
      const leg = new THREE.Mesh(legGeo, yellowMat);
      leg.position.set(lx, 11, lz);
      g.add(leg);
    }

    // Crossbeams & portal deck
    const portal = new THREE.Mesh(this._geo(new THREE.BoxGeometry(9.6, 1.4, 8.2)), yellowMat);
    portal.position.y = 14.5;
    const upperCap = new THREE.Mesh(this._geo(new THREE.BoxGeometry(9.2, 1.6, 7.6)), coralMat);
    upperCap.position.y = 22.0;
    g.add(portal, upperCap);

    // Long horizontal container boom extending out over the harbor
    const boom = new THREE.Mesh(this._geo(new THREE.BoxGeometry(24, 1.35, 1.9)), yellowMat);
    boom.position.set(-4.5, 22.4, 0);
    g.add(boom);

    // Operator cab suspended under boom
    const cab = new THREE.Mesh(this._geo(new THREE.BoxGeometry(2.4, 1.9, 2.2)), darkSteel);
    cab.position.set(-10.5, 20.5, 1.4);
    g.add(cab);

    // Hoist trolley & cables
    const trolley = new THREE.Group();
    trolley.position.set(-11, 21.5, 0);
    const cableGeo = this._geo(new THREE.CylinderGeometry(0.06, 0.06, 9.5, 5));
    const cableL = new THREE.Mesh(cableGeo, darkSteel);
    cableL.position.set(-0.9, -4.8, 0);
    const cableR = new THREE.Mesh(cableGeo, darkSteel);
    cableR.position.set(0.9, -4.8, 0);
    const spreader = new THREE.Mesh(this._geo(new THREE.BoxGeometry(2.6, 0.45, 1.4)), coralMat);
    spreader.position.set(0, -9.6, 0);
    trolley.add(cableL, cableR, spreader);
    g.add(trolley);

    // Mast & blinking red warning beacon
    const mast = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(0.18, 0.28, 4.6, 6)), darkSteel);
    mast.position.set(0, 25.0, 0);
    const beaconMat = this._mat(new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.9 }));
    const beacon = new THREE.Mesh(this._geo(new THREE.SphereGeometry(0.42, 8, 6)), beaconMat);
    beacon.position.set(0, 27.4, 0);
    g.add(mast, beacon);

    this.root.add(g);
    this.crane = { group: g, trolley, beaconMat };
    this._state.craneBuilt = 1;
  }

  _buildDolphinPod() {
    const bodyGeo = this._geo(new THREE.CapsuleGeometry(0.32, 1.55, 6, 8));
    const finGeo = this._geo(new THREE.ConeGeometry(0.24, 0.55, 5));
    const flukeGeo = this._geo(new THREE.BoxGeometry(0.75, 0.08, 0.34));
    const dolphinMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0x3b6c80,
      roughness: 0.26,
      metalness: 0.14,
    }));

    const offsets = [
      { ox: 0, oz: 0, speed: 0.58, phase: 0.0, radius: 5.5 },
      { ox: -4.2, oz: 3.4, speed: 0.62, phase: 2.05, radius: 4.8 },
      { ox: 3.6, oz: -4.1, speed: 0.54, phase: 4.1, radius: 6.0 },
    ];

    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const holder = new THREE.Group();
      holder.name = `coastal_dolphin_${i}`;

      const body = new THREE.Mesh(bodyGeo, dolphinMat);
      body.rotation.x = Math.PI / 2;
      const dorsal = new THREE.Mesh(finGeo, dolphinMat);
      dorsal.position.set(0, 0.42, -0.05);
      dorsal.rotation.x = -0.35;
      const fluke = new THREE.Mesh(flukeGeo, dolphinMat);
      fluke.position.set(0, 0.02, -1.05);
      holder.add(body, dorsal, fluke);

      const cx = DOLPHIN_POD_CENTER.x + o.ox;
      const cz = DOLPHIN_POD_CENTER.z + o.oz;
      holder.position.set(cx, -0.35, cz);
      this.root.add(holder);
      this.dolphins.push({ group: holder, cx, cz, speed: o.speed, phase: o.phase, radius: o.radius });
    }
    this._state.dolphinCount = this.dolphins.length;
  }

  _buildAvenueBenches() {
    const count = BENCH_SPOTS.length;
    const seatGeo = this._geo(new THREE.BoxGeometry(1.85, 0.14, 0.56));
    const backGeo = this._geo(new THREE.BoxGeometry(1.85, 0.52, 0.1));
    const frameGeo = this._geo(new THREE.BoxGeometry(1.68, 0.42, 0.48));
    const teakMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x8f6142, roughness: 0.78, metalness: 0.06 }));
    const ironMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.68 }));

    // Combine seat & backrest conceptually via 2× instanced slat mesh (1 draw call for wood, 1 for frames)
    const wood = new THREE.InstancedMesh(seatGeo, teakMat, count);
    wood.name = 'avenue_bench_seats';
    const frames = new THREE.InstancedMesh(frameGeo, ironMat, count);
    frames.name = 'avenue_bench_frames';

    for (let i = 0; i < count; i++) {
      const s = BENCH_SPOTS[i];
      _tmpObj.position.set(s.x, 0.46, s.z);
      _tmpObj.rotation.set(0, s.rotY, 0);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      wood.setMatrixAt(i, _tmpObj.matrix);

      _tmpObj.position.set(s.x, 0.21, s.z);
      _tmpObj.rotation.set(0, s.rotY, 0);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      frames.setMatrixAt(i, _tmpObj.matrix);
    }
    wood.instanceMatrix.needsUpdate = true;
    frames.instanceMatrix.needsUpdate = true;
    wood.computeBoundingSphere();
    frames.computeBoundingSphere();

    // Shared backrest instanced mesh reusing single draw call
    const backs = new THREE.InstancedMesh(backGeo, teakMat, count);
    backs.name = 'avenue_bench_backs';
    for (let i = 0; i < count; i++) {
      const s = BENCH_SPOTS[i];
      const sin = Math.sin(s.rotY);
      const cos = Math.cos(s.rotY);
      _tmpObj.position.set(s.x - sin * 0.24, 0.72, s.z - cos * 0.24);
      _tmpObj.rotation.set(0, s.rotY, 0);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      backs.setMatrixAt(i, _tmpObj.matrix);
    }
    backs.instanceMatrix.needsUpdate = true;
    backs.computeBoundingSphere();

    this.root.add(wood, frames, backs);
    this.benchWoodMesh = wood;
    this.benchFrameMesh = frames;
    this.benchBackMesh = backs;
    this._state.benchCount = count;
  }

  _buildSignalGantries() {
    const steelMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 }));
    const boxMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.62 }));
    const poleGeo = this._geo(new THREE.CylinderGeometry(0.18, 0.24, 6.2, 6));
    const armGeo = this._geo(new THREE.BoxGeometry(7.2, 0.22, 0.22));
    const headGeo = this._geo(new THREE.BoxGeometry(0.45, 1.15, 0.36));
    const lensGeo = this._geo(new THREE.SphereGeometry(0.12, 6, 6));

    for (let i = 0; i < GANTRY_SPOTS.length; i++) {
      const s = GANTRY_SPOTS[i];
      const g = new THREE.Group();
      g.name = `signal_gantry_${i}`;
      g.position.set(s.x, 0, s.z);
      g.rotation.y = s.rotY;

      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.y = 3.1;
      const arm = new THREE.Mesh(armGeo, steelMat);
      arm.position.set(3.4, 5.95, 0);
      const head = new THREE.Mesh(headGeo, boxMat);
      head.position.set(5.4, 5.35, 0);

      const redMat = this._mat(new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.9 }));
      const amberMat = this._mat(new THREE.MeshBasicMaterial({ color: 0xffcc00, transparent: true, opacity: 0.25 }));
      const greenMat = this._mat(new THREE.MeshBasicMaterial({ color: 0x34c759, transparent: true, opacity: 0.25 }));

      const rLens = new THREE.Mesh(lensGeo, redMat);
      rLens.position.set(5.4, 5.68, 0.19);
      const aLens = new THREE.Mesh(lensGeo, amberMat);
      aLens.position.set(5.4, 5.35, 0.19);
      const gLens = new THREE.Mesh(lensGeo, greenMat);
      gLens.position.set(5.4, 5.02, 0.19);

      g.add(pole, arm, head, rLens, aLens, gLens);
      this.root.add(g);
      this.gantries.push({ group: g, redMat, amberMat, greenMat, phase: s.phase });
    }
    this._state.gantryCount = this.gantries.length;
  }

  _buildSkylineClockTower() {
    const g = new THREE.Group();
    g.name = 'skyline_clock_tower';
    g.position.set(CLOCK_TOWER_POS.x, CLOCK_TOWER_POS.y, CLOCK_TOWER_POS.z);

    const stoneMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.65, metalness: 0.08 }));
    const tealMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 0.55, roughness: 0.3 }));
    const towerBody = new THREE.Mesh(this._geo(new THREE.BoxGeometry(5.8, 7.6, 5.8)), stoneMat);
    towerBody.position.y = 3.8;
    const roofCap = new THREE.Mesh(this._geo(new THREE.ConeGeometry(4.2, 4.4, 4)), tealMat);
    roofCap.position.y = 9.8;
    roofCap.rotation.y = Math.PI / 4;

    const dialTex = this._tex(createClockDialTexture());
    const dialMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: dialTex || null,
      emissive: 0xfff0d6,
      emissiveMap: dialTex || null,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    }));
    const dialGeo = this._geo(new THREE.CircleGeometry(2.15, 20));
    const dialW = new THREE.Mesh(dialGeo, dialMat);
    dialW.position.set(-2.96, 4.4, 0);
    dialW.rotation.y = -Math.PI / 2;

    const handMat = this._mat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    const minHand = new THREE.Group();
    minHand.position.set(-3.02, 4.4, 0);
    const minBar = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.08, 1.55, 0.14)), handMat);
    minBar.position.y = 0.62;
    minHand.add(minBar);

    const hrHand = new THREE.Group();
    hrHand.position.set(-3.04, 4.4, 0);
    const hrBar = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.08, 1.05, 0.18)), handMat);
    hrBar.position.y = 0.42;
    hrHand.add(hrBar);

    g.add(towerBody, roofCap, dialW, minHand, hrHand);
    this.root.add(g);
    this.clockTower = { group: g, dialMat, tealMat, minHand, hrHand };
    this._state.clockBuilt = 1;
  }

  setQuality(tier = 'medium') {
    this._tier = tier === 'low' || tier === 'high' ? tier : 'medium';
    const showDolphins = this._tier !== 'low';
    for (let i = 0; i < this.dolphins.length; i++) {
      this.dolphins[i].group.visible = showDolphins;
    }
  }

  update({ timeSec = 0, dayFactor = 0.35, reducedMotion = false } = {}) {
    const t = Number(timeSec) || 0;
    const df = Math.max(0, Math.min(1, Number(dayFactor)));
    const nightWeight = Math.max(0, Math.min(1, (0.68 - df) / 0.48));
    const animate = this._tier !== 'low' && !reducedMotion;

    if (this.cafe) {
      const pulse = animate ? (0.9 + 0.12 * Math.sin(t * 1.6)) : 1.0;
      this.cafe.signMat.emissiveIntensity = (0.35 + nightWeight * 1.05) * pulse;
      this.cafe.bulbMat.opacity = 0.38 + nightWeight * 0.56;
    }

    if (this.crane) {
      if (animate) {
        this.crane.trolley.position.x = -9.5 + Math.sin(t * 0.25) * 4.5;
      }
      const blink = animate ? (Math.sin(t * 3.4) > 0.15 ? 1.0 : 0.2) : 0.85;
      this.crane.beaconMat.opacity = (0.25 + nightWeight * 0.72) * blink;
    }

    if (this._tier !== 'low') {
      for (let i = 0; i < this.dolphins.length; i++) {
        const d = this.dolphins[i];
        d.group.visible = true;
        const a = t * d.speed + d.phase;
        d.group.position.x = d.cx + Math.cos(a) * d.radius;
        d.group.position.z = d.cz + Math.sin(a) * d.radius;
        const leap = animate ? Math.sin(a * 2.0) : -0.25;
        d.group.position.y = -0.35 + leap * 1.15;
        d.group.rotation.y = -a;
        d.group.rotation.x = animate ? Math.cos(a * 2.0) * 0.42 : 0;
      }
    }

    for (let i = 0; i < this.gantries.length; i++) {
      const s = this.gantries[i];
      const cyc = (t + s.phase) % 9;
      s.redMat.opacity = cyc < 4 ? 0.96 : 0.16;
      s.greenMat.opacity = cyc >= 4 && cyc < 7.6 ? 0.96 : 0.16;
      s.amberMat.opacity = cyc >= 7.6 ? 0.96 : 0.16;
    }

    if (this.clockTower) {
      this.clockTower.dialMat.emissiveIntensity = 0.22 + nightWeight * 0.88;
      this.clockTower.tealMat.emissiveIntensity = 0.18 + nightWeight * 0.78;
      if (animate) {
        this.clockTower.minHand.rotation.x = t * 0.08;
        this.clockTower.hrHand.rotation.x = t * 0.0067;
      }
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
    this.cafe = null;
    this.crane = null;
    this.dolphins = [];
    this.benchWoodMesh = null;
    this.benchFrameMesh = null;
    this.benchBackMesh = null;
    this.gantries = [];
    this.clockTower = null;
    for (const k of Object.keys(this._state)) this._state[k] = 0;
  }
}
