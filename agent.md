# Solara Bay: Afterglow — Codebase Architecture & Agent Guide

## 1. Project Overview

- **App Name:** Solara Bay: Afterglow (`solara-bay-afterglow`, build hash `sb-afterglow-v6-0.1.0`)
- **One-line Description:** A desktop-first, browser-based 3D open-world action-driving game built with Three.js, Rapier3D WASM physics, procedural Web Audio synthesis, and vanilla DOM/CSS UI.
- **Long Description:** Set in a stylized 1986 coastal city ("Solara Bay") divided into seven districts (`Marina Crescent`, `Old Lantern`, `Glassline`, `Palmetto Heights`, `Breakwater Works`, `Sunfield`, and `Coral Keys`), players explore on foot or commandeer land vehicles, speedboats, and a light aircraft; accept 7 multi-objective story missions and 7 replayable side activities; engage in melee combos and hitscan gunplay with cover and ragdolls; collect world health/armor/ammo/cash pickups and 10 vinyl collectibles; evade a 0–5 star police wanted/pursuit system with clinic death respawn and precinct arrest/impound loops; enter four isolated 3D interiors; purchase vehicles, upgrades, weapons, food/clinic items, outfits, and safehouses; customize desktop keybindings and gamepad deadzone/sensitivity; and persist progress locally across 4 IndexedDB save slots (`autosave`, `slot1`–`slot3`).
- **Problem Solved / Target Users:** Delivers an install-free, open-world urban sandbox directly in a WebGL 2 browser without external media CDNs, proprietary game-engine runtimes, or third-party licensed music/art assets. Target users are desktop, gamepad, and mobile-touch browser players, plus developers/agents iterating on the vertical slice.
- **Current Stage:** Playable vertical-slice MVP (`0.1.0` / `v6`). Core rendering, streaming, physics, AI, combat, missions, side activities, pickups, audio, HUD/map/settings, economy, controls, system-interaction contracts, and Schema v3 IndexedDB save systems run end-to-end, while production voice-over, recorded radio stems, and optional GLTF character rigs remain pending (`ASSET_LICENSES.md`), and hardware-GPU benchmarks remain uncaptured in the headless Linux container (`docs/performance-gate-report.md`).

### Repo Layout at a Glance

```text
/
├── index.html                  # Single-page shell; contains all HUD, modal, shop, map, settings, and touch DOM markup
├── package.json                # Node >=22.12.0 ESM manifest (three, @dimforge/rapier3d-compat, vite, stats.js)
├── vite.config.js              # Vite config (host 0.0.0.0, port 3000, ES2022 target, sourcemaps, DEV flag define)
├── bun.lock                    # Dependency lockfile (npm/bun metadata)
├── ASSET_LICENSES.md           # Provenance & license table for procedural audio/textures and PENDING external assets
├── README.md                   # High-level project readme, control table, and V5 planning index
├── agent.md                    # Self-contained codebase architecture & reference guide for AI agents (this file)
├── skills-lock.json            # Local agent skill lockfile (non-runtime)
├── public/assets/              # Original SVGs, key art (.webp/.png), architecture diagrams, and asset-manifest.json
├── src/
│   ├── main.js                 # App entry point; wires DOM refs, UI managers, error ring buffer, and GameApp.init()
│   ├── style.css               # Global stylesheet (HUD layout, modals, theme tokens, @keyframes, responsive/touch rules)
│   ├── app/                    # GameApp orchestrator, InputManager (remappable keys & intents), CameraSettings, EventBus
│   ├── engine/                 # Renderer (WebGL2/CSM), PostProcessor, PhysicsWorld, pools, Telemetry, DayNight, Weather
│   ├── world/                  # Procedural WorldBuilder, WorldStreamer (LOD), DistrictRegistry, DistrictKit, RoadNetwork, Interiors
│   ├── actors/                 # Player/vehicle/boat/plane controllers, Animator/Model, Pedestrian/Traffic/Police AI
│   ├── gameplay/               # MissionSystem, ActivitySystem, PickupSystem, Collectibles, Wanted, TrafficLaw, Combat, Economy, Safehouses
│   ├── audio/                  # Web Audio 8-bus AudioManager + vehicle/siren synthesizer AudioSystem
│   ├── ui/                     # HUD, WeaponWheel, Minimap, MapSystem, SettingsSystem, Dialogue, SubtitleOverlay, TouchControls, MenuFocusManager, debug
│   ├── persistence/            # SaveManager (IndexedDB v3 + backup slots + client prefs) & ContentValidator
│   └── data/                   # Catalogs for missions, activities, vehicles, weapons/armor, shops/food/safehouses, audio, movement
├── tests/core.test.js          # 53 automated tests (unit, Section 14 contract tests, & 5 seeded golden scenarios) using node:test
├── tools/                      # Python asset manifest validator (validate_project_assets.py) & CJS diagnostic scripts
├── docs/                       # performance-gate-report.md, physics/blender docs, V1–V6 design specs & archives
├── prompts/                    # Project prompt packs (non-runtime)
└── archive/                    # Historical snapshots (non-runtime)
```

*(Non-runtime tool config directories `.agents/`, `.claude/`, `.kilo/`, and `.aistudio/` may also exist in the workspace.)*

---

## 2. Tech Stack

| Layer | Technology / Library | Version / Details (from `package.json` & manifests) |
| --- | --- | --- |
| Language | JavaScript (ES Modules, `"type": "module"`, target `es2022`) | Node.js `>=22.12.0`; no TypeScript compiler |
| 3D Rendering | `three` | `0.187.0` (`WebGLRenderer`, `InstancedMesh`, `THREE.LOD`, `CSM`, `EffectComposer`/post passes) |
| Physics | `@dimforge/rapier3d-compat` | `^0.21.0` (WASM rigid bodies, colliders, raycasts; graceful JS fallback if WASM init fails) |
| Build & Dev Server | `vite` | `8.4.1` (`vite --host 0.0.0.0 --port 3000`, `vite build`, `vite preview`) |
| Dev Profiling | `stats.js` | `^0.17.0` (`devDependencies`; strictly gated behind `import.meta.env.DEV`, stripped in prod) |
| Styling | Vanilla CSS (`src/style.css`) | Custom properties, glassmorphic HUD/modals, `@keyframes`, `@media` responsive & touch breakpoints |
| State & Routing | Custom ES6 classes + DOM + `EventBus` | Single-page SPA (`index.html`), URL query flags `?autostart=1`, `?safeMode=1` |
| Persistence | Browser `IndexedDB` + `localStorage` fallback | Centralized in `src/persistence/SaveManager.js` (`solara-bay-db` / `saves`, 4 slots + rotating backups + pref helpers) |
| Audio | Browser Web Audio API | Procedural 8-bus mixer, `ConvolverNode` reverb, 3D `PannerNode` (`AudioManager.js`, `AudioSystem.js`) |
| Testing | Node built-in test runner | `node --test tests/*.test.js` (53 passing tests incl. 5 golden scenarios) + `node --check` syntax checks |
| Linting / Formatting | None configured | No ESLint, Prettier, or `"lint"` npm script in `package.json` |
| Asset Validation | Python 3 stdlib (`tools/validate_project_assets.py`) | Verifies file existence, byte sizes, SHA-256 against `public/assets/asset-manifest.json`, and SVG XML |
| Backend / Cloud DB | None | 100% client-side; no backend API server, auth, or external telemetry endpoints |

---

## 3. Architecture

### High-Level Module & Data Flow

```text
  [index.html DOM] <───(refs)─── [src/main.js] ───(creates)───> [GameApp (src/app/GameApp.js)]
         ^                             │                                   │
         │                             ├─ SettingsSystem / MapSystem       ├─ InputManager + TouchControls + EventBus
         │                             ├─ DialogueSystem / SubtitleOverlay ├─ Renderer + PostProcessor + CSM
         │                             └─ MenuFocusManager (Gamepad)       ├─ DayNightSystem + WeatherSystem
         │                                                                 ├─ PhysicsWorld (Rapier3D) + SpatialGrid2D
         │                                                                 ├─ WorldBuilder + WorldStreamer + InteriorManager
         │                                                                 ├─ PedestrianAI / TrafficAISystem / PoliceController
         │                                                                 ├─ CombatSystem / WantedSystem / TrafficLawSystem
         │                                                                 ├─ MissionSystem / ActivitySystem / PickupSystem
         │                                                                 ├─ EconomySystem (Ledger) / SafehouseSystem
         │                                                                 ├─ AudioManager + AudioSystem (8-bus Web Audio)
         │                                                                 └─ SaveManager (IndexedDB v3) + ContentValidator
```

### Key Architectural Patterns & Layering

