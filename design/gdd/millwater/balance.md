# Millwater · Economy, orders and example ledger

[Player design](gdd.md) · [System checks](systems-index.md) · [Arithmetic script](balance-check.mjs)

This is the proposed v0.1 rules contract. Times below are elapsed game seconds. Keep rules in integer milliseconds. A value marked fixed is a compatibility or authored content limit. Examples are derived fixtures. Change one parameter at a time and rerun the examples.

## A. Clock, claims and capacity

| Parameter | Default | Tuning range |
|---|---:|---|
| `maxOwners / wardCount / wardCapacity / firstPass` | 99 / 9 / 11 / 10 | fixed |
| `matchSeconds / survey / civicFallback` | 360 / 120 / 90 | 330–420 / 100–140 / 60–100 |
| `previewAt / freezeBeforeEnd / peakBeforeEnd / inspectionGap` | 30 / 120 / 60 / 15 | 20–45 / 105–135 / 45–65 / 12–20 |
| `serviceSeconds / actionMs` | 1 / 800 ms | 1–2 / fixed Lyv clock |
| `maxAgeMs / futureMs` | 12000 / 2000 | 10000–15000 / 1000–3000 |
| `jobSeconds / firstJobSeconds / pendingSlots` | 15 / 10 / 1 | 10–15 / 6–12 / fixed |
| `noticeBuild / noticeMode` | 45 / 30 | minimum seconds of forecast for new deadlines |

**Opening.** Await first accepted join or syntactically complete basic build. The clock starts at that receipt. Use game time, never a message timestamp, to award income and finish construction. A valid build from a new user must pass the same eligibility checks before allocating a seat. A message may perform that join and one order. Unrecognized chat, queries and pairing do not start play. A match has at most 99 distinct owners, including parked seats.

**Stable land.** Public seats 1–90 fill A1–A10, B1–B10 and so on through I10. Seats 91–99 fill A11 to I11. The remaining cell in each ward is public land. Never compact seats. One-owner wards work even when the city has 11 or 21 players. The chamber letter is part of the address in both layouts. A return uses the existing seat. Playback order and any ties use numeric seat, never JS object enumeration or locale sort.

**Census.** A signature is a completed first business. Retain it after a rebuild, silence or parking. An unused `!join` gives no free demand or score. Preview each ward's signed count at the first estimate, then track it until freeze. Freeze `c[w]` and the required track at 240. With no signatures end the session as lost at freeze with `No charter signed`. Persist the signed seat IDs. Post-freeze signatures can supply, upgrade, refit and fund citywide civic works. They cannot buy counted floors, take loans or add demand. Decline new floor orders for those properties, explain the reason and suggest a useful service. Take new owners until 300 exclusive. Returning owners can resume through the finish unless personally eliminated.

**Economic time.** At a boundary first finish previously committed jobs, then apply committed mode changes, collect due loan payments, pay grants, produce bricks, update the census and peak, allocate service, credit dividends, inspect and settle, then try funded queued work. At an exact inspection a new chat message arrives after that inspection. A tick crossing several boundaries must process each once. First receipt and control pause use the room clock. No new jobs or orders after settlement. Host stop gives the room's normal interrupted result without a victory award.

## B. Spending and orders

| Parameter | Default | Range |
|---|---:|---|
| `openCredits / grant / grantEvery / walletCap` | 2 / 1 / 30 s / 8 | 2–3 / 1–2 / 25–35 / 6–12 |
| `dividend / dividendEvery` | 1 / 90 s | 0–1 / 75–100 |
| `buildCost / loftCost / terraceCost` | 2 / 2 / 3 | 1–3 / 2–3 / 2–4 |
| `upgradeCost / fitCost / spanCost / clockCost` | 3 / 3 / 2 / 2 | 2–4 / 2–4 / 1–3 / 1–3 |
| `maxStoreys / output / upgradeMultiplier / siteBonus` | 3 / 3 / 2 / 1 | fixed / 2–4 / 2–3 / 0–1 |
| `brickCap / brickYield / brickDiscount / brickSpanBonus` | 3 / 1 / 1 / 1 | 2–5 / 1–2 / 0–1 / 0–1 |

One wallet per seat. A public action receipt shows the building and next effect. Show the exact wallet, pending cost, due time and options only on the paired panel. For chat-only owners, a roof coin means the next queued work is funded, and an hourglass means the grant is still due. No transfers, sales or income for typing. Grant on each global 30-second boundary strictly after joining and before the end, including while parked. At 90, 180 and 270 award one additional credit per owner if an upper floor there is occupied, their production is assigned to a household or their brick was actually used since the previous dividend. Multiple reasons still give one. Clamp to the wallet cap. An untouched starting plot cannot earn a dividend.

**Queue.** One committed construction job plus one replaceable intention. Validate a proposed next job against the property after the committed job finishes. A valid new order starts immediately if free and affordable. Otherwise retain it without charging. A later valid order replaces only that unpaid intention. Reject nonsense or impossible prerequisites without clearing a valid order. Reject a job if its earliest completion would fall after the match. Show the earliest possible start and any missing funds. Revalidate at start. A civic order that has become redundant expires free. `!cancel` clears only the unpaid intention. A started job always finishes unless the session ends. Equal targets, repeated fits and redundant upgrades cannot queue or debit twice.

