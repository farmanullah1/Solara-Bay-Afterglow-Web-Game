import * as THREE from 'three';
import { getWeapon, getTargetHealth, equipmentCatalog } from '../../data/combat/equipment-catalog.js';
import { wantedSystem } from '../WantedSystem.js';
import { audio } from '../../audio/AudioSystem.js';
import { BulletDecals } from '../../engine/BulletDecals.js';
import { DestructibleProps } from '../destruction/DestructibleProps.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tempVec = new THREE.Vector3();
const tempRay = new THREE.Raycaster();
const FORWARD = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

export class CombatSystem {
  constructor(gameApp) {
    this.app = gameApp;
    this.enabled = true;
    this.weaponId = 'weapon.bare-hands';
    this.lastAttackTime = 0;
    this.isAttacking = false;
    this.attackTimer = 0;
    this.playerInvulnTimer = 0;
    this.playerRegenDelayTimer = 0;
    this.policeAttackTimer = 0;
    this.inCombat = false;
    this.combatTimer = 0;
    this.reloadTimer = 0;
    this.muzzleFlashTimer = 0;
    this.muzzleLight = new THREE.PointLight(0xffcf7a, 0, 14, 2);
    if (this.app.renderer && this.app.renderer.scene) {
      this.app.renderer.scene.add(this.muzzleLight);
    }

    // Target tracking
    this.pedestrians = []; // { mesh, health, maxHealth, position, direction, type }
    this.policeUnits = [];

    // Bullet / decal / destruction systems (created in install when scene is ready)
    this.bulletDecals = null;
    this.destructibleProps = null;

    // Input
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
  }

  install() {
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('keydown', this._onKeyDown);
    this._ensureEffectSystems();
  }

  _ensureEffectSystems() {
    if (!this.app.renderer || !this.app.renderer.scene) return;
    if (!this.bulletDecals) {
      this.bulletDecals = new BulletDecals(this.app.renderer.scene);
    }
    if (!this.destructibleProps) {
      this.destructibleProps = new DestructibleProps(this.app.renderer.scene, this.app.debrisPool || null);
      const props = this.app.worldBuilder ? this.app.worldBuilder.getDestructibleProps() : [];
      for (const mesh of props) {
        this.destructibleProps.add(mesh, mesh.position.clone(), mesh.rotation.y, mesh.userData.propMaxHealth || 100);
      }
    }
  }

  uninstall() {
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('keydown', this._onKeyDown);
  }

  _onMouseDown(e) {
    if (!this.enabled || !this.app.running || this.app.paused) return;
    if (this.app.playerState.inVehicle) return;
    if (e.button !== 0) return; // left click only
    if (this.app.mapSystem.isVisible() || this.app.settings.isVisible()) return;
    if (this.app.dialogue.isActive()) return;
    if (this.app.ui.complete && !this.app.ui.complete.classList.contains('hidden')) return;
    this.attemptAttack();
  }

  _onKeyDown(e) {
    if (!this.enabled || !this.app.running || this.app.paused) return;
    if (this.app.mapSystem.isVisible() || this.app.settings.isVisible()) return;
    if (this.app.dialogue.isActive()) return;
    if (e.code === 'KeyQ' && !e.repeat) {
      this.cycleWeapon();
      return;
    }
    if (this.app.playerState.inVehicle) return;
    if (e.code === 'KeyR' && !e.repeat) {
      const weapon = getWeapon(this.weaponId);
      if (weapon.type === 'ranged') {
        this.startReload();
      } else {
        this.attemptAttack();
      }
    }
  }

  startReload() {
    const weapon = getWeapon(this.weaponId);
    if (weapon.type !== 'ranged' || this.reloadTimer > 0) return false;
    if (weapon.ammoInMag >= weapon.magSize || weapon.reserveAmmo <= 0) return false;
    this.reloadTimer = weapon.reloadTime || 1.4;
    audio.playBeep(320, 'triangle', 0.1);
    this.app.hud.toast('RELOADING...');
    return true;
  }

  cycleWeapon() {
    const weapons = Object.values(equipmentCatalog.weapons).filter(w => w.owned);
    if (weapons.length <= 1) {
      this.app.hud.toast(`EQUIPPED · ${getWeapon(this.weaponId).name.toUpperCase()}`);
      return;
    }
    const idx = weapons.findIndex(w => w.id === this.weaponId);
    const next = weapons[(idx + 1) % weapons.length];
    this.weaponId = next.id;
    this.app.hud.toast(`WEAPON · ${next.name.toUpperCase()}`);
    this.app.hud.update(this.app.playerState, this.app.carState, this.app.mission, this.app.districtFor(this.app.getFocusPosition()), next.name);
  }

