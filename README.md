# EMBER REACH

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sagaevil530/best-space-exploration-game-20261204-1200-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sagaevil530/best-space-exploration-game-20261204-1200-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**EMBER REACH** — a 2D space-exploration game for the make.fun **best-space-exploration-game-20261204-1200** bounty ($175 USDC, entries close 2026-12-07T12:00:00Z).

Pilot the survey ship **SS Kestrel** for the Far Chart Guild across a seeded Reach of six star systems (Ember, Sable, Ilya, Ostran, Mirelle, Tass). Scan every world to reveal the Hollow Star on the far edge, then fly there and scan it to win.

- **Explore**: thrust/drift flight (WASD/arrows) or click-to-autopilot across a star map.
- **Scan & harvest**: scan worlds with E (discovery payout +15 CR), land to harvest ore, ice and biomass.
- **Survive**: fuel burns with every burn, ice refines into fuel; asteroid belts and starfire damage your hull.
- **Upgrade**: dock at Haven Ring station to buy tanks, a deep scanner, plating and an ion drive, refine ice, buy fuel, repair and sell cargo.
- **Win or lose**: scan every world, then the Hollow Star — or lose your hull or strand yourself out of fuel.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in a desktop browser
```

Offline: static files under `game/`, no build step, no network request. Sound is synthesized WebAudio (M toggles music).

## Controls

- **WASD / arrows** — thrust · **mouse click** — autopilot to a point · **E** — scan / land / harvest / dock / undock (context) · **F** — refine ice into fuel · **P** — pause · **R** — restart · **M** — mute

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`.
- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (tuning), `random.js` (seeded RNG), `world.js` (star systems, planets, belts, station), `ship.js` (flight model + cargo), `input.js`, `audio.js` (synth SFX + generative music), `log.js` (ship's log), `render.js` (all drawing), `shots.js` (staged screenshots), `main.js` (loop + screens).
- `screenshots/` — 4 real renders of the game.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
