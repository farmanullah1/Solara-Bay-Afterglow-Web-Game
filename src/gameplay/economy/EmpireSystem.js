import { eventBus } from '../../app/EventBus.js';

export const EMPIRE_FRONTS = Object.freeze({
  'empire.club-mirage': {
    id: 'empire.club-mirage',
    name: 'Club Mirage Nightclub',
    district: 'OCEAN MIRAGE STRIP',
    position: [-96, 0, 42],
    cost: 12000,
    baseIncome: 1200,
    vaultCapacity: 6000,
    maxTier: 3,
    upgradeCosts: [0, 4500, 8500],
    upgradeMultipliers: [1, 1.55, 2.25],
    assetMissions: [
      { tier: 2, title: 'VIP Bottle Syndicate', reward: 1400, description: 'Clear extortion crew off Ocean Mirage Strip and expand VIP lounge.' },
      { tier: 3, title: 'After-Hours Neon Takeover', reward: 2200, description: 'Lock down coastal club supply and double nightly cover receipts.' },
    ],
    description: 'Neon beachfront nightclub on Ocean Mirage Strip. Generates steady after-hours cash.',
  },
  'empire.sunburst-taxi': {
    id: 'empire.sunburst-taxi',
    name: 'Sunburst Taxi Company',
    district: 'HAVANA QUARTER',
    position: [16, 0, -64],
    cost: 8500,
    baseIncome: 850,
    vaultCapacity: 4500,
    maxTier: 3,
    upgradeCosts: [0, 3200, 6200],
    upgradeMultipliers: [1, 1.5, 2.15],
    assetMissions: [
      { tier: 2, title: 'Cross-Town Fare War', reward: 1100, description: 'Smash rival cab dispatchers and claim Downtown Palm Mall stand.' },
      { tier: 3, title: 'Midnight Airport Lock', reward: 1800, description: 'Run express fleet routes from Estate Heights to Sunfield Airstrip.' },
    ],
    description: '1985 canary-yellow cab fleet running fares and discreet courier drops across Havana Quarter.',
  },
  'empire.coral-marina': {
    id: 'empire.coral-marina',
    name: 'Coral Marina Docks',
    district: 'BREAKWATER DOCKS',
    position: [-78, 0, -112],
    cost: 14000,
    baseIncome: 1450,
    vaultCapacity: 7500,
    maxTier: 3,
    upgradeCosts: [0, 5200, 9600],
    upgradeMultipliers: [1, 1.6, 2.3],
    assetMissions: [
      { tier: 2, title: 'Speedboat Smuggle Slip', reward: 1600, description: 'Secure offshore Coral Keys buoy lane for fast midnight landings.' },
      { tier: 3, title: 'Harbor Customs Cut', reward: 2600, description: 'Grease dockside manifests and turn Breakwater into Mako territory.' },
    ],
    description: 'Deep-water speedboat slips & coastal smuggling hub on Breakwater Docks.',
  },
  'empire.mirage-print': {
    id: 'empire.mirage-print',
    name: 'Mirage Counterfeit Print Shop',
    district: 'HAVANA QUARTER',
    position: [-20, 0, -68],
    cost: 10500,
    baseIncome: 1100,
    vaultCapacity: 5500,
    maxTier: 3,
    upgradeCosts: [0, 4000, 7400],
    upgradeMultipliers: [1, 1.55, 2.2],
    assetMissions: [
      { tier: 2, title: 'High-Gloss Ink Plates', reward: 1350, description: 'Acquire engraved treasury plates from the industrial dock warehouse.' },
      { tier: 3, title: 'Bayou Laundering Press', reward: 2100, description: 'Route clean bills through Gator Mist Bayou and Palm Mall boutiques.' },
    ],
    description: 'Basement offset press cranking crisp 1985 bills beneath a Havana Quarter stationery front.',
  },
});

export function getEmpireMissionId(frontId, tier) {
  const slug = String(frontId || '').replace(/^empire\./, '');
  return `mission.empire.${slug}.t${tier}`;
}

