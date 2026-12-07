export const escortProtect = {
  id: 'mission.escort-protect',
  title: 'VIP Escort',
  contactId: 'character.rhea-solis',
  districtId: 'district.marina-crescent',
  contactPosition: [-95, 0, -70],
  prerequisites: ['mission.harbor-deliver'],
  timeLimitSeconds: 100,
  objectives: [
    { id: 'obj.protect', type: 'protect', targetId: 'vip.bodyguard-01', position: [20, 0, -80], duration: 45, optional: false },
  ],
  rewards: { cash: 1800, reputation: 8, unlocks: ['mission.city-race'] },
  failConditions: ['timer-expired', 'player-arrested', 'target-lost'],
  heatOnStart: 2,
  retry: { allow: true, checkpointRestart: false },
  introCopy: 'A VIP needs safe passage through the district. Keep them close and don\'t lose them.',
  completionCopy: 'VIP delivered in one piece. You earned ${cash}.',
};
