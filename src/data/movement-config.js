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
    // Per-posture accel/decel/pivot-turn damping. Tuned for ~0.12s snappy start
    // response while preserving weighty momentum on direction reversals.
    walkAccel: 14.0,
    walkDecel: 20.0,
    walkPivotDamp: 18.0,
    jogAccel: 12.5,
    jogDecel: 17.0,
    jogPivotDamp: 14.0,
    sprintAccel: 10.5,
    sprintDecel: 15.0,
    sprintPivotDamp: 10.0,
    crouchAccel: 11.0,
    crouchDecel: 16.0,
    crouchPivotDamp: 16.0,
    proneAccel: 6.0,
    proneDecel: 12.0,
    pronePivotDamp: 22.0,
    // Momentum pivot brake when reversing >135 deg at sprint speed
    pivotBrakeAngleDeg: 135,
    pivotBrakeDuration: 0.22,
    pivotBrakeStrength: 0.55,
    // Crouch->sprint burst multiplier applied for the first burst window.
    crouchSprintBurstMult: 1.35,
    crouchSprintBurstSeconds: 0.22,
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
    coyoteTime: 0.11,
    bufferTime: 0.12,
    variableCutFactor: 0.46,
    airControl: 0.35,
    hardLandThreshold: 14.0,
    tuckLandThreshold: 8.5,
    effectLandThreshold: 3.2,
    fallDamageMinSpeed: 15.5,
    fallDamagePerSpeed: 3.2,
    fallDamageMax: 65,
    // Landing & micro-compression
    landSpeedPenaltyMin: 0.08,
    landSpeedPenaltyMax: 0.28,
    kneeCompressScale: 0.45,
    hipCompressScale: 0.3,
    cameraDipSpring: 14.0,
    footstepThudScale: 1.0,
  },
  // Speed-matched stride reference speeds (m/s) for anti-skate cycle scaling.
  // cycleFrequency = baseCycleRate * clamp(speed / refSpeed, 0.5, 1.6)
  locomotion: {
    refSpeed: { walk: 3.4, jog: 7.0, sprint: 11.4, crouch: 3.7, prone: 2.05, strafe: 5.0, walkBack: 3.4 },
    minCycleRate: 1.0,
    maxCycleRate: 20.0,
    stanceLock: true,
    footPlantRadius: 0.09,
    slopeAlign: true,
  },
  // Contextual vault / mantle rules
  vault: {
    minHeight: 0.45,
    maxHeight: 1.35,
    staminaCost: 8,
    duration: 0.42,
    reach: 2.1,
  },
  // Water depth bands for wade -> swim transition
  water: {
    wadeDepth: 0.45,      // ankle/knee: slow splash wade
    swimDepth: 0.75,      // chest-deep: full swim stroke
    exitSwimDepth: 0.60,  // hysteresis to exit swim
    rippleInterval: 0.35,
    dockClimbReach: 3.2,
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
    planeEnterRange: 6.5,
    planeMaxBoardSpeed: 6.0,
    planeSafeExitSpeed: 8.5,
    doorOpenAngle: 1.12,
    doorAnimSpeed: 7.5,
    exitSideOffset: 2.15,
    exitFrontBackOffset: 2.65,
    cameraTransitionSpeed: 6.5,
    ignitionDelaySec: 0.28,
    bailSpeedThreshold: 14.0,
  },
  fallRecovery: {
    outOfWorldY: -12.0,
    maxHorizontalBound: 255,
    safeGroundMinY: -0.45,
    recoveryFadeMs: 280,
  },
  feel: {
    leanMaxRad: 0.14,
    pitchAccelScale: 0.011,
    pitchBrakeScale: 0.014,
    exhaustedSpeedMult: 0.82,
    staminaHeaveAmp: 0.036,
    footBobAmp: 0.042,
    sprintFovKick: 5.5,
    dodgeFovKick: 3.5,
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
    locomotion: { ...MOVEMENT_CONFIG.locomotion, ...(overrides.locomotion || {}) },
    vault: { ...MOVEMENT_CONFIG.vault, ...(overrides.vault || {}) },
    water: { ...MOVEMENT_CONFIG.water, ...(overrides.water || {}) },
    feel: { ...MOVEMENT_CONFIG.feel, ...(overrides.feel || {}) },
  };
}
