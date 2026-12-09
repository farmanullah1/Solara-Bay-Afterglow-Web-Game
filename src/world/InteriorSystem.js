import * as THREE from 'three';
import { INTERIOR_ENTRANCES } from './DistrictRegistry.js';

const tempVec = new THREE.Vector3();

function makeMat(color, roughness = 0.82, metalness = 0.02, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function createGarageInterior(worldBuilder, economy) {
  return {
    name: 'Garage',
    bounds: { x: [-50, -40], z: [-3, 7] },
    async buildFn(group, renderer, state) {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 15), makeMat(0x3a3f47, 0.9));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.1;
      floor.receiveShadow = true;
      group.add(floor);

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(20, 6, 0.3), makeMat(0x242d35, 0.6));
      backWall.position.set(0, 3, -7.5);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      group.add(backWall);

      const sideWall1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6, 15), makeMat(0x242d35, 0.6));
      sideWall1.position.set(-10, 3, 0);
      sideWall1.castShadow = true;
      group.add(sideWall1);

      const sideWall2 = sideWall1.clone();
      sideWall2.position.set(10, 3, 0);
      group.add(sideWall2);

      const frontWallLeft = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 0.3), makeMat(0x242d35, 0.6));
      frontWallLeft.position.set(-7, 3, 7.5);
      frontWallLeft.castShadow = true;
      group.add(frontWallLeft);

      const frontWallRight = frontWallLeft.clone();
      frontWallRight.position.set(7, 3, 7.5);
      group.add(frontWallRight);

      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(20, 15), makeMat(0x2c3540, 0.85));
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = 6;
      ceiling.receiveShadow = true;
      group.add(ceiling);

      const light1 = new THREE.PointLight(0xffd29b, 1.2, 20, 2);
      light1.position.set(-6, 5.5, -3);
      group.add(light1);

      const light2 = new THREE.PointLight(0xffd29b, 1.2, 20, 2);
      light2.position.set(6, 5.5, -3);
      group.add(light2);

      const vehiclePad = new THREE.Mesh(new THREE.PlaneGeometry(5, 8), new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.5, metalness: 0.1 }));
      vehiclePad.rotation.x = -Math.PI / 2;
      vehiclePad.position.set(0, -0.05, 2);
      group.add(vehiclePad);

      const savePoint = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 1.5, roughness: 0.2 }));
      savePoint.position.set(0, 0.05, -4);
      savePoint.userData = { isSavePoint: true };
      group.add(savePoint);

      const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2, 0.8), makeMat(0x4a5560, 0.6));
      wardrobe.position.set(8, 1, -6);
      wardrobe.castShadow = true;
      wardrobe.userData = { isWardrobe: true };
      group.add(wardrobe);
    },
    portals: [
      {
        position: new THREE.Vector3(0, 1.5, 7.2),
        rotation: new THREE.Euler(0, 0, 0),
        width: 4,
        height: 3,
        targetInterior: null,
        targetPosition: new THREE.Vector3(-45, 0, 0),
        targetRotation: new THREE.Euler(0, Math.PI, 0)
      }
    ]
  };
}

