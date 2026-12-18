#!/usr/bin/env node
'use strict';
/**
 * SCOC Store signing, with native/mgu-updater/js/signing.js; the updater checks it on the head unit
 * (native/mgu-updater/go/signing.go).
 *
 *   node release/sign.js keygen <keyId> <folder>
 *       a new ECDSA P-256 key pair: <folder>/<keyId>.key (private, 0600) and <keyId>.pem (public).
 *       Root keys: offline (better: on a hardware token); their .pem goes to native/mgu-updater/keys/.
 *
 *   node release/sign.js delegate <catalogKeyId> <catalogKey.pem> --serial N [--days 90] --out <delegation.json>
 *       a delegation of the catalog role to an online key, unsigned
 *   node release/sign.js root-sign <delegation.json> --key <root.key> --key-id <rootKeyId>
 *       adds a root key's signature to it (once per root key, up to root_threshold)
 *
 *   node release/sign.js sign <catalog.json> --key <file.key> --key-id <keyId> [--delegation <delegation.json>] [--days 7] [--out <file>]
 *       signs a catalog: issued now, expires --days later; with a delegation, by its catalog key,
 *       without one, by a root key (in place without --out). Written only when it verifies as the
 *       updater would (--keys, --threshold as for verify)
 *
 *   node release/sign.js revoke <catalog.json> <id@x.y.z> [reason]
 *       recalls a version: adds it to the catalog's "revoked" list and takes it out of its components
 *       (sign the catalog again afterwards). List the fixed, newer version before signing: the deploy
 *       tool refuses a lower one, so a recall is fixed forward
 *
 *   node release/sign.js verify <catalog.json> [--keys <folder>] [--threshold N]
 *       checks it as the updater would (default: the updater's keys and updater.conf root_threshold)
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const signing = require('../native/mgu-updater/js/signing');

const arg = (argv, name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n');
const need = (v, usage) => { if (!v) throw new Error('usage: sign.js ' + usage); return v; };
const UPDATER = path.join(__dirname, '..', 'native', 'mgu-updater');

/* The keys and threshold a catalog is checked against: --keys and --threshold, else the updater's. */
function trustOf(argv) {
    const conf = fs.readFileSync(path.join(UPDATER, 'updater.conf'), 'utf8');
    const m = /^\s*root_threshold\s*=\s*(\d+)\s*$/m.exec(conf);
    return { keys: signing.loadKeys(arg(argv, '--keys') || path.join(UPDATER, 'keys')),
        threshold: Number(arg(argv, '--threshold')) || (m ? Number(m[1]) : 1) };
}

function main(argv) {
    const cmd = argv[0];
    if (cmd === 'keygen') {
        const id = need(argv[1], 'keygen <keyId> <folder>'), dir = need(argv[2], 'keygen <keyId> <folder>');
        const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1',
            publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
        fs.mkdirSync(dir, { recursive: true });
        const priv = path.join(dir, id + '.key');
        if (fs.existsSync(priv)) throw new Error(priv + ' exists: not overwritten');
        fs.writeFileSync(priv, privateKey, { mode: 0o600 });
        fs.writeFileSync(path.join(dir, id + '.pem'), publicKey);
        console.log(`${id}: private key ${priv}, public key ${path.join(dir, id + '.pem')}`);
        return 0;
    }
    if (cmd === 'delegate') {
        const u = 'delegate <catalogKeyId> <catalogKey.pem> --serial N [--days 90] --out <delegation.json>';
        const id = need(argv[1], u), pem = fs.readFileSync(need(argv[2], u), 'utf8'), out = need(arg(argv, '--out'), u);
        const serial = Number(need(arg(argv, '--serial'), u));
        const expires = new Date(Date.now() + (Number(arg(argv, '--days')) || 90) * 86400000).toISOString();
        writeJson(out, signing.delegation(id, pem, serial, expires));
        console.log(`delegation of ${id}, serial ${serial}, expires ${expires}: ${out} (now root-sign it)`);
        return 0;
    }
    if (cmd === 'root-sign') {
        const u = 'root-sign <delegation.json> --key <root.key> --key-id <rootKeyId>';
        const file = need(argv[1], u);
        const d = signing.addSignature(readJson(file), fs.readFileSync(need(arg(argv, '--key'), u), 'utf8'), need(arg(argv, '--key-id'), u));
        writeJson(file, d);
        console.log(`${file}: signed by ${d.signatures.map((s) => s.keyId).join(', ')}`);
        return 0;
    }
    if (cmd === 'sign') {
        const u = 'sign <catalog.json> --key <file.key> --key-id <keyId> [--delegation <file>] [--days 7] [--out <file>]';
        const file = need(argv[1], u);
        const del = arg(argv, '--delegation') ? readJson(arg(argv, '--delegation')) : null;
        const signed = signing.signCatalog(readJson(file), fs.readFileSync(need(arg(argv, '--key'), u), 'utf8'), need(arg(argv, '--key-id'), u),
            { delegation: del, days: Number(arg(argv, '--days')) || 7 });
        // a catalog cars would refuse is not written: the source would list nothing until the next signing
        const t = trustOf(argv);
        const v = signing.verify(signed, t.keys, Date.now(), { threshold: t.threshold });
        if (!v.ok) {
            throw new Error(`not written: cars would refuse it: ${v.reason}`);
        }
        writeJson(arg(argv, '--out') || file, signed);
        console.log(`signed ${file}: issued ${signed.issued}, expires ${signed.expires}${del ? `, catalog key ${del.keyId} (serial ${del.serial})` : ', by a root key'}`);
        return 0;
    }
    if (cmd === 'revoke') {
        const u = 'revoke <catalog.json> <id@x.y.z> [reason]';
        const file = need(argv[1], u), m = /^([a-z0-9][a-z0-9_-]{0,63})@(\d+\.\d+\.\d+)$/.exec(need(argv[2], u));
        if (!m) throw new Error('usage: sign.js ' + u);
        const c = readJson(file);
        const revoked = (c.revoked || []).filter((x) => !(x.id === m[1] && x.version === m[2]));
        revoked.push({ id: m[1], version: m[2], reason: argv.slice(3).join(' ') || 'recalled' });
        const components = (c.components || []).filter((x) => !(x.id === m[1] && x.version === m[2]));
        delete c.signatures;
        writeJson(file, Object.assign(c, { components, revoked }));
        console.log(`${m[1]}@${m[2]} recalled in ${file}: sign it again`);
        return 0;
    }
    if (cmd === 'verify') {
        const file = need(argv[1], 'verify <catalog.json> [--keys <folder>] [--threshold N]');
        const t = trustOf(argv);
        const v = signing.verify(readJson(file), t.keys, Date.now(), { threshold: t.threshold });
        console.log(v.ok ? `ok: ${v.keyId}${v.serial ? ` (serial ${v.serial})` : ''}` : `NOT OK: ${v.reason}`);
        return v.ok ? 0 : 1;
    }
    console.error('usage: sign.js keygen | delegate | root-sign | sign | revoke | verify (see the top of this file)');
    return 2;
}

if (require.main === module) {
    try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
module.exports = { main };
