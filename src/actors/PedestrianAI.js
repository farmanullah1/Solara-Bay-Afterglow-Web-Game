import * as THREE from 'three';
import { SeededRandom, SIM_SEEDS } from '../engine/SeededRandom.js';
import { SpatialGrid2D } from '../engine/SpatialGrid.js';
import { getDistrictDefinition } from '../world/DistrictRegistry.js';
import { AI_STATES, canPerceiveTarget, resolveAgentTransition } from './AgentPerception.js';

const v3v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const STATE_IDLE = AI_STATES.IDLE;
export const STATE_PATROL = AI_STATES.PATROL;
export const STATE_WALK = AI_STATES.PATROL;
export const STATE_INVESTIGATE = AI_STATES.INVESTIGATE;
export const STATE_FLEE = AI_STATES.FLEE;
export const STATE_CHASE = AI_STATES.CHASE;
export const STATE_CROSS = 'cross';

// Connected pedestrian navigation graph nodes (sidewalks, plazas, idle benches, crosswalk endpoints)
export const SIDEWALK_GRAPH = [
  // Marina Crescent promenade, storefronts & boardwalk extension
  { id: 'sw.mc.0', x: -112, z: -72, kind: 'sidewalk', district: 'MARINA CRESCENT', neighbors: ['sw.mc.1', 'sw.bw.0'] },
  { id: 'sw.mc.1', x: -112, z: -42, kind: 'idle_bench', district: 'MARINA CRESCENT', neighbors: ['sw.mc.0', 'sw.mc.2', 'sw.mc.5'] },
  { id: 'sw.mc.2', x: -112, z: -12, kind: 'sidewalk', district: 'MARINA CRESCENT', neighbors: ['sw.mc.1', 'sw.mc.3', 'sw.mc.6', 'sw.ck.0'] },
  { id: 'sw.mc.3', x: -112, z: 22, kind: 'idle_bench', district: 'MARINA CRESCENT', neighbors: ['sw.mc.2', 'sw.mc.4', 'sw.mc.alley0', 'sw.ck.1'] },
  { id: 'sw.mc.4', x: -112, z: 54, kind: 'sidewalk', district: 'MARINA CRESCENT', neighbors: ['sw.mc.3', 'sw.mc.7', 'sw.ck.2'] },
  { id: 'sw.mc.5', x: -84, z: -42, kind: 'sidewalk', district: 'MARINA CRESCENT', neighbors: ['sw.mc.1', 'sw.mc.6', 'sw.ol.0', 'sw.ol.alley0'] },
  { id: 'sw.mc.6', x: -84, z: -12, kind: 'crosswalk', district: 'MARINA CRESCENT', neighbors: ['sw.mc.2', 'sw.mc.5', 'sw.ol.1'] },
  { id: 'sw.mc.7', x: -84, z: 54, kind: 'crosswalk', district: 'MARINA CRESCENT', neighbors: ['sw.mc.4', 'sw.ph.0', 'sw.mc.alley0'] },
  { id: 'sw.mc.alley0', x: -92, z: 15, kind: 'idle_plaza', district: 'MARINA CRESCENT', neighbors: ['sw.mc.3', 'sw.mc.7'] },
  // Coral Keys waterfront boardwalk fringe & outer island beaches
  { id: 'sw.ck.0', x: -124, z: -16, kind: 'idle_bench', district: 'CORAL KEYS', neighbors: ['sw.mc.2', 'sw.ck.1', 'sw.ck.north'] },
  { id: 'sw.ck.1', x: -124, z: 18, kind: 'sidewalk', district: 'CORAL KEYS', neighbors: ['sw.mc.3', 'sw.ck.0', 'sw.ck.2', 'sw.ck.mid'] },
  { id: 'sw.ck.2', x: -124, z: 54, kind: 'idle_bench', district: 'CORAL KEYS', neighbors: ['sw.mc.4', 'sw.ck.1', 'sw.ck.south'] },
  { id: 'sw.ck.north', x: -188, z: -56, kind: 'idle_plaza', district: 'CORAL KEYS', neighbors: ['sw.ck.0', 'sw.ck.mid'] },
  { id: 'sw.ck.mid', x: -196, z: 36, kind: 'idle_plaza', district: 'CORAL KEYS', neighbors: ['sw.ck.1', 'sw.ck.north', 'sw.ck.south'] },
  { id: 'sw.ck.south', x: -178, z: 94, kind: 'sidewalk', district: 'CORAL KEYS', neighbors: ['sw.ck.2', 'sw.ck.mid'] },
  // Old Lantern pedestrian alleys & market square
  { id: 'sw.ol.0', x: -24, z: -42, kind: 'idle_plaza', district: 'OLD LANTERN', neighbors: ['sw.mc.5', 'sw.ol.1', 'sw.ol.2', 'sw.bw.1', 'sw.ol.alley0'] },
  { id: 'sw.ol.1', x: -24, z: -18, kind: 'sidewalk', district: 'OLD LANTERN', neighbors: ['sw.mc.6', 'sw.ol.0', 'sw.ol.3'] },
  { id: 'sw.ol.2', x: 24, z: -42, kind: 'sidewalk', district: 'OLD LANTERN', neighbors: ['sw.ol.0', 'sw.ol.3', 'sw.gl.0'] },
  { id: 'sw.ol.3', x: 24, z: -18, kind: 'crosswalk', district: 'OLD LANTERN', neighbors: ['sw.ol.1', 'sw.ol.2', 'sw.ph.1', 'sw.gl.1'] },
  { id: 'sw.ol.alley0', x: -64, z: -15, kind: 'sidewalk', district: 'OLD LANTERN', neighbors: ['sw.mc.5', 'sw.ol.0'] },
  // Glassline corporate plazas
  { id: 'sw.gl.0', x: 66, z: -42, kind: 'sidewalk', district: 'GLASSLINE', neighbors: ['sw.ol.2', 'sw.gl.1', 'sw.gl.2'] },
  { id: 'sw.gl.1', x: 66, z: -12, kind: 'idle_plaza', district: 'GLASSLINE', neighbors: ['sw.ol.3', 'sw.gl.0', 'sw.gl.3'] },
  { id: 'sw.gl.2', x: 108, z: -42, kind: 'sidewalk', district: 'GLASSLINE', neighbors: ['sw.gl.0', 'sw.gl.3'] },
  { id: 'sw.gl.3', x: 108, z: -12, kind: 'crosswalk', district: 'GLASSLINE', neighbors: ['sw.gl.1', 'sw.gl.2', 'sw.sf.0', 'sw.bayou.0'] },
  // Palmetto Heights residential sidewalks
  { id: 'sw.ph.0', x: -24, z: 54, kind: 'idle_bench', district: 'PALMETTO HEIGHTS', neighbors: ['sw.mc.7', 'sw.ph.1', 'sw.ph.2'] },
  { id: 'sw.ph.1', x: 24, z: 24, kind: 'sidewalk', district: 'PALMETTO HEIGHTS', neighbors: ['sw.ol.3', 'sw.ph.0', 'sw.ph.3'] },
  { id: 'sw.ph.2', x: -24, z: 96, kind: 'sidewalk', district: 'PALMETTO HEIGHTS', neighbors: ['sw.ph.0', 'sw.ph.3'] },
  { id: 'sw.ph.3', x: 24, z: 96, kind: 'crosswalk', district: 'PALMETTO HEIGHTS', neighbors: ['sw.ph.1', 'sw.ph.2', 'sw.sf.0', 'sw.bayou.2'] },
  // Breakwater Works docks & Sunfield / Gator Mist Bayou boardwalks
  { id: 'sw.bw.0', x: -84, z: -96, kind: 'sidewalk', district: 'BREAKWATER WORKS', neighbors: ['sw.mc.0', 'sw.bw.1'] },
  { id: 'sw.bw.1', x: -42, z: -96, kind: 'idle_bench', district: 'BREAKWATER WORKS', neighbors: ['sw.bw.0', 'sw.ol.0'] },
  { id: 'sw.sf.0', x: 66, z: 66, kind: 'sidewalk', district: 'SUNFIELD', neighbors: ['sw.gl.3', 'sw.ph.3', 'sw.bayou.0', 'sw.bayou.2'] },
  { id: 'sw.bayou.0', x: 86, z: 32, kind: 'sidewalk', district: 'SUNFIELD', neighbors: ['sw.gl.3', 'sw.sf.0', 'sw.bayou.1'] },
  { id: 'sw.bayou.1', x: 102, z: 46, kind: 'idle_bench', district: 'SUNFIELD', neighbors: ['sw.bayou.0', 'sw.bayou.2'] },
  { id: 'sw.bayou.2', x: 112, z: 58, kind: 'idle_plaza', district: 'SUNFIELD', neighbors: ['sw.ph.3', 'sw.sf.0', 'sw.bayou.1'] },
];

