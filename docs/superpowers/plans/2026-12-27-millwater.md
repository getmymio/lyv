# Millwater Implementation Plan

> **For agentic workers** — Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task by task. Steps use checkbox syntax for tracking.

**Goal** — Ship a six-minute, 1–99 owner chat game in which the town must house its families and finish the first night tram.

**Architecture** — A deterministic, integer-time Node simulation feeds one Lyv room adapter. Public projections contain only addresses, visible shop and city state, localized events and approved display labels. The private panel receives legal owner choices and finances. Both OBS canvases project the same state.

**Tech stack** — Existing Node ESM, `node:test`, locally bundled Three.js, Canvas 2D labels, Lyv's current browser source and mixer, Chrome and local Playwright in isolated rehearsal. No new service or runtime dependency.

**Spec** — [GDD](../../../design/gdd/millwater/gdd.md) · [Balance contract](../../../design/gdd/millwater/balance.md) · [Tests and tiers](../../../design/gdd/millwater/systems-index.md) · [View study](../../../design/gdd/millwater/board-study.html).

## Global constraints

- One simulation, 1–99 owners, no player models, no private information on OBS. Keep normal speed and 800 ms action cooldown. Match clocks advance only on the server.
- Keep all orders available from chat. Use fixed addresses and target heights. Repeated or stale delivery must not spend twice.
- Native 1920 × 1080 and 1080 × 1920. Keep command hints along the bottom. Both layouts use the same tick, seed and numbered plots.
- Run commands from an isolated copy of Lyv with a disposable workspace, no saved credentials, no live provider and no production bot. No network or new generation service needed for the game.
- Work in dependency order. Keep registration private to the working copy until the full gate passes. Checkpoint each task by reviewing its focused diff and test output. This document does not authorize commits, uploads or release.

## Review focus

- A direct `!build mill` after a raid must claim one seat. An old command from a previous round or a pairing message must claim none. Tasks 1 and 5.
- A signed neighbour may still need an input when the town can afford another flat. The new roof must not steal an existing import. Task 3.
- A browser may stall across two inspections. Both readings must use the correct intervening events rather than the final snapshot twice. Task 4.
- A late owner could try to win by adding a free house after census, or escape a bond by parking. Freeze address membership and financial identity separately. Tasks 4 and 7.
- A 99-player `!me` burst must not occlude a whole ward or flood Twitch. Keep per-lot locator pulses, bounded labels and throttled tips. Tasks 5 and 6.

## Delivery sequence

**First decision gate** — Tasks 1–4 prove the economy and an end-to-end trace headlessly. **Second** — Tasks 5–6 prove an understandable shared city in the sandbox. **Third** — Tasks 7–9 add optional risk and prepare the candidate. Make changes to the economy before commissioning final visuals if a gate fails.

All module signatures below are proposed additions. Existing paths and counts were inspected at Lyv `8e741f0`. Recheck them if the branch moves. Use local fixture factories in `tests/helpers/millwater.mjs`. Keep test shortcuts out of production.

### Task 1 · Establish the address book and timeline [01]

**Create** `src/games/millwater-rules.mjs`, `src/games/millwater-time.mjs`, `tests/helpers/millwater.mjs`, `tests/games-millwater-time.test.mjs`.

**Interfaces** — Export frozen `rules` from balance A–D and `address(n) → string`. Export `open({seed,stakes}) → state`, `claim(s,key,nowMs,returningN?) → seat`, `park(s,key)` and `advance(s,nowMs) → null | {note?,end?}`. State owns `now,origin,t,seed,stakes,seats:Map<number,Seat>,people:Map<roomKey,number>,wards,events,census,checks,ending`. Use null for no origin. A parked seat has no live room key.

- [ ] Add tests `address(1) === 'A1'`, `address(11) === 'B1'`, `address(91) === 'A11'`, `address(99) === 'I11'`, 99 unique addresses, 100 rejected. Claim at time zero and again after parking. Assert the old wallet and seat object survive.
- [ ] Run `node --test tests/games-millwater-time.test.mjs`. Expect missing module or failing address assertions.
- [ ] Implement ascending seats, origin on first claim, monotonic elapsed ms and sorted due boundaries. Always update `s.now`, including on ticks with no visible change. Use a seeded integer from the room once. Never advance the simulation in a view.
- [ ] Rerun the command. Require zero failures for empty preview, zero origin, 10→11, 90→91, parked return, capacity and backward-clock input.

