# Solara Bay: Afterglow — City Generation Implementation Plan

**Source:** Prompts.tx (Sections 3, 13.5, 17) + existing codebase audit
**Target:** Three.js 0.187, Vite 8.4.1, Node 22.12+
**Current State:** Working vertical slice (Marina Crescent district, basic streaming, 1 mission)

---

## Executive Summary

This plan breaks the city generation system into **8 sequential slices** that build on the existing Marina Crescent foundation. Each slice delivers a playable vertical increment. The first 3 slices complete Marina Crescent as the reference district; slices 4-7 expand to the remaining 6 districts; slice 8 adds interiors and persistence.

**Key principle from Prompts.tx §17:** "Do not scale to seven districts before one representative district passes the vertical-slice gates."

---

## Slice 1: Marina Crescent Vertical Slice — Polish & Complete (Week 1-2)

**Goal:** Marina Crescent passes all vertical-slice gates: readable landmarks, sidewalks, intersections, shop fronts, waterfront, road signs, lighting, street props, one mission interior.

### 1.1 District Kit System (New Module)
**File:** `src/world/DistrictKit.js`

Create a reusable kit of modular pieces per district:
```javascript
// Per-district configuration object
{
  id: 'marina-crescent',
  name: 'Marina Crescent',
  palette: { primary: 0xffb58d, accent: 0xff3fa4, neon: [0x00f0ff, 0xff3fa4, 0xffb347] },
  buildingHeightRange: [15, 48],
  palmDensity: 0.8,
  storefrontTypes: ['cafe', 'club', 'marina-shop', 'hotel'],
  roadStyle: 'coastal-boulevard',
  sidewalkMaterial: 'boardwalk',
  waterfront: true,
  landmarks: ['club-afterglow', 'solara-marina-sign', 'stunt-ramps']
}
```

**Components to author:**
- Road segments: straight, curve-90, T-junction, 4-way, roundabout
- Intersections: with crosswalks, traffic lights, stop lines
- Sidewalks: standard, boardwalk, wide-promenade
- Storefront modules: 4m, 8m, 12m widths with configurable signage
- Modular façades: base, mid, crown pieces (Art Deco, Modern, Brutalist)
- Street furniture: benches, bins, planters, phone booths, bus stops, vendor carts
- Lighting: streetlights, wall sconces, neon tubes, signage
- Props: palm trees (3 variants), parked cars, yachts, stunt ramps

**Deliverable:** `DistrictKit` class with `buildDistrict(bounds, config)` returning `{ renderGroup, collisionMeshes, roadGraph, spawnPoints }`

### 1.2 Marina Crescent Rebuild with District Kit
**Files:** `src/world/WorldBuilder.js` (refactor), `src/world/DistrictKit.js`

- Replace procedural building loop with `DistrictKit.buildDistrict()`
- Separate collision meshes from render meshes (simple boxes for collision, detailed for render)
- Ensure minimap road graph matches visible layout exactly
- Add readable landmarks: Club Afterglow (neon), Solara Marina sign, pier, stunt ramps
- Add 20+ instanced street props (benches, bins, planters, vendor carts)
- Add 30+ palm trees with instancing
- Add road signage (street names, direction arrows, speed limits)

### 1.3 Neon & Bloom System
**Files:** `src/engine/PostProcessor.js`, `src/ui/settings/SettingsSystem.js`, `src/world/DistrictKit.js`

- Neon material factory: `createNeonMaterial(color, intensity)` with emissive + bloom threshold tuning
- Settings toggle: `neonBloomIntensity` (0.5-2.0) separate from global bloom strength
- Apply to: Club Afterglow sign, storefront neon tubes, rooftop strips, vertical signs
- **Gate:** Bloom reads as glow, not washed-out screen — test at night (gameSeconds 20:00-05:00)

### 1.4 Mission Interior — Garage/Safehouse
**Files:** `src/world/InteriorSystem.js` (new), `src/gameplay/MissionSystem.js`

- Interior loading: separate scene, own lighting, own collision
- Entry/exit: portal trigger at garage door (existing garage at -45, 0, 2)
- Interior: garage bay, weapon rack, wardrobe, save point
- Unload cleanly on exit (dispose geometries, materials, lights)
- Persistent state: owned vehicles, weapons, outfit persist across loads

