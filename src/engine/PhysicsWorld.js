import * as THREE from 'three';

/**
 * Physics simulation world for building collisions, debris, and traffic/pedestrian physics.
 * Uses simple circle/box collision without an external physics engine.
 */
export class PhysicsWorld {
  /**
   * Create a new PhysicsWorld instance.
   * @param {WorldBuilder} worldBuilder - World builder for collision geometry
   * @param {THREE.Scene} scene - Three.js scene for debris rendering
   */
  constructor(worldBuilder, scene) {
    /** @type {WorldBuilder} Reference to world builder for building collision */
    this.worldBuilder = worldBuilder;
    /** @type {THREE.Scene} Three.js scene for debris rendering */
    this.scene = scene;
    /** @type {number} Gravity constant */
    this.gravity = 22;
    /** @type {Array} Active debris props */
    this.props = [];
    /** @type {THREE.InstancedMesh|null} Instanced mesh for prop rendering */
    this.propMesh = null;
    /** @type {THREE.Object3D} Temporary object for matrix calculations */
    this._tempObj = new THREE.Object3D();
  }

  /**
   * Initialize street props (knockable traffic cones) near intersections.
   */
  initStreetProps() {
    if (!this.scene) return;
    const coords = [];
    // Place knockable traffic cones near key intersections and garage
    for (let gx = -2; gx <= 2; gx += 2) {
      for (let gz = -2; gz <= 2; gz += 2) {
        coords.push({ x: gx * 30 + 7.2, z: gz * 30 + 7.2 });
      }
    }
    coords.push({ x: -39, z: 4 }, { x: -39, z: -2 }, { x: -50, z: 6 });

    const geo = new THREE.ConeGeometry(0.32, 0.78, 8);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: 0x331100,
      roughness: 0.45,
      metalness: 0.1,
    });
    this.propMesh = new THREE.InstancedMesh(geo, mat, coords.length);
    this.propMesh.castShadow = true;
    this.propMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < coords.length; i++) {
      const c = coords[i];
      this.props.push({
        pos: new THREE.Vector3(c.x, 0.39, c.z),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(0, 0, 0),
        angVel: new THREE.Vector3(),
        mass: 0.18,
        radius: 0.4,
        awake: false,
      });
      this._tempObj.position.set(c.x, 0.39, c.z);
      this._tempObj.rotation.set(0, 0, 0);
      this._tempObj.scale.set(1, 1, 1);
      this._tempObj.updateMatrix();
      this.propMesh.setMatrixAt(i, this._tempObj.matrix);
    }
    this.propMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.propMesh);
  }

  /**
   * Resolve 2D AABB building & world-border collisions with normal push-out and velocity slide/bounce.
   * Returns impact speed along collision normal (0 if no collision).
   */
  resolveBuildingCollision(pos, velVec, radius = 1.35, restitution = 0.25, opts = null) {
    let maxImpact = 0;

    const minX = (opts && opts.minX !== undefined ? opts.minX : (opts && opts.allowWater ? -240 : -120)) + radius;
    const maxX = (opts && opts.maxX !== undefined ? opts.maxX : 120) - radius;
    const minZ = (opts && opts.minZ !== undefined ? opts.minZ : -120) + radius;
    const maxZ = (opts && opts.maxZ !== undefined ? opts.maxZ : 120) - radius;

    if (pos.x < minX) {
      if (velVec.x < 0) { maxImpact = Math.max(maxImpact, -velVec.x); velVec.x = -velVec.x * restitution; }
      pos.x = minX;
    } else if (pos.x > maxX) {
      if (velVec.x > 0) { maxImpact = Math.max(maxImpact, velVec.x); velVec.x = -velVec.x * restitution; }
      pos.x = maxX;
    }
    if (pos.z < minZ) {
      if (velVec.z < 0) { maxImpact = Math.max(maxImpact, -velVec.z); velVec.z = -velVec.z * restitution; }
      pos.z = minZ;
    } else if (pos.z > maxZ) {
      if (velVec.z > 0) { maxImpact = Math.max(maxImpact, velVec.z); velVec.z = -velVec.z * restitution; }
      pos.z = maxZ;
    }

    const buildings = (opts && opts.customBoxes) ? opts.customBoxes : (this.worldBuilder ? this.worldBuilder.getBuildingCollision() : []);
    const isFoot = radius < 0.8;
    const footY = pos.y || 0;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.vehicleOnly && isFoot) continue;
      if (b.isOpen) continue;
      if (isFoot && (b.climbable || b.steppable) && footY >= (b.topY ?? b.h) - 0.08) continue;
      const ex = b.hx + radius;
      const ez = b.hz + radius;
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      if (Math.abs(dx) < ex && Math.abs(dz) < ez) {
        const penX = ex - Math.abs(dx);
        const penZ = ez - Math.abs(dz);
        if (penX < penZ) {
          const nx = dx >= 0 ? 1 : -1;
          pos.x += nx * penX;
          const vn = velVec.x * nx;
          if (vn < 0) {
            maxImpact = Math.max(maxImpact, -vn);
            velVec.x -= (1 + restitution) * vn * nx;
            velVec.z *= 0.92; // wall friction
          }
        } else {
          const nz = dz >= 0 ? 1 : -1;
          pos.z += nz * penZ;
          const vn = velVec.z * nz;
          if (vn < 0) {
            maxImpact = Math.max(maxImpact, -vn);
            velVec.z -= (1 + restitution) * vn * nz;
            velVec.x *= 0.92; // wall friction
          }
        }
      }
    }
    return maxImpact;
  }

  /**
   * Resolve 2D circle-circle momentum impulse between two bodies.
   * Returns relative impact speed (> 0 if collided and approaching).
   * @param {THREE.Vector3} posA - Position of body A
   * @param {THREE.Vector3} velA - Velocity of body A
   * @param {number} massA - Mass of body A
   * @param {number} radA - Radius of body A
   * @param {THREE.Vector3} posB - Position of body B
   * @param {THREE.Vector3} velB - Velocity of body B
   * @param {number} massB - Mass of body B
   * @param {number} radB - Radius of body B
   * @param {number} restitution - Restitution coefficient (0-1)
   * @returns {number} Relative impact speed (> 0 if collided and approaching)
   */
  resolveCircleImpulse(posA, velA, massA, radA, posB, velB, massB, radB, restitution = 0.45) {
    const dx = posB.x - posA.x;
    const dz = posB.z - posA.z;
    const minDist = radA + radB;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist || distSq < 0.00001) return 0;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = minDist - dist;

    const invMassA = massA > 0 ? 1 / massA : 0;
    const invMassB = massB > 0 ? 1 / massB : 0;
    const totalInvMass = invMassA + invMassB;
    if (totalInvMass <= 0) return 0;

    // Positional correction
    posA.x -= nx * overlap * (invMassA / totalInvMass);
    posA.z -= nz * overlap * (invMassA / totalInvMass);
    posB.x += nx * overlap * (invMassB / totalInvMass);
    posB.z += nz * overlap * (invMassB / totalInvMass);

    // Velocity impulse along normal
    const rvx = velB.x - velA.x;
    const rvz = velB.z - velA.z;
    const velAlongNormal = rvx * nx + rvz * nz;
    if (velAlongNormal > 0) return 0;

    const j = -(1 + restitution) * velAlongNormal / totalInvMass;
    velA.x -= j * invMassA * nx;
    velA.z -= j * invMassA * nz;
    velB.x += j * invMassB * nx;
    velB.z += j * invMassB * nz;

    return -velAlongNormal;
  }

  /**
   * Collide props with a point position (e.g., player hitting trash cans).
   * @param {THREE.Vector3} pos - Position to collide against
   * @param {THREE.Vector3} velVec - Velocity vector of the colliding object
   * @param {number} radius - Collision radius
   */
  collideWithProps(pos, velVec, radius = 1.35) {
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      const dx = p.pos.x - pos.x;
      const dz = p.pos.z - pos.z;
      const minD = radius + p.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        const speed = Math.hypot(velVec.x, velVec.z);
        p.pos.x = pos.x + nx * minD;
        p.pos.z = pos.z + nz * minD;
        p.vel.x = velVec.x * 1.15 + nx * (2.5 + speed * 0.45);
        p.vel.y = 2.8 + Math.min(7, speed * 0.28);
        p.vel.z = velVec.z * 1.15 + nz * (2.5 + speed * 0.45);
        p.angVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14);
        p.awake = true;
      }
    }
  }

  /**
   * Update all active props (physics + rendering).
   * @param {number} dt - Delta time in seconds
   */
  updateProps(dt) {
    if (!this.propMesh) return;
    let dirty = false;
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (!p.awake) continue;
      dirty = true;

      p.vel.y -= this.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.angVel.x * dt;
      p.rot.y += p.angVel.y * dt;
      p.rot.z += p.angVel.z * dt;

      if (p.pos.y <= 0.39) {
        p.pos.y = 0.39;
        if (Math.abs(p.vel.y) > 1.2) {
          p.vel.y = -p.vel.y * 0.42;
        } else {
          p.vel.y = 0;
        }
        p.vel.x *= Math.max(0, 1 - dt * 5.5);
        p.vel.z *= Math.max(0, 1 - dt * 5.5);
        p.angVel.multiplyScalar(Math.max(0, 1 - dt * 6));
        if (p.vel.lengthSq() < 0.04 && Math.abs(p.vel.y) < 0.1) {
          p.vel.set(0, 0, 0);
          p.angVel.set(0, 0, 0);
          p.awake = false;
        }
      }

      this._tempObj.position.copy(p.pos);
      this._tempObj.rotation.copy(p.rot);
      this._tempObj.scale.set(1, 1, 1);
      this._tempObj.updateMatrix();
      this.propMesh.setMatrixAt(i, this._tempObj.matrix);
    }
    if (dirty) {
      this.propMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Dispose of physics world resources (props, meshes).
   */
  dispose() {
    if (this.propMesh) {
      if (this.scene) this.scene.remove(this.propMesh);
      this.propMesh.geometry.dispose();
      this.propMesh.material.dispose();
      this.propMesh = null;
    }
    this.props = [];
  }
}
