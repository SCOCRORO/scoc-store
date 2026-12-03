'use strict';
/**
 * SCOC Store trust (js/signing.js), on the unit's Node (8.16.2):
 *   docker run --rm -v "$PWD:/w:ro" -w /w node:8.16.2-stretch node test/test_signing.js
 * Keys: test/fixtures/signing (test-only): test-key and root2/root-2 as root keys, online/catalog-key as
 * the catalog key, other/other-key as a stranger.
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
const later = [];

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
ok('threshold 2: a root-signed catalog needs both too', !signing.verify(direct, KEYS2, NOW, { threshold: 2 }).ok &&
    signing.verify(signing.addSignature(direct, ROOT2, 'root-2'), KEYS2, NOW, { threshold: 2 }).ok);

/* ---- catalog.parse ---- */
const parsed = catalogLib.parse(JSON.stringify(viaKey(d1)));
ok('catalog.parse hands on the catalog as served', parsed.signed && signing.verify(parsed.signed.catalog, KEYS, NOW).ok);
ok('catalog.parse of an unsigned catalog: signed is null', catalogLib.parse(JSON.stringify(catalog('1.0.0'))).signed === null);

/* ---- the policy and check() ---- */
function pol(o) {
    o = o || {};
    const p = signing.policy({ trust_keys: o.keys || FIX, require_signed: o.off ? 'off' : 'all', root_threshold: o.threshold,
        trust_state: o.state || path.join(T, 'trust-' + Math.random() + '.json') }, '/');
    p.now = () => o.now || NOW;
    return p;
}
const asListing = (c, extra) => Object.assign({ mode: 'catalog' }, catalogLib.parse(JSON.stringify(c)), extra);
const throwsMsg = (f) => {
    try {
        f();
        return null;
    } catch (e) {
        return e.message;
    }
};
const STATE = path.join(T, 'trust.json');
const st = () => JSON.parse(fs.readFileSync(STATE, 'utf8'));

ok('conf: threshold and grace read', pol({ threshold: '2' }).threshold === 2 && pol().graceS === 259200);
ok('off: anything passes', signing.check({ mode: 'repo', components: [] }, 's', pol({ off: true })).mode === 'repo');
const p = pol({ state: STATE });
ok('all: a repo / releases / USB layout without catalog.json lists nothing', /only from signed catalogs/.test(throwsMsg(() => signing.check({ mode: 'repo', components: [] }, 's', p))));
ok('all: an unsigned catalog is refused', /not signed/.test(throwsMsg(() => signing.check(asListing(catalog('1.0.0')), 's', p))));
ok('all: a delegated catalog is listed', signing.check(asListing(viaKey(d1)), 'scoc', p).components.length === 1);
ok('state: the accepted issued time and serial are kept on disk', st().sources.scoc.issued === ISSUED && st().serial === 1);
const older = viaKey(d1, '0.8.0', '2026-12-01T10:00:00.000Z');
ok('an older catalog (a recalled version served again) is refused', /before the one already accepted/.test(throwsMsg(() => signing.check(asListing(older), 'scoc', p))));
ok('... also after a restart (state read back)', /before the one already accepted/.test(throwsMsg(() => signing.check(asListing(older), 'scoc', pol({ state: STATE })))));
const d2 = deleg(2, null, [[ROOT, 'test-key']]);
ok('a new delegation (serial 2) is taken', signing.check(asListing(viaKey(d2, '0.8.3', '2026-12-03T11:00:00.000Z')), 'scoc', p).components[0].version === '0.8.3' && st().serial === 2);
ok('... after which the retired catalog key (serial 1) is refused on every source, also after a restart',
    /replaced by serial 2/.test(throwsMsg(() => signing.check(asListing(viaKey(d1, '0.8.4', '2026-12-03T11:30:00.000Z')), 'mirror', pol({ state: STATE })))));
