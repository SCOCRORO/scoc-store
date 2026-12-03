'use strict';
/**
 * The check server's intake: a repo an owner submitted -> the packages the car would have installed
 * from it, as files, for scoc-check to look at and the server to sign and serve (SCOC_STORE.md, "How an
 * owner adds an app").
 *
 * It reads the source with the updater's own readers (native/mgu-updater/js/sources.js) and fetcher,
 * so every layout the car reads is read the same way here:
 *   catalog   a catalog.json (GitHub release `catalog`, an https URL, a folder): its artifacts,
 *             checked against their size and sha256
 *   repo      mgu-repo.json: a component without a build script is packed from its folder, as the
 *             updater packs it on the unit (sources.packComponent, fixed mtimes: same tree, same bytes)
 *   releases  a GitHub repo's release assets <id>@<x.y.z>.tgz
 * A component with a build script is not built here: it is listed in `needsBuild`, for the sandboxed
 * build (step 2). The unit never builds for SCOC Store.
 *
 *   node server/intake.js <owner/repo | https://.../catalog.json | folder> <out folder> [--token T]
 *
 * Writes <out>/<id>@<version>.tgz per package and <out>/intake.json:
 *   { source, mode, channel, commit, at, packages: [{ id, kind, version, title, file, size, sha256 }],
 *     needsBuild: [{ id, version, why }], skipped: [...], failed: [{ id, version, error }] }
 *
 * Runs on the server's Node (not the unit's): the updater's code is Node 8 and runs on newer Nodes too.
 */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const UPDATER = path.join(__dirname, '..', 'native', 'mgu-updater', 'js');
const sourcesLib = require(path.join(UPDATER, 'sources'));
const { Fetcher } = require(path.join(UPDATER, 'updater'));

const VERSION = 'scoc-intake/0.1.0';
const MAX_PACKAGE = 200 << 20;

