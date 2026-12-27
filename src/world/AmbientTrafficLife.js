import * as THREE from 'three';

/**
 * Lightweight ambient living-world traffic:
 *   - 3 cruising bay boats offshore with bobbing wakes & nav lights
 *   - 2 circling sunset seaplanes over Ocean Mirage Strip with wingtip strobes
 */

function buildAmbientBoat(colorHex) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.72, 6.4),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.25 }),
  );
  hull.position.y = 0.2;
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.55, 2.1),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.1 }),
  );
  deck.position.set(0, 0.75, -0.2);
  const navLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
  );
  navLight.position.set(0, 1.18, 0.2);
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wakeGeo = new THREE.PlaneGeometry(0.85, 5.4);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeL = new THREE.Mesh(wakeGeo, wakeMat);
  wakeL.name = 'boat_wake_l';
  wakeL.position.set(-1.3, 0.04, -5.2);
  wakeL.rotation.y = -0.24;
  const wakeR = new THREE.Mesh(wakeGeo, wakeMat);
  wakeR.name = 'boat_wake_r';
  wakeR.position.set(1.3, 0.04, -5.2);
  wakeR.rotation.y = 0.24;
  g.add(hull, deck, navLight, wakeL, wakeR);
  return g;
}

function buildAmbientPlane(colorHex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.78, 5.2),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.3 }),
  );
  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.14, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xfff1dc, roughness: 0.4, metalness: 0.2 }),
  );
  wing.position.set(0, 0.28, 0.2);
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.12, 0.72),
    new THREE.MeshStandardMaterial({ color: 0xff4fa3, roughness: 0.45 }),
  );
  tail.position.set(0, 0.2, -2.2);
  const strobe = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
  );
  strobe.name = 'wing_strobe';
  strobe.position.set(4.3, 0.32, 0.2);
  const strobeL = strobe.clone();
  strobeL.position.x = -4.3;
  strobeL.material = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  strobeL.name = 'wing_strobe_l';
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0xfff7ed,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const trailGeo = new THREE.PlaneGeometry(0.24, 9.5);
  trailGeo.rotateX(-Math.PI / 2);
  const trailR = new THREE.Mesh(trailGeo, trailMat);
  trailR.name = 'wing_trail_r';
  trailR.position.set(4.3, 0.28, -4.8);
  const trailL = new THREE.Mesh(trailGeo, trailMat);
  trailL.name = 'wing_trail_l';
  trailL.position.set(-4.3, 0.28, -4.8);
  g.add(body, wing, tail, strobe, strobeL, trailR, trailL);
  return g;
}

export class AmbientTrafficLife {
  constructor(scene = null) {
    this.scene = scene;
    this._root = null;
    this.boats = [];
    this.planes = [];
    this.searchlights = [];
    this.lighthouse = null;
    this.fireworks = [];
    this.buoys = [];
    this.lanterns = [];
    this.gulls = [];
    this._fireworkTimer = 0.8;
    this._fireworkCursor = 0;
    this._time = 0;
    this._init();
  }

