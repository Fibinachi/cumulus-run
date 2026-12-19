# cumulus-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Fibinachi/cumulus-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Fibinachi/cumulus-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Cumulus Run is a chase-view flight game that runs offline in a desktop browser from static
files. Fly a small propeller aircraft over a low-poly coast, hills and a river, through a
sequence of orange target gates, and bring it back to the runway. The panel carries a live
airspeed dial, altimeter, vertical speed, artificial horizon, heading strip, fuel gauge and
throttle bar; the HUD reads altitude, speed and heading.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Hand it in (writes out/game, out/screenshots and out/dossier.json):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Keys: W/S or Up/Down pitch, A/D or Left/Right roll, Q/E rudder, Shift/Ctrl throttle,
Space gear, P pause, R restart.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
