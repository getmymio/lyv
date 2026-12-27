# Where the Wagons Were Implementation Plan

> **For agentic workers** — Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task by task. Steps use checkboxes for tracking.

**Goal** — Help 1–99 viewers bring animals home through three changing landscapes, with a useful choice for every player at every stop.

**Architecture** — One Lyv room owns the clock, tools, rescues and rewards. It sends the same public scene to two browser layouts and keeps personal suggestions in the paired journal. The offline preview feeds local orders to the same rules and renderer.

**Tech stack** — Node.js 22+, JavaScript modules, bundled Three.js, Canvas 2D, `node:test`, Playwright with Chrome, local Yap! narration and FFmpeg.

**Spec** — [Game design](../../../design/gdd/where-the-wagons-were/gdd.md) · [Rules and acceptance criteria](../../../design/gdd/where-the-wagons-were/systems-index.md) · [Route book](../../../design/gdd/where-the-wagons-were/route-book.md)

## Global constraints

- Run checks from the root of a disposable Lyv copy using simulated chat. Keep the live room disconnected.
- Allow about five seconds of chat delay. Use a numbered ticket for each visit and an 800 ms per-player action cooldown.
- Keep the full crew and current objective in view at 1920 × 1080 and 1080 × 1920. Show commands at the bottom.
- Keep Twitch chat sufficient for every action. Treat the journal as an optional reference.

## Review focus

1. A loan and two pending echoes race for the same passengers. Count each rescue once.
2. All 99 players choose the same tool. Everyone needs an independent route home, even after other players leave.
3. A paired player parks a wagon. Expire their journal access and preserve their seat on return.
4. A keeper walks near the river, a pond or the cliff. Keep their feet on walkable ground throughout the trip.
5. A phone opens the guide halfway through. Play the vertical recording with the same timed captions as the wide version.

## Implementation record

Checked steps describe the local build. The commands below reproduce the checks in an isolated copy.

### 1. Run one journey from chat

- [x] Register `wagons` in `src/games/room.mjs`. Allocate three fresh tickets on each start. Route commands through `wagons` in `src/games/wagons.mjs`.
- [x] Implement `open(options)`, `parse(text)`, `order(s,p,cmd)` and `advance(s,now)` in `src/games/wagons-route.mjs`. Process events in game time, including deadlines crossed during a long tick. Preserve the packed tool after departure.
- [x] Resolve opposite loans, echoes and each local rescue. Support rowing at the ferry, watering and picking in the orchard, and aiming a beam at the headland. Award the reunion for two successful stops.
- [x] Lock the census at 25 seconds and trim absent prior contributors once at 75 seconds. Keep the optional Lantern Hunt separate from the cooperative ending.

Run `node --test tests/games-wagons.test.mjs`. The loan race must leave two chairs after both echoes expire. The 99 identical gifts case must yield 99 seated guests, a target of 66 and one shared dish. Ticket 1 cannot start the next journey, which expects 4.

### 2. Give each wagon a habitat

- [x] In `src/games/wagons-nature.mjs`, use `beginNature(w,{verb,arg},t)` and `gather(a)` to run one six-second gathering job alongside a rescue. Check the recipe before spending either ingredient.
- [x] Project each wagon's items, homes and visitors through `project(s)` in `src/games/wagons.mjs`. Preserve earned homes across travel, parking and return.

Run `node --test --test-name-pattern="collecting|habitats" tests/games-wagons.test.mjs`. A fishing trip yields nothing at 5,999 ms and a reed at 6,000 ms. A reed and a bloom buy one pond and bring one duck. Building it consumes both items.

### 3. Connect the desk, paired journal and chatbot

- [x] Add rehearsal and host controls in `public/games/desk.js`. Keep the pairing instructions in `public/games/panel-desk.js` and personal details in `public/player.js`.
- [x] Return only public hints from `wagonsBulletin(scene,end,seen)` in `src/games/wagons.mjs`. Route these through the room's existing rate limit.

Run `node --test tests/games-api.test.mjs tests/games-panel-api.test.mjs tests/games-wagons.test.mjs`. In anonymous rehearsal the output must omit author IDs, names and practice seats. A journal status request must leave the turn unchanged. Parking must return HTTP 401 on the next journal request. The second bot tip must wait for the 20-second window.

### 4. Stage both layouts from one scene

- [x] Wire `planWagons(a,scene)` into `public/games/production.js` and `createWagons(root)` into `public/games/stage.js`. The stage in `public/games/wagons-stage.js` accepts `update({scene,turn,phase})` and exposes `destroy()`.
- [x] Lay out camps with `wagonLayout(width,height,seats,stop)` in `public/games/wagons-layout.js`. Render the model atlas and terrain with `public/games/wagon-models.js`, `public/games/wagon-art.js` and `public/games/wagons-outdoors.js`. Keep labels and commands in `public/games/wagons-hud.js`.
- [x] Provide the [offline preview](../../../design/concepts/where-the-wagons-were.html). Rebuild `design/concepts/wagon-preview.bundle.js` from `design/concepts/wagon-preview.mjs` using the esbuild command in the HTML header after changing the rules or renderer.
- [x] Verify outbound and return paths, idle movement and resting positions against the drawn water edges and solid objects in both orientations.

The renderer shares `waterEdge` and `roadY` with the layout. Each projected street ends short of the water. `footstep` applies the same bounds to a keeper, their idle movement and a following passenger. Prevent scenery from spawning in the lane. For a regression check, sample the contact area during the entire trip at every crew size and cast simultaneously from every wagon in the browser check.

Run `node --test tests/wagons-layout.test.mjs tests/games-broadcast.test.mjs tests/games-nameplates.test.mjs`. Check every crew size for unique plots, then confirm both outputs preserve all 99 public numbers and the same ticket.

Point `LYV_PW` at the installed Playwright entry file if the disposable copy lacks the local package. Run `node tests/wagons-stage.browser.mjs review/wagons`. Compare matching `wide-` and `tall-` images for 1, 20 and 99 players, including the three stops and supper. The browser check asserts the frame dimensions, seat count, a populated image and zero browser errors.

### 5. Teach and review the journey

- [x] Add tutorial steps in `public/guides/games.js` and `public/guides/desk.js`. Map the rescue bell and gathering cues in `public/games/game-sounds.js`.
- [x] Link the wide and vertical MP4 files and English WebVTT captions from `public/games-help.html#where-the-wagons-were`. The assets share the `public/games/where-the-wagons-were` stem. Use Matt's Happy and Excited takes from Yap! for the guide.
- [x] Check playback, seeking and captions in desktop and phone viewports. Confirm a narrow display selects `where-the-wagons-were-vertical.mp4`.
- [ ] Run the [first-viewer session](../../../design/gdd/where-the-wagons-were/gdd.md#13-what-has-to-work-first) muted with simulated delay. Record how many people predict the kept tool, identify their helper and try the other route.

Run `node --test tests/walkthroughs.test.mjs tests/games-audio.test.mjs`. The tutorial must show `!join`, `!gift 1 lamp` and `!lend 1 12` plus the solo choices. Confirm a rescue triggers one bell. Finish with `npm test` and check for zero failures.
