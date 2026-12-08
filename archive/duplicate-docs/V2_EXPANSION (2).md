# SOLARA BAY: AFTERGLOW — Version 2.0 Expansion Bible

**Purpose:** This document closes the major design and production gaps found in the original 1.0 plan. It expands the game from a basic open-world driving prototype into a complete, original single-player open-world action sandbox specification.

**Important status rule:** Everything described as a target below is planned unless the current playable source and a passing test prove it is implemented. The 0.1 prototype is still only the walking/driving/delivery/police-pursuit vertical slice.

## 1. Product promise and scope boundaries

The goal is **feature breadth comparable to a classic open-world crime-action game**, with original content and a browser-first technical design. It is not a remake and must not use another game's map, cast, story, missions, dialogue, music, branding, UI artwork, vehicle designs or copied assets. Build an original identity for Solara Bay.

The product is a single-player, local-first browser game. Multiplayer, live-service operations, online leaderboards, user-generated content hosting, cloud accounts and monetization are explicitly out of the initial release scope. Do not allow the model to add servers, account systems, tracking or analytics as shortcuts. A future multiplayer project would require a separate architecture, threat model, server authority and budget.

### 1.1 Experience pillars

1. **Freedom:** the player can move naturally between foot travel, vehicles, water and selected aircraft, and choose multiple routes through the city.
2. **A reactive city:** civilians, traffic, businesses, factions, emergency services, weather and time of day create believable activity.
3. **Readable consequences:** crimes, witnesses, police response, mission failures and faction relationships follow clear rules rather than arbitrary scripts.
4. **Rewarding progression:** money, vehicle ownership, properties, business income, story unlocks, collectibles and personal records provide long-term goals.
5. **Authored identity:** story characters, districts, radio, landmarks, mission writing, signage and soundtrack are original and consistent.
6. **Responsive quality:** movement, camera, driving and menus feel good before expensive visual effects are added.

### 1.2 Definition of done for any feature

A feature is not complete because a button or menu exists. Each feature must include:

- A clear player-facing purpose and discoverable entry point.
- A working gameplay implementation with state transitions and edge-case handling.
- Correct interaction with player, mission, world, economy, UI and save systems as applicable.
- Original visual/audio feedback, with reduced-effects fallbacks where necessary.
- Keyboard/mouse support and controller support where relevant; touch is a later adaptation, not a fake control overlay.
- Settings and accessibility handling where relevant.
- Unit/integration tests for logic and a browser smoke test for the player-facing flow.
- Documentation of dependencies, performance cost, known limitations and implementation status.

## 2. Complete gameplay feature bible

### 2.1 Player controller and life systems

**Movement:** idle, walk, jog, sprint, jump, fall, land, crouch, crouch-walk, climb only on authored climb points, swim, tread water, enter/exit vehicle, interact, stagger, injured movement and ragdoll/recovery where technically justified. Avoid allowing arbitrary climbing on every wall unless a robust traversal system is built.

**Camera:** third-person follow, shoulder swap, collision avoidance, camera damping, sensitivity, invert Y, field of view option, vehicle camera, aim camera and cinematic camera. Camera must not clip excessively through walls or snap violently when changing modes.

**Life:** health, optional armour, fall damage, drowning timer, fire/environmental damage, healing rules, hospital recovery, arrest/recovery consequences and safe respawn. Show clear, non-confusing feedback. Do not create permanent loss of the entire save after one failure.

**Customization:** original outfits, colour/material variants, hair/beard options only if supported by the chosen character pipeline, and cosmetic unlocks. Keep body identity and animation rig consistent. Store equipped appearance in the save.

**Player statistics:** distance walked/driven/boated/flown, missions completed, escapes, races, collectibles, money earned/spent, vehicle use and optional accuracy/time statistics. Statistics must update from real events, not be fabricated for UI.

**Acceptance:** no input lock after focus changes; no wall trapping; no infinite fall loops; death/arrest/recovery works; player appearance persists; movement animations transition without foot sliding severe enough to be visible at normal camera distance.

### 2.2 Combat, stealth and equipment

This is a fictional action system. Keep combat readable and non-graphic; do not spend budget on gore.

- Contextual unarmed actions: light attack, heavy attack, block/dodge, recovery and non-lethal takedown if designed.
- Ranged equipment categories: sidearm, close-range, precision, utility/throwable and mission-specific tools. Names and designs must be original.
- Inventory and weapon wheel or compact selection UI; ammunition, reload, pickups, equipment slots and safehouse storage.
- Aiming with mouse/controller, camera shoulder choice, reticle feedback, recoil, movement accuracy, hit reactions and enemy damage states.
- Cover at authored cover points first; do not promise universal cover snapping until collision and animation are robust.
- Stealth basics: crouch, visibility/noise, alert states, suspicious zones, search and escape. Avoid omniscient enemies.
- Enemy roles: civilian threat response, low-level crew member, guard, trained security and mission boss archetypes. Behaviour and reaction should be data-driven.
- Mission tuning for combat: objective clarity, checkpoints, retry, ammunition availability and difficulty adjustment.
- Optional accessibility: aim assist strength, hold/toggle aim, reduced camera shake, larger reticle and input remapping.

**Acceptance:** inventory never duplicates or deletes items during transitions; ammo cannot become negative; projectiles/hits use collision queries rather than frame-dependent distance guesses; pausing stops combat simulation; enemy AI cannot see through walls; combat does not degrade the target frame budget without adaptive population changes.

### 2.3 Complete crime and wanted-response model

Create a coherent crime event pipeline. Events may include vehicle theft, assault, weapon display, property trespass, restricted-port access, reckless collision, mission-specific offences and attacks on law enforcement. Only designed actions should count as crimes.

