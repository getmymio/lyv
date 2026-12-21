# Project skills

Use the local skills in `.agents/skills/` when a task matches. Start with the smallest set that covers the work. Read the selected `SKILL.md` and relevant references before applying its workflow. The [skill guide](.agents/README.md) lists examples, setup, upstream sources and version checks.

For a focused task, consult the [skill index](.agents/INDEX.md) or run `python -B .agents/catalog.py "search terms"` from the workspace root. Read matched skills under `.agents/skills/<name>/` or `.agents/skills/mengto/<category>/<name>/`. Use the index when the picker omits a relevant specialist. Skills marked **On request** need an explicit invocation. Check versions and resolve example paths from the skill’s own folder.

| Task | Start with |
| --- | --- |
| Browser game mechanics, controls, levels, balance | `threejs-gameplay-systems` |
| Browser game genres, NPC decisions and quests | Choose the [genre guide](.agents/INDEX.md#browser-games-genres) that fits. Use `game-ai` for NPC behavior and `dialogue-systems` for conversations. |
| Browser engines and interactive playtests | Match the existing stack with `threejs-scene-setup`, `phaser-core` or `pixijs-rendering`. Use `web-game-playtest` to check input and visible outcomes. |
| A whole game across multiple disciplines | `threejs-game-director`, then select specialists |
| Lighting, environment, materials or effects | `threejs-aaa-graphics-builder` or `threejs-aaa-vfx-builder` |
| Character rigs, animation, combat timing | `character-rig`, `threejs-animation` or `game-dev-combat-animation` |
| Terrain, encounters and individual jobs | `texture-3d-game-landscapes`, `design-game-encounters` or `build-game-farming` |
| Cameras, hit testing, assets and shader code | `threejs-interaction`, `threejs-loaders` or `threejs-shaders` |
| Three.js code review and performance | `three-best-practices` and `threejs-performance`. Use `r3f-best-practices` for projects using React Three Fiber. |
| In-game HUD and touch controls | `threejs-game-ui-designer` |
| Player panels, dashboards, accessibility or responsive layout | `ui-ux-pro-max` |
| Rendering bugs, frame time or gameplay regression | `systematic-debugging` and, for graphics, `threejs-debug-profiler` |
| Feature tests, verification and release | `test-driven-development`, `verification-before-completion` and, for games, `threejs-qa-release` |

Prefer the current project structure and local tools. Apply individual Superpowers techniques as appropriate for planning, debugging and review. Start the complete `$using-superpowers` workflow when requested. Keep user instructions and task permissions in effect across all skills. Skill examples do not authorize worktree changes, commits, pushes, session history access, purchases or external uploads. Use bundled assets and local tools by default. Keep credentials out of source and browser bundles.

For Lyv game previews, use an isolated copy with local simulated chat. Check both stream layouts, 1920 × 1080 and 1080 × 1920, with the same game state. Keep public output separate from private player controls.

Keep the Three.js image, model and audio generation services opt-in. Avoid shell-profile credential probes.
