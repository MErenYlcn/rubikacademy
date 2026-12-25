// Mekânlar ve eşyalar: ışık, kamera, oda, sokak, sınıf, telefon, bilgisayar
const W = 1920, H = 1080, DIK = !!window.DIKEY;
// Dikey (Shorts) düzeni: sahnedeki bir grup, ekranda başka yere/ölçeğe taşınır. YER[ad] = {s, ax, ay, bx, by}: sahnedeki (ax,ay) → ekrandaki (bx,by)
const YER = {}; let grupta = false;
function grup(ad, fn) { const y = DIK && YER[ad]; if (!y) return fn(); g.save(); g.setTransform(y.s, 0, 0, y.s, y.bx - y.ax * y.s, y.by - y.ay * y.s); const e = grupta; grupta = true; fn(); grupta = e; g.restore(); }
const logo = new Image(); logo.src = "../../RubikAcademyLogo.png";
const zemin = (c) => { g.fillStyle = c; g.fillRect(-W, -H, W * 3, H * 3); };
function gecisli(a, b, y0 = 0, y1 = H) { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; }
function isik(x, y, r, renk, a = 1, op = "screen") { // renk: "r,g,b"
  g.save(); g.globalCompositeOperation = op; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${renk},${a})`); q.addColorStop(.5, `rgba(${renk},${a * .35})`); q.addColorStop(1, `rgba(${renk},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
}
function kenar(a = .45) { const q = g.createRadialGradient(960, 520, 560, 960, 540, 1250); q.addColorStop(0, "rgba(12,8,40,0)"); q.addColorStop(1, `rgba(12,8,40,${a})`); g.fillStyle = q; g.fillRect(0, 0, W, H); }
function tint(renk, a, op = "multiply") { g.save(); g.globalCompositeOperation = op; g.globalAlpha = a; g.fillStyle = renk; g.fillRect(-600, -1000, W + 1200, H + 2000); g.restore(); }
function kamera(x, y, z, fn) { if (grupta) return fn(); // dikeyde kamerayı grup yerleşimi yönetir
  g.save(); g.translate(960, 540); g.scale(z, z); g.translate(-x, -y); fn(); g.restore(); }
