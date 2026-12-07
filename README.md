# Solara Bay: Afterglow

An original, desktop-first, browser-based open-world action-driving game. The current executable build is a vertical slice, not a finished commercial-scale game. V2–V5 documentation define a much larger production target; planned features must not be mistaken for implemented features.

## Run locally

**Requirements:** Node.js 22.12+ and npm. A desktop browser with WebGL 2 / hardware acceleration is recommended.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). To create a production build:

```bash
npm run build
npm run preview
```

Validate the included visual asset manifest (Python 3 standard library only):

```bash
python tools/validate_project_assets.py
```

## Controls in build 0.1

| Input | Action |
|---|---|
| W / A / S / D | Walk or drive |
| Mouse | Rotate third-person camera after clicking the game view |
| Shift | Sprint on foot |
| F | Enter / exit the orange coupe |
| E | Interact with the mission contact / checkpoint guidance |
| Space | Brake / handbrake while driving |
| Esc | Pause / resume |
| P | Save locally |
| F3 | Toggle FPS readout |

## Current playable slice

- Procedural 3D coastal city block with roads, buildings, boardwalk, piers and palms.
- Third-person player movement and simple arcade vehicle handling.
- Generated traffic and wandering pedestrian agents.
- Day/night lighting cycle and animated stylized water.
- Marina Relay mission with three checkpoints, a basic police pursuit and a cash reward.
- Minimap, wanted-level display, health/cash HUD, pause/completion screens.
- Local browser save using `localStorage`.
- Adaptive pixel-ratio reduction when observed frame rate remains low.

## Source-of-truth documents

- [`MASTER_BUILD_PLAN.md`](./MASTER_BUILD_PLAN.md) — complete master bible, V1–V5 specifications, prompt references and source appendices.
- [`V2_EXPANSION.md`](./V2_EXPANSION.md) — core feature bible for gameplay breadth, city systems, assets and performance.
- [`NEMOTRON_PROMPT_PACK_V2.md`](./NEMOTRON_PROMPT_PACK_V2.md) — prompts 00–27.
- [`V3_COVERAGE_AUDIT.md`](./V3_COVERAGE_AUDIT.md) — third-pass production and feature gap audit.
- [`NEMOTRON_PROMPT_PACK_V3.md`](./NEMOTRON_PROMPT_PACK_V3.md) — prompts 28–42; run one at a time.
- [`NARRATIVE_AND_MISSION_PIPELINE.md`](./NARRATIVE_AND_MISSION_PIPELINE.md) — story, mission and activity authoring.
- [`WORLD_SIMULATION_SPEC.md`](./WORLD_SIMULATION_SPEC.md) — NPC routines, traffic, encounters and world-state lifecycle.
- [`BROWSER_SECURITY_ACCESSIBILITY_SPEC.md`](./BROWSER_SECURITY_ACCESSIBILITY_SPEC.md) — browser, security, privacy, saves, localization and accessibility.
- [`CONTENT_AUTHORING_KIT.md`](./CONTENT_AUTHORING_KIT.md) — reusable data templates and validation rules.
- [`TEST_AND_RELEASE_MATRIX_V3.md`](./TEST_AND_RELEASE_MATRIX_V3.md) — repeatable tests and release criteria.
- [`ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md`](./ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md) — achievements, controller/display compatibility and refresh-rate support.
- [`CI_AND_CONTENT_VALIDATION.md`](./CI_AND_CONTENT_VALIDATION.md) — CI and content validation plan.
- [`FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md`](./FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md) — scope boundaries and intentionally deferred systems.
- [`V4_FEATURE_COVERAGE_AUDIT.md`](./V4_FEATURE_COVERAGE_AUDIT.md) — final feature coverage pass and system-level acceptance scenarios.
- [`GAMEPLAY_SYSTEM_INTEGRATION_SPEC_V4.md`](./GAMEPLAY_SYSTEM_INTEGRATION_SPEC_V4.md) — shared events, system ownership, core loops and interaction integration.
- [`PRODUCTION_RUNTIME_RELEASE_SPEC_V4.md`](./PRODUCTION_RUNTIME_RELEASE_SPEC_V4.md) — asset pipeline, streaming, performance, browser deployment, security and release gates.
- [`V4_CONTENT_BALANCE_PLAYTEST_SPEC.md`](./V4_CONTENT_BALANCE_PLAYTEST_SPEC.md) — content variety, economy balancing and structured playtest process.
- [`V4_CHANGE_CONTROL_AND_SCOPE_LOCK.md`](./V4_CHANGE_CONTROL_AND_SCOPE_LOCK.md) — scope-freeze, priorities and change control.
- [`NEMOTRON_PROMPT_PACK_V4.md`](./NEMOTRON_PROMPT_PACK_V4.md) — prompts 43–57; the full project now has prompts 00–72.
- [`ASSET_PRODUCTION_BIBLE.md`](./ASSET_PRODUCTION_BIBLE.md) — production asset standards.
- [`AGENT.md`](./AGENT.md) — instructions for future coding agents.
- [`BUILD_STATUS.md`](./BUILD_STATUS.md) — actual verification status.
- [`ASSET_LICENSES.md`](./ASSET_LICENSES.md) — asset origin and dependency license record.