**Vertical-Slice Gate Checklist:**
- [ ] Marina Crescent loads in <3s on Medium preset
- [ ] 60 FPS driving through district at 40 km/h
- [ ] Minimap matches visible roads 1:1
- [ ] Neon signs glow correctly at night (no bloom washout)
- [ ] Mission interior loads/unloads without memory leak
- [ ] All street props instanced (single draw call per type)

---

## Slice 2: Core Systems — Day/Night, Water, Skybox, Streaming (Week 2-3)

**Goal:** Coherent time-of-day driving all lighting, fog, emissive signage, window lights, water.

### 2.1 DayNightSystem (New Module)
**File:** `src/world/DayNightSystem.js`

Single source of truth for time-of-day state:
```javascript
{
  gameSeconds: 0,           // 0-86400
  sunDirection: vec3,       // normalized
  sunColor: color,          // interpolated
  sunIntensity: float,      // 0-4
  moonDirection: vec3,
  moonIntensity: float,
  skyGradient: { horizon, mid, zenith }, // day/night/twilight
  fogColor: color,
  fogDensity: float,
  envMapIntensity: float,
  windowLitThreshold: float,  // % of windows lit
  neonIntensity: float,       // 0-1 multiplier
  streetlightOn: boolean
}
```

- Drive: `Renderer.sun`, `Renderer.hemi`, `Renderer.skyDome.uniforms`, `WeatherSystem`, `WorldBuilder` window materials, `PostProcessor.bloom`, streetlight point lights
- 24-minute day cycle (configurable), smooth dawn/dusk transitions
- Star field at night (existing sky shader has this)

### 2.2 Water System Upgrade
**Files:** `src/world/WaterSystem.js` (new), `src/world/WorldBuilder.js`

- Animated normal maps (2-3 layers, different speeds/scales)
- Fresnel reflection with skybox + sun/moon
- Shoreline foam with animated crests
- Quality tiers:
  - **High:** 3 normal layers, full fresnel, foam, SSR
  - **Medium:** 2 normal layers, basic fresnel, foam
  - **Low:** 1 normal layer, cubemap reflection, no foam
- Shoreline rules: swimming allowed zones, boat launch ramps, water damage volume (deep water >50m from shore)

### 2.3 World Streaming — 256m Chunks
**Files:** `src/world/WorldStreamer.js` (refactor), `src/world/Chunk.js` (new)

- Chunk size: 256m × 256m (profiling will finalize)
- 4×4 grid covers 1024×1024 world (7 districts + ocean)
- Active ring: 1-chunk radius around player (9 chunks active)
- Async adjacent-chunk streaming with `requestIdleCallback` / `scheduler.postTask`
- LOD levels per chunk: `near` (full), `mid` (simplified), `far` (impostors)
- Loading budget: max 5ms/frame for asset decode; cancel/guard async loads
- Persistent state record for mission-critical + player-owned entities outside active region

### 2.4 Distant LOD City Silhouette
**Files:** `src/world/SkylineSystem.js` (new), `src/world/WorldBuilder.js`

- Impostor billboards beyond streaming ring (1km+)
- Simplified mesh LOD: single box per building cluster
- Atmospheric haze: `FogExp2` density increases with distance
- Never load full geometry for unreachable districts (Glassline, Coral Keys, etc.)
- Skyline visible from Marina Crescent waterfront

---

## Slice 3: District Kit — Modular Pieces & Prop Instancing (Week 3-4)

**Goal:** Reusable district kit that Marina Crescent uses; other districts will compose from same kit.

### 3.1 Modular Storefront & Façade System
**File:** `src/world/ModularFacade.js` (new)

```javascript
// Storefront definition
{
  width: 4 | 8 | 12,
  style: 'art-deco' | 'modern' | 'brutalist' | 'mediterranean',
  signage: { type: 'neon-tube' | 'channel-letters' | 'awning', text: string, color: color },
  windowPattern: 'regular' | 'irregular' | 'storefront-glass',
  roofType: 'flat' | 'parapet' | 'mansard'
}
```

- Procedural façade texture generation per style (canvas-based, cached)
- Window atlas: lit/unlit variants driven by DayNightSystem
- InstancedMesh for repeated storefronts

