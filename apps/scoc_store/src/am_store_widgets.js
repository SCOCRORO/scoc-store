'use strict';
/*
 * The store's widgets for renderer screens: app icons, app grid, lists with pictures, chips, side
 * menu, buttons, on-screen keyboard, sheet. Every icon here is drawn by the renderer - kit_vicons.js vector
 * icons or pictures handed over via 'key:<name>'. Same signature as am_widgets.js: (cv, t, b, o).
 */
const { withAlpha, mix } = require('./kit_canvas.js');
const { vicon } = require('./kit_vicons.js');
const W = require('./am_widgets.js');
const { t: tr } = require('./i18n.js');

// SCOC Store: the dark store look's system colours (kit_themes.js)
const GREEN = '#30d158', BLUE = '#0a84ff', AMBER = '#ff9f0a', RED = '#ff453a';
const C = (t, c, d) => (c ? t[c] || c : d);
const mid = (cv, s, x, cy, size, c, opts) => cv.text(String(s), x, cy + size * 0.36, size, c, opts);
const lines = (s) => String(s || '').split('\n').map((l) => l.split(',').map((x) => x.trim())).filter((l) => l[0]);
const pair = (s, d) => { const p = String(s || '').split(',').map((x) => x.trim()).filter(Boolean); return p.length >= 2 ? p : d; };
const BADGE = { installed: [GREEN, 'check'], update: [BLUE, 'arrowDown'], queued: [AMBER, 'clock'] };

/**
 * App icon in the s x s square at (x, y): the picture a.icon names, else a gradient (a.colors) with the vector glyph
 * a.vicon, else the title's first letter. Apps: rounded square; system services (a.kind 'service' or a service kind):
 * round. a.badge: installed | update | queued; a.progress 0..1: a ring (downloading). bg: the colour behind the badge.
 */
function appIcon(cv, t, a, x, y, s, bg) {
    // SCOC Store: apps a squircle (corner 22.5 %), tools a disc; flat colour, lit softly from the top
    const cx = x + s / 2, cy = y + s / 2, round = a.kind && a.kind !== 'app', c = pair(a.colors, ['#48484a', '#2c2c2e']);
    const img = a.icon ? W.picture(a.icon) : null;
    if (img) cv.image(img, x, y, s, s, round ? s / 2 : s * 0.225);
    else {
        cv.card(x, y, s, s, round ? s / 2 : s * 0.225, [[0, c[0]], [1, c[1]]]);
        if (!round && a.glyphColor) {
            cv.card(x, y, s, s, s * 0.225, [[0, withAlpha(a.glyphColor, 0.20)], [0.65, withAlpha(a.glyphColor, 0.04)], [1, withAlpha('#000000', 0)]]);
            cv.strokeRoundRect(x + 0.5, y + 0.5, s - 1, s - 1, s * 0.225, 1, withAlpha(a.glyphColor, 0.38));
        } else if (!round) cv.strokeRoundRect(x + 0.5, y + 0.5, s - 1, s - 1, s * 0.225, 1, withAlpha('#ffffff', 0.18));
    }
    if (!img) {
        const g = s * (a.glyphColor ? 0.52 : 0.56);
        if (!(a.vicon && vicon(cv, a.vicon, cx - g / 2, cy - g / 2, g, a.glyphColor || '#ffffff'))) {
            const letter = String(a.letter || a.title || '?').trim()[0] || '?';
            cv.text(letter.toUpperCase(), cx, cy + s * 0.18, Math.round(s * 0.5), a.glyphColor || '#ffffff', { align: 'center', font: 'bold' });
        }
    }
    if (typeof a.progress === 'number' && a.progress >= 0 && !a.pillProgress) {
        const r0 = s / 2 + s * 0.06, r1 = s / 2 + s * 0.1;
        cv.arc(cx, cy, r0, r1, 0, 360, withAlpha('#ffffff', 0.15));
        if (a.progress > 0) cv.arc(cx, cy, r0, r1, 0, 360 * Math.min(1, a.progress), BLUE);
    }
    const bd = BADGE[a.badge];
    if (bd) {
        const br = s * 0.17, bx = x + s - br * 0.6, by = y + br * 0.6, gs = br * 1.3;
        cv.circle(bx, by, br + Math.max(2, s * 0.03), bg || t.bg);
        cv.circle(bx, by, br, bd[0]);
        vicon(cv, bd[1], bx - gs / 2, by - gs / 2, gs, '#ffffff');
    }
}

/** Pill with optional dot; returns its width. x = right edge when right. */
function chip(cv, text, x, y, h, c, dot, right) {
    const s = Math.round(h * 0.44), d = h * 0.16, w = cv.textWidth(text, s) + h * 0.9 + (dot ? d * 3 : 0), x0 = right ? x - w : x;
    // SCOC Store: a status (with a dot) is the dot and the word on the page; a fact is a tinted pill
    if (!dot) cv.roundRect(x0, y, w, h, h / 2, withAlpha(c, 0.18));
    let tx = x0 + h * 0.45;
    if (dot) { cv.circle(tx + d, y + h / 2, d, c); tx += d * 3; }
    cv.text(text, tx, y + h / 2 + s * 0.36, s, c, { font: 'bold' });
    return w;
}
const chipItems = (items) => (Array.isArray(items) ? items
    : String(items || '').split(';').map((s) => s.split('|').map((x) => x.trim())).filter((p) => p[0])
        .map((p) => ({ text: p[0], color: p[1], dot: p[2] === 'dot' })));

