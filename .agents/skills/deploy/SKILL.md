---
name: deploy
description: Deploy emface to the watch over USB.
---

# Deploy to the watch

1. Build: `scripts/build.mts`
2. Run `scripts/simulate.mts` and show the user the screenshot (see `AGENTS.md`).
3. With the watch plugged in to the Proxmox host, run `scripts/deploy.mts`. It replaces the
   previous `GARMIN/Apps/emface.prg` and exits non-zero if the copy can't be confirmed.
4. Ask the user to unplug the watch, which installs the face. To select it, they long-press
   the current watch face and pick **emface**.

Only the user can confirm that the face runs on the watch.

## Other watches than the vívoactive 5

Build and simulate with `--device <id>`, using the id from `manifest.xml`, such as `fr165`. `scripts/deploy.mts` only
copies the vívoactive 5 build, so copy `bin/emface-<id>.prg` to `GARMIN/Apps` on the watch yourself, as `emface.prg`. This has not
been tried on a real watch.

## Problems

- **`No Garmin device on USB`**: ask the user to plug in the watch, or to replug it.
- **`wrong USB mode`**: see "Stuck in the wrong USB mode" below.
- **`GARMIN/Apps not found`**: the watch is connected but its files can't be read. Check access to
  the device, see "USB access" in the `setup-dev-env` skill. If that is fine, ask the user to replug.
- **`Copy could not be confirmed`**: read `bin/deploy.log`, then list the files with `mtp-files`.
- `mtp-sendfile` can't resolve the path `/GARMIN/Apps` on this watch. The script passes the
  numeric folder id instead.
- "UNKNOWN in libmtp" and "extended association type" messages are harmless.
- Never delete other files on the watch.

## Stuck in the wrong USB mode

**Update this section whenever a deploy tells something new about this**, such as whether the USB
reset worked, or what else helped. Add a line with the date to the log, and correct the rest.

The watch often connects in a mode without file storage. `lsusb -d 091e:` shows the mode:

- `091e:0003`: stuck. Only Garmin's own USB protocol (one vendor specific interface), no MTP.
- `091e:514a`: works. MTP file storage.

Known:

- Replugging the watch fixes it. Waiting does not.
- It is not about permissions: the device was readable and writable when it was stuck.
- The watch has no MTP setting, and the user has no passcode or watch lock. Do not suggest them.

Not known:

- The cause. A guess is that the watch starts in the Garmin mode and sometimes fails to switch to
  MTP. A bad contact in the cable is also possible.
- Whether a USB reset helps. `scripts/deploy.mts` waits 5 seconds, resets the USB connection and waits
  15 seconds more. A reset does not cut the power like replugging does. If it fails, ask the user to replug.

If the reset turns out not to help, remove it from the script. Other ideas: another cable or USB
port, or cutting the power of the port on the Proxmox host, if the hub supports it.

Log:

- 2026-12-28: stuck in `091e:0003` for minutes. Replugging changed it to `091e:514a`, and the
  deploy worked. The USB reset was added after this, so it has not been tried on a stuck watch.
