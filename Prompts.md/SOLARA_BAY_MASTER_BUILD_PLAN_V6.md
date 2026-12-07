# SOLARA BAY: AFTERGLOW
## Master Game Bible, Build Plan, NVIDIA Nemotron Prompt Pack & Complete Starter Source

**Document version:** 5.0 (V5 remaining-gap closure, evidence contracts and final scope freeze)  
**Project build:** 0.1.0 vertical slice / Version 5.0 production specification  
**Date:** 3 December 2026  
**Target:** Desktop-first browser game, with mobile compatibility planned after input and rendering work  
**Primary implementation model:** NVIDIA Nemotron 3.5 Super VL  
**Engine direction:** Three.js / WebGL 2 / JavaScript ES modules / Vite  
**Project type:** Original open-world action-driving sandbox

> **Purpose of this file:** This is the single master instruction document for continuing the game. It contains the game bible, feature specification, technical architecture, production sequence, model prompts, performance rules, testing criteria, original SVG source, and the first playable source code. Treat the project ZIP as the executable project and this document as its source of truth. Version 2.0 adds the expanded gameplay bible and prompts 00–27; Version 3.0 adds content pipelines, browser hardening, accessibility, CI and prompts 28–42; Version 4.0 adds systemic integration, game-feel contracts, production runtime/release operations, content-balance playtesting, scope lock and prompts 43–57. Version 5.0 closes measurable content, interaction, deterministic replay, save durability, security/supply-chain, performance and player-support gaps with prompts 58–72. There are 73 numbered prompts total (00–72). The current executable prototype remains build 0.1.0.

---

## 0. Non-negotiable project rules

1. **Make an original game.** Use the breadth of systems in classic open-world crime-action games as a genre benchmark. Do not reproduce another game's map, named characters, plot, mission scripts, dialogue, logos, UI, music, sound recordings, textures, models, or other recognizable protected expression. This project has its own city, cast, factions, story, vehicles, brands, landmarks, and sound identity.
2. **Do not call the current prototype a finished game.** Build 0.1 is a playable technical slice. It is not a full campaign and does not yet contain the complete feature set in this document.
3. **Do not replace working code with mockups.** Preserve the running project, controls, save format, and all working systems. Refactor in small verified steps. Use git commits or a clean backup before major changes.
4. **No fake buttons or dead UI.** Every visible interactive control must work, be explicitly marked unavailable, or be removed until implemented. Never present placeholder functionality as complete.
5. **No fake “perfect FPS” claims.** Measure real frame time on target devices. Smoothness is a target supported by budgets, adaptive quality and testing—not a guarantee that can be made without knowing the user's hardware and browser.
6. **Optimize while building.** Do not wait until the city is full before introducing instancing, level of detail, world chunks, pooled entities, texture budgets, visibility culling, profiling and device quality presets.
7. **No giant monolithic source file after the prototype.** `src/main.js` is intentionally one-file scaffolding for the first slice. As the project grows, split it into modules with clear contracts and tests.
8. **No unlicensed third-party assets.** Use original assets, public-domain assets, or assets with a license that permits the intended commercial use. Record source, license, attribution and modification information in `ASSET_LICENSES.md`.
9. **No network requirement for core gameplay.** The shipped single-player game should load and save locally after its assets are installed. Do not add login, analytics, cloud save, tracking or third-party advertising by default.
10. **Keep the world readable and fun.** Prioritize responsive movement, good vehicle handling, clear objectives, useful map navigation, believable city activity and mission variety over decorative complexity.

### 0.1 Scope reality and quality target

A complete open-world game with the systemic breadth of a commercial title involves a large team, custom art and animation, level design, mission writing, physics, audio, QA and extensive optimization. One Markdown file cannot honestly contain a finished commercial-scale world or guarantee that it will run perfectly on every PC. The work delivered here is the **runnable foundation and the full production blueprint**. NVIDIA Nemotron should extend the project one verified milestone at a time.

The ambition is modern browser visuals that exceed the visual quality of a 2002-era 3D game. That requires high-quality original 3D character and vehicle models, consistent art direction, physically plausible lighting, material authoring, animation, post-processing and efficient streaming. The current procedural city is deliberately a low-cost greybox-style world; it is not yet at that final art target. Do not disguise that gap with screenshots or marketing claims.

---

## 1. Game identity and creative direction

### 1.1 Working title

**SOLARA BAY: AFTERGLOW**

Tagline: **The coast is calling.**

A fictional coastal city in 1986: a sun-washed harbour, glowing night districts, palm-lined avenues, old neighbourhoods, industrial docks, hill roads, neon signs, street markets, private marinas and a developing high-rise skyline.

### 1.2 Core fantasy

The player arrives in Solara Bay with little money, a few contacts and a complicated past. They explore a dense, reactive city, take jobs, build relationships, earn money, acquire vehicles and properties, uncover a wider smuggling conspiracy, and decide how visible or discreet they want to be.

The experience should support several play styles:

- **Story player:** follows authored missions, character arcs and faction consequences.
- **Free-roam player:** drives, explores, finds secrets, discovers locations and creates their own activities.
- **Collector:** finds vehicles, customizes them, purchases safehouses and completes collections.
- **Challenge player:** pursues time trials, stunt challenges, delivery records, races and skill medals.
- **World observer:** enjoys ambient traffic, pedestrians, radio, weather, sunsets and the changing city.

### 1.3 Original story premise

**Protagonist:** Eli Navarro, a former harbour mechanic returning to Solara Bay after years away. He discovers that the marina where his family worked is being forced into a quiet takeover by a private logistics group. A small repair job pulls him into a network of debt, smuggling, political influence and rival crews.

**Supporting cast (working names; all may be revised as original writing develops):**

- **Tessa Ward:** practical owner of a struggling garage and Eli's first ally.
- **Dario Quill:** late-night radio host who trades information for favours.
- **Captain Imani Cross:** detective investigating the port's criminal supply chain.
- **Rhea Solis:** marina operator trying to protect local boat owners.
- **Victor Sable:** polished logistics executive whose public business hides a private operation.

These characters are new creative material for this project. Do not copy personalities, dialogue, outfits, biographies or story beats from existing games, films or TV series.

### 1.4 Districts and city layout

The first full world should be a connected city made of streaming districts. District names are original and provisional.

| District | Visual identity | World role | Systems to showcase |
|---|---|---|---|
| Marina Crescent | Boardwalk, yachts, low-rise shops, sea walls and palms | Starting district and early missions | Boating, courier jobs, garage, waterfront races |
| Old Lantern | Narrow streets, older buildings, local shops, market alleys | Dense pedestrian district | On-foot exploration, contacts, shops, foot pursuits |
| Glassline | High-rise skyline, plazas, hotels and corporate towers | Wealth and power centre | Luxury vehicles, security, high-value missions |
| Palmetto Heights | Residential blocks, villas, hillside roads | Safehouses and local life | Properties, custom garages, neighbourhood jobs |
| Breakwater Works | Container yards, warehouses, cranes and rail sidings | Industrial port and story conflict | Cargo missions, stealth routes, heavy vehicles |
| Sunfield Airstrip | Hangars, open runways, service roads | Later-game transport hub | Aircraft, flight challenges and long-distance missions |
| Coral Keys | Small islands and bridges beyond the harbour | Late-game exploration | Boats, hidden items, races and scenic routes |

**World layout principles:** readable landmarks, multiple route choices, clear district silhouettes, short travel times between early-game locations, hidden shortcuts, pedestrian cut-throughs, coastline views and vehicle variety. Build a small high-quality district first; expand through modular chunks rather than one giant unstructured scene.

### 1.5 Visual identity

- Warm sunset amber, coral, dusty rose, petrol blue, deep navy and restrained neon violet.
- Modern PBR materials with art-directed roughness; avoid making every surface glossy.
- Layered skyline: low-rise foreground, mid-rise district silhouettes and a distant skyline.
- Strong day/night contrast without crushing shadow detail.
- Deliberate fog and atmospheric perspective; do not use fog to hide broken LOD transitions.
- Consistent original typography, icon family, signage and vehicle branding.
- Smooth camera acceleration, subtle camera damping, suspension response, tyre movement, cloth/hair secondary motion and ambient animation.
- Animation should support the game's feel, not compete with readability or consume unnecessary frame time.

### 1.6 Original concept art

The included generated image is a visual direction reference for lighting, waterfront composition, colour palette and city mood. It is not a final game render and must not be copied as a texture for every building.

![Solara Bay original concept art](public/assets/solara-bay-key-art.webp)

Original image files:

- `public/assets/solara-bay-key-art.webp` — compressed in-game start-screen background.
- `public/assets/solara-bay-key-art.png` — higher-quality original source image.
- `public/assets/solara-mark.svg` — original emblem.
- `public/assets/solara-wordmark.svg` — original title lockup.
- `public/assets/ui-icons.svg` — reusable SVG symbol sheet.

---

## 2. Feature specification — full-game target

This is the long-term target, not a claim that all features already exist. Use the implementation status column to determine what is actually working today.

| System | Full-game requirement | Build 0.1 status |
|---|---|---|
| Open world | Connected coastal city, multiple districts, interiors, roads, bridges, coastline and discoverable locations | Small procedural district only |
| On-foot movement | Walk, sprint, jump, crouch, climb where authored, interact, fall recovery, responsive third-person control | Basic walk and sprint |
| Character | Original player model, animation state machine, facial identity, outfit variants and smooth transitions | Primitive procedural character |
| Vehicles | Cars, motorcycles, utility vehicles, boats and aircraft with distinct handling | One drivable arcade coupe |
| Vehicle interaction | Enter/exit, door animations, seat choice where applicable, engine states, lights, radio, handbrake, damage and repair | Enter/exit, throttle, steering and braking; simplified |
| Traffic | Lane-aware routing, traffic lights, yielding, collisions, vehicle diversity and density scaling | Small looping traffic set |
| Pedestrians | Spawn scheduling, routes, idles, reactions, conversations, flee/help/call authorities behaviours | Simple wandering agents |
| Police response | Heat levels, witness logic, pursuit vehicles, search zones, roadblocks, arrest/escape and heat cooldown | One basic pursuing police car; mission sets one star |
| Missions | Main story, side jobs, branching objectives, checkpoints, timers, fail/retry, cutscenes and rewards | One three-checkpoint relay job |
| Combat | Contextual melee, original ranged-weapon system, aiming, cover, hit reactions, damage, ammo and accessibility settings | Not implemented |
| Factions | Distinct groups, territory influence, reputation, mission access and consequences | Not implemented |
| Economy | Cash, payouts, stores, repair, property, vehicle purchases, upgrades and recurring income | Cash counter and mission reward only |
| Properties | Safehouses, garages, storage, wardrobe, save points and unlockable interiors | Not implemented |
| Shops | Clothing, vehicle repair/customization, food, equipment and convenience stores | Not implemented |
| World activities | Races, time trials, stunt routes, courier tasks, taxi jobs, cargo runs, hidden finds and mini-games | Not implemented |
| Water | Shoreline transitions, waves, boat physics, docks, swimming and water damage rules | Stylized animated water plane only |
| Aircraft | Ground handling, takeoff, flight, landing, camera and control assist | Not implemented |
| World simulation | Day/night, weather, ambient audio, traffic schedule, crowd density and district variation | Basic light cycle and water animation |
| Map/navigation | Full map, minimap, markers, GPS route guidance, discovered locations and route choices | Minimap only |
| UI | Pause, map, mission details, phone/menu, settings, vehicle UI, save/load and accessibility | HUD, start, pause and completion screens |
| Audio | Original score, radio stations, ambience, vehicle sounds, footsteps, UI and spatial mixing | No authored audio yet |
| Persistence | Versioned local saves, settings, save migration, corruption handling and multiple slots | Single localStorage save |
| Accessibility | Remappable controls, subtitles, UI scale, colour options, reduced motion, camera sensitivity and aim assist settings | Not implemented |
| Quality | Stable frame pacing, device tiers, memory budgets, profiling and regression tests | Initial pixel-ratio fallback only |

### 2.1 Classic open-world system coverage checklist

The full-game objective is to reproduce the *breadth of play systems* expected from a classic open-world crime-action sandbox, while keeping all expression, implementation and content original. This list is broader than the current prototype and should be treated as a long-term requirements checklist.

| Capability family | Required original implementation | Status |
|---|---|---|
| Main story | Multi-chapter story campaign, mission contacts, cutscenes, dialogue, unlocks and finale | Planned |
| Mission variety | Driving, racing, pursuit, escape, delivery, collection, escort, combat, stealth/search and timed jobs | One simple route mission only |
| Side missions | Taxi-style passenger jobs, emergency-response challenges, courier routes, port/warehouse jobs, street races and stunt challenges | Planned |
| City activities | Time trials, race events, vehicle challenges, hidden routes, collectible hunts and district challenges | Planned |
| Map exploration | Open streets, alleys, coast, piers, bridges, hills, industrial zones, shortcuts and discoverable landmarks | Small procedural area |
| Vehicle classes | Compact cars, sedans, sports cars, muscle-style cars, vans, trucks, motorcycles, boats and aircraft | One coupe + simplified traffic |
| Vehicle features | Enter/exit, ownership, storage, repair, damage, paint, performance upgrades, lights, handling profiles and vehicle-specific activities | Basic enter/exit and driving |
| Player abilities | Walk, run, sprint, jump, crouch, interact, climb/ledge actions where authored and contextual movement | Walk + sprint |
| Combat and equipment | Melee, ranged equipment, pickups, ammo, aiming, damage, health, armour if used, cover and enemy reactions | Planned |
| Police and law | Patrols, witnessed events, wanted escalation, pursuit, search, roadblocks, arrest/fines and escape | One basic chase demonstration |
| Factions | Distinct crews, rivalries, territory influence, mission access and reputation consequences | Planned |
| Properties and businesses | Safehouses, garages, purchasable locations, business missions, storage and income loops | Planned |
| Shops and services | Clothing, repair, paint/customization, equipment, food/health services and vehicle purchases | Planned |
| Collectables | Hidden packages/caches, unique discoveries, stunt markers and district completion sets | Planned |
| Player progression | Money, health, equipment, outfits, owned transport, mission ratings, stats and unlocks | Cash / health only |
| World population | Pedestrians, traffic, vendors, patrols, ambient groups and context reactions | Basic wanderers + looping traffic |
| World simulation | Time of day, weather states, lighting changes, district schedules, waterfront ambience and traffic density | Day/night + shader water |
| Interiors | Shops, garage, safehouse, mission spaces and selected public interiors | Not implemented |
| Audio | Original radio stations, licensed/original songs, talk segments, ambience, vehicle sound and spatial effects | Not implemented |
| HUD/navigation | Radar/minimap, full map, mission route, cash, health, wanted level, vehicle speed and interaction feedback | Minimap + HUD |
| Saving | Multiple local slots, autosave, manual save, schema migration and offline persistence | One basic local save |
| Replayability | Replayed jobs, personal bests, challenge scores, free-roam sandbox and optional post-game goals | Planned |

Do not add every feature at once. Build each as a coherent system and verify it against the related phase acceptance gates. A feature counts as done only when it has real gameplay, a UI path, save behaviour where relevant, error handling and a test—not merely a menu item.

### 2.2 Core loop

1. Explore a district and discover a person, location or activity.
2. Accept an objective with clear stakes and a readable destination.
3. Choose how to complete it: drive, walk, use a shortcut, change vehicle or prepare equipment.
4. React to the world: traffic, pedestrians, police heat, weather, time and hazards.
5. Complete objectives, receive money/reputation/unlocks and update story state.
6. Use rewards to acquire/customize vehicles, access properties, unlock new districts and discover new activities.
7. Return to free roam with persistent progress.

### 2.3 Mission taxonomy

Build a reusable mission framework, not one-off hard-coded scripts. Mission definitions should be data-driven and support:

- Contact/start trigger.
- Preconditions (story flag, time, owned vehicle, district access, reputation).
- Intro dialogue or short cinematic.
- Objective graph: reach, follow, collect, deliver, protect, race, escape, search, interact, use vehicle, survive or timed challenge.
- Optional bonus conditions.
- Fail conditions and retry points.
- Reward data: cash, reputation, unlock, story flag, item.
- Post-mission consequences and world-state updates.

Every objective must expose state to the HUD and save system. Mission logic must not live inside the render loop as tangled conditionals.

### 2.4 Police / heat taxonomy

Use a readable escalation model. The player should understand why authorities are responding and what reduces heat.

- Witness system: NPC sight line/distance and reporting delay.
- Evidence rules: loud disturbance, vehicle theft, restricted-zone entry, attack or mission event.
- Heat levels: visual escalation and dispatch profile change by level.
- Search: police investigate the last known position instead of tracking the player perfectly through walls.
- Escape: break line of sight, leave a search radius, change vehicle or use authored hiding locations.
- Consequences: arrest/fine, vehicle impound or temporary mission failure, balanced so frustration is low.

No omniscient police AI. Use perception and world-state data so it feels fair.

---

## 3. Playable prototype delivered in this project

### 3.1 What works in build 0.1

- WebGL 2 rendering via Three.js.
- Procedural roads, instanced buildings, coastline, docks, palms, lamps and a city sign.
- Simple third-person character made from original procedural geometry.
- Keyboard movement and sprint.
- One original coupe model assembled from geometry; F enters/exits.
- Arcade throttle, reverse, steering, handbrake and simple building collision.
- Small traffic fleet and wandering pedestrian agents.
- Animated stylized water shader and day/night lighting cycle.
- One contact marker and a three-checkpoint delivery mission.
- One basic police pursuit vehicle during that mission.
- Cash, health, wanted stars, speed, district, objective, minimap and clock HUD.
- Mission reward and a completion overlay.
- Local save in browser storage; P or pause menu saves.
- FPS display toggle with F3 and a coarse adaptive pixel-ratio response to sustained low/high FPS.

### 3.2 Controls

| Key / input | Action |
|---|---|
| W / A / S / D or arrow keys | Walk / drive |
| Mouse | Rotate third-person camera after clicking the 3D viewport |
| Shift | Sprint on foot |
| F | Enter / exit the orange coupe |
| E | Start the Marina Relay when near the contact |
| Space | Handbrake / braking while driving |
| Esc | Pause / resume |
| P | Save local progress |
| F3 | Toggle FPS display |

### 3.3 Launch

Requirements: Node.js 22.12 or newer and npm. A desktop Chromium/Firefox browser with WebGL 2 and hardware acceleration is recommended.

```bash
cd solara-bay-webgame
npm install
npm run dev
```

Open the local development URL printed by Vite (normally `http://localhost:5173`). For a production bundle:

```bash
npm run build
npm run preview
```

### 3.4 First-play instructions

1. Start the app and press **ENTER SOLARA**.
2. Click inside the 3D scene to capture the mouse for camera movement. Press Esc to release/pause.
3. Walk with WASD. Hold Shift to sprint.
4. Press F near the orange coupe to enter or exit.
5. Approach the orange contact marker near the start area and press E to accept **Marina Relay**.
6. Follow the purple checkpoint ring shown in the world and minimap. Complete all three checkpoints before the timer expires.
7. The starter police vehicle will pursue during the job. Completing the route pays a cash reward.
8. Press P or open Pause and select **Save Local Progress**.

### 3.5 Known prototype limitations

- The city is a small generated area, not a full traversable multi-district world.
- The player, vehicles, traffic and pedestrians use primitive procedural meshes. They are placeholders for original production models and rigs.
- Collision and driving are arcade approximations, not a full rigid-body simulation.
- Traffic does not yet obey traffic lights or avoid the player with a complete decision system.
- Pedestrians wander; they do not yet have full social behaviour, witness logic or navigation around the whole city.
- Police pursuit is simplistic and exists to prove the gameplay loop.
- Only one mission is implemented. There is no full campaign, branching dialogue or cutscene pipeline.
- Combat, weapons, cover, inventory, property, shops, customisation, boats, aircraft, swimming, radio, authored soundtrack, voice acting and multiplayer are not implemented.
- There is no mobile touch-control layer in build 0.1.
- The generated splash image is a concept visual; the runtime city does not yet match that render fidelity.
- A complete browser build could not be compiled in this environment because dependency installation did not finish. JavaScript syntax was checked, but the project still needs `npm install`, `npm run build` and browser QA on the target machine.

---

## 4. Technical stack and architecture

### 4.1 Current dependency baseline

| Tool | Version | Purpose |
|---|---:|---|
| Node.js | 22.12+ | Development runtime and package tooling |
| Vite | 8.4.1 | Dev server and production bundler |
| Three.js | 0.187.0 | WebGL rendering, scene graph, geometry, cameras and materials |
| JavaScript | ES2022 modules | Game runtime |
| Browser APIs | WebGL 2, Pointer Lock, localStorage, requestAnimationFrame through renderer loop | Rendering, mouse look and local persistence |

Version research snapshot: [Three.js npm package](https://www.npmjs.com/package/three), [Three.js WebGLRenderer reference](https://threejs.org/docs/pages/WebGLRenderer), [Vite npm package](https://www.npmjs.com/package/vite), [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices), [MDN Pointer Lock](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API), [MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame).

Check these sources again before upgrading. Pin exact tested versions in `package.json` and commit `package-lock.json`. Do not update engine dependencies in the middle of a feature task without building and testing.

### 4.2 Runtime layers

Split the prototype into these modules as the next architectural milestone:

```text
src/
  app/
    GameApp.js              # Lifecycle, start/pause/resume/dispose
    GameState.js            # Global state machine and state transitions
    EventBus.js             # Typed event names and payload contracts
    InputManager.js         # Keyboard, mouse, pointer lock, future touch/gamepad
    SettingsManager.js      # Quality, audio, controls, accessibility
  engine/
    Renderer.js             # Three.js setup, resize, context recovery, quality
    Time.js                 # Fixed update accumulator, frame delta and pause
    AssetManager.js         # Loading, caching, disposal, progress
    WorldStreamer.js        # Chunk visibility, load/unload and LOD
    EntityRegistry.js       # Entity ownership and lifecycle
    ObjectPool.js           # Reusable projectiles, effects and agents
    PerformanceMonitor.js   # Frame-time, draw-call, memory and long-task metrics
  world/
    WorldBuilder.js         # District and city assembly
    DistrictConfig.js       # Data-only district definitions
    RoadNetwork.js          # Lanes, intersections and route graph
    SpawnDirector.js        # Traffic/pedestrian density and schedules
    WeatherSystem.js        # Weather state and transitions
    DayNightSystem.js       # Sun, sky, fog, ambient and lamp profiles
  actors/
    CharacterController.js  # Player movement, locomotion and camera target
    CharacterAnimator.js    # Animation graph and transition blending
    VehicleController.js    # Arcade/physics vehicle abstraction
    VehicleCatalog.js       # Vehicle data and unlocks
    PedestrianAI.js         # Utility/finite-state agent behaviour
    TrafficAI.js            # Lane-following, junction and avoidance AI
    PoliceAI.js             # Perception, search and pursuit state machine
  gameplay/
    InteractionSystem.js    # Context prompts and action dispatch
    MissionSystem.js       # Mission state machine and objective graph
    MissionDefinitions/     # Data-driven mission files
    WantedSystem.js         # Witnesses, heat, search and escape
    CombatSystem.js         # Weapon/melee abstractions and damage routing
    InventorySystem.js      # Items, equipment and pickups
    EconomySystem.js        # Cash, shops, rewards and pricing
    PropertySystem.js       # Safehouses, garages and storage
    WorldActivitySystem.js  # Races, courier jobs, stunts and challenges
  ui/
    HUD.js                  # Health, cash, speed, wanted and objective
    Minimap.js              # Player, route, contacts and icons
    FrontendScreens.js      # Start, pause, settings, save slots
    MapScreen.js             # Full map, legend and GPS route
    MissionScreen.js        # Mission details, summary and rewards
  persistence/
    SaveManager.js          # Versioned schema, validation and migration
    SaveSchema.js           # Explicit schema version and validators
  audio/
    AudioManager.js         # Bus routing, spatial emitters and user settings
    RadioSystem.js          # Original tracks and station selection
  data/
    vehicles/
    districts/
    items/
    missions/
  main.js                  # Small bootstrap only
```

**Rule:** systems communicate through stable methods/events, not by mutating each other's internal objects. Keep the player controller independent from HUD markup. UI observes game state; gameplay never queries DOM text to decide what is happening.

### 4.3 Core update architecture

- Render as often as the browser permits through `WebGLRenderer.setAnimationLoop`.
- Use a **fixed timestep** for physics and AI (initial target 1/60 second) with an accumulator and a cap on catch-up steps. Use interpolation for rendering transforms.
- Clamp large frame deltas after tab switching, minimise/resume and long stalls.
- Pause simulation and audio cleanly when the game is paused or the tab is hidden.
- Separate input collection, fixed simulation update, presentation update and rendering.
- Make mission/state transitions event-driven.
- Ensure object creation/disposal is explicit. Reuse temporary vectors and matrices in hot loops to reduce garbage collection.

### 4.4 Physics direction

The current car is intentionally a lightweight arcade controller. For the full game, evaluate a maintained WASM-capable 3D physics engine such as Rapier and verify its current package, license, worker behaviour and browser support before adoption. Do not add a physics engine merely for prestige. Compare measured quality and cost against a custom simplified vehicle model. The player, vehicles, world collisions and ragdolls need consistent ownership and collision layers.

### 4.5 Asset pipeline

- Author characters, vehicles, props and modular buildings in Blender or an equivalent 3D tool.
- Export glTF 2.0 / GLB with clean pivots, sensible scale, named materials and animation clips.
- Use KTX2/Basis texture compression where supported; use Draco or Meshopt only after measuring load/decode cost and compatibility.
- Build material atlases for repeated city assets where they reduce draw calls without producing unacceptable texture resolution.
- Use mesh instancing for repeated props, lamps, vegetation, windows and distant crowds.
- Keep texture sizes appropriate to projected screen size; do not ship 4K textures for objects that occupy 40 pixels.
- Generate LOD0/LOD1/LOD2 for hero and large environment meshes. Distant building silhouettes can be impostors or simplified meshes.
- Keep original Blender files, source textures and exports. Never overwrite source art with compressed runtime outputs.
- Record credits and licenses in `ASSET_LICENSES.md`.

### 4.6 World streaming

The final world must not keep every district's full assets, collision and NPC logic active at once.

- Divide the map into spatial chunks (initially evaluate 256m × 256m world units; determine final size after profiling).
- Keep a ring of chunks around the player active. Stream adjacent chunks asynchronously.
- Separate visual LOD from collision LOD and AI simulation LOD.
- Use near/mid/far population tiers for pedestrians and traffic.
- Keep a small persistent state record for mission-critical and player-owned entities outside the active region.
- Make chunk transitions deterministic and avoid visible popping at major roads and skyline edges.
- Add a loading budget: never parse/decode every asset synchronously during a frame.

### 4.7 Save architecture

Replace the single localStorage record before the game grows.

- Version every save schema (`schemaVersion`).
- Validate and clamp all values when loading; reject malformed structures safely.
- Store player position, health, money, unlocked districts, story flags, completed missions, properties, owned vehicles, vehicle modifications, world activity records, settings and play time.
- Use IndexedDB for larger state. Keep localStorage only for tiny preferences or migration flags.
- Use two rotating save slots or an atomic write strategy to reduce corruption risk.
- Add manual slots plus autosave checkpoints. Never autosave during a fragile partial mission transition.
- Provide export/import as a user-initiated file operation if desired.
- Make the app playable offline after the app bundle and assets have loaded.

---

## 5. Performance and visual-quality contract

Smooth performance is a design requirement. Treat the following as initial targets that must be measured and tuned; they are not guarantees for unknown hardware.

### 5.1 Initial target matrix

| Tier | Example target | Resolution target | Frame-rate goal | Visual profile |
|---|---|---:|---:|---|
| High | Recent dedicated GPU / modern desktop | 1920×1080 | 60 FPS target, higher when available | Better shadows, reflections, particles and higher LOD distance |
| Medium | Modern integrated GPU / mainstream laptop | 1600×900 internal or dynamic | 45–60 FPS target | Medium shadows, reduced density, selective post-processing |
| Low | Older integrated graphics / power-limited laptop | 1280×720 internal or dynamic | 30 FPS stable target | Low shadows, fewer agents, short LOD distance and reduced effects |

Measure the 1% low and frame-time consistency, not only average FPS. A stable 45 FPS can feel better than a fluctuating 60 FPS.

### 5.2 Frame-time budgets

- 60 FPS means approximately 16.67 ms total frame time.
- 30 FPS means approximately 33.33 ms total frame time.
- Keep average JavaScript simulation work small enough to leave GPU and browser overhead room. Establish actual budgets with profiling rather than making a fixed promise.
- Avoid large synchronous asset decodes, DOM layout thrashing, synchronous GPU readbacks and unbounded particle creation.

### 5.3 Rendering rules

- Use `InstancedMesh` or merged static geometry for repeated architecture and props.
- Reuse materials and geometries. Avoid one unique material per building/window.
- Keep shadow casting to important near-field objects; use baked or simplified lighting for static district geometry where appropriate.
- Use shadow distance and cascade quality appropriate to the active chunk.
- Use fog/atmosphere to improve depth but do not use it as the only LOD strategy.
- Set a capped device pixel ratio and adjust internal render resolution when GPU-bound.
- Use frustum culling and chunk culling. Add occlusion culling only if measured benefit outweighs its CPU cost.
- Prefer shader-side animation for simple repeated motion, but profile fragment cost.
- Reuse render targets and dispose of old GPU resources.
- Handle `webglcontextlost` / `webglcontextrestored` gracefully; show a recovery screen if restoration is not possible.

### 5.4 CPU and simulation rules

- Use a fixed timestep for physics and AI; do not make gameplay speed depend on monitor refresh rate.
- Use a spatial grid/quadtree for nearby actors and collision queries; do not test every pedestrian against every object.
- Update distant agents less often and simplify their decision logic.
- Pool bullets, debris, tyre smoke, impact effects and transient UI objects.
- Use deterministic random seeds for repeatable mission/traffic tests.
- Keep allocations out of the hottest per-frame loops.
- Use Web Workers for non-render-critical path searches, data processing or procedural generation where a measured win exists.

### 5.5 Quality presets

Implement `Auto`, `Low`, `Medium`, `High` and `Custom` profiles, with settings for:

- Render scale / resolution multiplier.
- Shadow resolution and shadow distance.
- Ambient occlusion quality or off.
- Reflection quality (screen-space / probe / planar only where justified).
- Anti-aliasing option.
- Texture quality.
- View distance / LOD thresholds.
- Traffic and pedestrian density.
- Particle count and effect quality.
- Water quality.
- Motion blur, bloom, chromatic aberration and depth of field individually toggleable.
- Reduced-motion accessibility mode.

Do not turn on every post-processing effect by default. Strong blur, bloom and chromatic aberration can make a driving game harder to read and expensive to render.

### 5.6 Performance acceptance gates

Before merging a performance-sensitive milestone:

1. Test a stationary view, fast driving, dense pedestrian area, police chase, mission completion and pause/resume.
2. Record average FPS, 1% low, frame-time graph, draw calls, triangles, geometry count, texture count and memory where available.
3. Compare Low/Medium/High profiles.
4. Confirm no sustained memory growth during a 20-minute play session.
5. Confirm no long main-thread stalls during chunk transitions.
6. Confirm the game recovers from tab blur, resize and pause without large delta-time jumps.
7. Document hardware, browser, OS, resolution and build commit with the measurements.

---

## 6. Detailed production roadmap

Work in these phases. Complete and verify each phase before starting the next. Keep the game playable after every phase.

### Phase 0 — Repository audit and baseline

**Goal:** understand the existing project before touching it.

- Read `MASTER_BUILD_PLAN.md`, `README.md`, all source and public assets.
- Install dependencies and run the dev server.
- Run production build and fix any build errors.
- Test every current control and mission flow.
- Record baseline FPS and draw calls at a fixed resolution.
- Identify bugs and create a tracked issue list.
- Commit the clean baseline.

**Exit gate:** baseline starts, can be played, builds successfully and has a bug list.

### Phase 1 — Modular engine foundation

- Split `main.js` into app, engine, world, actors, gameplay, UI, persistence and audio modules according to Section 4.2.
- Introduce a fixed-timestep update loop with interpolation.
- Add safe lifecycle methods (`init`, `start`, `pause`, `resume`, `dispose`).
- Add a central event bus and explicit state transitions.
- Keep behaviour unchanged while refactoring.

**Exit gate:** all current behaviours work after refactor; no circular module dependencies; build and smoke tests pass.

### Phase 2 — Character movement and camera

- Replace primitive body with an original rigged GLB character.
- Add idle, walk, jog, sprint, turn, start/stop and stumble animations.
- Use a responsive camera with shoulder offset, collision avoidance, damping and configurable sensitivity.
- Add jump/crouch only after ground detection and movement constraints work.
- Add optional mouse inversion and reduced camera shake.

**Exit gate:** no clipping through city walls, reliable ground contact, responsive stops/turns and stable animation blending.

### Phase 3 — Vehicle foundation

- Create a shared vehicle controller interface and vehicle data definitions.
- Upgrade the starter coupe to an original model with wheel pivots, lights, suspension animation, sound hooks and damage states.
- Add several distinct vehicles: compact, sedan, sports coupe, utility van and motorcycle.
- Add gear/engine state, acceleration curves, braking, handbrake, steering response, traction and collision response.
- Add vehicle enter/exit alignment and door animation.
- Introduce a vehicle garage and repair interaction.

**Exit gate:** every vehicle handles distinctly, can be entered/exited reliably, and remains controllable at variable frame rates.

### Phase 4 — City and district production

- Build a district kit: road segments, intersections, sidewalks, storefronts, signage, streetlights, props and modular façades.
- Author one high-quality district, not the entire city at greybox scale.
- Add road graph, lane direction, junction metadata and pedestrian navigation.
- Add chunk streaming, LODs, distant skyline and district entry transitions.
- Add interiors for mission-critical buildings with predictable loading and navigation.

**Exit gate:** one district looks cohesive, can stream in/out, and maintains target frame-time on Low and Medium profiles.

### Phase 5 — Traffic and pedestrian life

- Create traffic lane-following and junction behaviours.
- Add traffic light state machine, yield rules, obstacle avoidance and crash recovery.
- Add pedestrian route graph, crossings, idle points, group walking and district schedules.
- Add density scheduler by district/time/weather and distance LOD.
- Add ambient reactions to player driving and nearby events.

**Exit gate:** traffic does not gridlock in standard routes; pedestrians do not constantly walk into walls; density scales down cleanly under load.

### Phase 6 — Mission and dialogue framework

- Implement data-driven mission definitions and objective graph.
- Add mission contact interactions, preconditions, checkpoint routes, timers, fail/retry, optional goals and rewards.
- Add dialogue UI with subtitle timing and speaker identity.
- Add simple in-engine cutscene camera states.
- Build an authoring pattern so the model can add missions without editing core mission engine code.

**Exit gate:** at least five distinct mission templates use the same reusable system; save/load retains mission unlock states.

### Phase 7 — Police and world response

- Add witness perception and report events.
- Add heat levels and escalation data.
- Add police patrol, investigate, search, pursue, intercept, arrest and cool-down behaviours.
- Add line-of-sight and last-known-position search logic.
- Add roadblocks and backup only after performance profiling.

**Exit gate:** police response is readable and fair; player can escape through intended tactics; AI does not know hidden player position.

### Phase 8 — Combat, damage and equipment

- Design original melee and ranged gameplay that fits the game's tone.
- Add input abstraction, animation, hit detection, damage, health and recovery.
- Add a limited equipment inventory with data-driven definitions.
- Add reaction states, cover locations and enemy AI only after locomotion and navigation are reliable.
- Provide options for camera shake, gore intensity (default restrained), aim sensitivity and controller support.

**Exit gate:** combat is responsive, clearly readable, supports accessibility options and does not break mission states.

### Phase 9 — Economy, properties and progression

- Add money ledger, shop catalogues, prices, purchase validation and refunds where appropriate.
- Add vehicle purchases, upgrades, paint, repair and garage storage.
- Add safehouses, wardrobe, storage and save points.
- Add reputation/faction standing and mission unlock rules.
- Keep all progression data explicit and versioned.

**Exit gate:** no negative money bugs, no duplicated rewards, save migration passes and unlock conditions are test-covered.

### Phase 10 — Water, boats, aircraft and activities

- Build a water interaction model and shoreline rules.
- Add one boat class and one boat activity before adding a full fleet.
- Add aircraft only after flight controls, camera and landing assist are usable.
- Add races, time trials, courier jobs, stunt challenges, cargo deliveries and collectables as reusable activities.

**Exit gate:** each transport mode has its own tuned control model and at least one meaningful activity.

### Phase 11 — Audio and atmosphere

- Commission or create original music; do not use tracks from existing game radio stations.
- Implement audio buses: music, radio, ambience, world SFX, vehicle, UI and voice.
- Add spatial audio for traffic, pedestrians, police sirens, waterfront and interiors.
- Add ducking, distance attenuation, reverb zones and user mix controls.
- Add subtitles for important dialogue and radio.

**Exit gate:** audio does not clip, radio can be muted, mix settings persist and no external audio is loaded without a clear source/license.

### Phase 12 — UI, map and accessibility

- Add full map and route selection.
- Add settings panel for graphics, audio, controls and accessibility.
- Add control remapping and gamepad support.
- Add subtitles, UI scale, high-contrast options and reduced-motion mode.
- Ensure HUD is legible at 16:9, ultrawide and windowed sizes.

**Exit gate:** no dead navigation, all controls explain themselves, keyboard and gamepad paths are tested.

### Phase 13 — Final visual upgrade

- Replace primitive city and actors systematically with final original assets.
- Add physically based materials with tuned roughness/metalness.
- Add high-quality lighting, carefully selected post-processing and reflection probes.
- Add original effects for rain, wet roads, dust, tyre smoke, sparks and water spray.
- Add high-quality animation and polish to camera transitions.
- Audit performance after each asset batch.

**Exit gate:** visual quality improves without exceeding performance budgets at each device tier.

### Phase 14 — Release and regression

- Build optimized static output.
- Test on the real target browsers and hardware.
- Verify local save, import/export if present, offline startup and asset paths under subdirectory hosting.
- Run accessibility and security checks.
- Create release notes and known-issues list.
- Deploy a static web build and test the deployed build (not just dev server).

**Exit gate:** clean build, no major console errors, no save loss, stable frame pacing and clear known limitations.

---

## 7. Data contracts and code conventions

### 7.1 Naming and module rules

- Use `PascalCase` for classes and `camelCase` for variables/functions.
- Use singular names for one entity and plural names for collections.
- Prefer small modules with one main responsibility.
- Use JSDoc for public method arguments/return values until a typed migration is justified.
- Do not create import cycles.
- Do not use globals for gameplay state. Pass dependencies explicitly or use app services.
- Keep UI strings in one place so future translation is possible.
- Do not hide gameplay logic inside DOM callbacks.
- Use explicit IDs for missions, characters, districts and vehicles. IDs must not depend on array order.

### 7.2 Example mission data shape

This is a contract example, not a completed mission. Expand only when the mission engine supports each field.

```js
export const marinaRelay = {
  id: 'mission.marina-relay',
  title: 'Marina Relay',
  contactId: 'character.tessa-ward',
  districtId: 'district.marina-crescent',
  prerequisites: [],
  timeLimitSeconds: 110,
  objectives: [
    { id: 'obj.route-1', type: 'reach', targetId: 'checkpoint.marina-01', optional: false },
    { id: 'obj.route-2', type: 'reach', targetId: 'checkpoint.old-lantern-02', optional: false },
    { id: 'obj.route-3', type: 'reach', targetId: 'checkpoint.garage-03', optional: false }
  ],
  rewards: { cash: 1250, reputation: 5, unlocks: [] },
  failConditions: ['timer-expired', 'player-arrested'],
  retry: { allow: true, checkpointRestart: true }
};
```

### 7.3 Save-data example

```json
{
  "schemaVersion": 1,
  "profileId": "local-slot-1",
  "player": { "position": [0, 0, 0], "health": 100, "cash": 2450 },
  "progress": { "completedMissions": [], "storyFlags": [], "unlockedDistricts": ["district.marina-crescent"] },
  "vehicles": { "owned": [], "garage": {} },
  "properties": [],
  "settings": { "quality": "auto", "masterVolume": 0.8, "reducedMotion": false }
}
```

Treat save payloads as untrusted input even though the game is local. Validate types/ranges and migrate only known versions.

### 7.4 Error handling

- Fail gracefully if WebGL 2 is unavailable; provide a clear browser/hardware acceleration message.
- Handle asset failures with an intentional retry/error state; don't silently leave missing meshes or dead UI.
- Validate configuration before constructing the world.
- Catch storage errors (private browsing/quota restrictions) and keep the game playable with save disabled.
- Dispose GPU assets on scene/chunk removal.
- Log developer diagnostics only in development; avoid noisy production logging.

---

## 8. Master operating prompt for NVIDIA Nemotron 3.5 Super VL

Copy the prompt below first, then provide this repository and this Markdown file to the model. After the initial audit, run the phase prompts in Section 9 one at a time.

```text
You are the lead game engineer, technical designer, gameplay programmer, 3D web rendering engineer, optimization engineer and QA owner for SOLARA BAY: AFTERGLOW.

MODEL CONTEXT: NVIDIA Nemotron 3.5 Super VL.
PROJECT TYPE: Original desktop-first browser open-world action-driving sandbox using Three.js, WebGL 2, JavaScript ES modules and Vite.
SOURCE OF TRUTH: MASTER_BUILD_PLAN.md, README.md, the current repository code, and the original assets under public/assets.

YOUR MISSION
Turn the existing playable vertical slice into a polished, original, technically robust open-world browser game. The broad system coverage may take inspiration from classic open-world crime-action games, but the game must have original characters, story, missions, city layout, dialogue, UI, brands, vehicle designs, art and audio. Do not copy protected assets or recognizable expression from an existing title.

ABSOLUTE WORK RULES
1. Inspect the entire repository before editing. Do not assume the plan describes code that does not exist. Report the real state first.
2. Preserve all currently working features. Never delete a working system just to simplify a rewrite. Refactor incrementally and keep a rollback path.
3. Never use dummy data, fake buttons, dead menus, TODO placeholders presented as finished features, or ellipses in place of requested implementation. If an item is not implemented, label it clearly as pending.
4. Never claim the app builds, runs smoothly, or passes tests unless you actually ran the relevant commands and observed the result.
5. Work in the requested phase only. Do not jump ahead to unrelated features.
6. Before editing, state the exact files you intend to add/change and why. Then make the changes.
7. After editing, run available static checks, tests and production build. Fix errors caused by your changes before reporting.
8. If a build/test command cannot run because a dependency is missing or network is unavailable, say so and give the precise command that the developer must run. Do not invent a successful result.
9. Keep frame-rate stability as a first-class requirement. Measure before and after. Do not add expensive visual effects without a quality setting and performance reason.
10. Keep source modular, readable and documented. Avoid a new monolithic file. Reuse existing helpers and dependencies when sensible.
11. Use the included concept art as colour, mood and composition guidance only. Do not attempt to convert one image into the entire world. Create original modular 3D assets or procedural geometry.
12. Prefer original SVGs for logos and interface icons. Keep SVG paths editable, clean, responsive and free of third-party logos. For in-game 3D art, use Blender-ready models or procedurally generated geometry; a flat illustration is not a substitute for a rigged character or 3D vehicle.
13. Do not load remote assets during core gameplay. Keep fonts, textures, models, audio and scripts local in the production build unless a documented reason requires a remote service.
14. Keep game input independent from UI. Keep game state authoritative and let HUD/map/screens observe state.
15. Keep save files versioned, validated and backwards-compatible. Never silently discard a user's save.
16. Add/update tests and docs for every meaningful system.

WORKFLOW
A. Audit and summarise the current code, features, defects, performance risks and project tree.
B. Make a small implementation plan with acceptance tests.
C. Implement the phase in small coherent steps.
D. Run syntax checks, tests, npm run build and a manual browser checklist when possible.
E. Report changed files, actual outcomes, tests passed/failed/not run, known issues and next milestone.

QUALITY BAR
The game must feel coherent, responsive and original. Use fixed-step simulation where needed, interpolation, pooled objects, instancing, spatial queries, asynchronous loading, level of detail, chunk streaming and adaptive quality when supported by measured benefit. Handle resize, pause/resume, tab switching, local-save failure and WebGL context loss. Never sacrifice core game readability to decorative effects.

START NOW WITH PHASE 0 ONLY: audit the repository and verify the current build. Do not implement the next phase until the audit and baseline results are reported.
```

---

## 9. Prompt pack — run one prompt at a time

**Important:** Give Nemotron the master prompt above once. Then send the following phase prompt in order. A phase is complete only when its acceptance criteria are met and you have reviewed the changed files.

### Prompt 0 — Baseline audit

```text
PHASE 0 — BASELINE AUDIT
Audit the full SOLARA BAY repository and compare implementation with MASTER_BUILD_PLAN.md. Do not modify gameplay code yet.

Tasks:
- Inspect every file and identify the true entry point, dependencies, assets, UI, controls, game systems and persistence behaviour.
- Run npm install if dependencies are not installed, npm run build, and the dev server if possible.
- Test start screen, walking, mouse look, car entry/exit, driving, interaction, mission start, all checkpoints, police chase, completion, save/load, pause/resume and resize.
- Run static checks and report all console/runtime errors.
- Measure baseline frame time, draw calls, triangles, geometry and texture counts in a defined test scene. State hardware/browser/resolution.
- Create AUDIT_REPORT.md with a feature matrix: working, partially working, broken, not implemented.
- Create a short prioritized bug list. Do not remove or rewrite features.

Acceptance: the audit states exactly what was executed and what was not. No unsupported claims. No gameplay changes in this phase.
```

### Prompt 1 — Modular architecture without behaviour loss

```text
PHASE 1 — MODULAR ENGINE FOUNDATION
Refactor the existing vertical slice into clean modules according to Section 4.2 of MASTER_BUILD_PLAN.md. Preserve every working control and gameplay behaviour.

Implement app lifecycle, central GameState, EventBus, InputManager, Time/fixed-step accumulator, Renderer wrapper, PerformanceMonitor and explicit disposal. Keep `src/main.js` as a small bootstrap.

Do not add new gameplay systems in this phase. Avoid broad rewrites. Create module contracts and JSDoc. Use fixed-step simulation for gameplay and interpolation for rendered transforms. Pause cleanly and clamp catch-up after tab switching.

Acceptance: old prototype still plays; build passes; no circular imports; no duplicate listeners after restart; manual controls/mission/save checklist passes.
```

### Prompt 2 — Character, camera and animation

```text
PHASE 2 — CHARACTER AND CAMERA
Upgrade the primitive player into an original, production-ready third-person character pipeline. Inspect existing player controller before changing it.

Deliver: GLB character loading with a graceful local procedural fallback, rig/animation clip handling, idle/walk/jog/sprint/start/stop/turn blending, grounded movement, camera damping, camera collision avoidance, shoulder swap, sensitivity settings and optional camera shake control.

Do not use a copyrighted game character or a model from an unknown license. If no valid original GLB is present, build a temporary original procedural rig and document the Blender export specification; do not fake a rigged asset by linking a still image.

Acceptance: smooth animation transitions, consistent movement speed at 30/60/120 FPS, no camera wall clipping in the test district, no animation or asset-load crash.
```

### Prompt 3 — Vehicle foundation

```text
PHASE 3 — VEHICLE SYSTEM
Replace the single hard-coded car logic with a reusable VehicleController and data-driven vehicle catalogue. Preserve the existing orange coupe as the first reference vehicle.

Implement distinct handling parameters, engine state, acceleration, reverse, brakes, handbrake, steering response, speed display, wheel rotation, suspension response, headlights/brake lights, collision response, enter/exit alignment, camera follow and repair hooks. Add a compact, sedan, sports coupe, van and motorcycle only when their models and handling profiles are ready.

Create vehicle definitions under src/data/vehicles. Keep all models original and license-tracked. Do not add fake selectable vehicles if the model is missing.

Acceptance: every listed vehicle is actually drivable, has distinct handling, can be entered/exited without teleporting into geometry, and is stable at different frame rates. Include a repeatable test route.
```

### Prompt 4 — City kit, districts and streaming

```text
PHASE 4 — CITY PRODUCTION
Build the original Solara Bay city from modular assets. Use the district plan in Section 1.4.

First produce a polished Marina Crescent district with readable landmarks, sidewalks, intersections, shop fronts, waterfront, road signs, lighting, street props and one mission interior. Use original models and PBR materials. Then introduce chunk streaming, LOD0/LOD1/LOD2, async asset loading, unload/dispose and distant skyline silhouettes.

Use InstancedMesh, shared materials, merged static meshes and texture atlases where they measurably reduce draw calls. Keep collision separate from render meshes. Do not place every asset in one giant scene file.

Acceptance: the district has coherent art direction; chunk transitions do not stall or pop badly; collision and minimap match the visible layout; target Medium profile remains within the agreed frame budget.
```

### Prompt 5 — Traffic and pedestrians

```text
PHASE 5 — LIVING CITY
Upgrade placeholder traffic and wandering pedestrians into scalable AI systems.

Implement road graph, lane routing, direction, intersection rules, traffic lights, yielding, obstacle detection, recovery from blocked paths, pedestrian sidewalks/crossings, idle locations, group walking, district/time schedules, density scaling and simple contextual reactions.

Use spatial partitioning and distance-based simulation LOD. Agents far from the player must be cheap to simulate. Use seeded deterministic behaviour for tests. The player must not be the only thing the NPCs react to.

Acceptance: standard traffic routes do not deadlock; pedestrian navigation respects major obstacles; no excessive CPU load when the district is populated; density can be lowered from settings.
```

### Prompt 6 — Mission engine and narrative

```text
PHASE 6 — MISSION FRAMEWORK
Create a reusable data-driven mission system. Do not hard-code new mission logic into main.js or the render loop.

Support contact triggers, prerequisites, mission start state, objective graphs, reach/follow/collect/deliver/protect/race/escape/search/interact objectives, timers, optional conditions, fail/retry, checkpoint restart, dialogue, subtitle timing, reward grants and story flags. Add a mission summary screen and clear HUD objective updates.

Build five original mission templates and at least three original missions in Marina Crescent/Old Lantern. Write original dialogue and avoid imitation of existing game characters or mission sequences.

Acceptance: mission state is deterministic, save/load retains unlock/completion state, retry does not duplicate rewards, and each objective is testable independently.
```

### Prompt 7 — Police and witness system

```text
PHASE 7 — POLICE / WANTED SYSTEM
Replace the one-car demonstration chase with a fair world-response system.

Implement witness perception, report delay, heat levels, patrol/investigate/search/pursue/intercept/arrest/cooldown states, last-known-position logic, line-of-sight, pursuit distance, road awareness and clear HUD heat feedback. Do not let police track the player through walls or instantly know every position. Add performance-aware response tiers.

Acceptance: test each heat level; demonstrate escape by breaking sight and leaving search radius; show what event raised heat; prove NPC/police logic is not omniscient; no police spawn directly in front of the player.
```

### Prompt 8 — Combat, damage and equipment

```text
PHASE 8 — COMBAT FOUNDATION
Design an original combat system consistent with the game's tone. Add responsive melee first, then a small data-driven set of fictional ranged equipment if required by the story.

Implement equipment slots, animation state, hit detection, damage routing, hit reactions, health/armour if designed, ammo/reload, pickup/drop, cover interaction and enemy AI using navigation/perception systems. Add accessibility controls for aim sensitivity, camera shake and reduced visual intensity. Keep violence effects restrained by default.

Acceptance: no damage duplication, clear hit feedback, no input lock after interrupting an animation, ammo and health save correctly, and combat is frame-rate independent.
```

### Prompt 9 — Economy, property and customization

```text
PHASE 9 — ECONOMY AND PROGRESSION
Implement a consistent money ledger, mission payout, shop catalogues, purchase validation, repair, vehicle ownership, garage storage, visual customization, safehouses, wardrobes, property unlocks and progression conditions.

All transactions must be atomic from the game-state perspective and written to the save model. Use data-driven prices. Avoid fake shops or placeholder purchase buttons. Give the player a clear confirmation and result for every transaction.

Acceptance: no negative/duplicated cash, no free purchase exploit, save migration passes, and purchased vehicles/properties persist after reload.
```

### Prompt 10 — World activities, boats and aircraft

```text
PHASE 10 — TRANSPORT AND SIDE ACTIVITIES
Expand the world with reusable activity frameworks: races, courier routes, time trials, stunt challenges, cargo delivery, collectables and optional jobs. Add boats after the water system supports buoyancy/shore transitions. Add aircraft only after flight and landing controls are independently testable.

Each activity must have a briefing, start trigger, objective, progress state, reward, fail/retry path and replay record. Use original routes and fictional brands. Avoid adding large vehicles that have no gameplay use.

Acceptance: each activity is repeatable and score/reward results persist. Boat/aircraft movement is distinct and stable.
```

### Prompt 11 — Audio and radio

```text
PHASE 11 — ORIGINAL AUDIO
Create the audio architecture: master/music/radio/ambience/world SFX/vehicle/voice/UI buses; spatial emitters; attenuation; reverb zones; ducking; pause/mute behaviour; subtitles; settings persistence.

Use only original music, commissioned music or properly licensed tracks. Do not recreate, sample, remix or imitate a recognisable existing game's soundtrack or radio identity. Add placeholder-free sounds only when real licensed assets are present; otherwise clearly label missing audio as pending.

Acceptance: each bus can be independently adjusted, audio does not clip, distance/indoor ambience behaves properly, and all licenses are documented.
```

### Prompt 12 — UI, map and accessibility

```text
PHASE 12 — COMPLETE GAME UI
Expand the HUD and frontend into a coherent original interface. Add a full map with legend, discovered locations, mission markers, GPS route, settings, save slots, controls, audio, graphics and accessibility screens. Add gamepad/controller support and key remapping.

Make all screens keyboard navigable, responsive and legible. Add subtitle size, UI scale, colour/contrast options, reduced motion, camera sensitivity and optional driving assists. Every button must have real behaviour or be explicitly disabled with a reason.

Acceptance: no dead nav, no overflow at common aspect ratios, all settings persist, keyboard/gamepad operation both work, and reduced-motion actually removes/reduces the relevant effects.
```

### Prompt 13 — Visual quality and asset production

```text
PHASE 13 — ART QUALITY UPGRADE
Compare the live game against the concept art and the art-direction rules. Identify the largest visual gaps and implement them in controlled batches.

Replace primitives with original high-quality GLB models, consistent PBR material sets, detailed modular city assets, rigged characters, proper vehicle meshes and animation, realistic vegetation, water, wet surfaces, lighting and carefully tuned post-processing. Create LOD variants and compressed texture exports. Maintain original source files and license records.

Do not attempt a fake improvement by placing a screenshot behind the game, drawing the whole map as a flat image, or adding a single giant texture. The player must still be moving through a real 3D world with collision and navigation.

Acceptance: visual comparison demonstrates measurable improvement in model quality/material consistency/lighting; Low and Medium settings remain usable; no new major frame-time regression.
```

### Prompt 14 — Optimization and stability

```text
PHASE 14 — PERFORMANCE AUDIT
Profile the full current game in stationary view, fast driving, dense traffic, populated market, police chase, combat, weather, chunk loading, pause/resume and long session.

Find CPU and GPU bottlenecks. Implement only measured optimizations: batching, instancing, reuse/pooling, spatial queries, LOD, streaming, texture compression, adaptive resolution, shadow quality, simulation LOD and async work. Add memory and context-loss handling. Never use synchronous GPU readbacks in the hot path.

Acceptance: provide before/after numbers, hardware/browser details, build hash, average FPS, 1% low, frame-time distribution, draw calls, triangles, texture/memory metrics and known bottlenecks. Do not claim “perfectly smooth” without evidence.
```

### Prompt 15 — QA, regression and release

```text
PHASE 15 — RELEASE READINESS
Create and run a regression suite for boot, menu, input, character movement, vehicle entry/exit, driving, collision, mission start/progress/fail/retry/complete, police, economy, save/load/migration, settings, pause/resume, resize, offline load and WebGL recovery.

Run npm install, npm run build and any project test/lint commands. Test production output under a subdirectory path and on target browsers. Verify all assets are local and correctly licensed. Check for dead UI, missing textures, console errors, unhandled promises, memory leaks and save corruption.

Deliver release notes, setup instructions, known issues, performance test report and a clean project archive. Report exactly which tests ran and their results.

Acceptance: no high-severity defects remain open; build succeeds; core flows work in production output; remaining limitations are documented honestly.
```

---

## 10. Asset creation prompts for image / 3D / SVG workflows

Use these prompts when asking the model or an art-generation tool for individual assets. The asset pipeline must create **usable assets**, not only attractive concept images.

### 10.1 District concept-art prompt

```text
Create original concept art for SOLARA BAY: AFTERGLOW, a fictional 1986 coastal metropolis. Depict [DISTRICT NAME] at [TIME OF DAY] from [CAMERA ANGLE]. Follow the project's palette: sunset amber, coral, dusty rose, petrol blue, deep navy and restrained violet neon. Include original signage, architecture and vehicles only. Do not reproduce any existing game's map, landmarks, interface, logos, characters or recognizable compositions. The image is a mood and layout reference, not a final game texture. Clearly communicate road hierarchy, landmarks, skyline layers, material mood and navigable spaces.
```

### 10.2 3D asset brief template

```text
Create an original production-ready 3D asset for SOLARA BAY: AFTERGLOW.
Asset: [NAME]
Use: [gameplay / background / prop / vehicle / character]
Scale: metres, Y-up, forward +Z unless the project asset convention specifies otherwise.
Required deliverables: editable source project, clean GLB export, PBR textures, collision proxy, LODs where required, thumbnail, material notes and license/source metadata.
Technical requirements: clean topology, correct pivot, no hidden duplicate meshes, efficient material count, sensible texture sizes, correct normals, no non-manifold geometry, named materials and no unnecessary internal geometry.
Animation (if any): named clips, consistent root motion policy, loop metadata, transition notes and rig constraints.
Never copy a recognizable protected design. Never provide only a rendered image when a real 3D asset is requested.
```

### 10.3 SVG icon prompt

```text
Create a coherent original SVG icon set for SOLARA BAY: AFTERGLOW. Each icon must use a 24x24 viewBox, simple paths, rounded joins, currentColor, no external fonts, no filters, no embedded raster, and no proprietary brand symbols. Provide semantic symbol IDs and keep strokes consistent. Required symbols: player, car, boat, aircraft, mission, map, cash, health, wanted, garage, property, radio, settings, save, pause, resume, target, checkpoint and warning. Deliver clean editable SVG source.
```

### 10.4 UI motion prompt

```text
Design motion for the existing SOLARA BAY UI. Keep motion purposeful and short: 160–260 ms for menu transitions, 100–180 ms for hover/focus feedback, 250–400 ms for major panels. Use opacity and transform rather than triggering repeated layout. Respect reduced-motion settings. Avoid constant pulsing, distracting shake or motion that obscures driving information. Describe timings, easing, trigger, exit behaviour and accessibility fallback for each animation.
```

### 10.5 Audio brief template

```text
Create an original audio asset for SOLARA BAY: AFTERGLOW. Asset: [NAME]. Context: [SCENE / VEHICLE / UI / DISTRICT]. Duration: [LENGTH]. Mood: warm coastal noir with an original 1980s-inspired electronic palette, but no imitation of an existing track, artist, film score or game radio. Deliver clean WAV source and compressed runtime format, sample rate/bit depth, loop points if applicable, loudness target, stems if useful, and license/ownership record.
```

---

## 11. QA checklist

### 11.1 Boot and renderer

- [ ] App displays a useful WebGL 2 unsupported message when necessary.
- [ ] Loading state reports progress or a useful failure; it never hangs silently.
- [ ] Shader warm-up failure does not crash the whole game.
- [ ] Canvas resizes correctly and does not stretch the camera.
- [ ] Tab hide/show does not cause a huge movement/physics jump.
- [ ] Pause stops simulation and resume restarts it cleanly.
- [ ] WebGL context loss is detected and handled.

### 11.2 Player and camera

- [ ] WASD and arrow keys work.
- [ ] Sprint changes speed without breaking animation.
- [ ] Character collision stops wall penetration.
- [ ] Camera mouse look works after a user gesture.
- [ ] Pointer unlock/pause works with Esc.
- [ ] Camera does not clip through close buildings/vehicles.
- [ ] No stuck movement after window loses focus.

### 11.3 Vehicle

- [ ] F enters only within range.
- [ ] F exits without placing the player inside a wall or car body.
- [ ] Acceleration, reverse, steering and handbrake work.
- [ ] Wheel motion follows vehicle speed.
- [ ] Collision cannot launch the vehicle into infinity.
- [ ] Vehicle camera remains usable after mouse input.

### 11.4 Mission / police / progression

- [ ] Mission starts only near its contact.
- [ ] Checkpoints appear in world and map.
- [ ] Checkpoint progression updates the objective.
- [ ] Timer failure resets mission state correctly.
- [ ] Completion grants reward exactly once.
- [ ] Police pursuit stops after success/failure.
- [ ] Save/load retains cash, health, position and completed-job count.

### 11.5 UI / performance

- [ ] HUD text is legible on 16:9 and narrow windows.
- [ ] Minimap position tracks the player.
- [ ] Pause/save/completion buttons work.
- [ ] No dead controls or inaccessible keyboard focus.
- [ ] No severe console errors or unhandled promise rejections.
- [ ] Sustained performance is measured in at least three quality tiers.
- [ ] Memory does not grow without bound in a 20-minute session.

---

## 12. Project file map

```text
solara-bay-webgame/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── AGENT.md                         # handoff and operating rules for future coding agents
├── MASTER_BUILD_PLAN.md             # master bible, V2 expansion, all prompts and complete source appendices
├── V2_EXPANSION.md                  # standalone full gameplay/technical expansion bible
├── NEMOTRON_PROMPT_PACK_V2.md       # standalone copy/paste milestone prompts
├── ASSET_PRODUCTION_BIBLE.md        # exact original art/model/animation/audio asset briefs
├── ASSET_LICENSES.md
├── BUILD_STATUS.md
├── public/assets/
│   ├── solara-bay-key-art.png
│   ├── solara-bay-key-art.webp
│   ├── solara-mark.svg
│   ├── solara-wordmark.svg
│   ├── ui-icons.svg
│   ├── solara-world-layout.svg      # original district planning diagram
│   └── gameplay-icons.svg           # original gameplay icon symbols
└── src/
    ├── main.js                      # current playable vertical-slice logic
    └── style.css                    # current responsive UI and motion styling
```

As the project grows, create the modular source tree described in Section 4.2. Keep the present vertical-slice files in the repository history so you can compare behaviour during refactoring.

---

## 13. Implementation status and release checklist

| Deliverable | Status |
|---|---|
| Game concept and original identity | Drafted |
| Master game bible | Included |
| Full feature target matrix | Included |
| Production phases and acceptance gates | Included |
| NVIDIA Nemotron master prompt | Included |
| Phase-by-phase copy/paste prompts | Included |
| Art / SVG / audio prompt templates | Included |
| Original key art | Included (PNG + WebP) |
| Original logos / SVG symbols | Included |
| Starter browser project | Included |
| Walking + driving + mission vertical slice | Implemented in source; needs local browser verification |
| npm production build | Not verified in this environment; dependency install did not complete |
| Full GTA-scale game | Not complete; multi-phase production work remains |

**Before calling the next build playable:** run `npm install`, `npm run build`, start `npm run dev`, complete the first-play instructions in Section 3.4, and fix all runtime errors. Then record browser/GPU/resolution and measured frame rate.

---

## 14. Appendix A — package.json

```json
{
  "name": "solara-bay-afterglow",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "engines": { "node": ">=22.12.0" },
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "vite build",
    "preview": "vite preview --host 0.0.0.0"
  },
  "dependencies": {
    "three": "0.187.0"
  },
  "devDependencies": {
    "vite": "8.4.1"
  }
}
```

## 15. Appendix B — vite.config.js

```js
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: '0.0.0.0', port: 5173, strictPort: true },
  build: {
    target: 'es2022',
    sourcemap: true,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1200
  }
});
```

## 16. Appendix C — index.html

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <meta name="theme-color" content="#07111e" />
    <meta name="description" content="Solara Bay: Afterglow — an original open-world browser game prototype." />
    <title>Solara Bay: Afterglow</title>
    <style>:root{--start-image:url("./assets/solara-bay-key-art.webp")}</style>
    <link rel="icon" type="image/svg+xml" href="./assets/solara-mark.svg" />
  </head>
  <body>
    <div id="game-shell">
      <canvas id="game-canvas" aria-label="Solara Bay 3D game view"></canvas>
      <div id="vignette"></div>
      <header class="topbar">
        <div class="brand-lockup">
          <img src="./assets/solara-mark.svg" alt="Solara Bay" class="brand-mark" />
          <div><span class="brand-name">SOLARA BAY</span><span class="brand-sub">AFTERGLOW / 1986</span></div>
        </div>
        <div class="top-actions"><span id="clock-readout">19:42</span><span class="top-dot"></span><span id="district-label">MARINA DISTRICT</span><button id="pause-button" class="icon-button" aria-label="Pause game" title="Pause (Esc)">Ⅱ</button></div>
      </header>

      <section class="hud-left" aria-live="polite">
        <div class="mission-eyebrow"><span class="eyebrow-line"></span> CURRENT OBJECTIVE</div>
        <div id="mission-title">THE CITY IS YOURS</div>
        <div id="mission-copy">Explore the waterfront. Find the orange coupe or take a walk.</div>
        <div class="mission-progress"><span id="mission-progress-bar"></span></div>
        <div id="mission-count" class="micro-copy">FREE ROAM · NO ACTIVE JOB</div>
      </section>

      <aside class="hud-right">
        <div class="minimap-frame"><canvas id="minimap" width="220" height="220"></canvas><div class="map-north">N</div></div>
        <div class="district-chip"><span class="pulse-dot"></span><span id="map-district">MARINA DISTRICT</span></div>
      </aside>

      <div class="hud-bottom-left">
        <div class="stat-block"><span class="stat-label">CASH</span><span id="cash-value" class="stat-value">$2,450</span></div>
        <div class="stat-block"><span class="stat-label">VITALS</span><div class="health-track"><span id="health-fill"></span></div><span id="health-value" class="stat-small">100%</span></div>
      </div>

      <div class="hud-bottom-right">
        <div class="wanted-row" id="wanted-row" aria-label="Wanted level"><span class="wanted-label">HEAT</span><span class="star">☆</span><span class="star">☆</span><span class="star">☆</span><span class="star">☆</span><span class="star">☆</span></div>
        <div class="vehicle-readout"><span id="vehicle-state">ON FOOT</span><strong id="speed-value">0</strong><span class="speed-unit">KM/H</span></div>
      </div>

      <div id="interaction-prompt" class="interaction-prompt hidden"><kbd>F</kbd><span>ENTER VEHICLE</span></div>
      <div id="toast" class="toast hidden"></div>
      <div id="fps-counter" class="fps-counter">FPS --</div>

      <section id="start-screen" class="screen-layer">
        <div class="start-backdrop"></div>
        <div class="start-content">
          <div class="edition-tag"><span></span> AN ORIGINAL OPEN-WORLD SANDBOX</div>
          <img src="./assets/solara-wordmark.svg" class="wordmark" alt="Solara Bay Afterglow" />
          <p class="start-kicker">THE COAST IS CALLING.</p>
          <p class="start-description">A city of neon evenings, open roads, restless ambitions and second chances. Your story starts at the waterline.</p>
          <button id="start-button" class="primary-button"><span>ENTER SOLARA</span><b>↗</b></button>
          <div class="start-footnote">PROTOTYPE BUILD 0.1 · DESKTOP KEYBOARD + MOUSE</div>
        </div>
        <div class="start-controls"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> MOVE / DRIVE</span><span><kbd>F</kbd> VEHICLE</span><span><kbd>E</kbd> INTERACT</span><span><kbd>SHIFT</kbd> SPRINT</span><span><kbd>ESC</kbd> PAUSE</span></div>
      </section>

      <section id="pause-screen" class="screen-layer hidden">
        <div class="pause-card">
          <div class="edition-tag"><span></span> SOLARA BAY / PAUSED</div>
          <h1>Take a breath.</h1>
          <p>Your city will be right here.</p>
          <button id="resume-button" class="primary-button"><span>RESUME GAME</span><b>↗</b></button>
          <button id="save-button" class="secondary-button">SAVE LOCAL PROGRESS</button>
          <div class="pause-hint">Press ESC to return to the streets.</div>
        </div>
      </section>

      <section id="mission-complete" class="screen-layer hidden">
        <div class="pause-card completion-card">
          <div class="edition-tag"><span></span> JOB COMPLETE</div>
          <h1>Clean run.</h1>
          <p id="completion-copy">The city noticed. You made it count.</p>
          <button id="continue-button" class="primary-button"><span>BACK TO THE CITY</span><b>↗</b></button>
        </div>
      </section>
      <div id="loading-screen" class="loading-screen"><div class="loading-emblem">SB</div><span>BUILDING THE CITY</span><div class="loading-track"><i></i></div></div>
    </div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

## 17. Appendix D — src/main.js (complete prototype source)

```js
import * as THREE from 'three';
import './style.css';

const $ = (id) => document.getElementById(id);
const canvas = $('game-canvas');
const minimap = $('minimap');
const mapCtx = minimap.getContext('2d');
const ui = {
  loading: $('loading-screen'), start: $('start-screen'), pause: $('pause-screen'), complete: $('mission-complete'),
  startButton: $('start-button'), pauseButton: $('pause-button'), resumeButton: $('resume-button'), saveButton: $('save-button'), continueButton: $('continue-button'),
  missionTitle: $('mission-title'), missionCopy: $('mission-copy'), missionProgress: $('mission-progress-bar'), missionCount: $('mission-count'),
  cash: $('cash-value'), health: $('health-fill'), healthValue: $('health-value'), wanted: $('wanted-row'), vehicleState: $('vehicle-state'), speed: $('speed-value'),
  prompt: $('interaction-prompt'), toast: $('toast'), clock: $('clock-readout'), district: $('district-label'), mapDistrict: $('map-district'), fps: $('fps-counter'), completionCopy: $('completion-copy')
};

const WORLD_SIZE = 252;
const ROAD_GAP = 30;
const ROAD_WIDTH = 12;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (min, max) => min + Math.random() * (max - min);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (error) {
  const loading = $('loading-screen');
  loading.innerHTML = '<div class="loading-emblem">!</div><span>WEBGL 2 IS UNAVAILABLE</span><small style="letter-spacing:0;color:#b9c2cf;max-width:320px;text-align:center">Enable hardware acceleration and use a modern browser with WebGL 2 support, then reload.</small>';
  throw error;
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf5a789);
scene.fog = new THREE.FogExp2(0x9d7180, 0.0032);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 420);
camera.position.set(0, 7, 64);

const hemi = new THREE.HemisphereLight(0xffd9c0, 0x233247, 1.65);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc59b, 3.1);
sun.position.set(-75, 115, 55);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -115;
sun.shadow.camera.right = 115;
sun.shadow.camera.top = 115;
sun.shadow.camera.bottom = -115;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 260;
sun.shadow.bias = -0.00025;
scene.add(sun);

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const shared = {
  ground: mat(0x777d7d), road: mat(0x202833, 0.96), sidewalk: mat(0xa0a2a0), lane: mat(0xf5d3a6, 0.7, 0.05),
  white: mat(0xe9e9e4, 0.5), dark: mat(0x111722, 0.7), glass: new THREE.MeshPhysicalMaterial({ color: 0x5f9ca7, roughness: 0.22, metalness: 0.25, transparent: true, opacity: 0.78 }),
  palm: mat(0x245d4e), trunk: mat(0x88654d),
};

const buildingCollision = [];
const traffic = [];
const pedestrians = [];
const palmRecords = [];
let trafficBodyMesh = null, trafficCabinMesh = null;
let pedestrianBodyMesh = null, pedestrianHeadMesh = null;
const tempObject = new THREE.Object3D();
const worldGroup = new THREE.Group();
scene.add(worldGroup);

function createFacadeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 512);
  g.addColorStop(0, '#5d6574'); g.addColorStop(0.55, '#313d50'); g.addColorStop(1, '#182537');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = 'rgba(255,255,255,.1)';
  for (let x = 0; x <= 256; x += 64) ctx.fillRect(x, 0, 3, 512);
  for (let y = 0; y <= 512; y += 64) ctx.fillRect(0, y, 256, 3);
  for (let y = 12; y < 500; y += 32) {
    for (let x = 10; x < 250; x += 32) {
      const n = Math.random();
      ctx.fillStyle = n > 0.35 ? (n > 0.8 ? 'rgba(255,205,148,.92)' : 'rgba(167,208,219,.54)') : 'rgba(9,17,30,.85)';
      ctx.fillRect(x, y, 18, 19);
      ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(x + 2, y + 2, 14, 1);
    }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

function addGroundAndCoast() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE), shared.ground);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.16; ground.receiveShadow = true; worldGroup.add(ground);
  const promenade = new THREE.Mesh(new THREE.PlaneGeometry(35, WORLD_SIZE), mat(0xb5a89b, 0.95));
  promenade.rotation.x = -Math.PI / 2; promenade.position.set(-111, -0.105, 0); worldGroup.add(promenade);
  const waterUniforms = { uTime: { value: 0 } };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){float a=sin(vUv.x*42.0+uTime*0.55)*0.035+sin(vUv.y*65.0-uTime*0.7)*0.025;float glint=pow(max(0.0,sin((vUv.x+vUv.y)*72.0+uTime)),18.0)*0.11;vec3 deep=vec3(0.025,0.15,0.23);vec3 light=vec3(0.16,0.38,0.46);vec3 col=mix(deep,light,clamp(vUv.y*0.6+0.2+a+glint,0.0,1.0));gl_FragColor=vec4(col,1.0);}`
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(130, WORLD_SIZE + 25, 1, 1), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(-193, -0.24, 0); worldGroup.add(water);
  worldGroup.userData.waterUniforms = waterUniforms;

  // Road strips are batched into one mesh per direction.
  const roadGeo = new THREE.PlaneGeometry(WORLD_SIZE, ROAD_WIDTH);
  const roadsX = new THREE.InstancedMesh(roadGeo, shared.road, 7);
  const roadsZ = new THREE.InstancedMesh(roadGeo, shared.road, 7);
  for (let i = -3; i <= 3; i++) {
    tempObject.position.set(0, -0.095, i * ROAD_GAP); tempObject.rotation.set(-Math.PI / 2, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); roadsX.setMatrixAt(i + 3, tempObject.matrix);
    tempObject.position.set(i * ROAD_GAP, -0.094, 0); tempObject.rotation.set(-Math.PI / 2, 0, Math.PI / 2); tempObject.updateMatrix(); roadsZ.setMatrixAt(i + 3, tempObject.matrix);
  }
  roadsX.instanceMatrix.needsUpdate = true; roadsZ.instanceMatrix.needsUpdate = true; worldGroup.add(roadsX, roadsZ);
  const dashGeo = new THREE.BoxGeometry(3.2, 0.035, 0.16);
  const dashCount = 7 * 16 * 2;
  const dashes = new THREE.InstancedMesh(dashGeo, shared.lane, dashCount);
  let d = 0;
  for (let laneIndex = -3; laneIndex <= 3; laneIndex++) {
    for (let k = -8; k < 8; k++) {
      tempObject.position.set(k * 15 + 7.5, -0.06, laneIndex * ROAD_GAP); tempObject.rotation.set(0, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); dashes.setMatrixAt(d++, tempObject.matrix);
      tempObject.position.set(laneIndex * ROAD_GAP, -0.06, k * 15 + 7.5); tempObject.rotation.set(0, Math.PI / 2, 0); tempObject.updateMatrix(); dashes.setMatrixAt(d++, tempObject.matrix);
    }
  }
  dashes.count = d; dashes.instanceMatrix.needsUpdate = true; worldGroup.add(dashes);

  // Boardwalk piers and small marina platforms.
  for (let i = 0; i < 4; i++) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(10, 0.45, 24 + i * 4), mat(0x8a7969));
    pier.position.set(-94, 0.05, -78 + i * 50); worldGroup.add(pier);
    for (let j = 0; j < 5; j++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.22, .27, 2.6, 6), shared.trunk);
      post.position.set(-98.7, -1.0, -86 + i * 50 + j * 5); worldGroup.add(post);
    }
  }
}

function addBuildings() {
  const texture = createFacadeTexture();
  const buildingMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.88, metalness: 0.06 });
  const maxBuildings = 80;
  const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, maxBuildings);
  buildings.castShadow = false; buildings.receiveShadow = true;
  let count = 0;
  const palettes = [0xc4a4a0, 0x91a6b2, 0xc6b78f, 0x9e95ba, 0xb0a49a, 0x849b93];
  for (let bx = -4; bx < 4; bx++) {
    for (let bz = -4; bz < 4; bz++) {
      const centerX = bx * ROAD_GAP + ROAD_GAP / 2;
      const centerZ = bz * ROAD_GAP + ROAD_GAP / 2;
      if (centerX < -55 && Math.random() < 0.86) continue; // open promenade and beach edge
      if (Math.abs(centerX) < 25 && Math.abs(centerZ) < 25 && Math.random() < 0.7) continue; // central civic plaza
      const width = rand(8, 15.5), depth = rand(8, 15.5), height = rand(15, centerX > 45 ? 70 : 48);
      const x = centerX + rand(-3.2, 3.2), z = centerZ + rand(-3.2, 3.2);
      tempObject.position.set(x, height / 2 - 0.12, z);
      tempObject.rotation.set(0, Math.round(rand(0, 3)) * Math.PI / 2, 0);
      tempObject.scale.set(width, height, depth); tempObject.updateMatrix();
      buildings.setMatrixAt(count, tempObject.matrix);
      const palette = palettes[Math.floor(Math.random() * palettes.length)];
      const tint = new THREE.Color(palette); tint.multiplyScalar(rand(.82, 1.12));
      buildings.setColorAt(count, tint);
      buildingCollision.push({ x, z, hx: width * .5 + 1.5, hz: depth * .5 + 1.5, h: height });
      count++;
    }
  }
  buildings.count = count; buildings.instanceMatrix.needsUpdate = true; if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
  worldGroup.add(buildings);

  // Low-rise marina shops are built separately to break up the skyline.
  for (let i = 0; i < 9; i++) {
    const x = -77 + (i % 3) * 10, z = -90 + Math.floor(i / 3) * 72;
    if (x < -62) {
      const shop = new THREE.Mesh(new THREE.BoxGeometry(7, 5 + (i % 2) * 2, 9), mat([0xc78e77,0x8d9ca6,0xb6a084][i % 3]));
      shop.position.set(x, shop.geometry.parameters.height / 2, z); shop.castShadow = true; worldGroup.add(shop);
      buildingCollision.push({ x, z, hx: 4.8, hz: 5.8, h: 7 });
    }
  }
}

function addPalm(x, z, scale = 1) {
  palmRecords.push({ x, z, scale, lean: rand(-.08, .08) });
}

function buildPalmInstances() {
  if (!palmRecords.length) return;
  const trunkGeo = new THREE.CylinderGeometry(.22, .36, 5.2, 7);
  const leafGeo = new THREE.ConeGeometry(.45, 4.8, 5, 1);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x28634d, roughness: .84, side: THREE.DoubleSide });
  const trunks = new THREE.InstancedMesh(trunkGeo, shared.trunk, palmRecords.length);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, palmRecords.length * 7);
  trunks.castShadow = false; leaves.castShadow = false;
  let leafIndex = 0;
  for (let i = 0; i < palmRecords.length; i++) {
    const p = palmRecords[i];
    tempObject.position.set(p.x, 2.5 * p.scale, p.z);
    tempObject.rotation.set(0, 0, p.lean); tempObject.scale.set(p.scale, p.scale, p.scale); tempObject.updateMatrix();
    trunks.setMatrixAt(i, tempObject.matrix);
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2;
      tempObject.position.set(p.x + Math.cos(a) * 1.65 * p.scale, 5.15 * p.scale, p.z + Math.sin(a) * 1.65 * p.scale);
      tempObject.rotation.set(Math.sin(a) * .72, a, -Math.cos(a) * .72);
      tempObject.scale.set(p.scale, p.scale, p.scale); tempObject.updateMatrix();
      leaves.setMatrixAt(leafIndex++, tempObject.matrix);
    }
  }
  trunks.instanceMatrix.needsUpdate = true; leaves.instanceMatrix.needsUpdate = true;
  worldGroup.add(trunks, leaves);
}

function addStreetFurniture() {
  for (let i = 0; i < 22; i++) {
    const x = -98 + Math.random() * 20;
    const z = -112 + i * 10 + rand(-2, 2);
    addPalm(x, z, rand(.82, 1.08));
  }
  for (let i = 0; i < 12; i++) {
    const x = -48 + (i % 4) * 14;
    const z = -42 + Math.floor(i / 4) * 35;
    addPalm(x, z, rand(.76, .95));
  }
  buildPalmInstances();

  // Repeated lamps are instanced; avoid dozens of real-time point lights.
  const poleGeo = new THREE.CylinderGeometry(.09, .13, 5.6, 6);
  const poleMat = mat(0x34414a, .5, .38);
  const armGeo = new THREE.BoxGeometry(1.7, .12, .12);
  const lampGeo = new THREE.SphereGeometry(.24, 8, 6);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd29b, emissive: 0xff9f63, emissiveIntensity: 1.4 });
  const positions = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (Math.random() < .35) continue;
    positions.push({ x: i * ROAD_GAP + 8.3, z: j * ROAD_GAP + 8.3 });
  }
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, positions.length);
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, positions.length);
  positions.forEach((p, i) => {
    tempObject.position.set(p.x, 2.8, p.z); tempObject.rotation.set(0, 0, 0); tempObject.scale.set(1,1,1); tempObject.updateMatrix(); poles.setMatrixAt(i, tempObject.matrix);
    tempObject.position.set(p.x + .7, 5.35, p.z); tempObject.updateMatrix(); arms.setMatrixAt(i, tempObject.matrix);
    tempObject.position.set(p.x + 1.45, 5.2, p.z); tempObject.updateMatrix(); lamps.setMatrixAt(i, tempObject.matrix);
  });
  poles.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; lamps.instanceMatrix.needsUpdate = true;
  worldGroup.add(poles, arms, lamps);
  // A few local lights add warmth without multiplying lights across the full grid.
  for (const p of [{x:-91,z:-72},{x:-91,z:32},{x:-45,z:2},{x:53,z:-45}]) {
    const glow = new THREE.PointLight(0xffa66e, .42, 12, 2); glow.position.set(p.x,5.1,p.z); worldGroup.add(glow);
  }
}

function makeHumanoid(clothing = 0x315c67, isPlayer = false) {
  const group = new THREE.Group();
  const bodyMat = mat(clothing, .77, .02);
  const skinMat = mat(0xd5a47f, .88);
  const pantsMat = mat(0x202a36, .9);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.64, .78, .36), bodyMat); torso.position.y = 1.28; torso.castShadow = true; group.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 10), skinMat); head.position.y = 1.86; head.castShadow = true; group.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.225, 10, 7, 0, Math.PI * 2, 0, Math.PI * .54), mat(0x2a2020)); hair.position.y = 1.94; group.add(hair);
  const hips = new THREE.Mesh(new THREE.BoxGeometry(.52, .24, .34), pantsMat); hips.position.y = .82; group.add(hips);
  const limbGeo = new THREE.CylinderGeometry(.105, .13, .7, 7);
  const armL = new THREE.Group(); armL.position.set(-.42, 1.55, 0); const armLM = new THREE.Mesh(limbGeo, skinMat); armLM.position.y = -.34; armL.add(armLM); group.add(armL);
  const armR = new THREE.Group(); armR.position.set(.42, 1.55, 0); const armRM = new THREE.Mesh(limbGeo, skinMat); armRM.position.y = -.34; armR.add(armRM); group.add(armR);
  const legGeo = new THREE.CylinderGeometry(.13, .14, .76, 7);
  const legL = new THREE.Group(); legL.position.set(-.17, .76, 0); const legLM = new THREE.Mesh(legGeo, pantsMat); legLM.position.y = -.38; legL.add(legLM); group.add(legL);
  const legR = new THREE.Group(); legR.position.set(.17, .76, 0); const legRM = new THREE.Mesh(legGeo, pantsMat); legRM.position.y = -.38; legR.add(legR);
  group.add(legR);
  group.userData = { armL, armR, legL, legR, torso, walkPhase: Math.random() * Math.PI * 2, isPlayer };
  return group;
}

function makeCar(color = 0xd54d46, police = false) {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: .3, metalness: .48 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, .62, 4.15), paint);
  body.position.y = .76; body.castShadow = true; group.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.64, .72, 2.12), mat(police ? 0x2b3540 : 0x7e9ca5, .26, .16, { transparent: true, opacity: .8 }));
  cabin.position.set(0, 1.37, -.18); cabin.castShadow = true; group.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, .13, 1.8), paint); roof.position.set(0, 1.76, -.18); group.add(roof);
  const bump = new THREE.Mesh(new THREE.BoxGeometry(2.16, .18, .3), mat(0x242d35, .55, .25));
  bump.position.set(0, .48, 2.08); group.add(bump); const bump2 = bump.clone(); bump2.position.z = -2.08; group.add(bump2);
  const wheelGeo = new THREE.CylinderGeometry(.42, .42, .28, 12);
  const wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wheel = new THREE.Mesh(wheelGeo, mat(0x15191e, .95)); wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.08, .46, sz * 1.3); wheel.castShadow = true; group.add(wheel); wheels.push(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .3, 10), mat(0x9da7aa, .35, .6)); hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); group.add(hub);
  }
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffefcb, emissive: 0xffc36d, emissiveIntensity: .85 });
  for (const x of [-.7, .7]) { const light = new THREE.Mesh(new THREE.BoxGeometry(.36, .18, .08), headMat); light.position.set(x, .84, 2.11); group.add(light); }
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff655d, emissive: 0xd83232, emissiveIntensity: .7 });
  for (const x of [-.7, .7]) { const light = new THREE.Mesh(new THREE.BoxGeometry(.36, .18, .08), tailMat); light.position.set(x, .84, -2.11); group.add(light); }
  if (police) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.9, .15, .3), mat(0x1c2632)); bar.position.set(0, 1.88, -.15); group.add(bar);
    const red = new THREE.Mesh(new THREE.BoxGeometry(.36, .14, .24), new THREE.MeshStandardMaterial({ color: 0xff404b, emissive: 0xff1026, emissiveIntensity: 1.7 })); red.position.set(-.25, 1.98, -.15); group.add(red);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(.36, .14, .24), new THREE.MeshStandardMaterial({ color: 0x409bff, emissive: 0x165aff, emissiveIntensity: 1.7 })); blue.position.set(.25, 1.98, -.15); group.add(blue);
    group.userData.siren = [red, blue];
  }
  group.userData.wheels = wheels;
  return group;
}

function buildCity() {
  addGroundAndCoast();
  addBuildings();
  addStreetFurniture();
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(7.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffbd8f }));
  sunBall.position.set(-80, 65, -145); worldGroup.add(sunBall);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(12, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffa57e, transparent: true, opacity: .12, side: THREE.BackSide }));
  halo.position.copy(sunBall.position); worldGroup.add(halo);
  // A low-rise marina sign; all lettering is original and generated locally.
  const signCanvas = document.createElement('canvas'); signCanvas.width = 512; signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d'); sctx.fillStyle = '#172b39'; sctx.fillRect(0,0,512,128); sctx.strokeStyle = '#ffb58d'; sctx.lineWidth = 5; sctx.strokeRect(5,5,502,118);
  sctx.fillStyle = '#ffe0bd'; sctx.font = '800 43px Arial'; sctx.textAlign = 'center'; sctx.fillText('SOLARA MARINA', 256, 78);
  const signTexture = new THREE.CanvasTexture(signCanvas); signTexture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(13,.12,2.8), mat(0x263b48)); board.position.set(-68,6,-110); worldGroup.add(board);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.8,2.4), new THREE.MeshBasicMaterial({ map: signTexture })); sign.position.set(-68,6,-108.54); worldGroup.add(sign);
}

function collidesWithBuildings(pos, radius = .65) {
  if (Math.abs(pos.x) > 120 || Math.abs(pos.z) > 120) return true;
  for (const b of buildingCollision) {
    if (Math.abs(pos.x - b.x) < b.hx + radius && Math.abs(pos.z - b.z) < b.hz + radius) return true;
  }
  return false;
}

const player = makeHumanoid(0xc27d55, true);
player.position.set(0, 0, 53); scene.add(player);
const playerState = { velocity: v3(), yaw: 0, health: 100, cash: 2450, wanted: 0, inVehicle: false, moving: false };

const playerCar = makeCar(0xd94d45, false);
playerCar.position.set(5, 0, 53); scene.add(playerCar);
const carState = { velocity: 0, yaw: 0, steer: 0, maxSpeed: 42, boost: 0 };

const policeCar = makeCar(0x263c60, true); policeCar.visible = false; scene.add(policeCar);
const policeState = { active: false, velocity: 0, lastSiren: 0 };

function addTraffic() {
  const count = 9;
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .42, metalness: .2 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x638795, roughness: .28, metalness: .12, transparent: true, opacity: .78 });
  trafficBodyMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9,.58,3.8), bodyMat, count);
  trafficCabinMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.48,.62,1.9), cabinMat, count);
  const bodyColors = [0x7396a6,0xc6a16b,0x5f6f87,0xb9bab1,0x3e796f];
  for (let i = 0; i < count; i++) {
    const axis = i % 2 === 0 ? 'x' : 'z';
    const lane = (Math.floor(i / 2) % 5 - 2) * ROAD_GAP;
    const dir = i % 3 === 0 ? -1 : 1;
    const x = axis === 'x' ? rand(-112,112) : lane + (dir > 0 ? -3.2 : 3.2);
    const z = axis === 'z' ? rand(-112,112) : lane + (dir > 0 ? 3.2 : -3.2);
    const yaw = axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
    traffic.push({ position: v3(x,0,z), axis, lane, dir, speed: rand(5,10), yaw, color: bodyColors[i % bodyColors.length], phase: Math.random()*10 });
    tempObject.position.set(x,.36,z); tempObject.rotation.set(0,yaw,0); tempObject.scale.set(1,1,1); tempObject.updateMatrix(); trafficBodyMesh.setMatrixAt(i,tempObject.matrix);
    tempObject.position.set(x,.91,z-.12); tempObject.updateMatrix(); trafficCabinMesh.setMatrixAt(i,tempObject.matrix);
    trafficBodyMesh.setColorAt(i,new THREE.Color(bodyColors[i % bodyColors.length]));
  }
  trafficBodyMesh.instanceMatrix.needsUpdate = true; trafficCabinMesh.instanceMatrix.needsUpdate = true;
  if (trafficBodyMesh.instanceColor) trafficBodyMesh.instanceColor.needsUpdate = true;
  scene.add(trafficBodyMesh,trafficCabinMesh);
}

function addPedestrians() {
  const count = 18;
  const clothing = [0xb45e51,0x476b8b,0xd0ae74,0x647c5f,0x8d75a4,0x4d5968];
  pedestrianBodyMesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.22,.62,3,6), new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}), count);
  pedestrianHeadMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.17,8,6), mat(0xd5a47f,.88), count);
  for (let i = 0; i < count; i++) {
    let x = 0, z = 0, attempts = 0;
    do { x = rand(-72,85); z = rand(-100,100); attempts++; } while (collidesWithBuildings(v3(x,0,z),.8) && attempts < 60);
    const direction = rand(0,Math.PI*2);
    pedestrians.push({ position:v3(x,0,z), direction, speed:rand(.35,1.1), change:rand(1,5), phase:Math.random()*6 });
    tempObject.position.set(x,.53,z); tempObject.rotation.set(0,direction,0); tempObject.scale.set(1,1,1); tempObject.updateMatrix(); pedestrianBodyMesh.setMatrixAt(i,tempObject.matrix);
    tempObject.position.set(x,1.17,z); tempObject.updateMatrix(); pedestrianHeadMesh.setMatrixAt(i,tempObject.matrix);
    pedestrianBodyMesh.setColorAt(i,new THREE.Color(clothing[i%clothing.length]));
  }
  pedestrianBodyMesh.instanceMatrix.needsUpdate = true; pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
  if(pedestrianBodyMesh.instanceColor) pedestrianBodyMesh.instanceColor.needsUpdate=true;
  scene.add(pedestrianBodyMesh,pedestrianHeadMesh);
}

function createMarker(color = 0xffb78e) {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .92, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.1, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .12; group.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.28, .65, 6.5, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .16, side: THREE.DoubleSide })); beam.position.y = 3.3; group.add(beam);
  const core = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9 })); core.position.y = 1.1; group.add(core);
  group.userData = { ring, beam, core, baseY: 0 };
  scene.add(group); return group;
}
const missionContact = createMarker(0xffba8d); missionContact.position.set(-8, 0, 51);
const checkpointMarker = createMarker(0xb8a0ff); checkpointMarker.visible = false;
const checkpoints = [v3(60,0,-60), v3(-90,0,-90), v3(60,0,60)];
const missionState = { active: false, index: 0, elapsed: 0, completed: 0 };

function markerAnimate(marker, elapsed, offset = 0) {
  if (!marker.visible) return;
  marker.rotation.y = elapsed * .6 + offset;
  marker.userData.core.position.y = 1.1 + Math.sin(elapsed * 2.2 + offset) * .28;
  marker.userData.beam.material.opacity = .12 + (Math.sin(elapsed * 2.5 + offset) + 1) * .035;
}

function getFocusPosition() { return playerState.inVehicle ? playerCar.position : player.position; }
function setWanted(level) {
  playerState.wanted = clamp(level, 0, 5);
  const stars = ui.wanted.querySelectorAll('.star');
  stars.forEach((star, i) => star.classList.toggle('active', i < playerState.wanted));
}
function updateMissionUI() {
  if (!missionState.active) {
    ui.missionTitle.textContent = missionState.completed ? 'THE CITY IS STILL YOURS' : 'THE CITY IS YOURS';
    ui.missionCopy.textContent = missionState.completed ? 'Take another lap, explore the marina or save your progress.' : 'Explore the waterfront. Find the orange coupe or take a walk.';
    ui.missionProgress.style.width = missionState.completed ? '100%' : '0%';
    ui.missionCount.textContent = missionState.completed ? `${missionState.completed} JOB COMPLETE · FREE ROAM` : 'FREE ROAM · NO ACTIVE JOB';
  } else {
    ui.missionTitle.textContent = 'MARINA RELAY';
    ui.missionCopy.textContent = `Reach checkpoint ${missionState.index + 1} of ${checkpoints.length}. Keep moving and watch the road.`;
    ui.missionProgress.style.width = `${(missionState.index / checkpoints.length) * 100}%`;
    ui.missionCount.textContent = `ACTIVE JOB · ${Math.ceil(Math.max(0, 110 - missionState.elapsed))} SEC LEFT`;
  }
}

let toastTimer = 0;
function toast(message) {
  ui.toast.textContent = message; ui.toast.classList.remove('hidden');
  window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => ui.toast.classList.add('hidden'), 2600);
}

function saveGame() {
  try {
    const p = playerState.inVehicle ? playerCar.position : player.position;
    const data = { cash: playerState.cash, health: playerState.health, x: p.x, z: p.z, yaw: playerState.inVehicle ? carState.yaw : playerState.yaw, completed: missionState.completed };
    localStorage.setItem('solara-bay-save-v1', JSON.stringify(data));
    toast('LOCAL PROGRESS SAVED');
    return true;
  } catch (err) {
    console.warn('Could not save local game data:', err);
    toast('SAVE UNAVAILABLE IN THIS BROWSER');
    return false;
  }
}
function loadGame() {
  try {
    const raw = localStorage.getItem('solara-bay-save-v1');
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Number.isFinite(data.cash)) playerState.cash = clamp(data.cash, 0, 999999999);
    if (Number.isFinite(data.health)) playerState.health = clamp(data.health, 1, 100);
    if (Number.isFinite(data.x) && Number.isFinite(data.z)) {
      const pos = v3(clamp(data.x, -115, 115), 0, clamp(data.z, -115, 115));
      if (!collidesWithBuildings(pos, .8)) player.position.copy(pos);
    }
    if (Number.isFinite(data.yaw)) playerState.yaw = data.yaw;
    if (Number.isFinite(data.completed)) missionState.completed = clamp(data.completed, 0, 999);
  } catch (err) { console.warn('Ignoring invalid local save data:', err); }
}

function startMission() {
  if (missionState.active) return;
  missionState.active = true; missionState.index = 0; missionState.elapsed = 0;
  missionContact.visible = false;
  checkpointMarker.visible = true; checkpointMarker.position.copy(checkpoints[0]);
  setWanted(1); policeCar.visible = true; policeState.active = true;
  const spawnDir = v3().subVectors(getFocusPosition(), v3(-1,0,1)).normalize();
  policeCar.position.copy(getFocusPosition()).addScaledVector(spawnDir, -42); policeCar.position.y = 0;
  policeState.velocity = 0;
  updateMissionUI(); toast('JOB ACCEPTED · MARINA RELAY');
}

function finishMission() {
  missionState.active = false; missionState.completed++;
  const reward = 1250 + Math.max(0, Math.round((110 - missionState.elapsed) * 7));
  playerState.cash += reward; setWanted(0); policeState.active = false; policeCar.visible = false;
  checkpointMarker.visible = false; missionContact.visible = true;
  ui.completionCopy.textContent = `You cleared the Marina Relay and earned $${reward.toLocaleString('en-US')}. The city is open again.`;
  ui.complete.classList.remove('hidden'); updateMissionUI(); saveGame();
}

const keys = Object.create(null);
let running = false;
let paused = false;
let pointerLocked = false;
let cameraYaw = 0;
let cameraPitch = .18;
let totalTime = 0;
let gameSeconds = 19 * 3600 + 42 * 60;
let fpsFrames = 0, fpsElapsed = 0, lastFps = 0;
let lowFpsTime = 0, highFpsTime = 0;
let adaptiveScale = Math.min(window.devicePixelRatio || 1, 1.5);
let promptKind = '';

function toggleVehicle() {
  if (!running || paused || ui.complete.classList.contains('hidden') === false) return;
  if (playerState.inVehicle) {
    playerState.inVehicle = false;
    const side = v3(Math.cos(carState.yaw), 0, -Math.sin(carState.yaw));
    const candidate = playerCar.position.clone().addScaledVector(side, 2.1);
    if (collidesWithBuildings(candidate, .7)) candidate.copy(playerCar.position).addScaledVector(side, -2.1);
    player.position.set(candidate.x, 0, candidate.z); playerState.yaw = carState.yaw;
    player.visible = true; playerCar.userData.playerInCar = false;
    toast('YOU LEFT THE VEHICLE');
  } else if (player.position.distanceTo(playerCar.position) < 5.5) {
    playerState.inVehicle = true; player.visible = false; playerCar.userData.playerInCar = true;
    carState.velocity = 0; toast('VEHICLE ACQUIRED');
  } else {
    toast('MOVE CLOSER TO THE COUPE');
  }
}

function interact() {
  if (!running || paused || !ui.complete.classList.contains('hidden')) return;
  const pos = getFocusPosition();
  if (!missionState.active && pos.distanceTo(missionContact.position) < 7.5) { startMission(); return; }
  if (missionState.active) toast('FOLLOW THE PURPLE CHECKPOINT');
  else toast('NOTHING TO INTERACT WITH HERE');
}

function enterPause() {
  if (!running || paused) return;
  paused = true; ui.pause.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
}
function resumeGame() {
  if (!running || !paused) return;
  paused = false; ui.pause.classList.add('hidden');
}

window.addEventListener('keydown', (e) => {
  if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
  if (!keys[e.code]) {
    if (e.code === 'Escape') { if (paused) resumeGame(); else enterPause(); }
    if (e.code === 'KeyF') toggleVehicle();
    if (e.code === 'KeyE') interact();
    if (e.code === 'F3') { ui.fps.style.display = ui.fps.style.display === 'block' ? 'none' : 'block'; }
    if (e.code === 'KeyP' && running) saveGame();
  }
  keys[e.code] = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { if (running && !paused) enterPause(); });
canvas.addEventListener('click', () => {
  if (running && !paused && document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try { const p = canvas.requestPointerLock(); if (p?.catch) p.catch(() => {}); } catch {}
  }
});
document.addEventListener('pointerlockchange', () => { pointerLocked = document.pointerLockElement === canvas; });
document.addEventListener('mousemove', (e) => {
  if (!pointerLocked || paused) return;
  cameraYaw -= e.movementX * .0022;
  cameraPitch = clamp(cameraPitch + e.movementY * .0015, -.05, .58);
});

ui.startButton.addEventListener('click', () => {
  ui.start.classList.add('hidden'); running = true; toast('WELCOME TO SOLARA BAY');
});
ui.pauseButton.addEventListener('click', enterPause);
ui.resumeButton.addEventListener('click', resumeGame);
ui.saveButton.addEventListener('click', saveGame);
ui.continueButton.addEventListener('click', () => { ui.complete.classList.add('hidden'); });

function updatePlayer(dt) {
  if (playerState.inVehicle) return;
  const forward = v3(Math.sin(cameraYaw), 0, Math.cos(cameraYaw));
  const right = v3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
  const move = v3();
  if (keys.KeyW || keys.ArrowUp) move.add(forward);
  if (keys.KeyS || keys.ArrowDown) move.sub(forward);
  if (keys.KeyD || keys.ArrowRight) move.add(right);
  if (keys.KeyA || keys.ArrowLeft) move.sub(right);
  playerState.moving = move.lengthSq() > .001;
  if (playerState.moving) move.normalize();
  const sprint = keys.ShiftLeft || keys.ShiftRight;
  const targetSpeed = sprint ? 11.2 : 7.2;
  const desired = move.multiplyScalar(targetSpeed);
  const accel = playerState.moving ? 13 : 18;
  playerState.velocity.x = lerp(playerState.velocity.x, desired.x, clamp(dt * accel, 0, 1));
  playerState.velocity.z = lerp(playerState.velocity.z, desired.z, clamp(dt * accel, 0, 1));
  const next = player.position.clone().addScaledVector(playerState.velocity, dt);
  if (!collidesWithBuildings(v3(next.x,0,player.position.z), .48)) player.position.x = next.x; else playerState.velocity.x = 0;
  if (!collidesWithBuildings(v3(player.position.x,0,next.z), .48)) player.position.z = next.z; else playerState.velocity.z = 0;
  playerState.yaw = playerState.moving ? Math.atan2(playerState.velocity.x, playerState.velocity.z) : cameraYaw;
  player.rotation.y = playerState.yaw;
  const speed = Math.hypot(playerState.velocity.x, playerState.velocity.z);
  const rig = player.userData;
  rig.walkPhase += dt * (sprint ? 13 : 9) * (speed > .35 ? 1 : .12);
  const swing = Math.sin(rig.walkPhase) * Math.min(.72, speed * .085);
  rig.legL.rotation.x = swing; rig.legR.rotation.x = -swing;
  rig.armL.rotation.x = -swing * .72; rig.armR.rotation.x = swing * .72;
  rig.torso.rotation.z = playerState.moving ? Math.sin(rig.walkPhase * 2) * .025 : 0;
}

function updateCar(dt) {
  if (!playerState.inVehicle) {
    carState.velocity = lerp(carState.velocity, 0, dt * .8);
    return;
  }
  const throttle = keys.KeyW || keys.ArrowUp;
  const reverse = keys.KeyS || keys.ArrowDown;
  const braking = keys.Space;
  const steerInput = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const accel = throttle ? 25 : reverse ? -17 : 0;
  carState.velocity += accel * dt;
  carState.velocity *= Math.max(0, 1 - dt * (braking ? 4.8 : throttle || reverse ? .72 : 1.65));
  carState.velocity = clamp(carState.velocity, -13, carState.maxSpeed);
  carState.steer = lerp(carState.steer, steerInput, clamp(dt * 5.5, 0, 1));
  if (Math.abs(carState.velocity) > .6) carState.yaw += carState.steer * dt * 1.55 * Math.sign(carState.velocity) * clamp(Math.abs(carState.velocity) / 8, .25, 1.25);
  playerCar.rotation.y = carState.yaw;
  const forward = v3(Math.sin(carState.yaw), 0, Math.cos(carState.yaw));
  const candidate = playerCar.position.clone().addScaledVector(forward, carState.velocity * dt);
  if (!collidesWithBuildings(candidate, 1.38)) playerCar.position.copy(candidate);
  else { carState.velocity *= -.2; toast('COLLISION'); }
  const wheels = playerCar.userData.wheels || [];
  for (const wheel of wheels) wheel.rotation.x += carState.velocity * dt * 1.6;
  cameraYaw = lerpAngle(cameraYaw, carState.yaw, clamp(dt * 1.6, 0, 1));
}
function lerpAngle(a,b,t){ let d = ((b-a+Math.PI*3)%(Math.PI*2))-Math.PI; return a+d*t; }

function updateTraffic(dt) {
  for (let i = 0; i < traffic.length; i++) {
    const t = traffic[i];
    if (t.axis === 'x') t.position.x += t.speed * t.dir * dt; else t.position.z += t.speed * t.dir * dt;
    if (t.axis === 'x' && Math.abs(t.position.x) > 122) t.position.x = -122 * t.dir;
    if (t.axis === 'z' && Math.abs(t.position.z) > 122) t.position.z = -122 * t.dir;
    tempObject.position.set(t.position.x,.36,t.position.z); tempObject.rotation.set(0,t.yaw,0); tempObject.scale.set(1,1,1); tempObject.updateMatrix(); trafficBodyMesh.setMatrixAt(i,tempObject.matrix);
    tempObject.position.set(t.position.x,.91,t.position.z-.12); tempObject.updateMatrix(); trafficCabinMesh.setMatrixAt(i,tempObject.matrix);
  }
  trafficBodyMesh.instanceMatrix.needsUpdate = true; trafficCabinMesh.instanceMatrix.needsUpdate = true;
}

function updatePedestrians(dt) {
  for (let i = 0; i < pedestrians.length; i++) {
    const npc = pedestrians[i];
    npc.change -= dt;
    if (npc.change <= 0) { npc.direction += rand(-1.3,1.3); npc.change = rand(2.5,6); }
    const dx = Math.sin(npc.direction) * npc.speed * dt;
    const dz = Math.cos(npc.direction) * npc.speed * dt;
    const next = npc.position.clone().add(v3(dx,0,dz));
    if (collidesWithBuildings(next,.45) || Math.abs(next.x) > 112 || Math.abs(next.z) > 112) npc.direction += Math.PI * rand(.65,1.35);
    else npc.position.copy(next);
    npc.phase += dt * 5;
    const bob = Math.abs(Math.sin(npc.phase)) * .055;
    tempObject.position.set(npc.position.x,.53+bob,npc.position.z); tempObject.rotation.set(0,npc.direction,0); tempObject.scale.set(1,1,1); tempObject.updateMatrix(); pedestrianBodyMesh.setMatrixAt(i,tempObject.matrix);
    tempObject.position.set(npc.position.x,1.17+bob,npc.position.z); tempObject.updateMatrix(); pedestrianHeadMesh.setMatrixAt(i,tempObject.matrix);
  }
  pedestrianBodyMesh.instanceMatrix.needsUpdate = true; pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
}

function updatePolice(dt) {
  if (!policeState.active || !missionState.active) return;
  const target = getFocusPosition();
  const toTarget = v3(target.x - policeCar.position.x, 0, target.z - policeCar.position.z);
  const distance = toTarget.length();
  if (distance > 1) {
    const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
    policeCar.rotation.y = lerpAngle(policeCar.rotation.y, desiredYaw, clamp(dt * 1.4, 0, 1));
    policeState.velocity = lerp(policeState.velocity, 17, dt * .42);
    const forward = v3(Math.sin(policeCar.rotation.y),0,Math.cos(policeCar.rotation.y));
    const next = policeCar.position.clone().addScaledVector(forward, policeState.velocity * dt);
    if (!collidesWithBuildings(next, 1.2)) policeCar.position.copy(next);
    else { policeCar.rotation.y += rand(-1.6,1.6); policeState.velocity *= .65; }
  }
  policeState.lastSiren += dt;
  if (policeState.lastSiren > .22) {
    policeState.lastSiren = 0;
    const [red,blue] = policeCar.userData.siren || [];
    if (red && blue) { red.visible = Math.floor(totalTime * 8) % 2 === 0; blue.visible = !red.visible; }
  }
  if (distance < 4.5 && playerState.inVehicle) {
    carState.velocity *= .988;
  }
}

function updateMission(dt) {
  if (!missionState.active) return;
  missionState.elapsed += dt;
  const pos = getFocusPosition();
  const target = checkpoints[missionState.index];
  if (pos.distanceTo(target) < 5.2) {
    missionState.index++;
    if (missionState.index >= checkpoints.length) { finishMission(); return; }
    checkpointMarker.position.copy(checkpoints[missionState.index]);
    updateMissionUI(); toast(`CHECKPOINT ${missionState.index}/${checkpoints.length}`);
  }
  if (missionState.elapsed > 110) {
    missionState.active = false; checkpointMarker.visible = false; missionContact.visible = true;
    policeState.active = false; policeCar.visible = false; setWanted(0); updateMissionUI(); toast('JOB FAILED · TIME EXPIRED');
  }
}

function updatePrompt() {
  if (!running || paused || !ui.complete.classList.contains('hidden')) { ui.prompt.classList.add('hidden'); return; }
  const pos = getFocusPosition();
  let label = '';
  if (playerState.inVehicle) label = 'EXIT VEHICLE';
  else if (pos.distanceTo(playerCar.position) < 5.5) label = 'ENTER VEHICLE';
  else if (!missionState.active && pos.distanceTo(missionContact.position) < 7.5) label = 'START MARINA RELAY';
  if (label) {
    const key = label === 'EXIT VEHICLE' || label === 'ENTER VEHICLE' ? 'F' : 'E';
    ui.prompt.innerHTML = `<kbd>${key}</kbd><span>${label}</span>`; ui.prompt.classList.remove('hidden');
  } else ui.prompt.classList.add('hidden');
}

function updateCamera(dt) {
  const target = getFocusPosition().clone(); target.y += playerState.inVehicle ? 1.2 : 1.45;
  const distance = playerState.inVehicle ? 10.5 : 7.8;
  const height = playerState.inVehicle ? 4.6 : 3.5;
  const desired = v3(target.x - Math.sin(cameraYaw) * distance, target.y + height - cameraPitch * 2.4, target.z - Math.cos(cameraYaw) * distance);
  const smooth = 1 - Math.pow(.001, dt);
  camera.position.lerp(desired, smooth);
  const look = target.clone().add(v3(Math.sin(cameraYaw) * 2, .25, Math.cos(cameraYaw) * 2));
  camera.lookAt(look);
}

function updateWorldLighting(dt) {
  const day = (Math.sin((gameSeconds / 86400) * Math.PI * 2 - Math.PI / 2) + 1) * .5;
  const night = 1 - day;
  const skyDay = new THREE.Color(0xefa78d), skyNight = new THREE.Color(0x111d39);
  scene.background.copy(skyNight).lerp(skyDay, clamp(day * 1.1 + .03, 0, 1));
  scene.fog.color.copy(new THREE.Color(0x172039)).lerp(new THREE.Color(0xe8a18a), clamp(day, 0, 1));
  hemi.intensity = .62 + day * 1.14;
  sun.intensity = .35 + day * 3.0;
  sun.position.set(-70 + Math.cos(gameSeconds / 86400 * Math.PI * 2) * 40, 28 + day * 95, 45);
  if (worldGroup.userData.waterUniforms) worldGroup.userData.waterUniforms.uTime.value = totalTime;
  gameSeconds = (gameSeconds + dt * 6.5) % 86400;
  const hours = Math.floor(gameSeconds / 3600), minutes = Math.floor((gameSeconds % 3600) / 60);
  ui.clock.textContent = `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}`;
}

function districtFor(pos) {
  if (pos.x < -58) return 'MARINA DISTRICT';
  if (pos.z < -48) return 'OLD TOWN';
  if (pos.x > 50) return 'NEON HEIGHTS';
  if (Math.abs(pos.x) < 25 && Math.abs(pos.z) < 25) return 'CIVIC PLAZA';
  return 'PALM AVENUE';
}

function updateHUD() {
  ui.cash.textContent = `$${Math.round(playerState.cash).toLocaleString('en-US')}`;
  ui.health.style.width = `${playerState.health}%`; ui.healthValue.textContent = `${Math.round(playerState.health)}%`;
  const speed = playerState.inVehicle ? Math.abs(carState.velocity) * 3.6 : Math.hypot(playerState.velocity.x, playerState.velocity.z) * 3.6;
  ui.speed.textContent = String(Math.round(speed)).padStart(2,'0');
  ui.vehicleState.textContent = playerState.inVehicle ? 'COUPE / SPORT' : 'ON FOOT';
  const district = districtFor(getFocusPosition()); ui.district.textContent = district; ui.mapDistrict.textContent = district;
  if (missionState.active) ui.missionCount.textContent = `ACTIVE JOB · ${Math.ceil(Math.max(0,110 - missionState.elapsed))} SEC LEFT`;
}

function drawMinimap() {
  const ctx = mapCtx, w = minimap.width, h = minimap.height;
  ctx.clearRect(0,0,w,h);
  ctx.save(); ctx.beginPath(); ctx.arc(w/2,h/2,w/2-2,0,Math.PI*2); ctx.clip();
  ctx.fillStyle = '#142b39'; ctx.fillRect(0,0,w,h);
  const scale = w / WORLD_SIZE;
  const map = (x,z) => [w/2 + x*scale, h/2 + z*scale];
  const water = map(-190,0); ctx.fillStyle='#0b5061'; ctx.fillRect(0,0,Math.max(0,water[0]+62),h);
  ctx.fillStyle='#7d8580'; const coast = map(-111,0); ctx.fillRect(coast[0]-2,0,5,h);
  ctx.strokeStyle='rgba(214,220,217,.25)';ctx.lineWidth=5;
  for(let i=-3;i<=3;i++){const p=i*ROAD_GAP;let a=map(-126,p),b=map(126,p);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();a=map(p,-126);b=map(p,126);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
  ctx.fillStyle='rgba(255,205,158,.36)'; for(const b of buildingCollision){const p=map(b.x,b.z);ctx.fillRect(p[0]-2,p[1]-2,4,4);}
  if(missionState.active){const p=map(checkpoints[missionState.index].x,checkpoints[missionState.index].z);ctx.beginPath();ctx.arc(p[0],p[1],5,0,Math.PI*2);ctx.fillStyle='#b8a0ff';ctx.fill();}
  if(!missionState.active && missionContact.visible){const p=map(missionContact.position.x,missionContact.position.z);ctx.beginPath();ctx.arc(p[0],p[1],4,0,Math.PI*2);ctx.fillStyle='#ffb78e';ctx.fill();}
  if(policeState.active){const p=map(policeCar.position.x,policeCar.position.z);ctx.fillStyle='#78b8ff';ctx.fillRect(p[0]-3,p[1]-3,6,6);}
  const playerP=map(getFocusPosition().x,getFocusPosition().z);ctx.save();ctx.translate(playerP[0],playerP[1]);ctx.rotate(-(playerState.inVehicle?carState.yaw:playerState.yaw));ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(4.5,5);ctx.lineTo(0,3);ctx.lineTo(-4.5,5);ctx.closePath();ctx.fillStyle='#fff1d7';ctx.shadowColor='#ffbd91';ctx.shadowBlur=8;ctx.fill();ctx.restore();
  ctx.restore();
}

function updatePerformance(dt) {
  fpsFrames++; fpsElapsed += dt;
  if (fpsElapsed >= .5) {
    lastFps = Math.round(fpsFrames / fpsElapsed); ui.fps.textContent = `FPS ${lastFps}`; fpsFrames=0;fpsElapsed=0;
    if (running && lastFps < 42) { lowFpsTime += .5; highFpsTime = 0; }
    else if (lastFps > 57) { highFpsTime += .5; lowFpsTime = 0; }
    else { lowFpsTime = Math.max(0,lowFpsTime-.5); highFpsTime=Math.max(0,highFpsTime-.5); }
    if (lowFpsTime > 4 && adaptiveScale > .82) { adaptiveScale = Math.max(.82,adaptiveScale-.12); renderer.setPixelRatio(adaptiveScale); renderer.setSize(window.innerWidth,window.innerHeight,false); lowFpsTime=0; toast('GRAPHICS AUTO-ADJUSTED'); }
    if (highFpsTime > 12 && adaptiveScale < Math.min(window.devicePixelRatio || 1,1.5)) { adaptiveScale = Math.min(Math.min(window.devicePixelRatio || 1,1.5),adaptiveScale+.08); renderer.setPixelRatio(adaptiveScale); renderer.setSize(window.innerWidth,window.innerHeight,false); highFpsTime=0; }
  }
}

function animate(timeMs) {
  const dt = Math.min(.05, Math.max(.001, clock.getDelta()));
  if (!paused) totalTime += dt;
  if (running && !paused && ui.complete.classList.contains('hidden')) {
    updatePlayer(dt); updateCar(dt); updateTraffic(dt); updatePedestrians(dt); updatePolice(dt); updateMission(dt);
  }
  markerAnimate(missionContact,totalTime,0); markerAnimate(checkpointMarker,totalTime,1.7);
  updateWorldLighting(paused ? 0 : dt);
  if (running && !paused) { updateCamera(dt); updateHUD(); updatePrompt(); }
  drawMinimap();
  if (running && !paused) updatePerformance(dt);
  renderer.render(scene,camera);
}

const clock = new THREE.Clock();
function onResize() {
  const w=window.innerWidth,h=window.innerHeight;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  adaptiveScale=Math.min(adaptiveScale,Math.min(window.devicePixelRatio||1,1.5));
}
window.addEventListener('resize',onResize);

async function init() {
  buildCity(); addTraffic(); addPedestrians(); loadGame();
  cameraYaw = playerState.yaw;
  updateMissionUI(); updateHUD();
  try { if (renderer.compileAsync) await renderer.compileAsync(scene,camera); }
  catch (err) { console.warn('Shader warm-up skipped; game will continue:',err); }
  ui.loading.style.opacity='0';
  window.setTimeout(()=>ui.loading.remove(),550);
  renderer.setAnimationLoop(animate);
}

init().catch((err)=>{
  console.error('Solara Bay failed to initialize:',err);
  ui.loading.innerHTML='<div class="loading-emblem">!</div><span>3D INITIALIZATION FAILED</span><small style="letter-spacing:0;color:#b9c2cf">Try updating your browser or enabling hardware acceleration.</small>';
});
```

## 18. Appendix E — src/style.css (complete UI source)

```css
:root{font-family:Manrope,system-ui,sans-serif;color:#fff;background:#06101d;font-synthesis:none;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased;--warm:#ffbd91;--lilac:#b7a0ff;--muted:rgba(235,231,245,.58);--line:rgba(255,255,255,.16)}
*{box-sizing:border-box}html,body,#game-shell{width:100%;height:100%;margin:0;overflow:hidden}body{user-select:none;background:#06101d}button{font:inherit}#game-shell{position:relative;isolation:isolate}#game-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none;touch-action:none}#vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,transparent 40%,rgba(2,8,16,.22) 100%),linear-gradient(180deg,rgba(1,7,15,.34),transparent 23%,transparent 69%,rgba(1,7,15,.56));z-index:1}
.topbar{position:absolute;z-index:4;top:0;left:0;right:0;height:82px;padding:20px 30px;display:flex;align-items:center;justify-content:space-between;background:linear-gradient(180deg,rgba(2,8,17,.58),transparent)}.brand-lockup{display:flex;align-items:center;gap:11px}.brand-mark{width:38px;height:38px;filter:drop-shadow(0 0 12px rgba(255,143,130,.3))}.brand-lockup>div{display:grid;gap:3px}.brand-name{font-size:12px;font-weight:800;letter-spacing:.2em}.brand-sub{font:9px 'DM Mono',monospace;letter-spacing:.18em;color:rgba(255,255,255,.55)}.top-actions{display:flex;align-items:center;gap:15px;color:rgba(255,255,255,.66);font:10px 'DM Mono',monospace;letter-spacing:.13em}.top-actions #clock-readout{color:#ffe0c6}.top-dot{height:4px;width:4px;border-radius:50%;background:#ffad82;box-shadow:0 0 10px #ffad82}.icon-button{border:1px solid var(--line);background:rgba(6,14,27,.36);color:#fff;border-radius:50%;width:34px;height:34px;cursor:pointer;backdrop-filter:blur(10px);transition:.2s}.icon-button:hover{background:rgba(255,255,255,.14);transform:scale(1.06)}
.hud-left{position:absolute;left:30px;top:112px;width:min(300px,34vw);z-index:3;text-shadow:0 2px 14px #06101d}.mission-eyebrow,.edition-tag{display:flex;align-items:center;gap:8px;font:9px 'DM Mono',monospace;letter-spacing:.2em;color:#ffd0aa}.eyebrow-line{width:19px;height:1px;background:#ffb38f;box-shadow:0 0 8px #ff9c87}.hud-left #mission-title{margin-top:10px;font-size:17px;font-weight:800;letter-spacing:.08em}.hud-left #mission-copy{font-size:11px;line-height:1.65;color:rgba(255,255,255,.67);margin-top:6px;max-width:265px}.mission-progress{height:2px;background:rgba(255,255,255,.18);margin-top:15px;width:210px;overflow:hidden}.mission-progress span{display:block;width:0;height:100%;background:linear-gradient(90deg,#ffb48a,#be9cff);box-shadow:0 0 10px #ffb48a;transition:width .35s}.micro-copy{margin-top:7px;font:9px 'DM Mono',monospace;letter-spacing:.14em;color:rgba(255,255,255,.48)}
.hud-right{position:absolute;right:30px;top:104px;z-index:3;width:180px}.minimap-frame{position:relative;width:180px;height:180px;border:1px solid rgba(255,255,255,.35);border-radius:50%;overflow:hidden;background:rgba(4,12,22,.62);box-shadow:0 10px 38px rgba(0,0,0,.24),inset 0 0 0 6px rgba(255,255,255,.035);backdrop-filter:blur(6px)}#minimap{width:100%;height:100%;display:block}.map-north{position:absolute;top:9px;left:50%;transform:translateX(-50%);font:9px 'DM Mono',monospace;color:#ffcba5;text-shadow:0 1px 3px #000}.district-chip{display:flex;align-items:center;justify-content:center;gap:7px;margin-top:9px;font:8px 'DM Mono',monospace;letter-spacing:.17em;color:rgba(255,255,255,.65)}.pulse-dot{width:5px;height:5px;border-radius:50%;background:#ffab83;box-shadow:0 0 0 4px rgba(255,171,131,.12),0 0 10px #ffab83;animation:pulse 2s infinite}
.hud-bottom-left{position:absolute;z-index:3;left:30px;bottom:26px;display:flex;align-items:flex-end;gap:25px;text-shadow:0 2px 10px #000}.stat-block{display:grid;gap:5px}.stat-label{font:8px 'DM Mono',monospace;letter-spacing:.2em;color:rgba(255,255,255,.55)}.stat-value{font-size:19px;font-weight:800;letter-spacing:.03em;color:#fff}.health-track{width:120px;height:4px;background:rgba(255,255,255,.23);border-radius:10px;overflow:hidden;margin-top:4px}.health-track span{display:block;width:100%;height:100%;background:linear-gradient(90deg,#9dd9c8,#d4e5ae);transition:width .2s}.stat-small{font:9px 'DM Mono',monospace;color:rgba(255,255,255,.75)}
.hud-bottom-right{position:absolute;z-index:3;right:30px;bottom:25px;text-align:right;text-shadow:0 2px 12px #000}.wanted-row{display:flex;justify-content:flex-end;align-items:center;gap:3px;margin-bottom:4px}.wanted-label{font:8px 'DM Mono',monospace;letter-spacing:.18em;color:rgba(255,255,255,.5);margin-right:8px}.star{font-size:16px;line-height:1;color:rgba(255,255,255,.32);transition:color .25s,text-shadow .25s}.star.active{color:#ffe6a6;text-shadow:0 0 10px #ffc66a}.vehicle-readout{display:flex;align-items:baseline;justify-content:flex-end;gap:7px}.vehicle-readout #vehicle-state{font:9px 'DM Mono',monospace;letter-spacing:.16em;color:rgba(255,255,255,.72);margin-right:8px}.vehicle-readout strong{font-size:28px;letter-spacing:-.05em}.speed-unit{font:8px 'DM Mono',monospace;letter-spacing:.1em;color:rgba(255,255,255,.55)}
.interaction-prompt{position:absolute;z-index:5;left:50%;bottom:112px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:9px 14px;border:1px solid rgba(255,255,255,.28);border-radius:6px;background:rgba(4,11,20,.65);backdrop-filter:blur(12px);font:9px 'DM Mono',monospace;letter-spacing:.15em;animation:prompt-in .25s ease-out}.interaction-prompt kbd,.start-controls kbd{display:inline-grid;place-items:center;min-width:20px;height:20px;border:1px solid rgba(255,255,255,.35);border-radius:4px;background:rgba(255,255,255,.1);font:9px 'DM Mono',monospace;color:#ffe0c6;padding:0 5px}.toast{position:absolute;z-index:6;left:50%;top:83px;transform:translateX(-50%);padding:10px 16px;border:1px solid rgba(255,194,156,.3);background:rgba(6,13,24,.78);backdrop-filter:blur(14px);color:#ffe0c6;font:9px 'DM Mono',monospace;letter-spacing:.12em;border-radius:4px;animation:toast-in .25s ease-out}.fps-counter{position:absolute;z-index:3;left:12px;top:12px;font:9px 'DM Mono',monospace;color:rgba(255,255,255,.52);display:none}
.screen-layer{position:absolute;z-index:10;inset:0;display:grid;place-items:center;background:rgba(3,8,16,.3);backdrop-filter:blur(5px)}.start-backdrop{position:absolute;inset:0;background:linear-gradient(90deg,rgba(3,8,17,.93) 0%,rgba(4,10,20,.75) 42%,rgba(4,10,20,.1) 100%),linear-gradient(0deg,rgba(2,7,15,.5),transparent 45%),var(--start-image) center/cover;z-index:-1;transform:scale(1.02);animation:backdrop-drift 18s ease-in-out infinite alternate}.start-content{position:absolute;left:9%;top:50%;transform:translateY(-48%);width:min(480px,45vw);animation:start-enter .8s cubic-bezier(.2,.8,.2,1) both}.edition-tag{font-size:8px;color:#ffcfaa}.edition-tag>span{width:6px;height:6px;border-radius:50%;background:#ffb18c;box-shadow:0 0 10px #ffb18c}.wordmark{display:block;width:min(490px,100%);height:auto;margin:30px 0 18px -4px;filter:drop-shadow(0 12px 24px rgba(0,0,0,.3))}.start-kicker{font:10px 'DM Mono',monospace;letter-spacing:.34em;color:#ffcfaa;margin:0 0 12px}.start-description{max-width:355px;color:rgba(255,255,255,.68);font-size:12px;line-height:1.85;margin:0 0 25px}.primary-button{height:47px;padding:0 17px 0 20px;min-width:190px;display:flex;align-items:center;justify-content:space-between;gap:38px;border:0;border-radius:3px;background:linear-gradient(105deg,#ffd2a4,#ff9c83 57%,#b9a0ff);color:#1b1422;font:800 10px 'DM Mono',monospace;letter-spacing:.16em;cursor:pointer;box-shadow:0 8px 30px rgba(255,148,130,.2);transition:transform .2s,box-shadow .2s}.primary-button b{font-size:16px;font-weight:500}.primary-button:hover{transform:translateY(-2px);box-shadow:0 13px 34px rgba(255,148,130,.34)}.start-footnote{font:8px 'DM Mono',monospace;letter-spacing:.16em;color:rgba(255,255,255,.39);margin-top:26px}.start-controls{position:absolute;left:30px;bottom:25px;display:flex;flex-wrap:wrap;gap:18px;color:rgba(255,255,255,.54);font:8px 'DM Mono',monospace;letter-spacing:.08em}.start-controls span{display:flex;align-items:center;gap:4px}.start-controls kbd{min-width:18px;height:18px;font-size:8px}.pause-card{width:min(430px,90vw);padding:44px 42px 38px;border:1px solid rgba(255,255,255,.18);border-radius:8px;background:linear-gradient(145deg,rgba(20,28,45,.88),rgba(5,12,24,.91));box-shadow:0 30px 100px rgba(0,0,0,.45);backdrop-filter:blur(24px);animation:rise-in .32s ease-out}.pause-card h1{font-size:36px;letter-spacing:-.05em;margin:27px 0 6px}.pause-card p{font-size:12px;color:var(--muted);margin:0 0 24px}.pause-card .primary-button{width:100%}.secondary-button{width:100%;height:42px;margin-top:10px;border:1px solid var(--line);border-radius:3px;background:rgba(255,255,255,.05);color:#fff;font:9px 'DM Mono',monospace;letter-spacing:.14em;cursor:pointer}.secondary-button:hover{background:rgba(255,255,255,.1)}.pause-hint{margin-top:25px;text-align:center;color:rgba(255,255,255,.4);font:8px 'DM Mono',monospace;letter-spacing:.08em}.completion-card{border-color:rgba(255,195,156,.35)}.hidden{display:none!important}.loading-screen{position:absolute;z-index:20;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#07111e;color:#ffe0c6;font:9px 'DM Mono',monospace;letter-spacing:.22em;transition:opacity .5s}.loading-emblem{display:grid;place-items:center;width:46px;height:46px;border:1px solid rgba(255,198,164,.5);border-radius:50%;font:800 14px Manrope,sans-serif;color:#ffcb9f;box-shadow:0 0 30px rgba(255,165,137,.15);animation:emblem-pulse 1.5s infinite}.loading-track{width:140px;height:2px;background:rgba(255,255,255,.16);overflow:hidden}.loading-track i{display:block;width:45%;height:100%;background:linear-gradient(90deg,#ffb58d,#b8a1ff);animation:loading-sweep 1.2s infinite ease-in-out}
@keyframes pulse{50%{box-shadow:0 0 0 7px rgba(255,171,131,.02),0 0 14px #ffab83}}@keyframes prompt-in{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}@keyframes toast-in{from{opacity:0;transform:translate(-50%,-8px)}to{opacity:1;transform:translate(-50%,0)}}@keyframes backdrop-drift{to{transform:scale(1.08) translateX(-1.2%)}}@keyframes rise-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}@keyframes start-enter{from{opacity:0;transform:translateY(calc(-48% + 12px))}to{opacity:1;transform:translateY(-48%)}}@keyframes emblem-pulse{50%{box-shadow:0 0 45px rgba(255,165,137,.32);transform:scale(1.05)}}@keyframes loading-sweep{from{transform:translateX(-110%)}to{transform:translateX(250%)}}
@media(max-width:760px){.topbar{padding:14px 16px;height:64px}.top-actions{gap:8px;font-size:8px}.top-actions #district-label{display:none}.brand-mark{width:30px;height:30px}.brand-name{font-size:10px}.brand-sub{font-size:7px}.hud-left{left:16px;top:80px;width:50vw}.hud-left #mission-title{font-size:13px}.hud-left #mission-copy{font-size:10px}.hud-right{right:14px;top:76px;width:118px}.minimap-frame{width:118px;height:118px}.district-chip{font-size:6px}.hud-bottom-left{left:16px;bottom:16px;gap:16px}.stat-value{font-size:16px}.health-track{width:88px}.hud-bottom-right{right:16px;bottom:15px}.vehicle-readout strong{font-size:23px}.interaction-prompt{bottom:85px}.start-content{left:8%;width:84%;top:47%}.wordmark{margin:22px 0 13px}.start-description{font-size:11px;max-width:300px}.start-controls{left:14px;right:14px;bottom:12px;gap:8px 12px;font-size:7px}.start-controls span{gap:3px}.start-footnote{font-size:7px}.pause-card{padding:32px 25px}.pause-card h1{font-size:30px}}
@media(max-height:560px){.start-content{top:48%;width:42vw}.wordmark{width:340px;margin:12px 0}.start-description{margin-bottom:12px}.start-footnote{margin-top:12px}.hud-left{top:88px}.hud-right{top:80px}.minimap-frame{width:140px;height:140px}}
```

## 19. Appendix F — public/assets/solara-mark.svg

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
 <defs><linearGradient id="g" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse"><stop stop-color="#FFD39A"/><stop offset=".48" stop-color="#FF806D"/><stop offset="1" stop-color="#8B69F4"/></linearGradient></defs>
 <path d="M32 4 58 19v26L32 60 6 45V19L32 4Z" stroke="url(#g)" stroke-width="3"/>
 <path d="M14 38c8-6 18-9 36-8M15 44c11-6 21-8 34-7M20 23c7-5 17-6 25-3" stroke="url(#g)" stroke-width="3" stroke-linecap="round"/>
 <circle cx="32" cy="19" r="5" fill="#FFD39A"/>
</svg>
```

## 20. Appendix G — public/assets/solara-wordmark.svg

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 190" fill="none">
 <defs>
  <linearGradient id="sun" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFE0A9"/><stop offset=".45" stop-color="#FF9E80"/><stop offset="1" stop-color="#A78BFA"/></linearGradient>
  <linearGradient id="type" x1="100" y1="0" x2="600" y2="180"><stop stop-color="#FFF4E4"/><stop offset=".52" stop-color="#FFB18C"/><stop offset="1" stop-color="#BDA9FF"/></linearGradient>
 </defs>
 <path d="M66 34c39-35 103-35 142 0 27 24 27 63 0 87-39 35-103 35-142 0-27-24-27-63 0-87Z" stroke="url(#sun)" stroke-width="7"/>
 <path d="M43 78h188M51 96h172M65 114h144" stroke="url(#sun)" stroke-width="6" stroke-linecap="round"/>
 <text x="250" y="108" fill="url(#type)" font-family="Arial,Helvetica,sans-serif" font-size="82" font-weight="800" letter-spacing="10">SOLARA</text>
 <text x="256" y="154" fill="#E7DDEB" font-family="Arial,Helvetica,sans-serif" font-size="24" font-weight="500" letter-spacing="13">B A Y  /  A F T E R G L O W</text>
</svg>
```

## 21. Appendix H — public/assets/ui-icons.svg

```svg
<svg xmlns="http://www.w3.org/2000/svg">
  <symbol id="icon-car" viewBox="0 0 24 24"><path d="M5 11.5 6.6 7.8A2 2 0 0 1 8.4 6.5h7.2a2 2 0 0 1 1.8 1.3l1.6 3.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M3.5 12.5h17v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 15.5h.01M17 15.5h.01M7 19v1.2M17 19v1.2" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></symbol>
  <symbol id="icon-cash" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6 8h.01M18 16h.01" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></symbol>
  <symbol id="icon-heart" viewBox="0 0 24 24"><path d="M20.3 5.8a5 5 0 0 0-7.1 0L12 7l-1.2-1.2a5 5 0 0 0-7.1 7.1l1.2 1.2L12 21l7.1-6.9 1.2-1.2a5 5 0 0 0 0-7.1Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></symbol>
  <symbol id="icon-map" viewBox="0 0 24 24"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></symbol>
  <symbol id="icon-star" viewBox="0 0 24 24"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></symbol>
  <symbol id="icon-target" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 1v3M23 12h-3M12 23v-3M1 12h3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></symbol>
</svg>
```

## 22. Appendix I — ASSET_LICENSES.md

```md
# Asset and dependency record

This file is the project record for third-party materials. Keep it updated whenever an asset, model, sound, font, package or code dependency is added.

## Original project assets

| Asset | Origin | Notes |
|---|---|---|
| `public/assets/solara-bay-key-art.png` | Generated specifically for this project | Original coastal-city concept art; use as a mood/reference image and menu background |
| `public/assets/solara-bay-key-art.webp` | Optimized derivative of the project concept art | WebP menu background |
| `public/assets/solara-mark.svg` | Authored for this project | Original geometric emblem |
| `public/assets/solara-wordmark.svg` | Authored for this project | Original title lockup |
| `public/assets/ui-icons.svg` | Authored for this project | Original generic UI symbol sheet |
| Procedural world/vehicle/character geometry | Authored in `src/main.js` | Prototype geometry generated in code; replace with original authored production models when ready |

## Third-party runtime/development dependencies

| Dependency | Version | Purpose | License / follow-up |
|---|---:|---|---|
| Three.js (`three`) | 0.187.0 | 3D engine and WebGL renderer | MIT; include upstream notice when distributing the dependency bundle |
| Vite (`vite`) | 8.4.1 | Development server and build tooling | MIT; include upstream notice where required for distributed tooling/package notices |

## Not included

No third-party game map, character, mission script, vehicle model, soundtrack, voice recording, UI screenshot, brand logo, game texture or font file is included. The UI uses system font stacks. No online font service is required.

## Before public or commercial release

- Re-check licenses for every newly added model, texture, sound, plugin and package.
- Keep attribution requirements and license text with each asset.
- Preserve source files and records of original creation or purchase.
- Do not import assets ripped from existing games or media.
- Add a proper top-level `LICENSE` after the project owner chooses the desired license for the original source code and game assets.
```

## 23. Appendix J — BUILD_STATUS.md

```md
# Build and verification status

Verification performed for this handoff on 3 December 2026:

| Check | Result | Notes |
|---|---|---|
| JavaScript syntax | PASS | `node --check src/main.js` completed without a syntax error |
| Package JSON parse | PASS | Parsed with Python's JSON parser |
| SVG XML parse | PASS | All supplied SVG files parsed as XML |
| npm dependency install | BLOCKED | `npm install --ignore-scripts --no-audit --no-fund` did not finish before the environment command timed out |
| Vite production build | NOT RUN | Dependency install did not complete |
| Live browser play test | NOT RUN | Three.js/Vite dependencies were not available in the environment for a real browser test |

Run on the target PC:

```bash
npm install
npm run build
npm run dev
```

Do not treat this file as a claim that runtime QA has passed. Update this report with actual browser, GPU, OS, resolution, test duration and results after running the game locally.
```

**Binary image assets:** `public/assets/solara-bay-key-art.webp` and `public/assets/solara-bay-key-art.png` are included in the project folder and ZIP. Markdown links reference them by relative path so they remain viewable when the Markdown file is kept beside the `public/` directory. The image binaries are not duplicated as huge base64 strings inside this source document.

---

## 24. Final instruction to the next model

Do not respond with another generic game plan. Read this document, inspect the actual project, run the baseline, and then implement the next unfinished phase. Keep the project executable after each milestone. The goal is a real, original, growing browser game—not a static mockup, a long feature list with no working code, or a single giant prompt that claims to build everything at once.


---



---

## 25. Version 2.0 — Complete expansion bible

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



---

## 26. Version 2.0 — Complete NVIDIA Nemotron prompt pack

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


---

## 27. Version 2.0 — Asset production bible

# SOLARA BAY: AFTERGLOW — Asset Production Bible v2.0

This is the production handoff for original visual, animation, UI and audio assets. It supplements `MASTER_BUILD_PLAN.md` and `V2_EXPANSION.md`. The live 3D world must use actual runtime-ready assets; concept art, SVG diagrams and screenshots are not substitutes for models, collision, navigation or animation.

## 1. Current included visual assets

| File | Type | Purpose | Current status |
|---|---|---|---|
| `public/assets/solara-bay-key-art.png` | Generated raster image | Original coastal-city key art and mood reference | Included; not a 3D environment |
| `public/assets/solara-bay-key-art.webp` | WebP derivative | Optimized menu/background art | Included |
| `public/assets/solara-mark.svg` | SVG | Original emblem | Included |
| `public/assets/solara-wordmark.svg` | SVG | Original title lockup | Included |
| `public/assets/ui-icons.svg` | SVG sprite | Existing generic UI symbols | Included |
| `public/assets/solara-world-layout.svg` | SVG diagram | Seven-district layout concept | Included; not scale-accurate |
| `public/assets/gameplay-icons.svg` | SVG symbol sheet | Player/world/transport/gameplay symbols | Included |

The current procedural character, vehicles and environment in `src/main.js` are prototype geometry. Production 3D assets, character rigs, animation clips, PBR materials and audio have not been delivered yet.

## 2. Art direction lock

**Setting:** Original fictional coastal city, 1986.  
**Palette:** sunset amber, coral, dusty rose, petrol blue, deep navy and restrained neon violet.  
**Materials:** believable painted metal, sun-faded concrete, asphalt, glass, tile, wood, brushed metal, fabric and tropical foliage. Do not make every surface glossy.  
**Shape language:** rounded coastal modernism, older market architecture, industrial port machinery, hillside villas and distinctive original street furniture.  
**Lighting:** warm low-angle sunlight, readable night pools, controlled neon, atmospheric depth and art-directed reflections.  
**Originality:** do not imitate a named game, real brand, film vehicle, famous character or recognizable copyrighted composition.

## 3. Asset pipeline and naming

Recommended naming pattern:

```text
SB_[CATEGORY]_[ID]_[SHORT_NAME]_[VARIANT]_[LOD].ext
```

Examples:

```text
SB_CHR_001_ELI_NAVARRO_A.glb
SB_VEH_001_MARINA_COUPE_RED_LOD0.glb
SB_ENV_014_BOARDWALK_LAMP_LOD1.glb
SB_PROP_022_PORT_CRATE_BLUE_LOD0.glb
SB_ANIM_001_HERO_LOCOMOTION.glb
SB_UI_004_MISSION_MARKER.svg
SB_AUD_012_MARINA_AMBIENCE_LOOP.ogg
```

Every production asset gets a manifest row with:

- Stable asset ID and display name.
- Category and gameplay purpose.
- Source file and runtime export path.
- Creator/source and license/ownership notes.
- Scale, forward axis, pivot and coordinate convention.
- Geometry count, material count, texture dimensions/formats and approximate memory.
- Collision proxy and LOD files.
- Rig and animation clips where applicable.
- Import/runtime validation result and known issues.
- Required game version and dependencies.

Keep editable originals. Never overwrite a source asset with a compressed runtime export.

## 4. Technical asset standards

### 4.1 Models

- Blender source or another editable 3D source; runtime GLB/glTF 2.0.
- Y-up and project forward-axis convention documented per asset; apply transforms before export.
- Clean topology, sensible smoothing, correct normals, named materials and stable pivots.
- Separate high-detail render mesh from low-cost collision proxy.
- Create at least two LOD levels for frequently visible/large world assets; choose LOD distances by measured screen-space size.
- Avoid unnecessarily high polygon counts and multiple materials on small props.
- Characters and animated objects need tested rigs, consistent bone naming and documented retargeting rules.

### 4.2 Materials and textures

- PBR base colour, normal, roughness, metallic and ambient occlusion only where relevant.
- Avoid baking direct sunlight into reusable material textures.
- Provide texture-size variants for quality presets; compress to suitable GPU formats after testing the deployment path.
- Use shared material atlases/trim sheets only when they preserve visual clarity and reduce draw calls.
- Avoid relying on huge uncompressed PNG textures in runtime scenes.

### 4.3 Animation

- Animation source and runtime clips must be identifiable and versioned.
- Document loop flag, duration, root-motion policy, event markers and transition constraints.
- Locomotion uses blends rather than hard-coded position jumps.
- Use animation LOD for distant crowds; high-quality IK/facial updates are reserved for close/important actors.
- Missing clips must fall back gracefully and produce a development warning, not crash gameplay.

### 4.4 SVG and UI assets

- SVG `viewBox`, semantic IDs, clean paths and consistent visual weight.
- No remote references, external font dependencies, embedded raster images or expensive filters.
- Icon meaning must be distinguishable without relying on colour alone.
- Keep source SVG and a preview sheet. Check accessibility labels in the UI layer.

### 4.5 Audio

- Keep WAV or other lossless source where practical; generate compressed runtime versions.
- Record duration, sample rate, bit depth, loudness target, loop points and channel layout.
- Use original or properly licensed material only. Document license and distribution territory.
- Use audio event IDs so gameplay code does not reference filenames directly.

## 5. Exact generation prompt templates

### 5.1 Original character concept sheet (image/concept tool)

```text
Create an original production design concept sheet for SOLARA BAY: AFTERGLOW, a fictional coastal city game set in 1986. Character: [NAME / ROLE]. Show front, side, back and three-quarter views, plus a face/gear detail panel and a small neutral colour palette. Define age-appropriate adult character design, silhouette, clothing layers, footwear, accessories, material types and practical range of motion. Neutral studio background, consistent proportions and clear orthographic-like views. Do not imitate any existing game/film character, celebrity, real-world uniform insignia or brand. This is a 2D design reference only; do not claim it is a rigged 3D model.
```

### 5.2 Production character model brief

```text
Create an original game-ready character asset for SOLARA BAY: AFTERGLOW.
Asset ID: [ID]. Character: [NAME/ROLE]. Use: [player / story NPC / crowd / police / service role].
Deliver an editable source project and runtime GLB with clean topology, correct scale, neutral A-pose/T-pose, consistent skeleton, named materials, UVs and PBR textures. Include collision capsule dimensions, LOD variants, facial/cloth parts only where useful, and animation retarget compatibility.
Required checks: model opens in Blender, scale/orientation are correct, normals are valid, no hidden duplicate meshes, skeleton deforms at shoulders/elbows/hips/knees, feet remain planted on sample walk/run clips, material count and texture memory are recorded. Provide the actual file or a runnable Blender Python generator; never return only a beauty render and call it a finished model.
```

### 5.3 Original vehicle concept sheet

```text
Design an original [VEHICLE CLASS] for SOLARA BAY: AFTERGLOW, a fictional 1986 coastal metropolis. Create a distinctive silhouette with front, rear, left, right and three-quarter views. Show wheelbase, proportions, windows, lights, bumpers, interior/dashboard hints and three original paint options. The design should feel period-appropriate but not resemble a recognizable real vehicle or a copyrighted game vehicle. Include notes for gameplay role, handling feel, damage zones and material separation. Concept art is not a runtime 3D model.
```

### 5.4 Vehicle production model brief

```text
Create a production-ready original [VEHICLE] model for SOLARA BAY: AFTERGLOW.
Asset ID: [ID]. Handling class: [CLASS]. Scale: metres. Forward axis: project convention.
Deliver editable source and GLB runtime model with clean exterior silhouette, wheel pivots, steering pivots, separate glass/light/material zones, sensible interior detail for the intended camera distance, damage-part separation where appropriate, low-cost collision proxy and LODs. Document mass/centre-of-mass tuning reference, wheel radius/width, suspension travel, seat/entry/exit points, light sockets, audio event hooks and texture memory. Include a validated turntable and in-game test. Do not model a real or famous branded vehicle one-to-one.
```

### 5.5 Modular building / district kit prompt

```text
Create an original modular architecture kit for [DISTRICT] in SOLARA BAY: AFTERGLOW. Provide compatible wall, corner, window, door, roof, balcony, awning, stair, shopfront and facade modules using a shared metre-based grid. Define snap points, pivots, material slots, collision proxies, LODs and variation rules. The kit must support multiple original buildings without obvious repetition. Match the project's coastal 1986 visual identity and do not reproduce a famous real-world landmark or copyrighted game map. Deliver editable source and GLB modules, not only a rendered street scene.
```

### 5.6 Props and street furniture prompt

```text
Create an original reusable prop for SOLARA BAY: AFTERGLOW: [PROP]. Define scale, interaction state if any, material zones, pivot, collision proxy, breakable parts if designed, LOD and placement rules. The prop must read clearly at gameplay camera distance and use a restrained number of materials. Deliver source + GLB + small thumbnail + manifest metadata. Do not use real brand marks or copied game props.
```

### 5.7 PBR material prompt

```text
Create a seamless, tileable PBR material for SOLARA BAY: AFTERGLOW: [MATERIAL / SURFACE]. Provide base colour, tangent-space normal, roughness and metallic (only if appropriate), plus optional packed AO. No baked directional light, shadows, perspective, text, logos or objects. Keep texel density and scale realistic. Provide source and runtime-compressed variants, texture dimensions, colour-space notes and license/source metadata. Inspect tile seams before delivery.
```

### 5.8 Character animation prompt

```text
Create an original animation set for the SOLARA BAY character rig [RIG ID]. Required clips: [LIST]. Define start/end poses, loop flags, duration, root-motion policy, foot-contact timing, blend compatibility, event markers and constraints. Preserve anatomy and rig proportions across every clip. Include neutral preview poses and test transitions between idle/walk/run/stop/turn. Deliver animation source and a GLB with named clips, or a runnable procedural animation script if binary output is unavailable. Do not claim motion capture or facial performance unless actually produced.
```

### 5.9 Vehicle animation prompt

```text
Create a vehicle animation specification and clips for [VEHICLE ID]: wheel rotation, steering, suspension compression, body roll, door open/close, hood/trunk if present, light states, damage states and water bob where relevant. Define attachment points, coordinate axes, event triggers, ranges and LOD fallbacks. Keep gameplay physics authoritative; visual animation must not move the collision body independently. Deliver named clips or a runnable generation script and test report.
```

### 5.10 District concept art prompt

```text
Create original district concept art for SOLARA BAY: AFTERGLOW. District: [NAME]. Time: [DAWN/DAY/SUNSET/NIGHT]. Camera: [STREET LEVEL / AERIAL / LANDMARK VIEW]. Show original architecture, signage, vegetation, traffic, pedestrians and street furniture. Match the project palette and coastal 1986 atmosphere. Communicate navigation, road widths, pedestrian routes, skyline layers, material mood and recognizable original landmarks. Do not reproduce another game's layout or a recognizable copyrighted composition. The image is a design reference, not a runtime world texture.
```

### 5.11 Visual effects prompt

```text
Design an optimized real-time effect for SOLARA BAY: AFTERGLOW: [RAIN / WATER SPLASH / TYRE SMOKE / DUST / SPARK / FIRE / EXHAUST]. Specify spawn event, lifetime, scale, motion, lighting, material, pool strategy, distance culling, quality fallbacks, transparency approach and measured GPU/CPU budget. It must remain readable at the gameplay camera distance and must not use expensive per-particle physics for ambient effects. Deliver shader/material or particle code plus a test scene.
```

### 5.12 UI icon prompt

```text
Create an original SVG icon for SOLARA BAY: AFTERGLOW: [ICON PURPOSE]. Use a 24x24 viewBox, currentColor-compatible paths, consistent rounded joins/caps, no fonts, no external references, no raster embedding and no proprietary marks. Provide semantic symbol ID, clear silhouette at 16/20/24 pixels, high-contrast legibility and an accessible text label recommendation. Add it to the shared icon sprite only after checking for duplicate meaning.
```

### 5.13 Audio asset prompt

```text
Create an original audio production brief for SOLARA BAY: AFTERGLOW: [ASSET / SCENE]. Describe sound source, distance, environmental context, duration, loop points, variations, loudness target, sample rate/bit depth, runtime format, mixer bus and concurrency rules. Music must be original or properly licensed; do not imitate a known track, artist, film score or radio station. Deliver source audio or a clearly marked pending brief, plus ownership/license metadata.
```

## 6. Asset production order

1. One player character rig + locomotion set.
2. One reference vehicle with exterior, collision and wheel/steering animation.
3. One complete street/building modular kit for Marina Crescent.
4. Traffic light, lamp, sign, palm, curb, road marking and sidewalk assets.
5. One story NPC and one crowd archetype with shared rig strategy.
6. One functional interior kit (garage or safehouse).
7. One boat and shoreline/dock kit after water systems pass.
8. District-specific prop and facade variants.
9. Additional vehicle classes, cast, interior and environment asset families.
10. Weather, particles, audio and UI animation polish.

Do not create hundreds of unrelated assets before the import, LOD, material and validation pipeline is working.

## 7. Definition of asset-ready

An asset is production-ready only when its source and runtime files exist, the file opens, the scale/orientation are correct, the runtime import succeeds, collision/animation behaves as designed, LODs work, memory cost is measured, it has been used in a real gameplay scene, and license/source metadata is complete.


---

## 28. Appendix K — `public/assets/solara-world-layout.svg` source

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 820" role="img" aria-labelledby="title desc">
  <title id="title">Solara Bay original district layout concept</title>
  <desc id="desc">A stylized top-down planning map showing seven connected districts around a coastal bay, with roads, bridges, a marina, an industrial port, an airstrip and offshore islands.</desc>
  <defs>
    <linearGradient id="sea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#102d46"/><stop offset="1" stop-color="#1c5970"/></linearGradient>
    <linearGradient id="land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8c79a"/><stop offset="1" stop-color="#b8a17b"/></linearGradient>
    <linearGradient id="high" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4ad83"/><stop offset="1" stop-color="#c97779"/></linearGradient>
    <pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" fill="none" stroke="#f8e9cc" stroke-opacity=".18" stroke-width="1"/></pattern>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#061b2b" flood-opacity=".38"/></filter>
  </defs>
  <rect width="1200" height="820" rx="30" fill="url(#sea)"/>
  <g fill="none" stroke="#79b9c3" stroke-opacity=".25" stroke-width="2">
    <path d="M20 115C160 65 270 150 410 105S700 68 850 120 1080 180 1180 135"/>
    <path d="M10 690C170 635 280 720 430 680S735 635 880 690 1055 740 1190 700"/>
    <path d="M72 300C210 245 305 325 430 286S665 230 790 280 1020 335 1130 295"/>
  </g>
  <path d="M0 0H1200V820H0Z" fill="url(#grid)"/>
  <!-- Mainland silhouette -->
  <path d="M88 34L505 28 625 75 707 145 760 209 820 239 872 300 830 370 790 427 803 491 746 550 682 585 622 647 520 690 433 684 368 646 301 665 225 626 173 565 119 520 80 438 49 336Z" fill="url(#land)" stroke="#f4dfb9" stroke-width="5" filter="url(#shadow)"/>
  <path d="M88 34L505 28 625 75 707 145 760 209 820 239 872 300 830 370 790 427 803 491 746 550 682 585 622 647 520 690 433 684 368 646 301 665 225 626 173 565 119 520 80 438 49 336Z" fill="url(#grid)"/>
  <!-- Hills -->
  <path d="M340 60L415 37 485 74 520 125 470 170 397 151 343 115Z" fill="#71856d" opacity=".85"/>
  <path d="M375 83L414 58 454 88 478 123 437 139 394 125Z" fill="#879978" opacity=".8"/>
  <!-- District zones -->
  <path d="M105 70L328 48 353 180 277 270 118 248 64 165Z" fill="#d8a16f" stroke="#fff0d4" stroke-width="3"/>
  <path d="M82 278L278 273 355 360 310 492 150 495 75 415Z" fill="#d7b17f" stroke="#fff0d4" stroke-width="3"/>
  <path d="M370 174L602 107 736 208 706 326 556 357 382 299Z" fill="url(#high)" stroke="#fff0d4" stroke-width="3"/>
  <path d="M356 385L545 361 672 432 620 590 462 652 334 573 299 489Z" fill="#d5bf91" stroke="#fff0d4" stroke-width="3"/>
  <path d="M625 350L802 289 855 367 807 476 704 520 629 464Z" fill="#9d9b83" stroke="#fff0d4" stroke-width="3"/>
  <path d="M754 70L1000 61 1072 143 1036 256 877 268 799 206Z" fill="#c8b28a" stroke="#fff0d4" stroke-width="3"/>
  <!-- Island group -->
  <path d="M902 475L1015 450 1107 493 1134 574 1062 635 940 624 885 555Z" fill="#dfc28f" stroke="#fff0d4" stroke-width="4"/>
  <path d="M1000 671L1074 651 1145 683 1151 738 1096 766 1022 744Z" fill="#d7bc8d" stroke="#fff0d4" stroke-width="3"/>
  <path d="M1018 507L1062 482 1098 520 1084 568 1042 580 1009 548Z" fill="#92a17b" opacity=".8"/>
  <!-- Main roads and bridges -->
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M125 324C245 300 334 310 440 278S637 238 739 278 844 334 921 364" stroke="#f6e9cb" stroke-width="17"/>
    <path d="M125 324C245 300 334 310 440 278S637 238 739 278 844 334 921 364" stroke="#8d6c5b" stroke-width="2" stroke-dasharray="16 15"/>
    <path d="M249 125C290 239 342 342 424 429S583 545 698 568" stroke="#f6e9cb" stroke-width="15"/>
    <path d="M249 125C290 239 342 342 424 429S583 545 698 568" stroke="#8d6c5b" stroke-width="2" stroke-dasharray="14 14"/>
    <path d="M533 145C560 264 605 337 680 410S778 490 830 523" stroke="#f6e9cb" stroke-width="13"/>
    <path d="M533 145C560 264 605 337 680 410S778 490 830 523" stroke="#8d6c5b" stroke-width="2" stroke-dasharray="13 13"/>
    <path d="M844 368C891 388 931 416 963 466" stroke="#e5d7b8" stroke-width="10"/>
    <path d="M844 368C891 388 931 416 963 466" stroke="#806956" stroke-width="2" stroke-dasharray="11 10"/>
  </g>
  <!-- Airport runway -->
  <g transform="translate(890 110) rotate(-9)" opacity=".9">
    <rect x="0" y="0" width="150" height="38" rx="5" fill="#5d6870" stroke="#f8e9cc" stroke-width="3"/>
    <path d="M12 19H138" stroke="#f5e7cb" stroke-width="3" stroke-dasharray="12 10"/>
    <path d="M18 7V31M132 7V31" stroke="#f5e7cb" stroke-width="2"/>
  </g>
  <!-- Marina piers -->
  <g stroke="#e6d3ad" stroke-width="7" stroke-linecap="round"><path d="M180 490L155 560M220 493L205 570M260 496L253 562"/><path d="M142 562L222 570M190 535L270 543"/></g>
  <!-- Port containers -->
  <g transform="translate(680 390)"><rect width="31" height="17" fill="#b96d5b"/><rect x="36" width="31" height="17" fill="#6c8590"/><rect y="22" width="31" height="17" fill="#718b74"/><rect x="36" y="22" width="31" height="17" fill="#d6a260"/><path d="M8 4V13M44 4V13M8 26V35M44 26V35" stroke="#f5e8c9" opacity=".55"/></g>
  <!-- Labels -->
  <g font-family="Arial, Helvetica, sans-serif" fill="#273b43" text-anchor="middle">
    <g transform="translate(204 165)"><text font-size="24" font-weight="700">MARINA CRESCENT</text><text y="27" font-size="14" letter-spacing="2">BOARDWALK · MARINA · GARAGE</text></g>
    <g transform="translate(185 377)"><text font-size="24" font-weight="700">OLD LANTERN</text><text y="27" font-size="14" letter-spacing="2">MARKET · ALLEYS · LOCAL LIFE</text></g>
    <g transform="translate(542 232)"><text font-size="24" font-weight="700">GLASSLINE</text><text y="27" font-size="14" letter-spacing="2">HOTELS · PLAZAS · HIGH-RISES</text></g>
    <g transform="translate(472 506)"><text font-size="24" font-weight="700">PALMETTO HEIGHTS</text><text y="27" font-size="14" letter-spacing="2">VILLAS · HILLSIDE ROADS</text></g>
    <g transform="translate(738 436)"><text font-size="21" font-weight="700">BREAKWATER</text><text y="25" font-size="21" font-weight="700">WORKS</text><text y="48" font-size="12" letter-spacing="1">PORT · WAREHOUSES · RAIL</text></g>
    <g transform="translate(925 202)"><text font-size="20" font-weight="700">SUNFIELD</text><text y="23" font-size="20" font-weight="700">AIRSTRIP</text></g>
    <g transform="translate(1017 559)"><text font-size="24" font-weight="700">CORAL KEYS</text><text y="26" font-size="13" letter-spacing="2">ISLANDS · BOATS · SECRETS</text></g>
  </g>
  <!-- Compass and legend -->
  <g transform="translate(1092 68)" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" fill="#f6ead0"><text y="-17" font-weight="700" font-size="18">N</text><path d="M0 -7L-11 20 0 14 11 20Z" fill="#f6ead0"/><circle r="25" fill="none" stroke="#f6ead0" stroke-opacity=".7"/></g>
  <g transform="translate(55 755)" font-family="Arial, Helvetica, sans-serif" fill="#e7edf0"><text font-size="14" letter-spacing="2" font-weight="700">SOLARA BAY · WORLD LAYOUT CONCEPT · NOT TO SCALE</text><text y="22" font-size="12" opacity=".7">District boundaries, roads and island placement are planning references; build the playable world from modular 3D data.</text></g>
</svg>

```

## 29. Appendix L — `public/assets/gameplay-icons.svg` source

```svg
<svg xmlns="http://www.w3.org/2000/svg" style="display:none" viewBox="0 0 24 24">
  <symbol id="icon-player" viewBox="0 0 24 24"><circle cx="12" cy="5" r="3"/><path d="M6 21v-4l2-6 4-2 4 2 2 6v4M8 13l-4 4M16 13l4 4M9 21v-5M15 21v-5"/></symbol>
  <symbol id="icon-vehicle" viewBox="0 0 24 24"><path d="M3 14l2-6h14l2 6v5h-3v-2H6v2H3zM5 14h14M7 8l2-3h6l2 3"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/></symbol>
  <symbol id="icon-motorcycle" viewBox="0 0 24 24"><circle cx="5" cy="17" r="3"/><circle cx="19" cy="17" r="3"/><path d="M8 17l3-6h4l4 6M11 11l-2-3H6M14 11l2-3h3"/></symbol>
  <symbol id="icon-boat" viewBox="0 0 24 24"><path d="M3 14h18l-3 6H7zM12 3v11M12 4l6 6H12M3 22c2-2 4-2 6 0 2-2 4-2 6 0 2-2 4-2 6 0"/></symbol>
  <symbol id="icon-aircraft" viewBox="0 0 24 24"><path d="M3 13l7-2 2-8 2-1 1 9 6 2v2l-6-1-1 6-2 1-2-7-7 1z"/></symbol>
  <symbol id="icon-map" viewBox="0 0 24 24"><path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3zM9 3v15M15 6v15"/></symbol>
  <symbol id="icon-mission" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></symbol>
  <symbol id="icon-wanted" viewBox="0 0 24 24"><path d="M12 2l2.5 5.2 5.8.8-4.2 4.1 1 5.8-5.1-2.7-5.1 2.7 1-5.8L3.7 8l5.8-.8z"/><path d="M9 21h6"/></symbol>
  <symbol id="icon-health" viewBox="0 0 24 24"><path d="M12 21s-9-5.3-9-12a5 5 0 019-3 5 5 0 019 3c0 6.7-9 12-9 12z"/><path d="M12 7v8M8 11h8"/></symbol>
  <symbol id="icon-cash" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M5 8h2M17 16h2"/></symbol>
  <symbol id="icon-garage" viewBox="0 0 24 24"><path d="M3 10l9-7 9 7v11H3zM7 21v-8h10v8M7 16h10M7 19h10"/></symbol>
  <symbol id="icon-property" viewBox="0 0 24 24"><path d="M3 11l9-8 9 8v10H3zM9 21v-7h6v7"/></symbol>
  <symbol id="icon-radio" viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M7 7l10-4M7 12h4M7 16h4"/><circle cx="16" cy="15" r="2"/></symbol>
  <symbol id="icon-shop" viewBox="0 0 24 24"><path d="M3 10l2-6h14l2 6M4 10v10h16V10M3 10a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0"/><path d="M9 20v-6h6v6"/></symbol>
  <symbol id="icon-collectible" viewBox="0 0 24 24"><path d="M12 2l8 5v10l-8 5-8-5V7z"/><path d="M12 6l1.8 4 4.2.4-3.2 2.8.9 4.2-3.7-2.2-3.7 2.2.9-4.2L6 10.4l4.2-.4z"/></symbol>
  <symbol id="icon-settings" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 000-6l1-1.7-2-2-1.7 1a1.7 1.7 0 00-6 0L9 5.3l-2 2 1 1.7a1.7 1.7 0 000 6l-1 1.7 2 2 1.7-1a1.7 1.7 0 006 0l1.7 1 2-2z"/></symbol>
  <symbol id="icon-save" viewBox="0 0 24 24"><path d="M4 3h14l3 3v15H3V3zM7 3v6h10V3M7 21v-8h10v8"/></symbol>
  <symbol id="icon-pause" viewBox="0 0 24 24"><path d="M8 5h3v14H8zM15 5h3v14h-3z"/></symbol>
  <symbol id="icon-warning" viewBox="0 0 24 24"><path d="M12 3L2 21h20zM12 9v5M12 17v1"/></symbol>
  <symbol id="icon-dialogue" viewBox="0 0 24 24"><path d="M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h7"/></symbol>
  <symbol id="icon-business" viewBox="0 0 24 24"><path d="M3 21V7l9-4 9 4v14M7 21v-5h10v5M7 10h2M15 10h2M7 13h2M15 13h2"/></symbol>
  <symbol id="icon-faction" viewBox="0 0 24 24"><circle cx="8" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 21v-3a6 6 0 0112 0v3M13 16a5 5 0 019 2v3"/></symbol>
  <symbol id="icon-weather" viewBox="0 0 24 24"><path d="M7 17h11a4 4 0 000-8 6 6 0 00-11-1 4.5 4.5 0 000 9zM8 20l-1 2M13 20l-1 2M18 20l-1 2"/></symbol>
</svg>

```

---

# Version 3.0 — Production completeness, content pipeline and browser hardening

> **Status:** This is a design/specification expansion. These requirements are not implemented merely because they appear in this document. The playable source remains the vertical slice identified in `BUILD_STATUS.md` until tests prove otherwise.

## 28. Third coverage audit — what V2 still needed

V2 broadly covered the desired gameplay feature categories. The third pass adds the production systems needed to author, validate, balance, test, localize, secure and ship those systems reliably. The full coverage audit is in [`V3_COVERAGE_AUDIT.md`](./V3_COVERAGE_AUDIT.md).

V3 adds: story bible and continuity tracking; mission authoring and graph validation; district content standards; NPC schedule and social simulation; a complete activity catalogue; economy/reward balancing; skippable onboarding; complete UI information architecture; adaptive audio and radio; keyed localization including real RTL requirements; deeper accessibility; browser/security/privacy lifecycle; resilient multi-slot save import/export and recovery; developer/content-authoring tools; structured playtesting; reproducible release engineering; originality review; and first-session-to-endgame pacing.

### 28.1 Required new content and production standards

1. **Narrative continuity:** canonical timeline, character/faction bible, relationship graph, knowledge boundaries, chapter state and continuity ledger.
2. **Mission authoring:** explicit objective graphs, mandatory/optional branches, one-time rewards, checkpoints, cleanup profiles, failure recovery, replay rules and static validators.
3. **District quality:** identity, landmarks, road hierarchy, ambient identity, service points, mission use, faction presence, safe paths and measured density/performance budget.
4. **NPC simulation:** daily schedules, role anchors, social/ambient barks, perception, crowd LOD, mission actor reservation and stuck-agent recovery.
5. **Activity breadth:** original passenger/courier, emergency response, race, stunt, discovery, business, faction and venue activity families, each with its own rules and cleanup.
6. **Progression balance:** economy sources/sinks, campaign reward budget, anti-duplication, no mandatory grind, transaction ledger and low-money playthrough tests.
7. **Onboarding and UI:** skippable tutorial, controls discovery, every screen/state, input focus/back-stack, loading/error/empty/confirmation states and no dead controls.
8. **Audio production:** original/licensed assets, spatial audio, district ambience, radio metadata, dialogue/subtitle timing, ducking, interior/exterior transitions and no-music access.
9. **Localization:** string keys, context, translation review, fallback fonts, long-string checks, bidi shaping before claiming Urdu/Arabic support.
10. **Accessibility:** keyboard-only and controller-only paths, remapping, scalable HUD, contrast, colour independence, reduced motion, subtitle controls, independent audio and assist options.
11. **Browser hardening:** tab suspend/resume, WebGL/audio/device failure recovery, storage denial/quota, import validation, CSP, pinned dependencies, asset manifest integrity and no unsafe dynamic code.
12. **Save recovery:** IndexedDB slots, backup, migration, export/import preview, valid-save protection, deterministic seed and explicit deletion.
13. **Developer tools:** mission/nav/AI/collision/audio/chunk overlays, deterministic test scenarios, asset validation and player-invoked local diagnostics.
14. **Playtesting:** first-session, campaign, accessibility, controller, low-spec and soak tests, with recorded observations and repeatable failures.
15. **Release engineering:** clean lockfile install, reproducible build, static hosting base-path test, cache invalidation, rollback artifact, credits and known-issues record.
16. **Originality/provenance:** source and license trace for every asset; visual/narrative review against accidental similarity to existing games.
17. **Pacing:** define first 10 minutes, first hour, chapter progression, endgame and post-story free roam.

## 29. Narrative and mission pipeline

Use [`NARRATIVE_AND_MISSION_PIPELINE.md`](./NARRATIVE_AND_MISSION_PIPELINE.md) as the source of truth for narrative design and authoring. No mission is accepted solely because it has a marker and completion message.

Every mission requires a unique ID, story purpose, start conditions, actor/vehicle/prop references, objective graph, dialogue/cinematic beats, success and failure conditions, checkpoints, retry/skip/replay policy, reward-once keys, story flags, cleanup profile, accessibility, and automated acceptance scenarios. Validate the objective graph for missing references, unreachable nodes, cycles, impossible prerequisites and duplicated rewards.

Create one fully playable greybox mission and prove clean-save, chapter-save, normal completion, every failure path, retry, abort, replay, save/load and cleanup before authoring many missions.

## 30. World simulation and systemic reliability

Use [`WORLD_SIMULATION_SPEC.md`](./WORLD_SIMULATION_SPEC.md). Simulate the near-player bubble at full fidelity, nearby districts at reduced fidelity, and distant world as deterministic schedule/state records. NPC schedules, road graphs, witness evidence, police search, ambient encounters, interaction selection, destruction and water traversal all require explicit state/lifecycle/recovery rules.

Mission-critical actors and props must be reserved from ambient culling. No world event may permanently block a required route, door, service, mission trigger or collectible. World time and mission timers must pause safely through pause and tab suspension.

## 31. Browser, security, privacy and accessibility hardening

Use [`BROWSER_SECURITY_ACCESSIBILITY_SPEC.md`](./BROWSER_SECURITY_ACCESSIBILITY_SPEC.md). Chromium desktop is the first target; Firefox and Safari/WebKit must be tested before claiming support. WebGL 2 remains the baseline. WebGPU is optional future work only.

Validate every imported save as untrusted input. Do not use `eval`, `new Function`, unsafe HTML injection or remote executable scripts. Pin dependencies and keep a lockfile. Use an appropriately configured CSP for the actual deployment. The initial release remains local-first: no accounts, analytics, trackers, ads, cloud saves or online gameplay. A diagnostics export must be user-initiated, previewed and local unless the player explicitly chooses to share it.

Accessibility must be present in real gameplay, not just a settings screen. RTL support must use a verified text-shaping/bidi solution and mixed-direction tests; right alignment alone is not RTL support.

## 32. Reusable content authoring kit and asset manifest

Use [`CONTENT_AUTHORING_KIT.md`](./CONTENT_AUTHORING_KIT.md) for templates covering districts, vehicles, NPCs, missions, activities, asset manifests, localization and playtest scenarios. These are schemas/contracts, not pre-existing finished content.

`public/assets/asset-manifest.json` records the current original visual assets with file size and SHA-256. Run:

```bash
python tools/validate_project_assets.py
```

The validator checks manifest paths, file existence, byte counts, hashes and SVG XML. It does not certify visual quality, runtime use, copyright ownership, or 3D model quality. Update the manifest only after a real file is present and checked.

The planned layered architecture diagram is [`public/assets/world-systems-architecture-v3.svg`](./public/assets/world-systems-architecture-v3.svg). It is a planning graphic, not evidence that those modules exist in code.

## 33. Test, playtest and release matrix

Use [`TEST_AND_RELEASE_MATRIX_V3.md`](./TEST_AND_RELEASE_MATRIX_V3.md). Separate static checks, unit tests, integration tests, actual browser tests, profiling and human playtests. Report PASS/FAIL/BLOCKED/NOT RUN per test. Record machine, OS, browser, GPU, driver, resolution, input device, build ID and reproducible seed. Do not infer smoothness from average FPS alone; record p50/p95/p99 frame time and a 30–60 minute soak.

## 34. New NVIDIA Nemotron prompt pack V3

The full add-on prompt pack is [`NEMOTRON_PROMPT_PACK_V3.md`](./NEMOTRON_PROMPT_PACK_V3.md). Continue after V2 Prompt 27, one prompt at a time:

- Prompt 28: third coverage audit and implementation truth.
- Prompt 29: story bible, timeline and continuity.
- Prompt 30: mission authoring format and validator.
- Prompt 31: district content contract and world simulation LOD.
- Prompt 32: NPC schedules, crowd behaviour and persistent actors.
- Prompt 33: activities and emergency/service mission families.
- Prompt 34: economy, rewards and progression balance.
- Prompt 35: complete UI, onboarding and localization.
- Prompt 36: browser security, storage and recovery.
- Prompt 37: asset manifest and production art validation.
- Prompt 38: audio, radio and cinematic pipeline.
- Prompt 39: playtest, accessibility and balance verification.
- Prompt 40: performance, production hosting and release candidate.

## 35. V3 definition of done

A feature or content item is accepted only when it has a player-facing purpose, working implementation, correct integration, persistence rules where necessary, original or properly licensed assets, accessibility behaviour, automated coverage where practical, a reproducible browser scenario, performance evidence where relevant, cleanup/recovery paths and updated documentation.

Do not create empty modules for the architecture diagram. Implement one working vertical slice per milestone. Do not fabricate generated assets, test outcomes, FPS numbers, licenses or supported browser claims. If a model cannot create a GLB/audio binary or run Blender/build tools in its current environment, it must create a verifiable generator script or production brief and mark the binary as pending.

## 36. Updated project file map — V3

- `V3_COVERAGE_AUDIT.md` — third-pass missing-systems audit.
- `NARRATIVE_AND_MISSION_PIPELINE.md` — story bible, mission authoring and graph requirements.
- `WORLD_SIMULATION_SPEC.md` — NPC schedules, road graph, police evidence, encounters and simulation LOD.
- `BROWSER_SECURITY_ACCESSIBILITY_SPEC.md` — browser lifecycle, privacy, storage, security and accessibility.
- `CONTENT_AUTHORING_KIT.md` — district, vehicle, NPC, mission, activity, localization and test templates.
- `TEST_AND_RELEASE_MATRIX_V3.md` — test layers, scenarios and release gates.
- `NEMOTRON_PROMPT_PACK_V3.md` — prompts 28–42.
- `public/assets/asset-manifest.json` — current visual asset integrity manifest.
- `public/assets/world-systems-architecture-v3.svg` — planned architecture diagram.
- `tools/validate_project_assets.py` — standard-library asset manifest/hash/SVG validator.

## 37. Final scope reminder

V3 closes major specification and production-process gaps, but it does not make the full game implemented. The source remains build 0.1 until the features are developed, tested and recorded in `BUILD_STATUS.md`. The objective is a polished, original open-world game with comparable genre breadth—not a copy of another game's protected expression and not a giant unoptimized world that only works in screenshots.

## 38. Achievements, input devices and display compatibility

See [`ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md`](./ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md). Add local-only achievements and challenge records with stable event IDs, one-time unlocks, migration-safe progress and accessible notifications. Support keyboard/mouse and properly tested controllers with hot-plug, prompt switching, dead-zone calibration, sensitivity/response curves and optional vibration. Handle 16:9, 16:10, ultrawide, fullscreen/pointer-lock denial, browser zoom, resize, device-pixel ratio and high-refresh displays. Fixed-step simulation must remain independent of 60–240 Hz rendering. Mobile is a separately tested tier; do not imply parity without working touch controls and actual device tests.

## 39. CI, content validation and scope governance

See [`CI_AND_CONTENT_VALIDATION.md`](./CI_AND_CONTENT_VALIDATION.md) for a truthful continuous-integration plan. Generate a real npm lockfile only after successful npm installation; never hand-write package integrity data. CI should separately report syntax, unit/integration tests, asset validation, content validation, production build and browser tests when those tools/suites exist. A green build is not a substitute for WebGL, accessibility, performance or human playtesting.

See [`FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md`](./FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md) to keep the target achievable. Online multiplayer/co-op, cloud accounts/saves, online leaderboards, UGC/mod downloads, VR/AR, live-service operations, paid currency and ads remain excluded or deferred. Any scope addition requires a value, dependency, cost, performance, accessibility, save migration and test assessment.

## 40. V3.1 additional prompt sequence

Continue after Prompt 40 using [`NEMOTRON_PROMPT_PACK_V3.md`](./NEMOTRON_PROMPT_PACK_V3.md):

- Prompt 41 — achievements, controller calibration and display compatibility.
- Prompt 42 — CI, content validation and scope lock.

## 41. Additional V3.1 source documents

- [`ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md`](./ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md) — local achievements, input-device handling, display layouts and refresh-rate rules.
- [`CI_AND_CONTENT_VALIDATION.md`](./CI_AND_CONTENT_VALIDATION.md) — CI jobs, content validation and lockfile discipline.
- [`FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md`](./FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md) — initial product boundary and deliberately deferred systems.

## 42. Full V3 prompt and plan appendices

The full content of the supplemental specifications and prompts is included in the project root files listed above and in the project ZIP. Keep the root documents as the editable source of truth; this master document contains the consolidated decision summaries and prompt order. When changing a supplemental specification, update its link/index here and update `AGENT.md` and `README.md`.

---

# Appendix K — Full V3 coverage audit

# SOLARA BAY: AFTERGLOW — Version 3.0 Coverage Audit

**Status:** Design and production requirements only. This document does not claim the listed systems are implemented.
**Purpose:** Run a third coverage pass after V2.0. V2 broadly covered the expected open-world gameplay categories. V3 closes the remaining production, content, browser, quality, and long-term maintainability gaps.

## 1. What V3 adds

V2 describes what the game should contain. V3 also specifies how the team/AI should author, validate, balance, test, ship, and maintain that content. This distinction prevents a common failure: a large feature list with no reliable way to produce finished missions, districts, NPC routines, assets, localization, or regression tests.

The project remains an original, single-player, local-first browser game. Do not copy protected expressive elements from GTA Vice City or another game. Do not add multiplayer, accounts, telemetry, online leaderboards, paid boosts, loot boxes, ads, or cloud dependency to the initial release.

## 2. Additional systems and requirements

### 2.1 Story world bible and narrative continuity

Add a controlled narrative source of truth containing: setting history; timeline; district histories; organizations/factions; character biographies; goals, flaws and relationships; character voice/style rules; major story beats; mission chronology; location continuity; and an explicit list of facts that must never contradict. Every character needs a function in the story and a distinct voice. Avoid disposable exposition characters and unmotivated betrayals.

Track story state with named flags and typed variables. Define when characters know a fact, when the player learns it, and which missions can change it. Story state must remain coherent after mission replay, chapter reload, arrest, death, or save migration.

### 2.2 Mission authoring, validation and recovery

Create a mission data format and reusable authoring template. Support objective dependencies, optional objectives, timers, checkpoint rules, mission areas, NPC/vehicle requirements, fail conditions, retries, skip/replay policy, reward-once IDs, story flags and cleanup actions. Add a mission validator that detects missing references, unreachable objectives, circular dependencies, impossible prerequisites, duplicate rewards, absent failure/recovery paths and unowned world entities.

Every mission must be playable from a clean save and from its intended chapter state. Every failure path must recover the player to a known valid state. No mission may leave permanent police heat, locked doors, missing vehicles, disabled controls, orphaned NPCs or inaccessible collectibles.

### 2.3 District and landmark authoring

Each district needs a purpose, visual identity, street hierarchy, landmark silhouette, day/night identity, ambient sound, population profile, faction influence, service locations, mission utility, traversal options, safe locations, emergency access, and a documented performance budget. Districts need more than a palette swap. Landmarks must be visible and useful for navigation.

Define a district content-density target by playtest, not arbitrary object counts. Ensure the city has meaningful route variety: coastal roads, narrow streets, arterials, alleys, bridges, service roads, pedestrian routes and water connections where appropriate.

### 2.4 NPC routines and social simulation

Specify schedules by role and time window; home/work/leisure anchors; daily route; personal space; sight/hearing perception; contextual reactions; conversation/bark pools; panic and recovery; faction affiliation; remembered local events; and despawn/persistence rules. NPCs outside the active simulation bubble must use cheap abstract state, not full animation and pathfinding.

Add crowd safety rules: avoid blocking critical roads/doors; recover stuck agents; prevent crowd pile-ups; ensure mission actors have reserved priority and cannot be replaced by ambient population culling. Do not simulate every NPC at full fidelity simultaneously.

### 2.5 Activity catalogue and emergency/service loops

Create original, named activity families rather than a few generic repeatable markers. Candidate families: taxi/passenger service; courier and timed delivery; emergency medical response; fire response; citizen-protection/pursuit; street and off-road racing; checkpoint trials; precision driving; boat races; stunt routes; photography/discovery; scavenger hunts; business supply and protection; faction challenges; and venue mini-games. Each must have unique rules, progression, rewards, fail/retry behaviour and a reason to revisit. Avoid copying branded or mission-specific activities from other games.

Emergency-response activities must use a fictional, respectful tone. Do not reward graphic harm. Provide clear routing, arrival criteria, timers that do not depend on frame rate, and a fair recovery system.

### 2.6 Progression, economy and reward balancing

Create a tunable economy sheet with sources/sinks, typical mission reward ranges, repair costs, property prices, service fees, vehicle purchase/upgrade costs, consumable prices, and progression unlock pacing. Prevent reward duplication from mission replay, save reload, disconnect/tab suspension, retry, or malformed saves. Keep a ledger of transactions and reason codes.

Build a reward budget for the whole campaign. The player should have useful choices without being forced into repetitive grinding. Do not gate the main story behind arbitrary grind. Test both low-spend and high-spend play styles, and make failure consequences recoverable.

### 2.7 Tutorial, onboarding and discoverability

Create a short, skippable, replayable onboarding sequence teaching movement, camera, interaction, vehicle entry/exit, map/navigation, mission start, wanted response, pause/settings and saving. Teach through safe play, not walls of text. Add contextual hints with cooldowns and a setting to disable them. New systems must have a discoverable first-use explanation and clear controls.

### 2.8 Full UI/UX information architecture

Specify every screen and state: boot/loading/error, title, new/continue, profile/save selection (local slots only), settings, pause, map, phone, mission briefing, objective tracker, world interaction prompts, shop, garage, property/business management, wardrobe, inventory/equipment, activity results, collectibles, stats, credits and accessibility. Include empty/loading/error/disabled/confirmation states, mouse/controller navigation, focus order, back-stack rules, and input capture/release. No decorative dead controls.

### 2.9 Audio direction and adaptive soundscape

Define an audio asset register and mixing plan for ambience, district loops, weather, interiors, footsteps, surfaces, vehicles, UI, combat, mission stingers, radio, dialogue and accessibility cues. Use original music and recordings or properly licensed assets only. Radio stations need unique identity, transitions, talk segments if authored, track metadata, and a no-music mode. Add distance attenuation, panning, occlusion/low-pass approximations, interior/exterior transitions, ducking, voice priority and a master limiter. Test audio gesture restrictions and device changes.

### 2.10 Localization and text production

Create a string-key workflow with source language, translation status, context, character voice, gender/plural rules, text length notes and fallback. Ensure all visible text avoids hard-coded strings in gameplay code. Test long strings, missing glyphs, font fallback, subtitles, date/number formats and language changes. Include Urdu and Arabic readiness as a design requirement only if the font/RTL QA can be completed; implement true bidirectional layout and shaping rather than merely right-aligning text. Never auto-translate story text without human review.

### 2.11 Deeper accessibility and player comfort

Beyond basic remapping/subtitles, cover full keyboard navigation; focus visibility; scalable text and HUD; high-contrast UI; colour-independent markers; colour-vision palettes; motion reduction; camera shake and FOV controls; hold/toggle alternatives; aim assist; driving assists; subtitle background/speaker labels; separate volume sliders; simplified quick-time/timing alternatives; difficulty modifiers; and pausing in single-player. Accessibility controls must persist and be tested in the actual game.

### 2.12 Browser lifecycle, compatibility and security

Test Chromium, Firefox and Safari/WebKit where available, recording known limitations. Handle page refresh, visibility changes, suspended tabs, pointer lock exit, fullscreen exit, device loss, WebGL context loss, audio output changes, quota exhaustion, private browsing/storage denial, cache version mismatch, failed downloads and interrupted saves. Provide recoverable error UI and never silently erase a valid save.

Use a strict asset manifest and validate imported text/data. Avoid `eval`, `new Function`, unsafe HTML injection and untrusted remote scripts. Add an appropriate Content Security Policy for the deployed origin. Pin dependencies, review licenses, keep lockfiles, scan for known vulnerabilities before release and minimize third-party runtime dependencies. Local save data is untrusted input: validate schema, ranges, array sizes, IDs and references before applying it.

### 2.13 Save portability and recovery

Implement multiple local save slots, autosave, manual save, rotating backup, atomic write or recoverable two-phase write, schema migration, export, import preview, validation, restore point and delete confirmation. Show last-save time and storage warning. Never overwrite the last known-good save with an invalid imported save. Test quota-full and browser-data-cleared messaging. Save deterministic world seed and stable player-owned/world-state identifiers.

### 2.14 Tooling and content pipeline

Provide developer-only overlays for collision, navmesh, AI perception, traffic lanes, mission triggers, objective dependencies, district chunk bounds, spawn points, sound emitters, LOD state, draw calls, GPU memory estimates and performance. Provide deterministic scenario launchers and an in-game issue report that exports local diagnostics only after player action. Add asset validators for GLB scale, transforms, material count, texture budget, animation names, missing references, and oversized files. Tooling must be disabled or inaccessible in release builds.

### 2.15 Playtesting and balance process

Create structured test scripts for first-time players, experienced players, keyboard/mouse, controller, low-spec hardware, accessibility modes and long sessions. Collect only voluntarily submitted playtest notes; do not add analytics or tracking. Define observation questions: Can the player find the next objective? Does driving feel controllable? Are failures understandable? Does the city feel populated without overwhelming the frame budget? Are rewards satisfying? Can the player recover from mistakes?

### 2.16 Release engineering and deployment

Create reproducible builds; lock dependencies; validate public asset paths and case sensitivity; test clean install and refresh; configure compressed assets and cache headers; version the service worker if used; test hosting under a non-root base path; create a rollback-ready release artifact; include credits/licenses; provide keyboard/controller instructions; and publish a known-issues page. Never say a release is stable until a clean production build and browser/device test matrix pass.

### 2.17 Content integrity and originality audit

Before release, review names, logos, maps, character silhouettes, vehicle silhouettes, mission premises, dialogue, music, radio format, UI, fonts, textures and promotional artwork for accidental similarity or unlicensed reuse. Track provenance for every nontrivial asset. Do not imitate exact GTA map geography, named characters, plot beats, mission sequences, vehicle models, radio stations, logos or distinctive interface elements.

### 2.18 First-session and completion journey

Define the player's first 10 minutes, first hour, first chapter, midgame, endgame and post-story free roam. Ensure there are short, medium and long activities. Define what remains after the main story, which properties/activities remain available, and how mission replay avoids duplicating permanent unlocks. Add a clear completion tracker with optional completion goals, not hidden requirements that block story progress.

## 3. Activity acceptance template

Every activity must answer: What fantasy does it deliver? Where does it begin? What are the controls? What is the goal? How does the player fail? Can it be retried? What persists? What reward is granted exactly once? What NPC/vehicle/props are spawned? How are they cleaned up? How does difficulty scale? What accessibility settings apply? What can go wrong? What tests prove completion?

## 4. New release-blocking acceptance gates

- [ ] Clean first-time load and tutorial complete without instructions from a developer.
- [ ] Story facts and character states remain consistent across mission retries and save/load.
- [ ] Every mission and activity has validated references, a failure path and cleanup.
- [ ] Main story cannot be permanently blocked by money, a lost vehicle, police state or a missing NPC.
- [ ] Every reward is granted exactly once and the economy ledger reconciles.
- [ ] NPC and traffic density adapt to hardware without breaking mission actors.
- [ ] Localization has no missing keys or clipped critical text in supported languages.
- [ ] Accessibility settings work in real gameplay, not only in menus.
- [ ] Export/import rejects malformed saves and preserves the previous valid save.
- [ ] Browser suspension, refresh, storage denial and WebGL loss show recoverable states.
- [ ] Clean production build works from a fresh install and on the intended static host.
- [ ] All third-party dependencies and assets have recorded licenses/provenance.
- [ ] Originality review finds no copied protected expressive content.
- [ ] Playtesters can explain the objective, controls, failure and recovery without coaching.
- [ ] 30–60 minute soak test shows no unbounded memory growth or progression corruption.

## 5. Explicitly out of scope unless separately approved

Multiplayer/co-op, server-hosted worlds, user accounts, cloud saves, live-service events, online economies, competitive leaderboards, player-to-player trading, mod downloads, in-game purchases, paid currencies, ads, telemetry, always-online DRM and generative-AI runtime content. Each would add major engineering, privacy, security, moderation and operational requirements and must not be silently introduced.

## 6. Status vocabulary

Use only: **Not started**, **In design**, **In progress**, **Implemented — unverified**, **Verified on stated test setup**, **Blocked**, or **Deferred**. “Complete” is reserved for features with evidence, acceptance tests and documented limitations.

## 2.19 Achievements, records and challenge progression

Add a local-only achievement and challenge system with stable IDs, unlock predicates, progress events, one-time rewards, save migration, localized descriptions and accessible notifications. Keep lifetime records distinct from current-save data when useful. No online leaderboards or accounts are required. See `ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md`.

## 2.20 Input-device, display and refresh-rate compatibility

Add controller hot-plug, correct prompt switching, dead-zone calibration, response curves, optional vibration, focus-loss recovery, ultrawide/16:10 HUD safe areas, fullscreen/pointer-lock denial paths, resize/zoom handling and fixed-step simulation across high-refresh displays. Define mobile as an explicit separately tested tier instead of implying full support. See `ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md`.

## 2.21 CI and automated content validation

Add a truthful CI pipeline for clean dependency installation, syntax, unit/integration tests, asset manifest, content references, production build and browser tests when the harness exists. Commit a real lockfile generated by npm; never hand-author fake integrity fields. A green CI build is not a substitute for GPU/browser testing. See `CI_AND_CONTENT_VALIDATION.md`.

## 2.22 Scope governance

Define initial-release exclusions and a scope-change review so the project does not grow without limit. Multiplayer, cloud accounts, online leaderboards, UGC/mod downloads, VR, live-service systems, paid currency and ads remain excluded or deferred. Quality and reliable connectivity matter more than raw content count. See `FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md`.

---

# Appendix L — Full narrative and mission pipeline

# Narrative, Mission and World-Content Pipeline

## 1. Purpose

This document establishes the authoring rules for Solara Bay's original story, characters, dialogue, campaign missions, side activities and district content. It is a production specification, not an assertion that campaign content already exists.

## 2. Narrative bible requirements

Maintain one canonical source with:

- Logline, themes, tone boundaries and target player fantasy.
- Timeline with chapter dates/seasons and travel-time assumptions.
- City history and district histories.
- Faction profiles: purpose, resources, territory, leadership, public face, rivals and internal conflict.
- Character sheets: role, age range, visual cues, personality, motivation, fear, relationships, speech patterns, knowledge boundaries, arc and availability by chapter.
- Relationship graph and story-state transition rules.
- A continuity ledger for names, places, vehicles, institutions and events.
- Originality checklist: avoid borrowed character archetype combinations, protected names, specific plot beats or recognizable dialogue.

Every major character must have: a reason to be in the story, an independent motivation, a useful relationship with the player or city, an arc, a voice guide and a final state. Avoid characters who exist only to deliver a mission marker.

## 3. Campaign structure

Plan a campaign with a clear beginning, escalation, midpoint reversal, climax and resolution. Use 4–6 chapters as an initial planning range; adjust only after narrative pacing review. Each chapter must define:

1. Player state and unlocked systems at chapter start.
2. Story goals and antagonist/faction pressures.
3. Main mission chain and optional branch points.
4. Key character appearances and relationship changes.
5. Districts introduced or changed.
6. Unlocks and economy effects.
7. Chapter-ending state and transition.

Story-critical content must not rely on a random event spawning at the right time. Branching choices should be limited to states the team can actually author, test and preserve.

## 4. Mission design brief

Every main mission brief contains:

- Unique ID and title; chapter; recommended player progress.
- One-sentence fantasy and narrative purpose.
- Start location and start conditions.
- Cast and required NPC/vehicle/prop references.
- Objective graph with mandatory, optional and hidden objectives.
- Route and district requirements.
- Dialogue/cinematic beats and subtitle keys.
- Gameplay systems used and tutorial goals, if any.
- Failure conditions and readable failure explanations.
- Checkpoint, retry, skip and replay rules.
- Reward table, one-time reward key and story flags.
- Cleanup contract for spawned actors, vehicles, temporary doors, police heat and mission areas.
- Accessibility support and difficulty tuning.
- Acceptance tests and known risks.

A mission cannot be approved if its objective graph has unreachable nodes, a softlock state, a duplicate reward path, or a required asset without an owner.

## 5. Objective graph model

Represent a mission as a directed graph of explicit nodes. Node types may include: `enter_area`, `interact`, `talk`, `reach_location`, `drive_vehicle`, `deliver`, `protect_actor`, `escape_search`, `collect`, `race_checkpoint`, `survive_encounter`, `wait_for_event`, `branch`, `checkpoint`, `complete`, and `fail`. Keep node types finite and testable. Define timeout, cancellation and cleanup semantics for each type.

Example schema (illustrative data contract; not wired into the prototype):

```json
{
  "id": "sb_mission_marina_relay_02",
  "titleKey": "mission.marinaRelay02.title",
  "chapter": "chapter_01",
  "start": { "districtId": "harbor_south", "triggerId": "contact_marina_01" },
  "nodes": [
    { "id": "brief", "type": "talk", "actorId": "npc_contact_01", "next": ["collect_package"] },
    { "id": "collect_package", "type": "interact", "targetId": "prop_case_01", "next": ["deliver_package"] },
    { "id": "deliver_package", "type": "reach_location", "targetId": "marker_safehouse_02", "next": ["complete"] },
    { "id": "complete", "type": "complete", "rewardOnceId": "reward_marina_relay_02" }
  ],
  "failure": { "policy": "retry_from_checkpoint", "cleanupProfile": "mission_default" },
  "rewards": [{ "type": "cash", "amount": 450, "onceId": "reward_marina_relay_02" }],
  "storyFlagsOnComplete": ["chapter_01.marina_contact_trusted"]
}
```

Do not use the example as an actual mission until the referenced data assets exist. Validators must reject missing IDs and invalid graph references.

## 6. Dialogue and cinematic workflow

- Store dialogue as localized string keys with speaker, emotion, delivery direction and timing metadata.
- Keep subtitles synchronized to actual audio duration; do not infer timing from character count alone.
- Provide subtitle size, background opacity, speaker labels and dialogue volume.
- Support skippable cinematics, safe skip points and a recap/log where story comprehension requires it.
- Do not force long non-interactive scenes before a difficult repeated mission.
- Use camera shot lists with framing, subject, duration, transition and fallback camera.
- If voice acting is not available, use a clearly designed text/subtitle system; do not label synthetic placeholder sounds as recorded voice acting.

## 7. Side activity design families

Create distinct original variants of: passenger/courier work, emergency response, precision driving, street and boat racing, off-road trials, stunt routes, discovery photography, collectible hunts, business supply, faction challenges, venue competitions and timed city events. Each activity has a short/medium/long duration target, replay logic, reward-once policy, scaling rules and cleanup profile.

## 8. Authoring and validation workflow

1. Write a one-page pitch and player fantasy.
2. Review story continuity and district fit.
3. Define objective graph and all references.
4. Run static mission validation.
5. Prototype greybox with debug triggers.
6. Play the mission from clean and chapter-start saves.
7. Test every fail/retry/skip/replay path.
8. Add final art/audio only after the gameplay is fun and stable.
9. Run accessibility, localization and performance checks.
10. Lock the content version and add a regression test.

## 9. Quality bar

A mission is not shippable if players cannot tell what to do, if failure feels arbitrary, if NPCs/vehicles remain stuck after completion, if rewards can be duplicated, if the story contradicts itself, if subtitles are unreadable, or if the mission only works when started from one exact developer save.

---

# Appendix M — Full world simulation specification

# World Simulation and Interaction Specification

## 1. Simulation layers

Use different simulation fidelity levels. Do not run a full city simulation for every entity.

- **Near/player bubble:** full movement, collision, animation, perception, avoidance, combat and interaction for relevant actors.
- **District bubble:** simplified traffic routes, NPC schedule transitions, business state, faction presence and event summaries.
- **Distant world:** deterministic schedule/state data only. No per-frame animation, physics or pathfinding.
- **Persistent records:** player-owned vehicles, mission actors, businesses, story-critical props and authored world changes are stored independently of active scene objects.

## 2. Time and schedule model

Use a game-world clock distinct from browser wall time. Define minutes per real minute, time pause rules, mission-time overrides and save/load restoration. Each schedule is a data asset with weekday/daypart, role, anchor locations, travel windows and fallback behaviour. Mission scripts may temporarily override schedule but must restore or intentionally update it on completion.

The game must not advance mission timers while paused, suspended or while a blocking asset load stalls the simulation. Timers use simulation time, not raw frame delta.

## 3. NPC state model

Suggested explicit states: `idle`, `commuting`, `working`, `socializing`, `shopping`, `walking`, `driving`, `investigating`, `fleeing`, `calling_for_help`, `hiding`, `hostile`, `injured`, `mission_controlled`, `despawning`, `recovering`. State transitions are event-driven and bounded. Each agent has a role, schedule, home/work/leisure anchors, movement profile, perception profile, voice set, affiliation, persistence level and simulation LOD policy.

Mission-critical actors are reserved and excluded from ambient population culling. If a mission actor is missing or stuck, use a documented recovery path and notify the mission state machine.

## 4. Traffic and road graph

Every drivable road segment requires a stable ID, direction, lane metadata, speed profile, intersection links, turn restrictions and supported vehicle classes. Intersections require priority rules and traffic signal phases. Add route validation for unreachable districts, one-way traps, disconnected road islands and emergency/service access. Traffic must handle lane closure, blocked roads, despawn distance, collision recovery and spawn fairness. Never spawn a vehicle in the player's immediate visible space.

Pedestrian navigation uses sidewalks/crossings, accessible paths and safe separation from vehicle lanes. Crowd density is a tunable budget and can be reduced independently of mission actor quality.

## 5. Witness and police information model

Crime events generate evidence with location, timestamp, visibility, description confidence and report state. Witnesses have line-of-sight and hearing limits; information may be incomplete or delayed. Police operate from the latest known evidence, not direct player coordinates. Search areas should be explainable and decaying. Police spawning uses off-camera, road-valid spawn points within a bounded response radius.

## 6. World event lifecycle

Every random encounter or ambient event needs: eligibility rules, district/time/weather tags, cooldown, concurrency cap, required actors/props, activation radius, success/failure/expiry, reward, cleanup and save behaviour. Avoid spawning multiple copies of the same encounter. Story missions take priority over ambient events. Encounters must not block the only road or door needed by the player.

## 7. Interactable objects

Use a common interaction contract: stable ID; interaction type; range; line-of-sight requirement; input hint; priority; conditions; action; animation/audio feedback; cooldown; persistence; cancellation; and error response. Interaction selection should be deterministic when several targets overlap. Support keyboard, mouse and controller prompts. Never have world interactions depend on reading UI text.

## 8. Destruction and damage

Use authored damage states for selected objects only. Every destructible prop requires intact/damaged/destroyed variants or a validated procedural state, collision update, debris budget, sound, cleanup timer, persistence rule and mission safety review. Do not promise city-wide physics destruction. Mission-critical buildings and route supports cannot be destroyed in a way that blocks progression.

## 9. Water and terrain interactions

Specify shoreline collision, boat spawn/recovery, water depth, swimming zones, drowning recovery, docks, ramps, bridge clearance and water navigation. Boat controls differ from land vehicles. Aircraft only ship if flight controls, takeoff/landing areas, collision, camera and performance are verified. If flight cannot be made robust at city scale, defer aircraft rather than shipping broken flight.

## 10. City ambience and services

Each district has ambient sound layers, light profile, traffic mix, NPC roles, weather response, emergency access and service availability. Time-of-day changes business availability, pedestrian density and traffic pattern without making required missions impossible.

## 11. Determinism and bug reproduction

Provide deterministic random seeds for world generation, traffic tests and encounter tests. A bug report should be reproducible from build ID, seed, save snapshot (with consent), scenario name and steps. Do not rely on wall-clock randomness for mission-critical logic.

## 12. Performance and correctness rules

- Cap the number of full-fidelity agents and effects using measured budgets.
- Use spatial queries for perception, interaction and collision candidate selection.
- Use fixed-step simulation for physics and deterministic timers.
- Do not mutate scene graph or allocate large arrays every frame without profiling.
- Clean up all temporary objects, listeners, geometry, materials, textures and audio nodes.
- Maintain a mission-actor priority channel.
- Ensure all systems recover after tab suspension and save/load.

## 13. Required automated scenarios

1. NPC commutes between home and work across day transition.
2. NPC flees after an observable event and reports only when line of sight/hearing permits.
3. Police investigates last known location and can lose the player.
4. Traffic routes across every district and recovers from a blocked lane.
5. An ambient encounter expires and cleans every spawned entity.
6. Mission-controlled actor is not culled by crowd LOD.
7. A vehicle is parked, persisted, retrieved and impounded without duplication.
8. A world event does not block a mission gate or safehouse entrance.
9. Player swims, boards a boat and returns to a safe dock without softlock.
10. World time pauses and resumes correctly through pause, tab suspension and reload.

---

# Appendix N — Full browser security, privacy and accessibility specification

# Browser, Security, Privacy and Accessibility Specification

## 1. Browser support policy

Desktop Chromium is the first target. Firefox and Safari/WebKit are supported only after actual testing. Record exact browser version, operating system, GPU, driver, input devices and test result. Do not claim universal browser compatibility based on one browser.

WebGL 2 is the baseline renderer requirement for the current implementation. Provide capability detection and a helpful unsupported-device screen. WebGPU may be evaluated as an optional future renderer, but it must not be required for the initial game or silently replace the tested WebGL path.

## 2. Browser lifecycle states

Handle: initial load; asset progress; missing/corrupt asset; offline reload; page visibility hidden; tab suspended; window resize; fullscreen transition; pointer lock lost; controller disconnected; audio device changed; storage unavailable; storage quota reached; WebGL context lost/restored; browser refresh during save; and fatal renderer failure.

On tab hide, pause simulation and audio, preserve a safe checkpoint if appropriate, and reset frame delta on resume. Never simulate a large physics jump after a suspended tab returns.

## 3. Asset and dependency security

- Pin exact dependency versions and commit the package lockfile.
- Review dependency licenses and known vulnerabilities before release.
- Keep runtime dependencies minimal.
- Do not load executable code from untrusted remote sources.
- Do not use `eval`, `new Function`, or unsafe string-to-code patterns.
- Render player-authored or imported text as text, not raw HTML.
- Validate asset manifests, filenames, MIME expectations and size limits.
- Use a Content Security Policy appropriate to the actual deployment origin and build output.
- Validate save/import payloads before any state mutation.
- Bound array lengths, strings, numeric ranges and object graph depth in imported data.

## 4. Privacy rules

The initial game is local-first and single-player. No account, analytics, trackers, ads, remote profile, online leaderboard or network gameplay service is required. Do not add telemetry silently. A player-invoked diagnostics export may include build/browser/GPU error details, but must preview what is included and require explicit export. Do not include personal files or browser identifiers.

Explain that browser storage may be cleared by the user, browser cleanup, private mode or device policy. Provide manual export/import and clear save deletion confirmation. Never transmit save data.

## 5. Storage and save recovery

Use versioned IndexedDB records for full saves. Use atomic/transactional writes or a rotating backup strategy. Validate a save in a temporary object before replacing live state. Keep at least one known-good backup. Import must show slot, version, playtime and summary before commit. Reject malformed saves without damaging current slots. Handle quota errors with a clear message and suggest exporting/deleting an old slot; never silently drop progress.

## 6. Accessibility baseline

- Complete keyboard operation for menus and gameplay where controls permit.
- Controller navigation with visible focus and consistent back/cancel behaviour.
- Rebindable controls and hold/toggle alternatives.
- Adjustable subtitle size, background, speaker labels and dialogue volume.
- Independent master/music/ambience/effects/voice sliders.
- UI scale, text size, high contrast and colour-vision-friendly palette.
- Important map/objective information must not rely on colour alone.
- Reduced camera shake, motion blur, flashing, bloom and screen distortion.
- Camera sensitivity, invert axis and FOV controls where safe.
- Driving and aiming assists that can be adjusted independently.
- Pause single-player simulation at any time outside explicitly defined non-pausable transitions; those transitions should be rare and communicated.
- No rapid flashing patterns; respect reduced-motion settings.

## 7. Localization and right-to-left support

Use string keys and locale bundles. Do not concatenate translated sentence fragments. Support plural and gender/context notes. Provide fallback fonts with verified glyph coverage. If adding Urdu/Arabic, implement shaping and bidirectional text through a verified library/strategy, test mixed Latin/digits/punctuation, and test menu navigation and subtitles. Do not claim RTL support from CSS `text-align:right` alone.

## 8. Testing matrix

For each supported browser/device tier, test clean boot, new game, movement, driving, controller connect/disconnect, pointer lock exit, fullscreen, pause/resume, tab suspend/resume, save/load, import/export, storage quota, offline reload after initial cache, resize, WebGL context loss if testable, audio output and one complete mission. Record failures; do not silently drop support.

## 9. Release-blocking checks

No release if: saves can be overwritten by malformed data; an untrusted string can execute as HTML/script; user data is transmitted without clear opt-in; a core control is unreachable; focus is invisible; subtitles cannot be read; the game loses progress on ordinary refresh; or the production build has unresolved asset paths.

---

# Appendix O — Full content authoring kit

# Solara Bay Content Authoring Kit

These templates are authoring contracts. They are not live game content until assets, references, validators and tests exist.

## 1. District template

```yaml
id: district_unique_id
nameKey: district.name.key
identity:
  visualTheme: original description
  narrativeRole: why this district matters
  landmarkIds: []
  ambienceProfileId: ambience_id
world:
  bounds: [minX, minZ, maxX, maxZ]
  chunkIds: []
  roadGraphId: road_graph_id
  pedestrianGraphId: pedestrian_graph_id
  waterConnections: []
services:
  safehouseIds: []
  garageIds: []
  shops: []
  emergencyAccessPoints: []
simulation:
  pedestrianProfileId: profile_id
  trafficProfileId: profile_id
  factionPresence: []
  dayNightOverrides: []
content:
  missionStartIds: []
  activityIds: []
  encounterPoolIds: []
quality:
  targetDensity: measured target, not a guessed number
  requiredRoutes: []
  performanceScenarioId: scenario_id
  knownRisks: []
```

## 2. Vehicle template

```yaml
id: vehicle_unique_id
nameKey: vehicle.name.key
class: compact|sedan|utility|performance|motorcycle|truck|bus|emergency|boat|aircraft
asset:
  model: /assets/vehicles/model.glb
  collision: /assets/vehicles/model_collision.glb
  lods: []
  audioProfileId: audio_profile_id
physics:
  mass: measured_value
  dimensions: [width, height, length]
  centerOfMass: [x, y, z]
  accelerationCurve: []
  steering: {}
  braking: {}
  suspension: {}
  gripProfiles: []
gameplay:
  seats: []
  enterExitPoints: []
  health: {}
  damageStates: []
  repairCost: 0
  purchasePrice: 0
  storageClass: garage_class
validation:
  spawnScenarioId: scenario_id
  handlingScenarioId: scenario_id
  collisionScenarioId: scenario_id
  saveRestoreScenarioId: scenario_id
```

## 3. NPC template

```yaml
id: npc_unique_id
nameKey: npc.name.key
role: civilian|service|faction|mission|police|emergency
characterAssetId: rig_id
scheduleId: schedule_id
movementProfileId: movement_id
perceptionProfileId: perception_id
voiceSetId: voice_id
factionId: null
persistence: ambient|district|mission|story
behaviour:
  defaultState: idle
  allowedStates: []
  fallbackState: recover
missionRules:
  reservedBy: []
  canBeCulled: true
  recoveryRuleId: rule_id
```

## 4. Mission template

```yaml
id: mission_unique_id
titleKey: mission.title.key
chapterId: chapter_id
districtId: district_id
pitch: one sentence
start:
  triggerId: trigger_id
  prerequisites: []
actors: []
vehicles: []
props: []
objectives: []
branches: []
failures: []
checkpoints: []
rewards:
  - onceId: unique_reward_id
    type: cash|unlock|item|property|story_flag
    amount: 0
storyFlagsOnComplete: []
cleanupProfileId: cleanup_id
subtitleKeys: []
accessibility:
  aimAssistCompatible: true
  timingAlternative: null
acceptanceScenarioIds: []
```

## 5. Activity template

```yaml
id: activity_unique_id
nameKey: activity.name.key
activityFamily: service|race|stunt|discovery|business|venue|faction
districtId: district_id
entryTriggerId: trigger_id
rules: {}
scoring: {}
difficultyProfiles: []
retryPolicy: {}
rewardOnceIds: []
cleanupProfileId: cleanup_id
acceptanceScenarioIds: []
```

## 6. Asset manifest template

```json
{
  "assetId": "asset_unique_id",
  "path": "public/assets/path/to/asset.glb",
  "kind": "model|texture|audio|image|font|svg|data",
  "source": "original|licensed|generated_from_original_source",
  "creator": "creator_or_tool_record",
  "license": "license_identifier_or_internal_original",
  "creditRequired": false,
  "fileBytes": 0,
  "contentHash": "sha256_when_computed",
  "dependencies": [],
  "runtimeTargets": ["webgl2"],
  "validationStatus": "not_checked|passed|failed",
  "notes": ""
}
```

Do not fill `contentHash`, file size or validation status with invented values. A build tool must calculate them.

## 7. Localization string record

```json
{
  "key": "mission.harbor_relay.objective_01",
  "sourceLocale": "en",
  "sourceText": "Reach the marina gate.",
  "context": "Short HUD objective; imperative; avoid abbreviations.",
  "speaker": null,
  "maxRecommendedCharacters": 48,
  "translations": {},
  "reviewStatus": "source_reviewed"
}
```

## 8. Playtest scenario template

```yaml
id: scenario_unique_id
build: commit_or_build_hash
platform:
  os: exact_os
  browser: exact_browser_version
  gpu: exact_gpu
  resolution: width_x_height
input: keyboard_mouse|controller
saveSeed: deterministic_seed_or_test_save
steps: []
expected: []
actual: []
result: not_run|pass|fail|blocked
metrics:
  medianFrameMs: null
  p95FrameMs: null
  p99FrameMs: null
  memoryBefore: null
  memoryAfter: null
artifacts: []
notes: []
```

## 9. Validator requirements

Create scripts/tests that verify:

- Unique IDs and valid references across all content data.
- No missing localization keys.
- Mission graph reachability and no unintended cycles.
- Every mission has at least one completion and one safe failure/recovery path.
- Reward IDs are unique and reward-once keys are stable.
- Asset manifest paths exist and hashes match when generated.
- GLB bounds, scale, named animations, material and texture budgets.
- No missing textures/audio/fonts in production output.
- All activity spawns have cleanup profiles.
- District routes connect and emergency access is valid.
- Story flags referenced by content are declared.

## 10. Content review rule

A data file passing schema validation does not mean content is fun, coherent, balanced, accessible or visually finished. All authored content still requires human review and playable acceptance testing.

---

# Appendix P — Full test and release matrix

# Test and Release Matrix — V3

## 1. Test layers

| Layer | What it proves | Evidence |
|---|---|---|
| Static checks | Syntax, type/schema, references, licenses, asset existence | Command output and report |
| Unit tests | Pure logic: economy, timers, wanted state, save validation, objective transitions | Test report |
| Integration tests | Interactions between systems, such as mission + police + save | Reproducible scenario result |
| Browser tests | Actual player flow and DOM/WebGL lifecycle | Browser/version, steps, screenshots/logs |
| Performance tests | Frame time, CPU/GPU pressure, memory stability | Hardware + p50/p95/p99 + captures |
| Playtests | Clarity, fun, challenge, onboarding and comfort | Structured observations |
| Release tests | Clean install, production build, hosted paths, offline and recovery | Release checklist |

## 2. Required scenario catalogue

### Boot and platform
- Clean first launch with empty storage.
- Unsupported WebGL 2 device path.
- Missing/corrupt asset path.
- Slow connection and partially cached assets.
- Refresh during loading and after a save.
- Pointer lock, fullscreen and audio permission transitions.

### Player and camera
- Walk, run, jump, fall, crouch, swim and recover.
- Camera collision near walls and in interiors.
- Keyboard focus loss and regain.
- Controller connect/disconnect and remapping.

### Vehicles and traffic
- Enter/exit on both sides where supported.
- Spawn, drive, reverse, brake, collide, damage and repair.
- Vehicle save/restore, garage capacity and impound recovery.
- Traffic lane change, intersection, blocked route and off-screen despawn.
- Boat boarding, dock recovery and bridge clearance.

### NPC, crime and police
- Witness sight/hearing validation.
- Report delay and partial description.
- Police search, reacquire, lose pursuit and cool down.
- No police spawn in visible player space or inside solid geometry.
- Mission actors are not culled or overwritten by ambient population.

### Mission and activities
- Start from new game and chapter save.
- Complete all objectives in normal and alternate valid order.
- Fail at each fail point, checkpoint retry, abort and restart.
- Pause, refresh and reload during safe mission states.
- Replay mission without duplicating unique rewards or story flags.
- Complete activity and verify cleanup and score persistence.

### Economy and progression
- Earn/spend, store purchase, repair, business income and vehicle purchase.
- Prevent negative balance and overflow.
- Retry/save-import cannot duplicate reward.
- Main story remains completable with low money and no optional income.

### Save and browser lifecycle
- Multiple slots, autosave, manual save and rotating backup.
- Malformed/old/future-version import.
- Storage quota full and private-mode storage failure.
- Export, delete and restore.
- Tab suspend/resume and WebGL context loss recovery.

### Accessibility and localization
- Keyboard-only menus.
- Controller-only menus.
- High contrast, colour palette, text scaling and subtitles.
- Reduced motion and separate audio mixes.
- Long translated strings, missing glyph fallback, mixed RTL/LTR if supported.

## 3. Performance scenario matrix

Record the exact machine and build. Test Low, Medium and High presets.

| Scenario | Duration | Record |
|---|---:|---|
| Title/loading | 2 min | Startup time, failed assets, peak memory |
| Quiet district | 5 min | Frame-time distribution, draw calls |
| Busy market | 5 min | NPC count, CPU simulation, p95/p99 |
| High-speed drive | 5 min | Streaming stalls, collision cost |
| Police pursuit | 5 min | AI cost, traffic density, frame time |
| Combat encounter | 5 min | Effects, animation and collision cost |
| Weather transition | 5 min | Shader and shadow cost |
| District boundary crossing | 5 min | Chunk load/evict stalls, memory |
| 30–60 min soak | 30–60 min | Memory growth, save stability, stuck actors |

A performance pass is not accepted from average FPS alone. Report p50, p95 and p99 frame time, 1% low FPS where reliable, CPU/GPU bottleneck notes, memory before/after, draw calls, triangle counts and resolution scale. Use repeatable save/seed/scenario IDs.

## 4. Release checklist

- [ ] Fresh `npm ci` succeeds from lockfile.
- [ ] `npm run build` succeeds.
- [ ] Production preview and intended static hosting path work.
- [ ] No unresolved console errors or failed asset requests.
- [ ] No test marked pass without execution evidence.
- [ ] Save migration and recovery tested.
- [ ] Accessibility and localization checks completed for claimed supported modes.
- [ ] Credits/license file is complete and checked.
- [ ] Security/dependency review recorded.
- [ ] Performance matrix recorded on declared target hardware.
- [ ] First-session and campaign playtests completed.
- [ ] Known issues and unsupported browser/device matrix published.
- [ ] Release build hash and rollback artifact archived.

## 5. Result language

Use `PASS`, `FAIL`, `BLOCKED`, or `NOT RUN` per individual test. Do not roll mixed outcomes into an overall PASS. A release may be `CANDIDATE` only when every release-blocking test is PASS or explicitly waived by the project owner with a recorded risk; no silent waivers.

## 6. Additional V3.1 scenarios

- Achievement progress unlocks once and survives migration.
- Replaying or importing a save cannot duplicate achievement rewards.
- Controller hot-plug, disconnect, dead-zone and vibration fallback.
- Prompt glyphs change when the active input device changes.
- 16:10 and 21:9 layouts keep HUD and menu content within safe areas.
- Simulation speed is consistent across high-refresh displays.
- Fullscreen and pointer lock denied paths remain usable.
- CI fails clearly for missing assets, invalid mission references and missing locale keys.
- CI reports build success separately from browser and performance verification.

---

# Appendix Q — Full V3 NVIDIA Nemotron prompt pack (prompts 28–42)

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

---

# Appendix R — Full achievements, input and display specification

# Achievements, Input Devices and Display Compatibility

## 1. Local achievements and challenge records

Add a local-only achievement/challenge layer after progression and event IDs are stable. It must not require a platform account or network connection.

- Define achievement categories: story milestones, exploration, driving mastery, activity mastery, collection, economy/property, emergency/service work and optional skill challenges.
- Each achievement has a stable ID, localized title/description, icon reference, unlock predicate, progress rule, hidden/revealed state, and reward (if any).
- Progress is updated from authoritative gameplay events, not from UI clicks or manually editable counters.
- Unlock notifications must be non-blocking, readable, accessible and suppressible.
- Mission replay, save import and duplicate events must not grant the same unique reward twice.
- Keep separate lifetime records and current-save records where useful; explain the difference.
- Do not add online leaderboards, social comparison or telemetry to the local-first release.

## 2. Input device support

### Keyboard and mouse
- Rebind all gameplay and menu actions.
- Support multiple bindings only when conflict resolution is clear.
- Detect reserved browser shortcuts and never promise that the page can override them.
- Prevent stuck movement after focus loss, pointer-lock exit or key-up events missed during tab suspension.
- Support mouse sensitivity, aim sensitivity, invert axes and optional smoothing.

### Game controllers
- Detect connection/disconnection and active device changes.
- Show a correct prompt set for the currently active device.
- Support configurable stick dead zones, response curve, sensitivity, inversion and vibration intensity/on/off.
- Provide a controller test screen showing axes/buttons and vibration test only where browser/device support exists.
- Do not assume every controller has the same layout or vibration support.
- Confirm that menu focus, back/cancel, pause and interaction remain consistent.

### Touch/mobile — explicit product boundary

Desktop keyboard/mouse is the first production target. Mobile and tablet must be classified as `not supported`, `menus only`, or `playable` for each tested device tier. Do not show pretend touch overlays unless all essential actions are reachable and tested. A future mobile milestone requires a separate touch layout, camera gestures, vehicle controls, safe-area support, on-screen accessibility and thermal/battery profiling.

## 3. Display and refresh behaviour

- Handle window resize, fullscreen, browser zoom, device-pixel ratio changes and orientation changes where relevant.
- Test 16:9, 16:10, 21:9 ultrawide and common laptop resolutions.
- Keep HUD safe margins and avoid stretching the 3D view or UI.
- Provide FOV controls within a comfortable/technically safe range; do not distort camera projections.
- Simulation must remain fixed-step and independent of 60/120/144/165/240 Hz refresh rates.
- Render interpolation must remain stable with variable refresh and dropped frames.
- Dynamic resolution must have upper and lower bounds and must not oscillate visibly.
- Fullscreen and pointer lock are optional browser permissions; the game must remain usable without them.

## 4. Save-safe achievement rules

Store achievement IDs and progress in versioned save data. Validate all IDs against the current achievement registry. Imported saves cannot unlock unknown achievements or inject arbitrary rewards. Migration must preserve known progress and safely ignore removed/retired IDs with a migration note.

## 5. Acceptance tests

1. Achievement unlocks once after the correct gameplay event.
2. Replaying a mission does not duplicate unique unlocks or rewards.
3. Progress survives reload and schema migration.
4. Controller disconnect does not leave input stuck.
5. Controller prompt icons switch when input device changes.
6. Dead-zone and sensitivity settings measurably affect input.
7. Unsupported rumble does not throw errors or block gameplay.
8. Game remains usable when pointer lock/fullscreen is denied.
9. HUD remains readable at 16:10 and ultrawide aspect ratios.
10. 60/120/144/165/240 Hz displays produce equivalent simulation speed.
11. Mobile support claims match the exact devices tested.

---

# Appendix S — Full CI and content validation plan

# Continuous Integration and Content Validation Plan

## 1. Goal

Every code/content change should receive repeatable checks before it is considered ready. CI is a quality gate, not proof that the game is fun or that WebGL works on every GPU.

## 2. Pull request checks

Recommended checks for a future GitHub Actions workflow:

1. Checkout repository and install the exact Node version declared by the project.
2. Install from a committed lockfile using `npm ci`.
3. Validate `package.json` and source JavaScript syntax.
4. Run unit tests and integration tests once those suites exist.
5. Run `python tools/validate_project_assets.py`.
6. Run content-data validators for mission graphs, localization keys, unique IDs and asset references.
7. Run `npm run build` and archive the `dist/` output.
8. Run browser smoke tests in a real browser runner after the app gains a stable test harness.
9. Upload logs/reports on failure; do not suppress or auto-ignore failures.

Do not create a workflow that claims full browser QA when it only checks syntax/build. Label each CI job accurately.

## 3. Required future repository support

- Commit a lockfile after a real dependency install succeeds.
- Add explicit scripts for `test`, `lint`, `validate:assets`, `validate:content` and `build` when the corresponding tools and tests exist.
- Keep test fixtures deterministic and independent from production saves.
- Store browser test reports and performance artifacts with the build ID.
- Use dependency and license review before adding packages.
- Protect main/release branches from merging when required checks fail.

## 4. Content validation

A content validation pass must check:

- Stable unique IDs across districts, NPCs, vehicles, items, missions, activities, factions, dialogue and achievements.
- All references resolve to existing content.
- Mission objective graphs are reachable and have safe failure/recovery/cleanup rules.
- Reward-once IDs are unique and stable.
- Story flags are declared and do not conflict with chapter prerequisites.
- Every visible string key exists in the source locale.
- Every content asset exists in the asset manifest and runtime build.
- District roads connect to expected neighbour districts and service routes.
- Mission-critical actors are protected from ambient simulation LOD/culling.
- Achievement predicates reference real gameplay event IDs.

## 5. Release automation boundary

A green CI build is not a release approval. The final release still requires actual browser tests, controller/keyboard checks, accessibility review, save recovery tests, performance profiling, originality and license review, playtesting and a known-issues report.

## 6. Current repository limitation

The current repository has exact direct dependency versions in `package.json`, but a committed npm lockfile and complete automated test suites must be generated after a successful clean dependency install. Do not hand-author fake package integrity entries. Generate the lockfile with npm and verify `npm ci` in a clean environment.

---

# Appendix T — Full scope boundary and deferred systems

# Solara Bay: Afterglow — Scope Boundary and Deferred Systems

## 1. Why this document exists

An open-world feature list can expand forever. This document distinguishes the complete initial single-player product target from optional ideas that should not derail the project. A game can be ambitious and still need a locked scope.

## 2. Initial product target

- Original single-player browser game.
- Desktop-first controls: keyboard/mouse, then tested controller support.
- Original coastal city with seven distinct planned districts.
- Main campaign and coherent post-story free roam.
- On-foot movement, vehicle classes, water traversal and aircraft only when flight is proven robust.
- Combat, stealth, inventory, health/recovery and equipment.
- Witnesses, police investigation, pursuit, escape and fair arrest/recovery.
- NPC schedules, traffic, factions and dynamic encounters with simulation LOD.
- Properties/businesses, vehicle ownership/garages, shops and balanced economy.
- Original side activities, collectibles, local achievements and completion tracking.
- Story/dialogue/cinematics/radio/audio with original or properly licensed assets.
- Multiple local saves, migrations, export/import and recovery.
- Accessibility, localization architecture and tested supported-language claims.
- Performance presets, browser lifecycle handling, QA and reproducible deployment.

## 3. Deliberately deferred or excluded

| System | Decision | Reason |
|---|---|---|
| Online multiplayer/co-op | Excluded from initial release | Requires server authority, networking, moderation, anti-cheat and separate scope |
| Persistent online world | Excluded | Conflicts with local-first/no-service requirement |
| Cloud accounts/cloud saves | Excluded | Adds privacy, security and server dependencies |
| Online leaderboards/social features | Excluded | Network/account and abuse concerns; local records are sufficient initially |
| UGC/mod downloads | Deferred | Requires sandboxing, compatibility and content-security design |
| In-game purchases/paid currency/ads | Excluded | Not needed for the product and risks damaging single-player balance |
| Procedural AI story generation at runtime | Deferred | Continuity, quality, cost and offline reliability risks |
| Fully destructible city | Excluded | Large simulation/performance cost; use selected authored destruction |
| Realistic soft-body vehicle damage | Deferred | High implementation cost; use authored damage states first |
| Universal wall-climbing/parkour | Deferred | Requires extensive animation, collision and level design |
| Full city crowd simulation | Excluded | Use bounded LOD and believable local populations |
| Every building enterable | Excluded | Prioritize curated, high-quality interiors |
| Mobile as equal target to desktop | Deferred | Requires dedicated input, performance, thermal and layout work |
| VR/AR | Excluded | Separate interaction and performance design |
| Multiplayer anti-cheat | Not applicable | No multiplayer in initial release |

## 4. Scope change process

Any proposed new system must include: player value; exact user-facing flow; dependencies; asset requirements; implementation risk; performance cost; accessibility impact; browser impact; save migration impact; test plan; and what existing work will be delayed or removed. Add it to the feature bible only after review.

## 5. Quality over count

Do not fill target counts with duplicated low-quality vehicles, NPCs, missions, collectibles or shops. Reduce quantity before reducing core quality. Ship a smaller, polished district slice before expanding the world. A complete experience is defined by reliable connected systems and satisfying play, not by the largest possible number of checklist entries.

---

# Appendix U — Original V3 planned systems architecture SVG source

File: `public/assets/world-systems-architecture-v3.svg`

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1050" viewBox="0 0 1600 1050" role="img" aria-labelledby="title desc">
  <title id="title">Solara Bay planned game systems architecture</title>
  <desc id="desc">A layered architecture diagram showing player experience, gameplay systems, world simulation, engine services, content data and quality tooling. This is a planning diagram, not proof of implementation.</desc>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101b2b"/><stop offset="1" stop-color="#1e3448"/></linearGradient>
    <linearGradient id="head" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1ca7a0"/><stop offset="1" stop-color="#4777c7"/></linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#000" flood-opacity=".24"/></filter>
    <style>
      .h{font:700 30px Arial,sans-serif;fill:#fff}.sub{font:16px Arial,sans-serif;fill:#c7d8e7}.layer{font:700 18px Arial,sans-serif;fill:#bfe8e4;letter-spacing:1px}.box{fill:#263f55;stroke:#5a7890;stroke-width:1.5;rx:13;filter:url(#shadow)}.bt{font:700 17px Arial,sans-serif;fill:#fff}.small{font:14px Arial,sans-serif;fill:#d1e0eb}.arrow{stroke:#8fd9d1;stroke-width:3;fill:none;marker-end:url(#arr)}.note{font:italic 14px Arial,sans-serif;fill:#f3c985}
    </style>
    <marker id="arr" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="#8fd9d1"/></marker>
  </defs>
  <rect width="1600" height="1050" fill="url(#bg)"/>
  <text x="70" y="65" class="h">SOLARA BAY: AFTERGLOW — PLANNED SYSTEM ARCHITECTURE</text>
  <text x="70" y="96" class="sub">Version 3.0 planning diagram · systems are targets until implemented and verified</text>

  <text x="70" y="155" class="layer">PLAYER EXPERIENCE</text>
  <g>
    <rect class="box" x="70" y="175" width="250" height="90"/><text class="bt" x="195" y="211" text-anchor="middle">Frontend &amp; HUD</text><text class="small" x="195" y="238" text-anchor="middle">Menus · map · phone · journal</text>
    <rect class="box" x="350" y="175" width="250" height="90"/><text class="bt" x="475" y="211" text-anchor="middle">Player &amp; Camera</text><text class="small" x="475" y="238" text-anchor="middle">Movement · interaction · life</text>
    <rect class="box" x="630" y="175" width="250" height="90"/><text class="bt" x="755" y="211" text-anchor="middle">Vehicles &amp; Travel</text><text class="small" x="755" y="238" text-anchor="middle">Road · water · air (gated)</text>
    <rect class="box" x="910" y="175" width="250" height="90"/><text class="bt" x="1035" y="211" text-anchor="middle">Missions &amp; Activities</text><text class="small" x="1035" y="238" text-anchor="middle">Campaign · side loops · replay</text>
    <rect class="box" x="1190" y="175" width="340" height="90"/><text class="bt" x="1360" y="211" text-anchor="middle">Progression &amp; Social Systems</text><text class="small" x="1360" y="238" text-anchor="middle">Economy · factions · properties</text>
  </g>
  <path class="arrow" d="M195 265 V310 H475 V290"/><path class="arrow" d="M475 265 V290"/><path class="arrow" d="M755 265 V290"/><path class="arrow" d="M1035 265 V290"/><path class="arrow" d="M1360 265 V310 H1035 V290"/>

  <text x="70" y="350" class="layer">GAMEPLAY SYSTEMS</text>
  <g>
    <rect class="box" x="70" y="370" width="330" height="105"/><text class="bt" x="235" y="407" text-anchor="middle">Combat &amp; Equipment</text><text class="small" x="235" y="435" text-anchor="middle">Inventory · stealth · enemy AI</text>
    <rect class="box" x="430" y="370" width="330" height="105"/><text class="bt" x="595" y="407" text-anchor="middle">Police &amp; Witnesses</text><text class="small" x="595" y="435" text-anchor="middle">Evidence · search · wanted response</text>
    <rect class="box" x="790" y="370" width="330" height="105"/><text class="bt" x="955" y="407" text-anchor="middle">Economy &amp; Ownership</text><text class="small" x="955" y="435" text-anchor="middle">Rewards · shops · garages · business</text>
    <rect class="box" x="1150" y="370" width="380" height="105"/><text class="bt" x="1340" y="407" text-anchor="middle">Story &amp; Content State</text><text class="small" x="1340" y="435" text-anchor="middle">Flags · dialogue · mission graph</text>
  </g>
  <path class="arrow" d="M235 475 V520 H595 V490"/><path class="arrow" d="M595 475 V490"/><path class="arrow" d="M955 475 V490"/><path class="arrow" d="M1340 475 V520 H955 V490"/>

  <text x="70" y="560" class="layer">WORLD SIMULATION &amp; ENGINE SERVICES</text>
  <g>
    <rect class="box" x="70" y="580" width="330" height="105"/><text class="bt" x="235" y="617" text-anchor="middle">NPC &amp; Crowd Simulation</text><text class="small" x="235" y="645" text-anchor="middle">Schedules · perception · LOD</text>
    <rect class="box" x="430" y="580" width="330" height="105"/><text class="bt" x="595" y="617" text-anchor="middle">Traffic &amp; Road Graph</text><text class="small" x="595" y="645" text-anchor="middle">Signals · routing · recovery</text>
    <rect class="box" x="790" y="580" width="330" height="105"/><text class="bt" x="955" y="617" text-anchor="middle">World &amp; Weather</text><text class="small" x="955" y="645" text-anchor="middle">Time · districts · water · events</text>
    <rect class="box" x="1150" y="580" width="380" height="105"/><text class="bt" x="1340" y="617" text-anchor="middle">Engine Core</text><text class="small" x="1340" y="645" text-anchor="middle">Fixed step · physics · streaming · audio</text>
  </g>
  <path class="arrow" d="M235 685 V730 H595 V700"/><path class="arrow" d="M595 685 V700"/><path class="arrow" d="M955 685 V700"/><path class="arrow" d="M1340 685 V730 H955 V700"/>

  <text x="70" y="770" class="layer">DATA, CONTENT, QUALITY &amp; PLATFORM</text>
  <g>
    <rect class="box" x="70" y="790" width="330" height="105"/><text class="bt" x="235" y="827" text-anchor="middle">Content &amp; Asset Data</text><text class="small" x="235" y="855" text-anchor="middle">Districts · missions · GLB · audio</text>
    <rect class="box" x="430" y="790" width="330" height="105"/><text class="bt" x="595" y="827" text-anchor="middle">Persistence &amp; Recovery</text><text class="small" x="595" y="855" text-anchor="middle">IndexedDB · migration · export</text>
    <rect class="box" x="790" y="790" width="330" height="105"/><text class="bt" x="955" y="827" text-anchor="middle">Validation &amp; Test Harness</text><text class="small" x="955" y="855" text-anchor="middle">Mission checks · scenarios · profiling</text>
    <rect class="box" x="1150" y="790" width="380" height="105"/><text class="bt" x="1340" y="827" text-anchor="middle">Browser &amp; Release</text><text class="small" x="1340" y="855" text-anchor="middle">Security · accessibility · deployment</text>
  </g>
  <path class="arrow" d="M235 790 V750 H475 V700"/><path class="arrow" d="M595 790 V750"/><path class="arrow" d="M955 790 V750"/><path class="arrow" d="M1340 790 V750 H1170 V700"/>
  <text x="70" y="960" class="note">Architecture target only. Implement incrementally; do not create empty modules for every box.</text>
  <text x="70" y="988" class="small">Source of truth: MASTER_BUILD_PLAN.md · V3 specifications · AGENT.md · BUILD_STATUS.md</text>
</svg>
```

This diagram is an editable planning visual, not a statement that every depicted module exists in the current code.

# Appendix V — Current asset manifest source

File: `public/assets/asset-manifest.json`

```json
{
  "manifestVersion": 1,
  "generatedBy": "Project asset manifest; verified by tools/validate_project_assets.py",
  "assets": [
    {
      "assetId": "gameplay_icons_svg",
      "path": "public/assets/gameplay-icons.svg",
      "kind": "svg",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 3455,
      "sha256": "47dd1882d7730a67b506dd525695aa9ff1cbfd56deab606d22f3e54395c0310b",
      "validationStatus": "passed_integrity_check",
      "notes": "Original gameplay icon symbol sheet."
    },
    {
      "assetId": "solara_bay_key_art_png",
      "path": "public/assets/solara-bay-key-art.png",
      "kind": "image",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 3146053,
      "sha256": "403427a4e99f80719192f581cca729c26f9fcb7e4113bf6524785c2ec8d440ba",
      "validationStatus": "passed_integrity_check",
      "notes": "Original concept artwork generated for Solara Bay: Afterglow."
    },
    {
      "assetId": "solara_bay_key_art_webp",
      "path": "public/assets/solara-bay-key-art.webp",
      "kind": "image",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 503572,
      "sha256": "47b4d251d7d2bc7bda8fa6eea259ddab0058136f2b03aca2415e60bd7b0c1d48",
      "validationStatus": "passed_integrity_check",
      "notes": "Optimized WebP derivative of the original Solara Bay concept artwork."
    },
    {
      "assetId": "solara_mark_svg",
      "path": "public/assets/solara-mark.svg",
      "kind": "svg",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 566,
      "sha256": "59bd29989d34a258e1fd438b047986f9f335700407a41782aba28cb25897f71c",
      "validationStatus": "passed_integrity_check",
      "notes": "Original project logo mark."
    },
    {
      "assetId": "solara_wordmark_svg",
      "path": "public/assets/solara-wordmark.svg",
      "kind": "svg",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 1017,
      "sha256": "fe2513871d97f2614c8b84ea4aa4ae3bf11b3a72a9c5564f024799557e391350",
      "validationStatus": "passed_integrity_check",
      "notes": "Original project wordmark."
    },
    {
      "assetId": "solara_world_layout_svg",
      "path": "public/assets/solara-world-layout.svg",
      "kind": "svg",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 7438,
      "sha256": "8ffb95b03c80cd6e8c4e7a06237c3242b9e14a7f878798b90e9b659af00144f4",
      "validationStatus": "passed_integrity_check",
      "notes": "Original planning diagram for the fictional city."
    },
    {
      "assetId": "ui_icons_svg",
      "path": "public/assets/ui-icons.svg",
      "kind": "svg",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 1826,
      "sha256": "f8b0580de86cc3f4f45a912e2b6305c6670fe5a3a712b5391a992c426cd90857",
      "validationStatus": "passed_integrity_check",
      "notes": "Original general UI symbol sheet."
    },
    {
      "assetId": "world_systems_architecture_v3_svg",
      "path": "public/assets/world-systems-architecture-v3.svg",
      "kind": "svg",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 7403,
      "sha256": "b23d7aac08e55201c13d6cfe4a6f910f7c71f40398463d42b91023ad64237142",
      "validationStatus": "passed_integrity_check",
      "notes": "Original project planning asset; documentation visual only."
    },
    {
      "assetId": "v4_production_pipeline_svg",
      "path": "public/assets/v4-production-pipeline.svg",
      "kind": "svg",
      "source": "original_project_asset",
      "creator": "Solara Bay project workflow",
      "license": "project-original; retain provenance record and review before third-party distribution",
      "creditRequired": false,
      "fileBytes": 4882,
      "sha256": "7acb6b69928737c8fb0246a4d8b783b56e1bc7b8de44140b64c0ef15fa261af2",
      "validationStatus": "passed_integrity_check",
      "notes": "Original documentation diagram for the V4 production and release pipeline; not a runtime game asset."
    }
  ]
}
```

The manifest's SHA-256 and byte counts are validated by `tools/validate_project_assets.py`. Re-run the validator after asset changes and update the manifest only when the real file exists.

# Appendix W — Asset manifest validator source

File: `tools/validate_project_assets.py`

```python
#!/usr/bin/env python3
"""Validate that the project asset manifest matches actual files.

Uses only the Python standard library. Run from the project root:
    python tools/validate_project_assets.py
This verifies file presence, byte counts, SHA-256 hashes and SVG XML parsing.
It does not validate visual quality, copyright ownership, GLB internals or runtime use.
"""
from __future__ import annotations

import hashlib
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "public" / "assets" / "asset-manifest.json"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    if not MANIFEST.is_file():
        print(f"FAIL: manifest not found: {MANIFEST.relative_to(ROOT)}")
        return 1
    try:
        payload = json.loads(MANIFEST.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"FAIL: cannot read manifest: {exc}")
        return 1
    assets = payload.get("assets")
    if not isinstance(assets, list):
        print("FAIL: manifest 'assets' must be an array")
        return 1

    errors: list[str] = []
    seen: set[str] = set()
    for entry in assets:
        if not isinstance(entry, dict):
            errors.append("manifest entry is not an object")
            continue
        asset_id = entry.get("assetId")
        rel = entry.get("path")
        if not isinstance(asset_id, str) or not asset_id:
            errors.append("entry has missing assetId")
            continue
        if asset_id in seen:
            errors.append(f"duplicate assetId: {asset_id}")
        seen.add(asset_id)
        if not isinstance(rel, str) or not rel or Path(rel).is_absolute() or ".." in Path(rel).parts:
            errors.append(f"{asset_id}: unsafe or missing relative path")
            continue
        path = (ROOT / rel).resolve()
        if ROOT.resolve() not in path.parents:
            errors.append(f"{asset_id}: path escapes project root")
            continue
        if not path.is_file():
            errors.append(f"{asset_id}: file missing: {rel}")
            continue
        actual_bytes = path.stat().st_size
        if entry.get("fileBytes") != actual_bytes:
            errors.append(f"{asset_id}: byte count mismatch (manifest {entry.get('fileBytes')}, actual {actual_bytes})")
        expected_hash = entry.get("sha256")
        if not isinstance(expected_hash, str) or expected_hash != sha256(path):
            errors.append(f"{asset_id}: SHA-256 mismatch")
        if path.suffix.lower() == ".svg":
            try:
                ET.parse(path)
            except ET.ParseError as exc:
                errors.append(f"{asset_id}: invalid SVG XML: {exc}")

    if errors:
        for error in errors:
            print(f"FAIL: {error}")
        print(f"\nAsset validation failed: {len(errors)} issue(s), {len(assets)} manifest entries.")
        return 1
    print(f"PASS: {len(assets)} assets exist; byte counts and SHA-256 hashes match; SVG XML parses.")
    print("Note: this does not certify licensing, visual quality, GLB quality or browser runtime behaviour.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```


## V4 source-of-truth addendum

V4 is the final planned scope audit before implementation-led development. It adds cross-system gameplay integration, game feel and interaction contracts, faction/consequence loops, dynamic encounter scheduling, asset import/streaming contracts, provisional hardware/performance tiers, browser deployment/update operations, legal and player-facing release review, support/rollback, content balance and structured playtesting. It also introduces a scope-freeze rule: stop adding speculative systems and implement/test the approved vertical slices. V4 does not claim any of these new systems are implemented.

Read the following V4 documents before the related work:

- `V4_FEATURE_COVERAGE_AUDIT.md` — final planning coverage pass and 10 system-level acceptance scenarios.
- `GAMEPLAY_SYSTEM_INTEGRATION_SPEC_V4.md` — core loops, typed domain events, system ownership, interaction arbitration, crime/reputation integration and cross-system tests.
- `PRODUCTION_RUNTIME_RELEASE_SPEC_V4.md` — asset conventions, streaming/memory, rendering tiers, performance targets, browser lifecycle, security, deployment, legal/player-facing review and release gates.
- `V4_CONTENT_BALANCE_PLAYTEST_SPEC.md` — mission/activity diversity, campaign pacing, economy simulation, difficulty, playtest cohorts and content gates.
- `V4_CHANGE_CONTROL_AND_SCOPE_LOCK.md` — priorities, scope-freeze policy and evidence rules.
- `NEMOTRON_PROMPT_PACK_V4.md` — prompts 43–57, continuing after V3.
- `public/assets/v4-production-pipeline.svg` — original documentation diagram for the asset-to-release pipeline, not a runtime world asset.

**Prompt sequence:** Run prompts 00–27 from V2, 28–42 from V3, then 43–57 from V4. There are 58 prompts in total. Run one at a time. Start each session by reading `AGENT.md` and the latest `BUILD_STATUS.md`.


# Appendix X — V4 final feature coverage audit

# SOLARA BAY: AFTERGLOW — V4 Feature Coverage and Completeness Audit

**Version:** 4.0  
**Status:** Specification and production gates only; not implementation evidence.  
**Purpose:** Extend V3 with cross-system integration, systemic gameplay, content balance, production runtime, distribution, legal-readiness, and post-release maintenance requirements. V4 is the final planned scope audit before implementation-led development. It is not a claim that every possible feature belongs in the game.

## 1. Executive finding

V1–V3 cover most recognizable open-world feature categories. The remaining risk is not simply another missing feature list. It is that individually planned features may not interact coherently, the first hour and long-term progression may not be fun, production assets may not flow reliably into the runtime, and a working build may not be safely distributable or maintainable.

V4 therefore adds five completion dimensions:

1. **Systemic integration:** shared world events and rules connect driving, crime, NPCs, police, missions, factions, economy, weather and persistence.
2. **Game feel and usability:** controls, camera, feedback, onboarding, difficulty, information hierarchy and player comfort are tested as a complete experience.
3. **Content quality:** mission/activity variety, narrative pacing, district identity, economy and encounter frequency are tuned through structured playtests.
4. **Production reliability:** source assets, import settings, streaming, deterministic tests, build artifacts, browser deployment and version migration have defined contracts.
5. **Release readiness:** compatibility, licensing, ratings review, privacy disclosures, security, support, rollback and maintenance have explicit owners and gates.

## 2. V4 additions by area

### 2.1 Core-loop and game-feel contract

Define the 30-second, 5-minute, 30-minute and full-session loops. Document the player's verbs, decision points, short-term rewards, medium-term progression and long-term motivations. Each loop must have a meaningful player choice and avoid repetitive filler. Specify the first 15 minutes, first hour, first story chapter and first free-roam session. Provide a skippable tutorial that still lets players discover every required control later.

Define acceptance targets for input latency, camera comfort, readable objectives, vehicle handling consistency, mission restart time and time-to-return-to-play after failure. Do not use unmeasured adjectives such as “perfect” or “instant”.

### 2.2 Cross-system interaction matrix

Add a system integration matrix showing producers, consumers, state changes, persistence, failure recovery and tests. Example: rain changes road friction and visibility; a crash may create a witness event; the witness may report a vehicle description; dispatch may search nearby roads; the player may switch vehicle or use a garage; the resulting wanted state and vehicle identity must be persisted correctly. Every major feature must participate in at least one meaningful loop beyond its own isolated menu.

Use typed domain events with stable identifiers and explicit ownership. Avoid a global untyped event bus that allows unrelated systems to mutate each other's state. Define event ordering and idempotency for reward and save-sensitive events.

### 2.3 Player interaction grammar

Specify a consistent interaction model for talking, entering/exiting vehicles, using doors, opening services, buying/selling, collecting, activating mission starts, using phones, operating switches, sitting/resting and interacting with world props. Include range, line-of-sight, priority, prompt, input hold/tap rules, cancel/back behaviour, blocked state, animation, sound and accessibility alternatives. Resolve overlapping interactables with a deterministic priority and show the player why an action is unavailable.

### 2.4 Camera, traversal and motion comfort

Define separate third-person camera modes for on-foot traversal, sprint, swimming, climbing if approved, driving, boats, aircraft if approved, aiming, interiors and cinematics. Specify collision avoidance, occlusion fade, shoulder swap where useful, look sensitivity, invert, FOV limits, motion smoothing, camera shake, vehicle speed effects, aim recentering and cutscene skip. Avoid camera clipping through walls and vehicle roofs. Test motion-sensitive settings and keep all camera updates frame-rate independent.

### 2.5 Systemic crime, reputation and consequences

Connect crime detection, witnesses, physical evidence, vehicle identity, disguise/wardrobe, safehouses, garages, faction attention, district heat and police search behaviour. Make consequences understandable and recoverable. Define what persists after arrest, death, mission failure, chapter transition and save reload. Do not create a punishment loop that traps the player without money, transport or a story path. Add reputation state only when it changes access, services, NPC reactions or mission outcomes.

### 2.6 Factions, relationships and social simulation

Define each faction's territory, resources, public footprint, rivals, goals, relationships, services and story role. Player reputation must have explicit thresholds, decay/forgiveness rules, visible consequences and safeguards against accidental irreversible lockout. NPC relationships should not be a vague numeric stat; define concrete reactions, dialogue gates, mission access and state migration.

### 2.7 Player identity, equipment and wardrobe

Define the player appearance system, outfit slots, saved outfits, clothing service, unlock conditions, equipment loadouts and context-specific restrictions. Cosmetic selection must not silently alter gameplay statistics unless those effects are explicit and balanced. Make sure clothing/body variants share a rig and use tested animation/collision bounds. Define inventory capacity, quick-select rules, weapon/equipment switching, item pickup, drop, consume, discard and save rules.

### 2.8 Interactive city services

Specify the complete service loop for garage, dealership, clothing store, food/medical service, bank/ATM, safehouse, property management, business terminal, transit stop, marina, airstrip and mission contact. Each service needs an entry/exit interaction, menu, purchase/cancel confirmation, insufficient-funds case, failure state, audio/animation feedback, save rule and keyboard/controller navigation. Do not ship placeholder stores with unimplemented inventories.

### 2.9 Dynamic world scheduler and encounter director

Create a bounded director that schedules ambient events based on district, time, weather, player progress, recent activity and performance budget. It must prevent event spam, repeated identical encounters, mission conflicts, player spawn-ins, protected NPC conflicts and excessive CPU cost. Define cooldowns, weighted selection, seed/replay rules, safe spawn volumes, despawn cleanup and an accessibility option to reduce surprise events. Scheduled events must not block the main story or essential navigation.

### 2.10 Content variety and repetition control

Create a content matrix by mission/activity family, objective verb, location, time/weather, vehicle class, NPC role, difficulty and reward type. Detect overuse of identical objective patterns, maps, dialogue beats and reward loops. Reuse tools and authored systems, not complete mission structures. Track completion time, fail rate, abandon rate, player route choice and perceived repetitiveness during moderated playtests; do not collect telemetry by default.

### 2.11 Physics, damage and recovery contracts

Define collision layers, broadphase strategy, vehicle/player collision response, collision filtering, damage thresholds, breakable object classes, debris lifetime, deformation approach, water entry/exit, slope limits, stuck detection, teleport recovery and out-of-bounds recovery. Do not promise soft-body deformation or fully destructible buildings unless the browser performance budget and asset workflow support it. All damage and destruction must be deterministic enough for bug reproduction and safe save restoration.

### 2.12 Camera, animation and character presentation

Specify animation state machines, blend rules, motion matching only if affordable, root-motion policy, foot planting, hand/weapon IK, vehicle seat alignment, entry/exit animation, interaction alignment, facial/lip-sync scope and crowd animation variation. Define animation fallback when an asset fails or a rig is missing. A missing clip must never freeze the player or block mission progression.

### 2.13 Asset authoring and runtime import contract

Define a DCC-to-runtime pipeline with agreed meters/units, forward/up axes, origin/pivots, naming, mesh hierarchy, material slots, UV channels, lightmap policy if used, collision proxy naming, skeleton/animation naming, texture colour spaces, LOD naming, compression, metadata, thumbnail and provenance. Use glTF/GLB as the default runtime interchange only after a repeatable import test is established. Compress geometry and textures only with a measured quality/performance comparison. Validate all asset references and fail the build on missing required content.

### 2.14 Streaming, memory and graceful degradation

Define chunk lifecycle states: planned, requested, loading, ready, active, unloading, failed. Include cancellation, duplicate request coalescing, priority, preload radius, memory accounting, asset disposal, loading screen/progress reporting and recovery after failed chunk load. Distinguish CPU heap, GPU resource and browser storage budgets. Use a quality ladder that reduces expensive effects and far simulation before harming player-control responsiveness or mission readability.

### 2.15 Performance and hardware tiers

Create minimum, recommended and high-end reference test profiles with actual tested hardware once available. Provisional budgets are targets only, not guarantees: stable 30 FPS fallback on a documented minimum profile and 60 FPS target on a documented recommended profile; p95 frame time should remain within the chosen frame budget in defined scenarios. Track p50/p95/p99 frame time, long tasks, draw calls, triangles, shader compilation, CPU simulation, GPU time where measurable, texture memory estimates, asset load time and 30–60 minute soak behaviour. Define dynamic resolution bounds, LOD switch thresholds and maximum active population by tier through profiling, not guesses.

### 2.16 Build, deployment and update operations

Define development, staging and production environments; immutable build IDs; asset manifest/version; base path; MIME types; compression; cache-control; service worker update policy if PWA is enabled; stale-cache recovery; HTTPS requirements for deployment; error page; deployment rollback; backup and restore; release notes; known issues; and update compatibility. Keep user saves separate from disposable cached assets. A broken update must not destroy local saves.

### 2.17 Legal, ratings, privacy and consumer readiness

Before public distribution, complete a human review of original IP/trademark clearance, every third-party asset/audio/font/dependency license, attribution, age-rating requirements for target storefronts/regions, content descriptors, privacy notice, terms/EULA if applicable, accessibility statement where required, and support/contact information. Do not assert a legal conclusion based on this plan. No external telemetry, advertising, accounts, payments or cloud features in the initial release. If any are proposed later, add a separate privacy/security/legal review and explicit consent/opt-out design.

### 2.18 Player support, diagnostics and maintenance

Create a support bundle that the user can deliberately export: build version, browser/GPU summary where available, settings, sanitized error log and save validation report. Never silently transmit this data. Document issue reproduction, save backup instructions, known issues, rollback and data recovery. Define dependency update cadence, vulnerability response, compatibility review and end-of-support policy.

### 2.19 Release content and player-facing completeness

Include title/boot flow, credits, controls reference, settings, save-slot UX, accessibility settings, pause/map/phone/journal, mission briefing/results, fail/retry, collectibles, achievements, stats, game completion, post-story free roam, quit/refresh warning where necessary, error recovery and a meaningful ending. Every visible button must be functional. Add a content-complete checklist per district and per chapter.

## 3. V4 cross-system acceptance scenarios

1. A player in rain drives too fast, loses traction, collides with a parked car, triggers a witness, escapes, saves, reloads, and sees a coherent persisted outcome.
2. A story mission reserves its NPC/vehicle and remains active while the ambient director schedules other events; no mission actor is culled or replaced.
3. Player enters a garage while wanted; the service response, police search, vehicle identity and mission restrictions follow defined rules.
4. A mission is interrupted by arrest, death, tab suspension, controller disconnect and failed chunk load; each path returns to a valid state.
5. A player purchases a vehicle/outfit/property, exports a save, imports it into a clean profile, validates it, and can roll back without losing the last good save.
6. A low-end graphics preset maintains control responsiveness during a populated district and a pursuit by reducing non-essential visual/simulation load.
7. A controller is disconnected during a menu and reconnected during gameplay; no input is stuck, duplicate action fires or focus is lost.
8. A long localization string and missing glyph fallback are displayed in subtitles, menus, mission objectives and controller prompts without layout breakage.
9. A district chunk fails to load; the player receives a clear recovery message and is not left outside collision or inside an unloaded building.
10. A full campaign completion record remains correct after replaying a mission, reloading a prior save, changing language and migrating the save schema.

## 4. What V4 intentionally does not add to initial release

Multiplayer/co-op, online leaderboards, player trading, user-generated content uploads, mod downloads, cloud saves, analytics, ads, paid items, loot boxes, battle passes, subscription systems, live-service seasons, VR, native mobile parity and always-online authentication remain deferred. These require substantial new backend, moderation, privacy, security, anti-cheat, support and operating costs. A clean single-player architecture may leave future extension points, but must not pay the complexity cost now.

## 5. Completion rule

After V4, do not keep adding speculative features to the master scope. New requests must use the change-control template in `FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md`. Development should switch to implementation, playable milestones and test evidence. A feature moves from `Designed only` to `In progress` only when code/content work begins, and to `Verified` only with repeatable evidence.


# Appendix Y — V4 gameplay system integration specification

# Gameplay System Integration and Game-Feel Specification — V4

This document defines how systems connect. It is a design contract, not proof of implementation.

## 1. Player experience loops

### 1.1 Moment loop (approximately 5–30 seconds)

Observe the world → identify an opportunity or obstacle → choose an action → receive readable feedback → regain control. Examples: choose a road gap, brake around a pedestrian, enter a nearby service, talk to a contact, react to a police search cone. Inputs must have consistent priority and feedback.

### 1.2 Short loop (approximately 2–5 minutes)

Accept an activity → travel or prepare → complete a compact objective → receive result/reward → choose what to do next. A short loop needs an explicit start, objective, success/failure state and cleanup. Avoid endlessly active missions with no completion feedback.

### 1.3 Session loop (approximately 20–60 minutes)

Explore district → take story/side activity → earn a reward/unlock → make a meaningful purchase or relationship choice → discover a new location or story lead → save. The session loop should offer multiple ways to progress without arbitrary grinding.

### 1.4 Campaign loop

Chapter objective → character/faction conflict → several mission verbs and locations → consequence → new access or altered world state → breather/free-roam opportunity. Use quiet pacing between high-intensity missions. Not every mission should be a chase or combat encounter.

## 2. Shared domain events

Use explicit typed events or equivalent well-defined system contracts. Initial event families:

- `PlayerStateChanged`: health, armour, wanted state, movement mode, equipment.
- `VehicleStateChanged`: spawned, entered, exited, damaged, repaired, stolen, owned, impounded, stored.
- `CrimeObserved`: crime type, observer ID, confidence, timestamp, location, observed vehicle descriptor.
- `WitnessReportCreated`: report ID, evidence summary, reporting delay and confidence.
- `PoliceResponseChanged`: search, pursuit, roadblock, arrest attempt, lost visual, cooldown.
- `MissionStateChanged`: started, objective completed, checkpoint, failed, interrupted, recovered, completed.
- `WorldInteractionCompleted`: stable interaction ID, object ID, action and result.
- `EconomyTransactionCommitted`: transaction ID, source/sink, amount, currency, reason and reward-once key.
- `FactionStandingChanged`: faction ID, delta/reason and resulting state.
- `WorldEventScheduled/Started/Ended`: event ID, seed, district, participants, cleanup contract.
- `SaveCommitted/SaveRecovered`: slot ID, schema, build ID and checksum.

Event payloads must be validated at module boundaries. Events that grant currency, unique items, achievements or story outcomes must be idempotent. Do not let UI components directly award gameplay rewards.

## 3. System ownership and authority

- Player controller owns player input intent and movement request, not mission or economy outcomes.
- Vehicle system owns vehicle motion and damage state.
- World simulation owns NPC/traffic state and simulation LOD.
- Crime/witness/police system owns detection evidence and response level.
- Mission director owns mission state and mission-critical actor reservations.
- Economy owns currency and committed transactions.
- Narrative state owns story flags, chapter, relationship facts and persistent consequences.
- Save service owns schema, validation, write/backup/recovery.
- UI displays state and sends commands; it never becomes the authoritative source of state.

Every persistent field must have one owner and documented migration behaviour.

## 4. Interaction arbitration

Resolve candidate interactions in this order unless a scene-specific rule is documented: active mission-critical interaction; currently occupied vehicle exit; immediate hazard/recovery prompt; nearby service/object interaction; optional ambient interaction. Use distance, view angle and line-of-sight as tie-breakers. Display a single primary action and optional secondary actions. Prevent accidental service purchases from a held movement key. Use tap/hold thresholds configured accessibly and show progress for hold actions. Every interaction must support cancel/back and return focus to gameplay.

## 5. Vehicle and road feel

Define vehicle classes by intended use, not only top speed: compact, sedan, muscle, sports, utility, heavy, motorcycle, boat and optional aircraft. Tune acceleration curve, max speed, braking, steering response, traction, lateral grip, suspension, center of mass, drivetrain and damage. Use consistent control response across frame rates. Provide optional steering assist and braking assist. Each class requires a closed test loop with dry/wet surface variants, obstacle avoidance, emergency braking, collision, reverse, parking and recovery tests.

Do not make every vehicle a different mesh with identical handling. Do not make damage permanently render a vehicle unusable without a repair/recovery path. Vehicle identity includes stable ID, ownership, current condition, customization, storage location and theft/impound state.

## 6. Crime and consequence chain

The intended chain is: player action → potential observer/perception check → evidence event → report delay/confidence → dispatch/search response → pursuit/search state → escape, arrest or surrender → world/save consequence. Not every crime must be reported; sightlines, distance, obstruction, witness role and response delay matter. Provide fair warning when suspicion is rising. Avoid omniscient police spawns directly behind the player. Player actions to reduce heat (escape line of sight, change vehicle, use an approved service, wait out a search) must be understandable and balanced.

## 7. Mission isolation and world concurrency

A mission declares required actors, vehicles, locations, props, audio/dialogue, world-state locks and cleanup. Ambient systems may not despawn or mutate reserved objects. When a mission ends or is interrupted, all temporary entities and locks are released. A mission may temporarily override ambient weather/time only if the narrative design explicitly calls for it and the prior world state is restored safely.

## 8. World interaction categories

For each category below, author at least one implemented exemplar before multiplying content:

- Talk / receive information.
- Enter/exit vehicle.
- Enter/exit building or interior.
- Buy/sell/repair/customize.
- Store/retrieve owned vehicle.
- Change outfit/loadout.
- Rest/save/advance time where supported.
- Use transit or marina service.
- Collect/inspect/discover.
- Activate/complete/retry mission.
- Use phone/map/journal.
- Respond to dynamic encounter.

## 9. Camera and feedback contract

Camera and HUD must communicate speed, direction, threat, objective, interaction, damage and mission state without relying on colour alone. Use motion reduction for camera shake, speed blur, chromatic effects, head bob and intense screen movement. Avoid repeated large camera snaps. Preserve a consistent horizon and camera collision fallback. Critical audio/visual cues need redundant subtitles/icon/text cues where practical.

## 10. Interaction integration matrix template

| Scenario | Producer | Consumer | Persistent state | Recovery | Required test |
|---|---|---|---|---|---|
| Witness reports collision | Vehicle damage/collision | Crime/witness/police | Evidence/heat | Report timeout or pursuit | Save/reload during search |
| Rain reduces grip | Weather | Vehicle physics | Weather seed/time | Surface state recalculation | Same path wet vs dry |
| Mission reserves van | Mission director | Vehicle/world simulation | Mission state | Release reservation | Retry after actor damage |
| Garage stores car | Garage service | Vehicle ownership/save | Vehicle ID/location | Restore last safe spawn | Quota-full save failure |
| Faction unlocks contact | Mission/reputation | Narrative/UI | Faction standing/flag | Migration preserves state | Reload chapter and replay |

Add rows for all major combinations before content scaling.

## 11. System-level acceptance tests

- All game-changing actions emit an owned, validated event or equivalent typed command/result.
- Currency, unique rewards, achievements and story flags cannot duplicate on retry/reload.
- Mission-critical actors survive simulation LOD and ambient encounter cleanup.
- Player can recover from stuck, out-of-world, vehicle rollover, failed chunk load and interrupted mission.
- No key gameplay action depends solely on a colour cue or audio cue.
- The same deterministic test seed reproduces the same world event selection and initial traffic schedule within documented tolerances.
- All service transactions can be cancelled before commit and are clearly confirmed after commit.


# Appendix Z — V4 production runtime and release specification

# Production Runtime, Asset Pipeline, Platform and Release Specification — V4

## 1. Product target and support declaration

Initial release target: single-player, desktop-first browser game, local-first saves, no required account, no always-online check, no ad or analytics SDK, no payment system. The initial supported browser/device matrix must be written from actual tests; do not infer broad compatibility from using WebGL 2. Declare support tiers by browser/OS/GPU and tested resolution. Mobile/tablet may be unsupported or menu-only until real touch gameplay is tested.

## 2. Runtime state and lifecycle

Implement explicit application states: boot, asset manifest validation, loading, title, save selection, gameplay, pause, service UI, mission result, recoverable error, fatal error and shutdown. Define allowed transitions and who owns input, audio, simulation tick, save flush and pointer lock in each state. On browser visibility loss, pause world time or use a controlled pause policy; never advance timers by a huge delta when the tab resumes. Release input and audio resources correctly when the page hides or unloads.

## 3. Asset production contract

### 3.1 Source-to-runtime handoff

Each production asset requires: source project file; runtime export; stable asset ID; owner/creator; license/provenance; unit scale; axis convention; origin/pivot; material/texture slots; LODs; collision proxy; animation/rig references; expected screen size; memory estimate; import settings; preview; validation state; and known limitations.

### 3.2 3D conventions

Choose one world scale (recommended: one world unit equals one metre) and one coordinate convention before authoring content. Define forward/up axes per DCC exporter and convert once in the pipeline. Apply transforms; avoid negative-scale rigs; name meshes, materials, bones, collision proxies and LODs predictably. Keep collision meshes simpler than render meshes. Separate moving parts such as wheels, doors, steering, propellers and rotors. Avoid excessive material slots and transparent surfaces.

### 3.3 Texture/material conventions

Document colour space per texture role: base colour/emissive vs normal/roughness/metallic/AO. Set maximum texture dimensions by asset class and quality tier. Use atlases only when they help batching and do not create unacceptable resolution loss. Compress textures to browser-supported GPU formats only after compatibility tests; keep fallback formats. Define normal map orientation, mipmaps, alpha mode, anisotropy limits and texture streaming. Never assume that a visually correct source file will be fast in WebGL.

### 3.4 Geometry and animation conventions

Use measured LOD thresholds, consistent silhouettes and simplified distant rig/animation. Define skeleton root, bone naming, rest pose, bind pose, clip naming, loop behaviour, root motion policy and animation event metadata. Validate clip duration, missing tracks, scale and bounds. Share rigs where useful; avoid impossible one-rig-for-every-body-shape shortcuts. Crowd animation can use reduced clips and phase offsets.

### 3.5 Import gates

A production asset passes only when it opens, imports, renders in a test scene, has correct scale/orientation, has a collision test where applicable, has working animation if applicable, has an LOD test, passes memory checks, is included in a runtime build and has valid license metadata. A prompt or reference image is not a runtime asset.

## 4. World streaming and memory ownership

Every streamed resource must have an owner and disposal rule. On chunk unload, release geometries, materials, textures, render targets, audio buffers, animation mixers, event subscriptions, timers and object references. Coalesce duplicate requests, prioritize mission-critical assets, cancel stale requests and show recoverable errors. Define separate memory budgets for CPU JS heap, GPU estimates and persistent browser storage. Verify no monotonic growth in a 30–60 minute soak test.

## 5. Rendering quality tiers

Create at least Low, Medium and High presets plus a safe fallback. Settings may include render resolution scale, shadow quality/distance, reflection method/resolution, ambient occlusion, vegetation density, particle count, post-processing, traffic/NPC density and view distance. Preserve essential gameplay visibility and control responsiveness at every preset. Provide auto mode with bounded changes and a manual override. Do not force a specific expensive effect such as ray tracing; select techniques proven on browser/WebGL targets.

## 6. Provisional performance targets

These are planning goals, not verified promises:

- Minimum reference tier: stable 30 FPS target in the defined worst-case gameplay scene.
- Recommended reference tier: stable 60 FPS target in the same scene.
- High-end tier: explore 90/120+ FPS only after input/simulation/render timing is decoupled and tested.
- Record p50/p95/p99 frame time; 1% lows where tool quality supports them; CPU and GPU bottleneck estimates; draw calls; triangles; shader compile stalls; texture memory; active entities; chunk load time; long tasks; and garbage collection pauses.
- Test boot, dense market, high-speed driving, rain/night, water, pursuit, combat, mission restart, chunk transition and long soak.

A nominal 60 FPS target uses a 16.67 ms frame budget. Do not treat a single average-FPS reading as proof of smoothness. Use browser performance tools and GPU profiling where available; explain any metric that cannot be collected.

## 7. Browser compatibility and feature detection

Feature-detect WebGL 2, pointer lock, fullscreen, gamepad, vibration, IndexedDB, service worker, audio output and storage quota. Provide a clear fallback or unsupported message. Handle device-pixel-ratio changes, browser zoom, fullscreen exit, lost WebGL context, storage denial, private browsing limitations and browser updates. Use no browser API without checking availability. Maintain a tested matrix rather than assuming all Chromium-family browsers behave identically.

## 8. Storage and data integrity

Use a versioned save schema with validation and migrations. Keep saves separate from caches. Use IndexedDB for structured, larger saves once implemented; localStorage may remain for small settings only. Use atomic/recoverable writes, rotating backups, last-known-good copy, explicit export/import validation and restore points. Never auto-import, overwrite or delete data without clear consent. Test storage quota exhaustion and interrupted writes. Save world seed, stable owned entity IDs, progress, options, accessibility and control mappings.

## 9. Security and supply-chain rules

- Pin runtime dependencies and keep a real lockfile generated by package manager.
- Review dependencies, licenses, vulnerabilities and transitive packages before release.
- Use HTTPS for production hosting; configure CSP and safe cache headers.
- Avoid `eval`, `new Function`, unsafe HTML insertion and untrusted remote scripts.
- Validate imported saves and content; cap payload size and nested object counts.
- Do not place secrets, private signing keys or API credentials in client code.
- No external analytics or telemetry by default.
- Produce a software bill of materials or equivalent dependency inventory for release records.
- Document dependency update and emergency patch procedure.

## 10. Build and deployment

Document local development, staging, production and rollback. Build artifacts must include build ID, version, commit hash, asset manifest, dependency lock hash and supported base path. Validate production hosting paths, MIME types, compression, fallback routes, cache busting and immutable asset URLs. If a service worker is introduced, make update activation explicit and avoid serving mixed versions of JS and asset manifests. Keep user save data outside cache eviction logic.

## 11. Distribution and release UX

Deliver title/boot screens, settings, control reference, save-slot management, credits, known-issues notice, privacy/support links, graceful error states and a safe quit/refresh experience. If an installable PWA is offered, test install/uninstall, offline first-load vs repeat-load, update prompt, storage persistence and browser-specific limitations. Do not imply native-app features that the browser cannot provide.

## 12. Legal and player-facing review

Before public launch, obtain appropriate human review of trademarks/title, game content and age ratings for each target storefront/region, privacy notice, EULA/terms if applicable, music/voice/asset licenses, font licenses, dependency licenses, credits and consumer-facing feature claims. This document is not legal advice and does not certify compliance. All game content must be original or properly licensed. If user accounts, online features, purchases, UGC or telemetry are later proposed, stop and create a separate privacy/security/legal/operations plan first.

## 13. Support, incident and rollback plan

Maintain a known-issues page, reproducible bug template, build history, backup/restore instructions and rollback instructions. A user-triggered diagnostics export may include version, browser feature summary and sanitized errors; it must be previewed and explicitly exported by the player. Never transmit diagnostics automatically. Document how a bad update is rolled back without overwriting player saves. Record security/vulnerability reports and response owners before public distribution.

## 14. Release gates

A release candidate is allowed only when:

1. All launch-scope features have real implementation evidence.
2. No blocking/high severity progression, save-loss, security or crash defects remain.
3. Production build and clean lockfile install pass.
4. Tested browsers/devices and known limitations are published.
5. Save import/export/recovery and migration pass.
6. Performance targets pass on declared reference hardware.
7. Accessibility and localization checks pass for claimed support.
8. Every released asset has provenance/license status reviewed.
9. Age-rating/content and privacy/terms review is completed as applicable.
10. Deployment rollback and support process are rehearsed.


# Appendix AA — V4 content balance and playtest specification

# Content Balance, Progression and Playtest Specification — V4

## 1. Why this document exists

A feature-complete checklist can still produce a repetitive, confusing or poorly paced game. V4 requires evidence that mission variety, progression, rewards, difficulty, district density and player comprehension work in actual play.

## 2. Content matrix

Every main mission and substantial side activity must be tagged with:

- Mission/activity family and unique objective verbs.
- District, landmark, route choice and interior/exterior use.
- On-foot, vehicle, boat or other traversal mode.
- Combat, stealth, social, puzzle, chase, delivery, rescue, race or exploration focus.
- NPC/faction participants and story-state prerequisites.
- Time/weather variation and any required world condition.
- Estimated duration, checkpoint count and fail/retry rules.
- Reward category, reward range and unlock/consequence.
- Accessibility options and potential motion/audio/visual triggers.
- Required assets, dialogue, animation, sound and test fixture.

Use the matrix to identify over-reliance on one objective pattern, vehicle class, district, faction, weather or reward type.

## 3. Campaign pacing

For every chapter, document setup, rising tension, mission variety, character development, player reward, consequence, breather activity and chapter transition. Alternate intensity. Avoid a long sequence of driving-only missions or combat-only missions. A chapter must not require a side activity unless the story/tutorial explains why. Main story must remain finishable without arbitrary grinding.

## 4. Economy and progression simulation

Run modeled playthroughs for:

- Low-spend player who buys few optional items.
- Collector who purchases vehicles and cosmetics.
- Player who fails/retries missions frequently.
- Player who completes optional jobs before story missions.
- Player who ignores side content.

For each, chart money earned, mandatory costs, optional sinks, time-to-unlock, available recovery funds and mission reward-once behaviour. Ensure a player cannot become permanently soft-locked by spending. Rewards should not make all purchases trivial after a few missions. Do not punish players for testing/replaying missions.

## 5. Difficulty and assist policy

Use readable difficulty options or adjustable assists rather than hidden rubber-banding. Document enemy health/damage, police escalation, mission timers, driving assists, aim assistance, checkpoint placement and reward implications. Accessibility options should not be framed as failure. If difficulty affects achievements, explain the rule clearly and preserve a path to story completion.

## 6. Playtest methodology

Use structured sessions with clear consent. Testers should be given a task, not told how to solve it. Observe time-to-understand, wrong turns, menu confusion, abandonment, repeated failure, input mistakes, camera discomfort, unclear objectives and perceived variety. Ask what they thought the game would do before explaining. Do not collect names or sensitive personal data unless essential and explicitly consented.

A playtest record must include build ID, test seed, hardware/browser, controls, session length, scenario, observed issue, severity, reproduction steps, expected behaviour, actual behaviour, video/log evidence only with tester consent, and owner.

## 7. Required playtest cohorts

- First-time player: title screen through first mission and free roam.
- Returning player: continue save, remember controls, resume a mission.
- Controller-first player: complete onboarding and a driving mission.
- Keyboard/mouse player: complete combat/interaction and map navigation.
- Accessibility pass: high contrast, larger text, reduced motion, remapped inputs, subtitles.
- Completionist: collectibles, activities, achievements and district completion.
- Long-session player: at least 60 minutes with a save/reload and streaming transitions.

Use representative participants and avoid assuming one tester represents all accessibility needs.

## 8. Quantitative and qualitative measures

Measure first successful movement, first vehicle entry, first mission start, first save, time-to-understand objective, mission completion/failure rate, average retry count, navigation errors, menu backtracking, frame-time percentiles, load times and save/recovery success. Combine with qualitative feedback; metrics alone do not tell whether a mission is enjoyable.

## 9. Content quality gates

- No two main missions may be identical except for superficial location/name changes.
- Every activity family must introduce a distinct decision or mastery skill.
- Rewards must be meaningful at the point they are earned.
- Every district must have memorable navigation landmarks and a reason to visit.
- Every activity has a start, success/fail, retry/replay, reward, cleanup and save contract.
- All text/dialogue is reviewed for continuity, readability, voice consistency and localization context.
- No placeholder dialogue, repeated filler barks or unlicensed soundtrack references in release content.

## 10. Exit criteria

Do not scale to many missions or districts until one representative slice from each major gameplay family has passed functional QA and a playtest review. Fix confusing systems before producing large amounts of content around them.


# Appendix AB — V4 change control and scope lock

# V4 Change Control and Scope Lock

## 1. Purpose

This file prevents the project from becoming an endless feature wishlist. V4 completes the planned coverage pass. From this point forward, the default action is implementation, testing and refinement—not adding more categories of features.

## 2. Change request template

Any proposed addition must include:

- Player problem/value it solves.
- The exact player flow and state changes.
- Launch-critical, launch-desirable or deferred classification.
- Dependencies and systems it touches.
- Runtime, memory, CPU/GPU and download-size cost.
- Art, animation, audio, localization and accessibility costs.
- Save schema and backward-compatibility impact.
- Browser/security/privacy/licensing impact.
- Acceptance tests and playtest plan.
- What is removed, delayed or simplified to make room.

Reject a proposal that only says “make it more realistic”, “add everything”, “make graphics perfect” or gives no measurable acceptance criteria.

## 3. Priority classes

- **P0 — Release blocker:** save loss/corruption, progression soft-lock, security issue, crash, severe control failure, missing core loop or unlicensed asset.
- **P1 — Launch essential:** promised core gameplay system, main campaign path, critical UI/input, performance stability and recovery.
- **P2 — Launch desirable:** important optional activity, polish, secondary content, additional browser/device support.
- **P3 — Deferred:** multiplayer, cloud, UGC, mod downloads, online leaderboards, analytics, monetization, VR, mobile parity and features requiring new infrastructure.

## 4. Scope freeze rule

Once a representative vertical slice is playable, lock the feature scope for a milestone. Only P0/P1 issues can interrupt it. P2 items are scheduled after the current milestone; P3 items remain deferred. New feature ideas are recorded in a backlog, not appended to the active build plan by default.

## 5. Evidence policy

No status is upgraded because a prompt was written, documentation was expanded or an asset was planned. Required labels: `Not started`, `Designed only`, `In progress`, `Implemented — unverified`, `Verified on stated setup`, `Blocked`, `Deferred`. Verification requires a reproducible result and recorded build/test environment.

## 6. Exit criterion for planning

V4 planning is considered complete when all documents link correctly, prompt order is stable, asset manifest validates, scope boundaries are clear and the current baseline is honestly recorded. This does not mean the game itself is complete. After this point, the primary work is to implement the next gated vertical slice.


# Appendix AC — V4 NVIDIA Nemotron prompt pack (prompts 43–57)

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


# Appendix AD — Original V4 production pipeline SVG source

```xml
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" role="img" aria-labelledby="title desc">
  <title id="title">Solara Bay V4 production pipeline</title>
  <desc id="desc">A flow diagram from design and authoring through asset validation, implementation, integration, testing, release and maintenance.</desc>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1730"/><stop offset="1" stop-color="#172b43"/></linearGradient>
    <linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c3651"/><stop offset="1" stop-color="#25455b"/></linearGradient>
    <marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#f3b77d"/></marker>
    <style>
      text{font-family:Inter,Arial,sans-serif;fill:#f4f2ec}.muted{fill:#b8c7d4}.card{fill:url(#card);stroke:#5d8099;stroke-width:2}.step{font-size:19px;font-weight:700}.small{font-size:14px}.head{font-size:34px;font-weight:800}.sub{font-size:17px}.arrow{stroke:#f3b77d;stroke-width:3;fill:none;marker-end:url(#arrow)}
    </style>
  </defs>
  <rect width="1440" height="900" fill="url(#bg)"/>
  <text x="72" y="82" class="head">SOLARA BAY: AFTERGLOW</text>
  <text x="72" y="118" class="sub muted">V4 production pipeline — plan, build, verify, ship, maintain</text>
  <rect x="72" y="170" width="290" height="145" rx="20" class="card"/>
  <text x="98" y="210" class="step">01 · DESIGN &amp; AUTHOR</text>
  <text x="98" y="246" class="small muted">Feature contracts · mission graphs</text>
  <text x="98" y="270" class="small muted">districts · interaction · story</text>
  <text x="98" y="294" class="small muted">content IDs · balance tags</text>
  <rect x="420" y="170" width="290" height="145" rx="20" class="card"/>
  <text x="446" y="210" class="step">02 · CREATE ASSETS</text>
  <text x="446" y="246" class="small muted">Models · rigs · textures · audio</text>
  <text x="446" y="270" class="small muted">animation · UI · provenance</text>
  <text x="446" y="294" class="small muted">source and runtime exports</text>
  <rect x="768" y="170" width="290" height="145" rx="20" class="card"/>
  <text x="794" y="210" class="step">03 · VALIDATE</text>
  <text x="794" y="246" class="small muted">IDs · references · graph checks</text>
  <text x="794" y="270" class="small muted">asset import · license · LOD</text>
  <text x="794" y="294" class="small muted">memory and runtime test scene</text>
  <rect x="1116" y="170" width="252" height="145" rx="20" class="card"/>
  <text x="1142" y="210" class="step">04 · IMPLEMENT</text>
  <text x="1142" y="246" class="small muted">One vertical slice</text>
  <text x="1142" y="270" class="small muted">owned state and events</text>
  <text x="1142" y="294" class="small muted">save-safe integration</text>
  <path d="M362 242 H410 M710 242 H758 M1058 242 H1106" class="arrow"/>
  <path d="M1242 315 V385 H1080" class="arrow"/>
  <rect x="768" y="385" width="600" height="155" rx="20" class="card"/>
  <text x="800" y="430" class="step">05 · INTEGRATE &amp; TEST</text>
  <text x="800" y="468" class="small muted">Cross-system scenarios · regression · accessibility · playtest</text>
  <text x="800" y="495" class="small muted">performance percentiles · save recovery · browser/device matrix</text>
  <path d="M768 462 H700 V585 H362" class="arrow"/>
  <rect x="72" y="585" width="290" height="155" rx="20" class="card"/>
  <text x="98" y="630" class="step">06 · RELEASE GATE</text>
  <text x="98" y="668" class="small muted">Build hash · licenses · known issues</text>
  <text x="98" y="694" class="small muted">support · rollback · privacy review</text>
  <rect x="420" y="585" width="290" height="155" rx="20" class="card"/>
  <text x="446" y="630" class="step">07 · DEPLOY</text>
  <text x="446" y="668" class="small muted">Staging → production</text>
  <text x="446" y="694" class="small muted">cache/version compatibility</text>
  <rect x="768" y="585" width="290" height="155" rx="20" class="card"/>
  <text x="794" y="630" class="step">08 · MAINTAIN</text>
  <text x="794" y="668" class="small muted">Bug triage · dependency updates</text>
  <text x="794" y="694" class="small muted">save migrations · rollback</text>
  <rect x="1116" y="585" width="252" height="155" rx="20" class="card"/>
  <text x="1142" y="630" class="step">EVIDENCE</text>
  <text x="1142" y="668" class="small muted">No fake status</text>
  <text x="1142" y="694" class="small muted">No scope drift</text>
  <path d="M362 662 H410 M710 662 H758 M1058 662 H1106" class="arrow"/>
  <text x="72" y="812" class="small muted">A document, mockup or generated reference is not implementation. Each stage requires a real artifact and a reproducible check.</text>
</svg>
```


---

# Version 5.0 — Remaining gaps, verification contracts and final scope closure

**V5 status:** planning/specification only. The executable baseline remains build 0.1.0. No V5 gameplay system is implemented merely because these documents are included.

V5 closes the final measurable gaps found after reviewing the complete V4 project archive. It intentionally avoids another broad speculative feature wishlist. The defined release target remains an original, desktop-first, offline/local-first, single-player browser open-world action-driving game.

## V5 deliverables

- `V5_REMAINING_GAP_AUDIT.md` — audited remaining gaps, covered systems and explicit deferrals.
- `V5_GAME_CONTENT_AND_ACTIVITY_MATRIX.md` — authored mission/activity/district completeness contract.
- `V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md` — NPC, prop, vehicle and service interaction rules.
- `V5_SIMULATION_REPLAY_AND_SAVE_CONTRACT.md` — fixed-step simulation, seeds, replay, transactional saves and migration.
- `V5_SECURITY_SUPPLY_CHAIN_AND_DATA_THREAT_MODEL.md` — browser/save/content/dependency threat model and build provenance.
- `V5_RENDERING_PERFORMANCE_AND_PLATFORM_BUDGETS.md` — measurable profiles, metrics, degradation and browser matrix.
- `V5_PLAYER_SUPPORT_AND_RELEASE_OPERATIONS.md` — diagnostics, release channels, rollback and support.
- `V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md` — final launch boundary, status vocabulary and change control.
- `NEMOTRON_PROMPT_PACK_V5.md` — prompts 58–72.

## V5 prompts

- 58 — Evidence-based V5 gap audit and plan freeze.
- 59 — Authored campaign and activity content matrix.
- 60 — NPC and world interaction grammar.
- 61 — NPC perception and systemic response validation.
- 62 — Deterministic simulation clock and replay harness.
- 63 — Save transactions, backups and migration fixtures.
- 64 — Player onboarding and first-session completion audit.
- 65 — Campaign/activity quality and progression stress test.
- 66 — Security threat model and safe content ingestion.
- 67 — Dependency, license and build-provenance audit.
- 68 — Performance capture and reference-profile tuning.
- 69 — Browser resilience and recovery UX.
- 70 — Accessibility and localization verification pass.
- 71 — Release operations, player diagnostics and rollback.
- 72 — V5 final release evidence gate and scope freeze.

## V5 evidence rule

The prompt pack and documentation are not implementation evidence. Every system must be tracked in `BUILD_STATUS.md` using the project status vocabulary. The V5 scope is considered planning-complete only after the documents, prompts, assets and archive validate. Actual gameplay, package installation, production build, performance, browser compatibility and release remain separate gates.

## V5 diagrams

### Implementation evidence gates

![V5 implementation evidence gates](public/assets/v5-implementation-evidence-gates.svg)

### Content completeness matrix

![V5 content completeness matrix](public/assets/v5-content-completeness-matrix.svg)


## Appendix — V5 implementation evidence gates SVG source

```xml
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" role="img" aria-labelledby="title desc">
<title id="title">Solara Bay V5 implementation evidence gates</title>
<desc id="desc">A flow from scope audit through content contracts, vertical slice implementation, deterministic tests, performance and security checks, and release decision.</desc>
<defs>
 <linearGradient id="bgv5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#081426"/><stop offset="1" stop-color="#15334a"/></linearGradient>
 <linearGradient id="cardv5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b3a53"/><stop offset="1" stop-color="#26526a"/></linearGradient>
 <marker id="arrv5" markerWidth="12" markerHeight="12" refX="9" refY="6" orient="auto"><path d="M0 0 L12 6 L0 12 z" fill="#ffbf7c"/></marker>
 <style>text{font-family:Inter,Arial,sans-serif;fill:#f5f4ee}.muted{fill:#bfd0dc}.title{font-size:36px;font-weight:800}.subtitle{font-size:18px}.step{font-size:20px;font-weight:700}.body{font-size:15px}.card{fill:url(#cardv5);stroke:#6a91a8;stroke-width:2}.arrow{stroke:#ffbf7c;stroke-width:3;fill:none;marker-end:url(#arrv5)}</style>
</defs>
<rect width="1440" height="900" fill="url(#bgv5)"/>
<text x="70" y="78" class="title">SOLARA BAY: AFTERGLOW · V5 EVIDENCE GATES</text>
<text x="70" y="115" class="subtitle muted">Scope-complete specification → verified implementation → measured release decision</text>
<rect x="70" y="170" width="380" height="150" rx="22" class="card"/>
<text x="100" y="214" class="step">01 · AUDIT &amp; FREEZE SCOPE</text>
<text x="100" y="253" class="body muted">Evidence matrix · P0–P3 priorities</text><text x="100" y="279" class="body muted">No speculative feature expansion</text>
<rect x="530" y="170" width="380" height="150" rx="22" class="card"/>
<text x="560" y="214" class="step">02 · AUTHOR CONTENT</text>
<text x="560" y="253" class="body muted">Mission/activity IDs · district contracts</text><text x="560" y="279" class="body muted">NPC and interaction rules · assets</text>
<rect x="990" y="170" width="380" height="150" rx="22" class="card"/>
<text x="1020" y="214" class="step">03 · BUILD A VERTICAL SLICE</text>
<text x="1020" y="253" class="body muted">One end-to-end feature path</text><text x="1020" y="279" class="body muted">Save-safe · accessible · tested</text>
<path d="M450 245 H520 M910 245 H980" class="arrow"/>
<path d="M1180 320 V390 H1080" class="arrow"/>
<rect x="760" y="390" width="610" height="160" rx="22" class="card"/>
<text x="795" y="434" class="step">04 · REPRODUCE &amp; HARDEN</text>
<text x="795" y="474" class="body muted">Seeded scenarios · replay · save recovery · security tests</text>
<text x="795" y="502" class="body muted">Browser matrix · performance percentiles · memory soak</text>
<path d="M760 470 H670 V630 H450" class="arrow"/>
<rect x="70" y="630" width="380" height="155" rx="22" class="card"/>
<text x="100" y="675" class="step">05 · RELEASE DECISION</text>
<text x="100" y="715" class="body muted">P0/P1 clear · build hash · known issues</text><text x="100" y="742" class="body muted">licenses · support · rollback</text>
<rect x="530" y="630" width="380" height="155" rx="22" class="card"/>
<text x="560" y="675" class="step">06 · SHIP EXACT ARTIFACT</text>
<text x="560" y="715" class="body muted">Promote tested build from staging</text><text x="560" y="742" class="body muted">version assets · recovery path</text>
<rect x="990" y="630" width="380" height="155" rx="22" class="card"/>
<text x="1020" y="675" class="step">07 · MAINTAIN</text>
<text x="1020" y="715" class="body muted">Bug triage · save migrations</text><text x="1020" y="742" class="body muted">patches · rollback · support</text>
<path d="M450 706 H520 M910 706 H980" class="arrow"/>
<text x="70" y="845" class="body muted">A specification is not implementation. Every gate requires real artifacts, reproducible tests and honest status.</text>
</svg>
```

## Appendix — V5 content completeness matrix SVG source

```xml
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="960" viewBox="0 0 1440 960" role="img" aria-labelledby="title desc">
<title id="title">Solara Bay V5 content coverage matrix</title>
<desc id="desc">A planning matrix connecting campaign missions, side activities, district life, progression, persistent state and testing evidence.</desc>
<defs>
 <linearGradient id="bga" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101827"/><stop offset="1" stop-color="#25364c"/></linearGradient>
 <style>text{font-family:Inter,Arial,sans-serif;fill:#f4f4ef}.head{font-size:34px;font-weight:800}.sub{font-size:17px;fill:#bdcad8}.label{font-size:19px;font-weight:700}.small{font-size:14px;fill:#c5d2dd}.box{fill:#203d57;stroke:#7792a7;stroke-width:2}.core{fill:#634b39;stroke:#e7b37c;stroke-width:2}.line{stroke:#e8b980;stroke-width:3;fill:none}</style>
</defs>
<rect width="1440" height="960" fill="url(#bga)"/>
<text x="70" y="78" class="head">V5 · CONTENT COMPLETENESS IS MORE THAN MISSION COUNT</text>
<text x="70" y="115" class="sub">Every player activity must connect to world identity, progression, persistence and test evidence.</text>
<rect x="510" y="170" width="420" height="120" rx="18" class="core"/>
<text x="720" y="215" class="label" text-anchor="middle">PLAYER CORE LOOP</text><text x="720" y="250" class="small" text-anchor="middle">Explore · interact · choose · act · earn · progress</text>
<rect x="75" y="380" width="360" height="150" rx="18" class="box"/>
<text x="255" y="425" class="label" text-anchor="middle">MAIN CAMPAIGN</text><text x="255" y="464" class="small" text-anchor="middle">Character arcs · mission graphs</text><text x="255" y="491" class="small" text-anchor="middle">Consequences · recovery · finale</text>
<rect x="540" y="380" width="360" height="150" rx="18" class="box"/>
<text x="720" y="425" class="label" text-anchor="middle">SIDE ACTIVITIES</text><text x="720" y="464" class="small" text-anchor="middle">Races · services · delivery · discovery</text><text x="720" y="491" class="small" text-anchor="middle">Challenges · replay · medals</text>
<rect x="1005" y="380" width="360" height="150" rx="18" class="box"/>
<text x="1185" y="425" class="label" text-anchor="middle">LIVING DISTRICTS</text><text x="1185" y="464" class="small" text-anchor="middle">NPC routines · services · landmarks</text><text x="1185" y="491" class="small" text-anchor="middle">Ambient events · traffic · interiors</text>
<path d="M720 290 V335 H255 V370 M720 335 V370 M720 335 H1185 V370" class="line"/>
<rect x="75" y="650" width="360" height="150" rx="18" class="box"/>
<text x="255" y="695" class="label" text-anchor="middle">PROGRESSION &amp; ECONOMY</text><text x="255" y="734" class="small" text-anchor="middle">Money · properties · vehicles</text><text x="255" y="761" class="small" text-anchor="middle">Reputation · unlocks · collections</text>
<rect x="540" y="650" width="360" height="150" rx="18" class="box"/>
<text x="720" y="695" class="label" text-anchor="middle">PERSISTENT WORLD</text><text x="720" y="734" class="small" text-anchor="middle">Stable IDs · saves · migrations</text><text x="720" y="761" class="small" text-anchor="middle">Seeds · consequences · recovery</text>
<rect x="1005" y="650" width="360" height="150" rx="18" class="box"/>
<text x="1185" y="695" class="label" text-anchor="middle">VERIFICATION</text><text x="1185" y="734" class="small" text-anchor="middle">Playtests · replay · performance</text><text x="1185" y="761" class="small" text-anchor="middle">Security · accessibility · release</text>
<path d="M255 530 V640 M720 530 V640 M1185 530 V640" class="line"/>
<path d="M435 725 H530 M900 725 H995" class="line"/>
<text x="70" y="880" class="small">Do not count content as launch-ready until its mechanics, assets, consequences, recovery and tests exist.</text>
</svg>
```


# Full V5 Appendix — V5 Remaining-Gap Audit

# SOLARA BAY: AFTERGLOW — V5 Remaining-Gap Audit

**Specification:** V5.0 · 3 December 2026  
**Baseline reviewed:** V4 master plan and V4 starter ZIP  
**Executable baseline:** 0.1.0 vertical slice; V5 is documentation and validation design, not a new playable build.

## 1. Executive finding

V4 already describes most major open-world categories. The remaining problem is not that the project needs an unlimited number of new features. It is that several important areas are mentioned but not yet pinned down enough to implement consistently, measure, debug or ship. V5 closes those specification gaps and then freezes scope.

V5 adds detail in eight areas:

1. A measurable content-completeness matrix so “many missions and activities” becomes an authored, testable release target.
2. A complete interaction grammar for NPCs, vehicles, doors, services, props and environmental events.
3. Deterministic simulation rules and replayable test scenarios for reproducing bugs.
4. Transactional save, migration, backup, import and recovery contracts.
5. Threat modelling for imported saves, content files, dependencies, build artifacts and browser execution.
6. Explicit performance and compatibility budgets tied to named reference hardware and browser configurations.
7. Player support, release operations, patching and rollback procedures.
8. A final scope lock that prevents the plan from expanding indefinitely.

This is a completeness audit, not a claim that any of these systems are already implemented.

## 2. What is already covered by V1–V4

The following are already present in the existing specification and should not be re-written as new features without evidence of a gap:

- Original world, cast, story premise and seven planned districts.
- Player movement, driving, vehicles, combat, police response, missions, economy, properties and side activities.
- Weather, day/night, crowds, traffic, factions, reputation, dynamic encounters and world-state consequences.
- UI, map, phone/journal, settings, controller/display support and accessibility direction.
- 3D asset production, character rigs, animation, GLB/GLTF, PBR, audio/radio and asset licensing.
- World streaming, quality tiers, profiling, browser lifecycle, save strategy, deployment and release review.
- First-hour/game-feel design, system integration, content balancing, playtesting and change control.

V5 therefore adds depth only where the previous documents lacked measurable contracts or explicit failure handling.

## 3. Remaining gaps V5 closes

### 3.1 Content completeness and authored variety

**Gap:** High-level content counts exist, but the plan needs a content matrix that makes each mission/activity materially distinct and prevents filler or repeated objective chains.

**V5 requirement:** Define campaign chapter distribution, mission archetypes, activity families, district content minimums, unique set-piece requirements, optional content and completion criteria. Track every item by stable ID, district, prerequisites, mechanics, estimated duration, reward, fail/retry behaviour, asset/audio needs and test coverage.

### 3.2 NPC interaction grammar and systemic affordances

**Gap:** NPC schedules and reactions are described, but the player-facing vocabulary and priorities for all world interactions need one contract.

**V5 requirement:** Standardize inspect, talk, greet, request help, offer help, purchase, enter/exit, use, sit, pick up, activate, cancel and context-sensitive actions. Define when an NPC ignores, responds, refuses, becomes alarmed, flees or requests assistance. All actions must have range, line-of-sight, input, feedback, interruption and accessibility rules.

### 3.3 Reproducible simulation and debugging

**Gap:** Seeded generation is mentioned, but reproducible bug reports need stable random streams, fixed simulation ticks, event logs and a replay/test harness.

**V5 requirement:** Separate simulation time from render time; use subsystem-specific seeds; record input commands and key world events; allow a test scenario to replay under the same build and seed. Do not promise bit-identical physics across browsers/GPUs. Aim for deterministic game rules and reproducible scenario setup; record environment details for any remaining nondeterminism.

### 3.4 Save-data durability

**Gap:** IndexedDB, migration and recovery are planned, but the save format needs transactional writes, backup rotation, checksum validation, imported-file limits and safe failure behaviour.

**V5 requirement:** A save must never be partially committed. Maintain a previous known-good save, version every schema, validate data before applying it, reject unknown/malformed values safely, and provide user-visible export/restore instructions. No network or account is required.

### 3.5 Security and software supply chain

**Gap:** Browser security and license recording are included, but the project needs a concrete threat model and build-provenance process.

**V5 requirement:** Threat-model imported saves, malformed assets, hostile strings, cross-site scripting, dependency compromise, typosquatting, malicious build scripts, path traversal in archives, accidental secrets and unreviewed remote requests. Pin dependencies, commit a genuine lockfile, audit license obligations, produce an SBOM for release candidates and review advisories before updates. Do not run untrusted scripts or imported executable content.

### 3.6 Performance targets that can be tested

**Gap:** V4 correctly says not to promise perfect FPS, but the project still needs initial target profiles and an agreed measurement method.

**V5 requirement:** Name reference test profiles, resolution, browser, GPU/driver, quality setting, scene, camera and test duration. Record average plus p50/p95/p99 frame time, 1% low where meaningful, CPU/GPU bottlenecks, draw calls, visible triangles, texture estimates, memory trend, long tasks and context-loss events. Targets below are provisional engineering goals, not guarantees.

### 3.7 Browser/runtime resilience

**Gap:** Browser lifecycle is covered, but the game needs explicit user-facing fallbacks for unsupported graphics, storage quota exhaustion, audio blocked by autoplay rules, tab suspension and failed chunk downloads.

**V5 requirement:** Provide a capability screen, safe low-quality mode, retry/cancel controls, save warning when storage is unavailable, clear error IDs, diagnostic export and a graceful exit path. Do not trap the player behind a blank canvas.

### 3.8 Player support and maintenance

**Gap:** Release/rollback is included, but no support workflow exists for players to describe a bug without sending private data.

**V5 requirement:** Add a local diagnostic export with build ID, browser/GPU capability summary, recent non-sensitive errors and a redaction preview. It must not include account identifiers, browsing history, file paths, arbitrary local files or personal data by default. Provide known-issues, recovery and update notes.

## 4. V5 priority classification

| Priority | Meaning | Examples |
|---|---|---|
| P0 | Data loss, crash, security exploit, progression blocker or broken core input | Corrupt save recovery, import validation, WebGL loss handling |
| P1 | Needed to make the promised single-player game complete and reliable | Content matrix, NPC interaction grammar, replayable core test route |
| P2 | Important polish and support improvements | Diagnostic export, extended language QA, additional browser coverage |
| P3 | Deferred or separate product scope | Multiplayer, cloud accounts, UGC/mod downloads, online leaderboards, live-service economy, VR, mobile parity |

## 5. Systems explicitly deferred

The default game remains a local-first, single-player desktop browser game. V5 does not silently add multiplayer, user accounts, cloud services, telemetry, ads, paid items, subscriptions, live operations, user-uploaded mods, public chat, online leaderboards or VR. These require new privacy, security, moderation, backend, operational and budget decisions. They are outside the current launch scope.

Mobile browsers may be evaluated as a later compatibility target, but desktop is the primary release target until touch controls, thermal behaviour, memory and GPU performance are demonstrated on actual devices.

## 6. Final gap conclusion

After V5, the specification should be treated as **scope-complete for the defined desktop, offline, single-player release target**. This does not mean the game is implemented, content-complete or release-ready. New feature categories require evidence from implementation or playtesting and must pass the V5 change-request template. The main work after V5 is building, testing, measuring and refining the defined game—not generating V6 feature lists by default.

## 7. Acceptance evidence

V5 is accepted as a planning package only when:

- All V5 documents and prompt packs are linked in the master and README.
- Prompts 00–72 are contiguous across V2–V5 packs.
- Content, interaction, save, replay, security and performance contracts have clear acceptance tests.
- Deferred systems are explicitly listed.
- The asset manifest and archive pass structural validation.
- `BUILD_STATUS.md` continues to state that the executable game is build 0.1.0 and new V5 systems are designed only.



# Full V5 Appendix — V5 Game Content and Activity Completeness Matrix

# V5 Game Content and Activity Completeness Matrix

## 1. Purpose

This document turns broad content intentions into a measurable authoring contract. It does not force the game to hit arbitrary counts at the cost of quality. The proposed numbers are planning ranges; final counts may be reduced when playtesting shows that variety, production quality or performance would suffer.

## 2. Campaign structure target

Proposed launch target: **25–35 authored main missions**, organized into a clear opening, rising conflict, turning point, late-game escalation and resolution. A smaller complete campaign is better than an unfinished long campaign.

Every main mission record must contain:

- Stable unique ID and display title.
- Narrative purpose and character/faction involved.
- Player fantasy and primary mechanic.
- Location/district and time/weather constraints.
- Entry conditions and prerequisites.
- Objective graph with explicit success, fail, abort and checkpoint nodes.
- Dialogue/subtitles and localization keys.
- Required actors, vehicles, props, models, animations and audio.
- Expected duration range and difficulty tag.
- Reward, costs and one-time reward key.
- Consequence/story flags and recovery route.
- Replay policy and whether persistent consequences are replay-safe.
- Test scenarios, including mission interruption and save/reload.

### Suggested chapter distribution

| Chapter band | Share of campaign | Purpose |
|---|---:|---|
| Opening | 15–20% | Teach essential verbs and introduce the city, protagonist and first contact |
| Rising conflict | 25–30% | Introduce factions, vehicle range, service loops and consequences |
| Midpoint | 15–20% | Change the player's understanding of the central conflict |
| Escalation | 20–25% | Combine previously learned systems and increase stakes |
| Finale/epilogue | 10–15% | Resolve arcs, provide post-story free roam and preserve completion state |

Percentages are guidance, not hard-coded rules. The narrative lead must ensure that mandatory systems are introduced before a mission requires them.

## 3. Activity family coverage

Each launch activity family needs at least one fully playable end-to-end example before adding many variants. Candidate families:

| Family | Examples | Required variation |
|---|---|---|
| Driving challenges | Street race, time trial, precision route, stunt route | Route shape, vehicle class, traffic/weather, medal conditions |
| Delivery/courier | Timed delivery, fragile cargo, multi-stop route | Time pressure, route planning, optional bonus, vehicle fit |
| Service/emergency | Taxi, rescue, fire response, tow/recovery | Dispatch, passenger/objective handling, escalation and resolution |
| Boat/air activities | Harbour race, delivery, navigation challenge | Water route, current/weather, docking or landing precision |
| Investigation/story side jobs | Search, evidence, contact meeting, tailing | Clue discovery, stealth/social choices, different outcomes |
| Collection/exploration | Hidden landmarks, photo viewpoints, unique finds | Discovery method, district identity, reward type |
| Property/business | Garage service, venue task, business supply chain | Recurring but bounded decisions, no idle grind requirement |
| Skill/arcade activities | Original mini-games, range/precision challenges | Scoring, mastery tiers, replay value |

Do not fill the world with dozens of identical “drive to marker” missions. Each family must use a distinct mechanic or meaningful constraint.

## 4. District content contract

Each of the seven planned districts must have:

- A recognizable silhouette and two or more signature landmarks.
- A safe navigation route and at least one alternate route or shortcut.
- A unique mix of road types, pedestrian spaces and traffic rules.
- At least one useful player service or activity hub.
- Authored ambient scenes that communicate local identity.
- District-specific NPC/traffic population profiles.
- A small set of discoverables that reward observation rather than random searching.
- A performance budget and chunk boundary definition.
- Entry/exit routes that do not trap the player if streaming fails.
- At least one test route for vehicle, on-foot and streaming checks.

Interior count is driven by gameplay value. Every accessible door must lead to a real destination, a clearly marked locked state or a justified decorative facade. Never imply an interior is accessible when it is not.

## 5. Mission variety and quality scoring

Score each authored mission from 0–2 in the following categories:

1. Narrative contribution.
2. Mechanical uniqueness.
3. Location/district use.
4. Character/faction development.
5. Player choice or skill expression.
6. Pacing and clarity.
7. Replay/recovery robustness.
8. Asset/audio readiness.

A mission cannot be marked launch-ready if it fails any critical category (clarity, recovery, objective graph, licensing or test coverage), regardless of total score. A high score does not replace actual playtesting.

## 6. Content ID and data rules

- IDs are stable, namespaced and never derived from translated display text.
- Display strings are localization keys, not hard-coded UI copy in data.
- Content references resolve to real asset IDs or explicitly marked pending assets.
- Mission graphs must be acyclic unless a loop node is explicitly declared and bounded.
- Every branch has an exit or recovery route.
- Reward keys are unique and idempotent.
- Activities have cooldown and repeat rules.
- A save from an older content version must not reference deleted IDs without migration or a compatibility tombstone.

## 7. Completion and post-story

Completion UI must distinguish:

- Main story completion.
- Side activity completion.
- District exploration.
- Collectibles discovered.
- Challenges/medals.
- Vehicle/property collection.
- Achievements.

Post-story free roam must not reset the player's vehicles, property, currency or achievements. Replay must not duplicate one-time rewards or permanently overwrite story outcomes.

## 8. Acceptance tests

- Every launch mission has a validated objective graph and a full test record.
- Every activity family has at least one implemented and tested representative before content multiplication.
- A player can finish the critical path without purchasing optional items or completing optional content.
- No district contains inaccessible markers, broken nav links or unresolvable content IDs.
- All completion percentages are derived from authoritative content IDs, not hard-coded display numbers.
- Localization key coverage is complete for all launch UI, mission objectives and subtitles.
- Every required asset is present, licensed and validated, or the content is not counted as launch-ready.



# Full V5 Appendix — V5 NPC Interaction and World Affordance Specification

# V5 NPC Interaction and World Affordance Specification

## 1. Purpose

A living city needs consistent interactions, not just moving scenery. This document defines how the player recognizes, starts, interrupts and completes interactions with people, vehicles, services and world objects.

## 2. Universal interaction contract

Each interactable exposes:

- Stable entity ID and interaction type.
- World position, interaction radius and optional facing direction.
- Line-of-sight or visibility requirement where appropriate.
- Prompt key and input hint for keyboard/controller.
- Priority score when multiple candidates overlap.
- Required state and blocking reason.
- Start, progress, cancel, success and failure states.
- Animation, audio, UI and camera feedback hooks.
- Accessibility alternative (hold/toggle/assist) where needed.
- Save/persistence policy and event ID for logging.

Interaction selection must be stable. The nearest valid candidate is not always the best candidate: mission-critical contacts, doors and current objectives may receive priority, but the player must never be shown a prompt for an object behind a wall or outside a reasonable angle.

## 3. Player-facing verbs

The launch interaction vocabulary should be small, predictable and reusable:

| Verb | Typical targets | Rules |
|---|---|---|
| Inspect | Signs, objects, clues, landmarks | Short text/audio response; does not unexpectedly change world state |
| Talk | Contacts, shopkeepers, witnesses, service NPCs | Dialogue state, subtitles and cancel/skip behaviour |
| Greet | Ambient NPCs | Optional brief reaction; never blocks movement for long |
| Ask / offer help | NPCs and encounter actors | Context-specific request; may create or decline an encounter |
| Use | Machines, terminals, tools, service points | Requires clear state, cost if any and success/failure feedback |
| Enter / exit | Vehicles, buildings, transport | Validate occupancy, door/seat availability and transition safety |
| Purchase / sell | Shops, garages, property terminals | Price confirmation, insufficient-funds path, transaction ledger and cancel |
| Pick up / drop | Collectibles, mission props, equipment | Ownership, capacity, physics and persistence rules |
| Activate | Switches, mission objects, environmental devices | Explicit state transition and feedback |
| Sit / rest | Benches, safehouse furniture | Optional; must not be required for basic recovery unless clearly taught |
| Cancel | Any multi-step interaction | Returns to a safe state without charging or granting a partial reward |

Do not add an interaction verb unless it is used by a real gameplay system.

## 4. NPC response states

Use state machines with explicit transition conditions. Example generic response states:

`Ambient → Noticed → Aware → Responding → Resolved`

Possible branches include `Ignore`, `Help`, `Refuse`, `Flee`, `CallForHelp`, `Panic`, `ReturnToRoutine` and `Unavailable`. NPCs must not become omniscient. Perception depends on distance, visibility, hearing, context, relationship and current activity.

NPC response priorities:

1. Mission-critical scripted behaviour reserved by an active mission.
2. Immediate safety response to a nearby critical event.
3. Current conversation/service interaction.
4. Local world event or crowd reaction.
5. Routine schedule.

When an NPC cannot respond because a higher-priority state owns it, present a believable response or a clear unavailable state instead of dropping the input.

## 5. Object and service affordances

- Doors identify whether they are open, locked, decorative or mission-gated.
- Vehicles identify seats, ownership, lock/alarm, mission reservation and damage state.
- Shops show opening status, stock state and prices before purchase.
- Garages show supported vehicle types and capacity before storing a vehicle.
- Pickups show whether inventory capacity is available.
- Mission props cannot be silently removed by unrelated physics or cleanup.
- Destructible props use deterministic state transitions and bounded debris/particle budgets.
- Objects outside simulation range may use simplified states but must preserve player-visible outcomes.

## 6. Input and feedback consistency

- One primary interact action; context selection may use a secondary action only when taught.
- Keyboard and controller prompts are generated from the active input device.
- Hold duration, double-tap and repeat behaviour are configurable where practical.
- Cancel never causes a purchase, mission failure or reward.
- Interaction animations can be skipped or safely interrupted where appropriate.
- Audio cues have visual equivalents for important information.
- Important status is never communicated by colour alone.
- A reduced-motion mode avoids camera shake, unnecessary zoom and excessive animated prompts.

## 7. Interaction conflict resolution

When two interactions compete, compute candidates from valid radius, view angle, visibility, context and priority. Use a small hysteresis window so the prompt does not flicker between nearby targets. Log the chosen entity ID in debug mode. Never rely on DOM element order as game interaction priority.

## 8. Acceptance scenarios

- Approach two nearby interactables; prompt priority remains stable and explainable.
- Attempt to interact through a wall; no invalid interaction begins.
- Start and cancel a purchase; money and inventory remain unchanged.
- Start dialogue while a mission objective updates; both states resolve without a stuck input.
- Enter a vehicle with an occupied or mission-reserved seat; a clear reason is displayed.
- NPCs react to visible/audible events but do not react through solid walls without a designed hearing rule.
- Switch input from keyboard to controller during an interaction; prompts and navigation update safely.
- Save/reload during a persistent interaction state; the game returns to a safe, documented state.



# Full V5 Appendix — V5 Simulation Determinism, Replay and Save-Data Contract

# V5 Simulation Determinism, Replay and Save-Data Contract

## 1. Scope

This contract makes bugs reproducible and saves resilient. It does not require bit-identical physics on every browser/GPU. Deterministic promises apply to game rules, content selection, mission decisions and test scenarios where controlled inputs are available.

## 2. Time model

- Render using `requestAnimationFrame` and measured render delta.
- Advance gameplay simulation using a fixed timestep with a bounded catch-up count.
- Interpolate visual transforms between simulation states.
- Clamp or pause simulation after tab suspension; never simulate minutes of catch-up in one frame.
- Pause or safely transition audio and input when the page becomes hidden.
- Use simulation ticks for timed objectives, cooldowns and scheduled state changes.

The simulation clock and wall-clock time must be separate. Do not use a render frame count as game time.

## 3. Randomness and stable IDs

- Use a project-seeded PRNG for gameplay selection.
- Give each subsystem a derived seed (traffic, encounters, ambient NPCs, collectible placement) so one random draw does not shift every other system.
- Never call raw `Math.random()` inside authoritative simulation paths.
- Persist the world seed and any generated stable entity IDs that must survive reload.
- Use stable IDs for missions, actors, vehicles, pickups, properties and reward transactions.
- Keep cosmetic randomness separate from gameplay randomness.

## 4. Reproducible scenario format

A test/replay scenario should record:

- Game build ID and content version.
- Browser name/version, OS, GPU/driver where available and graphics preset.
- World seed and scenario seed.
- Initial save fixture or clean-start flag.
- Player spawn, district, time, weather and mission state.
- Input command sequence with simulation tick offsets.
- Optional checkpoints containing key state hashes.
- Expected outcome assertions, not just a visual recording.

A replay should make it possible to reproduce a bug from a clean fixture. If physics diverges, record the first divergence and enough context to debug it rather than claiming deterministic playback succeeded.

## 5. Event and transaction rules

- Domain events have unique IDs and schema versions.
- Reward, purchase, sale, mission completion and achievement grants are idempotent.
- Event consumers validate payloads before applying state changes.
- UI reads state; it does not authoritatively grant currency, items or mission rewards.
- Cross-system event order is explicit for same-tick conflicts.
- Mission-critical entities are reserved while required.
- Cleanup and streaming cannot remove persisted entities or pending transactions.

## 6. Save storage contract

Preferred browser persistence: IndexedDB for structured saves, with a small settings store and a user-initiated export. The exact storage technology may change only with documented reasons and migration.

Each save contains:

- `schemaVersion`, `contentVersion`, `buildId`, `savedAt`.
- Player transform/health/currency/inventory/appearance.
- Mission, chapter, relationship and faction state.
- Owned vehicle/property/business records.
- World flags and persistent discoveries.
- Achievement and challenge progress.
- World-generation seed and only the dynamic world state needed to restore continuity.
- A checksum or integrity marker over canonical serialized content.

Do not serialize render objects, GPU resources, transient particles, active audio nodes or full NPC simulation internals.

## 7. Transaction, backup and recovery requirements

1. Validate an in-memory save candidate.
2. Serialize to a versioned canonical representation.
3. Write to a staging record.
4. Read back and verify checksum/schema.
5. Promote staging to current only after validation.
6. Preserve at least one previous known-good generation.
7. Remove obsolete generations only after the new save is confirmed.

If quota is exhausted or IndexedDB is blocked, show a clear warning and retain the last known-good save. Never show “Saved” before the commit succeeds.

## 8. Import/export security

- Export only when the player explicitly requests it.
- Import requires explicit confirmation and displays the target slot/overwrite consequence.
- Enforce maximum file size and allowed JSON structure.
- Reject prototype-pollution keys, unknown executable fields, non-finite numbers, invalid IDs, out-of-range coordinates and invalid inventory counts.
- Never evaluate imported strings as JavaScript, HTML or shader source.
- Parse into a temporary model and validate completely before replacing the active save.
- Keep a rollback copy of the target slot until the import is verified.

## 9. Migration

Every schema version needs a deterministic migration function and a fixture from the previous supported version. Migrations must be idempotent or run exactly once with a durable version update. If migration fails, preserve the source save and offer export/recovery; do not silently reset progress.

## 10. Acceptance tests

- Replaying the same seeded scenario produces the same mission outcomes and event IDs on the same build/test environment.
- Tab suspension does not cause runaway timers, teleporting traffic or mission timeout jumps.
- Duplicate completion events cannot grant duplicate rewards.
- Simulated storage quota failure leaves the previous save readable.
- A corrupt or oversized import is rejected without changing the current slot.
- Each migration fixture converts to the expected current schema.
- A failed migration preserves the original save for recovery.
- Closing/reloading immediately after a save request does not corrupt the committed record.



# Full V5 Appendix — V5 Security, Privacy, Supply-Chain and Data Threat Model

# V5 Security, Privacy, Supply-Chain and Data Threat Model

## 1. Security objective

Solara Bay is designed as a local-first, single-player browser game. It should not require an account, game server, telemetry service or remote content feed for core gameplay. V5 formalizes the risks created by a browser runtime, third-party dependencies, asset files and save import/export.

## 2. Assets and trust boundaries

| Asset / boundary | Trust assumption | Required control |
|---|---|---|
| Game source and build scripts | Trusted only after repository review | Protected branches, reviewed changes, pinned tooling |
| npm dependencies | Third-party code; not inherently trusted | Lockfile, license/advisory review, minimal dependencies |
| GLB/GLTF, images, audio and fonts | Data, not executable code | Format validation, size limits, origin/license record |
| Imported save files | Untrusted user-supplied data | Strict schema validation, limits, safe migration |
| Local browser storage | May be corrupted, cleared or unavailable | Transactional writes, backup generation, recovery UI |
| Dialogue/mission strings | Content may contain markup-like text | Text-only rendering, escaping, schema checks |
| Build output and hosting | Distribution trust boundary | HTTPS for hosting, immutable versioned assets, build hash |
| Diagnostic export | User-controlled file | Preview/redaction, opt-in creation, no automatic upload |

## 3. Threat scenarios and mitigations

### Malformed or malicious save import

Threats: oversized files, deeply nested JSON, prototype-pollution keys, invalid numeric values, unexpected fields, invalid IDs or crafted strings.

Controls: file-size/depth limits, allowlisted schema, finite-number checks, ID references validation, text escaping, temporary parse model and transactional replacement. Never execute imported content.

### Content and asset abuse

Threats: huge textures, malformed meshes, extreme vertex/index counts, decompression bombs, path traversal in archives, unsupported audio formats and malicious SVG/script payloads.

Controls: allowlisted formats, asset budgets, dimension/vertex limits, safe decoder versions, static SVG validation/sanitization, no arbitrary archive extraction and build-time asset validation. SVGs used as images must not be embedded as active untrusted HTML.

### Web injection

Threats: dialogue, mission text, filenames or settings rendered as HTML; unsafe `innerHTML`; unsafe URL navigation.

Controls: use text nodes/textContent for content strings, avoid unsafe HTML sinks, validate internal URLs and never insert arbitrary user strings into DOM markup, CSS, shader source or script contexts.

### Dependency compromise

Threats: typosquatting, dependency takeover, malicious postinstall script, compromised transitive package or vulnerable version.

Controls: keep dependencies minimal, pin exact versions, generate and commit a real lockfile, use `npm ci` for CI, review dependency diffs and lifecycle scripts, inspect advisories, document licenses and generate an SBOM for release candidates. Do not install a package only because an AI suggests it.

### Data loss or privacy leakage

Threats: browser storage eviction, quota failure, unintended telemetry, diagnostic export exposing paths or profile data.

Controls: local-only defaults, no hidden requests, user-visible storage status, rotating save backup, redaction preview and documented retention. Do not include browser history, arbitrary local file paths or personal identifiers in logs.

## 4. Security headers and runtime policy

For hosted release, configure HTTPS and an appropriately tested Content Security Policy. Avoid unsafe inline scripts where practical; use Vite-generated hashes/nonces or external bundled files. Set safe MIME types, prevent directory listing and avoid exposing source maps publicly unless intentionally published. Service worker scope and cache versioning must be constrained to the game origin and path.

The exact CSP must be tested against Three.js, shaders, worker usage and asset loading; do not paste a restrictive policy that silently breaks the game. Record the effective policy in the deployment checklist.

## 5. Dependency and build provenance

Every release candidate should record:

- Source commit or immutable source archive hash.
- Node and npm versions used.
- Lockfile hash.
- Production build command and exit status.
- Dependency inventory/SBOM.
- Asset manifest and asset license/provenance status.
- Build artifact SHA-256.
- Test report and known issues.

Use a clean checkout and `npm ci`. Do not claim reproducibility until two clean builds have been compared and any non-reproducible timestamps/hashes are understood.

## 6. Privacy rules

- No account, analytics, ads, trackers, telemetry or cloud saves by default.
- No remote requests for gameplay content unless explicitly documented and approved.
- If performance diagnostics are offered, keep them local and user-triggered.
- Diagnostic export requires preview and confirmation.
- Explain the browser storage limitation: the player can lose local data by clearing browser storage or changing browser profiles, so export/backup is important.

## 7. Legal and consumer review boundary

Maintain a record of title/logo review, asset and font licenses, music/voice rights, attribution, content descriptors, age-rating assessment, privacy notice, support contact and applicable storefront/host policies. These are preparation tasks; this document does not constitute legal advice or a certification. Obtain qualified human review before commercial distribution.

## 8. Security acceptance tests

- Fuzz save import with malformed, deep, oversized and unexpected JSON.
- Confirm dialogue/mission text cannot inject markup or script.
- Confirm malformed SVG and unsupported asset files are rejected at validation time.
- Confirm the game makes no unapproved network requests during offline core gameplay.
- Run dependency and license inventory for every release candidate.
- Confirm diagnostic export is opt-in, previewable and redacted.
- Confirm CSP and browser security headers do not break legitimate assets or workers.
- Confirm no secrets, signing keys or private credentials are present in repository/build output.



# Full V5 Appendix — V5 Rendering, Performance and Platform Budgets

# V5 Rendering, Performance and Platform Budgets

## 1. Goal

“Runs smoothly” must become a measured target. Performance depends on browser, OS, drivers, GPU, CPU, resolution, thermals and background workload. No universal FPS guarantee is valid without actual tests.

## 2. Supported release target

**Primary target:** desktop browsers with WebGL 2, keyboard/mouse and gamepad support. 1920×1080 is the baseline display target. High-DPI and ultrawide are supported through responsive viewport/HUD rules, then verified on actual devices.

**Secondary targets:** other desktop browsers after they pass the compatibility matrix. Mobile browsers are experimental until touch controls, thermal throttling, memory, browser lifecycle and GPU performance are measured. WebGPU may be evaluated as an optional future renderer, but WebGL 2 remains the compatibility baseline unless a deliberate engine migration is approved.

## 3. Reference test profiles

These are proposed QA classes, not statements about any user's hardware:

| Profile | Illustrative test class | Resolution / preset | Target |
|---|---|---|---|
| Low | Older 4-core desktop CPU, 8 GB RAM, entry-level/integrated GPU that supports WebGL 2 | 1280×720 / Low | Stable 30 FPS class with no repeated severe stalls |
| Mid | 6-core desktop CPU, 16 GB RAM, mainstream discrete GPU | 1920×1080 / Medium or High | Stable 60 FPS class in the representative district slice |
| High | Modern 8-core desktop CPU, 32 GB RAM, modern discrete GPU | 2560×1440 / High | 60 FPS target with higher visual quality |

Record the exact hardware, OS, browser, driver and power mode on each run. Do not infer results from a GPU name alone.

## 4. Initial performance acceptance targets

The following are provisional gates for the representative vertical slice and must be tuned after the first real performance capture:

- Mid profile: p95 frame time near or below 16.7 ms during normal traversal; p99 below 33.3 ms except documented one-off loading events.
- Low profile: p95 frame time near or below 33.3 ms at 720p Low; controls remain responsive during streaming.
- No repeated shader compilation hitch in the middle of a mission.
- No sustained input delay or runaway frame-time growth after a 30–60 minute soak.
- No continuous memory growth after repeatedly entering/exiting a district chunk.
- Loading, saving, mission transitions and texture uploads must be instrumented separately from steady-state gameplay.

These are test goals, not claims that the current prototype meets them.

## 5. Required measurements

Capture at minimum:

- Average FPS and p50/p95/p99 frame time.
- 1% low where the sample methodology is valid.
- Main-thread CPU time, long tasks and simulation tick cost.
- GPU frame time where tooling exposes it.
- Draw calls, visible triangles, shader/material switches and shadow casters.
- Texture dimensions/format and estimated GPU memory.
- Geometry buffer counts and chunk count.
- Asset transfer/decode time and first-interactive time.
- JavaScript heap trend where available, not as a substitute for GPU memory.
- Context-loss events, asset failures and console errors.

Every capture must record build ID, scene, camera position/route, weather/time, entity density, graphics preset, resolution and hardware/browser environment.

## 6. Rendering strategy

- Instancing/batching for repeated static and simple animated props.
- LOD and impostors for distant buildings, trees and crowds.
- Frustum and occlusion culling where measured benefit exceeds CPU cost.
- Chunk streaming with bounded concurrency, cancellation and disposal.
- Texture atlases/arrays where appropriate; avoid many tiny textures/materials.
- Shadow distance, cascade count and resolution vary by quality preset.
- Dynamic resolution is smoothed and clamped; never oscillates rapidly.
- Post-processing is optional and quality-scalable.
- Shader variants are warmed before high-intensity gameplay where feasible.
- Reduced-motion and low-quality modes must preserve game readability.

## 7. Asset budgets

Every asset type needs explicit budgets for file size, dimensions, triangles, materials, bones, clips and LODs. Use the asset production bible as the baseline and create measured budgets from the first real production character, vehicle and district chunk.

No asset should be accepted solely because it imports. Validate scale, orientation, pivot, collision proxy, material count, skeleton compatibility, texture memory, animation cost and visual readability at gameplay distance.

## 8. Graceful degradation

The game should automatically or manually degrade in this order before sacrificing input responsiveness:

1. Disable expensive post-processing.
2. Reduce shadow quality/distance.
3. Reduce reflections and water quality.
4. Reduce distant crowd/traffic density within game design limits.
5. Reduce render resolution within readability constraints.
6. Use simplified LOD/materials.

Do not silently reduce mission-critical simulation, physics collision or objective logic to preserve a frame-rate number. If the device cannot support the minimum, show a clear compatibility message and offer safe settings.

## 9. Browser/runtime matrix

Test at least one current stable version from each browser family chosen for support (Chromium-based, Firefox, Safari/WebKit if supported) on the actual target operating systems. Verify WebGL 2, audio unlock, keyboard, pointer lock, gamepad, fullscreen, resize/DPR, hidden-tab pause/resume, storage quota, context loss/recovery, asset caching and production hosting path.

A browser family is not “supported” until the tests pass. Label untested combinations as unverified.

## 10. Acceptance tests

- Capture repeatable performance traces for the same seeded route.
- Compare p95/p99 frame time before and after optimization.
- Enter and leave a chunk repeatedly; memory must settle rather than grow without bound.
- Force a chunk download/decode failure; the game remains recoverable.
- Force WebGL context loss where tooling permits; show a recovery path or safe exit.
- Change DPR, fullscreen and window size while playing; HUD and input remain correct.
- Run Low/Medium/High presets and confirm no gameplay rule changes between presets.



# Full V5 Appendix — V5 Player Support and Release Operations

# V5 Player Support and Release Operations

## 1. Purpose

A finished browser game needs a responsible release and maintenance process. This specification keeps the project supportable without introducing accounts, analytics or a live-service backend.

## 2. Release channels

Use three release stages:

1. **Development:** local builds, test content and debug overlays; never presented as a release to players.
2. **Staging/release candidate:** locked content version, clean build, asset/license review, test report and rollback plan.
3. **Production:** versioned static build with immutable hashed assets, release notes and recovery instructions.

Promote the exact tested artifact from staging to production. Do not rebuild a different artifact after approval and call it the same release.

## 3. Versioning

Track separate identifiers:

- App version (semantic versioning or documented equivalent).
- Build ID/commit hash.
- Content version.
- Save schema version.
- Asset manifest version.

A code patch must not accidentally invalidate saves. Any content removal/renaming needs migration or a compatibility mapping.

## 4. Player-facing diagnostics

Provide a local-only diagnostics screen or export action containing only the minimum useful data:

- Build and content version.
- Browser/OS family and graphics capability summary (where available).
- Selected quality preset and resolution class.
- Recent game error IDs and timestamps relative to session start.
- Save status and schema version, but never raw save contents unless the user separately exports a save.
- Asset-load failure IDs.

Before file creation, display a preview and a clear privacy explanation. Redact local paths, usernames, arbitrary browser data and any text the player entered unless explicitly selected.

## 5. Known-issues and recovery page

Keep a concise `KNOWN_ISSUES.md` with:

- Affected build/browser/platform.
- Visible symptom.
- Workaround, if safe.
- Whether player progress is at risk.
- Fix status and target build.

Provide user-readable recovery instructions for failed save load, storage cleared, controller not detected, WebGL unavailable and stuck mission states.

## 6. Patch and rollback process

- Every production release has an immutable artifact hash.
- Keep the previous known-good production build available for rollback.
- Use versioned asset filenames and manifest references.
- A service worker, if adopted, must not serve incompatible code and assets from different releases.
- Test upgrade from the previous supported release using representative old save fixtures.
- If a release corrupts saves or blocks progression, rollback code/content first and preserve player data for migration.

## 7. Support triage severity

| Severity | Definition | Response priority |
|---|---|---|
| Critical | Data loss, security flaw, crash on launch, broad progression block | Stop release / rollback |
| High | Main story blocker, repeated crash, core controls unusable | Hotfix priority |
| Medium | Optional mission/activity broken, major visual/performance issue | Scheduled patch |
| Low | Cosmetic, text, minor alignment or non-blocking polish | Normal backlog |

Do not collect remote telemetry to operate this process. Support can use user-supplied reproduction steps and optional redacted diagnostics.

## 8. Release notes

Every release note should state:

- Version/build ID.
- New features actually implemented.
- Fixes and known issues.
- Save migration behaviour.
- Browser/platforms actually tested.
- Any removed or changed content.
- Asset/license/dependency changes relevant to distribution.

Do not list planned roadmap items as if shipped.

## 9. Human approval gates

Before a public commercial release, require human sign-off for IP/trademark, asset/music/voice/font/dependency licenses, age rating/content descriptors, privacy statement, accessibility claims, support contact and hosting security. V5 prepares evidence but does not certify legal compliance.



# Full V5 Appendix — V5 Scope Lock and Evidence Policy

# V5 Scope Lock and Evidence Policy

## 1. Scope definition

V5 defines the planned launch product as an **original, desktop-first, local-first, single-player browser open-world action-driving game**. The target is broad genre coverage and a complete original experience—not a one-to-one recreation of GTA Vice City and not a promise to reproduce every commercial feature ever shipped in an open-world game.

## 2. Scope-complete does not mean implemented

Use these status labels everywhere:

- `Not started`
- `Designed only`
- `In progress`
- `Implemented — unverified`
- `Verified on stated setup`
- `Blocked`
- `Deferred`

A prompt, document, concept image, SVG, screenshot, stub, mocked button or generated file does not make a feature implemented. A feature is verified only when the real runtime behaviour, relevant automated/manual tests, environment and result are recorded.

## 3. Change request template

A new feature proposal must explain:

1. Player problem/value.
2. Exact flow, states and failure behaviour.
3. Priority (P0–P3).
4. Dependencies and system owners.
5. Content/asset/audio/animation/localization cost.
6. CPU/GPU/memory/download and compatibility cost.
7. Save schema and migration impact.
8. Security/privacy/IP/licensing impact.
9. Accessibility impact.
10. Acceptance tests and playtest evidence.
11. What will be removed, reduced or postponed to make room.

Reject vague proposals such as “make it more realistic”, “add everything” or “make graphics perfect” unless they are converted into observable requirements.

## 4. Deferred systems

These remain outside the current release unless separately approved: multiplayer/co-op, cloud accounts/saves, online leaderboards, public chat, user-generated downloadable content/mods, mod scripting, monetization, ads, subscriptions, analytics/trackers, live operations, VR, native mobile parity and dedicated servers.

Do not add network APIs, authentication, secrets or moderation infrastructure as a side effect of a gameplay task.

## 5. Implementation rule after V5

After the V5 planning gate, all work is implementation-led. The next task must be selected from the dependency-ordered implementation backlog and tied to a vertical slice. If a new gap is discovered, record evidence, severity and a bounded change request. Do not create V6 just because a new optional feature sounds attractive.

## 6. Release gate

No release candidate may pass without:

- All P0/P1 tests passing.
- Complete critical-path campaign playthrough from a clean save.
- Save backup/import/migration/recovery tests.
- Security and dependency/license review.
- Performance evidence on named reference setups.
- Browser/input/accessibility compatibility results.
- No known progression soft-locks or unrecoverable data loss.
- Build hash, asset manifest, known issues and rollback plan.
- Human review of legal/ratings/privacy and support requirements.

## 7. Scope freeze

Once the first fully representative district and campaign chapter pass their playtests, freeze launch scope for that milestone. Only P0/P1 issues may interrupt. P2 items go to a scheduled backlog; P3 stays deferred. V5 is the last planned broad completeness pass before the implementation cycle.



# Full V5 Appendix — V5 NVIDIA Nemotron Prompt Pack (Prompts 58–72)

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



# Full V5 Appendix — V5 Changelog

# V5 Changelog

## V5.0 — 3 December 2026

- Audited the actual V4 archive and retained the existing source project as the base.
- Added a measurable main-campaign, activity-family and district content matrix.
- Added a consistent NPC, prop, vehicle and service interaction grammar.
- Added fixed-step simulation, subsystem seeds, replay scenarios and idempotent event rules.
- Added transactional save, backup, migration, import and recovery requirements.
- Added a browser/content/dependency/build supply-chain threat model.
- Added reference performance profiles, frame-time metrics and graceful-degradation rules.
- Added local diagnostics, player support, release channels and rollback requirements.
- Added final scope lock: desktop-first, offline/local-first, single-player; multiplayer, cloud, UGC, monetization, analytics and VR remain deferred.
- Added 15 prompts (58–72), bringing the complete sequence to 73 prompts (00–72).
- Added two original planning SVG diagrams and updated the asset manifest.

**Implementation note:** V5 is a documentation/specification expansion. The executable prototype remains build 0.1.0.

# V6 Appendices — Final Engineering and Production Closure



# Full V6 Appendix — V6_FINAL_GAP_AUDIT.md

# SOLARA BAY: AFTERGLOW — V6 Final Gap Audit

**Version:** V6.0 · 3 December 2026  
**Baseline:** V5 specification package + executable build 0.1.0  
**Purpose:** close the remaining engineering and production contracts that are easy to leave implicit.

## 1. Finding

V5 is broad enough in feature coverage for the defined desktop-first, local-first, offline, single-player product. The most important remaining weaknesses are not more headline gameplay features. They are cross-cutting contracts that can make a large game fragile even when every feature has a design document:

1. Requirements traceability from player promise to code, assets, tests and release evidence.
2. Architecture boundaries and migration away from a single large runtime module.
3. Large-world coordinate precision, streaming cancellation, nav/physics continuity and memory ownership.
4. Runtime state ownership during pause, cutscenes, focus loss, WebGL loss, storage failure and recovery.
5. Animation/audio interaction contracts and accessibility-safe feedback.
6. Data-driven content pipeline validation, localization completeness and versioned content bundles.
7. A layered test lab, seeded scenario catalogue, defect severity policy and representative vertical-slice gates.
8. Operational release gates, data migrations and asset cache compatibility.

V6 adds these missing contracts. It does not declare them implemented.

## 2. V6 does not expand product scope by default

The defined product remains an original desktop browser, offline/local-first, single-player open-world action-driving game. Multiplayer, cloud saves/accounts, public chat, online leaderboards, user-generated downloadable mods, monetization, ads, analytics, VR, dedicated servers and native mobile parity remain deferred unless a separate product decision approves them.

Do not copy GTA assets, names, characters, maps, missions, dialogue, music, brands or distinctive protected expression. Use genre-level inspiration and original work only.

## 3. Gaps and closure criteria

| Gap | V6 closure document | Priority | Evidence required |
|---|---|---:|---|
| Feature-to-code/test traceability | `V6_REQUIREMENTS_TRACEABILITY_AND_ARCHITECTURE_CONTRACTS.md` | P0 | Every P0/P1 requirement has stable ID, owner, module, test and status |
| Architecture/module contracts | Same | P0 | Module dependency graph, public interfaces and no hidden circular ownership |
| Large-world coordinate and streaming | `V6_WORLD_SCALE_STREAMING_AND_PHYSICS_CONTRACT.md` | P0 | Repeated district traversal, origin shift, stream cancellation and memory soak tests |
| Runtime state and fault recovery | `V6_RUNTIME_STATE_AND_FAILURE_RECOVERY.md` | P0 | State transition tests for focus loss, permissions, storage and graphics failure |
| Animation/audio state consistency | `V6_ANIMATION_AUDIO_AND_FEEDBACK_CONTRACT.md` | P1 | Transition matrix and interrupted-action regression tests |
| Content build/localization data quality | `V6_CONTENT_PIPELINE_AND_LOCALIZATION_QA.md` | P1 | Schema validation, missing-key report, string length and RTL fixtures |
| Test lab/vertical slice gates | `V6_TEST_LAB_AND_VERTICAL_SLICE_GATES.md` | P0 | Clean, repeatable campaign slice and defect evidence |
| Platform/data/release lifecycle | `V6_PLATFORM_DATA_AND_RELEASE_LIFECYCLE.md` | P1 | Clean install, update, rollback, cache and save migration tests |

## 4. Explicit design risks discovered from the current baseline

- The current prototype's primary runtime is concentrated in `src/main.js`. This is acceptable for a small proof of concept, but not as the final architecture for the planned systems. Refactor incrementally, preserving a runnable build after each extraction.
- The current save is a simple localStorage prototype. The V5 transactional IndexedDB design is still a future implementation and must be migrated from the old save format without silently discarding player data.
- The procedural world is currently small. Seven districts require chunk boundaries, stable world coordinates, cancellation and memory ownership before scale-out.
- A browser game must explicitly handle pointer lock, audio unlock, focus, fullscreen, WebGL context loss and storage availability; none may be assumed granted.
- The original concept image is not a 3D asset. Each production model, material, rig and audio file still requires a real import and runtime validation.

## 5. Priority definitions

- **P0:** data loss, crash, broken input, softlock, security boundary failure, progression blocker, unbounded memory/resource leak.
- **P1:** required for the representative district/campaign slice to be credible and testable.
- **P2:** important polish, expanded platform/language coverage or efficiency improvement.
- **P3:** optional or explicitly deferred product scope.

## 6. V6 completion definition

V6 is accepted as a planning layer when all linked specs exist, prompt IDs 00–88 are contiguous, SVGs/manifest/links/archive validate, the master and README link every new document, and `BUILD_STATUS.md` continues to distinguish documentation from runtime code.

V6 is **not** a claim that the game is content complete, production built, smooth on all hardware or released. That requires the implementation and test gates in the linked specifications.


# Full V6 Appendix — V6_REQUIREMENTS_TRACEABILITY_AND_ARCHITECTURE_CONTRACTS.md

# V6 Requirements Traceability and Architecture Contracts

## 1. Purpose

Every player-facing promise must be traceable from the master specification to a data definition, runtime owner, asset bundle, test and release evidence. This prevents features from being “completed” in a prompt while the actual runtime still contains a mock or an unconnected button.

## 2. Stable requirement identifiers

Use IDs that do not change when files move:

- `SB-CORE-####`: core game/runtime.
- `SB-PLAYER-####`: player/input/camera/accessibility.
- `SB-WORLD-####`: districts, streaming, environment and navigation.
- `SB-AI-####`: NPC, traffic, factions and police.
- `SB-VEH-####`: vehicle/transport.
- `SB-MISS-####`: missions, story and activities.
- `SB-PROG-####`: progression/economy/save.
- `SB-UI-####`: interface/feedback/localization.
- `SB-ART-####`: art, animation, VFX and audio.
- `SB-PLAT-####`: browser, security, compatibility and release.

Requirement IDs are immutable. A requirement can be split only by creating child IDs and retaining a parent relationship. Never reuse an ID for different behaviour.

## 3. Required traceability record

Each requirement record must include:

```json
{
  "id": "SB-VEH-0001",
  "title": "Enter and exit a driveable vehicle",
  "status": "Designed only",
  "priority": "P0",
  "playerValue": "The player can use a world vehicle and return to on-foot control",
  "specRefs": ["V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md#..."],
  "moduleOwner": "VehicleInteractionSystem",
  "dataIds": ["vehicle.sedan.basic"],
  "assetIds": ["vehicle.sedan.basic.glb", "anim.player.enter_vehicle"],
  "testIds": ["IT-VEH-001", "E2E-CORE-004"],
  "saveImpact": "owned/mission vehicle state only",
  "localizationKeys": ["interaction.enter_vehicle", "interaction.exit_vehicle"],
  "dependencies": ["SB-PLAYER-0001", "SB-WORLD-0001"],
  "evidence": [],
  "owner": "unassigned"
}
```

Allowed status values: `Not started`, `Designed only`, `In progress`, `Implemented — unverified`, `Verified on stated setup`, `Blocked`, `Deferred`. Evidence must identify a build hash, test output, environment, date and responsible reviewer. A screenshot alone is not enough for behaviour that must be tested.

## 4. Definition of done for a feature

A feature is only “verified” when all relevant conditions pass:

1. It works in the real browser runtime, not a static mock.
2. It has a stable requirement ID and module owner.
3. It has validated data and required asset dependencies.
4. It respects pause, death/recovery, mission transitions and save/load where applicable.
5. It supports defined keyboard/mouse and gamepad input paths where required.
6. It emits correct feedback/audio/animation and has a localization key.
7. It has automated tests at the appropriate level and a manual scenario for player feel.
8. It does not create softlocks, duplicate rewards, invalid persistent state or unbounded resource growth.
9. It has a named performance profile and meets its budget on the claimed hardware.
10. Its status and evidence are recorded in the traceability register and `BUILD_STATUS.md`.

## 5. Target module boundaries

Refactor the current monolithic entry point incrementally toward these responsibilities. This is a target, not a mandate to create empty files in advance:

| Module | Owns | Must not own |
|---|---|---|
| `app/Bootstrap` | capability checks, startup, fatal/recoverable startup flow | game rules |
| `app/RuntimeState` | authoritative app/game state transitions | rendering implementation |
| `core/Clock` | fixed-step simulation clock, pause/suspension rules | wall-clock UI formatting |
| `core/EventBus` | versioned domain events and ordering | business logic hidden inside listeners |
| `input/InputRouter` | keyboard, mouse, pointer lock and gamepad abstraction | direct mission reward changes |
| `world/WorldStreamer` | chunk lifecycle, cancellation, activation and disposal | save authority |
| `world/CoordinateSpace` | persistent world coordinates and local origin rebasing | content definitions |
| `world/Navigation` | road graph/navmesh queries and stuck recovery | rendering state |
| `entities/Player` | player state, movement and interaction intent | DOM/HUD updates |
| `entities/Vehicles` | vehicle state, physics interface and ownership interactions | mission completion rewards |
| `ai/Agents` | NPC/traffic/police state and budgets | UI strings |
| `missions/MissionRuntime` | objective graph, prerequisites, fail/retry/resume | direct localStorage writes |
| `progression/Economy` | authoritative local currency/inventory/reward transactions | display formatting |
| `persistence/SaveRepository` | versioned storage, transactions and migration | Three.js object serialization |
| `presentation/Renderer` | Three.js scene, camera, effects and asset disposal | authoritative save state |
| `presentation/AnimationAudio` | animation graph and audio buses | progression authority |
| `ui/` | views, menus, HUD and accessible focus | world simulation truth |
| `diagnostics/` | local metrics, logs, replay capture and export preview | remote telemetry |

## 6. Dependency rules

- Dependencies point inward toward stable interfaces; presentation must not become the source of game truth.
- Avoid circular imports. Enforce a one-way dependency graph and validate it in CI.
- No module may register global listeners without a matching disposal/unsubscribe path.
- Every async load carries a generation/request token. A stale result must not attach after the player has left the district or the runtime state changed.
- Systems communicate through typed interfaces or versioned events with explicit owners. Do not use arbitrary stringly-typed global events as an untracked integration layer.
- A listener failure must be isolated and reported; one optional UI effect must not prevent a mission transaction from completing.
- Keep Three.js renderer objects outside serializable domain models.

## 7. Event contract

Every domain event requires `eventId`, `eventType`, `schemaVersion`, `simulationTick`, `sourceId`, `payload`, and an explicit producer/consumer owner. Reward-bearing events must be idempotent. For simultaneous events, define priority/order in one central contract. Never let UI animation completion be the authoritative signal for awarding cash or mission completion.

## 8. Architecture migration strategy

1. Add tests around existing controls, mission completion and save behavior.
2. Extract one cohesive subsystem at a time behind an interface.
3. Keep a runnable build after each extraction.
4. Compare before/after behaviour with the same seeded scenario.
5. Remove old code only after parity tests pass.
6. Avoid a “rewrite everything” prompt. Do not create placeholder modules that are never imported.

## 9. Required architecture tests

- No circular dependency in the application module graph.
- No direct `localStorage` or IndexedDB access outside persistence modules.
- No direct DOM writes from simulation/AI modules.
- No rewards granted from presentation callbacks.
- All global listeners, timers, animation loops and GPU resources have explicit owners and disposal tests.
- Stale asynchronous chunk/model loads cannot resurrect disposed entities.
- A feature traceability report contains no P0/P1 requirement with an empty owner or missing test plan.


# Full V6 Appendix — V6_WORLD_SCALE_STREAMING_AND_PHYSICS_CONTRACT.md

# V6 World Scale, Streaming and Physics Contract

## 1. Goal

The planned seven-district city must remain stable as the player travels far from the initial origin. Browser rendering uses finite-precision numbers; large world coordinates, unbounded active entities and stale async loads can cause jitter, memory leaks or visible pop-in. V6 makes scale and lifecycle explicit before the city is expanded.

## 2. Coordinate model

- Persistent world identity uses stable district/chunk IDs and double-precision logical coordinates (or an equivalent high-range representation in the domain layer).
- Rendering and local physics use coordinates near a moving local origin.
- Origin rebasing updates every registered transform owner atomically: player, camera, vehicles, NPCs, particles that remain active, physics proxies, audio emitters and navigation debug geometry.
- Persistent save data stores logical positions and stable IDs, never raw Three.js world transforms.
- Rebase only at controlled simulation boundaries; do not shift halfway through a physics step or while a mission/vehicle transaction is being committed.
- Keep a clear coordinate conversion API. Directly subtracting an origin in random modules is forbidden.

## 3. Chunk lifecycle

Every district chunk follows a validated lifecycle:

`Unloaded → Requested → Loading → Validating → Ready → Active ↔ Dormant → Disposing → Unloaded`.

Failure may transition to `FailedRecoverable`, from which retry/backoff or a visible safe fallback is possible. Each request carries a monotonically increasing generation token. When a chunk is no longer needed, cancel fetch/decode work where possible; any late result must be discarded and its resources disposed.

A chunk record contains:

- stable `chunkId`, district ID, build/content version and source manifest;
- world bounds and neighbour references;
- required and optional asset dependencies;
- collision, navigation, spawn and mission-critical data references;
- active/dormant entity policy;
- memory estimate and measured memory cost;
- unload eligibility and persistence rules.

## 4. Streaming rings and simulation tiers

Define configurable rings around the player, measured in chunk distance and estimated cost rather than only fixed radius:

- **Near:** full collision, active player/vehicle physics, mission-critical AI, high animation/audio detail.
- **Middle:** simplified collision where necessary, reduced-frequency AI, simplified animation, no unnecessary per-frame updates.
- **Far:** static LOD/impostors, low-cost ambient simulation or deterministic schedule advancement; no full physics.
- **Unloaded:** no scene objects or GPU allocations. Persistent state remains in the save/domain model only where needed.

Mission-critical actors and destinations can request a temporary residency lease. Leases must have timeouts and be released on success, failure, cancel or mission cleanup. Avoid pinning entire districts unintentionally.

## 5. Navigation and roads

- Road graph nodes/edges have stable IDs, lane direction, width, speed class, turn restrictions and connectivity validation.
- Every driveable road segment must connect to the intended graph or be explicitly decorative.
- Pedestrian navigation must define sidewalks, crossings, restricted areas and off-mesh transitions.
- Navigation queries must tolerate chunk boundaries; neighbours should be loadable without a visible hard cut.
- AI agents need stuck detection, bounded recovery attempts, safe despawn/respawn rules and mission-critical protection.
- Validate that each authored mission route has a reachable path for its required vehicle/movement class.

## 6. Physics and collision

- Fixed simulation timestep with bounded catch-up; rendering interpolation is separate.
- Define collision layers and masks for player, vehicles, pedestrians, traffic, props, mission triggers and environment.
- Static world collision uses simplified proxies; visual meshes are not the default physics collider.
- Vehicle handling exposes testable parameters: mass class, acceleration, braking, steering response, traction, suspension approximation and damage state.
- Surface material and weather may affect grip only within tested bounded ranges. Avoid hidden random grip changes.
- Ensure the player cannot be trapped indefinitely between dynamic actors, walls or vehicle wrecks. Provide safe unstuck/recovery behavior that does not exploit mission rewards.
- Every physics body, constraint, query object and broadphase resource has an owner and disposal path.

## 7. Chunk memory and GPU resource ownership

Track geometry, materials, textures, shadow maps, render targets, audio buffers, animation mixers, event subscriptions and physics resources. Reference-count or otherwise prove shared-resource ownership. A chunk unload must dispose only resources it owns and must not destroy shared assets still referenced elsewhere.

Repeated traversal test: enter/leave the same chunk at least 20 times under a fixed scenario; entity counts, GPU resource estimates and JS heap must stabilize within the agreed tolerance. A single rising heap sample is not proof of a leak; use repeated traces and browser tooling.

## 8. Failure handling

- If a required asset fails, use a compatible fallback and show a non-blocking notice where appropriate.
- If a mission destination chunk cannot load, retain a safe objective state and offer retry/abandon; do not silently complete the mission.
- If collision/nav data is invalid, mark the chunk unavailable in development and fail the content build. In release, fail safely rather than letting the player fall through the world.
- If streaming is slower than the player, use a tested loading boundary, road closure, transition tunnel or temporary low-detail proxy.

## 9. Acceptance tests

- Traverse district boundaries on foot and in a fast vehicle without transform jitter or one-frame origin mismatch.
- Trigger multiple overlapping chunk loads, then reverse direction; stale results must not reappear.
- Cancel and retry a chunk while the tab is hidden/resumed.
- Run mission routes across at least two chunk boundaries.
- Confirm road/pedestrian graph connectivity for every release chunk.
- Repeat chunk entry/exit 20 times; resource totals settle and shared assets remain valid.
- Teleport via developer tools across far coordinates; origin conversion preserves relative positions within tolerance.
- Simulate missing collision/nav/visual assets and confirm visible safe recovery.


# Full V6 Appendix — V6_RUNTIME_STATE_AND_FAILURE_RECOVERY.md

# V6 Runtime State and Failure Recovery Contract

## 1. Why this matters

A browser game does not control all permissions or lifecycle events. Pointer lock, audio playback, fullscreen, persistent storage and WebGL can fail or be revoked. The runtime must always know whether the player is in a menu, active game, pause, cutscene, loading, recoverable fault or safe exit state.

## 2. Authoritative state machine

Required top-level states:

- `BOOT`: parse config, verify runtime and capability checks.
- `MAIN_MENU`: no world simulation; UI/gamepad navigation available.
- `LOADING`: cancelable load transaction with progress and fallback.
- `PLAYING`: simulation and player input active.
- `PAUSED`: simulation frozen; pause UI owns navigation input.
- `CUTSCENE`: controlled camera/animation/audio with skip policy; simulation rules explicit.
- `MISSION_TRANSITION`: commit outcome/reward once, then load next state.
- `RECOVERABLE_ERROR`: visible error with retry, return-to-menu or safe exit.
- `GRAPHICS_LOST`: stop render-dependent work and attempt renderer recovery where supported.
- `SAFE_EXIT`: stop loops/listeners, commit only confirmed saves, release resources.

Substates such as photo mode, map, phone or inventory must declare which top-level state they belong to and which simulation/input domains they pause.

## 3. Transition contract

Every transition defines:

1. Trigger and allowed source states.
2. Input ownership before/during/after transition.
3. Simulation clock behavior and timer policy.
4. Audio bus behavior (duck, pause, continue or stop).
5. Camera and animation ownership.
6. Save/transaction boundary.
7. Loading cancellation and cleanup.
8. Error fallback and return path.
9. Localization keys and accessible announcement.
10. Automated transition test ID.

Transition guards prevent duplicate submit, double reward, entering a vehicle during a cutscene, pausing during a save promotion or restarting a disposed mission.

## 4. Browser lifecycle events

Handle `visibilitychange`, `pagehide`, `pageshow`, `resize`, DPR changes, pointer-lock changes, fullscreen changes, gamepad connection/disconnection, audio context suspension and WebGL context lost/restored events. These handlers must route through a single lifecycle coordinator rather than each system adding unrelated global listeners.

When the tab becomes hidden:

- pause or safely suspend simulation according to a documented rule;
- clear accumulated render delta so resume does not cause a huge catch-up;
- release transient input state (e.g., held acceleration/fire) to prevent stuck controls;
- pause/duck nonessential audio;
- preserve pending committed save state; never assume an async save completed merely because `pagehide` fired.

## 5. Permission and capability UX

- Pointer lock is requested only after a clear user gesture and can be denied; show a non-pointer-lock camera fallback.
- Audio starts/resumes only after an allowed user gesture; the game must remain playable while muted.
- Fullscreen is optional and can be exited externally; layout must recover.
- Persistent storage may be unavailable or quota-limited; communicate the current save protection level.
- WebGL context recovery is best effort. If restoration fails, offer reload/safe exit and explain save status; do not claim unsaved progress was preserved.
- WebGL2 unavailable: show a readable compatibility screen and the minimum browser/GPU requirements, not a blank canvas.

## 6. Mission and player recovery invariants

- Every mission has a valid start, active, success, failure, cancel and retry/abandon state where applicable.
- No mission transition may leave the player with locked controls or an invisible objective.
- Death/arrest/vehicle destruction must resolve mission state by an authored rule, not by accidental object deletion.
- A recoverable fault cannot grant mission rewards twice.
- Respawn points must be safe, reachable and outside immediate collision or police spawn overlap.
- If a player becomes trapped, provide an approved recovery action with consequences defined by the game design.

## 7. UI and input focus ownership

Exactly one active owner receives primary navigation input at a time. A modal dialog captures focus and has a documented escape/cancel path. The game canvas must not continue consuming keyboard shortcuts while a text input is focused. Pause/menu focus must remain visible and keyboard/gamepad reachable.

## 8. Acceptance tests

- Deny pointer lock; camera remains usable.
- Block audio autoplay; game starts muted and resumes after a user gesture.
- Deny fullscreen; HUD remains correctly laid out.
- Deny storage or simulate quota exhaustion; old save remains visible and warning is clear.
- Hide/resume the tab while driving; vehicle does not continue accelerating from stale input.
- Lose and restore WebGL context; either recover correctly or reach a safe, informative exit.
- Disconnect controller during a menu and during gameplay; keyboard/mouse fallback works.
- Trigger pause, cutscene skip, mission success and save commit in rapid succession; no duplicate transition/reward.


# Full V6 Appendix — V6_ANIMATION_AUDIO_AND_FEEDBACK_CONTRACT.md

# V6 Animation, Audio and Player Feedback Contract

## 1. Purpose

High animation density is not the same as high animation quality. Every action needs coherent entry, loop, exit, interruption and recovery states. Audio, camera, UI and animation must agree about what the player is doing.

## 2. Animation state contract

For every important action, define:

- entry conditions and required movement/interaction state;
- start, loop, exit, cancel and interrupted clips;
- upper-body/full-body ownership and root-motion policy;
- blend duration and transition priority;
- locomotion speed matching and foot-contact policy;
- weapon/tool/vehicle attachment sockets where relevant;
- fallback clip for missing or incompatible animation;
- LOD/update policy for distant actors;
- save/persistence relevance (normally transient animation phase is not saved).

Priority example: death/arrest recovery > mission-critical cinematic lock > vehicle enter/exit > hit reaction > interaction > locomotion > idle variation. Actual priorities must be authored per state; do not hard-code a universal order that creates uninterruptible controls.

## 3. Interruption matrix

Test animation interruption by: pause, cutscene start/end, ragdoll/recovery, collision, vehicle entry, vehicle exit, mission restart, chunk unload, actor despawn and tab suspension. On interruption, release temporary IK targets, attachments, root-motion locks, audio cues and event subscriptions. Never leave the player permanently in a transition pose.

## 4. Root motion and physics

- Physics/gameplay owns authoritative movement and collision.
- Root motion may be used for selected authored sequences, but must be bounded, collision-aware and cancelable under a documented policy.
- Foot IK and hand IK are presentation adjustments, not a way to hide broken collision.
- Animation frame rate must not control authoritative simulation time.
- The same gameplay state must remain readable when animation quality is reduced.

## 5. Audio architecture

Define buses for master, music/radio, dialogue, ambience, world effects, vehicle, UI and accessibility cues. Each bus has gain, mute, ducking and concurrency policy. Audio emitters have a world-space owner and are disposed when their actor/chunk leaves the active world.

- Avoid clipping; leave mastering headroom and measure peaks/loudness during production.
- Use distance attenuation and priority limits for repeated sounds (traffic, crowds, weapons, alarms).
- Important gameplay information must not rely on audio alone; provide visual/subtitle alternatives.
- Radio/dialogue ducking must be configurable and not mask emergency or mission-critical cues.
- Autoplay denial and missing audio files cannot block gameplay.
- Music, voice, sound effects and fonts require explicit provenance/licensing records.

## 6. Camera, haptics and UI feedback

Define camera shake intensity, duration and opt-out/reduction. Avoid rapid full-screen flashes and uncontrolled FOV changes. Gamepad vibration is optional, bounded and user-configurable. Interaction confirmation, failure, damage, objective updates and wanted escalation each need non-colour-only UI feedback and localization keys.

## 7. Asset acceptance

For each animation/audio asset validate: stable ID, source/provenance, codec/container, sample rate/channels where relevant, duration, loudness/peak, loop points, clip naming, skeleton compatibility, scale, frame rate, bone count, compression, memory estimate, fallback and LOD. Import success alone is not acceptance.

## 8. Acceptance tests

- Interrupt every critical player animation at each documented transition point.
- Enter/exit moving and stationary vehicles and confirm no stuck pose or transform snap.
- Pause/resume during dialogue, radio, siren and ambient loops; no duplicate or leaked audio nodes.
- Stream an actor/chunk out while an audio cue and animation are active; all resources release.
- Reduce animation/audio quality; game rules and important information remain clear.
- Mute all audio; every mission and warning remains understandable visually/subtitle-wise.
- Enable reduced motion; camera feedback remains comfortable and does not break aiming/navigation.


# Full V6 Appendix — V6_CONTENT_PIPELINE_AND_LOCALIZATION_QA.md

# V6 Content Pipeline and Localization QA

## 1. Goal

Mission data, NPC dialogue, world events, UI strings and asset manifests must be authored as validated content, not hidden in random JavaScript branches. A content error should fail the development build with a useful report before it becomes an in-game softlock.

## 2. Content bundle structure

Use versioned, data-driven bundles for:

- story chapters and mission objective graphs;
- side activities and random encounters;
- district/chunk metadata and spawn sets;
- NPC profiles, schedules, faction relationships and dialogue nodes;
- vehicles, handling classes, damage and service definitions;
- economy items, reward tables and purchase rules;
- audio, animation, VFX and localization references;
- achievements, challenges and completion flags.

Every record has stable ID, schema version, source file, owner, status, dependencies, localization references and validation tests. Never use display text as an ID.

## 3. Content validation rules

The validator must detect:

- duplicate or missing IDs;
- invalid references and dependency cycles;
- mission graphs with unreachable objectives or no success/fail/abort exit;
- rewards granted by multiple paths without an idempotency key;
- unreachable district/chunk spawns or missing nav/collision references;
- invalid price/reward ranges, negative inventory counts and non-finite numbers;
- missing animation/audio/texture/model dependencies;
- localization keys absent in the source language;
- hard-coded player-facing strings in runtime files;
- oversized or unsupported assets and broken file references;
- content bundle version mismatch against the save/runtime build.

## 4. Mission graph rules

A mission graph is a directed graph with explicit node and edge IDs. Required checks: all mandatory nodes reachable from the start; every non-repeatable route reaches success/fail/abort; retry returns to a valid checkpoint or full restart; skip/abandon is handled where applicable; optional branches cannot block the critical path; rewards are idempotent and committed once. Include a visualization/export to make authoring review possible.

## 5. Localization design

- English is the initial source language unless the product owner approves another base language.
- Use locale keys and ICU-style or equivalent parameterized messages; do not concatenate fragments of sentences.
- Keep all UI/mission text out of gameplay logic.
- Use font fallback coverage and test accents, punctuation, numerals, long strings and missing glyphs.
- Reserve layout for expansion (e.g. 30–50% longer strings) without clipping critical controls.
- RTL languages such as Urdu or Arabic require true bidirectional text, mirrored layout where appropriate, icon direction review, numeral/date formatting and mixed-direction text tests. Do not claim RTL support because CSS `direction: rtl` was set.
- Subtitle settings include size, background/contrast, speaker labels and timing; important audio-only information must be represented in text or visual cues.
- Localization QA verifies placeholders, plural rules, line breaks, keyboard prompts, voice/subtitle consistency and screenshots at target aspect ratios.

## 6. Content authoring workflow

1. Author record with stable IDs and source language.
2. Validate schema and graph references locally.
3. Review narrative/gameplay uniqueness and age-appropriate presentation.
4. Link required art/audio/animation assets with provenance.
5. Extract localization keys and generate translator context.
6. Build content bundle with content version/hash.
7. Run mission graph simulation and deterministic smoke scenarios.
8. Review in a developer build with debug visualization.
9. Approve only after acceptance evidence and update traceability.

## 7. Acceptance tests

- Duplicate IDs, dangling references and a circular mission graph fail validation with actionable paths.
- Every main mission graph has a reachable success and failure route.
- A missing audio/model/animation reference produces a build error or explicitly allowed fallback.
- No unapproved hard-coded player-facing strings remain in runtime source.
- Long strings and missing glyphs are visible in localization preview tests.
- RTL fixture renders with correct shaping, punctuation, mixed direction and keyboard hints before RTL is advertised.
- A save from an older content version can load only through a defined migration/content compatibility rule.


# Full V6 Appendix — V6_TEST_LAB_AND_VERTICAL_SLICE_GATES.md

# V6 Test Lab and Vertical Slice Gates

## 1. Purpose

Large systems must be tested in small repeatable scenes before they are combined in the full city. A representative vertical slice is a quality gate, not merely a short demo route.

## 2. Test pyramid

- **Static validation:** format, type/lint if configured, package audit, asset manifest, content schemas, localization keys, link/ID validation and dependency graph.
- **Unit tests:** clock, PRNG, economy transactions, mission graph, save schema/migrations, input mapping and coordinate conversions.
- **Integration tests:** player/vehicle interaction, mission rewards, police/witness events, chunk loading, NPC schedule, save/restore and audio/animation lifecycle.
- **Browser end-to-end:** clean start, tutorial, mission critical path, pause/resume, vehicle traversal, save/load, browser permission denial and recoverable errors.
- **Performance/soak:** fixed seed/route, same camera, same quality and named test machine; repeat chunk traversal and 30–60 minute soak.
- **Human playtest:** readability, handling feel, mission pacing, city navigation, difficulty, accessibility and emotional quality.

## 3. Vertical-slice definition

Before scaling to all seven districts, one representative district slice must include:

- one coherent neighbourhood with road and pedestrian navigation;
- one complete player movement and vehicle loop;
- one NPC/service interaction;
- one main mission with authored start, objective graph, success, failure, retry and reward;
- one side activity or random encounter;
- one working police/witness or equivalent systemic response loop;
- one safehouse/service/save flow;
- one day/night or weather variant;
- final-quality representative character, vehicle, building facade/interior, animation, VFX and audio sample;
- working pause/settings, controller/keyboard mapping and accessibility options;
- tested chunk streaming, save recovery and browser lifecycle.

Do not scale content volume before the production pipeline, art quality and runtime budget are proven on this slice.

## 4. Gate definitions

| Gate | Pass condition |
|---|---|
| G0 Architecture | module owners, requirement IDs and dependency direction accepted |
| G1 Playable | no mocked core controls; one loop works from clean start |
| G2 Feature complete | success/failure/retry, save and recovery states exist |
| G3 Content complete | approved art/audio/text, unique content and localization keys linked |
| G4 Verified | automated and manual tests pass on named setup; no open P0/P1 |
| G5 Production candidate | performance/soak/security/accessibility evidence and migration test pass |
| G6 Release | signed artifact/hash, release notes, support/rollback and human approvals complete |

## 5. Defect severity and triage

- **S0 Blocker:** data corruption, security exploit, unrecoverable crash, save destruction or widespread inability to launch.
- **S1 Critical:** campaign softlock, core controls unusable, repeated crash, reward duplication or broken save migration.
- **S2 Major:** activity/core feature broken with workaround, severe visual/audio failure, significant performance regression.
- **S3 Minor:** cosmetic/UI inconsistency, noncritical text or edge case.
- **S4 Polish:** optional refinement with low impact.

Every defect has reproduction steps, build, environment, save/seed fixture, expected/actual result, severity, suspected owner and regression test. Never close “cannot reproduce” without recording attempted environment and seed.

## 6. Golden scenarios

Maintain version-controlled clean fixtures for: first launch, first mission, vehicle enter/exit, police pursuit, mission failure/retry, vehicle destroyed, player recovery, chunk crossing, storage denied, interrupted save, old-save migration, tab suspend/resume, WebGL context failure and controller disconnect. Fixtures must be synthetic and contain no personal data.

## 7. Human playtest protocol

Use consented, structured sessions. Do not fabricate player quotes or telemetry. Record task completion, observed confusion, route errors, mission retries, controls that were not discovered and performance conditions. If collecting any participant information beyond anonymous session notes, obtain informed consent and define retention/deletion. Default project remains no analytics/remote tracking.

## 8. Acceptance tests

- A clean start can complete the slice critical path without developer console commands.
- Every S0/S1 issue blocks the gate.
- Every golden scenario has a stable fixture, seed and expected assertion.
- A regression test is added for each fixed S0/S1 defect.
- One representative vertical slice passes on at least the minimum supported browser/hardware profile before district expansion.
- Playtest claims are linked to raw anonymized observations and method; no invented success percentages.


# Full V6 Appendix — V6_PLATFORM_DATA_AND_RELEASE_LIFECYCLE.md

# V6 Platform, Data and Release Lifecycle

## 1. Build and runtime contract

- Use an actually generated and committed package-manager lockfile. Never hand-write integrity hashes.
- CI must run a clean `npm ci`, static validation, tests and `npm run build` from a clean checkout.
- Record Node/npm versions and build environment. Pin direct dependencies and review transitive changes deliberately.
- Build output must use content-hashed immutable assets; HTML and the asset manifest must revalidate so old clients do not request removed chunk names.
- Every deployment has a build ID, content version, source revision and asset manifest hash.
- The game must run behind a documented static-host configuration with correct MIME types, compression, fallback routing and security headers.

## 2. Browser security headers and web policy

Prepare a least-privilege Content Security Policy based on actual runtime needs. Avoid broad `unsafe-eval`, wildcard script sources and unnecessary remote origins. Set appropriate MIME and nosniff behaviour, referrer policy and framing policy. Test the chosen CSP against the production build; Vite dev server policy is not proof of production policy. Use HTTPS for public deployment and APIs that require secure contexts. The offline/local-first game should not make outbound requests unless explicitly listed, necessary and disclosed.

## 3. Cache, update and rollback

- HTML/manifest revalidate; hashed immutable static assets may be long-cached.
- A new release must never mix an old HTML shell with incompatible runtime chunks indefinitely. Detect stale client/build manifests and offer safe reload.
- Any service worker/PWA cache strategy is opt-in to the release design and must define versioned precache, activation, old-cache cleanup, offline failure and rollback. Do not add a service worker merely because “offline” appears in the product goal.
- A failed deployment can roll back the prior known-good artifact without downgrading or corrupting local saves.
- Save schema migration must be forward-safe and must preserve an exportable backup before any irreversible upgrade.

## 4. Local data ownership and deletion

- Provide clear controls to export, reset or delete local game data.
- Explain that browser profile cleanup, private browsing, storage eviction or device failure may remove local saves.
- Never claim local browser storage is a guaranteed backup. Recommend user-exported backups where appropriate.
- Do not collect or transmit play data, diagnostic logs or save contents by default. Diagnostics are user-initiated, previewable and redacted.
- If remote services are ever proposed, stop and require a new privacy/security/product review; they are outside the current scope.

## 5. Distribution channels

Document differences between local development, private test build, public static web deployment and any future packaged desktop wrapper. Browser capabilities, filesystem access, updates, storage limits and controller APIs differ. Do not claim a desktop executable, Steam build, PWA install or mobile compatibility until a dedicated packaging and acceptance project passes.

## 6. Legal and content release review

Before public release, human reviewers must assess applicable jurisdiction/platform requirements, age-rating process, privacy notice, trademark clearance, asset/music/font/voice licenses, store or host terms, accessibility claims and consumer-facing performance statements. This document is not legal advice and does not assign a specific rating. Never market the game as “GTA Vice City” or imply affiliation with Rockstar Games.

## 7. Acceptance tests

- Clean CI checkout runs lockfile install, static checks, tests and production build.
- Production CSP blocks unlisted external scripts and still permits required local runtime features.
- Stale cache/update scenario produces a safe reload path.
- Rollback to prior build leaves current local save readable or provides explicit migration/export flow.
- Export/reset/delete controls operate on the correct profile/slot and confirm destructive actions.
- Network inspection confirms no unapproved outbound requests.
- Release checklist records a human legal/licensing/privacy review rather than claiming one was performed by an AI agent.


# Full V6 Appendix — V6_SCOPE_AND_IMPLEMENTATION_GATE.md

# V6 Scope and Implementation Gate

## 1. Product definition remains fixed

V6 is the final planned specification layer for the current product definition: an original desktop-first, browser-based, local-first, offline-capable, single-player open-world action-driving game. It is not a direct recreation of GTA Vice City and must not use Rockstar intellectual property without permission.

## 2. What V6 adds

V6 closes implementation contracts: requirement traceability, modular architecture, world-scale precision and streaming, runtime state/recovery, animation/audio lifecycle, content/localization pipeline, test-lab gates and deployment/data lifecycle.

## 3. What V6 does not add

No silent multiplayer, cloud accounts, public chat, online services, monetization, ads, analytics, mod marketplace, user script execution, VR or mobile parity. A new platform/product direction requires a separate feasibility, privacy, security, budget and test plan.

## 4. Prompt execution policy

Prompts 00–88 are a development backlog, not a command to execute every item in one model response. Prompts 00–72 belong to the prior V2–V5 packs; V6 prompts 73–88 add the remaining engineering contracts. Start with the prompt that matches current code and dependency order, not blindly by number if an earlier prerequisite is blocked.

For every prompt, Nemotron must:

- inspect actual code and status before editing;
- make the smallest coherent change;
- preserve currently working controls and save data;
- not create stubs/mocks as a substitute for implementation;
- update traceability, AGENT, README and build status where changed;
- run commands and tests, quote exact outputs and identify environment;
- mark unrun checks as unverified;
- stop when critical blockers occur instead of masking them;
- avoid rewriting unrelated modules.

## 5. First implementation milestone

The first V6 implementation milestone should be architecture-safe, not a new feature sprint:

1. Generate the genuine lockfile and get clean install/build passing.
2. Add tests around the existing vertical slice and current localStorage save.
3. Introduce stable requirement IDs and map the existing prototype honestly.
4. Extract input, mission, persistence and UI ownership from the monolithic `src/main.js` one at a time.
5. Add runtime state coordination and lifecycle tests.
6. Prototype one world chunk with load/cancel/dispose and resource counting.
7. Migrate from the old save only with a tested backup and migration fixture.

Do not begin seven-district expansion until these steps and the V6 vertical-slice gate pass.

## 6. Acceptance rule

V6 is a complete planning package only after document/prompt/link/asset/archive validation. The game itself is release-ready only when V2–V6 launch requirements are implemented and pass the V5/V6 test matrix on named supported hardware and browsers. Planning completion is not a proxy for game completion.


# Full V6 Appendix — NVIDIA Nemotron Prompt Pack (Prompts 73–88)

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


# Full V6 Appendix — Changelog

# V6 Changelog

## V6.0 — 3 December 2026

- Audited V5 and focused on engineering contracts, not adding unlimited headline features.
- Added stable requirement IDs, feature-to-code/test/asset/evidence traceability and target module boundaries.
- Added large-world persistent coordinates, floating-origin prototype requirements, chunk lifecycle, stale-load cancellation and memory ownership.
- Added authoritative runtime state transitions and browser failure/recovery behaviour.
- Added animation/audio interruption, resource ownership and feedback accessibility rules.
- Added data-driven mission/content validation and localization/RTL QA criteria.
- Added test pyramid, golden scenarios, defect severity and representative district vertical-slice gates.
- Added production CSP, immutable asset cache, update/rollback, local data deletion and public release lifecycle requirements.
- Added 16 prompts (73–88), bringing the ordered plan to 89 prompts (00–88).
- Added four original SVG planning diagrams and updated the asset manifest.

**Implementation note:** V6 is a specification and planning update. The executable baseline remains build 0.1.0; no V6 gameplay system is claimed as implemented.


# Full V6 Appendix — Original SVG Source



## v6-requirements-traceability.svg

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="820" viewBox="0 0 1440 820" role="img" aria-labelledby="t d">
<title id="t">Solara Bay V6 requirements traceability pipeline</title><desc id="d">A requirement is traced through design, implementation, assets, automated tests, playtest evidence and release decision.</desc>
<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#101a32"/><stop offset="1" stop-color="#202b48"/></linearGradient><linearGradient id="node" x2="1" y2="1"><stop stop-color="#263c62"/><stop offset="1" stop-color="#182844"/></linearGradient><marker id="a" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L9 3L0 6" fill="#72d5d0"/></marker></defs>
<rect width="1440" height="820" rx="28" fill="url(#bg)"/><text x="70" y="76" fill="#fff" font-size="34" font-family="Arial" font-weight="700">REQUIREMENT → VERIFIED PLAYER VALUE</text><text x="70" y="112" fill="#a9bdd9" font-size="18" font-family="Arial">V6 traceability contract · every shipped promise has an owner and evidence</text>
<rect x="70" y="220" width="180" height="150" rx="18" fill="url(#node)" stroke="#52729e" stroke-width="2"/><text x="160" y="270" text-anchor="middle" fill="#72d5d0" font-size="16" font-family="Arial">STEP 1</text><text x="160" y="310" text-anchor="middle" fill="#fff" font-size="18" font-family="Arial" font-weight="700">Requirement ID</text><rect x="290" y="220" width="180" height="150" rx="18" fill="url(#node)" stroke="#52729e" stroke-width="2"/><text x="380" y="270" text-anchor="middle" fill="#72d5d0" font-size="16" font-family="Arial">STEP 2</text><text x="380" y="310" text-anchor="middle" fill="#fff" font-size="18" font-family="Arial" font-weight="700">Design contract</text><rect x="510" y="220" width="180" height="150" rx="18" fill="url(#node)" stroke="#52729e" stroke-width="2"/><text x="600" y="270" text-anchor="middle" fill="#72d5d0" font-size="16" font-family="Arial">STEP 3</text><text x="600" y="310" text-anchor="middle" fill="#fff" font-size="18" font-family="Arial" font-weight="700">Code owner</text><rect x="730" y="220" width="180" height="150" rx="18" fill="url(#node)" stroke="#52729e" stroke-width="2"/><text x="820" y="270" text-anchor="middle" fill="#72d5d0" font-size="16" font-family="Arial">STEP 4</text><text x="820" y="310" text-anchor="middle" fill="#fff" font-size="18" font-family="Arial" font-weight="700">Asset bundle</text><rect x="950" y="220" width="180" height="150" rx="18" fill="url(#node)" stroke="#52729e" stroke-width="2"/><text x="1040" y="270" text-anchor="middle" fill="#72d5d0" font-size="16" font-family="Arial">STEP 5</text><text x="1040" y="310" text-anchor="middle" fill="#fff" font-size="18" font-family="Arial" font-weight="700">Automated tests</text><rect x="1170" y="220" width="180" height="150" rx="18" fill="url(#node)" stroke="#52729e" stroke-width="2"/><text x="1260" y="270" text-anchor="middle" fill="#72d5d0" font-size="16" font-family="Arial">STEP 6</text><text x="1260" y="310" text-anchor="middle" fill="#fff" font-size="18" font-family="Arial" font-weight="700">Playtest evidence</text><path d="M250 295h34" stroke="#72d5d0" stroke-width="4" marker-end="url(#a)"/><path d="M470 295h34" stroke="#72d5d0" stroke-width="4" marker-end="url(#a)"/><path d="M690 295h34" stroke="#72d5d0" stroke-width="4" marker-end="url(#a)"/><path d="M910 295h34" stroke="#72d5d0" stroke-width="4" marker-end="url(#a)"/><path d="M1130 295h34" stroke="#72d5d0" stroke-width="4" marker-end="url(#a)"/><rect x="510" y="500" width="420" height="180" rx="22" fill="#243a2f" stroke="#72d5d0" stroke-width="2"/><text x="720" y="550" text-anchor="middle" fill="#a7f3d0" font-size="20" font-family="Arial" font-weight="700">RELEASE GATE</text><text x="720" y="590" text-anchor="middle" fill="#fff" font-size="18" font-family="Arial">Verified on named hardware / browser</text><text x="720" y="625" text-anchor="middle" fill="#c7d7ed" font-size="15" font-family="Arial">or blocked / deferred with explicit reason</text><path d="M1260 370V440H930V500" fill="none" stroke="#72d5d0" stroke-width="4" marker-end="url(#a)"/><text x="70" y="760" fill="#a9bdd9" font-size="16" font-family="Arial">No document, prompt, screenshot or mock button counts as implementation evidence.</text></svg>
```


## v6-world-streaming-floating-origin.svg

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" role="img" aria-labelledby="t d"><title id="t">Solara Bay world streaming and floating origin</title><desc id="d">A player remains near the local origin while surrounding world chunks load, activate, become dormant or unload using lifecycle states.</desc><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#111b31"/><stop offset="1" stop-color="#172e46"/></linearGradient><marker id="arr" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L9 3L0 6" fill="#86d5c9"/></marker></defs><rect width="1440" height="900" rx="28" fill="url(#bg)"/><text x="70" y="76" fill="#fff" font-family="Arial" font-size="34" font-weight="700">WORLD STREAMING · LOCAL ORIGIN · CHUNK LIFECYCLE</text><text x="70" y="112" fill="#b8c9df" font-family="Arial" font-size="18">Keep physics stable near the player; keep world identity stable in persistent coordinates.</text>
<g font-family="Arial" text-anchor="middle"><rect x="500" y="185" width="440" height="440" rx="18" fill="#17243a" stroke="#607c9f" stroke-width="2"/><g fill="#253b5b" stroke="#51749b" stroke-width="2"><rect x="520" y="205" width="120" height="120" rx="10"/><rect x="653" y="205" width="120" height="120" rx="10"/><rect x="786" y="205" width="120" height="120" rx="10"/><rect x="520" y="338" width="120" height="120" rx="10"/><rect x="653" y="338" width="120" height="120" rx="10"/><rect x="786" y="338" width="120" height="120" rx="10"/><rect x="520" y="471" width="120" height="120" rx="10"/><rect x="653" y="471" width="120" height="120" rx="10"/><rect x="786" y="471" width="120" height="120" rx="10"/></g><circle cx="720" cy="405" r="50" fill="#a8546d" stroke="#ffd3a1" stroke-width="3"/><text x="720" y="412" fill="#fff" font-size="18" font-weight="700">PLAYER</text><text x="720" y="490" fill="#fff" font-size="16">ACTIVE PHYSICS NEIGHBOURHOOD</text></g>
<g font-family="Arial"><rect x="70" y="210" width="330" height="125" rx="18" fill="#263d5b" stroke="#6685ac"/><text x="95" y="250" fill="#79d8cc" font-size="17">PERSISTENT WORLD SPACE</text><text x="95" y="286" fill="#fff" font-size="17">Stable district + chunk IDs</text><text x="95" y="312" fill="#c2d2e5" font-size="14">Long-lived save references</text><rect x="1040" y="210" width="330" height="125" rx="18" fill="#263d5b" stroke="#6685ac"/><text x="1065" y="250" fill="#79d8cc" font-size="17">LOCAL RENDER SPACE</text><text x="1065" y="286" fill="#fff" font-size="17">Origin shift near player</text><text x="1065" y="312" fill="#c2d2e5" font-size="14">Rebase physics/render transforms</text><path d="M400 270H500M940 270H1040" stroke="#86d5c9" stroke-width="4" marker-end="url(#arr)"/>
<rect x="140" y="700" width="260" height="115" rx="16" fill="#263d5b"/><text x="270" y="740" fill="#fff" text-anchor="middle" font-size="18">UNLOADED</text><text x="270" y="775" fill="#c2d2e5" text-anchor="middle" font-size="14">No live objects / assets</text><rect x="450" y="700" width="260" height="115" rx="16" fill="#263d5b"/><text x="580" y="740" fill="#fff" text-anchor="middle" font-size="18">LOADING</text><text x="580" y="775" fill="#c2d2e5" text-anchor="middle" font-size="14">Cancelable / generation-tagged</text><rect x="760" y="700" width="260" height="115" rx="16" fill="#263d5b"/><text x="890" y="740" fill="#fff" text-anchor="middle" font-size="18">ACTIVE / DORMANT</text><text x="890" y="775" fill="#c2d2e5" text-anchor="middle" font-size="14">Simulate / persist / sleep</text><rect x="1070" y="700" width="260" height="115" rx="16" fill="#263d5b"/><text x="1200" y="740" fill="#fff" text-anchor="middle" font-size="18">DISPOSING</text><text x="1200" y="775" fill="#c2d2e5" text-anchor="middle" font-size="14">Release GPU + event resources</text><path d="M400 756H450M710 756H760M1020 756H1070" stroke="#86d5c9" stroke-width="4" marker-end="url(#arr)"/></g></svg>
```


## v6-runtime-state-recovery.svg

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="880" viewBox="0 0 1440 880" role="img" aria-labelledby="t d"><title id="t">Runtime state and recovery graph</title><desc id="d">Game states for boot, menu, loading, playing, pause, cutscene, recoverable error, WebGL loss and exit.</desc><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#11182d"/><stop offset="1" stop-color="#22314a"/></linearGradient><marker id="arr" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L9 3L0 6" fill="#e4c07a"/></marker></defs><rect width="1440" height="880" rx="28" fill="url(#bg)"/><text x="70" y="76" fill="#fff" font-family="Arial" font-size="34" font-weight="700">RUNTIME STATE MACHINE · NO BLANK-SCREEN TRAPS</text><g font-family="Arial" text-anchor="middle"><g fill="#243c5a" stroke="#6d8bad" stroke-width="2"><rect x="80" y="180" width="210" height="100" rx="16"/><rect x="370" y="180" width="210" height="100" rx="16"/><rect x="660" y="180" width="210" height="100" rx="16"/><rect x="950" y="180" width="210" height="100" rx="16"/><rect x="950" y="390" width="210" height="100" rx="16"/><rect x="660" y="390" width="210" height="100" rx="16"/><rect x="370" y="390" width="210" height="100" rx="16"/><rect x="80" y="390" width="210" height="100" rx="16"/><rect x="80" y="620" width="300" height="110" rx="16"/><rect x="520" y="620" width="300" height="110" rx="16"/></g><g fill="#fff" font-size="19" font-weight="700"><text x="185" y="240">BOOT</text><text x="475" y="240">MAIN MENU</text><text x="765" y="240">LOADING</text><text x="1055" y="240">PLAYING</text><text x="1055" y="450">PAUSED</text><text x="765" y="450">CUTSCENE</text><text x="475" y="450">RECOVERABLE ERROR</text><text x="185" y="450">WEBGL LOST</text><text x="230" y="680">RECOVER / RETRY / SAFE EXIT</text><text x="670" y="680">DIAGNOSTIC / SUPPORT VIEW</text></g><g fill="#b9cce2" font-size="14"><text x="185" y="260">Capabilities check</text><text x="475" y="260">Input + settings</text><text x="765" y="260">Cancelable assets</text><text x="1055" y="260">Active simulation</text><text x="1055" y="470">World + audio safe</text><text x="765" y="470">Skip / resume policy</text><text x="475" y="470">Asset / storage / input</text><text x="185" y="470">Recreate renderer</text></g></g><g fill="none" stroke="#e4c07a" stroke-width="4" marker-end="url(#arr)"><path d="M290 230H370M580 230H660M870 230H950M1055 280V390M950 440H870M660 440H580M370 440H290M185 490V620M475 490V620M820 675H950V440"/></g><text x="70" y="810" fill="#b9cce2" font-family="Arial" font-size="16">Every transition defines input ownership, simulation clock, audio state, save behaviour, recovery action and test case.</text></svg>
```


## v6-vertical-slice-quality-gates.svg

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="820" viewBox="0 0 1440 820" role="img" aria-labelledby="t d"><title id="t">Solara Bay vertical slice quality gates</title><desc id="d">A representative district progresses through prototype, feature complete, content complete, verified, candidate and release gates.</desc><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#11192e"/><stop offset="1" stop-color="#26364b"/></linearGradient><marker id="arr" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L9 3L0 6" fill="#7ed4c9"/></marker></defs><rect width="1440" height="820" rx="28" fill="url(#bg)"/><text x="70" y="76" fill="#fff" font-family="Arial" font-size="34" font-weight="700">VERTICAL SLICE → PRODUCTION QUALITY GATES</text><text x="70" y="112" fill="#b8c9df" font-family="Arial" font-size="18">Do not scale to seven districts before one district proves the complete pipeline.</text><g font-family="Arial" text-anchor="middle"><rect x="65" y="250" width="190" height="210" rx="18" fill="#263d5b" stroke="#6684a8" stroke-width="2"/><text x="160" y="292" fill="#7ed4c9" font-size="16">GATE 1</text><text x="160" y="340" fill="#fff" font-size="18" font-weight="700">Prototype</text><text x="160" y="388" fill="#c6d5e8" font-size="14">One playable loop</text><rect x="290" y="250" width="190" height="210" rx="18" fill="#263d5b" stroke="#6684a8" stroke-width="2"/><text x="385" y="292" fill="#7ed4c9" font-size="16">GATE 2</text><text x="385" y="340" fill="#fff" font-size="18" font-weight="700">Feature complete</text><text x="385" y="388" fill="#c6d5e8" font-size="14">No stubbed actions</text><rect x="515" y="250" width="190" height="210" rx="18" fill="#263d5b" stroke="#6684a8" stroke-width="2"/><text x="610" y="292" fill="#7ed4c9" font-size="16">GATE 3</text><text x="610" y="340" fill="#fff" font-size="18" font-weight="700">Content complete</text><text x="610" y="388" fill="#c6d5e8" font-size="14">Art + audio + text</text><rect x="740" y="250" width="190" height="210" rx="18" fill="#263d5b" stroke="#6684a8" stroke-width="2"/><text x="835" y="292" fill="#7ed4c9" font-size="16">GATE 4</text><text x="835" y="340" fill="#fff" font-size="18" font-weight="700">Verified</text><text x="835" y="388" fill="#c6d5e8" font-size="14">Automated + manual</text><rect x="965" y="250" width="190" height="210" rx="18" fill="#263d5b" stroke="#6684a8" stroke-width="2"/><text x="1060" y="292" fill="#7ed4c9" font-size="16">GATE 5</text><text x="1060" y="340" fill="#fff" font-size="18" font-weight="700">Release candidate</text><text x="1060" y="388" fill="#c6d5e8" font-size="14">Performance + recovery</text><rect x="1190" y="250" width="190" height="210" rx="18" fill="#263d5b" stroke="#6684a8" stroke-width="2"/><text x="1285" y="292" fill="#7ed4c9" font-size="16">GATE 6</text><text x="1285" y="340" fill="#fff" font-size="18" font-weight="700">Release</text><text x="1285" y="388" fill="#c6d5e8" font-size="14">Signed evidence + rollback</text><path d="M255 355h27" stroke="#7ed4c9" stroke-width="4" marker-end="url(#arr)"/><path d="M480 355h27" stroke="#7ed4c9" stroke-width="4" marker-end="url(#arr)"/><path d="M705 355h27" stroke="#7ed4c9" stroke-width="4" marker-end="url(#arr)"/><path d="M930 355h27" stroke="#7ed4c9" stroke-width="4" marker-end="url(#arr)"/><path d="M1155 355h27" stroke="#7ed4c9" stroke-width="4" marker-end="url(#arr)"/></g><rect x="260" y="570" width="920" height="125" rx="20" fill="#23372f" stroke="#7ed4c9" stroke-width="2"/><text x="720" y="615" text-anchor="middle" fill="#a7f3d0" font-family="Arial" font-size="20" font-weight="700">QUALITY RULE</text><text x="720" y="655" text-anchor="middle" fill="#fff" font-family="Arial" font-size="17">A gate advances only with evidence, named owners and no unresolved P0/P1 defects.</text></svg>
```


# Full V6 Appendix — Validation Report

# V6 Handoff Validation Report

**Date:** 3 December 2026  
**Planning version:** V6.0  
**Executable baseline:** 0.1.0  

## Static checks

| Check | Result | Notes |
|---|---|---|
| Existing JavaScript syntax | PASS | `node --check src/main.js`; exit code 0 |
| Package JSON | PASS | Parsed with Python standard library. |
| Asset manifest integrity | PASS | PASS: 15 assets exist; byte counts and SHA-256 hashes match; SVG XML parses. Note: this does not certify licensing, visual quality, GLB quality or browser runtime behaviour. |
| All SVG XML | PASS | Parsed all SVG files with ElementTree. |
| Prompt sequence | PASS | Found 89 prompts; expected 00–88 consecutively. |
| Top-level Markdown local links | FAIL | Checked all top-level `.md` relative links; 1 broken. |

## Not verified / not run

- `npm ci` and lockfile generation: not run in this packaging pass; no lockfile fabricated.
- `npm run build`: not run because dependency installation/build was not verified.
- Live browser/WebGL gameplay: not run.
- GPU/frame-time/memory soak: not run.
- Controller, browser matrix, save migration/recovery, accessibility and full campaign: not run.

## Integrity limitations

This report validates structure and static artifacts. It does not certify the legal status of assets, visual quality, runtime correctness, production readiness or performance. V6 documents and diagrams are design assets. They do not change the executable game version.

