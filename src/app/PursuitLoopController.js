import * as THREE from 'three';
import { wantedSystem } from '../gameplay/WantedSystem.js';
import { TacticalPursuitSystem } from '../gameplay/TacticalPursuitSystem.js';
import { audio } from '../audio/AudioSystem.js';
import { eventBus } from './EventBus.js';

const PRECINCT_SPAWNS = Object.freeze([
  { id: 'precinct.marina', name: 'Marina Precinct', position: [-68, 0, -14] },
  { id: 'precinct.downtown', name: 'Downtown Precinct', position: [42, 0, -32] },
]);

/**
 * Coordinates wanted/heat evaluation, police unit dispatch/collisions, siren audio,
 * and full arrest consequences. Extracted from GameApp to keep the main loop modular.
 */
export class PursuitLoopController {
  constructor(app) {
    this.app = app;
    this._tempPoliceVel = new THREE.Vector3();
    this._respawnPos = new THREE.Vector3();
    this._perfContext = { qualityPreset: 'auto', avgFps: 60, p95Ms: 16, isSoftwareGl: false };
    this._wantedUpdateOpts = { ownedSafehouses: [], hasPoliceLOS: false, spotlightLocked: false };
    this._lastWantedLevel = 0;
    this._lastWantedActive = false;
    this.tactical = null;
    this._prevClosestDist = 40;
  }

