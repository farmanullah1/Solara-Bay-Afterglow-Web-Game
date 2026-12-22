import * as THREE from 'three';
import {
  CITY_BOUNDS,
  DISTRICT_DEFS,
  CORAL_KEY_ISLANDS,
  BOAT_LAUNCH_ZONES,
  INTERIOR_ENTRANCES,
  getDistrictDefinition,
} from './DistrictRegistry.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Shared pedestrian alleyway shortcuts cutting between city blocks (keeps cars out via bollards)
export const ALLEY_SEGMENTS = [
  // Marina Crescent pedestrian cut-throughs (North-South & East-West)
  { id: 'alley.marina-1', axis: 'x', fixed: 15, min: -102, max: -64, width: 4.2 },
  { id: 'alley.marina-2', axis: 'z', fixed: -75, min: -46, max: -14, width: 4.2 },
  { id: 'alley.marina-3', axis: 'x', fixed: -45, min: -104, max: -66, width: 4.0 },
  // Old Lantern tight pedestrian alleys
  { id: 'alley.lantern-1', axis: 'z', fixed: -15, min: -108, max: -42, width: 3.8 },
  { id: 'alley.lantern-2', axis: 'x', fixed: -75, min: -18, max: 18, width: 3.8 },
  // Palmetto Heights garden walkway
  { id: 'alley.palmetto-1', axis: 'z', fixed: 15, min: 42, max: 102, width: 4.4 },
];

export const CITY_LAYOUT = {
  ...CITY_BOUNDS,
  alleys: ALLEY_SEGMENTS,
  islands: CORAL_KEY_ISLANDS,
  boatLaunches: BOAT_LAUNCH_ZONES,
  interiors: INTERIOR_ENTRANCES,
  districts: DISTRICT_DEFS,
};

// Lane definition: axis 'x' or 'z', fixed lateral position, travel direction, bounds.
export function makeLane(axis, lane, dir, min, max) {
  return { axis, lane, dir, min, max };
}

// Junction definition: center position, half-extent, traffic light state.
export function makeJunction(x, z, halfSize = 16) {
  return {
    x, z, halfSize,
    lightState: 'ns',
    lightTimer: 0,
    lightCycle: 7.0,
    stopDist: halfSize + 3,
  };
}

// Road network for the procedural city. Lanes are spaced by ROAD_GAP (30).
export function buildRoadNetwork(worldSize = 252, roadGap = 30, _roadHalfWidth = 6) {
  const lanes = [];
  for (let i = -3; i <= 3; i++) {
    const lane = i * roadGap;
    lanes.push(makeLane('x', lane, 1, -worldSize / 2, worldSize / 2));
    lanes.push(makeLane('x', lane, -1, -worldSize / 2, worldSize / 2));
    lanes.push(makeLane('z', lane, 1, -worldSize / 2, worldSize / 2));
    lanes.push(makeLane('z', lane, -1, -worldSize / 2, worldSize / 2));
  }
  return lanes;
}

export function buildJunctions(worldSize = 252, roadGap = 30, junctionHalfSize = 16) {
  const junctions = [];
  const half = worldSize / 2;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const x = i * roadGap;
      const z = j * roadGap;
      if (Math.abs(x) > half - junctionHalfSize || Math.abs(z) > half - junctionHalfSize) continue;
      junctions.push(makeJunction(x, z, junctionHalfSize));
    }
  }
  return junctions;
}

export function junctionAhead(pos, dir, lane, junctions, lookAhead = 40) {
  let best = null;
  let bestDist = Infinity;
  for (const j of junctions) {
    const dx = j.x - pos.x;
    const dz = j.z - pos.z;
    let aheadDist = 0;
    let lateral = 0;
    if (lane.axis === 'x') {
      aheadDist = dx * dir;
      lateral = dz - lane.lane;
    } else {
      aheadDist = dz * dir;
      lateral = dx - lane.lane;
    }
    if (aheadDist > 2 && aheadDist < lookAhead && Math.abs(lateral) < 6) {
      if (aheadDist < bestDist) {
        bestDist = aheadDist;
        best = j;
      }
    }
  }
  return best ? { junction: best, dist: bestDist } : null;
}

export function inJunction(pos, junctions, margin = 0) {
  for (const j of junctions) {
    if (Math.abs(pos.x - j.x) < j.halfSize + margin && Math.abs(pos.z - j.z) < j.halfSize + margin) return j;
  }
  return null;
}

export function updateJunctionLights(junctions, dt) {
  const changed = [];
  for (const j of junctions) {
    j.lightTimer += dt;
    if (j.lightTimer >= j.lightCycle) {
      j.lightTimer = 0;
      const next = j.lightState === 'ns' ? 'ew' : 'ns';
      if (next !== j.lightState) {
        j.lightState = next;
        changed.push(j);
      }
    }
  }
  return changed;
}

export function lightAllowsLane(junction, lane) {
  if (lane.axis === 'z') return junction.lightState === 'ns';
  if (lane.axis === 'x') return junction.lightState === 'ew';
  return false;
}

export function stopLinePos(pos, junction, lane, dir, out = null) {
  const stopDist = junction.stopDist;
  const target = out || new THREE.Vector3();
  if (lane.axis === 'x') {
    const sign = dir > 0 ? 1 : -1;
    return target.set(junction.x + sign * stopDist, 0, lane.lane);
  } else {
    const sign = dir > 0 ? 1 : -1;
    return target.set(lane.lane, 0, junction.z + sign * stopDist);
  }
}

export function lanePosition(lane, _t) {
  return { axis: lane.axis, lane: lane.lane, dir: lane.dir };
}

export function wrapPosition(pos, lane, worldSize = 252) {
  const half = worldSize / 2;
  if (lane.axis === 'x') {
    if (pos.x > half) pos.x = -half;
    if (pos.x < -half) pos.x = half;
  } else {
    if (pos.z > half) pos.z = -half;
    if (pos.z < -half) pos.z = half;
  }
  return pos;
}

export function distanceToJunctionEntry(pos, dir, lane, junction) {
  if (lane.axis === 'x') {
    const sign = dir > 0 ? 1 : -1;
    const edgeX = junction.x + sign * junction.halfSize;
    return Math.max(0, (edgeX - pos.x) * dir);
  } else {
    const sign = dir > 0 ? 1 : -1;
    return Math.max(0, (junction.z + sign * junction.halfSize - pos.z) * dir);
  }
}

export function isPointInAlley(x, z, margin = 0.5) {
  for (const a of ALLEY_SEGMENTS) {
    const halfW = a.width * 0.5 + margin;
    if (a.axis === 'x') {
      if (Math.abs(z - a.fixed) <= halfW && x >= a.min && x <= a.max) return true;
    } else {
      if (Math.abs(x - a.fixed) <= halfW && z >= a.min && z <= a.max) return true;
    }
  }
  return false;
}

export const clamp10 = clamp;

export { CORAL_KEY_ISLANDS, BOAT_LAUNCH_ZONES, INTERIOR_ENTRANCES };
export const DISTRICTS = DISTRICT_DEFS;

export function getDistrictForPos(x, z) {
  return getDistrictDefinition(x, z).name;
}

