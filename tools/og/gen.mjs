/* Rubik Academy — sayfa paylaşım (Open Graph) görselleri üreticisi
   Açık temada 1200x630 PNG üretir; her sayfanın kendi çizimi ve rengi var.
   Kullanım:  node tools/og/gen.mjs            (tümü)
              node tools/og/gen.mjs oll pll    (yalnız bunlar)
   Gerekenler: playwright (Chromium) — Inter ve Noto Color Emoji yazı tipleri kurulu olmalı. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch (e) { pw = require("/opt/node-tools/node_modules/playwright"); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(ROOT, "og");
const LOGO = "data:image/png;base64," + fs.readFileSync(path.join(ROOT, "RubikAcademyLogo.png")).toString("base64");

/* ---------- renkler ---------- */
const C = { W: "#f4f5f7", Y: "#f6c719", R: "#e8262c", O: "#ff7a1a", G: "#16a34a", B: "#2563eb", X: "#3a3f4f", K: "#14171c" };
const col = (ch) => C[ch] || ch;

/* ---------- çizimler (SVG) ---------- */
// İzometrik NxN küp: top/left/right yüzleri satır satır renk harfi dizisi (n*n)
function cubeIso(n, top, left, right, opt = {}) {
    const s = 300 / n / 1.73, cx = 200, cy = opt.cy || 70, g = opt.gap ?? 0.08;
    const P = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
    const iso = (i, j, face) => {
        // i: satır, j: sütun; birim vektörler
        let o, a, b;
        const ux = s * 1.732 / 2 * 1, uy = s / 2;
        if (face === "t") { o = [cx, cy]; a = [ux, uy]; b = [-ux, uy]; [i, j] = [i, j]; }
        if (face === "l") { o = [cx - n * ux, cy + n * uy]; a = [ux, uy]; b = [0, s]; }
        if (face === "r") { o = [cx, cy + n * s]; a = [ux, -uy]; b = [0, s]; o = [cx, cy + n * 2 * uy]; }
        let p0, A, B;
        if (face === "t") { p0 = [o[0] + j * a[0] + i * b[0], o[1] + j * a[1] + i * b[1]]; A = a; B = b; }
        if (face === "l") { p0 = [o[0] + j * a[0] + i * b[0], o[1] + j * a[1] + i * b[1]]; A = a; B = b; }
        if (face === "r") { p0 = [o[0] + j * a[0] + i * b[0], o[1] + j * a[1] + i * b[1]]; A = a; B = b; }
        const q = (u, v) => [p0[0] + u * A[0] + v * B[0], p0[1] + u * A[1] + v * B[1]];
        return [q(g, g), q(1 - g, g), q(1 - g, 1 - g), q(g, 1 - g)].map(p => P(p[0], p[1])).join(" ");
    };
    const ux = s * 1.732 / 2, uy = s / 2;
    const outline = [[cx, cy - 6], [cx + n * ux + 6, cy + n * uy - 3], [cx + n * ux + 6, cy + n * uy + n * s + 3], [cx, cy + 2 * n * uy + n * s + 6], [cx - n * ux - 6, cy + n * uy + n * s + 3], [cx - n * ux - 6, cy + n * uy - 3]];
    let h = `<polygon points="${outline.map(p => P(p[0], p[1])).join(" ")}" fill="${C.K}" stroke="${C.K}" stroke-width="10" stroke-linejoin="round"/>`;
    const face = (arr, f, extra = "") => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = arr[i * n + j]; h += `<polygon points="${iso(i, j, f)}" fill="${col(c)}" rx="4" ${extra}/>`; } };
    face(top, "t"); face(left, "l"); face(right, "r");
    return h + (opt.extra || "");
}
const rep = (ch, k) => Array(k).fill(ch).join("");
const solved3 = () => cubeIso(3, rep("Y", 9), rep("G", 9), rep("O", 9));

