# SCOC Store

SCOC Store is a fork of [mgu-store](README.md) (GPL-3.0; this fork stays GPL-3.0, with its source public). It keeps mgu-store's install engine, proven on cars: the updater, the deploy tool with its snapshots and rollback, the renderer, the uplink and the MainApp / `oapcontroller` handling. It changes **who decides what reaches a car**, and it has its own Store app:

- the updater installs **SCOC's own components only from a catalog signed with a SCOC key** (`native/mgu-updater/go/signing.go`); the sources the owner adds and USB sticks install as they do in mgu-store;
- every app in the SCOC catalog was **built by us from source and passed `scoc-check`** (bmw-apps `tools/scoc_check`);
- the Store on screen is **SCOC Store** (`apps/scoc_store`), and mgu-store's (`apps/robertn_store`) keeps working beside it.

**Repository.** `upstream` is github.com/robertnisipeanu/mgu-store; `main` is ours. Upstream is merged in regularly, so its engine fixes reach our cars:

```
git fetch upstream && git merge upstream/main
```

Then run the updater suite (below). SCOC's changes to the engine stay small and in few files, so merges stay easy.

## Trust model

| | mgu-store | SCOC Store |
|---|---|---|
| Who can be a source | any GitHub repo, URL or USB stick the owner adds | the same; the built-in source (SCOC's updater, deploy tool, Store and tools) lists only a **signed catalog** |
| Catalog `signatures` | ignored | **required** of the built-in source (`require_signed = builtin`; `all`: of every source): ECDSA P-256 / SHA-256, under the root keys the updater ships |
| Keys | none | **roles** (after TUF): offline root keys only vouch for an online catalog key (a delegation with a serial and an expiry); `root_threshold` root keys must sign (1 now, 2 of 3 later) |
| A stolen catalog key | n/a | retired by a new delegation with a higher serial: every car that has seen it refuses the old key, on every source |
| A source that keeps serving the same old catalog (freeze) | not noticed | the catalog **expires** (7 days, signed again before then); refused 3 days after (`clock_grace_s`: the unit's clock can lag) |
| An older catalog served again | accepted | refused (`state/trust.json`) |
| A recalled version | stays installable | the signed `revoked` list: listed by no source again, a stick with an older catalog included; fixed forward by a newer version |
| Packages | size + sha256 from the catalog | the same, covered by the signature |
| Apps built on the unit from a repo | yes | no: only artifacts we built and listed |
| Default community sources | 4 GitHub repos | none |
| Usage statistics ping | daily, to mgu-stats.nisipeanu.com | none (`stats_url` empty) |

Where it is enforced: every listing of a source whose catalog must be signed, whatever reader made it, passes `trustPolicy.check` in `checkSource`. A source that is refused lists nothing, including what it listed before (fail closed), and a listing kept from an earlier start is not shown until the source has been read and checked again.

**Keys and the release ceremony** (`release/sign.js`, which signs with `native/mgu-updater/js/signing.js`):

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

- No `.key` file enters a repository. The keys in `native/mgu-updater/test/fixtures/signing` are test-only.
- `release.js` refuses to publish an updater that requires signatures but ships no root key: it could install nothing again, its own update included, and a broken updater can only be repaired through itself.

**Tests**

- `make -C native/mgu-updater test`: go vet, staticcheck, errcheck, the unit tests under the race detector (`go/signing_test.go` verifies catalogs that `js/signing.js` signed, `go/testdata/signing/make.js`), and fuzzing.
- `sh native/mgu-updater/test/run.sh`: the whole updater on Node 8.16.2; `test_updater.js` "signed catalogs" runs the daemon against signed, unsigned and tampered sources.
- `node native/mgu-updater/test/test_signing.js`: the signer.

## On the car

The car runs one updater, SCOC's, and two Stores beside each other:

- **The updater keeps the `mgu-updater` identity:** the same tool id and paths (`/var/opt/mgu-*`, its socket, port 8470), and the built-in source keeps its id `mgu-store` but reads `SCOCRORO/scoc-store`. The deploy tool's records, every app's uid, home and data, and the origin of the setup tools stay as they are, with nothing rewritten.
- **SCOC versions are above upstream's** (1.x for what we change). The deploy tool refuses a lower version ("use rollback"), so SCOC installs over any mgu-store a car has.
- **SCOC Store is the updater's Store** (`store_app = scoc_store`): it cannot be removed, and it gets the trial and rollback mgu-store's Store has. **mgu-store's Store keeps working beside it** (`other_stores = robertn_store`: it gets the same secret), so a car always has a Store that reaches the updater, also while SCOC Store is not installed yet.
- **The setup tools** (`mgu-deploy`, `mgu-render`, `mgu-uplink`, `app-privacy`, `mgu-python`) stay the same components, updated from the signed SCOC catalog.

### Beside mgu-store

On a car whose updater is mgu-store's, SCOC Store installs from mgu-store's Store like any app: the owner adds the
source `SCOCRORO/scoc-store` and taps Install on SCOC Store. Its requirement `scoc-updater` (native/scoc-updater)
installs first: SCOC's updater with its own identity, beside mgu-store's, which changes only SCOC Store and what SCOC
Store installs. Both Stores then work side by side, each with its own updater, after the head unit's next start. On a
car whose updater is SCOC's, SCOC's mgu-updater meets that requirement itself.

### Moving a car from mgu-store

mgu-store's updater does not install a second source's `mgu-updater` (that row is blocked), and the owner never gets SSH steps. So the move is a tool from the SCOC catalog, through the Store:

1. In mgu-store's Store, the owner adds the source `SCOCRORO/scoc-store` and installs **Move to SCOC Store**, a removable tool whose description says what it changes. mgu-store's own install confirmation is the owner's yes.
2. The tool backs up `sources.json`, `origins.json`, `aliases.json`, `appmanager.json` and the installed versions (`mgu-deploy status --json`) to `/var/opt/mgu-deploy/scoc-migration/<time>/`, then has the deploy tool install SCOC's `mgu-updater` 1.x over mgu-store's (every file checked against the signed catalog). It runs after mgu-store's install of it has finished, not inside it (the deploy tool's lock).
3. SCOC's updater, at its first start on that unit:
   - installs SCOC Store and the setup tools at the catalog's versions, in the order their `requires` give;
   - keeps the owner's other sources, which list nothing until they serve a signed catalog;
   - adopts the community apps the SCOC catalog lists under their original id and title (`openLead`): they update from SCOC, with their data;
   - removes `robertn_store`, the move tool, and `scoc-updater` with `/var/opt/scoc-updater` if the car has them.
4. SCOC Store then shows what is not in the SCOC catalog: those apps keep working without updates, and the owner removes any of them there, or later. Nothing is removed without the owner's tap, and an app's data never without saying so.
5. Back to mgu-store: the deploy tool's snapshots (`backups` / `restore`) and the backup of step 2.

### To build, in order

1. ✅ **SCOC Store as `store_app`:** `apps/scoc_store` talks to the `mgu-updater` socket, `updater.conf` names it, the updater's Store-specific handling (trial, rollback, the secret, the Store last in Update all) follows `store_app`, and so does the deploy tool (the Store's repair once per start, its place in safe mode). `release.js` publishes `scoc_store`, never `robertn_store`.
2. ✅ **The Store's engine catches up with upstream's Store** (0.9.60, `apps/scoc_store/upstream.json`; `tools/sync_upstream.js` merges the next ones): fast open, Wi-Fi on the widget screens, the iDrive 8 speller, offers and licence codes, Cancel all, DNS, Storage. SCOC Store keeps its own look.
3. **Production keys** (above): the root keys' `.pem` in `native/mgu-updater/keys/` and the catalog key's secrets in the `catalog` environment. Signing is built: `release.js publish` signs every catalog and the Re-sign workflow signs the published one again every day (release/README.md, "Signing"); SCOC Store names a refused catalog (Not signed, Catalog expired, Old catalog, Not trusted).
4. **The move tool and the first-start migration**, with `test_updater.js` scenarios: a unit with mgu-store, apps from 3 sources, a USB app, an `<id>2` alias, and with or without `scoc-updater`.
5. **A head unit**, per AGENTS.md: from mgu-store's published release, update only through the Store, and check that the updater runs, SCOC Store opens with its tile and can update the rest; then the same from a car with `scoc-updater` beside mgu-store.

