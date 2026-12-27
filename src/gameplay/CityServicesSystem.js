import * as THREE from 'three';

/**
 * Interactive open-world city services:
 *   1. Pay 'n' Spray heat-clearing & repair bays (Marina, Downtown, Little Havana)
 *   2. Speed Radar Traps with flashing camera gantries and tiered cash bonuses
 */

export const PAY_N_SPRAY_BAYS = Object.freeze([
  { id: 'spray.marina', name: "Marina Pay 'n' Spray", x: -62, z: -18, baseCost: 250, radius: 5.5, color: 0x00d8f0 },
  { id: 'spray.downtown', name: "Downtown Respray", x: 26, z: -18, baseCost: 250, radius: 5.5, color: 0xff4fa3 },
  { id: 'spray.havana', name: "Little Havana Paint Shop", x: -18, z: 62, baseCost: 250, radius: 5.5, color: 0x34d399 },
]);

export const SPEED_RADAR_TRAPS = Object.freeze([
  { id: 'trap.strip', name: 'Ocean Mirage Strip Cam', x: -86, z: 10, minKmh: 72, silverKmh: 115, goldKmh: 155, radius: 6.5 },
  { id: 'trap.causeway', name: 'Causeway Express Cam', x: -102, z: -42, minKmh: 80, silverKmh: 125, goldKmh: 165, radius: 6.5 },
  { id: 'trap.downtown', name: 'Downtown Ave Cam', x: 14, z: -56, minKmh: 75, silverKmh: 120, goldKmh: 160, radius: 6.5 },
  { id: 'trap.coastal', name: 'Coastal Highway Cam', x: 56, z: 22, minKmh: 85, silverKmh: 130, goldKmh: 170, radius: 6.5 },
  { id: 'trap.airport', name: 'Sunfield Run Cam', x: 46, z: 86, minKmh: 88, silverKmh: 135, goldKmh: 175, radius: 6.5 },
]);

export function computeSpeedTrapReward(trap, speedKmh) {
  if (!trap || !Number.isFinite(speedKmh) || speedKmh < trap.minKmh) return null;
  if (speedKmh >= trap.goldKmh) return { tier: 'gold', reward: 550 };
  if (speedKmh >= trap.silverKmh) return { tier: 'silver', reward: 320 };
  return { tier: 'bronze', reward: 160 };
}

export class CityServicesSystem {
  constructor(scene = null) {
    this.scene = scene;
    this.bays = PAY_N_SPRAY_BAYS.map((b) => ({ ...b, cooldown: 0, mesh: null, beacon: null }));
    this.traps = SPEED_RADAR_TRAPS.map((t) => ({ ...t, cooldown: 0, mesh: null, flashMesh: null, flashTimer: 0 }));
    this._root = null;
    this._time = 0;
    this._initMeshes();
  }

