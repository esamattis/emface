#!/usr/bin/env bash
# Builds bin/emface.prg. Creates the signing key outside the repo on first use.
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
SDK_BIN="$(connect-iq-sdk-manager sdk current-path --bin)"
# The compiler keeps intermediate files next to its output, so parallel builds need own directories.
mkdir -p "$WORK"
# A failed build must not leave an old app to be run or deployed.
rm -f "$OUT"
"$SDK_BIN/monkeyc" -f "$JUNGLE" -d vivoactive5 -o "$WORK/emface.prg" -y "$KEY" -w -l 2 "${EXTRA[@]}"
cp "$WORK/emface.prg" "$OUT"
