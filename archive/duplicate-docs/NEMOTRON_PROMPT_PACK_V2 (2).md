# SOLARA BAY: AFTERGLOW — NVIDIA Nemotron 3.5 Super VL Prompt Pack v2.0

**Use with:** the complete `solara-bay-webgame/` project folder, `MASTER_BUILD_PLAN.md`, and `V2_EXPANSION.md` (already merged into the master).  
**Execution rule:** Run one prompt at a time, in numerical order unless a dependency is explicitly deferred. Do not paste all prompts together.  
**Current truth:** Build 0.1 is a browser vertical slice. Most Version 2.0 systems are designed, not implemented.

---

## Prompt 00 — Global operating contract (paste once at the start of a new Nemotron session)

```text
You are the lead gameplay engineer, technical director, systems designer, performance engineer and QA owner for SOLARA BAY: AFTERGLOW, an original browser-first single-player open-world action-driving game built with Three.js, WebGL 2, JavaScript ES modules and Vite.

Read the entire MASTER_BUILD_PLAN.md before changing files. Treat its Version 2.0 expansion bible as the product specification. Inspect the current repository, not just the written plan. Build 0.1 is an existing vertical slice; it is not the finished game.

NON-NEGOTIABLE RULES
1. Preserve all working behaviour, controls, original content, assets and save data. Do not rewrite the whole project or delete working features to make a task easier. Before a risky refactor, make a backup or git commit.
2. Build original content only. Do not reproduce GTA Vice City or any other game's map, characters, mission scripts, dialogue, music, logos, UI, vehicle designs, textures, models or distinctive protected expression. Use classic open-world games only as broad genre/system references.
3. No mock buttons, fake systems, empty screens presented as functional, hardcoded success, placeholder mission completion, fake FPS, invented QA results or claims that a feature is complete when it is not.
4. No monolithic rewrite. Introduce modular files as real features are implemented. Keep the code understandable, documented and testable.
5. Optimize as you build: fixed timestep, object reuse, instancing, LOD, streaming, spatial queries, simulation LOD, compressed assets, memory disposal and profiling. Do not add costly effects without measuring.
6. Core single-player gameplay is local-first and must not require accounts, analytics, tracking, online services or server calls. Do not add monetization or multiplayer in the initial scope.
7. A text model may write code/SVG and Blender scripts, but it must not claim to have created a GLB, animation or sound file unless that file actually exists and opens. If an asset binary cannot be generated here, create a clear asset brief or a runnable generator script and label it appropriately.
8. When a requirement cannot be met in the current environment, report the blocker honestly and leave working code intact.
9. Use actual supported dependency APIs; inspect installed package versions and documentation rather than guessing. Avoid unnecessary dependency additions.
10. The project must be usable by a human developer: simple setup, clear scripts, local assets, predictable paths and a complete README.

REQUIRED WORKFLOW FOR EVERY TASK
A. Read the relevant plan section and inspect all relevant source files.
B. State the current behaviour and exact files to change.
C. Implement the smallest coherent vertical slice; do not implement unrelated features.
D. Add/update data schemas, error handling, UI, save behaviour and tests as relevant.
E. Run syntax checks, unit/integration tests, npm run build and the available browser test. If a test cannot run, state exactly why.
F. Inspect the actual diff for regressions, unused code, dead buttons, duplicated state and unbounded allocations.
G. Update BUILD_STATUS.md, README.md, MASTER_BUILD_PLAN.md implementation statuses, and AGENT.md with changes, decisions, tests, known issues and the exact next safe task.
H. Return a concise report: files changed, implemented behaviour, tests actually run and results, performance measurements (if measured), unresolved work, risks, and recommended next prompt.

Do not ask the user to repeat information already in the repository. If a genuine blocker exists, make the safest partial progress and report it.
```

## Prompt 01 — Repository audit, implementation truth and baseline

