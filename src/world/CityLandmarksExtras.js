import * as THREE from 'three';

/**
 * Living 1985 coastal landmarks and sky spectacles for Palm Mirage:
 *   - Illuminated Marina Pier Ferris Wheel with counter-rotating gondolas
 *   - Cruising Sky Blimp ("SOLARA · 85") with dual glowing side banners & strobes
 *   - 3 Rooftop Neon Billboards across Marina, Glassline, and Sunfield
 *   - Lifeguard Tower, 6 striped beach umbrellas with loungers, and 6 flickering Tiki torches
 *   - Sunfield Airstrip spinning ATC radar dish + 8 sequential runway edge strobes
 *   - 2 pooled diagonal nighttime shooting stars over the sky dome
 */

export const BILLBOARD_SPECS = Object.freeze([
  {
    id: 'billboard.palm-mirage',
    title: 'PALM MIRAGE',
    sub: 'HOTEL · OCEANFRONT',
    x: -104,
    y: 19.5,
    z: 30,
    rotY: Math.PI / 2,
    primaryHex: 0xff4fa3,
    secondaryHex: 0x00f0ff,
  },
  {
    id: 'billboard.solara-synth',
    title: 'SOLARA 85',
    sub: 'STEREO · FM 104.7',
    x: 42,
    y: 27.5,
    z: -42,
    rotY: 0.38,
    primaryHex: 0xfde047,
    secondaryHex: 0xff5fd2,
  },
  {
    id: 'billboard.bayou-air',
    title: 'BAYOU AIR',
    sub: 'CHARTER · SEAPLANES',
    x: 86,
    y: 15.2,
    z: 96,
    rotY: -Math.PI / 4,
    primaryHex: 0x5eead4,
    secondaryHex: 0xffbd91,
  },
]);

export const UMBRELLA_SPOTS = Object.freeze([
  { x: -133, z: 10, color: 0xff5f8f, rot: 0.2 },
  { x: -138, z: 14, color: 0x00e5ff, rot: 0.7 },
  { x: -133, z: 25, color: 0xfbbf24, rot: -0.3 },
  { x: -139, z: 30, color: 0x2dd4bf, rot: 0.5 },
  { x: -133, z: 38, color: 0xff7b54, rot: -0.5 },
  { x: -138, z: 43, color: 0xc084fc, rot: 0.9 },
]);

export const TIKI_SPOTS = Object.freeze([
  { x: -129, z: -2 },
  { x: -129, z: 6 },
  { x: -129, z: 15 },
  { x: -129, z: 24 },
  { x: -129, z: 33 },
  { x: -129, z: 42 },
]);

function hexToCss(hex) {
  return `#${Number(hex).toString(16).padStart(6, '0')}`;
}

