#!/usr/bin/env bash
# Deploys the Worker to the address in scripts/worker-url.sh. Run with "pnpm run deploy" in worker/.
# Without a saved address it is deployed only to workers.dev, and wrangler prints the address.
# Arguments are passed to wrangler, such as --dry-run.
set -euo pipefail
cd "$(dirname "$0")/.."
DOMAIN=()
if [ -e "${EMFACE_CONFIG:-$HOME/.config/emface}/worker_url" ]; then
    url=$(scripts/worker-url.sh)
    # Every Worker gets its workers.dev address by itself, others are custom domains.
    [[ "$url" == *.workers.dev ]] || DOMAIN=(--domain "${url#https://}")
fi
cd worker
exec pnpm exec wrangler deploy "${DOMAIN[@]}" "$@"
