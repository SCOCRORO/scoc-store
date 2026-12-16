'use strict';
/*
 * Renderer screens drawn into kit_record.js command streams for mgu-render.
 *
 * screen = { kind: 'gpu', name, theme: kit theme id, bg: 'theme' | 'none' | '#rrggbb',
 *            bgArea?: 'app' (bg fills only the head unit's app area),
 *            components: [ { name, rtype: 'gpu', gpu: <am_elements.js type>, x, y, w, h, opts: {...} } ] }
 */
const { Recorder } = require('./kit_record.js');
const { theme: kitTheme } = require('./kit_themes.js');
const { withAlpha } = require('./kit_canvas.js');
const E = require('./am_elements.js');
const W = require('./am_widgets.js');
const S = require('./am_store_widgets.js');
const Q = require('./store_elements.js');

// element box -> kit call. o = options with defaults filled in
const DRAW = Object.assign({
    text: (cv, t, b, o) => {
        const c = t[o.color] || o.color || t.text;
        const s = String(o.text || ''), sp = o.spacing != null ? o.spacing
            : o.font === 'bold' && o.size >= 34 ? -o.size * 0.022 : 0;
        if (!o.wrap) {
            const size = W.shrink(cv, s, b.w, o.size, o.font, 0.68);
            return cv.text(W.fit(cv, s, b.w, size, o.font), o.align === 'center' ? b.x + b.w / 2 : o.align === 'right' ? b.x + b.w : b.x,
                b.y + size * 0.8, size, c, { font: o.font, align: o.align, spacing: sp });
        }
        // wrapped (left aligned): each line of the text a paragraph, as many lines as the box holds; o.lead a first
        // paragraph in o.leadColor
        let y = b.y;
        const paras = s.split('\n').map((p) => [p, c]);
        if (o.lead) paras.unshift([o.lead, t[o.leadColor] || o.leadColor || c]);
        for (const [para, pc] of paras) {
            const room = Math.floor((b.y + b.h - y) / (o.size * 1.25));
            if (room < 1) break;
            y += Math.max(1, W.wrap(cv, para, b.x, y, b.w, o.size, pc, room, o.font)) * o.size * 1.25;
        }
    },
    rect: (cv, t, b, o) => {
        const r = Math.min(o.radius || 0, b.w / 2, b.h / 2, 16);
        if (!o.glass) {
            if (o.color === 'none' || o.color === '#00000000') return;
            return cv.roundRect(b.x, b.y, b.w, b.h, r, t[o.color] || o.color || t.panelTop);
        }
        if (o.accent === 'scoc') {
            cv.roundRect(b.x, b.y, b.w, b.h, r, t.panelTop || '#171A21');
            cv.fillRect(b.x + b.w - Math.max(5, Math.round(b.h * 0.045)), b.y + r, Math.max(5, Math.round(b.h * 0.045)), Math.max(1, b.h - r * 2), t.accent || '#0066B1');
        } else {
            cv.card(b.x, b.y, b.w, b.h, r, [[0, t.panelTop], [Math.min(0.22, 40 / b.h), t.panel], [1, t.panelBottom]]);
        }
        cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1.5, t[o.edge] || o.edge || t.panelEdge || '#3A3D44');
    },
}, W.DRAW, S.DRAW, Q.DRAW);

const DEFAULTS = Object.create(null);
const COLOR_KEYS = Object.create(null);
Object.keys(E.ELEMENTS).forEach((k) => {
    DEFAULTS[k] = E.defaults(k);
    COLOR_KEYS[k] = E.ELEMENTS[k].fields.filter((f) => f.kind === 'color').map((f) => f.key);
});

/**
 * Record one frame of a renderer screen. opts: { textScale (device px per design px),
 * view (head unit 'id8' | 'id7': where its app area is), design ({ w, h }: the layout's size,
 * DESIGN when absent), area (the app area there, view's when absent), rec (Recorder to reuse) }.
 */
function record(st, opts = {}) {
    const tg = opts.design || E.DESIGN, t = kitTheme(st.theme), area = opts.area || E.appArea(opts.view);
    const rec = opts.rec ? opts.rec.reset() : new Recorder(tg.w, tg.h, { textScale: opts.textScale || 1 });
    rec.w = tg.w | 0; rec.h = tg.h | 0; rec.textScale = opts.textScale || 1; rec.errors = null;
    rec.clear([0, 0, 0, 0]);
    if (st.bg !== 'none') {
        const a = st.bgArea === 'app' ? area : { x: 0, y: 0, w: tg.w, h: tg.h };
        rec.fillRect(a.x, a.y, a.w, a.h, st.bg && st.bg !== 'theme' ? st.bg : t.bg);
        const navC = (st.components || []).find((c) => (c.name === 'nav' || c.name === 'spine') && !(c.opts && (c.opts.hidden || c.opts.style === 'bottom')));
        if (navC && (!st.bg || st.bg === 'theme')) {
            const secs = t.sections || ['#0066B1', '#0066B1', '#0066B1', '#0066B1'];
            const hue = secs[(navC.opts && navC.opts.sel | 0) % secs.length] || t.accent;
            if (navC.w > navC.h) {
                const sx = a.x + 8, sy = a.y + 6, sw = a.w - 16, sh = Math.max(40, navC.y - sy);
                rec.roundRect(sx, sy, sw, sh, 14, t.sheet || '#111317');
                rec.strokeRoundRect(sx, sy, sw, sh, 14, 1, t.panelEdge || '#3A3D44');
                rec.fillRect(sx + 14, sy + sh - 3, sw - 28, 3, hue);
            } else {
                // Compact ID7 pages have a shorter toolbar than Store's readiness strip.
                // Start their reading leaf below the title/actions, not through the section heading.
                const compact = navC.opts && navC.opts.style === 'stepped';
                const sx = navC.x + navC.w - 16, sy = compact && st.name !== 'store' ? 78 : 102;
                const sw = 2856 - sx, sh = compact ? Math.max(40, tg.h - sy - 14) : 750;
                rec.roundRect(sx, sy, sw, sh, 16, t.sheet || '#111317');
                rec.strokeRoundRect(sx, sy, sw, sh, 16, 1, t.panelEdge || '#3A3D44');
                rec.fillRect(sx, sy + 16, 4, sh - 32, hue);
            }
        }
    }
    (st.components || []).forEach((c) => {
        const def = E.ELEMENTS[c.gpu];
        if (!def || !DRAW[c.gpu] || (c.opts && c.opts.hidden)) return;
        const o = Object.assign({}, DEFAULTS[c.gpu], c.opts || {});
        const ck = COLOR_KEYS[c.gpu];
        for (let j = 0; j < ck.length; j++) if (!o[ck[j]]) delete o[ck[j]];
        o.smooth = false;
        o.area = area;                          // the head unit's app area (a sheet dims only that, never the HMI's menus)
        const b = { x: c.x || 0, y: c.y || 0, w: c.w || 0, h: c.h || 0 };
        try { DRAW[c.gpu](rec, t, b, o); } catch (e) {
            rec.errors = (rec.errors || []).concat(`${c.name}: ${e.message}`);
            rec.strokeRoundRect(b.x, b.y, Math.max(b.w, 40), Math.max(b.h, 40), 4, 3, '#E4002B');
            rec.text(`${c.name}: ${e.message}`, b.x + 8, b.y + 30, 22, '#E4002B');
        }
    });
    return rec;
}

module.exports = { record };
