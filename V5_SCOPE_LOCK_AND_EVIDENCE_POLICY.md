# V5 Scope Lock and Evidence Policy

## 1. Scope definition

V5 defines the planned launch product as an **original, desktop-first, local-first, single-player browser open-world action-driving game**. The target is broad genre coverage and a complete original experience—not a one-to-one recreation of GTA Vice City and not a promise to reproduce every commercial feature ever shipped in an open-world game.

## 2. Scope-complete does not mean implemented

Use these status labels everywhere:

- `Not started`
- `Designed only`
- `In progress`
- `Implemented — unverified`
- `Verified on stated setup`
- `Blocked`
- `Deferred`

A prompt, document, concept image, SVG, screenshot, stub, mocked button or generated file does not make a feature implemented. A feature is verified only when the real runtime behaviour, relevant automated/manual tests, environment and result are recorded.

## 3. Change request template

A new feature proposal must explain:

1. Player problem/value.
2. Exact flow, states and failure behaviour.
3. Priority (P0–P3).
4. Dependencies and system owners.
5. Content/asset/audio/animation/localization cost.
6. CPU/GPU/memory/download and compatibility cost.
7. Save schema and migration impact.
8. Security/privacy/IP/licensing impact.
9. Accessibility impact.
10. Acceptance tests and playtest evidence.
11. What will be removed, reduced or postponed to make room.

Reject vague proposals such as “make it more realistic”, “add everything” or “make graphics perfect” unless they are converted into observable requirements.

## 4. Deferred systems

These remain outside the current release unless separately approved: multiplayer/co-op, cloud accounts/saves, online leaderboards, public chat, user-generated downloadable content/mods, mod scripting, monetization, ads, subscriptions, analytics/trackers, live operations, VR, native mobile parity and dedicated servers.

Do not add network APIs, authentication, secrets or moderation infrastructure as a side effect of a gameplay task.

## 5. Implementation rule after V5

After the V5 planning gate, all work is implementation-led. The next task must be selected from the dependency-ordered implementation backlog and tied to a vertical slice. If a new gap is discovered, record evidence, severity and a bounded change request. Do not create V6 just because a new optional feature sounds attractive.

## 6. Release gate

No release candidate may pass without:

- All P0/P1 tests passing.
- Complete critical-path campaign playthrough from a clean save.
- Save backup/import/migration/recovery tests.
- Security and dependency/license review.
- Performance evidence on named reference setups.
- Browser/input/accessibility compatibility results.
- No known progression soft-locks or unrecoverable data loss.
- Build hash, asset manifest, known issues and rollback plan.
- Human review of legal/ratings/privacy and support requirements.

## 7. Scope freeze

Once the first fully representative district and campaign chapter pass their playtests, freeze launch scope for that milestone. Only P0/P1 issues may interrupt. P2 items go to a scheduled backlog; P3 stays deferred. V5 is the last planned broad completeness pass before the implementation cycle.
