#!/bin/sh
# scoc-updater's artifact build (component.json "build"): mgu-updater's daemon, and its updater.conf and
# service with scoc-updater's own folders, socket, log and phone page port, beside mgu-store's updater
# (README.md).
set -e
make -s -C ../mgu-updater target
mkdir -p build
sed -e 's#/var/opt/mgu-updater#/var/opt/scoc-updater#g' -e 's#/run/mgu-updater#/run/scoc-updater#g' \
    -e 's#/dev/shm/mgu-updater#/dev/shm/scoc-updater#g' -e 's#/tmp/mgu-updater\.log#/tmp/scoc-updater.log#g' \
    -e 's#^web_port = .*#web_port = 8471#' -e 's#^other_stores = .*#other_stores =#' \
    -e 's#^privacy_tool = .*#privacy_tool =#' -e 's#^stats_url = .*#stats_url =#' \
    -e 's#^default_sources = .*#default_sources =#' ../mgu-updater/updater.conf > build/updater.conf
cat >> build/updater.conf <<'CONF'

# --- beside mgu-store's updater (native/scoc-updater/README.md) --------------
self_id = scoc-updater
beside = mgu-updater
CONF
sed -e 's#^Description=.*#Description=scoc-updater: SCOC Store'"'"'s updater, beside mgu-store'"'"'s#' \
    -e 's#^ExecStart=.*#Environment=MGU_UPDATER_DIR=/var/opt/scoc-updater MGU_UPDATER_RUN=/run/scoc-updater\nExecStart=/var/opt/scoc-updater/current/mgu-updater#' \
    ../mgu-updater/systemd/mgu-updater.service > build/scoc-updater.service
