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
    const gatorBellyMat = new THREE.MeshStandardMaterial({ color: 0x5c6850, roughness: 0.88 });
    const gatorEyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const centers = [
      [88, 30, 8.5, 6.5, 0.35],
      [108, 28, 7.5, 7.5, 1.9],
      [92, 56, 9.0, 6.0, 3.6],
      [112, 58, 6.5, 6.8, 5.1],
      [84, 48, 6.0, 5.8, 2.7],
      [102, 42, 7.2, 6.2, 4.4],
    ];
    for (let i = 0; i < centers.length; i++) {
      const [cx, cz, rx, rz, phase0] = centers[i];
      const group = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 1.45), gatorMat);
      torso.position.y = 0.08;
      group.add(torso);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 1.35), gatorRidgeMat);
      ridge.position.set(0, 0.21, -0.05);
      group.add(ridge);

      // Upper snout & articulated lower jaw for lunge/snap telegraph
      const upperJaw = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.82), gatorMat);
      upperJaw.position.set(0, 0.11, 1.08);
      const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.78), gatorBellyMat);
      lowerJaw.position.set(0, 0.03, 0.72);
      const jawPivot = new THREE.Group();
      jawPivot.position.set(0, 0.04, 0.70);
      lowerJaw.position.set(0, 0, 0.38);
      jawPivot.add(lowerJaw);
      group.add(upperJaw, jawPivot);

      for (const ex of [-0.14, 0.14]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), gatorEyeMat);
        eye.position.set(ex, 0.22, 0.72);
        group.add(eye);
      }

      // 3-segment sinuous spine/tail chain with traveling wave phase
      const tailSegments = [];
      let parent = group;
      const segLengths = [0.62, 0.56, 0.50];
      const segWidths = [0.38, 0.26, 0.15];
      for (let s = 0; s < 3; s++) {
        const segPivot = new THREE.Group();
        segPivot.position.set(0, s === 0 ? 0.07 : 0, s === 0 ? -0.72 : -segLengths[s - 1]);
        const segMesh = new THREE.Mesh(
          new THREE.BoxGeometry(segWidths[s], 0.16 - s * 0.025, segLengths[s]),
          s % 2 === 0 ? gatorMat : gatorRidgeMat,
        );
        segMesh.position.z = -segLengths[s] * 0.5;
        segPivot.add(segMesh);
        parent.add(segPivot);
        tailSegments.push(segPivot);
        parent = segPivot;
      }

      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.98, 20),
        new THREE.MeshBasicMaterial({ color: 0x9bd7e0, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.y = 0.03;
      group.add(ripple);

      scene.add(group);
      this.gators.push({
        mesh: group,
        tail: tailSegments[0],
        tailSegments,
        upperJaw,
        jawPivot,
        ripple,
        cx,
        cz,
        rx,
        rz,
        phase: phase0,
        speed: 0.36 + i * 0.04,
        state: 'glide',
        telegraphTimer: 0,
      });
    }

    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd5a47f, roughness: 0.85 });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x1c222a, roughness: 0.36, metalness: 0.78 });
    for (let i = 0; i < 4; i++) {
      const guard = new THREE.Group();
      const torsoPivot = new THREE.Group();
      torsoPivot.position.y = 0.84;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.28), suitMat);
      torso.position.y = 0.28;
      torsoPivot.add(torso);
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.40, 0.30), shirtMat);
      lapel.position.y = 0.30;
      torsoPivot.add(lapel);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), skinMat);
      head.position.y = 0.74;
      torsoPivot.add(head);

      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.13), suitMat);
      armL.position.set(-0.30, 0.34, 0.02);
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.13), suitMat);
      armR.position.set(0.30, 0.34, 0.02);
      const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.76), gunMat);
      rifle.position.set(0, -0.18, 0.32);
      armR.add(rifle);
      torsoPivot.add(armL, armR);
      guard.add(torsoPivot);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 0.18), suitMat);
      legL.position.set(-0.11, 0.38, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 0.18), suitMat);
      legR.position.set(0.11, 0.38, 0);
      guard.add(legL, legR);

      const wp = WAYPOINT_MANSION_LOOP[i % WAYPOINT_MANSION_LOOP.length];
      guard.position.set(wp[0], 0, wp[1]);
      scene.add(guard);
      this.mansionGuards.push({
        mesh: guard,
        torsoPivot,
        head,
        armL,
        armR,
        legL,
        legR,
        rifle,
        waypointIdx: (i + 1) % WAYPOINT_MANSION_LOOP.length,
        speed: 1.85,
        phase: i * 1.4,
        state: 'patrol',
        alertTimer: 0,
      });
    }
  }

  updateAmbientLife(dt, focusPos) {
    if (!focusPos) return;
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    const cullSq = 115 * 115;

    for (let i = 0; i < this.gators.length; i++) {
      const g = this.gators[i];
      g.phase += safeDt * g.speed;
      const next = computeBayouGatorPos(g.cx, g.cz, g.phase, g.rx, g.rz);
      const dx = next.x - focusPos.x;
      const dz = next.z - focusPos.z;
      const distSq = dx * dx + dz * dz;
      const vis = distSq <= cullSq;
      g.mesh.visible = vis;
      if (!vis) continue;

      // Lunge / jaw-snap telegraph when player approaches closely
      let jawOpen = 0.04;
      let bobY = Math.sin(g.phase * 2.1) * 0.025;
      let pitch = Math.sin(g.phase * 1.4) * 0.025;
      if (distSq < 10.5 * 10.5) {
        g.state = 'telegraph';
        g.telegraphTimer += safeDt;
        const snapCycle = g.telegraphTimer % 1.4;
        if (snapCycle < 0.72) {
          jawOpen = 0.14 + (snapCycle / 0.72) * 0.56;
          bobY += 0.07;
          pitch = -0.10;
        } else if (snapCycle < 0.88) {
          jawOpen = 0.01;
          pitch = 0.08;
        } else {
          jawOpen = 0.12;
        }
      } else {
        g.state = 'glide';
        g.telegraphTimer = 0;
      }

      g.mesh.position.set(next.x, bobY, next.z);
      g.mesh.rotation.set(pitch, next.yaw, 0);
      if (g.jawPivot) g.jawPivot.rotation.x = jawOpen;
      if (g.tailSegments) {
        const waveAmp = g.state === 'telegraph' ? 0.34 : 0.22;
        const waveFreq = g.state === 'telegraph' ? 7.5 : 4.5;
        for (let s = 0; s < g.tailSegments.length; s++) {
          g.tailSegments[s].rotation.y = Math.sin(g.phase * waveFreq - s * 1.05) * (waveAmp + s * 0.09);
        }
      } else if (g.tail) {
        g.tail.rotation.y = Math.sin(g.phase * 4.5) * 0.26;
      }
      const ripScale = 1 + ((g.phase * (g.state === 'telegraph' ? 1.8 : 0.9)) % 0.85);
      g.ripple.scale.set(ripScale, ripScale, 1);
      g.ripple.material.opacity = Math.max(0.08, 0.45 * (1.85 - ripScale));
    }

    const heat = wantedSystem.getWantedLevel ? wantedSystem.getWantedLevel() : 0;
    for (let i = 0; i < this.mansionGuards.length; i++) {
      const mg = this.mansionGuards[i];
      const dxF = focusPos.x - mg.mesh.position.x;
      const dzF = focusPos.z - mg.mesh.position.z;
      const dSq = dxF * dxF + dzF * dzF;
      const vis = dSq <= cullSq;
      mg.mesh.visible = vis;

      if (dSq < 18 * 18 && heat > 0) {
        mg.state = dSq < 11 * 11 ? 'firing' : 'cover';
      } else if (dSq < 22 * 22) {
        mg.state = 'alert';
      } else {
        mg.state = 'patrol';
      }

      if (mg.state === 'patrol') {
        const target = WAYPOINT_MANSION_LOOP[mg.waypointIdx];
        const vx = target[0] - mg.mesh.position.x;
        const vz = target[1] - mg.mesh.position.z;
        const dist = Math.hypot(vx, vz);
        if (dist < 0.8) {
          mg.waypointIdx = (mg.waypointIdx + 1) % WAYPOINT_MANSION_LOOP.length;
        } else {
          const step = Math.min(dist, mg.speed * safeDt);
          mg.mesh.position.x += (vx / dist) * step;
          mg.mesh.position.z += (vz / dist) * step;
          mg.mesh.rotation.y = Math.atan2(vx, vz);
        }
        mg.phase += safeDt * 6;
      } else {
        mg.mesh.rotation.y = Math.atan2(dxF, dzF);
        mg.phase += safeDt * (mg.state === 'firing' ? 12 : 3.2);
      }

      if (!vis) continue;
      if (mg.torsoPivot) {
        if (mg.state === 'cover') {
          mg.torsoPivot.position.y = 0.56;
          mg.torsoPivot.rotation.x = 0.28;
          mg.legL.rotation.x = -0.78;
          mg.legR.rotation.x = -0.62;
          mg.armR.rotation.x = -1.18;
          mg.armL.rotation.x = -0.95;
        } else if (mg.state === 'firing') {
          const recoil = Math.max(0, Math.sin(mg.phase)) * 0.14;
          mg.torsoPivot.position.y = 0.84;
          mg.torsoPivot.rotation.x = -recoil * 0.35;
          mg.legL.rotation.x = -0.18;
          mg.legR.rotation.x = 0.18;
          mg.armR.rotation.x = -1.42 - recoil;
          mg.armL.rotation.x = -1.16 - recoil * 0.6;
        } else if (mg.state === 'alert') {
          mg.torsoPivot.position.y = 0.84;
          mg.torsoPivot.rotation.x = 0.06;
          mg.head.rotation.y = Math.sin(mg.phase * 0.8) * 0.38;
          mg.legL.rotation.x = -0.1;
          mg.legR.rotation.x = 0.1;
          mg.armR.rotation.x = -1.08;
          mg.armL.rotation.x = -0.82;
        } else {
          const stride = Math.sin(mg.phase) * 0.42;
          mg.torsoPivot.position.y = 0.84 + Math.abs(Math.sin(mg.phase)) * 0.03;
          mg.torsoPivot.rotation.x = 0.04;
          mg.head.rotation.y = 0;
          mg.legL.rotation.x = stride;
          mg.legR.rotation.x = -stride;
          mg.armR.rotation.x = -0.65;
          mg.armL.rotation.x = -0.32 - stride * 0.35;
        }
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
    const headDetailSq = renderDistSq;
    const pedCount = app.pedestrianBodyMesh ? app.pedestrianBodyMesh.count : npcs.length;
    const umbMesh = app.pedestrianUmbrellaMesh || null;
    const hatMesh = app.pedestrianHatMesh || null;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.dead || (!npc.missionCritical && i >= pedCount)) {
        app.pedestrianBodyMesh.setMatrixAt(i, ZERO_MAT4);
        app.pedestrianHeadMesh.setMatrixAt(i, ZERO_MAT4);
        if (umbMesh) umbMesh.setMatrixAt(i, ZERO_MAT4);
        if (hatMesh) hatMesh.setMatrixAt(i, ZERO_MAT4);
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
        if (umbMesh) umbMesh.setMatrixAt(i, ZERO_MAT4);
        if (hatMesh) hatMesh.setMatrixAt(i, ZERO_MAT4);
        continue;
      }

      const pose = npc.pose || 'idle';
      const bob = (pose === 'sit' || pose === 'lounge' || pose === 'knockdown' || pose === 'surrender')
        ? 0
        : Math.abs(Math.sin(npc.phase)) * (pose === 'flee' || pose === 'jog' ? 0.095 : 0.055);
      let bodyY = 0.53 + bob;
      let pitchX = 0;
      let rollZ = 0;
      let headYOffset = 0.64;
      if (pose === 'sit') {
        bodyY = 0.34;
        headYOffset = 0.60;
      } else if (pose === 'lounge') {
        bodyY = 0.28;
        pitchX = -0.35;
        headYOffset = 0.58;
      } else if (pose === 'flee' || pose === 'jog') {
        pitchX = pose === 'flee' ? 0.22 : 0.14;
      } else if (pose === 'busk') {
        rollZ = Math.sin(npc.phase * 1.9) * 0.09;
      } else if (pose === 'vendor' || pose === 'inspect') {
        pitchX = 0.08;
      } else if (pose === 'surrender') {
        pitchX = -0.06;
        rollZ = Math.sin(npc.phase * 2.4) * 0.04;
      } else if (pose === 'talk') {
        rollZ = Math.sin(npc.phase * 2.2) * 0.06;
      } else if (pose === 'knockdown') {
        bodyY = 0.18;
        pitchX = Math.PI * 0.48;
        headYOffset = 0.08;
      } else if (pose === 'getup') {
        bodyY = 0.38;
        pitchX = 0.55;
      }

      tempObject.position.set(npc.position.x, bodyY, npc.position.z);
      tempObject.rotation.set(pitchX, npc.direction, rollZ);
      tempObject.scale.set(1, pose === 'sit' ? 0.78 : (pose === 'lounge' ? 0.85 : 1), 1);
      tempObject.updateMatrix();
      app.pedestrianBodyMesh.setMatrixAt(i, tempObject.matrix);
      if (d2 > headDetailSq) {
        app.pedestrianHeadMesh.setMatrixAt(i, ZERO_MAT4);
        if (umbMesh) umbMesh.setMatrixAt(i, ZERO_MAT4);
        if (hatMesh) hatMesh.setMatrixAt(i, ZERO_MAT4);
      } else {
        const glance = npc.glanceOffset || 0;
        tempObject.position.set(npc.position.x, bodyY + headYOffset, npc.position.z);
        tempObject.rotation.set(pose === 'phone' ? 0.24 : 0, npc.direction + glance, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        app.pedestrianHeadMesh.setMatrixAt(i, tempObject.matrix);

        if (hatMesh) {
          if (npc.hatType && npc.hatType !== 'none' && pose !== 'knockdown') {
            tempObject.position.set(npc.position.x, bodyY + headYOffset + 0.15, npc.position.z);
            tempObject.rotation.set(0, npc.direction + glance, 0);
            const wider = npc.hatType === 'fedora' || npc.hatType === 'hardhat';
            tempObject.scale.set(wider ? 1.25 : 0.96, npc.hatType === 'visor' ? 0.38 : 0.75, wider ? 1.25 : 1.08);
            tempObject.updateMatrix();
            hatMesh.setMatrixAt(i, tempObject.matrix);
          } else {
            hatMesh.setMatrixAt(i, ZERO_MAT4);
          }
        }
        if (umbMesh) {
          if (npc.holdingUmbrella && pose !== 'knockdown' && pose !== 'lounge') {
            tempObject.position.set(npc.position.x, bodyY + headYOffset + 0.42, npc.position.z);
            tempObject.rotation.set(0.08, npc.direction, 0);
            tempObject.scale.set(1, 1, 1);
            tempObject.updateMatrix();
            umbMesh.setMatrixAt(i, tempObject.matrix);
          } else {
            umbMesh.setMatrixAt(i, ZERO_MAT4);
          }
        }
      }
    }
    app.pedestrianBodyMesh.instanceMatrix.needsUpdate = true;
    app.pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
    if (umbMesh) umbMesh.instanceMatrix.needsUpdate = true;
    if (hatMesh) hatMesh.instanceMatrix.needsUpdate = true;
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
