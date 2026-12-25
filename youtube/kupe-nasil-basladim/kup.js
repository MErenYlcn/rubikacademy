// Gerçek 3x3 küp: hamleler doğru uygulanır, canvas 2D'ye logodaki kalın çizgili tarzda çizilir.
const RENK = { U: "#fbcf12", D: "#ffffff", F: "#3bab4c", B: "#2b93d1", R: "#f58220", L: "#d93033" };
const INK = "#14141a";
const HAMLE = { R: [0, 1, -1], L: [0, -1, 1], U: [1, 1, -1], D: [1, -1, 1], F: [2, 1, -1], B: [2, -1, 1] };
const NORM = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1] };
function rot(v, ax, a) {
  const c = Math.cos(a), s = Math.sin(a), [x, y, z] = v;
  return ax === 0 ? [x, y * c - z * s, y * s + z * c] : ax === 1 ? [x * c + z * s, y, -x * s + z * c] : [x * c - y * s, x * s + y * c, z];
}
function cozuk() {
  const o = [];
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) {
    const p = [x, y, z], f = [];
    for (const k in NORM) if (NORM[k].reduce((a, n, i) => a + n * p[i], 0) === 1) f.push({ n: NORM[k], c: RENK[k] });
    o.push({ p, f });
  }
  return o;
}
function coz(m) { const [ax, l, d] = HAMLE[m[0]]; return { ax, l, a: d * (m.includes("2") ? 2 : 1) * (m.includes("'") ? -1 : 1) * Math.PI / 2 }; }
function uygula(st, m) {
  const { ax, l, a } = coz(m), r = (v) => rot(v, ax, a).map(Math.round);
  return st.map((c) => (c.p[ax] !== l ? c : { p: r(c.p), f: c.f.map((q) => ({ n: r(q.n), c: q.c })) }));
}
const L_ = (s) => s.trim().split(/\s+/);
const ters = (a) => [...a].reverse().map((m) => (m.includes("2") ? m : m.includes("'") ? m[0] : m + "'"));
const hepsi = (st, a) => a.reduce(uygula, st);
// Zaman çizelgeli hamle dizisi: bas = başlangıç durumu, list = [[t, hamle, süre]]
class Dizi {
  constructor(bas, list) { this.list = list; this.st = [bas]; list.forEach((h) => this.st.push(uygula(this.st.at(-1), h[1]))); }
  at(t) {
    let i = 0; while (i < this.list.length && t >= this.list[i][0] + this.list[i][2]) i++;
    const h = this.list[i];
    if (!h || t <= h[0]) return { c: this.st[i] };
    const p = (t - h[0]) / h[2], e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, m = coz(h[1]);
    return { c: this.st[i], ax: m.ax, l: m.l, a: m.a * e };
  }
}
function esit(t0, moves, aralik, sure = aralik * .8) { return moves.map((m, i) => [t0 + i * aralik, m, sure]); }

// boy: kenar uzunluğu (px); yaw/pitch/roll radyan
function kupCiz(g, cx, cy, boy, durum, yaw = -.6, pitch = .5, roll = 0, cizgi = 1) {
  const D = 9, k = boy / (durum.n || 3);
  const R = (v) => rot(rot(rot(v, 1, yaw), 0, pitch), 2, roll);
  const Ri = (v) => rot(rot(rot(v, 2, -roll), 0, -pitch), 1, -yaw);
  const cam = Ri([0, 0, D]), pr = (v) => { const w = R(v), q = k * D / (D - w[2]); return [cx + w[0] * q, cy - w[1] * q]; };
  const dist = (p) => Math.hypot(p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]);
  const ax = durum.ax ?? 1, yuz = [];
  for (const l of (durum.n === 2 ? [-.5, .5] : [-1, 0, 1]).sort((a, b) => Math.abs(cam[ax] - b) - Math.abs(cam[ax] - a))) {
    const don = durum.a && durum.l === l ? (v) => rot(v, ax, durum.a) : (v) => v;
    const cs = durum.c.filter((c) => c.p[ax] === l).map((c) => ({ c, d: dist(don(c.p)) })).sort((a, b) => b.d - a.d);
    for (const { c } of cs) for (const kn in NORM) {
      const n = NORM[kn], N = don(n), P = don(c.p), m = P.map((v, i) => v + N[i] * .5);
      if (N.reduce((s, v, i) => s + v * (cam[i] - m[i]), 0) <= 0) continue;
      const i = n.findIndex((v) => v), u = don(NORM[["U", "F", "R"][i]]), w = don(NORM[["F", "R", "U"][i]]);
      const nk = (a, b) => pr(m.map((v, j) => v + u[j] * a + w[j] * b));
      const st = c.f.find((q) => q.n.every((v, j) => v === n[j])), W = R(N);
      yuz.push({ q: [nk(-.5, -.5), nk(.5, -.5), nk(.5, .5), nk(-.5, .5)], nk, renk: st && st.c, isik: W[0] * .25 + W[1] * .75 + W[2] * .35 });
    }
  }
  const yol = (q) => { g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
  g.save(); g.lineJoin = "round"; g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = boy * .055 * cizgi; for (const y of yuz) { yol(y.q); g.stroke(); }
  g.lineWidth = 1.5;
  for (const y of yuz) {
    g.fillStyle = y.renk && !durum.siyah ? "#1d1d26" : "#24242e"; yol(y.q); g.fill(); g.stroke();
    if (!y.renk) continue;
    const e = durum.siyah ? .43 : .47, r = .12, n = y.nk; g.beginPath(); g.moveTo(...n(-e + r, -e));
    for (const [a, b, c, d] of [[e - r, -e, e, -e + r], [e, e - r, e - r, e], [-e + r, e, -e, e - r], [-e, -e + r, -e + r, -e]]) {
      g.lineTo(...n(a, b)); g.quadraticCurveTo(...n(Math.abs(a) === e ? a : c, Math.abs(b) === e ? b : d), ...n(c, d));
    }
    g.closePath(); g.fillStyle = y.renk; g.fill();
    if (boy > 90) { const p = n(-.5, -.5), q = n(.5, .5), pl = g.createLinearGradient(...p, ...q); pl.addColorStop(0, "rgba(255,255,255,.38)"); pl.addColorStop(.5, "rgba(255,255,255,0)"); pl.addColorStop(1, "rgba(20,10,60,.12)"); g.fillStyle = pl; g.fill(); }
    g.fillStyle = `rgba(20,20,60,${Math.max(0, Math.min(.2, .16 - y.isik * .26))})`; g.fill();
  }
  g.restore();
}

