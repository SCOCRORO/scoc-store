'use strict';
/**
 * SCOC Store trust: the updater installs only from catalogs signed under the SCOC root keys. This module
 * signs them (release/sign.js) and verifies them for the release tooling; the updater verifies them in
 * go/signing.go, against catalogs this module signed (go/testdata/signing/make.js).
 *
 * Keys and roles (after TUF):
 *   root     offline keys (hardware tokens), the only ones the updater ships: keys/<keyId>.pem. They sign
 *            nothing but delegations; root_threshold of them must sign each one (1 now; 2 of 3 later,
 *            with no format change)
 *   catalog  an online key a delegation names: it signs the catalog, which expires within days and is
 *            signed again before then, so a car that is fed an old catalog finds out it is stale
 *
 * A signed catalog is a catalog.json (release/README.md) with:
 *   "issued":     ISO time it was signed. A source's catalog older than the last one accepted from it is
 *                 refused (nobody can serve an older, recalled catalog again)
 *   "expires":    ISO time after which it is refused (clock_grace_s later: the unit's clock can lag)
 *   "delegation": { "keyId", "publicKey" (PEM), "serial", "expires", "signatures": [root signatures] }
 *                 the catalog key, vouched for by the root keys. A delegation with a lower serial than one
 *                 already accepted is refused: a newer delegation retires a stolen catalog key
 *   "signatures": [{ "alg": "ES256", "keyId", "value" (base64 DER) }] by the delegated key
 *   "revoked":    [{ "id", "version", "reason" }] recalled versions (optional). Kept once accepted, for
 *                 every source: a recalled version is listed by none, also from a stick holding an older,
 *                 still validly signed copy of the catalog. A recall is fixed forward: the catalog lists a
 *                 newer version (the deploy tool refuses a lower one)
 *
 * Without a delegation, root_threshold root keys may sign the catalog itself (for a first release, or
 * when the online key is out of service). Every signature is ECDSA P-256 with SHA-256 (Node 8 on the
 * head unit has no Ed25519) over the object without its "signatures", as JSON.stringify writes it.
 * Every artifact the catalog lists is checked against its size and sha256 when downloaded, so the
 * signatures cover the packages too.
 *
 * Policy (updater.conf):
 *   trust_keys      folder of root public keys, <keyId>.pem (relative: to updater.conf)
 *   require_signed  all | off   (all: every source, USB too; a source without a signed catalog.json lists
 *                   nothing and says why)
 *   root_threshold  how many distinct root keys must sign (default 1)
 *   clock_grace_s   how long after "expires" a catalog or delegation is still taken (default 3 days)
 *   trust_state     file keeping each source's last accepted "issued", the highest delegation serial and
 *                   the recalled versions
 *
 * The only I/O is reading the keys and the state file.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ALG = 'ES256';
const KEY_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const DAY_S = 86400;

/* The bytes a signature covers: the object without its signatures, as JSON.stringify writes it. */
function payloadOf(obj) {
    const c = Object.assign({}, obj);
    delete c.signatures;
    return JSON.stringify(c);
}

function checks(obj, keyId, pem) {
    const sig = (Array.isArray(obj.signatures) ? obj.signatures : []).find((s) => s && s.keyId === keyId && s.alg === ALG && typeof s.value === 'string');
    if (!sig) {
        return false;
    }
    try {
        return crypto.createVerify('SHA256').update(payloadOf(obj)).verify(pem, sig.value, 'base64');
    } catch (e) {
        return false;
    }
}

/* The distinct keys of `keys` ({ keyId: pem }) whose signature on obj holds. */
function validSigners(obj, keys) {
    return Object.keys(keys).filter((id) => checks(obj, id, keys[id]));
}

/* Adds a signature by keyId to obj (a catalog or a delegation); returns the copy. */
function addSignature(obj, privatePem, keyId) {
    if (!KEY_ID.test(keyId)) {
        throw new Error('bad key id ' + keyId);
    }
    const others = (Array.isArray(obj.signatures) ? obj.signatures : []).filter((s) => s.keyId !== keyId);
    const value = crypto.createSign('SHA256').update(payloadOf(obj)).sign(privatePem, 'base64');
    return Object.assign({}, obj, { signatures: others.concat([{ alg: ALG, keyId, value }]) });
}

