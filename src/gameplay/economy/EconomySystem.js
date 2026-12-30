import { getVehiclePrice, getPaintColor, getVehicleUpgrade, getSafehouse, getFaction, getFoodItem } from '../../data/economy/shop-catalog.js';
import { getVehicleDef } from '../../data/vehicles/vehicle-catalog.js';
import { eventBus } from '../../app/EventBus.js';
import {
  getPaintFinishDef,
  getRimStyleDef,
  getSpoilerStyleDef,
  getWindowTintDef,
  getHornToneDef,
  getWeaponSkinDef,
  getWeaponAttachmentDef,
  createDefaultWeaponMod,
  sanitizeWeaponMod,
} from '../../data/economy/customization-catalog.js';

import { sanitizeVehiclePlate, sanitizeVehicleStyle, sanitizeWeaponMods } from '../../persistence/SaveManager.js';

export const IMPOUND_RELEASE_FEE = 350;
export const REMOTE_IMPOUND_TOW_FEE = 250;
export const CUSTOM_PLATE_FEE = 250;
export const VEHICLE_STYLE_FEE = 200;
export const DEFAULT_CUSTOM_PLATE = 'PALM 85';
export const STRIPE_OPTIONS = Object.freeze([
  { id: 'none', label: 'None', hex: null },
  { id: 'cyan', label: 'Twin Cyan', hex: 0x00f0ff },
  { id: 'gold', label: 'Sunset Gold', hex: 0xffb347 },
  { id: 'magenta', label: 'Hot Magenta', hex: 0xff3fa4 },
]);
export const UNDERGLOW_OPTIONS = Object.freeze([
  { id: 'none', label: 'Off', hex: null },
  { id: 'cyan', label: 'Neon Cyan', hex: 0x00f0ff },
  { id: 'magenta', label: 'Hot Magenta', hex: 0xff3fa4 },
  { id: 'amber', label: 'Sunset Amber', hex: 0xffb347 },
  { id: 'emerald', label: 'Bayou Emerald', hex: 0x4ade80 },
]);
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
    this.vehiclePlates = {
      'vehicle.coupe': DEFAULT_CUSTOM_PLATE,
    };
    this.vehicleStyles = {};
    this.weaponMods = {};
    this.dynoRecords = {};

    // Owned safehouses
    this.ownedSafehouses = [];

    // Owned & equipped outfits (property wardrobe)
    this.ownedOutfits = ['outfit.default', 'outfit.jacket'];
    this.activeOutfit = 'outfit.default';

    // Reputation by faction id
    this.reputation = {};
    this._shopDiscountResolver = null;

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

  grantVehicle(vehicleId) {
    if (!vehicleId || typeof vehicleId !== 'string') return { success: false, reason: 'invalid' };
    if (this.ownsVehicle(vehicleId)) return { success: true, alreadyOwned: true };
    const def = getVehicleDef(vehicleId);
    this.ownedVehicles[vehicleId] = {
      health: def.health || 100,
      paintId: null,
      upgrades: {},
      stored: false,
      impounded: false,
    };
    return { success: true, alreadyOwned: false, vehicleId };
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

  remoteImpoundRelease(vehicleId, fee = REMOTE_IMPOUND_TOW_FEE) {
    return this.releaseImpound(vehicleId, fee);
  }

  getVehiclePlate(vehicleId) {
    return this.vehiclePlates[vehicleId] || DEFAULT_CUSTOM_PLATE;
  }

  setVehiclePlate(vehicleId, rawPlate, cost = CUSTOM_PLATE_FEE) {
    if (!this.ownsVehicle(vehicleId)) return { success: false, reason: 'not_owned' };
    const clean = sanitizeVehiclePlate(rawPlate, '');
    if (!clean) return { success: false, reason: 'invalid_plate' };
    if (this.vehiclePlates[vehicleId] === clean) {
      return { success: false, reason: 'unchanged', plate: clean };
    }
    if (cost > 0 && !this.spendCash(cost, `plate:${vehicleId}:${clean}`)) {
      return { success: false, reason: 'insufficient_funds', cost };
    }
    this.vehiclePlates[vehicleId] = clean;
    eventBus.emit('plate:customized', { vehicleId, plate: clean, cost });
    return { success: true, plate: clean, cost };
  }

  getVehicleStyle(vehicleId) {
    return sanitizeVehicleStyle(this.vehicleStyles[vehicleId]);
  }

  ownsVehicleStylePart(vehicleId, field, valueId) {
    if (valueId === 'none' || valueId === 'gloss' || valueId === 'stock' || valueId === 'clear') return true;
    const style = this.getVehicleStyle(vehicleId);
    if (style[field] === valueId) return true;
    const list = style.ownedParts?.[field];
    return Array.isArray(list) && list.includes(valueId);
  }

  getVehicleStylePartCost(vehicleId, field, valueId, fallbackCost = VEHICLE_STYLE_FEE) {
    if (this.ownsVehicleStylePart(vehicleId, field, valueId)) return 0;
    let base = fallbackCost;
    if (field === 'paintFinish') base = getPaintFinishDef(valueId).cost;
    else if (field === 'rimStyle') base = getRimStyleDef(valueId).cost;
    else if (field === 'spoilerStyle') base = getSpoilerStyleDef(valueId).cost;
    else if (field === 'windowTint') base = getWindowTintDef(valueId).cost;
    else if (field === 'hornTone') base = getHornToneDef(valueId).cost;
    return base > 0 ? this.getDiscountedShopPrice(base) : 0;
  }

  setVehicleStyle(vehicleId, patch = {}, cost = VEHICLE_STYLE_FEE) {
    if (!this.ownsVehicle(vehicleId)) return { success: false, reason: 'not_owned' };
    const current = this.getVehicleStyle(vehicleId);
    const ownedParts = {
      stripeId: [...(current.ownedParts?.stripeId || [])],
      underglowId: [...(current.ownedParts?.underglowId || [])],
      paintFinish: [...(current.ownedParts?.paintFinish || [])],
      rimStyle: [...(current.ownedParts?.rimStyle || [])],
      spoilerStyle: [...(current.ownedParts?.spoilerStyle || [])],
      windowTint: [...(current.ownedParts?.windowTint || [])],
      hornTone: [...(current.ownedParts?.hornTone || [])],
    };
    const next = sanitizeVehicleStyle({
      stripeId: patch.stripeId !== undefined ? patch.stripeId : current.stripeId,
      underglowId: patch.underglowId !== undefined ? patch.underglowId : current.underglowId,
      paintFinish: patch.paintFinish !== undefined ? patch.paintFinish : current.paintFinish,
      rimStyle: patch.rimStyle !== undefined ? patch.rimStyle : current.rimStyle,
      spoilerStyle: patch.spoilerStyle !== undefined ? patch.spoilerStyle : current.spoilerStyle,
      windowTint: patch.windowTint !== undefined ? patch.windowTint : current.windowTint,
      hornTone: patch.hornTone !== undefined ? patch.hornTone : current.hornTone,
      ownedParts,
    });
    const styleFields = ['stripeId', 'underglowId', 'paintFinish', 'rimStyle', 'spoilerStyle', 'windowTint', 'hornTone'];
    const changedFields = styleFields.filter((f) => next[f] !== current[f]);
    if (changedFields.length === 0) {
      return { success: false, reason: 'unchanged', style: current };
    }
    let charge = 0;
    for (const f of changedFields) {
      charge += this.getVehicleStylePartCost(vehicleId, f, next[f], cost);
    }
    if (charge > 0 && !this.spendCash(charge, `style:${vehicleId}:${changedFields.join(',')}`)) {
      return { success: false, reason: 'insufficient_funds', cost: charge };
    }
    for (const f of changedFields) {
      const val = next[f];
      if (!['none', 'gloss', 'stock', 'clear'].includes(val)) {
        if (!next.ownedParts[f]) next.ownedParts[f] = [];
        if (!next.ownedParts[f].includes(val)) next.ownedParts[f].push(val);
      }
    }
    this.vehicleStyles[vehicleId] = next;
    eventBus.emit('vehicle:styled', {
      vehicleId,
      stripeId: next.stripeId,
      underglowId: next.underglowId,
      paintFinish: next.paintFinish,
      rimStyle: next.rimStyle,
      spoilerStyle: next.spoilerStyle,
      windowTint: next.windowTint,
      hornTone: next.hornTone,
      cost: charge,
    });
    return { success: true, style: next, cost: charge };
  }

  getWeaponMod(weaponId) {
    return this.weaponMods[weaponId]
      ? sanitizeWeaponMod(this.weaponMods[weaponId])
      : createDefaultWeaponMod();
  }

  getWeaponSkinCost(weaponId, skinId) {
    const mod = this.getWeaponMod(weaponId);
    if (mod.ownedSkins.includes(skinId) || skinId === 'factory') return 0;
    const def = getWeaponSkinDef(skinId);
    return def.cost > 0 ? this.getDiscountedShopPrice(def.cost) : 0;
  }

  getWeaponAttachmentCost(weaponId, attachmentId) {
    const mod = this.getWeaponMod(weaponId);
    if (mod.attachments[attachmentId]) return 0;
    const def = getWeaponAttachmentDef(attachmentId);
    return def && def.cost > 0 ? this.getDiscountedShopPrice(def.cost) : 0;
  }

  setWeaponSkin(weaponId, skinId) {
    const def = getWeaponSkinDef(skinId);
    const mod = this.getWeaponMod(weaponId);
    if (mod.skinId === def.id) {
      return { success: false, reason: 'unchanged', mod };
    }
    const charge = this.getWeaponSkinCost(weaponId, def.id);
    if (charge > 0 && !this.spendCash(charge, `weapon-skin:${weaponId}:${def.id}`)) {
      return { success: false, reason: 'insufficient_funds', cost: charge };
    }
    mod.skinId = def.id;
    if (!mod.ownedSkins.includes(def.id)) mod.ownedSkins.push(def.id);
    this.weaponMods[weaponId] = mod;
    eventBus.emit('weapon:customized', { weaponId, skinId: mod.skinId, cost: charge });
    return { success: true, mod, cost: charge };
  }

  buyWeaponAttachment(weaponId, attachmentId) {
    const def = getWeaponAttachmentDef(attachmentId);
    if (!def) return { success: false, reason: 'invalid_attachment' };
    const mod = this.getWeaponMod(weaponId);
    if (mod.attachments[attachmentId]) {
      return { success: false, reason: 'already_owned', mod };
    }
    const charge = this.getWeaponAttachmentCost(weaponId, attachmentId);
    if (charge > 0 && !this.spendCash(charge, `weapon-mod:${weaponId}:${attachmentId}`)) {
      return { success: false, reason: 'insufficient_funds', cost: charge };
    }
    mod.attachments[attachmentId] = true;
    this.weaponMods[weaponId] = mod;
    eventBus.emit('weapon:customized', { weaponId, skinId: mod.skinId, attachmentId, cost: charge });
    return { success: true, mod, cost: charge };
  }

  getDynoRecord(vehicleId) {
    return this.dynoRecords[vehicleId] || null;
  }

  recordDynoRun(vehicleId, quarterMileSec, zeroSixtySec = null, bonusAmount = 350) {
    if (!Number.isFinite(quarterMileSec) || quarterMileSec <= 0) {
      return { recorded: false, isNewRecord: false, bonus: 0 };
    }
    const cleanQm = Number(quarterMileSec.toFixed(2));
    const cleanZs = Number.isFinite(zeroSixtySec) && zeroSixtySec > 0 ? Number(zeroSixtySec.toFixed(2)) : null;
    const prev = this.dynoRecords[vehicleId];
    const isNewRecord = !prev || cleanQm < prev.bestQuarterMileSec;
    this.dynoRecords[vehicleId] = {
      bestQuarterMileSec: prev ? Math.min(prev.bestQuarterMileSec, cleanQm) : cleanQm,
      bestZeroSixtySec: prev?.bestZeroSixtySec && cleanZs
        ? Math.min(prev.bestZeroSixtySec, cleanZs)
        : (cleanZs ?? prev?.bestZeroSixtySec ?? null),
    };
    let bonus = 0;
    if (isNewRecord && bonusAmount > 0) {
      const rewardRes = this.rewardOnce(`dyno-first:${vehicleId}`, bonusAmount, { reason: `dyno:${vehicleId}` });
      if (rewardRes.granted) bonus = rewardRes.amount;
    }
    eventBus.emit('dyno:completed', {
      vehicleId,
      quarterMileSec: cleanQm,
      zeroSixtySec: cleanZs ?? 0,
      isNewRecord,
      bonus,
    });
    return {
      recorded: true,
      isNewRecord,
      bonus,
      record: this.dynoRecords[vehicleId],
    };
  }

  // ---- Paint ----
  ownsPaint(vehicleId, paintId) {
    const v = this.ownedVehicles[vehicleId];
    if (!v) return false;
    if (v.paintId === paintId) return true;
    const color = getPaintColor(vehicleId, paintId);
    return color ? color.owned : false;
  }

  setShopDiscountResolver(fn) {
    this._shopDiscountResolver = typeof fn === 'function' ? fn : null;
  }

  getShopDiscountPct() {
    if (!this._shopDiscountResolver) return 0;
    const pct = Number(this._shopDiscountResolver()) || 0;
    return Math.max(0, Math.min(50, pct));
  }

  getDiscountedShopPrice(baseCost) {
    const cost = Math.max(0, Math.round(Number(baseCost) || 0));
    const pct = this.getShopDiscountPct();
    if (cost === 0 || pct === 0) return cost;
    return Math.max(1, Math.round(cost * (1 - pct / 100)));
  }

  buyPaint(vehicleId, paintId) {
    const color = getPaintColor(vehicleId, paintId);
    if (!color) return { success: false, reason: 'not_found' };
    const v = this.ownedVehicles[vehicleId];
    if (v && v.paintId === paintId) return { success: false, reason: 'already_owned' };
    const finalCost = color.owned ? 0 : this.getDiscountedShopPrice(color.cost);
    if (!color.owned && finalCost > 0 && !this.spendCash(finalCost, `paint:${vehicleId}:${paintId}`)) {
      return { success: false, reason: 'insufficient_funds' };
    }
    if (!this.ownedVehicles[vehicleId]) {
      this.ownedVehicles[vehicleId] = { health: getVehicleDef(vehicleId).health || 100, paintId: null, upgrades: {}, stored: false, impounded: false };
    }
    this.ownedVehicles[vehicleId].paintId = paintId;
    return { success: true, cost: finalCost };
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
    const finalCost = this.getDiscountedShopPrice(upgrade.cost);
    if (!this.spendCash(finalCost, `upgrade:${vehicleId}:${upgradeType}:${level}`)) return { success: false, reason: 'insufficient_funds' };
    if (!this.ownedVehicles[vehicleId]) {
      this.ownedVehicles[vehicleId] = { health: getVehicleDef(vehicleId).health || 100, paintId: null, upgrades: {}, stored: false, impounded: false };
    }
    if (!this.ownedVehicles[vehicleId].upgrades) this.ownedVehicles[vehicleId].upgrades = {};
    this.ownedVehicles[vehicleId].upgrades[upgradeType] = level;
    return { success: true, cost: finalCost, upgrade };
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
      vehiclePlates: { ...this.vehiclePlates },
      vehicleStyles: { ...this.vehicleStyles },
      weaponMods: { ...this.weaponMods },
      dynoRecords: { ...this.dynoRecords },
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
    if (data.vehiclePlates && typeof data.vehiclePlates === 'object') {
      const plates = {};
      for (const [id, plate] of Object.entries(data.vehiclePlates)) {
        const clean = sanitizeVehiclePlate(plate, '');
        if (clean) plates[id] = clean;
      }
      this.vehiclePlates = { 'vehicle.coupe': DEFAULT_CUSTOM_PLATE, ...plates };
    }
    if (data.vehicleStyles && typeof data.vehicleStyles === 'object') {
      const styles = {};
      for (const [id, st] of Object.entries(data.vehicleStyles)) {
        styles[id] = sanitizeVehicleStyle(st);
      }
      this.vehicleStyles = styles;
    }
    if (data.weaponMods && typeof data.weaponMods === 'object') {
      this.weaponMods = sanitizeWeaponMods(data.weaponMods);
    }
    if (data.dynoRecords && typeof data.dynoRecords === 'object') {
      const recs = {};
      for (const [id, rec] of Object.entries(data.dynoRecords)) {
        if (!rec || typeof rec !== 'object') continue;
        const qm = Number(rec.bestQuarterMileSec);
        const zs = Number(rec.bestZeroSixtySec);
        if (Number.isFinite(qm) && qm > 0) {
          recs[id] = {
            bestQuarterMileSec: qm,
            bestZeroSixtySec: Number.isFinite(zs) && zs > 0 ? zs : null,
          };
        }
      }
      this.dynoRecords = recs;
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
