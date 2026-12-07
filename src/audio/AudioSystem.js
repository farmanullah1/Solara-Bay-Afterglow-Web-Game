const ctx = new (window.AudioContext || window.webkitAudioContext)();
let started = false;

function ensureStarted() {
  if (!started) {
    ctx.resume();
    started = true;
  }
}

export class AudioSystem {
  constructor() {
    this.enabled = true;
    this.engineOsc = null;
    this.engineGain = null;
    this.sirenOsc1 = null;
    this.sirenOsc2 = null;
    this.sirenGain = null;
    this.sirenTone = 0;
    this.lastEngineSpeed = 0;
    this.screechOsc = null;
    this.screechGain = null;
  }

  start() {
    ensureStarted();
  }

  // Engine sound: pitch scales with vehicle speed
  setEngine(speed, active) {
    if (!this.enabled) return;
    ensureStarted();

    if (!this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineGain);
      this.engineGain.connect(ctx.destination);
      this.engineOsc.start();
    }

    if (active && Math.abs(speed) > 0.5) {
      const base = 110;
      const pitch = base + Math.abs(speed) * 12;
      this.engineOsc.frequency.setTargetAtTime(pitch, ctx.currentTime, 0.05);
      this.engineGain.gain.setTargetAtTime(Math.min(0.15, Math.abs(speed) * 0.012), ctx.currentTime, 0.05);
    } else {
      this.engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    }
  }

  stopEngine() {
    if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    }
  }

  // Siren sound: alternating high/low tones
  setSiren(active) {
    if (!this.enabled) return;
    ensureStarted();

    if (active) {
      if (!this.sirenOsc1) {
        this.sirenOsc1 = ctx.createOscillator();
        this.sirenOsc1.type = 'square';
        this.sirenOsc2 = ctx.createOscillator();
        this.sirenOsc2.type = 'square';
        this.sirenGain = ctx.createGain();
        this.sirenGain.gain.value = 0;
        this.sirenOsc1.connect(this.sirenGain);
        this.sirenOsc2.connect(this.sirenGain);
        this.sirenGain.connect(ctx.destination);
        this.sirenOsc1.start();
        this.sirenOsc2.start();
      }
      this.sirenGain.gain.setTargetAtTime(0.08, ctx.currentTime, 0.05);
    } else {
      if (this.sirenGain) {
        this.sirenGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      }
    }
  }

  updateSiren(dt) {
    if (!this.enabled || !this.sirenOsc1 || !this.sirenGain) return;
    if (this.sirenGain.gain.value < 0.01) return;

    const now = ctx.currentTime;
    this.sirenTone += dt;
    if (this.sirenTone > 0.35) {
      this.sirenTone = 0;
      const f1 = this.sirenOsc1.frequency.value === 800 ? 600 : 800;
      const f2 = this.sirenOsc2.frequency.value === 600 ? 800 : 600;
      this.sirenOsc1.frequency.setTargetAtTime(f1, now, 0.02);
      this.sirenOsc2.frequency.setTargetAtTime(f2, now, 0.02);
    }
  }

  // Collision sound: noise burst via buffer
  playImpact() {
    if (!this.enabled) return;
    ensureStarted();
    const bufferSize = ctx.sampleRate * 0.1;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.1;
    noise.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  // UI feedback beep
  playBeep(freq = 800, type = 'sine', duration = 0.1) {
    if (!this.enabled) return;
    ensureStarted();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  playHorn() {
    if (!this.enabled) return;
    ensureStarted();
    const now = ctx.currentTime;
    for (const freq of [392, 493.88]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  setTireScreech(active) {
    if (!this.enabled) return;
    ensureStarted();
    if (!this.screechOsc) {
      this.screechOsc = ctx.createOscillator();
      this.screechOsc.type = 'sawtooth';
      this.screechOsc.frequency.value = 920;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 4.5;
      this.screechGain = ctx.createGain();
      this.screechGain.gain.value = 0;
      this.screechOsc.connect(filter);
      filter.connect(this.screechGain);
      this.screechGain.connect(ctx.destination);
      this.screechOsc.start();
    }
    this.screechGain.gain.setTargetAtTime(active ? 0.045 : 0, ctx.currentTime, 0.04);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopEngine();
      this.setSiren(false);
      this.setTireScreech(false);
    }
  }
}

export const audio = new AudioSystem();
