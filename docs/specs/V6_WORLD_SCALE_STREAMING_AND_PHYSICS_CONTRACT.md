# V6 World Scale, Streaming and Physics Contract

## 1. Goal

The planned seven-district city must remain stable as the player travels far from the initial origin. Browser rendering uses finite-precision numbers; large world coordinates, unbounded active entities and stale async loads can cause jitter, memory leaks or visible pop-in. V6 makes scale and lifecycle explicit before the city is expanded.

## 2. Coordinate model

- Persistent world identity uses stable district/chunk IDs and double-precision logical coordinates (or an equivalent high-range representation in the domain layer).
- Rendering and local physics use coordinates near a moving local origin.
- Origin rebasing updates every registered transform owner atomically: player, camera, vehicles, NPCs, particles that remain active, physics proxies, audio emitters and navigation debug geometry.
- Persistent save data stores logical positions and stable IDs, never raw Three.js world transforms.
- Rebase only at controlled simulation boundaries; do not shift halfway through a physics step or while a mission/vehicle transaction is being committed.
- Keep a clear coordinate conversion API. Directly subtracting an origin in random modules is forbidden.

## 3. Chunk lifecycle

Every district chunk follows a validated lifecycle:

`Unloaded → Requested → Loading → Validating → Ready → Active ↔ Dormant → Disposing → Unloaded`.

Failure may transition to `FailedRecoverable`, from which retry/backoff or a visible safe fallback is possible. Each request carries a monotonically increasing generation token. When a chunk is no longer needed, cancel fetch/decode work where possible; any late result must be discarded and its resources disposed.

A chunk record contains:

- stable `chunkId`, district ID, build/content version and source manifest;
- world bounds and neighbour references;
- required and optional asset dependencies;
- collision, navigation, spawn and mission-critical data references;
- active/dormant entity policy;
- memory estimate and measured memory cost;
- unload eligibility and persistence rules.

## 4. Streaming rings and simulation tiers

Define configurable rings around the player, measured in chunk distance and estimated cost rather than only fixed radius:

- **Near:** full collision, active player/vehicle physics, mission-critical AI, high animation/audio detail.
- **Middle:** simplified collision where necessary, reduced-frequency AI, simplified animation, no unnecessary per-frame updates.
- **Far:** static LOD/impostors, low-cost ambient simulation or deterministic schedule advancement; no full physics.
- **Unloaded:** no scene objects or GPU allocations. Persistent state remains in the save/domain model only where needed.

Mission-critical actors and destinations can request a temporary residency lease. Leases must have timeouts and be released on success, failure, cancel or mission cleanup. Avoid pinning entire districts unintentionally.

## 5. Navigation and roads

- Road graph nodes/edges have stable IDs, lane direction, width, speed class, turn restrictions and connectivity validation.
- Every driveable road segment must connect to the intended graph or be explicitly decorative.
- Pedestrian navigation must define sidewalks, crossings, restricted areas and off-mesh transitions.
- Navigation queries must tolerate chunk boundaries; neighbours should be loadable without a visible hard cut.
- AI agents need stuck detection, bounded recovery attempts, safe despawn/respawn rules and mission-critical protection.
- Validate that each authored mission route has a reachable path for its required vehicle/movement class.

## 6. Physics and collision

- Fixed simulation timestep with bounded catch-up; rendering interpolation is separate.
- Define collision layers and masks for player, vehicles, pedestrians, traffic, props, mission triggers and environment.
- Static world collision uses simplified proxies; visual meshes are not the default physics collider.
- Vehicle handling exposes testable parameters: mass class, acceleration, braking, steering response, traction, suspension approximation and damage state.
- Surface material and weather may affect grip only within tested bounded ranges. Avoid hidden random grip changes.
- Ensure the player cannot be trapped indefinitely between dynamic actors, walls or vehicle wrecks. Provide safe unstuck/recovery behavior that does not exploit mission rewards.
- Every physics body, constraint, query object and broadphase resource has an owner and disposal path.

## 7. Chunk memory and GPU resource ownership

Track geometry, materials, textures, shadow maps, render targets, audio buffers, animation mixers, event subscriptions and physics resources. Reference-count or otherwise prove shared-resource ownership. A chunk unload must dispose only resources it owns and must not destroy shared assets still referenced elsewhere.

Repeated traversal test: enter/leave the same chunk at least 20 times under a fixed scenario; entity counts, GPU resource estimates and JS heap must stabilize within the agreed tolerance. A single rising heap sample is not proof of a leak; use repeated traces and browser tooling.

## 8. Failure handling

- If a required asset fails, use a compatible fallback and show a non-blocking notice where appropriate.
- If a mission destination chunk cannot load, retain a safe objective state and offer retry/abandon; do not silently complete the mission.
- If collision/nav data is invalid, mark the chunk unavailable in development and fail the content build. In release, fail safely rather than letting the player fall through the world.
- If streaming is slower than the player, use a tested loading boundary, road closure, transition tunnel or temporary low-detail proxy.

## 9. Acceptance tests

- Traverse district boundaries on foot and in a fast vehicle without transform jitter or one-frame origin mismatch.
- Trigger multiple overlapping chunk loads, then reverse direction; stale results must not reappear.
- Cancel and retry a chunk while the tab is hidden/resumed.
- Run mission routes across at least two chunk boundaries.
- Confirm road/pedestrian graph connectivity for every release chunk.
- Repeat chunk entry/exit 20 times; resource totals settle and shared assets remain valid.
- Teleport via developer tools across far coordinates; origin conversion preserves relative positions within tolerance.
- Simulate missing collision/nav/visual assets and confirm visible safe recovery.