  _init() {
    if (!this.scene) return;
    const root = new THREE.Group();
    root.name = 'ambient_traffic_life';

    const boatSpecs = [
      { cx: -178, cz: -18, rx: 18, rz: 48, speed: 0.18, phase: 0.0, color: 0xf8fafc },
      { cx: -204, cz: 10, rx: 22, rz: 58, speed: -0.14, phase: 2.1, color: 0x00d8f0 },
      { cx: -162, cz: 46, rx: 14, rz: 36, speed: 0.22, phase: 4.3, color: 0xff6b8b },
    ];
    for (const spec of boatSpecs) {
      const mesh = buildAmbientBoat(spec.color);
      root.add(mesh);
      this.boats.push({ ...spec, mesh });
    }

    const planeSpecs = [
      { cx: -22, cz: -12, rx: 92, rz: 74, y: 36, speed: 0.16, phase: 0.4, color: 0xffbd91 },
      { cx: 18, cz: 20, rx: 108, rz: 82, y: 44, speed: -0.13, phase: 3.1, color: 0x5eead4 },
    ];
    for (const spec of planeSpecs) {
      const mesh = buildAmbientPlane(spec.color);
      root.add(mesh);
      this.planes.push({ ...spec, mesh });
    }

    const beamSpecs = [
      { x: -62, z: -48, color: 0xff4fa3, phase: 0.0, speed: 0.55, tiltMax: 0.34, yawBase: 0.4 },
      { x: -92, z: 24, color: 0x00e5ff, phase: 2.1, speed: -0.48, tiltMax: 0.3, yawBase: 1.8 },
      { x: 18, z: -20, color: 0xfde047, phase: 4.0, speed: 0.42, tiltMax: 0.28, yawBase: -0.7 },
    ];
    for (const spec of beamSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(spec.x, 12, spec.z);
      const beamGeo = new THREE.ConeGeometry(8.5, 92, 16, 1, true);
      beamGeo.translate(0, 46, 0);
      const beamMat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(beamGeo, beamMat);
      pivot.add(cone);
      root.add(pivot);
      this.searchlights.push({ ...spec, pivot, beamMat });
    }

    // Coral Keys coastal lighthouse with rotating golden sweeping beam
    const lhGroup = new THREE.Group();
    lhGroup.name = 'coral_lighthouse';
    lhGroup.position.set(-158, 0, -56);
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 3.1, 20, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.6 }),
    );
    tower.position.y = 10;
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.55, 5.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xff4fa3, roughness: 0.55 }),
    );
    stripe.position.y = 10.5;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 3.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 }),
    );
    cap.position.y = 22.8;
    const galleryDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.1, 0.35, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.35 }),
    );
    galleryDeck.position.y = 19.65;
    const glassCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 1.85, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
    );
    glassCollar.position.y = 20.6;
    const lampPivot = new THREE.Group();
    lampPivot.position.y = 20.5;
    const lampCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 }),
    );
    const lhBeamGeo = new THREE.ConeGeometry(7.2, 68, 16, 1, true);
    lhBeamGeo.rotateX(Math.PI / 2);
    lhBeamGeo.translate(0, 0, 34);
    const lhBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lhConeA = new THREE.Mesh(lhBeamGeo, lhBeamMat);
    const lhConeB = new THREE.Mesh(lhBeamGeo, lhBeamMat);
    lhConeB.rotation.y = Math.PI;
    lampPivot.add(lampCore, lhConeA, lhConeB);
    lhGroup.add(tower, stripe, galleryDeck, glassCollar, cap, lampPivot);
    root.add(lhGroup);
    this.lighthouse = { group: lhGroup, lampPivot, beamMat: lhBeamMat };

    // Pooled midnight bay firework rings over the western horizon
    const fwColors = [0xff4fa3, 0x00f0ff, 0xfde047, 0x5eead4];
    for (let i = 0; i < 6; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: fwColors[i % fwColors.length],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.35, 18), mat);
      ring.visible = false;
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), mat);
      const holder = new THREE.Group();
      holder.add(ring, core);
      holder.visible = false;
      root.add(holder);
      this.fireworks.push({ holder, mat, life: 0, maxLife: 1.5, colorIdx: i });
    }

    // 6 glowing harbor regatta channel buoys offshore (shared geometry/base material)
    const buoyCoords = [
      { x: -146, z: 6, color: 0x00f0ff },
      { x: -158, z: 18, color: 0xff4fa3 },
      { x: -144, z: 36, color: 0x00f0ff },
      { x: -164, z: 48, color: 0xff4fa3 },
      { x: -150, z: -16, color: 0x2dd4bf },
      { x: -168, z: -32, color: 0xfde047 },
    ];
    const sharedBuoyBaseGeo = new THREE.CylinderGeometry(0.45, 0.72, 1.15, 8);
    const sharedBuoyBaseMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const sharedBuoyBeaconGeo = new THREE.SphereGeometry(0.28, 8, 8);
    for (let i = 0; i < buoyCoords.length; i += 1) {
      const spec = buoyCoords[i];
      const holder = new THREE.Group();
      holder.position.set(spec.x, -0.1, spec.z);
      const base = new THREE.Mesh(sharedBuoyBaseGeo, sharedBuoyBaseMat);
      base.position.y = 0.45;
      const capMat = new THREE.MeshBasicMaterial({ color: spec.color });
      const beacon = new THREE.Mesh(sharedBuoyBeaconGeo, capMat);
      beacon.position.y = 1.25;
      holder.add(base, beacon);
      root.add(holder);
      this.buoys.push({ holder, capMat, phase: i * 1.15, baseZ: spec.z });
    }

    // 8 warm floating sunset boardwalk lanterns along Marina Crescent pier (shared geometry)
    const sharedLanternGeo = new THREE.SphereGeometry(0.32, 8, 8);
    for (let i = 0; i < 8; i += 1) {
      const lz = -46 + i * 15;
      const holder = new THREE.Group();
      holder.position.set(-130, 3.2, lz);
      const orbMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffbd91 : 0xffe49e,
        transparent: true,
        opacity: 0.85,
      });
      const orb = new THREE.Mesh(sharedLanternGeo, orbMat);
      holder.add(orb);
      root.add(holder);
      this.lanterns.push({ holder, orbMat, phase: i * 0.85, baseY: 3.2 });
    }

    // 5 soaring coastal seagulls gliding high over Marina Crescent & Coral Keys
    const gullWingGeo = new THREE.BoxGeometry(0.9, 0.05, 0.24);
    const gullMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (let i = 0; i < 5; i += 1) {
      const holder = new THREE.Group();
      const wingL = new THREE.Mesh(gullWingGeo, gullMat);
      wingL.position.x = -0.45;
      const wingR = new THREE.Mesh(gullWingGeo, gullMat);
      wingR.position.x = 0.45;
      holder.add(wingL, wingR);
      root.add(holder);
      this.gulls.push({
        holder,
        wingL,
        wingR,
        cx: -145 - (i % 3) * 14,
        cz: -28 + i * 16,
        rx: 18 + (i % 2) * 8,
        rz: 22 + (i % 3) * 6,
        y: 16 + (i % 3) * 4,
        speed: 0.34 + i * 0.04,
        phase: i * 1.25,
      });
    }

    this.scene.add(root);
    this._root = root;
    this.update(0, { paused: false, reducedMotion: false, dayFactor: 0.25 });
  }

  triggerFirework(x = -152, y = 44, z = -10) {
    if (this.fireworks.length === 0) return false;
    const fw = this.fireworks[this._fireworkCursor];
    this._fireworkCursor = (this._fireworkCursor + 1) % this.fireworks.length;
    fw.life = 1.45;
    fw.maxLife = 1.45;
    fw.holder.position.set(x, y, z);
    fw.holder.scale.setScalar(0.6);
    fw.holder.visible = true;
    fw.mat.opacity = 0.9;
    return true;
  }

  update(dt, { paused = false, reducedMotion = false, dayFactor = 0.25 } = {}) {
    if (paused) return;
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    if (!reducedMotion) this._time += safeDt;

    for (const b of this.boats) {
      const a = this._time * b.speed + b.phase;
      const x = b.cx + Math.cos(a) * b.rx;
      const z = b.cz + Math.sin(a) * b.rz;
      const dx = -Math.sin(a) * b.rx * b.speed;
      const dz = Math.cos(a) * b.rz * b.speed;
      b.mesh.position.set(x, -0.25 + Math.sin(this._time * 2.2 + b.phase) * 0.12, z);
      b.mesh.rotation.y = Math.atan2(dx, dz);
      b.mesh.rotation.x = Math.sin(this._time * 1.9 + b.phase) * 0.03;
      const wl = b.mesh.getObjectByName('boat_wake_l');
      const wr = b.mesh.getObjectByName('boat_wake_r');
      const wakeScale = 0.88 + Math.sin(this._time * 3.4 + b.phase) * 0.16;
      if (wl) {
        wl.scale.set(1, 1, wakeScale);
        if (wl.material) wl.material.opacity = 0.3 + Math.sin(this._time * 3.4 + b.phase) * 0.12;
      }
      if (wr) wr.scale.set(1, 1, wakeScale);
    }

    const strobeOn = Math.floor(this._time * 2.8) % 2 === 0;
    for (const p of this.planes) {
      const a = this._time * p.speed + p.phase;
      const x = p.cx + Math.cos(a) * p.rx;
      const z = p.cz + Math.sin(a) * p.rz;
      const dx = -Math.sin(a) * p.rx * p.speed;
      const dz = Math.cos(a) * p.rz * p.speed;
      p.mesh.position.set(x, p.y + Math.sin(this._time * 0.8 + p.phase) * 1.2, z);
      p.mesh.rotation.y = Math.atan2(dx, dz);
      p.mesh.rotation.z = p.speed > 0 ? 0.16 : -0.16;
      const sr = p.mesh.getObjectByName('wing_strobe');
      const sl = p.mesh.getObjectByName('wing_strobe_l');
      if (sr) sr.visible = strobeOn;
      if (sl) sl.visible = strobeOn;
    }

    const nightStrength = Math.max(0, Math.min(1, (0.72 - Number(dayFactor)) / 0.52));
    for (const s of this.searchlights) {
      s.pivot.visible = nightStrength > 0.02;
      s.beamMat.opacity = nightStrength * 0.14;
      s.pivot.rotation.y = s.yawBase + Math.sin(this._time * s.speed * 0.65 + s.phase) * 0.7;
      s.pivot.rotation.z = Math.sin(this._time * s.speed + s.phase) * s.tiltMax;
    }

    if (this.lighthouse) {
      this.lighthouse.lampPivot.rotation.y = this._time * 0.85;
      this.lighthouse.beamMat.opacity = 0.06 + nightStrength * 0.22;
    }

    if (!reducedMotion && nightStrength > 0.45) {
      this._fireworkTimer -= safeDt;
      if (this._fireworkTimer <= 0) {
        this._fireworkTimer = 1.65 + ((this._fireworkCursor % 3) * 0.45);
        const fx = -148 - (this._fireworkCursor % 4) * 16;
        const fy = 36 + (this._fireworkCursor % 3) * 8;
        const fz = -28 + (this._fireworkCursor % 5) * 18;
        this.triggerFirework(fx, fy, fz);
      }
    }
    for (const fw of this.fireworks) {
      if (fw.life <= 0) continue;
      fw.life = Math.max(0, fw.life - safeDt);
      const t = 1 - fw.life / fw.maxLife;
      fw.holder.scale.setScalar(0.6 + t * 9.5);
      fw.holder.rotation.y = this._time * 0.8 + fw.colorIdx;
      fw.mat.opacity = Math.max(0, (1 - t) * 0.82);
      if (fw.life <= 0) fw.holder.visible = false;
    }

    for (const buoy of this.buoys) {
      buoy.holder.position.y = -0.1 + Math.sin(this._time * 2.1 + buoy.phase) * 0.16;
      buoy.holder.rotation.z = Math.sin(this._time * 1.7 + buoy.phase) * 0.08;
      if (buoy.capMat) {
        const pulse = 0.55 + Math.sin(this._time * 3.8 + buoy.phase) * 0.45;
        buoy.capMat.transparent = true;
        buoy.capMat.opacity = Math.max(0.35, Math.min(1, 0.45 + pulse * (0.35 + nightStrength * 0.35)));
      }
    }
    for (const ln of this.lanterns) {
      ln.holder.position.y = ln.baseY + Math.sin(this._time * 1.4 + ln.phase) * 0.12;
      ln.orbMat.opacity = 0.55 + nightStrength * 0.4;
    }
    for (const g of this.gulls) {
      const a = this._time * g.speed + g.phase;
      const x = g.cx + Math.cos(a) * g.rx;
      const z = g.cz + Math.sin(a * 1.35) * g.rz;
      const dx = -Math.sin(a) * g.rx * g.speed;
      const dz = Math.cos(a * 1.35) * g.rz * g.speed * 1.35;
      g.holder.position.set(x, g.y + Math.sin(this._time * 0.9 + g.phase) * 1.4, z);
      g.holder.rotation.y = Math.atan2(dx, dz);
      const flap = reducedMotion ? 0.12 : Math.sin(this._time * 4.8 + g.phase) * 0.42;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }
  }

  dispose() {
    if (this._root) {
      if (this.scene) this.scene.remove(this._root);
      const geos = new Set();
      const mats = new Set();
      this._root.traverse((c) => {
        if (c.geometry) geos.add(c.geometry);
        if (c.material) mats.add(c.material);
      });
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      this._root = null;
    }
    this.boats = [];
    this.planes = [];
    this.searchlights = [];
    this.lighthouse = null;
    this.fireworks = [];
    this.buoys = [];
    this.lanterns = [];
    this.gulls = [];
  }
}