const GRAPH_MAP = new Map(SIDEWALK_GRAPH.map((n) => [n.id, n]));

const CROSSWALKS = [
  { a: { x: -90, z: 112 }, b: { x: -90, z: 90 } },
  { a: { x: 30, z: 112 }, b: { x: 30, z: 90 } },
  { a: { x: 112, z: 60 }, b: { x: 90, z: 60 } },
  { a: { x: 112, z: 0 }, b: { x: 90, z: 0 } },
  { a: { x: 30, z: -112 }, b: { x: 30, z: -90 } },
  { a: { x: -84, z: -12 }, b: { x: -66, z: -12 } },
];

export const SKIN_TONES = Object.freeze([0xf1c7a5, 0xe0ac82, 0xc68b60, 0x9f6b47, 0x73492e, 0xd8a37c]);

export const PEDESTRIAN_ARCHETYPES = Object.freeze({
  swimmer: { id: 'swimmer', shirts: [0xff5fd2, 0x00f0ff, 0xfde047, 0xff8a7a], hats: ['visor', 'none'], hair: ['ponytail', 'short', 'curls'], accessory: 'shades' },
  guayabera: { id: 'guayabera', shirts: [0xfef3c7, 0xf8fafc, 0xbae6fd, 0xfecdd3], hats: ['fedora', 'none'], hair: ['slick', 'short'], accessory: 'cigar' },
  executive: { id: 'executive', shirts: [0x1e293b, 0x334155, 0x0f766e, 0x4c1d95], hats: ['none'], hair: ['slick', 'part'], accessory: 'briefcase' },
  dockworker: { id: 'dockworker', shirts: [0xf97316, 0xeab308, 0x475569, 0x1d4ed8], hats: ['hardhat', 'cap'], hair: ['short'], accessory: 'clipboard' },
  bayou_local: { id: 'bayou_local', shirts: [0x4d7c0f, 0x3f6212, 0x334155, 0x92400e], hats: ['cap', 'none'], hair: ['long', 'short'], accessory: 'none' },
  security: { id: 'security', shirts: [0x0f172a, 0x1e293b], hats: ['none'], hair: ['buzz', 'slick'], accessory: 'shades' },
  musician: { id: 'musician', shirts: [0xec4899, 0xa855f7, 0xf59e0b], hats: ['fedora', 'none'], hair: ['curls', 'long'], accessory: 'guitar' },
  vendor: { id: 'vendor', shirts: [0x16a34a, 0xea580c, 0xdc2626], hats: ['visor', 'cap'], hair: ['short', 'curls'], accessory: 'apron' },
  diner: { id: 'diner', shirts: [0x38bdf8, 0xf472b6, 0xfcd34d], hats: ['none'], hair: ['bob', 'short'], accessory: 'drink' },
  cop_patrol: { id: 'cop_patrol', shirts: [0x1e3a8a, 0x172554], hats: ['badge_cap'], hair: ['buzz'], accessory: 'badge' },
  jogger: { id: 'jogger', shirts: [0x34d399, 0xff5fd2, 0x38bdf8, 0xfde047], hats: ['headband', 'visor'], hair: ['ponytail', 'short'], accessory: 'none' },
  mechanic: { id: 'mechanic', shirts: [0x2563eb, 0x374151], hats: ['cap'], hair: ['short'], accessory: 'wrench' },
  club_patron: { id: 'club_patron', shirts: [0xf43f5e, 0x8b5cf6, 0x06b6d4, 0xfbbf24], hats: ['none'], hair: ['feathered', 'slick'], accessory: 'shades' },
});

