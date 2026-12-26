# Lyv! by Mymio

Lyv! runs in your browser on your own computer. Follow your show notes, manage chat, bring guests on screen and switch OBS scenes from one dashboard.

## Windows quick start

1. [Download Lyv for Windows x64](https://github.com/getmymio/lyv/releases/latest/download/Lyv-Windows-x64.zip).
2. Right-click the ZIP, choose **Extract All**, and pick a folder you can write to. Keep the extracted files together.
3. Open the **Lyv** folder and double-click **Open Lyv!.cmd**. The [dashboard](http://127.0.0.1:8780/) opens on this computer.

The portable ZIP includes Node.js, Python, the quiz engine, question bank, six games and local graphics. You can rehearse offline without an administrator account, Docker, Git, Yap, OBS or streaming credentials. Keep the included `.runtime` folder.

### Your first minute

Start in **Rehearsal**. Open **Games**, pick Chatterfield Farm and choose **Start rehearsal**. Under **Try a move**, select **Add players**, then **Send crowd to work**. Use **Show me how** on any screen to replay the walkthrough. Switch to **Live** and connect your channels only when ready to broadcast.

## Using GitHub source

[Download the source ZIP](https://github.com/getmymio/lyv/archive/refs/heads/main.zip) and extract it, or clone the repository. The folder name can be anything.

- **Windows x64 or ARM64** — double-click `Open Lyv!.cmd`. If needed, it asks before downloading Node.js and optional Python from their official sites, checks the downloads and stores them in `.runtime`. It makes no system PATH changes. If you skip Python, the regular quiz editor and other tools still work.
- **macOS or Linux** — install [Node.js 22 or newer](https://nodejs.org/), open a terminal in the extracted folder and run `npm start`. Open [the dashboard](http://127.0.0.1:8780/) and leave the terminal running. Press Ctrl+C to stop. There is no npm install step.
- **Trivioza** — source installs need [Python 3.11 or newer](https://www.python.org/downloads/) with SQLite. No pip packages are needed for the quiz. Use `LYV_PYTHON` to select a specific interpreter.

### Setup checks and updates

- **Check the download** — run `npm run doctor` with system Node.js, or `.\.runtime\node.exe tools\check-setup.mjs` in Windows PowerShell with the portable ZIP. The check runs locally without starting a show.
- **Add Python later on Windows** — from the Lyv folder, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\setup-runtime.ps1 -Destination .\.runtime -Python`. Reopen MyMio Core and reload Trivioza.
- **Dashboard didn’t open** — visit [127.0.0.1:8780](http://127.0.0.1:8780/). On Windows, check `.local/server-error.log`. If another app uses port 8780, set `LYV_PORT` to a free port before starting Lyv and use the new port in the dashboard and OBS.
- **Keep your shows when updating** — download into a fresh folder. Closing a browser tab leaves the Windows server running. In the standalone Windows tray, select **Stop Lyv! server** and then **Quit MyMio Core** before copying the entire private `.local` folder to the new installation. Keep a backup and never share that folder. Set `LYV_DATA` to an absolute workspace JSON file to keep data outside the app. In the dashboard, **Workspace backup** exports both workspaces.

## Optional Yap integration on Windows

Standalone Lyv has its own MyMio Core quiz worker. For the shared tray with Heart AI, voice and [MyMio Home](http://mymio.localhost/), set `MYMIO_YAP_ROOT` to the installed Yap folder and `MYMIO_LYV_ROOT` to the Lyv folder. Use absolute paths. The original paired source layout with sibling folders `mymio` and `lyv!` still works with system Node.js. When shared Home is unavailable, **by Mymio** opens local setup help.

To use [mymio.local](http://mymio.local/) on this PC even with device sharing off, choose **Set up mymio.local on this PC** in the tray. Windows asks for approval to add one marked hosts entry. Choose the same action to remove it. Use this option only on the PC running Core. The [direct Lyv! dashboard](http://mymio.localhost:8780/) and [Yap! Live](http://mymio.localhost:8765/live/streamer/) remain available if the Home port is occupied.

See [the Mymio split and migration guide](docs/mymio-split.md) for the feature comparison, supported imports, storage, permissions and remaining differences.

## Games

Open [Games](http://127.0.0.1:8780/#games) for Endless Dungeon, Rage Climber, Chatterfield Farm, Forest Village, The League of Chatters and Streamopoly. The local Three.js outputs share a round across landscape and portrait. **Private player stats** supports simulated delivery in rehearsal and optional Twitch whisper codes or pairing via `!link` for live games. Share only the dedicated player listener, which defaults to port 8784. See the [host guide and chat commands](http://127.0.0.1:8780/games-help.html).

For the separate fishing lake, open **Fishing** and start a round. Use `!fish` to cast, `!chair` to sit and `!bucket` to check your score. **Copy OBS link** gives you the lake as a separate browser source.

## Launchpad on another PC, phone or tablet

1. On the host PC, open **Launchpad** in Live or Rehearsal. Select the private network shared with the other device, then **Enable and get a code**.
2. On another device, type `http://mymio.local/` or the address shown in Lyv! and enter the eight-digit code. Select **Pair device**. You can also scan the QR code. Each invitation expires after five minutes or one successful pairing.
3. For another device, choose its extra controls and generate a fresh code. You can grant guided Trivioza controls and, in Live, Yap! alert controls. Connect Yap! on the desktop first. Existing paired sessions keep their own permissions. Use **Enter a new code** to change them.

Use trusted private Wi-Fi or Ethernet only. The paired listener uses HTTP. Keep pairing links off stream and never forward this port to the internet. If your network blocks local discovery or another device uses the name, use the numeric address in Launchpad. Up to eight sessions can connect for one hour each. **Turn off device access** revokes all sessions. The shared installation includes local discovery. For standalone Lyv!, install `zeroconf>=0.154,<1` into a Python virtual environment selected with `LYV_PYTHON` for optional name discovery.

## Trivioza

Open **Quiz → Open Trivioza** for Prize Ladder, Clue Board, Survey Board, Missing Words, Low Score, Price Check and Emoji Decode. Choose your format and language, then start a show. Use **Rehearsal** for test answers and **Live** with Twitch connected for real chat. The OBS link in Trivioza follows the selected mode.

**MyMio Core** runs Trivioza as a local tray agent on Windows. `Open Lyv!.cmd` starts it, and `Open MyMio Core.cmd` starts it on its own. Use the tray menu to open Trivioza, see its logs, or quit Core. If the icon is hidden, check the Windows notification area overflow. Core keeps the current quiz running when Lyv closes. Live chat answers and the Lyv OBS source need Lyv running.

Standalone Lyv! can run the quiz with Python 3.11 or newer. If Python is outside your PATH, set `LYV_PYTHON` to the executable. `npm start` reuses the workspace’s running Core or starts a quiz worker on the first quiz request. Only that terminal’s own worker stops when the terminal exits. For a separately managed worker use `python3 -B mymio-core/agent.py .local/workspace.json` with the same workspace path as `LYV_DATA`.

Trivioza seeds its question bank locally on first use. Price Check uses the bundled shop-price snapshots. For quiz history and settings backups, quit MyMio Core from the tray before copying the `*.trivioza-*.sqlite` files alongside your workspace data.

[Lyv license](LICENSE) · [Trivioza license and data credits](vendor/trivioza/ATTRIBUTION.md)
