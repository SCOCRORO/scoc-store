'use strict';
/**
 * One frame of the Store's renderer screens: the page on top's screen
 * (src/am_screens.js) with its values (src/store_ui.js), drawn by am_gpu.js
 * in design pixels, and what on it can be pressed, in focus order, with
 * where it is: the controller's proxies (src/store_drawn.js), touch and the
 * focus ring use the same list. No I/O (tools/test_screens.js).
 *
 *   frame(model, { textScale, focus, scroll, layout }) -> { screen, rec, items, regions, icons }
 *   layoutOf(model, frame()'s options) -> its items, regions and icons, without drawing (a focus out of view
 *   scrolls as in frame())
 *   dragOf(model, { textScale, scroll, layout }, key) -> what a drag of grid or list key draws (store_drawn.js)
 *   dragFrame(drag, baseLayer, rowsLayer, from, top, textScale) -> one frame of that drag
 *   toward(items, i, dir) -> the item the controller's tilt dir ('N', 'E', 'S', 'W') moves the focus to from item i
 *
 * layout: placement()'s; the iDrive 8 design when null.
 *
 * items: { x, y, w, h, r, label, act (null: a greyed-out button that keeps its place), reveal?, box? }; an item of a grid or
 * list carries box: its grid's or list's box, which bounds where it takes a
 * touch, and while not wholly in view reveal { key, top }: the scroll that
 * shows it.
 * regions: the scrolling grids and lists, { key, x, y, w, h, step, max }.
 * scroll ({ key: rows scrolled, fractional }) is kept by the caller and
 * follows the focus.
 */
const { record } = require('./am_gpu.js');
const { Recorder } = require('./kit_record.js');
const { withAlpha } = require('./kit_canvas.js');
const { theme: kitTheme } = require('./kit_themes.js');
const { view, icons } = require('./store_ui.js');
const { tabCells } = require('./am_widgets.js');
const { gridView, cardGridView, listView, navItems, navGeometry, rightBoxes, keyBoxes, shown } = require('./am_store_widgets.js');
const { compact } = require('./store_compact.js');
const { t } = require('./i18n.js');

let defaultScreens = null;
function screensOf(layout) {
    return layout || (defaultScreens || (defaultScreens = require('./am_screens.js')));
}

/* The part of the design the renderer's box shows: the screens' content
 * (the side menu at x 126 to the right edge, the title at y 114 to the
 * bottom at 840), with a margin. */
const VIEWPORT = { x: 106, y: 100, w: 2754, h: 856 };
const PAGE_DX = 177;                      // a page's content (x 480 to 2840) moved to the middle of x 132 to 2834
const COMPACT_H = 700;                   // a box lower than this gets src/store_compact.js's layout
const FOCUS = '#E4002B';
const FOCUS_INNER = '#F4F4F2';
const EPS = 1e-6;                         // rows: a scrolled row this close to the edge counts as shown
const SIZES = ['rowH', 'tileH', 'size'];  // a layout's own sizes: kept over the values' (made for the design)
const measure = new Recorder(1, 1);       // text widths, as drawn
const frameRec = new Recorder(1, 1);      // reused by frame() and dragFrame()
const rowsRec = new Recorder(1, 1);       // reused by dragOf().draw()
const WORDS = ['text', 'title', 'label', 'empty', 'items'];   // a layout's own words, in the display language
const AFTER_GAP = 24;                     // a text placed after another (opts.after): the room between them

/* The layout for box w x h and its placement: the scale and offset
 * (device = logical * scale + o) and the part of the layout it shows
 * (viewport, logical px). A box under COMPACT_H high (iDrive 7) gets the
 * compact layout made for it at scale 1; a higher one (iDrive 8) the
 * design's VIEWPORT fitted in, centred, on whole device pixels. */
