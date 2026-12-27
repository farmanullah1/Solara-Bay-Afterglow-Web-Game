import { audio } from './AudioSystem.js';
import { eventBus } from '../app/EventBus.js';
import { readJsonPref, writeJsonPref } from '../persistence/SaveManager.js';
import {
  getMusic, getRadio, getAmbience, getPreset, getFootstepProfile, getReverbZone,
  audioCatalog, RADIO_STATION_LABELS,
} from '../data/audio/audio-catalog.js';

export const RADIO_FREQUENCIES = Object.freeze({
  none: 'OFF',
  'radio.wave-85': '85.5 FM',
  'radio.neon-drive': '93.7 FM',
  'radio.sunset-shred': '104.3 FM',
  'radio.mirage-beat': '98.1 FM',
  'radio.fuego-107': '107.7 FM',
  'radio.solara-fm': '85.5 FM',
  'radio.marina-waves': '107.7 FM',
  'radio.coastal-rock': '104.3 FM',
});

export function getRadioStationMeta(stationId = 'none') {
  const id = stationId || 'none';
  if (id === 'none') {
    return { stationId: 'none', label: 'OFF', frequency: 'OFF', segmentTitle: 'RADIO OFF' };
  }
  const def = getRadio(id);
  const label = RADIO_STATION_LABELS[id] || def?.name?.toUpperCase() || id.toUpperCase();
  const frequency = RADIO_FREQUENCIES[id] || 'FM';
  const segmentTitle = def?.dj ? `${def.dj} LIVE` : (def?.genre ? def.genre.toUpperCase() : '1985 BROADCAST');
  return { stationId: id, label, frequency, segmentTitle };
}

export const DJ_NEWS_COOLDOWN_MS = 45000;
const DJ_BY_STATION = Object.freeze({
  'radio.wave-85': 'DJ RICO',
  'radio.neon-drive': 'KAI VOLTAGE',
  'radio.sunset-shred': 'SKIP BLAZE',
  'radio.mirage-beat': 'VERA VOLT',
  'radio.fuego-107': 'DJ SOL',
});

export function selectDjNewsFlash(trigger, payload = {}, stationId = 'radio.wave-85') {
  const id = stationId && stationId !== 'none' ? stationId : 'radio.wave-85';
  const dj = DJ_BY_STATION[id] || 'DJ RICO';
  if (trigger === 'wanted:changed') {
    const level = Number(payload?.level || 0);
    if (level < 3) return null;
    if (level >= 5) {
      return {
        trigger,
        stationId: id,
        headline: 'BREAKING · CHOPPER DISPATCHED',
        text: `${dj}: Code five across Palm Mirage! Police Interceptor Chopper is sweeping the neon strip.`,
        duration: 5.4,
      };
    }
    return {
      trigger,
      stationId: id,
      headline: `TRAFFIC ALERT · ${level}-STAR CHASE`,
      text: `${dj}: Units converging near downtown—keep it off the boardwalk if you want clean fenders.`,
      duration: 4.8,
    };
  }
  if (trigger === 'mission:completed') {
    const reward = Number(payload?.reward || 0);
    const title = String(payload?.title || 'a midnight run').trim();
    return {
      trigger,
      stationId: id,
      headline: 'STREET WIRE · BIG SCORE',
      text: `${dj}: Word on Ocean Drive says someone just cleared ${title}${reward > 0 ? ` for $${reward}` : ''}.`,
      duration: 4.8,
    };
  }
  if (trigger === 'dyno:completed') {
    const sec = Number(payload?.timeSec || 0);
    const timeLabel = sec > 0 ? `${sec.toFixed(2)}s` : 'a blistering pass';
    return {
      trigger,
      stationId: id,
      headline: 'MARINA STRIP · NEW DYNO TIME',
      text: `${dj}: Sal’s Auto Works just clocked ${timeLabel} on the quarter-mile tarmac!`,
      duration: 4.5,
    };
  }
  return null;
}

const AudioCtx = typeof window !== 'undefined'
  ? (window.AudioContext || window.webkitAudioContext)
  : null;
const ctx = AudioCtx ? new AudioCtx() : null;

let started = false;
let gestureInstalled = false;

function installGestureUnlock() {
  if (gestureInstalled || typeof window === 'undefined' || !ctx) return;
  gestureInstalled = true;
  const unlock = () => {
    started = true;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true, passive: true });
  window.addEventListener('touchstart', unlock, { once: true, passive: true });
}
installGestureUnlock();

function ensureStarted() {
  if (!ctx) return false;
  if (!started) {
    // Respect browser autoplay gating: only resume on explicit start() or after user gesture
    return false;
  }
  if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    ctx.resume().catch(() => {});
  }
  return true;
}

