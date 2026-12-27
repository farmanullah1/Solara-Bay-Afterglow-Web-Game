import * as THREE from 'three';

/**
 * Multi-stage Ocean Mirage Vault Heist finale:
 *   Stage 1: Keycard Pickup (Downtown)
 *   Stage 2: Vault Breach (Hold inside Ocean Mirage Vault ring -> 3-star heat!)
 *   Stage 3: Cash Haul Extraction (Secure vault duffel bag)
 *   Stage 4: Safehouse Escape (Reach Marina Loft drop with loot)
 */

export const VAULT_HEIST_ANCHOR = Object.freeze({
  id: 'heist.ocean-mirage',
  title: 'Ocean Mirage Vault Heist',
  x: 16,
  z: -62,
  color: '#ff3fa4',
});

const HEIST_STAGES = Object.freeze([
  { id: 'keycard', label: 'Snatch Vault Keycard (Downtown)', x: 24, z: -34, radius: 6.5, holdSec: 0, color: 0x00d8f0, heatLevel: 1 },
  { id: 'breach', label: 'Hold & Crack Ocean Mirage Vault', x: 16, z: -62, radius: 7.5, holdSec: 3.5, color: 0xff3fa4, heatLevel: 3 },
  { id: 'haul', label: 'Grab Vault Cash Haul', x: -18, z: -58, radius: 6.5, holdSec: 0, color: 0xfbbf24, heatLevel: 3 },
  { id: 'escape', label: 'Escape to Marina Loft Drop', x: -102, z: 26, radius: 8.5, holdSec: 0, color: 0x4ade80, heatLevel: 0 },
]);

export class VaultHeistSystem {
  constructor(scene = null) {
    this.scene = scene;
    this.active = false;
    this.stageIndex = 0;
    this.holdProgress = 0;
    this.elapsed = 0;
    this.basePayout = 5500;
    this._marker = null;
    this._time = 0;
    this._initMarker();
  }