### Task 2 · Give each viewer a functioning property [02]

**Create** `src/games/millwater-projects.mjs`, `tests/games-millwater-projects.test.mjs`. **Modify** `src/games/millwater-time.mjs` and the fixture helper.

**Interfaces** — Consume rules and seat state. Export `parseOrder(text) → {verb,arg,canonical} | null`, `quote(s,n,order) → {ok,cost,readyAt,reason}`, `issue(s,n,order) → {note} | {error}` and `finishDue(s,t)`. A seat holds its address, business, height, fitting, mode, upgrade, wallet, committed job, pending intent and contribution ledger. Store ms on jobs.

- [ ] Assert a mill at 0 costs two. Its supply starts at 10000. A loft queued at 800 is unpaid until 60000 and opens at 75000. Assert `!floor 2` again cannot produce a third floor. Cover malformed arguments, cancellation, conflicting refits and repeated message delivery in the room test.
- [ ] Run `node --test tests/games-millwater-projects.test.mjs` and observe the missing project logic.
- [ ] Implement exact grammar from section 5 of the GDD, the balance B costs and prerequisites, one replaceable intention, grants, brick ownership and handover. The same pure quote must power validation and the panel. Reject unsupported modes and nonsensical heights without replacing good work. Issue modes on the next service tick.
- [ ] Rerun the focused tests plus Task 1. Compare one 90-second tick with 90 one-second ticks. Wallet, pending orders and new building state must match.

### Task 3 · Prove the economy and the 37 → 37 → 40 moment [03]

**Create** `src/games/millwater-network.mjs` and `tests/games-millwater-network.test.mjs`. **Modify** the time, projects and fixture modules.

**Interfaces** — Consume seats, ward stocks, built spans, census and previous assignments. Export `allocate(s,t) → {lit,target,wards,assignments,deficits}` and `reserveSpan(s,n) → {ward,count,brickSeat} | null`. Assignment keys are address plus storey. Values identify one source per service and distinguish municipal supplies. Keep the allocation deterministic and capacity-conserving.

- [ ] Set up the signed A/B lots in balance C at 270000. Assert `[10,7,10]`, `[7,10,10]` and `[10,10,10]` for A through the two switches. Assert `[37,37,40]` lit, `['power','bread',null]` shortage, and no brick from A8 after the change.
- [ ] Run `node --test tests/games-millwater-network.test.mjs`. Verify the failure is the absent allocator or incorrect supply.
- [ ] Implement base service, one site bonus per kind and ward, small-room annexes and grace expiry. Preserve feasible incumbent triples first. Allocate local demand, then atomic transfers under the donor cap. Drain clock demand last. Reserve the exact remaining spans before spending. Mark changed addresses for the renderer.
- [ ] Rerun the tests. Include two importers competing for one unit, partial reservation rollback, one remaining span, a new occupant facing an incumbent importer, a late ferry and a 99-owner single-business failure. Compare against `node design/gdd/millwater/balance-check.mjs` as an independent example, never as an imported rules engine.

### Task 4 · Close the loop [04]

**Create** `src/games/millwater-results.mjs`, `tests/games-millwater-match.test.mjs`. **Modify** time and network.

**Interfaces** — Export `freeze(s)`, `inspect(s,t) → reading`, `award(s,assignment,readingId)` and `settle(s) → {end,note,winners}`. A reading contains `t,lit,target,missingSpans`. The game returns room keys for eligible active winners. Keep per-seat honour history for rejoin.

- [ ] Test a signed first plot at 239999 and another completing at 240001. Only the first is counted. Assert no signatures ends at 240000. Set up missing power at 345000, repair at 350000 and finish track at 359000. Assert a loss, two distinct readings and a recovery note.
- [ ] Run `node --test tests/games-millwater-match.test.mjs`. Expect red for census or settlement.
- [ ] Wire exact simultaneous-event precedence in balance A. Expand the opening forecast at census, apply the night load at 300000, close new entry and record the two inspections. Use immutable assignment keys to avoid duplicate credit. Stop at settlement even when a tick overshoots.
- [ ] Verify both solo openings, a loss on track alone, a loss on housing alone, both failed and the complete success. Repeat with input arriving 0, 5 and 10 seconds later. Fast-forward and incremental replay must agree on readings and marks.

### Task 5 · Enter through Lyv chat [05]

