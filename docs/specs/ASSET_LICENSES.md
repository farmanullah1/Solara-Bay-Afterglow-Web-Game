# Asset and dependency record

This file is the project record for third-party materials. Keep it updated whenever an asset, model, sound, font, package or code dependency is added.

## Original project assets

| Asset | Origin | Notes |
|---|---|---|
| `public/assets/solara-bay-key-art.png` | Generated specifically for this project | Original coastal-city concept art; use as a mood/reference image and menu background |
| `public/assets/solara-bay-key-art.webp` | Optimized derivative of the project concept art | WebP menu background |
| `public/assets/solara-mark.svg` | Authored for this project | Original geometric emblem |
| `public/assets/solara-wordmark.svg` | Authored for this project | Original title lockup |
| `public/assets/ui-icons.svg` | Authored for this project | Original generic UI symbol sheet |
| `public/assets/solara-world-layout.svg` | Authored for this project | Original stylized district planning diagram; not a playable map or scale-accurate road network |
| `public/assets/gameplay-icons.svg` | Authored for this project | Original generic SVG symbols for player, transport, mission, map, economy, services and world systems |
| Procedural world/vehicle/character geometry | Authored in `src/main.js` | Prototype geometry generated in code; replace with original authored production models when ready |

## Third-party runtime/development dependencies

| Dependency | Version | Purpose | License / follow-up |
|---|---:|---|---|
| Three.js (`three`) | 0.187.0 | 3D engine and WebGL renderer | MIT; include upstream notice when distributing the dependency bundle |
| Vite (`vite`) | 8.4.1 | Development server and build tooling | MIT; include upstream notice where required for distributed tooling/package notices |

## Not included

No third-party game map, character, mission script, vehicle model, soundtrack, voice recording, UI screenshot, brand logo, game texture or font file is included. The key art was generated specifically for this project; confirm the applicable image-generation service terms before commercial distribution. The UI uses system font stacks. No online font service is required.

## Before public or commercial release

- Re-check licenses for every newly added model, texture, sound, plugin and package.
- Keep attribution requirements and license text with each asset.
- Preserve source files and records of original creation or purchase.
- Do not import assets ripped from existing games or media.
- Add a proper top-level `LICENSE` after the project owner chooses the desired license for the original source code and game assets.

## V3 documentation and tooling assets

- `public/assets/world-systems-architecture-v3.svg` — original project-authored planning diagram; not a runtime game asset.
- `public/assets/asset-manifest.json` — project-generated integrity metadata for currently included visual assets.
- `tools/validate_project_assets.py` — original project utility using only the Python standard library.
- `V3_COVERAGE_AUDIT.md`, `NARRATIVE_AND_MISSION_PIPELINE.md`, `WORLD_SIMULATION_SPEC.md`, `BROWSER_SECURITY_ACCESSIBILITY_SPEC.md`, `CONTENT_AUTHORING_KIT.md`, `TEST_AND_RELEASE_MATRIX_V3.md`, `NEMOTRON_PROMPT_PACK_V3.md` — original project documentation and templates.

The project records these files as original project materials. Before public or commercial release, retain the original generation/source record and independently review any third-party package, font, model, texture, sound or music added later. The asset manifest is an integrity record, not a legal opinion or copyright certification.


## V4 documentation asset

| Asset | Origin | Notes |
|---|---|---|
| `public/assets/v4-production-pipeline.svg` | Authored specifically for this project | Original V4 production pipeline documentation diagram; not a runtime game asset. |

V4 planning documents: `V4_FEATURE_COVERAGE_AUDIT.md`, `GAMEPLAY_SYSTEM_INTEGRATION_SPEC_V4.md`, `PRODUCTION_RUNTIME_RELEASE_SPEC_V4.md`, `V4_CONTENT_BALANCE_PLAYTEST_SPEC.md`, `V4_CHANGE_CONTROL_AND_SCOPE_LOCK.md` and `NEMOTRON_PROMPT_PACK_V4.md`.


## V5 planning diagrams

- `public/assets/v5-implementation-evidence-gates.svg` — original V5 project workflow diagram, documentation only.
- `public/assets/v5-content-completeness-matrix.svg` — original V5 content coverage diagram, documentation only.

Both are project-created SVG source assets. Retain this provenance record and review the full asset/dependency/music/font licenses before third-party or commercial distribution.
