import { formatKeyCode } from '../app/InputManager.js';

export const TOUCH_PROMPT_KEYS = Object.freeze({
  interact: 'USE',
  vehicle: 'CAR',
  cover: 'CVR',
  jump_brake: 'JMP',
  reload: 'RLD',
  weapon_swap: 'WPN',
  map: 'MAP',
  phone: 'PHN',
  radio: 'RADIO',
  settings: 'CFG',
  controls_card: 'F1',
  quick_colada: 'STIM',
  quick_armor: 'ARM',
  vehicle_camera_cycle: 'CAM',
});

export const GAMEPAD_PROMPT_KEYS = Object.freeze({
  interact: 'X / Square',
  vehicle: 'Y / Triangle',
  cover: 'RB / R1',
  jump_brake: 'A / Cross',
  reload: 'A / Cross',
  weapon_swap: 'LB / L1',
  map: 'View',
  phone: 'D-Up',
  radio: 'D-Right',
  settings: 'Start',
  controls_card: 'F1',
  quick_colada: 'Y / Triangle',
  quick_armor: 'X / Square',
  vehicle_camera_cycle: 'Y / Triangle',
});

const PROMPT_ACTION_PATTERNS = [
  [/exit (sunbird|speedboat|vehicle|parked vehicle|hijack|coupe|sedan|sport|muscle|compact|golf cart|van|flatbed|interceptor|motorcycle)/, 'vehicle'],
  [/enter (parked vehicle|vehicle|coupe|sedan|sport|muscle|compact|golf cart|van|flatbed|interceptor|sunbird|speedboat)/, 'vehicle'],
  [/mount (motorcycle|streetbike|bike|golf cart)/, 'vehicle'],
  [/board (sunbird|speedboat|boat|seaplane)/, 'vehicle'],
  [/hijack /, 'vehicle'],
  [/bail out/, 'vehicle'],
  [/climb dock/, 'interact'],
  [/take cover|peeking|exit cover/, 'cover'],
  [/reload/, 'reload'],
  [/talk to contact|start .*|answer payphone|interact with objective|buy safehouse|juice bar|save & wardrobe|enter .*interior/, 'interact'],
];

export function promptActionForLabel(label = '') {
  const text = String(label || '').toLowerCase();
  for (const [pattern, action] of PROMPT_ACTION_PATTERNS) {
    if (pattern.test(text)) return action;
  }
  if (text.includes('cover') || text.includes('peek')) return 'cover';
  if (text.includes('reload')) return 'reload';
  if (text.includes('climb dock')) return 'interact';
  if (text.includes('vehicle') || text.includes('plane') || text.includes('sunbird')
    || text.includes('boat') || text.includes('motorcycle') || text.includes('hijack')
    || text.includes('bail out') || text.includes('mount ') || text.includes('board ')) return 'vehicle';
  if (text.includes('talk') || text.includes('interact') || text.includes('start ') || text.includes('answer')
    || text.includes('buy') || text.includes('save') || text.includes('juice')) return 'interact';
  return null;
}

export function resolvePromptKey(input, action, inputMode = 'keyboard', fallback = 'E') {
  if (inputMode === 'touch') return TOUCH_PROMPT_KEYS[action] || fallback;
  if (inputMode === 'gamepad') return GAMEPAD_PROMPT_KEYS[action] || fallback;
  const binding = input?.getBinding?.(action);
  return binding ? formatKeyCode(binding) : fallback;
}