- **Central Orchestrator + Fixed-Step Simulation:** `GameApp` (`src/app/GameApp.js`) owns the `requestAnimationFrame` loop, fixed-step simulation accumulator (`FixedTimer` at 60 Hz, max 4 substeps, `dt` clamp `0.1s` in `src/engine/Time.js`), entity pooling, and cross-system coordination.
- **Data-Driven Catalogs & Content Validation (`src/data/`, `src/persistence/ContentValidator.js`):** Vehicles (`vehicle-catalog.js`), weapons & combat tuning (`equipment-catalog.js`), outfits (`characterOutfitCatalog`), shops/food/safehouses (`shop-catalog.js`), side activities (`activity-catalog.js`), pickups (`PickupSystem.js`), movement tuning (`movement-config.js`), audio cues/stations (`audio-catalog.js`), and missions (`src/data/missions/index.js`) are separated from runtime logic and validated by `ContentValidator.js`.
- **Business Logic vs. UI vs. Data:**
  - *Simulation & Rules:* `src/actors/`, `src/gameplay/`, `src/world/`, `src/engine/`
  - *UI Presentation:* `src/ui/` (`HUD.js`, `Minimap.js`, `MapSystem.js`, `SettingsSystem.js`, `Dialogue.js`, `SubtitleOverlay.js`, `MenuFocusManager.js`, `TouchControls.js`) + `index.html` / `src/style.css`
  - *Persistence:* `src/persistence/SaveManager.js` (single storage boundary: Schema v3 validation/migration, IndexedDB multi-slot store, rotating backup recovery, fragile-transition autosave locking, and `readClientPref`/`writeClientPref`/`removeClientPref`/`readJsonPref`/`writeJsonPref` helpers).
- **Cross-System Interaction Contracts (Sections 14–19):**
  - *Atmosphere Ownership:* `DayNightSystem` is the single owner of `skyDome.uniforms`, sun/moon orbits, fog color/density, PMREM environment maps, and emissive signage (`WeatherSystem` never writes sky uniforms directly).
  - *Contract-Validated `EventBus`:* `src/app/EventBus.js` enforces 21 typed `EVENT_CONTRACTS` via `validatePayload()` in dev/strict mode and records malformed/undeclared events to a bounded `violations` ring buffer (`getViolations()`).
  - *Semantic Input Intents:* `InputManager` exposes `moveAxes(out)`, `crouchHeld()`, `proneHeld()`, `pitchDownHeld()`, `sprintHeld()`, `walkHeld()`, and `brakeHeld()`, consumed by `CharacterController` and `AircraftController` (with `isPressed` fallback only for minimal unit-test mocks).
  - *Police Heat Boundary:* `WantedSystem` provides `suppressHeat(reason, durationSec)`, `clearHeatSuppression(reason)`, `isHeatSuppressed()`, and `forceHeat(level, reason)` so missions never mutate police internals directly.
  - *Zero Direct Storage Outside `SaveManager.js`:* All `localStorage` and `indexedDB` accesses in `src/` are funneled exclusively through `SaveManager.js`.
- **Entry Points:**
  - HTML shell: `index.html`
  - JS entry: `src/main.js` (wires `#game-canvas`, `#minimap`, DOM element handles, `DialogueSystem`, `SubtitleOverlay`, `MenuFocusManager`, `MapSystem`, `SettingsSystem`, `GameApp`, and calls `app.init()`).
  - Global debug handles (attached in `src/main.js`): `window.__solaraDialogue`, `window.__solaraMap`, `window.__solaraSettings` (holds `.app`), `window.__solaraSubtitles`, and `window.__solaraErrorLog`.

---

## 4. Features (Current)

| Feature | Summary | Status | Key Files |
| --- | --- | --- | --- |
| Procedural 3D City & Streaming | 7-district coastal city (`252×252m` grid + Coral Keys islands), 4×4 spatial chunks (`near`/`mid`/`far` impostors) | ✅ Working | `src/world/WorldBuilder.js`, `WorldStreamer.js`, `DistrictRegistry.js`, `DistrictKit.js`, `RoadNetwork.js` |
| Day/Night & Weather | Continuous 24h lighting/sky/PMREM cycle + clear/overcast/rain/fog weather states | ✅ Working | `src/engine/DayNightSystem.js`, `src/engine/WeatherSystem.js` |
| On-Foot Locomotion & Rig | Movement, sprint/stamina, crouch, prone, dodge roll, swim, vault, 29 clips + 2-bone IK rig & held weapons | ✅ Working | `src/actors/CharacterController.js`, `CharacterAnimator.js`, `AnimationGraph.js`, `anim-clips.js`, `CharacterModel.js` |
| Vehicles, Boats & Aircraft | Catalog cars/motorcycles (clearcoat paint), speedboat, Sunbird light plane, boost, gears, damage tiers | ✅ Working | `src/actors/CharacterController.js`, `RaycastVehicleController.js`, `BoatController.js`, `AircraftController.js` |
| Pedestrian AI & Crowd Panic | 5-state FSM, `SIDEWALK_GRAPH` (23 nodes), distance simulation LOD, bounded panic | ✅ Working | `src/actors/PedestrianAI.js`, `AgentPerception.js`, `src/engine/SpatialGrid.js` |
| Traffic AI & Law Enforcement | Multi-lane spline/grid traffic, signal obeying, yielding, hijacking, traffic-law tracking | ✅ Working | `src/actors/TrafficAISystem.js`, `src/world/RoadNetwork.js`, `src/gameplay/TrafficLawSystem.js` |
| Wanted, Arrest & Death Respawn | 0–5★ pursuit, witness delay, roadblocks, hide spots, clinic respawn, precinct arrest + impound | ✅ Working | `src/gameplay/WantedSystem.js`, `src/actors/PoliceController.js`, `src/gameplay/combat/CombatSystem.js`, `src/app/GameApp.js` |
| Hybrid Melee & Ranged Combat | Dodge i-frames, melee guard/parry, finishers, telegraphs, recoil patterns, hitzones, hitstop & textured FX | ✅ Working | `src/gameplay/combat/CombatSystem.js`, `MeleeComboSystem.js`, `CoverSystem.js`, `src/engine/BulletSystem.js`, `ParticleEffects.js`, `MuzzleFlashPool.js`, `BulletDecals.js`, `RagdollPool.js` |
| Story Campaign (7 Jobs) | Contract brief modal, preconditions, 12 objective types, optional bonuses, S/A/B/C rank, checkpoint retry | ✅ Working | `src/gameplay/MissionSystem.js`, `src/data/missions/*.js`, `src/persistence/ContentValidator.js` |
| Replayable Side Activities (7) | Race, time trial, courier, taxi, cargo, speedboat regatta, sky rings; `#activities-screen` & world gates | ✅ Working | `src/gameplay/ActivitySystem.js`, `src/data/activities/activity-catalog.js`, `src/app/GameApp.js` |
| World Pickups & Collectibles | 9 health/armor/ammo/cash pickups with caps/cooldowns + 10 vinyl collectibles | ✅ Working | `src/gameplay/PickupSystem.js`, `src/gameplay/CollectiblesSystem.js` |
| 4 Enterable 3D Interiors | Isolated rooms (`Marina Auto Works`, `Marina Loft`, `Boardwalk Armory`, `Club Afterglow`) with stations | ✅ Working | `src/world/InteriorManager.js`, `InteriorSystem.js`, `src/app/GameApp.js` |
| Economy, Shops & Safehouses | Atomic `ledger`, `rewardOnce`, vehicles/paint/upgrades, live 3D shop showcase, outfits, safehouses | ✅ Working | `src/gameplay/economy/EconomySystem.js`, `SafehouseSystem.js`, `src/data/economy/shop-catalog.js`, `src/app/GameApp.js` |
| Procedural 8-Bus Audio & Radio | Web Audio synth music, 3 radio stations, 3D SFX, 5-surface footsteps, reverb, ducking | ⚠️ Partial | `src/audio/AudioManager.js`, `AudioSystem.js`, `src/data/audio/audio-catalog.js`, `ASSET_LICENSES.md` |
| HUD, Wheel, Maps & Controls | Hitmarkers, damage arcs, hold-`Q` `WeaponWheel`, minimap, GPS map, synced keybinds, gamepad, touch | ✅ Working | `src/ui/HUD.js`, `WeaponWheel.js`, `Minimap.js`, `MapSystem.js`, `TouchControls.js`, `InputManager.js`, `MenuFocusManager.js` |
| Quality Presets & Multi-Slot Saves | `auto`/`low`/`medium`/`high`/`ultra`/`custom`, CSM/Post-FX, adaptive scale, recovery modal, v3 saves | ✅ Working | `src/engine/Renderer.js`, `PostProcessor.js`, `PerformanceTelemetry.js`, `SettingsSystem.js`, `SaveManager.js` |

---

