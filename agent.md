# Palm Mirage · Vice 1985 — Codebase Architecture & Agent Guide

## 1. Project Overview

- **App Name:** Palm Mirage · Vice 1985 (package manifest `"solara-bay-afterglow"` `v0.1.0`, built atop the Solara Bay: Afterglow engine)
- **One-line Description:** A browser-based, 1985 Miami/LA/Havana-inspired 3D open-world action-driving game built with Three.js, Rapier3D WASM physics, procedural Web Audio synthesis, and vanilla DOM/CSS UI.
- **Long Description:** Set in stylized 1985 **Palm Mirage**, players play as Marco "Mako" Vargas—fresh out of lockup with `$2,450`—exploring seven coastal zones (`Ocean Mirage Strip`, `Havana Quarter`, `Mirage Downtown`, `Estate Heights` / `Salazar's Mansion`, `Breakwater Docks`, `Gator Mist Bayou & Sunfield Airstrip`, and offshore `Coral Cays` islands). Players walk, sprint, swim, hijack or purchase 9 vehicle classes (plus speedboats and the Sunbird seaplane), enter 6 isolated 3D interiors, wield 9 melee/ranged weapons (including 12-gauge shotgun, M4-85 carbine, and RPG-85 rocket launcher), use a slow-motion radial weapon/stim/armor wheel, progress through a 5-mission Palm Mirage crime saga plus 7 secondary missions (12 total), run 10 replayable side activities, acquire and collect profits from 4 criminal empire fronts via the 1985 Dynatel 8500X Brick Phone, play 4 interactive 2D canvas mini-games (incl. *Neon Blackjack 1985*), own 4 safehouses (incl. *Coral Keys Stilt Villa* with boat slip), hit 7 unique neon stunt ramps, hunt 12 contraband packages, evade a 0–5★ witness-gated police system, tune cars in a 3D garage showcase, and persist progress across 4 IndexedDB Schema v3 save slots.
- **Problem Solved / Target Users:** Delivers an install-free, zero-backend 1980s coastal sandbox directly in a WebGL 2 browser without external media CDNs or proprietary engine runtimes. Target users are desktop (keyboard/mouse), gamepad, and mobile-touch players, as well as developers and AI agents iterating on the game.
- **Current Stage:** Playable vertical-slice MVP (`0.1.0`). Core 3D city streaming, unified vehicle physics (incl. wet-road traction curve & wheel spray), connected `SIDEWALK_GRAPH` (including `Coral Keys` and `Bayou`), Bayou gators & mansion guards, 3 interactive payphone booths, **Coral Keys Stilt Villa** safehouse with eastern timber boat dock, blinking harbor buoy & dock lanterns, animated safehouse markers (`SafehouseSystem.update`), 4–5★ SWAT roadblock vans & 5★ orbiting Police Interceptor Chopper with spotlight lock, hybrid combat (with modal input isolation & touch `WeaponWheel` drag), 12 story/side missions + playable Criminal Empire takeover missions, 10 activities, 4 paused/ducked 2D mini-games (incl. Club Afterglow *Neon Blackjack 1985* styled with brass/emerald theme & ARIA labels), 6 interiors, Dynatel 8500X Brick Phone (with LCD header, Corrupt Precinct Bribe & Remote Impound Tow), Custom License Plates, 80s Racing Stripes, Neon Underglow & 1/4-Mile Dyno Trial with cyan PB Ghost replay, CRT/VHS filter, 4-station 1985 FM radio + Stereo Banner + reactive DJ news flashes, speed-scaled `Minimap` zoom + payphone/vault rim pips + hover/focus `#minimap-legend`, live keyboard/gamepad Controls Reference Card inside Settings (`buildControlsCardRows`), clean teardown/disposal (`ShopController.dispose`, `audioManager.disposeReactiveNewsListeners`), IndexedDB v3 saves (`WORLD_BOUNDS` Coral Cays clamp + `vehicleStyles` + `blackjackProfit` + prototype-pollution guards), strict ESLint v9 static checks (`import/no-cycle: 'error'`, `0` warnings), headless smoke script (`tools/browser_smoke.mjs`), and `0`-vulnerability production dependencies work end-to-end (`110/120` passing automated tests). Recorded studio voice-over, commissioned live radio stems, an optional external GLB player rig (`ASSET_LICENSES.md`), and real hardware-GPU performance profiling (`docs/performance-gate-report.md`) remain pending, alongside intentional legacy `solara-bay-*` storage keys retained for save compatibility (see Section 9 & `docs/security-audit.md`).

### Repo Layout at a Glance

```text
/
├── index.html                  # Single-page shell; all HUD clusters, modals, shop, map, phone, settings, and touch markup
├── package.json                # Node >=22.12.0 ESM manifest (three, @dimforge/rapier3d-compat, vite, eslint, stats.js)
├── eslint.config.js            # ESLint v9 flat config (recommended, no-undef & import/no-cycle error, no-unused-vars warn)
├── vite.config.js              # Vite config (host 0.0.0.0, port 3000, ES2022 target, sourcemaps, DEV/PROD defines)
├── bun.lock                    # Dependency lockfile
├── ASSET_LICENSES.md           # Provenance register & PENDING tracker for external audio stems and GLB rig
├── README.md                   # High-level project README (retains legacy Solara Bay title & V5 planning index)
├── agent.md                    # Complete codebase architecture & reference guide for AI agents (this file)
├── skills-lock.json            # Local tool/skill lockfile (non-runtime)
├── public/assets/              # Original SVGs, key art (.jpg/.webp/.png), diagrams, and asset-manifest.json
├── src/
│   ├── main.js                 # JS entry point; caches DOM refs, initializes UI systems, error log, and GameApp
│   ├── style.css               # Global CSS (Trapper Keeper neon stripes, CRT/VHS filter, HUD, modals, @media breakpoints)
│   ├── app/                    # GameApp orchestrator (4,451 lines), Phone/Shop/MissionEncounter/WorldLoop/CameraRig controllers, SaveStateMapper, InputManager, CameraSettings, EventBus
│   ├── engine/                 # Renderer (WebGL2/CSM), PostProcessor, PhysicsWorld, DayNightSystem, WeatherSystem, pools
│   ├── world/                  # WorldBuilder, WorldStreamer (LOD), DistrictRegistry, DistrictKit, RoadNetwork, Interiors
│   ├── actors/                 # Player/vehicle/boat/plane controllers, CharacterAnimator/Model, Pedestrian/Traffic/Police AI (incl. SWAT van & 5★ chopper)
│   ├── gameplay/               # MissionSystem, ActivitySystem, PickupSystem, Collectibles, Wanted, TrafficLaw, MiniGames, BlackjackEngine, combat/ (incl. ui-blocking.js), economy/
│   ├── audio/                  # Web Audio 8-bus AudioManager (with ducking, 4 radio stations, reactive DJ news flashes, ads, VO cues) & AudioSystem
│   ├── ui/                     # HUD, WeaponWheel (touch drag), Minimap (speed-scaled zoom + rim pips), MapSystem (5 layer filters), SettingsSystem, Dialogue, SubtitleOverlay, TouchControls, MenuFocusManager, debug/
│   ├── persistence/            # SaveManager (IndexedDB v3 + backups + pollution stripping), save-bounds.js & ContentValidator
│   └── data/                   # Catalogs for brand.js, world-bounds.js, missions (12), activities (10 + 3 payphones), vehicles (9), weapons (9), shops/safehouses, audio, movement
├── tests/
│   ├── core.test.js            # 59 automated unit, contract, combat-blocking, save-sanitization, mini-game pause, map/radio, and golden tests (node:test)
│   └── palm-mirage.test.js     # 61 automated Palm Mirage 1985 content, Coral Cays clamp, stunt ramp, Empire, Phone, Dyno/Plates/Styles, Bayou/Payphone, Chopper/DJ/Blackjack tests
├── tools/                      # validate_project_assets.py (SHA-256 + SVG validator), browser_smoke.mjs (Playwright WebGL smoke), & diagnostics scripts
├── docs/                       # performance-gate-report.md, security-audit.md, blender/physics docs, specs/, archive/
├── prompts/                    # Project planning prompt packs (non-runtime)
└── archive/                    # Historical snapshots (non-runtime)
```

---

## 2. Tech Stack

| Layer | Technology / Library | Version / Details (from `package.json` & repo config) |
| --- | --- | --- |
| Language | JavaScript (ES Modules, `"type": "module"`, target `es2022`) + TypeScript (partial migration) | Node.js `>=22.12.0` (`engines.node`); TypeScript `^6.0.3` dev dependency; `tsconfig.json` with `allowJs: true`, `checkJs: false`, `strict: true`; `npm run typecheck` runs `tsc --noEmit` |
| 3D Rendering | `three` | `0.187.0` (`WebGLRenderer`, `CSM`, `InstancedMesh`, `THREE.LOD`, `EffectComposer`, `SSAOPass`, `SSRPass`, `UnrealBloomPass`, `SMAAPass`, `FXAAPass`, `FilmPass`) |
| Physics | `@dimforge/rapier3d-compat` | `^0.21.0` (WASM rigid bodies, colliders, raycasts; JS collision fallback if WASM fails) |
| Build & Dev Server | `vite` | `8.4.1` (`vite --host 0.0.0.0 --port 3000`, `vite build`, `vite preview`, `base: './'`) |
| Dev Profiling | `stats.js` | `^0.17.0` (`devDependencies`; dynamically imported only when `import.meta.env.DEV` is true) |
| Styling | Vanilla CSS (`src/style.css`) | CSS custom properties, Trapper Keeper headers, CSS-only CRT scanlines & VHS tracking bar (no `backdrop-filter`, no Tailwind) |
| Fonts | Google/system font stack (`Manrope`, `'DM Mono'`, `system-ui`, `monospace`) | Declared in `src/style.css` (falls back gracefully offline without external font requests) |
| State & Routing | Custom ES6 classes + DOM + `EventBus` | Single-page SPA (`index.html`), URL query flags `?autostart=1`, `?safeMode=1` |
| Persistence | Browser `IndexedDB` + `localStorage` fallback | Centralized in `src/persistence/SaveManager.ts` (`solara-bay-db` / `saves`, 4 slots + rotating backups + pref helpers) |
| Audio | Browser Web Audio API | 8-bus mixer (`master`, `music`, `radio`, `ambience`, `sfx`, `vehicle`, `voice`, `ui`), `ConvolverNode`, 3D `PannerNode` |
| Testing | Node built-in test runner (`node:test`) | `npm test` runs `node --test tests/*.test.js` (`120` tests pass); `tools/browser_smoke.mjs` optional headless Chromium check |
| Linting & Security | ESLint v9 flat config + `npm audit` | `eslint` (`^9.39.5`), `@eslint/js` (`^9.39.5`), `eslint-plugin-import` (`^2.32.0`), `globals` (`^17.15.0`); `npm run lint` (`--max-warnings 0`, `0` errors/`0` warnings) + `npm run audit` (`0` prod vulns) |
| Asset Validation | Python 3 stdlib (`tools/validate_project_assets.py`) | Verifies file existence, sizes, SHA-256 against `public/assets/asset-manifest.json`, and SVG XML |
| Backend / Cloud DB | None | 100% client-side offline application; no server routes, auth, or remote telemetry; PWA manifest + service worker in `public/` for offline install |

