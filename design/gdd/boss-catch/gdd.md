# Boss, Catch!

**Lyv! game design · revision 1 · 27 December 2026 · Proposed for a first playable**

[Arena study — change crowd and return](arena-board.html) · [Design priorities](pillars.md) · [Numbers](balance.md) · [System tests](systems-index.md) · [Implementation plan](../../../docs/superpowers/plans/2026-12-27-boss-catch.md)

## 1. Overview

**The streamer is a giant prizefighter. You are the ammunition.** Send a grappler into the giant's glove. If the streamer shoots you back, your rope pulls the glove into their own helmet. Their safest move now is to drop you. Next time, come back with a lit fuse.

A live, asymmetric slapstick fight for **1–99 chatters plus the broadcaster**. In three minutes chat must ring three bells attached to the giant. The streamer wins by keeping one silent. One arena, no votes, no turns, no mandatory controller, login page or second screen. Standard Twitch chat drives both sides. The bell count, clock and positions agree across both broadcasts.

Choose this over the museum heist and runaway sandwich. The best joke works with one viewer, has a visible cause and gives the streamer a real reply. See the [three pitches](../../concepts/boss-catch.md) and [research](../../market-research/boss-catch-2026-12-27.md). This document settles rules left open in the pitch. None of the thresholds are measured player preferences.

## 2. Design pillars

1. A solo viewer can pull off the best stunt.
2. The giant can outthink the crowd and be outthought in return.
3. Every viewer can point to their contribution in a muted replay.

[Pillars and rejection tests](pillars.md) define what to cut if any two goals compete.

## 3. Player fantasy

A travelling prizefighter has promised a refund if the audience rings all three bells. The operator has accidentally sold tickets to the stunt crew. Each viewer is a tiny ink acrobat with a paper number. The streamer is a showboat with a dangerously powerful return cannon.

The viewer wants to predict the next defence and tell friends “that was me.” The streamer wants to read what chat is loading, bluff a switch and survive the last absurd bounce. A helper wants their rescue to be as memorable as the final hit.

## 4. Core loop

**Read the glove → choose a body and a route → watch the stunt → exploit the response.** The giant watches the queues, commits one defence and chooses a standing return. One shot can change the floor for everyone. Nobody has to type mid-flight.

### One example, two endings

| Match clock elapsed | What viewers see and do |
|---|---|
| 00:00 | A solo acrobat starts with `!cannon mid`. Their first shot leaves at 1 s, dents the belt and settles at 3 s. |
| 00:04 | Kip sends `!catch high`. The raised mitt locks at 7 s. The return cannon is already selected. |
| 00:09 | Vex sends `!cannon high hook`. The helmet icon, rope and barrel appear over Vex's number. |
| 00:16 | The shot leaves. Snapshot the catch and return. At 17.5 s the glove closes. The cannon fires and the rope pulls taut. At 18 s the helmet takes 1.5. |
| Alternate take | If Kip sent `!return drop` at 10 s it would have locked at 13 s. The hook slips loose for zero. Vex tumbles into the net. A fuse would punish that drop. |
| Next decision | Vex can predict another drop, switch to the exposed boot or set a spring before the finale. Kip can abandon the helmet and guard the boot. |

Times are **receipt times** in the simulation. The [illustration](arena-board.html) uses #17 to make the same reversal easy to find in all three crowds. The board compares outcomes and illustrative progress, separate from the solo timeline.

## 5. Detailed rules

### A. Start and orders

The host opens the room. Until the first valid viewer order, the arena rehearses with empty machinery and no timer. First entry starts a two-second load-in, followed by the 180-second match. If everyone leaves during load-in, return to waiting. Play never waits for more viewers. Allow the broadcaster to set an opening intention in the waiting room and during load-in. Only the latest pending guard, return and sweep carry into play. Start their timers at match time zero. If load-in is abandoned, clear them.