function createNeonBannerTexture(title, sub, primaryHex, secondaryHex, width = 512, height = 160) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const p = hexToCss(primaryHex);
  const s = hexToCss(secondaryHex);

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#090e1d');
  grad.addColorStop(0.5, '#131830');
  grad.addColorStop(1, '#080c18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Diagonal 1985 horizon accent stripes
  ctx.fillStyle = p;
  ctx.globalAlpha = 0.14;
  ctx.fillRect(0, height - 38, width, 12);
  ctx.fillStyle = s;
  ctx.fillRect(0, height - 20, width, 6);
  ctx.globalAlpha = 1;

  // Double border frame
  ctx.strokeStyle = p;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, width - 16, height - 16);
  ctx.strokeStyle = s;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = p;
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#fff8ee';
  ctx.font = '800 50px Manrope, sans-serif';
  ctx.fillText(title, width / 2, height * 0.44);

  ctx.shadowColor = s;
  ctx.shadowBlur = 12;
  ctx.fillStyle = s;
  ctx.font = '700 20px "DM Mono", monospace';
  ctx.fillText(sub, width / 2, height * 0.72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class CityLandmarksExtras {
  constructor(parentGroup) {
    this.parentGroup = parentGroup;
    this.root = new THREE.Group();
    this.root.name = 'city_landmarks_extras';

    this.ferrisWheel = null;
    this.blimp = null;
    this.billboards = [];
    this.lifeguardTower = null;
    this.umbrellas = [];
    this.tikiTorches = [];
    this.radarTower = null;
    this.runwayLights = [];
    this.shootingStars = [];
    this.festoons = [];
    this.surfRibbons = [];

    this._tier = 'medium';
    this._sharedGeos = [];
    this._sharedMats = [];
    this._sharedTexs = [];
    this._starTimer = 2.4;
    this._starCursor = 0;

    this._lastState = {
      wheelAngle: 0,
      gondolaCount: 0,
      billboardCount: 0,
      umbrellaCount: 0,
      tikiCount: 0,
      runwayLightCount: 0,
      blimpX: 0,
      blimpZ: 0,
      activeStars: 0,
      festoonCount: 0,
      surfRibbonCount: 0,
    };
  }

  _trackGeo(g) {
    this._sharedGeos.push(g);
    return g;
  }

  _trackMat(m) {
    this._sharedMats.push(m);
    return m;
  }

  _trackTex(t) {
    if (t) this._sharedTexs.push(t);
    return t;
  }

  build() {
    this._buildFerrisWheel();
    this._buildSkyBlimp();
    this._buildRooftopBillboards();
    this._buildBeachScene();
    this._buildTikiTorches();
    this._buildAirstripRadarAndLights();
    this._buildShootingStars();
    this._buildFestoonAndSurf();
    if (this.parentGroup) {
      this.parentGroup.add(this.root);
    }
    this.update({ timeSec: 0, dayFactor: 0.25, reducedMotion: false });
    return this;
  }

  _buildFerrisWheel() {
    const group = new THREE.Group();
    group.name = 'marina_ferris_wheel';
    group.position.set(-133, 0, -24);
    group.rotation.y = Math.PI / 2;

    const steelMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.72,
    }));
    const deckMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x7c5840,
      roughness: 0.86,
      metalness: 0.04,
    }));
    const rimMatPink = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xfff1f2,
      emissive: new THREE.Color(0xff4fa3),
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.2,
    }));
    const rimMatCyan = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(0x00f0ff),
      emissiveIntensity: 1.15,
      roughness: 0.25,
      metalness: 0.2,
    }));
    const hubMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 }));

    // Grounded boardwalk plinth deck
    const plinth = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(10.5, 0.5, 5.2)), deckMat);
    plinth.position.y = 0.25;
    group.add(plinth);

    // Twin A-frame support legs flanking wheel axle at y = 12.0
    const legGeo = this._trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 13.0, 8));
    const legConfigs = [
      { x: -3.2, z: -1.45, rx: 0, rz: -0.24 },
      { x: 3.2, z: -1.45, rx: 0, rz: 0.24 },
      { x: -3.2, z: 1.45, rx: 0, rz: -0.24 },
      { x: 3.2, z: 1.45, rx: 0, rz: 0.24 },
    ];
    for (const lc of legConfigs) {
      const leg = new THREE.Mesh(legGeo, steelMat);
      leg.position.set(lc.x, 6.2, lc.z);
      leg.rotation.set(lc.rx, 0, lc.rz);
      group.add(leg);
    }

    const axle = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 3.8, 10)), steelMat);
    axle.rotation.x = Math.PI / 2;
    axle.position.y = 12.0;
    group.add(axle);

    // Rotating wheel assembly
    const spinner = new THREE.Group();
    spinner.position.y = 12.0;
    const radius = 8.8;

    const outerRimGeo = this._trackGeo(new THREE.TorusGeometry(radius, 0.22, 8, 36));
    const innerRimGeo = this._trackGeo(new THREE.TorusGeometry(radius * 0.58, 0.14, 8, 28));
    const rimF = new THREE.Mesh(outerRimGeo, rimMatPink);
    rimF.position.z = 0.9;
    const rimB = new THREE.Mesh(outerRimGeo, rimMatPink);
    rimB.position.z = -0.9;
    const innerF = new THREE.Mesh(innerRimGeo, rimMatCyan);
    innerF.position.z = 0.9;
    const innerB = new THREE.Mesh(innerRimGeo, rimMatCyan);
    innerB.position.z = -0.9;
    const hubDisc = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(1.4, 1.4, 2.1, 14)), hubMat);
    hubDisc.rotation.x = Math.PI / 2;
    spinner.add(rimF, rimB, innerF, innerB, hubDisc);

    const spokeGeo = this._trackGeo(new THREE.BoxGeometry(0.14, radius * 2, 0.12));
    const barGeo = this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 1.9, 6));
    barGeo.rotateX(Math.PI / 2);
    const carBodyGeo = this._trackGeo(new THREE.BoxGeometry(1.45, 1.05, 1.35));
    const carRoofGeo = this._trackGeo(new THREE.BoxGeometry(1.58, 0.18, 1.48));
    const gondolaColors = [0xff5f8f, 0x38bdf8, 0xfde047, 0x5eead4, 0xff9f68];
    const carRoofMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    const carMats = gondolaColors.map((hex) =>
      this._trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.15 })),
    );

    const gondolaCount = 10;
    const gondolas = [];
    for (let i = 0; i < 5; i++) {
      const spokeA = new THREE.Mesh(spokeGeo, steelMat);
      spokeA.position.z = 0.9;
      spokeA.rotation.z = (i * Math.PI) / 5;
      const spokeB = new THREE.Mesh(spokeGeo, steelMat);
      spokeB.position.z = -0.9;
      spokeB.rotation.z = (i * Math.PI) / 5;
      spinner.add(spokeA, spokeB);
    }

    for (let i = 0; i < gondolaCount; i++) {
      const ang = (i * Math.PI * 2) / gondolaCount;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(ang) * radius, Math.sin(ang) * radius, 0);
      const bar = new THREE.Mesh(barGeo, steelMat);
      const body = new THREE.Mesh(carBodyGeo, carMats[i % carMats.length]);
      body.position.y = -0.82;
      const roof = new THREE.Mesh(carRoofGeo, carRoofMat);
      roof.position.y = -0.24;
      pivot.add(bar, body, roof);
      spinner.add(pivot);
      gondolas.push(pivot);
    }

    group.add(spinner);
    this.root.add(group);
    this.ferrisWheel = { group, spinner, gondolas, rimMatPink, rimMatCyan, hubMat };
    this._lastState.gondolaCount = gondolas.length;
  }

  _buildSkyBlimp() {
    const group = new THREE.Group();
    group.name = 'solara_sky_blimp';

    const hullGeo = this._trackGeo(new THREE.SphereGeometry(4.2, 20, 14));
    hullGeo.scale(1.0, 0.88, 2.75);
    const hullMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.38,
      metalness: 0.25,
    }));
    const hull = new THREE.Mesh(hullGeo, hullMat);

    const stripeGeo = this._trackGeo(new THREE.BoxGeometry(8.55, 0.85, 11.2));
    const stripeMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xff4fa3,
      emissive: new THREE.Color(0xff4fa3),
      emissiveIntensity: 0.45,
      roughness: 0.35,
    }));
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);

    const bannerTex = this._trackTex(
      createNeonBannerTexture('SOLARA · 85', 'PALM MIRAGE BAY', 0x00f0ff, 0xff4fa3, 512, 128),
    );
    const bannerMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: bannerTex || null,
      transparent: true,
      opacity: 0.96,
    }));
    const bannerGeo = this._trackGeo(new THREE.PlaneGeometry(11.4, 2.5));
    const bannerL = new THREE.Mesh(bannerGeo, bannerMat);
    bannerL.position.set(-4.35, 0.1, 0);
    bannerL.rotation.y = -Math.PI / 2;
    const bannerR = new THREE.Mesh(bannerGeo, bannerMat);
    bannerR.position.set(4.35, 0.1, 0);
    bannerR.rotation.y = Math.PI / 2;

    const finMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.35 }));
    const finH = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(9.6, 0.22, 3.8)), finMat);
    finH.position.set(0, 0, -9.2);
    const finV = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.24, 7.6, 3.8)), finMat);
    finV.position.set(0, 0, -9.2);

    const cabin = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.1, 1.35, 4.4)),
      this._trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 })),
    );
    cabin.position.set(0, -4.1, 1.2);

    const strobeMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    const strobeGeo = this._trackGeo(new THREE.SphereGeometry(0.38, 6, 6));
    const strobeTail = new THREE.Mesh(strobeGeo, strobeMat);
    strobeTail.position.set(0, 4.1, -9.8);
    const strobeNose = new THREE.Mesh(
      strobeGeo,
      this._trackMat(new THREE.MeshBasicMaterial({ color: 0x5eead4 })),
    );
    strobeNose.position.set(0, -0.2, 11.4);

    group.add(hull, stripe, bannerL, bannerR, finH, finV, cabin, strobeTail, strobeNose);
    this.root.add(group);
    this.blimp = {
      group,
      strobeTail,
      stripeMat,
      bannerMat,
      cx: -28,
      cz: -10,
      rx: 118,
      rz: 96,
      y: 58,
      speed: 0.085,
    };
  }

  _buildRooftopBillboards() {
    const strutGeo = this._trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 6));
    const backingGeo = this._trackGeo(new THREE.BoxGeometry(11.4, 3.8, 0.42));
    const faceGeo = this._trackGeo(new THREE.PlaneGeometry(11.0, 3.45));
    const capBarGeo = this._trackGeo(new THREE.BoxGeometry(11.6, 0.16, 0.55));
    const strutMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 }));
    const backingMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.6, metalness: 0.3 }));

    for (const spec of BILLBOARD_SPECS) {
      const g = new THREE.Group();
      g.name = spec.id;
      g.position.set(spec.x, spec.y, spec.z);
      g.rotation.y = spec.rotY;

      const strutL = new THREE.Mesh(strutGeo, strutMat);
      strutL.position.set(-4.2, -3.0, 0);
      const strutR = new THREE.Mesh(strutGeo, strutMat);
      strutR.position.set(4.2, -3.0, 0);
      const backing = new THREE.Mesh(backingGeo, backingMat);

      const tex = this._trackTex(createNeonBannerTexture(spec.title, spec.sub, spec.primaryHex, spec.secondaryHex));
      const faceMat = this._trackMat(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex || null,
        emissive: new THREE.Color(spec.primaryHex),
        emissiveMap: tex || null,
        emissiveIntensity: 1.25,
        roughness: 0.28,
        metalness: 0.12,
      }));
      const faceF = new THREE.Mesh(faceGeo, faceMat);
      faceF.position.z = 0.22;
      const faceB = new THREE.Mesh(faceGeo, faceMat);
      faceB.position.z = -0.22;
      faceB.rotation.y = Math.PI;

      const topBar = new THREE.Mesh(
        capBarGeo,
        this._trackMat(new THREE.MeshBasicMaterial({ color: spec.secondaryHex })),
      );
      topBar.position.y = 1.98;

      g.add(strutL, strutR, backing, faceF, faceB, topBar);
      this.root.add(g);
      this.billboards.push({ spec, group: g, faceMat });
    }
    this._lastState.billboardCount = this.billboards.length;
  }

  _buildBeachScene() {
    // 1. Classic Miami Beach Lifeguard Tower
    const lg = new THREE.Group();
    lg.name = 'marina_lifeguard_tower';
    lg.position.set(-134, 0, 18);
    lg.rotation.y = -Math.PI / 2;

    const woodMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 }));
    const accentMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.45 }));
    const roofMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xff5f8f, roughness: 0.5 }));
    const legGeo = this._trackGeo(new THREE.BoxGeometry(0.22, 3.2, 0.22));
    for (const sx of [-1.2, 1.2]) {
      for (const sz of [-1.2, 1.2]) {
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(sx, 1.6, sz);
        leg.rotation.z = sx > 0 ? 0.08 : -0.08;
        lg.add(leg);
      }
    }
    const deck = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.2, 0.22, 3.2)), woodMat);
    deck.position.y = 3.1;
    const cabin = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.2, 2.0, 2.2)), accentMat);
    cabin.position.y = 4.2;
    const roof = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.1, 0.24, 3.1)), roofMat);
    roof.position.y = 5.3;
    roof.rotation.x = 0.08;
    const buoyRing = new THREE.Mesh(
      this._trackGeo(new THREE.TorusGeometry(0.35, 0.1, 8, 14)),
      this._trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })),
    );
    buoyRing.position.set(1.18, 4.1, 0);
    buoyRing.rotation.y = Math.PI / 2;
    lg.add(deck, cabin, roof, buoyRing);
    this.root.add(lg);
    this.lifeguardTower = lg;

    // 2. 6 Striped Beach Umbrellas & Lounge Chairs (shared geometries)
    const poleGeo = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 6));
    const canopyGeo = this._trackGeo(new THREE.ConeGeometry(1.75, 0.72, 10));
    const chairGeo = this._trackGeo(new THREE.BoxGeometry(0.85, 0.22, 1.95));
    const poleMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.45 }));
    const chairMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 }));

    for (const sp of UMBRELLA_SPOTS) {
      const u = new THREE.Group();
      u.position.set(sp.x, 0, sp.z);
      u.rotation.y = sp.rot;
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 1.25;
      const canopy = new THREE.Mesh(
        canopyGeo,
        this._trackMat(new THREE.MeshStandardMaterial({ color: sp.color, roughness: 0.68 })),
      );
      canopy.position.y = 2.45;
      const chairL = new THREE.Mesh(chairGeo, chairMat);
      chairL.position.set(-0.95, 0.14, 0.45);
      const chairR = new THREE.Mesh(chairGeo, chairMat);
      chairR.position.set(0.95, 0.14, 0.45);
      u.add(pole, canopy, chairL, chairR);
      this.root.add(u);
      this.umbrellas.push(u);
    }
    this._lastState.umbrellaCount = this.umbrellas.length;
  }

  _buildTikiTorches() {
    const poleGeo = this._trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 2.25, 6));
    const cupGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.1, 0.34, 8));
    const flameGeo = this._trackGeo(new THREE.ConeGeometry(0.14, 0.42, 7));
    const poleMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.9 }));
    const cupMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.85 }));

    for (let i = 0; i < TIKI_SPOTS.length; i++) {
      const sp = TIKI_SPOTS[i];
      const holder = new THREE.Group();
      holder.position.set(sp.x, 0, sp.z);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 1.12;
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.y = 2.28;
      const flameMat = this._trackMat(new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffae42 : 0xff7b29,
        transparent: true,
        opacity: 0.92,
      }));
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.y = 2.62;
      holder.add(pole, cup, flame);
      this.root.add(holder);
      this.tikiTorches.push({ holder, flame, flameMat, phase: i * 1.37 });
    }
    this._lastState.tikiCount = this.tikiTorches.length;
  }

  _buildAirstripRadarAndLights() {
    const rt = new THREE.Group();
    rt.name = 'sunfield_radar_tower';
    rt.position.set(104, 0, 88);

    const metalMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.6 }));
    const shackMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 }));
    const shack = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.4, 2.8, 3.4)), shackMat);
    shack.position.y = 1.4;
    const mast = new THREE.Mesh(this._trackGeo(new THREE.CylinderGeometry(0.45, 0.72, 6.2, 8)), metalMat);
    mast.position.y = 5.6;

    const dishPivot = new THREE.Group();
    dishPivot.position.y = 8.9;
    const dish = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(3.8, 1.3, 0.25)),
      this._trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.4 })),
    );
    const arm = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.22, 0.22, 1.4)), metalMat);
    arm.position.z = 0.75;
    const beacon = new THREE.Mesh(
      this._trackGeo(new THREE.SphereGeometry(0.24, 6, 6)),
      this._trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b30 })),
    );
    beacon.position.y = 0.85;
    dishPivot.add(dish, arm, beacon);

    rt.add(shack, mast, dishPivot);
    this.root.add(rt);
    this.radarTower = { group: rt, dishPivot, beacon };

    // 8 sequential amber runway approach strobes flanking Sunfield airstrip
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.65, 6));
    const bulbGeo = this._trackGeo(new THREE.SphereGeometry(0.22, 7, 7));
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const step = Math.floor(i / 2);
      const x = 68 + step * 14;
      const z = 94 + side * 10;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const post = new THREE.Mesh(postGeo, metalMat);
      post.position.y = 0.32;
      const bulbMat = this._trackMat(new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.35,
      }));
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.y = 0.76;
      g.add(post, bulb);
      this.root.add(g);
      this.runwayLights.push({ group: g, bulbMat, seqIdx: step });
    }
    this._lastState.runwayLightCount = this.runwayLights.length;
  }

  _buildShootingStars() {
    const geo = this._trackGeo(new THREE.PlaneGeometry(0.32, 16.0));
    for (let i = 0; i < 2; i++) {
      const mat = this._trackMat(new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xe0f2fe : 0xffe4e6,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.shootingStars.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 1.05,
        startX: 0,
        startY: 132,
        startZ: 0,
        vx: -85,
        vy: -32,
        vz: 40,
      });
    }
  }

  _buildFestoonAndSurf() {
    // 1. Two draped warm-amber Edison festoon string-light arcs across Marina Pier boardwalk
    const wireMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
    const bulbGeo = this._trackGeo(new THREE.SphereGeometry(0.16, 7, 7));
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 4.6, 6));
    const festoonZs = [-10, -28];

    for (let f = 0; f < festoonZs.length; f++) {
      const fz = festoonZs[f];
      const holder = new THREE.Group();
      holder.name = `pier_festoon_${f}`;
      const postL = new THREE.Mesh(postGeo, wireMat);
      postL.position.set(-125.2, 2.3, fz);
      const postR = new THREE.Mesh(postGeo, wireMat);
      postR.position.set(-131.6, 2.3, fz);

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-125.2, 4.45, fz),
        new THREE.Vector3(-128.4, 3.35, fz),
        new THREE.Vector3(-131.6, 4.45, fz),
      );
      const cableGeo = this._trackGeo(new THREE.TubeGeometry(curve, 16, 0.035, 5, false));
      const cable = new THREE.Mesh(cableGeo, wireMat);
      holder.add(postL, postR, cable);

      const bulbMat = this._trackMat(new THREE.MeshBasicMaterial({
        color: f === 0 ? 0xffd599 : 0xffbd91,
        transparent: true,
        opacity: 0.85,
      }));
      for (let b = 1; b <= 5; b++) {
        const pt = curve.getPoint(b / 6);
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(pt.x, pt.y - 0.16, pt.z);
        holder.add(bulb);
      }
      this.root.add(holder);
      this.festoons.push({ holder, bulbMat, phase: f * 1.4 });
    }
    this._lastState.festoonCount = this.festoons.length;

    // 2. Three gentle translucent shoreline surf foam ribbons washing along the sandy beach
    const surfGeo = this._trackGeo(new THREE.PlaneGeometry(2.6, 30));
    surfGeo.rotateX(-Math.PI / 2);
    const surfSpecs = [
      { x: -142.2, z: -22, phase: 0.0 },
      { x: -142.8, z: 10, phase: 1.9 },
      { x: -142.4, z: 40, phase: 3.7 },
    ];
    for (const sp of surfSpecs) {
      const mat = this._trackMat(new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }));
      const mesh = new THREE.Mesh(surfGeo, mat);
      mesh.position.set(sp.x, -0.05, sp.z);
      this.root.add(mesh);
      this.surfRibbons.push({ mesh, mat, baseX: sp.x, phase: sp.phase });
    }
    this._lastState.surfRibbonCount = this.surfRibbons.length;
  }

  triggerShootingStar(idx = -1) {
    if (this.shootingStars.length === 0) return false;
    const pick = idx >= 0 ? idx % this.shootingStars.length : this._starCursor;
    this._starCursor = (pick + 1) % this.shootingStars.length;
    const st = this.shootingStars[pick];
    st.active = true;
    st.life = st.maxLife;
    st.startX = 75 - pick * 65;
    st.startY = 128 + pick * 12;
    st.startZ = -110 + pick * 35;
    st.vx = -96 - pick * 14;
    st.vy = -34;
    st.vz = 32;
    st.mesh.position.set(st.startX, st.startY, st.startZ);
    st.mesh.rotation.set(0.35, 0.25, 1.18);
    st.mesh.visible = true;
    st.mat.opacity = 0.85;
    return true;
  }

  setQuality(tier = 'medium') {
    this._tier = tier === 'low' || tier === 'high' ? tier : 'medium';
    if (this._tier === 'low') {
      for (const st of this.shootingStars) {
        st.active = false;
        st.mesh.visible = false;
      }
    }
  }

  update({
    timeSec = 0,
    dt = 0.016,
    dayFactor = 0.25,
    reducedMotion = false,
  } = {}) {
    const t = Number(timeSec) || 0;
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    const df = Math.max(0, Math.min(1, Number(dayFactor)));
    const nightWeight = Math.max(0, Math.min(1, (0.68 - df) / 0.48));
    const animate = this._tier !== 'low' && !reducedMotion;

    // 1. Marina Pier Ferris Wheel + counter-rotating upright gondolas
    if (this.ferrisWheel) {
      const wheelAng = animate ? t * 0.22 : 0.35;
      this.ferrisWheel.spinner.rotation.z = wheelAng;
      for (let i = 0; i < this.ferrisWheel.gondolas.length; i++) {
        this.ferrisWheel.gondolas[i].rotation.z = -wheelAng;
      }
      const rimPulse = animate ? (0.85 + 0.22 * Math.sin(t * 2.2)) : 1.0;
      this.ferrisWheel.rimMatPink.emissiveIntensity = (0.45 + nightWeight * 1.45) * rimPulse;
      this.ferrisWheel.rimMatCyan.emissiveIntensity = (0.35 + nightWeight * 1.35) * (animate ? (0.85 + 0.22 * Math.cos(t * 2.2)) : 1.0);
      this._lastState.wheelAngle = wheelAng;
    }

    // 2. Sky Blimp cruise loop
    if (this.blimp) {
      const b = this.blimp;
      const a = (reducedMotion ? 0.5 : t) * b.speed;
      const x = b.cx + Math.cos(a) * b.rx;
      const z = b.cz + Math.sin(a) * b.rz;
      const dx = -Math.sin(a) * b.rx * b.speed;
      const dz = Math.cos(a) * b.rz * b.speed;
      b.group.position.set(x, b.y + (animate ? Math.sin(t * 0.55) * 1.4 : 0), z);
      b.group.rotation.y = Math.atan2(dx, dz);
      b.strobeTail.visible = Math.floor(t * 2.2) % 2 === 0;
      b.stripeMat.emissiveIntensity = 0.28 + nightWeight * 0.95;
      this._lastState.blimpX = x;
      this._lastState.blimpZ = z;
    }

    // 3. Rooftop Neon Billboards
    for (let i = 0; i < this.billboards.length; i++) {
      const bb = this.billboards[i];
      const wave = animate ? (0.88 + 0.16 * Math.sin(t * 1.55 + i * 2.1)) : 1.0;
      bb.faceMat.emissiveIntensity = (0.38 + nightWeight * 1.32) * wave;
    }

    // 4. Flickering beachfront Tiki torches
    for (let i = 0; i < this.tikiTorches.length; i++) {
      const tk = this.tikiTorches[i];
      const flicker = animate ? (0.86 + 0.22 * Math.sin(t * 11.5 + tk.phase)) : 1.0;
      tk.flame.scale.set(flicker * 0.95, 0.85 + flicker * 0.35, flicker * 0.95);
      tk.flameMat.opacity = 0.58 + nightWeight * 0.38;
    }

    // 5. Sunfield ATC Radar Dish & sequential runway edge strobes
    if (this.radarTower) {
      this.radarTower.dishPivot.rotation.y = animate ? t * 1.15 : 0.4;
      this.radarTower.beacon.visible = Math.floor(t * 2.5) % 2 === 0;
    }
    const seqSlot = Math.floor(t * 3.2) % 4;
    for (let i = 0; i < this.runwayLights.length; i++) {
      const rl = this.runwayLights[i];
      const isLit = rl.seqIdx === seqSlot;
      rl.bulbMat.opacity = isLit ? (0.55 + nightWeight * 0.45) : (0.14 + nightWeight * 0.18);
    }

    // 6. Pooled nighttime shooting stars
    if (animate && nightWeight > 0.45) {
      this._starTimer -= safeDt;
      if (this._starTimer <= 0) {
        this._starTimer = 5.5 + (this._starCursor % 2) * 3.5;
        this.triggerShootingStar();
      }
    }
    let activeStars = 0;
    for (let i = 0; i < this.shootingStars.length; i++) {
      const st = this.shootingStars[i];
      if (!st.active) continue;
      st.life = Math.max(0, st.life - safeDt);
      const p = 1 - st.life / st.maxLife;
      st.mesh.position.set(
        st.startX + st.vx * p,
        st.startY + st.vy * p,
        st.startZ + st.vz * p,
      );
      st.mat.opacity = Math.max(0, Math.sin(p * Math.PI) * 0.9);
      if (st.life <= 0) {
        st.active = false;
        st.mesh.visible = false;
      } else {
        activeStars += 1;
      }
    }
    this._lastState.activeStars = activeStars;

    // 7. Marina Pier warm-amber festoon garlands & gentle shoreline surf foam wash
    for (let i = 0; i < this.festoons.length; i++) {
      const fs = this.festoons[i];
      const shimmer = animate ? (0.86 + 0.14 * Math.sin(t * 2.4 + fs.phase)) : 1.0;
      fs.bulbMat.opacity = Math.min(1, (0.48 + nightWeight * 0.48) * shimmer);
    }
    for (let i = 0; i < this.surfRibbons.length; i++) {
      const sr = this.surfRibbons[i];
      const tide = animate ? Math.sin(t * 1.1 + sr.phase) : 0;
      sr.mesh.position.x = sr.baseX + tide * 1.15;
      sr.mesh.visible = this._tier !== 'low';
      sr.mat.opacity = 0.16 + (0.5 + 0.5 * tide) * (0.18 + nightWeight * 0.08);
    }
  }

  getState() {
    return { ...this._lastState };
  }

  dispose() {
    if (this.parentGroup && this.root) {
      this.parentGroup.remove(this.root);
    }
    for (const g of this._sharedGeos) g.dispose();
    for (const m of this._sharedMats) m.dispose();
    for (const tex of this._sharedTexs) tex.dispose();
    this._sharedGeos = [];
    this._sharedMats = [];
    this._sharedTexs = [];
    this.ferrisWheel = null;
    this.blimp = null;
    this.billboards = [];
    this.lifeguardTower = null;
    this.umbrellas = [];
    this.tikiTorches = [];
    this.radarTower = null;
    this.runwayLights = [];
    this.shootingStars = [];
    this.festoons = [];
    this.surfRibbons = [];
    this._lastState.gondolaCount = 0;
    this._lastState.billboardCount = 0;
    this._lastState.umbrellaCount = 0;
    this._lastState.tikiCount = 0;
    this._lastState.runwayLightCount = 0;
    this._lastState.activeStars = 0;
    this._lastState.festoonCount = 0;
    this._lastState.surfRibbonCount = 0;
  }
}
