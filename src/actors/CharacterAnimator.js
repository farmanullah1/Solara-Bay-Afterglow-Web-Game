import * as THREE from 'three';
import {
  CLIP,
  LOCOMOTION,
  UPPER_BODY_BONES,
  buildProceduralAnimationClips,
  createTemporaryClipSources,
  locomotionClipForState,
} from './anim-clips.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const DEFAULT_TRANSITION = 0.28;

export class CharacterAnimator {
  /**
   * Physics-first AnimationMixer controller.
   * Reads CharacterController state and crossfades clips with frame-rate-independent
   * delta-time scaling; never mutates velocity or position.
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

    // Upper-body hit reaction & melee/combat overlays
    this.hitAction = null;
    this._hitTimer = 0;
    this._meleeAction = null;
    this._meleeTimer = 0;
    this._meleeDuration = 0.34;
    this._overlayAction = null;
    this._overlayTimer = 0;
    this._overlayDuration = 0.4;
    this._guardWeight = 0;
    this._guarding = false;
    this._aimPitch = 0;
    this._recoilSpring = 0;
    this._recoilVel = 0;
    this._ikSmoothL = 0;
    this._ikSmoothR = 0;

    // One-shot transition timer (start / stop / stumble / dodge_roll / enter_vehicle / exit_vehicle)
    this._oneShotClip = null;
    this._oneShotTimer = 0;
    this._prevSpeed = 0;
    this._prevMoving = false;
    this._prevInVehicle = false;

    this.tempSources = null;
    this._activeClipId = CLIP.idle;
    this._pendingSwitch = null;

    // Low-cost facial/head idle motion (breathing + look-at) when visible & on foot
    this._faceEnabled = opts.faceEnabled !== false;
    this._breathPhase = Math.random() * Math.PI * 2;
    this._lookPhase = Math.random() * Math.PI * 2;

    // Clamp catch-up after tab switching / stalls
    this.maxPhaseDelta = opts.maxPhaseDelta || 0.25;
    this.maxBlendDelta = opts.maxBlendDelta || 0.12;

    this.state = {
      locomotion: CLIP.idle,
      aim: false,
      inVehicle: false,
      guarding: false,
    };

    if (this._supportsRealMixer) {
      this._registerClips(opts.clips && opts.clips.length ? opts.clips : buildProceduralAnimationClips());
    }
  }

  _filterUpperBodyClip(clip) {
    if (!clip) return null;
    const upperSet = new Set(UPPER_BODY_BONES);
    const filteredTracks = clip.tracks.filter((track) => {
      const node = String(track.name || '').split('.')[0];
      return upperSet.has(node);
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
    const upperIds = new Set([
      CLIP.aim, CLIP.melee1, CLIP.melee2, CLIP.melee3,
      CLIP.guard, CLIP.parry, CLIP.reload, CLIP.finisher, CLIP.telegraphWindup,
    ]);
    const onceIds = new Set([
      CLIP.jump, CLIP.turn, CLIP.start, CLIP.stop, CLIP.stumble,
      CLIP.enterVehicle, CLIP.exitVehicle, CLIP.hitReaction,
      CLIP.melee1, CLIP.melee2, CLIP.melee3,
      CLIP.dodgeRoll, CLIP.parry, CLIP.reload, CLIP.finisher, CLIP.telegraphWindup,
    ]);
    for (const [id, rawClip] of Object.entries(clipMap)) {
      const clip = upperIds.has(id) ? this._filterUpperBodyClip(rawClip) : rawClip;
      const action = this.mixer.clipAction(clip);
      if (onceIds.has(id)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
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
    this.locomotionAction = null;
    this.aimAction = null;
    this.hitAction = null;
    this._overlayAction = null;
    if (character) {
      try {
        this.mixer = new THREE.AnimationMixer(character);
        this._supportsRealMixer = typeof this.mixer.clipAction === 'function';
      } catch {
        this._supportsRealMixer = false;
      }
    }
    if (this._supportsRealMixer) {
      this._registerClips(clips && clips.length ? clips : buildProceduralAnimationClips());
    }
  }

  triggerMeleeCombo(comboStep = 1, duration = 0.34) {
    const clipId = comboStep >= 3 ? CLIP.melee3 : (comboStep === 2 ? CLIP.melee2 : CLIP.melee1);
    if (this._meleeAction && this._supportsRealMixer) {
      this._meleeAction.setEffectiveWeight(0);
    }
    this._meleeDuration = Math.max(0.18, duration);
    this._meleeTimer = this._meleeDuration;
    if (this._supportsRealMixer && this.actions[clipId]) {
      this._meleeAction = this.actions[clipId];
      this._meleeAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(0.95).fadeIn(0.05).play();
    }
    return clipId;
  }

  _triggerUpperOverlay(clipId, duration = 0.42, weight = 0.92) {
    if (this._overlayAction && this._supportsRealMixer) {
      this._overlayAction.setEffectiveWeight(0);
    }
    this._overlayDuration = Math.max(0.16, duration);
    this._overlayTimer = this._overlayDuration;
    if (this._supportsRealMixer && this.actions[clipId]) {
      this._overlayAction = this.actions[clipId];
      const clipDur = Math.max(0.16, this._overlayAction.getClip()?.duration || duration);
      this._overlayAction.reset().setEffectiveTimeScale(clipDur / this._overlayDuration).setEffectiveWeight(weight).fadeIn(0.04).play();
    }
    return clipId;
  }

  triggerParry(duration = 0.32) {
    return this._triggerUpperOverlay(CLIP.parry, duration, 0.96);
  }

  triggerReload(duration = 1.4) {
    return this._triggerUpperOverlay(CLIP.reload, duration, 0.94);
  }

  triggerFinisher(duration = 0.56) {
    return this._triggerUpperOverlay(CLIP.finisher, duration, 0.98);
  }

  triggerTelegraph(duration = 0.45) {
    return this._triggerUpperOverlay(CLIP.telegraphWindup, duration, 0.95);
  }

  triggerDodgeRoll(duration = 0.46) {
    this.triggerOneShot(CLIP.dodgeRoll, duration);
  }

  setGuard(active = false) {
    this._guarding = Boolean(active);
    this.state.guarding = this._guarding;
  }

  setAimPitch(pitch = 0) {
    this._aimPitch = clamp(pitch || 0, -0.75, 0.75);
  }

  addRecoilImpulse(amount = 0.14) {
    this._recoilSpring = clamp(this._recoilSpring + amount, 0, 0.42);
  }

  interruptCombatAction() {
    this._meleeTimer = 0;
    if (this._meleeAction && this._supportsRealMixer) {
      this._meleeAction.setEffectiveWeight(0);
      this._meleeAction.stop();
    }
    this._meleeAction = null;
    this._overlayTimer = 0;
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
      if (this.hitAction && this._supportsRealMixer) {
        this.hitAction.reset().setEffectiveWeight(0.9).fadeIn(0.06).play();
      }
      return;
    }
    this._oneShotClip = clipId;
    this._oneShotTimer = duration;
    this.setLocomotion(clipId, 0.14);
  }

  /**
   * Switch the locomotion clip with delta-time-scaled crossfading.
   */
  setLocomotion(clipId, transitionTime = DEFAULT_TRANSITION, dt = 0) {
    if (!this.mixer || !this.rig) {
      this._activeClipId = clipId;
      return;
    }

    const fade = clamp(transitionTime, 0.08, 1.0);

    if (this._supportsRealMixer) {
      const nextAction = this.actions[clipId] || this.actions[CLIP.idle];
      if (nextAction && nextAction !== this.locomotionAction) {
        nextAction.enabled = true;
        nextAction.reset();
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

  /**
   * Analytical 2-bone IK + spring secondary motion pass (zero allocations).
   * - Aim vertical pitch + shot recoil kick on upper body
   * - Off-hand 2-bone arm IK grip when holding 2-handed rifles/SMGs
   * - Slope foot-clearance knee bend
   */
  _applyProceduralIKAndSprings(safeDt, inVehicle, extra = {}) {
    if (!this.rig || inVehicle) return;

    // Recoil spring decay
    this._recoilSpring *= Math.exp(-16 * safeDt);
    if (this._recoilSpring < 0.001) this._recoilSpring = 0;

    if (this.aimBlending > 0.05) {
      const pitch = clamp(this._aimPitch + (extra.aimPitch || 0), -0.68, 0.68);
      const w = this.aimBlending;
      if (this.rig.armR) {
        this.rig.armR.rotation.x += (-pitch * 0.85 - this._recoilSpring) * w;
      }
      if (this.rig.chest) {
        this.rig.chest.rotation.x += (-pitch * 0.25 - this._recoilSpring * 0.35) * w;
      }

      // Two-handed forend 2-bone arm IK approximation for SMG & Marksman Rifle
      const weaponId = extra.weaponId || this.character?.userData?.equippedWeaponId || '';
      if (weaponId === 'weapon.compact-smg' || weaponId === 'weapon.marksman-rifle') {
        const reachBoost = weaponId === 'weapon.marksman-rifle' ? 0.24 : 0.14;
        if (this.rig.armL) {
          this.rig.armL.rotation.x += (-0.18 - pitch * 0.65 - this._recoilSpring * 0.5) * w;
          this.rig.armL.rotation.y += (0.28 + reachBoost) * w;
        }
        if (this.rig.forearmL) {
          this.rig.forearmL.rotation.x += (-0.28 + reachBoost * 0.6) * w;
        }
      }
    }

    // Analytical slope foot-plant 2-bone knee offset when grounded on inclines
    const slopeDeg = extra.slopeAngleDeg || 0;
    if (slopeDeg > 2 && this.rig.legL && this.rig.shinL && this.rig.legR && this.rig.shinR) {
      const targetFlex = clamp((slopeDeg - 2) * 0.012, 0, 0.24);
      this._ikSmoothL += (targetFlex - this._ikSmoothL) * Math.min(1, safeDt * 10);
      this.rig.legL.rotation.x -= this._ikSmoothL * 0.7;
      this.rig.shinL.rotation.x += this._ikSmoothL * 1.3;
    } else if (this._ikSmoothL > 0.001) {
      this._ikSmoothL *= Math.exp(-10 * safeDt);
    }
  }

  /**
   * Frame-rate-independent update called from the game simulation loop.
   */
  update(dt, speed, sprint, grounded, crouch, jump, aim, inVehicle, extra = {}) {
    // Clamp dt to <= 0.05s to prevent tab-switch / stall explosion
    const safeDt = clamp(dt || 0, 0, 0.05);
    const blendStep = clamp(safeDt * 6.5, 0, this.maxBlendDelta);

    if (!this.rig) return;

    // Detect vehicle enter/exit transitions safely so aim & locomotion blends never stick
    if (inVehicle !== this._prevInVehicle) {
      this._prevInVehicle = Boolean(inVehicle);
      if (inVehicle) {
        this.setAim(false, true);
        this.setGuard(false);
        this.triggerOneShot(CLIP.enterVehicle, 0.42);
      } else {
        this.setAim(false, false);
        this.triggerOneShot(CLIP.exitVehicle, 0.42);
      }
    }

    // Track start / stop impulse transitions when transitioning into or out of upright movement
    const isMoving = speed > 0.35 && grounded && !inVehicle && !extra.prone && !extra.stumble && !crouch && !extra.dodge;
    if (!this._prevMoving && isMoving && speed < 4.2 && !this._oneShotTimer) {
      this._oneShotClip = CLIP.start;
      this._oneShotTimer = 0.16;
    } else if (this._prevMoving && speed <= 0.35 && grounded && !inVehicle && !extra.prone && !extra.stumble && !crouch && !extra.dodge && this._prevSpeed > 2.2 && !this._oneShotTimer) {
      this._oneShotClip = CLIP.stop;
      this._oneShotTimer = 0.2;
    }
    this._prevMoving = isMoving;
    this._prevSpeed = speed;

    if (this._oneShotTimer > 0) {
      this._oneShotTimer = Math.max(0, this._oneShotTimer - safeDt);
      if (this._oneShotTimer === 0) this._oneShotClip = null;
    }

    if (this._hitTimer > 0) {
      this._hitTimer = Math.max(0, this._hitTimer - safeDt);
      if (this.hitAction && this._supportsRealMixer) {
        this.hitAction.setEffectiveWeight(this._hitTimer > 0 ? clamp(this._hitTimer * 3, 0, 0.9) : 0);
      }
    } else if (this.hitAction && this._supportsRealMixer) {
      this.hitAction.setEffectiveWeight(0);
    }

    if (this._meleeTimer > 0) {
      this._meleeTimer = Math.max(0, this._meleeTimer - safeDt);
      if (this._meleeAction && this._supportsRealMixer) {
        const weight = this._meleeTimer > 0 ? clamp((this._meleeTimer / this._meleeDuration) * 1.4, 0, 0.95) : 0;
        this._meleeAction.setEffectiveWeight(weight);
      }
      if (this._meleeTimer === 0) this._meleeAction = null;
    } else if (this._meleeAction && this._supportsRealMixer) {
      this._meleeAction.setEffectiveWeight(0);
      this._meleeAction = null;
    }

    if (this._overlayTimer > 0) {
      this._overlayTimer = Math.max(0, this._overlayTimer - safeDt);
      if (this._overlayAction && this._supportsRealMixer) {
        const weight = this._overlayTimer > 0 ? clamp((this._overlayTimer / this._overlayDuration) * 1.8, 0, 0.96) : 0;
        this._overlayAction.setEffectiveWeight(weight);
      }
      if (this._overlayTimer === 0) this._overlayAction = null;
    } else if (this._overlayAction && this._supportsRealMixer) {
      this._overlayAction.setEffectiveWeight(0);
      this._overlayAction = null;
    }

    // Guard overlay layer
    const guardGoal = (!inVehicle && (this._guarding || extra.guarding)) ? 1 : 0;
    this._guardWeight += (guardGoal - this._guardWeight) * Math.min(1, safeDt * 12);
    if (this.actions[CLIP.guard] && this._supportsRealMixer) {
      if (this._guardWeight > 0.01 && !this.actions[CLIP.guard].isRunning()) {
        this.actions[CLIP.guard].reset().play();
      }
      this.actions[CLIP.guard].setEffectiveWeight(this._guardWeight * 0.92);
    }

    let desiredLocomotion;
    if (extra.dodge || this._oneShotClip === CLIP.dodgeRoll) {
      desiredLocomotion = CLIP.dodgeRoll;
    } else if (extra.traversalType === 'vault' || extra.traversalType === 'climb') {
      desiredLocomotion = CLIP.jump;
    } else if (extra.sliding) {
      desiredLocomotion = CLIP.stumble;
    } else if (extra.stumble || !grounded || jump || crouch || extra.prone) {
      if (this._oneShotClip === CLIP.start || this._oneShotClip === CLIP.stop) {
        this._oneShotClip = null;
        this._oneShotTimer = 0;
      }
      desiredLocomotion = locomotionClipForState(speed, sprint, grounded, crouch, jump, extra);
    } else if (this._oneShotClip && this._oneShotTimer > 0) {
      desiredLocomotion = this._oneShotClip;
    } else {
      desiredLocomotion = locomotionClipForState(speed, sprint, grounded, crouch, jump, { ...extra, aim });
    }

    if (desiredLocomotion !== this._activeClipId) {
      const trans = LOCOMOTION[desiredLocomotion]
        ? LOCOMOTION[desiredLocomotion].transition
        : DEFAULT_TRANSITION;
      this.setLocomotion(desiredLocomotion, trans, safeDt);
    }

    this.state.locomotion = this._activeClipId;

    if (this.locomotionBlending < 1) {
      this.locomotionBlending = clamp(this.locomotionBlending + blendStep, 0, 1);
    }

    // Upper-body aim blend (independent of lower-body locomotion!)
    this.setAim(aim, inVehicle);
    const aimGoal = this.state.aim ? 1 : 0;
    const aimDelta = clamp(safeDt * 8.5, 0, 0.35);
    if (this.aimBlending < aimGoal) {
      this.aimBlending = clamp(this.aimBlending + aimDelta, 0, 1);
    } else if (this.aimBlending > aimGoal) {
      this.aimBlending = clamp(this.aimBlending - aimDelta, 0, 1);
    }
    if (this.aimAction && this._supportsRealMixer) {
      this.aimAction.setEffectiveWeight(this.aimBlending * 0.92);
    }

    // Advance real THREE.AnimationMixer
    if (this._supportsRealMixer) {
      if (this.locomotionAction && (
        this._activeClipId === CLIP.walk ||
        this._activeClipId === CLIP.jog ||
        this._activeClipId === CLIP.sprint ||
        this._activeClipId === CLIP.strafeLeft ||
        this._activeClipId === CLIP.strafeRight ||
        this._activeClipId === CLIP.walkBack
      )) {
        const refSpeed = this._activeClipId === CLIP.sprint ? 11 : (this._activeClipId === CLIP.jog ? 6.8 : 3.2);
        this.locomotionAction.setEffectiveTimeScale(clamp(speed / refSpeed, 0.6, 1.4));
      }
      this.mixer.update(safeDt);

      // Swim overlay override when swimming
      if (this.character && this.character.userData && this.character.userData.swimming) {
        this._breathPhase += safeDt * (speed > 0.35 ? 9.5 : 3.2);
        const stroke = Math.sin(this._breathPhase);
        if (this.rig.legL) this.rig.legL.rotation.x = stroke * 0.35;
        if (this.rig.legR) this.rig.legR.rotation.x = -stroke * 0.35;
        if (this.rig.armL) this.rig.armL.rotation.x = -0.8 + stroke * 0.85;
        if (this.rig.armR) this.rig.armR.rotation.x = -0.8 - stroke * 0.85;
        if (this.rig.chest) this.rig.chest.rotation.x = 0.25;
      }

      // Low-cost subtle head look-at + weight/breath life when on foot and not in vehicle
      if (this._faceEnabled && !inVehicle && this.rig.headPivot) {
        this._lookPhase += safeDt * 1.1;
        const lookYaw = this.state.aim ? 0 : Math.sin(this._lookPhase) * 0.055;
        const lookPitch = this.state.aim ? 0 : Math.sin(this._lookPhase * 0.7) * 0.025;
        this.rig.headPivot.rotation.y += (lookYaw - this.rig.headPivot.rotation.y) * Math.min(1, safeDt * 6);
        this.rig.headPivot.rotation.x += (lookPitch - this.rig.headPivot.rotation.x) * Math.min(1, safeDt * 6);
      }

      this._applyProceduralIKAndSprings(safeDt, inVehicle, extra);
      return;
    }

    // Fallback procedural kinematics when test passes a mock mixer without clipAction
    const band = LOCOMOTION[this._activeClipId];
    const cycle = band ? band.cycleRate : 0;
    const amp = band ? band.swingAmp : 0;

    if (speed > 0.35 && cycle > 0) {
      this._breathPhase += safeDt * cycle;
    }

    const phase = clamp(this._breathPhase, -1000, 1000);
    const swing = Math.sin(phase) * amp * clamp(speed / 12, 0, 1);

    if (this.character && this.character.userData && this.character.userData.swimming) {
      this._breathPhase += safeDt * (speed > 0.35 ? 9.5 : 3.2);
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
    this._overlayAction = null;
    this.tempSources = null;
    this._pendingSwitch = null;
    if (this.mixer && this.mixer.stopAllAction) {
      this.mixer.stopAllAction();
    }
    this.mixer = null;
    this.rig = null;
    this.skeleton = null;
    this.character = null;
  }
}

export { CLIP, locomotionClipForState, createTemporaryClipSources, LOCOMOTION };
