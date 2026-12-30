/**
 * Pure & headless-safe vehicle hardware animator + rain hydroplaning physics math:
 * - Animated pop-up headlight pods (0 = stowed, 1 = raised)
 * - Retractable convertible soft-top roof (0 = closed, 1 = open)
 * - Dynamic rain hydroplaning & wet tire grip multiplier
 */
export function computeWetGripPhysics({
  speedAbs = 0,
  wetness = 0,
  hydroplaningEnabled = true,
  hydroplaningStrength = 55,
  inPuddle = false,
} = {}) {
  const s = Math.max(0, Number(speedAbs) || 0);
  const w = Math.max(0, Math.min(1, Number(wetness) || 0));
  if (!hydroplaningEnabled || w <= 0.08) {
    return { gripMultiplier: 1.0, hydroplaning: false, lateralSlip: 0 };
  }
  const str = Math.max(0, Math.min(1, (Number(hydroplaningStrength) || 0) / 100));
  const puddleBoost = inPuddle ? 0.22 : 0;
  const speedFactor = Math.max(0, Math.min(1, (s - 12) / 36));
  const loss = Math.min(0.48, (w * 0.34 + puddleBoost) * speedFactor * (0.4 + str * 0.8));
  const gripMultiplier = Number(Math.max(0.52, 1 - loss).toFixed(3));
  const hydroplaning = loss >= 0.2 && s >= 20;
  const lateralSlip = hydroplaning ? Number(((loss - 0.14) * 1.15).toFixed(3)) : 0;
  return { gripMultiplier, hydroplaning, lateralSlip };
}

export class VehicleHardwareController {
  constructor() {
    this.headlightsOpen = false;
    this.roofOpen = false;
    this.headlightAnim = 0; // 0..1 smooth pod rotation
    this.roofAnim = 0; // 0..1 smooth roof fold
    this.autoHeadlights = true;
    this.lastGrip = { gripMultiplier: 1.0, hydroplaning: false, lateralSlip: 0 };
  }

  toggleHeadlights() {
    this.headlightsOpen = !this.headlightsOpen;
    return this.headlightsOpen;
  }

  toggleRoof() {
    this.roofOpen = !this.roofOpen;
    return this.roofOpen;
  }

  setAutoHeadlights(enabled) {
    this.autoHeadlights = Boolean(enabled);
  }

  update(dt = 0.016, { dayFactor = 0.5, vehicleMesh = null, speedAbs = 0, wetness = 0, settings = null, inPuddle = false } = {}) {
    const safeDt = Math.max(0, Math.min(0.2, Number(dt) || 0));
    if (settings && 'headlightsAutoEnabled' in settings) {
      this.autoHeadlights = Boolean(settings.headlightsAutoEnabled);
    }
    const targetLights = this.autoHeadlights ? (dayFactor < 0.38 || this.headlightsOpen ? 1 : 0) : (this.headlightsOpen ? 1 : 0);
    const targetRoof = this.roofOpen ? 1 : 0;

    const rate = safeDt * 4.5;
    this.headlightAnim += (targetLights - this.headlightAnim) * Math.min(1, rate);
    this.roofAnim += (targetRoof - this.roofAnim) * Math.min(1, rate);

    if (vehicleMesh?.userData) {
      if (vehicleMesh.userData.popUpPodL) {
        vehicleMesh.userData.popUpPodL.rotation.x = -this.headlightAnim * 0.72;
      }
      if (vehicleMesh.userData.popUpPodR) {
        vehicleMesh.userData.popUpPodR.rotation.x = -this.headlightAnim * 0.72;
      }
      if (vehicleMesh.userData.convertibleRoof) {
        vehicleMesh.userData.convertibleRoof.scale.y = Math.max(0.08, 1 - this.roofAnim * 0.92);
      }
    }

    this.lastGrip = computeWetGripPhysics({
      speedAbs,
      wetness,
      hydroplaningEnabled: settings?.hydroplaningEnabled !== false,
      hydroplaningStrength: settings?.hydroplaningStrength ?? 55,
      inPuddle,
    });

    return {
      headlightAnim: this.headlightAnim,
      roofAnim: this.roofAnim,
      headlightsRaised: this.headlightAnim > 0.5,
      roofDropped: this.roofAnim > 0.5,
      ...this.lastGrip,
    };
  }
}
