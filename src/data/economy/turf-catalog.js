/**
 * Pure catalog and math helpers for Turf Wars & Rival Faction Raids.
 * Maps Palm Mirage's existing 4 Empire fronts to its 3 catalog factions.
 */

export const FACTION_IDS = Object.freeze([
  'faction.dockworkers',
  'faction.city-council',
  'faction.street-racers',
]);

export const FACTION_LABELS = Object.freeze({
  'faction.dockworkers': 'Dock Workers',
  'faction.city-council': 'City Council',
  'faction.street-racers': 'Street Racers',
});

export const FRONT_FACTION_MAP = Object.freeze({
  'empire.coral-marina': 'faction.dockworkers',
  'empire.mirage-print': 'faction.city-council',
  'empire.club-mirage': 'faction.street-racers',
  'empire.sunburst-taxi': 'faction.street-racers',
});

export const FACTION_TIERS = Object.freeze([
  { id: 'neutral', label: 'Neutral', minRep: 0, discountPct: 0, raidCooldownMult: 1.0, vaultMult: 1.0 },
  { id: 'respected', label: 'Respected', minRep: 35, discountPct: 10, raidCooldownMult: 1.25, vaultMult: 1.1 },
  { id: 'allied', label: 'Allied', minRep: 75, discountPct: 20, raidCooldownMult: 1.5, vaultMult: 1.25 },
]);

export const TURF_RAID_CONSTANTS = Object.freeze({
  DEFAULT_COOLDOWN_SEC: 360,
  MIN_COOLDOWN_SEC: 180,
  PERIMETER_RADIUS: 42,
  LEASH_RADIUS: 68,
  ENGAGE_TIMER_SEC: 90,
  WAVE_TIMER_SEC: 75,
  BASE_BOUNTY: 950,
  REPUTATION_WIN_GAIN: 16,
  REPUTATION_LOSS_PENALTY: 6,
  CONTRABAND_CRATE_BONUS: 450,
  ENEMY_MAX_HP: 80,
  LIEUTENANT_MAX_HP: 145,
});

export function getFactionIdForFront(frontId) {
  return FRONT_FACTION_MAP[frontId] || 'faction.street-racers';
}

export function getFactionLabel(factionId) {
  return FACTION_LABELS[factionId] || 'Syndicate';
}

export function clampReputation(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function getFactionTier(reputation) {
  const rep = clampReputation(reputation);
  let matched = FACTION_TIERS[0];
  for (let i = 0; i < FACTION_TIERS.length; i++) {
    if (rep >= FACTION_TIERS[i].minRep) matched = FACTION_TIERS[i];
  }
  return matched;
}

export function getDiscountedPrice(basePrice, discountPct) {
  const price = Math.max(0, Math.round(Number(basePrice) || 0));
  const pct = Math.max(0, Math.min(50, Number(discountPct) || 0));
  if (price === 0 || pct === 0) return price;
  return Math.max(1, Math.round(price * (1 - pct / 100)));
}

export function getRaidTotalWaves(frontTier) {
  return Math.max(1, Math.min(3, Number(frontTier) >= 2 ? 3 : 2));
}

export function getRaidWaveConfig(frontTier, waveIndex) {
  const tier = Math.max(1, Math.min(3, Math.floor(Number(frontTier) || 1)));
  const wave = Math.max(1, Math.floor(Number(waveIndex) || 1));
  const totalWaves = getRaidTotalWaves(tier);
  const isFinal = wave >= totalWaves;
  const enemyCount = isFinal ? 3 : Math.min(3, 1 + wave);
  return {
    wave,
    totalWaves,
    isFinal,
    enemyCount,
    hasLieutenant: isFinal,
    enemyHp: TURF_RAID_CONSTANTS.ENEMY_MAX_HP + (tier - 1) * 18,
    lieutenantHp: TURF_RAID_CONSTANTS.LIEUTENANT_MAX_HP + (tier - 1) * 28,
    bounty: TURF_RAID_CONSTANTS.BASE_BOUNTY + (tier - 1) * 350,
    timerSec: TURF_RAID_CONSTANTS.WAVE_TIMER_SEC,
  };
}