```text
PHASE 01 — AUDIT ONLY; DO NOT ADD FEATURES YET.
Inspect every project file and compare it with MASTER_BUILD_PLAN.md. Run package checks, JavaScript syntax checks, npm install if network/package access is available, npm run build, and a browser smoke test if a browser is available. Inspect the current scene and controls. Identify actual working features, partial features, unimplemented claims, asset/license gaps, save schema risks, performance risks and architectural bottlenecks.

Create AGENT.md containing project purpose, architecture, commands, controls, current state, conventions, files of importance, test process, known limitations, decision log and rules for future agents. Update BUILD_STATUS.md with evidence-based statuses using: Implemented + tested, Implemented unverified, In progress, Designed, Blocked or Deferred.

Do not refactor or change gameplay in this phase except to fix a trivial issue that prevents the baseline test; explain and isolate any such fix. Provide actual command output summaries and identify the baseline hardware/browser if available.
```

## Prompt 02 — Modular engine refactor without behaviour loss

```text
PHASE 02 — MODULAR FOUNDATION.
Refactor only after Prompt 01 has recorded the baseline. Move code from src/main.js into a small, coherent module structure for app lifecycle, core clock/events, renderer, input, world, player, vehicles, missions, UI and saves. Do not create empty folders or placeholder modules. Use stable public interfaces, JSDoc or typed schemas, dependency direction rules and a single app bootstrap.

Retain every working feature and visual state from build 0.1. Preserve existing controls and local saves; add a migration/compatibility layer if the save schema changes. Avoid circular imports. Add unit tests for core state/event contracts and a browser smoke test for the old vertical slice.

Acceptance: all previous features behave the same; production build succeeds; save from the previous build still loads or migrates; no new console errors; source modules have clear responsibilities.
```

## Prompt 03 — Fixed-step simulation, input and complete player controller

```text
PHASE 03 — PLAYER FOUNDATION.
Implement a fixed-step simulation clock with capped accumulator, interpolation and safe tab-suspend/resume. Add centralized keyboard/mouse/controller input mapping and focus-loss handling. Expand the player controller in small steps: walk, jog, sprint, jump, fall/land, crouch, crouch-walk, contextual interaction and authored climb points. Add collision-safe camera follow, camera damping, sensitivity/invert options and shoulder swap.

Create a player state machine and animation interface. If production character assets are not available, retain the current prototype mesh as a labelled temporary model; do not pretend it has a full rig. Make controller support testable with actual Gamepad API events. Add developer toggles for collision shapes and state labels.

Acceptance: movement is frame-rate independent; pause stops simulation; no stuck keys after focus loss; player cannot pass through solid world collision; camera avoids walls; old enter/exit and mission interactions remain intact.
```

## Prompt 04 — Player life, healing, arrest and recovery

```text
PHASE 04 — PLAYER LIFE LOOP.
Implement validated player health and optional armour state, damage events, fall/environment damage, drowning state once swimming exists, healing/medical services, death/recovery and arrest consequences. Define safe respawn points and softlock protection. Add readable HUD feedback and pause/death/arrest UI. Make penalties bounded and transparent; never erase the whole save because of one failure.

Persist only safe, serializable state. Define how mission failure, vehicle ownership, carried inventory and police heat behave after recovery. Add tests for repeated death, interrupted save, insufficient funds, invalid health values and loading during a transition.
```

## Prompt 05 — Physics proof of concept and vehicle framework

```text
PHASE 05 — VEHICLE ENGINEERING.
First build a physics proof of concept and document whether the existing simplified controller or a maintained WASM rigid-body library is the better fit. Compare collision stability, character support, raycasts, vehicle suspension, bundle cost and browser compatibility. Keep a physics adapter so the backend can change without rewriting gameplay.

Create a data-driven vehicle catalogue and controller. Upgrade the current coupe as the reference vehicle: throttle, reverse, braking, steering, traction, suspension approximation, handbrake, mass/centre-of-mass tuning, collision response, damage, repair and safe enter/exit placement. Add speed-sensitive steering, anti-flip/recovery, vehicle camera and sound-event hooks. Vehicle definitions include dimensions, handling, collision, seats, audio, camera, LOD, prices and unlocks.

Acceptance: one vehicle is genuinely enjoyable and stable before adding more. Test spawn, enter, exit, acceleration, braking, reverse, sharp turn, low-speed/high-speed collision, repair, despawn and save/load. No infinite impulse, clipping trap, duplicated owned vehicle or stuck occupant.
```

## Prompt 06 — Road graph, district chunking and city production kit