### 3.2 Street Furniture Kit
**File:** `src/world/StreetFurnitureKit.js` (new)

Instanced props with shared materials:
| Prop | Variants | Instance Count Target |
|------|----------|----------------------|
| Palm trees | 3 (coconut, date, fan) | 200+ |
| Benches | 2 (wood, metal) | 100+ |
| Trash bins | 2 | 80+ |
| Planters | 3 | 60+ |
| Phone booths | 1 | 20+ |
| Bus stops | 2 (shelter, pole) | 30+ |
| Vendor carts | 3 (food, newspaper, souvenir) | 25+ |
| Streetlights | 2 (modern, vintage) | 150+ |
| Traffic lights | 1 | 50+ |
| Road signs | 10+ types | 100+ |

### 3.3 Road & Sidewalk Segments
**File:** `src/world/RoadSegments.js` (new)

- Straight (10m, 20m, 30m)
- Curve 90° (inner/outer radius)
- T-junction, 4-way, roundabout
- Crosswalk markings (instanced)
- Lane dashes (instanced)
- Sidewalk: standard (3m), promenade (8m), alley (1.5m)

### 3.4 Collision/Render Separation
- Render meshes: detailed, instanced, with materials
- Collision meshes: simple boxes/cylinders, separate layer, not rendered
- Road graph generated from segment placement (source of truth for AI, minimap)

---

## Slice 4: District Expansion — Old Lantern & Glassline (Week 4-6)

**Goal:** Two more districts playable, composed from district kit.

### 4.1 Old Lantern (Dense Pedestrian District)
**Config:** `src/data/districts/old-lantern.js`

```javascript
{
  id: 'old-lantern',
  name: 'Old Lantern',
  bounds: { x: [-126, 0], z: [-126, 0] }, // SW quadrant
  palette: { primary: 0x8d9ca6, accent: 0xc6b78f, neon: [0xffb347, 0x7b61ff] },
  buildingHeightRange: [12, 28],
  palmDensity: 0.2,
  storefrontTypes: ['cafe', 'antique', 'bookshop', 'gallery', 'lantern-maker'],
  roadStyle: 'narrow-cobblestone',
  sidewalkMaterial: 'brick-paver',
  waterfront: false,
  landmarks: ['lantern-square', 'clock-tower', 'covered-market'],
  pedestrianOnlyZones: [{ x: [-30, 10], z: [-30, 10] }],
  alleywayDensity: 0.6
}
```

- Narrow streets, dense buildings, alleyways
- Pedestrian-only zones (traffic AI avoids)
- Covered market interior (mission-critical)
- Lantern-style streetlights (warm, lower height)
- Reduced vehicle traffic, high pedestrian density

### 4.2 Glassline (High-Rise Corporate)
**Config:** `src/data/districts/glassline.js`

```javascript
{
  id: 'glassline',
  name: 'Glassline',
  bounds: { x: [0, 126], z: [-126, 0] }, // SE quadrant
  palette: { primary: 0x5f9ca7, accent: 0xc4a4a0, neon: [0x00f0ff, 0x44ff88] },
  buildingHeightRange: [40, 120],
  palmDensity: 0.1,
  storefrontTypes: ['lobby', 'cafe', 'luxury-retail', 'skybar'],
  roadStyle: 'wide-boulevard',
  sidewalkMaterial: 'polished-stone',
  waterfront: false,
  landmarks: ['glass-spire', 'corporate-plaza', 'heliport'],
  skywayNetwork: true  // elevated pedestrian bridges
}
```

- Tall buildings (instanced crowns + spires)
- Glass curtain walls (high reflectivity, low roughness)
- Wide roads, dedicated turn lanes
- Skyways between buildings (pedestrian only)
- Helipad on tallest building (mission location)

### 4.3 District Transition Zones
- Seamless boundaries: shared road segments at district edges
- Visual transition: palette blend over 50m
- Streaming: adjacent chunks load with neighbor district config

---

## Slice 5: District Expansion — Palmetto Heights, Breakwater Works, Sunfield (Week 6-8)

