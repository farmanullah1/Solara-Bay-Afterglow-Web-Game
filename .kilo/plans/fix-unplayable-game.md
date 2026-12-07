# Solara Bay: Afterglow — Fix "Game Not Playable" Issues

## Problem
The game may be unplayable due to several code issues that prevent proper initialization, player movement, or crash the animation loop.

## Root Causes

1. **`this.combat` null reference** (`src/app/GameApp.js:1223`) — `this.combat` is `null` at constructor (line 85) and only assigned in `init()` (line 203). `animate()` calls `this.combat.update(dt)` at line 1223. While `setAnimationLoop` is called after line 203, any async timing issue could cause a `TypeError: Cannot read properties of null`.

2. **Player spawn inside building** (`src/app/GameApp.js:1302-1324`) — `findClearSpawnPosition()` tries to find a building-free spot but falls back to `(0,0,0)` which may be inside a building, trapping the player permanently with no movement possible.

3. **PedestrianAI stale junctions reference** (`src/app/GameApp.js:52,111,195`) — `this.junctions` starts as `[]`, is passed to `PedestrianAI` (line 111), then REPLACED with `buildJunctions()` result (line 195). `PedestrianAI` holds the stale empty array reference, breaking pedestrian pathfinding.

4. **No error handling during init** — If any step in `init()` throws, the game is stuck on the loading screen forever with no user-visible error.

5. **Audio startup failure** — `audio.start()` in the start button handler (`src/app/GameApp.js:722`) has no try-catch. If WebAudio fails, `this.running` never becomes `true`, and the game stays on the start screen forever.

## Plan

### Task 1: Add null safety for `this.combat` in `animate()`
**File:** `src/app/GameApp.js`
**Change:** Guard `this.combat.update(dt)` at line 1223 with a null check. If `this.combat` is null, skip the call and log a warning.

### Task 2: Fix player spawn collision
**File:** `src/app/GameApp.js`
**Change:** Improve `findClearSpawnPosition()` to try more positions and use a wider search radius. If no clear position is found after extensive search, place the player at `(0, 5, 0)` (elevated above ground to avoid building collision) and log a warning.

### Task 3: Fix PedestrianAI junctions reference
**File:** `src/app/GameApp.js`
**Change:** Pass `this.junctions` by reference using an object wrapper `{ junctions: [] }`, or re-create `PedestrianAI` after `this.junctions` is populated at line 195. Simplest: move `this.pedestrianAI = new PedestrianAI(...)` to after line 195.

### Task 4: Add error handling to `init()`
**File:** `src/app/GameApp.js`
**Change:** Wrap `init()` body in try-catch. On error, show an error message on the loading screen instead of being stuck silently.

### Task 5: Add try-catch to start button handler
**File:** `src/app/GameApp.js`
**Change:** Wrap the start button click handler (lines 721-725) in try-catch. If `audio.start()` or `this.audioManager.start()` throws, show an error toast and still set `this.running = true` so the game can proceed without audio.

## Verification
- `npm run build` passes with zero errors
- Dev server starts at `http://localhost:5173/` with zero console errors
- Player spawns at a building-free position
- Camera follows player after clicking start
- WASD movement works
- F key enters/exits vehicle

## Files to modify
- `src/app/GameApp.js` — all changes

## Files NOT to modify
- No other files need changes; all issues are isolated to `GameApp.js`