'use strict';
/**
 * SCOC Store trust: the updater installs only from catalogs signed with a SCOC key.
 *
 * A signed catalog is a catalog.json (release/README.md) with two more fields:
 *
 *   "issued":    ISO time it was signed; a source's catalog older than the last one accepted from it is
 *                refused (nobody can serve an older, recalled catalog again)
 *   "signature": { "alg": "ES256", "keyId": "<name>", "value": "<base64 DER>" }
 *
 * The signature is ECDSA P-256 with SHA-256 (Node 8 on the head unit has no Ed25519) over the catalog's
 * JSON without its "signature" field, as JSON.stringify writes it. Every artifact the catalog lists is
 * still checked against its size and sha256 when downloaded, so the signature covers the packages too.
 *
 * Policy (updater.conf):
 *   trust_keys      folder of public keys, <keyId>.pem (relative: to the updater's folder)
 *   require_signed  all | off   (all: every source, USB too; a source without a signed catalog.json lists
 *                   nothing and says why)
 *   trust_state     file keeping each source's last accepted "issued"
 *
 * Node 8; the only I/O is reading the keys and the state file.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ALG = 'ES256';
const KEY_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;

/* The bytes a signature covers: the catalog without its signature, as JSON.stringify writes it. */
function payloadOf(catalog) {
    const c = Object.assign({}, catalog);
    delete c.signature;
    return JSON.stringify(c);
}

/* The public keys in a folder: { keyId: pem }, keyId being the file name without .pem. */
function loadKeys(dir) {
    const keys = {};
    let names = [];
    try {
        names = fs.readdirSync(dir);
    } catch (e) {
        return keys;
    }
    names.forEach((n) => {
        const id = n.replace(/\.pem$/, '');
        if (id === n || !KEY_ID.test(id)) {
            return;
        }
        const pem = fs.readFileSync(path.join(dir, n), 'utf8');
        if (/-----BEGIN PUBLIC KEY-----/.test(pem)) {
            keys[id] = pem;
        }
    });
    return keys;
}

/* Signs a catalog object (the publisher's side): a copy with "issued" (when not set) and "signature". */
function sign(catalog, privatePem, keyId, issued) {
    if (!KEY_ID.test(keyId)) {
        throw new Error('bad key id ' + keyId);
    }
    const c = Object.assign({}, catalog, { issued: issued || catalog.issued || new Date().toISOString() });
    delete c.signature;
    const value = crypto.createSign('SHA256').update(payloadOf(c)).sign(privatePem, 'base64');
    return Object.assign(c, { signature: { alg: ALG, keyId, value } });
}

/* Whether a catalog object carries a valid signature by one of the keys: { ok, keyId, reason }. */
function verify(catalog, keys) {
    const s = catalog && catalog.signature;
    if (!s || typeof s !== 'object') {
        return { ok: false, keyId: null, reason: 'the catalog is not signed' };
    }
    if (s.alg !== ALG || typeof s.value !== 'string' || typeof s.keyId !== 'string') {
        return { ok: false, keyId: null, reason: 'the catalog signature is malformed' };
    }
    const pem = keys[s.keyId];
    if (!pem) {
        return { ok: false, keyId: s.keyId, reason: `the catalog is signed with an unknown key (${s.keyId})` };
    }
    let ok = false;
    try {
        ok = crypto.createVerify('SHA256').update(payloadOf(catalog)).verify(pem, s.value, 'base64');
    } catch (e) {
        ok = false;
    }
    if (!ok) {
        return { ok: false, keyId: s.keyId, reason: 'the catalog signature does not match its content' };
    }
    if (typeof catalog.issued !== 'string' || isNaN(Date.parse(catalog.issued))) {
        return { ok: false, keyId: s.keyId, reason: 'the signed catalog has no issued time' };
    }
    return { ok: true, keyId: s.keyId, reason: null };
}

/* The trust policy from the updater's conf. */
function policy(conf, base) {
    const dir = conf.trust_keys ? path.resolve(base || path.join(__dirname, '..'), conf.trust_keys) : null;
    const required = String(conf.require_signed || 'off').trim() === 'all';
    const stateFile = conf.trust_state || (conf.state_dir ? path.join(conf.state_dir, 'trust.json') : null);
    let state = {};
    try {
        state = JSON.parse(fs.readFileSync(stateFile, 'utf8')) || {};
    } catch (e) { /* none yet */ }
    return {
        required,
        keys: dir ? loadKeys(dir) : {},
        keyDir: dir,
        lastIssued: (sourceId) => (state[sourceId] && state[sourceId].issued) || null,
        accept(sourceId, issued, keyId) {
            state[sourceId] = { issued, keyId };
            if (!stateFile) {
                return;
            }
            try {
                const tmp = stateFile + '.tmp';
                fs.writeFileSync(tmp, JSON.stringify(state, null, 1) + '\n', { mode: 0o600 });
                fs.renameSync(tmp, stateFile);
            } catch (e) { /* kept in memory; written at the next accept */ }
        }
    };
}

/* Checks one listing a source's reader gave (the result of reader.catalog()); throws why it is refused. */
function check(cat, sourceId, pol) {
    if (!pol.required) {
        return cat;
    }
    if (cat && cat.signed === undefined && cat.memoKey) {
        // the updater's own copy of a listing it read and accepted before (same catalog, same updater)
        return cat;
    }
    if (!cat || cat.mode !== 'catalog') {
        throw new Error('SCOC Store installs only from signed catalogs: this source has no catalog.json');
    }
    if (!cat.signed) {
        throw new Error('refused: the catalog is not signed');
    }
    const v = verify(cat.signed.catalog, pol.keys);
    if (!v.ok) {
        throw new Error('refused: ' + v.reason);
    }
    const last = pol.lastIssued(sourceId);
    if (last && Date.parse(cat.signed.catalog.issued) < Date.parse(last)) {
        throw new Error(`refused: the catalog was issued ${cat.signed.catalog.issued}, before the one already accepted (${last})`);
    }
    pol.accept(sourceId, cat.signed.catalog.issued, v.keyId);
    return cat;
}

/* A source reader whose catalog() lists only what the policy accepts; everything else passes through. */
function guard(reader, def, pol) {
    if (!pol.required) {
        return reader;
    }
    const g = Object.create(reader);
    g.catalog = function () {
        return Promise.resolve(reader.catalog.apply(g, arguments)).then((cat) => check(cat, def.id, pol));
    };
    return g;
}

module.exports = { ALG, payloadOf, loadKeys, sign, verify, policy, check, guard };
