#!/bin/sh
# mgu-store's own updater, as published upstream (git remote "upstream"), with a SCOC test stick: lists
# "SCOC Store (test)", installs it, removes it (release/scoc_stick.js; SCOC_STORE.md "Testing on a car").
# Docker, Node 8.16.2, test keys only.
set -e
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/up" "$T/keys"
git archive "${UPSTREAM_REF:-upstream/main}" native/mgu-updater | tar -x -C "$T/up"
F=native/mgu-updater/test/fixtures/signing
cp "$F/test-key.pem" "$T/keys/"
node release/scoc_stick.js "$T/stick" --keys "$T/keys" --sign-key "$F/test-key.key" --key-id test-key >/dev/null
# the output kept, shown filtered; the script fails unless the run ends "all passed"
out=$(docker run --rm -v "$T/up:/up:ro" -v "$T/stick:/media/SCOCTEST:ro" -v "$PWD/release/test/upstream_stick.js:/t.js:ro" \
    node:8.16.2-stretch node /t.js 2>&1 || true)
printf '%s\n' "$out" | grep -E "^(ok|FAIL)|passed|FAILED|^ {5}"
printf '%s\n' "$out" | grep -q "^all passed$"
