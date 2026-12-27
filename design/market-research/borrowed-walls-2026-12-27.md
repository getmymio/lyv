# What makes a medieval siege worth playing through Twitch chat?

Lyv! · 27 December 2026 · [Three proposed games](../concepts/borrowed-walls.md)

**Recommendation.** Test the moment after somebody saves the gate. If another viewer recognizes the roof that disappeared and offers a bed without prompting, the town has created a reason for strangers to care about one another. That is the most valuable uncertainty in Borrowed Walls.

## What the references actually offer

| Reference | Evidence | Decision to adapt |
| --- | --- | --- |
| Kingdom Come: Deliverance II | [Plaion’s gameplay preview on Xbox Wire](https://news.xbox.com/en-us/2024/08/21/kingdom-come-deliverance-2-gamescom-preview/) describes earlier mercy leading to help from the same people later. | Let a player see the named family they housed come back to help their watch. A point counter alone would lose that story. |
| Manor Lords | [The developer’s description](https://store.steampowered.com/app/1363080/Manor_Lords/) explains how calling up a militia removes working people from the economy. Households also produce goods. | A viewer’s workshop actually stops when their guard leaves. The timing of the call matters to the next attack. |
| Stronghold | [Firefly’s store description](https://store.steampowered.com/app/2140020/Stronghold_Definitive_Edition/) connects supplies, citizens, construction and castle assaults. | Let the audience follow one asset from the workshop to a specific point of impact. Match the incoming ram to an actual gate. |
| Medieval mining | [English Heritage’s account of Rochester Castle](https://www.english-heritage.org.uk/visit/places/rochester-castle/history) describes miners attacking a turret during a siege. | The castle cutaway in A Knock Below gives spectators privileged information. The noisy decoy and evacuation rules are inventions. |
| Tournament armour | [The Metropolitan Museum of Art](https://www.metmuseum.org/exhibitions/the-jousting-armor-of-philip-i-of-castile) describes training armour and the joust as a tournament spectacle. | Make a borrowed helm and the loss of a sponsor’s ribbon visible. The Empty Saddle’s loan and promotion rules are fictional. |

The settings, settlement, families, characters and dialogue would be original. The time scale is deliberately compressed. None of these pitches claims to simulate a historical siege.

## Audience and competition

The three commercial references have demonstrated reach. [Embracer’s Q3 FY 2025/26 report](https://www.embracer.com/summary/interim-report-q3-fy-25-26/) placed Kingdom Come: Deliverance II above five million copies in its first year. [Hooded Horse, in an interview with AUTOMATON](https://automaton-media.com/en/interviews/how-has-hooded-horse-found-success-on-steam-we-talk-to-the-publisher-of-million-sellers-like-against-the-storm-and-manor-lords/) reported Manor Lords above four million. [Firefly](https://fireflyworlds.com/2024/02/01/firefly-in-2024-stronghold-de-crusader-stronghold-unreal/) reported 100,000 Stronghold: Definitive Edition sales within 72 hours. These figures cover different periods. Adding them or using them as an estimate of Twitch players would be misleading.

The [Kingdom Come: Deliverance and Manor Lords bundle](https://store.steampowered.com/bundle/58158/Kingdom_Come_Deliverance_x_Manor_Lords/) is concrete evidence that the two fantasies have been marketed together. The open question is whether people who enjoy them will type a second command on stream.

**Two close Twitch comparisons.** [Team17’s King of the Castle announcement](https://www.team17.com/news/king-of-the-castle-announcement) describes joining a streamer’s council and voting. [Stream Defense’s player guide](https://www.streamdefense.com/how-to-play/) describes typed tower assignments, automatic attacks and extra capacity as more people join. Borrowed Walls gives each person a physical asset only they can spend, then lets someone else change the personal cost of spending it. That is the distinction to demonstrate in the first clip.

**Fit for Lyv.** The [existing guide library](https://getmymio.github.io/lyv/games/) already covers a supply economy in Millwater, cold survival in Forest Village and competing regiments in The Fourth Seal. The new game should earn its place through a visible relationship between two households. I screened out a castle tax vote, a workshop production leaderboard and a generic wall-repair survival game because each depends too heavily on a decision Lyv already offers.

- **Small channels.** A solo owner needs a credible victory and a reason to risk the roof. One additional viewer should immediately introduce a new act of generosity.
- **Regulars.** Players want to be remembered. One line such as “17 braced the gate. 42 opened their door.” can support that without permanent stat advantages.
- **Raid-sized rooms.** A new viewer needs a place to belong, a visible number and an action before the streamer can read their name aloud. A public bot reply per order would bury the conversation.

## Timing model

[Glickman and colleagues, Design Challenges for Livestreamed Audience Participation Games, pp. 5–6](https://joseph.seering.org/papers/Glickman_etal_2018_Design_Challenges.pdf#page=5) discuss choosing a future action to accommodate latency. The proposed game runs continuously. Each permitted order names a place and incident, or affects only the sender. A late `!strip G2` can never tear down a house during G3.

The design brief allows roughly five seconds of command delay. I also budgeted five seconds of video lag. These are assumptions, not measurements of a particular Twitch channel.

| Situation | Budget calculation | Time left to think and type |
| --- | --- | --- |
| See confirmed demand and dispatch | 30 s warning − 5 s video − 5 s chat − 8 s travel | 12 s |
| React to scouts, make an item, see it finish, dispatch | 50 s − two 10 s round trips − 12 s craft − 8 s travel | 10 s total across two decisions |
| Recover your own exposed home | 55 s exposure − 5 s video − 5 s chat − 30 s repair | 15 s |
| Send aid with one message | 55 s exposure − 5 s video − 5 s chat | 45 s |

The wall needs to show the **last safe departure** alongside the impact countdown. For a viewer with five seconds of delay each way, signal the last safe send 18 seconds before impact. Once travel cannot finish in time, remove the destructive prompt. A late, repeated or surplus dispatch returns a reason with no charge. A chosen trade keeps working without repeat messages. The [Lyv action clock](../../src/games/live-time.mjs) already supports an 800 ms per-person cooldown. The [room](../../src/games/room.mjs) already limits public bot chatter. Use the picture for personal feedback and reserve global tips for a changed objective.

For The Empty Saddle, reveal the opponent 30 seconds early, lock the selected ride to a trial number and use a safe ride if uncommitted. For A Knock Below, a 40-second retreat minus 10 seconds of lag and eight seconds of travel gives 22 seconds on a clear route. Only a player with enough time to make a safe return should be allowed to start a new trip.

## Pressure calculation for Borrowed Walls

**A first tuning proposal.** Freeze pressure from living households that joined or issued a meaningful order in the last 90 seconds. Count each identity once. Exclude idle, eliminated and query-only households. Apply a floor of one during an active match. A new arrival after the horn may help immediately without adding enemies to an attack already underway.

- For 1–11 active households use one approach, for 12–44 use two and for 45–99 use three.
- Multiply active count by 60%, 75%, 90%, 100% and 110% on the five assaults. Round each total up. Solo uses 1, 2, 2, 2, 2 to reward learning the second counter.
- Distribute the total evenly across the announced approaches. Rotate any remainder among the visible targets. A prepared guard contributes two. An ordinary guard contributes one. A roof contributes three in place of a guard. The check below assumes **zero roofs and zero favours**.
- Minimum prepared guards are the sum of each approach’s requirement divided by two and rounded up **at that approach**. Two half guards on different streets cannot be pooled.

| Active households | First attack | Second | Third | Fourth | Final attack | Prepared guards for final |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 2 | 2 | 2 | 2 | 1 |
| 2 | 2 | 2 | 2 | 2 | 3 | 2 |
| 11 | 7 | 9 | 10 | 11 | 13 | 7 |
| 12 | 4+4 | 5+4 | 6+5 | 6+6 | 7+7 | 8 |
| 20 | 6+6 | 8+7 | 9+9 | 10+10 | 11+11 | 12 |
| 44 | 14+13 | 17+16 | 20+20 | 22+22 | 25+24 | 25 |
| 45 | 9+9+9 | 12+11+11 | 14+14+13 | 15+15+15 | 17+17+16 | 26 |
| 99 | 20+20+20 | 25+25+25 | 30+30+30 | 33+33+33 | 37+36+36 | 55 |

Arithmetic checked across 99 room sizes × five assaults. Each sector received a positive requirement. For all 495 cases, enough households exist to cover it with correctly equipped guards. This is a capacity check. It assumes correct assignments, stocked workshops and willing players. It does not establish win rates or prove that a group can organize fast enough.

**Why an individual still matters.** At 20 people, the final attack needs 11 on each front. Ten ordinary guards on each front lose two bolts. One correct supply on each side changes the result with the same people. At 99, 54 perfectly equipped defenders can only contribute 108 of the 109 needed. One ordinary guard in the right place can decide the final siege.

## Can the largest room fit?

One possible footprint for the busiest siege leaves the defences above the roofs and commands at the bottom. Use three rows of three streets. Each street has twelve spaces. Eleven belong to households, one to its street sign and service symbol. The sign stays on the map as a landmark.

| Native frame | Area reserved for households | Household grid per street | Gross cell size |
| --- | --- | --- | --- |
| 1920 × 1080 | 1848 × 774 after the 240-pixel wall, 66-pixel command strip and side margins | 4 × 3 | 154 × 86 px |
| 1080 × 1920 | 1020 × 1544 after the 280-pixel wall, 96-pixel command strip and side margins | 3 × 4 | About 113 × 129 px |

Keep numbers 01–99 stable across cameras. A player’s small house and wall flag share a number. Test a 36-pixel two-digit number on a phone before committing to detail. These are gross budgets, prior to gutters and paths. With one or two streets, enlarge the town and show the household names. The screen must never need a camera pan to find a family.

## What would change the recommendation?

| Risk | Low-cost observation to seek | Change if it fails |
| --- | --- | --- |
| Sacrifice is unreadable | After a muted five-second clip, ask five first-time viewers which family lost its roof and why. Aim for four correct answers. | Keep the number on both the brace and the empty rafters longer. |
| People watch somebody else do the work | In a 20-person rehearsal, count who makes a second distinct choice and whether anyone offers shelter unaided. | Make the threatened family and exact host command more prominent. |
| Stripping becomes routine | Compare a group that always sacrifices with one that prepares for the same attacks. | Lengthen lost production or improve the early-watch reward before raising enemy numbers. |
| Late actions feel unfair | Inject five seconds each way. Send two roof orders against the same three-point gap and another after cutoff. | At most one roof can leave. Reject all stale orders. Treat any double loss as a blocking defect. |
| Dense boards lose identities | Replay the same saved state at 1920 × 1080 and 1080 × 1920 with 1, 20 and 99 owners. Ask viewers to locate 17 and read the next threat at phone size. | Reduce scenery and moving labels before shrinking the house number or the threat. |
| Solo feels solved | Try one match with prepared supplies, then one with a deliberate missed craft and a sacrificed roof. | If both routes feel identical, change the price of recovery before expanding the roster. |

No live Twitch session, user study, game build or sales forecast was performed for these pitches.
