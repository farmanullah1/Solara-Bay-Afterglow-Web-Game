import * as THREE from 'three';

export const VENDING_MACHINE_SPOTS = Object.freeze([
  { id: 'vending.strip', label: 'Sprunk Soda Machine', x: -74, z: 36, cost: 15, heal: 28 },
  { id: 'vending.pier', label: 'Sunset Slush Vendor', x: -102, z: -20, cost: 18, heal: 32 },
  { id: 'vending.diner', label: 'Coral Star Coffee Dispenser', x: -18, z: -34, cost: 12, heal: 25 },
  { id: 'vending.marina', label: 'Marina Energy Cooler', x: 58, z: -8, cost: 20, heal: 35 },
]);

export const DINER_MEALS = Object.freeze([
  { id: 'meal.pastelito', label: 'Cuban Coffee & Pastelito', cost: 25, heal: 40, armor: 0, staminaBoost: true },
  { id: 'meal.combo', label: 'Coral Star Plate', cost: 55, heal: 100, armor: 20, staminaBoost: true },
]);

/**
 * Round 24 boardwalk & city life props (headless-safe, zero-GC, disposable):
 * - Street performers, beach joggers, flickering beach bonfires (coastalLifeEnabled)
 * - Working rooftop helipad beacon & landing ring
 * - Coral Star 1985 Diner neon marquee & roadside vending machines
 */
export class CoastalBoardwalkLife {
  constructor(scene = null) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'CoastalBoardwalkLife';

    this.settings = {
      coastalLifeEnabled: true,
      dinerBuffsEnabled: true,
    };
    this.qualityTier = 'medium';
    this._time = 0;
    this._disposables = [];

    this._lifeGroup = new THREE.Group();
    this._lifeGroup.name = 'PerformersJoggersBonfires';
    this._infraGroup = new THREE.Group();
    this._infraGroup.name = 'HelipadDinerVending';

    this._joggers = [];
    this._bonfires = [];
    this._performers = [];
    this._beaconMat = null;
    this._vendingCooldowns = new Map();

