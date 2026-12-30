const AudioCtx = typeof window !== 'undefined'
  ? (window.AudioContext || window.webkitAudioContext)
  : null;
const ctx = AudioCtx ? new AudioCtx() : null;
let started = false;

function ensureStarted() {
  if (!ctx || !started) return false;
  if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    ctx.resume().catch(() => {});
  }
  return true;
}

export class AudioSystem {
  constructor() {
    this.enabled = true;
    this.paused = false;
    this.vehicleBus = ctx && typeof ctx.createGain === 'function' ? ctx.createGain() : null;
    this.sfxBus = ctx && typeof ctx.createGain === 'function' ? ctx.createGain() : null;
    this.uiBus = ctx && typeof ctx.createGain === 'function' ? ctx.createGain() : null;
    this.vehicleVolume = 1.0;
    this.vehicleMuted = false;
    if (this.vehicleBus && ctx) {
      this.vehicleBus.gain.value = 1.0;
      this.vehicleBus.connect(ctx.destination);
    }
    if (this.sfxBus && ctx) {
      this.sfxBus.gain.value = 1.0;
      this.sfxBus.connect(ctx.destination);
    }
    if (this.uiBus && ctx) {
      this.uiBus.gain.value = 1.0;
      this.uiBus.connect(ctx.destination);
    }

    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineHarmonicOsc = null;
    this.engineFilter = null;
    this.engineTurboOsc = null;
    this.engineTurboGain = null;
    this.engineGain = null;
    this._lastGear = 1;
    this._shiftDropTimer = 0;
    this.sirenOsc1 = null;
    this.sirenOsc2 = null;
    this.sirenGain = null;
    this.sirenTone = 0;
    this.sirenMode = 'wail';
    this.rotorOsc = null;
    this.rotorGain = null;
    this.rotorPhase = 0;
    this.lastEngineSpeed = 0;
    this.lastEnginePitch = 110;
    this.screechOsc = null;
    this.screechGain = null;
  }

  start() {
    started = true;
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
  }

  setMasterOutput(vehicleGain = null, sfxGain = null, uiGain = null) {
    if (!ctx) return;
    if (this.vehicleBus && vehicleGain) {
      try { this.vehicleBus.disconnect(); this.vehicleBus.connect(vehicleGain); } catch {}
    }
    if (this.sfxBus && sfxGain) {
      try { this.sfxBus.disconnect(); this.sfxBus.connect(sfxGain); } catch {}
    }
    if (this.uiBus && uiGain) {
      try { this.uiBus.disconnect(); this.uiBus.connect(uiGain); } catch {}
    }
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    this._syncVehicleBus();
    if (this.paused) {
      this.stopEngine();
      this.setSiren(false);
      this.setChopperRotor(false);
      this.setTireScreech(false);
    }
  }

  _getVehicleOut() {
    return this.vehicleBus || (ctx ? ctx.destination : null);
  }

  _getUiOut() {
    return this.uiBus || (ctx ? ctx.destination : null);
  }

  _syncVehicleBus() {
    if (!this.vehicleBus) return;
    const effective = this.enabled && !this.paused && !this.vehicleMuted ? this.vehicleVolume : 0;
    if (ctx && typeof this.vehicleBus.gain.setTargetAtTime === 'function') {
      this.vehicleBus.gain.setTargetAtTime(effective, ctx.currentTime || 0, 0.04);
    }
    this.vehicleBus.gain.value = effective;
  }

  setVehicleVolume(volume) {
    const v = Number(volume);
    this.vehicleVolume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1.0;
    this._syncVehicleBus();
  }

  getVehicleVolume() {
    return this.vehicleVolume;
  }

  setVehicleMuted(muted) {
    this.vehicleMuted = Boolean(muted);
    this._syncVehicleBus();
  }

  isVehicleMuted() {
    return this.vehicleMuted;
  }