export const DISTRICT_CLUSTER_ANCHORS = Object.freeze([
  { id: 'cluster.beach', district: 'MARINA CRESCENT', archetype: 'swimmer', pose: 'lounge', x: -120.5, z: -41, radius: 3.5 },
  { id: 'cluster.musician-strip', district: 'MARINA CRESCENT', archetype: 'musician', pose: 'busk', x: -108, z: -20, radius: 1.5 },
  { id: 'cluster.musician-havana', district: 'OLD LANTERN', archetype: 'musician', pose: 'busk', x: -14, z: -48, radius: 1.5 },
  { id: 'cluster.vendor-havana', district: 'OLD LANTERN', archetype: 'vendor', pose: 'vendor', x: -16, z: -64, radius: 1.2 },
  { id: 'cluster.vendor-boardwalk', district: 'MARINA CRESCENT', archetype: 'vendor', pose: 'vendor', x: -106.5, z: -10, radius: 1.2 },
  { id: 'cluster.cafe-strip', district: 'MARINA CRESCENT', archetype: 'diner', pose: 'talk', x: -105, z: 16, radius: 2.2 },
  { id: 'cluster.docks-inspect', district: 'BREAKWATER WORKS', archetype: 'dockworker', pose: 'inspect', x: -82, z: -100, radius: 2.4 },
  { id: 'cluster.cop-downtown', district: 'GLASSLINE', archetype: 'cop_patrol', pose: 'patrol', x: 66, z: -18, radius: 2.0 },
  { id: 'cluster.cop-marina', district: 'MARINA CRESCENT', archetype: 'cop_patrol', pose: 'patrol', x: -96, z: 24, radius: 2.0 },
  { id: 'cluster.jogger-seawall', district: 'MARINA CRESCENT', archetype: 'jogger', pose: 'jog', x: -112, z: 12, radius: 3.0 },
  { id: 'cluster.mechanic-sals', district: 'MARINA CRESCENT', archetype: 'mechanic', pose: 'inspect', x: -42, z: 6.5, radius: 1.8 },
  { id: 'cluster.club-queue', district: 'MARINA CRESCENT', archetype: 'club_patron', pose: 'queue', x: -91.5, z: 42, radius: 2.4 },
  { id: 'cluster.coral-beach', district: 'CORAL KEYS', archetype: 'swimmer', pose: 'lounge', x: -194, z: 38, radius: 3.5 },
  { id: 'cluster.mansion-sec', district: 'PALMETTO HEIGHTS', archetype: 'security', pose: 'patrol', x: 18, z: 83, radius: 2.2 },
  { id: 'cluster.bayou-shack', district: 'SUNFIELD', archetype: 'bayou_local', pose: 'idle', x: 89, z: 41, radius: 2.2 },
]);

function pickArchetypeForDistrict(districtName, rngVal = 0.5) {
  switch (districtName) {
    case 'MARINA CRESCENT':
      if (rngVal < 0.35) return 'swimmer';
      if (rngVal < 0.58) return 'jogger';
      if (rngVal < 0.80) return 'club_patron';
      return 'diner';
    case 'CORAL KEYS':
      return rngVal < 0.78 ? 'swimmer' : 'vendor';
    case 'OLD LANTERN':
      return rngVal < 0.68 ? 'guayabera' : (rngVal < 0.86 ? 'vendor' : 'musician');
    case 'GLASSLINE':
      return rngVal < 0.74 ? 'executive' : 'cop_patrol';
    case 'BREAKWATER WORKS':
      return 'dockworker';
    case 'SUNFIELD':
      return 'bayou_local';
    case 'PALMETTO HEIGHTS':
      return rngVal < 0.38 ? 'security' : 'guayabera';
    default:
      return 'diner';
  }
}

/**
 * District + time-of-day + weather activity schedule profile (backward-compatible 2-arg call).
 */
export function getDistrictPedestrianSchedule(districtName, hour, weather = 'clear') {
  const h = ((hour % 24) + 24) % 24;
  const isNoon = h >= 10 && h <= 16;
  const isDay = h >= 7 && h <= 18;
  const isEvening = h > 18 && h <= 23;
  const isClubNight = h >= 21 || h <= 3;
  const w = String(weather || 'clear').toLowerCase();
  const isStorm = w.includes('storm') || w.includes('thunder');
  const isRain = isStorm || w.includes('rain') || w.includes('drizzle') || w.includes('shower');
  const weatherCrowd = isStorm ? 0.42 : (isRain ? 0.65 : 1.0);
  const umbrellaChance = isStorm ? 0.85 : (isRain ? 0.72 : 0.0);

  let base;
  switch (districtName) {
    case 'GLASSLINE':
      base = isDay
        ? { walkBias: 0.72, idleBias: 0.28, paceMultiplier: 1.15, crowdScale: 1.15 }
        : { walkBias: 0.25, idleBias: 0.75, paceMultiplier: 0.85, crowdScale: 0.48 };
      break;
    case 'MARINA CRESCENT':
      base = isEvening || isClubNight
        ? { walkBias: 0.72, idleBias: 0.28, paceMultiplier: 0.98, crowdScale: isClubNight ? 1.05 : 1.15 }
        : (isDay
          ? { walkBias: 0.64, idleBias: 0.36, paceMultiplier: 1.0, crowdScale: isNoon ? 1.25 : 1.0 }
          : { walkBias: 0.32, idleBias: 0.68, paceMultiplier: 0.85, crowdScale: 0.5 });
      break;
    case 'CORAL KEYS':
      base = isDay || isEvening
        ? { walkBias: 0.42, idleBias: 0.58, paceMultiplier: 0.88, crowdScale: isNoon ? 1.3 : 0.85 }
        : { walkBias: 0.18, idleBias: 0.82, paceMultiplier: 0.78, crowdScale: 0.3 };
      break;
    case 'OLD LANTERN':
      base = isEvening
        ? { walkBias: 0.7, idleBias: 0.3, paceMultiplier: 1.02, crowdScale: 1.15 }
        : { walkBias: 0.55, idleBias: 0.45, paceMultiplier: 0.95, crowdScale: 0.95 };
      break;
    case 'BREAKWATER WORKS':
      base = h >= 6 && h <= 17
        ? { walkBias: 0.64, idleBias: 0.36, paceMultiplier: 1.05, crowdScale: 1.05 }
        : { walkBias: 0.22, idleBias: 0.78, paceMultiplier: 0.8, crowdScale: 0.4 };
      break;
    default:
      base = isDay || isEvening
        ? { walkBias: 0.6, idleBias: 0.4, paceMultiplier: 0.98, crowdScale: 0.95 }
        : { walkBias: 0.3, idleBias: 0.7, paceMultiplier: 0.85, crowdScale: 0.5 };
      break;
  }

  return {
    walkBias: isRain ? Math.min(0.88, base.walkBias + 0.12) : base.walkBias,
    idleBias: isRain ? Math.max(0.12, base.idleBias - 0.12) : base.idleBias,
    paceMultiplier: isRain ? base.paceMultiplier * 1.18 : base.paceMultiplier,
    crowdScale: base.crowdScale * weatherCrowd,
    umbrellaChance,
    clubQueueActive: isClubNight && !isStorm,
  };
}

export class PedestrianAI {
  constructor(worldBuilder, junctions = [], seed = SIM_SEEDS.pedestrians) {
    this.worldBuilder = worldBuilder;
    this.junctions = junctions;
    this.npcs = [];
    this.tempVec = new THREE.Vector3();
    this.groupPairs = new Map();
    this.rng = new SeededRandom(seed);
    this.spatialGrid = new SpatialGrid2D(18);
    this._tickCount = 0;
    this._queryScratch = [];
    this._nextScratch = new THREE.Vector3();
    this._sideScratch = new THREE.Vector3();
    this._awayScratch = new THREE.Vector3();
    this._neighborsScratch = [];
    this._candidatesScratch = [];
    this.lodMetrics = { near: 0, mid: 0, far: 0, skippedUpdates: 0 };
    this.protectedEntities = new Map();
    this.lastPanicEvent = null;
    this.currentWeather = 'clear';
  }