function placement(w, h) {
    if (h < COMPACT_H) {
        return { scale: 1, ox: 0, oy: 0, viewport: { x: 0, y: 0, w, h }, layout: compact(w, h) };
    }
    const scale = Math.min(w / VIEWPORT.w, h / VIEWPORT.h);
    return { scale, ox: Math.round((w - VIEWPORT.w * scale) / 2 - VIEWPORT.x * scale),
        oy: Math.round((h - VIEWPORT.h * scale) / 2 - VIEWPORT.y * scale), viewport: VIEWPORT, layout: null };
}

/* The components in focus order: on a tab its side menu first; on a page
 * its own items, then Back, then the side menu; a confirm step only its
 * buttons, Cancel first. */
function ordered(st, page) {
    const cs = st.components;
    const isNav = (c) => c.name === 'nav' || c.name === 'spine' || c.name === 'bottomNav';
    if (st.name === 'confirm') {
        return ['later', 'now', 'also'].map((n) => cs.find((c) => c.name === n)).filter(Boolean);
    }
    if (!page) {
        if (st.name === 'store' && cs.some((c) => c.name === 'bottomNav')) {
            return ['filter', 'updateAll', 'restartBtn', 'safeModeOff', 'grid', 'bottomNav']
                .map((n) => cs.find((c) => c.name === n)).filter(Boolean);
        }
        if (['installed', 'usb', 'settings'].indexOf(st.name) >= 0 && cs.some((c) => c.name === 'bottomNav')) {
            return [cs.find((c) => c.name === 'bottomNav')].concat(cs.filter((c) => c.name !== 'nav' && c.name !== 'bottomNav'));
        }
        return cs;
    }
    const nav = cs.filter(isNav), back = cs.filter((c) => c.name === 'back');
    return cs.filter((c) => !isNav(c) && c.name !== 'back').concat(back, nav);
}

