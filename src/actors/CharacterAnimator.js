import * as THREE from 'three';
import { MOVEMENT_CONFIG } from '../data/movement-config.js';
import {
  CLIP,
  CLIP_EVENTS,
  LOCOMOTION,
  ONE_SHOT_CLIP_IDS,
  PHASE_MATCH_CLIPS,
  UPPER_BODY_BONES,
  UPPER_BODY_CLIP_IDS,
  buildProceduralAnimationClips,
  createTemporaryClipSources,
  getReloadClipForWeapon,
  locomotionClipForState,
} from './anim-clips.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const DEFAULT_TRANSITION = 0.18;

const REF_SPEED = MOVEMENT_CONFIG.locomotion.refSpeed;
const THIGH_LEN = 0.40;
const SHIN_LEN = 0.42;

// Gait reference speeds used for speed-matched cycle scaling (anti-skate).
const GAIT_REF_SPEED = {
  [CLIP.walk]: REF_SPEED.walk,
  [CLIP.jog]: REF_SPEED.jog,
  [CLIP.sprint]: REF_SPEED.sprint,
  [CLIP.crouch]: REF_SPEED.crouch,
  [CLIP.crouchWalk]: REF_SPEED.crouch,
  [CLIP.crouchStrafeL]: REF_SPEED.crouch * 0.9,
  [CLIP.crouchStrafeR]: REF_SPEED.crouch * 0.9,
  [CLIP.crouchBack]: REF_SPEED.crouch * 0.85,
  [CLIP.prone]: REF_SPEED.prone,
  [CLIP.strafeLeft]: REF_SPEED.strafe,
  [CLIP.strafeRight]: REF_SPEED.strafe,
  [CLIP.walkBack]: REF_SPEED.walkBack,
  [CLIP.swim]: 3.2,
  [CLIP.swimSprint]: 5.2,
};

const UPPER_SET = new Set(UPPER_BODY_BONES);

export class CharacterAnimator {
  /**
   * Physics-first AnimationMixer controller.
   * Layered base locomotion + upper-body masked overlays + additive recoil/flinch,
   * phase-matched damped crossfades, 2-bone foot-plant IK, and frame-accurate events.
   */
  constructor(character, opts = {}) {
    this.character = character;
    this.rig = character ? (character.userData && character.userData.rig) : null;
    this.skeleton = character ? (character.userData && character.userData.skeleton) : null;

    // Optional ground sampler (x, z) -> groundY | null used for foot IK / planting.
    this._groundSampler =
      typeof opts.groundSampler === 'function'
        ? opts.groundSampler
        : (character && character.userData && typeof character.userData.groundHeightAt === 'function')
          ? ((x, z) => character.userData.groundHeightAt(x, z))
          : () => null;

    this._eventListener = typeof opts.onEvent === 'function' ? opts.onEvent : null;

    let mixer;
    if (opts.mixer !== undefined) {
      mixer = opts.mixer;
    } else if (character) {
      try {
        mixer = new THREE.AnimationMixer(character);
      } catch {
        mixer = { stopAllAction: () => {}, time: 0, stopAll: () => {} };
      }
    } else {
      mixer = null;
    }
    this.mixer = mixer;
    this._supportsRealMixer = Boolean(this.mixer && typeof this.mixer.clipAction === 'function');

    this.clips = {};
    this.actions = {};
    this.locomotionClip = null;
    this.locomotionAction = null;
    this.locomotionBlending = 0;

    // Upper-body aim layer (masked to upper-body tracks only so lower-body locomotion keeps playing)
    this.aimClip = null;
    this.aimAction = null;
    this.aimBlending = 0;
    this.aimLayerSupported = opts.aimLayerSupported !== false;

    // Upper-body hit reaction, melee & contextual overlays
    this.hitAction = null;
    this._hitTimer = 0;
    this._meleeAction = null;
    this._meleeClipId = null;
    this._meleeTimer = 0;
    this._meleeDuration = 0.34;
    this._overlayAction = null;
    this._overlayClipId = null;
    this._overlayTimer = 0;
    this._overlayDuration = 0.4;
    this._guardWeight = 0;
    this._guarding = false;
    this._aimPitch = 0;

    // Additive recoil / hit flinch springs (pitch + yaw, zero allocations)
    this._recoilSpring = 0;
    this._recoilYawSpring = 0;
    this._flinchSpring = 0;
    this._flinchYaw = 0;

    // Smooth 2-bone IK state
    this._ikSmoothL = 0;
    this._ikSmoothR = 0;
    this._ikHipSmooth = 0;
    this._hipsBaseY = this.rig?.hips?.position?.y ?? 0.86;
    this._anklePitchL = 0;
    this._anklePitchR = 0;

    // One-shot transition timer
    this._oneShotClip = null;
    this._oneShotTimer = 0;
    this._prevSpeed = 0;
    this._prevMoving = false;
    this._prevInVehicle = false;
    this._prevGrounded = true;
    this._prevVelocityYaw = null;
    this._idleTimer = 0;
    this._idleVariantIndex = 0;
    this._equippedWeaponId = '';

    // Steering / yoke tracking springs
    this._steerSmooth = 0;
    this._pitchSmooth = 0;

    this.tempSources = null;
    this._activeClipId = CLIP.idle;
    this._pendingSwitch = null;

    // Frame-accurate event state (strictly once per cycle, zero GC)
    this._prevLocoNorm = 0;
    this._prevMeleeNorm = 0;
    this._prevOverlayNorm = 0;
    this._firedLocoFlags = 0;
    this._firedMeleeFlags = 0;
    this._firedOverlayFlags = 0;
    this._eventQueue = [];
    this._eventPool = Array.from({ length: 16 }, () => ({ marker: '', clipId: '', t: 0 }));
    this._eventPoolCursor = 0;
    this.lastFootPlant = null;

    // Low-cost facial/head idle motion (breathing + look-at) when visible & within 55m
    this._faceEnabled = opts.faceEnabled !== false;
    this._breathPhase = Math.random() * Math.PI * 2;
    this._lookPhase = Math.random() * Math.PI * 2;
    this._lodCullDistSq = 55 * 55;
    this._lodAccumDt = 0;
    this._lodCounter = 0;

    // Clamp catch-up after tab switching / stalls
    this.maxPhaseDelta = opts.maxPhaseDelta || 0.25;
    this.maxBlendDelta = opts.maxBlendDelta || 0.12;

    this.state = {
      locomotion: CLIP.idle,
      aim: false,
      inVehicle: false,
      guarding: false,
      overlay: null,
      melee: null,
      lodTier: 'near',
    };

    // Per-foot plant phase for fallback & IK stance gating
    this._footPhaseL = 0;
    this._footPhaseR = Math.PI;
    this._lastStepCycleSide = null;

    // Preallocated scratch vectors (zero per-frame allocation)
    this._scratchFootL = new THREE.Vector3();
    this._scratchFootR = new THREE.Vector3();
    this._scratchHip = new THREE.Vector3();

    if (this._supportsRealMixer) {
      this._registerClips(opts.clips && opts.clips.length ? opts.clips : buildProceduralAnimationClips());
    }
  }

