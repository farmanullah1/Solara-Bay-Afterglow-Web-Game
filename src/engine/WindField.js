/**
 * Unified, gust-modulated wind field shared across grass, palms, banners, fog wisps, and debris.
 * Zero per-frame allocations: caller passes a reusable scratch object.
 */
export function sampleWind(timeSec = 0, overcast = 0, wetness = 0, out = null) {
  const t = Number(timeSec) || 0;
  const gust = 0.65 + 0.35 * Math.sin(t * 0.43) + 0.18 * Math.sin(t * 1.17 + 1.3);
  const strength = Math.max(0.25, (0.9 + Math.max(0, overcast) * 0.65 + Math.max(0, wetness) * 0.28) * gust);
  const dirAngle = 0.52 + 0.16 * Math.sin(t * 0.19);
  const x = Math.cos(dirAngle);
  const z = Math.sin(dirAngle);
  if (out) {
    out.x = x;
    out.z = z;
    out.strength = strength;
    out.gust = gust;
    out.dirAngle = dirAngle;
    return out;
  }
  return { x, z, strength, gust, dirAngle };
}

export function windUniforms() {
  return {
    uWindTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uWindDir: { value: null },
  };
}

export const WIND_FIELD_VERSION = 1;