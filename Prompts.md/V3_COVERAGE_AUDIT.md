# SOLARA BAY: AFTERGLOW — Version 3.0 Coverage Audit

**Status:** Design and production requirements only. This document does not claim the listed systems are implemented.
**Purpose:** Run a third coverage pass after V2.0. V2 broadly covered the expected open-world gameplay categories. V3 closes the remaining production, content, browser, quality, and long-term maintainability gaps.

## 1. What V3 adds

V2 describes what the game should contain. V3 also specifies how the team/AI should author, validate, balance, test, ship, and maintain that content. This distinction prevents a common failure: a large feature list with no reliable way to produce finished missions, districts, NPC routines, assets, localization, or regression tests.

The project remains an original, single-player, local-first browser game. Do not copy protected expressive elements from GTA Vice City or another game. Do not add multiplayer, accounts, telemetry, online leaderboards, paid boosts, loot boxes, ads, or cloud dependency to the initial release.

## 2. Additional systems and requirements

### 2.1 Story world bible and narrative continuity

Add a controlled narrative source of truth containing: setting history; timeline; district histories; organizations/factions; character biographies; goals, flaws and relationships; character voice/style rules; major story beats; mission chronology; location continuity; and an explicit list of facts that must never contradict. Every character needs a function in the story and a distinct voice. Avoid disposable exposition characters and unmotivated betrayals.

Track story state with named flags and typed variables. Define when characters know a fact, when the player learns it, and which missions can change it. Story state must remain coherent after mission replay, chapter reload, arrest, death, or save migration.

### 2.2 Mission authoring, validation and recovery

Create a mission data format and reusable authoring template. Support objective dependencies, optional objectives, timers, checkpoint rules, mission areas, NPC/vehicle requirements, fail conditions, retries, skip/replay policy, reward-once IDs, story flags and cleanup actions. Add a mission validator that detects missing references, unreachable objectives, circular dependencies, impossible prerequisites, duplicate rewards, absent failure/recovery paths and unowned world entities.

Every mission must be playable from a clean save and from its intended chapter state. Every failure path must recover the player to a known valid state. No mission may leave permanent police heat, locked doors, missing vehicles, disabled controls, orphaned NPCs or inaccessible collectibles.

### 2.3 District and landmark authoring

Each district needs a purpose, visual identity, street hierarchy, landmark silhouette, day/night identity, ambient sound, population profile, faction influence, service locations, mission utility, traversal options, safe locations, emergency access, and a documented performance budget. Districts need more than a palette swap. Landmarks must be visible and useful for navigation.

Define a district content-density target by playtest, not arbitrary object counts. Ensure the city has meaningful route variety: coastal roads, narrow streets, arterials, alleys, bridges, service roads, pedestrian routes and water connections where appropriate.

### 2.4 NPC routines and social simulation

Specify schedules by role and time window; home/work/leisure anchors; daily route; personal space; sight/hearing perception; contextual reactions; conversation/bark pools; panic and recovery; faction affiliation; remembered local events; and despawn/persistence rules. NPCs outside the active simulation bubble must use cheap abstract state, not full animation and pathfinding.

Add crowd safety rules: avoid blocking critical roads/doors; recover stuck agents; prevent crowd pile-ups; ensure mission actors have reserved priority and cannot be replaced by ambient population culling. Do not simulate every NPC at full fidelity simultaneously.

### 2.5 Activity catalogue and emergency/service loops

Create original, named activity families rather than a few generic repeatable markers. Candidate families: taxi/passenger service; courier and timed delivery; emergency medical response; fire response; citizen-protection/pursuit; street and off-road racing; checkpoint trials; precision driving; boat races; stunt routes; photography/discovery; scavenger hunts; business supply and protection; faction challenges; and venue mini-games. Each must have unique rules, progression, rewards, fail/retry behaviour and a reason to revisit. Avoid copying branded or mission-specific activities from other games.

Emergency-response activities must use a fictional, respectful tone. Do not reward graphic harm. Provide clear routing, arrival criteria, timers that do not depend on frame rate, and a fair recovery system.

### 2.6 Progression, economy and reward balancing

Create a tunable economy sheet with sources/sinks, typical mission reward ranges, repair costs, property prices, service fees, vehicle purchase/upgrade costs, consumable prices, and progression unlock pacing. Prevent reward duplication from mission replay, save reload, disconnect/tab suspension, retry, or malformed saves. Keep a ledger of transactions and reason codes.

Build a reward budget for the whole campaign. The player should have useful choices without being forced into repetitive grinding. Do not gate the main story behind arbitrary grind. Test both low-spend and high-spend play styles, and make failure consequences recoverable.

