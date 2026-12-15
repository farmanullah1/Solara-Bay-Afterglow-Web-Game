# AGENT.md — Solara Bay: Afterglow

## Project identity

Solara Bay: Afterglow is an original, desktop-first, browser-based single-player open-world action-driving game. It uses Three.js, WebGL 2, JavaScript ES modules and Vite. The current executable build is 0.1.0 and is a vertical slice, not a completed open-world game.

## Source of truth

1. `MASTER_BUILD_PLAN.md` is the complete project source of truth. It includes the creative bible, V2–V4 feature expansion, technical plan, milestones, Nemotron prompt packs and starter source appendices.
2. `V2_EXPANSION.md` is the standalone detailed feature/technical bible.
3. `NEMOTRON_PROMPT_PACK_V2.md` contains copy/paste prompts. Execute one at a time in order, not all at once.
4. `ASSET_PRODUCTION_BIBLE.md` defines original asset standards and production prompts.
5. `BUILD_STATUS.md` is the evidence-based current implementation and verification record.
6. `ASSET_LICENSES.md` records asset origins and third-party dependencies.

If documents disagree, preserve the stricter safety, originality, data-integrity and performance requirements. Update all impacted documents after a design or architecture decision.

## Non-negotiable rules

- Make all characters, districts, story, missions, dialogue, logos, UI art, vehicle designs, models, sounds and music original. Broad feature breadth can be benchmarked against the genre; protected expression cannot be copied from GTA Vice City or other works.
- Preserve existing working behaviour and backward-compatible saves. Back up or commit before risky changes.
- No fake buttons, dummy gameplay, dead UI, invented QA results, fake 3D assets or unverified performance claims.
- Add features as small tested vertical slices. Do not rewrite the entire project in one pass.
- Modularize only when real features require modules. Do not create empty architecture for show.
- Optimize continuously: fixed-step simulation, instancing, LOD, culling, pooling, streaming, spatial queries, simulation LOD, compressed assets and memory disposal.
- Core single-player gameplay is local-first. Do not add login, analytics, tracking, cloud dependency, advertising or multiplayer to the initial release.
- A model must never claim an asset file was generated unless the file exists, opens and has been checked in the runtime. If it cannot produce a GLB/audio binary, provide an actual generator script or asset brief and mark it as pending.
- When a test is blocked, report the exact reason. Never mark it passed.

## Current implemented baseline

Build `sb-afterglow-v6-0.1.0` includes WebGL 2 + Rapier3D WASM physics, a 7-district procedural coastal city (`252×252m` + Coral Keys islands), 4 enterable 3D interiors, `WorldStreamer` 4×4 chunk LOD impostors, third-person locomotion (walk/sprint/crouch/prone/swim/vault), vehicles/speedboat/seaplane, lane/signal traffic AI, `SIDEWALK_GRAPH` pedestrian AI with bounded panic, witness-gated 0–5★ `WantedSystem` (pursuit/search/roadblocks/hide-spots + `suppressHeat`/`forceHeat` contracts), clinic/safehouse death respawn & precinct arrest/impound loop, melee + hitscan ranged combat + cover/suppression + pooled decals/ragdolls, 7 story missions (`preconditions`, S/A/B/C ranks, checkpoint retry), 7 replayable side activities, world pickups + vinyl collectibles, atomic `EconomySystem` ledger (`rewardOnce`, shops, food/clinic, safehouses), rotating minimap + GPS map, `SettingsSystem` presets (`auto`/`low`/`medium`/`high`/`ultra`/`custom`), 8-bus Web Audio synthesis, remappable keybinds, responsive touch joystick + `#touch-look-zone`, HTML5 Gamepad calibration (`MenuFocusManager`), typed `EventBus` schema validation, centralized Schema v3 IndexedDB persistence (`SaveManager.js`), and `51 / 51` automated tests in `tests/core.test.js`. Note: live hardware-GPU benchmarks and post-Section-14–19 browser smoke remain unrun in the headless container without Playwright.

