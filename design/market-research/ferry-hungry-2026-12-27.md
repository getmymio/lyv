# Cooking for a delayed audience

Lyv! · 27 December 2026 · Research notes for the [three cooking pitches](../concepts/ferry-hungry.md)

**Recommendation.** Test whether two people who have never met will choose to share a pan. If the streamer has to direct every cook, the game loses its main advantage over an existing Twitch kitchen.

## Who would choose it

A small streamer needs an entertaining start before anyone else joins. A regular wants a move the broadcaster might remember. A newcomer needs to spot a problem and help in one or two messages. A busy broadcaster needs an audience that can run the kitchen without individual instructions.

| Evidence | What it changes in the pitch |
| --- | --- |
| [Team17’s guide to Overcooked! 2](https://www.team17.com/news/the-a-z-of-overcooked-2) describes passing ingredients over gaps, kitchens changing partway through service and rewards for order sequences. [Team17 support](https://support.team17.com/en/articles/319395-overcooked-2-cross-play) describes solo play and groups of up to four. | Preserve the moment two people realise they need each other. Make the gap a travel cost. An automatic catch lets the kitchen move without requiring twitch reactions. |
| [Vertigo Gaming’s ChefSquad announcement](https://www.gamespress.com/SURPRISE-CHEFSQUAD-LAUNCHES-TONIGHT-ON-STEAM) describes up to 25 cooks. [A hands-on account in The A.V. Club](https://www.avclub.com/chefsquad-game) describes the streamer repeatedly assigning tasks. | This is the closest direct comparison. Let cooks find their own partner. A host assigning only one task every two seconds would take 198 seconds to reach 99 people. That is a hypothetical workload, not a measured play rate. |
| The [developer’s ChefSquad page](https://chubigans.itch.io/chefsquad) describes a multi-hour campaign. A player in its comments reports difficulty reading some prompts and losing time to stream lag. | Test for a complete story in one short shift. Use the anecdote to choose failure tests. One commenter cannot establish how frequently those failures occur. |
| [PlateUp!’s integration guide](https://wiki.plateupgame.com/Twitch) documents named customer visits, individual menu orders and polls. [Its Steam page](https://store.steampowered.com/app/1599600/PlateUp/) describes designing and expanding restaurants. | Names create recognition. Give that named viewer authority over an actual pan and destination. Preserve identity at every handoff. |
| [Glickman and colleagues, pages 5–6](https://joseph.seering.org/papers/Glickman_etal_2018_Design_Challenges.pdf#page=5) discuss delayed feedback, limited shared screen space and committing to future actions. | Show when the next tray can arrive. Keep departure time and the last safe send distinct. Preserve results long enough for delayed viewers to identify the cook. |

**Market signal.** The English review summaries retrieved for [Overcooked! 2](https://store.steampowered.com/app/728880/Overcooked_2/) and [PlateUp!](https://store.steampowered.com/app/1599600/PlateUp/) each exceeded 12,000 reviews and 90% positive. These storefront snapshots support interest in cooperative cooking. They cannot tell us the number of people who want a Twitch game, conversion, revenue or the ideal round length. ChefSquad is stronger evidence that the proposed input method has a direct precedent.

**Fit inside Lyv.** The Crooked Cork already covers taking an individual recipe risk and helping a neighbour later. Aisle 99 already offers shared service work. The ferry’s reason to exist is the live exchange that changes both cooks’ outcomes immediately. Cakequake competes on physical comedy. Kitchen Mutiny competes on risk and ranking, territory Lyv already covers.

## Can a delayed order work?

Assume five seconds each way plus three seconds to notice and type. That is deliberately tougher than a single five-second delay. The 13-second response is a budget. The 0.8-second per-person cooldown is a spam guard. Nobody needs to type on that cadence.

| Event measured from the server revealing a ready pan | Earliest illustrated result | Remaining on a 32-second rush |
| --- | --- | --- |
| React and pass locally | 5 + 3 + 5 + 6 = 19 s | 13 s |
| React and pass across the open harbour | 5 + 3 + 5 + 12 = 25 s | 7 s |
| React and finish from the pantry | 5 + 3 + 5 + 14 = 27 s | 5 s |
| Same pantry choice with eight seconds each way | 8 + 3 + 8 + 14 = 33 s | 1 s too late |

A 24-second warning is enough for a local rescue. At that point the long crossing is already risky for a new decision. Mark each option with its projected arrival and hide a suggested rescue when the conservative estimate fails. In slower rooms, offer a rehearsal preset with 40-second rushes and 135-second sailings. Those values need human testing.

For a solo player reacting to every step, a normal meal takes 13 + 8 + 13 + 14 = 48 seconds. Two fit in 96 seconds with 14 seconds left before a 110-second sailing. A pair working simultaneously can plate together in 40 seconds locally, or 46 across the water. If a player anticipates the next event they can do better. No round needs a perfect sequence of catches.

## What happens when everyone sends an egg?

- **Load.** One message per cook every 20 seconds averages 4.95 incoming messages a second at 99. Test an entire room acting at once as well. Announce one short shared result per event, use local animation for individual acknowledgements and keep personal detail available through `!me`. Route chat through Lyv’s existing message queue.
- **Targets.** At 1, 20 and 99 active cooks, a departure initially asks for 2, 40 and 198 passengers. Ten simultaneous special pairs feed 30 passengers, consuming ten boxes. At 99, 49 pairs serve 98 plates plus 49 boxes. The last cook can serve one independently. Nobody sits out for being odd.
- **Concentration.** If 98 egg cooks point at the same rice cook, lock one valid pair. The other 97 keep their food. Show the pantry shortcut next to them. Prefer the longest-waiting legal sender among simultaneous requests, then rotate equal claims. Never require everyone to agree before a tray moves.
- **Stale view.** Keep a short history of which batch occupied each stove. If a numbered target changed batches within the delay window, refuse an ambiguous directed pass for free. Display its letter for a specific retry, such as `!pass 08B`. A plain `!pass` explicitly permits any valid partner. Reject a late duplicate after settlement. An unmatched rush continues to run on its original clock.
- **No griefing.** Only an open compatible pan can be matched. Check time for both pans before accepting. Reserve both or neither. A locked tray cannot be redirected, double-scored or burned by another command. A late ordinary dish can serve the next sailing. Disable new rushes when a safe opportunity cannot fit before the last boat. Unresolved ordinary dishes never burn.
- **Attendance.** Start the first clock with the first cook. Count anyone who joins in the first 20 seconds for that opening target. Base subsequent manifests on cooks who acted in the last 55 seconds, always keeping at least one place to play while someone remains. Late joiners can contribute now and raise demand next sailing. For mass departures, remove the unserved portion of a quiet cook’s two passenger allocation after 55 seconds without activity or work in flight. A voluntarily rushed elimination retains its demand. Never award a sailing with zero actual deliveries. Test deliberate idling before keeping this relief rule.
- **Identity.** Reserve the same stove and apron record on reconnect. A late join uses a free number through the first 60 seconds of the final sailing. Keep eliminated cooks visible as shutters. Only simulated names belong in a rehearsal.

## What would change the recommendation?

| Risk | Evidence to seek before a full build | If it fails |
| --- | --- | --- |
| Everyone plays alone | Give five unfamiliar pairs one shift. At least three pairs should make a voluntary handoff before the first departure without host direction. | Put a matching ingredient silhouette on each partner and make local passes visibly faster. |
| New viewers cannot read a crowd | Show the same busy state at both stream sizes and on a phone. After `!me`, four of five newcomers should find their stove and identify one valid partner within eight seconds. | Suppress duplicate flying labels. Strengthen the ingredient symbols and local focus. |
| The timing feels unfair | Replay the 24-second rescue with different delivery orders, duplicates, two targeted senders, a reconnect and 5 + 5 seconds of delay. Exactly one legal pair must be paid. A stale order must never spend a new batch. | Increase the forecast lead or expand the labelled recovery period. |
| Everyone spams rush | Compare ordinary, all-rush and mixed play. Ask whether there is a reason to keep a safe pan while the ferry is behind. | Cap consecutive tip bonuses. Keep ordinary teamwork useful for the manifest. |
| The other hooks win | Show short descriptions of all three to five streamers. Ask which they would launch unprompted, then which single moment they would clip. | Promote the cake or the galley if the social handoff loses both comparisons. |

All timings, room sizes and tests above are proposals or arithmetic. These proposals have not been playtested.
