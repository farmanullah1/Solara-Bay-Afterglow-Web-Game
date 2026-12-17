const VALID_MISSION_OBJECTIVE_TYPES = new Set([
  'reach',
  'follow',
  'collect',
  'deliver',
  'protect',
  'race',
  'escape',
  'search',
  'interact',
  'use-vehicle',
  'survive',
  'timed-challenge',
  'destroy-target',
  'assassinate',
  'pickup',
]);

const VALID_ACTIVITY_TYPES = new Set([
  'street-race',
  'time-trial',
  'courier',
  'taxi',
  'cargo',
  'hidden-find',
  'regatta',
  'sky-rings',
  'assassination',
  'smuggling',
]);

const VALID_PICKUP_KINDS = new Set(['health', 'armor', 'ammo', 'cash']);

function isFinitePos3(arr) {
  return Array.isArray(arr)
    && arr.length >= 3
    && Number.isFinite(Number(arr[0]))
    && Number.isFinite(Number(arr[1]))
    && Number.isFinite(Number(arr[2]));
}

function sanitizePos3(arr, fallback = [0, 0, 0]) {
  if (!isFinitePos3(arr)) return [...fallback];
  return [
    Math.max(-250, Math.min(250, Number(arr[0]))),
    Math.max(-20, Math.min(120, Number(arr[1]))),
    Math.max(-250, Math.min(250, Number(arr[2]))),
  ];
}

