# V5 NPC Interaction and World Affordance Specification

## 1. Purpose

A living city needs consistent interactions, not just moving scenery. This document defines how the player recognizes, starts, interrupts and completes interactions with people, vehicles, services and world objects.

## 2. Universal interaction contract

Each interactable exposes:

- Stable entity ID and interaction type.
- World position, interaction radius and optional facing direction.
- Line-of-sight or visibility requirement where appropriate.
- Prompt key and input hint for keyboard/controller.
- Priority score when multiple candidates overlap.
- Required state and blocking reason.
- Start, progress, cancel, success and failure states.
- Animation, audio, UI and camera feedback hooks.
- Accessibility alternative (hold/toggle/assist) where needed.
- Save/persistence policy and event ID for logging.

Interaction selection must be stable. The nearest valid candidate is not always the best candidate: mission-critical contacts, doors and current objectives may receive priority, but the player must never be shown a prompt for an object behind a wall or outside a reasonable angle.

## 3. Player-facing verbs

The launch interaction vocabulary should be small, predictable and reusable:

| Verb | Typical targets | Rules |
|---|---|---|
| Inspect | Signs, objects, clues, landmarks | Short text/audio response; does not unexpectedly change world state |
| Talk | Contacts, shopkeepers, witnesses, service NPCs | Dialogue state, subtitles and cancel/skip behaviour |
| Greet | Ambient NPCs | Optional brief reaction; never blocks movement for long |
| Ask / offer help | NPCs and encounter actors | Context-specific request; may create or decline an encounter |
| Use | Machines, terminals, tools, service points | Requires clear state, cost if any and success/failure feedback |
| Enter / exit | Vehicles, buildings, transport | Validate occupancy, door/seat availability and transition safety |
| Purchase / sell | Shops, garages, property terminals | Price confirmation, insufficient-funds path, transaction ledger and cancel |
| Pick up / drop | Collectibles, mission props, equipment | Ownership, capacity, physics and persistence rules |
| Activate | Switches, mission objects, environmental devices | Explicit state transition and feedback |
| Sit / rest | Benches, safehouse furniture | Optional; must not be required for basic recovery unless clearly taught |
| Cancel | Any multi-step interaction | Returns to a safe state without charging or granting a partial reward |

Do not add an interaction verb unless it is used by a real gameplay system.

## 4. NPC response states

Use state machines with explicit transition conditions. Example generic response states:

`Ambient → Noticed → Aware → Responding → Resolved`

Possible branches include `Ignore`, `Help`, `Refuse`, `Flee`, `CallForHelp`, `Panic`, `ReturnToRoutine` and `Unavailable`. NPCs must not become omniscient. Perception depends on distance, visibility, hearing, context, relationship and current activity.

NPC response priorities:

1. Mission-critical scripted behaviour reserved by an active mission.
2. Immediate safety response to a nearby critical event.
3. Current conversation/service interaction.
4. Local world event or crowd reaction.
5. Routine schedule.

When an NPC cannot respond because a higher-priority state owns it, present a believable response or a clear unavailable state instead of dropping the input.

## 5. Object and service affordances

- Doors identify whether they are open, locked, decorative or mission-gated.
- Vehicles identify seats, ownership, lock/alarm, mission reservation and damage state.
- Shops show opening status, stock state and prices before purchase.
- Garages show supported vehicle types and capacity before storing a vehicle.
- Pickups show whether inventory capacity is available.
- Mission props cannot be silently removed by unrelated physics or cleanup.
- Destructible props use deterministic state transitions and bounded debris/particle budgets.
- Objects outside simulation range may use simplified states but must preserve player-visible outcomes.

## 6. Input and feedback consistency

- One primary interact action; context selection may use a secondary action only when taught.
- Keyboard and controller prompts are generated from the active input device.
- Hold duration, double-tap and repeat behaviour are configurable where practical.
- Cancel never causes a purchase, mission failure or reward.
- Interaction animations can be skipped or safely interrupted where appropriate.
- Audio cues have visual equivalents for important information.
- Important status is never communicated by colour alone.
- A reduced-motion mode avoids camera shake, unnecessary zoom and excessive animated prompts.

## 7. Interaction conflict resolution

When two interactions compete, compute candidates from valid radius, view angle, visibility, context and priority. Use a small hysteresis window so the prompt does not flicker between nearby targets. Log the chosen entity ID in debug mode. Never rely on DOM element order as game interaction priority.

## 8. Acceptance scenarios

- Approach two nearby interactables; prompt priority remains stable and explainable.
- Attempt to interact through a wall; no invalid interaction begins.
- Start and cancel a purchase; money and inventory remain unchanged.
- Start dialogue while a mission objective updates; both states resolve without a stuck input.
- Enter a vehicle with an occupied or mission-reserved seat; a clear reason is displayed.
- NPCs react to visible/audible events but do not react through solid walls without a designed hearing rule.
- Switch input from keyboard to controller during an interaction; prompts and navigation update safely.
- Save/reload during a persistent interaction state; the game returns to a safe, documented state.
