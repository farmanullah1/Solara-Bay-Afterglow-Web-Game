import * as THREE from 'three';
import { clamp } from '../engine/Time.js';
import { eventBus } from './EventBus.ts';
import { applyOutfitToHumanoid, characterOutfitCatalog, attachWeaponToHumanoid, applyWeaponModsToMesh } from '../actors/CharacterModel.js';
import { makeVehicleMesh, applyPlateTextureToVehicle, applyVehicleStyleToMesh } from '../actors/CharacterController.js';
import { getVehicleDef, vehicleCatalog } from '../data/vehicles/vehicle-catalog.js';
import { getVehiclePrice, getPaintColor, getVehicleUpgrade, getFoodItems, shopCatalog } from '../data/economy/shop-catalog.js';
import {
  PAINT_FINISH_OPTIONS,
  RIM_STYLE_OPTIONS,
  SPOILER_STYLE_OPTIONS,
  WINDOW_TINT_OPTIONS,
  HORN_TONE_OPTIONS,
  WEAPON_SKIN_OPTIONS,
  WEAPON_ATTACHMENT_OPTIONS,
  computeEffectiveWeaponStats,
} from '../data/economy/customization-catalog.js';
import { equipmentCatalog } from '../data/combat/equipment-catalog.js';
import {
  IMPOUND_RELEASE_FEE,
  CUSTOM_PLATE_FEE,
  DEFAULT_CUSTOM_PLATE,
  VEHICLE_STYLE_FEE,
  STRIPE_OPTIONS,
  UNDERGLOW_OPTIONS,
} from '../gameplay/economy/EconomySystem.js';
import { sanitizeVehiclePlate } from '../persistence/SaveManager.js';
import { audio } from '../audio/AudioSystem.js';
import { disposeObject3DResources } from '../world/WorldStreamer.js';

export const QUARTER_MILE_METERS = 402.3;
export const SIXTY_MPH_MS = 26.8224;
export const DYNO_TRIAL_BONUS = 350;
export const DYNO_START_POS = Object.freeze({ x: -102, y: 0, z: 102, yaw: Math.PI });
export const DYNO_TURN_GATE = Object.freeze({ x: -102, z: -98 });
export const MOD_BAY_SPOTS = Object.freeze([
  { id: 'modbay.auto-works', name: "Sal's Mod Bay", x: -96, z: 6, radius: 6.5 },
  { id: 'modbay.coral-bay', name: 'Coral Bay Mod Bay', x: 64, z: 42, radius: 6.5 },
]);

export function computeDynoStep({
  prevX,
  prevZ,
  curX,
  curZ,
  accumulatedMeters = 0,
  speedMs = 0,
  elapsedSec = 0,
  zeroSixtySec = null,
}) {
  const stepMeters = Math.hypot((Number(curX) || 0) - (Number(prevX) || 0), (Number(curZ) || 0) - (Number(prevZ) || 0));
  const nextDistance = (Number(accumulatedMeters) || 0) + stepMeters;
  let nextZeroSixty = zeroSixtySec;
  if (nextZeroSixty === null && Math.abs(Number(speedMs) || 0) >= SIXTY_MPH_MS) {
    nextZeroSixty = Number(elapsedSec.toFixed(2));
  }
  const finished = nextDistance >= QUARTER_MILE_METERS;
  return {
    distanceMeters: nextDistance,
    zeroSixtySec: nextZeroSixty,
    finished,
    elapsedSec: Number(elapsedSec.toFixed(2)),
  };
}

export function computeDynoGhostProgress(elapsedSec, bestQuarterMileSec, bestZeroSixtySec = null) {
  const t = Math.max(0, Number(elapsedSec) || 0);
  const totalT = Number(bestQuarterMileSec);
  if (!Number.isFinite(totalT) || totalT <= 0) return null;
  if (t >= totalT) {
    return {
      distanceMeters: QUARTER_MILE_METERS,
      x: DYNO_START_POS.x,
      z: DYNO_START_POS.z - QUARTER_MILE_METERS,
      finished: true,
    };
  }
  const rawT1 = Number.isFinite(bestZeroSixtySec) && bestZeroSixtySec > 0 ? bestZeroSixtySec : totalT * 0.3;
  const t1 = clamp(rawT1, 0.5, totalT * 0.72);
  const d1 = 0.5 * SIXTY_MPH_MS * t1;
  let dist = 0;
  if (t <= t1) {
    const a1 = SIXTY_MPH_MS / t1;
    dist = 0.5 * a1 * t * t;
  } else {
    const remT = Math.max(0.05, totalT - t1);
    const remD = Math.max(0, QUARTER_MILE_METERS - d1);
    const avgV2 = remD / remT;
    const v2 = Math.max(SIXTY_MPH_MS, avgV2 * 2 - SIXTY_MPH_MS);
    const a2 = (v2 - SIXTY_MPH_MS) / remT;
    const dt2 = t - t1;
    dist = d1 + SIXTY_MPH_MS * dt2 + 0.5 * a2 * dt2 * dt2;
  }
  const clampedDist = clamp(dist, 0, QUARTER_MILE_METERS);
  return {
    distanceMeters: clampedDist,
    x: DYNO_START_POS.x,
    z: DYNO_START_POS.z - clampedDist,
    finished: false,
  };
}

export class ShopController {
  constructor(app) {
    this.app = app;
    this.dynoTrial = null;
    this._dynoGateMesh = null;
    this._dynoGhostMesh = null;
    this._openWeaponModId = null;
  }

  _getMaxAnisotropy() {
    const rendererCaps = this.app.renderer?.renderer?.capabilities;
    if (rendererCaps && typeof rendererCaps.getMaxAnisotropy === 'function') {
      return Math.min(8, Math.max(1, rendererCaps.getMaxAnisotropy()));
    }
    return 4;
  }

  applyPlateVisual(defId, plateText) {
    const { app } = this;
    const plate = sanitizeVehiclePlate(plateText || DEFAULT_CUSTOM_PLATE);
    const aniso = this._getMaxAnisotropy();
    if (app.playerCar && app.playerCar.userData?.defId === defId) {
      applyPlateTextureToVehicle(app.playerCar, plate, aniso);
    }
    if (Array.isArray(app.parkedVehicles)) {
      for (const pv of app.parkedVehicles) {
        if (pv?.mesh && pv.defId === defId) {
          applyPlateTextureToVehicle(pv.mesh, plate, aniso);
        }
      }
    }
  }

  applyCustomPlate(defId, rawText) {
    const { app } = this;
    const res = app.economy.setVehiclePlate(defId, rawText, CUSTOM_PLATE_FEE);
    if (!res.success) {
      const reasons = {
        invalid_plate: 'ENTER 1–7 LETTERS/NUMBERS',
        insufficient_funds: `NEED $${CUSTOM_PLATE_FEE} TO STAMP PLATE`,
        unchanged: 'PLATE ALREADY STAMPED ON VEHICLE',
      };
      app.hud.toast(reasons[res.reason] || 'PLATE STAMP FAILED');
      return res;
    }
    app.playerState.cash = app.economy.getCash();
    this.applyPlateVisual(defId, res.plate);
    audio.playBeep(760, 'triangle', 0.11);
    app.hud.toast(`CUSTOM PLATE STAMPED · ${res.plate} (-$${res.cost})`);
    app.updateHUD();
    app.saveGame();
    this.renderShop(app._shopMode || 'shop');
    return res;
  }

  applyStyleVisual(defId, style = null) {
    const { app } = this;
    const resolved = style || app.economy?.getVehicleStyle?.(defId) || { stripeId: 'none', underglowId: 'none' };
    if (app.playerCar && app.playerCar.userData?.defId === defId) {
      applyVehicleStyleToMesh(app.playerCar, resolved);
    }
    if (Array.isArray(app.parkedVehicles)) {
      for (const pv of app.parkedVehicles) {
        if (pv?.mesh && pv.defId === defId) {
          applyVehicleStyleToMesh(pv.mesh, resolved);
        }
      }
    }
  }