function chips(cv, t, b, o) {
    const items = chipItems(o.items), gap = b.h * 0.25;
    if (o.align === 'right') {
        let x = b.x + b.w;
        for (let i = items.length - 1; i >= 0; i--) x -= chip(cv, items[i].text, x, b.y, b.h, C(t, items[i].color, t.text), items[i].dot, true) + gap;
    } else {
        let x = b.x;
        for (const it of items) x += chip(cv, it.text, x, b.y, b.h, C(t, it.color, t.text), it.dot) + gap;
    }
}

function appIconEl(cv, t, b, o) {
    const s = Math.min(b.w, b.h);
    appIcon(cv, t, o, b.x + (b.w - s) / 2, b.y + (b.h - s) / 2, s);
}

// ---- app grid: tiles in rows, scrolled by the pixel (o.top: rows scrolled, fractional) -------------------------
const gridItems = (o) => (Array.isArray(o.items) ? o.items
    : lines(o.items).map((l, i) => ({ id: `item${i}`, title: l[0], sub: l[1] || '', vicon: l[2] || '', colors: l[3] ? `${l[3]},${l[4] || l[3]}` : '' })));
function gridView(b, o) {
    const cols = Math.max(1, o.cols | 0 || 5), th = o.tileH || 274, all = gridItems(o), rows = Math.ceil(all.length / cols);
    const shown = b.h / th, max = Math.max(0, rows - shown), top = Math.max(0, Math.min(max, +o.top || 0));
    return { cols, th, tw: b.w / cols, all, rows, shown, max, top, first: Math.floor(top), end: Math.min(rows, Math.ceil(top + shown)) };
}
// a source line too long for its tile keeps its repo name whole and shortens the owner
function fitSource(cv, s, w, size) {
    const i = s.lastIndexOf('/');
    if (i < 0 || cv.textWidth(s, size) <= w) return W.fit(cv, s, w, size);
    const repo = s.slice(i);
    return W.fit(cv, s.slice(0, i), Math.max(0, w - cv.textWidth(repo, size)), size) + repo;
}
// (the Store: o.iconK, o.titleSize, o.subSize size a smaller tile's icon and texts; the defaults are the design's.
// Tiles with a source line (item.src, dim, under the title) set the three lines closer and take the icon that
// leaves them, descenders included, above the tile's bottom 8 px, where the focus rings are drawn: store_frame.js.)
function appGrid(cv, t, b, o) {
    if (o.style === 'rows') return appRows(cv, t, b, o);
    const g = gridView(b, o), k = g.th / 274;
    const ts = o.titleSize || 40, ss = o.subSize || 30, rs = Math.round(ss * 0.9), top = 12 * k;
    const src = g.all.some((a) => a.src);
    // SCOC Store: the third line is the state pill (statePill), which needs more room than a line of text
    const gap = src ? [ts * 1.2, rs * 1.25, ss * 1.95] : [ts * 1.45, 0, ss * 2.1];
    const s = src ? Math.floor(Math.min(g.th * (o.iconK || 0.5), g.th - 8 - top - gap[0] - gap[1] - gap[2] - ss * 0.25))
        : Math.round(g.th * (o.iconK || 0.5));
    cv.clip(b.x, b.y, b.w, b.h);
    g.all.slice(g.first * g.cols, g.end * g.cols).forEach((a, i) => {
        const x = b.x + (i % g.cols) * g.tw, y = b.y + (g.first + Math.floor(i / g.cols) - g.top) * g.th;
        // the pill says the state: no badge or ring on the icon
        appIcon(cv, t, Object.assign({}, a, { badge: '', pillProgress: true }), x + (g.tw - s) / 2, y + top, s);
        const ny = y + top + s + gap[0], sy = ny + gap[1];
        cv.text(W.fit(cv, String(a.title || ''), g.tw - 16, ts, 'bold'), x + g.tw / 2, ny, ts, t.text, { align: 'center', font: 'bold' });
        if (a.src) cv.text(fitSource(cv, String(a.src), g.tw - 16, rs), x + g.tw / 2, sy, rs, t.dim, { align: 'center' });
        if (a.sub) statePill(cv, t, a, x + g.tw / 2, sy + gap[2] - ss * 1.45, ss * 1.35, g.tw - 16, ss);
    });
    cv.noclip();
    if (!g.all.length && o.empty) mid(cv, o.empty, b.x + b.w / 2, b.y + b.h / 2, 36, t.dim, { align: 'center' });
    if (g.max > 0 && o.bar !== false) { // scroll bar (o.bar false: none, store_frame.js's drag rows)
        const h = b.h * g.shown / g.rows, y = b.y + (b.h - h) * g.top / g.max;
        cv.roundRect(b.x + b.w - 6, y, 6, h, 3, withAlpha(t.text, 0.25));
    }
}

