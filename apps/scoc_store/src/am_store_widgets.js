'use strict';
/*
 * The store's widgets for renderer screens: app icons, app grid, lists with pictures, chips, side
 * menu, buttons, on-screen keyboard, sheet. Every icon here is drawn by the renderer - kit_vicons.js vector
 * icons or pictures handed over via 'key:<name>'. Same signature as am_widgets.js: (cv, t, b, o).
 */
const { withAlpha, mix } = require('./kit_canvas.js');
const { vicon } = require('./kit_vicons.js');
const W = require('./am_widgets.js');
const SCOC_MARK = require('./scoc_brand.js');
const { t: tr } = require('./i18n.js');

// SCOC Store: OEM cockpit semantic colours (kit_themes.js)
const GREEN = '#3BE37A', BLUE = '#0066B1', BRAND_BLUE = '#0066B1', AMBER = '#E2A33A', RED = '#E4002B';
const SECTIONS = ['#E4002B', '#E4002B', '#E4002B', '#E4002B'];
const SECTION_INK = ['#ffffff', '#ffffff', '#ffffff', '#ffffff'];
const C = (t, c, d) => (c ? t[c] || c : d);
const mid = (cv, s, x, cy, size, c, opts) => cv.text(String(s), x, cy + size * 0.34, size, c, opts);
const lines = (s) => String(s || '').split('\n').map((l) => l.split(',').map((x) => x.trim())).filter((l) => l[0]);
const BADGE = { installed: [GREEN, 'check'], update: [RED, 'arrowDown'], queued: [AMBER, 'clock'] };

// SCOC's card surface (as SCOC DPF draws it): an obsidian body lit from the top, a hairline navy edge,
// a highlight along the top and, with stripe (its width), the slanted blue / cyan / red stripe at the top left
const STRIPE = ['#0066B1', '#00A0E9', '#E4002B'];
function triStripe(cv, x, y, w, h) {
    const gap = 4, sw = (w - gap * (STRIPE.length - 1)) / STRIPE.length, skew = Math.max(4, h * 1.4);
    STRIPE.forEach((c, i) => {
        const sx = x + i * (sw + gap);
        cv.quad([[sx + skew, y], [sx + sw + skew, y], [sx + sw, y + h], [sx, y + h]], c);
    });
}
function scocCard(cv, x, y, w, h, r, opts) {
    const o = opts || {};
    cv.card(x, y, w, h, r, [[0, '#141923'], [0.22, '#0F1218'], [1, '#0A0C11']]);
    cv.strokeRoundRect(x, y, w, h, r, 1.5, o.border || '#222A37');
    cv.fillRect(x + r, y + 1, w - 2 * r, 1, withAlpha('#ffffff', 0.06));
    if (o.stripe) triStripe(cv, x + 16, y + 1, o.stripe, 4);
}

function punchHole(cv, x, y, r, ringColor, fill) {
    cv.circle(x, y, r, fill || '#111317');
    cv.arc(x, y, r - 1.5, r, 0, 360, ringColor || '#92969E');
}

/**
 * Product mark in the s x s square at (x, y): use package artwork when supplied,
 * otherwise draw its mapped product-specific vector mark on a graphite plate.
 * No gradient or first-letter placeholder. Services are round; apps are squircle.
 */
function appIcon(cv, t, a, x, y, s, bg) {
    const cx = x + s / 2, cy = y + s / 2, round = a.kind && a.kind !== 'app';
    const img = a.icon ? W.picture(a.icon) : null;
    if (img) cv.image(img, x, y, s, s, round ? s / 2 : s * 0.225);
    else {
        const plate = round ? '#1B1D22' : '#1B1D22', radius = round ? s / 2 : s * 0.225;
        cv.roundRect(x, y, s, s, radius, plate);
        cv.strokeRoundRect(x + 0.5, y + 0.5, s - 1, s - 1, radius, 1, '#3A3D44');
        cv.strokeRoundRect(x + 4, y + 4, s - 8, s - 8, Math.max(2, radius - 3), 1, withAlpha(a.glyphColor || BRAND_BLUE, 0.20));
        const mark = a.glyphColor || (round ? '#92969E' : BLUE), g = s * 0.57;
        vicon(cv, a.vicon || (round ? 'wrench' : 'module'), cx - g / 2, cy - g / 2, g, mark);
    }
    if (typeof a.progress === 'number' && a.progress >= 0 && !a.pillProgress) {
        if (round) {
            const r0 = s / 2 + s * 0.06, r1 = s / 2 + s * 0.1;
            cv.arc(cx, cy, r0, r1, 0, 360, withAlpha('#ffffff', 0.15));
            if (a.progress > 0) cv.arc(cx, cy, r0, r1, 0, 360 * Math.min(1, a.progress), RED);
        } else {
            const bw = s * 0.72, bh = Math.max(5, Math.round(s * 0.065)), bx = x + (s - bw) / 2, by = y + s - bh - s * 0.09;
            cv.roundRect(bx, by, bw, bh, bh / 2, withAlpha('#000000', 0.45));
            if (a.progress > 0) cv.roundRect(bx, by, Math.max(bh, bw * Math.min(1, a.progress)), bh, bh / 2, RED);
        }
    }
    const bd = BADGE[a.badge];
    if (bd) {
        const br = s * 0.17, bx = x + s - br * 0.6, by = y + br * 0.6, gs = br * 1.3;
        cv.circle(bx, by, br + Math.max(2, s * 0.03), bg || t.bg);
        cv.circle(bx, by, br, bd[0]);
        vicon(cv, bd[1], bx - gs / 2, by - gs / 2, gs, '#ffffff');
    }
}

/** Pill with optional dot; returns its width. x = right edge when right. interactive = clickable primary chip. */
function chip(cv, text, x, y, h, c, dot, right, interactive, dim) {
    const s = Math.round(h * 0.44), d = h * 0.16, r = Math.min(10, h / 2);
    const w = cv.textWidth(text, s, interactive ? { font: 'bold' } : undefined) + h * (interactive ? 1.05 : 0.9) + (dot ? d * 3 : 0), x0 = right ? x - w : x;
    if (interactive) {
        const bg = c === dim ? '#1B1D22' : c;
        const rim = c === dim ? '#3A3D44' : withAlpha('#ffffff', 0.22);
        cv.roundRect(x0, y, w, h, r, bg);
        cv.strokeRoundRect(x0, y, w, h, r, 1, rim);
    } else if (!dot) {
        cv.roundRect(x0, y, w, h, r, withAlpha(c, 0.14));
        cv.strokeRoundRect(x0, y, w, h, r, 1, withAlpha(c, 0.34));
    }
    let tx = x0 + h * (interactive ? 0.52 : 0.45);
    if (dot) { cv.circle(tx + d, y + h / 2, d, c); tx += d * 3; }
    cv.text(text, tx, y + h / 2 + s * 0.34, s, interactive ? '#ffffff' : c, { font: 'bold', spacing: -s * 0.01 });
    return w;
}
const chipItems = (items) => (Array.isArray(items) ? items
    : String(items || '').split(';').map((s) => s.split('|').map((x) => x.trim())).filter((p) => p[0])
        .map((p) => ({ text: p[0], color: p[1], dot: p[2] === 'dot' })));