function itemsOf(st, page) {
    const items = [];
    const regions = [];
    ordered(st, page).forEach((c) => {
        const o = c.opts || {};
        const b = { x: c.x, y: c.y, w: c.w, h: c.h };
        if (o.hidden) {
            return;
        }
        if (c.gpu === 'sideNav') {
            const list = navItems(o);
            const stepped = o.style === 'stepped';
            const g = stepped ? navGeometry(b, o, list) : { capW: b.w - 16, navY: b.y, ih: b.h / Math.max(1, list.length) };
            const ih = g.ih;
            if (stepped) {                         // SCOC Store: offset active tab on the deep-ink navigation spine
                const capW = g.capW, r = 14;
                list.forEach((it, i) => {
                    const active = i === (o.sel | 0);
                    const x = b.x + (active ? 8 : 22);
                    const w = capW - (active ? 8 : 32);
                    items.push({ x, y: g.navY + i * ih + 10, w, h: ih - 20,
                        r, label: it.label, act: it.act, stepped, active });
                });
            } else if (b.w > b.h) {                // branded horizontal section header
                const brandW = o.brand ? Math.min(250, b.w * 0.13) : 0;
                const iw = (b.w - brandW) / Math.max(1, list.length), pad = 5, r = 10;
                list.forEach((it, i) => items.push({ x: b.x + brandW + i * iw + pad, y: b.y, w: iw - 2 * pad, h: b.h,
                    r, label: it.label, act: it.act, nav: o.style === 'bottom' }));
            } else {                               // vertical list
                list.forEach((it, i) => items.push({ x: b.x + 8, y: b.y + i * ih + 10, w: b.w - 24, h: ih - 20, r: 14, label: it.label, act: it.act }));
            }
        } else if (c.gpu === 'vbutton') {
            // a greyed-out button is not pressed; one with keepPlace keeps its place in the focus order (act null)
            if (o.act && (!o.disabled || o.keepPlace)) {
                const round = o.style === 'round';
                items.push(Object.assign({ x: b.x, y: b.y, w: b.w, h: b.h, r: round ? b.w / 2 : Math.min(Math.round(b.h * 0.22), 12), label: o.text || 'Back',
                    act: o.act }, o.disabled ? { act: null, keepPlace: true } : {}));
            }
        } else if (c.gpu === 'hero') {
            // SCOC Store: the featured card opens its app's page
            if (o.act) items.push({ x: b.x, y: b.y, w: b.w, h: b.h, r: 14, label: o.title, act: o.act });
        } else if (c.gpu === 'tabs') {
            const t = tabCells(b, o);
            String(o.items).split(',').forEach((label, i) => items.push({ x: b.x + i * (t.cw + t.gap), y: b.y, w: t.cw, h: b.h, r: 10,
                label: label.trim(), act: (o.acts || [])[i] }));
        } else if (c.gpu === 'appGrid') {
            const g = gridView(b, o);
            const key = `${st.name}.${c.name}`;
            regions.push({ key, x: b.x, y: b.y, w: b.w, h: b.h, step: g.th, max: g.max });
            g.all.forEach((it, k) => {
                const row = Math.floor(k / g.cols);
                const item = { x: b.x + (k % g.cols) * g.tw + 8, y: b.y + (row - g.top) * g.th, w: g.tw - 16, h: g.th - 8, r: 12,
                    label: it.title, act: it.act, box: b };
                if (row < g.top || row + 1 > g.top + g.shown + EPS) {
                    item.reveal = { key, top: row < g.top ? row : row + 1 - g.shown };
                }
                items.push(item);
            });
        } else if (c.gpu === 'appList') {
            if (o.style === 'cards') {
                const g = cardGridView(b, o), key = `${st.name}.${c.name}`;
                regions.push({ key, x: b.x, y: b.y, w: b.w, h: b.h, step: g.th, max: g.max });
                g.all.forEach((it, k) => {
                    const row = Math.floor(k / g.cols), col = k % g.cols;
                    const y = b.y + (row - g.top) * g.th + g.gap / 2;
                    const x = b.x + col * g.tw + g.gap / 2;
                    const out = row < g.top || row + 1 > g.top + g.shown + EPS;
                    const reveal = out ? { key, top: row < g.top ? row : row + 1 - g.shown } : undefined;
                    items.push({ x, y, w: g.tw - g.gap, h: g.th - g.gap, r: 12, label: it.title, act: it.act, reveal, box: b, list: key });
                    if (it.chipAct) {
                        const ch = Math.min(42, (g.th - g.gap) * 0.26), cw = Math.min(g.tw - g.gap - 32,
                            measure.textWidth(it.right.slice(5), 18, { font: 'bold' }) + ch * 1.05);
                        items.push({ x: x + g.tw - g.gap - cw - 14, y: String(it.title || '').indexOf('/') > 0 ? y + 10 : y + g.th - g.gap - ch - 12,
                            w: cw, h: ch, r: 9, label: it.right.slice(5), act: it.chipAct, reveal, box: b, list: key });
                    }
                });
                return;
            }
            const v = listView(b, o);
            const key = `${st.name}.${c.name}`;
            const gap = v.gap;
            regions.push({ key, x: b.x, y: b.y, w: b.w, h: b.h, step: v.rh, max: v.max });
            v.all.forEach((it, k) => {
                const y = b.y + (k - v.top) * v.rh;
                const out = k < v.top || k + 1 > v.top + v.n + EPS;
                const reveal = out ? { key, top: k < v.top ? k : k + 1 - v.n } : undefined;
                items.push({ x: b.x, y, w: b.w, h: v.rh - gap, r: 12, label: it.title, act: it.act, reveal, box: b, list: key });
                if (it.chipAct) {
                    const chip = rightBoxes({ x: b.x, y, w: b.w, h: v.rh - gap }, it, measure, o.ctlK).find((rb) => rb.kind === 'chip');
                    if (chip) {
                        const ch = 72 * (o.ctlK || 1);
                        items.push({ x: chip.x, y: y + (v.rh - gap - ch) / 2, w: chip.w - 12, h: ch, r: 10, label: chip.arg, act: it.chipAct, reveal, box: b,
                            list: key });
                    }
                }
            });
        } else if (c.gpu === 'keyboard') {
            // each key presses what it types now (Shift: capitals, the symbols page: its symbols)
            keyBoxes(b, o).forEach((k) => {
                const key = shown(k, o);
                items.push({ x: k.x, y: k.y, w: k.w, h: k.h, r: 18, label: key, act: { do: 'key', key } });
            });
        }
    });
    return { items: items.filter((it) => it.act || it.keepPlace), regions };
}

