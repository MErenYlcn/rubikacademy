// Hikâye: sahneler, altyazılar ve zamanlama. 100 BPM; 1 ölçü = 2,4 sn, sahneler ölçü başında değişir.
const V = .6, O = 2.4, W = 1920, H = 1080;
const SAHNE = [["acilis", 2], ["merak", 4], ["hirs", 5], ["algoritma", 4], ["katman", 4], ["cozum", 4], ["hiz", 4], ["paylas", 4], ["son", 5]];
let _t = 0; const B = {}; for (const s of SAHNE) { s[2] = _t; B[s[0]] = _t; _t += s[1] * O; s[3] = _t; }
window.DURATION = _t;
// ---- Altyazılar: [sahne, başlangıç, bitiş (sahne içi sn), metin]; *vurgu* ----
const ALT = [
  ["merak", .5, 4.6, "Her şey rafta duran *karışık bir küple* başladı."],
  ["merak", 5.6, 9.2, "Elime aldım ve bir daha *bırakamadım*."],
  ["hirs", .5, 3.3, "Uğraştım, *bir yüzünü* yaptım!"],
  ["hirs", 3.6, 6.8, "İkincisine geçince *ilki bozuldu*."],
  ["hirs", 7.2, 11.6, "Günlerce denedim. *Olmadı*."],
  ["algoritma", .4, 4.6, "Sonra işin sırrını öğrendim: *algoritmalar*."],
  ["algoritma", 5.0, 9.2, "Aynı 4 hamleyi *6 kez* yap, küp başa döner!"],
  ["katman", .4, 9.2, "Artık bir yolum vardı: *katman katman* çözmek."],
  ["cozum", .3, 2.9, "Ve sonunda… *tek bir hamle* kaldı."],
  ["cozum", 5.6, 9.2, "O anki hissi *hiç unutmadım*."],
  ["hiz", .4, 4.5, "Okulda, otobüste, yatakta… *küp hep elimdeydi*."],
  ["hiz", 5.2, 9.2, "Dakikalar, *saniyelere* indi."],
  ["paylas", .4, 4.4, "Öğrendiklerimi *paylaşmak* istedim…"],
  ["paylas", 4.9, 9.2, "ve *Rubik Academy*'yi kurdum."],
].map(([s, a, b, m]) => [B[s] + a, B[s] + b, m]);
window.ALT = ALT;
// ---- Küp dizileri ----
const KAR = L_("R U2 F' L D' B2 R' U F L2 D B' R2 U'"), karisik = hepsi(cozuk(), KAR);
const dKarisik = new Dizi(karisik, []);
const dAcilis = new Dizi(karisik, esit(1.2, L_("R U' F2 L' U R' F"), V / 2, .24).concat(esit(3.6, L_("U R2 F'"), V / 2, .24)));
const xx = (a) => a.map((m) => ({ D: "F", F: "U", U: "B", B: "D", R: "R", L: "L" })[m[0]] + m.slice(1)); // D katmanını F'ye taşır
const birYuz = hepsi(cozuk(), xx(L_("U R U' R' U' F' U F U U' L' U L U F U' F' U2 U B U' B' U' R' U R R U R' U R U2 R' U' R U R' U' R' F R2 U' R' U' R U R' F'")));
const yap = L_("L' D R2 U' F' D2 R U'"), boz = L_("R U L' D2 F R' U2 L D' R2 U F' L2 U'");
const dHirs = new Dizi(hepsi(birYuz, ters(yap)), esit(.6, yap, V / 2, .24).concat(esit(3.9, boz, V / 3, .17)));
const sexy = L_("R U R' U'"), dAlg = new Dizi(cozuk(), [...esit(O, sexy, V, .3), ...esit(2 * O, sexy, V / 2, .22), ...esit(2 * O + 2 * V, [...sexy, ...sexy, ...sexy, ...sexy], V / 4, .13)]);
const S1 = L_("F R' D2 L B' D"), S2 = L_("U R U' R' L' U L U2 B U B' U' R' U2 R L U' L'"), S3 = L_("R U R' U R U2 R' R U R' U' R' F R2 U' R' U' R U R' F'"), SON = ["U'"];
const cBas = hepsi(cozuk(), ters([...S1, ...S2, ...S3, ...SON])), T1 = .6, T2 = T1 + 6 * V / 2 + .3, T3 = T2 + S2.length * V / 4 + .3;
const dKat = new Dizi(cBas, [...esit(T1, S1, V / 2, .24), ...esit(T2, S2, V / 4, .13), ...esit(T3, S3, V / 4, .13)]);
const DON = 3.0, dSon = new Dizi(hepsi(cozuk(), ters(SON)), [[DON, "U'", 1.55]]), PAT = DON + 1.8; // PAT = patlama anı (2. ölçü sonu)
const surekli = (n) => new Dizi(karisik, esit(0, Array.from({ length: 70 }, (_, i) => ["R", "U", "R'", "F", "U'", "L", "D", "B'", "L'", "U2"][(i * 7 + n) % 10]), .15, .12));
const dC = [0, 3, 6, 8, 5].map(surekli);
// ---- Ses efektleri için olay listesi ----
const E = []; const tik = (b, d) => d.list.forEach((h) => E.push([B[b] + h[0], "tik"]));
tik("acilis", dAcilis); tik("hirs", dHirs); tik("algoritma", dAlg); tik("katman", dKat); dC[0].list.slice(2, 30).forEach((h) => E.push([B.hiz + h[0], "tik2"]));
SAHNE.slice(1).forEach((s) => s[0] !== "cozum" && E.push([s[2] - .35, "vus"]));
E.push([.55, "tok"], [B.merak + 4.65, "hop"], [B.merak + 5.4, "tok"], [B.merak + 2.4, "hop"], [B.merak + 3.0, "hop"], [B.merak + 3.6, "hop"], [B.cozum + DON + 1.5, "tik"], [B.cozum + PAT, "pat"], [B.paylas + 5, "ding"], [B.son + .5, "ding"]);
E.push([B.algoritma + 2 * O + 2 * V + 2.4, "ding"], [B.katman + T2 - .3, "ding"], [B.katman + T3 - .3, "ding"]);
for (let i = 0; i < 6; i++) E.push([B.hirs + 7.3 + i * .6, "kagit"]); for (let i = 0; i < 7; i++) E.push([B.hiz + 5.35 + i * .4, "hop"]);
for (let i = 0; i < 4; i++) E.push([B.paylas + 6 + i * .3, "hop"]);
window.OLAY = E.sort((a, b) => a[0] - b[0]);

