import * as THREE from 'three';

/**
 * Round 22 3D visual, mod-bay, and living-world polish kit:
 *   - Two glowing Drive-In Mod Bay canopies (Sal's Auto Works & Coral Bay Garage)
 *   - 4 Animated distant Harbor Cruisers gliding along coastal shipping lanes
 *   - 12 Instanced animated Boardwalk Strollers along Ocean Mirage promenade
 *   - Wet-night specular sheen planes driven dynamically by rain wetness & night weight
 *   - Skyline crown aviation beacon wave pulsing in sequence
 */

export const MOD_BAY_CANOPY_SPOTS = Object.freeze([
  { id: 'modbay.auto-works', x: -96, z: 6, yaw: 0 },
  { id: 'modbay.coral-bay', x: 64, z: 42, yaw: Math.PI * 0.5 },
]);

export const CRUISER_LANES = Object.freeze([
  { x: -195, z: -90, radiusX: 18, radiusZ: 34, speed: 0.11, phase: 0.0 },
  { x: -208, z: 25, radiusX: 14, radiusZ: 28, speed: 0.09, phase: 1.8 },
  { x: 186, z: -55, radiusX: 22, radiusZ: 36, speed: 0.08, phase: 3.1 },
  { x: 196, z: 65, radiusX: 16, radiusZ: 26, speed: 0.12, phase: 4.5 },
]);

export const STROLLER_COUNT = 12;

export const WET_SHEEN_SPOTS = Object.freeze([
  { x: -90, z: -12, w: 12, d: 68 },
  { x: -20, z: 0, w: 54, d: 12 },
  { x: 42, z: -18, w: 12, d: 46 },
  { x: -68, z: 28, w: 18, d: 24 },
]);

export const SKYLINE_CROWN_SPOTS = Object.freeze([
  { x: -32, y: 44, z: -48 },
  { x: 18, y: 52, z: -54 },
  { x: 62, y: 38, z: -36 },
  { x: -68, y: 34, z: -64 },
]);

const _tmpObj = new THREE.Object3D();

export class WetNightLifeDetails {
  constructor(parentGroup = null) {
    this.parentGroup = parentGroup;
    this.root = new THREE.Group();
    this.root.name = 'wet_night_life_details';

    this.modBays = [];
    this.cruisers = [];
    this.strollerBodyMesh = null;
    this.strollerHeadMesh = null;
    this.wetSheenMeshes = [];
    this.crownBeacons = [];

    this._tier = 'medium';
    this._geos = [];
    this._mats = [];
    this._state = {
      modBayCount: 0,
      cruiserCount: 0,
      strollerCount: 0,
      wetSheenCount: 0,
      crownBeaconCount: 0,
    };
  }

  _geo(g) { this._geos.push(g); return g; }
  _mat(m) { this._mats.push(m); return m; }

  build() {
    this._buildModBayCanopies();
    this._buildHarborCruisers();
    this._buildBoardwalkStrollers();
    this._buildWetSheenPlanes();
    this._buildSkylineCrownWave();
    if (this.parentGroup) this.parentGroup.add(this.root);
    return this;
  }

