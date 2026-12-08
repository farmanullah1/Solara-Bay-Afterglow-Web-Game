# V6 Test Lab and Vertical Slice Gates

## 1. Purpose

Large systems must be tested in small repeatable scenes before they are combined in the full city. A representative vertical slice is a quality gate, not merely a short demo route.

## 2. Test pyramid

- **Static validation:** format, type/lint if configured, package audit, asset manifest, content schemas, localization keys, link/ID validation and dependency graph.
- **Unit tests:** clock, PRNG, economy transactions, mission graph, save schema/migrations, input mapping and coordinate conversions.
- **Integration tests:** player/vehicle interaction, mission rewards, police/witness events, chunk loading, NPC schedule, save/restore and audio/animation lifecycle.
- **Browser end-to-end:** clean start, tutorial, mission critical path, pause/resume, vehicle traversal, save/load, browser permission denial and recoverable errors.
- **Performance/soak:** fixed seed/route, same camera, same quality and named test machine; repeat chunk traversal and 30–60 minute soak.
- **Human playtest:** readability, handling feel, mission pacing, city navigation, difficulty, accessibility and emotional quality.

## 3. Vertical-slice definition

Before scaling to all seven districts, one representative district slice must include:

- one coherent neighbourhood with road and pedestrian navigation;
- one complete player movement and vehicle loop;
- one NPC/service interaction;
- one main mission with authored start, objective graph, success, failure, retry and reward;
- one side activity or random encounter;
- one working police/witness or equivalent systemic response loop;
- one safehouse/service/save flow;
- one day/night or weather variant;
- final-quality representative character, vehicle, building facade/interior, animation, VFX and audio sample;
- working pause/settings, controller/keyboard mapping and accessibility options;
- tested chunk streaming, save recovery and browser lifecycle.

Do not scale content volume before the production pipeline, art quality and runtime budget are proven on this slice.

## 4. Gate definitions

| Gate | Pass condition |
|---|---|
| G0 Architecture | module owners, requirement IDs and dependency direction accepted |
| G1 Playable | no mocked core controls; one loop works from clean start |
| G2 Feature complete | success/failure/retry, save and recovery states exist |
| G3 Content complete | approved art/audio/text, unique content and localization keys linked |
| G4 Verified | automated and manual tests pass on named setup; no open P0/P1 |
| G5 Production candidate | performance/soak/security/accessibility evidence and migration test pass |
| G6 Release | signed artifact/hash, release notes, support/rollback and human approvals complete |

## 5. Defect severity and triage

- **S0 Blocker:** data corruption, security exploit, unrecoverable crash, save destruction or widespread inability to launch.
- **S1 Critical:** campaign softlock, core controls unusable, repeated crash, reward duplication or broken save migration.
- **S2 Major:** activity/core feature broken with workaround, severe visual/audio failure, significant performance regression.
- **S3 Minor:** cosmetic/UI inconsistency, noncritical text or edge case.
- **S4 Polish:** optional refinement with low impact.

Every defect has reproduction steps, build, environment, save/seed fixture, expected/actual result, severity, suspected owner and regression test. Never close “cannot reproduce” without recording attempted environment and seed.

## 6. Golden scenarios

Maintain version-controlled clean fixtures for: first launch, first mission, vehicle enter/exit, police pursuit, mission failure/retry, vehicle destroyed, player recovery, chunk crossing, storage denied, interrupted save, old-save migration, tab suspend/resume, WebGL context failure and controller disconnect. Fixtures must be synthetic and contain no personal data.

## 7. Human playtest protocol

Use consented, structured sessions. Do not fabricate player quotes or telemetry. Record task completion, observed confusion, route errors, mission retries, controls that were not discovered and performance conditions. If collecting any participant information beyond anonymous session notes, obtain informed consent and define retention/deletion. Default project remains no analytics/remote tracking.

## 8. Acceptance tests

- A clean start can complete the slice critical path without developer console commands.
- Every S0/S1 issue blocks the gate.
- Every golden scenario has a stable fixture, seed and expected assertion.
- A regression test is added for each fixed S0/S1 defect.
- One representative vertical slice passes on at least the minimum supported browser/hardware profile before district expansion.
- Playtest claims are linked to raw anonymized observations and method; no invented success percentages.
