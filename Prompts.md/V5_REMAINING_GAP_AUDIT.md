# SOLARA BAY: AFTERGLOW — V5 Remaining-Gap Audit

**Specification:** V5.0 · 3 December 2026  
**Baseline reviewed:** V4 master plan and V4 starter ZIP  
**Executable baseline:** 0.1.0 vertical slice; V5 is documentation and validation design, not a new playable build.

## 1. Executive finding

V4 already describes most major open-world categories. The remaining problem is not that the project needs an unlimited number of new features. It is that several important areas are mentioned but not yet pinned down enough to implement consistently, measure, debug or ship. V5 closes those specification gaps and then freezes scope.

V5 adds detail in eight areas:

1. A measurable content-completeness matrix so “many missions and activities” becomes an authored, testable release target.
2. A complete interaction grammar for NPCs, vehicles, doors, services, props and environmental events.
3. Deterministic simulation rules and replayable test scenarios for reproducing bugs.
4. Transactional save, migration, backup, import and recovery contracts.
5. Threat modelling for imported saves, content files, dependencies, build artifacts and browser execution.
6. Explicit performance and compatibility budgets tied to named reference hardware and browser configurations.
7. Player support, release operations, patching and rollback procedures.
8. A final scope lock that prevents the plan from expanding indefinitely.

This is a completeness audit, not a claim that any of these systems are already implemented.

## 2. What is already covered by V1–V4

The following are already present in the existing specification and should not be re-written as new features without evidence of a gap:

- Original world, cast, story premise and seven planned districts.
- Player movement, driving, vehicles, combat, police response, missions, economy, properties and side activities.
- Weather, day/night, crowds, traffic, factions, reputation, dynamic encounters and world-state consequences.
- UI, map, phone/journal, settings, controller/display support and accessibility direction.
- 3D asset production, character rigs, animation, GLB/GLTF, PBR, audio/radio and asset licensing.
- World streaming, quality tiers, profiling, browser lifecycle, save strategy, deployment and release review.
- First-hour/game-feel design, system integration, content balancing, playtesting and change control.

V5 therefore adds depth only where the previous documents lacked measurable contracts or explicit failure handling.

## 3. Remaining gaps V5 closes

### 3.1 Content completeness and authored variety

**Gap:** High-level content counts exist, but the plan needs a content matrix that makes each mission/activity materially distinct and prevents filler or repeated objective chains.

**V5 requirement:** Define campaign chapter distribution, mission archetypes, activity families, district content minimums, unique set-piece requirements, optional content and completion criteria. Track every item by stable ID, district, prerequisites, mechanics, estimated duration, reward, fail/retry behaviour, asset/audio needs and test coverage.

### 3.2 NPC interaction grammar and systemic affordances

**Gap:** NPC schedules and reactions are described, but the player-facing vocabulary and priorities for all world interactions need one contract.

**V5 requirement:** Standardize inspect, talk, greet, request help, offer help, purchase, enter/exit, use, sit, pick up, activate, cancel and context-sensitive actions. Define when an NPC ignores, responds, refuses, becomes alarmed, flees or requests assistance. All actions must have range, line-of-sight, input, feedback, interruption and accessibility rules.

### 3.3 Reproducible simulation and debugging

**Gap:** Seeded generation is mentioned, but reproducible bug reports need stable random streams, fixed simulation ticks, event logs and a replay/test harness.

**V5 requirement:** Separate simulation time from render time; use subsystem-specific seeds; record input commands and key world events; allow a test scenario to replay under the same build and seed. Do not promise bit-identical physics across browsers/GPUs. Aim for deterministic game rules and reproducible scenario setup; record environment details for any remaining nondeterminism.

### 3.4 Save-data durability

**Gap:** IndexedDB, migration and recovery are planned, but the save format needs transactional writes, backup rotation, checksum validation, imported-file limits and safe failure behaviour.

