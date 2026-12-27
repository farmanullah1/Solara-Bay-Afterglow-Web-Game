/**
 * Single source of truth for HUD accent themes, crosshair shapes,
 * speed/distance unit formatting, and 3D-to-screen waypoint projection.
 */

export const HUD_THEMES = Object.freeze({
  sunset: {
    id: 'sunset',
    label: 'Vice Sunset',
    accent: '#ff6e4a',
    accentAlt: '#ffb48a',
    accentSoft: 'rgba(255, 110, 74, 0.22)',
  },
  cyan: {
    id: 'cyan',
    label: 'Ocean Cyan',
    accent: '#00d8f0',
    accentAlt: '#7cefff',
    accentSoft: 'rgba(0, 216, 240, 0.22)',
  },
  mint: {
    id: 'mint',
    label: 'Miami Mint',
    accent: '#34d399',
    accentAlt: '#9eead0',
    accentSoft: 'rgba(52, 211, 153, 0.22)',
  },
  amber: {
    id: 'amber',
    label: 'Amber CRT',
    accent: '#f59e0b',
    accentAlt: '#fcd34d',
    accentSoft: 'rgba(245, 158, 11, 0.22)',
  },
});

export const HUD_THEME_IDS = Object.freeze(Object.keys(HUD_THEMES));

export const CROSSHAIR_STYLES = Object.freeze([
  { id: 'cross', label: 'Classic Cross' },
  { id: 'dot', label: 'Precision Dot' },
  { id: 'bracket', label: 'Tactical Bracket' },
  { id: 'chevron', label: 'Chevron Sight' },
]);

export const CROSSHAIR_STYLE_IDS = Object.freeze(CROSSHAIR_STYLES.map((c) => c.id));

export const SPEED_UNITS = Object.freeze({
  kmh: { id: 'kmh', label: 'KM/H', speedFactor: 3.6, distLabel: 'M' },
  mph: { id: 'mph', label: 'MPH', speedFactor: 2.23694, distLabel: 'FT' },
});

export function getHudTheme(themeId = 'sunset') {
  return HUD_THEMES[themeId] || HUD_THEMES.sunset;
}

export function sanitizeCrosshairStyle(styleId = 'cross') {
  return CROSSHAIR_STYLE_IDS.includes(styleId) ? styleId : 'cross';
}

export function sanitizeSpeedUnit(unit = 'kmh') {
  return unit === 'mph' ? 'mph' : 'kmh';
}

export function formatSpeed(metersPerSec = 0, unit = 'kmh') {
  const safe = Math.max(0, Number(metersPerSec) || 0);
  const cfg = SPEED_UNITS[sanitizeSpeedUnit(unit)];
  return {
    value: Math.round(safe * cfg.speedFactor),
    unitLabel: cfg.label,
  };
}

export function formatDistance(meters = 0, unit = 'kmh') {
  const safe = Math.max(0, Number(meters) || 0);
  if (sanitizeSpeedUnit(unit) === 'mph') {
    const feet = safe * 3.28084;
    if (feet >= 528) return `${(feet / 5280).toFixed(2)} MI`;
    return `${Math.round(feet)} FT`;
  }
  if (safe >= 1000) return `${(safe / 1000).toFixed(2)} KM`;
  return `${Math.round(safe)} M`;
}

/**
 * Projects a world position through a Three.js PerspectiveCamera into viewport px
 * with safe screen-edge clamping when behind or outside the frustum.
 */
export function projectWorldToScreen(worldPos, camera, width = 1280, height = 720, tempVec = null) {
  if (!worldPos || !camera || typeof camera.updateMatrixWorld !== 'function' || !tempVec) {
    return { x: width * 0.5, y: height * 0.5, visible: false, behind: true, clamped: true };
  }
  tempVec.set(worldPos.x || 0, (worldPos.y || 0) + 1.8, worldPos.z || 0);
  tempVec.project(camera);

  const behind = tempVec.z > 1;
  let nx = tempVec.x;
  let ny = tempVec.y;
  if (behind) {
    nx = -nx;
    ny = -ny;
  }

  let px = (nx * 0.5 + 0.5) * width;
  let py = (-ny * 0.5 + 0.5) * height;
  const padX = 56;
  const padTop = 76;
  const padBottom = 108;
  const clamped = behind || px < padX || px > width - padX || py < padTop || py > height - padBottom;
  px = Math.max(padX, Math.min(width - padX, px));
  py = Math.max(padTop, Math.min(height - padBottom, py));

  return {
    x: px,
    y: py,
    visible: true,
    behind,
    clamped,
  };
}