- Witnesses have perception range, line of sight, confidence and reporting delay.
- Witnesses can flee, call authorities, record/describe the event, or be interrupted by world simulation.
- Police receive a reported event with a location/time/description and investigate the last known area.
- Vehicle and player descriptions can be partial. Changing clothes or vehicles may reduce identification only when the system supports it; never magically erase active pursuit.
- Escalation uses a six-step wanted scale, with each step having readable dispatch composition, search intensity and consequences. If six steps are too expensive for the initial release, implement the complete data-driven model but unlock higher steps only after their behaviours are verified.
- Police roles: foot patrol, patrol car, traffic interception, detective/search unit, roadblock unit and specialized response only where the gameplay needs it.
- Search state: investigate, sweep, check roads, inspect hiding places, reacquire, pursue and disengage. Police should not track through opaque walls or teleport.
- Escape: break line of sight, leave search area, use a legitimate hiding place, change route/vehicle or wait out a search. Heat decays only under clear conditions.
- Arrest/recovery: offer a fair and recoverable consequence such as fine, temporary equipment loss or vehicle impound; never trap the player in a softlock.
- Emergency services: ambulance/medical recovery and fire response where relevant to world events. Do not simulate every emergency at full fidelity outside the active area.

**Acceptance:** each crime event has a reproducible test; witness sight lines are respected; police can lose the player; roadblocks do not spawn directly on top of the player; wanted level can rise and fall; save/load cannot preserve a broken pursuit state indefinitely.

### 2.4 Vehicle catalogue and vehicle ownership

Build a data-driven catalogue with original makes, names, silhouettes and handling classes. Recommended content target after the vehicle framework is stable:

- 30–40 unique land vehicles across compact, sedan, utility, performance, classic, van, truck, bus, emergency and motorcycle classes.
- 6–10 watercraft across small boat, speedboat, utility craft and mission craft.
- 2–4 aircraft only if flight controls and world scale justify them.
- Traffic can reuse tuned variants/paint/material combinations, but do not present a colour swap as a unique handling class.

Every vehicle definition should include dimensions, mass, centre of mass, traction, steering response, braking, suspension tuning, top-speed cap, acceleration curve, drivetrain type if simulated, damage zones, seats, audio profile, camera profile, material slots, lights, paint slots, collision proxy, LOD references and unlock/price metadata.

**Gameplay:** enter/exit with safe placement; doors/seats only if supported by the model; engine start/stop; headlights/high beams/indicators where useful; horn; handbrake; reverse; vehicle health; component damage; tire damage only if fun and performant; fire/destruction states with safe recovery; repair; repaint; upgrade handling/engine/brakes/visuals; own/store/retrieve vehicles; garage capacity; impound/recovery. Save owned vehicle identity and customization, not a transient object pointer.

**Driving feel:** fixed-step simulation, stable steering at speed, traction, braking distance, suspension response, collision impulse clamping, terrain grip, handbrake and vehicle-specific tuning. Provide arcade assists and a simple handling preset. A full simulation model is not required if it hurts responsiveness.

**Acceptance:** all vehicle classes pass spawn, enter, exit, drive, collision, repair, despawn and save/restore tests; no vehicle can launch to infinity after collision; entering/exiting does not trap the player; vehicles cannot multiply due to duplicate save restoration.

### 2.5 Water, swimming, boats and aircraft

**Water:** shoreline transitions, shallow/deep water state, swimming, stamina/drowning handling, docks, buoyancy zones, waves as visual and physical approximations, boat wake, splash particles and water interaction prompts. Water depth and shore geometry need collision/navigation data; a decorative plane is not a swimmable world.

**Boats:** distinct handling, throttle, steering response, drag, buoyancy, collision, boarding, docking and boat storage. Add boat missions, marina services, races and island routes.

**Aircraft:** begin with one controlled aircraft prototype only after world scale and flight camera are ready. Implement ground movement, takeoff, lift/drag approximation, yaw/pitch/roll, stalls or assist model, landing zones, damage, landing gear where applicable, camera and control assists. If aircraft are not fun and stable, defer them instead of shipping a fake model with no meaningful controls.

**Acceptance:** transition from land to water is predictable; player can recover from water; boats do not snag on invisible shoreline colliders; aircraft can take off, navigate and land; each transport type has input remapping and a low-simulation distant state.

### 2.6 Civilian population and NPC simulation

NPCs need roles, not just random wandering. Roles may include residents, shoppers, workers, vendors, tourists, port staff, security, drivers, service workers and faction members.

- Spawn/despawn by district, schedule, player distance and visibility; never despawn a character the player is actively interacting with.
- Daily schedules use broad time blocks: commute, work, meal, leisure and home. Do not attempt expensive per-minute citywide planning.
- Navigation uses authored pedestrian paths, sidewalks, crossings, plazas, stairs and indoor nav areas where present.
- Reactions: avoid player, greet, inspect disturbance, flee, help, call emergency services, defend, argue, enter a vehicle or continue routine.
- NPC state machine: idle, travel, work, shop, converse, investigate, flee, assist, combat, surrender and despawn-safe.
- Perception uses distance, field of view, occlusion and event confidence. Reactions must be consistent and testable.
- Dialogue: short reusable ambient barks and authored character conversations; subtitle support; avoid repetitive lines in a tight radius.
- Pedestrian diversity through original body/face/outfit variants. Keep rig and material budgets controlled; use LOD rigs and animation update throttling.
- Crowd density settings: low, balanced and high. Low devices reduce background populations but preserve mission-critical NPCs.

**Acceptance:** no NPCs spawn in walls/traffic lanes; navigation recovers from blocked paths; civilians react to important world events; active mission NPCs remain stable; long sessions do not leak entities or memory.

### 2.7 Traffic and road network

- Road graph with lanes, direction, junctions, turn permissions, speed profiles, traffic lights, stop/yield rules and lane-change zones.
- Vehicle AI states: cruise, follow, stop, turn, yield, avoid obstacle, recover, react-to-crash, flee and emergency response.
- Pedestrian crossings, parking/curb zones, buses/trucks on selected routes and vehicle spawn rules.
- Traffic density by district/time/weather/quality preset.
- Collision avoidance at low speeds, recoverable path rejoining and anti-gridlock logic.
- Support mission-driven traffic events with deterministic triggers.
- Emergency vehicles request priority and use sirens/lights where implemented.

**Acceptance:** no major intersection deadlocks persist indefinitely; vehicles do not drive through buildings; lane graph has validation; traffic density degrades gracefully; no mass spawn/pop-in close to the camera.

### 2.8 Factions, reputation and district influence

