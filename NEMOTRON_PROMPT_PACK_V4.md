# Solara Bay: Afterglow — NVIDIA Nemotron 3.5 Super VL Prompt Pack V4

Run after prompts 00–42. First read `AGENT.md`, `MASTER_BUILD_PLAN.md`, `V4_FEATURE_COVERAGE_AUDIT.md`, `GAMEPLAY_SYSTEM_INTEGRATION_SPEC_V4.md`, `PRODUCTION_RUNTIME_RELEASE_SPEC_V4.md` and `V4_CONTENT_BALANCE_PLAYTEST_SPEC.md`. V4 is the last planned scope pass before implementation-led development. Execute one prompt at a time and follow all acceptance gates.

## Prompt 43 — V4 final scope and implementation truth audit

Inspect the complete repository and compare every V1–V4 requirement against files, runtime behaviour and tests. Produce an evidence matrix (`Verified`, `Implemented-unverified`, `Partial`, `Designed only`, `Missing`, `Blocked`, `Deferred`). Find any additional genuinely necessary gap, but classify it by launch-criticality and dependency. Do not expand scope with speculative features. Update the coverage audit and propose a small implementation sequence. No code changes until the baseline report is complete.

## Prompt 44 — Core-loop, first-hour and game-feel design

Using `GAMEPLAY_SYSTEM_INTEGRATION_SPEC_V4.md`, define the moment, short, session and campaign loops. Map the first 15 minutes, first hour, first chapter and first free-roam session. Define player verbs, feedback, objective readability, failure recovery, control responsiveness and quality gates. Use existing story and feature scope; do not add new systems just to fill the plan. Produce a playtestable first-hour flow and tests before implementation.

## Prompt 45 — Typed system contracts and cross-system event integration

Inventory all systems and define owned interfaces, typed commands/events, stable IDs, payload validation, event ordering and idempotency. Implement only the first needed integration path (choose one based on dependency analysis), with tests. UI may not grant rewards or mutate authoritative game state. Ensure mission, economy, crime, vehicle and save ownership are explicit. Avoid an untyped global event bus or broad rewrite.

## Prompt 46 — Player interaction grammar and world service completeness

Audit all world interactions. Standardize range, line of sight, priority, prompt, tap/hold, cancel, blocked state, animation/audio feedback and accessibility alternatives. Implement one full service interaction end-to-end, including insufficient funds, cancel, success, save and controller navigation. Remove dead buttons and state clearly when a service is not yet available.

## Prompt 47 — Camera, player feel and motion comfort

Define and implement camera states for on-foot, sprint, vehicle, interior, aim and cinematic use as each mode becomes available. Add collision/occlusion handling, sensitivity/inversion, FOV, shake and motion-reduction controls. Test frame-rate independence, camera clipping, pointer-lock denial, pause/resume and accessibility. Do not add camera modes without a working gameplay use case.

## Prompt 48 — Faction, reputation and persistent consequence integration

Implement a small verified vertical slice connecting one faction, one relationship, one story flag, one district/service consequence and save migration. Define standing thresholds, visible player feedback, recovery/forgiveness and lockout protection. Ensure mission replay cannot rewrite persistent outcomes or duplicate rewards. Do not build a vague reputation score with no concrete consequences.

## Prompt 49 — Dynamic encounter director and event scheduling

Implement a bounded, seeded encounter scheduler with district/time/weather/progress constraints, cooldowns, safe spawn volumes, performance cap, mission conflict protection and cleanup. Include a setting to reduce surprise events. Test event repetition, player proximity, chunk loading, mission reservation and reload. Avoid spawning events directly on the player or blocking the main objective.

## Prompt 50 — Player identity, wardrobe, loadouts and equipment UX

Define stable cosmetic/equipment IDs, appearance slots, outfit presets, loadouts, service flow, inventory rules and save migration. Implement one complete original outfit/equipment workflow using actual assets. Validate rig compatibility, animation/collision bounds, purchase/cancel/insufficient funds and persistence. No placeholder clothes or fake inventory entries.

## Prompt 51 — Asset pipeline and production import validation