Parse whole trimmed messages, case-insensitively, collapsing internal spaces. Reject unknown tokens, extra words and invalid numbers without a seat, charge or cooldown. Each accepted playing order has the existing 800 ms per-identity cooldown. New orders replace the affected fields immediately. The launched body never changes. A first launcher or body command inherits the same defaults as `!join`, then applies explicit fields as one action.

| Viewer message | Exact effect |
|---|---|
| `!join` | Enter with rubber, cannon and the first open target in mid → low → high order. If all live targets are guarded, choose the first live one. Existing seats keep their loadout and renew. |
| `!cannon high hook` or `!sling low` | Enter or replace launcher and target. Accept high, mid or low and an optional body. Keep the current body if omitted. |
| `!spawn rubber`, `!spawn hook`, `!spawn fuse`, `!spawn spring` | Enter or change body. Keep launcher and target. The new silhouette loads immediately for the next departure. |
| `!again` | Renew a known fighter's orders. A parked fighter can also resume with a new loadout. |
| `!offer`, `!fire 17`, `!cancel` | Volunteer, operate a machine for a willing partner, or withdraw before launch. Require an existing active seat. |
| `!me`, `!score`, `!help`, `!game` | Locate, inspect credit or request guidance. No renewal, new fighter or extra shot. |
| `!game leave` | Exit and retain the seat's state for this match. Use the game prefix to avoid the fishing command. |

A renewal command (`!join`, launcher, body or `!again`) sets **four remaining departures**. Offer, fire, cancel, credential requests and help do not refresh them. Spend one when the shot leaves. Flash the winding key on the last one. If no new order arrives before settlement, park at the station. A renewed order received in flight is already for the next flight. Parked and eliminated players never inflate the next roster.

### B. Continuous launch schedule

- At 0, 15, 30 … 165 seconds freeze a list of active seat numbers. Sort seats that have never launched first, then ascending number within each group. Newcomers immediately occupy their numbered station and begin priming their chosen machine. Their first damaging slot belongs to the next list.
- For index i from zero in a list of size N, release at `boundary + 1000 + floor(12000 × i / N)` ms. No list means no launches. Show an individual countdown. The busiest first wait is under 28 seconds. Test for abandonment. No communal decision or countdown lock occurs. An order received after the list forms can still change its unlaunched shot.
- A seat left or parked at departure forfeits the slot. Leaving cancels unspent reservations for the interval, including on re-entry. Already launched shots settle under their original number and weight. Never create a replacement slot. No double departure on reconnect.
- All six scaffold bays serve both trajectories using a rotating barrel and folding fork. Home bay = `(number − 1) mod 6`, counting left then right down each level. The destination is independent of the bay. A fighter pulls the rope, packs a charge, stretches a pad or winds a net according to the loaded body. The motion previews the exact planned action. Changing orders swaps the prop, never warps the fighter across the arena.
- At release lock body, launcher, effective bell, guard, return, sweep, floor bonus, weight, partner and finale flag. Contact at +1500 ms, score at +2000 ms. Each shot has exactly one scoring event. Move and recoil visually between those times.

### C. The giant

The streamer starts with open hands and a cannon return. A quiet streamer keeps their last order. The public glove, return silhouette and pending movement show what chat is playing against.

| Streamer message | Commitment and risk |
|---|---|
| `!catch high` | Guard one named bell with the mitt. The return decides which fighter can turn the catch into a hit. |
| `!bat mid` | Swat cannons at that bell. Rubber comes back harder and slings pass over the bat. |
| `!stomp` | Defend low only. Flatten direct shots. The raised knee ramps slings into the boot. |
| `!return cannon`, `!return sling`, `!return drop` | Choose how to eject every future catch until changed. Hook, rubber and fuse punish these respectively. |
| `!sweep high` | Stripe one live zone for 15 s. For the next 10 s cannon shots aimed there lose 0.5 before bonuses. Slings clear the sweep. Cooldown 30 s from receipt. |