function generateMelody(baseNote, style, length = 16) {
  const notes = [];
  const patterns = {
    'chill-wave': { scale: [0, 3, 5, 7, 10, 12, 10, 7], dur: 0.72, motif: [0, 2, 4, 3, 5, 2, 6, 1] },
    'synth-pop': { scale: [0, 2, 4, 7, 9, 12, 9, 7], dur: 0.28, motif: [0, 3, 2, 4, 5, 3, 6, 2] },
    'glam-metal': { scale: [0, 3, 5, 6, 7, 10, 12], dur: 0.22, motif: [0, 0, 2, 4, 3, 5, 4, 6] },
    'hip-hop': { scale: [0, 3, 5, 7, 10, 12], dur: 0.34, motif: [0, 0, 2, 3, 0, 4, 2, 1] },
    'latin-freestyle': { scale: [0, 1, 4, 5, 7, 8, 11, 12], dur: 0.24, motif: [0, 2, 4, 5, 4, 3, 2, 1] },
    'ambient': { scale: [0, 2, 5, 7, 9, 12], dur: 0.95, motif: [0, 2, 1, 4, 3, 5, 2, 0] },
    'rock': { scale: [0, 3, 5, 6, 7, 10, 12], dur: 0.28, motif: [0, 0, 2, 4, 3, 2, 5, 4] },
    'pursuit-pulse': { scale: [0, 3, 5, 6, 7, 10, 12], dur: 0.22, motif: [0, 4, 3, 5, 2, 6, 4, 1] },
    'synth-wave': { scale: [0, 3, 5, 7, 10, 12, 10, 7], dur: 0.42, motif: [0, 2, 3, 5, 4, 2, 6, 3] },
    'synthwave-electro': { scale: [0, 3, 7, 10, 12, 15, 12, 7], dur: 0.2, motif: [0, 1, 2, 3, 4, 3, 2, 5] },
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

function buildImpulseResponse(audioCtx, duration = 0.65, decay = 2.0) {
  if (!audioCtx || typeof audioCtx.createBuffer !== 'function') return null;
  const sr = audioCtx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sr * duration));
  const buffer = audioCtx.createBuffer(2, length, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}

const CANONICAL_BUS = (id) => (id === 'sfx' ? 'worldSfx' : id);

// FIXME(audio-assets): see agent.md §9 — Radio and music cues use procedural Web Audio synth stems rather than external licensed OGG/MP3 station tracks.
export class AudioManager {
  constructor() {
    this.enabled = true;
    this.paused = false;
    this.tabHidden = false;
    this.buses = {};
    this.masterGain = null;
    this.limiter = null;
    this.reverbConvolver = null;
    this.reverbWetGain = null;
    this.currentReverbZone = 'outdoor';

    this.musicSource = null;
    this.musicGain = null;
    this.musicOsc = null;
    this.musicTimer = null;
    this.musicMelody = [];
    this.musicNoteIndex = 0;
    this.musicNoteTime = 0;
    this.musicIntensity = 0; // 0 = calm, 0.5 = mission, 1.0 = pursuit

    this.radioSource = null;
    this.radioGain = null;
    this.radioOsc = null;
    this.radioBassOsc = null;
    this.radioBassGain = null;
    this.radioTimer = null;
    this.radioMelody = [];
    this.radioNoteIndex = 0;
    this.radioNoteTime = 0;
    this._radioCueTimer = 0;
    this._radioCueIndex = 0;
    this._bayouFrogCooldown = 3.0;

    this.ambienceSources = {}; // zoneId -> { osc, gain, panner, def, targetGain }
    this.listenerPos = { x: 0, y: 1.5, z: 0 };
    this.mix = {
      master: 1.0,
      music: 1.0,
      radio: 0.75,
      ambience: 1.0,
      worldSfx: 1.0,
      vehicle: 1.0,
      voice: 1.0,
      ui: 1.0,
    };
    this.mutedBuses = {
      master: false,
      music: false,
      radio: false,
      ambience: false,
      worldSfx: false,
      vehicle: false,
      voice: false,
      ui: false,
    };
    this.duckTargets = {};
    this.currentMusic = null;
    this.currentRadio = null;
    this._gullCooldown = 2.5;
    this._sirenCooldown = 7.0;
    this._onSubtitleCue = null;
    this._newsCooldownUntil = 0;
    this._newsUnsubs = [];
    this._newsBus = null;

    if (ctx && typeof ctx.createGain === 'function') {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 1.0;

      if (typeof ctx.createDynamicsCompressor === 'function') {
        this.limiter = ctx.createDynamicsCompressor();
        this.limiter.threshold.value = -6;
        this.limiter.knee.value = 10;
        this.limiter.ratio.value = 10;
        this.limiter.attack.value = 0.003;
        this.limiter.release.value = 0.14;
        this.masterGain.connect(this.limiter);
        this.limiter.connect(ctx.destination);
      } else {
        this.masterGain.connect(ctx.destination);
      }

      // Reverb bus for interiors and tunnels
      if (typeof ctx.createConvolver === 'function') {
        try {
          this.reverbConvolver = ctx.createConvolver();
          this.reverbWetGain = ctx.createGain();
          this.reverbWetGain.gain.value = getReverbZone('outdoor').wetGain;
          const ir = buildImpulseResponse(ctx, 0.75, 2.1);
          if (ir) this.reverbConvolver.buffer = ir;
          this.reverbConvolver.connect(this.reverbWetGain);
          this.reverbWetGain.connect(this.masterGain);
        } catch {
          this.reverbConvolver = null;
          this.reverbWetGain = null;
        }
      }

      for (const [id, def] of Object.entries(audioCatalog.buses)) {
        const gain = ctx.createGain();
        gain.gain.value = id === 'master' ? 1.0 : def.defaultVolume;
        if (id !== 'master') {
          gain.connect(this.masterGain);
        }
        this.buses[id] = { gain, def, volume: def.defaultVolume, muted: Boolean(def.muted) };
      }
      // Back-compat alias for 'sfx'
      this.buses.sfx = this.buses.worldSfx;
      audio.setMasterOutput(this.buses.vehicle?.gain || null, this.buses.worldSfx?.gain || null, this.buses.ui?.gain || null);
    }

    this._loadMix();
  }

  start() {
    started = true;
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
  }

  isUserGestureUnlocked() {
    return started;
  }

  setSubtitleListener(cb) {
    this._onSubtitleCue = typeof cb === 'function' ? cb : null;
  }

  triggerReactiveNews(trigger, payload = {}, onFlash = null, nowMs = Date.now()) {
    if (!this.currentRadio || this.currentRadio === 'none') return null;
    if (nowMs < this._newsCooldownUntil) return null;
    const flash = selectDjNewsFlash(trigger, payload, this.currentRadio);
    if (!flash) return null;
    this._newsCooldownUntil = nowMs + DJ_NEWS_COOLDOWN_MS;
    if (this._newsBus && typeof this._newsBus.emit === 'function') {
      this._newsBus.emit('radio:newsFlash', flash);
    }
    if (this._onSubtitleCue) {
      this._onSubtitleCue({
        speaker: DJ_BY_STATION[flash.stationId] || 'DJ RICO',
        text: flash.text,
        duration: flash.duration,
        source: 'radio',
        kind: 'news',
      });
    }
    if (typeof onFlash === 'function') onFlash(flash);
    return flash;
  }

  attachReactiveNewsListeners(bus = eventBus, onFlash = null) {
    this.disposeReactiveNewsListeners();
    if (!bus || typeof bus.on !== 'function') return;
    this._newsBus = bus;
    const triggers = ['wanted:changed', 'mission:completed', 'dyno:completed'];
    for (const trig of triggers) {
      const unsub = bus.on(trig, (payload) => {
        this.triggerReactiveNews(trig, payload, onFlash);
      });
      if (typeof unsub === 'function') this._newsUnsubs.push(unsub);
    }
  }

  disposeReactiveNewsListeners() {
    if (Array.isArray(this._newsUnsubs)) {
      for (const unsub of this._newsUnsubs) {
        try { unsub(); } catch { /* ignore cleanup error */ }
      }
      this._newsUnsubs = [];
    }
    this._newsBus = null;
  }

  _syncMasterPlaybackState() {
    const active = this.enabled && !this.paused && !this.tabHidden;
    if (ctx) {
      if (!active && ctx.state === 'running' && typeof ctx.suspend === 'function') {
        ctx.suspend().catch(() => {});
      } else if (active && started && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
    }
    if (this.masterGain && ctx) {
      const target = active && !this.mutedBuses.master ? this.mix.master : 0;
      if (typeof this.masterGain.gain.setTargetAtTime === 'function') {
        this.masterGain.gain.setTargetAtTime(target, ctx.currentTime || 0, 0.05);
      } else {
        this.masterGain.gain.value = target;
      }
    }
    audio.setPaused(this.paused || this.tabHidden || !this.enabled);
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    this._syncMasterPlaybackState();
  }

  setTabHidden(hidden) {
    this.tabHidden = Boolean(hidden);
    this._syncMasterPlaybackState();
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this._syncMasterPlaybackState();
    if (!this.enabled) {
      this.stopMusic();
      this.stopRadio();
      this.stopAllAmbience();
    }
  }

  // ---- Bus controls (8 independent buses) ----
  setBusVolume(busId, volume) {
    const id = CANONICAL_BUS(busId);
    const vol = Math.max(0, Math.min(1, Number.isFinite(Number(volume)) ? Number(volume) : 1));
    this.mix[id] = vol;
    if (id === 'master') {
      this._syncMasterPlaybackState();
      this._saveMix();
      return;
    }
    const bus = this.buses[id];
    if (bus && ctx) {
      bus.volume = vol;
      const effective = vol * (bus.muted ? 0 : 1);
      if (typeof bus.gain.gain.setTargetAtTime === 'function') {
        bus.gain.gain.setTargetAtTime(effective, ctx.currentTime || 0, 0.05);
      } else {
        bus.gain.gain.value = effective;
      }
    }
    if (id === 'vehicle') audio.setVehicleVolume(vol);
    this._saveMix();
  }

  setBusMute(busId, muted) {
    const id = CANONICAL_BUS(busId);
    const isMuted = Boolean(muted);
    this.mutedBuses[id] = isMuted;
    if (id === 'master') {
      this._syncMasterPlaybackState();
      this._saveMix();
      return;
    }
    const bus = this.buses[id];
    if (bus && ctx) {
      bus.muted = isMuted;
      const effective = bus.volume * (isMuted ? 0 : 1);
      if (typeof bus.gain.gain.setTargetAtTime === 'function') {
        bus.gain.gain.setTargetAtTime(effective, ctx.currentTime || 0, 0.05);
      } else {
        bus.gain.gain.value = effective;
      }
    }
    if (id === 'vehicle') audio.setVehicleMuted(isMuted);
    this._saveMix();
  }

  getBusVolume(busId) {
    const id = CANONICAL_BUS(busId);
    return id in this.mix ? this.mix[id] : 1;
  }

  isBusMuted(busId) {
    const id = CANONICAL_BUS(busId);
    return Boolean(this.mutedBuses[id]);
  }

  applyPreset(presetId) {
    const preset = getPreset(presetId);
    if (!preset) return;
    for (const [busId, vol] of Object.entries(preset)) {
      this.setBusVolume(busId, vol);
    }
    this._saveMix();
  }

  // ---- Reverb zones (outdoor / interior / tunnel) ----
  setReverbZone(zoneId = 'outdoor') {
    const def = getReverbZone(zoneId);
    this.currentReverbZone = def.id;
    if (this.reverbWetGain && ctx) {
      if (typeof this.reverbWetGain.gain.setTargetAtTime === 'function') {
        this.reverbWetGain.gain.setTargetAtTime(def.wetGain, ctx.currentTime || 0, 0.12);
      } else {
        this.reverbWetGain.gain.value = def.wetGain;
      }
    }
  }

  // ---- Ducking ----
  duck(busId, target, duration) {
    const id = CANONICAL_BUS(busId);
    const bus = this.buses[id];
    if (!bus) return;
    const start = bus.gain.gain.value;
    this.duckTargets[id] = { target: Math.max(0, Math.min(1, target)) * bus.volume, start, duration: Math.max(0.05, duration || 0.4), elapsed: 0 };
  }

  duckForVoice(duration = 3.2) {
    this.duck('music', 0.35, 0.35);
    this.duck('radio', 0.32, 0.35);
    this.duck('ambience', 0.55, 0.35);
    if (duration > 0.6) {
      this._voiceRestoreTimer = duration;
    }
  }

  duckForSfx() {
    this.duck('music', 0.4, 0.5);
    this.duck('radio', 0.5, 0.5);
    this.duck('ambience', 0.7, 0.5);
  }

  updateDucking(dt) {
    if (this._voiceRestoreTimer > 0) {
      this._voiceRestoreTimer -= dt;
      if (this._voiceRestoreTimer <= 0) {
        this.duck('music', 1.0, 0.65);
        this.duck('radio', 1.0, 0.65);
        this.duck('ambience', 1.0, 0.65);
      }
    }
    for (const [busId, dtk] of Object.entries(this.duckTargets)) {
      dtk.elapsed += dt;
      const t = Math.min(dtk.elapsed / dtk.duration, 1);
      const smooth = t * t * (3 - 2 * t);
      const val = dtk.start + (dtk.target - dtk.start) * smooth;
      const bus = this.buses[busId];
      if (bus && ctx) bus.gain.gain.setValueAtTime(val, ctx.currentTime || 0);
      if (t >= 1) delete this.duckTargets[busId];
    }
  }

  // ---- Positional 3D audio helper ----
  playSpatial3D(busId, position, {
    freq = 220,
    endFreq = null,
    type = 'triangle',
    duration = 0.14,
    volume = 0.12,
    noise = false,
    refDistance = 6,
    maxDistance = 58,
    sendReverb = true,
  } = {}) {
    if (!this.enabled || this.paused || this.tabHidden || !ensureStarted()) return false;
    const id = CANONICAL_BUS(busId);
    const bus = this.buses[id];
    if (!bus || bus.muted || bus.volume <= 0.001) return false;

    const px = position?.x ?? position?.[0] ?? this.listenerPos.x;
    const py = position?.y ?? position?.[1] ?? 1.2;
    const pz = position?.z ?? position?.[2] ?? this.listenerPos.z;
    const dx = px - this.listenerPos.x;
    const dz = pz - this.listenerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > maxDistance) return false;

    const now = ctx.currentTime || 0;
    const gainNode = ctx.createGain();
    const atten = Math.max(0.05, 1 - Math.max(0, dist - refDistance) / Math.max(1, maxDistance - refDistance));
    const finalVol = Math.min(0.32, volume * atten);
    gainNode.gain.setValueAtTime(Math.max(0.001, finalVol), now);
    gainNode.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    let outNode = gainNode;
    if (typeof window !== 'undefined' && typeof window.PannerNode !== 'undefined') {
      try {
        const panner = new window.PannerNode(ctx, {
          panningModel: 'equalpower',
          distanceModel: 'inverse',
          refDistance,
          maxDistance,
          rolloffFactor: 1.0,
        });
        panner.positionX.setValueAtTime(dx, now);
        panner.positionY.setValueAtTime(py - (this.listenerPos.y || 1.5), now);
        panner.positionZ.setValueAtTime(dz, now);
        gainNode.connect(panner);
        outNode = panner;
      } catch {
        outNode = gainNode;
      }
    }

    outNode.connect(bus.gain);
    if (sendReverb && this.reverbConvolver && this.currentReverbZone !== 'outdoor') {
      outNode.connect(this.reverbConvolver);
    }

    if (noise && typeof ctx.createBuffer === 'function') {
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * duration));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(gainNode);
      src.start(now);
    } else {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
      osc.connect(gainNode);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }
    return true;
  }

  // ---- Surface-aware footsteps ----
  playFootstep(surface = 'concrete', position = null, speedNorm = 0.6) {
    const profile = getFootstepProfile(surface);
    const scale = 0.55 + Math.min(1.0, Math.max(0.2, speedNorm)) * 0.55;
    const jitter = 0.92 + Math.random() * 0.16;
    const pos = position || this.listenerPos;
    this.playSpatial3D('worldSfx', pos, {
      freq: profile.baseFreq * jitter,
      endFreq: profile.baseFreq * 0.55,
      type: 'triangle',
      duration: profile.decay,
      volume: profile.toneGain * scale,
      noise: false,
      refDistance: 4,
      maxDistance: 24,
    });
    this.playSpatial3D('worldSfx', pos, {
      freq: profile.clickFreq,
      duration: profile.decay * 0.9,
      volume: profile.noiseGain * scale,
      noise: true,
      refDistance: 4,
      maxDistance: 24,
    });
  }

  // ---- Gunshots & Crowd voices ----
  playGunshot3D(weaponId, position, { suppressed = false } = {}) {
    const launcher = weaponId === 'weapon.launcher';
    const heavy = weaponId === 'weapon.marksman-rifle' || weaponId === 'weapon.shotgun' || launcher;
    const rapid = weaponId === 'weapon.compact-smg' || weaponId === 'weapon.assault-rifle';
    const baseFreq = launcher ? 78 : (heavy ? 125 : (rapid ? 215 : 175));
    const baseVol = launcher ? 0.30 : (heavy ? 0.22 : 0.16);
    this.playSpatial3D('worldSfx', position, {
      freq: suppressed ? baseFreq * 0.72 : baseFreq,
      endFreq: launcher ? 28 : (suppressed ? 62 : 48),
      type: suppressed ? 'triangle' : 'sawtooth',
      duration: suppressed ? 0.08 : (launcher ? 0.36 : (heavy ? 0.22 : 0.12)),
      volume: suppressed ? baseVol * 0.42 : baseVol,
      noise: !suppressed,
      refDistance: suppressed ? 6 : 10,
      maxDistance: suppressed ? 44 : 110,
    });
  }

  playVoiceCue(speaker, text, duration = 3.2, position = null) {
    this.duckForVoice(duration);
    if (this._onSubtitleCue && text) {
      this._onSubtitleCue({ speaker: speaker || 'CONTACT', text, duration, source: 'voice' });
    }
    return this.playSpatial3D('voice', position || this.listenerPos, {
      freq: 290,
      endFreq: 340,
      type: 'sine',
      duration: 0.11,
      volume: 0.08,
      refDistance: 8,
      maxDistance: 36,
    });
  }

  // ---- Music + Dynamic Chase/Mission Adaptation ----
  updateDynamicMusic(heatLevel = 0, missionActive = false) {
    const targetIntensity = heatLevel >= 2 ? 1.0 : (missionActive || heatLevel === 1 ? 0.55 : 0.0);
    this.musicIntensity = targetIntensity;
    if (!this.enabled || !started) return;

    if (heatLevel >= 2 && (!this.currentMusic || this.currentMusic.id !== 'music.afterglow-pursuit')) {
      this.playMusic('music.afterglow-pursuit');
    } else if (heatLevel === 0 && this.currentMusic && this.currentMusic.id === 'music.afterglow-pursuit') {
      this.playMusic(missionActive ? 'music.solara-main' : 'music.night-drive');
    }
  }

  playMusic(trackId) {
    if (!this.enabled) return;
    const def = getMusic(trackId);
    if (!def) return;
    this.stopMusic();
    this.currentMusic = def;
    this.musicMelody = generateMelody(def.baseNote, def.style);
    this.musicNoteIndex = 0;
    this.musicNoteTime = 0;
    if (ensureStarted()) {
      this._startMusicOsc();
    }
  }

  stopMusic() {
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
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
    if (!this.enabled || !this.currentMusic || !ctx || !ensureStarted()) return;
    this.musicOsc = ctx.createOscillator();
    this.musicOsc.type = this.currentMusic.style === 'chill-wave' ? 'sine' : (this.currentMusic.style === 'pursuit-pulse' ? 'sawtooth' : 'triangle');
    this.musicGain = ctx.createGain();
    const bus = this.buses.music;
    const busVol = bus ? bus.volume * (bus.muted ? 0 : 1) : 1;
    this.musicGain.gain.value = this.currentMusic.volume * busVol;
    this.musicOsc.connect(this.musicGain);
    if (bus) this.musicGain.connect(bus.gain);
    this.musicOsc.start();
    this._scheduleMusicNote();
  }

  _scheduleMusicNote() {
    if (!this.musicOsc || !this.enabled || !ctx) return;
    if (this.paused || this.tabHidden) {
      this.musicTimer = setTimeout(() => this._scheduleMusicNote(), 180);
      return;
    }
    const now = ctx.currentTime || 0;
    if (this.musicNoteIndex >= this.musicMelody.length) {
      this.musicNoteIndex = 0;
    }
    const note = this.musicMelody[this.musicNoteIndex];
    if (!note) return;
    const tempoBoost = 1 + this.musicIntensity * 0.14;
    const dur = note.duration / tempoBoost;
    const start = Math.max(now, note.startTime);
    const busVol = this.buses.music ? this.buses.music.volume : 1;
    this.musicOsc.frequency.setValueAtTime(note.freq, start);
    this.musicOsc.frequency.setValueAtTime(note.freq, start + dur * 0.9);
    this.musicGain.gain.setValueAtTime(Math.max(0.002, this.currentMusic.volume * busVol), start);
    this.musicGain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    this.musicNoteIndex++;
    this.musicNoteTime = start + dur;
    this.musicTimer = setTimeout(() => this._scheduleMusicNote(), Math.max(60, (dur - 0.08) * 1000));
  }

  setMusicVolume(volume) {
    this.setBusVolume('music', volume);
  }

  // ---- Radio + Subtitled DJ Cues ----
  playRadio(stationId) {
    const def = getRadio(stationId);
    if (!def) return;
    const meta = getRadioStationMeta(stationId);
    eventBus.emit('radio:changed', meta);
    if (!this.enabled) return;
    this.stopRadio();
    this.currentRadio = def;
    this.radioMelody = generateMelody(def.baseNote, def.genre, 16);
    this.radioNoteIndex = 0;
    this.radioNoteTime = 0;
    this._radioCueTimer = 1.2;
    if (ensureStarted()) {
      this._startRadioOsc();
    }
  }

  stopRadio() {
    if (this.radioTimer) {
      clearTimeout(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.radioOsc) {
      try { this.radioOsc.stop(); } catch {}
      this.radioOsc = null;
    }
    if (this.radioBassOsc) {
      try { this.radioBassOsc.stop(); } catch {}
      this.radioBassOsc = null;
    }
    if (this.radioGain) {
      this.radioGain.disconnect();
      this.radioGain = null;
    }
    if (this.radioBassGain) {
      this.radioBassGain.disconnect();
      this.radioBassGain = null;
    }
    this.radioSource = null;
    this.currentRadio = null;
    this.radioMelody = [];
    this.radioNoteIndex = 0;
    this.radioNoteTime = 0;
  }

  _startRadioOsc() {
    if (!this.enabled || !this.currentRadio || !ctx || !ensureStarted()) return;
    this.radioOsc = ctx.createOscillator();
    const g = this.currentRadio.genre;
    this.radioOsc.type = g === 'ambient'
      ? 'sine'
      : ((g === 'rock' || g === 'glam-metal' || g === 'synthwave-electro') ? 'sawtooth' : 'triangle');
    this.radioGain = ctx.createGain();
    const bus = this.buses.radio;
    const busVol = bus ? bus.volume * (bus.muted ? 0 : 1) : 1;
    this.radioGain.gain.value = this.currentRadio.volume * busVol;
    this.radioOsc.connect(this.radioGain);
    if (bus) this.radioGain.connect(bus.gain);
    this.radioOsc.start();

    // Bass groove oscillator
    this.radioBassOsc = ctx.createOscillator();
    this.radioBassOsc.type = g === 'hip-hop' ? 'square' : 'sawtooth';
    this.radioBassGain = ctx.createGain();
    this.radioBassGain.gain.value = this.currentRadio.volume * busVol * 0.48;
    this.radioBassOsc.connect(this.radioBassGain);
    if (bus) this.radioBassGain.connect(bus.gain);
    this.radioBassOsc.start();

    this._scheduleRadioNote();
  }

  _scheduleRadioNote() {
    if (!this.radioOsc || !this.enabled || !ctx) return;
    if (this.paused || this.tabHidden) {
      this.radioTimer = setTimeout(() => this._scheduleRadioNote(), 180);
      return;
    }
    const now = ctx.currentTime || 0;
    if (this.radioNoteIndex >= this.radioMelody.length) {
      this.radioNoteIndex = 0;
    }
    const note = this.radioMelody[this.radioNoteIndex];
    if (!note) return;
    const start = Math.max(now, note.startTime);
    const busVol = this.buses.radio ? this.buses.radio.volume : 1;
    this.radioOsc.frequency.setValueAtTime(note.freq, start);
    this.radioOsc.frequency.setValueAtTime(note.freq, start + note.duration * 0.85);
    this.radioGain.gain.setValueAtTime(Math.max(0.002, this.currentRadio.volume * busVol), start);
    this.radioGain.gain.exponentialRampToValueAtTime(0.001, start + note.duration);

    if (this.radioBassOsc && this.radioBassGain) {
      const bassRoot = this.currentRadio.bassNote || (this.currentRadio.baseNote * 0.25);
      const bassFreq = this.radioNoteIndex % 4 === 2 ? bassRoot * 1.5 : bassRoot;
      this.radioBassOsc.frequency.setValueAtTime(bassFreq, start);
      this.radioBassGain.gain.setValueAtTime(Math.max(0.002, this.currentRadio.volume * busVol * 0.45), start);
      this.radioBassGain.gain.exponentialRampToValueAtTime(0.001, start + note.duration * 0.88);
    }

    this.radioNoteIndex++;
    this.radioTimer = setTimeout(() => this._scheduleRadioNote(), Math.max(60, (note.duration - 0.06) * 1000));
  }

  setRadioVolume(volume) {
    this.setBusVolume('radio', volume);
  }

  setRadioStation(stationId) {
    if (stationId === 'none' || stationId === null) {
      this.stopRadio();
      this.currentRadio = null;
      eventBus.emit('radio:changed', getRadioStationMeta('none'));
      return;
    }
    this.playRadio(stationId);
  }

  // ---- Ambience (district + time of day + waterfront gulls/distant sirens) ----
  playAmbience(zoneId) {
    if (!this.enabled || !ctx || !ensureStarted()) return;
    const def = getAmbience(zoneId);
    if (!def || this.ambienceSources[zoneId]) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = def.freq || 92;
    const gain = ctx.createGain();
    const hasPanner = typeof window !== 'undefined' && typeof window.PannerNode !== 'undefined';
    let panner = null;
    if (hasPanner) {
      try {
        panner = new window.PannerNode(ctx);
        panner.positionX.setValueAtTime(def.position[0], ctx.currentTime || 0);
        panner.positionY.setValueAtTime(0, ctx.currentTime || 0);
        panner.positionZ.setValueAtTime(def.position[2], ctx.currentTime || 0);
        panner.panningModel = 'equalpower';
        panner.distanceModel = 'inverse';
        panner.refDistance = def.radius * 0.3;
        panner.maxDistance = def.radius;
        panner.rolloffFactor = 1;
      } catch {
        panner = null;
      }
    }
    const bus = this.buses.ambience;
    const busVol = bus ? bus.volume * (bus.muted ? 0 : 1) : 1;
    gain.gain.value = def.volume * busVol * 0.35;
    osc.connect(gain);
    if (panner && bus) {
      gain.connect(panner);
      panner.connect(bus.gain);
    } else if (bus) {
      gain.connect(bus.gain);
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

  updateAmbientEnvironment(districtName = '', dayTime = 0.5, dt = 0.016) {
    if (!this.enabled || this.paused || this.tabHidden || !started) return;
    const nearCoast = this.listenerPos.x < -75 || /MARINA|CORAL|MIRAGE/i.test(districtName);
    const inBayou = /BAYOU/i.test(districtName) || (this.listenerPos.x >= 74 && this.listenerPos.z >= 14 && this.listenerPos.z <= 74);
    const isNight = dayTime < 0.25 || dayTime > 0.78;

    if (!this.ambienceSources['ambience.traffic-hum']) {
      this.playAmbience('ambience.traffic-hum');
    }
    if (nearCoast && !this.ambienceSources['ambience.marina-night']) {
      this.playAmbience('ambience.marina-night');
    } else if (!nearCoast && this.ambienceSources['ambience.marina-night']) {
      this.stopAmbience('ambience.marina-night');
    }
    if (inBayou && !this.ambienceSources['ambience.bayou-swamp']) {
      this.playAmbience('ambience.bayou-swamp');
    } else if (!inBayou && this.ambienceSources['ambience.bayou-swamp']) {
      this.stopAmbience('ambience.bayou-swamp');
    }

    // Periodic bayou cricket / bullfrog calls
    if (inBayou) {
      this._bayouFrogCooldown -= dt;
      if (this._bayouFrogCooldown <= 0) {
        this._bayouFrogCooldown = 4 + Math.random() * 5;
        this.playSpatial3D('ambience', { x: 99 + (Math.random() - 0.5) * 18, y: 0.4, z: 43 + (Math.random() - 0.5) * 18 }, {
          freq: 145 + Math.random() * 45,
          endFreq: 95,
          type: 'sawtooth',
          duration: 0.22,
          volume: 0.04,
          refDistance: 6,
          maxDistance: 48,
        });
      }
    }

    // Periodic seagull cries along coast/waterfront during daytime
    if (nearCoast && !isNight) {
      this._gullCooldown -= dt;
      if (this._gullCooldown <= 0) {
        this._gullCooldown = 7 + Math.random() * 8;
        this.playSpatial3D('ambience', { x: -136, y: 12, z: this.listenerPos.z + (Math.random() - 0.5) * 35 }, {
          freq: 1280 + Math.random() * 180,
          endFreq: 960,
          type: 'triangle',
          duration: 0.26,
          volume: 0.032,
          refDistance: 12,
          maxDistance: 95,
        });
      }
    }

    // Periodic distant city sirens at dusk/night
    if (isNight || /DOWNTOWN|HEIGHTS/i.test(districtName)) {
      this._sirenCooldown -= dt;
      if (this._sirenCooldown <= 0) {
        this._sirenCooldown = 14 + Math.random() * 14;
        this.playSpatial3D('ambience', { x: 65, y: 3, z: -55 }, {
          freq: 640,
          endFreq: 490,
          type: 'sine',
          duration: 0.9,
          volume: 0.025,
          refDistance: 25,
          maxDistance: 170,
        });
      }
    }

    // Periodic timed radio DJ banter & satirical 1985 commercial breaks with music ducking + captions
    if (this.currentRadio && Array.isArray(this.currentRadio.cues) && this.currentRadio.cues.length > 0 && this._onSubtitleCue) {
      this._radioCueTimer -= dt;
      if (this._radioCueTimer <= 0) {
        const cue = this.currentRadio.cues[this._radioCueIndex % this.currentRadio.cues.length];
        this._radioCueIndex++;
        this._radioCueTimer = 16;
        if (cue.kind === 'commercial') {
          this.duck('radio', 0.45, Math.min(2.8, cue.duration || 4.0));
          audio.playBeep(740, 'triangle', 0.09);
        } else {
          this.duck('radio', 0.65, Math.min(2.4, cue.duration || 3.5));
        }
        this._onSubtitleCue({
          speaker: cue.speaker,
          text: cue.text,
          duration: cue.duration,
          source: 'radio',
          kind: cue.kind || 'banter',
        });
      }
    }
  }

  // ---- Spatial listener ----
  setListenerPosition(x, z, y = 1.5) {
    this.listenerPos = { x, y, z };
    for (const src of Object.values(this.ambienceSources)) {
      if (!src.panner || !ctx) continue;
      const dx = src.def.position[0] - x;
      const dz = src.def.position[2] - z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const att = Math.max(0, 1 - dist / src.def.radius);
      const busVol = this.buses.ambience ? this.buses.ambience.volume * (this.buses.ambience.muted ? 0 : 1) : 1;
      src.gain.gain.setTargetAtTime(src.def.volume * att * busVol, ctx.currentTime || 0, 0.1);
      src.panner.positionX.setValueAtTime(dx, ctx.currentTime || 0);
      src.panner.positionZ.setValueAtTime(dz, ctx.currentTime || 0);
    }
  }

  // ---- Save/Load ----
  exportMixState() {
    return {
      mix: { ...this.mix },
      muted: { ...this.mutedBuses },
    };
  }

  applySavedMixState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (saved.mix && typeof saved.mix === 'object') {
      for (const [k, v] of Object.entries(saved.mix)) {
        this.setBusVolume(k, v);
      }
    }
    if (saved.muted && typeof saved.muted === 'object') {
      for (const [k, m] of Object.entries(saved.muted)) {
        this.setBusMute(k, Boolean(m));
      }
    }
  }

  _saveMix() {
    writeJsonPref('solara-bay-audio-mix-v1', this.exportMixState());
  }

  _loadMix() {
    const parsed = readJsonPref('solara-bay-audio-mix-v1', null);
    if (parsed && parsed.mix) {
      this.applySavedMixState(parsed);
    } else if (parsed && typeof parsed === 'object') {
      for (const [busId, vol] of Object.entries(parsed)) {
        this.setBusVolume(busId, vol);
      }
    }
  }

  getMix() { return { ...this.mix }; }
  getCurrentMusic() { return this.currentMusic; }
  getCurrentRadio() { return this.currentRadio; }
  isMusicPlaying() { return !!this.currentMusic; }
  isRadioPlaying() { return !!this.currentRadio; }
}

export const audioManager = new AudioManager();
