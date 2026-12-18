'use strict';
/* server/net.js against local servers: node server/test_net.js */
const http = require('http');
const { Net } = require('./net');

let failures = 0;
const ok = (name, cond, detail) => {
    console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || detail === undefined ? '' : '\n     ' + detail}`);
    if (!cond) failures++;
};
const seen = [];
const serve = (handler) => new Promise((resolve) => {
    const s = http.createServer((req, res) => { seen.push({ port: s.address().port, url: req.url, headers: req.headers }); handler(req, res); });
    s.listen(0, '127.0.0.1', () => resolve(s));
});
const at = (s, p) => `http://127.0.0.1:${s.address().port}${p}`;

(async () => {
    const other = await serve((req, res) => res.end('elsewhere'));
    const main = await serve((req, res) => {
        if (req.url === '/file') return res.end('0123456789');
        if (req.url === '/away') { res.writeHead(302, { location: at(other, '/x') }); return res.end(); }
        if (req.url === '/here') { res.writeHead(302, { location: '/file' }); return res.end(); }
        if (req.url === '/etag') {
            if (req.headers['if-none-match'] === '"v1"') { res.writeHead(304); return res.end(); }
            res.writeHead(200, { etag: '"v1"' });
            return res.end('tagged');
        }
        if (req.url === '/limited') { res.writeHead(403, { 'x-ratelimit-remaining': '0' }); return res.end(); }
        res.writeHead(404);
        res.end();
    });
    const net = new Net({ http: true });
    const secret = { Authorization: 'Bearer t', 'MGU-Codes': 'c' };

    ok('get: the body', (await net.get(at(main, '/file'), {}, 'file', 100)).toString() === '0123456789');
    const big = await net.get(at(main, '/file'), {}, 'file', 5).then(() => null, (e) => e);
    ok('get: past maxBytes fails', big && big.tooBig, big && big.message);
    const missing = await net.get(at(main, '/nope'), {}, 'nope', 100).then(() => null, (e) => e);
    ok('get: an HTTP error carries its status', missing && missing.status === 404);
    const limited = await net.get(at(main, '/limited'), {}, 'limited', 100).then(() => null, (e) => e);
    ok('get: GitHub\'s rate limit says so', limited && limited.status === 403 && limited.rateLimited === true);

    seen.length = 0;
    ok('redirect to another host: followed', (await net.get(at(main, '/away'), secret, 'away', 100)).toString() === 'elsewhere');
    const hop = seen.find((s) => s.port === other.address().port);
    ok('redirect to another host: no token, no codes', hop && !hop.headers.authorization && !hop.headers['mgu-codes'], JSON.stringify(hop && hop.headers));
    seen.length = 0;
    await net.get(at(main, '/here'), secret, 'here', 100);
    ok('redirect on the same host: the token goes on', seen[1] && seen[1].headers.authorization === 'Bearer t');

    const first = await net.cached(at(main, '/etag'), {}, 'etag', 100);
    seen.length = 0;
    const again = await net.cached(at(main, '/etag'), {}, 'etag', 100);
    ok('cached: asked again with If-None-Match, a 304 gives the kept body', first.toString() === 'tagged' && again.toString() === 'tagged' &&
        seen[0].headers['if-none-match'] === '"v1"');

    const all = await net.getAll([{ url: at(main, '/file'), name: 'a', maxBytes: 100 }, { url: at(other, '/y'), name: 'b', maxBytes: 100 }], {}, { parallel: 2 });
    ok('getAll: every body, in order', all.map(String).join() === '0123456789,elsewhere');

    const plain = await new Net().get(at(main, '/file'), {}, 'file', 100).then(() => null, (e) => e);
    ok('https only, unless told', plain && /not https/.test(plain.message));

    main.close();
    other.close();
    console.log(failures ? failures + ' failed' : 'all passed');
    process.exitCode = failures ? 1 : 0;
})();
