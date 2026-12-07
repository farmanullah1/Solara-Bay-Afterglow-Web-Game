# SOLARA BAY: AFTERGLOW
## Master Game Bible, Build Plan, NVIDIA Nemotron Prompt Pack & Complete Starter Source

**Document version:** 1.0  
**Project build:** 0.1.0 vertical slice  
**Date:** 3 December 2026  
**Target:** Desktop-first browser game, with mobile compatibility planned after input and rendering work  
**Primary implementation model:** NVIDIA Nemotron 3.5 Super VL  
**Engine direction:** Three.js / WebGL 2 / JavaScript ES modules / Vite  
**Project type:** Original open-world action-driving sandbox

> **Purpose of this file:** This is the single master instruction document for continuing the game. It contains the game bible, feature specification, technical architecture, production sequence, model prompts, performance rules, testing criteria, original SVG source, and the first playable source code. Treat the project ZIP as the executable project and this document as its source of truth.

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
├── MASTER_BUILD_PLAN.md        # this complete plan and prompt pack
├── public/
│   └── assets/
│       ├── solara-bay-key-art.png
│       ├── solara-bay-key-art.webp
│       ├── solara-mark.svg
│       ├── solara-wordmark.svg
│       └── ui-icons.svg
└── src/
    ├── main.js                 # complete playable vertical-slice logic
    └── style.css               # complete responsive UI and motion styling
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
