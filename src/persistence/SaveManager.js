import { clampSavePosition } from './save-bounds.js';
import {
  VALID_PAINT_FINISH_IDS,
  VALID_RIM_STYLE_IDS,
  VALID_SPOILER_STYLE_IDS,
  VALID_WINDOW_TINT_IDS,
  VALID_HORN_TONE_IDS,
  sanitizeWeaponMod,
  sanitizeCharacterStyle,
  sanitizeBoatStyle,
} from '../data/economy/customization-catalog.js';
import { sanitizeCareerStats, sanitizeMedals } from '../gameplay/CareerSystem.js';
import { sanitizeSafehouseDecor } from '../data/economy/safehouse-decor-catalog.js';

export const CURRENT_SAVE_SCHEMA_VERSION = 3;
export const SAVE_SLOTS = Object.freeze(['autosave', 'slot1', 'slot2', 'slot3']);

// FIXME(storage): see agent.md §9 — Legacy 'solara-bay-*' IndexedDB/localStorage keys retained intentionally for backward compatibility.
const DB_NAME = 'solara-bay-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const MIGRATED_FLAG_KEY = 'solara-bay-idb-migrated-v1';
const ACTIVE_SLOT_FLAG_KEY = 'solara-bay-active-slot-v1';
const MAX_IMPORT_JSON_BYTES = 512 * 1024;
const VALID_DIFFICULTIES = new Set(['easy', 'normal', 'hard']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripDangerousKeys(value, depth = 0) {
  if (depth > 8 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  const clean = {};
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys(value[key], depth + 1);
  }
  return clean;
}

const clampNum = (val, min, max, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

export function readClientPref(key, fallback = null) {
  if (typeof key !== 'string' || !key) return fallback;
  try {
    if (typeof localStorage !== 'undefined') {
      const val = localStorage.getItem(key);
      return val !== null ? val : fallback;
    }
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

export function writeClientPref(key, value) {
  if (typeof key !== 'string' || !key) return false;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, String(value));
      return true;
    }
  } catch {
    // Ignore storage write errors
  }
  return false;
}

export function removeClientPref(key) {
  if (typeof key !== 'string' || !key) return false;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
      return true;
    }
  } catch {
    // Ignore storage removal errors
  }
  return false;
}

