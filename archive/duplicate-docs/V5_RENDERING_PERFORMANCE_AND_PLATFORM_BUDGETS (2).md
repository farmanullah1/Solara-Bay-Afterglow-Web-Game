# V5 Rendering, Performance and Platform Budgets

## 1. Goal

“Runs smoothly” must become a measured target. Performance depends on browser, OS, drivers, GPU, CPU, resolution, thermals and background workload. No universal FPS guarantee is valid without actual tests.

## 2. Supported release target

**Primary target:** desktop browsers with WebGL 2, keyboard/mouse and gamepad support. 1920×1080 is the baseline display target. High-DPI and ultrawide are supported through responsive viewport/HUD rules, then verified on actual devices.

**Secondary targets:** other desktop browsers after they pass the compatibility matrix. Mobile browsers are experimental until touch controls, thermal throttling, memory, browser lifecycle and GPU performance are measured. WebGPU may be evaluated as an optional future renderer, but WebGL 2 remains the compatibility baseline unless a deliberate engine migration is approved.

## 3. Reference test profiles

These are proposed QA classes, not statements about any user's hardware:

| Profile | Illustrative test class | Resolution / preset | Target |
|---|---|---|---|
| Low | Older 4-core desktop CPU, 8 GB RAM, entry-level/integrated GPU that supports WebGL 2 | 1280×720 / Low | Stable 30 FPS class with no repeated severe stalls |
| Mid | 6-core desktop CPU, 16 GB RAM, mainstream discrete GPU | 1920×1080 / Medium or High | Stable 60 FPS class in the representative district slice |
| High | Modern 8-core desktop CPU, 32 GB RAM, modern discrete GPU | 2560×1440 / High | 60 FPS target with higher visual quality |

Record the exact hardware, OS, browser, driver and power mode on each run. Do not infer results from a GPU name alone.

## 4. Initial performance acceptance targets

The following are provisional gates for the representative vertical slice and must be tuned after the first real performance capture:

- Mid profile: p95 frame time near or below 16.7 ms during normal traversal; p99 below 33.3 ms except documented one-off loading events.
- Low profile: p95 frame time near or below 33.3 ms at 720p Low; controls remain responsive during streaming.
- No repeated shader compilation hitch in the middle of a mission.
- No sustained input delay or runaway frame-time growth after a 30–60 minute soak.
- No continuous memory growth after repeatedly entering/exiting a district chunk.
- Loading, saving, mission transitions and texture uploads must be instrumented separately from steady-state gameplay.

These are test goals, not claims that the current prototype meets them.

## 5. Required measurements

Capture at minimum:

- Average FPS and p50/p95/p99 frame time.
- 1% low where the sample methodology is valid.
- Main-thread CPU time, long tasks and simulation tick cost.
- GPU frame time where tooling exposes it.
- Draw calls, visible triangles, shader/material switches and shadow casters.
- Texture dimensions/format and estimated GPU memory.
- Geometry buffer counts and chunk count.
- Asset transfer/decode time and first-interactive time.
- JavaScript heap trend where available, not as a substitute for GPU memory.
- Context-loss events, asset failures and console errors.

Every capture must record build ID, scene, camera position/route, weather/time, entity density, graphics preset, resolution and hardware/browser environment.

## 6. Rendering strategy

- Instancing/batching for repeated static and simple animated props.
- LOD and impostors for distant buildings, trees and crowds.
- Frustum and occlusion culling where measured benefit exceeds CPU cost.
- Chunk streaming with bounded concurrency, cancellation and disposal.
- Texture atlases/arrays where appropriate; avoid many tiny textures/materials.
- Shadow distance, cascade count and resolution vary by quality preset.
- Dynamic resolution is smoothed and clamped; never oscillates rapidly.
- Post-processing is optional and quality-scalable.
- Shader variants are warmed before high-intensity gameplay where feasible.
- Reduced-motion and low-quality modes must preserve game readability.

## 7. Asset budgets

Every asset type needs explicit budgets for file size, dimensions, triangles, materials, bones, clips and LODs. Use the asset production bible as the baseline and create measured budgets from the first real production character, vehicle and district chunk.

No asset should be accepted solely because it imports. Validate scale, orientation, pivot, collision proxy, material count, skeleton compatibility, texture memory, animation cost and visual readability at gameplay distance.

## 8. Graceful degradation

The game should automatically or manually degrade in this order before sacrificing input responsiveness:

1. Disable expensive post-processing.
2. Reduce shadow quality/distance.
3. Reduce reflections and water quality.
4. Reduce distant crowd/traffic density within game design limits.
5. Reduce render resolution within readability constraints.
6. Use simplified LOD/materials.

Do not silently reduce mission-critical simulation, physics collision or objective logic to preserve a frame-rate number. If the device cannot support the minimum, show a clear compatibility message and offer safe settings.

## 9. Browser/runtime matrix

Test at least one current stable version from each browser family chosen for support (Chromium-based, Firefox, Safari/WebKit if supported) on the actual target operating systems. Verify WebGL 2, audio unlock, keyboard, pointer lock, gamepad, fullscreen, resize/DPR, hidden-tab pause/resume, storage quota, context loss/recovery, asset caching and production hosting path.

A browser family is not “supported” until the tests pass. Label untested combinations as unverified.

## 10. Acceptance tests

- Capture repeatable performance traces for the same seeded route.
- Compare p95/p99 frame time before and after optimization.
- Enter and leave a chunk repeatedly; memory must settle rather than grow without bound.
- Force a chunk download/decode failure; the game remains recoverable.
- Force WebGL context loss where tooling permits; show a recovery path or safe exit.
- Change DPR, fullscreen and window size while playing; HUD and input remain correct.
- Run Low/Medium/High presets and confirm no gameplay rule changes between presets.
