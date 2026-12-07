const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Lane definition: axis 'x' or 'z', fixed lateral position, travel direction, bounds.
export function makeLane(axis, lane, dir, min, max) {
  return { axis, lane, dir, min, max };
}

// Junction definition: center position, half-extent, traffic light state.
export function makeJunction(x, z, halfSize = 16) {
  return {
    x, z, halfSize,
    // traffic light cycle: 'ns' = north-south green, 'ew' = east-west green, 'all' = red
    lightState: 'ns',
    lightTimer: 0,
    lightCycle: 6.0, // seconds per phase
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

export function lanePosition(lane, t) {
  // t in [0,1] along the lane's bounds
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
  // Single district covers the whole playable area in build 0.1 -> Phase 4.
  return 'district.marina-crescent';
}
