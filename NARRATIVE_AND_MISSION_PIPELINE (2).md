# Narrative, Mission and World-Content Pipeline

## 1. Purpose

This document establishes the authoring rules for Solara Bay's original story, characters, dialogue, campaign missions, side activities and district content. It is a production specification, not an assertion that campaign content already exists.

## 2. Narrative bible requirements

Maintain one canonical source with:

- Logline, themes, tone boundaries and target player fantasy.
- Timeline with chapter dates/seasons and travel-time assumptions.
- City history and district histories.
- Faction profiles: purpose, resources, territory, leadership, public face, rivals and internal conflict.
- Character sheets: role, age range, visual cues, personality, motivation, fear, relationships, speech patterns, knowledge boundaries, arc and availability by chapter.
- Relationship graph and story-state transition rules.
- A continuity ledger for names, places, vehicles, institutions and events.
- Originality checklist: avoid borrowed character archetype combinations, protected names, specific plot beats or recognizable dialogue.

Every major character must have: a reason to be in the story, an independent motivation, a useful relationship with the player or city, an arc, a voice guide and a final state. Avoid characters who exist only to deliver a mission marker.

## 3. Campaign structure

Plan a campaign with a clear beginning, escalation, midpoint reversal, climax and resolution. Use 4–6 chapters as an initial planning range; adjust only after narrative pacing review. Each chapter must define:

1. Player state and unlocked systems at chapter start.
2. Story goals and antagonist/faction pressures.
3. Main mission chain and optional branch points.
4. Key character appearances and relationship changes.
5. Districts introduced or changed.
6. Unlocks and economy effects.
7. Chapter-ending state and transition.

Story-critical content must not rely on a random event spawning at the right time. Branching choices should be limited to states the team can actually author, test and preserve.

## 4. Mission design brief

Every main mission brief contains:

- Unique ID and title; chapter; recommended player progress.
- One-sentence fantasy and narrative purpose.
- Start location and start conditions.
- Cast and required NPC/vehicle/prop references.
- Objective graph with mandatory, optional and hidden objectives.
- Route and district requirements.
- Dialogue/cinematic beats and subtitle keys.
- Gameplay systems used and tutorial goals, if any.
- Failure conditions and readable failure explanations.
- Checkpoint, retry, skip and replay rules.
- Reward table, one-time reward key and story flags.
- Cleanup contract for spawned actors, vehicles, temporary doors, police heat and mission areas.
- Accessibility support and difficulty tuning.
- Acceptance tests and known risks.

A mission cannot be approved if its objective graph has unreachable nodes, a softlock state, a duplicate reward path, or a required asset without an owner.

## 5. Objective graph model

Represent a mission as a directed graph of explicit nodes. Node types may include: `enter_area`, `interact`, `talk`, `reach_location`, `drive_vehicle`, `deliver`, `protect_actor`, `escape_search`, `collect`, `race_checkpoint`, `survive_encounter`, `wait_for_event`, `branch`, `checkpoint`, `complete`, and `fail`. Keep node types finite and testable. Define timeout, cancellation and cleanup semantics for each type.

Example schema (illustrative data contract; not wired into the prototype):

```json
{
  "id": "sb_mission_marina_relay_02",
  "titleKey": "mission.marinaRelay02.title",
  "chapter": "chapter_01",
  "start": { "districtId": "harbor_south", "triggerId": "contact_marina_01" },
  "nodes": [
    { "id": "brief", "type": "talk", "actorId": "npc_contact_01", "next": ["collect_package"] },
    { "id": "collect_package", "type": "interact", "targetId": "prop_case_01", "next": ["deliver_package"] },
    { "id": "deliver_package", "type": "reach_location", "targetId": "marker_safehouse_02", "next": ["complete"] },
    { "id": "complete", "type": "complete", "rewardOnceId": "reward_marina_relay_02" }
  ],
  "failure": { "policy": "retry_from_checkpoint", "cleanupProfile": "mission_default" },
  "rewards": [{ "type": "cash", "amount": 450, "onceId": "reward_marina_relay_02" }],
  "storyFlagsOnComplete": ["chapter_01.marina_contact_trusted"]
}
```

Do not use the example as an actual mission until the referenced data assets exist. Validators must reject missing IDs and invalid graph references.

## 6. Dialogue and cinematic workflow

- Store dialogue as localized string keys with speaker, emotion, delivery direction and timing metadata.
- Keep subtitles synchronized to actual audio duration; do not infer timing from character count alone.
- Provide subtitle size, background opacity, speaker labels and dialogue volume.
- Support skippable cinematics, safe skip points and a recap/log where story comprehension requires it.
- Do not force long non-interactive scenes before a difficult repeated mission.
- Use camera shot lists with framing, subject, duration, transition and fallback camera.
- If voice acting is not available, use a clearly designed text/subtitle system; do not label synthetic placeholder sounds as recorded voice acting.

## 7. Side activity design families

Create distinct original variants of: passenger/courier work, emergency response, precision driving, street and boat racing, off-road trials, stunt routes, discovery photography, collectible hunts, business supply, faction challenges, venue competitions and timed city events. Each activity has a short/medium/long duration target, replay logic, reward-once policy, scaling rules and cleanup profile.

## 8. Authoring and validation workflow

1. Write a one-page pitch and player fantasy.
2. Review story continuity and district fit.
3. Define objective graph and all references.
4. Run static mission validation.
5. Prototype greybox with debug triggers.
6. Play the mission from clean and chapter-start saves.
7. Test every fail/retry/skip/replay path.
8. Add final art/audio only after the gameplay is fun and stable.
9. Run accessibility, localization and performance checks.
10. Lock the content version and add a regression test.

## 9. Quality bar

A mission is not shippable if players cannot tell what to do, if failure feels arbitrary, if NPCs/vehicles remain stuck after completion, if rewards can be duplicated, if the story contradicts itself, if subtitles are unreadable, or if the mission only works when started from one exact developer save.
