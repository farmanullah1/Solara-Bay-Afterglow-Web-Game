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
import { clampSavePosition } from './save-bounds.js';

export const CURRENT_SAVE_SCHEMA_VERSION = 3;
export const SAVE_SLOTS: readonly SaveSlotId[] = Object.freeze(['autosave', 'slot1', 'slot2', 'slot3']);

const DB_NAME = 'solara-bay-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const MIGRATED_FLAG_KEY = 'solara-bay-idb-migrated-v1';
const ACTIVE_SLOT_FLAG_KEY = 'solara-bay-active-slot-v1';
const MAX_IMPORT_JSON_BYTES = 512 * 1024;
const VALID_DIFFICULTIES = new Set(['easy', 'normal', 'hard']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

type SaveSlotId = 'autosave' | 'slot1' | 'slot2' | 'slot3';
type Difficulty = 'easy' | 'normal' | 'hard';
type AdsMode = 'toggle' | 'hold';
type RetroFilter = 'full' | 'subtle' | 'off';

interface VehicleOwnedRecord {
  health: number;
  paintId: string | null;
  upgrades: Record<string, number>;
  stored: boolean;
  impounded: boolean;
}

interface WeaponAmmoRecord {
  mag: number;
  reserve: number;
}

interface MoneyLedgerEntry {
  id: string;
  ts: number;
  delta: number;
  balance: number;
  reason: string;
  key: string | null;
}

interface ActivityRecord {
  completions: number;
  bestTime: number | null;
  bestRank: string | null;
  lastPlayedAt: string | null;
}

interface EmpireFront {
  owned: boolean;
  tier: number;
  vaultCash: number;
  totalCollected: number;
  completedAssetMissions: string[];
}

interface EmpireState {
  daysElapsed: number;
  fronts: Record<string, EmpireFront>;
}

interface MiniGameRecords {
  arcadeHighScore: number;
  rangeBestScore: number;
  rcBestTime: number | null;
  blackjackProfit: number;
  plays: number;
}

interface VehicleStyle {
  stripeId: string;
  underglowId: string;
  paintFinish: string;
  rimStyle: string;
  spoilerStyle: string;
  windowTint: string;
  hornTone: string;
  ownedParts: Record<string, string[]>;
}

interface DynoRecord {
  bestQuarterMileSec: number;
  bestZeroSixtySec: number | null;
}

interface GamepadSettings {
  deadzone: number;
  sensitivity: number;
}

interface SaveData {
  schemaVersion: number;
  cash: number;
  health: number;
  armor: number;
  x: number;
  z: number;
  yaw: number;
  completed: number;
  completedMissions: string[];
  ownedWeapons: string[];
  ownedOutfits: string[];
  playerOutfit: string;
  ownedVehicles: Record<string, VehicleOwnedRecord>;
  activeVehicleId: string;
  radioStation: string;
  audioMix: Record<string, unknown> | null;
  cameraVehicleDistance: number;
  cameraAimSensitivity: number;
  combatVisualIntensity: number;
  equippedWeapon: string;
  weaponAmmo: Record<string, WeaponAmmoRecord>;
  difficulty: Difficulty;
  storyFlags: Record<string, boolean>;
  rewardOnceKeys: string[];
  moneyLedger: MoneyLedgerEntry[];
  collectedPickups: string[];
  activityRecords: Record<string, ActivityRecord>;
  unlockedDistricts: string[];
  discoveredLocations: string[];
  seenCombatTips: string[];
  adsMode: AdsMode;
  empireState: EmpireState;
  miniGameRecords: MiniGameRecords;
  vehiclePlates: Record<string, string>;
  vehicleStyles: Record<string, VehicleStyle>;
  weaponMods: Record<string, unknown>;
  characterStyle: unknown;
  boatStyle: unknown;
  careerStats: unknown;
  medals: unknown;
  safehouseDecor: unknown;
  dynoRecords: Record<string, DynoRecord>;
  onboardingSeen: boolean;
  bribeCooldownUntil: number;
  stuntJumps: string[];
  retroFilter: RetroFilter;
  keybindings: Record<string, string>;
  gamepadSettings: GamepadSettings;
  savedAt: string;
  slotId: SaveSlotId;
}

interface KVBackend {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<boolean>;
  remove(key: string): Promise<boolean>;
}

function stripDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  const clean: Record<string, unknown> = {};
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys(obj[key], depth + 1);
  }
  return clean;
}