### 4.1 Procedural 3D City, Districts & Streaming LOD
- **Summary:** Generates a 7-district coastal city with spatial chunk streaming and multi-tier LOD impostors.
- **User-facing behavior:** Players traverse seven visually distinct districts (`Marina Crescent`, `Old Lantern`, `Glassline`, `Palmetto Heights`, `Breakwater Works`, `Sunfield`, and offshore `Coral Keys` islands) connected by roads, alleys, coastal boardwalks, and bridges; the district HUD chip updates dynamically on zone entry.
- **Files / components involved:** `src/world/WorldBuilder.js`, `src/world/WorldStreamer.js`, `src/world/DistrictRegistry.js`, `src/world/DistrictKit.js`, `src/world/RoadNetwork.js`, `src/engine/ProceduralTextures.js`.
- **Data / APIs it depends on:** `CITY_BOUNDS`, `DISTRICT_DEFS`, `CITY_LAYOUT`, `SeededRandom`, and `EventBus` (`'world:districtChanged'`).
- **Edge cases and current limitations:** Builds a fixed `252×252m` mainland grid (`halfSize: 126`) plus `Coral Keys` (`x: -245..-128`). `WorldStreamer` switches 16 (4×4 of 64×64m) chunks across `near`, `mid`, and `far` (merged-block impostor `farGroup`) with 20m hysteresis and unloads past `renderDistance + hysteresis * 2`.
- **Status:** ✅ Working

### 4.2 Day/Night Cycle & Weather System
- **Summary:** Continuous 24-hour sun/moon atmosphere cycle paired with dynamic weather states.
- **User-facing behavior:** Lighting, sky colors, sun/moon elevation, fog, water reflections, and district neon signage evolve across dawn, noon, sunset ("afterglow"), and night; players can also cycle weather (`T` key by default) through clear, overcast, rain, and fog.
- **Files / components involved:** `src/engine/DayNightSystem.js`, `src/engine/WeatherSystem.js`, `src/app/GameApp.js`.
- **Data / APIs it depends on:** `Renderer` (`skyDome.uniforms`, `pmremGenerator`), `WeatherSystem` state, and `EventBus` (`'weather:changed'`).
- **Edge cases and current limitations:** `DayNightSystem` is the strict single owner of `skyDome.uniforms` (`uDay`, `uTime`, `uSunDir`, `uMoonDir`, `uSunColor`, `uMoonColor`), fog, and PMREM updates; `WeatherSystem` modifies fog density, wetness, and rain particles without mutating sky uniforms directly.
- **Status:** ✅ Working

### 4.3 On-Foot Locomotion & Procedural Character Rig
- **Summary:** Third-person character controller supporting multi-posture movement, dodge rolls, stamina, swimming, vaulting, 29 animation clips, and 2-bone off-hand IK.
- **User-facing behavior:** Players walk (`X` toggle), run/sprint (`Shift`), jump (`Space`), crouch (`C`), prone (`Z`), dodge roll (`L-Ctrl` or `Space` while aiming), swim in coastal water, vault low obstacles, and swap camera shoulder (`V`), driven by an articulated procedural rig with beveled silhouettes, held 3D weapons (`attachWeaponToHumanoid`), recoil spring impulses, and surface-aware footstep events.
- **Files / components involved:** `src/actors/CharacterController.js`, `src/actors/CharacterAnimator.js`, `src/actors/AnimationGraph.js`, `src/actors/anim-clips.js` (29 `CLIP` entries), `src/actors/CharacterModel.js` (`buildWeaponMesh`, `attachWeaponToHumanoid`), `src/data/movement-config.js`, `src/app/InputManager.js`.
- **Data / APIs it depends on:** `MOVEMENT_CONFIG`, `InputManager` semantic intents (`moveAxes`, `crouchHeld`, `proneHeld`, `sprintHeld`, `walkHeld`), `PhysicsWorld`, and `characterOutfitCatalog`.
- **Edge cases and current limitations:** An optional GLTF rig slot (`public/assets/characters/player_rig.glb`) is marked `PENDING` in `ASSET_LICENSES.md`, so the procedural articulated humanoid model is always used.
- **Status:** ✅ Working

### 4.4 Land Vehicles, Speedboats & Aircraft
- **Summary:** Multi-modal vehicle gameplay across road cars/motorcycles, coastal watercraft, and a light plane.
- **User-facing behavior:** Players can press `F` near any catalog vehicle, traffic car, docked speedboat, or the Sunbird aircraft to enter/exit, drive with automatic gears, boost (`Shift`), handbrake (`Space`), toggle headlights (`L`), honk (`H`), hijack moving traffic, and visually/mechanically damage vehicles (`intact` → `scratched` → `damaged` → `critical` → `destroyed` with smoke/fire).
- **Files / components involved:** `src/actors/CharacterController.js` (`VehicleController`), `src/actors/RaycastVehicleController.js`, `src/actors/BoatController.js`, `src/actors/AircraftController.js`, `src/data/vehicles/vehicle-catalog.js`, `src/app/GameApp.js`.
- **Data / APIs it depends on:** `vehicleCatalog`, `InputManager` (`moveAxes`, `brakeHeld`, `sprintHeld`, `pitchDownHeld`), `WorldBuilder`, `PhysicsWorld`, `EventBus` (`'vehicle:entered'`, `'vehicle:exited'`, `'vehicle:collision'`).
- **Edge cases and current limitations:** Hero/parked vehicles use 3-tier `makeVehicleLOD` (`0m` / `45m` / `95m`). `VehicleController` instantiates `RaycastVehicleController`, though arcade ground driving heuristics also run inside `CharacterController.js` (`⚠️ UNCLEAR — verify` exact physics split between `RaycastVehicleController` and `VehicleController` step logic).
- **Status:** ✅ Working

### 4.5 Pedestrian AI & Bounded Crowd Panic
- **Summary:** Sidewalk pedestrian crowd simulation with district/time schedules, perception, avoidance steering, and panic.
- **User-facing behavior:** Pedestrians patrol city sidewalks and crosswalks, pause at plaza/bench idle points, steer around the player and vehicles, and flee within a bounded radius and duration when gunshots or crashes occur nearby.
- **Files / components involved:** `src/actors/PedestrianAI.js`, `src/actors/AgentPerception.js`, `src/engine/SpatialGrid.js`, `src/world/RoadNetwork.js`, `src/app/GameApp.js`.
- **Data / APIs it depends on:** `SIDEWALK_GRAPH` (23 nodes), `PedestrianAI.getDistrictPedestrianSchedule()`, `SeededRandom`, and `Renderer` camera frustum culling.
- **Edge cases and current limitations:** Uses distance-based simulation LOD (`near`, `mid`, `far` skipped ticks) and manual per-instance `THREE.Frustum` + distance cutoffs (`55m` head detail). `SIDEWALK_GRAPH` currently covers mainland streets rather than `Coral Keys` boardwalks.
- **Status:** ✅ Working

### 4.6 Traffic AI & Law Enforcement Rules
- **Summary:** Deterministic lane-following urban traffic with signal compliance, obstacle yielding, and traffic law tracking.
- **User-facing behavior:** Ambient traffic cars circulate on `RoadNetwork` lanes, stop at intersections according to traffic lights, yield for obstacles/player vehicles, can be pulled over or hijacked, and trigger `TrafficLawSystem` infractions when the player runs red lights, speeds, or collides near police.
- **Files / components involved:** `src/actors/TrafficAISystem.js`, `src/world/RoadNetwork.js`, `src/gameplay/TrafficLawSystem.js`, `src/app/GameApp.js`.
- **Data / APIs it depends on:** `RoadNetwork` lane graph/junctions, `SeededRandom`, `WantedSystem`, and `HUD` (`#law-badge`).
- **Edge cases and current limitations:** Dynamic traffic `InstancedMesh` pools cull per-instance beyond `72m` / outside camera frustum via `ZERO_MAT4`.
- **Status:** ✅ Working

### 4.7 Wanted System, Police Pursuit, Arrest & Death Respawn
- **Summary:** Witness-gated 0–5 star wanted escalation with pursuit driving, hiding, arrest/impound, and clinic respawn.
- **User-facing behavior:** Crimes generate report delays and heat if witnessed; police units escalate across 5 star levels (patrol → investigate → pursue → roadblocks), lose sight when players duck into hide spots or swap vehicles out of line-of-sight, arrest the player on foot (`$150` fine + vehicle impound + precinct respawn), or trigger clinic/safehouse respawn on death.
- **Files / components involved:** `src/gameplay/WantedSystem.js`, `src/actors/PoliceController.js`, `src/gameplay/combat/CombatSystem.js`, `src/app/GameApp.js`.
- **Data / APIs it depends on:** `DISPATCH_PROFILES`, `HOSPITAL_SPAWNS`, `PRECINCT_SPAWNS`, `SafehouseSystem`, `EconomySystem`, `EventBus` (`'wanted:changed'`, `'combat:playerDamaged'`, `'combat:playerRespawned'`).
- **Edge cases and current limitations:** On death, `CombatSystem.respawn()` selects the nearest clinic or owned safehouse outside active search radius and clear of buildings *before* clearing wanted heat, fails active missions/activities (`'player-dead'`), applies difficulty-scaled medical fees (`easy`/`normal`/`hard`), and locks autosave across the fragile transition. Missions regulate heat strictly via `WantedSystem.suppressHeat()` / `clearHeatSuppression()` / `forceHeat()`.
- **Status:** ✅ Working