function katman(dx, fn) { g.save(); g.translate(dx, 0); fn(); g.restore(); }
function toz(t, n, renk = "255,240,200", tohum = 7) { const r = rast(tohum); for (let i = 0; i < n; i++) { const x = (r() * W + t * (8 + r() * 20)) % W, y = (r() * H - t * (6 + r() * 14) + H * 9) % H, a = .2 + .35 * Math.sin(t * 1.4 + i * 2) ** 2; g.fillStyle = `rgba(${renk},${a})`; g.beginPath(); g.arc(x, y, 2 + r() * 4, 0, 7); g.fill(); } }
function doku(renk, t, a = 1) { g.save(); g.globalAlpha = a; g.fillStyle = renk; const k = 240, d = (t * 22) % k; for (let y = -1; y < 6; y++) for (let x = -1; x < 9; x++) { g.beginPath(); g.roundRect(x * k + d + 12, y * k + d + 12, k - 24, k - 24, 38); g.fill(); } g.restore(); }
function isinlar(x, y, renk, don, n = 14) { ile(x, y, 1, don, () => { g.fillStyle = renk; for (let i = 0; i < n; i++) { g.rotate(2 * Math.PI / n); g.beginPath(); g.moveTo(0, 0); g.lineTo(2300, -2300 * Math.tan(Math.PI / n / 2)); g.lineTo(2300, 2300 * Math.tan(Math.PI / n / 2)); g.fill(); } }); }
function golge(x, y, r) { g.fillStyle = "rgba(20,10,40,.28)"; g.beginPath(); g.ellipse(x, y, Math.max(0, r), Math.max(0, r * .2), 0, 0, 7); g.fill(); }
function konfeti(lt, n, tohum, cx, cy) {
  const r = rast(tohum); for (let i = 0; i < n; i++) {
    const a = r() * 6.28, v = 500 + r() * 1300, c = PAL[i % 6], b = 20 + r() * 26, ds = 3 + r() * 7, f = 1 - Math.exp(-lt * 1.9);
    const x = cx + Math.cos(a) * v * f * .8 + Math.sin(lt * ds * .5 + i) * 24, y = cy + Math.sin(a) * v * f * .6 - 260 * f + 170 * lt * lt * (.5 + r() * .5), q = Math.cos(lt * ds) * .8;
    if (lt > 0 && y < H + 60) ile(x, y, 1, lt * ds * (i % 2 ? 1 : -1), () => kutu(-b / 2, -b / 2, b, b, b * .25, c, 5), Math.abs(q) < .15 ? .15 : q);
  }
}
const kitaplar = (x, y, tohum, n) => { const r = rast(tohum); for (let i = 0; i < n; i++) { const w = 34 + r() * 24, h = 110 + r() * 60; kutu(x, y - h, w, h, 6, PAL[Math.floor(r() * 6)], 7); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 9, y - h + 16, w - 18, 9); g.fillRect(x + 9, y - h + 31, w - 18, 5); x += w; } };
function etiket(s, x, y, px, dolgu, renk = INK, p = 1, r = 0) { g.font = `800 ${px}px B`; const w = g.measureText(s).width + px * .9; ile(x, y, p, r, () => { kutu(-w / 2, -px * .72, w, px * 1.44, px * .42, dolgu, 9); yazi(s, 0, px * .35, px, renk); }); return w; }
function damgali(s, x, y, px, p, dolgu = "#fff", r = 0) { if (p > 0) ile(x, y, p, r, () => { g.font = `800 ${px}px B`; g.textAlign = "center"; g.lineJoin = "round"; g.lineWidth = px * .15; g.strokeStyle = INK; g.strokeText(s, 0, px * .3); yazi(s, 0, px * .3, px, dolgu); }); }

