import * as THREE from 'three';
import { clamp, lerp } from '../engine/Time.js';

const expBlend = (rate, dt) => 1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt));

export function makePlane(color = 0xf4ece2, accentColor = 0xff7b63) {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.7,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.38,
    metalness: 0.22,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x26313d, roughness: 0.45, metalness: 0.7 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x73c2d9,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.78,
  });

  // Fuselage
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.15, 5.8), hullMat);
  fuselage.position.set(0, 1.15, 0);
  fuselage.castShadow = true;
  group.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.5, 8), accentMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.15, 3.6);
  group.add(nose);

  // Canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.56, 2.05), glassMat);
  canopy.position.set(0, 1.9, 0.45);
  group.add(canopy);

  // Main wings + pastel wingtips
  const wing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 1.65), hullMat);
  wing.position.set(0, 1.28, 0.45);
  wing.castShadow = true;
  group.add(wing);

  for (const sx of [-4.6, 4.6]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 1.65), accentMat);
    tip.position.set(sx, 1.32, 0.45);
    group.add(tip);
  }

  // Tailplane & vertical stabilizer
  const tailH = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.95), hullMat);
  tailH.position.set(0, 1.35, -2.55);
  group.add(tailH);

  const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 1.1), accentMat);
  tailV.position.set(0, 1.95, -2.45);
  group.add(tailV);

  // Propeller hub & spinning blades
  const propPivot = new THREE.Group();
  propPivot.position.set(0, 1.15, 4.38);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 0.06), metalMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 0.06), metalMat);
  propPivot.add(blade1, blade2);
  group.add(propPivot);

  // Tricycle landing gear
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10);
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x15191e, roughness: 0.9 });
  for (const [gx, gz] of [[0, 2.2], [-1.25, -0.3], [1.25, -0.3]]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.1), metalMat);
    strut.position.set(gx, 0.58, gz);
    const wheel = new THREE.Mesh(wheelGeo, gearMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(gx, 0.28, gz);
    group.add(strut, wheel);
  }

  // Articulated cabin door pivot on port side for wing-step boarding
  const cabinDoorPivot = new THREE.Group();
  cabinDoorPivot.name = 'sunbird_cabin_door';
  cabinDoorPivot.position.set(-0.74, 1.25, 0.92);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.85), accentMat);
  doorLeaf.position.set(0, 0, -0.42);
  cabinDoorPivot.add(doorLeaf);
  group.add(cabinDoorPivot);

  group.userData = {
    defId: 'aircraft.sunbird',
    propeller: propPivot,
    driverDoorPivot: cabinDoorPivot,
    doorTargetAngle: 0,
    doorAngle: 0,
  };
  return group;
}

export class AircraftController {
  constructor(mesh, worldBuilder = null) {
    this.mesh = mesh;
    this.worldBuilder = worldBuilder;
    this.runwayBounds = { minX: 62, maxX: 122, minZ: 82, maxZ: 106 };
    this.state = {
      velocity: 0,
      verticalVel: 0,
      yaw: Math.PI / 2,
      pitch: 0,
      bank: 0,
      altitude: 0,
      maxSpeed: 64,
      takeoffSpeed: 22,
      propSpinFactor: 0,
      active: false,
      airborne: false,
      onRunway: true,
      defName: 'SUNBIRD SEAPLANE',
    };
    this._eulerScratch = new THREE.Euler(0, 0, 0, 'YXZ');
    this._quatScratch = new THREE.Quaternion();
  }

  setActive(active) {
    this.state.active = Boolean(active);
  }

  canBoard(maxTaxiSpeed = 6.0) {
    return !this.state.airborne && Math.abs(this.state.velocity || 0) <= maxTaxiSpeed;
  }

  isSafeExit(safeSpeed = 8.5) {
    const y = this.mesh?.position?.y || 0;
    return y <= 4.0 && Math.abs(this.state.velocity || 0) <= safeSpeed;
  }

