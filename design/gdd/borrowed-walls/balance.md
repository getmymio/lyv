# Borrowed Walls · Siege rulebook

[Design](gdd.md) · [Checks by system](systems-index.md) · [Arithmetic study](balance-check.mjs)

**[ASSUMPTION]** v0.1 starting rules for rehearsal. Only the room size, common screen, chat input and approximate delay come from the brief. A limit marked fixed defines this release's contract. Times below use the running match clock, expressed in seconds for readability. The implementation stores integer milliseconds. Keep the values together in `RULES` in `src/games/borrowed-walls-rules.mjs`, with the attack patterns in `CARDS`. Timings derived from these values stay derived.

## A. The clock and the register

| Controls | Default | Trial range and effect |
|---|---|---|
| `maxSeats`, `streetSize` | 99, 11 | Fixed. Nine streets, one identity per address. |
| `activeMs` | 90000 | 75000–105000. Longer keeps intermittent players in the difficulty count. |
| `firstHitMs`, `intervalMs` | 55000, 70000 | 55000–65000, 65000–80000. More time for opening and recovery. Keep the fifth hit plus cold at or below 390 s in this mode. |
| `scoutMs`, `hornMs` | 50000, 30000 | 48000–55000, 28000–35000. More warning. Keep scout before horn and after previous impact. |
| `travelMs` | 8000 | 6000–9000. Longer closes dispatch sooner. |
| `videoMs`, `chatMs` | 5000 each | Stress at 0, 5000 and 8000 each. These are display allowances. Never backdate an order. |
| `actionMs`, `maxAgeMs`, `futureMs`, `bulletinMs` | 800, 12000, 2000, 20000 | Existing Lyv per-person cooldown, live message age, future skew and channel reply interval. Reuse existing authorities. |

**Entry.** Empty room waits. First explicit `!join` starts time at zero. Allocate monotonically from 01 to 99 in first-join order, including parked or lost seats. A new identity cannot enter from the final horn at 305 s. An existing living identity can return until results. No auto-join from unrelated chat, commands, help or pairing. Recent dispatches survive a reconnect. A repeat join locates the house without refreshing activity or creating goods.

**Pressure.** At each scout take the distinct living households whose first join or most recent accepted, state-changing work, deployment, hosting or repair order is at most 90 s old. Freeze their number and the list of target codes for that assault. Queries, failed commands, automatic production, pairing, repeats, passive connections and reconnects never refresh activity. Use a floor of one for attack size even when nobody responds. Keep the real active set separately for solo eligibility. Later arrivals can help. When a raid arrives after the first scout, let the first siege stay small. Show the newcomers producing for the next one. No recomputation at the horn.

**Leaving.** Park the house on `!leave`. Pause its work clock. Its most recent real activity still ages out normally. Parking just before the scout and returning cannot shrink an assault. Resolve already issued commitments, cold, hospitality and repairs. A lost seat never reopens. A connected idle owner retains normal production. No disconnect can save a family from exposure or cancel a brace. Parked live families count in the survival tally. Stop resets the match. Restart clears seats, stamps, favour and timers. Pause freezes match time and rejects new orders. Only fresh post-resume commands can act.

## B. Five attacks

| Attack | Scout | Horn | Send by on the picture | Last server receipt | Impact | Priority order in pattern 0 |
|---|---|---|---|---|---|---|
| 1 | 0:05 | 0:25 | 0:37 | 0:47 | 0:55 | G stakes · B chain · M bread |
| 2 | 1:15 | 1:35 | 1:47 | 1:57 | 2:05 | G chain · M stakes · B bread |
| 3 | 2:25 | 2:45 | 2:57 | 3:07 | 3:15 | M bread · B stakes · G chain |
| 4 | 3:35 | 3:55 | 4:07 | 4:17 | 4:25 | B chain · G bread · M stakes |
| 5 | 4:45 | 5:05 | 5:17 | 5:27 | 5:35 | B stakes · M chain · G bread |

`G` gate, `M` mill, `B` bridge. Add the assault number to get the immutable target. Chains catch rams, stakes stop ladders, bread keeps the listening watch fed against sappers. One target per site. Pick the first k entries of a row, in that order. For repeat play rotate the site alphabet `[G,M,B]` forward by `seed % 3` and the goods alphabet `[chain,stakes,bread]` by `floor(seed / 3) % 3`. Use one non-negative integer seed for the whole siege. Nine combinations. Seed zero is the teaching fixture. Opening, turn of attack and final crisis remain recognizable. Reveal only the current row. Keep site positions fixed.