`!catch`, `!bat` and `!sweep` accept high, mid or low. One guard and one return can be active. They change independently. For each channel the latest valid pending order replaces its predecessor and takes effect at the later of receipt + 3 s or the current commitment's start + 8 s. Initial defaults have no minimum hold. Repeating the active order cancels a pending change without resetting hold or fatigue. Return remains selected between catches.

A covered zone tires after 15 s. It opens for 5 s, then repeats. A same-zone switch keeps the fatigue clock. Moving to a new live zone starts a fresh clock. A rung bell clears its guard, pending guard there and any sweep there, retaining sweep cooldown. Never silently move the giant's guard. Reject sweeps that cannot become active before time expires. The giant can still guard during a sweep. Keep warning and active states distinct.

### D. Impact table

Read the first applicable row. A guard on a different zone, an exhausted limb or open hands uses the open row. Numbers are impact before crowd division. Every positive spring landing also winds a safety net.

| Target state and trajectory | Rubber | Hook | Fuse | Spring |
|---|---:|---:|---:|---:|
| Catch → cannon, either path | 0 | **1.50** | 0 | 0 |
| Catch → sling, either path | **1.50** | 0 | 0 | 0 |
| Catch → drop, either path | 0 | 0 | **1.50** | 0 |
| Bat, cannon | **1.50** | 0 | 0 | 0 |
| Bat, sling | 0.75 | 0.75 | 0.75 | 0.75 |
| Stomp, cannon | 0 | 0 | 0 | 0 |
| Stomp, sling | 1.25 | 1.25 | 1.25 | 1.25 |
| Open, cannon | 1 | 1 | 1 | 0.75 |
| Open, sling | 0.75 | 0.75 | 0.75 | 0.75 |

A reversal can be risky. Rubber banks off a backhand or sling, a hook snags the return cannon, a fuse sticks on a drop and a spring exchanges attack power for insurance. A sweep reduces the matching cannon row to a minimum of zero. **Zero stays zero.** No stage prop or loader can buy through a block.

### E. Consent, support and elimination

1. **Team launch.** An offer displays an open-hand icon for 20 s. Allow one outstanding offer per seat. Repeating it cannot extend it. A player can volunteer again after expiry, cancellation or settlement. Each seat may take part in only one paired launch per roster. A different active viewer sends `!fire 17` to reserve the first unclaimed offer by number. Receipt order breaks ties. Both must be free and have a future common roster before the end. Their next full roster starts at the next boundary. Current slots remain ordinary. A player with their own open offer may load someone else. Only a successful reservation withdraws the loader's own offer. This lets the crew pair up even if everyone volunteers. An offer expires if unmatched. A match consumes it and displays the scheduled time.
2. **Control stays with the flyer.** Either person can cancel before the paired departure. At roster formation require both active with an order remaining. At the earlier slot spend one departure each, suppress the later slot, use the flyer's current orders and show the loader pulling a lanyard. If cancelled or invalid, each retains only their own remaining ordinary slot. Never displace another player's flight. An explicit exit, parking or elimination breaks a pending pair. An expired or cancelled reservation never restores either offer.
3. **One landing.** If positive, a pair gets `min(2.5, 2 × value + 0.25)` before division. Show two impacts within one resolution. A blocked pair tumbles into a padded prop with zero progress, no net consumption and no elimination. The loader never inherits the flyer's body.
4. **Spring rescue.** A spring that applies positive impact ties one net to the active, unprotected fighter with the next scheduled **solo** departure, scanning the remaining roster by time. Skip reserved pairs. If none exists, protect the maker, including solo. One per fighter, no stacking or refresh. Follow the recipient across intervals. Consume automatically on a blocked solo flight, name the maker and recipient. A saved zero still scores zero. A net lasts until consumed or match end.
5. **Fall.** Before 150 s a blocked solo shot without a net bounces into canvas and recovers by the next departure. From 150 s inclusive it permanently eliminates the flyer. Judge by release time. Show their numbered pennant and preserve their contribution. No buyback. A protected shot, closed target or friendly joint launch never costs a life.

### F. Three bells, three possible stage changes

