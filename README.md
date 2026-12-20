# Lyv! by Mymio

Lyv! runs in your browser on your own computer. Follow your show notes, manage chat, bring guests on screen and switch OBS scenes from one dashboard.

## Getting started

Install [Node.js](https://nodejs.org/) 22 or newer, then [download Lyv!](https://github.com/getmymio/lyv/archive/refs/heads/main.zip) and unzip it.

- **Windows** — double-click `Open Lyv!.cmd`.
- **macOS or Linux** — run `npm start` in the project folder and open [the dashboard](http://127.0.0.1:8780).

Try **Rehearsal** with sample chat first. When you’re ready, switch to **Live** and connect your channels in **Live desk**.

Open [Games](http://127.0.0.1:8780/#games) for 34 chat games. The individual order system is designed for 20 players and accepts larger groups. The auto-battler uses a shared draft and personal forge actions. The three minion games rotate squads of five. Only the two board games have host-selectable maps. In Rehearsal, choose **Co-op Farm**, use **Add players**, **Send crowd to work**, then **Submit crowd orders**. The local Three.js outputs share a round across landscape and portrait. **Private player stats** supports simulated delivery in rehearsal and optional Twitch whisper codes or pairing via `!link` for live games. Share only the dedicated player listener, which defaults to port 8784. See the [host guide and chat commands](http://127.0.0.1:8780/games-help.html).

For the separate fishing lake, open **Fishing** and start a round. Use `!fish` to cast, `!chair` to sit and `!bucket` to check your score. **Copy OBS link** gives you the lake as a separate browser source.

[MIT license](LICENSE)
