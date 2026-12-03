#!/usr/bin/env node
'use strict';
/**
 * SCOC Store signing (native/mgu-updater/js/signing.js checks it on the head unit).
 *
 *   node release/sign.js keygen <keyId> <folder>     a new ECDSA P-256 key pair: <folder>/<keyId>.key
 *                                                     (private, 0600: keep it offline) and <keyId>.pem
 *                                                     (public: copy it to native/mgu-updater/keys/)
 *   node release/sign.js sign <catalog.json> --key <file.key> --key-id <keyId> [--out <file>]
 *                                                     signs a catalog (in place without --out)
 *   node release/sign.js verify <catalog.json> [--keys <folder>]   checks it (default: the updater's keys)
 *
 * The key id is the public key's file name on the unit, so a new key can be added next to the old one in
 * an updater release before catalogs are signed with it.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const signing = require('../native/mgu-updater/js/signing');

function arg(argv, name) {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : null;
}

function main(argv) {
    const cmd = argv[0];
    if (cmd === 'keygen') {
        const [id, dir] = [argv[1], argv[2]];
        if (!id || !dir) throw new Error('usage: sign.js keygen <keyId> <folder>');
        const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1',
            publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
        fs.mkdirSync(dir, { recursive: true });
        const priv = path.join(dir, id + '.key');
        if (fs.existsSync(priv)) throw new Error(priv + ' exists: not overwritten');
        fs.writeFileSync(priv, privateKey, { mode: 0o600 });
        fs.writeFileSync(path.join(dir, id + '.pem'), publicKey);
        console.log(`${id}: private key ${priv} (keep it offline), public key ${path.join(dir, id + '.pem')}`);
        return 0;
    }
    if (cmd === 'sign') {
        const file = argv[1], key = arg(argv, '--key'), id = arg(argv, '--key-id');
        if (!file || !key || !id) throw new Error('usage: sign.js sign <catalog.json> --key <file.key> --key-id <keyId> [--out <file>]');
        const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
        delete catalog.issued;
        const signed = signing.sign(catalog, fs.readFileSync(key, 'utf8'), id);
        fs.writeFileSync(arg(argv, '--out') || file, JSON.stringify(signed, null, 2) + '\n');
        console.log(`signed ${file} with ${id}, issued ${signed.issued}`);
        return 0;
    }
    if (cmd === 'verify') {
        const file = argv[1];
        const keys = signing.loadKeys(arg(argv, '--keys') || path.join(__dirname, '..', 'native', 'mgu-updater', 'keys'));
        const v = signing.verify(JSON.parse(fs.readFileSync(file, 'utf8')), keys);
        console.log(v.ok ? `ok: signed with ${v.keyId}` : `NOT OK: ${v.reason}`);
        return v.ok ? 0 : 1;
    }
    console.error('usage: sign.js keygen | sign | verify (see the top of this file)');
    return 2;
}

if (require.main === module) {
    try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
module.exports = { main };
