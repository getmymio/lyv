# Where the Wagons Were

**Game design · 27 December 2026 · Playable local build**
Lyv! · Original cooperative road story · 1–99 chatters · Six minutes · One scene in two orientations

[Play in the browser](../../concepts/where-the-wagons-were.html) · [Watch the guide](../../../public/games/where-the-wagons-were.mp4) · [Route book](route-book.md) · [Design principles](pillars.md) · [System contracts](systems-index.md) · [Implementation plan](../../../docs/superpowers/plans/2026-12-27-where-the-wagons-were.md) · [Research](../../market-research/where-the-wagons-were-2026-12-27.md)

## 1. The invitation

**Give away one of two tools at each stop. The one you give draws a passenger to your wagon. The one you keep decides how you can help next.**

At supper, a little dog settles by your wagon. The number beside your wagon reads **+07**. About five minutes earlier, you were wagon 12. You hung your bell on a foggy pier. Wagon 07 answered from across the water. You never had to meet outside chat.

A quiet viewer wants a recognisable little home and one useful action. A regular wants to spot a missing tool and be the person who brings it. A host wants a story they can follow while 98 other people play independently. Give each one the same view. The ferry, orchard and headland fold out around a travelling camp. No second map, inventory screen or personal login is necessary.

**Why this pitch wins.** Moonpool Ferry has a fine near miss, but delayed controls make an eliminated sleeper hard to explain. The Last Address has a beautiful reveal, but a solved clue can turn the rest of the audience into copyists. Here, opposite choices help one another. The host can follow a bell from a specific wagon all the way to supper. The [research notes](../../market-research/where-the-wagons-were-2026-12-27.md) attribute the reference mechanics and describe where the market evidence ends.

## 2. Three rules

- **Leave a trace.** Show whose action changed a place. The lamp icon follows one particular wagon from the pier to the orchard.
- **Make keeping matter.** Show the consequence at the next stop before chat chooses. A lamp gets silk moths. A bell gets wax bees. They can bring different guests.
- **Kindness travels at chat speed.** Two compatible people can finish both rescues together. A lone viewer can do the same job with a pulley, a mirror or a kite. Nobody can spend another player's tool.

See [pillars](pillars.md) for cuts and observable tests. These are proposed design decisions. Only the platform, audience limits, controls, screen and latency requirements are owner constraints.

## 3. What it feels like

You are the keeper of a tiny house on wheels. First you notice a wet pawprint. Then you see a stranger answer your bell. By the end you can recognise what a neighbour needs from the hook on their wagon and decide which traveller will sit beside you. The most experienced player can deliberately bring the goat postie to supper while still saving a friend's boat.

## 4. The first six minutes

Read the two hooks → give one tool → make or accept a match, or rig an echo → follow a passenger's optional clue → carry the other tool onward. A fresh stop changes both the available jobs and the person you can rescue. Each action resolves on receipt. The caravan moves together on a clock. There is no ballot or turn queue.

| Time | The first journey of wagon 12 |
|---|---|
| 0:00–0:30 | A dog waits behind a mooring post. `!gift 1 bell` joins and hangs the bell. Your lamp slides into the pack. A hollow second bell swings above the pier. Wagon 07, which kept a bell, sends `!lend 1 12`. Both passengers cross. |
| 0:30–1:00 | Your dog brings a flour wheel clue. Read the three landmarks. `!trail 1 mill` earns a stitch. Send `!fish 1` and watch your keeper walk to the bank. Gather a bloom with `!plant 1`. Build a duck pond with `!build 1 pond`. |
| 1:00–2:00 | The next sign animates moths gathering at your lamp. The pier closes for new gifts at 1:40. At 1:50 the scene opens on the orchard and the same lamp is already drawing silk. |
| 2:00–3:00 | `!gift 2 lamp` draws a moth to your wagon. The silk kite goes in your pack. Water the tree with `!water 2`, then send `!pick 2` to gather the fruit as soon as it ripens. Follow the moth’s clue or lend to a late arrival. |
| 3:00–4:00 | The road carries the orchard away at 3:30. At 3:40, `!gift 3 kite` flies an invitation to the post pigeon. A pocket telescope stays with you. Match the pigeon’s sign with `!beam 3 post`. |
| 4:00–5:00 | The pigeon lands, then points out a fresh trail clue. Read the final clue. New stitches appear beside the wagons. A small guest can arrive even when the main target is already full. |
| 5:00–6:00 | The last gifts close at 5:20. Favours close at 5:30. Your telescope earns the job of spotting the last guest. At supper the dog curls up by your wheel. Your camp becomes a lantern-lit postcard until the host clears it. |