Create a small original set of factions tied to the story and district economy. Each faction record includes goals, visual identity, territory, allies, rivals, named leaders, mission contacts, reputation and response policy.

- Reputation should have a limited, understandable range and clear causes.
- Territory influence changes only through authored mission outcomes or validated activities, not invisible arbitrary timers.
- Faction responses: access, discounts, hostility, backup, tips and mission availability.
- District heat/crime and faction conflict are separate concepts; do not merge them into one opaque value.
- Story choices can produce manageable world-state branches. Prefer a few meaningful choices over a huge branching tree that cannot be tested.

**Acceptance:** faction state persists; no mission becomes permanently unavailable without warning; UI explains reputation changes; hostile NPC spawns are bounded and do not break peaceful routes.

### 2.9 Mission and campaign architecture

Use data-driven mission definitions and a state machine/objective graph. Each mission contains: id, title, summary, contact, start condition, prerequisites, start location, intro sequence, objectives, optional objectives, fail conditions, checkpoints, retry policy, payout, unlocks, story flags, world consequences, subtitle/audio references and test IDs.

Objective types should include reach location, talk/interact, follow, escape, collect, deliver, drive, race, protect, escort, search, photograph/scan a clue, tail without detection, use a service, survive a timed segment, win/lose an encounter, board a vehicle, travel by boat/aircraft and complete a side activity.

Campaign target (adjust after prototype): 25–35 main missions across several chapters. Every mission needs at least one authored objective sequence, a clear start/finish, one retry path and a QA script. Avoid using generated filler missions to inflate count.

Mission categories: introduction/tutorial, character story, driving, courier, cargo, race, pursuit, escape, stealth, investigation, rescue, escort, protection, collection, timed challenge, boat, flight, business operation and finale. The game does not need every category in the first playable milestone.

Cinematics: in-engine cameras, focus targets, camera blends, character blocking, subtitle timing, skip/pause policy and graceful fallback if an animation asset is missing. Never lock input without a clear reason or a skip option for replayed cinematics.

**Acceptance:** mission start/fail/retry/complete are idempotent; reward is paid once; leaving and returning does not corrupt objectives; checkpoint restore is deterministic; mission state saves at safe boundaries; every campaign mission has authored QA cases.

### 2.10 Side missions and repeatable activities

Build a framework that can host: taxi/passenger transport, medical response, fire response, courier, cargo hauling, marina work, street races, time trials, checkpoint sprints, stunt jumps, precision parking, vehicle handling tests, target practice, foot races, scavenger hunts, photography spots, delivery streaks, district patrols, hidden caches, boat races, flight challenges, business supply runs and faction jobs.

Recommended full-game content target after tools and quality bar are stable: 10–15 side-activity chains plus 35–50 standalone events/challenges. This is a planning target, not a placeholder-count target. Each event needs unique tuning, reward, route/space, clear rules and a completion record.

**Acceptance:** repeatable jobs have cooldown/availability rules; rewards cannot be farmed through save/reload exploits; best times/medals persist; activity markers can be filtered on the map.

### 2.11 Collectibles, discoveries and secrets

Collectible categories should fit the original fiction: harbour manifests, hidden radio tapes, city postcards, salvage tags, historic plaques, stunt tokens or other setting-specific objects. Each collection set needs a count, location hint, reward and optional lore note.

- Distinguish visible pickups, hidden discoveries, one-time story items and mission-critical items.
- Use a discovery ledger in the map/journal.
- Include accessible hints without exposing every secret immediately.
- Provide final completion tracking and a reliable way to identify remaining items.

**Acceptance:** collection progress persists, each item can only be acquired once, no item can spawn outside reachable geometry, and rewards trigger once.

### 2.12 Economy, stores, businesses and properties

**Economy:** cash source/sink ledger; mission payments; side activity rewards; expenses; repair/paint costs; clothing/equipment; property purchases; business operating costs; recurring income with offline-time rules disabled by default (avoid exploit-prone passive offline accrual).

**Stores/services:** clothing, convenience/food, garage, paint/custom shop, equipment store, marina, airstrip service, medical/hospital and property broker. Every shop must have a useful product/service loop, not just a decorative menu.

**Properties:** safehouses, garages, business premises and selected special locations. Include buy cost, unlock condition, storage slots, save/rest point, wardrobe, mission contact access and upgrades where appropriate.

**Businesses:** target 6–10 original business types, each with a unique operational loop: acquire, complete a setup mission, service a recurring supply/delivery/challenge, improve rating and receive bounded income or unlocks.

**Acceptance:** all money changes are ledgered; prices are validated; purchases are atomic; insufficient cash gives clear feedback; property/garage capacity is enforced; save restore cannot duplicate cash or owned items.

### 2.13 Interior and interaction system

Support authored interior spaces for safehouses, garages, key shops, mission hubs, restaurants, offices, port facilities and selected public areas. Interiors can be streamed as separate scene chunks with door transition triggers, interior spawn points, exit destinations, lighting profiles and occlusion/visibility settings.

- Door/entry prompts are consistent.
- Loading transition prevents falling through a scene that is not ready.
- Interior NPCs use a reduced, curated AI set.
- Shops support their transactions; garages support vehicles; safehouses support save/wardrobe/storage.
- Stairs/elevators only where authored and tested.
- Keep a defined fallback if a chunk fails to load.

**Acceptance:** no black screen or trapped player on enter/exit; correct return point; no duplicate active exterior/interior NPCs; interior data and mission state persist correctly.

### 2.14 Dynamic world, weather and environmental events

- Day/night clock with sunrise/sunset and district lighting schedules.
- Weather states: clear, overcast, light rain, heavy rain, storm and fog; weather transitions are gradual and configurable.
- Wetness changes road material response and reflections without making every surface mirror-like.
- Rain affects sound mix, visibility and selected driving grip values only if tuned and communicated.
- Wind affects lightweight props/vegetation; avoid expensive simulation for every tree.
- Environmental ambience changes near harbour, market, industrial area, residential streets and airstrip.
- World events: market opening, port shift change, race event, ferry/boat activity or emergency scene. Keep event frequency controlled.
- No seasonal clock or permanent world simulation requirement for the first release.

