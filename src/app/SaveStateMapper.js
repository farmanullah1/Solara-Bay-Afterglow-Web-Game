import * as THREE from 'three';
import { clamp } from '../engine/Time.js';
import { clampSavePosition } from '../persistence/save-bounds.js';
import { getPaintColor } from '../data/economy/shop-catalog.js';
import { RADIO_STATION_LIST, RADIO_STATION_LABELS } from '../data/audio/audio-catalog.js';
import { sanitizeCharacterStyle, sanitizeBoatStyle } from '../data/economy/customization-catalog.js';
import { sanitizeCareerStats, sanitizeMedals } from '../gameplay/CareerSystem.js';
import { applyCharacterStyle } from '../actors/CharacterModel.js';
import { applyBoatStyle } from '../actors/BoatController.js';
import { sanitizeSafehouseDecor } from '../data/economy/safehouse-decor-catalog.js';

const LEGACY_RADIO_MAP = Object.freeze({
  'radio.solara-fm': 'radio.wave-85',
  'radio.marina-waves': 'radio.mirage-beat',
  'radio.coastal-rock': 'radio.sunset-shred',
});

/**
 * Pure serialization helper mapping GameApp runtime state into a Schema v3 save payload.
 */
export function buildSavePayloadFromApp(app) {
  const p = app.getFocusPosition ? app.getFocusPosition() : { x: 0, z: 0 };
  return {
    cash: app.economy.getCash(),
    health: app.playerState.health,
    armor: app.playerState.armor || 0,
    x: p.x,
    z: p.z,
    yaw: app.playerState.inVehicle ? app.carState.yaw : app.playerState.yaw,
    completed: app.mission.state.completed,
    completedMissions: app._completedMissions,
    difficulty: app.settings?.settings?.difficulty || app.difficulty?.name || 'normal',
    adsMode: app.adsMode || 'hold',
    ...(app.combat ? app.combat.toSaveData() : { ownedWeapons: ['weapon.bare-hands'], equippedWeapon: 'weapon.bare-hands' }),
    playerOutfit: app.playerOutfit || 'outfit.default',
    radioStation: app.radioStation || 'none',
    audioMix: app.audioManager ? app.audioManager.exportMixState() : null,
    ...app.cameraSettings.toSaveData(),
    ...app.collectibles.toSaveData(),
    ...(app.mapSystem?.toSaveData ? app.mapSystem.toSaveData() : {}),
    ...(app.pickupSystem ? app.pickupSystem.toSaveData() : {}),
    ...(app.activitySystem ? app.activitySystem.toSaveData() : {}),
    ...(app.input ? app.input.toSaveData() : {}),
    empireState: app.empireSystem ? app.empireSystem.toSaveData() : null,
    ...(app.turfWarController ? app.turfWarController.toSaveData() : {}),
    ...(app.miniGameSystem ? app.miniGameSystem.toSaveData() : {}),
    stuntJumps: Array.from(app.completedStuntJumps || []),
    bribeCooldownUntil: app.bribeCooldownUntil || 0,
    onboardingSeen: Boolean(app.onboardingSeen),
    gamepadSettings: {
      deadzone: app.focusManager?.gamepadDeadzone ?? 0.16,
      sensitivity: app.focusManager?.gamepadSensitivity ?? 1.0,
    },
    characterStyle: sanitizeCharacterStyle(app.characterStyle),
    boatStyle: sanitizeBoatStyle(app.boatStyle),
    careerStats: sanitizeCareerStats(app.careerStats),
    medals: sanitizeMedals(app.medals),
    safehouseDecor: sanitizeSafehouseDecor(app.safehouseDecor),
    ...app.economy.toSaveData(),
  };
}

/**
 * Applies a validated Schema v3 save object onto GameApp runtime subsystems.
 */
