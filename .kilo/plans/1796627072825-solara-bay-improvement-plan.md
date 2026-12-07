# Solara Bay: Afterglow — Improvement Plan

**Goal:** Turn build 0.1 into a GTA VC–style open-world driving sandbox with modern browser graphics that exceed 2002-era quality, per MASTER_BUILD_PLAN.md (V5.0 scope freeze).
**Location:** `C:\Users\farma\Desktop\SOLARA BAY AFTERGLOW\.kilo\plans\1796627072825-solara-bay-improvement-plan.md`

---

## Current state (verified)

- 14 commits on `main`, clean working tree, pushed to `https://github.com/farmanullah1/Solara-Bay-Afterglow-Web-Game.git`
- `npm run build` passes (66 modules); `npm run preview` works; dev server at `http://localhost:5173/` with zero console errors
- Build 0.1.0 vertical slice complete
- Modular architecture: `src/app`, `src/engine`, `src/world`, `src/actors`, `src/gameplay`, `src/ui`, `src/persistence`, `src/audio`, `src/data`
- `BUILD_STATUS.md`, `AGENT.md`, `RELEASE_NOTES.md` all current

**Completed phases (per BUILD_STATUS.md verification):**

| Phase | Feature | Status |
|-------|---------|--------|
| Phase 1 | Modular architecture | ✅ Complete |
| Phase 2 | Rigged GLB character | ❌ Blocked — no asset exists |
| Phase 3 | Vehicle foundation | ✅ Complete (4 catalog, enter/exit, garage) |
| Phase 4 | District/chunk streaming/LOD | ✅ Complete |
| Phase 5 | Traffic/pedestrian AI | ✅ Complete (junction lights, density LOD) |
| Phase 6 | Missions/dialogue | ✅ Complete (7 templates, dialogue UI) |
| Phase 7 | Police/wanted system | ✅ Complete (heat 0-5, roadblocks, backup) |
| Phase 8 | Combat/damage/equipment | ✅ Complete (melee, hit detection, equipment catalog) |
| Phase 9 | Economy/properties | ✅ Complete (shops, safehouses, reputation) |
| Phase 10 | Water/boats/activities | ✅ Complete (speedboat, regatta time trial) |
| Phase 11 | Audio/atmosphere | ✅ Complete (buses, music, radio, ambience) |
| Phase 12 | UI/map/accessibility | ✅ Complete (full map, settings panel) |
| Phase 13 | Visual upgrade | ✅ Complete (bloom, SSAO, FXAA) |
| Phase 14 | Release/regression | ✅ Complete (build verified, release notes) |

**Blocker:** Phase 2 (rigged GLB character) cannot proceed without an original rigged GLB asset at `public/assets/characters/eli-navigator.glb`. Per AGENT.md rule #1, the asset will not be fabricated. See `src/data/characters/character-glb-brief.md` for the specification.

---

## Remaining work

Two independent tracks:

**Track A — Phase 2 (BLOCKED on GLB asset):** Everything else (Phases 1, 3–14) is implemented and verified. The only uncompleted phase is Phase 2, blocked on the character asset.

### Phase 2 — Character movement and camera (BLOCKED on asset)
- Prerequisite: original rigged GLB character (`public/assets/characters/eli-navigator.glb`) per `src/data/characters/character-glb-brief.md`
- Not fabricated; user must provide or commission original model
- Once asset exists:
  1. Replace `makeHumanoid()` in `src/actors/CharacterController.js` with a GLB loader wired to `AnimationGraph`
  2. Map GLB animation clips (`idle`/`walk`/`jog`/`sprint`) to `AnimationGraph` states
  3. Update `src/engine/CameraController.js` shoulder offset/height for the rigged character's eye height
  4. Verify in live browser session: character loads, animates, casts/receives shadows, collides with buildings

**Exit gate:** no wall clipping, stable ground contact, responsive stops/turns, stable animation blending.

**Track B — Verification slice (UNBLOCKED, no GLB dependency):**
BUILD_STATUS.md lines 22–24 mark three items NOT RUN. These can be executed now without any GLB asset:

- **Performance profiling:** measure frame-time distribution (p50/p95/p99) in browser dev tools across four scenarios: stationary view, fast driving, dense pedestrian area, police chase. Record OS, browser/version, GPU, driver, resolution, graphics preset, build hash, average FPS, p50/p95/p99, 1% low where valid, draw calls, triangle count, texture/memory estimates.
- **Accessibility verification:** test keyboard-only navigation, reduced motion toggle, high-contrast toggle, UI scale settings against WCAG AA where feasible; document which settings pass/fail and which need code changes.
- **Controller/display testing:** document confirmed input methods (keyboard + mouse verified working), untested hardware (gamepad, touch, ultrawide/high-refresh), and any controls that lack on-screen affordances.

**Exit gate:** each NOT RUN item in BUILD_STATUS.md lines 22–24 moves to VERIFIED with recorded evidence, or to NOT RUN with a documented blocker reason.

---

## Cross-area dependencies

- Phase 4 district exists before Phase 5 traffic/pedestrian density ✓
- Phase 2 character GLB is prerequisite for polished locomotion; `AnimationGraph.js` already built as swap target (BLOCKED on asset)
- Phase 3 vehicle models needed before Phase 9 vehicle purchases/upgrades (Phase 9 done with procedural models; GLB swap pending)
- Phase 11 audio depends on Phase 4 district ambience zones ✓
- Phase 13 asset replacement re-validated Phase 5/14 performance budgets ✓
- Verification slice (Track B) has no dependencies; can run in parallel with waiting for the GLB asset

---

## Validation plan

- `node --check` on all JS modules after each phase
- `npm run build` passes after each phase
- Browser smoke test at `http://localhost:5173/` after each phase (zero console errors)
- Phase 2-specific: GLB loads in viewer, plays all animation clips, character casts/receives shadows, collides with buildings
- Verification slice: run browser dev tools performance recorder across four scenarios; test keyboard-only navigation and all settings toggles; document controller/display findings
- Update `BUILD_STATUS.md`, `AGENT.md` after Phase 2 completion and after each verification item moves to VERIFIED

---

## Open questions / out of scope

- Multiplayer, cloud saves, analytics, ads, VR, mobile parity — explicitly excluded per plan rules
- Specific GLB asset files — not fabricated; user must provide or commission original models
- Exact performance numbers — measured, not promised (§5.5 rule)
- Legal/trademark/age-rating review — required before public distribution (V4 non-negotiable)
- V2/V3/V4/V5 planning documents (`MASTER_BUILD_PLAN.md`, `V2_EXPANSION.md`, `NEMOTRON_PROMPT_PACK_V*.md`) are specifications only; they do not implement new gameplay systems in `src/main.js`

---

## Next action

**Phase 2 remains blocked on the GLB asset**, but **Track B (verification) is unblocked and ready to execute.** Recommend starting Track B now:

1. Run browser dev tools performance recording across stationary / driving / traffic / police chase scenarios
2. Test keyboard-only navigation and all settings toggles (subtitles, high contrast, reduced motion, UI scale)
3. Document confirmed vs untested input/display configurations
4. Move BUILD_STATUS.md lines 22–24 from NOT RUN to VERIFIED (or document blocker reasons)

Once the GLB asset is provided, switch to an implementation-capable agent for Phase 2: wire the GLB loader into `AnimationGraph` and update `CameraController.js`.

Until the asset exists, Track B is the only remaining executable work in this plan.