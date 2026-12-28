---
name: deploy-worker
description: Self-host the emface Worker on Cloudflare, or deploy changes to it.
---

# Deploy the Worker to Cloudflare

The watch face gets all its data from the Worker in `worker/`. Its API is private, so everyone who uses
the face runs their own Worker and compiles its address and token into their own build.

## Set up your own

You need a Cloudflare account, and the tools from the `setup-dev-env` skill to build the face.
Run the commands in the root of the repo.

1. **Choose the address.** The default is `https://emface.<your-subdomain>.workers.dev`. The subdomain
   is in the Cloudflare dashboard under Workers & Pages. You can also use your own domain, if it is in
   your Cloudflare account. Save the address, which both the deploy and the build of the face use:

   ```bash
   mkdir -p ~/.config/emface
   echo https://emface.<your-subdomain>.workers.dev >~/.config/emface/worker_url
   ```

2. **Deploy.** The first deploy also creates the KV namespace for the car, and the custom domain if you
   chose one.

   ```bash
   pnpm install # for the scripts
   cd worker
   pnpm install
   pnpm exec wrangler login
   pnpm run deploy
   cd ..
   ```

   The deploy prints the address. Check that it is the one you saved. The API answers 401 to everything
   until the next step.
3. **Let the tokens in.** This creates `watch_token` and `car_token` in `~/.config/emface` if they are
   missing, and saves their SHA-256 checksums as secrets of the Worker. The Worker never gets the tokens.

   ```bash
   scripts/upload-token-checksums.mts
   ```

4. **Check it.** The first command should print 401 and the second the weather and prices as JSON:

   ```bash
   URL=$(scripts/worker-url.mts)
   curl -s -o /dev/null -w '%{http_code}\n' "$URL/watch"
   curl -s -H "Authorization: Bearer $(scripts/token.mts watch)" "$URL/watch?location=60.17,24.94&prices=1"
   ```

5. **Install the face.** Follow the `deploy` skill. The build compiles the address and the watch token into the face.
6. **Optional: show your car.** Send its lock and battery to `/car` with `car_token`. See
   "Car API" in `README.md`, which has an example for Home Assistant too.

## Keep private

- Never commit or share the tokens, or `bin/emface.prg`, which has the watch token inside.
- Back up `~/.config/emface`. A new watch token needs a new build on the watch.

## Deploy changes

```bash
cd worker
pnpm test
pnpm run deploy
```

Watches in use depend on the response format, so keep it compatible.

The author of the repo does not use `wrangler login`, but runs both the deploy and
`scripts/upload-token-checksums.mts` with `emsecrets env CLOUDFLARE_API_TOKEN=cf_api_token -- `.

## Problems

- **The watch says "error 401"**: the token in the face does not match the checksum in the Worker. Run
  `scripts/upload-token-checksums.mts`, then build and install the face again.
- **The address changed**: save the new one to `~/.config/emface/worker_url`, deploy the Worker, then build and
  install the face again. Remove an old custom domain in the Cloudflare dashboard.
- **The API answers 401 with the right token**: the secrets are missing. List them with
  `pnpm exec wrangler secret list` in `worker/`.
- **The car is not shown**: updates expire after two hours, and the watch fetches about every 15 minutes.
