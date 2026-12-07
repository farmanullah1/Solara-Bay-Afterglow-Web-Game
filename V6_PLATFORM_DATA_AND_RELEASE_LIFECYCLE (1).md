# V6 Platform, Data and Release Lifecycle

## 1. Build and runtime contract

- Use an actually generated and committed package-manager lockfile. Never hand-write integrity hashes.
- CI must run a clean `npm ci`, static validation, tests and `npm run build` from a clean checkout.
- Record Node/npm versions and build environment. Pin direct dependencies and review transitive changes deliberately.
- Build output must use content-hashed immutable assets; HTML and the asset manifest must revalidate so old clients do not request removed chunk names.
- Every deployment has a build ID, content version, source revision and asset manifest hash.
- The game must run behind a documented static-host configuration with correct MIME types, compression, fallback routing and security headers.

## 2. Browser security headers and web policy

Prepare a least-privilege Content Security Policy based on actual runtime needs. Avoid broad `unsafe-eval`, wildcard script sources and unnecessary remote origins. Set appropriate MIME and nosniff behaviour, referrer policy and framing policy. Test the chosen CSP against the production build; Vite dev server policy is not proof of production policy. Use HTTPS for public deployment and APIs that require secure contexts. The offline/local-first game should not make outbound requests unless explicitly listed, necessary and disclosed.

## 3. Cache, update and rollback

- HTML/manifest revalidate; hashed immutable static assets may be long-cached.
- A new release must never mix an old HTML shell with incompatible runtime chunks indefinitely. Detect stale client/build manifests and offer safe reload.
- Any service worker/PWA cache strategy is opt-in to the release design and must define versioned precache, activation, old-cache cleanup, offline failure and rollback. Do not add a service worker merely because “offline” appears in the product goal.
- A failed deployment can roll back the prior known-good artifact without downgrading or corrupting local saves.
- Save schema migration must be forward-safe and must preserve an exportable backup before any irreversible upgrade.

## 4. Local data ownership and deletion

- Provide clear controls to export, reset or delete local game data.
- Explain that browser profile cleanup, private browsing, storage eviction or device failure may remove local saves.
- Never claim local browser storage is a guaranteed backup. Recommend user-exported backups where appropriate.
- Do not collect or transmit play data, diagnostic logs or save contents by default. Diagnostics are user-initiated, previewable and redacted.
- If remote services are ever proposed, stop and require a new privacy/security/product review; they are outside the current scope.

## 5. Distribution channels

Document differences between local development, private test build, public static web deployment and any future packaged desktop wrapper. Browser capabilities, filesystem access, updates, storage limits and controller APIs differ. Do not claim a desktop executable, Steam build, PWA install or mobile compatibility until a dedicated packaging and acceptance project passes.

## 6. Legal and content release review

Before public release, human reviewers must assess applicable jurisdiction/platform requirements, age-rating process, privacy notice, trademark clearance, asset/music/font/voice licenses, store or host terms, accessibility claims and consumer-facing performance statements. This document is not legal advice and does not assign a specific rating. Never market the game as “GTA Vice City” or imply affiliation with Rockstar Games.

## 7. Acceptance tests

- Clean CI checkout runs lockfile install, static checks, tests and production build.
- Production CSP blocks unlisted external scripts and still permits required local runtime features.
- Stale cache/update scenario produces a safe reload path.
- Rollback to prior build leaves current local save readable or provides explicit migration/export flow.
- Export/reset/delete controls operate on the correct profile/slot and confirm destructive actions.
- Network inspection confirms no unapproved outbound requests.
- Release checklist records a human legal/licensing/privacy review rather than claiming one was performed by an AI agent.
