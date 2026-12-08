const clampNum = (val, min, max, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};

export function validateSaveData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const schemaVersion = clampNum(raw.schemaVersion, 1, 10, 1);
  const completedMissions = Array.isArray(raw.completedMissions)
    ? raw.completedMissions.filter(id => typeof id === 'string' && id.length <= 64).slice(0, 64)
    : [];
  const ownedWeapons = Array.isArray(raw.ownedWeapons)
    ? raw.ownedWeapons.filter(id => typeof id === 'string' && id.length <= 64).slice(0, 16)
    : ['weapon.bare-hands'];

  const ownedOutfits = Array.isArray(raw.ownedOutfits)
    ? raw.ownedOutfits.filter(id => typeof id === 'string' && id.length <= 64).slice(0, 16)
    : ['outfit.default', 'outfit.jacket'];
  const playerOutfit = typeof raw.playerOutfit === 'string' && raw.playerOutfit.length <= 64
    ? raw.playerOutfit
    : (typeof raw.outfitId === 'string' && raw.outfitId.length <= 64 ? raw.outfitId : 'outfit.default');

  return {
    ...raw,
    schemaVersion,
    cash: clampNum(raw.cash, 0, 999999999, 2450),
    health: clampNum(raw.health, 1, 100, 100),
    x: clampNum(raw.x, -120, 120, 0),
    z: clampNum(raw.z, -120, 120, 53),
    yaw: Number.isFinite(raw.yaw) ? raw.yaw : 0,
    completed: clampNum(raw.completed, 0, 999, 0),
    completedMissions,
    ownedWeapons,
    ownedOutfits,
    playerOutfit,
    equippedWeapon: typeof raw.equippedWeapon === 'string' && raw.equippedWeapon.length <= 64 ? raw.equippedWeapon : 'weapon.bare-hands',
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
