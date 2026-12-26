# Lyv! Launchpad for Stream Deck

Bind a physical key to a button saved in Lyv! Launchpad. Each key has a fixed workspace. Changing tabs or switching the Lyv dashboard to Rehearsal leaves a **LIVE** key live.

## Set up a key

1. On the same computer as Lyv, use Stream Deck 7.1 or later on Windows 10+ or macOS 13+. Double-click [com.getmymio.lyv.streamDeckPlugin](com.getmymio.lyv.streamDeckPlugin) and approve installation in Stream Deck.
2. Start Lyv. In **Rehearsal**, create a Launchpad board with a simple button such as a counter increment. Try the button in Lyv first.
3. In Stream Deck, drag **Lyv! Launchpad → Run Lyv! button** onto a key. Leave **Workspace** on **Rehearsal**. The default Lyv port is `8780`. If you changed the dashboard port, enter that port and click **Refresh**.
4. Choose a board and button, then click **Assign key**. Confirm the key says **TEST** and check that pressing it changes the rehearsal workspace.
5. To operate a live board, set up a separate key, choose **Live**, select the button and click **Assign key**. Verify the **LIVE** title and review its actions before pressing. OBS and other external actions require Live.

This plugin has its own identifier. Reassign keys from the older Mymio plugin manually. The Lyv operator dashboard and Stream Deck must run on the same machine. The plugin does not use the phone pairing code, public tunnel or player listener.

## How keys work

- A regular press runs once. A cycle button advances to the next choice stored in Lyv.
- A hold button fires on release. Hold for at least 0.6 seconds to run its alternate action.
- A momentary button runs one action on press and another on release. The plugin attempts release when the key disappears or after 30 seconds. If the computer, plugin or Lyv stops, check the state in Lyv. Avoid using momentary buttons for anything requiring a guaranteed release.
- Renaming a button, deleting it or changing its behavior invalidates the binding. Use **Refresh** and **Assign key** again. Editing actions in place with the same name and behavior changes what the key runs immediately.
- If an alert appears, inspect the key in Stream Deck and check the result in Lyv before retrying. The plugin never retries a failed command automatically. A timeout may occur after an action has already taken effect.
- The action supports individual keypad keys. Multi Actions, dials and remote hosts are unsupported.

## Development

The plugin uses Elgato’s [plugin WebSocket API](https://docs.elgato.com/streamdeck/sdk/references/websocket/plugin/) and [property inspector API](https://docs.elgato.com/streamdeck/sdk/references/websocket/ui/). It contains original MIT-licensed Lyv code and artwork. It requires no runtime npm dependencies.

The plugin checks Lyv on `127.0.0.1` and requests the selected workspace before each command. It reads a current action token from the local session and sends a revision-checked `tile.press` through the operator API. The inspector receives board and button metadata. Key settings hold the port, mode, board and button IDs, label and behavior. Tokens remain in the plugin process.

Run the simulated API and key tests from the Lyv repository root with `node --test tools/streamdeck/streamdeck.test.mjs`. To verify and [rebuild the package](https://docs.elgato.com/streamdeck/cli/commands/pack/) with the Stream Deck CLI, run these commands from this folder. The last command replaces the package in this folder.

```sh
streamdeck validate com.getmymio.lyv.sdPlugin
streamdeck pack com.getmymio.lyv.sdPlugin --force
```