### 5.1 Palmetto Heights (Residential Hills)
```javascript
{
  id: 'palmetto-heights',
  name: 'Palmetto Heights',
  bounds: { x: [-126, 0], z: [0, 126] }, // NW quadrant
  palette: { primary: 0xb0a49a, accent: 0x849b93, neon: [0xffdd44] },
  buildingHeightRange: [8, 20],
  palmDensity: 0.6,
  storefrontTypes: ['corner-store', 'diner', 'laundromat'],
  roadStyle: 'curved-hill',
  sidewalkMaterial: 'concrete',
  waterfront: false,
  landmarks: ['overlook-park', 'water-tower', 'mansion-row'],
  elevationMap: 'hills'  // terrain modulation
}
```
- Winding roads following contours
- Elevation changes (terrain mesh modulation)
- Mansions on hilltops (unique models)
- Overlook park with coastline view

### 5.2 Breakwater Works (Industrial Port)
```javascript
{
  id: 'breakwater-works',
  name: 'Breakwater Works',
  bounds: { x: [126, 252], z: [-126, 126] }, // East of main city
  palette: { primary: 0x4a5560, accent: 0x2c3540, neon: [0xff66aa] },
  buildingHeightRange: [10, 30],
  palmDensity: 0.0,
  storefrontTypes: ['warehouse-office', 'dock-cafe', 'chandlery'],
  roadStyle: 'heavy-duty',
  sidewalkMaterial: 'asphalt',
  waterfront: true,
  landmarks: ['container-cranes', 'grain-silos', 'dry-dock', 'fuel-depot'],
  heavyVehicleRoutes: true
}
```
- Container cranes (animated, instanced)
- Warehouses with loading docks
- Rail lines (visual only)
- Heavy truck traffic AI
- Water access for boats

### 5.3 Sunfield (Airstrip)
```javascript
{
  id: 'sunfield',
  name: 'Sunfield',
  bounds: { x: [-252, -126], z: [-126, 126] }, // West of main city
  palette: { primary: 0x9e95ba, accent: 0xd4c5b0, neon: [0x7b61ff] },
  buildingHeightRange: [6, 15],
  palmDensity: 0.3,
  storefrontTypes: ['hangar-cafe', 'flight-school', 'fuel-shack'],
  roadStyle: 'service-road',
  sidewalkMaterial: 'gravel',
  waterfront: false,
  landmarks: ['control-tower', 'runway', 'hangars', 'windsock'],
  runway: { x: [-240, -140], z: [-30, 30], heading: 90 }
}
```
- Runway (flat, long, marked)
- Hangars (large simple boxes)
- Control tower (unique model)
- Light aircraft traffic (ambient, not controllable yet)
- Service roads around perimeter

---

## Slice 6: District Expansion — Coral Keys (Island Chain) (Week 8-9)

### 6.1 Coral Keys (Island Chain)
```javascript
{
  id: 'coral-keys',
  name: 'Coral Keys',
  bounds: { x: [-126, 126], z: [126, 252] }, // North, offshore
  palette: { primary: 0x5f9ca7, accent: 0xffb58d, neon: [0x00f0ff, 0x44ff88] },
  buildingHeightRange: [4, 12],
  palmDensity: 1.2,
  storefrontTypes: ['tiki-bar', 'dive-shop', 'bait-tackle'],
  roadStyle: 'causeway',
  sidewalkMaterial: 'boardwalk',
  waterfront: true,
  landmarks: ['lighthouse', 'reef-pier', 'shipwreck', 'tiki-village'],
  islands: [
    { name: 'key-largo', center: [0, 180], radius: 40 },
    { name: 'key-west', center: [60, 210], radius: 30 },
    { name: 'key-east', center: [-60, 210], radius: 30 }
  ],
  causeways: [ { from: 'mainland', to: 'key-largo' }, { from: 'key-largo', to: 'key-west' }, ... ]
}
```
- Island terrain (procedural, low poly)
- Causeways with bridges (instanced segments)
- Shallow water between islands (different water shader params)
- Boat-only access to some keys
- Lighthouse with rotating beacon (emissive animation)

---

## Slice 7: World Layout Principles & Navigation (Week 9-10)

**Goal:** City feels navigable, learnable, with multiple route choices.

### 7.1 Landmark Placement System
**File:** `src/world/LandmarkPlacer.js` (new)