/**
 * SCOC Store: a tile's state as the store's pill button, centred on cx, top y, height h, at most maxW wide.
 * Available (the dim "version · size"): a grey pill, "Install" in blue. An update: a blue pill. Installed: a grey
 * pill, dim. Downloading: the pill fills with blue as it goes. Anything else (waiting, failed, restart pending):
 * a pill tinted with its colour.
 */
// (align 'right': cx is the pill's right edge; onColor: on a coloured card, a white pill)
function statePill(cv, t, a, cx, y, h, maxW, size, align, onColor) {
    const color = C(t, a.subColor, t.dim), avail = !a.badge && color === t.dim && !(a.progress >= 0);
    const text = avail ? tr("Install") : String(a.sub), font = 'bold';
    const ts = W.shrink(cv, text, maxW - h * 0.8, Math.round(size * 0.92), font, 0.7);
    const w = Math.min(maxW, Math.max(h * 3.2, cv.textWidth(W.fit(cv, text, maxW - h * 0.8, ts, font), ts, { font }) + h * 1.1));
    const x = align === 'right' ? cx - w : align === 'left' ? cx : cx - w / 2;
    cx = x + w / 2;
    let bg = onColor ? withAlpha('#ffffff', 0.22) : t.fill || '#2c2c2e', fg = onColor ? '#ffffff' : color;
    if (avail) { fg = BLUE; if (onColor) bg = '#ffffff'; }
    else if (a.badge === 'update') { bg = BLUE; fg = '#ffffff'; }
    else if (a.badge === 'installed' && color === GREEN) fg = t.dim;
    else if (color !== t.dim && color !== BLUE) bg = withAlpha(color, 0.2);
    // SCOC Store: an installed app's pill is a quiet outline, the actions (Install, Update) the filled ones
    const quiet = !onColor && a.badge === 'installed' && !(a.progress >= 0);
    if (quiet) cv.strokeRoundRect(x, y, w, h, h / 2, 1.5, withAlpha('#ffffff', 0.22));
    else cv.roundRect(x, y, w, h, h / 2, bg);
    if (a.progress >= 0) {
        cv.roundRect(x, y, w, h, h / 2, withAlpha(BLUE, 0.25));
        if (a.progress > 0) cv.roundRect(x, y, Math.max(h, w * Math.min(1, a.progress)), h, h / 2, BLUE);
        fg = '#ffffff';
    }
    cv.text(W.fit(cv, text, w - h * 0.8, ts, font), cx, y + h / 2 + ts * 0.36, ts, fg, { align: 'center', font });
}

/**
 * SCOC Store: the grid's cells as a store chart: in each cell its rank (o.rank), the icon, the name, the author, the
 * state pill on the right, a hairline under it. The cells are the grid's (gridView): focus, touch and scrolling are
 * the tiles' own.
 */
function appRows(cv, t, b, o) {
    const g = gridView(b, o), th = g.th, gapX = 28;
    const s = Math.round(th * 0.64), ts = o.titleSize || 27, ss = o.subSize || 21, pillH = Math.round(th * 0.34);
    const rankW = o.rank ? Math.round(ts * 1.5) : 0;
    cv.clip(b.x, b.y, b.w, b.h);
    g.all.slice(g.first * g.cols, g.end * g.cols).forEach((a, i) => {
        const k = g.first * g.cols + i, col = k % g.cols, row = Math.floor(k / g.cols);
        const x = b.x + col * g.tw + (col ? gapX / 2 : 8), w = g.tw - gapX / 2 - 8, y = b.y + (row - g.top) * th, cy = y + th / 2;
        let tx = x;
        if (rankW) {
            cv.text(String(k + 1), x + rankW / 2, cy + ts * 0.36, ts, t.dim, { align: 'center', font: 'bold' });
            tx += rankW + 6;
        }
        appIcon(cv, t, Object.assign({}, a, { badge: '', pillProgress: true }), tx, cy - s / 2, s);
        tx += s + 22;
        const pillW = Math.min(Math.round(w * 0.36), Math.max(ss * 6.2, cv.textWidth(String(a.sub || ''), Math.round(ss * 0.95), { font: 'bold' }) + pillH * 1.2));
        const room = x + w - pillW - 18 - tx;
        cv.text(W.fit(cv, String(a.title || ''), room, ts, 'bold'), tx, cy - ts * 0.12, ts, t.text, { font: 'bold' });
        if (a.src) cv.text(fitSource(cv, String(a.src), room, ss), tx, cy + ss * 1.05, ss, t.dim);
        if (a.sub) statePill(cv, t, a, x + w, cy - pillH / 2, pillH, pillW, ss, 'right');
        // the hairline under every row but the last
        if (row < g.rows - 1) cv.fillRect(tx, y + th - 1, x + w - tx, 1.5, withAlpha('#ffffff', 0.1));
    });
    cv.noclip();
    if (!g.all.length && o.empty) mid(cv, o.empty, b.x + b.w / 2, b.y + b.h / 2, 32, t.dim, { align: 'center' });
    if (g.max > 0 && o.bar !== false) {
        const h = b.h * g.shown / g.rows, y = b.y + (b.h - h) * g.top / g.max;
        cv.roundRect(b.x + b.w - 6, y, 6, h, 3, withAlpha(t.text, 0.25));
    }
}

