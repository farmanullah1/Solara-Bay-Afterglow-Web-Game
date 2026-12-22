import * as THREE from 'three';
import { INTERIOR_ENTRANCES } from './DistrictRegistry.js';
import { disposeObject3DResources } from './WorldStreamer.js';

const ROOM_CONFIGS = {
  'interior.garage': {
    title: "Sal's Auto Works",
    width: 18,
    depth: 16,
    height: 5.5,
    floorColor: 0x262e3a,
    wallColor: 0x3b4859,
    accentColor: 0xffd2a4,
    spawn: [0, 0, 5.2],
    exitSpot: [0, 0, 7.0],
    station: { x: 0, z: -4.6, action: 'shop', label: 'OPEN GARAGE & PAINT SHOP' },
    props: [
      { kind: 'lift', x: -3.5, z: -0.8, hx: 1.6, hz: 2.6, color: 0x5eead4 },
      { kind: 'counter', x: 5.0, z: -4.2, hx: 2.2, hz: 0.8, color: 0xe88a84 },
    ],
  },
  'interior.safehouse': {
    title: 'Ocean Mirage Loft',
    width: 14,
    depth: 14,
    height: 4.6,
    floorColor: 0x3a3240,
    wallColor: 0xd89aa8,
    accentColor: 0x4ade80,
    spawn: [0, 0, 4.4],
    exitSpot: [0, 0, 6.0],
    station: { x: -3.2, z: -3.6, action: 'save', label: 'REST & SAVE PROGRESS' },
    extraStation: { x: 3.4, z: -3.6, action: 'wardrobe', label: 'OPEN WARDROBE & OUTFITS' },
    terminalStation: { x: 3.4, z: 0.4, action: 'terminal', label: 'OPEN LOFT TERMINAL' },
    props: [
      { kind: 'bed', x: -3.6, z: -3.6, hx: 1.4, hz: 1.8, color: 0xf0a68b },
      { kind: 'lounge', x: 3.4, z: -1.8, hx: 1.5, hz: 0.9, color: 0x3b6e84 },
      { kind: 'desk', x: 3.4, z: 0.4, hx: 0.85, hz: 0.55, color: 0x243b5a },
    ],
  },
  'interior.shop': {
    title: 'Boardwalk Armory',
    width: 14,
    depth: 12,
    height: 4.8,
    floorColor: 0x1c2836,
    wallColor: 0x3b6e84,
    accentColor: 0x5eead4,
    spawn: [0, 0, 3.8],
    exitSpot: [0, 0, 5.1],
    station: { x: 0, z: -3.2, action: 'shop', label: 'BROWSE ARMORY & GEAR' },
    extraStation: { x: 4.4, z: -2.0, action: 'shooting-range', label: 'TIMED SHOOTING RANGE' },
    props: [
      { kind: 'counter', x: 0, z: -3.6, hx: 3.8, hz: 0.75, color: 0x243b5a },
      { kind: 'rack', x: -5.2, z: -0.5, hx: 0.6, hz: 2.8, color: 0xffbd91 },
    ],
  },
  'interior.club-afterglow': {
    title: 'Club Afterglow',
    width: 20,
    depth: 18,
    height: 6.2,
    floorColor: 0x161126,
    wallColor: 0x243b5a,
    accentColor: 0xff7fa8,
    spawn: [0, 0, 6.2],
    exitSpot: [0, 0, 8.0],
    station: { x: 0, z: -5.2, action: 'mission', label: 'SPEAK WITH CONTACT' },
    extraStation: { x: 6.2, z: 1.8, action: 'arcade', label: 'PLAY 1985 ARCADE CABINET' },
    terminalStation: { x: -5.4, z: 4.0, action: 'blackjack', label: 'PLAY NEON BLACKJACK' },
    props: [
      { kind: 'stage', x: 0, z: -6.4, hx: 5.5, hz: 1.6, color: 0xa88bc9 },
      { kind: 'counter', x: -6.8, z: 0.5, hx: 1.0, hz: 3.5, color: 0xff7fa8 },
    ],
  },
  'interior.palm-mall': {
    title: 'Palm Mall',
    width: 24,
    depth: 22,
    height: 6.8,
    floorColor: 0x241934,
    wallColor: 0x3b486b,
    accentColor: 0xff5fd2,
    spawn: [0, 0, 7.6],
    exitSpot: [0, 0, 9.6],
    station: { x: -4.8, z: -4.0, action: 'arcade', label: 'PLAY STAR VIPER ARCADE' },
    extraStation: { x: 5.2, z: -4.0, action: 'rc-course', label: 'RACE HIDDEN RC CAR COURSE' },
    terminalStation: { x: 0, z: -6.8, action: 'wardrobe', label: 'PALM MALL BOUTIQUE' },
    props: [
      { kind: 'counter', x: -7.5, z: -4.5, hx: 1.2, hz: 2.2, color: 0x00f0ff },
      { kind: 'stage', x: 6.2, z: -6.5, hx: 3.6, hz: 1.4, color: 0xff5fd2 },
      { kind: 'lounge', x: 0, z: 0.5, hx: 1.8, hz: 1.1, color: 0xffbd91 },
    ],
  },
  'interior.sals-bar': {
    title: "Sal's Edge Bar",
    width: 16,
    depth: 14,
    height: 4.8,
    floorColor: 0x2a1d19,
    wallColor: 0x4b2f28,
    accentColor: 0xffb347,
    spawn: [0, 0, 4.4],
    exitSpot: [0, 0, 6.0],
    station: { x: 0, z: -3.2, action: 'mission', label: 'SPEAK WITH SAL BELLINI' },
    extraStation: { x: -4.8, z: 0.2, action: 'arcade', label: 'PLAY BARTOP ARCADE' },
    props: [
      { kind: 'counter', x: 0, z: -4.2, hx: 4.4, hz: 0.85, color: 0x6e432b },
      { kind: 'lounge', x: 4.8, z: 1.0, hx: 1.4, hz: 1.2, color: 0x8f5b58 },
    ],
  },
};

