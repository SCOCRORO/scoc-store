'use strict';
/* The SCOC Store package as published (the bytes a car installs, from the signed catalog of SCOCRORO/scoc-store), next
 * to mgu-store's Store in this repository: it opens only scoc-updater's socket, asks the car for nothing mgu-store's
 * Store does not (same SOME/IP manifest, same permissions, same resource limits), and has HMI ids of its own.
 *   node release/test/scoc_store_package.js [<repo>]     (run by release/test_scoc_store_safety.sh) */
const cp = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.join(__dirname, '..', '..');
const signing = require(path.join(REPO, 'native/mgu-updater/js/signing'));
const catalogLib = require(path.join(REPO, 'native/mgu-updater/js/catalog'));

const repo = process.argv[2] || 'SCOCRORO/scoc-store';
let fails = 0;
const ok = (n, c, d) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '\n     ' + d}`); if (!c) fails++; };
const get = (url) => cp.execFileSync('curl', ['-sfL', url], { maxBuffer: 64 << 20 });
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-pkg-'));

const text = get(`https://github.com/${repo}/releases/download/catalog/catalog.json`).toString('utf8');
const cat = Object.assign({ mode: 'catalog' }, catalogLib.parse(text));
const keys = process.env.SCOC_BENCH_PEMS || path.join(os.homedir(), 'scoc-bench-keys', 'pem');
let signed = false;
try { signing.check(cat, 'scoc', signing.policy({ require_signed: 'all', trust_keys: keys })); signed = true; } catch (e) { signed = e.message; }
ok('the published catalog is signed with the bench key scoc-updater ships', signed === true, signed);
const e = cat.components.find((c) => c.id === 'scoc_store');
ok('it lists SCOC Store as an app the unit builds, requiring scoc-updater', e && e.kind === 'app' && e.build === 'unit' && e.requires && e.requires['scoc-updater'],
    JSON.stringify(e));
const tgz = get(e.artifact.url);
ok('the download is the listed bytes (size and sha256)', tgz.length === e.artifact.size && crypto.createHash('sha256').update(tgz).digest('hex') === e.artifact.sha256,
    `${tgz.length} bytes`);
fs.writeFileSync(path.join(T, 'p.tgz'), tgz);
cp.execFileSync('tar', ['xzf', 'p.tgz'], { cwd: T });
const tree = path.join(T, JSON.parse(fs.readFileSync(path.join(T, 'mgu-app.json'), 'utf8')).tree);
const mine = (rel) => fs.readFileSync(path.join(tree, rel), 'utf8');
const theirs = (rel) => fs.readFileSync(path.join(REPO, 'apps/robertn_store/package', rel), 'utf8');

// the code: every module and file of the package
const files = [];
const walk = (d) => fs.readdirSync(d).forEach((n) => { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) walk(p); else files.push(p); });
walk(T);
const js = files.filter((f) => /\.js$/.test(f));
// code only: comments (usage examples) dropped
const code = (f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
const hits = (re) => js.filter((f) => re.test(code(f))).map((f) => path.relative(T, f));
ok('no code opens mgu-store\'s updater socket', hits(/\/dev\/shm\/mgu-updater/).length === 0, hits(/\/dev\/shm\/mgu-updater/).join(', '));
ok('no code names mgu-store\'s Store app (robertn_store)', hits(/robertn_store/).length === 0, hits(/robertn_store/).join(', '));
const sock = hits(/const SOCKET = '\/dev\/shm\/scoc-updater\/updater\.sock'/);
ok('the Store opens scoc-updater\'s socket', sock.length === 1, sock.join(', '));
ok('no code starts programs, opens network sockets or uses eval beyond mgu-store\'s Store',
    ['child_process', 'require(\'net\')', 'require(\'dgram\')', 'eval('].every((w) => {
        const count = (dir) => cp.execSync(`grep -rlF "${w.replace(/"/g, '\\"')}" ${dir} --include=*.js | wc -l`).toString().trim();
        return Number(count(T)) <= Number(count(path.join(REPO, 'apps/robertn_store/src')) ) + Number(count(path.join(REPO, 'apps/robertn_store/lib')));
    }), 'more uses than mgu-store\'s Store');

// what it asks of the car and the system
ok('the same SOME/IP manifest as mgu-store\'s Store: no car interface more', mine('manifest.json') === theirs('manifest.json'));
ok('the same permissions as mgu-store\'s Store', mine('permissions.json') === theirs('permissions.json'));
const pkg = JSON.parse(mine('package.json')), up = JSON.parse(theirs('package.json'));
ok('the same resource limits (CPU, memory, disk, priority) as mgu-store\'s Store', JSON.stringify(pkg.oapAppSettings) === JSON.stringify(up.oapAppSettings),
    JSON.stringify(pkg.oapAppSettings));
ok('marked local-only, as every published app', pkg.mguLocalOnly === true);
ok('fits its disk limit', tgz.length < pkg.oapAppSettings.maxDiskUsage, `${tgz.length} of ${pkg.oapAppSettings.maxDiskUsage}`);

// its HMI identity: none shared with any other app
const app = JSON.parse(mine('rhmiData/application.json')).application;
// every id the HMI keys by: the application, its bundles and each menu tile (entry point): a tile's id shared with another
// app's is one tile in the menu, so one of the two apps never shows (SCOC Store 1.0.0 to 1.2.0 shared the Store's)
const ids = (a) => [a.uuid, a.stringBundleUuid, a.resourceBundleUuid].concat((a.entryPoints || []).map((e) => e.uuid));
const others = fs.readdirSync(path.join(REPO, 'apps')).filter((d) => d !== 'scoc_store').map((d) => {
    const f = path.join(REPO, 'apps', d, 'package', 'rhmiData', 'application.json');
    return fs.existsSync(f) ? ids(JSON.parse(fs.readFileSync(f, 'utf8')).application) : [];
}).reduce((a, b) => a.concat(b), []);
ok('HMI ids of its own (application, strings, resources, its menu tile): none another app has', app.name === 'scoc_store' && pkg.name === 'scoc_store' &&
    (app.entryPoints || []).length === 1 &&
    ids(app).every((u) => /^[0-9a-f-]{36}$/.test(u) && others.indexOf(u) < 0) && new Set(ids(app)).size === 4, JSON.stringify(ids(app)));
const texts = JSON.parse(mine('rhmiData/variantGroups/Common/texts/en_GB.json'));
ok('its tile is named SCOC Store', texts.SID_STORE_TITLE === 'SCOC Store', texts.SID_STORE_TITLE);

cp.execFileSync('rm', ['-rf', T]);
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