### 4.8 Hybrid Melee & Ranged Combat, Cover & Textured Pooled VFX
- **Summary:** Third-person tactical melee (dodge i-frames, guard, timed parry, finishers) and hitscan firearms with hitzones, recoil patterns, cover peeking, hitstop, and textured GPU-pooled FX.
- **User-facing behavior:** Players tap `Q` to cycle or hold `Q` to open the slow-motion `WeaponWheel` (including `Colada Stim` healing) between melee (`Bare Hands`, `Crowbar`, `Baseball Bat`) and firearms (`Service Pistol`, `Compact SMG`, `Marksman Rifle`), hold `Right-Click` to guard/timed-parry in melee or ADS with per-weapon FOV zoom in ranged, press `L-Ctrl` to dodge-roll with i-frames, execute finisher takedowns on staggered enemies, take cover/peek (`G`), reload (`R`), and see hitzone-scaled 4-tick hitmarkers, 6-arc directional damage indicators, floating damage numbers, melee slash ribbons, crossed muzzle flashes, spark streaks, tire skid marks, and ragdolls.
- **Files / components involved:** `src/gameplay/combat/CombatSystem.js`, `MeleeComboSystem.js`, `CoverSystem.js`, `src/data/combat/equipment-catalog.js`, `src/engine/BulletSystem.js`, `src/engine/ParticleEffects.js`, `MuzzleFlashPool.js`, `BulletDecals.js`, `RagdollPool.js`, `src/ui/HUD.js`, `src/ui/WeaponWheel.js`.
- **Data / APIs it depends on:** `equipmentCatalog`, `InputManager`, `PhysicsWorld` raycasts, `HUD` 12-node `#damage-numbers` pool, `EventBus` (`'combat:playerDamaged'`, `'combat:hitmarker'`, `'combat:parry'`, `'weapon:changed'`, `'combat:playerRespawned'`).
- **Edge cases and current limitations:** Uses hitscan raycasts, zero-alloc scratch vectors, and fixed-capacity object pools (all `CanvasTexture` generators guard headless Node environments cleanly). Difficulty selection in Settings is locked while combat or heat is active.
- **Status:** ✅ Working

### 4.9 Story Campaign (7 Missions)
- **Summary:** Seven-mission narrative campaign featuring contact briefings, preconditions, multi-stage objectives, and rank rewards.
- **User-facing behavior:** Players approach mission contacts (`E` to open `#mission-brief-screen`), review objectives and payout, accept or decline jobs, complete objectives across 12 supported types (checkpoints, `interact`, `use-vehicle`, `survive`, `timed-challenge`, combat, delivery, race, pursuit escape), earn optional bonuses and S/A/B/C ranks, or retry from checkpoints on failure.
- **Files / components involved:** `src/gameplay/MissionSystem.js`, `src/data/missions/index.js`, `src/data/missions/marina-relay.js`, `coastal-courier.js`, `downtown-collect.js`, `harbor-deliver.js`, `escort-protect.js`, `city-race.js`, `heat-escape.js`, `src/persistence/ContentValidator.js`, `src/ui/Dialogue.js`.
- **Data / APIs it depends on:** `ContentValidator.validateMissionDefinition()`, `EconomySystem.rewardOnce()`, `WantedSystem` heat contracts, `EventBus` (`'mission:started'`, `'mission:completed'`, `'mission:failed'`).
- **Edge cases and current limitations:** Preconditions gate missions via `storyFlags`, `minReputation`, `requiredDistrict`, `ownedVehicle`, and `timeRange`. Re-completing missions cannot double-pay first-clear bonuses due to idempotent `rewardOnce` keys.
- **Status:** ✅ Working

### 4.10 Replayable Side Activities (7 Contracts)
- **Summary:** Seven free-roam side activities launchable from world gates or the pause menu with persistent personal bests.
- **User-facing behavior:** Players can start street races, time trials, courier runs, taxi fares, cargo hauls, speedboat regattas, and sky-ring flights via world prompts (`E`) or `#activities-screen` inside the Pause menu, earn cash payouts and S/A/B/C ranks, and track completions and fastest times.
- **Files / components involved:** `src/gameplay/ActivitySystem.js`, `src/data/activities/activity-catalog.js`, `src/app/GameApp.js`.
- **Data / APIs it depends on:** `SIDE_ACTIVITIES`, `ContentValidator`, `EconomySystem`, `EventBus` (`'activity:started'`, `'activity:completed'`, `'activity:failed'`).
- **Edge cases and current limitations:** Boat and aircraft activities check/spawn the appropriate coastal/airfield vehicle; failing or aborting returns cleanly to free roam.
- **Status:** ✅ Working

### 4.11 World Pickups & Vinyl Collectibles
- **Summary:** World-placed health, armor, weapon ammo, one-time cash stashes, and 10 hidden vinyl collectibles.
- **User-facing behavior:** Exploring districts and alleys lets players walk over glowing pickups for healing, armor, specific weapon ammo, cash bonuses, or vinyl collectibles tracked toward save completion.
- **Files / components involved:** `src/gameplay/PickupSystem.js`, `src/gameplay/CollectiblesSystem.js`, `src/app/GameApp.js`.
- **Data / APIs it depends on:** `WORLD_PICKUPS` (9 pickups), `ContentValidator`, `CombatSystem`, `EconomySystem.rewardOnce()`, `EventBus` (`'pickup:collected'`).
- **Edge cases and current limitations:** Health/armor/ammo pickups reject collection if at cap (`cap_full`), ammo pickups return `not_applicable` if the player doesn't own the matching `weaponId`, and cash stashes persist both `collectedPickups` and `rewardOnceKeys` to stop save-scum duplication.
- **Status:** ✅ Working

### 4.12 Four Enterable 3D Interiors
- **Summary:** Four isolated 3D interior rooms with collision bounds, interactive stations, reverb, and fade transitions.
- **User-facing behavior:** Players press `E` at exterior doors (`Marina Auto Works`, `Marina Loft`, `Boardwalk Armory`, `Club Afterglow`) to fade into self-contained interior scenes, use garage/armory shops, rest/save at the safehouse bed, swap outfits at the wardrobe, or trigger club mission briefings.
- **Files / components involved:** `src/world/InteriorManager.js`, `src/world/InteriorSystem.js`, `src/world/DistrictRegistry.js` (`INTERIOR_ENTRANCES`), `src/app/GameApp.js`.
- **Data / APIs it depends on:** `ROOM_CONFIGS`, `WorldStreamer` (`disposeObject3DResources`), `AudioManager` reverb zones, `#interior-fade` overlay.
- **Edge cases and current limitations:** Entering an interior hides the exterior `worldGroup` and mounts a dedicated room mesh; exiting disposes interior GPU geometries/materials to prevent leaks across repeated enter/exit cycles.
- **Status:** ✅ Working

### 4.13 Economy, Shops, Vehicles, Outfits & Safehouses
- **Summary:** Idempotent transaction ledger governing vehicle purchases/tuning, weapons, food/clinic, outfits, and safehouses.
- **User-facing behavior:** Players earn cash from jobs/activities/stashes, inspect/buy vehicles, paint colors, engine/handling upgrades, weapons, ammo, armor, 4 food/clinic healing items, outfits, safehouses, and impound releases inside `#shop-screen`.
- **Files / components involved:** `src/gameplay/economy/EconomySystem.js`, `src/gameplay/economy/SafehouseSystem.js`, `src/data/economy/shop-catalog.js`, `src/data/vehicles/vehicle-catalog.js`, `src/app/GameApp.js`.
- **Data / APIs it depends on:** `shopCatalog`, `vehicleCatalog`, `ContentValidator`, `SaveManager` (`moneyLedger`, `rewardOnceKeys`), `EventBus` (`'economy:transaction'`).
- **Edge cases and current limitations:** `moneyLedger` caps persisted history to the last 100 sanitized entries on save validation (`sanitizeMoneyLedger`).
- **Status:** ✅ Working

