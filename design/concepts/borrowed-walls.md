# Borrowed Walls and two other medieval games for Twitch chat

Lyv! · 27 December 2026 · Concept shortlist for review · [Reference research and pressure checks](../market-research/borrowed-walls-2026-12-27.md)

**My pick is Borrowed Walls.** A gate is about to break. A player tears the beams out of their own roof and sends them to the wall. The gate holds. Now that family has nowhere to sleep.

The best thing the streamer could say next is “Who’s taking in number seventeen?”

## The shortlist

| Rank | Game | The decision a viewer owns | Win condition | Solo | Best room | Length |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Borrowed Walls** | How much of my livelihood do I give up to save our town? | Survive five assaults and get a family to dawn | Yes | 8–30 | 6m 30s |
| 2 | **The Empty Saddle** | Do I honour my patron’s contract or ride in their armour one last time? | Earn the vacant knighthood | Yes | 4–24 | 5m |
| 3 | **A Knock Below** | Do I keep digging, shore the tunnel or make noise to draw the enemy away? | Breach the keep and bring half the miners home | Yes | 6–40 | 6m |

All three accept **1–99** people. The suggested room sizes are design guesses. They name the scale where I expect the social interactions to work best. All use the same running game clock on both stream outputs. No player needs a mouse, keyboard shortcuts, separate login or second screen. The broadcaster can play through chat or simply narrate.

| Idea | Excitement | Feasibility | Originality within Lyv | Fit for Lyv’s team and tools |
| --- | --- | --- | --- | --- |
| Borrowed Walls | 5 | 4 | 5 | 5 |
| The Empty Saddle | 4 | 5 | 4 | 4 |
| A Knock Below | 5 | 3 | 5 | 3 |

Scores are judgments out of five. The tournament is the easiest to produce. The tunnel is the most spectacular single image. I would choose the town because the same piece of timber tells the audience who acted, where it went and what that person needs next.

## 1. Borrowed Walls

**Cooperative siege with individual households.** The lord took the garrison across the pass. His message promises relief at dawn. A column of hired soldiers is already crossing the frozen fields. The town has workshops, a bell and three iron bolts on the keep door.

**Three rules for the design.** Only the owner can sacrifice a livelihood. Leave visible evidence of who helped and who needs help. Let delayed chat make commitments in time and reject stale orders at no cost.

### What one person does

A viewer owns a numbered cottage, a trade and a family. Production continues until they leave for watch duty. A smith makes chains to catch rams, a carpenter cuts stakes to stop ladders and a baker provisions the long watches that keep sappers away. A player can change work when a neighbour has to leave.

| What I type | What the audience sees | What I risk |
| --- | --- | --- |
| `!join` | A small roof gets my number and an initial trade chosen to fill a gap. | Nothing. `!me` finds my roof and names my current order. |
| `!make chain`, `!make stakes` or `!make bread` | A workshop changes trade. The first item takes 12 seconds, then one every 24 seconds. Two items fit in the house. | Changing trade restarts unfinished work. A full shelf waits. An explicit change can exchange the oldest item when the new one is ready. |
| `!watch G2` | My pennant moves to the gate for attack 2. I contribute one guard, or two with the matching supply. | My shop stops until impact. At most one matching item is spent. |
| `!strip G2` | My roof opens, an ox cart carries the marked beams to G2, then a timber brace bearing my number appears. | Three defence points in total. Once per family. My shop shuts until I rebuild. |
| `!host 17` | A second light comes on in my loft. Family 17 is safe and still controls its own orders. | I lose one storage slot and pause production for 24 seconds. No goods are discarded. |
| `!mend` | My own household starts rethatching. A scaffold fills in over 30 seconds. | I cannot guard or manufacture while rebuilding. A hosted family finishes in 18 seconds. |

**Why commit early?** The scouts name the targets and needed supplies before they know the size of the attack. If you send a guard during those first 20 seconds, the reeve pays you one replacement supply on your return if there is space. Commit later and you can see the exact shortfall. You can redirect your own watch until the last eight seconds. Moving resets the eight-second journey. Only one position can ever receive your strength.

The game teaches **make, watch, then help**. The bottom strip offers three relevant examples. A visible gate label such as **G2 · Ram · Chain · 5/8** identifies exactly what to type. `!help` gives the full vocabulary. A small padlock marks a commitment that has started moving. The body of the stream remains a view of the village.

### A minute worth watching