At normal pace, five back-to-back journeys fit in half an hour before host reset time. New clue assignments, new partners and eight possible gift paths invite a different next trip. Nobody has to repeat a trip to earn a functional tool.

## 5. How to play

The board prints a **ticket** for this visit. The examples use the first trip in a fresh room. Later trips use new numbers. Letter case and extra spaces do not matter.

| Message | What happens |
|---|---|
| `!join` | Reserve your numbered wagon. The first real arrival starts the clock. A valid gift can also join you. |
| `!gift 1 bell` or `!gift 1 lamp` | The given tool stays at your landing. The other goes in your pack immediately. One commitment per stop. |
| `!gift 2 new` or `!gift 2 pack` | Give the local craft or the tool you brought. The actual item name also works. Your hooks preview both passengers before you choose. |
| `!lend 1 12` or `!lend 1` | Answer an opposite open hook. Target 12 specifically or choose the oldest compatible request. One offer can rescue two guests. |
| `!echo 1` | Rig an automatic crossing at any stop. It takes 12 game seconds, or 15 real seconds on relaxed pace, capped by departure. A neighbour can still arrive first. |
| `!row 1` | Sail across the river in seven seconds. |
| `!water 2` then `!pick 2` | Grow your fruit over six seconds. Ask to pick while it is growing to collect automatically at harvest. |
| `!beam 3 post` | Point the light at the sign beside your passenger. Match it to bring them in after four seconds. |
| `!fish 1` · `!forage 1` · `!plant 1` | Send your keeper for a reed, berry or bloom. A six-second outing can run alongside a rescue. |
| `!build 1 pond` · `!build 1 nest` · `!build 1 garden` | Turn two supplies into a habitat. A pond needs reed and bloom, a nest needs reed and berry, a garden needs berry and bloom. A wild duck, pigeon or bee travels with the camp. |
| `!trail 1 mill` | After a rescue, follow your clue to a landmark. A correct find puts your own stitch on a shared table decoration. |
| `!me` · `!score` · `!help` | Highlight your home, read progress or see a current example. No gameplay effect. |
| `!game leave` · `!join` | Park your wagon, then return to the same number with the same tools and credit during this run. |

Start the demonstration with **“Chat, this little dog needs two bells. I'm leaving mine at the pier. Who kept theirs?”** A solo host can follow with **“No second bell? Watch what this rope does.”** Teach the clue only after the first rescue.

## 6. Winning and small channels

A gift puts a guest on the landing. A loan or echo gives them a chair. **Two successful stops earn a reunion. All three earn a lantern procession.** Fewer than two still give a small supper, with each stop’s final chair count. A late rescue always adds its passenger.

| Active wagons at the count | 1 | 2 | 3 | 5 | 10 | 20 | 50 | 99 |
|---|---|---|---|---|---|---|---|---|
| Chairs needed at that stop | 1 | 2 | 2 | 4 | 7 | 14 | 34 | 66 |
| Different trail sites for the special dish | 1 | 2 | 3 | 3 | 3 | 3 | 3 | 3 |

At each stop, count previous contributors, current contributors and current arrivals at 25 seconds. Fix the goal, then allow one reduction for absent people at 75 seconds. Arrivals after the first count can only help. Exact sets, rounding, capacity and empty-room handling are in [the contracts](systems-index.md).

The trail is a separate reason to stay after the rescue. Complete all three dishes to bring the missing cook to the table, even if the main ending is bittersweet. There is no currency, paid advantage or points for typing faster.

## 7. What can go wrong