### 2.7 Tutorial, onboarding and discoverability

Create a short, skippable, replayable onboarding sequence teaching movement, camera, interaction, vehicle entry/exit, map/navigation, mission start, wanted response, pause/settings and saving. Teach through safe play, not walls of text. Add contextual hints with cooldowns and a setting to disable them. New systems must have a discoverable first-use explanation and clear controls.

### 2.8 Full UI/UX information architecture

Specify every screen and state: boot/loading/error, title, new/continue, profile/save selection (local slots only), settings, pause, map, phone, mission briefing, objective tracker, world interaction prompts, shop, garage, property/business management, wardrobe, inventory/equipment, activity results, collectibles, stats, credits and accessibility. Include empty/loading/error/disabled/confirmation states, mouse/controller navigation, focus order, back-stack rules, and input capture/release. No decorative dead controls.

### 2.9 Audio direction and adaptive soundscape

Define an audio asset register and mixing plan for ambience, district loops, weather, interiors, footsteps, surfaces, vehicles, UI, combat, mission stingers, radio, dialogue and accessibility cues. Use original music and recordings or properly licensed assets only. Radio stations need unique identity, transitions, talk segments if authored, track metadata, and a no-music mode. Add distance attenuation, panning, occlusion/low-pass approximations, interior/exterior transitions, ducking, voice priority and a master limiter. Test audio gesture restrictions and device changes.

### 2.10 Localization and text production

Create a string-key workflow with source language, translation status, context, character voice, gender/plural rules, text length notes and fallback. Ensure all visible text avoids hard-coded strings in gameplay code. Test long strings, missing glyphs, font fallback, subtitles, date/number formats and language changes. Include Urdu and Arabic readiness as a design requirement only if the font/RTL QA can be completed; implement true bidirectional layout and shaping rather than merely right-aligning text. Never auto-translate story text without human review.

### 2.11 Deeper accessibility and player comfort

Beyond basic remapping/subtitles, cover full keyboard navigation; focus visibility; scalable text and HUD; high-contrast UI; colour-independent markers; colour-vision palettes; motion reduction; camera shake and FOV controls; hold/toggle alternatives; aim assist; driving assists; subtitle background/speaker labels; separate volume sliders; simplified quick-time/timing alternatives; difficulty modifiers; and pausing in single-player. Accessibility controls must persist and be tested in the actual game.

### 2.12 Browser lifecycle, compatibility and security

Test Chromium, Firefox and Safari/WebKit where available, recording known limitations. Handle page refresh, visibility changes, suspended tabs, pointer lock exit, fullscreen exit, device loss, WebGL context loss, audio output changes, quota exhaustion, private browsing/storage denial, cache version mismatch, failed downloads and interrupted saves. Provide recoverable error UI and never silently erase a valid save.

Use a strict asset manifest and validate imported text/data. Avoid `eval`, `new Function`, unsafe HTML injection and untrusted remote scripts. Add an appropriate Content Security Policy for the deployed origin. Pin dependencies, review licenses, keep lockfiles, scan for known vulnerabilities before release and minimize third-party runtime dependencies. Local save data is untrusted input: validate schema, ranges, array sizes, IDs and references before applying it.

### 2.13 Save portability and recovery

Implement multiple local save slots, autosave, manual save, rotating backup, atomic write or recoverable two-phase write, schema migration, export, import preview, validation, restore point and delete confirmation. Show last-save time and storage warning. Never overwrite the last known-good save with an invalid imported save. Test quota-full and browser-data-cleared messaging. Save deterministic world seed and stable player-owned/world-state identifiers.

### 2.14 Tooling and content pipeline

Provide developer-only overlays for collision, navmesh, AI perception, traffic lanes, mission triggers, objective dependencies, district chunk bounds, spawn points, sound emitters, LOD state, draw calls, GPU memory estimates and performance. Provide deterministic scenario launchers and an in-game issue report that exports local diagnostics only after player action. Add asset validators for GLB scale, transforms, material count, texture budget, animation names, missing references, and oversized files. Tooling must be disabled or inaccessible in release builds.

### 2.15 Playtesting and balance process

Create structured test scripts for first-time players, experienced players, keyboard/mouse, controller, low-spec hardware, accessibility modes and long sessions. Collect only voluntarily submitted playtest notes; do not add analytics or tracking. Define observation questions: Can the player find the next objective? Does driving feel controllable? Are failures understandable? Does the city feel populated without overwhelming the frame budget? Are rewards satisfying? Can the player recover from mistakes?

### 2.16 Release engineering and deployment