function createSafehouseInterior(worldBuilder, economy) {
  return {
    name: 'Safehouse',
    bounds: { x: [-50, -40], z: [45, 55] },
    async buildFn(group, renderer, state) {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), makeMat(0x8b7355, 0.9));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.1;
      floor.receiveShadow = true;
      group.add(floor);

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(15, 4, 0.3), makeMat(0xc4a4a0, 0.7));
      backWall.position.set(0, 2, -7.5);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      group.add(backWall);

      const sideWall1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 15), makeMat(0xc4a4a0, 0.7));
      sideWall1.position.set(-7.5, 2, 0);
      sideWall1.castShadow = true;
      group.add(sideWall1);

      const sideWall2 = sideWall1.clone();
      sideWall2.position.set(7.5, 2, 0);
      group.add(sideWall2);

      const frontWallLeft = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 0.3), makeMat(0xc4a4a0, 0.7));
      frontWallLeft.position.set(-5, 2, 7.5);
      frontWallLeft.castShadow = true;
      group.add(frontWallLeft);

      const frontWallRight = frontWallLeft.clone();
      frontWallRight.position.set(5, 2, 7.5);
      group.add(frontWallRight);

      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), makeMat(0x8b7355, 0.85));
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = 4;
      ceiling.receiveShadow = true;
      group.add(ceiling);

      const ambientLight = new THREE.PointLight(0xffd29b, 0.8, 15, 2);
      ambientLight.position.set(0, 3.5, 0);
      group.add(ambientLight);

      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 1.8), makeMat(0x8b4513, 0.8));
      bed.position.set(-5, 0.25, -4);
      bed.castShadow = true;
      group.add(bed);

      const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 1.6), makeMat(0xf5f5dc, 0.9));
      mattress.position.set(-5, 0.65, -4);
      group.add(mattress);

      const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2, 0.6), makeMat(0x5d4e37, 0.7));
      wardrobe.position.set(5, 1, -5);
      wardrobe.castShadow = true;
      wardrobe.userData = { isWardrobe: true, outfits: state.ownedOutfits || [] };
      group.add(wardrobe);

      const savePoint = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0x44ff88, emissive: 0x44ff88, emissiveIntensity: 1.5, roughness: 0.2 }));
      savePoint.position.set(0, 0.05, 3);
      savePoint.userData = { isSavePoint: true };
      group.add(savePoint);

      const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.4), makeMat(0x5d4e37, 0.8));
      nightstand.position.set(-6.5, 0.3, -4);
      nightstand.castShadow = true;
      group.add(nightstand);

      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.5, 8), makeMat(0xffd29b, 0.3, 0.1, { emissive: 0xff8c42, emissiveIntensity: 1.5 }));
      lamp.position.set(-6.5, 0.85, -4);
      group.add(lamp);

      const lampLight = new THREE.PointLight(0xffaa66, 0.5, 5, 2);
      lampLight.position.set(-6.5, 1.1, -4);
      group.add(lampLight);
    },
    portals: [
      {
        position: new THREE.Vector3(0, 1.5, 7.2),
        rotation: new THREE.Euler(0, 0, 0),
        width: 2.5,
        height: 3,
        targetInterior: null,
        targetPosition: new THREE.Vector3(-45, 0, 52),
        targetRotation: new THREE.Euler(0, Math.PI, 0)
      }
    ]
  };
}

function createShopInterior(worldBuilder, economy) {
  return {
    name: 'Shop',
    bounds: { x: [-10, 10], z: [-10, 10] },
    async buildFn(group, renderer, state) {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), makeMat(0x3a4550, 0.7));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.1;
      floor.receiveShadow = true;
      group.add(floor);

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(20, 5, 0.3), makeMat(0x2c3540, 0.6));
      backWall.position.set(0, 2.5, -10);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      group.add(backWall);

      const sideWall1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5, 20), makeMat(0x2c3540, 0.6));
      sideWall1.position.set(-10, 2.5, 0);
      sideWall1.castShadow = true;
      group.add(sideWall1);

      const sideWall2 = sideWall1.clone();
      sideWall2.position.set(10, 2.5, 0);
      group.add(sideWall2);

      const frontWallLeft = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 0.3), makeMat(0x2c3540, 0.6));
      frontWallLeft.position.set(-7, 2.5, 10);
      frontWallLeft.castShadow = true;
      group.add(frontWallLeft);

      const frontWallRight = frontWallLeft.clone();
      frontWallRight.position.set(7, 2.5, 10);
      group.add(frontWallRight);

      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), makeMat(0x1a252f, 0.8));
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = 5;
      ceiling.receiveShadow = true;
      group.add(ceiling);

      for (let i = 0; i < 4; i++) {
        const light = new THREE.PointLight(0xffd29b, 1.0, 15, 2);
        light.position.set(-6 + i * 4, 4.5, 0);
        light.castShadow = true;
        group.add(light);
      }

      const counter = new THREE.Mesh(new THREE.BoxGeometry(8, 1.1, 1.2), makeMat(0x3a4550, 0.5));
      counter.position.set(0, 0.55, -8);
      counter.castShadow = true;
      group.add(counter);

      const displayCase = new THREE.Mesh(new THREE.BoxGeometry(6, 1.8, 0.8), new THREE.MeshPhysicalMaterial({ color: 0x88ccff, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.3 }));
      displayCase.position.set(0, 1.0, -8.8);
      displayCase.castShadow = true;
      group.add(displayCase);
    },
    portals: [
      {
        position: new THREE.Vector3(0, 1.5, 9.8),
        rotation: new THREE.Euler(0, 0, 0),
        width: 3,
        height: 3,
        targetInterior: null,
        targetPosition: new THREE.Vector3(0, 0, 12),
        targetRotation: new THREE.Euler(0, Math.PI, 0)
      }
    ]
  };
}

