import * as THREE from 'three';
import { eventBus } from './EventBus.js';
import { makeVehicleMesh } from '../actors/CharacterController.js';
import { disposeObject3DResources } from '../world/WorldStreamer.js';
import { getVehicleDef } from '../data/vehicles/vehicle-catalog.js';
import { getPayphoneBooths, getSideActivity } from '../data/activities/activity-catalog.js';
import { audio } from '../audio/AudioSystem.js';

export class MissionEncounterController {
  constructor(app) {
    this.app = app;
    this.payphones = [];
    this._ringTimer = 0;
  }

  resolveMissionSpeaker(def) {
    if (def?.contactName) return def.contactName;
    if (def?.contactId === 'character.sal-bellini') return 'Sal Bellini';
    if (def?.contactId === 'character.camila-reyes') return 'Camila Reyes';
    if (def?.contactId === 'character.rico-vega') return 'Payphone Dispatch';
    if (def?.contactId === 'character.tessa-ward') return 'Tessa Ward';
    return 'Rhea Solis';
  }

  cleanupMissionEncounter() {
    const { app } = this;
    if (app.missionTargetVehicle) {
      app.renderer?.scene?.remove?.(app.missionTargetVehicle);
      disposeObject3DResources(app.missionTargetVehicle);
      app.missionTargetVehicle = null;
    }
    app.missionTargetVehicleMeta = null;
    app._missionSetupObjKey = null;
    if (Array.isArray(app.missionHostileNPCs)) {
      for (const h of app.missionHostileNPCs) {
        if (h?.ring && app.renderer?.scene) {
          app.renderer.scene.remove(h.ring);
        }
        if (h?.npc) {
          h.npc.missionCritical = false;
          h.npc.missionHostile = false;
        }
      }
      app.missionHostileNPCs = [];
    }
    app.hud?.updateMissionTarget?.('', 0, 0, false);
  }

