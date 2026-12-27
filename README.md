<p align="center">
  <img src="./public/assets/solara-wordmark.svg" alt="Solara Bay: Afterglow wordmark" width="420" />
</p>

<h1 align="center">Palm Mirage · Vice 1985 (Solara Bay: Afterglow)</h1>

<p align="center">
  An original, desktop-first (with gamepad and responsive mobile touch support) 3D open-world action-driving game built with <strong>Three.js</strong>, <strong>Rapier3D WASM</strong>, procedural <strong>Web Audio</strong>, <strong>IndexedDB Schema v3</strong> local saves, and optional <strong>Firebase</strong> cloud sync.
</p>

<p align="center">
  <img src="./public/assets/images/solara_hero_art_1797420111256.jpg" alt="Palm Mirage Vice 1985 coastal skyline at sunset" width="100%" />
</p>

> **Current build:** `sb-afterglow-v6-0.1.0` — playable vertical-slice release with **112 passing automated tests**, zero ESLint warnings, and zero production dependency vulnerabilities. See [Important limitations](#important-limitations) for pending external audio/rig assets and hardware-GPU profiling gates.

---

## Districts & World Gallery

Explore a **7-district procedural coastal city** (`252 × 252 m` urban grid plus offshore Coral Keys islands) streamed via `WorldStreamer` 4×4 spatial chunks (`near` / `mid` / `far` impostors), framed by horizon fog, a dynamic Venus-belt twilight sky dome, and subsurface-scattered coastal waves.

| Marina Crescent | Old Lantern | Glassline |
| :---: | :---: | :---: |
| <img src="./public/assets/images/marina_bay_card_1797420111667.jpg" alt="Marina Crescent and Harbor Pier" width="260" /> | <img src="./public/assets/images/lantern_harbor_card_1797420114478.jpg" alt="Old Lantern Harbor" width="260" /> | <img src="./public/assets/images/glassline_skyline_card_1797420113041.jpg" alt="Glassline Downtown Skyline" width="260" /> |
| Oceanfront strip, pier boardwalk, Ferris wheel, lifeguard tower, beach umbrellas & Tiki torches | Historic harbor quarter, sunset club, neon awnings & waterfront lanterns | Downtown skyline, towering spires, rooftop billboards & neon alleys |

| Palmetto Heights | Breakwater Works | Sunfield | Coral Keys |
| :---: | :---: | :---: | :---: |
| <img src="./public/assets/images/palmetto_heights_card.jpg" alt="Palmetto Heights Estate Overlook" width="210" /> | <img src="./public/assets/images/breakwater_docks_card.jpg" alt="Breakwater Docks Container Yard" width="210" /> | <img src="./public/assets/images/sunfield_bayou_card.jpg" alt="Sunfield Airstrip and Gator Mist Bayou" width="210" /> | <img src="./public/assets/images/coral_lighthouse_card.jpg" alt="Coral Keys Headland Lighthouse" width="210" /> |
| Hillside estate villas & penthouse safehouse | Industrial container docks with classic flickering gantry neon | Bayou fireflies, hangar airstrip, ATC radar & runway strobes | Offshore stilt villa, pelican sandbar & sweeping lighthouse |

### In-Game Hubs & Blueprint

| Garage Showroom | Ocean Mirage Loft | Activities Board | Career Lounge |
| :---: | :---: | :---: | :---: |
| <img src="./public/assets/images/garage_showroom_banner_1797420114851.jpg" alt="Sal's Auto Works garage showroom banner" width="210" /> | <img src="./public/assets/images/loft_terminal_art_1797420114358.jpg" alt="Ocean Mirage Loft terminal banner" width="210" /> | <img src="./public/assets/images/activities_board_banner.jpg" alt="Activities board banner" width="210" /> | <img src="./public/assets/images/career_lounge_banner.jpg" alt="Career lounge banner" width="210" /> |

<p align="center">
  <img src="./public/assets/solara-world-layout.svg" alt="Solara Bay conceptual world layout diagram" width="760" />
</p>

> *Note: District cards and hub banners are original artwork used inside the UI. The world layout diagram above is a planning schematic rather than runtime geometry.*

---

## Feature Highlights

### Living World, Nighttime Lighting & Atmosphere
- **Pulsing Neon District Gantry Signs:** Six overhead Art Deco avenue marquees (*Marina Crescent*, *Old Lantern*, *Glassline*, *Palmetto Heights*, *Breakwater Docks*, *Sunfield Bayou*) with dual-sided procedural `CanvasTexture` typography, day/night emissive dimming, asphalt color-wash pools, and subtle 1985 fluorescent micro-flicker at the docks.
- **Interactive Wet-Road Puddles:** Eighteen organic, domain-warped road puddles rendered in a single `InstancedMesh` shader pass with animated micro-ripples, car-proximity tire splash waves, pulsing district neon reflections, **dual vehicle headlight specular streaks** (amplified on horn high-beam flash), **live vehicle neon underglow reflections** beneath the chassis, and icy-blue **thunderstorm lightning flash shimmers**.
- **Coastal & Sky Landmarks:** Illuminated **Marina Pier Ferris Wheel** with 10 counter-rotating upright gondolas (discoverable landmark worth `$175`), cruising **Solara · 85 sky blimp** with glowing side banners and strobes, 3 pulsing **rooftop neon billboards**, a **Miami lifeguard tower**, 6 striped beach umbrellas with loungers, 6 flickering **Tiki torches**, 2 warm-amber **pier festoon string-light garlands**, 3 animated **shoreline surf foam ribbons**, a spinning **Sunfield ATC radar dish** with 8 sequential runway edge strobes, sweeping **Coral Keys lighthouse**, harbor buoys, boardwalk lanterns, soaring coastal seagulls, bayou fireflies, midnight fireworks, and pooled **shooting stars**.
- **Dynamic Weather & Kodak-85 Grading:** Real-time day/night cycle with anti-solar Venus-belt twilight glow, slanted tropical rain streaks, concentric puddle ripples, distant lightning flashes, Kodak-85 film halation & grade shader, volumetric headlights, and adaptive shadow/weather quality scaling.

### Locomotion & Multi-Vehicle Sandbox
- **On-Foot & Parkour:** Camera-relative movement (aligned with right-handed screen coordinates), walk/jog/sprint with stamina, crouch, prone, dodge roll with i-frames, swimming, vault/ledge climb, and 29-clip `CharacterAnimator` with 2-bone off-hand IK and held 3D weapons.
- **Land, Sea & Air Vehicles:** Catalog cars and motorcycles (`vehicleCatalog`) with high-clearcoat paint, Raycast suspension pitch/roll, front-wheel steering, motorcycle lean, live exhaust backfires, pooled nitro flames, drift skid tints, **coastal speedboat** (`BoatController`) with wakes, and **Sunbird light aircraft** (`AircraftController`) with wingtip contrails.
- **Interactive World Stations:** Four **Nitro Boost Pads** with sequential chevron light chases, three **Juice/Coffee Kiosks** for quick refills, and the **Sunset Foam Car Wash** featuring spinning side and overhead brush rollers that rev up on entry.

### Missions, Activities, Economy & Combat
- **Campaign & Dynamic Events:** 7 story missions with preconditions, ranks, and checkpoints; Vault Heist, Side Gigs, AI Street Races, Air/Sea Races, **Hot Contracts** with daily sweep bonus, **Bounty Convoy** interception with ram bonuses and HUD health bar, **Cassette Hunt** with sky-beam locator and Phone checklist GPS routing, and randomized **Street Events**.
- **Economy & Customization:** Atomic cash ledger (`rewardOnce`), Auto Shop body/performance/paint/underglow mods, Armory weapon customization, Wardrobes, 4 enterable 3D interiors (`Marina Auto Works`, `Marina Loft`, `Boardwalk Armory`, `Club Afterglow`), 4 safehouses with showroom vehicles, decor, and trophy wall, plus destructible street props.
- **AI, Law Enforcement & Combat:** `SIDEWALK_GRAPH` pedestrian AI with schedules and panic states, signal-aware traffic AI, witness-gated 0–5★ `WantedSystem` pursuits/roadblocks/hide-spots, precinct arrest & impound loop, melee combos + guard/timed parry + finishers, hitscan hitzone firearms with recoil & hitstop, cover system, slash ribbons, muzzle flashes, decals, and ragdoll pools.

### Minimal UI, Photo Mode, Audio & Saves
- **Streamlined UI & UX:** Calmer HUD with heading compass and tabular numerals, **4-tab Settings** (`Graphics`, `Audio`, `Controls`, `Save & Info`), compact 2-column Pause menu, **collapsible Map legend**, quick Map chips for Tapes/Convoy/Services, rotating minimap, and hold-`Q` slow-motion radial `WeaponWheel`.
- **Photo Mode & Polaroids:** Minimal **3-tab bottom dock** (`Look`, `Scene`, `Frame`), free orbit/pan, live time/weather preview with restore, rule-of-thirds grid, custom captions, Polaroid gallery storage, reset, and slideshow playback.
- **Audio & Controls:** 8-bus procedural Web Audio synthesizer (`AudioManager` / `AudioSystem`), synced remappable desktop keybinds, gamepad calibration, `MenuFocusManager` focus navigation, and responsive mobile touch joystick + look zone.
- **Local & Cloud Persistence:** 4-slot IndexedDB (`solara-bay-db`) Schema v3 saves with rotating backups and JSON import/export, plus optional **Firebase Firestore** cloud sync with iframe-safe long polling fallback.

---

## Controls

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
| `B` / `L` / `H` / `T` / `P` / `F3` | Radio / Headlights / Horn + headlight flash / Cycle weather / Quick-save / Telemetry HUD |

---

## Run Locally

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

# Run all 112 automated tests
npm test

# Lint src and tests (zero warnings allowed)
npm run lint

# Check production dependency vulnerabilities
npm run audit

# Verify manifest assets & SHA-256 hashes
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
  ui/             # Minimal HUD, Minimap, MapSystem, SettingsSystem, WeaponWheel, TouchControls
  world/          # WorldBuilder, WorldStreamer, NightNeonPuddles, CityLandmarksExtras, AmbientTrafficLife
public/assets/    # Original concept art, district cards, hub banners, SVGs, asset-manifest.json
tests/            # 112 Node.js unit, physics, integration, and golden-scenario tests
tools/            # Asset validator and optional Playwright smoke harness
```

---

## Source-of-Truth Documents

- [`agent.md`](./agent.md) — complete codebase architecture, systems, UI, data schemas, and cheat sheet.
- [`docs/performance-gate-report.md`](./docs/performance-gate-report.md) — headless Chromium/SwiftShader profiling baseline and hardware-GPU pending notice.
- [`docs/specs/BUILD_STATUS.md`](./docs/specs/BUILD_STATUS.md) and [`docs/specs/RELEASE_NOTES.md`](./docs/specs/RELEASE_NOTES.md) — implementation and verification ledger.
- [`ASSET_LICENSES.md`](./ASSET_LICENSES.md) — asset origin, SHA-256 manifest notes, and `PENDING` external audio/rig tracking.
- [`docs/specs/MASTER_BUILD_PLAN.md`](./docs/specs/MASTER_BUILD_PLAN.md) — V1–V5 specifications and planning prompts (`00`–`72`).

## Important Limitations

- **Audio & character art assets:** Live studio voice-over stems, recorded radio music files, and an authored external GLTF/GLB character rig (`player_rig.glb`) remain `PENDING` in `ASSET_LICENSES.md`; procedural Web Audio synthesis and the procedural articulated character model are active in the build.
- **Hardware GPU & cross-browser profiling:** Live Chromium performance captures in `docs/performance-gate-report.md` were recorded under SwiftShader software WebGL (`20–23 FPS` composite loop), and headless container runs without Playwright cannot execute live WebGL browser tests; real hardware GPU benchmarks (`60 FPS` mid-range target), multi-browser matrices, and 30–60 minute hardware soak sessions remain pending.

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
