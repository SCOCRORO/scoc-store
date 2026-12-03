#!/usr/bin/env node
'use strict';
/**
 * SCOC Store (test) on GitHub: mgu-store installs scoc-updater, and the SCOC Store app (apps/scoc_store),
 * from a repository the owner adds as a source, as it does from the stick (release/scoc_stick.js), and its
 * Remove takes them away.
 *
 *   node release/scoc_bench_release.js --repo SCOCRORO/scoc-store --keys <folder of bench .pem>
 *        --sign-key <bench-1.key> --key-id bench-1 [--version 1.0.0] [--apps scoc_store] [--days 30] [--dry-run <folder>]
 *
 * Publishes, like release/publish.js does for mgu-store:
 *   - release "scoc-updater@<version>" with the kit as its one asset; one already released is listed as
 *     GitHub serves it (its size and sha256), never built again;
 *   - release "<app>@<version>" for each of --apps (comma separated), built by release.js from HEAD (a source
 *     package the unit builds, as mgu-store's Store), the same way;
 *   - release "catalog" with catalog.json listing them at their public download urls, signed with the bench
 *     key (mgu-store ignores the signature; scoc-updater, whose built-in source is this repository, requires
 *     it), and each app's icon beside it.
 * --dry-run writes the files to a folder and publishes nothing. Never a test fixture key: their private
 * halves are in this repository.
 */
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { build } = require('./scoc_beside');
const { catalogOf } = require('./scoc_stick');
const rel = require('./release');
const signing = require('../native/mgu-updater/js/signing');

const gh = (args) => cp.execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const FIXTURES = path.join(__dirname, '..', 'native', 'mgu-updater', 'test', 'fixtures');

const download = (repo, tag, name) => `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(name)}`;

/* A release's one asset as GitHub serves it: { name, size, sha256 }, or null when the tag is not released. */
function released(repo, tag) {
    let r;
    try {
        r = JSON.parse(gh(['api', `repos/${repo}/releases/tags/${encodeURIComponent(tag)}`]));
    } catch (e) {
        return null;
    }
    const a = (r.assets || []).find((x) => x.name === `${tag}.tgz`);
    const sha = a && /^sha256:([0-9a-f]{64})$/.exec(a.digest || '');
    if (!a || !sha) {
        throw new Error(`${tag} is released in ${repo} without its ${tag}.tgz (or GitHub gives no digest): fix it by hand`);
    }
    return { name: a.name, size: a.size, sha256: sha[1] };
}