/**
 * SCOC Store: the featured app. A wide card in the app's colour fading into the page, its name large, its author as
 * the eyebrow, a line about it, its state pill; its icon large on the right, on a soft glow of its colour.
 */
function hero(cv, t, b, o) {
    // the card is SCOC's own (indigo into blue, whatever the app), so every featured app sits in the same frame
    // (scoc.ro's look: a near-black card, the M colours as three wide stripes leaning like the wordmark, behind the icon)
    const r = Math.min(34, b.h * 0.2), pad = Math.round(b.h * 0.15);
    cv.rampRect(b.x, b.y, b.w, b.h, r, ['#16171d', '#0c0d11'], b.x, b.w);
    const s = Math.round(b.h * 0.66), ix = b.x + b.w - pad * 3.8 - s, iy = b.y + (b.h - s) / 2;   // the stripes clear of the round corner
    const sw = Math.round(b.h * 0.2), lean = b.h * Math.tan(14 * Math.PI / 180), sx = ix + s / 2 - sw * 1.5 + lean / 2;
    cv.clip(b.x, b.y, b.w, b.h);
    ['#0066b1', '#00a0e9', '#e4002b'].forEach((c, i) => {
        const x0 = sx + i * sw;
        cv.quad([[x0 + lean, b.y], [x0 + lean + sw, b.y], [x0 + sw, b.y + b.h], [x0, b.y + b.h]], c);
    });
    cv.noclip();
    cv.card(b.x, b.y, b.w, b.h, r, [[0, withAlpha('#000000', 0)], [0.55, withAlpha('#000000', 0)], [1, withAlpha('#000000', 0.25)]]);
    cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1.5, withAlpha('#ffffff', 0.1));
    // the icon over the stripes, on a shadow
    cv.roundRect(ix + 4, iy + 10, s, s, s * 0.225, withAlpha('#000000', 0.35));
    appIcon(cv, t, { icon: o.icon, letter: o.letter, title: o.title, colors: o.colors, kind: 'app' }, ix, iy, s);
    // the words, left, each on its own baseline: eyebrow, title, tagline, then the pill
    const left = b.x + pad * 1.3, room = ix - pad * 1.2 - left;
    const es = Math.round(b.h * 0.085), ts = Math.round(b.h * 0.2), gs = Math.round(b.h * 0.1), ph = Math.round(b.h * 0.18);
    let y = b.y + pad * 0.9 + es;
    const mw = es * 1.3;                              // the site's marker: three short bars, blue, light blue, red
    ['#0066b1', '#00a0e9', '#e4002b'].forEach((c, i) => cv.quad([[left + i * (mw + 4) + 3, y - es * 0.62], [left + i * (mw + 4) + mw + 3, y - es * 0.62],
        [left + i * (mw + 4) + mw, y - es * 0.3], [left + i * (mw + 4), y - es * 0.3]], c));
    const ex = left + 3 * (mw + 4) + es * 0.6;
    cv.text(W.fit(cv, String(o.eyebrow || '').toUpperCase(), room - (ex - left), es, 'bold'), ex, y, es, withAlpha('#ffffff', 0.62), { font: 'bold' });
    y += ts * 1.08;
    const title = String(o.title || ''), tsz = W.shrink(cv, title, room, ts, 'bold', 0.7);
    cv.text(W.fit(cv, title, room, tsz, 'bold'), left, y, tsz, '#ffffff', { font: 'bold' });
    y += gs * 1.5;
    if (o.tagline) cv.text(W.fit(cv, String(o.tagline), room, gs), left, y, gs, withAlpha('#ffffff', 0.78));
    if (o.sub) statePill(cv, t, o, left, y + gs * 0.75, ph, Math.min(room, ph * 5.6), Math.round(ph * 0.62), 'left', true);
}

// ---- list rows with a picture / vector icon and a control on the right ---------------------------------------
const rowItems = (o) => (Array.isArray(o.items) ? o.items
    : lines(o.items).map((l, i) => ({ id: `row${i}`, title: l[0], sub: l[1] || '', right: l[2] || 'chevron', vicon: l[3] || '' })));