Establish the DCC-to-GLB/GLTF pipeline from `PRODUCTION_RUNTIME_RELEASE_SPEC_V4.md`. Define units, axes, pivots, material naming, collision proxies, skeleton/clip naming, LODs, texture formats, compression fallbacks, asset metadata and license provenance. Build an automated validation/test scene using one real model. A prompt, screenshot or static image is not a production 3D asset. If the model cannot create binary assets, create a real generator script or mark the asset pending.

## Prompt 52 — Streaming, memory ownership and rendering quality tiers

Implement chunk states, request coalescing/cancellation, resource ownership/disposal, loading error recovery and measured memory budgets. Add Low/Medium/High presets and a safe fallback. Profile CPU/GPU bottlenecks, draw calls, triangles, long tasks, p95/p99 frame time and long-session resource growth. Keep input responsive before preserving decorative effects. Do not promise FPS without hardware-specific results.

## Prompt 53 — Economy, campaign pacing and playtest balancing

Use `V4_CONTENT_BALANCE_PLAYTEST_SPEC.md`. Simulate low-spend, collector, retry-heavy and story-only playthroughs. Implement a transaction ledger and reward-once tests. Check soft-lock risk, mandatory costs, reward pacing, optional sinks and mission variety. Conduct a structured first-hour playtest and record real findings. Do not invent participant feedback or results.

## Prompt 54 — Audio, animation and feedback integration pass

Audit audio/animation event ownership and synchronization. Define priority, concurrency, spatial attenuation, mixing, dialogue/subtitles, interaction feedback, animation fallback and interruption rules. Implement one representative character interaction, one vehicle interaction and one mission result with original/licensed assets. Include reduced motion, subtitle and audio controls. Do not leave missing clips capable of soft-locking gameplay.

## Prompt 55 — Platform matrix, deployment and browser lifecycle

Build a tested browser/device support matrix. Validate WebGL 2, input, audio unlock, visibility changes, context loss, storage quota, DPR changes, fullscreen/pointer lock, service worker/cache behaviour if used, and production base path. Generate a genuine lockfile from a clean install and run `npm ci` and production build. Add build IDs, immutable asset manifest/version, cache invalidation and rollback instructions. Report actual browsers/devices tested.

## Prompt 56 — Legal, privacy, accessibility and public-release review

Prepare a human-review checklist for title/trademark, original IP, asset/audio/font/dependency licenses, age rating/content descriptors by region/storefront, privacy and terms, credits and support details. Verify accessibility claims on the actual game: keyboard-only, controller, subtitles, focus order, contrast, scalable text, reduced motion, remapping and localization. Keep local-first/no-telemetry promises truthful. This prompt prepares evidence and identifies review needs; it must not claim legal certification.

## Prompt 57 — Final content-complete playthrough and release-candidate gate

Run a complete clean-save playthrough, chapter transitions, all launch-critical activities, save export/import/recovery, achievement/replay checks, low/high settings, browser matrix, controller disconnect, mission interruption, chunk-load failure and 30–60 minute soak. Reconcile all findings with `BUILD_STATUS.md`. Produce a release/no-release decision, known-issues list, build hash, asset/dependency license status, performance evidence, rollback and recovery instructions. Do not label planned systems complete or claim a release candidate if a blocking gate fails.

## Rules for every V4 prompt

- Read the current `BUILD_STATUS.md` and inspect source before editing.
- Treat `MASTER_BUILD_PLAN.md` as source of truth; if a requirement is ambiguous, document the smallest safe assumption.
- One bounded vertical slice per prompt. Preserve existing working behaviour and saves.
- Do not add empty modules, fake controls, mock assets, TODO gameplay or made-up test evidence.
- Use original or properly licensed creative assets; retain provenance records.
- Run relevant syntax, unit, integration, asset, content and production build checks.
- Update `BUILD_STATUS.md`, `AGENT.md`, README and master document after each completed milestone.
- Distinguish design completion, implementation, verification and release approval.
- If a task is blocked by missing hardware, runtime, tool or source assets, explain the exact blocker and continue with safe work that can be completed.