  // Engine sound: multi-harmonic pitch scales with normalized RPM, gear shift drop, and turbo level
  setEngine(speed, active, rpm = null, pitchScale = 1.0, opts = {}) {
    if (!this.enabled || this.paused || !ctx || !ensureStarted()) return;

    if (!this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc = ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineHarmonicOsc = ctx.createOscillator();
      this.engineHarmonicOsc.type = 'sawtooth';
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;

      if (typeof ctx.createBiquadFilter === 'function') {
        this.engineFilter = ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.value = 620;
        this.engineFilter.Q.value = 1.8;
        this.engineOsc.connect(this.engineFilter);
        this.engineSubOsc.connect(this.engineFilter);
        this.engineHarmonicOsc.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
      } else {
        this.engineOsc.connect(this.engineGain);
        this.engineSubOsc.connect(this.engineGain);
        this.engineHarmonicOsc.connect(this.engineGain);
      }

      this.engineTurboOsc = ctx.createOscillator();
      this.engineTurboOsc.type = 'sine';
      this.engineTurboGain = ctx.createGain();
      this.engineTurboGain.gain.value = 0;
      this.engineTurboOsc.connect(this.engineTurboGain);
      this.engineTurboGain.connect(this._getVehicleOut());

      this.engineGain.connect(this._getVehicleOut());
      this.engineOsc.start();
      this.engineSubOsc.start();
      this.engineHarmonicOsc.start();
      this.engineTurboOsc.start();
    }

    const gear = Number(opts?.gear) || Math.max(1, Math.min(6, 1 + Math.floor(Math.abs(speed) / 9)));
    if (gear > this._lastGear) this._shiftDropTimer = 0.14;
    this._lastGear = gear;
    if (this._shiftDropTimer > 0) this._shiftDropTimer = Math.max(0, this._shiftDropTimer - 0.016);

    const h = computeEngineHarmonics({
      speed,
      rpm,
      gear,
      pitchScale,
      boosting: Boolean(opts?.boosting),
      turboLevel: Number(opts?.turboLevel) || 0,
      shiftDrop: this._shiftDropTimer > 0 ? this._shiftDropTimer / 0.14 : 0,
    });

    const now = ctx.currentTime || 0;
    if (active && (Math.abs(speed) > 0.25 || (rpm !== null && rpm > 0.1))) {
      this.lastEngineSpeed = Math.abs(speed);
      this.lastEnginePitch = h.fundamentalHz;
      this.engineOsc.frequency.setTargetAtTime(h.fundamentalHz, now, 0.045);
      this.engineSubOsc.frequency.setTargetAtTime(h.subHz, now, 0.045);
      this.engineHarmonicOsc?.frequency?.setTargetAtTime?.(h.harmonicHz, now, 0.045);
      this.engineFilter?.frequency?.setTargetAtTime?.(h.filterCutoffHz, now, 0.05);
      this.engineGain.gain.setTargetAtTime(h.gain, now, 0.045);
      this.engineTurboOsc?.frequency?.setTargetAtTime?.(h.turboWhineHz, now, 0.05);
      this.engineTurboGain?.gain?.setTargetAtTime?.(h.turboGain, now, 0.05);
    } else {
      this.lastEnginePitch = 0;
      this.engineGain.gain.setTargetAtTime(0, now, 0.1);
      this.engineTurboGain?.gain?.setTargetAtTime?.(0, now, 0.1);
    }
  }

  stopEngine() {
    if (this.engineGain && ctx) {
      this.engineGain.gain.setTargetAtTime(0, ctx.currentTime || 0, 0.1);
    }
    if (this.engineTurboGain && ctx) {
      this.engineTurboGain.gain.setTargetAtTime(0, ctx.currentTime || 0, 0.08);
    }
  }