At 1:15 the scouts report a ram at the gate and ladders at the mill. At 1:35 the horns confirm two targets. The mill has seven defenders for seven required. Gate G2 has five of eight. At 1:45, twenty seconds before impact, 17 has bread, no chain and a choice.

- **Keep the roof.** Three ordinary households can each send a guard. A smith with a chain and one ordinary household can also cover the gap. Their workshops go quiet.
- **Give up the roof.** Number 17 sends `!strip G2`. A five-second delay puts the message at 1:50. Eight seconds later the cart arrives. At 2:05 the ram shatters against a beam visibly stamped **17**.
- **Make the consequence personal.** The cold clock starts at impact. At 2:12, baker 42 sends `!host 17`. The sheltered family can rebuild quickly or stay on watch. The next time 42 goes on watch, a member of 17’s family comes along as one extra defender. The end chronicle remembers who took them in.

That favour is automatic, works once and belongs to the specific host. A guest may stay until dawn. A host can take one family and cannot tear down an occupied roof. If two people offer the same bed, only the successful host pays. No one else can dismantle your house.

### The shape of a match

| Elapsed | What changes |
| --- | --- |
| 0:00–0:55 | The first join starts the clock. At 0:05 the scouts show the threat and its counter. At 0:25 exact needs appear. The first raid tests whether people can see their contribution. |
| 0:55–2:05 | Reopen the shops, take in families and read the next approach. The second assault creates the worked example above. |
| 2:05–3:15 | A sapper attack rewards prepared bread or a change of trade. Rescued neighbours start repaying their hosts. |
| 3:15–4:25 | The busiest approach changes. A cart owner must choose whether to keep producing or leave early for the wall. |
| 4:25–5:35 | The final force can exceed one ordinary guard per household. The best surviving alliance gets its moment. |
| 5:35–6:30 | The enemy retreats if the keep still stands. The last exposed households have one cold clock to get inside. End early when all are safe. Dawn light reveals exactly which beams are still holding up the gate. |

The clock runs continuously. There is no order phase, voting window or wait for the slowest viewer. Scouts show the attacks 50 seconds before impact. The exact requirements lock 30 seconds before impact. The same two-character target stays valid from the scout report to the dispatch cutoff. A guard or roof takes eight seconds to arrive. A late or duplicate order cannot consume goods or apply to a future attack. A player can keep working between horns. Before a roof order leaves, check that it can actually arrive. Once a roof has gone, the family can guard future approaches but has no workshop output until the house is mended.

**A breach** breaks one of the keep’s three iron bolts per failed approach. The third broken bolt ends the siege in defeat. If the keep stands and at least one family survives, the town wins. A perfect result requires all families safe. Show the number saved, the households behind each decisive brace and a short account of the rescues.

**Elimination** requires 55 seconds exposed after impact without completed shelter or repair. A roofless household can still guard. After impact, a family can always rebuild its own home without paying for scarce goods. A lost family leaves a named shuttered house. The owner cannot rejoin that match as a fresh household. An ordinary failed watch costs the town a bolt and cannot directly eliminate another player. The last bolt breaking takes priority over any subsequent favour.

### One person, twenty or ninety-nine

- **Solo.** One approach per assault. The player can change trade, prepare the matching item and defend every time. A missed production cycle creates the temptation to sacrifice a roof. The abbey provides one emergency bed through `!host self` in solo. Repair is always possible. A solo challenge is to reach dawn with every bolt intact and the family roof still standing.
- **Twenty.** Two fronts, two streets and individual households. Give each viewer a numbered pennant, a short name beside their active workshop and a clear place to send help. When the mill has enough guards, the streamer can call out the gate shortage.
- **Ninety-nine.** Nine streets of eleven. Three active approaches. Each roof keeps a stable two-digit number. Three small groups of flags on the wall show who has deployed. A roof stays on the map even when its owner leaves for watch. Use `!me` for the full name, a brief outline and a line to their current position. Never scroll players off the screen.

The threat scales from recent human orders, then freezes at the horn. Newcomers may still help. Watching, asking for help or deliberately spamming cannot increase a raid. Keep prior orders and goods across a reconnect. Stop new households at the last horn. A deserted household stops adding difficulty after 90 seconds, keeps its roof number and can return. A quiet room never generates an automatic victory.

### Visual and sound direction

A winter town made of dark oak, chalk plaster, mud, thatch and snow. The camera sits high enough to see into an opened roof. Make the cart journey unusually clear. At dusk a sheltered guest lights a second window. Orange torchlight means a hostile approach, a red split shield means a shortfall, and a blue bed means shelter. Each signal has a shape as well as a colour.

