import * as THREE from 'three';

export const NITRO_BOOST_PADS = [
  { id: 'pad.strip', label: 'Ocean Mirage Strip', x: -86, y: 0.08, z: 26, radius: 4.5, boostVel: 14, boostRefill: 45, cooldown: 5, yaw: 0 },
  { id: 'pad.causeway', label: 'Coral Causeway', x: -102, y: 0.08, z: -16, radius: 4.5, boostVel: 14, boostRefill: 45, cooldown: 5, yaw: Math.PI / 2 },
  { id: 'pad.downtown', label: 'Downtown Straight', x: 14, y: 0.08, z: -28, radius: 4.5, boostVel: 14, boostRefill: 45, cooldown: 5, yaw: 0 },
  { id: 'pad.airport', label: 'Sunfield Runway', x: 36, y: 0.08, z: 86, radius: 4.5, boostVel: 16, boostRefill: 50, cooldown: 5, yaw: Math.PI / 2 },
];

export const JUICE_KIOSKS = [
  { id: 'kiosk.ocean-beach', label: 'Ocean Beach Juice Bar', x: -64, y: 0, z: 18, cost: 40, radius: 4.5, cooldown: 15 },
  { id: 'kiosk.downtown', label: 'Vice Espresso Stand', x: 28, y: 0, z: -4, cost: 40, radius: 4.5, cooldown: 15 },
  { id: 'kiosk.marina', label: 'Boardwalk Mango Kiosk', x: -22, y: 0, z: 54, cost: 40, radius: 4.5, cooldown: 15 },
];

export const CAR_WASH_BAYS = [
  { id: 'wash.sunset', label: 'Sunset Foam Car Wash', x: -46, y: 0, z: -26, cost: 50, radius: 5.5, cooldown: 20, boostRefill: 25 },
];

/**
 * Ambient world interactables:
 * - 4 glowing chevron Nitro Boost Pads on straightaways
 * - 3 Beach Juice / Coffee Kiosks for quick HP & Armor refills
 */
export class WorldInteractables {
  /**
   * @param {THREE.Scene|null} scene
   */
  constructor(scene = null) {
    this.scene = scene;
    this.group = scene ? new THREE.Group() : null;
    if (this.group) {
      this.group.name = 'world_interactables_group';
      scene.add(this.group);
    }
    this.padCooldowns = new Map();
    this.kioskCooldowns = new Map();
    this.washCooldowns = new Map();
    this.padVisuals = [];
    this.kioskVisuals = [];
    this.washVisuals = [];
    this.animTime = 0;
    this._buildMeshes();
  }

  _buildMeshes() {
    if (!this.group) return;

    for (const pad of NITRO_BOOST_PADS) {
      const holder = new THREE.Group();
      holder.position.set(pad.x, pad.y, pad.z);
      holder.rotation.y = pad.yaw || 0;

      const baseMat = new THREE.MeshBasicMaterial({
        color: 0x00d8f0,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      });
      const base = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6.2), baseMat);
      base.rotation.x = -Math.PI / 2;
      holder.add(base);

