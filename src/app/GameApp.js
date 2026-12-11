import * as THREE from 'three';
import { FixedTimer, clamp, lerp } from '../engine/Time.js';
import { Renderer } from '../engine/Renderer.js';
import { CameraController } from '../engine/CameraController.js';
import { WeatherSystem } from '../engine/WeatherSystem.js';
import { ParticleEffects } from '../engine/ParticleEffects.js';
import { PhysicsWorld } from '../engine/PhysicsWorld.js';
import { RagdollPool } from '../engine/RagdollPool.js';
import { SpatialGrid2D } from '../engine/SpatialGrid.js';
import { SeededRandom, SIM_SEEDS } from '../engine/SeededRandom.js';
import { WorldBuilder } from '../world/WorldBuilder.js';
import { makeHumanoid, makeCar, makeVehicleMesh, CharacterController, VehicleController, resolveVehicleExitPosition } from '../actors/CharacterController.js';
import { MOVEMENT_CONFIG } from '../data/movement-config.js';
import { applyOutfitToHumanoid, characterOutfitCatalog } from '../actors/CharacterModel.js';
import { disposeObject3DResources } from '../world/WorldStreamer.js';
import { CharacterAnimator } from '../actors/CharacterAnimator.js';
import { makeBoat, BoatController } from '../actors/BoatController.js';
import { makePlane, AircraftController } from '../actors/AircraftController.js';
import { PoliceController } from '../actors/PoliceController.js';
import { PedestrianAI } from '../actors/PedestrianAI.js';
import { TrafficAISystem } from '../actors/TrafficAISystem.js';
import { MissionSystem, markerAnimate } from '../gameplay/MissionSystem.js';
import { wantedSystem } from '../gameplay/WantedSystem.js';
import { TrafficLawSystem } from '../gameplay/TrafficLawSystem.js';
import { SaveManager } from '../persistence/SaveManager.js';
import { InputManager } from './InputManager.js';
import { CameraSettings } from './CameraSettings.js';
import { eventBus } from './EventBus.js';
import { HUD } from '../ui/HUD.js';
import { Minimap } from '../ui/Minimap.js';
import { DialogueSystem } from '../ui/Dialogue.js';
import { getMission, getMissionIds, isMissionUnlocked } from '../data/missions/index.js';
import { getVehicleDef, vehicleCatalog } from '../data/vehicles/vehicle-catalog.js';
import { getVehiclePrice, getPaintColor, getSafehouses, shopCatalog } from '../data/economy/shop-catalog.js';
import { getWeapon, getTargetHealth, equipmentCatalog } from '../data/combat/equipment-catalog.js';
import { EconomySystem, IMPOUND_RELEASE_FEE } from '../gameplay/economy/EconomySystem.js';
import { CombatSystem } from '../gameplay/combat/CombatSystem.js';
import { SafehouseSystem } from '../gameplay/economy/SafehouseSystem.js';
import { CollectiblesSystem } from '../gameplay/CollectiblesSystem.js';
import { DISTRICTS, getDistrictForPos, buildJunctions, updateJunctionLights } from '../world/RoadNetwork.js';
import { audio } from '../audio/AudioSystem.js';
import { AudioManager } from '../audio/AudioManager.js';
import { TouchControls } from '../ui/TouchControls.js';
import { WorldStreamer } from '../world/WorldStreamer.js';
import { createInteriorManager } from '../world/InteriorSystem.js';
import { DayNightSystem } from '../engine/DayNightSystem.js';