function pencere(x, y, w, h, saat) { // saat 0..1: 0 gece, .5 öğle
  const f = ((saat % 1) + 1) % 1, k = cl((Math.abs(f - .5) - .2) / .1), aks = cl(1 - Math.abs(Math.abs(f - .5) - .24) / .07);
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 16); g.clip();
  g.fillStyle = gecisli("#5cbcf0", "#c8edfb", y, y + h); g.fillRect(x, y, w, h); g.globalAlpha = aks; g.fillStyle = gecisli("#6d55b8", "#ffab5e", y, y + h); g.fillRect(x, y, w, h); g.globalAlpha = k; g.fillStyle = gecisli("#0c1440", "#2a3a86", y, y + h); g.fillRect(x, y, w, h);
  g.fillStyle = "#fff"; const r = rast(5); for (let i = 0; i < 22; i++) { g.beginPath(); g.arc(x + r() * w, y + r() * h * .7, 2 + r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
  const yer = (q) => [x + w * q, y + h * .95 - Math.sin(q * Math.PI) * h * .68];
  daire(...yer((f - .2) / .6), 42, M.sar, 7); const [ax, ay] = yer((((f + .5) % 1) - .2) / .6);
  yol(() => { g.arc(ax, ay, 38, .6, 5.1); g.quadraticCurveTo(ax - 14, ay + 4, ax + 31, ay + 21); }, M.kag, 7);
  const q = rast(12); for (let i = 0; i < 8; i++) { const bw = w / 7, bh = 40 + q() * h * .3; kutu(x + i * bw - 12, y + h - bh, bw, bh + 20, 4, k > .5 ? "#141d52" : "#5f8fc0", 5); g.fillStyle = k > .5 ? "#ffd86b" : "#d9f1fb"; for (let j = 0; j < 4; j++) if (q() > .4) g.fillRect(x + i * bw + (j % 2) * 20, y + h - bh + 16 + (j >> 1) * 24, 10, 13); }
  g.restore(); kutu(x, y, w, h, 16, null, 22); kutu(x, y, w, h, 16, null, 9, M.kag);
  yol(() => { g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); }, null, 18); yol(() => { g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); }, null, 8, M.kag); kutu(x - 26, y + h - 2, w + 52, 28, 10, M.kag, 8);
}
function perde(x, y, w, h, renk) { for (const s of [0, 1]) { const a = s ? x + w - 34 : x - 60; yol(() => { g.moveTo(a, y - 30); g.lineTo(a + 94, y - 30); g.quadraticCurveTo(a + (s ? 40 : 94), y + h * .6, a + (s ? 50 : 60), y + h + 40); g.lineTo(a + (s ? 94 : 0), y + h + 40); g.closePath(); }, renk, 8); yol(() => { g.moveTo(a + 30, y - 20); g.lineTo(a + 26 + s * 24, y + h + 30); g.moveTo(a + 62, y - 20); g.lineTo(a + 44 + s * 28, y + h + 20); }, null, 5, "rgba(20,10,40,.3)"); } kutu(x - 90, y - 46, w + 180, 20, 10, "#8b5a2b", 7); }
/* Odası yıllar içinde dolar. o: {saat, duvar:[a,b], perde, raf:[...cisim fonksiyonları], afis, lamba 0..1, px (paralaks)} */
function oda(t, o) {
  const [a, b] = o.duvar || ["#4aa3dc", "#2f7fc0"], px = o.px || 0, gece = cl((Math.abs(((o.saat % 1) + 1) % 1 - .5) - .2) / .1);
  g.fillStyle = gecisli(a, b, 0, 800); g.fillRect(-600, -1000, W + 1200, H + 2000);
  katman(px * .3, () => { g.fillStyle = "rgba(255,255,255,.06)"; for (let x = -320; x < W + 320; x += 150) g.fillRect(x, -1000, 74, H + 1000); });
  katman(px * .45, () => {
    pencere(130, 120, 400, 380, o.saat); perde(130, 120, 400, 380, o.perde || M.tur);
    if (gece < .5) { g.save(); g.globalCompositeOperation = "soft-light"; g.fillStyle = "rgba(255,240,180,.55)"; g.beginPath(); g.moveTo(170, 140); g.lineTo(520, 140); g.lineTo(1250, 1080); g.lineTo(560, 1080); g.fill(); g.restore(); }
    if (o.afis) o.afis();
  });
  katman(px * .6, () => { kutu(1290, 452, 540, 30, 8, "#e08a3c", 8); g.fillStyle = "rgba(20,10,40,.22)"; g.fillRect(1300, 486, 520, 20); (o.raf || []).forEach((fn) => fn()); });
}
function masa(y, renk = "#c8793a", px = 0) { katman(px, () => { kutu(-600, y, W + 1200, 900, 0, renk, 9); g.fillStyle = gecisli("rgba(255,255,255,.16)", "rgba(40,10,40,.30)", y, H); g.fillRect(-600, y, W + 1200, 900); yol(() => { g.moveTo(-600, y + 42); g.lineTo(W + 300, y + 42); }, null, 6); for (let i = 0; i < 6; i++) yol(() => { g.moveTo(80 + i * 330, y + 90 + (i % 3) * 45); g.lineTo(240 + i * 330, y + 90 + (i % 3) * 45); }, null, 5, "rgba(60,20,20,.25)"); }); }
function lamba(x, y, a) { yol(() => { g.moveTo(x, y - 8); g.lineTo(x - 34, y - 150); g.lineTo(x + 46, y - 250); }, null, 24); yol(() => { g.moveTo(x, y - 8); g.lineTo(x - 34, y - 150); g.lineTo(x + 46, y - 250); }, null, 11, "#9aa4b5"); daire(x - 34, y - 150, 13, "#9aa4b5", 6); kutu(x - 62, y - 18, 124, 24, 12, M.kir, 8); if (a) { isik(x + 100, y - 170, 420, "255,214,120", a * .75); daire(x + 84, y - 214, 20, "#fff3b0", 0); } ile(x + 58, y - 250, 1, .75, () => yol(() => { g.moveTo(-28, -28); g.lineTo(28, -28); g.lineTo(62, 40); g.lineTo(-62, 40); g.closePath(); }, M.kir, 8)); }
function kupa(x, y, t) { kutu(x + 50, y - 62, 36, 40, 16, null, 11); kutu(x - 6, y - 84, 74, 84, 12, "#fff", 8); kutu(x + 14, y - 58, 34, 34, 7, M.mavi, 5); for (let i = 0; i < 2; i++) yol(() => { const q = (t * .5 + i * .5) % 1; g.moveTo(x + 18 + i * 26, y - 100 - q * 30); g.quadraticCurveTo(x + 30 + i * 26, y - 118 - q * 30, x + 16 + i * 26, y - 134 - q * 30); }, null, 6, "rgba(255,255,255,.45)"); }
function saksi(x, y, t, s = 1) { ile(x, y, s, 0, () => { for (let i = 0; i < 5; i++) ile(0, -70, 1, (i - 2) * .42 + Math.sin(t * 1.3 + i) * .04, () => { yol(() => { g.moveTo(0, 0); g.quadraticCurveTo(-34, -70, 0, -150); g.quadraticCurveTo(34, -70, 0, 0); }, i % 2 ? "#3bab4c" : "#2c8f3e", 7); yol(() => { g.moveTo(0, -10); g.lineTo(0, -120); }, null, 4, "rgba(10,50,20,.5)"); }); yol(() => { g.moveTo(-50, -76); g.lineTo(50, -76); g.lineTo(36, 0); g.lineTo(-36, 0); g.closePath(); }, "#e0763c", 8); kutu(-58, -92, 116, 26, 8, "#ee8a4e", 8); }); }