**V5 requirement:** A save must never be partially committed. Maintain a previous known-good save, version every schema, validate data before applying it, reject unknown/malformed values safely, and provide user-visible export/restore instructions. No network or account is required.

### 3.5 Security and software supply chain

**Gap:** Browser security and license recording are included, but the project needs a concrete threat model and build-provenance process.

**V5 requirement:** Threat-model imported saves, malformed assets, hostile strings, cross-site scripting, dependency compromise, typosquatting, malicious build scripts, path traversal in archives, accidental secrets and unreviewed remote requests. Pin dependencies, commit a genuine lockfile, audit license obligations, produce an SBOM for release candidates and review advisories before updates. Do not run untrusted scripts or imported executable content.

### 3.6 Performance targets that can be tested

**Gap:** V4 correctly says not to promise perfect FPS, but the project still needs initial target profiles and an agreed measurement method.

**V5 requirement:** Name reference test profiles, resolution, browser, GPU/driver, quality setting, scene, camera and test duration. Record average plus p50/p95/p99 frame time, 1% low where meaningful, CPU/GPU bottlenecks, draw calls, visible triangles, texture estimates, memory trend, long tasks and context-loss events. Targets below are provisional engineering goals, not guarantees.

### 3.7 Browser/runtime resilience

**Gap:** Browser lifecycle is covered, but the game needs explicit user-facing fallbacks for unsupported graphics, storage quota exhaustion, audio blocked by autoplay rules, tab suspension and failed chunk downloads.

**V5 requirement:** Provide a capability screen, safe low-quality mode, retry/cancel controls, save warning when storage is unavailable, clear error IDs, diagnostic export and a graceful exit path. Do not trap the player behind a blank canvas.

### 3.8 Player support and maintenance

**Gap:** Release/rollback is included, but no support workflow exists for players to describe a bug without sending private data.

**V5 requirement:** Add a local diagnostic export with build ID, browser/GPU capability summary, recent non-sensitive errors and a redaction preview. It must not include account identifiers, browsing history, file paths, arbitrary local files or personal data by default. Provide known-issues, recovery and update notes.

## 4. V5 priority classification

| Priority | Meaning | Examples |
|---|---|---|
| P0 | Data loss, crash, security exploit, progression blocker or broken core input | Corrupt save recovery, import validation, WebGL loss handling |
| P1 | Needed to make the promised single-player game complete and reliable | Content matrix, NPC interaction grammar, replayable core test route |
| P2 | Important polish and support improvements | Diagnostic export, extended language QA, additional browser coverage |
| P3 | Deferred or separate product scope | Multiplayer, cloud accounts, UGC/mod downloads, online leaderboards, live-service economy, VR, mobile parity |

## 5. Systems explicitly deferred

The default game remains a local-first, single-player desktop browser game. V5 does not silently add multiplayer, user accounts, cloud services, telemetry, ads, paid items, subscriptions, live operations, user-uploaded mods, public chat, online leaderboards or VR. These require new privacy, security, moderation, backend, operational and budget decisions. They are outside the current launch scope.

Mobile browsers may be evaluated as a later compatibility target, but desktop is the primary release target until touch controls, thermal behaviour, memory and GPU performance are demonstrated on actual devices.

## 6. Final gap conclusion

After V5, the specification should be treated as **scope-complete for the defined desktop, offline, single-player release target**. This does not mean the game is implemented, content-complete or release-ready. New feature categories require evidence from implementation or playtesting and must pass the V5 change-request template. The main work after V5 is building, testing, measuring and refining the defined game—not generating V6 feature lists by default.

## 7. Acceptance evidence

V5 is accepted as a planning package only when:

- All V5 documents and prompt packs are linked in the master and README.
- Prompts 00–72 are contiguous across V2–V5 packs.
- Content, interaction, save, replay, security and performance contracts have clear acceptance tests.
- Deferred systems are explicitly listed.
- The asset manifest and archive pass structural validation.
- `BUILD_STATUS.md` continues to state that the executable game is build 0.1.0 and new V5 systems are designed only.
