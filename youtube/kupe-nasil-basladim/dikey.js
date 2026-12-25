// YouTube Shorts: aynı sahneler 1080×1920 düzeninde, anlatıcı sesinin süresine göre zamanlanır.
// METIN (metin.json): [sahne, sahne içi başlangıç, bitiş, ekrandaki yazı, okunuş]; SES: her satırın ses süresi (ses.py yazar)
const oda1 = { s: 1.78, ax: 560, ay: 540, bx: 540, by: 960 }, kapla = (x) => ({ ...oda1, ax: x }); // sahnenin zemini ekranı kaplar
const TABAN = { acilis: kapla(1440), pandemi: kapla(700), okul: kapla(960), ilkkup: kapla(1250), video: oda1, twisty: kapla(1290), raf: kapla(960), lise: kapla(1330), hoca: kapla(1000), f2l: kapla(700), kacti: oda1, karar: oda1, nats: kapla(960) };
const cocukYeri = (x) => ({ s: 1.1, ax: x, ay: 850, bx: 540, by: 1660 });
Object.assign(YER, {
  "ac.kup": { s: 1.35, ax: 1440, ay: 560, bx: 540, by: 1430 }, "ac.yazi": { s: 1.04, ax: 572, ay: 540, bx: 540, by: 520 }, "raf.et": { s: 1, ax: 0, ay: 0, bx: 0, by: 0 },
  "pa.kid": cocukYeri(690), "pa.ekr": { s: 1.42, ax: 1250, ay: 550, bx: 540, by: 570 },
  "il.kid": { s: 1.15, ax: 480, ay: 1060, bx: 480, by: 1935 }, "il.kup": { s: 1.05, ax: 1250, ay: 455, bx: 500, by: 458 },
  "vi.kid": cocukYeri(500), "vi.ekr": { s: 1.18, ax: 1320, ay: 515, bx: 540, by: 560 }, "vi.yazi": { s: .93, ax: 1230, ay: 420, bx: 540, by: 560 },
  "tw.kid": cocukYeri(500), "tw.tel": { s: .78, ax: 1390, ay: 470, bx: 540, by: 550 },
  "li.kid": { s: .9, ax: 520, ay: 645, bx: 540, by: 1545 }, "li.kro": { s: .82, ax: 1330, ay: 440, bx: 540, by: 570 },
  "ho.tah": { s: .92, ax: 690, ay: 370, bx: 540, by: 540 }, "ho.hoc": { s: .95, ax: 1450, ay: 800, bx: 775, by: 1690 }, "ho.kid": { s: 1, ax: 235, ay: 960, bx: 245, by: 1760 },
  "f2.kup": { s: 1.2, ax: 520, ay: 490, bx: 540, by: 1420 }, "f2.kid": { s: 1.1, ax: 960, ay: 800, bx: 540, by: 1640 },
  "ka.kid": cocukYeri(400), "ka.ekr": { s: .98, ax: 1230, ay: 470, bx: 540, by: 560 }, "ka.dam": { s: .98, ax: 1230, ay: 480, bx: 540, by: 560 },
  "kr.kid": cocukYeri(470), "kr.kart": { s: 1.12, ax: 1222, ay: 430, bx: 540, by: 560 }, "kr.chart": { s: 1.04, ax: 1230, ay: 455, bx: 540, by: 560 },
  "kr.t1": { s: .95, ax: 440, ay: 330, bx: 285, by: 430 }, "kr.t2": { s: .95, ax: 1480, ay: 330, bx: 795, by: 430 }, "kr.yol": { s: 1.15, ax: 960, ay: 800, bx: 540, by: 1560 },
  "na.pano": { s: .8, ax: 960, ay: 340, bx: 540, by: 560 }, "na.kid": { s: .87, ax: 1650, ay: 660, bx: 540, by: 1450 },
});
function hareketli(ad, t) { // zamanla değişen yerleşimler
  const ar = (a, b, p) => Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], p)]));
  if (ad === "okul") { const p = eio((t - 3.6) / 1.6), q = eio((t - 6.2) / 1.4); YER.ok = ar(ar({ s: 1.5, ax: 600, ay: 926, bx: 540, by: 1560 }, { s: 1.24, ax: 850, ay: 926, bx: 540, by: 1500 }, p), { s: 1.24, ax: 1175, ay: 926, bx: 540, by: 1500 }, q); }
  if (ad === "raf") YER.raf = ar({ s: 1.85, ax: 1560, ay: 400, bx: 540, by: 620 }, { s: 1.1, ax: 800, ay: 850, bx: 540, by: 1650 }, eio((t - 4.6) / .8));
  if (ad === "f2l") YER["f2.kart"] = ar({ s: .84, ax: 1355, ay: 497, bx: 540, by: 565 }, { s: 1.1, ax: 960, ay: 800, bx: 540, by: 1640 }, eio((t - 4.1) / .9));
  if (ad === "nats") YER["na.tel"] = { s: 1.1 * (1 + eio((t - 3) / 1.7) * .22), ax: 960, ay: 470, bx: 540, by: 660 };
}
CIZ.kapanis = (t) => {
  const B2 = METIN[K]; g.fillStyle = gecisli("#ffdb3b", "#f7a800", 0, 1920); g.fillRect(0, 0, 1080, 1920); isinlar(540, 1300, "rgba(255,255,255,.17)", t * .1); isik(540, 1300, 760, "255,255,220", .5);
  const p = eb((t - .05) / .4); ile(540, 330, p, (1 - p) * -1, () => { kutu(-105, -105, 210, 210, 48, "#fff", 10); g.drawImage(logo, 400, 300, 1200, 1360, -78, -88, 156, 176); });
  B2.son.forEach((s, i) => { const q = eb((t - .2 - i * .12) / .4); g.font = "800 150px B"; const px = Math.min(150, 150 * 960 / g.measureText(s).width); if (q) ile(540, 590 + i * 150, q, 0, () => yazi(s, 0, 0, px, INK)); });
  const e = eo((t - .05) / .5); golge(540, 1810, 210 * e); kupluCocuk({ ...[GENC, GENC, LISE, LISE2, LISE2][K], x: 540, y: 1545 + (1 - e) * 700, s: 1.3, bacak: true, elY: -74, ag: K === 0 ? "duz" : "acik", kas: K === 0 ? .7 : .1, bak: [Math.sin(t * 2.4) * .45, -.1] }, dHiz, t, 130);
  const b = eb((t - .7) / .4); if (b) { const son = K === METIN.length - 1; etiket(son ? "TAKİP ET" : `SIRADAKİ: ${K + 2}/${METIN.length}`, 540, 1730, 62, M.kir, "#fff", b * (1 + Math.sin(t * 6) * .025), -.03); }
};
let K = 0;
// ---- Zaman çizelgesi: ses süreleri → sahne zamanı ----
const GTR = .45, CIZELGE = METIN.map((b, k) => {
  const d = SES[k], n = d.length, ara = cl((30 - .15 - 1.0 - d.reduce((a, x) => a + x, 0)) / (n - 1), .16, .5); let t = .15;
  const L = b.satir.map(([sahne, a, z, m], i) => { const o = { sahne, a, z, m, t, d: d[i] }; t += d[i] + ara; return o; }), sure = t - ara + 1.0;
  L.forEach((o, i) => { o.b = i ? o.t : 0; o.e = L[i + 1]?.t ?? sure; if (L[i + 1]?.sahne === o.sahne) o.z = L[i + 1].a; else o.kes = true; }); return { L, sure };
});
const yerel = (o, T) => mix(o.a, o.z, cl((T - o.b) / (o.e - o.b)));
window.SHORTS = CIZELGE.map(({ L, sure }, k) => { // ses üretici için
  const olay = [], enerji = { acilis: 3, pandemi: 1, okul: 2, ilkkup: 3, video: 2, twisty: 3, raf: 2, lise: 3, hoca: 2, f2l: 1, kacti: 1, karar: 2, nats: 3, kapanis: 3 };
  L.forEach((o, i) => { const s = SAHNE.find((q) => q[0] === o.sahne); if (s) for (const [t, tip] of OLAY) { const lt = t - s.b; if (tip !== "vus" && lt >= o.a && lt < o.z) olay.push([o.b + (lt - o.a) / (o.z - o.a) * (o.e - o.b), tip]); } if (o.kes && L[i + 1]) olay.push([o.e - GTR, "vus"]); if (o.sahne === "kapanis" && L[i - 1]?.sahne !== "kapanis") olay.push([o.b + .25, "ding"]); });
  const N = Math.ceil(sure / 2.4), dz = ["C", "G", "Am", "F"], akor = Array.from({ length: N }, (_, b) => { const o = L.filter((q) => q.b <= b * 2.4 + 1.2).at(-1); return [dz[b % 4], b === N - 1 ? 9 : enerji[o.sahne]]; });
  return { ad: METIN[k].ad, sure, olay: olay.sort((a, b) => a[0] - b[0]), akor, ses: L.map((o, i) => [o.t, `${k}_${i}.wav`]), alt: L.map((o) => [o.t, o.t + o.d + .1, o.m]) };
});
// ---- Altyazı: kelimeler söylendikçe belirir, en çok iki satır ----
function dikYazi(o, T) {
  const px = 80, u = T - o.t; if (u < 0 || u > Math.min(o.d + .35, o.e - o.t)) return; g.font = `800 ${px}px B`;
  if (!o.say) { const kel = []; o.m.replace(/(\d\.) /g, "$1\u00a0").split("*").forEach((s, i) => s.split(/(?<= )/).forEach((w) => { if (w) { const y = kel.at(-1); if (y && !y.w.endsWith(" ")) y.ek = [w, i % 2]; else kel.push({ w, v: i % 2 }); if (y?.ek && y.ek[0] === w) y.w += w; } })); // sözcüğe bitişik ekler aynı sözcükte kalır
    const top = kel.reduce((a, k) => a + (k.a = k.w.trim().length + 4 * (k.w.match(/\d/g) || []).length + 1), 0); let c = 0; for (const k of kel) { k.t = c / top * o.d; c += k.a; k.g = g.measureText(k.w).width; }
    const sat = [[]]; let x = 0; for (const k of kel) { if (x + g.measureText(k.w.trim()).width > 930) { sat.push([]); x = 0; } sat.at(-1).push(k); x += k.g; } o.say = []; for (let i = 0; i < sat.length; i += 2) o.say.push(sat.slice(i, i + 2)); }
  let i = o.say.length - 1; while (i > 0 && u < o.say[i][0][0].t - .05) i--; const S = o.say[i];
  S.forEach((r, j) => { const w = r.reduce((a, k) => a + k.g, 0) - (r.at(-1).g - g.measureText(r.at(-1).w.trim()).width); let x = 540 - w / 2; const y = 990 + (j - (S.length - 1) / 2) * 98;
    for (const k of r) { const p = eb((u - k.t + .06) / .18), ww = g.measureText(k.w.trim()).width; if (p > 0) ile(x + ww / 2, y, p, 0, () => { g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round"; g.lineWidth = 22; g.strokeStyle = INK; g.strokeText(k.w.trim(), 0, 0); yazi(k.w.trim(), 0, 0, px, k.v ? M.sar : "#fff"); }); g.font = `800 ${px}px B`; x += k.g; } });
}
function dikHud(o, T, L) {
  g.font = "800 38px B"; g.textAlign = "center"; g.lineJoin = "round"; g.lineWidth = 11; g.strokeStyle = INK; g.strokeText(`Küpe Nasıl Başladım · ${K + 1}/${METIN.length}`, 540, 88); yazi(`Küpe Nasıl Başladım · ${K + 1}/${METIN.length}`, 540, 88, 38, "#fff");
  const s = SAHNE.find((q) => q[0] === o.sahne); if (!s || !s[3]) return; const lt = yerel(o, T), sek = o.sahne === "raf" && lt > 4.8, ad = sek ? "8. SINIF" : s[3], bas = L.find((q) => q.sahne === o.sahne).b;
  const p = sek ? eb((lt - 4.8) / .4) : eb((T - bas + .05) / .35); if (p) { g.font = "800 46px B"; const w = g.measureText(ad).width + 56; ile(44, 165, p, 0, () => { kutu(0, -40, w, 80, 24, M.sar, 8); yazi(ad, w / 2, 16, 46); }); }
  const mt = s.b + lt, j = SURE.filter((q) => mt >= q[0]).at(-1); if (j && j[1]) { const e = eb((mt - j[0]) / .4); g.font = "800 46px B"; const w = g.measureText(j[1]).width + 116; ile(1036 - w / 2, 165, .6 + .4 * e, 0, () => { kutu(-w / 2, -40, w, 80, 26, "#fff", 8); daire(-w / 2 + 46, 3, 19, j[2], 7); yol(() => { g.moveTo(-w / 2 + 46, 3); g.lineTo(-w / 2 + 46, -8); g.moveTo(-w / 2 + 38, -25); g.lineTo(-w / 2 + 54, -25); }, null, 6); yazi(j[1], 34, 16, 46); }); }
}
function dikSahne(ad, lt) { hareketli(ad, lt); g.save(); const y = TABAN[ad]; if (y) g.setTransform(y.s, 0, 0, y.s, y.bx - y.ax * y.s, y.by - y.ay * y.s); CIZ[ad](Math.max(0, lt)); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
window.renderShort = (k, T) => {
  K = k; const { L } = CIZELGE[k], i = Math.max(0, L.findLastIndex((q) => T >= q.b)), o = L[i], n = L[i + 1]; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  dikSahne(o.sahne, yerel(o, T));
  if (n && o.kes && T > o.e - GTR) { ga.drawImage(cv, 0, 0); dikSahne(n.sahne, n.a); gb.drawImage(cv, 0, 0); g.save(); GECIS[SAHNE.find((q) => q[0] === n.sahne)?.[2]?.replace("kes", "daire") || "cikart"]((T - o.e + GTR) / GTR); g.restore(); }
  dikHud(o, T, L); dikYazi(o, T); // yazı ve başlık her zaman üstte
  const f = cl((T - CIZELGE[k].sure + .25) / .25); if (f) { g.fillStyle = `rgba(20,20,26,${f})`; g.fillRect(0, 0, 1080, 1920); }
};