function ekranKes(x, y, w, h, r, fn) { g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); fn(); g.restore(); }
function monitor(x, y, w, h, fn, renk = "#23263a") { // x,y: alt orta
  if (!DIK) { kutu(x - 60, y - 70, 120, 66, 6, "#aab2c0", 9); kutu(x - 150, y - 16, 300, 24, 12, "#c9ced8", 9); }
  isik(x, y - 60 - h / 2, w * .95, "120,190,255", .35); kutu(x - w / 2 - 20, y - 70 - h - 40, w + 40, h + 40, 26, renk, 10);
  ekranKes(x - w / 2, y - 90 - h, w, h, 10, () => { g.translate(x - w / 2, y - 90 - h); fn(); });
  g.save(); g.globalAlpha = .07; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x - w / 2, y - 90); g.lineTo(x - w * .1, y - 90 - h); g.lineTo(x + w * .15, y - 90 - h); g.lineTo(x - w * .25, y - 90); g.fill(); g.restore();
}
function telefon(x, y, s, r, fn) { ile(x, y, s, r, () => { g.fillStyle = "rgba(20,10,40,.25)"; g.beginPath(); g.roundRect(-184, -372, 400, 790, 56); g.fill(); kutu(-200, -400, 400, 800, 54, "#1c1e2b", 11); kutu(-191, -391, 382, 782, 46, null, 4, "#525874"); ekranKes(-180, -380, 360, 760, 38, () => { g.translate(-180, -380); fn(); }); daire(0, -362, 7, "#0a0b12", 0); }); }
// ---- Twisty Timer: açık kaynak kodundaki varsayılan tema ve yerleşim (#1959ff → #3b12ff) ----
const NETK = [["U", 1, 0], ["L", 0, 1], ["F", 1, 1], ["R", 2, 1], ["B", 3, 1], ["D", 1, 2]];
function acilim(st, x, y, k) { // karıştırmanın açınım resmi
  const ek = { U: [[1, 0, 0], [0, 0, 1]], D: [[1, 0, 0], [0, 0, -1]], F: [[1, 0, 0], [0, -1, 0]], B: [[-1, 0, 0], [0, -1, 0]], R: [[0, 0, -1], [0, -1, 0]], L: [[0, 0, 1], [0, -1, 0]] };
  for (const [f, fx, fy] of NETK) { const n = NORM[f], [u, v] = ek[f]; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const p = n.map((q, a) => q + u[a] * i + v[a] * j), c = st.find((q) => q.p.every((z, a) => z === p[a])).f.find((q) => q.n.every((z, a) => z === n[a])).c; g.fillStyle = c; g.strokeStyle = "#222"; g.lineWidth = 1.5; g.beginPath(); g.rect(x + (fx * 3.15 + i + 1) * k, y + (fy * 3.15 + j + 1) * k, k, k); g.fill(); g.stroke(); } }
}
function twisty(sure, o) { // 360x760; sure: metin
  const q = g.createLinearGradient(0, 0, 0, 760); q.addColorStop(0, "#1959ff"); q.addColorStop(1, "#3b12ff"); g.fillStyle = q; g.fillRect(0, 0, 360, 760);
  if (o.dalga > 0 && o.dalga < 1) { g.fillStyle = `rgba(255,193,7,${.45 * (1 - o.dalga)})`; g.beginPath(); g.arc(180, 390, 620 * eo(o.dalga), 0, 7); g.fill(); }
  const gz = 1 - (o.odak || 0); g.globalAlpha = gz;
  for (let i = 0; i < 3; i++) yol(() => { g.moveTo(26, 62 + i * 9); g.lineTo(50, 62 + i * 9); }, null, 3.5, "#fff");
  yazi("3x3x3", 180, 74, 25, "#fff", "center", 700); yazi("Normal", 180, 95, 16, "rgba(255,255,255,.75)", "center", 600); yol(() => { g.moveTo(222, 64); g.lineTo(228, 70); g.lineTo(234, 64); }, null, 3, "#fff");
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(14, 116, 332, 118, 12); g.fill(); yazi(KAR.slice(0, 8).join(" "), 180, 154, 23, "#222", "center", 600); yazi(KAR.slice(8).join(" "), 180, 184, 23, "#222", "center", 600);
  for (const x of [292, 322]) { yol(() => g.arc(x, 213, 8, .5, 5.6), null, 3, "#555"); }
  acilim(o.kar, 123, 560, 9); const st = (l, x, h) => l.forEach((s, i) => yazi(s, x, 578 + i * 21, 17, "rgba(255,255,255,.88)", h, 600));
  st(["Dev: 3.42", "Best: 1:20.41", "Worst: 1:29.87", "Count: " + o.say], 14, "left"); st(["Ao5: 1:25.16", "Ao12: 1:26.02", "Ao50: --", "Ao100: --"], 346, "right");
  g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 690, 360, 70); yol(() => { g.arc(60, 724, 13, 0, 7); g.moveTo(60, 724); g.lineTo(60, 716); g.moveTo(55, 706); g.lineTo(65, 706); }, null, 3.5, "#fff");
  for (let i = 0; i < 3; i++) yol(() => { g.moveTo(168, 715 + i * 9); g.lineTo(192, 715 + i * 9); }, null, 3.5, "rgba(255,255,255,.65)"); yol(() => { g.moveTo(286, 736); g.lineTo(286, 724); g.moveTo(298, 736); g.lineTo(298, 712); g.moveTo(310, 736); g.lineTo(310, 718); }, null, 5, "rgba(255,255,255,.65)");
  g.globalAlpha = 1; const m = sure.split("."); g.font = "800 92px B"; const w1 = g.measureText(m[0]).width; g.font = "800 58px B"; const w2 = g.measureText("." + m[1]).width, x0 = 180 - (w1 + w2) / 2; yazi(m[0], x0, 420, 92, "#fff", "left"); yazi("." + m[1], x0 + w1, 420, 58, "#fff", "left");
}
const dk = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = (s % 60).toFixed(2); return m ? `${m}:${r.padStart(5, "0")}` : r; };
