/**
 * Fixed timestep manager for stable physics and simulation updates.
 *
 * Maintains an accumulator and performs fixed-size time steps,
 * capping the number of catch-up steps per frame to prevent
 * spiral-of-death on long frame times.
 */
export class FixedTimer {
  /**
   * Create a new FixedTimer.
   * @param {number} targetFps - Target frames per second (default: 60)
   * @param {number} maxCatchUpSteps - Maximum catch-up steps per tick (default: 5)
   */
  constructor(targetFps = 60, maxCatchUpSteps = 5) {
    /** @type {number} Target delta time in seconds */
    this.targetDt = 1 / targetFps;
    /** @type {number} Maximum catch-up steps per tick */
    this.maxCatchUpSteps = maxCatchUpSteps;
    /** @type {number} Accumulated time waiting to be stepped */
    this.accumulator = 0;
    /** @type {number|null} Last frame timestamp in milliseconds */
    this.lastTime = null;
  }

  /**
   * Advance the fixed timestep accumulator and return step count.
   * @param {number} now - Current time in milliseconds
   * @returns {{dt: number, steps: number}} Fixed delta time and number of steps taken
   */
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

  /**
   * Reset the accumulator and last time.
   */
  reset() {
    this.accumulator = 0;
    this.lastTime = null;
  }
}

/**
 * Clamp a value between min and max.
 * @param {number} v - Value to clamp
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Clamped value
 */
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * Linearly interpolate between a and b by factor t.
 * @param {number} a - Start value
 * @param {number} b - End value
 * @param {number} t - Interpolation factor (0 to 1)
 * @returns {number} Interpolated value
 */
export const lerp = (a, b, t) => a + (b - a) * t;