---

## 3. Architecture

### High-Level Module & Data Flow

```text
  [index.html DOM] <───(refs)─── [src/main.js] ───(creates)───> [GameApp (src/app/GameApp.ts)]
         ^                             │                                   │
         │                             ├─ SettingsSystem / MapSystem       ├─ Phone / Shop / MissionEncounter / WorldLoop Controllers
         │                             ├─ DialogueSystem / SubtitleOverlay ├─ InputManager + TouchControls + EventBus (39 contracts)
         │                             └─ MenuFocusManager (Gamepad)       ├─ Renderer (WebGL2/CSM) + PostProcessor
         │                                                                 ├─ DayNightSystem + WeatherSystem
         │                                                                 ├─ PhysicsWorld (Rapier3D) + SpatialGrid2D
         │                                                                 ├─ WorldBuilder + WorldStreamer + InteriorManager
         │                                                                 ├─ PedestrianAI / TrafficAISystem / PoliceController
         │                                                                 ├─ CombatSystem / WantedSystem / TrafficLawSystem
         │                                                                 ├─ MissionSystem / ActivitySystem / MiniGameSystem
         │                                                                 ├─ PickupSystem / CollectiblesSystem / Stunt Ramps
         │                                                                 ├─ EconomySystem / EmpireSystem / SafehouseSystem
         │                                                                 ├─ AudioManager + AudioSystem (8-bus + 4 FM Radio)
         │                                                                 └─ SaveManager (IndexedDB v3) + ContentValidator
```

### Key Architectural Patterns & Layering

- **Central Orchestrator + Domain Controllers:** `GameApp` (`src/app/GameApp.ts`, `4,451` lines) owns the `requestAnimationFrame` loop, a fixed-step `FixedTimer` at `60 Hz` (max 4 substeps, `dt` clamped to `0.1 s` in `src/engine/Time.js`), time-scale modulation (`0.35×` during `WeaponWheel` hold, brief stunt slow-mo `_stuntSlowMoTimer`), and cross-system wiring, delegating UI/domain workflows to `PhoneController.js`, `ShopController.js`, `MissionEncounterController.js`, `WorldLoopController.js`, `CameraRigController.js`, and `SaveStateMapper.js`.
- **Data-Driven Catalogs & Schema Validation:** Static definitions live under `src/data/` (`missions/`, `activities/activity-catalog.js`, `vehicles/vehicle-catalog.js`, `combat/equipment-catalog.js`, `economy/shop-catalog.js`, `audio/audio-catalog.js`, `movement-config.js`) and are checked at load/test time by `src/persistence/ContentValidator.js`.
- **Separation of Concerns:**
  - *App Orchestration & Domain Controllers:* `src/app/` (`GameApp.ts`, `PhoneController.js`, `ShopController.js`, `MissionEncounterController.js`, `WorldLoopController.js`, `CameraRigController.js`, `SaveStateMapper.js`)
  - *Simulation & Rules:* `src/actors/`, `src/gameplay/`, `src/world/`, `src/engine/`
  - *UI Presentation:* `src/ui/` (`HUD.js`, `WeaponWheel.js`, `Minimap.js`, `MapSystem.js`, `SettingsSystem.js`, `Dialogue.js`, `SubtitleOverlay.js`, `TouchControls.js`, `MenuFocusManager.js`) + `index.html` / `src/style.css`
  - *Persistence:* `src/persistence/SaveManager.ts` (single storage boundary for `IndexedDB` and `localStorage`)
- **Cross-System Invariants:**
  - *Single Atmosphere Owner:* `DayNightSystem` is the sole owner of `skyDome.uniforms`, sun/moon orbits, fog density/color (including Bayou dense fog), tone-mapping exposure, and throttled PMREM map rebuilds (`WeatherSystem` never mutates sky uniforms directly).
  - *Typed `EventBus` (`src/app/EventBus.ts`):* 39 `EVENT_CONTRACTS` validated via `validatePayload()` in dev/strict mode, recording malformed/undeclared events to a 40-entry `violations` buffer.
  - *Semantic Input Intents (`src/app/InputManager.js`):* Controllers poll `moveAxes(out)`, `crouchHeld()`, `proneHeld()`, `pitchDownHeld()`, `sprintHeld()`, `walkHeld()`, and `brakeHeld()`.
  - *Wanted Suppression Boundary:* Missions control police heat via `WantedSystem.suppressHeat()`, `clearHeatSuppression()`, and `forceHeat()`.
  - *Centralized Storage:* All `localStorage` and `indexedDB` calls in `src/` go through `SaveManager.ts` (`readClientPref`, `writeClientPref`, `readJsonPref`, `writeJsonPref`, `save`, `load`).
- **Entry Points:**
  - HTML shell: `index.html`
  - JS entry: `src/main.js` (caches DOM handles in `ui`, installs global `error`/`unhandledrejection` ring buffer `window.__solaraErrorLog`, creates `DialogueSystem`, `SubtitleOverlay`, `MenuFocusManager`, `MapSystem`, `SettingsSystem`, `GameApp`, exposes `window.__solaraDialogue`, `window.__solaraMap`, `window.__solaraSettings`, `window.__solaraSubtitles`, and calls `app.init()`).

---

## 4. Features (Current)

| # | Feature | Summary | Status | Key Files |
| --- | --- | --- | --- | --- |
| 4.1 | Procedural 3D City & Streaming LOD | 7 zones + Gator Mist Bayou + Salazar Mansion + Palm Mall + Coral Cays; 4×4 spatial LOD chunks | ✅ Working | `WorldBuilder.js`, `WorldStreamer.js`, `DistrictRegistry.js`, `DistrictKit.js`, `RoadNetwork.js` |
| 4.2 | Day/Night Cycle & Weather | 24h lighting/sky/PMREM cycle + clear/overcast/rain/fog weather + Bayou mist | ✅ Working | `DayNightSystem.js`, `WeatherSystem.js` |
| 4.3 | On-Foot Locomotion & Rig | Walk/sprint/crouch/prone/dodge/swim/vault + 29 anim clips + 2-bone IK + 4 outfits | ⚠️ Partial | `CharacterController.js`, `CharacterAnimator.js`, `CharacterModel.js`, `anim-clips.js` |
| 4.4 | Land Vehicles, Speedboats & Aircraft | 9 land vehicle classes (Muscle, Golf Cart, Flatbed, etc.), speedboat, Sunbird seaplane | ✅ Working | `CharacterController.js`, `RaycastVehicleController.js`, `BoatController.js`, `AircraftController.js`, `vehicle-catalog.js` |
| 4.5 | Stunt Ramps & Drift/Air Bonuses | 7 neon-trimmed stunt ramps + launch-point ramp tracking + drift bonuses + slow-mo shake | ✅ Working | `WorldBuilder.js`, `RaycastVehicleController.js`, `CharacterController.js`, `GameApp.ts` |
| 4.6 | Pedestrian AI & Bayou/Mansion Ambient Life | 5-state FSM, full `SIDEWALK_GRAPH` incl. Coral Keys & Bayou, Bayou gators & armed mansion guards | ✅ Working | `PedestrianAI.js`, `WorldLoopController.js`, `AgentPerception.js`, `SpatialGrid.js` |
| 4.7 | Traffic AI & Law Enforcement | Multi-lane road following, signals, yielding, hijacks, witness-gated traffic citations | ✅ Working | `TrafficAISystem.js`, `RoadNetwork.js`, `TrafficLawSystem.js`, `WorldLoopController.js` |
| 4.8 | Wanted System, Arrest & Respawn | 0–5★ pursuit, 4–5★ SWAT roadblock vans, 5★ Police Interceptor Chopper w/ spotlight lock, hide spots, arrest/impound | ✅ Working | `WantedSystem.js`, `PoliceController.js`, `CombatSystem.js`, `GameApp.ts` |
| 4.9 | Hybrid Combat, Armor & Slow-Mo Wheel | 9 weapons (Shotgun, Carbine, RPG-85), Colada Stim, Armor Plate, parry/finisher, modal block, touch wheel drag | ✅ Working | `CombatSystem.js`, `ui-blocking.js`, `MeleeComboSystem.js`, `CoverSystem.js`, `WeaponWheel.js`, `equipment-catalog.js` |
| 4.10 | Story Campaign (5 Main + 7 Side Jobs) | 5-mission Palm Mirage saga (Sal, Camila, Rico, Don Salazar) + 7 secondary jobs (12 total) | ✅ Working | `MissionSystem.js`, `MissionEncounterController.js`, `src/data/missions/*.js`, `ContentValidator.js` |
| 4.11 | Replayable Side Activities & Payphones | 10 contracts (races, courier, taxi, regatta, sky rings, smuggling) + 3 ringing neon payphone booths | ✅ Working | `ActivitySystem.js`, `MissionEncounterController.js`, `activity-catalog.js` |
| 4.12 | 1985 Brick Phone (`N`), Bribe & Empire | Dynatel 8500X LCD header, Corrupt Bribe, Remote Tow, 4 Empire fronts + `TAKEOVER` missions, FM tuner | ✅ Working | `PhoneController.js`, `EmpireSystem.js`, `MissionSystem.js`, `index.html` |
| 4.13 | Interactive 1985 Mini-Games (4 Games) | Canvas *Star Viper 1985*, *Armory Range*, *Palm Mall RC Circuit*, *Neon Blackjack 1985* w/ pause + audio ducking | ✅ Working | `MiniGameSystem.js`, `BlackjackEngine.js`, `AudioManager.js`, `InteriorManager.js`, `GameApp.ts` |
| 4.14 | World Pickups & 12 Contraband Packages | 9 pickups (health/armor/ammo/cash) + 12 rotating neon contraband pickups (`$250` + `$2,500` set bonus) | ✅ Working | `PickupSystem.js`, `CollectiblesSystem.js` |
| 4.15 | 6 Enterable 3D Interiors & Loft Terminal | Sal's Auto Works, Ocean Mirage Loft (Replay/Ledger Terminal), Armory, Club Afterglow (Blackjack), Palm Mall, Sal's Edge Bar | ✅ Working | `InteriorManager.js`, `InteriorSystem.js`, `DistrictRegistry.js` |
| 4.16 | Economy, Shops, Plates, Styles, Dyno & Safehouses | 3D showcase, upgrades, Plates (`$250`), Racing Stripes/Underglow (`$200`), 1/4-Mile Dyno + PB Ghost (`$350`), 4 safehouses (incl. Coral Keys Stilt Villa & boat slip) | ✅ Working | `ShopController.js`, `EconomySystem.js`, `SafehouseSystem.js`, `shop-catalog.js` |
| 4.17 | 8-Bus Web Audio, 4 FM Radio Stations & Ads | Procedural synth music, 4 1985 FM stations + DJ banter + reactive news flashes + 4 ads + Stereo Banner | ⚠️ Partial | `AudioManager.js`, `AudioSystem.js`, `audio-catalog.js`, `HUD.js`, `SubtitleOverlay.js` |
| 4.18 | HUD, Map Pins, Controls & CRT/VHS UI | Hitmarkers, stagger bar, speed-scaled `Minimap` + rim pips, GPS/Journal + 5 filters, onboarding hint, CRT/VHS | ✅ Working | `HUD.js`, `Minimap.js`, `MapSystem.js`, `InputManager.js`, `TouchControls.js`, `MenuFocusManager.js` |
| 4.19 | Quality Presets, Telemetry & Schema v3 Saves | `auto`/`low`/`medium`/`high`/`ultra`/`custom`, CSM/Post-FX, context recovery, 4 IndexedDB v3 slots | ✅ Working | `Renderer.js`, `PostProcessor.js`, `PerformanceTelemetry.js`, `SettingsSystem.js`, `SaveManager.ts`, `SaveStateMapper.js` |

