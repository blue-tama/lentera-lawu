# Lentera Lawu — Labirin Kabut Cetho

[![best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/blue-tama/lentera-lawu/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/blue-tama/lentera-lawu/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

**Lentera Lawu** is a maze game for the browser: you carry a lantern up five
misty stone terraces on Mount Lawu, from dusk to dawn. On every terrace the
EXIT gate stands dark until you collect its **3 lantern shards** from far
dead-ends — so the way out is always marked, but the route is never straight.

The map fills in as your lantern explores. Mist traps hide in dead-ends and
cost +5 seconds, shadow sentinels patrol the corridors and send you back to
your last shard checkpoint (+10s), a brass key opens one barred shortcut, and
chalk marks remember the turnings you have already tried. Every run is timed
and step-counted, with a star rating at dawn.

## How to play

- **WASD / arrow keys** — walk (smooth, queued turns)
- **Click a corridor** — auto-walk there, pathfinding through open passages
- **C or right-click** — chalk-mark a tried turning (shows on the map too)
- **Click the minimap** — drop a ping
- **P** pause · **R** restart terrace · **M** mute · **H** help

Five terraces grow from 15×11 to 31×23 cells, each a seeded procedural maze
(recursive backtracker, braided with loops) in its own dusk-to-dawn palette,
with more sentinels, more mist traps and a tighter lantern radius as you climb.

## Run it

No build step, no dependencies, no network requests — everything is drawn and
synthesized in code (canvas art, WebAudio gamelan-flavoured ambience).

```sh
node serve.ts        # then open http://localhost:8080
```

Add `?seed=<number>` for a different mountain. Screenshot poses used for the
entry dossier live in `game/src/shots.js` (`?shot=cover|title|deep|win`); each
one auto-walks the real game logic, so the explored map, timer and step count
in the screenshots are honestly earned.

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — level table, palettes, tuning, star rating
- `game/src/maze-gen.js` — seeded maze generation, BFS pathfinding
- `game/src/world.js` — terrace building: shards, key, shortcut, traps, explored map
- `game/src/player.js` — lantern bearer movement, input queue, chalk marks
- `game/src/sentinels.js` — shadow sentinel patrols and catches
- `game/src/minimap.js` — the filling map panel
- `game/src/render.js` — all canvas drawing: maze, fog, EXIT gate, HUD, overlays
- `game/src/input.js` — keyboard + mouse controls
- `game/src/audio.js` — synthesized sound effects and ambience
- `game/src/shots.js` — deterministic screenshot poses
- `main.ts` — hands `game/` + `screenshots/` to `/output` with the dossier

MIT licensed. An original game: names, art, sounds and levels are its own,
inspired by the misty terraces of Candi Cetho on Mount Lawu.
