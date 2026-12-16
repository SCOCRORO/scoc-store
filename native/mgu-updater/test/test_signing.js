'use strict';
/**
 * The signer (js/signing.js, release/sign.js); the updater's checks are go/signing_test.go's.
 *   node test/test_signing.js
 * Keys: test/fixtures/signing (test-only): test-key and root2/root-2 as root keys, online/catalog-key as
 * the catalog key, other/other-key as a stranger.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const signing = require('../js/signing');

let failures = 0;
function ok(name, cond, detail) {
    console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || detail === undefined ? '' : `\n     ${detail}`}`);
    if (!cond) {
        failures++;
    }
}
const FIX = path.join(__dirname, 'fixtures', 'signing');
const key = (p) => fs.readFileSync(path.join(FIX, p), 'utf8');
const ROOT = key('test-key.key'), ROOT2 = key('root2/root-2.key'), CAT = key('online/catalog-key.key'), CAT_PEM = key('online/catalog-key.pem');
const OTHER = key('other/other-key.key');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-signing-'));
const KEYS = signing.loadKeys(FIX);                       // test-key
const TWO = path.join(T, 'two-roots');                    // test-key and root-2
fs.mkdirSync(TWO);
fs.writeFileSync(path.join(TWO, 'test-key.pem'), key('test-key.pem'));
fs.writeFileSync(path.join(TWO, 'root-2.pem'), key('root2/root-2.pem'));
const KEYS2 = signing.loadKeys(TWO);
const SHA = 'a'.repeat(64);
const catalog = (version) => ({ schema: 2, components: [{ id: 'scoc_garage', kind: 'app', version, title: 'SCOC Garage',
    artifact: { name: `scoc_garage@${version}.tgz`, size: 1000, sha256: SHA } }] });
const at = (iso) => Date.parse(iso);
const NOW = at('2026-12-03T12:00:00.000Z');
const ISSUED = '2026-12-03T10:00:00.000Z';
const copy = (o) => JSON.parse(JSON.stringify(o));
const reason = (v) => (v.ok ? 'ok' : v.reason);

ok('keys: the root keys of a folder by file name', Object.keys(KEYS).join() === 'test-key' && Object.keys(KEYS2).sort().join() === 'root-2,test-key');

/* ---- a catalog signed by a root key itself ---- */
const direct = signing.signCatalog(catalog('0.8.1'), ROOT, 'test-key', { issued: ISSUED, days: 7 });
ok('root-signed: verifies, expires 7 days after it was issued', signing.verify(direct, KEYS, NOW).ok && direct.expires === '2026-12-10T10:00:00.000Z', reason(signing.verify(direct, KEYS, NOW)));
ok('root-signed: survives a JSON round trip, as served', signing.verify(JSON.parse(JSON.stringify(direct, null, 2)), KEYS, NOW).ok);
let t = copy(direct);
t.components[0].artifact.sha256 = 'b'.repeat(64);
ok('a changed artifact hash breaks it', /does not match/.test(reason(signing.verify(t, KEYS, NOW))));
t = copy(direct);
t.expires = '2027-12-01T00:00:00.000Z';
ok('a pushed-back expiry breaks it', !signing.verify(t, KEYS, NOW).ok);
ok('signed by a stranger: unknown key', /unknown key \(other-key\)/.test(reason(signing.verify(signing.signCatalog(catalog('1.0.0'), OTHER, 'other-key', { issued: ISSUED }), KEYS, NOW))));
ok('a stranger signing under a root key\'s id is refused', !signing.verify(signing.signCatalog(catalog('1.0.0'), OTHER, 'test-key', { issued: ISSUED }), KEYS, NOW).ok);
ok('unsigned: refused', /not signed/.test(reason(signing.verify(catalog('1.0.0'), KEYS, NOW))));
t = copy(direct);
delete t.expires;
ok('without an expiry: refused', /no issued or expiry/.test(reason(signing.verify(t, KEYS, NOW))));

/* ---- expiry and the unit's clock ---- */
ok('expired, within the clock grace (3 days): taken', signing.verify(direct, KEYS, at('2026-12-12T10:00:00.000Z')).ok);
ok('expired beyond the grace: a stale catalog is refused', /expired 2026-12-10/.test(reason(signing.verify(direct, KEYS, at('2026-12-14T10:00:00.000Z')))));
ok('grace 0: refused right after expiry', !signing.verify(direct, KEYS, at('2026-12-10T10:00:01.000Z'), { graceS: 0 }).ok);
ok('a unit clock far behind still takes it', signing.verify(direct, KEYS, at('2026-01-01T00:00:00.000Z')).ok);

/* ---- the catalog key, vouched for by root ---- */
const deleg = (serial, expires, roots) => roots.reduce((d, r) => signing.addSignature(d, r[0], r[1]),
    signing.delegation('catalog-key', CAT_PEM, serial, expires || '2027-03-01T00:00:00.000Z'));
