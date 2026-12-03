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
| Catalog `signature` | ignored | **required**: ECDSA P-256 / SHA-256 over the catalog without its signature, against `keys/<keyId>.pem` shipped in the updater |
| Packages | size + sha256 from the catalog | the same, covered by the signature |
| An older catalog served again (a recalled version) | accepted | refused (`state/trust.json`) |
| Apps built on the unit from a repo | yes | no: only artifacts we built and listed |
| Default community sources | 4 GitHub repos | none |
| Usage statistics ping | daily, to mgu-stats.nisipeanu.com | none (`stats_url` empty) |

**Why ECDSA:** the head unit runs Node 8.16, which verifies ECDSA P-256 but has no Ed25519.

**Keys:**
- Generated **offline** by the project owner:
  ```
  node release/sign.js keygen scoc-2026-1 <offline folder>
  ```
  Only the `.pem` goes into `native/mgu-updater/keys/`, listed in `component.json`. The `.key` file never enters a repository.
- Ship **two keys from the start**, the second kept offline in a separate place. A compromised key is then retired by an updater release signed with the other one.
- `release.js` refuses to publish an updater that requires signatures but ships no key. Such an updater could install nothing again, its own update included, and a broken updater can only be repaired through itself.

## Done

- `js/signing.js`: sign, verify, the policy (`trust_keys`, `require_signed`, `trust_state`), and a guard on every source reader (`updater.js addRuntime`).
- `catalog.js` hands on the catalog as served, so the check is not run on the copy that `checkExtras` fills in.
- `updater.conf`: `require_signed = all`, keys, no default sources, no statistics.
- `release/sign.js` (`keygen` / `sign` / `verify`), and the publish guard.
- Tests on Node 8.16.2 (Docker):
  ```
  docker run --rm -v "$PWD:/w:ro" -w /w node:8.16.2-stretch node test/test_signing.js
  ```
  The updater suite: 708 passed, 0 failed (upstream `92de68e`: 706, plus our 2 adoption cases).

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
