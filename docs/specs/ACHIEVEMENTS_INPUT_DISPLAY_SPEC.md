# Achievements, Input Devices and Display Compatibility

## 1. Local achievements and challenge records

Add a local-only achievement/challenge layer after progression and event IDs are stable. It must not require a platform account or network connection.

- Define achievement categories: story milestones, exploration, driving mastery, activity mastery, collection, economy/property, emergency/service work and optional skill challenges.
- Each achievement has a stable ID, localized title/description, icon reference, unlock predicate, progress rule, hidden/revealed state, and reward (if any).
- Progress is updated from authoritative gameplay events, not from UI clicks or manually editable counters.
- Unlock notifications must be non-blocking, readable, accessible and suppressible.
- Mission replay, save import and duplicate events must not grant the same unique reward twice.
- Keep separate lifetime records and current-save records where useful; explain the difference.
- Do not add online leaderboards, social comparison or telemetry to the local-first release.

## 2. Input device support

### Keyboard and mouse
- Rebind all gameplay and menu actions.
- Support multiple bindings only when conflict resolution is clear.
- Detect reserved browser shortcuts and never promise that the page can override them.
- Prevent stuck movement after focus loss, pointer-lock exit or key-up events missed during tab suspension.
- Support mouse sensitivity, aim sensitivity, invert axes and optional smoothing.

### Game controllers
- Detect connection/disconnection and active device changes.
- Show a correct prompt set for the currently active device.
- Support configurable stick dead zones, response curve, sensitivity, inversion and vibration intensity/on/off.
- Provide a controller test screen showing axes/buttons and vibration test only where browser/device support exists.
- Do not assume every controller has the same layout or vibration support.
- Confirm that menu focus, back/cancel, pause and interaction remain consistent.

### Touch/mobile — explicit product boundary

Desktop keyboard/mouse is the first production target. Mobile and tablet must be classified as `not supported`, `menus only`, or `playable` for each tested device tier. Do not show pretend touch overlays unless all essential actions are reachable and tested. A future mobile milestone requires a separate touch layout, camera gestures, vehicle controls, safe-area support, on-screen accessibility and thermal/battery profiling.

## 3. Display and refresh behaviour

- Handle window resize, fullscreen, browser zoom, device-pixel ratio changes and orientation changes where relevant.
- Test 16:9, 16:10, 21:9 ultrawide and common laptop resolutions.
- Keep HUD safe margins and avoid stretching the 3D view or UI.
- Provide FOV controls within a comfortable/technically safe range; do not distort camera projections.
- Simulation must remain fixed-step and independent of 60/120/144/165/240 Hz refresh rates.
- Render interpolation must remain stable with variable refresh and dropped frames.
- Dynamic resolution must have upper and lower bounds and must not oscillate visibly.
- Fullscreen and pointer lock are optional browser permissions; the game must remain usable without them.

## 4. Save-safe achievement rules

Store achievement IDs and progress in versioned save data. Validate all IDs against the current achievement registry. Imported saves cannot unlock unknown achievements or inject arbitrary rewards. Migration must preserve known progress and safely ignore removed/retired IDs with a migration note.

## 5. Acceptance tests

1. Achievement unlocks once after the correct gameplay event.
2. Replaying a mission does not duplicate unique unlocks or rewards.
3. Progress survives reload and schema migration.
4. Controller disconnect does not leave input stuck.
5. Controller prompt icons switch when input device changes.
6. Dead-zone and sensitivity settings measurably affect input.
7. Unsupported rumble does not throw errors or block gameplay.
8. Game remains usable when pointer lock/fullscreen is denied.
9. HUD remains readable at 16:10 and ultrawide aspect ratios.
10. 60/120/144/165/240 Hz displays produce equivalent simulation speed.
11. Mobile support claims match the exact devices tested.