ok('an expired catalog is refused through check() too', /stale catalog/.test(throwsMsg(() =>
    signing.check(asListing(viaKey(d2, '0.8.5', '2026-12-03T11:40:00.000Z')), 'scoc', pol({ state: STATE, now: at('2026-12-20T00:00:00.000Z') })))));
ok('a memo copy without the signed catalog (from disk, or another updater) is refused', /not signed/.test(throwsMsg(() =>
    signing.check({ mode: 'catalog', memoKey: 'abc', components: catalog('1.0.0').components }, 'scoc', p))));
ok('a memo copy that carries the signed catalog is checked again in full (expiry included)', /stale catalog/.test(throwsMsg(() =>
    signing.check(asListing(viaKey(d2, '0.8.3', '2026-12-03T11:00:00.000Z'), { memoKey: 'abc' }), 'scoc', pol({ state: STATE, now: at('2026-12-20T00:00:00.000Z') })))));
ok('no root keys at all: everything is refused', /vouched for by 0/.test(throwsMsg(() => signing.check(asListing(viaKey(d2)), 'x', pol({ keys: path.join(T, 'none') })))));

/* ---- recalls ---- */
const RSTATE = path.join(T, 'trust-recall.json');
const rp = pol({ state: RSTATE });
const two = { schema: 2, components: catalog('0.9.0').components.concat([{ id: 'other_app', kind: 'app', version: '1.2.0', title: 'Other',
    artifact: { name: 'other_app@1.2.0.tgz', size: 10, sha256: SHA } }]) };
const recallCat = Object.assign({}, two, { revoked: [{ id: 'other_app', version: '1.2.0', reason: 'drains the DME link' }, { id: 'scoc_garage', version: '0.7.9' }] });
const got = signing.check(asListing(signing.signCatalog(recallCat, CAT, 'catalog-key', { issued: '2026-12-03T09:00:00.000Z', delegation: d2 })), 'scoc', rp);
ok('recall: a recalled version the catalog still lists is left out, saying why', got.components.map((c) => c.id).join() === 'scoc_garage' &&
    got.recalled.length === 1 && got.recalled[0].reason === 'drains the DME link', JSON.stringify(got.recalled));
ok('recall: kept on disk', JSON.parse(fs.readFileSync(RSTATE, 'utf8')).revoked['other_app@1.2.0'] === 'drains the DME link' &&
    pol({ state: RSTATE }).recalled('scoc_garage', '0.7.9') === 'recalled');
const stale = signing.check(asListing(signing.signCatalog(two, CAT, 'catalog-key', { issued: '2026-12-02T09:00:00.000Z', delegation: d2 })), 'usb:stick', pol({ state: RSTATE }));
ok('recall: another source (a stick with an older, validly signed catalog) does not list it either', stale.components.map((c) => c.id).join() === 'scoc_garage');
ok('recall: a malformed list refuses the catalog', /revoked list is malformed/.test(throwsMsg(() =>
    signing.check(asListing(signing.signCatalog(Object.assign({}, two, { revoked: [{ id: 'x', version: 'latest' }] }), CAT, 'catalog-key', { issued: '2026-12-03T09:30:00.000Z', delegation: d2 })), 'r2', pol()))));

/* ---- a folder source (a USB stick's layout) through the guard, as the updater reads one ---- */
function folder(name, cat) {
    const dir = path.join(T, name);
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'catalog.json'), JSON.stringify(cat, null, 2));
    return { id: name, type: 'file', path: dir };
}
later.push(() => {
    const def = folder('signed-folder', viaKey(d2));
    const g = signing.guard(sourcesLib.reader(def, {}), def, pol());
    return g.catalog().then((cat) => ok('guard: a folder with a signed catalog.json lists its components', cat.components.length === 1),
        (e) => ok('guard: a folder with a signed catalog.json lists its components', false, e.message));
});
later.push(() => {
    const def = folder('unsigned-folder', catalog('9.9.9'));
    const r = sourcesLib.reader(def, {});
    const g = signing.guard(r, def, pol());
    ok('guard: the reader\'s other members are kept', typeof g.artifact === typeof r.artifact && g.network === r.network);
    return g.catalog().then(() => ok('guard: a folder with an unsigned catalog.json is refused', false),
        (e) => ok('guard: a folder with an unsigned catalog.json is refused', /not signed/.test(e.message), e.message));
});
later.push(() => {
    const def = folder('off-folder', catalog('9.9.9'));
    const r = sourcesLib.reader(def, {});
    ok('guard off: the reader itself', signing.guard(r, def, pol({ off: true })) === r);
});

