import * as THREE from 'three';
import { getWeapon, equipmentCatalog } from '../../data/combat/equipment-catalog.js';

export class MeleeComboSystem {
  constructor(gameApp) {
    this.app = gameApp;
    this.currentCombo = 0;
    this.comboTimer = 0;
    this.comboWindow = 0;
    this.lastAttackTime = 0;
    this.isInCombo = false;
    this.comboInterrupted = false;
    this.interruptionTimer = 0;
    this.inputQueued = false;
    this.queuedInputTime = 0;
  }

  reset() {
    this.currentCombo = 0;
    this.comboTimer = 0;
    this.comboWindow = 0;
    this.isInCombo = false;
    this.comboInterrupted = false;
    this.interruptionTimer = 0;
    this.inputQueued = false;
    this.queuedInputTime = 0;
  }

  canStartCombo(weaponId) {
    const weapon = getWeapon(weaponId);
    if (!weapon || weapon.type !== 'melee') return false;
    if (!weapon.combo) return false;
    if (this.comboInterrupted && this.interruptionTimer > 0) return false;
    return true;
  }

  attemptComboAttack(weaponId) {
    const weapon = getWeapon(weaponId);
    if (!weapon || weapon.type !== 'melee' || !weapon.combo) return false;

    const now = performance.now() * 0.001;
    const meleeConfig = equipmentCatalog.combat.melee;
    const comboConfig = weapon.combo;

    if (!this.isInCombo) {
      this.startCombo(weapon, now);
      return true;
    }

    const timeSinceLastAttack = now - this.lastAttackTime;
    const effectiveWindow = comboConfig.window + meleeConfig.comboWindowGrace;

    if (timeSinceLastAttack <= effectiveWindow && this.currentCombo < comboConfig.maxHits) {
      this.queueNextAttack(weapon, now);
      return true;
    }

    if (timeSinceLastAttack > effectiveWindow) {
      this.reset();
      this.startCombo(weapon, now);
      return true;
    }

    return false;
  }

  startCombo(weapon, now) {
    this.currentCombo = 0;
    this.isInCombo = true;
    this.comboInterrupted = false;
    this.interruptionTimer = 0;
    this.executeComboHit(weapon, now);
  }

  queueNextAttack(weapon, now) {
    this.inputQueued = true;
    this.queuedInputTime = now;
  }

  executeComboHit(weapon, now) {
    const comboConfig = weapon.combo;
    const hitIndex = this.currentCombo;

    const damage = weapon.damage * comboConfig.damageScaling[hitIndex];
    const staminaCost = weapon.staminaCost * comboConfig.staminaScaling[hitIndex];
    const knockback = weapon.knockback * comboConfig.knockbackScaling[hitIndex];
    const interruptionImmune = comboConfig.interruptionImmune;

    this.lastAttackTime = now;
    this.currentCombo++;
    this.comboTimer = weapon.attackSpeed;
    this.comboWindow = comboConfig.window;

    if (this.app.playerState && this.app.playerState.stamina !== undefined) {
      this.app.playerState.stamina = Math.max(0, this.app.playerState.stamina - staminaCost);
    }

    if (this.currentCombo >= comboConfig.maxHits) {
      this.comboTimer = comboConfig.window + 0.1;
    }

    return {
      damage,
      knockback,
      staminaCost,
      hitIndex,
      interruptionImmune,
      isFinalHit: this.currentCombo >= comboConfig.maxHits,
    };
  }

  update(dt) {
    const meleeConfig = equipmentCatalog.combat.melee;

    if (this.interruptionTimer > 0) {
      this.interruptionTimer -= dt;
      if (this.interruptionTimer <= 0) {
        this.comboInterrupted = false;
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.endCombo();
      }
    }

    if (this.inputQueued && this.isInCombo && this.comboTimer > 0) {
      const weapon = getWeapon(this.app.combat.getWeaponId());
      if (weapon && weapon.combo && this.currentCombo < weapon.combo.maxHits) {
        const now = performance.now() * 0.001;
        this.executeComboHit(weapon, now);
      }
      this.inputQueued = false;
    }

    if (this.app.playerState && this.app.playerState.stamina !== undefined) {
      if (this.app.playerState.stamina < meleeConfig.maxStamina) {
        this.app.playerState.stamina = Math.min(
          meleeConfig.maxStamina,
          this.app.playerState.stamina + meleeConfig.staminaRegenRate * dt
        );
      }
    }
  }

  endCombo() {
    this.isInCombo = false;
    this.currentCombo = 0;
    this.comboTimer = 0;
    this.comboWindow = 0;
    this.inputQueued = false;
  }

  interruptCombo(reason = 'interrupted') {
    if (!this.isInCombo) return;

    const meleeConfig = equipmentCatalog.combat.melee;
    this.comboInterrupted = true;
    this.interruptionTimer = meleeConfig.interruptionRecovery;
    this.endCombo();
  }

  getComboState() {
    return {
      currentCombo: this.currentCombo,
      isInCombo: this.isInCombo,
      comboTimer: this.comboTimer,
      comboWindow: this.comboWindow,
      comboInterrupted: this.comboInterrupted,
      interruptionTimer: this.interruptionTimer,
    };
  }

  serialize() {
    return {
      currentCombo: this.currentCombo,
      comboTimer: this.comboTimer,
      comboWindow: this.comboWindow,
      lastAttackTime: this.lastAttackTime,
      isInCombo: this.isInCombo,
      comboInterrupted: this.comboInterrupted,
      interruptionTimer: this.interruptionTimer,
    };
  }

  deserialize(data) {
    if (!data) return;
    this.currentCombo = data.currentCombo || 0;
    this.comboTimer = data.comboTimer || 0;
    this.comboWindow = data.comboWindow || 0;
    this.lastAttackTime = data.lastAttackTime || 0;
    this.isInCombo = data.isInCombo || false;
    this.comboInterrupted = data.comboInterrupted || false;
    this.interruptionTimer = data.interruptionTimer || 0;
  }
}