**Create** `src/games/millwater.mjs` and `tests/games-millwater-room.test.mjs`. **Modify** `src/games/room.mjs`, `public/games/stage.js`, `public/games/production.js` and `tests/games-campaigns.test.mjs`. Keep this working-copy catalogue entry out of `publishedGames` until the remaining surfaces exist.

**Interfaces** — Export `millwater` with `realtime:true, individual:true, keepProgress:true, capacity:99`. Follow `src/games/wagons.mjs` for `create(ctx), join(s,p,{now,returning}), checkout(s,p), leave(s,key), publicNumber(s,p), closed(s), canMove(s,p), entryError(s,cmd,p,returning), parse(s,text,ctx), act(s,cmd,{player,now}), tick(s,{now}), scoreView(s), next(s,p), member(s,p), query(s,p,text), playerChoices(s,p,v), stats(s,p,v), view(s,ctx)`. Export `millwaterBulletin(scene,end,seen) → {id,text} | null`.

- [ ] Create a local `createGameRoom({clock,random})` fixture with explicit timestamps and unique chat receipts. Assert direct opens, `!join` then immediate legal first action, second valid action at 800 ms, aliases with whitespace, duplicate rejection, old-round rejection, paused join refusal, return after close, 99 accepted / 100th refused and no seat on pairing-only traffic.
- [ ] Run `node --test tests/games-millwater-room.test.mjs tests/games-campaigns.test.mjs`. Expect missing game.
- [ ] Register `games.millwater`, `catalogue.millwater` and `scenes.millwater` together. Use genre `Co-op economy`, title `Millwater`, accent `#f6ba54` and null pack. Reuse normal live time and preserve other games' pace. Feed `ctx.now` into `advance` before action checks. Apply stale, future and out-of-order guards to this game only. Use the room's existing identity and receipt cache.
- [ ] Set `verbs` from the grammar without prefixes. Advertise legal basic build commands in `choices` for an empty room. Suggest a loft as the pending job after the opener. Reuse numbered seating, `!me` focus, privacy controls, independent panel stats, end messages and opt-in bulletins. Return `null` when unchanged and a visible update when state changes. Keep `scene.millwater` public and JSON-safe. Suppress full wallets and identifiers in public snapshots.
- [ ] Add the 42nd internal ID at this baseline, live opener `!build mill` and a minimal `planMillwater(a,scene)` with an `a.actor` per occupied plot using logical viewport coordinates. Rerun focused tests. Check both empty catalogue preview and owner commands in rehearsal.

### Task 6 · Make the consequence visible [06]

**Create** `public/games/millwater-layout.js`, `public/games/millwater-stage.js`, `public/games/millwater-art.js`, `tests/millwater-layout.test.mjs`, `tests/millwater-stage.browser.mjs`. **Modify** `public/games/stage.js`, `public/games/production.js`, `public/games/games.css`.

**Interfaces** — `layoutMillwater(model,width,height) → {lots,roads,wards,hud}`. A lot includes `n,address,x,y,roofBounds,labelBounds`. `createMillwater(root,{manual=false}={}) → {update(v,changed),drawAt(t),destroy(),canvas}`. Consume `scene.millwater` containing elapsed time, public plot appearance and assignments, ward capacities, forecast, objective totals, highlight IDs and ending. Do not import the study's sample data.

- [ ] Write the paired-layout tests first. For every size 1–99 assert equal sorted seat sets, no overlapping labels or clipped objectives, and a stable address through projection changes. Check 11, 21 and 91 explicitly for partial wards. Run `node --test tests/millwater-layout.test.mjs` and see red.
- [ ] Project up to three ward columns, with rows as needed. Transpose the ward graph and each local grid for portrait. Reuse the same layout for the atlas plan, scaling to the room's logical viewport. Use the project's isometric art style and hide duplicate broadcast chrome only for this game.
- [ ] Build the miniature valley using instanced roof, wall and rail parts. Interpolate scaffolds and wheel motion from event time. Draw shortage icons above effects and HUD text in native output space. Render the backed-up street plan if the WebGL context is unavailable. Keep labels and state independent of animation.
- [ ] Rerun geometry tests. Run `node tests/millwater-stage.browser.mjs review/millwater` using the existing Boss browser test's local Playwright resolution and manual clock. Save matching 1/20/99 opening, shortage, repair, peak and result frames plus an HTML comparison page. Check reload, reduced motion, context loss, locator crowding and destroy. Review the 20-player before/after images before extra art.