| Work | Conditions | On completion |
|---|---|---|
| First build | Any basic type. No prerequisite. | Sign the plot. Mill gives bread, works gives power, depot gives access, kiln makes bricks. |
| Redevelop | A different valid business. | Preserve floors. Reset business upgrade, fitting and mode. Retain old service until handover. Warn before replacing a used output. |
| Floor | Signed plot. Request exactly the next storey. The third needs brick technology. | An unoccupied window joins its local queue until supplied. |
| Upgrade | Signed, once per business incarnation. | Double base output in each supported mode. A kiln doubles brick production too. |
| Fit | Dynamo on a mill after wheel technology. Oven on a kiln. | Add the alternate mode without switching. Newly commissioned mills and kilns unlock their own technology citywide. At civicFallback unlock both anyway. |
| Mode | Supported on current shop, outside the construction queue. | Apply on next service boundary. Keep running until changed. Last valid mode wins. A replacement finishing on the same boundary invalidates an incompatible mode. |
| Tram | Survey open. Own a signed business. | Reserve shares and spend when work starts. Install them when it finishes. Pick own missing ward first, then first remaining letter. |
| Clock | Local required track already built. One per ward, reserve on start. | Add a clock face to the station. Check for spare service after housing. |

Bricks belong to the ward. At grant boundaries ending before settlement, each operating kiln in bricks mode deposits its yield to the local cap. Track producer seat on each unit, oldest used first. A terrace takes one available local brick to reduce cost by one. A tram project with at least two unreserved missing shares at its destination uses a destination brick to lay two for the same cost. No job waits for bricks. A kiln converted to bread stops replenishing this stock. The basic grant always covers a fresh business within two grant periods.

## C. The street calculation

| Parameter | Default | Range |
|---|---:|---|
| `serviceKinds / annexFloor / baseFloors` | 3 / 3 / 1 | fixed |
| `targetExtraPerOwner / peakLoad / clockLoad` | 1 / 1 / 1 | fixed / 0–2 / 1–2 |
| `ownersPerSpan / exportLimit` | 3 / 2 per service per exporting ward | 2–5 / 1–3 |
| `forecast seed` | one room roll, integer 0–2 | fixed domain |

1. A signed business contributes its current service or bricks. Its service output is `output × (upgraded ? upgradeMultiplier : 1)`. Site code is `(lotNumber − 1 + seed) mod 3` in bread, power, access order. The first active matching site in numeric seat order adds siteBonus to that service in this ward. Further matches provide redundancy if it switches. Each ward receives at most one bonus per service. Mark the affinity with a grain sheaf, falls or junction. A mismatched plot remains viable. A civic output has no bonus.
2. In each occupied ward with fewer than three signed plots, the civic site covers up to `3 − signed` missing service kinds at base output. Fill missing kinds in bread, power, access order. A solo kiln supplies none of those three on its own, so suggest `!fit oven` or redevelopment. Give a preview if a new business duplicates a civic function. When a new signature would remove existing support, retain the previous annex for the floor assignments it was serving only, through the next 45 seconds or until replaced. Never stack grace from successive arrivals. After freeze, choose annexes from the businesses of counted addresses only, so late arrivals cannot displace them. A previously empty late ward gets no annexes or free civic exports.
3. Let `c` be the count for that ward. Required spans equal `ceil(c / ownersPerSpan)`, including a return loop for one ward. Recalculate before freeze without erasing paid work. A positive quota is connected once built. A connected ward may share with any other connected ward via the municipal main line. The route passes when every positive quota is complete. Late owners in any ward can sponsor work anywhere. If a late ward has no quota, its hall can send surplus through a one-way ferry to connected wards under the same exportLimit. It has no import claim.
4. Mark the peak service at opening, then announce the exact demand at freeze. In each counted ward use `(seed + wardIndex) mod 3`. From 300 until the end subtract peakLoad from that service, floored at zero. This is a real civic cost. It never turns off a starter floor.
5. Each extra completed storey requests one unit of each service. First serve complete local triples. Keep previously occupied upper floors ahead of new requests, then oldest completion time and seat, with lower storey first on the same property. For requests sharing a completion timestamp, rotate the seat tie origin by one per completed allocation batch that awards a new home. A vacancy may persist. Never oscillate incumbent assignments to animate traffic.
6. Then visit connected wards with waiting homes in letter order, one home per ward per pass. Use local leftovers first. Seek missing inputs from connected surpluses, largest spare first then letter. Respect exportLimit per kind and donor. Reserve the entire triple before debiting any unit. Stop when no further complete triple can be made. Recompute from scratch on a supply, demand or topology change. A successful match assigns each unit to exactly one floor. A ward with a newly built home cannot take exports already sustaining another home if supply and connectivity stay unchanged. To enforce this, pre-reserve still-feasible previous triples before new local allocations. If a source vanishes, release its broken triple and rematch incumbents before new requests.
7. Sum all supplied upper floors plus the frozen starter count `C = sum(c)`. The target is `C + C × targetExtraPerOwner`. Show real values above target. After exports, each built clock consumes local leftovers only when it can light in full. Unlit clocks have no effect on victory.

