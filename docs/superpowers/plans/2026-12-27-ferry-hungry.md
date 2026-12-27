# Ferry Hungry Implementation Plan

> **For agentic workers** — Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** — Let 1–99 chatters complete a continuous three-ferry kitchen shift, including an attributable two-cook rescue under delayed input.

**Architecture** — A pure scheduled-event model runs inside Lyv’s existing game room. The room manages chat identity, clock, pause and cooldown. One sanitised projection drives landscape, portrait, desk and announcements. Personal details come through the existing paired session.

**Tech stack** — Node.js 22+ ES modules, built-in `node:test`, the local Three.js distribution, Canvas 2D, Lyv’s game audio routing and existing developer Playwright tooling. No new dependency or server.

**Spec** — [Game design](../../../design/gdd/ferry-hungry/gdd.md) · [Rules](../../../design/gdd/ferry-hungry/balance.md) · [Acceptance IDs](../../../design/gdd/ferry-hungry/systems-index.md) · [Board study](../../../design/gdd/ferry-hungry/board-study.html)

The baseline is Lyv v0.3.5, revision `1e439a0`. All implementation steps below are open. The only executable material in the design folder checks arithmetic and a static layout.

## Global Constraints

- Use the ID `ferry-hungry`, named adapter `ferry` and public field `scene.ferry`. Preserve all 15 published games. Recheck catalogue counts if the baseline moves.
- Inputs are predefined messages. Set `realtime: true`, `individual: true`, `keepProgress: true` and `capacity: 99`. Use normal pace, the existing 800 ms throttle and explicit `!join`. No votes or mandatory player app.
- Use integer game milliseconds. First accepted join establishes zero. The cue schedule, eligibility and tie order are normative in the rules. Never call the wall clock from game logic or infer a catch from animation.
- Verify at 1920 × 1080 and 1080 × 1920 with identical state for 1, 20 and 99. No spectator paging. Commands along the bottom. Keep identity, urgency and departure legible. A muted stream must be playable.
- Use an isolated copy and simulated chat. No provider tokens, network player accounts, production profiles or changes to the running installation. Keep private data away from every public snapshot.
- Keep work scoped. Each green task ends in a reviewable change. Commit only the listed paths when authorised. Site, tutorial media, version tag, release build and publication are separate deliverables.

## Review Focus

| Risk | Required observation | Owner |
| --- | --- | --- |
| A pan changes between seeing it and typing | `08A` and bare 08 are refused during the guard. `08B` can succeed. Start the guard at delivery. | 3 |
| Several cooks dispatch in the same millisecond | A queued pantry is protected. Each batch is consumed at most once. | 3 |
| A second chef joins just before the solo bonus locks | A carried pantry special at 14 s loses the provisional bonus on a join at 18 s. A locked award never disappears. | 4 |
| Leave, reconnect and pause overlap a burn | Same number, correct heat and no old orders on resume. Last committed flight still lands once. | 5 |
| Both sources draw a 99-cook rush and one reloads | Every ID survives, clocks agree, sounds do not replay and a shutter keeps its number. | 7–9 |

## Delivery order and files

One integration owner maintains the clock and the snapshot contract. Keep tasks 1–5 in sequence. After task 5 the art and host interface can be prepared independently against frozen fixtures. Register the complete game in task 8 after both are available. Use the current walls game as an integration reference. Keep its behaviour and files unchanged.

| Owner | New files and responsibilities |
| --- | --- |
| Rules | `src/games/ferry-hungry-rules.mjs` for constants, recipes and schedule. `ferry-hungry-orders.mjs` for parsing, pricing and reservations. `ferry-hungry-time.mjs` for seats, due events and heat. `ferry-hungry-service.mjs` for attendance, rewards and result. |
| Integration | `src/games/ferry-hungry.mjs` for the room adapter, projection, personal answers and announcements. Wire the existing room, public catalogue, player and desk paths in tasks 5 and 8. |
| Broadcast | `public/games/ferry-hungry-layout.js`, `-art.js`, `-hud.js` and `-stage.js` for geometry, painting, readable status and lifecycle respectively. The full filename prefix is `ferry-hungry`. |
| Evidence | `tests/helpers/ferry-hungry.mjs` drives the real room with synthetic time. Unit and browser tests below share fixtures, never precomputed winners. |

