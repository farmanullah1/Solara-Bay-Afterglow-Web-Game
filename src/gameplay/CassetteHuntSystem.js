import * as THREE from 'three';
import { readClientPref, writeClientPref } from '../persistence/SaveManager.ts';

const STORAGE_KEY = 'palm-mirage-cassettes-v1';

export const CASSETTE_TAPES = Object.freeze([
  { id: 'tape.strip-01', title: 'Neon Sunset Side A', district: 'Ocean Mirage Strip', x: -78, y: 1.0, z: 42, reward: 250 },
  { id: 'tape.marina-02', title: 'Coral Marina Dub', district: 'Marina Crescent', x: -16, y: 1.0, z: 62, reward: 250 },
  { id: 'tape.downtown-03', title: 'Glassline Pulse 85', district: 'Downtown Mirage', x: 18, y: 1.0, z: -22, reward: 250 },
  { id: 'tape.causeway-04', title: 'Palm Bridge Electro', district: 'Coral Causeway', x: -116, y: 1.0, z: -12, reward: 250 },
  { id: 'tape.airport-05', title: 'Sunfield Afterburner', district: 'Sunfield Airport', x: 64, y: 1.0, z: 88, reward: 250 },
  { id: 'tape.bayou-06', title: 'Midnight Bayou Mix', district: 'Starlight Bayou', x: 48, y: 1.0, z: -56, reward: 250 },
  { id: 'tape.lighthouse-07', title: 'Headland Echo FM', district: 'Coral Keys', x: -152, y: 1.0, z: -50, reward: 300 },
  { id: 'tape.arcade-08', title: 'Turbo Synth Finale', district: 'Ocean Beach', x: -58, y: 1.0, z: -36, reward: 300 },
]);

export const CASSETTE_COMPLETE_BONUS = 1500;

/**
 * Collectible hidden 1985 synthwave cassette tapes with rotating neon pickups,
 * SaveManager persistence, cash/rep rewards, and map tracker positions.
 */
export class CassetteHuntSystem {
  constructor(scene = null, options = {}) {
    this.scene = scene;
    this.tapes = Array.isArray(options.tapes) ? options.tapes : CASSETTE_TAPES;
    this._storage = options.storage !== undefined ? options.storage : null;
    this.collected = new Set();
    this.group = scene ? new THREE.Group() : null;
    if (this.group) {
      this.group.name = 'cassette_hunt_group';
      scene.add(this.group);
    }
    this.meshes = new Map();
    this._time = 0;
    this._geos = [];
    this._mats = [];
    this._load();
    this._buildMeshes();
  }

  _load() {
    try {
      const raw = this._storage?.getItem
        ? this._storage.getItem(STORAGE_KEY)
        : readClientPref(STORAGE_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        const valid = new Set(this.tapes.map((t) => t.id));
        for (const id of arr) {
          if (valid.has(id)) this.collected.add(id);
        }
      }
    } catch {
      // ignore invalid saved data
    }
  }

  _save() {
    try {
      const raw = JSON.stringify(Array.from(this.collected));
      if (this._storage?.setItem) this._storage.setItem(STORAGE_KEY, raw);
      else writeClientPref(STORAGE_KEY, raw);
    } catch {
      // ignore storage errors
    }
  }

  _buildMeshes() {
    if (!this.group) return;
    const bodyGeo = new THREE.BoxGeometry(0.92, 0.56, 0.18);
    const labelGeo = new THREE.BoxGeometry(0.7, 0.24, 0.2);
    const reelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.21, 10);
    reelGeo.rotateX(Math.PI / 2);
    const ringGeo = new THREE.RingGeometry(0.95, 1.25, 20);
    const beamGeo = new THREE.CylinderGeometry(0.08, 0.28, 12, 8, 1, true);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff4fa3, emissive: 0xff1e8a, emissiveIntensity: 0.55, roughness: 0.35 });
    const labelMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const reelMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff4fa3,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this._geos.push(bodyGeo, labelGeo, reelGeo, ringGeo, beamGeo);
    this._mats.push(bodyMat, labelMat, reelMat, ringMat, beamMat);

    for (const tape of this.tapes) {
      const holder = new THREE.Group();
      holder.position.set(tape.x, tape.y, tape.z);
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const label = new THREE.Mesh(labelGeo, labelMat);
      label.position.y = 0.08;
      const reelL = new THREE.Mesh(reelGeo, reelMat);
      reelL.position.set(-0.22, -0.05, 0);
      const reelR = new THREE.Mesh(reelGeo, reelMat);
      reelR.position.set(0.22, -0.05, 0);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.88;
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 5.1;
      holder.add(body, label, reelL, reelR, ring, beam);
      holder.visible = !this.collected.has(tape.id);
      this.group.add(holder);
      this.meshes.set(tape.id, holder);
    }
  }

  getRemainingPins() {
    return this.tapes
      .filter((t) => !this.collected.has(t.id))
      .map((t) => ({ id: t.id, x: t.x, z: t.z, title: t.title, district: t.district }));
  }

  getProgress() {
    return { collected: this.collected.size, total: this.tapes.length };
  }

  findNearest(pos) {
    if (!pos) return null;
    let best = null;
    let bestDist = Infinity;
    for (const tape of this.tapes) {
      if (this.collected.has(tape.id)) continue;
      const dist = Math.hypot(pos.x - tape.x, pos.z - tape.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = tape;
      }
    }
    return best ? { tape: best, distance: bestDist } : null;
  }

  /**
   * Rotate uncollected tapes and detect pickup when player approaches within radius.
   * @param {number} dt
   * @param {{x:number,z:number}|null} pos
   * @param {{paused?:boolean,reducedMotion?:boolean}} [opts]
   * @returns {{picked:object|null,completedSet:boolean,bonus:number}}
   */
  update(dt, pos, opts = {}) {
    if (opts.paused) return { picked: null, completedSet: false, bonus: 0 };
    const step = Math.min(0.1, Math.max(0, Number(dt) || 0));
    if (!opts.reducedMotion) this._time += step;

    let picked = null;
    for (const tape of this.tapes) {
      if (this.collected.has(tape.id)) continue;
      const holder = this.meshes.get(tape.id);
      if (holder) {
        holder.rotation.y = this._time * 2.1;
        holder.position.y = tape.y + Math.sin(this._time * 3.0 + tape.x * 0.1) * 0.16;
      }
      if (!picked && pos && Math.hypot(pos.x - tape.x, pos.z - tape.z) <= 3.6) {
        this.collected.add(tape.id);
        if (holder) holder.visible = false;
        this._save();
        picked = tape;
      }
    }

    const completedSet = Boolean(picked && this.collected.size >= this.tapes.length);
    return { picked, completedSet, bonus: completedSet ? CASSETTE_COMPLETE_BONUS : 0 };
  }

  dispose() {
    if (this.group) {
      if (this.scene) this.scene.remove(this.group);
      this.group = null;
    }
    this._geos.forEach((g) => g.dispose());
    this._mats.forEach((m) => m.dispose());
    this._geos = [];
    this._mats = [];
    this.meshes.clear();
  }
}
