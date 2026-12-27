# Millwater · The first night tram

**Lyv! game design, v0.1 · 27 December 2026 · Proposed for production**

[Screen study](board-study.html) · [Pillars](pillars.md) · [Economy and exact timings](balance.md) · [System checks](systems-index.md) · [Build plan](../../../docs/superpowers/plans/2026-12-27-millwater.md) · [Research](../../market-research/millwater-2026-12-27.md)

## 1. Overview

A ferry brings the last shift home before dark. The town has six minutes to put a roof over every family and replace the ferry with a night tram. Each chatter controls one building. At dusk an inspector rides the line. The windows along the route tell everyone whether the city succeeded.

| Player | What they get |
|---|---|
| One viewer | A small working settlement, two municipal annexes and a personal choice between building out the street and building up. |
| A regular crew | Connected blocks with owners who can coordinate flour, generation, building materials and transport. |
| A raid of up to 99 | One visible property each. Up to nine wards with local shortages and a common tram line. |
| Streamer | A city to narrate. They can join as an ordinary owner or host without having to play mayor. |

Local browser game in Lyv. One authoritative match feeds simultaneous landscape and portrait streams. Twitch messages cover every decision. The private player panel mirrors legal orders and gives detailed receipts. No avatars, trading interface, mouse placement, mandatory panel, or turn voting.

## 2. Pillars

[Four promises and their tests](pillars.md) govern the scope. Own one recognizable place. Help another street. Reward foresight. Let the city show the outcome.

## 3. Player fantasy

“I fitted a generator to the first watermill on the river. When the lights came on downstream I could still see the wheel I built at the beginning.”

Owners do not sell grain or quote prices. They choose which work their building performs, where to spend their next two credits and whether to give up an attractive private improvement for a shared connection. The interesting scarcity is the space and machinery already in use.

## 4. Core loop

1. **See a cause.** A shuttered upper window shows a loaf, bolt or street symbol. A ward sign shows, for example, `A · power −3`.
2. **Choose an investment.** Switch a fitted mill to generation instantly, improve a power house permanently or connect a surplus across the river.
3. **Watch the result.** The wheel engages a belt. A pulse follows the cable. The receiving address lights or shows the new limiting service. A short tag credits the supplier.
4. **Reinvest.** Decide whether the newly available capacity is worth another apartment floor or whether another neighbourhood needs a tram connection first.

### The defining 20-player scene

At 4:30, ten blocks in each ward have built a second floor. B can support ten extra households with no surplus. A has bread for ten, power for seven and access for ten. The first twenty floors are self-sufficient.

| Action | A's extra capacity, bread / power / access | Occupied city floors | What the audience sees |
|---|---|---:|---|
| Before the change | 10 / 7 / 10 | 37 of 40 | Three bolt signs in A. A mill and a brick kiln are working. |
| A4 sends `!mode power` | 7 / 10 / 10 | 37 of 40 | The belt turns. The same dark windows now ask for bread. |
| A8 sends `!mode bread` | 10 / 10 / 10 | 40 of 40 | The kiln bakes whole grain. Three floors light together. The brick cart stops. |

A4 has a dynamo and A8 an oven. Neither switch has a terrain bonus in this example. The kiln has stopped earning bricks for the last two spans. The players can fund two projects, wait for another kiln to double the next project, or switch back once surplus bread arrives. Two correct decisions have changed what the next decision is worth.

## 5. Rules a viewer needs

### Opening and controls

A valid basic build can claim a plot and start work in one message. `!join` claims a cottage and gives the player time to decide. The first claim starts the clock. An empty preview waits indefinitely.

| Input | Result |
|---|---|
| `!build mill` | Food for neighbouring homes. Can divert its wheel to generation with a dynamo. |
| `!build works` | Heat and then electricity. Keeps power available even in a town without mills. |
| `!build depot` | Street access. Starts with horse carts and upgrades to a tram stop. |
| `!build kiln` | Produce bricks for efficient construction. With an oven it can bake whole grain directly from municipal stores. |
| `!floor 2`, `!floor 3` | Build a timber loft, then a brick terrace. Specify the exact next height. A finished floor may wait empty. |
| `!upgrade` | Improve the current business. The moving wheel, second boiler, larger shed or twin chimney marks the change. |
| `!fit dynamo`, `!fit oven` | Install a second use on the mill or kiln respectively. The original drive remains available. |
| `!mode bread`, `!mode power`, `!mode bricks` | Choose a supported output. Only one runs at once. A switch is free and independent of the building queue. |
| `!works tram` | Pay for a public track span. The game chooses the first ward still needing one, preferring your own. |
| `!works clock` | Add a station clock once the local track is complete. Its face lights only when the ward can spare all three services. |
| `!cancel` | Clear the next project. Committed work finishes. |
| `!me`, `!score`, `!help` | Locate the roof, check contribution or request concise help. |
| `!leave`, `!join` | Park the property and return to the same address in this match. |
| `!bond`, `!settle` | Only in the optional Charter rules. Finance a third floor or surrender it to clear the debt. |

