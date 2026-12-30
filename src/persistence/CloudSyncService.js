import {
  ensureFirebase,
  handleFirestoreError,
  OperationType,
} from './FirebaseClient.js';

export const LEADERBOARD_BOARDS = Object.freeze([
  { id: 'dyno-quarter-mile', label: 'Dyno 1/4-Mile', unit: 's', ascending: true, min: 3, max: 120 },
  { id: 'career-earnings', label: 'Career Cash', unit: '$', ascending: false, min: 0, max: 999999999 },
  { id: 'stunt-master', label: 'Stunt Jumps', unit: 'jumps', ascending: false, min: 0, max: 999999 },
  { id: 'drift-king', label: 'Drift Meters', unit: 'm', ascending: false, min: 0, max: 99999999 },
  { id: 'speed-traps', label: 'Speed Trap', unit: 'km/h', ascending: false, min: 0, max: 600 },
  { id: 'street-races', label: 'Street Race', unit: 's', ascending: true, min: 5, max: 600 },
  { id: 'vault-heist', label: 'Vault Heist', unit: 's', ascending: true, min: 15, max: 1800 },
]);

export const VALID_CLOUD_SLOTS = Object.freeze(['autosave', 'slot1', 'slot2', 'slot3']);
const DISPLAY_NAME_RE = /^[a-zA-Z0-9_\-. ]+$/;

export function sanitizeDisplayName(rawName) {
  const cleaned = String(rawName || 'MAKO')
    .replace(/[^a-zA-Z0-9_\-. ]+/g, '')
    .trim()
    .slice(0, 24);
  if (!cleaned || !DISPLAY_NAME_RE.test(cleaned)) return 'MAKO';
  return cleaned;
}

export function sanitizeVehicleLabel(rawLabel) {
  const cleaned = String(rawLabel || 'GT COUPE')
    .replace(/[^a-zA-Z0-9_\-. /]+/g, '')
    .trim()
    .slice(0, 32);
  return cleaned || 'GT COUPE';
}

export function sanitizeBoardId(boardId) {
  return LEADERBOARD_BOARDS.some((b) => b.id === boardId) ? boardId : LEADERBOARD_BOARDS[0].id;
}

export function sanitizeCloudSlot(slotId) {
  return VALID_CLOUD_SLOTS.includes(slotId) ? slotId : 'autosave';
}

export function buildCompactCloudPayload(savePayload = {}) {
  const src = savePayload && typeof savePayload === 'object' ? savePayload : {};
  // Keep cloud snapshot strictly compact (< 64 top-level keys) and free of raw image blobs
  const compact = {
    schemaVersion: Number(src.schemaVersion) || 3,
    cash: Math.max(0, Math.min(999999999, Math.round(Number(src.cash) || 0))),
    health: Math.max(0, Math.min(100, Number(src.health ?? 100))),
    armor: Math.max(0, Math.min(100, Number(src.armor ?? 0))),
    completedMissions: Array.isArray(src.completedMissions) ? src.completedMissions.slice(0, 32) : [],
    discoveredLocations: Array.isArray(src.discoveredLocations) ? src.discoveredLocations.slice(0, 32) : [],
    ownedSafehouses: Array.isArray(src.ownedSafehouses) ? src.ownedSafehouses.slice(0, 16) : [],
    stuntJumps: Array.isArray(src.stuntJumps) ? src.stuntJumps.slice(0, 32) : [],
    equippedWeapon: typeof src.equippedWeapon === 'string' ? src.equippedWeapon.slice(0, 48) : 'weapon.unarmed',
    characterStyle: src.characterStyle && typeof src.characterStyle === 'object' ? src.characterStyle : null,
    boatStyle: src.boatStyle && typeof src.boatStyle === 'object' ? src.boatStyle : null,
    careerStats: src.careerStats && typeof src.careerStats === 'object' ? src.careerStats : null,
    medals: src.medals && typeof src.medals === 'object' ? src.medals : null,
    records: src.records && typeof src.records === 'object' ? src.records : null,
    vehicleStyles: src.vehicleStyles && typeof src.vehicleStyles === 'object' ? src.vehicleStyles : null,
    weaponMods: src.weaponMods && typeof src.weaponMods === 'object' ? src.weaponMods : null,
    safehouseDecor: src.safehouseDecor && typeof src.safehouseDecor === 'object' ? src.safehouseDecor : null,
  };
  return compact;
}

export class CloudSyncService {
  constructor() {
    this._lastWriteMs = 0;
  }

