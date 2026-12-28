#!/usr/bin/env bash
# Runs a build from scripts/build.sh in the simulator on a virtual display.
#   (none)  runs bin/emface-simulator.prg, which is in Helsinki, saves bin/simulator.png
#   --abroad  runs the watch build bin/emface.prg, which is in Kansas in the simulator, saves
#           bin/simulator-abroad.png
#   --demo  runs bin/emface-demo.prg, saves bin/simulator-demo.png
#   --test  runs the unit tests in bin/emface-test.prg, fails if any of them fails
# SIM_HOLD=290 holds a finger at that height of the 390x390 screen before the screenshot.
# Only one can run at a time, because the simulator uses a fixed port.
set -euo pipefail
cd "$(dirname "$0")/.."
PRG=bin/emface-simulator.prg PNG=bin/simulator.png LOG=bin/simulator.log ARGS=()
case "${1:-}" in
    --demo) PRG=bin/emface-demo.prg PNG=bin/simulator-demo.png LOG=bin/simulator-demo.log ;;
    --test) PRG=bin/emface-test.prg PNG= LOG=bin/simulator-test.log ARGS=(-t) ;;
    --abroad) PRG=bin/emface.prg PNG=bin/simulator-abroad.png LOG=bin/simulator-abroad.log ;;
    '') ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
esac
SDK_BIN="$(connect-iq-sdk-manager sdk current-path --bin)"
exec 9>bin/simulator.lock
flock -w 60 9 || { echo "Another simulator run is in progress" >&2; exit 1; }
exec 3< <(exec Xvfb -displayfd 1 -screen 0 1000x1000x24 -nolisten tcp 2>/dev/null 9>&-)
XVFB=$!
SIM= RUN=
cleanup() {
    # Nothing here may stop the cleanup: a simulator left running blocks the port.
    set +e
    [ -z "$RUN" ] || pkill -P "$RUN"
    kill $RUN $SIM $XVFB 2>/dev/null
}
trap cleanup EXIT
read -r -t 10 N <&3
export DISPLAY=":$N" TZ="${TZ:-Europe/Helsinki}"
"$SDK_BIN/simulator" >"$LOG" 2>&1 9>&- &
SIM=$!
for _ in $(seq 60); do xdotool search --name 'CIQ|Connect IQ' >/dev/null 2>&1 && break; sleep 0.25; done
# monkeydo stays attached to the app, so run it in the background; retry until the simulator listens.
(for _ in $(seq 10); do "$SDK_BIN/monkeydo" "$PRG" vivoactive5 "${ARGS[@]}" && break; sleep 1; done) >>"$LOG" 2>&1 9>&- &
RUN=$!
if [ -z "$PNG" ]; then
    for _ in $(seq 120); do grep -qE '^(PASSED|FAILED) \(' "$LOG" && break; sleep 0.25; done
    cat "$LOG"
    grep -qE '^PASSED \(' "$LOG"
    exit
fi
# The window grows from its empty size when the watch is loaded.
for _ in $(seq 120); do
    size=$(import -window root -trim +repage -format '%h' info:- 2>/dev/null || echo 0)
    [ "$size" -gt 900 ] && break
    sleep 0.25
done
[ "$size" -gt 900 ] || { echo "The app did not load, see $LOG" >&2; exit 1; }
sleep "${SIM_WAIT:-3}"
if [ -n "${SIM_HOLD:-}" ]; then
    # The screen starts at 98,263 in the window.
    xdotool mousemove $((98 + 195)) $((263 + SIM_HOLD)) mousedown 1
    sleep 1.5
    xdotool mouseup 1
    sleep 1
fi
import -window root -crop 588x944+0+0 +repage "$PNG"
echo "Saved $PWD/$PNG"
if grep -A2 '^Error:' "$LOG"; then
    echo "The app crashed, see $LOG" >&2
    exit 1
fi
