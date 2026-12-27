# emface

Garmin vívoactive 5 watch face in Monkey C: 390x390 round AMOLED, 128 kB memory limit.

## Simulator

After every change that can affect how the face looks, build it and run it in the simulator:

```bash
scripts/build.sh && scripts/simulate.sh
```

`simulate.sh` needs no display. It starts the simulator under Xvfb, loads `bin/emface.prg`, saves
`bin/simulator.png` and shuts everything down. It takes the screenshot 3 seconds after the face
has loaded. To wait longer, for example for a price fetch, use `SIM_WAIT=6 scripts/simulate.sh`.
The log with the `System.println` output is in `bin/simulator.log`.

Pass the same option to both scripts for the other builds:

- `--demo`: made-up prices that show every color, saved to `bin/simulator-demo.png`. Real prices
  are often all in one band, so show this too when the ring changes.
- `--test`: the unit tests in `source/Tests.mc`. Run them after changing any logic.

Builds can run in parallel, but simulator runs can't. The simulator makes real web requests, and
keeps the cached prices and retry state between runs, so a run may not fetch anything.

The script succeeds even if the app crashes, so always look at the screenshot yourself.

**Always show the user the simulator screenshot**, without being asked, and before deploying to
the watch. Embed it in the reply with its absolute path:

```markdown
![emface in the simulator](/home/esamatti/code/emface/bin/simulator.png)
```

Each run overwrites `bin/simulator.png`. To show several versions or states, copy each one to its
own name in `bin/` first.

## Electricity prices

The ring shows the next 12 hours in 15 minute segments, placed like on an analog clock. The colors
are the same as `PRICE_BANDS` in emdash (`price-bar-chart.tsx`).

- `PriceService` fetches in the background process, which is the only place where a watch face can
  make web requests. It has 64 kB of memory, so responses must be small.
- `FetchSchedule` decides when: daily at 14:15, with retries until tomorrow's prices are cached.
- `PriceStore` keeps the cache and the retry state in `Storage`.

`worker/` is the Cloudflare Worker that shrinks the data for the watch, at
https://emface.esamatti.workers.dev:

- `/prices`: 15 minute prices from porssisahko.net, from the current one onwards.
- `/temperatures?stations=fmi:101191,road:5004`: latest temperatures from FMI and Digitraffic
  stations. The watch face does not use it yet.

In `worker/`, run `pnpm test` after changes. Deploy with
`emsecrets env CLOUDFLARE_API_TOKEN=cf_api_token -- pnpm run deploy`. Watches in use depend on the
response format, so keep it compatible.

## Always-on mode

`onUpdate` draws a dimmed face when `_lowPower` is set, without the price ring. Keep few pixels lit and move them every
minute to avoid AMOLED burn-in. The screenshot only shows the active mode, so say so when a change
affects always-on mode.
