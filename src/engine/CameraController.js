import * as THREE from 'three';
import { clamp, lerp } from './Time.js';

const lerpAngle = (a, b, t) => {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

const _shoulderVec = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _testPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _vehicleCenter = new THREE.Vector3();

export class CameraController {
  constructor(camera, input, worldBuilder, settings = null) {
    this.camera = camera;
    this.input = input;
    this.worldBuilder = worldBuilder;
    this.settings = settings;

    this.yaw = 0;
    this.pitch = 0.18;
    this.shoulderSide = 1; // +1 right shoulder, -1 left shoulder
    this._shoulderTarget = 1;
    this._shoulderBlend = 1;
    this.shoulderOffset = 0.65;
    this.aiming = false;
    this.inVehicle = false;
    this.driveCameraMode = 'chase'; // 'chase' | 'hood' | 'cinematic'

    this.footDistance = 7.8;
    this.vehicleDistance = 10.5;
    this.aimDistance = 3.55;
    this.distance = this.footDistance;
    this.currentArmDist = this.footDistance;
    this.height = 3.15;
    this.targetHeight = 1.52;

    this.damping = 12;
    this.springDamping = 13;
    // Shoulder-swap eased transition state
    this._shoulderTarget = 1;
    this._shoulderBlend = 1;
    this._shoulderBlendRate = 8.5;
    // FOV kick state
    this._fovKick = 0;
    this._fovKickTarget = 0;
    // Micro camera roll
    this._roll = 0;
    // Wall-clip recovery
    this._armDistTarget = this.footDistance;
    this.baseFov = 62;
    this.aimFov = 46;

    this.shakeTime = 0;
    this.shakeDuration = 0.25;
    this.shakeIntensity = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;

    this._raycaster = new THREE.Raycaster();
    this._collisionMeshes = [];
    this._vehicleMeshes = [];
  }

  cycleDriveCameraMode() {
    const order = ['chase', 'hood', 'cinematic'];
    const idx = order.indexOf(this.driveCameraMode);
    this.driveCameraMode = order[(idx + 1) % order.length];
    return this.driveCameraMode;
  }

  setCollisionMeshes(meshes) {
    this._collisionMeshes = Array.isArray(meshes) ? meshes.filter(Boolean) : [];
  }

  setVehicleColliders(meshes) {
    this._vehicleMeshes = Array.isArray(meshes) ? meshes.filter(Boolean) : [];
  }

  addShake(intensity = 0.25, duration = 0.22) {
    if (typeof document !== 'undefined' && document.body && document.body.classList.contains('reduced-motion')) return;
    const maxShake = this._maxShake();
    if (maxShake <= 0) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity * maxShake);
    this.shakeDuration = Math.max(0.05, duration);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  addRecoil(pitch = 0, yaw = 0) {
    if (typeof document !== 'undefined' && document.body && document.body.classList.contains('reduced-motion')) return;
    this.recoilPitch = clamp((this.recoilPitch || 0) + pitch, -0.25, 0.35);
    this.recoilYaw = clamp((this.recoilYaw || 0) + yaw, -0.25, 0.25);
  }

  kickRecoil(pitch = 0, yaw = 0) {
    this.addRecoil(pitch, yaw);
  }

  _maxShake() {
    if (this.settings && typeof this.settings.get === 'function') {
      const v = this.settings.get('shakeIntensity');
      if (typeof v === 'number') return clamp(v, 0, 1);
      const legacy = this.settings.get('camera.shakeIntensity');
      if (typeof legacy === 'number') return clamp(legacy, 0, 1);
    }
    return 1;
  }

  _vehicleDistanceScale() {
    if (this.settings && typeof this.settings.get === 'function') {
      const v = this.settings.get('vehicleDistanceScale');
      if (typeof v === 'number') return clamp(v, 0.75, 1.4);
      const legacy = this.settings.get('camera.vehicleDistanceScale');
      if (typeof legacy === 'number') return clamp(legacy, 0.75, 1.4);
    }
    return 1.0;
  }

  setInVehicle(inVehicle) {
    this.inVehicle = Boolean(inVehicle);
    if (this.inVehicle) this.aiming = false;
  }

  swapShoulder() {
    this._shoulderTarget = this._shoulderTarget >= 0 ? -1 : 1;
    return this._shoulderTarget;
  }

  setAimFov(fov = 46) {
    const num = Number(fov);
    if (Number.isFinite(num) && num >= 22 && num <= 64) {
      this.aimFov = num;
    }
  }

  setAiming(aiming) {
    this.aiming = !this.inVehicle && Boolean(aiming);
  }

  _probeArmObstruction(origin, desired, fullDist) {
    if (fullDist <= 0.001) return fullDist;
    _rayDir.subVectors(desired, origin).divideScalar(fullDist);
    let safeDist = fullDist;
    const minDist = this.inVehicle ? 2.1 : 1.35;

    // 1. Real Three.js Raycaster against collidable scene/interior meshes when supplied
    if (this._collisionMeshes.length > 0) {
      this._raycaster.set(origin, _rayDir);
      this._raycaster.near = 0.15;
      this._raycaster.far = fullDist;
      const hits = this._raycaster.intersectObjects(this._collisionMeshes, true);
      if (hits && hits.length > 0) {
        safeDist = Math.min(safeDist, Math.max(minDist, hits[0].distance - 0.45));
      }
    }

    // 2. Sphere-cast sweep against procedural building AABBs & vehicle bounding boxes
    const checkR = this.inVehicle ? 1.25 : 0.65;
    const stepCount = 16;
    for (let i = 1; i <= stepCount; i++) {
      const testDist = (fullDist * i) / stepCount;
      if (testDist >= safeDist) break;
      _testPos.copy(origin).addScaledVector(_rayDir, testDist);

      let blocked = false;
      if (this.worldBuilder && this.worldBuilder.collidesWithBuildings) {
        blocked = this.worldBuilder.collidesWithBuildings(_testPos, checkR);
      }

      if (!blocked && !this.inVehicle && this._vehicleMeshes.length > 0) {
        for (let v = 0; v < this._vehicleMeshes.length; v++) {
          const vm = this._vehicleMeshes[v];
          if (!vm || !vm.visible) continue;
          _vehicleCenter.copy(vm.position);
          const dx = _testPos.x - _vehicleCenter.x;
          const dz = _testPos.z - _vehicleCenter.z;
          const dy = _testPos.y - (_vehicleCenter.y + 0.9);
          if (dx * dx + dz * dz < 4.2 && Math.abs(dy) < 1.25) {
            blocked = true;
            break;
          }
        }
      }

      if (blocked) {
        safeDist = Math.min(safeDist, Math.max(minDist, testDist - 0.5));
        break;
      }
    }

    return safeDist;
  }

  update(dt, targetPos, targetYaw, speed = 0, opts = {}) {
    const safeDt = clamp(dt || 0.016, 0, 0.05);
    const rotRate = 1 - Math.exp(-this.damping * safeDt);
    const springRate = 1 - Math.exp(-(this.inVehicle ? 6.8 : this.springDamping) * safeDt);

    const absSpeed = Math.abs(speed);
    const slipDeg = Number(opts.slipAngleDeg || 0);
    // Compute vehicle chase heading with subtle drift-lag toward velocity vector during wide drifts
    let chaseYaw = targetYaw;
    if (this.inVehicle && typeof opts.velocityYaw === 'number' && absSpeed > 6 && slipDeg > 8) {
      const driftBlend = clamp((slipDeg - 8) / 42, 0, 0.42);
      chaseYaw = lerpAngle(targetYaw, opts.velocityYaw, driftBlend);
    }

    const pointerLocked = Boolean(this.input && this.input.pointerLocked);
    const mouseIdleTime = this.input && typeof this.input.mouseIdleTime === 'number' ? this.input.mouseIdleTime : 99;
    const activelyLooking = pointerLocked && (!this.inVehicle || mouseIdleTime < 1.6);

    const recoilDecay = Math.exp(-6.5 * safeDt);
    this.recoilPitch *= recoilDecay;
    this.recoilYaw *= recoilDecay;
    if (Math.abs(this.recoilPitch) < 0.0001) this.recoilPitch = 0;
    if (Math.abs(this.recoilYaw) < 0.0001) this.recoilYaw = 0;

    if (activelyLooking) {
      this.yaw = lerpAngle(this.yaw, this.input.cameraYaw + this.recoilYaw, 1 - Math.exp(-20 * safeDt));
    } else if (this.inVehicle) {
      // Smooth auto-recenter behind vehicle once mouse rests or when driving normally
      const recenterRate = 1 - Math.exp(-(absSpeed > 2 ? 5.2 : 2.8) * safeDt);
      this.yaw = lerpAngle(this.yaw, chaseYaw, recenterRate);
      if (this.input && pointerLocked && mouseIdleTime >= 1.6) {
        this.input.cameraYaw = this.yaw;
      }
    } else {
      this.yaw = lerpAngle(this.yaw, targetYaw + this.recoilYaw, rotRate);
    }

    const basePitch = this.input && typeof this.input.cameraPitch === 'number' ? this.input.cameraPitch : this.pitch;
    this.pitch = clamp(basePitch + this.recoilPitch, -0.08, 0.62);

    const targetSide = this.inVehicle ? 0 : this._shoulderTarget;
    // Mount choreography blend & side dir (0 when not mid-entry/exit).
    const mountBlend = clamp(Number(opts.mountBlend) || 0, 0, 1);
    const mountSide = Number(opts.mountSide) || 0;
    // Eased shoulder-swap transition instead of snapping
    this._shoulderBlend = lerp(this._shoulderBlend, targetSide, 1 - Math.exp(-this._shoulderBlendRate * safeDt));
    const goalShoulder = this._shoulderBlend === 0 ? 0 : (this.aiming ? 0.78 * this._shoulderBlend : 0.62 * this._shoulderBlend);
    this.shoulderOffset = lerp(this.shoulderOffset, goalShoulder, springRate);

    const speedRatio = clamp(absSpeed / 45, 0, 1);
    const mode = this.inVehicle ? this.driveCameraMode : 'chase';
    const baseVehDist = lerp(9.2, 13.2, speedRatio) * this._vehicleDistanceScale();
    const vehicleDist = mode === 'hood' ? 0.6 : (mode === 'cinematic' ? baseVehDist * 1.18 : baseVehDist);
    const goalDist = this.inVehicle ? vehicleDist : (this.aiming ? this.aimDistance : this.footDistance);
    const baseVehHeight = lerp(4.1, 4.75, speedRatio);
    const goalHeight = this.inVehicle
      ? (mode === 'hood' ? 1.05 : (mode === 'cinematic' ? 2.1 : baseVehHeight))
      : (this.aiming ? 1.48 : 3.15);
    this.distance = lerp(this.distance, goalDist, springRate);
    this.height = lerp(this.height, goalHeight, springRate);

    const desiredTargetY = this.inVehicle
      ? (mode === 'hood' ? 1.15 : (mode === 'cinematic' ? 1.0 : 1.25))
      : (typeof opts.cameraHeight === 'number' ? opts.cameraHeight : 1.52);
    this.targetHeight = lerp(this.targetHeight, desiredTargetY, springRate);

    const reducedMotion = typeof document !== 'undefined' && document.body && document.body.classList.contains('reduced-motion');
    if (!reducedMotion && this.camera && typeof this.camera.updateProjectionMatrix === 'function') {
      const nitroKick = this.inVehicle && opts.boosting ? 7 : 0;
      const sprintKick = !this.inVehicle && opts.sprinting ? 5.5 : 0;
      const dodgeKick = !this.inVehicle && opts.dodging ? 3.5 : 0;
      const modeFovOffset = mode === 'hood' ? 6 : (mode === 'cinematic' ? -4 : 0);
      // Mount choreography: during door-swing entry/exit ease FOV wider and add
      // a gentle side-angle look-in; eases back to the base framing on completion.
      const mountFov = 9;
      const targetFov = this.aiming
        ? this.aimFov
        : this.baseFov + modeFovOffset + clamp((absSpeed - 10) * 0.36, 0, 12) + nitroKick
          + sprintKick + dodgeKick + mountBlend * mountFov;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-8 * safeDt));
        this.camera.updateProjectionMatrix();
      }
    }

    _shoulderVec.set(-Math.cos(this.yaw) * this.shoulderOffset, 0, Math.sin(this.yaw) * this.shoulderOffset);
    _camTarget.copy(targetPos).add(_shoulderVec);
    // Mount side-angle look-in: shift target perpendicular to facing during door swing.
    if (mountBlend > 0.001 && mountSide !== 0) {
      _camTarget.x += Math.cos(this.yaw) * mountSide * mountBlend * 0.85;
      _camTarget.z -= Math.sin(this.yaw) * mountSide * mountBlend * 0.85;
      _camTarget.y += mountBlend * 0.35;
    }
    const footBob = (!this.inVehicle && !reducedMotion && Number.isFinite(opts.footBob)) ? opts.footBob : 0;
    _camTarget.y += this.targetHeight + footBob;

    const pitchOffset = Math.sin(this.pitch) * this.distance * 0.65;
    _desiredPos.set(
      _camTarget.x - Math.sin(this.yaw) * this.distance,
      _camTarget.y + this.height * 0.58 - pitchOffset,
      _camTarget.z - Math.cos(this.yaw) * this.distance,
    );

    const fullDist = _camTarget.distanceTo(_desiredPos);
    const safeArmDist = this._probeArmObstruction(_camTarget, _desiredPos, fullDist);

    // Snap inward quickly on obstruction, recover smoothly when clear
    const armRate = safeArmDist < this.currentArmDist ? (1 - Math.exp(-24 * safeDt)) : (1 - Math.exp(-8 * safeDt));
    this.currentArmDist = lerp(this.currentArmDist, safeArmDist, armRate);

    if (fullDist > 0.001) {
      _rayDir.subVectors(_desiredPos, _camTarget).divideScalar(fullDist);
      this.camera.position.copy(_camTarget).addScaledVector(_rayDir, this.currentArmDist);
    } else {
      this.camera.position.copy(_desiredPos);
    }

    // Terrain / ground floor clearance so camera never dips under hills/Coral Keys/ground
    const groundY = this.worldBuilder && this.worldBuilder.groundHeightAt
      ? this.worldBuilder.groundHeightAt(this.camera.position.x, this.camera.position.z)
      : 0;
    const minCamY = groundY + 0.55;
    if (this.camera.position.y < minCamY) {
      this.camera.position.y = minCamY;
    }

    const lookAheadDist = this.inVehicle && this.driveCameraMode === 'hood' ? 18 : (this.aiming ? 6 : 2.5);
    _lookTarget.set(
      _camTarget.x + Math.sin(this.yaw) * lookAheadDist,
      _camTarget.y + (this.aiming ? 0.06 : 0.2),
      _camTarget.z + Math.cos(this.yaw) * lookAheadDist,
    );
    this.camera.lookAt(_lookTarget);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - safeDt);
      const decay = this.shakeTime > 0 ? this.shakeIntensity * (this.shakeTime / this.shakeDuration) : 0;
      this.camera.position.x += (Math.random() - 0.5) * decay;
      this.camera.position.y += (Math.random() - 0.5) * decay * 0.7;
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }
  }
}
