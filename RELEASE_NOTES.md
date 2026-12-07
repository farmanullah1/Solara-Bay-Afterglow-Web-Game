# Solara Bay: Afterglow — Release Notes (Build 0.1.0)

## Overview
Solara Bay: Afterglow is an original, desktop-first, browser-based open-world action-driving game built with Three.js/WebGL 2 and Vite. Build 0.1.0 is a vertical slice demonstrating core gameplay systems.

## What's Included
- **Open-world driving**: Procedural coastal city district with four catalog vehicles (coupe, sedan, compact, van), each with distinct handling
- **On-foot movement**: Walking, sprinting, third-person camera with damping and shoulder offset
- **Lane-based traffic**: Traffic-light obedience at junctions, yield rules, obstacle avoidance, crash recovery
- **Pedestrian AI**: Day/night schedules, reckless-driving flee reactions, crosswalk crossings, group walking
- **Data-driven missions**: 7 mission templates (Marina Relay, Coastal Courier, Downtown Collect, Harbor Deliver, Escort Protect, City Race, Heat Escape) with prerequisites and unlock gating
- **Dialogue system**: Speaker identity, typewriter subtitles, mission contact intro/completion
- **Wanted/police system**: Heat levels 0-5, witness perception, pursuit/search/arrest states, escape detection, roadblocks, backup units
- **Economy & progression**: Cash wallet, vehicle purchase/ownership, paint colors, performance upgrades, safehouse purchases, reputation factions
- **Combat**: Melee attacks (bare hands, crowbar, baseball bat), damage/health, health regeneration, invulnerability frames, respawn
- **Full map**: GPS route guidance, player heading, safehouse/contact/garage markers, zoom/pan
- **Settings**: Graphics (pixel ratio, shadows, post-processing), audio (master/SFX), accessibility (subtitles, high contrast, reduced motion, UI scale), control display
- **Post-processing**: Bloom, SSAO, FXAA with quality presets (Low/Medium/High)
- **Audio**: Procedural engine/siren/impact sounds, audio buses, original music/radio, spatial ambience zones
- **Local save**: localStorage persistence with versioned save data

## Technical Details
- **Framework**: Three.js r187, Vite, vanilla JavaScript ES modules
- **Target**: Medium tier — 1600×900 internal resolution, 45–60 FPS stable
- **Platform**: Desktop browsers with WebGL 2 support
- **Controls**: WASD + mouse/keyboard (gamepad support not yet implemented)

## Known Issues
1. **No rigged character model**: Player uses procedural humanoid placeholder. Phase 2 (character GLB) is blocked pending an original rigged asset at `public/assets/characters/eli-navigator.glb`.
2. **No gamepad support**: Keyboard and mouse only. Gamepad support planned for Phase 12 follow-up.
3. **No original music tracks**: Music and radio are procedural oscillator-based melodies. Original composed tracks would require external audio assets.
4. **Single save slot**: localStorage-based save with one slot. No import/export or cloud sync.
5. **No mobile support**: Designed for desktop. Mobile touch controls not implemented.
6. **Performance**: Frame rate may drop on lower-end hardware with post-processing set to High. Use Low/Medium presets for better performance.

## Next Steps (Post-0.1.0)
- Phase 2: Original rigged character model (blocked on asset)
- Phase 8 follow-up: Ranged combat, equipment inventory expansion
- Phase 10: Water/boats, aircraft, activities (races, time trials)
- Phase 14 follow-up: Full browser compatibility testing, PWA/offline support

## Legal
All characters, districts, story, missions, dialogue, logos, vehicle designs, and assets are original. No protected expression from GTA Vice City or other works is used. See AGENT.md rule #1.