function chips(cv, t, b, o) {
    const items = chipItems(o.items);
    // Keep detail metadata inside its own column. Long package facts used to
    // paint underneath the action rail on ID8 because chips had no width cap.
    const gapFor = (h) => h * 0.20;
    const widthFor = (h) => items.reduce((sum, it) => sum + cv.textWidth(it.text, Math.round(h * 0.44)) + h * 0.9
        + (it.dot ? h * 0.16 * 3 : 0), 0) + Math.max(0, items.length - 1) * gapFor(h);
    let chipH = b.h;
    while (chipH > 34 && widthFor(chipH) > b.w) chipH -= 2;
    const gap = gapFor(chipH), y = b.y + (b.h - chipH) / 2;
    cv.clip(b.x, b.y, b.w, b.h);
    if (o.align === 'right') {
        let x = b.x + b.w;
        for (let i = items.length - 1; i >= 0; i--) x -= chip(cv, items[i].text, x, y, chipH, C(t, items[i].color, t.text), items[i].dot, true, false, t.dim) + gap;
    } else {
        let x = b.x;
        for (const it of items) x += chip(cv, it.text, x, y, chipH, C(t, it.color, t.text), it.dot, false, false, t.dim) + gap;
    }
    cv.noclip();
}

function appIconEl(cv, t, b, o) {
    const s = Math.min(b.w, b.h);
    appIcon(cv, t, o, b.x + (b.w - s) / 2, b.y + (b.h - s) / 2, s);
}

function emptyGridState(cv, t, b, label) {
    if (!label) return;
    const offline = label === tr('Offline'), noUsb = label === tr('No USB stick');
    const icon = offline ? 'wifi' : noUsb ? 'usb' : 'search';
    const color = offline ? AMBER : noUsb ? '#00A0E9' : BLUE;
    const w = Math.min(720, Math.max(300, b.w - 40));
    const h = Math.min(164, Math.max(112, b.h - 32));
    const x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2;
    const s = Math.min(76, h - 40), ix = x + 28, iy = y + (h - s) / 2;
    scocCard(cv, x, y, w, h, 12, { stripe: 72 });
    appIcon(cv, t, { kind: 'service', vicon: icon, glyphColor: color }, ix, iy, s, '#0F1218');
    const size = Math.min(34, Math.max(24, Math.round(h * 0.22)));
    const tx = ix + s + 24, room = x + w - 28 - tx;
    cv.text(W.fit(cv, label, room, size, 'bold'), tx, y + h / 2 + size * 0.34, size,
        offline ? AMBER : t.text, { font: 'bold' });
}

// ---- app grid: tiles in rows, scrolled by the pixel (o.top: rows scrolled, fractional) -------------------------
const gridItems = (o) => (Array.isArray(o.items) ? o.items
    : lines(o.items).map((l, i) => ({ id: `item${i}`, title: l[0], sub: l[1] || '', vicon: l[2] || '', colors: l[3] ? `${l[3]},${l[4] || l[3]}` : '' })));
function gridView(b, o) {
    const cols = Math.max(1, o.cols | 0 || 5), th = o.tileH || 274, all = gridItems(o), rows = Math.ceil(all.length / cols);
    const shown = b.h / th, max = Math.max(0, rows - shown), top = Math.max(0, Math.min(max, +o.top || 0));
    return { cols, th, tw: b.w / cols, all, rows, shown, max, top, first: Math.floor(top), end: Math.min(rows, Math.ceil(top + shown)) };
}
// Card surfaces: o.cols columns (three by default), rows o.tileH or o.rowH tall.
function cardGridView(b, o) {
    const cols = Math.max(1, o.cols | 0 || 3), th = o.tileH || o.rowH || 180, gap = Math.max(12, Math.round(th * 0.075));
    const all = rowItems(o), rows = Math.ceil(all.length / cols), shown = b.h / th;
    const max = Math.max(0, rows - shown), top = Math.max(0, Math.min(max, +o.top || 0));
    return { cols, th, gap, tw: b.w / cols, all, rows, shown, max, top, first: Math.floor(top), end: Math.min(rows, Math.ceil(top + shown)) };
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
    if (o.style === 'play') return appPlay(cv, t, b, o);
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
    if (!g.all.length && o.empty) emptyGridState(cv, t, b, o.empty);
    scrollBar(cv, t, b, g.shown, g.rows, g.top, g.max, o);
}

// a box's scroll bar while it holds more than it shows (o.bar false: none, store_frame.js's drag rows)
function scrollBar(cv, t, b, shown, all, top, max, o) {
    if (!(max > 0.25) || o.bar === false) return;
    const h = Math.max(24, b.h * shown / all), y = b.y + (b.h - h) * top / max;
    cv.roundRect(b.x + b.w - 6, y, 6, h, 3, withAlpha(t.text, 0.25));
}

/* Play-inspired product cards: the repository's real package artwork leads,
 * with publisher, package facts, a short description and a clear install state.
 * No fabricated cover art or pretend app screenshots. */
