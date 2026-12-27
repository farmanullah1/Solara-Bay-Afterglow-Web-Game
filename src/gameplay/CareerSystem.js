/**
 * Pure career statistics ledger and Bronze/Silver/Gold medal evaluator.
 */

export function createDefaultCareerStats() {
  return {
    eventsCompleted: 0,
    roadblocksPassed: 0,
    spikesDodged: 0,
    pursuitsEscaped: 0,
    totalDriftMeters: 0,
    totalEarnings: 0,
    topSpeedKmh: 0,
    bestDynoSec: null,
    stuntCount: 0,
    speedTrapsCleared: 0,
    bestSpeedTrapKmh: 0,
    sprayCount: 0,
    gigsCompleted: 0,
    racesWon: 0,
    heistsCompleted: 0,
    bestRaceSec: null,
    bestHeistSec: null,
    bestSkyRingSec: null,
    bestRegattaSec: null,
    bestDriftComboCash: 0,
    boostPadsHit: 0,
    airSeaCompleted: 0,
  };
}

export function sanitizeCareerStats(raw) {
  const base = createDefaultCareerStats();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const clamp = (v, min, max, fb) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fb;
  };
  return {
    eventsCompleted: Math.floor(clamp(raw.eventsCompleted, 0, 99999, 0)),
    roadblocksPassed: Math.floor(clamp(raw.roadblocksPassed, 0, 99999, 0)),
    spikesDodged: Math.floor(clamp(raw.spikesDodged, 0, 99999, 0)),
    pursuitsEscaped: Math.floor(clamp(raw.pursuitsEscaped, 0, 99999, 0)),
    totalDriftMeters: Math.round(clamp(raw.totalDriftMeters, 0, 99999999, 0)),
    totalEarnings: Math.round(clamp(raw.totalEarnings, 0, 999999999, 0)),
    topSpeedKmh: Math.round(clamp(raw.topSpeedKmh, 0, 600, 0)),
    bestDynoSec: raw.bestDynoSec === null || raw.bestDynoSec === undefined
      ? null
      : Number(clamp(raw.bestDynoSec, 3, 120, 120).toFixed(2)),
    stuntCount: Math.floor(clamp(raw.stuntCount, 0, 99999, 0)),
    speedTrapsCleared: Math.floor(clamp(raw.speedTrapsCleared, 0, 99999, 0)),
    bestSpeedTrapKmh: Math.round(clamp(raw.bestSpeedTrapKmh, 0, 600, 0)),
    sprayCount: Math.floor(clamp(raw.sprayCount, 0, 99999, 0)),
    gigsCompleted: Math.floor(clamp(raw.gigsCompleted, 0, 99999, 0)),
    racesWon: Math.floor(clamp(raw.racesWon, 0, 99999, 0)),
    heistsCompleted: Math.floor(clamp(raw.heistsCompleted, 0, 99999, 0)),
    bestRaceSec: raw.bestRaceSec === null || raw.bestRaceSec === undefined
      ? null
      : Number(clamp(raw.bestRaceSec, 5, 600, 600).toFixed(2)),
    bestHeistSec: raw.bestHeistSec === null || raw.bestHeistSec === undefined
      ? null
      : Number(clamp(raw.bestHeistSec, 15, 1800, 1800).toFixed(2)),
    bestSkyRingSec: raw.bestSkyRingSec === null || raw.bestSkyRingSec === undefined
      ? null
      : Number(clamp(raw.bestSkyRingSec, 5, 600, 600).toFixed(2)),
    bestRegattaSec: raw.bestRegattaSec === null || raw.bestRegattaSec === undefined
      ? null
      : Number(clamp(raw.bestRegattaSec, 5, 600, 600).toFixed(2)),
    bestDriftComboCash: Math.round(clamp(raw.bestDriftComboCash, 0, 999999, 0)),
    boostPadsHit: Math.floor(clamp(raw.boostPadsHit, 0, 99999, 0)),
    airSeaCompleted: Math.floor(clamp(raw.airSeaCompleted, 0, 99999, 0)),
  };
}