/* A layout's options with its words in the display language. */
function translated(opts) {
    const out = Object.assign({}, opts);
    WORDS.filter((k) => typeof out[k] === 'string' && out[k]).forEach((k) => { out[k] = t(out[k]); });
    return out;
}

/* The screen object am_gpu.js draws: the layout's components with the
 * values over their own options (a layout's own SIZES kept) and the kept
 * scroll. A text with opts.after starts at least AFTER_GAP right of the
 * end of that one's text. A shown component with opts.shift ({ name: [dx,
 * dw] }) moves those components right by dx and widens them by dw. */
function screenOf(v, scroll, layout) {
    const def = screensOf(layout).screens.find((s) => s.name === v.screen);
    const components = def.components.map((c) => {
        const valueKey = c.name === 'spine' || c.name === 'bottomNav' ? 'nav' : c.name;
        const opts = Object.assign(translated(c.opts), v.values[valueKey] || {});
        if (def.name === 'store') {
            if (['hero', 'chartPanel', 'spine', 'readinessBar', 'readinessPunch', 'searchBtn'].indexOf(c.name) >= 0) opts.hidden = true;
        }
        const rootTabs = ['store', 'installed', 'usb', 'settings'];
        if (rootTabs.indexOf(def.name) >= 0 && c.name === 'nav') opts.hidden = true;
        if (c.gpu === 'appGrid') {
            opts.cols = 3;
            if (def.name === 'store') { opts.tileH = layout ? 260 : 420; opts.style = 'play'; }
        }
        if (layout) {
            SIZES.filter((k) => c.opts[k] !== undefined).forEach((k) => { opts[k] = c.opts[k]; });
        }
        if (c.gpu === 'appGrid' || c.gpu === 'appList') {
            opts.top = scroll[`${def.name}.${c.name}`] || 0;
        }
        /* SCOC Store discovery: categories live in the upper rail, product
         * discovery occupies the centre, and the five primary destinations
         * stay in a Play Store-style bottom bar. */
        if (!layout) {
            if (def.name === 'store') {
                if (c.name === 'bottomNav') return Object.assign({}, c, { x: 126, y: 842, w: 2714, h: 100,
                    opts: Object.assign({}, opts, { style: 'bottom', brand: '', footer: '' }) });
                if (c.name === 'brandLogo') return Object.assign({}, c, { x: 132, y: 112, w: 270, h: 76, opts });
                if (c.name === 'brandLabel') return Object.assign({}, c, { x: 134, y: 190, w: 270, h: 24, opts });
                if (c.name === 'filter') return Object.assign({}, c, { x: 520, y: 124, w: 2180, h: 70, opts: Object.assign({}, opts, { style: 'underline' }) });
                if (c.name === 'shelfTitle') return Object.assign({}, c, { x: 132, y: 252, w: 1500, h: 64, opts });
                if (c.name === 'shelfSubtitle') return Object.assign({}, c, { x: 132, y: 316, w: 1600, h: 42, opts });
                if (c.name === 'readinessTitle') return Object.assign({}, c, { x: 1720, y: 266, w: 430, h: 48, opts: Object.assign({}, opts, { size: 26, align: 'right' }) });
                if (c.name === 'updateAll') return Object.assign({}, c, { x: 2170, y: 250, w: 320, h: 62, opts: Object.assign({}, opts, { size: 18 }) });
                if (c.name === 'restartBtn' || c.name === 'safeModeOff') return Object.assign({}, c, { x: 2500, y: 250, w: 320, h: 62, opts: Object.assign({}, opts, { size: 18 }) });
                if (c.name === 'searchStatus') return Object.assign({}, c, { x: 132, y: 362, w: 2400, h: 32, opts });
                if (c.name === 'grid') return Object.assign({}, c, { x: 132, y: 400, w: 2610, h: 420, opts });
                if (c.name === 'chartPanel' || c.name === 'hero' || c.name === 'bindingRule') return Object.assign({}, c, { opts: Object.assign({}, opts, { hidden: true }) });
            }
            if (['installed', 'usb', 'settings'].indexOf(def.name) >= 0) {
                if (c.name === 'bottomNav') return Object.assign({}, c, { x: 126, y: 842, w: 2714, h: 100,
                    opts: Object.assign({}, opts, { style: 'bottom', brand: '', footer: '' }) });
                if (c.name === 'brandLogo') return Object.assign({}, c, { x: 132, y: 112, w: 270, h: 76, opts });
                if (c.name === 'brandLabel') return Object.assign({}, c, { x: 134, y: 190, w: 270, h: 24, opts });
                if (def.name === 'settings') {
                    const positions = {
                        unitLabel: [132, 250, 1120, 30], unitPanel: [132, 282, 1120, 132],
                        unit: [164, 306, 1050, 42], versions: [164, 354, 1050, 48],
                        connLabel: [132, 444, 700, 34], connPanel: [132, 484, 1120, 356],
                        access: [148, 492, 1088, 340],
                        reposLabel: [1298, 274, 900, 34], reposPanel: [1290, 322, 1550, 518],
                        repos: [1290, 322, 1550, 518], addRepo: [2490, 250, 350, 62]
                    };
                    const p = positions[c.name];
                    if (p) return Object.assign({}, c, { x: p[0], y: p[1], w: p[2], h: p[3], opts });
                }
                const wide = def.name === 'installed' && ['appsPanel', 'apps', 'svcPanel', 'services'].indexOf(c.name) >= 0 ||
                    def.name === 'usb' && ['usbPanel', 'grid'].indexOf(c.name) >= 0;
                const move = def.name === 'installed' && ['appsLabel', 'appsPanel', 'apps', 'svcLabel', 'svcPanel', 'services'].indexOf(c.name) >= 0 ||
                    def.name === 'usb' && ['usbPanel', 'grid'].indexOf(c.name) >= 0 ||
                    def.name === 'settings' && ['reposLabel', 'reposPanel', 'repos', 'addRepo', 'connLabel', 'connPanel', 'access', 'unitPanel', 'unit', 'versions', 'checkNow', 'restart'].indexOf(c.name) >= 0;
                if (move) return Object.assign({}, c, { x: c.x - 328, w: c.w + (wide ? 250 : 0), opts });
            }
            // a page: the bottom bar (none on a modal one), its content centred where the side menu was
            if (c.name === 'nav' && def.name !== 'confirm' && def.name !== 'type') {
                return Object.assign({}, c, { x: 126, y: 842, w: 2714, h: 100,
                    opts: Object.assign({}, opts, { style: 'bottom', brand: '', footer: '' }) });
            }
            if (c.name === 'nav' || c.name === 'spine') {
                return Object.assign({}, c, { opts: Object.assign({}, opts, { hidden: true }) });
            }
            const rootScreen = ['store', 'installed', 'usb', 'settings'].indexOf(def.name) >= 0;
            return Object.assign({}, c, { x: c.x - (rootScreen ? 0 : PAGE_DX), opts });
        }
        return Object.assign({}, c, { opts });
    });
    const shift = Object.assign({}, ...components.filter((c) => c.opts.shift && !c.opts.hidden).map((c) => c.opts.shift));
    const placed = components.map((c) => (!shift[c.name] ? c
        : Object.assign({}, c, { x: c.x + shift[c.name][0], w: c.w + shift[c.name][1],
            // SCOC Store: [dx, dw, dy, dh], down too (the featured card moves the grid under it)
            y: c.y + (shift[c.name][2] || 0), h: c.h + (shift[c.name][3] || 0) })));
    return { kind: 'gpu', name: def.name, theme: def.theme, bg: 'theme',
        components: placed.map((c) => {
            const a = c.opts.after && placed.find((o) => o.name === c.opts.after);
            const end = a && a.opts.text ? a.x + measure.textWidth(a.opts.text, a.opts.size, { font: a.opts.font }) + AFTER_GAP : 0;
            return end > c.x ? Object.assign({}, c, { x: Math.round(end), w: Math.max(0, c.w - Math.round(end - c.x)) }) : c;
        }) };
}

