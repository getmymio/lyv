# A builder that works through Twitch chat

Lyv! · 27 December 2026 · [Three concept pitches](../concepts/millwater.md)

**Recommendation — prototype Millwater first.** Test whether viewers recognize buildings they own and understand who helped the neighbours. The promising part is the reaction when a short command changes the prospects of a whole street. Nobody has tested that reaction yet.

## Questions and scope

- Which strategy decisions survive when the player can only send a few words?
- What can a viewer already do in other Twitch city games?
- Does a city support one owner without automation making all their decisions? Can 99 people see what changed?
- Can a viewer still act on information five seconds old?

This is a desk study of games, manuals, developer accounts, product pages and audience research. The shortlist assumes a local Lyv browser source, no extra player login, no separate purchase and a host who can narrate or simply watch. Session length, art direction, costs and scoring are proposals.

## What to borrow from the references

| Observed decision | What it changes in the pitch |
|---|---|
| [Civilization VI](https://store.steampowered.com/app/289070/Sid_Meiers_Civilization_VI/) gives districts, improvements and wonders their own spaces and benefits. | Scarce ground-floor space matters. Give players a reason to keep a useful old industry when taller housing becomes available. |
| The [SimCity manual, pp. 6–7](https://akamai.cdn.ea.com/eadownloads/u/f/manuals/GAME-SIMCITY/SimCity_2013.pdf#page=6) connects roads to building density and shows how congestion slows services. | Make a street upgrade visibly open several neighbouring floors. Use local service symbols to explain vacant homes. |
| The [Anno 1602 retrospective](https://www.anno-union.com/25-years-of-anno/) describes choosing a starting island for space and fertility, then expanding as residents demand more. | Productive riverbanks should present a hard choice between food, power and housing. Supply moves automatically. |
| [Anno 1800’s workforce design](https://www.anno-union.com/devblog-working-conditions/) keeps demand for farmers as higher residential classes appear. | A new technology should preserve at least one use for earlier buildings. Fit the generator without erasing the mill. |
| [Timberborn](https://mechanistry.com/press/timberborns-fourth-major-content-update-brings-you-limitless-builds-expanded-factions-and-caffeinated-beavers) makes changing the river and preparing for drought part of settlement planning. | In The Land We Made, drained land creates permanent operating costs. Draw the waterline so the cost is easy to anticipate. |
| [Against the Storm](https://eremitegames.com/time-is-money-update/) makes timed challenges optional and ties them to a meaningful reward. | Allow an ambitious building owner to accept a loan with consequences. Keep ordinary construction accessible to a late entrant. |

## Market and audience

A streamer already has several ways to let viewers build or appear on screen. The links below describe product capabilities. They do not establish active usage, commercial success or retention.

| Comparable | What the maker describes | How to compete for those viewers |
|---|---|---|
| [Stream Town](https://streamtown.itch.io/streamtown) | Chat-controlled characters, role changes, building placement and technology votes. | Give every player a working piece of the economy and let the resulting skyline unlock technology. |
| [Channel City](https://twitch-tools.panda-core.net/guide/channel-city) | Shared currency from tapping, player progression, houses and a chapter campaign. | Reward solving an actual shortage. Message volume should have little value. |
| [Viewer Town](https://www.streambreak.tv/viewertown/) | A house and resident represent a member of the community. | Attach a measurable service to the house and credit the owner on the street they improve. |
| [Streambrick](https://streambrick.app/) | A browser yard, collaborative building, personal plots and an OBS view. | Keep personal ownership while allowing participation entirely from Twitch chat. |

**Reach.** In April 2024, Ubisoft reported [over four million Anno 1800 players](https://www.anno-union.com/happy-birthday-anno-1800-2/). In March 2026, Mechanistry reported [over one million copies of Timberborn sold](https://mechanistry.com/press/lumberpunk-city-builder-timberborn-launches-into-1-0-with-new-features-bonus-content-more). These are separate publisher figures measuring different things. They demonstrate interest in full-length builders. Neither number predicts how many people will play a six-minute Twitch game.

**Distribution.** Offer a guided rehearsal inside Lyv and a short before-and-after clip on the game page. Show a dim street, the two chat messages, then lit windows. The strongest first audience to test is a small community whose viewers already enjoy naming things in the stream. A second audience is strategy streamers who like explaining why a city stalled. No data on the number of eligible channels, adoption or repeat play was available. A revenue or market-share forecast would be guesswork.

**What could disprove the idea.** Participants may prefer controlling a recognizable character. An owner might care about their tower and ignore its effects on others. A whole-city view can make the cause of a local failure hard to read. Test those risks before planning more systems.

## Five seconds of delay

[Glickman and colleagues, CHI PLAY 2018, pp. 5–6](https://joseph.seering.org/papers/Glickman_etal_2018_Design_Challenges.pdf#page=5) describe committing to future events as one way to accommodate stream latency, and the difficulty of making one screen serve many people. [Twitch’s low-latency guide](https://help.twitch.tv/s/article/low-latency-video?language=en_US) describes a setting that reduces broadcast delay. Plan around the requested delay even if that setting is enabled.

A forecast appears at 0 seconds. A viewer sees it at 5, thinks for 8, sends at 13 and the simulation receives it at 18. A 30-second forecast leaves 12 seconds before the event. A 15-second construction job would finish too late. **Let a production switch affect the next service update within two seconds.** Give new construction at least 45 seconds of notice. Keep late projects useful after the event. This is a timing budget, not a measured Twitch latency distribution.

[Twitch documents account-dependent chat limits](https://dev.twitch.tv/docs/chat/#rate-limits). At 99 players, a bot that announces every single action risks crowding out conversation. Use local roof pulses for acknowledgements. Combine notices about citywide shortages and queue personal lookups. A single player must be able to join, choose a building and see it operate without waiting on a bot reply.

## Arithmetic check of the recommended concept

This is a deliberately small capacity calculation. It covers every integer population from 1 through 99. It is **not a gameplay simulation**. It excludes network flow between wards, geography bonuses, time to build, player churn, labour choices and the separate tram objective.

1. For a fresh match, distribute players evenly over the fewest wards that can hold them, at most eleven per ward. Joining later never moves an existing owner.
2. In a ward with `n` owners, assume one basic serviced floor per owner. Independent allotments, hearths and paths provide this minimum. Target two occupied floors per owner on average. One player may expand to three while another keeps one.
3. A specialist supplies three extra units of bread, power or street access. A matching upgrade adds three more. Count a utility only in the mode currently selected. If fewer than three players are present, municipal annexes bring the number of production sites up to three. The solo player still has to choose a service and build extra housing.
4. For a balanced starting mix, distribute the production sites as evenly as possible across the three services. For each ward, served floors equal `min(built floors, n + 3 × bread sites, n + 3 × power sites, n + 3 × access sites)`. Treat each upgrade as one more site of that type. Start the comparison with enough floors built. Improve whichever service is lowest until the target is reached.

| Players | Ward sizes | Housing alone | Even mix before upgrades | Target | Extra upgrades to reach target |
|---:|---|---:|---:|---:|---:|
| 1 | 1 with two annexes | 1 | 2 | 2 | 0 |
| 2 | 2 with one annex | 2 | 4 | 4 | 0 |
| 5 | 5 | 5 | 8 | 10 | 1 |
| 11 | 11 | 11 | 20 | 22 | 1 |
| 20 | 10 + 10 | 20 | 38 | 40 | 4 |
| 50 | 5 wards of 10 | 50 | 95 | 100 | 10 |
| 99 | 9 wards of 11 | 99 | 180 | 198 | 9 |

**What changed.** All 99 population sizes have a solution under these assumptions. Ten sizes meet the housing target with no specialist upgrades. Twenty players need four upgrades because each ten-person ward has two scarce services. Ninety-nine players need nine upgrades, one per ward. These uneven difficulty steps are a reason to test the busiest wards and groups of four. Put surplus-sharing links and the tram objective in the first rehearsal. Never assume a larger crowd is automatically harder.

**Money.** I also ran the local Game Economy Design skill’s `simulateStages` function on a six-minute example. Three two-minute periods bring four basic construction credits each. Example spending is four, five and four credits. Without startup funding the period balances are 0, −1, −1. Giving two starting credits changes them to 2, 1, 1. With two additional service credits in each of the last two periods they become 2, 3, 5. Use a two-credit opening grant so everyone can build immediately. Give successful services extra funds for optional improvements. These are period totals. They do not establish that money arrives before a specific command.

## What to test next

| Risk | Proposed rehearsal | Decision rule |
|---|---|---|
| The first decision is cosmetic | Have one player try a mill opening, then a depot opening on the same seed. | Both must be winnable and require different second investments. |
| An upgrade rush starves the city | Send 99 simultaneous floor requests, duplicate ten and delay a third of the messages. | No double charge or eviction of a previously supplied household solely because someone queued construction. |
| The map is unreadable | Use the same 1, 20 and 99 player snapshots in 1920 × 1080 and 1080 × 1920. Mute the clip. | At least four of five new viewers should locate their roof and name its missing input within ten seconds. |
| Players cannot see how they helped | Compare a brief owner tag on the receiving building with a generic score increment. | At least four of five should name who supplied the last three newly lit floors. |
| One absent specialist stalls a ward | Have its only depot owner leave, then send a late join. | A civic fallback or a second owner must be able to restore access without moving any original owner. |
| The concept fails to retain a room | Invite a small group of willing hosts to run one match and offer an unprompted repeat. | Record repeat hosts, repeat viewers and the reasons players stopped. Five streams would guide another iteration, not estimate market size. |

Methods adapted from [Deep Research](https://github.com/dandaka/skills/blob/main/deep-research/SKILL.md) and [GameForge market research](https://github.com/AlterLab-IEU/AlterLab_GameForge/blob/main/skills/workflows/game-market-research/SKILL.md), alongside the local brainstorming, GameDev Craft and economy guidance. No interviews, live broadcasts or human playtests were conducted.
