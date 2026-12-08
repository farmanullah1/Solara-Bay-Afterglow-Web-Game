# Solara Bay: Afterglow — NVIDIA Nemotron 3.5 Super VL Prompt Pack V5

**Run after prompts 00–57. V5 prompts are 58–72.** Read `AGENT.md`, `MASTER_BUILD_PLAN.md`, `BUILD_STATUS.md`, the V5 audit and each referenced V5 specification before acting. V5 is the final specification closure pass for the defined offline desktop single-player target. It is not permission to keep inventing features. Execute one prompt at a time and show evidence.

## Global V5 rule

Do not claim V5 systems are implemented because this prompt pack exists. Inspect the actual source. Preserve working features and save data. Avoid a broad rewrite. Every prompt must end with changed files, commands run, exact test results, unresolved issues, current status and next safe task. If a capability cannot be validated in the current environment, mark it unverified and provide the reproducible command/test needed.

## Prompt 58 — Evidence-based V5 gap audit and plan freeze

Read the complete repository and all V1–V4 specifications. Compare each release requirement with runtime code, tests, actual assets and build evidence. Use statuses `Verified`, `Implemented — unverified`, `Partial`, `Designed only`, `Missing`, `Blocked` and `Deferred`. Use `V5_REMAINING_GAP_AUDIT.md` as the gap taxonomy. Find only gaps that materially threaten the defined desktop, local-first, single-player release. Do not propose new optional systems. Output a traceability matrix, dependency order, critical path and a frozen launch scope. Do not change runtime code in this prompt.

## Prompt 59 — Authored campaign and activity content matrix

Use `V5_GAME_CONTENT_AND_ACTIVITY_MATRIX.md`. Create a data-driven inventory for every planned main mission, side activity family, district activity, collectible type and completion category. Give stable IDs, narrative purpose, mechanics, dependencies, rewards, failure/retry paths, required assets/audio/localization and tests. Detect duplicates and filler. Validate all references. Do not fabricate completed content; mark records as authored, implemented, tested or pending. Produce the first complete content matrix and identify the smallest representative set to implement next.

## Prompt 60 — NPC and world interaction grammar

Use `V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md`. Audit all current interaction paths and define a common contract for NPCs, vehicles, doors, service points, pickups and world props. Implement one complete representative NPC interaction and one service/object interaction end to end. Include selection priority, range, visibility, input-device hints, cancel, blocked state, animation/audio/UI feedback, persistence and tests. Remove or clearly mark fake/dead prompts. Do not create a giant interaction framework before a real vertical slice proves the interface.

## Prompt 61 — NPC perception and systemic response validation

Audit perception and response rules for sight, hearing, distance, relationship, routine and mission ownership. Define testable state transitions for ambient, noticed, responding, fleeing, helping, reporting and returning to routine. Ensure NPCs do not see through walls or know hidden player state without a designed rule. Implement only the highest-value missing behaviour and add seeded scenario tests. Record population/AI update budgets for distant actors.

## Prompt 62 — Deterministic simulation clock and replay harness

Use `V5_SIMULATION_REPLAY_AND_SAVE_CONTRACT.md`. Separate render delta from fixed simulation ticks, add subsystem-specific seeds and stable entity IDs where necessary, and build a simple replayable test scenario using input commands and assertions. Record build/environment metadata. Do not claim cross-device bit-identical physics. Add a regression test that reproduces one previously identified gameplay bug or a known mission route.

## Prompt 63 — Save transactions, backups and migration fixtures

Implement the V5 save contract in a bounded slice. Use transactional writes, previous known-good generation, canonical schema validation, checksums/integrity marker, migration fixtures, safe import/export and quota failure handling. Never replace an active save until the imported or migrated candidate validates. Test interrupted writes, corrupted payloads, oversized files, invalid IDs and migration failure. Keep local-only behaviour; do not add a cloud account.

## Prompt 64 — Player onboarding and first-session completion audit

Audit the actual first 15 minutes and first hour against V4 game-feel requirements. Confirm that movement, driving, interaction, map, mission objectives, recovery, save and pause are taught in context. Add accessible hints, skip/replay tutorial controls and remapping discoverability. No tutorial step may require an unimplemented system or block free roam. Validate the full flow from a clean save with keyboard/mouse and controller where available.

