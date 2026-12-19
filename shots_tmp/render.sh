#!/bin/bash
cd /home/hermes/makefun/flight/cumulus-run
for s in start play target end; do
  node /home/hermes/makefun/tools/shot.mjs "http://localhost:8081/index.html?shot=$s&seed=1" "shots_tmp/$s.png" 5000 1280 720 >/dev/null 2>&1
done
python3 stats.py shots_tmp/start.png shots_tmp/play.png shots_tmp/target.png shots_tmp/end.png