      const chevronMats = [];
      for (let i = -1; i <= 1; i += 1) {
        const chevronMat = new THREE.MeshBasicMaterial({
          color: 0xff4fa3,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        });
        const chev = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.45, 3), chevronMat);
        chev.rotation.x = -Math.PI / 2;
        chev.rotation.z = Math.PI / 6;
        chev.position.set(0, 0.04, i * 1.65);
        holder.add(chev);
        chevronMats.push(chevronMat);
      }

      this.group.add(holder);
      this.padVisuals.push({ pad, holder, baseMat, chevronMat: chevronMats[1], chevronMats });
    }

    for (const kiosk of JUICE_KIOSKS) {
      const holder = new THREE.Group();
      holder.position.set(kiosk.x, kiosk.y, kiosk.z);

      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.15, 1.5),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72, metalness: 0.08 })
      );
      counter.position.y = 0.58;
      holder.add(counter);

      const awning = new THREE.Mesh(
        new THREE.ConeGeometry(2.15, 0.9, 6),
        new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.55, metalness: 0.1 })
      );
      awning.position.y = 2.65;
      holder.add(awning);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.5 })
      );
      pole.position.y = 1.25;
      holder.add(pole);

      const crossMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.12), crossMat);
      crossH.position.set(0, 2.0, 0.78);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.75, 0.12), crossMat);
      crossV.position.set(0, 2.0, 0.78);
      holder.add(crossH, crossV);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.55, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      holder.add(ring);

      this.group.add(holder);
      this.kioskVisuals.push({ kiosk, ringMat, crossMat });
    }

    for (const wash of CAR_WASH_BAYS) {
      const holder = new THREE.Group();
      holder.position.set(wash.x, wash.y, wash.z);

      const archMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.4 });
      const mistMat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      for (const dz of [-3.4, 3.4]) {
        const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.4, 0.75), archMat);
        pillarL.position.set(-3.4, 2.2, dz);
        const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.4, 0.75), archMat);
        pillarR.position.set(3.4, 2.2, dz);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.85, 1.05), archMat);
        beam.position.set(0, 4.35, dz);
        holder.add(pillarL, pillarR, beam);
      }
      const curtain = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 3.8), mistMat);
      curtain.position.set(0, 2.0, 0);
      const neonSign = new THREE.Mesh(
        new THREE.BoxGeometry(5.4, 0.42, 0.2),
        new THREE.MeshBasicMaterial({ color: 0xff4fa3 }),
      );
      neonSign.position.set(0, 4.95, 3.85);
      const floorMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      });
      const floorPad = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 8.2), floorMat);
      floorPad.rotation.x = -Math.PI / 2;
      floorPad.position.y = 0.05;
      const rollerGeo = new THREE.CylinderGeometry(0.46, 0.46, 3.0, 10);
      const rollerMat = new THREE.MeshStandardMaterial({ color: 0xff5fd2, roughness: 0.65, metalness: 0.05 });
      const topRollerGeo = new THREE.CylinderGeometry(0.42, 0.42, 5.2, 10);
      topRollerGeo.rotateZ(Math.PI / 2);
      const topRollerMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.65, metalness: 0.05 });
      const rollerL = new THREE.Mesh(rollerGeo, rollerMat);
      rollerL.position.set(-2.35, 1.75, 0);
      const rollerR = new THREE.Mesh(rollerGeo, rollerMat);
      rollerR.position.set(2.35, 1.75, 0);
      const rollerTop = new THREE.Mesh(topRollerGeo, topRollerMat);
      rollerTop.position.set(0, 3.55, 0);
      holder.add(curtain, neonSign, floorPad, rollerL, rollerR, rollerTop);
      this.group.add(holder);
      this.washVisuals.push({ wash, mistMat, floorMat, rollers: [rollerL, rollerR, rollerTop] });
    }
  }

  /**
   * Return nearby available juice kiosk if within radius and off cooldown.
   * @param {{x:number,z:number}|null} pos
   * @returns {object|null}
   */
  findNearbyKiosk(pos) {
    if (!pos) return null;
    for (const kiosk of JUICE_KIOSKS) {
      if ((this.kioskCooldowns.get(kiosk.id) || 0) > 0) continue;
      if (Math.hypot(pos.x - kiosk.x, pos.z - kiosk.z) <= kiosk.radius) {
        return kiosk;
      }
    }
    return null;
  }

  /**
   * Mark a kiosk on cooldown after player purchases a refill.
   * @param {string} id
   */
  markKioskUsed(id) {
    const kiosk = JUICE_KIOSKS.find((k) => k.id === id);
    if (!kiosk) return;
    this.kioskCooldowns.set(kiosk.id, kiosk.cooldown);
  }

  /**
   * Tick cooldowns, animate glow pulses, and detect boost pad hits / nearby kiosks.
   * @param {number} dt
   * @param {{x:number,z:number}|null} pos
   * @param {{inVehicle?:boolean,paused?:boolean,reducedMotion?:boolean}} [opts]
   * @returns {{boostPadHit:object|null,kiosk:object|null}}
   */
  update(dt, pos, opts = {}) {
    if (opts.paused) return { boostPadHit: null, kiosk: null, carWashHit: null };
    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    this.animTime += step;

    for (const [id, cd] of this.padCooldowns.entries()) {
      const next = Math.max(0, cd - step);
      if (next <= 0) this.padCooldowns.delete(id);
      else this.padCooldowns.set(id, next);
    }
    for (const [id, cd] of this.kioskCooldowns.entries()) {
      const next = Math.max(0, cd - step);
      if (next <= 0) this.kioskCooldowns.delete(id);
      else this.kioskCooldowns.set(id, next);
    }
    for (const [id, cd] of this.washCooldowns.entries()) {
      const next = Math.max(0, cd - step);
      if (next <= 0) this.washCooldowns.delete(id);
      else this.washCooldowns.set(id, next);
    }

    const pulse = opts.reducedMotion ? 0.8 : 0.65 + Math.sin(this.animTime * 6.0) * 0.25;
    for (const v of this.padVisuals) {
      const cooling = (this.padCooldowns.get(v.pad.id) || 0) > 0;
      v.baseMat.opacity = cooling ? 0.08 : 0.22 * pulse + 0.08;
      if (v.chevronMats) {
        for (let i = 0; i < v.chevronMats.length; i += 1) {
          const wave = opts.reducedMotion ? 0.85 : (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.animTime * 7.5 - i * 1.45)));
          v.chevronMats[i].opacity = cooling ? 0.2 : wave;
        }
      } else {
        v.chevronMat.opacity = cooling ? 0.22 : pulse;
      }
    }
    for (const v of this.kioskVisuals) {
      const cooling = (this.kioskCooldowns.get(v.kiosk.id) || 0) > 0;
      v.ringMat.opacity = cooling ? 0.14 : 0.38 + Math.sin(this.animTime * 3.5) * 0.14;
    }
    for (const v of this.washVisuals) {
      const cooling = (this.washCooldowns.get(v.wash.id) || 0) > 0;
      v.mistMat.opacity = cooling ? 0.08 : 0.26 + Math.sin(this.animTime * 4.5) * 0.1;
      v.floorMat.opacity = cooling ? 0.08 : 0.22 + Math.sin(this.animTime * 3.0) * 0.08;
      if (v.rollers && !opts.reducedMotion) {
        const spin = cooling ? 9.5 : 2.1;
        v.rollers[0].rotation.y += step * spin;
        v.rollers[1].rotation.y -= step * spin;
        v.rollers[2].rotation.x += step * spin;
      }
    }

    let boostPadHit = null;
    if (pos) {
      for (const pad of NITRO_BOOST_PADS) {
        if ((this.padCooldowns.get(pad.id) || 0) > 0) continue;
        if (Math.hypot(pos.x - pad.x, pos.z - pad.z) <= pad.radius) {
          this.padCooldowns.set(pad.id, pad.cooldown);
          boostPadHit = pad;
          break;
        }
      }
    }

    let carWashHit = null;
    if (pos && opts.inVehicle) {
      for (const wash of CAR_WASH_BAYS) {
        if ((this.washCooldowns.get(wash.id) || 0) > 0) continue;
        if (Math.hypot(pos.x - wash.x, pos.z - wash.z) <= wash.radius) {
          this.washCooldowns.set(wash.id, wash.cooldown);
          carWashHit = wash;
          break;
        }
      }
    }

    const kiosk = !opts.inVehicle ? this.findNearbyKiosk(pos) : null;
    return { boostPadHit, kiosk, carWashHit };
  }

  dispose() {
    if (!this.group) return;
    for (const child of [...this.group.children]) {
      child.traverse((node) => {
        if (node.geometry) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
          else node.material.dispose();
        }
      });
      this.group.remove(child);
    }
    if (this.scene) this.scene.remove(this.group);
    this.group = null;
    this.padVisuals = [];
    this.kioskVisuals = [];
    this.washVisuals = [];
  }
}