export function buildEmpireAssetMissionDef(frontId, tier) {
  const front = EMPIRE_FRONTS[frontId];
  if (!front) return null;
  const missionMeta = front.assetMissions.find((m) => m.tier === Number(tier));
  if (!missionMeta) return null;
  const fx = Number(front.position?.[0]) || 0;
  const fz = Number(front.position?.[2]) || 0;
  return {
    id: getEmpireMissionId(front.id, missionMeta.tier),
    title: missionMeta.title,
    contactId: 'character.rico-vega',
    contactName: front.name,
    districtId: front.district,
    contactPosition: [fx, 0, fz],
    empireFrontId: front.id,
    empireTargetTier: missionMeta.tier,
    prerequisites: [],
    heatOnStart: missionMeta.tier >= 3 ? 2 : 1,
    timeLimitSeconds: 180,
    objectives: [
      missionMeta.tier === 2
        ? {
            id: 'obj.empire-1',
            type: 'assassinate',
            label: `Clear rival crew near ${front.name}`,
            position: [fx + 18, 0, fz + 14],
            targetHp: 140,
            enemyCount: 3,
            optional: false,
          }
        : {
            id: 'obj.empire-1',
            type: 'destroy-target',
            label: `Wreck syndicate supply rig near ${front.name}`,
            position: [fx + 22, 0, fz - 18],
            targetHp: 220,
            targetVehicleId: 'vehicle.flatbed',
            optional: false,
          },
      {
        id: 'obj.empire-2',
        type: 'reach',
        label: `Secure ${front.name} HQ`,
        position: [fx, 0, fz],
        optional: false,
      },
    ],
    rewards: { cash: missionMeta.reward, reputation: missionMeta.tier >= 3 ? 6 : 4 },
    failConditions: ['timer-expired', 'player-arrested', 'player-dead'],
    retry: { allow: true, checkpointRestart: true },
    introCopy: `${missionMeta.description} Complete this takeover to upgrade ${front.name} to Tier ${missionMeta.tier} free of charge.`,
    completionCopy: `${front.name} upgraded to Tier ${missionMeta.tier}! Collected $${missionMeta.reward.toLocaleString('en-US')}.`,
  };
}

export function resolveEmpireMissionById(missionId) {
  const match = /^mission\.empire\.([a-z0-9-]+)\.t([23])$/.exec(String(missionId || ''));
  if (!match) return null;
  return buildEmpireAssetMissionDef(`empire.${match[1]}`, Number(match[2]));
}

export class EmpireSystem {
  constructor(economy = null) {
    this.economy = economy;
    this.fronts = {};
    for (const def of Object.values(EMPIRE_FRONTS)) {
      this.fronts[def.id] = {
        owned: false,
        tier: 1,
        vaultCash: 0,
        totalCollected: 0,
        completedAssetMissions: [],
      };
    }
    this.daysElapsed = 0;
    this.suspendedFrontIds = new Set();
    this.vaultMultiplierResolver = null;
  }

  setSuspendedFronts(frontIds) {
    this.suspendedFrontIds = new Set(Array.isArray(frontIds) ? frontIds : []);
  }

  isFrontSuspended(id) {
    return this.suspendedFrontIds.has(id);
  }

  setVaultMultiplierResolver(fn) {
    this.vaultMultiplierResolver = typeof fn === 'function' ? fn : null;
  }

  getDefinitions() {
    return Object.values(EMPIRE_FRONTS);
  }

  getDefinition(id) {
    return EMPIRE_FRONTS[id] || null;
  }

  getFrontState(id) {
    return this.fronts[id] || null;
  }

  ownsFront(id) {
    return Boolean(this.fronts[id]?.owned);
  }

  getOwnedCount() {
    return Object.values(this.fronts).filter((f) => f.owned).length;
  }

  getDailyIncome(id) {
    const def = this.getDefinition(id);
    const st = this.fronts[id];
    if (!def || !st || !st.owned) return 0;
    if (this.suspendedFrontIds.has(id)) return 0;
    const mult = def.upgradeMultipliers[Math.max(0, Math.min(def.maxTier - 1, st.tier - 1))] || 1;
    const factionMult = this.vaultMultiplierResolver ? (Number(this.vaultMultiplierResolver(id)) || 1) : 1;
    return Math.round(def.baseIncome * mult * factionMult);
  }

  getTotalDailyIncome() {
    let sum = 0;
    for (const id of Object.keys(EMPIRE_FRONTS)) {
      sum += this.getDailyIncome(id);
    }
    return sum;
  }

  getTotalVaultCash() {
    let sum = 0;
    for (const st of Object.values(this.fronts)) {
      if (st.owned) sum += Math.round(st.vaultCash || 0);
    }
    return sum;
  }

  buyFront(id) {
    const def = this.getDefinition(id);
    const st = this.fronts[id];
    if (!def || !st) return { success: false, reason: 'not_found' };
    if (st.owned) return { success: false, reason: 'already_owned' };
    if (this.economy && !this.economy.spendCash(def.cost, `empire:buy:${id}`)) {
      return { success: false, reason: 'insufficient_funds', cost: def.cost };
    }
    st.owned = true;
    st.tier = 1;
    st.vaultCash = Math.round(def.baseIncome * 0.5);
    eventBus.emit('empire:purchased', { id, name: def.name, cost: def.cost });
    return { success: true, cost: def.cost, front: def };
  }

  getNextUpgradeCost(id) {
    const def = this.getDefinition(id);
    const st = this.fronts[id];
    if (!def || !st || !st.owned || st.tier >= def.maxTier) return null;
    return def.upgradeCosts[st.tier] || null;
  }