/* A delegation of the catalog role to a key, unsigned (root keys sign it with addSignature). */
function delegation(keyId, publicPem, serial, expires) {
    if (!KEY_ID.test(keyId) || !/-----BEGIN PUBLIC KEY-----/.test(publicPem) || !(serial >= 1) || Math.floor(serial) !== serial || isNaN(Date.parse(expires))) {
        throw new Error('a delegation needs a key id, a PEM public key, a whole serial from 1 and an expiry time');
    }
    return { keyId, publicKey: publicPem, serial, expires };
}

/* Signs a catalog: issued now (or o.issued), expires o.days later (default 7), carrying o.delegation. */
function signCatalog(catalog, privatePem, keyId, o) {
    o = o || {};
    const issued = o.issued || new Date().toISOString();
    const expires = o.expires || new Date(Date.parse(issued) + (o.days || 7) * DAY_S * 1000).toISOString();
    const c = Object.assign({}, catalog, { issued, expires });
    delete c.signatures;
    if (o.delegation) {
        c.delegation = o.delegation;
    } else {
        delete c.delegation;
    }
    return addSignature(c, privatePem, keyId);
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

const fail = (reason) => ({ ok: false, reason, keyId: null, serial: null });

/*
 * Whether a catalog holds under the root keys at time now (ms): { ok, reason, keyId, serial }.
 * o: { threshold (1), graceS (3 days), minSerial (0) }.
 */
function verify(catalog, rootKeys, now, o) {
    o = o || {};
    const threshold = Math.max(1, o.threshold || 1);
    const graceMs = (o.graceS === undefined ? 3 * DAY_S : o.graceS) * 1000;
    if (!catalog || !Array.isArray(catalog.signatures) || !catalog.signatures.length) {
        return fail('the catalog is not signed');
    }
    if (typeof catalog.issued !== 'string' || isNaN(Date.parse(catalog.issued)) || typeof catalog.expires !== 'string' || isNaN(Date.parse(catalog.expires))) {
        return fail('the signed catalog has no issued or expiry time');
    }
    const d = catalog.delegation;
    let serial = null, keyId;
    if (d) {
        if (typeof d !== 'object' || !KEY_ID.test(d.keyId || '') || typeof d.publicKey !== 'string' || !(d.serial >= 1) || isNaN(Date.parse(d.expires))) {
            return fail('the catalog\'s delegation is malformed');
        }
        const roots = validSigners(d, rootKeys);
        if (roots.length < threshold) {
            return fail(`the catalog key ${d.keyId} is vouched for by ${roots.length} of the ${threshold} root keys needed`);
        }
        if (now > Date.parse(d.expires) + graceMs) {
            return fail(`the catalog key ${d.keyId} expired ${d.expires}`);
        }
        if (d.serial < (o.minSerial || 0)) {
            return fail(`the catalog key ${d.keyId} (serial ${d.serial}) was replaced by serial ${o.minSerial}`);
        }
        if (!checks(catalog, d.keyId, d.publicKey)) {
            return fail(`the catalog signature by ${d.keyId} does not match its content`);
        }
        serial = d.serial;
        keyId = d.keyId;
    } else {
        const roots = validSigners(catalog, rootKeys);
        if (roots.length < threshold) {
            const known = catalog.signatures.some((s) => s && rootKeys[s.keyId]);
            return fail(known ? `the catalog signature does not match its content, or fewer than ${threshold} root keys signed it`
                : `the catalog is signed with an unknown key (${catalog.signatures.map((s) => s && s.keyId).join(', ')})`);
        }
        keyId = roots.join('+');
    }
    if (now > Date.parse(catalog.expires) + graceMs) {
        return fail(`the catalog expired ${catalog.expires}: the source serves a stale catalog`);
    }
    return { ok: true, reason: null, keyId, serial };
}

/* The trust policy from the updater's conf. */
function policy(conf, base) {
    const dir = conf.trust_keys ? path.resolve(base || path.join(__dirname, '..'), conf.trust_keys) : null;
    const required = String(conf.require_signed || 'off').trim() === 'all';
    const threshold = Math.max(1, parseInt(conf.root_threshold, 10) || 1);
    const graceS = conf.clock_grace_s !== undefined && conf.clock_grace_s !== '' ? Math.max(0, Number(conf.clock_grace_s) || 0) : 3 * DAY_S;
    const stateFile = conf.trust_state || (conf.state_dir ? path.join(conf.state_dir, 'trust.json') : null);
    let state = null;
    try {
        state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    } catch (e) { /* none yet */ }
    if (!state || !state.sources || typeof state.sources !== 'object') {
        state = { sources: {}, serial: 0 };
    }
    if (!state.revoked || typeof state.revoked !== 'object') {
        state.revoked = {};
    }
    const save = () => {
        if (!stateFile) {
            return;
        }
        try {
            const tmp = stateFile + '.tmp';
            fs.writeFileSync(tmp, JSON.stringify(state, null, 1) + '\n', { mode: 0o600 });
            fs.renameSync(tmp, stateFile);
        } catch (e) { /* kept in memory; written at the next accept */ }
    };
    return {
        required, threshold, graceS,
        keys: dir ? loadKeys(dir) : {},
        keyDir: dir,
        now: () => Date.now(),
        minSerial: () => state.serial || 0,
        /* the reason id@version was recalled, else null */
        recalled: (id, version) => state.revoked[`${id}@${version}`] || null,
        recall(list) {
            let added = false;
            list.forEach((r) => {
                const k = `${r.id}@${r.version}`;
                if (!state.revoked[k]) {
                    state.revoked[k] = r.reason;
                    added = true;
                }
            });
            if (added) {
                save();
            }
        },
        lastIssued: (sourceId) => (state.sources[sourceId] && state.sources[sourceId].issued) || null,
        accept(sourceId, issued, keyId, serial) {
            state.sources[sourceId] = { issued, keyId };
            if (serial && serial > (state.serial || 0)) {
                state.serial = serial;
            }
            save();
        }
    };
}

/* A catalog's "revoked" list, checked: [{ id, version, reason }]; throws when malformed. */
function revokedOf(catalog) {
    const list = catalog.revoked === undefined ? [] : catalog.revoked;
    if (!Array.isArray(list) || list.some((r) => !r || typeof r.id !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(r.version || '') ||
        (r.reason !== undefined && typeof r.reason !== 'string'))) {
        throw new Error('refused: the catalog\'s revoked list is malformed');
    }
    return list.map((r) => ({ id: r.id, version: r.version, reason: (r.reason || 'recalled').slice(0, 200) }));
}

/* The listing without the versions recalled so far ({ id, version, reason } in `recalled`). */
function withoutRecalled(cat, pol) {
    const recalled = [];
    const components = (cat.components || []).filter((c) => {
        const why = pol.recalled(c.id, c.version);
        if (why) {
            recalled.push({ id: c.id, version: c.version, reason: why });
        }
        return !why;
    });
    return recalled.length ? Object.assign({}, cat, { components, recalled }) : cat;
}

/* Checks one listing a source's reader gave (the result of reader.catalog()); throws why it is refused. */
function check(cat, sourceId, pol) {
    if (!pol.required) {
        return cat;
    }
    if (!cat || cat.mode !== 'catalog') {
        throw new Error('SCOC Store installs only from signed catalogs: this source has no catalog.json');
    }
    if (!cat.signed) {
        throw new Error('refused: the catalog is not signed');
    }
    const c = cat.signed.catalog;
    const v = verify(c, pol.keys, pol.now(), { threshold: pol.threshold, graceS: pol.graceS, minSerial: pol.minSerial() });
    if (!v.ok) {
        throw new Error('refused: ' + v.reason);
    }
    const last = pol.lastIssued(sourceId);
    if (last && Date.parse(c.issued) < Date.parse(last)) {
        throw new Error(`refused: the catalog was issued ${c.issued}, before the one already accepted (${last})`);
    }
    const revoked = revokedOf(c);
    pol.accept(sourceId, c.issued, v.keyId, v.serial);
    pol.recall(revoked);
    return withoutRecalled(cat, pol);
}

/* A source reader whose catalog() lists only what the policy accepts; everything else passes through.
 * (The updater checks in checkSource, where every reader's listing passes; this is for other callers.) */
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

module.exports = { ALG, payloadOf, addSignature, delegation, signCatalog, validSigners, loadKeys, verify, policy, check, guard, revokedOf };