  _rand(min = 0, max = 1) {
    return this.rng.range(min, max);
  }

  setWeather(weather = 'clear') {
    this.currentWeather = String(weather || 'clear').toLowerCase();
  }

  spawn(count) {
    this.npcs = [];
    this.groupPairs.clear();
    const clusterCount = Math.min(count, DISTRICT_CLUSTER_ANCHORS.length);
    for (let i = 0; i < count; i++) {
      const cluster = i < clusterCount ? DISTRICT_CLUSTER_ANCHORS[i] : null;
      this.npcs.push(this.createNPC(i, cluster));
    }
    for (let i = clusterCount; i < this.npcs.length - 1; i += 2) {
      if (this.rng.next() < 0.45) {
        this.groupPairs.set(i, i + 1);
        this.groupPairs.set(i + 1, i);
        this.npcs[i].groupPartner = i + 1;
        this.npcs[i + 1].groupPartner = i;
      }
    }
    this.rebuildGrid();
    return this.npcs;
  }

  createNPC(index, clusterAnchor = null) {
    let x = 0;
    let z = 0;
    let startNode = null;
    if (clusterAnchor) {
      x = clusterAnchor.x + this._rand(-clusterAnchor.radius * 0.45, clusterAnchor.radius * 0.45);
      z = clusterAnchor.z + this._rand(-clusterAnchor.radius * 0.45, clusterAnchor.radius * 0.45);
    } else if (SIDEWALK_GRAPH.length > 0 && this.rng.next() < 0.82) {
      startNode = SIDEWALK_GRAPH[Math.floor(this.rng.next() * SIDEWALK_GRAPH.length)];
      x = startNode.x + this._rand(-1.8, 1.8);
      z = startNode.z + this._rand(-1.8, 1.8);
    } else {
      let attempts = 0;
      do {
        x = this._rand(-72, 85);
        z = this._rand(-100, 100);
        attempts++;
      } while (this.worldBuilder && this.worldBuilder.collidesWithBuildings(v3v(x, 0, z), 0.8) && attempts < 60);
    }
    const district = clusterAnchor
      ? clusterAnchor.district
      : (startNode ? startNode.district : getDistrictDefinition(x, z).name);
    const archetypeId = clusterAnchor
      ? clusterAnchor.archetype
      : pickArchetypeForDistrict(district, this.rng.next());
    const arch = PEDESTRIAN_ARCHETYPES[archetypeId] || PEDESTRIAN_ARCHETYPES.diner;
    const shirtColor = arch.shirts[index % arch.shirts.length];
    const skinTone = SKIN_TONES[index % SKIN_TONES.length];
    const hatType = arch.hats[index % arch.hats.length];
    const hairStyle = arch.hair[index % arch.hair.length];

    const propRoll = this.rng.next();
    const propType = propRoll < 0.24 ? 'bag' : (propRoll < 0.44 ? 'phone' : 'none');
    const cadence = archetypeId === 'jogger' ? this._rand(1.22, 1.42) : this._rand(0.82, 1.24);
    const baseSpeed = archetypeId === 'jogger' ? this._rand(2.2, 2.8) : this._rand(0.75, 1.25);
    return {
      index,
      id: `ped.${index}`,
      position: v3v(x, 0, z),
      direction: this._rand(0, Math.PI * 2),
      speed: baseSpeed * cadence,
      baseSpeed,
      cadence,
      archetype: archetypeId,
      skinTone,
      shirtColor,
      hatType,
      hairStyle,
      accessory: arch.accessory,
      activityCluster: clusterAnchor ? clusterAnchor.id : null,
      holdingUmbrella: false,
      propType,
      pose: clusterAnchor ? clusterAnchor.pose : (propType === 'phone' ? 'phone' : (propType === 'bag' ? 'bag' : 'idle')),
      glanceOffset: 0,
      knockdownTimer: 0,
      getupTimer: 0,
      change: this._rand(2.5, 6),
      phase: this._rand(0, 6),
      state: clusterAnchor && (clusterAnchor.pose === 'patrol' || clusterAnchor.pose === 'jog') ? STATE_PATROL : STATE_IDLE,
      aiState: clusterAnchor && (clusterAnchor.pose === 'patrol' || clusterAnchor.pose === 'jog') ? STATE_PATROL : STATE_IDLE,
      stateTimer: this._rand(1.5, 5),
      fleeFrom: null,
      _fleeFromVec: new THREE.Vector3(),
      investigatePos: null,
      _investigatePosVec: new THREE.Vector3(),
      lastKnownPos: null,
      _lastKnownPosVec: new THREE.Vector3(),
      targetPos: null,
      _targetPosVec: new THREE.Vector3(),
      navNodeId: startNode ? startNode.id : null,
      targetNodeId: null,
      targetSidewalk: null,
      _targetSidewalkObj: { x: 0, z: 0 },
      crosswalkEnd: null,
      _crosswalkEndObj: { x: 0, z: 0 },
      isCrossing: false,
      district,
      viewRange: 24,
      fovDeg: 110,
      missionCritical: false,
      dead: false,
      lodTier: 'near',
      accumulatedDt: 0,
      dodgeCooldown: 0,
      groupPartner: this.groupPairs.has(index) ? this.groupPairs.get(index) : -1,
    };
  }

  /**
   * Triggers a non-lethal knockdown followed by a smooth getup transition.
   */
  triggerKnockdown(npc, duration = 1.6) {
    if (!npc || npc.dead || npc.missionCritical) return false;
    npc.knockdownTimer = Math.max(0.6, duration);
    npc.getupTimer = 0.85;
    npc.pose = 'knockdown';
    npc.speed = 0;
    npc.isCrossing = false;
    return true;
  }

  /**
   * Registers or marks a mission-critical NPC / VIP so ambient panic & culling never break it.
   */
  markMissionCritical(npcOrEntity, critical = true) {
    if (!npcOrEntity) return;
    npcOrEntity.missionCritical = Boolean(critical);
    if (critical) {
      if (npcOrEntity.state === STATE_FLEE) {
        npcOrEntity.state = STATE_IDLE;
        npcOrEntity.aiState = STATE_IDLE;
        npcOrEntity.fleeFrom = null;
      }
      const id = npcOrEntity.id || `mission.npc.${this.protectedEntities.size}`;
      npcOrEntity.id = id;
      this.protectedEntities.set(id, npcOrEntity);
    }
  }