// Son katman diyagramı: üst 3x3 + 4 kenar şerit (her biri 3). top: 9 harf, sides: "BBB RRR GGG OOO" (arka, sağ, ön, sol)
function llDiagram(top, sides = "XXX XXX XXX XXX", arrows = "") {
    const S = 74, o = 89, g = 6, w = 16;
    let h = `<rect x="${o - 26}" y="${o - 26}" width="${3 * S + 52}" height="${3 * S + 52}" rx="22" fill="${C.K}"/>`;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) h += `<rect x="${o + j * S + g / 2}" y="${o + i * S + g / 2}" width="${S - g}" height="${S - g}" rx="9" fill="${col(top[i * 3 + j])}"/>`;
    const [bk, rt, fr, lf] = sides.split(" ");
    for (let k = 0; k < 3; k++) {
        h += `<rect x="${o + k * S + g / 2}" y="${o - w - 6}" width="${S - g}" height="${w}" rx="4" fill="${col(bk[k])}"/>`;
        h += `<rect x="${o + 3 * S + 6}" y="${o + k * S + g / 2}" width="${w}" height="${S - g}" rx="4" fill="${col(rt[k])}"/>`;
        h += `<rect x="${o + k * S + g / 2}" y="${o + 3 * S + 6}" width="${S - g}" height="${w}" rx="4" fill="${col(fr[k])}"/>`;
        h += `<rect x="${o - w - 6}" y="${o + k * S + g / 2}" width="${w}" height="${S - g}" rx="4" fill="${col(lf[k])}"/>`;
    }
    return `<g transform="translate(-26,-26) scale(1.13)">${h}${arrows}</g>`;
}
// 2x2 son katman
function ll2(top, sides = "XX XX XX XX") {
    const S = 100, o = 100, g = 8, w = 18;
    let h = `<rect x="${o - 28}" y="${o - 28}" width="${2 * S + 56}" height="${2 * S + 56}" rx="24" fill="${C.K}"/>`;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) h += `<rect x="${o + j * S + g / 2}" y="${o + i * S + g / 2}" width="${S - g}" height="${S - g}" rx="12" fill="${col(top[i * 2 + j])}"/>`;
    const [bk, rt, fr, lf] = sides.split(" ");
    for (let k = 0; k < 2; k++) {
        h += `<rect x="${o + k * S + g / 2}" y="${o - w - 6}" width="${S - g}" height="${w}" rx="5" fill="${col(bk[k])}"/>`;
        h += `<rect x="${o + 2 * S + 6}" y="${o + k * S + g / 2}" width="${w}" height="${S - g}" rx="5" fill="${col(rt[k])}"/>`;
        h += `<rect x="${o + k * S + g / 2}" y="${o + 2 * S + 6}" width="${S - g}" height="${w}" rx="5" fill="${col(fr[k])}"/>`;
        h += `<rect x="${o - w - 6}" y="${o + k * S + g / 2}" width="${w}" height="${S - g}" rx="5" fill="${col(lf[k])}"/>`;
    }
    return h;
}
const arrow = (x1, y1, x2, y2, c = "#111") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="9" stroke-linecap="round" marker-end="url(#ah)"/>`;
// NxN yüz (büyük küpler)
function faceGrid(n, colors) {
    const size = 280, o = 60, S = size / n, g = Math.max(3, 10 - n);
    let h = `<rect x="${o - 16}" y="${o - 16}" width="${size + 32}" height="${size + 32}" rx="24" fill="${C.K}"/>`;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) h += `<rect x="${o + j * S + g / 2}" y="${o + i * S + g / 2}" width="${S - g}" height="${S - g}" rx="${Math.max(3, 12 - n)}" fill="${col(colors ? colors(i, j) : "Y")}"/>`;
    return h;
}
// Pyraminx yüzü (9 üçgen)
function pyra() {
    const cx = 200, top = 52, side = 300, h = side * 0.866, r = 3, rows = [];
    let s = `<polygon points="${cx},${top - 14} ${cx + side / 2 + 16},${top + h + 8} ${cx - side / 2 - 16},${top + h + 8}" fill="${C.K}" stroke="${C.K}" stroke-width="10" stroke-linejoin="round"/>`;
    const fill = ["G", "G", "R", "G", "G", "G", "B", "G", "G"]; let k = 0;
    for (let i = 0; i < r; i++) for (let j = 0; j <= 2 * i; j++) {
        const up = j % 2 === 0, x0 = cx - (i * side / 3) / 2 + (j >> 1) * side / 3, y0 = top + i * h / 3, d = side / 3, e = 5;
        const pts = up ? [[x0, y0 + e * 1.4], [x0 + d / 2 - e, y0 + h / 3 - e * .6], [x0 - d / 2 + e, y0 + h / 3 - e * .6]]
            : [[x0 + e, y0 + e * .6], [x0 + d - e, y0 + e * .6], [x0 + d / 2, y0 + h / 3 - e * 1.4]];
        s += `<polygon points="${pts.map(p => p.join(",")).join(" ")}" fill="${col(fill[k++] || "G")}"/>`;
    }
    return s;
}
// Skewb yüzü: kare + ortada elmas
function skewb() {
    const o = 60, S = 280, m = 200;
    return `<rect x="${o - 14}" y="${o - 14}" width="${S + 28}" height="${S + 28}" rx="26" fill="${C.K}"/>` +
        [[o, o, "R"], [o + S, o, "B"], [o + S, o + S, "Y"], [o, o + S, "G"]].map(([x, y, c]) => {
            const dx = x === o ? 1 : -1, dy = y === o ? 1 : -1;
            return `<polygon points="${x + dx * 8},${y + dy * 8} ${x + dx * (S / 2 - 12)},${y + dy * 8} ${x + dx * 8},${y + dy * (S / 2 - 12)}" fill="${col(c)}"/>`;
        }).join("") + `<polygon points="${m},${o + 14} ${o + S - 14},${m} ${m},${o + S - 14} ${o + 14},${m}" fill="${C.W}"/>`;
}
// Megaminx yüzü: merkez beşgen + 5 kenar + 5 köşe parçası
function mega() {
    const cx = 200, cy = 210, R = 168;
    const V = (r, i) => { const a = (-90 + i * 72) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const O = [0, 1, 2, 3, 4].map(i => V(R, i)), I = [0, 1, 2, 3, 4].map(i => V(R * 0.46, i));
    const pts = (a) => a.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    let s = `<polygon points="${pts([0, 1, 2, 3, 4].map(i => V(R + 16, i)))}" fill="${C.K}" stroke="${C.K}" stroke-width="10" stroke-linejoin="round"/>`;
    const fill = ["#7c3aed", "#8b5cf6", "#7c3aed", "#8b5cf6", "#7c3aed"];
    for (let i = 0; i < 5; i++) {
        const n = (i + 1) % 5, pv = (i + 4) % 5;
        const a1 = lerp(O[i], O[n], 1 / 3), a2 = lerp(O[i], O[n], 2 / 3), b2 = lerp(O[pv], O[i], 2 / 3);
        s += `<polygon points="${pts([O[i], a1, I[i], b2])}" fill="${fill[i]}" stroke="${C.K}" stroke-width="7" stroke-linejoin="round"/>`; // köşe
        s += `<polygon points="${pts([a1, a2, I[n], I[i]])}" fill="#a78bfa" stroke="${C.K}" stroke-width="7" stroke-linejoin="round"/>`; // kenar
    }
    s += `<polygon points="${pts(I)}" fill="#c4b5fd" stroke="${C.K}" stroke-width="7" stroke-linejoin="round"/>`;
    return s;
}
// Square-1 üst yüzü: kare içinde 4 köşe (60°) + 4 kenar (30°)
function sq1() {
    const cx = 200, cy = 200, a = 150;
    const ray = (deg) => { const t = deg * Math.PI / 180, c = Math.cos(t), sn = Math.sin(t), m = Math.max(Math.abs(c), Math.abs(sn)); return [cx + a * c / m, cy + a * sn / m]; };
    const pts = (arr) => arr.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    let s = `<rect x="${cx - a - 22}" y="${cy - a - 22}" width="${2 * a + 44}" height="${2 * a + 44}" rx="24" fill="${C.K}"/>`;
    const sideCol = ["R", "B", "O", "G"];
    for (let k = 0; k < 4; k++) {
        const m = k * 90; // kenar merkezi açısı (0: sağ)
        s += `<polygon points="${pts([[cx, cy], ray(m - 15), ray(m + 15)])}" fill="#ffd84d" stroke="${C.K}" stroke-width="7" stroke-linejoin="round"/>`;
        // kenarın yan rengi (dışta ince şerit)
        const e1 = ray(m - 15), e2 = ray(m + 15), nx = Math.round(Math.cos(m * Math.PI / 180)), ny = Math.round(Math.sin(m * Math.PI / 180));
        s += `<polygon points="${pts([[e1[0] + nx * 4, e1[1] + ny * 4], [e2[0] + nx * 4, e2[1] + ny * 4], [e2[0] + nx * 16, e2[1] + ny * 16], [e1[0] + nx * 16, e1[1] + ny * 16]])}" fill="${col(sideCol[k])}"/>`;
        s += `<polygon points="${pts([[cx, cy], ray(m + 15), ray(m + 45), ray(m + 75)])}" fill="${C.Y}" stroke="${C.K}" stroke-width="7" stroke-linejoin="round"/>`;
    }
    // yan renk şeritleri (kenarlarda ince)
    s += `<circle cx="${cx}" cy="${cy}" r="10" fill="${C.K}"/>`;
    return s;
}
// Clock
function clock() {
    let s = `<rect x="40" y="40" width="320" height="320" rx="160" fill="${C.K}"/><circle cx="200" cy="200" r="148" fill="#1e3a8a"/>`;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const x = 120 + j * 80, y = 120 + i * 80, ang = ((i * 3 + j) * 75) % 360;
        s += `<circle cx="${x}" cy="${y}" r="30" fill="#f4f5f7"/><line x1="${x}" y1="${y}" x2="${x + 20 * Math.sin(ang * Math.PI / 180)}" y2="${y - 20 * Math.cos(ang * Math.PI / 180)}" stroke="#e8262c" stroke-width="6" stroke-linecap="round"/>`;
    }
    return s;
}
// FTO (üçgen yüz, 9 parça)
function fto() { return pyra().replace(/fill="#16a34a"/g, `fill="#a855f7"`).replace(/fill="#e8262c"/g, `fill="#f4f5f7"`).replace(/fill="#2563eb"/g, `fill="#f6c719"`); }
// Emoji ya da kısa metin rozeti
/* ---------- simgeler (24'lük çizgi simgeler, kartın ortasında büyük) ---------- */
const ICONS = {
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5"/><path d="M12 14v3.5M8.5 20.5h7M9.5 17.5h5v3h-5z"/>',
    cap: '<path d="M2 9.5 12 4.5l10 5-10 5z"/><path d="M6 11.6v4.4c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.4"/><path d="M22 9.5v5.5"/>',
    play: '<rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/>',
    medal: '<path d="M8 3h8l-2 6h-4z"/><circle cx="12" cy="15" r="5.5"/><path d="m12 12.6.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M12 14h2M16 14h.5M8 17h2M12 17h2"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/><circle cx="12" cy="12" r="7"/>',
    key: '<circle cx="8" cy="15" r="4.5"/><path d="m11.3 11.7 8.2-8.2M16.5 6.5l2.5 2.5M14 9l2 2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 4"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1-4 4.2-6 8-6s7 2 8 6"/>',
    book: '<path d="M12 6.5c-2-1.6-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6-.1-8 1.5z"/><path d="M12 6.5V20.5"/>',
    printer: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2.5"/><path d="M7 14h10v6.5H7z"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.7-3.4 3.3-5.3 6.5-5.3s5.8 1.9 6.5 5.3"/><circle cx="17" cy="9.5" r="2.7"/><path d="M17.5 14.8c2.3.3 3.6 1.9 4 4.2"/>',
    swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>',
    gift: '<rect x="3.5" y="8.5" width="17" height="4" rx="1.2"/><path d="M5 12.5v8h14v-8M12 8.5v12"/><path d="M12 8.5C10.5 4.5 6.5 4.5 7 7c.3 1.4 3 1.5 5 1.5zM12 8.5c1.5-4 5.5-4 5-1.5-.3 1.4-3 1.5-5 1.5z"/>',
    stopwatch: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M10 2.5h4M18.5 6.5l1.5-1.5"/>',
    camera: '<path d="M4 7.5h3.2L9 5h6l1.8 2.5H20a1.5 1.5 0 0 1 1.5 1.5v9.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V9A1.5 1.5 0 0 1 4 7.5z"/><circle cx="12" cy="13.5" r="3.8"/>',
    bt: '<path d="m7 7.5 10 9-5 4.5v-18l5 4.5-10 9"/>',
    chat: '<path d="M4 5h16v11H10l-4.5 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    trash: '<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6 6.5l1 14h10l1-14"/><path d="M10 10.5v6M14 10.5v6"/>',
    doc: '<path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14 3v5h5M9 12h7M9 15.5h7M9 9h3"/>',
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="m12 11.3.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z"/>',
    live: '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.3 5.3a9.5 9.5 0 0 0 0 13.4M18.7 5.3a9.5 9.5 0 0 1 0 13.4"/>',
    pad: '<path d="M7 7.5h10a4.5 4.5 0 0 1 4.4 5.4l-.8 4a2.6 2.6 0 0 1-4.5 1.2L14 16h-4l-2.1 2.1a2.6 2.6 0 0 1-4.5-1.2l-.8-4A4.5 4.5 0 0 1 7 7.5z"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="15.5" cy="11" r=".6" fill="currentColor"/><circle cx="17" cy="13" r=".6" fill="currentColor"/>',
    idcard: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><circle cx="8.5" cy="11" r="2.3"/><path d="M5 16.3c.6-1.6 1.9-2.4 3.5-2.4s2.9.8 3.5 2.4M14.5 10h4.5M14.5 13.5h3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
    replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 3.5v4.5h4.5"/><path d="M10 9v6l5-3z" fill="currentColor"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>'
};
// Kartın ortasında büyük simge (renk kartın yazı rengi)
const icon = (n, size = 250) => { const s = size / 24, o = 200 - size / 2; return `<g transform="translate(${o},${o}) scale(${s})" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</g>`; };
const bigText = (t, size = 120) => `<text x="200" y="212" font-size="${size}" font-weight="800" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" fill="currentColor" letter-spacing="-4">${t}</text>`;
// Çizimin sağ altına beyaz rozet + küçük simge
const withBadge = (main, n) => main + `<circle cx="322" cy="322" r="62" fill="#fff" stroke="#16151A" stroke-width="6"/><g transform="translate(286,286) scale(3)" fill="none" stroke="#16151A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" color="#16151A">${ICONS[n]}</g>`;

