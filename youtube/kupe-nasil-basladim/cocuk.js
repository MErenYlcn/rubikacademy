// Çizim yardımcıları ve ana karakter (kemikli kukla: eller hedefe uzanır)
const cv = document.getElementById("c"), g = cv.getContext("2d", { willReadFrequently: true });
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, p) => a + (b - a) * p;
const eo = (p) => 1 - Math.pow(1 - cl(p), 3), eio = (p) => { p = cl(p); return p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; };
const eb = (p) => { p = cl(p); return p === 0 ? 0 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2; };
const M = { mavi: "#2b93d1", lac: "#1b6fb8", tur: "#f58220", yes: "#3bab4c", kir: "#d93033", sar: "#fbcf12", bey: "#ffffff", kag: "#fff8e8" };
const PAL = [M.mavi, M.tur, M.yes, M.kir, M.sar, M.bey];
function yol(fn, dolgu, w = 9, renk = INK) { g.beginPath(); fn(g); if (dolgu) { g.fillStyle = dolgu; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = renk; g.lineJoin = g.lineCap = "round"; g.stroke(); } }
const kutu = (x, y, w, h, r, d, l = 9, c) => yol(() => g.roundRect(x, y, w, h, r), d, l, c);
const daire = (x, y, r, d, l = 9, ry = r) => yol(() => g.ellipse(x, y, Math.max(0, r), Math.max(0, ry), 0, 0, 7), d, l);
function ile(x, y, s, r, fn, sy = s) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, sy); fn(); g.restore(); }
function yazi(s, x, y, px, renk = INK, hiza = "center", w = 800) { g.font = `${w} ${px}px B`; g.textAlign = hiza; g.textBaseline = "alphabetic"; g.fillStyle = renk; g.fillText(s, x, y); }
function rast(seed) { let s = seed * 7919 + 13; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }

function kol(sx, sy, hx, hy, yon, renk, A = 112) { // iki kemikli kol
  const dx = hx - sx, dy = hy - sy, d = Math.min(Math.hypot(dx, dy), 2 * A - 2), b = Math.atan2(dy, dx), a = Math.acos(d / (2 * A)) * yon;
  const ex = sx + A * Math.cos(b + a), ey = sy + A * Math.sin(b + a), tx = sx + d * Math.cos(b), ty = sy + d * Math.sin(b);
  const c = () => { g.moveTo(sx, sy); g.quadraticCurveTo(mix(sx, ex, .95), mix(sy, ey, .95), mix(ex, tx, .35), mix(ey, ty, .35)); g.lineTo(tx, ty); };
  yol(c, null, 64); yol(c, null, 48, renk); g.save(); g.translate(0, 11); yol(c, null, 22, "rgba(40,10,60,.10)"); g.restore();
  return [tx, ty];
}
const el = (x, y, ten) => daire(x, y, 29, ten, 9);
function tutanEl(x, y, ten, yon, fl = 0) { // küpü kavrayan el; işaret parmağı hamlede fiskeler
  const p = [[-20, 30 + 6 * fl, -34 * fl], [-2, 27, 0], [15, 22, 0]];
  const c = () => { for (const [dy, l, a] of p) { g.moveTo(x, y + dy); g.lineTo(x + yon * l, y + dy + a); } };
  yol(c, null, 32); daire(x - yon * 6, y, 28, INK, 9); yol(c, null, 18, ten); daire(x - yon * 6, y, 28, ten, 0);
  yol(() => { g.moveTo(x + yon * 8, y - 11); g.lineTo(x + yon * 22, y - 11); g.moveTo(x + yon * 8, y + 7); g.lineTo(x + yon * 20, y + 7); }, null, 4, "rgba(20,20,26,.55)");
}
const golgeli = (fn, renk = "rgba(40,10,60,.16)") => { g.save(); g.clip(); g.fillStyle = renk; g.beginPath(); fn(); g.fill(); g.restore(); };
/* o: x,y (kalça), s, hoodie, sac, ten, tarz, ag (ağız), kas (kaş -1..1), bak [x,y], egik, solEl, sagEl, on() (gövde ile eller arası), bacak, goz (0..1 açıklık) */
function cocuk(o, t) {
  if (DIK && !o.yan && Math.abs(o.bak?.[0] || 0) > .5) o = { ...o, bak: [Math.sign(o.bak[0]) * .25, -.75] }; // dikeyde nesne yukarıda
  const h = o.hoodie || M.sar, ten = o.ten || "#f6c79b", sac = o.sac || "#3a2418", nefes = Math.sin(t * 2.4 + o.x) * 3;
  ile(o.x, o.y, o.s || 1, o.don || 0, () => {
    if (o.bacak) for (const y of [-1, 1]) {
      const [fx, fy] = o.bacak === true ? [y * 48, 190] : o.bacak[(y + 1) / 2];
      const b = () => { g.moveTo(y * 36, -10); g.quadraticCurveTo(y * 60 + fx * .1, fy * .5, fx, fy); }; yol(b, null, 72); yol(b, null, 54, "#26417e");
      yol(() => { g.moveTo(fx - 34, fy + 26); g.lineTo(fx - 34, fy + 2); g.quadraticCurveTo(fx, fy - 26, fx + 32, fy + 2); g.quadraticCurveTo(fx + 44 , fy + 8, fx + 40, fy + 26); g.closePath(); }, M.bey);
    }
    g.translate(0, nefes);
    // kapüşon + gövde
    if (o.canta) kutu(-104, -186, 208, 176, 50, o.canta);
    yol(() => g.ellipse(0, -192, 82, 42, 0, 0, 7), h); golgeli(() => g.ellipse(0, -176, 60, 30, 0, 0, 7), "rgba(40,10,60,.28)");
    yol(() => { g.moveTo(-88, 14); g.quadraticCurveTo(-96, -90, -84, -158); g.quadraticCurveTo(-70, -200, 0, -200); g.quadraticCurveTo(70, -200, 84, -158); g.quadraticCurveTo(96, -90, 88, 14); g.quadraticCurveTo(0, 34, -88, 14); }, h); golgeli(() => { g.moveTo(34, -210); g.quadraticCurveTo(70, -80, 30, 40); g.lineTo(120, 40); g.lineTo(120, -210); });
    if (o.canta) for (const y of [-1, 1]) { yol(() => { g.moveTo(y * 56, -188); g.quadraticCurveTo(y * 62, -90, y * 78, -40); }, null, 30); yol(() => { g.moveTo(y * 56, -188); g.quadraticCurveTo(y * 62, -90, y * 78, -40); }, null, 16, o.canta); }
    const sl = Math.sin(t * 3.1 + 1) * 5; yol(() => { g.moveTo(-22, -178); g.quadraticCurveTo(-24, -150, -24 + sl, -128); g.moveTo(22, -178); g.quadraticCurveTo(24, -150, 24 + sl, -130); }, null, 7, "#fff8e8");
    if (!o.on) yol(() => { g.moveTo(-50, -14); g.lineTo(-36, -62); g.lineTo(36, -62); g.lineTo(50, -14); }, null, 7);
    // kafa
    ile(0, -196, o.kafa || 1, o.egik || 0, () => {
      kutu(-26, -26, 52, 44, 14, ten); const bx = (o.bak?.[0] || 0), by = (o.bak?.[1] || 0);
      const tz = o.tarz || 0;
      if (tz === 1) { yol(() => { g.moveTo(-108, -130); g.quadraticCurveTo(-138, 0, -96, 34); g.quadraticCurveTo(0, 62, 96, 34); g.quadraticCurveTo(138, 0, 108, -130); }, sac); kutu(-26, -26, 52, 50, 14, ten); }
      if (tz === 2) { daire(-104, -178, 42, sac); daire(104, -178, 42, sac); }
      daire(-100, -92, 22, ten); daire(100, -92, 22, ten);
      yol(() => { g.moveTo(-100, -120); g.quadraticCurveTo(-104, -6, 0, -4); g.quadraticCurveTo(104, -6, 100, -120); g.quadraticCurveTo(98, -210, 0, -210); g.quadraticCurveTo(-98, -210, -100, -120); }, ten); golgeli(() => { g.moveTo(66, -220); g.quadraticCurveTo(108, -90, 10, 0); g.lineTo(130, 10); g.lineTo(130, -220); }, "rgba(150,40,40,.13)"); golgeli(() => g.ellipse(0, -172, 110, 44, 0, 0, 7), "rgba(120,40,40,.18)");
      // yanak
      g.fillStyle = "rgba(230,80,60,.28)"; for (const y of [-1, 1]) { g.beginPath(); g.ellipse(y * 64 + bx * 5, -58 + by * 4, 17, 11, 0, 0, 7); g.fill(); }
      // göz
      const kirp = ((t + (o.faz ?? o.x * .013)) % 3.1) < .13 ? .08 : 1, ac = Math.min(kirp, o.goz ?? 1);
      for (const y of [-1, 1]) {
        const ex = y * 40 + bx * 11, ey = -92 + by * 9;
        if (o.ag === "sevinc") yol(() => { g.moveTo(ex - 17, ey + 7); g.quadraticCurveTo(ex, ey - 21, ex + 17, ey + 7); }, null, 9);
        else if (ac < .2) yol(() => { g.moveTo(ex - 15, ey); g.quadraticCurveTo(ex, ey + 8, ex + 15, ey); }, null, 8);
        else { daire(ex, ey, 14, INK, 0, 19 * ac); if (ac > .6) daire(ex + 4 + bx * 3, ey - 7, 5, "#fff", 0); }
        const kb = o.kas || 0; yol(() => { g.moveTo(ex - 19, ey - 36 + (y > 0 ? 1 : 0) * -kb * 12 - Math.abs(Math.min(0, kb)) * 6); g.lineTo(ex + 19, ey - 36 + (y < 0 ? 1 : 0) * -kb * 12 - Math.abs(Math.min(0, kb)) * 6); }, null, 9);
      }
      yol(() => { g.moveTo(-7 + bx * 13, -66 + by * 9); g.quadraticCurveTo(bx * 13, -59 + by * 9, 7 + bx * 13, -66 + by * 9); }, null, 6);
      if (o.gozluk) { for (const y of [-1, 1]) yol(() => g.arc(y * 41 + bx * 11, -90 + by * 9, 31, 0, 7), "rgba(255,255,255,.18)", 7); yol(() => { g.moveTo(-10 + bx * 11, -92 + by * 9); g.lineTo(10 + bx * 11, -92 + by * 9); }, null, 7); }
      g.save(); g.translate(bx * 10, by * 7);
      const ag = o.ag || "gul";
      if (ag === "gul") yol(() => { g.moveTo(-23, -42); g.quadraticCurveTo(0, -20, 23, -42); }, null, 8);
      if (ag === "duz") yol(() => { g.moveTo(-16, -36); g.lineTo(16, -36); }, null, 8);
      if (ag === "uzgun") yol(() => { g.moveTo(-20, -28); g.quadraticCurveTo(0, -48, 20, -28); }, null, 8);
      if (ag === "o") daire(0, -34, 11, "#8c1f2b", 7, 14);
      if (ag === "acik" || ag === "sevinc") { yol(() => { g.moveTo(-32, -48); g.quadraticCurveTo(0, -40, 32, -48); g.quadraticCurveTo(26, -10, 0, -10); g.quadraticCurveTo(-26, -10, -32, -48); }, "#8c1f2b", 8); daire(0, -19, 13, "#f2707a", 0, 6); }
      g.restore();
      // saç
      if (tz === 0) yol(() => { g.moveTo(-104, -108); g.quadraticCurveTo(-130, -205, -50, -226); g.quadraticCurveTo(-28, -256, 22, -238); g.quadraticCurveTo(120, -238, 105, -108); g.quadraticCurveTo(94, -140, 74, -160); g.quadraticCurveTo(50, -142, 18, -160); g.quadraticCurveTo(-18, -138, -46, -158); g.quadraticCurveTo(-88, -146, -104, -108); }, sac), yol(() => { g.moveTo(-66, -196); g.quadraticCurveTo(-30, -222, 14, -214); g.moveTo(38, -208); g.quadraticCurveTo(56, -202, 66, -190); }, null, 9, "rgba(255,220,180,.28)");
      if (tz === 1) yol(() => { g.moveTo(-108, -104); g.quadraticCurveTo(-124, -228, 0, -228); g.quadraticCurveTo(124, -228, 108, -104); g.quadraticCurveTo(70, -140, 30, -178); g.quadraticCurveTo(-30, -138, -108, -104); }, sac);
      if (tz === 2) yol(() => { g.moveTo(-104, -116); g.quadraticCurveTo(-112, -222, 0, -222); g.quadraticCurveTo(112, -222, 104, -116); g.quadraticCurveTo(0, -196, -104, -116); }, sac);
      if (tz === 3) { yol(() => { g.moveTo(-108, -136); g.quadraticCurveTo(-108, -236, 0, -236); g.quadraticCurveTo(108, -236, 108, -136); g.closePath(); }, o.sapka || M.kir); kutu(-116, -152, 232, 34, 17, M.bey); daire(0, -242, 21, M.bey); }
    });
    const l = o.solEl || [-105, -20], r = o.sagEl || [105, -20];
    const ly = l[1] < -250 ? -1 : 1, ry = r[1] < -250 ? -1 : 1, lA = ly < 0 ? 180 : 112, rA = ry < 0 ? 180 : 112; // eller yukarıdayken kol uzar, dirsek dışa bakar
    if (o.on && o.arkaKol) { const a = kol(-76, -158, ...l, ly, h, lA), b = kol(76, -158, ...r, -ry, h, rA); o.on(); tutanEl(...a, ten, 1, o.fl > 0 ? o.fl : 0); tutanEl(...b, ten, -1, o.fl < 0 ? -o.fl : 0); }
    else { if (o.on) o.on(); const a = kol(-76, -158, ...l, ly, h, lA), b = kol(76, -158, ...r, -ry, h, rA); el(...a, ten); el(...b, ten); }
  });
}
// Elinde küp çeviren hazır poz
function kupluCocuk(o, dizi, t, boy = 120) {
  const s = Math.sin(t * 9) * 5, y = o.elY ?? -62;
  const d = dizi.at(t), fl = d.a ? Math.sin(Math.PI * Math.min(1, Math.abs(d.a) / 1.57)) * (d.a > 0 ? 1 : -1) : 0;
  cocuk({ fl, solEl: [-boy * .72, y + s], sagEl: [boy * .72, y - s], arkaKol: true, on: () => kupCiz(g, 0, y, boy, d, -.6 + Math.sin(t * 2) * .12, .5, Math.sin(t * 4.5) * .06, 1.2), bak: [0, .9], egik: Math.sin(t * 1.6) * .03, ...o }, t);
}
