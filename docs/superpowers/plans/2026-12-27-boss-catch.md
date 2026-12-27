# Boss, Catch! Implementation Plan

> **For agentic workers** — Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task by task. Steps use checkboxes (`- [ ]`) for tracking.

**Goal** — Let 1–99 viewers launch their own fighters at a Twitch broadcaster who can catch, swat and accidentally defeat themselves in a three-minute show.

**Architecture** — Lyv's room owns identities, a monotonic event clock and outcomes. Small pure rules decide each release. Two orthographic browser views draw the same public state. A protected rehearsal action drives the giant only in simulation.

**Tech stack** — Existing Lyv! JavaScript modules, Node 22+, `node:test`, local Three.js/WebGL 2, 2D fallback, Lyv mixer and existing Playwright setup. No new server or runtime dependency.

**Spec** — [GDD](../../../design/gdd/boss-catch/gdd.md) · [System checks](../../../design/gdd/boss-catch/systems-index.md) · [Balance](../../../design/gdd/boss-catch/balance.md) · [Visual study](../../../design/gdd/boss-catch/arena-board.html).

Status is planned. All examples below describe future assertions. Execute from a disposable copy of **Lyv!**, using simulated chat, temporary records and disconnected outputs. The design worksheet can run immediately. The other commands depend on the preceding implementation steps.

## Global Constraints

- Identifier `boss`. Keep the existing twelve published games and their order. Add Boss, Catch! to the published list only after the readiness gate. No change to other games' routing or stored records.
- 1–99 numbered viewers plus a separate giant. One match per room, one identity per seat, one roster every 15000 ms, 180000 ms total after 2000 ms load-in, final 30000 ms. No turns or manual pacing. Normalize pace to normal for this game.
- 800 ms per accepted action on the room clock. One playing order renews four departures. Lock outcomes at release. Test 5000 ms of broadcast delay plus 3000 ms to decide plus 5000 ms inbound.
- Use plain Twitch text for play. No required panel, direct browser control or special privileges for viewers. Keep the existing player panel read-only. Keep private identifiers, credentials and admin controls off-stream.
- Same public state in 1920 × 1080 and 1080 × 1920. Commands stay at the bottom. No external art fetch, hosted model, new music, live Twitch connection, public upload or release in this scope.
- Follow the local skill routing for implementation and verification. For every task review its diff, capture the stated evidence, and make a separate scoped commit only when authorized. Never stage unrelated work, logs, credentials or generated rehearsal data.

## Review Focus

1. A held moderator message, an old broadcaster message and a lookalike can cross pause or round boundaries. Only the verified current broadcaster can alter guard. Task 5.
2. A 1→99 join surge or 99→1 exit must preserve existing shot weights. A seat can still change loadout without refreshing its slot. Tasks 2 and 4.
3. A player leaves while flying, returns under another internal key and loses in the finale. Preserve their original number, elimination and credit. Tasks 4 and 5.
4. An all-volunteer crowd can still form pairs. An offer expiring at the same timestamp as a fire command cannot be claimed. Task 4.
5. Portrait and landscape can observe different animation frames. A late snapshot, paused frame or restored context must never create a second hit, sound or prize. Tasks 6–8.

## File map and contracts

