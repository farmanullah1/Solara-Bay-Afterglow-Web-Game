# SOLARA BAY: AFTERGLOW — V4 Feature Coverage and Completeness Audit

**Version:** 4.0  
**Status:** Specification and production gates only; not implementation evidence.  
**Purpose:** Extend V3 with cross-system integration, systemic gameplay, content balance, production runtime, distribution, legal-readiness, and post-release maintenance requirements. V4 is the final planned scope audit before implementation-led development. It is not a claim that every possible feature belongs in the game.

## 1. Executive finding

V1–V3 cover most recognizable open-world feature categories. The remaining risk is not simply another missing feature list. It is that individually planned features may not interact coherently, the first hour and long-term progression may not be fun, production assets may not flow reliably into the runtime, and a working build may not be safely distributable or maintainable.

V4 therefore adds five completion dimensions:

1. **Systemic integration:** shared world events and rules connect driving, crime, NPCs, police, missions, factions, economy, weather and persistence.
2. **Game feel and usability:** controls, camera, feedback, onboarding, difficulty, information hierarchy and player comfort are tested as a complete experience.
3. **Content quality:** mission/activity variety, narrative pacing, district identity, economy and encounter frequency are tuned through structured playtests.
4. **Production reliability:** source assets, import settings, streaming, deterministic tests, build artifacts, browser deployment and version migration have defined contracts.
5. **Release readiness:** compatibility, licensing, ratings review, privacy disclosures, security, support, rollback and maintenance have explicit owners and gates.

## 2. V4 additions by area

### 2.1 Core-loop and game-feel contract

Define the 30-second, 5-minute, 30-minute and full-session loops. Document the player's verbs, decision points, short-term rewards, medium-term progression and long-term motivations. Each loop must have a meaningful player choice and avoid repetitive filler. Specify the first 15 minutes, first hour, first story chapter and first free-roam session. Provide a skippable tutorial that still lets players discover every required control later.

Define acceptance targets for input latency, camera comfort, readable objectives, vehicle handling consistency, mission restart time and time-to-return-to-play after failure. Do not use unmeasured adjectives such as “perfect” or “instant”.

### 2.2 Cross-system interaction matrix

Add a system integration matrix showing producers, consumers, state changes, persistence, failure recovery and tests. Example: rain changes road friction and visibility; a crash may create a witness event; the witness may report a vehicle description; dispatch may search nearby roads; the player may switch vehicle or use a garage; the resulting wanted state and vehicle identity must be persisted correctly. Every major feature must participate in at least one meaningful loop beyond its own isolated menu.

Use typed domain events with stable identifiers and explicit ownership. Avoid a global untyped event bus that allows unrelated systems to mutate each other's state. Define event ordering and idempotency for reward and save-sensitive events.

### 2.3 Player interaction grammar

Specify a consistent interaction model for talking, entering/exiting vehicles, using doors, opening services, buying/selling, collecting, activating mission starts, using phones, operating switches, sitting/resting and interacting with world props. Include range, line-of-sight, priority, prompt, input hold/tap rules, cancel/back behaviour, blocked state, animation, sound and accessibility alternatives. Resolve overlapping interactables with a deterministic priority and show the player why an action is unavailable.

### 2.4 Camera, traversal and motion comfort

Define separate third-person camera modes for on-foot traversal, sprint, swimming, climbing if approved, driving, boats, aircraft if approved, aiming, interiors and cinematics. Specify collision avoidance, occlusion fade, shoulder swap where useful, look sensitivity, invert, FOV limits, motion smoothing, camera shake, vehicle speed effects, aim recentering and cutscene skip. Avoid camera clipping through walls and vehicle roofs. Test motion-sensitive settings and keep all camera updates frame-rate independent.

### 2.5 Systemic crime, reputation and consequences

Connect crime detection, witnesses, physical evidence, vehicle identity, disguise/wardrobe, safehouses, garages, faction attention, district heat and police search behaviour. Make consequences understandable and recoverable. Define what persists after arrest, death, mission failure, chapter transition and save reload. Do not create a punishment loop that traps the player without money, transport or a story path. Add reputation state only when it changes access, services, NPC reactions or mission outcomes.