**Acceptance:** weather can transition without shader compilation stalls; effects have low-quality alternatives; weather state saves only at safe points; day/night and schedules remain deterministic during tests.

### 2.15 UI, map, journal and in-game phone

Required screens/modules:

- Start/title screen, new game, continue, save slots, settings, credits and exit/reload flow.
- HUD: health, armour if used, cash, wanted level, objective, minimap, interaction prompt, vehicle speed/damage, ammo when relevant and contextual status.
- Full map: district names, legend, discovered locations, mission contacts, activities, properties, shops, safehouses, garages, custom waypoint and route guidance.
- Journal/mission log: active/complete/failed, story summary, contacts, discovered lore and activity progress.
- In-game phone as a diegetic menu for contacts, mission messages, map, job alerts and optional camera; do not make it a real-world internet client.
- Vehicle selection/garage, wardrobe, shop, property, radio and settings screens.
- Accessibility and control settings always reachable from pause/title screens.
- Clear confirmation for destructive actions such as deleting a save.

**Acceptance:** keyboard focus is visible; every action has feedback; no UI obscures driving-critical data; map markers filter; pause freezes appropriate systems; viewport resizing is tested; UI scale/safe area work.

### 2.16 Audio, music, radio and voice

Create an original sound identity. Required categories: master/music/ambience/SFX/voice volume; footsteps and surface variants; vehicle engine/load/gear/tire/skid/collision/horn/door; boat/water; weather; weapon/equipment feedback; UI; police siren/radio; NPC ambient barks; mission dialogue; environmental loops.

Radio stations should have original names, presenters, station IDs, transition jingles and original or properly licensed tracks. Record license/ownership and territory restrictions for every track. Never imitate a recognizable existing station, song, artist or broadcaster. Use an audio event bus and distance attenuation. Avoid overlapping repeated barks and audio clipping.

Voice acting can be deferred; subtitles and text dialogue must make missions fully understandable without voice. Provide subtitle size/background/speaker labels and separate voice volume.

**Acceptance:** no missing-audio hard crash; audio fades cleanly on pause/scene change; radio state persists appropriately; no copyrighted unlicensed music; mix is intelligible with all sliders.

### 2.17 Progression, unlocks and completion

- Story chapters and district access unlocks.
- Player stats and optional skill/ability unlocks only if they add meaningful choices.
- Vehicle catalogue, garage capacity and customization unlocks.
- Property/business ownership and income milestones.
- Mission medal/rating conditions and personal bests.
- Collectible sets, hidden discoveries and district completion.
- Post-story free roam and remaining side activities.
- Completion summary that reports actual progress; avoid claiming 100% if a system is not tracked.

**Acceptance:** unlock conditions are data-driven and testable; no circular dependency blocks the campaign; save migration retains all progression; post-game activities remain accessible.

### 2.18 Accessibility, controls, language and comfort

- Remappable keyboard controls and complete controller mapping.
- Mouse sensitivity, invert axes, camera smoothing, hold/toggle options.
- Driving assists and configurable steering response.
- Aim assist levels if combat is included.
- Subtitle on/off, size, background opacity, speaker labels and dialogue history.
- UI scale, high contrast mode, colour-independent wanted/mission indicators and icon labels.
- Reduced motion, camera shake toggle, motion blur toggle and flashing effects limits.
- Audio sliders and optional mono output.
- Difficulty options that affect selected AI/aim/vehicle assistance without changing story access.
- Localization-ready string tables; ship English first, but do not hardcode every sentence inside UI logic.
- Remind users that controller support is not complete until tested on actual devices.

**Acceptance:** reduced-motion setting disables specified camera/UI effects; remaps apply globally; all critical state is not colour-only; subtitles are readable; focus navigation works.

### 2.19 Photo mode, replay and player records

Add only after rendering and input foundations are stable:

- Photo mode pauses simulation or provides a stable capture state; free camera, FOV, exposure, time-of-day override for screenshot only, filter presets, hide HUD and local screenshot download.
- Mission replay from a safe menu, with rewards disabled or explicitly handled to prevent duplicate progression.
- Local best times and statistics; no online leaderboard required.

**Acceptance:** photo mode cannot corrupt world state; replay cannot duplicate one-time reward; screenshots use current rendered scene, not a static concept image.

## 3. World and content-production targets

These are planning targets for a substantial but bounded browser title. Tune them after building a performance-tested vertical slice. Do not generate filler to satisfy a number.

| Content family | Recommended full-game target | Quality rule |
|---|---:|---|
| Major districts | 7 | Distinct silhouettes, services, route identity and story role |
| Main story missions | 25–35 | Authored, tested and reward-balanced |
| Side-activity chains | 10–15 | Each has a repeatable system and progression |
| Standalone activities/challenges | 35–50 | Unique route/space/rules and local record |
| Land vehicle classes | 30–40 vehicles | Distinct handling and clear silhouettes |
| Boats | 6–10 | Functional boarding, driving and docking |
| Aircraft | 2–4, conditional | Include only if flight is stable and enjoyable |
| Key interiors | 25–40 | Functional, not merely empty rooms |
| Properties/businesses | 12–18 locations | At least one useful gameplay function each |
| Named story NPCs | 25–40 | Original roles, dialogue and mission use |
| Crowd archetypes | 12–18 base archetypes | Variants share optimized rigs/materials |
| Collectibles | 60–100 | Discoverable, tracked and reward-backed |
| Radio stations | 4–6 | Original identity and properly cleared music/audio |

A target may be lowered if quality or performance cannot be maintained. Never use 30 identical missions with renamed titles to claim content breadth.

## 4. Asset production bible

### 4.1 Required asset families

