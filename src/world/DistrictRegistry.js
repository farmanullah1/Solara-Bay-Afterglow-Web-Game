export const CITY_BOUNDS = {
  worldSize: 252,
  halfSize: 126,
  roadGap: 30,
  roadWidth: 12,
  sidewalkWidth: 5,
  coastX: -112,
  waterEdgeX: -128,
};

export const DISTRICT_DEFS = {
  'district.marina-crescent': {
    id: 'district.marina-crescent',
    name: 'MARINA CRESCENT',
    palmName: 'OCEAN MIRAGE STRIP',
    shortName: 'Ocean Mirage',
    heroSlice: true,
    bounds: { minX: -126, maxX: -32, minZ: -86, maxZ: 126 },
    palette: [0xf0a68b, 0xe88a84, 0xd89aa8, 0x3b6e84, 0x243b5a, 0xa88bc9],
    accentPalette: [0xff5fd2, 0x00f0ff, 0xffbd91, 0xb7a0ff],
    heightRange: [12, 34],
    roughnessRange: [0.76, 0.90],
    palmDensity: 0.95,
    alleyChance: 0.75,
    neonDensity: 0.95,
    fogDensity: 0.0029,
    landmarks: [
      { id: 'landmark.marina-arch', name: 'Coral Marina', pos: [-78, 0, -112] },
      { id: 'landmark.club-afterglow', name: 'Club Afterglow', pos: [-96, 0, 42] },
      { id: 'landmark.marina-garage', name: "Sal's Auto Works", pos: [-45, 0, 2] },
      { id: 'landmark.boardwalk-armory', name: 'Boardwalk Armory', pos: [-92, 0, -32] },
    ],
  },
  'district.old-lantern': {
    id: 'district.old-lantern',
    name: 'OLD LANTERN',
    palmName: 'HAVANA QUARTER',
    shortName: 'Havana Quarter',
    heroSlice: false,
    bounds: { minX: -32, maxX: 48, minZ: -126, maxZ: -18 },
    palette: [0xd99b7e, 0xc77d76, 0xb88692, 0x365b6e, 0x22324a],
    accentPalette: [0xffb878, 0xe88d72, 0xa78bfa],
    heightRange: [14, 30],
    roughnessRange: [0.82, 0.94],
    palmDensity: 0.35,
    alleyChance: 0.85,
    neonDensity: 0.65,
    fogDensity: 0.0031,
  },
  'district.glassline': {
    id: 'district.glassline',
    name: 'GLASSLINE',
    palmName: 'MIRAGE DOWNTOWN',
    shortName: 'Mirage Downtown',
    heroSlice: false,
    bounds: { minX: 48, maxX: 126, minZ: -126, maxZ: 48 },
    palette: [0x2a5772, 0x1c314e, 0x436f8a, 0x8a7da8, 0x355c72],
    accentPalette: [0x5eead4, 0xff5fd2, 0xffbd91],
    heightRange: [36, 72],
    roughnessRange: [0.22, 0.56],
    palmDensity: 0.25,
    alleyChance: 0.35,
    neonDensity: 0.78,
    fogDensity: 0.0025,
  },
  'district.palmetto-heights': {
    id: 'district.palmetto-heights',
    name: 'PALMETTO HEIGHTS',
    palmName: 'ESTATE HEIGHTS',
    shortName: 'Estate Heights',
    heroSlice: false,
    bounds: { minX: -32, maxX: 48, minZ: -18, maxZ: 126 },
    palette: [0xe6a89c, 0xf0be9c, 0xc996aa, 0x4b7485, 0x304560],
    accentPalette: [0xffcba4, 0xf29cb8, 0x7dd3fc],
    heightRange: [11, 24],
    roughnessRange: [0.78, 0.92],
    palmDensity: 0.8,
    alleyChance: 0.5,
    neonDensity: 0.45,
    fogDensity: 0.0026,
  },
  'district.breakwater-works': {
    id: 'district.breakwater-works',
    name: 'BREAKWATER WORKS',
    palmName: 'BREAKWATER DOCKS',
    shortName: 'Breakwater Docks',
    heroSlice: false,
    bounds: { minX: -126, maxX: -32, minZ: -126, maxZ: -86 },
    palette: [0x26394d, 0x3c5266, 0x8f5b58, 0x4f6473, 0x1b2838],
    accentPalette: [0xff9f68, 0x67e8f9],
    heightRange: [10, 22],
    roughnessRange: [0.68, 0.88],
    palmDensity: 0.15,
    alleyChance: 0.4,
    neonDensity: 0.35,
    fogDensity: 0.0034,
  },
  'district.sunfield': {
    id: 'district.sunfield',
    name: 'SUNFIELD',
    palmName: 'GATOR MIST & AIRSTRIP',
    shortName: 'Sunfield & Bayou',
    heroSlice: false,
    bounds: { minX: 48, maxX: 126, minZ: 48, maxZ: 126 },
    palette: [0x6f7c8a, 0xd8a888, 0x3b596e, 0x243448],
    accentPalette: [0xffbd91, 0x7dd3fc, 0x4ade80],
    heightRange: [8, 18],
    roughnessRange: [0.74, 0.90],
    palmDensity: 0.3,
    alleyChance: 0.2,
    neonDensity: 0.45,
    fogDensity: 0.0028,
  },
  'district.coral-keys': {
    id: 'district.coral-keys',
    name: 'CORAL KEYS',
    palmName: 'CORAL CAYS',
    shortName: 'Coral Cays',
    heroSlice: false,
    bounds: { minX: -245, maxX: -128, minZ: -126, maxZ: 126 },
    palette: [0xe8b094, 0xd88e8e, 0x457c8c, 0x244056],
    accentPalette: [0xffcf9e, 0x5eead4],
    heightRange: [4, 11],
    roughnessRange: [0.85, 0.95],
    palmDensity: 1.0,
    alleyChance: 0,
    neonDensity: 0.25,
    fogDensity: 0.0028,
  },
};