  _filterUpperBodyClip(clip) {
    if (!clip) return null;
    const filteredTracks = clip.tracks.filter((track) => {
      const node = String(track.name || '').split('.')[0];
      return UPPER_SET.has(node);
    });
    if (filteredTracks.length === 0) return clip;
    return new THREE.AnimationClip(clip.name, clip.duration, filteredTracks);
  }

  _registerClips(clipInput) {
    if (!this._supportsRealMixer) return;
    if (this.character && this.character.userData) {
      this.character.userData.managedByMixer = true;
    }
    const clipMap = {};
    if (Array.isArray(clipInput)) {
      for (const c of clipInput) {
        if (c && c.name) clipMap[c.name.toLowerCase()] = c;
      }
    } else if (clipInput && typeof clipInput === 'object') {
      Object.assign(clipMap, clipInput);
    }
    this.clips = clipMap;
    this.actions = {};
    for (const [id, rawClip] of Object.entries(clipMap)) {
      const clip = UPPER_BODY_CLIP_IDS.has(id) ? this._filterUpperBodyClip(rawClip) : rawClip;
      const action = this.mixer.clipAction(clip);
      if (ONE_SHOT_CLIP_IDS.has(id)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.actions[id] = action;
    }

    if (this.actions[CLIP.idle]) {
      this.locomotionAction = this.actions[CLIP.idle];
      this.locomotionAction.reset().setEffectiveWeight(1).play();
      this.locomotionBlending = 1;
    }
    if (this.actions[CLIP.aim]) {
      this.aimAction = this.actions[CLIP.aim];
      this.aimAction.reset().setEffectiveWeight(0).play();
    }
    if (this.actions[CLIP.hitReaction]) {
      this.hitAction = this.actions[CLIP.hitReaction];
    }
  }

  /**
   * Bind a newly swapped character mesh (e.g. outfit rebuild or authored GLTF load)
   * while preserving active animation state cleanly.
   */
  setCharacter(character, clips = null) {
    if (this.mixer && this.mixer.stopAllAction) this.mixer.stopAllAction();
    this.character = character;
    this.rig = character ? (character.userData && character.userData.rig) : null;
    this.skeleton = character ? (character.userData && character.userData.skeleton) : null;
    this._hipsBaseY = this.rig?.hips?.position?.y ?? 0.86;
    this.locomotionAction = null;
    this.aimAction = null;
    this.hitAction = null;
    this._meleeAction = null;
    this._overlayAction = null;
    if (character) {
      try {
        this.mixer = new THREE.AnimationMixer(character);
        this._supportsRealMixer = typeof this.mixer.clipAction === 'function';
      } catch {
        this._supportsRealMixer = false;
      }
    }
    this._groundSampler =
      character && character.userData && typeof character.userData.groundHeightAt === 'function'
        ? ((x, z) => character.userData.groundHeightAt(x, z))
        : () => null;
    if (this._supportsRealMixer) {
      this._registerClips(clips && clips.length ? clips : buildProceduralAnimationClips());
    }
  }

  setEventListener(cb) {
    this._eventListener = typeof cb === 'function' ? cb : null;
  }

  /**
   * Drains events emitted during the most recent update() without allocating a new array.
   * Callers should read synchronously before the next update().
   */
  drainEvents() {
    return this._eventQueue;
  }

  _emitEvent(marker, clipId, t) {
    if (marker === 'footPlantL') this.lastFootPlant = 'left';
    else if (marker === 'footPlantR') this.lastFootPlant = 'right';
    const slot = this._eventPool[this._eventPoolCursor & 15];
    this._eventPoolCursor++;
    slot.marker = marker;
    slot.clipId = clipId;
    slot.t = t;
    this._eventQueue.push(slot);
    if (this._eventListener) {
      this._eventListener(marker, slot);
    }
  }

  _checkClipEvents(clipId, prevNorm, curNorm, firedMask, allowFootsteps) {
    const events = CLIP_EVENTS[clipId];
    if (!events || events.length === 0) return firedMask;
    let mask = firedMask;
    const wrapped = curNorm < prevNorm - 0.25;
    if (wrapped) mask = 0;

    for (let i = 0; i < events.length; i++) {
      const bit = 1 << i;
      if ((mask & bit) !== 0) continue;
      const ev = events[i];
      const isFoot = ev.marker === 'footPlantL' || ev.marker === 'footPlantR';
      if (isFoot && !allowFootsteps) continue;
      const crossed = wrapped
        ? (ev.t <= curNorm || ev.t > prevNorm)
        : (ev.t > prevNorm && ev.t <= curNorm);
      if (crossed || (prevNorm === 0 && curNorm >= ev.t)) {
        mask |= bit;
        this._emitEvent(ev.marker, clipId, ev.t);
      }
    }
    return mask;
  }

  triggerMeleeCombo(comboStep = 1, duration = 0.34) {
    const clipId = comboStep >= 3 ? CLIP.melee3 : (comboStep === 2 ? CLIP.melee2 : CLIP.melee1);
    if (this._meleeAction && this._supportsRealMixer) {
      this._meleeAction.setEffectiveWeight(0);
    }
    this._meleeDuration = Math.max(0.18, duration);
    this._meleeTimer = this._meleeDuration;
    this._meleeClipId = clipId;
    this._prevMeleeNorm = 0;
    this._firedMeleeFlags = 0;
    this.state.melee = clipId;
    if (this._supportsRealMixer && this.actions[clipId]) {
      this._meleeAction = this.actions[clipId];
      const clipDur = Math.max(0.16, this._meleeAction.getClip()?.duration || duration);
      this._meleeAction.reset().setEffectiveTimeScale(clipDur / this._meleeDuration).setEffectiveWeight(0.95).fadeIn(0.05).play();
    }
    return clipId;
  }

  _triggerUpperOverlay(clipId, duration = 0.42, weight = 0.92) {
    if (this._overlayAction && this._supportsRealMixer) {
      this._overlayAction.setEffectiveWeight(0);
    }
    this._overlayDuration = Math.max(0.16, duration);
    this._overlayTimer = this._overlayDuration;
    this._overlayClipId = clipId;
    this._prevOverlayNorm = 0;
    this._firedOverlayFlags = 0;
    this.state.overlay = clipId;
    if (this._supportsRealMixer && this.actions[clipId]) {
      this._overlayAction = this.actions[clipId];
      const clipDur = Math.max(0.16, this._overlayAction.getClip()?.duration || duration);
      this._overlayAction.reset().setEffectiveTimeScale(clipDur / this._overlayDuration).setEffectiveWeight(weight).fadeIn(0.06).play();
    }
    return clipId;
  }

  triggerParry(duration = 0.32) {
    return this._triggerUpperOverlay(CLIP.parry, duration, 0.96);
  }

  triggerReload(duration = 1.4, weaponId = '') {
    const wid = weaponId || this._equippedWeaponId || this.character?.userData?.equippedWeaponId || '';
    const clipId = wid ? getReloadClipForWeapon(wid) : CLIP.reload;
    return this._triggerUpperOverlay(clipId, duration, 0.94);
  }

  triggerFinisher(duration = 0.56) {
    return this._triggerUpperOverlay(CLIP.finisher, duration, 0.98);
  }

  triggerTelegraph(duration = 0.45) {
    return this._triggerUpperOverlay(CLIP.telegraphWindup, duration, 0.95);
  }

  triggerWeaponDraw(holster = false, duration = 0.28) {
    return this._triggerUpperOverlay(holster ? CLIP.weaponHolster : CLIP.weaponDraw, duration, 0.90);
  }

  triggerConsume(kind = 'colada', duration = 1.1) {
    const clipId = kind === 'armor' ? CLIP.armorStrap : (kind === 'phone' ? CLIP.phoneCheck : (kind === 'wave' ? CLIP.wave : CLIP.drinkColada));
    return this._triggerUpperOverlay(clipId, duration, 0.94);
  }

  triggerVehicleHorn(duration = 0.32) {
    return this._triggerUpperOverlay(CLIP.vehicleHorn, duration, 0.92);
  }

  triggerVehicleShift(duration = 0.38) {
    return this._triggerUpperOverlay(CLIP.vehicleShift, duration, 0.90);
  }

  triggerDodgeRoll(duration = 0.46) {
    this.triggerOneShot(CLIP.dodgeRoll, duration);
  }

  triggerVault(duration = 0.52) {
    this.triggerOneShot(CLIP.vaultMantle, duration);
  }

  triggerClimbOut(duration = 0.72) {
    this.triggerOneShot(CLIP.climbOut, duration);
  }

  triggerBailout(duration = 0.65) {
    this.triggerOneShot(CLIP.vehicleBailout, duration);
  }

  triggerGetup(faceDown = false, duration = 0.95) {
    this.triggerOneShot(faceDown ? CLIP.getupFaceDown : CLIP.getupFaceUp, duration);
  }

  triggerLandAbsorb(duration = 0.36) {
    this.triggerOneShot(CLIP.landAbsorb, duration);
  }

  setGuard(active = false) {
    this._guarding = Boolean(active);
    this.state.guarding = this._guarding;
  }

  setAimPitch(pitch = 0) {
    this._aimPitch = clamp(Number.isFinite(pitch) ? pitch : 0, -0.75, 0.75);
  }

  addRecoilImpulse(amount = 0.14, yawAmount = 0) {
    const p = Number.isFinite(amount) ? amount : 0;
    const y = Number.isFinite(yawAmount) ? yawAmount : 0;
    this._recoilSpring = clamp(this._recoilSpring + p, 0, 0.42);
    this._recoilYawSpring = clamp(this._recoilYawSpring + y, -0.22, 0.22);
  }

  interruptCombatAction() {
    this._meleeTimer = 0;
    this._meleeClipId = null;
    this.state.melee = null;
    if (this._meleeAction && this._supportsRealMixer) {
      this._meleeAction.setEffectiveWeight(0);
      this._meleeAction.stop();
    }
    this._meleeAction = null;
    this._overlayTimer = 0;
    this._overlayClipId = null;
    this.state.overlay = null;
    if (this._overlayAction && this._supportsRealMixer) {
      this._overlayAction.setEffectiveWeight(0);
      this._overlayAction.stop();
    }
    this._overlayAction = null;
  }

  triggerOneShot(clipId, duration = 0.42) {
    if (clipId === CLIP.hitReaction) {
      this.interruptCombatAction();
      this._hitTimer = Math.max(this._hitTimer, duration);
      this._flinchSpring = clamp(this._flinchSpring + 0.22, 0, 0.38);
      this._flinchYaw = (Math.random() > 0.5 ? 1 : -1) * 0.12;
      if (this.hitAction && this._supportsRealMixer) {
        this.hitAction.reset().setEffectiveWeight(0.9).fadeIn(0.06).play();
      }
      return;
    }
    this._oneShotClip = clipId;
    this._oneShotTimer = duration;
    const trans = LOCOMOTION[clipId] ? LOCOMOTION[clipId].transition : 0.14;
    this.setLocomotion(clipId, trans);
  }

  /**
   * Switch the locomotion clip with phase-matched, urgency-scaled damped crossfading (0.12–0.22 s).
   */
  setLocomotion(clipId, transitionTime = DEFAULT_TRANSITION, dt = 0) {
    if (!this.mixer || !this.rig) {
      this._activeClipId = clipId;
      return;
    }

    const fade = clamp(transitionTime, 0.10, 0.30);

    if (this._supportsRealMixer) {
      const nextAction = this.actions[clipId] || this.actions[CLIP.idle];
      if (nextAction && nextAction !== this.locomotionAction) {
        // Compute previous normalized cycle phase for seamless stride phase-matching
        let prevNorm = 0;
        const prevClip = this.locomotionAction?.getClip?.();
        if (prevClip && prevClip.duration > 0.05) {
          prevNorm = ((this.locomotionAction.time % prevClip.duration) + prevClip.duration) % prevClip.duration / prevClip.duration;
        }
        const shouldMatch = PHASE_MATCH_CLIPS.has(this._activeClipId) && PHASE_MATCH_CLIPS.has(clipId);

        nextAction.enabled = true;
        nextAction.reset();
        const nextClip = nextAction.getClip?.();
        if (shouldMatch && nextClip && nextClip.duration > 0.05) {
          nextAction.time = prevNorm * nextClip.duration;
          this._prevLocoNorm = prevNorm;
        } else {
          this._prevLocoNorm = 0;
          this._firedLocoFlags = 0;
        }
        nextAction.setEffectiveTimeScale(1);
        nextAction.setEffectiveWeight(1);
        if (this.locomotionAction) {
          this.locomotionAction.crossFadeTo(nextAction, fade, false);
        } else {
          nextAction.fadeIn(fade);
        }
        nextAction.play();
        this.locomotionAction = nextAction;
      }
      this.locomotionClip = clipId;
      this.locomotionBlending = 0;
      this._activeClipId = clipId;
      return;
    }

    // Legacy mock-mixer branch for unit tests injecting a mock mixer without clipAction
    if (this._pendingSwitch && this._pendingSwitch.clipId === clipId) {
      this._pendingSwitch.deltaTime = Math.max(this._pendingSwitch.deltaTime, dt);
      return;
    }

    const fromTime = this.mixer.time || 0;
    if (this.locomotionAction && typeof this.locomotionAction.stop === 'function') {
      this.locomotionAction.stop();
    }
    this.locomotionClip = clipId;
    const source = this.tempSources ? this.tempSources[clipId] : null;
    this.locomotionAction = source
      ? { startTime: fromTime, loop: true, clipId, source, stop: () => {} }
      : null;

    this.locomotionBlending = 0;
    this._pendingSwitch = { clipId, deltaTime: 0, startTime: performance.now() };
    this._activeClipId = clipId;
  }

  /**
   * Enable/disable upper-body aim layer cleanly. Always cleared safely inside vehicles.
   */
  setAim(aim, inVehicle = false) {
    const wanted = Boolean(this.aimLayerSupported && !inVehicle && aim);
    this.state.aim = wanted;
    this.state.inVehicle = Boolean(inVehicle);

    if (inVehicle) {
      this.aimBlending = 0;
      if (this.aimAction && this._supportsRealMixer) {
        this.aimAction.setEffectiveWeight(0);
      }
      return;
    }

    if (!this._supportsRealMixer && wanted && !this.aimAction && this.mixer) {
      this.aimAction = { clipId: CLIP.aim, startTime: this.mixer.time || 0, loop: true };
    }
  }

  _cycleFactor(clipId, speed) {
    const ref = GAIT_REF_SPEED[clipId];
    if (!ref || ref <= 0 || speed <= 0.35) return 1;
    return clamp(speed / ref, 0.5, 1.6);
  }

  _reducedMotion() {
    return typeof document !== 'undefined' && document.body && document.body.classList.contains('reduced-motion');
  }

  /**
   * Additive recoil/flinch, off-hand 2-bone rifle IK, and seated steering/yoke tracking.
   */
  _applyProceduralIKAndSprings(safeDt, inVehicle, extra = {}) {
    if (!this.rig) return;

    // Exponentially damped additive recoil & flinch springs
    const decay = Math.exp(-16 * safeDt);
    this._recoilSpring *= decay;
    this._recoilYawSpring *= decay;
    this._flinchSpring *= Math.exp(-11 * safeDt);
    this._flinchYaw *= Math.exp(-11 * safeDt);
    if (this._recoilSpring < 0.001) this._recoilSpring = 0;
    if (Math.abs(this._recoilYawSpring) < 0.001) this._recoilYawSpring = 0;
    if (this._flinchSpring < 0.001) this._flinchSpring = 0;
    if (Math.abs(this._flinchYaw) < 0.001) this._flinchYaw = 0;

    // Seated steering wheel / boat helm / Sunbird yoke tracking
    if (inVehicle) {
      const steer = clamp(Number(extra.steerInput) || 0, -1, 1);
      const pitch = clamp(Number(extra.yokePitch) || 0, -1, 1);
      const alpha = Math.min(1, safeDt * 10);
      this._steerSmooth += (steer - this._steerSmooth) * alpha;
      this._pitchSmooth += (pitch - this._pitchSmooth) * alpha;
      if (this.rig.armL && this.rig.armR) {
        this.rig.armL.rotation.z += this._steerSmooth * 0.24;
        this.rig.armR.rotation.z += this._steerSmooth * 0.24;
        this.rig.armL.rotation.x += (-this._steerSmooth * 0.14 + this._pitchSmooth * 0.16);
        this.rig.armR.rotation.x += (this._steerSmooth * 0.14 + this._pitchSmooth * 0.16);
      }
      if (this.rig.spine) {
        this.rig.spine.rotation.z += this._steerSmooth * 0.08;
        this.rig.spine.rotation.x += this._pitchSmooth * 0.06;
      }
      return;
    }

    // Additive flinch overlay on upper torso (does not disturb legs)
    if (this._flinchSpring > 0.001) {
      if (this.rig.chest) {
        this.rig.chest.rotation.x -= this._flinchSpring * 0.65;
        this.rig.chest.rotation.y += this._flinchYaw;
      }
      if (this.rig.headPivot) {
        this.rig.headPivot.rotation.x -= this._flinchSpring * 0.45;
      }
    }

    if (this.aimBlending > 0.05) {
      const pitch = clamp(this._aimPitch + (extra.aimPitch || 0), -0.68, 0.68);
      const w = this.aimBlending;
      if (this.rig.armR) {
        this.rig.armR.rotation.x += (-pitch * 0.85 - this._recoilSpring) * w;
        this.rig.armR.rotation.y += this._recoilYawSpring * w;
      }
      if (this.rig.chest) {
        this.rig.chest.rotation.x += (-pitch * 0.25 - this._recoilSpring * 0.35) * w;
        this.rig.chest.rotation.y += this._recoilYawSpring * 0.55 * w;
      }

      const weaponId = extra.weaponId || this.character?.userData?.equippedWeaponId || '';
      if (
        weaponId === 'weapon.compact-smg' ||
        weaponId === 'weapon.marksman-rifle' ||
        weaponId === 'weapon.assault-rifle' ||
        weaponId === 'weapon.shotgun'
      ) {
        const reachBoost = weaponId === 'weapon.marksman-rifle' || weaponId === 'weapon.assault-rifle' ? 0.24 : 0.14;
        if (this.rig.armL) {
          this.rig.armL.rotation.x += (-0.18 - pitch * 0.65 - this._recoilSpring * 0.5) * w;
          this.rig.armL.rotation.y += (0.28 + reachBoost) * w;
        }
        if (this.rig.forearmL) {
          this.rig.forearmL.rotation.x += (-0.28 + reachBoost * 0.6) * w;
        }
      }
    } else if (this._recoilSpring > 0.001 && this.rig.armR) {
      this.rig.armR.rotation.x -= this._recoilSpring * 0.6;
    }

    // Slope flexion fallback when groundSampler returns null but slopeAngleDeg is known
    const slopeDeg = Number(extra.slopeAngleDeg) || 0;
    if (slopeDeg > 2 && this.rig.legL && this.rig.shinL && this.rig.legR && this.rig.shinR) {
      const targetFlex = clamp((slopeDeg - 2) * 0.014, 0, 0.28);
      this._ikSmoothL += (targetFlex - this._ikSmoothL) * Math.min(1, safeDt * 10);
      this._ikSmoothR += (targetFlex - this._ikSmoothR) * Math.min(1, safeDt * 10);
      this.rig.legL.rotation.x -= this._ikSmoothL * 0.65;
      this.rig.shinL.rotation.x += this._ikSmoothL * 1.25;
      this.rig.legR.rotation.x -= this._ikSmoothR * 0.65;
      this.rig.shinR.rotation.x += this._ikSmoothR * 1.25;
    } else {
      this._ikSmoothL *= Math.exp(-10 * safeDt);
      this._ikSmoothR *= Math.exp(-10 * safeDt);
    }
  }

  /**
   * True 2-bone analytical leg IK + foot planting using law-of-cosines on thigh/shin
   * so feet conform to sloped stunt ramps, curbs, stairs, docks, and hilly terrain
   * with zero floating ankles or shin clipping (zero allocations).
   */
  _applyFootPlant(safeDt, grounded, inVehicle) {
    if (!grounded || inVehicle || !this._groundSampler || !this.rig) {
      this._ikHipSmooth *= Math.exp(-10 * safeDt);
      return;
    }
    const { rig } = this;
    if (!rig.shinL || !rig.shinR || !rig.legL || !rig.legR || !rig.hips) return;

    const cfg = (MOVEMENT_CONFIG && MOVEMENT_CONFIG.locomotion) || {};
    const plantRadius = Number(cfg.footPlantRadius) || 0.04;
    const maxLower = 0.22;

    rig.shinL.getWorldPosition(this._scratchFootL);
    rig.shinR.getWorldPosition(this._scratchFootR);
    rig.hips.getWorldPosition(this._scratchHip);

    const gL = this._groundSampler(this._scratchFootL.x, this._scratchFootL.z);
    const gR = this._groundSampler(this._scratchFootR.x, this._scratchFootR.z);
    if (!Number.isFinite(gL) && !Number.isFinite(gR)) return;

    const soleL = this._scratchFootL.y - SHIN_LEN;
    const soleR = this._scratchFootR.y - SHIN_LEN;
    const diffL = Number.isFinite(gL) ? (gL + plantRadius) - soleL : 0;
    const diffR = Number.isFinite(gR) ? (gR + plantRadius) - soleR : 0;

    // Lower hips to the lower planted foot so neither foot hovers
    const desiredLower = clamp(Math.min(diffL, diffR, 0), -maxLower, 0);
    const blend = Math.min(1, safeDt * 12);
    this._ikHipSmooth += (desiredLower - this._ikHipSmooth) * blend;
    rig.hips.position.y = Math.max(0.18, rig.hips.position.y + this._ikHipSmooth);

    // Solve 2-bone knee flexion via law of cosines for the higher foot on ramps/curbs/stairs
    const solveKneeAngle = (liftAmount) => {
      if (liftAmount <= 0.01) return 0;
      const targetReach = clamp((THIGH_LEN + SHIN_LEN) - liftAmount, 0.34, THIGH_LEN + SHIN_LEN - 0.002);
      const cosKnee = clamp(
        (THIGH_LEN * THIGH_LEN + SHIN_LEN * SHIN_LEN - targetReach * targetReach) / (2 * THIGH_LEN * SHIN_LEN),
        -1,
        1,
      );
      return clamp(Math.PI - Math.acos(cosKnee), 0, 1.35);
    };

    const liftL = clamp(diffL - this._ikHipSmooth, 0, 0.34);
    const liftR = clamp(diffR - this._ikHipSmooth, 0, 0.34);
    const flexL = solveKneeAngle(liftL);
    const flexR = solveKneeAngle(liftR);

    if (flexL > 0.005) {
      rig.legL.rotation.x -= flexL * 0.52;
      rig.shinL.rotation.x += flexL;
    }
    if (flexR > 0.005) {
      rig.legR.rotation.x -= flexR * 0.52;
      rig.shinR.rotation.x += flexR;
    }
    rig.hips.updateMatrixWorld();
  }

  /**
   * Frame-rate-independent update called from the game simulation loop.
   * Supports slow-mo dt (e.g. 0.35x during WeaponWheel) and clamps stalls to <= 0.05s.
   */
  update(dt, speed, sprint, grounded, crouch, jump, aim, inVehicle, extra = {}) {
    this._eventQueue.length = 0;

    // Clamp dt to <= 0.05s to prevent tab-switch / stall explosion; handle NaN safely
    const rawDt = Number.isFinite(dt) ? dt : 0;
    const safeDt = clamp(rawDt, 0, 0.05);
    const safeSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
    const blendStep = clamp(safeDt * 6.5, 0, this.maxBlendDelta);

    if (!this.rig) return;

    // Optional distance LOD culling/throttling for non-player NPCs (>55m)
    const distSq = Number.isFinite(extra.distanceSq) ? extra.distanceSq : 0;
    if (!this.character?.userData?.isPlayer && distSq > this._lodCullDistSq) {
      this._lodCounter++;
      this._lodAccumDt += safeDt;
      this.state.lodTier = distSq > 95 * 95 ? 'far' : 'mid';
      const stride = this.state.lodTier === 'far' ? 6 : 3;
      if ((this._lodCounter % stride) !== 0) return;
    } else {
      this.state.lodTier = 'near';
      this._lodAccumDt = 0;
    }
    const stepDt = this._lodAccumDt > 0 ? clamp(this._lodAccumDt, 0, 0.16) : safeDt;
    this._lodAccumDt = 0;

    // Weapon draw/holster detection
    const curWeaponId = extra.weaponId || this.character?.userData?.equippedWeaponId || '';
    if (this._equippedWeaponId && curWeaponId && curWeaponId !== this._equippedWeaponId && !inVehicle && !this._overlayTimer) {
      this.triggerWeaponDraw(curWeaponId === 'weapon.bare-hands', 0.28);
    }
    if (curWeaponId) this._equippedWeaponId = curWeaponId;

    // Detect vehicle enter/exit transitions safely so aim & locomotion blends never stick
    if (inVehicle !== this._prevInVehicle) {
      this._prevInVehicle = Boolean(inVehicle);
      if (inVehicle) {
        this.setAim(false, true);
        this.setGuard(false);
        this.triggerOneShot(extra.inAircraft ? CLIP.planeEnter : (extra.isMoto ? CLIP.motoMount : CLIP.enterVehicle), 0.48);
      } else {
        this.setAim(false, false);
        this.triggerOneShot(extra.bailout ? CLIP.vehicleBailout : CLIP.exitVehicle, extra.bailout ? 0.62 : 0.46);
      }
    }

    // Hard landing absorb trigger when coming from airborne state
    if (!this._prevGrounded && grounded && !inVehicle && !extra.swimming && !this._oneShotTimer) {
      const impact = Number(extra.landingSpeed) || 0;
      if (impact > 5.5) {
        this.triggerLandAbsorb(impact > 11 ? 0.48 : 0.34);
      }
    }
    this._prevGrounded = Boolean(grounded);

    // 180-degree pivot detection when velocity heading reverses sharply at speed
    const isMoving = safeSpeed > 0.35 && grounded && !inVehicle && !extra.prone && !extra.stumble && !crouch && !extra.dodge && !extra.swimming;
    if (isMoving && Number.isFinite(extra.moveYaw) && safeSpeed > 2.8) {
      if (this._prevVelocityYaw !== null) {
        let dyaw = extra.moveYaw - this._prevVelocityYaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        if (Math.abs(dyaw) > 2.4 && !this._oneShotTimer) {
          this._oneShotClip = CLIP.pivot180;
          this._oneShotTimer = 0.38;
        }
      }
      this._prevVelocityYaw = extra.moveYaw;
    } else if (!isMoving) {
      this._prevVelocityYaw = null;
    }

    // Start / stop impulse transitions
    if (!this._prevMoving && isMoving && safeSpeed < 4.2 && !this._oneShotTimer) {
      this._oneShotClip = CLIP.start;
      this._oneShotTimer = 0.16;
    } else if (this._prevMoving && safeSpeed <= 0.35 && grounded && !inVehicle && !extra.prone && !extra.stumble && !crouch && !extra.dodge && !extra.swimming && this._prevSpeed > 2.2 && !this._oneShotTimer) {
      this._oneShotClip = CLIP.stop;
      this._oneShotTimer = 0.22;
    }
    this._prevMoving = isMoving;
    this._prevSpeed = safeSpeed;

    // Subtle idle variant cycle when standing still on foot for > 6s
    if (!isMoving && safeSpeed <= 0.35 && grounded && !inVehicle && !crouch && !extra.prone && !extra.swimming && !aim && !this._overlayTimer && !this._oneShotTimer) {
      this._idleTimer += stepDt;
      if (this._idleTimer > 6.5) {
        this._idleTimer = 0;
        const variants = [CLIP.idleShift, CLIP.idleShades, CLIP.idleLook];
        const pick = variants[this._idleVariantIndex % variants.length];
        this._idleVariantIndex++;
        if (UPPER_BODY_CLIP_IDS.has(pick)) {
          this._triggerUpperOverlay(pick, 1.4, 0.85);
        } else {
          this.triggerOneShot(pick, 1.8);
        }
      }
    } else {
      this._idleTimer = 0;
    }

    if (this._oneShotTimer > 0) {
      this._oneShotTimer = Math.max(0, this._oneShotTimer - stepDt);
      if (this._oneShotTimer === 0) this._oneShotClip = null;
    }

    if (this._hitTimer > 0) {
      this._hitTimer = Math.max(0, this._hitTimer - stepDt);
      if (this.hitAction && this._supportsRealMixer) {
        this.hitAction.setEffectiveWeight(this._hitTimer > 0 ? clamp(this._hitTimer * 3, 0, 0.9) : 0);
      }
    } else if (this.hitAction && this._supportsRealMixer) {
      this.hitAction.setEffectiveWeight(0);
    }

    if (this._meleeTimer > 0) {
      const prevNorm = 1 - this._meleeTimer / this._meleeDuration;
      this._meleeTimer = Math.max(0, this._meleeTimer - stepDt);
      const curNorm = 1 - this._meleeTimer / this._meleeDuration;
      if (this._meleeClipId) {
        this._firedMeleeFlags = this._checkClipEvents(this._meleeClipId, prevNorm, curNorm, this._firedMeleeFlags, false);
      }
      if (this._meleeAction && this._supportsRealMixer) {
        const weight = this._meleeTimer > 0 ? clamp((this._meleeTimer / this._meleeDuration) * 1.4, 0, 0.95) : 0;
        this._meleeAction.setEffectiveWeight(weight);
      }
      if (this._meleeTimer === 0) {
        this._meleeAction = null;
        this._meleeClipId = null;
        this.state.melee = null;
      }
    } else if (this._meleeAction && this._supportsRealMixer) {
      this._meleeAction.setEffectiveWeight(0);
      this._meleeAction = null;
      this._meleeClipId = null;
      this.state.melee = null;
    }

    if (this._overlayTimer > 0) {
      const prevNorm = 1 - this._overlayTimer / this._overlayDuration;
      this._overlayTimer = Math.max(0, this._overlayTimer - stepDt);
      const curNorm = 1 - this._overlayTimer / this._overlayDuration;
      if (this._overlayClipId) {
        this._firedOverlayFlags = this._checkClipEvents(this._overlayClipId, prevNorm, curNorm, this._firedOverlayFlags, false);
      }
      if (this._overlayAction && this._supportsRealMixer) {
        const weight = this._overlayTimer > 0 ? clamp((this._overlayTimer / this._overlayDuration) * 1.8, 0, 0.96) : 0;
        this._overlayAction.setEffectiveWeight(weight);
      }
      if (this._overlayTimer === 0) {
        this._overlayAction = null;
        this._overlayClipId = null;
        this.state.overlay = null;
      }
    } else if (this._overlayAction && this._supportsRealMixer) {
      this._overlayAction.setEffectiveWeight(0);
      this._overlayAction = null;
      this._overlayClipId = null;
      this.state.overlay = null;
    }

    // Guard overlay layer
    const guardGoal = (!inVehicle && (this._guarding || extra.guarding)) ? 1 : 0;
    this._guardWeight += (guardGoal - this._guardWeight) * Math.min(1, stepDt * 12);
    if (this.actions[CLIP.guard] && this._supportsRealMixer) {
      if (this._guardWeight > 0.01 && !this.actions[CLIP.guard].isRunning()) {
        this.actions[CLIP.guard].reset().play();
      }
      this.actions[CLIP.guard].setEffectiveWeight(this._guardWeight * 0.92);
    }

    const swimming = Boolean(extra.swimming || this.character?.userData?.swimming);
    let desiredLocomotion;
    if (extra.dodge || this._oneShotClip === CLIP.dodgeRoll) {
      desiredLocomotion = CLIP.dodgeRoll;
    } else if (extra.traversalType === 'vault') {
      desiredLocomotion = CLIP.vaultMantle;
    } else if (extra.traversalType === 'climb') {
      desiredLocomotion = CLIP.climbOut;
    } else if (extra.sliding) {
      desiredLocomotion = CLIP.stumble;
    } else if (extra.stumble || (!grounded && !swimming && !inVehicle) || jump || extra.prone) {
      if (this._oneShotClip === CLIP.start || this._oneShotClip === CLIP.stop || this._oneShotClip === CLIP.idleShift) {
        this._oneShotClip = null;
        this._oneShotTimer = 0;
      }
      desiredLocomotion = locomotionClipForState(safeSpeed, sprint, grounded, crouch, jump, { ...extra, aim, swimming, inVehicle });
    } else if (this._oneShotClip && this._oneShotTimer > 0) {
      desiredLocomotion = this._oneShotClip;
    } else {
      desiredLocomotion = locomotionClipForState(safeSpeed, sprint, grounded, crouch, jump, { ...extra, aim, swimming, inVehicle });
    }

    if (desiredLocomotion !== this._activeClipId) {
      const trans = LOCOMOTION[desiredLocomotion]
        ? LOCOMOTION[desiredLocomotion].transition
        : DEFAULT_TRANSITION;
      this.setLocomotion(desiredLocomotion, trans, stepDt);
    }

    this.state.locomotion = this._activeClipId;

    if (this.locomotionBlending < 1) {
      this.locomotionBlending = clamp(this.locomotionBlending + blendStep, 0, 1);
    }

    // Upper-body aim blend (independent of lower-body locomotion!)
    this.setAim(aim, inVehicle);
    const aimGoal = this.state.aim ? 1 : 0;
    const aimDelta = clamp(stepDt * 8.5, 0, 0.35);
    if (this.aimBlending < aimGoal) {
      this.aimBlending = clamp(this.aimBlending + aimDelta, 0, 1);
    } else if (this.aimBlending > aimGoal) {
      this.aimBlending = clamp(this.aimBlending - aimDelta, 0, 1);
    }
    if (this.aimAction && this._supportsRealMixer) {
      this.aimAction.setEffectiveWeight(this.aimBlending * 0.92);
    }

    // Advance real THREE.AnimationMixer + fire frame-accurate events
    if (this._supportsRealMixer) {
      if (this.locomotionAction && GAIT_REF_SPEED[this._activeClipId]) {
        const refSpeed = GAIT_REF_SPEED[this._activeClipId] || 7;
        const factor = safeSpeed > 0.35 ? clamp(safeSpeed / refSpeed, 0.5, 1.6) : 1;
        this.locomotionAction.setEffectiveTimeScale(factor);
      }

      const prevClip = this.locomotionAction?.getClip?.();
      const prevDur = prevClip && prevClip.duration > 0.01 ? prevClip.duration : 0;
      const prevNorm = prevDur > 0
        ? (((this.locomotionAction.time % prevDur) + prevDur) % prevDur) / prevDur
        : this._prevLocoNorm;

      this.mixer.update(stepDt);

      const curNorm = prevDur > 0
        ? (((this.locomotionAction.time % prevDur) + prevDur) % prevDur) / prevDur
        : 0;
      const allowFootsteps = Boolean(grounded && !swimming && !inVehicle && safeSpeed > 0.35);
      this._firedLocoFlags = this._checkClipEvents(this._activeClipId, prevNorm, curNorm, this._firedLocoFlags, allowFootsteps);
      this._prevLocoNorm = curNorm;

      // Keep phase synced for downstream readers
      if (allowFootsteps) {
        this._breathPhase = curNorm * Math.PI * 2;
      }

      // 2-bone analytical foot planting & additive recoil/steering springs
      this._applyFootPlant(stepDt, grounded && !swimming, inVehicle);
      this._applyProceduralIKAndSprings(stepDt, inVehicle, extra);

      // Head look-at micro-motion only within 55m LOD range
      if (this._faceEnabled && this.state.lodTier === 'near' && !inVehicle && this.rig.headPivot && !this._reducedMotion()) {
        this._lookPhase += stepDt * 1.1;
        const lookYaw = this.state.aim ? 0 : Math.sin(this._lookPhase) * 0.055;
        const lookPitch = this.state.aim ? 0 : Math.sin(this._lookPhase * 0.7) * 0.025;
        this.rig.headPivot.rotation.y += (lookYaw - this.rig.headPivot.rotation.y) * Math.min(1, stepDt * 6);
        this.rig.headPivot.rotation.x += (lookPitch - this.rig.headPivot.rotation.x) * Math.min(1, stepDt * 6);
      }
      return;
    }

    // Fallback procedural kinematics when test passes a mock mixer without clipAction
    const band = LOCOMOTION[this._activeClipId];
    const cycle = band ? band.cycleRate : 0;
    const amp = band ? band.swingAmp : 0;

    if (safeSpeed > 0.35 && cycle > 0) {
      const factor = this._cycleFactor(this._activeClipId, safeSpeed);
      const prevNorm = (((this._breathPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
      this._breathPhase += stepDt * cycle * factor;
      const curNorm = (((this._breathPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
      const allowFootsteps = Boolean(grounded && !swimming && !inVehicle && safeSpeed > 0.35);
      this._firedLocoFlags = this._checkClipEvents(this._activeClipId, prevNorm, curNorm, this._firedLocoFlags, allowFootsteps);
    }

    const phase = clamp(this._breathPhase, -1000, 1000);
    const swing = Math.sin(phase) * amp * clamp(safeSpeed / 12, 0, 1);

    if (swimming) {
      this._breathPhase += stepDt * (safeSpeed > 0.35 ? 9.5 : 3.2);
      const stroke = Math.sin(this._breathPhase);
      if (this.rig.legL) this.rig.legL.rotation.x = stroke * 0.35;
      if (this.rig.legR) this.rig.legR.rotation.x = -stroke * 0.35;
      if (this.rig.armL) this.rig.armL.rotation.x = -0.8 + stroke * 0.85;
      if (this.rig.armR) this.rig.armR.rotation.x = -0.8 - stroke * 0.85;
      if (this.rig.chest) this.rig.chest.rotation.x = 0.25;
    } else {
      if (this.rig.chest) this.rig.chest.rotation.x = 0;
      if (this.rig.legL) this.rig.legL.rotation.x = swing;
      if (this.rig.legR) this.rig.legR.rotation.x = -swing;
      if (this.rig.armL) this.rig.armL.rotation.x = -swing * 0.72;
      if (this.rig.armR) this.rig.armR.rotation.x = swing * 0.72;
    }

    if (this.state.aim) {
      const s = clamp(this.aimBlending, 0, 1);
      if (this.rig.armR) this.rig.armR.rotation.x = -1.35 * s;
      if (this.rig.armL) this.rig.armL.rotation.x = -1.0 * s;
    }
  }

  setClipSources(sources) {
    this.tempSources = sources;
    if (this._supportsRealMixer && sources && (Array.isArray(sources) || sources.idle?.isAnimationClip)) {
      this._registerClips(sources);
    }
  }

  dispose() {
    this.locomotionAction = null;
    this.aimAction = null;
    this.hitAction = null;
    this._meleeAction = null;
    this._overlayAction = null;
    this.tempSources = null;
    this._pendingSwitch = null;
    this._eventListener = null;
    this._eventQueue.length = 0;
    if (this.mixer && this.mixer.stopAllAction) {
      this.mixer.stopAllAction();
    }
    this.mixer = null;
    this.rig = null;
    this.skeleton = null;
    this.character = null;
  }
}

export { CLIP, CLIP_EVENTS, locomotionClipForState, createTemporaryClipSources };