- **Characters:** player hero, story cast, faction leaders, crowd archetypes, police, security, emergency workers, vendors and mission-specific actors.
- **Rigs/animation:** locomotion, idle variants, start/stop, turns, jump/land, crouch, interaction, enter/exit vehicles, climb points, swim, melee, aim, reload, hit reactions, surrender, arrest, emotes and vehicle-specific poses.
- **Vehicles:** exterior meshes, wheel sets, interior dashboards if visible, lights, glass, damage parts, collision proxies, LODs, audio events and paint/material variants.
- **Environment:** building kits, facades, roofs, balconies, doors, windows, interiors, road pieces, sidewalks, curbs, poles, traffic lights, signs, fences, docks, bridges, trees, plants, rocks, bins, benches and street props.
- **Effects:** water, rain, splashes, dust, tyre smoke, exhaust, sparks, fire, impact debris, muzzle flashes if used and mission markers.
- **UI:** original logo, typography, minimap symbols, map markers, menus, vehicle iconography, loading art and accessibility graphics.
- **Audio:** engine layers, traffic beds, district ambience, footsteps, weather, radio transitions, original music, voice, UI and interaction effects.

### 4.2 Formats and optimization

- 3D source project: Blender `.blend` or equivalent editable source; runtime delivery: `.glb`/glTF 2.0.
- Textures: PBR base colour, normal, roughness/metallic/occlusion packed where appropriate. Prefer GPU-compressed KTX2/Basis Universal for runtime where pipeline support is verified.
- Geometry: mesh/texture LODs, sensible pivots, applied transforms, named materials, collision proxies separated from render geometry.
- Animation: named clips, documented rig hierarchy, consistent root motion policy, compression and retargeting test.
- SVG: clean vector source, `viewBox`, semantic IDs, no embedded external resources, no huge filters or proprietary artwork.
- Audio: source WAV plus compressed runtime export and metadata; licensed material tracked in `ASSET_LICENSES.md`.
- Use texture atlases/trim sheets only when they preserve visual quality and reduce material changes.
- Every model asset has a manifest record: ID, filename, source, creator, license, dimensions/scale, polygon count, texture sizes, LODs, collision, animations and test status.

### 4.3 Model capability honesty

NVIDIA Nemotron can help design, code, review, write SVG/XML, produce procedural geometry and author asset manifests. Do not assume a text model can output a production-quality rigged GLB binary or hand-authored motion-capture data. If it cannot provide an actual file in the current environment, it must provide an exact Blender Python generation script or a precise brief for a dedicated 3D tool, and label the output as a placeholder until inspected. Never claim an asset exists unless the file exists and opens.

### 4.4 Asset acceptance

Each character/vehicle/environment asset must be opened in the target runtime; scale and orientation checked; collision tested; normals/materials inspected; LOD distances checked; texture memory measured; and source/license recorded. Concept art is not a runtime model.

## 5. Technical architecture additions

### 5.1 Simulation loop

Use a fixed simulation timestep (initial target 1/60 second) with a capped accumulator and render interpolation. Clamp large delta after tab suspension; do not simulate minutes of physics after the browser returns. Pause must stop simulation timers, mission clocks where intended, AI and physics consistently.

### 5.2 Physics decision

Do a small physics proof-of-concept before selecting or expanding the physics dependency. Evaluate collision stability, character controller support, raycasts, vehicle suspension, WASM delivery size, browser compatibility and performance. A Rapier-based rigid-body foundation plus a custom raycast vehicle controller is a reasonable candidate; keep the interface abstract so the project can change the backend. Do not run a custom physics engine and a second physics engine on the same entity.

### 5.3 Modular project structure target

```text
src/
  app/                 # bootstrap, lifecycle, feature flags
  core/                # clock, event bus, state machine, logging, config
  renderer/            # renderer, quality presets, post-processing, context loss
  world/               # districts, chunks, roads, POIs, interiors, weather, time
  entities/            # entity lifecycle, pooling, LOD and registries
  player/              # controller, camera, animation, life, customization
  vehicles/            # catalogue, controller, damage, garage, traffic vehicle
  ai/                  # navigation, perception, pedestrian, traffic, police, enemies
  missions/            # graph, objectives, dialogue, checkpoints, rewards
  crime/               # crime events, witnesses, wanted level, dispatch, arrest
  combat/              # inventory, weapons, aiming, damage and stealth
  economy/             # ledger, stores, properties, businesses
  activities/          # races, jobs, challenges, collectibles
  transport/           # water, boats, swimming and aircraft
  ui/                  # HUD, menus, map, phone, journal, settings
  audio/               # mixer, spatial audio, radio, events
  save/                # schema, slots, migrations, backup/restore
  accessibility/       # remapping, subtitles, comfort and localization
  testing/             # test fixtures, debug overlays and scenario helpers
  data/                # validated JSON/JS data definitions
public/assets/
  models/ textures/ animations/ audio/ ui/ maps/
```

This is a target layout, not an instruction to create empty folders. Each module should be created when there is working code and a test for it.

### 5.4 Data and event contracts

Use typed-by-convention JSDoc or TypeScript migration when beneficial. Define stable IDs and schemas for entities, missions, vehicles, NPC archetypes, items, properties, business operations, world chunks and saves. Avoid circular imports. Use an event bus for cross-system notifications such as `crime:reported`, `mission:completed`, `vehicle:entered`, `property:purchased` and `district:discovered`. Events carry serializable IDs and validated payloads, not references to scene objects.

### 5.5 World chunk streaming

- Divide the city into authored, named chunks aligned to road/interior boundaries.
- Each chunk manifest lists geometry, collision, nav data, traffic graph, NPC spawn groups, audio zones, POIs, lighting and dependencies.
- Load near chunks asynchronously; prefetch likely next chunks based on velocity and route.
- Unload distant chunks only when no active mission, camera or save state depends on them.
- Keep collision and navigation readiness synchronized with visible geometry.
- Provide fallback geometry while loading, then transition without a visible pop-in where possible.
- Cache reusable assets and dispose GPU resources only when reference counts reach zero.

### 5.6 Data persistence and security

Use IndexedDB for larger/versioned save records and asset metadata; localStorage may remain appropriate for small settings only. Define save slots, autosave checkpoints, manual save, backup/export/import, integrity validation, version migrations and recovery from malformed data. Store world seed, story flags, mission states, inventory, cash ledger, owned vehicles, customization, properties, discovered POIs, activities, collectibles, settings and time.

Validate imported save files and clamp numeric values. Never execute code from a save. Do not store secrets or user credentials. Core gameplay should work offline after initial files are served/cached. Avoid network requests at runtime except explicitly enabled optional features. No analytics/tracking by default.

### 5.7 Error, loading and recovery states

