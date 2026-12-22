# Security & Dependency Audit

**Last audited:** 2026-12-18

## 1. NPM Dependency Audit

- **Production dependencies (`npm audit --omit=dev`):**
  - `@dimforge/rapier3d-compat` (`^0.21.0`)
  - `three` (`0.187.0`)
  - Result: **0 known vulnerabilities**
- **Full dependency tree (`npm audit`, including devDependencies `vite`, `eslint`, `eslint-plugin-import`, `globals`, `stats.js`):**
  - Result: **0 known vulnerabilities**

## 2. Client Persistence & Save Import Hardening

- **Prototype Pollution Mitigation (`src/persistence/SaveManager.js`):**
  - `SaveManager.parseAndValidateImport()` and `migrateSaveData()` pass all parsed JSON payloads through `stripDangerousKeys()` before object spreading or field sanitization, removing any own `__proto__`, `constructor`, or `prototype` keys recursively up to depth 8.
  - JSON import size is capped at `512 * 1024` bytes (`MAX_IMPORT_JSON_BYTES`).
  - Player positions on save validation and load (`GameApp.loadGame()`) are clamped to `WORLD_BOUNDS` (`[-260, 130]` x `[-130, 130]`) via `clampSavePosition()` in `src/persistence/save-bounds.js`.
- **Legacy Storage Key Retention:**
  - `solara-bay-db`, `solara-bay-save-v1`, `solara-bay-settings-v2`, `solara-bay-idb-migrated-v1`, `solara-bay-active-slot-v1`, and `window.__solara*` globals are intentionally preserved for backward compatibility with existing browser saves.