    this._build();
    this.root.add(this._lifeGroup, this._infraGroup);
    if (this.scene) this.scene.add(this.root);
    this._applyVisibility();
  }

  _track(res) {
    if (res && typeof res.dispose === 'function') this._disposables.push(res);
    return res;
  }

  _build() {
    // 1. Rooftop Helipad on Mirage Tower (42, 18, -14)
    const padGeo = this._track(new THREE.RingGeometry(4.8, 6.2, 24));
    padGeo.computeBoundingSphere?.();
    this._beaconMat = this._track(new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide }));
    const padRing = new THREE.Mesh(padGeo, this._beaconMat);
    padRing.rotation.x = -Math.PI * 0.5;
    padRing.position.set(42, 18.2, -14);
    this._infraGroup.add(padRing);

    // 2. Coral Star Diner exterior neon marquee (-22, 0, -34)
    const signGeo = this._track(new THREE.BoxGeometry(6.8, 1.4, 0.35));
    signGeo.computeBoundingSphere?.();
    const signMat = this._track(new THREE.MeshStandardMaterial({
      color: 0xff3fa4,
      emissive: 0xff3fa4,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    }));
    const dinerSign = new THREE.Mesh(signGeo, signMat);
    dinerSign.position.set(-22, 4.6, -34);
    this._infraGroup.add(dinerSign);

    // 3. Roadside vending machines
    const vendGeo = this._track(new THREE.BoxGeometry(0.95, 1.9, 0.72));
    vendGeo.computeBoundingSphere?.();
    const vendMat = this._track(new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.9,
      roughness: 0.35,
    }));
    for (const vm of VENDING_MACHINE_SPOTS) {
      const m = new THREE.Mesh(vendGeo, vendMat);
      m.position.set(vm.x, 0.95, vm.z);
      this._infraGroup.add(m);
    }

    // 4. Beach bonfires with warm flickering flames
    const logGeo = this._track(new THREE.CylinderGeometry(0.18, 0.22, 1.2, 6));
    logGeo.computeBoundingSphere?.();
    const logMat = this._track(new THREE.MeshStandardMaterial({ color: 0x4b2e1f, roughness: 0.95 }));
    const flameGeo = this._track(new THREE.ConeGeometry(0.55, 1.3, 6));
    flameGeo.computeBoundingSphere?.();
    const flameMat = this._track(new THREE.MeshBasicMaterial({ color: 0xff8c2b, transparent: true, opacity: 0.88 }));
    const bonfireCoords = [[-96, 60], [-36, 62], [28, 60]];
    bonfireCoords.forEach(([x, z], idx) => {
      const log = new THREE.Mesh(logGeo, logMat);
      log.position.set(x, 0.18, z);
      log.rotation.z = Math.PI * 0.5;
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(x, 0.82, z);
      this._lifeGroup.add(log, flame);
      this._bonfires.push({ mesh: flame, phase: idx * 1.4 });
    });

    // 5. Boardwalk street performers (animated sway) & beach joggers (looping path)
    const bodyGeo = this._track(new THREE.CylinderGeometry(0.28, 0.32, 1.55, 6));
    bodyGeo.computeBoundingSphere?.();
    const perfMat = this._track(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.7 }));
    const jogMat = this._track(new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.75 }));
    [[-64, 48], [6, 48]].forEach(([x, z], idx) => {
      const p = new THREE.Mesh(bodyGeo, perfMat);
      p.position.set(x, 0.78, z);
      this._lifeGroup.add(p);
      this._performers.push({ mesh: p, baseY: 0.78, phase: idx * 2.1 });
    });
    for (let i = 0; i < 4; i++) {
      const jogger = new THREE.Mesh(bodyGeo, jogMat);
      const baseX = -52 + i * 32;
      jogger.position.set(baseX, 0.78, 56);
      this._lifeGroup.add(jogger);
      this._joggers.push({ mesh: jogger, baseX, baseZ: 56, phase: i * 1.6 });
    }
  }

  setSettings(settings = {}) {
    if ('coastalLifeEnabled' in settings) this.settings.coastalLifeEnabled = Boolean(settings.coastalLifeEnabled);
    if ('dinerBuffsEnabled' in settings) this.settings.dinerBuffsEnabled = Boolean(settings.dinerBuffsEnabled);
    this._applyVisibility();
  }

  setQuality(tier = 'medium') {
    this.qualityTier = tier === 'low' || tier === 'high' ? tier : 'medium';
    this._applyVisibility();
  }

  _applyVisibility() {
    this._lifeGroup.visible = Boolean(this.settings.coastalLifeEnabled) && this.qualityTier !== 'low';
  }

  findNearbyVending(pos, maxDist = 4.5) {
    if (!pos) return null;
    for (const vm of VENDING_MACHINE_SPOTS) {
      if (Math.hypot((pos.x || 0) - vm.x, (pos.z || 0) - vm.z) <= maxDist) {
        return vm;
      }
    }
    return null;
  }

  useVendingMachine(vmId, economy = null, playerState = null) {
    const vm = VENDING_MACHINE_SPOTS.find((v) => v.id === vmId);
    if (!vm) return { ok: false, reason: 'missing' };
    if (economy?.spendCash && !economy.spendCash(vm.cost, `vending:${vm.id}`)) {
      return { ok: false, reason: 'insufficient_funds', cost: vm.cost };
    }
    if (playerState) {
      playerState.health = Math.min(100, (Number(playerState.health) || 0) + vm.heal);
    }
    this._vendingCooldowns.set(vm.id, 6);
    return { ok: true, label: vm.label, healed: vm.heal, cost: vm.cost };
  }

  buyDinerMeal(mealId, economy = null, playerState = null) {
    const meal = DINER_MEALS.find((m) => m.id === mealId);
    if (!meal) return { ok: false, reason: 'missing' };
    if (!this.settings.dinerBuffsEnabled) return { ok: false, reason: 'disabled' };
    if (economy?.spendCash && !economy.spendCash(meal.cost, `diner:${meal.id}`)) {
      return { ok: false, reason: 'insufficient_funds', cost: meal.cost };
    }
    if (playerState) {
      playerState.health = Math.min(100, (Number(playerState.health) || 0) + meal.heal);
      playerState.armor = Math.min(100, (Number(playerState.armor) || 0) + meal.armor);
    }
    return { ok: true, meal };
  }

  update(dt = 0.016) {
    const safeDt = Math.max(0, Math.min(0.2, Number(dt) || 0));
    this._time += safeDt;

    for (const [id, cd] of this._vendingCooldowns.entries()) {
      const next = cd - safeDt;
      if (next <= 0) this._vendingCooldowns.delete(id);
      else this._vendingCooldowns.set(id, next);
    }

    if (this._beaconMat) {
      this._beaconMat.opacity = Math.sin(this._time * 3.4) > 0 ? 1 : 0.45;
    }

    if (this._lifeGroup.visible) {
      for (const b of this._bonfires) {
        b.mesh.scale.y = 0.85 + Math.sin(this._time * 11 + b.phase) * 0.28;
        b.mesh.rotation.y += safeDt * 1.6;
      }
      for (const p of this._performers) {
        p.mesh.position.y = p.baseY + Math.abs(Math.sin(this._time * 3.8 + p.phase)) * 0.14;
        p.mesh.rotation.z = Math.sin(this._time * 2.5 + p.phase) * 0.08;
      }
      for (const j of this._joggers) {
        j.mesh.position.x = j.baseX + Math.sin(this._time * 0.55 + j.phase) * 14;
      }
    }
  }

  dispose() {
    if (this.scene && this.root) this.scene.remove(this.root);
    for (const d of this._disposables) d?.dispose?.();
    this._disposables = [];
    this._bonfires = [];
    this._performers = [];
    this._joggers = [];
  }
}
