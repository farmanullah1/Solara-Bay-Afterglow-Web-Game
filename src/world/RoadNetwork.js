import * as THREE from 'three';
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Lane definition: axis 'x' or 'z', fixed lateral position, travel direction, bounds.
export function makeLane(axis, lane, dir, min, max) {
  return { axis, lane, dir, min, max };
}

// Junction definition: center position, half-extent, traffic light state.
export function makeJunction(x, z, halfSize = 16) {
  return {
    x, z, halfSize,
    // traffic light cycle: 'ns' = north-south (z-axis) green, 'ew' = east-west (x-axis) green, 'all' = red
    lightState: 'ns',
    lightTimer: 0,
    lightCycle: 7.0, // seconds per phase
    // stop line distance from junction center
    stopDist: halfSize + 3,
  };
}

// Road network for the procedural city. Lanes are spaced by ROAD_GAP (30).
export function buildRoadNetwork(worldSize = 252, roadGap = 30, roadHalfWidth = 6) {
  const lanes = [];
  const count = 7; // -3..3
  for (let i = -3; i <= 3; i++) {
    const lane = i * roadGap;
    // x-axis lanes (travel along x), offset laterally in z
    lanes.push(makeLane('x', lane, 1, -worldSize / 2, worldSize / 2));
    lanes.push(makeLane('x', lane, -1, -worldSize / 2, worldSize / 2));
    // z-axis lanes (travel along z), offset laterally in x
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

// Returns the nearest junction ahead of a vehicle in its lane, or null.
export function junctionAhead(pos, dir, lane, junctions, lookAhead = 40) {
  let best = null;
  let bestDist = Infinity;
  for (const j of junctions) {
    // Is this junction in front of the vehicle along its travel axis?
    const dx = j.x - pos.x;
    const dz = j.z - pos.z;
    let aheadDist = 0;
    let lateral = 0;
    if (lane.axis === 'x') {
      aheadDist = dx * dir; // positive if junction is in travel direction
      lateral = dz - lane.lane;
    } else {
      aheadDist = dz * dir;
      lateral = dx - lane.lane;
    }
    // Must be ahead, within lookAhead, and roughly aligned with this lane
    if (aheadDist > 2 && aheadDist < lookAhead && Math.abs(lateral) < 6) {
      if (aheadDist < bestDist) {
        bestDist = aheadDist;
        best = j;
      }
    }
  }
  return best ? { junction: best, dist: bestDist } : null;
}

// Returns true if the position is inside a junction box.
export function inJunction(pos, junctions, margin = 0) {
  for (const j of junctions) {
    if (Math.abs(pos.x - j.x) < j.halfSize + margin && Math.abs(pos.z - j.z) < j.halfSize + margin) return j;
  }
  return null;
}

// Update traffic light states over time. Returns array of junctions whose state changed.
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

// Is a lane's direction of travel permitted by the current junction light state?
// 'ns' means z-axis (north-south) traffic has green; 'ew' means x-axis traffic has green.
export function lightAllowsLane(junction, lane) {
  if (lane.axis === 'z') return junction.lightState === 'ns';
  if (lane.axis === 'x') return junction.lightState === 'ew';
  return false;
}

// Returns the stop-line position for a vehicle approaching a junction in its lane.
export function stopLinePos(pos, junction, lane, dir) {
  const stopDist = junction.stopDist;
  if (lane.axis === 'x') {
    const sign = dir > 0 ? 1 : -1;
    return new THREE.Vector3(junction.x + sign * stopDist, 0, lane.lane);
  } else {
    const sign = dir > 0 ? 1 : -1;
    return new THREE.Vector3(lane.lane, 0, junction.z + sign * stopDist);
  }
}

export function lanePosition(lane, t) {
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

// Distance from pos to the junction box edge along travel direction.
export function distanceToJunctionEntry(pos, dir, lane, junction) {
  if (lane.axis === 'x') {
    const sign = dir > 0 ? 1 : -1;
    const edgeZ = junction.z - junction.halfSize;
    const edgeX = junction.x + sign * junction.halfSize;
    return Math.max(0, (edgeX - pos.x) * dir);
  } else {
    const sign = dir > 0 ? 1 : -1;
    return Math.max(0, (junction.z + sign * junction.halfSize - pos.z) * dir);
  }
}

export const clamp10 = clamp;

// District zone definitions for the first cohesive district (Marina Crescent).
export const DISTRICTS = {
  'district.marina-crescent': {
    id: 'district.marina-crescent',
    name: 'Marina Crescent',
    bounds: { x: [-126, 126], z: [-126, 126] },
    visualTheme: 'coastal',
    palmDensity: 0.8,
    buildingHeightRange: [15, 48],
    waterfront: true,
  },
};

export function getDistrictForPos(x, z) {
  return 'district.marina-crescent';
}
