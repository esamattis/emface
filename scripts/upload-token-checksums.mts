#!/usr/bin/env node
// Saves the SHA-256 checksums of the API tokens as secrets of the Worker, which never gets the tokens.
// Needs CLOUDFLARE_API_TOKEN. Run again after changing a token.
import { createHash } from "node:crypto";
import { $, path } from "zx";
import { readToken, TOKENS } from "./config.mts";
import { ROOT } from "./lib.mts";

const run = $({ cwd: path.join(ROOT, "worker"), verbose: true });
for (const name of TOKENS) {
    const checksum = createHash("sha256").update(readToken(name)).digest("hex");
    const secret = `${name.toUpperCase()}_TOKEN_SHA256`;
    await run({ input: checksum })`pnpm exec wrangler secret put ${secret}`;
}
