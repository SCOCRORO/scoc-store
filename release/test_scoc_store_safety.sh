#!/bin/sh
# Before SCOC Store goes to a car: everything that keeps it from touching mgu-store or the car.
#   1. the app's suites, on this PC's Node and on the head unit's Node 8.16.2 (Docker)
#   2. scoc-updater writes its secret to SCOC Store only, never to mgu-store's Store (Docker, root)
#   3. the published package (the bytes a car installs): only scoc-updater's socket, nothing asked of the car
#      that mgu-store's Store does not ask, HMI ids of its own (needs the internet)
#   4. mgu-store's own updater, from upstream, with SCOCRORO/scoc-store as a source: installs scoc-updater and
#      SCOC Store, removes both, its own Store untouched (Docker, the internet); and the same from a stick
set -e
cd "$(dirname "$0")/.."
step() { printf '\n== %s\n' "$1"; }
step "1. the app's suites (Node $(node -v))"
(cd apps/scoc_store && for t in test_i18n test_fit test_view test_rhmi test_qr test_speller test_tilt test_screens test_store; do node tools/$t.js | tail -1; done \
    && STORE_HMI=ID8 node tools/test_store.js | tail -1)
step "1. the app's suites on Node 8.16.2"
docker run --rm -v "$PWD:/w:ro" -w /w/apps/scoc_store node:8.16.2-stretch sh -c \
    'set -e; for t in test_view test_screens test_store test_fit test_tilt; do node tools/$t.js | tail -1; done'
step "2. the secret"
docker run --rm -v "$PWD:/w:ro" node:8.16.2-stretch node /w/release/test/scoc_store_secret.js | grep -E "^(ok|FAIL)|passed|FAILED|^ {5}"
step "3. the published package"
node release/test/scoc_store_package.js
step "4. mgu-store installs and removes SCOC, from GitHub"
SCOC_APP=1 sh release/test_scoc_repo.sh
step "4. ...and from a stick"
sh release/test_scoc_stick.sh
printf '\nall safety checks passed\n'