export const BAYOU_ZONE = {
  id: 'zone.gator-mist-bayou',
  name: 'GATOR MIST BAYOU',
  minX: 74,
  maxX: 124,
  minZ: 14,
  maxZ: 74,
  center: [98, 0, 44],
};

export const PALM_MALL_POS = { x: 78, z: -22 };
export const SALS_BAR_POS = { x: 46, z: 106 };
export const MANSION_COMPOUND = {
  id: 'landmark.salazar-mansion',
  name: "Don Mateo's Mansion",
  x: 18,
  z: 96,
  hx: 16,
  hz: 14,
};

export const CORAL_KEY_ISLANDS = [
  { id: 'key.north', name: 'North Coral Cay', x: -188, z: -56, rx: 18, rz: 15, height: 1.4, hasBeacon: false },
  { id: 'key.mid', name: 'Pelican Sandbar', x: -196, z: 36, rx: 22, rz: 18, height: 1.8, hasBeacon: true },
  { id: 'key.south', name: 'Afterglow Key', x: -178, z: 94, rx: 16, rz: 14, height: 1.2, hasBeacon: false },
];

export const BOAT_LAUNCH_ZONES = [
  { id: 'launch.marina-pier', name: 'Marina Pier Slip', x: -122, z: -28, hx: 14, hz: 14 },
  { id: 'launch.beach-ramp', name: 'Crescent Beach Launch', x: -123, z: 58, hx: 14, hz: 12 },
  { id: 'launch.coral-villa-slip', name: 'Coral Villa Boat Slip', x: -174, z: 36, hx: 10, hz: 10 },
];

