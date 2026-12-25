// 1. BÖLÜM — sahneler, altyazılar ve zamanlama. 100 BPM; 1 ölçü = 2,4 sn, sahneler ölçü başında değişir.
const V = .6, O = 2.4, TR = .55;
// [ad, ölçü, geçiş (bu sahneye girerken), yıl etiketi]
const SAHNE = [["acilis", 2], ["pandemi", 4, "daire", "2020 · 6. SINIF"], ["okul", 4, "it", "7. SINIF · 2. GÜN"], ["ilkkup", 3, "kes", "7. SINIF · 2. GÜN"], ["video", 5, "cikart", "7. SINIF"], ["twisty", 4, "kup", "7. SINIF"], ["raf", 4, "it", "7. SINIF · 2. DÖNEM"], ["lise", 3, "cikart", "9. SINIF"], ["hoca", 5, "kup", "9. SINIF · EKİM"], ["f2l", 4, "daire", "9. SINIF"], ["kacti", 4, "it", "2023 SONU"], ["karar", 6, "cikart", "EKİM 2024"], ["nats", 6, "daire", "EKİM 2024"], ["son", 5, "cikart"]];
let _t = 0; const B = {}; for (const s of SAHNE) { s.b = _t; B[s[0]] = _t; _t += s[1] * O; s.s = _t; }
window.DURATION = _t;
const ALT = [
  ["pandemi", .4, 4.3, "2020, pandemi… *6. sınıftaydım*."],
  ["pandemi", 4.7, 9.2, "İnternette önüme *küp videoları* düşmeye başladı."],
  ["okul", .4, 4.4, "7. sınıfta sonunda *okula döndük*."],
  ["okul", 4.8, 9.3, "Daha 2. günde okulun önündeki *ABC Kırtasiye*'ye girdim."],
  ["ilkkup", .4, 6.8, "İlk küpüm: 50 TL'lik, *stickerless* bir küp!"],
  ["video", .4, 6.4, "YouTube'da *7-8 yıl önce* yayınlanmış bir videoyu açtım…"],
  ["video", 7.6, 11.6, "ve küpü *çözmeyi öğrendim*!"],
  ["twisty", .4, 4.6, "Sürelerimi *Twisty Timer*'la tutuyordum."],
  ["twisty", 5.0, 9.2, "Bir çözümüm *1.20 - 1.30* sürüyordu."],
  ["raf", .4, 4.6, "2. dönemde rafa *2x2* ve *Pyraminx* de geldi."],
  ["raf", 5.0, 9.2, "8. sınıfta da *arada* çözmeye devam ettim."],
  ["lise", .4, 6.8, "9. sınıf: hâlâ beginner method, ama artık *45-50 saniye*."],
  ["hoca", .4, 5.6, "Sonra *biyoloji hocam* sayesinde gelişmek istedim."],
  ["hoca", 6.0, 11.6, "Ve *CFOP* öğrenmeye başladım."],
  ["f2l", .4, 4.4, "F2L tamamdı ama *OLL ve PLL zor geldi*."],
  ["f2l", 4.8, 9.3, "Bir yıl beginner + F2L ile *35-40 saniyede* kaldım."],
  ["kacti", .4, 4.8, "WCA'da *ZKT*'nin düzenlediği yarışmaları gördüm. Gitmek istedim…"],
  ["kacti", 5.3, 9.3, "ama *kayıtlar kapanmıştı*."],
  ["karar", .4, 4.4, "Ertesi yıl karar verdim: *OLL ve PLL* öğrenilecek!"],
  ["karar", 4.8, 8.6, "CFOP'a geçince sürelerim *geriledi*: 40-45 saniye."],
  ["karar", 9.0, 11.4, "Geçsem mi, geçmesem mi?"],
  ["karar", 11.8, 14.1, "*Geçtim.*"],
  ["nats", .4, 4.3, "Tam o sırada bir *yarışma* duyuruldu…"],
  ["nats", 5.0, 9.0, "Bu bir *Türkiye Şampiyonası*'ydı."],
  ["nats", 9.4, 14.0, "Ve benim *ilk yarışmam* olacaktı."],
].map(([s, a, b, m]) => [B[s] + a, B[s] + b, m]);
window.ALT = ALT;
// Sağ üstteki süre etiketi: [mutlak zaman, metin, renk]
const SURE = [[B.twisty + 5, "1.20 - 1.30", M.kir], [B.lise + .9, "45 - 50 sn", M.tur], [B.f2l + 5, "35 - 40 sn", M.sar], [B.karar + 5, "40 - 45 sn ↑", M.kir], [B.nats, null]];
// ---- Küp dizileri ----
const KAR = L_("R U2 F' L D' B2 R' U F L2 D B' R2 U'"), karisik = hepsi(cozuk(), KAR), DK = { c: karisik }, DC = { c: cozuk() };
const dAcilis = new Dizi(karisik, esit(1.2, L_("R U' F2 L' U R' F"), V / 2, .24).concat(esit(3.6, L_("U R2 F'"), V / 2, .24)));
const surekli = (n, ar = .15) => new Dizi(karisik, esit(0, Array.from({ length: Math.ceil(16 / ar) }, (_, i) => ["R", "U", "R'", "F", "U'", "L", "D", "B'", "L'", "U2"][(i * 7 + n) % 10]), ar, ar * .8));
const S1 = L_("F R' D2 L B' D"), S2 = L_("U R U' R' L' U L U2 B U B' U' R' U2 R L U' L'"), S3 = L_("R U R' U R U2 R' R U R' U' R' F R2 U' R' U' R U R' F' U'"), COZ = [...S1, ...S2, ...S3], cBas = hepsi(cozuk(), ters(COZ));
const dVid = new Dizi(cBas, esit(.8, COZ, 6 / COZ.length)), BUL = 7.2; // video sahnesinde gerçekten baştan sona çözülür
const dKayit = surekli(2, .5), dF2L = new Dizi(hepsi(cozuk(), ters([...S2, ...S3])), esit(.5, S2, .19)), dSon = new Dizi(cBas, esit(.6, COZ, 9 / COZ.length));
const dC = [0, 3, 6, 8, 5].map((n) => surekli(n, .3)), dHiz = surekli(4, .15);
const OLLA = ["R U R' U R U2 R'", "R U2 R' U' R U' R'", "R U R' U' R' F R F'", "F R U R' U' F'", "R U2 R2 U' R2 U' R2 U2 R", "F R U R' U' R U R' U' R U R' U' F'", "R2 D' R U2 R' D R U2 R", "F R' F' R U R U' R'"];
const PLLA = ["R U R' U' R' F R2 U' R' U' R U R' F'", "R U' R U R U R U' R' U' R2", "R2 U R U R' U' R' U' R' U R'", "R' F R' B2 R F' R' B2 R2", "R U R' F' R U R' U' R' F R2 U' R'", "R' U L' U2 R U' R' U2 R L"];
const kucuk = new Map(); function semaKart(alg, tur, b) { const k = alg + tur + b; if (!kucuk.has(k)) { const c = new OffscreenCanvas(b * 2, b * 2), q = c.getContext("2d"); q.scale(2, 2); sema(q, b / 2, b / 2, b, alg, tur); kucuk.set(k, c); } return kucuk.get(k); }
function kart(x, y, s, r, alg, tur, ok) { ile(x, y, s, r, () => { g.fillStyle = "rgba(20,10,40,.25)"; g.beginPath(); g.roundRect(-82, -98, 180, 216, 22); g.fill(); kutu(-90, -108, 180, 216, 22, M.kag, 8); kutu(-90, -108, 180, 48, 22, tur === "OLL" ? M.mavi : M.mor, 8); yazi(tur, 0, -72, 36, "#fff"); g.drawImage(semaKart(alg, tur, 130), -65, -50, 130, 130); if (ok > 0) ile(64, 84, ok, 0, () => { daire(0, 0, 32, M.yes, 7); yol(() => { g.moveTo(-14, 1); g.lineTo(-4, 12); g.lineTo(15, -11); }, null, 9, "#fff"); }); }); }
M.mor = "#7a4fd6";
// ---- Ses olayları ----
const E = []; const ek = (b, t, tip) => E.push([B[b] + t, tip]), tik = (b, d, tip = "tik", a = 0, z = 99) => d.list.forEach((h) => h[0] >= a && h[0] < z && ek(b, h[0], tip));
tik("acilis", dAcilis); tik("video", dVid, "tik2"); tik("f2l", dF2L, "tik2"); tik("son", dSon, "tik2"); tik("lise", dHiz, "tik2", .4, 6.4);
SAHNE.slice(1).forEach((s) => s[2] !== "kes" && E.push([s.b - TR, "vus"])); ek("acilis", .55, "tok");
for (let i = 0; i < 4; i++) ek("pandemi", 4.9 + i * .75, "hop"); ek("pandemi", 1.2, "bildirim"); for (let i = 0; i < 8; i++) ek("okul", .3 + i * .5, "adim"); ek("okul", 6.4, "zil"); ek("ilkkup", 0, "pat"); ek("ilkkup", 1.7, "kasa"); ek("ilkkup", 2.9, "damga");
ek("video", BUL, "pat"); ek("twisty", 1.0, "hop"); ek("twisty", 4.75, "ding"); ek("raf", 1.0, "tok"); ek("raf", 2.2, "tok"); ek("raf", 3.0, "ding"); ek("hoca", 6.2, "ding"); [6.4, 7.0, 7.6, 8.2].forEach((q) => ek("hoca", q, "damga"));
for (let i = 0; i < 9; i++) ek("f2l", 4.2 + i * .07, "kagit"); ek("f2l", 3.9, "ding"); ek("kacti", 3.2, "tik"); ek("kacti", 5.1, "damga"); for (let i = 0; i < 8; i++) ek("karar", .9 + i * .3, "hop"); ek("karar", 5.0, "tok"); ek("karar", 11.7, "pat");
ek("nats", 1.0, "bildirim"); ek("nats", 1.6, "bildirim"); ek("nats", 4.8, "pat"); ek("nats", 9.4, "vus"); ek("son", .5, "ding");
window.OLAY = E.sort((a, b) => a[0] - b[0]);

