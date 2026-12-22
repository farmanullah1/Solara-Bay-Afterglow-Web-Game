import { WORLD_BOUNDS } from '../data/world-bounds.js';

export function clampSavePosition(x, z, bounds = WORLD_BOUNDS, fallback = { x: 0, z: 53 }) {
  const numX = Number(x);
  const numZ = Number(z);
  const safeX = Number.isFinite(numX) ? Math.max(bounds.minX, Math.min(bounds.maxX, numX)) : fallback.x;
  const safeZ = Number.isFinite(numZ) ? Math.max(bounds.minZ, Math.min(bounds.maxZ, numZ)) : fallback.z;
  return { x: safeX, z: safeZ };
}
