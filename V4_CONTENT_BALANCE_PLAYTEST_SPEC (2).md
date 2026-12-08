# Content Balance, Progression and Playtest Specification — V4

## 1. Why this document exists

A feature-complete checklist can still produce a repetitive, confusing or poorly paced game. V4 requires evidence that mission variety, progression, rewards, difficulty, district density and player comprehension work in actual play.

## 2. Content matrix

Every main mission and substantial side activity must be tagged with:

- Mission/activity family and unique objective verbs.
- District, landmark, route choice and interior/exterior use.
- On-foot, vehicle, boat or other traversal mode.
- Combat, stealth, social, puzzle, chase, delivery, rescue, race or exploration focus.
- NPC/faction participants and story-state prerequisites.
- Time/weather variation and any required world condition.
- Estimated duration, checkpoint count and fail/retry rules.
- Reward category, reward range and unlock/consequence.
- Accessibility options and potential motion/audio/visual triggers.
- Required assets, dialogue, animation, sound and test fixture.

Use the matrix to identify over-reliance on one objective pattern, vehicle class, district, faction, weather or reward type.

## 3. Campaign pacing

For every chapter, document setup, rising tension, mission variety, character development, player reward, consequence, breather activity and chapter transition. Alternate intensity. Avoid a long sequence of driving-only missions or combat-only missions. A chapter must not require a side activity unless the story/tutorial explains why. Main story must remain finishable without arbitrary grinding.

## 4. Economy and progression simulation

Run modeled playthroughs for:

- Low-spend player who buys few optional items.
- Collector who purchases vehicles and cosmetics.
- Player who fails/retries missions frequently.
- Player who completes optional jobs before story missions.
- Player who ignores side content.

For each, chart money earned, mandatory costs, optional sinks, time-to-unlock, available recovery funds and mission reward-once behaviour. Ensure a player cannot become permanently soft-locked by spending. Rewards should not make all purchases trivial after a few missions. Do not punish players for testing/replaying missions.

## 5. Difficulty and assist policy

Use readable difficulty options or adjustable assists rather than hidden rubber-banding. Document enemy health/damage, police escalation, mission timers, driving assists, aim assistance, checkpoint placement and reward implications. Accessibility options should not be framed as failure. If difficulty affects achievements, explain the rule clearly and preserve a path to story completion.

## 6. Playtest methodology

Use structured sessions with clear consent. Testers should be given a task, not told how to solve it. Observe time-to-understand, wrong turns, menu confusion, abandonment, repeated failure, input mistakes, camera discomfort, unclear objectives and perceived variety. Ask what they thought the game would do before explaining. Do not collect names or sensitive personal data unless essential and explicitly consented.

A playtest record must include build ID, test seed, hardware/browser, controls, session length, scenario, observed issue, severity, reproduction steps, expected behaviour, actual behaviour, video/log evidence only with tester consent, and owner.

## 7. Required playtest cohorts

- First-time player: title screen through first mission and free roam.
- Returning player: continue save, remember controls, resume a mission.
- Controller-first player: complete onboarding and a driving mission.
- Keyboard/mouse player: complete combat/interaction and map navigation.
- Accessibility pass: high contrast, larger text, reduced motion, remapped inputs, subtitles.
- Completionist: collectibles, activities, achievements and district completion.
- Long-session player: at least 60 minutes with a save/reload and streaming transitions.

Use representative participants and avoid assuming one tester represents all accessibility needs.

## 8. Quantitative and qualitative measures

Measure first successful movement, first vehicle entry, first mission start, first save, time-to-understand objective, mission completion/failure rate, average retry count, navigation errors, menu backtracking, frame-time percentiles, load times and save/recovery success. Combine with qualitative feedback; metrics alone do not tell whether a mission is enjoyable.

## 9. Content quality gates

- No two main missions may be identical except for superficial location/name changes.
- Every activity family must introduce a distinct decision or mastery skill.
- Rewards must be meaningful at the point they are earned.
- Every district must have memorable navigation landmarks and a reason to visit.
- Every activity has a start, success/fail, retry/replay, reward, cleanup and save contract.
- All text/dialogue is reviewed for continuity, readability, voice consistency and localization context.
- No placeholder dialogue, repeated filler barks or unlicensed soundtrack references in release content.

## 10. Exit criteria

Do not scale to many missions or districts until one representative slice from each major gameplay family has passed functional QA and a playtest review. Fix confusing systems before producing large amounts of content around them.
