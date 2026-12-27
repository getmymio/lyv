# Where the Wagons Were · System contracts

27 December 2026 · [Game design](gdd.md) · [Pillars](pillars.md) · [Route book](route-book.md)

T1 is the complete cooperative journey. T2 adds independent rewards. All eight systems have code paths. The checks below define acceptance, including human checks that are still proposed. P1 means leaving a trace, P2 means keeping matters, P3 means kindness at chat speed.

| ID | System | Tier | Pillars | Player experience | Requires |
|---|---|---|---|---|---|
| SYS-001 | Room, identity and clock | T1 | P1 P3 | Fellowship, relaxation | Lyv room |
| SYS-002 | Two hooks and homes | T1 | P1 P2 | Discovery, expression | 001 |
| SYS-003 | Rescue and cooperation | T1 | P1 P2 P3 | Fellowship, fantasy | 002 |
| SYS-004 | Trail and dish | T1 | P1 P3 | Discovery, challenge | 003 |
| SYS-005 | Census and supper | T1 | P1 P2 P3 | Narrative, fellowship | 001–004 |
| SYS-006 | Broadcast and journal | T1 | P1 P2 P3 | Sensation, expression | 001–005 |
| SYS-007 | Shared print | T2 | P1 | Narrative, discovery | 005 |
| SYS-008 | Lantern Hunt | T2 | P1 P3 | Challenge, expression | 004–005 |

## SYS-001 · Room, identity and clock

`src/games/room.mjs` owns the session, message deduplication, public labels and paused clock. `src/games/wagons-route.mjs` owns journey time. First valid enrolment sets the origin. The room advances due events before applying each received order. Journey milliseconds equal `floor((roomNow − origin) × rate)`. A new journey consumes three tickets even if cleared early. A trigger from an old ticket cannot change inventory. A departing player parks their wagon through the end of this journey. Restore its number and progress on rejoin using the authenticated room identity. A new private session key is allowed.

- **AC-001-1 · Auto** — Send a stale gift to an empty room. No wagon appears and the timer stays still.
- **AC-001-2 · Auto** — After a successful action at 0 ms, another at 799 ms is ignored. At 800 ms the next legal action resolves. Pausing stops time.
- **AC-001-3 · Auto** — Fill 99 wagons and park one. The hundredth identity is refused. The owner returns to the original number.

## SYS-002 · Two hooks and homes

Accept `!gift T new`, `!gift T pack` or an equivalent item from the current pair. A new keeper starts with a lamp. A NEW gift leaves the pack unchanged. A PACK gift replaces it with the current craft. Record the side, actual item given, guest and arrival order. Each visit permits one gift. Reset visit fields on departure and preserve the carried item. The [route table](route-book.md) is the content specification.

`src/games/wagons-nature.mjs` owns a separate timed job. After joining, use `!fish T`, `!forage T` or `!plant T` during the gift window. A keeper can collect in parallel with their rescue. Hold at most one reed, berry and bloom. Validate `!build T home` against both ingredients and the keeper’s existing homes before spending anything. The [route book](route-book.md) gives the recipes. Preserve the keeper’s inventory through travel and rejoin. Report new homes via `scene.wagons.habitats`. Each gives one personal mark and a visitor. It adds zero chairs.

- **AC-002-1 · Auto** — On the first ticket, giving the lamp selects the duck, leaves a bell and adds zero chairs.
- **AC-002-2 · Auto** — A second gift, a missing item or a gift received at the cutoff leaves the first gift and pack unchanged.
- **AC-002-3 · Manual** — Rehearse all eight gift paths. For each, compare the three guests and final job with the route table. Require eight matches.

- **AC-002-4 · Auto** — Fish while rowing. At six game seconds the reed arrives and the crossing continues. A second gathering command cannot overwrite the first.
- **AC-002-5 · Auto** — Build a nest, collect both ingredients again and repeat the build. Preserve both ingredients and the one pigeon. Rejoin, travel and complete the other two homes for exactly three build marks.

## SYS-003 · Rescue and cooperation

After the gift, use `!row T` for the ferry, `!water T` and `!pick T` for the orchard or `!beam T place` at the headland. Rowing and a correct beam finish automatically. Watering alone reaches ripe. One queued pick converts growth into a rescue. Picking a ripe tree acts immediately. A wrong beam reveals the signal and leaves the rescue open. The signal and trail clue are separate. All routes share the same rescue operation.

