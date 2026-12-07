import * as THREE from 'three';
import { FixedTimer, clamp, lerp } from '../engine/Time.js';
import { Renderer } from '../engine/Renderer.js';
import { CameraController } from '../engine/CameraController.js';
import { WeatherSystem } from '../engine/WeatherSystem.js';
import { ParticleEffects } from '../engine/ParticleEffects.js';
import { DebrisPool } from '../engine/DebrisPool.js';
import { PhysicsWorld } from '../engine/PhysicsWorld.js';
import { WorldBuilder } from '../world/WorldBuilder.js';
import { makeHumanoid, makeCar, CharacterController, VehicleController } from '../actors/CharacterController.js';
import { makeBoat, BoatController } from '../actors/BoatController.js';
import { PoliceController } from '../actors/PoliceController.js';
import { PedestrianAI } from '../actors/PedestrianAI.js';
import { MissionSystem, markerAnimate } from '../gameplay/MissionSystem.js';
import { wantedSystem } from '../gameplay/WantedSystem.js';
import { SaveManager } from '../persistence/SaveManager.js';
import { InputManager } from './InputManager.js';
import { eventBus } from './EventBus.js';
import { HUD } from '../ui/HUD.js';
import { Minimap } from '../ui/Minimap.js';
import { DialogueSystem } from '../ui/Dialogue.js';
import { getMission, getMissionIds, isMissionUnlocked } from '../data/missions/index.js';
import { getVehicleDef, vehicleCatalog } from '../data/vehicles/vehicle-catalog.js';
import { getVehiclePrice, getSafehouses, shopCatalog } from '../data/economy/shop-catalog.js';
import { getWeapon, getTargetHealth, equipmentCatalog } from '../data/combat/equipment-catalog.js';
import { EconomySystem } from '../gameplay/economy/EconomySystem.js';
import { CombatSystem } from '../gameplay/combat/CombatSystem.js';
import { SafehouseSystem } from '../gameplay/economy/SafehouseSystem.js';
import { CollectiblesSystem } from '../gameplay/CollectiblesSystem.js';
import { TaxiJobSystem } from '../gameplay/TaxiJobSystem.js';
import { buildRoadNetwork, wrapPosition, DISTRICTS, getDistrictForPos, buildJunctions, updateJunctionLights, junctionAhead, lightAllowsLane, stopLinePos } from '../world/RoadNetwork.js';
import { audio } from '../audio/AudioSystem.js';
import { AudioManager } from '../audio/AudioManager.js';
import { WorldStreamer } from '../world/WorldStreamer.js';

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
    /** @type {DebrisPool} Pooled debris for destructible prop reactions */
    this.debrisPool = new DebrisPool(this.renderer.scene);
    /** @type {PhysicsWorld} Physics simulation world */
    this.physics = new PhysicsWorld(this.worldBuilder, this.renderer.scene);
    /** @type {FixedTimer} Fixed timestep manager */
    this.timer = new FixedTimer(60, 5);
    /** @type {InputManager} Input handling system */
    this.input = new InputManager(canvas);
    /** @type {CameraController} Camera controller */
    this.cameraController = new CameraController(this.renderer.camera, this.input, this.worldBuilder);
    /** @type {SaveManager} Save/load manager */
    this.saveManager = new SaveManager();
    /** @type {number} Last frame timestamp */
    this.lastTime = 0;

    // World streaming (chunk culling + LOD)
    /** @type {WorldStreamer|null} Chunk streaming system */
    this.streamer = null;
    /** @type {Array} Road junction definitions */
    this.junctions = [];

    // Entities
    /** @type {THREE.Group} Player character model */
    this.player = makeHumanoid(0xc27d55, true);
    this.renderer.scene.add(this.player);
    /** @type {Object} Player state (velocity, yaw, health, cash, wanted, etc.) */
    this.playerState = { velocity: new THREE.Vector3(), yaw: 0, health: 100, cash: 2450, wanted: 0, inVehicle: false, inBoat: false, moving: false };
    /** @type {CharacterController} Character controller */
    this.character = new CharacterController(this.player, this.worldBuilder, this.physics);
    this.character.state = this.playerState;

    const coupeDef = getVehicleDef('vehicle.coupe');
    /** @type {THREE.Group} Player's car model */
    this.playerCar = makeCar(coupeDef.color, false);
    this.playerCar.position.set(5, 0, 53);
    this.playerCar.userData.defId = 'vehicle.coupe';
    this.renderer.scene.add(this.playerCar);
    /** @type {Object} Car state (velocity, yaw, steer, boost, health, etc.) */
    this.carState = { velocity: 0, yaw: 0, steer: 0, maxSpeed: coupeDef.maxSpeed, boost: 100, boosting: false, health: coupeDef.health, damaged: false, engineOn: false, gear: 1, rpm: 0, drift: 0, defName: coupeDef.name };
    /** @type {VehicleController} Vehicle controller */
    this.vehicle = new VehicleController(this.playerCar, this.worldBuilder, coupeDef, this.physics);
    this.vehicle.state = this.carState;
    this.vehicle.setEngine(true);

    // Speedboat moored at Marina Pier + Coastal Regatta time trial
    /** @type {THREE.Group} Player's boat model */
    this.boatMesh = makeBoat();
    this.boatMesh.position.set(-131, -0.2, -28);
    this.boatMesh.rotation.y = -Math.PI / 2;
    this.renderer.scene.add(this.boatMesh);
    /** @type {BoatController} Boat controller */
    this.boat = new BoatController(this.boatMesh);
    this.boat.state.yaw = -Math.PI / 2;
    /** @type {Object} Regatta mission state */
    this.regatta = { active: false, index: 0, timer: 0, buoys: [], coords: [[-155, -28], [-185, -70], [-215, -10], [-180, 65], [-145, 25]] };

    // Economy system (cash, vehicle ownership, upgrades, safehouses, reputation)
    /** @type {EconomySystem} Economy system */
    this.economy = new EconomySystem();
    /** @type {SafehouseSystem|null} Safehouse system */
    this.safehouseSystem = null;
    this.collectibles = new CollectiblesSystem(this.renderer.scene);
    this.taxiJob = new TaxiJobSystem(this.renderer.scene);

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
    for (let i = 0; i < 3; i++) {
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

    // Performance
    /** @type {number} FPS frame counter */
    this.fpsFrames = 0;
    /** @type {number} FPS elapsed time accumulator */
    this.fpsElapsed = 0;
    /** @type {number} Last measured FPS */
    this.lastFps = 0;
    /** @type {number} Low FPS time accumulator */
    this.lowFpsTime = 0;
    /** @type {number} High FPS time accumulator */
    this.highFpsTime = 0;
    /** @type {number} Adaptive pixel ratio scale */
    this.adaptiveScale = Math.min(window.devicePixelRatio || 1, 1.5);

    // Automatic post-processing quality fallback (reversible; manual settings win)
    /** @type {string|null} Auto quality level ('low'|'medium'|'high') or null for manual */
    this.autoQuality = null;

    // Density scheduler (time-of-day + distance LOD)
    /** @type {number} Traffic density multiplier */
    this.trafficDensity = 1.0;
    /** @type {number} Pedestrian density multiplier */
    this.pedestrianDensity = 1.0;
    /** @type {number} Last density update time */
    this.lastDensityUpdate = 0;
    /** @type {Array} Completed mission IDs */
    this._completedMissions = [];

    // Lifecycle flags
    /** @type {boolean} Whether the game is running */
    this.running = false;
    /** @type {boolean} Whether the game is paused */
    this.paused = false;

    // Attract mode tracking
    /** @type {boolean} Whether attract mode has been shown before */
    this.attractShown = false;

    // Difficulty multipliers (from SettingsSystem)
    /** @type {Object} Difficulty settings and multipliers */
    this.difficulty = {
      name: 'normal',
      damageMultiplier: 1.0,
      policeSpeedMultiplier: 1.0,
      policeAggressionMultiplier: 1.0,
      rewardMultiplier: 1.0,
    };

    // Direct keyboard input (direct fallback for reliable movement)
    /** @type {Object} Direct key state map */
    this._keys = {};
    /** @type {function} Keydown direct listener */
    this._onKeyDownDirect = (e) => { this._keys[e.code] = true; };
    /** @type {function} Keyup direct listener */
    this._onKeyUpDirect = (e) => { this._keys[e.code] = false; };

    // Attract-mode spline camera flyover before gameplay starts
    this.attractCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-135, 18, 85),
      new THREE.Vector3(-95, 14, 25),
      new THREE.Vector3(-60, 22, -45),
      new THREE.Vector3(20, 26, -75),
      new THREE.Vector3(65, 18, 10),
      new THREE.Vector3(-15, 12, 78),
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
  maybeAdjustAutoQuality(dt) {
    const pp = this.renderer && this.renderer.postProcessor;
    if (!pp) return;
    const currentManual = (this.settings && this.settings.postProcessing) || 'medium';

    // If the user has the settings panel open, stop any automatic overrides.
    const settingsOpen = this.settings && this.settings.isVisible ? this.settings.isVisible() : false;
    if (settingsOpen) {
      if (this.autoQuality !== null) {
        this.autoQuality = null;
        pp.setQuality(currentManual);
      }
      return;
    }

    // If currently using a manual quality chosen by the player, only override downward
    // when sustained low FPS; never downgrade below 'medium' automatically.
    const effective = this.autoQuality !== null ? this.autoQuality : currentManual;
    if (this.running && this.lastFps > 0 && this.lastFps < 38 && effective === 'high' && !settingsOpen) {
      this.autoQuality = 'medium';
      pp.setQuality('medium');
      return;
    }
    if (this.running && this.lastFps > 0 && this.lastFps > 55 && this.autoQuality === 'medium' && !settingsOpen) {
      this.autoQuality = 'high';
      pp.setQuality('high');
      return;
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
      this.streamer = new WorldStreamer(this.renderer.scene);
      this.junctions = buildJunctions(252, 30, 16);
      this.pedestrianAI = new PedestrianAI(this.worldBuilder, this.junctions);
      this.addGarage();
      this.addParkedVehicles();
      this.addRegattaBuoys();
      this.addTraffic();
      this.addPedestrians();
      this.safehouseSystem = new SafehouseSystem(this.worldBuilder, this.economy);
      this.safehouseSystem.init(this.renderer.scene);
      this.collectibles.init();
      this.combat = new CombatSystem(this);
      this.combat.install();
      this.audioManager = new AudioManager();
      this.loadGame();

      // Load attract mode flag
      try {
        const saved = localStorage.getItem('solara-bay-attract-shown');
        this.attractShown = saved === 'true';
      } catch (e) {
        this.attractShown = false;
      }

      this.renderer.cameraYaw = this.playerState.yaw;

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

      try { await this.renderer.compileAsync(); } catch (err) { console.warn('Shader warm-up skipped; game will continue:', err); }

      this.ui.loading.style.opacity = '0';
      window.setTimeout(() => { if (this.ui.loading) this.ui.loading.remove(); }, 550);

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

  /**
   * Handle window resize events.
   */
  resize() { this.renderer.resize(); }

  /**
   * Get the current focus position (player, vehicle, or boat).
   * @returns {THREE.Vector3} The focus position
   */
  getFocusPosition() {
    if (this.playerState.inBoat) return this.boatMesh.position;
    return this.playerState.inVehicle ? this.playerCar.position : this.player.position;
  }

  /**
   * Get the district name for a world position.
   * @param {THREE.Vector3} pos - World position
   * @returns {string} District name
   */
  districtFor(pos) {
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
    const rand = (min, max) => min + Math.random() * (max - min);
    const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const tempObject = new THREE.Object3D();
    const lanes = buildRoadNetwork(252, 30, 6);
    for (let i = 0; i < count; i++) {
      const lane = lanes[Math.floor(Math.random() * lanes.length)];
      const t = rand(lane.min + 10, lane.max - 10);
      const lateral = lane.dir > 0 ? 3.2 : -3.2;
      let x, z, yaw;
      if (lane.axis === 'x') { x = t; z = lane.lane + lateral; yaw = lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { x = lane.lane + lateral; z = t; yaw = lane.dir > 0 ? 0 : Math.PI; }
      this.traffic.push({ position: v3(x, 0, z), axis: lane.axis, lane: lane.lane, dir: lane.dir, speed: rand(5, 9), yaw, color: bodyColors[i % bodyColors.length], targetAxis: lane.axis, targetLane: lane.lane, targetDir: lane.dir, crashTimer: 0, baseSpeed: rand(5, 9) });
      tempObject.position.set(x, .36, z); tempObject.rotation.set(0, yaw, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); this.trafficBodyMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(x, .91, z - .12); tempObject.updateMatrix(); this.trafficCabinMesh.setMatrixAt(i, tempObject.matrix);
      this.trafficBodyMesh.setColorAt(i, new THREE.Color(bodyColors[i % bodyColors.length]));
    }
    this.trafficBodyMesh.instanceMatrix.needsUpdate = true; this.trafficCabinMesh.instanceMatrix.needsUpdate = true;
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
    ];
    for (const spot of spots) {
      const def = getVehicleDef(spot.defId);
      const mesh = makeCar(def.color, false);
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

  /**
   * Toggle vehicle entry/exit state.
   */
  toggleVehicle() {
    if (!this.running || this.paused || !this.ui.complete.classList.contains('hidden')) return;
    if (this.playerState.inBoat) {
      this.playerState.inBoat = false;
      this.boat.state.active = false;
      // Disembark onto promenade if close, otherwise nearest shoreline point
      const safeX = clamp(this.boatMesh.position.x + 12, -118, -104);
      const safeZ = clamp(this.boatMesh.position.z, -110, 110);
      this.player.position.set(safeX, 0, safeZ);
      this.playerState.yaw = this.boat.state.yaw;
      this.player.visible = true;
      this.cameraController.setInVehicle(false);
      this.hud.toast('YOU LEFT THE SPEEDBOAT');
      return;
    }
    if (this.playerState.inVehicle) {
      this.playerState.inVehicle = false;
      const side = new THREE.Vector3(Math.cos(this.carState.yaw), 0, -Math.sin(this.carState.yaw));
      const candidate = this.playerCar.position.clone().addScaledVector(side, 2.1);
      if (this.worldBuilder.collidesWithBuildings(candidate, .7)) candidate.copy(this.playerCar.position).addScaledVector(side, -2.1);
      this.player.position.set(candidate.x, 0, candidate.z); this.playerState.yaw = this.carState.yaw;
      this.player.visible = true; this.playerCar.userData.playerInCar = false;
      this.cameraController.setInVehicle(false);
      this.hud.toast('YOU LEFT THE VEHICLE');
    } else if (this.player.position.distanceTo(this.playerCar.position) < 5.5) {
      if (this.carState.health <= 0) {
        this.carState.health = 35;
        this.carState.damaged = true;
        this.playerCar.position.set(-45, 0, 8);
        this.hud.toast('WRECKED VEHICLE TOWED TO GARAGE');
        return;
      }
      this.playerState.inVehicle = true; this.player.visible = false; this.playerCar.userData.playerInCar = true;
      this.carState.velocity = 0; this.cameraController.setInVehicle(true);
      this.vehicle.setEngine(true);
      this.hud.toast('VEHICLE ACQUIRED');
    } else if (this.player.position.distanceTo(this.boatMesh.position) < 15.0) {
      this.playerState.inBoat = true;
      this.player.visible = false;
      this.boat.state.active = true;
      this.boat.state.velocity = 0;
      this.cameraController.setInVehicle(true);
      this.hud.toast('SPEEDBOAT BOARDED · HIT CYAN BUOY TO RACE');
    } else {
      const parked = this.parkedVehicles.find(p => this.player.position.distanceTo(p.position) < 6);
      if (parked) { this.switchVehicle(parked); return; }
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
    // Park current car if player was in one
    if (this.playerCar && this.playerCar.userData.defId) {
      this.playerCar.userData.playerInCar = false;
      this.playerCar.visible = true;
      this.economy.setVehicleHealth(this.playerCar.userData.defId, this.carState.health);
      this.parkedVehicles.push({ mesh: this.playerCar, defId: this.playerCar.userData.defId, position: this.playerCar.position.clone(), yaw: this.playerCar.rotation.y });
    }
    // Remove target from parked list and make it the player car
    this.parkedVehicles = this.parkedVehicles.filter(p => p !== parked);
    parked.mesh.userData.playerInCar = true;
    parked.mesh.visible = false;
    this.playerCar = parked.mesh;
    this.playerCar.userData.defId = parked.defId;
    this.renderer.scene.add(this.playerCar);
    this.carState = { velocity: 0, yaw: parked.yaw, steer: 0, maxSpeed: def.maxSpeed, boost: 0, health: def.health, damaged: false, engineOn: false, gear: 1, defName: def.name };
    this.vehicle = new VehicleController(this.playerCar, this.worldBuilder, def, this.physics);
    this.vehicle.state = this.carState;
    this.vehicle.setEngine(true);

    this.playerState.inVehicle = true;
    this.player.visible = false;
    this.playerCar.userData.playerInCar = true;
    this.cameraController.setInVehicle(true);
    this.player.position.copy(parked.position);
    this.playerState.yaw = parked.yaw;
    this.hud.toast(`VEHICLE SWITCHED · ${def.name}`);
    this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
  }

  /**
   * Open the vehicle shop screen.
   */
  openVehicleShop() {
    if (!this.ui.shopScreen || !this.ui.shopItems) return;
    if (document.pointerLockElement) document.exitPointerLock();
    this.paused = true;
    this.ui.shopScreen.classList.remove('hidden');
    this._renderShop();
  }

  /**
   * Close the vehicle shop screen.
   */
  closeShop() {
    if (this.ui.shopScreen) this.ui.shopScreen.classList.add('hidden');
    this.paused = false;
  }

  /**
   * Render the vehicle shop UI.
   * @private
   */
  _renderShop() {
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
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${w.name}</span><span class="shop-item-desc">${w.description}</span></div>`;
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
      }
      row.appendChild(btn);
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
    if (this.playerState.inVehicle && this.playerCar.userData.defId === vehicleId) {
      const paintMesh = this.playerCar.children.find(c => c.geometry && c.geometry.parameters && c.geometry.parameters.width === 2.1);
      if (paintMesh && paintMesh.material) paintMesh.material.color.setHex(color);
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
    if (this.carState.health >= 100) { this.hud.toast('VEHICLE ALREADY IN GOOD ORDER'); return; }
    const cost = Math.ceil((100 - this.carState.health) * 2);
    if (!this.economy.spendCash(cost)) { this.hud.toast(`NOT ENOUGH CASH · REPAIR COSTS $${cost}`); return; }
    this.carState.health = 100;
    this.carState.damaged = false;
    this.economy.setVehicleHealth(this.playerCar.userData.defId, 100);
    const paint = this.playerCar.children.find(c => c.geometry && c.geometry.parameters && c.geometry.parameters.width === 2.1);
    if (paint && paint.material) paint.material.color.setHex(0xd94d45);
    this.hud.toast(`VEHICLE REPAIRED · $${cost}`);
    this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
    this.saveGame();
  }

  /**
   * Interact with objects in the world (safehouses, garage, missions).
   * @async
   */
  async interact() {
    if (!this.running || this.paused || !this.ui.complete.classList.contains('hidden')) return;
    const pos = this.getFocusPosition();

    // Safehouse save point
    const nearestSafe = this.safehouseSystem ? this.safehouseSystem.getNearestSafehouse(pos, 7.5) : null;
    if (nearestSafe) {
      if (nearestSafe.owned || this.economy.hasPerk('save.anywhere')) {
        this.saveGame();
        this.hud.toast('PROGRESS SAVED AT SAFEHOUSE');
        return;
      } else {
        const def = nearestSafe.def;
        this.hud.toast(`SAFEHOUSE · $${def.cost} TO PURCHASE`);
        // Auto-purchase if can afford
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

    const contactPos = this.mission.getContactPosition();
    if (!this.mission.isActive() && contactPos && pos.distanceTo(new THREE.Vector3(...contactPos)) < 7.5) {
      const nextMissionId = await this.getNextAvailableMissionId();
      await this.startMission(nextMissionId);
      return;
    }
    if (this.mission.isActive()) this.hud.toast('FOLLOW THE PURPLE CHECKPOINT');
    else this.hud.toast('NOTHING TO INTERACT WITH HERE');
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
    wantedSystem.setWanted(def.heatOnStart || 1);
    this.hud.setWanted(wantedSystem.getLevel());
    this.police.spawnUnits(1, this.getFocusPosition(), new THREE.Vector3(-1, 0, 1).normalize());
    this.hud.toast(`JOB ACCEPTED · ${def.title}`);
    this.hud.updateMission(this.mission);
    // Show mission intro dialogue
    const speaker = def.contactId === 'character.tessa-ward' ? 'Tessa Ward' : 'Rhea Solis';
    this.dialogue.say(speaker, def.introCopy || 'Good luck out there.');
  }

  /**
   * Finish the current active mission and apply rewards.
   */
  finishMission() {
    const result = this.mission.finish();
    const reward = Math.round(result.reward * this.difficulty.rewardMultiplier);
    this.playerState.cash += reward;
    wantedSystem.setWanted(0);
    this.police.deactivateAll();
    this.hud.setWanted(wantedSystem.getLevel());
    this.hud.updateMission(this.mission);
    const def = this.mission.getDefinition();
    const copy = (def && def.completionCopy) ? def.completionCopy.replace('${cash}', result.reward.toLocaleString('en-US')) : `You cleared the mission and earned $${result.reward.toLocaleString('en-US')}.`;
    this.ui.completionCopy.textContent = copy;
    this.ui.complete.classList.remove('hidden');
    this.hud.update(this.playerState, this.carState, this.mission, this.districtFor(this.getFocusPosition()));
    // Track completed mission for unlock/prerequisite system
    if (def && !this._completedMissions.includes(def.id)) {
      this._completedMissions.push(def.id);
    }
    // Reputation gains on mission completion
    this.economy.changeReputation('faction.street-racers', 5);
    this.economy.changeReputation('faction.dockworkers', 3);
    // Show completion dialogue
    const speaker = def.contactId === 'character.tessa-ward' ? 'Tessa Ward' : 'Rhea Solis';
    this.dialogue.say(speaker, `Nice work. Here's your $${result.reward.toLocaleString('en-US')}.`);
    this.saveManager.save({
      cash: this.playerState.cash, health: this.playerState.health,
      x: this.getFocusPosition().x, z: this.getFocusPosition().z,
      yaw: this.playerState.inVehicle ? this.carState.yaw : this.playerState.yaw,
      completed: this.mission.state.completed,
      completedMissions: this._completedMissions,
      ownedWeapons: this.combat ? this.combat.getOwnedWeaponIds() : ['weapon.bare-hands'],
      equippedWeapon: this.combat ? this.combat.getWeaponId() : 'weapon.bare-hands',
      pistolAmmo: this.combat ? this.combat.getAmmoState() : null,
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
  /**
   * Fail the current active mission.
   */
  failMission() {
    this.mission.fail();
    wantedSystem.setWanted(0);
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
      this.combat.restoreOwnedWeapons(data.ownedWeapons, data.equippedWeapon);
      this.combat.restoreAmmoState(data.pistolAmmo);
    }
    if (this.collectibles) {
      this.collectibles.fromSaveData(data);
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
      x: p.x,
      z: p.z,
      yaw: this.playerState.inVehicle ? this.carState.yaw : this.playerState.yaw,
      completed: this.mission.state.completed,
      completedMissions: this._completedMissions,
      ownedWeapons: this.combat ? this.combat.getOwnedWeaponIds() : ['weapon.bare-hands'],
      equippedWeapon: this.combat ? this.combat.getWeaponId() : 'weapon.bare-hands',
      pistolAmmo: this.combat ? this.combat.getAmmoState() : null,
      ...this.collectibles.toSaveData(),
      ...this.economy.toSaveData(),
    };
    this.saveManager.save(data);
    this.hud.toast('LOCAL PROGRESS SAVED');
  }

  /**
   * Enter pause state.
   */
  enterPause() {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.ui.pause.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /**
   * Resume game from pause state.
   */
  resumeGame() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.ui.pause.classList.add('hidden');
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
      ui.start.classList.add('hidden'); this.running = true; this.hud.toast('WELCOME TO SOLARA BAY');
    });
    ui.pauseButton.addEventListener('click', () => this.enterPause());
    ui.resumeButton.addEventListener('click', () => this.resumeGame());
    ui.saveButton.addEventListener('click', () => this.saveGame());
    ui.continueButton.addEventListener('click', () => { ui.complete.classList.add('hidden'); });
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
        if (val === 'none') this.audioManager.stopRadio();
        else this.audioManager.setRadioStation(val);
      });
    }

    window.addEventListener('keydown', (e) => {
      audio.start();
      this.audioManager.start();

      // Skip attract mode with any key press
      if (!this.running && this.attractCurve && !this.attractShown) {
        this.attractShown = true;
        try { localStorage.setItem('solara-bay-attract-shown', 'true'); } catch {}
        this.running = true;
        this.hud.toast('WELCOME TO SOLARA BAY');
        return;
      }

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!this.input.keys[e.code]) {
        if (e.code === 'Escape') {
          if (ui.shopScreen && !ui.shopScreen.classList.contains('hidden')) { this.closeShop(); return; }
          if (this.mapSystem && this.mapSystem.isVisible()) { this.mapSystem.hide(); return; }
          if (this.settings && this.settings.isVisible()) { this.settings.hide(); return; }
          if (this.paused) this.resumeGame();
          else this.enterPause();
        }
        if (e.code === 'KeyF') this.toggleVehicle();
        if (e.code === 'KeyE') this.interact();
        if (e.code === 'KeyM') { this.mapSystem.isVisible() ? this.mapSystem.hide() : this.mapSystem.show(); }
        if (e.code === 'Slash') { this.settings.toggle(); }
        if (e.code === 'KeyT' && this.running) {
          const w = this.weather.cycleWeather();
          this.hud.toast(`WEATHER · ${w.toUpperCase()}`);
        }
        if (e.code === 'KeyL' && this.running && this.playerState.inVehicle) {
          this.headlightsManual = this.headlightsManual === null ? !(this.day < 0.45) : !this.headlightsManual;
          this.hud.toast(`HEADLIGHTS · ${this.headlightsManual ? 'ON' : 'OFF'}`);
        }
        if (e.code === 'KeyH' && this.running && this.playerState.inVehicle) {
          audio.playHorn();
        }
        if (e.code === 'KeyG' && this.running && this.playerState.inVehicle && !this.mission.isActive()) {
          if (this.taxiJob.active) {
            this.taxiJob.cancel();
            this.hud.toast('EXPRESS FARE CANCELLED');
          } else {
            const job = this.taxiJob.start(this.playerCar.position);
            if (job) this.hud.toast(`EXPRESS FARE · TO ${job.target.name.toUpperCase()} (${job.timer}S · $${job.reward})`);
          }
        }
        if (e.code === 'KeyB' && this.running) {
          const stations = ['none', 'radio.solara-fm', 'radio.marina-waves', 'radio.coastal-rock'];
          const names = { none: 'OFF', 'radio.solara-fm': 'SOLARA FM', 'radio.marina-waves': 'MARINA WAVES', 'radio.coastal-rock': 'COASTAL ROCK' };
          const cur = this.audioManager.getCurrentRadio() || 'none';
          const next = stations[(stations.indexOf(cur) + 1) % stations.length];
          if (next === 'none') this.audioManager.stopRadio();
          else this.audioManager.setRadioStation(next);
          if (ui.selectRadioStation) ui.selectRadioStation.value = next;
          this.hud.toast(`RADIO · ${names[next]}`);
        }
        if (e.code === 'KeyV' && this.running && !this.playerState.inVehicle && !this.playerState.inBoat) {
          const side = this.cameraController.swapShoulder();
          this.hud.toast(`CAMERA · ${side > 0 ? 'RIGHT' : 'LEFT'} SHOULDER`);
        }
        if (e.code === 'F3') { ui.fps.style.display = ui.fps.style.display === 'block' ? 'none' : 'block'; }
        if (e.code === 'KeyP' && this.running) this.saveGame();
      }
      this.input.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { this.input.keys[e.code] = false; });
    window.addEventListener('blur', () => {
      if (this.timer) this.timer.reset();
      if (this.running && !this.paused) this.enterPause();
    });
    this._onVisibilityChange = () => {
      if (document.hidden) {
        if (this.timer) this.timer.reset();
        if (this.running && !this.paused) this.enterPause();
        if (this.audioManager) this.audioManager.setEnabled(false);
      } else {
        if (this.timer) this.timer.reset();
        if (this.audioManager) this.audioManager.setEnabled(true);
      }
    };
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    this.renderer.onContextLost = () => {
      if (this.timer) this.timer.reset();
      if (this.running && !this.paused) this.enterPause();
      this.hud.toast('WEBGL CONTEXT LOST · WAITING FOR GPU RECOVERY');
    };
    this.renderer.onContextRestored = () => {
      if (this.timer) this.timer.reset();
      this.hud.toast('WEBGL CONTEXT RESTORED');
    };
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
    if (!this.running || this.paused || !ui.complete.classList.contains('hidden')) { ui.prompt.classList.add('hidden'); return; }
    const pos = this.getFocusPosition();
    let label = '';

    // Safehouse
    const nearestSafe = this.safehouseSystem ? this.safehouseSystem.getNearestSafehouse(pos, 7.5) : null;
    if (nearestSafe) {
      const def = nearestSafe.def;
      if (nearestSafe.owned || this.economy.hasPerk('save.anywhere')) {
        label = 'SAVE GAME';
      } else {
        label = `BUY SAFEHOUSE · $${def.cost}`;
      }
    }
    // Garage / shop
    else if (this.playerState.inBoat) {
      label = 'EXIT SPEEDBOAT';
    } else if (this.playerState.inVehicle) {
      if (this.garagePos && pos.distanceTo(this.garagePos) < 7.5) label = 'REPAIR VEHICLE';
      else label = 'EXIT VEHICLE';
    } else if (pos.distanceTo(this.boatMesh.position) < 15.0) label = 'BOARD SPEEDBOAT';
    else if (pos.distanceTo(this.playerCar.position) < 5.5) label = 'ENTER VEHICLE';
    else if (this.garagePos && pos.distanceTo(this.garagePos) < 7.5) label = 'VEHICLE SHOP';
    else if (!this.mission.isActive() && pos.distanceTo(this.mission.getContact().position) < 7.5) label = 'START MARINA RELAY';
    if (label) {
      const key = label === 'EXIT VEHICLE' || label === 'ENTER VEHICLE' || label === 'BOARD SPEEDBOAT' || label === 'EXIT SPEEDBOAT' || label === 'REPAIR VEHICLE' || label === 'VEHICLE SHOP' || label.startsWith('BUY SAFEHOUSE') || label === 'SAVE GAME' ? 'F' : 'E';
      this.hud.showPrompt(label, key);
    } else this.hud.hidePrompt();
  }

  updateCamera(dt) {
    const target = this.getFocusPosition().clone();
    const yaw = this.playerState.inBoat ? this.boat.state.yaw : this.playerState.yaw;
    const speed = this.playerState.inBoat
      ? Math.abs(this.boat.state.velocity)
      : (this.playerState.inVehicle ? Math.abs(this.carState.velocity) : Math.hypot(this.playerState.velocity.x, this.playerState.velocity.z));
    this.cameraController.update(dt, target, yaw, speed);
    this.input.cameraYaw = this.cameraController.yaw;
    this.input.cameraPitch = this.cameraController.pitch;
  }

  updateWorldLighting(dt) {
    const day = (Math.sin((this.gameSeconds / 86400) * Math.PI * 2 - Math.PI / 2) + 1) * .5;
    this.day = day;
    const night = 1 - day;
    const skyDay = new THREE.Color(0xefa78d), skyNight = new THREE.Color(0x111d39);
    this.renderer.scene.background.copy(skyNight).lerp(skyDay, clamp(day * 1.1 + .03, 0, 1));
    const overcast = this.weather ? this.weather.getOvercast() : 0;
    this.renderer.scene.fog.color.copy(new THREE.Color(0x172039)).lerp(new THREE.Color(0xe8a18a), clamp(day, 0, 1)).lerp(new THREE.Color(0x2d3544), overcast * 0.65);
    this.renderer.scene.fog.density = 0.0028 + overcast * 0.0024;
    this.renderer.hemi.intensity = (.62 + day * 1.14) * (1 - overcast * 0.25);
    this.renderer.sun.intensity = (.35 + day * 3.0) * (1 - overcast * 0.65);
    this.renderer.sun.position.set(-70 + Math.cos(this.gameSeconds / 86400 * Math.PI * 2) * 40, 28 + day * 95, 45);
    if (this.renderer.skyDome) {
      const su = this.renderer.skyDome.uniforms;
      su.uDay.value = day;
      su.uTime.value = this.totalTime;
      su.uSunDir.value.copy(this.renderer.sun.position).normalize();
    }
    const waterUniforms = this.worldBuilder.getWaterUniforms();
    if (waterUniforms) {
      waterUniforms.uTime.value = this.totalTime;
      waterUniforms.uDay.value = day;
      waterUniforms.uSunDir.value.copy(this.renderer.sun.position).normalize();
    }
    this.gameSeconds = (this.gameSeconds + dt * 6.5) % 86400;
    const hours = Math.floor(this.gameSeconds / 3600), minutes = Math.floor((this.gameSeconds % 3600) / 60);
    this.ui.clock.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  /**
   * Update traffic vehicles and their AI behavior.
   * @param {number} dt - Delta time in seconds
   */
  updateTraffic(dt) {
    const tempObject = this._tempObj;
    const focus = this.getFocusPosition();
    const inVehicle = this.playerState.inVehicle;
    const playerSpeed = inVehicle ? Math.abs(this.carState.velocity) : Math.hypot(this.playerState.velocity.x, this.playerState.velocity.z);

    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      let speed = t.speed;

      // --- Crash recovery: if crashed recently, back up and turn ---
      if (t.crashTimer > 0) {
        t.crashTimer -= dt;
        speed = -6;
        t.yaw += 1.2 * dt;
        if (t.crashTimer <= 0) {
          t.yaw += Math.PI * 0.5;
        }
      } else {
        // --- Junction / traffic light handling ---
        const ahead = junctionAhead(t.position, t.dir, { axis: t.axis, lane: t.lane, dir: t.dir }, this.junctions, 45);
        let mustStop = false;

        if (ahead) {
          const { junction, dist } = ahead;
          const lightAllows = lightAllowsLane(junction, { axis: t.axis, lane: t.lane, dir: t.dir });
          if (!lightAllows) {
            mustStop = true;
          } else if (dist < 12) {
            speed *= Math.min(1, dist / 12);
          }
        }

        // --- Yield: if player is close and in same lane band, slow ---
        if (inVehicle && !mustStop) {
          const dx = focus.x - t.position.x;
          const dz = focus.z - t.position.z;
          const sameLane = t.axis === 'x' ? Math.abs(t.position.z - t.targetLane) < 6 : Math.abs(t.position.x - t.targetLane) < 6;
          if (sameLane && Math.abs(dx) < 14 && Math.abs(dz) < 14) {
            speed *= 0.35;
          }
        }

        // --- Obstacle avoidance: other traffic ---
        for (let j = 0; j < this.traffic.length; j++) {
          if (j === i) continue;
          const other = this.traffic[j];
          const dx = t.position.x - other.position.x;
          const dz = t.position.z - other.position.z;
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d < 5) {
            speed *= 0.5;
            const awayX = dx / d;
            const awayZ = dz / d;
            t.yaw += Math.atan2(awayX, awayZ) * dt * 1.5;
          }
        }

        // --- Apply stop ---
        if (mustStop) {
          speed = 0;
          const stopPos = stopLinePos(t.position, ahead.junction, { axis: t.axis, lane: t.lane, dir: t.dir }, t.dir);
          const dx2 = stopPos.x - t.position.x;
          const dz2 = stopPos.z - t.position.z;
          const targetYaw = Math.atan2(dx2, dz2);
          let diff = targetYaw - t.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          t.yaw += diff * dt * 1.2;
        }
      }

      // --- Apply movement ---
      if (t.axis === 'x') t.position.x += speed * t.dir * dt; else t.position.z += speed * t.dir * dt;
      wrapPosition(t.position, { axis: t.axis, lane: t.lane, dir: t.dir });
      t.position.y = 0;

      // --- Crash detection: buildings ---
      if (this.worldBuilder.collidesWithBuildings(t.position, 1.4)) {
        t.crashTimer = 2.5;
        t.speed = Math.max(1, t.speed);
      }

      // --- Crash detection: player vehicle (momentum impulse) ---
      if (inVehicle && this.physics) {
        const tVel = this._tempTrafficVel || (this._tempTrafficVel = new THREE.Vector3());
        tVel.set(t.axis === 'x' ? t.speed * t.dir : 0, 0, t.axis === 'z' ? t.speed * t.dir : 0);
        const impact = this.physics.resolveCircleImpulse(
          this.playerCar.position, this.vehicle.velVec, this.vehicle.def.mass || 1.2, 1.55,
          t.position, tVel, 1.1, 1.55, 0.45
        );
        if (impact > 0) {
          t.crashTimer = 2.5;
          t.speed = Math.hypot(tVel.x, tVel.z) * 0.5;
          this.carState.velocity = this.vehicle.velVec.dot(new THREE.Vector3(Math.sin(this.carState.yaw), 0, Math.cos(this.carState.yaw)));
          if (impact > 4) {
            this.vehicle.takeDamage(Math.min(18, Math.round(impact * 0.5)));
            if (this.particles) this.particles.emitSparks(t.position);
            if (this.cameraController) this.cameraController.addShake(Math.min(0.4, impact * 0.025), 0.22);
            audio.playImpact();
          }
        }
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
    this.pedestrianAI.update(dt, this.gameSeconds, focus, playerSpeed);
    const npcs = this.pedestrianAI.getNPCs();
    const tempObject = this._tempObj;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      npc.phase += dt * 5;
      const bob = Math.abs(Math.sin(npc.phase)) * .055;
      if (this.playerState.inVehicle && this.physics) {
        const dx = npc.position.x - this.playerCar.position.x;
        const dz = npc.position.z - this.playerCar.position.z;
        if (dx * dx + dz * dz < 2.9) {
          const speed = Math.hypot(this.vehicle.velVec.x, this.vehicle.velVec.z);
          if (speed > 2.5) {
            const awayX = dx / Math.max(0.1, Math.hypot(dx, dz));
            const awayZ = dz / Math.max(0.1, Math.hypot(dx, dz));
            npc.position.x += awayX * 1.4;
            npc.position.z += awayZ * 1.4;
            npc.state = 'flee';
            npc.stateTimer = 6.0;
            npc.fleeFrom = this.playerCar.position.clone();
            wantedSystem.reportEvent('pedestrian_hit', npc.position, 0.35, 1.5);
            audio.playImpact();
          }
        }
      }
      tempObject.position.set(npc.position.x, .53 + bob, npc.position.z); tempObject.rotation.set(0, npc.direction, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); this.pedestrianBodyMesh.setMatrixAt(i, tempObject.matrix);
      tempObject.position.set(npc.position.x, 1.17 + bob, npc.position.z); tempObject.updateMatrix(); this.pedestrianHeadMesh.setMatrixAt(i, tempObject.matrix);
    }
    this.pedestrianBodyMesh.instanceMatrix.needsUpdate = true; this.pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
  }

  updatePolice(dt) {
    const target = this.getFocusPosition();
    const playerSpeed = this.playerState.inVehicle ? Math.abs(this.carState.velocity) : Math.hypot(this.playerState.velocity.x, this.playerState.velocity.z);

    // Update wanted/heat system
    wantedSystem.update(dt, target, this.playerState.inVehicle, playerSpeed, this.police);

    // Spawn police based on heat when a witness reports or mission is active
    if (wantedSystem.isActive() && this.police.getUnits().every(u => u.state === 'idle')) {
      const pos = target.clone();
      this.police.spawnUnits(wantedSystem.getLevel(), pos, new THREE.Vector3(-1, 0, 1).normalize());
    }

    // Update police units
    const result = this.police.update(dt, target, wantedSystem.getLevel(), this.playerState.inVehicle, playerSpeed, target, this.worldBuilder);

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
    const anyActive = this.police.getUnits().some(u => u.state !== 'idle');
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
      });
    }

    // Slow player when police very close
    if (result.pursuitDistance !== null && result.pursuitDistance < 4.5 && this.playerState.inVehicle) {
      this.carState.velocity *= 0.988;
    }

    // Set wanted stars on HUD
    this.hud.setWanted(wantedSystem.getLevel());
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
    const w = this.combat ? this.combat.getWeapon() : null;
    const weaponName = w ? (w.displayName || w.name) : null;
    const activeState = this.playerState.inBoat ? { velocity: this.boat.state.velocity, health: 100, defName: 'MARINA SPEEDBOAT' } : this.carState;
    if (this.playerState.inVehicle) {
      this.carState.boost = this.vehicle.getBoost();
      this.carState.boosting = this.vehicle.isBoosting();
      this.carState.gear = this.vehicle.getGear();
      this.carState.rpm = this.vehicle.getRPM();
      this.carState.drift = this.vehicle.getDrift();
      this.carState.maxSpeed = this.vehicle.getMaxSpeed();
    }
    this.hud.update(this.playerState, activeState, this.mission, this.districtFor(this.getFocusPosition()), weaponName);
    this.hud.setWanted(this.playerState.wanted);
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

    let targetPedestrian = isNight ? 0.5 : 1.0;
    let targetTraffic = isNight ? 0.6 : 1.0;

    if (this.lastFps > 0 && this.lastFps < 40) {
      targetPedestrian *= 0.5;
      targetTraffic *= 0.6;
    } else if (this.lastFps > 0 && this.lastFps < 50) {
      targetPedestrian *= 0.75;
      targetTraffic *= 0.8;
    }

    this.pedestrianDensity += (targetPedestrian - this.pedestrianDensity) * dt * 0.5;
    this.trafficDensity += (targetTraffic - this.trafficDensity) * dt * 0.5;

    // Adjust active pedestrian instance count (distance LOD via visibility)
    const pedCount = Math.round(18 * this.pedestrianDensity);
    if (this.pedestrianBodyMesh) {
      this.pedestrianBodyMesh.count = Math.max(1, pedCount);
      this.pedestrianBodyMesh.instanceMatrix.needsUpdate = true;
      this.pedestrianHeadMesh.count = Math.max(1, pedCount);
      this.pedestrianHeadMesh.instanceMatrix.needsUpdate = true;
    }

    // Adjust traffic speed scale based on density (fewer cars = faster remaining ones)
    if (this.traffic) {
      for (const t of this.traffic) {
        t.speed = (t.baseSpeed || t.speed) * Math.max(0.4, this.trafficDensity);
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
    this.minimap.draw(
      this.worldBuilder.getBuildingCollision(),
      this.mission,
      this.mission.getContact().position,
      checkpoints,
      this.policeCar.position,
      wantedSystem.isActive(),
      this.getFocusPosition(),
      this.playerState.inVehicle ? this.carState.yaw : this.playerState.yaw,
      this.playerState.inVehicle
    );
  }

  /**
   * Update world streaming and lighting systems.
   * @param {number} dt - Delta time in seconds
   */
  updateStreamingAndLights(dt) {
    const focus = this.getFocusPosition();
    // Chunk streaming / LOD based on player position
    if (this.streamer) this.streamer.setPlayerPosition(focus.x, focus.z);

    // Streetlight intensity pooling: only light the 6 nearest streetlights to the player for GPU perf
    const day = this.day !== undefined ? this.day : 0.5;
    const nightIntensity = 1 - day;
    const streetLights = this.worldBuilder.getStreetlightLights();
    if (streetLights && streetLights.length) {
      const targetIntensity = nightIntensity * 1.65;
      // Sort or pick nearest 6 lights using squared distance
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
      const tl = this.worldBuilder.getTrafficLights();
      if (tl && tl.userData.tlCoords && tl.instanceColor) {
        const green = this._tlGreen || (this._tlGreen = new THREE.Color(0x44ff77));
        const red = this._tlRed || (this._tlRed = new THREE.Color(0xff4444));
        const coords = tl.userData.tlCoords;
        for (let i = 0; i < coords.length; i++) {
          const c = coords[i];
          const junc = this.junctions.find(j => j.x === c.jx && j.z === c.jz);
          const isGreen = junc ? junc.lightState === 'ns_green' : true;
          tl.setColorAt(c.idx, (i % 2 === 0 ? isGreen : !isGreen) ? green : red);
        }
        tl.instanceColor.needsUpdate = true;
      }
    }
  }

  /**
   * Update performance metrics and auto-adjust graphics quality.
   * @param {number} dt - Delta time in seconds
   */
  updatePerformance(dt) {
    this.fpsFrames++; this.fpsElapsed += dt;
    if (this.fpsElapsed >= .5) {
      this.lastFps = Math.round(this.fpsFrames / this.fpsElapsed); this.ui.fps.textContent = `FPS ${this.lastFps}`; this.fpsFrames = 0; this.fpsElapsed = 0;
      if (this.running && this.lastFps < 42) { this.lowFpsTime += .5; this.highFpsTime = 0; }
      else if (this.lastFps > 57) { this.highFpsTime += .5; this.lowFpsTime = 0; }
      else { this.lowFpsTime = Math.max(0, this.lowFpsTime - .5); this.highFpsTime = Math.max(0, this.highFpsTime - .5); }
      if (this.lowFpsTime > 4 && this.adaptiveScale > .82) { this.adaptiveScale = Math.max(.82, this.adaptiveScale - .12); this.renderer.setPixelRatio(this.adaptiveScale); this.renderer.resize(); this.lowFpsTime = 0; this.hud.toast('GRAPHICS AUTO-ADJUSTED'); }
      if (this.highFpsTime > 12 && this.adaptiveScale < Math.min(window.devicePixelRatio || 1, 1.5)) { this.adaptiveScale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), this.adaptiveScale + .08); this.renderer.setPixelRatio(this.adaptiveScale); this.renderer.resize(); this.highFpsTime = 0; }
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
    if (this.running && !this.paused && !this.mapSystem.isVisible() && !this.settings.isVisible() && this.ui.complete.classList.contains('hidden')) {
      const { dt: fixedDt, steps } = this.timer.tick(timeMs);
      const wetness = this.weather ? this.weather.getWetness() : 0;
      for (let s = 0; s < steps; s++) {
        // Merge direct keyboard input into InputManager for reliable movement
        for (const key of Object.keys(this._keys)) {
          this.input.keys[key] = this._keys[key];
        }
        if (!this.playerState.inBoat) {
          this.character.update(fixedDt, this.input, this.input.cameraYaw);
          this.vehicle.update(fixedDt, this.input, wetness);
        }
        this.boat.update(fixedDt, this.input, this.totalTime);
        if (this.physics) this.physics.updateProps(fixedDt);
      }
      if (this.playerState.inVehicle && this.carState.health <= 0) {
        this.vehicle.setEngine(false);
        if (this.particles) this.particles.emitSparks(this.playerCar.position);
        this.toggleVehicle();
        this.hud.toast('VEHICLE DISABLED · TOWED OR REPAIR AT GARAGE');
      }
      if (this.carState.lastImpact) {
        const imp = this.carState.lastImpact;
        this.carState.lastImpact = 0;
        if (this.particles) this.particles.emitSparks(this.playerCar.position);
        if (this.cameraController) this.cameraController.addShake(Math.min(0.42, imp * 0.025), 0.22);
      }
      this.updateRegatta(dt);
      // Engine audio: pitch scales with speed
      if (this.playerState.inVehicle) {
        audio.setEngine(this.carState.velocity, true);
        audio.updateSiren(dt);
        const drifting = Math.abs(this.carState.velocity) > 9 && (this.input.brakeHeld() || Math.abs(this.carState.steer) > 0.45);
        audio.setTireScreech(drifting);
        if (this.particles && Math.abs(this.carState.velocity) > 8 && (this.input.brakeHeld() || Math.abs(this.carState.steer) > 0.35)) {
          if (Math.random() < 0.65) this.particles.emitTireSmoke(this.playerCar.position, this.carState.yaw);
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
        audio.setEngine(this.boat.state.velocity * 0.85, true);
        audio.setSiren(false);
        audio.setTireScreech(false);
        if (this.particles && Math.abs(this.boat.state.velocity) > 4 && Math.random() < 0.8) {
          this.particles.emitWaterWake(this.boatMesh.position, this.boat.state.yaw);
        }
      } else {
        audio.setEngine(0, false);
        audio.setSiren(false);
        audio.setTireScreech(false);
      }
      this.updateTraffic(dt);
      this.updatePedestrians(dt);
      if (this.combat) {
        this.combat.update(dt);
      } else {
        console.warn('CombatSystem not initialized yet');
      }
      this.updateDensity(dt);
      this.dialogue.update(dt);

      // Witness reports: pedestrians report crimes (reckless driving, collisions)
      const focus = this.getFocusPosition();
      const npcs = this.pedestrianAI.getNPCs();
      const playerSpeed = this.playerState.inVehicle ? Math.abs(this.carState.velocity) : Math.hypot(this.playerState.velocity.x, this.playerState.velocity.z);

      // Reckless driving: pedestrians within 10m report when player is fast
      if (this.playerState.inVehicle && Math.abs(this.carState.velocity) > 7) {
        for (const npc of npcs) {
          if (npc.position.distanceTo(focus) < 10) {
            wantedSystem.reportEvent('reckless_driving', npc.position, 0.3, 3.0);
            break; // one report per frame
          }
        }
      }

      // Traffic collisions: nearby pedestrians witness player crashes
      if (this.carState.damaged) {
        for (const npc of npcs) {
          if (npc.position.distanceTo(focus) < 8) {
            wantedSystem.reportEvent('collision_witnessed', npc.position, 0.2, 2.5);
            break;
          }
        }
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
      if (this.taxiJob) {
        const fareRes = this.taxiJob.update(dt, this.totalTime, this.getFocusPosition(), this.playerState.inVehicle);
        if (fareRes && fareRes.status === 'completed') {
          this.economy.addCash(fareRes.reward);
          this.playerState.cash = this.economy.getCash();
          this.economy.changeReputation('faction.city-council', 2);
          this.hud.toast(`FARE DELIVERED AT ${fareRes.name.toUpperCase()} · +$${fareRes.reward}`);
          this.saveGame();
        } else if (fareRes && fareRes.status === 'failed') {
          this.hud.toast('EXPRESS FARE FAILED');
        }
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
    // Update audio listener position for spatial ambience
    if (this.audioManager) {
      const focus = this.getFocusPosition();
      this.audioManager.setListenerPosition(focus.x, focus.z);
      this.audioManager.updateDucking(dt);
    }
    if (this.running && !this.paused && !this.mapSystem.isVisible() && !this.settings.isVisible()) {
      this.updateCamera(dt);
    } else if (!this.running && this.attractCurve && !this.attractShown) {
      const t = (this.totalTime * 0.028) % 1;
      const pos = this.attractCurve.getPointAt(t);
      const look = this.attractCurve.getPointAt((t + 0.06) % 1);
      this.renderer.camera.position.copy(pos);
      this._attractLook.set(look.x * 0.4, 5, look.z * 0.4);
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
    if (this.running && !this.paused) this.maybeAdjustAutoQuality(dt);
    // Update cascaded shadow maps each frame
    if (this.csm) this.csm.update();
    this.renderer.render(dt);
  }

  /**
   * Clean up all game resources and unload the application.
   */
  dispose() {
    this.input.uninstall();
    if (this.combat) this.combat.uninstall();
    if (this.weather) this.weather.dispose();
    if (this.particles) this.particles.dispose();
    if (this.physics) this.physics.dispose();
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
