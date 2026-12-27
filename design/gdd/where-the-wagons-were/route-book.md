# The keeper’s route book

[Where the Wagons Were](gdd.md) · [Principles](pillars.md) · [Rules and checks](systems-index.md)

## The two hooks

Everyone begins with a lamp. **NEW** is the local craft. **PACK** is what you brought. Give one and keep the other. The displayed ticket identifies the visit. This example uses tickets 1, 2 and 3. A second journey in the same room starts on ticket 4.

| Stop | New craft | If you give NEW | If you give PACK | What changes |
|---|---|---|---|---|
| Fogbound Ferry | Bell | A dog hears the bell. Keep your lamp. | A duck sees the lamp. Keep the bell. | Learn to answer the opposite hook. |
| Silk Orchard | Kite | A pigeon follows the kite. Keep your old tool. | A lamp attracts a moth. A bell wakes a bee. Keep the kite. | Decide if the old tool is worth keeping for the cliff. |
| Lantern Headland | Telescope, typed `scope` | An owl spots a landing. Keep your old tool. | Lamp brings moth, bell brings goat, kite brings pigeon. Keep the telescope. | Choose who rides home and what you do at supper. |

A waiting badge displays what that wagon needs from a partner. If it says **PACK**, a keeper who gave their packed tool can help. Two different packed tools still count as the same side. The correct pairing is always one NEW gift and one PACK gift.

## A host’s rehearsal

**“Wagon 12 heard a bark. Who can answer the bell?”** On ticket 1, wagon 12 sends `!gift 1 bell`. Wagon 07 sends `!gift 1 lamp`, waits at least 0.8 seconds and sends `!lend 1 12`. The dog and duck get separate chairs. Wagon 12 takes the lamp to the orchard. Wagon 07 takes the bell.

**“Grab the oars.”** Give a tool, then send `!row 1`. A crossing takes up to seven game seconds. A matching offer can bring both guests home before the boat lands. At every stop, `!echo` with that stop’s ticket gives an alternative rescue in up to 12 game seconds. After an echo you can still help one waiting neighbour.

**“What did the dog find?”** Look for the clue beside your number or send `!me`. An oar means `!trail 1 boat`. Give people time to read their own clues. Copying someone else’s answer can send them to the wrong place.

## Three ways to take the lead

| After the gift | Chat action | Visible result |
|---|---|---|
| Ferry | `!row 1` | The boat brings the dog or duck across in seven game seconds. |
| Orchard | `!water 2` then `!pick 2` | The tree grows for six game seconds. Queue the pick while it grows or harvest once it is ripe. Unpicked fruit waits until departure. |
| Headland | `!me` then `!beam 3 cave`, `!beam 3 post` or `!beam 3 star` | Select your guest’s sign. A correct beam brings the passenger home in four game seconds. A miss reveals the right destination. It never costs a Hunt strike. |

The owl and moth seek the star. The pigeon heads for the post. The goat knows the cave. These jobs can finish early at departure. After rescue, the guest’s **trail clue** is a different puzzle. A correct beam does not automatically solve the trail.

## A travelling woodland

You can gather anywhere while gifts remain open. Join first, then use the current ticket. Give tools and rescue passengers while gathering. Only one gathering trip can run at once. Each takes six game seconds.

| Build | Ingredients, shown on ticket 1 | Visitor |
|---|---|---|
| `!build 1 pond` | `!fish 1` for a reed and `!plant 1` for a bloom | Duck |
| `!build 1 nest` | `!fish 1` for a reed and `!forage 1` for a berry | Pigeon |
| `!build 1 garden` | `!forage 1` for a berry and `!plant 1` for a bloom | Bee |

Carry one of each material. A finished home spends both ingredients and gives one mark. Refill for the next project. Each keeper can finish one of each home. Visitors, homes and spare ingredients travel across all three stops. Visitors never fill rescue chairs.

