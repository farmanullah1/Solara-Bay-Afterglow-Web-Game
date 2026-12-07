export const equipmentCatalog = {
  // Weapons - data-driven melee equipment definitions
  weapons: {
    'weapon.bare-hands': {
      id: 'weapon.bare-hands',
      name: 'Bare Hands',
      type: 'melee',
      damage: 20,
      range: 2.2,
      attackSpeed: 0.8, // seconds between attacks
      knockback: 1.5,
      owned: true,
      equipped: true,
      description: 'Fists. Always available.',
    },
    'weapon.crowbar': {
      id: 'weapon.crowbar',
      name: 'Crowbar',
      type: 'melee',
      damage: 45,
      range: 2.6,
      attackSpeed: 1.1,
      knockback: 2.5,
      owned: false,
      equipped: false,
      cost: 350,
      description: 'Heavy metal crowbar. More damage and reach.',
    },
    'weapon.baseball-bat': {
      id: 'weapon.baseball-bat',
      name: 'Baseball Bat',
      type: 'melee',
      damage: 55,
      range: 3.0,
      attackSpeed: 1.3,
      knockback: 3.0,
      owned: false,
      equipped: false,
      cost: 600,
      description: 'Wooden bat. High damage, slower swings.',
    },
    'weapon.service-pistol': {
      id: 'weapon.service-pistol',
      name: 'Service Pistol',
      type: 'ranged',
      damage: 35,
      range: 34,
      attackSpeed: 0.38,
      knockback: 1.2,
      magSize: 12,
      ammoInMag: 12,
      reserveAmmo: 48,
      reloadTime: 1.4,
      owned: false,
      equipped: false,
      cost: 1200,
      description: '9mm semi-auto sidearm. Long-range stopping power.',
    },
  },

  // Target health definitions
  targetHealth: {
    pedestrian: 60,
    police: 100,
    player: 100,
  },

  // Combat tuning
  combat: {
    playerInvulnerabilityAfterHit: 1.5, // seconds
    playerHealthRegenRate: 2, // health per second when not in combat
    playerHealthRegenDelay: 5, // seconds after taking damage before regen starts
    pedestrianFleeOnHit: true,
    policeRetaliateOnHit: true,
    wantedOnAssault: 0.15, // heat added per assault
  },
};

export function getEquipmentCatalog() {
  return equipmentCatalog;
}

export function getWeapon(weaponId) {
  return equipmentCatalog.weapons[weaponId] || equipmentCatalog.weapons['weapon.bare-hands'];
}

export function getTargetHealth(targetType) {
  return equipmentCatalog.targetHealth[targetType] || 60;
}
