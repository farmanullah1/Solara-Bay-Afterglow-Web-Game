/**
 * RadioNewsDirector — compiles DJ news lines from templates, manages cooldown/dedupe/queue.
 * 100% procedural; no DOM; no timers; testable under node:test.
 */
export const NEWS_COOLDOWN_MS = 45000;
export const NEWS_MAX_QUEUE = 4;
export const NEWS_MAX_DURATION_SEC = 12;

export function compileLine(template, vars = {}) {
  let line = template;
  for (const [k, v] of Object.entries(vars)) {
    line = line.replace(new RegExp(`\\[${k}\\]`, 'g'), String(v));
  }
  return line;
}

export function shouldEmit(state = {}) {
  if (state.radioOff) return false;
  if (state.inCombat) return false;
  if (state.inMiniGame) return false;
  if (state.ducked) return false;
  return true;
}

export const RADIO_NEWS_DIRECTOR_VERSION = 1;