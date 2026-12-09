# V6 Runtime State and Failure Recovery Contract

## 1. Why this matters

A browser game does not control all permissions or lifecycle events. Pointer lock, audio playback, fullscreen, persistent storage and WebGL can fail or be revoked. The runtime must always know whether the player is in a menu, active game, pause, cutscene, loading, recoverable fault or safe exit state.

## 2. Authoritative state machine

Required top-level states:

- `BOOT`: parse config, verify runtime and capability checks.
- `MAIN_MENU`: no world simulation; UI/gamepad navigation available.
- `LOADING`: cancelable load transaction with progress and fallback.
- `PLAYING`: simulation and player input active.
- `PAUSED`: simulation frozen; pause UI owns navigation input.
- `CUTSCENE`: controlled camera/animation/audio with skip policy; simulation rules explicit.
- `MISSION_TRANSITION`: commit outcome/reward once, then load next state.
- `RECOVERABLE_ERROR`: visible error with retry, return-to-menu or safe exit.
- `GRAPHICS_LOST`: stop render-dependent work and attempt renderer recovery where supported.
- `SAFE_EXIT`: stop loops/listeners, commit only confirmed saves, release resources.

Substates such as photo mode, map, phone or inventory must declare which top-level state they belong to and which simulation/input domains they pause.

## 3. Transition contract

Every transition defines:

1. Trigger and allowed source states.
2. Input ownership before/during/after transition.
3. Simulation clock behavior and timer policy.
4. Audio bus behavior (duck, pause, continue or stop).
5. Camera and animation ownership.
6. Save/transaction boundary.
7. Loading cancellation and cleanup.
8. Error fallback and return path.
9. Localization keys and accessible announcement.
10. Automated transition test ID.

Transition guards prevent duplicate submit, double reward, entering a vehicle during a cutscene, pausing during a save promotion or restarting a disposed mission.

## 4. Browser lifecycle events

Handle `visibilitychange`, `pagehide`, `pageshow`, `resize`, DPR changes, pointer-lock changes, fullscreen changes, gamepad connection/disconnection, audio context suspension and WebGL context lost/restored events. These handlers must route through a single lifecycle coordinator rather than each system adding unrelated global listeners.

When the tab becomes hidden:

- pause or safely suspend simulation according to a documented rule;
- clear accumulated render delta so resume does not cause a huge catch-up;
- release transient input state (e.g., held acceleration/fire) to prevent stuck controls;
- pause/duck nonessential audio;
- preserve pending committed save state; never assume an async save completed merely because `pagehide` fired.

## 5. Permission and capability UX

- Pointer lock is requested only after a clear user gesture and can be denied; show a non-pointer-lock camera fallback.
- Audio starts/resumes only after an allowed user gesture; the game must remain playable while muted.
- Fullscreen is optional and can be exited externally; layout must recover.
- Persistent storage may be unavailable or quota-limited; communicate the current save protection level.
- WebGL context recovery is best effort. If restoration fails, offer reload/safe exit and explain save status; do not claim unsaved progress was preserved.
- WebGL2 unavailable: show a readable compatibility screen and the minimum browser/GPU requirements, not a blank canvas.

## 6. Mission and player recovery invariants

- Every mission has a valid start, active, success, failure, cancel and retry/abandon state where applicable.
- No mission transition may leave the player with locked controls or an invisible objective.
- Death/arrest/vehicle destruction must resolve mission state by an authored rule, not by accidental object deletion.
- A recoverable fault cannot grant mission rewards twice.
- Respawn points must be safe, reachable and outside immediate collision or police spawn overlap.
- If a player becomes trapped, provide an approved recovery action with consequences defined by the game design.

## 7. UI and input focus ownership

Exactly one active owner receives primary navigation input at a time. A modal dialog captures focus and has a documented escape/cancel path. The game canvas must not continue consuming keyboard shortcuts while a text input is focused. Pause/menu focus must remain visible and keyboard/gamepad reachable.

## 8. Acceptance tests

- Deny pointer lock; camera remains usable.
- Block audio autoplay; game starts muted and resumes after a user gesture.
- Deny fullscreen; HUD remains correctly laid out.
- Deny storage or simulate quota exhaustion; old save remains visible and warning is clear.
- Hide/resume the tab while driving; vehicle does not continue accelerating from stale input.
- Lose and restore WebGL context; either recover correctly or reach a safe, informative exit.
- Disconnect controller during a menu and during gameplay; keyboard/mouse fallback works.
- Trigger pause, cutscene skip, mission success and save commit in rapid succession; no duplicate transition/reward.
