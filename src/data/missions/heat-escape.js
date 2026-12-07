export const heatEscape = {
  id: 'mission.heat-escape',
  title: 'Heat Break',
  contactId: 'character.tessa-ward',
  districtId: 'district.marina-crescent',
  contactPosition: [-8, 0, 51],
  prerequisites: ['mission.city-race'],
  timeLimitSeconds: 60,
  objectives: [
    { id: 'obj.escape', type: 'escape', targetId: 'safezone.docks', position: [-110, 0, -90], duration: 45, optional: false },
  ],
  rewards: { cash: 2500, reputation: 12, unlocks: [] },
  failConditions: ['timer-expired', 'player-arrested'],
  heatOnStart: 4,
  retry: { allow: true, checkpointRestart: false },
  introCopy: 'The heat is on. Lose the cops and reach the docks before they box you in.',
  completionCopy: 'You slipped the net. You earned ${cash}.',
};