| Controls | Default | Trial range and effect |
|---|---|---|
| `frontBreaks` | 12, 45 | 10–16 and 40–55. More fronts demand more coordination. |
| `pressurePct` | 60, 75, 90, 100, 110 | ±5 percentage points per row, monotone. Rerun feasibility for every population. |
| `soloNeeds` | 1, 2, 2, 2, 2 | Fixed at one introductory guard then a prepared watch. |
| `bolts` | 3 | 2–4. More failed sites can be absorbed. |

With frozen count N, `k = 1 + (N >= 12) + (N >= 45)`. Total demand P is `ceil(N × pressurePct[i] / 100)`, except solo uses `soloNeeds[i]`. Each target takes `floor(P / k)`, then give one more to each of the first `P mod k`. Display commitments before the horn as counts alongside a question mark. Reveal exact needs at the horn. Only allocated strength can hold a site. Surplus never crosses to another site.

| N | 1 | 2 | 3 | 4 | 5 | Fewest fully equipped guards to hold all of 5 |
|---:|---|---|---|---|---|---:|
| 1 | 1 | 2 | 2 | 2 | 2 | 1 |
| 2 | 2 | 2 | 2 | 2 | 3 | 2 |
| 11 | 7 | 9 | 10 | 11 | 13 | 7 |
| 12 | 4+4 | 5+4 | 6+5 | 6+6 | 7+7 | 8 |
| 20 | 6+6 | 8+7 | 9+9 | 10+10 | 11+11 | 12 |
| 44 | 14+13 | 17+16 | 20+20 | 22+22 | 25+24 | 25 |
| 45 | 9+9+9 | 12+11+11 | 14+14+13 | 15+15+15 | 17+17+16 | 26 |
| 99 | 20+20+20 | 25+25+25 | 30+30+30 | 33+33+33 | 37+36+36 | 55 |

The last column sums `ceil(need / 2)` **at each site**. At 20, twelve equipped players split 6 and 6 hold both positions. A 7 and 5 split leaves one short. Tell a guard to redirect. At 99, 55 equipped guards suffice only with the right allocation. With 59 responders there are four spares. At two, the final requires one supply between two ordinary volunteers or a single brace. The estimates describe available strength, never the probability of winning.

## C. Work, goods and debts

| Controls | Default | Trial range and effect |
|---|---|---|
| `firstCraftMs`, `cycleMs` | 12000, 24000 | 10000–14000 and 20000–30000. Affects responsiveness to a new threat and repeat output. |
| `capacity`, `guestSlots` | 2, 1 | Fixed for the first playable version. |
| `guard`, `supply`, `brace`, `favour` | 1, 1, 3, 1 | Fixed. The sacrifice solves a shortage that one equipped guard cannot. |
| `hostPauseMs` | 24000 | 18000–30000. Longer makes the host's next counter harder to prepare. |
| `coldMs`, `mendMs`, `housedMendMs` | 55000, 30000, 18000 | 50000–55000, 25000–35000, 15000–20000. Maintain at least ten seconds of solo decision time after both delays. |

| Resource | Source and limit | Use and expiry |
|---|---|---|
| Chain, stakes, bread | One trade per household, two shared shelf spaces. An early watch can return a spent supply. | Use one matching item per watch only if it contributes. Explicit recipe change can replace the oldest item upon completion. |
| Roof | One intact house. One right to strip it per match. | A cart permanently spends the right. Repair restores workshop and hosting rights. |
| Bed | One successful offer per owner. One guest at a time. | Temporarily reduces shelf capacity by one. Repair releases the slot. A used offer stays spent. |
| Favour | One from an accepted neighbour. | Automatic on host's next eligible new watch, then expires even if surplus. No stock item. |
| Bolts | Three on the keep door for the town. | Break one for each failed site, never below zero. Cannot be restored. |

All resources reset each match. No markets, paid power, crafting clicks, item transfers or permanent progression.

