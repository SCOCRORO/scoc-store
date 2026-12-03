'use strict';
/**
 * SCOC Store trust (js/signing.js), on the unit's Node (8.16.2):
 *   docker run --rm -v "$PWD:/w:ro" -w /w node:8.16.2-stretch node test/test_signing.js
 * Keys: test/fixtures/signing (test-only).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const signing = require('../js/signing');
const catalogLib = require('../js/catalog');
const sourcesLib = require('../js/sources');

let failures = 0;
function ok(name, cond, detail) {
    console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || detail === undefined ? '' : `\n     ${detail}`}`);
    if (!cond) {
        failures++;
    }
}
const FIX = path.join(__dirname, 'fixtures', 'signing');
const PRIV = fs.readFileSync(path.join(FIX, 'test-key.key'), 'utf8');
const OTHER = fs.readFileSync(path.join(FIX, 'other', 'other-key.key'), 'utf8');
const KEYS = signing.loadKeys(FIX);
const SHA = 'a'.repeat(64);
const catalog = (version) => ({ schema: 2, components: [{ id: 'scoc_garage', kind: 'app', version, title: 'SCOC Garage',
    artifact: { name: `scoc_garage@${version}.tgz`, size: 1000, sha256: SHA } }] });
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-signing-'));
const later = [];

ok('keys: the public keys of a folder by file name', Object.keys(KEYS).join() === 'test-key');

const signed = signing.sign(catalog('0.8.1'), PRIV, 'test-key', '2026-12-03T10:00:00.000Z');
ok('a signed catalog verifies', signing.verify(signed, KEYS).ok);
ok('it survives a JSON round trip, as served', signing.verify(JSON.parse(JSON.stringify(signed, null, 2)), KEYS).ok);
const tampered = JSON.parse(JSON.stringify(signed));
tampered.components[0].artifact.sha256 = 'b'.repeat(64);
ok('a changed artifact hash breaks it', /does not match/.test(signing.verify(tampered, KEYS).reason));
const moved = JSON.parse(JSON.stringify(signed));
moved.issued = '2027-01-01T00:00:00.000Z';
ok('a changed issued time breaks it', !signing.verify(moved, KEYS).ok);
ok('a catalog signed with another key is refused', /unknown key \(other-key\)/.test(signing.verify(signing.sign(catalog('1.0.0'), OTHER, 'other-key'), KEYS).reason));
ok('a key id that names a known key but signed with another is refused', /does not match/.test(signing.verify(signing.sign(catalog('1.0.0'), OTHER, 'test-key'), KEYS).reason));
ok('an unsigned catalog is refused', /not signed/.test(signing.verify(catalog('1.0.0'), KEYS).reason));
ok('a malformed signature is refused', /malformed/.test(signing.verify(Object.assign(catalog('1.0.0'), { signature: { alg: 'RS256', keyId: 'test-key', value: 'x' } }), KEYS).reason));

const parsed = catalogLib.parse(JSON.stringify(signed));
ok('catalog.parse hands the signed catalog on', parsed.signed && signing.verify(parsed.signed.catalog, KEYS).ok);
ok('catalog.parse of an unsigned catalog: signed is null', catalogLib.parse(JSON.stringify(catalog('1.0.0'))).signed === null);

function pol(required, file) {
    return signing.policy({ trust_keys: FIX, require_signed: required ? 'all' : 'off', trust_state: file || path.join(T, 'trust-' + Math.random() + '.json') }, '/');
}
const asListing = (c, extra) => Object.assign({ mode: 'catalog' }, catalogLib.parse(JSON.stringify(c)), extra);
const throwsMsg = (f) => { try { f(); return null; } catch (e) { return e.message; } };

ok('off: anything passes', signing.check({ mode: 'repo', components: [] }, 's', pol(false)).mode === 'repo');
const p = pol(true, path.join(T, 'trust.json'));
ok('all: a repo / releases / USB layout without catalog.json lists nothing', /only from signed catalogs/.test(throwsMsg(() => signing.check({ mode: 'repo', components: [] }, 's', p))));
ok('all: an unsigned catalog is refused', /not signed/.test(throwsMsg(() => signing.check(asListing(catalog('1.0.0')), 's', p))));
ok('all: a signed catalog is listed', signing.check(asListing(signed), 'scoc', p).components.length === 1);
ok('the accepted issued time is kept on disk', JSON.parse(fs.readFileSync(path.join(T, 'trust.json'), 'utf8')).scoc.issued === signed.issued);
const older = signing.sign(catalog('0.8.0'), PRIV, 'test-key', '2026-12-01T10:00:00.000Z');
ok('an older catalog (a recalled version served again) is refused', /before the one already accepted/.test(throwsMsg(() => signing.check(asListing(older), 'scoc', p))));
ok('... also after a restart (state read back)', /before the one already accepted/.test(throwsMsg(() => signing.check(asListing(older), 'scoc', pol(true, path.join(T, 'trust.json'))))));
ok('... but another source has its own history', signing.check(asListing(older), 'mirror', p).components.length === 1);
const newer = signing.sign(catalog('0.8.2'), PRIV, 'test-key', '2026-12-04T10:00:00.000Z');
ok('a newer catalog is listed', signing.check(asListing(newer), 'scoc', p).components[0].version === '0.8.2');
ok('the updater\'s own copy of a listing it accepted (memo) passes', signing.check({ mode: 'catalog', memoKey: 'abc', components: [] }, 'scoc', p).memoKey === 'abc');
ok('a fresh unsigned listing with a memo key does not pass as one', !!throwsMsg(() => signing.check(asListing(catalog('1.0.0'), { memoKey: 'abc' }), 'scoc', p)));
ok('no keys at all: everything is refused', /unknown key/.test(throwsMsg(() => signing.check(asListing(newer), 'x', signing.policy({ trust_keys: path.join(T, 'none'), require_signed: 'all' })))));

// a folder source (a USB stick's layout) through the guard, as the updater reads one
function folder(name, cat) {
    const dir = path.join(T, name);
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'catalog.json'), JSON.stringify(cat, null, 2));
    return { id: name, type: 'file', path: dir };
}
later.push(() => {
    const def = folder('signed-folder', signed);
    const g = signing.guard(sourcesLib.reader(def, {}), def, pol(true));
    return g.catalog().then((cat) => ok('guard: a folder with a signed catalog.json lists its components', cat.components.length === 1),
        (e) => ok('guard: a folder with a signed catalog.json lists its components', false, e.message));
});
later.push(() => {
    const def = folder('unsigned-folder', catalog('9.9.9'));
    const r = sourcesLib.reader(def, {});
    const g = signing.guard(r, def, pol(true));
    ok('guard: the reader\'s other members are kept', typeof g.artifact === typeof r.artifact && g.network === r.network);
    return g.catalog().then(() => ok('guard: a folder with an unsigned catalog.json is refused', false),
        (e) => ok('guard: a folder with an unsigned catalog.json is refused', /not signed/.test(e.message), e.message));
});
later.push(() => {
    const def = folder('off-folder', catalog('9.9.9'));
    const r = sourcesLib.reader(def, {});
    ok('guard off: the reader itself', signing.guard(r, def, pol(false)) === r);
});

const { loadConf } = require('../js/updater');
process.env.MGU_UPDATER_CONF = path.join(T, 'no-local.conf');
const conf = loadConf();
delete process.env.MGU_UPDATER_CONF;
ok('shipped conf: every source must be signed', conf.require_signed === 'all');
ok('shipped conf: the keys folder next to updater.conf', conf.trust_keys === path.join(__dirname, '..', 'keys'));
const component = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'component.json'), 'utf8'));
ok('component ships signing.js', component.files.some((f) => f.path === 'signing.js' && f.from === 'js/signing.js'));

later.reduce((q, f) => q.then(f), Promise.resolve()).then(() => {
    console.log(failures ? `${failures} failed` : 'all passed');
    process.exitCode = failures ? 1 : 0;
});