  /**
   * Synchronizes mission-critical NPCs with WorldStreamer.offChunkStore
   * so they survive ambient culling and restore deterministically when returning.
   */
  syncProtectedEntitiesToStore(offChunkStore, isAiActiveFn = null) {
    if (!offChunkStore) return;
    for (const [id, ent] of this.protectedEntities.entries()) {
      if (!ent || !ent.position) continue;
      const active = typeof isAiActiveFn === 'function' ? isAiActiveFn(ent.position.x, ent.position.z) : true;
      if (!active) {
        offChunkStore.setRecord(id, {
          type: 'mission_npc',
          x: ent.position.x,
          y: ent.position.y || 0,
          z: ent.position.z,
          direction: ent.direction || 0,
          state: ent.state || STATE_IDLE,
          health: ent.health ?? 100,
          missionCritical: true,
        });
      } else if (offChunkStore.hasRecord(id)) {
        const rec = offChunkStore.getRecord(id);
        if (rec) {
          ent.position.set(rec.x, rec.y || 0, rec.z);
          ent.direction = rec.direction ?? ent.direction;
          ent.health = rec.health ?? ent.health;
        }
        offChunkStore.removeRecord(id);
      }
    }
  }

  /**
   * Bounded crowd panic or ambient reaction (gunfire, crash, loud horn).
   * Mission-critical NPCs are never forced into panic; radius & duration are strictly capped.
   */
  triggerPanic(origin, { radius = 26, duration = 6.0, cause = 'threat', maxDuration = 8.0 } = {}) {
    if (!origin) return 0;
    const boundedRadius = Math.min(32, Math.max(4, radius));
    const boundedDuration = Math.min(maxDuration, Math.max(1.5, duration));
    const near = this.spatialGrid.queryRadius(origin.x, origin.z, boundedRadius + 10, this._queryScratch);
    let affected = 0;

    for (let i = 0; i < near.length; i++) {
      const npc = near[i];
      if (!npc || npc.dead || npc.missionCritical) continue;
      const dx = npc.position.x - origin.x;
      const dz = npc.position.z - origin.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= boundedRadius) {
        // Very close pedestrians briefly freeze with hands-up surrender before fleeing
        const closeSurrender = (cause === 'gunfire' || cause === 'threat') && dist < 8.5 && (npc.index % 3) === 0;
        npc.state = STATE_FLEE;
        npc.aiState = STATE_FLEE;
        npc.pose = closeSurrender ? 'surrender' : 'flee';
        npc.stateTimer = Math.min(boundedDuration, 3.5 + this._rand(0, boundedDuration - 3.5));
        npc._fleeFromVec.set(origin.x, origin.y || 0, origin.z);
        npc.fleeFrom = npc._fleeFromVec;
        npc._lastKnownPosVec.copy(npc._fleeFromVec);
        npc.lastKnownPos = npc._lastKnownPosVec;
        npc.targetPos = null;
        npc.targetSidewalk = null;
        npc.isCrossing = false;
        affected++;
      } else if (cause !== 'horn' && dist <= boundedRadius + 9 && npc.state === STATE_IDLE) {
        // Outer fringe onlookers briefly investigate/gawk without panicking
        npc.state = STATE_INVESTIGATE;
        npc.aiState = STATE_INVESTIGATE;
        npc.stateTimer = this._rand(2.0, 3.8);
        npc._investigatePosVec.set(origin.x, origin.y || 0, origin.z);
        npc.investigatePos = npc._investigatePosVec;
        npc.targetPos = npc._investigatePosVec;
        npc.direction = Math.atan2(origin.x - npc.position.x, origin.z - npc.position.z);
      }
    }

