import * as THREE from 'three';

/**
 * Dense 1985 street, rooftop, harbor, and coastal atmospheric details for Palm Mirage:
 *   - 16 Instanced Art Deco sidewalk bollards with glowing pastel rings
 *   - 4 composite bus shelters with glass canopies, benches & warm lightboxes
 *   - 8 rooftop mechanical assemblies (cedar water towers + spinning AC fans + beacons)
 *   - 3 moored harbor sailboats gently bobbing off Marina Pier
 *   - 4 overhead avenue wire & retro signal pod spans
 *   - 48 Instanced golden sunset pollen / coastal sea-spray motes
 */

export const BOLLARD_SPOTS = Object.freeze([
  { x: -83, z: -20 }, { x: -83, z: -8 }, { x: -83, z: 8 }, { x: -83, z: 20 },
  { x: -97, z: -20 }, { x: -97, z: -8 }, { x: -97, z: 8 }, { x: -97, z: 20 },
  { x: -7, z: -48 }, { x: 7, z: -48 }, { x: -7, z: 12 }, { x: 7, z: 12 },
  { x: 53, z: -38 }, { x: 67, z: -38 }, { x: 53, z: -18 }, { x: 67, z: -18 },
]);

export const BUS_SHELTER_SPOTS = Object.freeze([
  { x: -82.5, z: -34, rotY: Math.PI / 2 },
  { x: -82.5, z: 36, rotY: Math.PI / 2 },
  { x: -8.5, z: -18, rotY: -Math.PI / 2 },
  { x: 52.5, z: -8, rotY: Math.PI / 2 },
]);

export const ROOFTOP_DETAIL_SPOTS = Object.freeze([
  { x: -102, y: 24, z: -28, kind: 'water_tower' },
  { x: -24, y: 32, z: -64, kind: 'water_tower' },
  { x: 42, y: 22, z: -42, kind: 'ac_bank' },
  { x: 72, y: 26, z: -58, kind: 'ac_bank' },
  { x: 18, y: 18, z: -74, kind: 'water_tower' },
  { x: -48, y: 16, z: -44, kind: 'ac_bank' },
  { x: 16, y: 16, z: 42, kind: 'ac_bank' },
  { x: -18, y: 15, z: 46, kind: 'water_tower' },
]);

export const SAILBOAT_SPOTS = Object.freeze([
  { x: -146, z: -38, rotY: 0.25, sailHex: 0xfff8ee, hullHex: 0xf8fafc, phase: 0.0 },
  { x: -152, z: -4, rotY: -0.18, sailHex: 0xffd6e7, hullHex: 0x38bdf8, phase: 2.1 },
  { x: -148, z: 26, rotY: 0.12, sailHex: 0xdff8ff, hullHex: 0xff9f68, phase: 4.0 },
]);

export const CABLE_SPAN_SPOTS = Object.freeze([
  { x: -90, z: -30, rotY: Math.PI / 2 },
  { x: 0, z: -30, rotY: 0 },
  { x: 60, z: 0, rotY: Math.PI / 2 },
  { x: 0, z: 30, rotY: 0 },
]);

const _tempObj = new THREE.Object3D();

export class StreetDetailKit {
  constructor(parentGroup) {
    this.parentGroup = parentGroup;
    this.root = new THREE.Group();
    this.root.name = 'street_detail_kit';

    this.bollardMesh = null;
    this.bollardRingMesh = null;
    this.bollardRingMat = null;
    this.busShelters = [];
    this.rooftopUnits = [];
    this.sailboats = [];
    this.cableSpans = [];
    this.moteMesh = null;
    this.moteMat = null;
    this.moteSeeds = [];

    this._tier = 'medium';
    this._geos = [];
    this._mats = [];
    this._state = {
      bollardCount: 0,
      shelterCount: 0,
      rooftopCount: 0,
      sailboatCount: 0,
      spanCount: 0,
      moteCount: 0,
    };
  }

  _geo(g) { this._geos.push(g); return g; }
  _mat(m) { this._mats.push(m); return m; }

  build(buildingCollision = null) {
    this._buildBollards();
    this._buildBusShelters();
    this._buildRooftopDetails(buildingCollision);
    this._buildSailboats();
    this._buildCableSpans();
    this._buildSeaSprayMotes();
    if (this.parentGroup) this.parentGroup.add(this.root);
    this.update({ timeSec: 0, dayFactor: 0.35, reducedMotion: false });
    return this;
  }

