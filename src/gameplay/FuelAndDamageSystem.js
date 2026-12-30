import * as THREE from 'three';

export const GAS_STATION_SPOTS = Object.freeze([
  { id: 'station.mirage-tex', label: 'Mirage Tex Station', x: -78, z: -28, radius: 9.5, pricePerUnit: 0.45 },
  { id: 'station.marina-dock', label: 'Marina Dock Fuel', x: 74, z: -18, radius: 10.5, pricePerUnit: 0.5 },
  { id: 'station.coral-keys', label: 'Coral Keys Pump', x: 18, z: 96, radius: 9.5, pricePerUnit: 0.42 },
]);

export function computeFuelBurnRate(speedAbs, throttleAbs = 0, boostActive = false) {
  const s = Math.max(0, Number(speedAbs) || 0);
  const t = Math.max(0, Math.min(1, Number(throttleAbs) || 0));
  const idleDrain = 0.08;
  const loadDrain = t * 0.48 + (s / 55) * 0.65;
  const boostDrain = boostActive ? 0.95 : 0;
  return idleDrain + loadDrain + boostDrain;
}

export function getDamageSmokeState(healthPct) {
  const hp = Math.max(0, Math.min(100, Number(healthPct) || 0));
  if (hp <= 22) return 'critical';
  if (hp <= 45) return 'smoke';
  if (hp <= 70) return 'steam';
  return 'none';
}

export class FuelAndDamageSystem {
  constructor(scene = null) {
    this.scene = scene;
    this.fuelEnabled = true;
    this.smokeDamageEnabled = true;
    this.fuelByVehicle = new Map();
    this.maxPool = 18;
    this._puffs = [];
    this._poolGroup = null;
    this._puffGeo = null;
    this._steamMat = null;
    this._smokeMat = null;
    this._emberMat = null;
    this._spawnAcc = 0;

    if (scene) {
      this._initSmokePool();
    }
  }

  _initSmokePool() {
    this._poolGroup = new THREE.Group();
    this._poolGroup.name = 'EngineSmokePool';
    this._puffGeo = new THREE.SphereGeometry(0.28, 7, 6);
    this._steamMat = new THREE.MeshBasicMaterial({ color: 0xe6edf4, transparent: true, opacity: 0.42, depthWrite: false });
    this._smokeMat = new THREE.MeshBasicMaterial({ color: 0x3b4048, transparent: true, opacity: 0.62, depthWrite: false });
    this._emberMat = new THREE.MeshBasicMaterial({ color: 0xff7a2f, transparent: true, opacity: 0.85, depthWrite: false });

    for (let i = 0; i < this.maxPool; i++) {
      const mesh = new THREE.Mesh(this._puffGeo, this._steamMat);
      mesh.visible = false;
      this._poolGroup.add(mesh);
      this._puffs.push({ mesh, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, active: false });
    }
    this.scene?.add(this._poolGroup);
  }