    this.lastPanicEvent = { x: origin.x, z: origin.z, radius: boundedRadius, cause, affected };
    return affected;
  }

  /**
   * Mild ambient curiosity/gathering around parked wrecks or events without breaking missions.
   */
  triggerAmbientGather(origin, radius = 16, duration = 4.0) {
    if (!origin) return 0;
    const near = this.spatialGrid.queryRadius(origin.x, origin.z, radius, this._queryScratch);
    let count = 0;
    for (let i = 0; i < near.length && count < 4; i++) {
      const npc = near[i];
      if (!npc || npc.dead || npc.missionCritical || npc.state === STATE_FLEE) continue;
      npc.state = STATE_INVESTIGATE;
      npc.aiState = STATE_INVESTIGATE;
      npc.stateTimer = Math.min(6, duration);
      npc._investigatePosVec.set(origin.x, 0, origin.z);
      npc.investigatePos = npc._investigatePosVec;
      npc.targetPos = npc._investigatePosVec;
      npc.direction = Math.atan2(origin.x - npc.position.x, origin.z - npc.position.z);
      count++;
    }
    return count;
  }

  rebuildGrid() {
    this.spatialGrid.clear();
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.dead) {
        this.spatialGrid.insert(npc, npc.position.x, npc.position.z, 0.5);
      }
    }
  }

  queryNearby(x, z, radius, out = []) {
    return this.spatialGrid.queryRadius(x, z, radius, out);
  }

  update(dt, gameSeconds, focusPos, playerSpeed = 0, focusVel = null) {
    const safeDt = Math.min(0.05, Math.max(0.0005, dt || 1 / 60));
    this._tickCount++;
    this.rebuildGrid();

    const hour = ((gameSeconds || 0) / 3600) % 24;
    this.lodMetrics.near = 0;
    this.lodMetrics.mid = 0;
    this.lodMetrics.far = 0;

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (npc.dead) continue;

      if (npc.dodgeCooldown > 0) npc.dodgeCooldown = Math.max(0, npc.dodgeCooldown - safeDt);

      const distSq = focusPos
        ? (npc.position.x - focusPos.x) ** 2 + (npc.position.z - focusPos.z) ** 2
        : 0;

      // Distance-based simulation LOD (mission-critical NPCs always stay near-precision)
      let lodTier = 'near';
      let stride = 1;
      if (!npc.missionCritical && distSq >= 95 * 95) {
        lodTier = 'far';
        stride = 8;
        this.lodMetrics.far++;
      } else if (!npc.missionCritical && distSq >= 45 * 45) {
        lodTier = 'mid';
        stride = 3;
        this.lodMetrics.mid++;
      } else {
        this.lodMetrics.near++;
      }
      npc.lodTier = lodTier;
      npc.accumulatedDt += safeDt;

      if (stride > 1 && (this._tickCount % stride) !== (i % stride)) {
        this.lodMetrics.skippedUpdates++;
        continue;
      }

      const stepDt = Math.min(0.2, npc.accumulatedDt);
      npc.accumulatedDt = 0;

      // Knockdown -> Getup animation lifecycle runs across all LOD tiers so distant NPCs never stay stuck
      if (npc.knockdownTimer > 0) {
        npc.knockdownTimer = Math.max(0, npc.knockdownTimer - stepDt);
        npc.pose = 'knockdown';
        npc.speed = 0;
        continue;
      }
      if (npc.getupTimer > 0) {
        npc.getupTimer = Math.max(0, npc.getupTimer - stepDt);
        npc.pose = 'getup';
        npc.speed = 0;
        if (npc.getupTimer === 0) {
          npc.state = STATE_FLEE;
          npc.aiState = STATE_FLEE;
          npc.stateTimer = 3.5;
          npc.pose = 'flee';
        }
        continue;
      }

      if (lodTier === 'far') {
        npc.stateTimer -= stepDt;
        if (npc.stateTimer <= 0) {
          const sched = getDistrictPedestrianSchedule(npc.district || 'MARINA CRESCENT', hour);
          npc.state = this.rng.next() < sched.walkBias ? STATE_PATROL : STATE_IDLE;
          npc.aiState = npc.state;
          npc.stateTimer = this._rand(4, 10);
          if (npc.state === STATE_PATROL) npc.direction = this._rand(0, Math.PI * 2);
        }
        if (npc.state === STATE_PATROL) {
          const sp = Math.max(0.6, npc.baseSpeed || 0.85);
          const nx = npc.position.x + Math.sin(npc.direction) * sp * stepDt;
          const nz = npc.position.z + Math.cos(npc.direction) * sp * stepDt;
          if (Math.abs(nx) < 114 && Math.abs(nz) < 114) {
            npc.position.x = nx;
            npc.position.z = nz;
          } else {
            npc.direction += Math.PI;
          }
        }
        npc.phase += stepDt * 4;
        continue;
      }

      // Near-range local separation + dodge steering
      if (lodTier === 'near') {
        const neighbors = this.spatialGrid.queryRadius(npc.position.x, npc.position.z, 1.5, this._queryScratch);
        for (let k = 0; k < neighbors.length; k++) {
          const other = neighbors[k];
          if (other === npc) continue;
          const dx = npc.position.x - other.position.x;
          const dz = npc.position.z - other.position.z;
          const d2 = dx * dx + dz * dz;
          if (d2 > 0.0001 && d2 < 0.9 * 0.9) {
            const d = Math.sqrt(d2);
            npc.position.x += (dx / d) * 0.7 * stepDt;
            npc.position.z += (dz / d) * 0.7 * stepDt;
          }
        }
      }

      // Group walking partner cohesion
      if (!npc.missionCritical && npc.groupPartner >= 0 && npc.groupPartner < this.npcs.length) {
        const partner = this.npcs[npc.groupPartner];
        if (partner && !partner.dead) {
          const pd = npc.position.distanceTo(partner.position);
          if (pd < 16 && npc.state !== STATE_FLEE && partner.state !== STATE_FLEE && pd > 4.2) {
            this.tempVec.subVectors(partner.position, npc.position).normalize();
            npc.direction = Math.atan2(this.tempVec.x, this.tempVec.z);
            npc.state = STATE_PATROL;
            npc.aiState = STATE_PATROL;
            npc.speed = Math.max(0.95, npc.baseSpeed || 1.0);
            npc._targetPosVec.copy(partner.position);
            npc.targetPos = npc._targetPosVec;
            this.updateMovement(npc, stepDt, lodTier === 'near');
            npc.phase += stepDt * 5;
            continue;
          }
        }
      }

      // Ambient vehicle dodge / panic perception (perception-gated & mission-safe)
      if (!npc.missionCritical && focusPos && npc.state !== STATE_FLEE && distSq < 14 * 14 && playerSpeed > 6.5) {
        const perceived = canPerceiveTarget({
          observerPos: npc.position,
          observerYaw: npc.direction,
          targetPos: focusPos,
          viewRange: 14,
          fovDeg: 180,
          proximityRadius: 6,
          worldBuilder: this.worldBuilder,
        });
        if (perceived.visible) {
          if (playerSpeed > 13) {
            npc.state = STATE_FLEE;
            npc.aiState = STATE_FLEE;
            npc.stateTimer = this._rand(3.2, 6.0);
            npc._fleeFromVec.copy(focusPos);
            npc.fleeFrom = npc._fleeFromVec;
            npc._lastKnownPosVec.copy(focusPos);
            npc.lastKnownPos = npc._lastKnownPosVec;
          } else if (npc.dodgeCooldown <= 0) {
            // Side-step dodge perpendicular to vehicle heading
            const sideSign = ((npc.index % 2) === 0 ? 1 : -1);
            const vx = focusVel ? focusVel.x : Math.sin(npc.direction);
            const vz = focusVel ? focusVel.z : Math.cos(npc.direction);
            const len = Math.max(0.001, Math.hypot(vx, vz));
            const perpX = (-vz / len) * sideSign;
            const perpZ = (vx / len) * sideSign;
            npc.direction = Math.atan2(perpX, perpZ);
            npc.state = STATE_PATROL;
            npc.aiState = STATE_PATROL;
            npc.speed = 1.65;
            npc.stateTimer = 1.1;
            npc.dodgeCooldown = 2.0;
          }
        }
      }

      npc.stateTimer -= stepDt;

      if (npc.state === STATE_FLEE) {
        if (npc.pose === 'surrender' && npc.stateTimer > 2.2) {
          npc.speed = 0;
          if (npc.fleeFrom) {
            npc.direction = Math.atan2(npc.fleeFrom.x - npc.position.x, npc.fleeFrom.z - npc.position.z);
          }
        } else {
          npc.pose = 'flee';
          this.updateFlee(npc, stepDt);
        }
        if (npc.stateTimer <= 0 || npc.missionCritical) {
          npc.state = STATE_IDLE;
          npc.aiState = STATE_IDLE;
          npc.pose = 'idle';
          npc.stateTimer = this._rand(2, 4.5);
          npc.fleeFrom = null;
        }
        npc.phase += stepDt * (npc.pose === 'surrender' ? 1.5 : 6.4 * (npc.cadence || 1));
        continue;
      }

      if (npc.state === STATE_INVESTIGATE) {
        npc.pose = 'idle';
        this.updateInvestigate(npc, stepDt);
        if (npc.stateTimer <= 0) {
          npc.state = STATE_IDLE;
          npc.aiState = STATE_IDLE;
          npc.investigatePos = null;
          npc.targetPos = null;
          npc.stateTimer = this._rand(2, 5);
        }
        npc.phase += stepDt * 4.2;
        continue;
      }

      const schedNow = getDistrictPedestrianSchedule(npc.district, hour, this.currentWeather);
      npc.holdingUmbrella = schedNow.umbrellaChance > 0 && ((npc.index * 37) % 100) / 100 < schedNow.umbrellaChance;

      if (npc.stateTimer <= 0 && !npc.missionCritical) {
        const curDistrict = getDistrictDefinition(npc.position.x, npc.position.z).name;
        npc.district = curDistrict;
        const sched = getDistrictPedestrianSchedule(curDistrict, hour, this.currentWeather);
        const keepStationaryCluster = (npc.archetype === 'vendor' || npc.archetype === 'musician' || (npc.activityCluster === 'cluster.club-queue' && sched.clubQueueActive));
        const roll = this.rng.next();
        const nextState = keepStationaryCluster
          ? STATE_IDLE
          : resolveAgentTransition({
            currentState: npc.state,
            role: 'civilian',
            stateTimer: npc.stateTimer,
            patrolBias: sched.walkBias,
            randVal: roll,
            missionCritical: npc.missionCritical,
          });
        if (nextState === STATE_PATROL) {
          npc.state = STATE_PATROL;
          npc.aiState = STATE_PATROL;
          npc.speed = (npc.baseSpeed || 0.9) * sched.paceMultiplier * (npc.cadence || 1);
          if (roll < sched.walkBias * 0.72) {
            npc.isCrossing = false;
            npc.stateTimer = this._rand(5, 11);
            this.pickSidewalkTarget(npc);
          } else {
            npc.stateTimer = this._rand(5, 9);
            this.pickCrosswalkTarget(npc);
          }
        } else {
          npc.state = STATE_IDLE;
          npc.aiState = STATE_IDLE;
          npc.isCrossing = false;
          npc.stateTimer = this._rand(2.5, 6.5);
          npc.targetSidewalk = null;
          npc.targetPos = null;
        }
      }

      if (npc.state === STATE_IDLE) {
        npc.speed = 0;
        const node = npc.navNodeId ? GRAPH_MAP.get(npc.navNodeId) : null;
        const partner = npc.groupPartner >= 0 ? this.npcs[npc.groupPartner] : null;
        if (npc.archetype === 'musician') {
          npc.pose = 'busk';
          npc.glanceOffset = Math.sin(npc.phase * 1.4) * 0.16;
        } else if (npc.archetype === 'vendor') {
          npc.pose = 'vendor';
          npc.glanceOffset = Math.sin(npc.phase * 0.9) * 0.12;
        } else if (npc.archetype === 'dockworker' || npc.archetype === 'mechanic') {
          npc.pose = 'inspect';
          npc.glanceOffset = Math.sin(npc.phase * 1.1) * 0.1;
        } else if (npc.activityCluster === 'cluster.club-queue' && schedNow.clubQueueActive) {
          npc.pose = 'queue';
          npc.glanceOffset = Math.sin(npc.phase * 0.8) * 0.14;
        } else if (npc.archetype === 'swimmer' && (npc.district === 'MARINA CRESCENT' || npc.district === 'CORAL KEYS')) {
          npc.pose = 'lounge';
          npc.glanceOffset = 0;
        } else if (node && node.kind === 'idle_bench') {
          npc.pose = 'sit';
          npc.glanceOffset = 0;
        } else if (partner && !partner.dead && npc.position.distanceToSquared(partner.position) < 16) {
          npc.pose = 'talk';
          npc.direction = Math.atan2(partner.position.x - npc.position.x, partner.position.z - npc.position.z);
          npc.glanceOffset = Math.sin(npc.phase * 1.6) * 0.14;
        } else {
          npc.pose = npc.propType === 'phone' ? 'phone' : (npc.propType === 'bag' ? 'bag' : 'idle');
          npc.glanceOffset = Math.sin(npc.phase * 0.7) * 0.08;
        }
        npc.direction += Math.sin(npc.phase) * 0.008;
      } else if (npc.isCrossing) {
        if (npc._crossStage === 'approach') {
          npc.pose = 'crosswalk_glance';
          npc.glanceOffset = Math.sin(npc.phase * 2.1) * 0.48;
        } else {
          npc.pose = npc.propType !== 'none' ? npc.propType : 'walk';
          npc.glanceOffset = 0;
        }
        this.updateCrossing(npc, stepDt);
      } else if (npc.state === STATE_PATROL) {
        npc.pose = npc.archetype === 'jogger' ? 'jog' : (npc.archetype === 'cop_patrol' ? 'patrol' : (npc.propType !== 'none' ? npc.propType : 'walk'));
        npc.glanceOffset = 0;
        this.updateMovement(npc, stepDt, lodTier === 'near');
      }

      npc.aiState = npc.state;
      npc.phase += stepDt * (npc.state === STATE_IDLE ? 2.0 : 5.0 * (npc.cadence || 1));
    }
  }

  pickSidewalkTarget(npc) {
    if (npc.navNodeId && GRAPH_MAP.has(npc.navNodeId)) {
      const node = GRAPH_MAP.get(npc.navNodeId);
      const neighborIds = node.neighbors || [];
      const neighbors = this._neighborsScratch;
      neighbors.length = 0;
      for (let i = 0; i < neighborIds.length; i++) {
        const cand = GRAPH_MAP.get(neighborIds[i]);
        if (cand) neighbors.push(cand);
      }
      if (neighbors.length > 0) {
        const chosen = neighbors[Math.floor(this.rng.next() * neighbors.length)];
        npc.targetNodeId = chosen.id;
        npc._targetSidewalkObj.x = chosen.x + this._rand(-1.2, 1.2);
        npc._targetSidewalkObj.z = chosen.z + this._rand(-1.2, 1.2);
        npc.targetSidewalk = npc._targetSidewalkObj;
        npc._targetPosVec.set(npc.targetSidewalk.x, 0, npc.targetSidewalk.z);
        npc.targetPos = npc._targetPosVec;
        npc.direction = Math.atan2(npc.targetSidewalk.x - npc.position.x, npc.targetSidewalk.z - npc.position.z);
        return;
      }
    }

    const candidates = this._candidatesScratch;
    candidates.length = 0;
    for (let i = 0; i < SIDEWALK_GRAPH.length; i++) {
      const sp = SIDEWALK_GRAPH[i];
      const d = Math.hypot(npc.position.x - sp.x, npc.position.z - sp.z);
      if (d > 8 && d < 65) candidates.push(sp);
    }
    if (candidates.length > 0) {
      const target = candidates[Math.floor(this.rng.next() * candidates.length)];
      npc.targetNodeId = target.id;
      npc._targetSidewalkObj.x = target.x;
      npc._targetSidewalkObj.z = target.z;
      npc.targetSidewalk = npc._targetSidewalkObj;
      npc._targetPosVec.set(target.x, 0, target.z);
      npc.targetPos = npc._targetPosVec;
      npc.direction = Math.atan2(target.x - npc.position.x, target.z - npc.position.z);
    } else {
      npc.direction = this._rand(0, Math.PI * 2);
    }
  }

  pickCrosswalkTarget(npc) {
    if (CROSSWALKS.length === 0) {
      npc.state = STATE_IDLE;
      npc.aiState = STATE_IDLE;
      npc.stateTimer = this._rand(2, 5);
      return;
    }
    const cw = CROSSWALKS[Math.floor(this.rng.next() * CROSSWALKS.length)];
    const da = Math.hypot(npc.position.x - cw.a.x, npc.position.z - cw.a.z);
    const db = Math.hypot(npc.position.x - cw.b.x, npc.position.z - cw.b.z);
    const start = da < db ? cw.a : cw.b;
    const end = da < db ? cw.b : cw.a;
    npc._targetSidewalkObj.x = start.x;
    npc._targetSidewalkObj.z = start.z;
    npc.targetSidewalk = npc._targetSidewalkObj;
    npc._crosswalkEndObj.x = end.x;
    npc._crosswalkEndObj.z = end.z;
    npc.crosswalkEnd = npc._crosswalkEndObj;
    npc._targetPosVec.set(start.x, 0, start.z);
    npc.targetPos = npc._targetPosVec;
    npc.direction = Math.atan2(start.x - npc.position.x, start.z - npc.position.z);
    npc.isCrossing = true;
    npc._crossStage = 'approach';
  }

  updateInvestigate(npc, dt) {
    if (!npc.investigatePos) return;
    const dx = npc.investigatePos.x - npc.position.x;
    const dz = npc.investigatePos.z - npc.position.z;
    const d = Math.hypot(dx, dz);
    npc.direction = Math.atan2(dx, dz);
    if (d > 6.5) {
      const step = 0.9 * dt;
      const next = this._nextScratch.set(npc.position.x + (dx / d) * step, 0, npc.position.z + (dz / d) * step);
      if (!this.worldBuilder || !this.worldBuilder.collidesWithBuildings(next, 0.45)) {
        npc.position.copy(next);
      }
    }
  }

  updateMovement(npc, dt, checkBuildings = true) {
    if (npc.state === STATE_IDLE) {
      npc.speed = 0;
      return;
    }
    const speed = Math.max(0.55, npc.speed || 0.9);
    const dx = Math.sin(npc.direction) * speed * dt;
    const dz = Math.cos(npc.direction) * speed * dt;
    const next = this._nextScratch.set(npc.position.x + dx, npc.position.y, npc.position.z + dz);

    if (npc.targetSidewalk) {
      const d = Math.hypot(next.x - npc.targetSidewalk.x, next.z - npc.targetSidewalk.z);
      if (d < 2.2) {
        if (npc.targetNodeId) {
          npc.navNodeId = npc.targetNodeId;
          npc.targetNodeId = null;
        }
        const arrivedNode = npc.navNodeId ? GRAPH_MAP.get(npc.navNodeId) : null;
        const pauseHere = arrivedNode && (arrivedNode.kind === 'idle_bench' || arrivedNode.kind === 'idle_plaza');
        npc.state = pauseHere || this.rng.next() < 0.4 ? STATE_IDLE : STATE_PATROL;
        npc.aiState = npc.state;
        npc.stateTimer = pauseHere ? this._rand(3, 6.5) : this._rand(2, 5);
        npc.targetSidewalk = null;
        npc.targetPos = null;
        if (npc.state === STATE_PATROL) this.pickSidewalkTarget(npc);
        return;
      }
    }

    const inDeepWater = this.worldBuilder && typeof this.worldBuilder.getWaterDepthAt === 'function'
      ? this.worldBuilder.getWaterDepthAt(next.x, next.z) > 0.45
      : false;
    const blocked = (checkBuildings && this.worldBuilder && this.worldBuilder.collidesWithBuildings(next, 0.45)) ||
      inDeepWater || next.x < -126 || next.x > 118 || Math.abs(next.z) > 118;
    if (blocked) {
      npc.direction += Math.PI * this._rand(0.55, 1.15);
    } else {
      npc.position.copy(next);
    }
  }

  updateCrossing(npc, dt) {
    const target = npc._crossStage === 'cross' ? npc.crosswalkEnd : npc.targetSidewalk;
    if (!target) {
      npc.state = STATE_IDLE;
      npc.aiState = STATE_IDLE;
      npc.isCrossing = false;
      npc.stateTimer = this._rand(2, 5);
      return;
    }

    const dx = Math.sin(npc.direction) * 1.05 * dt;
    const dz = Math.cos(npc.direction) * 1.05 * dt;
    const next = this._nextScratch.set(npc.position.x + dx, npc.position.y, npc.position.z + dz);
    const d = Math.hypot(next.x - target.x, next.z - target.z);

    if (d < 1.6) {
      if (npc._crossStage !== 'cross') {
        npc._crossStage = 'cross';
        npc._targetPosVec.set(npc.crosswalkEnd.x, 0, npc.crosswalkEnd.z);
        npc.targetPos = npc._targetPosVec;
        npc.direction = Math.atan2(npc.crosswalkEnd.x - npc.position.x, npc.crosswalkEnd.z - npc.position.z);
      } else {
        npc.state = STATE_IDLE;
        npc.aiState = STATE_IDLE;
        npc.targetSidewalk = null;
        npc.crosswalkEnd = null;
        npc.targetPos = null;
        npc.isCrossing = false;
        npc.stateTimer = this._rand(2.5, 6);
      }
      return;
    }

    if (this.worldBuilder && this.worldBuilder.collidesWithBuildings(next, 0.45)) {
      npc.state = STATE_IDLE;
      npc.aiState = STATE_IDLE;
      npc.isCrossing = false;
      npc.stateTimer = this._rand(2, 5);
      return;
    }

    npc.position.copy(next);
  }

  updateFlee(npc, dt) {
    if (!npc.fleeFrom) return;
    const away = this._awayScratch.set(npc.position.x - npc.fleeFrom.x, 0, npc.position.z - npc.fleeFrom.z);
    if (away.lengthSq() < 0.0001) away.set(Math.sin(npc.index), 0, Math.cos(npc.index));
    away.normalize();
    npc.speed = 2.6;
    const next = this._nextScratch.set(npc.position.x + away.x * npc.speed * dt, npc.position.y, npc.position.z + away.z * npc.speed * dt);
    if (!this.worldBuilder || !this.worldBuilder.collidesWithBuildings(next, 0.45)) {
      npc.position.copy(next);
    } else {
      // Sidestep along perpendicular when fleeing against wall
      const sidex = npc.position.x - away.z * npc.speed * dt;
      const sidez = npc.position.z + away.x * npc.speed * dt;
      const sideNext = this._sideScratch.set(sidex, npc.position.y, sidez);
      if (!this.worldBuilder || !this.worldBuilder.collidesWithBuildings(sideNext, 0.45)) {
        npc.position.copy(sideNext);
      }
    }
    npc.direction = Math.atan2(away.x, away.z);
  }

  getNPCs() { return this.npcs; }

  getDebugSummary() {
    const counts = { idle: 0, patrol: 0, investigate: 0, flee: 0, chase: 0, dead: 0, critical: 0 };
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.dead) { counts.dead++; continue; }
      if (n.missionCritical) counts.critical++;
      const s = n.state || STATE_IDLE;
      counts[s] = (counts[s] || 0) + 1;
    }
    return { counts, lod: { ...this.lodMetrics }, lastPanic: this.lastPanicEvent };
  }
}