  applyCustomStyle(defId, patch = {}) {
    const { app } = this;
    const res = app.economy.setVehicleStyle(defId, patch, VEHICLE_STYLE_FEE);
    if (!res.success) {
      const needed = res.cost ?? VEHICLE_STYLE_FEE;
      const msg = res.reason === 'insufficient_funds'
        ? `NEED $${needed} FOR CUSTOM STYLING`
        : (res.reason === 'unchanged' ? 'STYLE ALREADY APPLIED' : 'STYLE UPDATE FAILED');
      app.hud.toast(msg);
      return res;
    }
    app.playerState.cash = app.economy.getCash();
    this.applyStyleVisual(defId, res.style);
    if (patch.hornTone !== undefined && typeof audio.playHorn === 'function') {
      audio.playHorn(res.style.hornTone);
    } else if (typeof audio.playModRev === 'function') {
      audio.playModRev();
    } else {
      audio.playBeep(780, 'triangle', 0.11);
    }
    app.hud.toast(res.cost > 0 ? `CUSTOM STYLE APPLIED · -$${res.cost}` : 'CUSTOM STYLE EQUIPPED · FREE');
    app.updateHUD();
    app.saveGame();
    this.renderShop(app._shopMode || 'shop');
    return res;
  }

  _buildShopStyleButton(label, baseCost, finalCost, { owned = false, active = false, cash = 0 } = {}) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shop-btn';
    if (active) {
      btn.classList.add('active-part');
      btn.textContent = `${label} · ON`;
      btn.disabled = true;
    } else if (owned) {
      btn.classList.add('owned-part');
      btn.textContent = `${label} · OWNED`;
      btn.disabled = false;
    } else {
      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${label} `;
      btn.appendChild(nameSpan);
      if (finalCost < baseCost) {
        const strike = document.createElement('span');
        strike.className = 'shop-discount-strike';
        strike.textContent = `$${baseCost}`;
        btn.appendChild(strike);
        const disc = document.createElement('span');
        disc.textContent = ` $${finalCost}`;
        btn.appendChild(disc);
      } else {
        const priceSpan = document.createElement('span');
        priceSpan.textContent = finalCost > 0 ? `$${finalCost}` : 'FREE';
        btn.appendChild(priceSpan);
      }
      btn.disabled = cash < finalCost;
    }
    return btn;
  }

  openVehicleShop() {
    const { app } = this;
    const { ui } = app;
    if (!ui?.shopScreen || !ui?.shopItems) return;
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
    if (app.weaponWheel) app.weaponWheel.close(false);
    app.paused = true;
    app._clearHeldInputs();
    app.hud.hidePrompt();
    app._shopMode = 'shop';
    app._shopPreviewMode = 'shop';
    app._shopOrbitDrag = false;
    app._shopOrbitGraceTimer = 0;
    app._shopOrbitAngle = (app.carState?.yaw || 0) + 0.72;
    ui.shopScreen.classList.add('shop-showcase-mode');
    ui.shopScreen.classList.remove('hidden');
    if (ui.shopDyno) ui.shopDyno.classList.remove('hidden');
    this.renderShop('shop');
    if (app.focusManager) app.focusManager.activate(ui.shopScreen);
  }

  openWardrobe() {
    const { app } = this;
    const { ui } = app;
    if (!ui?.shopScreen || !ui?.shopItems) return;
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
    if (app.weaponWheel) app.weaponWheel.close(false);
    app.paused = true;
    app._clearHeldInputs();
    app.hud.hidePrompt();
    app._shopMode = 'wardrobe';
    app._shopPreviewMode = 'wardrobe';
    app._shopOrbitDrag = false;
    app._shopOrbitGraceTimer = 0;
    app._shopOrbitAngle = (app.playerState?.yaw || 0) + 0.35;
    ui.shopScreen.classList.add('shop-showcase-mode');
    ui.shopScreen.classList.remove('hidden');
    if (ui.shopDyno) ui.shopDyno.classList.add('hidden');
    this.renderShop('wardrobe');
    if (app.focusManager) app.focusManager.activate(ui.shopScreen);
  }

  closeShop() {
    const { app } = this;
    const { ui } = app;
    app._shopPreviewMode = null;
    app._shopOrbitDrag = false;
    app._shopOrbitGraceTimer = 0;
    if (ui?.shopScreen) {
      ui.shopScreen.classList.remove('shop-showcase-mode');
      ui.shopScreen.classList.add('hidden');
    }
    if (app.player && app.player.userData?.rig) {
      applyOutfitToHumanoid(app.player, app.playerOutfit || 'outfit.default');
    }
    if (app.combat?.syncHeldWeapon) app.combat.syncHeldWeapon();
    if (app.playerCar?.userData?.defId) {
      const defId = app.playerCar.userData.defId;
      const paintId = app.economy?.getVehiclePaint?.(defId);
      const paintDef = paintId ? getPaintColor(defId, paintId) : null;
      const baseDef = getVehicleDef(defId);
      this.applyVehiclePaint(defId, paintDef ? paintDef.color : baseDef.color);
    }
    if (app.focusManager && ui?.shopScreen) app.focusManager.deactivate(ui.shopScreen);
    app.paused = false;
  }

  computeVehicleDynoStats(defId, bonusesOverride = null) {
    const def = getVehicleDef(defId);
    const b = bonusesOverride || this.app.economy?.getUpgradeBonuses?.(defId) || {};
    const rawSpeed = (def.maxSpeed || 35) + (b.maxSpeedBonus || 0);
    const rawAccel = (def.acceleration || 20) + (b.accelerationBonus || 0);
    const rawHandling = ((def.steerRate || 4) * ((def.steerMult || 1) + (b.steerMultBonus || 0)))
      + ((def.brakeForce || 4) + (b.brakeForceBonus || 0)) * 0.6;
    const rawArmor = def.health || 100;
    return {
      def,
      kmh: Math.round(rawSpeed * 3.6),
      speed: clamp((rawSpeed / 62) * 100, 12, 100),
      accel: clamp((rawAccel / 42) * 100, 12, 100),
      handling: clamp((rawHandling / 18) * 100, 12, 100),
      armor: clamp((rawArmor / 160) * 100, 12, 100),
    };
  }

  renderShopDyno(defId, previewBonuses = null) {
    const { app } = this;
    const el = app.ui?.shopDyno;
    if (!el) return;
    if (app._shopMode === 'wardrobe') {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    const base = this.computeVehicleDynoStats(defId);
    const proj = previewBonuses ? this.computeVehicleDynoStats(defId, previewBonuses) : base;
    const rows = [
      ['SPEED', base.speed, proj.speed],
      ['ACCEL', base.accel, proj.accel],
      ['HANDLING', base.handling, proj.handling],
      ['ARMOR', base.armor, proj.armor],
    ];
    el.innerHTML = `<div class="dyno-head"><span>DYNO · ${base.def.name.toUpperCase()}</span><span class="tabular-nums">${proj.kmh} KM/H</span></div>`
      + rows.map(([label, bVal, pVal]) => {
        const bPct = clamp(bVal, 0, 100).toFixed(1);
        const deltaPct = Math.max(0, pVal - bVal).toFixed(1);
        const gained = pVal > bVal + 0.2;
        return `<div class="dyno-row"><span>${label}</span><div class="dyno-track"><span class="dyno-base" style="width:${bPct}%"></span><span class="dyno-delta" style="left:${bPct}%;width:${deltaPct}%"></span></div><span class="tabular-nums">${Math.round(pVal)}${gained ? ' ▲' : ''}</span></div>`;
      }).join('');
  }

  renderShop(mode = this.app._shopMode || 'shop') {
    const { app } = this;
    const { ui } = app;
    if (!ui?.shopItems || typeof document === 'undefined') return;
    const cash = app.economy.getCash();
    if (ui.shopCash) ui.shopCash.textContent = `$${Math.round(cash).toLocaleString('en-US')}`;
    if (mode !== 'wardrobe') {
      const curDefId = app.playerCar?.userData?.defId || app.economy?.getActiveVehicleId?.() || 'vehicle.coupe';
      this.renderShopDyno(curDefId);
    } else if (ui.shopDyno) {
      ui.shopDyno.classList.add('hidden');
    }
    ui.shopItems.innerHTML = '';

    const addSection = (title) => {
      const h = document.createElement('div');
      h.className = 'group-title';
      h.textContent = title;
      ui.shopItems.appendChild(h);
    };

    const renderWardrobeSection = () => {
      addSection('Safehouse Wardrobe & Outfits');
      for (const outfit of characterOutfitCatalog) {
        const owned = app.economy.ownsOutfit(outfit.id);
        const equipped = app.playerOutfit === outfit.id;
        const row = document.createElement('div');
        row.className = 'shop-item';
        row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${outfit.name}</span><span class="shop-item-desc">${outfit.description}</span></div>`;
        row.addEventListener('mouseenter', () => {
          app._shopPreviewMode = 'wardrobe';
          if (app.player?.userData?.rig) applyOutfitToHumanoid(app.player, outfit.id);
        });
        row.addEventListener('mouseleave', () => {
          if (app.player?.userData?.rig) applyOutfitToHumanoid(app.player, app.playerOutfit || 'outfit.default');
          if (app.combat?.syncHeldWeapon) app.combat.syncHeldWeapon();
        });
        const btn = document.createElement('button');
        btn.className = 'shop-btn';
        if (owned) {
          btn.textContent = equipped ? 'EQUIPPED' : 'EQUIP';
          btn.disabled = equipped;
          btn.addEventListener('click', () => {
            app._applyOutfit(outfit.id);
            app.hud.toast(`OUTFIT · ${outfit.name.toUpperCase()}`);
            app.saveGame();
            this.renderShop(mode);
          });
        } else {
          btn.textContent = `BUY $${outfit.cost}`;
          btn.disabled = cash < outfit.cost;
          btn.addEventListener('click', () => {
            const res = app.economy.buyOutfit(outfit.id);
            if (res.success) {
              app._applyOutfit(outfit.id);
              app.hud.toast(`OUTFIT UNLOCKED · ${outfit.name.toUpperCase()}`);
              app.updateHUD();
              app.saveGame();
              this.renderShop(mode);
            }
          });
        }
        row.appendChild(btn);
        ui.shopItems.appendChild(row);
      }
    };

    if (mode === 'wardrobe') {
      renderWardrobeSection();
      return;
    }

    renderWardrobeSection();

    addSection('Food, Café & Clinic');
    for (const food of getFoodItems()) {
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${food.name}</span><span class="shop-item-desc">${food.description}</span></div>`;
      const btn = document.createElement('button');
      btn.className = 'shop-btn';
      const needsHeal = (app.playerState.health < 100 && food.heal > 0)
        || ((app.playerState.stamina ?? 100) < 100 && (food.stamina || 0) > 0);
      btn.textContent = needsHeal ? `BUY $${food.cost}` : 'VITALS FULL';
      btn.disabled = !needsHeal || cash < food.cost;
      btn.addEventListener('click', () => {
        const res = app.economy.buyFoodItem(food.id, app.playerState.health, app.playerState.stamina ?? 100);
        if (res.success) {
          app.playerState.health = res.newHealth;
          app.playerState.stamina = res.newStamina;
          app.playerState.cash = app.economy.getCash();
          audio.playBeep(700, 'triangle', 0.1);
          app.hud.toast(`${food.name.toUpperCase()} · +${Math.round(res.healed)} HP`);
          app.updateHUD();
          app.saveGame();
          this.renderShop(mode);
        }
      });
      row.appendChild(btn);
      ui.shopItems.appendChild(row);
    }

    addSection('Vehicles');
    const activeVehIdForDyno = app.playerCar?.userData?.defId || app.economy?.getActiveVehicleId?.() || 'vehicle.coupe';
    for (const [defId, def] of Object.entries(vehicleCatalog)) {
      const owned = app.economy.ownsVehicle(defId);
      const price = getVehiclePrice(defId);
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${def.name}</span><span class="shop-item-desc">Top Speed ${Math.round(def.maxSpeed * 3.6)} km/h</span></div>`;
      row.addEventListener('mouseenter', () => {
        app._shopPreviewMode = 'shop';
        this.renderShopDyno(defId);
      });
      row.addEventListener('mouseleave', () => {
        this.renderShopDyno(activeVehIdForDyno);
      });
      const btn = document.createElement('button');
      btn.className = 'shop-btn';
      btn.textContent = owned ? 'OWNED' : `BUY $${price}`;
      btn.disabled = owned || cash < price;
      btn.addEventListener('click', () => {
        const res = this.buyVehicle(defId);
        if (res.success) {
          audio.playBeep(760, 'triangle', 0.1);
          app.saveGame();
          this.renderShop();
        }
      });
      row.appendChild(btn);
      ui.shopItems.appendChild(row);
    }

    const shopDiscPct = app.economy.getShopDiscountPct ? app.economy.getShopDiscountPct() : 0;
    addSection(shopDiscPct > 0 ? `Weapons & Gear · ${shopDiscPct}% Faction Discount` : 'Weapons & Gear');
    for (const w of Object.values(equipmentCatalog.weapons)) {
      const equipped = app.combat && app.combat.getWeaponId() === w.id;
      const curMod = app.economy?.getWeaponMod?.(w.id) || null;
      const row = document.createElement('div');
      row.className = 'shop-item';
      const ammoRec = (w.type === 'ranged' && app.combat) ? app.combat.getAmmoRecord(w.id) : null;
      const ammoDesc = ammoRec ? ` · Ammo ${ammoRec.mag}/${ammoRec.reserve}` : '';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${w.name}</span><span class="shop-item-desc">${w.description}${ammoDesc}</span></div>`;
      row.addEventListener('mouseenter', () => {
        app._shopPreviewMode = 'wardrobe';
        if (app.player) attachWeaponToHumanoid(app.player, w.id, app.economy?.getWeaponMod?.(w.id) || null);
      });
      row.addEventListener('mouseleave', () => {
        if (app.combat?.syncHeldWeapon) app.combat.syncHeldWeapon();
      });
      const actions = document.createElement('div');
      actions.className = 'shop-actions-col';
      const btn = document.createElement('button');
      btn.className = 'shop-btn';
      if (w.owned) {
        btn.textContent = equipped ? 'EQUIPPED' : 'EQUIP';
        btn.disabled = equipped;
        btn.addEventListener('click', () => {
          if (app.combat) app.combat.setWeapon(w.id);
          app.updateHUD();
          app.saveGame();
          this.renderShop();
        });
        actions.appendChild(btn);

        if (w.type === 'ranged' && app.combat) {
          const maxRes = w.maxReserveAmmo || 96;
          const packCost = w.ammoPackCost || 90;
          const packAmt = w.ammoPackAmount || 24;
          const ammoBtn = document.createElement('button');
          ammoBtn.className = 'shop-btn';
          ammoBtn.textContent = ammoRec.reserve >= maxRes ? 'AMMO FULL' : `+${packAmt} AMMO $${packCost}`;
          ammoBtn.disabled = ammoRec.reserve >= maxRes || cash < packCost;
          ammoBtn.addEventListener('click', () => {
            const res = app.combat.buyAmmo(w.id);
            if (res.success) {
              app.hud.toast(`RESUPPLIED · +${res.added} ROUNDS`);
              app.updateHUD();
              app.saveGame();
              this.renderShop();
            }
          });
          actions.appendChild(ammoBtn);
        }

        if (w.id !== 'weapon.bare-hands') {
          const isOpen = this._openWeaponModId === w.id;
          const modToggle = document.createElement('button');
          modToggle.type = 'button';
          modToggle.className = isOpen ? 'shop-btn active-part' : 'shop-btn';
          modToggle.textContent = isOpen ? 'CLOSE MODS' : 'CUSTOMIZE';
          modToggle.addEventListener('click', () => {
            this._openWeaponModId = isOpen ? null : w.id;
            if (!isOpen && app.combat && app.combat.getWeaponId() !== w.id) {
              app.combat.setWeapon(w.id);
            }
            app._shopPreviewMode = 'wardrobe';
            this.renderShop(mode);
          });
          actions.appendChild(modToggle);
        }
      } else {
        btn.textContent = `BUY $${w.cost}`;
        btn.disabled = cash < w.cost;
        btn.addEventListener('click', () => {
          if (!app.combat) return;
          const res = app.combat.buyWeapon(w.id);
          if (res.success) {
            app.combat.setWeapon(w.id);
            audio.playBeep(760, 'triangle', 0.1);
            app.hud.toast(`BOUGHT · ${w.name.toUpperCase()}`);
            app.updateHUD();
            app.saveGame();
            this.renderShop();
          }
        });
        actions.appendChild(btn);
      }
      row.appendChild(actions);
      ui.shopItems.appendChild(row);

      if (w.owned && w.id !== 'weapon.bare-hands' && this._openWeaponModId === w.id) {
        const drawer = document.createElement('div');
        drawer.className = 'weapon-mod-drawer';
        const effectiveMod = curMod || { skinId: 'factory', ownedSkins: ['factory'], attachments: {} };
        const effStats = computeEffectiveWeaponStats(w, effectiveMod);

        const skinLabel = document.createElement('div');
        skinLabel.className = 'weapon-mod-heading';
        skinLabel.textContent = 'FINISH & SKIN';
        drawer.appendChild(skinLabel);

        const skinWrap = document.createElement('div');
        skinWrap.className = 'customization-sub';
        for (const skin of WEAPON_SKIN_OPTIONS) {
          const isOwned = skin.id === 'factory' || (effectiveMod.ownedSkins || []).includes(skin.id);
          const isActive = effectiveMod.skinId === skin.id;
          const finalCost = app.economy.getWeaponSkinCost ? app.economy.getWeaponSkinCost(w.id, skin.id) : (isOwned ? 0 : skin.cost);
          const sBtn = this._buildShopStyleButton(skin.label, skin.cost, finalCost, { owned: isOwned, active: isActive, cash });
          sBtn.addEventListener('mouseenter', () => {
            app._shopPreviewMode = 'wardrobe';
            if (app.player) {
              const wm = attachWeaponToHumanoid(app.player, w.id, { ...effectiveMod, skinId: skin.id });
              if (wm) applyWeaponModsToMesh(wm, { ...effectiveMod, skinId: skin.id });
            }
          });
          sBtn.addEventListener('mouseleave', () => {
            if (app.combat?.syncHeldWeapon) app.combat.syncHeldWeapon();
          });
          sBtn.addEventListener('click', () => {
            const res = app.economy.setWeaponSkin(w.id, skin.id);
            if (!res.success) {
              app.hud.toast(res.reason === 'insufficient_funds' ? `NEED $${res.cost} FOR ${skin.label.toUpperCase()}` : 'FINISH ALREADY APPLIED');
              return;
            }
            app.playerState.cash = app.economy.getCash();
            if (app.combat?.syncHeldWeapon) app.combat.syncHeldWeapon();
            audio.playBeep(820, 'triangle', 0.1);
            app.hud.toast(res.cost > 0 ? `${skin.label.toUpperCase()} FINISH · -$${res.cost}` : `${skin.label.toUpperCase()} EQUIPPED`);
            app.updateHUD();
            app.saveGame();
            this.renderShop(mode);
          });
          skinWrap.appendChild(sBtn);
        }
        drawer.appendChild(skinWrap);

        if (w.type === 'ranged') {
          const attLabel = document.createElement('div');
          attLabel.className = 'weapon-mod-heading';
          attLabel.textContent = 'TACTICAL ATTACHMENTS';
          drawer.appendChild(attLabel);

          const attWrap = document.createElement('div');
          attWrap.className = 'customization-sub';
          for (const att of WEAPON_ATTACHMENT_OPTIONS) {
            const installed = Boolean(effectiveMod.attachments?.[att.id]);
            const finalCost = app.economy.getWeaponAttachmentCost ? app.economy.getWeaponAttachmentCost(w.id, att.id) : (installed ? 0 : att.cost);
            const aBtn = this._buildShopStyleButton(
              `${att.label} (${att.shortLabel})`,
              att.cost,
              finalCost,
              { owned: installed, active: installed, cash },
            );
            if (installed) aBtn.textContent = `${att.label} · INSTALLED`;
            aBtn.addEventListener('mouseenter', () => {
              if (installed) return;
              app._shopPreviewMode = 'wardrobe';
              if (app.player) {
                const previewMod = {
                  ...effectiveMod,
                  attachments: { ...(effectiveMod.attachments || {}), [att.id]: true },
                };
                const wm = attachWeaponToHumanoid(app.player, w.id, previewMod);
                if (wm) applyWeaponModsToMesh(wm, previewMod);
              }
            });
            aBtn.addEventListener('mouseleave', () => {
              if (app.combat?.syncHeldWeapon) app.combat.syncHeldWeapon();
            });
            aBtn.addEventListener('click', () => {
              const res = app.economy.buyWeaponAttachment(w.id, att.id);
              if (!res.success) {
                app.hud.toast(res.reason === 'insufficient_funds' ? `NEED $${res.cost} FOR ${att.label.toUpperCase()}` : 'ALREADY INSTALLED');
                return;
              }
              app.playerState.cash = app.economy.getCash();
              if (app.combat?.syncHeldWeapon) app.combat.syncHeldWeapon();
              audio.playBeep(860, 'triangle', 0.11);
              app.hud.toast(`${att.label.toUpperCase()} INSTALLED · -$${res.cost}`);
              app.updateHUD();
              app.saveGame();
              this.renderShop(mode);
            });
            attWrap.appendChild(aBtn);
          }
          drawer.appendChild(attWrap);
        }

        const statsGrid = document.createElement('div');
        statsGrid.className = 'weapon-stat-grid';
        const barEntries = w.type === 'ranged'
          ? [
            ['CAPACITY', effStats.bars.capacity, `${effStats.magazineSize} rds`],
            ['ACCURACY', effStats.bars.accuracy, `${effStats.bars.accuracy}`],
            ['STABILITY', effStats.bars.stability, `${effStats.bars.stability}`],
            ['STEALTH', effStats.bars.stealth, effStats.suppressed ? 'SILENT' : `${effStats.bars.stealth}`],
          ]
          : [
            ['ACCURACY', effStats.bars.accuracy, `${effStats.bars.accuracy}`],
            ['STEALTH', effStats.bars.stealth, 'SILENT'],
          ];
        for (const [label, pct, valText] of barEntries) {
          const sr = document.createElement('div');
          sr.className = 'weapon-stat-row';
          sr.innerHTML = `<span class="weapon-stat-label">${label}</span><div class="weapon-stat-track"><span class="weapon-stat-fill" style="width:${clamp(pct, 0, 100)}%"></span></div><span class="weapon-stat-val tabular-nums">${valText}</span>`;
          statsGrid.appendChild(sr);
        }
        drawer.appendChild(statsGrid);
        ui.shopItems.appendChild(drawer);
      }
    }

    const armorRow = document.createElement('div');
    armorRow.className = 'shop-item';
    const curArmor = Math.round(app.playerState.armor || 0);
    armorRow.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">Kevlar Vest</span><span class="shop-item-desc">Absorbs 75% of incoming combat damage · Current ${curArmor}%</span></div>`;
    const armorBtn = document.createElement('button');
    armorBtn.className = 'shop-btn';
    armorBtn.textContent = curArmor >= 100 ? 'ARMOR FULL' : 'BUY ARMOR $350';
    armorBtn.disabled = curArmor >= 100 || cash < 350;
    armorBtn.addEventListener('click', () => {
      if (!app.economy.spendCash(350)) return;
      app.playerState.cash = app.economy.getCash();
      app.playerState.armor = 100;
      app.hud.toast('ARMOR EQUIPPED · 100%');
      app.updateHUD();
      app.saveGame();
      this.renderShop(mode);
    });
    armorRow.appendChild(armorBtn);
    ui.shopItems.appendChild(armorRow);

    addSection('Garage, Plates & Dyno Strip');
    const dynoActiveDef = getVehicleDef(activeVehIdForDyno);
    const dynoRec = app.economy.getDynoRecord(activeVehIdForDyno);
    const dynoTrialRow = document.createElement('div');
    dynoTrialRow.className = 'shop-item';
    const dynoBestCopy = dynoRec
      ? `Best ${dynoRec.bestQuarterMileSec.toFixed(2)}s · 0–60 ${dynoRec.bestZeroSixtySec !== null ? `${dynoRec.bestZeroSixtySec.toFixed(2)}s` : '--'}`
      : 'First record pays $350 bonus';
    dynoTrialRow.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">Coastal 1/4-Mile Trial · ${dynoActiveDef.name}</span><span class="shop-item-desc">Ocean Mirage Strip 402.3m run · ${dynoBestCopy}</span></div>`;
    const dynoBtn = document.createElement('button');
    dynoBtn.type = 'button';
    dynoBtn.className = 'shop-btn';
    dynoBtn.textContent = 'RUN QUARTER-MILE TRIAL';
    dynoBtn.disabled = app.mission?.isActive?.() || app.activitySystem?.isActive?.();
    dynoBtn.addEventListener('click', () => this.startQuarterMileTrial());
    dynoTrialRow.appendChild(dynoBtn);
    ui.shopItems.appendChild(dynoTrialRow);

    const activePlate = app.economy.getVehiclePlate(activeVehIdForDyno);
    const plateRow = document.createElement('div');
    plateRow.className = 'shop-item';
    const plateInfo = document.createElement('div');
    plateInfo.className = 'shop-item-info';
    plateInfo.innerHTML = `<span class="shop-item-name">Custom License Plate · $${CUSTOM_PLATE_FEE}</span><span class="shop-item-desc">1–7 characters (A-Z, 0-9, space, -) · Current: ${activePlate}</span>`;
    plateRow.appendChild(plateInfo);
    const plateControls = document.createElement('div');
    plateControls.className = 'customization-sub';
    const plateInput = document.createElement('input');
    plateInput.type = 'text';
    plateInput.maxLength = 7;
    plateInput.value = activePlate;
    plateInput.className = 'plate-input';
    plateInput.setAttribute('aria-label', 'Custom license plate text');
    const plateBtn = document.createElement('button');
    plateBtn.type = 'button';
    plateBtn.className = 'shop-btn';
    plateBtn.textContent = `STAMP PLATE $${CUSTOM_PLATE_FEE}`;
    plateBtn.disabled = cash < CUSTOM_PLATE_FEE;
    plateBtn.addEventListener('click', () => this.applyCustomPlate(activeVehIdForDyno, plateInput.value));
    plateControls.appendChild(plateInput);
    plateControls.appendChild(plateBtn);
    plateRow.appendChild(plateControls);
    ui.shopItems.appendChild(plateRow);

    const activeStyle = app.economy.getVehicleStyle?.(activeVehIdForDyno) || {
      stripeId: 'none',
      underglowId: 'none',
      paintFinish: 'gloss',
      rimStyle: 'stock',
      spoilerStyle: 'none',
      windowTint: 'clear',
      hornTone: 'stock',
    };
    const renderVehicleStyleRow = ({ title, desc, field, options, fallbackCost = VEHICLE_STYLE_FEE, isHorn = false }) => {
      const row = document.createElement('div');
      row.className = 'shop-item';
      const curVal = activeStyle[field] || options[0].id;
      const curLabel = (options.find((o) => o.id === curVal)?.label || curVal).toUpperCase();
      const discTag = shopDiscPct > 0 ? ` · ${shopDiscPct}% FACTION OFF` : '';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${title}</span><span class="shop-item-desc">${desc} · Current: ${curLabel}${discTag}</span></div>`;
      const btnWrap = document.createElement('div');
      btnWrap.className = 'customization-sub';
      for (const opt of options) {
        const isActive = curVal === opt.id;
        const owned = app.economy.ownsVehicleStylePart
          ? app.economy.ownsVehicleStylePart(activeVehIdForDyno, field, opt.id)
          : (isActive || ['none', 'gloss', 'stock', 'clear'].includes(opt.id));
        const baseCost = opt.cost !== undefined ? opt.cost : (['none', 'gloss', 'stock', 'clear'].includes(opt.id) ? 0 : fallbackCost);
        const finalCost = owned ? 0 : (app.economy.getVehicleStylePartCost
          ? app.economy.getVehicleStylePartCost(activeVehIdForDyno, field, opt.id, fallbackCost)
          : baseCost);
        const btn = this._buildShopStyleButton(opt.label, baseCost, finalCost, { owned, active: isActive, cash });
        if (isHorn) {
          btn.addEventListener('mouseenter', () => {
            if (typeof audio.playHorn === 'function') audio.playHorn(opt.id);
          });
        } else {
          btn.addEventListener('mouseenter', () => {
            app._shopPreviewMode = 'shop';
            this.applyStyleVisual(activeVehIdForDyno, { ...activeStyle, [field]: opt.id });
          });
          btn.addEventListener('mouseleave', () => {
            this.applyStyleVisual(activeVehIdForDyno, activeStyle);
          });
        }
        btn.addEventListener('click', () => this.applyCustomStyle(activeVehIdForDyno, { [field]: opt.id }));
        btnWrap.appendChild(btn);
      }
      row.appendChild(btnWrap);
      ui.shopItems.appendChild(row);
    };

    renderVehicleStyleRow({
      title: '80s Racing Stripes',
      desc: 'Twin hood & roof decals',
      field: 'stripeId',
      options: STRIPE_OPTIONS,
    });
    renderVehicleStyleRow({
      title: 'Neon Underglow',
      desc: 'Soft ground-projected chassis glow',
      field: 'underglowId',
      options: UNDERGLOW_OPTIONS,
    });
    renderVehicleStyleRow({
      title: 'Paint Finish',
      desc: 'Clearcoat gloss, metallic flake, matte, or pearl',
      field: 'paintFinish',
      options: PAINT_FINISH_OPTIONS,
    });
    renderVehicleStyleRow({
      title: 'Wheel Rims',
      desc: 'Custom alloy finishes & dish profiles',
      field: 'rimStyle',
      options: RIM_STYLE_OPTIONS,
    });
    renderVehicleStyleRow({
      title: 'Rear Spoiler',
      desc: 'Deck lip, street wing, or Miami GT wing',
      field: 'spoilerStyle',
      options: SPOILER_STYLE_OPTIONS,
    });
    renderVehicleStyleRow({
      title: 'Window Tint',
      desc: 'Smoked, limo black, or sunset bronze glass',
      field: 'windowTint',
      options: WINDOW_TINT_OPTIONS,
    });
    renderVehicleStyleRow({
      title: 'Horn Tone',
      desc: 'Hover to audition · press H while driving',
      field: 'hornTone',
      options: HORN_TONE_OPTIONS,
      isHorn: true,
    });

    for (const [defId, def] of Object.entries(vehicleCatalog)) {
      if (!app.economy.ownsVehicle(defId)) continue;
      const isCurrent = app.playerCar && app.playerCar.userData.defId === defId;
      const curHealth = isCurrent ? app.carState.health : app.economy.getVehicleHealth(defId);
      const maxHealth = def.health || 100;
      const stored = app.economy.isVehicleStored(defId);
      const impounded = app.economy.isVehicleImpounded(defId);
      const statusText = impounded ? 'IMPOUNDED' : (stored ? 'STORED IN GARAGE' : (isCurrent ? 'ACTIVE' : 'PARKED NEARBY'));
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${def.name}</span><span class="shop-item-desc">${statusText} · Integrity ${Math.round(curHealth)}/${maxHealth}</span></div>`;
      const actions = document.createElement('div');
      actions.className = 'customization-sub';

      if (impounded) {
        const relBtn = document.createElement('button');
        relBtn.className = 'shop-btn';
        relBtn.textContent = `RELEASE $${IMPOUND_RELEASE_FEE}`;
        relBtn.disabled = cash < IMPOUND_RELEASE_FEE;
        relBtn.addEventListener('click', () => {
          const res = app.economy.releaseImpound(defId);
          if (res.success) {
            this.spawnOrRetrieveOwnedVehicle(defId);
            app.hud.toast(`IMPOUND RELEASED · ${def.name}`);
            app.updateHUD();
            app.saveGame();
            this.renderShop(mode);
          }
        });
        actions.appendChild(relBtn);
      } else {
        if (curHealth < maxHealth) {
          const repairCost = app.economy.getRepairCost(defId, curHealth);
          const repBtn = document.createElement('button');
          repBtn.className = 'shop-btn';
          repBtn.textContent = `REPAIR $${repairCost}`;
          repBtn.disabled = cash < repairCost;
          repBtn.addEventListener('click', () => {
            const res = app.economy.repairVehicle(defId, curHealth);
            if (res.success) {
              if (isCurrent && app.vehicle) {
                const paintId = app.economy.getVehiclePaint(defId);
                const paintDef = paintId ? getPaintColor(defId, paintId) : null;
                app.vehicle.repair(paintDef ? paintDef.color : def.color);
              }
              app.hud.toast(`REPAIRED ${def.name} · $${res.cost}`);
              app.updateHUD();
              app.saveGame();
              this.renderShop(mode);
            }
          });
          actions.appendChild(repBtn);
        }

        const stBtn = document.createElement('button');
        stBtn.className = 'shop-btn';
        stBtn.textContent = stored ? 'RETRIEVE' : 'STORE';
        stBtn.addEventListener('click', () => {
          if (stored) {
            const res = app.economy.retrieveVehicle(defId);
            if (res.success) {
              this.spawnOrRetrieveOwnedVehicle(defId);
              app.hud.toast(`RETRIEVED · ${def.name}`);
              app.saveGame();
              this.renderShop(mode);
            }
          } else {
            app.economy.storeVehicle(defId, curHealth);
            if (isCurrent) {
              app.playerState.inVehicle = false;
              app.player.visible = true;
              app.playerCar.visible = false;
              app.cameraController.setInVehicle(false);
            } else {
              const p = app.parkedVehicles.find((v) => v.defId === defId);
              if (p && p.mesh) p.mesh.visible = false;
            }
            app.hud.toast(`STORED · ${def.name}`);
            app.saveGame();
            this.renderShop(mode);
          }
        });
        actions.appendChild(stBtn);
      }

      row.appendChild(actions);
      ui.shopItems.appendChild(row);
    }

    addSection('Vehicle Customization');
    for (const [defId, def] of Object.entries(vehicleCatalog)) {
      if (!app.economy.ownsVehicle(defId)) continue;
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${def.name}</span><span class="shop-item-desc">Current Paint · ${app.economy.getVehiclePaint(defId) || 'Default'}</span></div>`;
      row.appendChild(this.makePaintSwatches(defId, cash));
      row.appendChild(this.makeUpgradeTiers(defId, cash));
      ui.shopItems.appendChild(row);
    }
  }

  startQuarterMileTrial() {
    const { app } = this;
    if (app.mission?.isActive?.()) {
      app.hud?.toast?.('FINISH ACTIVE CONTRACT BEFORE DYNO TRIAL');
      return false;
    }
    const defId = app.playerCar?.userData?.defId || app.economy.getActiveVehicleId() || 'vehicle.coupe';
    if (!app.playerCar) return false;
    if (app.interiorManager?.isInside?.()) {
      app.exitInterior();
    }
    this.closeShop();

    app.playerCar.position.set(DYNO_START_POS.x, 0, DYNO_START_POS.z);
    app.playerCar.rotation.set(0, DYNO_START_POS.yaw, 0);
    app.playerCar.visible = true;
    app.player.position.set(DYNO_START_POS.x, 0, DYNO_START_POS.z);
    app.player.visible = false;
    app.playerState.inVehicle = true;
    app.playerState.inBoat = false;
    app.playerState.inPlane = false;
    app.playerState.yaw = DYNO_START_POS.yaw;
    app.playerCar.userData.playerInCar = true;
    if (app.vehicle) {
      app.vehicle.velVec.set(0, 0, 0);
      app.carState.velocity = 0;
      app.carState.yaw = DYNO_START_POS.yaw;
      app.carState.velocityYaw = DYNO_START_POS.yaw;
      app.vehicle.setEngine(true);
    }
    if (app.cameraController) {
      app.cameraController.setAiming(false);
      app.cameraController.setInVehicle(true);
    }

    if (!this._dynoGateMesh && app.renderer?.scene) {
      const geo = new THREE.TorusGeometry(4.2, 0.25, 10, 24, Math.PI);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00c8ff,
        emissiveIntensity: 2.0,
        roughness: 0.25,
      });
      this._dynoGateMesh = new THREE.Mesh(geo, mat);
      this._dynoGateMesh.position.set(DYNO_TURN_GATE.x, 0.2, DYNO_TURN_GATE.z);
      app.renderer.scene.add(this._dynoGateMesh);
    } else if (this._dynoGateMesh) {
      this._dynoGateMesh.visible = true;
    }

    const best = app.economy.getDynoRecord(defId);
    if (best && Number.isFinite(best.bestQuarterMileSec) && app.renderer?.scene) {
      if (!this._dynoGhostMesh) {
        const ghostGroup = new THREE.Group();
        const ghostMat = new THREE.MeshBasicMaterial({
          color: 0x00f0ff,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        });
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 4.35), ghostMat);
        body.position.set(0, 0.62, 0);
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 2.05), ghostMat);
        cabin.position.set(0, 1.2, -0.18);
        ghostGroup.add(body, cabin);
        ghostGroup.rotation.y = DYNO_START_POS.yaw;
        this._dynoGhostMesh = ghostGroup;
        app.renderer.scene.add(this._dynoGhostMesh);
      }
      this._dynoGhostMesh.position.set(DYNO_START_POS.x + 3.2, 0, DYNO_START_POS.z);
      this._dynoGhostMesh.visible = true;
    } else if (this._dynoGhostMesh) {
      this._dynoGhostMesh.visible = false;
    }

    this.dynoTrial = {
      active: true,
      defId,
      prevX: DYNO_START_POS.x,
      prevZ: DYNO_START_POS.z,
      distanceMeters: 0,
      elapsedSec: 0,
      zeroSixtySec: null,
      bestSec: best ? best.bestQuarterMileSec : null,
      bestZeroSixtySec: best ? best.bestZeroSixtySec : null,
    };
    app.ghostSystem?.startRun?.('dyno-quarter-mile');
    app.hud.updateDynoTrialHud?.(this.dynoTrial);
    app.hud.toast(best ? '1/4-MILE DYNO LIVE · CHASE YOUR CYAN PB GHOST!' : '1/4-MILE DYNO TRIAL LIVE · FLOOR IT NORTH ALONG STRIP!');
    eventBus.emit('vehicle:entered', { vehicleId: defId, mode: 'car' });
    return true;
  }

  updateQuarterMileTrial(dt) {
    if (!this.dynoTrial?.active) return;
    const { app } = this;
    if (!app.running || !app.playerState.inVehicle || !app.playerCar || app.carState.health <= 0) {
      this.abortQuarterMileTrial('EXITED VEHICLE · DYNO RUN CANCELLED');
      return;
    }
    this.dynoTrial.elapsedSec += dt;
    const curX = app.playerCar.position.x;
    const curZ = app.playerCar.position.z;
    const step = computeDynoStep({
      prevX: this.dynoTrial.prevX,
      prevZ: this.dynoTrial.prevZ,
      curX,
      curZ,
      accumulatedMeters: this.dynoTrial.distanceMeters,
      speedMs: app.carState.velocity,
      elapsedSec: this.dynoTrial.elapsedSec,
      zeroSixtySec: this.dynoTrial.zeroSixtySec,
    });
    this.dynoTrial.prevX = curX;
    this.dynoTrial.prevZ = curZ;
    this.dynoTrial.distanceMeters = step.distanceMeters;
    this.dynoTrial.zeroSixtySec = step.zeroSixtySec;

    if (this._dynoGhostMesh && this.dynoTrial.bestSec) {
      const ghost = computeDynoGhostProgress(this.dynoTrial.elapsedSec, this.dynoTrial.bestSec, this.dynoTrial.bestZeroSixtySec);
      if (ghost) {
        this._dynoGhostMesh.position.set(ghost.x + 3.2, 0, ghost.z);
        this._dynoGhostMesh.visible = true;
      }
    }

    const ghostTick = app.ghostSystem?.recordTick?.(dt, { x: curX, z: curZ }, app.carState.yaw || 0, {
      distMeters: step.distanceMeters,
      totalDistMeters: QUARTER_MILE_METERS,
    });
    if (ghostTick?.split && app.updateGhostSplitBadge) {
      app.updateGhostSplitBadge(ghostTick.split);
    }

    app.hud.updateDynoTrialHud?.(this.dynoTrial);

    if (step.finished) {
      const defId = this.dynoTrial.defId;
      const ghostRes = app.ghostSystem?.finishRun?.(step.elapsedSec, {
        displayName: app.careerCloud?.authUser?.displayName || 'MAKO',
        vehicleLabel: app.carState?.defName || defId,
      });
      if (ghostRes && app.hotContracts?.recordEvent) {
        app.hotContracts.recordEvent('ghost', 1);
      }
      app.updateGhostSplitBadge?.(null);
      const res = app.economy.recordDynoRun(defId, step.elapsedSec, step.zeroSixtySec, DYNO_TRIAL_BONUS);
      app.playerState.cash = app.economy.getCash();
      if (app.careerStats) {
        if (app.careerStats.bestDynoSec === null || step.elapsedSec < app.careerStats.bestDynoSec) {
          app.careerStats.bestDynoSec = Number(step.elapsedSec.toFixed(2));
        }
        if (res.bonus > 0) app.careerStats.totalEarnings = (app.careerStats.totalEarnings || 0) + res.bonus;
      }
      if (this._dynoGateMesh) this._dynoGateMesh.visible = false;
      if (this._dynoGhostMesh) this._dynoGhostMesh.visible = false;
      this.dynoTrial = null;
      app.hud.updateDynoTrialHud?.(null);
      const bonusTag = res.bonus > 0 ? ` · +$${res.bonus} BONUS` : '';
      const pbTag = res.isNewRecord ? ' · NEW PB!' : '';
      audio.playBeep(860, 'triangle', 0.16);
      app.hud.toast(`1/4-MILE ${step.elapsedSec.toFixed(2)}S${pbTag}${bonusTag}`);
      eventBus.emit('dyno:completed', {
        vehicleId: defId,
        timeSec: step.elapsedSec,
        zeroSixtySec: step.zeroSixtySec,
        isNewRecord: Boolean(res.isNewRecord),
        bonus: res.bonus || 0,
      });
      app.updateHUD();
      app.saveGame();
    }
  }

  abortQuarterMileTrial(message = null) {
    if (!this.dynoTrial?.active) return;
    this.dynoTrial = null;
    if (this._dynoGateMesh) this._dynoGateMesh.visible = false;
    if (this._dynoGhostMesh) this._dynoGhostMesh.visible = false;
    this.app.hud?.updateDynoTrialHud?.(null);
    if (message) this.app.hud?.toast?.(message);
  }

  spawnOrRetrieveOwnedVehicle(defId) {
    const { app } = this;
    const def = getVehicleDef(defId);
    const spawnPos = app.garagePos ? new THREE.Vector3(app.garagePos.x + 6, 0, app.garagePos.z + 6) : new THREE.Vector3(-39, 0, 8);
    const plate = app.economy.getVehiclePlate(defId);
    if (app.playerCar && app.playerCar.userData.defId === defId) {
      app.playerCar.position.copy(spawnPos);
      app.playerCar.rotation.set(0, 0, 0);
      app.playerCar.visible = true;
      if (app.vehicle) {
        app.vehicle.applyUpgrades(app.economy.getUpgradeBonuses(defId));
        app.vehicle.repair(def.color);
      }
      this.applyPlateVisual(defId, plate);
      this.applyStyleVisual(defId);
      return;
    }
    const existing = app.parkedVehicles.find((p) => p.defId === defId);
    if (existing) {
      existing.position.copy(spawnPos);
      existing.mesh.position.copy(spawnPos);
      existing.mesh.visible = true;
      this.applyPlateVisual(defId, plate);
      this.applyStyleVisual(defId);
      return;
    }
    const mesh = makeVehicleMesh(defId, def.color, false);
    mesh.position.copy(spawnPos);
    mesh.userData.defId = defId;
    applyPlateTextureToVehicle(mesh, plate, this._getMaxAnisotropy());
    applyVehicleStyleToMesh(mesh, app.economy.getVehicleStyle?.(defId));
    app.renderer.scene.add(mesh);
    app.parkedVehicles.push({ mesh, defId, position: spawnPos.clone(), yaw: 0 });
    app._syncCameraVehicleColliders();
  }

  makePaintSwatches(vehicleId, cash) {
    const { app } = this;
    const colors = shopCatalog.paintColors[vehicleId];
    if (!colors || typeof document === 'undefined') return document.createDocumentFragment();
    const wrap = document.createElement('div');
    wrap.className = 'customization-sub';
    const label = document.createElement('div');
    label.className = 'shop-item-desc';
    label.textContent = 'PAINT';
    wrap.appendChild(label);
    for (const c of colors) {
      const owned = app.economy.ownsPaint(vehicleId, c.id);
      const effCost = app.economy.getDiscountedShopPrice ? app.economy.getDiscountedShopPrice(c.cost) : c.cost;
      const btn = document.createElement('button');
      btn.className = 'shop-btn';
      btn.textContent = owned ? c.name : `BUY $${effCost}`;
      btn.disabled = owned || cash < effCost;
      if (!owned && effCost === 0) btn.disabled = false;
      btn.addEventListener('mouseenter', () => {
        app._shopPreviewMode = 'shop';
        this.applyVehiclePaint(vehicleId, c.color);
      });
      btn.addEventListener('mouseleave', () => {
        const curId = app.economy?.getVehiclePaint?.(vehicleId);
        const curDef = curId ? getPaintColor(vehicleId, curId) : null;
        const baseDef = getVehicleDef(vehicleId);
        this.applyVehiclePaint(vehicleId, curDef ? curDef.color : baseDef.color);
      });
      btn.addEventListener('click', () => {
        const res = app.economy.buyPaint(vehicleId, c.id);
        if (res.success) {
          this.applyVehiclePaint(vehicleId, c.color);
          audio.playBeep(740, 'triangle', 0.1);
          app.hud.toast(`PAINT · ${c.name.toUpperCase()}`);
          app.saveGame();
          this.renderShop();
        } else {
          const reasons = { insufficient_funds: 'NOT ENOUGH CASH', already_owned: 'ALREADY OWNED' };
          app.hud.toast(reasons[res.reason] || 'PURCHASE FAILED');
        }
      });
      wrap.appendChild(btn);
    }
    return wrap;
  }

  makeUpgradeTiers(vehicleId, cash) {
    const { app } = this;
    const upgrades = shopCatalog.vehicleUpgrades[vehicleId];
    if (!upgrades || typeof document === 'undefined') return document.createDocumentFragment();
    const wrap = document.createElement('div');
    wrap.className = 'customization-sub';
    const label = document.createElement('div');
    label.className = 'shop-item-desc';
    const discPct = app.economy.getShopDiscountPct ? app.economy.getShopDiscountPct() : 0;
    label.textContent = discPct > 0 ? `UPGRADES · ${discPct}% FACTION DISCOUNT` : 'UPGRADES';
    wrap.appendChild(label);
    const activeVehId = app.playerCar?.userData?.defId || app.economy?.getActiveVehicleId?.() || 'vehicle.coupe';
    for (const [type, tiers] of Object.entries(upgrades)) {
      const current = app.economy.getUpgradeLevel(vehicleId, type);
      for (const tier of tiers) {
        const owned = current >= tier.level;
        const effCost = app.economy.getDiscountedShopPrice ? app.economy.getDiscountedShopPrice(tier.cost) : tier.cost;
        const btn = document.createElement('button');
        btn.className = 'shop-btn';
        btn.textContent = owned ? `${type.toUpperCase()} L${tier.level} · OWNED` : `BUY ${type.toUpperCase()} L${tier.level} · $${effCost}`;
        btn.disabled = owned || cash < effCost;
        if (!owned) {
          btn.addEventListener('mouseenter', () => {
            app._shopPreviewMode = 'shop';
            const baseBonuses = app.economy.getUpgradeBonuses(vehicleId);
            const curTier = current > 0 ? getVehicleUpgrade(vehicleId, type, current) : null;
            const previewBonuses = {
              maxSpeedBonus: baseBonuses.maxSpeedBonus - (curTier?.maxSpeedBonus || 0) + (tier.maxSpeedBonus || 0),
              accelerationBonus: baseBonuses.accelerationBonus - (curTier?.accelerationBonus || 0) + (tier.accelerationBonus || 0),
              brakeForceBonus: baseBonuses.brakeForceBonus - (curTier?.brakeForceBonus || 0) + (tier.brakeForceBonus || 0),
              steerMultBonus: baseBonuses.steerMultBonus - (curTier?.steerMultBonus || 0) + (tier.steerMultBonus || 0),
            };
            this.renderShopDyno(vehicleId, previewBonuses);
          });
          btn.addEventListener('mouseleave', () => {
            this.renderShopDyno(activeVehId);
          });
        }
        btn.addEventListener('click', () => {
          const res = app.economy.buyUpgrade(vehicleId, type, tier.level);
          if (res.success) {
            if (app.vehicle && app.playerCar?.userData?.defId === vehicleId) {
              app.vehicle.applyUpgrades(app.economy.getUpgradeBonuses(vehicleId));
            }
            audio.playBeep(760, 'triangle', 0.1);
            app.hud.toast(`UPGRADE · ${type.toUpperCase()} LEVEL ${tier.level}`);
            app.saveGame();
            this.renderShop();
          } else {
            const reasons = { insufficient_funds: 'NOT ENOUGH CASH', already_owned: 'ALREADY OWNED', missing_prerequisite: 'MISSING PREREQUISITE' };
            app.hud.toast(reasons[res.reason] || 'PURCHASE FAILED');
          }
        });
        wrap.appendChild(btn);
      }
    }
    return wrap;
  }

  applyVehiclePaint(vehicleId, color) {
    const { app } = this;
    const applyTo = (mesh) => {
      if (!mesh || !mesh.userData) return;
      mesh.userData.baseColor = color;
      if (Array.isArray(mesh.userData.paintMeshes)) {
        for (const pm of mesh.userData.paintMeshes) {
          if (pm && pm.material) pm.material.color.setHex(color);
        }
      }
    };
    if (app.playerCar && app.playerCar.userData.defId === vehicleId) {
      applyTo(app.playerCar);
    }
    if (Array.isArray(app.parkedVehicles)) {
      for (const pv of app.parkedVehicles) {
        if (pv && pv.defId === vehicleId) applyTo(pv.mesh);
      }
    }
  }

  buyVehicle(vehicleId) {
    const { app } = this;
    const result = app.economy.buyVehicle(vehicleId);
    if (result.success) {
      app.hud.toast(`VEHICLE PURCHASED · ${getVehicleDef(vehicleId).name}`);
      app.hud.update(app.playerState, app.carState, app.mission, app.districtFor(app.getFocusPosition()));
    } else {
      const reasons = { insufficient_funds: 'NOT ENOUGH CASH', already_owned: 'ALREADY OWNED' };
      app.hud.toast(reasons[result.reason] || 'PURCHASE FAILED');
    }
    return result;
  }

  repairVehicle() {
    const { app } = this;
    if (!app.playerState.inVehicle) { app.hud.toast('GET IN A VEHICLE FIRST'); return; }
    const defId = app.playerCar.userData.defId || 'vehicle.coupe';
    const def = getVehicleDef(defId);
    const maxHealth = def.health || 100;
    if (app.carState.health >= maxHealth) { app.hud.toast('VEHICLE ALREADY IN GOOD ORDER'); return; }
    const cost = app.economy.ownsVehicle(defId)
      ? app.economy.getRepairCost(defId, app.carState.health)
      : Math.max(20, Math.ceil((maxHealth - app.carState.health) * 2));
    if (!app.economy.spendCash(cost)) { app.hud.toast(`NOT ENOUGH CASH · REPAIR COSTS $${cost}`); return; }
    if (app.economy.ownsVehicle(defId)) {
      app.economy.setVehicleHealth(defId, maxHealth);
    }
    const paintId = app.economy.ownsVehicle(defId) ? app.economy.getVehiclePaint(defId) : null;
    const paintDef = paintId ? getPaintColor(defId, paintId) : null;
    app.vehicle.repair(paintDef ? paintDef.color : def.color);
    app.playerState.cash = app.economy.getCash();
    app.hud.toast(`VEHICLE REPAIRED · $${cost}`);
    audio.playModRev?.();
    app.hud.update(app.playerState, app.carState, app.mission, app.districtFor(app.getFocusPosition()));
    app.saveGame();
  }

  findNearbyModBay(pos, radiusScale = 1.0) {
    if (!pos) return null;
    for (const bay of MOD_BAY_SPOTS) {
      const d = Math.hypot((pos.x || 0) - bay.x, (pos.z || 0) - bay.z);
      if (d <= bay.radius * radiusScale) return bay;
    }
    return null;
  }

  openModBay(bay = null) {
    const label = bay?.name || 'Drive-In Mod Bay';
    this.openVehicleShop();
    this.app.hud?.toast?.(`${label.toUpperCase()} · LIVE CUSTOMIZER`);
  }

  dispose() {
    if (this._dynoGateMesh) {
      this.app.renderer?.scene?.remove?.(this._dynoGateMesh);
      disposeObject3DResources(this._dynoGateMesh);
      this._dynoGateMesh = null;
    }
    if (this._dynoGhostMesh) {
      this.app.renderer?.scene?.remove?.(this._dynoGhostMesh);
      disposeObject3DResources(this._dynoGhostMesh);
      this._dynoGhostMesh = null;
    }
    this.dynoTrial = null;
  }
}
