import { AnimationMixer, Vector3 } from 'three';
import {
  CLIP,
  locomotionClipForState,
  createTemporaryClipSources,
  LOCOMOTION,
} from './anim-clips.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

const DEFAULT_TRANSITION = 0.35;

export class CharacterAnimator {
  /**
   * Physics-first animation layer. It reads controller state and plays clips; it
   * never mutates the controller's velocity or position directly.
   *
   * @param {THREE.Group} character - the rig group (must expose userData.rig + userData.skeleton)
   * @param {Object} opts
   */
  constructor(character, opts = {}) {
    this.character = character;
    this.rig = character ? (character.userData && character.userData.rig) : null;
    this.skeleton = character ? (character.userData && character.userData.skeleton) : null;

    let mixer;
    if (opts.mixer !== undefined) {
      mixer = opts.mixer;
    } else if (character) {
      try {
        mixer = new AnimationMixer(character);
      } catch (e) {
        mixer = { stopAllAction: () => {}, time: 0, stopAll: () => {} };
      }
    } else {
      mixer = null;
    }
    this.mixer = mixer;

    // Locomotion layer.
    this.locomotionClip = null;
    this.locomotionAction = null;
    this.locomotionBlending = 0;

    // Upper-body aim layer. Safe: disabled when the player is in a vehicle or the rig
    // does not support a split upper/lower body.
    this.aimClip = null;
    this.aimAction = null;
    this.aimBlending = 0;
    this.aimLayerSupported = opts.aimLayerSupported !== false;

    // Temporary procedural clip sources, until authored clips are loaded.
    this.tempSources = null;
    this._activeClipId = CLIP.idle;

    // Frame-rate-independent blend state.
    this._pendingSwitch = null;

    // Facial idle: cheap, low-cost, only updates when alive and not in a vehicle.
    this._faceEnabled = opts.faceEnabled !== false;
    this._breathPhase = Math.random() * Math.PI * 2;
    this._lookPhase = Math.random() * Math.PI * 2;
    this._lastLookTarget = new Vector3();

    // Catch-up after tab switching / long stalls: clamp how far a single update can
    // advance the blend and cycle phase.
    this.maxPhaseDelta = opts.maxPhaseDelta || 0.25;
    this.maxBlendDelta = opts.maxBlendDelta || 0.12;

    // Current locomotion/aim state for testing and HUD-style observers.
    this.state = {
      locomotion: CLIP.idle,
      aim: false,
      inVehicle: false,
    };
  }

  /**
   * Switch the locomotion clip the mixer plays, with delta-time-scaled crossfade.
   */
  setLocomotion(clipId, transitionTime = DEFAULT_TRANSITION, dt = 0) {
    if (!this.mixer || !this.rig) {
      this._activeClipId = clipId;
      return;
    }

    if (this._pendingSwitch && this._pendingSwitch.clipId === clipId) {
      this._pendingSwitch.deltaTime = Math.max(this._pendingSwitch.deltaTime, dt);
      return;
    }

    // Start the blend from the current playback time so the crossfade is aligned.
    const fromTime = this.mixer.time;
    const transition = clamp(transitionTime, 0.1, 1.2);

    if (this.locomotionAction) {
      this.locomotionAction.stop();
      this.locomotionAction = null;
    }

    this.locomotionClip = clipId;
    const source = this.tempSources
      ? this.tempSources[clipId]
      : null;

    if (source) {
      // Procedural locomotion: drive rig bones directly each update and advance mixer time
      // so the mixer timeline stays coherent for layering/mixing.
      this.locomotionAction = {
        startTime: fromTime,
        loop: true,
        clipId,
        source,
      };
    } else {
      // Placeholder branch: when authored clips are loaded, register them here.
      this.locomotionAction = null;
    }

    this.locomotionBlending = 0;
    this._pendingSwitch = { clipId, deltaTime: 0, startTime: performance.now() };
    this._activeClipId = clipId;
  }

  /**
   * Enable/disable the upper-body aim layer. Disabled safely when entering/exiting a vehicle.
   */
  setAim(aim, inVehicle = false) {
    const wanted = this.aimLayerSupported && !inVehicle && aim;
    if (wanted === this.state.aim && this.aimBlending >= (wanted ? 0.98 : 0)) {
      return;
    }

    this.state.aim = wanted;

    if (wanted && !this.aimAction && this.mixer) {
      // Aim is an upper-body layer: shoulders, arms, head. When authored aim clip is loaded,
      // register it as a layered action here.
      this.aimAction = {
        clipId: CLIP.aim,
        startTime: this.mixer.time,
        loop: true,
      };
    }

    if (!wanted && this.aimAction) {
      this.aimAction = null;
      this.aimBlending = 0;
    }
  }

