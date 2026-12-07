# PLACEHOLDER — Do not use as a real character asset

This directory is reserved for the rigged player character GLB.

## Required file
`public/assets/characters/eli-navigator.glb`

## Specification (see src/data/characters/character-glb-brief.md)
- Format: glTF 2.0 / GLB, binary, Y-up, meters scale
- Pivot at feet, origin at character base
- Clean, named PBR materials (roughness/metalness)
- Animation clips: idle, walk, jog, sprint, turn-left, turn-right, stumble
- Humanoid rig with left leg, right leg, left arm, right arm, torso bones
- Original design only — no copyrighted characters or branding

## Integration (already coded)
Once you place `eli-navigator.glb` here, the following code is ready:
1. `src/actors/CharacterController.js` — `makeHumanoid()` can be replaced with a GLB loader
2. `src/actors/AnimationGraph.js` — already maps idle/walk/jog/sprint states
3. `src/engine/CameraController.js` — shoulder offset/height ready to adjust

## How to create the asset
Use Blender (free):
1. Model a humanoid character (original design, no GTA/protected likeness)
2. Rig with a humanoid skeleton
3. Animate: idle, walk, jog, sprint cycles
4. Export as GLB (.glb), Y-up, meters
5. Save as `public/assets/characters/eli-navigator.glb`