Create reproducible builds; lock dependencies; validate public asset paths and case sensitivity; test clean install and refresh; configure compressed assets and cache headers; version the service worker if used; test hosting under a non-root base path; create a rollback-ready release artifact; include credits/licenses; provide keyboard/controller instructions; and publish a known-issues page. Never say a release is stable until a clean production build and browser/device test matrix pass.

### 2.17 Content integrity and originality audit

Before release, review names, logos, maps, character silhouettes, vehicle silhouettes, mission premises, dialogue, music, radio format, UI, fonts, textures and promotional artwork for accidental similarity or unlicensed reuse. Track provenance for every nontrivial asset. Do not imitate exact GTA map geography, named characters, plot beats, mission sequences, vehicle models, radio stations, logos or distinctive interface elements.

### 2.18 First-session and completion journey

Define the player's first 10 minutes, first hour, first chapter, midgame, endgame and post-story free roam. Ensure there are short, medium and long activities. Define what remains after the main story, which properties/activities remain available, and how mission replay avoids duplicating permanent unlocks. Add a clear completion tracker with optional completion goals, not hidden requirements that block story progress.

## 3. Activity acceptance template

Every activity must answer: What fantasy does it deliver? Where does it begin? What are the controls? What is the goal? How does the player fail? Can it be retried? What persists? What reward is granted exactly once? What NPC/vehicle/props are spawned? How are they cleaned up? How does difficulty scale? What accessibility settings apply? What can go wrong? What tests prove completion?

## 4. New release-blocking acceptance gates

- [ ] Clean first-time load and tutorial complete without instructions from a developer.
- [ ] Story facts and character states remain consistent across mission retries and save/load.
- [ ] Every mission and activity has validated references, a failure path and cleanup.
- [ ] Main story cannot be permanently blocked by money, a lost vehicle, police state or a missing NPC.
- [ ] Every reward is granted exactly once and the economy ledger reconciles.
- [ ] NPC and traffic density adapt to hardware without breaking mission actors.
- [ ] Localization has no missing keys or clipped critical text in supported languages.
- [ ] Accessibility settings work in real gameplay, not only in menus.
- [ ] Export/import rejects malformed saves and preserves the previous valid save.
- [ ] Browser suspension, refresh, storage denial and WebGL loss show recoverable states.
- [ ] Clean production build works from a fresh install and on the intended static host.
- [ ] All third-party dependencies and assets have recorded licenses/provenance.
- [ ] Originality review finds no copied protected expressive content.
- [ ] Playtesters can explain the objective, controls, failure and recovery without coaching.
- [ ] 30–60 minute soak test shows no unbounded memory growth or progression corruption.

## 5. Explicitly out of scope unless separately approved

Multiplayer/co-op, server-hosted worlds, user accounts, cloud saves, live-service events, online economies, competitive leaderboards, player-to-player trading, mod downloads, in-game purchases, paid currencies, ads, telemetry, always-online DRM and generative-AI runtime content. Each would add major engineering, privacy, security, moderation and operational requirements and must not be silently introduced.

## 6. Status vocabulary

Use only: **Not started**, **In design**, **In progress**, **Implemented — unverified**, **Verified on stated test setup**, **Blocked**, or **Deferred**. “Complete” is reserved for features with evidence, acceptance tests and documented limitations.

## 2.19 Achievements, records and challenge progression

Add a local-only achievement and challenge system with stable IDs, unlock predicates, progress events, one-time rewards, save migration, localized descriptions and accessible notifications. Keep lifetime records distinct from current-save data when useful. No online leaderboards or accounts are required. See `ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md`.

## 2.20 Input-device, display and refresh-rate compatibility

Add controller hot-plug, correct prompt switching, dead-zone calibration, response curves, optional vibration, focus-loss recovery, ultrawide/16:10 HUD safe areas, fullscreen/pointer-lock denial paths, resize/zoom handling and fixed-step simulation across high-refresh displays. Define mobile as an explicit separately tested tier instead of implying full support. See `ACHIEVEMENTS_INPUT_DISPLAY_SPEC.md`.

## 2.21 CI and automated content validation

Add a truthful CI pipeline for clean dependency installation, syntax, unit/integration tests, asset manifest, content references, production build and browser tests when the harness exists. Commit a real lockfile generated by npm; never hand-author fake integrity fields. A green CI build is not a substitute for GPU/browser testing. See `CI_AND_CONTENT_VALIDATION.md`.

## 2.22 Scope governance

Define initial-release exclusions and a scope-change review so the project does not grow without limit. Multiplayer, cloud accounts, online leaderboards, UGC/mod downloads, VR, live-service systems, paid currency and ads remain excluded or deferred. Quality and reliable connectivity matter more than raw content count. See `FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md`.