## Release Status
Build `sb-afterglow-v6-0.1.0` is an active playable vertical slice (`npm test` 51/51, `npm run build` 116 modules, `validate_project_assets.py` 11 assets). Release notes at `docs/specs/RELEASE_NOTES.md` and detailed codebase guide at `agent.md`.

## Current file map

- `src/main.js`: entry bootstrap; wires DOM handles, `MenuFocusManager`, `SettingsSystem`, `MapSystem`, `DialogueSystem`, `SubtitleOverlay`, and `GameApp`.
- `src/app/`: `GameApp` (orchestrator), `EventBus` (18 typed `EVENT_CONTRACTS`), `InputManager` (remappable bindings & semantic intents), `CameraSettings`.
- `src/engine/`: `Renderer`, `PostProcessor`, `PhysicsWorld` (Rapier3D), `CameraController`, `DayNightSystem` (single atmosphere owner), `WeatherSystem`, `SpatialGrid`, `SeededRandom`, `PerformanceTelemetry`, `BulletSystem`, `BulletDecals`, `MuzzleFlashPool`, `ParticleEffects`, `RagdollPool`, `DebrisPool`, `ObjectPool`, `ProceduralTextures`, `Time`.
- `src/world/`: `WorldBuilder`, `WorldStreamer` (`near`/`mid`/`far` LOD + `OffChunkEntityStore`), `DistrictRegistry`, `DistrictKit`, `RoadNetwork`, `InteriorManager`, `InteriorSystem`.
- `src/actors/`: `CharacterController`, `CharacterAnimator`, `CharacterModel`, `AnimationGraph`, `anim-clips`, `RaycastVehicleController`, `BoatController`, `AircraftController`, `PedestrianAI`, `TrafficAISystem`, `PoliceController`, `AgentPerception`.
- `src/gameplay/`: `MissionSystem`, `ActivitySystem`, `PickupSystem`, `CollectiblesSystem`, `WantedSystem`, `TrafficLawSystem`, `combat/` (`CombatSystem`, `CoverSystem`, `MeleeComboSystem`), `economy/` (`EconomySystem`, `SafehouseSystem`).
- `src/ui/`: `HUD`, `Minimap`, `map/MapSystem`, `settings/SettingsSystem`, `Dialogue`, `SubtitleOverlay`, `TouchControls`, `MenuFocusManager`, `debug/` (`AIDebugOverlay`, `MovementDebugOverlay`).
- `src/persistence/`: `SaveManager` (IndexedDB Schema v3, 4 slots + rotating backups, centralized client pref helpers), `ContentValidator`.
- `src/audio/`: `AudioManager` (8 buses, reverb, dynamic music, spatial 3D), `AudioSystem`.
- `src/data/`: `missions/`, `activities/`, `vehicles/`, `combat/`, `economy/`, `audio/`, `characters/`, `movement-config.js`.
- `tests/core.test.js`: 51 automated tests (unit, Section 14 contract tests, and 5 seeded golden scenarios).
- `src/style.css`, `index.html`, `package.json`, `vite.config.js`, `public/assets/`, `tools/`.

Modular architecture per MASTER_BUILD_PLAN.md Section 4.2 is complete. Create code files only when implementing and testing the relevant feature.

## Commands

```bash
npm install
npm run dev
npm run build
npm run preview
```

Requirements are listed in `README.md` and `package.json`. Use the project's pinned dependency versions. Do not update dependencies without checking compatibility and rebuilding.

## Required workflow for every task

1. Read the relevant master-plan section and inspect current source and status.
2. Describe existing behaviour and exact files to change.
3. Back up or commit before risky refactors.
4. Implement one coherent feature slice with real UI/gameplay, data persistence where needed and error states.
5. Add unit/integration/browser tests appropriate to the feature.
6. Run syntax checks, tests and `npm run build`; run a browser smoke test when available.
7. Inspect the diff for regressions, dead controls, duplicated state, memory leaks and asset path errors.
8. Update `BUILD_STATUS.md`, `README.md`, `AGENT.md` and master plan statuses where relevant.
9. Report files changed, real tests and results, hardware/browser details where measured, known issues and next safe milestone.

## Performance evidence