export class InteriorManager {
  constructor(scene, worldGroup = null) {
    this.scene = scene;
    this.worldGroup = worldGroup && worldGroup.worldGroup ? worldGroup.worldGroup : worldGroup;
    this.activeId = null;
    this.activeEntrance = null;
    this.interiorGroup = null;
    this.collisionBoxes = [];
    this.bounds = null;
    this.station = null;
    this.extraStation = null;
    this.terminalStation = null;
    this.exitSpot = null;
    this._savedFog = null;
    this.playerRef = null;
    this.cameraRef = null;
    this._elapsed = 0;
    this._keyLight = null;
    this._stationRings = [];
  }

  setPlayerReference(player, camera) {
    this.playerRef = player;
    this.cameraRef = camera;
  }

  update(dt = 0.016) {
    if (!this.activeId || !this.interiorGroup) return;
    this._elapsed += Math.max(0, Math.min(0.1, Number(dt) || 0));
    const t = this._elapsed;
    const isClub = this.activeId === 'interior.club-afterglow';
    const beat = isClub ? Math.sin(t * 7.8) * 0.5 + 0.5 : Math.sin(t * 1.9) * 0.5 + 0.5;
    if (this._keyLight) {
      this._keyLight.intensity = isClub ? 2.4 + beat * 1.35 : 2.6 + beat * 0.38;
    }
    for (let i = 0; i < this._stationRings.length; i++) {
      const ring = this._stationRings[i];
      const pulse = 1 + Math.sin(t * 2.4 + i * 1.3) * 0.05;
      ring.scale.set(pulse, pulse, 1);
      if (ring.material && Number.isFinite(ring.material.emissiveIntensity)) {
        ring.material.emissiveIntensity = 1.1 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.3));
      }
    }
  }

  isInside() {
    return this.activeId !== null;
  }

  getActiveTitle() {
    return this.activeId && ROOM_CONFIGS[this.activeId] ? ROOM_CONFIGS[this.activeId].title : null;
  }

  getCollisionBoxes() {
    return this.collisionBoxes;
  }

  getBounds() {
    return this.bounds;
  }

  findNearbyEntrance(pos, maxDist = 5.5) {
    if (this.isInside() || !pos) return null;
    for (const ent of INTERIOR_ENTRANCES) {
      const dx = pos.x - ent.pos[0];
      const dz = pos.z - ent.pos[2];
      if (Math.hypot(dx, dz) <= Math.min(maxDist, ent.radius)) {
        return ent;
      }
    }
    return null;
  }

  getNearbyAction(pos) {
    if (!this.isInside() || !pos) return null;
    if (this.exitSpot && Math.hypot(pos.x - this.exitSpot[0], pos.z - this.exitSpot[2]) < 2.6) {
      return { action: 'exit', label: `EXIT ${this.getActiveTitle().toUpperCase()}`, key: 'E' };
    }
    if (this.station && Math.hypot(pos.x - this.station.x, pos.z - this.station.z) < 3.0) {
      return { action: this.station.action, label: this.station.label, key: 'E' };
    }
    if (this.extraStation && Math.hypot(pos.x - this.extraStation.x, pos.z - this.extraStation.z) < 3.0) {
      return { action: this.extraStation.action, label: this.extraStation.label, key: 'E' };
    }
    if (this.terminalStation && Math.hypot(pos.x - this.terminalStation.x, pos.z - this.terminalStation.z) < 2.8) {
      return { action: this.terminalStation.action, label: this.terminalStation.label, key: 'E' };
    }
    return null;
  }

  enter(interiorId) {
    const cfg = ROOM_CONFIGS[interiorId];
    const entrance = INTERIOR_ENTRANCES.find((e) => e.id === interiorId);
    if (!cfg || !entrance) return null;

    if (this.interiorGroup) {
      this.exit();
    }

    this.activeId = interiorId;
    this.activeEntrance = entrance;
    this.collisionBoxes = [];
    const hw = cfg.width * 0.5;
    const hd = cfg.depth * 0.5;
    this.bounds = {
      minX: -hw + 0.35,
      maxX: hw - 0.35,
      minZ: -hd + 0.35,
      maxZ: hd - 0.35,
    };
    this.station = { ...cfg.station };
    this.extraStation = cfg.extraStation ? { ...cfg.extraStation } : null;
    this.terminalStation = cfg.terminalStation ? { ...cfg.terminalStation } : null;
    this.exitSpot = [...cfg.exitSpot];

    if (this.worldGroup) this.worldGroup.visible = false;
    if (this.scene && this.scene.fog) {
      this._savedFog = this.scene.fog.density;
      this.scene.fog.density = 0.0005;
    }

    const group = new THREE.Group();
    group.name = `interior:${interiorId}`;

    // Isolated lighting rig for crisp, readable interior shading
    const hemi = new THREE.HemisphereLight(0xffe8d6, 0x1a2234, 1.35);
    const key = new THREE.PointLight(cfg.accentColor, 2.8, 28, 1.6);
    key.position.set(0, cfg.height - 0.8, 0);
    this._keyLight = key;
    this._stationRings = [];
    this._elapsed = 0;
    const fill = new THREE.PointLight(0xfff1dc, 1.4, 24, 1.8);
    fill.position.set(0, cfg.height - 1.1, hd * 0.45);
    group.add(hemi, key, fill);

    const floorMat = new THREE.MeshStandardMaterial({ color: cfg.floorColor, roughness: 0.72, metalness: 0.08 });
    const wallMat = new THREE.MeshStandardMaterial({ color: cfg.wallColor, roughness: 0.84, metalness: 0.04 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: cfg.accentColor,
      emissive: cfg.accentColor,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(cfg.width, cfg.depth), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(cfg.width, cfg.depth), wallMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = cfg.height;
    group.add(ceiling);

    // Perimeter walls
    const wallThick = 0.5;
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, cfg.height, wallThick), wallMat);
    northWall.position.set(0, cfg.height * 0.5, -hd);
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, cfg.height, wallThick), wallMat);
    southWall.position.set(0, cfg.height * 0.5, hd);
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, cfg.height, cfg.depth), wallMat);
    westWall.position.set(-hw, cfg.height * 0.5, 0);
    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, cfg.height, cfg.depth), wallMat);
    eastWall.position.set(hw, cfg.height * 0.5, 0);
    group.add(northWall, southWall, westWall, eastWall);

    // Neon ceiling coving strip
    const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(cfg.width - 1.2, 0.14, 0.14), trimMat);
    neonTrim.position.set(0, cfg.height - 0.35, -hd + 0.35);
    group.add(neonTrim);

    // Room props + collision boxes
    for (const p of cfg.props) {
      const pMat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.62, metalness: 0.18 });
      const h = p.kind === 'rack' ? 2.2 : p.kind === 'lift' ? 0.25 : 1.05;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(p.hx * 2, h, p.hz * 2), pMat);
      mesh.position.set(p.x, h * 0.5, p.z);
      group.add(mesh);
      this.collisionBoxes.push({ x: p.x, z: p.z, hx: p.hx, hz: p.hz, h });
    }

    // Station marker ring & Exit doorway ring
    const stationRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 24), trimMat);
    stationRing.rotation.x = -Math.PI / 2;
    stationRing.position.set(cfg.station.x, 0.03, cfg.station.z);
    this._stationRings.push(stationRing);
    group.add(stationRing);

    if (cfg.extraStation) {
      const extraRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 24), trimMat);
      extraRing.rotation.x = -Math.PI / 2;
      extraRing.position.set(cfg.extraStation.x, 0.03, cfg.extraStation.z);
      this._stationRings.push(extraRing);
      group.add(extraRing);
    }

    if (cfg.terminalStation) {
      const termMat = new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x5eead4,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      });
      const termRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.05, 24), termMat);
      termRing.rotation.x = -Math.PI / 2;
      termRing.position.set(cfg.terminalStation.x, 0.03, cfg.terminalStation.z);
      this._stationRings.push(termRing);
      group.add(termRing);
    }

    const exitMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x5eead4,
      emissiveIntensity: 1.25,
      roughness: 0.3,
    });
    const exitRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.25, 24), exitMat);
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(cfg.exitSpot[0], 0.03, cfg.exitSpot[2]);
    this._stationRings.push(exitRing);
    group.add(exitRing);

    this.interiorGroup = group;
    if (this.scene) this.scene.add(group);

    return {
      id: interiorId,
      title: cfg.title,
      spawn: [...cfg.spawn],
      bounds: this.bounds,
      collisionBoxes: this.collisionBoxes,
    };
  }

  exit() {
    const prevEntrance = this.activeEntrance;
    if (this.interiorGroup) {
      if (this.scene) this.scene.remove(this.interiorGroup);
      disposeObject3DResources(this.interiorGroup);
      this.interiorGroup = null;
    }
    if (this.worldGroup) this.worldGroup.visible = true;
    if (this.scene && this.scene.fog && this._savedFog !== null) {
      this.scene.fog.density = this._savedFog;
      this._savedFog = null;
    }
    this.activeId = null;
    this.activeEntrance = null;
    this.collisionBoxes = [];
    this.bounds = null;
    this.station = null;
    this.extraStation = null;
    this.terminalStation = null;
    this.exitSpot = null;
    this._keyLight = null;
    this._stationRings = [];
    this._elapsed = 0;

    return prevEntrance
      ? { exitPos: [...prevEntrance.exitPos], exitYaw: prevEntrance.exitYaw }
      : { exitPos: [-45, 0, 8], exitYaw: 0 };
  }

  dispose() {
    this.exit();
  }
}
