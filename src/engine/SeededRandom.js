/**
 * Deterministic Mulberry32 PRNG for reproducible traffic, pedestrian, prop,
 * and mission/encounter spawns within the same build and seed on the same device class.
 * Note: Cross-device bit-identical floating-point determinism across different CPU/WASM
 * architectures is intentionally not promised.
 */
export const SIM_SEEDS = {
  traffic: 0x19860811,
  pedestrians: 0x19860922,
  props: 0x19861033,
  missions: 0x19861144,
  encounters: 0x19861255,
};

export class SeededRandom {
  constructor(seed = 0x19860517) {
    this.initialSeed = seed >>> 0;
    this.state = this.initialSeed || 1;
  }

  reset(seed = this.initialSeed) {
    this.state = (seed >>> 0) || 1;
  }

  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min = 0, max = 1) {
    return min + this.next() * (max - min);
  }

  int(min, maxInclusive) {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  pick(array) {
    if (!array || array.length === 0) return undefined;
    return array[Math.floor(this.next() * array.length)];
  }
}
