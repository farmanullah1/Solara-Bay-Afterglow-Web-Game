# Physics Engine Evaluation — Solara Bay

## Selected Engine
- **Package**: `@dimforge/rapier3d-compat` `v0.21.0`
- **License**: `Apache-2.0` (permissive, commercial-safe, no copyleft obligations)
- **Alternative Evaluated**: `cannon-es` `v0.20.0` (`MIT`, `~774 KB` unpacked pure JS)

## Evaluation Criteria
1. **License**: Both `@dimforge/rapier3d-compat` (`Apache-2.0`) and `cannon-es` (`MIT`) are permissive and compatible with web distribution.
2. **Worker Behavior & Bundling**:
   - `@dimforge/rapier3d` relies on raw `.wasm` ESM imports requiring extra bundler plugins and special Node flags.
   - `@dimforge/rapier3d-compat` embeds the WASM module cleanly in JS, initializes asynchronously via `await RAPIER.init()`, works inside Dedicated Web Workers without `SharedArrayBuffer` or `COOP`/`COEP` headers, and executes identically in Node 22 tests.
   - For Solara Bay's 60 Hz fixed step, running Rapier directly on the main simulation thread avoids pose-buffer transfer latency while remaining worker-compatible.
3. **Browser Support**:
   - Uses WebAssembly 1.0 MVP (`wasmMvpRequired: true`, no SIMD or SharedArrayBuffer threads required), supported on Chrome/Edge, Firefox, Safari 15+, and modern mobile WebViews.
4. **Measured Cost (Benchmark in local Node 22 + V8 WASM)**:
   - Cold WASM init: **195.97 ms** (done once during async loading screen).
   - Step latency (80 static buildings, 24 dynamic props, capsule `KinematicCharacterController`, 4 raycasts/step): **0.5262 ms/step** (~3.16% of a 16.67 ms 60 Hz frame budget).
   - Justified adoption: provides genuine continuous capsule sweeping, collision bitmask filtering, multi-ray ground/suspension/bullet queries, and articulated ragdoll rigid bodies at <0.6 ms/frame.

## Determinism Scope
- Fixed seeds (`SIM_SEEDS`) drive traffic, pedestrian, prop, and mission/encounter spawns.
- Physics and PRNG outputs are deterministic **within the same build and seed on the same device class**; bit-identical results across divergent CPU/GPU/WASM implementations are not promised.
