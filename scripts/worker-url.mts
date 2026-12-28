#!/usr/bin/env node
// Prints the address of your Worker, without a slash at the end. It is kept outside the repo, because
// everyone has their own. Saved with, for example:
//   echo https://emface.your-subdomain.workers.dev >~/.config/emface/worker_url
import { readWorkerUrl } from "./config.mts";
import { check } from "./lib.mts";

console.log(check(readWorkerUrl));
