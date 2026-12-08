import * as THREE from 'three';
import { clamp, lerp } from '../engine/Time.js';
import { AnimationGraph } from './AnimationGraph.js';
import { audio } from '../audio/AudioSystem.js';
import { makeHumanoid as makeSkeletonHumanoid, characterOutfits, outfitFromSaveRecord } from './CharacterModel.js';

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (min, max) => min + Math.random() * (max - min);

export function makeHumanoid(clothing = 0x315c67, isPlayer = false, outfitId = 'outfit.default', faceVariant = 'face.default') {
  // The public makeHumanoid surface keeps the old signature so existing callers and
  // tests keep working. Under the hood it uses the skeleton-driven original rig so the
  // character is rigged, not a still image or concept-art plane.
  const outfit = outfitFromSaveRecord({ outfitId });
  const outfitColor = typeof clothing === 'number' ? clothing : outfit.top;
  const group = makeSkeletonHumanoid(outfitId, faceVariant, isPlayer);
  // Honor the legacy single-color clothing argument by tinting the top material when a
  // legacy caller still passes a color instead of an outfit id.
  if (typeof clothing === 'number') {
    const top = group.userData.rig && group.userData.rig.chest;
    if (top && top.material) top.material.color.setHex(clothing);
  }
  return group;
}

export function makeCar(color = 0xd54d46, police = false) {
  const group = new THREE.Group();
  // Enhanced car paint with more realistic clearcoat and anisotropy for Vice City shine
  const paint = new THREE.MeshPhysicalMaterial({ 
    color, 
    roughness: 0.18, 
    metalness: 0.5, 
    clearcoat: 1.0, 
    clearcoatRoughness: 0.08,
    reflectivity: 1.0,
    ior: 1.5
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, .62, 4.15), paint);
  body.position.y = .76; body.castShadow = true; group.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.64, .72, 2.12), mat(police ? 0x2b3540 : 0x7e9ca5, .26, .16, { transparent: true, opacity: .8 }));
  cabin.position.set(0, 1.37, -.18); cabin.castShadow = true; group.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, .13, 1.8), paint); roof.position.set(0, 1.76, -.18); group.add(roof);
  const bump = new THREE.Mesh(new THREE.BoxGeometry(2.16, .18, .3), mat(0x242d35, .55, .25));
  bump.position.set(0, .48, 2.08); group.add(bump); const bump2 = bump.clone(); bump2.position.z = -2.08; group.add(bump2);
  const wheelGeo = new THREE.CylinderGeometry(.42, .42, .28, 12);
  const wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wheel = new THREE.Mesh(wheelGeo, mat(0x15191e, .95)); wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.08, .46, sz * 1.3); wheel.castShadow = true; group.add(wheel); wheels.push(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .3, 10), mat(0x9da7aa, .35, .6)); hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); group.add(hub);
  }
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffefcb, emissive: 0xffc36d, emissiveIntensity: .85 });
  for (const x of [-.7, .7]) { const light = new THREE.Mesh(new THREE.BoxGeometry(.36, .18, .08), headMat); light.position.set(x, .84, 2.11); group.add(light); }
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff655d, emissive: 0xd83232, emissiveIntensity: .7 });
  for (const x of [-.7, .7]) { const light = new THREE.Mesh(new THREE.BoxGeometry(.36, .18, .08), tailMat); light.position.set(x, .84, -2.11); group.add(light); }
  if (police) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.9, .15, .3), mat(0x1c2632)); bar.position.set(0, 1.88, -.15); group.add(bar);
    const red = new THREE.Mesh(new THREE.BoxGeometry(.36, .14, .24), new THREE.MeshStandardMaterial({ color: 0xff404b, emissive: 0xff1026, emissiveIntensity: 1.7 })); red.position.set(-.25, 1.98, -.15); group.add(red);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(.36, .14, .24), new THREE.MeshStandardMaterial({ color: 0x409bff, emissive: 0x165aff, emissiveIntensity: 1.7 })); blue.position.set(.25, 1.98, -.15); group.add(blue);
    group.userData.siren = [red, blue];
  }
  group.userData.wheels = wheels;
  return group;
}