  upgradeFront(id, { freeFromMission = false, grantRewardCash = true } = {}) {
    const def = this.getDefinition(id);
    const st = this.fronts[id];
    if (!def || !st) return { success: false, reason: 'not_found' };
    if (!st.owned) return { success: false, reason: 'not_owned' };
    if (st.tier >= def.maxTier) return { success: false, reason: 'max_tier' };
    const nextTier = st.tier + 1;
    const cost = freeFromMission ? 0 : (def.upgradeCosts[st.tier] || 0);
    if (cost > 0 && this.economy && !this.economy.spendCash(cost, `empire:upgrade:${id}:t${nextTier}`)) {
      return { success: false, reason: 'insufficient_funds', cost };
    }
    st.tier = nextTier;
    const missionDef = def.assetMissions.find((m) => m.tier === nextTier);
    if (missionDef && !st.completedAssetMissions.includes(missionDef.title)) {
      st.completedAssetMissions.push(missionDef.title);
      if (freeFromMission && grantRewardCash && this.economy && missionDef.reward > 0) {
        this.economy.addCash(missionDef.reward, `empire:mission:${id}:t${nextTier}`);
      }
    }
    eventBus.emit('empire:upgraded', { id, tier: st.tier, dailyIncome: this.getDailyIncome(id) });
    return { success: true, tier: st.tier, cost, dailyIncome: this.getDailyIncome(id) };
  }

  advanceDay(days = 1) {
    const steps = Math.max(0, Math.floor(Number(days) || 0));
    if (steps <= 0) return { accrued: 0 };
    this.daysElapsed += steps;
    let totalAccrued = 0;
    for (const def of Object.values(EMPIRE_FRONTS)) {
      const st = this.fronts[def.id];
      if (!st || !st.owned) continue;
      const cap = Math.round(def.vaultCapacity * (1 + (st.tier - 1) * 0.45));
      const gain = this.getDailyIncome(def.id) * steps;
      const before = st.vaultCash;
      st.vaultCash = Math.min(cap, st.vaultCash + gain);
      totalAccrued += Math.max(0, st.vaultCash - before);
    }
    if (totalAccrued > 0) {
      eventBus.emit('empire:incomeAccrued', { accrued: totalAccrued, totalVault: this.getTotalVaultCash() });
    }
    return { accrued: totalAccrued, totalVault: this.getTotalVaultCash() };
  }

  collectVault(id) {
    const def = this.getDefinition(id);
    const st = this.fronts[id];
    if (!def || !st || !st.owned) return { success: false, amount: 0 };
    const amt = Math.round(st.vaultCash || 0);
    if (amt <= 0) return { success: false, amount: 0, reason: 'empty' };
    st.vaultCash = 0;
    st.totalCollected += amt;
    if (this.economy) {
      this.economy.addCash(amt, `empire:collect:${id}`);
    }
    eventBus.emit('empire:collected', { id, amount: amt });
    return { success: true, amount: amt };
  }

  collectAllVaults() {
    let total = 0;
    for (const id of Object.keys(EMPIRE_FRONTS)) {
      const res = this.collectVault(id);
      if (res.success) total += res.amount;
    }
    return { success: total > 0, amount: total };
  }

  getSummary() {
    return Object.values(EMPIRE_FRONTS).map((def) => {
      const st = this.fronts[def.id];
      const cap = Math.round(def.vaultCapacity * (1 + (st.tier - 1) * 0.45));
      const nextMission = def.assetMissions.find((m) => m.tier === st.tier + 1) || null;
      return {
        ...def,
        owned: st.owned,
        tier: st.tier,
        vaultCash: Math.round(st.vaultCash || 0),
        vaultCap: cap,
        dailyIncome: this.getDailyIncome(def.id),
        nextUpgradeCost: this.getNextUpgradeCost(def.id),
        nextAssetMission: nextMission,
        totalCollected: st.totalCollected || 0,
        suspended: this.suspendedFrontIds.has(def.id),
      };
    });
  }

  toSaveData() {
    const out = {};
    for (const [id, st] of Object.entries(this.fronts)) {
      out[id] = {
        owned: Boolean(st.owned),
        tier: Math.max(1, Math.min(3, Math.floor(st.tier || 1))),
        vaultCash: Math.max(0, Math.round(st.vaultCash || 0)),
        totalCollected: Math.max(0, Math.round(st.totalCollected || 0)),
        completedAssetMissions: Array.isArray(st.completedAssetMissions) ? [...st.completedAssetMissions] : [],
      };
    }
    return {
      fronts: out,
      daysElapsed: this.daysElapsed,
    };
  }

  fromSaveData(data) {
    if (!data || typeof data !== 'object') return;
    if (Number.isFinite(data.daysElapsed)) {
      this.daysElapsed = Math.max(0, Math.floor(data.daysElapsed));
    }
    const saved = data.fronts;
    if (saved && typeof saved === 'object') {
      for (const def of Object.values(EMPIRE_FRONTS)) {
        const rec = saved[def.id];
        if (!rec || typeof rec !== 'object') continue;
        this.fronts[def.id] = {
          owned: Boolean(rec.owned),
          tier: Math.max(1, Math.min(def.maxTier, Math.floor(rec.tier || 1))),
          vaultCash: Math.max(0, Math.round(Number(rec.vaultCash) || 0)),
          totalCollected: Math.max(0, Math.round(Number(rec.totalCollected) || 0)),
          completedAssetMissions: Array.isArray(rec.completedAssetMissions)
            ? rec.completedAssetMissions.filter((x) => typeof x === 'string')
            : [],
        };
      }
    }
  }
}