// (the Store: o.fit, rows that do not all fit at o.rowH share the box, each on one line: its title, then its sub)
function listView(b, o) {
    const all = rowItems(o), line = !!o.fit && all.length * (o.rowH || 120) > b.h + 1e-6, rh = line ? b.h / all.length : o.rowH || 120;
    const n = b.h / rh, max = Math.max(0, all.length - n), top = Math.max(0, Math.min(max, +o.top || 0));
    // the gap between rows keeps the focus ring (8 px out from a row) off the next one
    const gap = Math.max(9, Math.round(rh * 0.13));
    return { rh, gap, all, n, max, top, line, first: Math.floor(top), end: Math.min(all.length, Math.ceil(top + n)) };
}
// the right-hand controls of a row ("toggle:on+trash": laid out from the right) -> [{ kind, arg, x, w }]
const RIGHT_W = { chevron: 60, trash: 80, toggle: 150 };
// (the Store: c scales the controls of a smaller row, o.ctlK)
function rightBoxes(b, it, cv, c) {
    let x = b.x + b.w;
    const k = c || 1;
    return String(it.right || '').split('+').filter(Boolean).reverse().map((r) => {
        const kind = r.split(':')[0], arg = r.slice(kind.length + 1);
        const w = (kind === 'chip' ? cv.textWidth(arg, 26 * k) + 54 * k : (RIGHT_W[kind] || 0) * k) + 24 * k;
        x -= w;
        return { kind, arg, x, w };
    });
}
// (the Store: o.titleSize, o.subSize and o.ctlK size a smaller row's texts and controls; the defaults are the design's)
function appList(cv, t, b, o) {
    const v = listView(b, o), gap = v.gap, q = o.ctlK || 1, ts = o.titleSize || 40, ss = o.subSize || 30, grouped = o.style === 'grouped';
    cv.clip(b.x, b.y, b.w, b.h);
    v.all.slice(v.first, v.end).forEach((it, k) => {
        const y = b.y + (v.first + k - v.top) * v.rh, h = v.rh - gap;
        const s = grouped ? Math.round(h * (o.valueRight ? 0.68 : 0.64)) : Math.round(h * 0.73);
        if (!grouped) cv.roundRect(b.x, y, b.w, h, 24 * q, t.panelTop);
        let tx = b.x + (grouped ? 16 : 28) * q;
        if (it.icon || it.vicon || it.colors || it.letter) {
            const ix = b.x + (grouped ? 16 : 22) * q;
            if (it.plain && it.vicon) vicon(cv, it.vicon, b.x + (grouped ? 18 : 28) * q, y + (h - s) / 2, s, C(t, it.iconColor, t.text));
            else appIcon(cv, t, it, ix, y + (h - s) / 2, s, grouped ? '#14151c' : t.panelTop);
            tx = ix + s + (grouped ? 22 : 32) * q;
        }
        const boxes = rightBoxes(b, it, cv, q), room = (boxes.length ? boxes[boxes.length - 1].x : b.x + b.w) - tx - 8;
        if (o.valueRight) {
            const title = W.fit(cv, String(it.title || ''), room, ts, 'bold');
            const sx = tx + cv.text(title, tx, y + h / 2 + ts * 0.36, ts, t.text, { font: 'bold' }) + 20 * q;
            const sw = tx + room - sx, dotReserve = it.subDot ? 22 * q : 0;
            const sz = it.sub ? W.shrink(cv, it.sub, sw - dotReserve, ss, undefined, 0.85) : ss;
            if (it.sub && sw > 0) {
                const subC = C(t, it.subColor, t.dim);
                const subStr = W.fit(cv, String(it.sub), sw - dotReserve, sz);
                const subW = cv.text(subStr, tx + room, y + h / 2 + sz * 0.36, sz, subC, { align: 'right' });
                if (it.subDot) {
                    const dotR = Math.max(3.5, sz * 0.19);
                    cv.circle(tx + room - subW - 8 * q - dotR, y + h / 2, dotR, subC);
                }
            }
        } else if (v.line) {
            const title = W.fit(cv, String(it.title || ''), room, ts, 'bold');
            const sx = tx + cv.text(title, tx, y + h / 2 + ts * 0.36, ts, t.text, { font: 'bold' }) + 24 * q;
            const sw = tx + room - sx, sz = it.sub ? W.shrink(cv, it.sub, sw, ss, undefined, 0.85) : ss;
            if (it.sub && sw > 0) cv.text(W.fit(cv, String(it.sub), sw, sz), sx, y + h / 2 + ts * 0.36, sz, C(t, it.subColor, t.dim));
        } else {
            cv.text(W.fit(cv, String(it.title || ''), room, ts, 'bold'), tx, it.sub ? y + h * (grouped ? 0.45 : 0.47) : y + h / 2 + ts * 0.36, ts, t.text, { font: 'bold' });
            if (it.sub) cv.text(W.fit(cv, String(it.sub), room, ss), tx, y + h * (grouped ? 0.81 : 0.83), ss, C(t, it.subColor, t.dim));
        }
        const cy = y + h / 2;
        for (const rb of boxes) {
            const re = rb.x + rb.w - 24 * q;                // the control's right edge
            if (rb.kind === 'chevron') W.chevron(cv, re - (grouped ? 18 : 28) * q, cy, (grouped ? 19 : 22) * q, 'right', (grouped ? 3.2 : 4) * q, grouped ? withAlpha('#ffffff', 0.38) : t.dim);
            else if (rb.kind === 'trash') vicon(cv, 'trash', re - 66 * q, cy - 30 * q, 60 * q, t.dim);
            else if (rb.kind === 'toggle') {
                const on = rb.arg === 'on', tw = 150 * q, th = 76 * q, tx0 = re - tw;
                cv.roundRect(tx0, cy - th / 2, tw, th, th / 2, on ? GREEN : t.fill2 || '#3a3a3c');
                cv.circle(on ? tx0 + tw - th / 2 : tx0 + th / 2, cy, th / 2 - 8 * q, '#ffffff');
            } else if (rb.kind === 'chip') {
                const ch = (grouped ? 44 : 60) * q;
                chip(cv, rb.arg, re, cy - ch / 2, ch, C(t, it.chipColor, BLUE), it.chipDot, true);
            }
        }
        if (grouped && v.first + k < v.all.length - 1) {
            cv.fillRect(tx, y + h + gap / 2, b.x + b.w - 14 * q - tx, 1, withAlpha('#ffffff', 0.11));
        }
    });
    cv.noclip();
    if (!v.all.length && o.empty) mid(cv, o.empty, b.x + b.w / 2, b.y + b.h / 2, 36, t.dim, { align: 'center' });
}

