import * as THREE from 'three';

/**
 * Coordinates GameApp's follow camera, shop/wardrobe 3D turntable orbit, and attract flyover math.
 */
export class CameraRigController {
  constructor(app) {
    this.app = app;
    this._camTarget = new THREE.Vector3();
    this._showcaseCamPos = new THREE.Vector3();
    this._showcaseLookAt = new THREE.Vector3();
    this._animOpts = {
      cameraHeight: 1.52,
      velocityYaw: 0,
      slipAngleDeg: 0,
      boosting: false,
      sprinting: false,
      dodging: false,
      footBob: 0,
    };
  }

  updateFollowCamera(dt) {
    const { app } = this;
    const focus = app.getFocusPosition();
    const target = this._camTarget.copy(focus);
    const yaw = app.playerState.inPlane
      ? app.aircraft.state.yaw
      : (app.playerState.inBoat
        ? app.boat.state.yaw
        : (app.playerState.inVehicle ? app.carState.yaw : app.playerState.yaw));
    const speed = app.playerState.inPlane
      ? Math.abs(app.aircraft.state.velocity)
      : (app.playerState.inBoat
        ? Math.abs(app.boat.state.velocity)
        : (app.playerState.inVehicle
          ? Math.abs(app.carState.velocity)
          : Math.hypot(app.playerState.velocity.x, app.playerState.velocity.z)));
    this._animOpts.cameraHeight = app.playerState.inPlane ? 1.6 : app.playerState.cameraHeight;
    this._animOpts.velocityYaw = app.playerState.inVehicle ? app.carState.velocityYaw : yaw;
    this._animOpts.slipAngleDeg = app.playerState.inVehicle ? (app.carState.slipAngleDeg || 0) : 0;
    this._animOpts.boosting = Boolean(app.playerState.inVehicle && (app.carState?.boosting || app._nitroFlameTimer > 0));
    this._animOpts.sprinting = Boolean(!app.playerState.inVehicle && !app.playerState.inBoat && !app.playerState.inPlane && app.playerState.sprinting);
    this._animOpts.dodging = Boolean(!app.playerState.inVehicle && app.playerState.dodging);
    this._animOpts.footBob = (!app.playerState.inVehicle && !app.playerState.inBoat && !app.playerState.inPlane)
      ? (Number(app.playerState.footBobOffset) || 0)
      : 0;

    // Mount choreography: eased FOV widening + side-angle look-in during door swing.
    const mountSeq = app._mountSeq;
    const entry = mountSeq && mountSeq.entry;
    const exit = mountSeq && mountSeq.exit;
    if (entry && entry.active && (entry.phase === 'approach' || entry.phase === 'enter')) {
      const rawT = Math.min(1, Math.max(0, (app.totalTime - entry.startTime) / Math.max(0.001, entry.duration)));
      const p = entry.phase === 'approach'
        ? Math.sin(rawT * Math.PI) // peaks mid door-swing
        : 0.35;
      this._animOpts.mountBlend = p;
      this._animOpts.mountSide = entry.doorSide === 'passenger' ? -1 : 1;
    } else if (exit && exit.active) {
      this._animOpts.mountBlend = 0.5;
      this._animOpts.mountSide = exit.doorSide === 'passenger' ? -1 : 1;
    } else {
      this._animOpts.mountBlend = 0;
      this._animOpts.mountSide = 0;
    }

    const inRide = Boolean(app.playerState.inVehicle || app.playerState.inBoat || app.playerState.inPlane);
    if (app.cockpitMode && inRide && app.renderer?.camera) {
      const eyeY = app.playerState.inPlane ? 1.75 : (app.playerState.inBoat ? 1.45 : 1.18);
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const camX = target.x + fwdX * 0.45;
      const camZ = target.z + fwdZ * 0.45;
      this._showcaseCamPos.set(camX, target.y + eyeY, camZ);
      this._showcaseLookAt.set(target.x + fwdX * 18, target.y + eyeY - 0.12, target.z + fwdZ * 18);
      const alpha = 1 - Math.exp(-16 * Math.max(0.001, dt));
      app.renderer.camera.position.lerp(this._showcaseCamPos, alpha);
      app.renderer.camera.lookAt(this._showcaseLookAt);
      app.input.cameraYaw = yaw;
      app.input.cameraPitch = 0;
      return;
    }

    app.cameraController.update(dt, target, yaw, speed, this._animOpts);
    if (!app.input.pointerLocked) {
      app.input.cameraYaw = app.cameraController.yaw;
    }
    app.input.cameraPitch = app.cameraController.pitch;
  }

  updateShopShowcase(dt) {
    const { app } = this;
    if (!app._shopOrbitDrag) {
      if (app._shopOrbitGraceTimer > 0) {
        app._shopOrbitGraceTimer = Math.max(0, app._shopOrbitGraceTimer - dt);
      } else {
        app._shopOrbitAngle += dt * 0.42;
      }
    }
    const mode = app._shopPreviewMode;
    const isBoat = mode === 'boat' && app.boatMesh;
    const isWardrobe = !isBoat && (mode === 'wardrobe' || !app.playerCar?.visible);
    const subject = isBoat ? app.boatMesh : (isWardrobe ? app.player : app.playerCar);
    if (!subject || !app.renderer?.camera) return;

    const radius = isBoat ? 8.2 : (isWardrobe ? 2.55 : 4.45);
    const height = isBoat ? 2.6 : (isWardrobe ? 1.28 : 1.55);
    const lookY = isBoat ? 0.65 : (isWardrobe ? 1.05 : 0.85);
    const camX = subject.position.x + Math.sin(app._shopOrbitAngle) * radius;
    const camZ = subject.position.z + Math.cos(app._shopOrbitAngle) * radius;
    const sideOffset = isBoat ? 1.6 : (isWardrobe ? 0.52 : 0.95);
    const rx = Math.cos(app._shopOrbitAngle) * sideOffset;
    const rz = -Math.sin(app._shopOrbitAngle) * sideOffset;

    this._showcaseCamPos.set(camX, subject.position.y + height, camZ);
    this._showcaseLookAt.set(subject.position.x - rx, subject.position.y + lookY, subject.position.z - rz);
    const alpha = 1 - Math.exp(-7 * Math.max(0.001, dt));
    app.renderer.camera.position.lerp(this._showcaseCamPos, alpha);
    app.renderer.camera.lookAt(this._showcaseLookAt);
  }
}