  attemptAttack() {
    const weapon = getWeapon(this.weaponId);
    if (weapon.type === 'ranged') {
      if (this.reloadTimer > 0) return;
      if (weapon.ammoInMag <= 0) {
        if (!this.startReload()) {
          audio.playBeep(180, 'sine', 0.06);
          this.app.hud.toast('OUT OF AMMO');
        }
        return;
      }
    }
    const now = performance.now() * 0.001;
    if (now - this.lastAttackTime < weapon.attackSpeed) return;
    this.lastAttackTime = now;
    if (weapon.type === 'ranged') {
      weapon.ammoInMag = Math.max(0, weapon.ammoInMag - 1);
    }

    this.isAttacking = true;
    this.attackTimer = 0.4; // attack animation duration
    this.inCombat = true;
    this.combatTimer = 0;
    this.playerRegenDelayTimer = this.app.playerState.health > 0 ? equipmentCatalog.combat.playerHealthRegenDelay : 0;

    // Play swing / gunshot sound & muzzle flash
    const isRanged = weapon.type === 'ranged';
    if (isRanged) {
      audio.playBeep(160, 'sawtooth', 0.09);
      this.muzzleFlashTimer = 0.06;
      this.muzzleLight.intensity = 12;
      this.muzzleLight.position.set(
        this.app.player.position.x + Math.sin(this.app.playerState.yaw) * 0.8,
        1.45,
        this.app.player.position.z + Math.cos(this.app.playerState.yaw) * 0.8
      );
      if (this.app.cameraController) this.app.cameraController.addShake(0.18, 0.14);
      // Bounded crowd panic on gunfire (22m radius)
      const npcs = this.app.pedestrianAI ? this.app.pedestrianAI.getNPCs() : [];
      for (const npc of npcs) {
        const dx = npc.position.x - this.app.player.position.x;
        const dz = npc.position.z - this.app.player.position.z;
        if (dx * dx + dz * dz < 484) {
          npc.state = 'flee';
          npc.stateTimer = 4.5;
          npc.fleeFrom = this.app.player.position.clone();
        }
      }
      // Raycast bullet: decal + sparks + destructible prop reaction
      this._fireRaycastHit();
    } else {
      audio.playBeep(400, 'sine', 0.08);
    }

    // Duck music/radio for attack SFX
    if (this.app.audioManager) this.app.audioManager.duckForSfx();

    // Perform hit detection
    const focus = this.app.getFocusPosition();
    const yaw = isRanged ? this.app.input.cameraYaw : this.app.playerState.yaw;
    const hitRange = weapon.range;
    const hitAngle = isRanged ? Math.PI / 10 : Math.PI / 3; // tighter cone for ranged, 60 deg for melee

    const forward = v3(Math.sin(yaw), 0, Math.cos(yaw));
    const playerPos = this.app.player.position.clone();
    playerPos.y += 1.0; // aim at chest height

    let hitSomething = false;

    // Check pedestrians
    const npcs = this.app.pedestrianAI.getNPCs();
    for (const npc of npcs) {
      if (npc.state === 'flee') continue;
      const toTarget = v3(npc.position.x - playerPos.x, 0, npc.position.z - playerPos.z);
      const dist = toTarget.length();
      if (dist > hitRange) continue;
      // Angle check
      toTarget.normalize();
      const dot = forward.dot(toTarget);
      if (dot < Math.cos(hitAngle / 2)) continue;
      // Line of sight (simple building check)
      if (this.app.worldBuilder.collidesWithBuildings(v3((playerPos.x + npc.position.x) / 2, 1, (playerPos.z + npc.position.z) / 2), 0.4)) continue;

      this.applyDamageToNPC(npc, weapon);
      hitSomething = true;
      break; // one hit per attack
    }

    // Check police
    if (!hitSomething) {
      for (const unit of this.app.police.getUnits()) {
        if (unit.state === 'idle') continue;
        const toTarget = v3(unit.mesh.position.x - playerPos.x, 0, unit.mesh.position.z - playerPos.z);
        const dist = toTarget.length();
        if (dist > hitRange) continue;
        toTarget.normalize();
        const dot = forward.dot(toTarget);
        if (dot < Math.cos(hitAngle / 2)) continue;
        if (this.app.worldBuilder.collidesWithBuildings(v3((playerPos.x + unit.mesh.position.x) / 2, 1, (playerPos.z + unit.mesh.position.z) / 2), 0.4)) continue;

        this.applyDamageToPolice(unit, weapon);
        hitSomething = true;
        break;
      }
    }

    if (!hitSomething) {
      audio.playBeep(200, 'sine', 0.05); // miss sound
    }

    this.app.hud.showCombatHit(hitSomething);
  }

