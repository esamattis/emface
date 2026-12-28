#!/usr/bin/env bash
# Prints a token of the Worker API. Creates it outside the repo on first use.
#   watch  compiled into the watch face, reads the data
#   car    for the system that sends the state of the car, such as Home Assistant
set -euo pipefail
case "${1:-}" in
    watch | car) ;;
    *) echo "Usage: $0 watch|car" >&2; exit 2 ;;
esac
FILE="${EMFACE_CONFIG:-$HOME/.config/emface}/$1_token"
if [ ! -s "$FILE" ]; then
    mkdir -p "$(dirname "$FILE")"
    (umask 077; openssl rand -hex 32 >"$FILE")
    echo "Created token $FILE. Run scripts/upload-token-checksums.sh to take it into use." >&2
fi
cat "$FILE"