The tooling that ran `scoc-updater` beside mgu-store is in the tag `scoc-beside-final`, for the cars that still have it until they move.

## How an owner adds an app: the check server

The owner pastes **any** repo link in SCOC Store, and our server checks it. Owners never see keys; the server signs.

```
Store on the car ── repo link ──▶ check server
                                   1. reads the repo with the updater's own readers (catalog, repo,
                                      releases layouts), so what it checks is what the car would install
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

scoc-check's probe runs apps built with the SCOC kit (`kit/app-spec.json`) in the kit's stub head unit. An app written straight on the BMW SDK (`oap-sdk`, `someip`, RHMI) gets the static checks only, and **REVIEW: "not run: built without the SCOC kit"**, until the probe has a stub of the SDK modules themselves that counts subscriptions, setters, method calls and UDS requests the same way.

**To build:**
1. ✅ The intake (`server/intake.js`, tests `server/test_intake.js`): repo → packages, with the updater's own readers. Of 29 community apps on mgu-store's default sources, 25 have a build script, so the sandboxed build comes next.
2. The sandboxed build.
3. The SDK-level stub for the probe.
4. The per-repo signed catalog with `scoc` fields (verdict, permissions, findings, report link).
5. The Store screen: paste a link, progress, verdict, install or refuse.

## Roadmap

Ordered by what protects cars most for the work it takes. ✅ done · ⚠ depends on something not yet checked on a unit.

**Supply chain**
1. ✅ Signed catalogs, key roles, root threshold, expiry, delegation serials, replay protection, recalls.
2. Reproducible builds checked by two builders (CI and a second machine) before signing; a provenance record (SLSA-style) per artifact.
3. A public append-only log of every signed catalog and delegation, so any use of a stolen key is visible.
4. Release channels: bench, beta (owners opt in), stable. A catalog per channel, signed alike.
5. Two signatures on an app: the developer's key (who wrote it) and the catalog's (it passed review).

**On the unit**

6. ⚠ One broker for the diagnostic link (TASU), through which every app goes: UDS writes refused there however an app hides them, the link shared fairly with a rate per app. It needs the per-app SOME/IP configuration (`/etc/vsomeip/<uid>_<uid>`) to deny apps direct TASU access.
7. ⚠ Permissions enforced, not only shown: the installed manifest must be the signed one (`scocCheck`); the SOME/IP access an app gets follows its manifest.
8. Budgets per car: the Store refuses an install past the cluster's 32 layers and 16 MiB of pixel memory, or a second app that keeps the diagnostic link busy.
9. Stop a crash-looping app before MainApp wipes its data and uninstalls it, and keep its data.
10. Back up apps' data before every update, exportable to a stick or the phone.
11. scoc-top in the Store: what each app costs now, what runs for nothing, stop / remove.

**Checking**

12. ✅ scoc-check's probe on Node 8.16.2 itself (`--node8`, Docker). Still to do: CPU measured on emulated ARM.
13. ✅ Odd car data in the probe: missing fields, `null`, wrong types, out-of-range values. Still to do: a provider that comes and goes.
14. A one-hour soak for leaks, and profiles per firmware (MainApp 6.4.8, 8.1.1, 8.2.0, iDrive 8). The catalog says which ones an app was tested on.
15. Two reviewers and a checklist for anything that writes to the car; licence, secret and BMW-SDK-file scans; an SBOM per artifact.

**Owners and developers**

16. Permissions before install, what changed on update, and release notes, in the Store.
17. Why a source is refused, in the Store.
18. A submission portal, the browser emulator, and rejection reasons with the line of code.
19. `security.txt`, a disclosure policy, and a recall drill.
