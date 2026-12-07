import * as THREE from 'three';
import { audio } from '../audio/AudioSystem.js';

const FARE_SPOTS = [
  { name: 'Marina Pier', x: -96, z: -78 },
  { name: 'Club Afterglow', x: -86, z: 42 },
  { name: 'Downtown Plaza', x: 30, z: 12 },
  { name: 'Glassline Tower', x: 75, z: -60 },
  { name: 'Palmetto Heights', x: 60, z: 78 },
  { name: 'Breakwater Works', x: -30, z: -84 },
];

export class TaxiJobSystem {
  constructor(scene = null) {
    this.scene = scene;
    this.active = false;
    this.target = null;
    this.timer = 0;
    this.reward = 0;
    this.completedCount = 0;
    this.marker = null;
    if (this.scene) {
      const geo = new THREE.CylinderGeometry(2.4, 2.4, 0.25, 20);
      const mat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.65 });
      this.marker = new THREE.Mesh(geo, mat);
      this.marker.visible = false;
      this.scene.add(this.marker);
    }
  }

  start(playerPos, indexOverride = null) {
    if (this.active) return false;
    const candidates = FARE_SPOTS.filter(s => !playerPos || Math.hypot(s.x - playerPos.x, s.z - playerPos.z) > 35);
    const pool = candidates.length ? candidates : FARE_SPOTS;
    const idx = indexOverride !== null ? indexOverride % pool.length : Math.floor(Math.random() * pool.length);
    this.target = pool[idx];
    const dist = playerPos ? Math.hypot(this.target.x - playerPos.x, this.target.z - playerPos.z) : 80;
    this.timer = Math.max(30, Math.round(dist * 0.48));
    this.reward = Math.round(250 + dist * 2.2);
    this.active = true;
    if (this.marker) {
      this.marker.position.set(this.target.x, 0.15, this.target.z);
      this.marker.visible = true;
    }
    audio.playBeep(620, 'triangle', 0.12);
    return { target: this.target, timer: this.timer, reward: this.reward };
  }

  cancel() {
    this.active = false;
    this.target = null;
    if (this.marker) this.marker.visible = false;
  }

  update(dt, totalTime, playerPos, inVehicle) {
    if (!this.active || !this.target) return null;
    if (!inVehicle) {
      this.cancel();
      return { status: 'failed', reason: 'left_vehicle' };
    }
    this.timer -= dt;
    if (this.marker) {
      this.marker.scale.setScalar(1 + Math.sin(totalTime * 5) * 0.1);
    }
    if (this.timer <= 0) {
      this.cancel();
      audio.playBeep(180, 'sawtooth', 0.2);
      return { status: 'failed', reason: 'timeout' };
    }
    if (playerPos) {
      const dx = playerPos.x - this.target.x;
      const dz = playerPos.z - this.target.z;
      if (dx * dx + dz * dz < 25) {
        const reward = this.reward;
        const name = this.target.name;
        this.completedCount++;
        this.cancel();
        audio.playBeep(860, 'triangle', 0.18);
        return { status: 'completed', reward, name, completedCount: this.completedCount };
      }
    }
    return null;
  }
}