A high shot aims at the helmet, mid at the belt, low at the boot. Each fills from zero to three. When it rings, the broken piece drops into the circus. A closed aim goes to the next live bell in high → mid → low → high order. Show the new arrow before departure. Keep the preferred target until the viewer changes it. The first and second bells each install one floor piece, replacing the previous one.

| Piece | What physically changes | Who benefits |
|---|---|---|
| Helmet bowl | A curved brim catches the sling and whips it upward. | Next positive sling |
| Belt conveyor | The buckle drags a cannon back and snaps it forward. The giant grabs their trousers. | Next positive cannon |
| Boot seesaw | The sole tips under a landing and kicks the next fighter upward. | Next positive shot by either route |

Grant each active seat at the ring one stamped ticket for the new piece. Replacing the floor expires old tickets. Spend the flyer's ticket on the next matching positive release for +0.25 **before** the pair calculation. A loader retains theirs. No bonuses for arriving late or reconnecting. In-flight shots keep the previous calculation. If the target rings before landing, the spent ticket stays spent. When the last bell hangs alone, its weight bends the giant into a final bow and exposes its icon. No silent change to collision or damage.

### G. Finish and credit

At 150 s close first-time entry, light the red safety line and announce permanent falls. Existing non-eliminated seats may return or renew. Losing the last surviving seat in the finale ends the match once launched shots settle. Parked or departed survivors can still return. If nobody is active, keep time running to the deadline. A deliberate room stop cancels without a winner.

The third bell wins immediately for chat, including at exactly 180 s. Otherwise the giant wins on a wipe or the buzzer. Freeze scoring, show the outcome in the ring and hold the result until the host restarts. Preserve one still of the decisive action. No sudden-death vote.

- Personal impact equals actual progress after clipping. Split a paired result equally. Show the loader's assist separately. Sum of personal impact equals sum of bell progress. Do not score joins, messages, attempted damage or repeated bounces.
- Spotlight the last bell's flyer and loader on a win, or the giant's most recent successful block on a hold. If none, show the silent bell with the least progress. Name the biggest landed reversal by applied impact and the most saves of **other** people. Break ties by earliest qualifying event then lowest number. Omit empty awards.
- `!me` points to the number and shows the last result and next action while play is open. `!score` uses the room's active-match lookup. Keep final personal detail in the existing read-only result view. No public credentials or post-game chat claims.

## 6. Formulas and numbers

`single = max(0, table − sweep)`. If positive, add a matching ticket, then apply the pair rule if relevant. Divide by the frozen N. Credit only what actually lands on a live bell. Example at 20 seats, hook against a cannon return earns 1.5/20 = 0.075, or 2.5% of one bell. A pair against the same return hits its cap of 2.5/20 = 0.125. That spends two departures. Two independent correct reads could have earned 0.15, so pairing buys safety at a possible cost.

See [balance worksheet and sensitivity](balance.md). At the initial tuning, a fully accurate 20-person crew using clean hits finishes around 134 seconds in the model. The mixed example reaches 160 seconds. Sweeps, absences, fatigue, tickets, player decisions and eliminations need separate playtests.

## 7. Edge cases and event order