| Owner | Files relative to Lyv! | Contract |
|---|---|---|
| Combat | `src/games/boss-rules.mjs` | `parseViewer(text)`, `parseBoss(text)`, `impact(locked)`, `makeGuard()`, `requestGuard(guard, order, t)`, `guardAt(guard, t)` |
| Simulation | `src/games/boss-show.mjs` | `open(ctx)`, `arrive(s,p,ctx)`, `park(s,p)`, `order(s,n,cmd)`, `direct(s,cmd)`, `advance(s,now)`. Times in ms. Game events use elapsed match time. |
| Cooperation | `src/games/boss-stunts.mjs` | `offer(s,n)`, `pair(s,loader,flyer)`, `cancel(s,n)`, `reserve(s,roster)`, `land(s,shot)`. Keep this module free of imports from the show. |
| Adapter | `src/games/boss.mjs` and `src/games/room.mjs` | `boss` game descriptor, `project(s)`, `bossBulletin(scene,end,seen)`. Optional boss hook only on this descriptor. |
| Browser | `public/games/boss-layout.js`, `boss-stage.js`, `boss-art.js` and `boss-hud.js` in that folder | `layoutBoss(width,height,boss)`, `planBoss(a,scene)` and `createBoss(root).update({scene,phase,turn})` with `destroy()`. |
| Integration | Existing room, stage, desk, help, player and audio files listed in tasks 5–8 | Test the real public and private adapters with the same simulated receipt stream. |

Use a locked shot record with `id, at, due, n, loader, N, body, launcher, zone, guard, reply, swept, ticket, final, value, reason`. Here `n` identifies the flyer, `loader` is a number or null and `N` is the frozen count. `value` is pre-division power. Keep `Map<number,seat>` and `Map<playerKey,number>` separate. Serialize plain arrays and objects. The public projection exposes only safe numbers, display labels, poses, props, warnings, totals and timed effects. No provider IDs or room return keys.

## Task 1 · Prove the glove reversal

**Create** `src/games/boss-rules.mjs`, `tests/games-boss-rules.test.mjs`. **Covers** SYS-001.

- [ ] Use `node:test` and `node:assert/strict`. Define the fixture and first failing assertions.

```js
const shot = {body:'hook',launcher:'cannon',zone:'high',guard:'catch',
  reply:'cannon',swept:false,ticket:false,loader:null}
assert.equal(impact(shot).value, 1.5)
assert.equal(impact({...shot,reply:'drop'}).value, 0)
assert.equal(impact({...shot,reply:'drop',body:'fuse'}).value, 1.5)
assert.equal(impact({...shot,reply:'drop',ticket:true,loader:9}).value, 0)
assert.equal(impact({...shot,loader:9}).value, 2.5)
```

- [ ] Run `node --test tests/games-boss-rules.test.mjs`. Confirm failure is the absent rules module or mismatched counter.
- [ ] Implement `impact` as a pure table selection returning `{value,reason}`. Apply sweep, positive-only ticket, then paired multiplier and cap. Do not divide by N here. Freeze the shot in the caller.
- [ ] Add all 48 independent expected values from GDD 5D. Cover the ticket/sweep order, paired cap, opening target, exact-size input validation and invalid suffix. Implement both parsers returning typed orders or null. Require a complete command and positive seat integer 1–99.
- [ ] Run the same command. Expect zero failures. Review a hook against two returns using the arena board, with sound off. Record the obvious visual difference the first playable must reproduce.

## Task 2 · Run a complete solo show and a full ledger

**Create** `src/games/boss-show.mjs`, `tests/games-boss-show.test.mjs`. **Consumes** parsers and impact. **Covers** SYS-002.

- [ ] Add a simulated clock fixture that calls the exported functions with room time starting at zero. Construct 1, 20 and 99 named viewers via `arrive` and `order`. Test the first solo hit, including load-in. Validate 1 ms before and exactly at the 5000 ms settlement.

```js
const s = open({now:0})
arrive(s,{key:'1',label:'Vex'},{})
order(s,1,parseViewer('!cannon mid'))
advance(s,4999)
assert.equal(s.bells.mid, 0)
advance(s,5000)
assert.equal(s.bells.mid, 1)
assert.equal(s.seats.get(1).remaining, 3)
```

