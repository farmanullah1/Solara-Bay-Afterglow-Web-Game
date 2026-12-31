import * as THREE from 'three';
import {
  getWeapon,
  getTargetHealth,
  equipmentCatalog,
  createInitialAmmoState,
} from '../../data/combat/equipment-catalog.js';
import { CoverSystem } from './CoverSystem.js';
import { wantedSystem } from '../WantedSystem.js';
import { audio } from '../../audio/AudioSystem.js';
import { BulletDecals } from '../../engine/BulletDecals.js';
import { BulletSystem } from '../../engine/BulletSystem.js';
import { getSafehouses } from '../../data/economy/shop-catalog.js';
import { eventBus } from '../../app/EventBus.ts';
import { attachWeaponToHumanoid, getWeaponMuzzleWorldPosition } from '../../actors/CharacterModel.js';
import { computeEffectiveWeaponStats } from '../../data/economy/customization-catalog.js';
import { shouldBlockCombat } from './ui-blocking.js';
import { isTextEntryFocused } from '../../app/InputManager.js';

export const HOSPITAL_SPAWNS = Object.freeze([
  { id: 'hospital.solara-clinic', name: 'Mirage Medical Clinic', position: [-42, 0, -42] },
  { id: 'hospital.palmetto-care', name: 'Palmetto Urgent Care', position: [32, 0, 42] },
]);

const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const _fwd = new THREE.Vector3();
const _shotDir = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _playerPos = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _midProbe = new THREE.Vector3();
const _away = new THREE.Vector3();
const _imp = new THREE.Vector3();
const _sparkPos = new THREE.Vector3();
const _decalPos = new THREE.Vector3();
const _decalNorm = new THREE.Vector3();