| Situation | Required result |
|---|---|
| Two events at one timestamp | Settle prior launches in release order, then lower flyer number. Apply bells, rewards and retirements. Resolve third bell, wipe, then timeout. If still running, advance timed guard changes and expiries, close entry, form roster, launch due shots, then consume new chat in arrival order. Use half-open intervals. |
| Snapshot or process stall | Advance every due event chronologically. Never invent new damage from animation frames. A final legal launch settles before the deadline by construction. On restore show current poses without replaying old effects. |
| Connection lost | Viewer presence is inferred only from playing orders. Closing chat or the panel does nothing. An explicit exit leaves the match. Four spent departures park a fighter who gives no further orders. A Twitch outage leaves standing orders and the match clock running until the host pauses with Lyv's existing desk. On resume keep pending flights and ignore buffered pre-resume messages. No automatic reconnect attacks. |
| Message age | For live playing orders require a fresh Twitch receipt in this room, with provider timestamp at or after opening or latest resume, no older than 12 seconds at receipt and no more than 2 seconds in the future. Drop timestamps older than that identity's last accepted order. Ties follow receipt order. Source time never schedules gameplay. Rehearsal uses the current round and local simulated time. |
| Invalid or late command | Do nothing on malformed, stale, duplicate, paused or prior-round input. A valid order that misses a departure affects the next available one. Use the same policy for both sides. No retroactive steering. If no departure remains, report that on the personal view. |
| Leaving in flight | Keep a flight record separate from the room player. Apply settlement, including an elimination, to the original seat even if they reconnect. Cancel unlaunched pairs. |
| Seat 100 | Decline without credentials or moving anyone. Each identity holds one stable number per match. Only the next match frees numbers, including departed seats. |
| Quiet or absent boss | No automatic perfect defence. Default open, then fatigue on repeating guards. The host may pause via normal room controls. A pause freezes all simulation clocks, including offers. |
| Incidental commands | Reserve the broadcaster outside the player ledger. Mods, lookalikes and shared-chat visitors cannot operate the giant. A password request or panel poll cannot start a match. |

## 8. Dependencies

Lyv's local authoritative room, Twitch message pipeline, live clock, existing player identity and help system, two browser stages, local Three.js assets and the existing audio controls. No gameplay depends on a tunnel. Optional linked personal pages show detail only. Rehearsal uses the protected desk and simulated identities. See [build order and paths](../../../docs/superpowers/plans/2026-12-27-boss-catch.md).

## 9. Tuning knobs

[Single source of defaults and ranges](balance.md). Keep the same rules for all crew sizes. Change bell strength before adding comeback multipliers. Never scale back earned progress when someone joins. Record the tuning version with every rehearsal trace.

## 10. Systems breakdown

[Eight systems and acceptance tests](systems-index.md) assign ownership, dependencies and scope. The room decides outcomes. The browser may exaggerate a tumble but cannot change the score.

## 11. Progression design

Everything is available from the first message. Skill grows through reading the return, choosing which floor to unlock, protecting a friend and risking the last counter. A late entry gets the same four orders and a permanent matching number, with immediate loading feedback. A new match resets all seat numbers, statuses, nets, equipment, orders, totals and guard settings. No permanent advantage or account grind.

## 12. Player welfare and accessibility

- One screen in either direction. Anchor time and the number of silent bells at the top. Place fill, guard, queued return and sweep countdown by the affected object. Keep bottom hints contextual. Sample opener **`!join` · `!cannon high hook` · `!sling low` · `!me`**. During danger replace a hint with the relevant escape. In the finale show **Last net down · a blocked solo shot is out**.
- Each character has a persistent high-contrast number, distinct body silhouette, winding key and home bay. Show names beside a highlighted action, accepted offer, rescue or locate request. At 99 seats stagger callouts and keep the numbers visible. Never put 99 full nameplates over the targets. Preserve a fighter's identity through a fall. Elide long display names visually and escape them as text.
- Use full shapes, labels and countdowns alongside colour. Provide reduced motion, no full-screen flashes, no camera shake by default and readable feedback with sound off. Keep protected details off the public canvas. Require explicit consent for every paired shot. No paid advantage or penalty for declining.
- Example bot introduction — “Lyv! · Ring the helmet, belt and boot. Try !cannon high hook. Catch their cannon return and the glove punches back.” Use the existing reply limit and aggregate major events. Never send a message per shot. Keep prompt changes and receipts local.

## 13. Acceptance criteria

Pass [all required system checks](systems-index.md), the [three comprehension trials](pillars.md) and the [delay and crowd matrix](balance.md). Compare identical simulated states in both layouts. A diagram is evidence for composition only. No claim of gameplay quality, latency tolerance or frame rate until the playable passes.

## 14. Direction