  // Siren sound: alternating high/low tones with Doppler & distance-based wail/yelp
  setSiren(active) {
    if (!this.enabled || !ctx) return;
    if (active && (this.paused || !ensureStarted())) return;

    if (active) {
      if (!this.sirenOsc1) {
        this.sirenOsc1 = ctx.createOscillator();
        this.sirenOsc1.type = 'square';
        this.sirenOsc2 = ctx.createOscillator();
        this.sirenOsc2.type = 'sawtooth';
        this.sirenGain = ctx.createGain();
        this.sirenGain.gain.value = 0;
        this.sirenOsc1.connect(this.sirenGain);
        this.sirenOsc2.connect(this.sirenGain);
        this.sirenGain.connect(this._getVehicleOut());
        this.sirenOsc1.start();
        this.sirenOsc2.start();
      }
      this.sirenGain.gain.setTargetAtTime(0.068, ctx.currentTime || 0, 0.05);
    } else if (this.sirenGain) {
      this.sirenGain.gain.setTargetAtTime(0, ctx.currentTime || 0, 0.1);
    }
  }

  updateSiren(dt, opts = {}) {
    if (!this.enabled || this.paused || !ctx || !this.sirenOsc1 || !this.sirenGain) return;
    if (this.sirenGain.gain.value < 0.005) return;

    const now = ctx.currentTime || 0;
    this.sirenTone += dt;
    const doppler = computeSirenDoppler({
      distance: opts?.distance ?? 24,
      closingSpeed: opts?.closingSpeed ?? 0,
      wantedLevel: opts?.wantedLevel ?? 1,
      timeSec: this.sirenTone,
    });
    this.sirenMode = doppler.mode;
    this.sirenOsc1.frequency.setTargetAtTime(doppler.freqHz, now, 0.025);
    this.sirenOsc2.frequency.setTargetAtTime(doppler.freqHz * 1.18, now, 0.025);
    this.sirenGain.gain.setTargetAtTime(doppler.gain, now, 0.06);
  }

  setChopperRotor(active, distance = 35) {
    if (!this.enabled || !ctx) return;
    if (active && (this.paused || !ensureStarted())) return;
    if (active) {
      if (!this.rotorOsc) {
        this.rotorOsc = ctx.createOscillator();
        this.rotorOsc.type = 'triangle';
        this.rotorOsc.frequency.value = 34;
        this.rotorGain = ctx.createGain();
        this.rotorGain.gain.value = 0;
        this.rotorOsc.connect(this.rotorGain);
        this.rotorGain.connect(this._getVehicleOut());
        this.rotorOsc.start();
      }
      const distNorm = Math.max(0.15, Math.min(1, 1 - Number(distance) / 95));
      this._rotorBaseGain = 0.022 + distNorm * 0.055;
    } else if (this.rotorGain) {
      this._rotorBaseGain = 0;
      this.rotorGain.gain.setTargetAtTime(0, ctx.currentTime || 0, 0.14);
    }
  }