  isNearSunfieldRunway(x, z) {
    const r = this.runwayBounds;
    return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
  }

  update(dt, input) {
    const safeDt = clamp(dt || 1 / 60, 0.0005, 0.05);
    const pos = this.mesh.position;

    const targetSpin = this.state.active ? 1.0 : 0.0;
    this.state.propSpinFactor = lerp(this.state.propSpinFactor || 0, targetSpin, expBlend(this.state.active ? 2.8 : 1.4, safeDt));
    if (this.mesh.userData && this.mesh.userData.propeller) {
      const spinRate = 0.35 + this.state.propSpinFactor * (12 + Math.abs(this.state.velocity) * 0.9);
      this.mesh.userData.propeller.rotation.z += spinRate * safeDt;
    }

    if (!this.state.active) {
      this.state.velocity = lerp(this.state.velocity, 0, expBlend(1.5, safeDt));
      if (pos.y > 0.05) {
        this.state.verticalVel = Math.max(-14, this.state.verticalVel - 9.8 * safeDt);
        pos.y = Math.max(0, pos.y + this.state.verticalVel * safeDt);
      } else {
        pos.y = 0;
        this.state.verticalVel = 0;
        this.state.airborne = false;
      }
      this.state.pitch = lerp(this.state.pitch, 0, expBlend(4, safeDt));
      this.state.bank = lerp(this.state.bank, 0, expBlend(4, safeDt));
      this._eulerScratch.set(this.state.pitch, this.state.yaw, this.state.bank, 'YXZ');
      this._quatScratch.setFromEuler(this._eulerScratch);
      this.mesh.quaternion.copy(this._quatScratch);
      this.state.altitude = pos.y;
      return;
    }

    const throttleAxis = typeof input.aircraftThrottleAxis === 'function'
      ? input.aircraftThrottleAxis()
      : (input.throttleHeld() ? 1 : 0);
    const brake = throttleAxis < 0 || (typeof input.reverseHeld === 'function' && input.reverseHeld()) || (typeof input.brakeHeld === 'function' && input.brakeHeld());
    const steer = typeof input.aircraftBankAxis === 'function'
      ? input.aircraftBankAxis()
      : input.steerInput();
    const yawInput = typeof input.aircraftYawAxis === 'function'
      ? input.aircraftYawAxis()
      : (typeof input.flightRudderInput === 'function' ? input.flightRudderInput() : 0);
    const pitchAxis = typeof input.aircraftPitchAxis === 'function'
      ? input.aircraftPitchAxis()
      : 0;
    const pitchUp = pitchAxis < 0 || (typeof input.sprintHeld === 'function' && input.sprintHeld());
    const pitchDown = pitchAxis > 0 || (typeof input.pitchDownHeld === 'function'
      ? input.pitchDownHeld()
      : (typeof input.isPressed === 'function' && (input.isPressed('KeyC') || input.isPressed('ControlLeft'))));
    const autoLevel = typeof input.flightAutoLevelHeld === 'function' && input.flightAutoLevelHeld();

    if (throttleAxis > 0) {
      this.state.velocity += 24 * safeDt;
    } else if (brake || (autoLevel && !pitchUp && !pitchDown)) {
      this.state.velocity -= (this.state.airborne ? 15 : 22) * safeDt;
    } else {
      this.state.velocity *= Math.exp(-(this.state.airborne ? 0.16 : 0.65) * safeDt);
    }
    this.state.velocity = clamp(this.state.velocity, 0, this.state.maxSpeed);

    const onRunway = this.isNearSunfieldRunway(pos.x, pos.z);
    this.state.onRunway = onRunway;

    // Takeoff & flight lift curve
    let targetPitch = 0;
    if (!autoLevel && this.state.velocity >= this.state.takeoffSpeed && (pitchUp || this.state.airborne || !pitchDown)) {
      if (pitchUp) targetPitch = -0.28;
      else if (pitchDown) targetPitch = 0.22;
      else if (!this.state.airborne && this.state.velocity > this.state.takeoffSpeed + 3) targetPitch = -0.14;
    }
    this.state.pitch = lerp(this.state.pitch, targetPitch, expBlend(autoLevel ? 6.5 : 4.2, safeDt));

    const targetBank = this.state.airborne && !autoLevel ? clamp(-steer * 0.48, -0.52, 0.52) : 0;
    this.state.bank = lerp(this.state.bank, targetBank, expBlend(autoLevel ? 7.2 : 5.5, safeDt));

    const turnRate = this.state.airborne ? 1.15 : 0.85;
    const turnInput = yawInput !== 0 ? yawInput : steer;
    if (this.state.velocity > 1.5) {
      this.state.yaw -= turnInput * turnRate * safeDt;
    }

    const lift = Math.max(0, (this.state.velocity - this.state.takeoffSpeed) * 0.45);
    const climb = -Math.sin(this.state.pitch) * this.state.velocity * 0.65 + (pitchUp ? lift * 0.25 : 0);

    if (this.state.airborne || pos.y > 0.08 || (this.state.velocity >= this.state.takeoffSpeed && pitchUp)) {
      const stallSink = this.state.velocity < this.state.takeoffSpeed * 0.78 ? -8.5 : -1.2;
      const goalVy = clamp(climb + stallSink, -12, 18);
      this.state.verticalVel = lerp(this.state.verticalVel, goalVy, expBlend(3.5, safeDt));
      pos.y += this.state.verticalVel * safeDt;
    } else {
      pos.y = 0;
      this.state.verticalVel = 0;
    }

    const groundY = (this.worldBuilder && this.worldBuilder.groundHeightAt)
      ? this.worldBuilder.groundHeightAt(pos.x, pos.z)
      : 0;

    if (pos.y <= groundY && this.state.verticalVel <= 0) {
      pos.y = groundY;
      this.state.verticalVel = 0;
      this.state.airborne = false;
      this.state.pitch = Math.max(0, this.state.pitch * 0.5);
      // Runway landing assist stabilizes speed cleanly inside Sunfield tarmac
      if (onRunway && throttleAxis <= 0) {
        this.state.velocity *= Math.exp(-1.8 * safeDt);
      }
    } else if (pos.y <= groundY + 0.05 && this.state.verticalVel <= 0) {
      pos.y = groundY;
      this.state.verticalVel = 0;
      this.state.airborne = false;
      this.state.pitch = Math.max(0, this.state.pitch * 0.5);
      if (onRunway && throttleAxis <= 0) {
        this.state.velocity *= Math.exp(-1.8 * safeDt);
      }
    } else {
      this.state.airborne = pos.y > groundY + 0.15;
    }

    pos.y = Math.min(pos.y, 130);
    pos.x = clamp(pos.x + Math.sin(this.state.yaw) * this.state.velocity * safeDt, -260, 260);
    pos.z = clamp(pos.z + Math.cos(this.state.yaw) * this.state.velocity * safeDt, -240, 240);

    // Prevent taxiing through buildings while grounded
    if (!this.state.airborne && this.worldBuilder && this.worldBuilder.collidesWithBuildings) {
      if (this.worldBuilder.collidesWithBuildings(pos, 2.8, { allowWater: false, y: pos.y })) {
        pos.x -= Math.sin(this.state.yaw) * this.state.velocity * safeDt;
        pos.z -= Math.cos(this.state.yaw) * this.state.velocity * safeDt;
        this.state.velocity *= 0.35;
      }
    }

    this.state.altitude = pos.y;
    this._eulerScratch.set(this.state.pitch, this.state.yaw, this.state.bank, 'YXZ');
    this._quatScratch.setFromEuler(this._eulerScratch);
    this.mesh.quaternion.copy(this._quatScratch);
  }
}