### 4.1 Procedural 3D City, Districts & Streaming LOD
- **Summary:** Generates the `252×252 m` coastal metropolis plus offshore Coral Cays and streams 16 spatial chunks across three LOD tiers.
- **User-facing behavior:** Players explore `Ocean Mirage Strip` (`MARINA CRESCENT`), `Havana Quarter` (`OLD LANTERN`), `Mirage Downtown` (`GLASSLINE`), `Estate Heights` (`PALMETTO HEIGHTS`) & `Salazar's Mansion`, `Breakwater Docks` (`BREAKWATER WORKS`), `Sunfield` airstrip & `Gator Mist Bayou`, and `Coral Cays` (`CORAL KEYS`), with live district updates on the HUD and map.
- **Files / components involved:** `src/world/WorldBuilder.js`, `src/world/WorldStreamer.js`, `src/world/DistrictRegistry.js`, `src/world/DistrictKit.js`, `src/world/RoadNetwork.js`, `src/engine/ProceduralTextures.js`.
- **Data / APIs it depends on:** `CITY_BOUNDS`, `DISTRICT_DEFS`, `BAYOU_ZONE`, `PALM_MALL_POS`, `SALS_BAR_POS`, `MANSION_COMPOUND`, `CORAL_KEY_ISLANDS`, `getZoneDisplayName()`, `EventBus` (`'world:districtChanged'`).
- **Edge cases and current limitations:** Mainland grid is fixed at `[-126..126]` with `Coral Cays` out to `x: -245`. `WorldStreamer` transitions 16 `64×64 m` chunks between `nearGroup`, `midGroup`, and `farGroup` (merged impostors) with `20 m` hysteresis.
- **Status:** ✅ Working

### 4.2 Day/Night Cycle & Weather System
- **Summary:** Unified 24-hour sun/moon sky dome, lighting, PMREM, and weather simulation with zone-specific Bayou mist.
- **User-facing behavior:** Sky gradients, sun/moon position, starfields, water reflections, and Art Deco neon signage shift continuously across dawn, noon, sunset, and night; players can press `T` to cycle `clear`, `overcast`, `rain`, and `fog`, while `Gator Mist Bayou` boosts fog density (`0.0068`).
- **Files / components involved:** `src/engine/DayNightSystem.js`, `src/engine/WeatherSystem.js`, `src/app/GameApp.ts`.
- **Data / APIs it depends on:** `KEYFRAMES`, `DISTRICT_FOG_TUNING`, `Renderer` (`skyDome.uniforms`, `pmremGenerator`), `EventBus` (`'weather:changed'`).
- **Edge cases and current limitations:** PMREM environment map updates are throttled (`3.5 s` cooldown) to prevent frame stalls.
- **Status:** ✅ Working

### 4.3 On-Foot Locomotion, Outfits & Procedural Rig
- **Summary:** Third-person articulated character controller supporting multi-posture locomotion, swimming, vaulting, 29 animations, IK, and 4 outfits.
- **User-facing behavior:** Players walk (`X` toggle), sprint (`Shift`, drains stamina), jump (`Space`), crouch (`C`), prone (`Z`), dodge-roll (`L-Ctrl`), swim in bay waters, vault low ledges, swap camera shoulder (`V`), and wear 4 1985 outfits (`Mako Vice Linen`, `Palm Sunset Bomber`, `Club Mirage Blazer`, `Bayou Windbreaker`) with held 3D weapons (`attachWeaponToHumanoid`).
- **Files / components involved:** `src/actors/CharacterController.js`, `src/actors/CharacterAnimator.js`, `src/actors/AnimationGraph.js`, `src/actors/anim-clips.js`, `src/actors/CharacterModel.js`, `src/data/movement-config.js`.
- **Data / APIs it depends on:** `MOVEMENT_CONFIG`, `characterOutfitCatalog`, `REQUIRED_CHARACTER_CLIPS`, `InputManager`, `PhysicsWorld`.
- **Edge cases and current limitations:** External authored GLB rig (`public/assets/characters/player_rig.glb`) is `PENDING` in `ASSET_LICENSES.md`, so the procedural articulated humanoid skeleton is always active.
- **Status:** ⚠️ Partial (procedural rig active; external GLB rig pending)

### 4.4 Land Vehicles, Speedboats & Aircraft
- **Summary:** Multi-modal driving, watercraft, and flight across 9 land vehicle classes, boats, and a seaplane.
- **User-facing behavior:** Players press `F` to enter/exit or hijack 9 road vehicle classes (`vehicle.coupe`, `sedan`, `sport`, `muscle`, `motorcycle`, `compact`, `golf-cart`, `van`, `flatbed`), docked speedboats (`BoatController`), or the Sunbird light plane (`AircraftController`); control gears, boost (`Shift`), handbrake (`Space`), headlights (`L`), and horn (`H`); and suffer progressive damage (`intact` → `scratched` → `damaged` → `critical` → `destroyed` with smoke/fire).
- **Files / components involved:** `src/actors/CharacterController.js` (`VehicleController`, `makeVehicleMesh`, `makeVehicleLOD`), `src/actors/RaycastVehicleController.js`, `src/actors/BoatController.js`, `src/actors/AircraftController.js`, `src/data/vehicles/vehicle-catalog.js`.
- **Data / APIs it depends on:** `vehicleCatalog`, `InputManager`, `PhysicsWorld`, `EventBus` (`'vehicle:entered'`, `'vehicle:exited'`, `'vehicle:collision'`).
- **Edge cases and current limitations:** Authoritative physics split is explicitly documented and deterministic: `VehicleController` handles horizontal throttle/steering/drift/gear/boost kinematics (`120`-step fixed-`dt` golden test verified), while `RaycastVehicleController` (gated behind `VehicleController.flags.useRaycastVehicle`, default `true` with `groundHeightAt` fallback when `false`) handles 4-wheel ground raycast suspension, ramp launch detection, and airborne gravity.
- **Status:** ✅ Working

### 4.5 Stunt Ramps & Drift/Air Bonuses
- **Summary:** Seven unique neon-lipped stunt ramps with launch-point attribution plus live drift cash rewards across Palm Mirage.
- **User-facing behavior:** Sustaining high-angle drifts pays cash bonuses (`DRIFT BONUS · +$...`); launching off ramps triggers air-time stunt bonuses, and clearing each of the 7 unique ramps (`Marina Seawall Leap`, `Havana Alley Jump`, `Sunfield Tarmac Launch`, `Gator Mist Bayou Ramp`, `Breakwater Container Gap`, `Mirage Plaza Skyjump`, `Estate Hedge Launcher`) awards `$500–$850`, triggers a `0.55 s` stunt slow-motion camera shake, and increments `STUNT JUMPS` (`x/7`) on the Brick Phone dossier.
- **Files / components involved:** `src/world/WorldBuilder.js` (`rampSpecs`, `getStuntRamps`), `src/actors/RaycastVehicleController.js` (`resolveStuntLandingRamp`), `src/actors/CharacterController.js`, `src/app/GameApp.ts` (`completedStuntJumps`), `src/persistence/SaveManager.ts` (`stuntJumps`).
- **Data / APIs it depends on:** `EconomySystem.addCash()`, `SaveManager.save()`.
- **Edge cases and current limitations:** `RaycastVehicleController.stepSuspension()` records `state.lastLaunchRampId` at the moment of ramp-lip launch (clearing it on low-airtime non-stunt landings), and `resolveStuntLandingRamp()` attributes unique stunt completions by `lastLaunchRampId` first—falling back to `28 m` landing proximity only with a `DEV` console warning.
- **Status:** ✅ Working

### 4.6 Pedestrian AI, Bayou Life & Mansion Guards
- **Summary:** Sidewalk crowd simulation across all mainland districts, Coral Keys, and Bayou boardwalks, paired with animated Bayou gators and armed Salazar Mansion guards.
- **User-facing behavior:** Pedestrians stroll a single connected bidirectional `SIDEWALK_GRAPH` spanning mainland districts, `Coral Keys` (`sw.ck.0`..`sw.ck.south`), and `Gator Mist Bayou` (`sw.bayou.0`..`sw.bayou.2`), gather at district spots, steer around traffic, and panic within a bounded radius; 4 animated alligators prowl `Gator Mist Bayou` waters (`computeBayouGatorPos()`), and 4 armed perimeter guards patrol `MANSION_COMPOUND` (`WAYPOINT_MANSION_LOOP`) outside story missions.
- **Files / components involved:** `src/actors/PedestrianAI.js`, `src/app/WorldLoopController.js`, `src/actors/AgentPerception.js`, `src/engine/SpatialGrid.js`, `src/world/RoadNetwork.js`.
- **Data / APIs it depends on:** `SIDEWALK_GRAPH`, `BAYOU_ZONE`, `MANSION_COMPOUND`, `PedestrianAI.getDistrictPedestrianSchedule()`, `SeededRandom`, `Renderer` frustum culling.
- **Edge cases and current limitations:** Uses distance simulation LOD (`near`/`mid`/`far`) and `55 m` head-detail culling; ambient Bayou gators and mansion perimeter guards render/patrol via `WorldLoopController` and dispose cleanly on app shutdown.
- **Status:** ✅ Working

