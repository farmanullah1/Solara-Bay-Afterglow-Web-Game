import * as THREE from 'three';

export class ParticleEffects {
  constructor(scene, maxParticles = 160) {
    this.scene = scene;
    this.max = maxParticles;
    this.particles = [];
    this.cursor = 0;

    const geo = new THREE.SphereGeometry(0.26, 6, 5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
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
  }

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
    this.mesh.setColorAt(this.cursor === 0 ? this.max - 1 : this.cursor - 1, new THREE.Color(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitTireSmoke(pos, yaw) {
    const bx = pos.x - Math.sin(yaw) * 1.4;
    const bz = pos.z - Math.cos(yaw) * 1.4;
    this.emit(
      bx + (Math.random() - 0.5) * 0.9,
      0.22,
      bz + (Math.random() - 0.5) * 0.9,
      (Math.random() - 0.5) * 1.2,
      0.7 + Math.random() * 0.6,
      (Math.random() - 0.5) * 1.2,
      { color: 0xcad2d9, scale: 0.55, grow: 2.2, life: 0.65 }
    );
  }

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

  emitSparks(pos) {
    for (let i = 0; i < 6; i++) {
      this.emit(
        pos.x,
        pos.y + 0.6,
        pos.z,
        (Math.random() - 0.5) * 7,
        2.5 + Math.random() * 4,
        (Math.random() - 0.5) * 7,
        { color: 0xffc86b, scale: 0.25, grow: 0.2, life: 0.35 }
      );
    }
  }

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

  dispose() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
  }
}
