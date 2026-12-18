# scoc-updater

SCOC Store's updater on a head unit whose updater is mgu-store's: the same
daemon as `native/mgu-updater`, built from it, with its own identity
(`self_id = scoc-updater`, `beside = mgu-updater`; mgu-updater's README.md,
"Beside another updater"):

| | mgu-updater (mgu-store's) | scoc-updater |
|---|---|---|
| Folder, socket | `/var/opt/mgu-updater`, `/dev/shm/mgu-updater/updater.sock` | `/var/opt/scoc-updater`, `/dev/shm/scoc-updater/updater.sock` |
| Log, phone page | `/tmp/mgu-updater.log`, port 8470 | `/tmp/scoc-updater.log`, port 8471 |
| Store app (gets the secret) | `robertn_store` | `scoc_store` |
| Built-in source | robertnisipeanu/mgu-store | SCOCRORO/scoc-store (signed) |
| Changes | what mgu-store installed | itself, SCOC Store and what SCOC Store installed |

It runs no MainApp patch (`privacy_tool`), sends no statistics and adds no
default sources. The tools mgu-store installed (the deploy tool, the
renderer, the uplink) stay mgu-store's, and SCOC Store's requirements are
met by their versions.

**On a unit whose updater is SCOC's** (its `store_app` is `scoc_store`),
scoc-updater stays idle and SCOC Store talks to mgu-updater. SCOC's
mgu-updater provides `scoc-store-updater` as scoc-updater does, so SCOC
Store's requirement of scoc-updater is met there without it.

**SCOC Store** talks to scoc-updater while `/dev/shm/scoc-updater` is there,
else to mgu-updater. Like every new tool, scoc-updater starts at the head
unit's next start after its install.

`build.sh` (component.json `build`) builds mgu-updater's daemon and writes
`build/updater.conf` and `build/scoc-updater.service` from mgu-updater's.
The updater's tests cover it (`native/mgu-updater/test`, "beside").
