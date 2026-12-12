# makefun-best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/anjayammar74-ship-it/makefun-best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/anjayammar74-ship-it/makefun-best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lumen Hollow — a lantern maze

**Lumen Hollow** is a complete, original maze game that plays offline in a
desktop browser from its own static files. You are the lantern-keeper: cross
five procedural hollows (then an endless deep), find the **brass key**, open
the glowing **EXIT gate**, gather sun shards and gems, and keep your hearts
away from the shadow-moth guardians that hunt you through the corridors.

![Lumen Hollow gameplay](screenshots/2-play.jpg)

## Play

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network requests: `game/index.html` and
its ES modules under `game/src/` are the whole game. Any static file server
works too.

## How to play

- **WASD / arrow keys** — walk (hold to keep walking, turns queue at corners)
- **Mouse click / tap** — pathfind to that corridor (route dots show the plan)
- **Swipe / on-screen pad** — touch walking
- **P** pause · **M** sound · **R** restart · **H** help

Each run is **timed and counted**: the HUD tracks time (against par), steps,
score, shards, hearts and the key, while the **explored map** in the sidebar
fills in as you go — the golden arrow always points to the key, then to the
EXIT gate, with the walking distance. Wrong turns cost time and steps; a
shadow-moth's touch costs a heart and banishes the moth to a far corner.

## Features

- Procedural braided mazes (loops, not only dead ends), seeded and reproducible
- 5 themed levels — Hedgewater Hollow, Crystal Sump, Ember Warren, Moonmoth
  Garden, The Sunken Crown — growing larger with more, faster guardians,
  then endless deeper levels
- Brass key + locked glowing EXIT gate, sun shards with combo chains, gems,
  spare hearts and hourglasses hidden in dead ends
- Shadow-moth guardians that patrol, then hunt by real maze pathfinding
- Lantern lighting, fog of exploration, fireflies, particles, floating score
- Procedural WebAudio sound and ambient pad — no audio files
- Title, help, pause, level-complete, victory and game-over screens
- Keyboard, mouse and touch controls; screen-reader status line

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` + `game/style.css` | Page, HUD, sidebar map, panels |
| `game/src/main.js` | Boot, frame loop, HUD/panel wiring |
| `game/src/game.js` | Rules and state: levels, key, gate, guardians, score |
| `game/src/maze.js` | Maze generation, BFS distances and pathfinding |
| `game/src/render.js` | Canvas maze, lighting, minimap |
| `game/src/input.js` | Keyboard, click-to-walk, swipe, touch pad |
| `game/src/audio.js` | Procedural WebAudio effects and pad |
| `game/src/levels.js` | The five hollows: sizes, guardians, palettes |
| `game/src/rng.js` | Seeded random numbers |
| `game/src/shots.js` | Screenshot scenes (`?shot=title\|play\|deep\|win`) |
| `main.ts` | Hands the game in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |
| `vendor/makefun-game.ts` | Vendored make.fun library, copied from the kit unchanged |
| `serve.ts` | Tiny local static server for `game/` |

## Entry program

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Requires Node.js 22.18 or later. Licensed under the MIT License (see
`LICENSE`).
