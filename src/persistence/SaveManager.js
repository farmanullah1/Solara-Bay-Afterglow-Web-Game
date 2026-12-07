export class SaveManager {
  constructor(storageKey = 'solara-bay-save-v1') {
    this.storageKey = storageKey;
    this.enabled = true;
  }

  save(data) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(data));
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
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      console.warn('Ignoring invalid local save data:', err);
      return null;
    }
  }

  clear() {
    try { localStorage.removeItem(this.storageKey); } catch {}
  }
}