  setupMissionEncounterForObjective() {
    const { app } = this;
    if (!app.mission?.isActive?.()) return;
    const obj = app.mission.getCurrentObjective();
    if (!obj) return;
    const objKey = `${app.mission.getDefinition()?.id || ''}:${obj.id}`;
    if (app._missionSetupObjKey === objKey) return;
    this.cleanupMissionEncounter();
    app._missionSetupObjKey = objKey;

    if (obj.type === 'use-vehicle' && obj.requiredVehicleId) {
      const hasParked = Array.isArray(app.parkedVehicles) && app.parkedVehicles.some(
        (p) => p?.defId === obj.requiredVehicleId && p.position.distanceTo(obj.position) < 18,
      );
      if (!hasParked && app.renderer?.scene) {
        const def = getVehicleDef(obj.requiredVehicleId);
        const mesh = makeVehicleMesh(obj.requiredVehicleId, def.color || 0xff3fa4, false);
        mesh.position.set(obj.position.x, 0, obj.position.z);
        mesh.userData.defId = obj.requiredVehicleId;
        app.renderer.scene.add(mesh);
        app.parkedVehicles.push({ mesh, defId: obj.requiredVehicleId, position: mesh.position.clone(), yaw: 0 });
        app._syncCameraVehicleColliders();
      }
    }

    if (obj.type === 'destroy-target') {
      const vehId = obj.targetVehicleId || 'vehicle.flatbed';
      const color = vehId === 'vehicle.muscle' ? 0xb8329e : 0x263145;
      const mesh = makeVehicleMesh(vehId, color, false);
      mesh.position.set(obj.position.x, 0, obj.position.z);
      mesh.userData.defId = vehId;
      mesh.userData.isMissionTarget = true;
      app.renderer?.scene?.add?.(mesh);
      app.missionTargetVehicle = mesh;
      const maxHp = Number.isFinite(obj.targetHp) ? obj.targetHp : 220;
      obj.maxTargetHp = maxHp;
      obj.targetHp = maxHp;
      app.missionTargetVehicleMeta = {
        objId: obj.id,
        label: obj.label || 'TARGET VEHICLE',
        anchorX: obj.position.x,
        anchorZ: obj.position.z,
        angle: 0,
        hp: maxHp,
        maxHp,
      };
      app.hud?.updateMissionTarget?.(app.missionTargetVehicleMeta.label, maxHp, maxHp, true);
    }

    const hostileCount = obj.type === 'assassinate'
      ? Math.max(1, obj.enemyCount || 3)
      : Math.max(0, obj.enemyCount || 0);
    if (hostileCount > 0 && app.pedestrianAI) {
      const pool = app.pedestrianAI.getNPCs().filter((n) => !n.dead && !n.missionCritical);
      const count = Math.min(hostileCount, pool.length);
      const totalHp = Number.isFinite(obj.targetHp) ? obj.targetHp : count * 60;
      const hpEach = Math.max(40, Math.round(totalHp / Math.max(1, count)));
      if (obj.type === 'assassinate') {
        obj.maxTargetHp = hpEach * count;
        obj.targetHp = hpEach * count;
        app.hud?.updateMissionTarget?.(obj.label || 'ELIMINATE TARGETS', obj.targetHp, obj.maxTargetHp, true);
      }
      for (let i = 0; i < count; i++) {
        const npc = pool[i];
        const a = (i / Math.max(1, count)) * Math.PI * 2;
        const r = 3.2 + (i % 2) * 2.2;
        npc.position.set(obj.position.x + Math.cos(a) * r, 0, obj.position.z + Math.sin(a) * r);
        npc.health = hpEach;
        npc.maxHealth = hpEach;
        npc.dead = false;
        npc.missionHostile = true;
        app.pedestrianAI.markMissionCritical(npc, true);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.6, 0.9, 20),
          new THREE.MeshBasicMaterial({ color: 0xff3fa4, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(npc.position.x, 0.14, npc.position.z);
        app.renderer?.scene?.add?.(ring);
        app.missionHostileNPCs.push({ npc, lastHp: hpEach, ring });
      }
    }
  }

  onMissionTargetHit(target, dmg = 20) {
    const { app } = this;
    if (!app.mission?.isActive?.() || !target) return false;
    const obj = app.mission.getCurrentObjective();
    if (!obj) return false;
    if (app.missionTargetVehicle && target === app.missionTargetVehicle && app.missionTargetVehicleMeta) {
      const dealt = Math.max(5, Number(dmg) || 20);
      app.missionTargetVehicleMeta.hp = Math.max(0, app.missionTargetVehicleMeta.hp - dealt);
      app.particles?.emitSparks?.(app.missionTargetVehicle.position);
      const res = app.mission.reportTargetDamage(dealt);
      app.hud?.updateMissionTarget?.(
        app.missionTargetVehicleMeta.label,
        app.missionTargetVehicleMeta.hp,
        app.missionTargetVehicleMeta.maxHp,
        app.missionTargetVehicleMeta.hp > 0,
      );
      if (res?.status === 'completed') {
        app.finishMission();
      } else if (app.missionTargetVehicleMeta.hp <= 0) {
        app.particles?.emitVehicleFire?.(app.missionTargetVehicle.position, 0);
        app.cameraController?.addShake?.(0.45, 0.3);
        audio.playImpact();
        app.hud?.toast('TARGET VEHICLE WRECKED');
        this.setupMissionEncounterForObjective();
      }
      return true;
    }
    return false;
  }

  initPayphones(scene) {
    this.dispose();
    if (!scene) return;
    const defs = getPayphoneBooths();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2b3b, roughness: 0.45, metalness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      metalness: 0.1,
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9e4ee, roughness: 0.2, metalness: 0.85 });

    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const group = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.15), frameMat);
      base.position.y = 0.07;
      group.add(base);

      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.15, 0.92), glassMat);
      shell.position.y = 1.15;
      group.add(shell);

      for (const sx of [-0.45, 0.45]) {
        for (const sz of [-0.45, 0.45]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.25, 0.08), frameMat);
          post.position.set(sx, 1.18, sz);
          group.add(post);
        }
      }

      const canopyMat = new THREE.MeshStandardMaterial({
        color: 0x0f1a28,
        emissive: i % 2 === 0 ? 0x00f0ff : 0xff3fa4,
        emissiveIntensity: 1.4,
        roughness: 0.35,
      });
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.28, 1.06), canopyMat);
      canopy.position.y = 2.38;
      group.add(canopy);

      const phoneUnit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.52, 0.24), chromeMat);
      phoneUnit.position.set(0, 1.32, 0.24);
      group.add(phoneUnit);

      const ringDisc = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.15, 22),
        new THREE.MeshBasicMaterial({
          color: 0x00f0ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
        }),
      );
      ringDisc.rotation.x = -Math.PI / 2;
      ringDisc.position.y = 0.06;
      group.add(ringDisc);

      group.position.set(def.position[0], 0, def.position[2]);
      scene.add(group);
      this.payphones.push({
        ...def,
        mesh: group,
        canopyMat,
        ringDisc,
        posVec: new THREE.Vector3(def.position[0], 0, def.position[2]),
        cooldownTimer: 0,
        contractCursor: 0,
      });
    }
  }

  updatePayphones(dt, focusPos) {
    if (!this.payphones.length) return;
    const { app } = this;
    const busy = Boolean(app.mission?.isActive?.() || app.activitySystem?.isActive?.());
    this._ringTimer = Math.max(0, this._ringTimer - dt);

    for (let i = 0; i < this.payphones.length; i++) {
      const booth = this.payphones[i];
      if (booth.cooldownTimer > 0) {
        booth.cooldownTimer = Math.max(0, booth.cooldownTimer - dt);
      }
      const ready = !busy && booth.cooldownTimer <= 0;
      const pulse = ready ? 0.55 + Math.abs(Math.sin((app.totalTime || 0) * 4.5 + i)) * 0.45 : 0.12;
      if (booth.ringDisc) {
        booth.ringDisc.visible = ready;
        booth.ringDisc.material.opacity = pulse;
      }
      if (booth.canopyMat) {
        booth.canopyMat.emissiveIntensity = ready ? 1.2 + pulse * 0.9 : 0.35;
      }
      if (ready && focusPos && this._ringTimer <= 0) {
        const dx = focusPos.x - booth.posVec.x;
        const dz = focusPos.z - booth.posVec.z;
        if (dx * dx + dz * dz < 16 * 16) {
          this._ringTimer = 3.2;
          audio.playBeep(880, 'sine', 0.12);
        }
      }
    }
  }

  findNearbyPayphone(pos, range = 5.5) {
    if (!pos || !this.payphones.length) return null;
    const { app } = this;
    if (app.mission?.isActive?.() || app.activitySystem?.isActive?.()) return null;
    let best = null;
    let bestD = range;
    for (let i = 0; i < this.payphones.length; i++) {
      const booth = this.payphones[i];
      if (booth.cooldownTimer > 0) continue;
      const d = Math.hypot(pos.x - booth.posVec.x, pos.z - booth.posVec.z);
      if (d <= bestD) {
        bestD = d;
        best = booth;
      }
    }
    return best;
  }

  answerPayphone(booth) {
    const { app } = this;
    if (!booth || !app.activitySystem || app.mission?.isActive?.() || app.activitySystem.isActive()) {
      return false;
    }
    const list = Array.isArray(booth.contractIds) && booth.contractIds.length > 0
      ? booth.contractIds
      : ['activity.assassination-havana'];
    const activityId = list[booth.contractCursor % list.length];
    const actDef = getSideActivity(activityId);
    if (!actDef) return false;
    const started = app.activitySystem.start(activityId);
    if (!started) return false;

    booth.contractCursor = (booth.contractCursor + 1) % list.length;
    booth.cooldownTimer = 45;

    audio.playBeep(660, 'triangle', 0.12);
    eventBus.emit('payphone:answered', {
      payphoneId: booth.id,
      contractId: activityId,
      district: booth.district,
      bounty: actDef.rewardCash,
    });
    eventBus.emit('activity:started', { activityId, title: actDef.title });
    app.hud.toast(`PAYPHONE CONTRACT · ${actDef.title.toUpperCase()} ($${actDef.rewardCash})`);
    app.hud.updateMission(app.mission, app.activitySystem.getHudState());
    app.updatePrompt();
    return true;
  }

  dispose() {
    const scene = this.app.renderer?.scene;
    for (const booth of this.payphones) {
      if (booth?.mesh) {
        scene?.remove?.(booth.mesh);
        disposeObject3DResources(booth.mesh);
      }
    }
    this.payphones = [];
  }
}
