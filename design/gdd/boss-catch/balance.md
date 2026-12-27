# Boss, Catch! · Numbers and checks

Proposed initial values, 27 December 2026. [Player rules](gdd.md) govern behaviour. This sheet owns the numeric defaults. The [worksheet](balance-check.mjs) is independent arithmetic. It imports no Lyv code and measures no player behaviour.

## What changes with crowd size

In each 15-second interval a roster of N active viewers owns N departures. A clean cannon deals 1/N to one bell. The weight stays attached through contact, return and any rescue. Never divide by the current audience at impact. Each new roster divides only its own future power. An empty roster launches nothing. Quitting forfeits a reserved slot. It never strengthens the remaining ones.

The unfair alternative is measurable. Let seats 1 through 99 join just before their respective first shots. Recomputing at each arrival pays 1 + 1/2 + … + 1/99 = **5.177378** full-crew hits in what should be one interval. A locked roster pays at most **1** for clean single shots. Even if everyone predicts a counter, the base power before terrain cannot exceed **1.5**. A paired flight replaces two singles and caps at **2.5** combined.

Use fractional numbers in the room and snap a remaining amount below 1e-9 to zero. Round only for display. Award min(remaining, impact) and discard excess. No splash onto the next bell. At departure a previously rung target redirects before resolving the guard. A flight already in motion can lose its hit to a faster teammate. Mark that landing safe and show the missed opportunity. This keeps the flight path honest.

## How long a show lasts

Run `node design/gdd/boss-catch/balance-check.mjs` from Lyv!. Each row assumes steady attendance, unpaired attackers, immediate focus on the next live bell and settlement two seconds after launch. Repeat the listed sequence across departures in chronological order. Disable terrain, sweeps, eliminations, changing guard, personal expiry and delays for this comparison. The profiles supply their own misses and reversals. A successful time means all bells reached zero remaining in that calculation.

| Viewers | Peak airborne / resolving | All 1 | Repeat 1,1,1,0 | All 0.75 | Repeat 1,1.5,1,0 |
|---:|---:|---:|---:|---:|---:|
| 1 | 1 / 1 | 123.00 s | 153.00 s | 168.00 s | 153.00 s |
| 20 | 3 / 4 | 134.40 s | 178.80 s | 179.40 s | 160.20 s |
| 99 | 13 / 17 | 134.88 s | 179.76 s | 179.88 s | 160.27 s |

The 75% baseline leaves a 99-person direct crew **0.24 seconds** and almost no room for lost flights. One extra miss can decide the show. The mixed crew gains about 19.5 seconds. At low counts the exact order matters. Three clean hits before the first miss can move solo play a whole interval ahead. These are examples, never predicted win rates.

| Bell strength | Mixed solo | Mixed 20 | Mixed 99 |
|---:|---:|---:|---:|
| 2.50 | 138.00 s | 132.60 s | 133.30 s |
| 2.75 | 153.00 s | 145.80 s | 147.09 s |
| **3.00** | **153.00 s** | **160.20 s** | **160.27 s** |
| 3.25 | 153.00 s | 172.80 s | 173.45 s |

Start at 3.00 to put mixed crews into the last half minute. Test 2.75 first if real groups stall. Watch solo separately. Rounding up to the next whole launch can make a small strength change do nothing for a lone player.

## Tuning controls

Ranges are experiment limits. Change one variable at a time, rerun the worksheet where applicable and version the replay fixture. Units of impact below are before division by N. A zero is an intentional block.

