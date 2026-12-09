# SOLARA BAY: AFTERGLOW — Asset Production Bible v2.0

This is the production handoff for original visual, animation, UI and audio assets. It supplements `MASTER_BUILD_PLAN.md` and `V2_EXPANSION.md`. The live 3D world must use actual runtime-ready assets; concept art, SVG diagrams and screenshots are not substitutes for models, collision, navigation or animation.

## 1. Current included visual assets

| File | Type | Purpose | Current status |
|---|---|---|---|
| `public/assets/solara-bay-key-art.png` | Generated raster image | Original coastal-city key art and mood reference | Included; not a 3D environment |
| `public/assets/solara-bay-key-art.webp` | WebP derivative | Optimized menu/background art | Included |
| `public/assets/solara-mark.svg` | SVG | Original emblem | Included |
| `public/assets/solara-wordmark.svg` | SVG | Original title lockup | Included |
| `public/assets/ui-icons.svg` | SVG sprite | Existing generic UI symbols | Included |
| `public/assets/solara-world-layout.svg` | SVG diagram | Seven-district layout concept | Included; not scale-accurate |
| `public/assets/gameplay-icons.svg` | SVG symbol sheet | Player/world/transport/gameplay symbols | Included |

The current procedural character, vehicles and environment in `src/main.js` are prototype geometry. Production 3D assets, character rigs, animation clips, PBR materials and audio have not been delivered yet.

## 2. Art direction lock

**Setting:** Original fictional coastal city, 1986.  
**Palette:** sunset amber, coral, dusty rose, petrol blue, deep navy and restrained neon violet.  
**Materials:** believable painted metal, sun-faded concrete, asphalt, glass, tile, wood, brushed metal, fabric and tropical foliage. Do not make every surface glossy.  
**Shape language:** rounded coastal modernism, older market architecture, industrial port machinery, hillside villas and distinctive original street furniture.  
**Lighting:** warm low-angle sunlight, readable night pools, controlled neon, atmospheric depth and art-directed reflections.  
**Originality:** do not imitate a named game, real brand, film vehicle, famous character or recognizable copyrighted composition.

## 3. Asset pipeline and naming

Recommended naming pattern:

```text
SB_[CATEGORY]_[ID]_[SHORT_NAME]_[VARIANT]_[LOD].ext
```

Examples:

```text
SB_CHR_001_ELI_NAVARRO_A.glb
SB_VEH_001_MARINA_COUPE_RED_LOD0.glb
SB_ENV_014_BOARDWALK_LAMP_LOD1.glb
SB_PROP_022_PORT_CRATE_BLUE_LOD0.glb
SB_ANIM_001_HERO_LOCOMOTION.glb
SB_UI_004_MISSION_MARKER.svg
SB_AUD_012_MARINA_AMBIENCE_LOOP.ogg
```

Every production asset gets a manifest row with:

- Stable asset ID and display name.
- Category and gameplay purpose.
- Source file and runtime export path.
- Creator/source and license/ownership notes.
- Scale, forward axis, pivot and coordinate convention.
- Geometry count, material count, texture dimensions/formats and approximate memory.
- Collision proxy and LOD files.
- Rig and animation clips where applicable.
- Import/runtime validation result and known issues.
- Required game version and dependencies.

Keep editable originals. Never overwrite a source asset with a compressed runtime export.

## 4. Technical asset standards

### 4.1 Models

- Blender source or another editable 3D source; runtime GLB/glTF 2.0.
- Y-up and project forward-axis convention documented per asset; apply transforms before export.
- Clean topology, sensible smoothing, correct normals, named materials and stable pivots.
- Separate high-detail render mesh from low-cost collision proxy.
- Create at least two LOD levels for frequently visible/large world assets; choose LOD distances by measured screen-space size.
- Avoid unnecessarily high polygon counts and multiple materials on small props.
- Characters and animated objects need tested rigs, consistent bone naming and documented retargeting rules.

### 4.2 Materials and textures

- PBR base colour, normal, roughness, metallic and ambient occlusion only where relevant.
- Avoid baking direct sunlight into reusable material textures.
- Provide texture-size variants for quality presets; compress to suitable GPU formats after testing the deployment path.
- Use shared material atlases/trim sheets only when they preserve visual clarity and reduce draw calls.
- Avoid relying on huge uncompressed PNG textures in runtime scenes.

### 4.3 Animation

- Animation source and runtime clips must be identifiable and versioned.
- Document loop flag, duration, root-motion policy, event markers and transition constraints.
- Locomotion uses blends rather than hard-coded position jumps.
- Use animation LOD for distant crowds; high-quality IK/facial updates are reserved for close/important actors.
- Missing clips must fall back gracefully and produce a development warning, not crash gameplay.

### 4.4 SVG and UI assets

