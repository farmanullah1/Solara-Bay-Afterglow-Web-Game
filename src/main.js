import './style.css';
import { createApp } from './app/GameApp.ts';
import { DialogueSystem } from './ui/Dialogue.js';
import { MapSystem } from './ui/map/MapSystem.js';
import { SettingsSystem } from './ui/settings/SettingsSystem.js';
import { SubtitleOverlay } from './ui/SubtitleOverlay.js';
import { MenuFocusManager } from './ui/MenuFocusManager.js';
import { audio } from './audio/AudioSystem.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game-canvas');
const minimap = $('minimap');

// Capture local unhandled errors in a ring buffer for Diagnostic Export (strictly local)
const errorLog = [];
if (typeof window !== 'undefined') {
  window.__solaraErrorLog = errorLog;
  window.addEventListener('error', (evt) => {
    errorLog.push({ time: new Date().toISOString(), type: 'error', message: evt.message || 'Unknown error' });
    if (errorLog.length > 30) errorLog.shift();
  });
  window.addEventListener('unhandledrejection', (evt) => {
    errorLog.push({ time: new Date().toISOString(), type: 'promise', message: String(evt.reason || 'Unhandled rejection') });
    if (errorLog.length > 30) errorLog.shift();
  });
}

const ui = {
  loading: $('loading-screen'),
  start: $('start-screen'),
  pause: $('pause-screen'),
  complete: $('mission-complete'),
  startButton: $('start-button'),
  pauseButton: $('pause-button'),
  resumeButton: $('resume-button'),
  pausePhoneButton: $('pause-phone-button'),
  pauseMapButton: $('pause-map-button'),
  pauseActivitiesButton: $('pause-activities-button'),
  pauseCareerButton: $('pause-career-button'),
  pauseSettingsButton: $('pause-settings-button'),
  pauseQuickloadButton: $('pause-quickload-button'),
  pauseDiagButton: $('pause-diag-button'),
  saveButton: $('save-button'),
  continueButton: $('continue-button'),
  activitiesScreen: $('activities-screen'),
  activitiesList: $('activities-list'),
  activitiesCloseButton: $('activities-close-button'),
  missionBriefScreen: $('mission-brief-screen'),
  briefTitle: $('brief-title'),
  briefCopy: $('brief-copy'),
  briefObjectives: $('brief-objectives'),
  briefReward: $('brief-reward'),
  briefAcceptButton: $('brief-accept-button'),
  briefDeclineButton: $('brief-decline-button'),
  completionTitle: $('completion-title'),
  completionCopy: $('completion-copy'),
  completionObjectives: $('completion-objectives'),
  completionBonus: $('completion-bonus'),
  completionReward: $('completion-reward'),
  missionTitle: $('mission-title'),
  missionCopy: $('mission-copy'),
  missionProgress: $('mission-progress-bar'),
  missionCount: $('mission-count'),
  vignette: $('vignette'),
  cash: $('cash-value'),
  health: $('health-fill'),
  healthGhost: $('health-ghost'),
  healthValue: $('health-value'),
  armor: $('armor-fill'),
  armorGhost: $('armor-ghost'),
  armorValue: $('armor-value'),
  staminaBlock: $('stamina-block'),
  staminaFill: $('stamina-fill'),
  wanted: $('wanted-row'),
  vehicleState: $('vehicle-state'),
  speed: $('speed-value'),
  speedUnit: $('speed-unit'),
  prompt: $('interaction-prompt'),
  interiorFade: $('interior-fade'),
  toast: $('toast'),
  clock: $('clock-readout'),
  district: $('district-label'),
  mapDistrict: $('map-district'),
  fps: $('fps-counter'),
  minimap,
  minimapFrame: $('minimap-frame'),
  subtitleBox: $('subtitle-box'),
  subtitleSpeaker: $('subtitle-speaker'),
  subtitleText: $('subtitle-text'),
  dialogueBox: $('dialogue-box'),
  dialogueSpeaker: $('dialogue-speaker'),
  dialogueText: $('dialogue-text'),
  dialogueContinue: $('dialogue-continue'),
  mapScreen: $('map-screen'),
  mapFilters: $('map-filters'),
  mapCanvas: $('map-canvas'),
  mapCloseButton: $('map-close-button'),
  mapCenterButton: $('map-center-button'),
  mapClearGpsButton: $('map-clear-gps-button'),
  mapJournalToggle: $('map-journal-toggle'),
  mapJournalPanel: $('map-journal-panel'),
  mapJournalBanner: $('map-journal-banner'),
  mapJournalSummary: $('map-journal-summary'),
  mapJournalList: $('map-journal-list'),
  settingsScreen: $('settings-screen'),
  settingsCloseButton: $('settings-close-button'),
  selectQualityPreset: $('select-quality-preset'),
  sliderPixelRatio: $('slider-pixel-ratio'),
  settingPixelRatio: $('setting-pixel-ratio'),
  toggleShadows: $('toggle-shadows'),
  selectShadowResolution: $('select-shadow-resolution'),
  sliderShadowDistance: $('slider-shadow-distance'),
  settingShadowDistance: $('setting-shadow-distance'),
  selectAoQuality: $('select-ao-quality'),
  selectReflectionQuality: $('select-reflection-quality'),
  selectAaMode: $('select-aa-mode'),
  selectTextureQuality: $('select-texture-quality'),
  sliderLodDistance: $('slider-lod-distance'),
  settingLodDistance: $('setting-lod-distance'),
  sliderEntityDensity: $('slider-entity-density'),
  settingEntityDensity: $('setting-entity-density'),
  sliderParticleBudget: $('slider-particle-budget'),
  settingParticleBudget: $('setting-particle-budget'),
  selectWaterQuality: $('select-water-quality'),
  toggleBloom: $('toggle-bloom'),
  sliderNeonIntensity: $('slider-neon-intensity'),
  settingNeonIntensity: $('setting-neon-intensity'),
  toggleSsao: $('toggle-ssao'),
  toggleSsr: $('toggle-ssr'),
  toggleFilmGrain: $('toggle-film-grain'),
  toggleChromaticAberration: $('toggle-chromatic-aberration'),
  toggleMotionBlur: $('toggle-motion-blur'),
  toggleDof: $('toggle-dof'),
  toggleTelemetryHud: $('toggle-telemetry-hud'),
  telemetrySummary: $('telemetry-summary'),
  attractBanner: $('attract-banner'),
  contextRecoveryScreen: $('context-recovery-screen'),
  recoveryTitle: $('recovery-title'),
  recoveryCopy: $('recovery-copy'),
  recoverySafeButton: $('recovery-safe-button'),
  recoveryReloadButton: $('recovery-reload-button'),
  selectDifficulty: $('select-difficulty'),
  difficultyLockHint: $('difficulty-lock-hint'),
  sliderVolumeMaster: $('slider-volume-master'),
  settingVolumeMaster: $('setting-volume-master'),
  sliderVolumeMusic: $('slider-volume-music'),
  settingVolumeMusic: $('setting-volume-music'),
  sliderVolumeRadio: $('slider-volume-radio'),
  settingVolumeRadio: $('setting-volume-radio'),
  sliderVolumeAmbience: $('slider-volume-ambience'),
  settingVolumeAmbience: $('setting-volume-ambience'),
  sliderVolumeSfx: $('slider-volume-sfx'),
  settingVolumeSfx: $('setting-volume-sfx'),
  sliderVolumeVehicle: $('slider-volume-vehicle'),
  settingVolumeVehicle: $('setting-volume-vehicle'),
  toggleMuteVehicle: $('toggle-mute-vehicle'),
  sliderVolumeVoice: $('slider-volume-voice'),
  settingVolumeVoice: $('setting-volume-voice'),
  sliderVolumeUi: $('slider-volume-ui'),
  settingVolumeUi: $('setting-volume-ui'),
  toggleSubtitles: $('toggle-subtitles'),
  toggleSubtitleSpeakers: $('toggle-subtitle-speakers'),
  selectSubtitleSize: $('select-subtitle-size'),
  sliderSubtitleOpacity: $('slider-subtitle-opacity'),
  settingSubtitleOpacity: $('setting-subtitle-opacity'),
  toggleHighContrast: $('toggle-high-contrast'),
  toggleReducedMotion: $('toggle-reduced-motion'),
  sliderUiScale: $('slider-ui-scale'),
  settingUiScale: $('setting-ui-scale'),
  selectTouchControls: $('select-touch-controls'),
  touchControls: $('touch-controls'),
  sliderCamSensitivity: $('slider-cam-sensitivity'),
  settingCamSensitivity: $('setting-cam-sensitivity'),
  sliderAimSensitivity: $('slider-aim-sensitivity'),
  settingAimSensitivity: $('setting-aim-sensitivity'),
  toggleCamInvertY: $('toggle-cam-invert-y'),
  toggleInvertFlightPitch: $('toggle-invert-flight-pitch'),
  sliderCamShake: $('slider-cam-shake'),
  settingCamShake: $('setting-cam-shake'),
  sliderCamVehicleDist: $('slider-cam-vehicle-dist'),
  settingCamVehicleDist: $('setting-cam-vehicle-dist'),
  selectAdsMode: $('select-ads-mode'),
  gamepadStatus: $('gamepad-status'),
  sliderGamepadDeadzone: $('slider-gamepad-deadzone'),
  settingGamepadDeadzone: $('setting-gamepad-deadzone'),
  sliderGamepadSensitivity: $('slider-gamepad-sensitivity'),
  settingGamepadSensitivity: $('setting-gamepad-sensitivity'),
  keybindingsList: $('keybindings-list'),
  resetKeybindingsButton: $('reset-keybindings-button'),
  selectSaveSlot: $('select-save-slot'),
  saveSlotsSummary: $('save-slots-summary'),
  saveSlotButton: $('save-slot-button'),
  loadSlotButton: $('load-slot-button'),
  deleteSlotButton: $('delete-slot-button'),
  importSaveButton: $('import-save-button'),
  importSaveInput: $('import-save-input'),
  sliderVisualIntensity: $('slider-visual-intensity'),
  settingVisualIntensity: $('setting-visual-intensity'),
  selectMusicTrack: $('select-music-track'),
  selectRadioStation: $('select-radio-station'),
  lawBadge: $('law-badge'),
  radioBadge: $('radio-badge'),
  crosshair: $('crosshair'),
  crosshairReloadFill: $('crosshair-reload-fill'),
  hitmarker: $('hitmarker'),
  directionalDamage: $('directional-damage'),
  objectiveDistance: $('objective-distance'),
  objectiveChevron: $('objective-chevron'),
  objectiveChevronDist: $('objective-chevron-dist'),
  enemyTelegraph: $('enemy-telegraph'),
  enemyTelegraphLabel: $('enemy-telegraph-label'),
  enemyStaggerFill: $('enemy-stagger-fill'),
  combatTip: $('combat-tip'),
  wantedSearchBar: $('wanted-search-bar'),
  wantedSearchFill: $('wanted-search-fill'),
  weaponWheel: $('weapon-wheel'),
  weaponWheelSvg: $('weapon-wheel-svg'),
  wheelCategory: $('wheel-category'),
  wheelName: $('wheel-name'),
  wheelMeta: $('wheel-meta'),
  startControls: $('start-controls'),
  pauseHint: $('pause-hint'),
  combatFeedback: $('combat-feedback'),
  damageNumbers: $('damage-numbers'),
  weaponValue: $('weapon-value'),
  boostFill: $('boost-fill'),
  gearValue: $('gear-value'),
  shopScreen: $('shop-screen'),
  shopDyno: $('shop-dyno'),
  shopTurntableHint: $('shop-turntable-hint'),
  shopItems: $('shop-items'),
  shopCash: $('shop-cash'),
  shopCloseButton: $('shop-close-button'),
  safehouseTerminalScreen: $('safehouse-terminal-screen'),
  terminalCash: $('terminal-cash'),
  terminalTabReplay: $('terminal-tab-replay'),
  terminalTabLedger: $('terminal-tab-ledger'),
  terminalContent: $('terminal-content'),
  terminalCloseButton: $('terminal-close-button'),
  phoneButton: $('phone-button'),
  phoneScreen: $('phone-screen'),
  phoneCloseButton: $('phone-close-button'),
  phoneCash: $('phone-cash'),
  phoneLcdHeader: $('phone-lcd-header'),
  phoneLcdSignal: $('phone-lcd-signal'),
  phoneLcdBattery: $('phone-lcd-battery'),
  phoneLcdDistrict: $('phone-lcd-district'),
  phoneLcdVault: $('phone-lcd-vault'),
  phoneTabContacts: $('phone-tab-contacts'),
  phoneTabEmpire: $('phone-tab-empire'),
  phoneTabActivities: $('phone-tab-activities'),
  phoneTabStats: $('phone-tab-stats'),
  phoneContent: $('phone-content'),
  stereoBanner: $('stereo-banner'),
  stereoFreq: $('stereo-freq'),
  stereoStation: $('stereo-station'),
  stereoSegment: $('stereo-segment'),
  dynoTrialHud: $('dyno-trial-hud'),
  onboardingHint: $('onboarding-hint'),
  missionTargetBar: $('mission-target-bar'),
  missionTargetLabel: $('mission-target-label'),
  missionTargetFill: $('mission-target-fill'),
  selectRetroFilter: $('select-retro-filter'),
  selectVisualMood: $('select-visual-mood'),
  toggleAdaptiveScaling: $('toggle-adaptive-scaling'),
  selectHudTheme: $('select-hud-theme'),
  selectCrosshairStyle: $('select-crosshair-style'),
  selectSpeedUnit: $('select-speed-unit'),
  toggleWaypoints3d: $('toggle-waypoints-3d'),
  careerScreen: $('career-screen'),
  careerHeaderButton: $('career-header-button'),
  careerCash: $('career-cash'),
  careerTabCareer: $('career-tab-career'),
  careerTabStyle: $('career-tab-style'),
  careerTabSafehouse: $('career-tab-safehouse'),
  careerTabCloud: $('career-tab-cloud'),
  careerContent: $('career-content'),
  careerCloseButton: $('career-close-button'),
  exportSaveButton: $('export-save-button'),
  exportDiagButton: $('export-diag-button'),
};

const app = createApp(canvas, ui);
const dialogue = new DialogueSystem(ui);
dialogue.install();
const subtitleOverlay = new SubtitleOverlay(ui);
const focusManager = new MenuFocusManager();
focusManager.install();
const mapSystem = new MapSystem(ui.mapCanvas, app);
const settings = new SettingsSystem(ui, audio, app.renderer, app);
app.mapSystem = mapSystem;
app.settings = settings;
app.subtitleOverlay = subtitleOverlay;
app.focusManager = focusManager;

app.init().catch((err) => {
  console.error('Palm Mirage failed to initialize:', err);
  errorLog.push({ time: new Date().toISOString(), type: 'init', message: err?.message || String(err) });
  const loading = $('loading-screen');
  if (loading) {
    loading.innerHTML = '<div class="loading-emblem">!</div><span>3D INITIALIZATION FAILED</span><small style="letter-spacing:0;color:#b9c2cf">Try updating your browser or enabling hardware acceleration.</small>';
  }
});

window.__solaraDialogue = dialogue;
window.__solaraMap = mapSystem;
window.__solaraSettings = settings;
window.__solaraSubtitles = subtitleOverlay;

if (import.meta.env?.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