const GENC = { kafa: 1.04 }, LISE = { kafa: .93, hoodie: "#2d6fd0" }, LISE2 = { kafa: .9, hoodie: "#e2443f" }; // yıllar geçtikçe büyür
const rafKup = (x, s, fn) => () => { golge(x, 452, s * .5); fn(x, 452 - s * .66, s); };
const R3 = rafKup(1700, 92, (x, y, s) => kupCiz(g, x, y, s, DC, -.6, .42, 0, 1.2));
const afisKup = () => { ile(1010, 250, 1, -.02, () => { kutu(-130, -150, 260, 300, 10, "#fff3d6", 8); kutu(-104, -124, 208, 190, 8, M.lac, 6); kupCiz(g, 0, -30, 104, DC, -.6, .5, 0, 1); yazi("R U R' U'", 0, 118, 42); }); };
const afisUzay = () => { ile(860, 250, 1, .02, () => { kutu(-120, -150, 240, 300, 10, "#1a2560", 8); daire(10, -20, 58, M.tur, 7); yol(() => g.ellipse(10, -20, 100, 24, -.35, 0, 7), null, 9, M.sar); daire(-70, -104, 6, "#fff", 0); daire(76, 80, 7, "#fff", 0); daire(-50, 100, 5, "#fff", 0); }); };
const odaGenc = (t, o) => oda(t, { afis: afisUzay, raf: [() => kitaplar(1310, 448, 4, 5)], ...o });