A giver can offer one loan per stop. A named target must be present, waiting and opposite in side. An untargeted offer selects the oldest eligible gift. Seat the recipient first, then the lender if still waiting. Each receives a partner reference. An echoed guest can still be the lender’s only guest. Each rescue adds one chair, mark and stamp, clears a pending echo and issues a clue. Echo due time is the earlier of the delay deadline and departure. At a boundary, process due echoes before closing the stop.

- **AC-003-1 · Auto** — Pair two pending echoes. After both deadlines, two chairs and two reciprocal stamps remain.
- **AC-003-2 · Auto** — An already echoed keeper helps one waiting neighbour. The helper retains one stamp. An unsuccessful competing helper retains their loan.
- **AC-003-3 · Auto** — Arm an echo during travel. Jump past the departure in one tick. The closed stop contains the rescue exactly once.

- **AC-003-4 · Auto** — With identical gifts, a row lands once at seven seconds. If a helper answers a row in progress, cancel its pending arrival.
- **AC-003-5 · Auto** — Water two trees and queue one pick. At six seconds, one passenger is seated and the other tree stays ripe until picked, paired or the stop ends.
- **AC-003-6 · Auto** — Aim at a wrong sign. Verify zero misses. Aim correctly and confirm a single rescue four game seconds later.

## SYS-004 · Trail and dish

The route seed is an integer from 0 to 2. Select the clue at zero-based index `(chairsBeforeRescue + stopIndex + seed) mod 3`. The route book lists sites in index order. On a correct `!trail T place`, fill the current stamp’s find, add one mark and insert the place into the stop’s distinct-site set. A wrong valid location delays a retry in Cooperative. A malformed location consumes nothing. Complete the dish when the number of distinct finds reaches the stop’s site goal. Each keeper can earn at most nine marks across three visits, one per guest, find and unique home.

- **AC-004-1 · Auto** — At seed zero the first solo rescue at each stop maps to mill, hive and star respectively.
- **AC-004-2 · Auto** — After a wrong answer in Cooperative, the right answer at 7,999 game ms fails. At 8,000 it succeeds. Rejoining cannot bypass the wait.
- **AC-004-3 · Auto** — With 99 identical gifts, all successful echoes reveal three distinct clues. Duplicate correct sites increase individual credit only.

## SYS-005 · Census and supper

At 25 game seconds into a stop, snapshot the union of previous-stop actors, first arrivals during this stop and current actors. An actor issued an accepted gameplay order. `!me` and repeated `!join` are not actions. At 75 seconds remove only previous actors with neither a current action nor a new arrival. Never add to a locked set. A new late keeper still earns credit. Count unique numbers and use at least one.

`chairTarget = ceil(2 × count / 3)`. `siteGoal = min(3, count)`. At departure record the two results independently. At 330 game seconds show supper. At 360 settle a shared win for two or three successful stops. Without a first arrival the room waits indefinitely. Once started, even an empty room finishes.

- **AC-005-1 · Auto** — Counts 1, 20 and 99 set targets 1, 14 and 66. A late arrival never raises the target.
- **AC-005-2 · Auto** — With five previous actors, two who act again and one new keeper by lock, the trim leaves three counted wagons and two required chairs.
- **AC-005-3 · Auto** — Join once and remain idle. Three empty results produce a small supper and zero dishes. Complete all targets and dishes for the procession and cook.

## SYS-006 · Broadcast and journal

`src/games/wagons.mjs` projects the public scene and private choices. `public/games/wagons-layout.js` arranges the same wagon numbers in both orientations. `wagons-stage.js` and `wagons-hud.js` interpolate visuals only. Rehearsal shortcuts and the player pass draw legal choices from the room. The pass copies commands for sending in chat. Show the clue without marking an arbitrary trail answer as recommended. Optional Twitch replies share the existing channel cooldown. Sound plays on one selected output.

- **AC-006-1 · Auto** — For each group size 1–99, both projections contain every number once with no plot overlap or clipping.
- **AC-006-2 · Auto** — In anonymous mode, no raw identity reaches the scene. After a rescue, the journal shows a clue and gives no specific trail answer as advice. A repeated scene produces no repeated reward sound.
- **AC-006-3 · Manual** — With sound muted, four of five new viewers should find their wagon, read the ticket and identify a legal action on each layout. Repeat in portrait at maximum occupancy.

