import { setManagedTextureAnisotropy } from '../../engine/ProceduralTextures.js';
import { VISUAL_MOOD_IDS, VISUAL_MOODS } from '../../engine/DayNightSystem.js';
import { REBINDABLE_ACTIONS, formatKeyCode } from '../../app/InputManager.js';
import { readClientPref, removeClientPref, readJsonPref, writeJsonPref } from '../../persistence/SaveManager.ts';
import { BRAND } from '../../data/brand.js';

export const SETTINGS_STORAGE_KEY = 'solara-bay-settings-v2';
export const SAFE_MODE_STORAGE_KEY = 'solara-bay-safe-mode-v1';

export const WORLD_REALISM_TOGGLE_KEYS = Object.freeze([
  'fuelEnabled',
  'smokeDamageEnabled',
  'autoPromptsEnabled',
  'trafficSignalsEnabled',
  'stormPowerFlickerEnabled',
  'windSwayEnabled',
  'storefrontPropsEnabled',
  'safehousePhotoWallEnabled',
  'hydroplaningEnabled',
  'headlightsAutoEnabled',
  'coastalLifeEnabled',
  'jukeboxAutoPlayEnabled',
  'pinkSlipHardMode',
  'dinerBuffsEnabled',
]);

export const REALISM_PRESETS = Object.freeze({
  arcade: Object.freeze({
    fuelEnabled: false,
    smokeDamageEnabled: false,
    autoPromptsEnabled: true,
    trafficSignalsEnabled: true,
    stormPowerFlickerEnabled: true,
    windSwayEnabled: true,
    storefrontPropsEnabled: true,
    safehousePhotoWallEnabled: true,
    hydroplaningEnabled: false,
    headlightsAutoEnabled: true,
    coastalLifeEnabled: true,
    jukeboxAutoPlayEnabled: false,
    pinkSlipHardMode: false,
    dinerBuffsEnabled: true,
  }),
  balanced: Object.freeze({
    fuelEnabled: true,
    smokeDamageEnabled: true,
    autoPromptsEnabled: true,
    trafficSignalsEnabled: true,
    stormPowerFlickerEnabled: true,
    windSwayEnabled: true,
    storefrontPropsEnabled: true,
    safehousePhotoWallEnabled: true,
    hydroplaningEnabled: true,
    headlightsAutoEnabled: true,
    coastalLifeEnabled: true,
    jukeboxAutoPlayEnabled: false,
    pinkSlipHardMode: false,
    dinerBuffsEnabled: true,
  }),
  sim: Object.freeze({
    fuelEnabled: true,
    smokeDamageEnabled: true,
    autoPromptsEnabled: false,
    trafficSignalsEnabled: true,
    stormPowerFlickerEnabled: true,
    windSwayEnabled: true,
    storefrontPropsEnabled: true,
    safehousePhotoWallEnabled: true,
    hydroplaningEnabled: true,
    headlightsAutoEnabled: false,
    coastalLifeEnabled: true,
    jukeboxAutoPlayEnabled: true,
    pinkSlipHardMode: true,
    dinerBuffsEnabled: true,
  }),
});

export const CONTROLS_CARD_DEFS = Object.freeze([
  { action: 'move_forward', label: 'Move', keyFallback: 'W/A/S/D', gamepad: 'L-Stick' },
  { action: 'interact', label: 'Interact', keyFallback: 'E', gamepad: 'X / Square' },
  { action: 'vehicle', label: 'Vehicle', keyFallback: 'F', gamepad: 'Y / Triangle' },
  { action: 'weapon_swap', label: 'Weapon Wheel', keyFallback: 'Hold Q / [ ]', gamepad: 'LB / L1' },
  { action: 'phone', label: 'Phone', keyFallback: 'N', gamepad: 'D-Up' },
  { action: 'radio', label: 'Radio', keyFallback: 'B', gamepad: 'D-Right' },
  { action: 'cover', label: 'Cover', keyFallback: 'G', gamepad: 'RB / R1' },
  { action: 'map', label: 'Map', keyFallback: 'M', gamepad: 'View' },
  { action: 'dodge', label: 'Dodge', keyFallback: 'L-Ctrl', gamepad: 'B / Circle' },
  { action: 'reload', label: 'Reload', keyFallback: 'R', gamepad: 'A / Cross' },
]);

export const CONTROLS_CARD_GROUPS = Object.freeze([
  {
    id: 'onFoot',
    title: 'On Foot',
    items: [
      { action: 'move_forward', label: 'Move (Arrows mirror)', keyFallback: 'W/A/S/D', gamepad: 'L-Stick' },
      { action: 'walk_toggle', label: 'Walk Pace Toggle', keyFallback: 'X', gamepad: 'L-Stick (Half)' },
      { action: 'sprint', label: 'Sprint', keyFallback: 'L-SHIFT', gamepad: 'L3 / A' },
      { action: 'jump_brake', label: 'Jump / Vault / Swim Up', keyFallback: 'SPACE', gamepad: 'A / Cross' },
      { action: 'crouch', label: 'Crouch', keyFallback: 'C', gamepad: 'B / Circle' },
      { action: 'prone', label: 'Prone / Dive', keyFallback: 'Z', gamepad: 'Hold B' },
      { action: 'interact', label: 'Interact / Climb Dock', keyFallback: 'E', gamepad: 'X / Square' },
      { action: 'shoulder_swap', label: 'Shoulder Swap', keyFallback: 'V', gamepad: 'R3' },
      { action: 'camera_look_left', label: 'Look Left / Right', keyFallback: ', / .', gamepad: 'R-Stick' },
    ],
  },
  {
    id: 'combat',
    title: 'Combat (Mouse + Laptop)',
    items: [
      { action: null, label: 'Fire / Melee', keyFallback: 'LMB', gamepad: 'RT / R2' },
      { action: 'aim_guard', label: 'Aim / Guard / Peek', keyFallback: 'RMB / I', gamepad: 'LT / L2' },
      { action: 'reload', label: 'Reload', keyFallback: 'R', gamepad: 'A / Cross' },
      { action: 'cover', label: 'Take / Exit Cover', keyFallback: 'G', gamepad: 'RB / R1' },
      { action: 'dodge', label: 'Dodge Roll', keyFallback: 'L-CTRL', gamepad: 'B / Circle' },
      { action: 'weapon_swap', label: 'Swap / Hold Wheel', keyFallback: 'Q', gamepad: 'LB / L1' },
      { action: 'weapon_prev', label: 'Cycle Weapons (No Wheel)', keyFallback: '[ / ]', gamepad: 'D-Left/Right' },
      { action: null, label: 'Quick Select Slot', keyFallback: '1 - 9', gamepad: 'Wheel' },
    ],
  },
  {
    id: 'landVehicle',
    title: 'Land Vehicle',
    items: [
      { action: 'move_forward', label: 'Throttle / Reverse / Steer', keyFallback: 'W/A/S/D', gamepad: 'RT/LT + L-Stick' },
      { action: 'sprint', label: 'Turbo Boost', keyFallback: 'L-SHIFT', gamepad: 'L3' },
      { action: 'jump_brake', label: 'Handbrake / Drift', keyFallback: 'SPACE', gamepad: 'A / Cross' },
      { action: 'vehicle', label: 'Enter / Hijack / Bail', keyFallback: 'F', gamepad: 'Y / Triangle' },
      { action: 'vehicle_camera_cycle', label: 'Drive Camera Cycle', keyFallback: 'C / V', gamepad: 'View' },
      { action: 'headlights', label: 'Headlights / Roof', keyFallback: 'L', gamepad: 'Hold RB' },
      { action: 'horn', label: 'Horn', keyFallback: 'H', gamepad: 'RB / R1' },
      { action: 'radio', label: 'FM Radio Station', keyFallback: 'B', gamepad: 'D-Right' },
    ],
  },
  {
    id: 'boat',
    title: 'Boat',
    items: [
      { action: 'move_forward', label: 'Throttle / Reverse / Steer', keyFallback: 'W/A/S/D', gamepad: 'RT/LT + L-Stick' },
      { action: 'sprint', label: 'Turbo Trim', keyFallback: 'L-SHIFT', gamepad: 'L3' },
      { action: 'jump_brake', label: 'Brake / Drift Stop', keyFallback: 'SPACE', gamepad: 'A / Cross' },
      { action: 'vehicle', label: 'Board / Disembark', keyFallback: 'F', gamepad: 'Y / Triangle' },
      { action: 'radio', label: 'FM Radio Station', keyFallback: 'B', gamepad: 'D-Right' },
    ],
  },
  {
    id: 'seaplane',
    title: 'Sunbird Seaplane',
    items: [
      { action: 'aircraft_throttle_up', label: 'Throttle Up / Down', keyFallback: 'L-SHIFT / L-CTRL', gamepad: 'RT / LT' },
      { action: 'aircraft_pitch_up', label: 'Pitch Up / Down', keyFallback: 'UP / DOWN', gamepad: 'L-Stick Y' },
      { action: 'aircraft_bank_left', label: 'Bank / Roll Left / Right', keyFallback: 'A / D', gamepad: 'L-Stick X' },
      { action: 'aircraft_yaw_left', label: 'Rudder Yaw (In Flight)', keyFallback: 'Q / E', gamepad: 'LB / RB' },
      { action: 'jump_brake', label: 'Auto-Level / Airbrake', keyFallback: 'SPACE', gamepad: 'A / Cross' },
      { action: 'headlights', label: 'Nav / Landing Lights', keyFallback: 'L', gamepad: 'Hold RB' },
      { action: 'vehicle', label: 'Board / Bail Out', keyFallback: 'F', gamepad: 'Y / Triangle' },
    ],
  },
  {
    id: 'system',
    title: 'Phone / Map / System',
    items: [
      { action: 'phone', label: 'Dynatel 8500X Phone', keyFallback: 'N', gamepad: 'D-Up' },
      { action: 'map', label: 'City Map (J = Journal)', keyFallback: 'M', gamepad: 'View' },
      { action: 'radio', label: 'FM Radio Cycle', keyFallback: 'B', gamepad: 'D-Right' },
      { action: 'weather', label: 'Cycle Weather', keyFallback: 'T', gamepad: '-' },
      { action: null, label: 'Photo Mode', keyFallback: 'P', gamepad: '-' },
      { action: null, label: 'Career & Badges', keyFallback: 'F2', gamepad: '-' },
      { action: 'quick_save', label: 'Quick Save', keyFallback: 'F9', gamepad: '-' },
      { action: 'settings', label: 'Settings', keyFallback: '/', gamepad: 'Start' },
      { action: 'controls_card', label: 'Controls Reference', keyFallback: 'F1', gamepad: '-' },
      { action: null, label: 'Telemetry / Pause', keyFallback: 'F3 / ESC', gamepad: 'Start' },
    ],
  },
]);