// ---- side menu with vector icons and count badges ------------------------------------------------------------
const navItems = (o) => (Array.isArray(o.items) ? o.items
    : lines(o.items).map((l) => ({ id: l[0].toLowerCase(), label: l[0], vicon: l[1] || '', badge: l[2] || '' })));
// (the Store: o.labelSize for a narrower menu; the default is the design's)
// SCOC Store: wider than high, the menu is a floating tab bar (a glass capsule; each item an icon over its word, the chosen
// one blue on a soft pill), the store apps' bar
function tabBar(cv, t, b, o) {
    const items = navItems(o), iw = b.w / Math.max(1, items.length), is = Math.round(b.h * 0.4), ls = o.labelSize || 22;
    cv.roundRect(b.x, b.y, b.w, b.h, b.h / 2, '#1c1c24f2');
    cv.strokeRoundRect(b.x, b.y, b.w, b.h, b.h / 2, 1.5, t.panelEdge);
    items.forEach((it, i) => {
        const x = b.x + i * iw, on = i === (o.sel | 0), c = on ? t.accent || BLUE : t.dim, pad = Math.max(6, b.h * 0.1);
        if (on) {
            const px = x + pad, py = b.y + pad, pw = iw - 2 * pad, ph = b.h - 2 * pad, pr = ph / 2;
            cv.roundRect(px, py, pw, ph, pr, withAlpha(c, 0.15));
            cv.strokeRoundRect(px, py, pw, ph, pr, 1.5, withAlpha(c, 0.34));
        }
        vicon(cv, it.vicon, x + (iw - is) / 2, b.y + b.h * 0.13, is, c);
        const ts = W.shrink(cv, String(it.label), iw - 24, ls, 'label', 0.6);
        cv.text(W.fit(cv, String(it.label), iw - 24, ts), x + iw / 2, b.y + b.h * 0.86, ts, on ? c : t.dim, { align: 'center', font: on ? 'bold' : 'label' });
        if (it.badge && String(it.badge) !== '0') {
            const bx = x + iw / 2 + is * 0.62, by = b.y + b.h * 0.17, br = Math.round(b.h * 0.16);
            cv.circle(bx, by, br, RED);
            cv.text(String(it.badge), bx, by + br * 0.42, Math.round(br * 1.2), '#ffffff', { align: 'center', font: 'bold' });
        }
    });
}

// SCOC Store: the SCOC wordmark (scoc.ro): S, C and C as square strokes leaning right, the O a gauge in the M colours with
// its needle; o.color the letters' colour. Drawn from the site's SVG (viewBox -8 0 230 64, skewX(-10) translate(6 0)).
function logo(cv, t, b, o) {
    const s = b.h / 64, k = Math.tan(10 * Math.PI / 180), ink = C(t, o.color, '#f4f5f7');
    const P = (x, y) => [b.x + (x + 6 - k * y + 8) * s, b.y + y * s];
    const bar = (x0, y0, x1, y1) => {                 // a 9-wide stroke, square ends reaching half the width past both points
        const h = 4.5, l = Math.min(x0, x1) - (x0 === x1 ? h : 0), r = Math.max(x0, x1) + (x0 === x1 ? h : 0);
        const tp = Math.min(y0, y1) - (y0 === y1 ? h : 0), bt = Math.max(y0, y1) + (y0 === y1 ? h : 0);
        cv.quad([P(l, tp), P(r, tp), P(r, bt), P(l, bt)], ink);
    };
    const path = (pts) => pts.slice(1).forEach((p, i) => bar(pts[i][0], pts[i][1], p[0], p[1]));
    path([[40, 4.5], [4.5, 4.5], [4.5, 32], [35.5, 32], [35.5, 59.5], [0, 59.5]]);
    path([[89, 4.5], [54.5, 4.5], [54.5, 59.5], [89, 59.5]]);
    path([[214, 4.5], [176.5, 4.5], [176.5, 59.5], [214, 59.5]]);
    const c = P(130, 32), n = P(145, 17);
    cv.arc(c[0], c[1], 23 * s, 32 * s, -135, 135, '#00a0e9', { ramp: ['#0066b1', '#00a0e9', '#e4002b'] });
    cv.line(c[0], c[1], n[0], n[1], 5 * s, '#f4f4f2');
    cv.circle(c[0], c[1], 5 * s, '#f4f4f2');
}