Landscape stretches the wall along the upper edge. Portrait bends it around the top and one side. The keep, mill and gate stay recognizable in both. The three bolts hang on the actual door. Two horn notes, wheel knocks and the silence when a forge closes should reinforce information already visible with audio muted.

### What could spoil it

If the fastest typist can ruin someone else’s house, the game fails. Reserve only the remaining need. A roof order replaces the owner’s guard. Temporarily remove that guard from the calculation, then require three uncovered points, or the entire target if it needs only one or two. This lets a solo baker facing a two-point ram sacrifice a roof. Check and reserve together. Rejecting a request keeps any original watch in place. Once the cart departs the order is final. A protected or surplus roof stays attached and the player sees why. If normal guards cover everything and nobody feels tempted to use timber, test a tighter final assault before adding more systems.

**First proof to seek.** Show the G2 scene muted. A new viewer should be able to point out which home paid for the repair and type a valid rescue without the streamer explaining the rules.

## 2. The Empty Saddle

**Competitive medieval RPG · one winner.** The captain of the household guard has died. The reeve will give the vacant saddle to whoever earns the strongest claim at the midsummer trials. Everyone starts on foot with a borrowed coat and the same chance.

- **The loop.** Every 25–30 seconds choose a practice bout, work off a guild obligation or enter a paid challenge. `!train shield` protects against a bad pairing. `!serve smith` earns a fitted helm on loan. `!ride bold` risks a fall for three acclaim. `!ride safe` earns one. An opponent’s painted shield announces their speciality 30 seconds in advance.
- **The personal choice.** A patron calls in a loan before the last ride. `!return helm` keeps their backing and earns two acclaim. Keeping the helm protects against one fall and forfeits the two points. A battered front-runner and a healthy challenger have different answers. Everyone can see the patron remove their ribbon.
- **The finish.** Two unprotected falls eliminate a rider. Five minutes, three major trials and shorter jobs in between. Highest acclaim among surviving riders wins. Break a tie with kept promises, then share the title. Solo competes against a visible champion with a published target.
- **One screen.** A herald’s painted tournament field. At 99, nine ranks of eleven heraldic shields show every participant, injuries and loan ribbons. Tiny riders joust across the rail beneath their own shields. The short ride commands apply to the currently announced trial. The display offers the numbered form, such as `!ride 3 bold`, when equipment is at risk. Close orders eight seconds before each tilt and leave a 15-second gap between trials. A late or mismatched order keeps the safe default and leaves the helm alone.

**Why second.** Best personal story and clearest competitive ending. At 99 the danger is that everyone watches the leader. The first test is whether a mid-table player can see a credible way to win the last trial and tell the streamer what they are risking.

## 3. A Knock Below

**Cooperative siege from underground.** The defenders are waiting for a ladder assault. Chat is already beneath the orchard. Dig to a tower footing and get the company home before the relief cavalry reaches the bridge.

- **The loop.** `!dig west` advances a shaft and makes noise. `!shore west` gives it more time. `!listen` reveals which noise the patrol is following. `!knock east` sends your miner to make a deliberate racket elsewhere. `!out` starts a return trip. Each command sets a job until the next order or a safe stopping point.
- **The twist.** The noisy volunteer draws the patrol away from the working tunnel. Their helmet lamp becomes the most important light on the board. They need somebody to keep the way back open. A return order stays valid if the route changes.
- **The finish.** At six minutes the company must have reached the footing and brought at least half the committed miners back. Arrival at the footing triggers a 40-second withdrawal warning, capped by the final clock. Stop new digging with 40 seconds left. A miner trapped during digging gets one 30-second rescue opportunity before elimination. No new traps during withdrawal. Retreat takes eight seconds on a clear path. A player cannot collapse a route on a teammate.
- **One screen.** A cutaway castle with a parade of boots above and a web of lanterns below. At 99, nine shafts hold eleven numbered lamps each. Each shaft has eleven fixed lamp sockets. A new assignment moves the lamp to an open socket or leaves it safely in its previous spot. Solo can leave a winding noisemaker and use the same tools as a crew.

**Why third.** The best visual surprise. The expensive part is keeping paths, patrol information and 99 moving lamps readable on a phone. Test one branch, a decoy and a retreat before designing a full mine.

## Decision to make after the pitches

I would take **Borrowed Walls** into detailed design. Keep the tournament if an individual winner is essential. Keep the tunnel if the audience most enjoys rescue stories and the streamer likes narrating a changing map. These are original pitches. No gameplay, audience results or development schedule is claimed.
