# V5 Player Support and Release Operations

## 1. Purpose

A finished browser game needs a responsible release and maintenance process. This specification keeps the project supportable without introducing accounts, analytics or a live-service backend.

## 2. Release channels

Use three release stages:

1. **Development:** local builds, test content and debug overlays; never presented as a release to players.
2. **Staging/release candidate:** locked content version, clean build, asset/license review, test report and rollback plan.
3. **Production:** versioned static build with immutable hashed assets, release notes and recovery instructions.

Promote the exact tested artifact from staging to production. Do not rebuild a different artifact after approval and call it the same release.

## 3. Versioning

Track separate identifiers:

- App version (semantic versioning or documented equivalent).
- Build ID/commit hash.
- Content version.
- Save schema version.
- Asset manifest version.

A code patch must not accidentally invalidate saves. Any content removal/renaming needs migration or a compatibility mapping.

## 4. Player-facing diagnostics

Provide a local-only diagnostics screen or export action containing only the minimum useful data:

- Build and content version.
- Browser/OS family and graphics capability summary (where available).
- Selected quality preset and resolution class.
- Recent game error IDs and timestamps relative to session start.
- Save status and schema version, but never raw save contents unless the user separately exports a save.
- Asset-load failure IDs.

Before file creation, display a preview and a clear privacy explanation. Redact local paths, usernames, arbitrary browser data and any text the player entered unless explicitly selected.

## 5. Known-issues and recovery page

Keep a concise `KNOWN_ISSUES.md` with:

- Affected build/browser/platform.
- Visible symptom.
- Workaround, if safe.
- Whether player progress is at risk.
- Fix status and target build.

Provide user-readable recovery instructions for failed save load, storage cleared, controller not detected, WebGL unavailable and stuck mission states.

## 6. Patch and rollback process

- Every production release has an immutable artifact hash.
- Keep the previous known-good production build available for rollback.
- Use versioned asset filenames and manifest references.
- A service worker, if adopted, must not serve incompatible code and assets from different releases.
- Test upgrade from the previous supported release using representative old save fixtures.
- If a release corrupts saves or blocks progression, rollback code/content first and preserve player data for migration.

## 7. Support triage severity

| Severity | Definition | Response priority |
|---|---|---|
| Critical | Data loss, security flaw, crash on launch, broad progression block | Stop release / rollback |
| High | Main story blocker, repeated crash, core controls unusable | Hotfix priority |
| Medium | Optional mission/activity broken, major visual/performance issue | Scheduled patch |
| Low | Cosmetic, text, minor alignment or non-blocking polish | Normal backlog |

Do not collect remote telemetry to operate this process. Support can use user-supplied reproduction steps and optional redacted diagnostics.

## 8. Release notes

Every release note should state:

- Version/build ID.
- New features actually implemented.
- Fixes and known issues.
- Save migration behaviour.
- Browser/platforms actually tested.
- Any removed or changed content.
- Asset/license/dependency changes relevant to distribution.

Do not list planned roadmap items as if shipped.

## 9. Human approval gates

Before a public commercial release, require human sign-off for IP/trademark, asset/music/voice/font/dependency licenses, age rating/content descriptors, privacy statement, accessibility claims, support contact and hosting security. V5 prepares evidence but does not certify legal compliance.
