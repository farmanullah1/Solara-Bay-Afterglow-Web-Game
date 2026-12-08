# Character Blender Export Specification (Solara Bay: Afterglow)

## Purpose
This is the authoring/export spec for the eventual **original authored player character** that replaces the temporary procedural rig in `src/actors/CharacterModel.js`. It is intentionally not a placeholder asset and not a still image, concept-art plane, or linked illustration presented as a 3D game asset. Until an authored character exists, the game uses the temporary rig defined in `CharacterModel.js`, which is a real skeleton-driven rig built in code.

## Source model requirements
- Model the player character originally in Blender (or an equivalent 3D tool). Do not import, trace, remix, or derive the skeleton, proportions, outfit silhouettes, or face from a copyrighted or unlicensed character.
- Keep the model original in silhouette, proportions, outfit shapes, and facial identity. Broad genre readability (a person you can see at third-person distance) is fine; protected expression is not.

## Scene setup
- Units: meters, 1 Blender unit = 1 meter.
- Model height: roughly 1.72–1.82 m for the player character (tune per outfit if needed).
- Pivot/origin: the root bone or armature origin should sit at the character’s base/feet center, not at a random offset. The exported character should stand on the ground plane at Y = 0.
- Scale: apply scale before export (`Ctrl+A → Scale`). Export at real-world scale; do not ship a character at an arbitrary scale and fix it in code.

## Skeleton
- Use a clean, human-readable armature with consistent bone naming. Prefer clear names such as `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Shoulder_L/R`, `UpperArm_L/R`, `LowerArm_L/R`, `Hand_L/R`, `UpperLeg_L/R`, `LowerLeg_L/R`, `Foot_L/R`.
- Keep the bone hierarchy simple for gameplay use: hips → spine → chest → neck → head, plus left/right arm and leg chains. Add a dedicated face/head control bone only if facial idle motion will actually be used at gameplay distance; otherwise do not spend authoring time on facial bones that will not read at third-person camera distance.
- Avoid excessive bone count for a gameplay character. This is an action-driving game, not a close-up cinematic portrait.
- Keep bone orientations consistent so an animation exported from the same rig retargets cleanly.

## Named materials
- Use named materials on the character. Do not rely on unnamed/default materials for the parts the game needs to vary at runtime (body, pants, shoes, top, outer layer, face/skin).
- Prefer one material per outfit layer where the game may recolor or swap variants. If the project later uses material variants or slots, those slots should map to named materials, not to internal unnamed material indices guessed by the loader.
- Keep material count reasonable. A gameplay character does not need a unique material per triangle.

## Scale and proportions
- Model the character at real-world scale. The exported mesh should not require a corrective scale in the engine to look human-sized.
- Keep limb lengths, torso length, and head size in human-readable proportion. Readability at third-person distance matters more than millimeter-accurate anatomy.

## Correct pivots for gameplay
- The upper-body aim chain should rotate around a sensible shoulder pivot so aiming does not look like it swings from the neck or the pelvis.
- The legs should rotate around the hips/upper-leg joints, not around the feet centers.
- If an outfit adds a cloak, jacket, or long layer, make sure extra pieces are parented to the same skeleton so they move with the body during locomotion and aiming.

## Animation clips
- Author the following clips on the same rig when the character is ready to replace the temporary clips:
  - `idle`
  - `walk`
  - `jog`
  - `sprint`
  - `jump`
  - `crouch`
  - `prone`
  - `turn`
  - `start`
  - `stop`
  - `stumble`
  - `enter_vehicle`
  - `exit_vehicle`
  - `aim`
  - `hit_reaction`
- Each clip should be a clean, loopable animation where applicable. Loops should match at the start/end pose for locomotion idle/loop states.
- Clips should be authored at a sensible sample rate and consistent length so the engine can normalize playback speed per locomotion state.
- Keep the upper-body aim clip compatible with lower-body locomotion: the aim clip should drive the shoulders/arms/head while leaving the hips/legs free for the locomotion layer to animate. If the rig cannot cleanly separate upper and lower body, document that limitation here and keep the aim layer minimal.

## Export settings
- Export as GLB/glTF 2.0.
- Keep the export deterministic and clean: apply transforms, include the armature, include meshes, include named materials.
- Do not ship remote textures or runtime-generated placeholders as if they were authored assets. If a texture is not ready, mark it pending in `ASSET_LICENSES.md` rather than substituting a fake final look.
- If compression is used (KTX2/Basis, Draco, Meshopt), record the choice in `ASSET_LICENSES.md` and make sure the runtime can load it. Do not add compression until the load/decode cost is measured and understood.

## Texture and material conventions
- Use PBR materials appropriate to the stylized 80s-pastel look: avoid making every surface glossy and avoid crushing shadow detail.
- Keep texture resolution appropriate to the projected screen size of a gameplay character. Do not author hero close-up textures for a character that is usually seen at third-person distance.
- Keep the face texture subtle enough that it still reads as an identity at gameplay distance without requiring expensive facial animation.

## Outfit/wardrobe
- Design outfits so the wardrobe system can swap them through property/slot changes. If outfits differ by material color, a material slot is enough; if they differ by mesh shape (jacket vs no jacket, long coat vs short top), model those as separate mesh pieces on the same skeleton so the wardrobe change stays animatable.
- Make the default outfit readable at third-person distance: silhouette first, detail second.

## Facial identity and idle motion
- Facial identity should read at gameplay distance without expensive animation. Subtle is acceptable; detailed close-up facial acting is not the target for the gameplay camera.
- If facial idle motion (breathing, weight shift, look-at) is implemented, keep it cheap and visible only when it actually reads at gameplay distance. Do not spend frame time on facial animation that is invisible at the normal camera distance.

## Migration from the temporary rig
- When an authored character is imported, `CharacterModel.js` becomes the loader for the authored GLB and the temporary rig is retired as the default. Until then, `CharacterModel.js` remains a real, original, skeleton-driven procedural rig, not a fake 2D asset.
- The engine-side animation layer in `CharacterAnimator.js` is built to drive clips from either a temporary procedural clip registry or authored clips, so the game should not require a full authored character before the animation system works.

## Documentation and licensing
- Record source, license, attribution, and modification for the authored character and its textures in `ASSET_LICENSES.md`.
- Never ship the character with an unknown license or as an unknown-origin asset. If the character is not ready, mark it pending rather than shipping a fake finished asset.
