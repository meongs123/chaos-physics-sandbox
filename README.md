# CHAOS Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/meongs123/chaos-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/meongs123/chaos-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun entry — meongs123/chaos-physics-sandbox](https://img.shields.io/badge/make.fun-meongs123%2Fchaos--physics--sandbox-38e1ff)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

**Build it. Smash it.** A 2D physics & destruction sandbox for the
[make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
(`best-physics-sandbox-game-20261129-0300`).

100% original, 100% offline: zero network requests, zero external assets.
Physics is [Matter.js 0.20.0](https://github.com/liabru/matter-js) (MIT),
vendored locally under `game/vendor/matter.min.js` — no CDN, ever.
All textures are drawn procedurally on canvas, all icons are inline SVG,
all sounds are synthesized with the Web Audio API.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No build step, no login, no menu — **Mega Castle & Wrecking Ball** loads
live on open, wrecking ball already poised.

- **Top HUD** — PLAY / PAUSE / RESET, slow-mo (0.1x–1.5x, bullet-time 0.25x),
  gravity slider (-1.0G–2.5G), preset dropdown, mute toggle, score + combo.
- **Left palette** — Materials (Wood, Steel, Glass, TNT), Contraptions
  (Thruster, Motor, Spring, Portal, Laser), Spawn (Ragdolls, Vehicles,
  Wrecking Ball). Drag on the canvas to place blocks (grid snap, ghost
  preview); click to spawn.
- **Bottom dock** — SELECT / grab hand (1), WELD (2), JOINT / pin (3),
  DELETE (4), CLEAR ALL (5).
- **Keys** — Space play/pause, R reset, G snap toggle, M mute, 1–5 dock.

## The toys

- **Wood** splinters when hit hard (impulse > 12) and catches fire — fire
  spreads to nearby wood and burns it to ash. **Steel** is near-indestructible
  and reflects lasers. **Glass** shatters easily (impulse > 4) with a
  high-pitched shatter. **TNT** detonates on impact, fire or laser, with a
  radial shockwave and chain reactions.
- **Thrusters** push with flame + smoke, **motor wheels** spin conveyors and
  buggies, **springs** launch at restitution 1.8, **portals** teleport bodies
  (blue ↔ orange, velocity rotated 90°), **lasers** slice wood, shatter
  glass, ignite TNT and reflect off steel.
- **Ragdolls** are articulated (head/torso/arms/legs on stiff links),
  **buggies** drive on motorised suspension wheels, and the **wrecking ball**
  hangs from a multi-link chain you can grab and fling with the mouse.

## Three hard guarantees

1. **RESET restores the exact pre-PLAY snapshot** — every body, constraint
   and contraption is serialized to JSON whenever you edit in Pause mode and
   when PLAY is pressed; RESET rebuilds that state with no page reload
   (`game/src/snapshot.js`).
2. **Grab Hand works on the wrecking ball and ragdolls** — a real
   `Matter.MouseConstraint` with a visible elastic spring line.
3. **Sound works on the first canvas click** — the `AudioContext` is created
   and resumed on the first pointer/key gesture; explosion and glass-shatter
   synths need no unmute click.

## Presets

1. Mega Castle & Wrecking Ball (default) · 2. Rube Goldberg Chain Reaction ·
   3. Ragdoll Chaos Arena · 4. Empty Canvas.

## Screenshots

Staged deterministically (`?shot=castle|blast|build|ragdoll&seed=7`, real
rules, frozen frames, `window.__shotReady`):

1. `1-wrecking-ball.jpg` — wrecking ball mid-swing into the castle
2. `2-tnt-blast.jpg` — TNT chain mid-blast
3. `3-build-mode.jpg` — build mode, ghost preview, palette + dock
4. `4-ragdoll-flight.jpg` — ragdoll mid-flight, buggy mid-air

## Tech

- Fixed timestep `1000/60` ms with sub-stepping, `positionIterations: 8`,
  `velocityIterations: 6`, `collisionStart` + `collisionActive` listeners
  for impact damage and stress.
- Custom high-DPI canvas renderer (never `Matter.Render` wireframe).
- Screen shake, 20 ms hit-stop on big blasts, floating combo popups,
  400-particle FIFO cap, off-screen culling (`y > height + 500`).
- Layout: `game/index.html` + `game/src/*.js` (one job per file) +
  `game/vendor/matter.min.js`. Entry point: `main.ts` (Node 22) copies
  `game/` + `screenshots/` to `/output` and writes `dossier.json`.

## License

MIT — see [LICENSE](LICENSE). Matter.js is MIT, copyright Liam Brummitt;
its license is kept at `game/vendor/matter-LICENSE.txt`.
