# SCOC Store

SCOC Store is a fork of [mgu-store](README.md) (GPL-3.0; this fork stays GPL-3.0, with its source public). It keeps mgu-store's install engine, which has been proven on cars: the updater, the deploy tool with its snapshots and rollback, and the MainApp / `oapcontroller` handling. It changes **who decides what reaches a car**:

- the updater installs **only from catalogs signed with a SCOC key** (`native/mgu-updater/js/signing.js`);
- every app in the SCOC catalog was **built by us from source and passed `scoc-check`** (bmw-apps `tools/scoc_check`);
- cars on mgu-store are **migrated** without leaving anything behind that cannot be removed or updated.

**Repository.** `upstream` is github.com/robertnisipeanu/mgu-store and `scoc-main` is our branch on top of it. Pull upstream regularly:

```
git fetch upstream && git rebase upstream/main
```

Then run the updater tests (below). Our changes are kept small and in few files, so rebases stay easy.

Plan of record, 2026-12-03, on upstream `92de68e` (mgu-updater 0.8.65, mgu-deploy 0.8.36, Store 0.9.48).

## Trust model

| | mgu-store | SCOC Store |
|---|---|---|
| Who can be a source | any GitHub repo, URL or USB stick the owner adds | any, but only a **signed catalog** lists anything |
| Catalog `signature` | ignored | **required**: ECDSA P-256 / SHA-256, under the root keys the updater ships |
| Keys | none | **roles** (after TUF): offline root keys only vouch for an online catalog key (a delegation with a serial and an expiry); `root_threshold` root keys must sign (1 now, 2 of 3 later) |
| A stolen catalog key | n/a | retired by a new delegation with a higher serial: every car that has seen it refuses the old key, on every source |
| A source that keeps serving the same old catalog (freeze) | not noticed | the catalog **expires** (7 days, signed again before then); refused 3 days after (`clock_grace_s`: the unit's clock can lag) |
| An older catalog served again | accepted | refused (`state/trust.json`) |
| A recalled version | stays installable | the signed `revoked` list: listed by no source again, a stick with an older catalog included; fixed forward by a newer version |
| Packages | size + sha256 from the catalog | the same, covered by the signature |
| Apps built on the unit from a repo | yes | no: only artifacts we built and listed |
| Default community sources | 4 GitHub repos | none |
| Usage statistics ping | daily, to mgu-stats.nisipeanu.com | none (`stats_url` empty) |

**Why ECDSA:** the head unit runs Node 8.16, which verifies ECDSA P-256 but has no Ed25519. Hardware tokens (YubiKey PIV) sign ECDSA P-256 too.

**Keys and the release ceremony** (`release/sign.js`):

```
# once, offline, each root key on its own hardware token or offline machine
node release/sign.js keygen root-a <offline A>          # .pem -> native/mgu-updater/keys/
node release/sign.js keygen root-b <offline B>          # a second root from the start

# every ~90 days, or at once when the catalog key may be stolen (serial + 1)
node release/sign.js keygen cat-2026-12 <CI secrets>
node release/sign.js delegate cat-2026-12 cat-2026-12.pem --serial 1 --days 90 --out delegation.json
node release/sign.js root-sign delegation.json --key root-a.key --key-id root-a   # offline

# every publish, and at least every few days (CI), so the catalog never expires on cars
node release/sign.js sign catalog.json --key cat-2026-12.key --key-id cat-2026-12 --delegation delegation.json --days 7
node release/sign.js revoke catalog.json some_app@1.2.0 drains the DME link        # a recall, then sign again
node release/sign.js verify catalog.json
```

- No `.key` file enters a repository.
- `release.js` refuses to publish an updater that requires signatures but ships no root key. Such an updater could install nothing again, its own update included, and a broken updater can only be repaired through itself.

## Done

- `js/signing.js`:
  - roles (root / catalog key by delegation), the root threshold, expiry with clock grace, delegation serials, issued-time replay protection, and recalls;
  - the policy from `updater.conf`;
  - a guard on every source reader (`updater.js addRuntime`).
- `catalog.js` hands on the catalog as served, so the check is not run on the copy that `checkExtras` fills in.
- `updater.conf`: `require_signed = all`, `root_threshold = 1`, `clock_grace_s = 259200`, no default sources, no statistics.
- `release/sign.js`: `keygen`, `delegate`, `root-sign`, `sign`, `revoke`, `verify`. A catalog signed on a current Node verifies on Node 8.16.2.
- The publish guard.
- Tests on Node 8.16.2 (Docker):
  ```
  docker run --rm -v "$PWD:/w:ro" -w /w node:8.16.2-stretch node test/test_signing.js
  ```
  - `test_signing.js`: 53 checks.
  - The updater suite: 708 passed, 0 failed (upstream `92de68e`: 706, plus our 2 adoption cases).

## Migration of a car on mgu-store

### What can be on such a car

| Kind | Example | Updater's rule today |
|---|---|---|
| Store and its setup tools | `robertn_store`, `mgu-updater`, `mgu-deploy`, `app-privacy`, `mgu-python`, `mgu-render`, `mgu-uplink` | never removed by the updater (`unremovable()`); origin = the built-in source, id `mgu-store` |
| A tool upstream no longer ships | `mgu-vim` (in mgu-store until mid-November) | listed by no source: shown, removable only if its `component.json` says `uninstallable` |
| Apps from other sources | idrive7-apps, car-apps, idrive-apps, system-monitor, repos the owner added, USB | updated only by their origin |
| Apps built on the unit beside another of the same id | `<id>2`, `<id>3` (`aliases.json`) | their source's |
| Tools from other sources | a service an app needs | removable only if `uninstallable` |
| Installed from outside the updater | IterioDev App Manager and its apps, idrive7-apps' installer, `mgu-install.js` | `imported`: updated by the source listing their title, the built-in source first |
| What the updater keeps for itself | GitHub tokens, each source's listing cache and checked state, kept repo files, statistics state, builds and downloads (RAM) | |

### Rules the migration keeps

1. **Nothing is left that can neither be updated nor removed.** After migration every installed component is one of:
   - in the SCOC catalog (it updates from it);
   - an app (it can always be removed in the Store);
   - a tool the owner chose to remove during migration, which is removed then.
2. **The owner decides about everything that is not ours:**
   - the migration lists it first, says what happens to each item, and asks;
   - it removes nothing the owner did not confirm;
   - it never removes an app's data without saying so.
3. **It can be undone:**
   - before any change it saves `sources.json`, `origins.json`, `aliases.json` and `appmanager.json`, plus the list of installed versions (`mgu-deploy status --json`);
   - `migrate --back` restores the Store, updater and deploy tool from upstream's release (deploy `install --artifact`; a lower version needs `rollback` or a reinstall);
   - the deploy tool snapshots every change itself (`backups` / `restore`), but a restore keeps the updater's sources, which is why they are saved separately.
4. **Same component ids and paths** (`mgu-updater`, `/var/opt/mgu-*`, store app `robertn_store`):
   - the deploy tool's records and every app's uid, home and data stay as they are;
   - the built-in source keeps its id `mgu-store` (`SELF_SOURCE_ID`) and now points at the SCOC repository, so the setup tools' recorded origin is our catalog with no rewrite.
5. **SCOC versions are always above upstream's** (a major version upstream does not use, e.g. 1.x). The deploy tool refuses a lower version ("use rollback"), so this lets SCOC install over any mgu-store a car has, whenever it is migrated.
6. **Adoption by title:**
   - the updater hands an installed id whose origin is gone to the one source that lists the **same id with the same title** (`openLead`);
   - so the SCOC catalog lists the community apps we checked under their **original id and title**;
   - those then update from SCOC, keeping their data.

### Steps (`deploy/mgu-install.js migrate`, over SSH / ENET, as `first-install`)

1. **Read:** `mgu-deploy status --json`, `sources.json`, `origins.json`, `aliases.json`, the SCOC catalog (signature checked).
2. **Plan, shown to the owner:**
   - the setup tools: replaced by SCOC's (same data);
   - apps and tools the SCOC catalog lists with the same id and title: they will update from SCOC;
   - other apps: they stay and work, but get no updates; each can be removed now or later in the Store;
   - other tools: offered for removal now. Without it they stay unless the tool says `uninstallable`. This includes `mgu-vim` and the services of apps that are leaving;
   - leftovers to clean: GitHub tokens, listing caches, checked state, kept repo files and statistics state of the sources that go.
3. **Back up** what rule 3 names, to `/var/opt/mgu-deploy/scoc-migration/<time>/` and to the PC.
4. **Install** the SCOC `mgu-deploy`, `mgu-updater`, `app-privacy`, `mgu-python`, `mgu-render`, `mgu-uplink` and the Store with the deploy tool directly (`install --artifact`, every file checked against the signed catalog), in the order their `requires` give.
5. **Sources:** remove every other source through the updater's own `source-remove`. That deletes their cache, checked state and listing cache, and marks what they installed as removed. `sources.json` is left with the built-in SCOC source alone.
6. **Remove** what the owner chose (apps through the updater, tools through `mgu-deploy uninstall`, each refused while something still requires it, so order matters), then the leftovers in step 2.
7. **Check:**
   - `mgu-deploy status --json` again;
   - every installed component is SCOC-listed, an app, or was kept by the owner's choice;
   - the deploy tool's leftover-home and uid clean-up has run;
   - a report is written to the PC.

### To verify before the first car

- ~~Adoption after `source-remove`~~ done: `test_updater.js` "ids: an app whose source was removed is updated by the origin whose listing has its title". With another title, the app is listed by none and can be removed. `sourceRemove`'s comment ("no other source updates that") is only true when no source lists the same title.
- The whole migration on a bench unit: an mgu-store setup with apps from 3 sources, a USB app, an `<id>2` alias and `mgu-vim`. Then `migrate`, `migrate --back` and `migrate` again.
- Signing and verification on the unit's own Node 8 / OpenSSL (Docker Node 8.16.2 passes).

## Audit, 2026-12-03: before a real car

**Fixed (commit `eca17ec`):**
1. **Critical: a GitHub source's listing skipped the signature check.** `readSource` builds a reader per candidate token for GitHub sources, so the guard on `rt.reader` never saw their listings: an unsigned GitHub repo would have listed and installed. The check now runs in `checkSource`, which every listing passes. A test with a real `Updater` fails on the old code.
2. A source refused later (expired, tampered) kept what it listed before as installable. Now it lists nothing (fail closed).
3. Listings kept on disk were shown at start without a check, and a memo copy skipped the check, expiry included. Our updater carries upstream's version number (0.8.65), so on a unit with mgu-store's state it would have trusted mgu-store's unsigned listings. Now nothing kept is shown unchecked, and every reuse is checked in full.

**Why SCOC Store must not be installed on a car yet** (open; phase 2 below):

4. **It has mgu-store's identity.** Both use:
   - the tool id `mgu-updater`, `/var/opt/mgu-updater` (conf, local conf, sources, state, credentials);
   - the socket `/dev/shm/mgu-updater/updater.sock`, the phone page port 8470, `/run/mgu-updater`, `/tmp/mgu-updater.log`;
   - the Store app id `robertn_store`, and the same version numbers.

   Installing it today means **replacing** mgu-store, not running beside it.
5. **Constructing an `Updater` writes** the uids it picks into `state_dir/uids.json`, and its fetch uid into the uplink's `uids.d/mgu-updater`: mgu-store's own drop-in, with the shared name. (Corrected: `updater.local.conf` itself is not written.)
6. **It acts on its own:**
   - it updates itself (handover) and reinstalls apps MainApp wiped (`repairLost`);
   - it updates tools that do not work, and rolls the Store back after a failed trial;
   - it runs the setup's bootstrap and app-privacy's MainApp patch;
   - it mounts a tmpfs for its scratch, and restarts the unit on the Store's request.

   Two updaters would each do this to the same components.
7. **Each would see the other's apps as "not from my sources"** and offer to remove them. Both queue work for one deploy tool, which does serialize its callers: a process lock (`/var/opt/mgu-deploy/lock`), and a second caller waits up to an hour.
8. `deploy/mgu-install.js` (`uninstall`, `remove-all`) is the fork's installer: **not to be run in phase 1 or 2.**

## Testing on a car

**Phase 1, now: check only, nothing installed** (`tools/car_check/car_check.js`)

```
node tools/car_check/car_check.js bundle /tmp/scoc-bundle            # on the PC
scp -r /tmp/scoc-bundle root@<head unit>:/tmp/scoc-test
ssh root@<head unit> node /tmp/scoc-test/car_check.js run            # car online for the last check
```

- It writes only in `/tmp/scoc-test` and deletes it at the end.
- It only reads mgu-store's files. It does not start an updater, and calls no deploy tool, MainApp, systemd, mount or reboot.
- It checks:
  - the unit's Node and OpenSSL verify SCOC signatures;
  - the unit's clock;
  - a signed test catalog is accepted; tampered, unsigned, foreign-key and expired ones are refused;
  - what is installed and from where (the migration's inventory);
  - a real GitHub repo read through the uplink as mgu-store's fetch uid, then refused for having no SCOC signature (the path of fix 1).
- Run in a Node 8.16.2 container shaped like a unit (read-only mgu-store files, every external command watched): all passed, nothing called.

**Phase 2: beside mgu-store, one test app.** Built and tested on the PC, not yet on a car. A SCOC identity, and hands off what is not ours:
- id `scoc-updater`, `/var/opt/scoc-updater`, its own socket, port 8471, Store app `scoc_store`, versions 1.x;
- its own local conf, its own fetch and build uids;
- no self-update, bootstrap, privacy patch or reboot;
- `repairLost`, removals and adoption only for what SCOC installed. Everything else is read-only, mgu-store's apps and tools included;
- one app (`scoc_garage`) installed through the existing mgu-deploy, after checking that the deploy tool serializes two callers;
- undo: remove that app and `/var/opt/scoc-updater` with the deploy tool. mgu-store is never touched.

What is done:
- **Identity from updater.conf.** `self_id`, `self_source`, `run_dir` (`updater.js identity()`); `uids.js` writes the uplink drop-in under `self_id`; the supervisor takes `MGU_UPDATER_RUN`. The defaults are mgu-store's, so the same code still runs as mgu-updater.
- **`beside = mgu-store`, enforced where the deploy tool is called** (`besideRefusal` in `deployTool`). Every change to the unit goes through the deploy tool, so whatever path asks for one (a Remove, an install or update over an id, a repair, an adoption, a rollback), it runs only on ids SCOC Store installed itself (`state/scoc-installed.json`). Safe mode and the SDK donor, which act on the whole unit, are refused.
- **Upstream of that, beside mode also:**
  - does not adopt (`openLead`, App Manager, idrive7-apps);
  - marks the other store's rows not removable;
  - builds nothing on the unit.
- **`release/scoc_beside.js`** builds the kit `scoc-updater@1.0.0.tgz`:
  - its own unit, folders, socket, port 8471, log and Store app id;
  - no reboot, privacy patch, Python, statistics or default sources;
  - signed sources only, under the root keys given.

  It refuses to build without a key.
- **Tests on Node 8.16.2.**
  - The updater suite: 717 passed. Of those, 9 are the beside scenario: mgu-store's app, tool and updater cannot be removed, installed over or adopted, the deploy tool never runs on them, and SCOC's own app installs and is removed.
  - `release/test_scoc_beside.js`: the kit's identity, its conf, and reproducible bytes.

Still before a car:
- phase 1's output from the car;
- a bench root key (generated offline by the owner, kept apart from the production keys);
- a bench catalog with `scoc_garage`, signed under it;
- checking what the deploy tool's `uninstall scoc-updater` leaves in `/var/opt/scoc-updater` (state, credentials) and in the uplink's `uids.d`.

**Phase 2, the first time: installed from mgu-store itself, from a USB stick** (decided 2026-12-03)
mgu-store installs scoc-updater as one of its own tools, so **mgu-store's Remove takes it away**: no SSH and no deploy commands by hand.

```
node release/scoc_stick.js /media/<stick> --keys <bench keys> --sign-key <bench-1.key> --key-id bench-1
```

1. Plug the stick into the car. mgu-store reads `mgu-repo/scoc/catalog.json` as the source `usb:<label>/mgu-repo/scoc` and lists **SCOC Store (test)**, a removable tool.
2. Install it in mgu-store. It starts as `scoc-updater.service` (`restart` in its component.json: no restart of the unit).
3. Look at it:
   - over SSH: `node /var/opt/scoc-updater/current/updater.js status`;
   - its log: `/tmp/scoc-updater.log`.

   It reads the same stick, accepts the catalog's bench signature and lists itself, as installed by mgu-store: not its own to change. The built-in GitHub source, unsigned, is refused.
4. Remove it in mgu-store.

**Or from GitHub** (decided 2026-12-03): the public repository [SCOCRORO/scoc-store](https://github.com/SCOCRORO/scoc-store). Its releases are laid out the way mgu-store's own are:
- release `scoc-updater@<version>`: the kit;
- release `catalog`: `catalog.json`, signed with the bench key.

```
node release/scoc_bench_release.js --repo SCOCRORO/scoc-store --keys <folder with bench-1.pem> --sign-key <bench-1.key> --key-id bench-1
```

The script refuses the test fixture keys: their private halves are in this repository. In mgu-store, add the source `SCOCRORO/scoc-store`; no token is needed, since the repository is public. Then install and remove as from the stick. scoc-updater's built-in source is this same repository, so it reads the signed catalog from there.

**The SCOC Store app** (`apps/scoc_store`, 1.0.0, added 2026-12-03): the on-screen Store, a copy of mgu-store's Store app talking to scoc-updater.
- It has its own HMI ids and tile (a shield with a check), so it sits beside mgu-store's Store.
- The look is a dark store style: squircle icons, each app's state as a pill button, a segmented filter, pill buttons.
- It is in the same signed catalog: `node release/scoc_bench_release.js ... --apps scoc_store`.
- mgu-store installs it like its own Store: a source package that the unit builds, requiring scoc-updater and mgu-render.
- To see the screens on the PC: `node apps/scoc_store/tools/shots.js <out>`, after `make test` in native/mgu-render.

Checked on the PC, with upstream's own code:
- **upstream's updater** (`release/test_scoc_stick.sh`, Docker, Node 8.16.2) lists it from the stick as a removable tool, installs it through the deploy tool, and removes it;
- **the same from GitHub** (`release/test_scoc_repo.sh`, live, no token): upstream's updater reads the published release `catalog` of SCOCRORO/scoc-store with 0 API requests, lists, installs and removes `scoc-updater@1.0.0`. The published catalog verifies under `bench-1` and is refused under any other key; the kit ships only `keys/bench-1.pem`;
- **upstream's deploy tool** (`testScocKit` in `deploy/test/run.js`, its fake unit):
  - installs the kit and enables and starts its unit, with recmgr listing it;
  - leaves mgu-store's updater, its uplink drop-in and its recmgr entries untouched;
  - on uninstall, removes everything of it: folder, state, unit, wants link, recmgr entry, uplink drop-in;
- **the kit started as its unit would** (container shaped like a unit, mgu-store's folder read-only): it ran, read the stick, took the signed catalog, and wrote only under `/var/opt/scoc-updater`, `/run/scoc-updater` and `/dev/shm/scoc-updater`.

**Phase 3: the migration** (designed above), after phase 2 has run on a car for a while.

## How an owner adds an app: the check server

Decided 2026-12-03. The owner pastes **any** repo link in SCOC Store, and our server checks it. Owners never see keys; the server signs.

```
Store on the car ── repo link ──▶ check server
                                   1. reads the repo with the updater's own readers (js/sources.js:
                                      catalog, repo, releases layouts), so what it checks is what the
                                      car would have installed
                                   2. builds on the server, in a sandbox (Docker, no network), never
                                      on the unit; the bytes it checked are the bytes it serves
                                   3. scoc-check: static checks, and the probe on Node 8.16.2
                                   4. a catalog for that repo, signed with the server's catalog key,
                                      each app with its verdict, permissions and findings
Store on the car ◀── https://<server>/r/<owner>/<repo>/catalog.json ──
```

- What the car adds as its source is the server's URL for that repo, not the repo itself.
- The server re-checks the repo when it has a new release or commit.

**Verdicts in the Store:**
- **PASS:** installs.
- **REVIEW:** listed with its reasons ("reads the DME 30 times a second"). The owner may install at their own risk. An app that writes to the car (setters, coding) asks for a more explicit confirmation that names what it changes.
- **BLOCK:** not installable; the Store shows why (for example "sends UDS 0x2E: changes an ECU").

**A limit to fix first.** scoc-check's probe runs apps built with the SCOC kit (`kit/app-spec.json`) in the kit's stub head unit. An app written straight on the BMW SDK (`oap-sdk`, `someip`, RHMI) does not start there.
- Until the probe has a stub at the SDK level, such an app gets the static checks only, and **REVIEW: "not run: built without the SCOC kit"**.
- The fix is a stub of the SDK modules themselves (`someip`, `oap-sdk`) that counts subscriptions, setters, method calls and UDS requests the same way. Then the probe runs any MGU app.

**To build:**
1. ✅ The server's intake (`server/intake.js`, tests `server/test_intake.js`): repo → packages, with the updater's own readers and fetcher.
   - First run on mgu-store's 4 default community repos and upstream: every one read.
   - Of 29 community apps, 25 have a build script (`needsBuild`). So the sandboxed build is the next step, and it is needed for most apps.
2. The sandboxed build.
3. The SDK-level stub for the probe.
4. The per-repo signed catalog with `scoc` fields (verdict, permissions, findings, report link).
5. The Store screen: paste a link, progress, verdict, install or refuse.

## Beyond mgu-store: the roadmap

Ordered by what protects cars most for the work it takes. ✅ done · ⚠ depends on something not yet checked on a unit.

**Supply chain**
1. ✅ Signed catalogs, key roles, root threshold, expiry, delegation serials, replay protection, recalls (above).
2. Reproducible builds checked by two builders (CI and a second machine) before signing; a provenance record (SLSA-style) per artifact.
3. A public append-only log of every signed catalog and delegation, so any use of a stolen key is visible.
4. Release channels: bench, beta (owners opt in), stable. A catalog per channel, signed alike.
5. Two signatures on an app: the developer's key (who wrote it) and the catalog's (it passed review).

**On the unit**

6. ⚠ One broker for the diagnostic link (TASU), through which every app goes:
   - UDS writes are refused there, however an app hides them;
   - the link is shared fairly, with a rate per app;
   - it needs the per-app SOME/IP configuration (`/etc/vsomeip/<uid>_<uid>`) to deny apps direct TASU access.
7. ⚠ Permissions enforced, not only shown: the installed manifest must be the signed one (`scocCheck`); the SOME/IP access an app gets follows its manifest.
8. Budgets per car: the Store refuses an install past the cluster's 32 layers and 16 MiB of pixel memory, or a second app that keeps the diagnostic link busy.
9. Stop a crash-looping app before MainApp wipes its data and uninstalls it, and keep its data.
10. Back up apps' data before every update (and in migration), exportable to a stick or the phone.
11. scoc-top in the Store: what each app costs now, what runs for nothing, stop / remove.

**Checking**

12. ✅ scoc-check's probe on Node 8.16.2 itself (`--node8`, Docker). Still to do: CPU measured on emulated ARM.
13. ✅ Odd car data in the probe: missing fields, `null`, wrong types, out-of-range values (first run: Engine Care and Hybrid Cost throw on a `null` payload). Still to do: a provider that comes and goes.
14. A one-hour soak for leaks, and profiles per firmware (MainApp 6.4.8, 8.1.1, 8.2.0, iDrive 8). The catalog says which ones an app was tested on.
15. Two reviewers and a checklist for anything that writes to the car; licence, secret and BMW-SDK-file scans; an SBOM per artifact.

**Owners and developers**

16. Permission changes shown on update, and release notes.
17. A submission portal, the browser emulator, and rejection reasons with the line of code.
18. `security.txt`, a disclosure policy, and a recall drill.

## Next steps

1. **Repository and names:**
   - GitHub repo name, then `builtin_repo` (updater.conf), `TARGET` (release/publish.js), `STORE_REPO` and the default source (deploy/mgu-install.js, deploy/sources.json), and the download base (deploy/install.sh, install.ps1);
   - "SCOC Store" title and a fork notice in the README;
   - versions 1.x (rule 5).
2. **Production keys** (above), then the first signed release.
3. **Catalog pipeline:** an app's repo + tag goes through a reproducible build, then `scoc-check --json` (no BLOCK; REVIEW findings signed off by a person). It becomes an entry with `scocCheck: { verdict, report sha256, permissions }`, then `sign.js`, then publish. The report is published next to the artifact.
4. **Store UI:**
   - permissions before install, and what changed on update;
   - why a source is refused;
   - "not in SCOC Store" on unlisted components, with Remove.
5. **`mgu-install.js migrate` and `migrate --back`** (above), with the bench test.
6. **Budgets per car** (cluster layers, the diagnostic link) from the catalog's `scocCheck` data.
7. **Recall:** a `revoked` list in the signed catalog.