- Primary landmarks: visible from 500m+ (spires, cranes, lighthouse, water tower)
- Secondary landmarks: district markers (clock tower, marina sign, corporate plaza)
- Tertiary: street-level (unique storefront, park, fountain)
- Minimap icons auto-generated from landmark registry

### 7.2 Route Graph & Shortcuts
- Primary arterial roads: 2-3 per district, connect to neighbors
- Secondary streets: grid within districts
- Alleyways: pedestrian/vehicle shortcuts (narrow, one-way)
- Pedestrian cut-throughs: parks, building passages, skyways
- Hidden shortcuts: service roads, maintenance tunnels, rooftop paths
- Travel time targets: <90s between early-game mission locations

### 7.3 Mission-Critical Location Placement
- Garage: central, accessible from 3 districts
- Safehouses: one per district, near district landmark
- Mission contacts: on primary arterials, visible from road
- Police stations: district edges, visible
- Hospitals: central, one per 2 districts

### 7.4 Vehicle Variety by District
| District | Dominant Traffic | Special |
|----------|------------------|---------|
| Marina Crescent | Sports, convertibles | Yachts, speedboats |
| Old Lantern | Compacts, vintage | Vespas, bicycles |
| Glassline | Sedans, luxury | Limousines, executive |
| Palmetto Heights | Sedans, SUVs | Station wagons |
| Breakwater Works | Vans, trucks | Forklifts, cranes |
| Sunfield | Trucks, jeeps | Light aircraft (ambient) |
| Coral Keys | Golf carts, boats | Water taxis |

---

## Slice 8: Interiors & Persistence (Week 10-11)

### 8.1 Interior System
**File:** `src/world/InteriorSystem.js` (expand from Slice 1.4)

```javascript
class InteriorSystem {
  // Load interior by ID
  async loadInterior(id, entryPortal) { }
  
  // Unload current interior
  unloadInterior() { }
  
  // Register mission-critical interior
  registerMissionInterior(id, data) { }
  
  // Save/load interior state (owned items, progression)
  toSaveData() { }
  fromSaveData(data) { }
}
```

**Interior Types:**
1. **Garage** — vehicle storage, repair, customization (exists)
2. **Safehouse** — save point, wardrobe, weapon rack, mission planning board
3. **Shop** — vehicle purchase, paint, upgrades, weapons, clothing
4. **Mission Space** — unique per mission (office, warehouse, club VIP, hangar)

### 8.2 Persistent State for Streamed Entities
**Files:** `src/world/WorldStreamer.js`, `src/persistence/SaveManager.js`

- Mission-critical NPCs/vehicles/props: serialize to persistent record on chunk unload
- Player-owned: vehicles in garage, safehouse contents, mission progress
- Restore deterministically on chunk reload (same IDs, positions, states)
- Max persistent records: 50 (configurable)

### 8.3 Loading Budget & Asset Management
- `AssetManager` (new): queues loads, enforces 5ms/frame budget
- Generation guards: each async load gets a generation token; stale loads cancelled
- Ownership: every resource (geometry, material, texture) has owner system; disposal on unload
- Memory target: <500MB after 30min session, no sustained growth

---

## Cross-Cutting Concerns (Apply to All Slices)

### Performance Gates (per Prompts.tx §16)
| Metric | Target (Medium) | Measurement |
|--------|-----------------|-------------|
| Frame time (median) | ≤16.67ms | Stats.js + custom profiler |
| Frame time (p99) | ≤33ms | 30-min soak |
| Draw calls | ≤2000 | WebGL Inspector |
| Triangles | ≤2M | Renderer.info |
| Texture memory | ≤256MB | DevTools Memory |
| JS heap | ≤100MB | DevTools Memory |
| Chunk load time | ≤100ms | Performance.mark |

### Quality Presets (per Prompts.tx §50)
| Setting | Low | Medium | High | Ultra |
|---------|-----|--------|------|-------|
| Render scale | 0.75 | 1.0 | 1.0 | 1.25 |
| Shadow cascades | 1 | 2 | 3 | 4 |
| Shadow distance | 60 | 100 | 150 | 200 |
| SSAO | Off | On (4 samples) | On (8 samples) | On (16 samples) |
| Bloom | Off | On | On | On |
| SSR | Off | Off | On | On |
| Water quality | 1 normal | 2 normals | 3 normals + foam | 3 normals + foam + SSR |
| Traffic density | 0.5x | 1.0x | 1.5x | 2.0x |
| Pedestrian density | 0.5x | 1.0x | 1.5x | 2.0x |
| View distance | 80m | 150m | 250m | 400m |
| LOD bias | +2 | +1 | 0 | -1 |