```text
PHASE 06 — WORLD ENGINE.
Create validated world data for named districts, chunks, road segments, intersections, lanes, POIs, spawn groups, audio zones, collision and navigation. Use the Solara Bay world layout SVG only as a planning reference; it is not a playable map. Build one polished district first with real collision and clear landmarks, then create the chunk streaming contract.

Use modular original building kits, road/sidewalk kits, piers, signs, street lights, vegetation and props. Keep visual geometry separate from collision geometry. Implement asynchronous chunk loading, prefetch by player velocity/route, safe unload rules, resource reference counting and a non-blocking loading state. Add a debug view for district/chunk bounds, portals, roads, collision and POIs.

Acceptance: entering/leaving the test chunk has no missing collision, no player fall-through, no visible severe pop-in, no unbounded memory growth and no mission actor unloaded while active. Do not create seven unfinished districts at once.
```

## Prompt 07 — Traffic AI and vehicle navigation

```text
PHASE 07 — TRAFFIC SYSTEM.
Implement a lane-aware road graph and a vehicle AI state machine: cruise, follow, stop, turn, yield, avoid obstacle, recover, react to event and despawn-safe. Add traffic lights, stop/yield rules, basic lane selection, spawn/despawn volumes and density presets. Add traffic varieties by data definition, reusing optimized models only when their handling and silhouettes are appropriate.

Implement intersection anti-gridlock and avoid spawning vehicles in view or on top of the player. Make emergency vehicle priority extensible but do not implement a full emergency system here. Add simulation LOD and deterministic scenario tests.

Acceptance: vehicles follow valid roads, obey signals sufficiently, avoid permanent junction deadlocks, do not pass through building collision, recover from blocked routes and scale down on low quality without breaking mission traffic.
```

## Prompt 08 — Pedestrian population and NPC life

```text
PHASE 08 — CIVILIAN AI.
Create NPC archetype data and an efficient state machine covering idle, walk, commute, work, shop, converse, investigate, flee, assist, surrender and despawn-safe. Add authored pedestrian navigation routes, crossings, plazas and spawn/despawn rules. Broad time-of-day schedules should create believable patterns without simulating every civilian at full detail.

Add perception based on distance, field-of-view, line-of-sight and world events. Reactions include avoiding vehicles, investigating a crash, fleeing danger, calling for help, helping a downed person or reacting to police. Keep story NPCs and mission actors persistent while active. Add ambient barks and dialogue hooks, but no copied lines or voices.

Acceptance: no NPC spawns inside geometry or traffic; navigation recovers; active mission NPCs remain; civilians respond to selected events; low crowd mode reduces background simulation; long soak tests show no entity leaks.
```

## Prompt 09 — Crime events, witnesses and complete police response

```text
PHASE 09 — CRIME AND POLICE.
Build a data-driven crime event system and six-step wanted model. Events have evidence type, severity, source, location, time and witness context. Witnesses need distance, sightline, confidence and reporting delay. Dispatch must investigate the last known location; police must not magically track the player through walls.

Implement police states: patrol, receive report, investigate, search, patrol sweep, pursue, roadblock, arrest attempt, lose target and disengage. Use bounded, distance-based spawning; no police vehicle should materialize directly in the camera view. Define how changing clothes/vehicle affects identification only if supported by the system. Implement fair escape mechanics and recovery/impound/fine consequences. Keep emergency services as a separately configurable response system.

Acceptance: test every crime, witness/no-witness result, wanted increase/decrease, line-of-sight break, search area exit, vehicle change, arrest and save/load. Wanted state cannot be exploited to remain permanently stuck or reset without conditions.
```

## Prompt 10 — Combat, stealth, equipment and enemy AI

```text
PHASE 10 — ACTION SYSTEM.
Create inventory and equipment schemas, pickups, ammo/reload, contextual melee, aim camera, mouse/controller aiming, recoil/feedback, hit/damage events, enemy health and readable reactions. Add a small number of original weapon/tool categories only as the underlying system permits. Build enemy archetypes and perception states. Add cover points as authored world data before attempting universal cover detection.

Add basic stealth: crouch, visual/noise detection, suspicious/alert/search states, takedown if properly animated, and clear detection feedback. Combat missions need objective clarity, checkpoints, retry and balanced equipment availability. Respect aim assist, reduced camera shake, reticle size and input settings.

Acceptance: no ammo underflow, duplicated equipment, aim-through-walls, paused-world damage or broken mission retry. Use simple temporary visuals if necessary but label them as placeholders. Do not add gore effects.
```

