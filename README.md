# Solara Bay: Afterglow

An original, desktop-first (with gamepad and responsive mobile touch support), browser-based 3D open-world action-driving game built with Three.js, Rapier3D WASM physics, procedural Web Audio, and IndexedDB Schema v3 local persistence. The current executable build (`sb-afterglow-v6-0.1.0`) is a playable vertical-slice MVP; full production voice-over, recorded radio stems, optional external character GLB rigs, and hardware-GPU telemetry captures remain pending.

## Run locally

**Requirements:** Node.js 22.12+ and npm. A desktop browser with WebGL 2 / hardware acceleration is recommended.

```bash
npm install
npm run dev
```

Open `http://localhost:3000/` (append `?autostart=1` to jump directly into gameplay or `?safeMode=1` to force the Low preset). To test, validate, and build for production:

```bash
for f in $(find src tests -name '*.js'); do node --check "$f" || exit 1; done
npm test
npm run build
npm run preview
python3 tools/validate_project_assets.py
```

## Controls in build 0.1.0

| Input | Action |
|---|---|
| W / A / S / D (or Arrows) | Walk or steer/drive (remappable in Settings) |
| Mouse / Right-Click | Rotate camera / Aim down sights (ranged) or Guard & timed Parry (melee) |
| Shift / X / C / Z | Sprint (or vehicle boost) / Walk toggle / Crouch (or dive aircraft) / Prone |
| F / E / G | Enter or exit car, boat, or plane / Interact, talk, shop, start job / Take cover |
| R / Q / L-Ctrl / Left-Click | Reload / Tap Q swap or Hold Q Weapon Wheel / Dodge roll (i-frames) / Attack or fire |
| Space | Jump on foot (or dodge while aiming) / Handbrake in vehicle |
| M / / / Esc | Full interactive GPS map / Settings panel / Pause menu |
| B / L / H / T / P / F3 | Radio / Headlights / Horn / Cycle weather / Quick-save / Toggle telemetry HUD |

## Current playable slice

- **7-district procedural coastal city** (`252×252m` urban grid + Coral Keys islands) with `WorldStreamer` 4×4 spatial chunks (`near`/`mid`/`far` impostors), 4 enterable 3D interiors (`Marina Auto Works`, `Marina Loft`, `Boardwalk Armory`, `Club Afterglow`), and day/night + dynamic weather cycles.
- **On-foot & multi-vehicle locomotion**: walking, sprint/stamina, crouch, prone, dodge roll with i-frames, swimming, vault/ledge climb, 29-clip `CharacterAnimator` with 2-bone off-hand IK and held 3D weapons, catalog cars/motorcycles (`vehicleCatalog`) with clearcoat paint, coastal speedboat (`BoatController`), and Sunbird light aircraft (`AircraftController`).
- **AI, law enforcement & hybrid combat**: `SIDEWALK_GRAPH` pedestrian AI with schedules and bounded panic, traffic AI with junction signals, witness-gated 0–5★ `WantedSystem` pursuit/roadblocks/hide-spots, clinic/safehouse death respawn, precinct arrest + impound loop, melee combos + guard/timed parry + staggered finisher takedowns, hitscan hitzone firearms with recoil patterns & hitstop, cover, and textured GPU-pooled slash ribbons, muzzle flashes, tire skids, decals, and ragdolls.
- **Campaign, activities, pickups & economy**: 7 story missions with `preconditions`, ranks, and checkpoint retry; 7 replayable side activities; health/armor/ammo/cash pickups + 10 vinyl collectibles; atomic cash ledger (`rewardOnce`), vehicle/upgrade/paint/weapon/food/outfit/safehouse shops with live 3D showcase orbit previews.
- **Audio, UI, controls & persistence**: 8-bus Web Audio synthesizer (`AudioManager` / `AudioSystem`), 4-tick hitmarkers, directional damage arcs, wanted search timer bar, projected objective chevron/distance, hold-`Q` slow-motion radial `WeaponWheel`, rotating circular minimap, full interactive map + GPS routing, keyboard/gamepad focus management (`MenuFocusManager`), synced remappable desktop keybinds, gamepad calibration, responsive touch joystick + `#touch-look-zone`, and 4-slot IndexedDB (`solara-bay-db`) Schema v3 saves with rotating backups and JSON import/export.
- **System contracts & automated checks**: typed `EventBus` schema validation (`EVENT_CONTRACTS`), `DayNightSystem` single-owner atmosphere invariant, `WantedSystem` heat suppression contracts, semantic `InputManager` intents, centralized storage in `SaveManager.js`, and 53 passing tests (`npm test`, including 5 seeded golden scenarios).

## Source-of-truth documents

- [`agent.md`](./agent.md) — complete codebase architecture, systems, UI, data schemas, and cheat sheet.
- [`docs/performance-gate-report.md`](./docs/performance-gate-report.md) — headless Chromium/SwiftShader profiling baseline and hardware-GPU pending notice.
- [`docs/specs/BUILD_STATUS.md`](./docs/specs/BUILD_STATUS.md) and [`docs/specs/RELEASE_NOTES.md`](./docs/specs/RELEASE_NOTES.md) — implementation and verification ledger.
- [`ASSET_LICENSES.md`](./ASSET_LICENSES.md) — asset origin, SHA-256 manifest notes, and `PENDING` external audio/rig tracking.
- [`docs/specs/MASTER_BUILD_PLAN.md`](./docs/specs/MASTER_BUILD_PLAN.md) — V1–V5 specifications and planning prompts (`00`–`72`).

## Original assets

`public/assets/` contains original concept art, logo/wordmark SVGs, UI/gameplay symbol sheets, architecture/pipeline diagrams, and `asset-manifest.json` verified by `tools/validate_project_assets.py`. Planning diagrams are not runtime geometry, and the concept image is not a production 3D scene.

## Important limitations

- **Audio & character art assets:** Live studio voice-over stems, recorded radio music files, and an authored external GLTF/GLB character rig (`player_rig.glb`) remain `PENDING` in `ASSET_LICENSES.md`; procedural Web Audio synthesis and the procedural articulated character model are active in the build.
- **Hardware GPU & cross-browser profiling:** Live Chromium performance captures in `docs/performance-gate-report.md` were recorded under SwiftShader software WebGL (`20–23 FPS` composite loop), and headless container runs without Playwright cannot execute live WebGL browser tests; real hardware GPU benchmarks (`60 FPS` mid-range target), multi-browser matrices, and 30–60 minute hardware soak sessions remain pending.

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
