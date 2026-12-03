#!/usr/bin/env node
'use strict';
/**
 * SCOC Store (test) on GitHub: mgu-store installs scoc-updater from a repository the owner adds as a
 * source, as it does from the stick (release/scoc_stick.js), and its Remove takes it away.
 *
 *   node release/scoc_bench_release.js --repo SCOCRORO/scoc-store --keys <folder of bench .pem>
 *        --sign-key <bench-1.key> --key-id bench-1 [--version 1.0.0] [--days 30] [--dry-run <folder>]
 *
 * Publishes, like release/publish.js does for mgu-store:
 *   - release "scoc-updater@<version>" with the kit as its one asset;
 *   - release "catalog" with catalog.json listing the kit at its public download url, signed with the
 *     bench key (mgu-store ignores the signature; scoc-updater, whose built-in source is this repository,
 *     requires it).
 * --dry-run writes both files to a folder and publishes nothing. Never a test fixture key: their private
 * halves are in this repository.
 */
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { build } = require('./scoc_beside');
const { catalogOf } = require('./scoc_stick');

const gh = (args) => cp.execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const FIXTURES = path.join(__dirname, '..', 'native', 'mgu-updater', 'test', 'fixtures');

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
    return build({ keys: o.keys, version: o.version || '1.0.0', out }).then((k) => {
        const tag = `${k.component.id}@${k.component.version}`;
        const name = path.basename(k.file);
        const url = `https://github.com/${o.repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(name)}`;
        const catFile = path.join(out, 'catalog.json');
        fs.writeFileSync(catFile, JSON.stringify(catalogOf(k, { url, signKey: o.signKey, keyId: o.keyId, days: o.days }), null, 2) + '\n');
        if (o.dryRun) {
            return { tag, url, catalog: catFile, kit: k.file, published: false };
        }
        const has = (t) => { try { gh(['release', 'view', t, '-R', o.repo, '--json', 'tagName']); return true; } catch (e) { return false; } };
        if (has(tag)) {
            throw new Error(`${tag} is already released in ${o.repo}: give --version the next one`);
        }
        gh(['release', 'create', tag, k.file, '-R', o.repo, '--title', `SCOC Store (test) ${k.component.version}`,
            '--notes', `scoc-updater ${k.component.version}, a test build beside mgu-store. sha256 ${k.sha256}`, '--latest=false']);
        if (!has('catalog')) {
            gh(['release', 'create', 'catalog', '-R', o.repo, '--title', 'catalog', '--latest=false',
                '--notes', 'The catalog mgu-store and scoc-updater read (catalog.json, signed).']);
        }
        gh(['release', 'upload', 'catalog', catFile, '-R', o.repo, '--clobber']);
        return { tag, url, catalog: catFile, kit: k.file, published: true };
    });
}

module.exports = { release };

if (require.main === module) {
    const argv = process.argv.slice(2);
    const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
    Promise.resolve().then(() => release({ repo: arg('--repo'), keys: arg('--keys'), signKey: arg('--sign-key'), keyId: arg('--key-id'),
        version: arg('--version') || '1.0.0', days: Number(arg('--days')) || 30, dryRun: arg('--dry-run') })).then((r) => {
        console.log(`${r.published ? 'published' : 'dry run, nothing published'}: ${r.tag}\n  ${r.url}\n  ${r.catalog}`);
    }, (e) => { console.error(e.message); process.exitCode = 2; });
}