  updateChopperRotor(dt) {
    if (!this.enabled || this.paused || !ctx || !this.rotorOsc || !this.rotorGain) return;
    if (!this._rotorBaseGain) return;
    this.rotorPhase += dt * 11.5;
    const chop = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(this.rotorPhase), 2);
    const now = ctx.currentTime || 0;
    this.rotorOsc.frequency.setTargetAtTime(29 + chop * 11, now, 0.02);
    this.rotorGain.gain.setTargetAtTime(this._rotorBaseGain * chop, now, 0.025);
  }

  playModRev() {
    if (!this.enabled || this.paused || !ctx || !ensureStarted()) return;
    const now = ctx.currentTime || 0;
    const out = this._getVehicleOut();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.38);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    if (typeof ctx.createBiquadFilter === 'function') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(1250, now + 0.16);
      lp.frequency.exponentialRampToValueAtTime(460, now + 0.38);
      osc.connect(lp);
      lp.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  // Collision sound: noise burst via buffer (routed via vehicleBus)
  playImpact() {
    if (!this.enabled || this.paused || !ctx || typeof ctx.createBuffer !== 'function' || !ensureStarted()) return;
    const bufferSize = Math.max(1, Math.floor((ctx.sampleRate || 44100) * 0.1));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate || 44100);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.1;
    noise.connect(gain);
    gain.connect(this._getVehicleOut());
    noise.start();
  }

  // UI feedback beep (routed via uiBus)
  playBeep(freq = 800, type = 'sine', duration = 0.1) {
    if (!this.enabled || !ctx || !ensureStarted()) return;
    const now = ctx.currentTime || 0;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this._getUiOut());
    osc.start();
    osc.stop(now + duration);
  }

  playHorn(toneId = 'stock') {
    if (!this.enabled || this.paused || !ctx || !ensureStarted()) return;
    const now = ctx.currentTime || 0;
    const out = this._getVehicleOut();
    if (toneId === 'air-horn') {
      // Punchy dual-harmonic bay air horn blast
      for (const freq of [185, 233.08, 370]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.048, now);
        gain.gain.setValueAtTime(0.048, now + 0.28);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.45);
      }
      return;
    }
    if (toneId === 'coastal-chime') {
      // Bright 1985 resort arpeggio horn
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = now + i * 0.085;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.25);
      });
      return;
    }
    if (toneId === 'synth-bass') {
      // Retro Miami Vice synth pitch-drop horn
      for (const freq of [146.83, 293.66]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq * 1.15, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.34);
        gain.gain.setValueAtTime(0.042, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.39);
      }
      return;
    }
    for (const freq of [392, 493.88]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  setTireScreech(active, intensity = 1.0) {
    if (!this.enabled || !ctx) return;
    if (active && (this.paused || !ensureStarted())) return;
    if (!this.screechOsc) {
      if (!active) return;
      this.screechOsc = ctx.createOscillator();
      this.screechOsc.type = 'sawtooth';
      this.screechOsc.frequency.value = 920;
      this.screechGain = ctx.createGain();
      this.screechGain.gain.value = 0;
      if (typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 4.5;
        this.screechOsc.connect(filter);
        filter.connect(this.screechGain);
      } else {
        this.screechOsc.connect(this.screechGain);
      }
      this.screechGain.connect(this._getVehicleOut());
      this.screechOsc.start();
    }
    const lvl = active ? 0.045 * Math.max(0.25, Math.min(1.4, intensity)) : 0;
    this.screechGain.gain.setTargetAtTime(lvl, ctx.currentTime || 0, 0.04);
  }

  playThunder() {
    if (!this.enabled || this.paused || !ctx || !ensureStarted()) return;
    if (typeof ctx.createBuffer !== 'function' || typeof ctx.createBufferSource !== 'function') return;
    const now = ctx.currentTime || 0;
    const duration = 2.1;
    const sampleRate = ctx.sampleRate || 22050;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    if (typeof ctx.createBiquadFilter === 'function') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(65, now + duration);
      src.connect(filter);
      filter.connect(gain);
    } else {
      src.connect(gain);
    }
    gain.connect(this.sfxBus || ctx.destination);
    src.start(now + 0.18);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this._syncVehicleBus();
    if (!this.enabled) {
      this.stopEngine();
      this.setSiren(false);
      this.setChopperRotor(false);
      this.setTireScreech(false);
      this.stopAmbientSoundscape();
    }
  }

  setAmbienceVolume(volume) {
    const v = Number(volume);
    this.ambienceVolume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1.0;
  }

  _ensureAmbientBeds() {
    if (!ctx || this._ambientReady || !ensureStarted()) return false;
    if (typeof ctx.createBuffer !== 'function' || typeof ctx.createBufferSource !== 'function') return false;
    try {
      // Shared 2s filtered noise buffer for surf / bayou air
      const sampleRate = ctx.sampleRate || 22050;
      const len = Math.floor(sampleRate * 2.0);
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.03 * w) / 1.03;
        data[i] = last * 3.0;
      }
      const surfSrc = ctx.createBufferSource();
      surfSrc.buffer = buf;
      surfSrc.loop = true;
      const surfGain = ctx.createGain();
      surfGain.gain.value = 0;
      if (typeof ctx.createBiquadFilter === 'function') {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 340;
        surfSrc.connect(lp);
        lp.connect(surfGain);
      } else {
        surfSrc.connect(surfGain);
      }
      surfGain.connect(ctx.destination);
      surfSrc.start();

      // Subtle high cricket trill oscillator for Gator Mist Bayou at dusk/night
      const cricketOsc = ctx.createOscillator();
      cricketOsc.type = 'sine';
      cricketOsc.frequency.value = 4150;
      const cricketGain = ctx.createGain();
      cricketGain.gain.value = 0;
      cricketOsc.connect(cricketGain);
      cricketGain.connect(ctx.destination);
      cricketOsc.start();

      // Adaptive low pursuit pulse bass bed
      const pursuitOsc = ctx.createOscillator();
      pursuitOsc.type = 'sawtooth';
      pursuitOsc.frequency.value = 55;
      const pursuitGain = ctx.createGain();
      pursuitGain.gain.value = 0;
      if (typeof ctx.createBiquadFilter === 'function') {
        const lp2 = ctx.createBiquadFilter();
        lp2.type = 'lowpass';
        lp2.frequency.value = 180;
        pursuitOsc.connect(lp2);
        lp2.connect(pursuitGain);
      } else {
        pursuitOsc.connect(pursuitGain);
      }
      pursuitGain.connect(ctx.destination);
      pursuitOsc.start();

      this._surfGain = surfGain;
      this._cricketGain = cricketGain;
      this._pursuitGain = pursuitGain;
      this._pursuitOsc = pursuitOsc;
      this._ambientReady = true;
      return true;
    } catch {
      return false;
    }
  }

  updateAmbientSoundscape(opts = {}) {
    const mix = computeAmbientMix(opts);
    this._lastAmbientMix = mix;
    if (!this.enabled || this.paused || !ctx || !this._ensureAmbientBeds()) return mix;
    const vol = Number.isFinite(this.ambienceVolume) ? this.ambienceVolume : 1.0;
    const now = ctx.currentTime || 0;
    const pulseWave = 0.5 + 0.5 * Math.sin(now * (opts.wantedLevel >= 4 ? 7.5 : 4.6));
    const cricketPulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(now * 16), 2);
    this._surfGain?.gain?.setTargetAtTime?.(mix.surf * 0.08 * vol, now, 0.25);
    this._cricketGain?.gain?.setTargetAtTime?.(mix.crickets * 0.008 * cricketPulse * vol, now, 0.15);
    this._pursuitGain?.gain?.setTargetAtTime?.(mix.pursuitPulse * 0.032 * (0.65 + 0.35 * pulseWave) * vol, now, 0.18);
    if (this._pursuitOsc?.frequency?.setTargetAtTime) {
      const f = opts.wantedLevel >= 4 ? 61.7 : 55;
      this._pursuitOsc.frequency.setTargetAtTime(f, now, 0.2);
    }
    return mix;
  }

  stopAmbientSoundscape() {
    if (!this._ambientReady || !ctx) return;
    const now = ctx.currentTime || 0;
    this._surfGain?.gain?.setTargetAtTime?.(0, now, 0.15);
    this._cricketGain?.gain?.setTargetAtTime?.(0, now, 0.15);
    this._pursuitGain?.gain?.setTargetAtTime?.(0, now, 0.15);
  }
}