/* ---------- sayfa renkleri ---------- */
const BL = "#2F6BFF", GR = "#0E9456", OR = "#D9570B", PU = "#6E4FF0", RE = "#D93344", YE = "#FFC531", IN = "#16151A", CY = "#0EA5C6";

/* ---------- sayfalar ---------- */
// k: üst etiket, t/t2: başlık, s: açıklama, c: kart rengi, v: çizim
const OLLtop = "XYXYYYXYX";
const PAGES = {
    "site": { k: "ÜCRETSİZ KÜP AKADEMİSİ", t: "Küpü çöz.", t2: "Hızlan.", s: "Rehberler, 2.200+ algoritma, antrenörler ve canlı ev yarışmaları.", c: IN, v: () => solved3() },
    "icerikler": { k: "EĞİTİM İÇERİKLERİ", t: "İçerikler", s: "Başlangıç rehberinden ZBLL'e, antrenörlerden ev yarışmasına her şey.", c: BL, v: () => cubeIso(3, "YRGBYOWGB", "GGOGGBGRG", "OOWOOYOBO") },
    "algoritmalar": { k: "ALGORİTMALAR", t: "Algoritmalar", s: "OLL, PLL, F2L, ZBLL, 2x2, Pyraminx, Megaminx ve daha fazlası.", c: PU, v: () => llDiagram("XYYYYYYYX", "XYX YXX XYX XXY") },
    "oll": { k: "3x3 · SON KATMAN", t: "OLL", t2: "57 vaka", s: "Son katmanın üst yüzünü tek adımda sarı yap.", c: YE, v: () => llDiagram("YXYXYXYXY", "XYX XYX XYX XYX") },
    "pll": { k: "3x3 · SON KATMAN", t: "PLL", t2: "21 vaka", s: "Son katmanın parçalarını tek adımda yerine koy.", c: BL, v: () => llDiagram(rep("Y", 9), "BBB RGR GRG OOO", arrow(170, 150, 170, 275) + arrow(255, 270, 255, 140)) },
    "2look-oll": { k: "3x3 · BAŞLANGIÇ", t: "2-Look OLL", s: "Önce sarı artı, sonra köşeler: 10 algoritma.", c: YE, v: () => llDiagram("XYXYYYXYX", "XXY XYX YXX XYX") },
    "2look-pll": { k: "3x3 · BAŞLANGIÇ", t: "2-Look PLL", s: "Önce köşeler, sonra kenarlar: 6 algoritma.", c: GR, v: () => llDiagram(rep("Y", 9), "BBB RRR GOG OGO", arrow(130, 195, 300, 195)) },
    "coll": { k: "3x3 · İLERİ", t: "COLL", t2: "42 vaka", s: "Kenarlar yönlüyken köşeleri tek adımda çöz.", c: OR, v: () => llDiagram("XYXYYYYYX", "YXB RXR XGY OXO") },
    "wv": { k: "3x3 · İLERİ", t: "Winter Variation", t2: "27 vaka", s: "Son F2L çiftiyle köşeleri yönlendir, OLL'yi atla.", c: CY, v: () => cubeIso(3, "XYXYYYXYY", "GGGGGGGGG", "OOOOOOOOO") },
    "zbll": { k: "3x3 · İLERİ", t: "ZBLL", t2: "472 vaka", s: "Kenarlar yönlüyken son katmanı tek algoritmada bitir.", c: IN, v: () => llDiagram(rep("Y", 9).replace(/^Y/, "X").replace(/Y$/, "X"), "YBO RRG BGY OOB") },
    "ileri-f2l": { k: "3x3 · F2L", t: "İleri F2L", s: "Zor yuvalar, ters çiftler ve döndürmesiz F2L algoritmaları.", c: GR, v: () => cubeIso(3, "XXXXXXXXX", "GGXGGGGGG", "XOOOOOOOO") },
    "cll": { k: "2x2", t: "CLL", t2: "42 vaka", s: "İlk katmandan sonra 2x2'yi tek adımda bitir.", c: RE, v: () => ll2("YXXY", "XY RX YB XO") },
    "tcll": { k: "2x2 · İLERİ", t: "TCLL", t2: "TCLL+ ve TCLL−", s: "Alttaki köşe bükülmüşken 2x2'yi tek adımda bitir.", c: PU, v: () => ll2("XYYX", "YB XR GX OY") },
    "eg1": { k: "2x2 · İLERİ", t: "EG-1", t2: "42 vaka", s: "Altta komşu köşe değişimiyle tek adımda bitir.", c: OR, v: () => ll2("XYYX", "YX BX XR GY") },
    "eg2": { k: "2x2 · İLERİ", t: "EG-2", t2: "42 vaka", s: "Altta çapraz köşe değişimiyle tek adımda bitir.", c: BL, v: () => ll2("YXYX", "XB YR XY OX") },
    "ortega-oll": { k: "2x2 · ORTEGA", t: "Ortega OLL", t2: "7 vaka", s: "2x2'nin üst yüzünü tek adımda yönlendir.", c: YE, v: () => ll2("YXXX", "XY XY YX XX") },
    "ortega-pbl": { k: "2x2 · ORTEGA", t: "Ortega PBL", t2: "5 vaka", s: "İki katmanı birlikte yerleştir: 2x2 tamam.", c: GR, v: () => ll2("YYYY", "BG RO GB OR") },
    "4x4": { k: "4x4", t: "4x4 Algoritmaları", s: "OLL ve PLL parity: 3x3 gibi çözerken çıkan iki durum.", c: BL, v: () => faceGrid(4, (i, j) => (i === 0 && (j === 1 || j === 2)) ? "B" : "Y") },
    "4x4-parity": { k: "4x4 · PARITY", t: "4x4 Parity", s: "OLL ve PLL parity algoritmaları ve tanıma.", c: PU, v: () => faceGrid(4, (i, j) => (i === 0 && (j === 1 || j === 2)) ? "X" : "Y") },
    "5x5": { k: "5x5", t: "5x5 Algoritmaları", s: "Son kenarda kanatlar ters kaldığında: kenar parity.", c: OR, v: () => faceGrid(5, (i, j) => (i === 0 && j === 2) ? "R" : "Y") },
    "3bld": { k: "GÖZÜ KAPALI", t: "3BLD", s: "Harf sistemi, M2 ve Old Pochmann ile göz bağlı çözüm.", c: IN, v: () => withBadge(cubeIso(3, rep("Y", 9), rep("G", 9), rep("O", 9)) + ["A", "B", "C", "D"].map((L, i) => `<text x="${[200, 262, 200, 138][i]}" y="${[95, 128, 165, 128][i]}" font-family="Inter" font-weight="900" font-size="30" text-anchor="middle" dominant-baseline="middle" fill="#14171c">${L}</text>`).join(""), "eye") },
    "megaminx": { k: "MEGAMINX", t: "Megaminx", t2: "2-Look OLL / PLL", s: "Yıldız, köşe yönü, kenarlar ve köşeler: 37 algoritma.", c: "#F5EFFF", v: () => mega() },
    "pyraminx": { k: "PYRAMINX", t: "Pyraminx", s: "L3E ve L4E: son kenarları tek algoritmada çöz.", c: "#E7F7EE", v: () => pyra() },
    "skewb": { k: "SKEWB", t: "Skewb", s: "Sarah Beginner, Intermediate ve Advanced: 165 algoritma.", c: "#EEF3FF", v: () => skewb() },
    "square1": { k: "SQUARE-1", t: "Square-1", s: "Cubeshape, köşe/kenar yönü ve yerleştirme: 154 algoritma.", c: RE, v: () => sq1() },
    "fto": { k: "FTO · L3T", t: "FTO", t2: "Algoritmaları", s: "Son üç üçgen: 1, 2 ve 3-Look L3T algoritmaları.", c: "#F3EAFE", v: () => fto() },
    "cpp": { k: "SQUARE-1 · ARAÇ", t: "CPP İzleyici", s: "Köşeleri dizerken pariteyi adım adım takip et.", c: OR, v: () => withBadge(sq1(), "eye") },
    "csp": { k: "SQUARE-1 · ARAÇ", t: "CSP İzleyici", s: "Cubeshape parity'yi çözüme başlamadan önce gör.", c: PU, v: () => withBadge(sq1(), "compass") },
    "roux": { k: "3x3 · ROUX", t: "Roux", s: "Bloklar, CMLL ve son 6 kenar (EO, UL/UR, 4c).", c: CY, v: () => cubeIso(3, "XXXXXXXXX", "GGGXXXGGG", "OXOOXOOXO") },
    "tek-el": { k: "TEK EL (OH)", t: "Tek El Algoritmaları", s: "Tek elle rahat çevrilen OLL, PLL ve CMLL.", c: OR, v: () => withBadge(solved3(), "target") },
    "yazdir": { k: "YAZDIR", t: "Algoritma Kağıtları", s: "OLL, PLL, CLL ve daha fazlasını yazdırılabilir kağıt olarak al.", c: "#FFFFFF", v: () => icon("printer") },
    "antrenor": { k: "ANTRENÖR", t: "Algoritma Antrenörü", s: "Karıştırmayı uygula, süreni ölç; zorlandığın vakalar daha sık gelsin.", c: OR, v: () => withBadge(llDiagram("YXYXYXYXY", "XYX XYX XYX XYX"), "target") },
    "akilli-kup": { k: "BLUETOOTH", t: "Çözüm Analizi", s: "Bluetooth küpünü bağla; Cross, F2L, OLL ve PLL sürelerini gör.", c: BL, v: () => withBadge(cubeIso(3, "YRGBYOWGB", "GGOGGBGRG", "OOWOOYOBO"), "bt") },
    "tekrar": { k: "AKILLI KÜP", t: "Çözüm", t2: "Tekrarı", s: "Bluetooth küple yapılmış bir çözümü 3B küpte hamle hamle izle.", c: BL, v: () => icon("replay") },
    "baslangic": { k: "BAŞLANGIÇ REHBERİ", t: "Küp Nasıl Çözülür?", s: "7 adım ve sadece 6 algoritmayla 3x3'ü baştan sona çöz.", c: GR, v: () => cubeIso(3, "WWWWWWWWW", "GGGGGGXXX", "RRRRRRXXX") },
    "oll-tanima": { k: "TANIMA REHBERİ", t: "OLL Tanıma", s: "Üstteki sarı şekil ve köşe sayısıyla 57 OLL'i bir bakışta tanı.", c: YE, v: () => withBadge(llDiagram(OLLtop, "YXY XXX XXX XXX"), "eye") },
    "pll-tanima": { k: "TANIMA REHBERİ", t: "PLL Tanıma", s: "İki yan yüze bakarak 21 PLL'i bir bakışta tanı: far, blok, çizgi.", c: BL, v: () => withBadge(llDiagram(rep("Y", 9), "BGB RBR GRG OOO"), "eye") },
    "cozucu": { k: "ÇÖZÜCÜ", t: "Küp Çözücü", s: "Renkleri gir ya da kamerayla tara; çözümü adım adım gör.", c: RE, v: () => withBadge(cubeIso(3, "YRGBYOWGB", "GGOGGBGRG", "OOWOOYOBO"), "camera") },
    "dersler": { k: "KURS", t: "Adım Adım", t2: "Dersler", s: "Sıfırdan CFOP'a 15 ders: açıklama, 3B örnek ve antrenörle pratik.", c: GR, v: () => icon("cap") },
    "rekorlar": { k: "SIRALAMA", t: "Rekor", t2: "Tablosu", s: "Ev yarışmalarının en hızlıları: 3x3 ve 2x2 tekil, Ao5 ve Ao12.", c: YE, v: () => icon("medal") },
    "ev-yarismasi": { k: "CANLI YARIŞMA", t: "Ev Yarışması", s: "8-16 kişilik canlı yarışma: aynı karıştırma, canlı sıralama, final turu.", c: PU, v: () => icon("home") },
    "haftalik": { k: "HER HAFTA SONU", t: "Hafta Sonu", t2: "Yarışması", s: "Cumartesi açılır, pazar akşamı biter: istediğin saatte 5 çözüm yap.", c: OR, v: () => icon("trophy") },
    "odalar": { k: "8-16 KİŞİ", t: "Odalar", s: "Kendi odanı kur: 2x2'den 5x5'e, Pyraminx, Skewb, Megaminx.", c: BL, v: () => icon("users") },
    "duello": { k: "BLUETOOTH · CANLI", t: "Düello", s: "Akıllı küple canlı kapışma: 1v1, 2v2 ve 3v3 takım maçları.", c: RE, v: () => icon("swords") },
    "cekilis": { k: "ÇEKİLİŞ", t: "Küp Çekilişi", s: "Üye ol, çekilişe katıl, küp kazan! Kazanan çekiliş günü canlı belli olur.", c: "#E0559B", v: () => icon("gift") },
    "f2l": { k: "3x3 · F2L", t: "Sezgisel F2L", s: "Köşe-kenar çiftlerini birlikte yerleştir: ilk iki katman.", c: GR, v: () => cubeIso(3, "XXXXXXXXX", "XXXGGGGGG", "XXXOOOOOO") },
    "gunluk": { k: "HER GÜN", t: "Günün Karıştırması", s: "Herkes aynı karıştırmayı çözer; süreni gir, sıralamada yerini al.", c: CY, v: () => icon("calendar") },
    "keyhole": { k: "3x3 · F2L", t: "Keyhole Yöntemi", s: "Boş yuvayı kullanarak F2L çiftlerini kolayca yerleştir.", c: CY, v: () => cubeIso(3, "XXXXXXXXX", "XXXGGXGGX", "XXXXOOXOO") },
    "kocluklar": { k: "BİREBİR", t: "Koçluklar", s: "Uzman koçlarla 2x2, 3x3, tek el, Skewb ve Megaminx dersleri.", c: GR, v: () => icon("users") },
    "kup-rehberi": { k: "REHBER", t: "Küp Seçme ve Bakım", s: "Hangi küpü almalı, nasıl yağlanır ve ayarlanır?", c: OR, v: () => withBadge(solved3(), "gear") },
    "profil": { k: "HESAP", t: "Profilim", s: "İlerlemen her cihazda: bildiğin algoritmalar, rekorların ve yarışmaların.", c: BL, v: () => icon("user") },
    "sanal-kup": { k: "SANAL KÜP", t: "Sanal 3D Küp", s: "Küpün yanında değil mi? Tarayıcıda klavye ya da dokunarak çöz.", c: PU, v: () => withBadge(cubeIso(3, "YRGBYOWGB", "GGOGGBGRG", "OOWOOYOBO"), "pad") },
    "sozluk": { k: "SÖZLÜK", t: "Küp Sözlüğü", s: "Speedcubing terimleri ve notasyon tek yerde.", c: YE, v: () => icon("book") },
    "sss": { k: "YARDIM", t: "Sıkça Sorulan", t2: "Sorular", s: "Rubik Academy ve küp çözme hakkında merak edilenler.", c: CY, v: () => icon("help") },
    "videolar": { k: "VİDEOLAR", t: "Video Eğitimleri", s: "2x2'den 7x7'ye, Clock'tan FTO'ya video anlatımlar.", c: RE, v: () => icon("play") },
    "v-2x2": { k: "VİDEO · 2x2", t: "2x2 Eğitimi", s: "2x2'yi adım adım video ile öğren.", c: RE, v: () => cubeIso(2, "YYYY", "GGGG", "OOOO") },
    "v-3x3": { k: "VİDEO · 3x3", t: "3x3 ve CFOP", s: "Başlangıçtan CFOP'a 3x3 video eğitimi.", c: RE, v: () => solved3() },
    "v-3x3onehand": { k: "VİDEO · TEK EL", t: "Tek El Eğitimi", s: "3x3'ü tek elle çözmeyi video ile öğren.", c: RE, v: () => withBadge(solved3(), "play") },
    "v-4x4": { k: "VİDEO · 4x4", t: "4x4 Eğitimi", s: "Merkezler, kenar eşleme ve parity.", c: RE, v: () => cubeIso(4, rep("Y", 16), rep("G", 16), rep("O", 16)) },
    "v-5x5": { k: "VİDEO · 5x5", t: "5x5 Eğitimi", s: "Merkezler, kenarlar ve 3x3 aşaması.", c: RE, v: () => cubeIso(5, rep("Y", 25), rep("G", 25), rep("O", 25)) },
    "v-6x6": { k: "VİDEO · 6x6", t: "6x6 Eğitimi", s: "Büyük küplerde merkez ve kenar teknikleri.", c: RE, v: () => cubeIso(6, rep("Y", 36), rep("G", 36), rep("O", 36), { gap: .1 }) },
    "v-7x7": { k: "VİDEO · 7x7", t: "7x7 Eğitimi", s: "En büyük WCA küpünü adım adım çöz.", c: RE, v: () => cubeIso(7, rep("Y", 49), rep("G", 49), rep("O", 49), { gap: .1 }) },
    "v-clock": { k: "VİDEO · CLOCK", t: "Clock Eğitimi", s: "Rubik's Clock'u video ile öğren.", c: "#FDECEE", v: () => clock() },
    "v-fto": { k: "VİDEO · FTO", t: "FTO Eğitimi", s: "Face-Turning Octahedron video eğitimi.", c: "#FDECEE", v: () => fto() },
    "v-megaminx": { k: "VİDEO · MEGAMINX", t: "Megaminx Eğitimi", s: "12 yüzlü bulmacayı adım adım çöz.", c: "#FDECEE", v: () => mega() },
    "v-pyraminx": { k: "VİDEO · PYRAMINX", t: "Pyraminx Eğitimi", s: "Pyraminx'i video ile öğren.", c: "#FDECEE", v: () => pyra() },
    "v-skewb": { k: "VİDEO · SKEWB", t: "Skewb Eğitimi", s: "Skewb'i video ile öğren.", c: "#FDECEE", v: () => skewb() },
    "v-square1": { k: "VİDEO · SQUARE-1", t: "Square-1 Eğitimi", s: "Square-1'i video ile öğren.", c: "#FDECEE", v: () => sq1() },
    "fto-bencisco": { k: "FTO", t: "Bencisco Metodu", s: "FTO için adım adım Bencisco yöntemi.", c: PU, v: () => fto() },
    "fto-notasyon": { k: "FTO", t: "FTO Notasyonu", s: "FTO hamleleri ve rotasyonları.", c: CY, v: () => fto() },
    "yol-haritasi": { k: "ÖĞRENME YOLU", t: "Yol Haritası", s: "Küpünü seç, adımları sırayla takip et, ilerlemeni gör.", c: GR, v: () => icon("map") },
    "zkttimer": { k: "ZAMANLAYICI", t: "ZKT Timer", s: "Çözüm sürelerini kaydet, ortalamanı ve gelişimini takip et.", c: IN, v: () => bigText("12.34", 112) },
    "timer": { k: "ZAMANLAYICI", t: "Timer", s: "Karıştırma, süre, Ao5 ve Ao12: tarayıcıda hızlı zamanlayıcı.", c: OR, v: () => icon("stopwatch") },
    "kronometre": { k: "ZAMANLAYICI", t: "Kronometre", s: "Basit ve hızlı küp kronometresi: dokun, başlat, durdur.", c: YE, v: () => bigText("9.87", 120) },
    "kamera-timer": { k: "KAMERA", t: "Kamera Timer", s: "Kameran ellerini görür; küpü bırakınca süre kendiliğinden durur.", c: RE, v: () => icon("camera") },
    "kup-arena": { k: "OYUN", t: "Küp Arena", s: "Küp çözerek savaş, sandık aç, yeni kartlar topla.", c: PU, v: () => icon("pad") },
    "kup-arena-baglan": { k: "KÜP ARENA", t: "RA ID ile bağlan", s: "Rubik Academy hesabını Küp Arena'ya bağla.", c: PU, v: () => icon("idcard") },
    "404": { k: "HATA", t: "Sayfa bulunamadı", s: "Aradığın sayfa taşınmış ya da hiç olmamış olabilir.", c: "#FFFFFF", v: () => bigText("404", 150) },
    "yakinda": { k: "YAKINDA", t: "Çok yakında", s: "Bu içerik hazırlanıyor.", c: YE, v: () => icon("hourglass") },
    "gizlilik": { k: "GİZLİLİK", t: "Gizlilik", t2: "Politikası", s: "Hangi verileri neden tuttuğumuz ve nasıl silebileceğin.", c: IN, v: () => icon("lock") },
    "kosullar": { k: "KOŞULLAR", t: "Kullanım", t2: "Koşulları", s: "Kısaca: saygılı ol, dürüst yarış, kuralları bozanı şikayet et.", c: BL, v: () => icon("doc") },
    "hesap-silme": { k: "HESAP", t: "Hesap ve", t2: "Veri Silme", s: "Hesabını ve tüm verilerini nasıl kalıcı olarak silebileceğin.", c: RE, v: () => icon("trash") },
    "geri-bildirim": { k: "BİZE YAZ", t: "Geri Bildirim", s: "Hata mı buldun, bir fikrin mi var? Doğrudan bize ilet.", c: GR, v: () => icon("chat") },
    "tesekkurler": { k: "TEŞEKKÜRLER", t: "Teşekkürler", s: "Rubik Academy'yi mümkün kılan açık kaynak projeler ve topluluk.", c: "#E0559B", v: () => icon("heart") },
    "ayarlar": { k: "AYARLAR", t: "Ayarlar", s: "Tema, dil, renk körlüğü paleti ve hesap ayarları.", c: "#FFFFFF", v: () => icon("gear") },
    "giris": { k: "HESAP", t: "Giriş yap", s: "Google ya da e-posta ile giriş yap; ilerlemen her cihazda.", c: YE, v: () => icon("key") },
    "yonetim": { k: "YÖNETİM", t: "Yönetim Paneli", s: "Rubik Academy yönetim paneli.", c: IN, v: () => icon("shield") }
};

