# V5 Game Content and Activity Completeness Matrix

## 1. Purpose

This document turns broad content intentions into a measurable authoring contract. It does not force the game to hit arbitrary counts at the cost of quality. The proposed numbers are planning ranges; final counts may be reduced when playtesting shows that variety, production quality or performance would suffer.

## 2. Campaign structure target

Proposed launch target: **25–35 authored main missions**, organized into a clear opening, rising conflict, turning point, late-game escalation and resolution. A smaller complete campaign is better than an unfinished long campaign.

Every main mission record must contain:

- Stable unique ID and display title.
- Narrative purpose and character/faction involved.
- Player fantasy and primary mechanic.
- Location/district and time/weather constraints.
- Entry conditions and prerequisites.
- Objective graph with explicit success, fail, abort and checkpoint nodes.
- Dialogue/subtitles and localization keys.
- Required actors, vehicles, props, models, animations and audio.
- Expected duration range and difficulty tag.
- Reward, costs and one-time reward key.
- Consequence/story flags and recovery route.
- Replay policy and whether persistent consequences are replay-safe.
- Test scenarios, including mission interruption and save/reload.

### Suggested chapter distribution

| Chapter band | Share of campaign | Purpose |
|---|---:|---|
| Opening | 15–20% | Teach essential verbs and introduce the city, protagonist and first contact |
| Rising conflict | 25–30% | Introduce factions, vehicle range, service loops and consequences |
| Midpoint | 15–20% | Change the player's understanding of the central conflict |
| Escalation | 20–25% | Combine previously learned systems and increase stakes |
| Finale/epilogue | 10–15% | Resolve arcs, provide post-story free roam and preserve completion state |

Percentages are guidance, not hard-coded rules. The narrative lead must ensure that mandatory systems are introduced before a mission requires them.

## 3. Activity family coverage

Each launch activity family needs at least one fully playable end-to-end example before adding many variants. Candidate families:

| Family | Examples | Required variation |
|---|---|---|
| Driving challenges | Street race, time trial, precision route, stunt route | Route shape, vehicle class, traffic/weather, medal conditions |
| Delivery/courier | Timed delivery, fragile cargo, multi-stop route | Time pressure, route planning, optional bonus, vehicle fit |
| Service/emergency | Taxi, rescue, fire response, tow/recovery | Dispatch, passenger/objective handling, escalation and resolution |
| Boat/air activities | Harbour race, delivery, navigation challenge | Water route, current/weather, docking or landing precision |
| Investigation/story side jobs | Search, evidence, contact meeting, tailing | Clue discovery, stealth/social choices, different outcomes |
| Collection/exploration | Hidden landmarks, photo viewpoints, unique finds | Discovery method, district identity, reward type |
| Property/business | Garage service, venue task, business supply chain | Recurring but bounded decisions, no idle grind requirement |
| Skill/arcade activities | Original mini-games, range/precision challenges | Scoring, mastery tiers, replay value |

Do not fill the world with dozens of identical “drive to marker” missions. Each family must use a distinct mechanic or meaningful constraint.

## 4. District content contract

Each of the seven planned districts must have:

- A recognizable silhouette and two or more signature landmarks.
- A safe navigation route and at least one alternate route or shortcut.
- A unique mix of road types, pedestrian spaces and traffic rules.
- At least one useful player service or activity hub.
- Authored ambient scenes that communicate local identity.
- District-specific NPC/traffic population profiles.
- A small set of discoverables that reward observation rather than random searching.
- A performance budget and chunk boundary definition.
- Entry/exit routes that do not trap the player if streaming fails.
- At least one test route for vehicle, on-foot and streaming checks.

Interior count is driven by gameplay value. Every accessible door must lead to a real destination, a clearly marked locked state or a justified decorative facade. Never imply an interior is accessible when it is not.

## 5. Mission variety and quality scoring

Score each authored mission from 0–2 in the following categories:

1. Narrative contribution.
2. Mechanical uniqueness.
3. Location/district use.
4. Character/faction development.
5. Player choice or skill expression.
6. Pacing and clarity.
7. Replay/recovery robustness.
8. Asset/audio readiness.

A mission cannot be marked launch-ready if it fails any critical category (clarity, recovery, objective graph, licensing or test coverage), regardless of total score. A high score does not replace actual playtesting.

## 6. Content ID and data rules

- IDs are stable, namespaced and never derived from translated display text.
- Display strings are localization keys, not hard-coded UI copy in data.
- Content references resolve to real asset IDs or explicitly marked pending assets.
- Mission graphs must be acyclic unless a loop node is explicitly declared and bounded.
- Every branch has an exit or recovery route.
- Reward keys are unique and idempotent.
- Activities have cooldown and repeat rules.
- A save from an older content version must not reference deleted IDs without migration or a compatibility tombstone.

## 7. Completion and post-story

Completion UI must distinguish:

- Main story completion.
- Side activity completion.
- District exploration.
- Collectibles discovered.
- Challenges/medals.
- Vehicle/property collection.
- Achievements.

Post-story free roam must not reset the player's vehicles, property, currency or achievements. Replay must not duplicate one-time rewards or permanently overwrite story outcomes.

## 8. Acceptance tests

- Every launch mission has a validated objective graph and a full test record.
- Every activity family has at least one implemented and tested representative before content multiplication.
- A player can finish the critical path without purchasing optional items or completing optional content.
- No district contains inaccessible markers, broken nav links or unresolvable content IDs.
- All completion percentages are derived from authoritative content IDs, not hard-coded display numbers.
- Localization key coverage is complete for all launch UI, mission objectives and subtitles.
- Every required asset is present, licensed and validated, or the content is not counted as launch-ready.
