# Solara Bay: Afterglow — Scope Boundary and Deferred Systems

## 1. Why this document exists

An open-world feature list can expand forever. This document distinguishes the complete initial single-player product target from optional ideas that should not derail the project. A game can be ambitious and still need a locked scope.

## 2. Initial product target

- Original single-player browser game.
- Desktop-first controls: keyboard/mouse, then tested controller support.
- Original coastal city with seven distinct planned districts.
- Main campaign and coherent post-story free roam.
- On-foot movement, vehicle classes, water traversal and aircraft only when flight is proven robust.
- Combat, stealth, inventory, health/recovery and equipment.
- Witnesses, police investigation, pursuit, escape and fair arrest/recovery.
- NPC schedules, traffic, factions and dynamic encounters with simulation LOD.
- Properties/businesses, vehicle ownership/garages, shops and balanced economy.
- Original side activities, collectibles, local achievements and completion tracking.
- Story/dialogue/cinematics/radio/audio with original or properly licensed assets.
- Multiple local saves, migrations, export/import and recovery.
- Accessibility, localization architecture and tested supported-language claims.
- Performance presets, browser lifecycle handling, QA and reproducible deployment.

## 3. Deliberately deferred or excluded

| System | Decision | Reason |
|---|---|---|
| Online multiplayer/co-op | Excluded from initial release | Requires server authority, networking, moderation, anti-cheat and separate scope |
| Persistent online world | Excluded | Conflicts with local-first/no-service requirement |
| Cloud accounts/cloud saves | Excluded | Adds privacy, security and server dependencies |
| Online leaderboards/social features | Excluded | Network/account and abuse concerns; local records are sufficient initially |
| UGC/mod downloads | Deferred | Requires sandboxing, compatibility and content-security design |
| In-game purchases/paid currency/ads | Excluded | Not needed for the product and risks damaging single-player balance |
| Procedural AI story generation at runtime | Deferred | Continuity, quality, cost and offline reliability risks |
| Fully destructible city | Excluded | Large simulation/performance cost; use selected authored destruction |
| Realistic soft-body vehicle damage | Deferred | High implementation cost; use authored damage states first |
| Universal wall-climbing/parkour | Deferred | Requires extensive animation, collision and level design |
| Full city crowd simulation | Excluded | Use bounded LOD and believable local populations |
| Every building enterable | Excluded | Prioritize curated, high-quality interiors |
| Mobile as equal target to desktop | Deferred | Requires dedicated input, performance, thermal and layout work |
| VR/AR | Excluded | Separate interaction and performance design |
| Multiplayer anti-cheat | Not applicable | No multiplayer in initial release |

## 4. Scope change process

Any proposed new system must include: player value; exact user-facing flow; dependencies; asset requirements; implementation risk; performance cost; accessibility impact; browser impact; save migration impact; test plan; and what existing work will be delayed or removed. Add it to the feature bible only after review.

## 5. Quality over count

Do not fill target counts with duplicated low-quality vehicles, NPCs, missions, collectibles or shops. Reduce quantity before reducing core quality. Ship a smaller, polished district slice before expanding the world. A complete experience is defined by reliable connected systems and satisfying play, not by the largest possible number of checklist entries.


## 6. V4 scope freeze

V4 is the final planned coverage pass. New requests must use `V4_CHANGE_CONTROL_AND_SCOPE_LOCK.md`. The project should now prioritize implementation and testing rather than adding speculative feature categories. The initial release remains the local-first single-player product defined above.