/* record()'s options for a layout (null: the iDrive 8 design). */
const recordOpts = (layout, textScale) => (layout ? { textScale: textScale || 1, design: layout.design,
    area: { x: 0, y: 0, w: layout.design.w, h: layout.design.h } } : { textScale: textScale || 1, view: 'id8' });

/* A drag of grid or list key, so a drag frame moves its rows without the
 * frame built again: rec, the frame as it is without the grid's or list's
 * rows (what is behind them shows between them); box, step (a row's
 * height), rows (their count), shown (rows the box holds), max (the
 * largest scroll); bar, the grid's scroll bar colour (null: a list, no
 * bar); and draw(from, n): rows from..from+n drawn from 0, 0, n * step
 * high. null when key is not on the screen or has nothing to scroll. */
function dragOf(m, opts, key) {
    const o = opts || {};
    const layout = o.layout || null;
    const st = screenOf(view(m), o.scroll || {}, layout);
    const c = st.components.find((x) => `${st.name}.${x.name}` === key);
    if (!c || (c.gpu !== 'appGrid' && c.gpu !== 'appList') || c.opts.hidden) {
        return null;
    }
    const b = { x: c.x, y: c.y, w: c.w, h: c.h };
    const grid = c.gpu === 'appGrid' || (c.gpu === 'appList' && c.opts.style === 'cards');
    const g = c.gpu === 'appGrid' ? gridView(b, c.opts) : grid ? cardGridView(b, c.opts) : listView(b, c.opts);
    if (g.max <= 0) {
        return null;
    }
    const step = grid ? g.th : g.rh;
    const ro = recordOpts(layout, o.textScale);
    const without = Object.assign({}, st, { components: st.components.map((x) => (x === c
        ? Object.assign({}, c, { opts: Object.assign({}, c.opts, { hidden: true }) }) : x)) });
    const draw = (from, n) => record({ kind: 'gpu', name: st.name, theme: st.theme, bg: 'none',
        components: [Object.assign({}, c, { x: 0, y: 0, h: n * step, opts: Object.assign({}, c.opts, { top: from, bar: false }) })] },
    Object.assign({}, ro, { design: { w: b.w, h: n * step }, area: { x: 0, y: 0, w: b.w, h: n * step }, rec: rowsRec }));
    return { rec: record(without, ro), box: b, step, rows: grid ? g.rows : g.all.length, shown: grid ? g.shown : g.n, max: g.max,
        bar: grid ? withAlpha(kitTheme(st.theme).text, 0.22) : null, draw };
}