const IKI = (() => { const c = []; for (const x of [-.5, .5]) for (const y of [-.5, .5]) for (const z of [-.5, .5]) { const p = [x, y, z], f = []; for (const k in NORM) if (NORM[k].reduce((a, n, i) => a + n * p[i], 0) > 0) f.push({ n: NORM[k], c: RENK[k] }); c.push({ p, f }); } return { c, n: 2 }; })();
function pyraminx(g, cx, cy, boy, yaw, pitch = .28) { // düzgün dörtyüzlü, yüz başına 9 üçgen
  const h = 1.15, T = [0, h, 0], A = [0, 1, 2].map((i) => [Math.cos(i * 2.0944) * 1.08, -h * .42, Math.sin(i * 2.0944) * 1.08]);
  const D = 6, k = boy / 2, R = (v) => rot(rot(v, 1, yaw), 0, pitch), pr = (v) => { const w = R(v), q = k * D / (D - w[2]); return [cx + w[0] * q, cy - w[1] * q]; };
  const yz = [[T, A[1], A[0]], [T, A[2], A[1]], [T, A[0], A[2]], [A[0], A[1], A[2]]], rn = ["#3bab4c", "#d93033", "#2b93d1", "#fbcf12"];
  const yol = (q) => { g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
  g.save(); g.lineJoin = "round"; g.strokeStyle = INK;
  const gor = yz.map((f, i) => ({ f, i, q: f.map(pr) })).filter(({ q: [a, b, c] }) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0);
  g.lineWidth = boy * .07; for (const { q } of gor) { yol(q); g.stroke(); }
  for (const { f, i } of gor) {
    const P = (a, b) => f[0].map((v, j) => v + (f[1][j] - v) * a / 3 + (f[2][j] - v) * b / 3), ucg = [];
    for (let s = 0; s < 3; s++) for (let u = 0; u <= s; u++) { ucg.push([P(s - u, u), P(s + 1 - u, u), P(s - u, u + 1)]); if (u < s) ucg.push([P(s - u, u), P(s - u, u + 1), P(s - u - 1, u + 1)]); }
    for (const u of ucg) { const m = [0, 1, 2].map((j) => (u[0][j] + u[1][j] + u[2][j]) / 3); yol(u.map(pr)); g.fillStyle = INK; g.fill(); yol(u.map((v) => pr(v.map((q, j) => m[j] + (q - m[j]) * .86)))); g.fillStyle = rn[i]; g.fill(); }
  }
  g.restore();
}
// Üstten görünüş şeması (OLL: yalnız sarı, PLL: yan renkler) — durum gerçekten algoritmanın tersinden hesaplanır
function sema(g, x, y, b, alg, tur) {
  const st = hepsi(cozuk(), ters(L_(alg))), k = b / 3.9, bul = (p, n) => st.find((c) => c.p.every((v, i) => v === p[i])).f.find((q) => q.n.every((v, i) => v === n[i])).c, S = RENK.U;
  const kr = (a, c, w, h, r) => { g.beginPath(); g.roundRect(x + a * k, y + c * k, w * k, h * k, k * .12); g.fillStyle = r; g.fill(); g.lineWidth = Math.max(2, k * .07); g.strokeStyle = INK; g.stroke(); };
  for (let i = -1; i < 2; i++) {
    for (let j = -1; j < 2; j++) kr(i - .5, j - .5, 1, 1, bul([i, 1, j], [0, 1, 0]) === S ? S : "#9aa0ad");
    for (const [n, a, c, w, h] of [[[0, 0, 1], i - .42, 1.6, .84, .28], [[0, 0, -1], i - .42, -1.88, .84, .28], [[1, 0, 0], 1.6, i - .42, .28, .84], [[-1, 0, 0], -1.88, i - .42, .28, .84]]) {
      const c2 = bul(n[2] ? [i, 1, n[2]] : [n[0], 1, i], n); if (tur === "PLL" || c2 === S) kr(a, c, w, h, c2);
    }
  }
}
