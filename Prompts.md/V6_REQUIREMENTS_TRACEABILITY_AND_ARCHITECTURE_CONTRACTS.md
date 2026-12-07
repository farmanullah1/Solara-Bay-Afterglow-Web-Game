# V6 Requirements Traceability and Architecture Contracts

## 1. Purpose

Every player-facing promise must be traceable from the master specification to a data definition, runtime owner, asset bundle, test and release evidence. This prevents features from being “completed” in a prompt while the actual runtime still contains a mock or an unconnected button.

## 2. Stable requirement identifiers

Use IDs that do not change when files move:

- `SB-CORE-####`: core game/runtime.
- `SB-PLAYER-####`: player/input/camera/accessibility.
- `SB-WORLD-####`: districts, streaming, environment and navigation.
- `SB-AI-####`: NPC, traffic, factions and police.
- `SB-VEH-####`: vehicle/transport.
- `SB-MISS-####`: missions, story and activities.
- `SB-PROG-####`: progression/economy/save.
- `SB-UI-####`: interface/feedback/localization.
- `SB-ART-####`: art, animation, VFX and audio.
- `SB-PLAT-####`: browser, security, compatibility and release.

Requirement IDs are immutable. A requirement can be split only by creating child IDs and retaining a parent relationship. Never reuse an ID for different behaviour.

## 3. Required traceability record

Each requirement record must include:

```json
{
  "id": "SB-VEH-0001",
  "title": "Enter and exit a driveable vehicle",
  "status": "Designed only",
  "priority": "P0",
  "playerValue": "The player can use a world vehicle and return to on-foot control",
  "specRefs": ["V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md#..."],
  "moduleOwner": "VehicleInteractionSystem",
  "dataIds": ["vehicle.sedan.basic"],
  "assetIds": ["vehicle.sedan.basic.glb", "anim.player.enter_vehicle"],
  "testIds": ["IT-VEH-001", "E2E-CORE-004"],
  "saveImpact": "owned/mission vehicle state only",
  "localizationKeys": ["interaction.enter_vehicle", "interaction.exit_vehicle"],
  "dependencies": ["SB-PLAYER-0001", "SB-WORLD-0001"],
  "evidence": [],
  "owner": "unassigned"
}
```

Allowed status values: `Not started`, `Designed only`, `In progress`, `Implemented — unverified`, `Verified on stated setup`, `Blocked`, `Deferred`. Evidence must identify a build hash, test output, environment, date and responsible reviewer. A screenshot alone is not enough for behaviour that must be tested.

## 4. Definition of done for a feature

A feature is only “verified” when all relevant conditions pass:

1. It works in the real browser runtime, not a static mock.
2. It has a stable requirement ID and module owner.
3. It has validated data and required asset dependencies.
4. It respects pause, death/recovery, mission transitions and save/load where applicable.
5. It supports defined keyboard/mouse and gamepad input paths where required.
6. It emits correct feedback/audio/animation and has a localization key.
7. It has automated tests at the appropriate level and a manual scenario for player feel.
8. It does not create softlocks, duplicate rewards, invalid persistent state or unbounded resource growth.
9. It has a named performance profile and meets its budget on the claimed hardware.
10. Its status and evidence are recorded in the traceability register and `BUILD_STATUS.md`.

## 5. Target module boundaries

Refactor the current monolithic entry point incrementally toward these responsibilities. This is a target, not a mandate to create empty files in advance:

| Module | Owns | Must not own |
|---|---|---|
| `app/Bootstrap` | capability checks, startup, fatal/recoverable startup flow | game rules |
| `app/RuntimeState` | authoritative app/game state transitions | rendering implementation |
| `core/Clock` | fixed-step simulation clock, pause/suspension rules | wall-clock UI formatting |
| `core/EventBus` | versioned domain events and ordering | business logic hidden inside listeners |
| `input/InputRouter` | keyboard, mouse, pointer lock and gamepad abstraction | direct mission reward changes |
| `world/WorldStreamer` | chunk lifecycle, cancellation, activation and disposal | save authority |
| `world/CoordinateSpace` | persistent world coordinates and local origin rebasing | content definitions |
| `world/Navigation` | road graph/navmesh queries and stuck recovery | rendering state |
| `entities/Player` | player state, movement and interaction intent | DOM/HUD updates |
| `entities/Vehicles` | vehicle state, physics interface and ownership interactions | mission completion rewards |
| `ai/Agents` | NPC/traffic/police state and budgets | UI strings |
| `missions/MissionRuntime` | objective graph, prerequisites, fail/retry/resume | direct localStorage writes |
| `progression/Economy` | authoritative local currency/inventory/reward transactions | display formatting |
| `persistence/SaveRepository` | versioned storage, transactions and migration | Three.js object serialization |
| `presentation/Renderer` | Three.js scene, camera, effects and asset disposal | authoritative save state |
| `presentation/AnimationAudio` | animation graph and audio buses | progression authority |
| `ui/` | views, menus, HUD and accessible focus | world simulation truth |
| `diagnostics/` | local metrics, logs, replay capture and export preview | remote telemetry |

## 6. Dependency rules

- Dependencies point inward toward stable interfaces; presentation must not become the source of game truth.
- Avoid circular imports. Enforce a one-way dependency graph and validate it in CI.
- No module may register global listeners without a matching disposal/unsubscribe path.
- Every async load carries a generation/request token. A stale result must not attach after the player has left the district or the runtime state changed.
- Systems communicate through typed interfaces or versioned events with explicit owners. Do not use arbitrary stringly-typed global events as an untracked integration layer.
- A listener failure must be isolated and reported; one optional UI effect must not prevent a mission transaction from completing.
- Keep Three.js renderer objects outside serializable domain models.

## 7. Event contract

Every domain event requires `eventId`, `eventType`, `schemaVersion`, `simulationTick`, `sourceId`, `payload`, and an explicit producer/consumer owner. Reward-bearing events must be idempotent. For simultaneous events, define priority/order in one central contract. Never let UI animation completion be the authoritative signal for awarding cash or mission completion.

## 8. Architecture migration strategy

1. Add tests around existing controls, mission completion and save behavior.
2. Extract one cohesive subsystem at a time behind an interface.
3. Keep a runnable build after each extraction.
4. Compare before/after behaviour with the same seeded scenario.
5. Remove old code only after parity tests pass.
6. Avoid a “rewrite everything” prompt. Do not create placeholder modules that are never imported.

## 9. Required architecture tests

- No circular dependency in the application module graph.
- No direct `localStorage` or IndexedDB access outside persistence modules.
- No direct DOM writes from simulation/AI modules.
- No rewards granted from presentation callbacks.
- All global listeners, timers, animation loops and GPU resources have explicit owners and disposal tests.
- Stale asynchronous chunk/model loads cannot resurrect disposed entities.
- A feature traceability report contains no P0/P1 requirement with an empty owner or missing test plan.
