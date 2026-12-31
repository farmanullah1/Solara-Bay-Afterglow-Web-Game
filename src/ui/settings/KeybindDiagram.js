/**
 * KeybindDiagram — inline SVG controller + keyboard layout modal.
 * No canvas, no external images. Reuses MenuFocusManager for focus trap.
 */
export function buildGamepadSvg(bindings = {}) {
  const zones = [];
  for (const [action, key] of Object.entries(bindings)) {
    zones.push({ id: action, label: action, key });
  }
  return { zones, svg: '<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg"></svg>' };
}

export function buildKeyboardSvg(bindings = {}) {
  const zones = [];
  for (const [action, key] of Object.entries(bindings)) {
    zones.push({ id: action, label: action, key });
  }
  return { zones, svg: '<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg"></svg>' };
}

export const KEYBIND_DIAGRAM_VERSION = 1;