const CIZ = {
  acilis(t) {
    g.fillStyle = gecisli("#ffdb3b", "#f7b500"); g.fillRect(0, 0, W, H); isinlar(1440, 560, "rgba(255,255,255,.16)", t * .1); doku("#ffffff", t, .07); isik(1440, 520, 760, "255,255,220", .55);
    const d = cl(t / .55), y = d < 1 ? mix(-420, 560, d * d) : 560 - Math.abs(Math.sin((t - .55) * 5.2)) * 120 * Math.exp(-(t - .55) * 4), ez = t > .55 ? Math.exp(-(t - .55) * 9) * .22 : 0;
    grup("ac.kup", () => { golge(1440, 880, 300 * d); g.save(); g.translate(1440, y + 280); g.scale(1 + ez, 1 - ez); kupCiz(g, 0, -280, 410, dAcilis.at(t), -.65 + (1 - eo(t / 1.4)) * -3 + t * .1, .52); g.restore(); });
    grup("ac.yazi", () => { ["Küpe", "nasıl", "başladım"].forEach((s, i) => { const p = eb((t - .1 - i * .18) / .45); if (p) ile(150, 420 + i * 190, p, (1 - p) * -.15, () => { g.save(); g.translate(8, 10); yazi(s, 0, 0, 205, "rgba(190,110,0,.35)", "left"); g.restore(); yazi(s, 0, 0, 205, INK, "left"); }); });
    if (DIK) return; const p = eo((t - .9) / .5); g.globalAlpha = p; g.save(); g.globalCompositeOperation = "multiply"; g.drawImage(logo, 400, 300, 1200, 1360, 146, 108, 106, 120); g.restore(); yazi("Rubik Academy", 268, 192, 60, INK, "left", 700); g.globalAlpha = 1;
    const e = eb((t - 1.5) / .45); if (e) etiket("1. BÖLÜM", 335, 920, 60, M.kir, "#fff", e, -.03); });
  },
  pandemi(t) {
    const yk = eio((t - 3.6) / 1.2);
    kamera(mix(960, 1010, yk), mix(540, 560, yk), 1 + t * .008 + yk * .1, () => {
      odaGenc(t, { saat: .02, duvar: ["#35579f", "#233a7c"], perde: "#5a6fd0", px: -yk * 60 });
      tint("#1b2768", .45); isik(1080, 640, 760, "110,180,255", .5);
      grup("pa.kid", () => { cocuk({ ...GENC, x: 690, y: 850, s: 1.38, hoodie: "#8fc7ee", ag: yk > .5 ? "o" : "duz", goz: yk > .4 ? 1 : .5, kas: yk > .5 ? 0 : .7, bak: [.9, .3], egik: yk > .5 ? .06 : -.12, solEl: yk > .5 ? [-108, -20] : [-66, -196], sagEl: [118, -24] }, t);
      isik(860, 560, 330, "130,200,255", .35, "soft-light"); masa(805, "#7a5a78"); kupa(330, 806, t); });
      grup("pa.ekr", () => { monitor(1250, 830, 640, 380, () => {
        if (yk < .5) { // uzaktan ders
          g.fillStyle = "#20263f"; g.fillRect(0, 0, 640, 380); for (let i = 0; i < 6; i++) { const x = 18 + (i % 3) * 204, y = 18 + (i > 2 ? 160 : 0); kutu(x, y, 194, 150, 12, ["#3c4a78", "#4d3c78", "#2f6a68"][i % 3], 0); if (i === 1) { yazi("DERS", x + 97, y + 94, 56, "#fff"); } else { daire(x + 97, y + 62, 28, ["#f6c79b", "#e59a63", "#9a5f3a"][i % 3], 0); g.beginPath(); g.ellipse(x + 97, y + 136, 50, 38, 0, Math.PI, 0); g.fillStyle = PAL[i % 5]; g.fill(); } } kutu(230, 336, 180, 34, 17, "#101426", 0); daire(270, 353, 10, M.kir, 0); daire(320, 353, 10, "#8d97b8", 0); daire(370, 353, 10, "#8d97b8", 0);
        } else { // önerilen videolar
          g.fillStyle = "#f4f5f8"; g.fillRect(0, 0, 640, 380); g.fillStyle = "#fff"; g.fillRect(0, 0, 640, 46); kutu(18, 12, 34, 23, 7, "#e02020", 0); yol(() => { g.moveTo(31, 18); g.lineTo(40, 23.5); g.lineTo(31, 29); g.closePath(); }, "#fff", 0); kutu(180, 10, 280, 27, 13, "#e8eaf0", 0);
          const kay = -Math.floor(cl((t - 4.9) / .75, 0, 3)) * 0 - eio((t - 6.4) / .8) * 150;
          for (let i = 0; i < 9; i++) { const x = 20 + (i % 3) * 205, y = 62 + ((i / 3) | 0) * 160 + kay, kp = t > 4.6 + i * .25; if (y < 40) continue; kutu(x, y, 190, 106, 10, kp ? PAL[i % 5] : "#c9cedb", 0); if (kp) kupCiz(g, x + 95, y + 53, 54 * eb((t - 4.6 - i * .25) / .35), DK, t * 1.5 + i, .5, 0, 1.2); kutu(x, y + 114, 150, 11, 5, "#aab0c0", 0); kutu(x, y + 130, 95, 9, 4, "#cdd2de", 0); }
        }
      });
      // ekrandan taşan küp videoları
      for (let i = 0; i < 4; i++) { const q = (t - 4.9 - i * .75) / 2.6; if (q <= 0 || q > 1.6) continue; const e = eo(q * 1.6), x = 1250 + [-250, 370, 60, 330][i] * e * (DIK ? .62 : 1), y = 560 - [370, 250, 400, 20][i] * e * (DIK ? .55 : 1); ile(x, y, eb(q * 4) * (1 + Math.sin(t * 3 + i) * .02), [-.1, .09, .06, -.07][i], () => { kutu(-130, -82, 260, 164, 18, PAL[[1, 2, 3, 4][i]], 9); kupCiz(g, 0, -4, 84, dC[i].at(t), -.6 + t * .8, .5, 0, 1.2); kutu(-114, 58, 228, 10, 5, "rgba(255,255,255,.6)", 0); kutu(-114, 58, 60 + 40 * i, 10, 5, "#e02020", 0); }); } });
      toz(t, 26, "160,205,255");
    });
    kenar(.6);
  },
  okul(t) {
    const yuru = eio(t / 5.2) * 1480, dur = cl((t - 4.6) / .6), z = 1 + eio((t - 5.6) / 1.4) * .11;
    grup("ok", () => { kamera(mix(960, 1080, eio((t - 5.6) / 1.4)), mix(540, 590, eio((t - 5.6) / 1.4)), z, () => {
      g.fillStyle = gecisli("#6cc6f2", "#ffeec4", 0, 800); g.fillRect(-300, -300, 2600, 1700); daire(1500, 170, 74, "#ffe27a", 0); isik(1500, 170, 620, "255,235,160", .8);
      katman(-yuru * .06, () => { for (let i = 0; i < 6; i++) { const x = 140 + i * 420, y = 130 + (i % 3) * 70; g.fillStyle = "rgba(255,255,255,.9)"; for (const [a, b, r] of [[0, 0, 46], [54, -20, 58], [116, 2, 44]]) { g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill(); } g.fillRect(x, y, 116, 44); } });
      katman(-yuru * .22, () => { const r = rast(8); for (let i = 0; i < 18; i++) { const h = 180 + r() * 240; kutu(-60 + i * 150, 790 - h, 140, h + 40, 6, i % 2 ? "#9cc4e0" : "#b3d3e6", 0); g.fillStyle = "rgba(255,255,255,.5)"; for (let j = 0; j < 8; j++) g.fillRect(-36 + i * 150 + (j % 2) * 56, 820 - h + (j >> 1) * 52, 30, 26); } });
      katman(-yuru, () => {
        // okul
        kutu(180, 210, 1130, 620, 10, "#f3b98a", 10); kutu(140, 168, 1210, 58, 10, M.kir, 10); g.fillStyle = "rgba(60,10,40,.10)"; g.fillRect(860, 228, 446, 600);
        for (let i = 0; i < 12; i++) { const x = 240 + (i % 6) * 178, y = 280 + (i > 5 ? 215 : 0); if (i === 8 || i === 9) continue; kutu(x, y, 116, 138, 8, "#a9def5", 8); yol(() => { g.moveTo(x + 58, y); g.lineTo(x + 58, y + 138); g.moveTo(x, y + 60); g.lineTo(x + 116, y + 60); }, null, 6); }
        kutu(600, 560, 290, 270, 12, "#8b4a2b", 9); yol(() => { g.moveTo(745, 560); g.lineTo(745, 830); }, null, 8); daire(724, 700, 8, M.sar, 5); daire(766, 700, 8, M.sar, 5); kutu(575, 470, 340, 74, 14, M.kag, 9); yazi("ORTAOKUL", 745, 525, 54);
        yol(() => { g.moveTo(1420, 830); g.lineTo(1420, 180); }, null, 16); yol(() => { g.moveTo(1420, 830); g.lineTo(1420, 180); }, null, 6, "#dfe5ee");
        yol(() => { g.moveTo(1424, 190); for (let i = 0; i <= 10; i++) g.lineTo(1424 + i * 19, 190 + Math.sin(t * 5 - i * .6) * i * .9); for (let i = 10; i >= 0; i--) g.lineTo(1424 + i * 19, 316 + Math.sin(t * 5 - i * .6) * i * .9); g.closePath(); }, "#e30a17", 7); daire(1492, 254, 34, "#fff", 0); daire(1501, 254, 27, "#e30a17", 0); ile(1536, 254, 1, .3, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 17, a = i * .6283; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = "#fff"; g.fill(); });
        for (const x of [60, 1640]) { kutu(x - 14, 640, 28, 200, 6, "#8b5a2b", 8); daire(x, 560, 105, "#3bab4c", 9); daire(x - 34, 530, 42, "#58c268", 0); }
        // kırtasiye
        kutu(2160, 250, 1150, 580, 12, "#fff0d2", 10); kutu(2200, 210, 1070, 130, 20, M.lac, 10); yazi("ABC KIRTASİYE", 2735, 310, 104, "#fff");
        for (let i = 0; i < 11; i++) yol(() => { const x = 2190 + i * 99; g.moveTo(x, 350); g.lineTo(x + 99, 350); g.lineTo(x + 99, 420); g.arc(x + 49.5, 420, 49.5, 0, Math.PI); g.closePath(); }, i % 2 ? "#fff" : M.kir, 7);
        kutu(2230, 500, 640, 270, 10, "#ffe9ad", 9); isik(2550, 640, 360, "255,230,150", .6); kutu(2240, 740, 620, 24, 4, "#c8793a", 7); kitaplar(2260, 738, 3, 4);
        for (let i = 0; i < 6; i++) { yol(() => { const x = 2480 + i * 15; g.moveTo(x, 700); g.lineTo(x - 14 + i * 6, 620); }, null, 13); yol(() => { const x = 2480 + i * 15; g.moveTo(x, 700); g.lineTo(x - 14 + i * 6, 620); }, null, 6, PAL[i % 5]); } kutu(2466, 676, 100, 62, 8, M.mavi, 8);
        kupCiz(g, 2700, 670, 100, DK, -.6 + dur * Math.sin(t * 3) * .4, .45, 0, 1.2); if (dur > 0) for (let i = 0; i < 8; i++) { const a = i * .785 + t, r = 92 + Math.sin(t * 7) * 7; yol(() => { g.moveTo(2700 + Math.cos(a) * r, 670 + Math.sin(a) * r); g.lineTo(2700 + Math.cos(a) * (r + 24 * dur), 670 + Math.sin(a) * (r + 24 * dur)); }, null, 9, M.tur); }
        etiket("50 TL", 2800, 722, 34, M.kir, "#fff"); kutu(2940, 510, 250, 320, 10, "#a9def5", 9); kutu(2940, 510, 250, 320, 10, null, 5, "#8b5a2b"); daire(3160, 680, 9, M.sar, 5); etiket("AÇIK", 3065, 600, 38, M.yes, "#fff", 1, Math.sin(t * 2) * .05);
      });
      g.fillStyle = "#c3c9d4"; g.fillRect(-300, 830, 2600, 90); g.fillStyle = "#8f98a8"; g.fillRect(-300, 912, 2600, 14); g.fillStyle = "#565d6e"; g.fillRect(-300, 926, 2600, 500); yol(() => { g.moveTo(-300, 830); g.lineTo(2300, 830); g.moveTo(-300, 926); g.lineTo(2300, 926); }, null, 8);
      katman(-(yuru % 260), () => { for (let i = -1; i < 10; i++) { yol(() => { g.moveTo(i * 260, 832); g.lineTo(i * 260 - 40, 912); }, null, 4, "rgba(20,10,40,.25)"); kutu(i * 260, 1000, 130, 16, 4, "#fff", 0); } });
      const ad = Math.sin(t * 2 * Math.PI) * (1 - dur), zp = Math.abs(ad) * 14; golge(540, 900, 110);
      cocuk({ ...GENC, x: 540, y: 690 - zp, s: 1.0, canta: M.lac, bacak: [[-42 + ad * 46, 190 - Math.max(0, ad) * 40], [42 + ad * 46, 190 - Math.max(0, -ad) * 40]], ag: dur > .5 ? "o" : "gul", bak: [dur > .5 ? 1 : .5, dur > .5 ? -.1 : 0], egik: ad * .03, solEl: [-98 + ad * 34, -30], sagEl: dur > .5 ? [150, -190] : [98 + ad * 34, -30] }, t);
      if (dur > .5) damgali("!", 660, 250, 150, eb((t - 5.2) / .4), M.sar, .1);
    }); });
    kenar(.3);
  },
  ilkkup(t) {
    g.fillStyle = gecisli("#ff9d3c", "#ec5a1c"); g.fillRect(0, 0, W, H); isinlar(1250, 470, "rgba(255,255,255,.13)", t * .15); isik(1250, 450, 800, "255,225,150", .75);
    const al = eio((t - .5) / 1.2), par = eio((t - .3) / 1.0);
    grup("il.kid", () => { cocuk({ ...GENC, x: 480, y: 1060, s: 1.85, canta: M.lac, ag: t > 1.6 ? "acik" : "o", kas: .1, bak: [1, -.15], egik: .05 + Math.sin(t * 3) * .03, solEl: [-112, -30], sagEl: [mix(160, 190, par), mix(-60, -160, par) + Math.sin(t * 4) * 5] }, t);
    const pq = cl((t - .9) / .9); if (pq < 1) ile(mix(840, 1500, eio(pq)), mix(640, 1150, eio(pq)), 1, -.12 + pq * .8, () => { kutu(-150, -74, 300, 148, 12, "#f3a55e", 9); kutu(-134, -58, 268, 116, 8, null, 4, "#b5561c"); yazi("50", 78, 34, 92, "#8c3c10"); daire(-70, 0, 38, "#f9d3a8", 5); yazi("TL", -70, 14, 38, "#8c3c10"); }); });
    grup("il.kup", () => { kupCiz(g, 1250, 455 + Math.sin(t * 2.2) * 14 - Math.exp(-t * 3) * 200, 400 * eb((t - .15) / .6), DK, -.6 + t * .75, .48);
    const e = eb((t - 1.7) / .4); if (e) ile(1600, 230, e, .12 + Math.sin(t * 2.5) * .04, () => { kutu(-150, -70, 300, 140, 24, M.sar, 10); daire(-112, 0, 13, "#ec5a1c", 7); yazi("50 TL", 22, 30, 92); });
    const s = eb((t - 2.9) / .4); if (s) etiket("STICKERLESS", 1250, 780, 84, "#fff", INK, s, -.03); }); konfeti(t, 60, 4, 1250, 440); kenar(.3);
  },
  video(t) {
    const q = t - BUL, ok = q > 0, z = ok ? 1 : 1 + eio(t / 7) * .07;
    kamera(960, 540, z + (ok ? Math.exp(-q * 6) * .05 : 0), () => {
      odaGenc(t, { saat: .27, duvar: ["#f3a76b", "#d9705a"], perde: "#fbcf12", px: Math.sin(t * .4) * 14, raf: [() => kitaplar(1310, 448, 4, 5)] }); tint("#ffb27a", .25);
      grup("vi.kid", () => { if (DIK && ok) kupluCocuk({ ...GENC, x: 500, y: 850 - Math.abs(Math.sin(q / V * Math.PI / 2)) * 26, s: 1.4, elY: -90, ag: "sevinc", kas: .3 }, dVid, t, 132);
      else if (!ok) kupluCocuk({ ...GENC, x: 500, y: 850, s: 1.4, elY: -90, ag: t > 5.5 ? "o" : "duz", kas: -.3, bak: [(t % 1.8) < .7 ? 1 : 0, (t % 1.8) < .7 ? 0 : .9] }, dVid, t, 132);
      else { const zp = Math.abs(Math.sin(q / V * Math.PI / 2)) * 34; cocuk({ ...GENC, x: 500, y: 850 - zp, s: 1.4, ag: "sevinc", kas: .3, solEl: [-86, -480], sagEl: [86, -480], arkaKol: true, on: () => kupCiz(g, 0, -488, 140, DC, -.6 + q * 1.6, .45, 0, 1.2), egik: Math.sin(q * 5) * .05 }, t); }
      masa(812, "#b9683a"); lamba(150, 812, .5); kupa(800, 814, t); });
      grup("vi.ekr", () => { monitor(1320, 840, 820, 470, () => { // eski, düşük çözünürlüklü eğitim videosu
        g.fillStyle = "#fff"; g.fillRect(0, 0, 820, 470); g.fillStyle = "#15151b"; g.fillRect(20, 18, 780, 344); g.fillStyle = gecisli("#8b8f7e", "#6c6a5c", 18, 362); g.fillRect(180, 18, 460, 344);
        g.fillStyle = "#54483c"; g.fillRect(180, 290, 460, 72); const s = Math.sin(t * 7) * 4; kupCiz(g, 410, 185, 168, { ...dVid.at(t), siyah: true }, -.55 + Math.sin(t) * .1, .5, 0, 1.1); g.save(); g.beginPath(); g.rect(180, 18, 460, 344); g.clip(); for (const y of [-1, 1]) { yol(() => { g.moveTo(410 + y * 250, 390); g.lineTo(410 + y * 124, 212 + y * s); }, null, 62, "#1a1410"); yol(() => { g.moveTo(410 + y * 250, 390); g.lineTo(410 + y * 124, 212 + y * s); }, null, 50, "#d3a27a"); tutanEl(410 + y * 122, 205 + y * s, "#d3a27a", -y, 0); } g.restore();
        g.fillStyle = "rgba(0,0,0,.10)"; for (let y = 18; y < 362; y += 5) g.fillRect(180, y, 460, 2); g.save(); g.globalAlpha = .06; const r = rast(Math.floor(t * 12) + 2); g.fillStyle = "#fff"; for (let i = 0; i < 60; i++) g.fillRect(180 + r() * 456, 18 + r() * 340, 5, 4); g.restore();
        kutu(34, 338, 752, 9, 4, "rgba(255,255,255,.35)", 0); kutu(34, 338, 40 + 700 * cl(t / BUL), 9, 4, "#e02020", 0); daire(74 + 700 * cl(t / BUL), 342, 10, "#e02020", 0);
        yazi("3x3 Zeka Küpü Nasıl Çözülür?", 24, 404, 36, "#17171d", "left", 700); yazi("7 yıl önce yayınlandı", 24, 444, 27, "#6b7080", "left", 600); kutu(690, 386, 106, 42, 21, "#17171d", 0); yazi("Abone ol", 743, 415, 22, "#fff", "center", 700);
      }); }); isik(1320, 500, 700, "255,200,140", .18, "soft-light"); toz(t, 24);
    });
    if (ok) { grup("vi.yazi", () => { damgali("ÇÖZDÜM!", 1230, 420, 250, eb(q / .45), "#fff", -.06); }); konfeti(q, 120, 8, 1000, 440); if (q < .22) { g.fillStyle = `rgba(255,255,255,${.9 * (1 - q / .22)})`; g.fillRect(0, 0, W, H); } } kenar(.35);
  },
  twisty(t) {
    g.fillStyle = gecisli("#1a2a78", "#0e1440"); g.fillRect(0, 0, W, H); doku("#ffffff", t, .035); isik(1290, 480, 900, "70,110,255", .75);
    const bas = 1.0, bit = 4.7, kos = cl((t - bas) / (bit - bas)), sure = t < bas ? 0 : 84.37 * (kos < 1 ? Math.pow(kos, 1.35) : 1);
    const gir = eo(t / .7), bs = t < bas && t > .7 ? .985 : 1;
    grup("tw.kid", () => { kupluCocuk({ ...GENC, x: 500, y: 850, s: 1.45, elY: -92, ag: t > bit ? "acik" : "duz", kas: t > bit ? .2 : -.7, bak: t > bit ? [1, -.1] : [0, .9] }, t > bas && t < bit ? new Dizi(dHiz.st[0], dHiz.list) : { at: () => (t >= bit ? DC : dHiz.at(0)) }, t, 134); masa(815, "#3a3f86");
    isik(700, 560, 420, "90,140,255", .3, "soft-light"); });
    grup("tw.tel", () => { telefon(1290, 470 + (1 - gir) * 900 + Math.sin(t * 1.6) * 8, 1.07 * bs, .05 + (1 - gir) * .4, () => twisty(dk(sure), { kar: karisik, say: t > bit ? 25 : 24, odak: t > bas - .1 && t < bit ? .85 : 0, dalga: (t - bas + .1) / .8 }));
    [["1:28.52", -1], ["1:22.90", 0], ["1:24.37", 1]].forEach(([s, j], i) => { const p = eb((t - 5.0 - i * .22) / .4); if (p) etiket(s, 1710, 330 + i * 140, 62, [M.kag, M.kag, M.sar][i], INK, p, [.04, -.03, .03][i]); }); });
    if (t > bit) konfeti(t - bit, 30, 6, 1290, 420); toz(t, 20, "150,180,255"); kenar(.5);
  },
  raf(t) {
    const g2 = t > 4.8, y2 = eio((t - 4.6) / .8), z = mix(1.75, 1, y2); // önce rafa yakın çekim, sonra oda
    grup("raf", () => { kamera(mix(1500, 960, y2), mix(340, 540, y2), z, () => {
      const dus = (t0) => { const q = cl((t - t0) / .45); return q <= 0 ? -900 : q < 1 ? -420 * (1 - q * q) : -Math.abs(Math.sin((t - t0 - .45) * 7)) * 46 * Math.exp(-(t - t0 - .45) * 4.5); };
      odaGenc(t, { saat: g2 ? .3 + (t - 4.8) * .22 : .45, duvar: ["#58bfa6", "#2f8f80"], perde: "#fbcf12", px: Math.sin(t * .5) * 12, afis: afisKup, raf: [() => kitaplar(1310, 448, 4, 2), R3, () => { golge(1475, 452, 40 * (t > 1)); kupCiz(g, 1475, 404 + dus(.55), 84, IKI, -.6 + (1 - cl((t - .55) / .6)) * 4, .42, 0, 1.2); }, () => { golge(1588, 452, 46 * (t > 2.2)); pyraminx(g, 1588, 408 + dus(1.75), 92, .5 + (1 - cl((t - 1.75) / .6)) * 4); }] });
      kupluCocuk({ ...GENC, kafa: .99, x: 720, y: 850, s: 1.42, elY: -90, ag: "gul", hoodie: M.sar, bak: [Math.sin(t) > .3 ? .8 : 0, .5] }, g2 ? dC[1] : { at: () => DC }, t, 130); masa(812, "#c8793a"); saksi(1640, 814, t, 1.15); kitaplar(180, 812, 11, 4); kupa(1180, 814, t);
      const ge = cl((Math.abs(((g2 ? .3 + (t - 4.8) * .22 : .45) % 1) - .5) - .2) / .1); if (ge) tint("#2a2f7a", ge * .55); toz(t, 20);
    }); });
    grup("raf.et", () => { [["3x3", 1846, 1.0], ["2x2", 0, 1.2], ["Pyraminx", 0, 2.4]].forEach(([s, , a], i) => { const p = eb((t - a) / .4) * (1 - eio((t - 4.4) / .3)); if (p > 0) etiket(s, DIK ? [799, 383, 592][i] : [1335, 880, 1112][i], DIK ? 842 : 818, DIK ? 46 : 54, [M.yes, M.kir, M.mor][i], "#fff", p, [.03, -.04, .03][i]); }); }); kenar(.35);
  },
  lise(t) {
    g.fillStyle = gecisli("#ffb347", "#ef6c2f"); g.fillRect(0, 0, W, H); isinlar(1330, 420, "rgba(255,255,255,.10)", t * .12); isik(1330, 420, 760, "255,235,170", .6);
    const buy = eio((t - .2) / 1.1); // küçükten büyüğe
    grup("li.kid", () => { golge(520, 905, 170); cocuk({ ...LISE, kafa: mix(1.04, .93, buy), hoodie: buy > .5 ? LISE.hoodie : M.sar, x: 520, y: mix(700, 645, buy), s: mix(1.0, 1.28, buy), canta: "#2a2f45", bacak: true, ag: "gul", arkaKol: true, solEl: [-86, -70], sagEl: [86, -70], fl: Math.sin(t * 20) > 0 ? .8 : -.8, on: () => kupCiz(g, 0, -72, 116, dHiz.at(t), -.6 + Math.sin(t * 2) * .1, .5, 0, 1.2), bak: [0, .8] }, t); if (buy > 0 && buy < 1) for (let i = 0; i < 10; i++) { const a = i * .63; daire(520 + Math.cos(a) * 260 * buy, 560 + Math.sin(a) * 300 * buy, 26 * (1 - buy), "#fff", 6); } });
    // dev kronometre
    grup("li.kro", () => { const p = eb((t - .5) / .5), d = mix(85, 47.6, eio((t - 1.0) / 2.6)), a = -Math.PI / 2; ile(1330, 440, p, 0, () => { kutu(-34, -372, 68, 60, 14, "#c9ced8", 10); ile(0, 0, 1, .7, () => kutu(-24, -350, 48, 46, 12, "#c9ced8", 10)); daire(0, 0, 312, "#dfe5ee", 12); daire(0, 0, 272, "#fff", 9); g.save(); g.lineWidth = 34; g.strokeStyle = M.tur; g.beginPath(); g.arc(0, 0, 236, a, a + 6.283 * d / 90); g.stroke(); g.restore(); for (let i = 0; i < 12; i++) ile(0, 0, 1, i * Math.PI / 6, () => yol(() => { g.moveTo(0, -262); g.lineTo(0, -244); }, null, 8)); yazi(dk(d), 0, 46, d >= 60 ? 128 : 160); yazi("beginner method", 0, 112, 44, "#6b7080", "center", 700); }); });
    kenar(.3);
  },
  hoca(t) {
    const c = eio((t - 5.4) / .8);
    kamera(mix(960, 900, c), mix(540, 500, c), 1.02 + c * .06, () => {
      g.fillStyle = gecisli("#fbe6bd", "#eac38e", 0, 800); g.fillRect(-200, -200, 2400, 1500); g.fillStyle = "#d9a86c"; g.fillRect(-200, 800, 2400, 600); yol(() => { g.moveTo(-200, 800); g.lineTo(2200, 800); }, null, 8);
      grup("ho.tah", () => { kutu(130, 90, 1120, 560, 16, "#8b5a2b", 11); g.fillStyle = gecisli("#2a7a56", "#1c5940", 110, 640); g.fillRect(152, 112, 1076, 516); kutu(300, 650, 780, 22, 8, "#b07a45", 8); kutu(420, 636, 60, 14, 5, "#fff", 4); kutu(500, 636, 46, 14, 5, M.sar, 4);
      if (c < 1) { g.save(); g.translate(290, 0); g.globalAlpha = 1 - c; yazi("BİYOLOJİ", 420, 200, 76, "#fff", "center", 700); // DNA + hücre
        for (let i = 0; i < 16; i++) { const y = 240 + i * 23, w = Math.sin(i * .5 + t * 1.6) * 74; yol(() => { g.moveTo(330 - w, y); g.lineTo(330 + w, y); }, null, 5, "rgba(255,255,255,.55)"); daire(330 - w, y, 9, "#ff9aa2", 0); daire(330 + w, y, 9, "#9ad7ff", 0); }
        yol(() => g.ellipse(620, 420, 150, 120, .1, 0, 7), "rgba(255,255,255,.08)", 6, "#fff"); daire(620, 420, 44, "rgba(255,220,120,.35)", 0); yol(() => g.arc(620, 420, 44, 0, 7), null, 5, M.sar); yol(() => { g.moveTo(520, 370); g.quadraticCurveTo(545, 350, 560, 372); g.moveTo(690, 480); g.quadraticCurveTo(715, 460, 730, 482); }, null, 6, "#ff9aa2"); yazi("hücre", 620, 582, 40, "#fff", "center", 600); g.restore(); }
      [["C", "Cross"], ["F", "F2L"], ["O", "OLL"], ["P", "PLL"]].forEach(([h, s], i) => { const p = eb((t - 6.4 - i * .6) / .35); if (p) { ile(450 + i * 208, 330, p, 0, () => { kutu(-84, -96, 168, 192, 30, [M.bey, M.yes, M.sar, M.mavi][i], 10); yazi(h, 0, 62, 190); }); yazi(s, 450 + i * 208, 510, 60, "#fff", "center", 700); } }); });
      // öğretmen
      const an = t < 5.4 ? Math.sin(t * 2.4) * 16 : 0;
      grup("ho.hoc", () => { cocuk({ x: 1450, y: 800, s: 1.5, kafa: .82, hoodie: "#f4f7fb", ten: "#efbd92", sac: "#4c342a", ag: "acik", kas: .2, bak: [-.7, .1], egik: Math.sin(t * 1.7) * .04, bacak: true, solEl: t > 5.8 ? [-190, -250] : [-150, -150 + an], sagEl: [96, -30], gozluk: true, faz: 1 }, t);
      kutu(1560, 640, 420, 34, 10, "#a8652f", 9); kutu(1580, 674, 380, 260, 6, "#c17c40", 9); kitaplar(1720, 640, 5, 3); saksi(1885, 640, t, .7); });
    });
    // öndeki sıra
    grup("ho.kid", () => { const y = mix(960, 985, c); cocuk({ ...LISE, x: 235, y, s: 1.3, ag: t > 3 ? "acik" : "o", kas: .1, bak: [.8, -.6], egik: .06, solEl: [-90, -44], sagEl: t > 6.2 ? [150, -300 + Math.sin(t * 9) * 8] : [90, -44] }, t); masa(925, "#d08a4a"); if (t < 6.2) kupCiz(g, 460, 860, 116, DC, -.6, .5, 0, 1.2);
    if (t > 2.6 && t < 5.6) { const p = eb((t - 2.6) / .4); ile(520, 540, p, 0, () => { yol(() => { g.moveTo(-96, 90); g.lineTo(-150, 160); g.lineTo(-30, 100); }, "#fff", 9); kutu(-150, -100, 300, 206, 60, "#fff", 9); g.fillStyle = "#fff"; g.fillRect(-92, 80, 56, 24); yazi("Daha hızlı", 0, -14, 52, INK, "center", 700); yazi("olabilirim!", 0, 48, 52, M.kir, "center", 800); }); } }); kenar(.3);
  },
  f2l(t) {
    g.fillStyle = gecisli("#5a3fc0", "#2b1b78"); g.fillRect(0, 0, W, H); doku("#ffffff", t, .045); isik(560, 460, 820, "160,120,255", .6);
    const yig = eio((t - 4.1) / .8);
    // sol: F2L tamam
    if (yig < 1) { g.save(); g.globalAlpha = 1 - yig; grup("f2.kup", () => { kupCiz(g, 470, 440, 340 * eb((t - .1) / .5), dF2L.at(t), -.6 + t * .05, .45); etiket("F2L", 470, 730, 76, M.yes, "#fff", eb((t - .6) / .4)); const o = eb((t - 3.9) / .3); if (o) ile(650, 660, o, 0, () => { daire(0, 0, 56, M.yes, 10); yol(() => { g.moveTo(-24, 2); g.lineTo(-7, 20); g.lineTo(26, -18); }, null, 15, "#fff"); }); }); g.restore(); }
    // sağ: 57 OLL + 21 PLL duvarı
    grup("f2.kart", () => { const N = 24, r = rast(4); for (let i = 0; i < N; i++) { const x = 900 + (i % 6) * 182, y = 190 + ((i / 6) | 0) * 205, p = eb((t - 1.0 - i * .07) / .35); if (!p) continue; const oll = i < 14, q = eio((t - 4.1 - r() * .4) / .7), tx = 330 + (i % 12) * 118 + r() * 40, ty = 800 + ((i / 12) | 0) * -46 + r() * 30; kart(mix(x, tx, q), mix(y, ty, q) - Math.sin(q * Math.PI) * 240, p * mix(.92, .8, q), Math.sin(t * 2 + i) * .02 + q * (r() - .5) * 1.8, oll ? OLLA[i % 8] : PLLA[i % 6], oll ? "OLL" : "PLL", 0); }
    if (t > 1.9 && yig < .5) { etiket("57 OLL", DIK ? 1170 : 1000, DIK ? 330 : 84, DIK ? 120 : 66, M.mavi, "#fff", eb((t - 1.9) / .4), -.04); etiket("21 PLL", DIK ? 1520 : 1360, DIK ? 660 : 84, DIK ? 120 : 66, M.mor, "#fff", eb((t - 2.2) / .4), .04); } });
    if (yig > .1) { grup("f2.kid", () => { const s = Math.sin(t * 2.4) * .02; cocuk({ ...LISE, x: 960, y: 800 + (1 - yig) * 600, s: 1.45, ag: "uzgun", kas: .9, goz: .7, bak: [Math.sin(t * 1.3), .7], egik: .1 + s, solEl: [-68, -200], sagEl: [68, -200], arkaKol: true, on: () => { } }, t);
      for (let i = 0; i < 9; i++) { const q = eio((t - 4.3 - i * .05) / .6); kart(500 + i * 115, mix(1500, 872 + (i % 3) * 22, q), .85, (i % 5 - 2) * .16, i % 2 ? PLLA[i % 6] : OLLA[i % 8], i % 2 ? "PLL" : "OLL", 0); } 
      for (let i = 0; i < 4; i++) { const q = (t * .45 + i / 4) % 1; g.globalAlpha = Math.sin(q * Math.PI) * yig; yazi("?", 960 + [-330, 300, -230, 390][i], 520 - q * 260, 110, M.sar); g.globalAlpha = 1; } }); } kenar(.45);
  },
  kacti(t) {
    const kap = t > 5.1, k = eio((t - 5.1) / 1.2), sr = kap ? Math.exp(-(t - 5.1) * 7) * Math.sin(t * 70) * 14 : 0;
    kamera(960 + sr, 540, 1.02 + t * .006, () => {
      oda(t, { saat: .04, duvar: ["#46568f", "#2c3768"], perde: "#7a4fd6", afis: () => katman(-190, afisKup), px: Math.sin(t * .4) * 12, raf: [] }); tint("#1c2460", .4); isik(1230, 480, 860, "150,200,255", .55);
      grup("ka.kid", () => { cocuk({ ...LISE, x: 400, y: 850, s: 1.42, ag: t < 3 ? "acik" : kap ? "uzgun" : "o", kas: kap ? 1 : .1, bak: [.9, 0], goz: kap ? .6 : 1, egik: kap ? .16 * k : .04, solEl: [-110, -26], sagEl: [120, -24] }, t); masa(815, "#5e4a78"); kupa(120, 816, t); });
      grup("ka.ekr", () => { monitor(1230, 850, 1020, 580, () => {
        g.fillStyle = "#fff"; g.fillRect(0, 0, 1020, 580); g.fillStyle = "#eef0f5"; g.fillRect(0, 0, 1020, 60); kutu(150, 13, 640, 34, 17, "#fff", 0); yazi("WCA · Yarışmalar", 175, 39, 26, "#596074", "left", 600); [M.kir, M.sar, M.yes].forEach((c, i) => daire(34 + i * 32, 30, 10, c, 0));
        yazi("Türkiye'deki yarışmalar", 50, 130, 50, "#17171d", "left", 800);
        for (let i = 0; i < 3; i++) { const p = eo((t - .5 - i * .2) / .4), y = 160 + i * 134; g.globalAlpha = p; kutu(50 + (1 - p) * 60, y, 920, 116, 18, i === 0 && t > 1.6 ? "#fff6d2" : "#f5f6fa", i === 0 && t > 1.6 ? 6 : 0, M.sar); kupCiz(g, 122 + (1 - p) * 60, y + 58, 52, DC, -.6 + t * .5, .5, 0, 1.1); yazi("3x3 · 2x2 · Pyraminx…", 200, y + 92, 27, "#6b7080", "left", 600); yazi("ZKT yarışması", 200, y + 55, 42, "#17171d", "left", 700); const kp = kap || i > 0; if (i === 0 || kap) { kutu(710, y + 26, 236, 64, 32, kp ? "#b9bdc9" : M.yes, 0); yazi(kp ? "Kapandı" : "Kaydol", 828, y + 70, 36, "#fff", "center", 700); } g.globalAlpha = 1; }
        const im = eio((t - 1.8) / 1.2), bx = mix(520, 840, im), by = mix(500, 226, im) + (t > 3.2 && t < 3.4 ? 5 : 0); if (t > 3.2 && !kap) { const q = (t - 3.2) * 1.6 % 1; for (let i = 0; i < 8; i++) { const a = i * .785 + t * 7; daire(828 + Math.cos(a) * 60, y0 + Math.sin(a) * 60, 5 + i * .8, "#8d97b8", 0); } }
        yol(() => { g.moveTo(bx, by); g.lineTo(bx, by + 46); g.lineTo(bx + 12, by + 35); g.lineTo(bx + 21, by + 54); g.lineTo(bx + 31, by + 49); g.lineTo(bx + 22, by + 31); g.lineTo(bx + 37, by + 30); g.closePath(); }, "#fff", 5);
      }); }); toz(t, 20, "150,190,255");
      if (kap) { grup("ka.dam", () => { const p = mix(2.4, 1, eo((t - 5.1) / .18)); ile(1230, 480, p, -.12, () => { g.globalAlpha = cl((t - 5.1) / .1); kutu(-430, -96, 860, 192, 26, "rgba(255,255,255,.95)", 0); kutu(-430, -96, 860, 192, 26, null, 18, M.kir); yazi("KAYITLAR KAPANDI", 0, 34, 96, M.kir); g.globalAlpha = 1; }); }); }
    });
    if (kap) tint("#6f7898", .45 * k); kenar(.55);
  },
  karar(t) {
    if (t < 8.8) {
      const ge = t > 4.7; oda(t, { saat: .52, duvar: ["#ffd06b", "#f39a3f"], perde: "#e2443f", px: Math.sin(t * .4) * 12, raf: [R3, () => { golge(1475, 452, 40); kupCiz(g, 1475, 404, 84, IKI, -.6, .42, 0, 1.2); }, () => { golge(1588, 452, 46); pyraminx(g, 1588, 408, 92, .5); }, () => kitaplar(1310, 448, 4, 2)] });
      grup("kr.kid", () => { cocuk({ ...LISE2, x: 470, y: 850, s: 1.45, ag: ge ? "uzgun" : "duz", kas: ge ? .8 : -.8, bak: ge ? [.9, -.2] : [.6, -.1], arkaKol: true, solEl: [-94, -88], sagEl: [94, -88], fl: Math.sin(t * 14), on: () => kupCiz(g, 0, -90, 132, dC[2].at(t), -.6, .5, 0, 1.2), egik: ge ? .08 : 0 }, t); masa(812, "#c8793a"); saksi(1760, 814, t, 1); });
      const cik = eio((t - 4.4) / .4); if (cik < 1) grup("kr.kart", () => { for (let i = 0; i < 8; i++) { const p = eb((t - .5 - i * .1) / .35); if (p) kart(900 + (i % 4) * 215, 300 + (i > 3 ? 260 : 0) - cik * 1000, p * 1.05, Math.sin(t * 2 + i) * .025, i < 4 ? OLLA[i] : PLLA[i - 4], i < 4 ? "OLL" : "PLL", eb((t - .95 - i * .3) / .3)); } });
      if (ge) { grup("kr.chart", () => { const p = eb((t - 4.7) / .4), q = eio((t - 5.2) / 1.6); ile(1230, 455, p, 0, () => { g.fillStyle = "rgba(20,10,40,.22)"; g.beginPath(); g.roundRect(-440, -280, 900, 600, 44); g.fill(); kutu(-450, -300, 900, 600, 44, M.kag, 11); for (let i = 0; i < 4; i++) yol(() => { g.moveTo(-390, -170 + i * 110); g.lineTo(390, -170 + i * 110); }, null, 4, "rgba(20,20,26,.14)");
        const N = [[-380, -190], [-250, -30], [-120, 60], [20, 130], [150, 128], [270, 20], [380, 40]], u = q * 6, i = Math.min(5, Math.floor(u)), f = u - i, X = mix(N[i][0], N[i + 1][0], f), Y = mix(N[i][1], N[i + 1][1], f), cz = (c, w) => yol(() => { g.moveTo(...N[0]); for (let j = 1; j <= i; j++) g.lineTo(...N[j]); g.lineTo(X, Y); }, null, w, c); cz(INK, 34); cz(M.yes, 18); if (u > 4) { const kz = () => { g.moveTo(...N[4]); if (i > 4) g.lineTo(...N[5]); g.lineTo(X, Y); }; yol(kz, null, 18, M.kir); }
        yazi("1.25", -350, -215, 54, "#6b7080", "left", 700); yazi("35-40", -20, 220, 60, M.yes); if (q > .95) etiket("40-45 sn", 290, -80, 66, M.kir, "#fff", eb((t - 6.8) / .3), .05); kupCiz(g, X, Y, 78, DC, -.6 - u, .45, 0, 1.2); }); }); } kenar(.35);
    } else { // yol ayrımı
      const q = t - 8.8, sec = eio((t - 11.6) / .9); g.fillStyle = gecisli("#ff9f5a", "#6a3f9f", 0, 700); g.fillRect(0, 0, W, H); isik(1420, 420, 820, "255,230,140", .4 + sec * .5);
      katman(-q * 8, () => { yol(() => { g.moveTo(-100, 640); g.quadraticCurveTo(300, 470, 700, 600); g.quadraticCurveTo(1100, 450, 1500, 590); g.quadraticCurveTo(1800, 500, 2200, 640); g.lineTo(2200, 1100); g.lineTo(-100, 1100); }, "#7b4f9c", 0); }); g.fillStyle = gecisli("#4fae5c", "#2c7f4a", 600, H); g.fillRect(0, 620, W, 500); yol(() => { g.moveTo(0, 620); g.lineTo(W, 620); }, null, 8);
      for (const [y, c] of [[-1, "#cdbb95"], [1, sec > .1 ? "#ffd95e" : "#cdbb95"]]) yol(() => { g.moveTo(800, 1100); g.quadraticCurveTo(900, 860, 960 + y * 430, 624); g.lineTo(960 + y * 490, 624); g.quadraticCurveTo(1010 + y * 90, 860, 1120, 1100); g.closePath(); }, c, 8);
      const tb = (x, a, b, c, r) => { kutu(x - 14, 360, 28, DIK ? 760 : 268, 6, "#8b5a2b", 8); ile(x, 330, eb((q - .3) / .4), r, () => { kutu(-250, -88, 500, 176, 24, c, 10); yazi(a, 0, -8, 68, "#fff"); yazi(b, 0, 58, 40, "rgba(255,255,255,.9)", "center", 700); }); }; grup("kr.t1", () => tb(440, "ESKİ YÖNTEM", "beginner + F2L", "#7b86a0", -.03)); grup("kr.t2", () => tb(1480, "CFOP", "önce yavaş, sonra hızlı", M.yes, .03));
      grup("kr.yol", () => { const x = mix(960, 1130, sec), s = mix(1.15, .72, sec), y = mix(800, 620, sec), ad = Math.sin(t * 13) * (sec > 0 && sec < 1 ? 1 : 0), zp = t > 12.6 ? Math.abs(Math.sin((t - 12.6) * 5)) * 50 : 0; golge(x, y + 215 * s, 130 * s);
      cocuk({ ...LISE2, x, y: y - zp, s, canta: "#2a2f45", bacak: [[-46, 190 - Math.max(0, ad) * 40], [46, 190 - Math.max(0, -ad) * 40]], ag: sec > .5 ? "sevinc" : "duz", kas: sec > .1 ? 0 : .8, bak: [sec > 0 ? .8 : Math.sin(q * 4) > 0 ? 1 : -1, -.3], egik: sec > 0 ? 0 : (Math.sin(q * 4) > 0 ? .1 : -.1), solEl: t > 12.6 ? [-120, -470] : [-100, -30], sagEl: sec > 0 ? [120, -470] : [48, -200] }, t);
      if (!sec) damgali("?", 1090, 380 + Math.sin(t * 4) * 10, 170, eb((q - .5) / .4), M.sar, .12); }); if (sec) konfeti(t - 11.7, 60, 5, 1300, 420); kenar(.35);
    }
  },
  nats(t) {
    if (t < 4.8) { // telefon bildirimi
      const z = 1 + eio((t - 3.2) / 1.6) * 1.1, tt = t > 1 && t < 2.1 ? Math.sin(t * 90) * .02 : 0; kamera(960, 500, z, () => {
        g.fillStyle = gecisli("#1c2766", "#0c1238"); g.fillRect(-300, -300, 2600, 1700); isik(960, 480, 1000, "90,130,255", .6 + (t > 1 ? .3 : 0)); toz(t, 30, "160,190,255");
        grup("na.tel", () => { for (const q of [1.0, 1.6]) if (t > q && t < q + 1.1) { const r = (t - q) / 1.1; g.globalAlpha = 1 - r; yol(() => g.roundRect(-200 * (1 + r * .6) + 960, 500 - 430 * (1 + r * .4), 400 * (1 + r * .6), 860 * (1 + r * .4), 80), null, 12, M.sar); g.globalAlpha = 1; }
        telefon(960, 500, 1.08, tt - .03, () => { g.fillStyle = gecisli("#3b2a86", "#b3437f", 0, 760); g.fillRect(0, 0, 360, 760); yazi("21:47", 180, 190, 104, "#fff", "center", 700); yazi("Yeni bir bildirim", 180, 235, 27, "rgba(255,255,255,.85)", "center", 600); const p = eb((t - 1) / .4); if (p) ile(180, 370, p, 0, () => { kutu(-164, -76, 328, 152, 26, "#fff", 0); kutu(-146, -56, 54, 54, 14, M.sar, 0); kupCiz(g, -119, -29, 30, DC, -.6, .5, 0, 1.3); yazi("Yeni yarışma duyuruldu!", -80, -20, 20, "#17171d", "left", 800); yazi("Turkish Nationals 2024", -146, 30, 28, M.kir, "left", 800); yazi("İstanbul", -146, 60, 22, "#6b7080", "left", 600); }); }); });
      });
    } else { // büyük salon
      const q = t - 4.8, a = eio((t - 9.0) / 1.0); kamera(960, mix(540, 560, a), mix(1.12, 1, eo(q / 3)), () => {
        g.fillStyle = gecisli("#5b0f24", "#1a0716"); g.fillRect(-300, -200, 2600, 1600);
        for (let i = 0; i < 6; i++) { const x = 160 + i * 320, d = Math.sin(t * .9 + i * 1.3) * .3; ile(x, -60, 1, d, () => { const k = g.createLinearGradient(0, 0, 0, 1100); k.addColorStop(0, "rgba(255,240,200,.42)"); k.addColorStop(1, "rgba(255,240,200,0)"); g.fillStyle = k; g.beginPath(); g.moveTo(-24, 0); g.lineTo(24, 0); g.lineTo(200, 1150); g.lineTo(-200, 1150); g.fill(); }); }
        grup("na.pano", () => { g.save(); g.translate(DIK ? 0 : -160 * a, DIK ? 0 : 42); kutu(330, 90, 1260, 500, 34, "#0c1230", 12); kutu(350, 110, 1220, 460, 22, null, 6, M.sar); isik(960, 340, 800, "255,90,90", .3);
        const p = eb(q / .5); ile(960, 0, 1, 0, () => { ile(0, 232, p, 0, () => { yazi("TURKISH NATIONALS", 0, 26, 116, "#fff"); }); ile(0, 372, eb((q - .25) / .5), 0, () => yazi("2024", 0, 48, 176, M.sar)); const e = eo((q - .8) / .5); g.globalAlpha = e; yazi("14-17 Kasım · İstanbul", 0, 520, 62, "#ffd7d7", "center", 700); g.globalAlpha = 1; });
        for (const y of [-1, 1]) { kupCiz(g, 960 + y * 440, 368, 128 * eb((q - .4) / .5), DC, -.6 + t * 1.2 * y, .5, 0, 1.1); } g.restore(); });
        // kalabalık + sahne
        const r = rast(6); for (let k = 0; k < 2; k++) for (let i = 0; i < 24; i++) { const x = -40 + i * 88 + k * 44, y = 690 + k * 56 + Math.abs(Math.sin(t * 5 + i * 1.7 + k)) * -12; g.fillStyle = k ? "#2a0e22" : "#3c1430"; g.beginPath(); g.arc(x, y, 38, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + 82, 54, 56, 0, 0, 7); g.fill(); if (r() > .74) { yol(() => { g.moveTo(x + 40, y + 60); g.lineTo(x + 44, y - 56); }, null, 16, k ? "#2a0e22" : "#3c1430"); } }
        kutu(-300, 850, 2600, 500, 0, "#7a2f3a", 9); g.fillStyle = gecisli("rgba(255,220,160,.35)", "rgba(30,0,20,.5)", 850, H); g.fillRect(-300, 850, 2600, 400);
        if (t > 8.7) { isik(DIK ? 960 : 1650, 640, 560, "255,235,190", .8 * a); grup("na.kid", () => { golge(1650, 925, 190 * a); cocuk({ ...LISE2, x: 1650, y: mix(1300, 660, eb(a * .999)), s: 1.24, canta: "#2a2f45", bacak: true, ag: t > 11.6 ? "acik" : "o", kas: t > 11.6 ? .2 : .5, bak: t > 11.6 ? [0, 0] : [-.9, -.5], arkaKol: true, solEl: [-88, -76], sagEl: [88, -76], on: () => kupCiz(g, 0, -78, 118, t > 11.6 ? DC : dC[0].at(t), -.6 + Math.sin(t) * .3, .5, 0, 1.2), egik: Math.sin(t * 1.5) * .04 }, t); }); }
        konfeti(q, 90, 9, 960, 300); toz(t, 30, "255,220,170");
      }); if (q < .22) { g.fillStyle = `rgba(255,255,255,${1 - q / .22})`; g.fillRect(0, 0, W, H); }
    }
    kenar(.55);
  },
  son(t) {
    g.fillStyle = gecisli("#ffdb3b", "#f7b500"); g.fillRect(0, 0, W, H); isinlar(1500, 560, "rgba(255,255,255,.15)", t * .08); doku("#ffffff", t, .07); isik(1500, 520, 760, "255,255,220", .5);
    const p = eb((t - .15) / .5); ile(300, 225, p, (1 - p) * -1, () => { kutu(-120, -120, 240, 240, 54, "#fff", 10); g.drawImage(logo, 400, 300, 1200, 1360, -90, -102, 180, 204); }); g.globalAlpha = eo((t - .6) / .5); yazi("Rubik Academy", 460, 250, 88, INK, "left"); g.globalAlpha = 1;
    ["İlk yarışmam", "nasıl geçti?"].forEach((s, i) => { const q = eb((t - .5 - i * .2) / .45); if (q) ile(180, 535 + i * 155, q, 0, () => yazi(s, 0, 0, 170, INK, "left")); });
    const a = eb((t - 1.6) / .45); if (a) etiket("2. BÖLÜMDE!", 460, 815, 96, M.kir, "#fff", a, -.02); g.globalAlpha = eo((t - 2.4) / .5); yazi("rubikacademy.fun", 184, 985, 60, INK, "left", 700); g.globalAlpha = 1;
    const e = eo((t - .2) / .6), cz = t < 9.6; golge(1500, 960, 230 * e); kupluCocuk({ ...LISE2, x: 1500, y: 690 + (1 - e) * 800, s: 1.35, bacak: true, elY: -74, ag: cz ? "gul" : "sevinc", bak: cz ? [0, .85] : [0, 0] }, dSon, t, 130); if (!cz) konfeti(t - 9.6, 60, 3, 1500, 560);
    const son = cl((t - 11.3) / .7); if (son) { g.fillStyle = `rgba(20,20,26,${son})`; g.fillRect(0, 0, W, H); }
  },
};
const y0 = 218;
// ---- Geçişler: giden (A) ve gelen (Bk) kare birlikte çizilir ----
const CW = cv.width, CH = cv.height, A = new OffscreenCanvas(CW, CH), Bk = new OffscreenCanvas(CW, CH), ga = A.getContext("2d"), gb = Bk.getContext("2d");
const GECIS = {
  daire(p) { g.drawImage(A, 0, 0); const r = eio(p) * 1180, x = CW / 2, y = CH / 2; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(Bk, 0, 0); g.restore(); if (r > 2) [[INK, 44], [M.sar, 24]].forEach(([c, w]) => yol(() => g.arc(x, y, r, 0, 7), null, w, c)); },
  it(p) { const e = eio(p) * CW, n = Math.round(1 + Math.sin(p * Math.PI) * 5); for (let i = 0; i < n; i++) { g.globalAlpha = 1 / (i + 1); const x = e + i * 26 * Math.sin(p * Math.PI); g.drawImage(A, -x, 0); g.drawImage(Bk, CW - x, 0); } g.globalAlpha = 1; g.fillStyle = INK; g.fillRect(CW - e - 8, 0, 16, CH); },
  cikart(p) { g.fillStyle = INK; g.fillRect(0, 0, CW, CH); const kw = CW / 3, kh = CH / 3; for (let i = 0; i < 9; i++) { const x = i % 3, y = (i / 3) | 0, q = cl(p * 1.9 - (x + y) * .22), s = Math.abs(Math.cos(eio(q) * Math.PI)), src = q < .5 ? A : Bk, pay = Math.sin(cl(q) * Math.PI) * 22; g.save(); g.translate((x + .5) * kw, (y + .5) * kh); g.scale(Math.max(.01, s), 1); g.beginPath(); g.roundRect(-kw / 2 + pay, -kh / 2 + pay, kw - 2 * pay, kh - 2 * pay, pay * 2); g.clip(); g.drawImage(src, x * kw, y * kh, kw, kh, -kw / 2, -kh / 2, kw, kh); g.fillStyle = `rgba(20,10,50,${(1 - s) * .5})`; g.fillRect(-kw / 2, -kh / 2, kw, kh); g.restore(); } },
  kup(p) { // iki yüzlü küp dönüşü
    g.fillStyle = "#0d0f22"; g.fillRect(0, 0, CW, CH); const th = eio(p) * Math.PI / 2, D = 2600, geri = Math.sin(p * Math.PI) * 420, n = CW / 12, y2 = CH / 2;
    for (const [im, a] of [[A, th], [Bk, th - Math.PI / 2]]) { if (Math.cos(a) <= .01) continue; const P = (u) => { const X = (u - .5) * CW, Z = CW / 2, k = D / (D - (X * Math.sin(a) + Z * Math.cos(a) - Z - geri)); return [CW / 2 + (X * Math.cos(a) - Z * Math.sin(a)) * k, k]; }; for (let i = 0; i < n; i++) { const [x0, k0] = P(i / n), [x1, k1] = P((i + 1) / n), k = (k0 + k1) / 2; if (x1 > x0) g.drawImage(im, i * CW / n, 0, CW / n, CH, x0, y2 - y2 * k, x1 - x0 + 1, CH * k); } }
    g.fillStyle = `rgba(13,15,34,${Math.sin(p * Math.PI) * .22})`; g.fillRect(0, 0, CW, CH); },
};
function altyazi(t) {
  for (const [a, b, m] of ALT) {
    if (t < a || t > b) continue; const cik = eio((t - b + .2) / .2), gir = eo((t - a) / .3); let px = 60;
    const kel = []; m.split("*").forEach((s, i) => s.split(/(?<= )/).forEach((w) => w && kel.push([w, i % 2]))); g.font = `700 ${px}px B`; const top = kel.reduce((x, [w]) => x + g.measureText(w).width, 0);
    g.save(); g.globalAlpha = gir * (1 - cik); g.translate(960, 985 + (1 - gir) * 40 + cik * 30); g.fillStyle = "rgba(20,16,36,.90)"; g.beginPath(); g.roundRect(-top / 2 - 46, -52, top + 92, 104, 34); g.fill(); let x = -top / 2;
    kel.forEach(([w, v], i) => { const p = eb((t - a - .08 - i * .075) / .26), ww = g.measureText(w).width; if (p > 0) { g.save(); g.translate(x + ww / 2, 20); g.scale(p, p); yazi(w, -ww / 2, 0, px, v ? M.sar : "#fff", "left", 700); g.restore(); } g.font = `700 ${px}px B`; x += ww; }); g.restore();
  }
}
function hud(t) { // yıl etiketi + ortalama süre
  const i = SAHNE.findIndex((q) => t < q.s), s = SAHNE[i]; if (!s || !s[3]) return; const sek = s[0] === "raf" && t > s.b + 4.8, ad = sek ? "8. SINIF" : s[3]; const ay = SAHNE[i - 1]?.[3] === s[3], p = (sek ? eb((t - s.b - 4.8) / .4) : ay ? 1 : eb((t - s.b - .05) / .4)) * (SAHNE[i + 1]?.[3] === s[3] ? 1 : 1 - eio((t - s.s + TR + .25) / .25));
  if (p > 0) { g.font = "800 44px B"; const w = g.measureText(ad).width + 60; ile(48, 74, p, 0, () => { kutu(0, -38, w, 76, 24, M.sar, 8); yazi(ad, w / 2, 15, 44); }); }
  const j = SURE.filter((q) => t >= q[0]).at(-1); if (j && j[1]) { const e = eb((t - j[0]) / .4), k = SAHNE[i + 1]?.b >= B.nats && t > B.nats - .8 ? Math.min(1, p) * 0 + cl((B.nats - TR - t) / .25) : 1; g.font = "800 46px B"; const w = g.measureText(j[1]).width + 124; if (k > 0) ile(1872 - w / 2, 74, k * (.6 + .4 * e), 0, () => { kutu(-w / 2, -40, w, 80, 26, "#fff", 8); daire(-w / 2 + 48, 3, 20, j[2], 7); yol(() => { g.moveTo(-w / 2 + 48, 3); g.lineTo(-w / 2 + 48, -9); g.moveTo(-w / 2 + 40, -25); g.lineTo(-w / 2 + 56, -25); }, null, 6); yazi(j[1], 36, 16, 46); }); }
}
const cizSahne = (s, lt) => { g.save(); CIZ[s[0]](Math.max(0, lt)); g.restore(); g.globalAlpha = 1; };
window.render = (t) => {
  let i = SAHNE.findIndex((q) => t < q.s); if (i < 0) i = SAHNE.length - 1; const s = SAHNE[i], n = SAHNE[i + 1]; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  cizSahne(s, t - s.b);
  if (n && n[2] !== "kes" && t > s.s - TR) { ga.drawImage(cv, 0, 0); cizSahne(n, 0); gb.drawImage(cv, 0, 0); g.save(); GECIS[n[2]]((t - s.s + TR) / TR); g.restore(); }
  hud(t); altyazi(t);
};
window.kapak = () => { // YouTube küçük resmi
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = gecisli("#ff9d3c", "#e94e1b"); g.fillRect(0, 0, W, H); isinlar(1400, 560, "rgba(255,255,255,.14)", .1); isik(1420, 480, 900, "255,230,150", .7);
  cocuk({ ...GENC, x: 1440, y: 1010, s: 2.1, ag: "acik", kas: .1, bak: [-.2, .5], solEl: [-122, -40], sagEl: [122, -40], arkaKol: true, on: () => kupCiz(g, 0, -40, 172, dAcilis.at(1.35), -.6, .5, .05, 1.2) }, 1);
  ["KÜPE", "NASIL", "BAŞLADIM"].forEach((s, i) => ile(70, 300 + i * 262, 1, -.04, () => { const px = [280, 280, 196][i]; g.font = `800 ${px}px B`; g.textAlign = "left"; g.lineJoin = "round"; g.lineWidth = 46; g.strokeStyle = INK; g.strokeText(s, 0, 0); yazi(s, 0, 0, px, i === 2 ? M.sar : "#fff", "left"); }));
  etiket("50 TL'lik ilk küpüm!", 470, 985, 78, "#fff", INK, 1, -.03);
};
window.hazir = Promise.all([document.fonts.load("800 60px B", "aşğıİç"), document.fonts.load("700 60px B", "aşğıİç"), document.fonts.load("600 60px B", "2"), logo.decode()]);
if (!DIK && location.hash.startsWith("#oynat")) hazir.then(() => { const b = performance.now() - 1000 * (+location.hash.split("=")[1] || 0); (function f() { render(((performance.now() - b) / 1000) % DURATION); requestAnimationFrame(f); })(); });
