# Kestrel Reach — a star survey game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/jibulbulish/space-exploration-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/jibulbulish/space-exploration-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original 2D space exploration game for make.fun's **best space exploration game** bounty. Fly the survey skiff *SSV Kestrel* through the Heliara system, scan for hidden sites, survey them for credits, and chart all 12 before the 8:00 mission clock runs out — on a finite fuel tank, with a route home to pay for. No libraries, no network requests: plain canvas and ES modules under `game/`, all art drawn in code, all sound synthesised.

## How to play

Serve it and open http://localhost:8080:

```
node serve.ts
```

- **Fly:** ↑ / W thrust, ← → / A D steer, ↓ / S brake (the ship drifts — thrust is a commitment)
- **Scan:** Space — a pulse reveals hidden sites within range (costs 2 fuel)
- **Survey:** hold E near a revealed site to bank its credits
- **Navigate:** click a planet, site or the minimap to set NAV; G toggles the autopilot that flies you there, with distance and fuel estimate on the HUD
- **Refuel:** dock slow and close at Port Kestrel or Depot Halcyon
- **Pause:** P or Esc — **Restart:** R — **Mute:** M

The far planets pay best (up to ~2.8× the inner ones), but every burn costs fuel and the flight home costs fuel too. Ruins and anomalies pay the most and land a banner in the ship's log. Finish with 6,000+ credits to make Master Surveyor.

## The system

Six planets around the star Heliara — desert Veyr, ice Thesan, volcanic Marrow, ocean Ilsa, ringed gas giant Kargan, barren Ostren — plus an asteroid belt, a home station and a mid-system fuel depot. Each planet hides two survey sites (mineral veins, ice fields, old ruins, anomalies, biosigns, wrecks), worth more the further out they sit. Gravity tugs near the star and the big planets; asteroids and planetfalls cost hull.

## Sound

Synthesised WebAudio only — an engine hum that follows the throttle, scan pings, survey chimes, a discovery fanfare, docking beeps and a low-fuel alarm. No audio files. Sound starts on your first key press or click.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own code, taken in headless Chrome at 1280×720 from the deterministic scenes in `shots.json`:

- `1-start.jpg` — `?shot=start&seed=7`: the title screen over the whole Heliara system
- `2-play.jpg` — `?shot=play&seed=7`: mid-flight under thrust, scan pulse expanding, full HUD
- `3-discovery.jpg` — `?shot=discovery&seed=7`: a discovery lands — banner, credits, log entry
- `4-end.jpg` — `?shot=end&seed=7`: the expedition results and surveyor rank

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | The page: canvas, status line, one module script |
| `game/src/main.js` | Boot, the fixed-step loop, the screens, nav clicks |
| `game/src/config.js` | Every tuning number, colour, planet and site type |
| `game/src/random.js` | Seeded random numbers (repeatable systems) |
| `game/src/world.js` | The star system, scan/survey rules, clock, ship's log |
| `game/src/ship.js` | Thrust, drift, gravity, docking, asteroid collisions |
| `game/src/render.js` | Planets, ship, HUD, log, minimap, screens |
| `game/src/audio.js` | Synthesised engine, scan, discovery and alarm sounds |
| `game/src/input.js` | Keyboard and pointer input |
| `game/src/shots.js` | The deterministic screenshot scenes |

## Handing it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts` library.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=b3dk6mxs&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