**Worked scene.** The [20-owner example](gdd.md) uses seed zero. In A, the first three sites match, A4 runs a fitted mill and A8 a fitted kiln. In A, put mills at 1, 4, 7, works at 2, 5, depots at 3, 6, 9 and kilns at 8, 10. In B, use the same setup except for a power house at B8. No upgrades. A1, A2 and A3 already provide each terrain bonus, so neither switch changes the bonus. Every plot has a loft. At 270 seconds, A3, A6 and A10 are the last lofts requesting service, and B has no exportable surplus. The example precedes the additional night load. The 99-owner screen study is a density illustration with sample faults, independent of the arithmetic benchmark.

## D. Consequences, personal credit and debt

| Parameter | Default | Range |
|---|---:|---|
| `marksHome / marksSupply / marksSpan / marksBrick` | 2 / 1 / 2 / 1 | 1–3 / 1–2 / 1–3 / 0–1 |
| `bondFrom / bondUntil / instalment / repaymentTimes` | 90 / 180 / 1 / 210, 270 | fixed for this trial |
| `rescueSeconds / clockHonour` | 45 / 1 | 45–60 / 0–2 |

**City result.** Both inspections must meet the housing target. At departure all required spans must be complete. The failure note names the first missed condition and its actual deficit. If both fail show both. A tram cannot depart early. Award the city win to eligible participants together. Record the highest personal contribution separately. A gold seal is optional and never rescues a lost match.

**Credit.** At each inspection award the plot owner marksHome per occupied upper floor and each actual nonmunicipal unit supplier marksSupply. Each slot is keyed by inspection, receiving address, storey and service. Spend a brick once for marksBrick. Credit span builders at completion for actual new spans. Each different illuminated clock earns its builder clockHonour once at departure. No marks for mode toggles or unused output. Display top housing, supplier and track totals separately. Tie by earliest qualifying contribution then seat. Parked ownership keeps its history. No personal winner is required for the co-op result. Gold requires a city win, the owner's two upper floors occupied at both readings, an upgraded shop at departure and a lit clock in that ward at departure.

**Charter variant.** Default crew mode disables both debt commands. With Charter explicitly selected, an owner with a completed loft, an idle construction slot, no pending project and no previous loan can order `!bond` from 90 inclusive to 180 exclusive. It finances the third floor in place of its normal cost, uses normal construction time and no brick, and carries a public due marker. Collect one credit just before grants at 210 and 270 if available. Record each missed instalment. Show the total due and the 315 deadline. `!settle` after completion voluntarily surrenders the financed floor, clears debt and preserves eligibility. At 315 pay arrears automatically if covered. Otherwise remove that floor. Only two missed instalments and insufficient funds at 315 cause elimination. Freeze the seat as a municipal building, stop personal scoring, keep its existing output and committed public work, cancel unpaid orders. Joining again cannot restore eligibility. No default solely from being away when normal grants can repay it. A player who never borrows cannot be eliminated.

**A gold route for each seed.** On A1, pick the service under the peak symbol. Seed zero suggests a mill, one a power house and two a depot. Both municipal annexes can then cover their own two floors and the clock. Issue the business, loft, tram, terrace, upgrade and clock around 0, 60, 120, 180, 240 and 270. The loft earns dividends. The upgrade withstands the extra night load. With two stable households and all services covered, the clock can consume the third unit. Announcing the peak on arrival avoids punishing an early upgrade chosen without this information. Gold is an optional challenge, not guaranteed by every development path.

## E. Arithmetic review

Run `node design/gdd/millwater/balance-check.mjs` from Lyv. The calculation distributes seats by the real address rule. Give each ward a repeating mill, works, depot mix, two-storey buildings and the maximum relevant demand on its weakest service. Disable every terrain bonus, transfer, brick saving and dividend. Give scarce providers one upgrade each as needed. The table reports the construction target at night.

| Owners | Initial lit | Service upgrades | Lit after | Required spans |
|---:|---:|---:|---:|---:|
| 1 | 2 | 0 | 2 | 1 |
| 5 | 7 | 1 | 10 | 2 |
| 20 | 36 | 4 | 40 | 8 |
| 50 | 90 | 10 | 100 | 20 |
| 99 | 171 | 9 | 198 | 36 |

The earlier pitch evaluated daylight without the one-unit night load. Under the same conservative assumptions the 20-owner opening falls from 38 occupied floors in daylight to 36 at peak. The proposed scenic example deliberately includes terrain bonuses and different capacities. It is a separate case.

A builder can spend two on a business, two on a loft, three on an upgrade and two on a span. With messages sent at 0, 60, 150 and 210 seconds respectively the last job finishes by 235 even under ten seconds of receipt delay. This proves a feasible budget and capacity mix for every opening size. It does not predict real human coordination, late-join fairness, performance or gold completion. Validate those in rehearsal.
