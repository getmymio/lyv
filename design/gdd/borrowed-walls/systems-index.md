# Borrowed Walls · Systems and acceptance

[Player experience](gdd.md) · [Principles](pillars.md) · [Tuning and fixture](balance.md) · [Build sequence](../../../docs/superpowers/plans/2026-12-27-borrowed-walls.md)

All systems are **designed**, pending implementation. The table maps each release condition to its rulebook section, names the experience it supports and gives its upstream dependencies. The checks below describe future tests. A passing paper calculation or study screenshot cannot satisfy a runtime test.

| ID | System | Tier | Needs | Principles | Experience | Controls in rulebook | Plan tasks |
|---|---|---|---|---|---|---|---|
| SYS-01 | Clock and households | T1 | Lyv room | P1 P3 P4 | Expression, fellowship | A | 1, 4 |
| SYS-02 | Scouts and directed threats | T1 | 01 | P3 P4 | Discovery, challenge | A, B | 1, 3 |
| SYS-03 | Trades and shelf space | T1 | 01 | P1 P2 P3 | Fantasy, challenge | C | 2 |
| SYS-04 | Watches and roof carts | T1 | 01–03 | P1 P2 P3 P4 | Challenge, sensation | B–D, F | 2, 3 |
| SYS-05 | Exposure, hospitality and repair | T1 | 01, 03, 04 | P1 P2 P3 P4 | Fellowship, narrative | C–F | 3 |
| SYS-06 | Impact, relief and credit | T1 | 02–05 | P1 P2 P4 | Narrative, fellowship | B–F | 3, 4 |
| SYS-07 | Both feeds, pairing, commands and cues | T1 | 01–06 | P1 P2 P3 P4 | Sensation, expression | A, F and GDD ``12–15 | 4–7 |
| SYS-08 | Additional seasonal dress and local lore | T2 | 07 | P2 P4 | Fantasy, discovery | Separate art review | Deferred |
| SYS-09 | New villages with new routes | T3 | 02, 07 | P3 P4 | Discovery, challenge | After phone tests | Deferred |

## SYS-01 · Keep an address

Turn authenticated joins, departures and the pause-aware clock into an address register. Never reconstruct ownership from a display name. Preserve the first address when Lyv reassigns a room key. The register is the authority for capacity.

- **01a · Automated, room.** Wait 60 seconds before the first join. Elapsed stays zero. A duplicate join, request for help and pairing attempt issue no additional address. Retry the same provider receipt after another message and check the same result.
- **01b · Automated, room.** Park 17 in a full register. A hundredth identity is refused. 17 returns with their goods and clock intact, including after the final horn. A lost 17 cannot return. A new owner is admitted at 304999 ms in a smaller room and refused at 305000 ms.
- **01c · Automated, timeline.** Last accepted action exactly 90000 ms ago counts. One millisecond older times out. Parking across a scout, repeated joins or failed work cannot manipulate that record. Paused time adds zero work, travel and cold.

## SYS-02 · Show the right threat

Turn seed, hit number and the fixed scout count into public target codes. Reveal the need only at the horn. Do not leak the seed or unannounced threats through either feed.

- **02a · Automated, table.** Run nine patterns × 99 counts × five impacts. Each row has unique targets, positive needs, the exact rounded sum, and enough potential equipped guards. Replaying one seed gives identical rows.
- **02b · Automated, timeline.** Check both sides of the 11/12 and 44/45 boundaries. A crowd arriving between scout and horn can help but changes neither code nor need. Empty active set retains pressure one and grants no solo entitlement.
- **02c · Automated, snapshot.** Pattern zero and 20 active houses, second scout at 75000 ms. Both clients see G2 ram and M2 ladders. At 94999 ms no numeric need appears in serialized output. At 95000 ms reveal 8 and 7.

## SYS-03 · Keep a working economy

Transform a recipe and productive time into bounded goods. Use the ledger in rulebook C. Separate possession, reservation and consumption.

- **03a · Automated, timeline.** Empty shelf through 11999 ms of uninterrupted work. One at 12000, two at 36000. Same recipe is a no-op. A recipe switch away and back cannot bypass the same-good interval.
- **03b · Automated, inventory.** The fixture ends with three crafted, one early return, one exchange, three spent, zero left. Hosted excess drains without any new goods replacing it. The second slot works again after repair.
- **03c · Automated, timeline.** Overlap duty, parking and a hosting penalty. Charge their union once. Explicit change on a full shelf preserves both old items until completion. A freed slot prevents the exchange.

## SYS-04 · Give up a roof deliberately

