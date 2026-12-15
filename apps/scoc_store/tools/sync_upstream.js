#!/usr/bin/env node
'use strict';
/**
 * SCOC Store is mgu-store's Store (apps/robertn_store) with SCOC's design and identity. This brings
 * the Store's newer upstream versions in, file by file, as a three-way merge:
 *
 *   base     apps/robertn_store at the commit upstream.json names (what SCOC Store's files start from)
 *   ours     apps/scoc_store as it is
 *   theirs   apps/robertn_store at <ref> (default: upstream/main)
 *
 *   node apps/scoc_store/tools/sync_upstream.js [<ref>] [--check]
 *
 * A file SCOC did not change becomes upstream's; one upstream did not change stays ours; one both
 * changed is merged: a JSON file key by key (each key from the side that changed it, in ours' order, sorted
 * when ours is), any other text by git merge-file, its conflicts marked in the file and listed. A new
 * upstream file is added; one SCOC removed stays removed. Binary files are taken from the side that
 * changed them; both changed: listed, ours kept. upstream.json then names <ref>'s commit. Generated
 * files are made again from what was merged (README.md, "Upstream"), and the Store's suites tell
 * whether the merge works.
 * --check: changes nothing; exits 1 when <ref> has Store changes not merged in yet.
 */
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO = path.join(__dirname, '..', '..', '..');
const UP = 'apps/robertn_store';
const OURS = 'apps/scoc_store';
const STATE = path.join(REPO, OURS, 'upstream.json');
// SCOC Store's own record of what changed, and what the build writes
const SKIP = [/^package\/CHANGELOG\.md$/, /^package\/javascript\//, /\.tgz$/];

const git = (args, opts) => cp.execFileSync('git', args, Object.assign({ cwd: REPO, maxBuffer: 256 << 20 }, opts));
const files = (commit) => git(['ls-tree', '-r', '--name-only', commit, '--', UP + '/']).toString().split('\n').filter(Boolean)
    .map((f) => f.slice(UP.length + 1)).filter((f) => !SKIP.some((re) => re.test(f)));
const blob = (commit, f) => {
    try {
        return git(['show', `${commit}:${UP}/${f}`], { stdio: ['ignore', 'pipe', 'ignore'] });
    } catch (e) {
        return null;
    }
};
const binary = (b) => b.indexOf(0) >= 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* A three-way merge of parsed JSON: objects key by key, anything else whole. Conflicting paths go to
 * `conflicts`; ours is kept for them. */
function mergeJson(b, o, t, at, conflicts) {
    if (same(o, t)) return o;
    if (same(o, b)) return t;
    if (same(t, b)) return o;
    if (!isObj(o) || !isObj(t)) {
        conflicts.push(at || '(top)');
        return o;
    }
    const base = isObj(b) ? b : {};
    const keys = Object.keys(o).concat(Object.keys(t).filter((k) => !(k in o)));
    const sorted = Object.keys(o).every((k, i, a) => i === 0 || a[i - 1] <= k);
    const out = {};
    (sorted ? keys.slice().sort() : keys).forEach((k) => {
        const v = mergeJson(base[k], o[k], t[k], at ? `${at}.${k}` : k, conflicts);
        if (v !== undefined) out[k] = v;
    });
    return out;
}

/* ours' layout: its indent, and a final newline when it has one */
function writeJsonLike(text, value) {
    const m = /\n([ \t]+)"/.exec(text);
    return JSON.stringify(value, null, m ? m[1] : 0) + (/\n$/.test(text) ? '\n' : '');
}

function main(argv) {
    const check = argv.indexOf('--check') >= 0;
    const ref = argv.filter((a) => a !== '--check')[0] || 'upstream/main';
    const base = JSON.parse(fs.readFileSync(STATE, 'utf8')).commit;
    const theirs = git(['rev-parse', ref + '^{commit}']).toString().trim();
    const changed = git(['diff', '--name-only', base, theirs, '--', UP + '/']).toString().split('\n').filter(Boolean)
        .map((f) => f.slice(UP.length + 1)).filter((f) => !SKIP.some((re) => re.test(f)));
    if (check) {
        console.log(changed.length ? `${changed.length} Store files changed upstream since ${base.slice(0, 7)}: run sync_upstream.js` : 'in step with upstream');
        return changed.length ? 1 : 0;
    }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-sync-'));
    const report = { taken: [], merged: [], added: [], conflicts: [], binaryBoth: [], removedHere: [] };
    const known = new Set(files(base));
    changed.forEach((f) => {
        const mine = path.join(REPO, OURS, f);
        const b = blob(base, f), t = blob(theirs, f);
        const o = fs.existsSync(mine) ? fs.readFileSync(mine) : null;
        if (t === null) {
            // upstream removed it: removed here too, unless SCOC changed it
            if (o && b && o.equals(b)) {
                fs.unlinkSync(mine);
                report.taken.push(f + ' (removed)');
            } else if (o) {
                report.conflicts.push(f + ': removed upstream, changed here (kept)');
            }
            return;
        }
        if (o === null) {
            if (b === null || !known.has(f)) {
                fs.mkdirSync(path.dirname(mine), { recursive: true });
                fs.writeFileSync(mine, t);
                report.added.push(f);
            } else {
                report.removedHere.push(f);
            }
            return;
        }
        if (b !== null && o.equals(b)) {
            fs.writeFileSync(mine, t);
            report.taken.push(f);
            return;
        }
        if (o.equals(t)) {
            return;
        }
        if (b === null || binary(o) || binary(t) || binary(b)) {
            report.binaryBoth.push(f);
            return;
        }
        if (/\.json$/.test(f)) {
            let parsed = null;
            try {
                parsed = [JSON.parse(b), JSON.parse(o), JSON.parse(t)];
            } catch (e) { /* not JSON on every side: merged as text */ }
            if (parsed) {
                const conflicts = [];
                const v = mergeJson(parsed[0], parsed[1], parsed[2], '', conflicts);
                fs.writeFileSync(mine, writeJsonLike(o.toString(), v));
                if (conflicts.length) {
                    report.conflicts.push(`${f}: ours kept at ${conflicts.join(', ')}`);
                } else {
                    report.merged.push(f);
                }
                return;
            }
        }
        const bf = path.join(tmp, 'base'), tf = path.join(tmp, 'theirs');
        fs.writeFileSync(bf, b);
        fs.writeFileSync(tf, t);
        const r = cp.spawnSync('git', ['merge-file', '-L', 'SCOC Store', '-L', 'base', '-L', 'upstream', mine, bf, tf], { cwd: REPO });
        if (r.status === 0) {
            report.merged.push(f);
        } else if (r.status > 0) {
            report.conflicts.push(`${f}: ${r.status} conflict${r.status > 1 ? 's' : ''}`);
        } else {
            throw new Error(`git merge-file ${f}: ${r.stderr}`);
        }
    });
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.writeFileSync(STATE, JSON.stringify({ commit: theirs, store: JSON.parse(blob(theirs, 'package/package.json')).version }, null, 2) + '\n');
    const show = (title, list) => list.length && console.log(`${title} (${list.length}):\n  ${list.join('\n  ')}`);
    show('upstream\'s, unchanged here', report.taken);
    show('merged', report.merged);
    show('new upstream', report.added);
    show('removed here, changed upstream (left out)', report.removedHere);
    show('binary, changed on both sides (ours kept)', report.binaryBoth);
    show('CONFLICTS', report.conflicts);
    console.log(`upstream.json: ${theirs.slice(0, 7)}`);
    return report.conflicts.length ? 1 : 0;
}

if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
}
module.exports = { main, mergeJson };
