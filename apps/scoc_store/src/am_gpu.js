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
        if (!o.wrap) return cv.text(W.fit(cv, o.text, b.w, o.size, o.font), o.align === 'center' ? b.x + b.w / 2 : o.align === 'right' ? b.x + b.w : b.x,
            b.y + o.size * 0.8, o.size, c, { font: o.font, align: o.align });
        // wrapped (left aligned): each line of the text a paragraph, as many lines as the box holds; o.lead a first
        // paragraph in o.leadColor
        let y = b.y;
        const paras = String(o.text).split('\n').map((p) => [p, c]);
        if (o.lead) paras.unshift([o.lead, t[o.leadColor] || o.leadColor || c]);
        for (const [para, pc] of paras) {
            const room = Math.floor((b.y + b.h - y) / (o.size * 1.25));
            if (room < 1) break;
            y += Math.max(1, W.wrap(cv, para, b.x, y, b.w, o.size, pc, room, o.font)) * o.size * 1.25;
        }
    },
    rect: (cv, t, b, o) => {
        const r = Math.min(o.radius || 0, b.w / 2, b.h / 2);
        if (!o.glass) return cv.roundRect(b.x, b.y, b.w, b.h, r, t[o.color] || o.color || t.panelTop);
        if (o.accent === 'scoc') {
            cv.rampRect(b.x, b.y, b.w, b.h, r, ['#161820', '#0b0d12'], b.x, b.w);
            const sw = Math.max(12, Math.round(b.h * 0.19)), lean = b.h * Math.tan(14 * Math.PI / 180);
            const sx = b.x + b.w - r - sw * 3 - lean - 6;
            cv.clip(b.x, b.y, b.w, b.h);
            ['#0066b1', '#00a0e9', '#e4002b'].forEach((c, i) => {
                const x0 = sx + i * sw;
                cv.quad([[x0 + lean, b.y], [x0 + lean + sw, b.y], [x0 + sw, b.y + b.h], [x0, b.y + b.h]], withAlpha(c, 0.55));
            });
            cv.noclip();
            cv.card(b.x, b.y, b.w, b.h, r, [[0, withAlpha('#000000', 0)], [1, withAlpha('#000000', 0.32)]]);
        } else {
            cv.card(b.x, b.y, b.w, b.h, r, [[0, withAlpha('#ffffff', 0.075)], [0.45, withAlpha('#ffffff', 0.038)], [1, withAlpha('#ffffff', 0.02)]]);
        }
        cv.line(b.x + r, b.y + 1, b.x + b.w - r, b.y + 1, 1, withAlpha('#ffffff', 0.22));
        cv.strokeRoundRect(b.x, b.y, b.w, b.h, r, 1.5, t[o.edge] || o.edge || withAlpha('#ffffff', 0.13));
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
        // SCOC Store: the page lit by two soft glows of the brand's colours, top left and bottom right
        if (t.glow && (!st.bg || st.bg === 'theme')) {
            rec.clip(a.x, a.y, a.w, a.h);
            [[0.16, 0.0, 0.62, t.glow[0]], [0.92, 1.05, 0.55, t.glow[1]]].forEach(([fx, fy, fr, c]) => {
                const cx = a.x + a.w * fx, cy = a.y + a.h * fy, r = a.h * fr;
                // many faint discs, each smaller: a smooth falloff, no rings
                for (let i = 0; i < 16; i++) rec.circle(cx, cy, r * (1 - i / 16), withAlpha(c, 0.011));
            });
            rec.noclip();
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
            rec.strokeRoundRect(b.x, b.y, Math.max(b.w, 40), Math.max(b.h, 40), 4, 3, '#ff3030');
            rec.text(`${c.name}: ${e.message}`, b.x + 8, b.y + 30, 22, '#ff3030');
        }
    });
    return rec;
}

module.exports = { record };