## All eight complete journeys

Read each row as three gifts in order. A guest rides home only after that stop’s rescue. The pack changes immediately, even when a rescue falls through.

| Hooks given | Items given | Possible guests | Final pack and task |
|---|---|---|---|
| NEW · NEW · NEW | bell → kite → scope | dog, pigeon, owl | Lamp · Light the table |
| NEW · NEW · PACK | bell → kite → lamp | dog, pigeon, moth | Scope · Spot the last guest |
| NEW · PACK · NEW | bell → lamp → scope | dog, moth, owl | Kite · Raise the banner |
| NEW · PACK · PACK | bell → lamp → kite | dog, moth, pigeon | Scope · Spot the last guest |
| PACK · NEW · NEW | lamp → kite → scope | duck, pigeon, owl | Bell · Ring for supper |
| PACK · NEW · PACK | lamp → kite → bell | duck, pigeon, goat | Scope · Spot the last guest |
| PACK · PACK · NEW | lamp → bell → scope | duck, bee, owl | Kite · Raise the banner |
| PACK · PACK · PACK | lamp → bell → kite | duck, bee, pigeon | Scope · Spot the last guest |

## The nine clues

| Location | First marker | Second marker | Third marker |
|---|---|---|---|
| Ferry | Flour wheel → `mill` | Acorn → `oak` | Oar → `boat` |
| Orchard | Latch → `gate` | Honeycomb → `hive` | Bucket → `well` |
| Headland | Bat → `cave` | Envelope → `post` | Twinkle → `star` |

Use `!trail`, the current ticket and the location word. A player earns one mark per rescue and one per correct trail. Two people can earn marks at the same place. The dish counts that place once. A solo stop needs one location, two keepers need two and a full group needs three.

Cooperative play lets you retry a wrong answer after eight game seconds. **Lantern Hunt** gives contenders one guess per stop. Two misses end your chance to win the lantern. On later stops you can still follow clues for the caravan and retry as a cooperative player. The most successful eligible trackers share the lantern if they tie. Nobody wins it with zero finds.

## Timetable and endings

| Beat | Normal | Relaxed |
|---|---|---|
| Ferry gifts close / leave | 1:40 / 1:50 | 2:05 / 2:17.5 |
| Orchard gifts close / leave | 3:30 / 3:40 | 4:22.5 / 4:35 |
| Headland gifts close / leave | 5:20 / 5:30 | 6:40 / 6:52.5 |
| Final postcard | 6:00 | 7:30 |

The timer starts with the first keeper. Between the gift cutoff and departure, finish rescues or trails. Missing a stop preserves the tool already packed. The next stop has a new ticket.

- **Small supper** — zero or one chair target reached. The guests you saved still come home.
- **Reunion** — two targets reached. The caravan wins together.
- **Lantern procession** — all three targets reached.
- **The cook returns** — find every dish, independent of the chair targets. Lantern Hunt results also resolve separately.

## Staging and sound

Frame the camp as a travelling wooden theatre. At the ferry the wheel, broad oak and boat anchor three clues. Carry those positions into the orchard as gate, hive and well, then into dusk as cave, post and star. Finish in warm window light. Prioritise the number and tool on each wagon. Keep the animal silhouette clear of the command strip. Brass marks the focused keeper, wine marks an unanswered gift and green accompanies a rescue. Text and shape repeat each cue.

Landscape arranges 99 wagons in nine roads of eleven. Portrait turns the roads into columns. Use the same saved state for comparisons. The art check is an unobstructed number and readable next action at 1, 20 and 99, including after reorientation. No scrolling or second screen is needed.

A wooden knock accompanies a move. Two brass bell strikes answer a successful favour. Wrong turns get a short warning. Use the bundled track **Where the Orchard Sleeps** under the streamer's voice. The host selects one sound output and adjusts music and effects separately. A muted viewer still gets the partner link, clue, seat count and ending.