**Production.** A trade change requires a present, living owner at home with an intact roof and no dispatch. It may select a recipe during a hosting pause, with progress waiting until the pause ends. Reject changes during the final rescue. Assign the least represented trade among living present owners, breaking ties chain, stakes, bread. Start empty. Track a personal work clock that advances only when present, roof intact, off watch, outside the hosting pause and able to craft. First item after 12 s of work. Repeat every 24 s. A different recipe abandons progress and sets completion at the later of work time + 12 s and the last time **that recipe** completed + 24 s. An identical order changes nothing. A full shelf waits unless a genuine recipe change arms a single replacement. Hold both old items until completion. If space has opened, use it first. Stop automatic replacement after that item. With two items and one bed occupied, block all replacement until stock drains to capacity. Existing goods remain usable. Hosting pauses production in elapsed match time, concurrent with duty. The guest's own shop stays closed until repair.

**Example inventory ledger.** Work seconds 12 and 36 produce two loaves. At 36 change to chains. At 48 one loaf becomes a chain. An early ram watch uses the chain and returns it. Accept a guest. Both items remain on a one-slot shelf. An early sapper watch spends bread and has no room for a refund. A later ram watch uses the remaining chain. Three crafted plus one replacement reward minus one exchanged and three spent equals zero. No coin or negative balance.

## D. Reservation and impact

**Watch.** A living, present household with its own roof or a safe bed can send one watch from scout through the inclusive receipt cutoff. A family cannot send a watch while repairing or hauling. Reserve the guard, at most one matching item and any eligible favour. The item stays on the shelf until resolution. The workshop pauses immediately. The journey takes eight seconds. Show committed strength including travellers, with the travelling portion hatched. Arrival changes rendering only. Before the horn accept commitments even if they might be surplus. From the horn reject new watches to a filled approach. An existing guard can redirect once per accepted command to another legal target, even after arriving. Requote from the same inventory, release the old promise and restart travel atomically. Redirecting forfeits the early refund. Duplicate orders do nothing. Preserve the original watch start for favour eligibility.

**Strip.** From the horn through cutoff, only the owner of an intact, unoccupied, never-stripped home can commit its beams. From home or a watch on that same site only. Subtract every other reservation, even a travelling one, from the target. If the result is below `min(brace, need)`, reject. For a new volunteer at home looking at an eight-point site with two missing, show “Two short · send chain or two guards”. Also reject if replacing the same owner's watch would add no strength. Validate everything before changing the previous order. On success irrevocably exchange the watch for the cart, release its item, lose its early reward, close the shop and start travel. A favour attached to an exchanged watch expires. The exposed clock **starts on impact**. The cart contributes three, capped to site need. No refund, redirection or other player's roof.

**Resolve.** Apply arriving braces first, then the base point of every guard, then eligible favours, then matching goods. Within each layer use ascending latest dispatch time and the server's receipt sequence for ties. Stop at need. Unused goods remain. Refund exactly one spent matching item for an unredirected watch first received strictly before the horn if there is room after spending. Reservations alone award nothing. Release watches together. Each failed site costs one bolt. Resolve every site before assessing the result. New exposure applies even if the approach failed.

**Scoring.** Town score is the count of held sites. Always pair it with sites attempted and families alive out of admitted. Individual credit is allocated defence plus one for taking in another household. Record a favour on its host's deployment with the guest named as helper. No second point to the helper. Chronicle every accepted rescue, including those after the final assault. Highlight a brace as decisive only when removing its strength from the **uncapped** site total turns a hold into a failure. If several qualify, name the lowest house number first and show all stamps at the site. Never diagnose a loss by naming a player.

## E. The cold and the last bell

- From departure to impact the sender is committed to the cart, with no hosting, crafting or mending. At impact, set each exposed owner's expiry to impact + 55 s. Suppress deployments until shelter or repair. Otherwise a guard could disappear at H−15, three seconds **after** the safe dispatch signal for the next hit.
- `!mend` starts an uninterrupted self-repair if off duty. Exposed needs 30 s and must be able to finish by expiry. Housed needs 18 s. No crafting or duty while repairing. No goods required. A late attempt with insufficient time leaves the family eligible for a bed and tells them to ask for shelter.
- `!host 17` requires a living present sender with a roof, an unused offer and a different, living, exposed target. The target may be mending or parked. First valid offer wins atomically, even if the host is guarding. Close exposure, add the second lamp, reserve one slot and start the host pause. If repair has begun, its end becomes the earlier of the existing end and now + 18 s. A guest may remain until dawn or repair. A repaired house frees the bed without revoking favour. No eviction. A watch already under way gains nothing from a new guest. The next fresh watch gets the favour even if the guest has rebuilt.
- `!host self` uses one abbey bed for the match, only for a donor who was the sole active household at that assault's scout. Same guest benefits, no player-host cost, points or favour. If a neighbour got there first the bed remains unused.
- At expiry, a family still exposed shutters permanently and loses its remaining goods. Nobody can re-enter under that account this siege. Protected houses never lose a family due to a failed site. Empty register before play waits. Zero living households after play begins loses.
- Zero bolts loses. The final assault must receive at least one point of actual defence anywhere or the relief column passes the silent town. Show **Answer the final bell** from the last scout. If a bolt remains and someone answered, stop attacks. Allow only shelter, repair, return and queries. As soon as every survivor is safe, resolve the win. Otherwise go to the last expiry, at most 6:30. A hosted family is safe even if repair is unfinished. Perfect means all three bolts and every admitted family survived. Solo mastery adds an unspent roof.