function sideNav(cv, t, b, o) {
    if (b.w > b.h) return tabBar(cv, t, b, o);
    const items = navItems(o), ih = b.h / Math.max(1, items.length), is = Math.min(68, ih * 0.38), ls = o.labelSize || 34;
    // SCOC Store: a floating glass capsule; the chosen item's icon in a white disc, dark; the others light, dim
    const capW = b.w - 16, capR = capW / 2;
    cv.roundRect(b.x, b.y, capW, b.h, capR, t.panelTop);
    cv.strokeRoundRect(b.x, b.y, capW, b.h, capR, 1.5, t.panelEdge);
    items.forEach((it, i) => {
        const y = b.y + i * ih, on = i === (o.sel | 0), c = on ? t.accent || BLUE : t.dim;
        const rowX = b.x + 12, rowY = y + 10, rowW = capW - 8, rowH = ih - 20;
        if (on) {
            cv.roundRect(rowX, rowY, rowW, rowH, Math.min(24, rowH / 3), withAlpha(c, 0.14));
            cv.strokeRoundRect(rowX, rowY, rowW, rowH, Math.min(24, rowH / 3), 1.5, withAlpha(c, 0.3));
        }
        const iy = y + ih * 0.18;
        vicon(cv, it.vicon, b.x + capW / 2 - is * 0.36, iy + is * 0.14, is * 0.72, c);
        const ts = W.shrink(cv, String(it.label), capW - 16, Math.round(ls * 0.82), 'label', 0.6);
        cv.text(W.fit(cv, String(it.label), capW - 16, ts), b.x + capW / 2, iy + is + ls * 1.75, ts, on ? c : t.dim, { align: 'center', font: on ? 'bold' : 'label' });
        if (it.badge && String(it.badge) !== '0') {
            const bx = b.x + capW / 2 + is * 0.82, by = iy + 2;
            cv.circle(bx, by, 30, t.bg); cv.circle(bx, by, 26, RED);
            cv.text(String(it.badge), bx, by + 12, 32, '#ffffff', { align: 'center', font: 'bold' });
        }
    });
}

// ---- button with a vector icon -------------------------------------------------------------------------------
function vbutton(cv, t, b, o) {
    // SCOC Store: a pill (corner b.h / 2); the text keeps the room the old corners (pad) left it
    const c = C(t, o.color, BLUE), s = o.size || Math.round(b.h * 0.34), is = Math.round(b.h * 0.4), r = b.h / 2, pad = Math.min(18, b.h / 2);
    const off = o.disabled;
    if (o.style === 'round') {                       // an icon on a soft disc (back, close)
        const d = Math.min(b.w, b.h), g = d * 0.55;
        cv.circle(b.x + b.w / 2, b.y + b.h / 2, d / 2, t.fill || withAlpha(off ? t.dim : c, 0.14));
        vicon(cv, o.vicon, b.x + (b.w - g) / 2, b.y + (b.h - g) / 2, g, off ? t.dim : c);
        return;
    }
    if (o.style === 'primary') {
        if (off) cv.roundRect(b.x, b.y, b.w, b.h, r, t.fill || '#2c2c2e');
        else cv.card(b.x, b.y, b.w, b.h, r, [[0, c], [1, mix(c, '#000000', 0.14)]]);
    } else if (o.style === 'tinted') {
        if (off) cv.roundRect(b.x, b.y, b.w, b.h, r, withAlpha(c, 0.08));
        else cv.card(b.x, b.y, b.w, b.h, r, [[0, withAlpha(c, 0.22)], [1, withAlpha(c, 0.11)]]);
        cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1.5, withAlpha(c, off ? 0.12 : 0.42));
    } else {
        if (off) cv.roundRect(b.x, b.y, b.w, b.h, r, withAlpha('#ffffff', 0.045));
        else cv.card(b.x, b.y, b.w, b.h, r, [[0, withAlpha('#ffffff', 0.105)], [1, withAlpha('#ffffff', 0.05)]]);
        cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1.5, withAlpha('#ffffff', off ? 0.08 : 0.18));
    }
    const fg = off ? t.dim : o.style === 'primary' ? '#ffffff' : o.style === 'outline' ? t.text : mix(c, '#ffffff', 0.25);
    const hasIcon = !!o.vicon, room = b.w - 2 * pad - (hasIcon ? is + 18 : 0);
    const ts = W.shrink(cv, String(o.text || ''), room, s, 'bold'), text = W.fit(cv, String(o.text || ''), room, ts, 'bold');
    const tw = cv.textWidth(text, ts, { font: 'bold' }) + (hasIcon ? is + 18 : 0), x1 = b.x + (b.w - tw) / 2;
    if (hasIcon) vicon(cv, o.vicon, x1, b.y + (b.h - is) / 2, is, fg);
    cv.text(text, x1 + (hasIcon ? is + 18 : 0), b.y + b.h / 2 + ts * 0.36, ts, fg, { font: 'bold' });
}

