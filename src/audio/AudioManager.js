import { audio } from './AudioSystem.js';
import {
  getMusic, getRadio, getAmbience, getBus, getPreset,
  audioCatalog,
} from '../data/audio/audio-catalog.js';

const ctx = new (window.AudioContext || window.webkitAudioContext)();

let started = false;
function ensureStarted() {
  if (!started) {
    ctx.resume();
    started = true;
  }
}

// Original procedural melody generator: returns an array of {freq, duration, startTime}
function generateMelody(baseNote, style, length = 16) {
  const notes = [];
  const patterns = {
    'chill-wave': { scale: [0, 3, 5, 7, 10, 12, 10, 7], dur: 0.72, motif: [0, 2, 4, 3, 5, 2, 6, 1] },
    'synth-pop': { scale: [0, 2, 4, 7, 9, 12, 9, 7], dur: 0.34, motif: [0, 3, 2, 4, 5, 3, 6, 2] },
    'ambient': { scale: [0, 2, 5, 7, 9, 12], dur: 0.95, motif: [0, 2, 1, 4, 3, 5, 2, 0] },
    'rock': { scale: [0, 3, 5, 6, 7, 10, 12], dur: 0.28, motif: [0, 0, 2, 4, 3, 2, 5, 4] },
  };
  const cfg = patterns[style] || patterns['synth-pop'];
  let time = 0;
  for (let i = 0; i < length; i++) {
    const idx = cfg.motif[i % cfg.motif.length];
    const octaveShift = (Math.floor(i / cfg.motif.length) % 2) * 12;
    const degree = cfg.scale[idx % cfg.scale.length] + octaveShift;
    const freq = baseNote * Math.pow(2, degree / 12);
    notes.push({ freq, duration: cfg.dur, startTime: time });
    time += cfg.dur;
  }
  return notes;
}

export class AudioManager {
  constructor() {
    this.enabled = true;
    this.buses = {};
    this.masterGain = null;
    this.musicSource = null;
    this.musicGain = null;
    this.musicOsc = null;
    this.musicMelody = [];
    this.musicNoteIndex = 0;
    this.musicNoteTime = 0;
    this.radioSource = null;
    this.radioGain = null;
    this.radioOsc = null;
    this.radioMelody = [];
    this.radioNoteIndex = 0;
    this.radioNoteTime = 0;
    this.ambienceSources = {}; // zoneId -> {osc, gain, panner, def}
    this.listenerPos = { x: 0, z: 0 };
    this.mix = { music: 1.0, radio: 0.75, ambience: 1.0, sfx: 1.0, vehicle: 1.0, ui: 1.0 };
    this.duckTargets = {}; // busId -> {target, start, duration, elapsed}
    this.currentMusic = null;
    this.currentRadio = null;

    // Initialize buses
    for (const [id, def] of Object.entries(audioCatalog.buses)) {
      const gain = ctx.createGain();
      gain.gain.value = def.defaultVolume;
      gain.connect(ctx.destination);
      this.buses[id] = { gain, def, volume: def.defaultVolume, muted: def.muted };
    }

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 1.0;
    this.masterGain.connect(ctx.destination);

    // Re-route all bus gains through master
    for (const bus of Object.values(this.buses)) {
      bus.gain.disconnect();
      bus.gain.connect(this.masterGain);
    }

    this._loadMix();
  }