## Original assets

`public/assets/` contains original generated concept art, logo/wordmark SVGs, UI/gameplay symbol sheets, a city layout diagram, the V3 planned architecture diagram, the V4 production pipeline diagram, the V5 evidence-gates and content-completeness diagrams, and an asset manifest containing file sizes and SHA-256 hashes. Planning diagrams are not runtime geometry. The concept image is not a production 3D scene.

## Important limitations

The current prototype does not yet contain achievements, advanced controller/display support, CI automation, the complete campaign, all seven districts, functional interiors, full combat/inventory, six-level law-enforcement behaviours, advanced traffic/NPC schedules, production 3D assets/rigs/animation clips, the complete economy, water/aircraft gameplay, complete radio/audio, multi-slot IndexedDB saves or release QA. V2–V5 describe these as targets, not delivered features.

The art-direction image is original concept art. The live city is procedural geometry and does not yet match that image's fidelity. Performance depends on browser, GPU, drivers, display resolution and background workload; no universal smoothness guarantee is possible.

## V5 planning boundary

V5 is the final planned broad coverage pass before implementation-led development. It adds measurable content completeness, interaction contracts, deterministic simulation/replay, save resilience, security/supply-chain controls, performance targets and player support operations. The current executable source is still build 0.1.0; V1–V5 documents and prompts are specifications, not implemented features. Do not keep expanding scope by default: use `V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md` for proposals and prioritize verified vertical slices.


## V5 remaining-gap closure

- [`V5_REMAINING_GAP_AUDIT.md`](./V5_REMAINING_GAP_AUDIT.md) — evidence-based V5 audit and scope boundary.
- [`V5_GAME_CONTENT_AND_ACTIVITY_MATRIX.md`](./V5_GAME_CONTENT_AND_ACTIVITY_MATRIX.md) — campaign, activity and district quality targets.
- [`V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md`](./V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md) — NPC, prop, vehicle and service interaction contracts.
- [`V5_SIMULATION_REPLAY_AND_SAVE_CONTRACT.md`](./V5_SIMULATION_REPLAY_AND_SAVE_CONTRACT.md) — simulation time, seeds, replay, save transactions and migration.
- [`V5_SECURITY_SUPPLY_CHAIN_AND_DATA_THREAT_MODEL.md`](./V5_SECURITY_SUPPLY_CHAIN_AND_DATA_THREAT_MODEL.md) — threat model, privacy and build provenance.
- [`V5_RENDERING_PERFORMANCE_AND_PLATFORM_BUDGETS.md`](./V5_RENDERING_PERFORMANCE_AND_PLATFORM_BUDGETS.md) — measurable performance targets and browser support matrix.
- [`V5_PLAYER_SUPPORT_AND_RELEASE_OPERATIONS.md`](./V5_PLAYER_SUPPORT_AND_RELEASE_OPERATIONS.md) — support diagnostics, release, updates and rollback.
- [`V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md`](./V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md) — final product scope and evidence rules.
- [`NEMOTRON_PROMPT_PACK_V5.md`](./NEMOTRON_PROMPT_PACK_V5.md) — prompts 58–72; project total is 73 prompts (00–72).
- [`V5_HANDOFF_VALIDATION.md`](./V5_HANDOFF_VALIDATION.md) — exact static checks and unverified runtime gates.

V5 closes the broad specification pass. The executable game is still build 0.1.0. Implement and verify the existing plan; do not generate another feature-version document by default.