// ---- on-screen keyboard: URLs and tokens (layout 'url'), or words (layout 'text': a space bar) ----------------
const ROWS = [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ['Delete', 1.3, 'mod']],
    [['Shift', 1.3, 'mod'], 'z', 'x', 'c', 'v', 'b', 'n', 'm', '.', '/'],
    [['https://', 1.6, 'mod'], ['github.com/', 2.1, 'mod'], ['.com', 1.2, 'mod'], ['-', 0.8], ['_', 0.8], [':', 0.8], ['Next', 1.7, 'go']],
];
const TEXT_ROWS = ROWS.slice(0, 3).concat([
    [['Shift', 1.3, 'mod'], 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.'],
    [['-', 0.8], ["'", 0.8], ['Space', 5.2, 'mod'], ['?', 0.8], ['!', 0.8], ['Next', 1.7, 'go']],
]);
// o.symbols (word keyboard only): a '#+=' key opens the symbols page (o.sym), 'abc' goes back - all the printable ASCII
// symbols (a Wi-Fi password may hold any), the digits stay on top
const SYM_KEY = '#+=', ABC_KEY = 'abc';
const TEXT_SYM_ROWS = TEXT_ROWS.slice(0, 4).concat([[[SYM_KEY, 1.3, 'mod'], ["'", 0.8], ['Space', 4.7, 'mod'], ['?', 0.8], ['!', 0.8], ['Next', 1.7, 'go']]]);
const SYM_ROWS = [ROWS[0],
    ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'],
    ['-', '_', '=', '+', '[', ']', '{', '}', '\\', ['Delete', 1.3, 'mod']],
    [';', ':', '"', "'", ',', '.', '/', '<', '>', '?'],
    [[ABC_KEY, 1.3, 'mod'], ['`', 0.8], ['|', 0.8], ['Space', 4.7, 'mod'], ['~', 0.8], ['Next', 1.7, 'go']]];
/** Every key's box: { text, kind, x, y, w, h } (design px). o.layout 'text': the word keyboard (+ o.symbols, o.sym). */
function keyBoxes(b, o) {
    const rows = o && o.layout === 'text' ? (o.symbols ? (o.sym ? SYM_ROWS : TEXT_SYM_ROWS) : TEXT_ROWS) : ROWS;
    const gap = 16, rh = (b.h - gap * (rows.length - 1)) / rows.length, out = [];
    rows.forEach((r, ri) => {
        const ks = r.map((k) => (Array.isArray(k) ? k : [k, 1])), tw = ks.reduce((a, k) => a + k[1], 0), unit = (b.w - gap * (ks.length - 1)) / tw;
        let kx = b.x;
        ks.forEach(([text, wt, kind]) => { out.push({ text, kind, x: kx, y: b.y + ri * (rh + gap), w: unit * wt, h: rh }); kx += unit * wt + gap; });
    });
    return out;
}
// the Enter key says o.go (e.g. 'Search') and types that; default 'Next'
const shown = (k, o) => (k.kind === 'go' ? o.go || k.text : o.shift && !k.kind && /^[a-z]$/.test(k.text) ? k.text.toUpperCase() : k.text);
// what a key says: Space, Delete and Shift in the display language (the key itself stays the English name)
const keyLabel = (s) => ({ Space: tr("Space"), Delete: tr("Delete"), Shift: tr("Shift") })[s] || s;
function keyboard(cv, t, b, o) {
    keyBoxes(b, o).forEach((k, i) => {
        const press = i === o.pressed;
        const fill = k.kind === 'go' ? BLUE : press ? '#636366' : k.kind === 'mod' ? (k.text === 'Shift' && o.shift ? '#636366' : '#2c2c2e') : '#48484a';
        cv.roundRect(k.x, k.y, k.w, k.h, 16, fill);
        const label = keyLabel(shown(k, o));
        const font = k.kind ? 'bold' : 'label', size = W.shrink(cv, label, k.w - 16, label.length > 2 ? 38 : 48, font);
        cv.text(W.fit(cv, label, k.w - 16, size, font), k.x + k.w / 2, k.y + k.h / 2 + 17, size, '#ffffff', { align: 'center', font });
    });
}

// ---- sheet: dims the app area, a card on top (other elements sit on it) --------------------------------------
function sheet(cv, t, b, o) {
    const a = o.area || { x: 0, y: 0, w: 2880, h: 960 };
    cv.fillRect(a.x, a.y, a.w, a.h, withAlpha('#000000', o.dim == null ? 0.6 : o.dim));
    cv.roundRect(b.x, b.y, b.w, b.h, o.radius == null ? 40 : o.radius, '#1c1c1e');
}

const DRAW = { appIcon: appIconEl, chips, appGrid, appList, sideNav, vbutton, keyboard, sheet, hero, logo };

// (the Store: shown is what a key types, store_frame.js's items)
module.exports = { DRAW, keyBoxes, shown, gridView, listView, rightBoxes, navItems };
