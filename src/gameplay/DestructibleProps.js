import * as THREE from 'three';

export const DESTRUCTIBLE_PROP_SPOTS = Object.freeze([
  // Ocean Mirage Strip boardwalk cones & crates
  { id: 'prop.strip.1', kind: 'cone', x: -74, z: 18 },
  { id: 'prop.strip.2', kind: 'cone', x: -74, z: 22 },
  { id: 'prop.strip.3', kind: 'crate', x: -72, z: 32 },
  { id: 'prop.strip.4', kind: 'stanchion', x: -82, z: 10 },
  { id: 'prop.strip.5', kind: 'cone', x: -90, z: 36 },
  { id: 'prop.strip.6', kind: 'crate', x: -68, z: -8 },
  { id: 'prop.strip.7', kind: 'stanchion', x: -68, z: -12 },
  { id: 'prop.strip.8', kind: 'cone', x: -80, z: -24 },
  // Marina Crescent promenade
  { id: 'prop.marina.1', kind: 'crate', x: -34, z: 48 },
  { id: 'prop.marina.2', kind: 'cone', x: -30, z: 48 },
  { id: 'prop.marina.3', kind: 'stanchion', x: -16, z: 58 },
  { id: 'prop.marina.4', kind: 'crate', x: -48, z: 42 },
  // Downtown Mirage Plaza
  { id: 'prop.downtown.1', kind: 'cone', x: 8, z: -18 },
  { id: 'prop.downtown.2', kind: 'cone', x: 12, z: -18 },
  { id: 'prop.downtown.3', kind: 'stanchion', x: 22, z: -10 },
  { id: 'prop.downtown.4', kind: 'crate', x: 4, z: -34 },
  // Coral Causeway & Airport approach
  { id: 'prop.causeway.1', kind: 'cone', x: -108, z: -10 },
  { id: 'prop.causeway.2', kind: 'cone', x: -112, z: -10 },
  { id: 'prop.airport.1', kind: 'crate', x: 46, z: 78 },
  { id: 'prop.airport.2', kind: 'stanchion', x: 52, z: 78 },
  { id: 'prop.airport.3', kind: 'cone', x: 28, z: 92 },
  { id: 'prop.airport.4', kind: 'crate', x: 22, z: 76 },
]);

const BASE_CASH_BY_KIND = Object.freeze({ cone: 15, crate: 25, stanchion: 20 });
const COMBO_WINDOW_SEC = 4.5;
const RESPAWN_SEC = 25;
const MAX_SPARKS = 36;

/**
 * Pooled destructible roadside props (cones, crates, neon stanchions) with
 * ballistic tumble, spark bursts, smash combo multipliers, and distant respawn.
 */
export class DestructibleProps {
  /**
   * @param {THREE.Scene|null} scene
   * @param {{spots?:Array<object>}} [options]
   */
  constructor(scene = null, options = {}) {
    this.scene = scene;
    this.spots = Array.isArray(options.spots) ? options.spots : DESTRUCTIBLE_PROP_SPOTS;
    this.group = scene ? new THREE.Group() : null;
    if (this.group) {
      this.group.name = 'destructible_props_group';
      scene.add(this.group);
    }

    this.props = [];
    this.sparks = [];
    this.comboCount = 0;
    this.comboTimer = 0;
    this.totalSmashed = 0;
    this._sparkCursor = 0;

    this._coneGeo = null;
    this._crateGeo = null;
    this._stanchionGeo = null;
    this._sparkGeo = null;
    this._mats = {};

    this._init();
  }

  _init() {
    if (this.group) {
      this._coneGeo = new THREE.ConeGeometry(0.36, 0.92, 6);
      this._crateGeo = new THREE.BoxGeometry(0.95, 0.9, 0.95);
      this._stanchionGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.05, 8);
      this._sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);

