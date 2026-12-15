# Build and verification status

**Status record date:** 14 December 2026  
**Executable build:** `sb-afterglow-v6-0.1.0` vertical slice  
**Planning specification:** V5.0 / V6 vertical-slice integration  
**Overall:** Playable vertical-slice MVP verified with 51 automated tests, Vite production bundle (`116` modules), and asset manifest integrity check; live hardware-GPU profiling and post-refactor Playwright browser smoke remain blocked in this headless container.

## 1. Verification performed for this handoff

| Check | Result | Evidence / limitation |
|---|---|---|
| JavaScript syntax | PASS | `for f in $(find src tests -name '*.js'); do node --check "$f" || exit 1; done` exited 0 across all `src/` and `tests/` files. |
| Automated unit, contract & golden tests | PASS | `npm test` (`node --test tests/*.test.js`): `51 / 51` passed (including Section 14 `EventBus`/`DayNight`/`Wanted`/`Input`/`SaveManager` contracts & 5 seeded golden scenarios). |
| Package JSON parse | PASS | `package.json` parses cleanly; `npm` lock/dependencies present. |
| Asset manifest integrity | PASS | `python3 tools/validate_project_assets.py` confirms all 11 visual assets exist, byte sizes & SHA-256 hashes match, and SVG XML parses. |
| Vite production build | PASS | `npm run build` succeeds (`116` modules transformed, output in `dist/`). |
| Static storage audit | PASS | Verified `localStorage` is referenced only inside `src/persistence/SaveManager.js` (automated test #50). |
| Live browser gameplay (current build) | BLOCKED | Playwright is not installed in this container; prior Dec 14 SwiftShader Chromium capture is recorded in `docs/performance-gate-report.md` (7 scenarios + soak pass under Schema v2). |
| Hardware GPU profiling | NOT RUN | Container provides SwiftShader CPU rasterizer only (`20–23 FPS` composite loop); 60 FPS hardware GPU timings remain unverified. |
| Controller and display testing | PARTIAL | Unit-verified remappable keybinds (`InputManager`), `#touch-look-zone` multi-touch drag (`TouchControls`), and gamepad deadzone/sensitivity calibration (`MenuFocusManager`); physical gamepad/touch hardware & ultrawide/high-refresh QA remain pending. |
| Accessibility / localization | PARTIAL | High contrast, reduced motion, configurable subtitle size/opacity/speaker labels, UI scale, ARIA dialog roles, and `MenuFocusManager` focus traps implemented; formal screen-reader & RTL localization remain pending. |
| Release notes | COMPLETE | Updated `docs/specs/RELEASE_NOTES.md`, `agent.md`, and `README.md`. |

## 2. Actual implementation baseline

Build 0.1 source includes:

- Modular ES module architecture (src/app, src/engine, src/world, src/actors, src/gameplay, src/ui, src/persistence, src/audio, src/data); `src/main.js` is a small bootstrap only.
- Three.js/WebGL2 bootstrap and procedural city geometry.
- Simple on-foot walking/sprinting and third-person camera with damping, shoulder offset, and building collision avoidance.
- One basic drivable coupe plus three additional catalog vehicles (sedan, compact, van) with distinct handling profiles.
- Vehicle enter/exit, engine on/off, damage states, garage repair interaction, and vehicle switching at parked cars.
- Vehicle handling: boost (Shift while driving, depletes/recharges), drift (hard steering at speed), gear shifting (1-5 based on speed), RPM readout, vehicle pitch/roll on acceleration/turns, jump ramps.
- HUD: boost bar (depletes on boost, recharges), gear readout (G1-G5), boosting visual state.
- Lane-based traffic AI with wrap-around, player-avoidance slowdown, traffic-light obedience at junctions, yield rules, inter-vehicle obstacle avoidance, and crash recovery.
- Pedestrian AI with day/night schedules (idle/walk/flee/cross), reckless-driving flee reactions, sidewalk route graph, crosswalk crossings, group walking pairs, and idle points.
- District chunk streaming (4x4 grid, 64x64 units) with distance-based visibility culling, hysteresis, and LOD levels (near/mid/far).
- Day/night streetlight dimming and traffic light state cycling.
- Density scheduler: pedestrian instance count and traffic speed scale by time of day and live FPS (distance LOD).
- Day/night lighting, atmospheric sky dome shader (sunset/night gradient + solar disc + stars), procedural PMREM environment reflections, `PCFSoftShadowMap` (2048px), procedural PBR asphalt/sidewalk textures, neon rooftop bloom strips, clearcoat car paint, and Fresnel/specular animated ocean water.
- **Graphics enhancements (Dec 2026):** Improved water shader with richer color gradients, enhanced sky reflections, tighter sun specular, and animated shoreline foam; expanded neon signage system with 7-color palette, 96 rooftop strips, and 32 vertical storefront signs; brighter warmer street lighting with glow spheres; richer sunset/twilight sky colors; enhanced vehicle paint (lower roughness, higher clearcoat); tuned bloom for more vibrant neon; improved glass building reflections.
- Marina Speedboat (`BoatController`) moored off the Marina pier with tuned water hydrodynamics, wave bobbing, and the Solara Bay Regatta 5-buoy coastal time trial ($650 reward).
- Data-driven mission system (Marina Relay + Coastal Courier + Downtown Collect + Harbor Deliver + Escort Protect + City Race + Heat Escape) with checkpoints, timers, rewards, and completion/failure states.
- Multi-objective mission framework supporting reach/follow/collect/deliver/protect/race/escape/search types, optional objectives, prerequisites, and unlock gating.
- Dialogue UI system with speaker identity, typewriter subtitle effect, and mission contact intro/completion dialogue.
- Mission prerequisite tracking and save/load persistence for completed missions.
- Wanted/police system (heat levels 0-5, witness reports with line-of-sight, pursuit/search/arrest states, escape detection, $500 arrest fine, roadblocks at heat 4+, backup units at heat 3+).
- Economy system (cash wallet, vehicle purchase/ownership, paint colors, performance upgrades, safehouse purchases, reputation by faction) with versioned save data.
- Shop catalog at garage: buy vehicles, paint, upgrades; safehouse save points with purchase gating.
- Reputation factions (Dock Workers, City Council, Street Racers) with mission-completion gains.
- Combat system (melee attacks with hit detection, damage/health for player and pedestrians/police, health regeneration, invulnerability frames, respawn) with equipment catalog (bare hands, crowbar, baseball bat) and purchase system.
- Combat UI feedback (hit/miss indicators, floating damage numbers, low-health warning on health bar, weapon HUD readout, `Q` weapon cycling, police on-foot retaliation).
- Full map screen (M key): GPS route line to active objective, player heading, safehouse/contact/garage markers, zoom/pan, discovered locations.
- Settings panel (/ key): graphics (pixel ratio, shadows, post-processing low/medium/high), audio (master/SFX), accessibility (subtitles, high contrast, reduced motion, UI scale), control display. Settings persist to localStorage.
- Post-processing pipeline (EffectComposer): UnrealBloomPass for neon/light glow, SSAOPass for ambient occlusion/contact shading, FXAAPass for anti-aliasing, OutputPass for ACES tone mapping. Quality presets: Low (off), Medium (SSAO+Bloom), High (SSAO+Bloom+FXAA).
- Procedural Web Audio API audio (engine pitch by speed, siren tones, impact collisions, UI beeps; AudioContext starts on first gesture).
- Audio system (AudioManager): audio buses (music/radio/ambience/sfx/vehicle/ui) with independent volume/mute, original procedural music and radio stations, spatial ambience zones with distance attenuation, ducking for SFX, mix settings persisted to localStorage.
- Radio/music track selection in settings panel.
- Multi-slot IndexedDB persistence (`SaveManager.js`, Schema v3: `autosave`, `slot1`–`slot3`, rotating backups, fragile-transition autosave locks, strict JSON import/export, and centralized client preference helpers).
- Typed `EventBus` contract enforcement (`EVENT_CONTRACTS`), `DayNightSystem` single-owner atmosphere, `WantedSystem` heat suppression/force contracts (`suppressHeat`, `clearHeatSuppression`, `forceHeat`), and semantic `InputManager` intents (`moveAxes`, `crouchHeld`, `proneHeld`, `pitchDownHeld`).
- Hitscan ranged weapons (`Service Pistol`, `Compact SMG`, `Marksman Rifle`), melee combos, cover/suppression, pooled decals/muzzle flashes/ragdolls, clinic/safehouse death respawn, precinct arrest + vehicle impound, 7 replayable side activities, world pickups (`PickupSystem`), food/clinic items, remappable keybindings, `#touch-look-zone` camera drag, and gamepad deadzone/sensitivity calibration.

All modules pass `node --check`, `npm test` (`51/51`), `npm run build` (`116` modules), and `python3 tools/validate_project_assets.py`. Live browser re-smoke and hardware-GPU profiling remain pending outside this headless container.

## 3. Still pending / deferred items

- Production studio voice-over (`voice/*.ogg`), recorded radio stems (`radio/*.ogg`), and external rigged GLB character models (`public/assets/characters/player_rig.glb` marked `PENDING` in `ASSET_LICENSES.md`).
- Hardware GPU profiling on mid-range desktop and mobile browsers (`60 FPS` target validation across `PostProcessor` presets).
- Real screen-reader audit, localization / RTL support, CI workflow automation, and public legal/age-rating review before any public release.

## 4. V3/V3.1 planning deliverables added

| Deliverable | Status |
|---|---|
| Third-pass coverage audit | Included: `V3_COVERAGE_AUDIT.md` |
| Narrative/mission authoring pipeline | Included: `NARRATIVE_AND_MISSION_PIPELINE.md` |
| World simulation specification | Included: `WORLD_SIMULATION_SPEC.md` |
| Browser/security/privacy/accessibility specification | Included: `BROWSER_SECURITY_ACCESSIBILITY_SPEC.md` |
| Content authoring kit | Included: `CONTENT_AUTHORING_KIT.md` |
| Test and release matrix | Included: `TEST_AND_RELEASE_MATRIX_V3.md` |
| Nemotron prompts 28–42 | Included: `NEMOTRON_PROMPT_PACK_V3.md` |
| Achievements/input/display specification | Included: `ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md` |
| CI/content validation plan | Included: `CI_AND_CONTENT_VALIDATION.md` |
| Scope boundaries/deferred systems | Included: `FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md` |
| V3 architecture SVG | Included: `public/assets/world-systems-architecture-v3.svg` |
| Asset integrity manifest | Included: `public/assets/asset-manifest.json` |
| Asset validator | Included: `tools/validate_project_assets.py` |
| `.gitignore` | Included |

## 5. Final local verification commands

From the project root:

```bash
node --check src/main.js
python tools/validate_project_assets.py
npm install
npm run build
npm run dev
```

After a successful install, generate and commit the real npm lockfile. Then verify `npm ci` in a clean environment. Do not mark production build/browser/performance tests as passing until the commands and actual tests have been run.

## 6. Required runtime evidence before release

Record OS, browser/version, GPU, driver, display resolution, refresh rate, graphics preset, input device, build hash, deterministic test seed, scenario, average FPS, p50/p95/p99 frame times, 1% low where valid, draw calls, triangle count, texture/memory estimates, console errors, asset failures and test result. Run a 30–60 minute soak test and test save recovery, tab suspension, controller disconnect, WebGL context loss where testable, and production hosting.

## 7. Honest status rule

A feature described in `MASTER_BUILD_PLAN.md`, an SVG, a prompt, a template or an asset brief is not implemented by virtue of being documented. Use status labels `Not started`, `In design`, `In progress`, `Implemented — unverified`, `Verified on stated test setup`, `Blocked`, or `Deferred`. Never fabricate generated files, test outcomes, FPS numbers, package installs, legal conclusions or browser support.


## 8. V4 documentation and planning additions

| Deliverable | Status |
|---|---|
| V4 final coverage audit | Included: `V4_FEATURE_COVERAGE_AUDIT.md` |
| Gameplay integration and game-feel contract | Included: `GAMEPLAY_SYSTEM_INTEGRATION_SPEC_V4.md` |
| Production runtime, asset pipeline and release specification | Included: `PRODUCTION_RUNTIME_RELEASE_SPEC_V4.md` |
| Content balance and playtest specification | Included: `V4_CONTENT_BALANCE_PLAYTEST_SPEC.md` |
| Change control and scope freeze | Included: `V4_CHANGE_CONTROL_AND_SCOPE_LOCK.md` |
| Nemotron prompts 43–57 | Included: `NEMOTRON_PROMPT_PACK_V4.md` |
| V4 production pipeline SVG | Included: `public/assets/v4-production-pipeline.svg` |
| Master document includes V4 source and prompts | Included: `MASTER_BUILD_PLAN.md` |

## 9. V4 implementation status and remaining verification

V4 is a planning/specification expansion. It does not add the newly specified gameplay systems to `src/main.js`. The executable build remains 0.1.0. The V4 SVG is a documentation diagram, not a runtime game scene. After this planning pass, do not continue expanding the feature list without an approved change request; implement the next dependency-ordered vertical slice.

The following remain unverified until run in the actual target environment: dependency installation/lockfile generation, Vite production build, live WebGL browser test, input-device tests, save migration/recovery, browser matrix, measured FPS/frame-time budgets, memory soak test, full campaign playthrough, legal/ratings review and release deployment.


## 10. V4 handoff validation

| Check | Result | Evidence / limitation |
|---|---|---|
| JavaScript syntax | PASS | `node --check src/main.js` |
| Package JSON | PASS | Parsed successfully |
| Asset manifest | PASS | 9 files present; sizes and SHA-256 match; SVG XML parses |
| Relative Markdown links | PASS | 24 top-level project Markdown files checked |
| Prompt order | PASS | Prompts 00–57 are contiguous (58 total) across V2, V3 and V4 packs |
| Master V4 appendices | PASS | Coverage audit, all V4 specs, prompts and SVG source included |
| ZIP integrity | PASS | V4 archive tested after creation |
| npm install / lockfile | NOT VERIFIED | Prior install attempt timed out; no lockfile fabricated |
| Vite production build | NOT VERIFIED | Requires successful dependency installation |
| Live browser / WebGL | NOT VERIFIED | No browser session performed |
| Performance / soak | NOT RUN | No reference hardware profiling |
| Legal / age rating / public release review | NOT RUN | Human review remains a pre-release requirement |

The V4 documents and SVG are planning assets only. The executable game remains build 0.1.0.


## 11. V5 planning additions (documentation only)

| Deliverable | Status |
|---|---|
| V5 remaining-gap audit | Included: `V5_REMAINING_GAP_AUDIT.md` |
| Campaign/activity/district completeness matrix | Included: `V5_GAME_CONTENT_AND_ACTIVITY_MATRIX.md` |
| NPC/world interaction grammar | Included: `V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md` |
| Deterministic simulation/replay/save contract | Included: `V5_SIMULATION_REPLAY_AND_SAVE_CONTRACT.md` |
| Security/privacy/supply-chain threat model | Included: `V5_SECURITY_SUPPLY_CHAIN_AND_DATA_THREAT_MODEL.md` |
| Rendering/performance/platform budgets | Included: `V5_RENDERING_PERFORMANCE_AND_PLATFORM_BUDGETS.md` |
| Player support and release operations | Included: `V5_PLAYER_SUPPORT_AND_RELEASE_OPERATIONS.md` |
| V5 scope/evidence policy | Included: `V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md` |
| NVIDIA Nemotron prompts 58–72 | Included: `NEMOTRON_PROMPT_PACK_V5.md` |
| V5 planning diagrams | Included: two original SVGs in `public/assets/` |

V5 adds specifications and planning diagrams only. It does not implement V5 gameplay systems. Executable build remains 0.1.0.

## 12. V5 handoff validation

Static checks are recorded in `V5_HANDOFF_VALIDATION.md`: JavaScript syntax, package JSON, 11-asset manifest/SHA-256/XML validation, 35 Markdown files with local links, 73 contiguous prompts and ZIP integrity passed. npm installation, production build, live browser/WebGL gameplay, hardware performance, controller/device tests and public-release review remain unverified.


**Current planning version:** V5.0. **Current executable build:** 0.1.0 (with graphics quality enhancements from Dec 2026). V5 additions are specifications and diagrams only.