  _initMarker() {
    if (!this.scene) return;
    const g = new THREE.Group();
    g.name = 'vault_heist_marker';
    g.visible = false;
    const ringGeo = new THREE.RingGeometry(3.0, 3.8, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff3fa4,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.y = 0.2;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 1.2, 22, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff3fa4,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    beam.position.y = 11;
    g.add(ring, beam);
    this.scene.add(g);
    this._marker = g;
    this._ringMat = mat;
    this._beamMat = beam.material;
    this._ringMesh = ring;
    this._propGroup = null;
  }

  _clearProps() {
    if (this._propGroup && this._marker) {
      this._marker.remove(this._propGroup);
      this._propGroup.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    }
    this._propGroup = null;
  }

  _buildStageProps(stageId) {
    this._clearProps();
    if (!this._marker) return;
    const pg = new THREE.Group();
    pg.name = `heist_props_${stageId}`;

    if (stageId === 'breach' || stageId === 'haul') {
      // Steel vault door / gold bullion crate
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 1.35, 1.25),
        new THREE.MeshStandardMaterial({ color: stageId === 'breach' ? 0x334155 : 0xfbbf24, roughness: 0.35, metalness: 0.72 }),
      );
      crate.position.set(0, 0.68, 0);
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.16, 1.35),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.85 }),
      );
      trim.position.set(0, 1.28, 0);
      pg.add(crate, trim);

      // Security guard silhouette flanking the vault
      const guard = new THREE.Group();
      guard.name = 'heist_guard';
      const torso = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.82, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }),
      );
      torso.position.y = 1.05;
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.32, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.7 }),
      );
      head.position.y = 1.66;
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.08, 0.2),
        new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
      );
      visor.position.set(0, 1.68, 0.14);
      guard.add(torso, head, visor);
      guard.position.set(1.9, 0, 1.1);
      pg.add(guard);
    }

    this._marker.add(pg);
    this._propGroup = pg;
  }

  isActive() {
    return this.active;
  }

  getCurrentStage() {
    if (!this.active) return null;
    return HEIST_STAGES[this.stageIndex] || null;
  }

  start() {
    this.active = true;
    this.stageIndex = 0;
    this.holdProgress = 0;
    this.elapsed = 0;
    this._syncMarker();
    return this.getCurrentStage();
  }

  cancel() {
    this.active = false;
    this.stageIndex = 0;
    this.holdProgress = 0;
    this._clearProps();
    if (this._marker) this._marker.visible = false;
  }

  _syncMarker() {
    if (!this._marker) return;
    const st = this.getCurrentStage();
    if (!st) {
      this._clearProps();
      this._marker.visible = false;
      return;
    }
    this._marker.visible = true;
    this._marker.position.set(st.x, 0, st.z);
    this._ringMat?.color?.setHex?.(st.color);
    this._beamMat?.color?.setHex?.(st.color);
    this._buildStageProps(st.id);
  }

  getWaypoint() {
    const st = this.getCurrentStage();
    if (!st) return null;
    return {
      id: VAULT_HEIST_ANCHOR.id,
      label: `Heist ${this.stageIndex + 1}/4 · ${st.label}`,
      position: { x: st.x, y: 2.2, z: st.z },
      color: st.color,
      kind: 'heist',
    };
  }

  getHudState() {
    const st = this.getCurrentStage();
    if (!st) return null;
    const pct = st.holdSec > 0 ? ` (${Math.round((this.holdProgress / st.holdSec) * 100)}%)` : '';
    return {
      id: VAULT_HEIST_ANCHOR.id,
      title: VAULT_HEIST_ANCHOR.title,
      objective: `STAGE ${this.stageIndex + 1}/4 · ${st.label}${pct}`,
      timeLeft: Number(this.elapsed.toFixed(1)),
      position: { x: st.x, z: st.z },
    };
  }

  update(dt, focusPos, { paused = false, wantedLevel = 0, reducedMotion = false } = {}) {
    if (!this.active) return null;
    if (paused) {
      if (this._marker) this._marker.visible = false;
      return null;
    }
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    this._time += safeDt;
    this.elapsed += safeDt;
    const st = this.getCurrentStage();
    if (!st) return null;

    if (this._marker) {
      this._marker.visible = true;
      if (!reducedMotion && this._ringMesh) {
        const s = 1 + Math.sin(this._time * 4.5) * 0.14;
        this._ringMesh.scale.set(s, s, 1);
      }
    }

    if (!focusPos) return null;
    const dist = Math.hypot((focusPos.x || 0) - st.x, (focusPos.z || 0) - st.z);
    if (dist <= st.radius) {
      if (st.holdSec > 0) {
        this.holdProgress += safeDt;
        if (this.holdProgress < st.holdSec) {
          return {
            cracking: true,
            progress: Math.min(1, this.holdProgress / st.holdSec),
          };
        }
      }

      this.holdProgress = 0;
      if (this.stageIndex + 1 < HEIST_STAGES.length) {
        this.stageIndex += 1;
        this._syncMarker();
        const next = this.getCurrentStage();
        return {
          stageAdvanced: true,
          stage: this.stageIndex + 1,
          totalStages: HEIST_STAGES.length,
          label: next.label,
          heatLevel: st.heatLevel,
        };
      }

      const speedBonus = this.elapsed < 120 ? 1200 : this.elapsed < 180 ? 600 : 0;
      const heatBonus = wantedLevel > 0 ? wantedLevel * 350 : 0;
      const reward = this.basePayout + speedBonus + heatBonus;
      const completed = {
        id: VAULT_HEIST_ANCHOR.id,
        title: VAULT_HEIST_ANCHOR.title,
        reward,
        elapsed: Number(this.elapsed.toFixed(2)),
        speedBonus,
        heatBonus,
      };
      this.cancel();
      return { completed };
    }

    if (st.holdSec > 0 && this.holdProgress > 0) {
      this.holdProgress = Math.max(0, this.holdProgress - safeDt * 0.5);
    }
    return null;
  }

  dispose() {
    this._clearProps();
    if (this._marker) {
      if (this.scene) this.scene.remove(this._marker);
      this._marker.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
      this._marker = null;
      this._ringMat = null;
      this._beamMat = null;
      this._ringMesh = null;
    }
    this.active = false;
  }
}