### 4.14 Procedural 8-Bus Audio, Spatial SFX & Radio
- **Summary:** Web Audio synthesizer with 8 independent mix buses, 3 radio stations, spatial 3D SFX, reverb, and subtitles.
- **User-facing behavior:** Players hear dynamic exploration/pursuit music, 3 switchable radio stations (`B` or Settings) with subtitled DJ cues, district/time-of-day spatial ambience, vehicle engine/horn/tire/siren synth, 5-surface footsteps (`concrete`, `sand`, `grass`, `wood`, `metal`), dialogue ducking, and interior reverb—all adjustable per bus in Settings.
- **Files / components involved:** `src/audio/AudioManager.js`, `src/audio/AudioSystem.js`, `src/data/audio/audio-catalog.js`, `src/ui/SubtitleOverlay.js`, `ASSET_LICENSES.md`.
- **Data / APIs it depends on:** Browser Web Audio API (`AudioContext`, `PannerNode`, `ConvolverNode`), `SaveManager.readJsonPref` / `writeJsonPref` (`solara-bay-audio-mix-v1`), `SettingsSystem`.
- **Edge cases and current limitations:** Audio must unlock on user gesture. **Limitation:** Recorded studio voice-over stems (`voice/*.ogg`) and commissioned radio music stems (`radio/*.ogg`) remain `PENDING` in `ASSET_LICENSES.md`; procedural synthesis and subtitled dialogue cues serve as the active implementation.
- **Status:** ⚠️ Partial

### 4.15 HUD, Weapon Wheel, Minimap, GPS Map & Controls (Keyboard / Gamepad / Touch)
- **Summary:** Clean 1986 HUD with hitmarkers, directional damage arcs, search cooldown bar, projected objective chevron/distance, slow-motion radial `WeaponWheel`, rotating minimap, interactive GPS map, synced keybind hints, gamepad, and mobile touch controls.
- **User-facing behavior:** Players track cash, health/armor bars, weapon/ammo, 5 wanted stars + `#wanted-search-bar`, radio/law badges, speed/gear/boost, objective distance + projected `#objective-chevron`, 4-tick `#hitmarker`, and 6-slot `#directional-damage`; hold `Q` for `WeaponWheel` (`0.35×` slow-motion); open the full map (`M`) to pan/zoom and set A* GPS routes via mouse or `Arrows + Space`; customize keybindings (`HUD.syncKeybindingHints()` updates `#start-controls`, `#interaction-prompt`, and `#pause-hint` live) and gamepad calibration; or play on touch devices via `#touch-controls`.
- **Files / components involved:** `src/ui/HUD.js`, `src/ui/WeaponWheel.js`, `src/ui/Minimap.js`, `src/ui/map/MapSystem.js`, `src/ui/MenuFocusManager.js`, `src/ui/TouchControls.js`, `src/ui/Dialogue.js`, `src/app/InputManager.js`.
- **Data / APIs it depends on:** `RoadNetwork` (GPS routing), `REBINDABLE_ACTIONS`, browser Gamepad API, Pointer/Touch Events, `index.html`, `src/style.css`.
- **Edge cases and current limitations:** `MenuFocusManager` traps keyboard focus inside active modals and handles gamepad menu navigation. Conflict-swapping remapping prevents duplicate key assignments. Mobile touch layout has CSS breakpoints and a prior headless mobile viewport pass, but physical touch-device ergonomics remain unverified.
- **Status:** ✅ Working

### 4.16 Quality Presets, Adaptive Resolution, Context Recovery & Multi-Slot Saves
- **Summary:** Full graphics/post-FX pipeline with adaptive resolution, WebGL context-loss recovery, diagnostics export, and Schema v3 saves.
- **User-facing behavior:** Players switch `auto`/`low`/`medium`/`high`/`ultra`/`custom` presets, tune shadows/AA/SSAO/SSR/bloom/HUD scale/accessibility, toggle `F3` telemetry, export diagnostic JSON, and manage 4 IndexedDB save slots (`autosave`, `slot1`–`slot3`) with JSON import/export and Low Safe Mode recovery (`?safeMode=1`) if `webglcontextlost` fires.
- **Files / components involved:** `src/engine/Renderer.js`, `src/engine/PostProcessor.js`, `src/engine/PerformanceTelemetry.js`, `src/ui/settings/SettingsSystem.js`, `src/persistence/SaveManager.js`, `src/ui/debug/MovementDebugOverlay.js`, `src/ui/debug/AIDebugOverlay.js`.
- **Data / APIs it depends on:** `QUALITY_PRESETS`, `IndexedDB` (`solara-bay-db`), `localStorage` fallback & pref keys (`solara-bay-settings-v2`, `solara-bay-safe-mode-v1`), `EventBus` (`'save:completed'`, `'game:paused'`).
- **Edge cases and current limitations:** `Auto` falls back to `low` (`0.80×` render scale, post-FX off) when SwiftShader software GL is detected; `motionBlurEnabled` and `dofEnabled` default `false` on all presets. Presets and adaptive scaling remain **untested on hardware GPUs**.
- **Status:** ✅ Working

---

## 5. UI / UX

### Screen-by-Screen Inventory (all defined in `index.html`)

| Screen / Element ID | Type | Purpose & Key Controls |
| --- | --- | --- |
| `#loading-screen` | Startup overlay (`z-index: 20`) | Initial asset/shader warm-up (`SB / BUILDING THE CITY`), hidden after `GameApp.init()` |
| `#attract-banner` | Flyover banner (`z-index: 11`) | Shown on first run (`readClientPref('solara-bay-intro-seen') !== '1'`); skips on any key/click |
| `#start-screen` | Title overlay (`z-index: 10`) | Key art backdrop (`--start-image`), `ENTER SOLARA` (`#start-button`), control keycaps, `#start-footnote` |
| `#game-shell` HUD | Live overlay (`z-index: 1–8`) | `.topbar` (`#clock-readout`, `#district-label`, `#pause-button`), `.hud-left` (`#objective-distance`, mission card), `.hud-right` (`#minimap-frame` + `#minimap-zoom-badge` + `#map-district`), `.hud-bottom-left` (cash/health/armor/weapon), `.hud-bottom-right` (`#radio-badge`, `#law-badge`, `#wanted-row`, `#wanted-search-bar`, speed/gear/`#boost-fill`), `#crosshair`, `#hitmarker`, `#directional-damage`, `#objective-chevron`, `#weapon-wheel`, `#damage-numbers`, `#interaction-prompt`, `#toast`, `#fps-counter`, `#subtitle-box`, `#dialogue-box` |
| `#pause-screen` | Modal (`Esc`, `z-index: 10`) | Resume (`#resume-button`), City Map (`M`), Side Activities (`#pause-activities-button`), Settings (`/`), Save Progress (`#save-button`), Export Diagnostics JSON (`#pause-diag-button`) |
| `#activities-screen` | Modal (`z-index: 10`) | Lists all 7 side activities (`#activities-list`) with district, reward, completions, best time/rank, Start/Abort buttons, and Close (`#activities-close-button`) |
| `#map-screen` | Modal (`M`, `z-index: 10`) | Interactive 760×540 canvas map (`MapSystem.js`), legend, Center (`C`), Clear GPS, pan/zoom/GPS waypoint click or keyboard (`Arrows + Space`) |
| `#settings-screen` | Modal (`/`, `z-index: 10`) | Graphics presets, shadow/AA/post-FX toggles, 8-bus audio sliders + music/radio selectors, accessibility/subtitles, camera tuning, gamepad calibration, `#keybindings-list` + `#reset-keybindings-button`, locked-in-combat difficulty selector, `#telemetry-summary`, 4-slot Save Manager (`#select-save-slot`, Save/Load/Clear/Export/Import JSON), Export Log |
| `#shop-screen` | Modal (`E` at garage/armory/wardrobe; `.shop-docked` 3D showcase) | Docked side drawer `#shop-items` + `#shop-cash` with live 3D showcase orbit camera and paint/outfit hover previews |
| `#mission-brief-screen` | Modal (`E` at contact) | Contract `#brief-title`, `#brief-copy`, `#brief-objectives`, `#brief-reward`, Accept (`#brief-accept-button`) / Decline (`#brief-decline-button`) |
| `#mission-complete` | Modal | `#completion-title`, `#completion-copy`, `#completion-objectives`, `#completion-bonus`, `#completion-reward`, Back to City (`#continue-button`) |
| `#context-recovery-screen` | Recovery modal | Shown on `webglcontextlost`; offers Reload in Low Safe Mode (`#recovery-safe-button`) or Reload Page (`#recovery-reload-button`) |
| `#touch-controls` | Mobile overlay (`z-index: 6`) | `#touch-joystick` + `#touch-joystick-knob`, `#touch-look-zone` camera drag pad, and 7 `.touch-btn` action buttons (`AIM`, `ACT`, `CAR`, `USE`, `CVR`, `RUN`, `MAP`) |