  _buildModBayCanopies() {
    const pillarGeo = this._geo(new THREE.BoxGeometry(0.45, 4.4, 0.45));
    const roofGeo = this._geo(new THREE.BoxGeometry(8.6, 0.42, 10.6));
    const stripGeo = this._geo(new THREE.BoxGeometry(8.2, 0.16, 0.22));
    const padGeo = this._geo(new THREE.RingGeometry(2.6, 3.2, 24));
    padGeo.rotateX(-Math.PI / 2);

    const frameMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x161f30, roughness: 0.48, metalness: 0.55 }));
    const glowMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }));
    const padMat = this._mat(new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));

    for (const spot of MOD_BAY_CANOPY_SPOTS) {
      const g = new THREE.Group();
      g.position.set(spot.x, 0, spot.z);
      g.rotation.y = spot.yaw;

      for (const sx of [-3.9, 3.9]) {
        for (const sz of [-4.6, 4.6]) {
          const p = new THREE.Mesh(pillarGeo, frameMat);
          p.position.set(sx, 2.2, sz);
          g.add(p);
        }
      }
      const roof = new THREE.Mesh(roofGeo, frameMat);
      roof.position.y = 4.55;
      const frontStrip = new THREE.Mesh(stripGeo, glowMat);
      frontStrip.position.set(0, 4.35, 5.25);
      const backStrip = new THREE.Mesh(stripGeo, glowMat);
      backStrip.position.set(0, 4.35, -5.25);
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.y = 0.08;

      g.add(roof, frontStrip, backStrip, pad);
      this.root.add(g);
      this.modBays.push({ id: spot.id, group: g, glowMat, padMat, pad });
    }
    this._state.modBayCount = this.modBays.length;
  }

  _buildHarborCruisers() {
    const hullGeo = this._geo(new THREE.BoxGeometry(2.8, 1.15, 8.8));
    const cabinGeo = this._geo(new THREE.BoxGeometry(2.2, 1.0, 4.2));
    const wakeGeo = this._geo(new THREE.PlaneGeometry(3.2, 7.2));
    wakeGeo.rotateX(-Math.PI / 2);

    const hullMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 }));
    const cabinMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1e3a5f, emissiveIntensity: 0.35, roughness: 0.2 }));
    const wakeMat = this._mat(new THREE.MeshBasicMaterial({
      color: 0xccfbf1,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }));

    for (const lane of CRUISER_LANES) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.position.y = 0.48;
      const cabin = new THREE.Mesh(cabinGeo, cabinMat);
      cabin.position.set(0, 1.32, -0.4);
      const wake = new THREE.Mesh(wakeGeo, wakeMat);
      wake.position.set(0, 0.06, -7.2);
      g.add(hull, cabin, wake);
      g.position.set(lane.x + Math.cos(lane.phase) * lane.radiusX, 0.12, lane.z + Math.sin(lane.phase) * lane.radiusZ);
      this.root.add(g);
      this.cruisers.push({ lane, group: g });
    }
    this._state.cruiserCount = this.cruisers.length;
  }

  _buildBoardwalkStrollers() {
    const bodyGeo = this._geo(new THREE.CapsuleGeometry(0.24, 0.85, 3, 6));
    const headGeo = this._geo(new THREE.SphereGeometry(0.2, 6, 6));
    const bodyMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 }));
    const headMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xd69e6e, roughness: 0.72 }));

    this.strollerBodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, STROLLER_COUNT);
    this.strollerHeadMesh = new THREE.InstancedMesh(headGeo, headMat, STROLLER_COUNT);

    const palette = [0x5eead4, 0xf59e0b, 0xff7eb6, 0x38bdf8, 0xf8fafc, 0xfb7185];
    const tmpColor = new THREE.Color();
    for (let i = 0; i < STROLLER_COUNT; i++) {
      tmpColor.setHex(palette[i % palette.length]);
      this.strollerBodyMesh.setColorAt(i, tmpColor);
      _tmpObj.position.set(-104 + (i % 2) * 3.5, 0.86, -44 + i * 7.2);
      _tmpObj.rotation.set(0, 0, 0);
      _tmpObj.scale.setScalar(1);
      _tmpObj.updateMatrix();
      this.strollerBodyMesh.setMatrixAt(i, _tmpObj.matrix);
      _tmpObj.position.y = 1.68;
      _tmpObj.updateMatrix();
      this.strollerHeadMesh.setMatrixAt(i, _tmpObj.matrix);
    }
    if (this.strollerBodyMesh.instanceColor) this.strollerBodyMesh.instanceColor.needsUpdate = true;
    this.strollerBodyMesh.instanceMatrix.needsUpdate = true;
    this.strollerHeadMesh.instanceMatrix.needsUpdate = true;
    if (typeof this.strollerBodyMesh.computeBoundingSphere === 'function') this.strollerBodyMesh.computeBoundingSphere();
    if (typeof this.strollerHeadMesh.computeBoundingSphere === 'function') this.strollerHeadMesh.computeBoundingSphere();

    this.root.add(this.strollerBodyMesh, this.strollerHeadMesh);
    this._state.strollerCount = STROLLER_COUNT;
  }

  _buildWetSheenPlanes() {
    for (const s of WET_SHEEN_SPOTS) {
      const geo = this._geo(new THREE.PlaneGeometry(s.w, s.d));
      geo.rotateX(-Math.PI / 2);
      const mat = this._mat(new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(s.x, 0.045, s.z);
      mesh.visible = false;
      this.root.add(mesh);
      this.wetSheenMeshes.push({ mesh, mat });
    }
    this._state.wetSheenCount = this.wetSheenMeshes.length;
  }

  _buildSkylineCrownWave() {
    const geo = this._geo(new THREE.SphereGeometry(0.65, 8, 8));
    for (let i = 0; i < SKYLINE_CROWN_SPOTS.length; i++) {
      const s = SKYLINE_CROWN_SPOTS[i];
      const mat = this._mat(new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff4f6d : 0x5eead4,
        transparent: true,
        opacity: 0.45,
      }));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(s.x, s.y, s.z);
      this.root.add(mesh);
      this.crownBeacons.push({ mesh, mat, phase: i * 1.1 });
    }
    this._state.crownBeaconCount = this.crownBeacons.length;
  }

  setQuality(tier = 'medium') {
    this._tier = tier || 'medium';
    const isLow = this._tier === 'low';
    for (const c of this.cruisers) c.group.visible = !isLow;
    if (this.strollerBodyMesh) this.strollerBodyMesh.visible = !isLow;
    if (this.strollerHeadMesh) this.strollerHeadMesh.visible = !isLow;
  }

  update({ timeSec = 0, dayFactor = 0.35, wetness = 0, reducedMotion = false } = {}) {
    const t = Number(timeSec) || 0;
    const df = Math.max(0, Math.min(1, Number(dayFactor)));
    const nightWeight = Math.max(0, Math.min(1, (0.7 - df) / 0.48));
    const wet = Math.max(0, Math.min(1, Number(wetness) || 0));
    const animate = this._tier !== 'low' && !reducedMotion;

    // Drive-in Mod Bay beacon pulse
    for (let i = 0; i < this.modBays.length; i++) {
      const b = this.modBays[i];
      const pulse = animate ? (0.85 + 0.2 * Math.sin(t * 2.8 + i)) : 1.0;
      b.glowMat.emissiveIntensity = (0.45 + nightWeight * 0.95) * pulse;
      b.padMat.opacity = (0.25 + nightWeight * 0.35) * pulse;
      if (animate) {
        const s = 1 + Math.sin(t * 2.4 + i) * 0.06;
        b.pad.scale.set(s, s, 1);
      }
    }

    // Animated harbor cruisers
    if (this._tier !== 'low') {
      for (const c of this.cruisers) {
        const a = (animate ? t * c.lane.speed : 0) + c.lane.phase;
        c.group.position.x = c.lane.x + Math.cos(a) * c.lane.radiusX;
        c.group.position.z = c.lane.z + Math.sin(a) * c.lane.radiusZ;
        c.group.rotation.y = Math.atan2(-Math.sin(a) * c.lane.radiusX, Math.cos(a) * c.lane.radiusZ);
      }
    }

    // Animated boardwalk strollers
    if (animate && this.strollerBodyMesh && this.strollerHeadMesh) {
      for (let i = 0; i < STROLLER_COUNT; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const baseZ = -44 + ((i * 7.2 + t * 1.15 * dir) % 88 + 88) % 88;
        const bx = -104 + (i % 2) * 3.5;
        const bob = Math.abs(Math.sin(t * 5.2 + i)) * 0.07;
        _tmpObj.position.set(bx, 0.86 + bob, baseZ);
        _tmpObj.rotation.set(0, dir > 0 ? 0 : Math.PI, 0);
        _tmpObj.scale.setScalar(1);
        _tmpObj.updateMatrix();
        this.strollerBodyMesh.setMatrixAt(i, _tmpObj.matrix);
        _tmpObj.position.y = 1.68 + bob;
        _tmpObj.updateMatrix();
        this.strollerHeadMesh.setMatrixAt(i, _tmpObj.matrix);
      }
      this.strollerBodyMesh.instanceMatrix.needsUpdate = true;
      this.strollerHeadMesh.instanceMatrix.needsUpdate = true;
    }

    // Wet-night specular reflection sheen on primary strips
    const sheenOpacity = wet > 0.05 && this._tier !== 'low'
      ? Math.min(0.18, wet * (0.06 + nightWeight * 0.14))
      : 0;
    for (const s of this.wetSheenMeshes) {
      s.mesh.visible = sheenOpacity > 0.008;
      s.mat.opacity = sheenOpacity;
    }

    // Skyline crown beacon wave
    for (const cb of this.crownBeacons) {
      const wave = animate ? (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 - cb.phase), 2)) : 0.7;
      cb.mat.opacity = (0.2 + nightWeight * 0.78) * wave;
    }
  }

  getState() {
    return { ...this._state };
  }

  dispose() {
    if (this.parentGroup && this.root) this.parentGroup.remove(this.root);
    for (const g of this._geos) g.dispose();
    for (const m of this._mats) m.dispose();
    this._geos = [];
    this._mats = [];
    this.modBays = [];
    this.cruisers = [];
    this.strollerBodyMesh = null;
    this.strollerHeadMesh = null;
    this.wetSheenMeshes = [];
    this.crownBeacons = [];
    for (const k of Object.keys(this._state)) this._state[k] = 0;
  }
}
