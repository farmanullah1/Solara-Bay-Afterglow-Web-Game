import * as THREE from 'three';
import { audio } from '../audio/AudioSystem.js';
import { validatePickupDefinition } from '../persistence/ContentValidator.js';
import { getWeapon } from '../data/combat/equipment-catalog.js';

export const WORLD_PICKUPS = [
  { id: 'pickup.health-marina', kind: 'health', label: 'First Aid Kit', position: [-88, 0, -28], amount: 40, respawnSeconds: 45, oneTime: false },
  { id: 'pickup.health-clinic', kind: 'health', label: 'Medical Pack', position: [38, 0, -48], amount: 50, respawnSeconds: 45, oneTime: false },
  { id: 'pickup.armor-armory', kind: 'armor', label: 'Kevlar Vest', position: [-85, 0, -35], amount: 50, respawnSeconds: 60, oneTime: false },
  { id: 'pickup.armor-docks', kind: 'armor', label: 'Dockside Vest', position: [-96, 0, -92], amount: 50, respawnSeconds: 60, oneTime: false },
  { id: 'pickup.ammo-pistol', kind: 'ammo', label: '9mm Ammo Case', position: [-42, 0, -6], amount: 30, weaponId: 'weapon.service-pistol', respawnSeconds: 45, oneTime: false },
  { id: 'pickup.ammo-rifle', kind: 'ammo', label: '7.62mm Ammo Case', position: [74, 0, -68], amount: 20, weaponId: 'weapon.marksman-rifle', respawnSeconds: 50, oneTime: false },
  { id: 'pickup.cash-pier', kind: 'cash', label: 'Harbor Cash Stash', position: [-114, 0, -44], amount: 350, respawnSeconds: 0, oneTime: true },
  { id: 'pickup.cash-afterglow', kind: 'cash', label: 'Alleyway Stash', position: [-86, 0, 52], amount: 400, respawnSeconds: 0, oneTime: true },
  { id: 'pickup.cash-glassline', kind: 'cash', label: 'Plaza Envelope', position: [68, 0, -18], amount: 500, respawnSeconds: 0, oneTime: true },
];

const KIND_COLORS = {
  health: 0x4ade80,
  armor: 0x60a5fa,
  ammo: 0xfacc15,
  cash: 0xffb48a,
};

export class PickupSystem {
  constructor(scene = null, definitions = WORLD_PICKUPS) {
    this.scene = scene;
    this.collectedOneTime = new Set();
    this.items = [];
    for (const raw of definitions) {
      const res = validatePickupDefinition(raw);
      if (res.valid && res.sanitized) {
        this.items.push({
          ...res.sanitized,
          cooldown: 0,
          mesh: null,
        });
      }
    }
  }

  init() {
    if (!this.scene) return;
    const geo = new THREE.BoxGeometry(0.65, 0.45, 0.65);
    for (const item of this.items) {
      const color = KIND_COLORS[item.kind] || 0xffffff;
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.7,
        roughness: 0.35,
        metalness: 0.3,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(item.position[0], 0.65, item.position[2]);
      mesh.visible = this.isAvailable(item);
      this.scene.add(mesh);
      item.mesh = mesh;
    }
  }

  isAvailable(item) {
    if (!item) return false;
    if (item.oneTime && this.collectedOneTime.has(item.id)) return false;
    return item.cooldown <= 0;
  }

