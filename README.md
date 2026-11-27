[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![Rank](https://make.fun/badge/turkey-run-game-01/armin-arlert-win/pardon-or-perish/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard)
[![Reward](https://make.fun/badge/turkey-run-game-01/armin-arlert-win/pardon-or-perish/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

# PARDON OR PERISH — the turkey who refused to be dinner

A complete turkey escape game for [make.fun's turkey-run-game-01 bounty](https://make.fun/bounty/turkey-run-game-01). Dinner is at seven. You are the dinner. Outrun the farmer, dodge the oven and the carving knives, hide in the hay and the tall corn, and reach the Freedom Gate at 3000 m to earn your pardon.

## The run

Three stages, each harder than the last:

1. **Farmyard** — fences, pumpkins and mud, with haystacks to hide behind.
2. **Cornfield** — tall corn to hide in, falling carving knives, a faster farmer.
3. **Kitchen** — the glowing oven, pots, rolling pins and knives, then the final dash to the back door.

## Controls

- **SPACE / W / CLICK** — jump (press again mid-air to flap)
- **S / ↓** — duck, and hold near a haystack, tall corn or big pot to hide
- **P** — pause · **M** — mute · **R** — restart from an end screen

Corn widens the gap to the farmer. Chili gives a dash. A feather is a shield that absorbs one hit. Lose all three lives, or let the farmer close the gap to zero, and you are caught. Reach 3000 m and you are pardoned.

## How it is built

Plain 2D canvas, no library, no network request — every file the game loads sits under `game/`. The source is split into files with one clear job each:

- `game/index.html` — page shell and canvas
- `game/src/main.js` — game loop, state machine, HUD
- `game/src/config.js` — canvas, physics, stages, palette
- `game/src/turkey.js` — the player: jump, flap, duck, hide, draw
- `game/src/farmer.js` — the chaser: chase, search, lunge, draw
- `game/src/world.js` — stages, scrolling, obstacles, pickups, backgrounds
- `game/src/input.js` — keyboard and mouse
- `game/src/sound.js` — WebAudio effects, no audio files
- `game/src/shots.js` — deterministic screenshot poses (`?shot=start|play|kitchen|end`)

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Screenshots

Four real renders of the game's own code, taken with the `?shot=` poses:

1. `1-cover.jpg` — mid-run gameplay: the turkey mid-jump, the farmer closing in
2. `2-title.jpg` — title screen
3. `3-kitchen.jpg` — the kitchen stage and the glowing oven
4. `4-end.jpg` — the escaped ending: pardoned

## Play it locally

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

Or open `game/index.html` in desktop Chrome. To hand it in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT. See [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/?ref=r8j1sy7t&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
