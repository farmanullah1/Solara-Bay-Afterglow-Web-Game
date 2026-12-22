import * as THREE from 'three';
import { BAYOU_ZONE, MANSION_COMPOUND } from '../world/DistrictRegistry.js';
import { disposeObject3DResources } from '../world/WorldStreamer.js';
import { wantedSystem } from '../gameplay/WantedSystem.js';
import { audio } from '../audio/AudioSystem.js';

const ZERO_MAT4 = new THREE.Matrix4().makeScale(0, 0, 0);

export const WAYPOINT_MANSION_LOOP = Object.freeze([
  [MANSION_COMPOUND.x - 15, MANSION_COMPOUND.z - 13],
  [MANSION_COMPOUND.x + 15, MANSION_COMPOUND.z - 13],
  [MANSION_COMPOUND.x + 15, MANSION_COMPOUND.z + 13],
  [MANSION_COMPOUND.x - 15, MANSION_COMPOUND.z + 13],
]);

export function computeBayouGatorPos(centerX, centerZ, phase, radiusX = 8, radiusZ = 7) {
  const minX = BAYOU_ZONE.minX + 4;
  const maxX = BAYOU_ZONE.maxX - 4;
  const minZ = BAYOU_ZONE.minZ + 4;
  const maxZ = BAYOU_ZONE.maxZ - 4;
  const x = Math.min(maxX, Math.max(minX, centerX + Math.sin(phase) * radiusX));
  const z = Math.min(maxZ, Math.max(minZ, centerZ + Math.sin(phase * 0.5) * Math.cos(phase) * radiusZ));
  const dx = Math.cos(phase) * radiusX;
  const dz = (0.5 * Math.cos(phase * 0.5) * Math.cos(phase) - Math.sin(phase * 0.5) * Math.sin(phase)) * radiusZ;
  const yaw = Math.atan2(dx, dz);
  return { x, z, yaw };
}

export class WorldLoopController {
  constructor(app) {
    this.app = app;
    this._tempObj = new THREE.Object3D();
    this._cullSphere = new THREE.Sphere(new THREE.Vector3(), 2.6);
    this._projScreenMatrix = new THREE.Matrix4();
    this._frustum = new THREE.Frustum();
    this.gators = [];
    this.mansionGuards = [];
  }