export function readJsonPref(key, fallback = null) {
  const raw = readClientPref(key, null);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJsonPref(key, value) {
  try {
    return writeClientPref(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

function sanitizeStringArray(arr, maxItems = 64, maxLen = 64, fallback = []) {
  if (!Array.isArray(arr)) return [...fallback];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < arr.length && out.length < maxItems; i++) {
    const item = arr[i];
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, maxLen);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function sanitizeOwnedVehicles(rawMap) {
  const out = {};
  if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
    for (const [id, rec] of Object.entries(rawMap)) {
      if (typeof id !== 'string' || id.length > 64 || !rec || typeof rec !== 'object') continue;
      const upgrades = {};
      if (rec.upgrades && typeof rec.upgrades === 'object') {
        for (const [uType, lvl] of Object.entries(rec.upgrades)) {
          if (typeof uType === 'string' && uType.length <= 32) {
            upgrades[uType] = clampNum(lvl, 0, 5, 0);
          }
        }
      }
      out[id] = {
        health: clampNum(rec.health, 0, 200, 100),
        paintId: typeof rec.paintId === 'string' && rec.paintId.length <= 32 ? rec.paintId : null,
        upgrades,
        stored: Boolean(rec.stored),
        impounded: Boolean(rec.impounded),
      };
    }
  }
  if (!out['vehicle.coupe']) {
    out['vehicle.coupe'] = { health: 100, paintId: 'red', upgrades: {}, stored: false, impounded: false };
  }
  return out;
}

function sanitizeWeaponAmmo(rawAmmo) {
  const out = {};
  if (!rawAmmo || typeof rawAmmo !== 'object' || Array.isArray(rawAmmo)) return out;
  for (const [id, rec] of Object.entries(rawAmmo)) {
    if (typeof id !== 'string' || id.length > 64 || !rec || typeof rec !== 'object') continue;
    out[id] = {
      mag: Math.floor(clampNum(rec.mag, 0, 120, 0)),
      reserve: Math.floor(clampNum(rec.reserve, 0, 600, 0)),
    };
  }
  return out;
}

function sanitizeBooleanMap(rawMap, maxKeys = 128) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(rawMap)) {
    if (count >= maxKeys) break;
    if (typeof k !== 'string' || !k || k.length > 64) continue;
    out[k] = Boolean(v);
    count++;
  }
  return out;
}

function sanitizeMoneyLedger(rawLedger) {
  if (!Array.isArray(rawLedger)) return [];
  const out = [];
  for (let i = Math.max(0, rawLedger.length - 100); i < rawLedger.length; i++) {
    const entry = rawLedger[i];
    if (!entry || typeof entry !== 'object') continue;
    const delta = clampNum(entry.delta, -999999999, 999999999, 0);
    const balance = clampNum(entry.balance, 0, 999999999, 0);
    out.push({
      id: typeof entry.id === 'string' ? entry.id.slice(0, 64) : `tx.${i}`,
      ts: clampNum(entry.ts, 0, 9999999999999, 0),
      delta,
      balance,
      reason: typeof entry.reason === 'string' ? entry.reason.slice(0, 64) : 'adjustment',
      key: typeof entry.key === 'string' ? entry.key.slice(0, 80) : null,
    });
  }
  return out;
}

function sanitizeActivityRecords(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  for (const [id, rec] of Object.entries(rawMap)) {
    if (count >= 48) break;
    if (typeof id !== 'string' || !id || id.length > 64 || !rec || typeof rec !== 'object') continue;
    out[id] = {
      completions: Math.floor(clampNum(rec.completions, 0, 9999, 0)),
      bestTime: rec.bestTime === null || rec.bestTime === undefined ? null : clampNum(rec.bestTime, 0.1, 3600, null),
      bestRank: typeof rec.bestRank === 'string' && rec.bestRank.length <= 4 ? rec.bestRank : null,
      lastPlayedAt: typeof rec.lastPlayedAt === 'string' ? rec.lastPlayedAt.slice(0, 40) : null,
    };
    count++;
  }
  return out;
}

function sanitizeKeybindings(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  for (const [action, code] of Object.entries(rawMap)) {
    if (count >= 32) break;
    if (typeof action !== 'string' || typeof code !== 'string') continue;
    if (action.length > 32 || code.length > 32) continue;
    out[action.trim()] = code.trim();
    count++;
  }
  return out;
}

function sanitizeSlotId(slotId) {
  return SAVE_SLOTS.includes(slotId) ? slotId : 'autosave';
}

function sanitizeEmpireState(raw) {
  const safe = { daysElapsed: 0, fronts: {} };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return safe;
  safe.daysElapsed = Math.floor(clampNum(raw.daysElapsed, 0, 99999, 0));
  if (raw.fronts && typeof raw.fronts === 'object' && !Array.isArray(raw.fronts)) {
    let count = 0;
    for (const [id, st] of Object.entries(raw.fronts)) {
      if (count >= 24 || typeof id !== 'string' || !id || id.length > 64 || !st || typeof st !== 'object') continue;
      safe.fronts[id] = {
        owned: Boolean(st.owned),
        tier: Math.floor(clampNum(st.tier, 1, 3, 1)),
        vaultCash: Math.floor(clampNum(st.vaultCash, 0, 999999, 0)),
        totalCollected: Math.floor(clampNum(st.totalCollected, 0, 99999999, 0)),
        completedAssetMissions: sanitizeStringArray(st.completedAssetMissions, 16, 64),
      };
      count++;
    }
  }
  return safe;
}

function sanitizeMiniGameRecords(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { arcadeHighScore: 0, rangeBestScore: 0, rcBestTime: null, blackjackProfit: 0, plays: 0 };
  }
  return {
    arcadeHighScore: Math.floor(clampNum(raw.arcadeHighScore, 0, 9999999, 0)),
    rangeBestScore: Math.floor(clampNum(raw.rangeBestScore, 0, 9999999, 0)),
    rcBestTime: raw.rcBestTime === null || raw.rcBestTime === undefined
      ? null
      : clampNum(raw.rcBestTime, 0.1, 3600, null),
    blackjackProfit: Math.floor(clampNum(raw.blackjackProfit, -9999999, 9999999, 0)),
    plays: Math.floor(clampNum(raw.plays, 0, 999999, 0)),
  };
}

