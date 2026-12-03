#!/usr/bin/env node
'use strict';
/**
 * A USB stick from which mgu-store installs scoc-updater (SCOC Store beside mgu-store, phase 2), and from
 * which mgu-store's Remove takes it away again (SCOC_STORE.md, "Testing on a car").
 *
 *   node release/scoc_stick.js <stick root> --keys <folder of root .pem> [--sign-key <root.key> --key-id <id>] [--version 1.0.0]
 *
 * Writes <stick>/mgu-repo/scoc/: scoc-updater@<version>.tgz and catalog.json listing it as a removable tool.
 * mgu-store reads the stick's mgu-repo/<name>/catalog.json as source usb:<label>/mgu-repo/scoc (it ignores
 * signatures). With --sign-key the catalog is signed too, so scoc-updater, which reads the same stick,
 * accepts it (and sees itself there as installed by mgu-store: not its own to change).
 */
const fs = require('fs');
const path = require('path');
const { build } = require('./scoc_beside');
const signing = require('../native/mgu-updater/js/signing');

/* The catalog listing the kit: url, where a GitHub release serves it (absent on a stick: beside catalog.json);
 * signed with signKey last, so the signature covers the url too. */
function catalogOf(k, o) {
    const artifact = { name: path.basename(k.file), size: k.size, sha256: k.sha256 };
    if (o.url) {
        artifact.url = o.url;
    }
    const cat = { schema: 2, components: [{
        id: k.component.id, kind: 'tool', version: k.component.version,
        title: 'SCOC Store (test)', description: 'SCOC Store beside mgu-store: installs only signed, checked apps, and changes nothing mgu-store installed. Remove takes it away.',
        requires: k.component.requires, uninstallable: true, artifact
    }] };
    return o.signKey ? signing.signCatalog(cat, fs.readFileSync(o.signKey, 'utf8'), o.keyId, { days: o.days || 30 }) : cat;
}

function stick(root, o) {
    const dir = path.join(root, 'mgu-repo', 'scoc');
    return build({ keys: o.keys, version: o.version || '1.0.0', out: dir }).then((k) => {
        const cat = catalogOf(k, o);
        fs.writeFileSync(path.join(dir, 'catalog.json'), JSON.stringify(cat, null, 2) + '\n');
        fs.writeFileSync(path.join(root, 'SCOC-TEST.txt'), [
            'SCOC Store, test on a car beside mgu-store',
            '',
            '1. Plug this stick into the car. In mgu-store (Store app, or its phone page) the source',
            '   usb:<label>/mgu-repo/scoc lists "SCOC Store (test)". Install it.',
            '2. It runs as scoc-updater.service. Its log: /tmp/scoc-updater.log (or journalctl -u scoc-updater).',
            '   Its status over SSH: node /var/opt/scoc-updater/current/updater.js status',
            '3. To take it away: Remove "SCOC Store (test)" in mgu-store. Nothing of it stays.',
            '',
            `scoc-updater ${k.component.version}  sha256 ${k.sha256}`,
            ''
        ].join('\n'));
        return { dir, catalog: cat, kit: k };
    });
}

module.exports = { stick, catalogOf };

if (require.main === module) {
    const argv = process.argv.slice(2);
    const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
    if (!argv[0] || argv[0][0] === '-') {
        console.error('usage: node release/scoc_stick.js <stick root> --keys <folder> [--sign-key <root.key> --key-id <id>] [--version x.y.z]');
        process.exit(2);
    }
    stick(argv[0], { keys: arg('--keys'), signKey: arg('--sign-key'), keyId: arg('--key-id'), version: arg('--version') || '1.0.0' }).then((r) => {
        console.log(`${r.dir}\n  ${path.basename(r.kit.file)}  sha256 ${r.kit.sha256}\n  catalog.json ${r.catalog.signatures ? 'signed (' + r.catalog.signatures[0].keyId + ')' : 'unsigned'}`);
    }, (e) => { console.error(e.message); process.exitCode = 2; });
}
