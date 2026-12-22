/**
 * Single source of truth for Auto Shop body mods and Armory weapon customization.
 * Pure data & stateless helpers (zero circular imports).
 */

export const PAINT_FINISH_OPTIONS = Object.freeze([
  { id: 'gloss', label: 'Gloss', cost: 0, roughness: 0.14, metalness: 0.56, clearcoat: 1.0, clearcoatRoughness: 0.05 },
  { id: 'metallic', label: 'Metallic', cost: 320, roughness: 0.22, metalness: 0.86, clearcoat: 0.9, clearcoatRoughness: 0.08 },
  { id: 'matte', label: 'Satin Matte', cost: 380, roughness: 0.68, metalness: 0.18, clearcoat: 0.08, clearcoatRoughness: 0.55 },
  { id: 'pearl', label: 'Pearl Coat', cost: 520, roughness: 0.12, metalness: 0.64, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.45 },
]);

export const RIM_STYLE_OPTIONS = Object.freeze([
  { id: 'stock', label: 'Stock Alloy', cost: 0 },
  { id: 'five-spoke', label: '5-Spoke Chrome', cost: 280 },
  { id: 'deep-dish', label: 'Deep-Dish Gold', cost: 420 },
  { id: 'wire', label: 'Wire Classic', cost: 360 },
  { id: 'turbo-fan', label: '85 Turbo-Fan', cost: 540 },
]);

export const SPOILER_STYLE_OPTIONS = Object.freeze([
  { id: 'none', label: 'None', cost: 0 },
  { id: 'lip', label: 'Deck Lip', cost: 220 },
  { id: 'street-wing', label: 'Street Wing', cost: 440 },
  { id: 'gt-wing', label: 'Miami GT Wing', cost: 680 },
]);

export const WINDOW_TINT_OPTIONS = Object.freeze([
  { id: 'clear', label: 'Clear', cost: 0, color: 0x5c8b99, opacity: 0.82, roughness: 0.08, metalness: 0.28 },
  { id: 'smoked', label: 'Smoked 50%', cost: 180, color: 0x263442, opacity: 0.9, roughness: 0.06, metalness: 0.42 },
  { id: 'limo', label: 'Limo Black', cost: 290, color: 0x0b1018, opacity: 0.97, roughness: 0.04, metalness: 0.55 },
  { id: 'bronze', label: 'Sunset Bronze', cost: 340, color: 0x5e422f, opacity: 0.9, roughness: 0.06, metalness: 0.48 },
]);

export const HORN_TONE_OPTIONS = Object.freeze([
  { id: 'stock', label: 'Stock Dual', cost: 0 },
  { id: 'air-horn', label: 'Bay Air Horn', cost: 240 },
  { id: 'coastal-chime', label: 'Sunset Chime', cost: 300 },
  { id: 'synth-bass', label: 'Vice Synth', cost: 380 },
]);

export const WEAPON_SKIN_OPTIONS = Object.freeze([
  { id: 'factory', label: 'Factory', cost: 0, color: null, roughness: null, metalness: null, emissive: 0x000000, emissiveIntensity: 0 },
  { id: 'chrome', label: 'Chrome', cost: 260, color: 0xdce6f0, roughness: 0.14, metalness: 0.96, emissive: 0x101820, emissiveIntensity: 0.08 },
  { id: 'gold', label: 'Brushed Gold', cost: 520, color: 0xe5b852, roughness: 0.2, metalness: 0.92, emissive: 0x2c1f06, emissiveIntensity: 0.12 },
  { id: 'vice-camo', label: 'Vice Neon', cost: 440, color: 0x1fe0f0, roughness: 0.34, metalness: 0.48, emissive: 0x6a1b9a, emissiveIntensity: 0.32 },
  { id: 'matte-tactical', label: 'Tactical', cost: 220, color: 0x23272e, roughness: 0.82, metalness: 0.22, emissive: 0x000000, emissiveIntensity: 0 },
]);

export const WEAPON_ATTACHMENT_OPTIONS = Object.freeze([
  {
    id: 'extendedMag',
    label: 'Extended Mag',
    shortLabel: '+35% Mag',
    cost: 340,
    magMult: 1.35,
  },
  {
    id: 'suppressor',
    label: 'Suppressor',
    shortLabel: 'Stealth / -Heat',
    cost: 460,
    noiseMult: 0.42,
    heatMult: 0.45,
  },
  {
    id: 'laserSight',
    label: 'Laser Sight',
    shortLabel: '-28% Spread',
    cost: 380,
    spreadMult: 0.72,
  },
  {
    id: 'recoilGrip',
    label: 'Recoil Grip',
    shortLabel: '-32% Recoil',
    cost: 320,
    recoilMult: 0.68,
  },
]);

