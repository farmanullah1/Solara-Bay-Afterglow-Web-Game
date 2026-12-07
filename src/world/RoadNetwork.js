const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Lane definition: axis 'x' or 'z', fixed lateral position, travel direction, bounds.
export function makeLane(axis, lane, dir, min, max) {
  return { axis, lane, dir, min, max };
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

export const clamp10 = clamp;
