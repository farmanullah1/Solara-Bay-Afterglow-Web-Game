# V6 Animation, Audio and Player Feedback Contract

## 1. Purpose

High animation density is not the same as high animation quality. Every action needs coherent entry, loop, exit, interruption and recovery states. Audio, camera, UI and animation must agree about what the player is doing.

## 2. Animation state contract

For every important action, define:

- entry conditions and required movement/interaction state;
- start, loop, exit, cancel and interrupted clips;
- upper-body/full-body ownership and root-motion policy;
- blend duration and transition priority;
- locomotion speed matching and foot-contact policy;
- weapon/tool/vehicle attachment sockets where relevant;
- fallback clip for missing or incompatible animation;
- LOD/update policy for distant actors;
- save/persistence relevance (normally transient animation phase is not saved).

Priority example: death/arrest recovery > mission-critical cinematic lock > vehicle enter/exit > hit reaction > interaction > locomotion > idle variation. Actual priorities must be authored per state; do not hard-code a universal order that creates uninterruptible controls.

## 3. Interruption matrix

Test animation interruption by: pause, cutscene start/end, ragdoll/recovery, collision, vehicle entry, vehicle exit, mission restart, chunk unload, actor despawn and tab suspension. On interruption, release temporary IK targets, attachments, root-motion locks, audio cues and event subscriptions. Never leave the player permanently in a transition pose.

## 4. Root motion and physics

- Physics/gameplay owns authoritative movement and collision.
- Root motion may be used for selected authored sequences, but must be bounded, collision-aware and cancelable under a documented policy.
- Foot IK and hand IK are presentation adjustments, not a way to hide broken collision.
- Animation frame rate must not control authoritative simulation time.
- The same gameplay state must remain readable when animation quality is reduced.

## 5. Audio architecture

Define buses for master, music/radio, dialogue, ambience, world effects, vehicle, UI and accessibility cues. Each bus has gain, mute, ducking and concurrency policy. Audio emitters have a world-space owner and are disposed when their actor/chunk leaves the active world.

- Avoid clipping; leave mastering headroom and measure peaks/loudness during production.
- Use distance attenuation and priority limits for repeated sounds (traffic, crowds, weapons, alarms).
- Important gameplay information must not rely on audio alone; provide visual/subtitle alternatives.
- Radio/dialogue ducking must be configurable and not mask emergency or mission-critical cues.
- Autoplay denial and missing audio files cannot block gameplay.
- Music, voice, sound effects and fonts require explicit provenance/licensing records.

## 6. Camera, haptics and UI feedback

Define camera shake intensity, duration and opt-out/reduction. Avoid rapid full-screen flashes and uncontrolled FOV changes. Gamepad vibration is optional, bounded and user-configurable. Interaction confirmation, failure, damage, objective updates and wanted escalation each need non-colour-only UI feedback and localization keys.

## 7. Asset acceptance

For each animation/audio asset validate: stable ID, source/provenance, codec/container, sample rate/channels where relevant, duration, loudness/peak, loop points, clip naming, skeleton compatibility, scale, frame rate, bone count, compression, memory estimate, fallback and LOD. Import success alone is not acceptance.

## 8. Acceptance tests

- Interrupt every critical player animation at each documented transition point.
- Enter/exit moving and stationary vehicles and confirm no stuck pose or transform snap.
- Pause/resume during dialogue, radio, siren and ambient loops; no duplicate or leaked audio nodes.
- Stream an actor/chunk out while an audio cue and animation are active; all resources release.
- Reduce animation/audio quality; game rules and important information remain clear.
- Mute all audio; every mission and warning remains understandable visually/subtitle-wise.
- Enable reduced motion; camera feedback remains comfortable and does not break aiming/navigation.