      this._mats = {
        cone: new THREE.MeshStandardMaterial({ color: 0xff6b2b, roughness: 0.45, emissive: 0x331100, emissiveIntensity: 0.25 }),
        crate: new THREE.MeshStandardMaterial({ color: 0xc28a4f, roughness: 0.85, metalness: 0.05 }),
        stanchion: new THREE.MeshStandardMaterial({ color: 0x00e5ff, roughness: 0.3, emissive: 0x00b8d4, emissiveIntensity: 0.65 }),
        sparkGold: new THREE.MeshBasicMaterial({ color: 0xfde047 }),
        sparkPink: new THREE.MeshBasicMaterial({ color: 0xff4fa3 }),
      };
    }

    for (const spot of this.spots) {
      const yBase = spot.kind === 'crate' ? 0.45 : (spot.kind === 'cone' ? 0.46 : 0.52);
      let mesh = null;
      if (this.group) {
        const geo = spot.kind === 'crate'
          ? this._crateGeo
          : (spot.kind === 'cone' ? this._coneGeo : this._stanchionGeo);
        mesh = new THREE.Mesh(geo, this._mats[spot.kind] || this._mats.cone);
        mesh.position.set(spot.x, yBase, spot.z);
        mesh.castShadow = true;
        this.group.add(mesh);
      }
      this.props.push({
        ...spot,
        yBase,
        mesh,
        state: 'intact', // intact | flying | broken
        respawnTimer: 0,
        flyTimer: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        rz: 0,
      });
    }

    if (this.group) {
      for (let i = 0; i < MAX_SPARKS; i += 1) {
        const m = new THREE.Mesh(this._sparkGeo, i % 2 === 0 ? this._mats.sparkGold : this._mats.sparkPink);
        m.visible = false;
        this.group.add(m);
        this.sparks.push({ mesh: m, life: 0, maxLife: 0.45, vx: 0, vy: 0, vz: 0 });
      }
    }
  }

  _emitSparks(x, y, z, count = 7) {
    if (this.sparks.length === 0) return;
    for (let i = 0; i < count; i += 1) {
      const s = this.sparks[this._sparkCursor];
      this._sparkCursor = (this._sparkCursor + 1) % this.sparks.length;
      const angle = (i / count) * Math.PI * 2 + (x + z) * 0.17;
      const spd = 4.5 + (i % 3) * 2.1;
      s.life = 0.42;
      s.maxLife = 0.42;
      s.vx = Math.cos(angle) * spd;
      s.vy = 3.8 + (i % 4) * 1.1;
      s.vz = Math.sin(angle) * spd;
      s.mesh.position.set(x, y + 0.35, z);
      s.mesh.scale.setScalar(1);
      s.mesh.visible = true;
    }
  }

  getComboMultiplier() {
    return Math.min(5, Math.max(1, 1 + Math.floor(this.comboCount / 2)));
  }

  getIntactCount() {
    let n = 0;
    for (const p of this.props) {
      if (p.state === 'intact') n += 1;
    }
    return n;
  }

  getComboState() {
    return {
      count: this.comboCount,
      multiplier: this.getComboMultiplier(),
      timerRatio: this.comboTimer > 0 ? Math.max(0, Math.min(1, this.comboTimer / COMBO_WINDOW_SEC)) : 0,
      totalSmashed: this.totalSmashed,
    };
  }

  /**
   * Tick prop physics, spark bursts, combo window, and player collisions.
   * @param {number} dt
   * @param {{x:number,y?:number,z:number}|null} pos
   * @param {{speedMs?:number,inVehicle?:boolean,paused?:boolean,headingYaw?:number}} [opts]
   * @returns {Array<{id:string,kind:string,cash:number,combo:number,multiplier:number,x:number,z:number}>}
   */
  update(dt, pos, opts = {}) {
    if (opts.paused) return [];
    const step = Math.min(0.1, Math.max(0, Number(dt) || 0));
    if (step <= 0) return [];

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - step);
      if (this.comboTimer === 0) this.comboCount = 0;
    }

    const hits = [];
    const speedMs = Math.max(0, Number(opts.speedMs) || 0);
    const hitRadius = opts.inVehicle ? 2.65 : 1.45;
    const minSpeed = opts.inVehicle ? 2.2 : 1.6;
    const canSmash = Boolean(pos) && speedMs >= minSpeed;

    for (const p of this.props) {
      if (p.state === 'intact') {
        if (canSmash && Math.hypot(pos.x - p.x, pos.z - p.z) <= hitRadius) {
          p.state = 'flying';
          p.flyTimer = 1.6;
          p.respawnTimer = RESPAWN_SEC;
          const dx = p.x - pos.x;
          const dz = p.z - pos.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          const launch = Math.min(18, 6.5 + speedMs * 0.65);
          p.vx = (dx / len) * launch;
          p.vz = (dz / len) * launch;
          p.vy = 5.5 + Math.min(6, speedMs * 0.18);
          p.rx = 6.5;
          p.rz = -5.2;

          this.comboCount += 1;
          this.comboTimer = COMBO_WINDOW_SEC;
          this.totalSmashed += 1;
          const multiplier = this.getComboMultiplier();
          const cash = (BASE_CASH_BY_KIND[p.kind] || 15) * multiplier;
          this._emitSparks(p.x, p.yBase, p.z, 7);
          hits.push({ id: p.id, kind: p.kind, cash, combo: this.comboCount, multiplier, x: p.x, z: p.z });
        }
      } else if (p.state === 'flying') {
        p.flyTimer -= step;
        p.respawnTimer -= step;
        p.vy -= 18 * step;
        if (p.mesh) {
          p.mesh.position.x += p.vx * step;
          p.mesh.position.y = Math.max(0.25, p.mesh.position.y + p.vy * step);
          p.mesh.position.z += p.vz * step;
          p.mesh.rotation.x += p.rx * step;
          p.mesh.rotation.z += p.rz * step;
        }
        if (p.flyTimer <= 0) {
          p.state = 'broken';
          if (p.mesh) p.mesh.visible = false;
        }
      } else if (p.state === 'broken') {
        p.respawnTimer -= step;
        const farEnough = !pos || Math.hypot(pos.x - p.x, pos.z - p.z) > 22;
        if (p.respawnTimer <= 0 && farEnough) {
          p.state = 'intact';
          if (p.mesh) {
            p.mesh.visible = true;
            p.mesh.position.set(p.x, p.yBase, p.z);
            p.mesh.rotation.set(0, 0, 0);
          }
        }
      }
    }

    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life = Math.max(0, s.life - step);
      if (s.life <= 0) {
        s.mesh.visible = false;
        continue;
      }
      s.vy -= 16 * step;
      s.mesh.position.x += s.vx * step;
      s.mesh.position.y += s.vy * step;
      s.mesh.position.z += s.vz * step;
      s.mesh.scale.setScalar(s.life / s.maxLife);
    }

    return hits;
  }

  dispose() {
    if (this.group) {
      if (this.scene) this.scene.remove(this.group);
      this.group = null;
    }
    this._coneGeo?.dispose();
    this._crateGeo?.dispose();
    this._stanchionGeo?.dispose();
    this._sparkGeo?.dispose();
    Object.values(this._mats).forEach((m) => m?.dispose?.());
    this._mats = {};
    this.props = [];
    this.sparks = [];
  }
}