function _formatCardKey(item, input) {
  if (!item.action || !input || typeof input.getBinding !== 'function') {
    return item.keyFallback;
  }
  const bound = input.getBinding(item.action);
  if (!bound) return item.keyFallback;
  const fmt = (a, fb) => formatKeyCode(input.getBinding(a) || fb);
  if (item.action === 'move_forward') {
    return `${formatKeyCode(bound)}/${fmt('move_left', 'KeyA')}/${fmt('move_backward', 'KeyS')}/${fmt('move_right', 'KeyD')}`;
  }
  if (item.action === 'camera_look_left') {
    return `${formatKeyCode(bound)} / ${fmt('camera_look_right', 'Period')}`;
  }
  if (item.action === 'weapon_prev') {
    return `${formatKeyCode(bound)} / ${fmt('weapon_next', 'BracketRight')}`;
  }
  if (item.action === 'aircraft_throttle_up') {
    return `${formatKeyCode(bound)} / ${fmt('aircraft_throttle_down', 'ControlLeft')}`;
  }
  if (item.action === 'aircraft_pitch_up') {
    return `${formatKeyCode(bound)} / ${fmt('aircraft_pitch_down', 'ArrowDown')}`;
  }
  if (item.action === 'aircraft_bank_left') {
    return `${formatKeyCode(bound)} / ${fmt('aircraft_bank_right', 'KeyD')}`;
  }
  if (item.action === 'aircraft_yaw_left') {
    return `${formatKeyCode(bound)} / ${fmt('aircraft_yaw_right', 'KeyE')}`;
  }
  if (item.action === 'aim_guard') {
    return `RMB / ${formatKeyCode(bound)}`;
  }
  return formatKeyCode(bound);
}

export function buildControlsCardRows(input = null) {
  return CONTROLS_CARD_DEFS.map((def) => ({
    label: def.label,
    key: _formatCardKey(def, input),
    gamepad: def.gamepad,
  }));
}

export function buildControlsCardGroups(input = null) {
  return CONTROLS_CARD_GROUPS.map((group) => ({
    id: group.id,
    title: group.title,
    rows: group.items.map((item) => ({
      label: item.label,
      key: _formatCardKey(item, input),
      gamepad: item.gamepad,
    })),
  }));
}

export const QUALITY_PRESETS = {
  low: {
    pixelRatio: 80,
    shadows: false,
    shadowResolution: 512,
    shadowDistance: 95,
    aoQuality: 'baked',
    reflectionQuality: 'pmrem',
    aaMode: 'off',
    textureQuality: 'low',
    lodDistance: 95,
    entityDensity: 60,
    particleBudget: 50,
    waterQuality: 'low',
    ssaoEnabled: false,
    ssrEnabled: false,
    bloomEnabled: false,
    filmGrainEnabled: false,
    chromaticAberrationEnabled: false,
    motionBlurEnabled: false,
    dofEnabled: false,
  },
  medium: {
    pixelRatio: 100,
    shadows: true,
    shadowResolution: 1024,
    shadowDistance: 150,
    aoQuality: 'near',
    reflectionQuality: 'planar',
    aaMode: 'fxaa',
    textureQuality: 'medium',
    lodDistance: 125,
    entityDensity: 90,
    particleBudget: 75,
    waterQuality: 'medium',
    ssaoEnabled: true,
    ssrEnabled: false,
    bloomEnabled: true,
    filmGrainEnabled: true,
    chromaticAberrationEnabled: false,
    motionBlurEnabled: false,
    dofEnabled: false,
  },
  high: {
    pixelRatio: 100,
    shadows: true,
    shadowResolution: 2048,
    shadowDistance: 195,
    aoQuality: 'full',
    reflectionQuality: 'ssr',
    aaMode: 'smaa',
    textureQuality: 'high',
    lodDistance: 165,
    entityDensity: 100,
    particleBudget: 100,
    waterQuality: 'medium',
    ssaoEnabled: true,
    ssrEnabled: true,
    bloomEnabled: true,
    filmGrainEnabled: true,
    chromaticAberrationEnabled: true,
    motionBlurEnabled: false,
    dofEnabled: false,
  },
  ultra: {
    pixelRatio: 100,
    shadows: true,
    shadowResolution: 2048,
    shadowDistance: 220,
    aoQuality: 'full',
    reflectionQuality: 'ssr',
    aaMode: 'smaa',
    textureQuality: 'high',
    lodDistance: 190,
    entityDensity: 100,
    particleBudget: 100,
    waterQuality: 'medium',
    ssaoEnabled: true,
    ssrEnabled: true,
    bloomEnabled: true,
    filmGrainEnabled: true,
    chromaticAberrationEnabled: true,
    motionBlurEnabled: false,
    dofEnabled: false,
  },
};

export class SettingsSystem {
  constructor(ui, audio, renderer, gameApp) {
    this.ui = ui;
    this.audio = audio;
    this.renderer = renderer;
    this.app = gameApp;
    this.panel = ui.settingsScreen;
    this.closeBtn = ui.settingsCloseButton;

    this.settings = {
      qualityPreset: 'auto',
      ...QUALITY_PRESETS.medium,
      telemetryHud: false,
      volumeMaster: 100,
      volumeMusic: 100,
      volumeRadio: 75,
      volumeAmbience: 100,
      volumeSfx: 100,
      volumeVehicle: 100,
      muteVehicle: false,
      volumeVoice: 100,
      volumeUi: 100,
      subtitles: true,
      subtitleSpeakers: true,
      subtitleSize: 'medium',
      subtitleBgOpacity: 72,
      highContrast: false,
      reducedMotion: false,
      uiScale: 100,
      touchControlsMode: 'auto',
      leftHandedFlip: false,
      touchOpacity: 100,
      touchScale: 100,
      touchLookSensitivity: 100,
      touchSteerMode: 'joystick',
      touchHaptics: true,
      autoSprintLock: false,
      autoAccelerate: false,
      deviceOrientationSteer: false,
      difficulty: 'normal',
      neonIntensity: 100,
      cameraSensitivity: 100,
      aimSensitivity: 75,
      cameraInvertY: false,
      invertFlightPitch: false,
      cameraShake: 100,
      cameraVehicleDistance: 100,
      gamepadDeadzone: 16,
      gamepadSensitivity: 100,
      adsMode: 'hold',
      keybindings: null,
      visualIntensity: 100,
      retroFilter: 'full',
      visualMood: 'postcard',
      adaptiveScaling: true,
      hudTheme: 'sunset',
      crosshairStyle: 'cross',
      speedUnit: 'kmh',
      waypoints3dEnabled: true,
      realismPreset: 'balanced',
      hydroplaningStrength: 55,
      ...REALISM_PRESETS.balanced,
    };
    this._listeningAction = null;
    this.activeTab = 'graphics';

    this._bindUI();
    this._load();
    this._applySafeModeIfRequested();
    this._syncUI();
    this._apply();
  }

  _applySafeModeIfRequested() {
    let safeRequested = false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('safeMode') === '1' || readClientPref(SAFE_MODE_STORAGE_KEY) === '1') {
        safeRequested = true;
        removeClientPref(SAFE_MODE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage/URL access errors
    }

    if (safeRequested || (this.renderer && this.renderer.isSoftwareGl)) {
      this.settings.qualityPreset = safeRequested ? 'low' : this.settings.qualityPreset;
      Object.assign(this.settings, QUALITY_PRESETS.low);
      if (safeRequested) {
        this.settings.qualityPreset = 'low';
      }
    } else if (this.settings.qualityPreset === 'auto') {
      Object.assign(this.settings, QUALITY_PRESETS.medium);
    }
  }

  _markCustom() {
    if (this.settings.qualityPreset !== 'custom') {
      this.settings.qualityPreset = 'custom';
      if (this.ui.selectQualityPreset) {
        this.ui.selectQualityPreset.value = 'custom';
      }
    }
  }

  applyPreset(preset, { persist = true } = {}) {
    this.settings.qualityPreset = preset;
    if (preset === 'auto') {
      const profile = this.renderer && this.renderer.isSoftwareGl ? QUALITY_PRESETS.low : QUALITY_PRESETS.medium;
      Object.assign(this.settings, profile);
    } else if (QUALITY_PRESETS[preset]) {
      Object.assign(this.settings, QUALITY_PRESETS[preset]);
    }
    this._syncUI();
    this._applyGraphics();
    if (persist) this.save();
  }