  start() {
    ensureStarted();
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.masterGain.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.1);
    if (!enabled) {
      this.stopMusic();
      this.stopRadio();
      this.stopAllAmbience();
    }
  }

  // ---- Bus controls ----
  setBusVolume(busId, volume) {
    const bus = this.buses[busId];
    if (!bus) return;
    bus.volume = Math.max(0, Math.min(1, volume));
    bus.gain.gain.setTargetAtTime(bus.volume * (bus.muted ? 0 : 1), ctx.currentTime, 0.05);
    this.mix[busId] = bus.volume;
    if (busId === 'vehicle') audio.setVehicleVolume(bus.volume);
    this._saveMix();
  }

  setBusMute(busId, muted) {
    const bus = this.buses[busId];
    if (!bus) return;
    bus.muted = muted;
    bus.gain.gain.setTargetAtTime(bus.volume * (muted ? 0 : 1), ctx.currentTime, 0.05);
    if (busId === 'vehicle') audio.setVehicleMuted(muted);
    this._saveMix();
  }

  getBusVolume(busId) {
    const bus = this.buses[busId];
    return bus ? bus.volume : 1;
  }

  isBusMuted(busId) {
    const bus = this.buses[busId];
    return bus ? bus.muted : false;
  }

  applyPreset(presetId) {
    const preset = getPreset(presetId);
    if (!preset) return;
    for (const [busId, vol] of Object.entries(preset)) {
      this.setBusVolume(busId, vol);
    }
    this._saveMix();
  }

  // ---- Ducking ----
  duck(busId, target, duration) {
    const bus = this.buses[busId];
    if (!bus) return;
    const start = bus.gain.gain.value;
    this.duckTargets[busId] = { target, start, duration, elapsed: 0 };
  }

  updateDucking(dt) {
    for (const [busId, dtk] of Object.entries(this.duckTargets)) {
      dtk.elapsed += dt;
      const t = Math.min(dtk.elapsed / dtk.duration, 1);
      // Smooth step
      const smooth = t * t * (3 - 2 * t);
      const val = dtk.start + (dtk.target - dtk.start) * smooth;
      const bus = this.buses[busId];
      if (bus) bus.gain.gain.setValueAtTime(val, ctx.currentTime);
      if (t >= 1) delete this.duckTargets[busId];
    }
  }

  // ---- Music ----
  playMusic(trackId) {
    if (!this.enabled) return;
    const def = getMusic(trackId);
    if (!def) return;
    this.stopMusic();
    this.currentMusic = def;
    this.musicMelody = generateMelody(def.baseNote, def.style);
    this.musicNoteIndex = 0;
    this.musicNoteTime = 0;
    this._startMusicOsc();
  }

  stopMusic() {
    if (this.musicOsc) {
      try { this.musicOsc.stop(); } catch {}
      this.musicOsc = null;
    }
    if (this.musicGain) {
      this.musicGain.disconnect();
      this.musicGain = null;
    }
    this.musicSource = null;
    this.currentMusic = null;
    this.musicMelody = [];
    this.musicNoteIndex = 0;
    this.musicNoteTime = 0;
  }

  _startMusicOsc() {
    if (!this.enabled || !this.currentMusic) return;
    ensureStarted();
    this.musicOsc = ctx.createOscillator();
    this.musicOsc.type = this.currentMusic.style === 'chill-wave' ? 'sine' : 'triangle';
    this.musicGain = ctx.createGain();
    const busVol = this.buses.music.volume * (this.buses.music.muted ? 0 : 1);
    this.musicGain.gain.value = this.currentMusic.volume * busVol;
    this.musicOsc.connect(this.musicGain);
    this.musicGain.connect(this.buses.music.gain);
    this.musicOsc.start();
    this._scheduleMusicNote();
  }

  _scheduleMusicNote() {
    if (!this.musicOsc || !this.enabled) return;
    const now = ctx.currentTime;
    if (this.musicNoteIndex >= this.musicMelody.length) {
      this.musicNoteIndex = 0; // loop
    }
    const note = this.musicMelody[this.musicNoteIndex];
    if (!note) return;
    const start = Math.max(now, note.startTime);
    this.musicOsc.frequency.setValueAtTime(note.freq, start);
    this.musicOsc.frequency.setValueAtTime(note.freq, start + note.duration * 0.9);
    this.musicGain.gain.setValueAtTime(Math.max(0.002, this.currentMusic.volume * this.buses.music.volume), start);
    this.musicGain.gain.exponentialRampToValueAtTime(0.001, start + note.duration);
    this.musicNoteIndex++;
    this.musicNoteTime = start + note.duration;
    // Schedule next
    setTimeout(() => this._scheduleMusicNote(), Math.max(60, (note.duration - 0.08) * 1000));
  }

  setMusicVolume(volume) {
    this.setBusVolume('music', volume);
  }

  // ---- Radio ----
  playRadio(stationId) {
    if (!this.enabled) return;
    const def = getRadio(stationId);
    if (!def) return;
    this.stopRadio();
    this.currentRadio = def;
    this.radioMelody = generateMelody(def.baseNote, def.genre, 16);
    this.radioNoteIndex = 0;
    this.radioNoteTime = 0;
    this._startRadioOsc();
  }

  stopRadio() {
    if (this.radioOsc) {
      try { this.radioOsc.stop(); } catch {}
      this.radioOsc = null;
    }
    if (this.radioGain) {
      this.radioGain.disconnect();
      this.radioGain = null;
    }
    this.radioSource = null;
    this.currentRadio = null;
    this.radioMelody = [];
    this.radioNoteIndex = 0;
    this.radioNoteTime = 0;
  }

  _startRadioOsc() {
    if (!this.enabled || !this.currentRadio) return;
    ensureStarted();
    this.radioOsc = ctx.createOscillator();
    this.radioOsc.type = this.currentRadio.genre === 'ambient' ? 'sine' : (this.currentRadio.genre === 'rock' ? 'sawtooth' : 'triangle');
    this.radioGain = ctx.createGain();
    const busVol = this.buses.radio.volume * (this.buses.radio.muted ? 0 : 1);
    this.radioGain.gain.value = this.currentRadio.volume * busVol;
    this.radioOsc.connect(this.radioGain);
    this.radioGain.connect(this.buses.radio.gain);
    this.radioOsc.start();
    this._scheduleRadioNote();
  }

  _scheduleRadioNote() {
    if (!this.radioOsc || !this.enabled) return;
    const now = ctx.currentTime;
    if (this.radioNoteIndex >= this.radioMelody.length) {
      this.radioNoteIndex = 0;
    }
    const note = this.radioMelody[this.radioNoteIndex];
    if (!note) return;
    const start = Math.max(now, note.startTime);
    this.radioOsc.frequency.setValueAtTime(note.freq, start);
    this.radioOsc.frequency.setValueAtTime(note.freq, start + note.duration * 0.85);
    this.radioGain.gain.setValueAtTime(Math.max(0.002, this.currentRadio.volume * this.buses.radio.volume), start);
    this.radioGain.gain.exponentialRampToValueAtTime(0.001, start + note.duration);
    this.radioNoteIndex++;
    setTimeout(() => this._scheduleRadioNote(), Math.max(60, (note.duration - 0.06) * 1000));
  }

  setRadioVolume(volume) {
    this.setBusVolume('radio', volume);
  }

  setRadioStation(stationId) {
    if (stationId === 'none' || stationId === null) {
      this.stopRadio();
      this.currentRadio = null;
      return;
    }
    this.playRadio(stationId);
  }

  // ---- Ambience ----
  playAmbience(zoneId) {
    if (!this.enabled) return;
    const def = getAmbience(zoneId);
    if (!def) return;
    this.stopAmbience(zoneId);
    ensureStarted();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const gain = ctx.createGain();
    const hasPanner = typeof window.PannerNode !== 'undefined';
    let panner = null;
    if (hasPanner) {
      panner = new window.PannerNode(ctx);
      panner.positionX.setValueAtTime(def.position[0], ctx.currentTime);
      panner.positionY.setValueAtTime(0, ctx.currentTime);
      panner.positionZ.setValueAtTime(def.position[2], ctx.currentTime);
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = def.radius * 0.3;
      panner.maxDistance = def.radius;
      panner.rolloffFactor = 1;
    }
    const busVol = this.buses.ambience.volume * (this.buses.ambience.muted ? 0 : 1);
    gain.gain.value = def.volume * busVol;
    osc.connect(gain);
    if (panner) {
      gain.connect(panner);
      panner.connect(this.buses.ambience.gain);
    } else {
      gain.connect(this.buses.ambience.gain);
    }
    osc.start();
    this.ambienceSources[zoneId] = { osc, gain, panner, def, active: true };
  }

  stopAmbience(zoneId) {
    const src = this.ambienceSources[zoneId];
    if (!src) return;
    try { src.osc.stop(); } catch {}
    src.gain.disconnect();
    if (src.panner) {
      try { src.panner.disconnect(); } catch {}
    }
    delete this.ambienceSources[zoneId];
  }

  stopAllAmbience() {
    for (const zoneId of Object.keys(this.ambienceSources)) {
      this.stopAmbience(zoneId);
    }
  }

  setAmbienceVolume(volume) {
    this.setBusVolume('ambience', volume);
  }

  // ---- Spatial listener ----
  setListenerPosition(x, z) {
    this.listenerPos = { x, z };
    // Update ambience panner positions relative to listener
    for (const [zoneId, src] of Object.entries(this.ambienceSources)) {
      if (!src.panner) continue;
      const dx = src.def.position[0] - x;
      const dz = src.def.position[2] - z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      // Attenuate gain by distance
      const att = Math.max(0, 1 - dist / src.def.radius);
      src.gain.gain.setTargetAtTime(src.def.volume * att * this.buses.ambience.volume, ctx.currentTime, 0.1);
      src.panner.positionX.setValueAtTime(dx, ctx.currentTime);
      src.panner.positionZ.setValueAtTime(dz, ctx.currentTime);
    }
  }

  // ---- SFX ducking helper ----
  duckForSfx() {
    this.duck('music', 0.4, 0.5);
    this.duck('radio', 0.5, 0.5);
    this.duck('ambience', 0.7, 0.5);
  }

  // ---- Save/Load ----
  _saveMix() {
    try {
      localStorage.setItem('solara-bay-audio-mix-v1', JSON.stringify(this.mix));
    } catch {}
  }

  _loadMix() {
    try {
      const raw = localStorage.getItem('solara-bay-audio-mix-v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        this.mix = { ...this.mix, ...parsed };
        for (const [busId, vol] of Object.entries(this.mix)) {
          this.setBusVolume(busId, vol);
        }
      }
    } catch {}
  }

  getMix() { return { ...this.mix }; }
  getCurrentMusic() { return this.currentMusic; }
  getCurrentRadio() { return this.currentRadio; }
  isMusicPlaying() { return !!this.currentMusic; }
  isRadioPlaying() { return !!this.currentRadio; }
}

export const audioManager = new AudioManager();
