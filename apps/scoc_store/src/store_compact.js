'use strict';
/**
 * SCOC Store OEM cockpit layout for compact displays (iDrive 7). Uses the
 * same horizontal section header and dark instrument-panel surfaces as ID8.
 */

const M = 14;                 // outer margin: focus-ring room
const NAV_ITEMS = 'Store, grid\nInstalled, check\nSearch, search\nUSB, usb\nSettings, gear';
const TEXT = 'text';
const DIM = 'dim';
const AMBER = '#E2A33A';
const BLUE = '#0066B1';
const RED = '#E4002B';

const el = (name, gpu, x, y, w, h, opts, onTap) => Object.assign({ name, rtype: 'gpu', gpu, x: Math.round(x), y: Math.round(y),
    w: Math.round(w), h: Math.round(h), opts }, onTap ? { onTap } : {});
const text = (name, x, y, w, h, t, size, font, color, extra) => el(name, 'text', x, y, w, h,
    Object.assign({ text: t, size, font: font || 'label', align: 'left', color: color || TEXT }, extra || {}));
const button = (name, x, y, w, h, t, style, size, extra) => el(name, 'vbutton', x, y, w, h,
    Object.assign({ text: t, vicon: '', style: style || 'outline', size }, extra || {}), `event:${name}`);

