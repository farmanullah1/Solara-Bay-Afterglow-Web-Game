# Solara Bay: Afterglow — Improvement Plan

**Goal:** Turn build 0.1 into a GTA VC–style open-world driving sandbox with modern browser graphics that exceed 2002-era quality, per MASTER_BUILD_PLAN.md (V5.0 scope freeze).
**Location:** `C:\Users\farma\Desktop\SOLARA BAY AFTERGLOW\.kilo\plans\1796627072825-solara-bay-improvement-plan.md`

---

## Current state (verified)

- 10 commits, clean working tree, pushed to `https://github.com/farmanullah1/Solara-Bay-Afterglow-Web-Game.git` (main)
- `npm run build` passes (59 modules); dev server runs at `http://localhost:5173/` with zero console errors
- Modular architecture complete (`src/app`, `engine`, `world`, `actors`, `gameplay`, `ui`, `persistence`, `audio`, `data`)
- Baseline systems: procedural city, walking/sprinting, 4 catalog vehicles (enter/exit, garage repair), lane traffic with junction lights, pedestrian AI with day/night schedules, data-driven missions (7 templates), wanted/police heat 0–5, procedural Web Audio API, HUD/minimap/full map/settings, localStorage save, post-processing pipeline (bloom/SSAO/FXAA), economy (cash, vehicle ownership, upgrades, safehouses, reputation)

**Completed phases:** Phase 4 (district), Phase 5 (traffic/pedestrian), Phase 6 (missions/dialogue), Phase 7 (police/wanted), Phase 9 (economy/properties), Phase 12 (UI/map/accessibility), Phase 13 (post-processing visual upgrade)

**Blocker:** Phase 2 (rigged GLB character) cannot proceed without an original rigged GLB asset — not fabricated per plan rules.

---

## Decisions (made for the project's benefit)

| Decision | Rationale |
|----------|-----------|
| Graphics target = Medium tier (§5.1): 1600×900 internal, 45–60 FPS, stable | Realistic browser WebGL2 target; better than GTA VC without unsupported promises |
| Post-processing: Bloom + SSAO + FXAA, toggleable by quality preset | GTA VC had none; this is the visible graphics upgrade |
| Asset source = original Blender GLB for hero assets + Three.js instancing for repeated props | Procedural greybox cannot exceed GTA VC visuals; rule #1 requires original expression |
| Keep game playable after every phase | Per roadmap rule; never break the build |

---

## Completed phases

- Phase 4 — City/district production (district kit, chunk streaming, LOD)
- Phase 5 — Traffic and pedestrian life (junction lights, yield rules, crash recovery, density LOD)
- Phase 6 — Mission and dialogue framework (7 mission templates, dialogue UI, prerequisites)
- Phase 7 — Police and wanted system (witness perception, roadblocks, backup units, heat decay)
- Phase 9 — Economy, properties and progression (shop catalog, vehicle purchase, safehouses, reputation)
- Phase 12 — UI, map and accessibility (full map with GPS, settings panel, accessibility controls)
- Phase 13 — Final visual upgrade (post-processing pipeline: bloom, SSAO, FXAA)

---

## Remaining phases (dependency-ordered)

### Phase 2 — Character movement and camera (unblocks polished locomotion)
- Character identity: original protagonist (retired career criminal, late 40s, affluent but perpetually on edge) — NOT Michael De Santa or any copyrighted GTA character. See `src/data/characters/character-glb-brief.md` for the original design spec.
- Acquire/create original rigged GLB character matching the brief — prerequisite, not fabricated
- Idle/walk/jog/sprint/turn/start-stop/stumble animation graph (AnimationGraph.js exists as swap target)
- Responsive camera: shoulder offset, collision avoidance, damping, sensitivity
- Ground detection before jump/crouch
- **Exit gate:** no wall clipping, stable ground contact, responsive stops/turns, stable animation blending

