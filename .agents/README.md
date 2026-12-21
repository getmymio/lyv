# Local Codex skills

Open this folder as your Codex workspace. Ask for an outcome or type `$` and a skill name. Project instructions point Codex to the relevant specialists. Use [the task routing table](../AGENTS.md) for a starting point or [browse all 386 skills](INDEX.md) by topic. The index and local search work even if the skill picker shows a shortened list.

## Examples

- `$threejs-gameplay-systems` Balance a three-lane match for a solo player and a party of twenty.
- `$threejs-game-ui-designer` Check portrait nameplates when everyone targets the same lane.
- `$ui-ux-pro-max` Check keyboard navigation and touch targets in the player panel.
- `$systematic-debugging` Trace a missing projectile before changing the renderer.
- `$verification-before-completion` Verify the changed behavior in an isolated copy.
- `$threejs-animation` Blend a character’s attack and recovery without sliding.
- `$build-game-farming` Make individual field assignments matter through the harvest.
- `$three-best-practices` Review texture memory and the lifetime of GPU resources.
- `$tower-defense` Check the early wave budget and how long enemies stay in range.
- `$web-game-playtest` Verify that a player can accept a quest, finish it and collect a reward.

## Collections

| Source | Included | When to use it |
| --- | --- | --- |
| [Superpowers](https://github.com/obra/superpowers) | 15 skills | Design discussion, plans, test-first development, debugging, parallel tasks, implementation review and verification. |
| [Three.js Game Skills](https://github.com/majidmanzarpour/threejs-game-skills) | 10 skills | Game direction, systems, graphics, effects, interface, profiling, release testing and optional asset generation. |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | 1 skill | Interaction, responsive layout, typography, accessibility, component design and local data search. |
| [CloudAI-X](https://github.com/cloudai-x/threejs-skills) | 13 skills | Three.js cameras, meshes, rig animation, lighting, GLSL, TSL, loaders, picking and performance. |
| [Three Agent Skills](https://github.com/emalorenzo/three-agent-skills) | 2 skills | Code review with the [Three.js](skills/THREE_BEST_PRACTICES.md) and [React Three Fiber](skills/R3F_BEST_PRACTICES.md) guides. |
| [Meng To](https://github.com/mengto/skills) | 310 skills | [Game development](INDEX.md#meng-to-game-development), [combat](INDEX.md#meng-to-game-combat), [3D](INDEX.md#meng-to-3d), interfaces, illustration, web design, film and production workflows. |
| [Awesome GameDev Agent Skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | 35 skills | [Web engines and testing](INDEX.md#browser-games-web-engines), [genres](INDEX.md#browser-games-genres), [disciplines](INDEX.md#browser-games-disciplines) and [workflows](INDEX.md#browser-games-workflows). |

All collections except Meng To’s live in `.agents/skills/<name>/`. Meng To’s collection keeps its 12 categories under `.agents/skills/mengto/<category>/<name>/` so relative links still work. Start with the smallest useful set. For example, combine gameplay systems with `build-game-farming` for crop mechanics and use `threejs-animation` when working on the farmer’s rig. Exact revisions, source directories and checksums are in [skills.lock.json](skills.lock.json). License notices and attribution are in [licenses](licenses/). These are pinned snapshots of the skill directories. The local copies include the skill folders’ references and example assets, about 214 MiB in total per workspace. Plugin hooks and global settings stay untouched. The local menus include descriptions and invocation settings. Where upstream descriptions had invalid YAML or exceeded the Codex length limit, the metadata was adapted. Full text remains available in each skill file.

## Browser game selection

Use the seven browser specialists for Three.js, Phaser, PixiJS and browser playtests. Examples cover Three.js r187, Phaser 4 and 3.90, and PixiJS v8. Check the project’s version before using them. The nine genres, fifteen disciplines and four workflows also work with plain Canvas or custom web engines. For example, combine `$game-ai` with `$dialogue-systems` for a shopkeeper who stays by the counter and offers quests.

The 28 portable skills have browser-specific descriptions and a scope note. Their original guides include cross-engine examples. Follow the portable methods and ignore native setup and links to other engine skills. The engine chooser, non-web engines, native profiling and store publishing skills are excluded. Menus are tailored to these projects. See the [license](licenses/awesome-gamedev-agent-skills.txt) and [notice](licenses/awesome-gamedev-agent-skills-NOTICE.txt).

Keep playtests isolated and local. Use `$game-loop` for whole-game iteration within the requested scope. Keep captures on the local machine unless the user authorizes sharing. The guides need no additional setup. Optional asset image helpers use Pillow and the bundled browser runner uses Playwright.

## Run locally

From the project root in PowerShell, list the names and check the installation with the following commands.

```powershell
python -B .agents/catalog.py "skeletal animation"
python -B .agents/catalog.py "browser games genres"
python -B .agents/catalog.py --explicit
python -B .agents/catalog.py
python -B .agents/catalog.py --check
python -B -X utf8 .agents/skills/ui-ux-pro-max/scripts/search.py "keyboard focus" --domain ux -n 3
```

Search needs Python 3 and uses only local data. Multiple terms must all match. Use `--explicit` to list the skills marked **On request**. Use a full project-relative script path as shown above. Some upstream examples assume Bash or a Unix-style home directory. On Windows use `python` or `py -3` for Python commands. The optional new-game template has its own Node and browser dependencies. Existing Lyv projects can keep their own tooling.

## Activation and review

Routine tasks can use the relevant specialists directly. 28 skills have `allow_implicit_invocation: false` in their local Codex metadata.

- `$using-superpowers` starts the complete workflow on request. The individual techniques are independently discoverable.
- `$threejs-3d-generator`, `$threejs-image-generator` and `$threejs-audio-generator` can use external, potentially billable services. The corresponding providers are Tripo, Gemini and ElevenLabs. Only configure credentials if you choose one of those integrations. Keep secrets out of the project and browser bundles.
- Selected workflows from Meng To and Superpowers can inspect session history, invoke paid services, ship projects, post content or run extended automations. Use these by name for a specific task. Follow the user’s permissions for any external actions.
- Some examples target macOS, React or a specific Three.js revision. Check the project’s own dependencies first. Individual converters and demonstrations can require extra tools such as glTF Transform, meshoptimizer or an existing character rig.

No API keys are needed for local design search, game mechanics, rendering or tests. Review optional scripts and dependencies before running them, especially provider probes, shell profile loading, persistence and remote publishing. Follow [Codex skill discovery](https://developers.openai.com/codex/skills/) if a skill is missing. Try the next turn in the project, then restart Codex if necessary.

## Updating

These versions stay fixed until deliberately refreshed. Review each upstream revision and its scripts in a temporary folder. Install the listed directories with `skill-installer` at that revision, retain the local invocation policies and licenses, and compare changes before replacing project files. Refresh the lock after review. Preserve the byte contents of binary files. Run `python -B .agents/catalog.py --index` to regenerate the index, followed by `python -B .agents/catalog.py --check` in both workspaces.

## Optional Three.js browser checks

The canvas inspector uses its own dependencies in `.agents/`. To prepare a fresh clone, run `npm ci --prefix .agents --ignore-scripts` and `node .agents/node_modules/playwright/cli.js install chromium`.

With a local canvas page open, replace the example URL with its address.

```powershell
node .agents/skills/threejs-qa-release/scripts/inspect-threejs-canvas.mjs --url http://127.0.0.1:5188 --out artifacts/canvas-check
```

This checks a rendered canvas, browser errors and the GPU in use. Exercise the actual controls and stream output separately.
