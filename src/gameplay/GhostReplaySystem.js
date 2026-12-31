import * as THREE from 'three';
import { readJsonPref, writeJsonPref } from '../persistence/SaveManager.ts';

/**
 * Quantized ghost replay capture, compact serialization (≤ 12 KB, Firestore-safe),
 * local PB storage, holographic teal pace car renderer, and live split delta calculator.
 */

export const GHOST_BOARD_IDS = Object.freeze(['dyno-quarter-mile', 'street-races']);
export const GHOST_MAX_SAMPLES = 480;
export const GHOST_MAX_ENCODED_LEN = 12000;
export const GHOST_SAMPLE_RATE_HZ = 8;
const GHOST_STORAGE_KEY = 'palm_mirage_ghosts_v1';
const GHOST_PATH_RE = /^[0-9,\-|]+$/;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Encodes [{ x, z, yaw }] samples as quantized integer tuples "x,z,yaw|x,z,yaw|..."
 * with 0.1m position precision and 0.01rad yaw precision.
 */
export function encodeGhostPath(samples = [], maxSamples = GHOST_MAX_SAMPLES) {
  if (!Array.isArray(samples) || samples.length === 0) return '';
  const capped = samples.slice(0, Math.max(1, Math.min(GHOST_MAX_SAMPLES, maxSamples)));
  const parts = [];
  for (let i = 0; i < capped.length; i++) {
    const s = capped[i];
    const qx = Math.round((Number(s?.x) || 0) * 10);
    const qz = Math.round((Number(s?.z) || 0) * 10);
    const qy = Math.round((Number(s?.yaw) || 0) * 100);
    parts.push(`${qx},${qz},${qy}`);
  }
  const encoded = parts.join('|');
  return encoded.length <= GHOST_MAX_ENCODED_LEN ? encoded : encoded.slice(0, GHOST_MAX_ENCODED_LEN).replace(/\|[^|]*$/, '');
}

/**
 * Decodes a compact quantized ghost string back into [{ t, x, z, yaw }].
 */
export function decodeGhostPath(encoded = '', sampleRateHz = GHOST_SAMPLE_RATE_HZ) {
  if (typeof encoded !== 'string' || !encoded.trim() || encoded.length > GHOST_MAX_ENCODED_LEN) return [];
  const clean = encoded.trim();
  if (!GHOST_PATH_RE.test(clean)) return [];
  const hz = clamp(Math.round(Number(sampleRateHz) || GHOST_SAMPLE_RATE_HZ), 4, 12);
  const dt = 1 / hz;
  const rows = clean.split('|');
  const out = [];
  for (let i = 0; i < rows.length && i < GHOST_MAX_SAMPLES; i++) {
    const seg = rows[i].split(',');
    if (seg.length !== 3) continue;
    const x = Number(seg[0]) / 10;
    const z = Number(seg[1]) / 10;
    const yaw = Number(seg[2]) / 100;
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(yaw)) continue;
    out.push({ t: Number((i * dt).toFixed(3)), x, z, yaw });
  }
  return out;
}

/**
 * Linearly interpolates ghost pose at elapsedSec.
 */
export function sampleGhostAtTime(samples = [], elapsedSec = 0) {
  if (!Array.isArray(samples) || samples.length === 0) return null;
  if (samples.length === 1) return { x: samples[0].x, z: samples[0].z, yaw: samples[0].yaw, finished: true };
  const t = Math.max(0, Number(elapsedSec) || 0);
  const last = samples[samples.length - 1];
  if (t >= last.t) return { x: last.x, z: last.z, yaw: last.yaw, finished: true };

  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = Math.max(0.0001, b.t - a.t);
      const u = clamp((t - a.t) / span, 0, 1);
      // Shortest-angle lerp for yaw
      let dYaw = b.yaw - a.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      return {
        x: a.x + (b.x - a.x) * u,
        z: a.z + (b.z - a.z) * u,
        yaw: a.yaw + dYaw * u,
        finished: false,
      };
    }
  }
  return { x: last.x, z: last.z, yaw: last.yaw, finished: true };
}

/**
 * Computes time split delta against ghost pace based on distance covered.
 */
export function computeSplitDelta(elapsedSec, playerDistMeters, totalDistMeters, ghostTotalSec) {
  const ghostTotal = Number(ghostTotalSec);
  const totalDist = Number(totalDistMeters);
  if (!Number.isFinite(ghostTotal) || ghostTotal <= 0 || !Number.isFinite(totalDist) || totalDist <= 0) {
    return null;
  }
  const progress = clamp((Number(playerDistMeters) || 0) / totalDist, 0, 1);
  if (progress <= 0.02) return null;
  const expectedSec = ghostTotal * progress;
  const deltaSec = Number(((Number(elapsedSec) || 0) - expectedSec).toFixed(2));
  const ahead = deltaSec <= 0;
  const sign = ahead ? '-' : '+';
  return {
    deltaSec,
    ahead,
    label: `${sign}${Math.abs(deltaSec).toFixed(2)}s`,
  };
}

function makeHoloGhostCarMesh() {
  const g = new THREE.Group();
  g.name = 'ghost_pace_car';
  const bodyMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x99f6e4,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.68, 4.2), bodyMat);
  chassis.position.y = 0.56;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 1.85), bodyMat);
  cabin.position.set(0, 1.12, -0.15);
  const cage = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.7, 4.22), wireMat);
  cage.position.y = 0.56;
  g.add(chassis, cabin, cage);
  return g;
}

export class GhostReplaySystem {
  constructor(scene = null) {
    this.scene = scene;
    this.recording = false;
    this.activeBoardId = null;
    this.recordElapsed = 0;
    this._sampleAccum = 0;
    this.recordSamples = [];
    this.playbackGhost = null;
    this.playbackSamples = [];
    this.playbackElapsed = 0;
    this.lastSplit = null;
    this._ghostMesh = null;
    this._localGhosts = {};
    this._loadLocalGhosts();
  }