- SVG `viewBox`, semantic IDs, clean paths and consistent visual weight.
- No remote references, external font dependencies, embedded raster images or expensive filters.
- Icon meaning must be distinguishable without relying on colour alone.
- Keep source SVG and a preview sheet. Check accessibility labels in the UI layer.

### 4.5 Audio

- Keep WAV or other lossless source where practical; generate compressed runtime versions.
- Record duration, sample rate, bit depth, loudness target, loop points and channel layout.
- Use original or properly licensed material only. Document license and distribution territory.
- Use audio event IDs so gameplay code does not reference filenames directly.

## 5. Exact generation prompt templates

### 5.1 Original character concept sheet (image/concept tool)

```text
Create an original production design concept sheet for SOLARA BAY: AFTERGLOW, a fictional coastal city game set in 1986. Character: [NAME / ROLE]. Show front, side, back and three-quarter views, plus a face/gear detail panel and a small neutral colour palette. Define age-appropriate adult character design, silhouette, clothing layers, footwear, accessories, material types and practical range of motion. Neutral studio background, consistent proportions and clear orthographic-like views. Do not imitate any existing game/film character, celebrity, real-world uniform insignia or brand. This is a 2D design reference only; do not claim it is a rigged 3D model.
```

### 5.2 Production character model brief

```text
Create an original game-ready character asset for SOLARA BAY: AFTERGLOW.
Asset ID: [ID]. Character: [NAME/ROLE]. Use: [player / story NPC / crowd / police / service role].
Deliver an editable source project and runtime GLB with clean topology, correct scale, neutral A-pose/T-pose, consistent skeleton, named materials, UVs and PBR textures. Include collision capsule dimensions, LOD variants, facial/cloth parts only where useful, and animation retarget compatibility.
Required checks: model opens in Blender, scale/orientation are correct, normals are valid, no hidden duplicate meshes, skeleton deforms at shoulders/elbows/hips/knees, feet remain planted on sample walk/run clips, material count and texture memory are recorded. Provide the actual file or a runnable Blender Python generator; never return only a beauty render and call it a finished model.
```

### 5.3 Original vehicle concept sheet

```text
Design an original [VEHICLE CLASS] for SOLARA BAY: AFTERGLOW, a fictional 1986 coastal metropolis. Create a distinctive silhouette with front, rear, left, right and three-quarter views. Show wheelbase, proportions, windows, lights, bumpers, interior/dashboard hints and three original paint options. The design should feel period-appropriate but not resemble a recognizable real vehicle or a copyrighted game vehicle. Include notes for gameplay role, handling feel, damage zones and material separation. Concept art is not a runtime 3D model.
```

### 5.4 Vehicle production model brief

```text
Create a production-ready original [VEHICLE] model for SOLARA BAY: AFTERGLOW.
Asset ID: [ID]. Handling class: [CLASS]. Scale: metres. Forward axis: project convention.
Deliver editable source and GLB runtime model with clean exterior silhouette, wheel pivots, steering pivots, separate glass/light/material zones, sensible interior detail for the intended camera distance, damage-part separation where appropriate, low-cost collision proxy and LODs. Document mass/centre-of-mass tuning reference, wheel radius/width, suspension travel, seat/entry/exit points, light sockets, audio event hooks and texture memory. Include a validated turntable and in-game test. Do not model a real or famous branded vehicle one-to-one.
```

### 5.5 Modular building / district kit prompt

```text
Create an original modular architecture kit for [DISTRICT] in SOLARA BAY: AFTERGLOW. Provide compatible wall, corner, window, door, roof, balcony, awning, stair, shopfront and facade modules using a shared metre-based grid. Define snap points, pivots, material slots, collision proxies, LODs and variation rules. The kit must support multiple original buildings without obvious repetition. Match the project's coastal 1986 visual identity and do not reproduce a famous real-world landmark or copyrighted game map. Deliver editable source and GLB modules, not only a rendered street scene.
```

### 5.6 Props and street furniture prompt

```text
Create an original reusable prop for SOLARA BAY: AFTERGLOW: [PROP]. Define scale, interaction state if any, material zones, pivot, collision proxy, breakable parts if designed, LOD and placement rules. The prop must read clearly at gameplay camera distance and use a restrained number of materials. Deliver source + GLB + small thumbnail + manifest metadata. Do not use real brand marks or copied game props.
```

### 5.7 PBR material prompt

```text
Create a seamless, tileable PBR material for SOLARA BAY: AFTERGLOW: [MATERIAL / SURFACE]. Provide base colour, tangent-space normal, roughness and metallic (only if appropriate), plus optional packed AO. No baked directional light, shadows, perspective, text, logos or objects. Keep texel density and scale realistic. Provide source and runtime-compressed variants, texture dimensions, colour-space notes and license/source metadata. Inspect tile seams before delivery.
```

### 5.8 Character animation prompt

