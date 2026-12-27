#!/usr/bin/env bash
# Copies bin/emface.prg to GARMIN/Apps on the USB-connected watch and checks that it arrived.
set -euo pipefail
cd "$(dirname "$0")/.."
export LANG=C.UTF-8
SIZE=$(stat -c %s bin/emface.prg)

folders=$(timeout 60 mtp-folders 2>/dev/null || true)
APPS=$(awk 'tolower($2) == "apps" && NF == 2 { print $1; exit }' <<<"$folders")
[ -n "$APPS" ] || { echo "GARMIN/Apps not found. Is the watch plugged in?" >&2; exit 1; }

# Prints the file id and size of each emface.prg in the Apps folder.
installed() {
    local files
    files=$(timeout 60 mtp-files 2>/dev/null)
    awk -v apps="$APPS" '
        /^File ID:/ { id = $3 }
        /Filename:/ { name = tolower($2) }
        /File size/ { size = $3 }
        /Parent ID:/ && $3 == apps && name == "emface.prg" { print id, size }
    ' <<<"$files"
}

# MTP allows duplicate names, so remove the previous copy first.
old=$(installed)
while read -r id _; do
    [ -z "$id" ] || timeout 60 mtp-delfile -n "$id" >/dev/null 2>&1
done <<<"$old"

# mtp-sendfile can't resolve /GARMIN/Apps on this watch, but accepts the folder id.
timeout 60 mtp-sendfile bin/emface.prg "$APPS/emface.prg" >bin/deploy.log 2>&1 || true

new=$(installed)
if [ "${new#* }" = "$SIZE" ]; then
    echo "OK: emface.prg is on the watch ($SIZE bytes). Unplug the watch to install it."
else
    echo "Copy could not be confirmed. Found: '${new:-nothing}', expected $SIZE bytes. See bin/deploy.log." >&2
    exit 1
fi