Validate one intent against one announced site. Commit the complete change once or preserve all prior state except transient feedback. Emit a numbered departure and one arrival.

- **04a · Automated, orders.** Quote G2 at 94999, 95000, 117000 and 117001 ms in separate identical gap-three fixtures. Roof accepted only at the middle two times. Missing code, wrong raid, overfilled front or another owner's address changes nothing.
- **04b · Automated, race.** In the [worked encounter](balance.md#g-reproduce-the-second-assault), accept 17 then 19 for one gap at 110000 ms. One roof is gone. Exactly three travelling points reach the gate at 118000 ms. Repeat with reversed order. Only the owner changes.
- **04c · Automated, redirect.** Redirect a stocked watch before cutoff. The old site loses the reservation. The new arrival time moves and no early reward survives. A rejected redirect preserves all three. A same-site brace replaces the old strength. Refuse an equal-power replacement or cross-site strip.
- **04d · Human, stream.** Without coaching, at least four of five new viewers can say that `!strip G2` costs their own roof before anyone sends it.

## SYS-05 · Protect a neighbour

Turn a voluntary loss into a rescue that two people can recognize. Maintain one owner per bed, a finite hosting lock and a separate favour record.

- **05a · Automated, race.** At 137000 ms offer two beds to 17. The first eligible owner alone pays. An active host watch gains no extra defender. The next fresh watch can use exactly one favour. Redirecting does not create another.
- **05b · Automated, timeline.** Exposure at 125000. Self-repair received at 150000 survives. At 150001 the owner needs a bed. A new host at 179999 succeeds and at 180000 fails. A house mid-repair never finishes later after an offer.
- **05c · Automated, room.** Reject exposed duty, eviction, occupied-roof sacrifice, repeat beds, repeat roof sacrifices and multiplayer abbey abuse. A safe guest controls their own watch and repair. Leaving cannot undo a rescue or exposure.
- **05d · Human, room.** Show 20 volunteers an uncovered shortage with at least one bed free. Observe an unprompted offer after a sacrifice. Compare a second run in which 17 mends alone. Ask the host what they gave up and received.

## SYS-06 · End the night once

Resolve each site from arriving commitments. Return held sites, bolts, family outcomes, useful personal contribution and a short account of events. One settlement per run.

- **06a · Automated, settlement.** Three failures on the same hit remove three bolts exactly once. Overcommitment never spills. Sum of personal points equals total allocated strength plus accepted human rescues. No duplicate reward for the guest. A surplus brace earns no decisive claim.
- **06b · Automated, results.** Verify perfect and ordinary wins, unanswered final bell, final breach, all families lost, all sheltered early end, and a mend finishing at 390000 ms. Run the same inputs with fine steps and one jump between commands. Compare normalized ledgers.
- **06c · Automated, replay.** A retry starts at zero with fresh slots, bolts and no old receipts acting on reused addresses. The end bulletin and effects fire at most once even across reconnects and stale snapshots.

## SYS-07 · Make the town understandable

Produce a safe public snapshot, a separate read-only report and paired views. Keep the decision legible with mute, reduced motion, a closed panel and a congested chat.

- **07a · Automated, geometry and browser.** Check every population in both native layouts. At 1, 20 and 99 replay matched frames for risk, journey, impact, shelter, failure and dawn. All addresses visible once at home with at least 36 px digits. Zero label intersections, clipped targets, lost commands or divergent commitments.
- **07b · Automated, privacy and input.** With two paired sessions, verify each sees only its report. No owner inventory, IDs or credentials on OBS or in bot output. Anonymous mode omits real labels. A non-owner cannot control a house. Gameplay POSTs fail. Public replies keep 20 s separation. Cooldowns at 799 and 800 ms are independent per owner.
- **07c · Automated, presentation.** Mute leaves every event legible. Reduced motion keeps cart time and visible destinations. No duplicate audio on a second feed, no missing track request, and no stale timers after pause, context loss or restart. Check microphone-free local fixtures at 0, 5 and 8 s delay each way.
- **07d · Human, recognition.** Test at phone size with sound off per [GDD `13](gdd.md). Include the crowded board. If observers miss a number or cannot identify the next safe action, simplify scenery and improve route or label placement first.

## Stop conditions

Block the first multiplayer rehearsal on any duplicate cost, private data leak, forced sacrifice, impossible solo run, hidden address or divergent results across outputs. A comfortable win or a beautiful screenshot cannot override these conditions. Hold additional art and new maps until people recognize the exchange and voluntarily act on it.
