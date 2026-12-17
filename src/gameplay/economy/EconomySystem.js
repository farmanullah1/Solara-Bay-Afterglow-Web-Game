import { getVehiclePrice, getPaintColor, getVehicleUpgrade, getSafehouse, getFaction, getFoodItem } from '../../data/economy/shop-catalog.js';
import { getVehicleDef } from '../../data/vehicles/vehicle-catalog.js';
import { eventBus } from '../../app/EventBus.js';

export const IMPOUND_RELEASE_FEE = 350;
const MAX_LEDGER_ENTRIES = 100;

export const DEFAULT_UNLOCKED_DISTRICTS = [
  'district.marina-crescent',
  'district.old-lantern',
  'district.palmetto-heights',
  'district.breakwater-works',
  'district.glassline',
  'district.sunfield',
  'district.coral-keys',
];

export class EconomySystem {
  constructor() {
    // Player wallet
    this.cash = 2450;

    // Atomic money transaction ledger + idempotent reward keys
    this.ledger = [];
    this._txSeq = 0;
    this.rewardOnceKeys = new Set();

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

    // Unlocked perks, story flags, district access, mission ratings & progression stats
    this.unlockedPerks = new Set();
    this.storyFlags = {};
    this.unlockedDistricts = new Set(DEFAULT_UNLOCKED_DISTRICTS);
    this.missionRatings = {};
    this.stats = {
      missionsCompleted: 0,
      activitiesCompleted: 0,
      totalEarned: 0,
      totalSpent: 0,
      arrests: 0,
      deaths: 0,
    };

    // Version for save migration
    this.saveVersion = 3;
  }

  _recordTx(delta, reason = 'adjustment', key = null) {
    this._txSeq++;
    const entry = {
      id: `tx.${this._txSeq}`,
      ts: Date.now(),
      delta,
      balance: this.cash,
      reason: String(reason || 'adjustment').slice(0, 64),
      key: key ? String(key).slice(0, 80) : null,
    };
    this.ledger.push(entry);
    if (this.ledger.length > MAX_LEDGER_ENTRIES) {
      this.ledger.splice(0, this.ledger.length - MAX_LEDGER_ENTRIES);
    }
    if (delta > 0) this.stats.totalEarned += delta;
    if (delta < 0) this.stats.totalSpent += Math.abs(delta);
    eventBus.emit('economy:transaction', {
      delta,
      balance: this.cash,
      reason: entry.reason,
      ...(entry.key ? { key: entry.key } : {}),
    });
    return entry;
  }

  getLedger() {
    return this.ledger.slice();
  }

  hasRewardKey(key) {
    return typeof key === 'string' && this.rewardOnceKeys.has(key);
  }

  // ---- Cash ----
  addCash(amount, reason = 'income', key = null) {
    const clean = Math.max(0, Math.round(Number(amount) || 0));
    if (key && this.rewardOnceKeys.has(key)) {
      return this.cash;
    }
    if (clean === 0) return this.cash;
    this.cash = Math.min(this.cash + clean, 999999999);
    if (key) this.rewardOnceKeys.add(key);
    this._recordTx(clean, reason, key);
    return this.cash;
  }

  rewardOnce(key, amount, { reason = 'reward', reputation = 0, factionId = 'faction.street-racers', storyFlags = [], unlockDistricts = [] } = {}) {
    if (typeof key !== 'string' || !key) {
      return { granted: false, reason: 'invalid_key', cash: this.cash };
    }
    if (this.rewardOnceKeys.has(key)) {
      return { granted: false, reason: 'already_claimed', cash: this.cash };
    }
    const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
    this.rewardOnceKeys.add(key);
    if (cleanAmount > 0) {
      this.cash = Math.min(this.cash + cleanAmount, 999999999);
      this._recordTx(cleanAmount, reason, key);
    }
    if (reputation) {
      this.changeReputation(factionId, reputation);
    }
    for (const flag of storyFlags) {
      if (typeof flag === 'string' && flag) this.storyFlags[flag] = true;
    }
    for (const d of unlockDistricts) {
      if (typeof d === 'string' && d) this.unlockedDistricts.add(d);
    }
    return { granted: true, amount: cleanAmount, cash: this.cash };
  }

  spendCash(amount, reason = 'purchase', key = null) {
    if (amount < 0) throw new Error('Cannot spend negative cash');
    const clean = Math.round(Number(amount) || 0);
    if (this.cash < clean) return false;
    this.cash -= clean;
    if (clean > 0) {
      this._recordTx(-clean, reason, key);
    }
    return true;
  }

  getCash() { return this.cash; }