  _initMeshes() {
    if (!this.scene) return;
    const root = new THREE.Group();
    root.name = 'city_services_root';

    const pillarGeo = new THREE.BoxGeometry(0.45, 4.0, 0.45);
    const barGeo = new THREE.BoxGeometry(6.2, 0.5, 0.55);
    const ringGeo = new THREE.RingGeometry(2.8, 3.35, 24);
    ringGeo.rotateX(-Math.PI / 2);

    for (const bay of this.bays) {
      const g = new THREE.Group();
      g.name = bay.id;
      g.position.set(bay.x, 0, bay.z);
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: bay.color,
        emissive: bay.color,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      });
      const left = new THREE.Mesh(pillarGeo, frameMat);
      left.position.set(-2.9, 2.0, 0);
      const right = new THREE.Mesh(pillarGeo, frameMat);
      right.position.set(2.9, 2.0, 0);
      const top = new THREE.Mesh(barGeo, glowMat);
      top.position.set(0, 4.1, 0);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
        color: bay.color,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      ring.position.y = 0.08;
      g.add(left, right, top, ring);
      root.add(g);
      bay.mesh = g;
      bay.beacon = ring;
    }

    const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 5.2, 8);
    const armGeo = new THREE.BoxGeometry(2.6, 0.28, 0.28);
    const camBoxGeo = new THREE.BoxGeometry(0.58, 0.42, 0.48);
    const flashGeo = new THREE.SphereGeometry(0.32, 8, 6);

    for (const trap of this.traps) {
      const g = new THREE.Group();
      g.name = trap.id;
      g.position.set(trap.x, 0, trap.z);
      const metal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
      const pole = new THREE.Mesh(poleGeo, metal);
      pole.position.set(3.2, 2.6, 0);
      const arm = new THREE.Mesh(armGeo, metal);
      arm.position.set(2.0, 4.9, 0);
      const camBox = new THREE.Mesh(camBoxGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 }));
      camBox.position.set(0.95, 4.75, 0);
      const flashMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flash = new THREE.Mesh(flashGeo, flashMat);
      flash.position.set(0.95, 4.75, 0.32);
      g.add(pole, arm, camBox, flash);
      root.add(g);
      trap.mesh = g;
      trap.flashMesh = flash;
    }

    this.scene.add(root);
    this._root = root;
  }

  getWaypoints(wantedLevel = 0) {
    const out = [];
    if (wantedLevel > 0 && this.bays[0]) {
      out.push({
        id: this.bays[0].id,
        label: "Pay 'n' Spray",
        position: { x: this.bays[0].x, y: 1.5, z: this.bays[0].z },
        color: 0x00d8f0,
        kind: 'spray',
      });
    }
    return out;
  }

  getNearestSprayBay(pos) {
    if (!pos) return null;
    for (const bay of this.bays) {
      const dist = Math.hypot((pos.x || 0) - bay.x, (pos.z || 0) - bay.z);
      if (dist <= bay.radius) {
        return { bay, dist };
      }
    }
    return null;
  }

  update(dt, pos, { inVehicle = false, speedKmh = 0, wantedLevel = 0, paused = false, reducedMotion = false } = {}) {
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    this._time += safeDt;

    for (const bay of this.bays) {
      if (bay.cooldown > 0) bay.cooldown = Math.max(0, bay.cooldown - safeDt);
      if (bay.beacon && !reducedMotion) {
        const s = 1 + Math.sin(this._time * (wantedLevel > 0 ? 5.2 : 2.2)) * 0.08;
        bay.beacon.scale.set(s, 1, s);
      }
    }

    let triggeredTrap = null;
    for (const trap of this.traps) {
      if (trap.cooldown > 0) trap.cooldown = Math.max(0, trap.cooldown - safeDt);
      if (trap.flashTimer > 0) {
        trap.flashTimer = Math.max(0, trap.flashTimer - safeDt);
        if (trap.flashMesh?.material) {
          trap.flashMesh.material.opacity = Math.min(1, trap.flashTimer * 4.5);
        }
      } else if (trap.flashMesh?.material && trap.flashMesh.material.opacity > 0) {
        trap.flashMesh.material.opacity = 0;
      }

      if (!paused && inVehicle && pos && trap.cooldown <= 0 && !triggeredTrap) {
        const dist = Math.hypot((pos.x || 0) - trap.x, (pos.z || 0) - trap.z);
        if (dist <= trap.radius) {
          const hit = computeSpeedTrapReward(trap, speedKmh);
          if (hit) {
            trap.cooldown = 18;
            trap.flashTimer = 0.28;
            triggeredTrap = {
              id: trap.id,
              name: trap.name,
              speedKmh: Math.round(speedKmh),
              tier: hit.tier,
              reward: hit.reward,
            };
          }
        }
      }
    }

    const activeBay = (!paused && inVehicle && pos) ? this.getNearestSprayBay(pos) : null;
    return {
      triggeredTrap,
      sprayBay: activeBay && activeBay.bay.cooldown <= 0 ? activeBay.bay : null,
    };
  }

  markBayUsed(bayId) {
    const bay = this.bays.find((b) => b.id === bayId);
    if (bay) bay.cooldown = 10;
  }

  dispose() {
    if (this._root) {
      if (this.scene) this.scene.remove(this._root);
      this._root.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
      this._root = null;
    }
    this.bays = [];
    this.traps = [];
  }
}
