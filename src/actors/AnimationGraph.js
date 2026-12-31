const ANIM_IDLE = 'idle';
const ANIM_WALK = 'walk';
const ANIM_JOG = 'jog';
const ANIM_SPRINT = 'sprint';

const SPEED_BANDS = {
  [ANIM_IDLE]:   { min: 0,    max: 0.35, cycleRate: 0,  swingAmp: 0,    transition: 0.22 },
  [ANIM_WALK]:   { min: 0.35, max: 4.2,  cycleRate: 9,  swingAmp: 0.55, transition: 0.16 },
  [ANIM_JOG]:    { min: 4.2,  max: 7.5,  cycleRate: 12, swingAmp: 0.85, transition: 0.18 },
  [ANIM_SPRINT]: { min: 7.5,  max: 100,  cycleRate: 16, swingAmp: 1.10, transition: 0.18 },
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export class AnimationGraph {
  constructor(rig) {
    this.rig = rig;
    this.state = ANIM_IDLE;
    this.prevState = ANIM_IDLE;
    this.targetState = ANIM_IDLE;
    this.phase = Math.random() * Math.PI * 2;
    this.blend = 1;
    this._currentSwingAmp = 0;
    this._currentCycleRate = 0;
    this._lodAccumDt = 0;
    this._lastUpdateCounter = 0;
    this.lodTier = 'near';
  }

  /**
   * Resolves target locomotion state cleanly (fixes inverted jog/sprint speed band)
   * without resetting gait phase so stride stays seamless.
   */
  setSpeed(speed = 0, sprint = false) {
    const s = Math.max(0, Number.isFinite(speed) ? speed : 0);
    let next = ANIM_IDLE;
    if (s > 0.35) {
      if (sprint || s >= 7.5) next = ANIM_SPRINT;
      else if (s >= 4.2) next = ANIM_JOG;
      else next = ANIM_WALK;
    }
    if (next !== this.targetState) {
      this.prevState = this.state;
      this.targetState = next;
      this.state = next;
      this.blend = 0;
    }
  }

  /**
   * Damped, frame-rate-independent update with distance LOD throttling (>55 m).
   * Zero per-frame allocations.
   */
  update(dt, speed = 0, distanceSq = 0) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
    if (safeDt <= 0) return;

    // Distance-based LOD cadence throttling (>55 m reduced cadence)
    this._lastUpdateCounter++;
    if (distanceSq > 95 * 95) {
      this.lodTier = 'far';
      this._lodAccumDt += safeDt;
      if ((this._lastUpdateCounter & 7) !== 0) return;
    } else if (distanceSq > 55 * 55) {
      this.lodTier = 'mid';
      this._lodAccumDt += safeDt;
      if ((this._lastUpdateCounter & 3) !== 0) return;
    } else {
      this.lodTier = 'near';
      this._lodAccumDt = 0;
    }
    const stepDt = this._lodAccumDt > 0 ? clamp(this._lodAccumDt, 0, 0.2) : safeDt;
    this._lodAccumDt = 0;

    const s = Math.max(0, Number.isFinite(speed) ? speed : 0);
    const band = SPEED_BANDS[this.state] || SPEED_BANDS[ANIM_IDLE];
    const transDur = band.transition || 0.18;
    const dampK = 1 / Math.max(0.06, transDur * 0.45);
    const alpha = 1 - Math.exp(-dampK * stepDt);

    this.blend = clamp(this.blend + alpha * (1 - this.blend), 0, 1);
    this._currentSwingAmp += (band.swingAmp - this._currentSwingAmp) * alpha;
    this._currentCycleRate += (band.cycleRate - this._currentCycleRate) * alpha;

    if (s > 0.35 && this._currentCycleRate > 0.05) {
      const refRatio = clamp(s / (this.state === ANIM_SPRINT ? 9.5 : (this.state === ANIM_JOG ? 5.8 : 2.8)), 0.55, 1.5);
      this.phase += stepDt * this._currentCycleRate * refRatio;
      if (this.phase > Math.PI * 200) this.phase %= Math.PI * 2;
    }

    const swing = Math.sin(this.phase) * this._currentSwingAmp * clamp(s / 10, 0, 1);
    const rig = this.rig;
    if (!rig) return;
    if (rig.legL) rig.legL.rotation.x += (swing - rig.legL.rotation.x) * alpha;
    if (rig.legR) rig.legR.rotation.x += (-swing - rig.legR.rotation.x) * alpha;
    if (rig.armL) rig.armL.rotation.x += (-swing * 0.72 - rig.armL.rotation.x) * alpha;
    if (rig.armR) rig.armR.rotation.x += (swing * 0.72 - rig.armR.rotation.x) * alpha;
    if (rig.torso) {
      const targetZ = s > 0.35 && this.lodTier === 'near' ? Math.sin(this.phase * 2) * 0.025 : 0;
      rig.torso.rotation.z += (targetZ - rig.torso.rotation.z) * alpha;
    }
  }

  getState() { return this.state; }
}

export { ANIM_IDLE, ANIM_WALK, ANIM_JOG, ANIM_SPRINT, SPEED_BANDS };