export const VALID_STRIPE_IDS = Object.freeze(['none', 'cyan', 'gold', 'magenta']);
export const VALID_UNDERGLOW_IDS = Object.freeze(['none', 'cyan', 'magenta', 'amber', 'emerald']);

function sanitizeOwnedPartsMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const allowMap = {
    stripeId: VALID_STRIPE_IDS,
    underglowId: VALID_UNDERGLOW_IDS,
    paintFinish: VALID_PAINT_FINISH_IDS,
    rimStyle: VALID_RIM_STYLE_IDS,
    spoilerStyle: VALID_SPOILER_STYLE_IDS,
    windowTint: VALID_WINDOW_TINT_IDS,
    hornTone: VALID_HORN_TONE_IDS,
  };
  for (const [key, validList] of Object.entries(allowMap)) {
    const arr = raw[key];
    if (!Array.isArray(arr)) continue;
    out[key] = [...new Set(arr.filter((v) => typeof v === 'string' && validList.includes(v)))];
  }
  return out;
}

export function sanitizeVehicleStyle(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      stripeId: 'none',
      underglowId: 'none',
      paintFinish: 'gloss',
      rimStyle: 'stock',
      spoilerStyle: 'none',
      windowTint: 'clear',
      hornTone: 'stock',
      ownedParts: {},
    };
  }
  const stripeId = VALID_STRIPE_IDS.includes(raw.stripeId) ? raw.stripeId : 'none';
  const underglowId = VALID_UNDERGLOW_IDS.includes(raw.underglowId) ? raw.underglowId : 'none';
  const paintFinish = VALID_PAINT_FINISH_IDS.includes(raw.paintFinish) ? raw.paintFinish : 'gloss';
  const rimStyle = VALID_RIM_STYLE_IDS.includes(raw.rimStyle) ? raw.rimStyle : 'stock';
  const spoilerStyle = VALID_SPOILER_STYLE_IDS.includes(raw.spoilerStyle) ? raw.spoilerStyle : 'none';
  const windowTint = VALID_WINDOW_TINT_IDS.includes(raw.windowTint) ? raw.windowTint : 'clear';
  const hornTone = VALID_HORN_TONE_IDS.includes(raw.hornTone) ? raw.hornTone : 'stock';
  return {
    stripeId,
    underglowId,
    paintFinish,
    rimStyle,
    spoilerStyle,
    windowTint,
    hornTone,
    ownedParts: sanitizeOwnedPartsMap(raw.ownedParts),
  };
}

export function sanitizeVehicleStyles(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  for (const [vehicleId, style] of Object.entries(rawMap)) {
    if (count >= 24 || typeof vehicleId !== 'string' || !vehicleId || vehicleId.length > 64) continue;
    out[vehicleId] = sanitizeVehicleStyle(style);
    count++;
  }
  return out;
}

export function sanitizeWeaponMods(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  for (const [weaponId, mod] of Object.entries(rawMap)) {
    if (count >= 32 || typeof weaponId !== 'string' || !weaponId || weaponId.length > 64) continue;
    out[weaponId] = sanitizeWeaponMod(mod);
    count++;
  }
  return out;
}

export function sanitizeVehiclePlate(rawPlate, fallback = 'PALM 85') {
  if (typeof rawPlate !== 'string') return fallback;
  const cleaned = rawPlate
    .toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '')
    .trim()
    .slice(0, 7);
  return cleaned || fallback;
}

function sanitizeVehiclePlates(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  for (const [vehicleId, plate] of Object.entries(rawMap)) {
    if (count >= 24 || typeof vehicleId !== 'string' || !vehicleId || vehicleId.length > 64) continue;
    const clean = sanitizeVehiclePlate(plate, '');
    if (clean) {
      out[vehicleId] = clean;
      count++;
    }
  }
  return out;
}

function sanitizeDynoRecords(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  for (const [vehicleId, rec] of Object.entries(rawMap)) {
    if (count >= 24 || typeof vehicleId !== 'string' || !vehicleId || vehicleId.length > 64) continue;
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
    const qm = Number(rec.bestQuarterMileSec);
    const zs = Number(rec.bestZeroSixtySec);
    if (!Number.isFinite(qm) || qm <= 0) continue;
    out[vehicleId] = {
      bestQuarterMileSec: clampNum(qm, 1.0, 180.0, 20.0),
      bestZeroSixtySec: Number.isFinite(zs) && zs > 0 ? clampNum(zs, 0.5, 60.0, 6.0) : null,
    };
    count++;
  }
  return out;
}

