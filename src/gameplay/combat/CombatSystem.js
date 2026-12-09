import * as THREE from 'three';
import { getWeapon, getTargetHealth, equipmentCatalog } from '../../data/combat/equipment-catalog.js';
import { wantedSystem } from '../WantedSystem.js';
import { audio } from '../../audio/AudioSystem.js';
import { BulletDecals } from '../../engine/BulletDecals.js';
import { BulletSystem } from '../../engine/BulletSystem.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tempVec = new THREE.Vector3();
const tempRay = new THREE.Raycaster();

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
    this.muzzleFlashTimer = 0;
    this.muzzleLight = new THREE.PointLight(0xffcf7a, 0, 14, 2);
    if (this.app.renderer && this.app.renderer.scene) {
      this.app.renderer.scene.add(this.muzzleLight);
    }

    // Bullet casing casing pool (instanced mesh for ejected shell casings)
    const casingGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6);
    const casingMat = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.6, metalness: 0.4 });
    this.casingMesh = new THREE.InstancedMesh(casingGeo, casingMat, 32);
    this.casingMesh.frustumCulled = false;
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.castShadow = true;
    this.app.renderer.scene.add(this.casingMesh);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.casingInstances = [];
    for (let i = 0; i < 32; i++) {
      this.casingInstances.push({
        active: false,
        life: 0,
        maxLife: 2.5,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
      });
      this.casingMesh.setMatrixAt(i, zero);
    }
    this.casingMesh.instanceMatrix.needsUpdate = true;

    // Bullet decals & raycast tracer system
    /** @type {BulletDecals|null} Bullet decal system */
    this.bulletDecals = new BulletDecals(this.app.renderer.scene, 48);
    /** @type {BulletSystem|null} Pooled bullet tracer & raycast system */
    this.bulletSystem = new BulletSystem(
      this.app.renderer.scene,
      this.app.physics,
      this.bulletDecals,
      this.app.particles,
      32,
    );

    // Target tracking
    this.pedestrians = []; // { mesh, health, maxHealth, position, direction, type }
    this.policeUnits = [];

    // Input
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
  }

  install() {
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('keydown', this._onKeyDown);
  }

  uninstall() {
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('keydown', this._onKeyDown);
    if (this.bulletDecals) {
      this.bulletDecals.dispose();
      this.bulletDecals = null;
    }
    if (this.bulletSystem) {
      this.bulletSystem.dispose();
      this.bulletSystem = null;
    }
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
      // 'R' key also attacks
      this.attemptAttack();
    }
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
    const now = performance.now() * 0.001;
    if (now - this.lastAttackTime < weapon.attackSpeed) return;
    this.lastAttackTime = now;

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

      // Eject shell casing
      const ejectX = this.app.player.position.x + Math.sin(this.app.playerState.yaw) * 0.6;
      const ejectZ = this.app.player.position.z + Math.cos(this.app.playerState.yaw) * 0.6;
      const casing = this.casingInstances.find(c => !c.active);
      if (casing) {
        casing.active = true;
        casing.life = casing.maxLife;
        casing.pos.set(ejectX, 1.45, ejectZ);
        casing.vel.set(
          (Math.sin(this.app.playerState.yaw + Math.PI) * 2 + (Math.random() - 0.5) * 1),
          4 + Math.random() * 2,
          (Math.cos(this.app.playerState.yaw + Math.PI) * 2 + (Math.random() - 0.5) * 1)
        );
        casing.rot.set((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4);
      }
      if (this.app.pedestrianAI && typeof this.app.pedestrianAI.triggerPanic === 'function') {
        this.app.pedestrianAI.triggerPanic(this.app.player.position, {
          radius: 14,
          duration: 2.5,
          cause: 'suppression',
        });
      }
      if (this.app.police && typeof this.app.police.investigateLocation === 'function') {
        this.app.police.investigateLocation(this.app.player.position);
      }
      const witnesses = typeof this.app._collectLawWitnesses === 'function'
        ? this.app._collectLawWitnesses(this.app.player.position, 30)
        : [];
      if (witnesses.length > 0) {
        wantedSystem.reportEvent('gunfire', this.app.player.position, 0.22, 1.5, true);
      }
    } else {
      audio.playBeep(400, 'sine', 0.08);
    }

    // Duck music/radio for attack SFX
    if (this.app.audioManager) this.app.audioManager.duckForSfx();

    // Perform hit detection
    const yaw = isRanged ? this.app.input.cameraYaw : this.app.playerState.yaw;
    const hitRange = weapon.range;
    const hitAngle = isRanged ? Math.PI / 10 : Math.PI / 3;

    const pitch = isRanged ? (this.app.input.cameraPitch || 0) : 0;
    const forward = isRanged
      ? v3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) * 0.65, Math.cos(yaw) * Math.cos(pitch)).normalize()
      : v3(Math.sin(yaw), 0, Math.cos(yaw));
    const playerPos = this.app.player.position.clone();
    playerPos.y += 1.25;

    let hitSomething = false;
    const npcs = this.app.pedestrianAI ? this.app.pedestrianAI.getNPCs() : [];
    const policeUnits = this.app.police ? this.app.police.getUnits() : [];

    if (isRanged && this.bulletSystem) {
      const origin = playerPos.clone().addScaledVector(forward, 0.55);
      const vehicles = [
        this.app.playerCar,
        ...(Array.isArray(this.app.parkedVehicles) ? this.app.parkedVehicles : []),
      ].filter(Boolean);
      const hit = this.bulletSystem.fire({
        origin,
        direction: forward,
        maxRange: hitRange,
        npcs,
        policeUnits,
        vehicles,
        worldBuilder: this.app.worldBuilder,
        damage: weapon.damage,
        impulse: Math.max(6, (weapon.knockback || 2) * 3.2),
      });
      if (hit.type === 'npc' && hit.target) {
        this.applyDamageToNPC(hit.target, weapon, forward);
        hitSomething = true;
      } else if (hit.type === 'police' && hit.target) {
        this.applyDamageToPolice(hit.target, weapon);
        hitSomething = true;
      } else if (hit.type === 'prop' || hit.type === 'vehicle' || hit.type === 'world') {
        hitSomething = hit.type === 'prop';
      }
    } else {
      for (const npc of npcs) {
        if (npc.dead || npc.state === 'flee') continue;
        const toTarget = v3(npc.position.x - playerPos.x, 0, npc.position.z - playerPos.z);
        const dist = toTarget.length();
        if (dist > hitRange) continue;
        toTarget.normalize();
        const dot = forward.dot(toTarget);
        if (dot < Math.cos(hitAngle / 2)) continue;
        if (this.app.worldBuilder.collidesWithBuildings(v3((playerPos.x + npc.position.x) / 2, 1, (playerPos.z + npc.position.z) / 2), 0.4)) continue;

        this.applyDamageToNPC(npc, weapon, forward);
        hitSomething = true;
        break;
      }

      if (!hitSomething) {
        for (const unit of policeUnits) {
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
    }

    if (!hitSomething) {
      audio.playBeep(200, 'sine', 0.05);
    }

    this.app.hud.showCombatHit(hitSomething);
  }

  applyDamageToNPC(npc, weapon, hitDir = null) {
    if (npc.dead) return;
    if (npc.missionCritical) {
      this.app.hud.toast('PROTECTED MISSION CONTACT');
      return;
    }
    const health = npc.health ?? getTargetHealth('pedestrian');
    const newHealth = Math.max(0, health - weapon.damage);
    npc.health = newHealth;

    const away = hitDir
      ? hitDir.clone().setY(0).normalize()
      : v3(npc.position.x - this.app.player.position.x, 0, npc.position.z - this.app.player.position.z).normalize();
    npc.position.x += away.x * weapon.knockback;
    npc.position.z += away.z * weapon.knockback;

    wantedSystem.addHeat(equipmentCatalog.combat.wantedOnAssault, npc.position, 'assault');

    if (newHealth <= 0) {
      npc.dead = true;
      npc.state = 'flee';
      npc.stateTimer = 0;
      if (this.app.ragdollPool) {
        const imp = away.clone().multiplyScalar(Math.max(4, weapon.knockback * 2.5));
        imp.y = 2.6;
        this.app.ragdollPool.spawn(npc.position, imp, 0x476b8b, npc.direction || 0);
      }
      audio.playBeep(150, 'sine', 0.3);
      this.app.hud.toast('TARGET DOWN');
    } else {
      npc.state = 'flee';
      npc.stateTimer = 3.0;
      npc.fleeFrom = this.app.player.position.clone();
      audio.playBeep(300, 'sine', 0.15);
      this.app.hud.showDamageNumber(weapon.damage, npc.position);
    }
    if (this.bulletDecals) {
      const hitPos = v3(npc.position.x, npc.position.y + 1.0, npc.position.z);
      this.bulletDecals.addPoint(hitPos.x, hitPos.y, hitPos.z, away.clone().negate());
    }
  }

  applyDamageToPolice(unit, weapon) {
    const health = unit.mesh.userData.health || getTargetHealth('police');
    const newHealth = Math.max(0, health - weapon.damage);
    unit.mesh.userData.health = newHealth;

    // Wanted level for attacking police
    wantedSystem.addHeat(equipmentCatalog.combat.wantedOnAssault * 2, unit.mesh.position, 'officer_attacked');
    wantedSystem.setWanted(Math.min(5, wantedSystem.getLevel() + 1), 'officer_attacked');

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
    // Add bullet decal at hit position
    if (this.bulletDecals) {
      const hitPos = v3(unit.mesh.position.x, unit.mesh.position.y + 1.0, unit.mesh.position.z);
      const normal = v3(unit.mesh.position.x - this.app.player.position.x, 0, unit.mesh.position.z - this.app.player.position.z).normalize();
      this.bulletDecals.addPoint(hitPos.x, hitPos.y, hitPos.z, normal);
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
    if (this.app.characterAnimator && !this.app.playerState.inVehicle) {
      this.app.characterAnimator.triggerOneShot('hit_reaction', 0.35);
    }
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

    // Muzzle flash decay
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
      }
    }

    // Update casing physics and rendering
    if (this.casingMesh) {
      let dirty = false;
      const tempObj = new THREE.Object3D();
      for (let i = 0; i < this.casingInstances.length; i++) {
        const c = this.casingInstances[i];
        if (!c.active) continue;
        dirty = true;
        c.life -= dt;
        if (c.life <= 0) {
          c.active = false;
          tempObj.position.set(0, -50, 0);
          tempObj.scale.set(0, 0, 0);
          tempObj.updateMatrix();
          this.casingMesh.setMatrixAt(i, tempObj.matrix);
          continue;
        }
        // Apply gravity and velocity
        c.pos.addScaledVector(c.vel, dt);
        c.vel.y -= 9.8 * dt;
        c.rot.x += c.rot.x * dt;
        c.rot.y += c.rot.y * dt;
        c.rot.z += c.rot.z * dt;
        tempObj.position.copy(c.pos);
        tempObj.rotation.copy(c.rot);
        tempObj.scale.set(1, 1, 1);
        tempObj.updateMatrix();
        this.casingMesh.setMatrixAt(i, tempObj.matrix);
      }
      if (dirty) {
        this.casingMesh.instanceMatrix.needsUpdate = true;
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

    if (this.bulletDecals) this.bulletDecals.update(dt);
    if (this.bulletSystem) this.bulletSystem.update(dt);
  }

  getWeapon() { return getWeapon(this.weaponId); }
  getWeaponId() { return this.weaponId; }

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