  _buildBollards() {
    const count = BOLLARD_SPOTS.length;
    const baseGeo = this._geo(new THREE.CylinderGeometry(0.14, 0.18, 0.92, 8));
    const baseMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 }));
    const ringGeo = this._geo(new THREE.CylinderGeometry(0.155, 0.155, 0.12, 8));
    const ringMat = this._mat(new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.85 }));

    const bases = new THREE.InstancedMesh(baseGeo, baseMat, count);
    bases.name = 'deco_bollards';
    const rings = new THREE.InstancedMesh(ringGeo, ringMat, count);
    rings.name = 'deco_bollard_rings';

    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const s = BOLLARD_SPOTS[i];
      _tempObj.position.set(s.x, 0.46, s.z);
      _tempObj.rotation.set(0, 0, 0);
      _tempObj.scale.setScalar(1);
      _tempObj.updateMatrix();
      bases.setMatrixAt(i, _tempObj.matrix);

      _tempObj.position.set(s.x, 0.82, s.z);
      _tempObj.updateMatrix();
      rings.setMatrixAt(i, _tempObj.matrix);
      c.setHex(i % 2 === 0 ? 0x5eead4 : 0xff7eb6);
      rings.setColorAt(i, c);
    }
    bases.instanceMatrix.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    bases.computeBoundingSphere();
    rings.computeBoundingSphere();

    this.bollardMesh = bases;
    this.bollardRingMesh = rings;
    this.bollardRingMat = ringMat;
    this.root.add(bases, rings);
    this._state.bollardCount = count;
  }

  _buildBusShelters() {
    const postGeo = this._geo(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6));
    const roofGeo = this._geo(new THREE.BoxGeometry(3.8, 0.12, 1.8));
    const glassGeo = this._geo(new THREE.BoxGeometry(3.6, 2.1, 0.08));
    const benchGeo = this._geo(new THREE.BoxGeometry(2.6, 0.14, 0.56));
    const boxGeo = this._geo(new THREE.BoxGeometry(0.95, 1.35, 0.14));

    const steelMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 }));
    const glassMat = this._mat(new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }));
    const woodMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x8b6240, roughness: 0.85 }));

    for (let i = 0; i < BUS_SHELTER_SPOTS.length; i++) {
      const s = BUS_SHELTER_SPOTS[i];
      const g = new THREE.Group();
      g.name = `bus_shelter_${i}`;
      g.position.set(s.x, 0, s.z);
      g.rotation.y = s.rotY;

      for (const px of [-1.7, 1.7]) {
        const post = new THREE.Mesh(postGeo, steelMat);
        post.position.set(px, 1.35, -0.7);
        g.add(post);
      }
      const roof = new THREE.Mesh(roofGeo, steelMat);
      roof.position.set(0, 2.72, 0);
      roof.rotation.x = 0.08;
      const backGlass = new THREE.Mesh(glassGeo, glassMat);
      backGlass.position.set(0, 1.4, -0.72);
      const bench = new THREE.Mesh(benchGeo, woodMat);
      bench.position.set(-0.3, 0.52, -0.25);

      const adMat = this._mat(new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffd5a5 : 0x8ef3ff,
        transparent: true,
        opacity: 0.72,
      }));
      const adBox = new THREE.Mesh(boxGeo, adMat);
      adBox.position.set(1.72, 1.45, 0);
      adBox.rotation.y = Math.PI / 2;

      g.add(roof, backGlass, bench, adBox);
      this.root.add(g);
      this.busShelters.push({ group: g, adMat });
    }
    this._state.shelterCount = this.busShelters.length;
  }

  _buildRooftopDetails(buildingCollision = null) {
    const legGeo = this._geo(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 6));
    const tankGeo = this._geo(new THREE.CylinderGeometry(1.5, 1.5, 2.8, 10));
    const coneGeo = this._geo(new THREE.ConeGeometry(1.75, 1.25, 10));
    const acBoxGeo = this._geo(new THREE.BoxGeometry(2.6, 1.1, 1.8));
    const fanGeo = this._geo(new THREE.BoxGeometry(1.25, 0.08, 0.24));
    const beaconGeo = this._geo(new THREE.SphereGeometry(0.22, 6, 6));

    const cedarMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x7a5138, roughness: 0.9 }));
    const steelMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.48, metalness: 0.58 }));
    const roofSlateMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 }));

    const heroRoofs = [
      { x: -102, z: -28, hx: 6, hz: 6, h: 24 },
      { x: -24, z: -64, hx: 7, hz: 7, h: 32 },
      { x: 86, z: 96, hx: 9, hz: 7, h: 11 },
    ];
    const hasWorldBuildings = Array.isArray(buildingCollision) && buildingCollision.length > 0;
    const resolveRoof = (s) => {
      if (!hasWorldBuildings) return { x: s.x, y: s.y, z: s.z };
      const pad = s.kind === 'water_tower' ? 1.8 : 1.5;
      for (let j = 0; j < heroRoofs.length; j++) {
        const hr = heroRoofs[j];
        if (Math.abs(s.x - hr.x) <= hr.hx && Math.abs(s.z - hr.z) <= hr.hz) {
          return {
            x: Math.max(hr.x - Math.max(0, hr.hx - pad), Math.min(hr.x + Math.max(0, hr.hx - pad), s.x)),
            y: hr.h,
            z: Math.max(hr.z - Math.max(0, hr.hz - pad), Math.min(hr.z + Math.max(0, hr.hz - pad), s.z)),
          };
        }
      }
      for (let j = 0; j < buildingCollision.length; j++) {
        const b = buildingCollision[j];
        if (!b || b.vehicleOnly || b.breakable || b.vehiclePassThrough) continue;
        const h = Number(b.h || 0);
        if (h < 8 || b.hx < pad || b.hz < pad) continue;
        if (Math.abs(s.x - b.x) <= b.hx && Math.abs(s.z - b.z) <= b.hz) {
          return {
            x: Math.max(b.x - (b.hx - pad), Math.min(b.x + (b.hx - pad), s.x)),
            y: h,
            z: Math.max(b.z - (b.hz - pad), Math.min(b.z + (b.hz - pad), s.z)),
          };
        }
      }
      return null;
    };

    for (let i = 0; i < ROOFTOP_DETAIL_SPOTS.length; i++) {
      const s = ROOFTOP_DETAIL_SPOTS[i];
      const placement = resolveRoof(s);
      if (!placement) continue;
      const g = new THREE.Group();
      g.position.set(placement.x, placement.y, placement.z);
      let fanPivot = null;
      let beacon = null;

      if (s.kind === 'water_tower') {
        for (const ox of [-0.9, 0.9]) {
          for (const oz of [-0.9, 0.9]) {
            const leg = new THREE.Mesh(legGeo, steelMat);
            leg.position.set(ox, 1.1, oz);
            g.add(leg);
          }
        }
        const tank = new THREE.Mesh(tankGeo, cedarMat);
        tank.position.y = 3.5;
        const cone = new THREE.Mesh(coneGeo, roofSlateMat);
        cone.position.y = 5.5;
        beacon = new THREE.Mesh(beaconGeo, this._mat(new THREE.MeshBasicMaterial({ color: 0xff3b30 })));
        beacon.position.y = 6.28;
        g.add(tank, cone, beacon);
      } else {
        const unit = new THREE.Mesh(acBoxGeo, steelMat);
        unit.position.y = 0.55;
        fanPivot = new THREE.Group();
        fanPivot.position.set(0, 1.16, 0);
        const bladeA = new THREE.Mesh(fanGeo, roofSlateMat);
        const bladeB = new THREE.Mesh(fanGeo, roofSlateMat);
        bladeB.rotation.y = Math.PI / 2;
        fanPivot.add(bladeA, bladeB);
        beacon = new THREE.Mesh(beaconGeo, this._mat(new THREE.MeshBasicMaterial({ color: 0xff3b30 })));
        beacon.position.set(1.1, 1.35, 0.7);
        g.add(unit, fanPivot, beacon);
      }

      this.root.add(g);
      this.rooftopUnits.push({ group: g, fanPivot, beacon, phase: i * 0.9 });
    }
    this._state.rooftopCount = this.rooftopUnits.length;
  }

  _buildSailboats() {
    const hullGeo = this._geo(new THREE.BoxGeometry(1.8, 0.75, 5.2));
    const cabinGeo = this._geo(new THREE.BoxGeometry(1.2, 0.5, 1.8));
    const mastGeo = this._geo(new THREE.CylinderGeometry(0.06, 0.08, 6.8, 6));
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(2.4, 0);
    sailShape.lineTo(0, 5.6);
    sailShape.closePath();
    const sailGeo = this._geo(new THREE.ShapeGeometry(sailShape));
    const lampGeo = this._geo(new THREE.SphereGeometry(0.14, 6, 6));
    const deckMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
    const mastMat = this._mat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.6 }));

    for (const s of SAILBOAT_SPOTS) {
      const g = new THREE.Group();
      g.position.set(s.x, -0.2, s.z);
      g.rotation.y = s.rotY;

      const hull = new THREE.Mesh(hullGeo, this._mat(new THREE.MeshStandardMaterial({ color: s.hullHex, roughness: 0.34, metalness: 0.2 })));
      hull.position.y = 0.2;
      const cabin = new THREE.Mesh(cabinGeo, deckMat);
      cabin.position.set(0, 0.72, -0.2);
      const mast = new THREE.Mesh(mastGeo, mastMat);
      mast.position.set(0, 3.8, 0.3);
      const sail = new THREE.Mesh(sailGeo, this._mat(new THREE.MeshStandardMaterial({
        color: s.sailHex,
        roughness: 0.78,
        side: THREE.DoubleSide,
      })));
      sail.position.set(0, 1.25, 0.25);
      sail.rotation.y = -Math.PI / 2;
      const lamp = new THREE.Mesh(lampGeo, this._mat(new THREE.MeshBasicMaterial({ color: 0xffe49e })));
      lamp.position.set(0, 7.25, 0.3);

      g.add(hull, cabin, mast, sail, lamp);
      this.root.add(g);
      this.sailboats.push({ group: g, sail, phase: s.phase, baseRotY: s.rotY });
    }
    this._state.sailboatCount = this.sailboats.length;
  }

  _buildCableSpans() {
    const poleGeo = this._geo(new THREE.CylinderGeometry(0.14, 0.18, 7.6, 7));
    const podGeo = this._geo(new THREE.BoxGeometry(0.45, 0.95, 0.32));
    const poleMat = this._mat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 }));

    for (let i = 0; i < CABLE_SPAN_SPOTS.length; i++) {
      const s = CABLE_SPAN_SPOTS[i];
      const g = new THREE.Group();
      g.position.set(s.x, 0, s.z);
      g.rotation.y = s.rotY;

      const poleL = new THREE.Mesh(poleGeo, poleMat);
      poleL.position.set(-7.1, 3.8, 0);
      const poleR = new THREE.Mesh(poleGeo, poleMat);
      poleR.position.set(7.1, 3.8, 0);

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-7.1, 7.2, 0),
        new THREE.Vector3(0, 6.45, 0),
        new THREE.Vector3(7.1, 7.2, 0),
      );
      const cableGeo = this._geo(new THREE.TubeGeometry(curve, 14, 0.04, 5, false));
      const cable = new THREE.Mesh(cableGeo, poleMat);

      const podMat = this._mat(new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfbbf24 : 0x5eead4,
        transparent: true,
        opacity: 0.85,
      }));
      const podL = new THREE.Mesh(podGeo, poleMat);
      podL.position.set(-2.6, 6.18, 0);
      const lensL = new THREE.Mesh(this._geo(new THREE.SphereGeometry(0.16, 6, 6)), podMat);
      lensL.position.set(-2.6, 6.08, 0.18);
      const podR = new THREE.Mesh(podGeo, poleMat);
      podR.position.set(2.6, 6.18, 0);
      const lensR = new THREE.Mesh(this._geo(new THREE.SphereGeometry(0.16, 6, 6)), podMat);
      lensR.position.set(2.6, 6.08, 0.18);

      g.add(poleL, poleR, cable, podL, lensL, podR, lensR);
      this.root.add(g);
      this.cableSpans.push({ group: g, podMat, phase: i * 1.1 });
    }
    this._state.spanCount = this.cableSpans.length;
  }

  _buildSeaSprayMotes() {
    const count = 48;
    const geo = this._geo(new THREE.PlaneGeometry(0.26, 0.26));
    const mat = this._mat(new THREE.MeshBasicMaterial({
      color: 0xffefc2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'coastal_pollen_motes';
    mesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const seed = {
        x: -138 + ((i * 29) % 180),
        y: 1.6 + ((i * 13) % 90) * 0.1,
        z: -70 + ((i * 41) % 140),
        speed: 0.25 + (i % 7) * 0.08,
        drift: 1.2 + (i % 5) * 0.4,
        phase: i * 0.77,
        scale: 0.55 + (i % 4) * 0.25,
      };
      this.moteSeeds.push(seed);
      _tempObj.position.set(seed.x, seed.y, seed.z);
      _tempObj.rotation.set(0, seed.phase, 0);
      _tempObj.scale.setScalar(seed.scale);
      _tempObj.updateMatrix();
      mesh.setMatrixAt(i, _tempObj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.moteMesh = mesh;
    this.moteMat = mat;
    this.root.add(mesh);
    this._state.moteCount = count;
  }

  setQuality(tier = 'medium') {
    this._tier = tier === 'low' || tier === 'high' ? tier : 'medium';
    if (this.moteMesh) this.moteMesh.visible = this._tier !== 'low';
  }

  update({ timeSec = 0, dayFactor = 0.35, reducedMotion = false } = {}) {
    const t = Number(timeSec) || 0;
    const df = Math.max(0, Math.min(1, Number(dayFactor)));
    const nightWeight = Math.max(0, Math.min(1, (0.68 - df) / 0.48));
    const animate = this._tier !== 'low' && !reducedMotion;

    if (this.bollardRingMat) {
      this.bollardRingMat.opacity = 0.38 + nightWeight * 0.56;
    }

    for (let i = 0; i < this.busShelters.length; i++) {
      this.busShelters[i].adMat.opacity = 0.38 + nightWeight * 0.52;
    }

    const blink = Math.floor(t * 2.1) % 2 === 0;
    for (let i = 0; i < this.rooftopUnits.length; i++) {
      const ru = this.rooftopUnits[i];
      if (ru.fanPivot && animate) {
        ru.fanPivot.rotation.y = t * (2.6 + (i % 3) * 0.7) + ru.phase;
      }
      if (ru.beacon) {
        ru.beacon.visible = nightWeight > 0.15 && ((i % 2 === 0) ? blink : !blink);
      }
    }

    for (let i = 0; i < this.sailboats.length; i++) {
      const sb = this.sailboats[i];
      const wave = animate ? Math.sin(t * 1.45 + sb.phase) : 0;
      sb.group.position.y = -0.2 + wave * 0.14;
      sb.group.rotation.z = wave * 0.045;
      sb.sail.rotation.y = -Math.PI / 2 + (animate ? Math.sin(t * 0.9 + sb.phase) * 0.08 : 0);
    }

    for (let i = 0; i < this.cableSpans.length; i++) {
      const sp = this.cableSpans[i];
      const pulse = animate ? (0.65 + 0.35 * Math.sin(t * 2.0 + sp.phase)) : 0.85;
      sp.podMat.opacity = (0.35 + nightWeight * 0.55) * pulse;
    }

    if (this.moteMesh && this.moteMat) {
      const show = this._tier !== 'low';
      this.moteMesh.visible = show;
      if (show) {
        this.moteMat.opacity = 0.18 + (1 - Math.abs(df - 0.45) * 1.4) * 0.24;
        for (let i = 0; i < this.moteSeeds.length; i++) {
          const s = this.moteSeeds[i];
          const a = animate ? t * s.speed + s.phase : s.phase;
          _tempObj.position.set(
            s.x + Math.cos(a) * s.drift,
            s.y + Math.sin(a * 1.3) * 0.6,
            s.z + Math.sin(a * 0.8) * s.drift,
          );
          _tempObj.rotation.set(0, a, 0);
          _tempObj.scale.setScalar(s.scale);
          _tempObj.updateMatrix();
          this.moteMesh.setMatrixAt(i, _tempObj.matrix);
        }
        this.moteMesh.instanceMatrix.needsUpdate = true;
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
    this._geos = [];
    this._mats = [];
    this.bollardMesh = null;
    this.bollardRingMesh = null;
    this.bollardRingMat = null;
    this.busShelters = [];
    this.rooftopUnits = [];
    this.sailboats = [];
    this.cableSpans = [];
    this.moteMesh = null;
    this.moteMat = null;
    this.moteSeeds = [];
    for (const k of Object.keys(this._state)) this._state[k] = 0;
  }
}
