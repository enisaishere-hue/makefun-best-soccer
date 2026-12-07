# Lantern League — Ember v Tide

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/enisaishere-hue/makefun-best-soccer/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/enisaishere-hue/makefun-best-soccer/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original seven-a-side arcade soccer game that plays offline in a desktop
browser, built for the [make.fun "Make the best soccer game" competition](https://make.fun/c/best-soccer-game-20261207-1600).

**Ember Athletic** (orange) against **Tide Rovers** (teal), under four corner
lanterns. You control one Ember footballer at a time — control follows the
ball when your team has it and hands you the nearest shirt when defending —
while both teams keep their shape, slide with play, press in ones and twos,
offer passing angles and make runs beyond the ball.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server. No network requests,
no libraries, no build step.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Shift | Sprint (drains stamina; tired legs are slower legs) |
| J / Z | Pass to the best-placed teammate in your facing direction |
| L / C | Through ball into a runner's path |
| Hold K / X, release | Shoot — longer hold, harder and higher shot |
| Space | Tackle (a lunge from behind risks a free kick) |
| Q / Tab | Switch player while defending |
| Mouse | Aim passes; left-click passes there, right-click hold charges a shot |
| P / Esc | Pause · R restart · M mute |
| 1 / 2 / 3 on the title screen | Rookie / Pro / Legend difficulty |
| Touch | Left side drags to run, buttons pass, through, tackle, shoot |

A match is two halves with a running clock, kickoffs after goals, throw-ins,
corners, goal kicks, free kicks, goalkeeper saves and parries, post rebounds,
a crowd that roars when the net ripples, live commentary, and a full-time
panel with possession, shots, passes, tackles, saves and corners.

## Layout

- `game/` — the playable game: `index.html` plus ES modules in `game/src/`
  (config, geometry, players, ball, actions, ai, match, input, audio,
  view, render-pitch, render-players, render-hud, shots, main).
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the
  output folder and writes `dossier.json` via the vendored kit library.
- `vendor/makefun-game.ts` — the make.fun kit library, unmodified.
- `screenshots/` — real captures of the game (`?shot=play|start|goal|end`).
- `serve.ts` — a tiny local static server for playtesting.

## Hand in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