Provide progress loading screen, chunk loading indicator, retry path for failed asset, fallback model/material, WebGL context lost/restored handling, IndexedDB unavailable handling, save corruption recovery and a clear unsupported browser screen. Log structured errors to a local debug console in development; never show raw stack traces to normal players.

## 6. Performance, visual and stability contract — expanded

### 6.1 Frame-time targets

- 60 FPS corresponds to approximately 16.7 ms per frame.
- 30 FPS corresponds to approximately 33.3 ms per frame.
- Measure frame-time distribution (median, p95, p99), not just a rounded instantaneous FPS counter.
- Initial desktop target: High preset aims for stable 60 FPS at 1080p on the declared reference GPU; Balanced targets stable 60 or 45 FPS depending on hardware; Low targets stable 30 FPS at reduced resolution/effects. The exact reference hardware must be recorded before a pass/fail claim.
- A quality preset must not change gameplay outcomes or mission fairness.

### 6.2 Budgets to establish by profiling

Set measured budgets for: CPU simulation, AI, render submission, GPU frame, draw calls, visible triangles, shadow casters, texture memory, audio voices, entity count, chunk load time and memory after 30-minute session. Begin with conservative budgets and tune to actual test devices. Do not invent metrics or declare success from source inspection alone.

### 6.3 Required optimization techniques

Instancing and batching for repeated props; frustum/occlusion culling; distance-based LOD; impostors for distant skyline/vegetation only; texture compression; shared materials; mesh compression; pooled particles/entities; spatial partitioning; AI simulation LOD; fixed-step capped physics; visibility-based animation updates; async chunk loads; shader warm-up; adaptive render scale; reduced shadow cascades; post-processing presets; and disposal of unused GPU resources.

### 6.4 Quality settings

Presets: Low, Balanced, High and Custom. Individual settings: render scale, shadow resolution/distance, ambient occlusion, reflections, water quality, crowd density, traffic density, vegetation density, post-processing, motion blur, anti-aliasing, texture quality, draw distance and frame cap. Make every setting meaningful and test it. Detect unsupported capabilities gracefully.

### 6.5 Performance acceptance scenario

Record the same repeatable 10-minute route on each target device: starting area, dense market, high-speed road, waterfront, mission checkpoint, traffic encounter, police pursuit, rain transition and return to safehouse. Capture browser, OS, GPU, driver, resolution, preset, build hash, average FPS, p95/p99 frame time, draw calls, visible triangles, memory estimates and any long frame spikes. Run a 30-minute soak test and check memory growth.

## 7. Development order and dependency gates

1. **Audit and baseline:** source map, known bugs, build, browser test, screenshot and performance baseline.
2. **Modular architecture:** preserve 0.1 behaviour and create tests before large rewrites.
3. **Input, camera, player state:** fixed-step movement, collision, jump/crouch/interact, life states.
4. **Physics proof and vehicle framework:** one high-quality car; enter/exit, collision, damage and save.
5. **Road graph and one polished district:** geometry, collision, POIs, traffic signals and chunk manifests.
6. **Population and traffic:** pedestrian/vehicle navigation, perception, schedules and simulation LOD.
7. **Crime and police:** crime events, witnesses, dispatch, search, pursuit, wanted levels and arrest.
8. **Mission engine:** data-driven objectives, checkpoints, retries, branching and story flags.
9. **Combat/stealth:** inventory, enemy AI, aiming, melee, cover and balance.
10. **Economy and properties:** cash ledger, stores, garages, safehouses and business loops.
11. **Activities and collectibles:** races, side jobs, events, records and completion tracking.
12. **Water/transport:** swimming, boats, docks; aircraft only after transport gate passes.
13. **Interiors and city expansion:** stream more districts and functional interiors.
14. **Dynamic world/audio:** weather, schedules, ambience, radio, dialogue and voice where ready.
15. **Visual production pass:** replace greybox assets with optimized licensed/original assets; never replace gameplay with a static backdrop.
16. **Accessibility/UI:** full map, journal, phone, menus, settings, localization readiness and remapping.
17. **Content completion:** campaign, side activities, secrets, property/business content and post-game.
18. **Optimization and QA:** profile all stress scenes, fix regressions and run release suite.
19. **Release candidate:** offline behaviour, install/hosting, credits, licenses, save migration, known issues and final archive.

A gate may not be skipped just because the model produced a large amount of code. Each gate needs a passing build, a test report and an updated project status.

## 8. Extra systems that are easy to forget

- **World-state persistence:** doors, pickups, business stock, story changes and destroyed/moved objects must follow clear persistence rules.
- **Mission interruption policy:** define what happens when the player enters a shop, dies, changes vehicle, leaves district or triggers another mission.
- **Safe zones:** define whether weapons, police, faction enemies and vehicle damage behave differently in safehouses, hospitals, shops and mission hubs.
- **Spawn director:** avoid spawning traffic, NPCs, mission actors or police in view; reserve critical mission spawns and prevent overcrowding.
- **Navigation validation tools:** visualize road graphs, pedestrian nav, cover points, spawn volumes, district bounds and chunk portals.
- **Developer tools:** debug overlay for FPS/frame times, current district/chunk, entity counts, mission state, AI state, collision shapes, nav paths, save schema and event log.
- **Content authoring tools:** data validation, mission graph viewer, vehicle tuning page, POI list, spawn editor and localization key checker.
- **Gamepad and Steam Input-style browser mapping:** test actual hardware; do not mark controller support complete from keyboard emulation.
- **Browser lifecycle:** suspend/resume, page refresh, full-screen change, pointer lock loss, visibility change, storage quota and context restore.
- **Build/deployment:** correct asset base paths, cache headers, compression, hashed assets, static hosting fallback, HTTPS where required and no dev server in production.
- **Privacy and legal:** privacy notice if any optional network feature is ever added, third-party license register, music clearance, trademark search by owner, and credits.
- **Player safety:** content notice, volume defaults, flashing-effects setting, data deletion/export controls for local saves.
- **Localization/content pipeline:** strings outside logic, subtitle line IDs, pluralization and fallback font coverage.
- **Narrative continuity:** character schedule and mission state should not contradict story chapter or time-of-day state.
- **Economy exploit testing:** duplicate payouts, save rollback, repeated collectible, free repair loops, sell/rebuy loops and mission retry abuse.
- **No softlocks:** missing vehicle, trapped NPC, inaccessible mission contact, blocked route, insufficient equipment and failed asset loads all need recovery paths.

