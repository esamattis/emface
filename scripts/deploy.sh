#!/usr/bin/env bash
# Copies bin/emface.prg to GARMIN/Apps on the USB-connected watch and checks that it arrived.
set -euo pipefail
cd "$(dirname "$0")/.."
export LANG=C.UTF-8
SIZE=$(stat -c %s bin/emface.prg)

# The watch sometimes gets stuck in Garmin's own USB mode, 091e:0003, which has no file storage.
# See "Stuck in the wrong USB mode" in .agents/skills/deploy/SKILL.md.
usb_device() { lsusb -d 091e: | head -n 1 || true; }
is_stuck() { [[ "$(usb_device)" == *"ID 091e:0003"* ]]; }

# Waits until the watch is connected in another mode. The watch is gone for a moment when it switches.
wait_for_storage() {
    local device
    for _ in $(seq "$1"); do
        device=$(usb_device)
        [ -z "$device" ] || [[ "$device" == *"ID 091e:0003"* ]] || return 0
        sleep 1
    done
    return 1
}

# Same as unplugging for the USB connection, but does not cut the power.
reset_usb() {
    local bus device
    read -r _ bus _ device _ <<<"$(usb_device)"
    python3 - "/dev/bus/usb/$bus/${device%:}" <<'PY'
import fcntl, os, sys
USBDEVFS_RESET = 0x5514
fd = os.open(sys.argv[1], os.O_WRONLY)
fcntl.ioctl(fd, USBDEVFS_RESET, 0)
PY
}

[ -n "$(usb_device)" ] || { echo "No Garmin device on USB. Is the watch plugged in?" >&2; exit 1; }
# It may have just been plugged in and still switch by itself.
if is_stuck && ! wait_for_storage 5; then
    echo "The watch is in the wrong USB mode (091e:0003). Resetting its USB connection."
    reset_usb || echo "The USB reset failed." >&2
    if ! wait_for_storage 15; then
        echo "The watch is still in the wrong USB mode. Unplug it and plug it back in." >&2
        exit 1
    fi
    echo "The watch switched to the right USB mode."
fi

folders=$(timeout 60 mtp-folders 2>/dev/null || true)
APPS=$(awk 'tolower($2) == "apps" && NF == 2 { print $1; exit }' <<<"$folders")
[ -n "$APPS" ] || { echo "GARMIN/Apps not found on the watch." >&2; exit 1; }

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
