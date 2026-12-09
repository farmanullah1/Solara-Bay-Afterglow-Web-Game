# Solara Bay: Afterglow — NVIDIA Nemotron 3.5 Super VL Prompt Pack V6

**Prompts 73–88. Run only one prompt at a time.** Read `AGENT.md`, `MASTER_BUILD_PLAN.md`, `BUILD_STATUS.md`, V5 scope/evidence documents and the relevant V6 spec before making changes.

## Global V6 operating rules

The current executable project remains build 0.1.0 until verified otherwise. This pack is not evidence that its specified systems are implemented. Preserve existing code, inspect before editing, avoid wholesale rewrites, do not create fake/stub features, and never claim tests/build/FPS/legal approvals that were not observed. Work in bounded vertical slices. All new public-facing features require stable requirement IDs, owners, test IDs and status. No new networking, accounts, cloud saves, telemetry, multiplayer, ads, monetization, public chat, downloadable mods or script execution.

## Prompt 73 — V6 baseline audit and requirement traceability bootstrap

Read the repository and all V1–V5 specifications. Map every P0/P1 launch promise to actual files, runtime behaviour, data records, assets and tests. Use V6 traceability schema. Create stable IDs for existing requirements; classify each as Not started, Designed only, In progress, Implemented — unverified, Verified on stated setup, Blocked or Deferred. Do not count prompts, documents, SVGs or mocked UI as implementation. Identify the top 10 blockers and a dependency graph. No runtime feature changes in this prompt.

## Prompt 74 — Clean dependency installation, lockfile and baseline production build

Inspect package.json, scripts, Node/npm versions and dependency lifecycle scripts. In a clean checkout, generate a genuine lockfile using the selected package manager, run `npm ci`, static checks and `npm run build`. Do not hand-author lockfile entries or silently upgrade dependencies. If installation is blocked, capture exact network/tool error and stop; do not claim success. Record artifact size, build ID and current warnings. Add CI config only after local commands are reproducible.

## Prompt 75 — Add tests around the existing playable slice before refactoring

Create tests or deterministic manual harnesses for startup, player movement, enter/exit vehicle, mission checkpoints, mission completion reward-once, pause/resume and current save/load. Use stable seeds and fixtures. Establish baseline behaviour and note known defects. Do not change gameplay tuning unless a test exposes a defect; preserve current control mapping.

## Prompt 76 — Modular architecture extraction from src/main.js

Use `V6_REQUIREMENTS_TRACEABILITY_AND_ARCHITECTURE_CONTRACTS.md`. Extract one cohesive module at a time from the current large entry point. Begin with input routing or persistence only after tests exist. Define interfaces, ownership and disposal. Enforce inward dependencies and no circular imports. Keep dev server/build runnable after each extraction. Do not create empty placeholder modules or rewrite all systems at once. Update traceability and AGENT.

## Prompt 77 — Runtime state coordinator and browser lifecycle recovery

Use `V6_RUNTIME_STATE_AND_FAILURE_RECOVERY.md`. Introduce an explicit state model for boot, menu, loading, playing, paused, cutscene/transition, recoverable error, graphics lost and safe exit. Centralize visibility, pointer-lock, fullscreen, audio, controller and WebGL events. Release held inputs on focus loss, reset simulation delta on resume and define transition guards. Add denial/failure tests. Keep a recoverable UI path for every failure.

## Prompt 78 — Requirements-to-build/test traceability report

Implement a machine-readable requirements register or validation command. Check stable IDs, valid statuses, owner, spec references and test mappings for every P0/P1 requirement. Generate a report showing Verified, Implemented — unverified, Designed only, Blocked and Deferred counts. Do not auto-promote status based on file existence. CI should fail on missing critical mappings, not on explicitly deferred P3 items.

## Prompt 79 — Chunk lifecycle prototype and stale-load cancellation

Use `V6_WORLD_SCALE_STREAMING_AND_PHYSICS_CONTRACT.md`. Implement one minimal district chunk lifecycle with request generation IDs, cancellation, ready/active/dormant/dispose states and resource counters. Deliberately load then cancel/reverse direction; stale async results must not reappear. Test repeated enter/leave and release geometry/material/texture/event resources. Do not expand the city until lifecycle tests pass.

## Prompt 80 — Coordinate-space abstraction and floating-origin proof

