# V5 Simulation Determinism, Replay and Save-Data Contract

## 1. Scope

This contract makes bugs reproducible and saves resilient. It does not require bit-identical physics on every browser/GPU. Deterministic promises apply to game rules, content selection, mission decisions and test scenarios where controlled inputs are available.

## 2. Time model

- Render using `requestAnimationFrame` and measured render delta.
- Advance gameplay simulation using a fixed timestep with a bounded catch-up count.
- Interpolate visual transforms between simulation states.
- Clamp or pause simulation after tab suspension; never simulate minutes of catch-up in one frame.
- Pause or safely transition audio and input when the page becomes hidden.
- Use simulation ticks for timed objectives, cooldowns and scheduled state changes.

The simulation clock and wall-clock time must be separate. Do not use a render frame count as game time.

## 3. Randomness and stable IDs

- Use a project-seeded PRNG for gameplay selection.
- Give each subsystem a derived seed (traffic, encounters, ambient NPCs, collectible placement) so one random draw does not shift every other system.
- Never call raw `Math.random()` inside authoritative simulation paths.
- Persist the world seed and any generated stable entity IDs that must survive reload.
- Use stable IDs for missions, actors, vehicles, pickups, properties and reward transactions.
- Keep cosmetic randomness separate from gameplay randomness.

## 4. Reproducible scenario format

A test/replay scenario should record:

- Game build ID and content version.
- Browser name/version, OS, GPU/driver where available and graphics preset.
- World seed and scenario seed.
- Initial save fixture or clean-start flag.
- Player spawn, district, time, weather and mission state.
- Input command sequence with simulation tick offsets.
- Optional checkpoints containing key state hashes.
- Expected outcome assertions, not just a visual recording.

A replay should make it possible to reproduce a bug from a clean fixture. If physics diverges, record the first divergence and enough context to debug it rather than claiming deterministic playback succeeded.

## 5. Event and transaction rules

- Domain events have unique IDs and schema versions.
- Reward, purchase, sale, mission completion and achievement grants are idempotent.
- Event consumers validate payloads before applying state changes.
- UI reads state; it does not authoritatively grant currency, items or mission rewards.
- Cross-system event order is explicit for same-tick conflicts.
- Mission-critical entities are reserved while required.
- Cleanup and streaming cannot remove persisted entities or pending transactions.

## 6. Save storage contract

Preferred browser persistence: IndexedDB for structured saves, with a small settings store and a user-initiated export. The exact storage technology may change only with documented reasons and migration.

Each save contains:

- `schemaVersion`, `contentVersion`, `buildId`, `savedAt`.
- Player transform/health/currency/inventory/appearance.
- Mission, chapter, relationship and faction state.
- Owned vehicle/property/business records.
- World flags and persistent discoveries.
- Achievement and challenge progress.
- World-generation seed and only the dynamic world state needed to restore continuity.
- A checksum or integrity marker over canonical serialized content.

Do not serialize render objects, GPU resources, transient particles, active audio nodes or full NPC simulation internals.

## 7. Transaction, backup and recovery requirements

1. Validate an in-memory save candidate.
2. Serialize to a versioned canonical representation.
3. Write to a staging record.
4. Read back and verify checksum/schema.
5. Promote staging to current only after validation.
6. Preserve at least one previous known-good generation.
7. Remove obsolete generations only after the new save is confirmed.

If quota is exhausted or IndexedDB is blocked, show a clear warning and retain the last known-good save. Never show “Saved” before the commit succeeds.

## 8. Import/export security

- Export only when the player explicitly requests it.
- Import requires explicit confirmation and displays the target slot/overwrite consequence.
- Enforce maximum file size and allowed JSON structure.
- Reject prototype-pollution keys, unknown executable fields, non-finite numbers, invalid IDs, out-of-range coordinates and invalid inventory counts.
- Never evaluate imported strings as JavaScript, HTML or shader source.
- Parse into a temporary model and validate completely before replacing the active save.
- Keep a rollback copy of the target slot until the import is verified.

## 9. Migration

Every schema version needs a deterministic migration function and a fixture from the previous supported version. Migrations must be idempotent or run exactly once with a durable version update. If migration fails, preserve the source save and offer export/recovery; do not silently reset progress.

## 10. Acceptance tests

- Replaying the same seeded scenario produces the same mission outcomes and event IDs on the same build/test environment.
- Tab suspension does not cause runaway timers, teleporting traffic or mission timeout jumps.
- Duplicate completion events cannot grant duplicate rewards.
- Simulated storage quota failure leaves the previous save readable.
- A corrupt or oversized import is rejected without changing the current slot.
- Each migration fixture converts to the expected current schema.
- A failed migration preserves the original save for recovery.
- Closing/reloading immediately after a save request does not corrupt the committed record.