### 2.6 Factions, relationships and social simulation

Define each faction's territory, resources, public footprint, rivals, goals, relationships, services and story role. Player reputation must have explicit thresholds, decay/forgiveness rules, visible consequences and safeguards against accidental irreversible lockout. NPC relationships should not be a vague numeric stat; define concrete reactions, dialogue gates, mission access and state migration.

### 2.7 Player identity, equipment and wardrobe

Define the player appearance system, outfit slots, saved outfits, clothing service, unlock conditions, equipment loadouts and context-specific restrictions. Cosmetic selection must not silently alter gameplay statistics unless those effects are explicit and balanced. Make sure clothing/body variants share a rig and use tested animation/collision bounds. Define inventory capacity, quick-select rules, weapon/equipment switching, item pickup, drop, consume, discard and save rules.

### 2.8 Interactive city services

Specify the complete service loop for garage, dealership, clothing store, food/medical service, bank/ATM, safehouse, property management, business terminal, transit stop, marina, airstrip and mission contact. Each service needs an entry/exit interaction, menu, purchase/cancel confirmation, insufficient-funds case, failure state, audio/animation feedback, save rule and keyboard/controller navigation. Do not ship placeholder stores with unimplemented inventories.

### 2.9 Dynamic world scheduler and encounter director

Create a bounded director that schedules ambient events based on district, time, weather, player progress, recent activity and performance budget. It must prevent event spam, repeated identical encounters, mission conflicts, player spawn-ins, protected NPC conflicts and excessive CPU cost. Define cooldowns, weighted selection, seed/replay rules, safe spawn volumes, despawn cleanup and an accessibility option to reduce surprise events. Scheduled events must not block the main story or essential navigation.

### 2.10 Content variety and repetition control

Create a content matrix by mission/activity family, objective verb, location, time/weather, vehicle class, NPC role, difficulty and reward type. Detect overuse of identical objective patterns, maps, dialogue beats and reward loops. Reuse tools and authored systems, not complete mission structures. Track completion time, fail rate, abandon rate, player route choice and perceived repetitiveness during moderated playtests; do not collect telemetry by default.

### 2.11 Physics, damage and recovery contracts

Define collision layers, broadphase strategy, vehicle/player collision response, collision filtering, damage thresholds, breakable object classes, debris lifetime, deformation approach, water entry/exit, slope limits, stuck detection, teleport recovery and out-of-bounds recovery. Do not promise soft-body deformation or fully destructible buildings unless the browser performance budget and asset workflow support it. All damage and destruction must be deterministic enough for bug reproduction and safe save restoration.

### 2.12 Camera, animation and character presentation

Specify animation state machines, blend rules, motion matching only if affordable, root-motion policy, foot planting, hand/weapon IK, vehicle seat alignment, entry/exit animation, interaction alignment, facial/lip-sync scope and crowd animation variation. Define animation fallback when an asset fails or a rig is missing. A missing clip must never freeze the player or block mission progression.

### 2.13 Asset authoring and runtime import contract

Define a DCC-to-runtime pipeline with agreed meters/units, forward/up axes, origin/pivots, naming, mesh hierarchy, material slots, UV channels, lightmap policy if used, collision proxy naming, skeleton/animation naming, texture colour spaces, LOD naming, compression, metadata, thumbnail and provenance. Use glTF/GLB as the default runtime interchange only after a repeatable import test is established. Compress geometry and textures only with a measured quality/performance comparison. Validate all asset references and fail the build on missing required content.

### 2.14 Streaming, memory and graceful degradation

Define chunk lifecycle states: planned, requested, loading, ready, active, unloading, failed. Include cancellation, duplicate request coalescing, priority, preload radius, memory accounting, asset disposal, loading screen/progress reporting and recovery after failed chunk load. Distinguish CPU heap, GPU resource and browser storage budgets. Use a quality ladder that reduces expensive effects and far simulation before harming player-control responsiveness or mission readability.

### 2.15 Performance and hardware tiers

