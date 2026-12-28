#!/usr/bin/env bash
# Saves the SHA-256 checksums of the API tokens as secrets of the Worker, which never gets the tokens.
# Needs CLOUDFLARE_API_TOKEN. Run again after changing a token.
set -euo pipefail
cd "$(dirname "$0")/.."
for name in watch car; do
    token=$(scripts/token.sh "$name")
    checksum=$(printf %s "$token" | sha256sum | cut -d ' ' -f 1)
    (cd worker && printf %s "$checksum" | pnpm exec wrangler secret put "${name^^}_TOKEN_SHA256")
done
