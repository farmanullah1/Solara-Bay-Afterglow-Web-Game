import { getVehiclePrice, getPaintColor, getVehicleUpgrade, getSafehouse, getFaction } from '../../data/economy/shop-catalog.js';

export class EconomySystem {
  constructor() {
    // Player wallet
    this.cash = 2450;

    // Owned vehicles (defId -> { health, paintId, upgrades: { type: level } })
    this.ownedVehicles = {
      'vehicle.coupe': { health: 100, paintId: 'red', upgrades: {} },
    };
    this.activeVehicleId = 'vehicle.coupe';

    // Owned safehouses
    this.ownedSafehouses = [];

    // Owned & equipped outfits (property wardrobe)
    this.ownedOutfits = ['outfit.default', 'outfit.jacket'];
    this.activeOutfit = 'outfit.default';

    // Reputation by faction id
    this.reputation = {};

    // Unlocked perks
    this.unlockedPerks = new Set();

    // Version for save migration
    this.saveVersion = 1;
  }

  // ---- Cash ----
  addCash(amount) {
    this.cash = Math.min(this.cash + amount, 999999999);
    return this.cash;
  }

  spendCash(amount) {
    if (amount < 0) throw new Error('Cannot spend negative cash');
    if (this.cash < amount) return false;
    this.cash -= amount;
    return true;
  }

  getCash() { return this.cash; }

  // ---- Vehicles ----
  ownsVehicle(vehicleId) {
    return !!this.ownedVehicles[vehicleId];
  }

  buyVehicle(vehicleId) {
    if (this.ownsVehicle(vehicleId)) return { success: false, reason: 'already_owned' };
    const price = getVehiclePrice(vehicleId);
    if (!this.spendCash(price)) return { success: false, reason: 'insufficient_funds' };
    this.ownedVehicles[vehicleId] = { health: 100, paintId: null, upgrades: {} };
    return { success: true, cost: price };
  }

  setActiveVehicle(vehicleId) {
    if (!this.ownsVehicle(vehicleId)) return false;
    this.activeVehicleId = vehicleId;
    return true;
  }

  getActiveVehicleId() { return this.activeVehicleId; }

  getVehicleHealth(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    return v ? v.health : 0;
  }

  setVehicleHealth(vehicleId, health) {
    if (this.ownedVehicles[vehicleId]) {
      this.ownedVehicles[vehicleId].health = Math.max(0, Math.min(100, health));
    }
  }

  isVehicleDamaged(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    return v ? v.health < 100 : false;
  }

  // ---- Paint ----
  ownsPaint(vehicleId, paintId) {
    const v = this.ownedVehicles[vehicleId];
    if (!v) return false;
    if (v.paintId === paintId) return true;
    const color = getPaintColor(vehicleId, paintId);
    return color ? color.owned : false;
  }

  buyPaint(vehicleId, paintId) {
    if (this.ownsPaint(vehicleId, paintId)) return { success: false, reason: 'already_owned' };
    const color = getPaintColor(vehicleId, paintId);
    if (!color) return { success: false, reason: 'not_found' };
    if (!this.spendCash(color.cost)) return { success: false, reason: 'insufficient_funds' };
    if (!this.ownedVehicles[vehicleId]) this.ownedVehicles[vehicleId] = { health: 100, paintId: null, upgrades: {} };
    this.ownedVehicles[vehicleId].paintId = paintId;
    return { success: true, cost: color.cost };
  }

  getVehiclePaint(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    return v ? v.paintId : null;
  }

  // ---- Upgrades ----
  getUpgradeLevel(vehicleId, upgradeType) {
    const v = this.ownedVehicles[vehicleId];
    if (!v || !v.upgrades) return 0;
    return v.upgrades[upgradeType] || 0;
  }

