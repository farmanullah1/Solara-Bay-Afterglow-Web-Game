# Production Runtime, Asset Pipeline, Platform and Release Specification — V4

## 1. Product target and support declaration

Initial release target: single-player, desktop-first browser game, local-first saves, no required account, no always-online check, no ad or analytics SDK, no payment system. The initial supported browser/device matrix must be written from actual tests; do not infer broad compatibility from using WebGL 2. Declare support tiers by browser/OS/GPU and tested resolution. Mobile/tablet may be unsupported or menu-only until real touch gameplay is tested.

## 2. Runtime state and lifecycle

Implement explicit application states: boot, asset manifest validation, loading, title, save selection, gameplay, pause, service UI, mission result, recoverable error, fatal error and shutdown. Define allowed transitions and who owns input, audio, simulation tick, save flush and pointer lock in each state. On browser visibility loss, pause world time or use a controlled pause policy; never advance timers by a huge delta when the tab resumes. Release input and audio resources correctly when the page hides or unloads.

## 3. Asset production contract

### 3.1 Source-to-runtime handoff

Each production asset requires: source project file; runtime export; stable asset ID; owner/creator; license/provenance; unit scale; axis convention; origin/pivot; material/texture slots; LODs; collision proxy; animation/rig references; expected screen size; memory estimate; import settings; preview; validation state; and known limitations.

### 3.2 3D conventions

Choose one world scale (recommended: one world unit equals one metre) and one coordinate convention before authoring content. Define forward/up axes per DCC exporter and convert once in the pipeline. Apply transforms; avoid negative-scale rigs; name meshes, materials, bones, collision proxies and LODs predictably. Keep collision meshes simpler than render meshes. Separate moving parts such as wheels, doors, steering, propellers and rotors. Avoid excessive material slots and transparent surfaces.

### 3.3 Texture/material conventions

Document colour space per texture role: base colour/emissive vs normal/roughness/metallic/AO. Set maximum texture dimensions by asset class and quality tier. Use atlases only when they help batching and do not create unacceptable resolution loss. Compress textures to browser-supported GPU formats only after compatibility tests; keep fallback formats. Define normal map orientation, mipmaps, alpha mode, anisotropy limits and texture streaming. Never assume that a visually correct source file will be fast in WebGL.

### 3.4 Geometry and animation conventions

Use measured LOD thresholds, consistent silhouettes and simplified distant rig/animation. Define skeleton root, bone naming, rest pose, bind pose, clip naming, loop behaviour, root motion policy and animation event metadata. Validate clip duration, missing tracks, scale and bounds. Share rigs where useful; avoid impossible one-rig-for-every-body-shape shortcuts. Crowd animation can use reduced clips and phase offsets.

### 3.5 Import gates

A production asset passes only when it opens, imports, renders in a test scene, has correct scale/orientation, has a collision test where applicable, has working animation if applicable, has an LOD test, passes memory checks, is included in a runtime build and has valid license metadata. A prompt or reference image is not a runtime asset.

## 4. World streaming and memory ownership

Every streamed resource must have an owner and disposal rule. On chunk unload, release geometries, materials, textures, render targets, audio buffers, animation mixers, event subscriptions, timers and object references. Coalesce duplicate requests, prioritize mission-critical assets, cancel stale requests and show recoverable errors. Define separate memory budgets for CPU JS heap, GPU estimates and persistent browser storage. Verify no monotonic growth in a 30–60 minute soak test.

## 5. Rendering quality tiers

Create at least Low, Medium and High presets plus a safe fallback. Settings may include render resolution scale, shadow quality/distance, reflection method/resolution, ambient occlusion, vegetation density, particle count, post-processing, traffic/NPC density and view distance. Preserve essential gameplay visibility and control responsiveness at every preset. Provide auto mode with bounded changes and a manual override. Do not force a specific expensive effect such as ray tracing; select techniques proven on browser/WebGL targets.

## 6. Provisional performance targets

These are planning goals, not verified promises:

