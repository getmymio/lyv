# Borrowed Walls

**Lyv! · Playable build · 27 December 2026**

[Play in the browser](https://getmymio.github.io/lyv/games/borrowed-walls/) · [Landscape guide](../../../public/games/borrowed-walls.mp4) · [Portrait guide](../../../public/games/borrowed-walls-vertical.mp4) · [Captions](../../../public/games/borrowed-walls.vtt)

To generate the paired screenshot gallery in an isolated checkout, install Playwright with Chrome available, then run `node tests/borrowed-walls-stage.browser.mjs artifacts/borrowed-walls/playable --timings`. Open `index.html` in that output folder.

The following design records the initial targets. The [in-app guide](../../../public/games-help.html#borrowed-walls) describes the shipping rules. Verification used simulated chat in an isolated copy of Lyv. Live Twitch, OBS and player comprehension still need a field session.

[See the three moments on both screens](board-study.html) · [Rules and timing](balance.md) · [System tests](systems-index.md) · [Implementation plan](../../../docs/superpowers/plans/2026-12-27-borrowed-walls.md)

> The ram breaks on a beam with your house number on it. Across the square, snow starts falling into your kitchen.

## 1. Overview

The lord of Rookford took the garrison over the pass. His riders have promised to come back at dawn if the town still answers the bell. One winter night, five assaults, three iron bolts on the keep door. Each chatter has a cottage and a family to get through the night.

Cooperative siege for **1–99** viewers. One overhead village fills the stream. Every order comes through Twitch chat. One match runs continuously for **up to 6 minutes 30 seconds**. The streamer can narrate, or join as an ordinary household. The first player starts the clock. No lobby quorum, turns or vote tally.

## 2. Why this game

[Borrowed Walls won the shortlist](../../concepts/borrowed-walls.md) because the gate can survive while a hero still needs help. The audience can see exactly who helped and who needs to act next. The tournament concentrates attention on the contenders. The mining pitch makes the streamer explain two battles at once.

The [reference study](../../market-research/borrowed-walls-2026-12-27.md) informs three decisions. A favour comes back from the same family you sheltered, inspired by remembered kindness in Kingdom Come. A workshop goes quiet when its owner joins the watch, inspired by civilian levies in Manor Lords. Like a Stronghold siege, the actual gate, its supplies and the incoming ram tell one story. The town, rules and art are original. [Four design principles](pillars.md) define what stays.

## 3. The player's experience

**I am the baker with the last warm room in the street.** With the mill covered, I can leave a loaf on the shelf and keep baking. I can take a turn on the gate. Or I can save the family whose beams held it. If I open my door, I lose workshop time and a shelf slot. On my next watch they come with me.

A beginner recognizes their house and follows one example. A regular learns when to keep working, when to redirect an early watch and when it is worth leaving a bolt broken. Mastery looks like calling the right neighbour, then saving the gate without wasting a roof.

## 4. A minute worth streaming

| Match time | What the players know and do | What everyone sees |
|---|---|---|
| 1:15 | Scouts see a ram at G2 and ladders at M2. A smith can make chain now. | Two approach labels appear, showing the counter and the number already committed. |
| 1:35 | The horn confirms 8 at the gate and 7 at the mill. | The mill has enough. G2 shows 5/8 and a split shield. |
| 1:45 | House 17 has bread. They could wait for a smith and another neighbour, spare the roof and risk a bolt, or send `!strip G2`. | The last safe send cue is two seconds away. |
| 1:50 | Lyv receives the order after five seconds. A second volunteer's late roof order now costs nothing. | Rafters come off 17. The gate changes to 5 here + 3 travelling. A cart takes the actual street to the wall. |
| 1:58 | The cart reaches the gate. | The moving stripes settle into a solid 8/8. The beam is stamped 17. |
| 2:05 | The ram fails. The family has 55 seconds to get inside. | The gate keeps its brace. Snow enters the broken house. “17 needs shelter” appears with `!host 17` and `!mend`. |
| 2:17 | Baker 08's offer, sent at 2:12, reaches the room. | A second light appears in 08's loft. 17's cold clock stops. Both players retain their own commands. |
| 2:25 onward | The mill reports sappers. 17 can guard from shelter or rebuild. 08 can use stored bread despite the pause. | The next time 08 joins the watch, a second pennant bearing 17 travels beside them. |

This is the first playable scene to build. Repeat with the same inputs except the bed offer. Show a successful self-repair, and then a third run in which the house goes dark at 3:00. Hold the camera still so the different outcomes are unmistakable.

## 5. How to play

| Twitch message | What happens |
|---|---|
| `!join` | Claim a numbered cottage. The town gives you an underrepresented trade. Work starts automatically. |
| `!make chain` · `!make stakes` · `!make bread` | Switch to smith, carpenter or baker. Prepare for rams, ladders or sappers. Keep working until storage fills or you leave. |
| `!watch G2` | Send one guard. A matching supply can add another point. Sending early can earn it back. Type another announced target to redirect before cutoff. |
| `!strip G2` | Once per household per siege, commit your own roof for up to three points **in place of** your guard. Only a real shortage accepts it. You cannot take it back. |
| `!host 17` | Open your spare bed to an exposed family. You lose shelf space and pause work. They repay you on your next watch. |
| `!mend` | Rebuild your own home. A bed makes the repair faster. No materials required. |
| `!host self` | Ask the abbey for its one emergency bed if you faced the assault alone. |
| `!me` · `!score` · `!help` | Find your home and useful targets, check contributions or get instructions. `!leave` parks the home without cancelling danger. |

Accept command and target case-insensitively. Trim surrounding space, collapse internal whitespace and accept either 8 or 08 for a house. Only announced site codes and exact trade words are valid. A bare verb, wrong raid, house name, extra argument, dead family or unaffordable order changes nothing. Use plain feedback such as “G2 closed. Roof kept.” Never guess a destination.

## 6. Pacing and population

**[ASSUMPTION]** First danger at 0:05. First craft in 12 seconds. Five impacts begin at 0:55 and occur 70 seconds apart. A variable approach order moves attention around the same town. Preparation gives way to emergency work, then a final rescue. [The rulebook](balance.md) owns all numbers and the order of simultaneous events.

| Room | What changes |
|---|---|
| Solo | One attack at a time. Learn a counter, change trades and aim for every bolt intact. Miss the craft and decide whether to yield a bolt or spend your only roof. |
| 2–11 | A second human can take a neighbour in. One short street, one front. Households can take turns covering duties voluntarily. |
| 12–44 | Two simultaneous crises. Twenty players see two neighbourhoods. Someone at a safe mill can redirect to a weak gate. |
| 45–99 | Three approaches. Nine streets at maximum. Every address remains visible. Keep labels on houses and group the wall strength by site. |

## 7. Fairness and elimination

Scouts freeze the pressure from recent participants. The horn reveals the figures. Account for five seconds of stream lag **and** five seconds of message delivery. The last safe signal and the actual server cutoff are different. All receipts use the game clock. Orders take effect as they arrive, independently for each participant.

A lost approach costs one bolt. A player can lose their household only after voluntarily sacrificing their roof and failing to get inside. An exposed household must reach safety before another watch. A sheltered family may keep serving without rebuilding. Nobody can remove another person's roof, evict a guest or steal an address. A late order never spills into the next raid.

## 8–10. What to build and how to tune it

[System registry and dependencies](systems-index.md) · [Timing, economy, formulas and tuning ranges](balance.md) · [Checkable paper model](balance-check.mjs)

One match owns all households, resources and assault clocks. Renderers receive observable state. Commands pass the same legality checks used for hints. The biggest question is whether one household will volunteer to shelter another. Prove that exchange before expanding art production.

## 11. What counts as winning

Answer the final assault with at least one defence point. Keep a bolt intact and a family alive through the last cold deadline. Dawn arrives early when every survivor is safe after the last impact. Lose the third bolt, lose every household, or leave the last bell unanswered and the town falls.

Show the standing keep, lit houses, held sites and rescued families. A perfect night saves all admitted families and every bolt. A quiet chronicle can read **“17 braced the gate. 08 gave them shelter.”** Personal contribution counts useful defence and successful rescues. A match ends cleanly. The next run changes threats and restores equal means. No permanent advantages.

## 12. Controls, chat and accessibility

Teach one decision at a time. Opening bot line “Claim a house with !join. Watch for the scout flags.” At the shortage “Gate needs 3. !watch G2 defends. !strip G2 costs your roof.” At impact “17 saved the gate. Can anyone !host 17?” The room may post at most once per 20 seconds. Expire stale prompts. The board always carries the important information even when chat replies are off.

- Keep the address and trade on each cottage. When a prepared counter is useful, show the relevant site code at home. `!me` outlines the house and links it to its current order or useful sites. At high traffic, pulse each requested house independently, bound repeats per seat and put only one expanded label on screen. Use Lyv's safe display names or anonymous numbers.
- The optional paired Lyv page shows the owner's two goods, exact production and cold timers, accepted order, contributions and legal commands to type. It is read-only. Keep pairing codes, account identifiers, inventory and receipts out of the broadcast and public bot. No second screen required.
- Combine colour with shapes, static text and an audible equivalent. Reduced motion replaces cart movement with route marks and timed stamps. No frantic tapping or camera shake. Show a shutter and extinguished lamp for a lost family. No graphic injury, public blame or paid revives.

## 13. Acceptance

[System checks](systems-index.md) are release criteria. For the first human test, show the muted sequence with five first-time viewers per orientation. Four must locate 17 and the threatened site in five seconds. In a 20-person delayed rehearsal, seek a spontaneous bed offer and at least 12 distinct people making a second meaningful choice by the third impact. Ask players to explain who earned the extra defender. If nobody can, fix that moment before adding more rules.

## 14. Look and sound

Rookford sits under a slate winter sky. Chalk walls, timber joints, steep thatch and tiny fires pick out each street. A blacksmith's chain swings under the eaves. Bakeries have bread on a shutter. The forest stays dim. At impact the metal snap of the chain, the silence from a shuttered shop and the warm second lamp carry more meaning than an explosion.

Use a high orthographic view with a cutaway roof. Stretch the wall across the top in **both** layouts. Keep the same gate, mill, bridge and numbered streets. Reflow the village under it. At 99 use three by three streets, each with eleven homes and a sign, four columns by three rows wide and three by four tall. When space runs short, hide names first and keep every address. Commands occupy a shallow bottom strip. Limit top information to bolts, raid, clock and immediate danger.

The [interactive board study](board-study.html) is a static illustration of three decisions. Its buttons, captions and downloads sit outside the stream. Production adds physical carts, working shops, marked routes and a dawn transition. Use locally authored effects and the existing effects slider. The first build has no music track.

## 15. Technical approach

Local Lyv Node simulation, one public `scene.walls` snapshot, existing Three.js browser stack with sharp Canvas labels. Publish immediate changes and one-second clock updates. Interpolate the journey locally without deciding hits in the renderer. The room owns identities, input throttling and pause. The game owns addresses, event deadlines and credit. Test fixtures inject a seed, timestamped synthetic chat, manual clock and serializable state. No public clock control.

**[ASSUMPTION]** Target two simultaneous 30 fps OBS outputs on a Windows 11 laptop with a Core i5-1240P, Iris Xe and 16 GB. Aim for 95th-percentile frame time under 34 ms per source, visible frame within 2 s of local load, ≤5 MB added assets and stable memory after three restarts. Measure in the build. Reduce drifting snow and distant detail before shrinking a number. Current design checks run with `node design/gdd/borrowed-walls/balance-check.mjs` and `node design/gdd/borrowed-walls/board-check.mjs`. The second uses local Playwright and Chromium from Lyv's development setup. The HTML itself runs offline in a browser. Runtime gate after implementation is `npm.cmd test` plus both browser checks in the [plan](../../../docs/superpowers/plans/2026-12-27-borrowed-walls.md).

## 16. Originality and provenance

| Material | Direction and review |
|---|---|
| Design, code and illustration studies | Agent-assisted. Project owner reviews before shipping. Study files stay outside the product. |
| Shipped art, sound and text | Original local work or cleared assets. Record source, author or tool, changes, licence and date in the game's asset credits before distribution. Owner reviews any disclosure with release notes. |
| Live generation, music, voice, localization and promotions | No live generation or external model calls. Additional media is outside this build plan. |

## 17. Delivery and risks

**[ASSUMPTION]** One engineer with part-time art and testing help. Allow 3–5 engineering days for deterministic rules, 3–5 for room integration and the first legible rescue, then 5–9 for art, the desk, accessibility and rehearsal. This 11–19 day estimate excludes release work and depends on reuse of Lyv's existing stage and panel.

1. **First playable** — A complete 20-seat second assault with a real delayed order, a failed competing order, rescue and expiry branches. Keep the town local.
2. **Complete siege** — Solo mastery, a failed run and a 99-address match finish from the same rule set. Both layouts stay synchronized through pause, late joins and reconnects.
3. **Rehearsal** — All seven essential systems pass their checks and the recognition and volunteer tests above. If time is short, cut decorative variation. Keep the shared clock, costs, independent agency and both outputs.

The main risks are a dominant sacrifice strategy, a full room that rarely needs one, and a crowded phone view. [The comparison cases](balance.md) and [design tests](pillars.md) say how to distinguish them.

## Decisions and change log

27 December 2026 · v0.1. Selected Borrowed Walls. The scout locks each roster so early volunteers never lose their target when people join. The original 20-person story now uses baker 08. The final bell needs a response, and an exposed household must be housed or repaired before guarding. The top wall stays in both formats to leave room for streets. These decisions replace the corresponding examples in the concept notes.
