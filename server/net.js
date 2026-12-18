'use strict';
/**
 * The check server's network, for the updater's source readers (native/mgu-updater/js/sources.js `net`):
 * the same calls the unit's fetcher answers, made with this Node's fetch.
 *
 *   get(url, headers, name, maxBytes, onProgress, keep, opts)    the body as a Buffer
 *   getAll(files, headers, opts, onProgress, keep)               several, in files' order
 *   cached(url, headers, name, maxBytes, opts)                   get, asked again with If-None-Match
 *
 * A body comes decoded (fetch takes the gzip off), so no content-encoding is handed on. A redirect to
 * another host drops Authorization and MGU-Codes, as the unit's fetcher does: a token goes to the host it
 * was meant for alone. A failure carries .status and, for GitHub's rate limit, .rateLimited.
 * opts.http: plain http too (tests); else https only.
 */
const MAX_REDIRECTS = 5;
const PRIVATE = ['authorization', 'mgu-codes'];

function fail(message, extra) {
    return Object.assign(new Error(message), extra || {});
}

async function readBounded(res, name, maxBytes, onProgress) {
    const total = Number(res.headers.get('content-length')) || null;
    const chunks = [];
    let n = 0;
    for await (const chunk of res.body) {
        n += chunk.length;
        if (maxBytes && n > maxBytes) {
            throw fail(`${name}: more than ${maxBytes} bytes`, { tooBig: true });
        }
        chunks.push(chunk);
        if (onProgress) {
            onProgress(n, total);
        }
    }
    return Buffer.concat(chunks, n);
}

class Net {
    constructor(o) {
        this.http = !!(o && o.http);
        this.etags = new Map();
    }

    async request(url, headers, name, maxBytes, onProgress, keep) {
        let h = Object.assign({}, headers);
        for (let hops = 0; ; hops++) {
            const u = new URL(url);
            if (u.protocol !== 'https:' && !(this.http && u.protocol === 'http:')) {
                throw fail(`${name}: ${u.protocol} is not https`);
            }
            const res = await fetch(url, { headers: h, redirect: 'manual' });
            if (res.status >= 300 && res.status < 400 && res.status !== 304 && res.headers.get('location')) {
                if (hops >= MAX_REDIRECTS) {
                    throw fail(`${name}: too many redirects`);
                }
                const next = new URL(res.headers.get('location'), url);
                if (next.host !== u.host) {
                    h = Object.fromEntries(Object.entries(h).filter(([k]) => PRIVATE.indexOf(k.toLowerCase()) < 0));
                }
                url = next.toString();
                continue;
            }
            const kept = {};
            (keep || []).filter((k) => k !== 'content-encoding').forEach((k) => {
                if (res.headers.get(k) !== null) {
                    kept[k] = res.headers.get(k);
                }
            });
            if (res.status === 304) {
                return Object.assign(Buffer.alloc(0), { headers: kept, notModified: true });
            }
            if (!res.ok) {
                const limited = res.status === 429 || (res.status === 403 &&
                    (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.get('retry-after') !== null));
                throw fail(`${name}: HTTP ${res.status}`, Object.assign({ status: res.status }, limited ? { rateLimited: true } : {}));
            }
            const body = await readBounded(res, name, maxBytes, onProgress);
            return Object.assign(body, { headers: kept });
        }
    }

    get(url, headers, name, maxBytes, onProgress, keep) {
        return this.request(url, headers, name, maxBytes, onProgress, keep);
    }

    async getAll(files, headers, opts, onProgress, keep) {
        const out = new Array(files.length);
        const parallel = Math.max(1, (opts && opts.parallel) || 4);
        let next = 0;
        const worker = async () => {
            while (next < files.length) {
                const k = next++;
                const f = files[k];
                out[k] = await this.request(f.url, headers, f.name, f.maxBytes, onProgress ? (b, t) => onProgress(k, b, t) : null, keep);
            }
        };
        await Promise.all(Array.from({ length: Math.min(parallel, files.length) }, worker));
        return out;
    }

    async cached(url, headers, name, maxBytes) {
        const have = this.etags.get(url);
        const ask = have ? Object.assign({}, headers, { 'If-None-Match': have.etag }) : headers;
        const b = await this.request(url, ask, name, maxBytes, null, ['etag']);
        if (b.notModified) {
            if (!have) {
                throw fail(`${name}: 304 with nothing kept`);
            }
            return have.body;
        }
        if (b.headers.etag) {
            this.etags.set(url, { etag: b.headers.etag, body: b });
        }
        return b;
    }
}

module.exports = { Net };
