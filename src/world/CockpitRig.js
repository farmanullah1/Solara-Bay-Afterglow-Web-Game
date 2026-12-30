import * as THREE from 'three';

/**
 * Handcrafted 3D Art Deco cockpit rig attached to the active camera in cockpit mode:
 *   - Curved obsidian dash cowling & A-pillar silhouette
 *   - Animated 3-spoke steering wheel turning smoothly with live steerAngle
 *   - Glowing analog Speedometer & Tachometer dials with rotating amber needles
 *   - Top-center rear-view mirror strip with wanted red/blue strobe reflection
 *   - Translucent windshield rain-streak sheen reacting to live rain wetness
 */

function createDialTexture(label, maxNum) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  if (typeof ctx.fillRect === 'function') {
    ctx.fillStyle = '#0b101b';
    ctx.fillRect(0, 0, 256, 256);
  }
  if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.fillStyle = '#101727';
    if (typeof ctx.fill === 'function') ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#5eead4';
    if (typeof ctx.stroke === 'function') ctx.stroke();

    // Tick arc
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.78 + (i / 8) * Math.PI * 1.44;
      const r0 = 88;
      const r1 = 104;
      ctx.beginPath();
      if (typeof ctx.moveTo === 'function') ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
      if (typeof ctx.lineTo === 'function') ctx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
      ctx.strokeStyle = i >= 7 ? '#ef4444' : '#e2e8f0';
      ctx.lineWidth = i % 2 === 0 ? 4 : 2;
      if (typeof ctx.stroke === 'function') ctx.stroke();
    }
  }
  if (typeof ctx.fillText === 'function') {
    ctx.fillStyle = '#9aa6b8';
    ctx.textAlign = 'center';
    ctx.font = '700 20px "DM Mono", monospace';
    ctx.fillText(label, 128, 178);
    ctx.fillStyle = '#5eead4';
    ctx.font = '600 18px "DM Mono", monospace';
    ctx.fillText(String(maxNum), 184, 154);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRainWindshieldTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (typeof ctx.clearRect === 'function') ctx.clearRect(0, 0, 512, 256);
  if (typeof ctx.beginPath === 'function' && typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function') {
    ctx.strokeStyle = 'rgba(205, 240, 255, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      const x = (i * 37) % 512;
      const y = (i * 53) % 256;
      const len = 18 + (i % 4) * 10;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8, y + len);
      if (typeof ctx.stroke === 'function') ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class CockpitRig {
  constructor(camera = null) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.root.name = 'cockpit_3d_rig';
    this.root.visible = false;

    this.wheelGroup = null;
    this.speedNeedle = null;
    this.rpmNeedle = null;
    this.mirrorGlassMat = null;
    this.rainPlane = null;
    this.rainMat = null;
    this.wheelRimMat = null;
    this._geos = [];
    this._mats = [];
    this._texs = [];
    this._tier = 'medium';
    this._built = false;

    this.build();
    if (this.camera && typeof this.camera.add === 'function') {
      this.camera.add(this.root);
    }
  }

  _geo(g) { this._geos.push(g); return g; }
  _mat(m) { this._mats.push(m); return m; }
  _tex(t) { if (t) this._texs.push(t); return t; }

  build() {
    if (this._built) return this;
    this._built = true;

    const dashMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0x0c111d,
      roughness: 0.72,
      metalness: 0.28,
    }));
    const trimMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.65,
    }));
    const accentMat = this._mat(new THREE.MeshBasicMaterial({ color: 0x5eead4 }));
    const needleMat = this._mat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));

    // Curved obsidian dashboard cowling placed cleanly in lower camera frustum
    const dashBase = new THREE.Mesh(this._geo(new THREE.BoxGeometry(1.52, 0.22, 0.42)), dashMat);
    dashBase.position.set(0, -0.34, -0.68);
    dashBase.rotation.x = -0.14;
    this.root.add(dashBase);

    const brow = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.66, 0.08, 0.24)), trimMat);
    brow.position.set(-0.22, -0.22, -0.66);
    this.root.add(brow);

    const neonStrip = new THREE.Mesh(this._geo(new THREE.BoxGeometry(1.48, 0.008, 0.012)), accentMat);
    neonStrip.position.set(0, -0.232, -0.51);
    this.root.add(neonStrip);

    // Subtle A-pillars framing the windshield
    const pillarGeo = this._geo(new THREE.BoxGeometry(0.055, 0.86, 0.06));
    const leftPillar = new THREE.Mesh(pillarGeo, dashMat);
    leftPillar.position.set(-0.68, 0.08, -0.58);
    leftPillar.rotation.z = -0.24;
    const rightPillar = new THREE.Mesh(pillarGeo, dashMat);
    rightPillar.position.set(0.68, 0.08, -0.58);
    rightPillar.rotation.z = 0.24;
    this.root.add(leftPillar, rightPillar);

    // Dual analog dials (Speedometer + Tachometer)
    const dialGeo = this._geo(new THREE.CircleGeometry(0.068, 24));
    const speedTex = this._tex(createDialTexture('KM/H', 220));
    const rpmTex = this._tex(createDialTexture('RPM', 8));
    const speedDial = new THREE.Mesh(
      dialGeo,
      this._mat(new THREE.MeshBasicMaterial({ map: speedTex || undefined, color: speedTex ? 0xffffff : 0x101727 })),
    );
    speedDial.position.set(-0.30, -0.255, -0.545);
    const rpmDial = new THREE.Mesh(
      dialGeo,
      this._mat(new THREE.MeshBasicMaterial({ map: rpmTex || undefined, color: rpmTex ? 0xffffff : 0x101727 })),
    );
    rpmDial.position.set(-0.14, -0.255, -0.545);
    this.root.add(speedDial, rpmDial);

    const needleGeo = this._geo(new THREE.BoxGeometry(0.006, 0.048, 0.004));
    needleGeo.translate(0, 0.02, 0);
    this.speedNeedle = new THREE.Mesh(needleGeo, needleMat);
    this.speedNeedle.position.set(-0.30, -0.255, -0.54);
    this.rpmNeedle = new THREE.Mesh(needleGeo, needleMat);
    this.rpmNeedle.position.set(-0.14, -0.255, -0.54);
    this.root.add(this.speedNeedle, this.rpmNeedle);

    // Rotating 3-spoke steering wheel
    const wheel = new THREE.Group();
    wheel.position.set(-0.22, -0.28, -0.44);
    wheel.rotation.x = -0.34;
    this.wheelRimMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0x181f2c,
      roughness: 0.45,
      metalness: 0.4,
      emissive: 0x0b1724,
      emissiveIntensity: 0.35,
    }));
    const rim = new THREE.Mesh(this._geo(new THREE.TorusGeometry(0.135, 0.015, 10, 28)), this.wheelRimMat);
    const hub = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 14)), trimMat);
    hub.rotation.x = Math.PI / 2;
    const sp1 = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.24, 0.018, 0.014)), trimMat);
    const sp2 = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.018, 0.12, 0.014)), trimMat);
    sp2.position.y = -0.06;
    const topBand = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.022, 0.032, 0.034)), needleMat);
    topBand.position.set(0, 0.135, 0);
    wheel.add(rim, hub, sp1, sp2, topBand);
    this.wheelGroup = wheel;
    this.root.add(wheel);

    // Top-center rear-view mirror bar
    const mirrorFrame = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.26, 0.065, 0.022)), dashMat);
    mirrorFrame.position.set(0, 0.255, -0.52);
    this.mirrorGlassMat = this._mat(new THREE.MeshBasicMaterial({ color: 0x1c273b }));
    const mirrorGlass = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(0.23, 0.048)), this.mirrorGlassMat);
    mirrorGlass.position.set(0, 0.255, -0.508);
    this.root.add(mirrorFrame, mirrorGlass);

    // Windshield rain streak plane (toggled by wetness & quality tier)
    const rainTex = this._tex(createRainWindshieldTexture());
    this.rainMat = this._mat(new THREE.MeshBasicMaterial({
      map: rainTex || undefined,
      color: 0xbbeaff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.rainPlane = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(1.5, 0.85)), this.rainMat);
    this.rainPlane.position.set(0, 0.05, -0.57);
    this.rainPlane.visible = false;
    this.root.add(this.rainPlane);

    return this;
  }

  setVisible(visible) {
    this.root.visible = Boolean(visible);
  }

  setQuality(tier = 'medium') {
    this._tier = tier || 'medium';
    if (this._tier === 'low' && this.rainPlane) {
      this.rainPlane.visible = false;
    }
  }

  update({
    active = false,
    speed = 0,
    maxSpeed = 52,
    rpm = 0.2,
    steerAngle = 0,
    wetness = 0,
    wantedLevel = 0,
    vehicleKind = 'car',
    timeSec = 0,
    dayFactor = 0.5,
    reducedMotion = false,
  } = {}) {
    this.root.visible = Boolean(active);
    if (!active) return;

    const spdRatio = Math.max(0, Math.min(1, Math.abs(Number(speed) || 0) / Math.max(10, Number(maxSpeed) || 52)));
    const rpmRatio = Math.max(0, Math.min(1, Number(rpm) || 0));

    // Steering wheel rotates cleanly; slight angle clamp matches arcade handling
    if (this.wheelGroup) {
      const targetRotZ = Math.max(-1.65, Math.min(1.65, -(Number(steerAngle) || 0) * 1.45));
      this.wheelGroup.rotation.z = targetRotZ;
    }
    if (this.wheelRimMat) {
      const tint = vehicleKind === 'boat' ? 0x0e2a38 : (vehicleKind === 'aircraft' ? 0x262135 : 0x0b1724);
      this.wheelRimMat.emissive.setHex(tint);
    }

    // Analog dial needles sweep clockwise from lower-left (+2.2 rad) to lower-right (-2.2 rad)
    if (this.speedNeedle) this.speedNeedle.rotation.z = 2.2 - spdRatio * 4.4;
    if (this.rpmNeedle) this.rpmNeedle.rotation.z = 2.2 - rpmRatio * 4.4;

    // Rear-view mirror reflects horizon mood & police siren strobe flash during pursuits
    if (this.mirrorGlassMat) {
      if (wantedLevel > 0 && !reducedMotion) {
        const red = Math.sin(Number(timeSec) * 9.5) > 0;
        this.mirrorGlassMat.color.setHex(red ? 0xef4444 : 0x3b82f6);
      } else {
        const df = Math.max(0, Math.min(1, Number(dayFactor) || 0.5));
        this.mirrorGlassMat.color.setHex(df > 0.55 ? 0x334155 : 0x162033);
      }
    }

    // Rain streaks scroll downward on windshield during wet weather
    if (this.rainPlane && this.rainMat) {
      const wet = Math.max(0, Math.min(1, Number(wetness) || 0));
      const show = wet > 0.12 && this._tier !== 'low';
      this.rainPlane.visible = show;
      if (show) {
        this.rainMat.opacity = Math.min(0.45, wet * 0.42);
        if (this.rainMat.map && !reducedMotion) {
          this.rainMat.map.offset.y = -(Number(timeSec) * (0.45 + spdRatio * 0.85)) % 1;
        }
      }
    }
  }

  dispose() {
    if (this.camera && this.root && typeof this.camera.remove === 'function') {
      this.camera.remove(this.root);
    }
    for (const g of this._geos) g.dispose();
    for (const m of this._mats) m.dispose();
    for (const t of this._texs) t.dispose();
    this._geos = [];
    this._mats = [];
    this._texs = [];
    this.wheelGroup = null;
    this.speedNeedle = null;
    this.rpmNeedle = null;
    this.mirrorGlassMat = null;
    this.rainPlane = null;
    this.rainMat = null;
    this.wheelRimMat = null;
    this._built = false;
  }
}