function appPlay(cv, t, b, o) {
    const g = gridView(b, Object.assign({}, o, { cols: 3 }));
    cv.clip(b.x, b.y, b.w, b.h);
    g.all.slice(g.first * g.cols, g.end * g.cols).forEach((a, i) => {
        const k = g.first * g.cols + i, col = k % g.cols, row = Math.floor(k / g.cols);
        const x = b.x + col * g.tw, y = b.y + (row - g.top) * g.th;
        const w = g.tw - 22, h = g.th - 12, compact = h < 180;
        scocCard(cv, x, y, w, h, 12, { stripe: 72, border: a.badge === 'update' ? withAlpha(RED, 0.6) : '' });
        const source = a.src ? `by ${a.src}` : (a.kind === 'service' ? 'SCOC system tool' : 'BMW iDrive');
        const meta = String(a.meta || '').split(' · ').filter((part) => part !== String(a.src || '')).slice(0, 2).join(' · ');
        if (compact) {
            // iDrive 7: the package's mark at the card's height, its name and publisher beside it,
            // its facts and state along the bottom
            const pad = 18, iconS = Math.min(96, h - 2 * pad, w * 0.24), ix = x + pad, iy = y + (h - iconS) / 2;
            appIcon(cv, t, Object.assign({}, a, { badge: '', pillProgress: true }), ix, iy, iconS, '#0F1218');
            const tx = ix + iconS + 18, right = x + w - pad, room = Math.max(80, right - tx);
            const ts = Math.round(Math.min(30, Math.max(22, h * 0.2))), ss = Math.round(ts * 0.68);
            const titleY = y + pad + ts * 0.92;
            cv.text(W.fit(cv, String(a.title || ''), room, ts, 'bold'), tx, titleY, ts, t.text, { font: 'bold', spacing: -ts * 0.018 });
            cv.text(fitSource(cv, source, room, ss), tx, titleY + ss * 1.45, ss, t.dim);
            const pillH = Math.round(Math.min(38, h * 0.26)), pillY = y + h - pad - pillH;
            const pillW = a.sub ? statePill(cv, t, a, right, pillY, pillH, Math.min(230, room * 0.6), Math.round(pillH * 0.5), 'right') : 0;
            const ms = Math.round(ss * 0.9), metaRoom = right - tx - (pillW ? pillW + 12 : 0);
            if (meta && metaRoom > 60) cv.text(W.fit(cv, meta, metaRoom, ms), tx, pillY + pillH / 2 + ms * 0.34, ms, '#8F9AA8');
            return;
        }
        const iconS = Math.min(72, h * 0.36, g.tw * 0.17), ix = x + 22, iy = y + 20;
        appIcon(cv, t, Object.assign({}, a, { badge: '', pillProgress: true }), ix, iy, iconS, '#0F1218');
        const tx = ix + iconS + 18, right = x + w - 22;
        const titleSize = Math.min(28, Math.max(22, Math.round(h * 0.13)));
        const titleRoom = Math.max(80, right - tx);
        cv.text(W.fit(cv, String(a.title || ''), titleRoom, titleSize, 'bold'), tx, iy + titleSize * 0.92, titleSize, t.text,
            { font: 'bold', spacing: -titleSize * 0.018 });
        cv.text(W.fit(cv, source, titleRoom, 18), tx, iy + titleSize + 22, 18, t.dim);
        if (meta) cv.text(W.fit(cv, meta, w * 0.54, 18), x + 22, y + 116, 18, '#92969E');
        const desc = String(a.description || '').replace(/\s+/g, ' ').trim();
        if (desc) cv.text(W.fit(cv, desc, w - 44, 19), x + 22, y + 158, 19, '#C4C8CE');
        if (a.sub) statePill(cv, t, a, right, y + 110, 32, Math.min(210, w * 0.38), 16, 'right');
    });
    cv.noclip();
    if (!g.all.length && o.empty) emptyGridState(cv, t, b, o.empty);
    if (g.max > 0 && o.bar !== false) {
        const sh = b.h * g.shown / g.rows, sy = b.y + (b.h - sh) * g.top / g.max;
        cv.roundRect(b.x + b.w - 4, sy, 4, sh, 2, withAlpha(t.text, 0.22));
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
    const text = avail ? tr("Install") : String(a.sub), font = 'bold', r = Math.min(10, Math.round(h * 0.34));
    const ts = W.shrink(cv, text, maxW - h * 0.85, Math.round(size * 0.92), font, 0.7);
    const w = Math.min(maxW, Math.max(h * 2.9, cv.textWidth(W.fit(cv, text, maxW - h * 0.85, ts, font), ts, { font }) + h * 1.1));
    const x = align === 'right' ? cx - w : align === 'left' ? cx : cx - w / 2;
    cx = x + w / 2;
    let bg = onColor ? '#1B1D22' : t.panelBottom, fg = onColor ? '#ffffff' : color;
    if (avail) { bg = '#1B1D22'; fg = RED; }
    else if (a.badge === 'update') { bg = RED; fg = '#ffffff'; }
    else if (a.badge === 'installed' && (color === GREEN || color === '#3BE37A')) { bg = '#14251B'; fg = GREEN; }
    else if (color === AMBER) { bg = '#2B2112'; fg = AMBER; }
    else if (color !== t.dim && color !== BLUE && color !== '#0066B1') { bg = withAlpha(color, 0.16); }
    const quiet = !onColor && a.badge === 'installed' && !(a.progress >= 0);
    if (a.progress >= 0) {
        const p = Math.min(1, a.progress), ins = 2.5;
        cv.roundRect(x, y, w, h, r, '#1B1D22');
        cv.strokeRoundRect(x, y, w, h, r, 1, '#3A3D44');
        const label = W.fit(cv, text, w - h * 0.85, ts, font), baseline = y + h / 2 + ts * 0.34;
        // Keep the label on one calm surface; progress is a thin underline, never behind the glyphs.
        const trackW = w - ins * 2;
        if (p > 0) cv.roundRect(x + ins, y + h - 5, Math.max(2, trackW * p), 2.5, 1.25, RED);
        cv.text(label, cx, baseline, ts, '#F4F4F2', { align: 'center', font, spacing: -ts * 0.01 });
        return w;
    } else if (quiet) {
        cv.roundRect(x, y, w, h, r, '#14251B');
        cv.strokeRoundRect(x, y, w, h, r, 1, '#28613F');
    } else if (onColor && avail) {
        cv.roundRect(x, y, w, h, r, '#F4F4F2');
        fg = '#070708';
    } else if (avail) {
        cv.roundRect(x, y, w, h, r, '#1B1D22');
        cv.strokeRoundRect(x, y, w, h, r, 1, withAlpha(RED, 0.62));
    } else if (a.badge === 'update') {
        cv.roundRect(x, y, w, h, r, RED);
        cv.strokeRoundRect(x, y, w, h, r, 1, withAlpha('#ffffff', 0.22));
    } else {
        cv.roundRect(x, y, w, h, r, bg);
        if (color !== t.dim && color !== BLUE) cv.strokeRoundRect(x, y, w, h, r, 1, withAlpha(color, 0.36));
    }
    cv.text(W.fit(cv, text, w - h * 0.85, ts, font), cx, y + h / 2 + ts * 0.34, ts, fg, { align: 'center', font, spacing: -ts * 0.01 });
    return w;
}

/**
 * SCOC Store catalog row: a quiet porcelain product plate, a single state rail,
 * authored package mark, aligned metadata and a clear action at the far edge.
 */
function appRows(cv, t, b, o) {
    const g = gridView(b, o), th = g.th;
    const ch = th - 10, s = Math.round(ch * 0.62), ts = o.titleSize || 25, ss = o.subSize || 19, pillH = Math.round(ch * 0.40);
    const r = Math.min(10, Math.round(ch * 0.13));
    cv.clip(b.x, b.y, b.w, b.h);
    g.all.slice(g.first * g.cols, g.end * g.cols).forEach((a, i) => {
        const k = g.first * g.cols + i, col = k % g.cols, row = Math.floor(k / g.cols);
        const cx = b.x + col * g.tw + 8, cw = g.tw - 16, cy = b.y + (row - g.top) * th + 2, midY = cy + ch / 2;
        const railC = a.progress >= 0 ? RED : a.badge === 'update' ? RED : a.badge === 'installed' ? GREEN : '#92969E';
        scocCard(cv, cx, cy, cw, ch, 10);
        cv.fillRect(cx, cy + 10, 3, ch - 20, railC);
        const ix = cx + 18, iy = midY - s / 2;
        appIcon(cv, t, Object.assign({}, a, { badge: '', pillProgress: true }), ix, iy, s);
        const tx = ix + s + 14;
        const pillW = Math.min(Math.round(cw * 0.35), Math.max(ss * 5.8, cv.textWidth(String(a.sub || ''), Math.round(ss * 0.95), { font: 'bold' }) + pillH * 1.1));
        const room = cx + cw - 16 - pillW - 14 - tx;
        cv.text(W.fit(cv, String(a.title || ''), room, ts, 'bold'), tx, midY - ts * 0.14, ts, t.text, { font: 'bold', spacing: -ts * 0.018 });
        const subText = a.meta || a.src;
        if (subText) cv.text(fitSource(cv, String(subText), room, ss), tx, midY + ss * 1.08, ss, t.dim);
        if (a.sub) statePill(cv, t, a, cx + cw - 16, midY - pillH / 2, pillH, pillW, ss, 'right');
        if (a.progress >= 0) cv.roundRect(cx + r, cy + ch - 3, Math.max(8, (cw - 2 * r) * Math.min(1, a.progress)), 3, 1.5, RED);
    });
    cv.noclip();
    if (!g.all.length && o.empty) mid(cv, o.empty, b.x + b.w / 2, b.y + b.h / 2, 32, t.dim, { align: 'center' });
    scrollBar(cv, t, b, g.shown, g.rows, g.top, g.max, o);
}

/**
 * Retained for older fixtures only. The OEM Store no longer uses a promotional
 * feature stage; the catalogue is the first-class surface.
 */
function hero(cv, t, b, o) {
    const r = Math.min(10, b.h * 0.08), pad = Math.round(b.h * 0.13);
    cv.roundRect(b.x, b.y, b.w, b.h, r, '#111317');
    cv.line(b.x + b.w * 0.52, b.y + 14, b.x + b.w * 0.52, b.y + b.h - 14, 1, withAlpha('#ffffff', 0.10));
    cv.line(b.x + b.w * 0.55, b.y + b.h - 22, b.x + b.w - 24, b.y + b.h - 22, 1, withAlpha('#ffffff', 0.10));
    const boxS = Math.round(Math.min(b.h * 0.82, b.w * 0.22)), bx = b.x + b.w - pad - boxS, by = b.y + (b.h - boxS) / 2;
    cv.roundRect(bx, by, boxS, boxS, 8, '#1B1D22');
    cv.strokeRoundRect(bx, by, boxS, boxS, 8, 1, '#3A3D44');
    const mark = String(o.vicon || 'module'), g = boxS * 0.60;
    vicon(cv, mark, bx + (boxS - g) / 2, by + (boxS - g) / 2, g, '#E4002B');
    const left = b.x + pad * 1.25, room = bx - pad * 2.0 - left;
    const ts = Math.round(b.h * 0.23), gs = Math.round(b.h * 0.115), ph = Math.round(b.h * 0.22);
    const titleY = b.y + pad * 0.9 + ts * 0.9;
    const title = String(o.title || ''), tsz = W.shrink(cv, title, room, ts, 'bold', 0.72);
    cv.text(W.fit(cv, title, room, tsz, 'bold'), left, titleY, tsz, '#F4F4F2', { font: 'bold', spacing: -tsz * 0.02 });
    if (o.tagline) cv.text(W.fit(cv, String(o.tagline), room, gs), left, titleY + gs * 1.55, gs, '#92969E');
    const pillY = b.y + b.h - pad * 0.8 - ph;
    let px = left;
    if (o.sub) px += statePill(cv, t, o, left, pillY, ph, Math.min(room, ph * 5.6), Math.round(ph * 0.56), 'left', true) + 14;
    const inlineMeta = o.meta || o.eyebrow || '';
    if (inlineMeta && px + 100 < left + room) cv.text(W.fit(cv, inlineMeta, left + room - px, Math.round(ph * 0.52)), px, pillY + ph / 2 + ph * 0.18, Math.round(ph * 0.52), '#92969E');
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
    if (o.style === 'cards') return appCards(cv, t, b, o);
    const v = listView(b, o), gap = v.gap, q = o.ctlK || 1, ts = o.titleSize || 40, ss = o.subSize || 30, grouped = o.style === 'grouped';
    cv.clip(b.x, b.y, b.w, b.h);
    v.all.slice(v.first, v.end).forEach((it, k) => {
        const y = b.y + (v.first + k - v.top) * v.rh, h = v.rh - gap;
        const s = grouped ? Math.round(h * (o.valueRight ? 0.64 : 0.62)) : Math.round(h * 0.64);
        const stateC = C(t, it.glyphColor || (it.subColor && it.subColor !== t.dim && it.subColor !== 'dim' ? it.subColor : ''), '#92969E');
        const holeR = Math.max(3.5, Math.round(h * 0.068));
        const rowX = b.x + (grouped ? 3 : 0), rowW = b.w - (grouped ? 6 : 0);
        const r = Math.min(15, Math.round(h * 0.18));
        cv.roundRect(rowX, y, rowW, h, r, '#111317');
        cv.strokeRoundRect(rowX, y, rowW, h, r, 1, '#343943');
        cv.fillRect(rowX + 1, y + 12, 2, Math.max(1, h - 24), withAlpha(stateC, 0.72));
        let tx = b.x + (grouped ? 22 : 20) * q;
        if (it.icon || it.vicon || it.colors || it.letter) {
            const ix = b.x + (grouped ? 18 : 16) * q;
            if (it.plain && it.vicon) vicon(cv, it.vicon, ix, y + (h - s) / 2, s, C(t, it.iconColor, t.text));
            else appIcon(cv, t, it, ix, y + (h - s) / 2, s, '#111317');
            tx = ix + s + (grouped ? 18 : 20) * q;
        } else {
            tx += 4 * q;
        }
        const boxes = rightBoxes(b, it, cv, q), room = (boxes.length ? boxes[boxes.length - 1].x : b.x + b.w) - tx - 8;
        if (o.valueRight) {
            const title = W.fit(cv, String(it.title || ''), room, ts, 'bold');
            const sx = tx + cv.text(title, tx, y + h / 2 + ts * 0.34, ts, t.text, { font: 'bold', spacing: -ts * 0.012 }) + 20 * q;
            const sw = tx + room - sx, dotReserve = it.subDot ? 22 * q : 0;
            const sz = it.sub ? W.shrink(cv, it.sub, sw - dotReserve, ss, undefined, 0.62) : ss;
            if (it.sub && sw > 0) {
                const subC = C(t, it.subColor, t.dim);
                const subStr = W.fit(cv, String(it.sub), sw - dotReserve, sz);
                const subW = cv.text(subStr, tx + room, y + h / 2 + sz * 0.34, sz, subC, { align: 'right' });
                if (it.subDot) {
                    const dotR = Math.max(3.5, sz * 0.19);
                    cv.circle(tx + room - subW - 8 * q - dotR, y + h / 2, dotR, subC);
                }
            }
        } else if (v.line) {
            const title = W.fit(cv, String(it.title || ''), room, ts, 'bold');
            const sx = tx + cv.text(title, tx, y + h / 2 + ts * 0.34, ts, t.text, { font: 'bold', spacing: -ts * 0.012 }) + 24 * q;
            const sw = tx + room - sx, sz = it.sub ? W.shrink(cv, it.sub, sw, ss, undefined, 0.62) : ss;
            if (it.sub && sw > 0) cv.text(W.fit(cv, String(it.sub), sw, sz), sx, y + h / 2 + ts * 0.34, sz, C(t, it.subColor, t.dim));
        } else {
            cv.text(W.fit(cv, String(it.title || ''), room, ts, 'bold'), tx, it.sub ? y + h * (grouped ? 0.44 : 0.44) : y + h / 2 + ts * 0.34, ts, t.text,
                { font: 'bold', spacing: -ts * 0.015 });
            if (it.sub) {
                const sz = W.shrink(cv, it.sub, room, ss, undefined, 0.62);
                cv.text(W.fit(cv, String(it.sub), room, sz), tx, y + h * (grouped ? 0.80 : 0.78), sz, C(t, it.subColor, t.dim));
            }
        }
        const cy = y + h / 2;
        for (const rb of boxes) {
            const re = rb.x + rb.w - 24 * q;
            if (rb.kind === 'chevron') W.chevron(cv, re - (grouped ? 18 : 22) * q, cy, (grouped ? 19 : 20) * q, 'right', (grouped ? 3.2 : 3.4) * q, '#92969E');
            else if (rb.kind === 'trash') vicon(cv, 'trash', re - 66 * q, cy - 30 * q, 60 * q, t.dim);
            else if (rb.kind === 'toggle') {
                const on = rb.arg === 'on', tw = 150 * q, th = 76 * q, tx0 = re - tw;
                cv.roundRect(tx0, cy - th / 2, tw, th, th / 2, on ? GREEN : (t.fill2 || '#3A3D44'));
                cv.circle(on ? tx0 + tw - th / 2 : tx0 + th / 2, cy, th / 2 - 8 * q, '#ffffff');
            } else if (rb.kind === 'chip') {
                const ch = (grouped ? 54 : 56) * q;
                chip(cv, rb.arg, re, cy - ch / 2, ch, C(t, it.chipColor, BLUE), it.chipDot, true, !!it.chipAct, t.dim);
            }
        }
    });
    cv.noclip();
    scrollBar(cv, t, b, v.n, v.all.length, v.top, v.max, o);
    if (!v.all.length && o.empty) mid(cv, W.fit(cv, o.empty, b.w, ts), b.x + b.w / 2, b.y + b.h / 2, ts, t.dim, { align: 'center' });
}

// Three-column product cards for Installed, Sources and other card collections.
function appCards(cv, t, b, o) {
    const g = cardGridView(b, o), ts = o.titleSize || 30, ss = o.subSize || 21;
    cv.clip(b.x, b.y, b.w, b.h);
    g.all.slice(g.first * g.cols, g.end * g.cols).forEach((it, i) => {
        const k = g.first * g.cols + i, col = k % g.cols, row = Math.floor(k / g.cols);
        const x = b.x + col * g.tw + g.gap / 2;
        const y = b.y + (row - g.top) * g.th + g.gap / 2;
        const w = g.tw - g.gap, h = g.th - g.gap, r = Math.min(14, h * 0.16);
        const compactCard = h < 100;
        const boxes = rightBoxes({ x, y, w, h }, it, cv, Math.min(0.82, o.ctlK || 0.82));
        const statusBox = boxes.find((rb) => rb.kind === 'chip');
        const hasChevron = boxes.some((rb) => rb.kind === 'chevron');
        const progress = typeof it.progress === 'number' && it.progress >= 0;
        const stateC = progress || (statusBox && it.chipColor === RED) ? RED : hasChevron ? GREEN
            : C(t, it.glyphColor || (it.subColor && it.subColor !== t.dim && it.subColor !== 'dim' ? it.subColor : ''), '#92969E');

        // A proper product tile: quiet graphite body, a narrow state rail, and a
        // dedicated identity row. Keep the metadata/action row separate so short
        // ID7 cards never let the title collide with the accent or status.
        scocCard(cv, x, y, w, h, r);
        cv.roundRect(x + 1, y + 12, 3, h - 24, 1.5, withAlpha(stateC, 0.9));
        const iconS = Math.min(compactCard ? 56 : 96, h * (compactCard ? 0.7 : 0.62), w * 0.22);
        const ix = x + 16, iy = y + (h - iconS) / 2;
        if (it.icon || it.vicon || it.colors || it.letter) appIcon(cv, t, it, ix, iy, iconS, '#0F1218');
        else {
            cv.roundRect(ix, iy, iconS, iconS, 11, '#1B1D22');
            vicon(cv, 'module', ix + iconS * 0.22, iy + iconS * 0.22, iconS * 0.56, stateC);
        }
        const tx = ix + iconS + 13, title = String(it.title || ''), slash = title.lastIndexOf('/');
        const rightReserve = hasChevron ? 30 : statusBox ? Math.min(w * 0.34, cv.textWidth(statusBox.arg, 18, { font: 'bold' }) + 42) : 12;
        const titleW = Math.max(36, x + w - tx - rightReserve - 14);
        const titleSize = W.shrink(cv, slash > 0 ? title.slice(slash + 1) : title, titleW,
            Math.round(ts * (compactCard ? 0.86 : 1)), 'bold', 0.48);
        const titleY = y + (compactCard ? h * 0.43 : h * 0.38);
        cv.text(W.fit(cv, slash > 0 ? title.slice(slash + 1) : title, titleW, titleSize, 'bold'), tx, titleY,
            titleSize, t.text, { font: 'bold', spacing: -titleSize * 0.018 });

        // Installed version/source is always a secondary line, never a competing title.
        if (it.sub) {
            const meta = String(it.sub).split(' · ').filter(Boolean);
            const metaText = slash > 0 && meta.length > 1 ? `${meta[0]} · ${meta.slice(1).join(' · ')}` : meta.join(' · ');
            // the status sits on the row below, except on a compact card
            const metaRoom = Math.max(32, x + w - tx - (compactCard ? rightReserve : 0) - 14);
            const size = Math.round(ss * (compactCard ? 0.8 : 0.84)), metaY = y + (compactCard ? h * 0.72 : h * 0.62);
            if (!compactCard && meta.length > 1 && cv.textWidth(metaText, size) > metaRoom) {
                // too long for its row on a narrow card: one part a line, each at its size if it fits
                [meta[0], meta.slice(1).join(' · ')].forEach((line, i) => {
                    const ls = W.shrink(cv, line, metaRoom, size, undefined, 0.34);
                    cv.text(W.fit(cv, line, metaRoom, ls), tx, metaY - size * 0.5 + i * size * 1.25, ls, t.dim);
                });
            } else {
                const metaSize = W.shrink(cv, metaText, metaRoom, size, undefined, 0.34);
                cv.text(W.fit(cv, metaText, metaRoom, metaSize), tx, metaY, metaSize, t.dim);
            }
        }

        // Status lives in a restrained lower-right rail. Installed items get a
        // green confirmation mark; updates and exceptional states keep their action chip.
        if (statusBox) {
            const edge = x + w - 14, ch = Math.min(52, h * (compactCard ? 0.46 : 0.34));
            if (progress) {
                statePill(cv, t, { sub: statusBox.arg, progress: it.progress, subColor: 'dim' }, edge,
                    y + h - ch - 8, ch, Math.min(w * 0.42, Math.max(120, cv.textWidth(statusBox.arg, Math.round(ch * 0.42)) + 36)),
                    Math.round(ch * 0.42), 'right');
            } else {
                chip(cv, statusBox.arg, edge, y + h - ch - 8, ch, C(t, it.chipColor, BLUE), false, true, !!it.chipAct, t.dim);
            }
        } else if (hasChevron) {
            const label = String(it.cardState || tr('Installed'));
            const labelSize = Math.round(compactCard ? 16 : Math.min(21, h * 0.14));
            const cy = y + h - (compactCard ? 13 : 17);
            const labelRoom = Math.min(260, w * 0.44);
            const labelText = W.fit(cv, label, labelRoom, labelSize, 'bold');
            const labelX = x + w - 34 - cv.textWidth(labelText, labelSize, { font: 'bold' });
            cv.circle(labelX - 10, cy - labelSize * 0.28, 3, C(t, it.cardStateColor, GREEN));
            cv.text(labelText, labelX, cy, labelSize,
                C(t, it.cardStateColor, '#AEB6C0'), { font: 'bold' });
            W.chevron(cv, x + w - 22, y + h - 24, 14, 'right', 2.5, '#92969E');
        } else {
            for (const rb of boxes) {
                const edge = rb.x + rb.w - 14;
                if (rb.kind === 'trash') vicon(cv, 'trash', edge - 22, y + h - 30, 20, t.dim);
                else if (rb.kind === 'toggle') {
                    const tw = 48, th = 25, tx0 = edge - tw;
                    cv.roundRect(tx0, y + h - th - 8, tw, th, th / 2, rb.arg === 'on' ? GREEN : '#3A3D44');
                    cv.circle(rb.arg === 'on' ? tx0 + tw - th / 2 : tx0 + th / 2, y + h - th / 2 - 8, th / 2 - 4, '#ffffff');
                }
            }
        }
        if (progress) {
            const px = x + 12, py = y + h - 3, pw = w - 24;
            cv.roundRect(px, py, pw, 2, 1, '#30343D');
            cv.roundRect(px, py, Math.max(2, pw * Math.min(1, it.progress)), 2, 1, RED);
        }
    });
    cv.noclip();
    if (!g.all.length && o.empty) mid(cv, o.empty, b.x + b.w / 2, b.y + b.h / 2, 32, t.dim, { align: 'center' });
    if (g.max > 0 && o.bar !== false) {
        const h = b.h * g.shown / g.rows, y = b.y + (b.h - h) * g.top / g.max;
        cv.roundRect(b.x + b.w - 4, y, 4, h, 2, withAlpha(t.text, 0.22));
    }
}

// ---- side menu with vector icons and count badges ------------------------------------------------------------
const navItems = (o) => (Array.isArray(o.items) ? o.items
    : lines(o.items).map((l) => ({ id: l[0].toLowerCase(), label: l[0], vicon: l[1] || '', badge: l[2] || '' })));
// (the Store: o.labelSize for a narrower menu; the default is the design's)
// SCOC Store: horizontal section navigation for hosts that expose a wide navigation box.
function tabBar(cv, t, b, o) {
    const items = navItems(o), brandW = o.brand ? Math.min(250, b.w * 0.13) : 0;
    const navX = b.x + brandW, navW = b.w - brandW, iw = navW / Math.max(1, items.length);
    const is = Math.round(b.h * 0.34), ls = o.labelSize || 20;
    const secs = t.sections || SECTIONS, step = 8, r = 12;
    if (o.style === 'bottom') {
        cv.roundRect(b.x, b.y, b.w, b.h, b.h / 2, '#0D0F12');
        cv.strokeRoundRect(b.x, b.y, b.w, b.h, b.h / 2, 1, '#343943');
        items.forEach((it, i) => {
            const x = b.x + i * iw, on = i === (o.sel | 0), cx = x + iw / 2;
            const iconS = Math.min(38, b.h * 0.36), iconY = b.y + 13;
        if (on) {
                cv.roundRect(cx - Math.min(100, iw * 0.34), b.y + 7, Math.min(200, iw * 0.68), b.h - 14, b.h / 2, '#20242C');
                cv.roundRect(cx - 22, b.y + b.h - 5, 44, 3, 2, RED);
            }
            vicon(cv, it.vicon, cx - iconS / 2, iconY, iconS, on ? BRAND_BLUE : '#92969E');
            const labelSize = Math.min(21, Math.round(b.h * 0.22));
            cv.text(W.fit(cv, String(it.label), iw - 24, labelSize, on ? 'bold' : 'label'), cx,
                b.y + b.h - 17, labelSize, on ? '#F4F4F2' : '#92969E', { align: 'center', font: on ? 'bold' : 'label' });
            const badge = it.badge && String(it.badge) !== '0' ? String(it.badge) : '';
            if (badge) {
                const br = 13, bx = cx + iconS * 0.46, by = iconY + 2;
                cv.circle(bx, by, br, RED);
                cv.text(badge, bx, by + 5, 15, '#ffffff', { align: 'center', font: 'bold' });
            }
        });
        return;
    }
    cv.roundRect(b.x, b.y + step, b.w, b.h - step, (b.h - step) / 2, '#0D0F12');
    cv.strokeRoundRect(b.x, b.y + step, b.w, b.h - step, (b.h - step) / 2, 1, '#343943');
    if (o.brand) {
        const lh = Math.min(38, b.h - 18), lw = lh * 230 / 64;
        logo(cv, t, { x: b.x + 22, y: b.y + (b.h - lh) / 2, w: lw, h: lh }, {});
        cv.text('STORE', b.x + 22 + lw + 12, b.y + b.h / 2 + 5, 14, '#92969E', { font: 'bold', spacing: 2 });
        cv.fillRect(navX - 1, b.y + 20, 1, b.h - 34, '#3A3D44');
    }
    items.forEach((it, i) => {
        const x = navX + i * iw, on = i === (o.sel | 0), hue = secs[i % secs.length], fg = on ? '#F4F4F2' : '#92969E';
        const ty = b.y + step + 5, th = b.h - step - 14, pad = 5;
        if (on) {
            cv.roundRect(x + pad, ty, iw - 2 * pad, th, th / 2, '#20242C');
            cv.roundRect(x + pad + 18, ty + th - 3, iw - 2 * pad - 36, 2, 1, RED);
        }
        const badge = it.badge && String(it.badge) !== '0' ? String(it.badge) : '';
        const br = Math.round(b.h * 0.17), bw = badge ? br * 2 + 6 : 0;
        const gap = 7, room = iw - 2 * pad - 14 - is - gap - bw;
        const ts = W.shrink(cv, String(it.label), room, ls, on ? 'bold' : 'label', 0.55);
        const label = W.fit(cv, String(it.label), room, ts, on ? 'bold' : 'label');
        const tw = cv.textWidth(label, ts, { font: on ? 'bold' : 'label' });
        const total = is + gap + tw + bw, x0 = x + (iw - total) / 2, cy = ty + th / 2;
        vicon(cv, it.vicon, x0, cy - is / 2, is, on ? fg : hue);
        cv.text(label, x0 + is + gap, cy + ts * 0.34, ts, fg, { font: on ? 'bold' : 'label' });
        if (badge) {
            const bx = x0 + is + gap + tw + 6 + br;
            cv.circle(bx, cy, br, RED);
            cv.text(badge, bx, cy + br * 0.42, Math.round(br * 1.25), '#ffffff', { align: 'center', font: 'bold' });
        }
    });
}

// Official SCOC gauge mark from https://scoc.ro/logo-512.png. The site's public
// asset is the square mark; render it unchanged and set the name in native text.
function logo(cv, t, b, o) {
    const size = Math.min(b.h, Math.max(1, b.w * 0.30)), img = W.picture(SCOC_MARK);
    if (img) cv.image(img, b.x, b.y + (b.h - size) / 2, size, size, Math.max(4, size * 0.12));
    const ink = C(t, o.color, '#F4F4F2'), fs = Math.min(b.h * 0.66, Math.max(14, (b.w - size - 10) * 0.34));
    const tx = b.x + size + Math.max(8, b.h * 0.16);
    cv.text('SCOC', tx, b.y + b.h / 2 + fs * 0.34, fs, ink, { font: 'bold', spacing: -fs * 0.025 });
}

function navGeometry(b, o, items) {
    const brandH = o.brand ? Math.min(76, Math.max(50, Math.round(b.h * 0.075))) : 0;
    const footerH = o.footer ? Math.min(48, Math.max(32, Math.round(b.h * 0.05))) : 0;
    const navY = b.y + brandH, navH = Math.max(1, b.h - brandH - footerH);
    return { capW: b.w - 16, brandH, footerH, navY, navH, ih: navH / Math.max(1, items.length) };
}

function sideNav(cv, t, b, o) {
    if (b.w > b.h) return tabBar(cv, t, b, o);
    const items = navItems(o), g = navGeometry(b, o, items), capW = g.capW, capR = 18, secs = t.sections || SECTIONS;
    const brandH = g.brandH, footerH = g.footerH, navY = g.navY, ih = g.ih;
    const is = Math.min(50, ih * 0.30), ls = o.labelSize || 32;
    cv.roundRect(b.x, b.y, capW, b.h, capR, t.spine || '#0a0b0f');
    cv.strokeRoundRect(b.x, b.y, capW, b.h, capR, 1, t.panelEdge || '#3A3D44');
    if (o.brand) {
        const logoH = Math.min(48, capW * 0.24, brandH - 12), logoW = logoH * 230 / 64;
        logo(cv, t, { x: b.x + (capW - logoW) / 2, y: b.y + (brandH - logoH) / 2, w: logoW, h: logoH }, {});
        cv.line(b.x + 18, navY, b.x + capW - 18, navY, 1, withAlpha(t.panelEdge || '#3A3D44', 0.72));
    }
    if (o.footer) {
        const fs = Math.min(18, capW * 0.09), label = W.fit(cv, String(o.footer), capW - 20, fs, 'label');
        const fy = b.y + b.h - footerH;
        cv.line(b.x + 18, fy, b.x + capW - 18, fy, 1, withAlpha(t.panelEdge || '#3A3D44', 0.72));
        cv.text(label, b.x + capW / 2, fy + footerH / 2 + fs * 0.36, fs, '#92969E', { align: 'center', font: 'label' });
    }
    items.forEach((it, i) => {
        const y = navY + i * ih, on = i === (o.sel | 0), hue = secs[i % secs.length], fg = on ? SECTION_INK[i % SECTION_INK.length] : '#92969E';
        const tx = on ? b.x + 8 : b.x + 22, tw = capW - (on ? 8 : 32), iy = y + ih * 0.22;
        if (on) {
            cv.roundRect(tx, y + 10, tw, ih - 20, 14, hue);
            punchHole(cv, tx + 20, y + ih / 2, 7, '#ffffff', t.spine);
        } else {
            cv.roundRect(tx, y + 12, tw, ih - 24, 12, withAlpha(hue, 0.12));
            cv.fillRect(tx, y + 26, 4, ih - 52, withAlpha(hue, 0.72));
        }
        vicon(cv, it.vicon, b.x + capW / 2 - is * 0.42, iy, is * 0.88, on ? fg : hue);
        const ts = W.shrink(cv, String(it.label), tw - 24, Math.round(ls * 0.80), 'label', 0.6);
        cv.text(W.fit(cv, String(it.label), tw - 24, ts), b.x + capW / 2 + (on ? 4 : 6), iy + is + ls * 1.38, ts, fg, { align: 'center', font: on ? 'bold' : 'label' });
        if (it.badge && String(it.badge) !== '0') {
            const bx = b.x + capW / 2 + is * 0.72, by = iy + 6;
            cv.circle(bx, by, 21, '#070708'); cv.circle(bx, by, 18, RED);
            cv.text(String(it.badge), bx, by + 8, 22, '#ffffff', { align: 'center', font: 'bold' });
        }
    });
}

// ---- button with a vector icon -------------------------------------------------------------------------------
function setting(cv, t, b, o) {
    const hero = o.vicon === 'wifi', unit = o.size, cy = b.y + b.h / 2;
    const inset = unit, symbol = unit * 1.55, left = b.x + inset;
    const tx = hero ? left : left + symbol + unit * 0.65;
    const room = b.x + b.w - tx - unit * 2 - (hero ? b.h : 0);
    const line = (str, y, size, color, font) => {
        const sz = W.shrink(cv, str, room, size, font, 0.68);
        mid(cv, W.fit(cv, str, room, sz, font), tx, y, sz, color, { font });
    };
    cv.card(b.x, b.y, b.w, b.h, 19, hero ? [[0, '#1b4069'], [1, '#102945']] : [[0, t.panelTop], [1, t.panelBottom]]);
    cv.strokeRoundRect(b.x, b.y, b.w, b.h, 19, 2, hero ? '#335f8a' : t.panelEdge);
    if (o.act) W.chevron(cv, b.x + b.w - unit, cy, unit * 0.7, 'right', 4, t.dim);
    const color = C(t, o.subColor, t.dim);
    if (hero) {
        const g = b.h * 0.76;
        vicon(cv, 'wifi', b.x + b.w - 2 * unit - g, cy - g / 2, g, '#80c6ff');
        line(o.text, cy - b.h * 0.25, unit, '#c2dfff', 'bold');
        line(o.ssid || o.sub, cy + (o.ssid ? 0 : b.h * 0.12), Math.round(unit * 1.38), t.text, 'bold');
        if (o.ssid) line(o.status, cy + b.h * 0.26, unit, color);
    } else {
        vicon(cv, o.vicon, left, cy - symbol / 2, symbol, C(t, o.iconColor, o.vicon === 'warning' ? AMBER : '#b5cbe4'));
        line(o.text, cy - (o.sub ? unit * 0.53 : 0), unit, t.text, 'bold');
        if (o.sub) line(o.sub, cy + unit * 0.58, o.subSize || Math.round(unit * 0.8), color);
    }
}

function vbutton(cv, t, b, o) {
    if (o.style === 'setting') return setting(cv, t, b, o);
    // SCOC Store: precise matte controls with a quiet keyline and no decorative shadow.
    const c = C(t, o.color, o.style === 'primary' ? RED : BLUE), s = o.size || Math.round(b.h * 0.34), r = Math.min(Math.round(b.h * 0.50), 28), pad = Math.min(22, b.h / 2);
    const off = o.disabled;
    if (o.style === 'round') {
        const d = Math.min(b.w, b.h), g = d * 0.44, dx = b.x + (b.w - d) / 2, dy = b.y + (b.h - d) / 2;
        cv.roundRect(dx, dy, d, d, d / 2, off ? t.panelBottom : t.panelTop);
        cv.strokeRoundRect(dx, dy, d, d, d / 2, 1, off ? t.panelEdge : t.accent);
        vicon(cv, o.vicon, b.x + (b.w - g) / 2, b.y + (b.h - g) / 2, g, off ? t.dim : c);
        return;
    }
    if (o.style === 'primary') {
        if (off) {
            cv.roundRect(b.x, b.y, b.w, b.h, r, t.panelBottom);
            cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1, t.panelEdge);
        } else {
            cv.roundRect(b.x, b.y, b.w, b.h, r, c);
            cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1, withAlpha('#ffffff', 0.20));
        }
    } else if (o.style === 'tinted') {
        cv.roundRect(b.x, b.y, b.w, b.h, r, off ? withAlpha(c, 0.06) : withAlpha(c, 0.14));
        cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1, withAlpha(c, off ? 0.18 : 0.55));
    } else {
        cv.roundRect(b.x, b.y, b.w, b.h, r, off ? t.panelBottom : '#1B1D22');
        cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1, off ? t.panelEdge : '#3A3D44');
    }
    const fg = off ? t.dim : o.style === 'primary' ? '#ffffff' : o.style === 'outline' ? t.text : c;
    const hasIcon = !!o.vicon, is0 = Math.round(s * 0.88), gap0 = Math.round(s * 0.42);
    const room = b.w - 2 * pad - (hasIcon ? is0 + gap0 : 0);
    const ts = W.shrink(cv, String(o.text || ''), room, s, 'bold'), text = W.fit(cv, String(o.text || ''), room, ts, 'bold');
    const sp = -ts * 0.015, is = Math.round(ts * 0.88), gap = Math.round(ts * 0.42);
    const tw = cv.textWidth(text, ts, { font: 'bold', spacing: sp }) + (hasIcon ? is + gap : 0), x1 = b.x + (b.w - tw) / 2;
    if (hasIcon) vicon(cv, o.vicon, x1, b.y + (b.h - is) / 2, is, fg);
    cv.text(text, x1 + (hasIcon ? is + gap : 0), b.y + b.h / 2 + ts * 0.34, ts, fg, { font: 'bold', spacing: sp });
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
        const press = i === o.pressed, r = Math.min(18, k.h * 0.28);
        if (k.kind === 'go') {
            cv.roundRect(k.x, k.y, k.w, k.h, r, RED);
            cv.strokeRoundRect(k.x, k.y, k.w, k.h, r, 1, withAlpha('#ffffff', 0.22));
        } else {
            const active = press || (k.text === 'Shift' && o.shift);
            const fill = active ? withAlpha(t.accent, 0.18) : k.kind === 'mod' ? '#242832' : '#171A21';
            cv.roundRect(k.x, k.y, k.w, k.h, r, fill);
            cv.strokeRoundRect(k.x, k.y, k.w, k.h, r, 1, active ? t.accent : '#343943');
        }
        const label = keyLabel(shown(k, o));
        const font = k.kind ? 'bold' : 'label', size = W.shrink(cv, label, k.w - 16, label.length > 2 ? 36 : 46, font);
        cv.text(W.fit(cv, label, k.w - 16, size, font), k.x + k.w / 2, k.y + k.h / 2 + size * 0.35, size, k.kind === 'go' ? '#ffffff' : t.text, { align: 'center', font });
    });
}

// ---- sheet: dims the app area, a crisp flat manual overlay leaf on top ---------------------------------------
function sheet(cv, t, b, o) {
    const a = o.area || { x: 0, y: 0, w: 2880, h: 960 }, r = Math.min(26, o.radius == null ? 18 : o.radius);
    cv.fillRect(a.x, a.y, a.w, a.h, withAlpha(t.spine || '#111317', o.dim == null ? 0.62 : o.dim));
    cv.roundRect(b.x, b.y, b.w, b.h, Math.min(26, r + 8), '#171A21');
    const divY = b.y + Math.round(b.h * (b.h < 360 ? 0.68 : 0.585));
    cv.line(b.x + 28, divY, b.x + b.w - 28, divY, 1, '#3A3D44');
    cv.strokeRoundRect(b.x, b.y, b.w, b.h, Math.min(26, r + 8), '#454B56');
}

const DRAW = { appIcon: appIconEl, chips, appGrid, appList, sideNav, vbutton, keyboard, sheet, hero, logo };

// (the Store: shown is what a key types, store_frame.js's items)
module.exports = { DRAW, keyBoxes, shown, gridView, cardGridView, listView, rightBoxes, navItems, navGeometry };
