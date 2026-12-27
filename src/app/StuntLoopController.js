import { resolveStuntLandingRamp } from '../actors/RaycastVehicleController.js';

/**
 * Coordinates drift bonus payouts, unique stunt jump tracking, and slow-mo apex timing.
 * Extracted from GameApp to keep the main loop modular and ready for Wave 2 speed traps.
 */
export class StuntLoopController {
  constructor(app) {
    this.app = app;
    this.slowMoTimer = 0;
  }

  getSimScale(dt, baseScale = 1.0) {
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      return Math.min(baseScale, 0.45);
    }
    return baseScale;
  }

  processVehicleBonuses() {
    const { app } = this;
    if (!app?.carState || !app?.economy) return;

    if (app.carState.lastDriftReward) {
      const bonus = app.carState.lastDriftReward;
      app.carState.lastDriftReward = 0;
      app.economy.addCash(bonus, 'drift');
      if (app.careerStats) app.careerStats.totalEarnings = (app.careerStats.totalEarnings || 0) + bonus;
      app.playerState.cash = app.economy.getCash();
      app.hud?.toast?.(`DRIFT BONUS · +$${bonus}`);
      app.evaluateCareerProgress?.();
    }

    if (app.carState.lastStuntReward) {
      const bonus = app.carState.lastStuntReward;
      app.carState.lastStuntReward = 0;
      app.economy.addCash(bonus, 'stunt');
      if (app.careerStats) {
        app.careerStats.stuntCount = (app.careerStats.stuntCount || 0) + 1;
        app.careerStats.totalEarnings = (app.careerStats.totalEarnings || 0) + bonus;
      }
      const ramps = app.worldBuilder?.getStuntRamps?.() || [];
      const uniqueRamp = resolveStuntLandingRamp(ramps, app.carState, app.playerCar?.position, 28);
      app.carState.lastLaunchRampId = null;
      if (uniqueRamp && !app.completedStuntJumps.has(uniqueRamp.id)) {
        app.completedStuntJumps.add(uniqueRamp.id);
        const uCash = uniqueRamp.bonusCash || 500;
        app.economy.addCash(uCash, `stunt-unique:${uniqueRamp.id}`);
        if (app.careerStats) app.careerStats.totalEarnings = (app.careerStats.totalEarnings || 0) + uCash;
        this.slowMoTimer = 0.55;
        app.playerState.cash = app.economy.getCash();
        app.hud?.toast?.(`UNIQUE STUNT JUMP · ${uniqueRamp.name.toUpperCase()} (+$${bonus + uCash})`);
        app.saveGame?.();
      } else {
        app.playerState.cash = app.economy.getCash();
        app.hud?.toast?.(`STUNT JUMP · +$${bonus}`);
      }
      app.evaluateCareerProgress?.();
      app.cameraController?.addShake?.(0.28, 0.22);
    }
  }
}