If everyone gives the same gift, the board shows an echo example. Nobody needs to switch or lose a chosen passenger. If two helpers reach one request, the second keeps their offer. If your message misses a stop, the next stop refuses the old ticket without touching your pack. If you miss a rescue, your chosen tool still travels. A late joiner gets the lamp and the current local craft. The [route book](route-book.md) covers all outcomes, clues and the optional elimination rule.

## 8–10. Systems and rules of record

[System contracts](systems-index.md) define dependencies, parameters, state transitions and acceptance checks for six essential systems and two extensions. [Design principles](pillars.md) identify what each earns. The rules here replace the older pitch's one-minute headcount, unticketed loans, automatic echo suffix, personal persistent album and side race. The pitch remains as a record of the alternatives.

## 11. What returns next stream

Each player starts with a lamp, takes one item away from every stop and ends with one of four supper jobs. Their three seat stamps, trail pieces and partner numbers stay in the current room. Each finished stop changes the landscape on the postcard. A shared channel print can preserve the last three landmark improvements and the number of distinct endings seen. A future art pass could show the repairs to an old landing when the caravan returns. No personal identity, attendance streak or power upgrade is saved.

## 12. A comfortable stream

Every command works in ordinary Twitch chat. The optional paired page is a private journal. No viewer needs a mouse, a game keyboard, a QR code, a fast reaction or sound. Text, distinctive shapes and motion all carry the important states. Names respect Lyv's anonymity setting. Use the lower edge for commands, put clues on the road and keep the scene visible during help and results. A streamer can pause or choose relaxed pace. Leaving costs no earned stamp.

### Walking safely

Every wagon sits beside a winding footpath. Keepers walk in front of wheels and past the entrances to habitats. The keeper and their companion stay on the bank where they started, including during idle pacing, the trip home and a paused cast. A boat carries the passenger across the channel. The keeper nearest each landing fishes from dry ground. Others visit separate pools along their road. A duck can live in a pond beside the wagon without sharing the walking space.

## 13. What has to work first

Try one ferry with two wagons, the echo route, a clue, then the first orchard reveal. Follow the same passenger into a short supper and replay with the opposite gift. Before adding the headland, four of five fresh viewers should predict the packed tool and identify who helped, and at least three should voluntarily try the opposite route. Repeat muted, with five seconds of delay in each direction. These are proposed session tests, with no human results yet.

## 14. Direction

A travelling miniature stage made from painted wood, stitched linen, brass and translucent paper. The road winds around a river, through apple trees and along a headland. Give fabric a weighty settle, wheels a real roll and little animals hesitant, recognisable gestures. A clay-red label signals an open request. A teal badge marks a rescue. The animal walks out from the wagon. [The route book](route-book.md) contains the cast, scene choreography, visual language, sound and layout budgets.

## 15. Technical approach

Use Lyv's local Node.js room, deterministic game-time events, bundled Three.js and a high-resolution Canvas overlay. Both browser outputs consume one public state and arrange it for their aspect ratio. The server owns deadlines, outcomes and stable wagon numbers. A synthetic test harness controls time outside the shipped app. The proposed acceptance command in the isolated copy is `node --test tests/*.test.mjs` followed by the two-layout browser check in the [plan](../../../docs/superpowers/plans/2026-12-27-where-the-wagons-were.md).

## 16. Originality and production

This is an AI-assisted design draft. Review all writing, code and artwork before release. Use original characters, models, music and dialogue, with a source and rights record for each shipped asset. The five reference games informed travel, habitat clues, community, shared work and visible restoration. No live model, borrowed character, existing map or voice clone is needed. The production lead records authorship, approvals and any required credit or disclosure in the release notes. The local guide uses Matt’s Happy and Excited references through Yap! Fish Audio Drama 3 and the existing farm track Where the Orchard Sleeps. The game art is generated by local geometry and drawing code.

## 17. Scope and decision

The local build includes the cooperative journey, shared results and optional Lantern Hunt. The host controls the pace and mix. Two missed trail guesses in different stops eliminate a player from the Hunt prize only. A new seasonal route remains outside this build.

**Review points.** Check with first-time viewers whether the reunion feels earned, whether both tools are desirable and whether the fastest travel still reads clearly after streaming compression. Check large-group fishing for brief overlap. Scripted trials can verify state integrity and positions, while these judgements need real players.
