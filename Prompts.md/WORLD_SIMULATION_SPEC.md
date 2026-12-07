# World Simulation and Interaction Specification

## 1. Simulation layers

Use different simulation fidelity levels. Do not run a full city simulation for every entity.

- **Near/player bubble:** full movement, collision, animation, perception, avoidance, combat and interaction for relevant actors.
- **District bubble:** simplified traffic routes, NPC schedule transitions, business state, faction presence and event summaries.
- **Distant world:** deterministic schedule/state data only. No per-frame animation, physics or pathfinding.
- **Persistent records:** player-owned vehicles, mission actors, businesses, story-critical props and authored world changes are stored independently of active scene objects.

## 2. Time and schedule model

Use a game-world clock distinct from browser wall time. Define minutes per real minute, time pause rules, mission-time overrides and save/load restoration. Each schedule is a data asset with weekday/daypart, role, anchor locations, travel windows and fallback behaviour. Mission scripts may temporarily override schedule but must restore or intentionally update it on completion.

The game must not advance mission timers while paused, suspended or while a blocking asset load stalls the simulation. Timers use simulation time, not raw frame delta.

## 3. NPC state model

Suggested explicit states: `idle`, `commuting`, `working`, `socializing`, `shopping`, `walking`, `driving`, `investigating`, `fleeing`, `calling_for_help`, `hiding`, `hostile`, `injured`, `mission_controlled`, `despawning`, `recovering`. State transitions are event-driven and bounded. Each agent has a role, schedule, home/work/leisure anchors, movement profile, perception profile, voice set, affiliation, persistence level and simulation LOD policy.

Mission-critical actors are reserved and excluded from ambient population culling. If a mission actor is missing or stuck, use a documented recovery path and notify the mission state machine.

## 4. Traffic and road graph

Every drivable road segment requires a stable ID, direction, lane metadata, speed profile, intersection links, turn restrictions and supported vehicle classes. Intersections require priority rules and traffic signal phases. Add route validation for unreachable districts, one-way traps, disconnected road islands and emergency/service access. Traffic must handle lane closure, blocked roads, despawn distance, collision recovery and spawn fairness. Never spawn a vehicle in the player's immediate visible space.

Pedestrian navigation uses sidewalks/crossings, accessible paths and safe separation from vehicle lanes. Crowd density is a tunable budget and can be reduced independently of mission actor quality.

## 5. Witness and police information model

Crime events generate evidence with location, timestamp, visibility, description confidence and report state. Witnesses have line-of-sight and hearing limits; information may be incomplete or delayed. Police operate from the latest known evidence, not direct player coordinates. Search areas should be explainable and decaying. Police spawning uses off-camera, road-valid spawn points within a bounded response radius.

## 6. World event lifecycle

Every random encounter or ambient event needs: eligibility rules, district/time/weather tags, cooldown, concurrency cap, required actors/props, activation radius, success/failure/expiry, reward, cleanup and save behaviour. Avoid spawning multiple copies of the same encounter. Story missions take priority over ambient events. Encounters must not block the only road or door needed by the player.

## 7. Interactable objects

Use a common interaction contract: stable ID; interaction type; range; line-of-sight requirement; input hint; priority; conditions; action; animation/audio feedback; cooldown; persistence; cancellation; and error response. Interaction selection should be deterministic when several targets overlap. Support keyboard, mouse and controller prompts. Never have world interactions depend on reading UI text.

## 8. Destruction and damage

Use authored damage states for selected objects only. Every destructible prop requires intact/damaged/destroyed variants or a validated procedural state, collision update, debris budget, sound, cleanup timer, persistence rule and mission safety review. Do not promise city-wide physics destruction. Mission-critical buildings and route supports cannot be destroyed in a way that blocks progression.

## 9. Water and terrain interactions

Specify shoreline collision, boat spawn/recovery, water depth, swimming zones, drowning recovery, docks, ramps, bridge clearance and water navigation. Boat controls differ from land vehicles. Aircraft only ship if flight controls, takeoff/landing areas, collision, camera and performance are verified. If flight cannot be made robust at city scale, defer aircraft rather than shipping broken flight.

## 10. City ambience and services

Each district has ambient sound layers, light profile, traffic mix, NPC roles, weather response, emergency access and service availability. Time-of-day changes business availability, pedestrian density and traffic pattern without making required missions impossible.

## 11. Determinism and bug reproduction

Provide deterministic random seeds for world generation, traffic tests and encounter tests. A bug report should be reproducible from build ID, seed, save snapshot (with consent), scenario name and steps. Do not rely on wall-clock randomness for mission-critical logic.

## 12. Performance and correctness rules

- Cap the number of full-fidelity agents and effects using measured budgets.
- Use spatial queries for perception, interaction and collision candidate selection.
- Use fixed-step simulation for physics and deterministic timers.
- Do not mutate scene graph or allocate large arrays every frame without profiling.
- Clean up all temporary objects, listeners, geometry, materials, textures and audio nodes.
- Maintain a mission-actor priority channel.
- Ensure all systems recover after tab suspension and save/load.

## 13. Required automated scenarios

1. NPC commutes between home and work across day transition.
2. NPC flees after an observable event and reports only when line of sight/hearing permits.
3. Police investigates last known location and can lose the player.
4. Traffic routes across every district and recovers from a blocked lane.
5. An ambient encounter expires and cleans every spawned entity.
6. Mission-controlled actor is not culled by crowd LOD.
7. A vehicle is parked, persisted, retrieved and impounded without duplication.
8. A world event does not block a mission gate or safehouse entrance.
9. Player swims, boards a boat and returns to a safe dock without softlock.
10. World time pauses and resumes correctly through pause, tab suspension and reload.
