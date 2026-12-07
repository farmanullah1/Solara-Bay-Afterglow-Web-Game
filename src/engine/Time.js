export class FixedTimer {
  constructor(targetFps = 60, maxCatchUpSteps = 5) {
    this.targetDt = 1 / targetFps;
    this.maxCatchUpSteps = maxCatchUpSteps;
    this.accumulator = 0;
    this.lastTime = null;
  }

  tick(now) {
    if (this.lastTime === null) {
      this.lastTime = now;
      return { dt: 0, steps: 0 };
    }
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    dt = Math.min(dt, 0.25);
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= this.targetDt && steps < this.maxCatchUpSteps) {
      this.accumulator -= this.targetDt;
      steps += 1;
    }
    return { dt: this.targetDt, steps };
  }

  reset() {
    this.accumulator = 0;
    this.lastTime = null;
  }
}

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, t) => a + (b - a) * t;