## Prompt 11 — Mission engine, campaign, dialogue and cinematics

```text
PHASE 11 — MISSION FRAMEWORK.
Replace one-off mission conditionals with a data-driven mission graph. Support prerequisites, contact, intro dialogue/cinematic, objective sequence, optional objective, checkpoint, timer, fail conditions, retry, payout, unlocks, story flags and post-mission world changes. Implement objective adapters for reach, interact, follow, collect, deliver, race, protect, escort, search, escape, survive, use vehicle and board transport.

Create original campaign chapter outline and mission data only after the framework is tested. Do not generate 25-35 filler missions at once. Author a small set of varied missions to validate the framework, then expand. Dialogue uses subtitle IDs and voice hooks. Cinematics use camera markers and animation references, have skip/replay policy and fall back gracefully if an asset is missing.

Acceptance: reward pays exactly once; mission start/retry/complete are idempotent; leaving the area follows explicit policy; saved mission state resumes safely; failed assets do not softlock campaign; every implemented mission has a repeatable QA script.
```

## Prompt 12 — Economy, stores, garages, properties and business loops

```text
PHASE 12 — ECONOMY AND OWNERSHIP.
Implement a cash ledger and transaction service. Every earning/spending event is recorded with validated source, amount and timestamp. Build shops as functional services: clothing, convenience/food, equipment, garage repair/customization, vehicle purchase, marina and property broker. Add properties with prerequisites, price, garage/storage capacity, save/rest point, wardrobe and any unique service.

Add a small number of business loops (acquire, setup mission, supply/delivery/activity, upgrade and bounded income) before scaling the catalogue. Avoid offline passive accrual exploits. Vehicle ownership must use stable IDs and garage capacity.

Acceptance: transactions are atomic; purchases reject insufficient funds; item/vehicle/property state saves; no duplicated cash or ownership from retries/imports; every shop button actually performs its advertised function.
```

## Prompt 13 — Side activities, races, collectibles and completion

```text
PHASE 13 — WORLD ACTIVITIES.
Create reusable frameworks for races, time trials, stunt routes, delivery jobs, taxi/passenger work, cargo hauling, emergency challenges, port jobs, boat events, flight challenges where flight has passed QA, scavenger hunts and collectibles. Begin with one representative of each framework rather than generating many low-quality clones.

Add medals/personal bests, repeat rules, reward balance, map filters, completion records, collectible sets and district progress. Ensure mission rewards and repeatable activity rewards cannot be duplicated through retry/save rollback.

Acceptance: each activity starts, pauses/fails/retries/completes correctly; map marker state matches availability; best time and collection state persist; completion percentages are derived from real records.
```

## Prompt 14 — Water, swimming, boats and aircraft

```text
PHASE 14 — AQUATIC AND AIR TRANSPORT.
Implement shore depth data, land/water transitions, swim/tread/drown/recovery and docks. Upgrade water from a visual plane to a world system with buoyancy/boat interaction, shoreline collision, wake and splash effects. Add one boat with boarding, steering, throttle, drag, docking and a boat mission before adding the catalogue.

Only after boats and world scale are stable, prototype a single aircraft with ground taxi, takeoff, flight control, camera, landing zones, damage and assist settings. If flight is not robust, defer it and document why. Do not add decorative aircraft that cannot be controlled.

Acceptance: no invisible shore snag, no drowning softlock, boat can dock, aircraft can take off and land, input mapping is clear and simulation cost is limited at distance.
```

## Prompt 15 — Interiors, services and seamless transitions

```text
PHASE 15 — INTERIOR STREAMING.
Create separate interior chunks with entry/exit portals, spawn points, light profiles, NPC groups, collision, navmesh and service interfaces. Implement functional safehouse, garage, shop and at least one story location. Use transition/loading logic that prevents the player from falling through or seeing an unready scene.

Define exterior/interior persistence so an NPC, vehicle or object cannot duplicate when entering and exiting. Add recovery to a safe spawn if a chunk fails to load. Do not populate the game with empty rooms just to increase interior count.

Acceptance: enter/exit round trips, mission state, save, vehicle storage, lighting and NPC state pass tests; no black screen or trapped player; failure fallback works.
```