- [ ] Run `node --test tests/games-boss-show.test.mjs`. Expect the missing show module or failed settlement assertion.
- [ ] Implement waiting, load-in, elapsed time, immutable roster, ordered event processing, launch, contact, resolve, ticket replacement, finale and end from GDD 5–7. Use `s.now` for room time and `s.t` for elapsed show time. `advance` returns null if unchanged or a result for room publication, with `end:'won'` for chat or `end:'lost'` for the giant only once.
- [ ] Test all roster sizes and 1→99→1 with new arrivals first, four-flight depletion, renewal in flight, zero active seats, partial target fill and no damage leakage to a second bell. Use the [worksheet](../../../design/gdd/boss-catch/balance-check.mjs) as an independent upper bound. Its profiles deliberately omit floor bonuses.
- [ ] Add a synthetic simultaneous final settlement and a coarse-clock comparison using the same messages. Assert deep equality of bell progress, credit, locked shots and outcome. A normal long tick must process intermediate events in order.
- [ ] Run `node --test tests/games-boss-show.test.mjs` and `node design/gdd/boss-catch/balance-check.mjs`. Expect all 99 sizes checked, at most 17 resolving and no doubled slot. Review the trace against AC-002.

## Task 3 · Give the giant commitments and readable tells

**Modify** `src/games/boss-rules.mjs`, `src/games/boss-show.mjs`, `tests/games-boss-rules.test.mjs` and `tests/games-boss-show.test.mjs`. **Covers** SYS-003.

- [ ] Add guard boundary tests before implementation. `requestGuard` mutates only the guard state. `guardAt` returns the effective zone and a `mode` of open, catch, bat or stomp, independent return and sweep status.

```js
const g = makeGuard()
requestGuard(g,parseBoss('!catch high'),4000)
assert.equal(guardAt(g,6999).mode,'open')
assert.equal(guardAt(g,7000).mode,'catch')
assert.equal(guardAt(g,22000).mode,'open')
assert.equal(guardAt(g,27000).mode,'catch')
```

- [ ] Run `node --test tests/games-boss-rules.test.mjs tests/games-boss-show.test.mjs`. Expect missing guard functions or a failed transition.
- [ ] Implement hold, latest pending change, same-zone fatigue, sweep warning and cooldown. `direct` validates that the affected bell is live, then calls `requestGuard`. Clear obsolete commitments when a bell rings. Project pending state and decision deadlines. Lock a copy of the effective defence before calling `impact`.
- [ ] Feed the GDD 4 trace with the 2000 ms load-in offset. Expect 1.5 helmet progress for cannon and 0 for drop. Replay changes at launch −1 ms, exactly launch and +1 ms accounting for windup. Add the delayed sling and late-order cases at 0, 2500, 5000 and 8000 ms each way.
- [ ] Repeat the two-file test command. Expect AC-001-3 and AC-003 to pass. Inspect the trace for a standing guard that can permanently block the last bell.

## Task 4 · Settle voluntary launches, rescue and elimination

**Create** `src/games/boss-stunts.mjs` and `tests/games-boss-stunts.test.mjs`. **Modify** `src/games/boss-show.mjs`. **Covers** SYS-004, scoring in SYS-007.

- [ ] Reuse the show fixture pattern with three active seats. Write the all-volunteer case. `offer` and `pair` return a result with `error` only on rejection.

```js
for (const n of [1,2,3]) offer(s,n)
assert.equal(pair(s,2,1).error, undefined)
assert.ok(pair(s,3,1).error)
assert.equal(s.offers.has(2),false)
assert.equal(s.offers.has(3),true)
```

- [ ] Run `node --test tests/games-boss-stunts.test.mjs`. Confirm missing cooperation or consent rejection fails first.
- [ ] Implement one outstanding offer, matching, next-roster reservation, slot suppression only on departure and clean cancellation. Keep the flyer's aim mutable until launch. Move landing credit and safety rules into `land`, called exactly once per settled shot.
- [ ] Test the 20000 ms expiry, opener with a single spring, last-slot self-save, all-pair roster, partner parking, cancellation at release, survival on a friendly block, recovery at 149999 ms and elimination at 150000 ms. Check a withdrawn user leaves no usable offer. Check that a saved zero cannot score or plant another net.
- [ ] Record applied progress before rounding, split it equally after clipping and track source numbers. Test best reversal, actual saves of others and the final strike. Assert `Math.abs(totalCredit - progress) < 1e-9` for 1, 20 and 99.
- [ ] Run `node --test tests/games-boss-stunts.test.mjs tests/games-boss-show.test.mjs`. Expect AC-004 and AC-007-1 green with no change to the solo trace. Review the leave-in-flight ledger.