**Circus screen print in motion.** Deep indigo ink, warm paper, hot pink mitts, teal ropes, brass objectives and halftone spotlights. Keep the giant's asymmetrical grin and bendy elbows readable in silhouette. Use a fixed side-on orthographic 2.5D stage. Brass wheels, cloth rigging and layered scenery have shallow depth. Silhouettes stay clean. In portrait, lift the upper and lower scaffolds apart. Keep the same six bays, target order and flight progress.

**Animate the mistake.** Draw back the fork, buckle the knees, release. The glove closes, the rope tightens, the giant sees it, then the fist hits. On a drop show slack and an embarrassed tumble. Sync a wood clack, twang, taut rope creak and different bell pitches to distinct events. Deduplicate sounds across reconnects. Respect separate music and effects levels. Use existing local cleared audio or original effects. The first playable needs no new soundtrack.

## 15. Technical approach and risks

Use a small deterministic event queue and a lookup table. Keep flight arcs analytic and keyed to a stable release ID. Use a segmented, pose-driven giant and instanced acrobat parts. Fit the same normalized progress to separate paths in each layout. Support a 2D fallback with equivalent information. No free physics solver or client authority.

Targets for the implementation review are 30 fps per 1080 output with both running on the recorded reference PC, frame time p95 ≤33.3 ms per output over a full crowded show and a bounded retained event list. Record hardware and stalls. Instrument the event queue separately. Max 13 airborne and 17 resolving by the [worksheet](balance.md) under current tuning. Never cull a participant to meet budget.

## 16. Originality and provenance

Original circus characters, poses, equipment and rules. The physical comedy and instant readability of stick-figure brawlers inform the direction. Use no ripped sprites, copied stages, branded characters or licensed soundtrack. The arena board is an assisted, hand-specified vector design study. AI assistance is limited to draft rules, review, draft diagrams and rehearsal scaffolding. Require human approval for any final creative asset and disclose AI-assisted work in its asset log and release credits. Keep private chat and voice samples out of generation. Record licences for any final assets before packaging. No model calls during play.

## 17. Scope and milestones

**Scope assumption** — One Lyv gameplay engineer with art and playtest support. Estimates are planning ranges, excluding release, recording and recruitment. Six T1 systems need roughly 12–18 engineering days combined, with the single T2 system and full regression review adding 3–5 days. One T3 experiment group is deferred. No delivery date is committed. Re-estimate after the first silent replay.

1. **Prove the joke.** One helmet, hook, catch, return cannon and drop. Show the same input with two different results, on mute, under delay. Stop if nobody can explain the change.
2. **Prove the fight.** Three bells, full counters, ordered schedule, solo wins, cuts to the safety net, voluntary pairs and authority checks. Run the crowd and timing matrix.
3. **Prove the show.** Both outputs, physical floor changes, personal feedback, sound, readable finish, help and regression checks. No public release inferred.

### Appendix A · What belongs

The [system index](systems-index.md) maps systems to priorities and intended feelings. Keep a goose decoy, magnetic boots and a reversed barrel as later experiments. Each would change an established counter and needs its own silhouette and test. The first version gets its humour from the known causality of the rope, trousers, seesaw, spring net and final bow.

### Appendix B · How rules create moments

The visible return turns a catch into a prediction. A blocked pair consumes two opportunities but keeps both friends safe. A spring player sees the person they saved land the winning shot. When a bell falls, a different route becomes valuable and chat can argue about which bell should fall next.

### Appendix C · Unresolved by design work

Can a first-time spectator read the return at mobile size? Does the first-flight wait lose late joiners? Does solo timing let an attentive host shut down every trick? Use the rehearsal gates in the plan before increasing move count.

### Appendix D · Changes since the pitch

Revision 1 replaces rolling crowd division with reserved slots, caps the single reversal at 1.5, drops overkill at the struck bell, removes random props, and defines a protected team flight. The floor now follows the order of broken bells. Only the long sweep uses the 15-second danger warning. Stomp is a standing low guard. These choices supersede the illustrative [brainstorm](../../concepts/boss-catch.md).