/* A frame of a drag (dragOf's d): baseLayer, the layer of d.rec, and
 * rowsLayer, the layer of d.draw(from, n), drawn with the rows at scroll
 * top (rows) in the box, and the grid's scroll bar. */
function dragFrame(d, baseLayer, rowsLayer, from, top, textScale) {
    const b = d.box;
    const r = frameRec.reset();
    r.w = d.rec.w | 0;
    r.h = d.rec.h | 0;
    r.textScale = textScale || 1;
    r.clear([0, 0, 0, 0]);
    r.blit(baseLayer, 0, 0);
    r.clip(b.x, b.y, b.w, b.h);
    r.blit(rowsLayer, b.x, b.y + (from - top) * d.step);
    r.noclip();
    if (d.bar && d.max > 0) {
        const h = b.h * d.shown / d.rows;
        r.roundRect(b.x + b.w - 4, b.y + (b.h - h) * top / d.max, 4, h, 2, d.bar);
    }
    return r;
}

/* frame() without the drawing: what can be pressed and where, the scrolling
 * regions and the pictures. */
function layoutOf(m, opts) {
    const o = opts || {};
    const scroll = o.scroll || {};
    const v = view(m);
    const page = m.stack.length > 1;
    const layout = o.layout || null;
    let st = screenOf(v, scroll, layout);
    let laid = itemsOf(st, page);
    const it = laid.items[o.focus];
    if (it && it.reveal) {
        scroll[it.reveal.key] = it.reveal.top;
        st = screenOf(v, scroll, layout);
        laid = itemsOf(st, page);
    }
    return { st, screen: v.screen, items: laid.items, regions: laid.regions, icons: icons(v, st), values: v.values };
}