function cleanStr(val, maxLen = 120, fallback = '') {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function clampFinite(val, min, max, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

export function validateMissionDefinition(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, sanitized: null, errors: ['Mission definition must be an object'] };
  }

  const id = cleanStr(raw.id, 64);
  if (!id) errors.push('Missing mission id');
  const title = cleanStr(raw.title, 80);
  if (!title) errors.push('Missing mission title');
  if (!isFinitePos3(raw.contactPosition)) errors.push('Invalid contactPosition');

  const rawObjectives = Array.isArray(raw.objectives) ? raw.objectives : [];
  if (rawObjectives.length === 0) errors.push('Mission must declare at least one objective');

  const objectives = [];
  for (let i = 0; i < rawObjectives.length; i++) {
    const o = rawObjectives[i];
    if (!o || typeof o !== 'object') {
      errors.push(`Objective[${i}] is invalid`);
      continue;
    }
    const objId = cleanStr(o.id, 64, `obj.${i + 1}`);
    const type = VALID_MISSION_OBJECTIVE_TYPES.has(o.type) ? o.type : null;
    if (!type) {
      errors.push(`Objective[${i}] unsupported type: ${String(o.type)}`);
      continue;
    }
    if (!isFinitePos3(o.position)) {
      errors.push(`Objective[${i}] invalid position`);
      continue;
    }
    objectives.push({
      id: objId,
      type,
      targetId: cleanStr(o.targetId, 64, ''),
      label: cleanStr(o.label, 120, ''),
      position: sanitizePos3(o.position),
      radius: clampFinite(o.radius, 1.5, 40, 5.2),
      duration: o.duration !== undefined ? clampFinite(o.duration, 1, 600, 15) : undefined,
      requiredVehicleId: cleanStr(o.requiredVehicleId, 64, '') || undefined,
      targetVehicleId: cleanStr(o.targetVehicleId, 64, '') || undefined,
      targetHp: o.targetHp !== undefined ? clampFinite(o.targetHp, 20, 5000, 200) : undefined,
      enemyCount: o.enemyCount !== undefined ? clampFinite(o.enemyCount, 0, 24, 0) : undefined,
      optional: Boolean(o.optional),
      bonusCash: clampFinite(o.bonusCash, 0, 50000, 0),
    });
  }

  const prerequisites = Array.isArray(raw.prerequisites)
    ? raw.prerequisites.map((p) => cleanStr(p, 64)).filter(Boolean)
    : [];

  const preconditions = {};
  if (raw.preconditions && typeof raw.preconditions === 'object') {
    const pc = raw.preconditions;
    if (Array.isArray(pc.storyFlags)) {
      preconditions.storyFlags = pc.storyFlags.map((s) => cleanStr(s, 64)).filter(Boolean);
    }
    if (pc.minReputation && typeof pc.minReputation === 'object') {
      preconditions.minReputation = {};
      for (const [k, v] of Object.entries(pc.minReputation)) {
        const fk = cleanStr(k, 64);
        if (fk) preconditions.minReputation[fk] = clampFinite(v, -100, 100, 0);
      }
    }
    if (typeof pc.requiredDistrict === 'string' && pc.requiredDistrict.trim()) {
      preconditions.requiredDistrict = cleanStr(pc.requiredDistrict, 64);
    }
    if (typeof pc.ownedVehicle === 'string' && pc.ownedVehicle.trim()) {
      preconditions.ownedVehicle = cleanStr(pc.ownedVehicle, 64);
    }
    if (Array.isArray(pc.timeRange) && pc.timeRange.length === 2) {
      preconditions.timeRange = [
        clampFinite(pc.timeRange[0], 0, 24, 0),
        clampFinite(pc.timeRange[1], 0, 24, 24),
      ];
    }
  }

  const rewards = {
    cash: clampFinite(raw.rewards?.cash ?? raw.reward, 0, 1000000, 0),
    reputation: clampFinite(raw.rewards?.reputation, 0, 100, 0),
    factionId: cleanStr(raw.rewards?.factionId, 64, 'faction.street-racers'),
    unlocks: Array.isArray(raw.rewards?.unlocks)
      ? raw.rewards.unlocks.map((u) => cleanStr(u, 64)).filter(Boolean)
      : [],
    unlockDistricts: Array.isArray(raw.rewards?.unlockDistricts)
      ? raw.rewards.unlockDistricts.map((d) => cleanStr(d, 64)).filter(Boolean)
      : [],
    grantStoryFlags: Array.isArray(raw.rewards?.grantStoryFlags)
      ? raw.rewards.grantStoryFlags.map((f) => cleanStr(f, 64)).filter(Boolean)
      : [],
  };

  if (errors.length > 0) {
    return { valid: false, sanitized: null, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      ...raw,
      id,
      title,
      contactId: cleanStr(raw.contactId, 64, 'character.tessa-ward'),
      districtId: cleanStr(raw.districtId, 64, 'district.marina-crescent'),
      contactPosition: sanitizePos3(raw.contactPosition),
      prerequisites,
      preconditions,
      timeLimitSeconds: clampFinite(raw.timeLimitSeconds, 0, 3600, 120),
      objectives,
      rewards,
      failConditions: Array.isArray(raw.failConditions)
        ? raw.failConditions.map((f) => cleanStr(f, 48)).filter(Boolean)
        : ['timer-expired', 'player-arrested', 'player-dead'],
      heatOnStart: clampFinite(raw.heatOnStart, 0, 5, 0),
      retry: {
        allow: raw.retry?.allow !== false,
        checkpointRestart: Boolean(raw.retry?.checkpointRestart),
      },
      introCopy: cleanStr(raw.introCopy, 280, ''),
      completionCopy: cleanStr(raw.completionCopy, 280, ''),
    },
  };
}

