# Solara Bay: Afterglow — Performance & QA Gate Report

**Build Hash:** `sb-afterglow-v6-0.1.0`  
**Captured At:** `2026-12-11T09:42:24Z – 09:42:31Z`

---

## 1. Measurement Environment

| Metric | Measured Value |
| --- | --- |
| Browser | `HeadlessChrome/155.0.8059.12` (Chrome) |
| OS / Platform | `Linux` (`x86_64`), `4` CPU cores |
| GPU / Driver | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` |
| Software GL Detected | `true` (`isSoftwareGl: true`) |
| Desktop Viewport | `1280 × 720` (`devicePixelRatio: 1`, `cappedDpr: 1`) |
| Mobile Viewport | `375 × 812` (Portrait touch-controls check) |
| Save Schema Version | `2` |
| Runtime Console / Page Errors | `0` (`errors: []`, `recentErrors: []`) |

---

## 2. Measured Frame-Time & Render Telemetry

All figures below were exported directly via `window.__solaraSettings.exportDiagnostics()` during live Playwright runs on the development build (`http://localhost:3000/?autostart=1`) under SwiftShader software rasterization:

| Quality Preset | Internal Scale / Effective DPR | Median (p50) | p95 | p99 | Avg Frame Rate (Telemetry) | 1% Low FPS | App Loop FPS | Draw Calls | Triangles | Geometries / Textures | JS Heap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ultra` | `1.00` (`1.00×`) | `5.90 ms` | `28.40 ms` | `65.00 ms` | `95 FPS` | `15 FPS` | `21 FPS` | `138` | `45,858` | `148` / `12` | `61.04 MB` |
| `low` | `0.80` (`0.80×`) | `5.90 ms` | `28.40 ms` | `65.00 ms` | `100 FPS` | `15 FPS` | `21 FPS` | `128` | `42,962` | `148` / `12` | `61.04 MB` |
| `auto` (Software GL fallback) | `0.80` (`0.80×`) | `5.90 ms` | `28.40 ms` | `65.00 ms` | `100 FPS` | `15 FPS` | `21 FPS` | `128` | `42,962` | `148` / `12` | `61.04 MB` |

> **Note on Telemetry vs. Loop FPS:** `frameTimesMs` records synchronous JS/WebGL command submission time inside `Renderer.render()`, whereas `fps` (`21 FPS`) reflects overall Chromium frame pacing while SwiftShader executes software rasterization on CPU. Dedicated hardware GPU benchmarks have not yet been captured in this headless Linux environment and are marked **untested on discrete GPU**.

---

## 3. Gate Verification Checklist

- **Automated Unit Suite (`npm test`):** `37 / 37` passing (`AudioManager` 8 buses, reverb zones, dynamic music, autoplay gesture gating; `SubtitleOverlay`; `WorldBuilder` 3-tier `THREE.LOD` landmarks & 5 footstep surfaces; `Minimap` zoom & `MapSystem` 7 districts + GPS route; `SettingsSystem` presets & diagnostics export; `SaveManager` v2 `armor`/`audioMix` persistence; `PerformanceTelemetry` & `Renderer.updateAdaptiveResolution`).
- **Production Bundle & Strip Verification (`npm run build`):** Built cleanly with Vite; verified zero dev-only debug overlays (`AIDebugOverlay`, `MovementDebugOverlay`, `AI DEBUG [F5]`) in `dist/assets/*.js`.
- **Desktop Gameplay & Modals (`1280 × 720`):** Verified HUD updates (`$2,450`, `100%` vitals, `0%` armor, district readout, `1.5×` minimap zoom, vehicle readout, subtitle overlay), `Escape` pause flow, interactive City Map GPS route placement, Quality Preset switching, and JSON diagnostics export with `0` console/page errors.
- **Mobile Responsive & Touch Controls (`375 × 812`):** Visually inspected portrait HUD with `touchControlsMode = 'on'` (`102×102` virtual joystick + 7 touch action buttons + lifted interaction prompt & subtitle box + relocated speedometer/heat readout below minimap) with zero overlapping elements.

---

## 4. Known Bottlenecks & Open Items

1. **Headless Software GL Pacing:** Under SwiftShader CPU rasterization, composite loop pacing sits around `~21 FPS` (`p99 = 65 ms` during preset shader/shadow state transitions), even with `auto` safely dropping to `low` (`0.80×` render scale, `128` draw calls). Hardware GPU verification on mid-range desktop and mobile devices remains pending outside the headless container.
2. **Audio Stems:** Procedural Web Audio synthesis covers all 8 buses, reverb zones, and dynamic music; recorded voice-over and mastered audio stems remain tracked as `PENDING` in `ASSET_LICENSES.md`.