| TUNING_KNOB | Start | Trial range | Effect of increasing |
|---|---:|---:|---|
| BELL_STRENGTH | 3 | 2.5–3.25 | Rewards higher accuracy |
| SHOW_MS | 180000 | 165000–195000 in whole intervals | Allows more attempts |
| FINAL_MS | 30000 | 15000–45000 in whole intervals | Makes ring-outs more costly |
| LOAD_IN_MS | 2000 | 1000–5000 | Gives first arrivals more setup time |
| PERIOD_MS | 15000 | 12000–18000 | Fewer attempts. Recalculate duration and roster |
| LEAD_MS | 1000 | 500–1500 | More visible priming before launches |
| FLIGHT_MS | 1500 | 1100–1700 | More concurrent flights |
| SETTLE_MS | 2000 | 1800–2400 | More time to read the return |
| ORDERS | 4 departures | 3–6 | More unattended attacks |
| OFFER_MS | 20000 | 16000–30000 | Easier voluntary pairs |
| WINDUP_MS | 3000 | 2000–5000 | More notice before a change |
| HOLD_MS | 8000 | 6000–12000 | Less last-second switching |
| FATIGUE_MS | 15000 | 12000–18000 | Longer continuous coverage |
| REST_MS | 5000 | 3500–6500 | More time to hit a tired limb |
| SWEEP_WARNING_MS | 15000 | 15000–20000 | More time for delayed orders |
| SWEEP_ACTIVE_MS | 10000 | 6500–12000 | More shots affected |
| SWEEP_COOLDOWN_MS | 30000 | 27000–45000 | Fewer sweeps |
| SWEEP_LOSS | 0.5 | 0.25–0.5 | Greater cannon penalty |
| DIRECT | 1 | fixed reference | Defines a full clean shot |
| ARC | 0.75 | 0.65–0.85 | Stronger safe route and open spring |
| REVERSAL | 1.5 | 1.25–1.75 | More value for reading the giant |
| RAMP | 1.25 | 1–1.5 | Stronger sling against stomp |
| PAIR_EXTRA | 0.25 | 0.1–0.5 | More value for loading a partner |
| PAIR_CAP | 2.5 | 2.25–2.75 | Raises maximum joint impact |
| PROP_EXTRA | 0.25 | 0.1–0.4 | Speeds the finish after a bell |
| LIVE_MAX_AGE_MS | 12000 | fixed for first trial | Rejects delayed moderation releases past this age |
| FUTURE_SKEW_MS | 2000 | fixed for first trial | Tolerates a small provider clock difference |

Fixed contracts include three targets, six machines, 1–99 seats, one streamer, one unused net per person, one sweep at a time, the existing 800 ms action throttle and Twitch identity rules. Use `span = period − lead − settle`. Require positive span, flight < settle, sweep cooldown ≥ warning + active and final ≤ show. At defaults the last 99-person launch is at +12878 ms and settles at +14878 ms. Default danger notice covers 5 seconds outbound, 3 to decide and 5 inbound with 2 to spare. A late order always targets the next legal departure.

## Ownership and version

| Owner | Tuning and fixed checks |
|---|---|
| SYS-001 | DIRECT, ARC, REVERSAL, RAMP, SWEEP_LOSS, PAIR_EXTRA, PAIR_CAP and PROP_EXTRA |
| SYS-002 | BELL_STRENGTH, SHOW_MS, LOAD_IN_MS, PERIOD_MS, LEAD_MS, FLIGHT_MS, SETTLE_MS and ORDERS |
| SYS-003 | WINDUP_MS, HOLD_MS, FATIGUE_MS, REST_MS and all three SWEEP time settings |
| SYS-004 | OFFER_MS, FINAL_MS, NET_LIMIT = 1 per recipient and PAIR_SIZE = 2 |
| SYS-005 | LIVE_MAX_AGE_MS, FUTURE_SKEW_MS, ACTION_MS = 800, MAX_SEATS = 99 and MIN_SEATS = 1 |
| SYS-006 | BAYS = 6, BELLS = 3, FRAME_P95_MS = 33.3, DISPLAY_WIDE = 1920 × 1080 and DISPLAY_TALL = 1080 × 1920 |
| SYS-007 | BOT_GAP_MS = 20000, inherited from the room |

Revision 1 · 27 December 2026. Fix the roster denominator and cap reversals. Recheck bell strength at the first full rehearsal. The worksheet predicts that reducing it to 2.75 brings the 20-person mixed trace forward by 14.4 seconds.

## What to measure next

1. Replay identical messages at 0, 2.5, 5 and 8 seconds each way. Confirm only departures after receipt can change. At 8 seconds ask whether a standing sling still feels useful. Log arrival, slot, locked decision, applied amount and save source with round-local numbers.
2. Use solo, 2, 5, 20 and 99 viewers against a quiet guard, an alternating host and a host who watches the loading bays. Include the 1→99 burst, 99→1 exodus, a support-heavy crew, everyone offering at once, no renewals, a late reconnect and a finale wipe.
3. Compare 3.00 against 2.75 on identical inputs. Report wins by crew size, 10th/median/90th finish time, wasted impact, missed commands, intervals parked and time from each join to first useful effect. Separate human trials from scripted traces. Never pool all sizes into a single win rate.
4. Initial playtest alarms include a competent solo player unable to win against a quiet host, a single repeated order beating all guard changes, over 10% of eligible departures wasted at closed targets, or a typical informed match ending before 120 seconds. Investigate mechanics before adjusting strength. Require fresh tests when changing timing.