**Data contract.** `State` owns `now, origin, t, seats:Map<number,Seat>, people:Map<string,number>, sailing, manifest, bookings, events, ending`. A seat carries `n, bank, parked, eliminated, batchSerial, pan, lastPublicEnd, rushUsed, scorches, tips, rescues, partners`. A pan carries `ingredient, serial, phase, held, readyAt, burnAt, intent, reservationId`. A booking records immutable `id, cooks, serials, dish, committedAt, dueAt, boat`. A receipt has public stove numbers only. `state.now` is the room’s pause-adjusted input. `state.t` is elapsed since first join. `now=0` is valid. Avoid truthiness checks for time.

### Task 1. Make a menu and schedule that cannot drift

**Files** — Create `src/games/ferry-hungry-rules.mjs` and `tests/games-ferry-hungry-rules.test.mjs`.

**Interfaces** — Export frozen `RULES`, `RECIPES`, `schedule(t) → {boat, departAt, bank, special, forecast, menu}`, `bankOf(n) → 'west' | 'east'`, `recipe(a,b,t) → dish | null` and `travel(a,b,t) → ms`. Accept stove numbers in travel. Read defaults from the tuning sheet.

- [ ] Write failing tests for 02.1–2 and 03.1. Assert `recipe('rice','prawn',164999) === null`, a match at 165000 in either order, 17 to 08 costs 6000 at 109999 and 12000 at 110000, and 12 to 17 costs 6000 at 274999 then 12000 at 275000.
- [ ] Run `node --test tests/games-ferry-hungry-rules.test.mjs`. Confirm the absent rules export is the failure.
- [ ] Implement lookup tables, the two bank transitions and warning boundaries. Keep every timing in `RULES`. Reject same-ingredient pairs. Test every valid stove address and all recipe permutations.
- [ ] Rerun that test and `node design/gdd/ferry-hungry/balance-check.mjs`. Check the real constants separately against the paper defaults. Review the two files together.

### Task 2. Serve the first solo dish

**Files** — Create `src/games/ferry-hungry-time.mjs`, `src/games/ferry-hungry-orders.mjs` and `tests/games-ferry-hungry-cook.test.mjs`.

**Interfaces** — Time exports `open(ctx) → State`, `claim(s,key,now,returningN?) → Seat | null`, `park(s,key)`, `closed(s) → boolean` and `advance(s,now) → result | null`. Orders export `parseOrder(text) → Order | null`, `quote(s,n,order) → decision | {error}` and `issue(s,n,order) → {note?} | {error}`. An order carries canonical text plus typed fields. Quote never mutates.

- [ ] Write tests 01.1–3 and 03.1–3. For a join at zero, issue eggs at 13000, see ready at 21000, finish at 34000, see a single pantry arrival at 48000. Assert the next free pan has a new serial. Cover an invalid ingredient, held prep and replacement of a queued action.
- [ ] Run `node --test tests/games-ferry-hungry-cook.test.mjs` and see the missing clock or failing state assertions.
- [ ] Implement explicit join, seats, parking and serials. Use the existing room key only to locate the current stove. Keep the original number after a new key. Parse `!pass 8`, `!pass 08b`, `!pass safe` and the rest of the grammar. Never accept a target on a pantry command.
- [ ] Drive prep and pantry through scheduled timestamps. Return a completed dish event even when a single advance crosses several events. Leave scoring to the service module.
- [ ] Rerun the cook and rules tests. Inspect the trace for a stable ID, one arrival and no automatic recook. Review the clock and order boundaries.

### Task 3. Lock two pans and save cook 12

**Files** — Extend the two modules from task 2. Create `tests/games-ferry-hungry-pass.test.mjs`.

**Interfaces** — Add `match(s,n,order) → quote | {error}`, `commit(s,quote) → booking` and `resolveReady(s,t)` in orders. Time calls the resolver after collecting the whole same-time ready set. Keep orders independent of time-module imports.

