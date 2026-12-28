---
name: setup-dev-env
description: Set up the emface dev environment from scratch.
---

# Set up the dev environment

Written for an Ubuntu 24.04 unprivileged LXC container on Proxmox, with the watch plugged in
to the host. Give the user the `sudo` and Proxmox host commands to run themselves.

## 1. Packages

```bash
sudo apt-get install --no-install-recommends openjdk-21-jre-headless openssl xvfb \
    mtp-tools libwebkit2gtk-4.1-0 xdotool imagemagick
```

Without `--no-install-recommends`, apt replaces `fuse` with `fuse3`. Check for missing simulator
libraries after step 2 with `ldd "$(connect-iq-sdk-manager sdk current-path --bin)/simulator"`.

## 2. Connect IQ SDK

Install the `connect-iq-sdk-manager` binary to `~/.local/bin` from the
[releases](https://github.com/lindell/connect-iq-sdk-manager-cli/releases) (v0.8.4 is known to
work) and verify it against `checksums.txt`. It is a community tool, not Garmin's.

```bash
connect-iq-sdk-manager agreement view
connect-iq-sdk-manager agreement accept --agreement-hash=<hash>
connect-iq-sdk-manager login
connect-iq-sdk-manager sdk set 9.3.1
connect-iq-sdk-manager device download --device vivoactive5 --include-fonts
```

To build for another watch, use its id from `manifest.xml`. To download all of them:

```bash
connect-iq-sdk-manager device download --manifest manifest.xml --include-fonts
```

- The user must accept the licence themselves. Ask before running `agreement accept`.
- `login` reads `GARMIN_USERNAME` and `GARMIN_PASSWORD`. Get them through a private secret
  prompt, never in chat.

## 3. Scripts

The scripts in `scripts/` need Node and pnpm, in the versions in `package.json`. `mise install` installs them. Then in
the root of the repo:

```bash
pnpm install && pnpm test
```

## 4. Signing key

`scripts/build.mts` creates `~/.config/emface/developer_key.der` if it is missing. On a new
machine, restore the user's backup first: updates must be signed with the same key. The key
must be PKCS#8 DER. Never commit it.

Restore `watch_token`, `car_token` and `worker_url` to the same directory too. `build.mts` needs the address of
the Worker in `worker_url`. If there is no Worker yet, follow the `deploy-worker` skill first. `build.mts` creates a new watch token if
it is missing, and the Worker rejects it until `scripts/upload-token-checksums.mts` is run.

## 5. USB access

On the Proxmox host (the container is 112, `devbox`):

```bash
cat > /etc/udev/rules.d/99-garmin.rules <<'RULE'
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="091e", MODE="0666"
RULE
udevadm control --reload
udevadm trigger --subsystem-match=usb --attr-match=idVendor=091e
```

Add to `/etc/pve/lxc/112.conf`, above any `[snapshot]` section, then run `pct reboot 112`
(this also ends agent sessions running in the container):

```
lxc.cgroup2.devices.allow: c 189:* rwm
lxc.mount.entry: /dev/bus/usb dev/bus/usb none bind,optional,create=dir
```

The whole USB directory is shared because the device number changes on every replug.

## 6. Worker

```bash
(cd worker && pnpm install && pnpm test)
```

## 7. Verify

```bash
scripts/build.mts --test && scripts/simulate.mts --test
scripts/build.mts && scripts/simulate.mts
mtp-detect | grep Model    # vívoactive 5, or your watch
```
