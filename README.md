# emface

Garmin vívoactive 5 watch face in Monkey C.

```bash
scripts/build.sh     # build bin/emface.prg
scripts/simulate.sh  # run it in the simulator, save bin/simulator.png
scripts/deploy.sh    # copy it to the USB-connected watch, then unplug the watch
```

Needs `connect-iq-sdk-manager` with SDK 9.3.1 and the `vivoactive5` device files, plus Java,
`mtp-tools`, Xvfb, `xdotool` and ImageMagick.

The signing key is created on first build in `~/.config/emface/developer_key.der`. Back it up:
app updates must be signed with the same key.
