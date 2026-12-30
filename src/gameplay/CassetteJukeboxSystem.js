import { CASSETTE_TAPES } from './CassetteHuntSystem.js';
import { readJsonPref, writeJsonPref } from '../persistence/SaveManager.js';

const STORAGE_KEY = 'palm-mirage-jukebox-v1';

export const TAPE_TRACK_PROFILES = Object.freeze({
  'tape.strip-01': { bpm: 112, baseFreq: 110, scale: [0, 3, 7, 10, 12], mood: 'Sunset Synth' },
  'tape.marina-02': { bpm: 98, baseFreq: 98, scale: [0, 5, 7, 10, 12], mood: 'Marina Dub' },
  'tape.downtown-03': { bpm: 124, baseFreq: 130.8, scale: [0, 3, 5, 7, 10], mood: 'Electro Pulse' },
  'tape.causeway-04': { bpm: 118, baseFreq: 123.5, scale: [0, 2, 7, 9, 12], mood: 'Palm Electro' },
  'tape.airport-05': { bpm: 128, baseFreq: 146.8, scale: [0, 3, 7, 10, 14], mood: 'Turbo Wave' },
  'tape.bayou-06': { bpm: 92, baseFreq: 87.3, scale: [0, 3, 5, 8, 12], mood: 'Bayou Chill' },
  'tape.lighthouse-07': { bpm: 104, baseFreq: 103.8, scale: [0, 4, 7, 11, 12], mood: 'Headland Echo' },
  'tape.arcade-08': { bpm: 136, baseFreq: 164.8, scale: [0, 3, 7, 10, 12], mood: 'Arcade Finale' },
});

/**
 * Cassette Deck Jukebox player for unlocked 1985 bay cassette tapes.
 * Supports track select, shuffle, repeat, live elapsed counter, and lightweight
 * procedural Web Audio playback (gracefully silent in headless environments).
 */
export class CassetteJukeboxSystem {
  constructor() {
    this.playing = false;
    this.shuffle = false;
    this.repeat = true;
    this.currentTapeId = null;
    this.elapsedSec = 0;
    this.volume = 0.45;
    this._stepAcc = 0;
    this._stepIdx = 0;
    this._audioCtx = null;
    this._load();
  }

  _load() {
    try {
      const p = readJsonPref(STORAGE_KEY, null);
      if (!p || typeof p !== 'object') return;
      this.shuffle = Boolean(p.shuffle);
      this.repeat = p.repeat !== false;
      if (typeof p.currentTapeId === 'string') this.currentTapeId = p.currentTapeId;
    } catch {}
  }

  _save() {
    try {
      writeJsonPref(STORAGE_KEY, {
        shuffle: this.shuffle,
        repeat: this.repeat,
        currentTapeId: this.currentTapeId,
      });
    } catch {}
  }

  getUnlockedTapes(cassetteHunt = null) {
    const collected = cassetteHunt?.collected;
    if (!collected || typeof collected.has !== 'function') {
      return [CASSETTE_TAPES[0]]; // Always offer Tape 01 starter side so deck works out of the box
    }
    const list = CASSETTE_TAPES.filter((t) => collected.has(t.id));
    return list.length > 0 ? list : [CASSETTE_TAPES[0]];
  }

  play(tapeId = null, cassetteHunt = null) {
    const unlocked = this.getUnlockedTapes(cassetteHunt);
    const chosen = tapeId ? unlocked.find((t) => t.id === tapeId) : (unlocked.find((t) => t.id === this.currentTapeId) || unlocked[0]);
    if (!chosen) return null;
    this.currentTapeId = chosen.id;
    this.playing = true;
    this.elapsedSec = 0;
    this._stepAcc = 0;
    this._stepIdx = 0;
    this._save();
    return chosen;
  }

  pause() {
    this.playing = false;
  }

  togglePlay(cassetteHunt = null) {
    if (this.playing) {
      this.pause();
      return false;
    }
    this.play(this.currentTapeId, cassetteHunt);
    return true;
  }

  next(cassetteHunt = null) {
    const unlocked = this.getUnlockedTapes(cassetteHunt);
    if (!unlocked.length) return null;
    if (this.shuffle && unlocked.length > 1) {
      const others = unlocked.filter((t) => t.id !== this.currentTapeId);
      return this.play(others[Math.floor(Math.random() * others.length)].id, cassetteHunt);
    }
    const idx = unlocked.findIndex((t) => t.id === this.currentTapeId);
    const nextIdx = (idx + 1) % unlocked.length;
    if (nextIdx === 0 && !this.repeat && idx >= 0) {
      this.pause();
      return null;
    }
    return this.play(unlocked[nextIdx].id, cassetteHunt);
  }

  setShuffle(val) {
    this.shuffle = Boolean(val);
    this._save();
  }

  setRepeat(val) {
    this.repeat = Boolean(val);
    this._save();
  }

  update(dt = 0.016) {
    if (!this.playing || !this.currentTapeId) return;
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    this.elapsedSec += safeDt;
    const profile = TAPE_TRACK_PROFILES[this.currentTapeId] || TAPE_TRACK_PROFILES['tape.strip-01'];
    const stepLen = 60 / profile.bpm / 2;
    this._stepAcc += safeDt;
    if (this._stepAcc >= stepLen) {
      this._stepAcc -= stepLen;
      this._triggerNote(profile, this._stepIdx++);
    }
  }

  _triggerNote(profile, step) {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!this._audioCtx) this._audioCtx = new AudioCtx();
      if (this._audioCtx.state === 'suspended') return;
      const now = this._audioCtx.currentTime;
      const osc = this._audioCtx.createOscillator();
      const gain = this._audioCtx.createGain();
      const semitones = profile.scale[step % profile.scale.length];
      osc.type = step % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(profile.baseFreq * Math.pow(2, semitones / 12), now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045 * this.volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(this._audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch {}
  }

  getSnapshot(cassetteHunt = null) {
    const unlocked = this.getUnlockedTapes(cassetteHunt);
    const current = CASSETTE_TAPES.find((t) => t.id === this.currentTapeId) || unlocked[0];
    return {
      playing: this.playing,
      shuffle: this.shuffle,
      repeat: this.repeat,
      current,
      elapsedSec: Math.round(this.elapsedSec),
      unlockedCount: unlocked.length,
      totalCount: CASSETTE_TAPES.length,
      unlocked,
    };
  }

  dispose() {
    this.pause();
    if (this._audioCtx && typeof this._audioCtx.close === 'function') {
      try { this._audioCtx.close(); } catch {}
    }
    this._audioCtx = null;
  }
}
