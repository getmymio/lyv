# A Twitch boss fight worth replaying

Lyv! · Research for [three candidate games](../concepts/boss-catch.md) · 27 December 2026

## Recommendation

Test **Boss, Catch!** with one streamer and one viewer first. The most promising moment is the streamer catching a named opponent, firing them back, then discovering the opponent planned the return trip. The viewer gets to tell the story in the first person. The streamer gets a visible decision, a mistake and a chance to adapt.

The broad premise already exists. [One Troll Army](https://store.steampowered.com/app/438680/One_Troll_Army/) lets the host fight with a giant while Twitch chat controls enemy units. An [independent Twitch Chat Avatar Overlay](https://el-tutsi.itch.io/twitch-chat-avatars/devlog/468807/chat-vs-streamer-mode) lets viewers attack the streamer with a command and gives the host a periodic counterattack. The distinctive bet here is that **getting caught can be the attack you wanted**.

## Questions and scope

- What does an individual viewer control that would change the result if they chose differently?
- What makes the giant fun to play while the streamer talks to chat?
- Can the same rules put one viewer in a real duel and keep 99 bodies legible?
- Can a viewer make a successful prediction with five seconds of command delay?

This is a possible game inside Lyv!, aimed at variety streamers, small regular crews and raiding communities. Assume the streamer occupies a separate boss slot. All design numbers are proposals unless attributed. No assumption of a paid game, new account, extension or second device.

## What the comparisons change

Store review counts below are snapshots of the listings retrieved on 27 December 2026. Each row identifies the scope displayed. These figures measure posted reviews. They do not measure current Twitch usage, sales or likely Lyv adoption.

| Comparable | What the source shows | What to take into the design |
|---|---|---|
| [Stick Fight](https://store.steampowered.com/app/674940/Stick_Fight_The_Game/) and [Landfall’s press kit](https://landfall.se/stick-fight-press-kit) | Physics fighting for 2–4 players. 52,721 English reviews in the retrieved listing. | Preserve the immediate comedy of an impact. Replace twitch aiming with a plan selected before launch. Give the fighters and arena their own silhouettes. |
| [One Troll Army](https://store.steampowered.com/app/438680/One_Troll_Army/) | One giant, direct chat unit control, fort upgrades. 1,502 reviews across languages. | Start with the giant and one attacking unit. Cut the building economy. Let the host choose how a caught fighter comes back. |
| [Stream Avatars](https://store.steampowered.com/app/665300/Stream_Avatars/) and [its boss command](https://docs.streamavatars.com/stream-avatars/commands/minigames-and-fun-commands/boss) | Persistent viewer identity on a stream and a shared boss activity. 1,326 English reviews. | Give each person a stable number, a silhouette and a way to find themselves. Put the host in the opponent's role. |
| [Marbles on Stream](https://store.steampowered.com/app/1170970/Marbles_on_Stream/) | A chat command gives a viewer a physical entrant. 1,652 English reviews. | Let a short first message put someone into motion. Offer another meaningful decision after launch. |
| [King of the Castle](https://store.steampowered.com/app/1839880/King_Of_The_Castle/) | The host plays the monarch. The listing specifies a minimum of four players. 1,419 reviews across languages. | Make the host a character people can blame, tease and outsmart. Keep every essential action possible with a single viewer. |
| [Choice Chamber](https://store.steampowered.com/app/359960/Choice_Chamber/) | Chat changes the action game during play. 123 reviews across languages. | Let the physical consequences of a choice change the next shot. Avoid requiring a majority. |
| [ROUNDS](https://store.steampowered.com/app/1557740/ROUNDS/) | The loser gets a counter-building upgrade in a one-on-one fight. 27,118 English reviews. | Let an interrupted attack set up a different counter. Avoid permanent damage upgrades for early leaders. |
| [Heave Ho](https://store.steampowered.com/app/905340/Heave_Ho/) | Players grab one another and swing in chains. | Give two people credit for one absurd outcome. Make the flyer volunteer before a teammate can launch them. |
| [CHAT CHAMPIONS](https://store.steampowered.com/app/1232060/CHAT_CHAMPIONS/) | Viewers can heal, curse, bless and influence battle modifiers. | Turn help into a physical object, such as a landing net that catches one named fighter. |
| [Stream Slugger](https://store.steampowered.com/app/2218430/Stream_Slugger/) | Viewers spawn characters, pick classes and fight bosses. | Swap bodies on the next sortie. Avoid a levelling grind that leaves a late joiner weak. |

The three all-language snapshots in the table have a median of 1,419 reviews. The four English-only snapshots have a median of 14,385, heavily influenced by the two general-purpose action games. They are deliberately selected comparisons with different audiences. Neither median is a reasonable sales estimate. [Streamer vs. Chat](https://store.steampowered.com/app/4377330/Streamer_vs_Chat/) also advertises viewer combat, but the listing retrieved for this review identified it as forthcoming. It provides positioning evidence only.

## The hard part is agency under delay

[Glickman and colleagues](https://joseph.seering.org/papers/Glickman_etal_2018_Design_Challenges.pdf) discuss latency, attention, shared screen space and agency together. One approach in their study asks participants to predict future events. Here, viewers can choose a contingency before a catch. The flying body can then resolve a sub-second collision without another message. The paper does not validate the timing proposed below.

[Audience and Streamer Participation at Scale on Twitch](https://joseph.seering.org/papers/Flores-Saviaga_etal_2019_Audience_and_Streamer_Participation.pdf) describes different interaction patterns across small and large streams. Design for the host calling a single rival by name in a duel, then defending whole parts of the arena against a crowd. [Twitch’s chatbot documentation](https://dev.twitch.tv/docs/chat/) distinguishes outgoing message limits by account status. Use the board for acknowledgements, reserve bot messages for milestones and help, and keep the viewer's current order visible.

## Reach and decision rule

The relevant channel is Lyv’s game library and the streamer’s next broadcast. There is no measured active-host count or repeat rate available in this brief. The following is a sensitivity exercise per **100 hypothetical hosts who open the guide**. These are invented planning cases, not observations.

| Case | Start a rehearsal | Of those, host a live match | Of live hosts, repeat | Expected returning hosts |
|---|---:|---:|---:|---:|
| Low | 10% | 30% | 20% | 0.6 |
| Middle | 30% | 50% | 40% | 6 |
| High | 60% | 70% | 60% | 25.2 |

Use invitation-only playtests to replace these assumptions. Ask if the host wants to run an immediate rematch and if the viewer can explain who caused the last reversal. A funny highlight without either answer is weak evidence. No market-size or revenue projection is justified here.

## What could change the recommendation

- **The boss feels automated.** Let two hosts separately choose opposite returns against identical recorded attacks. If results and reactions barely change, simplify the machine and strengthen the host’s choice.
- **One joke dominates.** Replay with catches disabled and test the spring, net and ricochet game. If it collapses, favour the museum concept, where theft is an independent route to victory.
- **The crowd looks anonymous.** Test muted clips with 1, 20 and 99 simulated entrants in both orientations. Ask five viewers to locate their number and identify the last two contributors. If fewer than four succeed, simplify overlaps and feedback before adding props.
- **The delay invalidates the plan.** Inject five seconds each way, change the target mid-flight and reconnect before the return. A command may wait for the next legal launch. It must never spend a teammate’s consent twice or hit a target from an old fight.

Research used public product listings, developer documentation and academic papers. Methods adapted from the [Deep Research guide](https://github.com/dandaka/skills/blob/main/deep-research/SKILL.md) and [GameForge market research guide](https://github.com/AlterLab-IEU/AlterLab_GameForge/blob/main/skills/workflows/game-market-research/SKILL.md). No user interviews or live playtests were conducted.
