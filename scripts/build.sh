#!/usr/bin/env bash
# Builds bin/emface.prg. Creates the signing key outside the repo on first use.
set -euo pipefail
cd "$(dirname "$0")/.."
KEY="${EMFACE_KEY:-$HOME/.config/emface/developer_key.der}"
if [ ! -f "$KEY" ]; then
    mkdir -p "$(dirname "$KEY")"
    (umask 077; openssl genrsa 4096 2>/dev/null | openssl pkcs8 -topk8 -nocrypt -outform DER -out "$KEY")
    echo "Created signing key $KEY"
fi
SDK_BIN="$(connect-iq-sdk-manager sdk current-path --bin)"
mkdir -p bin
"$SDK_BIN/monkeyc" -f monkey.jungle -d vivoactive5 -o bin/emface.prg -y "$KEY" -w -l 2 "$@"
