#!/usr/bin/env bash
# Prints the address of your Worker, without a slash at the end. It is kept outside the repo, because
# everyone has their own. Saved with, for example:
#   echo https://emface.your-subdomain.workers.dev >~/.config/emface/worker_url
set -euo pipefail
FILE="${EMFACE_CONFIG:-$HOME/.config/emface}/worker_url"
if [ ! -s "$FILE" ]; then
    echo "Save the address of your Worker to $FILE. See .agents/skills/deploy-worker/SKILL.md." >&2
    exit 1
fi
url=$(tr -d '[:space:]' <"$FILE")
url=${url%/}
if [[ ! "$url" =~ ^https://[A-Za-z0-9.-]+$ ]]; then
    echo "The address in $FILE must be like https://emface.example.com, without a path." >&2
    exit 1
fi
echo "$url"
