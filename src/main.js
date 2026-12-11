import './style.css';
import { createApp } from './app/GameApp.js';
import { DialogueSystem } from './ui/Dialogue.js';
import { MapSystem } from './ui/map/MapSystem.js';
import { SettingsSystem } from './ui/settings/SettingsSystem.js';
import { audio } from './audio/AudioSystem.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game-canvas');
const minimap = $('minimap');

const ui = {
  loading: $('loading-screen'),
  start: $('start-screen'),
  pause: $('pause-screen'),
  complete: $('mission-complete'),
  startButton: $('start-button'),
  pauseButton: $('pause-button'),
  resumeButton: $('resume-button'),
  saveButton: $('save-button'),
  continueButton: $('continue-button'),
  missionTitle: $('mission-title'),
  missionCopy: $('mission-copy'),
  missionProgress: $('mission-progress-bar'),
  missionCount: $('mission-count'),
  cash: $('cash-value'),
  health: $('health-fill'),
  healthValue: $('health-value'),
  wanted: $('wanted-row'),
  vehicleState: $('vehicle-state'),
  speed: $('speed-value'),
  prompt: $('interaction-prompt'),
  interiorFade: $('interior-fade'),
  toast: $('toast'),
  clock: $('clock-readout'),
  district: $('district-label'),
  mapDistrict: $('map-district'),
  fps: $('fps-counter'),
  completionCopy: $('completion-copy'),
  minimap,
  dialogueBox: $('dialogue-box'),
  dialogueSpeaker: $('dialogue-speaker'),
  dialogueText: $('dialogue-text'),
  dialogueContinue: $('dialogue-continue'),
  mapScreen: $('map-screen'),
  mapCanvas: $('map-canvas'),
  mapCloseButton: $('map-close-button'),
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
  sliderVolumeMaster: $('slider-volume-master'),
  settingVolumeMaster: $('setting-volume-master'),
  sliderVolumeSfx: $('slider-volume-sfx'),
  settingVolumeSfx: $('setting-volume-sfx'),
  sliderVolumeVehicle: $('slider-volume-vehicle'),
  settingVolumeVehicle: $('setting-volume-vehicle'),
  toggleMuteVehicle: $('toggle-mute-vehicle'),
  sliderVolumeRadio: $('slider-volume-radio'),
  settingVolumeRadio: $('setting-volume-radio'),
  toggleSubtitles: $('toggle-subtitles'),
  toggleHighContrast: $('toggle-high-contrast'),
  toggleReducedMotion: $('toggle-reduced-motion'),
  sliderUiScale: $('slider-ui-scale'),
  settingUiScale: $('setting-ui-scale'),
  sliderCamSensitivity: $('slider-cam-sensitivity'),
  settingCamSensitivity: $('setting-cam-sensitivity'),
  sliderAimSensitivity: $('slider-aim-sensitivity'),
  settingAimSensitivity: $('setting-aim-sensitivity'),
  toggleCamInvertY: $('toggle-cam-invert-y'),
  sliderCamShake: $('slider-cam-shake'),
  settingCamShake: $('setting-cam-shake'),
  sliderCamVehicleDist: $('slider-cam-vehicle-dist'),
  settingCamVehicleDist: $('setting-cam-vehicle-dist'),
  sliderVisualIntensity: $('slider-visual-intensity'),
  settingVisualIntensity: $('setting-visual-intensity'),
  selectMusicTrack: $('select-music-track'),
  selectRadioStation: $('select-radio-station'),
  lawBadge: $('law-badge'),
  radioBadge: $('radio-badge'),
  crosshair: $('crosshair'),
  crosshairReloadFill: $('crosshair-reload-fill'),
  combatFeedback: $('combat-feedback'),
  damageNumbers: $('damage-numbers'),
  weaponValue: $('weapon-value'),
  boostFill: $('boost-fill'),
  gearValue: $('gear-value'),
  shopScreen: $('shop-screen'),
  shopItems: $('shop-items'),
  shopCash: $('shop-cash'),
  shopCloseButton: $('shop-close-button'),
  exportSaveButton: $('export-save-button'),
  exportDiagButton: $('export-diag-button'),
};

const app = createApp(canvas, ui);
const dialogue = new DialogueSystem(ui);
dialogue.install();
const mapSystem = new MapSystem(ui.mapCanvas, app);
const settings = new SettingsSystem(ui, audio, app.renderer, app);
app.mapSystem = mapSystem;
app.settings = settings;

app.init().catch((err) => {
  console.error('Solara Bay failed to initialize:', err);
  const loading = $('loading-screen');
  if (loading) {
    loading.innerHTML = '<div class="loading-emblem">!</div><span>3D INITIALIZATION FAILED</span><small style="letter-spacing:0;color:#b9c2cf">Try updating your browser or enabling hardware acceleration.</small>';
  }
});

// Expose systems for GameApp to use
window.__solaraDialogue = dialogue;
window.__solaraMap = mapSystem;
window.__solaraSettings = settings;
