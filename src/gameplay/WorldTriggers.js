import * as THREE from 'three';
import { SIDE_GIG_HUBS } from './SideGigSystem.js';
import { STREET_RACE_CIRCUITS } from './StreetRaceSystem.js';
import { VAULT_HEIST_ANCHOR } from './VaultHeistSystem.js';
import { AIR_SEA_RACE_DEFS } from './AirSeaRaceSystem.js';

/**
 * Physical glowing in-world start rings for replayable modes:
 *   - Ocean Mirage Vault Heist
 *   - Vice Taxi Fare, Vigilante Intercept, Boat Smuggler Run
 *   - AI Rival Street Race circuits
 */

export function getWorldTriggerDefs() {
  const defs = [
    {
      id: VAULT_HEIST_ANCHOR.id,
      kind: 'heist',
      title: VAULT_HEIST_ANCHOR.title,
      prompt: 'START VAULT HEIST',
      x: VAULT_HEIST_ANCHOR.x,
      z: VAULT_HEIST_ANCHOR.z,
      radius: 6.5,
      color: 0xff3fa4,
    },
  ];

  for (const hub of SIDE_GIG_HUBS) {
    defs.push({
      id: hub.id,
      kind: 'gig',
      title: hub.label,
      prompt: `START ${hub.label.toUpperCase()}`,
      x: hub.x,
      z: hub.z,
      radius: 6.5,
      color: Number.parseInt(String(hub.color).replace('#', ''), 16) || 0xfacc15,
    });
  }

  for (const c of STREET_RACE_CIRCUITS) {
    const start = c.waypoints[0];
    if (!start) continue;
    defs.push({
      id: c.id,
      kind: 'race',
      title: c.title,
      prompt: `RACE ${c.title.toUpperCase()} ($${c.entryFee})`,
      entryFee: c.entryFee,
      x: start.x,
      z: start.z,
      radius: 7.5,
      color: c.color,
    });
  }

  for (const chal of AIR_SEA_RACE_DEFS) {
    const startX = chal.kind === 'air' ? 96 : -148;
    const startZ = chal.kind === 'air' ? 92 : 22;
    defs.push({
      id: chal.id,
      kind: 'airsea',
      raceKind: chal.kind,
      title: chal.title,
      prompt: `START ${chal.title.toUpperCase()}`,
      x: startX,
      z: startZ,
      radius: 7.5,
      color: chal.color,
    });
  }

  return defs;
}

export class WorldTriggers {
  constructor(scene = null) {
    this.scene = scene;
    this.triggers = getWorldTriggerDefs().map((t) => ({ ...t, group: null, ring: null, diamond: null }));
    this._root = null;
    this._time = 0;
    this._initMeshes();
  }

  _initMeshes() {
    if (!this.scene) return;
    const root = new THREE.Group();
    root.name = 'world_mode_triggers';

    const ringGeo = new THREE.RingGeometry(2.2, 2.75, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const diamondGeo = new THREE.OctahedronGeometry(0.45, 0);

    for (const trig of this.triggers) {
      const g = new THREE.Group();
      g.name = `trigger:${trig.id}`;
      g.position.set(trig.x, 0, trig.z);

      const ringMat = new THREE.MeshBasicMaterial({
        color: trig.color,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.14;

      const dMat = new THREE.MeshStandardMaterial({
        color: trig.color,
        emissive: trig.color,
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.55,
      });
      const diamond = new THREE.Mesh(diamondGeo, dMat);
      diamond.position.y = 2.0;

      g.add(ring, diamond);
      root.add(g);
      trig.group = g;
      trig.ring = ring;
      trig.diamond = diamond;
    }

    this.scene.add(root);
    this._root = root;
  }

  findNearbyTrigger(pos, { activeMode = false, inInterior = false } = {}) {
    if (!pos || activeMode || inInterior) return null;
    let best = null;
    let bestDist = Infinity;
    for (const t of this.triggers) {
      const d = Math.hypot((pos.x || 0) - t.x, (pos.z || 0) - t.z);
      if (d <= t.radius && d < bestDist) {
        best = t;
        bestDist = d;
      }
    }
    return best;
  }

  update(dt, { hidden = false, reducedMotion = false } = {}) {
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    this._time += safeDt;
    if (this._root) this._root.visible = !hidden;
    if (hidden || reducedMotion) return;

    for (let i = 0; i < this.triggers.length; i++) {
      const t = this.triggers[i];
      if (t.ring) {
        const s = 1 + Math.sin(this._time * 3.0 + i * 0.9) * 0.11;
        t.ring.scale.set(s, s, 1);
      }
      if (t.diamond) {
        t.diamond.position.y = 2.0 + Math.sin(this._time * 2.4 + i) * 0.26;
        t.diamond.rotation.y += safeDt * 1.9;
      }
    }
  }

  dispose() {
    if (this._root) {
      if (this.scene) this.scene.remove(this._root);
      this._root.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
      this._root = null;
    }
    this.triggers = [];
  }
}