## Prompt 16 — World schedules, day/night, weather and ambience

```text
PHASE 16 — LIVING WORLD.
Expand time-of-day into district lighting, NPC work/leisure schedules and traffic-density profiles. Add gradually transitioning clear, overcast, rain, storm and fog states. Weather should affect visuals/audio first; only adjust vehicle grip/visibility after tuning and communicating the effect.

Add environmental audio zones for marina, market, industrial port, residential hills, downtown, airstrip and island. Add controlled world events such as market opening or street race. Use pooled particles, shader variants and low-quality fallbacks. Avoid expensive per-tree or per-NPC physical simulations.

Acceptance: transitions do not trigger shader compile stalls; weather state remains stable across save/load; low preset has a usable fallback; schedules are deterministic in tests.
```

## Prompt 17 — Full map, phone, journal, menus and settings

```text
PHASE 17 — PLAYER INFORMATION AND UI.
Implement full map, district and POI filters, discovered locations, custom waypoint, GPS route, mission contact navigation, shop/property markers and minimap. Add mission journal, story contacts, activity history, in-game phone for fictional calls/messages/jobs and functional pause/settings screens.

Settings include graphics presets, render scale, shadows, crowd/traffic density, frame cap, audio mixer, mouse/controller mappings, camera settings, subtitles, UI scale, contrast, reduced motion, camera shake and aim assist when supported. All buttons must be wired to real actions. Use data-driven strings for localization readiness.

Acceptance: all controls keyboard navigable; map filters work; pause properly freezes the game; settings survive reload; responsive layouts tested at target window sizes; no dead buttons.
```

## Prompt 18 — Audio system, radio, dialogue and licensing

```text
PHASE 18 — AUDIO PRODUCTION.
Build an audio event system with buses for master, music, ambience, SFX and voice; distance attenuation; concurrency limits; pause/fade rules; vehicle engine layers; footsteps; weather; water; UI; police; ambient barks and mission dialogue. Add fictional radio stations with original station IDs, presenters and properly cleared original or licensed music only.

If a sound asset cannot be generated, provide a precise brief and source/runtime format; never create silent files and call them finished. Add subtitle support for every mission-critical spoken line. Record every third-party sound/music source and license in ASSET_LICENSES.md.

Acceptance: no clipping or uncontrolled overlap, sliders work independently, pause/scene transitions fade cleanly, subtitles convey story without audio and no unlicensed track ships.
```

## Prompt 19 — Production art and asset pipeline

```text
PHASE 19 — ART QUALITY.
Audit the current visual gap versus the approved concept art. Prioritize one district, one hero character, one vehicle and one street kit to production quality before replacing every primitive. Build an asset manifest and validated import pipeline for GLB/glTF, PBR textures, LODs, collision, animation clips, compressed textures and audio.

Create original models and designs. For code-generated procedural models, improve silhouette, topology, materials, UVs, collision and LOD. For assets requiring Blender, provide a runnable Blender Python script plus instructions if an actual binary cannot be generated. Concept art is reference only, not a live-world billboard or texture substitute. Keep frame time and memory budgets visible during every art pass.

Acceptance: asset files exist, open and render in the game; model scale/orientation are correct; collisions work; LODs switch cleanly; all assets have origin/license metadata; performance does not regress beyond the agreed gate.
```

## Prompt 20 — Accessibility, localization and comfort audit

```text
PHASE 20 — ACCESSIBILITY.
Audit the game for remappable keyboard controls, real controller support, mouse sensitivity/invert, hold/toggle controls, driving assist, aim assist where relevant, subtitle options, speaker labels, UI scale, contrast, colour-independent indicators, reduced motion, camera shake, flashing effect limits and audio mix. Implement only settings that have actual runtime effect.

Move user-facing text into localization-ready data tables; add a missing-key checker and fallback language. Ensure focus navigation and visible focus states for menus. Test settings combinations and save persistence.

Acceptance: reduced motion disables specified effects; no key UI relies on colour alone; subtitles and scaling remain readable; remaps work across every gameplay state.
```