/* What a submitted link is: a source definition as the updater stores one. */
function sourceOf(link) {
    const s = String(link || '').trim();
    const gh = /^(?:https:\/\/github\.com\/)?([A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?$/.exec(s);
    if (gh && sourcesLib.REPO.test(gh[1]) && !/^https:\/\/(?!github\.com\/)/.test(s)) {
        return { id: 'gh:' + gh[1].toLowerCase(), type: 'github', repo: gh[1] };
    }
    if (/^https:\/\/[^\s]+$/.test(s)) {
        return { id: 'url:' + s, type: 'https', url: s };
    }
    if (s && fs.existsSync(s) && fs.statSync(s).isDirectory()) {
        return { id: 'dir:' + path.resolve(s), type: 'file', path: path.resolve(s) };
    }
    throw new Error('not a GitHub repo (owner/repo or its github.com link), an https catalog URL or a folder: ' + s);
}

function context(work, token) {
    const conf = { state_dir: path.join(work, 'state'), scratch_dir: path.join(work, 'scratch'), scratch_max_bytes: String(1 << 30) };
    fs.mkdirSync(conf.state_dir, { recursive: true });
    fs.mkdirSync(conf.scratch_dir, { recursive: true });
    return {
        net: new Fetcher(conf),
        tokenFor: () => token || '',
        version: VERSION,
        githubApi: 'https://api.github.com',
        githubWeb: 'https://github.com',
        githubRaw: 'https://raw.githubusercontent.com',
        githubCodeload: 'https://codeload.github.com',
        maxRepoBytes: 64 << 20,
        maxBuildBytes: MAX_PACKAGE,
        cacheDir: path.join(conf.state_dir, 'index'),
        batch: sourcesLib.batchCache(path.join(conf.state_dir, 'blobs'))
    };
}

const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

/* A download's bytes: the fetcher hands back a Buffer, or a file it wrote. */
function bytesOf(got) {
    if (Buffer.isBuffer(got)) return got;
    if (got && typeof got.path === 'string') return fs.readFileSync(got.path);
    if (typeof got === 'string' && fs.existsSync(got)) return fs.readFileSync(got);
    throw new Error('the download gave no bytes');
}

/* One component's package bytes, as the updater would have installed it (updater.js artifact()). */
function packageOf(reader, entry, isPublic) {
    if (!entry.path) {
        return Promise.resolve(reader.artifact(entry, null)).then((got) => {
            const b = bytesOf(got);
            const a = entry.artifact || {};
            if (a.size && b.length !== a.size) throw new Error(`${a.name}: ${b.length} bytes, the catalog says ${a.size}`);
            if (a.sha256 && sha256(b) !== String(a.sha256).toLowerCase()) throw new Error(`${a.name}: sha256 differs from the catalog's`);
            return b;
        });
    }
    const paths = isPublic ? sourcesLib.partPaths(entry) : null;
    return reader.files(entry.commit, null, entry.path, paths).then((got) => {
        const files = sourcesLib.subtree(got, entry.path);
        return sourcesLib.packComponent(entry, files);
    });
}

/* Reads a submitted source; resolves the intake record (and writes it, with the packages, to out). */
function intake(link, out, o) {
    o = o || {};
    const def = sourceOf(link);
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-intake-'));
    const reader = sourcesLib.reader(def, context(work, o.token));
    fs.mkdirSync(out, { recursive: true });
    const rec = { source: link, mode: null, channel: null, commit: null, at: new Date().toISOString(), packages: [], needsBuild: [], skipped: [], failed: [] };
    const done = () => {
        try { fs.rmSync(work, { recursive: true, force: true }); } catch (e) { /* tmp */ }
        fs.writeFileSync(path.join(out, 'intake.json'), JSON.stringify(rec, null, 2) + '\n');
        return rec;
    };
    return Promise.resolve(reader.catalog()).then((cat) => {
        rec.mode = cat.mode;
        rec.channel = cat.channel || null;
        rec.commit = cat.commit || null;
        rec.skipped = (cat.skipped || []).map((s) => (typeof s === 'string' ? s : s.reason || s.message || JSON.stringify(s)));
        const isPublic = !!cat.public || def.type === 'github';
        return (cat.components || []).reduce((q, entry) => q.then(() => {
            if (entry.script || entry.buildSpec) {
                rec.needsBuild.push({ id: entry.id, version: entry.version, why: 'a build script: built in the sandbox, never on the unit' });
                return null;
            }
            return packageOf(reader, entry, isPublic).then((b) => {
                const file = `${entry.id}@${entry.version}.tgz`;
                fs.writeFileSync(path.join(out, file), b);
                rec.packages.push({ id: entry.id, kind: entry.kind, version: entry.version, title: entry.title || entry.id, file, size: b.length, sha256: sha256(b) });
            }, (err) => {
                rec.failed.push({ id: entry.id, version: entry.version, error: String(err && err.message || err).split('\n')[0] });
            });
        }), Promise.resolve());
    }).then(done, (err) => {
        rec.failed.push({ id: null, version: null, error: String(err && err.message || err).split('\n')[0] });
        return done();
    });
}

module.exports = { intake, sourceOf, packageOf };

if (require.main === module) {
    const argv = process.argv.slice(2);
    const ti = argv.indexOf('--token');
    const token = ti >= 0 ? argv.splice(ti, 2)[1] : process.env.GITHUB_TOKEN;
    if (argv.length < 2) {
        console.error('usage: node server/intake.js <owner/repo | https://.../catalog.json | folder> <out folder> [--token T]');
        process.exit(2);
    }
    intake(argv[0], argv[1], { token }).then((r) => {
        console.log(`${r.source}: ${r.mode || 'unreadable'}${r.commit ? ' @ ' + r.commit.slice(0, 7) : ''}`);
        r.packages.forEach((p) => console.log(`  package     ${p.file}  ${p.size} B  ${p.sha256.slice(0, 12)}`));
        r.needsBuild.forEach((p) => console.log(`  needs build ${p.id}@${p.version}`));
        r.failed.forEach((p) => console.log(`  FAILED      ${p.id || '(source)'}${p.version ? '@' + p.version : ''}: ${p.error}`));
        r.skipped.forEach((s) => console.log(`  skipped     ${s}`));
        process.exitCode = r.packages.length || r.needsBuild.length ? 0 : 1;
    });
}