Create a single coordinate conversion service for persistent world coordinates and local render/physics coordinates. Prototype a controlled origin shift at a safe simulation boundary and update all registered owners. Test player, camera, vehicle, NPC, particles and mission markers before/after shift. Save logical positions only. Do not claim large-world scale is solved until far-coordinate and chunk-boundary tests pass.

## Prompt 81 — Road graph, nav connectivity and agent stuck recovery

Define stable road/pedestrian navigation records and validators. Check every edge for direction, lane width, neighbour references and chunk-boundary connectivity. Add a seeded path test across two chunks. Implement bounded stuck detection for one representative NPC/vehicle with a safe recovery path; mission-critical actors may not silently despawn. Record pathfinding cost and population budget.

## Prompt 82 — Animation/audio interruption and resource lifecycle

Use `V6_ANIMATION_AUDIO_AND_FEEDBACK_CONTRACT.md`. Add an explicit state/transition table for one player locomotion set, vehicle enter/exit and one interaction animation. Add audio buses/owners for the existing scene; prove pause/resume, tab suspension, chunk unload and actor despawn release or resume resources correctly. Missing/blocked audio must not block gameplay. No audio or animation asset is accepted without provenance and fallback.

## Prompt 83 — Data-driven content validation and mission graph tests

Use `V6_CONTENT_PIPELINE_AND_LOCALIZATION_QA.md`. Define schemas for the first representative mission and activity data. Validate stable IDs, references, graph reachability, success/failure/retry exits, reward idempotency and asset references. Add intentionally invalid fixtures and confirm clear build errors. Migrate no large content catalogue until the schema proves useful on real content.

## Prompt 84 — Localization extraction and RTL test fixture

Extract runtime user-facing strings into stable locale keys. Add missing-key detection, placeholder validation, long-string expansion tests and font glyph reports. Create an RTL fixture with mixed Latin/digit content to expose shaping/layout issues, but do not claim Urdu/Arabic support until true bidi text, alignment, icon direction and interaction layouts pass on target browsers. No hard-coded text remains in the modules included in the completed slice.

## Prompt 85 — V6 test lab and representative district vertical slice

Use `V6_TEST_LAB_AND_VERTICAL_SLICE_GATES.md`. Assemble the smallest representative neighbourhood slice with movement, one vehicle, one NPC/service interaction, one mission with failure/retry, one systemic response, one save/safehouse loop and one environmental variant. Add golden seeded fixtures and test pyramid coverage. Do not build all seven districts before the slice passes its quality gates.

## Prompt 86 — Platform policy, CSP, cache and save lifecycle validation

Use `V6_PLATFORM_DATA_AND_RELEASE_LIFECYCLE.md`. Generate a production build and test it from the intended static host. Create a least-privilege CSP based on actual required origins; validate it without unsafe wildcard policies. Test immutable asset caching, stale HTML/manifest, update, rollback, old-save migration, export/reset/delete and no unapproved network requests. Do not claim PWA/offline install support without a separate verified service-worker design.

## Prompt 87 — V6 cross-system regression, performance and failure-injection suite

Run the golden scenarios under Low/Medium/High presets. Inject missing assets, stale chunk results, storage quota failures, pointer-lock/audio/fullscreen denial, controller disconnect, tab suspension and WebGL context loss where possible. Capture p50/p95/p99 frame time, memory trend, entity/resource count and environment. Confirm no gameplay rule changes across quality settings, no softlock, no duplicate reward and no resource growth. Mark unavailable hardware/browser tests unverified.

## Prompt 88 — V6 final evidence gate and implementation backlog handoff

Run document, prompt, asset, code, schema, CI, build, browser and vertical-slice gates. Produce a traceability report, critical-path backlog, exact build/test evidence, known issues, migration risk, performance captures and explicit release/no-release decision. Update `BUILD_STATUS.md`, `AGENT.md`, README and master plan. V6 is the final broad planning layer: do not propose V7 for speculative features. New gaps require reproducible evidence and a bounded change request under the scope policy.

## Rules for every V6 prompt

- Never infer implementation from a specification or prompt.
- Preserve the last known-good build and existing user save data.
- One cohesive change at a time; show changed files and exact tests.
- No arbitrary refactor while debugging an unrelated feature.
- Keep local-first/offline single-player scope.
- No fake placeholders, invented assets, fabricated benchmarks or synthetic playtester quotes.
- Update requirement IDs, tests, `AGENT.md` and `BUILD_STATUS.md` honestly.
