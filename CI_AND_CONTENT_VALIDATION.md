# Continuous Integration and Content Validation Plan

## 1. Goal

Every code/content change should receive repeatable checks before it is considered ready. CI is a quality gate, not proof that the game is fun or that WebGL works on every GPU.

## 2. Pull request checks

Recommended checks for a future GitHub Actions workflow:

1. Checkout repository and install the exact Node version declared by the project.
2. Install from a committed lockfile using `npm ci`.
3. Validate `package.json` and source JavaScript syntax.
4. Run unit tests and integration tests once those suites exist.
5. Run `python tools/validate_project_assets.py`.
6. Run content-data validators for mission graphs, localization keys, unique IDs and asset references.
7. Run `npm run build` and archive the `dist/` output.
8. Run browser smoke tests in a real browser runner after the app gains a stable test harness.
9. Upload logs/reports on failure; do not suppress or auto-ignore failures.

Do not create a workflow that claims full browser QA when it only checks syntax/build. Label each CI job accurately.

## 3. Required future repository support

- Commit a lockfile after a real dependency install succeeds.
- Add explicit scripts for `test`, `lint`, `validate:assets`, `validate:content` and `build` when the corresponding tools and tests exist.
- Keep test fixtures deterministic and independent from production saves.
- Store browser test reports and performance artifacts with the build ID.
- Use dependency and license review before adding packages.
- Protect main/release branches from merging when required checks fail.

## 4. Content validation

A content validation pass must check:

- Stable unique IDs across districts, NPCs, vehicles, items, missions, activities, factions, dialogue and achievements.
- All references resolve to existing content.
- Mission objective graphs are reachable and have safe failure/recovery/cleanup rules.
- Reward-once IDs are unique and stable.
- Story flags are declared and do not conflict with chapter prerequisites.
- Every visible string key exists in the source locale.
- Every content asset exists in the asset manifest and runtime build.
- District roads connect to expected neighbour districts and service routes.
- Mission-critical actors are protected from ambient simulation LOD/culling.
- Achievement predicates reference real gameplay event IDs.

## 5. Release automation boundary

A green CI build is not a release approval. The final release still requires actual browser tests, controller/keyboard checks, accessibility review, save recovery tests, performance profiling, originality and license review, playtesting and a known-issues report.

## 6. Current repository limitation

The current repository has exact direct dependency versions in `package.json`, but a committed npm lockfile and complete automated test suites must be generated after a successful clean dependency install. Do not hand-author fake package integrity entries. Generate the lockfile with npm and verify `npm ci` in a clean environment.