## F. Ordering and delay

Server admission order breaks ties. Advance scheduled events **through** the receipt time before parsing the next command. Process each timestamp in order, including after a long frame. Complete crafts, arrivals and repairs first. Expire cold next. Process scouts, horns, then simultaneous impacts and terminal checks. Accept new input last. The receipt cutoff is a comparison, never a timer that closes early. A watch received exactly at the horn gets no refund. A cart at 117000 ms arrives at 125000 ms before the ram. One millisecond later it cannot depart. A repair finishing at 390000 ms wins the tie. A new bed offered exactly at expiry is too late.

| Viewer decision | Arithmetic with 5 s each way | Remaining |
|---|---|---:|
| Read horn, then send | 30 − 5 − 5 − 8 | 12 s |
| See scout, start fresh available recipe, see item, dispatch | 50 − 2 × (5 + 5) − 12 − 8 | 10 s across both choices |
| Start self-repair | 55 − 5 − 5 − 30 | 15 s |
| Open a bed | 55 − 5 − 5 | Just under 45 s |

The workshop example assumes available work time. A host pause, same-recipe cooldown, ongoing repair or parked house can change it. Show the real finish estimate. On the feed, show the conservative send marker at H−18, distinguish it from impact and remove destructive suggestions after it. An order that still arrives in time remains legal. No backdating by chat timestamp.

## G. Reproduce the second assault

Use server receipt times for a deterministic 20-person fixture with pattern zero. These are synthetic participants and their orders. The timing allowances apply to what a viewer sees and sends before these receipts.

| Seconds | Input | Checkpoint |
|---|---|---|
| 0–3.8 | Join 01 through 20 in order, 200 ms apart. | All are in the scout count. Starting roles cycle chain, stakes, bread. |
| 6 | 01, 04, 08, 11 and 17 send `!make bread`. | Five recipe changes before their first products. 08 and 17 are now bakers. |
| 21 | 02, 05, 14 send `!watch G1`. 07, 10, 13 send `!watch B1`. | Three equipped households hold each 6-point site on the first strike. All bolts remain. |
| 75 | Second scout. | The 20 addresses are still active. |
| 96 | 01–05 guard G2. 06–12 guard M2. | No gate guard has chain and no mill guard has stakes. At 104 all twelve arrive. |
| 105–137 | Follow [the broadcast sequence](gdd.md#4-a-minute-worth-streaming). | 17 is at home with bread, the mill releases 08 on impact and the bed is free. |
| 150 | 08 sends `!watch M3` while the workshop is still paused. | Stored bread can leave. The next watch includes 17's favour. If the mill needs all three points, the early loaf comes back only if there is space. |

## H. Compare the outcomes

| With one bolt left and no reinforcements | Ordinary response | Sacrifice | If two bolts remain |
|---|---|---|---|
| Solo M3 0/2 after two breaches, wrong supply with 20 s on screen | A bare watch leaves one short. A new craft will miss. | A brace covers two. Repair or ask the abbey. | Deliberately lose a bolt to preserve the roof. |
| Twenty G5 8/11, M5 11/11 under a site rotation | A stocked guard reaches ten. | Three beams hold the last site. | Preserve a bed for another family. |
| Ninety-nine B5 34/37, M5 36/36, G5 36/36 | A stocked guard reaches 36. | The bridge holds. | Keep the last workshop alive or save a bolt. |

Run `node design/gdd/borrowed-walls/balance-check.mjs` from the Lyv root. It checks arithmetic, sample ledgers and illustrative deadlines. It cannot establish whether real viewers will understand the offer, volunteer to take someone in, coordinate quickly enough or find the match fun.
