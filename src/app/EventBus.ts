const MAX_VIOLATIONS = 40;

type FieldType = 'string' | 'number' | 'boolean' | 'object';

interface EventContract {
  required: Record<string, FieldType>;
  optional: Record<string, FieldType>;
}

interface ValidatedPayload {
  valid: boolean;
  reason: string | null;
}

interface ViolationEntry {
  ts: number;
  type: string;
  reason: string;
  payloadType: string;
}

type EventHandler = (payload: unknown) => void;

export const EVENT_CONTRACTS: Record<string, EventContract> = Object.freeze({
  'weather:changed': {
    required: { weather: 'string' },
    optional: { overcast: 'number', wetness: 'number' },
  },
  'world:districtChanged': {
    required: { district: 'string' },
    optional: { prevDistrict: 'string' },
  },
  'mission:started': {
    required: { missionId: 'string', title: 'string' },
    optional: { heatOnStart: 'number' },
  },
  'mission:completed': {
    required: { missionId: 'string', reward: 'number' },
    optional: { rank: 'string', firstClear: 'boolean' },
  },
  'mission:failed': {
    required: { missionId: 'string', reason: 'string' },
    optional: {},
  },
  'activity:started': {
    required: { activityId: 'string', title: 'string' },
    optional: {},
  },
  'activity:completed': {
    required: { activityId: 'string', payout: 'number', rank: 'string' },
    optional: { elapsed: 'number' },
  },
  'activity:failed': {
    required: { activityId: 'string', reason: 'string' },
    optional: {},
  },
  'wanted:changed': {
    required: { level: 'number', active: 'boolean' },
    optional: { reason: 'string', heat: 'number' },
  },
  'combat:playerDamaged': {
    required: { amount: 'number', health: 'number' },
    optional: { armor: 'number' },
  },
  'combat:hitmarker': {
    required: { kind: 'string', damage: 'number' },
    optional: { hitzone: 'string', critical: 'boolean' },
  },
  'combat:parry': {
    required: { staminaRefund: 'number' },
    optional: { attackerId: 'string' },
  },
  'weapon:changed': {
    required: { weaponId: 'string', name: 'string' },
    optional: { type: 'string' },
  },
  'combat:playerRespawned': {
    required: { location: 'string', fee: 'number' },
    optional: {},
  },
  'vehicle:collision': {
    required: { impact: 'number' },
    optional: { vehicleId: 'string' },
  },
  'vehicle:entered': {
    required: { vehicleId: 'string' },
    optional: { mode: 'string' },
  },
  'vehicle:exited': {
    required: { vehicleId: 'string' },
    optional: { mode: 'string' },
  },
  'economy:transaction': {
    required: { delta: 'number', balance: 'number', reason: 'string' },
    optional: { key: 'string' },
  },
  'pickup:collected': {
    required: { pickupId: 'string', kind: 'string' },
    optional: { added: 'number' },
  },
  'save:completed': {
    required: { slotId: 'string', schemaVersion: 'number' },
    optional: {},
  },
  'game:paused': {
    required: { paused: 'boolean' },
    optional: { reason: 'string' },
  },
  'journal:discovered': {
    required: { locationId: 'string', name: 'string' },
    optional: { reward: 'number', district: 'string', districtBonus: 'boolean' },
  },
  'map:fastTravel': {
    required: { safehouseId: 'string', name: 'string' },
    optional: {},
  },
  'tip:shown': {
    required: { tipId: 'string' },
    optional: {},
  },
  'combat:armorApplied': {
    required: { amount: 'number', armor: 'number' },
    optional: { cost: 'number' },
  },
  'empire:purchased': {
    required: { id: 'string', name: 'string', cost: 'number' },
    optional: {},
  },
  'empire:upgraded': {
    required: { id: 'string', tier: 'number' },
    optional: { dailyIncome: 'number' },
  },
  'empire:incomeAccrued': {
    required: { accrued: 'number' },
    optional: { totalVault: 'number' },
  },
  'empire:collected': {
    required: { id: 'string', amount: 'number' },
    optional: {},
  },
  'minigame:started': {
    required: { gameId: 'string' },
    optional: {},
  },
  'minigame:completed': {
    required: { gameId: 'string' },
    optional: { score: 'number', payout: 'number', records: 'object' },
  },
  'radio:changed': {
    required: { stationId: 'string', label: 'string' },
    optional: { frequency: 'string', segmentTitle: 'string' },
  },
  'payphone:answered': {
    required: { payphoneId: 'string', contractId: 'string' },
    optional: { district: 'string', bounty: 'number' },
  },
  'bribe:applied': {
    required: { cost: 'number', prevLevel: 'number' },
    optional: { cooldownUntil: 'number', contact: 'string' },
  },
  'plate:customized': {
    required: { vehicleId: 'string', plate: 'string' },
    optional: { cost: 'number' },
  },
  'dyno:completed': {
    required: { vehicleId: 'string', quarterMileSec: 'number', zeroSixtySec: 'number' },
    optional: { isNewRecord: 'boolean', bonus: 'number' },
  },
  'pursuit:spotlightLock': {
    required: { locked: 'boolean', level: 'number' },
    optional: { distance: 'number' },
  },
  'radio:newsFlash': {
    required: { stationId: 'string', headline: 'string' },
    optional: { trigger: 'string', frequency: 'string' },
  },
  'vehicle:styled': {
    required: { vehicleId: 'string', stripeId: 'string', underglowId: 'string' },
    optional: { cost: 'number', paintFinish: 'string', rimStyle: 'string', spoilerStyle: 'string', windowTint: 'string', hornTone: 'string' },
  },
  'weapon:customized': {
    required: { weaponId: 'string', skinId: 'string' },
    optional: { attachmentId: 'string', cost: 'number' },
  },
  'turf:raidStarted': {
    required: { frontId: 'string', frontName: 'string', factionId: 'string', wave: 'number', totalWaves: 'number' },
    optional: {},
  },
  'turf:waveAdvanced': {
    required: { frontId: 'string', wave: 'number', totalWaves: 'number', enemies: 'number' },
    optional: {},
  },
  'turf:raidWon': {
    required: { frontId: 'string', factionId: 'string', bounty: 'number', reputation: 'number' },
    optional: {},
  },
  'turf:raidLost': {
    required: { frontId: 'string', factionId: 'string', reason: 'string' },
    optional: {},
  },
  'turf:reputationChanged': {
    required: { factionId: 'string', reputation: 'number', tier: 'string', tierChanged: 'boolean' },
    optional: {},
  },
  'photo:entered': {
    required: { district: 'string' },
    optional: {},
  },
  'photo:exited': {
    required: { printCount: 'number' },
    optional: {},
  },
  'photo:captured': {
    required: { id: 'string', filterId: 'string', count: 'number' },
    optional: {},
  },
  'photo:deleted': {
    required: { id: 'string' },
    optional: {},
  },
  'streetEvent:started': {
    required: { eventId: 'string', title: 'string', reward: 'number' },
    optional: {},
  },
  'streetEvent:completed': {
    required: { eventId: 'string', title: 'string', reward: 'number' },
    optional: { turfRep: 'number' },
  },
  'streetEvent:expired': {
    required: { eventId: 'string', reason: 'string' },
    optional: {},
  },
  'pursuit:roadblock': {
    required: { active: 'boolean', count: 'number' },
    optional: { district: 'string' },
  },
  'pursuit:spikeStrip': {
    required: { hit: 'boolean' },
    optional: { durationSec: 'number' },
  },
  'character:styled': {
    required: { shadesId: 'string', hatId: 'string', hairId: 'string' },
    optional: { hairColorId: 'string', cost: 'number' },
  },
  'boat:styled': {
    required: { hullColorId: 'string', stripeStyleId: 'string' },
    optional: { stripeColorId: 'string', transomText: 'string', cost: 'number' },
  },
  'career:medalUnlocked': {
    required: { medalId: 'string', title: 'string', tier: 'string' },
    optional: {},
  },
  'spray:used': {
    required: { bayId: 'string', cost: 'number' },
    optional: { clearedHeat: 'number' },
  },
  'speedTrap:triggered': {
    required: { trapId: 'string', speedKmh: 'number', tier: 'string', reward: 'number' },
    optional: {},
  },
  'safehouse:decorated': {
    required: { neonId: 'string', loungeId: 'string' },
    optional: { showcaseVehicleId: 'string' },
  },
  'gig:completed': {
    required: { gigId: 'string', title: 'string', reward: 'number' },
    optional: { streak: 'number' },
  },
  'race:completed': {
    required: { raceId: 'string', place: 'number', reward: 'number', elapsed: 'number' },
    optional: { won: 'boolean' },
  },
  'heist:completed': {
    required: { heistId: 'string', reward: 'number', elapsed: 'number' },
    optional: { speedBonus: 'number', heatBonus: 'number' },
  },
});

