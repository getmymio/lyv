# What can one viewer leave behind?

27 December 2026 · Lyv! · [Three concept pitches](../concepts/where-the-wagons-were.md)

**Recommendation — test the two hooks on one wagon.** A viewer can follow the fate of a bell through two scenes. This gives the host a story to tell about a specific player. The biggest uncertainty is whether people care about their next tool before they have seen the second location. Start with a visible preview of that location and see what people predict.

### Decision and evidence limits

- Would a viewer understand what changed with one message? Would they want to send a second?
- Does a group of 99 make collaboration easier or turn it into a race for scarce jobs?
- Can a person with one minute to spare improve someone else’s evening without taking over their home?
- What would earn a repeat session in a catalogue that already has a farm and a co-op shop? [Lyv host guide](../../public/games-help.html)

Assume a six-minute English-language activity in the existing Lyv browser output, no extra viewer purchase, and a small team using local tools. The intended buyers or adopters are hosts. The players are their viewers. If the host needs an ambient overlay while playing something else, prefer a slower optional visit with no guest target. If the goal becomes a paid standalone game, this comparison cannot set a price or forecast demand.

### What the references actually contribute

| Observed mechanic, from each creator | How it changes our design |
|---|---|
| In [Cozy Caravan](https://www.5livesstudios.com/cozy-caravan-presskit), travelling between communities connects crafting with helping residents. | Replace a market transaction with the decision to leave a useful tool behind. Give the road itself a purpose. |
| [Pokémon Pokopia](https://www.nintendo.com/en-gb/News/2026/March/Build-your-paradise-with-these-five-Pokemon-Pokopia-tips--3043390.html) links a habitat to discovering its inhabitants. | Show a tiny clue to who will arrive before a gift is committed. Let a second player change that outcome. |
| [Animal Crossing](https://animalcrossing.nintendo.com/new-horizons/explore/) links neighbours, collections, season and time of day. | Give the channel a recurring calendar of visits. Run dawn to dusk within a stream so a missed day costs nothing. |
| [Palia’s play overview](https://palia.com/news/gpfl-highlights) describes participant rewards, shared cooking and invited plot decoration. Its [harvest update](https://palia.com/news/patch-197) also used several contribution types toward community requests. | Separate ownership from helpful actions. Both players earn recognition. A helper never rearranges someone else’s wagon. |
| [Cozy Grove](https://spryfox.com/our-games/cozy-grove/) ties helping spirits to the appearance and colour of the landscape. | Give every resolved wish a visible before and after that survives a muted stream. Use a moving character or a changed silhouette as well as colour. |

These are first-party accounts of mechanics. They do not show which mechanics caused players to buy or stay. All proposed names, residents, settings, rules and rewards are original working concepts.

### What already competes for the break between games

Steam snapshots retrieved on 27 December 2026. “All” and “English” refer to the review panel shown on that listing. They are different samples. No review-to-sales conversion or audience forecast is justified.

| Comparison | Observable signal | Decision for Lyv |
|---|---|---|
| [LurkBait Twitch Fishing](https://store.steampowered.com/app/2767520/LurkBait_Twitch_Fishing/) | 567 reviews, 87% positive, all. It queues casts per viewer. | Strongest adjacent evidence for a low-effort Twitch action. Acknowledge actions individually, then resolve independent jobs in parallel. |
| [Streamstead](https://store.steampowered.com/app/4884630/Streamstead/) | Four reviews on the detailed listing. Viewers can customise an avatar and relax in a shared scene. | The tiny sample says little about demand. A cosy crowd is already an offered feature. Give the viewer a decision that changes the next location. |
| [Stream Defense](https://store.steampowered.com/app/2277250/Stream_Defense/) | Its listing describes up to 72 chat participants with individual characters. Release timing was listed as pending. | A useful scale comparison. It cannot validate a 99-person layout or released performance. |
| [Cozy Caravan](https://store.steampowered.com/app/2788520/Cozy_Caravan/) | 1,421 reviews, 94% positive, all. | Evidence of favourable reception among reviewers. The single-player travel fantasy still needs a new group decision. |
| [Tiny Bookshop](https://store.steampowered.com/app/2133760/Tiny_Bookshop/) | 5,383 English reviews, 96% positive. A mobile shop matches books to readers. | A particular customer can be more memorable than a production quota. Give the host a specific passenger to follow. |
| [Palia](https://store.steampowered.com/app/2707930/Palia/) | 28,215 English reviews, 88% positive. Home Tours give personal spaces a public audience. | Let the finished scene become a channel postcard. Avoid importing a long personal grind into a short break. |

The live Streamstead listing showed a dated release and reviews, while a cached search result still said it was forthcoming. Only the retrieved listing was used above. A large store audience for a life simulator says little about how many viewers will type into a small chat. The promising niche is a short, hosted game with individually attributable changes. That is a positioning hypothesis, with no defensible market-size figure yet.

### Why the chat version needs different rules

[Glickman and colleagues](https://hcirxiv.org/2018.chiplay.37/) identified latency, screen sharing, agency and divided attention among challenges designing for livestream participation. [Seering and colleagues](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2017/apg.pdf) studied how different participation mechanics affect a viewer's sense of agency. These papers inform what to test. They do not prescribe a command window or player count.

A queue preserves individual input, as in [LurkBait](https://store.steampowered.com/app/2767520/LurkBait_Twitch_Fishing/), but a single global animation queue could make the last player wait through 98 animations. Show the outcome on each wagon immediately. The host can follow one rescue while every other gift resolves beside its owner. Keep target IDs stable when moving the camera. A five-second outbound and five-second inbound allowance is a conservative design assumption for this request. Losing an action at a transition is a risk even when a host enables [low latency](https://help.twitch.tv/s/article/low-latency-video?language=en_US).

### Why this order

Scores out of five are design judgements. Excitement means a visible moment the host can call out. Fit means use of existing chat inputs and browser views. Feasibility includes the cost of authored content. Do not add these scores into a sales prediction.

| Concept | Excitement | Feasibility | Distinctiveness within Lyv | Fit | Reason to pass |
|---|---:|---:|---:|---:|---|
| Where the Wagons Were | 5 | 4 | 5 | 5 | Pass if people never look at the next destination before choosing. |
| Moonpool Ferry | 5 | 3 | 4 | 4 | Pass if exposed pilots feel punished by stream delay. |
| The Last Address | 4 | 3 | 3 | 4 | Pass if the hidden recipes reduce to copying one chat answer. |

**First evidence to collect.** Run with one, two and twenty people before a simulated 99-seat stress check. Compare the same request with and without the next-stop preview. Record how many correctly predict the carried tool, identify a helper, try a second action and ask to visit again. Watch at phone size with sound off. Compare a lag-free run with delayed, duplicated and out-of-order chat. The proposed gate is four of five new viewers explaining the gift correctly and no duplicate rewards. No player research or performance test has been run for these concepts.

The design comparison follows the [GameForge market framework](https://github.com/AlterLab-IEU/AlterLab_GameForge/blob/main/skills/workflows/game-market-research/SKILL.md) and [Deep Research guide](https://github.com/dandaka/skills/blob/main/deep-research/SKILL.md). [GameDev Craft](https://github.com/ndragun92/gamedev-craft) informed the three feature rules, the solo handoff check and the decision to test the gift first.
