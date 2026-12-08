/**
 * Fixed timestep manager for stable physics and simulation updates.
 *
 * Clamps large frame deltas (e.g. tab switch or background stall) and caps
 * catch-up steps per frame while discarding stale accumulated time so the
 * physics simulation cannot explode or launch vehicles to infinity.
 */
export class FixedTimer {
  /**
   * Create a new FixedTimer.
   * @param {number} targetFps - Target frames per second (default: 60)
   * @param {number} maxCatchUpSteps - Maximum catch-up steps per tick (default: 4)
   * @param {number} maxFrameDt - Maximum clamped frame delta in seconds (default: 0.1)
   */
  constructor(targetFps = 60, maxCatchUpSteps = 4, maxFrameDt = 0.1) {
    /** @type {number} Target delta time in seconds */
    this.targetDt = 1 / targetFps;
    /** @type {number} Maximum catch-up steps per tick */
    this.maxCatchUpSteps = maxCatchUpSteps;
    /** @type {number} Maximum clamped delta per frame */
    this.maxFrameDt = maxFrameDt;
    /** @type {number} Accumulated time waiting to be stepped */
    this.accumulator = 0;
    /** @type {number|null} Last frame timestamp in milliseconds */
    this.lastTime = null;
    /** @type {number} Count of frames where catch-up clamped excess time */
    this.clampedStalls = 0;
  }

  /**
   * Advance the fixed timestep accumulator and return step count.
   * @param {number} now - Current time in milliseconds
   * @returns {{dt: number, steps: number, clamped: boolean}} Fixed delta time, step count, and stall flag
   */
  tick(now) {
    if (this.lastTime === null) {
      this.lastTime = now;
      return { dt: 0, steps: 0, clamped: false };
    }
    const rawDt = Math.max(0, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const clamped = rawDt > this.maxFrameDt;
    const dt = Math.min(rawDt, this.maxFrameDt);
    this.accumulator += dt;

    let steps = 0;
    while (this.accumulator >= this.targetDt && steps < this.maxCatchUpSteps) {
      this.accumulator -= this.targetDt;
      steps += 1;
    }

    // Discard leftover stale accumulator when hitting the step cap so stalls never spill across frames
    if (steps >= this.maxCatchUpSteps && this.accumulator > this.targetDt) {
      this.accumulator = 0;
      this.clampedStalls += 1;
    }

    return { dt: this.targetDt, steps, clamped };
  }

  /**
   * Reset the accumulator and last time.
   */
  reset() {
    this.accumulator = 0;
    this.lastTime = null;
  }
}

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, t) => a + (b - a) * t;