function frame(m, opts) {
    const o = opts || {};
    const l = layoutOf(m, o);
    const ro = recordOpts(o.layout || null, o.textScale);
    ro.rec = frameRec;
    const rec = record(l.st, ro);
    const f = l.items[o.focus];
    if (f && !f.reveal) {
        rec.strokeRoundRect(f.x - 5, f.y - 5, f.w + 10, f.h + 10, f.r + 5, 2.5, FOCUS);
        rec.strokeRoundRect(f.x - 2, f.y - 2, f.w + 4, f.h + 4, f.r + 2, 1, FOCUS_INNER);
    }
    return { screen: l.screen, rec, items: l.items, regions: l.regions, icons: l.icons, values: l.values };
}

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/* The item under (x, y) (design px), or -1: a scrolled one where its grid or
 * list shows it. */
function hit(items, x, y) {
    for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if ((!it.box || inside(it.box, x, y)) && inside(it, x, y)) {
            return i;
        }
    }
    return -1;
}

/* The item a tilt of the controller moves the focus to from items[i], of those ahead that way: one in line (sharing
 * some of items[i]'s span across the tilt) first, the nearest ahead and of those the nearest to the side; else one at
 * most as far off to the side as ahead, the nearest with the distance to the side counting double. null when none
 * is. Items out of view count where a scroll puts them. */
function toward(items, i, dir) {
    const cur = items[i];
    if (!cur) {
        return null;
    }
    const across = dir === 'E' || dir === 'W';
    const cx = cur.x + cur.w / 2;
    const cy = cur.y + cur.h / 2;
    let best = null;
    let score = Infinity;
    items.forEach((it, k) => {
        // A fixed bottom destination must not tilt-focus catalogue rows that
        // are currently clipped beneath it; they remain reachable from the grid.
        if (cur.nav && it.reveal) return;
        const dx = it.x + it.w / 2 - cx;
        const dy = it.y + it.h / 2 - cy;
        const ahead = dir === 'E' ? dx : dir === 'W' ? -dx : dir === 'S' ? dy : -dy;
        const side = across ? Math.abs(dy) : Math.abs(dx);
        const inLine = across ? it.y < cur.y + cur.h && cur.y < it.y + it.h : it.x < cur.x + cur.w && cur.x < it.x + it.w;
        const s = inLine ? ahead * 1e4 + side : 1e12 + ahead + 2 * side;
        if (k !== i && ahead > 4 && (inLine || side <= ahead) && s < score) {
            score = s;
            best = k;
        }
    });
    return best;
}

module.exports = { frame, layoutOf, dragOf, dragFrame, hit, placement, toward };