## SYS-007 · Shared print

At natural settlement, replace the three landmark flags with this journey’s stop wins. Add the ending to a set of recognised titles. Lyv stores this shared legacy alongside aggregate records and audio settings. The next journey starts fresh for every player. Decorative repairs are an art direction target.

- **AC-007-1 · Auto** — Reload after three wins. The three flags are true and the procession appears once.
- **AC-007-2 · Auto** — Inspect persisted records. No stamp, guest, chat message or player identity survives.
- **AC-007-3 · Auto** — Load duplicate ending titles and an unknown value. Keep each recognised title once.

## SYS-008 · Lantern Hunt

The host selects `stakes=high` before launch. A valid wrong guess closes the contender’s trail for that stop. Two missed stops retire them from the lantern prize. A retired keeper can still rescue, lend and contribute to later dishes with cooperative retries. At supper rank eligible keepers by successful trail stamps. Require a positive result and show every tied winner by public number. The shared win is independent.

- **AC-008-1 · Auto** — A wrong guess repeated during one stop increments misses only once.
- **AC-008-2 · Auto** — A player with two misses still rescues the third guest. Their wagon remains visible and cannot win the lantern.
- **AC-008-3 · Auto** — Tied positive scores can win even at a small supper. All abstentions yield an empty winner list.

## Tuning record

Values reflect the current code. Suggested ranges are for isolated balance trials. Fixed limits are compatibility or content constraints. Names in capitals correspond to exports where available. Other labels identify the rule to change. Recalculate dependent deadlines together.

| System and owner | Control | Current | Trial range | Effect of raising |
|---|---|---|---|---|
| 001 · room, live-time | Capacity / actionMs | 99 / 800 ms | Fixed | Shared input and screen contract |
| 001 · route | rate | 1 or 0.8 | Fixed presets | Faster journey |
| 001 · route | STOP / GIFTS | 110 / 100 s | 95–125 s, final 10 s reserved | Longer decision window |
| 002 · route | Visits / carried tools / gifts per stop | 3 / 1 / 1 | Fixed | Would change route table |
| 002 · nature | Gather duration / limit per resource | 6 s / 1 | 4–8 s / fixed | Slower woodland projects |
| 002 · nature | Home types / mark per home | 3 / 1 | Fixed | Would change recipe and score scale |
| 003 · route | Row / grow / beam | 7 / 6 / 4 s | 5–9 / 4–8 / 3–6 s | Longer window for a partner |
| 003 · route | Echo delay | 12 s | 8–16 s | More time to find a neighbour |
| 004 · route | Retry delay | 8 s | 5–12 s | Discourages blind guessing |
| 004 · route | Sites per stop / mark per rescue or find | 3 / 1 | Fixed | Would change clue and score scale |
| 005 · route | Lock / trim | 25 / 75 s | 20–35 / 60–80 s | Later adjustment to crowd size |
| 005 · route | Required share / wins | ⅔ / 2 | 0.55–0.75 / fixed | More cooperation needed |
| 005 · route | SUPPER / END | 330 / 360 s | 3 × STOP / plus 20–40 s | Longer closing scene |
| 006 · stage, layout | Focus time / dense mode above | 4.8 s / 32 wagons | 4–7 s / 24–32 | Longer focus or more handles |
| 006 · room | Bot reply interval | 20 wall seconds | Fixed | Shared channel rate limit |
| 007 · route | Landmark count / ending set cap | 3 / 3 | Fixed | Requires new content |
| 008 · route | Elimination threshold | 2 missed stops | 2–3 | More forgiving hunt |

## Verification

Run from the root of an isolated Lyv copy with simulated chat only. Auto means a deterministic pass condition, including checks that can be exercised with fixtures. Manual gates require real observations. The tests below are starting points, not a claim that each check already has a dedicated case.

`node --test tests/games-wagons.test.mjs tests/wagons-layout.test.mjs tests/games-audio.test.mjs tests/walkthroughs.test.mjs`

`node tests/wagons-stage.browser.mjs artifacts/wagons`
