# Solara Bay Content Authoring Kit

These templates are authoring contracts. They are not live game content until assets, references, validators and tests exist.

## 1. District template

```yaml
id: district_unique_id
nameKey: district.name.key
identity:
  visualTheme: original description
  narrativeRole: why this district matters
  landmarkIds: []
  ambienceProfileId: ambience_id
world:
  bounds: [minX, minZ, maxX, maxZ]
  chunkIds: []
  roadGraphId: road_graph_id
  pedestrianGraphId: pedestrian_graph_id
  waterConnections: []
services:
  safehouseIds: []
  garageIds: []
  shops: []
  emergencyAccessPoints: []
simulation:
  pedestrianProfileId: profile_id
  trafficProfileId: profile_id
  factionPresence: []
  dayNightOverrides: []
content:
  missionStartIds: []
  activityIds: []
  encounterPoolIds: []
quality:
  targetDensity: measured target, not a guessed number
  requiredRoutes: []
  performanceScenarioId: scenario_id
  knownRisks: []
```

## 2. Vehicle template

```yaml
id: vehicle_unique_id
nameKey: vehicle.name.key
class: compact|sedan|utility|performance|motorcycle|truck|bus|emergency|boat|aircraft
asset:
  model: /assets/vehicles/model.glb
  collision: /assets/vehicles/model_collision.glb
  lods: []
  audioProfileId: audio_profile_id
physics:
  mass: measured_value
  dimensions: [width, height, length]
  centerOfMass: [x, y, z]
  accelerationCurve: []
  steering: {}
  braking: {}
  suspension: {}
  gripProfiles: []
gameplay:
  seats: []
  enterExitPoints: []
  health: {}
  damageStates: []
  repairCost: 0
  purchasePrice: 0
  storageClass: garage_class
validation:
  spawnScenarioId: scenario_id
  handlingScenarioId: scenario_id
  collisionScenarioId: scenario_id
  saveRestoreScenarioId: scenario_id
```

## 3. NPC template

```yaml
id: npc_unique_id
nameKey: npc.name.key
role: civilian|service|faction|mission|police|emergency
characterAssetId: rig_id
scheduleId: schedule_id
movementProfileId: movement_id
perceptionProfileId: perception_id
voiceSetId: voice_id
factionId: null
persistence: ambient|district|mission|story
behaviour:
  defaultState: idle
  allowedStates: []
  fallbackState: recover
missionRules:
  reservedBy: []
  canBeCulled: true
  recoveryRuleId: rule_id
```

## 4. Mission template

```yaml
id: mission_unique_id
titleKey: mission.title.key
chapterId: chapter_id
districtId: district_id
pitch: one sentence
start:
  triggerId: trigger_id
  prerequisites: []
actors: []
vehicles: []
props: []
objectives: []
branches: []
failures: []
checkpoints: []
rewards:
  - onceId: unique_reward_id
    type: cash|unlock|item|property|story_flag
    amount: 0
storyFlagsOnComplete: []
cleanupProfileId: cleanup_id
subtitleKeys: []
accessibility:
  aimAssistCompatible: true
  timingAlternative: null
acceptanceScenarioIds: []
```

## 5. Activity template

```yaml
id: activity_unique_id
nameKey: activity.name.key
activityFamily: service|race|stunt|discovery|business|venue|faction
districtId: district_id
entryTriggerId: trigger_id
rules: {}
scoring: {}
difficultyProfiles: []
retryPolicy: {}
rewardOnceIds: []
cleanupProfileId: cleanup_id
acceptanceScenarioIds: []
```

## 6. Asset manifest template

```json
{
  "assetId": "asset_unique_id",
  "path": "public/assets/path/to/asset.glb",
  "kind": "model|texture|audio|image|font|svg|data",
  "source": "original|licensed|generated_from_original_source",
  "creator": "creator_or_tool_record",
  "license": "license_identifier_or_internal_original",
  "creditRequired": false,
  "fileBytes": 0,
  "contentHash": "sha256_when_computed",
  "dependencies": [],
  "runtimeTargets": ["webgl2"],
  "validationStatus": "not_checked|passed|failed",
  "notes": ""
}
```

Do not fill `contentHash`, file size or validation status with invented values. A build tool must calculate them.

## 7. Localization string record

```json
{
  "key": "mission.harbor_relay.objective_01",
  "sourceLocale": "en",
  "sourceText": "Reach the marina gate.",
  "context": "Short HUD objective; imperative; avoid abbreviations.",
  "speaker": null,
  "maxRecommendedCharacters": 48,
  "translations": {},
  "reviewStatus": "source_reviewed"
}
```

## 8. Playtest scenario template

```yaml
id: scenario_unique_id
build: commit_or_build_hash
platform:
  os: exact_os
  browser: exact_browser_version
  gpu: exact_gpu
  resolution: width_x_height
input: keyboard_mouse|controller
saveSeed: deterministic_seed_or_test_save
steps: []
expected: []
actual: []
result: not_run|pass|fail|blocked
metrics:
  medianFrameMs: null
  p95FrameMs: null
  p99FrameMs: null
  memoryBefore: null
  memoryAfter: null
artifacts: []
notes: []
```

## 9. Validator requirements

Create scripts/tests that verify:

- Unique IDs and valid references across all content data.
- No missing localization keys.
- Mission graph reachability and no unintended cycles.
- Every mission has at least one completion and one safe failure/recovery path.
- Reward IDs are unique and reward-once keys are stable.
- Asset manifest paths exist and hashes match when generated.
- GLB bounds, scale, named animations, material and texture budgets.
- No missing textures/audio/fonts in production output.
- All activity spawns have cleanup profiles.
- District routes connect and emergency access is valid.
- Story flags referenced by content are declared.

## 10. Content review rule

A data file passing schema validation does not mean content is fun, coherent, balanced, accessible or visually finished. All authored content still requires human review and playable acceptance testing.
