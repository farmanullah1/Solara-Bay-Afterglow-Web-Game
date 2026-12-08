const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Clip identity names — stable IDs used by the animator and save/state paths.
export const CLIP = {
  idle: 'idle',
  walk: 'walk',
  jog: 'jog',
  sprint: 'sprint',
  jump: 'jump',
  crouch: 'crouch',
  prone: 'prone',
  turn: 'turn',
  start: 'start',
  stop: 'stop',
  stumble: 'stumble',
  enterVehicle: 'enter_vehicle',
  exitVehicle: 'exit_vehicle',
  aim: 'aim',
  hitReaction: 'hit_reaction',
};

// Locomotion speed bands (m/s) and base cycle rates for the temporary procedural clips.
// When authored clips arrive, these become clip metadata instead of the procedural source.
export const LOCOMOTION = {
  [CLIP.idle]:   { min: 0,     max: 0.35, cycleRate: 0,  swingAmp: 0,    transition: 0.25 },
  [CLIP.walk]:   { min: 0.35,  max: 4.2,  cycleRate: 9,  swingAmp: 0.55, transition: 0.35 },
  [CLIP.jog]:    { min: 4.2,   max: 7.0,  cycleRate: 12, swingAmp: 0.85, transition: 0.35 },
  [CLIP.sprint]: { min: 7.0,   max: 100,  cycleRate: 16, swingAmp: 1.1,  transition: 0.4 },
};

// Temporary procedural clip sources. Replace these with loaded clips once the
// Blender-authored character exists; until then this is the original rig's animation.
export function createTemporaryClipSources(rig) {
  return {
    [CLIP.idle]: { clipId: CLIP.idle, cycleRate: 0, swingAmp: 0 },
    [CLIP.walk]: { clipId: CLIP.walk, cycleRate: LOCOMOTION[CLIP.walk].cycleRate, swingAmp: LOCOMOTION[CLIP.walk].swingAmp },
    [CLIP.jog]: { clipId: CLIP.jog, cycleRate: LOCOMOTION[CLIP.jog].cycleRate, swingAmp: LOCOMOTION[CLIP.jog].swingAmp },
    [CLIP.sprint]: { clipId: CLIP.sprint, cycleRate: LOCOMOTION[CLIP.sprint].cycleRate, swingAmp: LOCOMOTION[CLIP.sprint].swingAmp },
  };
}

// Which clip should be active given controller state. This is the "drive from the
// controller, not a fighting state machine" decision point.
export function locomotionClipForState(speed, sprint, grounded, crouch, jump) {
  // Prone-style slow state — placeholder for a future prone clip.
  if (crouch && speed < 1.5 && !sprint) return CLIP.crouch;

  // Airborne / jump state.
  if (!grounded || jump) return CLIP.jump;

  // Stumble placeholder: if the controller reports a stumble, pick it. Otherwise keep locomotion.
  if (crouch && speed < 0.35) return CLIP.crouch;

  if (speed > 0.35) {
    if (sprint) return CLIP.sprint;
    if (speed > 4.2) return CLIP.jog;
    return CLIP.walk;
  }

  return CLIP.idle;
}

// Upper-body aim clip name. The aim layer drives shoulders/arms/head; lower body keeps
// whatever locomotion clip is playing.
export { CLIP as clipNames };
