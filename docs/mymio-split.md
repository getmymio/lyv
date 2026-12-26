# Mymio production features after the split

The comparison uses the last pre-split Mymio snapshot `a560b10`, the Yap transition `6e8d178` and the local Lyv! working tree. The old Python files still exist in places. A file counted as available only if a running product exposes a route, worker or usable control for it. Later proposals in Yap’s `docs/live-production.md` are separate from the old shipping baseline.

## Where to start

For Lyv alone, use [the standalone instructions](../README.md). The portable Windows download includes the quiz worker. It runs in any writable folder without the Yap project, the shared Home service or a hosts entry.

### Combined installation

On Windows open either desktop launcher. Select **Open MyMio Home** from the **MyMio Core** tray. If the installed versions predate the shared tray, finish any live show, quit the old tray apps and restart Lyv! and Yap! after updating both checkouts. Closing a browser tab leaves the background server running.

| Address | On the Core PC | On another device |
| --- | --- | --- |
| `http://mymio.local/` | App chooser when mapped locally. If resolved through the active LAN listener, the host browser redirects to the loopback chooser. | Launchpad pairing when enabled on the same trusted network |
| `http://mymio.localhost/` | App chooser, no system name setup required in browsers supporting .localhost | Resolves to the other device itself |
| `http://mymio.localhost:8765/live/streamer/` | Yap! Live, voices and Studio | Local only |
| `http://mymio.localhost:8780/` | Lyv! control room, default Rehearsal | Local only |
| `http://mymio.localhost:8780/launchpad/` | Live Launchpad. Add `?mode=rehearsal` to practice. | Use the pairing address instead |
| `http://mymio.localhost:8780/trivioza/studio/` | Private quiz controls | Pair with guided quiz access |
| `http://mymio.localhost:8780/trivioza/?mode=live` | OBS output only | Keep OBS sources on the streaming PC |

The desktop chooser shortcuts select Live by default and accept `?mode=rehearsal`. The Windows Lyv! launcher starts in Rehearsal. The chooser only launches a stopped Lyv! after a button press. It drops unrelated query parameters.

## Service ownership

- **MyMio Core** uses the existing Yap installation's Python environment and tray in `bootstrap/tray.py`. Its loopback lock prevents duplicate supervisors. `bootstrap/desktop_core.py` attaches to the existing Lyv! workspace worker or starts a separate Python child. Quitting Core stops its own workers. Save or finish active jobs and quizzes first. A Lyv! process started separately remains independent.
- **Heart** hosts installed AI runtimes, voices, video tools, model memory and job scheduling behind Yap. In **Live → Launchpad**, select **Connect Yap!** to pause or mute spoken alerts or draft a short private cue. The draft uses the installed local chat model. No model is downloaded by this action. A busy or missing model leaves other controls available. A draft is never posted, spoken or included in a workspace export.
- **Trivioza** runs its clock and SQLite writes in `mymio-core/agent.py` separately from inference. Only local clients with a matching instance descriptor and token can submit worker commands. A stopped worker can be started again from the Core tray.
- **Lyv!** owns the Node server, external channel connections, moderation, production state, broadcast outputs and remote devices. Its operator listener stays on loopback. The optional LAN listener serves a limited board. Pairing grants no general access to local APIs, model prompts or private scripts.

## Feature comparison

