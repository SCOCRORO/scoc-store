# SCOC apps for our customers only (plan)

To build once SCOC Store has been proven on the car. A car we installed for
a customer gets every SCOC app and its updates, for as long as it runs;
other cars do not.

## What the customer sees

- At installation we add one access code, unique to that car, to the SCOC
  source (Settings → the SCOC source → Add code). Done once, by us.
- The Store then lists every SCOC app, installs and updates them as usual,
  and new SCOC apps show up by themselves. No GitHub account or token.
- The same code on another car: the Store shows *Used on another car* and
  lists no SCOC app.

## What stays public

SCOC Store, the updater and the deploy tool stay public. A broken Store or
updater can only be repaired through the Store, so their updates must reach
every car. Only the SCOC apps are gated.

## Pieces

### 1. Updater: a car id beside the codes

- With an HTTPS source's codes (`MGU-Codes`, docs/PUBLISHING.md, "Offers
  and codes"), the updater sends `MGU-Unit: <id>`, under the same rules:
  only to the catalog URL's own host, only over https, never on a redirect.
- `id` = hex SHA-256 of `VIN + "\n" + catalog host`: the VIN never leaves
  the car, and two servers cannot match their ids for one car.
- To find: where the unit holds its VIN, readable by the updater (root).
  No VIN: no header, and the server treats the car as unbound.
- Older updaters send no `MGU-Unit`; the server refuses codes without it,
  so the SCOC source's catalog `requires` the updater version that sends it.

### 2. Server: cars, codes and the catalog

- A list of cars: `{ code, unit, customer, installed, note, revoked }`.
- A code with no `unit` yet binds to the first `MGU-Unit` it arrives with.
- Catalog request:
  - code bound to this unit, not revoked: every SCOC app in `components`,
    `codes: [{ code, ok: true, status: "SCOC" }]`;
  - code bound to another unit: `ok: false`, `status: "Used on another car"`;
  - unknown or revoked code, or no `MGU-Unit`: `ok: false`, and no SCOC app.
- Artifact URLs: on our server only (the SCOC apps leave public GitHub
  releases), signed per request (`?u=<unit>&exp=<time>&sig=<HMAC>`), valid
  for a few minutes. The HMAC key stays on the server.
- Panel (behind our login): add a car (generates its code), move a code to
  another unit (new car or head unit), revoke, and see when each car last
  read the catalog.
- Access has no end date; an annual plan would be an `until` field.

### 3. Test on our car

1. Add our car to the list, add its code in the Store, install and update a
   SCOC app.
2. The same code with another `MGU-Unit` (a test unit or a fake request):
   refused, nothing listed.
3. Revoke our car: the catalog lists no SCOC app; installed apps keep
   running.
4. An updater without `MGU-Unit`: the Store installs the updater first
   (`requires`), then the apps.

## Not covered

Someone with root on their car can copy the installed files to another car
by hand. If that happens, add a licence the app checks at start (a token the
server signs for `{app, unit, expires}`, checked offline with a grace
period).
