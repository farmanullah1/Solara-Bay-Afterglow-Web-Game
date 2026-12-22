/**
 * Data-driven movement and locomotion configuration for Palm Mirage.
 * Level designers and gameplay systems can tune speeds, curves, stamina,
 * posture camera heights, slope thresholds, step/climb heights, and recovery rules here.
 */
export const MOVEMENT_CONFIG = {
  speeds: {
    walk: 3.4,
    jog: 7.0,
    sprint: 11.4,
    crouch: 3.7,
    prone: 2.05,
    swim: 4.8,
    swimSprint: 6.5,
  },
  acceleration: {
    groundAccelRate: 13.5,
    groundDecelRate: 18.0,
    airAccelRate: 3.4,
    airDecelRate: 1.2,
    swimAccelRate: 7.5,
    slideAccelRate: 9.0,
  },
  stamina: {
    max: 100,
    sprintDrainPerSec: 22,
    swimDrainPerSec: 12,
    swimSprintDrainPerSec: 24,
    regenPerSec: 18,
    crouchRegenBonus: 1.25,
    proneRegenBonus: 1.4,
    recoveryThreshold: 15,
    exhaustedHealthDrainPerSec: 8,
  },
  postures: {
    stand: {
      cameraHeight: 1.52,
      colliderRadius: 0.48,
      allowSprint: true,
      maxTurnRateRadPerSec: 18.0,
    },
    crouch: {
      cameraHeight: 1.04,
      colliderRadius: 0.48,
      allowSprint: false,
      maxTurnRateRadPerSec: 14.0,
    },
    prone: {
      cameraHeight: 0.52,
      colliderRadius: 0.52,
      allowSprint: false,
      maxTurnRateRadPerSec: 2.8,
    },
  },
  jump: {
    velocity: 8.4,
    gravity: 22.0,
    coyoteTime: 0.13,
    bufferTime: 0.13,
    variableCutFactor: 0.46,
    airControl: 0.35,
    hardLandThreshold: 14.0,
    effectLandThreshold: 3.2,
  },
  slope: {
    maxWalkableAngleDeg: 38,
    wetSlideThresholdDeg: 22,
    iceSlideThresholdDeg: 10,
    uphillSpeedPenalty: 0.55,
    slideGravityAccel: 13.5,
    minSlideAngleDeg: 8,
  },
  stepping: {
    maxStepHeight: 0.40,
    maxClimbableLedgeHeight: 1.15,
    stepProbeDistance: 0.68,
    stepSmoothRate: 20.0,
    autoClimbDuration: 0.32,
  },
  interactions: {
    vaultReach: 2.1,
    ledgeReach: 2.0,
    doorReach: 3.2,
    vaultDuration: 0.42,
    climbDuration: 0.55,
  },
  vehicle: {
    enterRange: 5.5,
    boatEnterRange: 15.0,
    doorOpenAngle: 1.12,
    doorAnimSpeed: 7.5,
    exitSideOffset: 2.15,
    exitFrontBackOffset: 2.65,
    cameraTransitionSpeed: 6.5,
  },
  fallRecovery: {
    outOfWorldY: -12.0,
    maxHorizontalBound: 255,
    safeGroundMinY: -0.45,
    recoveryFadeMs: 280,
  },
};

export function mergeMovementConfig(overrides = null) {
  if (!overrides || typeof overrides !== 'object') return MOVEMENT_CONFIG;
  return {
    speeds: { ...MOVEMENT_CONFIG.speeds, ...(overrides.speeds || {}) },
    acceleration: { ...MOVEMENT_CONFIG.acceleration, ...(overrides.acceleration || {}) },
    stamina: { ...MOVEMENT_CONFIG.stamina, ...(overrides.stamina || {}) },
    postures: {
      stand: { ...MOVEMENT_CONFIG.postures.stand, ...(overrides.postures?.stand || {}) },
      crouch: { ...MOVEMENT_CONFIG.postures.crouch, ...(overrides.postures?.crouch || {}) },
      prone: { ...MOVEMENT_CONFIG.postures.prone, ...(overrides.postures?.prone || {}) },
    },
    jump: { ...MOVEMENT_CONFIG.jump, ...(overrides.jump || {}) },
    slope: { ...MOVEMENT_CONFIG.slope, ...(overrides.slope || {}) },
    stepping: { ...MOVEMENT_CONFIG.stepping, ...(overrides.stepping || {}) },
    interactions: { ...MOVEMENT_CONFIG.interactions, ...(overrides.interactions || {}) },
    vehicle: { ...MOVEMENT_CONFIG.vehicle, ...(overrides.vehicle || {}) },
    fallRecovery: { ...MOVEMENT_CONFIG.fallRecovery, ...(overrides.fallRecovery || {}) },
  };
}
