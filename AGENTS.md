# emface

Garmin vívoactive 5 watch face in Monkey C: 390x390 round AMOLED, 128 kB memory limit.

## Commit after all changes

**Always commit when a change is done and its checks pass**, without being asked. Do not leave
finished work uncommitted. Put separate features in separate commits.

## Work directly on main

**Always work and commit directly on `main`**, in the main checkout. Do not create branches or worktrees.

## Keep the front page up to date

**Whenever the watch face changes, update the front page of the Worker in the same change.** It
explains how to read the face at https://emface.esamatti.fi/. This covers the look, the
colors and the behavior, such as when data is fetched or hidden.

1. Run `scripts/update-page-screenshot.sh`.
2. Check that the lines in `worker/src/face.ts` still point at the right parts.
3. Update the text in `worker/src/page.ts`.
4. Look at the page at phone and desktop widths, and deploy the Worker.

## Where to document

- **Front page**: how to read the face, privacy, and links. No technical details.
- **`README.md`**: technical details for users, such as how the fetching works and the car API. Update it when they change.
  Its examples use a `workers.dev` address. The front page links to its "Car API" heading, so keep the name.
- **Skills in `.agents/skills`**: the source of truth for how to set up, develop and deploy the face and the Worker. Link to
  them instead of repeating the steps elsewhere. The front page links to `deploy-worker` on GitHub, so keep its path.

## Simulator

After every change that can affect how the face looks, build it and run it in the simulator:

```bash
scripts/build.sh && scripts/simulate.sh
```

`simulate.sh` needs no display. It starts the simulator under Xvfb, loads `bin/emface-simulator.prg`, saves
`bin/simulator.png` and shuts everything down. It takes the screenshot 3 seconds after the face
has loaded. To wait longer, for example for a price fetch, use `SIM_WAIT=6 scripts/simulate.sh`.
`SIM_HOLD=290` first holds a finger at that height of the screen, which opens the forecast.
The log with the `System.println` output is in `bin/simulator.log`.

`build.sh` also builds `bin/emface.prg` for the watch. The simulator build differs from it only by its
location, which is Helsinki (`Location.current()`). The simulator itself is in Kansas and can't be
moved for a watch face. `scripts/simulate.sh --abroad` runs the watch build there, which shows the face
without a nearby station. The builds may share their cached data, so run `--test` before switching between them.
After that it can take 5 minutes before the next run is allowed to fetch.

Pass the same option to both scripts for the other builds:

- `--demo`: made-up prices that show the whole gradient and a made-up temperature, saved to `bin/simulator-demo.png`. Real prices
  often all have about the same color, so show this too when the ring changes.
- `--test`: the unit tests in `source/Tests.mc`. Run them after changing any logic. They clear the
  cached data of the simulator.

Builds can run in parallel, but simulator runs can't. The simulator makes real web requests, and
keeps the cached prices and retry state between runs, so a run may not fetch anything.

The script fails if the app crashes, but always look at the screenshot yourself too.

**Always show the user the simulator screenshot**, without being asked, and before deploying to
the watch. Embed it in the reply with its absolute path:

```markdown
![emface in the simulator](/home/esamatti/code/emface/bin/simulator.png)
```

Each run overwrites `bin/simulator.png`. To show several versions or states, copy each one to its
own name in `bin/` first.

## Electricity prices

The ring shows the next 12 hours in 15 minute segments, placed like on an analog clock. Segments
without a future price show the price 12 hours earlier, dimmed. A white arrow points at the current
segment. The current price is above the date in
the color of its segment, rounded to a whole number. Negative prices keep a decimal.

The color is a gradient: green at 1 c/kWh or less, lime at 7.5, yellow at 15, orange at 27.5 and red at 40 or more
(`PriceRing.STOPS`, and the same in `PRICE_STOPS` in `worker/src/page.ts`). The stops are in the middle of the price
bands of emdash, which has fixed colors, so the two do not match exactly.

## Temperature

