/**
 * Single source of truth for Ocean Mirage Loft safehouse decor, neon wall signs,
 * lounge accents, and Career Medal trophy wall styling.
 */

export const SAFEHOUSE_NEON_OPTIONS = Object.freeze([
  { id: 'vice-palm', label: 'Vice Palm', text: 'PALM MIRAGE', cost: 0, color: 0xff4fa3, lightColor: 0xff6eb8 },
  { id: 'cyan-wave', label: 'Ocean Wave', text: 'WAVE 85 FM', cost: 320, color: 0x00d8f0, lightColor: 0x4ceaff },
  { id: 'sunset-club', label: 'Sunset Strip', text: 'SUNSET 85', cost: 450, color: 0xff7b3a, lightColor: 0xffa066 },
  { id: 'gold-dynasty', label: 'Gold Dynasty', text: 'KINGPIN', cost: 720, color: 0xfbbf24, lightColor: 0xfde047 },
]);

export const SAFEHOUSE_LOUNGE_OPTIONS = Object.freeze([
  { id: 'pastel-rose', label: 'Pastel Rose', cost: 0, rugColor: 0xb85b7a, accentColor: 0xd89aa8 },
  { id: 'emerald-velvet', label: 'Bayou Velvet', cost: 280, rugColor: 0x1d6f5c, accentColor: 0x34d399 },
  { id: 'midnight-chrome', label: 'Midnight Deco', cost: 420, rugColor: 0x26334a, accentColor: 0x60a5fa },
  { id: 'ivory-luxe', label: 'Ivory Luxe', cost: 580, rugColor: 0xe5dcc8, accentColor: 0xfbbf24 },
]);

export const SAFEHOUSE_SPOTLIGHT_OPTIONS = Object.freeze([
  { id: 'white-studio', label: 'Studio White', cost: 0, color: 0xffffff, intensity: 1.8 },
  { id: 'vice-pink', label: 'Vice Pink', cost: 180, color: 0xff4fa3, intensity: 2.3 },
  { id: 'cyan-beam', label: 'Cyber Cyan', cost: 180, color: 0x00f0ff, intensity: 2.3 },
  { id: 'golden-hour', label: 'Golden Hour', cost: 240, color: 0xfbbf24, intensity: 2.4 },
]);

export const VALID_SAFEHOUSE_NEON_IDS = Object.freeze(SAFEHOUSE_NEON_OPTIONS.map((o) => o.id));
export const VALID_SAFEHOUSE_LOUNGE_IDS = Object.freeze(SAFEHOUSE_LOUNGE_OPTIONS.map((o) => o.id));
export const VALID_SAFEHOUSE_SPOTLIGHT_IDS = Object.freeze(SAFEHOUSE_SPOTLIGHT_OPTIONS.map((o) => o.id));

export const TROPHY_TIER_COLORS = Object.freeze({
  none: 0x334155,
  bronze: 0xd99a6c,
  silver: 0xcbd5e1,
  gold: 0xfbbf24,
});

export function createDefaultSafehouseDecor() {
  return {
    neonId: 'vice-palm',
    loungeId: 'pastel-rose',
    spotlightId: 'white-studio',
    turntableSpeed: 'showroom', // paused | slow | showroom
    showcaseVehicleId: 'vehicle.coupe',
    ownedNeon: ['vice-palm'],
    ownedLounge: ['pastel-rose'],
    ownedSpotlights: ['white-studio'],
  };
}

export function sanitizeSafehouseDecor(raw) {
  const base = createDefaultSafehouseDecor();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const neonId = VALID_SAFEHOUSE_NEON_IDS.includes(raw.neonId) ? raw.neonId : 'vice-palm';
  const loungeId = VALID_SAFEHOUSE_LOUNGE_IDS.includes(raw.loungeId) ? raw.loungeId : 'pastel-rose';
  const spotlightId = VALID_SAFEHOUSE_SPOTLIGHT_IDS.includes(raw.spotlightId) ? raw.spotlightId : 'white-studio';
  const turntableSpeed = ['paused', 'slow', 'showroom'].includes(raw.turntableSpeed) ? raw.turntableSpeed : 'showroom';
  const showcaseVehicleId = typeof raw.showcaseVehicleId === 'string' && raw.showcaseVehicleId.startsWith('vehicle.')
    ? raw.showcaseVehicleId.slice(0, 48)
    : 'vehicle.coupe';

  const ownedNeonSet = new Set(['vice-palm']);
  if (Array.isArray(raw.ownedNeon)) {
    for (const id of raw.ownedNeon) {
      if (VALID_SAFEHOUSE_NEON_IDS.includes(id)) ownedNeonSet.add(id);
    }
  }
  ownedNeonSet.add(neonId);

  const ownedLoungeSet = new Set(['pastel-rose']);
  if (Array.isArray(raw.ownedLounge)) {
    for (const id of raw.ownedLounge) {
      if (VALID_SAFEHOUSE_LOUNGE_IDS.includes(id)) ownedLoungeSet.add(id);
    }
  }
  ownedLoungeSet.add(loungeId);

  const ownedSpotSet = new Set(['white-studio']);
  if (Array.isArray(raw.ownedSpotlights)) {
    for (const id of raw.ownedSpotlights) {
      if (VALID_SAFEHOUSE_SPOTLIGHT_IDS.includes(id)) ownedSpotSet.add(id);
    }
  }
  ownedSpotSet.add(spotlightId);

  return {
    neonId,
    loungeId,
    spotlightId,
    turntableSpeed,
    showcaseVehicleId,
    ownedNeon: Array.from(ownedNeonSet),
    ownedLounge: Array.from(ownedLoungeSet),
    ownedSpotlights: Array.from(ownedSpotSet),
  };
}
