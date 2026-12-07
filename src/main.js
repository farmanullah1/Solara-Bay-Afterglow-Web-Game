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
  sliderPixelRatio: $('slider-pixel-ratio'),
  settingPixelRatio: $('setting-pixel-ratio'),
  toggleShadows: $('toggle-shadows'),
  selectPostProcessing: $('select-post-processing'),
  toggleBloom: $('toggle-bloom'),
  toggleSsao: $('toggle-ssao'),
  toggleFilmGrain: $('toggle-film-grain'),
  toggleChroma: $('toggle-chroma'),
  sliderVolumeMaster: $('slider-volume-master'),
  settingVolumeMaster: $('setting-volume-master'),
  sliderVolumeSfx: $('slider-volume-sfx'),
  settingVolumeSfx: $('setting-volume-sfx'),
  toggleSubtitles: $('toggle-subtitles'),
  toggleHighContrast: $('toggle-high-contrast'),
  toggleReducedMotion: $('toggle-reduced-motion'),
  sliderUiScale: $('slider-ui-scale'),
  settingUiScale: $('setting-ui-scale'),
  selectMusicTrack: $('select-music-track'),
  selectRadioStation: $('select-radio-station'),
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