Below the time are the source (a cloud for FMI, a road for Digitraffic) and name of the nearest FMI or Digitraffic station, its latest temperature
and gust, the age of that observation and the distance to the station. The gust is left out if the station does not measure it. Temperature and gust are
rounded to whole numbers on the watch. Long names are cut. The distance is in whole
kilometers, or "<1km". The Worker calculates it, so it is from the time of the fetch. When the fetches do not work, the reason
is shown in its place, because both do not fit. All of this is hidden when the observation is over two hours old.

If there is no station within 100 km, such as outside Finland, the face says "No station within 100 km"
instead, without a status dot (`drawNoStation`). The Worker tells this with `noStation`, so that it is not
mixed up with a failed fetch. The text is trusted for two hours if the fetches fail after that.

`Location` picks the location that is sent to the Worker. It is not rounded, because the Worker is private. A watch
face can't turn the GPS on, so it is the last GPS fix if that is under an hour old, and otherwise
the location of Garmin's weather data. The simulator build
is always in Helsinki.

## Forecast

Touch and hold on the lower half of the face (`EmfaceDelegate`) switches between the current weather
and the forecast. The current weather comes back after a minute. A watch face gets no other touch
events on the vívoactive 5. Holding the upper half is left for the menu of the watch.

The forecast has a row for today and tomorrow: weekday, icon, and the lowest (blue) and highest
temperature. Above them is the name of the weather station, without the source icon. The watch picks
the days by the local date and leaves out those it does not know.

The icon comes from two fields:

- `weather` is always there: `sun`, `cloud` (a sun behind a cloud), `rain`, `snow` or `sleet` (both rain
  and snow). Old versions of the face draw any other name as sleet, so **never add names to it**.
- `symbol` is there only when a more exact icon exists: `overcast` (a cloud without the sun), `thunder`
  or `freezing-rain` (a drop above a line of ice). The watch uses `weather` if it is missing or not known
  (`ForecastStore.icon`). Add new icons here, to `Icons.isSymbol`, and to
  `SYMBOLS` in `worker/src/page.ts`, which draws them all on the front page.

One hour of freezing rain or thunder is enough, because they are warnings. Freezing rain wins over
thunder, and both win over rain, snow and sleet. A dry day is overcast when over half of its hours are
overcast or foggy, and otherwise sunny when over half are clear. Fog has no icon of its own.

The data is from Open-Meteo. The Worker picks the icon and the lowest and highest temperature from the
same hours: between 7:00 and 22:00, and for today only those that are left, or all of them if none are.
It caches the response for an hour, because the free API limits requests by IP address.
Open-Meteo gets the location rounded to 0.1 degrees, because it is an outside service. The forecast is fetched with the temperature,
works outside Finland, and has no status dot. If a fetch fails, the old forecast stays.

## Battery

The line under the time is the battery of the watch (`drawBattery`). It shrinks from both ends towards the center over a gray
track, and a few pixels are left when the battery is empty. Green from 50%, yellow from 20%, orange from 10%, red below that. The `--demo` build always
shows 70%. It is not shown in always-on mode.

## Alarms

A bell after the date tells that the watch has alarms (`alarmCount`). Connect IQ does not give
watch faces the time of the alarm. The `--demo` build always shows the bell.

## Car

A lock at the top (green when locked, bright red and open when not, dark gray when stale) and a battery line above the time,
like that of the watch (`drawCar`). `POST /car` updates both with one request from any system, such as Home Assistant. The
data is about the owner of the Worker, so nothing about the car or its entities may be in this repo.

- The Worker keeps only the latest update, in Workers KV for two hours (`worker/src/car.ts`). `/watch`
  leaves `car` out when there is none.
- The car is **silently hidden** when it is not known. There is no status dot or error text. If the fetches
  fail, `CarStore` hides it two hours after the update.
- `measuredAt` is when the car was measured, and `time` is when the update arrived. The lock is stale when `measuredAt` is over
  35 minutes old (`CarStore.isStale`), or `time` if `measuredAt` is missing. Hiding the car depends only on `time`, so that a
  sleeping car has a dark lock instead of none. The battery line does not show staleness.
- `measuredAt` is optional in `POST /car` (`worker/src/timestamp.ts`). Datetimes without an offset are rejected instead of guessed.
- The arrow of the price ring is right above the lock between 11:45 and 12:15. Check it at that time if the lock changes.