## Task 5 · Wire authenticated chat and rehearsal

**Create** `src/games/boss.mjs` and `tests/games-boss-room.test.mjs`. **Modify** `src/games/room.mjs`. **Inspect** `src/providers/twitch.mjs`, `src/live-service.mjs`, `src/fishing.mjs` and `server.mjs` at the game routing and protected `/api/games` handlers. Keep provider and server unchanged when existing fields suffice. **Covers** SYS-005.

- [ ] Use `createGameRoom({clock,live:true,registry:{boss},lineup:['boss'],onAccess})` with no file, network or real chat. Increment the fake clock between actions. First prove a valid host command changes guard without allocation. The test helper `send` passes a new provider message ID and `at:clock()` each time.

```js
room.control({action:'start',id:'boss'})
send({provider:'twitch',channelId:'7',authorId:'7',role:'broadcaster',
  name:'Kip',text:'!catch high'})
assert.equal(room.snapshot(true).players,0)
assert.equal(accessRequests.length,0)
assert.equal(room.snapshot(true).scene.boss.guard.pending.mode,'catch')
```

- [ ] Run `node --test tests/games-boss-room.test.mjs`. Expect missing descriptor or absent host handling.
- [ ] Follow `src/games/wagons.mjs` for `realtime:true`, `individual:true`, `keepProgress:true`, `capacity:99`, viewer verbs, interactions, create/join/leave, parse/act, public number, checkout, closed, entryError, member, next, choices, stats, query, view and tick. Map `scoreView` by current internal keys. Store exact impact separately and use rounded thousandths for integer room points. Override `!score` to show actual contribution and public number.
- [ ] Provide `scene.boss` from `project(s)` with match time, seats, safe labels, guard, sweeps, floor, bells, bounded recent events, flights, credits and outcome. Use room labels respecting anonymization. No private IDs. Do not treat applications for access as a join. Reject invalid first attempts before allocation, including `!fire`, `!again` or `!offer` from an unknown viewer.
- [ ] In `room.mjs` extend `claims` for optional `bossVerbs`. In `receive` branch after receipt deduplication and before seat allocation, access or `!join`. In live Boss rooms, accept game input only from Twitch. Keep simulation input in the separate rehearsal room. For this game enforce open phase, message age, provider timestamp since latest resume and no older order per identity. Only authenticated live Twitch, role `broadcaster` and matching nonempty `authorId===channelId` can use the boss verbs. Reserve the broadcaster from all viewer actions, including `!link` and `!password`. Consume invalid host commands silently. Use a separate boss cooldown key and `publish(s,result,null)`. Never check a display name.
- [ ] Handle this game's `!join` renewal on **existing** seats despite the room's ordinary access shortcut. Respect cooldown, elimination, first-time closing at 150 s, stable number for labels and focus, no replacement slot after returning, and no new access for malformed or paused commands. Keep ordinary `!game leave` compatible with fishing routing.
- [ ] Add protected `control({action:'practiceBoss',round,cmd})` only for a non-live, open Boss room with an explicitly supplied exact round. Route to the same parser, cooldown and `direct`. Do not reuse the turn-based host action. Exercise live rejection, missing round, wrong round, quiet boss and a pause at release with delayed messages.
- [ ] Test a full roster plus host, a lookalike, a moderator, shared chat, stale or replayed input, credential requests, leave and rejoin with a changed room key, and a full-seat anonymous output. Run `node --test tests/games-boss-room.test.mjs tests/twitch-desk.test.mjs tests/twitch-youtube.test.mjs`. Expect zero unauthorized transitions, no credential leak and no changed provider behavior.