function compact(BOX_W, H) {
    // The design's content starts at X; every screen moves it to the box's left margin (screen below), so the
    // design is the box plus that shift wide, and its right edge lands on the box's.
    const X = 220;
    const W = BOX_W + X - M;
    const R = W - M - 4;
    const B = H - M - 14;
    const ROOT_B = B - 70;          // reserve a fixed bottom navigation rail on root destinations
    const CW = R - X;
    /* The design's nav: hidden on the bar's destinations (they have their
     * bottomNav) and on a modal screen (confirm, type); a page's bottom bar.
     * A page starts at the top, with no room kept for a header bar. */
    const ROOTS = ['store', 'installed', 'usb', 'settings'];
    const ROOT_K = (70 + ROOT_B * 0.84 - M) / ROOT_B;
    const screen = (name, sel, components) => {
        const page = ROOTS.indexOf(name) < 0 && name !== 'confirm';
        const spine = el('spine', 'sideNav', X, 554, CW - 6, 90, { items: NAV_ITEMS, sel, style: 'bottom',
            hidden: !page || name === 'type' });
        return { kind: 'gpu', name, theme: 'scoc', bg: 'theme', components: [spine].concat(components).map((c) => {
            const x = Math.max(M, c.x - (X - M));
            // content from just left of X keeps its right edge; the brand, left of it, its size
            const w = Math.min(c.x >= X - 20 ? c.w - (x - (c.x - (X - M))) : c.w, BOX_W - M - x);
            const bar = c === spine || c.name === 'bottomNav';
            const scaled = name !== 'confirm' || bar;
            // a destination's content from the top down to where it ended under the old header bar
            const k = !bar && ROOTS.indexOf(name) >= 0 ? ROOT_K : 0.84;
            const h = scaled ? Math.max(1, Math.round(c.h * k)) : c.h;
            const y = scaled ? Math.round((bar || !page && k === 0.84 ? 70 : M) + c.y * k) : 70 + c.y;
            return Object.assign({}, c, { x, y, w, h,
                opts: c.name === 'bindingRule' ? Object.assign({}, c.opts, { hidden: true }) : c.opts });
        }) };
    };

    const HEAD = M + 62;
    const title = (t, x) => text('title', x === undefined ? X : x, M + 4, 620, 56, t, 46, 'bold');
    const status = (name, x, w, color) => text(name, x, M + 22, w, 28, '', 22, 'label', color || DIM);
    const after = (name, x, w, color) => text(name, x, M + 22, w, 28, '', 22, 'label', color || DIM, { after: 'title' });
    const back = () => el('back', 'vbutton', X, M, 64, 64, { text: '', vicon: 'back', style: 'round', color: '#F4F4F2' }, 'event:back');
    const BTN_H = 80;
    const GRID_Y = HEAD + 90;  // below readiness bar, filters and search term
    const grid = (rank) => el('grid', 'appGrid', X - 8, GRID_Y, CW + 12, B - GRID_Y, { items: '', cols: 3, tileH: 105,
        style: 'rows', rank: !!rank, titleSize: 25, subSize: 19, empty: '' });
    const HERO_H = 136;
    const hero = () => el('hero', 'hero', X, GRID_Y + 2, CW, HERO_H, { hidden: true,
        shift: { grid: [0, 0, HERO_H + 12, -(HERO_H + 12)], chartPanel: [0, 0, HERO_H + 12, -(HERO_H + 12)] } }, 'event:hero');
    const chartPanel = () => el('chartPanel', 'rect', X - 4, GRID_Y, CW + 4, B - GRID_Y, { hidden: true, color: 'none', radius: 24 });
    const LIST = { rowH: 85, titleSize: 26, subSize: 20, ctlK: 0.82 };
    const list = (name, x, y, w, h, extra) => el(name, 'appList', x, y, w, h, Object.assign({ items: '' }, LIST, extra || {}));

    const HB_W = 340;
    const HB_H = 72;
    const restartNow = (x, shift) => button('restartNow', x, M + 2, HB_W, HB_H, 'Restart now', 'primary', 26,
        { vicon: 'refresh', color: RED, hidden: true, shift });

    const FILTER_W = 420;
    const SEARCH_X = 266 + FILTER_W + 28;
    const SEARCH_W = W - SEARCH_X - 24;
    // two whole rows of cards down to the bottom bar (a drag scrolls by whole rows)
    const STORE_TILE_H = Math.floor(Math.round((ROOT_B - 205) * ROOT_K) / 2);
    const STORE_GRID_H = 2 * STORE_TILE_H;
    const store = screen('store', 0, [
        el('brandLogo', 'logo', 14, 8, 180, 50, { color: 'text' }),
        text('brandLabel', 14, 54, 180, 20, 'STORE', 14, 'bold', DIM),
        el('filter', 'tabs', 430, 10, W - 450, 62, { items: 'For you,New,Apps,Tools,Updates', sel: 0, style: 'underline', size: 19 }),
        // the page's buttons on the driver's side (the left), the shelf's title at the far end
        text('shelfTitle', X + 740, 92, R - X - 740, 48, 'Discover apps for your BMW', 34, 'bold', TEXT, { align: 'right' }),
        text('shelfSubtitle', X + 740, 136, R - X - 740, 32, 'Explore apps, upgrades and tools for your iDrive', 18, 'label', DIM,
            { align: 'right' }),
        el('bindingRule', 'rect', 242, 0, 4, H, { color: 'accent', radius: 0, hidden: true }),
        el('readinessBar', 'rect', 266, 26, W - 266 - 34, 76, { color: 'panel', radius: 10, hidden: true }),
        el('readinessPunch', 'rect', 286, 46, 24, 24, { color: 'accent', radius: 12, hidden: true }),
        text('readinessTitle', 308, 38, 380, 40, '', 24, 'bold', TEXT, { hidden: true }),
        button('updateAll', X, 96, 340, 64, 'Update all ({0})', 'primary', 23,
            { vicon: 'arrowDown', color: RED }),
        button('searchBtn', W - 480, 34, 180, 46, 'Search', 'outline', 17, { hidden: true }),
        button('restartBtn', X, 96, 340, 64, 'Restart now', 'primary', 23,
            { vicon: 'refresh', color: RED, shift: { updateAll: [356, 0] } }),
        button('safeModeOff', X, 96, 340, 64, 'Leave safe mode', 'primary', 20,
            { vicon: 'unlock', color: RED, hidden: true, shift: { updateAll: [356, 0] } }),
        text('searchStatus', 14, 176, W - 40, 28, '', 16, 'label', BLUE),
        el('hero', 'hero', X, 205, CW, 1, { hidden: true }),
        el('chartPanel', 'rect', X - 4, 205, CW + 4, 320, { color: 'none', radius: 18, hidden: true }),
        el('grid', 'appGrid', X - 8, 205, CW + 12, STORE_GRID_H / ROOT_K, { items: '', cols: 3, tileH: STORE_TILE_H, style: 'play', titleSize: 24, subSize: 18, empty: '' }),
        el('bottomNav', 'sideNav', X, 554, CW - 6, 90, { items: NAV_ITEMS, sel: 0, style: 'bottom' })
    ]);

    const USB_Y = HEAD + 10;   // the stick's panel right under the title
    const usb = screen('usb', 2, [
        el('brandLogo', 'logo', 14, 8, 180, 50, { color: 'text' }),
        text('brandLabel', 14, 54, 180, 20, 'STORE', 14, 'bold', DIM),
        title('USB', 430),
        after('subtitle', X + 130, CW - 130),
        el('usbDevicePanel', 'rect', X - 4, USB_Y, CW + 4, 72, { glass: true, radius: 14 }),
        el('usbDeviceIcon', 'appIcon', X + 12, USB_Y + 12, 48, 48,
            { vicon: 'usb', kind: 'service', colors: '#171A21,#111317', glyphColor: '#00A0E9' }),
        text('usbDeviceLabel', X + 76, USB_Y + 6, 300, 18, 'USB', 13, 'bold', DIM),
        text('usbDeviceName', X + 76, USB_Y + 27, 560, 30, '', 22, 'bold', TEXT),
        text('usbDeviceMeta', R - 330, USB_Y + 25, 300, 28, '', 17, 'label', DIM, { align: 'right' }),
        el('usbPanel', 'rect', X - 4, USB_Y + 82, CW + 4, ROOT_B - USB_Y - 82, { color: 'none', radius: 14 }),
        el('grid', 'appGrid', X - 8, USB_Y + 82, CW + 12, ROOT_B - USB_Y - 82, { items: '', cols: 3,
            tileH: Math.floor((ROOT_B - USB_Y - 82) * ROOT_K / 2),
            style: 'play', rank: true, titleSize: 25, subSize: 19, empty: '' }),
        el('bottomNav', 'sideNav', X, 554, CW - 6, 90, { items: NAV_ITEMS, sel: 2, style: 'bottom' })
    ]);

    // Installed: Apps or Tools (instTabs), one list of tall cards down to the bottom bar
    const INST_Y = HEAD + 58;
    const INST_BTN_X = 1120;
    const installed = screen('installed', 1, [
        el('brandLogo', 'logo', 14, 8, 180, 50, { color: 'text' }),
        text('brandLabel', 14, 54, 180, 20, 'STORE', 14, 'bold', DIM),
        title('Installed', 430),
        // the page's buttons on the driver's side, after the title
        after('subtitle', X + 240, INST_BTN_X - 20 - (X + 240)),
        button('updateAll', INST_BTN_X, M + 2, HB_W, HB_H, '', 'primary', 26, { vicon: 'arrowDown', color: RED }),
        restartNow(INST_BTN_X, { updateAll: [HB_W + 16, 0] }),
        el('instTabs', 'tabs', X, HEAD - 2, 640, 62, { items: 'Apps,Tools', sel: 0, style: 'underline', size: 25 }),
        // the design's section labels and second list, unused here
        text('appsLabel', X, INST_Y, 10, 10, 'APPS', 19, 'bold', TEXT, { hidden: true }),
        text('svcLabel', X, INST_Y, 10, 10, 'HEAD-UNIT TOOLS', 19, 'bold', TEXT, { hidden: true }),
        el('svcPanel', 'rect', X, INST_Y, 10, 10, { hidden: true }),
        list('services', X, INST_Y, 10, 10, { hidden: true }),
        el('appsPanel', 'rect', X, INST_Y, CW, ROOT_B - INST_Y, { color: 'none', radius: 14 }),
        list('apps', X, INST_Y, CW, ROOT_B - INST_Y, { rowH: 168, style: 'cards', titleSize: 32, subSize: 23, ctlK: 0.9,
            empty: 'No apps installed' }),
        el('bottomNav', 'sideNav', X, 554, CW - 6, 90, { items: NAV_ITEMS, sel: 1, style: 'bottom' })
    ]);

    // Settings: Access down the left, the sources (two columns) on the right, both lists down to the bottom bar;
    // the head unit beside the title, Add source with the page's buttons
    const leftW = Math.round(CW * 0.42);
    const rx = X + leftW + 24;
    const rw = R - rx;
    const SET_BTN_H = 72;
    const ADD_W = 280;
    const CHK_W = 270;
    const RST_W = 340;
    // Check now and Add source on the driver's side, after the title; Restart head unit at the far end
    const BTNS_X = 700;
    const COL_Y = HEAD + 40;
    const settings = screen('settings', 3, [
        el('brandLogo', 'logo', 14, 8, 180, 50, { color: 'text' }),
        text('brandLabel', 14, 54, 180, 20, 'STORE', 14, 'bold', DIM),
        text('title', 430, M + 7, 620, 56, 'Settings', 46, 'bold'),
        text('note', BTNS_X + CHK_W + ADD_W + 48, M + 8, R - RST_W - 20 - (BTNS_X + CHK_W + ADD_W + 48), 56, '', 19, 'label', AMBER,
            { wrap: true }),
        el('unitPanel', 'rect', X, M, 10, 10, { color: 'none', hidden: true }),
        text('unitLabel', X, M, 10, 10, 'HEAD UNIT', 19, 'bold', TEXT, { hidden: true }),
        button('checkNow', BTNS_X, M, CHK_W, SET_BTN_H, 'Check now', 'outline', 26, { vicon: 'refresh' }),
        button('addRepo', BTNS_X + CHK_W + 14, M, ADD_W, SET_BTN_H, 'Add source', 'tinted', 26, { vicon: 'plus', color: RED }),
        button('restart', R - RST_W, M, RST_W, SET_BTN_H, 'Restart head unit', 'tinted', 26, { vicon: 'power', color: RED }),
        text('connLabel', X + 4, HEAD + 12, 300, 24, 'ACCESS', 19, 'bold', TEXT),
        text('unit', X + 150, HEAD + 12, leftW - 154, 24, '', 18, 'label', DIM, { align: 'right' }),
        el('connPanel', 'rect', X, COL_Y, leftW, ROOT_B - COL_Y, { glass: true, radius: 14 }),
        list('access', X + 12, COL_Y + 8, leftW - 24, ROOT_B - COL_Y - 16, { rowH: 112, style: 'grouped', valueRight: true,
            titleSize: 29, subSize: 23, ctlK: 0.95 }),
        text('reposLabel', rx + 4, HEAD + 12, rw, 24, 'SOURCES', 19, 'bold', TEXT),
        text('versions', rx + 160, HEAD + 12, rw - 164, 24, '', 18, 'label', DIM, { align: 'right' }),
        el('reposPanel', 'rect', rx, COL_Y, rw, ROOT_B - COL_Y, { color: 'none', radius: 14 }),
        list('repos', rx, COL_Y, rw, ROOT_B - COL_Y, { rowH: 168, cols: 2, style: 'cards', titleSize: 32, subSize: 23, ctlK: 0.9, empty: '' }),
        el('bottomNav', 'sideNav', X, 554, CW - 6, 90, { items: NAV_ITEMS, sel: 4, style: 'bottom' })
    ]);

    // a page's actions in a panel on the driver's side (the left), its content beside it
    const PW = 470;
    const px = X;
    const cx = X + PW + 24;
    const lw = R - cx;
    const ix = X + 216;
    const PT = M + 168;
    const PH = B - PT;
    const appSecondaryY = PT + PH - 18 - BTN_H;
    const appPrimaryY = appSecondaryY - 12 - BTN_H;
    const INFO_H = 196;
    const app = screen('app', 0, [
        back(),
        el('icon', 'appIcon', X + 76, M, 120, 120, { vicon: '', colors: '#171A21,#111317' }),
        text('name', ix, M + 18, R - ix, 58, '', 54, 'bold'),
        text('author', ix, M + 80, R - ix, 28, '', 24, 'label', DIM),
        el('facts', 'chips', ix, M + 116, R - ix, 42, { items: '' }),
        el('infoPanel', 'rect', cx, PT, lw, INFO_H, { glass: true, radius: 24 }),
        el('errorPanel', 'rect', cx, PT, lw, INFO_H, { glass: true, radius: 24, hidden: true }),
        el('errorAccent', 'rect', cx + 24, PT, lw - 48, 3, { color: RED, radius: 2, hidden: true }),
        text('desc', cx + 24, PT + 22, lw - 48, INFO_H - 42, '', 26, 'label', TEXT, { wrap: true }),
        text('problem', cx + 4, PT + INFO_H + 14, lw - 8, 90, '', 25, 'label', AMBER, { wrap: true }),
        // Start with the car, between the description and the problem, which it moves down
        el('startPanel', 'rect', cx, PT + INFO_H + 14, lw, LIST.rowH + 14, { glass: true, radius: 24, hidden: true }),
        list('startRow', cx + 12, PT + INFO_H + 21, lw - 24, LIST.rowH, { style: 'grouped', hidden: true,
            shift: { problem: [0, 0, LIST.rowH + 26, 0] } }),
        el('panel', 'rect', px, PT, PW, PH, { glass: true, radius: 24 }),
        el('releaseDivider', 'rect', px + 24, PT + 88, PW - 48, 1, { color: '#343943', radius: 1 }),
        text('instLabel', px + 24, PT + 16, 200, 26, '', 20, 'label', DIM),
        text('instValue', px + 24, PT + 42, 200, 46, '', 38, 'num'),
        text('availLabel', px + 236, PT + 16, 212, 26, '', 20, 'label', DIM),
        text('availValue', px + 236, PT + 42, 212, 46, '', 38, 'num', BLUE),
        text('note1', px + 24, PT + 98, PW - 48, 28, '', 21, 'label', DIM),
        text('note2', px + 24, PT + 126, PW - 48, 28, '', 21, 'label', DIM),
        text('note3', px + 24, PT + 154, PW - 48, 28, '', 21, 'label', AMBER),
        el('progress', 'progress', px + 24, appPrimaryY - 96, PW - 48, 84, { label: '', right: '', sub: '', value: 0, percent: false,
            size: 23, hidden: true }),
        button('primary', px + 24, appPrimaryY, PW - 48, BTN_H, '', 'primary', 27, { vicon: 'arrowDown', color: RED }),
        button('secondary', px + 24, appSecondaryY, PW - 48, BTN_H, '', 'outline', 26, { vicon: 'trash' })
    ]);

    const SW = Math.min(1120, CW);
    const SH = 280;
    const sx = X + (CW - SW) / 2;
    const sy = (H - SH) / 2;
    const BW = (SW - 100) / 2;
    const confirm = screen('confirm', 0, [
        el('sheet', 'sheet', sx, sy, SW, SH, { radius: 26 }),
        el('icon', 'appIcon', sx + 36, sy + 26, 88, 88, { vicon: '', colors: '#171A21,#111317' }),
        text('title', sx + 146, sy + 26, SW - 186, 44, '', 36, 'bold'),
        text('text', sx + 146, sy + 76, SW - 186, 60, '', 24, 'label', DIM, { wrap: true }),
        button('also', sx + 146, sy + 138, SW - 186, 60, '', 'outline', 24, { vicon: 'trash', hidden: true }),
        button('now', sx + 36, sy + SH - 96, BW, 72, '', 'primary', 26, { color: RED }),
        button('later', sx + 56 + BW, sy + SH - 96, BW, 72, 'Cancel', 'outline', 26),
        text('note', sx + 36, sy + SH - 22, SW - 72, 20, '', 18, 'label', DIM, { align: 'center' })
    ]);

    const QR_PW = 430;
    const qx = R - QR_PW;
    const sw = qx - ix - 24;
    // the panel's line above its button (a code's status)
    const codeNoteY = B - BTN_H - 14 - 12 - 56;
    const source = screen('source', 3, [
        back(),
        el('icon', 'appIcon', X + 76, M, 120, 120, { vicon: 'lock', kind: 'service', colors: '#171A21,#111317' }),
        text('name', ix, M + 18, sw, 52, '', 48, 'bold'),
        text('state', ix, M + 74, sw, 30, '', 25, 'label', DIM),
        el('facts', 'chips', ix, M + 112, sw, 42, { items: [] }),
        text('sourceDiagLabel', X + 4, M + 144, qx - X - 32, 18, 'Error', 14, 'bold', AMBER, { hidden: true }),
        el('sourceDetailsPanel', 'rect', X, M + 164, qx - X - 24, B - BTN_H - 24 - M - 164, { glass: true, radius: 24 }),
        text('sourceDetailsMeta', X + 20, M + 184, qx - X - 64, B - BTN_H - 64 - M - 164, '', 25, 'label', TEXT, { wrap: true }),
        el('sourceDiagPanel', 'rect', X, M + 164, qx - X - 24, B - BTN_H - 24 - M - 164, { glass: true, radius: 24, hidden: true }),
        text('desc', X + 20, M + 184, qx - X - 64, B - BTN_H - 64 - M - 164, '', 25, 'label', TEXT, { wrap: true }),
        button('remove', X, B - BTN_H, 400, BTN_H, 'Remove', 'outline', 26, { vicon: 'trash' }),
        el('panel', 'rect', qx, M, QR_PW, B - M, { glass: true, radius: 24 }),
        el('sourceStatusPanel', 'rect', qx, M, QR_PW, B - M, { glass: true, radius: 24 }),
        text('sourceStatus', qx + 20, M + 70, QR_PW - 40, 56, '', 38, 'bold', '#3BE37A'),
        text('sourceStatusMeta', qx + 20, M + 150, QR_PW - 40, 180, '', 24, 'label', DIM, { wrap: true }),
        text('appLabel', qx + 20, M + 16, QR_PW - 40, 34, '', 25, 'bold'),
        el('appQr', 'qr', qx + 30, M + 60, QR_PW - 60, QR_PW - 60, { text: '' }),
        text('appUrl', qx + 20, B - 40, QR_PW - 40, 26, '', 17, 'label', DIM),
        // an https source's codes in the panel, Add licence code at its foot
        list('codes', qx + 12, M + 12, QR_PW - 24, codeNoteY - 8 - M - 12, { style: 'grouped', rowH: 76, empty: '' }),
        text('codeNote', qx + 20, codeNoteY, QR_PW - 40, 56, '', 21, 'label', AMBER, { wrap: true }),
        button('addCode', qx + 20, B - BTN_H - 14, QR_PW - 40, BTN_H, 'Add licence code', 'outline', 25, { vicon: 'plus', hidden: true })
    ]);
    // an offer: what it is on the left, Scan to buy over its buyUrl's QR code, and Enter licence code, in the panel on the right
    const offer = screen('offer', 0, [
        back(),
        el('icon', 'appIcon', X + 76, M, 120, 120, { vicon: '', colors: '#171A21,#111317' }),
        text('name', ix, M + 18, sw, 58, '', 54, 'bold'),
        text('author', ix, M + 80, sw, 28, '', 24, 'label', DIM),
        el('facts', 'chips', ix, M + 116, sw, 42, { items: [] }),
        el('infoPanel', 'rect', X, M + 168, qx - X - 24, B - M - 168, { glass: true, radius: 24 }),
        text('desc', X + 24, M + 190, qx - X - 72, B - M - 212, '', 26, 'label', TEXT, { wrap: true }),
        el('panel', 'rect', qx, M, QR_PW, B - M, { glass: true, radius: 24 }),
        text('qrLabel', qx + 20, M + 12, QR_PW - 40, 32, '', 25, 'bold', TEXT, { align: 'center' }),
        el('qr', 'qr', qx + 50, M + 50, QR_PW - 100, QR_PW - 100, { text: '' }),
        text('note', qx + 20, codeNoteY, QR_PW - 40, 56, '', 21, 'label', AMBER, { wrap: true }),
        button('code', qx + 20, B - BTN_H - 14, QR_PW - 40, BTN_H, 'Enter licence code', 'primary', 25, { vicon: 'plus', color: RED }),
        // its status where an app page shows its install's progress label, up to three lines
        text('status', qx + 20, B - BTN_H - 14 - 12 - 84 - 104, QR_PW - 40, 90, '', 24, 'label', TEXT, { wrap: true })
    ]);

    const titleX = X + 76;
    const LIST_MAX_W = Math.min(1280, CW);
    const LIST_BOX_H = B - BTN_H - 18 - HEAD - 10;
    const accounts = screen('accounts', 3, [
        back(),
        title('Accounts', titleX),
        after('status', titleX + 260, CW - 360),
        el('listPanel', 'rect', X, HEAD + 10, LIST_MAX_W, LIST_BOX_H, { glass: true, radius: 24 }),
        list('list', X + 12, HEAD + 18, LIST_MAX_W - 24, LIST_BOX_H - 16, { style: 'grouped', empty: 'None' }),
        button('signIn', X, B - BTN_H, 500, BTN_H, 'Sign in with GitHub', 'primary', 26, { vicon: 'plus', color: RED }),
        button('addToken', X + 520, B - BTN_H, 340, BTN_H, 'Add token', 'outline', 26, { vicon: 'plus' })
    ]);
    const RUN_H = B - HEAD - 10;
    const running = screen('running', 3, [
        back(),
        title('Running now', titleX),
        after('status', titleX + 330, CW - 430),
        el('listPanel', 'rect', X, HEAD + 10, CW, RUN_H, { glass: true, radius: 24 }),
        list('list', X + 12, HEAD + 18, CW - 24, RUN_H - 16, { style: 'grouped', empty: '' })
    ]);
    const pick = screen('pick', 3, [
        back(),
        text('title', titleX, M + 4, CW - 76 - 440, 56, '', 46, 'bold'),
        el('statusPanel', 'rect', X, HEAD + 10, LIST_MAX_W, 112, { glass: true, radius: 16, hidden: true }),
        el('statusIcon', 'appIcon', X + 14, HEAD + 28, 64, 64,
            { vicon: 'warning', kind: 'service', colors: '#171A21,#111317', glyphColor: AMBER, hidden: true }),
        text('status', X + 94, HEAD + 40, LIST_MAX_W - 120, 40, '', 26, 'bold', AMBER),
        el('listPanel', 'rect', X, HEAD + 10, LIST_MAX_W, LIST_BOX_H, { glass: true, radius: 24 }),
        list('list', X + 12, HEAD + 18, LIST_MAX_W - 24, LIST_BOX_H - 16, { style: 'grouped', empty: '' }),
        button('signIn', X, B - BTN_H, 500, BTN_H, 'Sign in with GitHub', 'primary', 26, { vicon: 'plus', color: RED }),
        button('addToken', X + 520, B - BTN_H, 340, BTN_H, 'Add token', 'outline', 26, { vicon: 'plus' }),
        button('retry', X, B - BTN_H, 340, BTN_H, 'Try again', 'outline', 26, { vicon: 'refresh' })
    ]);

    const branches = screen('branches', 3, [
        back(),
        text('title', titleX, M + 4, CW - 76 - 440, 56, '', 46, 'bold'),
        button('search', R - 420, M + 2, 420, 64, '', 'tinted', 24, { vicon: 'search' }),
        el('listPanel', 'rect', X, HEAD + 10, LIST_MAX_W, LIST_BOX_H, { glass: true, radius: 24 }),
        list('list', X + 12, HEAD + 18, LIST_MAX_W - 24, LIST_BOX_H - 16, { style: 'grouped', rowH: Math.floor((LIST_BOX_H - 16) / 3), empty: '' }),
        button('prev', X, B - BTN_H, 340, BTN_H, '', 'outline', 26, { vicon: 'back' }),
        button('next', X + 360, B - BTN_H, 340, BTN_H, '', 'outline', 26, { vicon: 'forward' })
    ]);

    const QR = Math.min(B - HEAD - 10, 470);
    const login = screen('login', 3, [
        back(),
        title('Sign in with GitHub', titleX),
        el('qr', 'qr', X, HEAD + 10, QR, QR, { text: '' }),
        text('code', X + QR + 40, HEAD + 30, CW - QR - 40, 92, '', 76, 'bold'),
        text('url', X + QR + 40, HEAD + 140, CW - QR - 40, 34, '', 27, 'label', DIM),
        text('status', X + QR + 40, HEAD + 190, CW - QR - 40, 34, '', 27, 'label', DIM),
        button('cancel', X + QR + 40, HEAD + 260, 340, BTN_H, 'Cancel', 'outline', 26)
    ]);

    const PQR = Math.min(B - M, 520);
    const phoneW = CW - PQR - 40;
    const phone = screen('phone', 3, [
        back(),
        title('Phone access', titleX),
        el('togglePanel', 'rect', X, HEAD + 10, phoneW, LIST.rowH + 16, { glass: true, radius: 24 }),
        list('toggleRow', X + 12, HEAD + 18, phoneW - 24, LIST.rowH, { style: 'grouped' }),
        text('url', X, HEAD + 136, phoneW, 130, '', 26, 'label', DIM, { wrap: true }),
        text('error', X, HEAD + 276, phoneW, 130, '', 26, 'label', AMBER, { wrap: true }),
        el('qr', 'qr', R - PQR, M, PQR, PQR, { text: '' })
    ]);

    const FIELD_H = 64;
    const keysY = HEAD + 10 + FIELD_H + 16;
    const type = screen('type', 3, [
        back(),
        title('', titleX),
        el('field', 'field', X, HEAD + 10, CW, FIELD_H, { text: '', caret: true, focus: true, size: 30 }),
        el('keyboard', 'keyboard', X, keysY, CW, B - keysY, { shift: false })
    ]);

    const wbY = (k) => B - 16 - (3 - k) * BTN_H - (2 - k) * 12;
    const wifiW = lw;
    const NET_Y = HEAD + 10 + LIST.rowH + 20;
    const wifi = screen('wifi', 3, [
        back(),
        title('Wi-Fi', titleX),
        after('subtitle', titleX + 170, R - titleX - 194),
        el('allowPanel', 'rect', cx, HEAD + 10, wifiW, LIST.rowH + 14, { glass: true, radius: 24 }),
        list('allow5', cx + 12, HEAD + 17, wifiW - 24, LIST.rowH, { style: 'grouped' }),
        el('netPanel', 'rect', cx, NET_Y, wifiW, B - NET_Y, { glass: true, radius: 24 }),
        list('networks', cx + 12, NET_Y + 8, wifiW - 24, B - NET_Y - 16, { style: 'grouped', empty: '' }),
        el('panel', 'rect', px, HEAD + 10, PW, B - HEAD - 10, { glass: true, radius: 24 }),
        el('icon', 'appIcon', px + 22, HEAD + 30, 96, 96, { vicon: 'wifi', kind: 'app', colors: '#171A21,#111317' }),
        text('state', px + 134, HEAD + 40, PW - 154, 36, '', 28, 'bold'),
        text('info', px + 134, HEAD + 82, PW - 154, 30, '', 23, 'label', DIM),
        text('note', px + 22, HEAD + 142, PW - 44, wbY(0) - 12 - HEAD - 142, '', 23, 'label', AMBER, { wrap: true }),
        button('power', px + 22, wbY(0), PW - 44, BTN_H, '', 'outline', 25, { vicon: 'wifi' }),
        button('scan', px + 22, wbY(1), PW - 44, BTN_H, 'Scan', 'outline', 25, { vicon: 'refresh' })
    ]);

    const PREF_RH = 82;
    const prefer = screen('prefer', 3, [
        back(),
        title('Preferred connection', titleX),
        status('status', R - 420, 420),
        el('listPanel', 'rect', X, HEAD + 10, LIST_MAX_W, 4 * PREF_RH + 16, { glass: true, radius: 24 }),
        list('list', X + 12, HEAD + 18, LIST_MAX_W - 24, 4 * PREF_RH, { rowH: PREF_RH, style: 'grouped', empty: '' }),
        el('usbPanel', 'rect', X, HEAD + 10 + 4 * PREF_RH + 26, LIST_MAX_W, PREF_RH + 14, { glass: true, radius: 24 }),
        list('usbPhone', X + 12, HEAD + 10 + 4 * PREF_RH + 33, LIST_MAX_W - 24, PREF_RH, { rowH: PREF_RH, style: 'grouped', empty: '' })
    ]);

    const proxyW = Math.min(1120, CW);
    const dns = screen('dns', 3, [
        back(),
        title('DNS', titleX),
        status('status', titleX + 200, CW - 300),
        el('rowsPanel', 'rect', X, HEAD + 10, proxyW, 6 * 70 + 16, { glass: true, radius: 24, hidden: true }),
        list('rows', X + 12, HEAD + 18, proxyW - 24, 6 * 70, { rowH: 70, style: 'grouped', empty: '' })
    ]);
    const proxy = screen('proxy', 3, [
        back(),
        title('Proxy', titleX),
        el('rowsPanel', 'rect', X, HEAD + 10, proxyW, 200, { glass: true, radius: 24 }),
        list('rows', X + 12, HEAD + 18, proxyW - 24, 180, { rowH: 70, style: 'grouped', empty: '' }),
        el('errorPanel', 'rect', X, HEAD + 10 + 220, proxyW, 130, { glass: true, radius: 16, hidden: true }),
        el('errorIcon', 'appIcon', X + 16, HEAD + 10 + 252, 64, 64,
            { vicon: 'warning', kind: 'service', colors: '#171A21,#111317', glyphColor: AMBER, hidden: true }),
        text('error', X + 94, HEAD + 10 + 236, proxyW - 116, 92, '', 23, 'label', AMBER, { wrap: true })
    ]);

    const aboutY = HEAD + 10 + LIST.rowH + 36;
    const ABOUT_H = 260;
    const stats = screen('stats', 3, [
        back(),
        title('Usage statistics', titleX),
        el('rowsPanel', 'rect', X, HEAD + 10, proxyW, LIST.rowH + 16, { glass: true, radius: 24 }),
        list('rows', X + 12, HEAD + 18, proxyW - 24, LIST.rowH, { style: 'grouped', empty: '' }),
        el('aboutPanel', 'rect', X, aboutY - 12, CW, ABOUT_H, { glass: true, radius: 18 }),
        text('about', X + 20, aboutY + 12, CW - 40, ABOUT_H - 40, '', 22, 'label', TEXT, { wrap: true })
    ]);
    const metrics = [['available', 'Available'], ['used', 'Used'], ['reserved', 'Reserved'],
        ['files', 'Free file slots'], ['ids', 'Free app IDs'], ['held', 'Unregistered IDs']];
    const metricCol = (R - titleX) / 3;
    const storage = screen('storage', 3, [back(), title('Storage', titleX),
        el('metricsPanel', 'rect', X, HEAD + 40, CW, 212 + 168, { glass: true, radius: 24 })].concat(...metrics.map(([name, caption], i) => {
        const x = titleX + (i % 3) * metricCol;
        const y = HEAD + 66 + Math.floor(i / 3) * 212;
        return [text(name + 'Label', x, y, metricCol - 20, 46, caption, 30, 'label', DIM),
            text(name, x, y + 48, metricCol - 20, 82, '', 56, 'bold')];
    })));

    return { design: { w: BOX_W, h: H }, screens: [store, app, confirm, installed, usb, settings, source, accounts, offer, pick, branches, login, phone, type,
        wifi, prefer, dns, proxy, stats, storage, running] };
}


module.exports = { compact };
