# Solara Bay: Afterglow — Performance & QA Gate Report

**Build Hash:** `sb-afterglow-v6-0.1.0`  
**Captured At:** `2026-12-14T07:42:00Z – 07:47:40Z`

---

## 1. Measurement Environment

| Metric | Measured Value |
| --- | --- |
| Browser | `HeadlessChrome/155.0.8059.12` (`Chrome`) |
| OS / Platform | `Linux` (`x86_64`), `5` logical CPU cores |
| GPU / Driver | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` |
| Software GL Detected | `true` (`isSoftwareGl: true`) |
| Desktop Viewport | `1280 × 720` (`devicePixelRatio: 1`, `cappedDpr: 1`) |
| Mobile Viewport | `375 × 812` (Portrait touch-controls check, prior pass) |
| Save Schema Version | `3` (prior Playwright capture ran under Schema `2`; v3 & Section 14–19 contracts verified in `npm test` `51/51`) |
| Runtime Console / Page Errors | `0` console errors, `0` page errors (during prior Dec 14 SwiftShader Playwright pass; post-Section-14–19 browser smoke pending) |

---

## 2. Stationary Preset Telemetry (`1280 × 720`)

All telemetry figures below were exported via `window.__solaraSettings.app.renderer.telemetry.captureSnapshot()` during the live Playwright run on the development server (`http://localhost:3000/?autostart=1`) under SwiftShader software rasterization:

| Quality Preset | Internal Scale / Effective DPR | Median (p50) | p95 | p99 | Telemetry Avg FPS | 1% Low FPS | App Loop FPS | Draw Calls | Triangles | Geometries / Textures | JS Heap | Motion Blur / DoF Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `low` | `0.80` (`0.80×`) | `4.50 ms` | `19.00 ms` | `19.00 ms` | `108 FPS` | `53 FPS` | `23 FPS` | `158` | `44,054` | `131` / `12` | `56.39 MB` | `false` / `false` |
| `medium` | `1.00` (`1.00×`) | `10.30 ms` | `61.80 ms` | `61.80 ms` | `46 FPS` | `16 FPS` | `21 FPS` | `158` | `44,054` | `131` / `12` | `57.01 MB` | `false` / `false` |
| `high` | `1.00` (`1.00×`) | `6.50 ms` | `11.60 ms` | `11.60 ms` | `133 FPS` | `86 FPS` | `20 FPS` | `158` | `43,890` | `131` / `12` | `57.10 MB` | `false` / `false` |
| `ultra` | `1.00` (`1.00×`) | `8.00 ms` | `10.30 ms` | `10.30 ms` | `126 FPS` | `97 FPS` | `20 FPS` | `167` | `46,774` | `140` / `12` | `57.14 MB` | `false` / `false` |
| `auto` (Software GL fallback) | `0.80` (`0.80×`) | `7.30 ms` | `11.10 ms` | `11.10 ms` | `103 FPS` | `90 FPS` | `21 FPS` | `158` | `43,890` | `140` / `12` | `57.41 MB` | `false` / `false` |

> **SwiftShader vs. Hardware GPU Caveat:** `frameTimesMs` measures synchronous JS + WebGL command submission inside `Renderer.render()`, whereas `App Loop FPS` (`20–23 FPS`) reflects Chromium's end-to-end frame pacing while SwiftShader executes CPU software rasterization (and bypasses `PostProcessor` / CSM shadows when `isSoftwareGl === true`). Mid-range discrete/integrated hardware GPUs have **not** been benchmarked inside this headless Linux container and remain **untested on hardware GPU**; 60 FPS targets apply to hardware WebGL 2 GPUs, while `auto` + adaptive resolution scale down gracefully under load.

---

## 3. 7-Scenario Performance & Stability Acceptance Gate

