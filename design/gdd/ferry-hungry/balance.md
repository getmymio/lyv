# Service rules and tuning

[Game design](gdd.md) · [Verification matrix](systems-index.md) · [Check the arithmetic](balance-check.mjs)

These are proposed defaults for a first playable. All times are relative to the first accepted join. The actual game will use integer milliseconds. The paper check contains no Lyv runtime code.

## Stove and menu

| Recipe | Required pair, either order | Unlock | Special |
| --- | --- | --- | --- |
| Fried rice | egg + rice | Start | Breakfast |
| Egg noodles | egg + noodles | 35 s | Lunch |
| Prawn rice | rice + prawn | 165 s | Last boat |

Each batch represents two portions of one ingredient. The counterpart supplies the other two portions for a pair. A pantry supplies enough for one bowl. The remaining portion goes into the stockpot without further credit. Every delivered dish releases its stove immediately. No automatic repeat cooking.

A pan follows **empty → prep → open or held → committed → empty**. A discarded rush goes straight to empty. A burn adds one scorch, then resets the pan or shutters the cook. One committed match owns both pans until a single arrival event. A stove can never supply two orders at once.

Accept ASCII ingredient words and digits, case insensitive after folding and trimming space. Reject trailing text, unknown recipes, invalid quantities, self-targets and padded values over two digits. `!pass 8` and `!pass 08` target the same cook. `!cook` requires an ingredient. `hold` is an optional last argument to ordinary cook only. Instead of `hold`, a cook or rush can take one garnish argument, `herb`, `chili` or `lime`. `!garnish` with one of those words seasons a preparing, open or covered pan without changing its queued intent. Rush always offers its batch. A covered cook can initiate a pass to an open pan. All orders are one chat message.

## Decisions, timing and stale commands

- **Prep.** Arm one `!finish [ingredient]`, `!pass [number]`, `!pass` or `!pass safe`. Check syntax immediately, resolve against the menu and partners on readiness. Replacing the queued intent does not restart prep. A failed queued action leaves the requested visibility intact. An open pan without a queue can be taken on readiness.
- **Destination.** A targeted pass uses exactly the compatible, available batch requested. `!pass` searches eligible open offers in order of earliest burn, a guest pairing that would tip either participant, oldest ready time, then cyclic stove number following the last matched recipient. Ordinary pans expire at infinity for this comparison. Initialise the cursor at zero. A failed attempt does not advance it. `!pass safe` tries the same search then a pantry finish. A pantry without an explicit ingredient prefers a compatible guest request when the cook has the right garnish and has yet to earn that tip, then the active special, then the first compatible unlocked recipe in table order.
- **Identity.** Label the first batch at each stove A, then B through Z, AA, AB and so on. Never recycle a batch ID during a shift. Start the guard at the previous batch’s actual delivery, cool or burn, never at reservation. When the previous public batch ended within the last 13 seconds and the target is already on a new batch, a bare number is ambiguous. Require the new visible suffix, such as `!pass 08B`. Show the suffix on any such stove. Bind a numbered request queued in prep to its observed target generation immediately. A changed or absent target at readiness cannot substitute another batch. A queued automatic search remains deliberately flexible.
- **Park and return.** Parking cancels any unexecuted intent and closes the offer. Normal prep completes under a lid. The rush fuse still runs, committed flights still land, and parked cooks cannot be targeted. Rejoining restores the original open or held choice unless that batch has settled. Treat a parked carryover as inactive at the next departure. On return its first work adds two places inside the opening window, one before midpoint or zero afterwards. Seat assignment and the existing manifest entry are never duplicated.
- **Ordering.** Lyv serialises received messages. The first valid reservation wins. A later directed pass fails for free. Do not wait to create artificial turns. Simultaneous queued owner actions at one prep boundary follow the ordering below. Suppress duplicate transport IDs and pre-resume traffic in the room. Reject stale directed commands even when syntactically valid. A naked automatic command authorises a choice on current state.
- **Risk.** Accept `!rush` once per cook per sailing only if `now + PREP + FUSE ≤ departure`. Once ready, its burn time is fixed. `!cool` succeeds during rush prep or while an uncommitted rush is ready, clearing its queue and losing the attempt. Failed requests never stop the fuse. No one else can cool your pan.
- **Travel.** Counter block `floor((n−1)/11)` of stable stove n. Even blocks are West, odd blocks East. IDs 01–11 West, 12–22 East, 23–33 West and so on. The board may reflow within each bank. Flight cost is identical in either camera. Breakfast takes 6 s everywhere. Lunch takes 6 s locally, 12 s across. Last boat takes 6 s for a pair both on the galley bank, otherwise 12 s. The galley starts East and swings West 55 s into the last sailing. A pantry takes 14 s in every location.
- **Legal landing.** Price the route at reservation time. Arrival must be no later than either participant’s burn time and the **current** departure. Never silently move a delivery to a different boat. If no legal finish fits, the cook can hold a normal pan for the next sailing. Ordinary prep can span a departure, retaining ownership and ingredients. Refuse a new final-boat prep if even the fastest possible legal dish cannot land. For solo, budget the pantry. For a multiplayer room use the fastest physically possible route from this bank. Explain the cutoff.
- **Feedback.** A rejected order briefly marks that cook’s sign with the cause, such as “08 taken · try !finish”. A failed command does not consume a cooldown, food, box or tip. The room still filters repeated transport events. A valid queued request uses one cooldown at issue and none at resolution. `!me` cannot remove the heat display. Personal scores and hints must also work with bot replies disabled.