Measure frame-time distribution (median/p95/p99), not just average FPS. Use repeatable scenarios and record OS, browser, GPU, driver, resolution, graphics preset and build hash. Test idle district, busy market, fast driving, traffic, police pursuit, combat, weather, chunk transition and a 30-minute soak session. Never promise perfect smoothness on unknown hardware.

## Content scope

The Version 4.0 production target includes seven original districts, a multi-chapter campaign, side-activity chains, vehicles, boats and conditional aircraft, interiors, NPCs, police, combat/stealth, properties/businesses, collectibles, dynamic weather, radio, map/journal/phone, accessibility and local saving. Refer to the content target table in `V2_EXPANSION.md`. Content targets may be adjusted for quality/performance; do not fill counts with duplicated low-quality content.

## Next recommended task

Start a new Nemotron session with Prompt 00 (global operating contract), then Prompt 01 (repository audit and truthful implementation baseline). Execute the V2/V3/V4 prompts one at a time in dependency order, with each milestone gated by tests. Prompt 43 is the final scope audit after the preceding V2/V3 content and production pipeline work; do not skip the baseline or claim a later prompt is complete merely because it was run.

## Version 3.0 production completeness documents

Read these before implementing the corresponding areas:

- `V3_COVERAGE_AUDIT.md`: third-pass missing-systems audit and release-blocking additions.
- `NARRATIVE_AND_MISSION_PIPELINE.md`: story continuity, objective graphs, authored missions and cinematic/dialogue workflow.
- `WORLD_SIMULATION_SPEC.md`: simulation fidelity tiers, NPC schedules, road graphs, evidence, encounters and deterministic tests.
- `BROWSER_SECURITY_ACCESSIBILITY_SPEC.md`: browser lifecycle, security, local privacy, save recovery, accessibility and localization.
- `CONTENT_AUTHORING_KIT.md`: district, vehicle, NPC, mission, activity, asset, localization and playtest templates.
- `TEST_AND_RELEASE_MATRIX_V3.md`: repeatable test coverage and release gates.
- `NEMOTRON_PROMPT_PACK_V3.md`: prompts 28–42, continuing after V2 prompt 27.
- `public/assets/asset-manifest.json`: integrity manifest for included visual assets.
- `tools/validate_project_assets.py`: standard-library manifest/hash/SVG validator.
- `public/assets/world-systems-architecture-v3.svg`: planned architecture diagram only; it is not proof that these modules exist.

## Additional V3 non-negotiable rules

- Maintain a narrative continuity ledger and typed story-state flags. Do not let mission replay rewrite one-time story outcomes or duplicate rewards.
- Every mission/activity needs a validated objective graph, failure/retry route, cleanup contract, reward-once key and reproducible test scenario.
- Mission-critical entities must be protected from ambient NPC/traffic culling.
- Use simulation LOD: full near-player simulation, reduced district simulation and deterministic distant records.
- Use game-world time for schedules/timers. Pause it safely on pause/tab suspension and handle large resume deltas.
- Treat save imports and content files as untrusted data. Validate IDs, ranges, lengths, references and schema versions before applying.
- Do not add telemetry, remote scripts, accounts, cloud saves, online leaderboards, ads or monetization to the initial release.
- Never claim Urdu/Arabic RTL support without verified shaping/bidi, glyph coverage, mixed-direction and navigation tests.
- Never mark browser compatibility, accessibility, performance, licensing or production assets as verified without evidence.
- Run `python tools/validate_project_assets.py` after changing included visual assets; regenerate manifest hashes after real asset changes.

## Updated recommended next task

Run V2 Prompt 00, then Prompt 01 for the current code truth. Follow with the relevant V2/V3 implementation prompts in dependency order. After those systems and content pipelines have been reviewed, run V3 Prompt 28 and V4 Prompt 43 for the successive coverage audits. Do not implement every feature at once. Choose the next vertical slice based on dependencies and risk; a mission-authoring/validation slice with one complete mission and automated recovery tests is a strong early target after architecture hardening.

## V3.1 final completeness documents

