import * as THREE from 'three';

/**
 * Round 21 3D visual & atmosphere kit:
 *   - Mirage Pier Arcade Pavilion exterior (-112, 0, -28) with neon marquee fascia & glass doors
 *   - 24 Instanced road reflective cat-eye studs lining Ocean Mirage Strip & coastal avenue
 *   - 10 Instanced Coral Keys coastal surf rocks with tint & scale variation
 *   - Offshore Patrol Harbor Gunboat circling Breakwater Docks with searchlight cone & red/blue strobe
 *   - 4 Glowing floating coastal lanterns drifting off the pier (hidden cleanly on 'low' quality)
 */

export const ARCADE_POS = Object.freeze({ x: -112, z: -28 });
export const GUNBOAT_CENTER = Object.freeze({ x: -158, z: -88 });

export const REFLECTOR_SPOTS = Object.freeze([
  { x: -90, z: -50 }, { x: -90, z: -40 }, { x: -90, z: -30 }, { x: -90, z: -20 },
  { x: -90, z: -10 }, { x: -90, z: 0 }, { x: -90, z: 10 }, { x: -90, z: 20 },
  { x: -90, z: 30 }, { x: -90, z: 40 },
  { x: -80, z: 0 }, { x: -70, z: 0 }, { x: -60, z: 0 }, { x: -50, z: 0 },
  { x: -40, z: 0 }, { x: -30, z: 0 }, { x: -20, z: 0 }, { x: -10, z: 0 },
  { x: 10, z: 0 }, { x: 20, z: 0 }, { x: 30, z: 0 }, { x: 40, z: 0 },
  { x: 50, z: 0 }, { x: 60, z: 0 },
]);

export const COAST_ROCK_SPOTS = Object.freeze([
  { x: -148, z: -46, s: 1.4 }, { x: -154, z: -38, s: 1.1 }, { x: -162, z: 18, s: 1.6 },
  { x: -166, z: 28, s: 1.2 }, { x: -182, z: 42, s: 1.8 }, { x: -190, z: 22, s: 1.3 },
  { x: -172, z: -60, s: 1.5 }, { x: -164, z: -72, s: 1.0 }, { x: -144, z: 54, s: 1.25 },
  { x: -152, z: 62, s: 1.45 },
]);

export const SKY_LANTERN_SPOTS = Object.freeze([
  { x: -124, y: 7.5, z: -18, phase: 0.0 },
  { x: -134, y: 9.2, z: -8, phase: 1.6 },
  { x: -142, y: 8.1, z: -32, phase: 3.1 },
  { x: -128, y: 10.4, z: 6, phase: 4.5 },
]);

const _tmpObj = new THREE.Object3D();

function createArcadeMarqueeTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (typeof ctx.fillRect === 'function') {
    ctx.fillStyle = '#14182b';
    ctx.fillRect(0, 0, 512, 128);
  }
  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.strokeStyle = '#ff7eb6';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 96);
  }
  if (typeof ctx.fillText === 'function') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fff8ee';
    ctx.font = '800 40px Manrope, sans-serif';
    ctx.fillText('PIER ARCADE 85', 256, 54);
    ctx.shadowColor = '#ff7eb6';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffbd91';
    ctx.font = '700 17px "DM Mono", monospace';
    ctx.fillText('STAR VIPER · MIRAGE DICE', 256, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class CoastalLifeAndPolish {
  constructor(parentGroup) {
    this.parentGroup = parentGroup;
    this.root = new THREE.Group();
    this.root.name = 'coastal_life_and_polish';

    this.arcade = null;
    this.reflectorMesh = null;
    this.rockMesh = null;
    this.gunboat = null;
    this.lanterns = [];

    this._tier = 'medium';
    this._geos = [];
    this._mats = [];
    this._texs = [];
    this._state = {
      arcadeBuilt: 0,
      reflectorCount: 0,
      rockCount: 0,
      gunboatBuilt: 0,
      lanternCount: 0,
    };
  }

  _geo(g) { this._geos.push(g); return g; }
  _mat(m) { this._mats.push(m); return m; }
  _tex(t) { if (t) this._texs.push(t); return t; }

  build() {
    this._buildArcadePavilion();
    this._buildReflectors();
    this._buildSurfRocks();
    this._buildPatrolGunboat();
    this._buildFloatingLanterns();
    if (this.parentGroup) this.parentGroup.add(this.root);
    return this;
  }

  _buildArcadePavilion() {
    const g = new THREE.Group();
    g.name = 'mirage_pier_arcade_pavilion';
    g.position.set(ARCADE_POS.x, 0, ARCADE_POS.z);

    const wallMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.7, metalness: 0.08 }));
    const trimMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x3ecfb2, emissive: 0x2dd4bf, emissiveIntensity: 0.55, roughness: 0.3 }));
    const glassMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x102a43, emissive: 0x38bdf8, emissiveIntensity: 0.35, roughness: 0.16, metalness: 0.45 }));

    const body = new THREE.Mesh(this._geo(new THREE.BoxGeometry(8.8, 5.2, 6.8)), wallMat);
    body.position.y = 2.6;
    const cornice = new THREE.Mesh(this._geo(new THREE.BoxGeometry(9.4, 0.45, 7.4)), trimMat);
    cornice.position.y = 5.35;
    const doors = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.18, 2.8, 3.6)), glassMat);
    doors.position.set(4.42, 1.4, 0);

    const tex = this._tex(createArcadeMarqueeTexture());
    const signMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex || null,
      emissive: 0x5eead4,
      emissiveMap: tex || null,
      emissiveIntensity: 0.7,
      roughness: 0.22,
    }));
    const sign = new THREE.Mesh(this._geo(new THREE.BoxGeometry(5.6, 1.4, 0.22)), signMat);
    sign.position.set(4.56, 4.1, 0);
    sign.rotation.y = Math.PI / 2;

    g.add(body, cornice, doors, sign);
    this.root.add(g);
    this.arcade = { group: g, trimMat, signMat, glassMat };
    this._state.arcadeBuilt = 1;
  }

  _buildReflectors() {
    const count = REFLECTOR_SPOTS.length;
    const geo = this._geo(new THREE.BoxGeometry(0.28, 0.06, 0.18));
    const mat = this._mat(new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'avenue_cat_eye_reflectors';
    for (let i = 0; i < count; i++) {
      const s = REFLECTOR_SPOTS[i];
      _tmpObj.position.set(s.x, -0.04, s.z);
      _tmpObj.rotation.set(0, 0, 0);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      mesh.setMatrixAt(i, _tmpObj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.root.add(mesh);
    this.reflectorMesh = mesh;
    this._state.reflectorCount = count;
  }

  _buildSurfRocks() {
    const count = COAST_ROCK_SPOTS.length;
    const geo = this._geo(new THREE.DodecahedronGeometry(1.15, 0));
    const mat = this._mat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.04 }));
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'coastal_surf_rocks';
    const c = new THREE.Color();
    const tones = [0x64748b, 0x52606d, 0x718096, 0x475569];
    for (let i = 0; i < count; i++) {
      const r = COAST_ROCK_SPOTS[i];
      _tmpObj.position.set(r.x, -0.1, r.z);
      _tmpObj.rotation.set(i * 0.4, i * 1.1, i * 0.25);
      _tmpObj.scale.set(r.s * 1.25, r.s * 0.58, r.s);
      _tmpObj.updateMatrix();
      mesh.setMatrixAt(i, _tmpObj.matrix);
      c.setHex(tones[i % tones.length]);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.root.add(mesh);
    this.rockMesh = mesh;
    this._state.rockCount = count;
  }

  _buildPatrolGunboat() {
    const g = new THREE.Group();
    g.name = 'harbor_patrol_gunboat';
    g.position.set(GUNBOAT_CENTER.x, 0.2, GUNBOAT_CENTER.z);

    const hullMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 }));
    const cabinMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
    const hull = new THREE.Mesh(this._geo(new THREE.BoxGeometry(3.2, 1.1, 8.6)), hullMat);
    hull.position.y = 0.2;
    const cabin = new THREE.Mesh(this._geo(new THREE.BoxGeometry(2.3, 1.6, 3.6)), cabinMat);
    cabin.position.set(0, 1.35, -0.4);

    const redBarMat = this._mat(new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.9 }));
    const blueBarMat = this._mat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }));
    const redLight = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.65, 0.24, 0.32)), redBarMat);
    redLight.position.set(-0.5, 2.28, 0.1);
    const blueLight = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.65, 0.24, 0.32)), blueBarMat);
    blueLight.position.set(0.5, 2.28, 0.1);

    const beamPivot = new THREE.Group();
    beamPivot.position.set(0, 2.1, 1.8);
    const beamMat = this._mat(new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    const beam = new THREE.Mesh(this._geo(new THREE.ConeGeometry(2.8, 12, 10, 1, true)), beamMat);
    beam.rotation.x = Math.PI / 2 - 0.18;
    beam.position.set(0, -1.0, 5.8);
    beamPivot.add(beam);

    g.add(hull, cabin, redLight, blueLight, beamPivot);
    this.root.add(g);
    this.gunboat = { group: g, redBarMat, blueBarMat, beamPivot, beamMat };
    this._state.gunboatBuilt = 1;
  }

  _buildFloatingLanterns() {
    const bodyGeo = this._geo(new THREE.CylinderGeometry(0.32, 0.24, 0.68, 8));
    for (const s of SKY_LANTERN_SPOTS) {
      const mat = this._mat(new THREE.MeshBasicMaterial({ color: 0xffd2a4, transparent: true, opacity: 0.72 }));
      const mesh = new THREE.Mesh(bodyGeo, mat);
      mesh.name = 'floating_coastal_lantern';
      mesh.position.set(s.x, s.y, s.z);
      this.root.add(mesh);
      this.lanterns.push({ mesh, mat, baseX: s.x, baseY: s.y, baseZ: s.z, phase: s.phase });
    }
    this._state.lanternCount = this.lanterns.length;
  }

  setQuality(tier = 'medium') {
    this._tier = tier === 'low' || tier === 'high' ? tier : 'medium';
    const show = this._tier !== 'low';
    for (let i = 0; i < this.lanterns.length; i++) {
      this.lanterns[i].mesh.visible = show;
    }
  }

  update({ timeSec = 0, dayFactor = 0.35, reducedMotion = false } = {}) {
    const t = Number(timeSec) || 0;
    const df = Math.max(0, Math.min(1, Number(dayFactor)));
    const nightWeight = Math.max(0, Math.min(1, (0.68 - df) / 0.48));
    const animate = this._tier !== 'low' && !reducedMotion;

    if (this.arcade) {
      const pulse = animate ? (0.88 + 0.14 * Math.sin(t * 2.1)) : 1.0;
      this.arcade.signMat.emissiveIntensity = (0.35 + nightWeight * 1.15) * pulse;
      this.arcade.trimMat.emissiveIntensity = 0.25 + nightWeight * 0.9;
      this.arcade.glassMat.emissiveIntensity = 0.18 + nightWeight * 0.55;
    }

    if (this.gunboat) {
      const a = animate ? t * 0.22 : 0;
      this.gunboat.group.position.x = GUNBOAT_CENTER.x + Math.cos(a) * 14;
      this.gunboat.group.position.z = GUNBOAT_CENTER.z + Math.sin(a) * 10;
      this.gunboat.group.rotation.y = -a;
      this.gunboat.group.position.y = 0.2 + (animate ? Math.sin(t * 1.5) * 0.08 : 0);
      const flash = animate ? Math.sin(t * 6.5) : 1;
      this.gunboat.redBarMat.opacity = flash > 0 ? (0.45 + nightWeight * 0.55) : 0.15;
      this.gunboat.blueBarMat.opacity = flash <= 0 ? (0.45 + nightWeight * 0.55) : 0.15;
      this.gunboat.beamMat.opacity = 0.04 + nightWeight * 0.2;
      if (animate) this.gunboat.beamPivot.rotation.y = Math.sin(t * 0.7) * 0.55;
    }

    if (this._tier !== 'low') {
      for (let i = 0; i < this.lanterns.length; i++) {
        const l = this.lanterns[i];
        l.mesh.visible = true;
        l.mat.opacity = 0.16 + nightWeight * 0.76;
        if (animate) {
          l.mesh.position.y = l.baseY + Math.sin(t * 0.7 + l.phase) * 0.55;
          l.mesh.position.x = l.baseX + Math.cos(t * 0.35 + l.phase) * 0.45;
        }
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
    this.arcade = null;
    this.reflectorMesh = null;
    this.rockMesh = null;
    this.gunboat = null;
    this.lanterns = [];
    for (const k of Object.keys(this._state)) this._state[k] = 0;
  }
}
