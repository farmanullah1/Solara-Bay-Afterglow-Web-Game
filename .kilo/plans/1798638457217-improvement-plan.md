# Improvement Plan — Palm Mirage · Vice 1985

## Goal
Raise code quality, performance, and test coverage by closing the remaining gaps identified in agent.md §10 and the cinematic/physics/UI task prompts. All changes must preserve the 123 passing tests and keep lint/typecheck/build green.

## Scope

### Phase 1 — Quick wins (no behaviour change)
1. **GameApp.ts line reduction**: Extract save serialization into SaveStateMapper.js (extend existing 187-line module) and camera solver into CameraRigController.js (extend existing 95-line module). Target: GameApp.ts under 3,000 lines. All golden tests must pass.
2. **Keybind diagram modal**: Create `src/ui/settings/KeybindDiagram.js` with inline SVG gamepad + keyboard layouts, clickable zones, rebind integration via MenuFocusManager, focus trap, and persistence (`keybindCardSeen`, `keybindCardAutoShow`).
3. **RadioNewsDirector module**: Create `src/audio/RadioNewsDirector.js` + `src/data/audio/radio-news-templates.js` (40+ templates). Wire into AudioManager reactive news pipeline. Add cooldown, dedupe, prioritization.
4. **Shader warmup pass**: Add `renderer.compile()` warmup in Renderer.js against a hidden offscreen scene for each material family. Skip via `?safeMode=1`. Cache compiled programs by material key.

### Phase 2 — Physics & weather polish
5. **Puddle system**: Implement instanced puddle decal pool (max 64) in WorldBuilder, gated by WeatherSystem wetness. Splash particles on vehicle/foot crossing. Evaporation over 20 s after rain ends.
6. **Rain traction integration**: Wire `tractionModifier` from WeatherSystem into RaycastVehicleController (rear tire lateral grip) and CharacterController (on-foot acceleration 0.92×, wet slide). Add wiper animation on vehicle windshields.
7. **Camera lens droplets**: Screen-space raindrop overlay on camera, gated by retroFilter ('off' or 'subtle' only).

### Phase 3 — Performance & telemetry
8. **Perf telemetry breakdown**: Extend PerformanceTelemetry.js with ring buffer (physics/render/postfx/AI per-frame). Expose `window.__solaraPerf` with averages, p95, p99. Add "Show perf breakdown" settings toggle.
9. **Preset switch smoothing**: Precompile new preset materials before applying; blend over 2 frames. Emit `'renderer:presetChanged'` EventBus event.
10. **GPU benchmark script**: Create `tools/gpu_benchmark.mjs` (Playwright, opt-in). Document in docs/performance-gate-report.md.

### Phase 4 — Dyno ghost system
11. **DynoGhostRecorder**: Create `src/gameplay/DynoGhostRecorder.js` with 30 Hz trajectory recording (Float32Array → base64), cap 60 s, cap 4 KB. Wire into ShopController trial. Spawn translucent ghost mesh (no collider, no physics). HUD delta chip. District leaderboard in SaveManager.

### Phase 5 — Tests
12. Add tests for: SaveStateMapper round-trip, CameraRigController no-alloc, Renderer warmup cache keys, puddle gating, traction math, ghost replay accuracy, KeybindDiagram zones, RadioNewsDirector dedupe/cooldown.

## Validation
- `node --check` on every changed file
- `npm test` (all 123 + new tests pass)
- `npm run lint` (0 warnings, 0 cycles)
- `npm run typecheck` (0 errors)
- `npm run build` (succeeds)
- `node tools/browser_smoke.mjs` (0 console/page errors)

## Risks
- GameApp.ts refactor must be behaviour-preserving; golden tests are the safety net.
- Shader warmup must not stall the render thread; use offscreen scene + 2-frame blend.
- Puddle instanced mesh pool must not add permanent draw calls when dry.

## Out of scope
- New external dependencies beyond Playwright (dev-only, optional).
- WebGPU/path tracing (WebGL2 only).
- External CDN textures or audio stems.