  // ---- Food & Medical Services ----
  buyFoodItem(itemId, currentHealth = 100, currentStamina = 100) {
    const item = getFoodItem(itemId);
    if (!item) return { success: false, reason: 'not_found' };
    const needsHealth = currentHealth < 100 && item.heal > 0;
    const needsStamina = currentStamina < 100 && item.stamina > 0;
    if (!needsHealth && !needsStamina) {
      return { success: false, reason: 'already_full' };
    }
    if (!this.spendCash(item.cost, `food:${item.id}`)) {
      return { success: false, reason: 'insufficient_funds', cost: item.cost };
    }
    const newHealth = Math.min(100, currentHealth + item.heal);
    const newStamina = Math.min(100, currentStamina + (item.stamina || 0));
    return {
      success: true,
      item,
      cost: item.cost,
      healed: newHealth - currentHealth,
      newHealth,
      newStamina,
    };
  }

  // ---- Story Flags & District Access ----
  setStoryFlag(flag, value = true) {
    if (typeof flag !== 'string' || !flag) return;
    this.storyFlags[flag] = Boolean(value);
  }

  hasStoryFlag(flag) {
    return Boolean(this.storyFlags[flag]);
  }

  unlockDistrict(districtId) {
    if (typeof districtId === 'string' && districtId) {
      this.unlockedDistricts.add(districtId);
    }
  }

  lockDistrict(districtId) {
    this.unlockedDistricts.delete(districtId);
  }

  isDistrictUnlocked(districtId) {
    if (!districtId) return true;
    return this.unlockedDistricts.has(districtId);
  }

  recordMissionRating(missionId, rank) {
    if (!missionId || !rank) return;
    const order = { S: 4, A: 3, B: 2, C: 1 };
    const prev = this.missionRatings[missionId];
    if (!prev || (order[rank] || 0) > (order[prev] || 0)) {
      this.missionRatings[missionId] = rank;
    }
  }

  getMissionRating(missionId) {
    return this.missionRatings[missionId] || null;
  }

  // ---- Vehicles & Garage ----
  ownsVehicle(vehicleId) {
    return !!this.ownedVehicles[vehicleId];
  }

  buyVehicle(vehicleId) {
    if (this.ownsVehicle(vehicleId)) return { success: false, reason: 'already_owned' };
    const price = getVehiclePrice(vehicleId);
    if (!this.spendCash(price, `vehicle:${vehicleId}`)) return { success: false, reason: 'insufficient_funds' };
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
    if (!this.spendCash(cost, `repair:${vehicleId}`)) return { success: false, reason: 'insufficient_funds', cost };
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
    if (!this.spendCash(fee, `impound-release:${vehicleId}`)) return { success: false, reason: 'insufficient_funds', fee };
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
    if (!color.owned && color.cost > 0 && !this.spendCash(color.cost, `paint:${vehicleId}:${paintId}`)) {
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
    if (!this.spendCash(upgrade.cost, `upgrade:${vehicleId}:${upgradeType}:${level}`)) return { success: false, reason: 'insufficient_funds' };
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
    if (!this.spendCash(sh.cost, `safehouse:${safehouseId}`)) return { success: false, reason: 'insufficient_funds' };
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
    if (cost > 0 && !this.spendCash(cost, `outfit:${outfitId}`)) return { success: false, reason: 'insufficient_funds' };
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
      moneyLedger: this.ledger,
      rewardOnceKeys: Array.from(this.rewardOnceKeys),
      ownedVehicles: this.ownedVehicles,
      activeVehicleId: this.activeVehicleId,
      ownedSafehouses: this.ownedSafehouses,
      ownedOutfits: this.ownedOutfits,
      activeOutfit: this.activeOutfit,
      reputation: this.reputation,
      unlockedPerks: Array.from(this.unlockedPerks),
      storyFlags: { ...this.storyFlags },
      unlockedDistricts: Array.from(this.unlockedDistricts),
      missionRatings: { ...this.missionRatings },
      stats: { ...this.stats },
    };
  }

  fromSaveData(data) {
    if (!data) return;
    if (Number.isFinite(data.cash)) this.cash = Math.max(0, Math.min(data.cash, 999999999));
    if (Array.isArray(data.moneyLedger)) {
      this.ledger = data.moneyLedger.slice(-MAX_LEDGER_ENTRIES);
    }
    if (Array.isArray(data.rewardOnceKeys)) {
      this.rewardOnceKeys = new Set(data.rewardOnceKeys.filter(k => typeof k === 'string'));
    }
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
    if (data.storyFlags && typeof data.storyFlags === 'object') {
      this.storyFlags = { ...data.storyFlags };
    }
    if (Array.isArray(data.unlockedDistricts) && data.unlockedDistricts.length > 0) {
      this.unlockedDistricts = new Set(data.unlockedDistricts.filter(d => typeof d === 'string'));
    }
    if (data.missionRatings && typeof data.missionRatings === 'object') {
      this.missionRatings = { ...data.missionRatings };
    }
    if (data.stats && typeof data.stats === 'object') {
      this.stats = { ...this.stats, ...data.stats };
    }
    this.saveVersion = 3;
  }
}