- Minimum reference tier: stable 30 FPS target in the defined worst-case gameplay scene.
- Recommended reference tier: stable 60 FPS target in the same scene.
- High-end tier: explore 90/120+ FPS only after input/simulation/render timing is decoupled and tested.
- Record p50/p95/p99 frame time; 1% lows where tool quality supports them; CPU and GPU bottleneck estimates; draw calls; triangles; shader compile stalls; texture memory; active entities; chunk load time; long tasks; and garbage collection pauses.
- Test boot, dense market, high-speed driving, rain/night, water, pursuit, combat, mission restart, chunk transition and long soak.

A nominal 60 FPS target uses a 16.67 ms frame budget. Do not treat a single average-FPS reading as proof of smoothness. Use browser performance tools and GPU profiling where available; explain any metric that cannot be collected.

## 7. Browser compatibility and feature detection

Feature-detect WebGL 2, pointer lock, fullscreen, gamepad, vibration, IndexedDB, service worker, audio output and storage quota. Provide a clear fallback or unsupported message. Handle device-pixel-ratio changes, browser zoom, fullscreen exit, lost WebGL context, storage denial, private browsing limitations and browser updates. Use no browser API without checking availability. Maintain a tested matrix rather than assuming all Chromium-family browsers behave identically.

## 8. Storage and data integrity

Use a versioned save schema with validation and migrations. Keep saves separate from caches. Use IndexedDB for structured, larger saves once implemented; localStorage may remain for small settings only. Use atomic/recoverable writes, rotating backups, last-known-good copy, explicit export/import validation and restore points. Never auto-import, overwrite or delete data without clear consent. Test storage quota exhaustion and interrupted writes. Save world seed, stable owned entity IDs, progress, options, accessibility and control mappings.

## 9. Security and supply-chain rules

- Pin runtime dependencies and keep a real lockfile generated by package manager.
- Review dependencies, licenses, vulnerabilities and transitive packages before release.
- Use HTTPS for production hosting; configure CSP and safe cache headers.
- Avoid `eval`, `new Function`, unsafe HTML insertion and untrusted remote scripts.
- Validate imported saves and content; cap payload size and nested object counts.
- Do not place secrets, private signing keys or API credentials in client code.
- No external analytics or telemetry by default.
- Produce a software bill of materials or equivalent dependency inventory for release records.
- Document dependency update and emergency patch procedure.

## 10. Build and deployment

Document local development, staging, production and rollback. Build artifacts must include build ID, version, commit hash, asset manifest, dependency lock hash and supported base path. Validate production hosting paths, MIME types, compression, fallback routes, cache busting and immutable asset URLs. If a service worker is introduced, make update activation explicit and avoid serving mixed versions of JS and asset manifests. Keep user save data outside cache eviction logic.

## 11. Distribution and release UX

Deliver title/boot screens, settings, control reference, save-slot management, credits, known-issues notice, privacy/support links, graceful error states and a safe quit/refresh experience. If an installable PWA is offered, test install/uninstall, offline first-load vs repeat-load, update prompt, storage persistence and browser-specific limitations. Do not imply native-app features that the browser cannot provide.

## 12. Legal and player-facing review

Before public launch, obtain appropriate human review of trademarks/title, game content and age ratings for each target storefront/region, privacy notice, EULA/terms if applicable, music/voice/asset licenses, font licenses, dependency licenses, credits and consumer-facing feature claims. This document is not legal advice and does not certify compliance. All game content must be original or properly licensed. If user accounts, online features, purchases, UGC or telemetry are later proposed, stop and create a separate privacy/security/legal/operations plan first.

## 13. Support, incident and rollback plan

Maintain a known-issues page, reproducible bug template, build history, backup/restore instructions and rollback instructions. A user-triggered diagnostics export may include version, browser feature summary and sanitized errors; it must be previewed and explicitly exported by the player. Never transmit diagnostics automatically. Document how a bad update is rolled back without overwriting player saves. Record security/vulnerability reports and response owners before public distribution.

## 14. Release gates

A release candidate is allowed only when:

1. All launch-scope features have real implementation evidence.
2. No blocking/high severity progression, save-loss, security or crash defects remain.
3. Production build and clean lockfile install pass.
4. Tested browsers/devices and known limitations are published.
5. Save import/export/recovery and migration pass.
6. Performance targets pass on declared reference hardware.
7. Accessibility and localization checks pass for claimed support.
8. Every released asset has provenance/license status reviewed.
9. Age-rating/content and privacy/terms review is completed as applicable.
10. Deployment rollback and support process are rehearsed.