function createMissionInterior(missionId, worldBuilder) {
  return {
    name: 'Mission Space',
    bounds: { x: [-106, -86], z: [37, 47] },
    async buildFn(group, renderer, state) {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), makeMat(0x1a0c24, 0.8));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.1;
      floor.receiveShadow = true;
      group.add(floor);

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(20, 5, 0.3), makeMat(0x140c24, 0.6));
      backWall.position.set(0, 2.5, -5);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      group.add(backWall);

      const sideWall1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5, 10), makeMat(0x140c24, 0.6));
      sideWall1.position.set(-10, 2.5, 0);
      sideWall1.castShadow = true;
      group.add(sideWall1);

      const sideWall2 = sideWall1.clone();
      sideWall2.position.set(10, 2.5, 0);
      group.add(sideWall2);

      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), makeMat(0x0a0514, 0.8));
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = 5;
      ceiling.receiveShadow = true;
      group.add(ceiling);

      const neonLight = new THREE.PointLight(0xff3fa4, 1.5, 15, 2);
      neonLight.position.set(0, 4.5, 0);
      group.add(neonLight);

      const accentLight = new THREE.PointLight(0x00f0ff, 1.0, 12, 2);
      accentLight.position.set(-6, 4.5, -2);
      group.add(accentLight);

      const accentLight2 = new THREE.PointLight(0x00f0ff, 1.0, 12, 2);
      accentLight2.position.set(6, 4.5, -2);
      group.add(accentLight2);

      const vipTable = new THREE.Mesh(new THREE.BoxGeometry(3, 0.8, 1.5), makeMat(0x8b0000, 0.3, 0.5));
      vipTable.position.set(0, 0.4, -1);
      vipTable.castShadow = true;
      group.add(vipTable);

      const contactPoint = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 2.0, roughness: 0.1 }));
      contactPoint.position.set(0, 1.2, -2.5);
      contactPoint.userData = { isMissionContact: true, missionId };
      group.add(contactPoint);
    },
    portals: [
      {
        position: new THREE.Vector3(0, 1.5, 4.8),
        rotation: new THREE.Euler(0, 0, 0),
        width: 3,
        height: 3,
        targetInterior: null,
        targetPosition: new THREE.Vector3(-96, 0, 47),
        targetRotation: new THREE.Euler(0, 0, 0)
      }
    ]
  };
}

export class InteriorManager {
  constructor(scene, worldBuilder, renderer) {
    this.scene = scene;
    this.worldBuilder = worldBuilder;
    this.renderer = renderer;
    this.interiorGroup = new THREE.Group();
    this.interiorGroup.name = 'interior-manager';
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);

    this.currentInteriorId = null;
    this.currentInteriorGroup = null;
    this.currentPortalData = null;
    this.persistentState = new Map();

    this.interiors = {
      'interior.garage': createGarageInterior(worldBuilder, null),
      'interior.safehouse': createSafehouseInterior(worldBuilder, null),
      'interior.shop': createShopInterior(worldBuilder, null),
      'interior.club-afterglow': createMissionInterior('mission.marina-relay', worldBuilder),
    };

