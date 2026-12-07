export const missions = {
  'mission.marina-relay': import('./marina-relay.js').then(m => m.marinaRelay),
  'mission.coastal-courier': import('./coastal-courier.js').then(m => m.coastalCourier),
  'mission.downtown-collect': import('./downtown-collect.js').then(m => m.downtownCollect),
  'mission.harbor-deliver': import('./harbor-deliver.js').then(m => m.harborDeliver),
  'mission.escort-protect': import('./escort-protect.js').then(m => m.escortProtect),
  'mission.city-race': import('./city-race.js').then(m => m.cityRace),
  'mission.heat-escape': import('./heat-escape.js').then(m => m.heatEscape),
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

export function getUnlockedMissions(completed) {
  const unlocked = [];
  for (const [id, loader] of Object.entries(missions)) {
    // Can't await in sync; caller should use getMission for each
    unlocked.push(id);
  }
  return unlocked;
}

export async function isMissionUnlocked(id, completedMissions) {
  const def = await getMission(id);
  if (!def) return false;
  const prereqs = def.prerequisites || [];
  return prereqs.every(p => completedMissions.includes(p));
}
