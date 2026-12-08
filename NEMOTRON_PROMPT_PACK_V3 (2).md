# Solara Bay: Afterglow — NVIDIA Nemotron 3.5 Super VL Prompt Pack V3

Run these prompts after the V2 prompts and after reading `AGENT.md`, `MASTER_BUILD_PLAN.md`, `V2_EXPANSION.md`, `V3_COVERAGE_AUDIT.md`, and the relevant V3 spec. Execute one prompt at a time. Never claim planned systems are implemented.

## Prompt 28 — Third coverage audit and implementation truth

You are continuing an original browser-based single-player game. Read all project docs, inspect every source file and asset, then compare the actual implementation against V1/V2/V3. Produce a matrix with `Implemented`, `Implemented-unverified`, `Partially implemented`, `Designed only`, `Missing`, `Blocked`, and evidence. Find overlooked requirements beyond the documents too. Add them to the correct spec and update all indexes. Do not code until the audit and risks are clear. Preserve the original creative direction and all working behaviour.

## Prompt 29 — Story bible, timeline and continuity system

Create the original story-world bible using `NARRATIVE_AND_MISSION_PIPELINE.md`. Establish the setting timeline, chapter arc, factions, original cast, relationship graph, district histories, character voice rules and continuity ledger. Do not borrow characters, names, scenes, missions, dialogue, plot beats or recognizable combinations from GTA or another franchise. Create data files only after documenting the schema. Add continuity checks and a review checklist. Do not fabricate voice assets.

## Prompt 30 — Mission authoring format and validator

Implement a data-driven mission objective graph and validator based on the narrative pipeline. Validate unique IDs, valid references, reachability, prerequisite logic, reward-once IDs, story flags, completion/failure paths, checkpoint recovery, cleanup and replay rules. Create one original greybox test mission, wire it into the current runtime, and test normal completion, every failure path, retry, abort, save/load and replay. No dead markers or fake mission buttons.

## Prompt 31 — District content contract and world simulation LOD

Implement district manifests and the simulation layers in `WORLD_SIMULATION_SPEC.md`. Create one district as a complete reference slice: road graph, sidewalk routes, anchors, landmark, ambience, service locations, safe paths, traffic profile and NPC schedule profile. Build validators for graph reachability and emergency access. Add deterministic seeds and scenario launchers. Profile before expanding to all districts.

## Prompt 32 — NPC schedules, crowd behaviour and persistent actors

Implement NPC schedule data, near/district/distant fidelity tiers, perception, ambient barks, flee/investigate/recover states and mission actor reservations. Mission actors must never disappear through ambient crowd culling. Add stuck-agent recovery and crowd collision safeguards. Test schedule transitions, save/load and player-caused events. Do not increase population count before profiling.

## Prompt 33 — Activities and emergency/service mission families

Implement one complete activity vertical slice for each approved family in the content bible, but only one at a time. Begin with passenger/courier service or another low-risk activity. Add unique rules, scoring, fail/retry, one-time rewards, accessibility alternatives, actor/vehicle spawning and cleanup. Then add emergency response, racing, stunts, discovery, business and venue activities in dependency order. Every activity must have automated scenarios.

## Prompt 34 — Economy, rewards and progression balance

Build a tunable economy data sheet and ledger. Implement stable transaction IDs and exactly-once rewards. Prevent duplicate payouts via replay, retry, reload, import or tab interruption. Balance main mission progression so optional grinding is not required. Test low-money, high-spend and high-earning routes, property costs, repair costs and business income. Add no premium currency or monetization.

## Prompt 35 — Complete UI, onboarding and localization architecture

Audit all screens and interaction states. Implement a skippable tutorial and discoverable controls. Add full menu focus order, keyboard/controller navigation, empty/loading/error/confirmation states and consistent back behaviour. Move visible strings to keyed locale data. Add subtitle controls, HUD scale, contrast and reduced motion. Only claim Urdu/Arabic RTL support after shaping, mixed-direction and font-coverage tests pass. Remove every dead control.

## Prompt 36 — Browser security, storage and recovery hardening