  async uploadSaveSlot(slotId, savePayload, { summaryDistrict = 'PALM MIRAGE', summaryMedals = 0 } = {}) {
    const st = await ensureFirebase();
    if (!st.available || !st.db || !st.auth?.currentUser) {
      throw new Error('Sign in with Google to back up saves to the cloud.');
    }
    const now = Date.now();
    if (now - this._lastWriteMs < 1000) {
      throw new Error('Please wait a moment before syncing again.');
    }
    this._lastWriteMs = now;

    const uid = st.auth.currentUser.uid;
    const slot = sanitizeCloudSlot(slotId);
    const path = `users/${uid}/saves/${slot}`;
    const fs = await import('firebase/firestore');
    const ref = fs.doc(st.db, 'users', uid, 'saves', slot);
    const compact = buildCompactCloudPayload(savePayload);

    try {
      const existingSnap = await fs.getDoc(ref);
      const baseFields = {
        schemaVersion: Math.max(1, Math.min(10, Number(compact.schemaVersion) || 3)),
        summaryCash: Math.max(0, Math.min(999999999, Math.round(Number(compact.cash) || 0))),
        summaryDistrict: String(summaryDistrict || 'PALM MIRAGE').trim().slice(0, 64) || 'PALM MIRAGE',
        summaryMedals: Math.max(0, Math.min(100, Math.floor(Number(summaryMedals) || 0))),
        payload: compact,
        updatedAt: fs.serverTimestamp(),
      };
      if (existingSnap.exists()) {
        await fs.updateDoc(ref, baseFields);
      } else {
        await fs.setDoc(ref, {
          ownerId: uid,
          slot,
          ...baseFields,
          createdAt: fs.serverTimestamp(),
        });
      }
      return { ok: true, slot, syncedAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, existingSnapSafeOp(error), path);
      return { ok: false };
    }
  }

  async downloadSaveSlot(slotId) {
    const st = await ensureFirebase();
    if (!st.available || !st.db || !st.auth?.currentUser) {
      throw new Error('Sign in with Google to restore cloud saves.');
    }
    const uid = st.auth.currentUser.uid;
    const slot = sanitizeCloudSlot(slotId);
    const path = `users/${uid}/saves/${slot}`;
    const fs = await import('firebase/firestore');
    const ref = fs.doc(st.db, 'users', uid, 'saves', slot);

    try {
      const snap = await fs.getDoc(ref);
      if (!snap.exists()) return null;
      return snap.data();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
      return null;
    }
  }

  async fetchLeaderboard(boardId, maxRows = 25) {
    const st = await ensureFirebase();
    if (!st.available || !st.db) {
      return [];
    }
    const id = sanitizeBoardId(boardId);
    const def = LEADERBOARD_BOARDS.find((b) => b.id === id) || LEADERBOARD_BOARDS[0];
    const path = `leaderboards/${id}/entries`;
    const fs = await import('firebase/firestore');
    const capped = Math.max(1, Math.min(25, Math.floor(Number(maxRows) || 25)));

    try {
      const q = fs.query(
        fs.collection(st.db, 'leaderboards', id, 'entries'),
        fs.where('boardId', '==', id),
        fs.orderBy('score', def.ascending ? 'asc' : 'desc'),
        fs.limit(capped),
      );
      const snap = await fs.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
      return [];
    }
  }

  async submitLeaderboardScore(boardId, rawScore, { displayName = 'MAKO', vehicleOrStyle = 'GT COUPE' } = {}) {
    const st = await ensureFirebase();
    if (!st.available || !st.db || !st.auth?.currentUser) {
      throw new Error('Sign in with Google to post leaderboard scores.');
    }
    const id = sanitizeBoardId(boardId);
    const def = LEADERBOARD_BOARDS.find((b) => b.id === id) || LEADERBOARD_BOARDS[0];
    const numeric = Number(rawScore);
    if (!Number.isFinite(numeric)) throw new Error('Invalid score value.');
    const score = Math.max(def.min, Math.min(def.max, def.id === 'dyno-quarter-mile' ? Number(numeric.toFixed(2)) : Math.round(numeric)));

    const uid = st.auth.currentUser.uid;
    const path = `leaderboards/${id}/entries/${uid}`;
    const fs = await import('firebase/firestore');
    const ref = fs.doc(st.db, 'leaderboards', id, 'entries', uid);

    try {
      const snap = await fs.getDoc(ref);
      const cleanName = sanitizeDisplayName(displayName || st.auth.currentUser.displayName || 'MAKO');
      const cleanVehicle = sanitizeVehicleLabel(vehicleOrStyle);
      if (snap.exists()) {
        const prev = Number(snap.data()?.score);
        const improved = def.ascending ? score < prev : score > prev;
        if (!improved && Number.isFinite(prev)) {
          return { ok: true, improved: false, score: prev };
        }
        await fs.updateDoc(ref, {
          displayName: cleanName,
          score,
          vehicleOrStyle: cleanVehicle,
          updatedAt: fs.serverTimestamp(),
        });
      } else {
        await fs.setDoc(ref, {
          ownerId: uid,
          boardId: id,
          displayName: cleanName,
          score,
          vehicleOrStyle: cleanVehicle,
          createdAt: fs.serverTimestamp(),
          updatedAt: fs.serverTimestamp(),
        });
      }
      return { ok: true, improved: true, score };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      return { ok: false, improved: false };
    }
  }