export const INTERIOR_ENTRANCES = [
  {
    id: 'interior.garage',
    name: "Sal's Auto Works",
    pos: [-45, 0, 2],
    exitPos: [-45, 0, 6.2],
    exitYaw: 0,
    radius: 5.5,
    color: 0xffd2a4,
  },
  {
    id: 'interior.safehouse',
    name: 'Ocean Mirage Loft',
    pos: [-110, 0, 30],
    exitPos: [-105, 0, 30],
    exitYaw: Math.PI / 2,
    radius: 5.5,
    color: 0x4ade80,
  },
  {
    id: 'interior.shop',
    name: 'Boardwalk Armory',
    pos: [-92, 0, -32],
    exitPos: [-87.5, 0, -32],
    exitYaw: Math.PI / 2,
    radius: 5.5,
    color: 0x5eead4,
  },
  {
    id: 'interior.club-afterglow',
    name: 'Club Afterglow',
    pos: [-96, 0, 42],
    exitPos: [-91.2, 0, 42],
    exitYaw: Math.PI / 2,
    radius: 5.5,
    color: 0xff7fa8,
  },
  {
    id: 'interior.palm-mall',
    name: 'Palm Mall',
    pos: [78, 0, -22],
    exitPos: [78, 0, -16],
    exitYaw: 0,
    radius: 5.8,
    color: 0xff5fd2,
  },
  {
    id: 'interior.sals-bar',
    name: "Sal's Edge Bar",
    pos: [46, 0, 106],
    exitPos: [46, 0, 100],
    exitYaw: Math.PI,
    radius: 5.5,
    color: 0xffb347,
  },
  {
    id: 'interior.pier-arcade',
    name: 'Mirage Pier Arcade',
    pos: [-112, 0, -28],
    exitPos: [-107.2, 0, -28],
    exitYaw: Math.PI / 2,
    radius: 5.5,
    color: 0x5eead4,
  },
  {
    id: 'interior.coral-diner',
    name: 'Coral Star 1985 Diner',
    pos: [-22, 0, -34],
    exitPos: [-22, 0, -29.2],
    exitYaw: 0,
    radius: 5.5,
    color: 0xff3fa4,
  },
];

export function getDistrictDefinition(x, z) {
  if (x < -128) return DISTRICT_DEFS['district.coral-keys'];
  if (x < -32 && z < -86) return DISTRICT_DEFS['district.breakwater-works'];
  if (x < -32) return DISTRICT_DEFS['district.marina-crescent'];
  if (x >= 48 && z >= 48) return DISTRICT_DEFS['district.sunfield'];
  if (x >= 48) return DISTRICT_DEFS['district.glassline'];
  if (z < -18) return DISTRICT_DEFS['district.old-lantern'];
  return DISTRICT_DEFS['district.palmetto-heights'];
}

export function isInGatorMistBayou(x, z) {
  return x >= BAYOU_ZONE.minX && x <= BAYOU_ZONE.maxX && z >= BAYOU_ZONE.minZ && z <= BAYOU_ZONE.maxZ;
}

export function getZoneDisplayName(x, z) {
  if (isInGatorMistBayou(x, z)) return BAYOU_ZONE.name;
  if (Math.hypot((x || 0) - MANSION_COMPOUND.x, (z || 0) - MANSION_COMPOUND.z) < 22) {
    return "SALAZAR'S MANSION";
  }
  const def = getDistrictDefinition(x, z);
  return def.palmName || def.name;
}

export function computeWaterDepthAt(x, z) {
  for (const isl of CORAL_KEY_ISLANDS) {
    const dx = (x - isl.x) / Math.max(1, isl.rx);
    const dz = (z - isl.z) / Math.max(1, isl.rz);
    if (dx * dx + dz * dz <= 1.0) return 0;
  }
  for (const lz of BOAT_LAUNCH_ZONES) {
    if (Math.abs(x - lz.x) <= lz.hx && Math.abs(z - lz.z) <= lz.hz) {
      if (x >= -121) return 0;
      return Math.min(2.2, Math.max(0, (-121 - x) * 0.16));
    }
  }
  if (x >= -126) return 0;
  return Math.min(3.5, (-126 - x) * 0.28);
}

export function isPointInBoatLaunch(x, z) {
  for (const lz of BOAT_LAUNCH_ZONES) {
    if (Math.abs(x - lz.x) <= lz.hx && Math.abs(z - lz.z) <= lz.hz) return lz;
  }
  return null;
}

