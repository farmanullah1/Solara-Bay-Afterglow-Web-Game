// @ts-nocheck
import * as THREE from 'three';
import { FixedTimer, clamp, lerp } from '../engine/Time.js';
import { Renderer } from '../engine/Renderer.js';
import { CameraController } from '../engine/CameraController.js';
import { WeatherSystem } from '../engine/WeatherSystem.js';
import { ParticleEffects } from '../engine/ParticleEffects.js';
import { PhysicsWorld } from '../engine/PhysicsWorld.js';
import { RagdollPool } from '../engine/RagdollPool.js';
import { SpatialGrid2D } from '../engine/SpatialGrid.js';
import { SIM_SEEDS } from '../engine/SeededRandom.js';
import { WorldBuilder } from '../world/WorldBuilder.js';
import { makeHumanoid, makeCar, makeVehicleMesh, makeVehicleLOD, CharacterController, VehicleController, resolveVehicleExitPosition, updateVehicleDoorPivot } from '../actors/CharacterController.js';
import { MOVEMENT_CONFIG } from '../data/movement-config.js';
import { WORLD_BOUNDS } from '../data/world-bounds.js';
import { applyOutfitToHumanoid, updateHumanoidWetness, applySpringSway } from '../actors/CharacterModel.js';
import { disposeObject3DResources } from '../world/WorldStreamer.js';
import { CharacterAnimator } from '../actors/CharacterAnimator.js';
import { VehicleMountSequence } from '../actors/VehicleMountSequence.js';
import { makeBoat, BoatController, resolveBoatExitPosition } from '../actors/BoatController.js';
import { makePlane, AircraftController } from '../actors/AircraftController.js';
import { PoliceController, makeSwatVanMesh, makePoliceChopperMesh } from '../actors/PoliceController.js';
import { PedestrianAI } from '../actors/PedestrianAI.js';
import { TrafficAISystem } from '../actors/TrafficAISystem.js';
import { MissionSystem, markerAnimate } from '../gameplay/MissionSystem.js';
import { wantedSystem } from '../gameplay/WantedSystem.js';
import { TrafficLawSystem } from '../gameplay/TrafficLawSystem.js';
import { SaveManager, readClientPref, writeClientPref } from '../persistence/SaveManager.ts';
import { InputManager, isTextEntryFocused } from './InputManager.js';
import { CameraSettings } from './CameraSettings.js';
import { eventBus } from './EventBus.ts';
import { PhoneController } from './PhoneController.js';
import { ShopController } from './ShopController.js';
import { MissionEncounterController } from './MissionEncounterController.js';
import { WorldLoopController } from './WorldLoopController.js';
import { buildSavePayloadFromApp, applySaveDataToApp } from './SaveStateMapper.js';
import { CameraRigController } from './CameraRigController.js';
import { PursuitLoopController } from './PursuitLoopController.js';
import { StuntLoopController } from './StuntLoopController.js';
import { TurfWarController } from './TurfWarController.js';
import { PhotoModeController } from './PhotoModeController.js';
import { HUD } from '../ui/HUD.js';
import { Minimap } from '../ui/Minimap.js';
import { DialogueSystem } from '../ui/Dialogue.js';
import { WeaponWheel } from '../ui/WeaponWheel.js';
import { getMission, getMissionIds, isMissionUnlocked } from '../data/missions/index.js';
import { getVehicleDef, vehicleCatalog } from '../data/vehicles/vehicle-catalog.js';
import { getVehiclePrice, getPaintColor, getSafehouse, getSafehouses } from '../data/economy/shop-catalog.js';
import { getTargetHealth } from '../data/combat/equipment-catalog.js';
import { EconomySystem, IMPOUND_RELEASE_FEE } from '../gameplay/economy/EconomySystem.js';
import { CombatSystem } from '../gameplay/combat/CombatSystem.js';
import { shouldBlockCombat } from '../gameplay/combat/ui-blocking.js';
import { SafehouseSystem } from '../gameplay/economy/SafehouseSystem.js';
import { CollectiblesSystem } from '../gameplay/CollectiblesSystem.js';
import { PickupSystem } from '../gameplay/PickupSystem.js';
import { ActivitySystem } from '../gameplay/ActivitySystem.js';
import { buildJunctions, updateJunctionLights } from '../world/RoadNetwork.js';
import { getZoneDisplayName } from '../world/DistrictRegistry.js';
import { RADIO_STATION_LIST, RADIO_STATION_LABELS } from '../data/audio/audio-catalog.js';
import { EmpireSystem, EMPIRE_FRONTS, resolveEmpireMissionById } from '../gameplay/economy/EmpireSystem.js';
import { MiniGameSystem } from '../gameplay/MiniGameSystem.js';
import { audio } from '../audio/AudioSystem.js';
import { AudioManager, getRadioStationMeta } from '../audio/AudioManager.js';
import { TouchControls } from '../ui/TouchControls.js';
import { WorldStreamer } from '../world/WorldStreamer.js';
import { createInteriorManager } from '../world/InteriorSystem.js';
import { DayNightSystem } from '../engine/DayNightSystem.js';
import { AdaptiveQualityScaler } from '../engine/AdaptiveQualityScaler.js';
import { StreetEventSystem } from '../gameplay/StreetEventSystem.js';
import { CockpitRig } from '../world/CockpitRig.js';
import { CrewAllySystem } from '../gameplay/CrewAllySystem.js';
import { GhostReplaySystem } from '../gameplay/GhostReplaySystem.js';
import { FuelAndDamageSystem } from '../gameplay/FuelAndDamageSystem.js';
import { StuntReplaySystem } from '../gameplay/StuntReplaySystem.js';
import { PinkSlipDuelSystem } from '../gameplay/PinkSlipDuelSystem.js';
import { CoastGuardRescueSystem } from '../gameplay/CoastGuardRescueSystem.js';
import { CassetteJukeboxSystem } from '../gameplay/CassetteJukeboxSystem.js';
import { VehicleHardwareController } from '../gameplay/VehicleHardwareAndGrip.js';
import { evaluatePostcardBadges, composePostcardDataUrl } from '../gameplay/PostcardBadgeSystem.js';
import { CityServicesSystem, PAY_N_SPRAY_BAYS, SPEED_RADAR_TRAPS } from '../gameplay/CityServicesSystem.js';
import { SideGigSystem } from '../gameplay/SideGigSystem.js';
import { StreetRaceSystem } from '../gameplay/StreetRaceSystem.js';
import { VaultHeistSystem, VAULT_HEIST_ANCHOR } from '../gameplay/VaultHeistSystem.js';
import { WorldTriggers } from '../gameplay/WorldTriggers.js';
import { AirSeaRaceSystem, AIR_SEA_RACE_DEFS } from '../gameplay/AirSeaRaceSystem.js';
import { WorldInteractables, NITRO_BOOST_PADS, JUICE_KIOSKS, CAR_WASH_BAYS } from '../gameplay/WorldInteractables.js';
import { DestructibleProps } from '../gameplay/DestructibleProps.js';
import { HotContractSystem } from '../gameplay/HotContractSystem.js';
import { CassetteHuntSystem } from '../gameplay/CassetteHuntSystem.js';
import { BountyConvoySystem } from '../gameplay/BountyConvoySystem.js';
import { TrailEffects } from '../engine/TrailEffects.js';
import { AmbientTrafficLife } from '../world/AmbientTrafficLife.js';
import { createDefaultCareerStats, evaluateCareerMedals } from '../gameplay/CareerSystem.js';
import { createDefaultCharacterStyle, createDefaultBoatStyle } from '../data/economy/customization-catalog.js';
import { createDefaultSafehouseDecor } from '../data/economy/safehouse-decor-catalog.js';
import { applyCharacterStyle } from '../actors/CharacterModel.js';
import { applyBoatStyle } from '../actors/BoatController.js';
import { CareerCloudController } from './CareerCloudController.js';
import { BUILD_HASH } from '../engine/PerformanceTelemetry.js';

let app = null;
      const VIRTUAL_KEY_LIST = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft', 'Space', 'ControlLeft', 'KeyZ', 'KeyQ', 'KeyE'];

/**
 * Main game application class. Manages the game lifecycle, entity systems,
 * input handling, and the animation loop.
 *
 * @param {HTMLCanvasElement} canvas - The canvas element to render to
 * @param {Object} ui - UI element references
 * @param {Object} mapSystem - Map system instance
 * @param {Object} settings - Settings system instance
 */