export class CombatSystem {
  constructor(gameApp) {
    this.app = gameApp;
    this.enabled = true;
    this.weaponId = 'weapon.bare-hands';
    this.ammo = createInitialAmmoState();
    this.attackCooldownTimer = 0;
    this.isAttacking = false;
    this.attackTimer = 0;
    this.comboStep = 0;
    this.comboWindowTimer = 0;
    this.meleeStaminaRegenTimer = 0;
    this.attackId = 0;
    this._hitTargetsThisAttack = new Set();

    this.isReloading = false;
    this.reloadTimer = 0;
    this.reloadDuration = 0;
    this.reloadWeaponId = null;

    this.bloom = 0;
    this.recoilVisualBoost = 0;
    this.recoilShotIndex = 0;
    this.recoilResetTimer = 0;
    this.isGuarding = false;
    this.guardHoldElapsed = 0;
    this.counterWindowTimer = 0;
    this.hitstopTimer = 0;
    this.coverSystem = new CoverSystem();

    this.playerInvulnTimer = 0;
    this.playerRegenDelayTimer = 0;
    this.policeAttackTimer = 0;
    this.inCombat = false;
    this.combatTimer = 0;
    this.seenCombatTips = new Set();
    this._weaponWheelTipShown = false;
    this.muzzleFlashTimer = 0;
    this.muzzleLight = new THREE.PointLight(0xffcf7a, 0, 14, 2);
    if (this.app.renderer && this.app.renderer.scene) {
      this.app.renderer.scene.add(this.muzzleLight);
    }

    // Bullet casing pool (instanced mesh for ejected shell casings)
    const casingGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6);
    const casingMat = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.6, metalness: 0.4 });
    this.casingMesh = new THREE.InstancedMesh(casingGeo, casingMat, 32);
    this.casingMesh.frustumCulled = false;
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.castShadow = true;
    if (this.app.renderer && this.app.renderer.scene) {
      this.app.renderer.scene.add(this.casingMesh);
    }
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

    // Bullet decals & raycast tracer + muzzle flash sprite system
    const scene = this.app.renderer ? this.app.renderer.scene : null;
    this.bulletDecals = scene ? new BulletDecals(scene, 48) : null;
    this.bulletSystem = scene
      ? new BulletSystem(scene, this.app.physics, this.bulletDecals, this.app.particles, 32, 12)
      : null;

    this.pedestrians = [];
    this.policeUnits = [];
    this._tempObj = new THREE.Object3D();
    this._vehiclesScratch = [];

    this._onMouseDown = this._onMouseDown.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this.syncHeldWeapon();
  }

  install() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('mousedown', this._onMouseDown);
      window.addEventListener('keydown', this._onKeyDown);
    }
  }

  uninstall() {
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('mousedown', this._onMouseDown);
      window.removeEventListener('keydown', this._onKeyDown);
    }
    if (this.casingMesh) {
      if (this.app?.renderer?.scene) this.app.renderer.scene.remove(this.casingMesh);
      this.casingMesh.geometry.dispose();
      this.casingMesh.material.dispose();
      this.casingMesh = null;
    }
    if (this.muzzleLight) {
      if (this.app?.renderer?.scene) this.app.renderer.scene.remove(this.muzzleLight);
      this.muzzleLight.dispose?.();
      this.muzzleLight = null;
    }
    if (this.bulletDecals) {
      this.bulletDecals.dispose();
      this.bulletDecals = null;
    }
    if (this.bulletSystem) {
      this.bulletSystem.dispose();
      this.bulletSystem = null;
    }
  }

  _isUiBlocking() {
    if (!this.app) return true;
    const isVisibleEl = (el) => Boolean(el && el.classList && !el.classList.contains('hidden'));
    return shouldBlockCombat({
      mapOpen: Boolean(this.app.mapSystem?.isVisible?.()),
      settingsOpen: Boolean(this.app.settings?.isVisible?.()),
      dialogueActive: Boolean(this.app.dialogue?.isActive?.()),
      missionCompleteOpen: isVisibleEl(this.app.ui?.complete),
      shopOpen: isVisibleEl(this.app.ui?.shopScreen),
      safehouseTerminalOpen: isVisibleEl(this.app.ui?.safehouseTerminalScreen),
      phoneOpen: isVisibleEl(this.app.ui?.phoneScreen),
      activitiesOpen: isVisibleEl(this.app.ui?.activitiesScreen),
      missionBriefOpen: isVisibleEl(this.app.ui?.missionBriefScreen),
      miniGameActive: Boolean(this.app.miniGameSystem?.isActive?.()),
    });
  }

  _onMouseDown(e) {
    if (!this.enabled || !this.app.running || this.app.paused) return;
    if (this.app.playerState.inVehicle || this.app.playerState.inBoat || this.app.playerState.inPlane) return;
    if (e.button !== 0) return;
    if (this._isUiBlocking()) return;
    this.attemptAttack();
  }

  _onKeyDown(e) {
    if (!this.enabled || !this.app.running || this.app.paused) return;
    if (isTextEntryFocused(e?.target)) return;
    if (this._isUiBlocking()) return;
    if (this.app.playerState.inPlane) return;
    const input = this.app.input;
    const swapMatch = input?.matchesAction ? input.matchesAction('weapon_swap', e.code) : e.code === 'KeyQ';
    if (swapMatch && !e.repeat) {
      // Weapon wheel handles Q hold/tap when installed; keep fallback when wheel absent
      if (!this.app.weaponWheel) {
        this.cycleWeapon(1);
      }
      return;
    }
    const prevWep = input?.matchesAction ? input.matchesAction('weapon_prev', e.code) : e.code === 'BracketLeft';
    if (prevWep && !e.repeat) {
      this.cycleWeapon(-1);
      return;
    }
    const nextWep = input?.matchesAction ? input.matchesAction('weapon_next', e.code) : e.code === 'BracketRight';
    if (nextWep && !e.repeat) {
      this.cycleWeapon(1);
      return;
    }
    if (this.app.playerState.inVehicle || this.app.playerState.inBoat) return;
    const reloadMatch = input?.matchesAction ? input.matchesAction('reload', e.code) : e.code === 'KeyR';
    if (reloadMatch && !e.repeat) {
      this.reload();
      return;
    }
    const dodgeMatch = input?.matchesAction ? input.matchesAction('dodge', e.code) : e.code === 'ControlLeft';
    if (dodgeMatch && !e.repeat) {
      this.attemptDodgeRoll();
      return;
    }
    const jumpMatch = input?.matchesAction ? input.matchesAction('jump_brake', e.code) : e.code === 'Space';
    if (jumpMatch && !e.repeat && this.app.cameraController?.aiming) {
      this.attemptDodgeRoll();
      return;
    }
    const coverMatch = input?.matchesAction ? input.matchesAction('cover', e.code) : e.code === 'KeyG';
    if (coverMatch && !e.repeat) {
      this.toggleCover();
    }
  }

  getAmmoRecord(weaponId = this.weaponId) {
    const w = getWeapon(weaponId);
    if (w.type !== 'ranged') return null;
    if (!this.ammo[w.id]) {
      this.ammo[w.id] = {
        mag: w.magazineSize || 12,
        reserve: w.startReserveAmmo || 36,
      };
    }
    return this.ammo[w.id];
  }

  getEffectiveWeaponStats(weaponId = this.weaponId) {
    const w = getWeapon(weaponId);
    const mod = this.app?.economy?.getWeaponMod?.(w.id) || null;
    return computeEffectiveWeaponStats(w, mod);
  }

  getAmmoHudState(weaponId = this.weaponId) {
    const w = getWeapon(weaponId);
    if (w.type !== 'ranged') {
      return { isRanged: false, mag: 0, reserve: 0, reloading: false, reloadProgress: 0 };
    }
    const rec = this.getAmmoRecord(w.id);
    const eff = this.getEffectiveWeaponStats(w.id);
    const reloadProgress = this.isReloading && this.reloadDuration > 0
      ? 1 - Math.max(0, Math.min(1, this.reloadTimer / this.reloadDuration))
      : 0;
    return {
      isRanged: true,
      mag: rec.mag,
      reserve: rec.reserve,
      magazineSize: eff.magazineSize || w.magazineSize || 12,
      reloading: this.isReloading,
      reloadProgress,
    };
  }

  getWeaponHudDisplay() {
    const w = this.getWeapon();
    const coverTag = this.coverSystem?.getHudLabel?.();
    let label = w.name.toUpperCase();
    if (w.type === 'ranged') {
      const rec = this.getAmmoRecord(w.id);
      label = this.isReloading
        ? `${label} · RELOADING`
        : `${label} · ${rec.mag}/${rec.reserve}`;
    }
    if (coverTag) {
      label = `${label} · ${coverTag}`;
    }
    return label;
  }

  _syncHudWeapon() {
    if (!this.app?.hud || !this.app?.playerState) return;
    const focus = typeof this.app.getFocusPosition === 'function' ? this.app.getFocusPosition() : this.app.player?.position;
    const district = focus && typeof this.app.districtFor === 'function' ? this.app.districtFor(focus) : 'MARINA CRESCENT';
    this.app.hud.update(this.app.playerState, this.app.carState, this.app.mission, district, this.getWeaponHudDisplay());
  }

  interruptAttack({ cancelReload = false } = {}) {
    this.isAttacking = false;
    this.attackTimer = 0;
    this.attackCooldownTimer = 0;
    this.comboStep = 0;
    this.comboWindowTimer = 0;
    this._hitTargetsThisAttack.clear();
    if (cancelReload) {
      this.cancelReload();
    }
    if (this.app?.characterAnimator && typeof this.app.characterAnimator.interruptCombatAction === 'function') {
      this.app.characterAnimator.interruptCombatAction();
    }
  }

  cancelReload() {
    this.isReloading = false;
    this.reloadTimer = 0;
    this.reloadDuration = 0;
    this.reloadWeaponId = null;
  }

  syncHeldWeapon() {
    const weapon = getWeapon(this.weaponId);
    const mod = this.app?.economy?.getWeaponMod?.(this.weaponId) || null;
    if (this.app?.player) {
      attachWeaponToHumanoid(this.app.player, this.weaponId, mod);
    }
    if (this.app?.cameraController?.setAimFov) {
      this.app.cameraController.setAimFov(weapon.adsFov || 46);
    }
    if (this.app?.characterAnimator?.setTwoHanded) {
      this.app.characterAnimator.setTwoHanded(Boolean(weapon.twoHanded));
    }
  }

  _emitWeaponChanged() {
    const weapon = getWeapon(this.weaponId);
    eventBus.emit('weapon:changed', {
      weaponId: weapon.id,
      name: weapon.name,
      type: weapon.type,
    });
  }

  cycleWeapon(delta = 1) {
    const weapons = Object.values(equipmentCatalog.weapons).filter(w => w.owned);
    if (weapons.length <= 1) {
      this.app?.hud?.toast?.(`EQUIPPED · ${getWeapon(this.weaponId).name.toUpperCase()}`);
      return;
    }
    const idx = Math.max(0, weapons.findIndex(w => w.id === this.weaponId));
    const step = delta < 0 ? -1 : 1;
    const next = weapons[(idx + step + weapons.length) % weapons.length];
    this.interruptAttack({ cancelReload: true });
    this.setGuard(false);
    this.weaponId = next.id;
    this.bloom = 0;
    this.recoilShotIndex = 0;
    this.syncHeldWeapon();
    this._emitWeaponChanged();
    this.app?.hud?.toast?.(`WEAPON · ${next.name.toUpperCase()}`);
    this._syncHudWeapon();
  }

  setGuard(active) {
    const weapon = getWeapon(this.weaponId);
    const canGuard = Boolean(
      active
      && weapon.type === 'melee'
      && this.enabled
      && !this.app?.playerState?.inVehicle
      && !this.app?.playerState?.inBoat
      && !this.app?.playerState?.inPlane
      && !this.app?.playerState?.swimming,
    );
    if (canGuard && !this.isGuarding) {
      this.guardHoldElapsed = 0;
    }
    this.isGuarding = canGuard;
    if (this.app?.characterAnimator?.setGuard) {
      this.app.characterAnimator.setGuard(canGuard);
    }
    return this.isGuarding;
  }

  attemptDodgeRoll(dirVec = null) {
    if (!this.enabled || !this.app?.character || !this.app?.playerState) return false;
    if (this.app.playerState.inVehicle || this.app.playerState.inBoat || this.app.playerState.inPlane || this.app.playerState.swimming) {
      return false;
    }
    const cfg = equipmentCatalog.combat.dodgeRoll || { duration: 0.38, iFrameDuration: 0.34, staminaCost: 18, speed: 12.2, cooldown: 0.55 };
    const curStam = this.app.playerState.stamina ?? 100;
    if (curStam < cfg.staminaCost * 0.65) {
      audio.playBeep(140, 'sine', 0.05);
      this.app?.hud?.toast?.('LOW STAMINA');
      return false;
    }
    const started = this.app.character.dodgeRoll(dirVec, cfg);
    if (!started) return false;

    this.app.playerState.stamina = Math.max(0, curStam - cfg.staminaCost);
    this.meleeStaminaRegenTimer = equipmentCatalog.combat.melee.staminaRegenDelay || 0.45;
    this.playerInvulnTimer = Math.max(this.playerInvulnTimer, cfg.iFrameDuration);
    this.setGuard(false);
    this.interruptAttack({ cancelReload: false });
    if (this.app.characterAnimator?.triggerDodgeRoll) {
      this.app.characterAnimator.triggerDodgeRoll(cfg.duration);
    }
    audio.playBeep(240, 'triangle', 0.09);
    if (this.app.particles && this.app.player) {
      this.app.particles.emitSparks(this.app.player.position, 0.35);
    }
    this._syncHudWeapon();
    return true;
  }

  healPlayerConsumable(healAmount = 35, staminaAmount = 30) {
    if (!this.app?.playerState) return false;
    const prevHp = this.app.playerState.health ?? 100;
    const prevStam = this.app.playerState.stamina ?? 100;
    if (prevHp >= 100 && prevStam >= 100) {
      this.app?.hud?.toast?.('VITALS ALREADY FULL');
      return false;
    }
    this.app.playerState.health = Math.min(100, prevHp + healAmount);
    this.app.playerState.stamina = Math.min(100, prevStam + staminaAmount);
    audio.playBeep(660, 'triangle', 0.11);
    this.app?.hud?.toast?.(`COLADA STIM · +${Math.round(this.app.playerState.health - prevHp)} HP`);
    this._syncHudWeapon();
    return true;
  }

  maybeShowCombatTip(tipId, text) {
    if (!tipId || !text || this.seenCombatTips.has(tipId)) return false;
    this.seenCombatTips.add(tipId);
    this.app?.hud?.showCombatTip?.(text);
    eventBus.emit('tip:shown', { tipId });
    return true;
  }

  applyArmorPlate(armorAmount = 35, cost = 120) {
    if (!this.app?.playerState) return false;
    const prevArmor = Math.max(0, Number(this.app.playerState.armor || 0));
    if (prevArmor >= 100) {
      this.app?.hud?.toast?.('ARMOR ALREADY FULL');
      return false;
    }
    if (cost > 0 && this.app.economy && !this.app.economy.spendCash(cost, 'consumable:armor-plate')) {
      this.app?.hud?.toast?.(`NEED $${cost} FOR ARMOR PLATE`);
      return false;
    }
    if (this.app.economy) {
      this.app.playerState.cash = this.app.economy.getCash();
    }
    const nextArmor = Math.min(100, prevArmor + armorAmount);
    const added = Math.round(nextArmor - prevArmor);
    this.app.playerState.armor = nextArmor;
    audio.playBeep(580, 'triangle', 0.11);
    this.app?.hud?.toast?.(`ARMOR PLATE · +${added} ARM`);
    eventBus.emit('combat:armorApplied', { amount: added, armor: nextArmor, cost });
    this._syncHudWeapon();
    return true;
  }

  toggleCover() {
    if (!this.app?.player || !this.app?.playerState) return false;
    if (this.app.playerState.inVehicle || this.app.playerState.inBoat || this.app.playerState.inPlane || this.app.playerState.swimming) {
      return false;
    }
    if (this.coverSystem.active) {
      this.coverSystem.exitCover();
      this.app.playerState.inCover = false;
      this.app.playerState.peeking = false;
      this.app.hud?.toast?.('EXITED COVER');
      this._syncHudWeapon();
      return false;
    }
    if (this.app.playerState.prone || this.app.character?.grounded === false) {
      this.app.hud?.toast?.('STAND OR LAND TO TAKE COVER');
      return false;
    }

    const vehicles = [
      this.app.playerCar,
      ...(Array.isArray(this.app.parkedVehicles) ? this.app.parkedVehicles : []),
    ].filter(Boolean);
    const candidate = this.coverSystem.findNearestCover(this.app.player.position, {
      worldBuilder: this.app.worldBuilder,
      props: this.app.physics?.props || [],
      vehicles,
    });
    if (!candidate) {
      this.app.hud?.toast?.('NO NEARBY COVER');
      return false;
    }

    this.interruptAttack({ cancelReload: false });
    this.coverSystem.enterCover(candidate, this.app.player.position);
    this.app.playerState.inCover = true;
    this.app.playerState.crouch = true;
    const aimKey = this.app?.input?.getBindingLabel?.('aim_guard') || 'I';
    this.app.hud?.toast?.(`IN COVER · RMB / ${aimKey} PEEK · LMB BLIND FIRE`);
    this.maybeShowCombatTip('cover-peek', `TIP · Hold RMB or ${aimKey} to peek over cover and tighten spread.`);
    this._syncHudWeapon();
    return true;
  }

  reload() {
    const weapon = getWeapon(this.weaponId);
    if (weapon.type !== 'ranged') return false;
    if (this.isReloading) return false;
    if (this.app?.playerState?.inVehicle || this.app?.playerState?.inBoat || this.app?.playerState?.inPlane) return false;

    const rec = this.getAmmoRecord(weapon.id);
    const magMax = this.getEffectiveWeaponStats(weapon.id).magazineSize || weapon.magazineSize || 12;
    if (rec.mag >= magMax) {
      this.app?.hud?.toast?.('MAGAZINE FULL');
      return false;
    }
    if (rec.reserve <= 0) {
      this.app?.hud?.toast?.('NO RESERVE AMMO · RESUPPLY AT GARAGE');
      return false;
    }

    this.interruptAttack({ cancelReload: false });
    this.isReloading = true;
    this.reloadWeaponId = weapon.id;
    this.reloadDuration = Math.max(0.3, weapon.reloadTime || 1.25);
    this.reloadTimer = this.reloadDuration;
    if (this.app?.characterAnimator?.triggerReload) {
      this.app.characterAnimator.triggerReload(this.reloadDuration, weapon.id);
    }
    audio.playBeep(360, 'triangle', 0.05);
    this._syncHudWeapon();
    return true;
  }

  buyAmmo(weaponId) {
    const weapon = getWeapon(weaponId);
    if (!weapon || weapon.type !== 'ranged') return { success: false, reason: 'invalid_weapon' };
    if (!weapon.owned) return { success: false, reason: 'not_owned' };
    const rec = this.getAmmoRecord(weapon.id);
    const maxRes = weapon.maxReserveAmmo || 96;
    if (rec.reserve >= maxRes) return { success: false, reason: 'ammo_full' };
    const cost = weapon.ammoPackCost || 90;
    if (!this.app.economy.spendCash(cost)) return { success: false, reason: 'insufficient_funds' };
    const addAmt = weapon.ammoPackAmount || 24;
    rec.reserve = Math.min(maxRes, rec.reserve + addAmt);
    this.app.playerState.cash = this.app.economy.getCash();
    this._syncHudWeapon();
    return { success: true, cost, added: addAmt, reserve: rec.reserve };
  }

  getCurrentSpread(weapon = getWeapon(this.weaponId)) {
    if (!weapon || weapon.type !== 'ranged') return 0;
    const aiming = Boolean(this.app?.cameraController?.aiming);
    const speed = this.app?.playerState
      ? Math.hypot(this.app.playerState.velocity.x || 0, this.app.playerState.velocity.z || 0)
      : 0;
    const moving = speed > 0.45;
    const eff = this.getEffectiveWeaponStats(weapon.id);
    let spread = eff.baseSpread ?? weapon.baseSpread ?? 0.02;
    if (this.coverSystem.active && !this.coverSystem.peeking) {
      spread = weapon.blindFireSpread ?? 0.1;
    } else if (aiming) {
      spread *= (weapon.aimSpreadMult ?? 0.35);
    }
    if (moving) spread += (weapon.moveSpreadBonus ?? 0.02);
    spread += this.bloom;
    return Math.min(0.24, Math.max(0.004, spread));
  }

  _isReducedMotion() {
    return typeof document !== 'undefined' && Boolean(document.body?.classList?.contains('reduced-motion'));
  }

  _getVisualIntensity() {
    const v = this.app?.cameraSettings?.get?.('visualIntensity');
    return typeof v === 'number' ? Math.max(0.2, Math.min(1.5, v)) : 1.0;
  }

  attemptAttack() {
    const weapon = getWeapon(this.weaponId);
    const isRanged = weapon.type === 'ranged';
    if (isRanged && this.isReloading) return false;

    const canChainCombo = !isRanged && !this.isAttacking && this.comboWindowTimer > 0 && this.comboStep < (weapon.comboMax || 3);
    if (!canChainCombo && this.attackCooldownTimer > 0) return false;
    if (!isRanged && this.isAttacking) return false;

    if (isRanged) {
      const rec = this.getAmmoRecord(weapon.id);
      if (rec.mag <= 0) {
        audio.playBeep(520, 'square', 0.03);
        if (rec.reserve > 0) {
          this.reload();
        } else {
          this.app?.hud?.toast?.('OUT OF AMMO · RESUPPLY AT GARAGE');
        }
        return false;
      }
      rec.mag -= 1;
    } else {
      const staminaCost = weapon.staminaCost || 8;
      const curStam = this.app?.playerState?.stamina ?? 100;
      if (curStam < staminaCost * 0.45) {
        audio.playBeep(145, 'sine', 0.05);
        this.app?.hud?.toast?.('LOW STAMINA');
        return false;
      }
      if (this.app?.playerState) {
        this.app.playerState.stamina = Math.max(0, curStam - staminaCost);
      }
      this.meleeStaminaRegenTimer = equipmentCatalog.combat.meleeStaminaRegenDelay || 0.35;
    }

    this.attackCooldownTimer = weapon.attackSpeed || 0.35;
    this.attackId += 1;
    this._hitTargetsThisAttack.clear();

    const duration = weapon.attackDuration || (isRanged ? 0.18 : 0.36);
    this.isAttacking = true;
    this.attackTimer = duration;
    this.inCombat = true;
    this.combatTimer = 0;
    this.playerRegenDelayTimer = this.app.playerState.health > 0 ? equipmentCatalog.combat.playerHealthRegenDelay : 0;

    if (!isRanged) {
      if (this.comboWindowTimer > 0) {
        this.comboStep = (this.comboStep % (weapon.comboMax || 3)) + 1;
      } else {
        this.comboStep = 1;
      }
      this.comboWindowTimer = duration + (weapon.comboWindow || 0.72);
      if (this.app?.characterAnimator && typeof this.app.characterAnimator.triggerMeleeCombo === 'function') {
        this.app.characterAnimator.triggerMeleeCombo(this.comboStep, duration);
      }
    }

    // Play original procedural swing / gunshot sound & restrained visual feedback
    const sfx = weapon.sound || {};
    if (isRanged) {
      const eff = this.getEffectiveWeaponStats(weapon.id);
      if (this.app?.audioManager && typeof this.app.audioManager.playGunshot3D === 'function') {
        this.app.audioManager.playGunshot3D(weapon.id, this.app.player?.position, { suppressed: eff.suppressed });
      } else {
        audio.playBeep(eff.suppressed ? (sfx.freq || 175) * 0.72 : (sfx.freq || 175), eff.suppressed ? 'triangle' : (sfx.type || 'sawtooth'), sfx.duration || 0.085);
      }
      const vis = this._getVisualIntensity();
      const reducedMotion = this._isReducedMotion();
      this.muzzleFlashTimer = reducedMotion ? 0.035 : (eff.suppressed ? 0.03 : 0.06);
      this.muzzleLight.color.setHex(weapon.muzzleColor || 0xffcf7a);
      this.muzzleLight.intensity = (reducedMotion ? 4.5 : (eff.suppressed ? 3.5 : 10.5)) * vis;

    const aiming = Boolean(this.app.cameraController?.aiming);
      const weaponPattern = Array.isArray(weapon.recoilPattern) ? weapon.recoilPattern : null;
      const patternYaw = weaponPattern && weaponPattern.length > 0
        ? weaponPattern[this.recoilShotIndex % weaponPattern.length]
        : (weapon.recoilYaw || 0.008);
      this.recoilShotIndex += 1;
      this.recoilResetTimer = weapon.recoil?.resetTime || 0.45;
      const recoilScale = (aiming ? 0.72 : 1.0) * (this.coverSystem.active && !this.coverSystem.peeking ? 1.15 : 1.0) * (eff.recoilMult || 1.0);
      if (this.app.cameraController && typeof this.app.cameraController.addRecoil === 'function') {
        this.app.cameraController.addRecoil((weapon.recoilPitch || 0.025) * recoilScale, patternYaw * recoilScale);
      }
      if (this.app.characterAnimator?.addRecoilImpulse) {
        this.app.characterAnimator.addRecoilImpulse((weapon.recoilPitch || 0.025) * 4.2 * (eff.recoilMult || 1.0), patternYaw * 2.5 * (eff.recoilMult || 1.0));
      }
      if (this.app.cameraController) {
        this.app.cameraController.addShake(0.14 * Math.min(1.2, vis) * (eff.recoilMult || 1.0), 0.11);
      }
      this.recoilVisualBoost = Math.min(16, this.recoilVisualBoost + 6.5 * (eff.recoilMult || 1.0));

      // Eject pooled shell casing
      const ejectX = this.app.player.position.x + Math.sin(this.app.playerState.yaw) * 0.55;
      const ejectZ = this.app.player.position.z + Math.cos(this.app.playerState.yaw) * 0.55;
      const casing = this.casingInstances.find(c => !c.active);
      if (casing) {
        casing.active = true;
        casing.life = casing.maxLife;
        casing.pos.set(ejectX, 1.38, ejectZ);
        casing.vel.set(
          Math.sin(this.app.playerState.yaw + Math.PI * 0.5) * 2.1 + (Math.random() - 0.5) * 0.8,
          3.4 + Math.random() * 1.4,
          Math.cos(this.app.playerState.yaw + Math.PI * 0.5) * 2.1 + (Math.random() - 0.5) * 0.8,
        );
        casing.rot.set((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4);
      }

      if (this.app.pedestrianAI && typeof this.app.pedestrianAI.triggerPanic === 'function') {
        this.app.pedestrianAI.triggerPanic(this.app.player.position, {
          radius: eff.suppressed ? 6.5 : 14,
          duration: eff.suppressed ? 1.4 : 2.5,
          cause: 'suppression',
        });
      }
      if (!eff.suppressed && this.app.police && typeof this.app.police.investigateLocation === 'function') {
        this.app.police.investigateLocation(this.app.player.position);
      }
      const witnessRange = eff.suppressed ? 12 : 30;
      const witnesses = typeof this.app._collectLawWitnesses === 'function'
        ? this.app._collectLawWitnesses(this.app.player.position, witnessRange)
        : [];
      if (witnesses.length > 0) {
        wantedSystem.reportEvent('gunfire', this.app.player.position, 0.22 * (eff.heatMult || 1.0), 1.5, true);
      }
    } else {
      const stepPitch = (sfx.freq || 320) * (this.comboStep === 3 ? 0.84 : (this.comboStep === 2 ? 1.08 : 1.0));
      audio.playBeep(stepPitch, sfx.type || 'sine', sfx.duration || 0.08);
    }

    if (this.app.audioManager) this.app.audioManager.duckForSfx();

    // Perform hit detection
    const yaw = isRanged ? this.app.input.cameraYaw : this.app.playerState.yaw;
    const hitRange = weapon.range;
    const hitAngle = isRanged ? Math.PI / 10 : Math.PI / 2.6;

    const pitch = isRanged ? (this.app.input.cameraPitch || 0) : 0;
    const forward = isRanged
      ? _fwd.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) * 0.65, Math.cos(yaw) * Math.cos(pitch)).normalize()
      : _fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
    const playerPos = _playerPos.copy(this.app.player.position);
    playerPos.y += 1.25;

    let hitSomething = false;
    const npcs = this.app.pedestrianAI ? this.app.pedestrianAI.getNPCs() : [];
    const policeUnits = this.app.police ? this.app.police.getUnits() : [];

    if (isRanged && this.bulletSystem) {
      if (this.coverSystem.active && !this.coverSystem.peeking) {
        this.coverSystem.notifyBlindFire(0.32);
      }
      const spread = this.getCurrentSpread(weapon);
      this.bloom = Math.min(weapon.maxBloom || 0.07, this.bloom + (weapon.bloomPerShot || 0.012));

      const origin = _origin.copy(this.app.player.position);
      if (this.coverSystem.active) {
        origin.add(this.coverSystem.getMuzzleOffset(yaw));
      } else if (this.app.player?.userData?.weaponMesh) {
        getWeaponMuzzleWorldPosition(this.app.player, origin);
      } else {
        origin.addScaledVector(forward, 0.58);
        origin.y += 1.28;
      }

      this.muzzleLight.position.copy(origin);

      const vehicles = this._vehiclesScratch;
      vehicles.length = 0;
      if (this.app.playerCar) vehicles.push(this.app.playerCar);
      if (this.app.missionTargetVehicle) vehicles.push(this.app.missionTargetVehicle);
      if (this.app.turfWarController?.getRaiderMeshes) {
        const raiders = this.app.turfWarController.getRaiderMeshes();
        for (let i = 0; i < raiders.length; i++) vehicles.push(raiders[i]);
      }
      if (Array.isArray(this.app.parkedVehicles)) {
        for (let i = 0; i < this.app.parkedVehicles.length; i++) {
          if (this.app.parkedVehicles[i]) vehicles.push(this.app.parkedVehicles[i]);
        }
      }

      const pellets = Math.max(1, Math.floor(weapon.pellets || 1));
      const cone = pellets > 1 ? Math.max(spread, weapon.spreadAngle || 0.085) : spread;
      let lastHitPoint = null;
      let feedbackEmitted = false;

      for (let pIdx = 0; pIdx < pellets; pIdx++) {
        const shotDir = _shotDir.copy(forward);
        shotDir.x += (Math.random() - 0.5) * 2 * cone;
        shotDir.y += (Math.random() - 0.5) * 1.4 * cone;
        shotDir.z += (Math.random() - 0.5) * 2 * cone;
        shotDir.normalize();

        const hit = this.bulletSystem.fire({
          origin,
          direction: shotDir,
          maxRange: hitRange,
          npcs,
          policeUnits,
          vehicles,
          worldBuilder: this.app.worldBuilder,
          damage: weapon.damage,
          headMult: weapon.headMult || 2.0,
          impulse: Math.max(6, (weapon.knockback || 2) * 3.2),
          muzzleScale: weapon.muzzleScale || 1.0,
          muzzleColor: weapon.muzzleColor || 0xffd27d,
          reducedMotion: this._isReducedMotion(),
          spawnFlash: pIdx === 0,
        });
        lastHitPoint = hit.point;

        if (pIdx === 0) {
          this.coverSystem.applySuppression({
            origin,
            hitPoint: hit.point,
            policeUnits,
            radius: weapon.suppressionRadius || 12,
            amount: weapon.suppressionAmount || 0.4,
          });
        }

        if (weapon.explosive && pIdx === 0) {
          const splashHit = this._detonateExplosion(hit.point, weapon, npcs, policeUnits, vehicles);
          if (splashHit) hitSomething = true;
          continue;
        }

        if (hit.type === 'npc' && hit.target && (pellets > 1 || !this._hitTargetsThisAttack.has(hit.target))) {
          this._hitTargetsThisAttack.add(hit.target);
          const scaledDmg = Math.max(1, Math.round(weapon.damage * (hit.damageMult || 1.0)));
          const rangedWep = hit.damageMult && hit.damageMult !== 1.0 ? { ...weapon, damage: scaledDmg } : weapon;
          const hitRes = this.applyDamageToNPC(hit.target, rangedWep, shotDir, hit.hitzone);
          if (!feedbackEmitted) {
            feedbackEmitted = true;
            this._triggerImpactFeedback({
              damage: scaledDmg,
              hitzone: hit.hitzone,
              killed: Boolean(hitRes?.killed),
              point: hit.point,
            });
          }
          hitSomething = true;
        } else if (hit.type === 'police' && hit.target && (pellets > 1 || !this._hitTargetsThisAttack.has(hit.target))) {
          this._hitTargetsThisAttack.add(hit.target);
          const scaledDmg = Math.max(1, Math.round(weapon.damage * (hit.damageMult || 1.0)));
          const rangedWep = hit.damageMult && hit.damageMult !== 1.0 ? { ...weapon, damage: scaledDmg } : weapon;
          const hitRes = this.applyDamageToPolice(hit.target, rangedWep, hit.hitzone);
          if (!feedbackEmitted) {
            feedbackEmitted = true;
            this._triggerImpactFeedback({
              damage: scaledDmg,
              hitzone: hit.hitzone,
              killed: Boolean(hitRes?.killed),
              point: hit.point,
            });
          }
          hitSomething = true;
        } else if (hit.type === 'vehicle' && hit.target) {
          const vehDmg = Math.max(1, Math.round(weapon.damage * 0.45 * (hit.damageMult || 1.0)));
          if (hit.target === this.app.playerCar && this.app.vehicle?.takeDamage) {
            this.app.vehicle.takeDamage(vehDmg);
          } else if (hit.target.userData?.isTurfRaider && this.app.turfWarController?.onTargetHit) {
            this.app.turfWarController.onTargetHit(hit.target, vehDmg);
          } else if (typeof this.app.onMissionTargetHit === 'function') {
            this.app.onMissionTargetHit(hit.target, vehDmg);
          }
          if (!feedbackEmitted) {
            feedbackEmitted = true;
            this._triggerImpactFeedback({
              damage: vehDmg,
              hitzone: hit.hitzone,
              killed: false,
              point: hit.point,
              isArmor: hit.hitzone === 'vehicleEngine',
            });
          }
          hitSomething = true;
        } else if (hit.type === 'prop') {
          hitSomething = true;
        }
      }
      if (weapon.explosive && lastHitPoint) {
        hitSomething = true;
      }
    } else {
      this.setGuard(false);
      if (this.app.particles?.emitMeleeSlash && this.app.player) {
        this.app.particles.emitMeleeSlash(this.app.player.position, yaw, {
          color: weapon.slashColor || 0xe8f4ff,
          sweep: weapon.slashSweep || 1.65,
          step: this.comboStep,
        });
      }

      const finCfg = equipmentCatalog.combat.melee || {};
      const staggerThreshold = finCfg.finisherStaggerThreshold || 85;
      const counterBonus = this.counterWindowTimer > 0 ? (finCfg.parryCounterMult || 1.6) : 1.0;
      const mult = ((weapon.comboMultipliers && weapon.comboMultipliers[this.comboStep - 1]) || 1.0) * counterBonus;
      const meleeDamage = Math.round(weapon.damage * mult);
      const meleeKnockback = (weapon.knockback || 1.5) * (this.comboStep === 3 ? 1.45 : 1.0);
      const meleeWeapon = { ...weapon, damage: meleeDamage, knockback: meleeKnockback };

      for (const npc of npcs) {
        if (npc.dead || this._hitTargetsThisAttack.has(npc)) continue;
        _toTarget.set(npc.position.x - playerPos.x, 0, npc.position.z - playerPos.z);
        const dist = _toTarget.length();
        if (dist > hitRange) continue;
        _toTarget.normalize();
        if (forward.dot(_toTarget) < Math.cos(hitAngle / 2)) continue;
        _midProbe.set((playerPos.x + npc.position.x) * 0.5, 1, (playerPos.z + npc.position.z) * 0.5);
        if (this.app.worldBuilder.collidesWithBuildings(_midProbe, 0.4)) continue;

        this._hitTargetsThisAttack.add(npc);
        const isFinisher = (npc.stagger || 0) >= staggerThreshold && dist <= (finCfg.finisherRange || 2.8);
        const strikeWeapon = isFinisher
          ? { ...meleeWeapon, damage: Math.round(meleeWeapon.damage * (finCfg.finisherDamageMult || 2.35)), staggerPower: 0 }
          : meleeWeapon;
        if (isFinisher) {
          this.app.characterAnimator?.triggerFinisher?.(0.55);
          this.app.playerState.stamina = Math.min(100, (this.app.playerState.stamina ?? 100) + (finCfg.finisherStaminaRefund || 25));
          this.app.hud?.toast?.('FINISHER TAKEDOWN');
        }
        const hitRes = this.applyDamageToNPC(npc, strikeWeapon, forward, isFinisher ? 'head' : 'torso');
        this._triggerImpactFeedback({
          damage: strikeWeapon.damage,
          hitzone: isFinisher ? 'head' : 'torso',
          killed: Boolean(hitRes?.killed),
          heavy: isFinisher || this.comboStep >= (weapon.comboMax || 2) || this.counterWindowTimer > 0,
        });
        this.counterWindowTimer = 0;
        hitSomething = true;
        break;
      }

      if (!hitSomething) {
        for (const unit of policeUnits) {
          if (unit.state === 'idle' || this._hitTargetsThisAttack.has(unit)) continue;
          _toTarget.set(unit.mesh.position.x - playerPos.x, 0, unit.mesh.position.z - playerPos.z);
          const dist = _toTarget.length();
          if (dist > hitRange) continue;
          _toTarget.normalize();
          if (forward.dot(_toTarget) < Math.cos(hitAngle / 2)) continue;
          _midProbe.set((playerPos.x + unit.mesh.position.x) * 0.5, 1, (playerPos.z + unit.mesh.position.z) * 0.5);
          if (this.app.worldBuilder.collidesWithBuildings(_midProbe, 0.4)) continue;

          this._hitTargetsThisAttack.add(unit);
          const isFinisher = (unit.stagger || 0) >= staggerThreshold && dist <= (finCfg.finisherRange || 2.8);
          const strikeWeapon = isFinisher
            ? { ...meleeWeapon, damage: Math.round(meleeWeapon.damage * (finCfg.finisherDamageMult || 2.35)), staggerPower: 0 }
            : meleeWeapon;
          if (isFinisher) {
            this.app.characterAnimator?.triggerFinisher?.(0.55);
            this.app.playerState.stamina = Math.min(100, (this.app.playerState.stamina ?? 100) + (finCfg.finisherStaminaRefund || 25));
            this.app.hud?.toast?.('FINISHER TAKEDOWN');
          }
          const hitRes = this.applyDamageToPolice(unit, strikeWeapon, isFinisher ? 'head' : 'torso');
          this._triggerImpactFeedback({
            damage: strikeWeapon.damage,
            hitzone: isFinisher ? 'head' : 'torso',
            killed: Boolean(hitRes?.killed),
            heavy: isFinisher || this.comboStep >= (weapon.comboMax || 2) || this.counterWindowTimer > 0,
          });
          this.counterWindowTimer = 0;
          hitSomething = true;
          break;
        }
      }

      if (!hitSomething && this.app.physics && Array.isArray(this.app.physics.props)) {
        for (const p of this.app.physics.props) {
          if (!p || p.destroyed || this._hitTargetsThisAttack.has(p)) continue;
          _toTarget.set(p.pos.x - playerPos.x, 0, p.pos.z - playerPos.z);
          if (_toTarget.length() > hitRange + 0.5) continue;
          _toTarget.normalize();
          if (forward.dot(_toTarget) < Math.cos(hitAngle / 2)) continue;
          this._hitTargetsThisAttack.add(p);
          _imp.copy(forward).multiplyScalar(meleeWeapon.knockback * 3.5);
          this.app.physics.applyImpulseToProp(p, _imp, meleeWeapon.damage);
          hitSomething = true;
          break;
        }
      }
    }

    if (!hitSomething) {
      audio.playBeep(200, 'sine', 0.045);
    }

    this.app.hud?.showCombatHit?.(hitSomething);
    this._syncHudWeapon();
    return true;
  }

  _triggerImpactFeedback({ damage = 0, hitzone = 'torso', killed = false, heavy = false, isArmor = false } = {}) {
    const isCrit = hitzone === 'head';
    const kind = isArmor ? 'armorBreak' : (isCrit ? 'headshot' : (killed ? 'kill' : 'body'));
    if (isCrit || killed || heavy) {
      const stopDuration = heavy ? 0.052 : 0.038;
      if (!this._isReducedMotion()) {
        this.hitstopTimer = Math.max(this.hitstopTimer, stopDuration);
      }
    }
    this.app.hud?.showHitmarker?.(kind);
    eventBus.emit('combat:hitmarker', {
      kind,
      damage: Math.round(damage),
      hitzone: hitzone || 'torso',
      critical: Boolean(isCrit || heavy),
    });
  }

  _detonateExplosion(point, weapon, npcs = [], policeUnits = [], vehicles = []) {
    if (!point) return false;
    const radius = Math.max(3, weapon.blastRadius || 8.5);
    const vis = this._getVisualIntensity();
    let hitAny = false;

    if (this.app?.particles) {
      if (typeof this.app.particles.emitExplosion === 'function') {
        this.app.particles.emitExplosion(point, { radius, intensity: vis });
      } else {
        this.app.particles.emitSparks?.(point, vis * 1.45);
        for (let i = 0; i < 6; i++) {
          this.app.particles.emit?.(
            point.x + (Math.random() - 0.5) * 2.2,
            (point.y || 0) + 0.5 + Math.random() * 1.2,
            point.z + (Math.random() - 0.5) * 2.2,
            (Math.random() - 0.5) * 4.5,
            2.8 + Math.random() * 2.6,
            (Math.random() - 0.5) * 4.5,
            { color: i % 2 === 0 ? 0xff5a22 : 0xffbe42, scale: 1.5, grow: 2.6, life: 0.72 },
          );
        }
      }
    }
    if (this.app?.cameraController) {
      this.app.cameraController.addShake(0.45 * vis, 0.3);
    }
    if (this.app?.audioManager?.playGunshot3D) {
      this.app.audioManager.playGunshot3D('weapon.launcher', point);
    } else {
      audio.playBeep(72, 'sawtooth', 0.28);
    }

    for (const npc of npcs) {
      if (!npc || npc.dead || !npc.position) continue;
      const dist = Math.hypot(npc.position.x - point.x, npc.position.z - point.z);
      if (dist > radius) continue;
      const falloff = Math.max(0.25, 1 - dist / radius);
      const dmg = Math.max(12, Math.round((weapon.damage || 135) * falloff));
      _away.set(npc.position.x - point.x, 0, npc.position.z - point.z);
      if (_away.lengthSq() < 0.001) _away.set(1, 0, 0);
      _away.normalize();
      this.applyDamageToNPC(npc, { ...weapon, damage: dmg, knockback: (weapon.knockback || 5) * falloff }, _away, 'torso');
      hitAny = true;
    }

    for (const unit of policeUnits) {
      if (!unit || unit.state === 'idle' || !unit.mesh) continue;
      const dist = Math.hypot(unit.mesh.position.x - point.x, unit.mesh.position.z - point.z);
      if (dist > radius) continue;
      const falloff = Math.max(0.25, 1 - dist / radius);
      const dmg = Math.max(18, Math.round((weapon.damage || 135) * falloff));
      this.applyDamageToPolice(unit, { ...weapon, damage: dmg }, 'torso');
      hitAny = true;
    }

    for (const v of vehicles) {
      const vPos = v && (v.position || v.mesh?.position);
      if (!vPos) continue;
      const dist = Math.hypot(vPos.x - point.x, vPos.z - point.z);
      if (dist > radius + 1.5) continue;
      const falloff = Math.max(0.3, 1 - dist / (radius + 1.5));
      const vehDmg = Math.max(20, Math.round((weapon.damage || 135) * 0.9 * falloff));
      if (v === this.app?.playerCar && this.app?.vehicle?.takeDamage) {
        this.app.vehicle.takeDamage(vehDmg);
      } else if (typeof this.app?.onMissionTargetHit === 'function') {
        this.app.onMissionTargetHit(v, vehDmg);
      }
      hitAny = true;
    }

    if (this.app?.physics && Array.isArray(this.app.physics.props)) {
      for (const p of this.app.physics.props) {
        if (!p || p.destroyed || !p.pos) continue;
        const dist = Math.hypot(p.pos.x - point.x, p.pos.z - point.z);
        if (dist > radius) continue;
        _imp.set(p.pos.x - point.x, 0.4, p.pos.z - point.z).normalize().multiplyScalar(14);
        this.app.physics.applyImpulseToProp(p, _imp, weapon.damage || 135);
        hitAny = true;
      }
    }

    if (hitAny) {
      this._triggerImpactFeedback({ damage: weapon.damage || 135, hitzone: 'torso', killed: false, heavy: true, isArmor: true });
    }
    return hitAny;
  }

  applyDamageToNPC(npc, weapon, hitDir = null, hitzone = 'torso') {
    if (npc.dead) return { killed: false };
    if (npc.missionCritical) {
      this.app.hud?.toast?.('PROTECTED MISSION CONTACT');
      return { killed: false };
    }
    const health = npc.health ?? getTargetHealth('pedestrian');
    const newHealth = Math.max(0, health - weapon.damage);
    npc.health = newHealth;
    const stagGain = (weapon.staggerPower ?? 20) * (hitzone === 'head' ? 1.8 : 1.0);
    npc.stagger = Math.min(100, (npc.stagger || 0) + stagGain);
    npc.staggerTimer = 2.0;

    if (hitDir) {
      _away.copy(hitDir).setY(0).normalize();
    } else {
      _away.set(npc.position.x - this.app.player.position.x, 0, npc.position.z - this.app.player.position.z).normalize();
    }
    npc.position.x += _away.x * weapon.knockback;
    npc.position.z += _away.z * weapon.knockback;

    wantedSystem.addHeat(equipmentCatalog.combat.wantedOnAssault, npc.position, 'assault');
    if (this.app?.playerState) {
      this.app.playerState.wanted = wantedSystem.getLevel();
      this.app.hud?.setWanted?.(this.app.playerState.wanted);
      this.app.hud?.setLawStatus?.(wantedSystem.getHudSummary());
    }

    if (newHealth <= 0) {
      npc.dead = true;
      npc.state = 'flee';
      npc.stateTimer = 0;
      if (this.app.ragdollPool) {
        _imp.copy(_away).multiplyScalar(Math.max(4, weapon.knockback * 2.5));
        _imp.y = 2.6;
        this.app.ragdollPool.spawn(npc.position, _imp, 0x476b8b, npc.direction || 0);
      }
      audio.playBeep(150, 'sine', 0.3);
      this.app.hud?.toast?.('TARGET NEUTRALIZED');
    } else {
      npc.state = 'flee';
      npc.stateTimer = 3.0;
      if (npc.fleeFrom && typeof npc.fleeFrom.copy === 'function') npc.fleeFrom.copy(this.app.player.position);
      else npc.fleeFrom = this.app.player.position.clone();
      audio.playBeep(300, 'sine', 0.15);
      this.app.hud?.showDamageNumber?.(weapon.damage, npc.position, hitzone === 'head');
    }
    if (this.app.particles) {
      _sparkPos.set(npc.position.x, npc.position.y + (hitzone === 'head' ? 1.5 : 0.7), npc.position.z);
      this.app.particles.emitSparks(_sparkPos, this._getVisualIntensity() * 0.75);
    }
    return { killed: newHealth <= 0, stagger: npc.stagger };
  }

  applyDamageToPolice(unit, weapon, hitzone = 'torso') {
    const health = unit.mesh.userData.health ?? getTargetHealth('police');
    const newHealth = Math.max(0, health - weapon.damage);
    unit.mesh.userData.health = newHealth;
    const stagGain = (weapon.staggerPower ?? 20) * (hitzone === 'head' ? 1.85 : 1.0);
    unit.stagger = Math.min(100, (unit.stagger || 0) + stagGain);
    unit.staggerTimer = 2.2;
    if (unit.stagger >= 85) {
      unit.attackTelegraphTimer = 0;
      unit.telegraphActive = false;
    }

    wantedSystem.addHeat(equipmentCatalog.combat.wantedOnAssault * 2, unit.mesh.position, 'officer_attacked');
    wantedSystem.setWanted(Math.min(5, wantedSystem.getLevel() + 1), 'officer_attacked');
    if (this.app?.playerState) {
      this.app.playerState.wanted = wantedSystem.getLevel();
      this.app.hud?.setWanted?.(this.app.playerState.wanted);
      this.app.hud?.setLawStatus?.(wantedSystem.getHudSummary());
    }

    unit.state = 'pursue';
    unit.arrestTimer = 0;
    unit.suppression = Math.min(1, (unit.suppression || 0) + 0.35);
    unit.suppressionTimer = Math.max(unit.suppressionTimer || 0, 2.5);
    if (this.app.particles) this.app.particles.emitSparks(unit.mesh.position, this._getVisualIntensity());

    if (newHealth <= 0) {
      unit.deactivate();
      audio.playBeep(100, 'sine', 0.4);
      this.app.hud?.toast?.('UNIT DISABLED');
    } else {
      audio.playBeep(250, 'sine', 0.2);
      this.app.hud?.showDamageNumber?.(weapon.damage, unit.mesh.position, hitzone === 'head');
    }
    if (this.bulletDecals) {
      _decalPos.set(unit.mesh.position.x, unit.mesh.position.y + 1.0, unit.mesh.position.z);
      _decalNorm.set(unit.mesh.position.x - this.app.player.position.x, 0, unit.mesh.position.z - this.app.player.position.z).normalize();
      this.bulletDecals.addPoint(_decalPos.x, _decalPos.y, _decalPos.z, _decalNorm);
    }
    return { killed: newHealth <= 0, stagger: unit.stagger };
  }

  takeDamage(amount, sourcePos, attackerUnit = null) {
    if (this.app?.character?.hasDodgeIFrames?.()) return;
    if (this.playerInvulnTimer > 0) return;
    if (!this.app.playerState) return;

    const meleeCfg = equipmentCatalog.combat.melee || {};
    const parryWindow = meleeCfg.perfectParryWindow || 0.2;
    if (this.isGuarding && this.guardHoldElapsed <= parryWindow) {
      // Timed perfect parry!
      const refund = meleeCfg.parryStaminaRefund || 20;
      this.app.playerState.stamina = Math.min(100, (this.app.playerState.stamina ?? 100) + refund);
      this.playerInvulnTimer = 0.38;
      this.counterWindowTimer = meleeCfg.parryCounterWindow || 1.1;
      if (attackerUnit) {
        attackerUnit.stagger = 100;
        attackerUnit.staggerTimer = 3.0;
        attackerUnit.suppression = 1.0;
        attackerUnit.suppressionTimer = 3.0;
        attackerUnit.attackTelegraphTimer = 0;
        attackerUnit.telegraphActive = false;
      }
      if (!this._isReducedMotion()) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.052);
      }
      if (this.app.characterAnimator?.triggerParry) {
        this.app.characterAnimator.triggerParry(0.28);
      }
      if (this.app.cameraController) {
        this.app.cameraController.addShake(0.18, 0.14);
      }
      if (this.app.particles && this.app.player) {
        _sparkPos.set(this.app.player.position.x, this.app.player.position.y + 1.25, this.app.player.position.z);
        this.app.particles.emitSparks(_sparkPos, 1.3);
      }
      audio.playBeep(780, 'triangle', 0.12);
      this.app.hud?.showHitmarker?.('parry');
      this.app.hud?.toast?.('PARRY! COUNTER WINDOW');
      eventBus.emit('combat:parry', {
        staminaRefund: refund,
        attackerId: attackerUnit?.id || 'unknown',
      });
      eventBus.emit('combat:hitmarker', { kind: 'parry', damage: 0, hitzone: 'guard', critical: true });
      this._syncHudWeapon();
      return;
    }

    // Interruption-safe cleanup so incoming hit-reaction never leaves attack lock
    this.interruptAttack({ cancelReload: false });

    const guardMult = this.isGuarding ? (1 - (meleeCfg.blockReduction || 0.6)) : 1.0;
    if (this.isGuarding) {
      this.app.playerState.stamina = Math.max(0, (this.app.playerState.stamina ?? 100) - 8);
      audio.playBeep(210, 'square', 0.07);
    }

    const coverMult = this.coverSystem ? this.coverSystem.getDamageMultiplier() : 1.0;
    const multipliedAmount = amount * this.app.difficulty.damageMultiplier * coverMult * guardMult;
    const curArmor = Math.max(0, Number(this.app.playerState.armor || 0));
    let remainingDamage = multipliedAmount;
    if (curArmor > 0) {
      const absorbed = Math.min(curArmor, remainingDamage * 0.75);
      this.app.playerState.armor = Math.max(0, curArmor - absorbed);
      remainingDamage = Math.max(0, remainingDamage - absorbed);
    }
    this.app.playerState.health = Math.max(0, this.app.playerState.health - remainingDamage);
    this.playerInvulnTimer = equipmentCatalog.combat.playerInvulnerabilityAfterHit;
    this.playerRegenDelayTimer = equipmentCatalog.combat.playerHealthRegenDelay;
    this.inCombat = true;
    this.combatTimer = 0;

    if (sourcePos) {
      wantedSystem.addHeat(0.05, sourcePos);
      this.app.hud?.showDirectionalDamage?.(sourcePos, this.app.cameraController?.yaw || 0, this.app.player?.position || null);
    }

    audio.playBeep(100, 'sawtooth', 0.2);
    if (this.app.cameraController) this.app.cameraController.addShake(0.32 * coverMult * guardMult, 0.24);
    if (this.app._mountSeq?.isAnyActive?.() && typeof this.app._cancelMountTransitions === 'function') {
      this.app._cancelMountTransitions('hit');
    }
    if (this.app.characterAnimator && !this.app.playerState.inVehicle && !this.isGuarding) {
      this.app.characterAnimator.triggerOneShot('hit_reaction', 0.35);
    }
    this.app.hud?.showDamageNumber?.(multipliedAmount, this.app.player.position, true);
    if (!this.isGuarding) {
      this.maybeShowCombatTip('parry-dodge', 'TIP · Tap L-CTRL to dodge roll, or RMB with melee to parry attacks.');
    }
    this._syncHudWeapon();
    eventBus.emit('combat:playerDamaged', {
      amount: multipliedAmount,
      health: this.app.playerState.health,
      armor: this.app.playerState.armor || 0,
    });

    if (this.app.playerState.health <= 0) {
      this.app.hud?.toast?.('DOWNED');
      this.respawn();
    }
  }

  findNearestSafeRespawn(fromPos = null) {
    const refPos = fromPos || this.app?.player?.position || new THREE.Vector3(-42, 0, -42);
    const candidates = [];

    for (const h of HOSPITAL_SPAWNS) {
      candidates.push({ id: h.id, name: h.name, x: h.position[0], z: h.position[2] });
    }
    const safehouses = getSafehouses();
    if (safehouses && this.app?.economy) {
      for (const sh of Object.values(safehouses)) {
        if (this.app.economy.ownsSafehouse(sh.id) && Array.isArray(sh.position)) {
          candidates.push({ id: sh.id, name: sh.name, x: sh.position[0], z: sh.position[2] });
        }
      }
    }

    const searchPos = wantedSystem.lastKnownPos;
    const searchRad = wantedSystem.searchRadius || 0;
    const wb = this.app?.worldBuilder;

    const scoreCandidate = (c) => {
      const dist = Math.hypot((refPos.x || 0) - c.x, (refPos.z || 0) - c.z);
      const inSearch = searchPos && searchRad > 0
        ? Math.hypot(c.x - searchPos.x, c.z - searchPos.z) < searchRad
        : false;
      return (inSearch ? 5000 : 0) + dist;
    };
    candidates.sort((a, b) => scoreCandidate(a) - scoreCandidate(b));

    const probe = new THREE.Vector3();
    for (const cand of candidates) {
      const offsets = [
        [0, 0], [3.5, 0], [-3.5, 0], [0, 3.5], [0, -3.5],
        [5, 5], [-5, 5], [5, -5], [-5, -5],
      ];
      for (const [ox, oz] of offsets) {
        probe.set(cand.x + ox, 0, cand.z + oz);
        if (!wb || !wb.collidesWithBuildings || !wb.collidesWithBuildings(probe, 1.0)) {
          return { name: cand.name, position: probe.clone() };
        }
      }
    }
    return { name: 'Mirage Medical Clinic', position: new THREE.Vector3(-42, 0, -42) };
  }

  respawn() {
    const saveMgr = this.app?.saveManager;
    if (saveMgr?.beginFragileTransition) saveMgr.beginFragileTransition('death-respawn');
    try {
      const diffName = this.app?.difficulty?.name || 'normal';
      const feeBase = diffName === 'easy' ? 50 : (diffName === 'hard' ? 200 : 100);
      const restoreHealth = diffName === 'hard' ? 75 : 100;
      const restoreArmor = diffName === 'easy' ? 25 : 0;
      const invulnGrace = diffName === 'easy' ? 4.5 : (diffName === 'hard' ? 3.5 : 4.0);

      const fee = Math.min(feeBase, this.app?.economy ? this.app.economy.getCash() : 0);
      if (fee > 0 && this.app?.economy) {
        this.app.economy.spendCash(fee, 'hospital:respawn');
      }
      if (this.app?.economy?.stats) {
        this.app.economy.stats.deaths = (this.app.economy.stats.deaths || 0) + 1;
      }

      if (this.app?.playerState) {
        this.app.playerState.cash = this.app?.economy ? this.app.economy.getCash() : this.app.playerState.cash;
        this.app.playerState.health = restoreHealth;
        this.app.playerState.armor = Math.max(this.app.playerState.armor || 0, restoreArmor);
        this.app.playerState.stamina = 100;
      }
      this.playerInvulnTimer = invulnGrace;
      this.inCombat = false;
      this.combatTimer = 0;
      this.playerRegenDelayTimer = 0;
      this.interruptAttack({ cancelReload: true });
      this.coverSystem.exitCover();

      const respawnSpot = this.findNearestSafeRespawn(this.app?.player?.position);

      if (this.app?.mission?.isActive?.() && typeof this.app.failMission === 'function') {
        this.app.failMission('player-dead');
      }
      if (this.app?.activitySystem?.isActive?.()) {
        this.app.activitySystem.fail('player-dead');
      }

      wantedSystem.setWanted(0);
      if (this.app?.playerState) this.app.playerState.wanted = 0;
      if (this.app?.police) this.app.police.deactivateAll();
      this.app?.hud?.setWanted?.(0);
      this.app?.hud?.setLawStatus?.(wantedSystem.getHudSummary());

      if (this.app?.interiorManager?.isInside?.() && typeof this.app.exitInterior === 'function') {
        this.app.exitInterior();
      }
      if (this.app?._mountSeq?.isAnyActive?.()) {
        if (typeof this.app._cancelMountTransitions === 'function') {
          this.app._cancelMountTransitions('respawn');
        } else {
          this.app._mountSeq.cancelEntry?.();
          this.app._mountSeq.cancelExit?.();
        }
      }
      if (this.app?.playerState?.inVehicle || this.app?.playerState?.inBoat || this.app?.playerState?.inPlane) {
        this.app.playerState.inVehicle = false;
        this.app.playerState.inBoat = false;
        this.app.playerState.inPlane = false;
        if (this.app.boat?.state) this.app.boat.state.active = false;
        if (this.app.aircraft?.setActive) this.app.aircraft.setActive(false);
        this.app.player.visible = true;
        if (this.app.playerCar?.userData) this.app.playerCar.userData.playerInCar = false;
        this.app.cameraController?.setInVehicle?.(false);
      }

      if (this.app?.player) {
        this.app.player.position.copy(respawnSpot.position);
      }
      if (this.app?.playerState?.velocity) {
        this.app.playerState.velocity.set(0, 0, 0);
      }
      this.app?._flashInteriorFade?.();
      this._syncHudWeapon();
      this.app?.hud?.toast?.(
        fee > 0
          ? `TREATED AT ${respawnSpot.name.toUpperCase()} · -$${fee}`
          : `TREATED AT ${respawnSpot.name.toUpperCase()}`
      );
      eventBus.emit('combat:playerRespawned', {
        location: respawnSpot.name,
        fee,
      });
      return respawnSpot;
    } finally {
      if (saveMgr?.endFragileTransition) saveMgr.endFragileTransition('death-respawn');
    }
  }

  update(dt) {
    const safeDt = Math.max(0, dt || 0);
    const weapon = getWeapon(this.weaponId);

    // Attack cooldown & active swing timer (frame-rate independent)
    if (this.attackCooldownTimer > 0) {
      this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - safeDt);
    }
    if (this.attackTimer > 0) {
      this.attackTimer -= safeDt;
      if (this.attackTimer <= 0) {
        this.attackTimer = 0;
        this.isAttacking = false;
      }
    }

    // Combo chain window decay
    if (this.comboWindowTimer > 0) {
      this.comboWindowTimer = Math.max(0, this.comboWindowTimer - safeDt);
      if (this.comboWindowTimer === 0) {
        this.comboStep = 0;
      }
    }

    if (this.meleeStaminaRegenTimer > 0) {
      this.meleeStaminaRegenTimer = Math.max(0, this.meleeStaminaRegenTimer - safeDt);
    }

    // Reload completion timer
    if (this.isReloading) {
      this.reloadTimer -= safeDt;
      if (this.reloadTimer <= 0) {
        const rw = getWeapon(this.reloadWeaponId || this.weaponId);
        const rec = this.getAmmoRecord(rw.id);
        if (rec) {
          const needed = Math.max(0, (rw.magazineSize || 12) - rec.mag);
          const transfer = Math.min(needed, rec.reserve);
          rec.mag += transfer;
          rec.reserve -= transfer;
          this.app.hud?.toast?.(`RELOADED · ${rec.mag}/${rec.reserve}`);
        }
        audio.playBeep(520, 'triangle', 0.06);
        this.cancelReload();
        this._syncHudWeapon();
      }
    }

    if (this.isGuarding) {
      this.guardHoldElapsed += safeDt;
    } else {
      this.guardHoldElapsed = 0;
    }
    if (this.counterWindowTimer > 0) {
      this.counterWindowTimer = Math.max(0, this.counterWindowTimer - safeDt);
    }
    if (this.recoilResetTimer > 0) {
      this.recoilResetTimer = Math.max(0, this.recoilResetTimer - safeDt);
      if (this.recoilResetTimer === 0) this.recoilShotIndex = 0;
    }

    // Bloom & visual recoil decay
    const decayRate = weapon.bloomDecay || 0.065;
    this.bloom = Math.max(0, this.bloom - decayRate * safeDt);
    this.recoilVisualBoost = Math.max(0, this.recoilVisualBoost - 38 * safeDt);

    // Muzzle flash light decay
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= safeDt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
      }
    }

    // Update contextual cover state & peek flag
    if (this.app?.player) {
      this.coverSystem.setPeeking(Boolean(this.app.cameraController?.aiming));
      this.coverSystem.update(safeDt, this.app.player.position, {
        inVehicle: Boolean(this.app.playerState?.inVehicle),
        inBoat: Boolean(this.app.playerState?.inBoat),
        grounded: this.app.character ? this.app.character.grounded : true,
        prone: Boolean(this.app.playerState?.prone),
      });
      if (this.app.playerState) {
        this.app.playerState.inCover = this.coverSystem.active;
        this.app.playerState.peeking = this.coverSystem.peeking;
      }
    }

    // Update casing physics
    if (this.casingMesh) {
      let dirty = false;
      const tempObj = this._tempObj;
      for (let i = 0; i < this.casingInstances.length; i++) {
        const c = this.casingInstances[i];
        if (!c.active) continue;
        dirty = true;
        c.life -= safeDt;
        if (c.life <= 0) {
          c.active = false;
          this.casingMesh.setMatrixAt(i, ZERO_MATRIX);
          continue;
        }
        c.pos.addScaledVector(c.vel, safeDt);
        c.vel.y -= 9.8 * safeDt;
        c.rot.x += 6 * safeDt;
        c.rot.z += 5 * safeDt;
        tempObj.position.copy(c.pos);
        tempObj.rotation.copy(c.rot);
        tempObj.scale.set(1, 1, 1);
        tempObj.updateMatrix();
        this.casingMesh.setMatrixAt(i, tempObj.matrix);
      }
      if (dirty) this.casingMesh.instanceMatrix.needsUpdate = true;
    }

    // Dynamic crosshair update when on-foot with ranged weapon
    const showCrosshair = Boolean(
      this.app.running
      && !this.app.paused
      && !this.app.playerState.inVehicle
      && !this.app.playerState.inBoat
      && !this.app.playerState.inPlane
      && weapon.type === 'ranged',
    );
    const spreadRad = this.getCurrentSpread(weapon);
    const spreadPx = 6 + spreadRad * 190 + this.recoilVisualBoost;
    const ammoHud = this.getAmmoHudState(weapon.id);
    if (this.app.hud && typeof this.app.hud.updateCrosshair === 'function') {
      this.app.hud.updateCrosshair({
        visible: showCrosshair,
        spreadPx,
        reloading: ammoHud.reloading,
        reloadProgress: ammoHud.reloadProgress,
        inCover: this.coverSystem.active,
        peeking: this.coverSystem.peeking,
      });
    } else if (typeof document !== 'undefined') {
      const crosshair = document.getElementById('crosshair');
      if (crosshair) crosshair.classList.toggle('hidden', !showCrosshair);
    }

    // Invulnerability timer
    if (this.playerInvulnTimer > 0) {
      this.playerInvulnTimer -= safeDt;
    }

    // Combat timer (for regen delay)
    if (this.inCombat) {
      if (!this._weaponWheelTipShown) {
        this._weaponWheelTipShown = true;
        this.maybeShowCombatTip('weapon-wheel', 'TIP · Hold Q for Weapon & Armor Wheel (slow-mo), or press G near cover.');
      }
      this.combatTimer += safeDt;
      if (this.combatTimer > equipmentCatalog.combat.playerHealthRegenDelay) {
        this.inCombat = false;
      }
    }

    // Health regeneration
    if (!this.inCombat && this.app.playerState.health < 100 && this.playerRegenDelayTimer <= 0) {
      this.playerRegenDelayTimer = 0;
      const regenAmount = equipmentCatalog.combat.playerHealthRegenRate * safeDt;
      this.app.playerState.health = Math.min(100, this.app.playerState.health + regenAmount);
      this._syncHudWeapon();
    } else if (this.playerRegenDelayTimer > 0) {
      this.playerRegenDelayTimer -= safeDt;
    }

    // Police retaliation against on-foot player with readable 0.42s telegraph before strike
    if (this.policeAttackTimer > 0) this.policeAttackTimer -= safeDt;
    if (!this.app.playerState.inVehicle && !this.app.playerState.inBoat && this.app.police) {
      const playerPos = this.app.player.position;
      for (const unit of this.app.police.getUnits()) {
        if (unit.state !== 'pursue') continue;
        if ((unit.stagger || 0) >= 85) {
          unit.telegraphActive = false;
          unit.attackTelegraphTimer = 0;
          continue;
        }
        const dist = unit.mesh.position.distanceTo(playerPos);
        if (unit.telegraphActive) {
          unit.attackTelegraphTimer -= safeDt;
          if (unit.attackTelegraphTimer <= 0) {
            unit.telegraphActive = false;
            const sup = Math.max(0, Math.min(1, unit.suppression || 0));
            unit.attackCooldown = 1.15 + sup * 1.1;
            this.policeAttackTimer = 1.0 + sup * 1.1;
            if (dist < 6.8) {
              if (sup > 0.25 && Math.random() < sup * 0.55) {
                if (this.app.particles) this.app.particles.emitSparks(playerPos, this._getVisualIntensity() * 0.6);
                audio.playBeep(180, 'sine', 0.04);
              } else {
                this.takeDamage(10, unit.mesh.position, unit);
              }
            }
          }
          break;
        }
        if (this.policeAttackTimer <= 0 && (unit.attackCooldown || 0) <= 0 && dist < 5.5) {
          unit.telegraphActive = true;
          unit.attackTelegraphTimer = 0.42;
          audio.playBeep(620, 'sine', 0.04);
          if (this.app.particles) {
            _sparkPos.set(unit.mesh.position.x, unit.mesh.position.y + 1.35, unit.mesh.position.z);
            this.app.particles.emitSparks(_sparkPos, 0.55);
          }
          break;
        }
      }
    }

    // Update NPC & police health and stagger decay
    if (this.app.pedestrianAI) {
      for (const npc of this.app.pedestrianAI.getNPCs()) {
        if (npc.health === undefined) npc.health = getTargetHealth('pedestrian');
        if (npc.staggerTimer > 0) {
          npc.staggerTimer = Math.max(0, npc.staggerTimer - safeDt);
        } else if (npc.stagger > 0) {
          npc.stagger = Math.max(0, npc.stagger - safeDt * 24);
        }
      }
    }
    if (this.app.police) {
      for (const unit of this.app.police.getUnits()) {
        if (unit.mesh.userData.health === undefined) {
          unit.mesh.userData.health = getTargetHealth('police');
        }
      }
    }

    if (this.bulletDecals) this.bulletDecals.update(safeDt);
    if (this.bulletSystem) this.bulletSystem.update(safeDt);
  }

  getWeapon() { return getWeapon(this.weaponId); }
  getWeaponId() { return this.weaponId; }

  setWeapon(weaponId) {
    const weapon = getWeapon(weaponId);
    if (!weapon || !weapon.owned) return false;
    this.interruptAttack({ cancelReload: true });
    this.setGuard(false);
    this.weaponId = weaponId;
    this.bloom = 0;
    this.recoilShotIndex = 0;
    this.syncHeldWeapon();
    this._emitWeaponChanged();
    return true;
  }

  buyWeapon(weaponId) {
    const weapon = getWeapon(weaponId);
    if (!weapon || weapon.owned) return { success: false, reason: 'already_owned' };
    if (!this.app.economy.spendCash(weapon.cost)) return { success: false, reason: 'insufficient_funds' };
    weapon.owned = true;
    if (weapon.type === 'ranged') {
      this.ammo[weapon.id] = {
        mag: weapon.magazineSize || 12,
        reserve: weapon.startReserveAmmo || 36,
      };
    }
    this.app.playerState.cash = this.app.economy.getCash();
    return { success: true, cost: weapon.cost };
  }

  getPlayerHealth() { return this.app.playerState ? this.app.playerState.health : 100; }
  isInvulnerable() { return this.playerInvulnTimer > 0; }

  getOwnedWeaponIds() {
    return Object.values(equipmentCatalog.weapons).filter(w => w.owned).map(w => w.id);
  }

  getNextUnownedWeapon() {
    return Object.values(equipmentCatalog.weapons).find(w => !w.owned) || null;
  }

  toSaveData() {
    const ammoOut = {};
    for (const [id, rec] of Object.entries(this.ammo)) {
      if (rec) {
        ammoOut[id] = {
          mag: Math.max(0, Math.floor(rec.mag || 0)),
          reserve: Math.max(0, Math.floor(rec.reserve || 0)),
        };
      }
    }
    return {
      ownedWeapons: this.getOwnedWeaponIds(),
      equippedWeapon: this.weaponId,
      weaponAmmo: ammoOut,
      seenCombatTips: Array.from(this.seenCombatTips),
    };
  }

  fromSaveData(data) {
    if (!data || typeof data !== 'object') return;
    this.restoreOwnedWeapons(data.ownedWeapons, data.equippedWeapon, data.weaponAmmo);
    if (Array.isArray(data.seenCombatTips)) {
      this.seenCombatTips = new Set(data.seenCombatTips.filter((t) => typeof t === 'string'));
    }
  }

  restoreOwnedWeapons(ownedIds, equippedId, savedAmmo = null) {
    if (Array.isArray(ownedIds)) {
      for (const id of ownedIds) {
        const w = equipmentCatalog.weapons[id];
        if (w) w.owned = true;
      }
    }
    if (savedAmmo && typeof savedAmmo === 'object') {
      for (const [id, rec] of Object.entries(savedAmmo)) {
        const w = equipmentCatalog.weapons[id];
        if (!w || w.type !== 'ranged' || !rec) continue;
        const effMag = this.getEffectiveWeaponStats(id).magazineSize || w.magazineSize || 24;
        this.ammo[id] = {
          mag: Math.max(0, Math.min(effMag, Math.floor(rec.mag ?? 0))),
          reserve: Math.max(0, Math.min(w.maxReserveAmmo || 144, Math.floor(rec.reserve ?? 0))),
        };
      }
    }
    if (equippedId && equipmentCatalog.weapons[equippedId]?.owned) {
      this.weaponId = equippedId;
    }
    this.syncHeldWeapon();
  }
}

export const combatSystem = null; // set by GameApp
