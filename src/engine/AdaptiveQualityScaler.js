/**
 * Hysteresis-protected adaptive resolution and budget scaler for Auto quality mode.
 * Monitors rolling frame times and steps smoothly between 0.65x and 1.0x with a 3s cooldown.
 */

export class AdaptiveQualityScaler {
  constructor(options = {}) {
    this.minScale = Number(options.minScale ?? 0.65);
    this.maxScale = Number(options.maxScale ?? 1.0);
    this.step = Number(options.step ?? 0.05);
    this.cooldownSec = Number(options.cooldownSec ?? 3.0);
    this.highFrameMs = Number(options.highFrameMs ?? 24.5); // ~40 FPS floor before stepping down
    this.lowFrameMs = Number(options.lowFrameMs ?? 15.8);   // ~63 FPS headroom before stepping up
    this.windowSize = Math.max(12, Math.floor(Number(options.windowSize ?? 45)));

    this.scale = 1.0;
    this.entityBudget = 1.0;
    this.shadowThrottle = 1;
    this.enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
    this._samples = [];
    this._cooldown = 0;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) {
      this.scale = 1.0;
      this.entityBudget = 1.0;
      this.shadowThrottle = 1;
      this._samples.length = 0;
      this._cooldown = 0;
    }
  }

  reset() {
    this.scale = 1.0;
    this.entityBudget = 1.0;
    this.shadowThrottle = 1;
    this._samples.length = 0;
    this._cooldown = 0;
  }

  getBudget() {
    return {
      scale: this.scale,
      entityBudget: this.entityBudget,
      shadowThrottle: this.shadowThrottle,
      enabled: this.enabled,
    };
  }

  recordFrame(dtSec) {
    if (!this.enabled) {
      return { changed: false, scale: this.scale, entityBudget: this.entityBudget, shadowThrottle: this.shadowThrottle, p90Ms: 16.6 };
    }
    const safeDt = Math.min(0.25, Math.max(0.001, Number(dtSec) || 0.0166));
    const ms = safeDt * 1000;
    this._samples.push(ms);
    if (this._samples.length > this.windowSize) this._samples.shift();

    if (this._cooldown > 0) {
      this._cooldown = Math.max(0, this._cooldown - safeDt);
      return { changed: false, scale: this.scale, entityBudget: this.entityBudget, shadowThrottle: this.shadowThrottle, p90Ms: ms };
    }
    if (this._samples.length < this.windowSize) {
      return { changed: false, scale: this.scale, entityBudget: this.entityBudget, shadowThrottle: this.shadowThrottle, p90Ms: ms };
    }

    const sorted = [...this._samples].sort((a, b) => a - b);
    const p90Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))];
    let nextScale = this.scale;

    if (p90Ms > this.highFrameMs && this.scale > this.minScale) {
      nextScale = Math.max(this.minScale, Number((this.scale - this.step).toFixed(2)));
    } else if (p90Ms < this.lowFrameMs && this.scale < this.maxScale) {
      nextScale = Math.min(this.maxScale, Number((this.scale + this.step).toFixed(2)));
    }

    if (nextScale !== this.scale) {
      this.scale = nextScale;
      // Gently trim particle/crowd budget and throttle shadow refreshes alongside resolution under heavy load
      this.entityBudget = Number((0.6 + ((this.scale - this.minScale) / Math.max(0.01, this.maxScale - this.minScale)) * 0.4).toFixed(2));
      this.shadowThrottle = this.scale <= 0.85 ? 2 : 1;
      this._cooldown = this.cooldownSec;
      this._samples.length = 0;
      return { changed: true, scale: this.scale, entityBudget: this.entityBudget, shadowThrottle: this.shadowThrottle, p90Ms };
    }
    return { changed: false, scale: this.scale, entityBudget: this.entityBudget, shadowThrottle: this.shadowThrottle, p90Ms };
  }
}