### 4.7 Traffic AI & Law Enforcement Rules
- **Summary:** Lane-following urban traffic respecting signals and yielding, paired with witness-gated traffic infractions.
- **User-facing behavior:** Ambient vehicles circulate on `RoadNetwork` lanes, obey intersection signals, yield to obstacles, and can be hijacked; running red lights, speeding past district limits (`20–34`), or crashing near witnesses triggers `TrafficLawSystem` violations on `#law-badge`.
- **Files / components involved:** `src/actors/TrafficAISystem.js`, `src/world/RoadNetwork.js`, `src/gameplay/TrafficLawSystem.js`, `src/app/GameApp.ts`.
- **Data / APIs it depends on:** `DISTRICT_SPEED_LIMITS`, `RESTRICTED_DISTRICTS` (`BREAKWATER WORKS`, `SUNFIELD`), `WantedSystem`, `HUD.setLawStatus()`.
- **Edge cases and current limitations:** Traffic `InstancedMesh` instances cull outside camera frustum or beyond `72 m` via `ZERO_MAT4`.
- **Status:** ✅ Working

### 4.8 Wanted System, Police Pursuit, Arrest & Death Respawn
- **Summary:** Witness-gated 0–5★ escalation with search cooldowns, roadblocks, hide spots, arrest/impound, and clinic respawn.
- **User-facing behavior:** Witnessed crimes add heat after a report delay; police escalate across `DISPATCH_PROFILES` (`0..5★`, deploying up to 6 pursuit units and 2 roadblocks); breaking line-of-sight enters `searching` (`#wanted-search-bar`) and accelerates decay inside `HIDE_SPOTS` or swapped vehicles; getting busted charges `$150` + impounds the active vehicle at the precinct; dying respawns Mako at the nearest clinic or owned safehouse with a difficulty-scaled medical fee.
- **Files / components involved:** `src/gameplay/WantedSystem.js`, `src/actors/PoliceController.js`, `src/gameplay/combat/CombatSystem.js`, `src/app/GameApp.ts`.
- **Data / APIs it depends on:** `DISPATCH_PROFILES`, `HIDE_SPOTS`, `HOSPITAL_SPAWNS`, `PRECINCT_SPAWNS`, `SafehouseSystem`, `EventBus` (`'wanted:changed'`, `'combat:playerRespawned'`).
- **Edge cases and current limitations:** Respawn picks a clinic/safehouse clear of buildings and active search radius *before* clearing wanted heat, fails active missions/activities (`'player-dead'`), and guards autosave with `beginFragileTransition`/`endFragileTransition`.
- **Status:** ✅ Working

### 4.9 Hybrid Melee & Ranged Combat, Armor & Slow-Mo Weapon Wheel
- **Summary:** Tactical melee (combos, guard, timed parry, finishers), hitscan firearms with hitzones and explosives, cover peeking, and a slow-motion radial wheel.
- **User-facing behavior:** Tap `Q` to swap or hold `Q` (`0.35×` slow-mo) to open `WeaponWheel` across owned weapons (9 catalog weapons: `Bare Hands`, `Crowbar`, `Baseball Bat`, `Service Pistol`, `Compact SMG`, `12-Gauge Pump Shotgun` 6 pellets, `M4-85 Assault Carbine`, `Marksman Rifle`, `RPG-85 Rocket Launcher` with `6 m+` explosive blast radius) plus `Colada Stim` (`+35 HP`) and `Armor Plate` (`+35 Armor` for `$120`). Supports dodge i-frames (`L-Ctrl`), melee guard/timed parry (`RMB`), staggered finisher takedowns (`#enemy-telegraph` with `#enemy-stagger-fill`), cover/peek (`G`), contextual `#combat-tip` prompts, hitzone 4-tick hitmarkers, 6-arc damage indicators, pooled ragdolls/decals/particles, and toggle-or-hold ADS.
- **Files / components involved:** `src/gameplay/combat/CombatSystem.js`, `MeleeComboSystem.js`, `CoverSystem.js`, `src/data/combat/equipment-catalog.js`, `src/ui/WeaponWheel.js`, `src/ui/HUD.js`, `src/engine/BulletSystem.js`, `ParticleEffects.js`, `MuzzleFlashPool.js`, `BulletDecals.js`, `RagdollPool.js`.
- **Data / APIs it depends on:** `equipmentCatalog`, `WHEEL_ICON_PATHS`, `PhysicsWorld` raycasts, `EventBus` (`'combat:hitmarker'`, `'combat:parry'`, `'combat:armorApplied'`, `'weapon:changed'`, `'tip:shown'`).
- **Edge cases and current limitations:** `CombatSystem._isUiBlocking()` delegates to pure `shouldBlockCombat(flags)` (`src/gameplay/combat/ui-blocking.js`), blocking combat input across all 10 modal/overlay states (`mapOpen`, `settingsOpen`, `dialogueActive`, `missionCompleteOpen`, `shopOpen`, `safehouseTerminalOpen`, `phoneOpen`, `activitiesOpen`, `missionBriefOpen`, `miniGameActive`).
- **Status:** ✅ Working

### 4.10 Story Campaign (5 Palm Mirage Main Missions + 7 Secondary Jobs)
- **Summary:** Twelve multi-objective jobs led by a 5-mission 1985 Palm Mirage narrative arc starring Sal Bellini, Camila Reyes, Rico "Chrome" Vega, and Don Mateo Salazar.
- **User-facing behavior:** Players accept jobs via world contacts (`E`), `#phone-screen` (`Contacts` tab), or the Ocean Mirage Loft terminal; track objectives across 15 validated types (including `destroy-target` and `assassinate` with live `#mission-target-bar` boss/vehicle HP); earn S/A/B/C ranks, first-clear cash (`$3,200`–`$15,000`), story flags, and replay at 50% payout with checkpoint retry on failure.
- **Files / components involved:** `src/gameplay/MissionSystem.js`, `src/data/missions/index.js`, `stolen-sunset.js`, `sals-debt.js`, `camila-sting.js`, `chrome-vendetta.js`, `kingpin-mansion.js`, `marina-relay.js`, `coastal-courier.js`, `downtown-collect.js`, `harbor-deliver.js`, `escort-protect.js`, `city-race.js`, `heat-escape.js`, `src/persistence/ContentValidator.js`.
- **Data / APIs it depends on:** `checkMissionPreconditions()`, `EconomySystem.rewardOnce()`, `WantedSystem`, `EventBus` (`'mission:started'`, `'mission:completed'`, `'mission:failed'`).
- **Edge cases and current limitations:** 12 story/side missions exist in `src/data/missions/index.js` (plus dynamically built Empire Tier 2/3 takeover missions); the `#phone-screen` `1985 DOSSIER` tab displays `STORY MISSIONS: X/5`.
- **Status:** ✅ Working

### 4.11 Replayable Side Activities & Payphone Booths
- **Summary:** Ten timed free-roam contracts plus 3 glowing 1985 payphone booths that ring when approached and dispatch anonymous hit/smuggling gigs.
- **User-facing behavior:** Players launch any of the 10 `SIDE_ACTIVITIES` from world gates (`E`), `#activities-screen`, or the Brick Phone (`Arcade / Gigs` tab), or answer 3 neon-cyan `PAYPHONE_BOOTHS` (`Havana Quarter`, `Ocean Mirage Strip`, `Breakwater Docks`) when within range (`E`) to start rotating anonymous contracts (`Payphone Contract: Havana Hit`, `Bayou Moonshine Smuggle`, `Coral Keys Contraband Drop`).
- **Files / components involved:** `src/gameplay/ActivitySystem.js`, `src/app/MissionEncounterController.js`, `src/data/activities/activity-catalog.js` (`PAYPHONE_BOOTHS`, `getPayphoneBooths`), `src/app/GameApp.ts`.
- **Data / APIs it depends on:** `SIDE_ACTIVITIES`, `ContentValidator.validateActivityDefinition()`, `EconomySystem`, `EventBus` (`'activity:started'`, `'activity:completed'`, `'activity:failed'`, `'payphone:answered'`).
- **Edge cases and current limitations:** Answering a payphone starts a `45 s` booth cooldown and cannot overlap an active story mission or activity; water/air activities verify or provide boat/seaplane access.
- **Status:** ✅ Working

### 4.12 1985 Brick Phone (`N`), Corrupt Bribe & Criminal Empire
- **Summary:** Dynatel 8500X mobile menu with hardware LCD telemetry, Corrupt Precinct Bribe, Remote Impound Tow, Contacts, 4 Empire fronts, Arcade/Gigs launcher, and 1985 Dossier + FM tuner.
- **User-facing behavior:** Pressing `N` (or `#phone-button`) opens `#phone-screen` displaying `#phone-lcd-header` (`SIG 3–5/5`, `BAT %`, live district name, vault cash). Across 4 tabs, players accept unlocked jobs (`CONTACTS`), use `Corrupt Precinct Contact` to wipe `1–3★` (`$600`) or `4–5★` (`$1,200`) heat (`90 s` cooldown, locked on active missions) or call `Remote Impound Tow` (`$250`), buy/upgrade/collect or launch `TAKEOVER` missions for 4 Empire fronts (`EMPIRE`), launch mini-games/activities (`ARCADE / GIGS`), and tune FM stations (`1985 DOSSIER`).
- **Files / components involved:** `src/app/PhoneController.js` (`computeBribeCost`, `evaluateBribeAvailability`, `computeDistrictSignalBars`), `src/gameplay/economy/EmpireSystem.js` (`getEmpireMissionId`, `buildEmpireAssetMissionDef`, `resolveEmpireMissionById`), `src/gameplay/MissionSystem.js`, `src/app/GameApp.ts`, `index.html` (`#phone-screen`), `src/persistence/SaveManager.ts`.
- **Data / APIs it depends on:** `EMPIRE_FRONTS`, `EconomySystem.remoteImpoundRelease()`, `WantedSystem.forceHeat()`, `EventBus` (`'bribe:applied'`, `'empire:purchased'`, `'empire:upgraded'`, `'empire:incomeAccrued'`, `'empire:collected'`).
- **Edge cases and current limitations:** `bribeCooldownUntil` persists across saves in Schema v3. Completing a dynamically resolved `mission.empire.*` takeover mission awards mission cash once via `EconomySystem.rewardOnce()` and invokes `EmpireSystem.upgradeFront(frontId, { freeFromMission: true, grantRewardCash: false })`.
- **Status:** ✅ Working