```text
Create an original animation set for the SOLARA BAY character rig [RIG ID]. Required clips: [LIST]. Define start/end poses, loop flags, duration, root-motion policy, foot-contact timing, blend compatibility, event markers and constraints. Preserve anatomy and rig proportions across every clip. Include neutral preview poses and test transitions between idle/walk/run/stop/turn. Deliver animation source and a GLB with named clips, or a runnable procedural animation script if binary output is unavailable. Do not claim motion capture or facial performance unless actually produced.
```

### 5.9 Vehicle animation prompt

```text
Create a vehicle animation specification and clips for [VEHICLE ID]: wheel rotation, steering, suspension compression, body roll, door open/close, hood/trunk if present, light states, damage states and water bob where relevant. Define attachment points, coordinate axes, event triggers, ranges and LOD fallbacks. Keep gameplay physics authoritative; visual animation must not move the collision body independently. Deliver named clips or a runnable generation script and test report.
```

### 5.10 District concept art prompt

```text
Create original district concept art for SOLARA BAY: AFTERGLOW. District: [NAME]. Time: [DAWN/DAY/SUNSET/NIGHT]. Camera: [STREET LEVEL / AERIAL / LANDMARK VIEW]. Show original architecture, signage, vegetation, traffic, pedestrians and street furniture. Match the project palette and coastal 1986 atmosphere. Communicate navigation, road widths, pedestrian routes, skyline layers, material mood and recognizable original landmarks. Do not reproduce another game's layout or a recognizable copyrighted composition. The image is a design reference, not a runtime world texture.
```

### 5.11 Visual effects prompt

```text
Design an optimized real-time effect for SOLARA BAY: AFTERGLOW: [RAIN / WATER SPLASH / TYRE SMOKE / DUST / SPARK / FIRE / EXHAUST]. Specify spawn event, lifetime, scale, motion, lighting, material, pool strategy, distance culling, quality fallbacks, transparency approach and measured GPU/CPU budget. It must remain readable at the gameplay camera distance and must not use expensive per-particle physics for ambient effects. Deliver shader/material or particle code plus a test scene.
```

### 5.12 UI icon prompt

```text
Create an original SVG icon for SOLARA BAY: AFTERGLOW: [ICON PURPOSE]. Use a 24x24 viewBox, currentColor-compatible paths, consistent rounded joins/caps, no fonts, no external references, no raster embedding and no proprietary marks. Provide semantic symbol ID, clear silhouette at 16/20/24 pixels, high-contrast legibility and an accessible text label recommendation. Add it to the shared icon sprite only after checking for duplicate meaning.
```

### 5.13 Audio asset prompt

```text
Create an original audio production brief for SOLARA BAY: AFTERGLOW: [ASSET / SCENE]. Describe sound source, distance, environmental context, duration, loop points, variations, loudness target, sample rate/bit depth, runtime format, mixer bus and concurrency rules. Music must be original or properly licensed; do not imitate a known track, artist, film score or radio station. Deliver source audio or a clearly marked pending brief, plus ownership/license metadata.
```

## 6. Asset production order

1. One player character rig + locomotion set.
2. One reference vehicle with exterior, collision and wheel/steering animation.
3. One complete street/building modular kit for Marina Crescent.
4. Traffic light, lamp, sign, palm, curb, road marking and sidewalk assets.
5. One story NPC and one crowd archetype with shared rig strategy.
6. One functional interior kit (garage or safehouse).
7. One boat and shoreline/dock kit after water systems pass.
8. District-specific prop and facade variants.
9. Additional vehicle classes, cast, interior and environment asset families.
10. Weather, particles, audio and UI animation polish.

Do not create hundreds of unrelated assets before the import, LOD, material and validation pipeline is working.

## 7. Definition of asset-ready

An asset is production-ready only when its source and runtime files exist, the file opens, the scale/orientation are correct, the runtime import succeeds, collision/animation behaves as designed, LODs work, memory cost is measured, it has been used in a real gameplay scene, and license/source metadata is complete.

---

## V3 asset provenance and validation additions

See `CONTENT_AUTHORING_KIT.md` for the asset manifest record format and `public/assets/asset-manifest.json` for the manifest of files currently included. The manifest records paths, byte sizes and SHA-256 values; run `python tools/validate_project_assets.py` to verify those values and parse the SVG files.

A manifest hash confirms file integrity only. It does not prove the asset is visually finished, correctly optimized, licensed for every use, connected to the game runtime, or suitable as a production 3D model. Every GLB, audio file, font, image and SVG added in future milestones needs provenance, license review, runtime validation and an entry in `ASSET_LICENSES.md`.


## V3 architecture planning visual

`public/assets/world-systems-architecture-v3.svg` is an original planning diagram of intended game layers. It is included as SVG source in the V3 master document. It is not a representation of implemented runtime modules.