### Accessibility (per Prompts.tx §237)
- Neon/bloom intensity slider (0.5-2.0)
- Reduced motion: disable camera shake, bloom pulse, UI animations
- High contrast: UI only (not world)
- Subtitles for all dialogue/radio

### Asset Pipeline (per Prompts.tx §15)
- All new assets: original, Blender → glTF 2.0/GLB
- KTX2/Basis textures where supported
- Draco compression for geometries >10k triangles
- Manifest: `public/assets/asset-manifest.json` with hashes
- Validation script: `python tools/validate_project_assets.py`

---

## File Map — New & Modified

### New Files (by slice)
```
Slice 1:
  src/world/DistrictKit.js
  src/world/ModularFacade.js
  src/world/StreetFurnitureKit.js
  src/world/RoadSegments.js
  src/world/InteriorSystem.js
  src/data/districts/marina-crescent.js

Slice 2:
  src/world/DayNightSystem.js
  src/world/WaterSystem.js
  src/world/SkylineSystem.js
  src/world/Chunk.js
  src/engine/AssetManager.js

Slice 3:
  (uses Slice 1 new files)

Slice 4:
  src/data/districts/old-lantern.js
  src/data/districts/glassline.js

Slice 5:
  src/data/districts/palmetto-heights.js
  src/data/districts/breakwater-works.js
  src/data/districts/sunfield.js

Slice 6:
  src/data/districts/coral-keys.js

Slice 7:
  src/world/LandmarkPlacer.js

Slice 8:
  (extends InteriorSystem, AssetManager, WorldStreamer)
```

### Modified Files (by slice)
```
Slice 1:
  src/world/WorldBuilder.js          → use DistrictKit
  src/world/RoadNetwork.js           → district-aware road graph
  src/engine/PostProcessor.js        → neon bloom settings
  src/ui/settings/SettingsSystem.js  → neon/bloom toggle
  src/gameplay/MissionSystem.js      → interior integration

Slice 2:
  src/engine/Renderer.js             → DayNightSystem integration
  src/engine/WeatherSystem.js        → DayNightSystem as time source
  src/world/WorldBuilder.js          → WaterSystem, SkylineSystem
  src/world/WorldStreamer.js         → 256m chunks, async loading
  src/app/GameApp.js                 → wire new systems

Slice 3:
  src/world/WorldBuilder.js          → use StreetFurnitureKit, RoadSegments
  src/world/DistrictKit.js           → compose from kits

Slice 4-6:
  src/world/WorldBuilder.js          → multi-district build
  src/world/WorldStreamer.js         → larger world bounds
  src/data/districts/index.js        → district registry

Slice 7:
  src/world/WorldBuilder.js          → landmark placement
  src/ui/Minimap.js                  → landmark icons
  src/world/RoadNetwork.js           → route graph

Slice 8:
  src/world/InteriorSystem.js        → full interior types
  src/world/WorldStreamer.js         → persistent state
  src/engine/AssetManager.js         → loading budget
  src/persistence/SaveManager.js     → interior state
```

### Data Files (new)
```
src/data/districts/
  index.js              → registry, getDistrictConfig(id)
  marina-crescent.js
  old-lantern.js
  glassline.js
  palmetto-heights.js
  breakwater-works.js
  sunfield.js
  coral-keys.js

src/data/interiors/
  garage.js
  safehouse.js
  shop.js
  mission-spaces.js
```

---

## Validation Plan — Per Slice Gate

### Slice 1 Gate (Marina Crescent Vertical Slice)
- [ ] `npm run build` succeeds
- [ ] Dev server starts, no console errors
- [ ] Drive through Marina Crescent at 40 km/h: 60 FPS (Medium preset)
- [ ] Night cycle: neon signs glow, bloom readable, no washout
- [ ] Minimap roads match 3D roads 1:1
- [ ] Mission interior (garage) loads/unloads cleanly (test 10x)
- [ ] Memory stable after 10 interior load/unload cycles
- [ ] All street props instanced (verify draw calls)

