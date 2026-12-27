# Broadcast direction

[Open the interactive storyboard](board-study.html) · [Return to the game design](gdd.md)

The sheet is an illustrated explanation of the decision and space budget. It has three fixed moments, three room sizes and two aspect ratios. The review buttons sit outside the game. The production renderer should add motion, depth and materials without changing the legibility of the decisions.

## Read the kitchen in order

1. **Find your pan.** The stove number never moves between banks. The food icon and offer lid describe availability. A locator pulse outlines the stove and shows a safe public label. Let multiple highlights coexist for six seconds. The most recent one receives a detailed line in the water. Keep the earlier outlines.
2. **See what will go wrong.** An open rush carries a jagged hot rim, an exclamation mark and seconds left. If the worst safe trip no longer fits, take that route out of the suggestions. Heat occupies the handle space when necessary. Keep a tiny chef visible at the stove in the production art.
3. **Read the ferry.** Pin the current special and its remaining boxes on the ferry sign. Show the actual departure countdown. At a single stove show real meals first, then gold once both actual meals have landed.
4. **Act from the bottom.** The dynamic strip contains up to three legal, helpful examples. Show what they do in words. During the rescue, focus on 17 and show `!pass 12`, `!pass 08` and `!finish rice`. After dispatch the strip can return to general suggestions for other cooks. Never advertise a command that nobody can take.

## Native composition

| Region | 1920 × 1080 | 1080 × 1920 |
| --- | --- | --- |
| Departure information | 83 px single line | 118 px over two lines |
| Actions | 84 px across three groups | 116 px with labels below commands |
| Water and hatch | 164 px centred between docks | 243 px between docks |
| 20 cooks | Up to six per row on each bank | Up to three per row on each bank |
| 99 cooks | Eleven columns, five West rows and four East rows | Same assignments with taller stove faces |
| Solo | Pantry on the opposite dock | Tall pantry and single large stove |

The water is playable space. Show the approaching vessel, tray route and ticket there. Across 99 seats the baseline keeps about 85% of the landscape and 88% of the portrait for the harbour. Input order and flight cost use bank membership, never distance on screen. A room of 2–11 uses the far dock for the pantry. If the whole room is West on the last boat, the first half rewards early planning and the second half shortens every local handoff.

At maximum density, show the stove number, ingredient shape and heat on the plate itself. Use approximately 39–40 native pixels for numbers. At smaller sizes include handles where possible, truncating by measured width. Display anonymous numbers consistently, including receipts, podium and chat. Keep active claims in join order. Reflow only at a safe layout boundary on new joins, preserving bank and number. Never reassign someone’s existing stove for balance.

## Motion and emphasis

- Keep the camera fixed. West is always above the water and East below. Use a stripe and anchor mark for West and dots and a buoy for East so colour alone carries no rule.
- The carrier launches from the sender, reaches the receiver’s wok, then releases both bowls at the ferry. Preserve a thin route line for the full trip. A single shared receipt appears at due time. Use an origin flash, paired stove borders and a bar in reduced motion.
- During a crowd rush, draw every committed stove and its partner code on demand. Batch coincident carriers by bank pair. Give the closest burn priority over routine dish animation, then the earliest booking. Drop duplicate floating labels before removing functional detail. Never replace the manifest with a celebration.
- At 08 and 12, reserve the icons for rice and noodles. The sample at 17 uses a fried egg. At the final boat, introduce a curved, striped prawn silhouette. Steam, foam and reflections stay below labels.
- On the first join, highlight the cooker and a legal ingredient. Pause keeps the state and remaining times visible. On a missed ferry keep a small cracked ticket beside the next manifest. On host stop show “Shift stopped” with no win. For an eliminated chef show the numbered shutter. Reset removes every old arc, heat ring and title.
- Suggested bot lines are “Breakfast is open. Type !join, then !cook egg.” and “Bridge lifting soon. Crossings take 12 seconds. Try !pass safe.” Keep emergency information on the board because a chat announcement might still be cooling down.

## Review method

Run from an isolated Lyv copy with local Playwright and Chrome. Set `LYV_PW` to an absolute Playwright package entry if it is outside the checkout.

`node design/gdd/ferry-hungry/board-check.mjs artifacts/ferry-hungry/study`

The script opens only the design file. It checks 18 frame configurations at a review width, exports native images if a directory is given and checks the surrounding sheet at six widths. It tests bounds and intersection of text, identifiers and command counts. It cannot measure readability after streaming compression, reaction time, frame pacing in OBS or the enjoyment of playing. These remain separate checks in the [system register](systems-index.md).
