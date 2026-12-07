export const harborDeliver = {
  id: 'mission.harbor-deliver',
  title: 'Harbor Drop-off',
  contactId: 'character.rhea-solis',
  districtId: 'district.marina-crescent',
  contactPosition: [-95, 0, -70],
  prerequisites: ['mission.downtown-collect'],
  timeLimitSeconds: 120,
  objectives: [
    { id: 'obj.pickup', type: 'collect', targetId: 'crate.harbor-01', position: [-110, 0, 20], optional: false },
    { id: 'obj.deliver', type: 'deliver', targetId: 'crate.harbor-01', position: [-85, 0, -85], optional: false },
  ],
  rewards: { cash: 1400, reputation: 6, unlocks: ['mission.escort-protect'] },
  failConditions: ['timer-expired', 'player-arrested'],
  heatOnStart: 0,
  retry: { allow: true, checkpointRestart: true },
  introCopy: 'Rhea needs a crate delivered to the south docks. Pick it up, then drop it off.',
  completionCopy: 'Crate delivered safely. You earned ${cash}.',
};