  buyUpgrade(vehicleId, upgradeType, level) {
    const upgrade = getVehicleUpgrade(vehicleId, upgradeType, level);
    if (!upgrade) return { success: false, reason: 'not_found' };
    const current = this.getUpgradeLevel(vehicleId, upgradeType);
    if (current >= level) return { success: false, reason: 'already_owned' };
    if (current !== level - 1) return { success: false, reason: 'missing_prerequisite' };
    if (!this.spendCash(upgrade.cost)) return { success: false, reason: 'insufficient_funds' };
    if (!this.ownedVehicles[vehicleId]) this.ownedVehicles[vehicleId] = { health: 100, paintId: null, upgrades: {} };
    if (!this.ownedVehicles[vehicleId].upgrades) this.ownedVehicles[vehicleId].upgrades = {};
    this.ownedVehicles[vehicleId].upgrades[upgradeType] = level;
    return { success: true, cost: upgrade.cost, upgrade };
  }

  // ---- Safehouses ----
  ownsSafehouse(safehouseId) {
    return this.ownedSafehouses.includes(safehouseId);
  }

  buySafehouse(safehouseId) {
    const sh = getSafehouse(safehouseId);
    if (!sh) return { success: false, reason: 'not_found' };
    if (this.ownsSafehouse(safehouseId)) return { success: false, reason: 'already_owned' };
    if (!this.spendCash(sh.cost)) return { success: false, reason: 'insufficient_funds' };
    this.ownedSafehouses.push(safehouseId);
    (sh.unlocks || []).forEach(p => this.unlockedPerks.add(p));
    return { success: true, cost: sh.cost, unlocks: sh.unlocks };
  }

  // ---- Reputation ----
  getReputation(factionId) {
    return this.reputation[factionId] || 0;
  }

  changeReputation(factionId, amount) {
    const faction = getFaction(factionId);
    if (!faction) return;
    const current = this.reputation[factionId] || 0;
    const newVal = Math.max(-faction.max, Math.min(faction.max, current + amount));
    this.reputation[factionId] = newVal;
    return newVal;
  }

  // ---- Perks ----
  hasPerk(perkId) {
    return this.unlockedPerks.has(perkId);
  }

  // ---- Wardrobe / Outfits ----
  ownsOutfit(outfitId) {
    return this.ownedOutfits.includes(outfitId);
  }

  buyOutfit(outfitId, cost = 0) {
    if (this.ownsOutfit(outfitId)) return { success: false, reason: 'already_owned' };
    if (cost > 0 && !this.spendCash(cost)) return { success: false, reason: 'insufficient_funds' };
    this.ownedOutfits.push(outfitId);
    this.activeOutfit = outfitId;
    return { success: true, cost };
  }

  setActiveOutfit(outfitId) {
    if (!this.ownsOutfit(outfitId)) return false;
    this.activeOutfit = outfitId;
    return true;
  }

  getActiveOutfit() {
    return this.activeOutfit || 'outfit.default';
  }

  // ---- Save / Load ----
  toSaveData() {
    return {
      saveVersion: this.saveVersion,
      cash: this.cash,
      ownedVehicles: this.ownedVehicles,
      activeVehicleId: this.activeVehicleId,
      ownedSafehouses: this.ownedSafehouses,
      ownedOutfits: this.ownedOutfits,
      activeOutfit: this.activeOutfit,
      reputation: this.reputation,
      unlockedPerks: Array.from(this.unlockedPerks),
    };
  }

  fromSaveData(data) {
    if (!data) return;
    if (Number.isFinite(data.cash)) this.cash = Math.max(0, Math.min(data.cash, 999999999));
    if (data.ownedVehicles) this.ownedVehicles = data.ownedVehicles;
    if (data.activeVehicleId) this.activeVehicleId = data.activeVehicleId;
    if (Array.isArray(data.ownedSafehouses)) this.ownedSafehouses = data.ownedSafehouses;
    if (Array.isArray(data.ownedOutfits)) {
      this.ownedOutfits = [...new Set(['outfit.default', 'outfit.jacket', ...data.ownedOutfits])];
    }
    if (typeof data.activeOutfit === 'string') this.activeOutfit = data.activeOutfit;
    if (data.reputation) this.reputation = data.reputation;
    if (data.unlockedPerks) this.unlockedPerks = new Set(data.unlockedPerks);
    if (Number.isFinite(data.saveVersion)) this.saveVersion = data.saveVersion;
  }
}