export function applySaveDataToApp(app, data) {
  if (!app || !data) return false;

  if (Number.isFinite(data.cash)) app.playerState.cash = clamp(data.cash, 0, 999999999);
  app.economy.fromSaveData(data);
  app.playerState.cash = app.economy.getCash();
  if (Number.isFinite(data.health)) app.playerState.health = clamp(data.health, 1, 100);
  if (Number.isFinite(data.armor)) app.playerState.armor = clamp(data.armor, 0, 100);
  if (Number.isFinite(data.x) && Number.isFinite(data.z)) {
    const clampedPos = clampSavePosition(data.x, data.z);
    const pos = new THREE.Vector3(clampedPos.x, 0, clampedPos.z);
    if (!app.worldBuilder.collidesWithBuildings(pos, 0.8)) app.player.position.copy(pos);
  }
  if (Number.isFinite(data.yaw)) app.playerState.yaw = data.yaw;
  if (Number.isFinite(data.completed)) app.mission.state.completed = clamp(data.completed, 0, 999);
  app._completedMissions = Array.isArray(data.completedMissions) ? data.completedMissions : [];

  app.combat?.fromSaveData?.(data);
  app.collectibles?.fromSaveData?.(data);
  app.pickupSystem?.fromSaveData?.(data);
  app.activitySystem?.fromSaveData?.(data);
  if (app.empireSystem && data.empireState) {
    app.empireSystem.fromSaveData(data.empireState);
  }
  if (app.turfWarController) {
    app.turfWarController.fromSaveData(data);
  }
  app.miniGameSystem?.fromSaveData?.(data);

  app.completedStuntJumps = new Set(Array.isArray(data.stuntJumps) ? data.stuntJumps : []);
  app.bribeCooldownUntil = Number.isFinite(data.bribeCooldownUntil) ? data.bribeCooldownUntil : 0;
  app.onboardingSeen = Boolean(data.onboardingSeen);
  if (app.onboardingSeen) app.hud?.hideOnboardingHint?.();

  app.mapSystem?.fromSaveData?.(data);
  if (app.input && data.keybindings) {
    app.input.fromSaveData(data);
  }
  if (typeof data.adsMode === 'string') {
    app.setAdsMode?.(data.adsMode);
    if (app.settings?.settings) {
      app.settings.settings.adsMode = app.adsMode;
    }
  }
  if (typeof data.difficulty === 'string') {
    app.applyDifficulty?.(data.difficulty);
    if (app.settings?.settings) {
      app.settings.settings.difficulty = data.difficulty;
      if (app.settings.ui?.selectDifficulty) app.settings.ui.selectDifficulty.value = data.difficulty;
    }
  }
  if (data.gamepadSettings && app.focusManager) {
    app.focusManager.setGamepadConfig(data.gamepadSettings);
  }
  if (app.cameraSettings && data.cameraSensitivity !== undefined) {
    app.cameraSettings.fromSaveData(data);
  }

  const savedOutfit = typeof data.playerOutfit === 'string'
    ? data.playerOutfit
    : (typeof data.outfitId === 'string' ? data.outfitId : app.economy.getActiveOutfit());
  app.playerOutfit = savedOutfit || 'outfit.default';
  app._applyOutfit?.(app.playerOutfit);

  app.characterStyle = sanitizeCharacterStyle(data.characterStyle);
  app.boatStyle = sanitizeBoatStyle(data.boatStyle);
  app.careerStats = sanitizeCareerStats(data.careerStats);
  app.medals = sanitizeMedals(data.medals);
  app.safehouseDecor = sanitizeSafehouseDecor(data.safehouseDecor);
  if (app.player) applyCharacterStyle(app.player, app.characterStyle);
  if (app.boatMesh) applyBoatStyle(app.boatMesh, app.boatStyle);
  app.interiorManager?.applySafehouseDecor?.(app.safehouseDecor, app.medals);

  const activeVehId = app.economy.getActiveVehicleId();
  if (activeVehId && app.playerCar && app.playerCar.userData.defId !== activeVehId) {
    const spot = app.parkedVehicles?.find?.((p) => p.defId === activeVehId);
    if (spot && !app.economy.isVehicleStored(activeVehId)) {
      spot.mesh.visible = false;
    }
  }
  const carDefId = app.playerCar?.userData?.defId || 'vehicle.coupe';
  if (app.vehicle && app.economy.ownsVehicle(carDefId)) {
    app.vehicle.applyUpgrades(app.economy.getUpgradeBonuses(carDefId));
    const savedHealth = app.economy.getVehicleHealth(carDefId);
    const maxH = app.vehicle.def.health || 100;
    app.carState.health = savedHealth;
    app.vehicle.takeDamage(0);
    if (savedHealth < maxH) {
      app.vehicle.takeDamage(0);
    }
    const savedPaintId = app.economy.getVehiclePaint(carDefId);
    const paintDef = savedPaintId ? getPaintColor(carDefId, savedPaintId) : null;
    if (paintDef) app._applyVehiclePaint?.(carDefId, paintDef.color);
  }
  if (app.playerCar?.userData?.defId) {
    const id = app.playerCar.userData.defId;
    app.shopController?.applyPlateVisual?.(id, app.economy.getVehiclePlate(id));
    app.shopController?.applyStyleVisual?.(id, app.economy.getVehicleStyle(id));
  }
  if (Array.isArray(app.parkedVehicles)) {
    for (const pv of app.parkedVehicles) {
      if (pv?.defId) {
        app.shopController?.applyPlateVisual?.(pv.defId, app.economy.getVehiclePlate(pv.defId));
        app.shopController?.applyStyleVisual?.(pv.defId, app.economy.getVehicleStyle(pv.defId));
      }
    }
  }

  if (typeof data.radioStation === 'string') {
    app.radioStation = LEGACY_RADIO_MAP[data.radioStation] || data.radioStation;
    if (!RADIO_STATION_LIST.includes(app.radioStation)) app.radioStation = 'none';
    if (app.ui?.selectRadioStation) app.ui.selectRadioStation.value = app.radioStation;
    app.hud?.setRadioStation?.(RADIO_STATION_LABELS[app.radioStation] || 'OFF', app.radioStation !== 'none');
  }
  if (data.audioMix && app.audioManager) {
    app.audioManager.applySavedMixState(data.audioMix);
  }
  app.safehouseSystem?.updateMarkers?.();
  app.settings?._syncUI?.();
  app.updateHUD?.();
  return true;
}
