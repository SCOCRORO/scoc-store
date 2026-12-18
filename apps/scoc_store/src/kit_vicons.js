'use strict';
// Vector icons drawn by the renderer itself (kit primitives only: lines, arcs, circles, round rects, quads) - the same
// on iDrive 7 and 8, no HMI glyphs. vicon(cv, name, x, y, s, color) draws `name` in the s x s box at (x, y).
// Arc angles: degrees, 0 = up, clockwise (kit canvas).
const P = (x, y, s) => (u, v) => [x + u * s, y + v * s];          // unit square -> box

const ICONS = {
    search(cv, x, y, s, c) { const cx = x + s * 0.43, cy = y + s * 0.42, r = s * 0.27, w = s * 0.085;
        cv.arc(cx, cy, r - w / 2, r + w / 2, 0, 360, c);
        cv.line(cx + r * 0.70, cy + r * 0.70, x + s * 0.91, y + s * 0.91, w, c); },
    close(cv, x, y, s, c) {
        const p = P(x, y, s);
        cv.polyline([p(0.2, 0.2), p(0.8, 0.8)], s * 0.1, c);
        cv.polyline([p(0.8, 0.2), p(0.2, 0.8)], s * 0.1, c);
    },
    forward(cv, x, y, s, c) {
        const p = P(x, y, s);
        cv.polyline([p(0.4, 0.2), p(0.7, 0.5), p(0.4, 0.8)], s * 0.11, c);
    },
    branch(cv, x, y, s, c) {
        const p = P(x, y, s);
        cv.line(...p(0.28, 0.22), ...p(0.28, 0.78), s * 0.075, c);
        cv.polyline([p(0.28, 0.64), p(0.74, 0.45), p(0.74, 0.24)], s * 0.075, c);
        for (const pt of [p(0.28, 0.18), p(0.28, 0.82), p(0.74, 0.18)]) cv.circle(...pt, s * 0.115, c);
    },
    tag(cv, x, y, s, c) {
        const p = P(x, y, s);
        cv.polyline([p(0.12, 0.12), p(0.51, 0.12), p(0.9, 0.51), p(0.51, 0.9), p(0.12, 0.51), p(0.12, 0.12)], s * 0.08, c);
        cv.circle(...p(0.33, 0.33), s * 0.065, c);
    },
    sources(cv, x, y, s, c) {
        const p = P(x, y, s);
        cv.polyline([p(0.08, 0.31), p(0.5, 0.1), p(0.92, 0.31), p(0.5, 0.52), p(0.08, 0.31)], s * 0.075, c);
        for (const z of [0.5, 0.69]) cv.polyline([p(0.08, z), p(0.5, z + 0.21), p(0.92, z)], s * 0.075, c);
    },
    accounts(cv, x, y, s, c) {
        cv.arc(x + s * 0.5, y + s * 0.31, s * 0.14, s * 0.22, 0, 360, c);
        cv.arc(x + s * 0.5, y + s * 0.92, s * 0.29, s * 0.37, -90, 90, c);
    },
    stats(cv, x, y, s, c) {
        [0.46, 0.1, 0.28].forEach((a, i) => cv.fillRect(x + s * (0.13 + i * 0.3), y + s * a, s * 0.14, s * (0.88 - a), c));
    },
    info(cv, x, y, s, c) {
        cv.arc(x + s / 2, y + s / 2, s * 0.35, s * 0.43, 0, 360, c);
        cv.circle(x + s / 2, y + s * 0.32, s * 0.055, c);
        cv.fillRect(x + s * 0.45, y + s * 0.45, s * 0.1, s * 0.27, c);
    },
    network(cv, x, y, s, c) {
        for (const i of [0, 1, 2]) {
            const cy = y + s * (0.22 + 0.28 * i);
            cv.line(x + s * 0.05, cy, x + s * 0.95, cy, s * 0.06, c);
            cv.circle(x + s * [0.29, 0.73, 0.45][i], cy, s * 0.1, c);
        }
    },
    grid(cv, x, y, s, c) { const g = s * 0.36, m = s * 0.1, r = s * 0.08;
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) cv.roundRect(x + m + i * (g + s * 0.08), y + m + j * (g + s * 0.08), g, g, r, c); },
    check(cv, x, y, s, c) { const p = P(x, y, s); cv.polyline([p(0.16, 0.52), p(0.4, 0.75), p(0.86, 0.26)], s * 0.11, c); },
    arrowDown(cv, x, y, s, c) { const p = P(x, y, s), w = s * 0.105;
        cv.line(...p(0.5, 0.14), ...p(0.5, 0.66), w, c); cv.polyline([p(0.25, 0.44), p(0.5, 0.68), p(0.75, 0.44)], w, c); cv.line(...p(0.2, 0.86), ...p(0.8, 0.86), w, c); },
    clock(cv, x, y, s, c) { const cx = x + s / 2, cy = y + s / 2, w = s * 0.095;
        cv.arc(cx, cy, s * 0.4 - w, s * 0.4, 0, 360, c); cv.line(cx, cy, cx, cy - s * 0.22, w, c); cv.line(cx, cy, cx + s * 0.16, cy + s * 0.08, w, c); },
    back(cv, x, y, s, c) { const p = P(x, y, s); cv.polyline([p(0.61, 0.2), p(0.31, 0.5), p(0.61, 0.8)], s * 0.115, c); },
    plus(cv, x, y, s, c) { const p = P(x, y, s), w = s * 0.115; cv.line(...p(0.5, 0.19), ...p(0.5, 0.81), w, c); cv.line(...p(0.19, 0.5), ...p(0.81, 0.5), w, c); },
    trash(cv, x, y, s, c) { const p = P(x, y, s), w = s * 0.092;
        cv.line(...p(0.18, 0.25), ...p(0.82, 0.25), w, c); cv.line(...p(0.38, 0.14), ...p(0.62, 0.14), w, c);
        cv.polyline([p(0.27, 0.31), p(0.32, 0.87), p(0.68, 0.87), p(0.73, 0.31)], w, c);
        cv.line(...p(0.43, 0.42), ...p(0.44, 0.74), w * 0.82, c); cv.line(...p(0.57, 0.42), ...p(0.56, 0.74), w * 0.82, c); },
    lock(cv, x, y, s, c) { const w = s * 0.08, rx = x + s * 0.21, ry = y + s * 0.47, rw = s * 0.58, rh = s * 0.40;
        cv.arc(x + s / 2, y + s * 0.38, s * 0.19 - w, s * 0.19, -90, 90, c);
        cv.line(x + s * 0.31 + w / 2, y + s * 0.38, x + s * 0.31 + w / 2, ry + w * 0.4, w, c);
        cv.line(x + s * 0.69 - w / 2, y + s * 0.38, x + s * 0.69 - w / 2, ry + w * 0.4, w, c);
        cv.roundRect(rx, ry, rw, rh, s * 0.09, c); },
    unlock(cv, x, y, s, c) { const w = s * 0.08, cx = x + s * 0.63;      // shackle open, swung to the right
        cv.arc(cx, y + s * 0.32, s * 0.17 - w, s * 0.17, -90, 90, c);
        cv.line(cx + s * 0.17 - w / 2, y + s * 0.32, cx + s * 0.17 - w / 2, y + s * 0.47, w, c);
        cv.roundRect(x + s * 0.15, y + s * 0.47, s * 0.56, s * 0.40, s * 0.09, c); },
    warning(cv, x, y, s, c) { const p = P(x, y, s), w = s * 0.08;
        cv.polyline([p(0.5, 0.13), p(0.89, 0.83), p(0.11, 0.83), p(0.5, 0.13)], w, c);
        cv.line(...p(0.5, 0.37), ...p(0.5, 0.58), w, c); cv.circle(...p(0.5, 0.71), w * 0.68, c); },
    gear(cv, x, y, s, c) { const cx = x + s / 2, cy = y + s / 2;
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, d = [Math.sin(a), -Math.cos(a)], q = [d[1], -d[0]];
            const r0 = s * 0.28, r1 = s * 0.44, h = s * 0.07;
            cv.quad([[cx + d[0] * r0 + q[0] * h, cy + d[1] * r0 + q[1] * h], [cx + d[0] * r1 + q[0] * h, cy + d[1] * r1 + q[1] * h],
                [cx + d[0] * r1 - q[0] * h, cy + d[1] * r1 - q[1] * h], [cx + d[0] * r0 - q[0] * h, cy + d[1] * r0 - q[1] * h]], c); }
        cv.arc(cx, cy, s * 0.17, s * 0.33, 0, 360, c); },
    usb(cv, x, y, s, c) { const p = P(x, y, s), w = s * 0.068;
        cv.line(...p(0.5, 0.22), ...p(0.5, 0.82), w, c); cv.circle(...p(0.5, 0.85), s * 0.075, c);
        cv.quad([p(0.5, 0.08), p(0.59, 0.22), p(0.5, 0.22), p(0.41, 0.22)], c);
        cv.polyline([p(0.5, 0.64), p(0.28, 0.49), p(0.28, 0.36)], w, c); cv.circle(...p(0.28, 0.32), s * 0.06, c);
        cv.polyline([p(0.5, 0.55), p(0.72, 0.42), p(0.72, 0.33)], w, c); cv.roundRect(...p(0.66, 0.23), s * 0.12, s * 0.10, s * 0.025, c); },
    refresh(cv, x, y, s, c) { const cx = x + s / 2, cy = y + s / 2, r = s * 0.34, w = s * 0.105, rm = r - w / 2;
        cv.arc(cx, cy, r - w, r, 48, 326, c);
        const ax = cx + Math.sin(48 * Math.PI / 180) * rm, ay = cy - Math.cos(48 * Math.PI / 180) * rm;
        cv.polyline([[ax - s * 0.17, ay + s * 0.01], [ax + s * 0.02, ay + s * 0.02], [ax - s * 0.01, ay - s * 0.17]], w * 0.95, c); },
    power(cv, x, y, s, c) { const cx = x + s / 2, cy = y + s * 0.55, r = s * 0.34, w = s * 0.105;
        cv.arc(cx, cy, r - w, r, 36, 324, c);
        cv.line(cx, y + s * 0.14, cx, cy - s * 0.02, w, c); },
    // app identity icons
    gauge(cv, x, y, s, c) { const cx = x + s / 2, cy = y + s * 0.56, r = s * 0.4, w = s * 0.08;
        cv.arc(cx, cy, r - w, r, -125, 125, c);
        for (let k = -2; k <= 2; k++) { const a = k * 50 * Math.PI / 180; cv.line(cx + Math.sin(a) * r * 0.62, cy - Math.cos(a) * r * 0.62, cx + Math.sin(a) * r * 0.74, cy - Math.cos(a) * r * 0.74, w * 0.6, c); }
        cv.line(cx, cy, cx + r * 0.5, cy - r * 0.42, w * 0.9, c); cv.circle(cx, cy, w * 1.1, c); },
    car(cv, x, y, s, c) { const p = P(x, y, s), w = s * 0.065;
        cv.polyline([p(0.08, 0.62), p(0.16, 0.43), p(0.32, 0.38), p(0.43, 0.20), p(0.70, 0.20), p(0.86, 0.42), p(0.94, 0.50), p(0.94, 0.68), p(0.86, 0.76), p(0.14, 0.76), p(0.08, 0.68), p(0.08, 0.62)], w, c);
        cv.line(...p(0.32, 0.39), ...p(0.75, 0.39), w * 0.72, c);
        cv.arc(...p(0.27, 0.75), s * 0.09, s * 0.15, 0, 360, c);
        cv.arc(...p(0.74, 0.75), s * 0.09, s * 0.15, 0, 360, c); },
    display(cv, x, y, s, c) { const w = s * 0.07;
        cv.strokeRoundRect(x + s * 0.10, y + s * 0.12, s * 0.80, s * 0.58, s * 0.08, w, c);
        cv.line(x + s * 0.5, y + s * 0.72, x + s * 0.5, y + s * 0.84, w, c);
        cv.line(x + s * 0.31, y + s * 0.86, x + s * 0.69, y + s * 0.86, w, c);
        cv.line(x + s * 0.23, y + s * 0.28, x + s * 0.48, y + s * 0.28, w * 0.75, c);
        cv.line(x + s * 0.23, y + s * 0.43, x + s * 0.72, y + s * 0.43, w * 0.75, c); },
    controller(cv, x, y, s, c) { const w = s * 0.07;
        cv.strokeRoundRect(x + s * 0.08, y + s * 0.27, s * 0.84, s * 0.48, s * 0.18, w, c);
        cv.line(x + s * 0.27, y + s * 0.39, x + s * 0.27, y + s * 0.63, w, c);
        cv.line(x + s * 0.15, y + s * 0.51, x + s * 0.39, y + s * 0.51, w, c);
        cv.circle(x + s * 0.68, y + s * 0.45, s * 0.055, c);
        cv.circle(x + s * 0.79, y + s * 0.58, s * 0.055, c); },
    module(cv, x, y, s, c) { const w = s * 0.065;
        cv.strokeRoundRect(x + s * 0.12, y + s * 0.12, s * 0.76, s * 0.76, s * 0.10, w, c);
        cv.roundRect(x + s * 0.25, y + s * 0.25, s * 0.19, s * 0.19, s * 0.035, c);
        cv.roundRect(x + s * 0.56, y + s * 0.25, s * 0.19, s * 0.19, s * 0.035, c);
        cv.roundRect(x + s * 0.25, y + s * 0.56, s * 0.19, s * 0.19, s * 0.035, c);
        cv.roundRect(x + s * 0.56, y + s * 0.56, s * 0.19, s * 0.19, s * 0.035, c); },
    wifi(cv, x, y, s, c) { const cx = x + s / 2, cy = y + s * 0.79, w = s * 0.082;
        for (const r of [0.24, 0.43, 0.62]) cv.arc(cx, cy, s * r - w, s * r, -45, 45, c);
        cv.circle(cx, cy - s * 0.02, s * 0.072, c); },
    phone(cv, x, y, s, c) { const w = s * 0.072;
        cv.strokeRoundRect(x + s * 0.29, y + s * 0.11, s * 0.42, s * 0.78, s * 0.10, w, c);
        cv.roundRect(x + s * 0.42, y + s * 0.17, s * 0.16, s * 0.055, s * 0.027, c);
        cv.line(x + s * 0.43, y + s * 0.79, x + s * 0.57, y + s * 0.79, w * 0.75, c); },
    route(cv, x, y, s, c) { const p = P(x, y, s), w = s * 0.076;
        cv.line(...p(0.32, 0.24), ...p(0.32, 0.76), w, c);
        cv.polyline([p(0.32, 0.60), p(0.54, 0.42), p(0.68, 0.42)], w, c);
        cv.circle(...p(0.32, 0.22), s * 0.085, c);
        cv.circle(...p(0.32, 0.78), s * 0.085, c);
        cv.circle(...p(0.70, 0.42), s * 0.085, c); },
    wrench(cv, x, y, s, c) { const p = P(x, y, s);                    // open-end wrench: C-shaped head + handle
        cv.line(...p(0.2, 0.8), ...p(0.52, 0.48), s * 0.14, c);
        cv.arc(...p(0.64, 0.36), s * 0.08, s * 0.21, 85, 365, c); },
    globe(cv, x, y, s, c) { const cx = x + s / 2, cy = y + s / 2, r = s * 0.38, w = s * 0.07;
        const d = r * 0.916, R = r * 1.356;
        cv.arc(cx, cy, r - w, r, 0, 360, c);
        cv.line(cx - r + w / 2, cy, cx + r - w / 2, cy, w * 0.85, c);
        cv.arc(cx - d, cy, R - w * 0.85, R, 42.5, 137.5, c);
        cv.arc(cx + d, cy, R - w * 0.85, R, -137.5, -42.5, c); },
    person(cv, x, y, s, c) { const cx = x + s / 2;
        cv.circle(cx, y + s * 0.30, s * 0.165, c);
        cv.arc(cx, y + s * 0.85, 0, s * 0.32, -84, 84, c); },
};

function vicon(cv, name, x, y, s, c) { const f = ICONS[name]; if (f) f(cv, x, y, s, c); return !!f; }
module.exports = { vicon, ICONS };