### Component Library / Design System (`src/style.css`)

No external component library (React, Tailwind, shadcn) is used; UI components are semantic HTML styled with reusable CSS classes:
- **Containers & Modals:** `.screen-layer` (full-viewport blurred backdrop), `.pause-card` (`min(430px, 90vw)`), `.settings-card` (`min(520px, 88vw)`, scrollable `.settings-scroll`), `.map-card` (`min(700px, 90vw)`).
- **Buttons:** `.primary-button` (gradient CTA with right glyph `↗`/`✕`), `.secondary-button` (full-width translucent outline button), `.shop-btn` (compact bordered action button for shop/map/save/rebind actions), `.icon-button` (34×34px circular header icon button), `.touch-btn` / `.touch-btn-primary` (46px mobile action pads).
- **Form Controls:** `.setting-select` (dark translucent `<select>`), `.toggle-switch` + `.toggle-slider` (36×18px pill switch), `input[type=range]` (150×4px track with `#ffbd91` 12px circular thumb), `.keybindings-list` + `.rebind-btn.listening`.
- **Feedback & HUD Widgets:** `.health-track` / `.armor-track`, `.boost-bar` / `.boost-fill`, `.radio-badge` / `.law-badge`, `.crosshair` (dynamic `--spread` ticks + reload bar), `.interaction-prompt` with `<kbd>`, `.toast`, `.subtitle-box` (`data-size="small|medium|large"`), `.telemetry-summary`, `.damage-numbers`.

### Color Palette, Typography & Spacing Scale

- **Palette:**
  - Deep midnight navy surfaces: `#06101d` (body), `#07111e` (theme/loading), `#050a14` (map canvas), `rgba(4,11,20,.92)` (cards)
  - Warm sunset peach accents: `#ffbd91` (`--warm`), `#ffd2a4`, `#ffe0c6`, `#ffd0aa`, `#ff9c83`
  - Soft lilac secondary: `#b7a0ff` (`--lilac`)
  - Alert / wanted escalation: `#ff6b6b`, `#ff5b69`, `#ff4d4d`
  - Success / GPS / vitals: `#5eead4` (GPS), `#4ade80` (safehouse/hit), `#9dd9c8` (health), `#7dd3fc`/`#818cf8` (armor)
  - Hairline borders & muted copy: `--line: rgba(255,255,255,.16)`, `--muted: rgba(235,231,245,.58)`
- **Typography:** `Manrope, system-ui, sans-serif` for titles (`36px` modal headings, `17px` mission title, `12px` body copy) and `'DM Mono', monospace` with `.tabular-nums` (`8px`–`14px` uppercase tracked labels, telemetry, coords, badges, buttons).
- **Spacing, Radii & Z-Index Scale:**
  - Edge margins: `30px` desktop inset (`12px`–`16px` mobile), `topbar` height `82px` (`64px` mobile)
  - Card padding: `44px 42px 38px` (`.pause-card`), `16px 22px` (`.settings-scroll`), `10px 12px` (`.shop-item`)
  - Border radii: `2px`–`4px` (buttons, badges, selects, prompts), `6px`–`8px` (modals, shop items, touch buttons), `50%` (minimap, icon buttons, joystick)
  - Z-index hierarchy: `1` (`#vignette`), `3`–`5` (HUD clusters & prompts), `6` (`#toast` / `#touch-controls`), `7`–`9` (crosshair, subtitles, damage numbers), `10`–`11` (modal `.screen-layer`, `#attract-banner`), `15` (`#interior-fade`), `20` (`#loading-screen`).

### Layout Patterns, Breakpoints, Navigation & Accessibility

- **Layout & Responsive Breakpoints (`src/style.css`):** Full-viewport (`100% × 100%`, `overflow: hidden`) 3D canvas with 4 corner-anchored HUD overlays and centered modals. Responsive breakpoints adapt layout at:
  - `@media(min-width:1680px)` (widescreen map enlargement to `920×700px`)
  - `@media(max-width:1024px)` (tablet map cap)
  - `@media(max-width:760px)` (compact 64px topbar, hidden `#district-label`, `118px` minimap, `90vw` modals)
  - `@media(max-width:640px)` (repositioned `.hud-bottom-right` above touch buttons, smaller `56px` health bar, `102px` joystick, `48px` touch grid)
  - `@media(max-height:560px)` (short-height landscape compression for title screen & `140px` minimap)
- **Navigation Model:** Single-screen canvas with mutually exclusive modal overlays (`Pause`, `Map`, `Activities`, `Settings`, `Shop`, `Mission Brief`, `Mission Complete`, `Context Recovery`). `Escape` toggles pause or backs out of open modals.
- **Accessibility Notes:** Modals use `role="dialog"` and `aria-modal="true"`; HUD objectives and subtitles use `aria-live="polite"`; `MenuFocusManager.js` traps `Tab` focus inside open dialogs, restores focus on close, and provides Gamepad menu navigation; `:focus-visible` renders a `2px solid #ffd2a4` outline; Settings offers `body.high-contrast` (`contrast(1.4)`), `body.reduced-motion`, adjustable `--subtitle-bg-alpha`, subtitle font sizes, and `--ui-scale`.
- **Responsiveness Status:** Desktop (`1280×720`) and mobile portrait (`375×812`) CSS layouts verified in prior headless Chromium pass; physical mobile touch-device testing and ultrawide hardware testing remain unverified.
- **Animations / Transitions:** CSS `@keyframes` (`pulse`, `prompt-in`, `toast-in`, `backdrop-drift`, `rise-in`, `start-enter`, `emblem-pulse`, `loading-sweep`, `boost-pulse`, `combat-hit`, `combat-miss`, `damage-float`) plus smooth width/opacity transitions on health, boost, reload, and `#interior-fade` (all disabled when `body.reduced-motion` is enabled).
- **Overall Look & Feel:** 1986 sunset-noir / coastal twilight aesthetic combining deep navy translucent glassmorphism, warm peach/coral-to-lilac gradients, monospace telemetry precision, and minimal center-screen clutter during free roam.

---

## 6. Data & State

### Data Models & Schemas

1. **Save Schema v3 (`src/persistence/SaveManager.js`):**
   - Storage: IndexedDB database `solara-bay-db` (object store `saves`), 4 slots (`autosave`, `slot1`, `slot2`, `slot3`) with rotating backups (`backup_0`, `backup_1`) and metadata (`meta`), automatic one-time migration from legacy `localStorage` (`solara-bay-save-v1`), and memory/`localStorage` fallback when `indexedDB` is unavailable.
   - Fields: `schemaVersion` (`3`), `slotId` (`'autosave'|'slot1'|'slot2'|'slot3'`), `savedAt` (ISO timestamp), `cash` (`number`), `health` (`1..100`), `armor` (`0..100`), `x` (`-120..120`), `z` (`-120..120`), `yaw` (`number`), `completed` (`number`), `completedMissions` (`string[]`), `difficulty` (`'easy'|'normal'|'hard'`), `ownedWeapons` (`string[]`), `equippedWeapon` (`string`), `weaponAmmo` (`Record<string, { mag, reserve }>`), `ownedOutfits` (`string[]`), `playerOutfit` (`string`), `ownedVehicles` (`Record<string, { health, paintId, upgrades, stored, impounded }>`), `activeVehicleId` (`string`), `radioStation` (`string`), `audioMix` (`object | null`), `cameraVehicleDistance` (`0.75..1.4`), `cameraAimSensitivity` (`0.25..2.0`), `combatVisualIntensity` (`0.2..1.5`), `collectedCollectibles` (`string[]`), `collectedPickups` (`string[]`), `activityRecords` (`Record<string, { completions, bestTime, bestRank, lastPlayedAt }>`), `moneyLedger` (`{ id, ts, delta, balance, reason, key }[]`), `rewardOnceKeys` (`string[]`), `storyFlags` (`Record<string, boolean>`), `unlockedDistricts` (`string[]`), `missionRatings` (`Record<string, string>`), `stats` (`object`), `keybindings` (`Record<string, string>`), `gamepadSettings` (`{ deadzone, sensitivity }`).