## Task 6 · Make the stunt visible in two layouts

**Create** `public/games/boss-layout.js`, `public/games/boss-stage.js`, `public/games/boss-art.js`, `public/games/boss-hud.js`, `tests/boss-layout.test.mjs` and `tests/boss-catch-stage.browser.mjs`. **Modify** `public/games/stage.js`, `public/games/production.js` and `public/games/games.css`. **Covers** SYS-006.

- [ ] Use public scenes from the injected registry in Task 5. Test a geometry result with one marker per seat, target and command boxes within the frame and the same shot progress across layouts.

```js
for(const [w,h] of [[1920,1080],[1080,1920]]){
  const frame = layoutBoss(w,h,scene.boss)
  assert.equal(new Set(frame.markers.map(p=>p.n)).size,scene.boss.seats.length)
  assert.ok(frame.markers.every(p=>p.x>=p.r && p.x<=w-p.r && p.y>=p.r && p.y<=h-p.r))
}
```

- [ ] Run `node --test tests/boss-layout.test.mjs`. Confirm the missing layout or invalid bounds test fails.
- [ ] Build a single helmet and one working cannon first. On the same room trace render the caught hook with a tightening line, glove recoil and dent, then the slack-line drop. Use one camera per orientation and visual interpolation only. Run the two-return comprehension trial before multiplying props.
- [ ] Implement all six bays using [the board](../../../design/gdd/boss-catch/arena-board.html) for composition. Use Three.js instancing for repeated tiny bodies, a segmented giant, restrained shadow planes and an independent sharp label layer. Render eight distinct motion cues for loading, cannon, sling, catch, bat, stomp, recovery and save. Fit bow, falling floor pieces and the safety line without hiding names.
- [ ] Register `planBoss` in `production.js`. Convert native positions to `scene.viewport` units like `planWagons` and call `a.actor` for each visible seat. Register `createBoss` with `stage.js`, bypass default commands, implement score, contextual bottom hints and local warnings. Handle reduced motion, restored context, missing WebGL and destroy. Never show both a station marker and flying marker for the same actor.
- [ ] In the disposable copy run `node --test tests/boss-layout.test.mjs` and `node tests/boss-catch-stage.browser.mjs review/boss-catch`. Use the local Playwright resolver from `tests/wagons-stage.browser.mjs`. Capture six views for each of loading, hook, drop, warning, rescue, finale and result. Write a local review HTML with paired images and event timestamps. Assert no hidden actor, clipped cue, duplicate award, leaked private value or console error. Record the actual frame budget. Review screenshots at native resolution and phone width.

## Task 7 · Connect discovery, bot, sound and player detail

**Modify** `public/games/desk.js`, `public/games/panel-desk.js`, `public/games/symbols.js`, `public/games/game-sounds.js`, `public/games/game-tracks.js`, `public/player.js`, `public/player.css`, `public/games-help.html`, `public/guides/games.js`, `public/guides/desk.js`, `src/games/boss.mjs`, `src/games/room.mjs` and `README.md`. **Create** `public/games/cards/boss.webp` using the original finished stage. **Tests** `tests/games-boss-room.test.mjs`, `tests/games-audio.test.mjs`. **Covers** SYS-007.

- [ ] Test a cue and duplicate suppression. Feed the same public snapshot twice and simulate reconnecting after the event.

```js
const seen = new Set()
const first = bossBulletin(scene,null,seen)
assert.ok(first.text.includes('!cannon high hook'))
seen.add(first.id)
assert.equal(bossBulletin(scene,null,seen),null)
```