const logo = new Image(); logo.src = "../../RubikAcademyLogo.png";
const zemin = (c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
function doku(renk, t, a = 1) { // kayan küp çıkartmaları
  g.save(); g.globalAlpha = a; g.fillStyle = renk; const k = 240, d = (t * 22) % k;
  for (let y = -1; y < 6; y++) for (let x = -1; x < 9; x++) { g.beginPath(); g.roundRect(x * k + d + 12, y * k + d + 12, k - 24, k - 24, 38); g.fill(); } g.restore();
}
function masa(y, renk) { kutu(-60, y, W + 120, 500, 0, renk, 11); yol(() => { g.moveTo(-20, y + 46); g.lineTo(W + 20, y + 46); }, null, 7); }
function golge(x, y, r) { g.fillStyle = "rgba(20,20,26,.25)"; g.beginPath(); g.ellipse(x, y, Math.max(0, r), Math.max(0, r * .2), 0, 0, 7); g.fill(); }
function pencere(x, y, w, h, gun) { // gun: 0 gece, tam sayılar arası gün döngüsü
  const f = ((gun % 1) + 1) % 1, gece = f < .25 || f > .75 ? 1 : 0, k = cl((Math.abs(f - .5) - .2) / .1);
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 20); g.clip();
  g.fillStyle = "#8fd3f2"; g.fillRect(x, y, w, h); g.globalAlpha = k; g.fillStyle = "#17245c"; g.fillRect(x, y, w, h);
  g.fillStyle = "#fff"; const r = rast(5); for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(x + r() * w, y + r() * h, 3 + r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
  const yer = (q) => [x + w * q, y + h * .95 - Math.sin(q * Math.PI) * h * .68];
  daire(...yer((f - .2) / .6), 44, M.sar, 8); const [ax, ay] = yer((((f + .5) % 1) - .2) / .6);
  yol(() => { g.arc(ax, ay, 40, .6, 5.1); g.quadraticCurveTo(ax - 14, ay + 4, ax + 33, ay + 22); }, M.kag, 8);
  g.restore(); kutu(x, y, w, h, 20, null, 16); kutu(x, y, w, h, 20, null, 6, M.kag);
  yol(() => { g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); }, null, 9);
  kutu(x - 26, y + h - 4, w + 52, 28, 10, M.kag);
}
function konfeti(lt, n, tohum, cx, cy) {
  const r = rast(tohum); for (let i = 0; i < n; i++) {
    const a = r() * 6.28, v = 500 + r() * 1300, c = PAL[i % 6], b = 20 + r() * 26, ds = 3 + r() * 7, f = 1 - Math.exp(-lt * 1.9);
    const x = cx + Math.cos(a) * v * f * .8 + Math.sin(lt * ds * .5 + i) * 24, y = cy + Math.sin(a) * v * f * .6 - 260 * f + 170 * lt * lt * (.5 + r() * .5);
    if (y < H + 60) ile(x, y, 1, lt * ds * (i % 2 ? 1 : -1), () => kutu(-b / 2, -b / 2, b, b, b * .25, c, 5), Math.cos(lt * ds) * .8 || .1);
  }
}
const kitaplar = (x, y, tohum, n) => { const r = rast(tohum); for (let i = 0; i < n; i++) { const w = 34 + r() * 24, h = 110 + r() * 60; kutu(x, y - h, w, h, 6, PAL[Math.floor(r() * 6)], 8); x += w; } };
function laptop(x, y, s, fn) { ile(x, y, s, 0, () => { kutu(-230, -300, 460, 300, 24, "#2a2d3a"); g.save(); g.beginPath(); g.roundRect(-208, -280, 416, 260, 12); g.clip(); g.fillStyle = "#fff"; g.fillRect(-208, -280, 416, 260); fn(); g.restore(); kutu(-275, -4, 550, 34, 14, "#c9ced8"); }); }

