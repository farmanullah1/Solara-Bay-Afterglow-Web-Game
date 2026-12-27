import * as THREE from 'three';

const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const _camQuat = new THREE.Quaternion();
const _spinQuat = new THREE.Quaternion();
const _velDir = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

function makeSoftSmokeTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 96, 96);
  const lobes = [
    [48, 48, 42, 0.55],
    [39, 43, 28, 0.35],
    [58, 44, 26, 0.32],
    [47, 57, 29, 0.32],
  ];
  for (const [cx, cy, r, alpha] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.55, `rgba(240, 244, 250, ${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSparkStreakTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(16, 48, 2, 16, 48, 44);
  g.addColorStop(0, 'rgba(255, 255, 250, 1)');
  g.addColorStop(0.35, 'rgba(255, 224, 150, 0.85)');
  g.addColorStop(0.75, 'rgba(255, 160, 72, 0.25)');
  g.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSlashArcTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(0.28, 'rgba(255, 255, 255, 0.55)');
  g.addColorStop(0.76, 'rgba(255, 255, 255, 0.96)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);

  // Soft feather across ribbon width
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, 64);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.9)');
  vGrad.addColorStop(0.85, 'rgba(255, 255, 255, 1)');
  vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 64);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SOFT_SMOKE_TEX = makeSoftSmokeTexture();
const SPARK_STREAK_TEX = makeSparkStreakTexture();
const SLASH_ARC_TEX = makeSlashArcTexture();

function makeEmberTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx || typeof ctx.createRadialGradient !== 'function') return null;
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255, 250, 220, 1)');
  g.addColorStop(0.45, 'rgba(255, 165, 65, 0.9)');
  g.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const EMBER_TEX = makeEmberTexture();

/**
 * Textured GPU-pooled particle, spark-streak, and melee slash ribbon effects system.
 */
export class ParticleEffects {
  constructor(scene, maxParticles = 160) {
    this.scene = scene;
    this.max = maxParticles;
    this.particles = [];
    this.cursor = 0;
    this.budgetScale = 1.0;
    this.visualIntensity = 1.0;

    // 1. Billboarded soft textured quads (smoke, dust, water wake, fire)
    const geo = new THREE.PlaneGeometry(0.64, 0.64);
    const mat = new THREE.MeshBasicMaterial({
      map: SOFT_SMOKE_TEX,
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < this.max; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
        grow: 1,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.8,
        baseColor: new THREE.Color(0xdbe6ee),
      });
      this.mesh.setMatrixAt(i, ZERO_MATRIX);
      this.mesh.setColorAt(i, white);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (this.scene) this.scene.add(this.mesh);

    // 2. Additive velocity-aligned spark streak pool
    this.maxSparks = 64;
    this.sparks = [];
    this.sparkCursor = 0;
    const sparkGeo = new THREE.PlaneGeometry(0.14, 0.52);
    const sparkMat = new THREE.MeshBasicMaterial({
      map: SPARK_STREAK_TEX,
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, this.maxSparks);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparks.push({
        active: false,
        life: 0,
        maxLife: 0.3,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 0.3,
        color: new THREE.Color(0xffc86b),
      });
      this.sparkMesh.setMatrixAt(i, ZERO_MATRIX);
      this.sparkMesh.setColorAt(i, white);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    if (this.scene) this.scene.add(this.sparkMesh);

    // 3. Pooled curved melee slash arc ribbons
    this.slashPool = [];
    this.slashCursor = 0;
    const slashGeo = new THREE.RingGeometry(0.68, 1.38, 18, 1, -Math.PI * 0.36, Math.PI * 0.72);
    slashGeo.rotateX(-Math.PI / 2);
    this._sharedSlashGeo = slashGeo;
    for (let i = 0; i < 6; i++) {
      const sMat = new THREE.MeshBasicMaterial({
        map: SLASH_ARC_TEX,
        color: 0xe8f4ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const slashMesh = new THREE.Mesh(slashGeo, sMat);
      slashMesh.visible = false;
      slashMesh.frustumCulled = false;
      if (this.scene) this.scene.add(slashMesh);
      this.slashPool.push({
        active: false,
        life: 0,
        maxLife: 0.18,
        baseYaw: 0,
        sweepDir: 1,
        mesh: slashMesh,
      });
    }

    // 4. Pooled ground shockwave rings for explosions
    this.shockwavePool = [];
    this.shockwaveCursor = 0;
    const ringGeo = new THREE.RingGeometry(0.62, 1.0, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this._sharedShockwaveGeo = ringGeo;
    for (let i = 0; i < 6; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xffb366,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const rMesh = new THREE.Mesh(ringGeo, rMat);
      rMesh.name = `explosion_shockwave_${i}`;
      rMesh.visible = false;
      rMesh.frustumCulled = false;
      if (this.scene) this.scene.add(rMesh);
      this.shockwavePool.push({
        active: false,
        life: 0,
        maxLife: 0.45,
        maxRadius: 8.5,
        mesh: rMesh,
      });
    }

    // 5. Pooled upward-drifting glowing ember sparks
    this.maxEmbers = 48;
    this.embers = [];
    this.emberCursor = 0;
    const emberGeo = new THREE.PlaneGeometry(0.18, 0.18);
    const emberMat = new THREE.MeshBasicMaterial({
      map: EMBER_TEX,
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.emberMesh = new THREE.InstancedMesh(emberGeo, emberMat, this.maxEmbers);
    this.emberMesh.name = 'explosion_embers';
    this.emberMesh.frustumCulled = false;
    this.emberMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxEmbers; i++) {
      this.embers.push({
        active: false,
        life: 0,
        maxLife: 1.2,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        swayPhase: 0,
        swayFreq: 3.5,
        scale: 1,
        color: new THREE.Color(0xff9b33),
      });
      this.emberMesh.setMatrixAt(i, ZERO_MATRIX);
      this.emberMesh.setColorAt(i, white);
    }
    this.emberMesh.instanceMatrix.needsUpdate = true;
    if (this.emberMesh.instanceColor) this.emberMesh.instanceColor.needsUpdate = true;
    this.emberMesh.computeBoundingSphere();
    if (this.scene) this.scene.add(this.emberMesh);

    // 6. Single transient blast flash PointLight
    this._blastLight = new THREE.PointLight(0xff9a42, 0, 28, 2);
    this._blastLight.name = 'explosion_blast_light';
    this._blastLightLife = 0;
    this._blastLightMaxLife = 0.26;
    this._blastLightPeak = 8.5;
    if (this.scene) this.scene.add(this._blastLight);

    this._tempObj = new THREE.Object3D();
    this._tempColor = new THREE.Color();
  }

  emit(x, y, z, vx, vy, vz, { color = 0xdbe6ee, scale = 0.6, grow = 1.6, life = 0.7 } = {}) {
    const idx = this.cursor;
    const p = this.particles[idx];
    this.cursor = (this.cursor + 1) % this.max;
    p.active = true;
    p.life = life;
    p.maxLife = life;
    p.pos.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.scale = scale;
    p.grow = grow;
    p.rot = Math.random() * Math.PI * 2;
    p.baseColor.setHex(color);
    this.mesh.setColorAt(idx, p.baseColor);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitTireSmoke(pos, yaw) {
    const side = Math.random() < 0.5 ? -0.72 : 0.72;
    const bx = pos.x - Math.sin(yaw) * 1.48 + Math.cos(yaw) * side;
    const bz = pos.z - Math.cos(yaw) * 1.48 - Math.sin(yaw) * side;
    this.emit(
      bx + (Math.random() - 0.5) * 0.28,
      0.16,
      bz + (Math.random() - 0.5) * 0.28,
      (Math.random() - 0.5) * 0.85,
      0.48 + Math.random() * 0.42,
      (Math.random() - 0.5) * 0.85,
      { color: 0xd0d7de, scale: 0.52, grow: 1.8, life: 0.58 },
    );
  }

  emitWheelSpray(pos, yaw, wetness = 0.8) {
    const side = Math.random() < 0.5 ? -0.76 : 0.76;
    const bx = pos.x - Math.sin(yaw) * 1.56 + Math.cos(yaw) * side;
    const bz = pos.z - Math.cos(yaw) * 1.56 - Math.sin(yaw) * side;
    const intensity = Math.max(0.35, Math.min(1.0, Number(wetness) || 0.8));
    this.emit(
      bx + (Math.random() - 0.5) * 0.24,
      0.14,
      bz + (Math.random() - 0.5) * 0.24,
      -Math.sin(yaw) * (1.2 + intensity) + (Math.random() - 0.5) * 0.65,
      0.55 + Math.random() * 0.45 * intensity,
      -Math.cos(yaw) * (1.2 + intensity) + (Math.random() - 0.5) * 0.65,
      { color: 0xd7f0ff, scale: 0.36 + intensity * 0.16, grow: 1.65, life: 0.34 },
    );
  }

  emitWaterWake(pos, yaw) {
    const bx = pos.x - Math.sin(yaw) * 2.8;
    const bz = pos.z - Math.cos(yaw) * 2.8;
    this.emit(
      bx + (Math.random() - 0.5) * 1.1,
      0.04,
      bz + (Math.random() - 0.5) * 1.1,
      (Math.random() - 0.5) * 1.5,
      0.35 + Math.random() * 0.4,
      (Math.random() - 0.5) * 1.5,
      { color: 0xb8f3ff, scale: 0.95, grow: 2.3, life: 0.85 },
    );
  }

  setBudgetScale(scale = 1.0) {
    const n = Number(scale);
    this.budgetScale = Number.isFinite(n) ? Math.max(0.25, Math.min(1.0, n)) : 1.0;
  }

  setVisualIntensity(intensity = 1.0) {
    const n = Number(intensity);
    this.visualIntensity = Number.isFinite(n) ? Math.max(0.1, Math.min(1.5, n)) : 1.0;
  }

  emitSparks(pos, intensityOverride = null) {
    if (!pos) return;
    const eff = (intensityOverride !== null ? intensityOverride : this.visualIntensity) * this.budgetScale;
    const count = Math.max(3, Math.min(11, Math.round(7 * eff)));
    const sparkScale = Math.max(0.45, 0.85 * Math.min(1.3, eff));
    for (let i = 0; i < count; i++) {
      const idx = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
      const sp = this.sparks[idx];
      sp.active = true;
      sp.maxLife = 0.24 + Math.random() * 0.16;
      sp.life = sp.maxLife;
      sp.pos.set(pos.x, (pos.y || 0) + 0.35, pos.z);
      sp.vel.set(
        (Math.random() - 0.5) * 7.8,
        2.6 + Math.random() * 4.4,
        (Math.random() - 0.5) * 7.8,
      );
      sp.scale = sparkScale;
      sp.color.setHex(i % 3 === 0 ? 0xfff0b8 : 0xffaa44);
      this.sparkMesh.setColorAt(idx, sp.color);
    }
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  emitMeleeSlash(pos, yaw = 0, { color = 0xe8f4ff, sweep = 1.65, step = 1 } = {}) {
    if (!pos || this.slashPool.length === 0) return null;
    const item = this.slashPool[this.slashCursor];
    this.slashCursor = (this.slashCursor + 1) % this.slashPool.length;
    item.active = true;
    item.maxLife = 0.18;
    item.life = 0.18;
    item.baseYaw = yaw;
    item.sweepDir = step % 2 === 0 ? -1 : 1;
    item.mesh.position.set(pos.x, (pos.y || 0) + 1.18, pos.z);
    const tiltZ = step === 3 ? 0.42 : (step % 2 === 0 ? -0.28 : 0.24);
    item.mesh.rotation.set(0.18, yaw, tiltZ);
    const s = Math.max(0.75, sweep * 0.68);
    item.mesh.scale.set(s, 1, s);
    item.mesh.material.color.setHex(color);
    item.mesh.material.opacity = 0.85;
    item.mesh.visible = true;
    return item;
  }

  emitEngineSmoke(pos, yaw = 0, critical = false) {
    const fx = pos.x + Math.sin(yaw) * 1.45;
    const fz = pos.z + Math.cos(yaw) * 1.45;
    this.emit(
      fx + (Math.random() - 0.5) * 0.45,
      (pos.y || 0) + 0.95,
      fz + (Math.random() - 0.5) * 0.45,
      (Math.random() - 0.5) * 0.8,
      1.4 + Math.random() * 0.8,
      (Math.random() - 0.5) * 0.8,
      { color: critical ? 0x262930 : 0x707780, scale: critical ? 0.9 : 0.65, grow: 2.2, life: 0.82 },
    );
  }

  emitVehicleFire(pos, yaw = 0) {
    const fx = pos.x + Math.sin(yaw) * 1.35;
    const fz = pos.z + Math.cos(yaw) * 1.35;
    const col = Math.random() < 0.65 ? 0xff5a22 : 0xffbe42;
    this.emit(
      fx + (Math.random() - 0.5) * 0.5,
      (pos.y || 0) + 0.92,
      fz + (Math.random() - 0.5) * 0.5,
      (Math.random() - 0.5) * 1.1,
      2.1 + Math.random() * 1.1,
      (Math.random() - 0.5) * 1.1,
      { color: col, scale: 0.78, grow: 1.4, life: 0.46 },
    );
  }

  emitExplosion(pos, { radius = 8.5, color = 0xff7b29, intensity = null } = {}) {
    if (!pos) return;
    const eff = (intensity !== null ? intensity : this.visualIntensity) * this.budgetScale;
    const safeRadius = Math.max(2.5, Number(radius) || 8.5);
    const py = pos.y || 0;

    // 1. Expanding ground shockwave ring
    if (this.shockwavePool.length > 0) {
      const ring = this.shockwavePool[this.shockwaveCursor];
      this.shockwaveCursor = (this.shockwaveCursor + 1) % this.shockwavePool.length;
      ring.active = true;
      ring.maxLife = 0.45;
      ring.life = 0.45;
      ring.maxRadius = safeRadius * 0.92;
      ring.mesh.position.set(pos.x, py + 0.16, pos.z);
      ring.mesh.scale.set(0.45, 1, 0.45);
      ring.mesh.material.color.setHex(color);
      ring.mesh.material.opacity = Math.min(0.95, 0.85 * Math.max(0.5, eff));
      ring.mesh.visible = true;
    }

    // 2. Layered rising fireball + white-hot core + dark billowing smoke
    const puffCount = Math.max(4, Math.min(10, Math.round(7 * eff)));
    for (let i = 0; i < puffCount; i++) {
      const isCore = i === 0;
      const isSmoke = i >= puffCount - 2;
      const puffColor = isCore ? 0xfff0c2 : (isSmoke ? 0x2c282b : (i % 2 === 0 ? color : 0xffbe42));
      this.emit(
        pos.x + (Math.random() - 0.5) * (isCore ? 0.6 : 2.3),
        py + (isSmoke ? 1.4 : 0.45) + Math.random() * 1.1,
        pos.z + (Math.random() - 0.5) * (isCore ? 0.6 : 2.3),
        (Math.random() - 0.5) * (isSmoke ? 2.4 : 4.5),
        (isSmoke ? 2.4 : 3.2) + Math.random() * 2.8,
        (Math.random() - 0.5) * (isSmoke ? 2.4 : 4.5),
        {
          color: puffColor,
          scale: isCore ? 1.9 : (isSmoke ? 1.85 : 1.45),
          grow: isSmoke ? 3.0 : 2.35,
          life: isCore ? 0.34 : (isSmoke ? 1.05 : 0.68),
        },
      );
    }

    // 3. Radial spark burst
    this.emitSparks(pos, Math.min(1.6, eff * 1.45));

    // 4. Upward-drifting glowing embers
    const emberCount = Math.max(6, Math.min(22, Math.round(16 * eff)));
    for (let i = 0; i < emberCount; i++) {
      const idx = this.emberCursor;
      this.emberCursor = (this.emberCursor + 1) % this.maxEmbers;
      const em = this.embers[idx];
      em.active = true;
      em.maxLife = 0.9 + Math.random() * 0.7;
      em.life = em.maxLife;
      em.pos.set(
        pos.x + (Math.random() - 0.5) * 1.8,
        py + 0.4 + Math.random() * 1.2,
        pos.z + (Math.random() - 0.5) * 1.8,
      );
      em.vel.set(
        (Math.random() - 0.5) * 4.2,
        2.6 + Math.random() * 4.0,
        (Math.random() - 0.5) * 4.2,
      );
      em.swayPhase = Math.random() * Math.PI * 2;
      em.swayFreq = 2.8 + Math.random() * 2.8;
      em.scale = 0.65 + Math.random() * 0.95;
      em.color.setHex(i % 3 === 0 ? 0xffe48f : (i % 3 === 1 ? 0xff8c2b : 0xff5a22));
      this.emberMesh.setColorAt(idx, em.color);
    }
    if (this.emberMesh.instanceColor) this.emberMesh.instanceColor.needsUpdate = true;

    // 5. Dynamic transient blast flash PointLight
    if (this._blastLight) {
      this._blastLight.color.setHex(color);
      this._blastLight.position.set(pos.x, py + 1.8, pos.z);
      this._blastLightPeak = Math.min(12, 8.5 * Math.max(0.45, eff));
      this._blastLight.intensity = this._blastLightPeak;
      this._blastLight.distance = Math.max(20, safeRadius * 3.2);
      this._blastLightLife = this._blastLightMaxLife;
    }
  }

  update(dt, camera = null) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    if (camera && camera.quaternion) {
      _camQuat.copy(camera.quaternion);
    } else {
      _camQuat.identity();
    }

    // 1. Billboarded soft quads
    let dirty = false;
    let colorDirty = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= safeDt;
      if (p.life <= 0) {
        p.active = false;
        this.mesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }
      p.pos.addScaledVector(p.vel, safeDt);
      p.rot += p.spin * safeDt;
      const t = 1 - p.life / p.maxLife;
      const s = p.scale * (1 + t * p.grow) * (1 - t * 0.35);
      _spinQuat.setFromAxisAngle(_zAxis, p.rot);
      this._tempObj.position.copy(p.pos);
      this._tempObj.quaternion.copy(_camQuat).multiply(_spinQuat);
      this._tempObj.scale.set(s, s, 1);
      this._tempObj.updateMatrix();
      this.mesh.setMatrixAt(i, this._tempObj.matrix);
      if (this.mesh.instanceColor) {
        const fade = Math.max(0.08, 1 - t * 0.85);
        this._tempColor.copy(p.baseColor).multiplyScalar(fade);
        this.mesh.setColorAt(i, this._tempColor);
        colorDirty = true;
      }
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
    if (colorDirty && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    // 2. Additive velocity-aligned spark streaks
    let sparkDirty = false;
    let sparkColorDirty = false;
    for (let i = 0; i < this.maxSparks; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      sparkDirty = true;
      sp.life -= safeDt;
      if (sp.life <= 0) {
        sp.active = false;
        this.sparkMesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }
      sp.vel.y -= 11.5 * safeDt;
      sp.pos.addScaledVector(sp.vel, safeDt);
      const t = 1 - sp.life / sp.maxLife;
      const lenScale = sp.scale * Math.max(0.25, 1 - t * 0.7);
      _velDir.copy(sp.vel);
      if (_velDir.lengthSq() > 0.001) {
        _velDir.normalize();
        this._tempObj.quaternion.setFromUnitVectors(UP, _velDir);
      } else {
        this._tempObj.quaternion.copy(_camQuat);
      }
      this._tempObj.position.copy(sp.pos);
      this._tempObj.scale.set(lenScale * 0.75, lenScale * 1.45, 1);
      this._tempObj.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this._tempObj.matrix);
      if (this.sparkMesh.instanceColor) {
        this._tempColor.copy(sp.color).multiplyScalar(Math.max(0, 1 - t * 1.1));
        this.sparkMesh.setColorAt(i, this._tempColor);
        sparkColorDirty = true;
      }
    }
    if (sparkDirty) this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (sparkColorDirty && this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;

    // 3. Melee slash ribbons
    for (let i = 0; i < this.slashPool.length; i++) {
      const item = this.slashPool[i];
      if (!item.active) continue;
      item.life -= safeDt;
      if (item.life <= 0) {
        item.active = false;
        item.mesh.visible = false;
        item.mesh.material.opacity = 0;
        continue;
      }
      const progress = 1 - item.life / item.maxLife;
      item.mesh.rotation.y = item.baseYaw + item.sweepDir * (progress - 0.45) * 1.15;
      item.mesh.material.opacity = Math.max(0, (1 - progress) * 0.9);
    }

    // 4. Ground shockwave rings
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const r = this.shockwavePool[i];
      if (!r.active) continue;
      r.life -= safeDt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        r.mesh.material.opacity = 0;
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - p, 2.2);
      const rad = 0.45 + r.maxRadius * eased;
      r.mesh.scale.set(rad, 1, rad);
      r.mesh.material.opacity = Math.max(0, (1 - p) * (1 - p) * 0.9);
    }

    // 5. Rising glowing embers
    let emberDirty = false;
    let emberColorDirty = false;
    for (let i = 0; i < this.maxEmbers; i++) {
      const em = this.embers[i];
      if (!em.active) continue;
      emberDirty = true;
      em.life -= safeDt;
      if (em.life <= 0) {
        em.active = false;
        this.emberMesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }
      const t = 1 - em.life / em.maxLife;
      em.vel.y -= 1.6 * safeDt;
      em.pos.x += (em.vel.x + Math.sin(t * em.swayFreq * Math.PI + em.swayPhase) * 1.1) * safeDt;
      em.pos.y += em.vel.y * safeDt;
      em.pos.z += (em.vel.z + Math.cos(t * em.swayFreq * Math.PI + em.swayPhase) * 1.1) * safeDt;
      const s = em.scale * Math.max(0.18, 1 - t * 0.8);
      this._tempObj.position.copy(em.pos);
      this._tempObj.quaternion.copy(_camQuat);
      this._tempObj.scale.set(s, s, 1);
      this._tempObj.updateMatrix();
      this.emberMesh.setMatrixAt(i, this._tempObj.matrix);
      if (this.emberMesh.instanceColor) {
        this._tempColor.copy(em.color).multiplyScalar(Math.max(0, 1 - t * 1.05));
        this.emberMesh.setColorAt(i, this._tempColor);
        emberColorDirty = true;
      }
    }
    if (emberDirty) this.emberMesh.instanceMatrix.needsUpdate = true;
    if (emberColorDirty && this.emberMesh.instanceColor) this.emberMesh.instanceColor.needsUpdate = true;

    // 6. Transient blast flash light decay
    if (this._blastLight && this._blastLightLife > 0) {
      this._blastLightLife -= safeDt;
      if (this._blastLightLife <= 0) {
        this._blastLightLife = 0;
        this._blastLight.intensity = 0;
      } else {
        const k = this._blastLightLife / this._blastLightMaxLife;
        this._blastLight.intensity = this._blastLightPeak * k * k;
      }
    }
  }

  dispose() {
    if (this.mesh) {
      if (this.scene) this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    if (this.sparkMesh) {
      if (this.scene) this.scene.remove(this.sparkMesh);
      this.sparkMesh.geometry.dispose();
      this.sparkMesh.material.dispose();
      this.sparkMesh = null;
    }
    if (this.emberMesh) {
      if (this.scene) this.scene.remove(this.emberMesh);
      this.emberMesh.geometry.dispose();
      this.emberMesh.material.dispose();
      this.emberMesh = null;
    }
    for (let i = 0; i < this.slashPool.length; i++) {
      const s = this.slashPool[i];
      if (s.mesh) {
        if (this.scene) this.scene.remove(s.mesh);
        s.mesh.material.dispose();
      }
    }
    if (this._sharedSlashGeo) {
      this._sharedSlashGeo.dispose();
      this._sharedSlashGeo = null;
    }
    this.slashPool = [];
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const r = this.shockwavePool[i];
      if (r.mesh) {
        if (this.scene) this.scene.remove(r.mesh);
        r.mesh.material.dispose();
      }
    }
    if (this._sharedShockwaveGeo) {
      this._sharedShockwaveGeo.dispose();
      this._sharedShockwaveGeo = null;
    }
    this.shockwavePool = [];
    if (this._blastLight) {
      if (this.scene) this.scene.remove(this._blastLight);
      this._blastLight.intensity = 0;
      this._blastLight = null;
    }
  }
}
