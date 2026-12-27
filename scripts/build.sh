#!/usr/bin/env bash
# Builds bin/emface.prg. Creates the signing key outside the repo on first use.
#   --demo  builds bin/emface-demo.prg with made-up prices that show every color
#   --test  builds bin/emface-test.prg with the unit tests
set -euo pipefail
cd "$(dirname "$0")/.."
JUNGLE=monkey.jungle OUT=bin/emface.prg EXTRA=()
case "${1:-}" in
    --demo) JUNGLE=demo.jungle OUT=bin/emface-demo.prg ;;
    --test) OUT=bin/emface-test.prg EXTRA=(-t) ;;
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
mkdir -p bin
"$SDK_BIN/monkeyc" -f "$JUNGLE" -d vivoactive5 -o "$OUT" -y "$KEY" -w -l 2 "${EXTRA[@]}"