const clampNum = (val: unknown, min: number, max: number, fallback: number): number => {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

export function readClientPref(key: string, fallback: string | null = null): string | null {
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

export function writeClientPref(key: string, value: unknown): boolean {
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

export function removeClientPref(key: string): boolean {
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

export function readJsonPref(key: string, fallback: unknown = null): unknown {
  const raw = readClientPref(key, null);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJsonPref(key: string, value: unknown): boolean {
  try {
    return writeClientPref(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

function sanitizeStringArray(arr: unknown, maxItems = 64, maxLen = 64, fallback: string[] = []): string[] {
  if (!Array.isArray(arr)) return [...fallback];
  const out: string[] = [];
  const seen = new Set<string>();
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

function sanitizeOwnedVehicles(rawMap: unknown): Record<string, VehicleOwnedRecord> {
  const out: Record<string, VehicleOwnedRecord> = {};
  if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
    const rawObj = rawMap as Record<string, unknown>;
    for (const [id, rec] of Object.entries(rawObj)) {
      if (typeof id !== 'string' || id.length > 64 || !rec || typeof rec !== 'object') continue;
      const upgrades: Record<string, number> = {};
      const recObj = rec as Record<string, unknown>;
      if (recObj.upgrades && typeof recObj.upgrades === 'object') {
        const upgradesRaw = recObj.upgrades as Record<string, unknown>;
        for (const [uType, lvl] of Object.entries(upgradesRaw)) {
          if (typeof uType === 'string' && uType.length <= 32) {
            upgrades[uType] = clampNum(lvl, 0, 5, 0);
          }
        }
      }
      out[id] = {
        health: clampNum(recObj.health, 0, 200, 100),
        paintId: typeof recObj.paintId === 'string' && recObj.paintId.length <= 32 ? recObj.paintId : null,
        upgrades,
        stored: Boolean(recObj.stored),
        impounded: Boolean(recObj.impounded),
      };
    }
  }
  if (!out['vehicle.coupe']) {
    out['vehicle.coupe'] = { health: 100, paintId: 'red', upgrades: {}, stored: false, impounded: false };
  }
  return out;
}

function sanitizeWeaponAmmo(rawAmmo: unknown): Record<string, WeaponAmmoRecord> {
  const out: Record<string, WeaponAmmoRecord> = {};
  if (!rawAmmo || typeof rawAmmo !== 'object' || Array.isArray(rawAmmo)) return out;
  const rawObj = rawAmmo as Record<string, unknown>;
  for (const [id, rec] of Object.entries(rawObj)) {
    if (typeof id !== 'string' || id.length > 64 || !rec || typeof rec !== 'object') continue;
    const recObj = rec as Record<string, unknown>;
    out[id] = {
      mag: Math.floor(clampNum(recObj.mag, 0, 120, 0)),
      reserve: Math.floor(clampNum(recObj.reserve, 0, 600, 0)),
    };
  }
  return out;
}

function sanitizeBooleanMap(rawMap: unknown, maxKeys = 128): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  const rawObj = rawMap as Record<string, unknown>;
  for (const [k, v] of Object.entries(rawObj)) {
    if (count >= maxKeys) break;
    if (typeof k !== 'string' || !k || k.length > 64) continue;
    out[k] = Boolean(v);
    count++;
  }
  return out;
}

function sanitizeMoneyLedger(rawLedger: unknown): MoneyLedgerEntry[] {
  if (!Array.isArray(rawLedger)) return [];
  const out: MoneyLedgerEntry[] = [];
  for (let i = Math.max(0, rawLedger.length - 100); i < rawLedger.length; i++) {
    const entry = rawLedger[i];
    if (!entry || typeof entry !== 'object') continue;
    const entryObj = entry as Record<string, unknown>;
    const delta = clampNum(entryObj.delta, -999999999, 999999999, 0);
    const balance = clampNum(entryObj.balance, 0, 999999999, 0);
    out.push({
      id: typeof entryObj.id === 'string' ? entryObj.id.slice(0, 64) : `tx.${i}`,
      ts: clampNum(entryObj.ts, 0, 9999999999999, 0),
      delta,
      balance,
      reason: typeof entryObj.reason === 'string' ? entryObj.reason.slice(0, 64) : 'adjustment',
      key: typeof entryObj.key === 'string' ? entryObj.key.slice(0, 80) : null,
    });
  }
  return out;
}

function sanitizeActivityRecords(rawMap: unknown): Record<string, ActivityRecord> {
  const out: Record<string, ActivityRecord> = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  const rawObj = rawMap as Record<string, unknown>;
  for (const [id, rec] of Object.entries(rawObj)) {
    if (count >= 48) break;
    if (typeof id !== 'string' || !id || id.length > 64 || !rec || typeof rec !== 'object') continue;
    const recObj = rec as Record<string, unknown>;
    out[id] = {
      completions: Math.floor(clampNum(recObj.completions, 0, 9999, 0)),
      bestTime: recObj.bestTime === null || recObj.bestTime === undefined ? null : clampNum(recObj.bestTime as number, 0.1, 3600, 0),
      bestRank: typeof recObj.bestRank === 'string' && recObj.bestRank.length <= 4 ? recObj.bestRank : null,
      lastPlayedAt: typeof recObj.lastPlayedAt === 'string' ? recObj.lastPlayedAt.slice(0, 40) : null,
    };
    count++;
  }
  return out;
}

function sanitizeKeybindings(rawMap: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  const rawObj = rawMap as Record<string, unknown>;
  for (const [action, code] of Object.entries(rawObj)) {
    if (count >= 32) break;
    if (typeof action !== 'string' || typeof code !== 'string') continue;
    if (action.length > 32 || code.length > 32) continue;
    out[action.trim()] = code.trim();
    count++;
  }
  return out;
}

function sanitizeSlotId(slotId: unknown): SaveSlotId {
  return SAVE_SLOTS.includes(slotId as SaveSlotId) ? (slotId as SaveSlotId) : 'autosave';
}

function sanitizeEmpireState(raw: unknown): EmpireState {
  const safe: EmpireState = { daysElapsed: 0, fronts: {} };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return safe;
  const rawObj = raw as Record<string, unknown>;
  safe.daysElapsed = Math.floor(clampNum(rawObj.daysElapsed, 0, 99999, 0));
  if (rawObj.fronts && typeof rawObj.fronts === 'object' && !Array.isArray(rawObj.fronts)) {
    let count = 0;
    const frontsRaw = rawObj.fronts as Record<string, unknown>;
    for (const [id, st] of Object.entries(frontsRaw)) {
      if (count >= 24 || typeof id !== 'string' || !id || id.length > 64 || !st || typeof st !== 'object') continue;
      const stObj = st as Record<string, unknown>;
      safe.fronts[id] = {
        owned: Boolean(stObj.owned),
        tier: Math.floor(clampNum(stObj.tier, 1, 3, 1)),
        vaultCash: Math.floor(clampNum(stObj.vaultCash, 0, 999999, 0)),
        totalCollected: Math.floor(clampNum(stObj.totalCollected, 0, 99999999, 0)),
        completedAssetMissions: sanitizeStringArray(stObj.completedAssetMissions, 16, 64),
      };
      count++;
    }
  }
  return safe;
}

function sanitizeMiniGameRecords(raw: unknown): MiniGameRecords {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { arcadeHighScore: 0, rangeBestScore: 0, rcBestTime: null, blackjackProfit: 0, plays: 0 };
  }
  const rawObj = raw as Record<string, unknown>;
  return {
    arcadeHighScore: Math.floor(clampNum(rawObj.arcadeHighScore, 0, 9999999, 0)),
    rangeBestScore: Math.floor(clampNum(rawObj.rangeBestScore, 0, 9999999, 0)),
    rcBestTime: rawObj.rcBestTime === null || rawObj.rcBestTime === undefined
      ? null
      : clampNum(rawObj.rcBestTime as number, 0.1, 3600, 0),
    blackjackProfit: Math.floor(clampNum(rawObj.blackjackProfit, -9999999, 9999999, 0)),
    plays: Math.floor(clampNum(rawObj.plays, 0, 999999, 0)),
  };
}

export const VALID_STRIPE_IDS = Object.freeze(['none', 'cyan', 'gold', 'magenta']);
export const VALID_UNDERGLOW_IDS = Object.freeze(['none', 'cyan', 'magenta', 'amber', 'emerald']);

function sanitizeOwnedPartsMap(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const rawObj = raw as Record<string, unknown>;
  const allowMap: Record<string, readonly string[]> = {
    stripeId: VALID_STRIPE_IDS,
    underglowId: VALID_UNDERGLOW_IDS,
    paintFinish: VALID_PAINT_FINISH_IDS,
    rimStyle: VALID_RIM_STYLE_IDS,
    spoilerStyle: VALID_SPOILER_STYLE_IDS,
    windowTint: VALID_WINDOW_TINT_IDS,
    hornTone: VALID_HORN_TONE_IDS,
  };
  for (const [key, validList] of Object.entries(allowMap)) {
    const arr = rawObj[key];
    if (!Array.isArray(arr)) continue;
    out[key] = [...new Set(arr.filter((v) => typeof v === 'string' && validList.includes(v)))];
  }
  return out;
}

export function sanitizeVehicleStyle(raw: unknown): VehicleStyle {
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
  const rawObj = raw as Record<string, unknown>;
  const stripeId = VALID_STRIPE_IDS.includes(rawObj.stripeId as string) ? (rawObj.stripeId as string) : 'none';
  const underglowId = VALID_UNDERGLOW_IDS.includes(rawObj.underglowId as string) ? (rawObj.underglowId as string) : 'none';
  const paintFinish = VALID_PAINT_FINISH_IDS.includes(rawObj.paintFinish as string) ? (rawObj.paintFinish as string) : 'gloss';
  const rimStyle = VALID_RIM_STYLE_IDS.includes(rawObj.rimStyle as string) ? (rawObj.rimStyle as string) : 'stock';
  const spoilerStyle = VALID_SPOILER_STYLE_IDS.includes(rawObj.spoilerStyle as string) ? (rawObj.spoilerStyle as string) : 'none';
  const windowTint = VALID_WINDOW_TINT_IDS.includes(rawObj.windowTint as string) ? (rawObj.windowTint as string) : 'clear';
  const hornTone = VALID_HORN_TONE_IDS.includes(rawObj.hornTone as string) ? (rawObj.hornTone as string) : 'stock';
  return {
    stripeId,
    underglowId,
    paintFinish,
    rimStyle,
    spoilerStyle,
    windowTint,
    hornTone,
    ownedParts: sanitizeOwnedPartsMap(rawObj.ownedParts),
  };
}

export function sanitizeVehicleStyles(rawMap: unknown): Record<string, VehicleStyle> {
  const out: Record<string, VehicleStyle> = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  const rawObj = rawMap as Record<string, unknown>;
  for (const [vehicleId, style] of Object.entries(rawObj)) {
    if (count >= 24 || typeof vehicleId !== 'string' || !vehicleId || vehicleId.length > 64) continue;
    out[vehicleId] = sanitizeVehicleStyle(style);
    count++;
  }
  return out;
}

export function sanitizeWeaponMods(rawMap: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  const rawObj = rawMap as Record<string, unknown>;
  for (const [weaponId, mod] of Object.entries(rawObj)) {
    if (count >= 32 || typeof weaponId !== 'string' || !weaponId || weaponId.length > 64) continue;
    out[weaponId] = sanitizeWeaponMod(mod);
    count++;
  }
  return out;
}

export function sanitizeVehiclePlate(rawPlate: unknown, fallback = 'PALM 85'): string {
  if (typeof rawPlate !== 'string') return fallback;
  const cleaned = rawPlate
    .toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '')
    .trim()
    .slice(0, 7);
  return cleaned || fallback;
}

function sanitizeVehiclePlates(rawMap: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  const rawObj = rawMap as Record<string, unknown>;
  for (const [vehicleId, plate] of Object.entries(rawObj)) {
    if (count >= 24 || typeof vehicleId !== 'string' || !vehicleId || vehicleId.length > 64) continue;
    const clean = sanitizeVehiclePlate(plate, '');
    if (clean) {
      out[vehicleId] = clean;
      count++;
    }
  }
  return out;
}

function sanitizeDynoRecords(rawMap: unknown): Record<string, DynoRecord> {
  const out: Record<string, DynoRecord> = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  let count = 0;
  const rawObj = rawMap as Record<string, unknown>;
  for (const [vehicleId, rec] of Object.entries(rawObj)) {
    if (count >= 24 || typeof vehicleId !== 'string' || !vehicleId || vehicleId.length > 64) continue;
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
    const recObj = rec as Record<string, unknown>;
    const qm = Number(recObj.bestQuarterMileSec);
    const zs = Number(recObj.bestZeroSixtySec);
    if (!Number.isFinite(qm) || qm <= 0) continue;
    out[vehicleId] = {
      bestQuarterMileSec: clampNum(qm, 1.0, 180.0, 20.0),
      bestZeroSixtySec: Number.isFinite(zs) && zs > 0 ? clampNum(zs, 0.5, 60.0, 6.0) : null,
    };
    count++;
  }
  return out;
}

export function migrateSaveData(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const cleanRaw = stripDangerousKeys(raw);
  const cleanObj = cleanRaw as Record<string, unknown>;
  const sourceVersion = clampNum(cleanObj.schemaVersion as number, 1, 10, 1);
  const migrated = { ...(cleanRaw as Record<string, unknown>) } as Record<string, unknown>;
  if (sourceVersion < 2) {
    migrated.ownedVehicles = sanitizeOwnedVehicles(cleanObj.ownedVehicles);
    migrated.activeVehicleId = typeof cleanObj.activeVehicleId === 'string' ? cleanObj.activeVehicleId : 'vehicle.coupe';
    migrated.radioStation = typeof cleanObj.radioStation === 'string' ? cleanObj.radioStation : 'none';
  }
  if (sourceVersion < 3) {
    migrated.difficulty = VALID_DIFFICULTIES.has(cleanObj.difficulty as string) ? (cleanObj.difficulty as Difficulty) : 'normal';
    migrated.storyFlags = sanitizeBooleanMap(cleanObj.storyFlags);
  }
  migrated.discoveredLocations = sanitizeStringArray(cleanObj.discoveredLocations, 64, 64, ['safehouse.marina-loft', 'garage.main']);
  migrated.seenCombatTips = sanitizeStringArray(cleanObj.seenCombatTips, 32, 64);
  migrated.adsMode = cleanObj.adsMode === 'toggle' ? 'toggle' : 'hold';
  migrated.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
  return migrated as unknown as SaveData;
}

export function validateSaveData(raw: unknown): SaveData | null {
  const migrated = migrateSaveData(raw);
  if (!migrated) return null;

  const completedMissions = sanitizeStringArray(migrated.completedMissions, 64, 64);
  const ownedWeapons = sanitizeStringArray(migrated.ownedWeapons, 16, 64, ['weapon.bare-hands']);
  if (ownedWeapons.length === 0) ownedWeapons.push('weapon.bare-hands');

  const ownedOutfits = sanitizeStringArray(migrated.ownedOutfits, 16, 64, ['outfit.default', 'outfit.jacket']);
  const outfitIdFallback = (migrated as unknown as Record<string, unknown>).outfitId;
  const playerOutfit = typeof migrated.playerOutfit === 'string' && migrated.playerOutfit.length <= 64
    ? migrated.playerOutfit
    : (typeof outfitIdFallback === 'string' && outfitIdFallback.length <= 64 ? outfitIdFallback : 'outfit.default');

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
  } as SaveData;
}

class MemoryKVBackend implements KVBackend {
  private map: Map<string, unknown>;

  constructor() {
    this.map = new Map();
  }
  async get(key: string): Promise<unknown> {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  async set(key: string, value: unknown): Promise<boolean> {
    this.map.set(key, value);
    return true;
  }
  async remove(key: string): Promise<boolean> {
    return this.map.delete(key);
  }
}

class IndexedDBBackend implements KVBackend {
  private dbName: string;
  private storeName: string;
  private _dbPromise: Promise<IDBDatabase> | null;

  constructor(dbName = DB_NAME, storeName = STORE_NAME) {
    this.dbName = dbName;
    this.storeName = storeName;
    this._dbPromise = null;
  }

  _open(): Promise<IDBDatabase> {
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

  async get(key: string): Promise<unknown> {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readonly');
      const req = tx.objectStore(this.storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error || new Error('IndexedDB get failed'));
    });
  }

  async set(key: string, value: unknown): Promise<boolean> {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      tx.objectStore(this.storeName).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB put failed'));
    });
  }

  async remove(key: string): Promise<boolean> {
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
  private storageKey: string;
  private backupKey: string;
  private enabled: boolean;
  private activeSlot: SaveSlotId;
  private _fragileLocks: Map<string, number>;
  private _cache: Record<string, SaveData | null>;
  private _metaCache: Record<string, unknown>;
  private _pendingWrites: Promise<unknown>;
  private _backend: KVBackend;
  private _isMemoryBackend: boolean;
  private _initialized: boolean;

  constructor(storageKey = 'solara-bay-save-v1', options: { useIndexedDB?: boolean } = {}) {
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
        if (storedSlot && SAVE_SLOTS.includes(storedSlot as SaveSlotId)) {
          this.activeSlot = storedSlot as SaveSlotId;
        }
      }
    } catch {}
  }

  _slotKey(slotId: string, part: string): string {
    return `${this.storageKey}:${sanitizeSlotId(slotId)}:${part}`;
  }

  getActiveSlot(): SaveSlotId {
    return this.activeSlot;
  }

  setActiveSlot(slotId: string): SaveSlotId {
    const clean = sanitizeSlotId(slotId);
    this.activeSlot = clean;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ACTIVE_SLOT_FLAG_KEY, clean);
      }
    } catch {}
    return clean;
  }

  beginFragileTransition(reason = 'transition'): void {
    const count = this._fragileLocks.get(reason) || 0;
    this._fragileLocks.set(reason, count + 1);
  }

  endFragileTransition(reason = 'transition'): void {
    const count = this._fragileLocks.get(reason) || 0;
    if (count <= 1) this._fragileLocks.delete(reason);
    else this._fragileLocks.set(reason, count - 1);
  }

  clearFragileTransitions(): void {
    this._fragileLocks.clear();
  }

  canAutosave(): boolean {
    return this._fragileLocks.size === 0;
  }

  getFragileLockReasons(): string[] {
    return Array.from(this._fragileLocks.keys());
  }

  async init(): Promise<void> {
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

  async _migrateFromLocalStorage(): Promise<boolean> {
    if (typeof localStorage === 'undefined') return false;
    try {
      if (localStorage.getItem(MIGRATED_FLAG_KEY) === '1') return false;
      const rawPrimary = localStorage.getItem(this.storageKey);
      const rawBackup = localStorage.getItem(this.backupKey);
      let migratedData: SaveData | null = null;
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

  async saveSlotAsync(slotId: SaveSlotId = this.activeSlot, data: unknown, { force = false } = {}): Promise<boolean> {
    const cleanSlot = sanitizeSlotId(slotId);
    if (!force && cleanSlot === 'autosave' && !this.canAutosave()) {
      return false;
    }
    const validated = validateSaveData({ ...(data as Record<string, unknown>), slotId: cleanSlot, savedAt: new Date().toISOString() });
    if (!validated) return false;

    const writeOp = async (): Promise<boolean> => {
      const primaryKey = this._slotKey(cleanSlot, 'primary');
      const metaKey = this._slotKey(cleanSlot, 'meta');
      const prevPrimary = await this._backend.get(primaryKey);
      const prevMeta = ((await this._backend.get(metaKey)) || { backupIndex: 0 }) as Record<string, unknown>;
      const prevBackupIdx = Number((prevMeta as Record<string, unknown>).backupIndex || 0);
      const nextBackupIdx = (prevBackupIdx + 1) % 2;

      if (prevPrimary) {
        await this._backend.set(this._slotKey(cleanSlot, `backup_${prevBackupIdx}`), prevPrimary);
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
      return Boolean(await this._pendingWrites);
    } catch (err) {
      console.warn('Could not write save slot:', err);
      this.enabled = false;
      return false;
    }
  }

  async loadSlotAsync(slotId: SaveSlotId = this.activeSlot): Promise<SaveData | null> {
    const cleanSlot = sanitizeSlotId(slotId);
    const tryParse = (rawStr: unknown): SaveData | null => {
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

      const meta = await this._backend.get(this._slotKey(cleanSlot, 'meta'));
      const lastIdx = meta ? (((meta as Record<string, unknown>).backupIndex as number) + 1) % 2 : 0;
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

  async listSlotsAsync(): Promise<Array<{
    slotId: string;
    label: string;
    empty: boolean;
    savedAt: string | null;
    cash: number | null;
    completed: number;
    difficulty: string;
  }>> {
    const list: Array<{
      slotId: string;
      label: string;
      empty: boolean;
      savedAt: string | null;
      cash: number | null;
      completed: number;
      difficulty: string;
    }> = [];
    for (const slotId of SAVE_SLOTS) {
      let meta: Record<string, unknown> | null = (this._metaCache[slotId] as Record<string, unknown> | null) || null;
      if (!meta) {
        try {
          meta = (await this._backend.get(this._slotKey(slotId, 'meta'))) as Record<string, unknown> | null;
        } catch {}
      }
      const data = meta ? null : await this.loadSlotAsync(slotId);
      list.push({
        slotId,
        label: slotId === 'autosave' ? 'AUTOSAVE' : slotId.toUpperCase().replace('SLOT', 'SLOT '),
        empty: !meta && !data && !this._cache[slotId],
        savedAt: ((meta as Record<string, unknown> | null)?.savedAt as string | null) || data?.savedAt || this._cache[slotId]?.savedAt || null,
        cash: ((meta as Record<string, unknown> | null)?.cash as number | null) ?? data?.cash ?? this._cache[slotId]?.cash ?? null,
        completed: ((meta as Record<string, unknown> | null)?.completed as number) ?? data?.completed ?? this._cache[slotId]?.completed ?? 0,
        difficulty: ((meta as Record<string, unknown> | null)?.difficulty as string) || data?.difficulty || this._cache[slotId]?.difficulty || 'normal',
      });
    }
    return list;
  }

  async deleteSlotAsync(slotId: string): Promise<boolean> {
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

  autosave(data: unknown): boolean {
    if (!this.canAutosave()) return false;
    return this.save(data, { slotId: 'autosave', force: false });
  }

  save(data: unknown, { slotId = this.activeSlot, force = true } = {}): boolean {
    const cleanSlot = sanitizeSlotId(slotId);
    if (!force && cleanSlot === 'autosave' && !this.canAutosave()) {
      return false;
    }
    const validated = validateSaveData({ ...(data as Record<string, unknown>), slotId: cleanSlot, savedAt: new Date().toISOString() });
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

    if (this._isMemoryBackend && typeof localStorage !== 'undefined') {
      try {
        const existing = localStorage.getItem(this.storageKey);
        if (existing) localStorage.setItem(this.backupKey, existing);
        localStorage.setItem(this.storageKey, JSON.stringify(validated));
      } catch {}
    }
    return true;
  }

  load(slotId: SaveSlotId = this.activeSlot): SaveData | null {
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

  exportJson(slotId: SaveSlotId = this.activeSlot): string | null {
    const data = this.load(slotId);
    return data ? JSON.stringify(data, null, 2) : null;
  }

  async exportJsonAsync(slotId: SaveSlotId = this.activeSlot): Promise<string | null> {
    const data = (await this.loadSlotAsync(slotId)) || this.load(slotId);
    return data ? JSON.stringify(data, null, 2) : null;
  }

  parseAndValidateImport(jsonString: string): SaveData | null {
    if (typeof jsonString !== 'string' || !jsonString.trim()) return null;
    if (jsonString.length > MAX_IMPORT_JSON_BYTES) return null;
    try {
      const parsed = JSON.parse(jsonString);
      return validateSaveData(stripDangerousKeys(parsed));
    } catch {
      return null;
    }
  }

  importJson(jsonString: string, slotId: SaveSlotId = this.activeSlot): boolean {
    const validated = this.parseAndValidateImport(jsonString);
    if (!validated) return false;
    return this.save(validated, { slotId, force: true });
  }

  async importJsonAsync(jsonString: string, slotId: SaveSlotId = this.activeSlot): Promise<boolean> {
    const validated = this.parseAndValidateImport(jsonString);
    if (!validated) return false;
    return this.saveSlotAsync(slotId, validated, { force: true });
  }

  clear(slotId: string | null = null): void {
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

  readPref(key: string, fallback: string | null = null): string | null { return readClientPref(key, fallback); }
  writePref(key: string, value: unknown): boolean { return writeClientPref(key, value); }
  removePref(key: string): boolean { return removeClientPref(key); }
  readJsonPref(key: string, fallback: unknown = null): unknown { return readJsonPref(key, fallback); }
  writeJsonPref(key: string, value: unknown): boolean { return writeJsonPref(key, value); }

  static readClientPref: typeof readClientPref;
  static writeClientPref: typeof writeClientPref;
  static removeClientPref: typeof removeClientPref;
  static readJsonPref: typeof readJsonPref;
  static writeJsonPref: typeof writeJsonPref;
}

SaveManager.readClientPref = readClientPref;
SaveManager.writeClientPref = writeClientPref;
SaveManager.removeClientPref = removeClientPref;
SaveManager.readJsonPref = readJsonPref;
SaveManager.writeJsonPref = writeJsonPref;
