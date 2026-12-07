export const missions = {
  'mission.marina-relay': import('./marina-relay.js').then(m => m.marinaRelay),
  'mission.coastal-courier': import('./coastal-courier.js').then(m => m.coastalCourier),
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
