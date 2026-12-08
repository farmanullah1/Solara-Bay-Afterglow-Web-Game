# Prompts.tx Implementation Plan

## Status Summary

The project is already substantially complete. Most Prompts.tx items are already implemented in the codebase:

**Already implemented:** Modular architecture, fixed timestep, JSDoc, CSM (4 cascades), post-processing (SSAO+Bloom+FXAA+Film Grain+Chromatic Aberration), distance fog, InstancedMesh, dynamic skybox/day-night, water plane with normals, distance LOD silhouette, quality presets (Low/Medium/High), pixel ratio cap, webglcontextlost/restored, attract-mode spline flyover, city district, vehicle catalog (4 types), vehicle enter/exit/garage repair, lane-based traffic with junction lights, pedestrian AI (day/night schedules, crosswalks, group walking), police/wanted system (heat 0-5, pursuit/search/arrest, escape), combat system (melee, hit detection, damage/health, engine catalog), economy system (cash, vehicle purchase, upgrades, safehouses, reputation), full map with GPS routing, settings panel, procedural audio (engine/siren/impact/music/radio/ambience), localStorage save/load, adaptive pixel ratio.

**Remaining items from Prompts.tx:**

| Item | Item # | Status | Description |
|------|--------|--------|-------------|
| Rigged character GLTF | 86-87 | NOT DONE | Currently uses procedural `makeHumanoid()`. Needs real GLB or documented replacement plan |
| Rapier physics engine | 126 | PARTIAL | Custom `PhysicsWorld` exists but not Rapier |
| Adaptive internal resolution | 252 | PARTIAL | Adaptive pixel ratio exists but not internal resolution scaling |
| Full object pooling | 254 | PARTIAL | Some pooling exists (traffic, pedestrians) but not bullets/decals |
| Testing infrastructure | 382-394 | PARTIAL | `tests/` directory exists but minimal coverage |

## Plan

This plan organizes the remaining work into ordered, bounded slices. Each slice can be implemented and committed independently.

### Slice 1: Add missing JSDoc to all public methods (Item 23)
**Files:** All `src/` JS files

Many methods already have JSDoc but some are missing. Add JSDoc comments to:
- All public methods in `GameApp.js`
- `WorldBuilder.js`, `WorldStreamer.js`, `RoadNetwork.js`
- `CharacterController.js`, `VehicleController.js`, `BoatController.js`, `PoliceController.js`, `PedestrianAI.js`
- `MissionSystem.js`, `WantedSystem.js`, `CombatSystem.js`, `EconomySystem.js`
- `SaveManager.js`, `HUD.js`, `Minimap.js`, `Dialogue.js`
- `AnimationGraph.js`, `Time.js`, `Renderer.js`, `PhysicsWorld.js`
- `AudioSystem.js`, `AudioManager.js`

**Verification:** `npm run build` passes, `npm run test` passes

---

### Slice 2: Add adaptive internal resolution when GPU-bound (Item 252)
**Files:** `src/app/GameApp.js`, `src/engine/Renderer.js`

Currently adaptive pixel ratio is implemented but not adaptive internal resolution. Add:
- Track frame time history in `updatePerformance()`
- When sustained low FPS, internally reduce render resolution via `renderer.setSize()` with CSS size unchanged
- Restore resolution when FPS recovers
- Expose as a setting in SettingsSystem

**Verification:** Build passes, dev server runs without errors

---

### Slice 3: Full object pooling for bullets, decals, transient objects (Item 254)
**Files:** `src/engine/` (new: `ObjectPool.js`), `src/gameplay/combat/CombatSystem.js`, `src/app/GameApp.js`

Create an `ObjectPool` class and use it for:
- Bullet casings/tracers
- Impact decals and sparks
- Transient UI particles

**Verification:** Build passes, no memory growth during 20s play session

---

### Slice 4: Rapier physics engine evaluation and integration decision (Item 126)
**Files:** `src/engine/PhysicsWorld.js`, `src/app/GameApp.js`, `package.json`

Evaluate Rapier (`@dimforge/rapier3d`) vs current custom `PhysicsWorld`:
- Check if Rapier is available in package.json
- If adding: install, wrap PhysicsWorld to use Rapier backend
- If not: document current PhysicsWorld is sufficient for current scope

**Verification:** Build passes, physics still works

---

### Slice 5: Testing infrastructure (Items 382-394)
**Files:** `tests/*.test.js` (new)

Create unit tests for:
- EconomySystem (cash validation, purchase affordability)
- SaveManager (save/load round-trip, schema migration)
- WantedSystem (heat levels, escape logic)
- MissionSystem (objective completion, fail/retry)
- CombatSystem (damage calculation)

Run `npm test` to verify.

---

### Slice 6: Rigged character GLTF evaluation (Item 86-87)
**Files:** `src/actors/CharacterController.js`, `public/assets/characters/`

- No GLB asset exists; per AGENT.md rule #1, will not fabricate
- Document the procedural `makeHumanoid()` as the current implementation
- Create asset brief at `src/data/characters/character-glb-brief.md` if not already present
- When GLB is provided: wire GLTFLoader into CharacterController, map AnimationGraph states

**Verification:** Documentation in place, procedural character works

---

## Execution Order

1. Slice 1 (JSDoc) — documentation completeness
2. Slice 3 (Object pooling) — performance improvement
3. Slice 2 (Adaptive resolution) — performance improvement
4. Slice 4 (Rapier evaluation) — architecture decision
5. Slice 5 (Testing infrastructure) — quality gate
6. Slice 6 (GLB character) — blocked until asset provided

Each slice is implemented, built, tested, and committed independently before moving to the next.