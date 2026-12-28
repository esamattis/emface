# emface

Garmin vívoactive 5 watch face in Monkey C, with a ring of electricity prices for the next 12 hours
the temperature and gust of the nearest weather station, and the forecast for the day.
[How to read it](https://emface.esamatti.fi/). The data comes from
[porssisahko.net](https://porssisahko.net/api), FMI, [Digitraffic](https://www.digitraffic.fi/) and [Open-Meteo](https://open-meteo.com/) through the Cloudflare Worker in `worker/`.

```bash
scripts/build.sh     # build bin/emface.prg
scripts/simulate.sh  # run it in the simulator, save bin/simulator.png
scripts/build.sh --test && scripts/simulate.sh --test  # run the unit tests
scripts/deploy.sh    # copy it to the USB-connected watch, then unplug the watch
```

Needs `connect-iq-sdk-manager` with SDK 9.3.1 and the `vivoactive5` device files, plus Java,
`mtp-tools`, Xvfb, `xdotool` and ImageMagick.

The face is meant to be compiled by yourself, with your own Worker on Cloudflare. The API of the Worker is private,
and the address and token are compiled into the face, so do not publish the builds.
[How to deploy the Worker](.agents/skills/deploy-worker/SKILL.md).

The Worker can also show [the lock and battery of your car](https://emface.esamatti.fi/#car), which is optional.

The signing key is created on first build in `~/.config/emface/developer_key.der`. Back it up:
app updates must be signed with the same key.
