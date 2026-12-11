# Asset & Audio License Register — Solara Bay: Afterglow

All original code, procedural audio synthesizers, shaders, and procedural textures in this repository are authored for **Solara Bay: Afterglow** without copying recognizable assets, music, or weapon/vehicle designs from external commercial games.

## 1. Audio Assets

| Asset ID / Bus | Source | License | Attribution / Notes | Status |
| :--- | :--- | :--- | :--- | :--- |
| `music.solara-main` | Original procedural Web Audio synthesizer (`src/audio/AudioManager.js`, `src/data/audio/audio-catalog.js`) | Original / Project MIT | Synthesized live via Web Audio oscillator + motif table (`synth-wave`, 96 BPM) | Final (Procedural) |
| `music.night-drive` | Original procedural Web Audio synthesizer | Original / Project MIT | Synthesized live (`chill-wave`, 84 BPM) | Final (Procedural) |
| `music.afterglow-pursuit` | Original procedural Web Audio synthesizer | Original / Project MIT | Dynamic high-tempo pursuit score (`pursuit-pulse`, 124 BPM) | Final (Procedural) |
| `radio.solara-fm`, `radio.marina-waves`, `radio.coastal-rock` | Original procedural Web Audio synthesizer + subtitled DJ cues | Original / Project MIT | Distinct BPM/timbre stations with timed subtitle cues | Final (Procedural) |
| `ambience.*` (city hum, coastal surf, seagulls, distant sirens) | Original procedural Web Audio + 3D `PannerNode` | Original / Project MIT | District and time-of-day crossfaded spatial ambience | Final (Procedural) |
| `sfx.footsteps.*` (`concrete`, `sand`, `grass`, `wood`, `metal`) | Original procedural Web Audio transient + filtered noise burst | Original / Project MIT | Triggered by animation stride phase and ground surface | Final (Procedural) |
| `sfx.vehicle.*` (engine RPM, horn, tire screech, impact, siren) | Original procedural Web Audio (`src/audio/AudioSystem.js`) | Original / Project MIT | Routed via dedicated `vehicle` audio bus | Final (Procedural) |
| `sfx.combat.*` (gunshots, melee swings/impacts, shell clink) | Original procedural Web Audio spatial 3D SFX | Original / Project MIT | Distance-attenuated and reverberated in interiors/tunnels | Final (Procedural) |
| Recorded studio voice-over stems (`voice/*.ogg`) | Commissioned / Recorded VO | Pending | Not yet recorded; currently driven by subtitled dialogue box + UI/voice cue tone | **PENDING** |
| Commissioned live-instrument radio stems (`radio/*.ogg`) | Commissioned / CC-BY stems | Pending | Not yet recorded; procedural synth stations active | **PENDING** |

## 2. 3D Models, Textures & Fonts

| Asset / Dependency | Source | License | Notes | Status |
| :--- | :--- | :--- | :--- | :--- |
| `public/assets/solara-mark.svg`, `solara-wordmark.svg`, `solara-bay-key-art.webp` | Original vector & key art for Solara Bay | Original / Project MIT | Brand mark, title wordmark, and start-screen backdrop | Final |
| Procedural Canvas/Data PBR textures (`src/engine/ProceduralTextures.js`) | Runtime procedural canvas textures | Original / Project MIT | Asphalt, sidewalk, brick, stucco, water normal map | Final |
| `public/assets/characters/player_rig.glb` (optional override slot) | Custom authored rig | Pending | Procedural articulated humanoid skeleton active fallback (`CharacterModel.js`); optional GLTF slot | **PENDING** |
| Three.js (`three`), `@dimforge/rapier3d-compat` | npm dependencies (`package.json`) | MIT / Apache-2.0 | Rendering and WASM physics engine | Final |