## 9. New milestone prompts

The complete copy-and-paste prompts are provided in `NEMOTRON_PROMPT_PACK_V2.md` and are also appended to the master plan. Run one at a time. The model must return changed files, tests, actual results, known issues and the next safe prompt. Never let it silently skip tests or create fake completion claims.

## 10. Release gate checklist

A release candidate is not ready until:

- [ ] All seven districts in the release scope have tested routes, collision, POIs and meaningful activities.
- [ ] Main campaign and side activities in the release scope are authored, playable and reward-balanced.
- [ ] Player movement, combat, vehicles, police, economy, properties, map, save/load and world simulation have integration tests.
- [ ] Every UI control works or is clearly unavailable and excluded from the release build.
- [ ] No missing, unlicensed or untracked runtime assets remain.
- [ ] Save schema migration, backup/export/import and corrupted-save recovery pass.
- [ ] Offline core gameplay works after app assets are cached/available.
- [ ] Browser console is free of high-severity errors in the release path.
- [ ] Performance test report includes real hardware/browser details, p95/p99 frame times and 30-minute soak test.
- [ ] WebGL context loss, resize, tab suspend/resume and storage failure have safe behaviour.
- [ ] Accessibility settings are real and tested.
- [ ] Build, production preview and static-host path test pass.
- [ ] Known limitations, controls, credits, licenses and version are documented.

## 11. Updated status language

Use only these terms in project tables:

- **Implemented + tested:** code exists and the specified test passed on recorded hardware/browser.
- **Implemented, unverified:** code exists but the runtime test has not passed or has not been run.
- **In progress:** partial behaviour exists; missing cases are listed.
- **Designed:** requirements and data contracts exist; implementation does not.
- **Blocked:** a named dependency/tool/hardware problem prevents progress.
- **Deferred:** intentionally excluded from the current release scope.

Do not use “done”, “complete”, “perfect”, “GTA-ready” or “fully optimized” based on generated code alone.

---

# Appendix — Original Solara Bay world-layout diagram

The following diagram is a planning map only. It is not a final navigable 3D map or a scale-accurate road network. The runtime world must be built from real chunks, roads, collision and navigation data.

![Original Solara Bay district layout](public/assets/solara-world-layout.svg)

# Appendix — V2 SVG asset sources

The project includes `public/assets/solara-world-layout.svg` and `public/assets/gameplay-icons.svg` as editable original assets. Use them as design references and UI symbols; do not treat a flat SVG as a substitute for world geometry.

### 2.20 Vehicle acquisition, parked vehicles, theft and impound

Vehicle interaction needs a complete lifecycle, not only the enter/exit key.

- Parked vehicle spawn zones and parking rules; no vehicle may spawn through a visible solid object or in a mission-critical lane.
- Vehicle states: parked, locked, unlocked, alarmed, occupied, stolen, owned, mission-reserved, damaged, impounded, stored and destroyed/recoverable.
- Original vehicle acquisition paths: purchase from a fictional dealership, unlock from story, win a race, find a special vehicle, receive from a contact, or take a parked/street vehicle where the game rules permit.
- Vehicle theft can create a crime event, alarm noise, witness report and owner reaction. The alarm must be audible/visible enough to communicate the risk.
- Vehicle ownership must be represented by a stable unique ID and catalogue definition. A temporary street vehicle is not automatically part of the player's permanent collection.
- Garage storage has explicit capacity and retrieval rules; do not silently delete an owned vehicle if capacity is full.
- Police impound should identify the vehicle, show location/cost/recovery conditions and provide a fair retrieval route. Mission-critical/owned vehicles need a safe recovery fallback.
- Service stations/garages can repair, repaint and modify compatible vehicle properties. Upgrades must have visible effects and persisted values.
- Optional vehicle insurance or recovery fees should only be included if they add clarity rather than tedious punishment.

**Acceptance:** vehicle states cannot contradict each other; stolen/owned/mission vehicles behave differently; parked traffic does not duplicate; impound and garage round trips pass save/load tests; the player can recover any required vehicle after a failure.

### 2.21 Public transport and city mobility

- Add a limited number of authored bus/ferry routes only after roads, docks and schedules work.
- Stops have clear signs, arrival states, interaction points and safe boarding/disembarking placement.
- Public transport may be rideable as a passenger, but it does not need a full passenger simulation for every NPC.
- Ferry routes can connect mainland and Coral Keys where water transport supports the world layout.
- Travel cost, schedule, wait time and destination must be clear. Avoid a fast-travel shortcut that bypasses mission restrictions or breaks story timing.
- Public transport vehicles use the traffic/world simulation LOD and do not need fully simulated passengers at distance.

**Acceptance:** boarding and leaving cannot trap the player; routes follow valid paths; service schedules are predictable in tests; public transport never bypasses a mission lock or moves the player into a blocked chunk.

### 2.22 Dynamic encounters and ambient world events

Build an event director that selects from authored, bounded events according to district, time, weather, story progress, player proximity and cooldown. Examples: minor road collision, stranded driver, port worker request, lost tourist, street race invitation, suspicious cargo, local dispute, emergency call, vehicle breakdown, small public event or faction patrol.

- Events must be authored templates with entry trigger, actors, objective, timeout, success/fail, rewards and cooldown.
- Never spawn an event directly in front of the player or during a critical story cutscene/mission beat unless explicitly designed.
- The player can ignore most ambient events without penalty.
- Limit simultaneous active events and clean up actors/resources after completion or timeout.
- Some encounters can create story clues or unlock side activities, but do not generate random dialogue that contradicts story continuity.

**Acceptance:** events do not overlap destructively; no unbounded spawn loop; cooldowns persist appropriately; event actors are cleaned up; player can leave/ignore events; all rewards are idempotent.

### 2.23 Environmental interaction and lightweight destruction

