export function shouldBlockCombat(flags = {}) {
  if (!flags || typeof flags !== 'object') return false;
  return Boolean(
    flags.mapOpen
    || flags.settingsOpen
    || flags.dialogueActive
    || flags.missionCompleteOpen
    || flags.shopOpen
    || flags.safehouseTerminalOpen
    || flags.phoneOpen
    || flags.activitiesOpen
    || flags.missionBriefOpen
    || flags.miniGameActive,
  );
}