  update(dt) {
    const { app } = this;
    const target = app.getFocusPosition();
    const playerSpeed = app.playerState.inVehicle
      ? Math.abs(app.carState.velocity)
      : Math.hypot(app.playerState.velocity.x, app.playerState.velocity.z);
    const playerVel = app.playerState.inVehicle && app.vehicle ? app.vehicle.velVec : app.playerState.velocity;

    const perfStats = app.renderer?.telemetry ? app.renderer.telemetry.getPercentiles() : null;
    this._perfContext.qualityPreset = app.settings?.settings?.qualityPreset || 'auto';
    this._perfContext.avgFps = app.lastFps || 60;
    this._perfContext.p95Ms = perfStats ? perfStats.p95Ms : 16;
    this._perfContext.isSoftwareGl = Boolean(app.renderer?.isSoftwareGl);

    this._wantedUpdateOpts.ownedSafehouses = app._getOwnedSafehousesCached?.() || [];
    this._wantedUpdateOpts.hasPoliceLOS = app.police.hasAnyLineOfSight(target);
    this._wantedUpdateOpts.spotlightLocked = Boolean(app.police.spotlightLocked);

    wantedSystem.update(dt, target, app.playerState.inVehicle, playerSpeed, app.police, this._wantedUpdateOpts);

    const result = app.police.update(
      dt,
      wantedSystem.getLastKnownPos() || target,
      wantedSystem.getLevel(),
      app.playerState.inVehicle,
      playerSpeed,
      target,
      app.worldBuilder,
      this._perfContext,
      playerVel,
    );

    if (app.playerState.inVehicle && app.physics) {
      const pVel = this._tempPoliceVel;
      for (const unit of app.police.getUnits()) {
        if (unit.state === 'idle') continue;
        pVel.set(Math.sin(unit.mesh.rotation.y) * unit.velocity, 0, Math.cos(unit.mesh.rotation.y) * unit.velocity);
        const imp = app.physics.resolveCircleImpulse(
          app.playerCar.position,
          app.vehicle.velVec,
          app.vehicle.def.mass || 1.2,
          1.55,
          unit.mesh.position,
          pVel,
          1.35,
          1.55,
          0.45,
        );
        if (imp > 0) {
          unit.velocity = Math.hypot(pVel.x, pVel.z) * 0.5;
          if (imp > 4) {
            app.vehicle.takeDamage(Math.min(18, Math.round(imp * 0.5)));
            if (app.particles) app.particles.emitSparks(unit.mesh.position);
            if (app.cameraController) app.cameraController.addShake(Math.min(0.4, imp * 0.025), 0.22);
            audio.playImpact();
          }
        }
      }
    }

    if (app.playerState.inVehicle && app.police?.checkSpikeStripHit) {
      if ((app.carState._punctureTimer || 0) <= 0 && app.police.checkSpikeStripHit(app.playerCar.position, 1.35)) {
        app.carState._punctureTimer = 12;
        this._hitSpikesThisChase = true;
        if (app.particles) app.particles.emitSparks(app.playerCar.position);
        if (app.cameraController) app.cameraController.addShake(0.32, 0.25);
        audio.playImpact();
        app.hud?.toast?.('TIRE PUNCTURED · 12S RECOVERY');
      }
    }

    if (!this.tactical && app.renderer?.scene) {
      this.tactical = new TacticalPursuitSystem(app.renderer.scene);
    }
    if (this.tactical) {
      const tacState = this.tactical.update(dt, {
        wantedLevel: wantedSystem.getLevel(),
        playerPos: target,
        playerVel,
        spotlightLocked: Boolean(app.police.spotlightLocked),
        inVehicle: Boolean(app.playerState.inVehicle),
      });
      app._chopperLockIntensity = tacState.chopperLockIntensity;
      if (app.playerState.inVehicle && this.tactical.checkBarricadeCollision(app.playerCar.position, 1.45)) {
        app.carState.velocity *= 0.48;
        app.vehicle?.takeDamage?.(14);
        app.particles?.emitSparks?.(app.playerCar.position);
        app.cameraController?.addShake?.(0.38, 0.28);
        audio.playImpact();
        app.hud?.toast?.('ROADBLOCK BREACHED');
      }
    }

    let closestPoliceDist = 90;
    let anyActive = false;
    for (const u of app.police.getUnits()) {
      if (u.state !== 'idle' && u.state !== 'patrol' && u.state !== 'cooldown') {
        anyActive = true;
        if (u.mesh?.position) {
          const d = Math.hypot(u.mesh.position.x - target.x, u.mesh.position.z - target.z);
          if (d < closestPoliceDist) closestPoliceDist = d;
        }
      }
    }
    const closingSpeed = dt > 0.001 ? (this._prevClosestDist - closestPoliceDist) / dt : 0;
    this._prevClosestDist = closestPoliceDist;
    audio.setSiren(anyActive && app.playerState.inVehicle);
    if (anyActive && app.playerState.inVehicle && typeof audio.updateSiren === 'function') {
      audio.updateSiren(dt, {
        distance: closestPoliceDist,
        closingSpeed,
        wantedLevel: wantedSystem.getLevel(),
      });
    }
    const chopperActive = wantedSystem.getLevel() >= 5;
    audio.setChopperRotor?.(chopperActive, chopperActive ? (app.police.spotlightLocked ? 18 : 42) : 95);
    if (chopperActive) audio.updateChopperRotor?.(dt);

    if (result.arrest) {
      this._handleArrest(target);
      this._chaseMaxLevel = 0;
      this._hitSpikesThisChase = false;
    }

    if (result.pursuitDistance !== null && result.pursuitDistance < 4.5 && app.playerState.inVehicle) {
      app.carState.velocity *= 0.988;
    }

    const prevLevel = this._lastWantedLevel;
    app.playerState.wanted = wantedSystem.getLevel();
    if (app.playerState.wanted > (this._chaseMaxLevel || 0)) {
      this._chaseMaxLevel = app.playerState.wanted;
    }
    const wantedActive = wantedSystem.isActive();
    if (prevLevel > 0 && app.playerState.wanted === 0 && !result.arrest && app.careerStats) {
      app.careerStats.pursuitsEscaped = (app.careerStats.pursuitsEscaped || 0) + 1;
      if ((this._chaseMaxLevel || 0) >= 3) {
        app.careerStats.roadblocksPassed = (app.careerStats.roadblocksPassed || 0) + 1;
      }
      if ((this._chaseMaxLevel || 0) >= 4 && !this._hitSpikesThisChase) {
        app.careerStats.spikesDodged = (app.careerStats.spikesDodged || 0) + 1;
      }
      this._chaseMaxLevel = 0;
      this._hitSpikesThisChase = false;
      app.evaluateCareerProgress?.();
    }
    if (app.playerState.wanted !== this._lastWantedLevel || wantedActive !== this._lastWantedActive) {
      this._lastWantedLevel = app.playerState.wanted;
      this._lastWantedActive = wantedActive;
      eventBus.emit('wanted:changed', {
        level: app.playerState.wanted,
        active: wantedActive,
        reason: wantedSystem.lastHeatReason || 'clear',
        heat: wantedSystem.getHeat(),
      });
    }
    app.hud.setWanted(app.playerState.wanted);
    const wantedHud = wantedSystem.getHudSummary();
    if (wantedHud && wantedHud.active) {
      app.hud.setLawStatus(wantedHud);
    } else if (app.trafficLaw) {
      app.hud.setLawStatus(app.trafficLaw.getHudLabel());
    }
  }