| Pre-split capability and evidence | Current owner and coverage | Remaining differences |
| --- | --- | --- |
| Spoken tips, voices, personas, routing and moderation in `live_queue.py` | Yap! Live and Heart. Lyv! can explicitly connect for pause, resume, mute and unmute. | Queue skip, replay, choosing a voice/persona and timed effects stay out of Lyv! buttons. |
| Local model hosting, job scheduling and training in `chat_runtime.py` and `chat_scheduler.py` | One Heart runtime. Lyv! requests private drafts through `lyv_bridge.py`. | Model setup and training stay in Yap!. |
| Studio, Revoice, Facecast and Akustia | Yap! and the installed extensions. Facecast scores and the activity widget have their own Live routes. | Install the corresponding extension for its authoring tools. |
| Launchpad in `launchpad.py`, `launchpad_network.py`, `launchpad_discovery.py` | Lyv! boards, shortcuts, hold, momentary, cycle, pinned controls, popout, per-device pairing, QR and typed codes. | Paired devices receive only permitted local buttons and the chosen extra controls. No imported administrator or moderator roles. |
| OBS in `launchpad_obs.py` | Lyv! scene switching, studio preview and take, input mute, visibility, media, recording, replay capture and counters. | Larynx preset effects, temporary mutes and timed sequences need separate work. One external action per press, hold or cycle option. |
| Stream Deck in `launchpad_deck.py` | Optional [Lyv! plugin](../tools/streamdeck/README.md) for desktop buttons. | Install the package and assign keys. No legacy profile migration or physical hardware verification. |
| Cue plans, scripts and prompts | Lyv! Cue Cards and Launchpad. Plans include script, notes, scene and duration. | Import excludes the old setup and hotkey settings. |
| Chat Lens and widgets in `stream_counters.py` | Lyv! Live desk, moderation, featured chat, approved rolling feed and individually selectable counters. Existing Yap! overlay bookmarks hand off to Lyv!. | Reconnect providers and review each published widget. |
| Bot tools in `chatbot_tools.py` | Lyv! Chat tools includes custom replies, scheduled posts, quotes, queues, polls and raffles. Twitch can restrict replies to channel moderators or the broadcaster. | Explicit opt-in per mode and server session. No automatic import of bot history. |
| Loyalty in `viewer_loyalty.py` | Lyv! points, reward requests, fulfillment and refunds. | Review and rebuild rewards. Old balances stay in the source data. |
| Channel tools in `launchpad_twitch.py` | Lyv! Live desk handles channel title and category, polls, predictions, ad schedule and snooze where the connection permits. | Channel capabilities depend on the connected account and granted scopes. |
| Automation in `stream_automation.py` | Lyv! chat rules, including adjusting a saved counter. Yap! still handles spoken alerts. | General donation-currency and custom-redemption routing to arbitrary Launchpad sequences remains partial. |
| Quiz shows and question data | Trivioza has seven formats and a bundled seed of 5,197 questions. The basic Lyv! Quiz editor is a separate user-authored bank. | Price Check uses bundled price snapshots. Legacy quiz history is separate. |
| Stream participation | Lyv! provides the six selected games, the separate fishing lake and private player controls. | Other prototypes remain hidden by design. |
| Standalone production | Lyv! owns Guest Room, scheduling, displays and the OBS/browser source controls. | The Guest Room and private player listeners are separate from Launchpad pairing. |

## Move settings safely

1. Keep the original Mymio data folder and back up the Lyv! workspace. In Rehearsal, open **Launchpad → Import production settings from Mymio** and select the old `metadata.json`.
2. Review the preview and skipped items. Only compatible counters, boards and cue plans are submitted. A button with an unsupported step is omitted as a whole. Credentials, private connection settings and shortcuts stay out. Existing active selections stay in place.
3. Test the imported board in Rehearsal. External actions require Live and the relevant active connection. Repeat the import in Live when ready. Check OBS browser sources in a private scene before publishing.
4. **Chat tools** starts paused after each restart. Review the enabled commands, rewards and timers before starting public replies. Keep `<workspace>.chat-tools.json` and `<workspace>.trivioza-*.sqlite` alongside the workspace in offline backups. Quit the relevant services before copying these files. The `.core.json` worker descriptor contains a transient secret and must stay private.

## Pair devices and troubleshoot names

Enable access on one selected private IPv4 address in Launchpad. The listener defaults to port 8782. The optional name service announces `mymio.local` on that adapter and tries a redirect on port 80. If that port is unavailable, type the full alternate address shown by Launchpad. If name discovery fails, use the IP address. The QR link always uses the numeric address. Device access uses HTTP, so use only a trusted LAN.

Pair with an eight-digit code or a QR link. Both become invalid when either succeeds. Six attempts per peer per minute are allowed and twelve failed attempts revoke the invitation. A code lasts five minutes, a paired session one hour. Generate a new code for each device. For optional permissions, select the controls before generating a new code. Trivioza can advance a guided show through open, lock, reveal, scores and next. Starting and stopping a show and choosing clues stay on the host. Yap! alert controls require Live and a desktop connection.

On the Core PC, **Set up mymio.local on this PC** optionally adds one marked Windows hosts entry for loopback. The same menu removes it. Never install that mapping on a remote controller. No firewall or router changes are automatic. `MYMIO_HOME_PORT` changes the desktop chooser port, with `0` disabling the chooser. Direct app URLs remain independent.
