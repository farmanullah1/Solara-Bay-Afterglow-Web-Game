# V6 Content Pipeline and Localization QA

## 1. Goal

Mission data, NPC dialogue, world events, UI strings and asset manifests must be authored as validated content, not hidden in random JavaScript branches. A content error should fail the development build with a useful report before it becomes an in-game softlock.

## 2. Content bundle structure

Use versioned, data-driven bundles for:

- story chapters and mission objective graphs;
- side activities and random encounters;
- district/chunk metadata and spawn sets;
- NPC profiles, schedules, faction relationships and dialogue nodes;
- vehicles, handling classes, damage and service definitions;
- economy items, reward tables and purchase rules;
- audio, animation, VFX and localization references;
- achievements, challenges and completion flags.

Every record has stable ID, schema version, source file, owner, status, dependencies, localization references and validation tests. Never use display text as an ID.

## 3. Content validation rules

The validator must detect:

- duplicate or missing IDs;
- invalid references and dependency cycles;
- mission graphs with unreachable objectives or no success/fail/abort exit;
- rewards granted by multiple paths without an idempotency key;
- unreachable district/chunk spawns or missing nav/collision references;
- invalid price/reward ranges, negative inventory counts and non-finite numbers;
- missing animation/audio/texture/model dependencies;
- localization keys absent in the source language;
- hard-coded player-facing strings in runtime files;
- oversized or unsupported assets and broken file references;
- content bundle version mismatch against the save/runtime build.

## 4. Mission graph rules

A mission graph is a directed graph with explicit node and edge IDs. Required checks: all mandatory nodes reachable from the start; every non-repeatable route reaches success/fail/abort; retry returns to a valid checkpoint or full restart; skip/abandon is handled where applicable; optional branches cannot block the critical path; rewards are idempotent and committed once. Include a visualization/export to make authoring review possible.

## 5. Localization design

- English is the initial source language unless the product owner approves another base language.
- Use locale keys and ICU-style or equivalent parameterized messages; do not concatenate fragments of sentences.
- Keep all UI/mission text out of gameplay logic.
- Use font fallback coverage and test accents, punctuation, numerals, long strings and missing glyphs.
- Reserve layout for expansion (e.g. 30–50% longer strings) without clipping critical controls.
- RTL languages such as Urdu or Arabic require true bidirectional text, mirrored layout where appropriate, icon direction review, numeral/date formatting and mixed-direction text tests. Do not claim RTL support because CSS `direction: rtl` was set.
- Subtitle settings include size, background/contrast, speaker labels and timing; important audio-only information must be represented in text or visual cues.
- Localization QA verifies placeholders, plural rules, line breaks, keyboard prompts, voice/subtitle consistency and screenshots at target aspect ratios.

## 6. Content authoring workflow

1. Author record with stable IDs and source language.
2. Validate schema and graph references locally.
3. Review narrative/gameplay uniqueness and age-appropriate presentation.
4. Link required art/audio/animation assets with provenance.
5. Extract localization keys and generate translator context.
6. Build content bundle with content version/hash.
7. Run mission graph simulation and deterministic smoke scenarios.
8. Review in a developer build with debug visualization.
9. Approve only after acceptance evidence and update traceability.

## 7. Acceptance tests

- Duplicate IDs, dangling references and a circular mission graph fail validation with actionable paths.
- Every main mission graph has a reachable success and failure route.
- A missing audio/model/animation reference produces a build error or explicitly allowed fallback.
- No unapproved hard-coded player-facing strings remain in runtime source.
- Long strings and missing glyphs are visible in localization preview tests.
- RTL fixture renders with correct shaping, punctuation, mixed direction and keyboard hints before RTL is advertised.
- A save from an older content version can load only through a defined migration/content compatibility rule.