## The safe-send calculation

Let **B** be video delay + decision + inbound chat, by default 5 + 3 + 5 = **13 s**. For a suggested move, use the **worst** route that could be active between now and now + B. Let **D** be the earliest applicable departure or burn. The safe time left on the server is `D − now − B − duration`. At zero there is exactly time. Once negative, drop the safe recommendation. Keep the actual countdown. Evaluate real arrivals on the authoritative clock even if a viewer beats this conservative estimate.

| From a ready pan | Decision to outcome including B | Slack with 32 s | Slack with 24 s |
| --- | --- | --- | --- |
| Local | 19 s | 13 s | 5 s |
| Long route | 25 s | 7 s | −1 s |
| Pantry | 27 s | 5 s | −3 s |
| Reject, see rejection, then cool | 26 s | 6 s | −2 s |
| Reject, see rejection, then pantry | 40 s | −8 s | −16 s |

A rescue prompt can be unsafe before the tray itself becomes illegal. Always show which clock is counting down. `!pass safe` gives permission to try the pantry immediately when no partner fits. It does not guarantee delivery. If neither option fits, leave food alone and suggest `!cool` for the endangered owner. Never promise that a partner will still be available.

## Manifest

1. A sailing lasts 110 s. Give every eligible participant two places provisionally. For breakfast, eligibility starts with joining. On later boats include surviving, connected cooks who worked in the last 55 s or hold a pan. Count connected carried batches immediately. Returning parked holders use the re-entry rule above. A cook appearing or returning in the first 20 seconds enters the two-place cohort. Show a provisional target until that window closes.
2. Anyone outside the cohort who first works **after** that window and before the midpoint adds one place. After the midpoint new work helps without increasing demand. A cook appears at most once per manifest. A new identity can join until, but excluding, 280 s. A returning identity can reclaim its place later.
3. At the midpoint only, remove both places of each provisional cook who has done **zero** work this sailing and has no batch in progress. Work means starting prep, committing a dish, delivering either half or burning. A carried batch protects the place until served. Locating, asking for a score or joining never counts as work. Once a cook works or burns, their demand stays, including after leaving or elimination. Releasing demand for quiet cooks never removes an earned meal.
4. `target = max(2, 2 × full cooks + one-place cooks)`. Roster changes are visible on the ferry. A solitary player always needs two actual meals. A late surge of 98 cooks joining a single starter at 21 s and all beginning work before midpoint raises the target to 100. A later surge can help a struggling ferry. Never close early.
5. When an existing connected cook starts working inside the opening window, add them to the opening cohort even if they missed the previous boat. At 20 s freeze the special box budget at `ceil(max(1, opening cohort)/2)` and solo eligibility at exactly one opening cook. Before lock the box stack is provisional. For the first boat, a queued pair can land at 14 s. Later boats may receive a carried pair at 6 s or a pantry at 14 s. Record provisional paired boxes against the opening supply and never revoke them. Hold any pre-lock pantry special as a candidate. At lock, pay the earliest qualifying pantry box and any eligible rush bonus only if the cohort contained exactly one cook and only one cook has worked. A second join at 18 s therefore cancels the provisional solo bonus. A confirmed box stays earned. If a second cook works after a solo lock, disable new pantry bonuses for the remainder of that boat. A paired special is always eligible while boxes remain. No box changes a cook’s personal dish count.
6. `real = completed pantries + 2 × completed pairs`. `served = real + awarded boxes + guest reward`. A boat succeeds when `served ≥ target` **and** `real ≥ 2`. Gold requires success and `served ≥ target + ceil(target/8)`. In solo, display actual meals against the two-meal minimum and show the box beside it. Switch to served and gold at two real meals. In groups keep the passenger tally and show any missing minimum at the hatch. A perfect shift is three successful sailings. Three gold flags is the maximum distinction.

**Guest table.** One extra tip per cook per crossing on a matching dish and personal garnish, including pantry service. Check each cook separately when a pair lands. The first qualifying delivery from each cook adds one fan. At `max(1, ceil(opening cohort / 4))` fans, award `ceil(fan goal / 2)` extra passengers once. The goal freezes at 20 seconds or when earned, whichever comes first. With 1, 20 and 99 starters the goals are 1, 5 and 25 fans for 1, 3 and 13 passengers. This leaves real meals and lunch box stock unchanged.

| Stable starters | Target | Box stock | Gold | One ordinary meal each | Two ordinary meals each |
| --- | --- | --- | --- | --- | --- |
| 1 | 2 | 1 | 3 | 1 | 2 |
| 2 | 4 | 1 | 5 | 2 | 4 |
| 20 | 40 | 10 | 45 | 20 | 40 |
| 99 | 198 | 50 | 223 | 99 | 198 |

