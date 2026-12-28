#!/usr/bin/env bash
# Updates the screenshots on the front page of the Worker from the --demo build.
set -euo pipefail
cd "$(dirname "$0")/.."
scripts/build.sh --demo
# Choose a time zone where it is now 13, so that the arrow of the current 15 minutes is always in
# the same area. The sign is reversed in Etc/GMT names.
hours=$((13 - 10#$(date -u +%H)))
export TZ="Etc/GMT$(printf '%+d' $((-hours)))"
mkdir -p worker/public
# The 390x390 screen, without the picture of the watch around it.
save() {
    convert bin/simulator-demo.png -crop 390x390+99+264 +repage -strip "worker/public/$1.png"
}
SIM_HOLD=290 scripts/simulate.sh --demo
save forecast
scripts/simulate.sh --demo
save face
sed -i "s/SCREENSHOT_MINUTE = [0-9]*/SCREENSHOT_MINUTE = $(date +%-M)/" worker/src/face.ts
echo "Saved worker/public/face.png and forecast.png"