export function validateActivityDefinition(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, sanitized: null, errors: ['Activity must be an object'] };
  }
  const id = cleanStr(raw.id, 64);
  const title = cleanStr(raw.title, 80);
  const type = VALID_ACTIVITY_TYPES.has(raw.type) ? raw.type : null;
  if (!id) errors.push('Missing activity id');
  if (!title) errors.push('Missing activity title');
  if (!type) errors.push(`Unsupported activity type: ${String(raw.type)}`);
  if (!isFinitePos3(raw.startPos)) errors.push('Invalid startPos');

  const checkpoints = Array.isArray(raw.checkpoints)
    ? raw.checkpoints.filter(isFinitePos3).map((p) => sanitizePos3(p))
    : [];
  if (type !== 'hidden-find' && checkpoints.length === 0) {
    errors.push('Activity requires checkpoints');
  }
  if (errors.length > 0) {
    return { valid: false, sanitized: null, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      id,
      title,
      type,
      district: cleanStr(raw.district, 64, 'MARINA CRESCENT'),
      description: cleanStr(raw.description, 260, ''),
      briefing: cleanStr(raw.briefing, 260, ''),
      startPos: sanitizePos3(raw.startPos),
      checkpoints,
      triggerRadius: clampFinite(raw.triggerRadius, 2, 20, 6),
      timeLimitSeconds: clampFinite(raw.timeLimitSeconds, 10, 600, 75),
      rewardCash: clampFinite(raw.rewardCash, 0, 100000, 350),
      reputation: clampFinite(raw.reputation, 0, 50, 3),
      factionId: cleanStr(raw.factionId, 64, 'faction.street-racers'),
      modeHint: cleanStr(raw.modeHint, 32, 'any'),
      parTimeSeconds: clampFinite(raw.parTimeSeconds, 5, 600, 45),
    },
  };
}

export function validatePickupDefinition(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, sanitized: null, errors: ['Pickup must be an object'] };
  }
  const id = cleanStr(raw.id, 64);
  const kind = VALID_PICKUP_KINDS.has(raw.kind) ? raw.kind : null;
  if (!id) errors.push('Missing pickup id');
  if (!kind) errors.push(`Invalid pickup kind: ${String(raw.kind)}`);
  if (!isFinitePos3(raw.position)) errors.push('Invalid pickup position');
  const rawAmt = Number(raw.amount);
  if (!Number.isFinite(rawAmt) || rawAmt <= 0) errors.push('Pickup amount must be positive');
  const amount = clampFinite(rawAmt, 1, 50000, 1);
  if (errors.length > 0) {
    return { valid: false, sanitized: null, errors };
  }
  return {
    valid: true,
    errors: [],
    sanitized: {
      id,
      kind,
      label: cleanStr(raw.label, 64, kind.toUpperCase()),
      position: sanitizePos3(raw.position),
      amount,
      respawnSeconds: clampFinite(raw.respawnSeconds, 0, 600, kind === 'cash' ? 0 : 45),
      oneTime: raw.oneTime !== undefined ? Boolean(raw.oneTime) : kind === 'cash',
      weaponId: cleanStr(raw.weaponId, 64, '') || undefined,
    },
  };
}

export function validateShopCatalog(catalog) {
  const errors = [];
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) {
    return { valid: false, errors: ['Shop catalog must be an object'] };
  }
  if (catalog.vehiclePrices && typeof catalog.vehiclePrices === 'object') {
    for (const [id, price] of Object.entries(catalog.vehiclePrices)) {
      if (!Number.isFinite(Number(price)) || Number(price) < 0) {
        errors.push(`Invalid vehicle price for ${id}`);
      }
    }
  } else {
    errors.push('Missing vehiclePrices');
  }
  if (Array.isArray(catalog.foodItems)) {
    for (let i = 0; i < catalog.foodItems.length; i++) {
      const f = catalog.foodItems[i];
      if (!f || typeof f.id !== 'string' || !Number.isFinite(Number(f.cost)) || f.cost < 0 || !Number.isFinite(Number(f.heal)) || f.heal < 0) {
        errors.push(`Invalid foodItems[${i}]`);
      }
    }
  }
  if (catalog.safehouses && typeof catalog.safehouses === 'object') {
    for (const [id, sh] of Object.entries(catalog.safehouses)) {
      if (!sh || !Number.isFinite(Number(sh.cost)) || sh.cost < 0 || !isFinitePos3(sh.position)) {
        errors.push(`Invalid safehouse ${id}`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}
