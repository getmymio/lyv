# Rage Climber

## Survival brief

Climb a mountain that is disappearing from the bottom up. Spot the next avalanche, build a cushion of ledges and get as many climbers as possible to the summit. A skilled climber reads two ridges, saves stamina for a bad landing and takes the lead when the group can keep up. Faster typing alone cannot finish the climb. The same mountain supports solo escapes and crowded Twitch rounds.

## Core loop

Every few seconds, choose which ridge to climb, which jump to spend stamina on, or where to anchor. A short route order keeps a climber moving through chat delay. Deliberate jumps override it. A well-timed crossing avoids a slide and a brace can save a dangerous position, but neither stops the rising line. Shoving stays optional. Each climber earns their own escape. A fall below the line ends that attempt, including after leaving and rejoining. The host can start a fresh round.

## Encounter plan

- **Base camp** — Wait for an upward command. The first 14 seconds give everyone time to join and read the warning. The first avalanche hits 22 seconds into the climb.
- **Lower ridge** — Reveal seven climbable ledges at a time. A climber at the top of the visible route pulls the camera forward faster. The storm also rises without a leader. Every 18 seconds the exposed side changes after the avalanche. A rope limits a slide to one ledge. Spikes make ice safe but a slide costs two ledges.
- **High ridge** — Shorten the interval between rises at ledges 9 and 18. A slip sets a foothold, letting the next hop onto that ice succeed. Each exposed avalanche adds frost. Three hits freeze a climber out even on high ground. Spend a move on `!rest` to clear one hit when the line is far enough below.
- **Extraction** — The first arrival at 28 starts a 15-second escape window for the remaining climbers. Climbers who reach the summit are safe. If nobody escapes, the last fall ends the round. The leading arrival gets the crown and all who escape share the win.

Live climbs support 1–99 players. The room clock pauses with the host. Commands resolve on arrival with an individual 800 ms cooldown. Recorded turn-based climbs retain their original rules.

Ask for `!route` in chat, or check **Next move** on the private player panel. **Next step** gives the exact command to send, including the direction when it matters. When the safest move is to stay anchored, the panel omits the command. Another move would cancel the anchor.

Once ledge 28 is visible, the guide recommends the cheapest jump that reaches it immediately. Use `!hop` from 27, `!vault` from 26 with two stamina, or `!dash` from 25 with four. Either ridge is safe at the summit. Send the jump early so it arrives before the rescue window closes.