  _syncFrustumFromCamera() {
    const cam = this.app.renderer && this.app.renderer.camera;
    if (!cam) return false;
    cam.updateMatrixWorld();
    this._projScreenMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._projScreenMatrix);
    return true;
  }

  initAmbientLife(scene) {
    this.dispose();
    if (!scene) return;

    const gatorMat = new THREE.MeshStandardMaterial({ color: 0x304a33, roughness: 0.78, metalness: 0.08 });
    const gatorRidgeMat = new THREE.MeshStandardMaterial({ color: 0x1e2e20, roughness: 0.85 });
    const gatorEyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const centers = [
      [88, 30, 8.5, 6.5, 0.35],
      [108, 28, 7.5, 7.5, 1.9],
      [92, 56, 9.0, 6.0, 3.6],
      [112, 58, 6.5, 6.8, 5.1],
    ];
    for (let i = 0; i < centers.length; i++) {
      const [cx, cz, rx, rz, phase0] = centers[i];
      const group = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 1.7), gatorMat);
      torso.position.y = 0.08;
      group.add(torso);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.78), gatorMat);
      snout.position.set(0, 0.09, 1.15);
      group.add(snout);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 1.15), gatorRidgeMat);
      tail.position.set(0, 0.07, -1.25);
      group.add(tail);
      for (const ex of [-0.14, 0.14]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), gatorEyeMat);
        eye.position.set(ex, 0.21, 0.76);
        group.add(eye);
      }
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.95, 18),
        new THREE.MeshBasicMaterial({ color: 0x9bd7e0, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.y = 0.03;
      group.add(ripple);

      scene.add(group);
      this.gators.push({ mesh: group, tail, ripple, cx, cz, rx, rz, phase: phase0, speed: 0.36 + i * 0.04 });
    }

    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd5a47f, roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const guard = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.28), suitMat);
      torso.position.y = 1.08;
      guard.add(torso);
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.3), shirtMat);
      lapel.position.y = 1.12;
      guard.add(lapel);
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.76, 0.24), suitMat);
      legs.position.y = 0.38;
      guard.add(legs);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), skinMat);
      head.position.y = 1.56;
      guard.add(head);
      const wp = WAYPOINT_MANSION_LOOP[i % WAYPOINT_MANSION_LOOP.length];
      guard.position.set(wp[0], 0, wp[1]);
      scene.add(guard);
      this.mansionGuards.push({
        mesh: guard,
        waypointIdx: (i + 1) % WAYPOINT_MANSION_LOOP.length,
        speed: 1.85,
        phase: i * 1.4,
      });
    }
  }

  updateAmbientLife(dt, focusPos) {
    if (!focusPos) return;
    const cullSq = 115 * 115;

    for (let i = 0; i < this.gators.length; i++) {
      const g = this.gators[i];
      g.phase += dt * g.speed;
      const next = computeBayouGatorPos(g.cx, g.cz, g.phase, g.rx, g.rz);
      const dx = next.x - focusPos.x;
      const dz = next.z - focusPos.z;
      const vis = dx * dx + dz * dz <= cullSq;
      g.mesh.visible = vis;
      if (!vis) continue;
      g.mesh.position.set(next.x, 0, next.z);
      g.mesh.rotation.y = next.yaw;
      g.tail.rotation.y = Math.sin(g.phase * 4.5) * 0.26;
      const ripScale = 1 + ((g.phase * 0.9) % 0.8);
      g.ripple.scale.set(ripScale, ripScale, 1);
      g.ripple.material.opacity = Math.max(0.08, 0.45 * (1.8 - ripScale));
    }

    for (let i = 0; i < this.mansionGuards.length; i++) {
      const mg = this.mansionGuards[i];
      const target = WAYPOINT_MANSION_LOOP[mg.waypointIdx];
      const tx = target[0];
      const tz = target[1];
      const gx = mg.mesh.position.x;
      const gz = mg.mesh.position.z;
      const vx = tx - gx;
      const vz = tz - gz;
      const dist = Math.hypot(vx, vz);
      if (dist < 0.8) {
        mg.waypointIdx = (mg.waypointIdx + 1) % WAYPOINT_MANSION_LOOP.length;
      } else {
        const step = Math.min(dist, mg.speed * dt);
        mg.mesh.position.x = gx + (vx / dist) * step;
        mg.mesh.position.z = gz + (vz / dist) * step;
        mg.mesh.rotation.y = Math.atan2(vx, vz);
      }
      mg.phase += dt * 6;
      const dx = mg.mesh.position.x - focusPos.x;
      const dz = mg.mesh.position.z - focusPos.z;
      const vis = dx * dx + dz * dz <= cullSq;
      mg.mesh.visible = vis;
      if (vis) {
        mg.mesh.position.y = Math.abs(Math.sin(mg.phase)) * 0.04;
      }
    }
  }

  updateTraffic(dt) {
    const { app } = this;
    if (!app.trafficAI) return;
    const tempObject = this._tempObj;
    const focus = app.getFocusPosition();
    const inVehicle = app.playerState.inVehicle;

    const opts = app._trafficUpdateOpts;
    opts.focusPos = focus;
    opts.inVehicle = inVehicle;
    opts.playerCar = app.playerCar;
    opts.playerVelVec = app.vehicle ? app.vehicle.velVec : null;
    opts.playerMass = app.vehicle?.def?.mass || 1.2;
    opts.physics = app.physics;
    opts.pedestrians = app.pedestrianAI;
    opts.densityScale = app.trafficDensity;
    opts.activeCount = app.trafficBodyMesh ? app.trafficBodyMesh.count : app.traffic.length;
    app.trafficAI.update(dt, opts);

    app.trafficAI.syncProtectedVehiclesToStore(
      app.streamer?.offChunkStore,
      app._isAiActiveFn,
    );

    const hasFrustum = this._syncFrustumFromCamera();
    const renderDist = (app.streamer ? app.streamer.renderDistance : 135) + 12;
    const renderDistSq = renderDist * renderDist;
    const detailDistSq = 72 * 72;
    const activeCount = app.trafficBodyMesh ? app.trafficBodyMesh.count : app.traffic.length;
    for (let i = 0; i < app.traffic.length; i++) {
      const t = app.traffic[i];
      if (t.hijacked || (!t.missionCritical && i >= activeCount)) {
        app.trafficBodyMesh.setMatrixAt(i, ZERO_MAT4);
        app.trafficCabinMesh.setMatrixAt(i, ZERO_MAT4);
        app.trafficHeadlightMesh.setMatrixAt(i, ZERO_MAT4);
        app.trafficTaillightMesh.setMatrixAt(i, ZERO_MAT4);
        continue;
      }

      const dx = t.position.x - focus.x;
      const dz = t.position.z - focus.z;
      const d2 = dx * dx + dz * dz;
      let visible = d2 <= renderDistSq;
      if (visible && hasFrustum) {
        this._cullSphere.center.set(t.position.x, 0.75, t.position.z);
        this._cullSphere.radius = 2.6;
        visible = this._frustum.intersectsSphere(this._cullSphere);
      }

      if (!visible) {
        app.trafficBodyMesh.setMatrixAt(i, ZERO_MAT4);
        app.trafficCabinMesh.setMatrixAt(i, ZERO_MAT4);
        app.trafficHeadlightMesh.setMatrixAt(i, ZERO_MAT4);
        app.trafficTaillightMesh.setMatrixAt(i, ZERO_MAT4);
        continue;
      }

      tempObject.position.set(t.position.x, 0.36, t.position.z);
      tempObject.rotation.set(0, t.yaw, 0);
      tempObject.scale.set(1, 1, 1);
      tempObject.updateMatrix();
      app.trafficBodyMesh.setMatrixAt(i, tempObject.matrix);

      if (d2 > detailDistSq) {
        app.trafficCabinMesh.setMatrixAt(i, ZERO_MAT4);
        app.trafficHeadlightMesh.setMatrixAt(i, ZERO_MAT4);
        app.trafficTaillightMesh.setMatrixAt(i, ZERO_MAT4);
        continue;
      }

      tempObject.position.set(t.position.x, 0.91, t.position.z - 0.12);
      tempObject.updateMatrix();
      app.trafficCabinMesh.setMatrixAt(i, tempObject.matrix);

      const fx = Math.sin(t.yaw) * 1.92;
      const fz = Math.cos(t.yaw) * 1.92;
      tempObject.position.set(t.position.x + fx, 0.44, t.position.z + fz);
      tempObject.updateMatrix();
      app.trafficHeadlightMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(t.position.x - fx, 0.44, t.position.z - fz);
      tempObject.updateMatrix();
      app.trafficTaillightMesh.setMatrixAt(i, tempObject.matrix);
    }
    app.trafficBodyMesh.instanceMatrix.needsUpdate = true;
    app.trafficCabinMesh.instanceMatrix.needsUpdate = true;
    app.trafficHeadlightMesh.instanceMatrix.needsUpdate = true;
    app.trafficTaillightMesh.instanceMatrix.needsUpdate = true;
  }

  updatePedestrians(dt) {
    const { app } = this;
    const focus = app.getFocusPosition();
    const playerSpeed = app.playerState.inVehicle
      ? Math.abs(app.carState.velocity)
      : Math.hypot(app.playerState.velocity.x, app.playerState.velocity.z);
    const focusVel = app.playerState.inVehicle && app.vehicle ? app.vehicle.velVec : app.playerState.velocity;
    app.pedestrianAI.update(dt, app.gameSeconds, focus, playerSpeed, focusVel);
    app.pedestrianAI.syncProtectedEntitiesToStore(
      app.streamer?.offChunkStore,
      app._isAiActiveFn,
    );
    const npcs = app.pedestrianAI.getNPCs();

    if (app.playerState.inVehicle && app.physics) {
      const speed = Math.hypot(app.vehicle.velVec.x, app.vehicle.velVec.z);
      if (speed > 2.5) {
        const hitCandidates = app.pedestrianAI.queryNearby(app.playerCar.position.x, app.playerCar.position.z, 2.2, app._npcQueryOut);
        for (let k = 0; k < hitCandidates.length; k++) {
          const npc = hitCandidates[k];
          if (npc.dead || npc.missionCritical) continue;
          const dx = npc.position.x - app.playerCar.position.x;
          const dz = npc.position.z - app.playerCar.position.z;
          if (dx * dx + dz * dz < 2.9) {
            const d = Math.max(0.1, Math.hypot(dx, dz));
            const awayX = dx / d;
            const awayZ = dz / d;
            if (speed > 7.5 && app.ragdollPool) {
              npc.dead = true;
              const imp = app._ragdollImp.set(app.vehicle.velVec.x * 0.8 + awayX * 5, 3.8, app.vehicle.velVec.z * 0.8 + awayZ * 5);
              app.ragdollPool.spawn(npc.position, imp, 0x476b8b, npc.direction || 0);
              const hitWitnesses = app._collectLawWitnesses(npc.position, 28);
              let witnessed = false;
              for (let w = 0; w < hitWitnesses.length; w++) {
                if (hitWitnesses[w] !== npc) { witnessed = true; break; }
              }
              if (witnessed) {
                wantedSystem.reportEvent('pedestrian_hit', npc.position, 0.55, 2.5);
              }
            } else {
              npc.position.x += awayX * 1.4;
              npc.position.z += awayZ * 1.4;
              npc.state = 'flee';
              npc.aiState = 'flee';
              npc.stateTimer = 6.0;
              if (npc._fleeFromVec) {
                npc._fleeFromVec.copy(app.playerCar.position);
                npc.fleeFrom = npc._fleeFromVec;
              } else {
                npc.fleeFrom = app.playerCar.position.clone();
              }
              const hitWitnesses = app._collectLawWitnesses(npc.position, 28);
              let witnessed = false;
              for (let w = 0; w < hitWitnesses.length; w++) {
                if (hitWitnesses[w] !== npc) { witnessed = true; break; }
              }
              if (witnessed) {
                wantedSystem.reportEvent('pedestrian_hit', npc.position, 0.35, 1.5);
              }
            }
            audio.playImpact();
            app._lastCollisionImpact = Math.max(app._lastCollisionImpact || 0, speed);
          }
        }
      }
    }

    const tempObject = this._tempObj;
    const hasFrustum = this._syncFrustumFromCamera();
    const renderDist = (app.streamer ? app.streamer.renderDistance : 120) + 8;
    const renderDistSq = renderDist * renderDist;
    const headDetailSq = 55 * 55;
    const pedCount = app.pedestrianBodyMesh ? app.pedestrianBodyMesh.count : npcs.length;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.dead || (!npc.missionCritical && i >= pedCount)) {
        app.pedestrianBodyMesh.setMatrixAt(i, ZERO_MAT4);
        app.pedestrianHeadMesh.setMatrixAt(i, ZERO_MAT4);
        continue;
      }
      const dx = npc.position.x - focus.x;
      const dz = npc.position.z - focus.z;
      const d2 = dx * dx + dz * dz;
      let visible = d2 <= renderDistSq;
      if (visible && hasFrustum) {
        this._cullSphere.center.set(npc.position.x, 0.9, npc.position.z);
        this._cullSphere.radius = 1.25;
        visible = this._frustum.intersectsSphere(this._cullSphere);
      }
      if (!visible) {
        app.pedestrianBodyMesh.setMatrixAt(i, ZERO_MAT4);
        app.pedestrianHeadMesh.setMatrixAt(i, ZERO_MAT4);
        continue;
      }

      const bob = Math.abs(Math.sin(npc.phase)) * 0.055;
      tempObject.position.set(npc.position.x, 0.53 + bob, npc.position.z);
      tempObject.rotation.set(0, npc.direction, 0);
      tempObject.scale.set(1, 1, 1);
      tempObject.updateMatrix();
      app.pedestrianBodyMesh.setMatrixAt(i, tempObject.matrix);
      if (d2 > headDetailSq) {
        app.pedestrianHeadMesh.setMatrixAt(i, ZERO_MAT4);
      } else {
        tempObject.position.set(npc.position.x, 1.17 + bob, npc.position.z);
        tempObject.updateMatrix();
        app.pedestrianHeadMesh.setMatrixAt(i, tempObject.matrix);
      }
    }
    app.pedestrianBodyMesh.instanceMatrix.needsUpdate = true;
    app.pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    const scene = this.app.renderer?.scene;
    for (const g of this.gators) {
      if (g?.mesh) {
        scene?.remove?.(g.mesh);
        disposeObject3DResources(g.mesh);
      }
    }
    for (const mg of this.mansionGuards) {
      if (mg?.mesh) {
        scene?.remove?.(mg.mesh);
        disposeObject3DResources(mg.mesh);
      }
    }
    this.gators = [];
    this.mansionGuards = [];
  }
}
