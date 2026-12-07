const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

const ANIM_IDLE = 'idle';
const ANIM_WALK = 'walk';
const ANIM_JOG = 'jog';
const ANIM_SPRINT = 'sprint';

const SPEED_BANDS = {
  [ANIM_IDLE]: { min: 0, max: 0.35, cycleRate: 0, swingAmp: 0 },
  [ANIM_WALK]: { min: 0.35, max: 5.0, cycleRate: 9, swingAmp: 0.55 },
  [ANIM_JOG]: { min: 5.0, max: 8.0, cycleRate: 12, swingAmp: 0.85 },
  [ANIM_SPRINT]: { min: 8.0, max: 100, cycleRate: 16, swingAmp: 1.1 },
};

export class AnimationGraph {
  constructor(rig) {
    this.rig = rig;
    this.state = ANIM_IDLE;
    this.phase = Math.random() * Math.PI * 2;
    this.targetState = ANIM_IDLE;
    this.blend = 1;
  }

  setSpeed(speed, sprint) {
    let next = ANIM_IDLE;
    if (speed > 0.35) {
      if (sprint) next = ANIM_SPRINT;
      else if (speed > 8.0) next = ANIM_JOG;
      else next = ANIM_WALK;
    }
    this.targetState = next;
    if (this.state !== this.targetState) {
      this.blend = Math.max(0, this.blend - 0.1);
      if (this.blend <= 0) {
        this.state = this.targetState;
        this.blend = 1;
        this.phase = 0;
      }
    } else {
      this.blend = 1;
    }
  }

  update(dt, speed) {
    const band = SPEED_BANDS[this.state];
    if (speed > 0.35 && band.cycleRate > 0) {
      this.phase += dt * band.cycleRate;
    }
    const swing = Math.sin(this.phase) * band.swingAmp * Math.min(1, speed / 12);
    const rig = this.rig;
    if (!rig) return;
    if (rig.legL) rig.legL.rotation.x = swing;
    if (rig.legR) rig.legR.rotation.x = -swing;
    if (rig.armL) rig.armL.rotation.x = -swing * 0.72;
    if (rig.armR) rig.armR.rotation.x = swing * 0.72;
    if (rig.torso) rig.torso.rotation.z = speed > 0.35 ? Math.sin(this.phase * 2) * 0.025 : 0;
  }

  getState() { return this.state; }
}

export { ANIM_IDLE, ANIM_WALK, ANIM_JOG, ANIM_SPRINT };
