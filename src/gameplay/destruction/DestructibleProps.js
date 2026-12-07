import * as THREE from 'three';
import { DebrisPool } from '../../engine/DebrisPool.js';

const TEMP_DIR = new THREE.Vector3();

export class DestructibleProps {
  constructor(scene, debrisPool) {
    this.scene = scene;
    this.debrisPool = debrisPool;
    this.props = [];
  }

  add(mesh, position, rotationY = 0, health = 100) {
    mesh.position.copy(position);
    mesh.rotation.y = rotationY;
    mesh.userData.isDestructible = true;
    mesh.userData.propHealth = health;
    mesh.userData.propMaxHealth = health;
    this.props.push(mesh);
    this.scene.add(mesh);
    return mesh;
  }

  hit(targetMesh, hitPoint, impulseDir, damage = 70) {
    if (!targetMesh || !targetMesh.userData.isDestructible) return false;
    if (targetMesh.userData.propHealth <= 0) return false;

    const health = targetMesh.userData.propHealth - damage;
    targetMesh.userData.propHealth = health;

    // Impulse-based reaction
    if (impulseDir && impulseDir.lengthSq() > 0) {
      TEMP_DIR.copy(impulseDir).normalize().multiplyScalar(0.9 + Math.random() * 0.5);
      targetMesh.position.add(TEMP_DIR);
      targetMesh.rotation.y += (Math.random() - 0.5) * 0.6;
      targetMesh.rotation.x += (Math.random() - 0.5) * 0.2;
      targetMesh.rotation.z += (Math.random() - 0.5) * 0.2;
    }

    if (health <= 0) {
      this.destroy(targetMesh, hitPoint);
      return true;
    }
    return false;
  }

  destroy(mesh, hitPoint) {
    mesh.userData.propHealth = 0;

    // Spawn pooled debris
    const debrisCount = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < debrisCount; i++) {
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 1.2,
        0.6 + Math.random() * 1.0,
        (Math.random() - 0.5) * 1.2
      ).normalize();
      this.debrisPool.spawn(
        hitPoint.x,
        hitPoint.y + 0.6,
        hitPoint.z,
        dir,
        3.0 + Math.random() * 3.5,
        0.6 + Math.random() * 0.7
      );
    }

    // Remove the prop mesh after a short settle delay
    setTimeout(() => {
      if (mesh.parent) {
        this.scene.remove(mesh);
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach(m => m.dispose());
          else mesh.material.dispose();
        }
      }
    }, 250);
  }

  getProps() {
    return this.props;
  }
}