export function migrateSaveData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const cleanRaw = stripDangerousKeys(raw);
  const sourceVersion = clampNum(cleanRaw.schemaVersion, 1, 10, 1);
  const migrated = { ...cleanRaw };
  if (sourceVersion < 2) {
    migrated.ownedVehicles = sanitizeOwnedVehicles(raw.ownedVehicles);
    migrated.activeVehicleId = typeof raw.activeVehicleId === 'string' ? raw.activeVehicleId : 'vehicle.coupe';
    migrated.radioStation = typeof raw.radioStation === 'string' ? raw.radioStation : 'none';
  }
  if (sourceVersion < 3) {
    migrated.difficulty = VALID_DIFFICULTIES.has(raw.difficulty) ? raw.difficulty : 'normal';
    migrated.storyFlags = sanitizeBooleanMap(raw.storyFlags);
    migrated.rewardOnceKeys = sanitizeStringArray(raw.rewardOnceKeys, 256, 80);
    migrated.moneyLedger = sanitizeMoneyLedger(raw.moneyLedger);
    migrated.collectedPickups = sanitizeStringArray(raw.collectedPickups, 128, 64);
    migrated.activityRecords = sanitizeActivityRecords(raw.activityRecords);
    migrated.unlockedDistricts = sanitizeStringArray(raw.unlockedDistricts, 16, 64);
    migrated.keybindings = sanitizeKeybindings(raw.keybindings);
    migrated.gamepadSettings = {
      deadzone: clampNum(raw.gamepadSettings?.deadzone, 0.05, 0.4, 0.16),
      sensitivity: clampNum(raw.gamepadSettings?.sensitivity, 0.25, 2.5, 1.0),
    };
  }
  migrated.discoveredLocations = sanitizeStringArray(raw.discoveredLocations, 64, 64, ['safehouse.marina-loft', 'garage.main']);
  migrated.seenCombatTips = sanitizeStringArray(raw.seenCombatTips, 32, 64);
  migrated.adsMode = raw.adsMode === 'toggle' ? 'toggle' : 'hold';
  migrated.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
  return migrated;
}

