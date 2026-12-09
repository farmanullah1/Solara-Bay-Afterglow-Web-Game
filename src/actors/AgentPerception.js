import * as THREE from 'three';

export const AI_STATES = Object.freeze({
  IDLE: 'idle',
  PATROL: 'patrol',
  INVESTIGATE: 'investigate',
  FLEE: 'flee',
  CHASE: 'chase',
});

const _tmpSample = new THREE.Vector3();

/**
 * Ray-march line-of-sight test against world building colliders.
 * Returns true if unobstructed from `fromPos` to `toPos`.
 */
export function hasLineOfSight(fromPos, toPos, worldBuilder = null, stepMeters = 2.0) {
  if (!fromPos || !toPos) return false;
  if (!worldBuilder || typeof worldBuilder.collidesWithBuildings !== 'function') {
    return true;
  }
  const dx = toPos.x - fromPos.x;
  const dz = toPos.z - fromPos.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= 1.2) return true;

  const steps = Math.max(2, Math.min(36, Math.ceil(dist / stepMeters)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    _tmpSample.set(fromPos.x + dx * t, 1.1, fromPos.z + dz * t);
    if (worldBuilder.collidesWithBuildings(_tmpSample, 0.35, { allowWater: true, y: 1.1 })) {
      return false;
    }
  }
  return true;
}

/**
 * Perception cone + distance + occlusion test (never omniscient).
 */
export function canPerceiveTarget({
  observerPos,
  observerYaw = 0,
  targetPos,
  viewRange = 36,
  fovDeg = 110,
  proximityRadius = 4.5,
  worldBuilder = null,
}) {
  if (!observerPos || !targetPos) return { visible: false, distance: Infinity, inCone: false, hasLOS: false };

  const dx = targetPos.x - observerPos.x;
  const dz = targetPos.z - observerPos.z;
  const distance = Math.hypot(dx, dz);
  if (distance > viewRange) {
    return { visible: false, distance, inCone: false, hasLOS: false };
  }

  let inCone = distance <= proximityRadius;
  if (!inCone && distance > 0.001) {
    const fx = Math.sin(observerYaw);
    const fz = Math.cos(observerYaw);
    const dot = (dx * fx + dz * fz) / distance;
    const minDot = Math.cos(((fovDeg * 0.5) * Math.PI) / 180);
    inCone = dot >= minDot;
  }

  if (!inCone) {
    return { visible: false, distance, inCone: false, hasLOS: false };
  }

  const clearLOS = hasLineOfSight(observerPos, targetPos, worldBuilder);
  return {
    visible: clearLOS,
    distance,
    inCone: true,
    hasLOS: clearLOS,
  };
}

/**
 * Pure AI state transition resolver covering:
 * idle -> patrol -> investigate -> flee -> chase
 */
export function resolveAgentTransition({
  currentState = AI_STATES.IDLE,
  role = 'civilian', // 'civilian' | 'police' | 'guard'
  missionCritical = false,
  canSeeThreat = false,
  heardEvent = false,
  hasLastKnown = false,
  stateTimer = 0,
  patrolBias = 0.55,
  randVal = 0.5,
}) {
  if (missionCritical && currentState === AI_STATES.FLEE) {
    return AI_STATES.IDLE;
  }

  if (role === 'civilian') {
    if (canSeeThreat || (heardEvent && !missionCritical)) {
      return missionCritical ? AI_STATES.IDLE : AI_STATES.FLEE;
    }
    if (currentState === AI_STATES.FLEE) {
      return stateTimer <= 0 ? AI_STATES.IDLE : AI_STATES.FLEE;
    }
    if (heardEvent) {
      return AI_STATES.INVESTIGATE;
    }
    if (currentState === AI_STATES.INVESTIGATE && stateTimer <= 0) {
      return AI_STATES.IDLE;
    }
    if (stateTimer <= 0) {
      return randVal < patrolBias ? AI_STATES.PATROL : AI_STATES.IDLE;
    }
    return currentState;
  }

  // Police / Guard roles
  if (canSeeThreat) {
    return AI_STATES.CHASE;
  }
  if (currentState === AI_STATES.CHASE && !canSeeThreat) {
    return hasLastKnown ? AI_STATES.INVESTIGATE : AI_STATES.PATROL;
  }
  if (heardEvent && currentState !== AI_STATES.CHASE) {
    return AI_STATES.INVESTIGATE;
  }
  if (currentState === AI_STATES.INVESTIGATE && stateTimer <= 0) {
    return AI_STATES.PATROL;
  }
  if (stateTimer <= 0) {
    return randVal < patrolBias ? AI_STATES.PATROL : AI_STATES.IDLE;
  }
  return currentState;
}
