# Gameplay System Integration and Game-Feel Specification — V4

This document defines how systems connect. It is a design contract, not proof of implementation.

## 1. Player experience loops

### 1.1 Moment loop (approximately 5–30 seconds)

Observe the world → identify an opportunity or obstacle → choose an action → receive readable feedback → regain control. Examples: choose a road gap, brake around a pedestrian, enter a nearby service, talk to a contact, react to a police search cone. Inputs must have consistent priority and feedback.

### 1.2 Short loop (approximately 2–5 minutes)

Accept an activity → travel or prepare → complete a compact objective → receive result/reward → choose what to do next. A short loop needs an explicit start, objective, success/failure state and cleanup. Avoid endlessly active missions with no completion feedback.

### 1.3 Session loop (approximately 20–60 minutes)

Explore district → take story/side activity → earn a reward/unlock → make a meaningful purchase or relationship choice → discover a new location or story lead → save. The session loop should offer multiple ways to progress without arbitrary grinding.

### 1.4 Campaign loop

Chapter objective → character/faction conflict → several mission verbs and locations → consequence → new access or altered world state → breather/free-roam opportunity. Use quiet pacing between high-intensity missions. Not every mission should be a chase or combat encounter.

## 2. Shared domain events

Use explicit typed events or equivalent well-defined system contracts. Initial event families:

- `PlayerStateChanged`: health, armour, wanted state, movement mode, equipment.
- `VehicleStateChanged`: spawned, entered, exited, damaged, repaired, stolen, owned, impounded, stored.
- `CrimeObserved`: crime type, observer ID, confidence, timestamp, location, observed vehicle descriptor.
- `WitnessReportCreated`: report ID, evidence summary, reporting delay and confidence.
- `PoliceResponseChanged`: search, pursuit, roadblock, arrest attempt, lost visual, cooldown.
- `MissionStateChanged`: started, objective completed, checkpoint, failed, interrupted, recovered, completed.
- `WorldInteractionCompleted`: stable interaction ID, object ID, action and result.
- `EconomyTransactionCommitted`: transaction ID, source/sink, amount, currency, reason and reward-once key.
- `FactionStandingChanged`: faction ID, delta/reason and resulting state.
- `WorldEventScheduled/Started/Ended`: event ID, seed, district, participants, cleanup contract.
- `SaveCommitted/SaveRecovered`: slot ID, schema, build ID and checksum.

Event payloads must be validated at module boundaries. Events that grant currency, unique items, achievements or story outcomes must be idempotent. Do not let UI components directly award gameplay rewards.

## 3. System ownership and authority

- Player controller owns player input intent and movement request, not mission or economy outcomes.
- Vehicle system owns vehicle motion and damage state.
- World simulation owns NPC/traffic state and simulation LOD.
- Crime/witness/police system owns detection evidence and response level.
- Mission director owns mission state and mission-critical actor reservations.
- Economy owns currency and committed transactions.
- Narrative state owns story flags, chapter, relationship facts and persistent consequences.
- Save service owns schema, validation, write/backup/recovery.
- UI displays state and sends commands; it never becomes the authoritative source of state.

Every persistent field must have one owner and documented migration behaviour.

## 4. Interaction arbitration

Resolve candidate interactions in this order unless a scene-specific rule is documented: active mission-critical interaction; currently occupied vehicle exit; immediate hazard/recovery prompt; nearby service/object interaction; optional ambient interaction. Use distance, view angle and line-of-sight as tie-breakers. Display a single primary action and optional secondary actions. Prevent accidental service purchases from a held movement key. Use tap/hold thresholds configured accessibly and show progress for hold actions. Every interaction must support cancel/back and return focus to gameplay.

## 5. Vehicle and road feel

Define vehicle classes by intended use, not only top speed: compact, sedan, muscle, sports, utility, heavy, motorcycle, boat and optional aircraft. Tune acceleration curve, max speed, braking, steering response, traction, lateral grip, suspension, center of mass, drivetrain and damage. Use consistent control response across frame rates. Provide optional steering assist and braking assist. Each class requires a closed test loop with dry/wet surface variants, obstacle avoidance, emergency braking, collision, reverse, parking and recovery tests.

Do not make every vehicle a different mesh with identical handling. Do not make damage permanently render a vehicle unusable without a repair/recovery path. Vehicle identity includes stable ID, ownership, current condition, customization, storage location and theft/impound state.

## 6. Crime and consequence chain

The intended chain is: player action → potential observer/perception check → evidence event → report delay/confidence → dispatch/search response → pursuit/search state → escape, arrest or surrender → world/save consequence. Not every crime must be reported; sightlines, distance, obstruction, witness role and response delay matter. Provide fair warning when suspicion is rising. Avoid omniscient police spawns directly behind the player. Player actions to reduce heat (escape line of sight, change vehicle, use an approved service, wait out a search) must be understandable and balanced.

## 7. Mission isolation and world concurrency

A mission declares required actors, vehicles, locations, props, audio/dialogue, world-state locks and cleanup. Ambient systems may not despawn or mutate reserved objects. When a mission ends or is interrupted, all temporary entities and locks are released. A mission may temporarily override ambient weather/time only if the narrative design explicitly calls for it and the prior world state is restored safely.

## 8. World interaction categories

For each category below, author at least one implemented exemplar before multiplying content:

- Talk / receive information.
- Enter/exit vehicle.
- Enter/exit building or interior.
- Buy/sell/repair/customize.
- Store/retrieve owned vehicle.
- Change outfit/loadout.
- Rest/save/advance time where supported.
- Use transit or marina service.
- Collect/inspect/discover.
- Activate/complete/retry mission.
- Use phone/map/journal.
- Respond to dynamic encounter.

## 9. Camera and feedback contract

Camera and HUD must communicate speed, direction, threat, objective, interaction, damage and mission state without relying on colour alone. Use motion reduction for camera shake, speed blur, chromatic effects, head bob and intense screen movement. Avoid repeated large camera snaps. Preserve a consistent horizon and camera collision fallback. Critical audio/visual cues need redundant subtitles/icon/text cues where practical.

## 10. Interaction integration matrix template

| Scenario | Producer | Consumer | Persistent state | Recovery | Required test |
|---|---|---|---|---|---|
| Witness reports collision | Vehicle damage/collision | Crime/witness/police | Evidence/heat | Report timeout or pursuit | Save/reload during search |
| Rain reduces grip | Weather | Vehicle physics | Weather seed/time | Surface state recalculation | Same path wet vs dry |
| Mission reserves van | Mission director | Vehicle/world simulation | Mission state | Release reservation | Retry after actor damage |
| Garage stores car | Garage service | Vehicle ownership/save | Vehicle ID/location | Restore last safe spawn | Quota-full save failure |
| Faction unlocks contact | Mission/reputation | Narrative/UI | Faction standing/flag | Migration preserves state | Reload chapter and replay |

Add rows for all major combinations before content scaling.

## 11. System-level acceptance tests

- All game-changing actions emit an owned, validated event or equivalent typed command/result.
- Currency, unique rewards, achievements and story flags cannot duplicate on retry/reload.
- Mission-critical actors survive simulation LOD and ambient encounter cleanup.
- Player can recover from stuck, out-of-world, vehicle rollover, failed chunk load and interrupted mission.
- No key gameplay action depends solely on a colour cue or audio cue.
- The same deterministic test seed reproduces the same world event selection and initial traffic schedule within documented tolerances.
- All service transactions can be cancelled before commit and are clearly confirmed after commit.