function isDevEnvironment() {
  try {
    return typeof import.meta !== 'undefined' && import.meta.env ? Boolean(import.meta.env.DEV) : true;
  } catch {
    return true;
  }
}

function checkFieldType(value: unknown, expectedType: FieldType): boolean {
  if (expectedType === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (expectedType === 'string') return typeof value === 'string';
  if (expectedType === 'boolean') return typeof value === 'boolean';
  return typeof value === expectedType;
}

export class EventBus {
  private listeners: Map<string, Set<EventHandler>>;
  private strictValidation: boolean;
  private violations: ViolationEntry[];

  constructor(options: { strict?: boolean } = {}) {
    this.listeners = new Map();
    this.strictValidation = options.strict !== undefined ? Boolean(options.strict) : isDevEnvironment();
    this.violations = [];
  }

  validatePayload(type: string, payload: unknown): ValidatedPayload {
    if (typeof type !== 'string' || !type) {
      return { valid: false, reason: 'Event type must be a non-empty string' };
    }
    const contract = EVENT_CONTRACTS[type];
    if (!contract) {
      return { valid: false, reason: `Undeclared event type: ${type}` };
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { valid: false, reason: `Payload for "${type}" must be an object` };
    }
    const payloadObj = payload as Record<string, unknown>;
    for (const [key, expectedType] of Object.entries(contract.required || {})) {
      if (!Object.prototype.hasOwnProperty.call(payloadObj, key) || !checkFieldType(payloadObj[key], expectedType)) {
        return {
          valid: false,
          reason: `Event "${type}" missing or invalid required field "${key}" (expected ${expectedType})`,
        };
      }
    }
    for (const [key, expectedType] of Object.entries(contract.optional || {})) {
      const val = payloadObj[key];
      if (val !== undefined && val !== null && !checkFieldType(val, expectedType)) {
        return {
          valid: false,
          reason: `Event "${type}" invalid optional field "${key}" (expected ${expectedType})`,
        };
      }
    }
    return { valid: true, reason: null };
  }

  private _recordViolation(type: string | undefined, reason: string, payload: unknown): ViolationEntry {
    const entry: ViolationEntry = {
      ts: Date.now(),
      type: String(type || ''),
      reason,
      payloadType: payload === null ? 'null' : typeof payload,
    };
    this.violations.push(entry);
    if (this.violations.length > MAX_VIOLATIONS) {
      this.violations.splice(0, this.violations.length - MAX_VIOLATIONS);
    }
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`[EventBus Contract Violation] ${reason}`);
    }
    return entry;
  }

  on(type: string, handler: EventHandler): () => void {
    if (this.strictValidation && !EVENT_CONTRACTS[type]) {
      this._recordViolation(type, `Subscribed to undeclared event "${type}"`, null);
    }
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(handler);
    return () => this.off(type, handler);
  }

  off(type: string, handler: EventHandler): void {
    const set = this.listeners.get(type);
    if (set) set.delete(handler);
  }

  emit(type: string, payload: unknown): boolean {
    if (this.strictValidation) {
      const check = this.validatePayload(type, payload);
      if (!check.valid) {
        this._recordViolation(type, check.reason!, payload);
        return false;
      }
    }
    const set = this.listeners.get(type);
    if (!set) return true;
    for (const handler of [...set]) handler(payload);
    return true;
  }

  getViolations(): ViolationEntry[] {
    return this.violations.slice();
  }

  clearViolations(): void {
    this.violations.length = 0;
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const eventBus = new EventBus();
