# Broadcast direction

[Play the demo](https://getmymio.github.io/assets/games/ferry-hungry/play.html) · [Original layout study](board-study.html) · [Game design](gdd.md)

The demo runs simulated chat through the game rules. Try the twenty-cook rescue at 1:08. Stove 17 can send an egg to 12 with `!pass 12`. In the timed example the command arrives at 1:21 and the tray lands at 1:27, five seconds before the burn. Compare the same moment in both orientations. The original storyboard preserves the early layout experiments.

## Read the kitchen in order

1. **Find your pan.** The stove number never moves between banks. The food icon and offer lid describe availability. A locator pulse outlines the stove and shows a safe public label. Let multiple highlights coexist for six seconds. The most recent one receives a detailed line in the water. Keep the earlier outlines.
2. **See what will go wrong.** An open rush carries a jagged hot rim, an exclamation mark and seconds left. If the worst safe trip no longer fits, take that route out of the suggestions. Heat occupies the handle space when necessary. Keep a tiny chef visible at the stove in the production art.
3. **Read the ferry.** Check the special, box supply and departure clock above the kitchen. The skiff shows the regular’s dish, garnish and fan goal. On a matching delivery the guest reacts and a coin confirms the tip. The sign switches to extra passengers once the crew meets the goal.
4. **Act from the bottom.** The dynamic strip contains up to three legal, helpful examples. Show what they do in words. During the rescue, focus on 17 and show `!pass 12`, `!pass 08` and `!finish rice`. After dispatch the strip can return to general suggestions for other cooks. Never advertise a command that nobody can take.

## Native composition

| Region | 1920 × 1080 | 1080 × 1920 |
| --- | --- | --- |
| Departure information | 73 px | 106 px |
| Actions | 69 px | 96 px |
| Water and hatch | 190 px, reduced to 154 px above 54 cooks | 235 px |
| 20 cooks | One row per bank | Three West rows and two East rows |
| 99 cooks | Four rows on each bank | Seven West rows and five East rows |
| Solo | Pantry on the opposite dock | Tall pantry and single large stove |

The HTML5 Canvas 2D stage reserves the water for the ferry, receipts, tray routes and guest. Each shift seed varies the lengths, offsets and finishes of the shared bars. Leave space for stairs or stalls between groups of neighbours. Only bank membership affects travel cost.

At maximum density, show the stove number, ingredient shape and heat on the plate itself. Use approximately 38–46 native pixels for numbers. At smaller sizes include handles where possible, truncating by measured width. Display anonymous numbers consistently, including receipts, podium and chat. Keep active claims in join order. Reflow only at a safe layout boundary on new joins, preserving bank and number. Never reassign someone’s existing stove for balance.

## Motion and emphasis

- Keep the camera fixed. West is always above the water and East below. Row counts adjust to the occupied seats. Reflow bars around the same numbered cooks when switching aspect ratios.
- The carrier launches from the sender, reaches the receiver’s wok, then releases both bowls at the ferry. Preserve a thin route line for the full trip. A single shared receipt appears at due time. Use an origin flash, paired stove borders and a bar in reduced motion.
- During a crowd rush, draw every committed stove and its partner code on demand. Batch coincident carriers by bank pair. Give the closest burn priority over routine dish animation, then the earliest booking. Drop duplicate floating labels before removing functional detail. Never replace the manifest with a celebration.
- At 08 and 12, reserve the icons for rice and noodles. The sample at 17 uses a fried egg. At the final boat, introduce a curved, striped prawn silhouette. Steam, foam and reflections stay below labels.
- On the first join, highlight the cooker and a legal ingredient. Pause keeps the state and remaining times visible. On a missed ferry keep a small cracked ticket beside the next manifest. On host stop show “Shift stopped” with no win. For an eliminated chef show the numbered shutter. Reset removes every old arc, heat ring and title.
- Suggested bot lines are “Breakfast is open. Type !join, then !cook egg.” and “Bridge lifting soon. Crossings take 12 seconds. Try !pass safe.” Keep emergency information on the board because a chat announcement might still be cooling down.

## Original storyboard review method

Run from an isolated Lyv copy with local Playwright and Chrome. Set `LYV_PW` to an absolute Playwright package entry if it is outside the checkout.

`node design/gdd/ferry-hungry/board-check.mjs artifacts/ferry-hungry/study`

The script opens only the design file. It checks 18 frame configurations at a review width, exports native images if a directory is given and checks the surrounding sheet at six widths. It tests bounds and intersection of text, identifiers and command counts. It cannot measure readability after streaming compression, reaction time, frame pacing in OBS or the enjoyment of playing. These remain separate checks in the [system register](systems-index.md).
