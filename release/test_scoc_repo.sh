#!/bin/sh
# mgu-store's own updater, as published upstream, with the GitHub repository added as a source
# (default SCOCRORO/scoc-store, read from github.com without a token): it lists "SCOC Store (test)" from the
# published release "catalog", installs it and removes it. Docker, Node 8.16.2, needs the internet.
set -e
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/up"
git archive "${UPSTREAM_REF:-upstream/main}" native/mgu-updater | tar -x -C "$T/up"
# the output kept, shown filtered; the script fails unless the run ends "all passed"
out=$(docker run --rm -e SCOC_REPO="${1:-SCOCRORO/scoc-store}" -e SCOC_APP="${SCOC_APP:-}" -v "$T/up:/up:ro" -v "$PWD/release/test/upstream_stick.js:/t.js:ro" \
    node:8.16.2-stretch node /t.js 2>&1 || true)
printf '%s\n' "$out" | grep -E "^(ok|FAIL)|passed|FAILED|^ {5}"
printf '%s\n' "$out" | grep -q "^all passed$"