  setActiveTab(tabId = 'graphics') {
    const valid = tabId === 'audio' || tabId === 'controls' || tabId === 'realism' || tabId === 'save' ? tabId : 'graphics';
    this.activeTab = valid;
    const panel = this.panel || (typeof document !== 'undefined' ? document.getElementById('settings-screen') : null);
    if (!panel || typeof panel.querySelectorAll !== 'function') return valid;
    for (const btn of panel.querySelectorAll('[data-settings-tab-btn]')) {
      const active = btn.dataset.settingsTabBtn === valid;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    for (const grp of panel.querySelectorAll('[data-settings-tab]')) {
      grp.classList.toggle('hidden', grp.dataset.settingsTab !== valid);
    }
    return valid;
  }

  applyRealismPreset(presetId, { persist = true } = {}) {
    const key = Object.prototype.hasOwnProperty.call(REALISM_PRESETS, presetId) ? presetId : 'balanced';
    this.settings.realismPreset = key;
    Object.assign(this.settings, REALISM_PRESETS[key]);
    this._syncRealismUI();
    this._applyRealism();
    if (persist) this.save();
    return key;
  }

  _syncRealismUI() {
    const panel = this.panel || (typeof document !== 'undefined' ? document.getElementById('settings-screen') : null);
    if (!panel || typeof panel.querySelectorAll !== 'function') return;
    for (const btn of panel.querySelectorAll('[data-realism-preset]')) {
      const active = btn.dataset.realismPreset === (this.settings.realismPreset || 'balanced');
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const input of panel.querySelectorAll('[data-realism-toggle]')) {
      const key = input.dataset.realismToggle;
      if (key && WORLD_REALISM_TOGGLE_KEYS.includes(key)) {
        input.checked = Boolean(this.settings[key]);
      }
    }
    const hydroSlider = panel.querySelector('#slider-hydroplaning-strength');
    if (hydroSlider) hydroSlider.value = String(this.settings.hydroplaningStrength ?? 55);
    const hydroVal = panel.querySelector('#setting-hydroplaning-strength');
    if (hydroVal) hydroVal.textContent = `${this.settings.hydroplaningStrength ?? 55}%`;
  }

  _applyRealism() {
    this.app?.applyRealismSettings?.(this.settings);
    this.app?.worldBuilder?.getLivingCityDetails?.()?.setSettings?.(this.settings);
    this.app?.worldBuilder?.getCoastalBoardwalkLife?.()?.setSettings?.(this.settings);
    this.app?.fuelSystem?.setEnabled?.(Boolean(this.settings.fuelEnabled), Boolean(this.settings.smokeDamageEnabled));
  }

  _panelEl(sel) {
    const p = this.panel;
    if (p && typeof p.querySelector === 'function') return p.querySelector(sel);
    if (typeof document !== 'undefined' && document.getElementById) return document.getElementById(sel);
    return null;
  }

  _bindUI() {
    const on = (el, evt, handler) => {
      if (el) el.addEventListener(evt, handler);
    };

    if (this.panel && typeof this.panel.querySelectorAll === 'function') {
      for (const tabBtn of this.panel.querySelectorAll('[data-settings-tab-btn]')) {
        on(tabBtn, 'click', () => this.setActiveTab(tabBtn.dataset.settingsTabBtn));
      }
      for (const presetBtn of this.panel.querySelectorAll('[data-realism-preset]')) {
        on(presetBtn, 'click', () => this.applyRealismPreset(presetBtn.dataset.realismPreset, { persist: true }));
      }
      for (const toggleEl of this.panel.querySelectorAll('[data-realism-toggle]')) {
        on(toggleEl, 'change', (e) => {
          const key = toggleEl.dataset.realismToggle;
          if (!key || !WORLD_REALISM_TOGGLE_KEYS.includes(key)) return;
          this.settings[key] = Boolean(e.target.checked);
          this.settings.realismPreset = 'custom';
          this._syncRealismUI();
          this._applyRealism();
          this.save();
        });
      }
      const hydroSlider = this.panel.querySelector('#slider-hydroplaning-strength');
      on(hydroSlider, 'input', (e) => {
        this.settings.hydroplaningStrength = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
        this._syncRealismUI();
        this._applyRealism();
        this.save();
      });
      this.setActiveTab(this.activeTab);
    }

    on(this.ui.selectQualityPreset, 'change', (e) => {
      this.applyPreset(e.target.value, { persist: true });
    });

    on(this.ui.sliderPixelRatio, 'input', (e) => {
      this._markCustom();
      this.settings.pixelRatio = parseInt(e.target.value, 10);
      if (this.ui.settingPixelRatio) this.ui.settingPixelRatio.textContent = `${this.settings.pixelRatio}%`;
      this._applyPixelRatio();
      this.save();
    });

    on(this.ui.toggleShadows, 'change', (e) => {
      this._markCustom();
      this.settings.shadows = e.target.checked;
      this._applyShadows();
      this.save();
    });

    on(this.ui.selectShadowResolution, 'change', (e) => {
      this._markCustom();
      this.settings.shadowResolution = parseInt(e.target.value, 10);
      this._applyShadows();
      this.save();
    });

    on(this.ui.sliderShadowDistance, 'input', (e) => {
      this._markCustom();
      this.settings.shadowDistance = parseInt(e.target.value, 10);
      if (this.ui.settingShadowDistance) this.ui.settingShadowDistance.textContent = `${this.settings.shadowDistance}m`;
      this._applyShadows();
      this.save();
    });

    on(this.ui.selectAoQuality, 'change', (e) => {
      this._markCustom();
      this.settings.aoQuality = e.target.value;
      this.settings.ssaoEnabled = e.target.value === 'near' || e.target.value === 'full';
      if (this.ui.toggleSsao) this.ui.toggleSsao.checked = this.settings.ssaoEnabled;
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.selectReflectionQuality, 'change', (e) => {
      this._markCustom();
      this.settings.reflectionQuality = e.target.value;
      this.settings.ssrEnabled = e.target.value === 'ssr';
      if (this.ui.toggleSsr) this.ui.toggleSsr.checked = this.settings.ssrEnabled;
      this._applyReflections();
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.selectAaMode, 'change', (e) => {
      this._markCustom();
      this.settings.aaMode = e.target.value;
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.selectTextureQuality, 'change', (e) => {
      this._markCustom();
      this.settings.textureQuality = e.target.value;
      this._applyTextureQuality();
      this.save();
    });

    on(this.ui.sliderLodDistance, 'input', (e) => {
      this._markCustom();
      this.settings.lodDistance = parseInt(e.target.value, 10);
      if (this.ui.settingLodDistance) this.ui.settingLodDistance.textContent = `${this.settings.lodDistance}m`;
      this._applyLodDistance();
      this.save();
    });

    on(this.ui.sliderEntityDensity, 'input', (e) => {
      this._markCustom();
      this.settings.entityDensity = parseInt(e.target.value, 10);
      if (this.ui.settingEntityDensity) this.ui.settingEntityDensity.textContent = `${this.settings.entityDensity}%`;
      this._applyEntityDensity();
      this.save();
    });

    on(this.ui.sliderParticleBudget, 'input', (e) => {
      this._markCustom();
      this.settings.particleBudget = parseInt(e.target.value, 10);
      if (this.ui.settingParticleBudget) this.ui.settingParticleBudget.textContent = `${this.settings.particleBudget}%`;
      this._applyParticleBudget();
      this.save();
    });

    on(this.ui.selectWaterQuality, 'change', (e) => {
      this._markCustom();
      this.settings.waterQuality = e.target.value;
      this._applyWaterQuality();
      this.save();
    });

    on(this.ui.toggleSsao, 'change', (e) => {
      this._markCustom();
      this.settings.ssaoEnabled = e.target.checked;
      if (!e.target.checked && (this.settings.aoQuality === 'near' || this.settings.aoQuality === 'full')) {
        this.settings.aoQuality = 'baked';
        if (this.ui.selectAoQuality) this.ui.selectAoQuality.value = 'baked';
      } else if (e.target.checked && (this.settings.aoQuality === 'off' || this.settings.aoQuality === 'baked')) {
        this.settings.aoQuality = 'near';
        if (this.ui.selectAoQuality) this.ui.selectAoQuality.value = 'near';
      }
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.toggleSsr, 'change', (e) => {
      this._markCustom();
      this.settings.ssrEnabled = e.target.checked;
      this.settings.reflectionQuality = e.target.checked ? 'ssr' : 'planar';
      if (this.ui.selectReflectionQuality) this.ui.selectReflectionQuality.value = this.settings.reflectionQuality;
      this._applyReflections();
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.toggleBloom, 'change', (e) => {
      this._markCustom();
      this.settings.bloomEnabled = e.target.checked;
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.sliderNeonIntensity, 'input', (e) => {
      this._markCustom();
      this.settings.neonIntensity = parseInt(e.target.value, 10);
      if (this.ui.settingNeonIntensity) {
        this.ui.settingNeonIntensity.textContent = `${this.settings.neonIntensity}%`;
      }
      this._applyNeonIntensity();
      this.save();
    });

    on(this.ui.toggleFilmGrain, 'change', (e) => {
      this._markCustom();
      this.settings.filmGrainEnabled = e.target.checked;
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.toggleChromaticAberration, 'change', (e) => {
      this._markCustom();
      this.settings.chromaticAberrationEnabled = e.target.checked;
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.toggleMotionBlur, 'change', (e) => {
      this._markCustom();
      this.settings.motionBlurEnabled = e.target.checked;
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.toggleDof, 'change', (e) => {
      this._markCustom();
      this.settings.dofEnabled = e.target.checked;
      this._applyPostProcessing();
      this.save();
    });

    on(this.ui.toggleTelemetryHud, 'change', (e) => {
      this.settings.telemetryHud = e.target.checked;
      this._applyTelemetryHud();
      this.save();
    });

    on(this.ui.selectRetroFilter, 'change', (e) => {
      this.settings.retroFilter = ['full', 'subtle', 'off'].includes(e.target.value) ? e.target.value : 'full';
      this._applyRetroFilter();
      this.save();
    });

    on(this.ui.selectVisualMood, 'change', (e) => {
      this.settings.visualMood = VISUAL_MOOD_IDS.includes(e.target.value) ? e.target.value : 'postcard';
      this._applyVisualMood();
      this.save();
    });

    on(this.ui.toggleAdaptiveScaling, 'change', (e) => {
      this.settings.adaptiveScaling = e.target.checked;
      this._applyAdaptiveScaling();
      this.save();
    });

    on(this.ui.selectHudTheme, 'change', (e) => {
      this.settings.hudTheme = e.target.value || 'sunset';
      this._applyHudCustomization();
      this.save();
    });

    on(this.ui.selectCrosshairStyle, 'change', (e) => {
      this.settings.crosshairStyle = e.target.value || 'cross';
      this._applyHudCustomization();
      this.save();
    });

    on(this.ui.selectSpeedUnit, 'change', (e) => {
      this.settings.speedUnit = e.target.value === 'mph' ? 'mph' : 'kmh';
      this._applyHudCustomization();
      this.save();
    });

    on(this.ui.toggleWaypoints3d, 'change', (e) => {
      this.settings.waypoints3dEnabled = e.target.checked;
      this._applyHudCustomization();
      this.save();
    });

    // Audio (8 independent buses)
    const bindBusSlider = (slider, label, prop) => {
      on(slider, 'input', (e) => {
        this.settings[prop] = parseInt(e.target.value, 10);
        if (label) label.textContent = `${this.settings[prop]}%`;
        this._applyAudio();
        this.save();
      });
    };
    bindBusSlider(this.ui.sliderVolumeMaster, this.ui.settingVolumeMaster, 'volumeMaster');
    bindBusSlider(this.ui.sliderVolumeMusic, this.ui.settingVolumeMusic, 'volumeMusic');
    bindBusSlider(this.ui.sliderVolumeRadio, this.ui.settingVolumeRadio, 'volumeRadio');
    bindBusSlider(this.ui.sliderVolumeAmbience, this.ui.settingVolumeAmbience, 'volumeAmbience');
    bindBusSlider(this.ui.sliderVolumeSfx, this.ui.settingVolumeSfx, 'volumeSfx');
    bindBusSlider(this.ui.sliderVolumeVehicle, this.ui.settingVolumeVehicle, 'volumeVehicle');
    bindBusSlider(this.ui.sliderVolumeVoice, this.ui.settingVolumeVoice, 'volumeVoice');
    bindBusSlider(this.ui.sliderVolumeUi, this.ui.settingVolumeUi, 'volumeUi');
    on(this.ui.toggleMuteVehicle, 'change', (e) => {
      this.settings.muteVehicle = e.target.checked;
      this._applyAudio();
      this.save();
    });

    // Accessibility & Subtitles
    on(this.ui.toggleSubtitles, 'change', (e) => {
      this.settings.subtitles = e.target.checked;
      this._applyAccessibility();
      this.save();
    });
    on(this.ui.toggleSubtitleSpeakers, 'change', (e) => {
      this.settings.subtitleSpeakers = e.target.checked;
      this._applyAccessibility();
      this.save();
    });
    on(this.ui.selectSubtitleSize, 'change', (e) => {
      this.settings.subtitleSize = e.target.value;
      this._applyAccessibility();
      this.save();
    });
    on(this.ui.sliderSubtitleOpacity, 'input', (e) => {
      this.settings.subtitleBgOpacity = parseInt(e.target.value, 10);
      if (this.ui.settingSubtitleOpacity) this.ui.settingSubtitleOpacity.textContent = `${this.settings.subtitleBgOpacity}%`;
      this._applyAccessibility();
      this.save();
    });
    on(this.ui.toggleHighContrast, 'change', (e) => {
      this.settings.highContrast = e.target.checked;
      this._applyAccessibility();
      this.save();
    });
    on(this.ui.toggleReducedMotion, 'change', (e) => {
      this.settings.reducedMotion = e.target.checked;
      this._applyAccessibility();
      this._applyPostProcessing();
      this.save();
    });
    on(this.ui.sliderUiScale, 'input', (e) => {
      this.settings.uiScale = parseInt(e.target.value, 10);
      if (this.ui.settingUiScale) this.ui.settingUiScale.textContent = `${this.settings.uiScale}%`;
      this._applyUiScale();
      this.save();
    });
    on(this.ui.selectTouchControls, 'change', (e) => {
      this.settings.touchControlsMode = e.target.value;
      if (this.app && this.app.touchControls) {
        this.app.touchControls.setDisplayMode(e.target.value);
        this.app.touchControls.applySettings(this.settings);
      }
      this.save();
    });

    // Mobile touch customization
    const touchToggle = (id, key) => {
      const el = this._panelEl(`#${id}`);
      on(el, 'change', (e) => {
        this.settings[key] = Boolean(e.target.checked);
        if (this.app && this.app.touchControls) this.app.touchControls.applySettings(this.settings);
        this.save();
      });
      return el;
    };
    const touchSlider = (id, key, labelId) => {
      const el = this._panelEl(`#${id}`);
      on(el, 'input', (e) => {
        this.settings[key] = parseInt(e.target.value, 10);
        if (this.app && this.app.touchControls) this.app.touchControls.applySettings(this.settings);
        if (labelId) {
          const lbl = this._panelEl(`#${labelId}`);
          if (lbl) lbl.textContent = `${this.settings[key]}%`;
        }
        this.save();
      });
      return el;
    };

    const leftFlipEl = touchToggle('toggle-left-handed-flip', 'leftHandedFlip');
    const hapticsEl = touchToggle('toggle-touch-haptics', 'touchHaptics');
    const spinLockEl = touchToggle('toggle-auto-sprint-lock', 'autoSprintLock');
    const autoAccelEl = touchToggle('toggle-auto-accelerate', 'autoAccelerate');
    const orientEl = touchToggle('toggle-device-orientation-steer', 'deviceOrientationSteer');
    const steerModeEl = this._panelEl('#select-touch-steer-mode');
    on(steerModeEl, 'change', (e) => {
      this.settings.touchSteerMode = e.target.value === 'arrows' ? 'arrows' : 'joystick';
      if (this.app?.touchControls) this.app.touchControls.applySettings(this.settings);
      this.save();
    });
    touchSlider('slider-touch-look-sens', 'touchLookSensitivity', 'setting-touch-look-sens');
    touchSlider('slider-touch-opacity', 'touchOpacity', 'setting-touch-opacity');
    touchSlider('slider-touch-scale', 'touchScale', 'setting-touch-scale');
    // keep references for sync
    this._touchToggles = { leftFlipEl, hapticsEl, spinLockEl, autoAccelEl, orientEl, steerModeEl };

    on(this.ui.selectDifficulty, 'change', (e) => {
      const next = e.target.value;
      const check = this.app?.canChangeDifficulty?.();
      if (check && !check.allowed) {
        e.target.value = this.settings.difficulty;
        if (this.app?.hud) this.app.hud.toast(check.reason || 'DIFFICULTY LOCKED DURING COMBAT OR MISSION');
        this.updateDifficultyLockUI();
        return;
      }
      this.settings.difficulty = next;
      this._applyDifficulty();
      this.save();
    });

    on(this.ui.sliderCamSensitivity, 'input', (e) => {
      this.settings.cameraSensitivity = parseInt(e.target.value, 10);
      if (this.ui.settingCamSensitivity) this.ui.settingCamSensitivity.textContent = `${this.settings.cameraSensitivity}%`;
      this._applyCameraSettings();
      this.save();
    });

    on(this.ui.sliderAimSensitivity, 'input', (e) => {
      this.settings.aimSensitivity = parseInt(e.target.value, 10);
      if (this.ui.settingAimSensitivity) this.ui.settingAimSensitivity.textContent = `${this.settings.aimSensitivity}%`;
      this._applyCameraSettings();
      this.save();
    });

    on(this.ui.toggleCamInvertY, 'change', (e) => {
      this.settings.cameraInvertY = e.target.checked;
      this._applyCameraSettings();
      this.save();
    });

    on(this.ui.toggleInvertFlightPitch, 'change', (e) => {
      this.settings.invertFlightPitch = e.target.checked;
      this._applyCameraSettings();
      this.save();
    });

    on(this.ui.sliderCamShake, 'input', (e) => {
      this.settings.cameraShake = parseInt(e.target.value, 10);
      if (this.ui.settingCamShake) this.ui.settingCamShake.textContent = `${this.settings.cameraShake}%`;
      this._applyCameraSettings();
      this.save();
    });

    on(this.ui.sliderCamVehicleDist, 'input', (e) => {
      this.settings.cameraVehicleDistance = parseInt(e.target.value, 10);
      if (this.ui.settingCamVehicleDist) this.ui.settingCamVehicleDist.textContent = `${this.settings.cameraVehicleDistance}%`;
      this._applyCameraSettings();
      this.save();
    });

    on(this.ui.selectAdsMode, 'change', (e) => {
      this.settings.adsMode = e.target.value === 'toggle' ? 'toggle' : 'hold';
      this._applyAdsMode();
      this.save();
    });

    on(this.ui.sliderGamepadDeadzone, 'input', (e) => {
      this.settings.gamepadDeadzone = parseInt(e.target.value, 10);
      if (this.ui.settingGamepadDeadzone) this.ui.settingGamepadDeadzone.textContent = `${this.settings.gamepadDeadzone}%`;
      this._applyGamepadSettings();
      this.save();
    });

    on(this.ui.sliderGamepadSensitivity, 'input', (e) => {
      this.settings.gamepadSensitivity = parseInt(e.target.value, 10);
      if (this.ui.settingGamepadSensitivity) this.ui.settingGamepadSensitivity.textContent = `${this.settings.gamepadSensitivity}%`;
      this._applyGamepadSettings();
      this.save();
    });

    on(this.ui.resetKeybindingsButton, 'click', () => {
      this._listeningAction = null;
      if (this.app?.input?.resetKeybindings) {
        this.settings.keybindings = this.app.input.resetKeybindings();
      }
      this.renderKeybindings();
      if (this.app?.hud?.syncKeybindingHints) this.app.hud.syncKeybindingHints(this.app.input);
      this.save();
      if (this.app?.hud) this.app.hud.toast('KEYBINDINGS RESET TO DEFAULTS');
    });

    on(this.ui.selectSaveSlot, 'change', (e) => {
      if (this.app?.saveManager?.setActiveSlot) {
        this.app.saveManager.setActiveSlot(e.target.value);
        this.updateSaveSlotsUI();
      }
    });

    on(this.ui.saveSlotButton, 'click', async () => {
      if (!this.app?.saveManager) return;
      const slotId = this.ui.selectSaveSlot?.value || this.app.saveManager.getActiveSlot();
      this.app.saveManager.setActiveSlot(slotId);
      const payload = typeof this.app.buildSavePayload === 'function' ? this.app.buildSavePayload() : null;
      if (payload) {
        await this.app.saveManager.saveSlotAsync(slotId, payload, { force: true });
        if (this.app.hud) this.app.hud.toast(`SAVED TO ${slotId.toUpperCase()}`);
        await this.updateSaveSlotsUI();
      }
    });

    on(this.ui.loadSlotButton, 'click', async () => {
      if (!this.app?.saveManager) return;
      const slotId = this.ui.selectSaveSlot?.value || this.app.saveManager.getActiveSlot();
      const loaded = await this.app.saveManager.loadSlotAsync(slotId);
      if (!loaded) {
        if (this.app.hud) this.app.hud.toast(`SLOT ${slotId.toUpperCase()} IS EMPTY`);
        return;
      }
      this.app.saveManager.setActiveSlot(slotId);
      this.app.loadGame(slotId);
      this.hide();
      if (this.app.hud) this.app.hud.toast(`LOADED ${slotId.toUpperCase()}`);
    });

    on(this.ui.deleteSlotButton, 'click', async () => {
      if (!this.app?.saveManager) return;
      const slotId = this.ui.selectSaveSlot?.value || this.app.saveManager.getActiveSlot();
      await this.app.saveManager.deleteSlotAsync(slotId);
      if (this.app.hud) this.app.hud.toast(`CLEARED ${slotId.toUpperCase()}`);
      await this.updateSaveSlotsUI();
    });

    on(this.ui.importSaveButton, 'click', () => {
      if (this.ui.importSaveInput) this.ui.importSaveInput.click();
    });

    on(this.ui.importSaveInput, 'change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file || !this.app?.saveManager) return;
      try {
        const text = await file.text();
        const slotId = this.ui.selectSaveSlot?.value || this.app.saveManager.getActiveSlot();
        const ok = await this.app.saveManager.importJsonAsync(text, slotId);
        if (!ok) {
          if (this.app.hud) this.app.hud.toast('INVALID SAVE FILE · IMPORT REJECTED');
          return;
        }
        this.app.saveManager.setActiveSlot(slotId);
        this.app.loadGame(slotId);
        await this.updateSaveSlotsUI();
        if (this.app.hud) this.app.hud.toast(`IMPORTED TO ${slotId.toUpperCase()}`);
      } catch {
        if (this.app.hud) this.app.hud.toast('FAILED TO READ SAVE FILE');
      }
    });

    on(this.ui.sliderVisualIntensity, 'input', (e) => {
      this.settings.visualIntensity = parseInt(e.target.value, 10);
      if (this.ui.settingVisualIntensity) this.ui.settingVisualIntensity.textContent = `${this.settings.visualIntensity}%`;
      this._applyVisualIntensity();
      this.save();
    });

    on(this.closeBtn, 'click', () => this.hide());
    on(this.ui.exportSaveButton, 'click', () => this.exportSave());
    on(this.ui.exportDiagButton, 'click', () => this.exportDiagnostics());
  }

  _syncUI() {
    const s = this.settings;
    if (this.ui.selectQualityPreset) this.ui.selectQualityPreset.value = s.qualityPreset;
    if (this.ui.sliderPixelRatio) this.ui.sliderPixelRatio.value = String(s.pixelRatio);
    if (this.ui.settingPixelRatio) this.ui.settingPixelRatio.textContent = `${s.pixelRatio}%`;
    if (this.ui.toggleShadows) this.ui.toggleShadows.checked = Boolean(s.shadows);
    if (this.ui.selectShadowResolution) this.ui.selectShadowResolution.value = String(s.shadowResolution);
    if (this.ui.sliderShadowDistance) this.ui.sliderShadowDistance.value = String(s.shadowDistance);
    if (this.ui.settingShadowDistance) this.ui.settingShadowDistance.textContent = `${s.shadowDistance}m`;
    if (this.ui.selectAoQuality) this.ui.selectAoQuality.value = s.aoQuality;
    if (this.ui.selectReflectionQuality) this.ui.selectReflectionQuality.value = s.reflectionQuality;
    if (this.ui.selectAaMode) this.ui.selectAaMode.value = s.aaMode;
    if (this.ui.selectTextureQuality) this.ui.selectTextureQuality.value = s.textureQuality;
    if (this.ui.sliderLodDistance) this.ui.sliderLodDistance.value = String(s.lodDistance);
    if (this.ui.settingLodDistance) this.ui.settingLodDistance.textContent = `${s.lodDistance}m`;
    if (this.ui.sliderEntityDensity) this.ui.sliderEntityDensity.value = String(s.entityDensity);
    if (this.ui.settingEntityDensity) this.ui.settingEntityDensity.textContent = `${s.entityDensity}%`;
    if (this.ui.sliderParticleBudget) this.ui.sliderParticleBudget.value = String(s.particleBudget);
    if (this.ui.settingParticleBudget) this.ui.settingParticleBudget.textContent = `${s.particleBudget}%`;
    if (this.ui.selectWaterQuality) this.ui.selectWaterQuality.value = s.waterQuality;

    if (this.ui.toggleSsao) this.ui.toggleSsao.checked = Boolean(s.ssaoEnabled);
    if (this.ui.toggleSsr) this.ui.toggleSsr.checked = Boolean(s.ssrEnabled);
    if (this.ui.toggleBloom) this.ui.toggleBloom.checked = Boolean(s.bloomEnabled);
    if (this.ui.sliderNeonIntensity) this.ui.sliderNeonIntensity.value = String(s.neonIntensity ?? 100);
    if (this.ui.settingNeonIntensity) this.ui.settingNeonIntensity.textContent = `${s.neonIntensity ?? 100}%`;
    if (this.ui.toggleFilmGrain) this.ui.toggleFilmGrain.checked = Boolean(s.filmGrainEnabled);
    if (this.ui.toggleChromaticAberration) this.ui.toggleChromaticAberration.checked = Boolean(s.chromaticAberrationEnabled);
    if (this.ui.toggleMotionBlur) this.ui.toggleMotionBlur.checked = Boolean(s.motionBlurEnabled);
    if (this.ui.toggleDof) this.ui.toggleDof.checked = Boolean(s.dofEnabled);
    if (this.ui.toggleTelemetryHud) this.ui.toggleTelemetryHud.checked = Boolean(s.telemetryHud);
    if (this.ui.selectRetroFilter) this.ui.selectRetroFilter.value = s.retroFilter || 'full';
    if (this.ui.selectVisualMood) this.ui.selectVisualMood.value = VISUAL_MOOD_IDS.includes(s.visualMood) ? s.visualMood : 'postcard';
    if (this.ui.toggleAdaptiveScaling) this.ui.toggleAdaptiveScaling.checked = s.adaptiveScaling !== false;
    if (this.ui.selectHudTheme) this.ui.selectHudTheme.value = s.hudTheme || 'sunset';
    if (this.ui.selectCrosshairStyle) this.ui.selectCrosshairStyle.value = s.crosshairStyle || 'cross';
    if (this.ui.selectSpeedUnit) this.ui.selectSpeedUnit.value = s.speedUnit === 'mph' ? 'mph' : 'kmh';
    if (this.ui.toggleWaypoints3d) this.ui.toggleWaypoints3d.checked = s.waypoints3dEnabled !== false;

    if (this.ui.sliderVolumeMaster) this.ui.sliderVolumeMaster.value = String(s.volumeMaster ?? 100);
    if (this.ui.settingVolumeMaster) this.ui.settingVolumeMaster.textContent = `${s.volumeMaster ?? 100}%`;
    if (this.ui.sliderVolumeMusic) this.ui.sliderVolumeMusic.value = String(s.volumeMusic ?? 100);
    if (this.ui.settingVolumeMusic) this.ui.settingVolumeMusic.textContent = `${s.volumeMusic ?? 100}%`;
    if (this.ui.sliderVolumeRadio) this.ui.sliderVolumeRadio.value = String(s.volumeRadio ?? 75);
    if (this.ui.settingVolumeRadio) this.ui.settingVolumeRadio.textContent = `${s.volumeRadio ?? 75}%`;
    if (this.ui.sliderVolumeAmbience) this.ui.sliderVolumeAmbience.value = String(s.volumeAmbience ?? 100);
    if (this.ui.settingVolumeAmbience) this.ui.settingVolumeAmbience.textContent = `${s.volumeAmbience ?? 100}%`;
    if (this.ui.sliderVolumeSfx) this.ui.sliderVolumeSfx.value = String(s.volumeSfx ?? 100);
    if (this.ui.settingVolumeSfx) this.ui.settingVolumeSfx.textContent = `${s.volumeSfx ?? 100}%`;
    if (this.ui.sliderVolumeVehicle) this.ui.sliderVolumeVehicle.value = String(s.volumeVehicle ?? 100);
    if (this.ui.settingVolumeVehicle) this.ui.settingVolumeVehicle.textContent = `${s.volumeVehicle ?? 100}%`;
    if (this.ui.toggleMuteVehicle) this.ui.toggleMuteVehicle.checked = Boolean(s.muteVehicle);
    if (this.ui.sliderVolumeVoice) this.ui.sliderVolumeVoice.value = String(s.volumeVoice ?? 100);
    if (this.ui.settingVolumeVoice) this.ui.settingVolumeVoice.textContent = `${s.volumeVoice ?? 100}%`;
    if (this.ui.sliderVolumeUi) this.ui.sliderVolumeUi.value = String(s.volumeUi ?? 100);
    if (this.ui.settingVolumeUi) this.ui.settingVolumeUi.textContent = `${s.volumeUi ?? 100}%`;
    if (this.ui.toggleSubtitles) this.ui.toggleSubtitles.checked = Boolean(s.subtitles);
    if (this.ui.toggleSubtitleSpeakers) this.ui.toggleSubtitleSpeakers.checked = s.subtitleSpeakers !== false;
    if (this.ui.selectSubtitleSize) this.ui.selectSubtitleSize.value = s.subtitleSize || 'medium';
    if (this.ui.sliderSubtitleOpacity) this.ui.sliderSubtitleOpacity.value = String(s.subtitleBgOpacity ?? 72);
    if (this.ui.settingSubtitleOpacity) this.ui.settingSubtitleOpacity.textContent = `${s.subtitleBgOpacity ?? 72}%`;
    if (this.ui.toggleHighContrast) this.ui.toggleHighContrast.checked = Boolean(s.highContrast);
    if (this.ui.toggleReducedMotion) this.ui.toggleReducedMotion.checked = Boolean(s.reducedMotion);
    if (this.ui.sliderUiScale) this.ui.sliderUiScale.value = String(s.uiScale);
    if (this.ui.settingUiScale) this.ui.settingUiScale.textContent = `${s.uiScale}%`;
    if (this.ui.selectTouchControls) {
      this.ui.selectTouchControls.value = s.touchControlsMode === 'on' ? 'always' : (s.touchControlsMode || 'auto');
    }
    const syncTouch = (selId, value) => {
      const el = this._panelEl(`#${selId}`);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = Boolean(value);
      else el.value = String(value);
    };
    syncTouch('toggle-left-handed-flip', s.leftHandedFlip);
    syncTouch('toggle-touch-haptics', s.touchHaptics !== false);
    syncTouch('toggle-auto-sprint-lock', s.autoSprintLock);
    syncTouch('toggle-auto-accelerate', s.autoAccelerate);
    syncTouch('toggle-device-orientation-steer', s.deviceOrientationSteer);
    syncTouch('select-touch-steer-mode', s.touchSteerMode === 'arrows' ? 'arrows' : 'joystick');
    syncTouch('slider-touch-look-sens', s.touchLookSensitivity ?? 100);
    syncTouch('slider-touch-opacity', s.touchOpacity ?? 100);
    syncTouch('slider-touch-scale', s.touchScale ?? 100);
    const lookSensVal = this._panelEl('#setting-touch-look-sens');
    if (lookSensVal) lookSensVal.textContent = `${s.touchLookSensitivity ?? 100}%`;
    const opVal = this._panelEl('#setting-touch-opacity');
    if (opVal) opVal.textContent = `${s.touchOpacity ?? 100}%`;
    const scVal = this._panelEl('#setting-touch-scale');
    if (scVal) scVal.textContent = `${s.touchScale ?? 100}%`;
    if (this.ui.selectDifficulty) this.ui.selectDifficulty.value = s.difficulty;
    if (this.ui.sliderCamSensitivity) this.ui.sliderCamSensitivity.value = String(s.cameraSensitivity ?? 100);
    if (this.ui.settingCamSensitivity) this.ui.settingCamSensitivity.textContent = `${s.cameraSensitivity ?? 100}%`;
    if (this.ui.sliderAimSensitivity) this.ui.sliderAimSensitivity.value = String(s.aimSensitivity ?? 75);
    if (this.ui.settingAimSensitivity) this.ui.settingAimSensitivity.textContent = `${s.aimSensitivity ?? 75}%`;
    if (this.ui.toggleCamInvertY) this.ui.toggleCamInvertY.checked = Boolean(s.cameraInvertY);
    if (this.ui.toggleInvertFlightPitch) this.ui.toggleInvertFlightPitch.checked = Boolean(s.invertFlightPitch);
    if (this.ui.sliderCamShake) this.ui.sliderCamShake.value = String(s.cameraShake ?? 100);
    if (this.ui.settingCamShake) this.ui.settingCamShake.textContent = `${s.cameraShake ?? 100}%`;
    if (this.ui.sliderCamVehicleDist) this.ui.sliderCamVehicleDist.value = String(s.cameraVehicleDistance ?? 100);
    if (this.ui.settingCamVehicleDist) this.ui.settingCamVehicleDist.textContent = `${s.cameraVehicleDistance ?? 100}%`;
    if (this.ui.selectAdsMode) this.ui.selectAdsMode.value = s.adsMode === 'toggle' ? 'toggle' : 'hold';
    if (this.ui.sliderVisualIntensity) this.ui.sliderVisualIntensity.value = String(s.visualIntensity ?? 100);
    if (this.ui.settingVisualIntensity) this.ui.settingVisualIntensity.textContent = `${s.visualIntensity ?? 100}%`;
    if (this.ui.sliderGamepadDeadzone) this.ui.sliderGamepadDeadzone.value = String(s.gamepadDeadzone ?? 16);
    if (this.ui.settingGamepadDeadzone) this.ui.settingGamepadDeadzone.textContent = `${s.gamepadDeadzone ?? 16}%`;
    if (this.ui.sliderGamepadSensitivity) this.ui.sliderGamepadSensitivity.value = String(s.gamepadSensitivity ?? 100);
    if (this.ui.settingGamepadSensitivity) this.ui.settingGamepadSensitivity.textContent = `${s.gamepadSensitivity ?? 100}%`;
    if (this.ui.selectSaveSlot && this.app?.saveManager) {
      this.ui.selectSaveSlot.value = this.app.saveManager.getActiveSlot();
    }
    this.updateGamepadStatus();
    this.renderKeybindings();
    this._syncRealismUI();
  }

  _downloadJson(filename, obj) {
    const json = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  exportSave() {
    if (!this.app || !this.app.saveManager) return;
    this.app.saveGame();
    const json = this.app.saveManager.exportJson();
    if (json) {
      this._downloadJson('solara-bay-save.json', json);
      this.app.hud.toast('SAVE EXPORTED');
    }
  }

  exportDiagnostics() {
    const snapshot = this.renderer && this.renderer.telemetry
      ? this.renderer.telemetry.captureSnapshot({
          preset: this.settings.qualityPreset,
          cappedDpr: this.renderer.cappedDpr,
          internalScale: this.renderer.renderScale,
          effectivePixelRatio: this.renderer.adaptiveScale,
        })
      : null;

    const diag = {
      app: BRAND.title,
      version: '0.1.0',
      buildHash: snapshot?.buildHash || 'pm-vice85-v6-0.1.0',
      timestamp: new Date().toISOString(),
      telemetry: snapshot,
      settings: this.settings,
      saveSchemaVersion: 3,
      fps: this.app ? this.app.lastFps : null,
      recentErrors: typeof window !== 'undefined' && Array.isArray(window.__solaraErrorLog)
        ? [...window.__solaraErrorLog]
        : [],
    };
    this._downloadJson('palm-mirage-diagnostics.json', diag);
    if (this.app && this.app.hud) this.app.hud.toast('DIAGNOSTICS EXPORTED');
    return diag;
  }

  updateTelemetrySummary() {
    if (!this.ui.telemetrySummary || !this.renderer || !this.renderer.telemetry) return;
    const stats = this.renderer.telemetry.getPercentiles();
    const costs = this.renderer.telemetry.passCosts;
    const scalePct = Math.round((this.renderer.renderScale || 1) * 100);
    const lines = [
      `Preset: ${this.settings.qualityPreset.toUpperCase()} (${scalePct}% @ ${this.renderer.cappedDpr}x DPR cap)`,
      `Frame time: p50 ${stats.medianMs}ms | p95 ${stats.p95Ms}ms | p99 ${stats.p99Ms}ms (~${stats.avgFps} FPS)`,
      `Passes: SSAO ${costs.ssaoMs.toFixed(2)}ms | SSR ${costs.ssrMs.toFixed(2)}ms | Bloom ${costs.bloomMs.toFixed(2)}ms`,
      `GPU: ${this.renderer.gpuRenderer}`,
    ];
    this.ui.telemetrySummary.textContent = lines.join('\n');
  }

  _apply() {
    this._applyGraphics();
    this._applyTelemetryHud();
    this._applyAudio();
    this._applyAccessibility();
    this._applyUiScale();
    this._applyDifficulty();
    this._applyCameraSettings();
    this._applyAdsMode();
    this._applyGamepadSettings();
    this._applyKeybindings();
    this._applyVisualIntensity();
    this._applyRetroFilter();
    this._applyVisualMood();
    this._applyAdaptiveScaling();
    this._applyHudCustomization();
    this._applyRealism();
    if (this.app?.touchControls) {
      this.app.touchControls.applySettings(this.settings);
      this.app.touchControls.setDisplayMode(this.settings.touchControlsMode || 'auto');
    }
  }

  _applyAdaptiveScaling() {
    if (this.app?.adaptiveScaler) {
      this.app.adaptiveScaler.setEnabled(
        this.settings.qualityPreset === 'auto' && this.settings.adaptiveScaling !== false,
      );
    }
  }

  _applyHudCustomization() {
    if (this.app?.hud) {
      this.app.hud.applyHudTheme?.(this.settings.hudTheme || 'sunset');
      this.app.hud.setCrosshairStyle?.(this.settings.crosshairStyle || 'cross');
      this.app.hud.setSpeedUnit?.(this.settings.speedUnit || 'kmh');
      this.app.hud.setWaypoints3dEnabled?.(this.settings.waypoints3dEnabled !== false);
    }
  }

  _applyRetroFilter() {
    if (typeof document !== 'undefined' && document.body && document.body.dataset) {
      document.body.dataset.retroFilter = this.settings.retroFilter || 'full';
    }
  }

  _applyVisualMood() {
    const moodId = VISUAL_MOOD_IDS.includes(this.settings.visualMood) ? this.settings.visualMood : 'postcard';
    this.settings.visualMood = moodId;
    if (this.app?.dayNight?.setVisualMood) {
      this.app.dayNight.setVisualMood(moodId);
    }
    if (typeof document !== 'undefined' && document.body && document.body.dataset) {
      document.body.dataset.visualMood = moodId;
    }
    this._applyNeonIntensity();
  }

  _applyAdsMode() {
    if (this.app && typeof this.app.setAdsMode === 'function') {
      this.app.setAdsMode(this.settings.adsMode === 'toggle' ? 'toggle' : 'hold');
    }
  }

  _applyGamepadSettings() {
    if (!this.app?.focusManager?.setGamepadConfig) return;
    this.app.focusManager.setGamepadConfig({
      deadzone: (this.settings.gamepadDeadzone ?? 16) / 100,
      sensitivity: (this.settings.gamepadSensitivity ?? 100) / 100,
    });
  }

  _applyKeybindings() {
    if (this.settings.keybindings && this.app?.input?.fromSaveData) {
      this.app.input.fromSaveData({ keybindings: this.settings.keybindings });
      this.app.hud?.syncKeybindingHints?.(this.app.input);
    }
  }

  updateGamepadStatus() {
    if (!this.ui.gamepadStatus) return;
    const status = this.app?.focusManager?.getGamepadStatus?.();
    if (status && status.connected) {
      this.ui.gamepadStatus.textContent = `CONNECTED · ${(status.id || 'GAMEPAD').slice(0, 26).toUpperCase()}`;
    } else {
      this.ui.gamepadStatus.textContent = 'NOT DETECTED';
    }
  }

  updateDifficultyLockUI() {
    const check = this.app?.canChangeDifficulty?.() || { allowed: true };
    if (this.ui.selectDifficulty) {
      this.ui.selectDifficulty.disabled = !check.allowed;
      this.ui.selectDifficulty.value = this.settings.difficulty;
    }
    if (this.ui.difficultyLockHint) {
      this.ui.difficultyLockHint.classList.toggle('hidden', Boolean(check.allowed));
      if (!check.allowed && check.reason) {
        this.ui.difficultyLockHint.textContent = check.reason;
      }
    }
  }

  async updateSaveSlotsUI() {
    if (!this.ui.saveSlotsSummary || !this.app?.saveManager?.listSlotsAsync) return;
    const slots = await this.app.saveManager.listSlotsAsync();
    const lines = slots.map((s) => {
      if (s.empty) return `${s.label}: EMPTY`;
      const dtStr = s.savedAt ? s.savedAt.slice(0, 16).replace('T', ' ') : 'SAVED';
      const cashStr = Number.isFinite(s.cash) ? `$${Math.round(s.cash).toLocaleString('en-US')}` : '$0';
      return `${s.label}: ${cashStr} · ${s.completed || 0} jobs · ${(s.difficulty || 'normal').toUpperCase()} (${dtStr})`;
    });
    this.ui.saveSlotsSummary.textContent = lines.join('\n');
  }

  renderKeybindings() {
    const container = this.ui.keybindingsList;
    if (!container || !this.app?.input) return;
    container.innerHTML = '';
    for (const item of REBINDABLE_ACTIONS) {
      const row = document.createElement('div');
      row.className = 'keybind-row';
      const label = document.createElement('span');
      label.className = 'setting-label';
      label.textContent = item.label;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn keybind-btn';
      const code = this.app.input.getBinding(item.action);
      const isListening = this._listeningAction === item.action;
      btn.textContent = isListening ? 'PRESS KEY...' : formatKeyCode(code);
      btn.classList.toggle('listening', isListening);
      btn.addEventListener('click', () => {
        if (this._listeningAction === item.action) {
          this._listeningAction = null;
          this.renderKeybindings();
          return;
        }
        this._listeningAction = item.action;
        this.renderKeybindings();
        const onKey = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          window.removeEventListener('keydown', onKey, true);
          this._listeningAction = null;
          if (ev.code !== 'Escape') {
            const conflicts = this.app.input.checkRebindConflict(item.action, ev.code);
            if (conflicts.length > 0) {
              const names = conflicts.map((a) => this.app.input.getBindingLabel(a)).join(', ');
              if (this.app?.hud) this.app.hud.toast(`CONFLICT · ${names} share this key (same mode)`);
            }
            this.app.input.setKeybinding(item.action, ev.code);
            this.settings.keybindings = this.app.input.getAllBindings();
            this.app.hud?.syncKeybindingHints?.(this.app.input);
            this.save();
          }
          this.renderKeybindings();
        };
        window.addEventListener('keydown', onKey, true);
      });
      row.appendChild(label);
      row.appendChild(btn);
      container.appendChild(row);
    }
    this.renderControlsCard();
  }

  renderControlsCard() {
    if (typeof document === 'undefined') return;
    const card = this.ui?.controlsCheatSheet || document.getElementById('controls-cheat-sheet');
    if (!card) return;
    card.innerHTML = '';
    card.classList.remove('hidden');
    const groups = buildControlsCardGroups(this.app?.input || null);
    for (const grp of groups) {
      const sec = document.createElement('div');
      sec.className = 'controls-card-group';
      sec.dataset.controlsGroup = grp.id;
      const title = document.createElement('div');
      title.className = 'controls-card-group-title';
      title.textContent = grp.title;
      sec.appendChild(title);
      const grid = document.createElement('div');
      grid.className = 'controls-card-grid';
      for (const r of grp.rows) {
        const el = document.createElement('div');
        el.className = 'controls-card-row';
        const lbl = document.createElement('span');
        lbl.className = 'controls-card-label';
        lbl.textContent = r.label;
        const binds = document.createElement('span');
        binds.className = 'controls-card-binds';
        const keySpan = document.createElement('span');
        keySpan.className = 'controls-card-key';
        keySpan.textContent = r.key;
        const sep = document.createElement('span');
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '·';
        const padSpan = document.createElement('span');
        padSpan.className = 'controls-card-pad';
        padSpan.textContent = r.gamepad;
        binds.appendChild(keySpan);
        binds.appendChild(sep);
        binds.appendChild(padSpan);
        el.appendChild(lbl);
        el.appendChild(binds);
        grid.appendChild(el);
      }
      sec.appendChild(grid);
      card.appendChild(sec);
    }
  }

  _applyCameraSettings() {
    if (!this.app || !this.app.cameraSettings) return;
    const sensScale = (this.settings.cameraSensitivity ?? 100) / 100;
    this.app.cameraSettings.set('sensitivity', 0.0022 * sensScale);
    this.app.cameraSettings.set('aimSensitivity', (this.settings.aimSensitivity ?? 75) / 100);
    this.app.cameraSettings.set('invertY', Boolean(this.settings.cameraInvertY));
    this.app.cameraSettings.set('shakeIntensity', (this.settings.cameraShake ?? 100) / 100);
    this.app.cameraSettings.set('vehicleDistanceScale', (this.settings.cameraVehicleDistance ?? 100) / 100);
    if (this.app && this.app.input) {
      this.app.input.invertFlightPitch = Boolean(this.settings.invertFlightPitch);
    }
  }

  _applyVisualIntensity() {
    const scale = Math.max(0.2, Math.min(1.5, (this.settings.visualIntensity ?? 100) / 100));
    if (this.app && this.app.cameraSettings) {
      this.app.cameraSettings.set('visualIntensity', scale);
    }
    if (this.app && this.app.particles && this.app.particles.setVisualIntensity) {
      this.app.particles.setVisualIntensity(scale);
    }
    if (this.app && this.app.combat && this.app.combat.bulletSystem && this.app.combat.bulletSystem.setVisualIntensity) {
      this.app.combat.bulletSystem.setVisualIntensity(scale);
    }
  }

  _applyGraphics() {
    this._applyPixelRatio();
    this._applyShadows();
    this._applyReflections();
    this._applyTextureQuality();
    this._applyLodDistance();
    this._applyEntityDensity();
    this._applyParticleBudget();
    this._applyWaterQuality();
    this._applyAtmosphereQuality();
    this._applyPostProcessing();
  }

  _applyAtmosphereQuality() {
    let tier = 'medium';
    if (this.settings.qualityPreset === 'low' || (this.settings.qualityPreset === 'auto' && this.renderer?.isSoftwareGl)) {
      tier = 'low';
    } else if (this.settings.qualityPreset === 'ultra') {
      tier = 'ultra';
    } else if (this.settings.qualityPreset === 'high') {
      tier = 'high';
    }
    this.app?.worldBuilder?.setAtmosphereQuality?.(tier);
    this.app?.weather?.setQuality?.(tier);
  }

  _applyPixelRatio() {
    if (!this.renderer) return;
    const scale = Math.max(0.5, Math.min(1.0, (this.settings.pixelRatio || 100) / 100));
    if (this.renderer.setRenderScale) {
      this.renderer.setRenderScale(scale);
    } else {
      const base = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(base * scale);
    }
    this.renderer.resize();
  }

  _applyShadows() {
    if (!this.renderer) return;
    const cascades = (this.settings.qualityPreset === 'high' || this.settings.qualityPreset === 'ultra') ? 4 : 3;
    if (this.renderer.configureShadows) {
      this.renderer.configureShadows({
        enabled: this.settings.shadows,
        resolution: this.settings.shadowResolution || 1024,
        distance: this.settings.shadowDistance || 165,
        cascades,
      });
    } else if (this.renderer.renderer) {
      this.renderer.renderer.shadowMap.enabled = this.settings.shadows;
    }
  }

  _applyReflections() {
    if (this.app && this.app.worldBuilder && this.app.worldBuilder.setReflectionMode) {
      this.app.worldBuilder.setReflectionMode(this.settings.reflectionQuality);
    }
  }

  _applyTextureQuality() {
    if (!this.renderer || !this.renderer.renderer) return;
    const maxAniso = this.renderer.renderer.capabilities ? this.renderer.renderer.capabilities.getMaxAnisotropy() : 4;
    let aniso = 1;
    if (this.settings.textureQuality === 'medium') aniso = Math.min(4, maxAniso);
    else if (this.settings.textureQuality === 'ultra' || this.settings.qualityPreset === 'ultra') aniso = Math.min(16, maxAniso);
    else if (this.settings.textureQuality === 'high') aniso = Math.min(8, maxAniso);
    setManagedTextureAnisotropy(aniso);
  }

  _applyLodDistance() {
    if (this.app && this.app.streamer && this.app.streamer.setRenderDistance) {
      this.app.streamer.setRenderDistance(this.settings.lodDistance || 125);
    }
  }

  _applyEntityDensity() {
    if (this.app) {
      this.app.userDensityScale = Math.max(0.4, Math.min(1.0, (this.settings.entityDensity || 100) / 100));
    }
  }

  _applyParticleBudget() {
    if (this.app && this.app.particles && this.app.particles.setBudgetScale) {
      this.app.particles.setBudgetScale((this.settings.particleBudget || 100) / 100);
    }
  }

  _applyWaterQuality() {
    if (this.app && this.app.worldBuilder && this.app.worldBuilder.setWaterQuality) {
      this.app.worldBuilder.setWaterQuality(this.settings.waterQuality || 'medium');
    }
  }

  _applyPostProcessing() {
    if (!this.renderer || !this.renderer.postProcessor) return;
    const pp = this.renderer.postProcessor;
    if (pp.applyConfig) {
      pp.applyConfig({
        preset: this.settings.qualityPreset,
        antiAliasing: this.settings.aaMode,
        aoQuality: this.settings.aoQuality,
        reflectionQuality: this.settings.reflectionQuality,
        bloom: this.settings.bloomEnabled,
        ssao: this.settings.ssaoEnabled,
        ssr: this.settings.ssrEnabled,
        filmGrain: this.settings.filmGrainEnabled,
        chromaticAberration: this.settings.chromaticAberrationEnabled,
        motionBlur: this.settings.motionBlurEnabled,
        dof: this.settings.dofEnabled,
      });
    }
    this._applyNeonIntensity();
  }

  _applyNeonIntensity() {
    const scale = Math.max(0, Math.min(1.5, (this.settings.neonIntensity ?? 100) / 100));
    const moodId = VISUAL_MOOD_IDS.includes(this.settings.visualMood) ? this.settings.visualMood : 'postcard';
    const moodCfg = VISUAL_MOODS[moodId] || VISUAL_MOODS.postcard;
    if (this.renderer && this.renderer.postProcessor && this.renderer.postProcessor.setNeonBloomScale) {
      this.renderer.postProcessor.setNeonBloomScale(scale * (moodCfg.bloomMult ?? 1.0));
    }
    if (this.app && this.app.dayNight && this.app.dayNight.setNeonScale) {
      this.app.dayNight.setNeonScale(scale);
    }
  }

  _applyTelemetryHud() {
    if (this.ui.fps) {
      this.ui.fps.style.display = this.settings.telemetryHud ? 'block' : 'none';
    }
    if (this.app && typeof this.app.setTelemetryVisible === 'function') {
      this.app.setTelemetryVisible(Boolean(this.settings.telemetryHud));
    }
  }

  _applyAudio() {
    const master = (this.settings.volumeMaster ?? 100) / 100;
    const music = (this.settings.volumeMusic ?? 100) / 100;
    const radioVol = (this.settings.volumeRadio ?? 75) / 100;
    const ambience = (this.settings.volumeAmbience ?? 100) / 100;
    const sfx = (this.settings.volumeSfx ?? 100) / 100;
    const vehicleVol = (this.settings.volumeVehicle ?? 100) / 100;
    const vehicleMuted = Boolean(this.settings.muteVehicle);
    const voice = (this.settings.volumeVoice ?? 100) / 100;
    const uiVol = (this.settings.volumeUi ?? 100) / 100;

    if (this.audio && typeof this.audio.setVehicleVolume === 'function') {
      this.audio.setVehicleVolume(vehicleVol);
      this.audio.setVehicleMuted(vehicleMuted);
    }
    if (this.audio && typeof this.audio.setAmbienceVolume === 'function') {
      this.audio.setAmbienceVolume(ambience);
    }
    if (this.app && this.app.audioManager) {
      this.app.audioManager.setBusVolume('master', master);
      this.app.audioManager.setBusVolume('music', music);
      this.app.audioManager.setBusVolume('radio', radioVol);
      this.app.audioManager.setBusVolume('ambience', ambience);
      this.app.audioManager.setBusVolume('worldSfx', sfx);
      this.app.audioManager.setBusVolume('vehicle', vehicleVol);
      this.app.audioManager.setBusMute('vehicle', vehicleMuted);
      this.app.audioManager.setBusVolume('voice', voice);
      this.app.audioManager.setBusVolume('ui', uiVol);
    }
  }

  _applyAccessibility() {
    document.body.classList.toggle('high-contrast', this.settings.highContrast);
    document.body.classList.toggle('reduced-motion', this.settings.reducedMotion);
    if (this.app && this.app.subtitleOverlay) {
      this.app.subtitleOverlay.configure({
        enabled: this.settings.subtitles !== false,
        showSpeaker: this.settings.subtitleSpeakers !== false,
        size: this.settings.subtitleSize || 'medium',
        bgOpacity: (this.settings.subtitleBgOpacity ?? 72) / 100,
      });
    }
    if (this.app && this.app.touchControls) {
      if (typeof this.app.touchControls.setDisplayMode === 'function') {
        this.app.touchControls.setDisplayMode(this.settings.touchControlsMode || 'auto');
      }
      if (typeof this.app.touchControls.applySettings === 'function') {
        this.app.touchControls.applySettings(this.settings);
      }
    }
  }

  _applyUiScale() {
    const scale = this.settings.uiScale / 100;
    document.documentElement.style.setProperty('--ui-scale', scale.toString());
  }

  _applyDifficulty() {
    if (this.app && this.app.applyDifficulty) {
      this.app.applyDifficulty(this.settings.difficulty);
    }
  }

  show() {
    if (this.app?.ui?.pause && !this.app.ui.pause.classList.contains('hidden')) {
      this.app.resumeGame();
    }
    this.app?._clearHeldInputs?.();
    if (this.app && this.app.mapSystem && this.app.mapSystem.isVisible()) {
      this.app.mapSystem.hide();
    }
    if (this.app && this.app.ui && this.app.ui.shopScreen && !this.app.ui.shopScreen.classList.contains('hidden')) {
      this.app.closeShop();
    }
    this.updateTelemetrySummary();
    this.updateGamepadStatus();
    this.updateDifficultyLockUI();
    this.renderKeybindings();
    this.updateSaveSlotsUI();
    if (this.ui.selectSaveSlot && this.app?.saveManager) {
      this.ui.selectSaveSlot.value = this.app.saveManager.getActiveSlot();
    }
    this.panel.classList.remove('hidden');
    if (this.app) {
      this.app.paused = true;
      if (this.app.focusManager) this.app.focusManager.activate(this.panel);
    }
  }

  hide() {
    this.panel.classList.add('hidden');
    if (this.app) {
      this.app.paused = false;
      if (this.app.focusManager) this.app.focusManager.deactivate(this.panel);
    }
  }

  isVisible() {
    return !this.panel.classList.contains('hidden');
  }

  toggle() {
    if (this.isVisible()) this.hide(); else this.show();
  }

  _load() {
    try {
      const parsed = readJsonPref(SETTINGS_STORAGE_KEY, null) || readJsonPref('solara-bay-settings-v1', null);
      if (parsed && typeof parsed === 'object') {
        this.settings = { ...this.settings, ...parsed };
      }
    } catch (e) {
      console.warn('Failed to load settings:', e);
    }
  }

  save() {
    try {
      writeJsonPref(SETTINGS_STORAGE_KEY, this.settings);
    } catch (e) {
      console.warn('Failed to save settings:', e);
    }
  }
}