**No universal best building.** Food and power compete for a waterwheel. Bricks make a short construction season productive but cannot fill a hungry apartment. A depot serves a whole street. Each business can be replaced when the room changes. Rebuilding preserves the upper floors, address and earned contribution. The existing workshop supplies neighbours until the replacement opens.

### Six minutes in the valley

| Match time | Decision and visible change |
|---|---|
| 0:00–0:30 | A numbered cottage appears. The first short job takes shape in front of the owner. A small symbol on the station identifies the night's peak demand before any upgrade. The notice at 0:30 estimates housing demand from committed plots. |
| 0:30–2:00 | Build lofts and make them useful. The first wheel unlocks dynamos. The first kiln unlocks brick terraces. Public workshops unlock missing technology after 90 seconds. |
| 2:00–4:00 | Survey stakes appear on the riverbank. Pay for public track, add machinery, redevelop a duplicate business or invest in a third floor. Stations link finished wards as spans open. |
| 4:00–5:00 | Freeze the target. The night timetable expands into a forecast of the remaining deficit in each ward. The host can call out the most useful unused production. |
| 5:00–5:45 | The extra demand arrives. New claims close. Existing owners may still return. Watch the connected wards share a shortage and finish the last track. |
| 5:45 and 6:00 | Two housing inspections. Track must be complete by departure at 6:00. Keep the same target through both checks. |
| Result | If the city passes, a brass-fronted tram takes the line and roof lights follow it. Otherwise the ferry sails again. Leave the city visible and show the specific shortfall and contributors. |

At 5:45 a failed inspection is permanent. The second still records the recovery and awards. Show `First inspection missed · finish for best recovery`. Never tell chat it can still win that match.

### First solo rehearsal

Start with `!build mill`. The town hall supplies power and street access. Once two credits have accrued, send `!floor 2`. The lit window proves the first goal. After survey stakes appear, send `!works tram` to join the loop. A second route starts with `!build depot`. The civic mill and power house cover the other services. Build the loop first, then invest in a third floor for the district record. The hint only suggests affordable or queueable work.

**Solo stretch goal.** The first night service is the accessible win. A gold seal requires three occupied floors at both checks, an upgraded business and an illuminated station. The optional `!works clock` installs a working clock above the tram stop. Lighting it consumes a spare unit of each service after homes have been supplied. When the night demand arrives, a solo owner may need to upgrade or change business to restore that last light. See [the award rules](balance.md).

## 6. What counts as growth

A plot earns one self-supplied starter floor when built. Every upper floor needs **one bread, one power and one access**. A shortage leaves an upper floor vacant. No debt accrues for vacancy. Credit goes to real homes supplied. The score uses the same address and input assignments the player sees.

The final census counts operating addresses and caps the demand at two occupied floors per counted address on average. A player who keeps a workshop low and supplies the street can be just as valuable as the neighbour with a terrace. The exact eligibility, service calculation, forecast, track shares, public works and award arithmetic live in [balance.md](balance.md). It supersedes the exploratory arithmetic in the earlier concept.

## 7. Failure and recovery

- **Everyone builds the same thing.** Show the missing service over the closest affected roof. Suggest a refit, then a rebuild. The basic grant continues even when nobody can fill another apartment.
- **Everyone orders a floor.** Each player spends their own money once. Building a vacant floor cannot evict a previously served neighbour. A deliberate switch away from a critical service can cause a shortage. The mode hint previews the loss.
- **An owner disappears.** Finished output keeps running. Nobody inherits their controls. The owner can return. A new builder may specialize or build a public link.
- **A crowd arrives late.** The projected demand can change before the census. After it, newcomers supply the counted homes or lay track anywhere. Only the upper floors of addresses signed at census count for inspections. No signatures by 4:00 ends the empty charter early.
- **A risky player defaults.** Only Charter mode offers the loan. Two missed repayments plus a failed rescue remove the owner from personal honours. The town keeps the basic property. No ordinary construction or missed message eliminates anyone.
- **A stream is interrupted.** Pausing freezes all game deadlines. A renderer reload redraws the current snapshot. A process restart ends the match under Lyv's existing room policy. No bank balance carries to a new game.

## 8–10. Systems, dependencies and tuning

[Systems index](systems-index.md) assigns each mechanic a scope tier, intended player experience and observable checks. [Balance sheet](balance.md) owns parameters and ranges. The [implementation plan](../../../docs/superpowers/plans/2026-12-27-millwater.md) describes production files and test order. [Reproduce the arithmetic](balance-check.mjs) with `node design/gdd/millwater/balance-check.mjs` from the Lyv root.

