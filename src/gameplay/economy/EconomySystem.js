import { getVehiclePrice, getPaintColor, getVehicleUpgrade, getSafehouse, getFaction } from '../../data/economy/shop-catalog.js';
import { getVehicleDef } from '../../data/vehicles/vehicle-catalog.js';

export const IMPOUND_RELEASE_FEE = 350;

export class EconomySystem {
  constructor() {
    // Player wallet
    this.cash = 2450;

    // Owned vehicles (defId -> { health, paintId, upgrades: { type: level }, stored, impounded })
    this.ownedVehicles = {
      'vehicle.coupe': { health: 100, paintId: 'red', upgrades: {}, stored: false, impounded: false },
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
    this.saveVersion = 2;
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

  // ---- Vehicles & Garage ----
  ownsVehicle(vehicleId) {
    return !!this.ownedVehicles[vehicleId];
  }

  buyVehicle(vehicleId) {
    if (this.ownsVehicle(vehicleId)) return { success: false, reason: 'already_owned' };
    const price = getVehiclePrice(vehicleId);
    if (!this.spendCash(price)) return { success: false, reason: 'insufficient_funds' };
    const def = getVehicleDef(vehicleId);
    this.ownedVehicles[vehicleId] = {
      health: def.health || 100,
      paintId: null,
      upgrades: {},
      stored: false,
      impounded: false,
    };
    return { success: true, cost: price };
  }

  setActiveVehicle(vehicleId) {
    if (!this.ownsVehicle(vehicleId)) return false;
    this.activeVehicleId = vehicleId;
    return true;
  }

  getActiveVehicleId() { return this.activeVehicleId; }

  getVehicleRecord(vehicleId) {
    return this.ownedVehicles[vehicleId] || null;
  }

  getVehicleHealth(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    return v ? v.health : 0;
  }

  setVehicleHealth(vehicleId, health) {
    const v = this.ownedVehicles[vehicleId];
    if (v) {
      const maxH = getVehicleDef(vehicleId).health || 100;
      v.health = Math.max(0, Math.min(maxH, health));
    }
  }

  isVehicleDamaged(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    if (!v) return false;
    const maxH = getVehicleDef(vehicleId).health || 100;
    return v.health < maxH;
  }

  isVehicleStored(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    return !!(v && v.stored);
  }

  isVehicleImpounded(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    return !!(v && v.impounded);
  }

  getRepairCost(vehicleId, overrideHealth = null) {
    const v = this.ownedVehicles[vehicleId];
    const maxH = getVehicleDef(vehicleId).health || 100;
    const cur = overrideHealth !== null ? overrideHealth : (v ? v.health : maxH);
    const missing = Math.max(0, maxH - cur);
    if (missing <= 0) return 0;
    const wreckSurcharge = cur <= 0 ? 150 : 0;
    return Math.max(20, Math.ceil(missing * 2 + wreckSurcharge));
  }

  repairVehicle(vehicleId, overrideHealth = null) {
    const v = this.ownedVehicles[vehicleId];
    if (!v) return { success: false, reason: 'not_owned' };
    const maxH = getVehicleDef(vehicleId).health || 100;
    const cur = overrideHealth !== null ? overrideHealth : v.health;
    if (cur >= maxH && !v.impounded) return { success: false, reason: 'already_repaired', cost: 0 };
    const cost = this.getRepairCost(vehicleId, cur) + (v.impounded ? IMPOUND_RELEASE_FEE : 0);
    if (!this.spendCash(cost)) return { success: false, reason: 'insufficient_funds', cost };
    v.health = maxH;
    v.impounded = false;
    return { success: true, cost, health: maxH };
  }

  storeVehicle(vehicleId, currentHealth = null) {
    const v = this.ownedVehicles[vehicleId];
    if (!v) return { success: false, reason: 'not_owned' };
    if (Number.isFinite(currentHealth)) {
      this.setVehicleHealth(vehicleId, currentHealth);
    }
    v.stored = true;
    return { success: true };
  }

  retrieveVehicle(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    if (!v) return { success: false, reason: 'not_owned' };
    if (v.impounded) return { success: false, reason: 'impounded', fee: IMPOUND_RELEASE_FEE };
    v.stored = false;
    this.activeVehicleId = vehicleId;
    return { success: true, vehicle: { ...v } };
  }

  impoundVehicle(vehicleId) {
    const v = this.ownedVehicles[vehicleId];
    if (!v) return { success: false, reason: 'not_owned' };
    v.impounded = true;
    v.stored = true;
    v.health = Math.max(25, v.health || 0);
    return { success: true, fee: IMPOUND_RELEASE_FEE };
  }

  releaseImpound(vehicleId, fee = IMPOUND_RELEASE_FEE) {
    const v = this.ownedVehicles[vehicleId];
    if (!v) return { success: false, reason: 'not_owned' };
    if (!v.impounded) return { success: false, reason: 'not_impounded' };
    if (!this.spendCash(fee)) return { success: false, reason: 'insufficient_funds', fee };
    v.impounded = false;
    v.stored = false;
    v.health = Math.max(40, v.health || 40);
    this.activeVehicleId = vehicleId;
    return { success: true, cost: fee };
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
    const color = getPaintColor(vehicleId, paintId);
    if (!color) return { success: false, reason: 'not_found' };
    const v = this.ownedVehicles[vehicleId];
    if (v && v.paintId === paintId) return { success: false, reason: 'already_owned' };
    if (!color.owned && color.cost > 0 && !this.spendCash(color.cost)) {
      return { success: false, reason: 'insufficient_funds' };
    }
    if (!this.ownedVehicles[vehicleId]) {
      this.ownedVehicles[vehicleId] = { health: getVehicleDef(vehicleId).health || 100, paintId: null, upgrades: {}, stored: false, impounded: false };
    }
    this.ownedVehicles[vehicleId].paintId = paintId;
    return { success: true, cost: color.owned ? 0 : color.cost };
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

  getUpgradeBonuses(vehicleId) {
    const bonuses = { maxSpeedBonus: 0, accelerationBonus: 0, brakeForceBonus: 0, steerMultBonus: 0 };
    const v = this.ownedVehicles[vehicleId];
    if (!v || !v.upgrades) return bonuses;
    for (const [type, level] of Object.entries(v.upgrades)) {
      if (!level) continue;
      const tier = getVehicleUpgrade(vehicleId, type, level);
      if (!tier) continue;
      if (tier.maxSpeedBonus) bonuses.maxSpeedBonus += tier.maxSpeedBonus;
      if (tier.accelerationBonus) bonuses.accelerationBonus += tier.accelerationBonus;
      if (tier.brakeForceBonus) bonuses.brakeForceBonus += tier.brakeForceBonus;
      if (tier.steerMultBonus) bonuses.steerMultBonus += tier.steerMultBonus;
    }
    return bonuses;
  }

  buyUpgrade(vehicleId, upgradeType, level) {
    const upgrade = getVehicleUpgrade(vehicleId, upgradeType, level);
    if (!upgrade) return { success: false, reason: 'not_found' };
    const current = this.getUpgradeLevel(vehicleId, upgradeType);
    if (current >= level) return { success: false, reason: 'already_owned' };
    if (current !== level - 1) return { success: false, reason: 'missing_prerequisite' };
    if (!this.spendCash(upgrade.cost)) return { success: false, reason: 'insufficient_funds' };
    if (!this.ownedVehicles[vehicleId]) {
      this.ownedVehicles[vehicleId] = { health: getVehicleDef(vehicleId).health || 100, paintId: null, upgrades: {}, stored: false, impounded: false };
    }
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
    if (data.ownedVehicles && typeof data.ownedVehicles === 'object') {
      const normalized = {};
      for (const [id, rec] of Object.entries(data.ownedVehicles)) {
        if (!rec || typeof rec !== 'object') continue;
        const maxH = getVehicleDef(id).health || 100;
        normalized[id] = {
          health: Number.isFinite(rec.health) ? Math.max(0, Math.min(maxH, rec.health)) : maxH,
          paintId: typeof rec.paintId === 'string' ? rec.paintId : null,
          upgrades: rec.upgrades && typeof rec.upgrades === 'object' ? { ...rec.upgrades } : {},
          stored: Boolean(rec.stored),
          impounded: Boolean(rec.impounded),
        };
      }
      if (Object.keys(normalized).length > 0) this.ownedVehicles = normalized;
    }
    if (data.activeVehicleId && this.ownedVehicles[data.activeVehicleId]) {
      this.activeVehicleId = data.activeVehicleId;
    }
    if (Array.isArray(data.ownedSafehouses)) this.ownedSafehouses = data.ownedSafehouses;
    if (Array.isArray(data.ownedOutfits)) {
      this.ownedOutfits = [...new Set(['outfit.default', 'outfit.jacket', ...data.ownedOutfits])];
    }
    if (typeof data.activeOutfit === 'string') this.activeOutfit = data.activeOutfit;
    if (data.reputation) this.reputation = data.reputation;
    if (data.unlockedPerks) this.unlockedPerks = new Set(data.unlockedPerks);
    this.saveVersion = 2;
  }
}
