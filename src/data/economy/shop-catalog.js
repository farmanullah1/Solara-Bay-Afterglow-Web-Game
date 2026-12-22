export const shopCatalog = {
  // Vehicle purchase prices (cash required to buy)
  vehiclePrices: {
    'vehicle.coupe': 0,        // Starter vehicle, already owned
    'vehicle.sedan': 4500,
    'vehicle.sport': 9500,
    'vehicle.muscle': 6200,
    'vehicle.motorcycle': 3600,
    'vehicle.compact': 3200,
    'vehicle.golf-cart': 2100,
    'vehicle.van': 6800,
    'vehicle.flatbed': 8400,
  },

  // Vehicle upgrade tiers: handling, engine, brakes, suspension
  vehicleUpgrades: {
    'vehicle.coupe': {
      engine:   [{ level: 1, cost: 800,  maxSpeedBonus: 4,  accelerationBonus: 3 }, { level: 2, cost: 1500, maxSpeedBonus: 7,  accelerationBonus: 5 }],
      brakes:   [{ level: 1, cost: 500,  brakeForceBonus: 1.0 }, { level: 2, cost: 900,  brakeForceBonus: 1.8 }],
      suspension: [{ level: 1, cost: 600, steerMultBonus: 0.15 }, { level: 2, cost: 1100, steerMultBonus: 0.28 }],
    },
    'vehicle.sedan': {
      engine:   [{ level: 1, cost: 700,  maxSpeedBonus: 3,  accelerationBonus: 2 }, { level: 2, cost: 1300, maxSpeedBonus: 5,  accelerationBonus: 4 }],
      brakes:   [{ level: 1, cost: 450,  brakeForceBonus: 0.9 }, { level: 2, cost: 800,  brakeForceBonus: 1.6 }],
      suspension: [{ level: 1, cost: 550, steerMultBonus: 0.12 }, { level: 2, cost: 950,  steerMultBonus: 0.22 }],
    },
    'vehicle.sport': {
      engine:   [{ level: 1, cost: 1200, maxSpeedBonus: 5,  accelerationBonus: 4 }, { level: 2, cost: 2200, maxSpeedBonus: 9,  accelerationBonus: 7 }],
      brakes:   [{ level: 1, cost: 750,  brakeForceBonus: 1.2 }, { level: 2, cost: 1350, brakeForceBonus: 2.1 }],
      suspension: [{ level: 1, cost: 900, steerMultBonus: 0.16 }, { level: 2, cost: 1600, steerMultBonus: 0.30 }],
    },
    'vehicle.motorcycle': {
      engine:   [{ level: 1, cost: 650,  maxSpeedBonus: 4,  accelerationBonus: 3 }, { level: 2, cost: 1250, maxSpeedBonus: 7,  accelerationBonus: 6 }],
      brakes:   [{ level: 1, cost: 420,  brakeForceBonus: 1.0 }, { level: 2, cost: 780,  brakeForceBonus: 1.8 }],
      suspension: [{ level: 1, cost: 520, steerMultBonus: 0.14 }, { level: 2, cost: 980,  steerMultBonus: 0.26 }],
    },
    'vehicle.compact': {
      engine:   [{ level: 1, cost: 600,  maxSpeedBonus: 2,  accelerationBonus: 2 }, { level: 2, cost: 1100, maxSpeedBonus: 4,  accelerationBonus: 3 }],
      brakes:   [{ level: 1, cost: 400,  brakeForceBonus: 0.8 }, { level: 2, cost: 700,  brakeForceBonus: 1.4 }],
      suspension: [{ level: 1, cost: 500, steerMultBonus: 0.10 }, { level: 2, cost: 850,  steerMultBonus: 0.20 }],
    },
    'vehicle.van': {
      engine:   [{ level: 1, cost: 900,  maxSpeedBonus: 2,  accelerationBonus: 1 }, { level: 2, cost: 1700, maxSpeedBonus: 3,  accelerationBonus: 2 }],
      brakes:   [{ level: 1, cost: 600,  brakeForceBonus: 1.2 }, { level: 2, cost: 1000, brakeForceBonus: 2.0 }],
      suspension: [{ level: 1, cost: 700, steerMultBonus: 0.10 }, { level: 2, cost: 1200, steerMultBonus: 0.18 }],
    },
    'vehicle.muscle': {
      engine:   [{ level: 1, cost: 950,  maxSpeedBonus: 4,  accelerationBonus: 3 }, { level: 2, cost: 1850, maxSpeedBonus: 8,  accelerationBonus: 6 }],
      brakes:   [{ level: 1, cost: 600,  brakeForceBonus: 1.1 }, { level: 2, cost: 1100, brakeForceBonus: 1.9 }],
      suspension: [{ level: 1, cost: 700, steerMultBonus: 0.14 }, { level: 2, cost: 1300, steerMultBonus: 0.26 }],
    },
    'vehicle.golf-cart': {
      engine:   [{ level: 1, cost: 400,  maxSpeedBonus: 3,  accelerationBonus: 3 }, { level: 2, cost: 850,  maxSpeedBonus: 6,  accelerationBonus: 5 }],
      brakes:   [{ level: 1, cost: 300,  brakeForceBonus: 0.8 }, { level: 2, cost: 550,  brakeForceBonus: 1.4 }],
      suspension: [{ level: 1, cost: 350, steerMultBonus: 0.15 }, { level: 2, cost: 650,  steerMultBonus: 0.25 }],
    },
    'vehicle.flatbed': {
      engine:   [{ level: 1, cost: 1100, maxSpeedBonus: 3,  accelerationBonus: 2 }, { level: 2, cost: 2000, maxSpeedBonus: 5,  accelerationBonus: 4 }],
      brakes:   [{ level: 1, cost: 700,  brakeForceBonus: 1.3 }, { level: 2, cost: 1250, brakeForceBonus: 2.2 }],
      suspension: [{ level: 1, cost: 800, steerMultBonus: 0.10 }, { level: 2, cost: 1400, steerMultBonus: 0.18 }],
    },
  },

  // Paint colors available for purchase
  paintColors: {
    'vehicle.coupe': [
      { id: 'red',    name: 'Crimson',  color: 0xd94d45, cost: 0,   owned: true },
      { id: 'blue',   name: 'Midnight', color: 0x263c60, cost: 900, owned: false },
      { id: 'white',  name: 'Pearl',    color: 0xf5f5f0, cost: 1200, owned: false },
      { id: 'black',  name: 'Obsidian', color: 0x1a1a1a, cost: 1500, owned: false },
    ],
    'vehicle.sedan': [
      { id: 'blue',   name: 'Steel',    color: 0x7396a6, cost: 0,   owned: true },
      { id: 'white',  name: 'Alpine',   color: 0xf5f5f0, cost: 800, owned: false },
      { id: 'black',  name: 'Coal',     color: 0x1a1a1a, cost: 1100, owned: false },
      { id: 'red',    name: 'Ruby',     color: 0xd94d45, cost: 1000, owned: false },
    ],
    'vehicle.sport': [
      { id: 'coral',  name: 'Flamingo', color: 0xff5f8f, cost: 0,    owned: true },
      { id: 'violet', name: 'Afterglow',color: 0x8f6bff, cost: 1200, owned: false },
      { id: 'amber',  name: 'Sunset',   color: 0xffb347, cost: 1400, owned: false },
      { id: 'pearl',  name: 'Ivory',    color: 0xf5f5f0, cost: 1600, owned: false },
    ],
    'vehicle.motorcycle': [
      { id: 'teal',   name: 'Lagoon',   color: 0x3ecfb2, cost: 0,    owned: true },
      { id: 'coral',  name: 'Coral',    color: 0xff6b6b, cost: 650,  owned: false },
      { id: 'violet', name: 'Dusk',     color: 0x8f6bff, cost: 800,  owned: false },
      { id: 'black',  name: 'Carbon',   color: 0x1d232b, cost: 950,  owned: false },
    ],
    'vehicle.compact': [
      { id: 'yellow', name: 'Sunset',   color: 0xc6a16b, cost: 0,   owned: true },
      { id: 'white',  name: 'Cream',    color: 0xf5f5f0, cost: 700, owned: false },
      { id: 'red',    name: 'Berry',    color: 0xd94d45, cost: 900, owned: false },
      { id: 'blue',   name: 'Navy',     color: 0x263c60, cost: 1000, owned: false },
    ],
    'vehicle.van': [
      { id: 'gray',   name: 'Dock',     color: 0x5f6f87, cost: 0,   owned: true },
      { id: 'white',  name: 'Fleet',    color: 0xf5f5f0, cost: 600, owned: false },
      { id: 'black',  name: 'Charcoal', color: 0x1a1a1a, cost: 900, owned: false },
      { id: 'red',    name: 'Brick',    color: 0xd94d45, cost: 800, owned: false },
    ],
    'vehicle.muscle': [
      { id: 'tangerine', name: 'Sunset', color: 0xff6b35, cost: 0, owned: true },
      { id: 'violet',    name: 'Miami',  color: 0xa855f7, cost: 950, owned: false },
      { id: 'black',     name: 'Bandit', color: 0x14171f, cost: 1200, owned: false },
      { id: 'cyan',      name: 'Lagoon', color: 0x00d9ff, cost: 1100, owned: false },
    ],
    'vehicle.golf-cart': [
      { id: 'cream',  name: 'Resort',   color: 0xf4efe0, cost: 0, owned: true },
      { id: 'pink',   name: 'Flamingo', color: 0xff7fa8, cost: 450, owned: false },
      { id: 'teal',   name: 'Bayou',    color: 0x3ecfb2, cost: 500, owned: false },
    ],
    'vehicle.flatbed': [
      { id: 'steel',  name: 'Syndicate', color: 0x3b4d63, cost: 0, owned: true },
      { id: 'amber',  name: 'Hazard',    color: 0xf59e0b, cost: 950, owned: false },
      { id: 'black',  name: 'Stealth',   color: 0x181c24, cost: 1250, owned: false },
    ],
  },

  // Safehouse properties available for purchase
  safehouses: {
    'safehouse.marina-loft': {
      id: 'safehouse.marina-loft',
      name: 'Ocean Mirage Loft',
      position: [-110, 0, 30],
      cost: 5000,
      description: 'Waterfront loft above the marina shops. Quick access to the docks.',
      unlocks: ['save.anywhere'],
    },
    'safehouse.town-apartment': {
      id: 'safehouse.town-apartment',
      name: 'Town Apartment',
      position: [60, 0, -80],
      cost: 7500,
      description: 'Civic plaza apartment near the heart of downtown.',
      unlocks: ['save.anywhere', 'fast.travel'],
    },
    'safehouse.heights-penthouse': {
      id: 'safehouse.heights-penthouse',
      name: 'Heights Penthouse',
      position: [110, 0, 60],
      cost: 15000,
      description: 'High-rise penthouse overlooking Neon Heights. Premium save point.',
      unlocks: ['save.anywhere', 'fast.travel', 'vehicle.storage'],
    },
    'safehouse.coral-villa': {
      id: 'safehouse.coral-villa',
      name: 'Coral Keys Stilt Villa',
      position: [-196, 1.8, 36],
      cost: 11000,
      description: 'Timber stilt villa on Pelican Sandbar with a private eastern boat slip.',
      unlocks: ['save.anywhere', 'fast.travel', 'boat.slip'],
    },
  },

  // Food, drinks & medical supplies
  foodItems: [
    { id: 'food.espresso', name: 'Cuban Espresso', cost: 25, heal: 20, stamina: 25, description: 'Quick pick-me-up at the Marina counter (+20 Health, +25 Stamina).' },
    { id: 'food.coastal-taco', name: 'Mirage Fish Taco', cost: 55, heal: 40, stamina: 15, description: 'Fresh boardwalk grill plate (+40 Health).' },
    { id: 'food.medkit', name: 'Clinic Field Kit', cost: 140, heal: 80, stamina: 0, description: 'Medical trauma dressing (+80 Health).' },
    { id: 'food.full-checkup', name: 'Mirage Clinic Checkup', cost: 220, heal: 100, stamina: 100, description: 'Full recovery service (+100 Health & Stamina).' },
  ],

  // Reputation factions
  factions: {
    'faction.dockworkers': { name: 'Dock Workers', reputation: 0, max: 100 },
    'faction.city-council': { name: 'City Council', reputation: 0, max: 100 },
    'faction.street-racers': { name: 'Street Racers', reputation: 0, max: 100 },
  },
};

export function getShopCatalog() {
  return shopCatalog;
}

export function getFoodItems() {
  return shopCatalog.foodItems || [];
}

export function getFoodItem(itemId) {
  return (shopCatalog.foodItems || []).find(f => f.id === itemId) || null;
}

export function getVehiclePrice(vehicleId) {
  return shopCatalog.vehiclePrices[vehicleId] || 0;
}

export function getVehicleUpgrade(vehicleId, upgradeType, level) {
  const upgrades = shopCatalog.vehicleUpgrades[vehicleId];
  if (!upgrades) return null;
  const typeUpgrades = upgrades[upgradeType];
  if (!typeUpgrades) return null;
  return typeUpgrades.find(u => u.level === level) || null;
}

export function getPaintColor(vehicleId, paintId) {
  const colors = shopCatalog.paintColors[vehicleId];
  if (!colors) return null;
  return colors.find(c => c.id === paintId) || null;
}

export function getSafehouse(safehouseId) {
  return shopCatalog.safehouses[safehouseId] || null;
}

export function getSafehouses() {
  return shopCatalog.safehouses;
}

export function getFaction(factionId) {
  return shopCatalog.factions[factionId] || null;
}

export function getFactions() {
  return shopCatalog.factions;
}