**Pressure test.** All 99 cooks have time for two independent meals under the default delay, but no time for a third if they react to every event. One ordinary, reactive pantry cycle takes `13 + 8 + 13 + 14 = 48 s`. Two consume 96 s. Preparing a pantry instruction early is faster. At 99, 49 paired specials plus one pantry feed 148 on their first pass. Twenty-five further pairs add 50 real meals to reach 198. This is a capacity calculation. Human success rates are unknown.

## Settlement order

Advance by due timestamps, even after a long tick. Never skip a departure or award a landing twice.

1. Settle completed deliveries first, ordered by immutable reservation sequence. Credit food, special boxes, tips and receipts to the departing boat. Release both stoves together.
2. Scorch uncommitted expired rushes. End in defeat if every claimed stove is eliminated. Then score any departing boat, retaining its final manifest. On the final departure freeze team result and honours. A manual host stop cancels unsettled work and awards no victory.
3. Open the next sailing, apply timed menu and route changes, then process cohort locks and quiet-seat relief. Boundaries use half-open intervals. A new message at exactly 20 s is late for the lock. One at exactly 55 s is past relief.
4. Complete prep for all simultaneous cooks. Apply queued owner pantry choices first. Resolve queued passes in original queue-receipt order, skipping consumed senders. A queued pantry is protected. Queuing a pass on an open pan also consents to an incoming compatible pass. If two queued passes match, consume both once. Use `hold` when starting prep to keep exclusive control of the destination. A failed queued pass leaves its pan open or held as selected.
5. Process the next room command at this instant. Existing due events always precede this command. Emit a snapshot if a public fact changed or a visible second ticked. An order issued exactly at departure belongs to the next boat, or fails after closing.

**Receipt.** One point per actual dish for its cook. A successful rush handoff earns its own cook two instead of one. A solo-eligible rush pantry special earns two, even after the box is gone. The guest tip stacks with either payment. Each contributor earns at most one rescue per pairing when the other participant’s rush has 0–5 s left at arrival. If both qualify both receive it. No points for idling, discarded food or spare stock. Record distinct partners for both. Award separate shared titles for most tips, most rescues and most different partners, excluding zero totals. List all tied leaders in the results data and rotate compact groups on air. Eliminated cooks keep credit. Team outcome stays separate from titles.

## Tuning sheet

The rules live in `src/games/ferry-hungry-rules.mjs`. Times below are seconds, multiply once by 1000. Fixed values reflect the current contract. Changing one requires new fixtures.

| Name | Default | Review range | Effect when increased |
| --- | --- | --- | --- |
| CAPACITY, BANK_BLOCK | 99, 11 | fixed | Layout and identity contract |
| SAILINGS, LEG | 3, 110 | 3 fixed, 100–135 | More time to recover |
| OPENING, MIDPOINT, RECENT | 20, 55, 55 | 15–25, LEG/2, 45–65 | Longer baseline and activity windows |
| LAST_ENTRY | 280 | 2 × LEG + 45–65 | More time for newcomers |
| NOODLES_AT, PRAWN_AT | 35, 165 | 30–45, LEG + MIDPOINT | Later recipe variety |
| SWING, FORECAST | 55, 24 | LEG/2, 20–32 | More warning before a route change |
| COOLDOWN, PREP | 0.8, 8 | fixed, 6–10 | Slower batching |
| LOCAL, FAR, PANTRY | 6, 12, 14 | 4–8, 10–14, 12–16 | Earlier commitment required |
| VIDEO, TYPE, CHAT | 5, 3, 5 | 0–8, 2–5, 0–8 | More conservative prompts and stale guard |
| FUSE, RESCUE | 32, 5 | 30–42, 3–7 | More heat slack and more saves |
| RUSHES, SCORCH_LIMIT | 1 per boat, 2 per shift | 1–2, 2–3 | More attempts or additional lives |
| FULL, LATE, MIN_REAL | 2, 1, 2 | fixed | Demand and minimum contribution |
| PAIR_MEALS, PANTRY_MEALS, BOX_MEALS | 2, 1, 1 | fixed | Dish accounting |
| BOX_DIVISOR, GOLD_DIVISOR | 2, 8 | 2–4, 6–12 | Fewer boxes or easier gold |
| GUEST_DIVISOR, GUEST_REWARD_DIVISOR | 4, 2 | fixed | Distinct cooks needed and extra passengers awarded |
| TIP, DOUBLE | 1, 2 | 1 fixed, 2–3 | More personal incentive |
| LOCATE, RECEIPT, BOT_GAP | 6, 6, 20 | 5–9, 5–9, Lyv gate | Longer highlights and less chat |

Do not tune the durations independently. Keep `FUSE ≥ VIDEO + TYPE + CHAT + PANTRY + RESCUE` and `LEG ≥ 2 × (2 × (VIDEO + TYPE + CHAT) + PREP + PANTRY)`. At eight seconds each way, a 40-second fuse and 135-second sailing are a possible later preset. The first build uses one normal pace.