/* ---- the updater's own choke point: every source's listing, whatever reader read it ---- */
later.push(() => {
    const { Updater } = require('../js/updater');
    const ust = path.join(T, 'updater-state');
    fs.mkdirSync(ust);
    const u = new Updater({ state_dir: ust, trust_keys: FIX, require_signed: 'all', trust_state: path.join(ust, 'trust.json') });
    u.trust = signing.policy(u.conf);
    u.trust.now = () => NOW;
    const rt = u.addRuntime({ id: 'gh-like', type: 'file', path: path.join(T, 'nowhere') });
    ok('updater: the reader itself is not where the check lives (GitHub sources build their own readers)', typeof rt.reader.catalog === 'function');
    let served = asListing(catalog('6.6.6'));
    u.readSource = () => Promise.resolve(JSON.parse(JSON.stringify(served)));
    return u.checkSource('gh-like').then(() => {
        ok('updater: an unsigned listing, from any reader, is refused in checkSource and lists nothing',
            rt.status === 'error' && /not signed/.test(rt.error) && rt.components.length === 0, `${rt.status} ${rt.error} ${JSON.stringify(rt.components)}`);
        served = asListing(viaKey(d2, '0.9.9', '2026-12-03T11:50:00.000Z'));
        return u.checkSource('gh-like').catch(() => null);
    }).then(() => {
        ok('updater: a signed listing is taken', rt.components.length === 1 && rt.components[0].version === '0.9.9', `${rt.status} ${rt.error}`);
        served = asListing(catalog('6.6.6'));
        return u.checkSource('gh-like').catch(() => null);
    }).then(() => {
        ok('updater: refused later (tampered, expired), what it listed before is dropped (fail closed)', rt.components.length === 0 && rt.status === 'error');
        fs.writeFileSync(u.cacheFile('stale'), JSON.stringify({ mode: 'catalog', components: catalog('6.6.6').components, memo: { key: 'k', version: u.version } }));
        const rt2 = u.addRuntime({ id: 'stale', type: 'file', path: path.join(T, 'nowhere') });
        ok('updater: a listing kept on disk (by an earlier updater, unchecked) is not shown at start', rt2.components.length === 0 && rt2.memo === null);
    });
});

/* ---- what ships ---- */
const { loadConf } = require('../js/updater');
process.env.MGU_UPDATER_CONF = path.join(T, 'no-local.conf');
const conf = loadConf();
delete process.env.MGU_UPDATER_CONF;
ok('shipped conf: every source must be signed, 1 root key, 3 days of clock grace',
    conf.require_signed === 'all' && conf.root_threshold === '1' && conf.clock_grace_s === '259200');
ok('shipped conf: the keys folder next to updater.conf', conf.trust_keys === path.join(__dirname, '..', 'keys'));
const component = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'component.json'), 'utf8'));
ok('component ships signing.js', component.files.some((f) => f.path === 'signing.js' && f.from === 'js/signing.js'));
const shipped = path.join(__dirname, '..', 'keys');
ok('no test key in the shipped keys folder', !fs.existsSync(shipped) ||
    fs.readdirSync(shipped).every((n) => ['test-key.pem', 'root-2.pem', 'catalog-key.pem', 'other-key.pem'].indexOf(n) < 0));

later.reduce((q, f) => q.then(f), Promise.resolve()).then(() => {
    console.log(failures ? `${failures} failed` : 'all passed');
    process.exitCode = failures ? 1 : 0;
});
