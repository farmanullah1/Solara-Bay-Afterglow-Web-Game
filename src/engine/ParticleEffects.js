import * as THREE from 'three';

/**
 * Particle effects system for tire smoke, water wake, sparks, and other transient effects.
 * Uses instanced meshes for efficient rendering of many small particles.
 */
export class ParticleEffects {
  /**
   * Create a new ParticleEffects instance.
   * @param {THREE.Scene} scene - Three.js scene to add particles to
   * @param {number} maxParticles - Maximum number of active particles (default: 160)
   */
  constructor(scene, maxParticles = 160) {
    /** @type {THREE.Scene} Scene to add particles to */
    this.scene = scene;
    /** @type {number} Maximum number of active particles */
    this.max = maxParticles;
    /** @type {Array} Particle data array */
    this.particles = [];
    /** @type {number} Circular buffer cursor for particle reuse */
    this.cursor = 0;
    this.budgetScale = 1.0;
    this.visualIntensity = 1.0;

    const geo = new THREE.SphereGeometry(0.26, 6, 5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    });
    /** @type {THREE.InstancedMesh} Instanced mesh for particle rendering */
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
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
      });
      this.mesh.setMatrixAt(i, zero);
      this.mesh.setColorAt(i, white);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.scene.add(this.mesh);
    this._tempObj = new THREE.Object3D();
    this._tempColor = new THREE.Color();
  }

  /**
   * Emit a particle at a position with velocity and styling.
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {number} z - Z position
   * @param {number} vx - X velocity
   * @param {number} vy - Y velocity
   * @param {number} vz - Z velocity
   * @param {Object} [options] - Particle options
   * @param {number} [options.color=0xdbe6ee] - Particle color
   * @param {number} [options.scale=0.6] - Initial scale
   * @param {number} [options.grow=1.6] - Growth factor
   * @param {number} [options.life=0.7] - Life time in seconds
   */
  emit(x, y, z, vx, vy, vz, { color = 0xdbe6ee, scale = 0.6, grow = 1.6, life = 0.7 } = {}) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    p.active = true;
    p.life = life;
    p.maxLife = life;
    p.pos.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.scale = scale;
    p.grow = grow;
    const writeIdx = this.cursor === 0 ? this.max - 1 : this.cursor - 1;
    this._tempColor.setHex(color);
    this.mesh.setColorAt(writeIdx, this._tempColor);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /**
   * Emit tire smoke particle at a position near a wheel.
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {number} z - Z position
   * @param {number} yaw - Vehicle yaw angle
   */
  emitTireSmoke(pos, yaw) {
    const side = Math.random() < 0.5 ? -0.72 : 0.72;
    const bx = pos.x - Math.sin(yaw) * 1.48 + Math.cos(yaw) * side;
    const bz = pos.z - Math.cos(yaw) * 1.48 - Math.sin(yaw) * side;
    this.emit(
      bx + (Math.random() - 0.5) * 0.28,
      0.10,
      bz + (Math.random() - 0.5) * 0.28,
      (Math.random() - 0.5) * 0.85,
      0.42 + Math.random() * 0.42,
      (Math.random() - 0.5) * 0.85,
      { color: 0xd0d7de, scale: 0.32, grow: 1.5, life: 0.52 }
    );
  }

  /**
   * Emit water wake particles at boat position.
   * @param {THREE.Vector3} pos - Boat position
   * @param {number} yaw - Boat yaw angle
   */
  emitWaterWake(pos, yaw) {
    const bx = pos.x - Math.sin(yaw) * 2.8;
    const bz = pos.z - Math.cos(yaw) * 2.8;
    this.emit(
      bx + (Math.random() - 0.5) * 1.1,
      -0.08,
      bz + (Math.random() - 0.5) * 1.1,
      (Math.random() - 0.5) * 1.5,
      0.35 + Math.random() * 0.4,
      (Math.random() - 0.5) * 1.5,
      { color: 0xb8f3ff, scale: 0.7, grow: 2.5, life: 0.85 }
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

  /**
   * Emit restrained impact spark particles at a position (zero gore).
   * @param {THREE.Vector3} pos - Spark position
   * @param {number} [intensityOverride] - Optional visual intensity scale
   */
  emitSparks(pos, intensityOverride = null) {
    if (!pos) return;
    const eff = (intensityOverride !== null ? intensityOverride : this.visualIntensity) * this.budgetScale;
    const count = Math.max(2, Math.min(9, Math.round(6 * eff)));
    const sparkScale = Math.max(0.14, 0.24 * Math.min(1.25, eff));
    for (let i = 0; i < count; i++) {
      this.emit(
        pos.x,
        pos.y + 0.45,
        pos.z,
        (Math.random() - 0.5) * 6.5,
        2.2 + Math.random() * 3.6,
        (Math.random() - 0.5) * 6.5,
        { color: 0xffc86b, scale: sparkScale, grow: 0.2, life: 0.32 }
      );
    }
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
      { color: critical ? 0x262930 : 0x707780, scale: critical ? 0.65 : 0.46, grow: 2.3, life: 0.78 }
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
      { color: col, scale: 0.58, grow: 1.35, life: 0.45 }
    );
  }

  /**
   * Update all active particles (positions, scale, lifecycle).
   * @param {number} dt - Delta time in seconds
   */
  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._tempObj.position.set(0, -50, 0);
        this._tempObj.scale.set(0, 0, 0);
        this._tempObj.updateMatrix();
        this.mesh.setMatrixAt(i, this._tempObj.matrix);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      const s = p.scale * (1 + t * p.grow) * (1 - t * 0.55);
      this._tempObj.position.copy(p.pos);
      this._tempObj.scale.set(s, s, s);
      this._tempObj.updateMatrix();
      this.mesh.setMatrixAt(i, this._tempObj.matrix);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Dispose of particle system resources.
   */
  dispose() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
  }
}
