# Solara Bay: Afterglow — Release Notes (Build sb-afterglow-v6-0.1.0)

## Overview
Solara Bay: Afterglow is an original, local-first, browser-based 3D open-world action-driving game built with Three.js, Rapier3D WASM physics, procedural Web Audio, and Vite. Build `0.1.0` (`v6`) delivers a complete playable vertical slice with 7 districts, story missions, replayable side activities, combat, land/sea/air vehicles, multi-slot IndexedDB persistence, and automated contract + golden-scenario tests.

## What's Included
- **7-district procedural city & interiors**: 4×4 spatial chunk streaming (`WorldStreamer`), `near`/`mid`/`far` LOD impostors, and 4 enterable 3D interiors (`Marina Auto Works`, `Marina Loft`, `Boardwalk Armory`, `Club Afterglow`).
- **On-foot & multi-vehicle locomotion**: walking, sprinting, crouch, prone, swimming, vault/ledge climb, catalog vehicles (`vehicleCatalog`), coastal speedboat (`BoatController`), and Sunbird light plane (`AircraftController`).
- **Traffic, pedestrians & 0–5★ police pursuit**: lane/signal traffic AI, `SIDEWALK_GRAPH` pedestrian AI with bounded panic, witness-gated `WantedSystem` (hide spots, vehicle swaps, roadblocks), clinic/safehouse death respawn, and precinct arrest + vehicle impound.
- **Combat**: melee combos (`Bare Hands`, `Crowbar`, `Baseball Bat`), hitscan weapons (`Service Pistol`, `Compact SMG`, `Marksman Rifle`), cover/suppression, pooled ragdolls/decals/muzzle flashes.
- **Missions, side activities & pickups**: 7 story missions with preconditions, optional objectives, S/A/B/C ranks, and checkpoint retry; 7 replayable side activities; world health/armor/ammo/cash pickups + 10 vinyl collectibles.
- **Economy & shops**: atomic `ledger` with idempotent `rewardOnce`, vehicles, paints, upgrades, weapons/ammo, food/clinic items, outfits, and safehouses.
- **HUD, Map, Touch & Gamepad**: rotating circular minimap, interactive GPS map, settings panel (`auto`/`low`/`medium`/`high`/`ultra`/`custom`), remappable desktop keybinds, gamepad deadzone/sensitivity calibration, and responsive touch joystick + `#touch-look-zone`.
- **8-bus Web Audio & IndexedDB Schema v3**: procedural 8-bus audio mixer, surface footsteps, reverb zones, dialogue ducking, 4 IndexedDB save slots (`autosave`, `slot1`–`slot3`) with rotating backups, and centralized storage in `SaveManager.js`.
- **System contracts & QA suite**: typed `EventBus` schema checks, `DayNightSystem` single-owner atmosphere invariant, `WantedSystem` heat contracts, semantic `InputManager` intents, and `51 / 51` passing automated tests (`npm test`).

## Technical Details
- **Framework**: Three.js `0.187.0`, `@dimforge/rapier3d-compat` `^0.21.0`, Vite `8.4.1`, vanilla ES2022 modules
- **Controls**: Remappable keyboard + mouse, HTML5 Gamepad (`MenuFocusManager`), and mobile touch (`TouchControls`)
- **Automated Verification**: `npm test` (`51/51`), `npm run build` (`116` modules), `python3 tools/validate_project_assets.py` (11 assets verified)

## Known Issues & Pending Items
1. **Procedural character rig & audio assets**: External rigged character GLB (`player_rig.glb`), recorded voice-over (`voice/*.ogg`), and recorded radio stems (`radio/*.ogg`) remain `PENDING` in `ASSET_LICENSES.md` (procedural articulated rigs and Web Audio synthesis are active).
2. **Hardware GPU & live browser smoke**: Latest container captures (`docs/performance-gate-report.md`) ran under SwiftShader CPU rasterization (`20–23 FPS` composite loop), and post-Section-14–19 browser smoke could not run here because Playwright is not installed. Hardware GPU `60 FPS` benchmarks remain pending.
3. **Production QA**: Real hardware controller/mobile device passes, screen-reader accessibility audit, and formal legal/age-rating review remain pre-distribution requirements.

## Legal
All characters, districts, story, missions, dialogue, logos, vehicle designs, and assets are original. No protected expression from external works is used. See `docs/specs/AGENT.md` and `ASSET_LICENSES.md`.
