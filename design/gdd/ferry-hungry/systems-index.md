# Ferry Hungry • system register

[Design](gdd.md) · [Tuning sheet](balance.md#tuning-sheet) · [Build sequence](../../../docs/superpowers/plans/2026-12-27-ferry-hungry.md)

The register covers nine core systems. The guest request spans cooking, matching, rewards and both broadcasts. See `tests/games-ferry-hungry-guests.test.mjs` for the dedicated rule checks. IDs below abbreviate SYS-001 to SYS-009.

| ID | Responsibility and boundary | Input → observable output | Depends on | Pillars | Experience (MDA) | Knobs in rules |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Identity and seating, T1 | Join, park, return → stable stove and pier | Room identity | P1, P3 | Fellowship, Expression | CAPACITY, BANK_BLOCK, LAST_ENTRY |
| 02 | Galley schedule, T1 | Elapsed time → sailing, route changes and warnings | 01 | P3, P4 | Discovery, Challenge | LEG, SAILINGS, SWING, FORECAST |
| 03 | Cooking and pantry, T1 | Prep and finish → ready or delivered dish | 01, 02 | P1, P2, P4 | Submission, Challenge | PREP, PANTRY, NOODLES_AT, PRAWN_AT |
| 04 | Matching and flight, T1 | Offers and passes → locked reservations and arrivals | 02, 03 | P2, P3, P4 | Fellowship, Sensation | LOCAL, FAR, VIDEO, TYPE, CHAT |
| 05 | Heat and apron, T1 | Rush or cool → warning, save or shutter | 03, 04 | P1, P2, P3 | Challenge, Narrative | FUSE, RESCUE, RUSHES, SCORCH_LIMIT |
| 06 | Manifest and honours, T1 | Attendance and deliveries → passenger ledger and result | 01–05 | P2, P4 | Fellowship, Expression | OPENING, MIDPOINT, RECENT, FULL, LATE, MIN_REAL, meal counts, divisors and tips |
| 07 | Room and chat, T1 | Typed order → legal move, safe feedback and paused clock | 01–06 | P1, P3 | Fellowship, Challenge | COOLDOWN, BOT_GAP, LOCATE |
| 08 | Both broadcasts, T1 | Public scene → every visible stove, route and result | 07 | P1–P4 | Sensation, Fantasy | CAPACITY, BANK_BLOCK, LOCATE, RECEIPT |
| 09 | Host and personal views, T1 | Host commands or paired viewer → rehearsal, private detail, restart | 07, 08 | P1, P3 | Expression, Discovery | COOLDOWN, LOCATE, LAST_ENTRY |

Event order belongs to the [service rules](balance.md#settlement-order). The table describes development dependencies. An arrival emits facts for the scoring system. It never reads a frame, tooltip or chatbot acknowledgement.

## Acceptance matrix

IDs use system number followed by check number. **Auto** identifies unit, integration or browser checks. **Human** requires observation with participants. Simulated chat does not establish live results.

| ID | Method and evidence | Given, when, expected |
| --- | --- | --- |
| 01.1 | Auto · seats | Given 99 distinct identities, join a 100th. Keep all 99 numbers and reject overflow. |
| 01.2 | Auto · return snapshot | Park 12 with one scorch, then rejoin with the same identity and a new room key. Restore stove 12 with one scorch. |
| 01.3 | Auto · public view | Given a fresh user at LAST_ENTRY, refuse entry. Permit a previously parked surviving cook to reclaim the same number. |
| 02.1 | Auto · clock | Wait before joining. Start at zero on the first join and show the warning at LEG − FORECAST. |
| 02.2 | Auto · quote | For 17 and 08, quote LOCAL before the bridge lifts and FAR afterwards. An existing reservation retains its due time. |
| 02.3 | Auto · replay | Cross every scheduled boundary in a single advance and then in small increments. Compare serialised outcomes and receipts. |
| 03.1 | Auto · pan | Start rice before prawn unlock. Reject prawn as a finish. A legal queued egg finish arrives after PREP + PANTRY. |
| 03.2 | Auto · intent | Queue a pass then a pantry finish during prep. At readiness the pantry owns the pan exactly once. |
| 03.3 | Auto · solo trace | With the default response budget, serve at 48 s and 96 s. One real dish plus a box alone cannot win. |
| 03.4 | Auto · garnish | Season during prep after queuing a pass. Keep the order intact and reject changes after commitment. |
| 04.1 | Auto · reservations | Send 98 egg cooks to one rice pan. Exactly two pans commit, 97 remain intact and exactly two personal credits settle. |
| 04.2 | Auto · batch | Replace target 08A with 08B inside the ambiguity window. Bare 08 and 08A both fail free. 08B can succeed. |
| 04.3 | Auto · fallback | When a partner is already claimed, `!pass safe` may commit one pantry. `!pass 08` may never do this. |
| 04.4 | Human · pairs | Five unfamiliar pairs play one boat with no host coaching. At least three voluntarily share a dish and both cooks recognise the credit. |
| 05.1 | Auto · rescue | For 17 passing to 12 at 81 s, settle at 87 s against burn at 92 s. Credit exactly one rescue and no scorch. |
| 05.2 | Auto · boundary | A tray arriving exactly on the fuse counts. A proposed landing one millisecond later is refused before binding either pan. |
| 05.3 | Auto · elimination | Two separate unresolved rushes shutter the owner. Cooling spends the attempt but leaves scorches unchanged. Parking cannot erase either result. |
| 06.1 | Auto · manifest | At 20 starters and no idlers, normal and gold goals are 40 and 45. Delivering one meal each and then doing nothing retains 40 demand. |
| 06.2 | Auto · stock | With one box left, two simultaneous special pairs earn four plates and one box. The earliest reservation receives the box, and both teams keep full personal credit. |
| 06.3 | Auto · endings | Win with success, failure, success. Lose with success, success, failure. A manual stop awards no honours. |
| 06.4 | Auto · guests | At 20 starters, five different matching cooks earn three extra passengers once. Repeated matches by one cook never advance the fan count twice. |
| 07.1 | Auto · message order | Replay a duplicate Twitch ID, a stale move and a command sent before resume. No extra cooking or credit. |
| 07.2 | Auto · cooldown | Test +799 ms, +800 ms and an invalid ingredient between legal moves. Only accepted moves consume time. |
| 07.3 | Auto · bot off | Disable announcements and request `!me` and `!score`. Both have a visible result while manifests and heat remain visible. |
| 08.1 | Auto · browser | At 1, 20 and 99 on both cameras, unique stove numbers equal claimed seats. No number, command, target or danger clock crosses a safe zone. |
| 08.2 | Auto · Canvas 2D | Resize with reduced motion. Preserve the guest, numbered seats, pan, reservations, countdown and result without another order. |
| 08.3 | Human · compressed video | With 99 stoves on each stream, four of five viewers locate the highlighted cook and a valid partner within eight seconds. Repeat in grayscale. |
| 09.1 | Auto · API | Request a second player’s private summary with the first player’s session. No foreign data. Public JSON contains no pairing codes or provider IDs. |
| 09.2 | Auto · desk | Start a rehearsal with no Twitch account. Pause a flight, hide OBS, resume and restart. No elapsed pause time or old receipt appears in the new shift. |
| 09.3 | Auto · output | Select just one audio destination. Both cameras show the same outcome and the monitor stays silent. |
| 09.4 | Human · onboarding | Four of five first-time hosts can start rehearsal, find the two OBS links and identify which one carries sound using the guide. |

## Risk owners

The gameplay lead owns fairness and the schedule. The broadcast lead owns projection, clarity and frame cost. The integration lead owns chat, private boundaries, controls and release evidence. One person can fill all three roles. The integration lead keeps one acceptance record.

**Pillar coverage.** P1 uses 01, 03, 05, 07, 08 and 09. P2 uses 03, 04, 05, 06 and 08. P3 uses 01, 02, 04, 05, 07, 08 and 09. P4 uses 02, 03, 04, 06 and 08. The [plan](../../../docs/superpowers/plans/2026-12-27-ferry-hungry.md) maps the check numbers to tests and review sessions.