## Prompt 65 — Campaign/activity quality and progression stress test

Use the V5 content matrix and V4 balance specification. Build deterministic playthrough scenarios for story-only, optional-spend, retry-heavy and collector styles. Check reward-once rules, mandatory costs, mission variety, time-to-unlock and no-softlock routes. Produce a balance report from simulation/test data; do not invent playtester quotes or results. Only adjust values after identifying the specific player problem.

## Prompt 66 — Security threat model and safe content ingestion

Use `V5_SECURITY_SUPPLY_CHAIN_AND_DATA_THREAT_MODEL.md`. Audit all DOM rendering, URL handling, save import/export, asset decoding and archive/content ingestion. Replace unsafe string-to-HTML paths with safe text handling. Enforce file-size/schema/ID/numeric limits. Add malformed input tests and static checks. Do not implement downloadable mods or execute user-supplied scripts.

## Prompt 67 — Dependency, license and build-provenance audit

Generate a genuine package lock with the project’s package manager from a clean environment. Review direct/transitive dependency licenses and advisories; do not blindly upgrade. Record package versions, build toolchain, asset provenance, font/audio/model rights and a software bill of materials for the release candidate. Inspect lifecycle scripts. Run clean install/build commands and record exact results. Do not fabricate legal approval or reproducible-build evidence.

## Prompt 68 — Performance capture and reference-profile tuning

Use `V5_RENDERING_PERFORMANCE_AND_PLATFORM_BUDGETS.md`. Implement or improve the development performance capture overlay and repeatable benchmark route. Capture p50/p95/p99 frame time, average FPS, long tasks, entity counts, draw calls, visible triangles, chunk/memory trends and asset failures. Test Low/Medium/High presets on named reference hardware. Optimize measured bottlenecks only and compare before/after traces. If hardware is unavailable, provide the test harness and mark device results unverified.

## Prompt 69 — Browser resilience and recovery UX

Test WebGL2 unavailable/lost, audio autoplay blocked, storage denied/quota exhausted, tab suspension, pointer lock denied, asset load failure, window/DPR changes, controller disconnect and cache mismatch. Add understandable recovery, retry, settings fallback and exit paths. Ensure no blank-screen trap. Keep the supported browser matrix factual and label untested browsers unverified.

## Prompt 70 — Accessibility and localization verification pass

Audit input remapping, keyboard-only flow, gamepad navigation, focus, readable subtitles, scalable UI, contrast, non-colour information, reduced motion, photosensitivity risks, audio alternatives and localization-key completeness. Validate fallback fonts and long-string layout. Treat RTL as a planned capability only after mirrored layouts are implemented and tested. Do not claim full accessibility based on a checklist alone.

## Prompt 71 — Release operations, player diagnostics and rollback

Use `V5_PLAYER_SUPPORT_AND_RELEASE_OPERATIONS.md`. Create a local-only diagnostic export with preview/redaction, known-issues template, version/build metadata, release notes, staged deployment, immutable asset naming and rollback instructions. Verify old-save upgrade and previous-build recovery. Do not add remote telemetry or automatic diagnostic upload.

## Prompt 72 — V5 final release evidence gate and scope freeze

Run the exact final gate in `V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md`. Perform a clean install/build, asset/content validation, campaign critical-path run, save migration/recovery, browser/input matrix, security tests, performance capture and 30–60 minute soak where hardware allows. Produce a release/no-release decision, traceability report, build/artifact hashes, known issues and rollback plan. Update `BUILD_STATUS.md`, `AGENT.md`, README and master plan. Freeze V5 scope. Do not claim release-ready if any P0/P1 or required environment test is blocked.

## Rules for every V5 prompt

- Inspect current code before editing; never assume a documented feature exists.
- Work in small vertical slices; preserve current controls and working gameplay.
- Do not add placeholder files, fake UI or TODO gameplay and then mark it complete.
- Do not modify save schema without migration fixtures and tests.
- Do not add networking, auth, trackers, ads, cloud, multiplayer or mod execution.
- Use original or properly licensed assets and record their provenance.
- Run the smallest relevant tests after each change, then the full validation suite at gates.
- Update implementation status truthfully and distinguish design, code, verification and release.