## 11. Progression and replay

Every match begins with equal grants. The map is one valley, with a rotating distribution of fertile frontages, millraces and junctions. The timetable adds a different final demand. An address suited to a bakery in one game might be a good depot next time. The player knows the advantage before spending. Match history can record the best number of occupied floors, the strongest supplier and the last span. No permanent economic bonuses or purchases.

## 12. Access, broadcast and player welfare

Short lowercase commands are case insensitive. The game tolerates extra whitespace and allows a direct opener. No coordinates, special punctuation beyond the chat prefix or simultaneous actions are required. Players see who helped through numbered roofs, icons and text. Never communicate a deficit by hue or sound alone. Reduce-motion replaces sweeping light trails with a stationary connection and the same text. Respect Lyv's name display and separate audio settings. Rehearsal must work without a Twitch account.

The streamer can say “Type !build mill to own a waterwheel. If you see a dark window, check whether it needs bread, a bolt or a road. We have until the last ferry.” The bot offers useful shortages and major milestones through the existing opt-in rate limit. On a busy stream, addresses and completion tags carry the individual feedback. A public chat reply never displays private balances, credentials or provider identifiers.

## 13. Acceptance

The first proving scene is the 37 → 37 → 40 recovery above, replayed in a sandbox with both streams. Then reproduce two winning solo routes, one losing mono-industry city, a missed first inspection, a late arrival and a simultaneous 99-owner construction request. All T1 and T2 checks in the [system registry](systems-index.md) must pass before listing the game as ready. The browser study and arithmetic do not count as acceptance footage.

## 14. Direction

**Look.** Seen from above, a river curves past terraced brick houses, allotments, workshops and station buildings. A moving waterwheel identifies a mill. Chimneys, firing mouths and loading bays distinguish the other trades. Carts and pedestrians use the same streets as the tram. Dusk brings out the street lamps and light in occupied floors.

**Composition.** Both streams use the same addresses, ward economy and match seed. Each ward has eleven addresses and a civic building. The renderer groups them along winding roads, with shorter streets in portrait. The river, quay and bridge follow the same bank. New floors change the building at its current address. When a new ward opens, the streets reflow to keep every owner on screen. Unlabelled neighbours provide scenery. They do not count towards housing or receive chat commands.

**Rendering.** Ship all four local WebP sheets beside the renderer and the standalone browser demo. Keep the ground, buildings and lit windows in separate cached layers. Rebuild terrain when the neighbourhood expands, the route changes or the layout switches. Keep moving vehicles, smoke, scaffolding and supply feedback on the live layer. The [original layout study](board-study.html) records the earlier density experiment.

**HUD.** Top edge shows lit floors against demand, track progress and the next deadline. Reserve the bottom line for relevant commands. Show a roof number and ward letter, an input icon at a blocked home and brief owner tags. Full rules and detailed income live in help or the private panel. A replayed `!me` highlights the same roof again. Avoid permanently writing 99 names over buildings.

**Motion and sound.** A scaffold grows around the existing shop. The old wheel keeps moving until the new one takes over. When a business changes supply, briefly trace the links from source to recipient. Use wood knocks for accepted work, a belt engagement for a switch and a single bell for departure. Coalesce a crowded burst into one cue. Leave the moment before inspection quiet. Support music and effects independently. Both recorded guides follow the same 20-owner town and nine chapters.

## 15. Technical approach

A deterministic Node module owns time, budgets, plots, network flow and results. Lyv's existing room handles identity and commands. The browser draws the town in a layered Canvas 2D view. A local Three.js orthographic camera projects the windblown leaves. OBS can display the town without WebGL. Geometry never decides adjacency, order validity or outcomes. Use the existing viewer panel for personal information.

## 16. Originality and authorship

The valley, names, buildings and economic rules are original proposals. The [comparison notes](../../market-research/millwater-2026-12-27.md) record the decisions borrowed from the genre. The [map and theme study](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/maps-themes) and [mixed housing examples](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/zones-signature-buildings) informed the river geography and shopfronts. The four Millwater sheets are original AI-generated artwork. The land sheet provides the valley, homes and industry hold buildings and foliage, and terraces supplies gardens, shops and market streets. The two guides combine newly captured Lyv rehearsals with the existing Matt narration. The game needs no runtime model, API, cloud assets or generation service.

## 17. Scope and decision

**T1** covers the complete standard game, both views, basic accessibility and Lyv integration. **T2** adds Charter, recognition, final sound and hosting polish. **T3** reserves land reclamation and multi-era historical inheritance for separate experiments. Start by testing whether the viewer understands the second-order effect of the mill switch. If people cannot explain it, fix the feedback before producing additional variants.
