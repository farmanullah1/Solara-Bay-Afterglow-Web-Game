import { checkMissionPreconditions } from '../../gameplay/MissionSystem.js';

export const missions = {
  'mission.stolen-sunset': import('./stolen-sunset.js').then(m => m.stolenSunset),
  'mission.sals-debt': import('./sals-debt.js').then(m => m.salsDebt),
  'mission.camila-sting': import('./camila-sting.js').then(m => m.camilaSting),
  'mission.chrome-vendetta': import('./chrome-vendetta.js').then(m => m.chromeVendetta),
  'mission.kingpin-mansion': import('./kingpin-mansion.js').then(m => m.kingpinMansion),
  'mission.marina-relay': import('./marina-relay.js').then(m => m.marinaRelay),
  'mission.coastal-courier': import('./coastal-courier.js').then(m => m.coastalCourier),
  'mission.downtown-collect': import('./downtown-collect.js').then(m => m.downtownCollect),
  'mission.harbor-deliver': import('./harbor-deliver.js').then(m => m.harborDeliver),
  'mission.escort-protect': import('./escort-protect.js').then(m => m.escortProtect),
  'mission.city-race': import('./city-race.js').then(m => m.cityRace),
  'mission.heat-escape': import('./heat-escape.js').then(m => m.heatEscape),
  'mission.syndicate-showdown': import('./syndicate-showdown.js').then(m => m.syndicateShowdown),
};

export async function getMission(id) {
  const loader = missions[id];
  if (!loader) return null;
  const mod = await loader;
  return mod;
}

export function getMissionIds() {
  return Object.keys(missions);
}

export function getUnlockedMissions() {
  return Object.keys(missions);
}

export async function isMissionUnlocked(id, completedMissions = [], context = {}) {
  const def = await getMission(id);
  if (!def) return false;
  const check = checkMissionPreconditions(def, {
    completedMissions,
    ...context,
  });
  return check.unlocked;
}
