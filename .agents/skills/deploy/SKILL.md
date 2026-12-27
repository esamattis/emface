---
name: deploy
description: Deploy emface to the watch over USB.
---

# Deploy to the watch

1. Build: `scripts/build.sh`
2. Run `scripts/simulate.sh` and show the user the screenshot (see `AGENTS.md`).
3. With the watch plugged in to the Proxmox host, run `scripts/deploy.sh`. It replaces the
   previous `GARMIN/Apps/emface.prg` and exits non-zero if the copy can't be confirmed.
4. Ask the user to unplug the watch, which installs the face. To select it, they long-press
   the current watch face and pick **emface**.

Only the user can confirm that the face runs on the watch.

## Problems

- **`GARMIN/Apps not found`**: check `lsusb -d 091e:`. If the watch is missing, ask the user to
  replug it. If it is listed but can't be opened, see "USB access" in the `setup-dev-env` skill.
- **`Copy could not be confirmed`**: read `bin/deploy.log`, then list the files with `mtp-files`.
- `mtp-sendfile` can't resolve the path `/GARMIN/Apps` on this watch. The script passes the
  numeric folder id instead.
- "UNKNOWN in libmtp" and "extended association type" messages are harmless.
- Never delete other files on the watch.