- [ ] Write 04.1–3 and 05.1–3. Create 12’s rush noodles at 52000 and 17’s eggs at 60000. At 81000 the incoming command `!pass 12` must lock both pans. Assert `dueAt === 87000`, `burnAt === 92000` before settlement, neither pan reusable, no burn on arrival. Test equality and one millisecond late.
- [ ] Add contention fixtures for 98 offers against a single target, reciprocal queued passes, two offers beside a queued pantry, a held pan and an ambiguous bare number eight seconds after delivery. Confirm failed directed passes retain food. Check `!pass safe` can use pantry without another chat cycle.
- [ ] Run `node --test tests/games-ferry-hungry-pass.test.mjs`. Confirm reservations or heat are the missing behaviour.
- [ ] Resolve immutable bookings in the [specified order](../../../design/gdd/ferry-hungry/balance.md#settlement-order). Revalidate both serials at commit. Store one booking ID on both pans. At delivery emit one shared event and release both. Process cool, scorch, second-burn shutter and last-cook failure.
- [ ] Rerun the three files. Compare a single long tick against 100 ms steps. Review the trace with two cooks before starting art. This is the smallest decision-bearing slice.

### Task 4. Decide which boats leave fed

**Files** — Create `src/games/ferry-hungry-service.mjs` and `tests/games-ferry-hungry-service.test.mjs`. Wire time and orders to report work, departures and arrivals.

**Interfaces** — Export `beginBoat(s,index)`, `markWork(s,n,kind)`, `lockRoster(s)`, `relieve(s)`, `settleDish(s,booking)` and `depart(s) → result | null`. One ledger owns meal totals and honours. Events must have increasing IDs.

- [ ] Write 06.1–3 and 02.3, with the 14 s provisional pantry and 18 s join, a parked carryover, an entire quiet room, a late surge of 98, one remaining box in a tie and two already-failed boats. Include a false win when a solo player has a box and only one actual plate.
- [ ] Run `node --test tests/games-ferry-hungry-service.test.mjs` and confirm no existing module produces the required ledger.
- [ ] Implement manifest locks and relief exactly once per sailing. Tie each landing to one booking and crew. Award rescues before clearing burn timestamps. Distinguish full, gold, failed and host-stopped outcomes. Give no progress to bot hints or read-only requests.
- [ ] Rerun all four test files. Check real dishes equal pantry completions plus twice the completed pairs at every departure. Confirm the ledger survives parking and the next shift resets it. Include a participant starting fresh at 21 seconds and another at 55 seconds. Only the first increases demand. Confirm a late joining cook cannot earn a second pantry bonus after a locked solo award. Review the service changes separately.

### Task 5. Freeze the room contract and public projection

**Files** — Create `src/games/ferry-hungry.mjs`, `tests/helpers/ferry-hungry.mjs` and `tests/games-ferry-hungry-adapter.test.mjs`. Keep catalogue registration for task 8.

**Interfaces** — Export `ferry`, `project(s) → FerryScene` and `ferryBulletin(scene,end,seen) → {id,text} | null`. Follow the method signatures on `walls` in `src/games/borrowed-walls.mjs`. Provide a deterministic `rescueTrace(count,options)` in the tests helper. Use domain actions to reach the example rather than fabricating a result.

- [ ] Write adapter tests for 01.2–3, 07.3 and 09.1. Reject entry by cooking or password. Test anonymous locator, multiple viewers locating simultaneously, private stats, a parked burning pan and returning under a new room key. Assert that pausing advancement cannot change arrival times.
- [ ] Run `node --test tests/games-ferry-hungry-adapter.test.mjs`. Confirm the missing adapter fails.
- [ ] Connect `create(ctx)`, `entryError(s,cmd,p,returning)`, `closed(s)`, `join(s,p,{returning})`, `checkout(s,p) → {n}`, `publicNumber(s,p)` and `leave(s,key)` to time and seats. Use `parse(s,text)` for canonical text, `act(s,text,{player})` for issue and `tick(s,{now})` for advance. An error returns `{error}`. A changed visible tick returns an object. An unchanged tick returns null. A terminal tick returns `{end,winners,note}` with connected player keys only.
- [ ] Implement `view(s)` with `scene.ferry` containing elapsed time, departure, route, forecast, manifest, projected seats, flights, events, locator, commands and result. Only use sanitized display numbers in game fields. Resolve public names through the room’s crew labels. Keep API-level `member`, `scoreView`, `playerChoices`, `stats`, `query` and rehearsal `next` separate. Busy cooks retain `!me`. Eliminated cooks cannot move.
- [ ] Limit room announcements to opening, changing menu, crossing warning, one notable rescue and final service, respecting the existing shared 20 s gate. Skip obsolete announcements. Leave end pending until handled. Do not send a public reply per pan. With the bot disabled keep accepted and rejected actions visible by the appropriate stove.
- [ ] Rerun adapter tests. Compare projection JSON before and after repeated reads. Review sanitized fields against real anonymous and named fixtures. Freeze the contract for both consumers. Include a snapshot at 24 seconds of heat with only a long route open. Its projected 25-second cost must remove the safe suggestion while leaving the actual timer intact.

### Task 6. Compose a single harbour in two layouts

**Files** — Create `public/games/ferry-hungry-layout.js` and `tests/ferry-hungry-layout.test.mjs`.

**Interfaces** — Export `layoutFerry(ferry,width,height) → {stoves,banks,water,top,bottom,paths}` and `planFerry(atlas,scene)`. Map each stove to one public actor, including a parked or shuttered station. Match the atlas contract in `public/games/borrowed-walls-layout.js`.

- [ ] Write 08.1 and 08.3’s geometry prerequisites. Test both sizes for 0–99 claimed seats, particularly 11/12, 22/23 and 88/89. Assert unique, in-bounds IDs, a heat marker outside the number, three unclipped legal command samples and the same pier at both sizes.
- [ ] Run `node --test tests/ferry-hungry-layout.test.mjs` and confirm the missing planner fails.
- [ ] Implement the [composition notes](../../../design/gdd/ferry-hungry/broadcast.md). Lay out legal routes in native broadcast pixels, convert only at the atlas boundary. Derive travel times from state. Never infer timing from pixel distance.
- [ ] Rerun the geometry test. Review the solo, 20 and 99 frames with and without nameplates. Keep a full-size capture of each, including an urgent and a closed cook.

### Task 7. Make a handoff readable without narration

**Files** — Create `public/games/ferry-hungry-art.js`, `public/games/ferry-hungry-hud.js`, `public/games/ferry-hungry-stage.js` and `tests/ferry-hungry-stage.browser.mjs`.

**Interfaces** — `createFerry(root,{manual=false}={}) → {canvas,drawAt,update,destroy}`. Consume `view.scene.ferry` and `view.scene.viewport.portrait`. Export `planFerry` from the stage. Match the previous game’s stage lifecycle and manual screenshot clock. No live debug endpoint.

- [ ] Author the browser test before the renderer. Render the rescue at 68000, 84000 and 87000 ms, a missed attempt, final crossing, victory, defeat and a 99-cook mass dispatch. Require 08.1–3. Compare public event IDs between layouts. Capture console, exceptions, canvas bounds and frame timings.
- [ ] Run `node tests/ferry-hungry-stage.browser.mjs artifacts/ferry-hungry/playable --timings` in an isolated copy. Confirm it fails to mount.
- [ ] Build a cached orthographic pier and skinned or articulated stove cooks. Batch repeated geometry. Time anticipation, carrier flight, automatic catch and bowl release against the arrival timestamps. Give focal trays priority. Draw HUD above effects. Repair the 2D fallback, reduced motion and context loss before adding atmospheric lighting.
- [ ] Add a manual frame path driven by projected times. Pause if the authoritative feed is stale. Discard animation frames, listeners and GPU resources on destroy. A late mount displays active reservations at their current progress.
- [ ] Rerun the capture command. Inspect the same states at both sizes, including the departure at equality. Fail on overlap, different public outcomes or new renderer errors. Measure the 60-second performance gate in `gdd.md` on representative hardware before claiming it.

### Task 8. Expose one complete game in Lyv

**Files** — Modify `src/games/room.mjs`, `public/games/{stage.js,production.js,desk.js,games.css,symbols.js,game-tracks.js,game-sounds.js,panel-desk.js}`, `public/player.js`, `public/games-help.html`, `public/guides/{desk.js,games.js}` and `README.md`. Create `public/games/cards/ferry-hungry.webp` from real rehearsal art. Add `tests/games-ferry-hungry-room.test.mjs`, extend `tests/helpers/ferry-hungry.mjs` and update `tests/{games-campaigns,games-api,games-audio,games-broadcast,games-nameplates,games-panel-api,standalone,walkthroughs}.test.mjs`.

**Interfaces** — `createGameRoom`, `receive`, `tick`, `snapshot` and `profile` stay compatible. Test helper `roomTrace(count,{anonymous,live,bot,delay})` injects synthetic messages through the real room using an isolated temporary store and fake clock. Never connect to a live provider.

- [ ] Write 07.1–3 and 09.1–3. Baseline expects 16 published and 44 registered after the addition. Verify one explicit join, `!cook egg` as the opening move and an action at 800 ms. Replay IDs, unseen participants, 799 ms, pause/resume, deferred final report, returning identity and last entry all need separate assertions.
- [ ] Run `node --test tests/games-ferry-hungry-room.test.mjs tests/games-campaigns.test.mjs`. Confirm the unregistered game is the failure.
- [ ] Wire `games` and `publishedGames`, normal pace, explicit join, numbered returns, order timestamps, help, rehearsal waiting and report retries. Follow the walls integration in `room.mjs`. Pre-pair requests must not create chefs. Keep provider age, source, ordering and duplicate checks. `immediate` currently logs errors without a public revision. Give Ferry a throttled public reason code and a revision on rejection, with no success timer or turn increment. Never echo raw text.
- [ ] Register `scenes` in production, catalogue, art label, unique style index, native command strip suppression and stage factory. Update the desk’s search text, invitation, rehearsal prompt, active count and instruction link. Add a local card and help section with real commands, deadline and admission times. Guide the host through a paired rescue. No references to missing MP4s.
- [ ] Use `game-tracks.js` empty playlist and existing effects-only path. Map monotonic event IDs to original sound cues in `game-sounds.js`. Suppress first-mount history and cap simultaneous sounds. Keep the music settings for other games. Preserve existing authorisation and map stove stats into `public/player.js` with no new order route.
- [ ] Run `npm test` and `node tools/check-setup.mjs --require-media`. Keep all existing games covered, including the existing effects-only game. Ensure every added asset is in the distributable tree. Review the affected files without including local skill changes.

### Task 9. Prove a shift in isolation

**Files** — Create `tests/ferry-hungry-rehearsal.test.mjs` and `tests/ferry-hungry-desk.browser.mjs`. Extend the stage test from task 7. Write local evidence to `artifacts/ferry-hungry/playable/` and `artifacts/ferry-hungry/desk/`. Do not publish private desk captures.

**Interfaces** — Use `roomTrace` for paired browser fixtures and a local chat stream that observes delayed public projections. A bot cannot consult another chef’s private queue or change a score directly.

- [ ] Write failing checks for delayed input, a noisy 99-person kitchen, disabled bot, stale contact, cross-boat leftovers, a hidden broadcast and reconnecting either output mid-flight. Require stable anonymous numbering, independent profile access and a single result. Include deliberate full-failure and two-scorch cases.
- [ ] Run `node --test tests/ferry-hungry-rehearsal.test.mjs` and `node tests/ferry-hungry-desk.browser.mjs artifacts/ferry-hungry/desk`. Record the first missing event or failed assertion before changing game behaviour.
- [ ] Cover 1–99 with five seconds each way plus three seconds to choose. Exercise independent pantry-only, paired and mixed strategies. Confirm a feasible winning trace for every size, one losing trace per strategy, and repeatable results across small and large clock steps. Target no duplicated plates, no human input requirement faster than the announced safe budget and no silent reassignment of a directed pass.
- [ ] Run `npm test`, the two browser commands and `node tools/check-setup.mjs --require-media` again. Generate paired images and a local review page. Log device, renderer, frame times, player counts, bot mode, reduced motion, sound destination and failures separately from the design study.
- [ ] Conduct checks 04.4, 08.3 and 09.4 with willing testers before describing the game as validated by people. Ask the solo player to name the second real dish needed. Repeat the crowded board on a phone-sized stream. Keep all unperformed checks open.
- [ ] Review with the integration owner. If a core rule fails, roll back the new catalogue exposure and keep the original 15 selectable games working. No migration is intended. Keep existing user settings intact. Ship only after the separate publication request.

## Completion evidence

Tasks 1–4 own 01–06’s numeric checks. Task 5 protects the projection and room contract. Tasks 6–7 cover 08 and the visual part of 07. Task 8 covers 07 and 09 end to end. Task 9 repeats the risk cases and owns the human evidence. The first review should decide whether cooks actually choose to share food. If they always take the pantry, revisit the reward and on-screen partner cues before expanding the menu.