### Slice 2 Gate (Core Systems)
- [ ] 24-min day cycle: lighting, fog, sky, water, windows, neon all coherent
- [ ] Water: 3 quality tiers work, Low runs 60 FPS on integrated graphics
- [ ] Streaming: walk/drive across chunk boundaries — no popping, no hitch >16ms
- [ ] Skyline: visible from Marina waterfront, impostors at 1km+
- [ ] Async loading: chunk load <100ms, budget respected

### Slice 3 Gate (District Kit)
- [ ] Marina Crescent rebuilt entirely from kit — visual parity with Slice 1
- [ ] Kit pieces reusable: create test district with different config in 50 lines
- [ ] Collision/render separation verified (physics debug view)
- [ ] Prop instancing: single draw call per prop type

### Slice 4-6 Gates (Each District)
- [ ] District loads, streams, unloads correctly
- [ ] Unique identity: palette, architecture, traffic, pedestrians
- [ ] Landmarks visible from distance
- [ ] Mission(s) playable in district
- [ ] Transitions to adjacent districts seamless

### Slice 7 Gate (World Layout)
- [ ] Route planner finds paths between any two landmarks
- [ ] Travel time <90s between early-game mission starts
- [ ] Shortcuts exist and are discoverable
- [ ] Minimap legend complete

### Slice 8 Gate (Interiors & Persistence)
- [ ] All 4 interior types load/unload
- [ ] Save/load preserves interior state (owned vehicles, mission progress)
- [ ] 30-min soak: no memory leak, no stuck entities
- [ ] Persistent records restore correctly after chunk unload/reload

---

## Dependencies & Ordering

```
Slice 1 (Marina Polish) ──────────────────┐
Slice 2 (Core Systems) ◄──────────────────┤  Can parallelize after Slice 1
Slice 3 (District Kit) ◄──────────────────┘  Slice 1 complete
      │
      ▼
Slice 4 (Old Lantern + Glassline) ────────► Requires Slice 2, 3
      │
      ▼
Slice 5 (Palmetto + Breakwater + Sunfield)  Requires Slice 4
      │
      ▼
Slice 6 (Coral Keys) ──────────────────────► Requires Slice 5 (water system)
      │
      ▼
Slice 7 (World Layout) ───────────────────► Requires all districts
      │
      ▼
Slice 8 (Interiors + Persistence) ────────► Requires Slice 1, 2, 7
```

---

## Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| 256m chunks too large/small | Medium | High | Profile in Slice 2; make chunk size configurable |
| Neon bloom washout on Low preset | High | Medium | Separate neon intensity from global bloom; test each preset |
| Streaming hitches at chunk boundaries | Medium | High | Pre-warm adjacent chunks; use transferable objects; budget enforcement |
| Memory growth from undisposed assets | Medium | High | AssetManager ownership tracking; automated leak detection in soak test |
| District kit not flexible enough | Low | High | Build Marina Crescent from kit first (Slice 1); iterate kit API |
| 7 districts exceed draw call budget | Medium | High | Impostors for far districts; aggressive LOD; instance everything |
| Mission interior load time >500ms | Low | Medium | Preload adjacent mission interiors; stream assets |

---

## Out of Scope (Per Prompts.tx §17, §405)

- Multiplayer, cloud saves, UGC, mods, VR
- Live-service, monetization, analytics, accounts, advertising
- Mobile parity (touch controls after desktop stable)
- Aircraft gameplay (only ambient in Sunfield)
- Full ragdoll physics (death only)
- Universal climbing (only authored affordances)
- Protected expression from GTA: Vice City or any other work

---

## Next Steps

1. **Review this plan** — confirm slice boundaries, priorities, gate criteria
2. **Switch to implementation agent** — begin Slice 1 with `DistrictKit.js`
3. **Set up profiling harness** — Stats.js + custom frame-time recorder before Slice 1 gate
4. **Create asset validation script** — `python tools/validate_project_assets.py` per Prompts.tx §15

---

**Plan Location:** `.kilo/plans/1796627072825-city-generation-plan.md`