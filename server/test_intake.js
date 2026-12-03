'use strict';
/* The check server's intake, offline (folders only): node server/test_intake.js */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { intake, sourceOf } = require('./intake');

let failures = 0;
const ok = (name, cond, detail) => {
    console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || detail === undefined ? '' : '\n     ' + detail}`);
    if (!cond) failures++;
};
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-intake-test-'));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

ok('link: owner/repo', sourceOf('IterioDev/car-apps').type === 'github' && sourceOf('IterioDev/car-apps').repo === 'IterioDev/car-apps');
ok('link: a github.com URL, .git and a slash', sourceOf('https://github.com/hexlay/idrive7-system-monitor.git').repo === 'hexlay/idrive7-system-monitor');
ok('link: an https catalog', sourceOf('https://example.org/apps/catalog.json').type === 'https');
ok('link: a folder', sourceOf(T).type === 'file');
ok('link: anything else is refused', (() => { try { sourceOf('ftp://x'); return false; } catch (e) { return /not a GitHub repo/.test(e.message); } })());

// a folder with a catalog.json: one good artifact, one whose bytes differ from the catalog
const cat = path.join(T, 'catalog-src');
fs.mkdirSync(cat);
const good = Buffer.from('good package'), bad = Buffer.from('tampered');
fs.writeFileSync(path.join(cat, 'good_app@1.0.0.tgz'), good);
fs.writeFileSync(path.join(cat, 'bad_app@1.0.0.tgz'), bad);
fs.writeFileSync(path.join(cat, 'catalog.json'), JSON.stringify({ schema: 2, components: [
    { id: 'good_app', kind: 'app', version: '1.0.0', title: 'Good', artifact: { name: 'good_app@1.0.0.tgz', size: good.length, sha256: sha(good) } },
    { id: 'bad_app', kind: 'app', version: '1.0.0', title: 'Bad', artifact: { name: 'bad_app@1.0.0.tgz', size: bad.length, sha256: 'a'.repeat(64) } }] }));

const out1 = path.join(T, 'out1'), out2 = path.join(T, 'out2'), out3 = path.join(T, 'out3');
intake(cat, out1).then((r) => {
    ok('catalog folder: the good artifact is taken, with its hash', r.mode === 'catalog' && r.packages.length === 1 && r.packages[0].sha256 === sha(good) &&
        fs.readFileSync(path.join(out1, 'good_app@1.0.0.tgz')).equals(good), JSON.stringify(r));
    ok('catalog folder: an artifact that differs from the catalog fails, and is not written', r.failed.length === 1 && r.failed[0].id === 'bad_app' &&
        /sha256/.test(r.failed[0].error) && !fs.existsSync(path.join(out1, 'bad_app@1.0.0.tgz')), JSON.stringify(r.failed));
    ok('intake.json written', JSON.parse(fs.readFileSync(path.join(out1, 'intake.json'), 'utf8')).packages.length === 1);
    // this repository: mgu-repo.json, the store app packed from its folder
    return intake(path.join(__dirname, '..'), out2);
}).then((r) => {
    ok('repo folder: the app is packed from its folder', r.mode === 'repo' && r.packages.some((p) => p.id === 'robertn_store'), JSON.stringify(r.failed));
    return intake(path.join(__dirname, '..'), out3);
}).then((r) => {
    const a = JSON.parse(fs.readFileSync(path.join(out2, 'intake.json'), 'utf8')).packages[0];
    ok('repo folder: packing twice gives the same bytes (what was checked is what is served)', a.sha256 === r.packages[0].sha256);
    // a repo whose component has a build script: listed for the sandbox, not built
    const b = path.join(T, 'build-src');
    fs.mkdirSync(path.join(b, 'apps', 'x'), { recursive: true });
    fs.writeFileSync(path.join(b, 'mgu-repo.json'), JSON.stringify({ schema: 1, components: [{ id: 'x_app', kind: 'app', path: 'apps/x', build: { node: 'build.js' } }] }));
    fs.writeFileSync(path.join(b, 'apps', 'x', 'app.json'), JSON.stringify({ id: 'x_app', version: '1.0.0', title: 'X' }));
    fs.writeFileSync(path.join(b, 'build.js'), 'require("fs").writeFileSync("pwned", "1")\n');
    return intake(b, path.join(T, 'out4')).then((r2) => {
        ok('build script: listed as needing the sandboxed build, never run here', r2.needsBuild.length === 1 && r2.packages.length === 0 && !fs.existsSync(path.join(b, 'pwned')),
            JSON.stringify(r2));
    });
}).then(() => {
    fs.rmSync(T, { recursive: true, force: true });
    console.log(failures ? failures + ' failed' : 'all passed');
    process.exitCode = failures ? 1 : 0;
});