export class CharacterController {
  constructor(mesh, worldBuilder, physics = null) {
    this.mesh = mesh;
    this.worldBuilder = worldBuilder;
    this.physics = physics;
    this.state = { velocity: v3(), yaw: 0, health: 100, stamina: 100, cash: 2450, wanted: 0, inVehicle: false, moving: false, swimming: false, crouch: false, prone: false, stumble: false, turnRate: 0 };
    this.mesh.position.set(0, 0, 53);
    this.verticalVel = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this._prevJumpHeld = false;
    this._prevProneHeld = false;
    this.sprintExhausted = false;
    this.crouch = false;
    this.crouchTimer = 0;
    this.prone = false;
    this.stumbleTimer = 0;
    this.customCollisionBoxes = null;
    this.customBounds = null;
    this.anim = new AnimationGraph(this.mesh.userData);
  }

  setInteriorCollision(boxes, bounds) {
    this.customCollisionBoxes = boxes;
    this.customBounds = bounds;
  }

  clearInteriorCollision() {
    this.customCollisionBoxes = null;
    this.customBounds = null;
  }

  update(dt, input, cameraYaw) {
    if (this.state.inVehicle) return;
    this.crouchTimer = Math.max(0, this.crouchTimer - dt);
    this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (typeof input.isPressed === 'function' && input.isPressed('KeyC')) {
      this.crouchTimer = Math.max(this.crouchTimer, 0.25);
      this.prone = false;
    }
    const proneHeld = typeof input.isPressed === 'function' && input.isPressed('KeyZ');
    if (proneHeld && !this._prevProneHeld) {
      this.prone = !this.prone;
      if (this.prone) this.crouchTimer = 0;
    }
    this._prevProneHeld = proneHeld;

    const inInterior = Boolean(this.customCollisionBoxes);
    const waterDepth = (!inInterior && this.worldBuilder && this.worldBuilder.getWaterDepthAt)
      ? this.worldBuilder.getWaterDepthAt(this.mesh.position.x, this.mesh.position.z)
      : 0;
    const isSwimming = waterDepth > 0.75;
    this.state.swimming = isSwimming;
    if (this.mesh.userData) this.mesh.userData.swimming = isSwimming;

    const forward = v3(Math.sin(cameraYaw), 0, Math.cos(cameraYaw));
    const right = v3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const move = v3();
    if (input.isPressed('KeyW') || input.isPressed('ArrowUp')) move.add(forward);
    if (input.isPressed('KeyS') || input.isPressed('ArrowDown')) move.sub(forward);
    if (input.isPressed('KeyD') || input.isPressed('ArrowRight')) move.add(right);
    if (input.isPressed('KeyA') || input.isPressed('ArrowLeft')) move.sub(right);
    this.state.moving = move.lengthSq() > .001;
    if (this.state.moving) move.normalize();
    const wantSprint = input.sprintHeld() && this.state.moving;
    if (this.state.stamina === undefined) this.state.stamina = 100;

    if (isSwimming) {
      const drainRate = wantSprint ? 24 : 12;
      this.state.stamina = Math.max(0, this.state.stamina - drainRate * dt);
      if (this.state.stamina <= 0) {
        this.state.health = Math.max(0, (this.state.health ?? 100) - 8 * dt);
      }
      this.sprintExhausted = this.state.stamina <= 0;
    } else if (wantSprint && !this.sprintExhausted && this.state.stamina > 0) {
      this.state.stamina = Math.max(0, this.state.stamina - 22 * dt);
      if (this.state.stamina === 0) this.sprintExhausted = true;
    } else {
      this.state.stamina = Math.min(100, this.state.stamina + 18 * dt);
      if (this.state.stamina >= 15) this.sprintExhausted = false;
    }

    const sprint = wantSprint && !this.sprintExhausted && !this.prone && !this.crouch;
    const targetSpeed = isSwimming
      ? (sprint ? 6.5 : 4.8)
      : (this.prone ? 2.1 : (this.crouch ? 3.8 : (sprint ? 11.2 : 7.2)));
    const desired = move.multiplyScalar(targetSpeed);
    const accel = isSwimming ? 8 : (this.state.moving ? 13 : 18);
    this.state.velocity.x = lerp(this.state.velocity.x, desired.x, clamp(dt * accel, 0, 1));
    this.state.velocity.z = lerp(this.state.velocity.z, desired.z, clamp(dt * accel, 0, 1));
    this.mesh.position.x += this.state.velocity.x * dt;
    this.mesh.position.z += this.state.velocity.z * dt;

    if (this.physics) {
      const colOpts = inInterior
        ? {
            customBoxes: this.customCollisionBoxes,
            minX: this.customBounds.minX,
            maxX: this.customBounds.maxX,
            minZ: this.customBounds.minZ,
            maxZ: this.customBounds.maxZ,
          }
        : { allowWater: true };
      const impact = this.physics.resolveBuildingCollision(this.mesh.position, this.state.velocity, 0.48, 0.05, colOpts);
      if (impact > 7.5 && sprint) this.stumbleTimer = Math.max(this.stumbleTimer, 0.48);
      if (!inInterior) this.physics.collideWithProps(this.mesh.position, this.state.velocity, 0.5);
    } else if (!inInterior) {
      if (this.worldBuilder.collidesWithBuildings(v3(this.mesh.position.x, 0, this.mesh.position.z), .48, { allowWater: true })) {
        this.mesh.position.x -= this.state.velocity.x * dt;
        this.mesh.position.z -= this.state.velocity.z * dt;
        this.state.velocity.set(0, 0, 0);
      }
    }

    if (isSwimming) {
      this.verticalVel = 0;
      this.grounded = true;
      this.crouch = false;
      this.prone = false;
      this.mesh.position.y = lerp(this.mesh.position.y, -0.35, clamp(dt * 8, 0, 1));
    } else {
      // Jump with coyote time (0.12s) & jump buffering (0.12s)
      const jumpHeld = input.brakeHeld();
      if (jumpHeld && !this._prevJumpHeld) {
        this.jumpBufferTimer = 0.12;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }
      this._prevJumpHeld = jumpHeld;

      if (this.grounded) {
        this.coyoteTimer = 0.12;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.verticalVel = 8.4;
        this.grounded = false;
        this.prone = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
      }
      const prevVertVel = this.verticalVel;
      this.verticalVel -= 22 * dt;
      this.mesh.position.y += this.verticalVel * dt;

      let groundY = (!inInterior && this.worldBuilder && this.worldBuilder.groundHeightAt)
        ? this.worldBuilder.groundHeightAt(this.mesh.position.x, this.mesh.position.z)
        : 0;
      const ramps = (!inInterior && this.worldBuilder.getStuntRamps) ? this.worldBuilder.getStuntRamps() : [];
      for (const r of ramps) {
        const dx = this.mesh.position.x - r.x;
        const dz = this.mesh.position.z - r.z;
        if (Math.abs(dx) < r.hx && Math.abs(dz) < r.hz) {
          const t = clamp((dz + r.hz) / (r.hz * 2), 0, 1);
          groundY = Math.max(groundY, t * r.height);
        }
      }
      if (this.mesh.position.y <= groundY) {
        if (!this.grounded && prevVertVel < -14) {
          this.stumbleTimer = Math.max(this.stumbleTimer, 0.5);
        }
        this.mesh.position.y = groundY;
        this.verticalVel = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }

      if (this.crouchTimer > 0 && this.grounded && !this.prone) {
        this.crouch = true;
        this.crouchTimer = Math.max(0, this.crouchTimer - dt);
      } else {
        this.crouch = false;
      }
    }

    const prevYaw = this.state.yaw || 0;
    const nextYaw = this.state.moving ? Math.atan2(this.state.velocity.x, this.state.velocity.z) : cameraYaw;
    const yawDiff = ((nextYaw - prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.state.turnRate = dt > 0.0001 ? yawDiff / dt : 0;
    this.state.yaw = nextYaw;
    this.state.crouch = this.crouch;
    this.state.prone = this.prone;
    this.state.stumble = this.stumbleTimer > 0;
    this.mesh.rotation.y = this.state.yaw;
    const speed = Math.hypot(this.state.velocity.x, this.state.velocity.z);
    if (!this.mesh.userData || !this.mesh.userData.managedByMixer) {
      this.anim.setSpeed(speed, sprint);
      this.anim.update(dt, speed);
    }
  }
}

export class VehicleController {
  constructor(mesh, worldBuilder, vehicleDef, physics = null) {
    this.mesh = mesh;
    this.worldBuilder = worldBuilder;
    this.physics = physics;
    this.def = vehicleDef || { maxSpeed: 42, acceleration: 25, reverseMax: -13, brakeForce: 4.8, steerRate: 5.5, steerMult: 1.55, tractionMin: 0.25, tractionMax: 1.25, mass: 1.0, health: 100 };
    this._lastImpact = 0;
    this.velVec = v3();
    this.state = {
      velocity: 0,
      yaw: 0,
      steer: 0,
      maxSpeed: this.def.maxSpeed,
      boost: 100,
      boosting: false,
      verticalVel: 0,
      airborne: false,
      airTime: 0,
      driftTime: 0,
      health: this.def.health,
      damaged: false,
      engineOn: false,
      gear: 1,
    };
  }

  setEngine(on) {
    this.state.engineOn = on;
  }

  takeDamage(amount) {
    this.state.health = Math.max(0, this.state.health - amount);
    if (this.state.health <= 40 && !this.state.damaged) {
      this.state.damaged = true;
      this.applyDamageVisuals();
    }
  }

  applyDamageVisuals() {
    const paint = this.mesh.children.find(c => c.geometry && c.geometry.parameters && c.geometry.parameters.width === 2.1);
    if (paint && paint.material) paint.material.color.setHex(0x7a2d2d);
  }

  update(dt, input, wetness = 0) {
    if (!this.mesh.userData.playerInCar) {
      this.velVec.multiplyScalar(Math.max(0, 1 - dt * 1.4));
      this.state.velocity = lerp(this.state.velocity, 0, dt * 0.8);
      this.state.engineOn = false;
      return;
    }
    if (!this.state.engineOn) {
      this.velVec.multiplyScalar(Math.max(0, 1 - dt * 1.0));
      this.state.velocity = lerp(this.state.velocity, 0, dt * 0.5);
      return;
    }
    const throttle = input.throttleHeld();
    const reverse = input.reverseHeld();
    const braking = input.brakeHeld();
    const steerInput = input.steerInput();
    const wantBoost = input.sprintHeld() && throttle && this.state.boost > 5;
    this.state.boosting = wantBoost;
    if (wantBoost) {
      this.state.boost = Math.max(0, this.state.boost - 34 * dt);
    } else {
      this.state.boost = Math.min(100, this.state.boost + 14 * dt);
    }

    const boostMult = wantBoost ? 1.38 : 1.0;
    const forward = v3(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
    const right = v3(Math.cos(this.state.yaw), 0, -Math.sin(this.state.yaw));

    let forwardSpeed = this.velVec.dot(forward);
    let lateralSpeed = this.velVec.dot(right);
    const prevVel = forwardSpeed;

    const accel = throttle ? this.def.acceleration * boostMult : reverse ? -17 : 0;
    forwardSpeed += accel * dt;

    const isDrifting = (braking && Math.abs(forwardSpeed) > 9 && Math.abs(steerInput) > 0.1) || Math.abs(lateralSpeed) > 4.5;
    const drag = (braking && !isDrifting) ? this.def.brakeForce : (isDrifting ? 1.05 : (throttle || reverse ? 0.65 : 1.55));
    forwardSpeed *= Math.max(0, 1 - dt * drag);
    forwardSpeed = clamp(forwardSpeed, this.def.reverseMax, this.def.maxSpeed * boostMult);

    const baseGrip = (braking ? 2.1 : 7.8) * (1 - wetness * 0.42);
    lateralSpeed *= Math.max(0, 1 - dt * baseGrip);

    this.state.steer = lerp(this.state.steer, steerInput, clamp(dt * this.def.steerRate, 0, 1));
    const traction = clamp(Math.abs(forwardSpeed) / 8, this.def.tractionMin, this.def.tractionMax);
    const driftTurnMult = (braking && Math.abs(forwardSpeed) > 9) ? 1.45 : 1.0;
    if (Math.abs(forwardSpeed) > 0.6) {
      this.state.yaw += this.state.steer * dt * this.def.steerMult * driftTurnMult * Math.sign(forwardSpeed) * traction;
    }

    const newForward = v3(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
    const newRight = v3(Math.cos(this.state.yaw), 0, -Math.sin(this.state.yaw));
    this.velVec.copy(newForward).multiplyScalar(forwardSpeed).addScaledVector(newRight, lateralSpeed);
    this.state.velocity = forwardSpeed;

    if (isDrifting) {
      this.state.driftTime += dt;
    } else if (this.state.driftTime > 0.8) {
      this.state.lastDriftReward = Math.min(250, Math.round(this.state.driftTime * 45));
      this.state.driftTime = 0;
    } else {
      this.state.driftTime = 0;
    }

    this.mesh.rotation.y = this.state.yaw;
    const accelDelta = (forwardSpeed - prevVel) / Math.max(dt, 0.001);
    const targetPitch = this.state.airborne ? clamp(-this.state.verticalVel * 0.025, -0.32, 0.25) : clamp(-accelDelta * 0.0022, -0.06, 0.06);
    const targetRoll = clamp((this.state.steer * (Math.abs(forwardSpeed) / this.def.maxSpeed) * 0.09) + lateralSpeed * 0.008, -0.12, 0.12);
    this.mesh.rotation.x = lerp(this.mesh.rotation.x, targetPitch, clamp(dt * 8, 0, 1));
    this.mesh.rotation.z = lerp(this.mesh.rotation.z, targetRoll, clamp(dt * 8, 0, 1));

    this.mesh.position.x += this.velVec.x * dt;
    this.mesh.position.z += this.velVec.z * dt;

    if (this.physics) {
      const impact = this.physics.resolveBuildingCollision(this.mesh.position, this.velVec, 1.38, 0.28, { allowWater: true });
      if (impact > 4.0) {
        this.takeDamage(Math.min(25, Math.round(impact * 0.65)));
        this.state.lastImpact = impact;
        const now = performance.now();
        if (!this._lastImpact || now - this._lastImpact > 400) {
          this._lastImpact = now;
          audio.playImpact();
        }
      }
      this.physics.collideWithProps(this.mesh.position, this.velVec, 1.38);
      this.state.velocity = this.velVec.dot(newForward);
    } else if (this.worldBuilder.collidesWithBuildings(this.mesh.position, 1.38, { allowWater: true })) {
      this.mesh.position.x -= this.velVec.x * dt;
      this.mesh.position.z -= this.velVec.z * dt;
      this.velVec.multiplyScalar(-0.25);
      this.state.velocity *= -0.25;
      this.takeDamage(5);
    }

    const waterDepth = (this.worldBuilder && this.worldBuilder.getWaterDepthAt)
      ? this.worldBuilder.getWaterDepthAt(this.mesh.position.x, this.mesh.position.z)
      : 0;
    if (waterDepth > 0.95) {
      this.state.waterDamaged = true;
      this.velVec.multiplyScalar(0.8);
      this.state.velocity *= 0.8;
    } else {
      this.state.waterDamaged = false;
    }
    const wheels = this.mesh.userData.wheels || [];
    for (const wheel of wheels) wheel.rotation.x += this.state.velocity * dt * 1.6;

    // --- RPM & gear ---
    const speedRatio = Math.abs(this.state.velocity) / Math.max(this.state.maxSpeed, 1);
    const targetRPM = Math.min(1, speedRatio * 1.18);
    this.state.rpm = lerp(this.state.rpm, targetRPM, dt * 8);
    const gears = [0, 0.16, 0.34, 0.52, 0.70, 0.88];
    let gear = 1;
    for (let g = gears.length - 1; g >= 1; g--) {
      if (speedRatio >= gears[g]) { gear = g; break; }
    }
    this.state.gear = gear;

    let groundY = 0;
    const ramps = this.worldBuilder.getStuntRamps ? this.worldBuilder.getStuntRamps() : [];
    for (const r of ramps) {
      const dx = this.mesh.position.x - r.x;
      const dz = this.mesh.position.z - r.z;
      if (Math.abs(dx) < r.hx && Math.abs(dz) < r.hz) {
        const t = clamp((dz + r.hz) / (r.hz * 2), 0, 1);
        groundY = Math.max(groundY, t * r.height);
        if (t > 0.78 && Math.abs(this.state.velocity) > 13 && !this.state.airborne) {
          this.state.verticalVel = Math.min(13, Math.abs(this.state.velocity) * 0.42);
          this.state.airborne = true;
          this.state.airTime = 0;
        }
      }
    }

    if (this.state.airborne || this.mesh.position.y > groundY + 0.05) {
      this.state.airborne = true;
      this.state.airTime += dt;
      this.state.verticalVel -= 22 * dt;
      this.mesh.position.y += this.state.verticalVel * dt;
      if (this.mesh.position.y <= groundY) {
        this.mesh.position.y = groundY;
        if (this.state.airTime > 0.55) {
          this.state.lastStuntReward = Math.min(450, Math.round(this.state.airTime * 180));
        }
        this.state.verticalVel = 0;
        this.state.airborne = false;
        this.state.airTime = 0;
      }
    } else {
      this.mesh.position.y = lerp(this.mesh.position.y, groundY, clamp(dt * 14, 0, 1));
    }
  }

  getHealth() { return this.state.health; }
  isDamaged() { return this.state.damaged; }
  getBoost() { return this.state.boost; }
  isBoosting() { return this.state.boosting; }
  getDrift() { return this.state.driftTime; }
  getRPM() { return this.state.rpm; }
  getGear() { return this.state.gear; }
  getMaxSpeed() { return this.state.maxSpeed; }
}