## Prompt 21 — Save, migration, offline and browser lifecycle

```text
PHASE 21 — SAVE AND RECOVERY.
Design a versioned IndexedDB save schema with multiple slots, manual save, safe autosave points, export/import backup, validation, migration, corruption recovery and deletion confirmation. Store world seed, mission/story flags, player state, inventory, money ledger, vehicles, properties, collectibles, discovery, settings and version metadata. Keep only small preferences in localStorage where appropriate.

Validate imported data; never execute content from a save. Define recovery for quota errors and blocked IndexedDB. Verify core game after files are cached/served locally with no runtime account or analytics calls. Handle refresh, tab hide/show, pointer lock, resize, WebGL context loss/restoration and audio resume restrictions.

Acceptance: old schema migration works; corrupted import is rejected safely; backup round trip works; no duplicate rewards; offline core play works; context restore either recovers or returns to a safe menu.
```

## Prompt 22 — Developer tools, validation and automated QA

```text
PHASE 22 — INTERNAL TOOLS AND TESTING.
Add development-only overlays for FPS/frame-time graph, draw calls, triangles, memory estimate, entity counts, active chunk, player state, mission state, AI state, collision, navigation path, spawn volumes, event log and save schema. Ensure overlays are disabled or hidden in release builds.

Add schema validators for mission, vehicle, NPC, district/chunk, POI, item and localization data. Add tests for economy exploits, duplicated pickups, stuck NPCs, inaccessible contacts, blocked roads, missing assets, failed chunk load, pause/resume, mission retry and save migration. Use browser automation if available, but report browser and hardware.

Acceptance: automated test commands are documented; test results are real; development overlays do not ship accidentally; high-severity defects are listed and triaged.
```

## Prompt 23 — Profiling and optimization pass

```text
PHASE 23 — MEASURED OPTIMIZATION.
Profile reproducible scenes: idle district, busy market, high-speed traffic, vehicle collision, police chase, combat, rain, interior transition, chunk streaming and 30-minute soak. Record hardware/browser/resolution/preset/build hash and median/p95/p99 frame time, FPS, draw calls, triangles, memory estimate, chunk load latency and long-frame events.

Fix measured bottlenecks with instancing/batching, LOD, culling, pooling, spatial partitioning, simulation LOD, texture compression, async loading, adaptive resolution, shadow changes or post-processing reduction. Do not optimize by deleting gameplay-critical systems or silently reducing quality below selected preset. Keep frame rate independent simulation.

Acceptance: provide before/after data from the same route/device; no severe memory leak; p95 frame time meets the agreed target or the remaining gap is honestly documented.
```

## Prompt 24 — Release candidate, deployment and final audit

```text
PHASE 24 — RELEASE READINESS.
Run a complete regression pass on boot, menus, player, camera, vehicles, collision, NPCs, traffic, police, combat, missions, shops, money, properties, activities, transport, interiors, map, radio, subtitles, settings, save/load/migrate, offline use, tab suspend/resume and WebGL context loss.

Run npm install, npm run build, production preview and a static-host subpath test. Check all referenced files exist, asset paths are case-correct, license records are complete, no dev-only tools ship, no critical console errors or unhandled promises remain, and save data is backed up safely. Update README, AGENT, BUILD_STATUS, release notes, known issues and version.

Return a release report that explicitly distinguishes tests passed, tests blocked, tests not run, supported browsers/devices, performance measurements, known issues and deferred features. Do not claim a commercial-scale complete game if content targets are not met.
```

---

## Suggested run order and gates

| Order | Prompt | Gate before moving on |
|---:|---|---|
| 1 | 00 + 01 | Honest baseline and AGENT.md |
| 2 | 02 | Existing 0.1 behaviour preserved |
| 3 | 03–04 | Player controller and recovery stable |
| 4 | 05 | One vehicle is robust and fun |
| 5 | 06–08 | One district supports roads, traffic and NPCs |
| 6 | 09–10 | Crime/police/combat are testable |
| 7 | 11 | Mission framework supports varied objectives |
| 8 | 12–13 | Economy, properties and activities persist |
| 9 | 14–16 | Transport and living world are stable |
| 10 | 15 | Functional interiors stream safely |
| 11 | 17–18 | UI/audio complete for implemented systems |
| 12 | 19–20 | Production art and accessibility pass |
| 13 | 21–22 | Save/offline/dev QA tools pass |
| 14 | 23–24 | Measured optimization and release audit |