    this.playerRef = null;
    this.cameraRef = null;
  }

  setPlayerReference(player, camera) {
    this.playerRef = player;
    this.cameraRef = camera;
  }

  findNearbyEntrance(pos) {
    if (!this.playerRef || this.playerRef.position.y > 1) return null;
    for (const ent of INTERIOR_ENTRANCES) {
      const d = pos.distanceTo(new THREE.Vector3(ent.pos[0], ent.pos[1], ent.pos[2]));
      if (d < ent.radius) return { ...ent, id: ent.id };
    }
    return null;
  }

  getNearbyAction(pos) {
    if (!this.currentInteriorGroup) return null;

    const portal = this.currentPortalData;
    if (!portal) return null;

    const d = pos.distanceTo(portal.position);
    if (d < 2.0) {
      if (portal.targetInterior === null) {
        return { action: 'exit', label: 'EXIT INTERIOR', key: 'E' };
      }
      if (portal.userData && portal.userData.isShop) {
        return { action: 'shop', label: 'VEHICLE SHOP', key: 'E' };
      }
      if (portal.userData && portal.userData.isWardrobe) {
        return { action: 'wardrobe', label: 'WARDROBE', key: 'E' };
      }
      if (portal.userData && portal.userData.isSavePoint) {
        return { action: 'save', label: 'SAVE GAME', key: 'E' };
      }
      if (portal.userData && portal.userData.isMissionContact) {
        return { action: 'mission', label: 'START MISSION', key: 'E' };
      }
    }
    return null;
  }

  isInside() {
    return this.currentInteriorId !== null;
  }

  enter(interiorId) {
    if (this.isInside()) return null;
    const def = INTERIOR_ENTRANCES.find(e => e.id === interiorId);
    if (!def) return null;

    const interiorDef = this.interiors[interiorId];
    if (!interiorDef) return null;

    const entryPos = new THREE.Vector3(def.pos[0], def.pos[1], def.pos[2]);
    const exitPos = new THREE.Vector3(def.exitPos[0], def.exitPos[1], def.exitPos[2]);

    const group = new THREE.Group();
    group.name = `interior-${interiorDef.name}`;
    this.currentInteriorGroup = group;

    const state = this.persistentState.get(interiorId) || {};
    interiorDef.buildFn(group, this.renderer, state);

    this.interiorGroup.add(group);
    this.interiorGroup.visible = true;

    const portalGeo = new THREE.PlaneGeometry(3, 3);
    const portalMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide
    });
    const portal = new THREE.Mesh(portalGeo, portalMat);
    portal.position.copy(exitPos);
    portal.rotation.set(0, def.exitYaw || 0, 0);
    portal.userData = { interiorId };
    group.add(portal);

    this.currentInteriorId = interiorId;
    this.currentPortalData = {
      position: entryPos.clone(),
      targetInterior: null,
      targetPosition: entryPos,
      targetRotation: new THREE.Euler(0, def.exitYaw || 0, 0),
      userData: { interiorId }
    };

    return {
      spawn: [exitPos.x, exitPos.y, exitPos.z],
      collisionBoxes: [],
      bounds: def.bounds || { x: [-5, 5], z: [-5, 5] },
      title: def.name
    };
  }

  exit() {
    if (!this.isInside()) return null;

    if (this.currentInteriorGroup) {
      this.interiorGroup.remove(this.currentInteriorGroup);
      this._disposeGroup(this.currentInteriorGroup);
      this.currentInteriorGroup = null;
    }

    this.interiorGroup.visible = false;
    const exitPos = this.currentPortalData ? this.currentPortalData.targetPosition : null;
    const exitYaw = this.currentPortalData ? this.currentPortalData.targetRotation.y : 0;

    this.currentInteriorId = null;
    this.currentPortalData = null;

    return {
      exitPos: exitPos ? [exitPos.x, exitPos.y, exitPos.z] : [0, 0, 0],
      exitYaw
    };
  }

  _disposeGroup(group) {
    group.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach(m => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }

  update(dt) {
    if (!this.isInside()) return;
    const def = this.interiors[this.currentInteriorId];
    if (def && def.updateFn) {
      def.updateFn(dt, this.currentInteriorGroup, this.persistentState.get(this.currentInteriorId) || {});
    }
  }

  getCurrentInteriorId() {
    return this.currentInteriorId;
  }

  getPersistentState() {
    return Object.fromEntries(this.persistentState);
  }

  setPersistentState(key, value) {
    this.persistentState.set(key, value);
  }

  toSaveData() {
    return {
      currentInterior: this.currentInteriorId,
      persistentState: this.getPersistentState()
    };
  }

  fromSaveData(data) {
    if (!data) return;
    if (data.persistentState) {
      for (const [k, v] of Object.entries(data.persistentState)) {
        this.persistentState.set(k, v);
      }
    }
  }

  dispose() {
    if (this.currentInteriorGroup) {
      this.interiorGroup.remove(this.currentInteriorGroup);
      this._disposeGroup(this.currentInteriorGroup);
    }
    this.scene.remove(this.interiorGroup);
  }
}

export function createInteriorManager(scene, worldBuilder, renderer) {
  return new InteriorManager(scene, worldBuilder, renderer);
}