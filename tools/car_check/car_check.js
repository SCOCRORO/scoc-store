'use strict';
/**
 * SCOC Store, phase 1 on a real car: checks what SCOC Store needs from the head unit WITHOUT installing
 * anything and without touching mgu-store (SCOC_STORE.md, "Testing on a car").
 *
 * On the PC:
 *   node tools/car_check/car_check.js bundle <folder>      the updater's js/, test keys, a test catalog
 *   scp -r <folder> root@<hu>:/tmp/scoc-test
 * On the head unit:
 *   ssh root@<hu> node /tmp/scoc-test/car_check.js run [--keep] [--json]
 *
 * It writes only inside /tmp/scoc-test (and removes it at the end without --keep). It reads, never
 * writes: mgu-store's conf, sources, origins, installed tools and apps. It does not start an updater
 * (constructing one writes uids into mgu-store's updater.local.conf), does not call the deploy tool,
 * MainApp, systemd or the reboot command.
 *
 * Checks:
 *   1. Node and OpenSSL on the unit verify SCOC signatures (ECDSA P-256), the unit's clock
 *   2. a signed test catalog is accepted; tampered, unsigned, expired and wrongly signed ones refused
 *   3. what is installed (mgu-store version, tools, apps, sources, origins): the migration's inventory
 *   4. through the uplink and mgu-store's fetch uid: a real GitHub source read with the SCOC reader and
 *      refused for having no signed catalog (the path of the audit's fix, on the car)
 * Node 8.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const HERE = __dirname;
const WORK = '/tmp/scoc-test';
const MGU = { conf: '/var/opt/mgu-updater/current/updater.conf', local: '/var/opt/mgu-updater/updater.local.conf',
    sources: '/var/opt/mgu-updater/sources.json', state: '/var/opt/mgu-updater/state', opt: '/var/opt', oap: '/var/opt/public/oap',
    lease: '/run/mgu-uplink/lease.json' };

function copyTree(from, to, filter) {
    fs.mkdirSync(to, { recursive: true });
    fs.readdirSync(from).forEach((n) => {
        const a = path.join(from, n), b = path.join(to, n);
        if (filter && !filter(a)) return;
        if (fs.statSync(a).isDirectory()) copyTree(a, b, filter);
        else fs.copyFileSync(a, b);
    });
}

/* ---- on the PC ---- */
function bundle(out) {
    const repo = path.join(HERE, '..', '..');
    const upd = path.join(repo, 'native', 'mgu-updater');
    const fix = path.join(upd, 'test', 'fixtures', 'signing');
    const signing = require(path.join(upd, 'js', 'signing'));
    if (fs.existsSync(out)) throw new Error(out + ' exists');
    copyTree(path.join(upd, 'js'), path.join(out, 'js'));
    fs.copyFileSync(__filename, path.join(out, 'car_check.js'));
    // test-only keys: the root public key, and the private keys to sign the test catalogs here, on the PC
    fs.mkdirSync(path.join(out, 'keys'));
    fs.copyFileSync(path.join(fix, 'test-key.pem'), path.join(out, 'keys', 'test-key.pem'));
    const key = (p) => fs.readFileSync(path.join(fix, p), 'utf8');
    const deleg = signing.addSignature(signing.delegation('catalog-key', key('online/catalog-key.pem'), 1,
        new Date(Date.now() + 30 * 86400000).toISOString()), key('test-key.key'), 'test-key');
    const cat = { schema: 2, components: [{ id: 'scoc_test_app', kind: 'app', version: '1.0.0', title: 'SCOC test',
        artifact: { name: 'scoc_test_app@1.0.0.tgz', size: 4, sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08' } }],
        revoked: [{ id: 'scoc_recalled', version: '1.0.0', reason: 'test recall' }] };
    const good = signing.signCatalog(cat, key('online/catalog-key.key'), 'catalog-key', { delegation: deleg, days: 7 });
    const old = signing.signCatalog(cat, key('online/catalog-key.key'), 'catalog-key',
        { delegation: deleg, issued: new Date(Date.now() - 30 * 86400000).toISOString(), days: 7 });
    const other = signing.signCatalog(cat, key('other/other-key.key'), 'other-key', { days: 7 });
    const tampered = JSON.parse(JSON.stringify(good));
    tampered.components[0].artifact.sha256 = 'b'.repeat(64);
    fs.mkdirSync(path.join(out, 'catalogs'));
    [['good', good], ['expired', old], ['other-key', other], ['tampered', tampered], ['unsigned', cat]].forEach(([n, c]) =>
        fs.writeFileSync(path.join(out, 'catalogs', n + '.json'), JSON.stringify(c, null, 1)));
    console.log(`bundle in ${out} (test keys only; the good catalog expires in 7 days)`);
    console.log(`  scp -r ${out} root@<hu>:${WORK}`);
    console.log(`  ssh root@<hu> node ${WORK}/car_check.js run`);
}

/* ---- on the head unit ---- */
const results = [];
function step(name, ok, detail) {
    results.push({ name, ok, detail: detail === undefined ? null : detail });
    console.log(`${ok === true ? 'ok  ' : ok === false ? 'FAIL' : 'info'} ${name}${detail ? '\n     ' + String(detail).split('\n').join('\n     ') : ''}`);
}
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const tryJson = (f) => { try { return readJson(f); } catch (e) { return null; } };

function confOf(file) {
    const c = {};
    try {
        fs.readFileSync(file, 'utf8').split('\n').forEach((l) => {
            const m = /^\s*([a-z_]+)\s*=\s*(.*?)\s*$/.exec(l);
            if (m) c[m[1]] = m[2];
        });
    } catch (e) { /* none */ }
    return c;
}

function inventory() {
    const comp = tryJson(path.join(MGU.opt, 'mgu-updater', 'current', 'component.json'));
    step('mgu-store updater installed', comp ? true : null, comp ? `mgu-updater ${comp.version}` : 'not found (no mgu-store on this unit?)');
    const tools = [];
    try {
        fs.readdirSync(MGU.opt).forEach((d) => {
            const c = tryJson(path.join(MGU.opt, d, 'current', 'component.json'));
            if (c && c.id) tools.push(`${c.id}@${c.version}${c.uninstallable ? ' (uninstallable)' : ''}`);
        });
    } catch (e) { /* none */ }
    step('tools in /var/opt', null, tools.join(', ') || 'none');
    const apps = [];
    try {
        fs.readdirSync(MGU.oap).forEach((d) => {
            const dir = path.join(MGU.oap, d, 'data', 'apps');
            if (!fs.existsSync(dir)) return;
            fs.readdirSync(dir).filter((n) => /\.json$/.test(n)).forEach((n) => {
                const a = tryJson(path.join(dir, n));
                apps.push(`${n.replace(/\.json$/, '')}${a && a.userId ? ' uid ' + a.userId : ''}`);
            });
        });
    } catch (e) { /* none */ }
    step('apps registered with MainApp', null, `${apps.length}: ${apps.join(', ') || 'none'}`);
    const src = tryJson(MGU.sources);
    step('mgu-store sources', null, src && src.sources ? src.sources.map((s) => `${s.id} ${s.type} ${s.repo || s.url || s.path || ''}`.trim()).join('\n') : 'none');
    const origins = tryJson(path.join(MGU.state, 'origins.json'));
    if (origins) {
        const by = {};
        Object.keys(origins).forEach((id) => { const o = origins[id] || {}; (by[o.source || '?'] = by[o.source || '?'] || []).push(id + (o.removed ? ' (source removed)' : '')); });
        step('installed from (origins.json)', null, Object.keys(by).map((k) => `${k}: ${by[k].join(', ')}`).join('\n'));
    }
}

function run(o) {
    if (path.resolve(HERE) !== WORK) throw new Error(`run it from ${WORK} (scp the bundle there)`);
    const signing = require(path.join(HERE, 'js', 'signing'));
    const catalogLib = require(path.join(HERE, 'js', 'catalog'));
    // 1. Node, OpenSSL, the clock
    step('Node', process.version === 'v8.16.2' ? true : null, `${process.version}, OpenSSL ${process.versions.openssl}, ${os.arch()}`);
    const good = readJson(path.join(HERE, 'catalogs', 'good.json'));
    const skew = (Date.now() - Date.parse(good.issued)) / 3600000;
    step('unit clock against the PC that made the bundle', Math.abs(skew) < 24 * 30 ? true : null,
        `${new Date().toISOString()} (${skew >= 0 ? '+' : ''}${skew.toFixed(1)} h after the bundle was signed)`);
    // 2. the trust check on this unit's crypto
    const pol = signing.policy({ trust_keys: path.join(HERE, 'keys'), require_signed: 'all', trust_state: path.join(WORK, 'trust.json') });
    const listing = (n) => Object.assign({ mode: 'catalog' }, catalogLib.parse(fs.readFileSync(path.join(HERE, 'catalogs', n + '.json'), 'utf8')));
    const verdict = (n) => { try { signing.check(listing(n), 'test-' + n, pol); return 'accepted'; } catch (e) { return e.message; } };
    const g = verdict('good');
    step('a signed test catalog is accepted (ECDSA P-256 verify on this unit)', g === 'accepted', g === 'accepted' ? null : g);
    const recalled = signing.check(listing('good'), 'test-good-again', pol);
    step('its recall list is kept', pol.recalled('scoc_recalled', '1.0.0') === 'test recall' && recalled.components.length === 1);
    [['tampered', /does not match/], ['unsigned', /not signed/], ['other-key', /unknown key/], ['expired', /expired|stale/]].forEach(([n, re]) => {
        const v = verdict(n);
        step(`a ${n} catalog is refused`, re.test(v), v);
    });
    // 3. what is on the unit (read only)
    inventory();
    // 4. a real GitHub source through the uplink, as mgu-store's fetch uid
    const lease = tryJson(MGU.lease);
    // as the updater reads it (updater.js readLease): a lease file means online, its dns the servers to use
    step('uplink lease', lease ? true : null, lease ? `online, dns ${(lease.dns || []).join(' ') || 'system'}` : `no ${MGU.lease}: offline, connect the car (Wi-Fi / hotspot) for check 4`);
    const local = confOf(MGU.local);
    if (!lease || !local.fetch_uid) {
        step('GitHub source refused for having no signed catalog', null, !local.fetch_uid ? 'skipped: no fetch_uid in mgu-store\'s updater.local.conf' : 'skipped: offline');
        return Promise.resolve();
    }
    const sourcesLib = require(path.join(HERE, 'js', 'sources'));
    const { Fetcher } = require(path.join(HERE, 'js', 'updater'));
    const state = path.join(WORK, 'state'), scratch = path.join(WORK, 'scratch');
    [state, scratch].forEach((d) => { if (!fs.existsSync(d)) fs.mkdirSync(d, 0o700); });
    const uid = Number(local.fetch_uid), gid = Number(local.fetch_gid || local.fetch_uid);
    try { fs.chownSync(scratch, uid, gid); } catch (e) { /* the fetcher says */ }
    // the updater's Scratch mounts a tmpfs of its own on the folder as root: told it already is one, it mounts nothing
    const mounts = path.join(WORK, 'mounts');
    fs.writeFileSync(mounts, `scoc-test ${scratch} tmpfs rw 0 0\n`);
    const conf = { state_dir: state, scratch_dir: scratch, mounts, lease: MGU.lease, fetch_uid: String(uid), fetch_gid: String(gid), proxy: local.proxy || '' };
    const ctx = { net: new Fetcher(conf), tokenFor: () => '', version: 'scoc-car-check', githubApi: 'https://api.github.com', githubWeb: 'https://github.com',
        githubRaw: 'https://raw.githubusercontent.com', githubCodeload: 'https://codeload.github.com', maxRepoBytes: 64 << 20, maxBuildBytes: 200 << 20,
        cacheDir: path.join(state, 'index'), batch: sourcesLib.batchCache(path.join(state, 'blobs')) };
    const def = { id: 'gh-test', type: 'github', repo: 'robertnisipeanu/mgu-store' };
    const t0 = Date.now();
    return Promise.resolve(sourcesLib.reader(def, ctx).catalog()).then((cat) => {
        let v = 'accepted';
        try { signing.check(cat, def.id, pol); } catch (e) { v = e.message; }
        step('GitHub read through the uplink as the fetch uid', true, `${def.repo}: ${cat.mode}, ${(cat.components || []).length} components, ${Date.now() - t0} ms`);
        step('...and refused by SCOC trust (no SCOC signature)', /refused|not signed|unknown key/.test(v), v);
    }, (e) => step('GitHub read through the uplink as the fetch uid', false, e.message));
}

function main(argv) {
    if (argv[0] === 'bundle' && argv[1]) return Promise.resolve(bundle(path.resolve(argv[1])));
    if (argv[0] === 'run') {
        const keep = argv.indexOf('--keep') >= 0, json = argv.indexOf('--json') >= 0;
        return run().catch((e) => step('run', false, e.stack || e.message)).then(() => {
            const fails = results.filter((r) => r.ok === false).length;
            console.log(fails ? `\n${fails} FAILED` : '\nall checks passed (info lines are for the record)');
            if (json) console.log(JSON.stringify({ tool: 'scoc-car-check', at: new Date().toISOString(), results }));
            if (!keep) try { cp.execFileSync('rm', ['-rf', WORK]); } catch (e) { /* tmp */ }
            process.exitCode = fails ? 1 : 0;
        });
    }
    console.error('usage: car_check.js bundle <folder>   |   car_check.js run [--keep] [--json]   (see the top of this file)');
    process.exitCode = 2;
    return Promise.resolve();
}
main(process.argv.slice(2));
