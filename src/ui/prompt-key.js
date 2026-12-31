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
  [/exit (sunbird plane|speedboat|vehicle|parked vehicle|hijack vehicle)/, 'vehicle'],
  [/enter (parked vehicle|vehicle|interior|sunbird plane|sunbird|speedboat)/, 'vehicle'],
  [/hijack vehicle/, 'vehicle'],
  [/take cover|peeking|exit cover/, 'cover'],
  [/reload/, 'reload'],
  [/talk to contact|start .*answer payphone|interact with objective|buy safehouse|juice bar|save & wardrobe|enter .*interior/, 'interact'],
];

export function promptActionForLabel(label = '') {
  const text = String(label || '').toUpperCase();
  for (const [pattern, action] of PROMPT_ACTION_PATTERNS) {
    if (pattern.test(text)) return action;
  }
  if (text.includes('COVER') || text.includes('PEEK')) return 'cover';
  if (text.includes('RELOAD')) return 'reload';
  if (text.includes('VEHICLE') || text.includes('PLANE') || text.includes('BOAT')) return 'vehicle';
  if (text.includes('TALK') || text.includes('INTERACT') || text.includes('START ') || text.includes('ANSWER')
    || text.includes('BUY') || text.includes('SAVE') || text.includes('JUICE')) return 'interact';
  return null;
}

export function resolvePromptKey(input, action, inputMode = 'keyboard', fallback = 'E') {
  if (inputMode === 'touch') return TOUCH_PROMPT_KEYS[action] || fallback;
  if (inputMode === 'gamepad') return GAMEPAD_PROMPT_KEYS[action] || fallback;
  const binding = input?.getBinding?.(action);
  return binding ? formatKeyCode(binding) : fallback;
}