  async uploadGhostReplay(boardId, ghostData = {}) {
    const st = await ensureFirebase();
    if (!st.available || !st.db || !st.auth?.currentUser) {
      throw new Error('Sign in with Google to share ghost replays.');
    }
    const now = Date.now();
    if (now - this._lastWriteMs < 1000) {
      throw new Error('Please wait a moment before sharing again.');
    }
    this._lastWriteMs = now;

    const id = sanitizeGhostBoardId(boardId);
    const totalSec = Number(ghostData.totalSec);
    const sampleRateHz = Math.max(4, Math.min(12, Math.round(Number(ghostData.sampleRateHz) || 8)));
    const encodedPath = String(ghostData.encodedPath || '').trim();
    if (!Number.isFinite(totalSec) || totalSec < 3 || totalSec > 600) {
      throw new Error('Invalid ghost run time.');
    }
    if (!encodedPath || encodedPath.length > 12000 || !/^[0-9,\-|]+$/.test(encodedPath)) {
      throw new Error('Invalid ghost replay path.');
    }

    const uid = st.auth.currentUser.uid;
    const path = `ghosts/${id}/entries/${uid}`;
    const fs = await import('firebase/firestore');
    const ref = fs.doc(st.db, 'ghosts', id, 'entries', uid);

    try {
      const snap = await fs.getDoc(ref);
      const cleanName = sanitizeDisplayName(ghostData.displayName || st.auth.currentUser.displayName || 'MAKO');
      const cleanVehicle = sanitizeVehicleLabel(ghostData.vehicleLabel || 'GT COUPE');
      const roundedTime = Number(totalSec.toFixed(2));
      if (snap.exists()) {
        const prev = Number(snap.data()?.totalSec);
        if (Number.isFinite(prev) && roundedTime >= prev) {
          return { ok: true, improved: false, totalSec: prev };
        }
        await fs.updateDoc(ref, {
          displayName: cleanName,
          vehicleLabel: cleanVehicle,
          totalSec: roundedTime,
          sampleRateHz,
          encodedPath,
          updatedAt: fs.serverTimestamp(),
        });
      } else {
        await fs.setDoc(ref, {
          ownerId: uid,
          boardId: id,
          displayName: cleanName,
          vehicleLabel: cleanVehicle,
          totalSec: roundedTime,
          sampleRateHz,
          encodedPath,
          createdAt: fs.serverTimestamp(),
          updatedAt: fs.serverTimestamp(),
        });
      }
      return { ok: true, improved: true, totalSec: roundedTime };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      return { ok: false, improved: false };
    }
  }

  async listGhostBoard(boardId, limitCount = 10) {
    const st = await ensureFirebase();
    if (!st.available || !st.db) return [];
    const id = sanitizeGhostBoardId(boardId);
    const capped = Math.max(1, Math.min(25, Math.floor(Number(limitCount) || 10)));
    const path = `ghosts/${id}/entries`;
    const fs = await import('firebase/firestore');
    try {
      const q = fs.query(
        fs.collection(st.db, 'ghosts', id, 'entries'),
        fs.where('boardId', '==', id),
        fs.orderBy('totalSec', 'asc'),
        fs.limit(capped),
      );
      const snap = await fs.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
      return [];
    }
  }

  async fetchGhostReplay(boardId, userId) {
    const st = await ensureFirebase();
    if (!st.available || !st.db || !userId) return null;
    const id = sanitizeGhostBoardId(boardId);
    const path = `ghosts/${id}/entries/${userId}`;
    const fs = await import('firebase/firestore');
    try {
      const snap = await fs.getDoc(fs.doc(st.db, 'ghosts', id, 'entries', userId));
      return snap.exists() ? { id: snap.id, ...snap.data() } : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
      return null;
    }
  }
}

export function sanitizeGhostBoardId(boardId) {
  return boardId === 'street-races' ? 'street-races' : 'dyno-quarter-mile';
}

function existingSnapSafeOp(err) {
  const msg = String(err?.message || '').toLowerCase();
  if (msg.includes('not found')) return OperationType.CREATE;
  return OperationType.WRITE;
}