  _handleArrest(target) {
    const { app } = this;
    app.saveManager?.beginFragileTransition?.('arrest');
    try {
      const fine = Math.min(500, app.economy.getCash());
      app.economy.spendCash(fine, 'police:arrest');
      app.playerState.cash = app.economy.getCash();
      app.economy.stats.arrests = (app.economy.stats.arrests || 0) + 1;

      let impoundedMsg = '';
      if (app.playerState.inVehicle && app.playerCar) {
        const defId = app.playerCar.userData?.defId || 'vehicle.coupe';
        app.playerState.inVehicle = false;
        app.player.visible = true;
        app.playerCar.userData.playerInCar = false;
        app.cameraController?.setAiming?.(false);
        app.cameraController?.setInVehicle?.(false);
        if (app.economy.ownsVehicle(defId)) {
          app.economy.impoundVehicle(defId);
          app.playerCar.visible = false;
          impoundedMsg = ' · VEHICLE IMPOUNDED';
        }
      }

      if (app.mission.isActive()) {
        app.failMission('player-arrested');
      }
      if (app.activitySystem?.isActive?.()) {
        app.activitySystem.fail('arrested');
      }
      if (app.turfWarController?.isRaidActive?.()) {
        app.turfWarController.failActiveRaid('arrested');
      }

      let bestPrecinct = PRECINCT_SPAWNS[0];
      let bestDist = Infinity;
      for (const pr of PRECINCT_SPAWNS) {
        const d = Math.hypot(target.x - pr.position[0], target.z - pr.position[2]);
        if (d < bestDist) {
          bestDist = d;
          bestPrecinct = pr;
        }
      }
      const respawnPos = this._respawnPos.set(bestPrecinct.position[0], 0, bestPrecinct.position[2]);
      for (let a = 0; a < 12; a++) {
        if (!app.worldBuilder?.collidesWithBuildings?.(respawnPos, 1.0)) break;
        const ang = (a / 12) * Math.PI * 2;
        respawnPos.set(bestPrecinct.position[0] + Math.cos(ang) * 4, 0, bestPrecinct.position[2] + Math.sin(ang) * 4);
      }
      app.player.position.copy(respawnPos);
      app.playerState.velocity.set(0, 0, 0);
      if (app.combat) app.combat.playerInvulnTimer = 3.5;

      wantedSystem.setWanted(0);
      app.playerState.wanted = 0;
      app.police.deactivateAll();
      app._flashInteriorFade?.();
      app.hud.setWanted(0);
      app.hud.toast(`ARRESTED · $${fine} BAIL${impoundedMsg}`);
      app.hud.update(app.playerState, app.carState, app.mission, app.districtFor(app.getFocusPosition()));
      app.saveManager.save(app.buildSavePayload());
    } finally {
      app.saveManager?.endFragileTransition?.('arrest');
    }
  }
}
