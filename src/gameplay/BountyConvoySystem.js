import * as THREE from 'three';

const CONVOY_ROUTE = Object.freeze([
  { x: -84, z: -42 },
  { x: -84, z: 42 },
  { x: -24, z: 42 },
  { x: 24, z: 42 },
  { x: 24, z: -42 },
  { x: -24, z: -42 },
]);

export const CONVOY_REWARD_CASH = 3200;
export const CONVOY_MAX_HP = 100;
const CONVOY_RESPAWN_SEC = 45;

/**
 * Roaming armored gold bounty convoy cruiser patrolling the main loop road.
 * Ramming deals speed-scaled damage; destroying it awards a large bounty payout,
 * heat spike, and bay firework burst before respawning after a cooldown.
 */
export class BountyConvoySystem {
  constructor(scene = null) {
    this.scene = scene;
    this.route = CONVOY_ROUTE;
    this.group = scene ? new THREE.Group() : null;
    this.active = true;
    this.hp = CONVOY_MAX_HP;
    this.respawnTimer = 0;
    this.wpIndex = 1;
    this.x = CONVOY_ROUTE[0].x;
    this.z = CONVOY_ROUTE[0].z;
    this.yaw = 0;
    this.speed = 11.5;
    this._hitCooldown = 0;
    this._beacon = null;
    this._beaconAlt = null;
    this._bodyMat = null;
    this._haloMat = null;
    this._time = 0;
    this._initMesh();
  }

  _initMesh() {
    if (!this.group) return;
    this.group.name = 'bounty_convoy_truck';
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.72, roughness: 0.25 });
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.55, 5.8),
      bodyMat,
    );
    body.position.y = 1.05;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.95, 2.0),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.35 }),
    );
    cabin.position.set(0, 2.0, 0.9);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3fa4 }),
    );
    beacon.position.set(-0.55, 2.75, 0.9);
    const beaconAlt = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    beaconAlt.position.set(0.55, 2.75, 0.9);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.3, 24),
      haloMat,
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.14;
    this.group.add(body, cabin, beacon, beaconAlt, halo);
    this._beacon = beacon;
    this._beaconAlt = beaconAlt;
    this._bodyMat = bodyMat;
    this._haloMat = haloMat;
    this.group.position.set(this.x, 0, this.z);
    if (this.scene) this.scene.add(this.group);
  }

  getWaypoint() {
    if (!this.active) return null;
    return { x: this.x, z: this.z, label: 'Gold Bounty Convoy', hpRatio: this.getHealthRatio() };
  }

  getHealthRatio() {
    return Math.max(0, Math.min(1, this.hp / CONVOY_MAX_HP));
  }

  getStatusSummary(pos = null) {
    const distance = this.active && pos ? Math.hypot(pos.x - this.x, pos.z - this.z) : Infinity;
    return {
      active: this.active,
      hp: this.hp,
      hpRatio: this.getHealthRatio(),
      distance,
      respawnTimer: Math.ceil(this.respawnTimer),
    };
  }

  damage(amount, impactSpeedMs = 0) {
    if (!this.active) return { hit: false, destroyed: false, reward: 0, ramBonus: 0 };
    const dmg = Math.max(5, Number(amount) || 20);
    this.hp = Math.max(0, this.hp - dmg);
    if (this.hp <= 0) {
      this.active = false;
      this.respawnTimer = CONVOY_RESPAWN_SEC;
      if (this.group) this.group.visible = false;
      const ramBonus = Math.abs(Number(impactSpeedMs) || 0) >= 20 ? 800 : 0;
      return { hit: true, destroyed: true, reward: CONVOY_REWARD_CASH + ramBonus, ramBonus, x: this.x, z: this.z };
    }
    return { hit: true, destroyed: false, reward: 0, ramBonus: 0, hp: this.hp, x: this.x, z: this.z };
  }

  respawnNow() {
    this.active = true;
    this.hp = CONVOY_MAX_HP;
    this.respawnTimer = 0;
    this.wpIndex = 1;
    this.x = this.route[0].x;
    this.z = this.route[0].z;
    if (this.group) {
      this.group.visible = true;
      this.group.position.set(this.x, 0, this.z);
    }
  }

  /**
   * Move convoy along loop and detect vehicle ram collisions.
   * @param {number} dt
   * @param {{x:number,z:number}|null} pos
   * @param {{inVehicle?:boolean,speedMs?:number,paused?:boolean}} [opts]
   * @returns {{hit:boolean,destroyed:boolean,reward:number,hp?:number,x?:number,z?:number}}
   */
  update(dt, pos, opts = {}) {
    if (opts.paused) return { hit: false, destroyed: false, reward: 0 };
    const step = Math.min(0.1, Math.max(0, Number(dt) || 0));
    if (this._hitCooldown > 0) this._hitCooldown = Math.max(0, this._hitCooldown - step);

    if (!this.active) {
      this.respawnTimer = Math.max(0, this.respawnTimer - step);
      if (this.respawnTimer <= 0) this.respawnNow();
      return { hit: false, destroyed: false, reward: 0 };
    }

    const target = this.route[this.wpIndex];
    const dx = target.x - this.x;
    const dz = target.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.2) {
      this.wpIndex = (this.wpIndex + 1) % this.route.length;
    } else {
      const move = Math.min(dist, this.speed * step);
      this.x += (dx / dist) * move;
      this.z += (dz / dist) * move;
      this.yaw = Math.atan2(dx, dz);
    }

    if (this.group) {
      this._time += step;
      this.group.position.set(this.x, 0, this.z);
      this.group.rotation.y = this.yaw;
      const strobeA = Math.floor(this._time * 6) % 2 === 0;
      if (this._beacon) this._beacon.visible = strobeA;
      if (this._beaconAlt) this._beaconAlt.visible = !strobeA;
      const ratio = this.getHealthRatio();
      if (this._haloMat) {
        this._haloMat.color.setHex(ratio <= 0.35 ? 0xff4fa3 : 0xfbbf24);
        this._haloMat.opacity = ratio <= 0.35 ? 0.5 + Math.sin(this._time * 14) * 0.3 : 0.55;
      }
      if (this._bodyMat) {
        this._bodyMat.emissive?.setHex?.(ratio <= 0.3 ? 0x7f1d1d : (ratio <= 0.65 ? 0x78350f : 0x000000));
        this._bodyMat.emissiveIntensity = ratio <= 0.3 ? 0.45 + Math.sin(this._time * 16) * 0.2 : (ratio <= 0.65 ? 0.25 : 0);
      }
    }

    if (pos && opts.inVehicle && this._hitCooldown <= 0) {
      const playerDist = Math.hypot(pos.x - this.x, pos.z - this.z);
      const spd = Math.abs(Number(opts.speedMs) || 0);
      if (playerDist <= 4.4 && spd >= 6) {
        this._hitCooldown = 0.65;
        return this.damage(Math.min(55, Math.round(14 + spd * 1.1)), spd);
      }
    }
    return { hit: false, destroyed: false, reward: 0, ramBonus: 0 };
  }

  dispose() {
    if (this.group) {
      if (this.scene) this.scene.remove(this.group);
      this.group.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
      this.group = null;
    }
    this._beacon = null;
    this._beaconAlt = null;
    this._bodyMat = null;
    this._haloMat = null;
  }
}
