# emface

Garmin watch face in Monkey C for watches with a round 390x390 AMOLED touch screen (128 kB memory limit, 64 kB background process limit), with a Cloudflare Worker in `worker/`.

## Supported watches

- **The vívoactive 5 is the main target.** Design for it, and never change how it looks to make another watch look better.
- **Test only the vívoactive 5 in the simulator.** Do not build or run the other watches after a change, unless the user asks for it.
- **The others in `manifest.xml` are supported only on a best effort basis.** If one causes trouble, drop it instead of adding complexity.
- Fonts differ between the watches. If asked to check the others, the most different ones are `fr165` (widest time), `venu3s`, `fr170` and `epix2pro42mm` (condensed fonts).
- To add a watch, it must have the same screen, a touch screen for the forecast, and Connect IQ 5.0.0 or newer. Add it to `manifest.xml`, `README.md` and `worker/src/page.ts`. The Instinct 3 AMOLED 45mm and Instinct Crossover AMOLED are left out because they have no touch screen, and the hands of the Crossover cover the time.

## Git workflow

- **Work directly on `main`** in the main checkout. Do not create branches or worktrees.
- **Always commit when a change is done and its checks pass**, without being asked. Put separate features in separate commits.

## Simulator and tests

After every change that can affect how the face looks, build and run it in the simulator:

```bash
scripts/build.mts && scripts/simulate.mts
```

- Runs headless under Xvfb and saves `bin/simulator.png` (3 s after load) and `bin/simulator.log`.
- `SIM_WAIT=<seconds>` waits longer (e.g. for a fetch). `SIM_HOLD=290` holds the lower half to open the forecast, and `SIM_HOLD=100` the upper half to fetch.
- Pass the same flag to both scripts for other modes:
  - `--demo`: shows the full price gradient (`bin/simulator-demo.png`). Run and show this too when the price ring changes.
  - `--test`: runs unit tests (`source/Tests.mc`) and clears the simulator cache. Run after any logic change.
  - `--device <id>`: another watch from `manifest.xml`, such as `--device fr165`. Can be combined with the other flags. The id is added to the names of the files: `bin/emface-fr165.prg`, `bin/simulator-fr165-demo.png`. Without it, the vívoactive 5 is used.
  - `--abroad`: runs the watch build in Kansas (no nearby station). Run `--test` before switching between simulator and watch builds; after that, fetching may wait up to 5 minutes.
- Builds can run in parallel, but simulator runs cannot. The simulator makes real requests and persists cache/retry state across runs.
- Always inspect the screenshot yourself, and **always embed it in your reply** with its absolute path before deploying to the watch:
  ```markdown
  ![emface in the simulator](/home/esamatti/code/emface/bin/simulator.png)
  ```
  Each run overwrites `bin/simulator.png`, so copy to separate names in `bin/` when showing multiple states.
- The screenshot only shows active mode; mention explicitly when a change affects always-on mode.

## Scripts

The scripts in `scripts/` are TypeScript with [zx](https://google.github.io/zx/), run directly by Node. Run `pnpm install` once in the root of the repo, and `pnpm test` there after changing them.

## Worker

- Run `pnpm test` in `worker/` after changes.
- Deploy with `emsecrets env CLOUDFLARE_API_TOKEN=cf_api_token -- pnpm run deploy`.
- A deploy takes a while to go live. Before checking the live Worker, wait until the `x-emface-version` header (version ID and upload time, in every Worker response but not in static files) has the `Current Version ID` printed by the deploy:
  ```bash
  timeout 60 sh -c 'until curl -s -o /dev/null -D - "$1/" | grep -i "^x-emface-version: $0"; do sleep 2; done' <version-id> "$(scripts/worker-url.mts)"
  ```
- Refresh `worker/src/fallback-stations.generated.ts` occasionally with `pnpm run update-fallback-stations`.
- After changing a token (`~/.config/emface/watch_token` or `car_token`), upload checksums with `emsecrets env CLOUDFLARE_API_TOKEN=cf_api_token -- scripts/upload-token-checksums.mts`.

## Keep the front page and docs up to date

**Whenever the watch face changes, update the Worker front page in the same change:**

1. Run `scripts/update-page-screenshot.mts`.
2. Verify the callout lines in `worker/src/face.ts` still point at the right parts.
3. Update the text in `worker/src/page.ts` (and keep `PRICE_STOPS` and `SYMBOLS` in sync with the watch face).
4. Check the page at phone and desktop widths, and deploy the Worker.

Where to document:

- **Front page (`worker/src/page.ts`)**: how to read the face, privacy, and links. No technical details.
- **`README.md`**: user-facing technical details (fetching, Car API). Keep the `Car API` heading (linked from the front page) and use `workers.dev` in examples.
- **Skills in `.agents/skills/`**: source of truth for setup, development, and deployment. Link to them instead of repeating steps. Keep the `deploy-worker` skill path (linked from the front page).

## Constraints and gotchas

- **No hard-coded address**: Everyone installs the Worker to their own domain. Its address is only in `~/.config/emface/worker_url` (read it with `scripts/worker-url.mts`), and the Worker uses the origin of the request.
- **Secrets & privacy**:
  - Never commit or publish tokens or compiled builds (`build.mts` embeds the watch token and the Worker address via `bin/generated/Token.mc`).
  - Never commit personal car details or Home Assistant entities.
  - Keep Worker invocation logs off so user location is never logged.
- **Backwards compatibility**: Watches in use depend on the `/watch` response format—keep it compatible. In particular, never add new values to the forecast `weather` field (old watches draw unknown values as sleet); add new forecast icons via `symbol` instead.
- **Reliability & hardware**:
  - Keep Worker responses small (64 kB background process limit).
  - Errors must never stop future background fetches.
  - In always-on mode, keep few pixels lit and shift them every minute to avoid AMOLED burn-in.
  - When changing the car lock icon, check how it looks between 11:45 and 12:15 (the price ring arrow sits right above it).