// Açık renkli kartta koyu, koyu kartta beyaz çizim
function lum(h) { h = h.replace("#", ""); const n = parseInt(h, 16); const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
const FONT = `<link rel="preconnect" href="https://fonts.gstatic.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=JetBrains+Mono:wght@800&display=block" rel="stylesheet">`;
function html(p) {
    const title = p.t2 ? `${p.t}<br><span class="g">${p.t2}</span>` : p.t;
    const tl = Math.max(p.t.length, (p.t2 || "").length);
    const ts = tl > 18 ? 68 : tl > 13 ? 80 : 96;
    const light = lum(p.c) > 0.62, fg = light ? "#16151A" : "#FFFFFF";
    const glow = (lum(p.c) < 0.2 || lum(p.c) > 0.85) ? "#2F6BFF" : p.c;
    const STR = ["#2F6BFF", "#0E9456", "#FFC531", "#D9570B", "#D93344", "#6E4FF0"];
    return `<!doctype html><html><head><meta charset="utf-8">${FONT}<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1200px;height:630px;overflow:hidden}
body{font-family:Inter,sans-serif;background:#F5F2EC;color:#16151A;position:relative}
.bg{position:absolute;inset:0;background:radial-gradient(560px 420px at 100% 0%,${glow}2E,transparent 70%),radial-gradient(520px 360px at 0% 110%,#FFC53126,transparent 70%)}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(22,21,26,.07) 1.3px,transparent 1.4px);background-size:26px 26px;mask-image:linear-gradient(90deg,#000 0,transparent 60%)}
.wrap{position:absolute;inset:0 0 14px;display:flex;align-items:center;padding:0 64px 0 76px;gap:44px}
.l{flex:1;min-width:0}
.brand{display:flex;align-items:center;gap:14px;font-weight:800;font-size:27px;letter-spacing:-.3px}
.brand img{width:54px;height:54px;border-radius:15px;background:#fff;padding:6px;border:2px solid #E7E2D8}
.k{display:inline-block;margin-top:40px;padding:9px 16px;border-radius:999px;background:#16151A;color:#FFC531;font-weight:800;font-size:18px;letter-spacing:1.8px}
h1{margin-top:20px;font-family:"Bricolage Grotesque",Inter,sans-serif;font-size:${ts}px;line-height:.98;font-weight:800;letter-spacing:-.035em}
h1 .g{color:${(light || lum(p.c) < 0.2) ? "#2F6BFF" : (p.c === "#FFC531" ? "#2F6BFF" : p.c)}}
p{margin-top:20px;font-size:25px;line-height:1.42;color:#5E5966;max-width:600px;font-weight:500}
.url{position:absolute;left:76px;bottom:44px;font-weight:800;font-size:21px;color:#16151A;display:flex;align-items:center;gap:10px}
.url i{width:10px;height:10px;border-radius:3px;background:${glow};transform:rotate(45deg)}
.card{position:relative;width:420px;height:420px;border-radius:52px;background:${p.c};color:${fg};display:grid;place-items:center;flex:none;transform:rotate(3deg);
 box-shadow:0 30px 60px -24px rgba(22,21,26,.35),0 0 0 ${lum(p.c) > .9 ? "2px #E7E2D8" : "0 transparent"}}
.card::before{content:"";position:absolute;inset:18px;border-radius:38px;border:2px dashed ${light ? "rgba(22,21,26,.12)" : "rgba(255,255,255,.18)"}}
.card svg{width:360px;height:360px;transform:rotate(-3deg)}
.bar{position:absolute;left:0;right:0;bottom:0;height:14px;display:flex}.bar b{flex:1}
</style></head><body><div class="bg"></div><div class="dots"></div>
<div class="wrap"><div class="l"><div class="brand"><img src="${LOGO}">Rubik Academy</div><div class="k">${p.k}</div><h1>${title}</h1><p>${p.s}</p></div>
<div class="card"><svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker></defs>${p.v()}</svg></div></div>
<div class="url"><i></i>rubikacademy.fun</div><div class="bar">${STR.map(c => `<b style="background:${c}"></b>`).join("")}</div></body></html>`;
}

const only = process.argv.slice(2);
const b = await pw.chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
const pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const [slug, p] of Object.entries(PAGES)) {
    if (only.length && !only.includes(slug)) continue;
    await pg.setContent(html(p), { waitUntil: "networkidle" });
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(80);
    await pg.screenshot({ path: path.join(OUT, slug + ".png") });
    console.log("✓", slug);
}
await b.close();