  getNearestAvailable(pos, radius = 4.0) {
    if (!pos) return null;
    let best = null;
    let bestD = radius;
    for (const item of this.items) {
      if (!this.isAvailable(item)) continue;
      const d = Math.hypot(pos.x - item.position[0], pos.z - item.position[2]);
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    return best;
  }

  tryCollect(itemOrId, { playerState, economy, combat } = {}) {
    const item = typeof itemOrId === 'string'
      ? this.items.find((x) => x.id === itemOrId)
      : itemOrId;
    if (!item || !this.isAvailable(item)) {
      return { collected: false, reason: 'unavailable' };
    }

    if (item.kind === 'health') {
      const cur = playerState?.health ?? 100;
      if (cur >= 100) return { collected: false, reason: 'cap_full', label: 'HEALTH FULL' };
      const next = Math.min(100, cur + item.amount);
      playerState.health = next;
      item.cooldown = item.respawnSeconds || 45;
      if (item.mesh) item.mesh.visible = false;
      audio.playBeep(720, 'triangle', 0.12);
      return { collected: true, kind: 'health', added: next - cur, item };
    }

    if (item.kind === 'armor') {
      const cur = playerState?.armor ?? 0;
      if (cur >= 100) return { collected: false, reason: 'cap_full', label: 'ARMOR FULL' };
      const next = Math.min(100, cur + item.amount);
      playerState.armor = next;
      item.cooldown = item.respawnSeconds || 60;
      if (item.mesh) item.mesh.visible = false;
      audio.playBeep(640, 'triangle', 0.12);
      return { collected: true, kind: 'armor', added: next - cur, item };
    }

    if (item.kind === 'ammo') {
      if (!combat) return { collected: false, reason: 'no_combat' };
      const targetId = item.weaponId || combat.getWeaponId?.() || 'weapon.service-pistol';
      const w = getWeapon(targetId);
      const rec = combat.getAmmoRecord?.(targetId);
      if (!rec || w.type !== 'ranged') {
        return { collected: false, reason: 'not_applicable' };
      }
      const maxRes = w.maxReserveAmmo || 120;
      if (rec.reserve >= maxRes) return { collected: false, reason: 'cap_full', label: 'AMMO FULL' };
      const added = Math.min(item.amount, maxRes - rec.reserve);
      rec.reserve += added;
      item.cooldown = item.respawnSeconds || 45;
      if (item.mesh) item.mesh.visible = false;
      audio.playBeep(560, 'triangle', 0.1);
      return { collected: true, kind: 'ammo', added, weaponName: w.name, item };
    }

    if (item.kind === 'cash') {
      const key = `pickup:${item.id}`;
      if (this.collectedOneTime.has(item.id) || economy?.hasRewardKey?.(key)) {
        this.collectedOneTime.add(item.id);
        if (item.mesh) item.mesh.visible = false;
        return { collected: false, reason: 'already_claimed' };
      }
      this.collectedOneTime.add(item.id);
      if (economy?.rewardOnce) {
        economy.rewardOnce(key, item.amount, { reason: `pickup:${item.id}` });
        if (playerState) playerState.cash = economy.getCash();
      } else if (playerState) {
        playerState.cash = Math.min(999999999, (playerState.cash || 0) + item.amount);
      }
      if (item.mesh) item.mesh.visible = false;
      audio.playBeep(880, 'triangle', 0.15);
      return { collected: true, kind: 'cash', added: item.amount, item };
    }

    return { collected: false, reason: 'unknown_kind' };
  }

  update(dt, totalTime, pos, ctx = {}, onCollected = null) {
    const safeDt = Math.max(0, dt || 0);
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.cooldown > 0 && !item.oneTime) {
        item.cooldown = Math.max(0, item.cooldown - safeDt);
        if (item.cooldown === 0 && item.mesh) {
          item.mesh.visible = true;
        }
      }
      if (!this.isAvailable(item)) continue;
      if (item.mesh) {
        item.mesh.rotation.y = totalTime * 1.8 + i;
        item.mesh.position.y = 0.65 + Math.sin(totalTime * 2.6 + i) * 0.14;
      }
      if (pos) {
        const dx = pos.x - item.position[0];
        const dz = pos.z - item.position[2];
        if (dx * dx + dz * dz < 4.84) {
          const res = this.tryCollect(item, ctx);
          if (res.collected && typeof onCollected === 'function') {
            onCollected(res);
          }
        }
      }
    }
  }

  toSaveData() {
    return {
      collectedPickups: Array.from(this.collectedOneTime),
    };
  }

  fromSaveData(data) {
    if (!data) return;
    if (Array.isArray(data.collectedPickups)) {
      this.collectedOneTime = new Set(data.collectedPickups.filter((id) => typeof id === 'string'));
    }
    for (const item of this.items) {
      if (item.mesh) item.mesh.visible = this.isAvailable(item);
    }
  }
}
