# V5 Security, Privacy, Supply-Chain and Data Threat Model

## 1. Security objective

Solara Bay is designed as a local-first, single-player browser game. It should not require an account, game server, telemetry service or remote content feed for core gameplay. V5 formalizes the risks created by a browser runtime, third-party dependencies, asset files and save import/export.

## 2. Assets and trust boundaries

| Asset / boundary | Trust assumption | Required control |
|---|---|---|
| Game source and build scripts | Trusted only after repository review | Protected branches, reviewed changes, pinned tooling |
| npm dependencies | Third-party code; not inherently trusted | Lockfile, license/advisory review, minimal dependencies |
| GLB/GLTF, images, audio and fonts | Data, not executable code | Format validation, size limits, origin/license record |
| Imported save files | Untrusted user-supplied data | Strict schema validation, limits, safe migration |
| Local browser storage | May be corrupted, cleared or unavailable | Transactional writes, backup generation, recovery UI |
| Dialogue/mission strings | Content may contain markup-like text | Text-only rendering, escaping, schema checks |
| Build output and hosting | Distribution trust boundary | HTTPS for hosting, immutable versioned assets, build hash |
| Diagnostic export | User-controlled file | Preview/redaction, opt-in creation, no automatic upload |

## 3. Threat scenarios and mitigations

### Malformed or malicious save import

Threats: oversized files, deeply nested JSON, prototype-pollution keys, invalid numeric values, unexpected fields, invalid IDs or crafted strings.

Controls: file-size/depth limits, allowlisted schema, finite-number checks, ID references validation, text escaping, temporary parse model and transactional replacement. Never execute imported content.

### Content and asset abuse

Threats: huge textures, malformed meshes, extreme vertex/index counts, decompression bombs, path traversal in archives, unsupported audio formats and malicious SVG/script payloads.

Controls: allowlisted formats, asset budgets, dimension/vertex limits, safe decoder versions, static SVG validation/sanitization, no arbitrary archive extraction and build-time asset validation. SVGs used as images must not be embedded as active untrusted HTML.

### Web injection

Threats: dialogue, mission text, filenames or settings rendered as HTML; unsafe `innerHTML`; unsafe URL navigation.

Controls: use text nodes/textContent for content strings, avoid unsafe HTML sinks, validate internal URLs and never insert arbitrary user strings into DOM markup, CSS, shader source or script contexts.

### Dependency compromise

Threats: typosquatting, dependency takeover, malicious postinstall script, compromised transitive package or vulnerable version.

Controls: keep dependencies minimal, pin exact versions, generate and commit a real lockfile, use `npm ci` for CI, review dependency diffs and lifecycle scripts, inspect advisories, document licenses and generate an SBOM for release candidates. Do not install a package only because an AI suggests it.

### Data loss or privacy leakage

Threats: browser storage eviction, quota failure, unintended telemetry, diagnostic export exposing paths or profile data.

Controls: local-only defaults, no hidden requests, user-visible storage status, rotating save backup, redaction preview and documented retention. Do not include browser history, arbitrary local file paths or personal identifiers in logs.

## 4. Security headers and runtime policy

For hosted release, configure HTTPS and an appropriately tested Content Security Policy. Avoid unsafe inline scripts where practical; use Vite-generated hashes/nonces or external bundled files. Set safe MIME types, prevent directory listing and avoid exposing source maps publicly unless intentionally published. Service worker scope and cache versioning must be constrained to the game origin and path.

The exact CSP must be tested against Three.js, shaders, worker usage and asset loading; do not paste a restrictive policy that silently breaks the game. Record the effective policy in the deployment checklist.

## 5. Dependency and build provenance

Every release candidate should record:

- Source commit or immutable source archive hash.
- Node and npm versions used.
- Lockfile hash.
- Production build command and exit status.
- Dependency inventory/SBOM.
- Asset manifest and asset license/provenance status.
- Build artifact SHA-256.
- Test report and known issues.

Use a clean checkout and `npm ci`. Do not claim reproducibility until two clean builds have been compared and any non-reproducible timestamps/hashes are understood.

## 6. Privacy rules

- No account, analytics, ads, trackers, telemetry or cloud saves by default.
- No remote requests for gameplay content unless explicitly documented and approved.
- If performance diagnostics are offered, keep them local and user-triggered.
- Diagnostic export requires preview and confirmation.
- Explain the browser storage limitation: the player can lose local data by clearing browser storage or changing browser profiles, so export/backup is important.

## 7. Legal and consumer review boundary

Maintain a record of title/logo review, asset and font licenses, music/voice rights, attribution, content descriptors, age-rating assessment, privacy notice, support contact and applicable storefront/host policies. These are preparation tasks; this document does not constitute legal advice or a certification. Obtain qualified human review before commercial distribution.

## 8. Security acceptance tests

- Fuzz save import with malformed, deep, oversized and unexpected JSON.
- Confirm dialogue/mission text cannot inject markup or script.
- Confirm malformed SVG and unsupported asset files are rejected at validation time.
- Confirm the game makes no unapproved network requests during offline core gameplay.
- Run dependency and license inventory for every release candidate.
- Confirm diagnostic export is opt-in, previewable and redacted.
- Confirm CSP and browser security headers do not break legitimate assets or workers.
- Confirm no secrets, signing keys or private credentials are present in repository/build output.