let app = null;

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
    this.characterAnimator = new CharacterAnimator(this.player);
    this.movementDebug = null;
    this.aiDebug = null;
    if (import.meta.env.DEV) {
      import('../ui/debug/MovementDebugOverlay.js').then(({ MovementDebugOverlay }) => {
        if (!this._disposed) this.movementDebug = new MovementDebugOverlay();
      }).catch(() => {});
      import('../ui/debug/AIDebugOverlay.js').then(({ AIDebugOverlay }) => {
        if (!this._disposed) this.aiDebug = new AIDebugOverlay(this.renderer.scene);
      }).catch(() => {});
    }
    this.playerOutfit = 'outfit.default';
    this._applyOutfit = (outfitId) => {
      if (!this.player) return;
      const targetId = outfitId || 'outfit.default';
      if (this.player.userData && this.player.userData.rig) {
        const applied = applyOutfitToHumanoid(this.player, targetId);
        this.playerOutfit = applied.id;
        if (this.economy) this.economy.setActiveOutfit(this.playerOutfit);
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
    this.vehicle = new VehicleController(this.playerCar, this.worldBuilder, coupeDef, this.physics);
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

    // Combat system (melee, damage, health, equipment)
    /** @type {CombatSystem|null} Combat system */
    this.combat = null;

    // Audio manager (buses, music, radio, ambience, spatial, ducking, mix)
    /** @type {AudioManager|null} Audio manager */
    this.audioManager = null;

    this.policeCar = makeCar(0x263c60, true);
    this.policeCar.visible = false;
    this.renderer.scene.add(this.policeCar);
    /** @type {PoliceController} Police controller */
    this.police = new PoliceController(this);
    this.police.addUnit(this.policeCar);
    for (let i = 0; i < 5; i++) {
      const extraUnit = makeCar(0x263c60, true);
      extraUnit.visible = false;
      this.renderer.scene.add(extraUnit);
      this.police.addUnit(extraUnit);
    }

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

    // Mission
    /** @type {MissionSystem} Mission system */
    this.mission = new MissionSystem();
    this.renderer.scene.add(this.mission.getContact());
    this.renderer.scene.add(this.mission.getCheckpointMarker());

    // UI systems
    /** @type {HUD} HUD system */
    this.hud = new HUD(ui);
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
    this._onKeyDownDirect = (e) => { this._keys[e.code] = true; };
    this._onKeyUpDirect = (e) => { this._keys[e.code] = false; };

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
    /** @type {number} Minimap update timer */
    this._minimapTimer = 0;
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
      this._wireUI();
      this.worldBuilder.build();
      this.physics.initStreetProps(SIM_SEEDS.props);
      await this.physics.init().catch((err) => { console.warn('Rapier WASM init fallback:', err); });
      this.streamer = new WorldStreamer(this.renderer.scene);
      this.streamer.bindChunkMeshGroups(this.worldBuilder.getChunkGroups(), this.worldBuilder.getChunkDetailGroups());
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
      this.combat = new CombatSystem(this);
      this.character.setCoverSystem(this.combat.coverSystem);
      this.combat.install();
      this.audioManager = new AudioManager();
      this.audioManager.setSubtitleListener((cue) => {
        if (this.subtitleOverlay) this.subtitleOverlay.pushCue(cue);
      });
      this._strideTimer = 0;
      this._pendingMissionOffer = null;
      this._virtualKeys = Object.create(null);
      this.touchControls = new TouchControls(this.ui.touchControls, {
        onVehicle: () => this.toggleVehicle(),
        onInteract: () => this.interact(),
        onCover: () => this.combat?.toggleCover?.(),
        onMap: () => {
          if (this.mapSystem) this.mapSystem.isVisible() ? this.mapSystem.hide() : this.mapSystem.show();
        },
      });
      this.loadGame();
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
      console.error('Solara Bay failed to initialize:', err);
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
      document.body.dataset.state = 'playing';
      return;
    }

    document.body.dataset.state = 'title';
    let seen = false;
    try {
      seen = localStorage.getItem(this._introSeenKey) === '1';
    } catch {
      seen = false;
    }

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
    try {
      localStorage.setItem(this._introSeenKey, '1');
    } catch {
      // Ignore storage errors
    }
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
      return this.interiorManager.getActiveTitle().toUpperCase();
    }
    return getDistrictForPos(pos.x, pos.z);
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
    this.trafficBodyMesh.instanceMatrix.needsUpdate = true;
    this.trafficCabinMesh.instanceMatrix.needsUpdate = true;
    if (this.trafficBodyMesh.instanceColor) this.trafficBodyMesh.instanceColor.needsUpdate = true;
    this.renderer.scene.add(this.trafficBodyMesh, this.trafficCabinMesh, this.trafficHeadlightMesh, this.trafficTaillightMesh);
  }

  addPedestrians() {
    const count = 18;
    const clothing = [0xb45e51, 0x476b8b, 0xd0ae74, 0x647c5f, 0x8d75a4, 0x4d5968];
    this.pedestrianBodyMesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.22, .62, 3, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }), count);
    this.pedestrianHeadMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.17, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd5a47f, roughness: .88 }), count);
    const npcs = this.pedestrianAI.spawn(count);
    const tempObject = new THREE.Object3D();
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      npc.health = getTargetHealth('pedestrian');
      tempObject.position.set(npc.position.x, .53, npc.position.z); tempObject.rotation.set(0, npc.direction, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); this.pedestrianBodyMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(npc.position.x, 1.17, npc.position.z); tempObject.updateMatrix(); this.pedestrianHeadMesh.setMatrixAt(i, tempObject.matrix);
      this.pedestrianBodyMesh.setColorAt(i, new THREE.Color(clothing[i % clothing.length]));
    }
    this.pedestrianBodyMesh.instanceMatrix.needsUpdate = true; this.pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
    if (this.pedestrianBodyMesh.instanceColor) this.pedestrianBodyMesh.instanceColor.needsUpdate = true;
    this.renderer.scene.add(this.pedestrianBodyMesh, this.pedestrianHeadMesh);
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
      const mesh = makeVehicleMesh(spot.defId, def.color, false);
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
    for (let i = 0; i < this.skyRings.rings.length; i++) {
      const r = this.skyRings.rings[i];
      r.rotation.z += dt * 0.75;
      const isTarget = this.skyRings.active ? i === this.skyRings.index : i === 0;
      r.material.emissiveIntensity = isTarget ? 2.1 : 0.35;
      r.material.color.setHex(isTarget ? 0x00f0ff : 0xffa852);
      r.material.emissive.setHex(isTarget ? 0x00b8d4 : 0x883a10);
    }
    if (!this.playerState.inPlane || !this.planeMesh) return;
    const pos = this.planeMesh.position;

    if (!this.skyRings.active) {
      const first = this.skyRings.rings[0];
      if (first && pos.distanceTo(first.position) < 9.5) {
        this.skyRings.active = true;
        this.skyRings.index = 1;
        this.skyRings.timer = 60;
        audio.playBeep(680, 'triangle', 0.14);
        this.hud.toast('SUNFIELD SKY TOUR · FLY THROUGH ALL 5 RINGS IN 60S');
      }
      return;
    }

    this.skyRings.timer -= dt;
    if (this.skyRings.timer <= 0) {
      this.skyRings.active = false;
      this.skyRings.index = 0;
      audio.playBeep(190, 'sawtooth', 0.22);
      this.hud.toast('SKY TOUR TIME EXPIRED');
      return;
    }

    const target = this.skyRings.rings[this.skyRings.index];
    if (target && pos.distanceTo(target.position) < 9.5) {
      this.skyRings.index++;
      audio.playBeep(740 + this.skyRings.index * 55, 'triangle', 0.12);
      if (this.skyRings.index >= this.skyRings.rings.length) {
        this.skyRings.active = false;
        this.skyRings.index = 0;
        const reward = 850;
        this.economy.addCash(reward);
        this.playerState.cash = this.economy.getCash();
        this.hud.toast(`SKY TOUR COMPLETE · +$${reward}`);
        this.saveGame();
      } else {
        this.hud.toast(`SKY RING ${this.skyRings.index}/${this.skyRings.rings.length} · ${Math.ceil(this.skyRings.timer)}S LEFT`);
      }
    }
  }

  /**
   * Update regatta buoy animations and race state.
   * @param {number} dt - Delta time in seconds
   */
  updateRegatta(dt) {
    // Animate buoys
    for (let i = 0; i < this.regatta.buoys.length; i++) {
      const b = this.regatta.buoys[i];
      b.position.y = 0.55 + Math.sin(this.totalTime * 2.4 + i) * 0.16;
      const isTarget = this.regatta.active ? i === this.regatta.index : i === 0;
      b.material.emissiveIntensity = isTarget ? 2.1 : 0.35;
      b.material.color.setHex(isTarget ? 0x00f0ff : 0xff6a3d);
      b.material.emissive.setHex(isTarget ? 0x00b8d4 : 0x882210);
    }

    if (!this.playerState.inBoat) return;
    const pos = this.boatMesh.position;

    if (!this.regatta.active) {
      const startBuoy = this.regatta.buoys[0];
      if (startBuoy && Math.hypot(pos.x - startBuoy.position.x, pos.z - startBuoy.position.z) < 7.5) {
        this.regatta.active = true;
        this.regatta.index = 1;
        this.regatta.timer = 45;
        audio.playBeep(660, 'triangle', 0.15);
        this.hud.toast('SOLARA BAY REGATTA · HIT ALL 5 BUOYS IN 45S');
      }
      return;
    }

    this.regatta.timer -= dt;
    if (this.regatta.timer <= 0) {
      this.regatta.active = false;
      this.regatta.index = 0;
      audio.playBeep(180, 'sawtooth', 0.25);
      this.hud.toast('REGATTA TIME EXPIRED');
      return;
    }

    const targetBuoy = this.regatta.buoys[this.regatta.index];
    if (targetBuoy && Math.hypot(pos.x - targetBuoy.position.x, pos.z - targetBuoy.position.z) < 7.5) {
      this.regatta.index++;
      audio.playBeep(720 + this.regatta.index * 60, 'triangle', 0.12);
      if (this.regatta.index >= this.regatta.buoys.length) {
        this.regatta.active = false;
        this.regatta.index = 0;
        const reward = 650;
        this.economy.addCash(reward);
        this.playerState.cash = this.economy.getCash();
        this.economy.changeReputation('faction.street-racers', 4);
        this.hud.toast(`REGATTA COMPLETE · +$${reward}`);
        this.saveGame();
      } else {
        this.hud.toast(`BUOY ${this.regatta.index}/${this.regatta.buoys.length} · ${Math.ceil(this.regatta.timer)}S LEFT`);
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

  _mountVehicleInstance(mesh, defId, pos, yaw, parkedRecord = null, healthOverride = null) {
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

    this.vehicle = new VehicleController(this.playerCar, this.worldBuilder, def, this.physics, upgrades);
    this.vehicle.state = this.carState;
    this.vehicle.takeDamage(0);
    this.vehicle.setEngine(true);

    if (Array.isArray(this.playerCar.userData.paintMeshes)) {
      this.playerCar.userData.baseColor = paintHex;
      if (!this.carState.destroyed) {
        for (const pm of this.playerCar.userData.paintMeshes) {
          if (pm && pm.material) pm.material.color.setHex(paintHex);
        }
      }
    }

    if (owned) this.economy.setActiveVehicle(defId);

    this.playerState.inVehicle = true;
    if (this.combat) {
      this.combat.interruptAttack({ cancelReload: true });
      this.combat.coverSystem.exitCover();
    }
    this.player.visible = false;
    if (typeof this.vehicle.triggerDoor === 'function') {
      this.vehicle.triggerDoor(0.55, 'driver');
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
    if (this.playerState.inPlane && this.planeMesh) {
      if (this.planeMesh.position.y > 4.0) {
        this.hud.toast('LAND NEAR GROUND TO EXIT PLANE');
        return;
      }
      this.playerState.inPlane = false;
      this.aircraft.setActive(false);
      const pPos = this.planeMesh.position;
      this.player.position.set(clamp(pPos.x, -230, 230), Math.max(0, pPos.y), clamp(pPos.z + 4.2, -210, 210));
      this.playerState.yaw = this.aircraft.state.yaw;
      this.player.visible = true;
      this.cameraController.setAiming(false);
      this.cameraController.setInVehicle(false);
      this.hud.toast('EXITED SUNBIRD SEAPLANE');
      return;
    }
    if (this.playerState.inBoat) {
      this.playerState.inBoat = false;
      this.boat.state.active = false;
      // Disembark onto promenade if close, otherwise nearest shoreline point
      const safeX = clamp(this.boatMesh.position.x + 12, -118, -104);
      const safeZ = clamp(this.boatMesh.position.z, -110, 110);
      this.player.position.set(safeX, 0, safeZ);
      this.playerState.yaw = this.boat.state.yaw;
      this.player.visible = true;
      this.cameraController.setAiming(false);
      this.cameraController.setInVehicle(false);
      if (this.characterAnimator) this.characterAnimator.triggerOneShot('exit_vehicle', 0.35);
      this.hud.toast('YOU LEFT THE SPEEDBOAT');
      return;
    }
    if (this.playerState.inVehicle) {
      this.playerState.inVehicle = false;
      const exitRes = resolveVehicleExitPosition(
        this.playerCar.position,
        this.carState.yaw,
        this.worldBuilder,
        this.parkedVehicles,
      );
      this.player.position.copy(exitRes.position);
      this.playerState.yaw = this.carState.yaw;
      this.player.visible = true;
      this.playerCar.userData.playerInCar = false;
      if (this.playerCar.userData.defId && this.economy.ownsVehicle(this.playerCar.userData.defId)) {
        this.economy.setVehicleHealth(this.playerCar.userData.defId, this.carState.health);
      }
      if (this.vehicle && typeof this.vehicle.triggerDoor === 'function') {
        this.vehicle.triggerDoor(0.55, exitRes.doorSide);
      }
      this.cameraController.setAiming(false);
      this.cameraController.setInVehicle(false);
      if (this.characterAnimator) this.characterAnimator.triggerOneShot('exit_vehicle', 0.35);
      this.hud.toast('YOU LEFT THE VEHICLE');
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
      this.playerState.inVehicle = true;
      if (this.combat) {
        this.combat.interruptAttack({ cancelReload: true });
        this.combat.coverSystem.exitCover();
      }
      this.player.visible = false;
      this.playerCar.userData.playerInCar = true;
      this.carState.velocity = 0;
      if (this.vehicle && typeof this.vehicle.triggerDoor === 'function') {
        this.vehicle.triggerDoor(0.55, 'driver');
      }
      this.cameraController.setInVehicle(true);
      if (this.characterAnimator) this.characterAnimator.triggerOneShot('enter_vehicle', 0.28);
      this.vehicle.setEngine(true);
      if (wantedSystem.notifyVehicleChanged(defId, !wantedSystem.hasPoliceLOS)) {
        this.playerState.wanted = wantedSystem.getLevel();
        this.hud.setWanted(this.playerState.wanted);
        this.hud.toast('VEHICLE SWAPPED OUT OF SIGHT · HEAT REDUCED');
      } else {
        this.hud.toast('VEHICLE ACQUIRED');
      }
    } else if (this.planeMesh && this.player.position.distanceTo(this.planeMesh.position) < 6.0) {
      this.cameraController.setAiming(false);
      this.playerState.inPlane = true;
      if (this.combat) {
        this.combat.interruptAttack({ cancelReload: true });
        this.combat.coverSystem.exitCover();
      }
      this.player.visible = false;
      this.aircraft.setActive(true);
      this.cameraController.setInVehicle(true);
      this.hud.toast('SUNBIRD SEAPLANE · HOLD W TO ACCELERATE, SHIFT TO CLIMB');
    } else if (this.player.position.distanceTo(this.boatMesh.position) < MOVEMENT_CONFIG.vehicle.boatEnterRange) {
      this.cameraController.setAiming(false);
      this.playerState.inBoat = true;
      if (this.combat) {
        this.combat.interruptAttack({ cancelReload: true });
        this.combat.coverSystem.exitCover();
      }
      this.player.visible = false;
      this.boat.state.active = true;
      this.boat.state.velocity = 0;
      this.cameraController.setInVehicle(true);
      if (this.characterAnimator) this.characterAnimator.triggerOneShot('enter_vehicle', 0.28);
      this.hud.toast('SPEEDBOAT BOARDED · HIT CYAN BUOY TO RACE');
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
          this._mountVehicleInstance(parked.mesh, parked.defId, parked.position.clone(), parked.yaw, parked);
          this.hud.toast(lawRes.heatReported ? `RESTRICTED LOT ALERT · ${getVehicleDef(parked.defId).name}` : `BORROWED · ${getVehicleDef(parked.defId).name}`);
          return;
        }
        this.switchVehicle(parked);
        return;
      }

      const trIdx = this._findNearbyTrafficIndex(this.player.position, MOVEMENT_CONFIG.vehicle.enterRange);
      if (trIdx >= 0) {
        const tr = this.traffic[trIdx];
        const district = this.districtFor(tr.position);
        const witnesses = this._collectLawWitnesses(tr.position);
        const lawRes = this.trafficLaw.evaluateVehicleEntry({
          occupied: true,
          owned: false,
          district,
          pos: tr.position,
          witnesses,
          wantedSystem,
        });
        this.hud.setLawStatus(this.trafficLaw.getHudLabel());
        tr.hijacked = true;
        tr.speed = 0;
        // Eject driver into nearby pedestrian list as fleeing witness
        if (this.pedestrianAI && typeof this.pedestrianAI.getNPCs === 'function') {
          const driverNpc = this.pedestrianAI.getNPCs().find((n) => !n.dead);
          if (driverNpc) {
            driverNpc.position.set(tr.position.x + Math.cos(tr.yaw) * 2.2, 0, tr.position.z - Math.sin(tr.yaw) * 2.2);
            driverNpc.state = 'flee';
            driverNpc.stateTimer = 7.0;
            driverNpc.fleeFrom = tr.position.clone();
          }
        }
        const stolenMesh = makeVehicleMesh('vehicle.sedan', tr.color || 0x7396a6, false);
        this._mountVehicleInstance(stolenMesh, 'vehicle.sedan', tr.position.clone(), tr.yaw, null, 100);
        this.hud.toast(lawRes.heatReported ? 'VEHICLE HIJACKED · WITNESS ALERTED POLICE' : 'VEHICLE HIJACKED');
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
    // Only allow switching to owned vehicles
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

  /**
   * Open the vehicle shop screen.
   */
  openVehicleShop() {
    if (!this.ui.shopScreen || !this.ui.shopItems) return;
    if (document.pointerLockElement) document.exitPointerLock();
    this.paused = true;
    this._shopMode = 'shop';
    this.ui.shopScreen.classList.remove('hidden');
    this._renderShop('shop');
    if (this.focusManager) this.focusManager.activate(this.ui.shopScreen);
  }

  /**
   * Open the property wardrobe screen for outfit selection & purchases.
   */
  openWardrobe() {
    if (!this.ui.shopScreen || !this.ui.shopItems) return;
    if (document.pointerLockElement) document.exitPointerLock();
    this.paused = true;
    this._shopMode = 'wardrobe';
    this.ui.shopScreen.classList.remove('hidden');
    this._renderShop('wardrobe');
    if (this.focusManager) this.focusManager.activate(this.ui.shopScreen);
  }

  /**
   * Close the vehicle shop screen.
   */
  closeShop() {
    if (this.ui.shopScreen) this.ui.shopScreen.classList.add('hidden');
    if (this.focusManager && this.ui.shopScreen) this.focusManager.deactivate(this.ui.shopScreen);
    this.paused = false;
  }

  /**
   * Render the vehicle shop & wardrobe UI.
   * @private
   */
  _renderShop(mode = this._shopMode || 'shop') {
    const { ui } = this;
    if (!ui.shopItems) return;
    const cash = this.economy.getCash();
    if (ui.shopCash) ui.shopCash.textContent = `$${Math.round(cash).toLocaleString('en-US')}`;
    ui.shopItems.innerHTML = '';

    const addSection = (title) => {
      const h = document.createElement('div');
      h.className = 'group-title';
      h.textContent = title;
      ui.shopItems.appendChild(h);
    };

    const renderWardrobeSection = () => {
      addSection('Safehouse Wardrobe & Outfits');
      for (const outfit of characterOutfitCatalog) {
        const owned = this.economy.ownsOutfit(outfit.id);
        const equipped = this.playerOutfit === outfit.id;
        const row = document.createElement('div');
        row.className = 'shop-item';
        row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${outfit.name}</span><span class="shop-item-desc">${outfit.description}</span></div>`;
        const btn = document.createElement('button');
        btn.className = 'shop-btn';
        if (owned) {
          btn.textContent = equipped ? 'EQUIPPED' : 'EQUIP';
          btn.disabled = equipped;
          btn.addEventListener('click', () => {
            this._applyOutfit(outfit.id);
            this.hud.toast(`OUTFIT · ${outfit.name.toUpperCase()}`);
            this.saveGame();
            this._renderShop(mode);
          });
        } else {
          btn.textContent = `BUY $${outfit.cost}`;
          btn.disabled = cash < outfit.cost;
          btn.addEventListener('click', () => {
            const res = this.economy.buyOutfit(outfit.id);
            if (res.success) {
              this._applyOutfit(outfit.id);
              this.hud.toast(`OUTFIT UNLOCKED · ${outfit.name.toUpperCase()}`);
              this.updateHUD();
              this.saveGame();
              this._renderShop(mode);
            }
          });
        }
        row.appendChild(btn);
        ui.shopItems.appendChild(row);
      }
    };

    if (mode === 'wardrobe') {
      renderWardrobeSection();
      return;
    }

    renderWardrobeSection();

    addSection('Vehicles');
    for (const [defId, def] of Object.entries(this.getAllVehicleDefs())) {
      const owned = this.economy.ownsVehicle(defId);
      const price = this.getVehicleShopPrice(defId);
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${def.name}</span><span class="shop-item-desc">Top Speed ${Math.round(def.maxSpeed * 3.6)} km/h</span></div>`;
      const btn = document.createElement('button');
      btn.className = 'shop-btn';
      btn.textContent = owned ? 'OWNED' : `BUY $${price}`;
      btn.disabled = owned || cash < price;
      btn.addEventListener('click', () => {
        const res = this.buyVehicle(defId);
        if (res.success) { this.saveGame(); this._renderShop(); }
      });
      row.appendChild(btn);
      ui.shopItems.appendChild(row);
    }

    addSection('Weapons & Gear');
    for (const w of Object.values(equipmentCatalog.weapons)) {
      const equipped = this.combat && this.combat.getWeaponId() === w.id;
      const row = document.createElement('div');
      row.className = 'shop-item';
      const ammoRec = (w.type === 'ranged' && this.combat) ? this.combat.getAmmoRecord(w.id) : null;
      const ammoDesc = ammoRec ? ` · Ammo ${ammoRec.mag}/${ammoRec.reserve}` : '';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${w.name}</span><span class="shop-item-desc">${w.description}${ammoDesc}</span></div>`;
      const actions = document.createElement('div');
      actions.className = 'shop-actions-col';
      const btn = document.createElement('button');
      btn.className = 'shop-btn';
      if (w.owned) {
        btn.textContent = equipped ? 'EQUIPPED' : 'EQUIP';
        btn.disabled = equipped;
        btn.addEventListener('click', () => {
          if (this.combat) this.combat.setWeapon(w.id);
          this.updateHUD();
          this.saveGame();
          this._renderShop();
        });
        actions.appendChild(btn);

        if (w.type === 'ranged' && this.combat) {
          const maxRes = w.maxReserveAmmo || 96;
          const packCost = w.ammoPackCost || 90;
          const packAmt = w.ammoPackAmount || 24;
          const ammoBtn = document.createElement('button');
          ammoBtn.className = 'shop-btn';
          ammoBtn.textContent = ammoRec.reserve >= maxRes ? 'AMMO FULL' : `+${packAmt} AMMO $${packCost}`;
          ammoBtn.disabled = ammoRec.reserve >= maxRes || cash < packCost;
          ammoBtn.addEventListener('click', () => {
            const res = this.combat.buyAmmo(w.id);
            if (res.success) {
              this.hud.toast(`RESUPPLIED · +${res.added} ROUNDS`);
              this.updateHUD();
              this.saveGame();
              this._renderShop();
            }
          });
          actions.appendChild(ammoBtn);
        }
      } else {
        btn.textContent = `BUY $${w.cost}`;
        btn.disabled = cash < w.cost;
        btn.addEventListener('click', () => {
          if (!this.combat) return;
          const res = this.combat.buyWeapon(w.id);
          if (res.success) {
            this.combat.setWeapon(w.id);
            this.hud.toast(`BOUGHT · ${w.name.toUpperCase()}`);
            this.updateHUD();
            this.saveGame();
            this._renderShop();
          }
        });
        actions.appendChild(btn);
      }
      row.appendChild(actions);
      ui.shopItems.appendChild(row);
    }

    const armorRow = document.createElement('div');
    armorRow.className = 'shop-item';
    const curArmor = Math.round(this.playerState.armor || 0);
    armorRow.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">Kevlar Vest</span><span class="shop-item-desc">Absorbs 75% of incoming combat damage · Current ${curArmor}%</span></div>`;
    const armorBtn = document.createElement('button');
    armorBtn.className = 'shop-btn';
    armorBtn.textContent = curArmor >= 100 ? 'ARMOR FULL' : 'BUY ARMOR $350';
    armorBtn.disabled = curArmor >= 100 || cash < 350;
    armorBtn.addEventListener('click', () => {
      if (!this.economy.spendCash(350)) return;
      this.playerState.cash = this.economy.getCash();
      this.playerState.armor = 100;
      this.hud.toast('ARMOR EQUIPPED · 100%');
      this.updateHUD();
      this.saveGame();
      this._renderShop(mode);
    });
    armorRow.appendChild(armorBtn);
    ui.shopItems.appendChild(armorRow);

    addSection('Garage & Impound');
    for (const [defId, def] of Object.entries(this.getAllVehicleDefs())) {
      if (!this.economy.ownsVehicle(defId)) continue;
      const isCurrent = this.playerCar && this.playerCar.userData.defId === defId;
      const curHealth = isCurrent ? this.carState.health : this.economy.getVehicleHealth(defId);
      const maxHealth = def.health || 100;
      const stored = this.economy.isVehicleStored(defId);
      const impounded = this.economy.isVehicleImpounded(defId);
      const statusText = impounded ? 'IMPOUNDED' : (stored ? 'STORED IN GARAGE' : (isCurrent ? 'ACTIVE' : 'PARKED NEARBY'));
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${def.name}</span><span class="shop-item-desc">${statusText} · Integrity ${Math.round(curHealth)}/${maxHealth}</span></div>`;
      const actions = document.createElement('div');
      actions.className = 'customization-sub';

      if (impounded) {
        const relBtn = document.createElement('button');
        relBtn.className = 'shop-btn';
        relBtn.textContent = `RELEASE $${IMPOUND_RELEASE_FEE}`;
        relBtn.disabled = cash < IMPOUND_RELEASE_FEE;
        relBtn.addEventListener('click', () => {
          const res = this.economy.releaseImpound(defId);
          if (res.success) {
            this._spawnOrRetrieveOwnedVehicle(defId);
            this.hud.toast(`IMPOUND RELEASED · ${def.name}`);
            this.updateHUD();
            this.saveGame();
            this._renderShop(mode);
          }
        });
        actions.appendChild(relBtn);
      } else {
        if (curHealth < maxHealth) {
          const repairCost = this.economy.getRepairCost(defId, curHealth);
          const repBtn = document.createElement('button');
          repBtn.className = 'shop-btn';
          repBtn.textContent = `REPAIR $${repairCost}`;
          repBtn.disabled = cash < repairCost;
          repBtn.addEventListener('click', () => {
            const res = this.economy.repairVehicle(defId, curHealth);
            if (res.success) {
              if (isCurrent && this.vehicle) {
                const paintId = this.economy.getVehiclePaint(defId);
                const paintDef = paintId ? getPaintColor(defId, paintId) : null;
                this.vehicle.repair(paintDef ? paintDef.color : def.color);
              }
              this.hud.toast(`REPAIRED ${def.name} · $${res.cost}`);
              this.updateHUD();
              this.saveGame();
              this._renderShop(mode);
            }
          });
          actions.appendChild(repBtn);
        }

        const stBtn = document.createElement('button');
        stBtn.className = 'shop-btn';
        stBtn.textContent = stored ? 'RETRIEVE' : 'STORE';
        stBtn.addEventListener('click', () => {
          if (stored) {
            const res = this.economy.retrieveVehicle(defId);
            if (res.success) {
              this._spawnOrRetrieveOwnedVehicle(defId);
              this.hud.toast(`RETRIEVED · ${def.name}`);
              this.saveGame();
              this._renderShop(mode);
            }
          } else {
            this.economy.storeVehicle(defId, curHealth);
            if (isCurrent) {
              this.playerState.inVehicle = false;
              this.player.visible = true;
              this.playerCar.visible = false;
              this.cameraController.setInVehicle(false);
            } else {
              const p = this.parkedVehicles.find((v) => v.defId === defId);
              if (p && p.mesh) p.mesh.visible = false;
            }
            this.hud.toast(`STORED · ${def.name}`);
            this.saveGame();
            this._renderShop(mode);
          }
        });
        actions.appendChild(stBtn);
      }

      row.appendChild(actions);
      ui.shopItems.appendChild(row);
    }

    addSection('Vehicle Customization');
    for (const [defId, def] of Object.entries(this.getAllVehicleDefs())) {
      if (!this.economy.ownsVehicle(defId)) continue;
      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${def.name}</span><span class="shop-item-desc">Current Paint · ${this.economy.getVehiclePaint(defId) || 'Default'}</span></div>`;
      row.appendChild(this._makePaintSwatches(defId, cash));
      row.appendChild(this._makeUpgradeTiers(defId, cash));
      ui.shopItems.appendChild(row);
    }
  }

  _spawnOrRetrieveOwnedVehicle(defId) {
    const def = getVehicleDef(defId);
    const spawnPos = this.garagePos ? new THREE.Vector3(this.garagePos.x + 6, 0, this.garagePos.z + 6) : new THREE.Vector3(-39, 0, 8);
    if (this.playerCar && this.playerCar.userData.defId === defId) {
      this.playerCar.position.copy(spawnPos);
      this.playerCar.rotation.set(0, 0, 0);
      this.playerCar.visible = true;
      if (this.vehicle) {
        this.vehicle.applyUpgrades(this.economy.getUpgradeBonuses(defId));
        this.vehicle.repair(def.color);
      }
      return;
    }
    const existing = this.parkedVehicles.find((p) => p.defId === defId);
    if (existing) {
      existing.position.copy(spawnPos);
      existing.mesh.position.copy(spawnPos);
      existing.mesh.visible = true;
      return;
    }
    const mesh = makeVehicleMesh(defId, def.color, false);
    mesh.position.copy(spawnPos);
    mesh.userData.defId = defId;
    this.renderer.scene.add(mesh);
    this.parkedVehicles.push({ mesh, defId, position: spawnPos.clone(), yaw: 0 });
    this._syncCameraVehicleColliders();
  }

  /**
   * Build paint color swatches for a vehicle.
   * @private
   */
  _makePaintSwatches(vehicleId, cash) {
    const colors = shopCatalog.paintColors[vehicleId];
    if (!colors) return document.createDocumentFragment();
    const wrap = document.createElement('div');
    wrap.className = 'customization-sub';
    const label = document.createElement('div');
    label.className = 'shop-item-desc';
    label.textContent = 'PAINT';
    wrap.appendChild(label);
    for (const c of colors) {
      const owned = this.economy.ownsPaint(vehicleId, c.id);
      const btn = document.createElement('button');
      btn.className = 'shop-btn';
      btn.textContent = owned ? c.name : `BUY $${c.cost}`;
      btn.disabled = owned || cash < c.cost;
      if (!owned && c.cost === 0) btn.disabled = false;
      btn.addEventListener('click', () => {
        const res = this.economy.buyPaint(vehicleId, c.id);
        if (res.success) {
          this._applyVehiclePaint(vehicleId, c.color);
          this.hud.toast(`PAINT · ${c.name.toUpperCase()}`);
          this.saveGame();
          this._renderShop();
        } else {
          const reasons = { insufficient_funds: 'NOT ENOUGH CASH', already_owned: 'ALREADY OWNED' };
          this.hud.toast(reasons[res.reason] || 'PURCHASE FAILED');
        }
      });
      wrap.appendChild(btn);
    }
    return wrap;
  }

  /**
   * Build upgrade tier buttons for a vehicle.
   * @private
   */
  _makeUpgradeTiers(vehicleId, cash) {
    const upgrades = shopCatalog.vehicleUpgrades[vehicleId];
    if (!upgrades) return document.createDocumentFragment();
    const wrap = document.createElement('div');
    wrap.className = 'customization-sub';
    const label = document.createElement('div');
    label.className = 'shop-item-desc';
    label.textContent = 'UPGRADES';
    wrap.appendChild(label);
    for (const [type, tiers] of Object.entries(upgrades)) {
      const current = this.economy.getUpgradeLevel(vehicleId, type);
      for (const tier of tiers) {
        const owned = current >= tier.level;
        const btn = document.createElement('button');
        btn.className = 'shop-btn';
        btn.textContent = owned ? `${type.toUpperCase()} L${tier.level} · OWNED` : `BUY ${type.toUpperCase()} L${tier.level} · $${tier.cost}`;
        btn.disabled = owned || cash < tier.cost;
        btn.addEventListener('click', () => {
          const res = this.economy.buyUpgrade(vehicleId, type, tier.level);
          if (res.success) {
            if (this.vehicle && this.playerCar?.userData?.defId === vehicleId) {
              this.vehicle.applyUpgrades(this.economy.getUpgradeBonuses(vehicleId));
            }
            this.hud.toast(`UPGRADE · ${type.toUpperCase()} LEVEL ${tier.level}`);
            this.saveGame();
            this._renderShop();
          } else {
            const reasons = { insufficient_funds: 'NOT ENOUGH CASH', already_owned: 'ALREADY OWNED', missing_prerequisite: 'MISSING PREREQUISITE' };
            this.hud.toast(reasons[res.reason] || 'PURCHASE FAILED');
          }
        });
        wrap.appendChild(btn);
      }
    }
    return wrap;
  }

  /**
   * Apply a paint color to the current vehicle if it matches the given vehicle ID.
   * @private
   */
  _applyVehiclePaint(vehicleId, color) {
    const applyTo = (mesh) => {
      if (!mesh || !mesh.userData) return;
      mesh.userData.baseColor = color;
      if (Array.isArray(mesh.userData.paintMeshes)) {
        for (const pm of mesh.userData.paintMeshes) {
          if (pm && pm.material) pm.material.color.setHex(color);
        }
      }
    };
    if (this.playerCar && this.playerCar.userData.defId === vehicleId) {
      applyTo(this.playerCar);
    }
    if (Array.isArray(this.parkedVehicles)) {
      for (const pv of this.parkedVehicles) {
        if (pv && pv.defId === vehicleId) applyTo(pv.mesh);
      }
    }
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

  /**
   * Buy a vehicle from the shop.
   * @param {string} vehicleId - Vehicle definition ID to buy
   * @returns {Object} Purchase result {success, reason}
   */
  buyVehicle(vehicleId) {
    const result = this.economy.buyVehicle(vehicleId);
    if (result.success) {
      this.hud.toast(`VEHICLE PURCHASED · ${getVehicleDef(vehicleId).name}`);
      this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
    } else {
      const reasons = { insufficient_funds: 'NOT ENOUGH CASH', already_owned: 'ALREADY OWNED' };
      this.hud.toast(reasons[result.reason] || 'PURCHASE FAILED');
    }
    return result;
  }

  /**
   * Repair the player's current vehicle.
   */
  repairVehicle() {
    if (!this.playerState.inVehicle) { this.hud.toast('GET IN A VEHICLE FIRST'); return; }
    const defId = this.playerCar.userData.defId || 'vehicle.coupe';
    const def = getVehicleDef(defId);
    const maxHealth = def.health || 100;
    if (this.carState.health >= maxHealth) { this.hud.toast('VEHICLE ALREADY IN GOOD ORDER'); return; }
    const cost = this.economy.ownsVehicle(defId)
      ? this.economy.getRepairCost(defId, this.carState.health)
      : Math.max(20, Math.ceil((maxHealth - this.carState.health) * 2));
    if (!this.economy.spendCash(cost)) { this.hud.toast(`NOT ENOUGH CASH · REPAIR COSTS $${cost}`); return; }
    if (this.economy.ownsVehicle(defId)) {
      this.economy.setVehicleHealth(defId, maxHealth);
    }
    const paintId = this.economy.ownsVehicle(defId) ? this.economy.getVehiclePaint(defId) : null;
    const paintDef = paintId ? getPaintColor(defId, paintId) : null;
    this.vehicle.repair(paintDef ? paintDef.color : def.color);
    this.playerState.cash = this.economy.getCash();
    this.hud.toast(`VEHICLE REPAIRED · $${cost}`);
    this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
    this.saveGame();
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
    if (this.garageMesh) this.garageMesh.visible = visible;
    if (this.mission) {
      if (this.mission.getContact()) this.mission.getContact().visible = visible;
      if (this.mission.getCheckpointMarker()) this.mission.getCheckpointMarker().visible = visible && this.mission.isActive();
    }
    if (this.safehouseSystem && Array.isArray(this.safehouseSystem.markers)) {
      for (const m of this.safehouseSystem.markers) m.visible = visible;
    }
  }

  enterInterior(interiorId) {
    if (!this.interiorManager || this.playerState.inVehicle || this.playerState.inBoat) return false;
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
  }

  exitInterior() {
    if (!this.interiorManager || !this.interiorManager.isInside()) return false;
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
      if (act.action === 'mission') {
        if (!this.mission.isActive()) {
          const nextMissionId = await this.getNextAvailableMissionId();
          await this.openMissionBrief(nextMissionId, { exitInteriorOnAccept: true });
        } else {
          this.hud.toast('JOB ALREADY IN PROGRESS · EXIT TO STREETS');
        }
        return;
      }
      return;
    }

    // Enter isolated 3D interior when on foot near one of the 4 Marina Crescent doorways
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
        this.hud.toast(`SAFEHOUSE · $${def.cost} TO PURCHASE`);
        if (this.economy.getCash() >= def.cost) {
          const result = this.economy.buySafehouse(def.id);
          if (result.success) {
            this.hud.toast(`SAFEHOUSE PURCHASED · ${def.name}`);
            this.safehouseSystem.updateMarkers();
          } else {
            this.hud.toast(`PURCHASE FAILED · ${result.reason}`);
          }
        }
        return;
      }
    }

    // Garage repair / vehicle & armory shop
    if (this.garagePos && pos.distanceTo(this.garagePos) < 7.5) {
      if (this.playerState.inVehicle) { this.repairVehicle(); return; }
      this.openVehicleShop();
      return;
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

    const contactPos = this.mission.getContactPosition();
    if (!this.mission.isActive() && contactPos && pos.distanceTo(new THREE.Vector3(...contactPos)) < 7.5) {
      const nextMissionId = await this.getNextAvailableMissionId();
      await this.openMissionBrief(nextMissionId);
      return;
    }
    if (this.mission.isActive()) this.hud.toast('FOLLOW THE PURPLE CHECKPOINT');
    else this.hud.toast('NOTHING TO INTERACT WITH HERE');
  }

  /**
   * Show the mission-start briefing card before committing to a contract.
   */
  async openMissionBrief(missionId = 'mission.marina-relay', { exitInteriorOnAccept = false } = {}) {
    if (this.mission.isActive()) return;
    const def = await getMission(missionId);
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
      const payout = Math.round((def.reward || 1000) * this.difficulty.rewardMultiplier);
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
    for (const id of getMissionIds()) {
      if (!this._completedMissions.includes(id) && await isMissionUnlocked(id, this._completedMissions)) {
        return id;
      }
    }
    return 'mission.marina-relay';
  }

  /**
   * Start a mission.
   * @async
   * @param {string} missionId - Mission definition ID to start
   */
  async startMission(missionId = 'mission.marina-relay') {
    if (this.mission.isActive()) return;
    const def = await getMission(missionId);
    if (!def) { this.hud.toast('MISSION DATA UNAVAILABLE'); return; }
    this.mission.loadDefinition(def);
    this.mission.start();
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
    wantedSystem.setWanted(def.heatOnStart || 1, 'mission_heat');
    this.playerState.wanted = wantedSystem.getLevel();
    this.hud.setWanted(this.playerState.wanted);
    this.police.spawnUnits(1, this.getFocusPosition(), new THREE.Vector3(-1, 0, 1).normalize());
    this.hud.toast(`JOB ACCEPTED · ${def.title}`);
    this.hud.updateMission(this.mission);
    // Show mission intro dialogue + synced voice subtitle cue
    const speaker = def.contactId === 'character.tessa-ward' ? 'Tessa Ward' : 'Rhea Solis';
    const introLine = def.introCopy || 'Good luck out there.';
    this.dialogue.say(speaker, introLine);
    if (this.audioManager) this.audioManager.playVoiceCue(speaker, introLine, 4.0);
    this.updatePrompt();
  }

  /**
   * Finish the current active mission and apply rewards.
   */
  finishMission() {
    const result = this.mission.finish();
    if (!result) return;
    if (this.pedestrianAI) {
      for (const npc of this.pedestrianAI.getNPCs()) {
        if (npc.missionCritical) this.pedestrianAI.markMissionCritical(npc, false);
      }
      this.pedestrianAI.protectedEntities.clear();
    }
    const hadHeat = wantedSystem.getLevel() > 0;
    const reward = Math.round(result.reward * this.difficulty.rewardMultiplier);
    this.playerState.cash += reward;
    wantedSystem.setWanted(0);
    this.playerState.wanted = 0;
    this.police.deactivateAll();
    this.hud.setWanted(wantedSystem.getLevel());
    this.hud.updateMission(this.mission);
    const def = this.mission.getDefinition();
    const copy = (def && def.completionCopy) ? def.completionCopy.replace('${cash}', reward.toLocaleString('en-US')) : `You cleared the mission and earned $${reward.toLocaleString('en-US')}.`;
    if (this.ui.completionTitle) this.ui.completionTitle.textContent = (def?.title || 'JOB COMPLETE').toUpperCase();
    this.ui.completionCopy.textContent = copy;
    if (this.ui.completionObjectives) {
      this.ui.completionObjectives.innerHTML = '';
      for (const obj of (def?.objectives || [])) {
        const li = document.createElement('li');
        li.textContent = `✓ ${obj.label || 'Objective cleared'}`;
        this.ui.completionObjectives.appendChild(li);
      }
    }
    if (this.ui.completionBonus) {
      this.ui.completionBonus.textContent = hadHeat ? 'HEAT EVADED' : 'CLEAN RUN · NO HEAT';
    }
    if (this.ui.completionReward) {
      this.ui.completionReward.textContent = `$${reward.toLocaleString('en-US')}`;
    }
    this.ui.complete.classList.remove('hidden');
    if (this.focusManager) this.focusManager.activate(this.ui.complete);
    this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
    // Track completed mission for unlock/prerequisite system
    if (def && !this._completedMissions.includes(def.id)) {
      this._completedMissions.push(def.id);
    }
    // Reputation gains on mission completion
    this.economy.changeReputation('faction.street-racers', 5);
    this.economy.changeReputation('faction.dockworkers', 3);
    // Show completion dialogue + synced voice subtitle cue
    const speaker = def?.contactId === 'character.tessa-ward' ? 'Tessa Ward' : 'Rhea Solis';
    const doneLine = `Nice work. Here's your $${reward.toLocaleString('en-US')}.`;
    this.dialogue.say(speaker, doneLine);
    if (this.audioManager) this.audioManager.playVoiceCue(speaker, doneLine, 3.6);
    if (this.combat) this.combat.coverSystem.exitCover();
    this.saveManager.save({
      cash: this.playerState.cash, health: this.playerState.health, armor: this.playerState.armor || 0,
      x: this.getFocusPosition().x, z: this.getFocusPosition().z,
      yaw: this.playerState.inVehicle ? this.carState.yaw : this.playerState.yaw,
      completed: this.mission.state.completed,
      completedMissions: this._completedMissions,
      ...(this.combat ? this.combat.toSaveData() : { ownedWeapons: ['weapon.bare-hands'], equippedWeapon: 'weapon.bare-hands' }),
      playerOutfit: this.playerOutfit || 'outfit.default',
      radioStation: this.radioStation || 'none',
      audioMix: this.audioManager ? this.audioManager.exportMixState() : null,
      ...this.cameraSettings.toSaveData(),
      ...this.collectibles.toSaveData(),
      ...this.economy.toSaveData(),
    });
  }

  /**
   * Get completed missions from save data.
   * @returns {Array} Completed mission ID array
   */
  _getCompletedMissions() {
    return this.saveManager.load()?.completedMissions || [];
  }

  /**
   * Fail the current active mission.
   */
  failMission() {
    this.mission.fail();
    if (this.pedestrianAI) {
      for (const npc of this.pedestrianAI.getNPCs()) {
        if (npc.missionCritical) this.pedestrianAI.markMissionCritical(npc, false);
      }
      this.pedestrianAI.protectedEntities.clear();
    }
    wantedSystem.setWanted(0);
    this.playerState.wanted = 0;
    this.police.deactivateAll();
    this.hud.setWanted(wantedSystem.getLevel());
    this.hud.updateMission(this.mission);
    this.hud.toast('JOB FAILED · TIME EXPIRED');
  }

  /**
   * Load saved game state.
   */
  loadGame() {
    const data = this.saveManager.load();
    if (!data) return;
    if (Number.isFinite(data.cash)) this.playerState.cash = clamp(data.cash, 0, 999999999);
    this.economy.fromSaveData(data);
    this.playerState.cash = this.economy.getCash();
    if (Number.isFinite(data.health)) this.playerState.health = clamp(data.health, 1, 100);
    if (Number.isFinite(data.armor)) this.playerState.armor = clamp(data.armor, 0, 100);
    if (Number.isFinite(data.x) && Number.isFinite(data.z)) {
      const pos = new THREE.Vector3(clamp(data.x, -115, 115), 0, clamp(data.z, -115, 115));
      if (!this.worldBuilder.collidesWithBuildings(pos, .8)) this.player.position.copy(pos);
    }
    if (Number.isFinite(data.yaw)) this.playerState.yaw = data.yaw;
    if (Number.isFinite(data.completed)) this.mission.state.completed = clamp(data.completed, 0, 999);
    if (Array.isArray(data.completedMissions)) {
      this._completedMissions = data.completedMissions;
    } else {
      this._completedMissions = [];
    }
    if (this.combat) {
      this.combat.fromSaveData(data);
    }
    if (this.collectibles) {
      this.collectibles.fromSaveData(data);
    }
    if (this.cameraSettings && data.cameraSensitivity !== undefined) {
      this.cameraSettings.fromSaveData(data);
    }
    // Persist the selected outfit so wardrobe choices survive save/load.
    const savedOutfit = typeof data.playerOutfit === 'string'
      ? data.playerOutfit
      : (typeof data.outfitId === 'string' ? data.outfitId : this.economy.getActiveOutfit());
    this.playerOutfit = savedOutfit || 'outfit.default';
    this._applyOutfit(this.playerOutfit);
    // Persist active vehicle upgrades, paint, and damage state
    const activeVehId = this.economy.getActiveVehicleId();
    if (activeVehId && this.playerCar && this.playerCar.userData.defId !== activeVehId) {
      const spot = this.parkedVehicles.find((p) => p.defId === activeVehId);
      if (spot && !this.economy.isVehicleStored(activeVehId)) {
        spot.mesh.visible = false;
      }
    }
    const carDefId = this.playerCar?.userData?.defId || 'vehicle.coupe';
    if (this.vehicle && this.economy.ownsVehicle(carDefId)) {
      this.vehicle.applyUpgrades(this.economy.getUpgradeBonuses(carDefId));
      const savedHealth = this.economy.getVehicleHealth(carDefId);
      const maxH = this.vehicle.def.health || 100;
      this.carState.health = savedHealth;
      this.vehicle.takeDamage(0);
      if (savedHealth < maxH) {
        this.vehicle.takeDamage(0);
      }
      const savedPaintId = this.economy.getVehiclePaint(carDefId);
      const paintDef = savedPaintId ? getPaintColor(carDefId, savedPaintId) : null;
      if (paintDef) this._applyVehiclePaint(carDefId, paintDef.color);
    }
    if (typeof data.radioStation === 'string') {
      this.radioStation = data.radioStation;
      const names = { none: 'OFF', 'radio.solara-fm': 'SOLARA FM', 'radio.marina-waves': 'MARINA WAVES', 'radio.coastal-rock': 'COASTAL ROCK' };
      if (this.ui.selectRadioStation) this.ui.selectRadioStation.value = this.radioStation;
      this.hud.setRadioStation(names[this.radioStation] || 'OFF', this.radioStation !== 'none');
    }
    if (data.audioMix && this.audioManager) {
      this.audioManager.applySavedMixState(data.audioMix);
    }
    // Sync safehouse ownership markers
    if (this.safehouseSystem) this.safehouseSystem.updateMarkers();
  }

  /**
   * Save the current game state.
   */
  saveGame() {
    const p = this.getFocusPosition();
    const data = {
      cash: this.economy.getCash(),
      health: this.playerState.health,
      armor: this.playerState.armor || 0,
      x: p.x,
      z: p.z,
      yaw: this.playerState.inVehicle ? this.carState.yaw : this.playerState.yaw,
      completed: this.mission.state.completed,
      completedMissions: this._completedMissions,
      ...(this.combat ? this.combat.toSaveData() : { ownedWeapons: ['weapon.bare-hands'], equippedWeapon: 'weapon.bare-hands' }),
      playerOutfit: this.playerOutfit || 'outfit.default',
      radioStation: this.radioStation || 'none',
      audioMix: this.audioManager ? this.audioManager.exportMixState() : null,
      ...this.cameraSettings.toSaveData(),
      ...this.collectibles.toSaveData(),
      ...this.economy.toSaveData(),
    };
    this.saveManager.save(data);
    this.hud.toast('LOCAL PROGRESS SAVED');
  }

  _clearHeldInputs() {
    this._keys = {};
    if (this.input) {
      this.input.keys = Object.create(null);
    }
    if (this.touchControls) {
      this.touchControls.clear();
    }
    this._virtualKeys = Object.create(null);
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
      document.body.dataset.state = 'playing';
      if (this.radioStation && this.radioStation !== 'none') {
        this.audioManager.setRadioStation(this.radioStation);
      }
      this.hud.toast('WELCOME TO SOLARA BAY');
    });
    ui.pauseButton.addEventListener('click', () => this.enterPause());
    ui.resumeButton.addEventListener('click', () => this.resumeGame());
    if (ui.pauseMapButton) {
      ui.pauseMapButton.addEventListener('click', () => {
        this.resumeGame();
        if (this.mapSystem) this.mapSystem.show();
      });
    }
    if (ui.pauseSettingsButton) {
      ui.pauseSettingsButton.addEventListener('click', () => {
        this.resumeGame();
        if (this.settings) this.settings.show();
      });
    }
    if (ui.pauseDiagButton) {
      ui.pauseDiagButton.addEventListener('click', () => {
        if (this.settings && typeof this.settings.exportDiagnostics === 'function') {
          this.settings.exportDiagnostics();
        }
      });
    }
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
      ui.minimapFrame.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.minimap && typeof this.minimap.cycleZoom === 'function') {
          const z = this.minimap.cycleZoom();
          this.hud.toast(`MINIMAP ZOOM · ${z.toFixed(1)}×`);
        }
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
    if (ui.mapCloseButton) {
      ui.mapCloseButton.addEventListener('click', () => { if (this.mapSystem) this.mapSystem.hide(); });
    }
    if (ui.shopCloseButton) {
      ui.shopCloseButton.addEventListener('click', () => this.closeShop());
    }
    if (ui.selectMusicTrack) {
      ui.selectMusicTrack.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'none') this.audioManager.stopMusic();
        else this.audioManager.playMusic(val);
      });
    }
    if (ui.selectRadioStation) {
      ui.selectRadioStation.addEventListener('change', (e) => {
        const val = e.target.value;
        const names = { none: 'OFF', 'radio.solara-fm': 'SOLARA FM', 'radio.marina-waves': 'MARINA WAVES', 'radio.coastal-rock': 'COASTAL ROCK' };
        this.radioStation = val;
        if (val === 'none') this.audioManager.stopRadio();
        else this.audioManager.setRadioStation(val);
        this.hud.setRadioStation(names[val] || 'OFF', val !== 'none');
      });
    }

    window.addEventListener('keydown', (e) => {
      audio.start();
      this.audioManager.start();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!this.input.keys[e.code]) {
        if (e.code === 'Escape') {
          if (ui.missionBriefScreen && !ui.missionBriefScreen.classList.contains('hidden')) { this.closeMissionBrief(); return; }
          if (ui.shopScreen && !ui.shopScreen.classList.contains('hidden')) { this.closeShop(); return; }
          if (this.mapSystem && this.mapSystem.isVisible()) { this.mapSystem.hide(); return; }
          if (this.settings && this.settings.isVisible()) { this.settings.hide(); return; }
          if (this.paused) this.resumeGame();
          else this.enterPause();
        }
        if (e.code === 'KeyF') this.toggleVehicle();
        if (e.code === 'KeyE') this.interact();
        if (e.code === 'KeyM') { this.mapSystem.isVisible() ? this.mapSystem.hide() : this.mapSystem.show(); }
        if (e.code === 'NumpadAdd' && !this.mapSystem?.isVisible?.() && this.minimap?.cycleZoom) {
          const z = this.minimap.cycleZoom();
          this.hud.toast(`MINIMAP ZOOM · ${z.toFixed(1)}×`);
        }
        if (e.code === 'Slash') { this.settings.toggle(); }
        if (e.code === 'KeyT' && this.running) {
          const w = this.weather.cycleWeather();
          this.hud.toast(`WEATHER · ${w.toUpperCase()}`);
        }
        if (e.code === 'KeyL' && this.running && this.playerState.inVehicle) {
          this.headlightsManual = this.headlightsManual === null ? !(this.day < 0.45) : !this.headlightsManual;
          if (this.carState) this.carState.headlightsOn = Boolean(this.headlightsManual);
          this.hud.toast(`HEADLIGHTS · ${this.headlightsManual ? 'ON' : 'OFF'}`);
        }
        if (e.code === 'KeyH' && this.running && this.playerState.inVehicle) {
          audio.playHorn();
          if (this.pedestrianAI && typeof this.pedestrianAI.triggerPanic === 'function') {
            this.pedestrianAI.triggerPanic(this.playerCar.position, { radius: 11, duration: 2.5, cause: 'horn' });
          }
        }
        if (e.code === 'KeyB' && this.running) {
          const stations = ['none', 'radio.solara-fm', 'radio.marina-waves', 'radio.coastal-rock'];
          const names = { none: 'OFF', 'radio.solara-fm': 'SOLARA FM', 'radio.marina-waves': 'MARINA WAVES', 'radio.coastal-rock': 'COASTAL ROCK' };
          const cur = this.audioManager.getCurrentRadio()?.id || 'none';
          const idx = stations.indexOf(cur);
          const next = stations[((idx >= 0 ? idx : 0) + 1) % stations.length];
          this.radioStation = next;
          if (next === 'none') this.audioManager.stopRadio();
          else this.audioManager.setRadioStation(next);
          if (ui.selectRadioStation) ui.selectRadioStation.value = next;
          this.hud.setRadioStation(names[next], next !== 'none');
          this.hud.toast(`RADIO · ${names[next]}`);
        }
        if (e.code === 'KeyV' && this.running && !this.playerState.inVehicle && !this.playerState.inBoat) {
          const side = this.cameraController.swapShoulder();
          this.hud.toast(`CAMERA · ${side > 0 ? 'RIGHT' : 'LEFT'} SHOULDER`);
        }
        if (e.code === 'Space' && this.running && !this.paused && !this.playerState.inVehicle && !this.playerState.inBoat && this.character) {
          const aff = this.character.findNearbyAffordance();
          if (aff && (aff.type === 'vault' || aff.type === 'ledge')) {
            this.character.triggerContextualAction();
          }
        }
        if (e.code === 'F3') {
          const next = ui.fps.style.display !== 'block';
          ui.fps.style.display = next ? 'block' : 'none';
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
        if (e.code === 'KeyP' && this.running) this.saveGame();
      }
      this.input.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { this.input.keys[e.code] = false; });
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
      }
      this.hud.toast('WEBGL CONTEXT LOST · WAITING FOR GPU RECOVERY');
    };
    this.renderer.onContextRestored = () => {
      if (this.timer) this.timer.reset();
      if (ui.contextRecoveryScreen) ui.contextRecoveryScreen.classList.add('hidden');
      this.renderer.setupShadowsForScene(this.renderer.scene);
      this.hud.toast('WEBGL CONTEXT RESTORED');
    };
    this.renderer.onContextRestoreFailed = () => {
      if (ui.contextRecoveryScreen) {
        if (ui.recoveryTitle) ui.recoveryTitle.textContent = 'Graphics recovery required.';
        if (ui.recoveryCopy) ui.recoveryCopy.textContent = 'The browser did not automatically restore WebGL. Reload in Safe Mode (Low preset) or reload the page.';
        ui.contextRecoveryScreen.classList.remove('hidden');
      }
    };
    if (ui.recoverySafeButton) {
      ui.recoverySafeButton.addEventListener('click', () => {
        try { localStorage.setItem('solara-bay-safe-mode-v1', '1'); } catch {}
        window.location.href = `${window.location.pathname}?safeMode=1`;
      });
    }
    if (ui.recoveryReloadButton) {
      ui.recoveryReloadButton.addEventListener('click', () => window.location.reload());
    }
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousedown', (e) => {
      if (e.button === 2 && this.running && !this.paused) this.cameraController.setAiming(true);
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.cameraController.setAiming(false);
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
    const modalOpen = Boolean(
      this.mapSystem?.isVisible?.()
      || this.settings?.isVisible?.()
      || this.dialogue?.isActive?.()
      || (ui.shopScreen && !ui.shopScreen.classList.contains('hidden'))
      || (ui.complete && !ui.complete.classList.contains('hidden')),
    );
    if (!this.running || this.paused || modalOpen) {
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

    const nearestSafe = this.safehouseSystem ? this.safehouseSystem.getNearestSafehouse(pos, 7.5) : null;
    if (entrance) {
      label = `ENTER ${entrance.name.toUpperCase()}`;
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
      label = (this.planeMesh && this.planeMesh.position.y > 4.0)
        ? 'LAND BELOW 4M TO EXIT (UNAVAILABLE)'
        : 'EXIT SUNBIRD PLANE';
      key = 'F';
    } else if (this.playerState.inBoat) {
      label = 'EXIT SPEEDBOAT';
      key = 'F';
    } else if (this.playerState.inVehicle) {
      if (this.garagePos && pos.distanceTo(this.garagePos) < 7.5) {
        label = 'REPAIR / GARAGE';
        key = 'E';
      } else {
        label = 'EXIT VEHICLE';
        key = 'F';
      }
    } else if (this.planeMesh && pos.distanceTo(this.planeMesh.position) < 6.0) {
      label = 'BOARD SUNBIRD PLANE';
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
        label = 'ENTER VEHICLE';
      }
      key = 'F';
    } else if (Array.isArray(this.parkedVehicles)) {
      const parked = this.parkedVehicles.find(p => pos.distanceTo(p.position) < MOVEMENT_CONFIG.vehicle.enterRange);
      if (parked) {
        const owned = this.economy.ownsVehicle(parked.defId);
        if (owned && this.economy.isVehicleImpounded(parked.defId)) {
          label = `IMPOUNDED · RELEASE AT GARAGE ($${IMPOUND_RELEASE_FEE}) (UNAVAILABLE)`;
        } else if (!owned) {
          const def = getVehicleDef(parked.defId);
          const district = this.districtFor(parked.position);
          label = district === 'MARINA CRESCENT'
            ? `DRIVE ${def.name.toUpperCase()} (RESTRICTED LOT)`
            : `BORROW ${def.name.toUpperCase()}`;
        } else {
          label = 'ENTER PARKED VEHICLE';
        }
        key = 'F';
      }
    }

    if (!label && this._findNearbyTrafficIndex(pos) >= 0) {
      label = 'HIJACK VEHICLE';
      key = 'F';
    } else if (!label && this.garagePos && pos.distanceTo(this.garagePos) < 7.5) {
      label = 'GARAGE & ARMORY';
      key = 'E';
    } else if (!label && aff) {
      label = aff.label;
      key = aff.type === 'door' ? 'E' : 'SPACE / E';
    } else if (!label && !this.mission.isActive() && pos.distanceTo(this.mission.getContact().position) < 7.5) {
      label = 'TALK TO CONTACT · START JOB';
      key = 'E';
    } else if (!label && this.combat?.coverSystem) {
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

  updateCamera(dt) {
    const target = this.getFocusPosition().clone();
    const yaw = this.playerState.inPlane
      ? this.aircraft.state.yaw
      : (this.playerState.inBoat ? this.boat.state.yaw : (this.playerState.inVehicle ? this.carState.yaw : this.playerState.yaw));
    const speed = this.playerState.inPlane
      ? Math.abs(this.aircraft.state.velocity)
      : (this.playerState.inBoat
          ? Math.abs(this.boat.state.velocity)
          : (this.playerState.inVehicle ? Math.abs(this.carState.velocity) : Math.hypot(this.playerState.velocity.x, this.playerState.velocity.z)));
    this.cameraController.update(dt, target, yaw, speed, {
      cameraHeight: this.playerState.inPlane ? 1.6 : this.playerState.cameraHeight,
      velocityYaw: this.playerState.inVehicle ? this.carState.velocityYaw : yaw,
      slipAngleDeg: this.playerState.inVehicle ? (this.carState.slipAngleDeg || 0) : 0,
    });
    if (!this.input.pointerLocked) {
      this.input.cameraYaw = this.cameraController.yaw;
    }
    this.input.cameraPitch = this.cameraController.pitch;
  }

  updateWorldLighting(dt) {
    const overcast = this.weather ? this.weather.getOvercast() : 0;
    const wetness = this.weather ? this.weather.getWetness() : 0;
    const district = this.districtFor(this.getFocusPosition());

    this.dayNight.update({
      gameSeconds: this.gameSeconds,
      totalTime: this.totalTime,
      overcast,
      wetness,
      district,
      rendererWrapper: this.renderer,
      waterUniforms: this.worldBuilder.getWaterUniforms(),
      worldBuilder: this.worldBuilder,
    });
    this.day = this.dayNight.dayFactor;

    this.gameSeconds = (this.gameSeconds + dt * 6.5) % 86400;
    const hours = Math.floor(this.gameSeconds / 3600);
    const minutes = Math.floor((this.gameSeconds % 3600) / 60);
    this.ui.clock.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  /**
   * Update traffic vehicles and their AI behavior.
   * @param {number} dt - Delta time in seconds
   */
  updateTraffic(dt) {
    if (!this.trafficAI) return;
    const tempObject = this._tempObj;
    const focus = this.getFocusPosition();
    const inVehicle = this.playerState.inVehicle;

    this.trafficAI.update(dt, {
      focusPos: focus,
      inVehicle,
      playerCar: this.playerCar,
      playerVelVec: this.vehicle ? this.vehicle.velVec : null,
      playerMass: this.vehicle?.def?.mass || 1.2,
      physics: this.physics,
      pedestrians: this.pedestrianAI,
      densityScale: this.trafficDensity,
      activeCount: this.trafficBodyMesh ? this.trafficBodyMesh.count : this.traffic.length,
      onHonk: (car) => {
        if (focus && car.position.distanceTo(focus) < 28) {
          audio.playHorn();
        }
      },
      onPlayerImpact: (impact, car) => {
        if (this.vehicle && this.carState) {
          this.carState.velocity = this.vehicle.velVec.dot(
            new THREE.Vector3(Math.sin(this.carState.yaw), 0, Math.cos(this.carState.yaw)),
          );
        }
        this._lastCollisionImpact = Math.max(this._lastCollisionImpact || 0, impact);
        if (impact > 4) {
          if (this.vehicle) this.vehicle.takeDamage(Math.min(18, Math.round(impact * 0.5)));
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
      },
    });

    this.trafficAI.syncProtectedVehiclesToStore(
      this.streamer?.offChunkStore,
      (x, z) => (this.streamer ? this.streamer.isAiActiveAt(x, z) : true),
    );

    const activeCount = this.trafficBodyMesh ? this.trafficBodyMesh.count : this.traffic.length;
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      if (t.hijacked || (!t.missionCritical && i >= activeCount)) {
        tempObject.position.set(0, -120, 0);
        tempObject.scale.set(0, 0, 0);
        tempObject.updateMatrix();
        this.trafficBodyMesh.setMatrixAt(i, tempObject.matrix);
        this.trafficCabinMesh.setMatrixAt(i, tempObject.matrix);
        this.trafficHeadlightMesh.setMatrixAt(i, tempObject.matrix);
        this.trafficTaillightMesh.setMatrixAt(i, tempObject.matrix);
        continue;
      }

      tempObject.position.set(t.position.x, .36, t.position.z);
      tempObject.rotation.set(0, t.yaw, 0);
      tempObject.scale.set(1, 1, 1);
      tempObject.updateMatrix();
      this.trafficBodyMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(t.position.x, .91, t.position.z - .12);
      tempObject.updateMatrix();
      this.trafficCabinMesh.setMatrixAt(i, tempObject.matrix);

      const fx = Math.sin(t.yaw) * 1.92;
      const fz = Math.cos(t.yaw) * 1.92;
      tempObject.position.set(t.position.x + fx, .44, t.position.z + fz);
      tempObject.updateMatrix();
      this.trafficHeadlightMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(t.position.x - fx, .44, t.position.z - fz);
      tempObject.updateMatrix();
      this.trafficTaillightMesh.setMatrixAt(i, tempObject.matrix);
    }
    this.trafficBodyMesh.instanceMatrix.needsUpdate = true;
    this.trafficCabinMesh.instanceMatrix.needsUpdate = true;
    this.trafficHeadlightMesh.instanceMatrix.needsUpdate = true;
    this.trafficTaillightMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Update pedestrian AI and positions.
   * @param {number} dt - Delta time in seconds
   */
  updatePedestrians(dt) {
    const focus = this.getFocusPosition();
    const playerSpeed = this.playerState.inVehicle ? Math.abs(this.carState.velocity) : Math.hypot(this.playerState.velocity.x, this.playerState.velocity.z);
    const focusVel = this.playerState.inVehicle && this.vehicle ? this.vehicle.velVec : this.playerState.velocity;
    this.pedestrianAI.update(dt, this.gameSeconds, focus, playerSpeed, focusVel);
    this.pedestrianAI.syncProtectedEntitiesToStore(
      this.streamer?.offChunkStore,
      (x, z) => (this.streamer ? this.streamer.isAiActiveAt(x, z) : true),
    );
    const npcs = this.pedestrianAI.getNPCs();

    // Spatial-grid query for vehicle-pedestrian collisions (no N-body loop)
    if (this.playerState.inVehicle && this.physics) {
      const speed = Math.hypot(this.vehicle.velVec.x, this.vehicle.velVec.z);
      if (speed > 2.5) {
        const hitCandidates = this.pedestrianAI.queryNearby(this.playerCar.position.x, this.playerCar.position.z, 2.2, this._npcQueryOut);
        for (let k = 0; k < hitCandidates.length; k++) {
          const npc = hitCandidates[k];
          if (npc.dead || npc.missionCritical) continue;
          const dx = npc.position.x - this.playerCar.position.x;
          const dz = npc.position.z - this.playerCar.position.z;
          if (dx * dx + dz * dz < 2.9) {
            const d = Math.max(0.1, Math.hypot(dx, dz));
            const awayX = dx / d;
            const awayZ = dz / d;
            if (speed > 7.5 && this.ragdollPool) {
              npc.dead = true;
              const imp = new THREE.Vector3(this.vehicle.velVec.x * 0.8 + awayX * 5, 3.8, this.vehicle.velVec.z * 0.8 + awayZ * 5);
              this.ragdollPool.spawn(npc.position, imp, 0x476b8b, npc.direction || 0);
              const hitWitnesses = this._collectLawWitnesses(npc.position, 28).filter((w) => w !== npc);
              if (hitWitnesses.length > 0) {
                wantedSystem.reportEvent('pedestrian_hit', npc.position, 0.55, 2.5);
              }
            } else {
              npc.position.x += awayX * 1.4;
              npc.position.z += awayZ * 1.4;
              npc.state = 'flee';
              npc.aiState = 'flee';
              npc.stateTimer = 6.0;
              npc.fleeFrom = this.playerCar.position.clone();
              const hitWitnesses = this._collectLawWitnesses(npc.position, 28).filter((w) => w !== npc);
              if (hitWitnesses.length > 0) {
                wantedSystem.reportEvent('pedestrian_hit', npc.position, 0.35, 1.5);
              }
            }
            audio.playImpact();
            this._lastCollisionImpact = Math.max(this._lastCollisionImpact || 0, speed);
          }
        }
      }
    }

    const tempObject = this._tempObj;
    const pedCount = this.pedestrianBodyMesh ? this.pedestrianBodyMesh.count : npcs.length;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.dead || (!npc.missionCritical && i >= pedCount)) {
        tempObject.position.set(0, -50, 0);
        tempObject.scale.set(0, 0, 0);
        tempObject.updateMatrix();
        this.pedestrianBodyMesh.setMatrixAt(i, tempObject.matrix);
        this.pedestrianHeadMesh.setMatrixAt(i, tempObject.matrix);
        continue;
      }
      const bob = Math.abs(Math.sin(npc.phase)) * .055;
      tempObject.position.set(npc.position.x, .53 + bob, npc.position.z); tempObject.rotation.set(0, npc.direction, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); this.pedestrianBodyMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(npc.position.x, 1.17 + bob, npc.position.z); tempObject.updateMatrix(); this.pedestrianHeadMesh.setMatrixAt(i, tempObject.matrix);
    }
    this.pedestrianBodyMesh.instanceMatrix.needsUpdate = true; this.pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
  }

  updatePolice(dt) {
    const target = this.getFocusPosition();
    const playerSpeed = this.playerState.inVehicle ? Math.abs(this.carState.velocity) : Math.hypot(this.playerState.velocity.x, this.playerState.velocity.z);
    const playerVel = this.playerState.inVehicle && this.vehicle ? this.vehicle.velVec : this.playerState.velocity;

    const perfStats = this.renderer?.telemetry ? this.renderer.telemetry.getPercentiles() : {};
    const perfContext = {
      qualityPreset: this.settings?.settings?.qualityPreset || 'auto',
      avgFps: this.lastFps || 60,
      p95Ms: perfStats.p95Ms || 16,
      isSoftwareGl: Boolean(this.renderer?.isSoftwareGl),
    };
    const ownedSafehouses = Object.values(getSafehouses() || {})
      .filter((sh) => this.economy?.ownsSafehouse(sh.id) && Array.isArray(sh.position))
      .map((sh) => ({ id: sh.id, name: sh.name, pos: [sh.position[0], sh.position[2]] }));

    // Update wanted/heat system (with witness delays, hide spots, and LOS awareness)
    wantedSystem.update(dt, target, this.playerState.inVehicle, playerSpeed, this.police, {
      ownedSafehouses,
      hasPoliceLOS: this.police.hasAnyLineOfSight(target),
    });

    // Update police units with perception cones, search sweeps, and performance-aware dispatch tiers
    const result = this.police.update(
      dt,
      wantedSystem.getLastKnownPos() || target,
      wantedSystem.getLevel(),
      this.playerState.inVehicle,
      playerSpeed,
      target,
      this.worldBuilder,
      perfContext,
      playerVel,
    );

    if (this.playerState.inVehicle && this.physics) {
      const pVel = this._tempPoliceVel || (this._tempPoliceVel = new THREE.Vector3());
      for (const unit of this.police.getUnits()) {
        if (unit.state === 'idle') continue;
        pVel.set(Math.sin(unit.mesh.rotation.y) * unit.velocity, 0, Math.cos(unit.mesh.rotation.y) * unit.velocity);
        const imp = this.physics.resolveCircleImpulse(
          this.playerCar.position, this.vehicle.velVec, this.vehicle.def.mass || 1.2, 1.55,
          unit.mesh.position, pVel, 1.35, 1.55, 0.45
        );
        if (imp > 0) {
          unit.velocity = Math.hypot(pVel.x, pVel.z) * 0.5;
          if (imp > 4) {
            this.vehicle.takeDamage(Math.min(18, Math.round(imp * 0.5)));
            if (this.particles) this.particles.emitSparks(unit.mesh.position);
            if (this.cameraController) this.cameraController.addShake(Math.min(0.4, imp * 0.025), 0.22);
            audio.playImpact();
          }
        }
      }
    }

    // Siren audio when police active
    const anyActive = this.police.getUnits().some(u => u.state !== 'idle' && u.state !== 'patrol' && u.state !== 'cooldown');
    audio.setSiren(anyActive && this.playerState.inVehicle);

    // Arrest consequence
    if (result.arrest) {
      this.playerState.cash = Math.max(0, this.playerState.cash - 500);
      wantedSystem.setWanted(0);
      this.police.deactivateAll();
      this.hud.setWanted(0);
      this.hud.toast('ARRESTED · $500 FINE');
      this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(target));
      this.saveManager.save({
        cash: this.playerState.cash, health: this.playerState.health,
        x: target.x, z: target.z,
        yaw: this.playerState.inVehicle ? this.carState.yaw : this.playerState.yaw,
        completed: this.mission.state.completed,
        completedMissions: this._completedMissions,
        ...(this.combat ? this.combat.toSaveData() : { ownedWeapons: ['weapon.bare-hands'], equippedWeapon: 'weapon.bare-hands' }),
        playerOutfit: this.playerOutfit || 'outfit.default',
        ...this.cameraSettings.toSaveData(),
        ...this.economy.toSaveData(),
      });
    }

    // Slow player when police very close
    if (result.pursuitDistance !== null && result.pursuitDistance < 4.5 && this.playerState.inVehicle) {
      this.carState.velocity *= 0.988;
    }

    // Sync HUD wanted stars and explain heat reason / evasion status
    this.playerState.wanted = wantedSystem.getLevel();
    this.hud.setWanted(this.playerState.wanted);
    const wantedHud = wantedSystem.getHudSummary();
    if (wantedHud && wantedHud.active) {
      this.hud.setLawStatus(wantedHud);
    } else if (this.trafficLaw) {
      this.hud.setLawStatus(this.trafficLaw.getHudLabel());
    }
  }

  updateMission(dt) {
    const status = this.mission.update(dt, this.getFocusPosition());
    if (status && status.status === 'completed') {
      this.finishMission();
      return;
    }
    if (status && status.status === 'failed') {
      this.failMission();
      return;
    }
    if (this.mission.isActive()) {
      this.hud.updateMission(this.mission);
      const pos = this.getFocusPosition();
      const obj = this.mission.getCurrentObjective();
      if (obj && pos.distanceTo(obj.position) < 5.2 && this.mission.state.index < this.mission.objectives.length) {
        this.hud.toast(`CHECKPOINT ${this.mission.state.index}/${this.mission.objectives.length}`);
      }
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
    this.hud.update(this.playerState, activeState, this.mission, this.districtFor(this.getFocusPosition()), weaponName);
    this.hud.setWanted(this.playerState.wanted);
    const wantedHud = wantedSystem.getHudSummary();
    if (wantedHud && wantedHud.active) {
      this.hud.setLawStatus(wantedHud);
    } else if (this.trafficLaw) {
      this.hud.setLawStatus(this.trafficLaw.getHudLabel());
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

    let pedCount = Math.max(1, Math.round(18 * this.pedestrianDensity));
    if (this.pedestrianAI) {
      const npcs = this.pedestrianAI.getNPCs();
      for (let i = 0; i < npcs.length; i++) {
        if (npcs[i].missionCritical) pedCount = Math.max(pedCount, i + 1);
      }
    }
    if (this.pedestrianBodyMesh) {
      this.pedestrianBodyMesh.count = pedCount;
      this.pedestrianHeadMesh.count = pedCount;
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
    const checkpoints = def ? def.objectives.map(o => ({ x: o.position[0], z: o.position[2] })) : [];
    const focus = this.getFocusPosition();
    const vehicles = [];
    if (this.playerCar) vehicles.push(this.playerCar.position);
    if (Array.isArray(this.parkedVehicles)) {
      for (const pv of this.parkedVehicles) {
        if (pv?.mesh?.visible) vehicles.push(pv.mesh.position);
      }
    }
    if (Array.isArray(this.traffic)) {
      for (const tr of this.traffic) {
        if (!tr.hijacked && tr.position.distanceTo(focus) < 90) vehicles.push(tr.position);
      }
    }
    const peds = this.pedestrianAI
      ? this.pedestrianAI.getNPCs().filter((n) => !n.dead && n.position.distanceTo(focus) < 65).map((n) => n.position)
      : [];
    const policeUnits = this.police
      ? this.police.getUnits().filter((u) => u.state !== 'idle').map((u) => u.mesh.position)
      : [];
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
      {
        vehicles,
        peds,
        policeUnits,
        discoverables: this.mapSystem?.getDiscoverables?.() || [],
        gpsTarget: this.mapSystem?.getGpsRoute?.() || null,
      }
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
      const nearest = [];
      for (let i = 0; i < streetLights.length; i++) {
        const l = streetLights[i];
        const dx = l.position.x - focus.x;
        const dz = l.position.z - focus.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 3600) nearest.push({ l, d2 });
      }
      nearest.sort((a, b) => a.d2 - b.d2);
      const activeSet = new Set(nearest.slice(0, 6).map(x => x.l));
      for (const light of streetLights) {
        const goal = activeSet.has(light) ? targetIntensity : 0;
        light.distance = 22;
        light.intensity = light.intensity + (goal - light.intensity) * Math.min(dt * 4, 1);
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
    const now = timeMs / 1000;
    const dt = this.lastTime === 0 ? 0 : Math.min(.05, Math.max(.001, now - this.lastTime));
    this.lastTime = now;
    if (!this.paused) this.totalTime += dt;
    const modalOpen = Boolean(
      this.mapSystem?.isVisible?.()
      || this.settings?.isVisible?.()
      || !this.ui.complete.classList.contains('hidden')
      || (this.ui.shopScreen && !this.ui.shopScreen.classList.contains('hidden'))
      || (this.ui.missionBriefScreen && !this.ui.missionBriefScreen.classList.contains('hidden')),
    );
    const gp = this.focusManager
      ? this.focusManager.pollGamepad(dt, {
          menuOpen: !this.running || this.paused || modalOpen,
          onPause: () => (this.paused ? this.resumeGame() : this.enterPause()),
          onBack: () => {
            if (this.ui.missionBriefScreen && !this.ui.missionBriefScreen.classList.contains('hidden')) this.closeMissionBrief();
            else if (this.ui.shopScreen && !this.ui.shopScreen.classList.contains('hidden')) this.closeShop();
            else if (this.mapSystem?.isVisible?.()) this.mapSystem.hide();
            else if (this.settings?.isVisible?.()) this.settings.hide();
            else if (this.paused) this.resumeGame();
          },
        })
      : null;
    if (this.touchControls) {
      this.touchControls.refreshVisibility(this.running && !this.paused && !modalOpen);
    }
    if (this.subtitleOverlay && !this.paused) {
      this.subtitleOverlay.update(dt);
    }
    if (this.running && !this.paused && !modalOpen) {
      if (gp) {
        if (gp.vehicle) this.toggleVehicle();
        if (gp.interact) this.interact();
        if (gp.attack && this.combat) this.combat.attemptAttack();
        if (this.cameraController) {
          this.cameraController.setAiming(gp.aim);
          if (Math.abs(gp.lookX) > 0.01) this.input.cameraYaw -= gp.lookX * dt * 2.4;
          if (Math.abs(gp.lookY) > 0.01) this.input.cameraPitch = clamp(this.input.cameraPitch + gp.lookY * dt * 1.4, -0.05, 0.58);
        }
      }
      if (this.touchControls?.pressed?.attack && this.combat) {
        this.combat.attemptAttack();
      }
      if (this.touchControls && this.cameraController) {
        if (this.touchControls.pressed.aim) this.cameraController.setAiming(true);
      }

      const { dt: fixedDt, steps } = this.timer.tick(timeMs);
      const wetness = this.weather ? this.weather.getWetness() : 0;
      for (let s = 0; s < steps; s++) {
        this.input.update(fixedDt);
        // Merge direct keyboard input + touch/gamepad virtual axes cleanly
        const tx = this.touchControls ? this.touchControls.axis.x : 0;
        const ty = this.touchControls ? this.touchControls.axis.y : 0;
        const gx = gp ? gp.moveX : 0;
        const gy = gp ? gp.moveY : 0;
        const nextVirtual = {
          KeyW: ty < -0.25 || gy < -0.25 || (gp ? gp.throttle > 0.2 : false),
          KeyS: ty > 0.25 || gy > 0.25 || (gp ? gp.brake > 0.2 : false),
          KeyA: tx < -0.25 || gx < -0.25,
          KeyD: tx > 0.25 || gx > 0.25,
          ShiftLeft: Boolean(this.touchControls?.pressed?.sprint || gp?.sprint),
          Space: Boolean(gp?.jump && !this.playerState.inVehicle),
        };
        for (const [k, active] of Object.entries(nextVirtual)) {
          if (active) {
            this.input.keys[k] = true;
            this._virtualKeys[k] = true;
          } else if (this._virtualKeys[k]) {
            this.input.keys[k] = Boolean(this._keys[k]);
            this._virtualKeys[k] = false;
          }
        }
        for (const key of Object.keys(this._keys)) {
          if (this._keys[key]) this.input.keys[key] = true;
        }
        if (!this.playerState.inBoat && !this.playerState.inPlane) {
          this.character.setWetness(wetness);
          this.character.update(fixedDt, this.input, this.input.cameraYaw);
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
              && Boolean(this.cameraController && this.cameraController.aiming);
            this.characterAnimator.update(
              fixedDt,
              speed,
              this.input.sprintHeld() && this.character && this.character.state.stamina !== undefined && this.character.state.stamina > 0 && speed > 0.35,
              grounded,
              crouch,
              jump,
              aim,
              this.playerState.inVehicle,
              {
                prone: Boolean(this.playerState.prone),
                stumble: Number(this.playerState.stumble || 0),
                turnRate: Number(this.playerState.turnRate || 0),
                sliding: Boolean(this.playerState.sliding),
                traversalType: this.playerState.traversalType || null,
                cover: Boolean(this.playerState.inCover),
                peeking: Boolean(this.playerState.peeking),
              },
            );
            // Surface-aware footsteps tied to character stride cadence and speed
            if (!this.playerState.inVehicle && grounded && !this.playerState.swimming && speed > 0.55) {
              this._strideTimer += fixedDt * Math.max(1.2, speed / 2.25);
              if (this._strideTimer >= 1.0) {
                this._strideTimer -= 1.0;
                const inside = Boolean(this.interiorManager?.isInside?.());
                const surf = this.worldBuilder.getFootstepSurfaceAt(this.player.position.x, this.player.position.z, inside);
                if (this.audioManager) {
                  this.audioManager.playFootstep(surf, this.player.position, clamp(speed / 9, 0.25, 1.0));
                }
              }
            } else {
              this._strideTimer = 0.65;
            }
          }
          this.vehicle.update(fixedDt, this.input, wetness);
        }
        this.boat.update(fixedDt, this.input, this.totalTime);
        if (this.aircraft) this.aircraft.update(fixedDt, this.input);
        if (this.physics) this.physics.step(fixedDt);
        if (this.worldBuilder && this.worldBuilder.updateDoors) this.worldBuilder.updateDoors(fixedDt);
        if (this.interiorManager) this.interiorManager.update(fixedDt);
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
      } else if (this.playerState.inVehicle) {
        audio.setEngine(this.carState.velocity, true, this.carState.rpm, this.vehicle.def.pitchScale || 1.0);
        audio.updateSiren(dt);
        const slipping = Math.abs(this.carState.velocity) > 7 && ((this.carState.slipAngleDeg || 0) > 14 || this.input.handbrakeHeld() || Math.abs(this.carState.steer) > 0.55);
        audio.setTireScreech(slipping, Math.min(1.4, (this.carState.slipAngleDeg || 16) / 28));
        if (this.particles && slipping && Math.random() < 0.7) {
          this.particles.emitTireSmoke(this.playerCar.position, this.carState.yaw);
        }
        if (this.particles && this.carState.emittingSmoke && Math.random() < 0.55) {
          this.particles.emitEngineSmoke(this.playerCar.position, this.carState.yaw, this.carState.health <= 20);
        }
        if (this.particles && this.carState.emittingFire && Math.random() < 0.7) {
          this.particles.emitVehicleFire(this.playerCar.position, this.carState.yaw);
        }
        if (this.particles && this.carState.boosting && Math.random() < 0.8) {
          const ex = this.playerCar.position.x - Math.sin(this.carState.yaw) * 2.2;
          const ez = this.playerCar.position.z - Math.cos(this.carState.yaw) * 2.2;
          this.particles.emit(ex, 0.45, ez, (Math.random() - 0.5) * 1.5, 0.3, (Math.random() - 0.5) * 1.5, { color: 0x00f0ff, scale: 0.38, grow: 1.4, life: 0.3 });
        }
        if (this.carState.lastDriftReward) {
          const bonus = this.carState.lastDriftReward;
          this.carState.lastDriftReward = 0;
          this.economy.addCash(bonus);
          this.playerState.cash = this.economy.getCash();
          this.hud.toast(`DRIFT BONUS · +$${bonus}`);
        }
        if (this.carState.lastStuntReward) {
          const bonus = this.carState.lastStuntReward;
          this.carState.lastStuntReward = 0;
          this.economy.addCash(bonus);
          this.playerState.cash = this.economy.getCash();
          this.hud.toast(`STUNT JUMP · +$${bonus}`);
          if (this.cameraController) this.cameraController.addShake(0.28, 0.22);
        }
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
      if (!(this.interiorManager && this.interiorManager.isInside())) {
        this.updateTraffic(dt);
        this.updatePedestrians(dt);
      }
      if (this.combat) {
        this.combat.update(dt);
      }
      this.updateDensity(dt);
      this.dialogue.update(dt);

      // Witness-gated Traffic Law evaluation via SpatialGrid2D
      const focus = this.getFocusPosition();
      if (this.trafficLaw) {
        const witnesses = this.playerState.inVehicle ? this._collectLawWitnesses(focus, 28) : [];
        const lawOut = this.trafficLaw.evaluateDriving({
          dt,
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

      this.updatePolice(dt);
      this.updateMission(dt);
      if (this.collectibles) {
        this.collectibles.update(dt, this.totalTime, this.getFocusPosition(), ({ count, total, cash, allDone }) => {
          this.economy.addCash(cash);
          this.playerState.cash = this.economy.getCash();
          this.hud.toast(allDone ? `ALL ${total} VINYLS FOUND · +$${cash}` : `NEON VINYL ${count}/${total} · +$${cash}`);
          this.saveGame();
        });
      }
    }
    markerAnimate(this.mission.getContact(), this.totalTime, 0);
    markerAnimate(this.mission.getCheckpointMarker(), this.totalTime, 1.7);
    this.updateWorldLighting(this.paused ? 0 : dt);
    if (this.weather) this.weather.update(this.paused ? 0 : dt, this.getFocusPosition());
    if (this.particles) this.particles.update(this.paused ? 0 : dt);
    // Update player car headlight beam
    if (this.carHeadlight && this.playerCar) {
      const lightsOn = this.playerState.inVehicle && (this.headlightsManual !== null ? this.headlightsManual : (this.day < 0.45 || (this.weather && this.weather.getWeather() === 'rain')));
      this.carHeadlight.intensity = lightsOn ? 18 : 0;
      if (lightsOn) {
        const cyaw = this.carState.yaw;
        const fx = Math.sin(cyaw);
        const fz = Math.cos(cyaw);
        this.carHeadlight.position.set(this.playerCar.position.x + fx * 2.1, 0.9, this.playerCar.position.z + fz * 2.1);
        this.carHeadlightTarget.position.set(this.playerCar.position.x + fx * 22, 0.1, this.playerCar.position.z + fz * 22);
      }
    }
    this.updateStreamingAndLights(dt);
    // Update audio listener, district/day ambience, dynamic music, and discoverable map locations
    const focus = this.getFocusPosition();
    if (this.mapSystem && this.running && !this.paused) {
      const newlyFound = this.mapSystem.checkDiscoveryNear(focus.x, focus.z);
      if (newlyFound && newlyFound.length > 0) {
        this.hud.toast(`DISCOVERED · ${newlyFound[0].name.toUpperCase()}`);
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
    if (this.running && !this.paused && !modalOpen) {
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
    if (this.running && !this.paused) this.updatePerformance(dt);
    if (this.running && !this.paused) this.maybeAdjustAutoQuality();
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
  }

  /**
   * Clean up all game resources and unload the application.
   */
  dispose() {
    this._disposed = true;
    this.input.uninstall();
    if (import.meta.env.DEV && this.movementDebug) {
      this.movementDebug.dispose();
      this.movementDebug = null;
    }
    if (import.meta.env.DEV && this.aiDebug) {
      this.aiDebug.dispose();
      this.aiDebug = null;
    }
    if (this.combat) this.combat.uninstall();
    if (this.touchControls) this.touchControls.dispose();
    if (this.focusManager) this.focusManager.uninstall();
    if (this.weather) this.weather.dispose();
    if (this.particles) this.particles.dispose();
    if (this.physics) this.physics.dispose();
    if (this.interiorManager) this.interiorManager.dispose();
    if (this.worldBuilder) this.worldBuilder.dispose();
    if (this.streamer) this.streamer.dispose();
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
    const rand = (min, max) => min + Math.random() * (max - min);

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