export function validateSaveData(raw) {
  const migrated = migrateSaveData(raw);
  if (!migrated) return null;

  const completedMissions = sanitizeStringArray(migrated.completedMissions, 64, 64);
  const ownedWeapons = sanitizeStringArray(migrated.ownedWeapons, 16, 64, ['weapon.bare-hands']);
  if (ownedWeapons.length === 0) ownedWeapons.push('weapon.bare-hands');

  const ownedOutfits = sanitizeStringArray(migrated.ownedOutfits, 16, 64, ['outfit.default', 'outfit.jacket']);
  const playerOutfit = typeof migrated.playerOutfit === 'string' && migrated.playerOutfit.length <= 64
    ? migrated.playerOutfit
    : (typeof migrated.outfitId === 'string' && migrated.outfitId.length <= 64 ? migrated.outfitId : 'outfit.default');

  const ownedVehicles = sanitizeOwnedVehicles(migrated.ownedVehicles);
  const activeVehicleId = typeof migrated.activeVehicleId === 'string' && ownedVehicles[migrated.activeVehicleId]
    ? migrated.activeVehicleId
    : 'vehicle.coupe';

  const clampedPos = clampSavePosition(migrated.x, migrated.z);
  return {
    ...migrated,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    cash: clampNum(migrated.cash, 0, 999999999, 2450),
    health: clampNum(migrated.health, 1, 100, 100),
    armor: clampNum(migrated.armor, 0, 100, 0),
    x: clampedPos.x,
    z: clampedPos.z,
    yaw: Number.isFinite(migrated.yaw) ? migrated.yaw : 0,
    completed: clampNum(migrated.completed, 0, 999, 0),
    completedMissions,
    ownedWeapons,
    ownedOutfits,
    playerOutfit,
    ownedVehicles,
    activeVehicleId,
    radioStation: typeof migrated.radioStation === 'string' && migrated.radioStation.length <= 48 ? migrated.radioStation : 'none',
    audioMix: migrated.audioMix && typeof migrated.audioMix === 'object' ? migrated.audioMix : null,
    cameraVehicleDistance: clampNum(migrated.cameraVehicleDistance, 0.75, 1.4, 1.0),
    cameraAimSensitivity: clampNum(migrated.cameraAimSensitivity, 0.25, 2.0, 0.75),
    combatVisualIntensity: clampNum(migrated.combatVisualIntensity, 0.2, 1.5, 1.0),
    equippedWeapon: typeof migrated.equippedWeapon === 'string' && migrated.equippedWeapon.length <= 64 ? migrated.equippedWeapon : 'weapon.bare-hands',
    weaponAmmo: sanitizeWeaponAmmo(migrated.weaponAmmo),
    difficulty: VALID_DIFFICULTIES.has(migrated.difficulty) ? migrated.difficulty : 'normal',
    storyFlags: sanitizeBooleanMap(migrated.storyFlags),
    rewardOnceKeys: sanitizeStringArray(migrated.rewardOnceKeys, 256, 80),
    moneyLedger: sanitizeMoneyLedger(migrated.moneyLedger),
    collectedPickups: sanitizeStringArray(migrated.collectedPickups, 128, 64),
    activityRecords: sanitizeActivityRecords(migrated.activityRecords),
    unlockedDistricts: sanitizeStringArray(migrated.unlockedDistricts, 16, 64),
    discoveredLocations: sanitizeStringArray(migrated.discoveredLocations, 64, 64, ['safehouse.marina-loft', 'garage.main']),
    seenCombatTips: sanitizeStringArray(migrated.seenCombatTips, 32, 64),
    adsMode: migrated.adsMode === 'toggle' ? 'toggle' : 'hold',
    empireState: sanitizeEmpireState(migrated.empireState),
    miniGameRecords: sanitizeMiniGameRecords(migrated.miniGameRecords),
    vehiclePlates: sanitizeVehiclePlates(migrated.vehiclePlates),
    vehicleStyles: sanitizeVehicleStyles(migrated.vehicleStyles),
    weaponMods: sanitizeWeaponMods(migrated.weaponMods),
    characterStyle: sanitizeCharacterStyle(migrated.characterStyle),
    boatStyle: sanitizeBoatStyle(migrated.boatStyle),
    careerStats: sanitizeCareerStats(migrated.careerStats),
    medals: sanitizeMedals(migrated.medals),
    safehouseDecor: sanitizeSafehouseDecor(migrated.safehouseDecor),
    dynoRecords: sanitizeDynoRecords(migrated.dynoRecords),
    onboardingSeen: Boolean(migrated.onboardingSeen),
    bribeCooldownUntil: clampNum(migrated.bribeCooldownUntil, 0, 9999999999999, 0),
    stuntJumps: sanitizeStringArray(migrated.stuntJumps, 32, 64),
    retroFilter: ['full', 'subtle', 'off'].includes(migrated.retroFilter) ? migrated.retroFilter : 'full',
    keybindings: sanitizeKeybindings(migrated.keybindings),
    gamepadSettings: {
      deadzone: clampNum(migrated.gamepadSettings?.deadzone, 0.05, 0.4, 0.16),
      sensitivity: clampNum(migrated.gamepadSettings?.sensitivity, 0.25, 2.5, 1.0),
    },
    savedAt: typeof migrated.savedAt === 'string' ? migrated.savedAt.slice(0, 40) : new Date().toISOString(),
    slotId: sanitizeSlotId(migrated.slotId),
  };
}

class MemoryKVBackend {
  constructor() {
    this.map = new Map();
  }
  async get(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  async set(key, value) {
    this.map.set(key, value);
  }
  async remove(key) {
    this.map.delete(key);
  }
}

class IndexedDBBackend {
  constructor(dbName = DB_NAME, storeName = STORE_NAME) {
    this.dbName = dbName;
    this.storeName = storeName;
    this._dbPromise = null;
  }

  _open() {
    if (this._dbPromise) return this._dbPromise;
    this._dbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(this.dbName, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(this.storeName)) {
            db.createObjectStore(this.storeName);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      } catch (err) {
        reject(err);
      }
    });
    return this._dbPromise;
  }

  async get(key) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readonly');
      const req = tx.objectStore(this.storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error || new Error('IndexedDB get failed'));
    });
  }

  async set(key, value) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      tx.objectStore(this.storeName).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB put failed'));
    });
  }

  async remove(key) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      tx.objectStore(this.storeName).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB delete failed'));
    });
  }
}

