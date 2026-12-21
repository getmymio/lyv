# Lyv! by Mymio

Lyv! runs in your browser on your own computer. Follow your show notes, manage chat, bring guests on screen and switch OBS scenes from one dashboard.

## Getting started

Install [Node.js](https://nodejs.org/) 22 or newer, then [download Lyv!](https://github.com/getmymio/lyv/archive/refs/heads/main.zip) and unzip it.

- **Windows** — double-click `Open Lyv!.cmd`.
- **macOS or Linux** — run `npm start` in the project folder and open [the dashboard](http://127.0.0.1:8780).

Try **Rehearsal** with sample chat first. When you’re ready, switch to **Live** and connect your channels in **Live desk**.

Open [Games](http://127.0.0.1:8780/#games) for six chat games: Endless Dungeon, Rage Climber, Chatterfield Farm, Forest Village, The League of Chatters and Streamopoly. The individual order system is designed for 20 players and accepts larger groups. Streamopoly has host-selectable boards. In Rehearsal, choose **Chatterfield Farm**, use **Add players**, select **Send crowd to work**, wait a second, then select **Play crowd actions**. Try `!talk baker` to start your own delivery. The local Three.js outputs share a round across landscape and portrait. **Private player stats** supports simulated delivery in rehearsal and optional Twitch whisper codes or pairing via `!link` for live games. Share only the dedicated player listener, which defaults to port 8784. See the [host guide and chat commands](http://127.0.0.1:8780/games-help.html).

For the separate fishing lake, open **Fishing** and start a round. Use `!fish` to cast, `!chair` to sit and `!bucket` to check your score. **Copy OBS link** gives you the lake as a separate browser source.

## Launchpad on a phone or tablet

Open **Launchpad** in Live or Rehearsal and enable **Phone and tablet Launchpad** on your local network address. Generate a one-time link or code. On a phone or tablet connected to the same local network, open the address Lyv shows and tap **Pair device**. Generate a fresh code for each device. Paired buttons control the mode that enabled device access.

## Trivioza

Open **Quiz → Open Trivioza** for Prize Ladder, Clue Board, Survey Board, Missing Words, Low Score, Price Check and Emoji Decode. Choose your format and language, then start a show. Use **Rehearsal** for test answers and **Live** with Twitch connected for real chat. The OBS link in Trivioza follows the selected mode.

Trivioza uses Python 3.11 or newer and seeds its question bank locally on first use. If Python is installed outside your PATH, set `LYV_PYTHON` to the executable before starting Lyv. Price Check uses the bundled shop-price snapshots. For quiz history and settings backups, keep the `*.trivioza-*.sqlite` files alongside the workspace data while Lyv is closed.

[Lyv license](LICENSE) · [Trivioza license and data credits](vendor/trivioza/ATTRIBUTION.md)