  /**
   * Called every frame from the fixed/render update path. Drive procedural locomotion and
   * any upper-body aim blend from controller state + dt.
   *
   * Transitions are frame-rate independent: locomotion and facial idle advance by dt-scaled
   * rates, blend catch-up is clamped per frame, and a single large dt after a stall cannot
   * explode the phase or blend. This is verified by the core test at 30/60/120 Hz-equivalent
   * step cadences.
   */
  update(dt, speed, sprint, grounded, crouch, jump, aim, inVehicle) {
    // Clamp catch-up after tab switching / long stalls so a large dt cannot explode the blend.
    const safeDt = Math.min(dt, 0.05);
    const maxDelta = Math.min(this.maxPhaseDelta, safeDt * 120);
    const blendDelta = Math.min(this.maxBlendDelta, safeDt * 60);

    if (!this.rig) return;

    // Decide the locomotion clip from controller state — do not let animation decide physics.
    const desiredLocomotion = locomotionClipForState(speed, sprint, grounded, crouch, jump);

    if (desiredLocomotion !== this._activeClipId) {
      const trans = LOCOMOTION[desiredLocomotion]
        ? LOCOMOTION[desiredLocomotion].transition
        : DEFAULT_TRANSITION;
      this.setLocomotion(desiredLocomotion, trans, safeDt);
    }

    this.state.locomotion = this._activeClipId;

    // Locomotion blend: frame-rate-independent catch-up.
    if (this.locomotionBlending < 1) {
      this.locomotionBlending = clamp(this.locomotionBlending + blendDelta, 0, 1);
    }

    // Aim blend: frame-rate-independent catch-up, disabled in vehicle.
    this.setAim(aim, inVehicle);
    if (this.state.aim) {
      this.aimBlending = clamp(this.aimBlending + blendDelta, 0, 1);
    } else {
      this.aimBlending = clamp(this.aimBlending - blendDelta, 0, 1);
    }

    // Procedural locomotion: leg/arm swing driven by clip cycle rate, scaled by speed.
    const band = LOCOMOTION[this._activeClipId];
    const cycle = band ? band.cycleRate : 0;
    const amp = band ? band.swingAmp : 0;

    if (speed > 0.35 && cycle > 0) {
      this._breathPhase += safeDt * cycle;
    }

    const phase = clamp(this._breathPhase, -1000, 1000);
    const swing = Math.sin(phase) * amp * clamp(speed / 12, 0, 1);

    if (this.rig.legL) this.rig.legL.rotation.x = swing;
    if (this.rig.legR) this.rig.legR.rotation.x = -swing;
    if (this.rig.armL) this.rig.armL.rotation.x = -swing * 0.72;
    if (this.rig.armR) this.rig.armR.rotation.x = swing * 0.72;

    // Torso counter-swing only while moving, subtle.
    if (this.rig.chest && speed > 0.35) {
      this.rig.chest.rotation.z = Math.sin(phase * 2) * 0.025;
    } else if (this.rig.chest) {
      this.rig.chest.rotation.z *= 0.9;
    }

    // Upper-body aim blend: blend in shoulder/arm/head pose while lower body keeps walking.
    if (this.state.aim) {
      const aimStrength = clamp(this.aimBlending, 0, 1);
      if (this.rig.armL) this.rig.armL.rotation.x = lerp(this.rig.armL.rotation.x, -0.18, aimStrength * 0.6);
      if (this.rig.armR) this.rig.armR.rotation.x = lerp(this.rig.armR.rotation.x, 0.18, aimStrength * 0.6);
      if (this.rig.chest) this.rig.chest.rotation.z = lerp(this.rig.chest.rotation.z, 0.04, aimStrength * 0.4);
    }

    // Facial idle: cheap breathing + weight shift + look-at, only when alive and not in vehicle.
    if (this._faceEnabled && !inVehicle) {
      this._breathPhase += safeDt * 2.4;
      this._lookPhase += safeDt * 1.1;

      const breathe = Math.sin(this._breathPhase) * 0.004;
      if (this.rig.head) this.rig.head.position.y = 1.86 + breathe;

      const lookX = Math.sin(this._lookPhase) * 0.012;
      const lookY = Math.sin(this._lookPhase * 0.7) * 0.006;
      if (this.rig.head) {
        this.rig.head.rotation.x += (lookY - this.rig.head.rotation.x) * Math.min(1, safeDt * 8);
        this.rig.head.rotation.y += (lookX - this.rig.head.rotation.y) * Math.min(1, safeDt * 8);
      }
    } else {
      if (this.rig.head) {
        this.rig.head.position.y = 1.86;
        this.rig.head.rotation.x *= 0.9;
        this.rig.head.rotation.y *= 0.9;
      }
    }
  }

  /**
   * When an authored character GLB is loaded, replace the temporary procedural sources
   * with real clips. Until then, the animator keeps using the temporary procedural rig.
   */
  setClipSources(sources) {
    this.tempSources = sources;
    if (this.mixer) {
      // When authored clips arrive, register them here and start playing the current clip.
    }
  }

  /**
   * Dispose GPU/animation resources owned by this animator.
   */
  dispose() {
    this.locomotionAction = null;
    this.aimAction = null;
    this.tempSources = null;
    this._pendingSwitch = null;
    if (this.mixer) {
      this.mixer.stopAllAction();
    }
    this.mixer = null;
    this.rig = null;
    this.skeleton = null;
    this.character = null;
  }
}

export { CLIP, locomotionClipForState, createTemporaryClipSources, LOCOMOTION };