- `ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md` — local achievements, controller calibration/hot-plug, ultrawide/high-refresh and explicit mobile support boundaries.
- `CI_AND_CONTENT_VALIDATION.md` — honest CI/content validation plan and real lockfile requirement.
- `FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md` — product scope boundaries and deferred feature list.
- `NEMOTRON_PROMPT_PACK_V3.md` now includes prompts 28–42.

Do not expand scope endlessly. New systems require explicit value/dependency/performance/accessibility/save/test impact review. Keep multiplayer, cloud, UGC, mods, VR, live-service, monetization and mobile parity out of the initial target unless separately approved. Quality and a playable, stable district take precedence over raw feature or asset counts.


## V4 source-of-truth and scope freeze

Read these before V4 implementation work:

- `V4_FEATURE_COVERAGE_AUDIT.md` — final coverage audit and cross-system acceptance scenarios.
- `GAMEPLAY_SYSTEM_INTEGRATION_SPEC_V4.md` — core loops, event contracts, system ownership and integrated gameplay behaviour.
- `PRODUCTION_RUNTIME_RELEASE_SPEC_V4.md` — asset import, streaming, memory, performance, browser deployment, security and release readiness.
- `V4_CONTENT_BALANCE_PLAYTEST_SPEC.md` — variety, progression/economy balancing and playtests.
- `V4_CHANGE_CONTROL_AND_SCOPE_LOCK.md` — priority and scope-freeze rule.
- `NEMOTRON_PROMPT_PACK_V4.md` — prompts 43–57.
- `public/assets/v4-production-pipeline.svg` — documentation diagram only.

The complete prompt sequence is 00–57 (58 prompts). V4 is the final planned scope audit before implementation-led development. Do not add speculative feature categories by default. New proposals must use the V4 change-request template and specify what is delayed or removed. Implement one bounded vertical slice at a time. The V4 documents are plans, not proof of implementation.

## V4 non-negotiable requirements

- Define player loops and first-hour progression; test real comprehension and game feel.
- Give every persistent domain field one authoritative system owner. UI must not award money, items, achievements or story flags.
- Use validated, typed system events/commands and idempotent reward commits.
- Test integrated scenarios that cross weather, vehicle physics, collision, witnesses, police, garage, missions and saves.
- Make dynamic encounters bounded, seeded, mission-safe, cooldown-controlled and cleanly disposable.
- Establish a tested DCC-to-runtime asset pipeline; never call concept art or an SVG diagram a production 3D game asset.
- Track CPU/GPU/memory/frame-time metrics by reference hardware. Provisional targets are not performance claims.
- Separate user saves from caches; retain backups and never let failed updates overwrite valid saves.
- Complete human licensing, trademark, age-rating, privacy and terms review before public distribution; do not claim legal certification.
- After a release candidate, support bug triage, rollback, save migration and dependency updates.


## V5 final scope and evidence rules

- Read `V5_REMAINING_GAP_AUDIT.md` and `V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md` before taking on new features.
- Treat `MASTER_BUILD_PLAN.md` as the single source of truth; V5 prompts are 58–72. The project contains 73 prompts total (00–72).
- V5 is the final broad planning pass for the local-first, offline, desktop single-player release target. Do not start V6 or add new feature categories unless an evidence-backed P0/P1 gap or approved change request requires it.
- Use `V5_GAME_CONTENT_AND_ACTIVITY_MATRIX.md` for authored content completeness; use `V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md` for player/world interaction consistency.
- Use `V5_SIMULATION_REPLAY_AND_SAVE_CONTRACT.md` for deterministic test scenarios, transactional persistence and migrations. Never promise bit-identical physics across all devices.
- Use `V5_SECURITY_SUPPLY_CHAIN_AND_DATA_THREAT_MODEL.md` for untrusted imports, assets, DOM content, dependencies and build provenance.
- Use `V5_RENDERING_PERFORMANCE_AND_PLATFORM_BUDGETS.md` for performance captures. Record hardware/browser and p50/p95/p99; never invent FPS results.
- Use `V5_PLAYER_SUPPORT_AND_RELEASE_OPERATIONS.md` for local diagnostic export, release notes and rollback. Do not add remote telemetry, accounts or analytics.
- Every feature status must distinguish design, implementation and verification. V5 documents and diagrams are not executable gameplay.