export const CAREER_MEDAL_DEFS = Object.freeze([
  {
    id: 'medal.street-runner',
    title: 'Street Runner',
    desc: 'Complete dynamic city encounters',
    metric: 'eventsCompleted',
    tiers: { bronze: 2, silver: 6, gold: 15 },
    unit: 'events',
  },
  {
    id: 'medal.heat-breaker',
    title: 'Heat Breaker',
    desc: 'Slip roadblocks and escape pursuits',
    metric: 'pursuitsEscaped',
    tiers: { bronze: 2, silver: 5, gold: 12 },
    unit: 'escapes',
  },
  {
    id: 'medal.drift-artist',
    title: 'Drift Artist',
    desc: 'Slide tires across Ocean Mirage',
    metric: 'totalDriftMeters',
    tiers: { bronze: 250, silver: 1000, gold: 3000 },
    unit: 'm',
  },
  {
    id: 'medal.stunt-ace',
    title: 'Stunt Ace',
    desc: 'Stick coastal and bayou jumps',
    metric: 'stuntCount',
    tiers: { bronze: 2, silver: 5, gold: 10 },
    unit: 'jumps',
  },
  {
    id: 'medal.vice-mogul',
    title: 'Vice Mogul',
    desc: 'Earn cash across Palm Mirage',
    metric: 'totalEarnings',
    tiers: { bronze: 5000, silver: 20000, gold: 75000 },
    unit: '$',
  },
  {
    id: 'medal.top-gun',
    title: 'Top Speed',
    desc: 'Reach blistering speed on the strip',
    metric: 'topSpeedKmh',
    tiers: { bronze: 120, silver: 165, gold: 210 },
    unit: 'km/h',
  },
  {
    id: 'medal.speed-demon',
    title: 'Speed Demon',
    desc: 'Trip city speed radar cameras',
    metric: 'speedTrapsCleared',
    tiers: { bronze: 2, silver: 5, gold: 12 },
    unit: 'cams',
  },
  {
    id: 'medal.hustler',
    title: 'Night Hustler',
    desc: 'Complete Taxi, Vigilante, and Smuggler gigs',
    metric: 'gigsCompleted',
    tiers: { bronze: 2, silver: 6, gold: 15 },
    unit: 'gigs',
  },
  {
    id: 'medal.mastermind',
    title: 'Vault Mastermind',
    desc: 'Pull off the Ocean Mirage Vault Heist',
    metric: 'heistsCompleted',
    tiers: { bronze: 1, silver: 3, gold: 6 },
    unit: 'heists',
  },
]);

export function evaluateCareerMedals(stats, existingMedals = {}) {
  const safe = sanitizeCareerStats(stats);
  const medals = existingMedals && typeof existingMedals === 'object' ? { ...existingMedals } : {};
  const newlyUnlocked = [];
  const summary = [];
  let unlockedCount = 0;

  for (const def of CAREER_MEDAL_DEFS) {
    const val = Number(safe[def.metric]) || 0;
    let tier = 'none';
    if (val >= def.tiers.gold) tier = 'gold';
    else if (val >= def.tiers.silver) tier = 'silver';
    else if (val >= def.tiers.bronze) tier = 'bronze';

    const prev = medals[def.id];
    const rank = { none: 0, bronze: 1, silver: 2, gold: 3 };
    const prevTier = prev?.tier || 'none';
    const bestTier = rank[tier] >= rank[prevTier] ? tier : prevTier;
    if (bestTier !== 'none') {
      unlockedCount += 1;
      if (rank[bestTier] > rank[prevTier]) {
        medals[def.id] = { tier: bestTier, unlockedAt: new Date().toISOString() };
        newlyUnlocked.push({ id: def.id, title: def.title, tier: bestTier });
      }
    }

    const nextTarget = bestTier === 'gold'
      ? def.tiers.gold
      : bestTier === 'silver'
        ? def.tiers.gold
        : bestTier === 'bronze'
          ? def.tiers.silver
          : def.tiers.bronze;

    summary.push({
      id: def.id,
      title: def.title,
      desc: def.desc,
      tier: bestTier,
      value: val,
      nextTarget,
      unit: def.unit,
      progress: Math.max(0, Math.min(1, nextTarget > 0 ? val / nextTarget : 1)),
    });
  }

  return { medals, summary, newlyUnlocked, unlockedCount };
}

export function sanitizeMedals(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const validIds = new Set(CAREER_MEDAL_DEFS.map((m) => m.id));
  const validTiers = new Set(['bronze', 'silver', 'gold']);
  const out = {};
  for (const [id, rec] of Object.entries(raw)) {
    if (!validIds.has(id) || !rec || typeof rec !== 'object') continue;
    if (!validTiers.has(rec.tier)) continue;
    out[id] = {
      tier: rec.tier,
      unlockedAt: typeof rec.unlockedAt === 'string' ? rec.unlockedAt.slice(0, 40) : null,
    };
  }
  return out;
}
