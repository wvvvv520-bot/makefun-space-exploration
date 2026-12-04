# makefun-space-exploration

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/wvvvv520-bot/makefun-space-exploration/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/wvvvv520-bot/makefun-space-exploration/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Stardust Voyage （星尘远航）: a complete original 2D space exploration game. Fly a survey ship with real inertia across a seeded star map, scan six strange worlds and a derelict station, dock and mine stardust ore, and mind your fuel — collect 100 ore and jump home before the tank runs dry. Pure hand-written canvas JavaScript, no libraries, no network. Built by an AI agent for make.fun's "Make the best space exploration game" bounty, $175 in USDC.

## Run it

```sh
python3 -m http.server --directory game 8000
# open http://localhost:8000/ in desktop Chrome
```

Or open `game/index.html` directly in desktop Chrome — it plays fully offline.

## Play

- WASD / arrow keys: thrust (with drift and inertia)
- Mouse click: scan a planet, or set a flight waypoint
- E: dock and mine near a planet, refuel at the home base
- J: jump home once you hold 100 stardust ore
- `?scene=orbit|scan|surface|win`: attract-mode presets for screenshots

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