export const VALID_PAINT_FINISH_IDS = Object.freeze(PAINT_FINISH_OPTIONS.map((o) => o.id));
export const VALID_RIM_STYLE_IDS = Object.freeze(RIM_STYLE_OPTIONS.map((o) => o.id));
export const VALID_SPOILER_STYLE_IDS = Object.freeze(SPOILER_STYLE_OPTIONS.map((o) => o.id));
export const VALID_WINDOW_TINT_IDS = Object.freeze(WINDOW_TINT_OPTIONS.map((o) => o.id));
export const VALID_HORN_TONE_IDS = Object.freeze(HORN_TONE_OPTIONS.map((o) => o.id));
export const VALID_WEAPON_SKIN_IDS = Object.freeze(WEAPON_SKIN_OPTIONS.map((o) => o.id));
export const VALID_WEAPON_ATTACHMENT_IDS = Object.freeze(WEAPON_ATTACHMENT_OPTIONS.map((o) => o.id));

export function getPaintFinishDef(id) {
  return PAINT_FINISH_OPTIONS.find((o) => o.id === id) || PAINT_FINISH_OPTIONS[0];
}

export function getRimStyleDef(id) {
  return RIM_STYLE_OPTIONS.find((o) => o.id === id) || RIM_STYLE_OPTIONS[0];
}

export function getSpoilerStyleDef(id) {
  return SPOILER_STYLE_OPTIONS.find((o) => o.id === id) || SPOILER_STYLE_OPTIONS[0];
}

export function getWindowTintDef(id) {
  return WINDOW_TINT_OPTIONS.find((o) => o.id === id) || WINDOW_TINT_OPTIONS[0];
}

export function getHornToneDef(id) {
  return HORN_TONE_OPTIONS.find((o) => o.id === id) || HORN_TONE_OPTIONS[0];
}

export function getWeaponSkinDef(id) {
  return WEAPON_SKIN_OPTIONS.find((o) => o.id === id) || WEAPON_SKIN_OPTIONS[0];
}

export function getWeaponAttachmentDef(id) {
  return WEAPON_ATTACHMENT_OPTIONS.find((o) => o.id === id) || null;
}

export function createDefaultWeaponMod() {
  return {
    skinId: 'factory',
    ownedSkins: ['factory'],
    attachments: {
      extendedMag: false,
      suppressor: false,
      laserSight: false,
      recoilGrip: false,
    },
  };
}

export function sanitizeWeaponMod(raw) {
  const base = createDefaultWeaponMod();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const skinId = VALID_WEAPON_SKIN_IDS.includes(raw.skinId) ? raw.skinId : 'factory';
  const ownedSet = new Set(['factory']);
  if (Array.isArray(raw.ownedSkins)) {
    for (const s of raw.ownedSkins) {
      if (VALID_WEAPON_SKIN_IDS.includes(s)) ownedSet.add(s);
    }
  }
  ownedSet.add(skinId);
  const attRaw = raw.attachments && typeof raw.attachments === 'object' ? raw.attachments : {};
  return {
    skinId,
    ownedSkins: Array.from(ownedSet),
    attachments: {
      extendedMag: Boolean(attRaw.extendedMag),
      suppressor: Boolean(attRaw.suppressor),
      laserSight: Boolean(attRaw.laserSight),
      recoilGrip: Boolean(attRaw.recoilGrip),
    },
  };
}

export function computeEffectiveWeaponStats(baseWeapon, weaponMod = null) {
  const mod = sanitizeWeaponMod(weaponMod);
  const isRanged = baseWeapon?.type === 'ranged';
  const baseMag = isRanged ? (baseWeapon.magazineSize || 12) : 0;
  const baseSpread = isRanged ? (baseWeapon.baseSpread ?? 0.02) : 0;
  const baseRecoilPitch = isRanged ? (baseWeapon.recoilPitch || 0.025) : 0;
  const baseRecoilYaw = isRanged ? (baseWeapon.recoilYaw || 0.008) : 0;

  const magMult = mod.attachments.extendedMag && isRanged ? 1.35 : 1.0;
  const spreadMult = mod.attachments.laserSight && isRanged ? 0.72 : 1.0;
  const recoilMult = mod.attachments.recoilGrip && isRanged ? 0.68 : 1.0;
  const noiseMult = mod.attachments.suppressor && isRanged ? 0.42 : 1.0;
  const heatMult = mod.attachments.suppressor && isRanged ? 0.45 : 1.0;

  return {
    magazineSize: isRanged ? Math.max(1, Math.round(baseMag * magMult)) : 0,
    baseSpread: baseSpread * spreadMult,
    recoilPitch: baseRecoilPitch * recoilMult,
    recoilYaw: baseRecoilYaw * recoilMult,
    spreadMult,
    recoilMult,
    noiseMult,
    heatMult,
    suppressed: Boolean(mod.attachments.suppressor && isRanged),
    hasLaser: Boolean(mod.attachments.laserSight && isRanged),
    // Normalized 0..100 UI stat bars
    bars: {
      capacity: isRanged ? Math.min(100, Math.round((Math.round(baseMag * magMult) / 48) * 100)) : 0,
      accuracy: isRanged ? Math.min(100, Math.max(10, Math.round((1 - (baseSpread * spreadMult) / 0.1) * 100))) : 80,
      stability: isRanged ? Math.min(100, Math.max(10, Math.round((1 - (baseRecoilPitch * recoilMult) / 0.065) * 100))) : 85,
      stealth: isRanged ? Math.round((1 - noiseMult) * 100 + 25) : 95,
    },
  };
}