export class GameApp {
  [key: string]: any;
  /**
   * Create a new GameApp instance.
   * @param {HTMLCanvasElement} canvas - The canvas element to render to
   * @param {Object} ui - UI element references
   * @param {Object} mapSystem - Map system instance
   * @param {Object} settings - Settings system instance
   */
  constructor(canvas, ui, mapSystem, settings) {
    /** @type {HTMLCanvasElement} The canvas element */
    this.canvas = canvas;
    /** @type {Object} UI element references */
    this.ui = ui;
    /** @type {Object} Map system instance */
    this.mapSystem = mapSystem;
    /** @type {Object} Settings system instance */
    this.settings = settings;
    /** @type {Renderer} Three.js renderer wrapper */
    this.renderer = new Renderer(canvas);
    /** @type {WorldBuilder} World geometry builder */
    this.worldBuilder = new WorldBuilder(this.renderer.worldGroup, this.renderer.scene);
    /** @type {WeatherSystem} Weather and lighting system */
    this.weather = new WeatherSystem(this.renderer.scene, this.worldBuilder, this.renderer);
    /** @type {ParticleEffects} Particle effects system */
    this.particles = new ParticleEffects(this.renderer.scene);
    /** @type {PhysicsWorld} Physics simulation world */
    this.physics = new PhysicsWorld(this.worldBuilder, this.renderer.scene);
    /** @type {RagdollPool} Pooled articulated ragdoll manager */
    this.ragdollPool = new RagdollPool(this.renderer.scene, this.physics, 6);
    this.physics.ragdollPool = this.ragdollPool;
    /** @type {SpatialGrid2D} Broadphase spatial grid for traffic avoidance */
    this.trafficGrid = new SpatialGrid2D(18);
    this._trafficQueryOut = [];
    this._npcQueryOut = [];
    /** @type {FixedTimer} Fixed timestep manager */
    this.timer = new FixedTimer(60, 4, 0.1);
    /** @type {CameraSettings} Camera sensitivity, inversion, and shake settings */
    this.cameraSettings = new CameraSettings();
    /** @type {InputManager} Input handling system */
    this.input = new InputManager(canvas);
    this.input.cameraSettings = this.cameraSettings;
    /** @type {CameraController} Camera controller */
    this.cameraController = new CameraController(this.renderer.camera, this.input, this.worldBuilder, this.cameraSettings);
    /** @type {CameraRigController} High-level follow & shop showcase camera rig */
    this.cameraRigController = new CameraRigController(this);
    /** @type {SaveManager} Save/load manager */
    this.saveManager = new SaveManager();
    /** @type {number} Last frame timestamp */
    this.lastTime = 0;

    // World streaming (chunk culling + LOD)
    /** @type {WorldStreamer|null} Chunk streaming system */
    this.streamer = null;
    /** @type {InteriorManager|null} Interior management system */
    this.interiorManager = null;
    /** @type {DayNightSystem|null} Day/night lighting system */
    this.dayNight = null;
    /** @type {number} Day factor (0-1) for lighting/headlight logic */
    this.day = 0.5;
    /** @type {Array} Road junction definitions */
    this.junctions = [];

    // Entities
    /** @type {THREE.Group} Player character model */
    this.player = makeHumanoid('outfit.default', 'face.default', true);
    this.renderer.scene.add(this.player);
    /** @type {Object} Player state (velocity, yaw, health, cash, wanted, etc.) */
    this.playerState = {
      velocity: new THREE.Vector3(),
      yaw: 0,
      health: 100,
      armor: 0,
      stamina: MOVEMENT_CONFIG.stamina.max,
      cash: 2450,
      wanted: 0,
      inVehicle: false,
      inBoat: false,
      inPlane: false,
      moving: false,
      swimming: false,
      crouch: false,
      prone: false,
      walking: false,
      stumble: false,
      sliding: false,
      grounded: true,
      coyoteActive: false,
      posture: 'stand',
      cameraHeight: MOVEMENT_CONFIG.postures.stand.cameraHeight,
      slopeAngleDeg: 0,
      surfaceType: 'dry',
      turnRate: 0,
      traversalType: null,
      justRecovered: false,
      lastLanding: null,
      raycastGrounded: false,
    };
    /** @type {CharacterController} Character controller */
    this.character = new CharacterController(this.player, this.worldBuilder, this.physics);
    this.character.state = this.playerState;
    this.interiorManager = createInteriorManager(this.renderer.scene, this.worldBuilder, this.renderer);
    this.characterAnimator = new CharacterAnimator(this.player, {
      groundSampler: (x, z) => this.worldBuilder && typeof this.worldBuilder.groundHeightAt === 'function'
        ? this.worldBuilder.groundHeightAt(x, z)
        : null,
    });
    this.movementDebug = null;
    this.aiDebug = null;
    // Non-instant, interruptible vehicle entry/exit sequencing state.
    this._mountSeq = new VehicleMountSequence(this.worldBuilder, this.audioManager);
    this._stats = null;
    if (import.meta.env.DEV) {
      import('../ui/debug/MovementDebugOverlay.js').then(({ MovementDebugOverlay }) => {
        if (!this._disposed) this.movementDebug = new MovementDebugOverlay();
      }).catch(() => {});
      import('../ui/debug/AIDebugOverlay.js').then(({ AIDebugOverlay }) => {
        if (!this._disposed) this.aiDebug = new AIDebugOverlay(this.renderer.scene);
      }).catch(() => {});
      import('stats.js').then(({ default: Stats }) => {
        if (this._disposed || typeof document === 'undefined') return;
        const stats = new Stats();
        stats.showPanel(0);
        stats.dom.style.position = 'fixed';
        stats.dom.style.top = '34px';
        stats.dom.style.left = '12px';
        stats.dom.style.right = 'auto';
        stats.dom.style.zIndex = '60';
        stats.dom.style.display = this.ui?.fps?.style.display === 'block' ? 'block' : 'none';
        document.body.appendChild(stats.dom);
        this._stats = stats;
      }).catch(() => {});
    }
    this.playerOutfit = 'outfit.default';
    this.characterStyle = createDefaultCharacterStyle();
    this.boatStyle = createDefaultBoatStyle();
    this.safehouseDecor = createDefaultSafehouseDecor();
    this.careerStats = createDefaultCareerStats();
    this.medals = {};
    this._ambientSoundTimer = 0;
    this._careerEvalTimer = 0;
    this._applyOutfit = (outfitId) => {
      if (!this.player) return;
      const targetId = outfitId || 'outfit.default';
      if (this.player.userData && this.player.userData.rig) {
        const applied = applyOutfitToHumanoid(this.player, targetId);
        this.playerOutfit = applied.id;
        applyCharacterStyle(this.player, this.characterStyle);
        if (this.economy) this.economy.setActiveOutfit(this.playerOutfit);
        if (this.combat?.syncHeldWeapon) this.combat.syncHeldWeapon();
        return;
      }
      const oldPlayer = this.player;
      const newPlayer = makeHumanoid(targetId, 'face.default', true);
      newPlayer.position.copy(oldPlayer.position);
      newPlayer.rotation.copy(oldPlayer.rotation);
      newPlayer.scale.copy(oldPlayer.scale);
      this.renderer.scene.remove(oldPlayer);
      disposeObject3DResources(oldPlayer);
      this.renderer.scene.add(newPlayer);
      this.player = newPlayer;
      this.player.userData.isPlayer = true;
      if (this.character) {
        this.character.mesh = this.player;
      }
      if (this.characterAnimator) {
        this.characterAnimator.setCharacter(this.player);
      }
      this.playerOutfit = newPlayer.userData.outfitId || targetId;
      if (this.economy) this.economy.setActiveOutfit(this.playerOutfit);
      if (this.combat?.syncHeldWeapon) this.combat.syncHeldWeapon();
    };

    const coupeDef = getVehicleDef('vehicle.coupe');
    /** @type {THREE.Group} Player's car model */
    this.playerCar = makeVehicleMesh('vehicle.coupe', coupeDef.color, false);
    this.playerCar.position.set(5, 0, 53);
    this.playerCar.userData.defId = 'vehicle.coupe';
    this.renderer.scene.add(this.playerCar);
    /** @type {Object} Car state (velocity, yaw, steer, boost, health, etc.) */
    this.carState = {
      velocity: 0,
      yaw: 0,
      velocityYaw: 0,
      slipAngleDeg: 0,
      steer: 0,
      maxSpeed: coupeDef.maxSpeed,
      boost: 100,
      boosting: false,
      health: coupeDef.health,
      maxHealth: coupeDef.health,
      damaged: false,
      damageLevel: 'intact',
      destroyed: false,
      emittingSmoke: false,
      emittingFire: false,
      engineOn: true,
      engineState: 'idle',
      gear: 1,
      rpm: 0,
      drift: 0,
      defName: coupeDef.name,
    };
    /** @type {VehicleController} Vehicle controller */
    this.vehicle = new VehicleController(this.playerCar, this.worldBuilder, coupeDef, this.physics, null, {
      onBackfire: (pos, yaw) => this._emitExhaustBackfire(pos, yaw),
    });
    this.vehicle.state = this.carState;
    this.vehicle.setEngine(true);

    /** @type {TrafficLawSystem} */
    this.trafficLaw = new TrafficLawSystem();
    this._lastCollisionImpact = 0;
    this.radioStation = 'none';

    // Speedboat moored at Marina Pier + Coastal Regatta time trial
    /** @type {THREE.Group} Player's boat model */
    this.boatMesh = makeBoat();
    this.boatMesh.position.set(-131, -0.2, -28);
    this.boatMesh.rotation.y = -Math.PI / 2;
    this.renderer.scene.add(this.boatMesh);
    /** @type {BoatController} Boat controller */
    this.boat = new BoatController(this.boatMesh, this.worldBuilder);
    this.boat.state.yaw = -Math.PI / 2;
    /** @type {Object} Regatta mission state */
    this.regatta = { active: false, index: 0, timer: 0, buoys: [], coords: [[-155, -28], [-185, -70], [-215, -10], [-180, 65], [-145, 25]] };

    // Sunfield seaplane + Aerial Sky Ring tour
    /** @type {THREE.Group} */
    this.planeMesh = makePlane();
    this.planeMesh.position.set(70, 0, 94);
    this.planeMesh.rotation.y = Math.PI / 2;
    this.renderer.scene.add(this.planeMesh);
    /** @type {AircraftController} */
    this.aircraft = new AircraftController(this.planeMesh, this.worldBuilder);
    this.skyRings = {
      active: false,
      index: 0,
      timer: 0,
      rings: [],
      coords: [[110, 14, 94], [105, 22, 35], [50, 28, -40], [-40, 26, -70], [-125, 20, 0]],
    };

    // Economy system (cash, vehicle ownership, upgrades, safehouses, reputation)
    /** @type {EconomySystem} Economy system */
    this.economy = new EconomySystem();
    /** @type {SafehouseSystem|null} Safehouse system */
    this.safehouseSystem = null;
    this.collectibles = new CollectiblesSystem(this.renderer.scene);
    this.pickupSystem = null;
    this.activitySystem = null;
    this.empireSystem = new EmpireSystem(this.economy);
    this.miniGameSystem = new MiniGameSystem(this);
    this.completedStuntJumps = new Set();
    this.missionTargetVehicle = null;
    this.missionTargetVehicleMeta = null;
    this.missionHostileNPCs = [];
    this._missionSetupObjKey = null;
    this._phoneTab = 'contacts';
    this.bribeCooldownUntil = 0;
    this.onboardingSeen = false;
    this._onboardingTimer = 0;
    this._onboardingStage = 0;
    this._offRadioBanner = null;
    this.phoneController = new PhoneController(this);
    this.shopController = new ShopController(this);
    this.encounterController = new MissionEncounterController(this);
    this.worldLoopController = new WorldLoopController(this);
    this.pursuitLoopController = new PursuitLoopController(this);
    this.stuntLoopController = new StuntLoopController(this);
    this.turfWarController = new TurfWarController(this);
    this.photoModeController = new PhotoModeController(this);
    this.photoModeController.bindUI();
    this.careerCloudController = new CareerCloudController(this);
    this.careerCloudController.bindUI();
    this.adaptiveScaler = new AdaptiveQualityScaler({ enabled: true });
    this.streetEventSystem = new StreetEventSystem(this.renderer.scene);
    this.cityServices = new CityServicesSystem(this.renderer.scene);
    this.sideGigSystem = new SideGigSystem(this.renderer.scene);
    this.streetRaceSystem = new StreetRaceSystem(this.renderer.scene, {
      vehicleMeshFactory: (defId, color) => makeVehicleMesh(defId, color, false),
    });
    this.vaultHeistSystem = new VaultHeistSystem(this.renderer.scene);
    this.worldTriggers = new WorldTriggers(this.renderer.scene);
    this.airSeaRaceSystem = new AirSeaRaceSystem(this.renderer.scene);
    this.worldInteractables = new WorldInteractables(this.renderer.scene);
    this.destructibleProps = new DestructibleProps(this.renderer.scene);
    this.hotContracts = new HotContractSystem();
    this.cassetteHunt = new CassetteHuntSystem(this.renderer.scene);
    this.bountyConvoy = new BountyConvoySystem(this.renderer.scene);
    this.trailEffects = new TrailEffects(this.renderer.scene);
    this.ambientTrafficLife = new AmbientTrafficLife(this.renderer.scene);
    this.ghostSystem = new GhostReplaySystem(this.renderer.scene);
    this.fuelSystem = new FuelAndDamageSystem(this.renderer.scene);
    this.replaySystem = new StuntReplaySystem();
    this.pinkSlipSystem = new PinkSlipDuelSystem();
    this.coastGuardSystem = new CoastGuardRescueSystem();
    this.jukeboxSystem = new CassetteJukeboxSystem();
    this.vehicleHardware = new VehicleHardwareController();
    this._speedLinesEl = typeof document !== 'undefined' ? document.getElementById('speed-lines-overlay') : null;
    this._driftComboDist = 0;
    this._driftComboIdle = 0;
    this._driftComboMult = 1;
    this._nitroFlameTimer = 0;
    this.economy.setShopDiscountResolver(() => this.turfWarController.getBestShopDiscountPct());
    this.empireSystem.setVaultMultiplierResolver((frontId) => this.turfWarController.getVaultMultiplier(frontId));
    this._lastClockHours = 19;
    this._lastMissionId = null;

    // Combat system (melee, damage, health, equipment)
    /** @type {CombatSystem|null} Combat system */
    this.combat = null;

    // Audio manager (buses, music, radio, ambience, spatial, ducking, mix)
    /** @type {AudioManager|null} Audio manager */
    this.audioManager = null;

    this.policeCar = makeCar(0x263c60, true, 'vehicle.coupe');
    this.policeCar.visible = false;
    this.renderer.scene.add(this.policeCar);
    /** @type {PoliceController} Police controller */
    this.police = new PoliceController(this);
    this.police.addUnit(this.policeCar);
    const policeVariants = [
      { defId: 'vehicle.coupe', color: 0x263c60 },
      { defId: 'vehicle.coupe', color: 0x263c60 },
      { defId: 'vehicle.sport', color: 0x1d3458 },
      { defId: 'vehicle.sport', color: 0x1d3458 },
      { swat: true },
      { swat: true },
    ];
    for (let i = 0; i < policeVariants.length; i++) {
      const v = policeVariants[i];
      const extraUnit = v.swat ? makeSwatVanMesh() : makeCar(v.color, true, v.defId);
      extraUnit.visible = false;
      this.renderer.scene.add(extraUnit);
      this.police.addUnit(extraUnit);
    }
    this.policeChopper = makePoliceChopperMesh();
    this.renderer.scene.add(this.policeChopper);
    this.police.attachChopper(this.policeChopper, this.renderer.scene);

    // Traffic & pedestrians
    /** @type {Array} Traffic vehicles */
    this.traffic = [];
    /** @type {THREE.InstancedMesh|null} Traffic body instanced mesh */
    this.trafficBodyMesh = null;
    /** @type {THREE.InstancedMesh|null} Traffic cabin instanced mesh */
    this.trafficCabinMesh = null;
    /** @type {THREE.InstancedMesh|null} Traffic headlight instanced mesh */
    this.trafficHeadlightMesh = null;
    /** @type {THREE.InstancedMesh|null} Traffic taillight instanced mesh */
    this.trafficTaillightMesh = null;
    /** @type {boolean|null} Manual headlight override (null = auto by dusk/rain) */
    this.headlightsManual = null;

    this.carHeadlight = new THREE.SpotLight(0xfff0cc, 0, 38, Math.PI / 5, 0.55, 1.5);
    this.carHeadlightTarget = new THREE.Object3D();
    this.renderer.scene.add(this.carHeadlight, this.carHeadlightTarget);
    this.carHeadlight.target = this.carHeadlightTarget;
    /** @type {Array} Pedestrian NPCs */
    this.pedestrians = [];
    /** @type {THREE.InstancedMesh|null} Pedestrian body instanced mesh */
    this.pedestrianBodyMesh = null;
    /** @type {THREE.InstancedMesh|null} Pedestrian head instanced mesh */
    this.pedestrianHeadMesh = null;
    /** @type {THREE.InstancedMesh|null} Pedestrian hat/visor/hardhat instanced mesh */
    this.pedestrianHatMesh = null;
    /** @type {THREE.InstancedMesh|null} Pedestrian rain umbrella instanced mesh */
    this.pedestrianUmbrellaMesh = null;

    // Mission
    /** @type {MissionSystem} Mission system */
    this.mission = new MissionSystem();
    this.renderer.scene.add(this.mission.getContact());
    this.renderer.scene.add(this.mission.getCheckpointMarker());

    // UI systems
    /** @type {HUD} HUD system */
    this.hud = new HUD(ui);
    this.hud.setInput(this.input);
    /** @type {Minimap} Minimap system */
    this.minimap = new Minimap(ui.minimap, 252, 30);
    /** @type {DialogueSystem} Dialogue system */
    this.dialogue = new DialogueSystem(ui);
    this.dialogue.install();

    // Time / lighting
    /** @type {number} Total game time elapsed */
    this.totalTime = 0;
    /** @type {number} In-game seconds (0-86400) */
    this.gameSeconds = 19 * 3600 + 42 * 60;

    // Adaptive performance & telemetry
    this.fpsFrames = 0;
    this.fpsElapsed = 0;
    this.lastFps = 0;
    this.lowFpsTime = 0;
    this.highFpsTime = 0;
    this.adaptiveScale = this.renderer.cappedDpr;
    this.dayNight = new DayNightSystem();
    this.userDensityScale = 1.0;
    this._lastDistrict = null;
    this._lastWantedLevel = 0;
    this._lastWantedActive = false;

    // Automatic post-processing quality fallback (reversible; manual settings win)
    this.autoQuality = null;

    // Density scheduler (time-of-day + distance LOD)
    this.trafficDensity = 1.0;
    this.pedestrianDensity = 1.0;
    this.lastDensityUpdate = 0;
    this._completedMissions = [];

    // Lifecycle flags
    this.running = false;
    this.paused = false;
    this.input?.setGameActive(false);
    this.timeScale = 1.0;
    this.adsMode = 'hold';
    this._shopPreviewMode = null;
    this._shopOrbitAngle = 0;
    this._shopOrbitDrag = false;
    this._shopOrbitGraceTimer = 0;
    this._shopLastPointerX = 0;
    this._terminalTab = 'replay';

    // Difficulty multipliers (from SettingsSystem)
    this.difficulty = {
      name: 'normal',
      damageMultiplier: 1.0,
      policeSpeedMultiplier: 1.0,
      policeAggressionMultiplier: 1.0,
      rewardMultiplier: 1.0,
    };

    // Direct keyboard input (direct fallback for reliable movement)
    this._keys = {};
    this._onKeyDownDirect = (e) => {
      if (isTextEntryFocused(e?.target)) return;
      this._keys[e.code] = true;
    };
    this._onKeyUpDirect = (e) => {
      if (isTextEntryFocused(e?.target)) {
        this._keys[e.code] = false;
        return;
      }
      this._keys[e.code] = false;
    };

    // Attract-mode spline camera flyover showcasing waterfront, skyline, and neon strip
    this._introSeenKey = 'solara-bay-intro-seen-v1';
    this._introFlyoverActive = false;
    this._introFlyoverElapsed = 0;
    this._introFlyoverDuration = 18;
    this.attractCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-148, 20, 92),
      new THREE.Vector3(-124, 15, -24),
      new THREE.Vector3(-56, 26, -78),
      new THREE.Vector3(38, 34, -84),
      new THREE.Vector3(82, 18, 14),
      new THREE.Vector3(12, 14, 72),
    ], true);
    this._attractLook = new THREE.Vector3(-40, 6, 0);

    // UI refs
    /** @type {Object} UI element references */
    this.ui = ui;
    /** @type {THREE.Object3D} Temporary object for calculations */
    this._tempObj = new THREE.Object3D();
    this._camTarget = new THREE.Vector3();
    this._impactFwd = new THREE.Vector3();
    this._ragdollImp = new THREE.Vector3();
    this._frustum = new THREE.Frustum();
    this._projScreenMatrix = new THREE.Matrix4();
    this._cullSphere = new THREE.Sphere(new THREE.Vector3(), 2.6);
    this._minimapVehicles = [];
    this._minimapPeds = [];
    this._minimapPolice = [];
    this._minimapCheckpoints = [];
    this._minimapOpts = {
      vehicles: this._minimapVehicles,
      peds: this._minimapPeds,
      policeUnits: this._minimapPolice,
      discoverables: [],
      gpsTarget: null,
      payphonePositions: [],
      vaultPositions: [],
    };
    this._minimapPayphones = [];
    this._minimapVaults = [];
    this._nearestLights = new Array(6).fill(null);
    this._nearestLightD2 = new Float64Array(6);
    this._ownedSafehousesCache = [];
    this._ownedSafehouseKey = '';
    this._nextVirtual = { KeyW: false, KeyS: false, KeyA: false, KeyD: false, ShiftLeft: false, Space: false, ControlLeft: false, KeyZ: false, KeyQ: false, KeyE: false };
    this._animOpts = { cameraHeight: 1.6, velocityYaw: 0, slipAngleDeg: 0 };
    this._projVec = new THREE.Vector3();
    this._moveAxesScratch = { forward: 0, right: 0 };
    this._charAnimOpts = {
      prone: false,
      stumble: 0,
      turnRate: 0,
      sliding: false,
      traversalType: null,
      cover: false,
      peeking: false,
      aimPitch: 0,
      strafeX: 0,
      strafeZ: 0,
    };
    this._gpPollOpts = {
      menuOpen: false,
      onPause: () => (this.paused ? this.resumeGame() : this.enterPause()),
      onBack: () => {
        if (this.miniGameSystem?.isActive?.()) return;
        if (!this.ui.complete.classList.contains('hidden')) {
          this.ui.complete.classList.add('hidden');
          if (this.focusManager) this.focusManager.deactivate(this.ui.complete);
        } else if (this.ui.phoneScreen && !this.ui.phoneScreen.classList.contains('hidden')) this.closePhone();
        else if (this.ui.missionBriefScreen && !this.ui.missionBriefScreen.classList.contains('hidden')) this.closeMissionBrief();
        else if (this.ui.safehouseTerminalScreen && !this.ui.safehouseTerminalScreen.classList.contains('hidden')) this.closeSafehouseTerminal();
        else if (this.ui.activitiesScreen && !this.ui.activitiesScreen.classList.contains('hidden')) this.closeActivitiesModal();
        else if (this.careerCloudController?.isOpen?.()) this.careerCloudController.close();
        else if (this.ui.shopScreen && !this.ui.shopScreen.classList.contains('hidden')) this.closeShop();
        else if (this.mapSystem?.isVisible?.()) this.mapSystem.hide();
        else if (this.settings?.isVisible?.()) this.settings.hide();
        else if (this.paused) this.resumeGame();
      },
    };
    this._isAiActiveFn = (x, z) => (this.streamer ? this.streamer.isAiActiveAt(x, z) : true);
    this._onTrafficHonk = (car) => {
      const focus = this.getFocusPosition();
      if (focus && car.position.distanceTo(focus) < 28) audio.playHorn();
    };
    this._onTrafficImpact = (impact, car) => {
      if (this.vehicle && this.carState) {
        this._impactFwd.set(Math.sin(this.carState.yaw), 0, Math.cos(this.carState.yaw));
        this.carState.velocity = this.vehicle.velVec.dot(this._impactFwd);
      }
      this._lastCollisionImpact = Math.max(this._lastCollisionImpact || 0, impact);
      if (impact > 4) {
        if (this.vehicle) this.vehicle.takeDamage(Math.min(18, Math.round(impact * 0.5)));
        eventBus.emit('vehicle:collision', {
          impact,
          vehicleId: this.playerCar?.userData?.defId || 'vehicle.coupe',
        });
        if (this.particles) this.particles.emitSparks(car.position);
        if (this.cameraController) this.cameraController.addShake(Math.min(0.4, impact * 0.025), 0.22);
        audio.playImpact();
        if (this.pedestrianAI) {
          if (impact > 7.5) {
            this.pedestrianAI.triggerPanic(car.position, { radius: 22, duration: 5.5, cause: 'crash' });
          } else {
            this.pedestrianAI.triggerAmbientGather(car.position, 15, 3.8);
          }
        }
      }
    };
    this._trafficUpdateOpts = {
      focusPos: null,
      inVehicle: false,
      playerCar: this.playerCar,
      playerVelVec: null,
      playerMass: 1.2,
      physics: this.physics,
      pedestrians: null,
      densityScale: 1.0,
      activeCount: 0,
      onHonk: this._onTrafficHonk,
      onPlayerImpact: this._onTrafficImpact,
    };
    this._onCollectibleFound = ({ count, total, cash, allDone }) => {
      this.economy.rewardOnce(`collectible:${count}`, cash, { reason: 'collectible' });
      this.playerState.cash = this.economy.getCash();
      this.hud.toast(allDone ? `ALL ${total} CONTRABAND STASHES FOUND · +$${cash}` : `PALM MIRAGE STASH ${count}/${total} · +$${cash}`);
      this.saveGame();
    };
    this._onPickupCollected = (res) => {
      if (!res || !res.collected) return;
      this.playerState.cash = this.economy.getCash();
      eventBus.emit('pickup:collected', {
        pickupId: res.item?.id || res.kind,
        kind: res.kind,
        added: Number(res.added || 0),
      });
      if (res.kind === 'health') this.hud.toast(`+${Math.round(res.added)} HEALTH`);
      else if (res.kind === 'armor') this.hud.toast(`+${Math.round(res.added)} ARMOR`);
      else if (res.kind === 'ammo') this.hud.toast(`+${res.added} ${String(res.weaponName || 'AMMO').toUpperCase()} AMMO`);
      else if (res.kind === 'cash') {
        this.hud.toast(`FOUND STASH · +$${res.added}`);
        this.saveGame();
      }
      this.updateHUD();
    };
    /** @type {number} Minimap update timer */
    this._minimapTimer = 0.05;
    /** @type {number} HUD update timer */
    this._hudTimer = 0;
    /** @type {function} Bound animate method */
    this._boundAnimate = this.animate.bind(this);
    /** @type {function} Bound resize method */
    this._resizeBound = this.resize.bind(this);
  }

  /**
   * Automatic adaptive post-processing quality (decorative effects only).
   * Manual settings always win; this only steps in under sustained low FPS.
   * @param {number} dt - Delta time in seconds
   */
  maybeAdjustAutoQuality() {
    const pp = this.renderer && this.renderer.postProcessor;
    const preset = this.settings && this.settings.settings ? this.settings.settings.qualityPreset : 'auto';
    if (!pp || preset !== 'auto') return;

    const settingsOpen = this.settings && this.settings.isVisible ? this.settings.isVisible() : false;
    if (settingsOpen || !this.running) return;

    const stats = this.renderer.telemetry.getPercentiles();
    if (stats.samples < 30) return;

    const cfg = pp.getConfig();
    if (stats.p95Ms > 26 && (cfg.ssr || cfg.ssao)) {
      if (cfg.ssr) {
        pp.applyConfig({ ssr: false, reflectionQuality: 'planar' });
      } else if (cfg.ssao) {
        pp.applyConfig({ ssao: false, aoQuality: 'baked' });
      }
    } else if (stats.p95Ms < 13 && !cfg.ssao && !this.renderer.isSoftwareGl) {
      pp.applyConfig({ ssao: true, aoQuality: 'near' });
    }
  }

  /**
   * Initialize the game application. Builds the world, spawns entities,
   * loads saved state, and starts the animation loop.
   * @async
   * @returns {Promise<void>}
   */
  async init() {
    try {
      const footnoteEl = typeof document !== 'undefined' ? document.getElementById('start-footnote') : null;
      if (footnoteEl) {
        footnoteEl.textContent = `BUILD ${BUILD_HASH.toUpperCase()} · KEYBOARD + MOUSE / GAMEPAD / TOUCH`;
      }
      this._wireUI();
      this.worldBuilder.build();
      this.physics.initStreetProps(SIM_SEEDS.props);
      await this.physics.init().catch((err) => { console.warn('Rapier WASM init fallback:', err); });
      this.streamer = new WorldStreamer(this.renderer.scene);
      this.streamer.bindChunkMeshGroups(
        this.worldBuilder.getChunkMidGroups(),
        this.worldBuilder.getChunkDetailGroups(),
        this.worldBuilder.getChunkImpostorGroups(),
        this.worldBuilder.getChunkGroups(),
      );
      this.interiorManager = createInteriorManager(this.renderer.scene, this.worldBuilder, this.renderer);
      this.interiorManager.setPlayerReference(this.player, this.renderer.camera);
      this.junctions = buildJunctions(252, 30, 16);
      this.pedestrianAI = new PedestrianAI(this.worldBuilder, this.junctions, SIM_SEEDS.pedestrians);
      this.trafficAI = new TrafficAISystem(this.worldBuilder, this.junctions, SIM_SEEDS.traffic);
      this.addGarage();
      this.addParkedVehicles();
      this.addRegattaBuoys();
      this.addSkyRings();
      this.addTraffic();
      this.addPedestrians();
      this.safehouseSystem = new SafehouseSystem(this.worldBuilder, this.economy);
      this.safehouseSystem.init(this.renderer.scene);
      this.collectibles.init();
      this.pickupSystem = new PickupSystem(this.renderer.scene);
      this.pickupSystem.init();
      this.activitySystem = new ActivitySystem(this.renderer.scene);
      this.encounterController.initPayphones(this.renderer.scene);
      this.worldLoopController.initAmbientLife(this.renderer.scene);
      this.combat = new CombatSystem(this);
      this.character.setCoverSystem(this.combat.coverSystem);
      this.combat.install();
      this.weaponWheel = new WeaponWheel(this.ui, this.combat, this.input, {
        onTimeScaleChange: (scale) => { this.timeScale = scale; },
        canOpen: () => Boolean(
          this.running
          && !this.paused
          && !this.playerState?.inPlane
          && !this.mapSystem?.isVisible?.()
          && !this.settings?.isVisible?.()
          && !this.dialogue?.isActive?.()
          && !this.miniGameSystem?.isActive?.()
          && !this.careerCloudController?.isOpen?.()
          && !this.photoModeController?.active
          && !this.photoModeController?.isOpen?.()
          && !(this.ui.phoneScreen && !this.ui.phoneScreen.classList.contains('hidden'))
          && !(this.ui.shopScreen && !this.ui.shopScreen.classList.contains('hidden'))
          && !(this.ui.safehouseTerminalScreen && !this.ui.safehouseTerminalScreen.classList.contains('hidden'))
          && !(this.ui.activitiesScreen && !this.ui.activitiesScreen.classList.contains('hidden'))
          && !(this.ui.missionBriefScreen && !this.ui.missionBriefScreen.classList.contains('hidden'))
          && !(this.ui.complete && !this.ui.complete.classList.contains('hidden')),
        ),
      });
      this.weaponWheel.install();
      this.audioManager = new AudioManager();
      this.audioManager.setSubtitleListener((cue) => {
        if (this.subtitleOverlay) this.subtitleOverlay.pushCue(cue);
      });
      this.audioManager.attachReactiveNewsListeners(eventBus, (flash) => {
        if (this.hud?.showStereoBanner && this.radioStation && this.radioStation !== 'none') {
          const meta = getRadioStationMeta(this.radioStation);
          this.hud.showStereoBanner({ ...meta, segmentTitle: flash.headline });
        }
      });
      this._strideTimer = 0;
      this._prevFootPlantSide = null;
      this._pendingMissionOffer = null;
      this._virtualKeys = Object.create(null);
      this._touchDodgeHold = 0;
      this._touchJumpHold = 0;
      this.touchControls = new TouchControls(this.ui.touchControls);
      this.touchControls.setWeaponWheelBridge({
        start: (x, y, id) => this.weaponWheel?.handleTouchDragStart?.(x, y, id),
        move: (x, y, id) => this.weaponWheel?.handleTouchDragMove?.(x, y, id),
        end: (id, apply) => this.weaponWheel?.handleTouchDragEnd?.(id, apply),
      });
      if (this.focusManager) {
        this.focusManager.onGamepadChange = (ev) => {
          if (this.hud) {
            this.hud.toast(ev.connected ? `CONTROLLER CONNECTED` : 'CONTROLLER DISCONNECTED');
          }
          this.settings?.updateGamepadStatus?.();
        };
      }
      await this.saveManager.init();
      this.loadGame();
      applyCharacterStyle(this.player, this.characterStyle);
      applyBoatStyle(this.boatMesh, this.boatStyle);
      this.interiorManager?.setVehicleMeshFactory?.((defId) => {
        const vDef = getVehicleDef(defId);
        return makeVehicleMesh(defId, vDef?.color || 0xff4fa3, false);
      });
      this.interiorManager?.applySafehouseDecor?.(this.safehouseDecor, this.medals);
      const initialCarDefId = this.playerCar?.userData?.defId || 'vehicle.coupe';
      this.shopController?.applyPlateVisual?.(initialCarDefId, this.economy.getVehiclePlate(initialCarDefId));
      this.shopController?.applyStyleVisual?.(initialCarDefId, this.economy.getVehicleStyle?.(initialCarDefId));
      this.hud.syncKeybindingHints(this.input);
      this.renderer.cameraYaw = this.playerState.yaw;

      // Configure SSR selective targets + CSM material shadow shaders once world is built
      if (this.renderer.postProcessor) {
        this.renderer.postProcessor.setSSRSelects([
          ...this.worldBuilder.getReflectiveTargets(),
          this.playerCar,
        ]);
      }
      if (this.cameraController) {
        this.cameraController.setCollisionMeshes([
          this.renderer.worldGroup,
          this.interiorManager ? this.interiorManager.interiorGroup : null,
          this.garageMesh,
        ]);
        this._syncCameraVehicleColliders();
      }
      this.renderer.setupShadowsForScene(this.renderer.scene);
      if (this.settings && this.settings._apply) {
        this.settings._apply();
      }

      // Find a clear spawn position for the player after buildings are placed
      const spawnPos = this.findClearSpawnPosition();
      this.player.position.set(spawnPos.x, 0, spawnPos.z);
      this.playerState.yaw = 0;

      // Place car near player
      let carSpawn = spawnPos.clone().add(new THREE.Vector3(4, 0, 0));
      let carAttempts = 0;
      while (carAttempts < 20 && this.worldBuilder.collidesWithBuildings(carSpawn, 2.0)) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 4 + Math.random() * 6;
        carSpawn.set(spawnPos.x + Math.cos(angle) * dist, 0, spawnPos.z + Math.sin(angle) * dist);
        carAttempts++;
      }
      this.playerCar.position.copy(carSpawn);

      if (!this.mission.getDefinition()) {
        try {
          const nextId = await this.getNextAvailableMissionId();
          const nextDef = await getMission(nextId);
          if (nextDef) this.mission.loadDefinition(nextDef);
        } catch {}
      }

      this.hud.updateMission(this.mission);
      this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
      this.hud.setWanted(this.playerState.wanted);
      this.hud.setLawStatus(this.trafficLaw ? this.trafficLaw.getHudLabel() : 'CLEAR');

      try { await this.renderer.compileAsync(); } catch (err) { console.warn('Shader warm-up skipped; game will continue:', err); }

      this.ui.loading.style.opacity = '0';
      window.setTimeout(() => { if (this.ui.loading) this.ui.loading.remove(); }, 550);

      this._initAttractIntro();

      this.input.install();
      window.addEventListener('resize', this._resizeBound);

      // Direct keyboard input (direct fallback for reliable movement)
      window.addEventListener('keydown', this._onKeyDownDirect);
      window.addEventListener('keyup', this._onKeyUpDirect);

      this.renderer.setAnimationLoop(this._boundAnimate);
    } catch (err) {
      console.error('Palm Mirage failed to initialize:', err);
      const loading = document.getElementById('loading-screen');
      if (loading) {
        loading.innerHTML = '<div class="loading-emblem">!</div><span>GAME INITIALIZATION FAILED</span><small style="letter-spacing:0;color:#b9c2cf">See browser console for details.</small>';
      }
    }
  }

  _initAttractIntro() {
    let autostart = false;
    try {
      autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      autostart = false;
    }

    if (autostart) {
      this._introFlyoverActive = false;
      if (this.ui.attractBanner) this.ui.attractBanner.classList.add('hidden');
      if (this.ui.start) this.ui.start.classList.add('hidden');
      this.running = true;
      this.input?.setGameActive(true);
      document.body.dataset.state = 'playing';
      if (this.minimap && this.worldBuilder) this.drawMinimap();
      return;
    }

    document.body.dataset.state = 'title';
    const seen = readClientPref(this._introSeenKey) === '1';

    if (seen) {
      this._introFlyoverActive = false;
      if (this.ui.attractBanner) this.ui.attractBanner.classList.add('hidden');
      if (this.ui.start) {
        this.ui.start.classList.remove('hidden');
        if (this.focusManager) this.focusManager.activate(this.ui.start);
      }
      return;
    }

    this._introFlyoverActive = true;
    this._introFlyoverElapsed = 0;
    if (this.ui.start) this.ui.start.classList.add('hidden');
    if (this.ui.attractBanner) this.ui.attractBanner.classList.remove('hidden');

    this._onSkipAttract = () => this._finishAttractIntro();
    window.addEventListener('keydown', this._onSkipAttract, { once: true });
    window.addEventListener('pointerdown', this._onSkipAttract, { once: true });
    window.addEventListener('touchstart', this._onSkipAttract, { once: true });
  }

  _finishAttractIntro() {
    if (!this._introFlyoverActive) return;
    this._introFlyoverActive = false;
    writeClientPref(this._introSeenKey, '1');
    if (this._onSkipAttract) {
      window.removeEventListener('keydown', this._onSkipAttract);
      window.removeEventListener('pointerdown', this._onSkipAttract);
      window.removeEventListener('touchstart', this._onSkipAttract);
      this._onSkipAttract = null;
    }
    if (this.ui.attractBanner) this.ui.attractBanner.classList.add('hidden');
    if (!this.running && this.ui.start) {
      this.ui.start.classList.remove('hidden');
      if (this.focusManager) this.focusManager.activate(this.ui.start);
    }
  }

  /**
   * Handle window resize events.
   */
  resize() { this.renderer.resize(); }

  /**
   * Get the current focus position (player, vehicle, or boat).
   * @returns {THREE.Vector3} The focus position
   */
  getFocusPosition() {
    if (this.playerState.inPlane && this.planeMesh) return this.planeMesh.position;
    if (this.playerState.inBoat) return this.boatMesh.position;
    return this.playerState.inVehicle ? this.playerCar.position : this.player.position;
  }

  /**
   * Get the district name for a world position.
   * @param {THREE.Vector3} pos - World position
   * @returns {string} District name
   */
  districtFor(pos) {
    if (this.interiorManager && this.interiorManager.isInside()) {
      return (this.interiorManager.getActiveTitle() || 'INTERIOR').toUpperCase();
    }
    return getZoneDisplayName(pos.x, pos.z);
  }

  /**
   * Spawn traffic vehicles into the world.
   */
  addTraffic() {
    const count = 12;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .42, metalness: .2 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x638795, roughness: .28, metalness: .12, transparent: true, opacity: .78 });
    this.trafficBodyMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, .58, 3.8), bodyMat, count);
    this.trafficCabinMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.48, .62, 1.9), cabinMat, count);
    const headGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffd480, emissiveIntensity: 2.2 });
    const tailGlowMat = new THREE.MeshStandardMaterial({ color: 0xff554d, emissive: 0xff2222, emissiveIntensity: 2.0 });
    this.trafficHeadlightMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.45, .14, .12), headGlowMat, count);
    this.trafficTaillightMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.45, .14, .12), tailGlowMat, count);
    const bodyColors = [0x7396a6, 0xc6a16b, 0x5f6f87, 0xb9bab1, 0x3e796f];
    this.traffic = this.trafficAI ? this.trafficAI.spawn(count, bodyColors) : [];
    const tempObject = new THREE.Object3D();
    for (let i = 0; i < this.traffic.length; i++) {
      const car = this.traffic[i];
      tempObject.position.set(car.position.x, .36, car.position.z);
      tempObject.rotation.set(0, car.yaw, 0);
      tempObject.scale.set(1, 1, 1);
      tempObject.updateMatrix();
      this.trafficBodyMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(car.position.x, .91, car.position.z - .12);
      tempObject.updateMatrix();
      this.trafficCabinMesh.setMatrixAt(i, tempObject.matrix);
      this.trafficBodyMesh.setColorAt(i, new THREE.Color(car.color));
    }
    this.trafficBodyMesh.frustumCulled = false;
    this.trafficCabinMesh.frustumCulled = false;
    this.trafficHeadlightMesh.frustumCulled = false;
    this.trafficTaillightMesh.frustumCulled = false;
    this.trafficBodyMesh.instanceMatrix.needsUpdate = true;
    this.trafficCabinMesh.instanceMatrix.needsUpdate = true;
    if (this.trafficBodyMesh.instanceColor) this.trafficBodyMesh.instanceColor.needsUpdate = true;
    this.renderer.scene.add(this.trafficBodyMesh, this.trafficCabinMesh, this.trafficHeadlightMesh, this.trafficTaillightMesh);
  }

  addPedestrians() {
    const count = 42;
    const clothing = [0xb45e51, 0x476b8b, 0xd0ae74, 0x647c5f, 0x8d75a4, 0x4d5968];
    const umbrellaColors = [0x0ea5e9, 0xf43f5e, 0xfacc15, 0x1e293b, 0x10b981];
    this.pedestrianBodyMesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.22, .62, 3, 6), new THREE.MeshStandardMaterial({ color: 0xd8d2cb, roughness: .92 }), count);
    this.pedestrianHeadMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.17, 8, 6), new THREE.MeshStandardMaterial({ color: 0xeae3dc, roughness: .88 }), count);
    this.pedestrianHatMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .22, .12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75 }), count);
    this.pedestrianUmbrellaMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(.58, .28, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55 }), count);
    this.pedestrianBodyMesh.frustumCulled = false;
    this.pedestrianHeadMesh.frustumCulled = false;
    this.pedestrianHatMesh.frustumCulled = false;
    this.pedestrianUmbrellaMesh.frustumCulled = false;
    const npcs = this.pedestrianAI.spawn(count);
    const tempObject = new THREE.Object3D();
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      npc.health = getTargetHealth('pedestrian');
      tempObject.position.set(npc.position.x, .53, npc.position.z);
      tempObject.rotation.set(0, npc.direction, 0);
      tempObject.scale.set(1, 1, 1);
      tempObject.updateMatrix();
      this.pedestrianBodyMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(npc.position.x, 1.17, npc.position.z);
      tempObject.updateMatrix();
      this.pedestrianHeadMesh.setMatrixAt(i, tempObject.matrix);
      this.pedestrianHatMesh.setMatrixAt(i, zeroMat);
      this.pedestrianUmbrellaMesh.setMatrixAt(i, zeroMat);
      tmpCol.setHex(npc.shirtColor ?? clothing[i % clothing.length]);
      this.pedestrianBodyMesh.setColorAt(i, tmpCol);
      tmpCol.setHex(npc.skinTone ?? 0xd5a47f);
      this.pedestrianHeadMesh.setColorAt(i, tmpCol);
      tmpCol.setHex(npc.hatType === 'hardhat' ? 0xfacc15 : (npc.hatType === 'badge_cap' ? 0x1e3a8a : (npc.hatType === 'fedora' ? 0xfef3c7 : 0x334155)));
      this.pedestrianHatMesh.setColorAt(i, tmpCol);
      tmpCol.setHex(umbrellaColors[i % umbrellaColors.length]);
      this.pedestrianUmbrellaMesh.setColorAt(i, tmpCol);
    }
    this.pedestrianBodyMesh.instanceMatrix.needsUpdate = true;
    this.pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
    this.pedestrianHatMesh.instanceMatrix.needsUpdate = true;
    this.pedestrianUmbrellaMesh.instanceMatrix.needsUpdate = true;
    if (this.pedestrianBodyMesh.instanceColor) this.pedestrianBodyMesh.instanceColor.needsUpdate = true;
    if (this.pedestrianHeadMesh.instanceColor) this.pedestrianHeadMesh.instanceColor.needsUpdate = true;
    if (this.pedestrianHatMesh.instanceColor) this.pedestrianHatMesh.instanceColor.needsUpdate = true;
    if (this.pedestrianUmbrellaMesh.instanceColor) this.pedestrianUmbrellaMesh.instanceColor.needsUpdate = true;
    this.renderer.scene.add(this.pedestrianBodyMesh, this.pedestrianHeadMesh, this.pedestrianHatMesh, this.pedestrianUmbrellaMesh);
  }

  /**
   * Add garage building to the world.
   */
  addGarage() {
    this.garagePos = new THREE.Vector3(-45, 0, 2);
    const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    const garage = new THREE.Group();
    const door = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 0.4), mat(0x3a4550, 0.5));
    door.position.set(0, 2, -0.21); door.castShadow = true; garage.add(door);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(11, 4.6, 0.6), mat(0x242d35, 0.6));
    frame.position.set(0, 2.3, -0.31); frame.castShadow = true; garage.add(frame);
    const light = new THREE.PointLight(0xffd29b, 0.6, 14, 2); light.position.set(0, 4, -1); garage.add(light);
    garage.position.copy(this.garagePos);
    garage.position.y = 0;
    this.renderer.scene.add(garage);
    this.garageMesh = garage;
  }

  /**
   * Add parked vehicles near the garage.
   */
  addParkedVehicles() {
    this.parkedVehicles = [];
    const spots = [
      { defId: 'vehicle.sedan', position: new THREE.Vector3(-52, 0, 2), yaw: 0 },
      { defId: 'vehicle.compact', position: new THREE.Vector3(-58, 0, 2), yaw: 0 },
      { defId: 'vehicle.van', position: new THREE.Vector3(-64, 0, 2), yaw: 0 },
      { defId: 'vehicle.sport', position: new THREE.Vector3(-38, 0, 2), yaw: 0 },
      { defId: 'vehicle.motorcycle', position: new THREE.Vector3(-32, 0, 2), yaw: 0 },
    ];
    for (const spot of spots) {
      const def = getVehicleDef(spot.defId);
      const mesh = makeVehicleLOD(spot.defId, def.color, false);
      mesh.position.copy(spot.position);
      mesh.rotation.y = spot.yaw;
      mesh.userData.playerInCar = false;
      mesh.userData.defId = spot.defId;
      this.renderer.scene.add(mesh);
      this.parkedVehicles.push({ mesh, defId: spot.defId, position: spot.position, yaw: spot.yaw });
    }
  }

  /**
   * Add regatta buoy markers to the world.
   */
  addRegattaBuoys() {
    const buoyGeo = new THREE.CylinderGeometry(0.55, 0.75, 2.2, 10);
    this.regatta.buoys = this.regatta.coords.map(([bx, bz], idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: idx === 0 ? 0x00f0ff : 0xff6a3d,
        emissive: idx === 0 ? 0x00a8cc : 0xff4010,
        emissiveIntensity: idx === 0 ? 1.8 : 0.6,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(buoyGeo, mat);
      mesh.position.set(bx, 0.6, bz);
      this.renderer.scene.add(mesh);
      return mesh;
    });
  }

  /**
   * Add aerial sky rings for the Sunfield seaplane air tour.
   */
  addSkyRings() {
    const ringGeo = new THREE.TorusGeometry(4.2, 0.38, 10, 24);
    this.skyRings.rings = this.skyRings.coords.map(([rx, ry, rz], idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: idx === 0 ? 0x00f0ff : 0xffa852,
        emissive: idx === 0 ? 0x00b4d8 : 0xff6a28,
        emissiveIntensity: idx === 0 ? 1.8 : 0.6,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.position.set(rx, ry, rz);
      this.renderer.scene.add(mesh);
      return mesh;
    });
  }

  updateSkyRings(dt) {
    const activeSky = this.activitySystem?.active?.def?.id === 'activity.sky-rings' ? this.activitySystem.active : null;
    for (let i = 0; i < this.skyRings.rings.length; i++) {
      const r = this.skyRings.rings[i];
      r.rotation.z += dt * 0.75;
      const isTarget = activeSky ? i === activeSky.index : i === 0;
      r.material.emissiveIntensity = isTarget ? 2.1 : 0.35;
      r.material.color.setHex(isTarget ? 0x00f0ff : 0xffa852);
      r.material.emissive.setHex(isTarget ? 0x00b8d4 : 0x883a10);
    }
    if (!this.playerState.inPlane || !this.planeMesh || !this.activitySystem) return;
    if (!this.activitySystem.isActive()) {
      const first = this.skyRings.rings[0];
      if (first && this.planeMesh.position.distanceTo(first.position) < 9.5) {
        if (this.activitySystem.start('activity.sky-rings')) {
          eventBus.emit('activity:started', { activityId: 'activity.sky-rings', title: 'Sunfield Sky Tour' });
          this.hud.toast('SUNFIELD SKY TOUR · FLY THROUGH ALL 5 RINGS IN 60S');
          this.hud.updateMission(this.mission, this.activitySystem.getHudState());
        }
      }
    }
  }

  /**
   * Update regatta buoy animations and race trigger.
   * @param {number} dt - Delta time in seconds
   */
  updateRegatta(_dt) {
    const activeRegatta = this.activitySystem?.active?.def?.id === 'activity.regatta' ? this.activitySystem.active : null;
    for (let i = 0; i < this.regatta.buoys.length; i++) {
      const b = this.regatta.buoys[i];
      b.position.y = 0.55 + Math.sin(this.totalTime * 2.4 + i) * 0.16;
      const isTarget = activeRegatta ? i === activeRegatta.index : i === 0;
      b.material.emissiveIntensity = isTarget ? 2.1 : 0.35;
      b.material.color.setHex(isTarget ? 0x00f0ff : 0xff6a3d);
      b.material.emissive.setHex(isTarget ? 0x00b8d4 : 0x882210);
    }
    if (!this.playerState.inBoat || !this.boatMesh || !this.activitySystem) return;
    if (!this.activitySystem.isActive()) {
      const startBuoy = this.regatta.buoys[0];
      if (startBuoy && Math.hypot(this.boatMesh.position.x - startBuoy.position.x, this.boatMesh.position.z - startBuoy.position.z) < 7.5) {
        if (this.activitySystem.start('activity.regatta')) {
          eventBus.emit('activity:started', { activityId: 'activity.regatta', title: 'Palm Mirage Regatta' });
          this.hud.toast('PALM MIRAGE REGATTA · HIT ALL 5 BUOYS IN 45S');
          this.hud.updateMission(this.mission, this.activitySystem.getHudState());
        }
      }
    }
  }

  _collectLawWitnesses(pos, radius = 28) {
    const list = [];
    if (this.pedestrianAI && typeof this.pedestrianAI.queryNearby === 'function') {
      const peds = this.pedestrianAI.queryNearby(pos.x, pos.z, radius, this._npcQueryOut);
      for (let i = 0; i < peds.length; i++) list.push(peds[i]);
    }
    if (this.police && typeof this.police.getUnits === 'function') {
      for (const u of this.police.getUnits()) {
        if (u && u.state !== 'idle' && u.mesh) {
          list.push({ position: u.mesh.position, dead: false });
        }
      }
    }
    return list;
  }

  _findNearbyTrafficIndex(pos, range = MOVEMENT_CONFIG.vehicle.enterRange) {
    if (!Array.isArray(this.traffic) || !pos) return -1;
    let bestIdx = -1;
    let bestDist = range;
    for (let i = 0; i < this.traffic.length; i++) {
      const tr = this.traffic[i];
      if (!tr || tr.hijacked) continue;
      const d = pos.distanceTo(tr.position);
      if (d <= bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  _mountVehicleInstance(mesh, defId, pos, yaw, parkedRecord = null, healthOverride = null, options = {}) {
    const def = getVehicleDef(defId);
    if (this.playerCar && this.playerCar !== mesh) {
      this.playerCar.userData.playerInCar = false;
      this.playerCar.visible = true;
      if (this.playerCar.userData.defId && this.economy.ownsVehicle(this.playerCar.userData.defId)) {
        this.economy.setVehicleHealth(this.playerCar.userData.defId, this.carState.health);
      }
      this.parkedVehicles.push({
        mesh: this.playerCar,
        defId: this.playerCar.userData.defId || 'vehicle.coupe',
        position: this.playerCar.position.clone(),
        yaw: this.carState.yaw || this.playerCar.rotation.y,
      });
    }

    if (parkedRecord) {
      this.parkedVehicles = this.parkedVehicles.filter((p) => p !== parkedRecord);
    }

    mesh.visible = true;
    mesh.position.copy(pos);
    mesh.rotation.set(0, yaw, 0);
    mesh.userData.playerInCar = true;
    mesh.userData.defId = defId;
    if (!mesh.parent) this.renderer.scene.add(mesh);

    const owned = this.economy.ownsVehicle(defId);
    const savedPaintId = owned ? this.economy.getVehiclePaint(defId) : null;
    const savedPaintDef = savedPaintId ? getPaintColor(defId, savedPaintId) : null;
    const paintHex = savedPaintDef ? savedPaintDef.color : def.color;
    const upgrades = owned ? this.economy.getUpgradeBonuses(defId) : null;
    const health = healthOverride !== null
      ? healthOverride
      : (owned ? this.economy.getVehicleHealth(defId) : (def.health || 100));

    this.playerCar = mesh;
    this.carState = {
      velocity: 0,
      yaw,
      velocityYaw: yaw,
      slipAngleDeg: 0,
      steer: 0,
      maxSpeed: def.maxSpeed,
      boost: 100,
      boosting: false,
      health,
      maxHealth: def.health || 100,
      damaged: health < (def.health || 100) * 0.65,
      damageLevel: 'intact',
      destroyed: health <= 0,
      emittingSmoke: health > 0 && health <= (def.health || 100) * 0.4,
      emittingFire: health <= 0,
      engineOn: true,
      engineState: 'idle',
      gear: 1,
      rpm: 0,
      drift: 0,
      defName: def.name,
    };

    this.vehicle = new VehicleController(this.playerCar, this.worldBuilder, def, this.physics, upgrades, {
      onBackfire: (p, y) => this._emitExhaustBackfire(p, y),
    });
    this.vehicle.state = this.carState;
    this.vehicle.takeDamage(0);
    this.vehicle.setEngine(true, options.ignitionDelaySec || 0);

    if (Array.isArray(this.playerCar.userData.paintMeshes)) {
      this.playerCar.userData.baseColor = paintHex;
      if (!this.carState.destroyed) {
        for (const pm of this.playerCar.userData.paintMeshes) {
          if (pm && pm.material) pm.material.color.setHex(paintHex);
        }
      }
    }

    if (owned) {
      this.economy.setActiveVehicle(defId);
    }
    this.shopController?.applyPlateVisual?.(defId, this.economy.getVehiclePlate(defId));
    this.shopController?.applyStyleVisual?.(defId, this.economy.getVehicleStyle?.(defId));

    this.playerState.inVehicle = true;
    if (this.combat) {
      this.combat.interruptAttack({ cancelReload: true });
      this.combat.coverSystem.exitCover();
    }
    this.player.visible = false;
    if (typeof this.vehicle.triggerDoor === 'function') {
      this.vehicle.triggerDoor(0.32, options.doorSide || 'driver');
    }
    this.cameraController.setAiming(false);
    this.cameraController.setInVehicle(true);
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('enter_vehicle', 0.28);
    this._syncCameraVehicleColliders();
    this.player.position.copy(pos);
    this.playerState.yaw = yaw;
    const swapped = wantedSystem.notifyVehicleChanged(defId, !wantedSystem.hasPoliceLOS);
    if (swapped) {
      this.playerState.wanted = wantedSystem.getLevel();
      this.hud.setWanted(this.playerState.wanted);
      this.hud.toast('VEHICLE SWAPPED OUT OF SIGHT · HEAT REDUCED');
    }
    this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
    if (this.radioStation && this.radioStation !== 'none' && this.hud?.showStereoBanner) {
      this.hud.showStereoBanner(getRadioStationMeta(this.radioStation));
    }
    if (!options.suppressEmit) {
      eventBus.emit('vehicle:entered', { vehicleId: defId, mode: 'car' });
    }
  }

  /* ======================== VEHICLE ENTRY / EXIT SEQUENCING ======================== */

  /**
   * Per-class entry/exit metadata merged from vehicle-catalog.js with safe defaults.
   */
  _getEntryMeta(defId) {
    const def = getVehicleDef(defId);
    return def && def.entry ? def.entry : {
      transitionStyle: 'door',
      doorSide: 'driver',
      doorSwingRad: 1.5,
      seatOffset: { x: -0.2, y: 0.02, z: 0.0 },
      entryDuration: 0.8,
      rushDuration: 0.45,
      exitDuration: 0.5,
    };
  }

  /**
   * True when the player is giving directional input (used to interrupt entry before seated).
   * Reuses the preallocated _moveAxesScratch — zero allocation.
   */
  _playerInputMoving() {
    if (!this.input) return false;
    if (typeof this.input.moveAxes === 'function') {
      this.input.moveAxes(this._moveAxesScratch);
      return this._moveAxesScratch.forward !== 0 || this._moveAxesScratch.right !== 0;
    }
    if (typeof this.input.isPressed === 'function') {
      return Boolean(
        this.input.isPressed('KeyW') || this.input.isPressed('KeyS') ||
        this.input.isPressed('KeyA') || this.input.isPressed('KeyD')
      );
    }
    return false;
  }

  /**
   * Begin a non-instant, interruptible vehicle entry sequence.
   * Total time: 0.65-0.95s normal, 0.45s rush (Shift held).
   * Cancellable before seated by moving (WASD) or tapping the vehicle key again.
   */
  _vehicleShortLabel(defId) {
    const def = getVehicleDef(defId);
    const cls = String(def?.class || '').toLowerCase();
    if (cls === 'motorcycle') return 'MOTORCYCLE';
    if (cls === 'golf-cart') return 'GOLF CART';
    if (cls === 'sports-coupe') return 'COUPE';
    if (cls === 'sports' || cls === 'sport') return 'SPORT CAR';
    if (cls === 'muscle') return 'MUSCLE CAR';
    if (cls === 'utility-van' || cls === 'swat-van') return 'VAN';
    if (cls === 'flatbed') return 'FLATBED';
    if (cls === 'compact') return 'COMPACT';
    if (cls === 'pursuit') return 'INTERCEPTOR';
    return 'SEDAN';
  }

  _beginEntry(mesh, defId, pos, yaw, opts = {}) {
    if (this._mountSeq.isExitActive()) return;
    const entryMeta = opts.entryMeta || this._getEntryMeta(defId);
    const vehicleLabel = opts.vehicleLabel || this._vehicleShortLabel(defId);
    this._mountSeq.beginEntry({
      defId,
      kind: opts.kind || 'car',
      entryMeta,
      mesh,
      yaw: yaw || 0,
      pos: pos ? pos.clone() : null,
      now: this.totalTime || 0,
      rush: Boolean(opts.rush),
      parkedRecord: opts.parkedRecord || null,
      trafficIdx: opts.trafficIdx ?? -1,
      trafficMesh: opts.trafficMesh || null,
      trafficColor: opts.trafficColor || null,
      occupied: Boolean(opts.occupied),
      isPolice: Boolean(opts.isPolice),
      heatReported: Boolean(opts.heatReported),
      lawEvaluated: Boolean(opts.lawEvaluated),
      healthOverride: opts.healthOverride != null ? opts.healthOverride : null,
      vehicleLabel,
    });
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('enter_vehicle', 0.34);
    const e0 = this._mountSeq.entry;
    if (mesh && e0) {
      mesh.userData.doorSide = e0.doorSide || 'driver';
      mesh.userData.doorHoldTimer = 0;
    }
    if (opts.kind === 'plane') this.hud?.toast?.('BOARDING SUNBIRD SEAPLANE');
    else if (opts.kind === 'boat') this.hud?.toast?.('BOARDING SPEEDBOAT');
    else if (opts.occupied) this.hud?.toast?.(`HIJACKING ${vehicleLabel}`);
    else if (entryMeta?.transitionStyle === 'straddle') this.hud?.toast?.(`MOUNTING ${vehicleLabel}`);
    else this.hud?.toast?.(`ENTERING ${vehicleLabel}`);
  }

  /** Map a 0..1 open amount to the vehicle's hinged door target angle. */
  _applyMountDoor(mesh, doorSide, open01) {
    if (!mesh || !mesh.userData) return;
    const sign = doorSide === 'passenger' ? -1 : 1;
    mesh.userData.doorSide = doorSide;
    mesh.userData.doorHoldTimer = 0;
    mesh.userData.doorTargetAngle = sign * (MOVEMENT_CONFIG.vehicle.doorOpenAngle || 1.12) * clamp(open01, 0, 1);
  }

  _cancelEntry() {
    if (!this._mountSeq.isEntryActive()) return;
    const e = this._mountSeq.entry;
    if (e && e.mesh && e.mesh.userData) {
      e.mesh.userData.doorTargetAngle = 0;
    }
    this._mountSeq.cancelEntry();
    if (this.player && !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane) {
      this.player.visible = true;
    }
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('exit_vehicle', 0.2);
  }

  _cancelMountTransitions(reason = 'cancel') {
    const hadEntry = this._mountSeq.isEntryActive();
    const hadExit = this._mountSeq.isExitActive();
    if (hadEntry) {
      const e = this._mountSeq.entry;
      if (e?.mesh?.userData) e.mesh.userData.doorTargetAngle = 0;
      this._mountSeq.cancelEntry();
    }
    if (hadExit) {
      const x = this._mountSeq.exit;
      if (x?.mesh?.userData) x.mesh.userData.doorTargetAngle = 0;
      this._mountSeq.cancelExit();
    }
    if ((hadEntry || hadExit) && this.player && !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane) {
      this.player.visible = true;
    }
    if (reason === 'cancel' && hadEntry) {
      this.hud?.toast?.('ENTRY CANCELLED');
    }
  }

  _performHijackPullOut(e) {
    if (!e || !e.pos) return;
    if (!e.lawEvaluated && this.trafficLaw) {
      const district = this.districtFor(e.pos);
      const witnesses = this._collectLawWitnesses(e.pos);
      const lawRes = this.trafficLaw.evaluateVehicleEntry({
        occupied: true,
        owned: false,
        district,
        pos: e.pos,
        witnesses,
        wantedSystem,
      });
      e.heatReported = Boolean(lawRes?.heatReported);
      e.lawEvaluated = true;
      this.hud?.setLawStatus?.(this.trafficLaw.getHudLabel());
    }
    // Pull driver NPC out onto the street with physical push impulse (never deleted!)
    if (this.pedestrianAI && typeof this.pedestrianAI.getNPCs === 'function') {
      const driverNpc = this.pedestrianAI.getNPCs().find((n) => !n.dead);
      if (driverNpc) {
        const pushSign = e.doorSide === 'passenger' ? 1 : -1;
        const sideX = Math.cos(e.yaw) * pushSign;
        const sideZ = -Math.sin(e.yaw) * pushSign;
        const tx = clamp(e.pos.x + sideX * 2.4, WORLD_BOUNDS.minX + 1.5, WORLD_BOUNDS.maxX - 1.5);
        const tz = clamp(e.pos.z + sideZ * 2.4, WORLD_BOUNDS.minZ + 1.5, WORLD_BOUNDS.maxZ - 1.5);
        driverNpc.position.set(tx, 0, tz);
        driverNpc.state = 'flee';
        driverNpc.stateTimer = 7.5;
        driverNpc.stagger = Math.min(100, (driverNpc.stagger || 0) + 45);
        driverNpc.staggerTimer = 0.8;
        if (driverNpc._fleeFromVec) {
          driverNpc._fleeFromVec.copy(e.pos);
          driverNpc.fleeFrom = driverNpc._fleeFromVec;
        } else {
          driverNpc.fleeFrom = e.pos.clone();
        }
      }
    }
    if (e.isPolice && this.police && typeof this.police.investigateLocation === 'function') {
      this.police.investigateLocation(e.pos);
    }
    audio.playImpact();
  }

  /**
   * Shared post-mount setup so every entry path emits identical, valid
   * EventBus 'vehicle:entered' payloads once per completed transition.
   */
  _finalizeVehicleMount(defId) {
    this.playerState.inVehicle = true;
    if (this.combat) {
      this.combat.interruptAttack({ cancelReload: true });
      this.combat.coverSystem.exitCover();
    }
    this.player.visible = false;
    this.cameraController.setAiming(false);
    this.cameraController.setInVehicle(true);
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('enter_vehicle', 0.28);
    this._syncCameraVehicleColliders();
    if (this.player && this.playerCar) this.player.position.copy(this.playerCar.position);
    this.playerState.yaw = this.carState ? this.carState.yaw : 0;
    const swapped = wantedSystem.notifyVehicleChanged(defId, !wantedSystem.hasPoliceLOS);
    if (swapped) {
      this.playerState.wanted = wantedSystem.getLevel();
      this.hud.setWanted(this.playerState.wanted);
    }
    this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
    if (this.radioStation && this.radioStation !== 'none' && this.hud?.showStereoBanner) {
      this.hud.showStereoBanner(getRadioStationMeta(this.radioStation));
    }
    if (this.settings?.settings?.jukeboxAutoPlayEnabled && this.jukeboxSystem && !this.jukeboxSystem.playing) {
      this.jukeboxSystem.play(null, this.cassetteHunt);
    }
    eventBus.emit('vehicle:entered', { vehicleId: defId, mode: 'car' });
  }

  _finalizePlaneEntry(e) {
    if (this.combat) {
      this.combat.interruptAttack({ cancelReload: true });
      this.combat.coverSystem.exitCover();
    }
    this.playerState.inPlane = true;
    this.player.visible = false;
    this.aircraft.setActive(true);
    this.aircraft.state.propSpinFactor = 1.0;
    this.cameraController.setAiming(false);
    this.cameraController.setInVehicle(true);
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('enter_vehicle', 0.45);
    this._syncCameraVehicleColliders();
    this._applyMountDoor(e.mesh, 'driver', 0);
    eventBus.emit('vehicle:entered', { vehicleId: 'vehicle.sunbird-seaplane', mode: 'plane' });
    this.hud.toast('SUNBIRD SEAPLANE · HOLD W TO ACCELERATE, SHIFT TO CLIMB');
  }

  _finalizeBoatEntry(e) {
    if (this.combat) {
      this.combat.interruptAttack({ cancelReload: true });
      this.combat.coverSystem.exitCover();
    }
    this.playerState.inBoat = true;
    this.boat.state.active = true;
    this.boat.state.velocity = 0;
    this.boat.state.throttleRamp = 0.25;
    this.player.visible = false;
    this.cameraController.setAiming(false);
    this.cameraController.setInVehicle(true);
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('enter_vehicle', 0.45);
    this._syncCameraVehicleColliders();
    this._applyMountDoor(e.mesh, 'driver', 0);
    eventBus.emit('vehicle:entered', { vehicleId: 'vehicle.speedboat', mode: 'boat' });
    this.hud.toast('SPEEDBOAT BOARDED · HIT CYAN BUOY TO RACE');
  }

  _completeEntry() {
    const e = this._mountSeq.entry;
    if (!e || !e.active) return;
    this._mountSeq.entry.active = false;
    if (e.kind === 'plane') {
      this._finalizePlaneEntry(e);
      return;
    }
    if (e.kind === 'boat') {
      this._finalizeBoatEntry(e);
      return;
    }
    const mountOpts = {
      suppressEmit: true,
      ignitionDelaySec: MOVEMENT_CONFIG.vehicle.ignitionDelaySec || 0.28,
      doorSide: e.doorSide || 'driver',
    };
    if (e.occupied) {
      const stolenMesh = makeVehicleMesh(e.defId || 'vehicle.sedan', e.trafficColor || 0x7396a6, Boolean(e.isPolice));
      this._mountVehicleInstance(stolenMesh, e.defId || 'vehicle.sedan', e.pos, e.yaw, null, 100, mountOpts);
      if (e.trafficIdx >= 0 && Array.isArray(this.traffic)) {
        const tr = this.traffic[e.trafficIdx];
        if (tr) { tr.hijacked = true; tr.speed = 0; }
      }
      this.hud?.toast?.(e.heatReported
        ? 'VEHICLE HIJACKED · WITNESS ALERTED POLICE'
        : 'VEHICLE HIJACKED');
    } else {
      this._mountVehicleInstance(e.mesh, e.defId, e.pos, e.yaw, e.parkedRecord, e.healthOverride, mountOpts);
      this.hud?.toast?.('VEHICLE ACQUIRED');
    }
    this._finalizeVehicleMount(e.defId);
  }

  /**
   * Raycast both driver- and passenger-side exit clearance. Returns the side to use.
   * Driver side preferred; passenger side fallback when driver is blocked by walls,
   * railings, or bay water.
   */
  _pickExitSide(mesh, yaw) {
    return this._mountSeq._pickExitSide(mesh, yaw);
  }

  /**
   * Begin exiting the vehicle. Above ~14 m/s triggers a shoulder-roll bailout.
   */
  _beginExit() {
    if (this._mountSeq.isExitActive()) return;
    if (this._mountSeq.isEntryActive()) this._cancelEntry();
    const defId = this.playerCar ? this.playerCar.userData.defId : 'vehicle.coupe';
    const def = getVehicleDef(defId);
    const speed = this.carState ? Math.abs(this.carState.velocity || 0) : 0;
    const bail = speed > (MOVEMENT_CONFIG.vehicle.bailSpeedThreshold || 14);
    const doorSide = this._pickExitSide(this.playerCar, this.carState ? this.carState.yaw : 0);
    this._mountSeq.beginExit({
      defId,
      def,
      mesh: this.playerCar,
      yaw: this.carState ? this.carState.yaw : 0,
      speed,
      doorSide,
      now: this.totalTime || 0,
    });
    const x = this._mountSeq.exit;
    this.hud?.toast?.(bail ? 'HIGH-SPEED BAIL' : 'EXITING VEHICLE');
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('exit_vehicle', bail ? 0.35 : 0.28);
    if (this.playerCar) this._applyMountDoor(this.playerCar, x ? x.doorSide : doorSide, 0.0);
  }

  _updateEntrySequence(dt) {
    const e = this._mountSeq.entry;
    if (!e || !e.active) return;
    const now = this.totalTime || 0;
    const out = this._mountSeq.updateEntry(dt, now, this._playerInputMoving());
    if (out.cancelled) {
      if (e.mesh?.userData) e.mesh.userData.doorTargetAngle = 0;
      if (this.player) this.player.visible = true;
      this.hud?.toast?.('ENTRY CANCELLED');
      return;
    }

    if (out.pullOutTriggered) {
      this._performHijackPullOut(e);
    }

    // Apply hinged door swing on any vehicle/plane even before VehicleController owns it
    if (out.active && e.mesh && e.mesh.userData) {
      this._applyMountDoor(e.mesh, e.doorSide || 'driver', out.doorAngle);
      updateVehicleDoorPivot(e.mesh, dt);
    }

    // Spin up Sunbird propeller smoothly during wing-step boarding
    if (out.active && e.kind === 'plane' && this.aircraft?.state) {
      this.aircraft.state.propSpinFactor = Math.max(this.aircraft.state.propSpinFactor || 0, out.propSpinFactor || 0);
    }

    // Camera dolly handover from on-foot shoulder cam to the class chase distance
    if (out.cameraTargetDist != null && this.cameraController && e.mesh) {
      const curDist = this.cameraController.distance || out.cameraTargetDist;
      this.cameraController.distance = lerp(curDist, out.cameraTargetDist, clamp(out.progress * 1.75, 0, 1));
    }

    // Physically glide Mako along the approach/straddle/gunwale/wing-step offset arc
    if (out.active && e.mesh && this.player) {
      if (out.playerOffset) {
        const sy = Math.sin(e.yaw);
        const cy = Math.cos(e.yaw);
        const ox = out.playerOffset.x;
        const oy = out.playerOffset.y;
        const oz = out.playerOffset.z;
        this.player.position.set(
          e.mesh.position.x + cy * ox + sy * oz,
          e.mesh.position.y + oy,
          e.mesh.position.z - sy * ox + cy * oz,
        );
        this.playerState.yaw = out.playerYaw;
        this.player.rotation.y = out.playerYaw;
      }
      if (e.phase === 'seated') this.player.visible = false;
      else if (e.phase === 'enter' && e.style === 'door') this.player.visible = out.progress < 0.72;
    }

    if (out.complete && out.completeOpts) {
      this._completeEntry();
    }
  }

  _updateExitSequence(dt) {
    if (!this._mountSeq.isExitActive()) return;
    const now = this.totalTime || 0;
    const out = this._mountSeq.updateExit(dt, now);
    const x = this._mountSeq.exit;

    if (out.active && x.mesh && x.mesh.userData) {
      this._applyMountDoor(x.mesh, x.doorSide || 'driver', out.doorAngle);
      updateVehicleDoorPivot(x.mesh, dt);
    }

    if (out.complete && out.completeOpts) {
      this._completeExit({ bail: out.bail, doorSide: out.exitDoorSide, yaw: out.exitYaw, speed: x.speed });
    }
  }

  _completeExit(opts = {}) {
    const x = this._mountSeq.exit;
    if (!x || !x.active) return;
    this._mountSeq.exit.active = false;
    if (x.kind === 'plane') { this._completePlaneExit(x, opts); return; }
    if (x.kind === 'boat') { this._completeBoatExit(x, opts); return; }
    const bail = Boolean(opts.bail) || x.bail;
    const exitedDefId = x.defId;
    const exitRes = resolveVehicleExitPosition(
      x.mesh ? x.mesh.position : new THREE.Vector3(),
      opts.yaw != null ? opts.yaw : x.yaw, this.worldBuilder, this.parkedVehicles
    );
    this.player.position.copy(exitRes.position);
    this.playerState.yaw = opts.yaw != null ? opts.yaw : x.yaw;
    this.player.visible = true;
    // Empty car coasts forward via real physics (VehicleController keeps velVec intact!)
    if (this.playerCar) this.playerCar.userData.playerInCar = false;
    if (x.mesh && x.mesh.userData && x.mesh.userData.defId && this.economy.ownsVehicle(x.mesh.userData.defId)) {
      this.economy.setVehicleHealth(x.mesh.userData.defId, this.carState ? this.carState.health : 100);
    }
    if (this.vehicle && typeof this.vehicle.triggerDoor === 'function') {
      this.vehicle.triggerDoor(0.55, exitRes.doorSide || opts.doorSide || x.doorSide);
    }
    this.cameraController.setAiming(false);
    this.cameraController.setInVehicle(false);
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('exit_vehicle', 0.35);
    if (bail && this.particles) this.particles.emitSparks(this.player.position);
    if (bail) {
      const spd = opts.speed != null ? opts.speed : x.speed;
      const fallDmg = Math.min(18, Math.round((spd - 14) * 0.8));
      if (this.character?.state) {
        this.character.state.velocity.set(Math.sin(x.yaw) * Math.min(9, spd * 0.4), 0, Math.cos(x.yaw) * Math.min(9, spd * 0.4));
        this.character.stumbleTimer = Math.max(this.character.stumbleTimer || 0, 0.55);
      }
      if (fallDmg > 0 && this.playerState) {
        this.playerState.health = Math.max(1, (this.playerState.health ?? 100) - fallDmg);
      }
      this.hud?.toast?.(`BAILED · ${fallDmg > 0 ? fallDmg + ' DMG' : 'ROLL OK'}`);
    } else {
      this.hud?.toast?.('YOU LEFT THE VEHICLE');
    }
    eventBus.emit('vehicle:exited', { vehicleId: exitedDefId, mode: 'car', bail });
  }

  _completePlaneExit(x, opts) {
    this.playerState.inPlane = false;
    this.aircraft.setActive(false);
    const pPos = x.mesh ? x.mesh.position : this.planeMesh.position;
    const isBail = Boolean(opts?.bail || x.bail);
    const rawX = pPos.x + Math.cos(x.yaw) * -3.6;
    const rawZ = pPos.z - Math.sin(x.yaw) * -3.6;
    const ex = clamp(rawX, WORLD_BOUNDS.minX + 2, WORLD_BOUNDS.maxX - 2);
    const ez = clamp(rawZ, WORLD_BOUNDS.minZ + 2, WORLD_BOUNDS.maxZ - 2);
    const waterDepth = this.worldBuilder?.getWaterDepthAt ? this.worldBuilder.getWaterDepthAt(ex, ez) : 0;
    const groundY = this.worldBuilder?.groundHeightAt ? this.worldBuilder.groundHeightAt(ex, ez) : 0;
    this.player.position.set(ex, waterDepth > 0.65 ? -0.35 : Math.max(0, groundY), ez);
    this.playerState.yaw = x.yaw;
    this.player.visible = true;
    this.cameraController.setAiming(false);
    this.cameraController.setInVehicle(false);
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('exit_vehicle', 0.4);
    eventBus.emit('vehicle:exited', { vehicleId: 'vehicle.sunbird-seaplane', mode: 'plane', bail: isBail });
    this.hud.toast(isBail ? (waterDepth > 0.65 ? 'WATER BAILOUT · SWIMMING' : 'PARACHUTE BAILOUT') : 'EXITED SUNBIRD SEAPLANE');
  }

  _completeBoatExit(x, opts) {
    this.playerState.inBoat = false;
    this.boat.state.active = false;
    const exitPos = resolveBoatExitPosition((x.mesh ? x.mesh.position : this.boatMesh.position), this.worldBuilder);
    this.player.position.set(
      clamp(exitPos.x, WORLD_BOUNDS.minX + 1.5, WORLD_BOUNDS.maxX - 1.5),
      exitPos.y,
      clamp(exitPos.z, WORLD_BOUNDS.minZ + 1.5, WORLD_BOUNDS.maxZ - 1.5),
    );
    this.playerState.yaw = exitPos.zone === 'coral-villa-dock' ? -Math.PI / 2 : x.yaw;
    this.player.visible = true;
    this.cameraController.setAiming(false);
    this.cameraController.setInVehicle(false);
    if (this.characterAnimator) this.characterAnimator.triggerOneShot('exit_vehicle', 0.4);
    eventBus.emit('vehicle:exited', { vehicleId: 'vehicle.speedboat', mode: 'boat', zone: exitPos.zone });
    this.hud.toast(exitPos.zone === 'water' ? 'SWIMMING ALONGSIDE SPEEDBOAT' : 'YOU LEFT THE SPEEDBOAT');
  }

  /**
   * Toggle vehicle entry/exit state.
   */
  toggleVehicle() {
    if (!this.running || this.paused || !this.ui.complete.classList.contains('hidden')) return;
    if (this.interiorManager && this.interiorManager.isInside()) {
      this.hud.toast('EXIT BUILDING FIRST');
      return;
    }
    // Pressing F while mid-entry cancels cleanly so Mako never gets stuck!
    if (this._mountSeq.isEntryActive()) {
      this._cancelMountTransitions('cancel');
      return;
    }
    if (this.playerState.inPlane && this.planeMesh) {
      if (this._mountSeq.isExitActive()) return;
      const safe = this.aircraft.isSafeExit(MOVEMENT_CONFIG.vehicle.planeSafeExitSpeed || 8.5);
      const waterDepth = this.worldBuilder?.getWaterDepthAt ? this.worldBuilder.getWaterDepthAt(this.planeMesh.position.x, this.planeMesh.position.z) : 0;
      const allowBail = !safe && (this.planeMesh.position.y > 4.0 || waterDepth > 0.65);
      if (!safe && !allowBail) {
        this.hud.toast('SLOW DOWN TO EXIT SUNBIRD');
        return;
      }
      this._mountSeq.beginExit({
        defId: 'vehicle.seaplane',
        kind: 'plane',
        entryMeta: { transitionStyle: 'wing-step', doorSide: 'driver', exitDuration: allowBail ? 0.45 : 0.72 },
        mesh: this.planeMesh,
        yaw: this.aircraft.state.yaw,
        speed: Math.abs(this.aircraft.state.velocity || 0),
        bail: allowBail,
        now: this.totalTime || 0,
      });
      return;
    }
    if (this.playerState.inBoat) {
      if (this._mountSeq.isExitActive()) return;
      this._mountSeq.beginExit({
        defId: 'vehicle.speedboat',
        kind: 'boat',
        entryMeta: { transitionStyle: 'gunwale', doorSide: 'driver', exitDuration: 0.6 },
        mesh: this.boatMesh,
        yaw: this.boat.state.yaw,
        speed: Math.abs(this.boat.state.velocity || 0),
        now: this.totalTime || 0,
      });
      return;
    }
    if (this.playerState.inVehicle) {
      this._beginExit();
      return;
    } else if (this.player.position.distanceTo(this.playerCar.position) < MOVEMENT_CONFIG.vehicle.enterRange) {
      const defId = this.playerCar.userData.defId || 'vehicle.coupe';
      if (this.economy.ownsVehicle(defId) && this.economy.isVehicleImpounded(defId)) {
        this.hud.toast(`VEHICLE IMPOUNDED · RELEASE FOR $${IMPOUND_RELEASE_FEE} AT GARAGE`);
        return;
      }
      if (this.carState.health <= 0) {
        if (this.economy.ownsVehicle(defId)) {
          this.economy.impoundVehicle(defId);
          this.hud.toast(`WRECKED VEHICLE IMPOUNDED · RELEASE AT GARAGE ($${IMPOUND_RELEASE_FEE})`);
        } else {
          this.hud.toast('VEHICLE DESTROYED');
        }
        return;
      }
      this.cameraController.setAiming(false);
      this._beginEntry(this.playerCar, defId, this.playerCar.position.clone(), this.carState ? this.carState.yaw : this.playerCar.rotation.y, {
        rush: Boolean(this.input && typeof this.input.sprintHeld === 'function' && this.input.sprintHeld()),
      });
      return;
    } else if (this.planeMesh && this.player.position.distanceTo(this.planeMesh.position) < (MOVEMENT_CONFIG.vehicle.planeEnterRange || 6.5)) {
      if (!this.aircraft.canBoard(MOVEMENT_CONFIG.vehicle.planeMaxBoardSpeed || 6.0)) {
        this.hud.toast('SUNBIRD MOVING TOO FAST TO BOARD');
        return;
      }
      this.cameraController.setAiming(false);
      this._beginEntry(this.planeMesh, 'vehicle.seaplane', this.planeMesh.position.clone(), this.aircraft.state.yaw, {
        kind: 'plane',
        entryMeta: { transitionStyle: 'wing-step', doorSide: 'driver', entryDuration: 1.12, rushDuration: 0.65, exitDuration: 0.78 },
        rush: Boolean(this.input && typeof this.input.sprintHeld === 'function' && this.input.sprintHeld()),
      });
      return;
    } else if (this.player.position.distanceTo(this.boatMesh.position) < MOVEMENT_CONFIG.vehicle.boatEnterRange) {
      this.cameraController.setAiming(false);
      this._beginEntry(this.boatMesh, 'vehicle.speedboat', this.boatMesh.position.clone(), this.boat.state.yaw, {
        kind: 'boat',
        entryMeta: { transitionStyle: 'gunwale', doorSide: 'driver', entryDuration: 0.88, rushDuration: 0.52, exitDuration: 0.65 },
        rush: Boolean(this.input && typeof this.input.sprintHeld === 'function' && this.input.sprintHeld()),
      });
      return;
    } else {
      const parked = this.parkedVehicles.find(p => this.player.position.distanceTo(p.position) < MOVEMENT_CONFIG.vehicle.enterRange);
      if (parked) {
        const owned = this.economy.ownsVehicle(parked.defId);
        if (owned && this.economy.isVehicleImpounded(parked.defId)) {
          this.hud.toast(`VEHICLE IMPOUNDED · RELEASE AT GARAGE ($${IMPOUND_RELEASE_FEE})`);
          return;
        }
        if (!owned && this.trafficLaw) {
          const district = this.districtFor(parked.position);
          const witnesses = this._collectLawWitnesses(parked.position);
          const lawRes = this.trafficLaw.evaluateVehicleEntry({
            occupied: false,
            owned: false,
            district,
            pos: parked.position,
            witnesses,
            wantedSystem,
          });
          this.hud.setLawStatus(this.trafficLaw.getHudLabel());
          this._beginEntry(parked.mesh, parked.defId, parked.position.clone(), parked.yaw, {
            parkedRecord: parked,
            heatReported: lawRes.heatReported,
            lawEvaluated: true,
            rush: Boolean(this.input && typeof this.input.sprintHeld === 'function' && this.input.sprintHeld()),
          });
          return;
        }
        // Owned parked vehicles also go through physical timed entry (no instant teleport!)
        this._beginEntry(parked.mesh, parked.defId, parked.position.clone(), parked.yaw, {
          parkedRecord: parked,
          rush: Boolean(this.input && typeof this.input.sprintHeld === 'function' && this.input.sprintHeld()),
        });
        return;
      }

      const trIdx = this._findNearbyTrafficIndex(this.player.position, MOVEMENT_CONFIG.vehicle.enterRange);
      if (trIdx >= 0) {
        const tr = this.traffic[trIdx];
        const trDefId = tr.defId || 'vehicle.sedan';
        // Defer NPC pull-out & witness-gated traffic law evaluation until door opens
        this._beginEntry(tr.mesh, trDefId, tr.position.clone(), tr.yaw, {
          occupied: true,
          isPolice: Boolean(tr.isPolice),
          trafficIdx: trIdx,
          trafficMesh: tr.mesh,
          trafficColor: tr.color || null,
          rush: Boolean(this.input && typeof this.input.sprintHeld === 'function' && this.input.sprintHeld()),
        });
        return;
      }

      this.hud.toast('MOVE CLOSER TO A VEHICLE');
    }
  }

  /**
   * Switch the player's vehicle to a parked vehicle.
   * @param {Object} parked - The parked vehicle object to switch to
   */
  switchVehicle(parked) {
    const def = getVehicleDef(parked.defId);
    if (!this.economy.ownsVehicle(parked.defId)) {
      const price = getVehiclePrice(parked.defId);
      this.hud.toast(`NOT OWNED · BUY ${def.name} FOR $${price} AT SHOP`);
      return;
    }
    this._mountVehicleInstance(parked.mesh, parked.defId, parked.position.clone(), parked.yaw, parked);
    this.hud.toast(`VEHICLE SWITCHED · ${def.name}`);
  }

  _syncCameraVehicleColliders() {
    if (!this.cameraController) return;
    const list = [
      this.playerCar,
      ...(Array.isArray(this.parkedVehicles) ? this.parkedVehicles.map((p) => p && p.mesh) : []),
      this.boatMesh,
      this.planeMesh,
    ].filter(Boolean);
    this.cameraController.setVehicleColliders(list);
  }

  openVehicleShop() {
    return this.shopController.openVehicleShop();
  }

  openWardrobe() {
    return this.shopController.openWardrobe();
  }

  closeShop() {
    return this.shopController.closeShop();
  }

  _computeVehicleDynoStats(defId, bonusesOverride = null) {
    return this.shopController.computeVehicleDynoStats(defId, bonusesOverride);
  }

  _renderShopDyno(defId, previewBonuses = null) {
    return this.shopController.renderShopDyno(defId, previewBonuses);
  }

  _renderShop(mode = this._shopMode || 'shop') {
    return this.shopController.renderShop(mode);
  }

  _spawnOrRetrieveOwnedVehicle(defId) {
    return this.shopController.spawnOrRetrieveOwnedVehicle(defId);
  }

  _makePaintSwatches(vehicleId, cash) {
    return this.shopController.makePaintSwatches(vehicleId, cash);
  }

  _makeUpgradeTiers(vehicleId, cash) {
    return this.shopController.makeUpgradeTiers(vehicleId, cash);
  }

  _applyVehiclePaint(vehicleId, color) {
    return this.shopController.applyVehiclePaint(vehicleId, color);
  }

  /**
   * Get all vehicle definitions.
   * @returns {Object} Vehicle catalog definitions
   */
  getAllVehicleDefs() {
    return vehicleCatalog;
  }

  /**
   * Get the shop price for a vehicle.
   * @param {string} vehicleId - Vehicle definition ID
   * @returns {number} Price in dollars
   */
  getVehicleShopPrice(vehicleId) {
    return getVehiclePrice(vehicleId);
  }

  buyVehicle(vehicleId) {
    return this.shopController.buyVehicle(vehicleId);
  }

  repairVehicle() {
    return this.shopController.repairVehicle();
  }

  _flashInteriorFade() {
    const el = this.ui && this.ui.interiorFade;
    if (!el) return;
    el.classList.add('active');
    window.clearTimeout(this._fadeTimer);
    this._fadeTimer = window.setTimeout(() => el.classList.remove('active'), 240);
  }

  _setExteriorActorsVisible(visible) {
    if (this.playerCar) this.playerCar.visible = visible && !this.playerState.inVehicle;
    if (this.boatMesh) this.boatMesh.visible = visible;
    if (Array.isArray(this.parkedVehicles)) {
      for (const pv of this.parkedVehicles) {
        if (pv && pv.mesh) pv.mesh.visible = visible;
      }
    }
    if (this.trafficBodyMesh) this.trafficBodyMesh.visible = visible;
    if (this.trafficCabinMesh) this.trafficCabinMesh.visible = visible;
    if (this.trafficHeadlightMesh) this.trafficHeadlightMesh.visible = visible;
    if (this.trafficTaillightMesh) this.trafficTaillightMesh.visible = visible;
    if (this.pedestrianBodyMesh) this.pedestrianBodyMesh.visible = visible;
    if (this.pedestrianHeadMesh) this.pedestrianHeadMesh.visible = visible;
    if (this.pedestrianHatMesh) this.pedestrianHatMesh.visible = visible;
    if (this.pedestrianUmbrellaMesh) this.pedestrianUmbrellaMesh.visible = visible;
    if (this.garageMesh) this.garageMesh.visible = visible;
    if (this.mission) {
      if (this.mission.getContact()) this.mission.getContact().visible = visible;
      if (this.mission.getCheckpointMarker()) this.mission.getCheckpointMarker().visible = visible && this.mission.isActive();
    }
    if (this.safehouseSystem && Array.isArray(this.safehouseSystem.markerMeshes)) {
      for (const m of this.safehouseSystem.markerMeshes) m.visible = visible;
    }
  }

  enterInterior(interiorId) {
    if (!this.interiorManager || this.playerState.inVehicle || this.playerState.inBoat) return false;
    this.saveManager?.beginFragileTransition?.('interior-enter');
    try {
      const res = this.interiorManager.enter(interiorId);
      if (!res) return false;
      if (this.combat) {
        this.combat.interruptAttack({ cancelReload: false });
        this.combat.coverSystem.exitCover();
      }
      this._flashInteriorFade();
      this._setExteriorActorsVisible(false);
      this.player.position.set(res.spawn[0], res.spawn[1], res.spawn[2]);
      this.playerState.velocity.set(0, 0, 0);
      this.playerState.yaw = Math.PI;
      this.character.setInteriorCollision(res.collisionBoxes, res.bounds);
      if (this.audioManager) this.audioManager.setReverbZone('interior');
      this.hud.toast(`ENTERED · ${res.title.toUpperCase()}`);
      this.updatePrompt();
      return true;
    } finally {
      this.saveManager?.endFragileTransition?.('interior-enter');
    }
  }

  exitInterior() {
    if (!this.interiorManager || !this.interiorManager.isInside()) return false;
    this.saveManager?.beginFragileTransition?.('interior-exit');
    try {
      if (this.combat) {
        this.combat.interruptAttack({ cancelReload: false });
        this.combat.coverSystem.exitCover();
      }
      const out = this.interiorManager.exit();
      this._flashInteriorFade();
      this.character.clearInteriorCollision();
      if (this.audioManager) this.audioManager.setReverbZone('outdoor');
      this._setExteriorActorsVisible(true);
      this.player.position.set(out.exitPos[0], out.exitPos[1], out.exitPos[2]);
      this.playerState.velocity.set(0, 0, 0);
      this.playerState.yaw = out.exitYaw;
      this.hud.toast('RETURNED TO MARINA CRESCENT');
      this.updatePrompt();
      return true;
    } finally {
      this.saveManager?.endFragileTransition?.('interior-exit');
    }
  }

  /**
   * Interact with objects in the world (interiors, safehouses, garage, missions).
   * @async
   */
  async interact() {
    if (!this.running || this.paused || !this.ui.complete.classList.contains('hidden')) return;
    const pos = this.getFocusPosition();

    // Isolated 3D interior interactions
    if (this.interiorManager && this.interiorManager.isInside()) {
      const act = this.interiorManager.getNearbyAction(pos);
      if (!act) {
        this.hud.toast('WALK TO STATION OR DOORWAY RING');
        return;
      }
      if (act.action === 'exit') {
        this.exitInterior();
        return;
      }
      if (act.action === 'shop') {
        this.openVehicleShop();
        return;
      }
      if (act.action === 'wardrobe') {
        this.openWardrobe();
        return;
      }
      if (act.action === 'save') {
        this.saveGame();
        this.hud.toast('PROGRESS SAVED AT MARINA LOFT');
        return;
      }
      if (act.action === 'terminal') {
        this.openSafehouseTerminal('replay');
        return;
      }
      if (act.action === 'mission') {
        if (!this.mission.isActive()) {
          const nextMissionId = await this.getNextAvailableMissionId();
          await this.openMissionBrief(nextMissionId, { exitInteriorOnAccept: true });
        } else {
          this.hud.toast('JOB ALREADY IN PROGRESS · EXIT TO STREETS');
        }
        return;
      }
      if (act.action === 'arcade' || act.action === 'shooting-range' || act.action === 'rc-course' || act.action === 'blackjack' || act.action === 'dice-85' || act.action === 'ring-toss-85' || act.action === 'claw-catch-85') {
        if (this.miniGameSystem) {
          this.miniGameSystem.start(act.action);
        }
        return;
      }
      if (act.action === 'diner-coffee' || act.action === 'diner-combo') {
        const mealId = act.action === 'diner-combo' ? 'meal.combo' : 'meal.pastelito';
        const life = this.worldBuilder?.getCoastalBoardwalkLife?.();
        const res = life?.buyDinerMeal?.(mealId, this.economy, this.playerState);
        if (res?.ok) {
          this._dinerVisits = (this._dinerVisits || 0) + 1;
          this.playerState.cash = this.economy.getCash();
          this.hud?.setHealth?.(this.playerState.health);
          this.hud?.toast?.(`ENJOYED ${res.meal.label.toUpperCase()} (+${res.meal.heal} HP)`);
          this.renderPostcardBadges();
        } else {
          this.hud?.toast?.(res?.reason === 'disabled' ? 'DINER BUFFS DISABLED IN SETTINGS' : `NEED $${res?.cost || 25}`);
        }
        return;
      }
      return;
    }

    // Roadside vending machine interaction (restores health + counts toward Coral Star Regular badge)
    if (!this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane) {
      const life = this.worldBuilder?.getCoastalBoardwalkLife?.();
      const vm = life?.findNearbyVending?.(pos, 4.5);
      if (vm) {
        const res = life.useVendingMachine(vm.id, this.economy, this.playerState);
        if (res?.ok) {
          this._dinerVisits = (this._dinerVisits || 0) + 1;
          this.playerState.cash = this.economy.getCash();
          this.hud?.setHealth?.(this.playerState.health);
          this.hud?.toast?.(`${res.label.toUpperCase()} · +${res.healed} HP (-$${res.cost})`);
          this.renderPostcardBadges();
        } else {
          this.hud?.toast?.(`NEED $${res?.cost || vm.cost} FOR ${vm.label.toUpperCase()}`);
        }
        return;
      }
    }

    // Enter isolated 3D interior when on foot near one of the doorways
    if (!this.playerState.inVehicle && !this.playerState.inBoat && this.interiorManager) {
      const ent = this.interiorManager.findNearbyEntrance(pos);
      if (ent) {
        this.enterInterior(ent.id);
        return;
      }
    }

    // Safehouse save point (outer district safehouses or drive-up)
    const nearestSafe = this.safehouseSystem ? this.safehouseSystem.getNearestSafehouse(pos, 7.5) : null;
    if (nearestSafe) {
      if (nearestSafe.owned || this.economy.hasPerk('save.anywhere')) {
        this.saveGame();
        this.hud.toast('PROGRESS SAVED AT SAFEHOUSE');
        this.openWardrobe();
        return;
      } else {
        const def = nearestSafe.def;
        if (this.economy.getCash() >= def.cost) {
          const result = this.economy.buySafehouse(def.id);
          if (result.success) {
            this.playerState.cash = this.economy.getCash();
            this.safehouseSystem.updateMarkers();
            audio.playBeep(760, 'triangle', 0.14);
            this.hud.toast(`SAFEHOUSE PURCHASED · ${def.name.toUpperCase()}`);
            this.updateHUD();
            this.saveGame();
          } else {
            this.hud.toast(`PURCHASE FAILED · ${result.reason}`);
          }
        } else {
          this.hud.toast(`SAFEHOUSE · $${def.cost.toLocaleString('en-US')} TO PURCHASE`);
        }
        return;
      }
    }

    // Pay 'n' Spray heat-clearing & repair bays (when driving)
    if (this.playerState.inVehicle && this.cityServices) {
      const bayHit = this.cityServices.getNearestSprayBay(pos);
      if (bayHit?.bay && bayHit.bay.cooldown <= 0) {
        const bay = bayHit.bay;
        const discountPct = this.turfWarController?.getBestShopDiscountPct?.() || 0;
        const cost = Math.max(0, Math.round(bay.baseCost * (1 - discountPct / 100)));
        if (this.economy.getCash() < cost) {
          this.hud.toast(`PAY 'N' SPRAY · NEED $${cost}`);
          return;
        }
        this.economy.spendCash(cost, `spray:${bay.id}`);
        this.playerState.cash = this.economy.getCash();
        const prevHeat = wantedSystem.getLevel();
        if (this.carState) {
          this.carState.health = this.carState.maxHealth || 100;
          this.carState.damaged = false;
          this.carState.damageLevel = 'intact';
          this.carState.emittingSmoke = false;
          this.carState.emittingFire = false;
          this.carState._punctureTimer = 0;
        }
        wantedSystem.setWanted(0, 'spray_respray');
        this.police?.deactivateAll?.();
        this.cityServices.markBayUsed(bay.id);
        if (this.careerStats) {
          this.careerStats.sprayCount = (this.careerStats.sprayCount || 0) + 1;
        }
        if (this.particles && this.playerCar) {
          for (let i = 0; i < 6; i++) {
            this.particles.emit(
              this.playerCar.position.x + (Math.random() - 0.5) * 2.2,
              0.8 + Math.random() * 0.9,
              this.playerCar.position.z + (Math.random() - 0.5) * 2.2,
              (Math.random() - 0.5) * 1.6,
              0.9 + Math.random() * 0.7,
              (Math.random() - 0.5) * 1.6,
              { color: bay.color || 0x00d8f0, scale: 0.75, grow: 1.8, life: 0.55 },
            );
          }
        }
        audio.playBeep(640, 'triangle', 0.14);
        eventBus.emit('spray:used', { bayId: bay.id, cost, clearedHeat: prevHeat });
        this.hud.toast(prevHeat > 0 ? `${bay.name.toUpperCase()} · REPAIRED & HEAT CLEARED (-$${cost})` : `${bay.name.toUpperCase()} · FRESH RESPRAY (-$${cost})`);
        this.evaluateCareerProgress();
        this.saveGame();
        return;
      }
    }

    // Physical glowing in-world start rings (Vault Heist, Side Gigs, AI Street Races)
    if (this.worldTriggers) {
      const modeBusy = Boolean(
        this.mission?.isActive?.()
        || this.vaultHeistSystem?.isActive?.()
        || this.sideGigSystem?.isActive?.()
        || this.streetRaceSystem?.isActive?.()
        || this.airSeaRaceSystem?.isActive?.(),
      );
      const trig = this.worldTriggers.findNearbyTrigger(pos, {
        activeMode: modeBusy,
        inInterior: Boolean(this.interiorManager?.isInside?.()),
      });
      if (trig) {
        if (trig.kind === 'heist') {
          this.vaultHeistSystem?.start?.();
          this.hud.toast('VAULT HEIST STARTED · SNATCH THE KEYCARD');
          return;
        }
        if (trig.kind === 'gig') {
          this.sideGigSystem?.start?.(trig.id);
          this.hud.toast(`${trig.title.toUpperCase()} ACTIVE · CHECK WAYPOINT`);
          return;
        }
        if (trig.kind === 'race') {
          const fee = trig.entryFee || 0;
          if (fee > 0 && !this.economy.spendCash(fee, `race:${trig.id}`)) {
            this.hud.toast(`NEED $${fee} TO ENTER ${trig.title.toUpperCase()}`);
            return;
          }
          this.playerState.cash = this.economy.getCash();
          this.streetRaceSystem?.start?.(trig.id);
          this.ghostSystem?.startRun?.('street-races');
          this.hud.toast(`${trig.title.toUpperCase()} · ON YOUR MARKS!`);
          return;
        }
        if (trig.kind === 'airsea') {
          this.airSeaRaceSystem?.start?.(trig.id);
          this.hud.toast(`${trig.title.toUpperCase()} ACTIVE · CHECK WAYPOINT`);
          return;
        }
      }
    }

    // Garage repair / vehicle & armory shop
    if (this.garagePos && pos.distanceTo(this.garagePos) < 7.5) {
      if (this.playerState.inVehicle) { this.repairVehicle(); return; }
      this.openVehicleShop();
      return;
    }

    // Beach Juice / Espresso Kiosks (quick HP & Armor refill)
    if (!this.playerState.inVehicle && !this.playerState.inBoat && this.worldInteractables) {
      const kiosk = this.worldInteractables.findNearbyKiosk(pos);
      if (kiosk) {
        const discountPct = this.turfWarController?.getBestShopDiscountPct?.() || 0;
        const cost = Math.max(0, Math.round(kiosk.cost * (1 - discountPct / 100)));
        if (cost > 0 && !this.economy.spendCash(cost, `kiosk:${kiosk.id}`)) {
          this.hud?.toast?.(`NEED $${cost} FOR ${kiosk.label.toUpperCase()}`);
          return;
        }
        this.playerState.cash = this.economy.getCash();
        this.playerState.health = 100;
        this.playerState.armor = Math.max(Number(this.playerState.armor) || 0, 50);
        this.worldInteractables.markKioskUsed(kiosk.id);
        audio.playBeep(760, 'sine', 0.12);
        this.hud?.showCashPopup?.('JUICE FULL +HP/ARMOR', 'heal');
        this.hud?.toast?.(`${kiosk.label.toUpperCase()} · HEALTH & ARMOR RESTORED`);
        this.saveGame();
        return;
      }
    }

    // Dock / shoreline climb-out while swimming
    if (!this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane && this.playerState.swimming && this.character?.climbOutOfWater) {
      if (this.character.climbOutOfWater()) {
        audio.playBeep(460, 'sine', 0.08);
        this.hud?.toast?.('CLIMBING DOCK');
        return;
      }
    }

    // Contextual movement affordances: vault low barriers, climb authored ledges, open doors
    if (!this.playerState.inVehicle && !this.playerState.inBoat && this.character) {
      const ctxAction = this.character.triggerContextualAction();
      if (ctxAction) {
        if (ctxAction.kind === 'door') {
          if (this.physics && ctxAction.affordance?.id) {
            this.physics.setDoorColliderOpen(ctxAction.affordance.id, Boolean(ctxAction.affordance.isOpen));
          }
          audio.playBeep(ctxAction.affordance?.isOpen ? 540 : 410, 'triangle', 0.09);
          this.hud.toast(ctxAction.affordance?.isOpen ? 'DOOR OPENED' : 'DOOR CLOSED');
        } else {
          audio.playBeep(460, 'sine', 0.07);
        }
        return;
      }
    }

    if (this.mission.isActive() && this.mission.triggerInteractObjective(pos)) {
      this.hud.toast('OBJECTIVE COMPLETED');
      this.hud.updateMission(this.mission);
      return;
    }

    const actTrigger = !this.mission.isActive()
      ? this.activitySystem?.getNearbyTrigger(pos, { inBoat: this.playerState.inBoat, inPlane: this.playerState.inPlane })
      : null;
    if (actTrigger && this.activitySystem.start(actTrigger.id)) {
      eventBus.emit('activity:started', { activityId: actTrigger.id, title: actTrigger.title });
      this.hud.toast(`${actTrigger.title.toUpperCase()} · $${actTrigger.rewardCash} PRIZE`);
      this.hud.updateMission(this.mission, this.activitySystem.getHudState());
      this.updatePrompt();
      return;
    }

    const payphone = !this.mission.isActive()
      ? this.encounterController?.findNearbyPayphone?.(pos)
      : null;
    if (payphone && this.encounterController.answerPayphone(payphone)) {
      return;
    }

    const contactPos = this.mission.getContactPosition();
    if (!this.mission.isActive() && contactPos && pos.distanceTo(new THREE.Vector3(...contactPos)) < 7.5) {
      const nextMissionId = await this.getNextAvailableMissionId();
      await this.openMissionBrief(nextMissionId);
      return;
    }
    if (this.mission.isActive()) this.hud.toast('FOLLOW THE PURPLE CHECKPOINT');
    else this.hud.toast('NOTHING TO INTERACT WITH HERE');
  }

  openActivitiesModal() {
    const { ui } = this;
    if (!ui.activitiesScreen || !ui.activitiesList || !this.activitySystem) return;
    if (document.pointerLockElement) document.exitPointerLock();
    this.paused = true;
    this._clearHeldInputs();
    this.hud.hidePrompt();
    this._renderActivitiesList();
    ui.activitiesScreen.classList.remove('hidden');
    if (this.focusManager) this.focusManager.activate(ui.activitiesScreen);
  }

  closeActivitiesModal() {
    const { ui } = this;
    if (ui.activitiesScreen) ui.activitiesScreen.classList.add('hidden');
    if (this.focusManager && ui.activitiesScreen) this.focusManager.deactivate(ui.activitiesScreen);
    this.paused = false;
  }

  openSafehouseTerminal(tab = 'replay') {
    const { ui } = this;
    if (!ui.safehouseTerminalScreen) return;
    if (document.pointerLockElement) document.exitPointerLock();
    if (this.weaponWheel) this.weaponWheel.close(false);
    this.paused = true;
    this._clearHeldInputs();
    this.hud.hidePrompt();
    this._terminalTab = tab === 'ledger' ? 'ledger' : 'replay';
    if (ui.terminalCash) ui.terminalCash.textContent = `$${Math.round(this.economy.getCash()).toLocaleString('en-US')}`;
    ui.safehouseTerminalScreen.classList.remove('hidden');
    this._renderSafehouseTerminal();
    if (this.focusManager) this.focusManager.activate(ui.safehouseTerminalScreen);
  }

  closeSafehouseTerminal() {
    const { ui } = this;
    if (ui.safehouseTerminalScreen) ui.safehouseTerminalScreen.classList.add('hidden');
    if (this.focusManager && ui.safehouseTerminalScreen) this.focusManager.deactivate(ui.safehouseTerminalScreen);
    this.paused = false;
  }

  async _renderSafehouseTerminal() {
    const { ui } = this;
    const container = ui.terminalContent;
    if (!container) return;
    const tab = this._terminalTab === 'ledger' ? 'ledger' : 'replay';
    if (ui.terminalTabReplay) ui.terminalTabReplay.classList.toggle('active', tab === 'replay');
    if (ui.terminalTabLedger) ui.terminalTabLedger.classList.toggle('active', tab === 'ledger');
    if (ui.terminalCash) ui.terminalCash.textContent = `$${Math.round(this.economy.getCash()).toLocaleString('en-US')}`;

    if (tab === 'ledger') {
      container.innerHTML = '';
      const entries = this.economy.getLedger().slice().reverse().slice(0, 40);
      if (entries.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'shop-item-desc';
        empty.textContent = 'No financial transactions recorded yet.';
        container.appendChild(empty);
        return;
      }
      for (const tx of entries) {
        const row = document.createElement('div');
        row.className = 'ledger-row';
        const pos = tx.delta >= 0;
        const sign = pos ? '+' : '-';
        const reasonText = String(tx.reason || 'entry').replace(/[:_-]+/g, ' ').toUpperCase();
        row.innerHTML = `<span>${reasonText}</span><span class="ledger-delta ${pos ? 'pos' : 'neg'} tabular-nums">${sign}$${Math.abs(Math.round(tx.delta)).toLocaleString('en-US')}</span>`;
        container.appendChild(row);
      }
      return;
    }

    container.innerHTML = '<div class="shop-item-desc">LOADING CONTRACTS...</div>';
    const ids = getMissionIds();
    const defs = await Promise.all(ids.map(async (id) => ({ id, def: await getMission(id) })));
    if (this._terminalTab !== 'replay') return;
    container.innerHTML = '';
    for (const { id, def } of defs) {
      if (!def) continue;
      const rating = this.economy.getMissionRating(id);
      const completed = this._completedMissions.includes(id) || Boolean(rating);
      const row = document.createElement('div');
      row.className = 'shop-item';
      const info = document.createElement('div');
      info.className = 'shop-item-info';
      const payout = Math.round((def.rewards?.cash ?? def.reward ?? 1000) * this.difficulty.rewardMultiplier);
      info.innerHTML = `<span class="shop-item-name">${def.title || id}</span><span class="shop-item-desc">${completed ? 'Completed contract' : 'Available contract'} · Base $${payout.toLocaleString('en-US')}</span>`;
      row.appendChild(info);

      const actions = document.createElement('div');
      actions.className = 'shop-actions-col';
      if (rating) {
        const badge = document.createElement('span');
        badge.className = 'rank-badge';
        badge.textContent = rating;
        actions.appendChild(badge);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn';
      btn.textContent = completed ? 'REPLAY' : 'START';
      btn.disabled = this.mission.isActive();
      btn.addEventListener('click', async () => {
        if (this.mission.isActive()) {
          this.hud.toast('FINISH ACTIVE JOB FIRST');
          return;
        }
        this.closeSafehouseTerminal();
        await this.openMissionBrief(id, { exitInteriorOnAccept: Boolean(this.interiorManager?.isInside?.()) });
      });
      actions.appendChild(btn);
      row.appendChild(actions);
      container.appendChild(row);
    }
  }

  fastTravelToSafehouse(safehouseId) {
    if (!this.running) return false;
    if (!this.economy?.ownsSafehouse?.(safehouseId)) {
      this.hud.toast('OWN THIS SAFEHOUSE TO FAST TRAVEL');
      return false;
    }
    if (this.mission?.isActive?.()) {
      this.hud.toast('FINISH ACTIVE STORY JOB BEFORE FAST TRAVEL');
      return false;
    }
    if (this.activitySystem?.isActive?.()) {
      this.hud.toast('FINISH SIDE ACTIVITY BEFORE FAST TRAVEL');
      return false;
    }
    if (wantedSystem.getLevel() > 0) {
      this.hud.toast('LOSE POLICE HEAT BEFORE FAST TRAVEL');
      return false;
    }
    const sh = getSafehouse(safehouseId);
    if (!sh || !Array.isArray(sh.position)) return false;

    this.saveManager?.beginFragileTransition?.('fast-travel');
    try {
      if (this.interiorManager?.isInside?.()) {
        this.exitInterior();
      }
      if (this.playerState.inVehicle || this.playerState.inBoat || this.playerState.inPlane) {
        this.toggleVehicle();
      }
      this.combat?.coverSystem?.exitCover?.();
      this.combat?.interruptAttack?.({ cancelReload: false });

      const offsets = [[0, 4], [4, 0], [-4, 0], [0, -4], [5, 5], [-5, 5], [0, 0]];
      let tx = sh.position[0];
      let tz = sh.position[2] + 4;
      for (const [ox, oz] of offsets) {
        this._tempObj.position.set(sh.position[0] + ox, 0, sh.position[2] + oz);
        if (!this.worldBuilder?.collidesWithBuildings?.(this._tempObj.position, 0.9)) {
          tx = sh.position[0] + ox;
          tz = sh.position[2] + oz;
          break;
        }
      }
      const targetY = typeof this.worldBuilder?.groundHeightAt === 'function'
        ? Math.max(0, this.worldBuilder.groundHeightAt(tx, tz))
        : (Number(sh.position[1]) || 0);
      this.player.position.set(tx, targetY, tz);
      this.playerState.velocity.set(0, 0, 0);
      if (sh.unlocks?.includes('boat.slip') && this.boatMesh && this.boat?.state && !this.playerState.inBoat) {
        this.boat.state.x = -168.5;
        this.boat.state.z = 36;
        this.boat.state.yaw = Math.PI / 2;
        this.boat.state.velocity = 0;
        this.boatMesh.position.set(-168.5, -0.2, 36);
        this.boatMesh.rotation.set(0, Math.PI / 2, 0);
      }
      this.mapSystem?.hide?.();
      this._flashInteriorFade();
      audio.playBeep(640, 'sine', 0.14);
      eventBus.emit('map:fastTravel', { safehouseId, name: sh.name });
      this.hud.toast(`FAST TRAVELED · ${sh.name.toUpperCase()}`);
      this.updatePrompt();
      this.saveGame();
      return true;
    } finally {
      this.saveManager?.endFragileTransition?.('fast-travel');
    }
  }

  _renderActivitiesList() {
    const container = this.ui.activitiesList;
    if (!container || !this.activitySystem) return;
    container.innerHTML = '';
    const active = this.activitySystem.active;
    if (active) {
      const abortRow = document.createElement('div');
      abortRow.className = 'shop-item';
      abortRow.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">ACTIVE · ${active.def.title}</span><span class="shop-item-desc">${Math.ceil(active.timeLeft)}s remaining</span></div>`;
      const abortBtn = document.createElement('button');
      abortBtn.className = 'shop-btn';
      abortBtn.textContent = 'ABORT';
      abortBtn.addEventListener('click', () => {
        this.activitySystem.abort();
        this.hud.updateMission(this.mission, null);
        this.hud.toast('ACTIVITY ABORTED');
        this._renderActivitiesList();
      });
      abortRow.appendChild(abortBtn);
      container.appendChild(abortRow);
    }

    for (const act of this.activitySystem.getCatalog()) {
      const rec = this.activitySystem.getRecord(act.id);
      const bestText = rec.bestTime !== null ? `Best ${rec.bestTime}s (${rec.bestRank})` : 'No record yet';
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${act.title}</span><span class="shop-item-desc">${act.district} · ${act.modeHint} · Par ${act.parTimeSeconds}s · $${act.rewardCash} · ${bestText}</span></div>`;
      const btn = document.createElement('button');
      btn.className = 'shop-btn';
      btn.textContent = active?.def?.id === act.id ? 'IN PROGRESS' : 'START';
      btn.disabled = Boolean(active) || this.mission.isActive();
      btn.addEventListener('click', () => {
        if (this.mission.isActive()) {
          this.hud.toast('FINISH OR FAIL ACTIVE STORY JOB FIRST');
          return;
        }
        if (this.activitySystem.start(act.id)) {
          eventBus.emit('activity:started', { activityId: act.id, title: act.title });
          this.closeActivitiesModal();
          this.hud.toast(`${act.title} · FOLLOW TEAL CHECKPOINTS`);
          this.hud.updateMission(this.mission, this.activitySystem.getHudState());
        }
      });
      row.appendChild(btn);
      container.appendChild(row);
    }
  }

  openPhone(tab = null) {
    return this.phoneController.open(tab);
  }

  closePhone() {
    return this.phoneController.close();
  }

  _renderPhone() {
    return this.phoneController.render();
  }

  _resolveMissionSpeaker(def) {
    return this.encounterController.resolveMissionSpeaker(def);
  }

  _cleanupMissionEncounter() {
    return this.encounterController.cleanupMissionEncounter();
  }

  _setupMissionEncounterForObjective() {
    return this.encounterController.setupMissionEncounterForObjective();
  }

  onMissionTargetHit(target, dmg = 20) {
    return this.encounterController.onMissionTargetHit(target, dmg);
  }

  async _resolveMissionDefById(missionId) {
    return resolveEmpireMissionById(missionId) || await getMission(missionId);
  }

  /**
   * Show the mission-start briefing card before committing to a contract.
   */
  async openMissionBrief(missionId = 'mission.stolen-sunset', { exitInteriorOnAccept = false } = {}) {
    if (this.mission.isActive()) return;
    const def = await this._resolveMissionDefById(missionId);
    if (!def) {
      this.hud.toast('MISSION DATA UNAVAILABLE');
      return;
    }
    const { ui } = this;
    if (!ui.missionBriefScreen) {
      if (exitInteriorOnAccept) this.exitInterior();
      await this.startMission(missionId);
      return;
    }
    this._pendingMissionOffer = { missionId, exitInteriorOnAccept };
    this._clearHeldInputs();
    this.paused = true;
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.hidePrompt();
    if (ui.briefTitle) ui.briefTitle.textContent = (def.title || 'CONTRACT').toUpperCase();
    if (ui.briefCopy) ui.briefCopy.textContent = def.introCopy || 'Complete the assigned route and return clean.';
    if (ui.briefObjectives) {
      ui.briefObjectives.innerHTML = '';
      for (const obj of (def.objectives || [])) {
        const li = document.createElement('li');
        li.textContent = obj.label || `Checkpoint (${obj.type || 'reach'})`;
        ui.briefObjectives.appendChild(li);
      }
    }
    if (ui.briefReward) {
      const payout = Math.round((def.rewards?.cash ?? def.reward ?? 1000) * this.difficulty.rewardMultiplier);
      ui.briefReward.textContent = `$${payout.toLocaleString('en-US')}`;
    }
    ui.missionBriefScreen.classList.remove('hidden');
    if (this.focusManager) this.focusManager.activate(ui.missionBriefScreen);
  }

  closeMissionBrief() {
    if (this.ui.missionBriefScreen) {
      this.ui.missionBriefScreen.classList.add('hidden');
      if (this.focusManager) this.focusManager.deactivate(this.ui.missionBriefScreen);
    }
    this._pendingMissionOffer = null;
    this.paused = false;
  }

  /**
   * Get the next available mission ID that the player can start.
   * @async
   * @returns {Promise<string>} Mission ID
   */
  async getNextAvailableMissionId() {
    const context = {
      storyFlags: this.economy.storyFlags,
      reputation: this.economy.reputation,
      unlockedDistricts: Array.from(this.economy.unlockedDistricts),
      ownedVehicles: this.economy.ownedVehicles,
      gameSeconds: this.gameSeconds,
    };
    for (const id of getMissionIds()) {
      if (!this._completedMissions.includes(id) && await isMissionUnlocked(id, this._completedMissions, context)) {
        return id;
      }
    }
    return 'mission.stolen-sunset';
  }

  /**
   * Start a mission.
   * @async
   * @param {string} missionId - Mission definition ID to start
   */
  async startMission(missionId = 'mission.stolen-sunset') {
    if (this.mission.isActive()) return;
    this.shopController?.abortQuarterMileTrial?.();
    if (this.activitySystem?.isActive?.()) {
      this.activitySystem.abort();
    }
    this.saveManager?.beginFragileTransition?.('mission-start');
    try {
      const def = await this._resolveMissionDefById(missionId);
      if (!def) { this.hud.toast('MISSION DATA UNAVAILABLE'); return; }
      this._lastMissionId = missionId;
      this.mission.loadDefinition(def);
      this.mission.start();
      if (this.playerCar) {
        this.mission.markVehicleCritical(this.playerCar);
      }
      // Designate mission-critical NPCs so ambient panic / off-chunk culling never break mission objectives
      const protectObj = (def.objectives || []).find((o) => o.type === 'protect' || o.type === 'follow');
      if (protectObj && this.pedestrianAI) {
        const vipNpc = this.pedestrianAI.getNPCs().find((n) => !n.dead);
        if (vipNpc) {
          vipNpc.id = protectObj.targetId || vipNpc.id;
          vipNpc.position.set(protectObj.position[0], 0, protectObj.position[2]);
          this.pedestrianAI.markMissionCritical(vipNpc, true);
          if (protectObj.type === 'protect') this.mission.setProtectedTarget(vipNpc);
          if (protectObj.type === 'follow') this.mission.setFollowTarget(vipNpc);
        }
      }
      this._setupMissionEncounterForObjective();
      const heatOnStart = def.heatOnStart || 1;
      wantedSystem.forceHeat(heatOnStart, 'mission_heat');
      this.playerState.wanted = wantedSystem.getLevel();
      this.hud.setWanted(this.playerState.wanted);
      if (this._lastWantedLevel !== this.playerState.wanted || this._lastWantedActive !== wantedSystem.isActive()) {
        this._lastWantedLevel = this.playerState.wanted;
        this._lastWantedActive = wantedSystem.isActive();
        eventBus.emit('wanted:changed', {
          level: this.playerState.wanted,
          active: this._lastWantedActive,
          reason: 'mission_heat',
          heat: wantedSystem.getHeat(),
        });
      }
      this.police.spawnUnits(1, this.getFocusPosition(), new THREE.Vector3(-1, 0, 1).normalize());
      eventBus.emit('mission:started', {
        missionId: def.id,
        title: def.title || def.id,
        heatOnStart,
      });
      this.hud.toast(`JOB ACCEPTED · ${def.title}`);
      this.hud.updateMission(this.mission);
      const speaker = this._resolveMissionSpeaker(def);
      const introLine = def.introCopy || 'Good luck out there.';
      this.dialogue.say(speaker, introLine);
      if (this.audioManager) this.audioManager.playVoiceCue(speaker, introLine, 4.0);
      this.updatePrompt();
    } finally {
      this.saveManager?.endFragileTransition?.('mission-start');
    }
  }

  /**
   * Finish the current active mission and apply rewards without duplicating one-time payouts.
   */
  finishMission() {
    const result = this.mission.finish();
    if (!result) return;
    this.saveManager?.beginFragileTransition?.('mission-finish');
    try {
      this._cleanupMissionEncounter();
      this.mission.clearCriticalProtections();
      if (this.pedestrianAI) {
        for (const npc of this.pedestrianAI.getNPCs()) {
          if (npc.missionCritical) this.pedestrianAI.markMissionCritical(npc, false);
        }
        this.pedestrianAI.protectedEntities.clear();
      }
      const hadHeat = wantedSystem.getLevel() > 0;
      const def = this.mission.getDefinition();
      const rawReward = Math.round(result.reward * this.difficulty.rewardMultiplier);
      const firstClearKey = `mission:${def?.id || 'unknown'}:first-clear`;
      const onceRes = this.economy.rewardOnce(firstClearKey, rawReward, {
        reason: `mission:${def?.id || 'unknown'}`,
        storyFlags: def?.grantStoryFlags || [],
        unlockDistricts: def?.unlockDistricts || [],
      });
      const awarded = onceRes.granted
        ? rawReward
        : Math.round(rawReward * 0.5);
      if (!onceRes.granted && awarded > 0) {
        this.economy.addCash(awarded, `mission-replay:${def?.id || 'unknown'}`);
      }
      this.playerState.cash = this.economy.getCash();
      if (def?.empireFrontId && this.empireSystem) {
        const upRes = this.empireSystem.upgradeFront(def.empireFrontId, { freeFromMission: true, grantRewardCash: false });
        if (upRes.success) {
          this.hud?.toast?.(`FRONT UPGRADED · TIER ${upRes.tier} ($${upRes.dailyIncome}/DAY)`);
        }
      }
      if (def?.id) {
        this.economy.recordMissionRating(def.id, result.rank);
      }
      this.economy.stats.missionsCompleted = (this.economy.stats.missionsCompleted || 0) + 1;

      wantedSystem.forceHeat(0, 'mission_complete');
      this.playerState.wanted = 0;
      this.police.deactivateAll();
      this.hud.setWanted(wantedSystem.getLevel());
      if (this._lastWantedLevel !== 0 || this._lastWantedActive) {
        this._lastWantedLevel = 0;
        this._lastWantedActive = false;
        eventBus.emit('wanted:changed', { level: 0, active: false, reason: 'mission_complete', heat: 0 });
      }
      eventBus.emit('mission:completed', {
        missionId: def?.id || 'unknown',
        reward: awarded,
        rank: result.rank || 'B',
        firstClear: Boolean(onceRes.granted),
      });
      this.hud.updateMission(this.mission);
      const copy = (def && def.completionCopy)
        ? def.completionCopy.replace('${cash}', awarded.toLocaleString('en-US'))
        : `You cleared the mission and earned $${awarded.toLocaleString('en-US')}.`;
      if (this.ui.completionTitle) this.ui.completionTitle.textContent = `${(def?.title || 'JOB COMPLETE').toUpperCase()} · RANK ${result.rank || 'B'}`;
      this.ui.completionCopy.textContent = copy;
      if (this.ui.completionObjectives) {
        this.ui.completionObjectives.innerHTML = '';
        const runtimeObjs = this.mission.getObjectives();
        const defObjs = def?.objectives || [];
        const count = Math.max(runtimeObjs.length, defObjs.length);
        for (let i = 0; i < count; i++) {
          const ro = runtimeObjs[i];
          const doj = defObjs[i];
          const li = document.createElement('li');
          const label = doj?.label || ro?.id || 'Objective';
          const isOpt = Boolean(ro?.optional || doj?.optional);
          const isDone = Boolean(ro ? ro.done : true);
          li.textContent = isOpt
            ? `${isDone ? '★' : '○'} OPTIONAL · ${label} (${isDone ? 'MET' : 'SKIPPED'})`
            : `✓ ${label}`;
          this.ui.completionObjectives.appendChild(li);
        }
      }
      if (this.ui.completionBonus) {
        const heatLabel = hadHeat ? 'HEAT EVADED' : 'NO ACTIVE HEAT';
        const optLabel = result.optionalBonus > 0 ? ` · +$${result.optionalBonus.toLocaleString('en-US')} BONUS` : '';
        const timeLabel = result.timeBonus > 0 ? ` · +$${result.timeBonus.toLocaleString('en-US')} TIME BONUS` : '';
        this.ui.completionBonus.textContent = `${heatLabel}${optLabel}${timeLabel}`;
      }
      if (this.ui.completionReward) {
        this.ui.completionReward.textContent = `$${awarded.toLocaleString('en-US')}`;
      }
      this._clearHeldInputs();
      this.hud.hidePrompt();
      this.ui.complete.classList.remove('hidden');
      if (this.focusManager) this.focusManager.activate(this.ui.complete);
      this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
      if (def && !this._completedMissions.includes(def.id)) {
        this._completedMissions.push(def.id);
      }
      this.economy.changeReputation('faction.street-racers', 5);
      this.economy.changeReputation('faction.dockworkers', 3);
      const speaker = this._resolveMissionSpeaker(def);
      const doneLine = `Nice work. Here's your $${awarded.toLocaleString('en-US')}.`;
      this.dialogue.say(speaker, doneLine);
      if (this.audioManager) this.audioManager.playVoiceCue(speaker, doneLine, 3.6);
      if (this.combat) this.combat.coverSystem.exitCover();
      if (this.saveManager.save(this.buildSavePayload())) {
        eventBus.emit('save:completed', {
          slotId: this.saveManager.getActiveSlot?.() || 'autosave',
          schemaVersion: this.saveManager.schemaVersion || 3,
        });
      }
    } finally {
      this.saveManager?.endFragileTransition?.('mission-finish');
    }
  }

  /**
   * Get completed missions from save data.
   * @returns {Array} Completed mission ID array
   */
  _getCompletedMissions() {
    return this.saveManager.load()?.completedMissions || [];
  }

  /**
   * Fail the current active mission with an explicit reason.
   */
  failMission(reason = 'time-expired') {
    if (!this.mission.isActive()) return;
    this.saveManager?.beginFragileTransition?.('mission-fail');
    try {
      const missionId = this.mission?.getDefinition()?.id || this._lastMissionId || 'unknown';
      this._cleanupMissionEncounter();
      this.mission.fail(reason);
      this.mission.clearCriticalProtections();
      if (this.pedestrianAI) {
        for (const npc of this.pedestrianAI.getNPCs()) {
          if (npc.missionCritical) this.pedestrianAI.markMissionCritical(npc, false);
        }
        this.pedestrianAI.protectedEntities.clear();
      }
      wantedSystem.forceHeat(0, 'mission_fail');
      this.playerState.wanted = 0;
      this.police.deactivateAll();
      this.hud.setWanted(wantedSystem.getLevel());
      if (this._lastWantedLevel !== 0 || this._lastWantedActive) {
        this._lastWantedLevel = 0;
        this._lastWantedActive = false;
        eventBus.emit('wanted:changed', { level: 0, active: false, reason: 'mission_fail', heat: 0 });
      }
      eventBus.emit('mission:failed', { missionId, reason: String(reason) });
      if (this.dialogue?.hide) this.dialogue.hide();
      this.hud.updateMission(this.mission);
      const reasonMap = {
        'time-expired': 'TIME EXPIRED',
        'player-dead': 'PLAYER DOWNED',
        'player-arrested': 'BUSTED BY POLICE',
        'target-lost': 'VIP LOST',
        'out-of-bounds': 'LEFT MISSION ZONE',
      };
      this.hud.toast(`JOB FAILED · ${reasonMap[reason] || String(reason).toUpperCase()}`);
    } finally {
      this.saveManager?.endFragileTransition?.('mission-fail');
    }
  }

  retryLastMission() {
    if (this.mission.isActive()) return false;
    if (this.mission.canRetryCheckpoint?.()) {
      const ok = this.mission.retryFromCheckpoint();
      if (ok) {
        this.hud.toast('RETRYING FROM CHECKPOINT');
        this.hud.updateMission(this.mission);
        return true;
      }
    }
    if (this._lastMissionId) {
      this.startMission(this._lastMissionId);
      return true;
    }
    return false;
  }

  canChangeDifficulty() {
    if (!this.running) return { allowed: true };
    if (this.mission?.isActive?.()) return { allowed: false, reason: 'Locked while a story job is active.' };
    if (this.activitySystem?.isActive?.()) return { allowed: false, reason: 'Locked while a side activity is active.' };
    if (wantedSystem.getLevel() > 0) return { allowed: false, reason: 'Locked while police heat is active.' };
    if (this.combat?.inCombat) return { allowed: false, reason: 'Locked during active combat.' };
    return { allowed: true };
  }

  buildSavePayload() {
    return buildSavePayloadFromApp(this);
  }

  /**
   * Load saved game state.
   */
  loadGame(slotId = null) {
    const data = slotId ? this.saveManager.load(slotId) : this.saveManager.load();
    if (!data) return;
    applySaveDataToApp(this, data);
  }

  /**
   * Save the current game state.
   */
  saveGame() {
    if (this.saveManager.save(this.buildSavePayload())) {
      eventBus.emit('save:completed', {
        slotId: this.saveManager.getActiveSlot?.() || 'autosave',
        schemaVersion: this.saveManager.schemaVersion || 3,
      });
    }
    this.hud.toast('LOCAL PROGRESS SAVED');
  }

  cycleRadioStation() {
    const cur = this.audioManager?.getCurrentRadio?.()?.id || this.radioStation || 'none';
    const idx = RADIO_STATION_LIST.indexOf(cur);
    const next = RADIO_STATION_LIST[((idx >= 0 ? idx : 0) + 1) % RADIO_STATION_LIST.length];
    const label = RADIO_STATION_LABELS[next] || 'OFF';
    this.radioStation = next;
    if (next === 'none') {
      this.audioManager?.stopRadio?.();
      eventBus.emit('radio:changed', getRadioStationMeta('none'));
    } else {
      this.audioManager?.setRadioStation?.(next);
    }
    if (this.ui?.selectRadioStation) this.ui.selectRadioStation.value = next;
    this.hud?.setRadioStation?.(label, next !== 'none');
    this.hud?.toast?.(`RADIO · ${label}`);
    return next;
  }

  evaluateCareerProgress() {
    if (!this.careerStats) return;
    const res = evaluateCareerMedals(this.careerStats, this.medals);
    this.medals = res.medals;
    if (res.newlyUnlocked.length > 0) {
      for (const m of res.newlyUnlocked) {
        eventBus.emit('career:medalUnlocked', {
          medalId: m.id,
          title: m.title,
          tier: m.tier,
        });
        this.hud?.toast?.(`MEDAL UNLOCKED · ${m.title.toUpperCase()} (${m.tier.toUpperCase()})`);
      }
      this.careerCloudController?.setBadge?.(true);
      this.interiorManager?.applySafehouseDecor?.(this.safehouseDecor, this.medals);
      this.saveGame();
    }
  }

  _clearHeldInputs() {
    this._keys = {};
    if (this.input) {
      if (typeof this.input.clearHeldKeys === 'function') this.input.clearHeldKeys();
      else this.input.keys = Object.create(null);
    }
    if (this.touchControls) {
      this.touchControls.clear();
    }
    if (this.combat?.isGuarding) {
      this.combat.setGuard(false);
    }
    if (this.cameraController?.aiming) {
      this.cameraController.setAiming(false);
    }
    if (this.weaponWheel?.isOpen?.()) {
      this.weaponWheel.close(false);
    }
    this._virtualKeys = Object.create(null);
  }

  setAdsMode(mode) {
    const next = mode === 'toggle' ? 'toggle' : 'hold';
    if (this.adsMode === next) return;
    this.adsMode = next;
    if (this.cameraController?.aiming) {
      this.cameraController.setAiming(false);
    }
  }

  /**
   * Enter pause state.
   */
  enterPause() {
    if (!this.running || this.paused) return;
    this.paused = true;
    this._clearHeldInputs();
    if (this.audioManager) this.audioManager.setPaused(true);
    document.body.dataset.state = 'paused';
    this.ui.pause.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.hidePrompt();
    if (this.focusManager) this.focusManager.activate(this.ui.pause);
    eventBus.emit('game:paused', { paused: true, reason: 'user' });
  }

  /**
   * Resume game from pause state.
   */
  resumeGame() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this._clearHeldInputs();
    if (this.audioManager) this.audioManager.setPaused(false);
    document.body.dataset.state = 'playing';
    this.ui.pause.classList.add('hidden');
    if (this.focusManager) this.focusManager.deactivate(this.ui.pause);
    eventBus.emit('game:paused', { paused: false, reason: 'resume' });
  }

  /**
   * Cycle game time across 5 atmospheric presets (Dawn → Noon → Sunset → Dusk → Night).
   * @returns {{label:string,hour:number}}
   */
  cycleTimeOfDayPreset() {
    const presets = [
      { label: 'DAWN', seconds: 6 * 3600 + 30 * 60, hour: 6.5 },
      { label: 'NOON', seconds: 12 * 3600 + 30 * 60, hour: 12.5 },
      { label: 'SUNSET', seconds: 18 * 3600 + 15 * 60, hour: 18.25 },
      { label: 'DUSK', seconds: 19 * 3600 + 45 * 60, hour: 19.75 },
      { label: 'NIGHT', seconds: 23 * 3600 + 15 * 60, hour: 23.25 },
    ];
    const curHour = ((Number(this.gameSeconds) || 0) / 3600) % 24;
    let nextIdx = presets.findIndex((p) => p.hour > curHour + 0.35);
    if (nextIdx === -1) nextIdx = 0;
    const chosen = presets[nextIdx];
    this.gameSeconds = chosen.seconds;
    this.updateWorldLighting?.(0);
    if (this.ui?.clock) {
      const h = Math.floor(chosen.seconds / 3600);
      const m = Math.floor((chosen.seconds % 3600) / 60);
      this.ui.clock.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    this.hud?.toast?.(`TIME · ${chosen.label}`);
    return { label: chosen.label, hour: chosen.hour };
  }

  /**
   * Toggle minimal distraction-free HUD mode (hides peripheral overlays for cruising).
   * @param {boolean|null} force
   * @returns {boolean}
   */
  toggleMinimalHud(force = null) {
    const next = typeof force === 'boolean' ? force : !this.minimalHud;
    this.minimalHud = next;
    if (typeof document !== 'undefined' && document.body?.dataset) {
      document.body.dataset.hudMinimal = next ? 'true' : 'false';
    }
    this.hud?.toast?.(next ? 'HUD · MINIMAL (PRESS U)' : 'HUD · FULL');
    return next;
  }

  /**
   * Toggle first-person cockpit / hood driving camera mode.
   * @param {boolean|null} force
   * @returns {boolean}
   */
  toggleCockpitView(force = null) {
    const next = typeof force === 'boolean' ? force : !this.cockpitMode;
    this.cockpitMode = next;
    if (typeof document !== 'undefined' && document.body?.dataset) {
      document.body.dataset.cockpit = next ? 'true' : 'false';
    }
    this.cockpitRig?.setVisible?.(Boolean(next && (this.playerState?.inVehicle || this.playerState?.inBoat || this.playerState?.inPlane)));
    this.hud?.toast?.(next ? 'VIEW · COCKPIT (PRESS O)' : 'VIEW · CHASE');
    return next;
  }

  /**
   * Set HUD display mode: 'full' | 'smart' | 'minimal' | 'diegetic'.
   * @param {string} mode
   * @returns {string}
   */
  setHudMode(mode = 'full') {
    const valid = ['full', 'smart', 'minimal', 'diegetic'];
    const next = valid.includes(mode) ? mode : 'full';
    this.hudMode = next;
    this.minimalHud = next === 'minimal' || next === 'diegetic';
    this._hudCalmTimer = 0;
    this._hudCalm = false;
    if (typeof document !== 'undefined' && document.body?.dataset) {
      document.body.dataset.hudMode = next;
      document.body.dataset.hudMinimal = this.minimalHud ? 'true' : 'false';
      document.body.dataset.hudCalm = 'false';
    }
    this.hud?.toast?.(`HUD · ${next.toUpperCase()}`);
    return next;
  }

  /**
   * Cycle through Full -> Smart Auto -> Minimal -> Diegetic HUD modes.
   * @returns {string}
   */
  cycleHudMode() {
    const order = ['full', 'smart', 'minimal', 'diegetic'];
    const cur = order.indexOf(this.hudMode || (this.minimalHud ? 'minimal' : 'full'));
    return this.setHudMode(order[(cur + 1) % order.length]);
  }

  /**
   * Auto-fades peripheral HUD during calm cruising when hudMode === 'smart'.
   */
  updateSmartHudAutoFade(dt, { wantedLevel = 0, speed = 0, missionActive = false, damaged = false } = {}) {
    if ((this.hudMode || 'full') !== 'smart') return false;
    const busy = wantedLevel > 0 || missionActive || damaged || speed > 36;
    if (busy) {
      this._hudCalmTimer = 0;
      this._hudCalm = false;
    } else {
      this._hudCalmTimer = (this._hudCalmTimer || 0) + Math.min(0.1, Math.max(0, Number(dt) || 0));
      if (this._hudCalmTimer >= 4.0) this._hudCalm = true;
    }
    if (typeof document !== 'undefined' && document.body?.dataset) {
      document.body.dataset.hudCalm = this._hudCalm ? 'true' : 'false';
    }
    return this._hudCalm;
  }

  hireNextCrewAlly() {
    if (!this.crewAllies && this.renderer?.scene) {
      this.crewAllies = new CrewAllySystem(this.renderer.scene);
    }
    if (!this.crewAllies) return null;
    const unrecruited = this.crewAllies.allies.find((a) => !a.recruited);
    if (!unrecruited) {
      // Toggle active crew between follow and standby if roster full
      const nextMode = this.crewAllies.allies[0].mode === 'follow' ? 'standby' : 'follow';
      for (const a of this.crewAllies.getRecruitedAllies()) this.crewAllies.setAllyMode(a.id, nextMode);
      this.hud?.toast?.(`CREW · ${nextMode.toUpperCase()}`);
      return { toggled: nextMode };
    }
    const res = this.crewAllies.recruit(unrecruited.id, this.economy, this.getFocusPosition?.() || null);
    if (res.success) {
      this.playerState.cash = this.economy?.getCash?.() ?? this.playerState.cash;
      this.hud?.toast?.(`RECRUITED ${res.ally.name.toUpperCase()} (${res.ally.role.toUpperCase()})`);
    } else {
      this.hud?.toast?.(res.reason === 'insufficient_funds' ? `NEED $${res.cost} TO HIRE CREW` : 'CREW UNAVAILABLE');
    }
    return res;
  }

  openNearestModBay() {
    const pos = this.getFocusPosition?.() || null;
    const nearby = this.shopController?.findNearbyModBay?.(pos, 1.5);
    if (this.shopController?.openModBay) {
      this.shopController.openModBay(nearby);
      return true;
    }
    return false;
  }

  applyRealismSettings(settings = {}) {
    this.fuelSystem?.setEnabled?.(Boolean(settings.fuelEnabled), Boolean(settings.smokeDamageEnabled));
    this.worldBuilder?.getLivingCityDetails?.()?.setSettings?.(settings);
    this.worldBuilder?.getCoastalBoardwalkLife?.()?.setSettings?.(settings);
    this.pinkSlipSystem?.setHardMode?.(Boolean(settings.pinkSlipHardMode));
    this.vehicleHardware?.setAutoHeadlights?.(Boolean(settings.headlightsAutoEnabled));
    this._updateFuelHud();
  }

  toggleJukebox() {
    if (typeof document === 'undefined') return false;
    const el = document.getElementById('jukebox-overlay');
    if (!el) return false;
    const willOpen = el.classList.contains('hidden');
    el.classList.toggle('hidden', !willOpen);
    if (willOpen) this.renderJukeboxUI();
    return willOpen;
  }

  renderJukeboxUI() {
    if (typeof document === 'undefined' || !this.jukeboxSystem) return;
    const snap = this.jukeboxSystem.getSnapshot(this.cassetteHunt);
    const lbl = document.getElementById('jukebox-track-label');
    const mins = Math.floor(snap.elapsedSec / 60);
    const secs = String(snap.elapsedSec % 60).padStart(2, '0');
    if (lbl) lbl.textContent = `${snap.current?.title || 'Neon Sunset Side A'} · ${mins}:${secs}`;
    const playBtn = document.getElementById('jukebox-play-btn');
    if (playBtn) {
      playBtn.textContent = snap.playing ? 'PAUSE' : 'PLAY';
      playBtn.classList.toggle('active', snap.playing);
    }
    const shufBtn = document.getElementById('jukebox-shuffle-btn');
    if (shufBtn) shufBtn.classList.toggle('active', snap.shuffle);
    const repBtn = document.getElementById('jukebox-repeat-btn');
    if (repBtn) repBtn.classList.toggle('active', snap.repeat);
    const list = document.getElementById('jukebox-tape-list');
    if (list) {
      list.textContent = '';
      for (const tape of snap.unlocked) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `jukebox-tape-btn${snap.current?.id === tape.id ? ' active' : ''}`;
        b.textContent = `${tape.title} · ${tape.district}`;
        b.addEventListener('click', () => {
          this.jukeboxSystem.play(tape.id, this.cassetteHunt);
          this.renderJukeboxUI();
        });
        list.appendChild(b);
      }
    }
  }

  toggleRoofAndLights() {
    if (!this.vehicleHardware) return null;
    const lights = this.vehicleHardware.toggleHeadlights();
    const roof = this.vehicleHardware.toggleRoof();
    this.hud?.toast?.(`HEADLIGHTS ${lights ? 'UP' : 'DOWN'} · ROOF ${roof ? 'OPEN' : 'CLOSED'}`);
    return { lights, roof };
  }

  startNextPinkSlipDuel() {
    const rivals = this.pinkSlipSystem?.getRivals?.() || [];
    const target = rivals.find((r) => !r.beaten) || rivals[0];
    if (!target) return { ok: false };
    const res = this.pinkSlipSystem.startDuel(target.id, this.economy);
    if (!res.ok) {
      this.hud?.toast?.(res.reason === 'insufficient_funds' ? `NEED $${res.fee} FOR DUEL` : 'DUEL UNAVAILABLE');
      return res;
    }
    this.hud?.toast?.(`PINK-SLIP VS ${target.rivalName.toUpperCase()} · WIN ${target.rewardVehicleName.toUpperCase()}!`);
    return res;
  }

  startCoastGuardRescue() {
    const res = this.coastGuardSystem?.startRescue?.();
    if (res?.ok) {
      this.hud?.toast?.(`COAST GUARD DISPATCH · ${res.mission.label.toUpperCase()}`);
    }
    return res;
  }

  renderPostcardBadges() {
    if (typeof document === 'undefined') return null;
    const evalRes = evaluatePostcardBadges({
      pinkSlipWins: this.pinkSlipSystem?.wins || 0,
      rescuedTotal: this.coastGuardSystem?.rescuedTotal || 0,
      tapesCollected: this.cassetteHunt?.collected?.size || 0,
      clawGrabs: this.miniGameSystem?.records?.clawGrabs || 0,
      stormRider: Boolean(this._stormRiderEarned),
      dinerVisits: this._dinerVisits || 0,
    });
    const shelf = document.getElementById('postcard-badge-shelf');
    if (shelf) {
      shelf.textContent = '';
      for (const b of evalRes.badges) {
        const span = document.createElement('span');
        span.className = `postcard-badge-item${b.unlocked ? ' unlocked' : ''}`;
        span.textContent = `${b.unlocked ? '★' : '☆'} ${b.label}`;
        shelf.appendChild(span);
      }
    }
    return evalRes;
  }

  exportCurrentPostcard() {
    const badges = this.renderPostcardBadges();
    const topBadge = badges?.badges?.find((b) => b.unlocked)?.label || null;
    const liveCanvas = this.renderer?.renderer?.domElement || null;
    const out = composePostcardDataUrl({
      sourceImage: this.running ? liveCanvas : null,
      caption: 'Wish You Were Here · Vice 1985',
      district: this.districtFor?.(this.getFocusPosition?.()) || 'Ocean Mirage Strip',
      badgeLabel: topBadge,
    });
    if (out.ok && out.dataUrl && typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = out.dataUrl;
      a.download = 'palm-mirage-1985-postcard.png';
      a.click();
      this.hud?.toast?.('1985 POSTCARD EXPORTED');
    }
    return out;
  }

  _updateFuelHud(state = null) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('fuel-readout');
    if (!el) return;
    const show = Boolean(this.running && this.playerState?.inVehicle && this.settings?.settings?.fuelEnabled !== false);
    el.classList.toggle('hidden', !show);
    if (!show) return;
    const vehicleId = this.carState?.defId || 'default';
    const pct = Math.round(state?.fuel ?? this.fuelSystem?.getFuel?.(vehicleId) ?? 100);
    const valEl = document.getElementById('fuel-value');
    const fillEl = document.getElementById('fuel-fill');
    if (valEl) valEl.textContent = `${pct}%`;
    if (fillEl) fillEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    el.classList.toggle('low', pct <= 18);
  }

  toggleStuntReplay() {
    if (this.replaySystem?.active) {
      this.closeStuntReplay();
      return;
    }
    if (!this.replaySystem) return;
    const res = this.replaySystem.openReplay();
    if (!res.opened) {
      this.hud?.toast?.(res.reason || 'NO STUNT FOOTAGE YET');
      return;
    }
    this.paused = true;
    const overlay = document.getElementById('replay-overlay');
    overlay?.classList.remove('hidden');
    const tagEl = document.getElementById('replay-tag-label');
    if (tagEl) tagEl.textContent = res.tag || 'HIGHLIGHT';
    this.hud?.toast?.(`STUNT REPLAY · ${res.tag || 'HIGHLIGHT'}`);
  }

  closeStuntReplay() {
    if (!this.replaySystem?.active) return;
    this.replaySystem.closeReplay();
    this.paused = false;
    document.getElementById('replay-overlay')?.classList.add('hidden');
  }

  /**
   * Apply difficulty settings (called by SettingsSystem).
   * @param {string} name - Difficulty name ('easy' | 'normal' | 'hard')
   */
  applyDifficulty(name) {
    this.difficulty.name = name;
    switch (name) {
      case 'easy':
        this.difficulty.damageMultiplier = 0.7;
        this.difficulty.policeSpeedMultiplier = 0.7;
        this.difficulty.policeAggressionMultiplier = 0.7;
        this.difficulty.rewardMultiplier = 1.2;
        break;
      case 'hard':
        this.difficulty.damageMultiplier = 1.3;
        this.difficulty.policeSpeedMultiplier = 1.3;
        this.difficulty.policeAggressionMultiplier = 1.3;
        this.difficulty.rewardMultiplier = 0.8;
        break;
      default: // normal
        this.difficulty.damageMultiplier = 1.0;
        this.difficulty.policeSpeedMultiplier = 1.0;
        this.difficulty.policeAggressionMultiplier = 1.0;
        this.difficulty.rewardMultiplier = 1.0;
        break;
    }
  }

  /**
   * Wire up UI event listeners.
   * @private
   */
  _wireUI() {
    const { ui } = this;
    ui.startButton.addEventListener('click', () => {
      try {
        audio.start();
        this.audioManager.start();
      } catch (err) {
        console.error('Audio failed to start:', err);
        this.hud.toast('Audio failed to start (silent mode)');
      }
      ui.start.classList.add('hidden');
      if (this.focusManager) this.focusManager.deactivate(ui.start);
      this.running = true;
      this.input?.setGameActive(true);
      document.body.dataset.state = 'playing';
      if (this.radioStation && this.radioStation !== 'none') {
        this.audioManager.setRadioStation(this.radioStation);
      }
      this.hud.toast('WELCOME TO PALM MIRAGE · 1985');
    });
    ui.pauseButton.addEventListener('click', () => this.enterPause());
    ui.resumeButton.addEventListener('click', () => this.resumeGame());
    if (ui.pauseMapButton) {
      ui.pauseMapButton.addEventListener('click', () => {
        this.resumeGame();
        if (this.mapSystem) this.mapSystem.show();
      });
    }
    if (ui.pausePhoneButton) {
      ui.pausePhoneButton.addEventListener('click', () => {
        this.resumeGame();
        this.openPhone();
      });
    }
    if (ui.pauseActivitiesButton) {
      ui.pauseActivitiesButton.addEventListener('click', () => {
        this.resumeGame();
        this.openActivitiesModal();
      });
    }
    if (ui.activitiesCloseButton) {
      ui.activitiesCloseButton.addEventListener('click', () => this.closeActivitiesModal());
    }
    if (ui.pauseCareerButton) {
      ui.pauseCareerButton.addEventListener('click', () => {
        this.careerCloudController?.open?.('career');
      });
    }
    if (ui.pauseSettingsButton) {
      ui.pauseSettingsButton.addEventListener('click', () => {
        this.resumeGame();
        if (this.settings) this.settings.show();
      });
    }
    if (ui.pauseQuickloadButton) {
      ui.pauseQuickloadButton.addEventListener('click', async () => {
        if (!this.saveManager) return;
        const slots = await this.saveManager.listSlotsAsync();
        const nonEmpty = slots.filter((s) => !s.empty);
        if (nonEmpty.length === 0) {
          this.hud.toast('NO SAVED SLOTS FOUND');
          return;
        }
        nonEmpty.sort((a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime());
        const latest = nonEmpty[0];
        const loaded = await this.saveManager.loadSlotAsync(latest.slotId);
        if (!loaded) {
          this.hud.toast('FAILED TO LOAD LATEST SAVE');
          return;
        }
        this.loadGame(latest.slotId);
        this.resumeGame();
        this.hud.toast(`QUICK-LOADED · ${latest.label}`);
      });
    }
    if (ui.pauseDiagButton) {
      ui.pauseDiagButton.addEventListener('click', () => {
        if (this.settings && typeof this.settings.exportDiagnostics === 'function') {
          this.settings.exportDiagnostics();
        }
      });
    }
    if (typeof document !== 'undefined') {
      document.getElementById('pause-zen-button')?.addEventListener('click', () => {
        this.toggleMinimalHud();
        this.resumeGame();
      });
      document.getElementById('pause-time-button')?.addEventListener('click', () => {
        this.cycleTimeOfDayPreset();
      });
      document.getElementById('pause-cockpit-button')?.addEventListener('click', () => {
        this.toggleCockpitView();
        this.resumeGame();
      });
      document.getElementById('pause-hudmode-button')?.addEventListener('click', () => {
        this.cycleHudMode();
      });
      document.getElementById('pause-modbay-button')?.addEventListener('click', () => {
        this.openNearestModBay();
      });
      document.getElementById('pause-crew-button')?.addEventListener('click', () => {
        this.hireNextCrewAlly();
      });
      document.getElementById('pause-replay-button')?.addEventListener('click', () => {
        this.resumeGame();
        this.toggleStuntReplay();
      });
      document.getElementById('pause-jukebox-button')?.addEventListener('click', () => {
        this.resumeGame();
        this.toggleJukebox();
      });
      document.getElementById('pause-roof-button')?.addEventListener('click', () => {
        this.resumeGame();
        this.toggleRoofAndLights();
      });
      document.getElementById('pause-pinkslip-button')?.addEventListener('click', () => {
        this.resumeGame();
        this.startNextPinkSlipDuel();
      });
      document.getElementById('pause-rescue-button')?.addEventListener('click', () => {
        this.resumeGame();
        this.startCoastGuardRescue();
      });
      document.getElementById('jukebox-close-btn')?.addEventListener('click', () => {
        document.getElementById('jukebox-overlay')?.classList.add('hidden');
      });
      document.getElementById('jukebox-play-btn')?.addEventListener('click', () => {
        this.jukeboxSystem?.togglePlay?.(this.cassetteHunt);
        this.renderJukeboxUI();
      });
      document.getElementById('jukebox-next-btn')?.addEventListener('click', () => {
        this.jukeboxSystem?.next?.(this.cassetteHunt);
        this.renderJukeboxUI();
      });
      document.getElementById('jukebox-shuffle-btn')?.addEventListener('click', () => {
        if (this.jukeboxSystem) this.jukeboxSystem.setShuffle(!this.jukeboxSystem.shuffle);
        this.renderJukeboxUI();
      });
      document.getElementById('jukebox-repeat-btn')?.addEventListener('click', () => {
        if (this.jukeboxSystem) this.jukeboxSystem.setRepeat(!this.jukeboxSystem.repeat);
        this.renderJukeboxUI();
      });
      document.getElementById('polaroid-postcard-export-btn')?.addEventListener('click', () => {
        this.exportCurrentPostcard();
      });
      document.getElementById('replay-exit-btn')?.addEventListener('click', () => {
        this.closeStuntReplay();
      });
      document.getElementById('replay-play-btn')?.addEventListener('click', (ev) => {
        const playing = this.replaySystem?.togglePlay?.();
        if (ev.currentTarget) {
          ev.currentTarget.textContent = playing ? 'PAUSE' : 'PLAY';
          ev.currentTarget.classList.toggle('active', Boolean(playing));
        }
      });
      document.getElementById('replay-scrubber')?.addEventListener('input', (ev) => {
        const ratio = (Number(ev.target.value) || 0) / 1000;
        this.replaySystem?.scrubTo?.(ratio);
      });
      document.querySelectorAll('[data-replay-speed]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const speed = Number(btn.dataset.replaySpeed) || 0.5;
          this.replaySystem?.setSpeedScale?.(speed);
          document.querySelectorAll('[data-replay-speed]').forEach((b) => {
            b.classList.toggle('active', Number(b.dataset.replaySpeed) === speed);
          });
        });
      });
      document.querySelector('[data-touch="view"]')?.addEventListener('click', () => {
        if (this.running) this.toggleCockpitView();
      });
    }
    const bindButtonKey = (el, action) => {
      if (!el) return;
      el.addEventListener('click', action);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          action();
        }
      });
    };
    bindButtonKey(ui.clock, () => {
      if (this.running) this.cycleTimeOfDayPreset();
    });
    bindButtonKey(ui.district, () => {
      if (!this.running || !this.mapSystem) return;
      this.mapSystem.isVisible() ? this.mapSystem.hide() : this.mapSystem.show();
    });
    bindButtonKey(ui.radioBadge, () => {
      if (this.running) this.cycleRadioStation();
    });
    ui.saveButton.addEventListener('click', () => this.saveGame());
    ui.continueButton.addEventListener('click', () => {
      ui.complete.classList.add('hidden');
      if (this.focusManager) this.focusManager.deactivate(ui.complete);
    });
    if (ui.briefAcceptButton) {
      ui.briefAcceptButton.addEventListener('click', async () => {
        const offer = this._pendingMissionOffer;
        this.closeMissionBrief();
        if (offer) {
          if (offer.exitInteriorOnAccept) this.exitInterior();
          await this.startMission(offer.missionId);
        }
      });
    }
    if (ui.briefDeclineButton) {
      ui.briefDeclineButton.addEventListener('click', () => {
        this.closeMissionBrief();
        this.hud.toast('JOB DECLINED');
      });
    }
    if (ui.minimapFrame) {
      const cycleMinimapZoom = (e) => {
        if (e) e.stopPropagation();
        if (this.minimap && typeof this.minimap.cycleZoom === 'function') {
          const z = this.minimap.cycleZoom();
          this.hud.toast(`MINIMAP ZOOM · ${z.toFixed(1)}×`);
        }
      };
      ui.minimapFrame.addEventListener('click', cycleMinimapZoom);
      ui.minimapFrame.addEventListener('keydown', (e) => {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          cycleMinimapZoom(e);
        }
      });
    }
    if (typeof document !== 'undefined') {
      const modeBtn = document.getElementById('btn-minimap-mode');
      modeBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.minimap?.toggleOrientationMode) {
          const mode = this.minimap.toggleOrientationMode();
          this.hud?.toast?.(mode === 'north' ? 'MINIMAP · NORTH-UP' : 'MINIMAP · HEADING-UP');
        }
      });
      const quickBar = document.getElementById('map-quick-filters');
      quickBar?.querySelectorAll('[data-quick-pin]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.mapSystem?.toggleQuickPin?.(btn.dataset.quickPin);
        });
      });
      document.getElementById('btn-map-nearest-tape')?.addEventListener('click', () => {
        this.mapSystem?.gpsNearestTape?.();
      });
    }
    if (ui.mapCenterButton) {
      ui.mapCenterButton.addEventListener('click', () => { if (this.mapSystem) this.mapSystem.centerOnPlayer(); });
    }
    if (ui.mapClearGpsButton) {
      ui.mapClearGpsButton.addEventListener('click', () => {
        if (this.mapSystem) {
          this.mapSystem.clearGpsDestination();
          this.hud.toast('GPS WAYPOINT CLEARED');
        }
      });
    }
    if (ui.mapJournalToggle) {
      ui.mapJournalToggle.addEventListener('click', () => {
        this.mapSystem?.toggleJournalPanel?.();
      });
    }
    if (ui.mapFilters && this.mapSystem) {
      ui.mapFilters.addEventListener('click', (e) => {
        const chip = e.target?.closest?.('[data-map-layer]');
        if (!chip) return;
        const layer = chip.getAttribute('data-map-layer');
        if (layer) this.mapSystem.toggleLayer(layer);
      });
    }
    if (ui.mapCloseButton) {
      ui.mapCloseButton.addEventListener('click', () => { if (this.mapSystem) this.mapSystem.hide(); });
    }
    if (ui.shopCloseButton) {
      ui.shopCloseButton.addEventListener('click', () => this.closeShop());
    }
    if (ui.terminalTabReplay) {
      ui.terminalTabReplay.addEventListener('click', () => {
        this._terminalTab = 'replay';
        this._renderSafehouseTerminal();
      });
    }
    if (ui.terminalTabLedger) {
      ui.terminalTabLedger.addEventListener('click', () => {
        this._terminalTab = 'ledger';
        this._renderSafehouseTerminal();
      });
    }
    if (ui.terminalCloseButton) {
      ui.terminalCloseButton.addEventListener('click', () => this.closeSafehouseTerminal());
    }
    if (ui.phoneButton) {
      ui.phoneButton.addEventListener('click', () => {
        if (!this.running) return;
        if (ui.phoneScreen && !ui.phoneScreen.classList.contains('hidden')) this.closePhone();
        else this.openPhone();
      });
    }
    if (ui.phoneCloseButton) {
      ui.phoneCloseButton.addEventListener('click', () => this.closePhone());
    }
    if (ui.phoneTabContacts) {
      ui.phoneTabContacts.addEventListener('click', () => { this._phoneTab = 'contacts'; this._renderPhone(); });
    }
    if (ui.phoneTabEmpire) {
      ui.phoneTabEmpire.addEventListener('click', () => { this._phoneTab = 'empire'; this._renderPhone(); });
    }
    if (ui.phoneTabActivities) {
      ui.phoneTabActivities.addEventListener('click', () => { this._phoneTab = 'activities'; this._renderPhone(); });
    }
    if (ui.phoneTabStats) {
      ui.phoneTabStats.addEventListener('click', () => { this._phoneTab = 'stats'; this._renderPhone(); });
    }
    if (ui.shopScreen) {
      ui.shopScreen.addEventListener('pointerdown', (e) => {
        if (!this._shopPreviewMode || ui.shopScreen.classList.contains('hidden')) return;
        if (e.target.closest('.settings-card, button, select, input')) return;
        this._shopOrbitDrag = true;
        this._shopLastPointerX = e.clientX;
        this._shopOrbitGraceTimer = 2.5;
      });
      window.addEventListener('pointermove', (e) => {
        if (!this._shopOrbitDrag) return;
        const dx = e.clientX - this._shopLastPointerX;
        this._shopLastPointerX = e.clientX;
        this._shopOrbitAngle -= dx * 0.0085;
        this._shopOrbitGraceTimer = 2.5;
      });
      window.addEventListener('pointerup', () => {
        this._shopOrbitDrag = false;
      });
    }
    if (ui.selectMusicTrack) {
      ui.selectMusicTrack.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'none') this.audioManager.stopMusic();
        else this.audioManager.playMusic(val);
      });
    }
    if (this._offRadioBanner) this._offRadioBanner();
    this._offRadioBanner = eventBus.on('radio:changed', (meta) => {
      if (this.hud?.showStereoBanner) this.hud.showStereoBanner(meta);
    });
    if (ui.selectRadioStation) {
      ui.selectRadioStation.addEventListener('change', (e) => {
        const val = e.target.value;
        this.radioStation = val;
        if (val === 'none') {
          this.audioManager.stopRadio();
          eventBus.emit('radio:changed', getRadioStationMeta('none'));
        } else {
          this.audioManager.setRadioStation(val);
        }
        this.hud.setRadioStation(RADIO_STATION_LABELS[val] || 'OFF', val !== 'none');
      });
    }

    window.addEventListener('keydown', (e) => {
      const typing = isTextEntryFocused(e.target);
      if (typing) {
        if (e.code === 'Escape' && e.target && typeof e.target.blur === 'function') {
          e.target.blur();
          e.preventDefault();
        }
        return;
      }
      audio.start();
      this.audioManager.start();
      const modalOpen = Boolean(
        this.mapSystem?.isVisible?.()
        || this.settings?.isVisible?.()
        || this.miniGameSystem?.isActive?.()
        || this.careerCloudController?.isOpen?.()
        || this.photoModeController?.active
        || this.photoModeController?.isOpen?.()
        || (ui.phoneScreen && !ui.phoneScreen.classList.contains('hidden'))
        || (ui.shopScreen && !ui.shopScreen.classList.contains('hidden'))
        || (ui.safehouseTerminalScreen && !ui.safehouseTerminalScreen.classList.contains('hidden'))
        || (ui.activitiesScreen && !ui.activitiesScreen.classList.contains('hidden'))
        || (ui.missionBriefScreen && !ui.missionBriefScreen.classList.contains('hidden'))
        || (ui.complete && !ui.complete.classList.contains('hidden')),
      );
      if (
        this.running
        && !this.paused
        && !modalOpen
        && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'].includes(e.code)
      ) {
        e.preventDefault();
      }
      if (!this.input.keys[e.code]) {
        if (e.code === 'Escape') {
          if (this.miniGameSystem?.isActive?.()) return;
          if (ui.complete && !ui.complete.classList.contains('hidden')) {
            ui.complete.classList.add('hidden');
            if (this.focusManager) this.focusManager.deactivate(ui.complete);
            return;
          }
          if (this.photoModeController?.galleryOpen) { this.photoModeController.closeGallery(); return; }
          if (this.photoModeController?.active) { this.photoModeController.exit(); return; }
          if (this.careerCloudController?.isOpen?.()) { this.careerCloudController.close(); return; }
          if (ui.phoneScreen && !ui.phoneScreen.classList.contains('hidden')) { this.closePhone(); return; }
          if (ui.missionBriefScreen && !ui.missionBriefScreen.classList.contains('hidden')) { this.closeMissionBrief(); return; }
          if (ui.safehouseTerminalScreen && !ui.safehouseTerminalScreen.classList.contains('hidden')) { this.closeSafehouseTerminal(); return; }
          if (ui.activitiesScreen && !ui.activitiesScreen.classList.contains('hidden')) { this.closeActivitiesModal(); return; }
          if (ui.shopScreen && !ui.shopScreen.classList.contains('hidden')) { this.closeShop(); return; }
          if (this.mapSystem && this.mapSystem.isVisible()) { this.mapSystem.hide(); return; }
          if (this.settings && this.settings.isVisible()) { this.settings.hide(); return; }
          if (!this.running) return;
          if (this.paused) this.resumeGame();
          else this.enterPause();
          return;
        }
        if (this.input.matchesAction('vehicle', e.code) && !modalOpen) this.toggleVehicle();
        if (this.input.matchesAction('interact', e.code) && !this.playerState.inPlane && !modalOpen) this.interact();
        if (this.input.matchesAction('map', e.code) && !this.miniGameSystem?.isActive?.()) {
          if (this.paused) this.resumeGame();
          this.mapSystem.isVisible() ? this.mapSystem.hide() : this.mapSystem.show();
        }
        if (e.code === 'KeyP' && this.running && !this.miniGameSystem?.isActive?.() && !this.mapSystem?.isVisible?.() && !this.settings?.isVisible?.() && !this.careerCloudController?.isOpen?.()) {
          this.photoModeController?.toggle?.();
          return;
        }
        if (e.code === 'F2' && this.running && !this.photoModeController?.active && !this.mapSystem?.isVisible?.() && !this.settings?.isVisible?.() && !this.miniGameSystem?.isActive?.()) {
          this.careerCloudController?.toggle?.('career');
          return;
        }
        if (e.code === 'KeyU' && this.running && !this.photoModeController?.active && !this.mapSystem?.isVisible?.() && !this.settings?.isVisible?.() && !modalOpen) {
          this.toggleMinimalHud();
          return;
        }
        if (e.code === 'KeyO' && this.running && !this.photoModeController?.active && !this.mapSystem?.isVisible?.() && !this.settings?.isVisible?.() && !modalOpen) {
          this.toggleCockpitView();
          return;
        }
        if (e.shiftKey && e.code === 'KeyH' && this.running && !this.photoModeController?.active && !this.mapSystem?.isVisible?.() && !this.settings?.isVisible?.() && !this.miniGameSystem?.isActive?.()) {
          this.toggleStuntReplay();
          return;
        }
        if (e.code === 'KeyK' && this.running && !this.photoModeController?.active && !this.mapSystem?.isVisible?.() && !this.settings?.isVisible?.() && !modalOpen) {
          this.toggleJukebox();
          return;
        }
        if (this.input.matchesAction('headlights', e.code) && this.running && !modalOpen && (this.playerState.inVehicle || this.playerState.inPlane)) {
          this.toggleRoofAndLights();
          return;
        }
        if (e.code === 'NumpadAdd' && !this.mapSystem?.isVisible?.() && this.minimap?.cycleZoom) {
          const z = this.minimap.cycleZoom();
          this.hud.toast(`MINIMAP ZOOM · ${z.toFixed(1)}×`);
        }
        if (this.input.matchesAction('settings', e.code)) {
          if (this.paused) this.resumeGame();
          this.settings.toggle();
        }
        if (this.input.matchesAction('phone', e.code) && this.running && !this.miniGameSystem?.isActive?.()) {
          if (ui.phoneScreen && !ui.phoneScreen.classList.contains('hidden')) this.closePhone();
          else this.openPhone();
        }
        if (this.input.matchesAction('weather', e.code) && this.running && !modalOpen) {
          const w = this.weather.cycleWeather();
          eventBus.emit('weather:changed', {
            weather: w,
            overcast: this.weather.getOvercast(),
            wetness: this.weather.getWetness(),
          });
          this.hud.toast(`WEATHER · ${w.toUpperCase()}`);
        }
        if (!e.shiftKey && this.input.matchesAction('horn', e.code) && this.running && !modalOpen && this.playerState.inVehicle) {
          const activeCarId = this.playerCar?.userData?.defId || this.economy?.getActiveVehicleId?.() || 'vehicle.coupe';
          const hornTone = this.economy?.getVehicleStyle?.(activeCarId)?.hornTone || 'stock';
          audio.playHorn(hornTone);
          this._hornFlashTimer = 0.28;
          if (this.pedestrianAI && typeof this.pedestrianAI.triggerPanic === 'function') {
            this.pedestrianAI.triggerPanic(this.playerCar.position, { radius: 11, duration: 2.5, cause: 'horn' });
          }
        }
        if (this.input.matchesAction('radio', e.code) && this.running && !modalOpen) {
          this.cycleRadioStation();
        }
        if (this.input.matchesAction('shoulder_swap', e.code) && this.running && !modalOpen) {
          if (this.playerState.inVehicle) {
            const mode = this.cameraController.cycleDriveCameraMode();
            this.hud.toast(`DRIVE CAM · ${mode.toUpperCase()}`);
          } else if (!this.playerState.inBoat && !this.playerState.inPlane) {
            const side = this.cameraController.swapShoulder();
            this.hud.toast(`CAMERA · ${side > 0 ? 'RIGHT' : 'LEFT'} SHOULDER`);
          }
        }
        // Keyboard-only laptop ADS / Guard / Cover-peek fallback (mirrors RMB with Hold vs Toggle)
        if (
          this.input.matchesAction('aim_guard', e.code)
          && this.running
          && !this.paused
          && !modalOpen
          && !this.weaponWheel?.isOpen?.()
        ) {
          const onFootMelee = !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane
            && this.combat?.getWeapon?.().type === 'melee';
          if (onFootMelee) {
            this.combat.setGuard(true);
          } else if (this.adsMode === 'toggle') {
            this.cameraController.setAiming(!this.cameraController.aiming);
          } else {
            this.cameraController.setAiming(true);
          }
        }
        if (this.input.matchesAction('jump_brake', e.code) && this.running && !this.paused && !modalOpen && !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane && this.character) {
          const aff = this.character.findNearbyAffordance();
          if (aff && (aff.type === 'vault' || aff.type === 'ledge')) {
            this.character.triggerContextualAction();
          }
        }
        if (e.code === 'F3') {
          const next = ui.fps.style.display !== 'block';
          this.setTelemetryVisible(next);
          if (this.settings && this.settings.settings) {
            this.settings.settings.telemetryHud = next;
            if (ui.toggleTelemetryHud) ui.toggleTelemetryHud.checked = next;
            this.settings.save();
          }
        }
        if (import.meta.env.DEV && e.code === 'F4' && this.movementDebug) {
          const on = this.movementDebug.toggle();
          this.hud.toast(`MOVEMENT DEBUG · ${on ? 'ON' : 'OFF'}`);
        }
        if (import.meta.env.DEV && e.code === 'F5' && this.aiDebug) {
          const on = this.aiDebug.toggle();
          this.hud.toast(`AI DEBUG · ${on ? 'ON' : 'OFF'}`);
        }
        if (this.input.matchesAction('quick_save', e.code) && this.running) this.saveGame();
        // Weapon slots 1-9: equip owned weapon by slot index (on foot only)
        const slotMatch = e.code.match(/^Digit([1-9])$/);
        if (slotMatch && this.running && !this.paused && !modalOpen && !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane && this.combat) {
          const slot = parseInt(slotMatch[1], 10) - 1;
          const owned = this.combat.getOwnedWeaponIds?.();
          if (owned && owned[slot]) {
            this.combat.setWeapon(owned[slot]);
            this.hud?.toast?.(`WEAPON · ${this.combat.getWeaponHudDisplay?.() || owned[slot]}`);
          }
        }
        if (this.input.matchesAction('gps_pulse', e.code) && this.running && !this.paused && !modalOpen && !this.focusManager?.activeLayer) {
          if (this.mapSystem) {
            const pos = this.getFocusPosition?.();
            if (pos) this.mapSystem.setGpsDestination(pos.x, pos.z, 'GPS PULSE');
            this.hud?.toast?.('GPS PULSE · WAYPOINT MARKED');
          }
        }
        if (this.input.matchesAction('controls_card', e.code) && this.running && !this.miniGameSystem?.isActive?.()) {
          if (this.settings) {
            if (this.settings.isVisible?.() && this.settings.activeTab === 'controls') {
              this.settings.hide();
            } else {
              if (this.paused) this.resumeGame();
              this.settings.show();
              this.settings.setActiveTab('controls');
            }
          }
        }
      }
      if (!modalOpen || e.code === 'Escape') {
        this.input.keys[e.code] = true;
      }
    });
    window.addEventListener('keyup', (e) => {
      if (isTextEntryFocused(e.target)) {
        this.input.keys[e.code] = false;
        return;
      }
      this.input.keys[e.code] = false;
      if (this.input.matchesAction('aim_guard', e.code)) {
        if (this.adsMode !== 'toggle') {
          this.cameraController?.setAiming?.(false);
        }
        if (this.combat?.isGuarding) this.combat.setGuard(false);
      }
    });
    window.addEventListener('blur', () => {
      this._clearHeldInputs();
      if (this.timer) this.timer.reset();
      if (this.running && !this.paused) this.enterPause();
    });
    this._onVisibilityChange = () => {
      this._clearHeldInputs();
      if (document.hidden) {
        if (this.timer) this.timer.reset();
        if (this.running && !this.paused) this.enterPause();
        if (this.audioManager) this.audioManager.setTabHidden(true);
      } else {
        if (this.timer) this.timer.reset();
        if (this.audioManager) this.audioManager.setTabHidden(false);
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.renderer.onContextLost = () => {
      if (this.timer) this.timer.reset();
      if (this.running && !this.paused) this.enterPause();
      if (ui.contextRecoveryScreen) {
        if (ui.recoveryTitle) ui.recoveryTitle.textContent = 'GPU context paused.';
        if (ui.recoveryCopy) ui.recoveryCopy.textContent = 'Your graphics driver reset the 3D context. Waiting for automatic restoration...';
        ui.contextRecoveryScreen.classList.remove('hidden');
        if (this.focusManager) this.focusManager.activate(ui.contextRecoveryScreen);
      }
      this.hud.toast('WEBGL CONTEXT LOST · WAITING FOR GPU RECOVERY');
    };
    this.renderer.onContextRestored = () => {
      if (this.timer) this.timer.reset();
      if (ui.contextRecoveryScreen) {
        ui.contextRecoveryScreen.classList.add('hidden');
        if (this.focusManager) this.focusManager.deactivate(ui.contextRecoveryScreen);
      }
      this.renderer.setupShadowsForScene(this.renderer.scene);
      this.hud.toast('WEBGL CONTEXT RESTORED');
    };
    this.renderer.onContextRestoreFailed = () => {
      if (ui.contextRecoveryScreen) {
        if (ui.recoveryTitle) ui.recoveryTitle.textContent = 'Graphics recovery required.';
        if (ui.recoveryCopy) ui.recoveryCopy.textContent = 'The browser did not automatically restore WebGL. Reload in Safe Mode (Low preset) or reload the page.';
        ui.contextRecoveryScreen.classList.remove('hidden');
        if (this.focusManager) this.focusManager.activate(ui.contextRecoveryScreen);
      }
    };
    if (ui.recoverySafeButton) {
      ui.recoverySafeButton.addEventListener('click', () => {
        writeClientPref('solara-bay-safe-mode-v1', '1');
        window.location.href = `${window.location.pathname}?safeMode=1`;
      });
    }
    if (ui.recoveryReloadButton) {
      ui.recoveryReloadButton.addEventListener('click', () => window.location.reload());
    }
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousedown', (e) => {
      if (e.button === 2 && this.running && !this.paused) {
        const modalOpen = Boolean(
          this.mapSystem?.isVisible?.()
          || this.settings?.isVisible?.()
          || this.miniGameSystem?.isActive?.()
          || this.careerCloudController?.isOpen?.()
          || this.photoModeController?.active
          || this.photoModeController?.isOpen?.()
          || (ui.phoneScreen && !ui.phoneScreen.classList.contains('hidden'))
          || (ui.shopScreen && !ui.shopScreen.classList.contains('hidden'))
          || (ui.safehouseTerminalScreen && !ui.safehouseTerminalScreen.classList.contains('hidden'))
          || (ui.activitiesScreen && !ui.activitiesScreen.classList.contains('hidden'))
          || (ui.missionBriefScreen && !ui.missionBriefScreen.classList.contains('hidden'))
          || (ui.complete && !ui.complete.classList.contains('hidden'))
          || this.weaponWheel?.isOpen?.(),
        );
        if (modalOpen) return;
        const onFootMelee = !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane
          && this.combat?.getWeapon?.().type === 'melee';
        if (onFootMelee) {
          this.combat.setGuard(true);
        } else if (this.adsMode === 'toggle') {
          this.cameraController.setAiming(!this.cameraController.aiming);
        } else {
          this.cameraController.setAiming(true);
        }
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        if (this.adsMode !== 'toggle') {
          this.cameraController.setAiming(false);
        }
        if (this.combat?.isGuarding) this.combat.setGuard(false);
      }
    });
    this.canvas.addEventListener('click', () => {
      audio.start();
      this.audioManager.start();
      if (this.running && !this.paused && document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
        try { const p = this.canvas.requestPointerLock(); if (p?.catch) p.catch(() => {}); } catch {}
      }
    });
  }

  updatePrompt() {
    const { ui } = this;
    const uiFlags = {
      mapOpen: Boolean(this.mapSystem?.isVisible?.()),
      settingsOpen: Boolean(this.settings?.isVisible?.()),
      dialogueActive: Boolean(this.dialogue?.isActive?.()),
      miniGameActive: Boolean(this.miniGameSystem?.isActive?.()),
      careerCloudOpen: Boolean(this.careerCloudController?.isOpen?.()),
      phoneOpen: Boolean(ui.phoneScreen && !ui.phoneScreen.classList.contains('hidden')),
      shopOpen: Boolean(ui.shopScreen && !ui.shopScreen.classList.contains('hidden')),
      safehouseTerminalOpen: Boolean(ui.safehouseTerminalScreen && !ui.safehouseTerminalScreen.classList.contains('hidden')),
      activitiesOpen: Boolean(ui.activitiesScreen && !ui.activitiesScreen.classList.contains('hidden')),
      missionBriefOpen: Boolean(ui.missionBriefScreen && !ui.missionBriefScreen.classList.contains('hidden')),
      missionCompleteOpen: Boolean(ui.complete && !ui.complete.classList.contains('hidden')),
    };
    const blocked = !this.running || this.paused || shouldBlockCombat(uiFlags);
    if (blocked || (this.playerState?.health ?? 100) <= 0) {
      this.hud.hidePrompt();
      return;
    }
    const pos = this.getFocusPosition();
    let label = '';
    let key = 'E';

    if (this.interiorManager && this.interiorManager.isInside()) {
      const act = this.interiorManager.getNearbyAction(pos);
      if (act) {
        this.hud.showPrompt(act.label, act.key);
      } else {
        this.hud.hidePrompt();
      }
      return;
    }

    const entrance = (!this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane && this.interiorManager)
      ? this.interiorManager.findNearbyEntrance(pos)
      : null;

    const aff = (!this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane && this.character)
      ? this.character.findNearbyAffordance()
      : null;

    const nearbyVending = (!this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane)
      ? this.worldBuilder?.getCoastalBoardwalkLife?.()?.findNearbyVending?.(pos, 4.5)
      : null;

    const nearestSafe = this.safehouseSystem ? this.safehouseSystem.getNearestSafehouse(pos, 7.5) : null;
    const curMissionObj = this.mission.isActive() ? this.mission.getCurrentObjective() : null;
    if (curMissionObj && curMissionObj.type === 'interact' && pos.distanceTo(curMissionObj.position) < (curMissionObj.radius || 5.5)) {
      label = curMissionObj.label || 'INTERACT WITH OBJECTIVE';
      key = 'E';
    } else if (entrance) {
      label = `ENTER ${entrance.name.toUpperCase()}`;
      key = 'E';
    } else if (nearbyVending) {
      label = `${nearbyVending.label.toUpperCase()} · +${nearbyVending.heal} HP ($${nearbyVending.cost})`;
      key = 'E';
    } else if (nearestSafe) {
      const def = nearestSafe.def;
      if (nearestSafe.owned || this.economy.hasPerk('save.anywhere')) {
        label = 'SAVE & WARDROBE';
      } else if (this.economy.getCash() >= def.cost) {
        label = `BUY SAFEHOUSE · $${def.cost}`;
      } else {
        label = `SAFEHOUSE · NEED $${def.cost} (UNAVAILABLE)`;
      }
      key = 'E';
    } else if (this.playerState.inPlane) {
      const safeExit = this.aircraft?.isSafeExit ? this.aircraft.isSafeExit(MOVEMENT_CONFIG.vehicle.planeSafeExitSpeed || 8.5) : (!this.planeMesh || this.planeMesh.position.y <= 4.0);
      const pWater = this.planeMesh && this.worldBuilder?.getWaterDepthAt ? this.worldBuilder.getWaterDepthAt(this.planeMesh.position.x, this.planeMesh.position.z) : 0;
      label = safeExit ? 'EXIT SUNBIRD' : ((this.planeMesh && this.planeMesh.position.y > 4.0) || pWater > 0.65 ? 'BAIL OUT SUNBIRD' : 'SLOW DOWN TO EXIT (UNAVAILABLE)');
      key = 'F';
    } else if (this.playerState.inBoat) {
      label = 'EXIT SPEEDBOAT';
      key = 'F';
    } else if (this.playerState.inVehicle) {
      const bayHit = this.cityServices?.getNearestSprayBay?.(pos);
      const modeBusy = Boolean(
        this.mission?.isActive?.()
        || this.vaultHeistSystem?.isActive?.()
        || this.sideGigSystem?.isActive?.()
        || this.streetRaceSystem?.isActive?.()
        || this.airSeaRaceSystem?.isActive?.(),
      );
      const worldTrig = this.worldTriggers?.findNearbyTrigger?.(pos, {
        activeMode: modeBusy,
        inInterior: Boolean(this.interiorManager?.isInside?.()),
      });
      if (bayHit?.bay && bayHit.bay.cooldown <= 0) {
        const discountPct = this.turfWarController?.getBestShopDiscountPct?.() || 0;
        const cost = Math.max(0, Math.round(bayHit.bay.baseCost * (1 - discountPct / 100)));
        label = `PAY 'N' SPRAY ($${cost})`;
        key = 'E';
      } else if (worldTrig) {
        label = worldTrig.prompt;
        key = 'E';
      } else if (this.garagePos && pos.distanceTo(this.garagePos) < 7.5 && this.carState.health < (this.carState.maxHealth || 100)) {
        label = 'REPAIR VEHICLE AT GARAGE';
        key = 'E';
      } else {
        const spd = this.carState ? Math.abs(this.carState.velocity || 0) : 0;
        label = spd > (MOVEMENT_CONFIG.vehicle.bailSpeedThreshold || 14) ? 'BAIL OUT' : `EXIT ${this._vehicleShortLabel(this.playerCar?.userData?.defId || 'vehicle.coupe')}`;
        key = 'F';
      }
    } else if (this.planeMesh && pos.distanceTo(this.planeMesh.position) < (MOVEMENT_CONFIG.vehicle.planeEnterRange || 6.5)) {
      label = this.aircraft?.canBoard?.(MOVEMENT_CONFIG.vehicle.planeMaxBoardSpeed || 6.0) !== false
        ? 'BOARD SUNBIRD'
        : 'SUNBIRD MOVING (UNAVAILABLE)';
      key = 'F';
    } else if (pos.distanceTo(this.boatMesh.position) < MOVEMENT_CONFIG.vehicle.boatEnterRange) {
      label = 'BOARD SPEEDBOAT';
      key = 'F';
    } else if (pos.distanceTo(this.playerCar.position) < MOVEMENT_CONFIG.vehicle.enterRange) {
      const defId = this.playerCar.userData?.defId || 'vehicle.coupe';
      if (this.economy.ownsVehicle(defId) && this.economy.isVehicleImpounded(defId)) {
        label = `IMPOUNDED · RELEASE AT GARAGE ($${IMPOUND_RELEASE_FEE}) (UNAVAILABLE)`;
      } else if (this.carState.health <= 0) {
        label = 'WRECKED · REPAIR AT GARAGE (UNAVAILABLE)';
      } else {
        const short = this._vehicleShortLabel(defId);
        label = defId === 'vehicle.motorcycle' ? `MOUNT ${short}` : `ENTER ${short}`;
      }
      key = 'F';
    } else if (Array.isArray(this.parkedVehicles)) {
      const parked = this.parkedVehicles.find(p => pos.distanceTo(p.position) < MOVEMENT_CONFIG.vehicle.enterRange);
      if (parked) {
        const owned = this.economy.ownsVehicle(parked.defId);
        const short = this._vehicleShortLabel(parked.defId);
        if (owned && this.economy.isVehicleImpounded(parked.defId)) {
          label = `IMPOUNDED · RELEASE AT GARAGE ($${IMPOUND_RELEASE_FEE}) (UNAVAILABLE)`;
        } else if (!owned) {
          const district = this.districtFor(parked.position);
          label = (district === 'MARINA CRESCENT' || district === 'OCEAN MIRAGE STRIP')
            ? `HIJACK ${short} (RESTRICTED LOT)`
            : (parked.defId === 'vehicle.motorcycle' ? `MOUNT ${short}` : `ENTER ${short}`);
        } else {
          label = parked.defId === 'vehicle.motorcycle' ? `MOUNT ${short}` : `ENTER ${short}`;
        }
        key = 'F';
      }
    }

    if (!label && !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane && this.playerState.swimming && this.character?.findDockClimbTarget?.(pos)) {
      label = 'CLIMB DOCK';
      key = 'E';
    } else if (!label && this._findNearbyTrafficIndex(pos) >= 0) {
      const trIdx = this._findNearbyTrafficIndex(pos);
      const tr = this.traffic?.[trIdx];
      const trShort = this._vehicleShortLabel(tr?.defId || 'vehicle.sedan');
      label = `HIJACK ${trShort}`;
      key = 'F';
    } else if (!label && this.garagePos && pos.distanceTo(this.garagePos) < 7.5) {
      label = 'GARAGE & ARMORY';
      key = 'E';
    } else if (!label && !this.playerState.inBoat && this.worldInteractables) {
      const kiosk = this.worldInteractables.findNearbyKiosk(pos);
      if (kiosk) {
        const discountPct = this.turfWarController?.getBestShopDiscountPct?.() || 0;
        const cost = Math.max(0, Math.round(kiosk.cost * (1 - discountPct / 100)));
        label = `JUICE BAR · REFILL HP/ARMOR ($${cost})`;
        key = 'E';
      }
    } else if (!label && aff) {
      label = aff.label;
      key = aff.type === 'door' ? 'E' : 'SPACE / E';
    } else if (!label && !this.mission.isActive() && !this.activitySystem?.isActive?.()) {
      const actTrigger = this.activitySystem?.getNearbyTrigger(pos, { inBoat: this.playerState.inBoat, inPlane: this.playerState.inPlane });
      const payphone = this.encounterController?.findNearbyPayphone?.(pos);
      if (actTrigger) {
        label = `START ${actTrigger.title.toUpperCase()} ($${actTrigger.rewardCash})`;
        key = 'E';
      } else if (payphone) {
        label = `ANSWER PAYPHONE · ${payphone.district.toUpperCase()}`;
        key = 'E';
      } else if (pos.distanceTo(this.mission.getContact().position) < 7.5) {
        label = 'TALK TO CONTACT · START JOB';
        key = 'E';
      }
    }
    if (!label && this.combat?.coverSystem) {
      if (this.combat.coverSystem.active) {
        label = this.combat.coverSystem.peeking ? 'PEEKING · EXIT COVER' : 'EXIT COVER';
        key = 'G';
      } else if (!this.playerState.swimming && !this.playerState.prone && this.character?.grounded) {
        const coverSpot = this.combat.coverSystem.findNearestCover(pos, {
          worldBuilder: this.worldBuilder,
          props: this.physics?.props || [],
          vehicles: [this.playerCar, ...(Array.isArray(this.parkedVehicles) ? this.parkedVehicles : [])].filter(Boolean),
        });
        if (coverSpot) {
          label = 'TAKE COVER';
          key = 'G';
        }
      }
    }

    if (label) {
      this.hud.showPrompt(label, key);
    } else {
      this.hud.hidePrompt();
    }
  }

  setTelemetryVisible(visible) {
    if (this.ui?.fps) this.ui.fps.style.display = visible ? 'block' : 'none';
    if (import.meta.env.DEV && this._stats) {
      this._stats.dom.style.display = visible ? 'block' : 'none';
    }
  }

  updateCamera(dt) {
    this.cameraRigController.updateFollowCamera(dt);
  }

  _emitExhaustBackfire(pos, yaw = 0) {
    if (!this.particles || !pos) return;
    const rx = pos.x - Math.sin(yaw) * 2.4;
    const rz = pos.z - Math.cos(yaw) * 2.4;
    const py = (pos.y || 0) + 0.34;
    this.particles.emit(rx, py, rz, -Math.sin(yaw) * 2.2, 0.45, -Math.cos(yaw) * 2.2, {
      color: 0xffc68f,
      scale: 0.42,
      grow: 1.9,
      life: 0.28,
    });
    if (typeof this.particles.emitSparks === 'function') {
      this.particles.emitSparks({ x: rx, y: py - 0.12, z: rz }, 0.38);
    }
  }

  updateWorldLighting(dt) {
    const overcast = this.weather ? this.weather.getOvercast() : 0;
    const wetness = this.weather ? this.weather.getWetness() : 0;
    const district = this.districtFor(this.getFocusPosition());
    if (district !== this._lastDistrict) {
      if (this._lastDistrict !== null) {
        eventBus.emit('world:districtChanged', { district, prevDistrict: this._lastDistrict });
      }
      this._lastDistrict = district;
    }

    this.dayNight.update({
      gameSeconds: this.gameSeconds,
      totalTime: this.totalTime,
      overcast,
      wetness,
      lightningFlash: this.weather?.getLightningFlash ? this.weather.getLightningFlash() : 0,
      district,
      rendererWrapper: this.renderer,
      waterUniforms: this.worldBuilder.getWaterUniforms(),
      worldBuilder: this.worldBuilder,
    });
    this.day = this.dayNight.dayFactor;

    const prevHours = this._lastClockHours;
    this.gameSeconds = (this.gameSeconds + dt * 6.5) % 86400;
    const hours = Math.floor(this.gameSeconds / 3600);
    const minutes = Math.floor((this.gameSeconds % 3600) / 60);
    this._lastClockHours = hours;
    if (prevHours !== null && prevHours >= 20 && hours < prevHours && this.empireSystem) {
      const res = this.empireSystem.advanceDay(1);
      if (res.accrued > 0) {
        this.hud.toast(`EMPIRE VAULTS +$${res.accrued} · COLLECT ON PHONE (N)`);
      }
    }
    this.ui.clock.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  updateTraffic(dt) {
    return this.worldLoopController.updateTraffic(dt);
  }

  updatePedestrians(dt) {
    return this.worldLoopController.updatePedestrians(dt);
  }

  _getOwnedSafehousesCached() {
    const safehouses = getSafehouses();
    if (!safehouses || !this.economy) {
      this._ownedSafehousesCache.length = 0;
      return this._ownedSafehousesCache;
    }
    let key = '';
    for (const id in safehouses) {
      if (this.economy.ownsSafehouse(safehouses[id].id)) key += `${id},`;
    }
    if (key !== this._ownedSafehouseKey) {
      this._ownedSafehouseKey = key;
      this._ownedSafehousesCache.length = 0;
      for (const id in safehouses) {
        const sh = safehouses[id];
        if (this.economy.ownsSafehouse(sh.id) && Array.isArray(sh.position)) {
          this._ownedSafehousesCache.push({ id: sh.id, name: sh.name, pos: [sh.position[0], sh.position[2]] });
        }
      }
    }
    return this._ownedSafehousesCache;
  }

  updatePolice(dt) {
    this.pursuitLoopController.update(dt);
  }

  updateMission(dt) {
    let targetPos = null;
    let targetDestroyed = false;

    if (this._missionRamCooldown > 0) {
      this._missionRamCooldown = Math.max(0, this._missionRamCooldown - dt);
    }

    if (this.missionTargetVehicle && this.missionTargetVehicleMeta) {
      const meta = this.missionTargetVehicleMeta;
      if (meta.hp > 0) {
        meta.angle += dt * 0.48;
        const r = 7.5;
        const nx = meta.anchorX + Math.cos(meta.angle) * r;
        const nz = meta.anchorZ + Math.sin(meta.angle) * r;
        this.missionTargetVehicle.position.set(nx, 0, nz);
        this.missionTargetVehicle.rotation.y = -meta.angle;
        targetPos = this.missionTargetVehicle.position;

        if (this.playerState.inVehicle && this.playerCar && Math.abs(this.carState.velocity) > 8 && this._missionRamCooldown <= 0) {
          const dist = this.playerCar.position.distanceTo(this.missionTargetVehicle.position);
          if (dist < 4.1) {
            this._missionRamCooldown = 0.45;
            const ramDmg = Math.min(75, Math.round(Math.abs(this.carState.velocity) * 2.4));
            this.onMissionTargetHit(this.missionTargetVehicle, ramDmg);
          }
        }
      }
      if (this.missionTargetVehicleMeta && this.missionTargetVehicleMeta.hp <= 0) {
        targetDestroyed = true;
      }
    }

    if (Array.isArray(this.missionHostileNPCs) && this.missionHostileNPCs.length > 0 && this.mission.isActive()) {
      const curObj = this.mission.getCurrentObjective();
      let aliveCount = 0;
      let totalHp = 0;
      let maxHpSum = 0;
      for (const h of this.missionHostileNPCs) {
        if (!h?.npc) continue;
        const npc = h.npc;
        maxHpSum += npc.maxHealth || 60;
        if (h.ring) {
          h.ring.visible = !npc.dead;
          h.ring.position.set(npc.position.x, 0.14, npc.position.z);
        }
        if (npc.dead) {
          if (h.lastHp > 0) {
            const delta = h.lastHp;
            h.lastHp = 0;
            this.mission.reportTargetDamage(delta);
          }
        } else {
          aliveCount++;
          totalHp += Math.max(0, npc.health || 0);
          if (npc.health < h.lastHp) {
            const delta = h.lastHp - npc.health;
            h.lastHp = npc.health;
            this.mission.reportTargetDamage(delta);
          }
          if (!targetPos) targetPos = npc.position;
        }
      }
      if (curObj?.type === 'assassinate') {
        this.hud?.updateMissionTarget?.(curObj.label || 'ELIMINATE TARGETS', totalHp, Math.max(1, maxHpSum), aliveCount > 0);
        if (aliveCount === 0) targetDestroyed = true;
      }
    }

    const prevIdx = this.mission.state.index;
    const status = this.mission.update(dt, this.getFocusPosition(), {
      inVehicle: this.playerState.inVehicle,
      inBoat: this.playerState.inBoat,
      inPlane: this.playerState.inPlane,
      vehicleId: this.playerCar?.userData?.defId || null,
      playerHealth: this.playerState.health,
      wantedLevel: wantedSystem.getLevel(),
      targetPosition: targetPos,
      targetDestroyed,
    });
    if (status && status.status === 'completed') {
      this.finishMission();
      return;
    }
    if (status && status.status === 'failed') {
      this.failMission(status.reason || 'time-expired');
      return;
    }
    if (this.mission.isActive()) {
      if (this.mission.state.index !== prevIdx) {
        this._setupMissionEncounterForObjective();
      }
      this.hud.updateMission(this.mission);
      const pos = this.getFocusPosition();
      const obj = this.mission.getCurrentObjective();
      if (obj && pos.distanceTo(obj.position) < 5.2 && this.mission.state.index < this.mission.objectives.length) {
        this.hud.toast(`CHECKPOINT ${this.mission.state.index}/${this.mission.objectives.length}`);
      }
    } else if (this.activitySystem) {
      this.hud.updateMission(this.mission, this.activitySystem.getHudState());
    }
  }

  /**
   * Update the HUD with current game state.
   */
  updateHUD() {
    const weaponName = this.combat ? this.combat.getWeaponHudDisplay() : null;
    const activeState = this.playerState.inPlane
      ? { velocity: this.aircraft.state.velocity, health: 100, altitude: this.aircraft.state.altitude, defName: this.aircraft.state.defName }
      : (this.playerState.inBoat ? { velocity: this.boat.state.velocity, health: 100, defName: 'MARINA SPEEDBOAT' } : this.carState);
    if (this.playerState.inVehicle) {
      this.carState.boost = this.vehicle.getBoost();
      this.carState.boosting = this.vehicle.isBoosting();
      this.carState.gear = this.vehicle.getGear();
      this.carState.rpm = this.vehicle.getRPM();
      this.carState.drift = this.vehicle.getDrift();
      this.carState.maxSpeed = this.vehicle.getMaxSpeed();
    }
    this.playerState.wanted = wantedSystem.getLevel();
    let activityHud = !this.mission.isActive() ? this.activitySystem?.getHudState() : null;
    if (!this.mission.isActive() && !activityHud && this.pinkSlipSystem?.activeDuel) {
      const d = this.pinkSlipSystem.activeDuel;
      const hs = this.pinkSlipSystem.getHudState();
      activityHud = {
        ...hs,
        progress: d.gateIndex / Math.max(1, d.waypoints.length),
        timeLeft: d.timeLeft,
        countLabel: `PINK-SLIP DUEL · ${Math.ceil(d.timeLeft)} SEC LEFT`,
      };
    } else if (!this.mission.isActive() && !activityHud && this.coastGuardSystem?.activeMission) {
      const m = this.coastGuardSystem.activeMission;
      const hs = this.coastGuardSystem.getHudState();
      activityHud = {
        ...hs,
        progress: m.phase === 'hoist' ? (m.hoistPct / 100) * 0.6 : 0.78,
        timeLeft: m.timeLeft,
        countLabel: `RESCUE · ${Math.ceil(m.timeLeft)} SEC LEFT`,
      };
    }
    this.hud.update(this.playerState, activeState, this.mission, this.districtFor(this.getFocusPosition()), weaponName, activityHud);
    this.hud.setWanted(this.playerState.wanted);
    const wantedHud = wantedSystem.getHudSummary();
    if (wantedHud && wantedHud.active) {
      this.hud.setLawStatus(wantedHud);
    } else if (this.trafficLaw) {
      this.hud.setLawStatus(this.trafficLaw.getHudLabel());
    }
    const activeYaw = this.playerState.inPlane
      ? (this.aircraft?.state?.yaw || 0)
      : (this.playerState.inBoat
        ? (this.boat?.state?.yaw || 0)
        : (this.playerState.inVehicle ? (this.carState?.yaw || 0) : (this.cameraController?.yaw || 0)));
    this.hud?.updateHeadingCompass?.(activeYaw);
    if (this.cockpitMode && typeof document !== 'undefined') {
      if (!this._cockpitEls) {
        this._cockpitEls = {
          root: document.getElementById('cockpit-overlay'),
          spd: document.getElementById('cockpit-speed'),
          gear: document.getElementById('cockpit-gear'),
          hdg: document.getElementById('cockpit-heading'),
        };
      }
      const inRide = Boolean(this.playerState?.inVehicle || this.playerState?.inBoat || this.playerState?.inPlane);
      const ce = this._cockpitEls;
      if (ce.root) ce.root.classList.toggle('hidden', !inRide);
      if (inRide) {
        const rawSpd = this.playerState.inPlane
          ? Math.abs(this.aircraft?.state?.velocity || 0)
          : (this.playerState.inBoat ? Math.abs(this.boat?.state?.velocity || 0) : Math.abs(this.carState?.velocity || 0));
        if (ce.spd) ce.spd.textContent = String(Math.round(rawSpd * 3.6));
        if (ce.gear) ce.gear.textContent = this.playerState.inPlane ? 'AIR' : (this.playerState.inBoat ? 'SEA' : (this.ui?.gear?.textContent || 'G1'));
        if (ce.hdg && this.hud?.formatHeadingCardinal) ce.hdg.textContent = this.hud.formatHeadingCardinal(activeYaw);
      }
    } else if (this._cockpitEls?.root && !this._cockpitEls.root.classList.contains('hidden')) {
      this._cockpitEls.root.classList.add('hidden');
    }
  }

  /**
   * Update density scaling for traffic and pedestrians based on time of day and FPS.
   * @param {number} dt - Delta time in seconds
   */
  updateDensity(dt) {
    this.lastDensityUpdate += dt;
    if (this.lastDensityUpdate < 2.0) return;
    this.lastDensityUpdate = 0;

    const hour = (this.gameSeconds / 3600) % 24;
    const isNight = hour < 6 || hour > 20;

    let targetPedestrian = (isNight ? 0.55 : 1.0) * this.userDensityScale;
    let targetTraffic = (isNight ? 0.65 : 1.0) * this.userDensityScale;

    if (this.lastFps > 0 && this.lastFps < 40) {
      targetPedestrian *= 0.55;
      targetTraffic *= 0.65;
    } else if (this.lastFps > 0 && this.lastFps < 50) {
      targetPedestrian *= 0.8;
      targetTraffic *= 0.85;
    }

    this.pedestrianDensity += (targetPedestrian - this.pedestrianDensity) * Math.min(1, dt * 1.5);
    this.trafficDensity += (targetTraffic - this.trafficDensity) * Math.min(1, dt * 1.5);

    const weatherName = this.weather?.getWeather ? this.weather.getWeather() : 'clear';
    if (this.pedestrianAI?.setWeather) this.pedestrianAI.setWeather(weatherName);
    const rainFactor = weatherName === 'storm' ? 0.48 : (weatherName === 'rain' ? 0.72 : 1.0);
    const maxPeds = this.pedestrianAI ? Math.max(18, this.pedestrianAI.getNPCs().length) : 42;
    let pedCount = Math.max(1, Math.min(maxPeds, Math.round(maxPeds * this.pedestrianDensity * rainFactor)));
    if (this.pedestrianAI) {
      const npcs = this.pedestrianAI.getNPCs();
      for (let i = 0; i < npcs.length; i++) {
        if (npcs[i].missionCritical) pedCount = Math.max(pedCount, i + 1);
      }
    }
    if (this.pedestrianBodyMesh) {
      this.pedestrianBodyMesh.count = pedCount;
      this.pedestrianHeadMesh.count = pedCount;
      if (this.pedestrianHatMesh) this.pedestrianHatMesh.count = pedCount;
      if (this.pedestrianUmbrellaMesh) this.pedestrianUmbrellaMesh.count = pedCount;
    }

    let carCount = Math.max(2, Math.round(this.traffic.length * this.trafficDensity));
    for (let i = 0; i < this.traffic.length; i++) {
      if (this.traffic[i].missionCritical) carCount = Math.max(carCount, i + 1);
    }
    if (this.trafficBodyMesh) {
      this.trafficBodyMesh.count = carCount;
      this.trafficCabinMesh.count = carCount;
      this.trafficHeadlightMesh.count = carCount;
      this.trafficTaillightMesh.count = carCount;
    }

    if (this.traffic) {
      for (const t of this.traffic) {
        t.speed = (t.baseSpeed || t.speed) * Math.max(0.45, this.trafficDensity);
      }
    }
  }

  /**
   * Draw the minimap.
   */
  /**
   * Draw the minimap.
   */
  drawMinimap() {
    const def = this.mission.getDefinition();
    const checkpoints = this._minimapCheckpoints;
    checkpoints.length = 0;
    if (def && Array.isArray(def.objectives)) {
      for (let i = 0; i < def.objectives.length; i++) {
        const p = def.objectives[i].position;
        checkpoints.push({ x: p[0], z: p[2] });
      }
    }
    const focus = this.getFocusPosition();
    const vehicles = this._minimapVehicles;
    vehicles.length = 0;
    if (this.playerCar) vehicles.push(this.playerCar.position);
    if (Array.isArray(this.parkedVehicles)) {
      for (let i = 0; i < this.parkedVehicles.length; i++) {
        const pv = this.parkedVehicles[i];
        if (pv?.mesh?.visible) vehicles.push(pv.mesh.position);
      }
    }
    if (Array.isArray(this.traffic)) {
      for (let i = 0; i < this.traffic.length; i++) {
        const tr = this.traffic[i];
        if (!tr.hijacked && tr.position.distanceTo(focus) < 90) vehicles.push(tr.position);
      }
    }
    const peds = this._minimapPeds;
    peds.length = 0;
    if (this.pedestrianAI) {
      const npcs = this.pedestrianAI.getNPCs();
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (!n.dead && n.position.distanceTo(focus) < 65) peds.push(n.position);
      }
    }
    const policeUnits = this._minimapPolice;
    policeUnits.length = 0;
    if (this.police) {
      const units = this.police.getUnits();
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (u.state !== 'idle') policeUnits.push(u.mesh.position);
      }
    }
    this._minimapOpts.discoverables = this.mapSystem?.getDiscoverables?.() || [];
    this._minimapOpts.gpsTarget = this.mapSystem?.getGpsRoute?.() || null;

    const payphonePositions = this._minimapPayphones || (this._minimapPayphones = []);
    payphonePositions.length = 0;
    if (Array.isArray(this.encounterController?.payphones)) {
      for (const b of this.encounterController.payphones) {
        if (b?.posVec && (b.cooldownTimer || 0) <= 0) payphonePositions.push(b.posVec);
      }
    }
    this._minimapOpts.payphonePositions = payphonePositions;

    const vaultPositions = this._minimapVaults || (this._minimapVaults = []);
    vaultPositions.length = 0;
    if (this.empireSystem?.getSummary) {
      for (const f of this.empireSystem.getSummary()) {
        if (f?.owned && f.vaultCash > 0) {
          const def = EMPIRE_FRONTS[f.id];
          if (def?.position) vaultPositions.push({ x: def.position[0], z: def.position[2] });
        }
      }
    }
    this._minimapOpts.vaultPositions = vaultPositions;
    this._minimapOpts.turfAlerts = this.turfWarController ? this.turfWarController.getMinimapAlerts() : [];
    this._minimapOpts.sprayBays = PAY_N_SPRAY_BAYS;
    this._minimapOpts.speedTraps = SPEED_RADAR_TRAPS;
    this._minimapOpts.eventPos = this.streetEventSystem?.getWaypoint?.()?.position || null;
    this._minimapOpts.heistPos = this.vaultHeistSystem?.getWaypoint?.()?.position || VAULT_HEIST_ANCHOR;
    this._minimapOpts.boostPads = NITRO_BOOST_PADS;
    this._minimapOpts.juiceKiosks = JUICE_KIOSKS;
    this._minimapOpts.carWashBays = CAR_WASH_BAYS;
    this._minimapOpts.lighthousePos = { x: -158, z: -56 };
    this._minimapOpts.cassettes = this.cassetteHunt?.getRemainingPins?.() || [];
    this._minimapOpts.convoyPos = this.bountyConvoy?.getWaypoint?.() || null;
    this._minimapOpts.airSeaStarts = AIR_SEA_RACE_DEFS.map((r) => ({
      x: r.kind === 'air' ? 96 : -148,
      z: r.kind === 'air' ? 92 : 22,
    }));
    this._minimapOpts.dayFactor = this.dayNight?.dayFactor ?? 0.5;
    this._minimapOpts.gpsRoutePoints = this.mapSystem?.getGpsWaypoints?.() || null;

    if (typeof this.minimap.updateDynamicZoom === 'function') {
      const spd = this.playerState.inVehicle
        ? Math.abs(this.carState.velocity || 0)
        : Math.hypot(this.playerState.velocity?.x || 0, this.playerState.velocity?.z || 0);
      this.minimap.updateDynamicZoom(0.05, spd, this.playerState.inVehicle);
    }

    this.minimap.draw(
      this.worldBuilder.getBuildingCollision(),
      this.mission,
      this.mission.getContact().position,
      checkpoints,
      this.policeCar.position,
      wantedSystem.isActive(),
      focus,
      this.playerState.inVehicle ? this.carState.yaw : this.playerState.yaw,
      this.playerState.inVehicle,
      this._minimapOpts
    );
  }

  /**
   * Update world streaming and lighting systems.
   * @param {number} dt - Delta time in seconds
   */
  updateStreamingAndLights(dt) {
    const focus = this.getFocusPosition();
    // Chunk streaming / LOD based on player position
    if (this.streamer && !(this.interiorManager && this.interiorManager.isInside())) {
      this.streamer.setPlayerPosition(focus.x, focus.z);
      // Persist mission contact & player vehicle into off-chunk store only when outside the active AI ring,
      // and reconcile deterministically when returning into range.
      const store = this.streamer.offChunkStore;
      if (store && this.playerCar) {
        const carInRing = this.streamer.isAiActiveAt(this.playerCar.position.x, this.playerCar.position.z);
        if (!carInRing) {
          store.setRecord('playerCar', {
            kind: 'vehicle',
            x: this.playerCar.position.x,
            y: this.playerCar.position.y,
            z: this.playerCar.position.z,
            yaw: this.carState.yaw,
            health: this.carState.health,
          });
        } else if (store.hasRecord('playerCar')) {
          const rec = store.getRecord('playerCar');
          if (rec && !this.playerState.inVehicle) {
            this.playerCar.position.set(rec.x, rec.y || 0, rec.z);
            this.carState.yaw = rec.yaw ?? this.carState.yaw;
            this.carState.health = rec.health ?? this.carState.health;
          }
          store.removeRecord('playerCar');
        }
      }
      if (store && this.mission && this.mission.getContact()) {
        const c = this.mission.getContact();
        const contactInRing = this.streamer.isAiActiveAt(c.position.x, c.position.z);
        if (!contactInRing) {
          store.setRecord('missionContact', {
            kind: 'mission-contact',
            x: c.position.x,
            y: c.position.y || 0,
            z: c.position.z,
            active: this.mission.isActive(),
          });
        } else if (store.hasRecord('missionContact')) {
          const rec = store.getRecord('missionContact');
          if (rec) {
            c.position.set(rec.x, rec.y || 0, rec.z);
          }
          store.removeRecord('missionContact');
        }
      }
    }

    // Streetlight intensity pooling: only light the 6 nearest streetlights to the player for GPU perf
    const day = this.day !== undefined ? this.day : 0.5;
    const nightIntensity = 1 - day;
    const streetLights = this.worldBuilder.getStreetlightLights();
    if (streetLights && streetLights.length) {
      const targetIntensity = nightIntensity * 1.65;
      const topLights = this._nearestLights;
      const topD2 = this._nearestLightD2;
      for (let k = 0; k < 6; k++) {
        topLights[k] = null;
        topD2[k] = 3600;
      }
      for (let i = 0; i < streetLights.length; i++) {
        const l = streetLights[i];
        const dx = l.position.x - focus.x;
        const dz = l.position.z - focus.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= topD2[5]) continue;
        let slot = 5;
        while (slot > 0 && d2 < topD2[slot - 1]) {
          topD2[slot] = topD2[slot - 1];
          topLights[slot] = topLights[slot - 1];
          slot--;
        }
        topD2[slot] = d2;
        topLights[slot] = l;
      }
      const rate = Math.min(dt * 4, 1);
      for (let i = 0; i < streetLights.length; i++) {
        const light = streetLights[i];
        const isNearest = light === topLights[0] || light === topLights[1] || light === topLights[2]
          || light === topLights[3] || light === topLights[4] || light === topLights[5];
        const goal = isNearest ? targetIntensity : 0;
        light.distance = 22;
        light.intensity = light.intensity + (goal - light.intensity) * rate;
      }
    }

    // Traffic light state updates
    if (this.junctions.length) {
      updateJunctionLights(this.junctions, dt);
    }
  }

  /**
   * Update performance metrics and auto-adjust graphics quality.
   * @param {number} dt - Delta time in seconds
   */
  updatePerformance(dt) {
    this.fpsFrames++;
    this.fpsElapsed += dt;
    if (this.fpsElapsed >= 0.5) {
      this.lastFps = Math.round(this.fpsFrames / this.fpsElapsed);
      this.fpsFrames = 0;
      this.fpsElapsed = 0;

      const stats = this.renderer.telemetry.getPercentiles();
      if (this.ui.fps) {
        this.ui.fps.textContent = `FPS ${this.lastFps} | p50 ${stats.medianMs}ms · p95 ${stats.p95Ms}ms · p99 ${stats.p99Ms}ms`;
      }
      if (this.settings && this.settings.isVisible && this.settings.isVisible()) {
        this.settings.updateTelemetrySummary();
      }

      const preset = this.settings && this.settings.settings ? this.settings.settings.qualityPreset : 'auto';
      if (this.running && preset === 'auto') {
        this.renderer.updateAdaptiveResolution(true);
      }
      if (this.running && preset === 'auto' && stats.samples >= 30) {
        if (stats.p95Ms > 24.0) {
          this.lowFpsTime += 0.5;
          this.highFpsTime = 0;
        } else if (stats.p95Ms < 14.0) {
          this.highFpsTime += 0.5;
          this.lowFpsTime = 0;
        } else {
          this.lowFpsTime = Math.max(0, this.lowFpsTime - 0.5);
          this.highFpsTime = Math.max(0, this.highFpsTime - 0.5);
        }

        if (this.lowFpsTime > 2.5 && this.renderer.renderScale > 0.65) {
          this.renderer.setRenderScale(this.renderer.renderScale - 0.1);
          this.lowFpsTime = 0;
        } else if (this.highFpsTime > 8.0 && this.renderer.renderScale < 1.0) {
          this.renderer.setRenderScale(this.renderer.renderScale + 0.05);
          this.highFpsTime = 0;
        }
      }
    }
  }

  /**
   * Main animation loop. Runs the fixed-timestep simulation and renders each frame.
   * @param {number} timeMs - Current time in milliseconds
   */
  /**
   * Main animation loop. Runs the fixed-timestep simulation and renders each frame.
   * @param {number} timeMs - Current time in milliseconds
   */
  animate(timeMs) {
    if (import.meta.env.DEV && this._stats) this._stats.begin();
    try {
      const now = timeMs / 1000;
      const dt = this.lastTime === 0 ? 0 : Math.min(.05, Math.max(.001, now - this.lastTime));
      this.lastTime = now;
      if (!this.paused) this.totalTime += dt;
      const modalOpen = Boolean(
        this.mapSystem?.isVisible?.()
        || this.settings?.isVisible?.()
        || this.miniGameSystem?.isActive?.()
        || this.careerCloudController?.isOpen?.()
        || this.photoModeController?.active
        || this.photoModeController?.isOpen?.()
        || (this.ui.phoneScreen && !this.ui.phoneScreen.classList.contains('hidden'))
        || !this.ui.complete.classList.contains('hidden')
        || (this.ui.shopScreen && !this.ui.shopScreen.classList.contains('hidden'))
        || (this.ui.safehouseTerminalScreen && !this.ui.safehouseTerminalScreen.classList.contains('hidden'))
        || (this.ui.activitiesScreen && !this.ui.activitiesScreen.classList.contains('hidden'))
        || (this.ui.missionBriefScreen && !this.ui.missionBriefScreen.classList.contains('hidden')),
      );
      if (this.input && typeof this.input.setGameActive === 'function') {
        this.input.setGameActive(this.running && !this.paused && !modalOpen);
      }
      this._gpPollOpts.menuOpen = !this.running || this.paused || modalOpen;
      const gp = this.focusManager
        ? this.focusManager.pollGamepad(dt, this._gpPollOpts)
        : null;
      if (this.weaponWheel) {
        this.weaponWheel.update(dt, gp);
      }
      // Mouse wheel: cycle weapon wheel slices when open; cycle minimap zoom when closed
      const wheelDelta = this.input ? this.input.consumeWheelDelta() : 0;
      if (wheelDelta !== 0) {
        if (this.weaponWheel?.isOpen?.()) {
          const dir = wheelDelta > 0 ? 1 : -1;
          this.weaponWheel.highlightOffset(dir);
        } else if (this.running && !this.paused && !modalOpen && this.minimap?.cycleZoom) {
          const z = this.minimap.cycleZoom();
          this.hud?.toast?.(`MINIMAP ZOOM · ${z.toFixed(1)}×`);
        }
      }
      let simScale = this.stuntLoopController.getSimScale(dt, this.timeScale || 1.0);
      if (this.combat && this.combat.hitstopTimer > 0) {
        this.combat.hitstopTimer = Math.max(0, this.combat.hitstopTimer - dt);
        simScale = 0.04;
      }
      const simDt = dt * simScale;
      if (this.touchControls) {
        const dlgEl = this.ui.dialogueBox || (typeof document !== 'undefined' ? document.getElementById('dialogue-box') : null);
        const dialogueOpen = Boolean(
          this.dialogue?.isActive?.()
          || (dlgEl && !dlgEl.classList.contains('hidden')),
        );
        const touchAllowed = this.running && !this.paused && !modalOpen && !dialogueOpen && !this.weaponWheel?.isOpen?.();
        if (!touchAllowed && this.touchControls.mode !== 'hidden-in-modal') {
          this.touchControls.clear();
        }
        this.touchControls.refreshVisibility(touchAllowed);
      }
      if (this.subtitleOverlay && !this.paused) {
        this.subtitleOverlay.update(dt);
      }
      if (this.running && !this.paused && !modalOpen) {
        if (gp) {
          if (gp.vehicle) this.toggleVehicle();
          if (gp.interact) this.interact();
          if (gp.attack && this.combat && !this.weaponWheel?.isOpen?.()) this.combat.attemptAttack();
          if (this.cameraController) {
            const gpMelee = !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane
              && this.combat?.getWeapon?.().type === 'melee';
            if (gpMelee) {
              this.combat.setGuard(Boolean(gp.aim));
              this.cameraController.setAiming(false);
            } else {
              this.cameraController.setAiming(gp.aim);
            }
            if (!this.weaponWheel?.isOpen?.()) {
              if (Math.abs(gp.lookX) > 0.01) this.input.cameraYaw -= gp.lookX * dt * 2.4;
              if (Math.abs(gp.lookY) > 0.01) this.input.cameraPitch = clamp(this.input.cameraPitch + gp.lookY * dt * 1.4, -0.05, 0.58);
            }
          }
        }
        if (this.touchControls) {
          const tc = this.touchControls;
          const mode = this.playerState.inPlane
            ? 'plane'
            : (this.playerState.inBoat
              ? 'boat'
              : (this.playerState.inVehicle
                ? 'vehicle'
                : (this.playerState.swimming ? 'swimming' : 'on-foot')));
          const onFoot = mode === 'on-foot';
          const swimming = mode === 'swimming';
          if (tc.mode !== mode) tc.setMode(mode);
          const touchLook = tc.consumeLookDelta();
          if (touchLook && (touchLook.dx !== 0 || touchLook.dy !== 0)) {
            this.input.mouseIdleTime = 0;
            this.input.cameraYaw += this.cameraSettings.yawDelta(touchLook.dx, onFoot && tc.pressed.aim);
            this.input.cameraPitch = clamp(this.input.cameraPitch + this.cameraSettings.pitchDelta(touchLook.dy, onFoot && tc.pressed.aim), -0.05, 0.58);
          }
          // Hold actions per context (never zoom camera when braking a vehicle/boat/plane!)
          if (onFoot) {
            if (tc.pressed.attack && this.combat && !this.weaponWheel?.isOpen?.()) this.combat.attemptAttack();
            if (this.combat?.getWeapon?.().type === 'melee') {
              this.combat.setGuard(Boolean(tc.pressed.aim));
              this.cameraController?.setAiming?.(false);
            } else if (this.cameraController) {
              this.cameraController.setAiming(Boolean(tc.pressed.aim));
            }
          }
          // Contextual visibility & cooldown rings
          const focusPos = this.getFocusPosition?.();
          const nearVeh = Boolean(onFoot && this.nearestEnterableVehicle?.());
          const nearDock = Boolean(swimming && focusPos && this.character?.findDockClimbTarget?.(focusPos));
          const ammoRec = onFoot && this.combat?.getAmmoRecord ? this.combat.getAmmoRecord(this.combat.getWeaponId?.()) : null;
          const canReload = Boolean(ammoRec && ammoRec.reserve > 0 && ammoRec.mag < (this.combat?.getWeapon?.().magSize || ammoRec.mag + 1));
          const promptVisible = Boolean(this.ui.prompt && !this.ui.prompt.classList.contains('hidden'));
          tc.setContextualVisibility?.({
            nearVehicle: nearVeh || (swimming && Boolean(this.nearestEnterableVehicle?.())),
            nearInteractable: onFoot && promptVisible && !nearVeh,
            canReload,
            nearDock,
          });
          tc.setCooldowns?.({
            dodge: this.character?.dodgeCooldown ? Math.min(1, this.character.dodgeCooldown / 0.8) : 0,
            parry: this.combat?.parryCooldown ? Math.min(1, this.combat.parryCooldown / 0.6) : 0,
            boost: this.playerState.inVehicle && this.carState ? Math.max(0, 1 - (this.carState.boost ?? 100) / 100) : 0,
          });
          // One-shot actions
          const just = (a) => tc.isJustPressed(a);
          if (just('dodge') && onFoot) this._touchDodgeHold = 0.35;
          if (just('jump') && (onFoot || swimming)) this._touchJumpHold = 0.35;
          if (just('view') && (this.playerState.inVehicle || this.playerState.inBoat || this.playerState.inPlane)) this.toggleCockpitView?.();
          if (just('vehicle')) {
            if (this.playerState.inPlane) {
              const alt = this.aircraftController?.state?.altitude ?? this.carState?.altitude ?? 0;
              const check = tc.confirmPlaneBailout ? tc.confirmPlaneBailout(alt) : { confirmed: true };
              if (check.confirmed) this.toggleVehicle();
              else this.hud?.toast?.('TAP EXIT AGAIN TO BAIL OUT');
            } else {
              this.toggleVehicle();
            }
          }
          if (just('interact')) {
            if (this.playerState.inVehicle || this.playerState.inBoat || this.playerState.inPlane) this.cycleRadioStation();
            else this.interact();
          }
          if (just('horn') && this.playerState.inVehicle) {
            const activeCarId = this.playerCar?.userData?.defId || this.economy?.getActiveVehicleId?.() || 'vehicle.coupe';
            const hornTone = this.economy?.getVehicleStyle?.(activeCarId)?.hornTone || 'stock';
            audio.playHorn(hornTone);
            this._hornFlashTimer = 0.28;
            if (this.pedestrianAI?.triggerPanic) {
              this.pedestrianAI.triggerPanic(this.playerCar.position, { radius: 11, duration: 2.5, cause: 'horn' });
            }
          }
          if (just('lights') && (this.playerState.inVehicle || this.playerState.inPlane)) {
            this.toggleRoofAndLights?.();
          }
          if (just('cover')) {
            if (this.playerState.inVehicle || this.playerState.inBoat) {
              const activeCarId = this.playerCar?.userData?.defId || this.economy?.getActiveVehicleId?.() || 'vehicle.coupe';
              const hornTone = this.economy?.getVehicleStyle?.(activeCarId)?.hornTone || 'stock';
              audio.playHorn(hornTone);
              this._hornFlashTimer = 0.28;
              if (this.pedestrianAI) this.pedestrianAI.triggerPanic(this.playerCar.position, { radius: 11, duration: 2.5, cause: 'horn' });
            } else if (this.combat) {
              this.combat.toggleCover();
            }
          }
          if (just('cover-long')) {
            if (this.playerState.inVehicle || this.playerState.inBoat || this.playerState.inPlane) {
              this.toggleRoofAndLights?.();
            } else if (onFoot && this.character?.toggleProne) {
              this.character.toggleProne();
            }
          }
          if (just('map') && this.mapSystem) {
            this.mapSystem.isVisible() ? this.mapSystem.hide() : this.mapSystem.show();
          }
          if (just('phone') && this.running && !this.miniGameSystem?.isActive?.()) {
            if (this.ui.phoneScreen && !this.ui.phoneScreen.classList.contains('hidden')) this.closePhone();
            else this.openPhone();
          }
          if (just('pause') && this.running) {
            if (this.paused) this.resumeGame();
            else this.enterPause();
          }
          if (just('reload') && this.combat) this.combat.reload();
          if (just('view') && onFoot) {
            this.cameraController?.swapShoulder?.();
          }
          if (just('radio') && this.running) this.cycleRadioStation();
          if (just('career') && this.running && !this.photoModeController?.active) {
            this.careerCloudController?.toggle?.('style');
          }
          if (just('nav-lights') && this.playerState.inPlane) {
            this.headlightsManual = this.headlightsManual === null ? !(this.day < 0.45) : !this.headlightsManual;
            this.hud.toast(`NAV LIGHTS · ${this.headlightsManual ? 'ON' : 'OFF'}`);
          }
          tc.consumeJustPressed();
          this._touchDodgeHold = Math.max(0, this._touchDodgeHold - dt);
          this._touchJumpHold = Math.max(0, this._touchJumpHold - dt);
        }

        const { dt: fixedDt, steps } = this.timer.tick(timeMs);
        const stepDt = fixedDt * simScale;
        const wetness = this.weather ? this.weather.getWetness() : 0;
        for (let s = 0; s < steps; s++) {
          this.input.update(stepDt);
          const kLookYaw = this.input.cameraLookYawAxis?.() || 0;
          if (kLookYaw !== 0 && !modalOpen && !this.weaponWheel?.isOpen?.()) {
            this.input.cameraYaw -= kLookYaw * stepDt * 2.1;
            this.input.mouseIdleTime = 0;
          }
          this._updateEntrySequence(stepDt);
          this._updateExitSequence(stepDt);
          // Merge direct keyboard input + touch/gamepad virtual axes cleanly (zero alloc)
          const tx = this.touchControls ? (this.touchControls.getSteer ? this.touchControls.getSteer() : this.touchControls.axis.x) : 0;
          const ty = this.touchControls ? this.touchControls.axis.y : 0;
          const gx = gp ? gp.moveX : 0;
          const gy = gp ? gp.moveY : 0;
          const nextVirtual = this._nextVirtual;
          const tcPressed = this.touchControls?.pressed;
          const sprintHeld = Boolean(this.touchControls?.isSprintHeld?.() ?? tcPressed?.sprint);
          const inPlane = this.playerState.inPlane;
          const inVehicle = this.playerState.inVehicle || this.playerState.inBoat;
          const swimming = Boolean(!inPlane && !inVehicle && this.playerState.swimming);
          const onFoot = !inPlane && !inVehicle && !swimming;
          const planeThr = inPlane && this.touchControls?.getPlaneThrottle ? this.touchControls.getPlaneThrottle() : 0;
          nextVirtual.KeyW = ty < -0.25 || gy < -0.25 || (gp ? gp.throttle > 0.2 : false) || (inPlane && (ty < -0.25 || planeThr > 0.2)) || (inVehicle && tcPressed?.attack);
          nextVirtual.KeyS = ty > 0.25 || gy > 0.25 || (gp ? gp.brake > 0.2 : false) || (inPlane && (ty > 0.25 || planeThr < -0.2)) || (inVehicle && tcPressed?.aim);
          nextVirtual.KeyA = tx < -0.25 || gx < -0.25 || (inPlane && tx < -0.25);
          nextVirtual.KeyD = tx > 0.25 || gx > 0.25 || (inPlane && tx > 0.25);
          nextVirtual.ShiftLeft = Boolean(gp?.sprint) || Boolean(tcPressed?.boost) || (inPlane && (tcPressed?.attack || planeThr > 0.5)) || ((onFoot || swimming) && sprintHeld);
          nextVirtual.Space = Boolean(gp?.jump && !this.playerState.inVehicle) || (inVehicle && sprintHeld) || (inPlane && sprintHeld) || Boolean(this._touchJumpHold > 0) || Boolean(swimming && tcPressed?.jump);
          nextVirtual.ControlLeft = ((onFoot) && (this._touchDodgeHold > 0 || Boolean(tcPressed?.dodge))) || (inPlane && tcPressed?.aim);
          nextVirtual.KeyZ = Boolean(swimming && tcPressed?.dive);
          nextVirtual.KeyQ = inPlane ? (tx < -0.25 || Boolean(this.touchControls?.isPressed?.('rudder-left'))) : false;
          nextVirtual.KeyE = inPlane ? (tx > 0.25 || Boolean(this.touchControls?.isPressed?.('rudder-right'))) : false;
          for (let vi = 0; vi < VIRTUAL_KEY_LIST.length; vi++) {
            const k = VIRTUAL_KEY_LIST[vi];
            if (nextVirtual[k]) {
              this.input.keys[k] = true;
              this._virtualKeys[k] = true;
            } else if (this._virtualKeys[k]) {
              this.input.keys[k] = Boolean(this._keys[k]);
              this._virtualKeys[k] = false;
            }
          }
          for (const key in this._keys) {
            if (this._keys[key]) this.input.keys[key] = true;
          }
          if (!this.playerState.inBoat && !this.playerState.inPlane) {
            this.character.setWetness(wetness);
            this.character.update(stepDt, this.input, this.input.cameraYaw);
            if (this.playerState.lastLanding) {
              const land = this.playerState.lastLanding;
              if (this.particles) {
                const col = land.isWater ? 0xb8f3ff : 0xdbe6ee;
                for (let p = 0; p < 5; p++) {
                  const a = (p / 5) * Math.PI * 2;
                  this.particles.emit(
                    land.x + Math.cos(a) * 0.25,
                    land.y + 0.08,
                    land.z + Math.sin(a) * 0.25,
                    Math.cos(a) * 1.4,
                    0.6 + Math.random() * 0.4,
                    Math.sin(a) * 1.4,
                    { color: col, scale: 0.34, grow: 1.5, life: 0.35 },
                  );
                }
              }
              if (land.speed > 5.5) audio.playImpact();
              if (land.speed > 11 && this.cameraController) {
                this.cameraController.addShake(Math.min(0.28, land.speed * 0.018), 0.18);
              }
            }
            if (this.playerState.justRecovered) {
              this._flashInteriorFade();
              this.hud.toast('RECOVERED TO SAFE GROUND');
            }
            if (this.character && !this.character.grounded && this.combat?.isAttacking && this.combat.getWeapon().type === 'melee') {
              this.combat.interruptAttack({ cancelReload: false });
            }
            if (this.characterAnimator) {
              const speed = Math.hypot(this.playerState.velocity.x, this.playerState.velocity.z);
              const grounded = this.character ? this.character.grounded : true;
              const crouch = this.character ? Boolean(this.character.state.crouch) : false;
              const jump = !grounded && (this.character ? this.character.verticalVel > 0 : false);
              const aim = this.characterAnimator.aimLayerSupported
                && !this.playerState.inVehicle
                && !this.playerState.inBoat
                && !this.playerState.inPlane
                && Boolean(this.cameraController && this.cameraController.aiming);
              this.input.moveAxes(this._moveAxesScratch);
              const sprintHeld = this.input.sprintHeld() && this.character && this.character.state.stamina !== undefined && this.character.state.stamina > 0 && speed > 0.35;
              const swimming = Boolean(this.playerState.swimming);
              this._charAnimOpts.prone = Boolean(this.playerState.prone);
              this._charAnimOpts.stumble = Number(this.playerState.stumble || 0);
              this._charAnimOpts.turnRate = Number(this.playerState.turnRate || 0);
              this._charAnimOpts.sliding = Boolean(this.playerState.sliding);
              this._charAnimOpts.traversalType = this.playerState.traversalType || null;
              this._charAnimOpts.cover = Boolean(this.playerState.inCover);
              this._charAnimOpts.peeking = Boolean(this.playerState.peeking);
              this._charAnimOpts.peekSide = Number(this.playerState.peekSide || 0);
              this._charAnimOpts.aimPitch = this.input.cameraPitch || 0;
              this._charAnimOpts.strafeX = this._moveAxesScratch.right || 0;
              this._charAnimOpts.strafeZ = this._moveAxesScratch.forward || 0;
              this._charAnimOpts.swimming = swimming;
              this._charAnimOpts.swimSprint = swimming && sprintHeld;
              this._charAnimOpts.diving = swimming && Boolean(this.input.down?.('KeyZ'));
              this._charAnimOpts.inBoat = Boolean(this.playerState.inBoat);
              this._charAnimOpts.inAircraft = Boolean(this.playerState.inPlane);
              this._charAnimOpts.steerInput = this._moveAxesScratch.right || 0;
              this._charAnimOpts.yokePitch = this._moveAxesScratch.forward || 0;
              this._charAnimOpts.moveYaw = speed > 0.6 ? Math.atan2(this.playerState.velocity.x, this.playerState.velocity.z) : NaN;
              this._charAnimOpts.slopeAngleDeg = Number(this.playerState.slopeAngleDeg || 0);
              this._charAnimOpts.landingSpeed = this.playerState.lastLanding?.speed || 0;
              this._charAnimOpts.weaponId = this.combat?.weaponId || this.player?.userData?.equippedWeaponId || '';
              this.characterAnimator.update(
                stepDt,
                speed,
                sprintHeld,
                grounded,
                crouch,
                jump,
                aim,
                this.playerState.inVehicle || this.playerState.inBoat || this.playerState.inPlane,
                this._charAnimOpts,
              );
              if (this.player && !this.playerState.inVehicle) {
                updateHumanoidWetness(this.player, stepDt, wetness > 0.2, swimming);
                applySpringSway(this.player, stepDt, speed);
              }
              // Drive 5-surface footsteps, dust puffs, and water splashes directly from frame-accurate animation events.
              const animEvents = this.characterAnimator.drainEvents();
              if (!this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane && grounded && !swimming && speed > 0.35) {
                for (let ei = 0; ei < animEvents.length; ei++) {
                  const ev = animEvents[ei];
                  if (ev.marker !== 'footPlantL' && ev.marker !== 'footPlantR') continue;
                  this._prevFootPlantSide = ev.marker === 'footPlantL' ? 'left' : 'right';
                  const inside = Boolean(this.interiorManager?.isInside?.());
                  const surf = this.worldBuilder.getFootstepSurfaceAt(this.player.position.x, this.player.position.z, inside);
                  if (this.audioManager) {
                    this.audioManager.playFootstep(surf, this.player.position, clamp(speed / 9, 0.25, 1.0));
                  }
                  if (this.particles) {
                    const footColor =
                      surf === 'water' ? 0x9fd6ff :
                      surf === 'wet'   ? 0x7aa8c4 :
                      surf === 'ice'   ? 0xd9e6ff :
                      surf === 'dirt'  ? 0x8a6b4c :
                      surf === 'grass' ? 0x6fa352 :
                      surf === 'concrete' || surf === 'pavement' ? 0x9aa7b2 :
                      0xcfd6e0;
                    const sx = (this.player.position.x || 0) + (Math.random() - 0.5) * 0.3;
                    const sz = (this.player.position.z || 0) + (Math.random() - 0.5) * 0.3;
                    for (let p = 0; p < 4; p++) {
                      const a = (Math.random() - 0.5) * Math.PI;
                      this.particles.emit(sx, this.player.position.y + 0.05, sz, Math.cos(a) * 0.9, 0.45, Math.sin(a) * 0.9, { color: footColor, scale: 0.28, grow: 1.3, life: 0.32 });
                    }
                  }
                }
              } else {
                this._prevFootPlantSide = null;
              }
            }
          if (this.vehicle) {
            this.vehicle._extraGripMult = Number.isFinite(this._wetGripMult) ? this._wetGripMult : 1.0;
          }
          this.vehicle.update(stepDt, this.input, wetness);
        }
        this.boat.update(stepDt, this.input, this.totalTime);
        if (this.aircraft) this.aircraft.update(stepDt, this.input);
        if (this.physics) this.physics.step(stepDt);
        if (this.worldBuilder && this.worldBuilder.updateDoors) this.worldBuilder.updateDoors(stepDt);
        if (this.interiorManager) this.interiorManager.update(stepDt);
      }
      if (this.playerState.inVehicle && this.carState.waterDamaged) {
        this.vehicle.takeDamage(35);
        this.vehicle.setEngine(false);
        this.carState.waterDamaged = false;
        if (this.particles) this.particles.emitSparks(this.playerCar.position);
        const dropZ = clamp(this.playerCar.position.z, -90, 90);
        this.playerState.inVehicle = false;
        this.playerCar.userData.playerInCar = false;
        this.player.position.set(this.playerCar.position.x + 2.2, -0.35, dropZ);
        this.player.visible = true;
        this.cameraController.setInVehicle(false);
        this.playerCar.position.set(-96, 0, dropZ);
        this.playerCar.rotation.set(0, 0, 0);
        this.vehicle.velVec.set(0, 0, 0);
        this.carState.velocity = 0;
        this.hud.toast('VEHICLE FLOODED · TOWED TO MARINA CRESCENT');
      }
      if (this.playerState.inVehicle && this.carState.health <= 0) {
        this.vehicle.setEngine(false);
        if (this.particles) this.particles.emitSparks(this.playerCar.position);
        const defId = this.playerCar.userData.defId || 'vehicle.coupe';
        if (this.economy.ownsVehicle(defId)) {
          this.economy.impoundVehicle(defId);
        }
        this.toggleVehicle();
        this.hud.toast(`VEHICLE WRECKED · RELEASE IMPOUND ($${IMPOUND_RELEASE_FEE}) OR REPAIR AT GARAGE`);
      }
      if (this.carState.lastImpact) {
        const imp = this.carState.lastImpact;
        this.carState.lastImpact = 0;
        this._lastCollisionImpact = Math.max(this._lastCollisionImpact || 0, imp);
        eventBus.emit('vehicle:collision', {
          impact: imp,
          vehicleId: this.playerCar?.userData?.defId || 'vehicle.coupe',
        });
        if (this.particles) this.particles.emitSparks(this.playerCar.position);
        if (this.cameraController) this.cameraController.addShake(Math.min(0.42, imp * 0.025), 0.22);
      }
      this.updateRegatta(dt);
      this.updateSkyRings(dt);
      // Engine & vehicle audio routed via vehicleBus + pooled damage/tire particles
      if (this.playerState.inPlane) {
        audio.setEngine(this.aircraft.state.velocity, true, Math.min(1, 0.25 + this.aircraft.state.velocity / 55), 1.35);
        audio.setSiren(false);
        audio.setTireScreech(false);
        if (this.trailEffects && this.planeMesh && Math.abs(this.aircraft?.state?.velocity || 0) > 16) {
          this.trailEffects.emitWingContrail(this.planeMesh.position, this.aircraft.state.yaw || 0);
        }
      } else if (this.playerState.inVehicle) {
        if ((this.carState._punctureTimer || 0) > 0) {
          this.carState._punctureTimer = Math.max(0, this.carState._punctureTimer - simDt);
          const maxPuncSpeed = 14.5;
          if (Math.abs(this.carState.velocity) > maxPuncSpeed) {
            this.carState.velocity = Math.sign(this.carState.velocity) * (Math.abs(this.carState.velocity) - simDt * 9);
          }
          if (this.carState._punctureTimer === 0) {
            this.hud?.toast?.('TIRE PATCHED · FULL GRIP RESTORED');
          }
        }
        const spdKmh = Math.abs(this.carState.velocity) * 3.6;
        if (this.careerStats && spdKmh > (this.careerStats.topSpeedKmh || 0)) {
          this.careerStats.topSpeedKmh = Math.round(spdKmh);
        }
        audio.setEngine(this.carState.velocity, true, this.carState.rpm, this.vehicle.def.pitchScale || 1.0);
        audio.updateSiren(dt);
        const slipping = Math.abs(this.carState.velocity) > 7 && ((this.carState.slipAngleDeg || 0) > 14 || this.input.handbrakeHeld() || Math.abs(this.carState.steer) > 0.55);
        if (slipping && this.careerStats) {
          this.careerStats.totalDriftMeters = (this.careerStats.totalDriftMeters || 0) + Math.abs(this.carState.velocity) * simDt * 0.45;
        }
        if (slipping && this.trailEffects && this.playerCar) {
          const hotTint = (this._driftComboMult || 1) >= 2 ? 0xff4fa3 : null;
          this.trailEffects.emitDriftSkid(this.playerCar.position, this.carState.yaw || 0, hotTint);
        }
        if (this.carState.boosting && this.trailEffects && this.playerCar && Math.abs(this.carState.velocity || 0) > 6) {
          this.trailEffects.emitNitroFlame(this.playerCar.position, this.carState.yaw || 0);
        }
        audio.setTireScreech(slipping, Math.min(1.4, (this.carState.slipAngleDeg || 16) / 28));
        if (slipping && Math.random() < 0.7) {
          if (this.particles) this.particles.emitTireSmoke(this.playerCar.position, this.carState.yaw);
          if (this.combat?.bulletDecals?.addSkidSegment) {
            this.combat.bulletDecals.addSkidSegment(this.playerCar.position.x, this.playerCar.position.y, this.playerCar.position.z, this.carState.yaw, 1.0);
          }
        }
        if (this.particles && wetness > 0.25 && Math.abs(this.carState.velocity) > 8 && Math.random() < 0.65) {
          this.particles.emitWheelSpray(this.playerCar.position, this.carState.yaw, wetness);
        }
        if (this.particles && this.carState.emittingSmoke && Math.random() < 0.55) {
          this.particles.emitEngineSmoke(this.playerCar.position, this.carState.yaw, this.carState.health <= 20);
        }
        if (this.particles && this.carState.emittingFire && Math.random() < 0.7) {
          this.particles.emitVehicleFire(this.playerCar.position, this.carState.yaw);
        }
        const flameActive = Boolean(this.carState.boosting) || this._nitroFlameTimer > 0;
        if (this.particles && flameActive && Math.random() < 0.9) {
          const yaw = this.carState.yaw;
          const backX = -Math.sin(yaw) * 2.1;
          const backZ = -Math.cos(yaw) * 2.1;
          const sideX = Math.cos(yaw) * 0.55;
          const sideZ = -Math.sin(yaw) * 0.55;
          const p = this.playerCar.position;
          this.particles.emit(p.x + backX - sideX, 0.35, p.z + backZ - sideZ, (Math.random() - 0.5) * 0.9, 0.18, (Math.random() - 0.5) * 0.9, { color: 0x00f0ff, scale: 0.36, grow: 1.5, life: 0.24 });
          this.particles.emit(p.x + backX + sideX, 0.35, p.z + backZ + sideZ, (Math.random() - 0.5) * 0.9, 0.18, (Math.random() - 0.5) * 0.9, { color: 0xff4fa3, scale: 0.34, grow: 1.45, life: 0.24 });
        }
        const underglow = this.playerCar?.userData?.underglowMesh;
        if (underglow?.visible && underglow.material && !this.settings?.settings?.reducedMotion) {
          underglow.material.opacity = 0.5 + Math.sin(this.totalTime * 5.2) * 0.14;
        }
        this.stuntLoopController.processVehicleBonuses();
      } else if (this.playerState.inBoat) {
        audio.setEngine(this.boat.state.velocity * 0.85, true, Math.min(1, Math.abs(this.boat.state.velocity) / 28), 0.9);
        audio.setSiren(false);
        audio.setTireScreech(false);
        if (this.particles && Math.abs(this.boat.state.velocity) > 4 && Math.random() < 0.8) {
          this.particles.emitWaterWake(this.boatMesh.position, this.boat.state.yaw);
        }
      } else {
        audio.setEngine(0, false, 0, 1.0);
        audio.setSiren(false);
        audio.setTireScreech(false);
      }
      if (!this.playerState.inVehicle && this.particles) {
        if (this.carState.emittingSmoke && Math.random() < 0.35) {
          this.particles.emitEngineSmoke(this.playerCar.position, this.carState.yaw, this.carState.health <= 20);
        }
        if (this.carState.emittingFire && Math.random() < 0.5) {
          this.particles.emitVehicleFire(this.playerCar.position, this.carState.yaw);
        }
      }
      const focus = this.getFocusPosition();
      if (!(this.interiorManager && this.interiorManager.isInside())) {
        this.updateTraffic(simDt);
        this.updatePedestrians(simDt);
        this.worldLoopController?.updateAmbientLife?.(simDt, focus);
      }
      this.shopController?.updateQuarterMileTrial?.(simDt);
      this.encounterController?.updatePayphones?.(simDt, focus);
      if (this.combat) {
        this.combat.update(simDt);
      }
      this.updateDensity(simDt);
      this.dialogue.update(dt);

      // Witness-gated Traffic Law evaluation via SpatialGrid2D
      if (this.trafficLaw) {
        const witnesses = this.playerState.inVehicle ? this._collectLawWitnesses(focus, 28) : [];
        const lawOut = this.trafficLaw.evaluateDriving({
          dt: simDt,
          nowSec: this.totalTime,
          pos: this.playerState.inVehicle ? focus : null,
          velVec: this.vehicle ? this.vehicle.velVec : null,
          speed: this.playerState.inVehicle ? this.carState.velocity : 0,
          district: this.districtFor(focus),
          junctions: this.junctions,
          witnesses,
          collisionImpact: this._lastCollisionImpact || 0,
          wantedSystem,
        });
        this._lastCollisionImpact = 0;
        this.hud.setLawStatus(lawOut.label);
      }

      this.updatePolice(simDt);
      this.updateMission(simDt);
      this.turfWarController?.update?.(simDt, focus, {
        missionActive: this.mission?.isActive?.(),
        insideInterior: Boolean(this.interiorManager?.isInside?.()),
      });
      if (this.activitySystem) {
        const actEvt = this.activitySystem.update(simDt, this.totalTime, focus, {
          economy: this.economy,
          rewardMultiplier: this.difficulty.rewardMultiplier,
        });
        if (actEvt) {
          if (actEvt.status === 'checkpoint') {
            this.hud.toast(`CHECKPOINT ${actEvt.index}/${actEvt.total} · ${Math.ceil(actEvt.timeLeft)}S LEFT`);
          } else if (actEvt.status === 'completed') {
            this.playerState.cash = this.economy.getCash();
            const bestTag = actEvt.isNewBest ? ' · NEW BEST!' : '';
            eventBus.emit('activity:completed', {
              activityId: actEvt.id,
              payout: actEvt.payout,
              rank: actEvt.rank,
              elapsed: actEvt.elapsed,
            });
            this.hud.toast(`${actEvt.title} (${actEvt.rank}) · +$${actEvt.payout}${bestTag}`);
            this.hud.updateMission(this.mission, null);
            this.saveGame();
          } else if (actEvt.status === 'failed') {
            eventBus.emit('activity:failed', {
              activityId: actEvt.id || 'unknown',
              reason: 'time-expired',
            });
            this.hud.toast(`${actEvt.title} FAILED · TIME EXPIRED`);
            this.hud.updateMission(this.mission, null);
          }
        }
      }
      if (this.collectibles) {
        this.collectibles.update(simDt, this.totalTime, this.getFocusPosition(), this._onCollectibleFound);
      }
      if (this.pickupSystem) {
        this.pickupSystem.update(
          simDt,
          this.totalTime,
          this.getFocusPosition(),
          { playerState: this.playerState, economy: this.economy, combat: this.combat },
          this._onPickupCollected,
        );
      }
      if (this.streetEventSystem) {
        const evOut = this.streetEventSystem.update(simDt, this.getFocusPosition(), {
          paused: this.paused,
          inMission: Boolean(this.mission?.isActive?.()),
          inInterior: Boolean(this.interiorManager?.isInside?.()),
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
          wantedLevel: wantedSystem.getLevel(),
        });
        if (evOut?.stageAdvanced) {
          audio.playBeep(660, 'triangle', 0.08);
          this.hud?.toast?.(`CHECKPOINT ${evOut.stage}/${evOut.totalStages} · ${evOut.title.toUpperCase()}`);
        } else if (evOut?.completed) {
          const done = evOut.completed;
          const reward = Math.round((done.reward || 500) * (this.difficulty?.rewardMultiplier || 1));
          this.economy.addCash(reward, `event:${done.id}`);
          this.playerState.cash = this.economy.getCash();
          if (this.careerStats) {
            this.careerStats.eventsCompleted = (this.careerStats.eventsCompleted || 0) + 1;
            this.careerStats.totalEarnings = (this.careerStats.totalEarnings || 0) + reward;
          }
          if (done.heatGain > 0 && wantedSystem.getLevel() < 3) {
            wantedSystem.addHeat(done.heatGain, this.getFocusPosition(), 'street_event');
          }
          const bonusTag = done.heatBonusApplied ? ' (HEAT BONUS)' : '';
          this.hud?.toast?.(`${done.title.toUpperCase()} · +$${reward}${bonusTag}`);
          this.evaluateCareerProgress();
          this.saveGame();
        }
      }
      if (this.cityServices) {
        const svcOut = this.cityServices.update(simDt, this.getFocusPosition(), {
          inVehicle: this.playerState.inVehicle,
          speedKmh: Math.abs(this.carState?.velocity || 0) * 3.6,
          wantedLevel: wantedSystem.getLevel(),
          paused: this.paused,
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
        });
        if (svcOut?.triggeredTrap) {
          const trap = svcOut.triggeredTrap;
          const reward = Math.round(trap.reward * (this.difficulty?.rewardMultiplier || 1));
          this.economy.addCash(reward, `speed-trap:${trap.id}`);
          this.playerState.cash = this.economy.getCash();
          if (this.careerStats) {
            this.careerStats.speedTrapsCleared = (this.careerStats.speedTrapsCleared || 0) + 1;
            this.careerStats.bestSpeedTrapKmh = Math.max(this.careerStats.bestSpeedTrapKmh || 0, trap.speedKmh);
            this.careerStats.totalEarnings = (this.careerStats.totalEarnings || 0) + reward;
          }
          audio.playBeep(820, 'sine', 0.11);
          if (typeof document !== 'undefined' && !this.settings?.settings?.reducedMotion) {
            const flash = document.getElementById('radar-flash-overlay');
            if (flash) {
              flash.classList.add('active');
              setTimeout(() => flash.classList.remove('active'), 90);
            }
          }
          eventBus.emit('speedTrap:triggered', {
            trapId: trap.id,
            speedKmh: trap.speedKmh,
            tier: trap.tier,
            reward,
          });
          this.hud?.toast?.(`RADAR ${trap.tier.toUpperCase()} · ${trap.speedKmh} KM/H (+$${reward})`);
          this.evaluateCareerProgress();
          this.saveGame();
        }
      }
      if (this.sideGigSystem?.isActive?.()) {
        const gigOut = this.sideGigSystem.update(simDt, this.getFocusPosition(), {
          paused: this.paused,
          wantedLevel: wantedSystem.getLevel(),
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
        });
        const gigHud = this.sideGigSystem.getHudState();
        if (gigHud && !this.mission?.isActive?.()) {
          this.hud?.updateMission?.(this.mission, { title: gigHud.title, subtitle: gigHud.objective, timerSec: gigHud.timeLeft });
        }
        if (gigOut?.stepAdvanced) {
          audio.playBeep(640, 'triangle', 0.09);
          this.hud?.toast?.(`${gigOut.title.toUpperCase()} · NEXT: ${gigOut.label.toUpperCase()}`);
        } else if (gigOut?.failed) {
          this.hud?.toast?.(`${gigOut.failed.title.toUpperCase()} · TIME EXPIRED`);
          if (!this.mission?.isActive?.()) this.hud?.updateMission?.(this.mission, null);
        } else if (gigOut?.completed) {
          const done = gigOut.completed;
          const reward = Math.round(done.reward * (this.difficulty?.rewardMultiplier || 1));
          this.economy.addCash(reward, `gig:${done.id}`);
          this.playerState.cash = this.economy.getCash();
          if (this.careerStats) {
            this.careerStats.gigsCompleted = (this.careerStats.gigsCompleted || 0) + 1;
            this.careerStats.totalEarnings = (this.careerStats.totalEarnings || 0) + reward;
          }
          if (done.heatGain > 0 && wantedSystem.getLevel() < 3) {
            wantedSystem.addHeat(done.heatGain, this.getFocusPosition(), 'side_gig');
          }
          audio.playBeep(760, 'triangle', 0.14);
          eventBus.emit('gig:completed', { gigId: done.id, title: done.title, reward, streak: done.streak });
          this.hud?.toast?.(`${done.title.toUpperCase()} COMPLETE · +$${reward} (STREAK ${done.streak})`);
          if (!this.mission?.isActive?.()) this.hud?.updateMission?.(this.mission, null);
          this.evaluateCareerProgress();
          this.saveGame();
        }
      }
      if (this.streetRaceSystem?.isActive?.()) {
        const raceOut = this.streetRaceSystem.update(simDt, this.getFocusPosition(), { paused: this.paused });
        const raceHud = this.streetRaceSystem.getHudState();
        if (raceHud && !this.mission?.isActive?.()) {
          this.hud?.updateMission?.(this.mission, { title: raceHud.title, subtitle: raceHud.objective, timerSec: raceHud.timeLeft });
        }
        const racePos = this.getFocusPosition();
        const raceTick = this.ghostSystem?.recordTick?.(simDt, racePos, this.carState?.yaw || 0, {
          distMeters: (raceHud?.gateIndex || 0) * 100,
          totalDistMeters: Math.max(100, (raceHud?.totalGates || 6) * 100),
        });
        if (raceTick?.split) this.updateGhostSplitBadge?.(raceTick.split);
        if (raceOut?.justLaunched) {
          audio.playBeep(960, 'triangle', 0.16);
          this.hud?.toast?.('GREEN LIGHT · GO!');
        } else if (raceOut?.gateHit) {
          audio.playBeep(700, 'sine', 0.07);
        } else if (raceOut?.completed) {
          const done = raceOut.completed;
          const ghostRes = this.ghostSystem?.finishRun?.(done.elapsed, {
            displayName: this.careerCloudController?.authUser?.displayName || 'MAKO',
            vehicleLabel: this.carState?.defName || 'GT COUPE',
          });
          if (ghostRes) this.hotContracts?.recordEvent?.('ghost', 1);
          this.updateGhostSplitBadge?.(null);
          const reward = Math.round(done.reward * (this.difficulty?.rewardMultiplier || 1));
          this.economy.addCash(reward, `race:${done.id}`);
          this.playerState.cash = this.economy.getCash();
          if (this.careerStats) {
            if (done.won) this.careerStats.racesWon = (this.careerStats.racesWon || 0) + 1;
            this.careerStats.totalEarnings = (this.careerStats.totalEarnings || 0) + reward;
            if (!this.careerStats.bestRaceSec || done.elapsed < this.careerStats.bestRaceSec) {
              this.careerStats.bestRaceSec = done.elapsed;
            }
          }
          audio.playBeep(done.won ? 880 : 620, 'triangle', 0.16);
          eventBus.emit('race:completed', { raceId: done.id, place: done.place, reward, elapsed: done.elapsed, won: done.won });
          this.hud?.toast?.(`${done.title.toUpperCase()} · P${done.place}/4 · +$${reward} (${done.elapsed}S)`);
          if (!this.mission?.isActive?.()) this.hud?.updateMission?.(this.mission, null);
          this.evaluateCareerProgress();
          this.saveGame();
        }
      }
      if (this.vaultHeistSystem?.isActive?.()) {
        const heistOut = this.vaultHeistSystem.update(simDt, this.getFocusPosition(), {
          paused: this.paused,
          wantedLevel: wantedSystem.getLevel(),
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
        });
        const heistHud = this.vaultHeistSystem.getHudState();
        if (heistHud && !this.mission?.isActive?.()) {
          this.hud?.updateMission?.(this.mission, { title: heistHud.title, subtitle: heistHud.objective, timerSec: heistHud.timeLeft });
        }
        if (heistOut?.stageAdvanced) {
          if (heistOut.heatLevel > 0 && wantedSystem.getLevel() < heistOut.heatLevel) {
            wantedSystem.setWanted(heistOut.heatLevel, 'vault_heist');
          }
          audio.playBeep(580, 'sawtooth', 0.14);
          this.hud?.toast?.(`HEIST STAGE ${heistOut.stage}/${heistOut.totalStages} · ${heistOut.label.toUpperCase()}`);
        } else if (heistOut?.completed) {
          const done = heistOut.completed;
          const reward = Math.round(done.reward * (this.difficulty?.rewardMultiplier || 1));
          this.economy.addCash(reward, `heist:${done.id}`);
          this.playerState.cash = this.economy.getCash();
          if (this.careerStats) {
            this.careerStats.heistsCompleted = (this.careerStats.heistsCompleted || 0) + 1;
            this.careerStats.totalEarnings = (this.careerStats.totalEarnings || 0) + reward;
            if (!this.careerStats.bestHeistSec || done.elapsed < this.careerStats.bestHeistSec) {
              this.careerStats.bestHeistSec = done.elapsed;
            }
          }
          audio.playBeep(920, 'triangle', 0.22);
          eventBus.emit('heist:completed', {
            heistId: done.id,
            reward,
            elapsed: done.elapsed,
            speedBonus: done.speedBonus,
            heatBonus: done.heatBonus,
          });
          this.hud?.toast?.(`VAULT HEIST COMPLETE · +$${reward.toLocaleString('en-US')} (${done.elapsed}S)`);
          if (!this.mission?.isActive?.()) this.hud?.updateMission?.(this.mission, null);
          this.evaluateCareerProgress();
          this.saveGame();
        }
      }
      if (this.airSeaRaceSystem?.isActive?.()) {
        const asOut = this.airSeaRaceSystem.update(simDt, this.getFocusPosition(), {
          paused: this.paused,
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
        });
        const asHud = this.airSeaRaceSystem.getHudState();
        if (asHud && !this.mission?.isActive?.()) {
          this.hud?.updateMission?.(this.mission, { title: asHud.title, subtitle: asHud.objective });
        }
        if (asOut?.gateHit && !asOut?.completed) {
          audio.playBeep(780, 'sine', 0.08);
          this.hud?.showCashPopup?.('GATE CLEARED', 'boost');
        }
        if (asOut?.completed) {
          const done = asOut.completed;
          const reward = Math.round(done.totalPayout * (this.difficulty?.rewardMultiplier || 1));
          this.economy.addCash(reward, `airsea:${done.id}`);
          this.playerState.cash = this.economy.getCash();
          if (this.careerStats) {
            this.careerStats.totalEarnings = (this.careerStats.totalEarnings || 0) + reward;
            this.careerStats.airSeaCompleted = (this.careerStats.airSeaCompleted || 0) + 1;
            const sec = Number(done.elapsed.toFixed(2));
            let isPb = false;
            if (done.kind === 'air' && (!this.careerStats.bestSkyRingSec || sec < this.careerStats.bestSkyRingSec)) {
              this.careerStats.bestSkyRingSec = sec;
              isPb = true;
            } else if (done.kind === 'sea' && (!this.careerStats.bestRegattaSec || sec < this.careerStats.bestRegattaSec)) {
              this.careerStats.bestRegattaSec = sec;
              isPb = true;
            }
            if (isPb) this.hud?.showCashPopup?.(`NEW BEST · ${sec.toFixed(1)}S`, 'combo');
          }
          audio.playBeep(920, 'triangle', 0.16);
          this.hud?.showCashPopup?.(`+$${reward.toLocaleString('en-US')}`, 'cash');
          this.hud?.toast?.(`${done.title.toUpperCase()} · +$${reward.toLocaleString('en-US')}${done.speedBonus > 0 ? ` (BONUS $${done.speedBonus})` : ''}`);
          if (!this.mission?.isActive?.()) this.hud?.updateMission?.(this.mission, null);
          this.evaluateCareerProgress();
          this.saveGame();
        }
      }
      if (this._nitroFlameTimer > 0) {
        this._nitroFlameTimer = Math.max(0, this._nitroFlameTimer - simDt);
      }
      if (this.worldInteractables) {
        const wiOut = this.worldInteractables.update(simDt, this.getFocusPosition(), {
          inVehicle: Boolean(this.playerState.inVehicle || this.playerState.inBoat || this.playerState.inPlane),
          paused: this.paused,
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
        });
        if (wiOut?.boostPadHit && this.playerState.inVehicle && this.carState) {
          const pad = wiOut.boostPadHit;
          const vState = this.vehicle?.state;
          const maxSpd = (this.vehicle?.def?.maxSpeed || 42) * 1.35;
          const nextVel = Math.min(maxSpd, Math.max(0, Number(vState?.velocity ?? this.carState.velocity) || 0) + pad.boostVel);
          const nextBoost = Math.min(100, (Number(vState?.boost ?? this.carState.boost) || 0) + pad.boostRefill);
          if (vState) {
            vState.velocity = nextVel;
            vState.boost = nextBoost;
          }
          this.carState.velocity = nextVel;
          this.carState.boost = nextBoost;
          this._nitroFlameTimer = 0.65;
          if (this.careerStats) {
            this.careerStats.boostPadsHit = (this.careerStats.boostPadsHit || 0) + 1;
          }
          if (this.particles && this.playerCar) this.particles.emitSparks(this.playerCar.position, 0.55);
          audio.playBeep(840, 'sawtooth', 0.14);
          this.hud?.showCashPopup?.('NITRO BOOST!', 'boost');
          this.hotContracts?.recordEvent?.('boost', 1);
        }
        if (wiOut?.carWashHit && this.playerState.inVehicle && this.carState) {
          const wash = wiOut.carWashHit;
          if (this.economy.spendCash(wash.cost)) {
            this.playerState.cash = this.economy.getCash();
            const nextBoost = Math.min(100, (Number(this.vehicle?.state?.boost ?? this.carState.boost) || 0) + wash.boostRefill);
            if (this.vehicle?.state) this.vehicle.state.boost = nextBoost;
            this.carState.boost = nextBoost;
            if (this.particles && this.playerCar) this.particles.emitSparks(this.playerCar.position, 0.4);
            audio.playBeep(920, 'sine', 0.16);
            this.hud?.showCashPopup?.('FRESH SHINE +NITRO', 'heal');
            this.hud?.toast?.(`SUNSET CAR WASH · -$${wash.cost} (+${wash.boostRefill}% NITRO)`);
            this.hotContracts?.recordEvent?.('wash', 1);
          } else {
            this.hud?.toast?.(`NEED $${wash.cost} FOR CAR WASH`);
          }
        }
      }
      if (this.destructibleProps && !this.paused) {
        const mounted = Boolean(this.playerState.inVehicle || this.playerState.inBoat);
        const speedMs = mounted
          ? Math.abs(Number(this.carState?.velocity) || 0)
          : Math.hypot(this.playerState.velocity?.x || 0, this.playerState.velocity?.z || 0);
        const smashHits = this.destructibleProps.update(simDt, this.getFocusPosition(), {
          speedMs,
          inVehicle: mounted,
          paused: this.paused,
        });
        for (const hit of smashHits) {
          this.economy.addCash(hit.cash, 'prop:smash');
          this.playerState.cash = this.economy.getCash();
          if (this.careerStats) this.careerStats.totalEarnings = (this.careerStats.totalEarnings || 0) + hit.cash;
          this.hud?.showCashPopup?.(hit.multiplier > 1 ? `SMASH ×${hit.multiplier} · +$${hit.cash}` : `SMASH +$${hit.cash}`, 'combo');
          audio.playBeep(320 + hit.multiplier * 80, 'square', 0.06);
          const newlyReady = this.hotContracts?.recordEvent?.('smash', 1) || [];
          if (newlyReady.length > 0) this.hud?.toast?.(`HOT CONTRACT READY · ${newlyReady[0].title.toUpperCase()}`);
        }
      }
      if (this.cassetteHunt && !this.paused) {
        const tapeOut = this.cassetteHunt.update(simDt, this.getFocusPosition(), {
          paused: this.paused,
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
        });
        if (tapeOut?.picked) {
          const t = tapeOut.picked;
          const totalReward = t.reward + (tapeOut.bonus || 0);
          this.economy.addCash(totalReward, `cassette:${t.id}`);
          this.economy.reputation = (this.economy.reputation || 0) + 20;
          this.playerState.cash = this.economy.getCash();
          const prog = this.cassetteHunt.getProgress();
          audio.playBeep(960, 'triangle', 0.14);
          this.hud?.showCashPopup?.(
            tapeOut.completedSet ? `ALL TAPES! +$${totalReward}` : `TAPE ${prog.collected}/${prog.total} · +$${t.reward}`,
            'combo',
          );
          this.hud?.toast?.(
            tapeOut.completedSet
              ? `1985 MIXTAPE COMPLETE · +$${tapeOut.bonus} BONUS!`
              : `FOUND: ${t.title.toUpperCase()} (${prog.collected}/${prog.total})`,
          );
          if (tapeOut.completedSet) this.ambientTrafficLife?.triggerFirework?.(-152, 46, -12);
          this.saveGame?.();
        }
      }
      if (this.bountyConvoy && !this.paused) {
        const convOut = this.bountyConvoy.update(simDt, this.getFocusPosition(), {
          inVehicle: Boolean(this.playerState.inVehicle),
          speedMs: Math.abs(Number(this.carState?.velocity) || 0),
          paused: this.paused,
        });
        if (convOut?.hit) {
          if (this.particles && this.playerCar) this.particles.emitSparks(this.playerCar.position, 0.7);
          audio.playBeep(convOut.destroyed ? 180 : 280, 'sawtooth', convOut.destroyed ? 0.25 : 0.08);
          if (convOut.destroyed) {
            this.economy.addCash(convOut.reward, 'bounty-convoy');
            this.economy.reputation = (this.economy.reputation || 0) + 60;
            this.playerState.cash = this.economy.getCash();
            wantedSystem.addHeat(180, 'bounty_convoy');
            const bonusNote = convOut.ramBonus > 0 ? ` · +$${convOut.ramBonus} RAM BONUS` : '';
            this.hud?.showCashPopup?.(`CONVOY BUSTED! +$${convOut.reward}`, 'combo');
            this.hud?.toast?.(`GOLD CONVOY TAKEDOWN · +$${convOut.reward}${bonusNote} · +2★ HEAT`);
            this.ambientTrafficLife?.triggerFirework?.(-146, 44, -4);
            this.saveGame?.();
          } else {
            this.hud?.showCashPopup?.(`CONVOY ${convOut.hp}% HP`, 'boost');
          }
        }
        const cwp = this.bountyConvoy.getWaypoint?.();
        const fpos = this.getFocusPosition?.();
        const cdist = cwp && fpos ? Math.hypot(cwp.x - fpos.x, cwp.z - fpos.z) : Infinity;
        this.hud?.updateConvoyBar?.(cwp, cdist);
      }
      // Live drift combo multiplier, bonus nitro refill, HUD gauge & cash bank on straighten-out
      if (this.playerState.inVehicle && this.carState && !this.paused) {
        const spd = Math.abs(Number(this.carState.velocity) || 0);
        const drifting = (Number(this.carState.drift) || 0) > 0.35 && spd > 8;
        if (drifting) {
          this._driftComboDist += spd * simDt;
          this._driftComboMult = Math.min(5, 1 + Math.floor(this._driftComboDist / 25) * 0.5);
          this._driftComboIdle = 0;
          const nextDriftBoost = Math.min(100, (Number(this.vehicle?.state?.boost ?? this.carState.boost) || 0) + 6 * simDt);
          if (this.vehicle?.state) this.vehicle.state.boost = nextDriftBoost;
          this.carState.boost = nextDriftBoost;
          this.hud?.updateDriftCombo?.({ active: true, mult: this._driftComboMult, dist: this._driftComboDist, holdRatio: 1 });
        } else if (this._driftComboDist > 0) {
          this._driftComboIdle += simDt;
          this.hud?.updateDriftCombo?.({
            active: true,
            mult: this._driftComboMult,
            dist: this._driftComboDist,
            holdRatio: Math.max(0, 1 - this._driftComboIdle / 1.2),
          });
          if (this._driftComboIdle >= 1.2) {
            if (this._driftComboDist >= 25) {
              const payout = Math.round(this._driftComboDist * 2.2 * this._driftComboMult);
              this.economy.addCash(payout, 'drift:combo');
              this.playerState.cash = this.economy.getCash();
              if (this.careerStats) {
                this.careerStats.totalEarnings = (this.careerStats.totalEarnings || 0) + payout;
                if (payout > (this.careerStats.bestDriftComboCash || 0)) {
                  this.careerStats.bestDriftComboCash = payout;
                  this.hud?.showCashPopup?.(`NEW DRIFT PB · $${payout}`, 'combo');
                }
              }
              audio.playBeep(700, 'triangle', 0.1);
              this.hud?.showCashPopup?.(`DRIFT x${this._driftComboMult.toFixed(1)} · +$${payout}`, 'combo');
              this.hotContracts?.recordEvent?.('drift', 1);
            }
            this._driftComboDist = 0;
            this._driftComboIdle = 0;
            this._driftComboMult = 1;
            this.hud?.updateDriftCombo?.(null);
          }
        } else {
          this.hud?.updateDriftCombo?.(null);
        }
      } else if (this._driftComboDist > 0) {
        this._driftComboDist = 0;
        this._driftComboIdle = 0;
        this._driftComboMult = 1;
        this.hud?.updateDriftCombo?.(null);
      }
      this._careerEvalTimer += simDt;
      if (this._careerEvalTimer >= 2.0) {
        this._careerEvalTimer = 0;
        this.evaluateCareerProgress();
      }
      if (this.worldTriggers) {
        const hideTriggers = Boolean(
          this.interiorManager?.isInside?.()
          || this.mission?.isActive?.()
          || this.vaultHeistSystem?.isActive?.()
          || this.sideGigSystem?.isActive?.()
          || this.streetRaceSystem?.isActive?.()
          || this.airSeaRaceSystem?.isActive?.(),
        );
        this.worldTriggers.update(simDt, {
          hidden: hideTriggers,
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
        });
      }
      if (this.ambientTrafficLife) {
        this.ambientTrafficLife.update(simDt, {
          paused: this.paused,
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
          dayFactor: this.day ?? 0.35,
        });
      }
      if (this._speedLinesEl) {
        const spdKmh = this.playerState.inVehicle ? Math.abs(this.carState?.velocity || 0) * 3.6 : 0;
        const showLines = !this.paused
          && !this.settings?.settings?.reducedMotion
          && (Boolean(this.carState?.boosting) || spdKmh >= 120);
        this._speedLinesEl.classList.toggle('active', showLines);
      }
    }
    markerAnimate(this.mission.getContact(), this.totalTime, 0);
    markerAnimate(this.mission.getCheckpointMarker(), this.totalTime, 1.7);
    this.safehouseSystem?.update?.(this.totalTime);
    this.worldBuilder?.updateBeacons?.(this.totalTime);
    this.updateWorldLighting(this.paused ? 0 : simDt);
    if (this.weather) this.weather.update(this.paused ? 0 : simDt, this.getFocusPosition());
    if (this.particles) this.particles.update(this.paused ? 0 : simDt, this.renderer?.camera || null);
    if (this.trailEffects && !this.paused) this.trailEffects.update(simDt);
    this.hud?.updateShiftLights?.(
      Math.abs(Number(this.carState?.velocity) || 0),
      Number(this.vehicle?.def?.maxSpeed) || 42,
      Boolean(this.carState?.boosting),
      Boolean(this.playerState.inVehicle && !this.playerState.inPlane),
    );
    if (this._hornFlashTimer > 0) this._hornFlashTimer = Math.max(0, this._hornFlashTimer - simDt);
    // Update player car headlight beam & volumetric dusk/rain cone intensity
    if (this.carHeadlight && this.playerCar) {
      const hornPulse = this._hornFlashTimer > 0 && Math.floor(this._hornFlashTimer * 18) % 2 === 0;
      const lightsOn = hornPulse || (this.playerState.inVehicle && (this.headlightsManual !== null ? this.headlightsManual : (this.day < 0.45 || (this.weather && this.weather.getWeather() === 'rain'))));
      this.carHeadlight.intensity = hornPulse ? 28 : (lightsOn ? 18 : 0);
      if (this.vehicle) {
        this.vehicle.state.headlightsOn = Boolean(lightsOn);
        const nightBlend = Math.min(1, Math.max(0, (1 - this.day) * 1.15 + (this.weather?.getOvercast?.() || 0) * 0.42));
        this.vehicle.setAmbientNightFactor?.(nightBlend);
      }
      if (lightsOn) {
        const cyaw = this.carState.yaw;
        const fx = Math.sin(cyaw);
        const fz = Math.cos(cyaw);
        this.carHeadlight.position.set(this.playerCar.position.x + fx * 2.1, 0.9, this.playerCar.position.z + fz * 2.1);
        this.carHeadlightTarget.position.set(this.playerCar.position.x + fx * 22, 0.1, this.playerCar.position.z + fz * 22);
      }
      const nightPuddles = this.worldBuilder?.getNightNeonPuddles?.();
      if (nightPuddles) {
        const cyaw = Number(this.carState?.yaw) || 0;
        const fx = Math.sin(cyaw);
        const fz = Math.cos(cyaw);
        const px = this.playerCar.position.x;
        const pz = this.playerCar.position.z;
        const sceneFog = this.renderer?.scene?.fog;
        const underglow = this.playerCar?.userData?.underglowMesh;
        nightPuddles.update({
          timeSec: this.totalTime,
          dayFactor: this.day,
          wetness: this.weather?.wetness || 0,
          fogColor: sceneFog?.color || null,
          fogDensity: sceneFog?.density || 0.0029,
          headlightPosX: px + fx * 2.1,
          headlightPosY: 0.9,
          headlightPosZ: pz + fz * 2.1,
          headlightDirX: fx,
          headlightDirZ: fz,
          headlightIntensity: hornPulse ? 1.65 : (lightsOn ? 1.0 : 0),
          carPosX: px,
          carPosZ: pz,
          underglowColor: underglow?.visible ? (underglow.material?.color || null) : null,
          underglowIntensity: underglow?.visible ? (Number(underglow.material?.opacity) || 0.6) : 0,
          lightningFlash: this.weather?.lightningFlash || 0,
          reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
        });
      }
    }
    const cityExtras = this.worldBuilder?.getCityLandmarksExtras?.();
    if (cityExtras) {
      cityExtras.update({
        timeSec: this.totalTime,
        dt: this.paused ? 0 : simDt,
        dayFactor: this.day,
        reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
      });
    }
    const streetDetails = this.worldBuilder?.getStreetDetailKit?.();
    if (streetDetails) {
      streetDetails.update({
        timeSec: this.totalTime,
        dayFactor: this.day,
        reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
      });
    }
    const harborDetails = this.worldBuilder?.getHarborAndAvenueDetails?.();
    if (harborDetails) {
      harborDetails.update({
        timeSec: this.totalTime,
        dayFactor: this.day,
        reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
      });
    }
    const boardwalkDetails = this.worldBuilder?.getBoardwalkAndSkylineDetails?.();
    if (boardwalkDetails) {
      boardwalkDetails.update({
        timeSec: this.totalTime,
        dayFactor: this.day,
        reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
      });
    }
    const coastalPolish = this.worldBuilder?.getCoastalLifeAndPolish?.();
    if (coastalPolish) {
      coastalPolish.update({
        timeSec: this.totalTime,
        dayFactor: this.day,
        reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
      });
    }
    const wetNight = this.worldBuilder?.getWetNightLifeDetails?.();
    const wetness = Number(this.weather?.getWetness?.() ?? this.weather?.wetness ?? 0);
    if (wetNight) {
      wetNight.update({
        timeSec: this.totalTime,
        dayFactor: this.day,
        wetness,
        reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
      });
    }
    const livingCity = this.worldBuilder?.getLivingCityDetails?.();
    if (livingCity) {
      const stormIntensity = this.weather?.getStormIntensity?.() ?? (wetness > 0.6 ? wetness : 0);
      livingCity.update(dt, { stormIntensity, settings: this.settings?.settings });
    }
    const coastalLife = this.worldBuilder?.getCoastalBoardwalkLife?.();
    if (coastalLife) {
      coastalLife.setSettings(this.settings?.settings || {});
      coastalLife.update(dt);
    }
    if (this.jukeboxSystem?.playing) {
      this.jukeboxSystem.update(dt);
    }
    if (this.vehicleHardware && this.running && this.playerState?.inVehicle) {
      const speedAbs = Math.abs(this.carState?.velocity || 0);
      const hw = this.vehicleHardware.update(dt, {
        dayFactor: this.day,
        vehicleMesh: this.playerCar,
        speedAbs,
        wetness,
        settings: this.settings?.settings,
      });
      this._wetGripMult = hw.gripMultiplier;
      if (hw.hydroplaning && speedAbs * 3.6 >= 100) this._stormRiderEarned = true;
    }
    if (this.pinkSlipSystem?.activeDuel && this.running && !this.paused) {
      const duelOut = this.pinkSlipSystem.update(dt, this.getFocusPosition?.(), { paused: this.paused });
      if (duelOut?.completed) {
        if (duelOut.completed.won) {
          this.economy?.grantVehicle?.(duelOut.completed.rewardVehicleId);
          this.economy?.addCash?.(duelOut.completed.prizeCash, `pinkslip:${duelOut.completed.id}`);
          this.hud?.toast?.(`WON ${duelOut.completed.rewardVehicleName.toUpperCase()} + $${duelOut.completed.prizeCash}!`);
        } else {
          this.hud?.toast?.(`LOST TO ${duelOut.completed.rivalName.toUpperCase()} · REMATCH ANYTIME`);
        }
        this.renderPostcardBadges();
      }
    }
    if (this.coastGuardSystem?.activeMission && this.running && !this.paused) {
      const stormInt = this.weather?.getStormIntensity?.() ?? 0;
      const cgSpeed = this.playerState?.inPlane ? Math.abs(this.aircraft?.state?.velocity || 0) : Math.abs(this.carState?.velocity || 0);
      const cgOut = this.coastGuardSystem.update(dt, this.getFocusPosition?.(), cgSpeed, stormInt, { paused: this.paused });
      if (cgOut?.hoisted) {
        this.hud?.toast?.(`SURVIVOR HOISTED · RETURN TO MIRAGE TOWER HELIPAD!`);
      } else if (cgOut?.completed) {
        if (cgOut.completed.success) {
          this.economy?.addCash?.(cgOut.completed.reward, `rescue:${cgOut.completed.id}`);
          this.hud?.toast?.(`RESCUE COMPLETE · +$${cgOut.completed.reward}!`);
        } else {
          this.hud?.toast?.('RESCUE TIMER EXPIRED');
        }
        this.renderPostcardBadges();
      }
    }
    if (this.fuelSystem && this.running && this.playerState?.inVehicle && !this.paused) {
      const focusPos = this.getFocusPosition?.() || null;
      const fuelState = this.fuelSystem.stepVehicle({
        vehicleId: this.carState?.defId || 'default',
        speedAbs: Math.abs(this.carState?.velocity || 0),
        throttleAbs: this.input?.forward ? 1 : 0,
        boostActive: Boolean(this._nitroFlameTimer > 0),
        healthPct: this.carState?.health ?? 100,
        dt,
        hoodPos: focusPos ? { x: focusPos.x, y: (focusPos.y || 0) + 1.15, z: focusPos.z } : null,
      });
      this._fuelThrottleMult = fuelState.throttleMult;
      this._updateFuelHud(fuelState);
    } else {
      this._updateFuelHud(null);
    }
    if (this.replaySystem) {
      if (this.replaySystem.active) {
        const pose = this.replaySystem.stepPlayback(dt);
        if (pose && this.renderer?.camera) {
          this.renderer.camera.position.set(pose.camPos.x, pose.camPos.y, pose.camPos.z);
          this.renderer.camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
        }
        if (pose && typeof document !== 'undefined') {
          const scrub = document.getElementById('replay-scrubber');
          if (scrub) scrub.value = String(Math.round(pose.ratio * 1000));
          const timeLbl = document.getElementById('replay-time-label');
          if (timeLbl) timeLbl.textContent = `${pose.timeSec.toFixed(1)}s / ${pose.durationSec.toFixed(1)}s`;
        }
      } else if (this.running && !this.paused) {
        const fp = this.getFocusPosition?.();
        if (fp) {
          this.replaySystem.captureFrame({
            x: fp.x,
            y: fp.y || 0,
            z: fp.z,
            yaw: this.playerState?.inVehicle ? (this.carState?.yaw || 0) : (this.playerState?.yaw || 0),
            speed: this.playerState?.inVehicle ? Math.abs(this.carState?.velocity || 0) : 0,
          }, dt);
        }
      }
    }
    if (!this.cockpitRig && this.renderer?.camera) {
      this.cockpitRig = new CockpitRig(this.renderer.camera);
    }
    if (this.cockpitRig) {
      const inRide = Boolean(this.playerState?.inVehicle || this.playerState?.inBoat || this.playerState?.inPlane);
      const rideSpd = this.playerState.inPlane
        ? Math.abs(this.aircraft?.state?.velocity || 0)
        : (this.playerState.inBoat ? Math.abs(this.boat?.state?.velocity || 0) : Math.abs(this.carState?.velocity || 0));
      const vKind = this.playerState.inPlane ? 'aircraft' : (this.playerState.inBoat ? 'boat' : 'car');
      this.cockpitRig.setQuality(this.weather?.qualityTier || 'medium');
      this.cockpitRig.update({
        active: Boolean(this.cockpitMode && inRide && this.running),
        speed: rideSpd,
        maxSpeed: this.vehicle?.def?.maxSpeed || 52,
        rpm: this.carState?.rpm ?? Math.min(1, rideSpd / 42),
        steerAngle: this.carState?.steerAngle ?? (this.input?.keys?.steer || 0) * 0.65,
        wetness,
        wantedLevel: this.playerState?.wanted || 0,
        vehicleKind: vKind,
        timeSec: this.totalTime,
        dayFactor: this.day,
        reducedMotion: Boolean(this.settings?.settings?.reducedMotion),
      });
    }
    if (!this.crewAllies && this.renderer?.scene) {
      this.crewAllies = new CrewAllySystem(this.renderer.scene);
    }
    if (this.crewAllies && this.running && !this.paused) {
      const activeHostiles = this.turfWarController?._raiders || [];
      this.crewAllies.update(dt, {
        playerPos: this.getFocusPosition(),
        playerYaw: this.playerState?.inVehicle ? (this.carState?.yaw || 0) : (this.playerState?.yaw || 0),
        inVehicle: Boolean(this.playerState?.inVehicle),
        hostiles: activeHostiles,
      });
    }
    if (this.running && !this.paused) {
      this.updateSmartHudAutoFade(dt, {
        wantedLevel: this.playerState?.wanted || 0,
        speed: this.playerState?.inVehicle ? Math.abs(this.carState?.velocity || 0) : 0,
        missionActive: Boolean(this.mission?.isActive?.()),
        damaged: (this.playerState?.health ?? 100) < 40,
      });
    }
    if (!this.ghostReplay && this.renderer?.scene) {
      this.ghostReplay = new GhostReplaySystem(this.renderer.scene);
    }
    if (this.ghostReplay && typeof document !== 'undefined') {
      const badge = this._ghostBadgeEl || (this._ghostBadgeEl = document.getElementById('ghost-split-badge'));
      if (badge) {
        const sp = this.ghostReplay.lastSplit;
        badge.classList.toggle('hidden', !this.ghostReplay.recording || !sp);
        if (sp) {
          badge.textContent = `GHOST · ${sp.label}`;
          badge.classList.toggle('behind', !sp.ahead);
        }
      }
    }
    this.updateStreamingAndLights(dt);
    // Update audio listener, district/day ambience, dynamic music, and discoverable map locations
    const focus = this.getFocusPosition();
    if (this.mapSystem && this.running && !this.paused) {
      const newlyFound = this.mapSystem.checkDiscoveryNear(focus.x, focus.z);
      if (newlyFound && newlyFound.length > 0) {
        const discoverables = this.mapSystem.getDiscoverables();
        for (let i = 0; i < newlyFound.length; i++) {
          const loc = newlyFound[i];
          let rewardPaid = 0;
          if ((loc.reward || 0) > 0 && this.economy) {
            const res = this.economy.rewardOnce(`discovery:${loc.id}`, loc.reward, { reason: `discovery:${loc.id}` });
            if (res.granted) rewardPaid = res.amount;
          }
          let districtBonus = false;
          if (loc.district && this.economy) {
            const sameDist = discoverables.filter((d) => d.district === loc.district);
            if (sameDist.length > 0 && sameDist.every((d) => d.discovered)) {
              const bRes = this.economy.rewardOnce(`discovery:district:${loc.district}`, 400, { reason: `district-complete:${loc.district}` });
              if (bRes.granted) districtBonus = true;
            }
          }
          this.playerState.cash = this.economy.getCash();
          eventBus.emit('journal:discovered', {
            locationId: loc.id,
            name: loc.name,
            district: loc.district || 'PALM MIRAGE',
            reward: rewardPaid + (districtBonus ? 400 : 0),
            districtBonus,
          });
          audio.playBeep(720, 'triangle', 0.12);
          if (districtBonus) {
            this.hud.toast(`DISTRICT SURVEYED · ${loc.district} (+$${rewardPaid + 400})`);
          } else if (rewardPaid > 0) {
            this.hud.toast(`DISCOVERED · ${loc.name.toUpperCase()} (+$${rewardPaid})`);
          } else {
            this.hud.toast(`DISCOVERED · ${loc.name.toUpperCase()}`);
          }
        }
        if (this.mapSystem.isVisible()) this.mapSystem.renderJournalPanel();
        this.saveGame();
      }
    }
    if (this.audioManager) {
      this.audioManager.setListenerPosition(focus.x, focus.z);
      this.audioManager.updateDucking(dt);
      if (this.running && !this.paused) {
        this.audioManager.updateAmbientEnvironment(this.districtFor(focus), this.day, dt);
        this.audioManager.updateDynamicMusic(wantedSystem.getLevel(), this.mission.isActive());
      }
    }
    this._ambientSoundTimer += dt;
    if (this._ambientSoundTimer >= 0.2) {
      this._ambientSoundTimer = 0;
      if (this.running && !this.paused) {
        const spdRatio = this.playerState.inVehicle ? Math.min(1, Math.abs(this.carState.velocity) / 45) : 0;
        audio.updateAmbientSoundscape({
          district: this.districtFor(focus),
          wetness: this.weather?.getWetness?.() || 0,
          dayFactor: this.day,
          wantedLevel: wantedSystem.getLevel(),
          speedRatio: spdRatio,
        });
      } else {
        audio.stopAmbientSoundscape();
      }
    }
    if (this.photoModeController?.active) {
      this.photoModeController.update(dt);
    } else if (
      this._shopPreviewMode
      && this.renderer?.camera
      && (
        (this.ui.shopScreen && !this.ui.shopScreen.classList.contains('hidden'))
        || (this.careerCloudController?.isOpen?.() && this.careerCloudController.activeTab === 'style')
      )
    ) {
      this.cameraRigController.updateShopShowcase(dt);
    } else if (this.running && !this.paused && !modalOpen) {
      this.updateCamera(dt);
    } else if (!this.running && this.attractCurve) {
      let t;
      if (this._introFlyoverActive) {
        this._introFlyoverElapsed += dt;
        t = Math.min(0.999, this._introFlyoverElapsed / this._introFlyoverDuration);
        if (this._introFlyoverElapsed >= this._introFlyoverDuration) {
          this._finishAttractIntro();
        }
      } else {
        t = (this.totalTime * 0.025) % 1;
      }
      const pos = this.attractCurve.getPointAt(t);
      const look = this.attractCurve.getPointAt((t + 0.08) % 1);
      this.renderer.camera.position.copy(pos);
      this._attractLook.set(look.x * 0.45, 7, look.z * 0.45);
      this.renderer.camera.lookAt(this._attractLook);
    }
    // Project active mission/activity/GPS objective to HUD distance badge + 3D chevron
    if (this.running && !this.paused && !modalOpen && this.renderer?.camera && this.hud?.updateObjectiveWaypoint) {
      let tx = null;
      let ty = 2.4;
      let tz = null;
      if (this.mission?.isActive?.()) {
        const obj = this.mission.getCurrentObjective();
        if (obj?.position) {
          tx = obj.position.x;
          ty = (obj.position.y || 0) + 2.5;
          tz = obj.position.z;
        }
      } else if (this.activitySystem?.isActive?.()) {
        const cp = this.activitySystem.getHudState()?.checkpoint;
        if (Array.isArray(cp)) {
          tx = cp[0];
          ty = (cp[1] || 0) + 2.5;
          tz = cp[2];
        }
      } else if (this.turfWarController?.isRaidActive?.()) {
        const rp = this.turfWarController.raid.frontPosition;
        tx = rp[0];
        ty = 2.6;
        tz = rp[2];
      } else {
        const gps = this.mapSystem?.getGpsRoute?.();
        if (gps && Number.isFinite(gps.x) && Number.isFinite(gps.z)) {
          tx = gps.x;
          ty = 2.4;
          tz = gps.z;
        }
      }
      if (tx !== null && tz !== null) {
        const distM = Math.hypot(tx - focus.x, tz - focus.z);
        this._projVec.set(tx, ty, tz).project(this.renderer.camera);
        let sx = (this._projVec.x * 0.5 + 0.5) * 100;
        let sy = (-this._projVec.y * 0.5 + 0.5) * 100;
        let offscreenDir = null;
        if (this._projVec.z > 1) {
          sx = clamp(100 - sx, 8, 92);
          sy = 82;
          offscreenDir = 'behind';
        } else if (sx < 8) {
          offscreenDir = 'left';
        } else if (sx > 92) {
          offscreenDir = 'right';
        }
        this.hud.updateObjectiveWaypoint({ distanceMeters: distM, screenX: sx, screenY: sy, visible: distM > 6, offscreenDir });
      } else {
        this.hud.updateObjectiveWaypoint({ distanceMeters: null, visible: false });
      }

      if (this.hud?.updateWaypoints3D) {
        const wpList = [];
        if (tx !== null && tz !== null) {
          wpList.push({
            id: 'primary-objective',
            label: this.mission?.isActive?.() ? 'Objective' : 'Waypoint',
            position: { x: tx, y: ty - 1.2, z: tz },
            color: 0xff6e4a,
          });
        }
        const evWp = this.streetEventSystem?.getWaypoint?.();
        if (evWp) wpList.push(evWp);
        const gigWp = this.sideGigSystem?.getWaypoint?.();
        if (gigWp) wpList.push(gigWp);
        const raceWp = this.streetRaceSystem?.getWaypoint?.();
        if (raceWp) wpList.push(raceWp);
        const heistWp = this.vaultHeistSystem?.getWaypoint?.();
        if (heistWp) wpList.push(heistWp);
        const airSeaWp = this.airSeaRaceSystem?.getWaypoint?.();
        if (airSeaWp) wpList.push(airSeaWp);
        const duelWp = this.pinkSlipSystem?.getWaypoint?.();
        if (duelWp) {
          wpList.push({
            id: 'pink-slip-gate',
            label: 'DUEL GATE',
            position: { x: duelWp.x, y: 1.2, z: duelWp.z },
            color: 0xff3fa4,
          });
        }
        const rescueWp = this.coastGuardSystem?.getWaypoint?.();
        if (rescueWp) wpList.push(rescueWp);
        const svcWps = this.cityServices?.getWaypoints?.(wantedSystem.getLevel());
        if (Array.isArray(svcWps)) {
          for (const wp of svcWps) wpList.push(wp);
        }
        const vpW = (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280;
        const vpH = (typeof window !== 'undefined' ? window.innerHeight : 720) || 720;
        this.hud.updateWaypoints3D(wpList, this.renderer.camera, focus, vpW, vpH);
      }

      if (this.hud?.updateEnemyTelegraph) {
        let bestUnit = null;
        let bestIsFinisher = false;
        let bestDist = 16;
        const onFoot = !this.playerState.inVehicle && !this.playerState.inBoat && !this.playerState.inPlane;
        if (onFoot && this.police?.getUnits) {
          const units = this.police.getUnits();
          for (let i = 0; i < units.length; i++) {
            const u = units[i];
            if (!u || !u.mesh?.visible || u.state === 'idle' || u.state === 'cooldown') continue;
            const d = Math.hypot(u.mesh.position.x - focus.x, u.mesh.position.z - focus.z);
            const isFin = (u.stagger || 0) >= 85 && d <= 4.5;
            const isTel = Boolean(u.telegraphActive) && d <= 14;
            const hasStagger = (u.stagger || 0) > 10 && d <= 14;
            if ((isFin || isTel || hasStagger) && ((isFin && !bestIsFinisher) || d < bestDist)) {
              bestDist = d;
              bestUnit = u;
              bestIsFinisher = isFin;
            }
          }
        }
        if (bestUnit) {
          this._projVec.set(bestUnit.mesh.position.x, (bestUnit.mesh.position.y || 0) + 2.15, bestUnit.mesh.position.z).project(this.renderer.camera);
          if (this._projVec.z < 1 && Math.abs(this._projVec.x) <= 1.05 && Math.abs(this._projVec.y) <= 1.05) {
            const tx = (this._projVec.x * 0.5 + 0.5) * 100;
            const ty = (-this._projVec.y * 0.5 + 0.5) * 100;
            const telText = bestIsFinisher
              ? '◆ FINISHER READY'
              : (bestUnit.telegraphActive ? '! INCOMING' : `STAGGER ${Math.round(bestUnit.stagger || 0)}%`);
            this.hud.updateEnemyTelegraph({
              visible: true,
              text: telText,
              finisher: bestIsFinisher,
              stagger: bestUnit.stagger || 0,
              screenX: tx,
              screenY: ty,
            });
          } else {
            this.hud.updateEnemyTelegraph({ visible: false });
          }
        } else {
          this.hud.updateEnemyTelegraph({ visible: false });
        }
      }
    }
    // Update THREE.LOD hero structures and parked vehicle LODs against active camera
    if (this.renderer && this.renderer.camera) {
      const cam = this.renderer.camera;
      const heroLods = this.worldBuilder?.worldGroup?.userData?.heroLods;
      if (heroLods) {
        for (let i = 0; i < heroLods.length; i++) heroLods[i].update(cam);
      }
      if (Array.isArray(this.parkedVehicles)) {
        for (let i = 0; i < this.parkedVehicles.length; i++) {
          const m = this.parkedVehicles[i]?.mesh;
          if (m && m.isLOD) m.update(cam);
        }
      }
    }
    this._hudTimer += dt;
    if (this._hudTimer >= 0.05) {
      this._hudTimer = 0;
      this.updateHUD();
    }
    if (this.running && !this.paused && !this.mapSystem.isVisible() && !this.settings.isVisible()) {
      this.updatePrompt();
    }
    this._minimapTimer += dt;
    if (this._minimapTimer >= 0.05) {
      this._minimapTimer = 0;
      this.drawMinimap();
    }
    if (this.running && !this.paused && !modalOpen && !this.onboardingSeen) {
      this._onboardingTimer += dt;
      if (this._onboardingTimer < 6) {
        if (this._onboardingStage !== 1) {
          this._onboardingStage = 1;
          this.hud?.showOnboardingHint?.('DRIVE & EXPLORE · WASD MOVE · F ENTER VEHICLE · SHIFT SPRINT');
        }
      } else if (this._onboardingTimer < 12) {
        if (this._onboardingStage !== 2) {
          this._onboardingStage = 2;
          this.hud?.showOnboardingHint?.('1985 GEAR · N BRICK PHONE · M CITY MAP · B FM RADIO');
        }
      } else if (this._onboardingTimer < 18) {
        if (this._onboardingStage !== 3) {
          this._onboardingStage = 3;
          this.hud?.showOnboardingHint?.('HUSTLE · ANSWER PAYPHONES (E) · VISIT GARAGE FOR PLATES & 1/4-MILE DYNO');
        }
      } else {
        this._onboardingStage = 4;
        this.onboardingSeen = true;
        this.hud?.hideOnboardingHint?.();
        this.saveManager?.autosave?.(this.buildSavePayload());
      }
    } else if (this.hud?.hideOnboardingHint) {
      if (!this.onboardingSeen && this._onboardingStage > 0 && this._onboardingStage < 4) {
        this._onboardingStage = 0;
      }
      this.hud.hideOnboardingHint();
    }
    if (this.running && !this.paused) this.updatePerformance(dt);
    if (this.running && !this.paused) {
      this.maybeAdjustAutoQuality();
      if (this.adaptiveScaler && this.settings?.settings?.qualityPreset === 'auto' && this.settings?.settings?.adaptiveScaling !== false) {
        const adapt = this.adaptiveScaler.recordFrame(dt);
        if (adapt.changed) {
          this.renderer?.setRenderScale?.(adapt.scale);
          this.renderer?.setShadowThrottleFrames?.(adapt.shadowThrottle);
          this.particles?.setBudgetScale?.(adapt.entityBudget);
          this.weather?.setBudgetScale?.(adapt.entityBudget);
        }
      }
    }
    if (import.meta.env.DEV && this.movementDebug) {
      this.movementDebug.update(this.playerState, this.character, this.characterAnimator);
    }
    if (import.meta.env.DEV && this.aiDebug) {
      this.aiDebug.update({
        wanted: wantedSystem,
        police: this.police,
        pedestrianAI: this.pedestrianAI,
        trafficAI: this.trafficAI,
      });
    }
    this.renderer.render(dt);
    } finally {
      if (import.meta.env.DEV && this._stats) this._stats.end();
    }
  }

  /**
   * Clean up all game resources and unload the application.
   */
  dispose() {
    this._disposed = true;
    this.input.uninstall();
    if (import.meta.env.DEV && this._stats) {
      if (this._stats.dom && this._stats.dom.parentNode) {
        this._stats.dom.parentNode.removeChild(this._stats.dom);
      }
      this._stats = null;
    }
    if (import.meta.env.DEV && this.movementDebug) {
      this.movementDebug.dispose();
      this.movementDebug = null;
    }
    if (import.meta.env.DEV && this.aiDebug) {
      this.aiDebug.dispose();
      this.aiDebug = null;
    }
    if (this._offRadioBanner) {
      this._offRadioBanner();
      this._offRadioBanner = null;
    }
    this.audioManager?.disposeReactiveNewsListeners?.();
    this.phoneController?.dispose?.();
    this.shopController?.dispose?.();
    this.encounterController?.dispose?.();
    this.worldLoopController?.dispose?.();
    this.turfWarController?.dispose?.();
    this.photoModeController?.dispose?.();
    this.careerCloudController?.dispose?.();
    this.streetEventSystem?.dispose?.();
    this.cityServices?.dispose?.();
    this.sideGigSystem?.dispose?.();
    this.streetRaceSystem?.dispose?.();
    this.vaultHeistSystem?.dispose?.();
    this.worldTriggers?.dispose?.();
    this.airSeaRaceSystem?.dispose?.();
    this.worldInteractables?.dispose?.();
    this.destructibleProps?.dispose?.();
    this.cassetteHunt?.dispose?.();
    this.bountyConvoy?.dispose?.();
    this.trailEffects?.dispose?.();
    this.ambientTrafficLife?.dispose?.();
    this.ghostSystem?.dispose?.();
    this.fuelSystem?.dispose?.();
    this.jukeboxSystem?.dispose?.();
    if (this.weaponWheel) this.weaponWheel.uninstall();
    if (this.combat) this.combat.uninstall();
    if (this.touchControls) this.touchControls.dispose();
    if (this.focusManager) this.focusManager.uninstall();
    if (this.weather) this.weather.dispose();
    if (this.particles) this.particles.dispose();
    if (this.physics) this.physics.dispose();
    if (this.interiorManager) this.interiorManager.dispose();
    if (this.worldBuilder) this.worldBuilder.dispose();
    if (this.streamer) this.streamer.dispose();
    for (const pm of [this.pedestrianBodyMesh, this.pedestrianHeadMesh, this.pedestrianHatMesh, this.pedestrianUmbrellaMesh]) {
      if (pm) {
        this.renderer.scene?.remove?.(pm);
        pm.geometry?.dispose?.();
        pm.material?.dispose?.();
      }
    }
    this.pedestrianBodyMesh = null;
    this.pedestrianHeadMesh = null;
    this.pedestrianHatMesh = null;
    this.pedestrianUmbrellaMesh = null;
    if (this._onSkipAttract) {
      window.removeEventListener('keydown', this._onSkipAttract);
      window.removeEventListener('pointerdown', this._onSkipAttract);
      window.removeEventListener('touchstart', this._onSkipAttract);
      this._onSkipAttract = null;
    }
    window.removeEventListener('keydown', this._onKeyDownDirect);
    window.removeEventListener('keyup', this._onKeyUpDirect);
    window.removeEventListener('resize', this._resizeBound);
    if (this._onVisibilityChange) document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.renderer.dispose();
  }

  /**
   * Find a clear spawn position for the player after buildings are placed.
   * @returns {THREE.Vector3} A clear spawn position
   */
  findClearSpawnPosition() {
    const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

    // Try the center plaza first (always clear of buildings)
    const center = new THREE.Vector3(0, 0, 0);
    if (!this.worldBuilder.collidesWithBuildings(center, 2.0)) {
      return center;
    }

    // Try random positions in the playable area with multiple radii
    for (let attempt = 0; attempt < 200; attempt++) {
      const radius = 40 + Math.random() * 60; // search radius expands over attempts
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const pos = v3(x, 0, z);
      if (!this.worldBuilder.collidesWithBuildings(pos, 2.0)) {
        return pos;
      }
    }

    // Fallback: return center elevated above ground to avoid building collision
    return new THREE.Vector3(0, 5, 0);
  }
}

export function createApp(canvas, ui, mapSystem, settings) {
  app = new GameApp(canvas, ui, mapSystem, settings);
  return app;
}

export function getApp() { return app; }