  applyDamageToNPC(npc, weapon) {
    const health = npc.health || getTargetHealth('pedestrian');
    const newHealth = Math.max(0, health - weapon.damage);
    npc.health = newHealth;

    // Knockback
    const away = v3(npc.position.x - this.app.player.position.x, 0, npc.position.z - this.app.player.position.z).normalize();
    npc.position.x += away.x * weapon.knockback;
    npc.position.z += away.z * weapon.knockback;

    // Wanted level for assault
    wantedSystem.addHeat(equipmentCatalog.combat.wantedOnAssault, npc.position);

    if (newHealth <= 0) {
      // Pedestrian downed - flee permanently
      npc.state = 'flee';
      npc.stateTimer = 999;
      npc.fleeFrom = this.app.player.position.clone();
      npc.speed = 2.0;
      audio.playBeep(150, 'sine', 0.3);
      this.app.hud.toast('TARGET DOWN');
    } else {
      // Flee temporarily
      npc.state = 'flee';
      npc.stateTimer = 3.0;
      npc.fleeFrom = this.app.player.position.clone();
      audio.playBeep(300, 'sine', 0.15);
      this.app.hud.showDamageNumber(weapon.damage, npc.position);
    }
  }

  applyDamageToPolice(unit, weapon) {
    const health = unit.mesh.userData.health || getTargetHealth('police');
    const newHealth = Math.max(0, health - weapon.damage);
    unit.mesh.userData.health = newHealth;

    // Wanted level for attacking police
    wantedSystem.addHeat(equipmentCatalog.combat.wantedOnAssault * 2, unit.mesh.position);
    wantedSystem.setWanted(Math.min(5, wantedSystem.getLevel() + 1));

    // Police retaliate
    unit.state = 'pursue';
    unit.arrestTimer = 0;
    if (this.app.particles) this.app.particles.emitSparks(unit.mesh.position);

    if (newHealth <= 0) {
      unit.deactivate();
      audio.playBeep(100, 'sine', 0.4);
      this.app.hud.toast('OFFICER DOWN');
    } else {
      audio.playBeep(250, 'sine', 0.2);
      this.app.hud.showDamageNumber(weapon.damage, unit.mesh.position);
    }
  }

  takeDamage(amount, sourcePos) {
    if (this.playerInvulnTimer > 0) return;
    if (!this.app.playerState) return;

    const multipliedAmount = amount * this.app.difficulty.damageMultiplier;
    this.app.playerState.health = Math.max(0, this.app.playerState.health - multipliedAmount);
    this.playerInvulnTimer = equipmentCatalog.combat.playerInvulnerabilityAfterHit;
    this.playerRegenDelayTimer = equipmentCatalog.combat.playerHealthRegenDelay;
    this.inCombat = true;
    this.combatTimer = 0;

    // Wanted for being attacked (if police)
    if (sourcePos) {
      wantedSystem.addHeat(0.05, sourcePos);
    }

    audio.playBeep(100, 'sawtooth', 0.2);
    if (this.app.cameraController) this.app.cameraController.addShake(0.32, 0.24);
    this.app.hud.showDamageNumber(amount, this.app.player.position, true);
    this.app.hud.update(this.app.playerState, this.app.carState, this.app.mission, this.app.districtFor(this.app.getFocusPosition()), this.getWeapon().name);

    if (this.app.playerState.health <= 0) {
      this.app.hud.toast('DOWNED');
      // Respawn at safehouse or garage
      this.respawn();
    }
  }