## Fetching

- `FetchService` fetches in the background process, which is the only place where a watch face can
  make web requests. It has 64 kB of memory, so responses must be small. It asks for everything
  that is due with one request, to save battery.
- `FetchSchedule` decides when. Prices: daily at 14:15, with retries until tomorrow's prices are
  cached. Temperature: at most every 15 minutes. Background events must be 5 minutes apart.
- `Fetcher` runs the schedule and passes the results to `PriceStore`, `TemperatureStore` and `ForecastStore`, which
  keep them in `Storage`. The face may be closed when a fetch ends and get the result hours later,
  so `FetchService` includes the start time and what it asked for. Use those, not the current time.
- If a registered event is 5 minutes late, `Fetcher.update` deletes it and schedules a new one. Otherwise
  a missed event would stop the fetches for good.
- The clock of the watch may be set back, which leaves attempts and events in the future. `FetchSchedule`
  ignores them, and an event that is too far ahead is scheduled again. **Errors must never stop the fetches.**

`worker/` is the Cloudflare Worker that shrinks the data for the watch, at
https://emface.esamatti.fi:

- `/`: a landing page that tells what the face is for and how to read it, with a numbered screenshot. See "Keep the front
  page up to date".
- `POST /car` with `{"battery": 72, "locked": true}`: see "Car".
- `/watch?location=60.90,26.92&prices=1`: used by the watch face. Both parameters are optional.
  The location is for the temperature and the forecast. Data that was not asked for or that failed is null.
  `noStation` is true if there is no station within 100 km of the location.
  Prices start 12 hours ago.

Everything except the landing page needs a bearer token. There is one for the watch and another for `/car`,
in `~/.config/emface/watch_token` and `car_token` (`scripts/token.sh`). `build.sh` compiles the watch token
into the face through `bin/generated/Token.mc`, so **never commit or publish the tokens or the builds**. The
Worker has only their SHA-256 checksums, as the secrets `WATCH_TOKEN_SHA256` and `CAR_TOKEN_SHA256`. After changing
a token, run `emsecrets env CLOUDFLARE_API_TOKEN=cf_api_token -- scripts/upload-token-checksums.sh`. A changed
watch token stops the fetches with "error 401" until a new build is on the watch.

The Worker downloads the station list from FMI and Digitraffic and keeps it in Cloudflare's cache
(`src/stations.ts`). A list over a day old is refreshed in the background after the response, and
stays in use if that fails. `src/fallback-stations.generated.ts` is **only a fallback** for when
nothing is cached, such as after the cache has been evicted. Update it now and then with
`pnpm run update-fallback-stations`.

The Worker asks the 4 nearest stations at the same time, and the next 4 if none of those has an
observation under 40 minutes old (`src/nearest.ts`). The nearest fresh one wins, and if there is none,
the nearest one under an hour old. 40 minutes is also when the watch shows the observation as late.

The location of the user must not end up in logs, so invocation logs
are off.

The face is open source and meant to be compiled and hosted by its users.

In `worker/`, run `pnpm test` after changes. Deploy with
`emsecrets env CLOUDFLARE_API_TOKEN=cf_api_token -- pnpm run deploy`. Watches in use depend on the
response format, so keep it compatible.

## Status dots

The dots next to the price and the age of the observation tell the state of that data
(`FetchStatus`):

- green: up to date
- yellow: still shown, but the latest fetch failed or the data is late. For prices, tomorrow's are
  missing after 14:15. For the station, the observation is over 40 minutes old.
- red: fetched, but there is nothing to show
- gray: not fetched yet, or the location is not known

When the dot of the station is yellow or red, the reason is after the age instead of the distance (`FetchStatus.problem`): "no phone",
"no fetch" (no attempt in 30 minutes), "no reply" (the background process did not report back), "no data" (the
Worker had no temperature) or "error" with the response code. There is no reason if only the station is late.
The `--demo` build never shows it.

## Always-on mode

`onUpdate` draws a dimmed face when `_lowPower` is set, without the price ring. Keep few pixels lit and move them every
minute to avoid AMOLED burn-in. The screenshot only shows the active mode, so say so when a change
affects always-on mode.
