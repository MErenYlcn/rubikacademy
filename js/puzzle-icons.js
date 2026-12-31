/* Bulmaca simgeleri (antrenördeki çizimlerle aynı): PuzzleIcon("333" | "222" | "444" | "555" | "pyram" | "skewb" | "minx" | "fto" | "clock") → <svg> */
(function () {
var PZ_COL = { top: "#ffd23f", left: "#21a558", right: "#e8412f", base: "#17171f" };
function pzPoly(pts, fill, k) {
    // parçayı merkezine doğru biraz küçült: aralarda koyu "plastik" görünür
    var cx = 0, cy = 0; pts.forEach(function (p) { cx += p[0]; cy += p[1]; }); cx /= pts.length; cy /= pts.length;
    k = k || 0.84;
    return '<polygon points="' + pts.map(function (p) { return (cx + (p[0] - cx) * k).toFixed(1) + "," + (cy + (p[1] - cy) * k).toFixed(1); }).join(" ") + '" fill="' + fill + '" stroke-linejoin="round"/>';
}
var PZ_FACES = [ // [köşe, u, v, renk] — 100x100 görünümde izometrik küp
    [[12, 30], [38, -22], [38, 22], "top"],
    [[12, 30], [38, 22], [0, 44], "left"],
    [[50, 52], [38, -22], [0, 44], "right"]
];
function pzAt(f, a, b) { return [f[0][0] + f[1][0] * a + f[2][0] * b, f[0][1] + f[1][1] * a + f[2][1] * b]; }
var PZ_HULL = '<polygon points="12,30 50,8 88,30 88,74 50,96 12,74" fill="' + PZ_COL.base + '" stroke="' + PZ_COL.base + '" stroke-width="3" stroke-linejoin="round"/>';
// Stickerless küp: renkli plastik parçalar, ince yarıklar, yuvarlak köşeler ve hafif parlama
var PZ_SL = { top: "#ffd500", left: "#00a94a", right: "#d92a20" };
function pzQ(f, a, b) { var p = pzAt(f, a, b); return p[0].toFixed(1) + "," + p[1].toFixed(1); }
function pzTile(f, a0, b0, a1, b1, r) {
    return "M" + pzQ(f, a0 + r, b0) + "L" + pzQ(f, a1 - r, b0) + "Q" + pzQ(f, a1, b0) + " " + pzQ(f, a1, b0 + r) +
        "L" + pzQ(f, a1, b1 - r) + "Q" + pzQ(f, a1, b1) + " " + pzQ(f, a1 - r, b1) + "L" + pzQ(f, a0 + r, b1) +
        "Q" + pzQ(f, a0, b1) + " " + pzQ(f, a0, b1 - r) + "L" + pzQ(f, a0, b0 + r) + "Q" + pzQ(f, a0, b0) + " " + pzQ(f, a0 + r, b0) + "Z";
}
function pzCube(n) {
    var g = n > 4 ? 0.012 : 0.016, t = 1 / n, r = t * 0.16;
    var h = '<defs><linearGradient id="pzHl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".4" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>' +
        '<polygon points="12,30 50,8 88,30 88,74 50,96 12,74" fill="#141318" stroke="#141318" stroke-width="1" stroke-linejoin="round"/>';
    PZ_FACES.forEach(function (f) {
        var fill = PZ_SL[f[3]];
        for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
            var d = pzTile(f, i * t + g, j * t + g, (i + 1) * t - g, (j + 1) * t - g, r);
            h += '<path d="' + d + '" fill="' + fill + '"/><path d="' + d + '" fill="url(#pzHl)"/>';
        }
    });
    return h;
}
function pzSkewb() {
    var h = PZ_HULL;
    PZ_FACES.forEach(function (f) {
        var P = function (a, b) { return pzAt(f, a, b); }, c = PZ_COL[f[3]];
        h += pzPoly([P(.5, 0), P(1, .5), P(.5, 1), P(0, .5)], c, 0.86);
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (q) { h += pzPoly([P(q[0], q[1]), P(.5, q[1]), P(q[0], .5)], c, 0.7); });
    });
    return h;
}
function pzPyra() {
    var A = [50, 8], B = [8, 88], C = [92, 88], h = '<polygon points="50,8 8,88 92,88" fill="' + PZ_COL.base + '" stroke="' + PZ_COL.base + '" stroke-width="5" stroke-linejoin="round"/>';
    var pt = function (i, j) { return [A[0] + (B[0] - A[0]) * i / 3 + (C[0] - B[0]) * j / 3, A[1] + (B[1] - A[1]) * i / 3 + (C[1] - B[1]) * j / 3]; };
    for (var i = 0; i < 3; i++) for (var j = 0; j <= i; j++) {
        h += pzPoly([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1)], PZ_COL.left, 0.78);
        if (j < i) h += pzPoly([pt(i, j), pt(i + 1, j + 1), pt(i, j + 1)], PZ_COL.left, 0.78);
    }
    return h;
}
function pzMega() {
    var V = [], I = [], h = "";
    for (var k = 0; k < 5; k++) { var a = (-90 + 72 * k) * Math.PI / 180; V.push([50 + 44 * Math.cos(a), 54 + 44 * Math.sin(a)]); I.push([50 + 19 * Math.cos(a), 54 + 19 * Math.sin(a)]); }
    var L = function (p, q, t) { return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    h += '<polygon points="' + V.map(function (p) { return p.join(","); }).join(" ") + '" fill="' + PZ_COL.base + '" stroke="' + PZ_COL.base + '" stroke-width="5" stroke-linejoin="round"/>';
    h += pzPoly(I, "#7c3aed", 0.84);
    for (k = 0; k < 5; k++) {
        var n = (k + 1) % 5, pv = (k + 4) % 5;
        h += pzPoly([V[k], L(V[k], V[n], 1 / 3), I[k], L(V[k], V[pv], 1 / 3)], "#a78bfa", 0.8);
        h += pzPoly([L(V[k], V[n], 1 / 3), L(V[k], V[n], 2 / 3), I[n], I[k]], "#a78bfa", 0.8);
    }
    return h;
}
function pzSq1() {
    var R = function (deg) { // kare kenarında, merkezden deg açısındaki nokta
        var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), m = 40 / Math.max(Math.abs(c), Math.abs(s));
        return [50 + c * m, 50 + s * m];
    }, C = [50, 50], h = '<rect x="8" y="8" width="84" height="84" rx="6" fill="' + PZ_COL.base + '"/>';
    for (var k = 0; k < 4; k++) {
        var o = k * 90;
        h += pzPoly([C, R(o - 15), R(o + 15)], PZ_COL.top, 0.8);
        h += pzPoly([C, R(o + 15), R(o + 45), R(o + 75)], k % 2 ? PZ_COL.top : "#ffd21f", 0.86);
    }
    return h;
}
function pzFto() { // önden bakılan sekizyüzlü: elmasın dört üçgen yüzü, her biri 9 küçük üçgen
    var C = [50, 50], T = [[50, 6], [94, 50], [50, 94], [6, 50]], cols = ["#ef4444", "#2c6fe6", "#16b364", "#f97316"], h = '<polygon points="50,6 94,50 50,94 6,50" fill="' + PZ_COL.base + '" stroke="' + PZ_COL.base + '" stroke-width="5" stroke-linejoin="round"/>';
    for (var k = 0; k < 4; k++) {
        var A = C, B = T[k], D = T[(k + 1) % 4];
        var pt = function (i, j) { return [A[0] + (B[0] - A[0]) * i / 3 + (D[0] - B[0]) * j / 3, A[1] + (B[1] - A[1]) * i / 3 + (D[1] - B[1]) * j / 3]; };
        for (var i = 0; i < 3; i++) for (var j = 0; j <= i; j++) {
            h += pzPoly([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1)], cols[k], 0.74);
            if (j < i) h += pzPoly([pt(i, j), pt(i + 1, j + 1), pt(i, j + 1)], cols[k], 0.74);
        }
    }
    return h;
}
function pzClock() {
    var h = '<circle cx="50" cy="50" r="45" fill="' + PZ_COL.base + '"/><circle cx="50" cy="50" r="39" fill="#2c6fe6"/>';
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
        var x = 26 + j * 24, y = 26 + i * 24, a = ((i * 3 + j) * 47) % 360 * Math.PI / 180;
        h += '<circle cx="' + x + '" cy="' + y + '" r="9" fill="#f8fafc"/><path d="M' + x + ' ' + y + 'L' + (x + 6.5 * Math.sin(a)).toFixed(1) + ' ' + (y - 6.5 * Math.cos(a)).toFixed(1) + '" stroke="#111827" stroke-width="2.6" stroke-linecap="round"/>';
    }
    return h;
}
    // Square-1: üstte 4 köşe (uçurtma) + 4 kenar (kama), yanlarda üst katman dilimleri, ince orta katman
    function pzSq1() {
        var h = PZ_HULL, m = 0.366, n = 0.634, c = [0.5, 0.5];
        var top = PZ_FACES[0], P = function (a, b) { return pzAt(top, a, b); };
        [[[0, 0], [m, 0], c, [0, m]], [[1, 0], [1, m], c, [n, 0]], [[1, 1], [n, 1], c, [1, n]], [[0, 1], [0, n], c, [m, 1]]].forEach(function (q) {
            h += pzPoly(q.map(function (x) { return P(x[0], x[1]); }), PZ_COL.top, 0.86);
        });
        [[[m, 0], [n, 0], c], [[1, m], [1, n], c], [[n, 1], [m, 1], c], [[0, n], [0, m], c]].forEach(function (q) {
            h += pzPoly(q.map(function (x) { return P(x[0], x[1]); }), PZ_COL.top, 0.8);
        });
        [1, 2].forEach(function (k) {
            var f = PZ_FACES[k], col = PZ_COL[f[3]], Q = function (a, b) { return pzAt(f, a, b); };
            [[0, m], [m, n], [n, 1]].forEach(function (u) { h += pzPoly([Q(u[0], 0), Q(u[1], 0), Q(u[1], 0.4), Q(u[0], 0.4)], col, 0.84); });
            h += pzPoly([Q(0, 0.44), Q(1, 0.44), Q(1, 0.56), Q(0, 0.56)], col, 0.9);
            [[0, 0.5], [0.5, 1]].forEach(function (u) { h += pzPoly([Q(u[0], 0.6), Q(u[1], 0.6), Q(u[1], 1), Q(u[0], 1)], col, 0.86); });
        });
        return h;
    }
    var MAP = { "222": function () { return pzCube(2); }, "333": function () { return pzCube(3); }, "444": function () { return pzCube(4); }, "555": function () { return pzCube(5); },
        "666": function () { return pzCube(6); }, "777": function () { return pzCube(7); }, sq1: pzSq1,
        pyram: pzPyra, skewb: pzSkewb, minx: pzMega, fto: pzFto, clock: pzClock };
    window.PuzzleIcon = function (id) { return '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + (MAP[id] || MAP["333"])() + '</svg>'; };
})();
