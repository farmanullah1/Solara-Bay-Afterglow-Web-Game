# Test and Release Matrix — V3

## 1. Test layers

| Layer | What it proves | Evidence |
|---|---|---|
| Static checks | Syntax, type/schema, references, licenses, asset existence | Command output and report |
| Unit tests | Pure logic: economy, timers, wanted state, save validation, objective transitions | Test report |
| Integration tests | Interactions between systems, such as mission + police + save | Reproducible scenario result |
| Browser tests | Actual player flow and DOM/WebGL lifecycle | Browser/version, steps, screenshots/logs |
| Performance tests | Frame time, CPU/GPU pressure, memory stability | Hardware + p50/p95/p99 + captures |
| Playtests | Clarity, fun, challenge, onboarding and comfort | Structured observations |
| Release tests | Clean install, production build, hosted paths, offline and recovery | Release checklist |

## 2. Required scenario catalogue

### Boot and platform
- Clean first launch with empty storage.
- Unsupported WebGL 2 device path.
- Missing/corrupt asset path.
- Slow connection and partially cached assets.
- Refresh during loading and after a save.
- Pointer lock, fullscreen and audio permission transitions.

### Player and camera
- Walk, run, jump, fall, crouch, swim and recover.
- Camera collision near walls and in interiors.
- Keyboard focus loss and regain.
- Controller connect/disconnect and remapping.

### Vehicles and traffic
- Enter/exit on both sides where supported.
- Spawn, drive, reverse, brake, collide, damage and repair.
- Vehicle save/restore, garage capacity and impound recovery.
- Traffic lane change, intersection, blocked route and off-screen despawn.
- Boat boarding, dock recovery and bridge clearance.

### NPC, crime and police
- Witness sight/hearing validation.
- Report delay and partial description.
- Police search, reacquire, lose pursuit and cool down.
- No police spawn in visible player space or inside solid geometry.
- Mission actors are not culled or overwritten by ambient population.

### Mission and activities
- Start from new game and chapter save.
- Complete all objectives in normal and alternate valid order.
- Fail at each fail point, checkpoint retry, abort and restart.
- Pause, refresh and reload during safe mission states.
- Replay mission without duplicating unique rewards or story flags.
- Complete activity and verify cleanup and score persistence.

### Economy and progression
- Earn/spend, store purchase, repair, business income and vehicle purchase.
- Prevent negative balance and overflow.
- Retry/save-import cannot duplicate reward.
- Main story remains completable with low money and no optional income.

### Save and browser lifecycle
- Multiple slots, autosave, manual save and rotating backup.
- Malformed/old/future-version import.
- Storage quota full and private-mode storage failure.
- Export, delete and restore.
- Tab suspend/resume and WebGL context loss recovery.

### Accessibility and localization
- Keyboard-only menus.
- Controller-only menus.
- High contrast, colour palette, text scaling and subtitles.
- Reduced motion and separate audio mixes.
- Long translated strings, missing glyph fallback, mixed RTL/LTR if supported.

## 3. Performance scenario matrix

Record the exact machine and build. Test Low, Medium and High presets.

| Scenario | Duration | Record |
|---|---:|---|
| Title/loading | 2 min | Startup time, failed assets, peak memory |
| Quiet district | 5 min | Frame-time distribution, draw calls |
| Busy market | 5 min | NPC count, CPU simulation, p95/p99 |
| High-speed drive | 5 min | Streaming stalls, collision cost |
| Police pursuit | 5 min | AI cost, traffic density, frame time |
| Combat encounter | 5 min | Effects, animation and collision cost |
| Weather transition | 5 min | Shader and shadow cost |
| District boundary crossing | 5 min | Chunk load/evict stalls, memory |
| 30–60 min soak | 30–60 min | Memory growth, save stability, stuck actors |

A performance pass is not accepted from average FPS alone. Report p50, p95 and p99 frame time, 1% low FPS where reliable, CPU/GPU bottleneck notes, memory before/after, draw calls, triangle counts and resolution scale. Use repeatable save/seed/scenario IDs.

## 4. Release checklist

- [ ] Fresh `npm ci` succeeds from lockfile.
- [ ] `npm run build` succeeds.
- [ ] Production preview and intended static hosting path work.
- [ ] No unresolved console errors or failed asset requests.
- [ ] No test marked pass without execution evidence.
- [ ] Save migration and recovery tested.
- [ ] Accessibility and localization checks completed for claimed supported modes.
- [ ] Credits/license file is complete and checked.
- [ ] Security/dependency review recorded.
- [ ] Performance matrix recorded on declared target hardware.
- [ ] First-session and campaign playtests completed.
- [ ] Known issues and unsupported browser/device matrix published.
- [ ] Release build hash and rollback artifact archived.

## 5. Result language

Use `PASS`, `FAIL`, `BLOCKED`, or `NOT RUN` per individual test. Do not roll mixed outcomes into an overall PASS. A release may be `CANDIDATE` only when every release-blocking test is PASS or explicitly waived by the project owner with a recorded risk; no silent waivers.

## 6. Additional V3.1 scenarios

- Achievement progress unlocks once and survives migration.
- Replaying or importing a save cannot duplicate achievement rewards.
- Controller hot-plug, disconnect, dead-zone and vibration fallback.
- Prompt glyphs change when the active input device changes.
- 16:10 and 21:9 layouts keep HUD and menu content within safe areas.
- Simulation speed is consistent across high-refresh displays.
- Fullscreen and pointer lock denied paths remain usable.
- CI fails clearly for missing assets, invalid mission references and missing locale keys.
- CI reports build success separately from browser and performance verification.
