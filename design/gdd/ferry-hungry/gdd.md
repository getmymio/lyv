# Ferry Hungry

**Lyv! · Game design v0.2 · 28 December 2026 · Harbour kitchen**

[Play the demo](https://getmymio.github.io/assets/games/ferry-hungry/play.html) · [Original layout study](board-study.html) · [Rules and timing](balance.md) · [System checks](systems-index.md) · [Build plan](../../../docs/superpowers/plans/2026-12-27-ferry-hungry.md)

> “Eight has the rice. Twelve is about to burn the noodles. Seventeen, where are you sending that egg?”

## 1. Overview

**Each viewer runs a stove on a floating night market. Throw your pan to another cook to get two dinners onto the departing ferry, or finish one by yourself.** Feed the last sailing and at least one earlier boat to win.

| Decision | Specification |
| --- | --- |
| Format | Cooperative, continuous service for 1–99 people. One cook and one pan each. |
| Time | Three 110-second sailings, 5 min 30 s from first join. No turn locks. |
| Controls | Typed Twitch messages only. Local simulated chat in Lyv Rehearsal. The streamer may play or narrate. |
| Board | One harbour per output, every cook present at once. Landscape 1920 × 1080 and portrait 1080 × 1920 share one authoritative clock. |
| Engine | Local Lyv Node.js room and HTML5 Canvas 2D with bundled WebP artwork. No extra service or player app required. |
| First audience | A streamer with one early regular, a pair of friends, a drop-in crowd and a viewer who arrives during the last minute. |

**Why this one.** [Cakequake and Kitchen Mutiny](../../concepts/ferry-hungry.md) offered a spectacular shared object or an individual champion. The ferry gives a spectator a much smaller question they can answer with one message. Who needs my egg? Choosing a numbered partner makes a recognisable story even when 97 other people are cooking. The [comparison study](../../market-research/ferry-hungry-2026-12-27.md) explains the alternatives.

**Approach.** A communal production line would give the slowest station control of everyone’s dinner. Independent restaurant scores would remove the need to notice a neighbour. A personal pan with an open offer lets either cook act while preserving a solo route. The menu, flight and recovery rules below take precedence over the earlier pitch.

## 2. Design pillars

Find your own cook. Finish a stranger’s dish. Read the arrival time before committing. Make each sailing change a decision. The [four pillars](pillars.md) include exclusions and the human test for each.

## 3. Player fantasy

You run a tiny stall on the breakwater. The hinged bridge lifts to let a fishing boat through. You hook the pan into a spring launcher and send two fried eggs across the channel. A cook you met twenty seconds ago catches them in a wok. A pair of bowls lands on a ferry and a ticket prints with both of your numbers.

A beginner learns to feed one passenger. A regular spots shortages, keeps a pan back for a friend and knows when a short local pass beats a lucrative crossing. The streamer gets time to call the play while the tray is moving.

## 4. Core loop

**Read the menu, start a pan, pick a partner or a pantry finish, watch dinner land, then cook for the next shortage.** The pressure comes from approaching departures and heat chosen by the cook. Every arrival changes the passenger count. A failed pass leaves the food available for another decision.

- In the first five seconds after joining, look for the lit number, the matching ingredient sign and the bottom command strip.
- During the next eight seconds of prep, watch your cook take two portions to the hotplate. You can call the finish early. An ordinary open pan also invites another chef to make the first move.
- Every 15–30 seconds, choose what to do with a batch. Each service bell frees one or two stoves. A newcomer can always see what the kitchen still needs.
- At departure, passengers wave from the rail or wait under the rain shelter. The next ferry comes straight in. At the final horn, show the outcome, one rescue and the closing receipts. A fresh shift clears everything. The [board notes](broadcast.md) describe where to place the feedback in each state.

### The first minute, solo

| Server time | What happens with 5 s video, 3 s to type and 5 s chat |
| --- | --- |
| 0:00 | `!join` claims stove 01. Its sign offers eggs and rice. The ferry needs two passengers. |
| 0:13 | `!cook egg` arrives. Two eggs crack into the pan. |
| 0:21 | The eggs are ready. The pantry shows `!finish rice` and a projected finish time. |
| 0:34 | The cook commits. The small prep hatch opens. |
| 0:48 | One meal lands. A boxed lunch may also board for the special. The sign still asks for a second real plate. |
| 1:01 | The next cook order arrives. A second pantry dish can land at 1:36, leaving 14 seconds. |

### The first difficult choice, twenty cooks

At **1:08** in breakfast, the boat needs five more passengers. Stove **17** has eggs. Stove **08** has rice for the special, worth two bowls and one boxed lunch. Stove **12** has noodles on a rush with 24 seconds left. A help marker appears beside 12. The last boxed lunch sits on the rail.

| Choice by 17 | At the serving hatch | Consequence |
| --- | --- | --- |
| `!pass 08` | Two meals and the last box if still available | Three passengers board. Twelve must get help or cool down. |
| `!pass 12` | Two noodle bowls | Both cooks score. Twelve gets the rush tip. Seventeen earns a rescue. The box stays available. |
| `!finish rice` | One bowl 14 seconds after commitment | No partner needed. Both offers stay open. |
| `!pass safe` | Match a legal pan, otherwise take a legal pantry finish | One message covers a busy kitchen. The game chooses the partner. |

For the rescue, 17 sees the problem at 1:13 and sends at 1:16. Lyv accepts at 1:21. The launcher fires and the other cook catches without typing. At 1:27 the ferry reads **37/40** and a receipt shows **17 + 12 · noodles · 5 s to spare**. The pan would have burned at 1:32. This is the fixture for the [board study](board-study.html).

## 5. Rules of service

### Learn four messages

| Message | Result |
| --- | --- |
| `!join` | Claim a stove or return to the same one. |
| `!cook egg` | Offer a batch. Alternatives are `rice`, `noodles` and `prawn` when shown. |
| `!pass 12` | Match 12’s open pan if the ingredients make a menu dish. `!pass` finds a partner. |
| `!finish` | Complete one legal dish by yourself. Add an ingredient to specify the pantry choice. |

### Advanced control

| Message | Result |
| --- | --- |
| `!cook egg hold` | Keep the batch private. You can still initiate a pass or finish it. A small lid indicates that others cannot take it. |
| `!garnish herb` · `!garnish chili` · `!garnish lime` | Season your own pan during prep or while open or held. Change it until you commit. Your queued pass or finish stays in place. |
| `!cook egg herb` · `!rush egg herb` | Season an open batch as you start it. For a covered batch, use `!cook egg hold` then `!garnish herb`. |
| `!pass 08B` | Target the exact batch letter when 08 has just changed pans. |
| `!pass safe` | Authorise a solo fallback only if matching fails. |
| `!rush noodles` | Once per sailing, start an open high-heat batch. It has a 32-second fuse after prep. |
| `!cool` | Discard your own unresolved rush. Save the apron. The rush attempt stays spent. |
| `!me` · `!help` · `!score` | Locate your cook, learn legal orders or see your own result. Never require a bot reply to play. |
| `!game leave` | Park your stove. The clock and existing obligations continue. |

Leave 0.8 seconds between accepted moves. During prep a cook can queue one finish or pass. A replacement before readiness wins. A queued finish takes the pan before public matching opens. A queued pass is evaluated once when ready. All commands use the same rules in rehearsal and live play.

### The passenger in the skiff

Each crossing brings a regular to the bar. Gen likes herbs, Kai likes chili and Hana asks for lime. The shift seed picks who arrives first. Everyone visits once. They order fried rice on the first two boats and egg noodles on the third. On the first boat the guest and the ferry want the same dish. Later you decide between a special for the lunch boxes, a regular’s request for tips or saving a neighbour’s hot pan.

When Gen asks for fried rice, start `!cook egg herb` and queue `!finish rice` or pass to a rice cook. Each contributor who seasoned their own pan correctly earns one extra tip on delivery, once per crossing. Enough different cooks win extra passengers. Five matching cooks bring three aboard in a twenty-cook kitchen. A solo cook can delight the guest alone but must still land two actual meals.

### Three arrivals, one unbroken shift

| Time | Boat and change | Choice created |
| --- | --- | --- |
| 0:00 | **Breakfast tram**. All launchers take 6 s. Fried rice is the special. | A safe local introduction. |
| 0:35 | A noodle cart docks. Egg noodles join the menu. | An egg can now feed either recipe. |
| 1:26 | Buoys light and a warning shows the bridge lifting in 24 s. | Finish a quick crossing or prepare the coming special. |
| 1:50 | **Market ferry**. Across the channel now costs 12 s. Same-pier service stays 6 s. Egg noodles are the special. | Take the long route for a box or the short one to beat a burn. |
| 2:45 | The fishmonger opens. Prawn rice joins the menu. | A rice pan now has two partners too. |
| 3:16 | The galley signals that it will move to the other bank in 24 s. | Read the next boarding ramp before cooking. |
| 3:40 | **Last boat**. Prawn rice becomes the special. At first the galley faces East. | An East-only pair lands in 6 s. A West-only pair takes 12 s. A crossing costs 12 s. |
| 4:11 | Signal the final galley swing. | A near route is about to become the long one. |
| 4:35 | The galley faces West. | East and West local costs reverse. Crossings stay at 12 s. |
| 5:30 | Last legal arrivals land, then the terminal clock stops. | Read the final manifest and highlights. |

The pantry always takes 14 s, including delivery. Unlocks happen on the clock for every room size. Menus grow, so a normal egg never becomes useless. A reservation keeps its original duration even if the bridge rises during flight.

### Risk, loss and recovery

A standard pan cannot burn. A rush can earn its owner a double tip on a partnered delivery. A solo sailing pays the same for a rush finished as the special. Otherwise a pantry finish pays ordinary credit. A failed rush leaves a scorch on **that cook’s** apron. Two scorches shutter that stall through the end of the shift. Only its owner can start or discard a rush. A missed chance, an idle neighbour or a normal dish never directly inflicts a scorch.

Eliminated players keep their receipts and number. They cannot make a new cook by leaving. One remaining cook can still finish from the pantry. If every claimed stove is shuttered, the shift ends immediately in defeat. A parked cook is absent, distinct from an eliminated cook.

## 6. Formulas and numbers

One pantry meal feeds one passenger. A pair feeds two. A matching special may add a finite galley box. Guest rewards add passengers independently. Two actual meals are always required for a successful boat. At a full, stable opening, the targets for 1, 20 and 99 cooks are **2, 40 and 198** respectively. Gold adds a stretch goal. [Balance and worked examples](balance.md) specify every deadline, tie and credit.

## 7. Edge cases

The first accepted join starts time. Waiting costs nothing. Pausing freezes every clock. A parked chef retains their pan and risks. In-flight food arrives even if a cook leaves. A successful match consumes exactly two pans. A failed targeted request never silently spends food elsewhere. Arrivals at a deadline count before that deadline closes. [The event order](balance.md#settlement-order) governs simultaneous commands, quiet departures and stale batches.

## 8. Dependencies

The Lyv room owns identity, ordering and pause. The game owns recipes, stoves, flights, manifests and settlement. The public snapshot feeds both cameras and safe announcements. The player panel adds personal detail after pairing. A disconnected browser can reconstruct every active flight from its timestamps. No renderer awards points.

## 9. Tuning

Change the [named values](balance.md#tuning-sheet) together. The launch target is a useful decision after a 13-second round trip. Preserve at least five seconds of slack on the introductory pantry rescue. The 0.8-second throttle limits repeat inputs. Nothing requires a cook to type at that speed.

## 10. System boundaries

The [systems index](systems-index.md) assigns the rules, inputs, outputs, test methods and dependencies. The first build should prove one voluntary rescue, one failed race for a pan and one safe solo finish before adding production artwork.

## 11. Progression and rewards

Each boat teaches a choice, then tests it in a harder kitchen. There is no permanent advantage. Tips, partners and rescues last one shift. A golden ticket records an exceptional departure. The win condition always requires the last boat and at least one earlier success. Losing the first two removes the team win, but keeps a clearly labelled **last chance for gold** and personal honours available until the end. Show this honestly as soon as the second boat leaves.

For another shift, reset all counters and stoves. The host can call a different social challenge, such as feeding every guest without losing an apron. A later version could rotate menus after the fixed game has tested well.

## 12. Access and comfort

Single-line commands, no rapid repeats, no handwriting or precise input. Pair a glyph and a word with every important colour. Use a cracked border and seconds for heat, a lid for held food, linked handles for committed food and a shutter for elimination. Show persistent numbers plus handles at manageable sizes. Respect anonymous labels. Reduced motion replaces arcs with origin and destination pulses and a progress line. Every sound has a visible equivalent.

An optional paired player page shows exact timers, remaining rush, queued instruction, incoming food, garnish, guest order, tip status, service history and points. It has no gameplay buttons. A viewer with only the stream and chat must be able to win.

## 13. Acceptance

Run the [system checks](systems-index.md) in an isolated Lyv copy with synthetic identities. Verify a complete win, defeat, pause, restart, late arrival, elimination, reconnect and the same moment on both screens. Observe human comprehension separately. A green test suite cannot establish that strangers enjoyed cooperating.

## 14. Direction

**A harbour kitchen from breakfast to last orders.** Sunlit water gives way to a busy pier and a lantern-lit night market. Chefs stand shoulder to shoulder along wooden bars. Break the frontage with gaps between groups, stagger the depth of the counters and vary their lengths. Keep both banks and the water visible through every departure.

**Animated cooks.** A cook, numbered sign and pan share one place at the bar. The cook stays put while ingredients and trays travel. Follow the tray from one pan to the other and on to the ferry. The guest reacts with a coin when a matching order arrives. Preserve the numbered signs and hot-pan timers even at 99 cooks.

**Sound.** A two-part chopping cue becomes two ceramic knocks on a pair. A small rattle warns of heat. The boarding horn resolves the scene. Limit simultaneous impacts, let the host set effects level, and keep unselected outputs silent. Start with original effects only.

## 15. Technical approach

Lyv runs the shift on one Node.js timeline. The HTML5 Canvas 2D stage draws both native layouts from the same public snapshot. A seed fixes the guest order and counter variation for that shift. The renderer can reflow a bar without changing stove ownership, routes or flight times. See the [broadcast notes](broadcast.md) for layout and the [original build plan](../../../docs/superpowers/plans/2026-12-27-ferry-hungry.md) for the integration sequence.

Target two simultaneous 30 fps outputs on a Windows laptop with a Radeon 780M-class integrated GPU. Measure the 95th percentile across 60 seconds at 99 cooks. Aim for combined render work under 25 ms, frame intervals at most 34 ms and first useful picture within two seconds from warm local assets. Treat these as proposed gates.

## 16. Originality and content

[Cuisineer](https://store.steampowered.com/app/1963570/Cuisineer/) informed the expressive food and cooks. [Dave the Diver](https://store.steampowered.com/app/1868140/DAVE_THE_DIVER/) informed the contrast between bright waterfront scenes and evening service. [Touhou Mystia’s Izakaya](https://store.steampowered.com/app/1584090/) inspired the intimacy of a shared counter and the pleasure of remembering a regular’s tastes.

The cooks, food, props and three harbour scenes are original AI-generated artwork prepared for Ferry Hungry. Six local WebP files supply the images through `public/games/ferry-hungry-models.js`. The browser draws them locally. No generation service runs during play.

## 17. Scope and milestones

1. **Rules proof.** A cook can opt in, pair or take the pantry route. A delayed rescue lands once. No final art needed.
2. **Full rehearsal.** Three sailings with a real clock, reconnect, all outcomes, crowd scaling and chat acknowledgement.
3. **Broadcast review.** Equal public state across both orientations. Solo, twenty and ninety-nine cooks readable. Device and human checks recorded separately.
4. **Launch candidate.** Desk, personal page, help, effects, original art, fallback and performance checks. Publication requires its own release step.

Keep all nine core systems in [the register](systems-index.md). If time tightens, defer the richer lighting and effects first. Rotating recipe campaigns and cosmetics wait. One lead owns the release decision. The major risks are late ambiguity, uninteresting solo cooking and visual overload at 99. The acceptance checks for these risks take priority over decoration.

**Change record.** Version 0.2 introduces the shared bars, three harbour scenes, guest orders and the [playable demo](https://getmymio.github.io/assets/games/ferry-hungry/play.html). The first specification fixes the menu clock, protects queued choices, adds `!pass safe`, limits rush attempts, requires two real plates and prevents the second passenger from disappearing when a contributor goes quiet. The original brainstorm remains available for comparison.