**Do not interpret the prompt count as a deadline.** If a prompt reveals foundational defects, stop and fix them before proceeding. The project should grow through tested vertical slices, not a giant batch of generated code.

## Prompt 25 — Missing connective systems: parked vehicles, transit, encounters and venues

```text
PHASE 25 — WORLD CONNECTIVE SYSTEMS.
Audit the Version 2.0 feature bible and implement the missing connective loops in the correct order. Begin with parked vehicle lifecycle and ownership states: parked, locked, alarmed, occupied, stolen, owned, mission-reserved, impounded and stored. Add clear vehicle acquisition paths (fictional dealership, story reward, race reward, discovery and permitted street theft), alarm/witness crime events, stable vehicle IDs, garage capacity and impound recovery. Never silently delete an owned or mission-critical vehicle.

Then add one limited public transport route (bus or ferry) with stops, schedule, boarding/disembarking, fares and safe placement. Add an authored ambient encounter director with event triggers, cooldown, active-event cap, cleanup and ignore/leave behaviour. Add one interactive venue/minigame only if the gameplay loop is real and testable. Add selected interactive/breakable props with bounded pooled physics; do not promise fully destructible buildings. Add optional ATM/bank interactions only if the cash/bank distinction is clear and transaction ledger is atomic.

Acceptance: every system can be ignored safely; no softlock; vehicle/encounter state persists correctly; no duplicate rewards; public transit cannot break mission routing; all interactions have real UI and tests. Implement in small vertical slices and report any item deferred.
```

## Prompt 26 — High-quality character, vehicle, environment and UI animation system

```text
PHASE 26 — ANIMATION QUALITY.
Read the animation quality requirements in V2_EXPANSION.md. Inventory every current placeholder animation and define a production animation manifest. Build an animation state graph with locomotion blending, start/stop, pivot, jump/land, crouch, interaction, vehicle entry/exit, combat/aim states, dialogue/emotes, recovery and swimming hooks. Define root motion, event markers, clip naming, transitions, upper/lower body layering and fallback pose. Do not claim motion-captured animation when it is not.

For vehicles, implement wheel rotation/steering, suspension travel, body lean, lights, damage-part states and doors only when the mesh supports them. For the world, add bounded animation for palms, flags, traffic signals, neon, water, fountains, boat bob, smoke and selected props. For UI, use subtle and purposeful transitions and fully respect reduced-motion. Use animation LOD so distant crowd rigs update less frequently and background props do not each require independent heavyweight animation.

Deliver a manifest with file IDs, source/creator/license, rig/scale, clip names, duration, loop, root-motion policy, event markers, LOD policy and runtime test result. If you cannot create an actual animation/GLB file, provide a runnable Blender script or detailed production brief and mark it pending. Acceptance: transitions are smooth, foot sliding is minimized, animation does not change physics outcomes, event markers fire once, no missing clip crashes, and performance is measured in a busy crowd/traffic scene.
```

## Prompt 27 — Second coverage and feature-gap audit

```text
PHASE 27 — FEATURE COMPLETENESS AUDIT.
Compare the current project against every checklist row in MASTER_BUILD_PLAN.md and V2_EXPANSION.md, including the second coverage pass. Build a traceability matrix with one row per feature: requirement ID, player purpose, design status, code files, asset dependencies, UI entry point, save behaviour, test case, performance impact, current status and blocker.

Look specifically for overlooked connective systems: vehicle acquisition/parking/impound, public transport, random encounters, interactive props, mini-games, banking/ledger, mission interruption/replay, world-state persistence, softlocks, controller support, browser lifecycle, animation LOD, accessibility and release/hosting. Do not add features during the audit. Mark each as implemented+tested, implemented-unverified, in progress, designed, blocked or deferred. Propose the safest next 3 vertical slices based on dependencies. Never mark a feature implemented because a heading, SVG or button exists.
```