export class SaveManager {
  constructor(storageKey = 'solara-bay-save-v1', options = {}) {
    this.storageKey = storageKey;
    this.backupKey = `${storageKey}-bak`;
    this.enabled = true;
    this.activeSlot = 'autosave';
    this._fragileLocks = new Map();
    this._cache = Object.create(null);
    this._metaCache = Object.create(null);
    this._pendingWrites = Promise.resolve();

    const useIdb = options.useIndexedDB !== false && typeof indexedDB !== 'undefined';
    this._backend = useIdb ? new IndexedDBBackend() : new MemoryKVBackend();
    this._isMemoryBackend = !useIdb;
    this._initialized = false;

    try {
      if (typeof localStorage !== 'undefined') {
        const storedSlot = localStorage.getItem(ACTIVE_SLOT_FLAG_KEY);
        if (storedSlot && SAVE_SLOTS.includes(storedSlot)) {
          this.activeSlot = storedSlot;
        }
      }
    } catch {}
  }

  _slotKey(slotId, part) {
    return `${this.storageKey}:${sanitizeSlotId(slotId)}:${part}`;
  }

  getActiveSlot() {
    return this.activeSlot;
  }

  setActiveSlot(slotId) {
    const clean = sanitizeSlotId(slotId);
    this.activeSlot = clean;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ACTIVE_SLOT_FLAG_KEY, clean);
      }
    } catch {}
    return clean;
  }

  // ---- Fragile Transition Autosave Lock ----
  beginFragileTransition(reason = 'transition') {
    const count = this._fragileLocks.get(reason) || 0;
    this._fragileLocks.set(reason, count + 1);
  }

  endFragileTransition(reason = 'transition') {
    const count = this._fragileLocks.get(reason) || 0;
    if (count <= 1) this._fragileLocks.delete(reason);
    else this._fragileLocks.set(reason, count - 1);
  }

  clearFragileTransitions() {
    this._fragileLocks.clear();
  }

  canAutosave() {
    return this._fragileLocks.size === 0;
  }

  getFragileLockReasons() {
    return Array.from(this._fragileLocks.keys());
  }

  async init() {
    if (this._initialized) return;
    this._initialized = true;
    try {
      await this._migrateFromLocalStorage();
      for (const slotId of SAVE_SLOTS) {
        const loaded = await this.loadSlotAsync(slotId);
        if (loaded) this._cache[slotId] = loaded;
        const meta = await this._backend.get(this._slotKey(slotId, 'meta'));
        if (meta) this._metaCache[slotId] = meta;
      }
    } catch (err) {
      console.warn('IndexedDB save init fell back to memory:', err);
      this._backend = new MemoryKVBackend();
      this._isMemoryBackend = true;
    }
  }

  async _migrateFromLocalStorage() {
    if (typeof localStorage === 'undefined') return false;
    try {
      if (localStorage.getItem(MIGRATED_FLAG_KEY) === '1') return false;
      const rawPrimary = localStorage.getItem(this.storageKey);
      const rawBackup = localStorage.getItem(this.backupKey);
      let migratedData = null;
      if (rawPrimary) {
        migratedData = validateSaveData(JSON.parse(rawPrimary));
      }
      if (!migratedData && rawBackup) {
        migratedData = validateSaveData(JSON.parse(rawBackup));
      }
      if (migratedData) {
        await this.saveSlotAsync('autosave', migratedData, { force: true });
        const slot1Existing = await this._backend.get(this._slotKey('slot1', 'primary'));
        if (!slot1Existing) {
          await this.saveSlotAsync('slot1', migratedData, { force: true });
        }
      }
      localStorage.setItem(MIGRATED_FLAG_KEY, '1');
      if (!this._isMemoryBackend) {
        localStorage.removeItem(this.storageKey);
        localStorage.removeItem(this.backupKey);
      }
      return Boolean(migratedData);
    } catch (err) {
      console.warn('Legacy save migration skipped:', err);
      return false;
    }
  }

  async saveSlotAsync(slotId = this.activeSlot, data, { force = false } = {}) {
    const cleanSlot = sanitizeSlotId(slotId);
    if (!force && cleanSlot === 'autosave' && !this.canAutosave()) {
      return false;
    }
    const validated = validateSaveData({ ...data, slotId: cleanSlot, savedAt: new Date().toISOString() });
    if (!validated) return false;

    const writeOp = async () => {
      const primaryKey = this._slotKey(cleanSlot, 'primary');
      const metaKey = this._slotKey(cleanSlot, 'meta');
      const prevPrimary = await this._backend.get(primaryKey);
      const prevMeta = (await this._backend.get(metaKey)) || { backupIndex: 0 };
      const nextBackupIdx = ((prevMeta.backupIndex || 0) + 1) % 2;

      if (prevPrimary) {
        await this._backend.set(this._slotKey(cleanSlot, `backup_${prevMeta.backupIndex || 0}`), prevPrimary);
      }

      const payloadJson = JSON.stringify(validated);
      await this._backend.set(primaryKey, payloadJson);
      const meta = {
        slotId: cleanSlot,
        savedAt: validated.savedAt,
        cash: validated.cash,
        completed: validated.completed,
        difficulty: validated.difficulty,
        schemaVersion: validated.schemaVersion,
        backupIndex: nextBackupIdx,
      };
      await this._backend.set(metaKey, meta);

      this._cache[cleanSlot] = validated;
      this._metaCache[cleanSlot] = meta;
      return true;
    };

    this._pendingWrites = this._pendingWrites.then(writeOp, writeOp);
    try {
      return await this._pendingWrites;
    } catch (err) {
      console.warn('Could not write save slot:', err);
      this.enabled = false;
      return false;
    }
  }

  async loadSlotAsync(slotId = this.activeSlot) {
    const cleanSlot = sanitizeSlotId(slotId);
    const tryParse = (rawStr) => {
      if (!rawStr) return null;
      try {
        const parsed = typeof rawStr === 'string' ? JSON.parse(rawStr) : rawStr;
        return validateSaveData(parsed);
      } catch {
        return null;
      }
    };

    try {
      const primaryRaw = await this._backend.get(this._slotKey(cleanSlot, 'primary'));
      const primary = tryParse(primaryRaw);
      if (primary) {
        this._cache[cleanSlot] = primary;
        return primary;
      }

      // Atomic backup recovery (check both rotating backups)
      const meta = await this._backend.get(this._slotKey(cleanSlot, 'meta'));
      const lastIdx = meta ? ((meta.backupIndex + 1) % 2) : 0;
      const order = [lastIdx, (lastIdx + 1) % 2];
      for (const idx of order) {
        const bakRaw = await this._backend.get(this._slotKey(cleanSlot, `backup_${idx}`));
        const bak = tryParse(bakRaw);
        if (bak) {
          await this._backend.set(this._slotKey(cleanSlot, 'primary'), JSON.stringify(bak));
          this._cache[cleanSlot] = bak;
          return bak;
        }
      }
    } catch (err) {
      console.warn('Failed reading IndexedDB slot:', err);
    }

    return this._cache[cleanSlot] || null;
  }

  async listSlotsAsync() {
    const list = [];
    for (const slotId of SAVE_SLOTS) {
      let meta = this._metaCache[slotId] || null;
      if (!meta) {
        try {
          meta = await this._backend.get(this._slotKey(slotId, 'meta'));
        } catch {}
      }
      const data = meta ? null : await this.loadSlotAsync(slotId);
      list.push({
        slotId,
        label: slotId === 'autosave' ? 'AUTOSAVE' : slotId.toUpperCase().replace('SLOT', 'SLOT '),
        empty: !meta && !data && !this._cache[slotId],
        savedAt: meta?.savedAt || data?.savedAt || this._cache[slotId]?.savedAt || null,
        cash: meta?.cash ?? data?.cash ?? this._cache[slotId]?.cash ?? null,
        completed: meta?.completed ?? data?.completed ?? this._cache[slotId]?.completed ?? 0,
        difficulty: meta?.difficulty || data?.difficulty || this._cache[slotId]?.difficulty || 'normal',
      });
    }
    return list;
  }

  async deleteSlotAsync(slotId) {
    const cleanSlot = sanitizeSlotId(slotId);
    delete this._cache[cleanSlot];
    delete this._metaCache[cleanSlot];
    try {
      await this._backend.remove(this._slotKey(cleanSlot, 'primary'));
      await this._backend.remove(this._slotKey(cleanSlot, 'backup_0'));
      await this._backend.remove(this._slotKey(cleanSlot, 'backup_1'));
      await this._backend.remove(this._slotKey(cleanSlot, 'meta'));
      return true;
    } catch {
      return false;
    }
  }

  autosave(data) {
    if (!this.canAutosave()) return false;
    return this.save(data, { slotId: 'autosave', force: false });
  }

  save(data, { slotId = this.activeSlot, force = true } = {}) {
    const cleanSlot = sanitizeSlotId(slotId);
    if (!force && cleanSlot === 'autosave' && !this.canAutosave()) {
      return false;
    }
    const validated = validateSaveData({ ...data, slotId: cleanSlot, savedAt: new Date().toISOString() });
    if (!validated) return false;
    this._cache[cleanSlot] = validated;
    this._metaCache[cleanSlot] = {
      slotId: cleanSlot,
      savedAt: validated.savedAt,
      cash: validated.cash,
      completed: validated.completed,
      difficulty: validated.difficulty,
      schemaVersion: validated.schemaVersion,
    };
    this.saveSlotAsync(cleanSlot, validated, { force: true }).catch(() => {});

    // Keep synchronous fallback in localStorage only if IndexedDB is unavailable in browser
    if (this._isMemoryBackend && typeof localStorage !== 'undefined') {
      try {
        const existing = localStorage.getItem(this.storageKey);
        if (existing) localStorage.setItem(this.backupKey, existing);
        localStorage.setItem(this.storageKey, JSON.stringify(validated));
      } catch {}
    }
    return true;
  }

  load(slotId = this.activeSlot) {
    const cleanSlot = sanitizeSlotId(slotId);
    if (this._cache[cleanSlot]) return this._cache[cleanSlot];
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = validateSaveData(JSON.parse(raw));
          if (parsed) {
            this._cache[cleanSlot] = parsed;
            return parsed;
          }
        }
        const bak = localStorage.getItem(this.backupKey);
        if (bak) {
          const parsedBak = validateSaveData(JSON.parse(bak));
          if (parsedBak) {
            this._cache[cleanSlot] = parsedBak;
            return parsedBak;
          }
        }
      }
      return null;
    } catch (err) {
      console.warn('Ignoring invalid local save data:', err);
      return null;
    }
  }

  exportJson(slotId = this.activeSlot) {
    const data = this.load(slotId);
    return data ? JSON.stringify(data, null, 2) : null;
  }

  async exportJsonAsync(slotId = this.activeSlot) {
    const data = (await this.loadSlotAsync(slotId)) || this.load(slotId);
    return data ? JSON.stringify(data, null, 2) : null;
  }

  parseAndValidateImport(jsonString) {
    if (typeof jsonString !== 'string' || !jsonString.trim()) return null;
    if (jsonString.length > MAX_IMPORT_JSON_BYTES) return null;
    try {
      const parsed = JSON.parse(jsonString);
      return validateSaveData(stripDangerousKeys(parsed));
    } catch {
      return null;
    }
  }

  importJson(jsonString, slotId = this.activeSlot) {
    const validated = this.parseAndValidateImport(jsonString);
    if (!validated) return false;
    return this.save(validated, { slotId, force: true });
  }

  async importJsonAsync(jsonString, slotId = this.activeSlot) {
    const validated = this.parseAndValidateImport(jsonString);
    if (!validated) return false;
    return this.saveSlotAsync(slotId, validated, { force: true });
  }

  clear(slotId = null) {
    if (slotId) {
      this.deleteSlotAsync(slotId).catch(() => {});
      return;
    }
    for (const s of SAVE_SLOTS) {
      delete this._cache[s];
      delete this._metaCache[s];
      this.deleteSlotAsync(s).catch(() => {});
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(this.storageKey);
        localStorage.removeItem(this.backupKey);
      }
    } catch {}
  }

  readPref(key, fallback = null) { return readClientPref(key, fallback); }
  writePref(key, value) { return writeClientPref(key, value); }
  removePref(key) { return removeClientPref(key); }
  readJsonPref(key, fallback = null) { return readJsonPref(key, fallback); }
  writeJsonPref(key, value) { return writeJsonPref(key, value); }
}

SaveManager.readClientPref = readClientPref;
SaveManager.writeClientPref = writeClientPref;
SaveManager.removeClientPref = removeClientPref;
SaveManager.readJsonPref = readJsonPref;
SaveManager.writeJsonPref = writeJsonPref;
