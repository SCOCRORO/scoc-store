'use strict';
/**
 * Writes the signed catalogs signing_test.go verifies, signed by js/signing.js (what release/sign.js
 * uses) with the test-only keys of test/fixtures/signing: what the release tooling signs is what the
 * updater accepts.
 *   node go/testdata/signing/make.js
 */
const fs = require('fs');
const path = require('path');
const signing = require('../../../js/signing');

const FIX = path.join(__dirname, '..', '..', '..', 'test', 'fixtures', 'signing');
const key = (p) => fs.readFileSync(path.join(FIX, p), 'utf8');
const ROOT = key('test-key.key'), ROOT2 = key('root2/root-2.key'), CAT = key('online/catalog-key.key');
const OTHER = key('other/other-key.key');
const ISSUED = '2026-12-03T10:00:00.000Z';
const comp = (id, version) => ({ id, kind: 'app', version, title: 'SCOC Garage',
    artifact: { name: `${id}@${version}.tgz`, size: 1000, sha256: 'a'.repeat(64) } });
// text JSON.stringify writes in its own way: non-ASCII, escapes, U+2028, a fraction, a large number
const catalog = (comps) => ({ schema: 2, note: 'Șofer "SCOC"   é \\ / \u0007', ratio: 0.1, big: 1e21, components: comps });
const delegation = (serial, roots) => roots.reduce((d, [pem, id]) => signing.addSignature(d, pem, id),
    signing.delegation('catalog-key', key('online/catalog-key.pem'), serial, '2027-03-01T00:00:00.000Z'));
const out = {
    'direct.json': signing.signCatalog(catalog([comp('scoc_garage', '0.8.1')]), ROOT, 'test-key', { issued: ISSUED }),
    'stranger.json': signing.signCatalog(catalog([comp('scoc_garage', '1.0.0')]), OTHER, 'other-key', { issued: ISSUED }),
    'stranger-as-root.json': signing.signCatalog(catalog([comp('scoc_garage', '1.0.0')]), OTHER, 'test-key', { issued: ISSUED }),
    'delegated.json': signing.signCatalog(catalog([comp('scoc_garage', '1.0.0')]), CAT, 'catalog-key', { issued: ISSUED, delegation: delegation(2, [[ROOT, 'test-key']]) }),
    'delegated-serial1.json': signing.signCatalog(catalog([comp('scoc_garage', '1.0.0')]), CAT, 'catalog-key',
        { issued: '2026-12-04T10:00:00.000Z', delegation: delegation(1, [[ROOT, 'test-key']]) }),
    'delegated-two-roots.json': signing.signCatalog(catalog([comp('scoc_garage', '1.0.0')]), CAT, 'catalog-key',
        { issued: ISSUED, delegation: delegation(2, [[ROOT, 'test-key'], [ROOT2, 'root-2']]) }),
    // test-key signs as test-key and again as test-key-copy: one key, two names
    'delegated-same-key-twice.json': signing.signCatalog(catalog([comp('scoc_garage', '1.0.0')]), CAT, 'catalog-key',
        { issued: ISSUED, delegation: delegation(2, [[ROOT, 'test-key'], [ROOT, 'test-key-copy']]) }),
    'delegated-older.json': signing.signCatalog(catalog([comp('scoc_garage', '0.9.0')]), CAT, 'catalog-key',
        { issued: '2026-12-02T10:00:00.000Z', delegation: delegation(2, [[ROOT, 'test-key']]) }),
    'revoked.json': signing.signCatalog(Object.assign(catalog([comp('scoc_garage', '1.0.0'), comp('scoc_other', '1.0.0')]),
        { revoked: [{ id: 'scoc_garage', version: '1.0.0', reason: 'drains the DME link' }] }), CAT, 'catalog-key',
        { issued: '2026-12-05T10:00:00.000Z', delegation: delegation(2, [[ROOT, 'test-key']]) })
};
Object.keys(out).forEach((n) => fs.writeFileSync(path.join(__dirname, n), JSON.stringify(out[n], null, 2) + '\n'));