- Interactive props can include doors, gates, switches, vending machines, payphones, ATMs, benches, ladders at authored points, dock controls, garage terminals and mission objects.
- Select props may be breakable or movable: bins, small signs, lightweight barriers, crates and mission-specific objects. Destruction should use pooled debris and bounded physics.
- Do not promise fully destructible buildings, road networks or every street prop. Such destruction would be costly and difficult to persist in a browser game.
- Hazards may include traffic, fire zones, water depth, temporary road works and mission obstacles. Communicate them clearly.
- Player interaction prompts use distance, facing, input and priority. Multiple nearby props must not flicker between prompts.

**Acceptance:** interaction selection is stable; props cannot be farmed for repeated rewards; physics objects sleep/despawn safely; persistent changes are limited to authored state and saved consistently.

### 2.24 In-world venues and mini-games

Optional venues may include an arcade, pool/darts table, fishing spot, driving range, dance venue, photo location, boardwalk challenge or other original activities that fit the setting. Each activity needs a complete loop: enter, instructions, input, result, reward/record and exit. Do not add an interactive-looking cabinet or table that has no actual minigame.

Mini-games must pause or limit unrelated simulation when appropriate, support input remapping, be skippable, and never block main-story progress. Keep the number small until each is fun and tested.

**Acceptance:** each venue can be entered and exited safely; result/reward is calculated correctly; no mission state leaks into the mini-game; records persist and can be replayed without duplicating one-time rewards.

### 2.25 Cash services and financial interactions

- Add ATMs/bank counters only if cash/banking creates a meaningful risk/reward loop. Distinguish carried cash, account balance and business ledger clearly.
- Optional deposits/withdrawals must be atomic, have clear transaction history and be resilient to browser refresh/storage errors.
- Do not make the player repeatedly travel to deposit trivial amounts. A convenience option may be available at safehouses.
- No real-money purchases, payment integrations or external financial accounts are part of the game.

**Acceptance:** ledger balances reconcile; transactions cannot duplicate or go negative unless an explicitly designed debt system exists; UI labels carried cash and bank balance unambiguously.

### 2.26 Animation quality and motion direction

Because the game target calls for highly animated presentation, treat animation as a dedicated production system rather than an afterthought.

**Character animation library:** idle variants, look/turn, walk/jog/sprint start-stop, direction changes, pivot, jump, fall, land, crouch, authored climb, swim, interaction, door/vehicle entry-exit, sit/stand, melee, aim, reload, hit reaction, stagger, surrender/arrest, recovery, dialogue gestures and emotes. The player and named cast require consistent rig scale and retargetable clips. Crowd variants should share optimized base rigs where appropriate.

**Animation graph:** define state transitions, blend durations, priority rules, upper/lower body layering, locomotion blend parameters, root-motion policy and fallback bind pose. Avoid hard snaps between incompatible clips. Use event markers for footsteps, door contacts, reload and interaction timing.

**IK and secondary motion:** use foot placement/IK on uneven ground only if it remains stable; hand IK for steering/selected interactions; head-look for important conversations; subtle cloth/hair/prop secondary motion only for close characters. Never run high-cost IK for distant crowds.

**Vehicle animation:** wheel steering and rotation, suspension travel, body lean, brake lights, indicators, headlights, damage panels, doors, hood/trunk where modelled, boat bob/wake and aircraft control surfaces. Use a lower-cost animation/physics representation at distance.

**Environment animation:** traffic signals, neon/sign flicker with authored rules, flags, palms and selected foliage wind, fountains, water waves, boat bob, distant harbour activity, smoke/steam, ambient particles and shop/window activity. Avoid animating every object every frame.

**Cinematics and facial performance:** named character rigs should support expression clips and lip-sync hooks if voice is produced. A full facial capture pipeline is optional; do not ship crude mouth flapping as realistic lip-sync. Subtitle timing remains authoritative.

**UI motion:** purposeful transitions for map, phone, mission updates, notifications, radio tuning, menu focus and vehicle HUD. Respect reduced-motion mode and keep motion from obscuring driving information.

**Acceptance:** all clips have documented names/durations/loop flags; state transitions are tested; animation events fire once; distant animation updates are throttled; no animation changes simulation outcomes; reduced-motion mode suppresses eligible camera/UI movement; no placeholder rig is described as a final character asset.

### 2.27 Game modes, difficulty and replay rules

The core release is a single-player campaign plus free roam. Include clear difficulty presets if AI/combat difficulty warrants them, but do not fragment the campaign into many modes. Define New Game, Continue, Free Roam after story, mission replay, activity replay and optional New Game+ only after save migration and reward rules are stable. Mission replay must not duplicate unique story flags or one-time rewards.

### 2.28 Browser platform and install experience

- Provide a useful loading screen, progress/error state and WebGL2 capability check.
- Support desktop keyboard/mouse first; controller follows after actual hardware tests; touch/mobile is a separate responsive input and performance milestone.
- Optional PWA installation/offline cache may be added after static hosting and cache invalidation are tested. Do not make service-worker caching a source of stale asset bugs.
- Core game has no runtime account or analytics requirement. Local saves should have export/backup and deletion controls.
- Handle tab suspend/resume, browser refresh, pointer lock loss, audio gesture restrictions, storage quota and WebGL context loss.

**Acceptance:** a first-time player can load, understand controls, begin a new game, save and resume; a failed asset/chunk gives a recoverable error; production base paths and static hosting work.

## 8.5 Second coverage pass — overlooked systems checklist

- [ ] Parked vehicle lifecycle, alarms, theft, ownership, dealership, garage capacity and impound.
- [ ] Public transport routes, bus/ferry stops, boarding and passenger state.
- [ ] Dynamic authored random encounters with cooldowns and cleanup.
- [ ] Interactive props, selected breakable objects and hazard states.
- [ ] Functional in-world mini-games and venues.
- [ ] Optional bank/ATM cash services and ledger reconciliation.
- [ ] Complete character/vehicle/environment/UI animation graph and LOD policy.
- [ ] Mission interruption/resume/replay policy and reward anti-duplication.
- [ ] Browser install/loading/offline cache lifecycle.
- [ ] New Game/Continue/Free Roam/Replay/optional New Game+ save rules.

