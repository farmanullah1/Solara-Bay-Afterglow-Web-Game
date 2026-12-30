export const REPLAY_MAX_SAMPLES = 120;
export const REPLAY_SAMPLE_INTERVAL = 0.05; // 20 Hz -> 6.0s rolling window

export class StuntReplaySystem {
  constructor() {
    this.samples = [];
    this.active = false;
    this.playing = true;
    this.speedScale = 0.5;
    this.playheadIndex = 0;
    this.lastTag = 'FREE ROAM';
    this._acc = 0;
    this._clock = 0;
    this._orbitAngle = 0;
    this._savedCameraPose = null;
    this._highlightIndices = [];
  }

  captureFrame({ x = 0, y = 0, z = 0, yaw = 0, speed = 0, tag = null } = {}, dt = 0.016) {
    if (this.active) return false;
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    this._clock += safeDt;
    this._acc += safeDt;
    if (tag) {
      this.markHighlight(tag);
    }
    if (this._acc < REPLAY_SAMPLE_INTERVAL) return false;
    this._acc -= REPLAY_SAMPLE_INTERVAL;

    this.samples.push({
      t: Number(this._clock.toFixed(2)),
      x: Number(x) || 0,
      y: Number(y) || 0,
      z: Number(z) || 0,
      yaw: Number(yaw) || 0,
      speed: Number(speed) || 0,
      tag: tag || null,
    });

    if (this.samples.length > REPLAY_MAX_SAMPLES) {
      this.samples.shift();
      this._highlightIndices = this._highlightIndices.map((i) => i - 1).filter((i) => i >= 0);
    }
    return true;
  }

  markHighlight(tag = 'STUNT') {
    this.lastTag = String(tag).toUpperCase().slice(0, 28);
    if (this.samples.length > 0) {
      this._highlightIndices.push(this.samples.length - 1);
      if (this._highlightIndices.length > 6) this._highlightIndices.shift();
    }
  }

  openReplay(savedCameraPose = null) {
    if (this.samples.length < 2) {
      return { opened: false, reason: 'Need a few seconds of action first' };
    }
    this.active = true;
    this.playing = true;
    this._savedCameraPose = savedCameraPose;
    const lastHighlight = this._highlightIndices[this._highlightIndices.length - 1];
    this.playheadIndex = Number.isInteger(lastHighlight) ? Math.max(0, lastHighlight - 35) : 0;
    this._orbitAngle = 0;
    return { opened: true, tag: this.lastTag, durationSec: this.getDurationSec() };
  }

  closeReplay() {
    this.active = false;
    const pose = this._savedCameraPose;
    this._savedCameraPose = null;
    return pose;
  }

  setSpeedScale(scale) {
    const allowed = [0.25, 0.5, 1];
    const num = Number(scale);
    this.speedScale = allowed.includes(num) ? num : 0.5;
    return this.speedScale;
  }

  togglePlay() {
    this.playing = !this.playing;
    return this.playing;
  }

  scrubTo(ratio) {
    if (this.samples.length === 0) return 0;
    const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    this.playheadIndex = clamped * Math.max(0, this.samples.length - 1);
    return clamped;
  }

  getDurationSec() {
    return Number((Math.max(0, this.samples.length - 1) * REPLAY_SAMPLE_INTERVAL).toFixed(1));
  }

  getCurrentTimeSec() {
    return Number((this.playheadIndex * REPLAY_SAMPLE_INTERVAL).toFixed(1));
  }

  getProgressRatio() {
    if (this.samples.length <= 1) return 0;
    return Math.max(0, Math.min(1, this.playheadIndex / (this.samples.length - 1)));
  }

  getCurrentSample() {
    if (this.samples.length === 0) return null;
    const idx = Math.max(0, Math.min(this.samples.length - 1, Math.floor(this.playheadIndex)));
    return this.samples[idx];
  }

  stepPlayback(dt = 0.016) {
    if (!this.active || this.samples.length === 0) return null;
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    if (this.playing) {
      this.playheadIndex += (safeDt / REPLAY_SAMPLE_INTERVAL) * this.speedScale;
      if (this.playheadIndex >= this.samples.length - 1) {
        this.playheadIndex = 0;
      }
      this._orbitAngle += safeDt * 0.42 * (0.65 + this.speedScale * 0.4);
    }
    return this.getOrbitPose();
  }

  getOrbitPose() {
    const sample = this.getCurrentSample();
    if (!sample) return null;
    const radius = 8.5 + Math.min(4.5, Math.abs(sample.speed) * 0.08);
    const height = 2.8 + Math.sin(this._orbitAngle * 0.6) * 0.65;
    const angle = sample.yaw + Math.PI * 0.72 + this._orbitAngle;
    return {
      camPos: {
        x: sample.x + Math.sin(angle) * radius,
        y: sample.y + height,
        z: sample.z + Math.cos(angle) * radius,
      },
      lookAt: {
        x: sample.x,
        y: sample.y + 1.0,
        z: sample.z,
      },
      sample,
      ratio: this.getProgressRatio(),
      timeSec: this.getCurrentTimeSec(),
      durationSec: this.getDurationSec(),
      tag: sample.tag || this.lastTag,
    };
  }
}
