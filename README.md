# Lyv! by Mymio

Lyv! runs in your browser on your own computer. Follow your show notes, manage chat, bring guests on screen and switch OBS scenes from one dashboard.

## Windows quick start

1. [Download Lyv for Windows x64](https://github.com/getmymio/lyv/releases/latest/download/Lyv-Windows-x64.zip).
2. Right-click the ZIP, choose **Extract All**, and pick a folder you can write to. Keep the extracted files together.
3. Open the **Lyv** folder and double-click **Open Lyv!.cmd**. The [dashboard](http://127.0.0.1:8780/) opens on this computer.

The portable ZIP includes Node.js, Python, the quiz engine, question bank, chat games and local graphics. You can rehearse offline without an administrator account, Docker, Git, Yap, OBS or streaming credentials. Keep the included `.runtime` folder.

Launchpad, Guest Room, Trivioza and chat games are included. Open [Included tools](http://127.0.0.1:8780/start.html) to try them in Rehearsal. To manage your apps, double-click **Open Mymio.cmd**. If Windows blocks a script from a trusted official ZIP, open the ZIP's **Properties**, select **Unblock** if shown, then extract the ZIP again.

### Your first minute

Start in **Rehearsal**. Open **Games**, pick Chatterfield Farm and choose **Start rehearsal**. Under **Try a move**, select **Add players**, then **Send crowd to work**. Use **Show me how** on any screen to replay the walkthrough. Switch to **Live** and connect your channels only when ready to broadcast.

## Using GitHub source

[Download the source ZIP](https://github.com/getmymio/lyv/archive/refs/heads/main.zip) and extract it, or clone the repository. The folder name can be anything.

- **Windows x64 or ARM64** — double-click `Open Lyv!.cmd`. If needed, it asks before downloading Node.js and optional Python from their official sites, checks the downloads and stores them in `.runtime`. It makes no system PATH changes. If you skip Python, the regular quiz editor and other tools still work.
- **macOS or Linux** — install [Node.js 22 or newer](https://nodejs.org/), open a terminal in the extracted folder and run `npm start`. Open [the dashboard](http://127.0.0.1:8780/) and leave the terminal running. Press Ctrl+C to stop. There is no npm install step.
- **Trivioza** — source installs need [Python 3.11 or newer](https://www.python.org/downloads/) with SQLite. No pip packages are needed for the quiz. Use `LYV_PYTHON` to select a specific interpreter.

### Setup checks and updates

- **Check the download** — run `npm run doctor` with system Node.js, or `.\.runtime\node.exe tools\check-setup.mjs` in Windows PowerShell with the portable ZIP. The check runs locally without starting a show.
- **Add Python later on Windows** — from the Lyv folder, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\setup-runtime.ps1 -Destination .\.runtime -Python`. Restart Lyv! and reload Trivioza.
- **Dashboard didn’t open** — visit [127.0.0.1:8780](http://127.0.0.1:8780/). On Windows, check `.local/server-error.log`. If another app uses port 8780, set `LYV_PORT` to a free port before starting Lyv and use the new port in the dashboard and OBS.
- **Keep your shows when updating** — for a manual update, download into a fresh folder. Closing a browser tab leaves the Windows server running. Finish your show and select **Stop Lyv!** in the Mymio Core tray before copying the entire private `.local` folder to the new installation. Keep a backup and never share that folder. Set `LYV_DATA` to an absolute workspace JSON file to keep data outside the app. In the dashboard, **Workspace backup** exports both workspaces.

## Optional Yap integration on Windows

Lyv! and Yap! share one **Mymio Core** tray. Double-click **Open Mymio.cmd** and choose **Install Yap!** to add optional voice tools. For a copy you already have, choose **Locate** and select its folder. You can put the apps in separate folders and open either app first. Absolute paths in `MYMIO_YAP_ROOT` and `MYMIO_LYV_ROOT` override saved locations.

If the optional [browser chooser](http://mymio.localhost/) is unavailable, use the [direct Lyv! dashboard](http://127.0.0.1:8780/) or open **Mymio Core** from the tray. The **by Mymio** link in Lyv! opens local setup help when the chooser is unavailable.

See [the Mymio split and migration guide](docs/mymio-split.md) for the feature comparison, supported imports, storage, permissions and remaining differences.

## Games

Open [Games](http://127.0.0.1:8780/#games) for Endless Dungeon, Rage Climber, Chatterfield Farm, Forest Village, The League of Chatters, Streamopoly, Dead Air Tower, Last Shop Before the Boss, The Fourth Seal, The Crooked Cork, Aisle 99, Where the Wagons Were, Boss, Catch!, Millwater, The Empty Saddle and Ferry Hungry. The local browser outputs share a round across landscape and portrait. **Private player stats** supports simulated delivery in rehearsal and optional Twitch whisper codes or pairing via `!link` for live games. Share only the dedicated player listener, which defaults to port 8784. See the [host guide and chat commands](http://127.0.0.1:8780/games-help.html).

**[Ferry Hungry](http://127.0.0.1:8780/games-help.html#ferry-hungry)** gives 1–99 chatters a stove each. Start a rehearsal, send `!join`, then `!cook egg` and `!finish rice`. With a second chef on rice, send `!pass 02` instead. Serve the last ferry and at least one earlier boat in 5½ minutes. The [video](public/games/ferry-hungry.mp4) and [portrait cut](public/games/ferry-hungry-vertical.mp4) share [English captions](public/games/ferry-hungry.vtt).

**[The Empty Saddle](http://127.0.0.1:8780/games-help.html#borrowed-walls)** puts 1–99 envoys in a succession crisis. The duke’s horse has returned without its rider. Send `!join`, then `!me` to find your envoy. Back Hart, Fox or Boar and ride between three estates. A house leading the most estates at dusk wins a crown. Spend a scarce coin with `!bribe`, cancel local bribes with `!expose` or make a pact with a teammate. Five 42-second days decide the succession. Individual renown rewards taking risks for your house. Watch the [landscape](public/games/borrowed-walls.mp4) or [portrait](public/games/borrowed-walls-vertical.mp4) guide with [English captions](public/games/borrowed-walls.vtt).

**[Millwater](http://127.0.0.1:8780/games-help.html#millwater)** gives 1–99 viewers six minutes to light a riverside city and complete its tram. Start in Cooperative with `!build mill` and queue `!floor 2`. From 2:00, help with `!works tram`. Pass both housing inspections at 5:45 and 6:00. Charter adds optional loans. Watch the [landscape](public/games/millwater.mp4) or [portrait](public/games/millwater-vertical.mp4) guide with [English captions](public/games/millwater.vtt).

**[Boss, Catch!](http://127.0.0.1:8780/games-help.html#boss-catch)** pits one streamer against 1–99 chat warriors. Pick one of nine fighters, start the round and click **Fight as boss**. Face incoming shots with the arrows. Tap `A A S` to cover both sides or `A S D` to launch attackers in front. Charge forward with `S A D` or spin through low and mid shots with `A D S`. Guard with `F` and throw with `G`. Spend 40 meter on your fighter’s `E` signature, 60 on their `R` special or 100 on `Q` Shockwave. Chat sends `!cannon high hook` or `!sling low` to ring all three bells in three minutes. Watch the [landscape](public/games/boss-catch.mp4) or [portrait](public/games/boss-catch-vertical.mp4) guide with [captions](public/games/boss-catch.vtt).

**[Where the Wagons Were](https://getmymio.github.io/lyv/games/wagons/)** takes 1–99 travellers to a ferry, an orchard and a lighthouse. Type `!join`, then try `!gift 1 bell` and `!row 1` on ticket 1. Fish for a reed, plant a bloom and build a pond to attract a duck. Fill enough chairs at two stops to bring the guests home. Try the [offline preview](design/concepts/where-the-wagons-were.html) by opening the HTML file in a local copy of the repository.

**[Aisle 99](https://getmymio.github.io/lyv/games/aisle/)** puts 1–99 workers on the same supermarket shift. Use `!join` to clock in. Try `!till 2 express` to clear the milk delivery route or `!stock 4 long` to send the driver around the queue. Finish with a profit, at least 75% of ordered units sold and no outstanding notices.

**[The Crooked Cork](http://127.0.0.1:8780/games-help.html#crooked-cork)** brings 1–99 potion sellers to a Prague wedding, Undermine or the markets of Piltover and Zaun. Choose a market and a 30 or 40 second service in Games. Type `!join` to take a place at a shared workbench. Use `!me` to light up your spot and follow each ticket. A cheap cure can become an expensive complaint two orders later. Spend a recall slip or mend a rival’s bottle. The richest licensed brewer wins. Aim for 55 silver solo. The local guide includes a captioned gameplay video.

**[The Fourth Seal](http://127.0.0.1:8780/games-help.html#fourth-seal)** runs a real-time election for 1–99 captains in Europe, Ironforge or Demacia. Type `!join` and `!me` to find your regiment. Start with `!escort`, switch to `!guard` for the assault and use `!flank` when the camp is exposed. A timely `!ransom 17` saves a captive and earns their next point for your court. Win four seals to claim the throne.

In **[Rage Climber](docs/rage-climber.md)**, 1–99 climbers race the rising red line. Send `!join` and `!climb left` or `!climb right` for three hops. Use `!route` to find a safe move, switch ridges or hold `!brace` through an avalanche. The first climber to reach ledge 28 opens a 15-second rescue window. Everyone who makes it shares the win.

**[Last Shop Before the Boss](http://127.0.0.1:8780/games-help.html#last-shop)** supports 1–99 shopkeepers. Send `!join`, then `!me` to find your bench. Use `!forge`, `!ward`, `!brew` or `!rune` to equip the party and help it fight the Cinder King. Save three sparks for `!rush` to double your next two actions. Each of the three rounds gives you 42 seconds to craft and 24 seconds to fight.

In **Dead Air Tower**, 1–99 neighbours have four minutes to send a distress call. Type `!join` for a numbered flat. Keep the transmitter running with `!power`, brace your door with `!board` or spend supplies helping a neighbour with `!cover 17`. Watch the marked doors and wave countdown. If you turn, use `!claw 17`, `!jam 2` or `!howl` to hunt the survivors. The mixer’s music slider controls the rain ambience.

For the separate fishing lake, open **Fishing** and start a round. Use `!fish` to cast, `!chair` to sit and `!bucket` to check your score. **Copy OBS link** gives you the lake as a separate browser source.

## Launchpad on another PC, phone or tablet

1. On the host PC, open **Launchpad** in Live or Rehearsal. Select the private network shared with the other device, then **Enable and get a code**.
2. On another device, type `http://mymio.local/` or the address shown in Lyv! and enter the eight-digit code. Select **Pair device**. You can also scan the QR code. Each invitation expires after five minutes or one successful pairing.
3. For another device, choose its extra controls and generate a fresh code. You can grant guided Trivioza controls and, in Live, Yap! alert controls. Connect Yap! on the desktop first. Existing paired sessions keep their own permissions. Use **Enter a new code** to change them.

Use trusted private Wi-Fi or Ethernet only. The paired listener uses HTTP. Keep pairing links off stream and never forward this port to the internet. If your network blocks local discovery or another device uses the name, use the numeric address in Launchpad. Up to eight sessions can connect for one hour each. **Turn off device access** revokes all sessions. For optional name discovery, install `zeroconf>=0.154,<1` into a Python virtual environment selected with `LYV_PYTHON`.

## Trivioza

Open **Quiz → Open Trivioza** for Prize Ladder, Clue Board, Survey Board, Missing Words, Low Score, Price Check and Emoji Decode. Choose your format and language, then start a show. Use **Rehearsal** for test answers and **Live** with Twitch connected for real chat. The OBS link in Trivioza follows the selected mode.

Lyv! starts its local quiz worker when you first open Trivioza. Finish the quiz before choosing **Stop Lyv!** in the tray. **Quit Mymio Core** stops both desktop apps. The older `Open MyMio Core.cmd` shortcut opens the same shared tray.

Standalone Lyv! can run the quiz with Python 3.11 or newer. If Python is outside your PATH, set `LYV_PYTHON` to the executable. `npm start` reuses the workspace’s running Core or starts a quiz worker on the first quiz request. Only that terminal’s own worker stops when the terminal exits. For a separately managed worker use `python3 -B mymio-core/agent.py .local/workspace.json` with the same workspace path as `LYV_DATA`.

Trivioza seeds its question bank locally on first use. Price Check uses the bundled shop-price snapshots. To back up quiz history and settings, stop Lyv! and any separate quiz worker before copying the `*.trivioza-*.sqlite` files alongside your workspace data.

[Lyv license](LICENSE) · [Trivioza license and data credits](vendor/trivioza/ATTRIBUTION.md)
