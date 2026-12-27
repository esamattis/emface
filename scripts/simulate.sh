#!/usr/bin/env bash
# Runs bin/emface.prg in the simulator on a virtual display and saves bin/simulator.png.
set -euo pipefail
cd "$(dirname "$0")/.."
SDK_BIN="$(connect-iq-sdk-manager sdk current-path --bin)"
LOG=bin/simulator.log
exec 3< <(exec Xvfb -displayfd 1 -screen 0 1000x1000x24 -nolisten tcp 2>/dev/null)
XVFB=$!
SIM= RUN=
trap 'kill $RUN $SIM $XVFB 2>/dev/null || true' EXIT
read -r -t 10 N <&3
export DISPLAY=":$N"
"$SDK_BIN/simulator" >"$LOG" 2>&1 &
SIM=$!
for _ in $(seq 60); do xdotool search --name 'CIQ|Connect IQ' >/dev/null 2>&1 && break; sleep 0.25; done
# monkeydo stays attached to the app, so run it in the background; retry until the simulator listens.
(for _ in $(seq 10); do "$SDK_BIN/monkeydo" bin/emface.prg vivoactive5 && break; sleep 1; done) >>"$LOG" 2>&1 &
RUN=$!
sleep "${SIM_WAIT:-10}"
import -window root -crop 588x944+0+0 +repage bin/simulator.png
echo "Saved $PWD/bin/simulator.png"