const d1 = deleg(1, null, [[ROOT, 'test-key']]);
const viaKey = (d, version, issued) => signing.signCatalog(catalog(version || '0.8.2'), CAT, 'catalog-key', { issued: issued || ISSUED, delegation: d });
const v = signing.verify(viaKey(d1), KEYS, NOW);
ok('delegated: the catalog key signs, a root key vouches', v.ok && v.keyId === 'catalog-key' && v.serial === 1, reason(v));
ok('delegated: a delegation no root key signed is refused', /vouched for by 0 of the 1/.test(reason(signing.verify(viaKey(deleg(1, null, [[OTHER, 'other-key']])), KEYS, NOW))));
t = copy(viaKey(d1));
t.delegation.serial = 99;
ok('delegated: the catalog key cannot raise its own serial (the root signature breaks)', /vouched for by 0/.test(reason(signing.verify(t, KEYS, NOW))));
t = copy(viaKey(d1));
t.delegation.expires = '2030-01-01T00:00:00.000Z';
ok('delegated: nor push back its own expiry', !signing.verify(t, KEYS, NOW).ok);
ok('delegated: a catalog signed by another key than the delegated one is refused',
    /signature by catalog-key does not match/.test(reason(signing.verify(signing.signCatalog(catalog('0.8.2'), OTHER, 'other-key', { issued: ISSUED, delegation: d1 }), KEYS, NOW))));
ok('delegated: an expired delegation is refused', /catalog key catalog-key expired/.test(reason(signing.verify(viaKey(deleg(1, '2026-11-01T00:00:00.000Z', [[ROOT, 'test-key']])), KEYS, NOW))));
ok('delegated: a delegation older than the newest accepted (a retired, maybe stolen key) is refused',
    /serial 1\) was replaced by serial 2/.test(reason(signing.verify(viaKey(d1), KEYS, NOW, { minSerial: 2 }))));

/* ---- two of the root keys ---- */
ok('threshold 2: one root signature is not enough', /vouched for by 1 of the 2/.test(reason(signing.verify(viaKey(d1), KEYS2, NOW, { threshold: 2 }))));
ok('threshold 2: two distinct root keys are', signing.verify(viaKey(deleg(1, null, [[ROOT, 'test-key'], [ROOT2, 'root-2']])), KEYS2, NOW, { threshold: 2 }).ok);
ok('threshold 2: the same root key twice counts once', !signing.verify(viaKey(deleg(1, null, [[ROOT, 'test-key'], [ROOT, 'test-key']])), KEYS2, NOW, { threshold: 2 }).ok);
const DUP = path.join(T, 'dup-roots');
fs.mkdirSync(DUP);
fs.writeFileSync(path.join(DUP, 'test-key.pem'), key('test-key.pem'));
fs.writeFileSync(path.join(DUP, 'test-key-copy.pem'), key('test-key.pem'));
ok('threshold 2: one root key under two file names counts once',
    !signing.verify(viaKey(deleg(1, null, [[ROOT, 'test-key'], [ROOT, 'test-key-copy']])), signing.loadKeys(DUP), NOW, { threshold: 2 }).ok);
ok('threshold 2: a root-signed catalog needs both too', !signing.verify(direct, KEYS2, NOW, { threshold: 2 }).ok &&
    signing.verify(signing.addSignature(direct, ROOT2, 'root-2'), KEYS2, NOW, { threshold: 2 }).ok);

/* ---- release/sign.js ---- */
const sign = require('../../../release/sign').main;
const quiet = (f) => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const plain = path.join(T, 'plain.json');
fs.writeFileSync(plain, JSON.stringify(catalog('1.0.0')));
ok('sign.js sign: signed by a root key, it verifies', quiet(() => sign(['sign', plain, '--key', path.join(FIX, 'test-key.key'), '--key-id', 'test-key', '--keys', FIX])) === 0 &&
    signing.verify(JSON.parse(fs.readFileSync(plain, 'utf8')), KEYS, Date.now()).ok);
fs.writeFileSync(plain, JSON.stringify(catalog('1.0.1')));
let refusal = null;
try {
    quiet(() => sign(['sign', plain, '--key', path.join(FIX, 'other', 'other-key.key'), '--key-id', 'other-key', '--keys', FIX]));
} catch (e) {
    refusal = e.message;
}
ok('sign.js sign: a catalog cars would refuse is not written', /not written: cars would refuse it: .*unknown key/.test(refusal || '') &&
    !JSON.parse(fs.readFileSync(plain, 'utf8')).signatures, refusal);
const del = path.join(T, 'delegation.json');
fs.writeFileSync(del, JSON.stringify(deleg(1, null, [[ROOT, 'test-key']])));
refusal = null;
try {
    quiet(() => sign(['sign', plain, '--key', path.join(FIX, 'other', 'other-key.key'), '--key-id', 'catalog-key', '--delegation', del, '--keys', FIX]));
} catch (e) {
    refusal = e.message;
}
ok('sign.js sign: signed by another key than the delegation names: not written', /signature by catalog-key does not match/.test(refusal || ''), refusal);
ok('sign.js verify: 1 for a refused catalog', quiet(() => sign(['verify', plain, '--keys', FIX])) === 1);

/* ---- what ships ---- */
const confText = fs.readFileSync(path.join(__dirname, '..', 'updater.conf'), 'utf8');
const confOf = (k) => (new RegExp(`^${k} = (.*)$`, 'm').exec(confText) || [])[1];
ok('shipped conf: the built-in source must be signed, 1 root key, 3 days of clock grace, keys next to updater.conf',
    confOf('require_signed') === 'builtin' && confOf('root_threshold') === '1' && confOf('clock_grace_s') === '259200' && confOf('trust_keys') === 'keys');
const shipped = path.join(__dirname, '..', 'keys');
ok('no test key in the shipped keys folder', !fs.existsSync(shipped) ||
    fs.readdirSync(shipped).every((n) => ['test-key.pem', 'root-2.pem', 'catalog-key.pem', 'other-key.pem'].indexOf(n) < 0));

console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