- [ ] Run `node --test tests/games-boss-room.test.mjs tests/games-audio.test.mjs`. Confirm the new cue test fails before wiring.
- [ ] Register the desk card, search words, rehearsal-only boss controls, separate live help and a working first-order example. Include catch, drop, joint launch, final warning and victory in text instructions. Keep the protected practice command behind the existing game action token. Provide a plain text walkthrough if no bespoke video exists. Do not add a dead media link.
- [ ] Route a short introduction, bell update, last-net warning and result through the existing optional bot, `Lyv! ·` prefix and 20-second room limit. Prefer the newest relevant event. Do not flush obsolete cues late. Keep player detail and full available orders on the linked page with copy-to-chat controls only. Validate samples against the real parser.
- [ ] Register original procedural effects through `game-sounds.js` with distinct impact, net and bell cues. Deduplicate by round and event ID. Use existing local shared-track support for an already bundled cleared track, default music muted for the first trial. Verify the recording and track title match the referenced file. Test independent levels, missing track and one audio output at a time.
- [ ] Repeat the two-file test command. Expect silence when muted, one event per cue, accurate totals and no duplicate message after pause. Review anonymous output and the hero pose used for the card.

## Task 8 · Validate the full rehearsal and enable local selection

**Modify** `src/games/room.mjs`, `tests/games-api.test.mjs`, `tests/games-panel-api.test.mjs`, `tests/games-broadcast.test.mjs`, `tests/games-campaigns.test.mjs`, `tests/games-nameplates.test.mjs` and `tests/walkthroughs.test.mjs` for registration and integration coverage. **Check** `tools/check-setup.mjs`, `tests/standalone.test.mjs` for assumptions about the catalogue. Preserve existing media requirements.

- [ ] Add one failing catalogue assertion and protected API fixtures. Verify `POST /api/games` practice requests with a wrong or absent round fail, correct rehearsal requests succeed, and the same simulated requests in live mode are rejected without a Twitch connection.

```js
assert.deepEqual(publishedGames,[
  'dungeon','climber','farm','village','rift','estate',
  'tower','lastshop','seal','cork','aisle','wagons','boss'
])
```

- [ ] Run `node --test tests/games-api.test.mjs tests/games-panel-api.test.mjs`. Confirm the absent catalogue entry fails. Add `boss` to `games` and append it to `publishedGames` in the isolated build. Review all exact-set assertions. Retain the original twelve in order.
- [ ] Replay solo, 2, 5, 20 and 99 with quiet and active bosses, mass arrivals, all offers, no renewals, an outage with pause/resume, a voluntary exit and a finale wipe. Use the [delay matrix](../../../design/gdd/boss-catch/balance.md), log anonymous action times and compare 3.00 with 2.75 on identical inputs. Confirm no message changes an already locked shot and no impact leaks across matches.
- [ ] Run the following in separate steps. A failed command blocks the readiness claim.

```powershell
npm.cmd test
node tools/check-setup.mjs --require-media
node tests/boss-catch-stage.browser.mjs review/boss-catch
```

- [ ] Expect the full suite to pass, required local assets present, both outputs synchronized and all AC-001 through AC-007 gates evidenced. Record the machine, p95 frame time, event trace, screenshot index and any pre-existing failures. Do not weaken tests for missing assets.
- [ ] Review the three [human trials](../../../design/gdd/boss-catch/pillars.md) separately from automated checks. Until real participants run them, mark comprehension unverified. Compare personal feedback, legibility on mute and the first-flight wait. Fix confusion in the single-bell prototype first.
- [ ] Review the complete diff. Keep all changes local until separately authorized. Do not ship a broken catalogue entry. Exclude SYS-008, publishing, store material and a narrated video from this milestone.

## Execution handoff

I recommend one implementation task at a time with an independent reviewer after each. Authority, slot ownership and rendering share tight contracts, so an early mistaken assumption would otherwise travel through the entire build. The alternative is a single native implementation pass with one final independent review. The first demonstration should always be the glove reversal and the drop side by side.