  respawn() {
    const fee = Math.min(100, this.app.economy.getCash());
    if (fee > 0) this.app.economy.spendCash(fee);
    this.app.playerState.cash = this.app.economy.getCash();
    this.app.playerState.health = 100;
    this.app.playerState.stamina = 100;
    this.playerInvulnTimer = 3.0;
    this.inCombat = false;
    this.combatTimer = 0;
    this.playerRegenDelayTimer = 0;

    wantedSystem.setWanted(0);
    if (this.app.police) this.app.police.deactivateAll();
    this.app.hud.setWanted(0);

    if (this.app.playerState.inVehicle) {
      this.app.playerState.inVehicle = false;
      this.app.player.visible = true;
      this.app.playerCar.userData.playerInCar = false;
      this.app.cameraController.setInVehicle(false);
    }

    this.app.player.position.set(-45, 0, 2);
    this.app.playerState.velocity.set(0, 0, 0);
    this.app.hud.update(this.app.playerState, this.app.carState, this.app.mission, this.app.districtFor(this.app.getFocusPosition()), this.getWeapon().name);
    this.app.hud.toast(fee > 0 ? `MEDICAL RESPAWN · -$${fee}` : 'MEDICAL RESPAWN');
  }

  update(dt) {
    const weapon = getWeapon(this.attackTimer > 0 ? this.weaponId : this.weaponId);

    // Attack animation timer
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.isAttacking = false;
      }
    }

    // Reload completion
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const w = getWeapon(this.weaponId);
        if (w.type === 'ranged' && w.reserveAmmo > 0) {
          const needed = w.magSize - w.ammoInMag;
          const loaded = Math.min(needed, w.reserveAmmo);
          w.ammoInMag += loaded;
          w.reserveAmmo -= loaded;
          audio.playBeep(540, 'triangle', 0.08);
        }
      }
    }

    // Muzzle flash decay
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
      }
    }

    // Toggle crosshair visibility when on-foot with ranged weapon
    const crosshair = document.getElementById('crosshair');
    if (crosshair) {
      const showCrosshair = this.app.running && !this.app.paused && !this.app.playerState.inVehicle && !this.app.playerState.inBoat && this.getWeapon().type === 'ranged';
      crosshair.classList.toggle('hidden', !showCrosshair);
    }

    // Invulnerability timer
    if (this.playerInvulnTimer > 0) {
      this.playerInvulnTimer -= dt;
    }

    // Combat timer (for regen delay)
    if (this.inCombat) {
      this.combatTimer += dt;
      if (this.combatTimer > equipmentCatalog.combat.playerHealthRegenDelay) {
        this.inCombat = false;
      }
    }

    // Health regeneration
    if (!this.inCombat && this.app.playerState.health < 100 && this.playerRegenDelayTimer <= 0) {
      this.playerRegenDelayTimer = 0;
      const regenAmount = equipmentCatalog.combat.playerHealthRegenRate * dt;
      this.app.playerState.health = Math.min(100, this.app.playerState.health + regenAmount);
      this.app.hud.update(this.app.playerState, this.app.carState, this.app.mission, this.app.districtFor(this.app.getFocusPosition()), this.getWeapon().name);
    } else if (this.playerRegenDelayTimer > 0) {
      this.playerRegenDelayTimer -= dt;
    }

    // Police retaliation against on-foot player
    if (this.policeAttackTimer > 0) this.policeAttackTimer -= dt;
    if (!this.app.playerState.inVehicle && this.policeAttackTimer <= 0) {
      const playerPos = this.app.player.position;
      for (const unit of this.app.police.getUnits()) {
        if (unit.state === 'pursue' && unit.mesh.position.distanceTo(playerPos) < 5.0) {
          this.policeAttackTimer = 1.2;
          this.takeDamage(10, unit.mesh.position);
          break;
        }
      }
    }

    // Update bullet decals and debris pooling
    if (this.bulletDecals) this.bulletDecals.update(dt);
    if (this.app.debrisPool) this.app.debrisPool.update(dt);

    // Update NPC health states for rendering
    const npcs = this.app.pedestrianAI.getNPCs();
    for (const npc of npcs) {
      if (npc.health === undefined) npc.health = getTargetHealth('pedestrian');
    }

    // Police health sync
    for (const unit of this.app.police.getUnits()) {
      if (unit.mesh.userData.health === undefined) {
        unit.mesh.userData.health = getTargetHealth('police');
      }
    }
  }

  getWeapon() {
    const w = getWeapon(this.weaponId);
    if (w.type === 'ranged') {
      const label = this.reloadTimer > 0 ? `${w.name} (RELOAD)` : `${w.name} ${w.ammoInMag}/${w.reserveAmmo}`;
      return { ...w, displayName: label };
    }
    return { ...w, displayName: w.name };
  }
  getWeaponId() { return this.weaponId; }

  getAmmoState() {
    const p = equipmentCatalog.weapons['weapon.service-pistol'];
    return p ? { ammoInMag: p.ammoInMag, reserveAmmo: p.reserveAmmo } : null;
  }

  restoreAmmoState(ammo) {
    const p = equipmentCatalog.weapons['weapon.service-pistol'];
    if (p && ammo && typeof ammo === 'object') {
      if (Number.isFinite(ammo.ammoInMag)) p.ammoInMag = Math.max(0, Math.min(p.magSize, ammo.ammoInMag));
      if (Number.isFinite(ammo.reserveAmmo)) p.reserveAmmo = Math.max(0, Math.min(999, ammo.reserveAmmo));
    }
  }

  setWeapon(weaponId) {
    const weapon = getWeapon(weaponId);
    if (!weapon) return false;
    if (!weapon.owned) return false;
    this.weaponId = weaponId;
    return true;
  }

  buyWeapon(weaponId) {
    const weapon = getWeapon(weaponId);
    if (!weapon || weapon.owned) return { success: false, reason: 'already_owned' };
    if (!this.app.economy.spendCash(weapon.cost)) return { success: false, reason: 'insufficient_funds' };
    weapon.owned = true;
    this.app.playerState.cash = this.app.economy.getCash();
    return { success: true, cost: weapon.cost };
  }

  getPlayerHealth() { return this.app.playerState ? this.playerState.health : 100; }
  isInvulnerable() { return this.playerInvulnTimer > 0; }

  _fireRaycastHit() {
    if (!this.app.playerState) return;
    const playerPos = this.app.player.position.clone();
    playerPos.y += 1.0;
    const yaw = this.app.playerState.yaw;
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    tempRay.set(playerPos, dir);
    tempRay.far = getWeapon(this.weaponId).range || 80;

    const targets = [];
    if (this.app.worldBuilder) {
      const props = this.app.worldBuilder.getDestructibleProps();
      for (const p of props) {
        if (p && p.userData.propHealth > 0) targets.push(p);
      }
    }
    // Include on-foot player mesh and police for decal placement on their hit surface too
    const playerMesh = this.app.player;
    if (playerMesh && playerMesh.isObject3D && !this.app.playerState.inVehicle) targets.push(playerMesh);
    const police = this.app.police ? this.app.police.getUnits() : [];
    for (const u of police) {
      if (u.mesh) targets.push(u.mesh);
    }

    let bestHit = null;
    let bestDist = Infinity;
    for (const obj of targets) {
      if (!obj) continue;
      const hit = tempRay.intersectObject(obj, true);
      if (hit && hit.length > 0 && hit[0].distance > 0.001 && hit[0].distance < bestDist) {
        bestHit = hit[0];
        bestDist = hit[0].distance;
      }
    }

    if (bestHit) {
      const pHit = bestHit.point;
      const pNormal = bestHit.face ? bestHit.face.normal.clone() : UP.clone();
      // Transform normal from object space to world space if the object has a matrix
      const obj = bestHit.object;
      if (obj && obj.matrixWorld) {
        const nWorld = pNormal.clone().transformDirection(obj.matrixWorld);
        pNormal.copy(nWorld);
      }
      pNormal.y = Math.max(0.0001, pNormal.y);

      // Place decal + sparks at the hit point
      if (this.bulletDecals) this.bulletDecals.addPoint(pHit.x, pHit.y + 0.05, pHit.z, pNormal);
      if (this.app.particles) this.app.particles.emitSparks(pHit);

      // Destructible prop reaction (impulse + pooled debris + destroy)
      const propMesh = bestHit.object;
      if (propMesh && propMesh.userData && propMesh.userData.isDestructible) {
        const away = dir.clone().negate();
        this.destructibleProps.hit(propMesh, pHit, away, getWeapon(this.weaponId).damage || 70);
      }
    }
  }

  getOwnedWeaponIds() {
    return Object.values(equipmentCatalog.weapons).filter(w => w.owned).map(w => w.id);
  }

  getNextUnownedWeapon() {
    return Object.values(equipmentCatalog.weapons).find(w => !w.owned) || null;
  }

  restoreOwnedWeapons(ownedIds, equippedId) {
    if (Array.isArray(ownedIds)) {
      for (const id of ownedIds) {
        const w = equipmentCatalog.weapons[id];
        if (w) w.owned = true;
      }
    }
    if (equippedId && equipmentCatalog.weapons[equippedId]?.owned) {
      this.weaponId = equippedId;
    }
  }
}

export const combatSystem = null; // set by GameApp