### 4.13 Interactive 1985 Mini-Games (3 Canvas Games)
- **Summary:** Three playable 1985 2D canvas mini-games launchable from interiors or the Brick Phone with world-simulation pause and audio ducking.
- **User-facing behavior:** Players pay an entry fee (`$25`–`$50`) to play *Star Viper 1985* (`arcade` space shooter at Club Afterglow / Palm Mall / Sal's Edge Bar), *Boardwalk Armory Range* (`shooting-range` timed click-target gallery), or *Palm Mall RC Circuit* (`rc-course` 8-gate overhead RC time trial), winning cash payouts and saving `arcadeHighScore`, `rangeBestScore`, and `rcBestTime`.
- **Files / components involved:** `src/gameplay/MiniGameSystem.js` (`shouldPauseForMiniGame`, `end`), `src/audio/AudioManager.js` (`duck`, `updateDucking`), `src/world/InteriorManager.js`, `src/app/GameApp.ts`, `src/style.css` (`.minigame-overlay`).
- **Data / APIs it depends on:** `MINIGAME_DEFS`, `EconomySystem`, `EventBus` (`'minigame:started'`, `'minigame:completed'`, `'game:paused'`), `SaveManager` (`miniGameRecords`).
- **Edge cases and current limitations:** Rendered dynamically into `document.body` (`#minigame-overlay`) on `start()`. Starting sets `app.paused = true`, preserves `_priorPaused`, emits `game:paused` (`{ paused: true, reason: 'minigame' }`), and ducks `worldSfx`, `vehicle`, and `radio` audio buses to `0.2` while keeping `ui` arcade SFX at `1.0`. Calling `stop()` or `end()` / `Escape` restores prior pause state and restores audio buses to `1.0`.
- **Status:** ✅ Working

### 4.14 World Pickups & 12 Contraband Packages
- **Summary:** Nine world-placed tactical pickups plus 12 rotating neon contraband collectibles hidden across districts, Bayou, Mansion, and Palm Mall.
- **User-facing behavior:** Players collect respawning health/armor/ammo pickups and one-time cash envelopes (`$350`–`$500`), plus 12 octahedron contraband drops (`$250` each + `$2,500` completion bonus).
- **Files / components involved:** `src/gameplay/PickupSystem.js`, `src/gameplay/CollectiblesSystem.js`.
- **Data / APIs it depends on:** `WORLD_PICKUPS`, `CONTRABAND_LOCATIONS`, `ContentValidator`, `EconomySystem.rewardOnce()`, `EventBus` (`'pickup:collected'`).
- **Edge cases and current limitations:** Health/armor/ammo pickups refuse collection when full (`cap_full`), ammo pickups refuse if the matching weapon isn't owned (`not_applicable`), and `SaveManager` stores collectibles under `collectedVinyls` / `vinylBonusAwarded` for backward save compatibility.
- **Status:** ✅ Working

### 4.15 6 Enterable 3D Interiors & Ocean Mirage Loft Terminal
- **Summary:** Six isolated 3D interior rooms with stations, reverb, GPU resource cleanup, and an Ocean Mirage Loft replay/ledger terminal.
- **User-facing behavior:** Players press `E` at exterior doors (`Sal's Auto Works`, `Ocean Mirage Loft`, `Boardwalk Armory`, `Club Afterglow`, `Palm Mall`, `Sal's Edge Bar`) to fade into self-contained rooms; access garage/armory/boutique shops, save at the Loft bed, launch mini-games (`arcade`, `shooting-range`, `rc-course`), talk to contacts (`Sal Bellini`), or use `#safehouse-terminal-screen` inside Ocean Mirage Loft to replay missions and inspect the `moneyLedger`.
- **Files / components involved:** `src/world/InteriorManager.js`, `src/world/InteriorSystem.js`, `src/world/DistrictRegistry.js` (`INTERIOR_ENTRANCES`), `src/app/GameApp.ts`.
- **Data / APIs it depends on:** `ROOM_CONFIGS`, `WorldStreamer.disposeObject3DResources()`, `AudioManager` reverb zones, `#interior-fade`, `#safehouse-terminal-screen`.
- **Edge cases and current limitations:** Entering an interior hides `worldGroup`; exiting disposes interior GPU geometries/materials to prevent memory leaks across transitions.
- **Status:** ✅ Working

### 4.16 Economy, Shops, Custom Plates, 1/4-Mile Dyno & Safehouses
- **Summary:** Idempotent cash ledger powering vehicle/upgrade/paint/custom-plate showcase, coastal quarter-mile dyno trials, weapons/ammo, outfits, healing items, and 4 safehouses (incl. `Coral Keys Stilt Villa` with private boat slip).
- **User-facing behavior:** Earn cash from jobs/activities/empire/stunts/drifts/pickups; open `#shop-screen` (managed by `ShopController.js` over a draggable 3D turntable camera) to preview paint colors, compare engine/brakes/suspension bars (`#shop-dyno`), stamp Custom 1985 License Plates (`$250`, live 3D rear plate canvas texture `applyPlateTextureToVehicle()`), launch a coastal `1/4-Mile Dyno Trial` (`#dyno-trial-hud`, `0–60 mph` & `402.34 m` checkpoint gate, `$350` first-run bonus per vehicle), buy 9 vehicles, 9 weapons, 4 food/clinic items, 4 outfits, 4 safehouses, or clear impounded cars.
- **Files / components involved:** `src/app/ShopController.js` (`computeDynoStep`, `QUARTER_MILE_METERS`), `src/actors/CharacterController.js` (`applyPlateTextureToVehicle`), `src/gameplay/economy/EconomySystem.js` (`setVehiclePlate`, `recordDynoRun`), `src/gameplay/economy/SafehouseSystem.js`, `src/data/economy/shop-catalog.js`, `src/data/vehicles/vehicle-catalog.js`.
- **Data / APIs it depends on:** `shopCatalog`, `vehicleCatalog`, `ContentValidator`, `SaveManager` (`moneyLedger`, `rewardOnceKeys`, `vehiclePlates`, `dynoRecords`), `EventBus` (`'economy:transaction'`, `'plate:customized'`, `'dyno:completed'`).
- **Edge cases and current limitations:** Starting a story mission cleanly aborts any active dyno trial (`abortQuarterMileTrial()`); `moneyLedger` retains the last 100 entries on save sanitization. Centralized brand strings live in `src/data/brand.js` (`BRAND`).
- **Status:** ✅ Working

### 4.17 Procedural 8-Bus Audio, Spatial SFX & 4 FM Radio Stations
- **Summary:** Web Audio synthesizer with 8 independent mix buses, 4 1985 FM radio stations with DJ banter and satirical ads, animated Stereo Banner, spatial 3D SFX, and reverb.
- **User-facing behavior:** Switch between `Wave 85.5 FM · Synth-Pop`, `Sunset Shred 104 · Glam`, `Mirage Beat 98 · Hip-Hop`, `Fuego 107 FM · Freestyle`, or `OFF` via `B`, Settings, or the Brick Phone; view the `#stereo-banner` car-dash frequency/station pop-in (`getRadioStationMeta()`, `'radio:changed'`); hear procedural basslines, timed subtitled DJ banter (`DJ Roxanne`, `Blaze Vance`, etc.) & 4 satirical 1985 commercials, dynamic pursuit music, 5-surface footsteps, vehicle/siren synth, and interior reverb.
- **Files / components involved:** `src/audio/AudioManager.js` (`RADIO_FREQUENCIES`, `getRadioStationMeta`), `src/audio/AudioSystem.js`, `src/data/audio/audio-catalog.js`, `src/ui/HUD.js` (`showStereoBanner`), `src/ui/SubtitleOverlay.js`, `ASSET_LICENSES.md`.
- **Data / APIs it depends on:** `RADIO_STATION_LIST`, `SATIRICAL_ADS_1985`, `audioCatalog`, `SaveManager` (`solara-bay-audio-mix-v1`), `EventBus` (`'radio:changed'`).
- **Edge cases and current limitations:** Audio unlocks on user gesture. Live recorded voice-over (`voice/*.ogg`) and commissioned radio music files (`radio/*.ogg`) remain `PENDING` in `ASSET_LICENSES.md`.
- **Status:** ⚠️ Partial (procedural synthesis + subtitles complete; external `.ogg` stems pending)

### 4.18 HUD, Map Pin Filters, Controls & 1985 Retro Filter
- **Summary:** Full 1985 HUD, circular minimap, interactive A* GPS map + 5 toggleable pin layer filters + Discovery Journal, pause shortcuts, one-time onboarding hint, remappable controls, gamepad/touch, and CRT/VHS filter.
- **User-facing behavior:** Track vitals/armor with `.bar-ghost` trails, conditional stamina, `#stereo-banner`, `#dyno-trial-hud`, one-time progressive `#onboarding-hint` (`Sal's Edge Bar`, `F` ride, `N` Brick Phone), `#mission-target-bar`, off-screen `#objective-chevron`, projected `#enemy-telegraph` + stagger bar, `#combat-tip`, `WeaponWheel` (`Q`), rotating minimap, full map (`M`) with 5 `#map-filters` chips (`Safehouses`, `Empire`, `Stunt Ramps`, `Payphones`, `Contraband`), GPS routing (`RoadNetwork` A*), `J`-toggled Discovery Journal (`0/9`), Pause shortcuts (`#pause-phone-button`, `#pause-quickload-button`), and 3-mode CRT/VHS filter (`off`, `subtle`, `full`).
- **Files / components involved:** `src/ui/HUD.js`, `src/ui/Minimap.js`, `src/ui/map/MapSystem.js` (`layerFilters`, `toggleLayer`, `setLayerVisible`), `src/ui/MenuFocusManager.js`, `src/ui/TouchControls.js`, `src/ui/Dialogue.js`, `src/app/InputManager.js`.
- **Data / APIs it depends on:** `DISCOVERABLE_LOCATIONS`, `DISTRICT_ART_CARDS`, `PAYPHONE_BOOTHS`, `EMPIRE_FRONTS`, `RoadNetwork`, `REBINDABLE_ACTIONS`, `EventBus` (`'journal:discovered'`, `'map:fastTravel'`, `'radio:changed'`).
- **Edge cases and current limitations:** Touch layout (`390×844`) verified in headless Chromium prior to Palm Mirage additions; physical mobile/gamepad ergonomics remain unverified. `#map-screen` header subtitle reads `PALM MIRAGE · OCEAN MIRAGE STRIP`.
- **Status:** ✅ Working

### 4.19 Quality Presets, Adaptive Resolution, Context Recovery & Multi-Slot Saves
- **Summary:** WebGL2 graphics/post-FX pipeline, adaptive resolution scaling, `webglcontextlost` recovery modal, diagnostics export, and Schema v3 multi-slot persistence.
- **User-facing behavior:** Choose `auto`/`low`/`medium`/`high`/`ultra`/`custom` presets; customize shadows, SSAO, SSR, FXAA/SMAA, bloom, neon intensity, film grain, chromatic aberration, retro CRT/VHS filter, ADS Hold/Toggle, HUD scale, high contrast, reduced motion, and `F3` telemetry; export diagnostic JSON; and save/load/import/export across 4 IndexedDB slots (`autosave`, `slot1`–`slot3`) with Low Safe Mode (`?safeMode=1`) recovery.
- **Files / components involved:** `src/engine/Renderer.js`, `src/engine/PostProcessor.js`, `src/engine/PerformanceTelemetry.js`, `src/ui/settings/SettingsSystem.js`, `src/persistence/SaveManager.ts`, `src/ui/debug/MovementDebugOverlay.js`, `src/ui/debug/AIDebugOverlay.js`.
- **Data / APIs it depends on:** `QUALITY_PRESETS`, `IndexedDB` (`solara-bay-db`), `localStorage` prefs (`solara-bay-settings-v2`, `solara-bay-safe-mode-v1`), `EventBus` (`'save:completed'`, `'game:paused'`).
- **Edge cases and current limitations:** `Auto` falls back to `low` (`0.80×`) under SwiftShader software GL; `motionBlurEnabled` and `dofEnabled` default `false`. Hardware GPU benchmarks remain pending (`docs/performance-gate-report.md`).
- **Status:** ✅ Working

---

## 5. UI / UX

### Screen-by-Screen Inventory (`index.html` + `MiniGameSystem.js`)

| Screen / Element ID | Type | Purpose & Key Controls |
| --- | --- | --- |
| `#loading-screen` | Startup overlay (`z-index: 20`) | Initial startup (`PM / TUNING PALM MIRAGE · 1985`), fades out after `GameApp.init()` |
| `#attract-banner` | Flyover banner (`z-index: 11`) | First-run flyover notice (`PALM MIRAGE 1985 · WELCOME FLYOVER`); skips on any key/click |
| `#start-screen` | Title overlay (`z-index: 10`) | Key art backdrop (`--start-image`), Trapper Keeper stripes, `ENTER PALM MIRAGE` (`#start-button`), live-synced keycaps |
| `#game-shell` HUD | Live overlay (`z-index: 1–9`) | `.topbar` (`#clock-readout`, `#district-label`, `#phone-button` `[N]`, `#pause-button` `[Esc]`), `#stereo-banner` (car-dash FM banner), `#dyno-trial-hud` (1/4-mile timer & speed), `#onboarding-hint` (1-time progressive tip), `.hud-left` (mission copy, progress, `#mission-target-bar`, `#objective-distance`), `.hud-right` (`#minimap-frame`, `#map-district`), `.hud-bottom-left` (cash, vitals/armor + `.bar-ghost`, `#stamina-block`, `#weapon-value`), `.hud-bottom-right` (`#radio-badge`, `#law-badge`, 5 wanted stars, `#wanted-search-bar`, speed/gear/`#boost-fill`), `#crosshair`, `#hitmarker`, `#directional-damage`, `#objective-chevron`, `#enemy-telegraph` (with `#enemy-stagger-fill`), `#combat-tip`, `#weapon-wheel`, `#damage-numbers`, `#interaction-prompt`, `#toast`, `#fps-counter`, `#subtitle-box`, `#dialogue-box` |
| `#phone-screen` | Modal (`N`, `z-index: 10`) | `.phone-card` (`trapper-card`): `#phone-lcd-header` (signal bars, battery %, district, vault total), 4 tabs (`CONTACTS` incl. Corrupt Bribe & Remote Tow, `EMPIRE`, `ARCADE / GIGS`, `1985 DOSSIER`), `#phone-cash`, Hang Up (`#phone-close-button`) |
| `#minigame-overlay` | Modal (`z-index: 16`) | Created dynamically by `MiniGameSystem.js` (`trapper-card`), `640×380` `<canvas id="minigame-canvas">`, score/timer pills, `EXIT (ESC)` |
| `#pause-screen` | Modal (`Esc`, `z-index: 10`) | `Hold the tape.` Resume, `#pause-phone-button` (`N`), `#pause-quickload-button`, City Map (`M`), Side Activities, Settings (`/`), Save Progress, Export Diagnostics, `.pause-controls-ref` legend |
| `#activities-screen` | Modal (`z-index: 10`) | Lists all 10 `SIDE_ACTIVITIES` with district, reward, personal bests, Start/Abort buttons |
| `#map-screen` | Modal (`M`, `z-index: 10`) | `760×540` interactive map canvas (`MapSystem.js`), `#map-filters` (5 pin toggle chips: Safehouses, Empire, Stunt Ramps, Payphones, Contraband), collapsible `#map-journal-panel` (`J`) with district postcard banners, discovery checklist, safehouse fast travel, Center (`C`), Clear GPS |
| `#settings-screen` | Modal (`/`, `z-index: 10`) | Graphics presets, shadows/AA/SSAO/SSR/bloom/neon/grain/retro CRT filter (`#select-retro-filter`), 8-bus audio + 4 FM stations, accessibility, camera/ADS Hold-vs-Toggle, gamepad calibration, `#keybindings-list`, locked-in-combat difficulty, telemetry, 4-slot Save Manager & JSON import/export |
| `#shop-screen` | Docked modal (`E`, `z-index: 10`) | Showroom banner, `#shop-dyno` stat comparison bars, Custom Plate editor + 1/4-Mile Dyno Trial trigger, draggable 3D showcase turntable, `#shop-items` |
| `#safehouse-terminal-screen` | Modal (`E` at Ocean Mirage Loft, `z-index: 10`) | `OCEAN MIRAGE LOFT TERMINAL`: `MISSION REPLAY` (with best ranks) and `MONEY LEDGER` tabs |
| `#mission-brief-screen` | Modal (`E` / Phone) | Contract title, copy, objective list, payout, Accept (`#brief-accept-button`) / Decline |
| `#mission-complete` | Modal | Rank badge, objective checklist (`✓` / `★`), optional/time bonus, total reward, Back to the City |
| `#context-recovery-screen` | Modal | Shown on `webglcontextlost`: Reload in Low Safe Mode or Reload Page |
| `#touch-controls` | Mobile overlay (`z-index: 6`) | `#touch-joystick`, `#touch-look-zone`, 7 `.touch-btn` action buttons (`AIM`, `ACT`, `CAR`, `USE`, `CVR`, `RUN`, `MAP`) |

### Component Library & Design System (`src/style.css`)

- **No External UI Framework:** Pure HTML + vanilla CSS classes (zero `backdrop-filter` rules to avoid WebGL compositor stalls).
- **1985 Trapper Keeper & CRT Styling:** `.trapper-card`, `.pause-card`, `.settings-card`, and `.map-card` share a `3px` diagonal neon header stripe (`repeating-linear-gradient(125deg, #00f0ff 0 18px, #ff3fa4 18px 36px, #ffb347 36px 54px)`). `body[data-retro-filter="full"|"subtle"]` adds pointer-events-none CRT scanlines (`z-index: 25`) and animated `vhs-tracking` bar (`z-index: 26`, disabled under `.reduced-motion`).
- **Core Controls:** `.primary-button` (peach-coral-lilac gradient CTA), `.secondary-button`, `.shop-btn`, `.btn-secondary`, `.icon-button`, `.setting-select`, `.toggle-switch` + `.toggle-slider`, `input[type=range]`, `.rebind-btn.listening`.

### Color Palette, Typography & Spacing Scale

- **Palette:**
  - Deep midnight backgrounds: `#06101d` (body), `#07111e` (loading), `#050a14` (map), `#030711` (mini-game stage), `rgba(4,11,20,.96)` (cards)
  - 1985 Neon & Sunset Accents: `#00f0ff` / `#7ef9ff` (neon cyan / phone), `#ff3fa4` / `#ff5fd2` (hot magenta), `#ffb347` / `#ffbd91` (`--warm` amber/peach), `#b7a0ff` (`--lilac`)
  - Status & Telemetry: `#5eead4` (GPS/stamina/journal/ranks), `#4ade80` (safehouse/cash+), `#ff6b6b` / `#ff4d4d` (alerts/damage/wanted), `#9dd9c8` (health)
  - Borders & Muted Copy: `--line: rgba(255,255,255,.16)`, `--muted: rgba(235,231,245,.58)`
- **Typography:** `Manrope, system-ui, sans-serif` (display titles `17px–36px`, body `11px–12px`) and `'DM Mono', monospace` with `.tabular-nums` (`8px–15px` uppercase HUD readouts, buttons, telemetry, badges).
- **Spacing & Z-Index Scale:** `30px` desktop inset (`12–16px` mobile), `82px` topbar (`64px` mobile); z-indices span `1` (`#vignette`), `3–9` (HUD/crosshair/damage numbers), `10–11` (modals/attract), `15` (`#interior-fade`), `16` (`#minigame-overlay`), `20` (`#loading-screen`), `25–26` (CRT scanlines & VHS tracking bar).

### Layout, Breakpoints, Navigation, Accessibility & Look and Feel

- **Breakpoints:** `@media(min-width:1680px)`, `@media(max-width:1024px)`, `@media(max-width:760px)` (collapses `.map-body` to vertical stack and shrinks topbar/minimap), `@media(max-width:640px)` (touch UI ergonomics), and `@media(max-height:560px)`.
- **Navigation & Accessibility:** Single canvas with mutually exclusive modal overlays (`Escape` closes active modal or pauses). `MenuFocusManager.js` traps `Tab` focus inside `role="dialog" aria-modal="true"` panels and handles Gamepad navigation; `aria-live="polite"` on objectives, combat tips, and subtitles; `:focus-visible` outline (`#ffd2a4`); `body.high-contrast`, `body.reduced-motion`, `--ui-scale`, and subtitle sizing/opacity controls in Settings.
- **Look & Feel:** Sun-bleached twilight coastal atmosphere mixed with 1985 Trapper Keeper neon-cyan/magenta/amber accents, crisp monospace HUD telemetry, and optional CRT/VHS scanline overlay.

---

## 6. Data & State

### Data Models & Schemas

1. **Save Schema v3 (`src/persistence/SaveManager.ts` + `src/persistence/save-bounds.js`):**
   - **Storage:** IndexedDB `solara-bay-db` (`saves` store), 4 slots (`autosave`, `slot1`, `slot2`, `slot3`) with rotating backups (`backup_0`, `backup_1`) and metadata (`meta`), automatic legacy migration (`solara-bay-save-v1`), and memory/`localStorage` fallback. Max import JSON size: `512 KB`. Imported JSON and migrated saves run through `stripDangerousKeys()` to remove `__proto__`, `constructor`, and `prototype` keys recursively (`docs/security-audit.md`).
   - **Fields:** `schemaVersion` (`3`), `slotId`, `savedAt`, `cash`, `health` (`1..100`), `armor` (`0..100`), `x` (`-260..130` clamped via `WORLD_BOUNDS`), `z` (`-130..130` clamped via `WORLD_BOUNDS`), `yaw`, `completed`, `completedMissions` (`string[]`), `difficulty` (`'easy'|'normal'|'hard'`), `adsMode` (`'hold'|'toggle'`), `ownedWeapons` (`string[]`), `equippedWeapon`, `weaponAmmo` (`Record<id, { mag, reserve }>`), `ownedOutfits` (`string[]`), `playerOutfit`, `ownedVehicles` (`Record<id, { health, paintId, upgrades, stored, impounded }>`), `activeVehicleId`, `vehiclePlates` (`Record<id, string>`), `dynoRecords` (`Record<id, { bestQuarterMileSec, bestZeroSixtySec }>`), `radioStation`, `audioMix`, `cameraSensitivity`, `cameraAimSensitivity`, `cameraVehicleDistance`, `combatVisualIntensity`, `collectedVinyls` (`string[]`, stores all 12 contraband IDs), `vinylBonusAwarded` (`boolean`), `collectedPickups` (`string[]`), `discoveredLocations` (`string[]`), `activityRecords` (`Record<id, { completions, bestTime, bestRank, lastPlayedAt }>`), `empireState` (`{ daysElapsed, fronts: Record<id, { owned, tier, vaultCash, totalCollected, completedAssetMissions }> }`), `miniGameRecords` (`{ arcadeHighScore, rangeBestScore, rcBestTime, plays }`), `stuntJumps` (`string[]`), `retroFilter` (`'off'|'subtle'|'full'`), `onboardingSeen` (`boolean`), `bribeCooldownUntil` (`number`), `moneyLedger` (capped at 100 entries), `rewardOnceKeys` (`string[]`), `storyFlags` (`Record<string, boolean>`), `reputation` (`Record<factionId, number>`), `unlockedDistricts` (`string[]`), `missionRatings` (`Record<missionId, rank>`), `stats`, `keybindings`, `gamepadSettings`.
2. **Settings Schema (`src/ui/settings/SettingsSystem.js`):**
   - Stored via `SaveManager` JSON prefs under `solara-bay-settings-v2` and `solara-bay-safe-mode-v1`.
   - Controls `qualityPreset`, `pixelRatio`, shadows/AA/AO/reflections/water/LOD/entity density/particles, `ssaoEnabled`, `ssrEnabled`, `bloomEnabled`, `neonIntensity`, `filmGrainEnabled`, `chromaticAberrationEnabled`, `motionBlurEnabled`, `dofEnabled`, `retroFilter`, `telemetryHud`, 8 audio volume buses + `muteVehicle`, subtitles, accessibility (`highContrast`, `reducedMotion`, `uiScale`, `touchControlsMode`), camera & `adsMode`, gamepad, `difficulty`, and `keybindings`.
3. **Runtime Entity State (`src/app/GameApp.ts`, `src/world/WorldStreamer.js`):**
   - `playerState`: `velocity`, `yaw`, `health`, `armor`, `stamina`, `cash`, `wanted`, `inVehicle`, `inBoat`, `inPlane`, `moving`, `swimming`, `crouch`, `prone`, `walking`, `stumble`, `sliding`, `grounded`, `posture`, `cameraHeight`, `surfaceType`, `inCover`, `peeking`.
   - `carState`: `velocity`, `yaw`, `velocityYaw`, `slipAngleDeg`, `steer`, `maxSpeed`, `boost`, `boosting`, `health`, `maxHealth`, `damageLevel`, `engineOn`, `gear`, `rpm`, `drift`, `lastDriftReward`, `lastStuntReward`.
   - `WorldStreamer`: 16 `Chunk` objects (`near`/`mid`/`far` groups + `OffChunkEntityStore`).

### Storage, Event Contracts & Auth

- **Backend / APIs:** None. Static client build only.
- **Typed `EventBus` (`src/app/EventBus.ts`):** 39 `EVENT_CONTRACTS`: `weather:changed`, `world:districtChanged`, `mission:started`, `mission:completed`, `mission:failed`, `activity:started`, `activity:completed`, `activity:failed`, `wanted:changed`, `combat:playerDamaged`, `combat:hitmarker`, `combat:parry`, `weapon:changed`, `combat:playerRespawned`, `combat:armorApplied`, `vehicle:collision`, `vehicle:entered`, `vehicle:exited`, `economy:transaction`, `pickup:collected`, `save:completed`, `game:paused`, `journal:discovered`, `map:fastTravel`, `tip:shown`, `empire:purchased`, `empire:upgraded`, `empire:incomeAccrued`, `empire:collected`, `minigame:started`, `minigame:completed`, `radio:changed`, `payphone:answered`, `bribe:applied`, `plate:customized`, `dyno:completed`, `pursuit:spotlightLock`, `radio:newsFlash`, `vehicle:styled`.
- **Auth / Permissions:** None (single-player offline client; imported saves capped at `512 KB` and sanitized).

---

## 7. How to Run / Build / Test / Deploy

### Prerequisites

- Node.js `>= 22.12.0` (`package.json` `"engines"`) and `npm`
- Python 3 (only required for `tools/validate_project_assets.py`)
- Modern desktop/mobile browser with WebGL 2 enabled

### Commands

```bash
# 1. Install dependencies
npm install

# 2. Start Vite dev server (binds 0.0.0.0:3000)
npm run dev
# Optional query params: ?autostart=1 (skip title screen), ?safeMode=1 (force Low preset)

# 3. Syntax-check every JS/MJS module, test, and tool script
for f in $(find src tests tools -name '*.js' -o -name '*.mjs'); do node --check "$f" || exit 1; done

# 4. Run full automated test suite (120 tests across core.test.js & palm-mirage.test.js)
npm test

# 5. Run ESLint static checks (--max-warnings 0) and production dependency security audit
npm run lint
npm run audit

# 6. Validate public asset manifest SHA-256 hashes & SVG XML
python3 tools/validate_project_assets.py

# 7. Build production bundle into dist/
npm run build

# 8. Optional headless Chromium smoke test (runs when playwright is installed)
node tools/browser_smoke.mjs

# 9. Preview production build locally on port 3000
npm run preview
```

### Deployment Target

- Static client bundle in `dist/` (`base: './'` in `vite.config.js`), deployable to any static host/CDN serving `.js`, `.css`, `.wasm` (`@dimforge/rapier3d-compat`), and `public/assets/`. COOP/COEP headers are not required.
- CI: `.github/workflows/ci.yml` runs lint, test, build, audit, and typecheck on push/PR to main/master.

---

## 8. Conventions & Code Style

- **File Naming:** PascalCase for runtime classes/systems (`GameApp.ts`, `EmpireSystem.js`, `MiniGameSystem.js`, `WorldBuilder.js`, `WeaponWheel.js`); kebab-case for data catalogs, animation clips, and mission definitions (`vehicle-catalog.js`, `stolen-sunset.js`, `kingpin-mansion.js`, `anim-clips.js`); lowercase for entry/styles (`main.js`, `style.css`).
- **Identifiers:** camelCase for methods/variables; `UPPER_SNAKE_CASE` for module constants (`EMPIRE_FRONTS`, `MINIGAME_DEFS`, `BAYOU_ZONE`, `SATIRICAL_ADS_1985`, `QUALITY_PRESETS`, `EVENT_CONTRACTS`, `DEFAULT_KEYBINDINGS`); leading underscore (`_methodName`, `_scratchVec`) for private helpers and preallocated scratch vectors.
- **Zero-Allocation Hot Loops:** Avoid allocating `THREE.Vector3`, `THREE.Matrix4`, arrays, `.map()`, or `.filter()` inside `GameApp.animate()` and AI/physics per-frame updates; reuse `_scratch*` fields and fixed pools (`ObjectPool`, `ParticleEffects`, `BulletDecals`, `MuzzleFlashPool`, `RagdollPool`, `DebrisPool`).
- **Dev-Only Guards:** Gate profiling/debug modules (`stats.js`, `MovementDebugOverlay.js`, `AIDebugOverlay.js`) behind `if (import.meta.env.DEV)` so `vite build` tree-shakes them out of `dist/`.
- **Imports & Formatting:** Standard ES Module top-level `import`/`export`, 2-space indentation, single quotes, semicolons, JSDoc comments on primary public methods.
- **Commit / Branch Conventions:** `⚠️ UNCLEAR — verify` (no `.git` hook, commitlint, or contributing guide exists in the repo).

---

## 9. Known Issues, TODOs & Tech Debt

- **FIXME / TODO / HACK Scan:** `2` explicit `// FIXME(<tag>): see agent.md §9 — ...` markers exist in source (`0` `TODO`, `HACK`, or `XXX` markers):
  - `src/persistence/SaveManager.ts:6` — `FIXME(storage)`: Legacy `'solara-bay-*'` IndexedDB/localStorage keys (`solara-bay-db`, `solara-bay-save-v1`, `solara-bay-settings-v2`, `window.__solara*`) are retained intentionally for backward save compatibility.
  - `src/audio/AudioManager.js:109` — `FIXME(audio-assets)`: Radio and music cues use procedural Web Audio synth stems rather than external licensed `.ogg`/`.mp3` station tracks.
- **Documentation & Internal ID Legacy Names:** All user-facing gameplay copy in `src/` and `index.html` uses Palm Mirage 1985 branding (`src/data/brand.js`, `Sal's Auto Works`, `Ocean Mirage Loft`, `Mirage Medical Clinic`, `Mirage Fish Taco`, `MIRAGE MARINA` sign). Root documentation (`package.json` `"name": "solara-bay-afterglow"`, `README.md`, `ASSET_LICENSES.md`) and internal compatibility IDs (`interior.garage`, `safehouse.marina-loft`, `hospital.solara-clinic`, `music.solara-main`, `solara-bay-*` storage keys) remain intentionally unchanged so existing saves continue loading cleanly.
- **Pending External Assets (`ASSET_LICENSES.md`):** Recorded studio voice-over stems (`voice/*.ogg`), live radio stems (`radio/*.ogg`), and external GLTF player rig (`public/assets/characters/player_rig.glb`) remain `PENDING`; procedural synthesis and procedural skeleton run instead.
- **Remaining Orchestration Concentration in `GameApp.ts`:** Phone, shop/dyno/plates, mission/payphone encounters, and traffic/pedestrian/Bayou loops were extracted into 4 domain controllers, reducing `GameApp.ts` from `5,658` to `4,563` lines; `GameApp.ts` still owns renderer/camera rig stepping, physics/vehicle mounting, combat integration, and save/load serialization.
- **ESLint Cleanliness:** `npm run lint` (`eslint src tests --max-warnings 0`) passes with `0` errors and `0` warnings.
- **Hardware GPU & Headless Browser Runtime Coverage:** `tools/browser_smoke.mjs` checks Brick Phone LCD, Map Layer Filters, and Pause Shortcuts in headless Chromium when `playwright` is installed (gracefully skips if absent), while hardware GPU `60 FPS` benchmarks (`docs/performance-gate-report.md`) and interactive full-playthrough QA remain pending.

---

## 10. Open Areas for Improvement

### 🚀 New Feature Ideas
1. **5-Star Interceptor Helicopter & SWAT Van Units (`PoliceController.js`, `WantedSystem.js`):** Add an aerial spotlight patrol chopper at 4–5★ heat and heavy SWAT roadblock vans with smoke/spotlight sweeps.
2. **Playable Casino / Backroom Cards Mini-Game at Club Afterglow (`MiniGameSystem.js`, `InteriorManager.js`):** Add a fourth 2D canvas mini-game (1985 Neon Blackjack / Video Poker) inside `Club Afterglow` tied to `miniGameRecords`.
3. **Coral Cays Offshore Boat Dock & Island Safehouse (`DistrictRegistry.js`, `SafehouseSystem.js`):** Add a purchasable `Coral Keys Stilt Villa` safehouse on the outer islands with a dedicated boat slip and fast-travel pin.

### ✨ Existing-Feature Enhancements
4. **Live Talk-Radio Call-Ins Reacting to Player Actions (`AudioManager.js`, `EventBus.ts`):** Trigger dynamic FM DJ news flashes on `'wanted:changed'`, `'mission:completed'`, or `'dyno:completed'` events.
5. **Weather Physics & Wet-Asphalt Traction (`WeatherSystem.js`, `CharacterController.js`):** Reduce rear tire lateral grip during rainstorms and add puddle splash particles when driving fast in `Gator Mist Bayou` or `Breakwater Works`.
6. **1/4-Mile Dyno Ghost Car & District Leaderboard (`ShopController.js`, `EconomySystem.js`):** Spawn a translucent neon ghost mesh replaying the player's saved PB trajectory during subsequent `1/4-Mile Dyno` runs.

### 🎨 UI Polish Opportunities
7. **Interactive Minimap Legend & Zoom Scaling (`Minimap.js`, `HUD.js`):** Scale minimap zoom dynamically by vehicle speed and render subtle directional pips for nearby active payphones and Empire vaults.
8. **Shop Vehicle Livery Decals & 80s Pin-Stripe Selector (`ShopController.js`, `CharacterModel.js`):** Pair custom paints and license plates with toggleable racing stripes and neon underglow kits in `Sal's Auto Works`.

### 🧭 UX Flow Improvements
9. **Touch-Friendly Radial WeaponWheel Drag (`WeaponWheel.js`, `TouchControls.js`):** Let mobile touch players hold and drag a thumb directly onto a radial wedge instead of requiring keyboard/mouse hover.
10. **First-Time Controller / Keybind Visual Card (`SettingsSystem.js`, `MenuFocusManager.js`):** Add a compact controller diagram modal inside Settings showing live remapped gamepad/keyboard bindings side-by-side.

### 🐛 Refactoring & Technical Debt
11. **Extract Save Serialization & Camera Rig Controllers (`GameApp.ts`):** Split `buildSavePayload()`/`applySaveData()` and the third-person/turntable camera solver into `SaveStateMapper.js` and `CameraController.js` to bring `GameApp.ts` below `3,000` lines.
12. **Tighten Circular-Dependency Lint Rule (`eslint.config.js`):** Completed — `import/no-cycle` is now enforced as `'error'` with zero cycles detected.

### ⚡ Performance & Quality Wins
13. **Expand `tools/browser_smoke.mjs` with Playwright in CI (`tools/browser_smoke.mjs`):** Install Playwright in CI to assert 0 console/page errors across vehicle entry, `Palm Mall`, `Gator Mist Bayou`, `Coral Keys`, `miniGameSystem`, and `retroFilter` toggles.
14. **Hardware GPU Profiling & Shader Warmup Pass (`Renderer.js`, `PostProcessor.js`):** Benchmark all 5 quality presets on a hardware WebGL 2 GPU and precompile shaders (`renderer.compile()`) to eliminate preset-switch `p95`/`p99` frame spikes.

---

## 11. Quick-Reference Cheat Sheet

| If you want to change… | Look at… |
| --- | --- |
| App bootstrap, HTML markup & DOM IDs | `src/main.js`, `index.html` |
| Centralized 1985 Palm Mirage brand labels | `src/data/brand.js` |
| World coordinate bounds & save clamp | `src/data/world-bounds.js`, `src/persistence/save-bounds.js` |
| Main game loop, camera/physics integration & save/load wiring | `src/app/GameApp.ts` |
| Brick Phone UI, LCD header, Corrupt Bribe & Remote Impound Tow | `src/app/PhoneController.js` |
| Shop/3D showcase, Upgrades, Custom Plates & 1/4-Mile Dyno Trial | `src/app/ShopController.js` |
| Story/Empire contact prompts & Payphone Booth encounters | `src/app/MissionEncounterController.js` |
| Traffic, Pedestrians, Bayou Gators & Mansion Guard loops | `src/app/WorldLoopController.js` |
| Typed `EventBus` contracts (`39` events) | `src/app/EventBus.ts` |
| Keybindings (`phone: 'KeyN'`, etc.), semantic intents & camera tuning | `src/app/InputManager.js`, `src/app/CameraSettings.js` |
| Colors, HUD layout, Trapper Keeper stripes, CRT/VHS filter & breakpoints | `src/style.css` |
| Graphics presets, CRT filter selector, keybinds UI, save slots & diagnostics JSON | `src/ui/settings/SettingsSystem.js` |
| WebGL2 renderer, CSM shadows, adaptive scale & context-loss recovery | `src/engine/Renderer.js`, `src/engine/PostProcessor.js`, `PerformanceTelemetry.js` |
| Day/night atmosphere, Bayou fog & weather | `src/engine/DayNightSystem.js`, `src/engine/WeatherSystem.js` |
| District bounds, Palm Mirage zone names, Bayou, Palm Mall, Mansion & doors | `src/world/DistrictRegistry.js` |
| Roads, traffic lanes & signals | `src/world/RoadNetwork.js` |
| Procedural buildings, Palm Mall, Mansion, Bayou shacks, stunt ramps & chunk LOD | `src/world/WorldBuilder.js`, `src/world/WorldStreamer.js` |
| 6 enterable interiors & Ocean Mirage Loft terminal | `src/world/InteriorManager.js`, `src/world/InteriorSystem.js` |
| On-foot movement, 4 outfits, 9 vehicle meshes, 3D custom plates, suspension/ramps, boats & aircraft | `src/data/movement-config.js`, `src/actors/CharacterModel.js`, `CharacterController.js`, `RaycastVehicleController.js`, `BoatController.js`, `AircraftController.js` |
| Pedestrian (`SIDEWALK_GRAPH`), Traffic & Police AI | `src/actors/PedestrianAI.js`, `TrafficAISystem.js`, `PoliceController.js`, `AgentPerception.js` |
| Wanted stars, hide spots, arrest/impound & traffic laws | `src/gameplay/WantedSystem.js`, `src/gameplay/TrafficLawSystem.js` |
| 9 weapons (Shotgun, Carbine, RPG-85), modal blocking, melee/parry & pooled VFX | `src/data/combat/equipment-catalog.js`, `src/gameplay/combat/CombatSystem.js`, `src/gameplay/combat/ui-blocking.js`, `MeleeComboSystem.js`, `CoverSystem.js`, `src/engine/BulletSystem.js`, `ParticleEffects.js` |
| 12 story missions (5 Palm Mirage arc + 7 side jobs) & preconditions | `src/data/missions/index.js`, `src/data/missions/*.js`, `src/gameplay/MissionSystem.js` |
| 10 side activities, 3 Payphone booths, 9 pickups & 12 contraband collectibles | `src/data/activities/activity-catalog.js`, `src/gameplay/ActivitySystem.js`, `PickupSystem.js`, `CollectiblesSystem.js` |
| Criminal Empire (4 fronts + takeover missions), 3 canvas mini-games & shop/vehicle catalogs | `src/gameplay/economy/EmpireSystem.js`, `MiniGameSystem.js`, `EconomySystem.js`, `SafehouseSystem.js`, `src/data/economy/shop-catalog.js`, `src/data/vehicles/vehicle-catalog.js` |
| 8-bus audio synth, bus ducking, 4 FM stations, DJ banter & 1985 commercials | `src/audio/AudioManager.js`, `AudioSystem.js`, `src/data/audio/audio-catalog.js`, `src/ui/SubtitleOverlay.js` |
| HUD, Stereo Banner, Dyno HUD, Onboarding Hint, `WeaponWheel`, minimap, GPS/Map filters & touch/gamepad focus | `src/ui/HUD.js`, `WeaponWheel.js`, `Minimap.js`, `src/ui/map/MapSystem.js`, `TouchControls.js`, `MenuFocusManager.js` |
| IndexedDB Schema v3 saves, plate/pollution sanitization & content schemas | `src/persistence/SaveManager.ts`, `src/persistence/ContentValidator.js` |
| ESLint configuration, asset checks, smoke script & security audit report | `eslint.config.js`, `tools/validate_project_assets.py`, `tools/browser_smoke.mjs`, `docs/security-audit.md` |
| Automated unit, contract, regression & Palm Mirage tests (120 tests) | `tests/core.test.js`, `tests/palm-mirage.test.js` |

---

## How to Use This Document

Read sections 1–6 for context, then jump to section 10 to pick an improvement area. Use section 7 to run and verify changes locally (`node --check`, `npm test`, `npm run lint`, `npm run audit`, `npm run build`, `node tools/browser_smoke.mjs`, and `python3 tools/validate_project_assets.py`), and use section 11 to locate the exact files for any subsystem.
