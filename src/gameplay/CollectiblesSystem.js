import * as THREE from 'three';
import { audio } from '../audio/AudioSystem.js';

const VINYL_LOCATIONS = [
  { id: 'vinyl.marina-pier', label: 'Breakwater Pier Contraband', x: -104, z: -78 },
  { id: 'vinyl.club-afterglow', label: 'Club Mirage Back-Alley Stash', x: -94, z: 42 },
  { id: 'vinyl.promenade-south', label: 'Ocean Mirage Strip Package', x: -112, z: 92 },
  { id: 'vinyl.garage-alley', label: "Sal's Garage Contraband", x: -45, z: -18 },
  { id: 'vinyl.downtown-plaza', label: 'Mirage Downtown Stash', x: 30, z: 0 },
  { id: 'vinyl.glassline-tower', label: 'Neon Plaza Package', x: 78, z: -60 },
  { id: 'vinyl.palmetto-corner', label: 'Estate Heights Wall Stash', x: 60, z: 86 },
  { id: 'vinyl.north-pier', label: 'North Promenade Package', x: -104, z: 72 },
  { id: 'contraband.bayou-boardwalk', label: 'Gator Mist Boardwalk Stash', x: 92, z: 34 },
  { id: 'contraband.bayou-shack', label: 'Gator Mist Stilt Shack Package', x: 108, z: 48 },
  { id: 'contraband.salazar-wall', label: 'Salazar Mansion Outer Wall', x: 12, z: 92 },
  { id: 'contraband.palm-mall', label: 'Palm Mall Neon Rooftop Drop', x: 76, z: -24 },
];

export const CONTRABAND_LOCATIONS = VINYL_LOCATIONS;

export class CollectiblesSystem {
  constructor(scene = null) {
    this.scene = scene;
    this.collected = new Set();
    this.items = [];
    this.rewardEach = 250;
    this.setBonus = 2500;
    this.bonusAwarded = false;
  }

  init() {
    if (!this.scene) return;
    const geo = new THREE.OctahedronGeometry(0.55, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff3fa4,
      emissive: 0x00f0ff,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.6,
    });
    for (const loc of VINYL_LOCATIONS) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(loc.x, 1.3, loc.z);
      mesh.visible = !this.collected.has(loc.id);
      this.scene.add(mesh);
      this.items.push({ ...loc, mesh });
    }
  }

  update(dt, totalTime, playerPos, onCollect) {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (this.collected.has(item.id)) continue;
      if (item.mesh) {
        item.mesh.rotation.y = totalTime * 2.2 + i;
        item.mesh.position.y = 1.3 + Math.sin(totalTime * 3 + i) * 0.22;
      }
      if (playerPos) {
        const dx = playerPos.x - item.x;
        const dz = playerPos.z - item.z;
        if (dx * dx + dz * dz < 6.25) {
          this.collect(item.id, onCollect);
        }
      }
    }
  }

  collect(id, onCollect) {
    if (this.collected.has(id)) return false;
    this.collected.add(id);
    const item = this.items.find(x => x.id === id) || VINYL_LOCATIONS.find(x => x.id === id);
    if (item && item.mesh) item.mesh.visible = false;

    let cash = this.rewardEach;
    const allDone = this.collected.size === VINYL_LOCATIONS.length;
    if (allDone && !this.bonusAwarded) {
      this.bonusAwarded = true;
      cash += this.setBonus;
    }
    audio.playBeep(880, 'triangle', 0.16);
    if (onCollect) {
      onCollect({
        id,
        label: item?.label || 'Hidden Contraband Package',
        count: this.collected.size,
        total: VINYL_LOCATIONS.length,
        cash,
        allDone,
      });
    }
    return true;
  }

  toSaveData() {
    return {
      collectedVinyls: Array.from(this.collected),
      vinylBonusAwarded: this.bonusAwarded,
    };
  }

  fromSaveData(data) {
    if (!data) return;
    if (Array.isArray(data.collectedVinyls)) {
      this.collected = new Set(data.collectedVinyls.filter(id => typeof id === 'string'));
    }
    this.bonusAwarded = !!data.vinylBonusAwarded;
    for (const item of this.items) {
      if (item.mesh) item.mesh.visible = !this.collected.has(item.id);
    }
  }

  getCount() { return this.collected.size; }
  getTotal() { return VINYL_LOCATIONS.length; }
}