2. **Settings Schema (`src/ui/settings/SettingsSystem.js`):**
   - Stored via `SaveManager` pref helpers under `solara-bay-settings-v2` (with legacy `solara-bay-settings-v1` fallback) and `solara-bay-safe-mode-v1`.
   - Fields: `qualityPreset`, `pixelRatio`, `shadows`, `shadowResolution`, `shadowDistance`, `aoQuality`, `reflectionQuality`, `aaMode`, `textureQuality`, `lodDistance`, `entityDensity`, `particleBudget`, `waterQuality`, `ssaoEnabled`, `ssrEnabled`, `bloomEnabled`, `neonIntensity`, `filmGrainEnabled`, `chromaticAberrationEnabled`, `motionBlurEnabled`, `dofEnabled`, `telemetryHud`, `volumeMaster`, `volumeMusic`, `volumeRadio`, `volumeAmbience`, `volumeSfx`, `volumeVehicle`, `muteVehicle`, `volumeVoice`, `volumeUi`, `subtitles`, `subtitleSpeakers`, `subtitleSize`, `subtitleBgOpacity`, `highContrast`, `reducedMotion`, `uiScale`, `touchControlsMode`, `difficulty`, `cameraSensitivity`, `aimSensitivity`, `cameraInvertY`, `cameraShake`, `cameraVehicleDistance`, `gamepadDeadzone`, `gamepadSensitivity`, `keybindings`, `visualIntensity`.
3. **Runtime Entity & World State (`src/app/GameApp.js`, `src/world/WorldStreamer.js`):**
   - `GameApp.playerState`: `velocity` (`Vector3`), `yaw`, `health`, `armor`, `stamina`, `cash`, `wanted`, `inVehicle`, `inBoat`, `inPlane`, `moving`, `swimming`, `crouch`, `prone`, `walking`, `stumble`, `sliding`, `grounded`, `posture`, `cameraHeight`, `surfaceType`, `inCover`, `peeking`.
   - `GameApp.carState`: `velocity`, `yaw`, `velocityYaw`, `slipAngleDeg`, `steer`, `maxSpeed`, `boost`, `boosting`, `health`, `maxHealth`, `damageLevel`, `engineOn`, `gear`, `rpm`, `drift`.
   - `WorldStreamer`: 16 `Chunk` objects (`near`/`mid`/`far` groups + `OffChunkEntityStore`).

### Storage, APIs, Event Contracts & Auth

- **Backend / Network APIs:** None. All persistence is local through `SaveManager.js` (`solara-bay-db`/`saves` IndexedDB plus `readClientPref` / `writeClientPref` / `removeClientPref` / `readJsonPref` / `writeJsonPref`). `vite.config.js` outputs static client files with no server routes.
- **Typed `EventBus` Contracts (`src/app/EventBus.js`):** Local pub/sub bus (`on`, `off`, `emit`, `validatePayload`, `getViolations`, `clearViolations`) enforcing 21 events: `weather:changed`, `world:districtChanged`, `mission:started`, `mission:completed`, `mission:failed`, `activity:started`, `activity:completed`, `activity:failed`, `wanted:changed`, `combat:playerDamaged`, `combat:hitmarker`, `combat:parry`, `weapon:changed`, `combat:playerRespawned`, `vehicle:collision`, `vehicle:entered`, `vehicle:exited`, `economy:transaction`, `pickup:collected`, `save:completed`, and `game:paused`.
- **Auth / Permissions Model:** None (single-player offline client; imported save JSON is bounded to `512 KB` and sanitized/clamped by `validateSaveData()`).

---

## 7. How to Run / Build / Test / Deploy

### Prerequisites

- Node.js `>= 22.12.0` (`package.json` `"engines"`) and `npm`
- Python 3 (only needed for `tools/validate_project_assets.py`)
- Modern browser with WebGL 2 enabled (hardware acceleration recommended)

### Commands

```bash
# 1. Install dependencies
npm install

# 2. Start Vite dev server (binds 0.0.0.0:3000)
npm run dev
# Optional query flags: ?autostart=1 skips the title screen, ?safeMode=1 forces Low preset

# 3. Syntax-check all JS modules & tests
for f in $(find src tests -name '*.js'); do node --check "$f" || exit 1; done

# 4. Run automated unit, contract, and golden-scenario tests (53 tests)
npm test

# 5. Validate public asset manifest SHA-256 hashes & SVG XML
python3 tools/validate_project_assets.py

# 6. Build production bundle into dist/
npm run build

# 7. Preview production build locally on port 3000
npm run preview
```

### Deployment Target

- Static bundle in `dist/` (`base: './'` in `vite.config.js`), deployable to any static web server or CDN that serves `.js`, `.css`, `.wasm` (`@dimforge/rapier3d-compat`), and `public/assets/`. COOP/COEP headers are not required currently (only add if `SharedArrayBuffer` is introduced later).

---

## 8. Conventions & Code Style

- **File Naming:** PascalCase for runtime classes/systems (`GameApp.js`, `WorldBuilder.js`, `PedestrianAI.js`, `HUD.js`, `ActivitySystem.js`, `PickupSystem.js`, `ContentValidator.js`), kebab-case for data catalogs and mission modules (`vehicle-catalog.js`, `activity-catalog.js`, `marina-relay.js`, `anim-clips.js`), lowercase for entry/styles (`main.js`, `style.css`).
- **Identifiers & Variables:** camelCase for methods/variables; `UPPER_SNAKE_CASE` for module constants (`QUALITY_PRESETS`, `EVENT_CONTRACTS`, `DISPATCH_PROFILES`, `SIDEWALK_GRAPH`, `MOVEMENT_CONFIG`, `DEFAULT_KEYBINDINGS`, `WORLD_PICKUPS`, `SIDE_ACTIVITIES`, `HOSPITAL_SPAWNS`); leading underscore `_methodName` / `_scratchVec` for private methods and preallocated hot-loop scratch objects.
- **Hot-Loop Allocation Rule:** Avoid `new THREE.Vector3()`, `new THREE.Matrix4()`, `.filter()`, `.map()`, or fresh object literals inside `GameApp.animate()` and AI/physics `update()` paths. Reuse module/class `_scratch*` fields and fixed-capacity pools (`ObjectPool`, `ParticleEffects`, `BulletDecals`, `MuzzleFlashPool`, `RagdollPool`, `DebrisPool`).
- **Dev-Only Guards:** Wrap dev profilers and debug overlays (`stats.js`, `MovementDebugOverlay.js`, `AIDebugOverlay.js`) in `if (import.meta.env.DEV)` with dynamic `import()` so Vite (`define: { 'import.meta.env.DEV': false }`) tree-shakes them out of `dist/`.
- **Imports & Formatting:** Standard ES Module `import`/`export` at top of file, 2-space indentation, single quotes, semicolons, JSDoc comments on primary public classes/methods.
- **Commit / Branch Conventions:** `⚠️ UNCLEAR — verify` (no `.git` hook, `.commitlintrc`, or branch policy file present in the repository root).

---

## 9. Known Issues, TODOs & Tech Debt

- **TODO / FIXME / HACK Scan:** `0` `TODO`, `FIXME`, `HACK`, or `XXX` comments found across `src/`, `tests/`, `tools/`, and `index.html`.
- **Untested on Hardware GPU & Pending Post-Refactor Browser Smoke:** All live telemetry in `docs/performance-gate-report.md` was captured on a prior headless Chromium + SwiftShader software GL pass (`20–23 FPS` composite loop); 60 FPS behavior and `PostProcessor` pass timings (`SSAO`, `SSR`, `SMAA`, `CSM`) on mid-range discrete/mobile GPUs are unverified, and a live Playwright smoke/soak re-run after the Section 14–19 integration refactor has not run in this container (Playwright is not installed).
- **Pending Production Audio & Character Assets (`ASSET_LICENSES.md`):** Recorded voice-over (`voice/*.ogg`), live radio stems (`radio/*.ogg`), and an authored GLB rig (`public/assets/characters/player_rig.glb`) are marked `PENDING`; procedural synthesis and the procedural articulated rig act as active fallbacks.
- **God-Object Concentration in `GameApp.js`:** `src/app/GameApp.js` is `4,573` lines long and couples scene setup, vehicle/player/interior transitions, AI loops, UI wiring, and input handling in one class.
- **No ESLint / Formatter Config:** `package.json` has no `"lint"` or `"format"` script; static validation relies on `node --check` and `npm test`.
- **Vehicle Physics Overlap (`RaycastVehicleController.js` vs `CharacterController.js`):** `VehicleController` in `src/actors/CharacterController.js` instantiates `RaycastVehicleController` while also executing arcade ground-vehicle integration (`⚠️ UNCLEAR — verify` how much of `RaycastVehicleController` suspension/anti-roll drives live steering vs `VehicleController` fallback math).
- **WebGL Shader Compile Stall on Preset Switch:** Switching quality presets on SwiftShader causes transient `p95`/`p99` spikes (`49–61 ms`) due to material/pipeline recompilation.
- **Extensive V1–V6 Spec Archives:** `docs/specs/` and `docs/archive/` hold dozens of historical planning specs alongside `0.1.0` runtime docs; always check code before assuming a spec document is implemented.

---

## 10. Open Areas for Improvement