const CIZ = {
  acilis(t) {
    zemin(M.sar); doku("#f5c400", t);
    const d = cl(t / .55), y = d < 1 ? mix(-420, 560, d * d) : 560 - Math.abs(Math.sin((t - .55) * 5.2)) * 120 * Math.exp(-(t - .55) * 4), ez = t > .55 ? Math.exp(-(t - .55) * 9) * .22 : 0;
    golge(1440, 880, 300 * d); g.save(); g.translate(1440, y + 280); g.scale(1 + ez, 1 - ez); kupCiz(g, 0, -280, 410, dAcilis.at(t), -.65 + (1 - eo(t / 1.4)) * -3 + t * .1, .52); g.restore();
    ["Küpe", "nasıl", "başladım"].forEach((s, i) => { const p = eb((t - .15 - i * .18) / .45); ile(150, 420 + i * 195, p, (1 - p) * -.15, () => { g.lineJoin = "round"; yazi(s, 0, 0, 205, INK, "left"); }); });
    const p = eo((t - .9) / .5); g.globalAlpha = p; g.save(); g.globalCompositeOperation = "multiply"; g.drawImage(logo, 400, 300, 1200, 1360, 146, 108, 106, 120); g.restore(); yazi("Rubik Academy", 268, 192, 60, INK, "left", 700); g.globalAlpha = 1;
  },
  merak(t) {
    const z = 1 + eio((t - 1.2) / 2.5) * .1 - eio((t - 4.6) / .8) * .1, gor = t > 2.6, tut = t > 5.5;
    g.save(); g.translate(1150, 480); g.scale(z, z); g.translate(-1150, -480);
    zemin("#3f9fd8"); g.fillStyle = "#3895cd"; for (let x = 0; x < W; x += 160) g.fillRect(x, 0, 80, H);
    pencere(170, 120, 400, 370, .02 + t * .004);
    kutu(1250, 430, 540, 32, 8, M.tur); kitaplar(1275, 426, 4, 4); kitaplar(1625, 426, 9, 3);
    // raftan masaya atlayan küp
    const at = cl((t - 4.65) / .75), hop = t < 4.4 && t > 2.4 ? Math.abs(Math.sin((t - 2.4) / .6 * Math.PI)) * 34 : 0;
    const kx = mix(1540, 1010, at), ky = at > 0 ? mix(370, 700, at) - Math.sin(at * Math.PI) * 210 : 370 - hop;
    if (gor && t < 5.4) ile(kx, ky, 1, 0, () => { for (let i = 0; i < 8; i++) { const a = i * .785 + t * .8, r = 105 + Math.sin(t * 8) * 8; yol(() => { g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * (r + 30), Math.sin(a) * (r + 30)); }, null, 11, M.sar); } });
    const al = eio((t - 5.5) / .5), bx = 800, by = 800;
    if (!tut) {
      cocuk({ x: bx, y: by, s: 1.3, ag: gor ? "o" : "duz", kas: gor ? 0 : .5, goz: gor ? 1 : .55, bak: gor ? [1, at > .5 ? .2 : -.7] : [-.2, .5], egik: gor ? .04 : -.13, solEl: gor ? [-110, -20] : [-70, -196], sagEl: [120, -24] }, t);
      masa(770, "#c8793a"); if (gor || true) { if (!gor) { kutu(980, 742, 150, 22, 5, M.bey); kutu(990, 722, 140, 22, 5, M.kir); } }
      golge(kx, 772, 80 * at); kupCiz(g, kx, ky, 128, dKarisik.at(0), -.6 - at * 6.28, .5, Math.sin(t * 18) * (hop ? .06 : 0), 1.2);
    } else {
      const p = [mix((1010 - bx) / 1.3, 0, al), mix((700 - by) / 1.3, -96, al)];
      cocuk({ x: bx, y: by, s: 1.3, ag: "acik", bak: [mix(1, 0, al), .8], kas: .2, egik: Math.sin(t * 2) * .05, solEl: [mix(-110, p[0] - 72, al), mix(-20, p[1], al)], sagEl: [p[0] + 76, p[1]], arkaKol: true, on: () => {} }, t);
      masa(770, "#c8793a");
      kupCiz(g, bx + p[0] * 1.3, by + p[1] * 1.3, mix(128, 160, al), dKarisik.at(0), -.6 + Math.sin(t * 2.2) * .7 * al, .5, 0, 1.2);
      for (const y of [-1, 1]) daire(bx + 1.3 * (p[0] + y * 76), by + 1.3 * p[1] + (al < 1 && y < 0 ? 0 : 0), 37, "#f6c79b", 11);
    }
    g.restore();
  },
  hirs(t) {
    const gun = t < 7.2 ? .5 : .5 + (t - 7.2) / 1.2, gece = cl((Math.abs(((gun % 1) + 1) % 1 - .5) - .2) / .1);
    zemin("#dd4244"); g.fillStyle = "#d33a3c"; for (let y = 0; y < H; y += 180) for (let x = (y / 180 % 2) * 90; x < W; x += 180) { g.beginPath(); g.roundRect(x, y, 84, 84, 16); g.fill(); }
    pencere(110, 110, 330, 320, gun);
    // duvar takvimi
    const n = t < 7.3 ? 0 : Math.min(6, Math.floor((t - 7.3) / .6) + 1);
    kutu(1530, 120, 260, 300, 18, M.kag); kutu(1530, 120, 260, 70, 18, M.lac); yazi(String(n + 1), 1660, 355, 160); yazi("GÜN", 1660, 173, 46, "#fff");
    for (let i = 0; i < n; i++) { const q = t - 7.3 - i * .6; if (q < 1.6) ile(1660 - q * 260 * (i % 2 ? 1 : -.35), 305 + q * q * 520 - q * 120, 1, q * (i % 2 ? -2.4 : 2), () => { kutu(-130, -115, 260, 230, 14, M.kag); yazi(String(i + 1), 0, 55, 150); }); }
    const bozuk = t > 4.1, pes = eio((t - 7.3) / .7), kap = t > 9.6;
    const x = 560;
    if (t < 7.2) { kupluCocuk({ x, y: 800, s: 1.35, elY: -92, ag: t < 2.9 ? "duz" : bozuk ? "uzgun" : "acik", kas: t < 2.9 ? -.5 : bozuk ? -.9 : .2, bak: t > 2.9 && t < 3.9 ? [.2, 0] : [0, .9] }, dHirs, t, 130); masa(780, "#8b4a2b"); }
    else { // başı masaya düşer
      cocuk({ x, y: 800 + pes * 75, s: 1.35, egik: mix(0, .32, pes) + Math.sin(t * 2) * .02, ag: "uzgun", goz: kap ? .1 : .5, kas: 1, bak: [.6, .6], solEl: [-130, -28], sagEl: [mix(90, 175, pes), -40] }, t); masa(780, "#8b4a2b");
      for (const y of [-120, 150]) daire(x + y * 1.35, 778, 38, "#f6c79b", 11);
      if (kap) for (let i = 0; i < 3; i++) { const q = ((t * .7 + i / 3) % 1); g.globalAlpha = 1 - q; yazi("z", 800 + q * 90 + i * 12, 440 - q * 200, 60 + q * 60, "#fff"); g.globalAlpha = 1; }
    }
    // büyük küp
    const sar = bozuk && t < 7 ? Math.sin(t * 40) * 7 * cl(5.4 - t) : 0, ks = 1 - pes * .42, s1 = eb((t - .1) / .5), parla = cl((t - 2.95) / .3) * cl((3.95 - t) / .2);
    const Y = mix(500, 650, pes);
    if (parla > 0) ile(1130, Y, eb(parla), t * .5, () => { for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); kutu(300, -13, 80, 26, 13, M.sar, 8); } });
    golge(1130, 800, 220 * s1 * ks); kupCiz(g, 1130 + sar, Y, 350 * s1 * ks, dHirs.at(t), -.38, .34);
    g.fillStyle = `rgba(16,12,60,${gece * .5})`; g.fillRect(0, 0, W, H);
  },
  algoritma(t) {
    zemin(M.yes); doku("#35a146", t);
    const h = dAlg.list.filter((q) => t >= q[0]).length, tur = Math.min(6, Math.ceil(h / 4)), ak = h ? (h - 1) % 4 : -1, bitti = t > 2 * O + 2 * V + 2.4;
    const b = bitti ? Math.exp(-(t - 8.4) * 4) * .12 : 0;
    golge(1400, 830, 270); kupCiz(g, 1400, 460, 420 * eb(t / .5) * (1 + b), dAlg.at(t), -.6 + Math.sin(t * .8) * .1, .5);
    sexy.forEach((s, i) => {
      const p = eb((t - .9 - i * V / 2) / .4), on = i === ak && !bitti, x = 270 + i * 215; if (!p) return;
      ile(x, 400 - (on ? 22 : 0), p * (on ? 1.1 : 1), 0, () => { kutu(-92, -92, 184, 184, 36, INK, 10); kutu(-80, -80, 160, 160, 28, on || bitti ? M.sar : M.bey, 0); yazi(s, 0, 46, 134); });
    });
    for (let i = 0; i < 6; i++) { const p = eb((t - 4.6 - i * .06) / .35); if (p) ile(260 + i * 134, 645, p, 0, () => { kutu(-46, -46, 92, 92, 22, i < tur && (bitti || i < tur - 1 || ak === 3) ? M.tur : "#2f8f3f", 9); yazi(i + 1, 0, 22, 62, "#fff"); }); }
    if (bitti) konfeti(t - 8.4, 40, 3, 1400, 460);
  },
  katman(t) {
    zemin("#182b66"); doku("#1d3274", t);
    const f = eio((t - T2 + .5) / .6), yan = [["Beyaz artı", M.bey, T1, T2 - .3], ["İlk iki katman", M.yes, T2, T3 - .3], ["Son katman", M.sar, T3, 99]];
    g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.arc(1330, 460, 400, 0, 7); g.fill();
    kupCiz(g, 1330, 460, 430 * eb(t / .5), dKat.at(t), -.6 + t * .06 , mix(-.62, .5, f));
    yan.forEach(([s, r, a, b], i) => {
      const p = eb((t - .3 - i * .15) / .45), on = t >= a - .1 && t < b, ok = t >= b; if (!p) return;
      ile(180, 260 + i * 190, p, 0, () => {
        kutu(0, -70, on ? 720 : 660, 140, 36, on ? r : "#26407f", 11); kutu(24, -46, 92, 92, 22, ok ? M.yes : on ? INK : "#182b66", 8);
        if (ok) yol(() => { g.moveTo(48, 0); g.lineTo(65, 18); g.lineTo(94, -18); }, null, 14, "#fff"); else yazi(i + 1, 70, 23, 66, "#fff");
        yazi(s, 146, 24, 68, on ? INK : "#fff", "left", 700);
      });
    });
  },
  cozum(t) {
    if (t < PAT) {
      const z = 1 + eio(t / PAT) * .28; zemin("#0f1a42");
      g.save(); g.translate(960, 520); g.scale(z, z); g.translate(-960, -520);
      yol(() => { g.moveTo(880, -200); g.lineTo(1040, -200); g.lineTo(1420, 900); g.lineTo(500, 900); g.closePath(); }, "#22397f", 0);
      const y = -100, tit = t > DON ? Math.sin(t * 50) * 1.5 : 0;
      cocuk({ x: 960, y: 830, s: 1.4, ag: t > DON ? "o" : "duz", kas: -.4, bak: [0, .9], solEl: [-92, y + 14], sagEl: [92, y - 8], arkaKol: true, on: () => kupCiz(g, tit, y, 150, dSon.at(t), -.6, .55, 0, 1.2) }, t);
      g.restore();
    } else {
      const q = t - PAT; zemin(M.tur);
      ile(960, 520, 1, q * .12, () => { g.fillStyle = "#ff9a3d"; for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(0, 0); g.lineTo(1500, -160); g.lineTo(1500, 160); g.fill(); } });
      const zp = Math.abs(Math.sin(q / V * Math.PI / 2)), yk = zp * 130, ca = (1 - zp);
      const p = eb(q / .45), f = 285;
      ile(1230, 400, p, -.05, () => { g.lineJoin = "round"; g.font = `800 ${f}px B`; g.textAlign = "center"; g.lineWidth = 44; g.strokeStyle = INK; g.strokeText("ÇÖZDÜM!", 0, 80); yazi("ÇÖZDÜM!", 0, 80, f, "#fff"); });
      golge(400, 868, 190 - yk * .6);
      ile(400, 860, 1, 0, () => cocuk({ x: 0, y: -165 - yk + ca * 12, s: .92, ag: "sevinc", kas: .3, bacak: [[-55 - zp * 20, 170 - zp * 40], [55 + zp * 20, 170 - zp * 25]], solEl: [-86, -470], sagEl: [86, -470], egik: Math.sin(q * 5) * .06, arkaKol: true, on: () => kupCiz(g, 0, -480, 150, { c: cozuk() }, -.6 + q * 1.8, .45, 0, 1.2) }, t));
      konfeti(q, 130, 8, 800, 420);
      if (q < .25) { g.fillStyle = `rgba(255,255,255,${1 - q / .25})`; g.fillRect(0, 0, W, H); }
    }
  },
  hiz(t) {
    if (t < 5.0) {
      zemin(INK); const cik = eio((t - 4.6) / .4);
      const pn = [[40, 40, 590, "#2b93d1"], [665, 40, 590, "#3bab4c"], [1290, 40, 590, "#27336f"]];
      pn.forEach(([x, y, w, r], i) => {
        const p = eo((t - .05 - i * .6) / .45); if (p <= 0) return;
        g.save(); g.translate(0, (1 - p) * (i % 2 ? 1100 : -1100) + cik * (i % 2 ? -1100 : 1100)); g.beginPath(); g.roundRect(x, y, w, 820, 44); g.clip(); g.fillStyle = r; g.fillRect(x, y, w, 820); g.translate(x, y);
        if (i === 0) { // okul
          kutu(60, 60, 470, 250, 14, "#1f6b45", 14); kutu(60, 60, 470, 250, 14, null, 6, "#c8793a"); yazi("2 + 2 = 4", 295, 210, 80, "#fff", "center", 600);
          kupluCocuk({ x: 295, y: 745, s: 1.05, elY: -80, ag: "gul" }, dC[0], t); kutu(-20, 730, 640, 40, 8, "#c8793a"); kutu(60, 770, 40, 200, 0, "#8b5a2b"); kutu(490, 770, 40, 200, 0, "#8b5a2b"); kitaplar(440, 727, 6, 2);
        } else if (i === 1) { // otobüs
          const s = Math.sin(t * 22) * 3; g.translate(0, s); kutu(50, 90, 490, 330, 40, "#bfe9f7", 12);
          g.save(); g.beginPath(); g.roundRect(50, 90, 490, 330, 40); g.clip(); for (let k = 0; k < 6; k++) { const bx = ((k * 170 - t * 420) % 1020 + 1020) % 1020 - 200; kutu(bx, 230 - (k % 3) * 45, 110, 400, 8, PAL[k % 5], 8); } g.restore(); kutu(50, 90, 490, 330, 40, null, 12);
          kutu(120, 470, 350, 420, 60, M.lac); kupluCocuk({ x: 295, y: 790, s: 1.05, elY: -80, ag: "acik" }, dC[1], t); yol(() => { g.moveTo(-20, 40); g.lineTo(620, 40); }, null, 22); yol(() => { g.moveTo(-20, 40); g.lineTo(620, 40); }, null, 8, M.sar);
        } else { // yatak
          const r2 = rast(2); for (let k = 0; k < 12; k++) daire(r2() * 590, r2() * 320, 4, "#fff", 0); yol(() => { g.arc(470, 130, 52, .6, 5.1); g.quadraticCurveTo(452, 135, 513, 159); }, M.sar);
          kutu(40, 380, 510, 260, 50, "#8b4a2b"); kutu(105, 420, 380, 220, 60, M.bey); kupluCocuk({ x: 295, y: 790, s: 1.05, elY: -98, ag: "gul", goz: .6, hoodie: "#7fc4ea" }, dC[2], t);
          yol(() => { g.moveTo(-20, 900); g.lineTo(-20, 775); g.quadraticCurveTo(150, 740, 295, 768); g.quadraticCurveTo(450, 795, 620, 752); g.lineTo(620, 900); }, M.kir);
        }
        g.restore(); if (p > 0) { g.save(); g.translate(0, (1 - p) * (i % 2 ? 1100 : -1100) + cik * (i % 2 ? -1100 : 1100)); kutu(x, y, w, 820, 44, null, 10, M.kag); g.restore(); }
      });
    } else { // merdiven gibi düşen süreler
      zemin(M.kag); doku("#fbeecd", t); const q = t - 5.0, N = 8, bh = [620, 500, 405, 325, 255, 195, 145, 105], X = (i) => 165 + i * 203;
      yol(() => { g.moveTo(110, 850); g.lineTo(1810, 850); }, null, 11);
      bh.forEach((h, i) => { const p = eb((q - .02 * i) / .4); if (p) kutu(X(i), 850 - h * p, 170, h * p, 22, [M.kir, M.kir, M.tur, M.tur, M.sar, M.sar, M.yes, M.yes][i], 11); });
      yazi("dakikalar", X(1) - 10, 165, 70, INK, "left", 700); if (q > 3.1) ile(X(7) + 60, 520, eb((q - 3.1) / .4), -.05, () => yazi("saniyeler!", 0, 0, 84, M.yes));
      const u = cl((q - .35) / .4, 0, N - 1), i = Math.min(N - 2, Math.floor(u)), f = q > .35 + .4 * (N - 1) ? 1 : u - i, k = eio(Math.min(1, f * 1.15));
      const kx = mix(X(i), X(i + 1), k) + 85, ky = 850 - mix(bh[i], bh[i + 1], f * f) - 82 - Math.sin(f * Math.PI) * 90;
      if (q > .1) kupCiz(g, kx, ky, 118 * eb((q - .05) / .3), dC[3].at(t), -.6 - (i + k) * 1.57, .45, 0, 1.2);
      if (q > 3.2) konfeti(q - 3.2, 40, 5, kx, ky);
    }
  },
  paylas(t) {
    const z = mix(1.25, .92, eio((t - 4.9) / 1.0)); zemin("#2b93d1"); doku("#2689c5", t);
    g.save(); g.translate(960, 560); g.scale(z, z); g.translate(-960, -560);
    const ar = [[230, "#e59a63", "#201612", 1, M.kir], [500, "#f8d3b0", "#b5622a", 2, M.yes], [1420, "#9a5f3a", "#17110e", 3, M.tur], [1690, "#f6c79b", "#5b3a1e", 0, M.bey]];
    ar.forEach(([x, ten, sac, tarz, hd], i) => { const p = eb((t - 5.7 - i * .3) / .5); if (p) ile(x, 850, p, 0, () => { const zz = Math.abs(Math.sin((t - i * .15) / V * Math.PI)) * 18 * cl(t - 7); golge(0, 24, 100); kupluCocuk({ x: 0, y: -185 - zz, s: .92, ten, sac, tarz, hoodie: hd, bacak: true, ag: t > 7.2 ? "sevinc" : "acik", sapka: M.lac, bak: t > 7 ? [0, 0] : [0, .9] }, dC[i], t); }); });
    // ana karakter + masa + bilgisayar
    cocuk({ x: 960, y: 735, s: 1.12, ag: t > 4.9 ? "sevinc" : "gul", kas: .2, bak: [0, .7], egik: Math.sin(t * 2) * .04, solEl: t > 5.2 ? [-190, -290 + Math.sin(t * 10) * 14] : [-90, -40], sagEl: t > 5.2 ? [190, -290 - Math.sin(t * 10) * 14] : [90, -40] }, t);
    kutu(640, 800, 640, 36, 12, "#c8793a", 11); kutu(690, 836, 36, 200, 4, "#8b4a2b"); kutu(1194, 836, 36, 200, 4, "#8b4a2b");
    laptop(960, 772, .66, () => {
      if (t < 4.7) { const n = Math.floor(t * 9); for (let i = 0; i < 7; i++) { const w = cl(n - i * 5, 0, 5) * (44 + (i * 37) % 30); if (w) kutu(-185 + (i % 3) * 18, -262 + i * 34, w, 18, 9, PAL[i % 5], 0); } }
      else { const p = eb((t - 4.85) / .5); g.drawImage(logo, 400, 300, 1200, 1360, -105 * p, -148 - 119 * p, 210 * p, 238 * p); }
    });
    // ekrandan çıkan küpler
    for (let i = 0; i < 4; i++) { const q = (t - 5.2 - i * .3) / .75; if (q > 0 && q < 1) { const tx = ar[i][0]; kupCiz(g, mix(960, tx, q), mix(640, 610, q) - Math.sin(q * Math.PI) * 330, 105 * eb(q * 3), { c: cozuk() }, q * 8, .5, q * 3, 1.2); } }
    if (t > 4.9) konfeti(t - 4.9, 60, 11, 960, 480);
    g.restore();
  },
  son(t) {
    zemin(M.sar); doku("#f5c400", t);
    const p = eb((t - .25) / .5); ile(330, 250, p, (1 - p) * -1, () => { kutu(-150, -150, 300, 300, 66, "#fff", 11); g.drawImage(logo, 400, 300, 1200, 1360, -113, -128, 226, 256); });
    ["Peki sen küpe", "nasıl başladın?"].forEach((s, i) => { const q = eb((t - .6 - i * .2) / .45); ile(180, 575 + i * 150, q, 0, () => yazi(s, 0, 0, 146, INK, "left")); });
    const a = eb((t - 1.8) / .45); if (a) ile(180, 860, a, 0, () => { kutu(0, -72, 800, 130, 65, M.kir, 11); yazi("Hikâyeni yorumlara yaz!", 400, 16, 64, "#fff", "center", 700); });
    const b = eo((t - 2.6) / .5); g.globalAlpha = b; yazi("rubikacademy.fun", 184, 1000, 60, INK, "left", 700); yazi("Rubik Academy", 520, 272, 84, INK, "left"); g.globalAlpha = 1;
    const e = eo((t - .3) / .6), sal = Math.sin(t * 7) * 34; golge(1570, 985, 210 * e);
    cocuk({ x: 1570, y: 745 + (1 - e) * 700, s: 1.2, ag: "acik", bacak: true, solEl: [-168 + sal, -330], sagEl: [92, -60], egik: Math.sin(t * 1.8) * .05, bak: [-.5, 0] }, t);
    ile(1570 + 92 * 1.2, 745 - 88 + (1 - e) * 700, 1, 0, () => { kupCiz(g, 34, -40, 150, { c: cozuk() }, -.6 + t * .8, .45, 0, 1.2); daire(14, 34, 34, "#f6c79b", 11); });
    const son = cl((t - 11.4) / .6); if (son) { g.fillStyle = `rgba(20,20,26,${son})`; g.fillRect(0, 0, W, H); }
  },
};
function gecis(t) { // sahneler arası: ekranı kaplayan 3x3 çıkartmalar
  for (const s of SAHNE.slice(1)) {
    if (s[0] === "cozum") continue; const d = t - s[2]; if (d < -.4 || d > .4) continue;
    for (let i = 0; i < 9; i++) {
      const x = i % 3, y = (i / 3) | 0, gc = (x + y) * .045, p = d < 0 ? eo((d + .4 - gc) / .2) : 1 - eio((d - gc) / .2); if (p <= 0) continue;
      ile(320 + x * 640, 180 + y * 360, p, 0, () => { if (p > .98) { g.fillStyle = INK; g.fillRect(-322, -182, 644, 364); } kutu(-312, -172, 624, 344, 60, PAL[(i * 2 + (y % 2) + SAHNE.indexOf(s)) % 6], 16); });
    }
  }
}
function altyazi(t) {
  for (const [a, b, m] of ALT) {
    if (t < a || t > b) continue; const p = eb((t - a) / .3) * (1 - eio((t - b + .2) / .2)), px = 62;
    const par = m.split("*"); g.font = `700 ${px}px B`; const w = par.map((s) => g.measureText(s).width), top = w.reduce((x, y) => x + y, 0);
    if (p > 0) ile(960, 965, p, 0, () => { kutu(-top / 2 - 52, -58, top + 104, 116, 34, INK, 0); let x = -top / 2; par.forEach((s, i) => { yazi(s, x, 20, px, i % 2 ? M.sar : "#fff", "left", 700); x += w[i]; }); });
  }
}
window.render = (t, sade) => {
  const s = SAHNE.find((q) => t < q[3]) || SAHNE.at(-1); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  g.save(); CIZ[s[0]](t - s[2]); g.restore(); if (!sade) { altyazi(t); gecis(t); }
};
window.hazir = Promise.all([document.fonts.load("800 60px B", "aşğıİç"), document.fonts.load("700 60px B", "aşğıİç"), document.fonts.load("600 60px B", "2"), logo.decode()]);
if (location.hash === "#oynat") hazir.then(() => { const b = performance.now(); (function f() { render(((performance.now() - b) / 1000) % DURATION); requestAnimationFrame(f); })(); });
window.kapak = () => { // YouTube küçük resmi
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; zemin(M.tur);
  ile(1350, 560, 1, .1, () => { g.fillStyle = "#ff9a3d"; for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(0, 0); g.lineTo(2200, -240); g.lineTo(2200, 240); g.fill(); } });
  cocuk({ x: 1440, y: 1010, s: 2.1, ag: "acik", kas: .2, bak: [-.2, .5], solEl: [-122, -40], sagEl: [122, -40], arkaKol: true, on: () => kupCiz(g, 0, -40, 172, dAcilis.at(1.35), -.6, .5, .05, 1.2) }, 1);
  ["KÜPE", "NASIL", "BAŞLADIM"].forEach((s, i) => ile(70, 330 + i * 285, 1, -.04, () => { const px = [290, 290, 196][i]; g.font = `800 ${px}px B`; g.textAlign = "left"; g.lineJoin = "round"; g.lineWidth = 46; g.strokeStyle = INK; g.strokeText(s, 0, 0); yazi(s, 0, 0, px, i === 2 ? M.sar : "#fff", "left"); }));
};
