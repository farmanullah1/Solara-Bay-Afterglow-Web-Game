# Pending asset: rigged player character (GLB)

Status: PENDING — no source file exists in this repo. Do not fabricate or claim a GLB was generated.

## Required asset
`public/assets/characters/eli-navigator.glb` — original rigged player character GLB for Eli Navarro (protagonist).

## Specification
- Format: glTF 2.0 / GLB, binary, Y-up, meters scale.
- Pivot at feet, origin at character base.
- Clean, named materials (PBR roughness/metalness).
- Animation clips (NLA/strip or embedded):
  - `idle` — breathing/idle stance, looped.
  - `walk` — walk cycle, looped, ~7.2 m/s forward speed.
  - `jog` — jog cycle, looped, ~8 m/s.
  - `sprint` — sprint cycle, looped, ~11.2 m/s.
  - `turn-left`, `turn-right` — pivot turns (optional).
  - `stumble` — light recovery animation (optional).
- Humanoid rig with leg/arm/torso/head bone hierarchy matching the AnimationGraph targets:
  - left leg, right leg, left arm, right arm, torso rotation.
- No copyrighted/protected likeness, clothing, or branding. Original design only.
- LODs: LOD0 (hero), LOD1 (medium), LOD2 (impostor/simple) recommended.

## Integration plan
Once the GLB exists:
1. Replace `makeHumanoid()` in `src/actors/CharacterController.js` with a GLB loader that instantiates the model and attaches `AnimationGraph`.
2. Map GLB animation clips to `AnimationGraph` states (`idle`/`walk`/`jog`/`sprint`).
3. Keep `AnimationGraph` as the state machine so the procedural rig and GLB rig share one update path.
4. Update `src/engine/CameraController.js` shoulder offset/height to match the rigged character's eye height.

## Verification
- Asset must open in a GLB viewer and play all listed clips.
- Runtime: character loads, animates, casts/receives shadows, collides with buildings.
- Do not mark Phase 2 complete until the GLB is loaded and animated in a live browser session.