### 🚀 New Feature Ideas
1. **Safehouse Mission Replay & Ledger Viewer:** Add an interactive terminal inside `Marina Loft` (`src/world/InteriorManager.js`) letting players replay any completed story mission for higher S/A/B/C ranks (`EconomySystem.missionRatings`) and inspect recent `moneyLedger` transactions.
2. **District Discovery & Landmark Journal:** Expand `CollectiblesSystem.js` and `MapSystem.js` so discovering landmarks in `DistrictRegistry.js` populates a visual checklist with rewards (armor refills or paint unlocks).
3. **Garage Test-Drive / Dyno Mode:** Extend the docked 3D Showcase in `#shop-screen` (`GameApp.openVehicleShop`) with an interactive free-drag turntable and dyno stat comparison chart for engine/handling upgrades.

### ✨ Existing-Feature Enhancements
4. **Richer NPC Schedules & Group Conversations:** Extend `PedestrianAI.getDistrictPedestrianSchedule()` so evening districts (`Marina Crescent`, `Old Lantern`) spawn seated/standing plaza clusters (`idle_plaza`, `idle_bench`) with subtle idle animations.
5. **Expand `SIDEWALK_GRAPH` to Coral Keys & Alleys:** Add sidewalk/boardwalk nodes across `Coral Keys` (`x: -245..-128`) and alleys in `CITY_LAYOUT.alleys` (`src/world/RoadNetwork.js`) so pedestrians populate beachfront islands too.
6. **Pickup & Activity Markers on Minimap/Map:** Render available `PickupSystem` health/armor/ammo icons and `ActivitySystem` start gates on `MapSystem.js` and `Minimap.js` with toggleable legend filters.

### 🎨 UI Polish Opportunities
7. **De-Overlap Dev `Stats.js` Corner Placement:** In `GameApp.js`, dev `Stats.js` currently sits over the top-right `#district-label` / `#pause-button` when `F3` is toggled; offset it below `#fps-counter` on the left (`top: 56px; left: 12px`).
8. **Enemy Stagger & Telegraph World Prompts:** Add subtle diegetic telegraph rings or overhead stagger gauges above alerted `PoliceUnit` actors so timed parries (`<= 0.20s`) and finisher windows (`>= 85` stagger) read even more clearly at range.
9. **Weapon Wheel Quick-Ammo & Mod Icons:** Add custom SVG weapon silhouettes and armor-plate slots inside `#weapon-wheel-svg` (`src/ui/WeaponWheel.js`) so players can swap consumables and armor refills seamlessly.

### 🧭 UX Flow Improvements
10. **Auto-Dismiss Intro Dialogue on Mission End:** In `GameApp.startMission()`, `this.dialogue.say(...)` can linger on screen; ensure `failMission()` clears stale intro dialogue immediately alongside `finishMission()`.
11. **Customizable Aim-Down-Sights / Guard Hold-vs-Toggle:** Add a Settings option in `SettingsSystem.js` allowing players to choose Hold or Toggle for `RMB` ADS / Melee Guard.
12. **Subtle Off-Screen Waypoint Edge Clamping:** Enhance `HUD.updateObjectiveWaypoint` so `#objective-chevron` displays directional left/right edge arrows when the objective lies behind the player camera.

### 🐛 Likely Bug Fixes & Refactoring
13. **Modularize `GameApp.js` (`4,573` lines):** Extract interior/safehouse transitions, traffic/pedestrian spawn + update loops, and mission/activity lifecycle hooks into focused coordinator modules under `src/app/`.
14. **Audit & Unify `RaycastVehicleController.js`:** Clarify and consolidate the live physics responsibilities between `RaycastVehicleController.js` and `VehicleController` in `src/actors/CharacterController.js` so suspension/anti-roll tuning visibly governs every ground vehicle.

### ⚡ Performance & Code-Quality Wins
15. **Hardware GPU Profiling Pass:** Capture `SettingsSystem.exportDiagnostics()` on real desktop (mid-range GPU) and mobile devices to validate `PostProcessor` (`SSAO`, `SSR`, `SMAA`, `CSM`) pass budgets at 60 FPS and tune `Renderer.updateAdaptiveResolution()` thresholds (`24ms` / `14.5ms`).
16. **Add ESLint + Headless Smoke Script to `package.json`:** Add `"lint"` (ESLint flat config) and `"qa:smoke"` scripts so CI or agents can automatically catch undefined identifiers, `EventBus` contract violations, and runtime console errors on every build.

---

## 11. Quick-Reference Cheat Sheet

| If you want to change… | Look at… |
| --- | --- |
| App bootstrap & DOM element registry | `src/main.js`, `index.html` |
| Main loop, death/arrest/interior & mission wiring | `src/app/GameApp.js` |
| Event contracts & dev payload validation | `src/app/EventBus.js` |
| Keybindings, semantic intents & camera tuning | `src/app/InputManager.js`, `src/app/CameraSettings.js` |
| Theme colors, HUD layout, modal styles, mobile breakpoints | `src/style.css` |
| Graphics presets (`low`/`medium`/`high`/`ultra`/`auto`), keybinds UI, save slots UI, diagnostics JSON | `src/ui/settings/SettingsSystem.js` |
| WebGL2 renderer, CSM shadows, adaptive resolution, `WEBGL_lose_context` recovery | `src/engine/Renderer.js`, `src/engine/PostProcessor.js`, `src/engine/PerformanceTelemetry.js` |
| Day/night cycle & weather effects | `src/engine/DayNightSystem.js`, `src/engine/WeatherSystem.js` |
| District bounds, palettes, landmarks, interior entrances | `src/world/DistrictRegistry.js` |
| Roads, traffic lanes, junctions, crosswalks, islands | `src/world/RoadNetwork.js` |
| Procedural buildings, chunk `near`/`mid`/`far` impostors, streaming LOD | `src/world/WorldBuilder.js`, `src/world/WorldStreamer.js` |
| Enterable interiors (`garage`, `safehouse`, `shop`, `club-afterglow`) | `src/world/InteriorManager.js`, `src/world/InteriorSystem.js` |
| Player movement tuning, stamina, postures, car/boat/plane physics | `src/data/movement-config.js`, `src/actors/CharacterController.js`, `RaycastVehicleController.js`, `BoatController.js`, `AircraftController.js` |
| Pedestrian, Traffic, and Police AI state machines & graphs | `src/actors/PedestrianAI.js`, `TrafficAISystem.js`, `PoliceController.js`, `AgentPerception.js` |
| Wanted stars, dispatch tiers, hide spots, heat contracts, traffic laws | `src/gameplay/WantedSystem.js`, `src/gameplay/TrafficLawSystem.js` |
| Weapons, melee combos, guard/parry, finishers, hitscan hitzones, textured VFX & skids, death/respawn | `src/data/combat/equipment-catalog.js`, `src/gameplay/combat/CombatSystem.js`, `MeleeComboSystem.js`, `CoverSystem.js`, `src/engine/BulletSystem.js`, `ParticleEffects.js`, `BulletDecals.js`, `MuzzleFlashPool.js` |
| Story missions, preconditions, rank & checkpoint retry | `src/data/missions/index.js`, `src/data/missions/*.js`, `src/gameplay/MissionSystem.js` |
| Side activities, world pickups & collectibles | `src/data/activities/activity-catalog.js`, `src/gameplay/ActivitySystem.js`, `src/gameplay/PickupSystem.js`, `src/gameplay/CollectiblesSystem.js` |
| Economy ledger, `rewardOnce`, food/shop items, vehicle catalog, safehouses | `src/data/economy/shop-catalog.js`, `src/data/vehicles/vehicle-catalog.js`, `src/gameplay/economy/EconomySystem.js`, `SafehouseSystem.js` |
| 8-bus audio mixer, radio stations, footsteps, subtitles | `src/audio/AudioManager.js`, `src/audio/AudioSystem.js`, `src/data/audio/audio-catalog.js`, `src/ui/SubtitleOverlay.js`, `ASSET_LICENSES.md` |
| HUD updates, hitmarkers, `WeaponWheel`, circular minimap, full interactive map, touch & gamepad nav | `src/ui/HUD.js`, `src/ui/WeaponWheel.js`, `src/ui/Minimap.js`, `src/ui/map/MapSystem.js`, `src/ui/TouchControls.js`, `src/ui/MenuFocusManager.js` |
| IndexedDB multi-slot saves, Schema v3 validation/migration, client prefs, content schemas | `src/persistence/SaveManager.js`, `src/persistence/ContentValidator.js` |
| Automated unit, contract & golden-scenario tests | `tests/core.test.js` |

---

## How to Use This Document

Read sections 1–6 for context, then jump to section 10 to pick an improvement area. Use section 7 to run and verify changes locally (`node --check`, `npm test`, `npm run build`, and `python3 tools/validate_project_assets.py`), and use section 11 to locate the exact files for any subsystem.