### Task 7 · Risk and recognition [07]

**Modify** rules, projects, time, results, network, adapter and `src/games/room.mjs`. **Create** `tests/games-millwater-charter.test.mjs`.

**Interfaces** — `stakes: 'crew' | 'charter'` defaults to crew. Seat stores its single financed floor and missed repayment count. `!works clock` uses the shared project reservation path. Charter controls are unavailable in crew mode.

- [ ] Run the new tests with assertions for a loan at 90000, rejection at 180000, two simultaneous clock claims, both repayment boundaries, surrender and a parked owner's default. Confirm red with `node --test tests/games-millwater-charter.test.mjs`.
- [ ] Implement the balance D state machine and clock consumption. Restrict a defaulted owner to queries. Honour a settled loan permanently and never stack debt. Record the active stakes value for restart. Never substitute another game's stakes names.
- [ ] Rerun the focused suite and the full match tests. Replay the gold order timings from the balance sheet for all three seeds. Assert zero eviction from clock lighting and no default from merely parking a funded property.

### Task 8 · Finish the library, control surfaces and sound [05, 08]

**Modify** `src/games/room.mjs`, `public/games/desk.js`, `public/games/panel-desk.js`, `public/player.js`, `public/games/symbols.js`, `public/games/game-sounds.js`, `public/games/game-tracks.js`, `public/games-help.html`, `public/guides/desk.js`, `public/guides/games.js` and `README.md`. **Create** `public/games/cards/millwater.webp` and `tests/millwater-desk.browser.mjs`.

- [ ] Add Millwater expectations to `tests/games-api.test.mjs`, `tests/games-library.test.mjs`, `tests/games-nameplates.test.mjs`, `tests/games-audio.test.mjs`, `tests/games-panel-api.test.mjs` and `tests/games-broadcast.test.mjs`. Assert 14 public IDs at this baseline and retain every previous title. Run the focused tests before publication. Expect missing ID or media.
- [ ] Add Millwater to `publishedGames` in the sandbox. Wire numbered roofs, 99 seats, stakes, normal pace, rehearsal suggestions, chat help, private wallet and deadline display, result and restart. Both panel and bot use the same legality model as chat. Expose at least two personal and three shared fields.
- [ ] Use a real game capture for the local card. Register an existing permitted local music bed via both track mappings and a distinct cue set for scaffold, connection and tram bell using the current mixer. No new external asset requests. Document rehearsal and two OBS links. Keep the how-to as text until real footage and captions exist.
- [ ] Run `node --test tests/games-*.test.mjs` and `node tests/millwater-desk.browser.mjs review/millwater`. Require independent private sessions, hidden OBS state before reveal, both browser sources, 20-seat immediate crowd interaction plus another at 800 ms, and a clean restart. Verify play with music off and with effects off separately.

### Task 9 · Candidate gate

**Review** all changed paths and the [acceptance matrix](../../../design/gdd/millwater/systems-index.md). **Run** the existing `tools/check-setup.mjs`, `tests/standalone.test.mjs` and new browser checks. Do not add a lesson slug or media exceptions for nonexistent recordings.

- [ ] In an isolated export run `node tools/check-setup.mjs --require-media`, `npm.cmd test`, both browser checks and `node design/gdd/millwater/balance-check.mjs`. Require no missing assets, no regressions and matching counts. Record environment and unresolved failures.
- [ ] Test a stream turning from one to 20 to 99 owners, an empty first census, rejoining, five seconds of video lag plus five seconds of command delivery, and a stalled renderer. Compare the full server trace against the saved public projections. Inspect both formats after downscaling to phone width.
- [ ] Ask five unfamiliar viewers to perform the four pillar checks on the muted rehearsal. Keep results separate from automated scores. If an observer cannot identify the missing input, change the local signal before adding content.
- [ ] Preserve seed, commands, observed timings, report, screenshots and the comparison page in local review output. Report what passed and what still needs real Twitch testing. Video production, website publication and release are separate work.

## Review record

The network, timing and the visual proof are separate gates so the city can be rebalanced before final art. Task 1 owns stable identity, 2 owns costs, 3 owns transfers, 4 owns inspections, 5 owns authority, 6 owns layout, 7 owns debt and gold, 8 owns discovery and 9 owns evidence. The biggest remaining human judgment is whether a bystander understands why the first switch failed.