export function computeEngineHarmonics({
  speed = 0,
  rpm = null,
  gear = 1,
  pitchScale = 1.0,
  boosting = false,
  turboLevel = 0,
  shiftDrop = 0,
} = {}) {
  const absSpd = Math.abs(Number(speed) || 0);
  const scale = Number(pitchScale) || 1.0;
  const g = Math.max(1, Math.min(6, Math.round(Number(gear) || 1)));
  const normRpm = rpm !== null && Number.isFinite(rpm)
    ? Math.max(0.08, Math.min(1.0, Number(rpm)))
    : Math.min(1.0, absSpd / 42);
  const drop = Math.max(0, Math.min(1, Number(shiftDrop) || 0));
  const boostAdd = boosting ? 28 : 0;
  const base = 66 * scale;
  const fundamentalHz = Math.max(
    42,
    (base + normRpm * 168 * scale + absSpd * 1.15 + g * 4.5 + boostAdd) * (1 - drop * 0.16),
  );
  const turboActive = Math.max(0, Math.min(3, Number(turboLevel) || 0));
  return {
    fundamentalHz: Number(fundamentalHz.toFixed(2)),
    subHz: Number((fundamentalHz * 0.5).toFixed(2)),
    harmonicHz: Number((fundamentalHz * 1.498).toFixed(2)),
    filterCutoffHz: Number((340 + normRpm * 980 + (boosting ? 320 : 0) + turboActive * 95).toFixed(1)),
    gain: Number(Math.min(0.165, 0.028 + normRpm * 0.105 + (boosting ? 0.025 : 0)).toFixed(4)),
    shiftDrop: drop,
    turboWhineHz: Number((620 + normRpm * 1450 + turboActive * 180 + (boosting ? 380 : 0)).toFixed(1)),
    turboGain: turboActive > 0 || boosting
      ? Number(Math.min(0.036, (0.008 * turboActive + (boosting ? 0.014 : 0)) * normRpm).toFixed(4))
      : 0,
  };
}

