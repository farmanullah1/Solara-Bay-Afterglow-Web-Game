import * as THREE from 'three';
import { INTERIOR_ENTRANCES } from './DistrictRegistry.js';
import { disposeObject3DResources } from './WorldStreamer.js';
import {
  createBrushedMetalTextures,
  createCheckeredDinerTextures,
  createClubFloorTextures,
  createGarageConcreteTextures,
  createStuccoTextures,
  createTerrazzoTextures,
  createWoodBarTextures,
} from '../engine/ProceduralTextures.js';

function buildInteriorPosterTexture(title, subtitle, bgHex, accentHex) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 160);
  g.addColorStop(0, bgHex);
  g.addColorStop(1, '#0c1322');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 160);
  // Stylized 1985 sunset disc motif
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.28;
  if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
    ctx.beginPath();
    ctx.arc(128, 72, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;
  // Crisp horizon bars across sun disc
  ctx.fillStyle = bgHex;
  for (let y = 74; y < 110; y += 8) {
    ctx.fillRect(82, y, 92, 3);
  }
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 144);
  ctx.fillStyle = '#fff5ea';
  ctx.font = '800 22px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 88);
  ctx.fillStyle = accentHex;
  ctx.font = '700 12px Arial';
  ctx.fillText(subtitle, 128, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoomFloorMaterial(interiorId, cfg) {
  if (interiorId === 'interior.garage') {
    const tex = createGarageConcreteTextures(128);
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: tex.map, roughnessMap: tex.roughnessMap, normalMap: tex.normalMap,
      roughness: 0.78, metalness: 0.14, clearcoat: 0.35, clearcoatRoughness: 0.28,
    });
  }
  if (interiorId === 'interior.safehouse' || interiorId === 'interior.palm-mall') {
    const tex = createTerrazzoTextures(128);
    tex.map.repeat.set(3, 3);
    tex.roughnessMap.repeat.set(3, 3);
    return new THREE.MeshPhysicalMaterial({
      color: interiorId === 'interior.safehouse' ? 0xe8d5d8 : 0xd6d2ee,
      map: tex.map, roughnessMap: tex.roughnessMap,
      roughness: 0.34, metalness: 0.08, clearcoat: 0.65, clearcoatRoughness: 0.18,
    });
  }
  if (interiorId === 'interior.shop') {
    const tex = createBrushedMetalTextures(128);
    tex.map.repeat.set(4, 4);
    tex.roughnessMap.repeat.set(4, 4);
    return new THREE.MeshPhysicalMaterial({
      color: 0x3b4d5c, map: tex.map, roughnessMap: tex.roughnessMap,
      roughness: 0.48, metalness: 0.38, clearcoat: 0.25, clearcoatRoughness: 0.32,
    });
  }
  if (interiorId === 'interior.club-afterglow') {
    const tex = createClubFloorTextures(128, [0, 240, 255], [255, 95, 210]);
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: tex.map, roughnessMap: tex.roughnessMap,
      roughness: 0.22, metalness: 0.35, clearcoat: 0.85, clearcoatRoughness: 0.12,
    });
  }
  if (interiorId === 'interior.pier-arcade') {
    const tex = createClubFloorTextures(128, [94, 234, 212], [183, 160, 255]);
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: tex.map, roughnessMap: tex.roughnessMap,
      roughness: 0.26, metalness: 0.28, clearcoat: 0.72, clearcoatRoughness: 0.16,
    });
  }
  if (interiorId === 'interior.sals-bar') {
    const tex = createWoodBarTextures(128);
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: tex.map, roughnessMap: tex.roughnessMap, normalMap: tex.normalMap,
      roughness: 0.48, metalness: 0.06, clearcoat: 0.45, clearcoatRoughness: 0.24,
    });
  }
  if (interiorId === 'interior.coral-diner') {
    const tex = createCheckeredDinerTextures(128);
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: tex.map, roughnessMap: tex.roughnessMap,
      roughness: 0.26, metalness: 0.06, clearcoat: 0.78, clearcoatRoughness: 0.14,
    });
  }
  return new THREE.MeshStandardMaterial({ color: cfg.floorColor, roughness: 0.72, metalness: 0.08 });
}