function release(o) {
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(o.repo || '')) {
        throw new Error('--repo <owner>/<repo>');
    }
    if (!o.signKey || !o.keyId || !o.keys) {
        throw new Error('--keys, --sign-key and --key-id are needed');
    }
    if (path.resolve(o.signKey).startsWith(FIXTURES + path.sep) || path.resolve(o.keys).startsWith(FIXTURES + path.sep)) {
        throw new Error('a test fixture key is public: generate a bench key (node release/sign.js keygen bench-1 <folder>)');
    }
    const out = o.dryRun || fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-bench-'));
    fs.mkdirSync(out, { recursive: true });
    const version = o.version || '1.0.0';
    const uploads = [];                         // [tag, file, title, notes]
    const icons = [];
    const look = (tag) => (o.dryRun ? null : released(o.repo, tag));
    // the updater: listed as released, or built
    const kitTag = `scoc-updater@${version}`;
    const kitHave = look(kitTag);
    const kit = kitHave ? Promise.resolve(null) : build({ keys: o.keys, version, out });
    return kit.then((k) => {
        let entry;
        if (k) {
            entry = catalogOf(k, { url: download(o.repo, kitTag, path.basename(k.file)) }).components[0];
            uploads.push([kitTag, k.file, `SCOC Store (test) ${version}`, `scoc-updater ${version}, a test build beside mgu-store. sha256 ${k.sha256}`]);
        } else {
            entry = catalogOf({ file: kitHave.name, size: kitHave.size, sha256: kitHave.sha256,
                component: { id: 'scoc-updater', version, requires: { 'mgu-deploy': '0.8.12' } } }, { url: download(o.repo, kitTag, kitHave.name) }).components[0];
            console.log(`${kitTag}: released already, listed as GitHub serves it (sha256 ${kitHave.sha256.slice(0, 12)})`);
        }
        const entries = [entry];
        // the apps: built from HEAD by release.js, as mgu-store's are, or listed as released
        const apps = o.apps || [];
        const comps = rel.components();
        const toBuild = apps.filter((id) => {
            const c = comps.find((x) => x.id === id && x.kind === 'app');
            if (!c) {
                throw new Error(`${id}: not an app of this repository`);
            }
            return !look(`${c.id}@${c.version}`);
        });
        const built = toBuild.length ? rel.build(toBuild, out) : [];
        apps.forEach((id) => {
            const c = comps.find((x) => x.id === id);
            const tag = `${c.id}@${c.version}`;
            let e = built.find((x) => x.id === id);
            if (e) {
                uploads.push([tag, path.join(out, e.artifact.name), `${c.title} ${c.version}`, `${c.title} ${c.version}. sha256 ${e.artifact.sha256}`]);
            } else {
                const have = look(tag);
                // the entry's other fields from the component; its artifact as released (the stand-in file only gives a name)
                const stand = path.join(out, `${tag}.tgz`);
                fs.writeFileSync(stand, '');
                e = rel.catalogEntry(c, stand);
                fs.unlinkSync(stand);
                console.log(`${tag}: released already, listed as GitHub serves it`);
                Object.assign(e.artifact, { name: have.name, size: have.size, sha256: have.sha256 });
            }
            e.artifact.url = download(o.repo, tag, e.artifact.name);
            if (e.icon && fs.existsSync(path.join(out, e.icon))) {
                icons.push(path.join(out, e.icon));
            }
            entries.push(e);
        });
        const cat = signing.signCatalog({ schema: 2, components: entries }, fs.readFileSync(o.signKey, 'utf8'), o.keyId, { days: o.days || 30 });
        const catFile = path.join(out, 'catalog.json');
        fs.writeFileSync(catFile, JSON.stringify(cat, null, 2) + '\n');
        if (o.dryRun) {
            return { published: [], catalog: catFile, entries, would: uploads.map((u) => u[0]) };
        }
        uploads.forEach(([tag, file, title, notes]) => {
            gh(['release', 'create', tag, file, '-R', o.repo, '--title', title, '--notes', notes, '--latest=false']);
        });
        let hasCatalog = true;
        try { gh(['release', 'view', 'catalog', '-R', o.repo, '--json', 'tagName']); } catch (e) { hasCatalog = false; }
        if (!hasCatalog) {
            gh(['release', 'create', 'catalog', '-R', o.repo, '--title', 'catalog', '--latest=false',
                '--notes', 'The catalog mgu-store and scoc-updater read (catalog.json, signed).']);
        }
        icons.concat([catFile]).forEach((f) => gh(['release', 'upload', 'catalog', f, '-R', o.repo, '--clobber']));
        return { published: uploads.map((u) => u[0]), catalog: catFile, entries };
    });
}

module.exports = { release };

if (require.main === module) {
    const argv = process.argv.slice(2);
    const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
    Promise.resolve().then(() => release({ repo: arg('--repo'), keys: arg('--keys'), signKey: arg('--sign-key'), keyId: arg('--key-id'),
        version: arg('--version') || '1.0.0', days: Number(arg('--days')) || 30, dryRun: arg('--dry-run'),
        apps: (arg('--apps') || '').split(',').filter(Boolean) })).then((r) => {
        console.log(r.would ? `dry run, nothing published; would release: ${r.would.join(', ') || 'nothing new'}` : `released: ${r.published.join(', ') || 'nothing new'}; catalog.json uploaded`);
        r.entries.forEach((e) => console.log(`  ${e.id}@${e.version}  ${e.artifact.url}`));
        console.log(`  ${r.catalog}`);
    }, (e) => { console.error(e.message); process.exitCode = 2; });
}