export function computeSirenDoppler({ distance = 24, closingSpeed = 0, wantedLevel = 1, timeSec = 0 } = {}) {
  const dist = Math.max(2, Number(distance) || 24);
  const level = Math.max(0, Math.min(5, Math.round(Number(wantedLevel) || 0)));
  if (level <= 0) return { mode: 'off', freqHz: 0, gain: 0, cycleHz: 0 };
  const closeYelp = dist < 24 || level >= 4;
  const mode = closeYelp ? 'yelp' : 'wail';
  const cycleHz = closeYelp ? 3.2 : 0.72;
  const wave = 0.5 + 0.5 * Math.sin(Number(timeSec) * Math.PI * 2 * cycleHz);
  const baseFreq = closeYelp ? 680 + wave * 420 : 580 + wave * 340;
  // Classic simplified acoustic Doppler shift clamped safely
  const clampedClosing = Math.max(-45, Math.min(45, Number(closingSpeed) || 0));
  const dopplerFactor = Math.max(0.86, Math.min(1.16, 340 / (340 - clampedClosing)));
  const distAtten = Math.max(0.14, Math.min(1, 1 - Math.max(0, dist - 8) / 85));
  return {
    mode,
    freqHz: Number((baseFreq * dopplerFactor).toFixed(1)),
    gain: Number((0.02 + distAtten * 0.056).toFixed(4)),
    cycleHz,
  };
}

export function computeAmbientMix({ district = '', wetness = 0, dayFactor = 0.5, wantedLevel = 0, speedRatio = 0 } = {}) {
  const name = String(district || '').toUpperCase();
  const coastal = name.includes('MARINA') || name.includes('OCEAN') || name.includes('CORAL') || name.includes('BEACH');
  const bayou = name.includes('BAYOU') || name.includes('GATOR');
  const city = name.includes('DOWNTOWN') || name.includes('HAVANA') || name.includes('ESTATE');
  const nightWeight = Math.max(0, Math.min(1, 1 - Number(dayFactor ?? 0.5)));
  const wet = Math.max(0, Math.min(1, Number(wetness) || 0));
  const heat = Math.max(0, Math.min(5, Number(wantedLevel) || 0));
  const spd = Math.max(0, Math.min(1, Number(speedRatio) || 0));

  return {
    surf: Math.min(1, (coastal ? 0.72 : 0.16) + wet * 0.32),
    crickets: Math.min(1, (bayou ? 0.85 : 0.12) * (0.4 + nightWeight * 0.75) * (1 - wet * 0.5)),
    distantSirens: Math.min(1, (city ? 0.35 : 0.1) * (0.35 + nightWeight * 0.65) + (heat > 0 ? 0.45 : 0)),
    cityHum: Math.min(1, (city ? 0.65 : 0.22) * (0.45 + nightWeight * 0.45) + spd * 0.12),
    pursuitPulse: heat > 0 ? Math.min(1, 0.25 + heat * 0.15 + spd * 0.12) : 0,
  };
}

export const audio = new AudioSystem();
