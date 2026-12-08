# V4 Change Control and Scope Lock

## 1. Purpose

This file prevents the project from becoming an endless feature wishlist. V4 completes the planned coverage pass. From this point forward, the default action is implementation, testing and refinement—not adding more categories of features.

## 2. Change request template

Any proposed addition must include:

- Player problem/value it solves.
- The exact player flow and state changes.
- Launch-critical, launch-desirable or deferred classification.
- Dependencies and systems it touches.
- Runtime, memory, CPU/GPU and download-size cost.
- Art, animation, audio, localization and accessibility costs.
- Save schema and backward-compatibility impact.
- Browser/security/privacy/licensing impact.
- Acceptance tests and playtest plan.
- What is removed, delayed or simplified to make room.

Reject a proposal that only says “make it more realistic”, “add everything”, “make graphics perfect” or gives no measurable acceptance criteria.

## 3. Priority classes

- **P0 — Release blocker:** save loss/corruption, progression soft-lock, security issue, crash, severe control failure, missing core loop or unlicensed asset.
- **P1 — Launch essential:** promised core gameplay system, main campaign path, critical UI/input, performance stability and recovery.
- **P2 — Launch desirable:** important optional activity, polish, secondary content, additional browser/device support.
- **P3 — Deferred:** multiplayer, cloud, UGC, mod downloads, online leaderboards, analytics, monetization, VR, mobile parity and features requiring new infrastructure.

## 4. Scope freeze rule

Once a representative vertical slice is playable, lock the feature scope for a milestone. Only P0/P1 issues can interrupt it. P2 items are scheduled after the current milestone; P3 items remain deferred. New feature ideas are recorded in a backlog, not appended to the active build plan by default.

## 5. Evidence policy

No status is upgraded because a prompt was written, documentation was expanded or an asset was planned. Required labels: `Not started`, `Designed only`, `In progress`, `Implemented — unverified`, `Verified on stated setup`, `Blocked`, `Deferred`. Verification requires a reproducible result and recorded build/test environment.

## 6. Exit criterion for planning

V4 planning is considered complete when all documents link correctly, prompt order is stable, asset manifest validates, scope boundaries are clear and the current baseline is honestly recorded. This does not mean the game itself is complete. After this point, the primary work is to implement the next gated vertical slice.