Create minimum, recommended and high-end reference test profiles with actual tested hardware once available. Provisional budgets are targets only, not guarantees: stable 30 FPS fallback on a documented minimum profile and 60 FPS target on a documented recommended profile; p95 frame time should remain within the chosen frame budget in defined scenarios. Track p50/p95/p99 frame time, long tasks, draw calls, triangles, shader compilation, CPU simulation, GPU time where measurable, texture memory estimates, asset load time and 30–60 minute soak behaviour. Define dynamic resolution bounds, LOD switch thresholds and maximum active population by tier through profiling, not guesses.

### 2.16 Build, deployment and update operations

Define development, staging and production environments; immutable build IDs; asset manifest/version; base path; MIME types; compression; cache-control; service worker update policy if PWA is enabled; stale-cache recovery; HTTPS requirements for deployment; error page; deployment rollback; backup and restore; release notes; known issues; and update compatibility. Keep user saves separate from disposable cached assets. A broken update must not destroy local saves.

### 2.17 Legal, ratings, privacy and consumer readiness

Before public distribution, complete a human review of original IP/trademark clearance, every third-party asset/audio/font/dependency license, attribution, age-rating requirements for target storefronts/regions, content descriptors, privacy notice, terms/EULA if applicable, accessibility statement where required, and support/contact information. Do not assert a legal conclusion based on this plan. No external telemetry, advertising, accounts, payments or cloud features in the initial release. If any are proposed later, add a separate privacy/security/legal review and explicit consent/opt-out design.

### 2.18 Player support, diagnostics and maintenance

Create a support bundle that the user can deliberately export: build version, browser/GPU summary where available, settings, sanitized error log and save validation report. Never silently transmit this data. Document issue reproduction, save backup instructions, known issues, rollback and data recovery. Define dependency update cadence, vulnerability response, compatibility review and end-of-support policy.

### 2.19 Release content and player-facing completeness

Include title/boot flow, credits, controls reference, settings, save-slot UX, accessibility settings, pause/map/phone/journal, mission briefing/results, fail/retry, collectibles, achievements, stats, game completion, post-story free roam, quit/refresh warning where necessary, error recovery and a meaningful ending. Every visible button must be functional. Add a content-complete checklist per district and per chapter.

## 3. V4 cross-system acceptance scenarios

1. A player in rain drives too fast, loses traction, collides with a parked car, triggers a witness, escapes, saves, reloads, and sees a coherent persisted outcome.
2. A story mission reserves its NPC/vehicle and remains active while the ambient director schedules other events; no mission actor is culled or replaced.
3. Player enters a garage while wanted; the service response, police search, vehicle identity and mission restrictions follow defined rules.
4. A mission is interrupted by arrest, death, tab suspension, controller disconnect and failed chunk load; each path returns to a valid state.
5. A player purchases a vehicle/outfit/property, exports a save, imports it into a clean profile, validates it, and can roll back without losing the last good save.
6. A low-end graphics preset maintains control responsiveness during a populated district and a pursuit by reducing non-essential visual/simulation load.
7. A controller is disconnected during a menu and reconnected during gameplay; no input is stuck, duplicate action fires or focus is lost.
8. A long localization string and missing glyph fallback are displayed in subtitles, menus, mission objectives and controller prompts without layout breakage.
9. A district chunk fails to load; the player receives a clear recovery message and is not left outside collision or inside an unloaded building.
10. A full campaign completion record remains correct after replaying a mission, reloading a prior save, changing language and migrating the save schema.

## 4. What V4 intentionally does not add to initial release

Multiplayer/co-op, online leaderboards, player trading, user-generated content uploads, mod downloads, cloud saves, analytics, ads, paid items, loot boxes, battle passes, subscription systems, live-service seasons, VR, native mobile parity and always-online authentication remain deferred. These require substantial new backend, moderation, privacy, security, anti-cheat, support and operating costs. A clean single-player architecture may leave future extension points, but must not pay the complexity cost now.

## 5. Completion rule

After V4, do not keep adding speculative features to the master scope. New requests must use the change-control template in `FINAL_SCOPE_AND_DEFERRED_SYSTEMS.md`. Development should switch to implementation, playable milestones and test evidence. A feature moves from `Designed only` to `In progress` only when code/content work begins, and to `Verified` only with repeatable evidence.