Implement the requirements in `BROWSER_SECURITY_ACCESSIBILITY_SPEC.md`. Pin dependencies and lockfile; validate all imported data and asset manifests; add safe CSP guidance for the actual deployment; replace fragile save writes with versioned IndexedDB, backup, migration, export/import preview and rollback. Test quota errors, private storage denial, refresh, tab suspend/resume, pointer lock, controller disconnect and WebGL context loss. Do not add telemetry, accounts or remote scripts.

## Prompt 37 — Asset manifest and production art validation pipeline

Create an asset manifest generator and validators. Verify asset existence, hash, size, license/provenance, model bounds, scale, pivots, material count, texture dimensions, compression, LOD links and animation naming. Create Blender Python generator scripts only when they output real inspectable assets and can be run in the available environment. Do not represent concept images or primitive geometry as production 3D art. Include original source files and record asset status truthfully.

## Prompt 38 — Audio, radio and cinematic content pipeline

Implement audio buses, spatial emitters, ambience layers, surface footsteps, vehicle profiles, radio station data, dialogue metadata, subtitles, ducking and interior/exterior transitions. Use only original or properly licensed music and sounds. Add mute/no-music accessibility. Create one fully working sample radio station using legally cleared assets or original generated material; do not use copyrighted songs or imitate real stations. Add skippable cinematic camera tracks and test audio gesture restrictions.

## Prompt 39 — Playtest, accessibility and balance verification

Run the exact tests from `TEST_AND_RELEASE_MATRIX_V3.md`. Include first-time users, keyboard/mouse, controller, low-spec target, reduced-motion, subtitles and supported locales. Record the test setup and all outcomes. Identify unclear objectives, poor mission pacing, exploit paths, softlocks, unbalanced rewards and accessibility failures. Do not claim a pass when tests were not executed. Turn each failure into a reproducible issue and fix in priority order.

## Prompt 40 — Performance, production hosting and release candidate

Profile the game using the prescribed repeatable scenarios. Optimize measured bottlenecks: draw calls, geometry, texture memory, shader cost, AI, pathfinding, physics, garbage collection and streaming. Test a clean lockfile install, production build, preview and deployed base path. Verify cache invalidation, offline behaviour if enabled, browser lifecycle, save recovery and a 30–60 minute soak. Produce a release candidate report with hardware/browser matrix, known issues, build hash, asset license record and rollback steps. Never promise perfect smoothness on untested hardware.

## Rules for every V3 prompt

- Start by inspecting current code and status; never assume a feature exists because a menu or document mentions it.
- Preserve working behaviour and saves. Back up or commit before invasive changes.
- Make one bounded, playable change per prompt.
- Do not leave placeholders, TODO stubs, fake controls or invented asset paths in accepted work.
- Do not add empty modules merely to imitate an architecture diagram.
- Run all applicable tests and record actual results.
- Update `BUILD_STATUS.md`, `AGENT.md`, README and the master document after every milestone.
- If a tool, model or runtime cannot create a required binary asset, create a valid script/brief, mark the asset pending and state the exact blocker.

## Prompt 41 — Achievements, controller calibration and display compatibility

Implement the approved local achievements/challenge records and the input/display requirements in `ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md`. Add stable event IDs, unlock-once logic, save migration, controller hot-plug, dead-zone/sensitivity settings, optional vibration, responsive HUD safe areas and high-refresh independent simulation. Test keyboard/mouse, supported controllers, 16:10 and ultrawide layouts, pointer-lock denial and different refresh rates. Do not claim mobile support unless actual devices and essential touch flows pass.

## Prompt 42 — CI, content validation and scope lock

Implement the pipeline in `CI_AND_CONTENT_VALIDATION.md` without inventing test suites or lockfile integrity values. First establish a real clean dependency install and generate a genuine package lock. Add CI jobs with accurate names for syntax, unit tests, asset/content validation and production build. Add mission/string/ID/asset-reference validators as data systems arrive. Follow `FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md` and require explicit scope review for multiplayer, cloud, UGC, mod downloads, mobile parity or monetization. Produce a scope-change report, not an unbounded list of new ideas.
