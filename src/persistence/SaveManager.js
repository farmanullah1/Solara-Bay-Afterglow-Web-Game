export const CURRENT_SAVE_SCHEMA_VERSION = 2;

const clampNum = (val, min, max, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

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

export function migrateSaveData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const sourceVersion = clampNum(raw.schemaVersion, 1, 10, 1);
  const migrated = { ...raw };
  if (sourceVersion < 2) {
    migrated.ownedVehicles = sanitizeOwnedVehicles(raw.ownedVehicles);
    migrated.activeVehicleId = typeof raw.activeVehicleId === 'string' ? raw.activeVehicleId : 'vehicle.coupe';
    migrated.radioStation = typeof raw.radioStation === 'string' ? raw.radioStation : 'none';
    migrated.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
  }
  return migrated;
}

export function validateSaveData(raw) {
  const migrated = migrateSaveData(raw);
  if (!migrated) return null;

  const completedMissions = Array.isArray(migrated.completedMissions)
    ? migrated.completedMissions.filter(id => typeof id === 'string' && id.length <= 64).slice(0, 64)
    : [];
  const ownedWeapons = Array.isArray(migrated.ownedWeapons)
    ? migrated.ownedWeapons.filter(id => typeof id === 'string' && id.length <= 64).slice(0, 16)
    : ['weapon.bare-hands'];

  const ownedOutfits = Array.isArray(migrated.ownedOutfits)
    ? migrated.ownedOutfits.filter(id => typeof id === 'string' && id.length <= 64).slice(0, 16)
    : ['outfit.default', 'outfit.jacket'];
  const playerOutfit = typeof migrated.playerOutfit === 'string' && migrated.playerOutfit.length <= 64
    ? migrated.playerOutfit
    : (typeof migrated.outfitId === 'string' && migrated.outfitId.length <= 64 ? migrated.outfitId : 'outfit.default');

  const ownedVehicles = sanitizeOwnedVehicles(migrated.ownedVehicles);
  const activeVehicleId = typeof migrated.activeVehicleId === 'string' && ownedVehicles[migrated.activeVehicleId]
    ? migrated.activeVehicleId
    : 'vehicle.coupe';

  return {
    ...migrated,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    cash: clampNum(migrated.cash, 0, 999999999, 2450),
    health: clampNum(migrated.health, 1, 100, 100),
    armor: clampNum(migrated.armor, 0, 100, 0),
    x: clampNum(migrated.x, -120, 120, 0),
    z: clampNum(migrated.z, -120, 120, 53),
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
  };
}

export class SaveManager {
  constructor(storageKey = 'solara-bay-save-v1') {
    this.storageKey = storageKey;
    this.backupKey = `${storageKey}-bak`;
    this.enabled = true;
  }

  save(data) {
    const validated = validateSaveData(data);
    if (!validated) return false;
    try {
      const existing = localStorage.getItem(this.storageKey);
      if (existing) {
        localStorage.setItem(this.backupKey, existing);
      }
      localStorage.setItem(this.storageKey, JSON.stringify(validated));
      return true;
    } catch (err) {
      console.warn('Could not save local game data:', err);
      this.enabled = false;
      return false;
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = validateSaveData(JSON.parse(raw));
        if (parsed) return parsed;
      }
      const bak = localStorage.getItem(this.backupKey);
      if (bak) {
        return validateSaveData(JSON.parse(bak));
      }
      return null;
    } catch (err) {
      console.warn('Ignoring invalid local save data:', err);
      return null;
    }
  }

  exportJson() {
    const data = this.load();
    return data ? JSON.stringify(data, null, 2) : null;
  }

  importJson(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      const validated = validateSaveData(parsed);
      if (!validated) return false;
      return this.save(validated);
    } catch {
      return false;
    }
  }

  clear() {
    try {
      localStorage.removeItem(this.storageKey);
      localStorage.removeItem(this.backupKey);
    } catch {}
  }
}