const ROOM_POSTERS = {
  'interior.garage': [
    ['SOLARA GP 85', 'TURBO TUNE · PAINT', '#1c2a3c', '#ffd2a4'],
    ['NITRO WORKS', 'EST. 1978', '#221c2c', '#5eead4'],
  ],
  'interior.safehouse': [
    ['PALM MIRAGE', 'SUNSET OVER THE BAY', '#2b1b3d', '#ff7fa8'],
    ['CORAL KEYS', 'MIDNIGHT TIDE', '#132a3c', '#5eead4'],
  ],
  'interior.shop': [
    ['ARMORY SPEC', 'RANGE CERTIFIED', '#142636', '#5eead4'],
    ['COAST GUARD', 'GEAR & OPTICS', '#1b2030', '#ffbd91'],
  ],
  'interior.club-afterglow': [
    ['AFTERGLOW', 'LIVE SYNTHWAVE', '#1d0d33', '#ff5fd2'],
    ['MIDNIGHT BAY', 'NO COVER TIL 10', '#0c1f36', '#00f0ff'],
  ],
  'interior.palm-mall': [
    ['STAR VIPER', 'HIGH SCORE ARENA', '#1e1338', '#ff5fd2'],
    ['RC GRAND PRIX', 'ATRIUM TRACK', '#0f2936', '#00f0ff'],
  ],
  'interior.sals-bar': [
    ['OLD LANTERN', 'CUBAN RUM · JAZZ', '#2d1914', '#ffb347'],
    ['SAL BELLINI', 'PRIVATE RESERVE', '#1f1614', '#ffd185'],
  ],
  'interior.pier-arcade': [
    ['CLAW CATCH 85', 'PRIZE LOUNGE', '#111d36', '#5eead4'],
    ['MIRAGE DICE', 'PIER CLASSIC', '#241436', '#ff7eb6'],
  ],
  'interior.coral-diner': [
    ['CORAL STAR', 'OPEN 24 HOURS', '#2d1636', '#ff3fa4'],
    ['COLADA & SUN', 'CAFE CUBANO', '#12293a', '#38bdf8'],
  ],
};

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
  'interior.pier-arcade': {
    title: 'Mirage Pier Arcade',
    width: 20,
    depth: 16,
    height: 5.8,
    floorColor: 0x151829,
    wallColor: 0x26354f,
    accentColor: 0x5eead4,
    spawn: [0, 0, 5.8],
    exitSpot: [0, 0, 7.2],
    station: { x: -4.6, z: -2.8, action: 'arcade', label: 'PLAY STAR VIPER ARCADE' },
    extraStation: { x: 4.6, z: -2.8, action: 'dice-85', label: 'PLAY MIRAGE DICE 85' },
    terminalStation: { x: 0, z: -4.8, action: 'claw-catch-85', label: 'PLAY CLAW CATCH 85' },
    props: [
      { kind: 'counter', x: -6.4, z: -2.8, hx: 1.1, hz: 3.0, color: 0xff7eb6 },
      { kind: 'lounge', x: 5.2, z: 1.2, hx: 1.5, hz: 1.1, color: 0x2dd4bf },
      { kind: 'stage', x: 0, z: -6.2, hx: 4.6, hz: 1.2, color: 0x5eead4 },
    ],
  },
  'interior.coral-diner': {
    title: 'Coral Star 1985 Diner',
    width: 18,
    depth: 14,
    height: 4.8,
    floorColor: 0x1c1826,
    wallColor: 0x3b2a47,
    accentColor: 0xff3fa4,
    spawn: [0, 0, 5.0],
    exitSpot: [0, 0, 6.2],
    station: { x: -2.6, z: -2.8, action: 'diner-coffee', label: 'CUBAN COFFEE & PASTELITO ($25)' },
    extraStation: { x: 2.8, z: -2.8, action: 'diner-combo', label: 'CORAL STAR COMBO ($55)' },
    terminalStation: { x: 5.8, z: 1.4, action: 'claw-catch-85', label: 'DINER CLAW MACHINE' },
    props: [
      { kind: 'counter', x: 0, z: -3.9, hx: 5.2, hz: 0.9, color: 0xff3fa4 },
      { kind: 'lounge', x: -5.4, z: 1.4, hx: 1.4, hz: 1.2, color: 0x38bdf8 },
      { kind: 'lounge', x: 5.4, z: -0.8, hx: 1.2, hz: 1.2, color: 0xf472b6 },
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
    this._vehicleMeshFactory = null;
    this._currentShowcaseId = null;
  }

  setVehicleMeshFactory(fn) {
    this._vehicleMeshFactory = typeof fn === 'function' ? fn : null;
  }

  setPlayerReference(player, camera) {
    this.playerRef = player;
    this.cameraRef = camera;
  }

  update(dt = 0.016) {
    if (!this.activeId || !this.interiorGroup) return;
    const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    this._elapsed += safeDt;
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
    if (this._decorRefs?.showcasePlinth) {
      const rate = this._decorRefs.turntableRate ?? 0.42;
      this._decorRefs.showcasePlinth.rotation.y += safeDt * rate;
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

    // Isolated lighting rig with warm key + cool rim contrast for crisp, readable interior shading
    const hemi = new THREE.HemisphereLight(0xffe8d6, 0x10283d, 1.38);
    const key = new THREE.PointLight(cfg.accentColor, 2.9, 28, 1.55);
    key.position.set(0, cfg.height - 0.75, -hd * 0.2);
    this._keyLight = key;
    this._stationRings = [];
    this._elapsed = 0;
    const fill = new THREE.PointLight(0xffebd4, 1.55, 24, 1.75);
    fill.position.set(-hw * 0.45, cfg.height - 1.1, hd * 0.45);
    const rim = new THREE.PointLight(0x4fd1e5, 1.15, 22, 1.85);
    rim.position.set(hw * 0.55, cfg.height - 1.3, -hd * 0.5);
    group.add(hemi, key, fill, rim);

    const floorMat = createRoomFloorMaterial(interiorId, cfg);
    const wallStucco = createStuccoTextures(128, [224, 214, 212]);
    const wallMat = new THREE.MeshStandardMaterial({
      color: cfg.wallColor,
      map: wallStucco.map,
      roughnessMap: wallStucco.roughnessMap,
      normalMap: wallStucco.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.84,
      metalness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: cfg.accentColor,
      emissive: cfg.accentColor,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    });
    const baseboardMat = new THREE.MeshStandardMaterial({ color: 0x151e2c, roughness: 0.45, metalness: 0.42 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(cfg.width, cfg.depth), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(cfg.width, cfg.depth), new THREE.MeshStandardMaterial({ color: 0x141b26, roughness: 0.9 }));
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
    // Low baseboards grounding walls cleanly to floor
    const baseN = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, 0.22, 0.56), baseboardMat);
    baseN.position.set(0, 0.11, -hd + 0.04);
    const baseW = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, cfg.depth), baseboardMat);
    baseW.position.set(-hw + 0.04, 0.11, 0);
    const baseE = baseW.clone();
    baseE.position.x = hw - 0.04;
    group.add(northWall, southWall, westWall, eastWall, baseN, baseW, baseE);

    // Neon ceiling coving strips on north & side walls + overhead signage bar
    const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(cfg.width - 1.2, 0.14, 0.14), trimMat);
    neonTrim.position.set(0, cfg.height - 0.35, -hd + 0.35);
    const neonSideW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, cfg.depth - 2.0), trimMat);
    neonSideW.position.set(-hw + 0.34, cfg.height - 0.35, 0);
    const neonSideE = neonSideW.clone();
    neonSideE.position.x = hw - 0.34;
    group.add(neonTrim, neonSideW, neonSideE);

    // Framed 1985 art posters on east/west/north walls
    const posters = ROOM_POSTERS[interiorId] || ROOM_POSTERS['interior.safehouse'];
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.38, metalness: 0.55 });
    posters.forEach(([title, sub, bg, acc], idx) => {
      const pTex = buildInteriorPosterTexture(title, sub, bg, acc);
      const pMat = pTex
        ? new THREE.MeshStandardMaterial({ map: pTex, emissiveMap: pTex, emissive: new THREE.Color(acc), emissiveIntensity: 0.26, roughness: 0.35 })
        : new THREE.MeshStandardMaterial({ color: acc, roughness: 0.4 });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.72, 0.08), frameMat);
      const art = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 1.5), pMat);
      art.position.z = 0.05;
      frame.add(art);
      if (idx === 0) {
        frame.position.set(hw - 0.32, 2.35, -1.2);
        frame.rotation.y = -Math.PI / 2;
      } else {
        frame.position.set(interiorId === 'interior.safehouse' ? 3.2 : -3.4, 2.45, -hd + 0.32);
      }
      group.add(frame);
    });

    // Room props + collision boxes (with tabletop/trim & booth sconce detail)
    const counterTopMat = new THREE.MeshPhysicalMaterial({ color: 0xf4ece4, roughness: 0.2, metalness: 0.12, clearcoat: 0.72 });
    const sconceMat = new THREE.MeshStandardMaterial({ color: 0xffe6c2, emissive: 0xffb366, emissiveIntensity: 1.45, roughness: 0.2 });
    for (const p of cfg.props) {
      const pMat = new THREE.MeshStandardMaterial({ color: p.color, roughness: p.kind === 'counter' ? 0.38 : 0.62, metalness: p.kind === 'lift' ? 0.55 : 0.18 });
      const h = p.kind === 'rack' ? 2.2 : p.kind === 'lift' ? 0.25 : 1.05;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(p.hx * 2, h, p.hz * 2), pMat);
      mesh.position.set(p.x, h * 0.5, p.z);
      group.add(mesh);
      if (p.kind === 'counter') {
        const top = new THREE.Mesh(new THREE.BoxGeometry(p.hx * 2 + 0.16, 0.09, p.hz * 2 + 0.16), counterTopMat);
        top.position.set(p.x, h + 0.04, p.z);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), sconceMat);
        lamp.position.set(p.x, h + 1.55, p.z);
        group.add(top, lamp);
      } else if (p.kind === 'lounge') {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(p.hx * 1.9, 0.24, p.hz * 0.48), new THREE.MeshStandardMaterial({ color: 0xfff0e4, roughness: 0.85 }));
        cushion.position.set(p.x, h + 0.1, p.z - p.hz * 0.65);
        group.add(cushion);
      } else if (p.kind === 'stage') {
        const rimStrip = new THREE.Mesh(new THREE.BoxGeometry(p.hx * 2, 0.08, 0.08), trimMat);
        rimStrip.position.set(p.x, h, p.z + p.hz + 0.04);
        group.add(rimStrip);
      }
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

    this._decorRefs = null;
    if (interiorId === 'interior.safehouse') {
      const neonMat = new THREE.MeshStandardMaterial({
        color: 0xff4fa3,
        emissive: 0xff4fa3,
        emissiveIntensity: 1.85,
        roughness: 0.2,
      });
      const neonFrame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 0.14), neonMat);
      neonFrame.name = 'safehouse_neon_sign';
      neonFrame.position.set(0, 3.0, -cfg.depth / 2 + 0.22);
      const neonLight = new THREE.PointLight(0xff6eb8, 1.6, 12, 2);
      neonLight.position.set(0, 2.8, -cfg.depth / 2 + 1.4);
      const rugMat = new THREE.MeshStandardMaterial({ color: 0xb85b7a, roughness: 0.92, metalness: 0.02 });
      const rug = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.04, 3.2), rugMat);
      rug.name = 'safehouse_lounge_rug';
      rug.position.set(0, 0.02, -0.5);

      const trophyWall = new THREE.Group();
      trophyWall.name = 'safehouse_trophy_wall';
      trophyWall.position.set(-cfg.width / 2 + 0.32, 1.75, -1.6);
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.12, 5.4),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 }),
      );
      trophyWall.add(shelf);
      const trophies = [];
      for (let i = 0; i < 9; i++) {
        const tMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.8 });
        const tMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.42, 8), tMat);
        tMesh.position.set(0.06, 0.28, -2.3 + i * 0.57);
        trophyWall.add(tMesh);
        trophies.push(tMesh);
      }

      const showcasePlinth = new THREE.Group();
      showcasePlinth.name = 'safehouse_showcase_plinth';
      showcasePlinth.position.set(-3.4, 0.0, 2.2);
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.15, 2.28, 0.14, 24),
        new THREE.MeshStandardMaterial({ color: 0x1a2234, roughness: 0.35, metalness: 0.7 }),
      );
      pad.position.y = 0.07;
      const padRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.18, 0.04, 8, 32),
        new THREE.MeshStandardMaterial({ color: 0x00d8f0, emissive: 0x00d8f0, emissiveIntensity: 1.4 }),
      );
      padRing.rotation.x = Math.PI / 2;
      padRing.position.y = 0.14;
      showcasePlinth.add(pad, padRing);
      const showcaseSlot = new THREE.Group();
      showcaseSlot.name = 'safehouse_showcase_vehicle';
      showcaseSlot.position.y = 0.14;
      showcaseSlot.scale.setScalar(0.62);
      showcasePlinth.add(showcaseSlot);
      const showcaseLight = new THREE.PointLight(0xffffff, 1.8, 10, 1.8);
      showcaseLight.position.set(-3.4, 3.0, 2.2);

      group.add(neonFrame, neonLight, rug, trophyWall, showcasePlinth, showcaseLight);
      this._decorRefs = { neonMat, neonLight, rugMat, trophies, showcasePlinth, showcaseSlot, padRing, showcaseLight, turntableRate: 0.42 };
      this._currentShowcaseId = null;
      if (this._pendingDecor) {
        this.applySafehouseDecor(this._pendingDecor.decor, this._pendingDecor.medals);
      } else {
        this.applySafehouseDecor({ neonId: 'vice-palm', loungeId: 'pastel-rose', showcaseVehicleId: 'vehicle.coupe' }, {});
      }
    }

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

  _rebuildShowcaseVehicle(vehicleId) {
    if (!this._decorRefs?.showcaseSlot) return;
    const slot = this._decorRefs.showcaseSlot;
    while (slot.children.length > 0) {
      const child = slot.children.pop();
      disposeObject3DResources(child);
    }
    const id = typeof vehicleId === 'string' && vehicleId.startsWith('vehicle.') ? vehicleId : 'vehicle.coupe';
    let mesh = null;
    if (this._vehicleMeshFactory) {
      try {
        mesh = this._vehicleMeshFactory(id);
      } catch {
        mesh = null;
      }
    }
    if (!mesh) {
      mesh = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.72, 4.1),
        new THREE.MeshStandardMaterial({ color: 0xff4fa3, roughness: 0.25, metalness: 0.65 }),
      );
      body.position.y = 0.65;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.5, 1.9),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.8 }),
      );
      roof.position.set(0, 1.18, -0.15);
      mesh.add(body, roof);
    }
    slot.add(mesh);
    this._currentShowcaseId = id;
  }

  applySafehouseDecor(decor = null, medals = {}) {
    this._pendingDecor = { decor, medals };
    if (!this._decorRefs) return false;
    const neonColors = {
      'vice-palm': [0xff4fa3, 0xff6eb8],
      'cyan-wave': [0x00d8f0, 0x4ceaff],
      'sunset-club': [0xff7b3a, 0xffa066],
      'gold-dynasty': [0xfbbf24, 0xfde047],
    };
    const rugColors = {
      'pastel-rose': 0xb85b7a,
      'emerald-velvet': 0x1d6f5c,
      'midnight-chrome': 0x26334a,
      'ivory-luxe': 0xe5dcc8,
    };
    const tierHex = { none: 0x334155, bronze: 0xd99a6c, silver: 0xcbd5e1, gold: 0xfbbf24 };
    const [nc, nl] = neonColors[decor?.neonId] || neonColors['vice-palm'];
    this._decorRefs.neonMat.color.setHex(nc);
    this._decorRefs.neonMat.emissive.setHex(nc);
    this._decorRefs.neonLight.color.setHex(nl);
    if (this._decorRefs.padRing?.material) {
      this._decorRefs.padRing.material.color.setHex(nc);
      this._decorRefs.padRing.material.emissive.setHex(nc);
    }
    this._decorRefs.rugMat.color.setHex(rugColors[decor?.loungeId] || rugColors['pastel-rose']);

    const spotThemes = {
      'white-studio': [0xffffff, 1.8],
      'vice-pink': [0xff4fa3, 2.3],
      'cyan-beam': [0x00f0ff, 2.3],
      'golden-hour': [0xfbbf24, 2.4],
    };
    const [spCol, spInt] = spotThemes[decor?.spotlightId] || spotThemes['white-studio'];
    if (this._decorRefs.showcaseLight) {
      this._decorRefs.showcaseLight.color.setHex(spCol);
      this._decorRefs.showcaseLight.intensity = spInt;
    }
    const speedMap = { paused: 0, slow: 0.18, showroom: 0.48 };
    this._decorRefs.turntableRate = decor?.turntableSpeed in speedMap ? speedMap[decor.turntableSpeed] : 0.48;

    const nextVeh = decor?.showcaseVehicleId || 'vehicle.coupe';
    if (this._currentShowcaseId !== nextVeh) {
      this._rebuildShowcaseVehicle(nextVeh);
    }

    const medalIds = [
      'medal.street-runner',
      'medal.heat-breaker',
      'medal.drift-artist',
      'medal.stunt-ace',
      'medal.vice-mogul',
      'medal.top-gun',
      'medal.speed-demon',
      'medal.hustler',
      'medal.mastermind',
    ];
    for (let i = 0; i < this._decorRefs.trophies.length; i++) {
      const mesh = this._decorRefs.trophies[i];
      const tier = medals?.[medalIds[i]]?.tier || 'none';
      const hex = tierHex[tier] || tierHex.none;
      mesh.material.color.setHex(hex);
      mesh.material.emissive.setHex(tier === 'none' ? 0x000000 : hex);
      mesh.material.emissiveIntensity = tier === 'none' ? 0 : 0.45;
    }
    return true;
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