  setEnabled(fuelEnabled, smokeDamageEnabled = fuelEnabled) {
    this.fuelEnabled = Boolean(fuelEnabled);
    this.smokeDamageEnabled = Boolean(smokeDamageEnabled);
    if (!this.smokeDamageEnabled && this._poolGroup) {
      for (const p of this._puffs) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  getFuel(vehicleId = 'default') {
    if (!this.fuelByVehicle.has(vehicleId)) {
      this.fuelByVehicle.set(vehicleId, 100);
    }
    return this.fuelByVehicle.get(vehicleId);
  }

  setFuel(vehicleId = 'default', value = 100) {
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    this.fuelByVehicle.set(vehicleId, clamped);
    return clamped;
  }

  findNearbyStation(x, z, maxRange = null) {
    for (const st of GAS_STATION_SPOTS) {
      const r = maxRange ?? st.radius;
      if (Math.hypot(x - st.x, z - st.z) <= r) {
        return st;
      }
    }
    return null;
  }

  stepVehicle({ vehicleId = 'default', speedAbs = 0, throttleAbs = 0, boostActive = false, healthPct = 100, dt = 0.016, hoodPos = null } = {}) {
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    let fuel = this.getFuel(vehicleId);
    let throttleMult = 1;

    if (this.fuelEnabled) {
      const drain = computeFuelBurnRate(speedAbs, throttleAbs, boostActive) * safeDt;
      fuel = this.setFuel(vehicleId, fuel - drain);
      if (fuel <= 0.01) {
        throttleMult = 0.22;
      } else if (fuel <= 12) {
        throttleMult = 0.72;
      }
    }

    const smokeState = this.smokeDamageEnabled ? getDamageSmokeState(healthPct) : 'none';
    if (this._poolGroup && this.smokeDamageEnabled && hoodPos && smokeState !== 'none') {
      const interval = smokeState === 'critical' ? 0.06 : smokeState === 'smoke' ? 0.1 : 0.17;
      this._spawnAcc += safeDt;
      if (this._spawnAcc >= interval) {
        this._spawnAcc = 0;
        this._spawnPuff(hoodPos, smokeState);
      }
    }

    if (this._poolGroup) {
      for (const p of this._puffs) {
        if (!p.active) continue;
        p.life += safeDt;
        if (p.life >= p.maxLife) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
        const ratio = p.life / p.maxLife;
        p.mesh.position.x += p.vx * safeDt;
        p.mesh.position.y += p.vy * safeDt;
        p.mesh.position.z += p.vz * safeDt;
        const scale = 0.7 + ratio * 1.9;
        p.mesh.scale.setScalar(scale);
      }
    }

    return { fuel, throttleMult, lowFuel: this.fuelEnabled && fuel <= 15, empty: this.fuelEnabled && fuel <= 0.01, smokeState };
  }

  _spawnPuff(pos, state) {
    const slot = this._puffs.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = state === 'critical' ? 0.72 : 0.95;
    slot.mesh.visible = true;
    slot.mesh.position.set(pos.x + (Math.random() - 0.5) * 0.35, pos.y + 0.15, pos.z + (Math.random() - 0.5) * 0.35);
    slot.mesh.scale.setScalar(0.65);
    slot.mesh.material = state === 'critical' && Math.random() < 0.35
      ? this._emberMat
      : state === 'steam'
        ? this._steamMat
        : this._smokeMat;
    slot.vx = (Math.random() - 0.5) * 0.65;
    slot.vy = 1.6 + Math.random() * 0.85;
    slot.vz = (Math.random() - 0.5) * 0.65;
  }

  refuelAtStation(vehicleId = 'default', economy = null) {
    const current = this.getFuel(vehicleId);
    const missing = Math.max(0, 100 - current);
    if (missing < 1) {
      return { refueled: false, added: 0, cost: 0, fuel: current, reason: 'Tank full' };
    }
    const cost = Math.max(5, Math.round(missing * 0.45));
    if (economy && typeof economy.spend === 'function' && economy.cash < cost) {
      const affordableAdded = Math.max(10, Math.floor((economy.cash / 0.45)));
      if (economy.cash < 5) {
        return { refueled: false, added: 0, cost: 0, fuel: current, reason: 'Insufficient cash' };
      }
      const spent = economy.cash;
      economy.spend(spent);
      const next = this.setFuel(vehicleId, current + affordableAdded);
      return { refueled: true, added: next - current, cost: spent, fuel: next };
    }
    if (economy && typeof economy.spend === 'function') {
      economy.spend(cost);
    }
    const next = this.setFuel(vehicleId, 100);
    return { refueled: true, added: next - current, cost, fuel: next };
  }

  toSaveData() {
    const entries = {};
    for (const [id, val] of this.fuelByVehicle.entries()) {
      entries[id] = Math.round(val * 10) / 10;
    }
    return { fuelByVehicle: entries };
  }

  fromSaveData(data) {
    this.fuelByVehicle.clear();
    if (!data?.fuelByVehicle || typeof data.fuelByVehicle !== 'object') return;
    for (const [id, val] of Object.entries(data.fuelByVehicle)) {
      this.setFuel(id, val);
    }
  }

  dispose() {
    if (this._poolGroup && this.scene) {
      this.scene.remove(this._poolGroup);
    }
    this._puffGeo?.dispose();
    this._steamMat?.dispose();
    this._smokeMat?.dispose();
    this._emberMat?.dispose();
    this._puffs = [];
    this._poolGroup = null;
  }
}