  _loadLocalGhosts() {
    try {
      const parsed = readJsonPref(GHOST_STORAGE_KEY, null);
      if (parsed && typeof parsed === 'object') this._localGhosts = parsed;
    } catch {
      this._localGhosts = {};
    }
  }

  _saveLocalGhosts() {
    try {
      writeJsonPref(GHOST_STORAGE_KEY, this._localGhosts);
    } catch {}
  }

  getLocalGhost(boardId) {
    const entry = this._localGhosts[boardId];
    if (!entry || typeof entry.encodedPath !== 'string') return null;
    return entry;
  }

  setChallengerGhost(boardId, ghostEntry) {
    if (!ghostEntry || typeof ghostEntry.encodedPath !== 'string') return false;
    const decoded = decodeGhostPath(ghostEntry.encodedPath, ghostEntry.sampleRateHz || GHOST_SAMPLE_RATE_HZ);
    if (decoded.length < 2) return false;
    this.playbackGhost = {
      boardId,
      displayName: String(ghostEntry.displayName || 'GHOST').slice(0, 24),
      vehicleLabel: String(ghostEntry.vehicleLabel || 'GT COUPE').slice(0, 32),
      totalSec: Number(ghostEntry.totalSec) || decoded[decoded.length - 1].t,
      sampleRateHz: ghostEntry.sampleRateHz || GHOST_SAMPLE_RATE_HZ,
      encodedPath: ghostEntry.encodedPath,
    };
    this.playbackSamples = decoded;
    this.playbackElapsed = 0;
    this._ensureGhostMesh();
    return true;
  }

  _ensureGhostMesh() {
    if (!this.scene || this._ghostMesh) return;
    this._ghostMesh = makeHoloGhostCarMesh();
    this._ghostMesh.visible = false;
    this.scene.add(this._ghostMesh);
  }

  startRun(boardId, challengerOverride = null) {
    const safeBoard = GHOST_BOARD_IDS.includes(boardId) ? boardId : 'dyno-quarter-mile';
    this.activeBoardId = safeBoard;
    this.recording = true;
    this.recordElapsed = 0;
    this._sampleAccum = 0;
    this.recordSamples = [];
    this.lastSplit = null;

    const chosen = challengerOverride || this.getLocalGhost(safeBoard);
    if (chosen) {
      this.setChallengerGhost(safeBoard, chosen);
    } else {
      this.playbackGhost = null;
      this.playbackSamples = [];
      if (this._ghostMesh) this._ghostMesh.visible = false;
    }
  }

  recordTick(dt, pos, yaw = 0, { distMeters = 0, totalDistMeters = 0 } = {}) {
    if (!this.recording || !pos) return null;
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    this.recordElapsed += safeDt;
    this._sampleAccum += safeDt;
    const interval = 1 / GHOST_SAMPLE_RATE_HZ;
    if (this._sampleAccum >= interval || this.recordSamples.length === 0) {
      this._sampleAccum = Math.max(0, this._sampleAccum - interval);
      if (this.recordSamples.length < GHOST_MAX_SAMPLES) {
        this.recordSamples.push({ x: Number(pos.x) || 0, z: Number(pos.z) || 0, yaw: Number(yaw) || 0 });
      }
    }

    let pose = null;
    if (this.playbackSamples.length >= 2) {
      this.playbackElapsed += safeDt;
      pose = sampleGhostAtTime(this.playbackSamples, this.playbackElapsed);
      if (this._ghostMesh && pose) {
        this._ghostMesh.visible = true;
        this._ghostMesh.position.set(pose.x, 0, pose.z);
        this._ghostMesh.rotation.y = pose.yaw;
      }
      this.lastSplit = computeSplitDelta(
        this.recordElapsed,
        distMeters,
        totalDistMeters,
        this.playbackGhost?.totalSec,
      );
    }
    return { pose, split: this.lastSplit };
  }

  finishRun(totalSec, { displayName = 'MAKO', vehicleLabel = 'GT COUPE' } = {}) {
    if (!this.recording) return null;
    const boardId = this.activeBoardId || 'dyno-quarter-mile';
    const cleanTime = Number(totalSec || this.recordElapsed || 0);
    const encodedPath = encodeGhostPath(this.recordSamples);
    this.recording = false;
    if (this._ghostMesh) this._ghostMesh.visible = false;

    const existing = this.getLocalGhost(boardId);
    const isPb = !existing || (cleanTime > 0 && cleanTime < Number(existing.totalSec));
    const record = {
      boardId,
      displayName: String(displayName || 'MAKO').slice(0, 24),
      vehicleLabel: String(vehicleLabel || 'GT COUPE').slice(0, 32),
      totalSec: Number(cleanTime.toFixed(2)),
      sampleRateHz: GHOST_SAMPLE_RATE_HZ,
      encodedPath,
      updatedAtIso: new Date().toISOString(),
    };
    if (isPb && encodedPath.length > 0 && cleanTime >= 3) {
      this._localGhosts[boardId] = record;
      this._saveLocalGhosts();
    }
    return { boardId, isPersonalBest: isPb, ghost: record };
  }

  cancelRun() {
    this.recording = false;
    this.recordSamples = [];
    this.lastSplit = null;
    if (this._ghostMesh) this._ghostMesh.visible = false;
  }

  dispose() {
    this.cancelRun();
    if (this._ghostMesh && this.scene) {
      this.scene.remove(this._ghostMesh);
      this._ghostMesh.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    }
    this._ghostMesh = null;
  }
}
