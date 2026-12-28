#!/usr/bin/env bash
# Builds bin/emface.prg for the watch, and bin/emface-simulator.prg, which is the same but in
# Helsinki. Creates the signing key and the API token outside the repo on first use. The token and the
# address of the Worker (see scripts/worker-url.sh) are compiled into the builds, so do not publish them.
#   --demo  builds bin/emface-demo.prg with made-up prices that show every color
#   --test  builds bin/emface-test.prg with the unit tests
set -euo pipefail
cd "$(dirname "$0")/.."
JUNGLE=monkey.jungle OUT=bin/emface.prg WORK=bin/build/live EXTRA=()
case "${1:-}" in
    --demo) JUNGLE=demo.jungle OUT=bin/emface-demo.prg WORK=bin/build/demo ;;
    --test) OUT=bin/emface-test.prg WORK=bin/build/test EXTRA=(-t) ;;
    '') ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
esac
KEY="${EMFACE_KEY:-$HOME/.config/emface/developer_key.der}"
if [ ! -f "$KEY" ]; then
    mkdir -p "$(dirname "$KEY")"
    (umask 077; openssl genrsa 4096 2>/dev/null | openssl pkcs8 -topk8 -nocrypt -outform DER -out "$KEY")
    echo "Created signing key $KEY"
fi
# Moved into place, because another build may be reading it.
TOKEN=$(scripts/token.sh watch)
WORKER_URL=$(scripts/worker-url.sh)
mkdir -p bin/generated
generated=$(mktemp bin/token.XXXXXX)
cat >"$generated" <<MC
// Written by scripts/build.sh. Never commit this.
(:background)
module Token {
    const WATCH = "$TOKEN";
}
(:background)
module Worker {
    const URL = "$WORKER_URL";
}
MC
mv "$generated" bin/generated/Token.mc
SDK_BIN="$(connect-iq-sdk-manager sdk current-path --bin)"
build() {
    local jungle=$1 out=$2 work=$3
    # The compiler keeps intermediate files next to its output, so parallel builds need own directories.
    mkdir -p "$work"
    # A failed build must not leave an old app to be run or deployed.
    rm -f "$out"
    "$SDK_BIN/monkeyc" -f "$jungle" -d vivoactive5 -o "$work/emface.prg" -y "$KEY" -w -l 2 "${EXTRA[@]}" || return
    cp "$work/emface.prg" "$out"
}
SIMULATOR=
if [ $# -eq 0 ]; then
    build simulator.jungle bin/emface-simulator.prg bin/build/simulator &
    SIMULATOR=$!
fi
build "$JUNGLE" "$OUT" "$WORK"
[ -z "$SIMULATOR" ] || wait "$SIMULATOR"