| Scenario | Telemetry (`p50` / `p95` / `p99` ms, App FPS) | Draw Calls / Triangles | Behavioral & Functional Checks | Result |
| --- | --- | --- | --- | --- |
| 1. Stationary across presets (`low`, `medium`, `high`, `ultra`, `auto`) | `4.5–10.3` / `10.3–61.8` / `10.3–61.8 ms`, `20–23 FPS` | `158–167` / `43,890–46,774` | `motionBlurEnabled === false` and `dofEnabled === false` across all presets; `auto` selects `0.80×` under SwiftShader. | Pass |
| 2. Fast driving across chunks/districts | `17.7` / `17.7` / `17.7 ms`, `21 FPS` | `229` / `45,302` | Chunk LOD breakdown: `2 near`, `2 mid`, `4 far`, `0 hidden`; all `far` chunks show `farGroup` impostors with `midGroup` hidden (`farImpostorOk: true`). | Pass |
| 3. Dense pedestrian area (`-24, 0, -42`) | `6.5` / `6.5` / `6.5 ms`, `21 FPS` | `173` / `46,202` | `18` pedestrians active with distance simulation LOD (`near: 1`, `mid: 13`, `far: 4`, `skippedUpdates: 1,129`) and explicit camera frustum + detail culling. | Pass |
| 4. Active police chase (`wanted >= 3`) | `7.4` / `36.6` / `36.6 ms`, `21 FPS` | `162` / `46,004` | `wantedLevel: 3`, `3` active pursuing police units, `3` active HUD wanted stars, zero AI/HUD stutter. | Pass |
| 5. Mission start & completion flow | `7.4` / `36.6` / `36.6 ms`, `21 FPS` | `162` / `46,004` | Brief modal shown (`briefVisible: true`), mission active (`missionActiveDuringRun: true`) with live minimap checkpoint drawing, completion modal shown (`completeVisible: true`), `Escape` dismiss clean. | Pass |
| 6. Lifecycle, `F3`, Interior, & `WEBGL_lose_context` | `8.1` / `36.6` / `36.6 ms`, `21 FPS` | `162` / `46,004` | `Escape` pause/resume verified; `F3` toggles both `#fps-counter` and dev `Stats.js` panel; `resize` (`1.778` aspect); `blur` clears held keys + pauses; `interior.club-afterglow` enter/exit clean; `loseContext()` shows `#context-recovery-screen` & `restoreContext()` recovers cleanly. | Pass |
| 7. Extended Soak Test (4-quadrant warmup + 10× interior enter/exit + chunk traversal + combat FX + pause/resume) | Start `7.4/503.4/615.8 ms` → Mid/End `7.4/49.8/615.8 ms`, `21 FPS` | Start `58/27,772` → Mid/End `146/44,666` | Start `185` geom / `22` tex / `63.86 MB` → Mid `186` geom / `22` tex / `62.26 MB` → End `186` geom / `22` tex / `63.22 MB` (**Deltas:** `+1` geometry, `0` textures, `-0.64 MB` JS heap). No sustained GPU or heap leak. | Pass |

---

## 4. Web Worker Pathfinding Benchmark (Real Chrome)

Measured inside `HeadlessChrome/155.0.8059.12` comparing synchronous A* against an inline Web Worker (`postMessage` round-trip) on both the live pedestrian navigation graph (`SIDEWALK_GRAPH`, 23 nodes) and a synthetic 20×20 grid (400 nodes):

| Graph Size | Sync A* Avg / Median / p95 | Web Worker `postMessage` Avg / Median / p95 | Winner & Decision |
| --- | --- | --- | --- |
| `SIDEWALK_GRAPH` (23 nodes, 200 / 100 iters) | `0.0175 ms` / `0.0000 ms` / `0.1000 ms` | `0.1060 ms` / `0.1000 ms` / `0.3000 ms` | **Sync (~6.1× faster)** — keep pathfinding synchronous |
| Synthetic Grid (400 nodes, 60 / 60 iters) | `0.5733 ms` / `0.4000 ms` / `1.0000 ms` | `0.6967 ms` / `0.6000 ms` / `1.7000 ms` | **Sync (~1.2× faster)** — transfer/scheduling cost exceeds compute |

**Decision:** Keep pedestrian/road pathfinding synchronous on preallocated scratch structures; offloading small/medium graphs to a Web Worker incurs structured-clone and message-queue latency greater than the path calculation itself.

---

## 5. Profiling Findings, Optimizations & Bundle Hygiene

- **Automated Unit, Contract & Golden-Scenario Suite (`npm test`):** `51 / 51` passing (including HUD 12-node damage-number pool, `WorldBuilder` chunk `farGroup` impostors, `makeVehicleLOD` 3-tier LODs, `InteriorManager` GPU disposal, zero-alloc AI/pooled FX loops, Section 14.1–14.5 system-interaction contracts, centralized `SaveManager` storage verification, and 5 deterministic golden scenarios).
- **Production Bundle Hygiene (`npm run build`):** `116` Vite modules built cleanly; `stats.js`, `MovementDebugOverlay`, and `AIDebugOverlay` are gated behind `import.meta.env.DEV` and excluded from production bundles.
- **Fixed During Gate:** Resolved a `TypeError` in `src/ui/Minimap.js` where active mission checkpoint drawing read `missionState.state.checkpoints` instead of the passed `checkpoints` array / `missionState.objectives`, and fixed `WorldStreamer` chunk `lodLevel` initialization so distant chunks hide `midGroup` and display `farGroup` impostors on startup and re-entry.
- **Optimization Architecture:**
  - `WorldStreamer` + `WorldBuilder`: 3-tier chunk LOD (`nearGroup` detail props, `midGroup` buildings, `farGroup` merged-block impostors) with `InstancedMesh` bounding-sphere recomputation.
  - `CharacterController.makeVehicleLOD`: 3-tier `THREE.LOD` (`0m` full mesh, `45m` 2-box chassis+cabin, `95m` unlit 1-box impostor).
  - `GameApp` + `PedestrianAI` + `TrafficAISystem` + `PoliceController`: explicit per-instance camera frustum & distance-LOD culling on dynamic `InstancedMesh`es (`ZERO_MAT4` hiding), pooled particles/muzzle flashes/bullet decals/ragdolls/damage numbers, and preallocated scratch vectors/matrices in hot update loops.
- **Open Items:** Hardware GPU profiling on mid-range desktop and mobile devices remains pending (this container only provides SwiftShader software GL); re-running the live Chromium Playwright smoke/soak gate after the Section 14–19 integration refactor also remains pending (Playwright is not installed in this container); mastered audio stems remain tracked as `PENDING` in `ASSET_LICENSES.md`.
