<p align="center">
  <img src="./public/assets/solara-mark.svg" alt="Palm Mirage Vice 1985 emblem" width="76" />
</p>

<p align="center">
  <img src="./public/assets/solara-wordmark.svg" alt="Palm Mirage Vice 1985 wordmark" width="440" />
</p>

<h1 align="center">Palm Mirage · Vice 1985 (Solara Bay: Afterglow)</h1>

<p align="center">
  <strong>An original 1985 coastal 3D open-world action-driving sandbox</strong> built with <strong>Three.js</strong> (`0.187.0`), <strong>Rapier3D WASM</strong>, procedural <strong>Web Audio</strong>, <strong>IndexedDB Schema v3</strong> local saves, and optional <strong>Firebase Firestore</strong> cloud sync.
</p>

<p align="center">
  <img src="./public/assets/images/solara_hero_art_1797420111256.jpg" alt="Palm Mirage Vice 1985 coastal skyline at sunset" width="100%" />
</p>

> **Current verified build:** `sb-afterglow-v6-0.1.0` — **115 passing automated tests**, zero ESLint warnings, zero production dependency vulnerabilities, **11/11** manifest assets SHA-256 verified, and **20** optimized 1280×720 showcase artworks powering the title screen, district journal, mission briefings, garage showroom, safehouse terminal, activities board, and career lounge. See [Important limitations](#important-limitations) for pending external audio/rig assets and hardware-GPU profiling gates.

---

## Table of Contents

- [Visual Gallery — Districts & Landmarks](#visual-gallery--districts--landmarks)
- [Visual Gallery — Mission Moments & Interactive Hubs](#visual-gallery--mission-moments--interactive-hubs)
- [World Blueprint & Systems Architecture](#world-blueprint--systems-architecture)
- [Detailed Feature Breakdown](#detailed-feature-breakdown)
  - [Nighttime Lighting, Weather & Post-Processing](#nighttime-lighting-weather--post-processing)
  - [City, Harbor, Boardwalk & Skyline Detail Kits](#city-harbor-boardwalk--skyline-detail-kits)
  - [Locomotion, Multi-Vehicle Sandbox & World Stations](#locomotion-multi-vehicle-sandbox--world-stations)
  - [Missions, Activities, Economy & Combat](#missions-activities-economy--combat)
  - [Minimal UI, UX, Photo Mode & Accessibility](#minimal-ui-ux-photo-mode--accessibility)
  - [Audio, Controls, Local Saves & Cloud Sync](#audio-controls-local-saves--cloud-sync)
- [Performance Engineering](#performance-engineering)
- [Controls Reference](#controls-reference)
- [Run Locally & Verification](#run-locally--verification)
- [Project Structure](#project-structure)
- [Source-of-Truth Documents](#source-of-truth-documents)
- [Important Limitations](#important-limitations)
- [V5 Planning Boundary & Gap Closure](#v5-planning-boundary--gap-closure)

---

## Visual Gallery — Districts & Landmarks

Explore a **7-district procedural coastal city** (`252 × 252 m` urban grid plus offshore Coral Keys islands) streamed via `WorldStreamer` 4×4 spatial chunks (`near` / `mid` / `far` impostors) and framed by horizon fog, a dynamic Venus-belt twilight sky dome, and subsurface-scattered coastal waves.

### Coastal & Urban Districts

| Marina Crescent | Old Lantern | Glassline |
| :---: | :---: | :---: |
| <img src="./public/assets/images/marina_bay_card_1797420111667.jpg" alt="Marina Crescent and Harbor Pier" width="280" /> | <img src="./public/assets/images/lantern_harbor_card_1797420114478.jpg" alt="Old Lantern Harbor" width="280" /> | <img src="./public/assets/images/glassline_skyline_card_1797420113041.jpg" alt="Glassline Downtown Skyline" width="280" /> |
| Oceanfront strip, pier boardwalk, lifeguard tower, beach umbrellas, Tiki torches & coastal palms | Historic harbor quarter, sunset club, neon awnings & waterfront lanterns | Downtown skyline, towering spires, rooftop billboards, clock tower & neon alleys |

| Palmetto Heights | Breakwater Works | Sunfield & Bayou | Coral Keys |
| :---: | :---: | :---: | :---: |
| <img src="./public/assets/images/palmetto_heights_card.jpg" alt="Palmetto Heights Estate Overlook" width="210" /> | <img src="./public/assets/images/breakwater_docks_card.jpg" alt="Breakwater Docks Container Yard" width="210" /> | <img src="./public/assets/images/sunfield_bayou_card.jpg" alt="Sunfield Airstrip and Gator Mist Bayou" width="210" /> | <img src="./public/assets/images/coral_lighthouse_card.jpg" alt="Coral Keys Headland Lighthouse" width="210" /> |
| Hillside estate villas & penthouse safehouse overlook | Industrial container docks, gantry crane & flickering neon | Bayou fireflies, hangar airstrip, ATC radar & runway strobes | Offshore stilt villa, pelican sandbar & sweeping lighthouse |

### Signature Waterfront & Plaza Landmarks

| Mirage Pier & Sunset Wheel | Mirage Fountain Plaza | Cafe Mirage Boardwalk |
| :---: | :---: | :---: |
| <img src="./public/assets/images/mirage_pier_wheel_card.jpg" alt="Mirage Pier illuminated Ferris wheel at dusk" width="280" /> | <img src="./public/assets/images/mirage_fountain_plaza_card.jpg" alt="Mirage Fountain Plaza with glowing water jet" width="280" /> | <img src="./public/assets/images/boardwalk_cafe_card.jpg" alt="Cafe Mirage Art Deco boardwalk pergola" width="280" /> |
| Grand neon archway entrance leading to the 10-gondola Sunset Ferris Wheel (`$175` landmark discovery) | Multi-tier Art Deco fountain with pulsing aqua jet, 18 arcing instanced droplets & teak benches (`$150`) | Pastel mint slatted pergola with coral/teal umbrellas, warm festoon lights & neon fascia sign (`$125`) |

---

## Visual Gallery — Mission Moments & Interactive Hubs

Every major menu, safehouse, garage, and mission moment pairs streamlined single-elevation typography with original 1985 coastal artwork:

### Mission Briefings & Payout Moments

| Mission Contract Brief — Night Cruise | Job Complete — Sunset Bay Overlook |
| :---: | :---: |
| <img src="./public/assets/images/solara_night_cruise_banner.jpg" alt="Retro sports coupe cruising wet neon palm boulevard at night" width="420" /> | <img src="./public/assets/images/sunset_bay_dolphins_banner.jpg" alt="Vintage white motor yacht in twilight bay near Coral Keys lighthouse" width="420" /> |
| Featured inside **Mission Brief** (`#mission-brief-screen`) when accepting contracts across the strip | Featured inside **Job Complete** (`#mission-complete`) celebrating completed runs and payouts |

### Garage Showroom & Custom Auto Works (Twin Showcase)

| Sal's Auto Works Showroom | Custom Wheels & Vintage Gauges |
| :---: | :---: |
| <img src="./public/assets/images/garage_showroom_banner_1797420114851.jpg" alt="Sal's Auto Works garage showroom banner" width="420" /> | <img src="./public/assets/images/auto_works_detail_card.jpg" alt="Polished chrome wheels and analog dashboard gauges inside Sal's Auto Works" width="420" /> |
| Paint, clearcoat, spoilers, rims, neon underglow & performance upgrades | Paired detail showcase inside **Garage & Armory** (`#shop-screen`) |

### Ocean Mirage Loft Terminal (Twin Showcase)

| Loft Desk Terminal | Coastal Penthouse Terrace |
| :---: | :---: |
| <img src="./public/assets/images/loft_terminal_art_1797420114358.jpg" alt="Ocean Mirage Loft terminal desk banner" width="420" /> | <img src="./public/assets/images/ocean_mirage_loft_card.jpg" alt="Ocean Mirage coastal penthouse terrace at sunset" width="420" /> |
| Mission replay console, money ledger & safehouse showroom access | Paired terrace banner inside **Ocean Mirage Loft Terminal** (`#safehouse-terminal-screen`) |

### Activities, Car Wash & Career Lounge

| Side Activities Board | Sunset Foam Car Wash | Career, Style & Cloud Lounge |
| :---: | :---: | :---: |
| <img src="./public/assets/images/activities_board_banner.jpg" alt="Palm Mirage activities board coastal strip banner" width="280" /> | <img src="./public/assets/images/sunset_car_wash_banner.jpg" alt="Sunset Foam Car Wash neon rollers banner" width="280" /> | <img src="./public/assets/images/career_lounge_banner.jpg" alt="Career, Style and Cloud penthouse trophy lounge banner" width="280" /> |
| Races, Vault Heist, Bounty Convoy, Cassette Hunt & Side Gigs | Interactive car wash with spinning side and overhead brush rollers | Medals, avatar/boat styling, safehouse trophies & cloud leaderboards |

> *Asset note: The 20 images above are the optimized 1280×720 progressive JPEG showcase artworks shipped inside `public/assets/images/` and rendered directly inside the live UI. Headless container environments without Playwright do not capture live WebGL framebuffer screenshots automatically — see [Important limitations](#important-limitations).*

---

## World Blueprint & Systems Architecture

<p align="center">
  <img src="./public/assets/solara-world-layout.svg" alt="Solara Bay conceptual world layout diagram" width="760" />
</p>

<details>
<summary><strong>View Systems & Production Diagrams</strong></summary>

<p align="center">
  <img src="./public/assets/world-systems-architecture-v3.svg" alt="World systems architecture diagram" width="760" />
</p>

<p align="center">
  <img src="./public/assets/v4-production-pipeline.svg" alt="Production pipeline diagram" width="760" />
</p>

<p align="center">
  <img src="./public/assets/v5-content-completeness-matrix.svg" alt="Content completeness matrix" width="760" />
</p>

<p align="center">
  <img src="./public/assets/v5-implementation-evidence-gates.svg" alt="Implementation evidence gates" width="760" />
</p>

</details>

---

## Detailed Feature Breakdown

### Nighttime Lighting, Weather & Post-Processing
- **Pulsing Neon District Gantry Signs (`NightNeonPuddles.js`):** Six overhead Art Deco avenue marquees (*Marina Crescent*, *Old Lantern*, *Glassline*, *Palmetto Heights*, *Breakwater Docks*, *Sunfield Bayou*) with dual-sided procedural `CanvasTexture` typography, day/night emissive dimming, warm asphalt wash pools, and subtle 1985 fluorescent micro-flicker at Breakwater Docks.
- **Interactive Wet-Road Puddles (`NightNeonPuddles.js`):** Eighteen organic, domain-warped road puddles drawn in a single `InstancedMesh` shader pass with animated micro-ripples, car-proximity tire splash waves, pulsing district neon reflections, **dual vehicle headlight specular streaks** (intensified on horn high-beam flash), **live vehicle neon underglow reflections** beneath the chassis, and icy-blue **thunderstorm lightning flash shimmers**.
- **Dynamic Sky, Weather & Kodak-85 Grade (`DayNightSystem.js`, `WeatherSystem.js`, `PostProcessor.js`):** Real-time day/night cycle with **clickable topbar time-of-day presets** (`DAWN 06:30 → NOON 12:30 → SUNSET 18:15 → DUSK 19:45 → NIGHT 23:15`), anti-solar Venus-belt twilight glow, slanted tropical rain streaks, concentric puddle ripples, distant lightning flashes, Kodak-85 film halation & grade shader, volumetric headlights, and zero-GC overcast color blending.

### City, Harbor, Boardwalk & Skyline Detail Kits
The open world layers five dedicated modular detail kits on top of `WorldBuilder.js` and `DistrictKit.js`:
- **`CityLandmarksExtras.js`:** Illuminated **Marina Pier Ferris Wheel** (10 counter-rotating upright gondolas), cruising **Solara · 85 sky blimp** with glowing side banners and strobes, 3 pulsing **rooftop neon billboards**, **Miami lifeguard tower**, 6 striped beach umbrellas with loungers, 6 flickering **Tiki torches**, 2 warm-amber **pier festoon string-light garlands**, 3 animated **shoreline surf foam ribbons**, spinning **Sunfield ATC radar dish** with 8 sequential runway edge strobes, and pooled **shooting stars**.
- **`StreetDetailKit.js`:** 16 instanced avenue **bollards**, 4 glass-and-neon **bus shelters**, 8 rooftop **AC/water-tank/skylight clusters**, 3 bobbing offshore **sailboats**, 4 catenary **power/festoon cable spans**, and 48 floating golden-hour **atmospheric dust motes** (quality-gated).
- **`HarborAndAvenueDetails.js`:** Multi-tier **Art Deco Fountain Plaza** (`-15, -15`) with glowing pool, pulsing aqua center jet, and 18 instanced arcing water droplets; **Mirage Pier Grand Art Deco Archway** (`-112, -24`) with neon coral/teal fins; offshore **Coast Guard Helipad Barge** (`-146, -56`) with painted `H` deck, 8 pulsing emerald perimeter beacons, and animated orange windsock; 12 instanced timber **mooring cleats**; 16 instanced terracotta **sidewalk planters**; 12 instanced **zebra crosswalk decals** (`polygonOffset: true`); and 6 bobbing offshore **channel marker buoys**.
- **`BoardwalkAndSkylineDetails.js`:** **Cafe Mirage Boardwalk Pergola** (`-118, 4`) with timber deck, pastel mint slatted roof, 4 umbrella tables, festoon light bar, and glowing neon fascia sign; towering **Breakwater Harbor Container Gantry Crane** (`-108, -96`) with sliding hoist trolley cables, operator cab, and blinking red aviation beacon; pod of **3 breaching offshore dolphins** (`-176, -22`, quality-gated); 16 instanced **teak & cast-iron avenue benches**; 4 overhead **traffic signal gantries** with live red/amber/green light cycling; and a glowing **rooftop skyline clock tower** (`46, 26, -48`) with sweeping minute and hour hands.
- **`AmbientTrafficLife.js`:** Shared-geometry harbor buoys, waterfront lanterns, soaring coastal seagulls, sweeping Coral Keys lighthouse gallery, and midnight fireworks.

### Locomotion, Multi-Vehicle Sandbox & World Stations
- **On-Foot & Parkour (`CharacterController.js`):** Camera-relative movement aligned with right-handed screen coordinates (`D` right / `A` left), walk/jog/sprint with stamina, crouch, prone, dodge roll with i-frames, swimming, vault/ledge climb, and 29-clip `CharacterAnimator` with 2-bone off-hand IK and held 3D weapons.
- **Land, Sea & Air Vehicles:** Catalog cars and motorcycles (`vehicleCatalog`) with high-clearcoat paint, Raycast suspension pitch/roll, front-wheel steering, motorcycle lean, live exhaust backfires, pooled nitro flames, drift skid tints, **coastal speedboat** (`BoatController`) with wakes, and **Sunbird light aircraft** (`AircraftController`) with wingtip contrails.
- **Interactive World Stations (`WorldInteractables.js`):** Four **Nitro Boost Pads** with sequential chevron light chases, three **Juice/Coffee Kiosks** for quick refills, and the **Sunset Foam Car Wash** with spinning side and overhead brush rollers.

### Missions, Activities, Economy & Combat
- **Campaign & Dynamic Events:** 7 story missions with preconditions, ranks, and checkpoints; **Vault Heist**, **Side Gigs**, **AI Street Races**, **Air/Sea Races**, **Hot Contracts** with daily sweep bonus, **Bounty Convoy** interception with ram bonuses and HUD health bar, **Cassette Hunt** with sky-beam locator and Phone checklist GPS routing, and randomized **Street Events**.
- **Discovery Journal (`MapSystem.js`):** 10 District Art Cards and **15 discoverable landmarks & safehouses** (including *Mirage Pier Archway*, *Mirage Pier Wheel*, *Mirage Fountain Plaza*, *Cafe Mirage Boardwalk*, and *Breakwater Gantry Crane*).
- **Economy & Customization:** Atomic cash ledger (`rewardOnce`), Auto Shop body/performance/paint/underglow mods, Armory weapon customization, Wardrobes, 4 enterable 3D interiors (`Marina Auto Works`, `Marina Loft`, `Boardwalk Armory`, `Club Afterglow`), 4 safehouses with showroom vehicles, decor, and trophy wall, plus destructible street props.
- **AI, Law Enforcement & Combat:** `SIDEWALK_GRAPH` pedestrian AI with schedules and panic states, signal-aware traffic AI, witness-gated 0–5★ `WantedSystem` pursuits/roadblocks/hide-spots, precinct arrest & impound loop, melee combos + guard/timed parry + finishers, hitscan hitzone firearms with recoil & hitstop, cover system, slash ribbons, muzzle flashes, decals, and ragdoll pools.

### Minimal UI, UX, Photo Mode & Accessibility
- **Distraction-Free Minimal Zen HUD (`U`):** Toggle `body[data-hud-minimal="true"]` at any time via `U` or the Pause menu to cleanly fade out side panels and gently soften 3D waypoints for cinematic cruising.
- **Direct Interactive Topbar & HUD Shortcuts:** Click (or press `Enter`/`Space` on) the **Clock** (`#clock-readout`) to cycle time-of-day presets, the **District Label** (`#district-label`) to toggle the City Map, and the **Radio Badge** (`#radio-badge`) to switch FM stations.
- **Live Cardinal Heading Compass:** Integrated directly beside the district chip on the minimap (`N` / `NE` / `E` / …).
- **Streamlined Menus:** Balanced 6×2 **Pause Menu** (includes `CYCLE TIME` and `MINIMAL HUD (U)`), **4-tab Settings** (`Graphics`, `Audio`, `Controls`, `Save & Info`), **collapsible Map legend**, quick Map chips for Tapes/Convoy/Wash & Light, rotating minimap, hold-`Q` slow-motion radial `WeaponWheel`, and tabular numerals throughout.
- **3-Tab Photo Mode & Polaroids (`P`):** Compact bottom dock (`Look`, `Scene`, `Frame`), free orbit/pan, live time/weather preview with restore, rule-of-thirds grid, custom captions, Polaroid gallery storage, reset, and slideshow playback.

### Audio, Controls, Local Saves & Cloud Sync
- **8-Bus Procedural Web Audio (`AudioManager.js` / `AudioSystem.js`):** 6 radio options (5 stations with frequencies, DJ news flashes & 1985 satirical ads), synthesized engine/tire/surf/rain/thunder/UI beds, and independent mixer sliders.
- **Input & Accessibility:** Remappable desktop keybindings, gamepad deadzone/sensitivity calibration, `MenuFocusManager` keyboard navigation, reduced-motion mode, high-contrast option, customizable subtitles, and responsive mobile touch joystick + look zone.
- **Persistence:** 4-slot IndexedDB (`solara-bay-db`) Schema v3 saves with rotating backups and JSON import/export, plus optional **Firebase Firestore** cloud sync (`FirebaseClient.js`) using iframe-safe long polling fallback.

---

## Performance Engineering

- **Instancing & Shared Geometry:** Repeated street details (puddles, bollards, mooring cleats, planters, crosswalks, benches, fountain droplets, helipad beacons, atmospheric dust motes) use `InstancedMesh` with pre-seeded initial matrices and `computeBoundingSphere()` so frustum culling stays safe and draw calls stay minimal.
- **Zero-GC Frame Loops:** Shared module-scope scratch objects (`_tmpObj`, vectors, matrices) across `DayNightSystem`, `NightNeonPuddles`, `CityLandmarksExtras`, `StreetDetailKit`, `HarborAndAvenueDetails`, and `BoardwalkAndSkylineDetails` eliminate per-frame allocations.
- **Adaptive Quality & Throttling:** `AdaptiveQualityScaler` dynamically adjusts render scale, shadow refresh throttling (`1–4` frames via `Renderer.setShadowThrottleFrames`), weather particle/ripple draw ranges (`WeatherSystem.setBudgetScale`), and disables heavy animated effects (dust motes, fountain droplets, breaching dolphins) on `low` tier.
- **HUD DOM Caching:** `HUD.js` caches radio EQ, drift combo gauge, `#waypoints-3d-layer`, and pooled waypoint child element references (`diamond`, `label`, `dist`) and skips redundant `textContent`, `style.color`, `style.width`, and `transform` mutations every frame.

---

## Controls Reference

| Input | Action |
|---|---|
| `W` / `A` / `S` / `D` (or Arrow keys) | Move / strafe or accelerate / reverse / steer (right-handed, remappable) |
| Mouse / Right-Click | Rotate camera / Aim down sights (ranged) or Guard & timed Parry (melee) |
| `Shift` / `X` / `C` / `Z` | Sprint (or vehicle nitro boost) / Walk toggle / Crouch (or dive aircraft) / Prone |
| `Space` | Jump on foot (or dodge while aiming) / Handbrake in vehicle |
| `F` / `E` / `G` | Enter or exit car, boat, or plane / Interact, talk, shop, start job / Take cover |
| `R` / `Q` / `L-Ctrl` / Left-Click | Reload / Tap `Q` swap or hold `Q` Weapon Wheel / Dodge roll (i-frames) / Attack or fire |
| `V` | Swap over-the-shoulder camera side |
| `M` / `N` / `/` / `Esc` | Full interactive GPS map / Retro phone / Settings panel / Pause menu |
| `U` | Toggle Minimal Zen HUD (fade side HUD panels for clean cruising) |
| `B` / `L` / `H` / `T` / `P` / `F3` | Radio / Headlights / Horn + headlight flash / Cycle weather / Photo Mode / Telemetry HUD |
| Click Topbar **Clock** / **District** / **Radio Badge** | Cycle time-of-day preset / Open City Map / Switch FM station (also supports `Enter` / `Space`) |

---

## Run Locally & Verification

**Requirements:** Node.js **22.12+** and npm. A desktop browser with WebGL 2 and hardware acceleration is recommended.

```bash
npm install
npm run dev
```

Open `http://localhost:3000/` in your browser:
- Append `?autostart=1` to jump directly into gameplay.
- Append `?safeMode=1` to force the Low graphics preset.

### Test, Lint, Audit & Build

```bash
# Syntax-check all JS/MJS files
for f in $(find src tests tools -name '*.js' -o -name '*.mjs'); do node --check "$f" || exit 1; done

# Run all 115 automated tests
npm test

# Lint src and tests (zero warnings allowed)
npm run lint

# Lint Firestore security rules
npx eslint firestore.rules --max-warnings 0

# Check production dependency vulnerabilities
npm run audit

# Verify manifest assets & SHA-256 hashes (11 tracked assets)
python3 tools/validate_project_assets.py

# Production build & preview
npm run build
npm run preview
```

---

## Project Structure

```text
src/
  actors/         # CharacterController, Vehicle/RaycastVehicle, Boat, Aircraft, AI
  app/            # GameApp loop, InputManager, PhotoModeController, ShopController
  audio/          # 8-bus procedural Web Audio synthesizer
  data/           # Vehicle, weapon, district, mission, and activity catalogs
  engine/         # Renderer, PostProcessor (Kodak-85), DayNightSystem, WeatherSystem, Rapier3D
  gameplay/       # Missions, Heist, Races, Bounty Convoy, Cassette Hunt, Interactables, Economy
  persistence/    # SaveManager (IndexedDB v3) & FirebaseClient (iframe-safe Firestore)
  ui/             # Minimal HUD (cached 3D waypoints), Minimap, MapSystem, Settings, WeaponWheel
  world/          # WorldBuilder, WorldStreamer, NightNeonPuddles, CityLandmarksExtras,
                  # StreetDetailKit, HarborAndAvenueDetails, BoardwalkAndSkylineDetails,
                  # AmbientTrafficLife, DistrictKit, DistrictRegistry, RoadNetwork, Interiors
public/assets/
  images/         # 20 optimized 1280×720 progressive JPEG district cards & hub banners
  *.svg           # Lighter detailed favicon mark, wordmark, world blueprint & diagrams
  asset-manifest.json
tests/            # core.test.js & palm-mirage.test.js (115 Node.js automated tests)
tools/            # Asset SHA-256 validator and optional Playwright smoke harness
```

---

## Source-of-Truth Documents

- [`agent.md`](./agent.md) — complete codebase architecture, systems, UI, data schemas, and cheat sheet.
- [`docs/performance-gate-report.md`](./docs/performance-gate-report.md) — headless Chromium/SwiftShader profiling baseline and hardware-GPU pending notice.
- [`docs/specs/BUILD_STATUS.md`](./docs/specs/BUILD_STATUS.md) and [`docs/specs/RELEASE_NOTES.md`](./docs/specs/RELEASE_NOTES.md) — implementation and verification ledger.
- [`ASSET_LICENSES.md`](./ASSET_LICENSES.md) — asset origin, SHA-256 manifest notes, and `PENDING` external audio/rig tracking.
- [`docs/specs/MASTER_BUILD_PLAN.md`](./docs/specs/MASTER_BUILD_PLAN.md) — V1–V5 specifications and planning prompts (`00`–`72`).

---

## Important Limitations

- **Audio & character art assets:** Live studio voice-over stems, recorded radio music files, and an authored external GLTF/GLB character rig (`player_rig.glb`) remain `PENDING` in `ASSET_LICENSES.md`; procedural Web Audio synthesis and the procedural articulated character model are active in the build.
- **Hardware GPU & cross-browser profiling:** Live Chromium performance captures in `docs/performance-gate-report.md` were recorded under SwiftShader software WebGL (`20–23 FPS` composite loop), and headless container runs without Playwright cannot execute live WebGL browser tests or capture live framebuffer screenshots; real hardware GPU benchmarks (`60 FPS` mid-range target), multi-browser matrices, and 30–60 minute hardware soak sessions remain pending.

---

## V5 Planning Boundary & Gap Closure

V5 is the final planned broad coverage pass before implementation-led development. The current executable source is build `0.1.0`; V1–V5 documents and prompts are specifications, not implemented features unless listed in the build status ledger.

- [`V5_REMAINING_GAP_AUDIT.md`](./V5_REMAINING_GAP_AUDIT.md) — evidence-based V5 audit and scope boundary.
- [`V5_GAME_CONTENT_AND_ACTIVITY_MATRIX.md`](./V5_GAME_CONTENT_AND_ACTIVITY_MATRIX.md) — campaign, activity, and district quality targets.
- [`V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md`](./V5_INTERACTION_AND_WORLD_AFFORDANCE_SPEC.md) — NPC, prop, vehicle, and service interaction contracts.
- [`V5_SIMULATION_REPLAY_AND_SAVE_CONTRACT.md`](./V5_SIMULATION_REPLAY_AND_SAVE_CONTRACT.md) — simulation time, seeds, replay, save transactions, and migration.
- [`V5_SECURITY_SUPPLY_CHAIN_AND_DATA_THREAT_MODEL.md`](./V5_SECURITY_SUPPLY_CHAIN_AND_DATA_THREAT_MODEL.md) — threat model, privacy, and build provenance.
- [`V5_RENDERING_PERFORMANCE_AND_PLATFORM_BUDGETS.md`](./V5_RENDERING_PERFORMANCE_AND_PLATFORM_BUDGETS.md) — measurable performance targets and browser support matrix.
- [`V5_PLAYER_SUPPORT_AND_RELEASE_OPERATIONS.md`](./V5_PLAYER_SUPPORT_AND_RELEASE_OPERATIONS.md) — support diagnostics, release, updates, and rollback.
- [`V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md`](./V5_SCOPE_LOCK_AND_EVIDENCE_POLICY.md) — final product scope and evidence rules.
- [`NEMOTRON_PROMPT_PACK_V5.md`](./NEMOTRON_PROMPT_PACK_V5.md) — prompts 58–72 (project total: 73 prompts, `00`–`72`).
- [`V5_HANDOFF_VALIDATION.md`](./V5_HANDOFF_VALIDATION.md) — exact static checks and unverified runtime gates.