### Phase 8 — Combat, damage and equipment
- Original melee/ranged gameplay fitting the game's tone (no GTA copying)
- Input abstraction, animation, hit detection, damage, health, recovery
- Limited equipment inventory with data-driven definitions
- Reaction states, cover locations
- Accessibility options: camera shake, aim sensitivity
- **Exit gate:** responsive, readable combat that doesn't break mission states

### Phase 10 — Water, boats, aircraft and activities
- Water interaction model and shoreline rules
- One boat class + one boat activity
- Aircraft only after flight controls/camera/landing assist usable
- Races, time trials, courier jobs, stunt challenges, cargo deliveries, collectables
- **Exit gate:** each transport mode has tuned controls + at least one meaningful activity

### Phase 11 — Audio and atmosphere
- Original music (no existing radio station tracks)
- Audio buses: music, radio, ambience, world SFX, vehicle, UI, voice
- Spatial audio, ducking, distance attenuation, reverb zones, user mix controls
- Subtitles for important dialogue/radio
- **Exit gate:** no clipping; radio mutable; mix settings persist

### Phase 14 — Release and regression
- Optimized static build (`npm run build` → `npm run preview`)
- Test on real target browsers/hardware
- Verify local save, offline startup, asset paths under subdirectory hosting
- Accessibility and security checks
- Release notes + known-issues list
- **Exit gate:** clean build, no major console errors, no save loss, stable frame pacing

---

## Character identity (original — no copyrighted GTA characters)

**Protagonist:** Eli Navarro (placeholder name, original design)

**Archetype:** Retired career criminal, late 40s, affluent but perpetually on edge. Former wheelman/getaway driver who left the life after a score went wrong; now living in witness protection-adjacent circumstances in Solara Bay, drawn back into the criminal underworld.

**Physical:** Caucasian male, approx. 6'0"–6'2", thick burly build with a heavier midsection, receding hairline with dark hair graying at temples, square face with cleft chin, light-colored eyes, short stubble. Weathered skin showing stress and age.

**Signature look:** Tailored dark two-piece suit worn without tie, open white button-down — affluent but not formal. Leisure wear: open button-downs, relaxed jeans or chinos, casual shoes.

**Expression:** Calm yet calculating, hint of cynicism and suppressed frustration.

**Constraint:** This is an original character. Do not use Michael De Santa, Michael Townley, or any GTA V character name, likeness, clothing design, or protected expression. See AGENT.md rule #1.

---

## Cross-area dependencies

- Phase 4 district exists before Phase 5 traffic/pedestrian density ✓
- Phase 2 character GLB is prerequisite for polished locomotion; AnimationGraph.js already built as swap target (BLOCKED on asset)
- Phase 3 vehicle models needed before Phase 9 vehicle purchases/upgrades (Phase 9 done with procedural models; GLB swap pending)
- Phase 11 audio depends on Phase 4 district ambience zones ✓
- Phase 13 asset replacement must re-validate Phase 5/14 performance budgets ✓

---

## Validation plan

- `node --check` on all JS modules after each phase
- `npm run build` passes after each phase
- Browser smoke test at `http://localhost:5173/` after each phase (zero console errors)
- Frame-time measurement: stationary view, fast driving, dense pedestrian area, police chase (§5.6 acceptance gates)
- No sustained memory growth during 20-min play session
- Save/load round-trip tested after Phase 9
- Update `BUILD_STATUS.md`, `AGENT.md`, README after each completed phase

---

## Open questions / out of scope

- Multiplayer, cloud saves, analytics, ads, VR, mobile parity — explicitly excluded per plan rules
- Specific GLB asset files — not fabricated; user must provide or commission original models
- Exact performance numbers — measured, not promised (§5.5 rule)
- Legal/trademark/age-rating review — required before public distribution (V4 non-negotiable)

---

**Next action:** Decide which remaining phase to implement next (Phase 2 blocked on GLB asset; Phase 8, 10, 11, or 14 are all unblocked). Switch to an implementation-capable agent to start.