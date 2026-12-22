import * as THREE from 'three';
import { getSafehouses } from '../../data/economy/shop-catalog.js';

export class SafehouseSystem {
  constructor(worldBuilder, economy) {
    this.worldBuilder = worldBuilder;
    this.economy = economy;
    this.safehouses = [];
    this.markerMeshes = [];
    this.activeSafehouseId = null;
  }

  init(scene) {
    const safes = getSafehouses();
    for (const [id, def] of Object.entries(safes)) {
      const owned = this.economy.ownsSafehouse(id);
      const marker = this.createMarker(def.position, owned ? 0x4ade80 : 0xffb78e);
      marker.userData = { id, def };
      scene.add(marker);
      this.markerMeshes.push(marker);
      this.safehouses.push({ id, def, position: new THREE.Vector3(...def.position), owned, marker });
    }
  }

  createMarker(position, color = 0xffb78e) {
    const group = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    group.add(ring);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    core.position.y = 0.9;
    group.add(core);
    group.position.set(position[0], Number(position[1]) || 0, position[2]);
    return group;
  }

  update(timeSec = 0) {
    const t = Number(timeSec) || 0;
    for (let i = 0; i < this.safehouses.length; i++) {
      const marker = this.safehouses[i]?.marker;
      if (!marker || !marker.visible || !marker.children) continue;
      const ring = marker.children[0];
      const core = marker.children[1];
      const phase = t * 1.9 + i * 1.3;
      if (ring) {
        const s = 1 + Math.sin(phase) * 0.06;
        ring.scale.set(s, s, 1);
        if (ring.material) {
          ring.material.opacity = 0.55 + 0.25 * (0.5 + 0.5 * Math.sin(phase));
        }
      }
      if (core) {
        core.position.y = 0.9 + Math.sin(t * 2.4 + i * 1.1) * 0.18;
      }
    }
  }

  updateMarkers() {
    for (const sh of this.safehouses) {
      const owned = this.economy.ownsSafehouse(sh.id);
      sh.owned = owned;
      sh.marker.children[0].material.color.setHex(owned ? 0x4ade80 : 0xffb78e);
      sh.marker.children[1].material.color.setHex(owned ? 0x4ade80 : 0xffb78e);
    }
  }

  getNearestSafehouse(pos, maxDist = 7.5) {
    let nearest = null;
    let nearestDist = maxDist;
    for (const sh of this.safehouses) {
      const d = sh.position.distanceTo(pos);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = sh;
      }
    }
    return nearest;
  }

  getSavehouse(id) {
    return this.safehouses.find(s => s.id === id);
  }

  getOwnedSafehouses() {
    return this.safehouses.filter(s => s.owned);
  }

  canSaveAnywhere() {
    return this.economy.hasPerk('save.anywhere');
  }
}
