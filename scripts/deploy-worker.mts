#!/usr/bin/env node
// Deploys the Worker to the address in ~/.config/emface/worker_url. Run with "pnpm run deploy" in worker/.
// Without a saved address it is deployed only to workers.dev, and wrangler prints the address.
// Arguments are passed to wrangler, such as --dry-run.
import { $, path } from "zx";
import { hasWorkerUrl, readWorkerUrl } from "./config.mts";
import { check, ROOT } from "./lib.mts";

const args = process.argv.slice(2);
const url = hasWorkerUrl() ? check(readWorkerUrl) : undefined;
// Every Worker gets its workers.dev address by itself, others are custom domains.
if (url && !url.endsWith(".workers.dev")) {
    args.unshift("--domain", new URL(url).host);
}
const { exitCode } = await $({
    cwd: path.join(ROOT, "worker"),
    stdio: "inherit",
    nothrow: true,
})`pnpm exec wrangler deploy ${args}`;
process.exitCode = exitCode ?? 1;
