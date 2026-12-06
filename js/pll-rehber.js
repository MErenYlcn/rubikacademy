/* PLL tanıma rehberi ve yanlış cevapta "neden o değil?" açıklaması (antrenör → Tanıma → PLL).
   Küpte yalnız iki yan yüzün üst sırası (3 + 3 çıkartma) görünür. Açıklama, gösterilen görünümün desenini
   (far, 2'li blok, 3'lü çizgi, renk sayısı, karşıt renkler) seçilen yanlış case'in 4 olası açısıyla karşılaştırır.
   Case desenleri oll-pll.json'daki PLL çizimlerinden (üst + 4 yan şerit) türetilir. */
(function () {
    var OPP = { F: "B", B: "F", R: "L", L: "R", U: "D", D: "U" };
    var COL = { U: "#f6c719", F: "#179e4f", R: "#ff7a1a", B: "#2c6fe6", L: "#d12d28", D: "#eef2f3" };
    // llSvg şeridi sırası: ön 9-11 (soldan sağa), sağ 12-14 (arkadan öne), arka 15-17, sol 18-20 (arkadan öne).
    // Küpün çevresinde dolaşan 12 çıkartma, her yüz kendi önünden bakınca soldan sağa okunur:
    var ORD = [9, 10, 11, 14, 13, 12, 17, 16, 15, 18, 19, 20];
    function ring(p) { return ORD.map(function (i) { return p.charAt(i); }); }
    function angles(p) { var r = ring(p), out = []; for (var k = 0; k < 4; k++) out.push(r.slice(3 * k).concat(r.slice(0, 3 * k)).slice(0, 6)); return out; }

    function sideType(x, left) {
        if (x[0] === x[1] && x[1] === x[2]) return "BAR";
        if (x[0] === x[2]) return OPP[x[0]] === x[1] ? "FARo" : "FARa";
        var inner = left ? x[1] === x[2] : x[0] === x[1];   // iki yüzün birleştiği köşeye yapışık
        var outer = left ? x[0] === x[1] : x[1] === x[2];
        return inner ? "BLi" : outer ? "BLd" : "NO";
    }
    var TYPE = {
        BAR: "3'lü çizgi (üç çıkartma aynı renk)",
        FARo: "far var, ortası farın karşıt rengi",
        FARa: "far var, ortası komşu renk",
        BLi: "ortadaki köşeye yapışık 2'li blok",
        BLd: "dış uçta 2'li blok",
        NO: "ne far ne blok var (3 farklı renk)"
    };
    var POS = ["sol yüzün dış köşesi", "sol yüzün ortası", "sol yüzün iç köşesi", "sağ yüzün iç köşesi", "sağ yüzün ortası", "sağ yüzün dış köşesi"];
    function rel(a, b) { return a === b ? "s" : OPP[a] === b ? "o" : "a"; }
    var REL = { s: "aynı renk", o: "karşıt renk", a: "komşu renk" };
    // Önem sırasına göre gerçekler: [anahtar, metin]
    function facts(s) {
        var L = s.slice(0, 3), R = s.slice(3, 6), tl = sideType(L, true), tr = sideType(R, false), n = {};
        s.forEach(function (c) { n[c] = 1; });
        var nc = Object.keys(n).length, f = [];
        f.push(["L:" + tl, "sol yüzde " + TYPE[tl]]);
        f.push(["R:" + tr, "sağ yüzde " + TYPE[tr]]);
        f.push(["k:" + tl + "-" + tr, tl === tr && tl === "NO" ? "iki yüzde de ne far ne blok var" : "sol yüzde " + TYPE[tl] + " ve aynı anda sağ yüzde " + TYPE[tr]]);
        f.push(["n:" + nc,"altı çıkartmada " + nc + " farklı renk var"]);
        f.push(["o:" + rel(s[0], s[5]), "iki dış köşe " + REL[rel(s[0], s[5])]]);
        // önce iki yüz arası, sonra yüz içi ikililer
        var pairs = [[1, 4], [0, 4], [1, 5], [0, 3], [2, 5], [1, 3], [2, 4], [0, 1], [1, 2], [3, 4], [4, 5], [0, 2], [3, 5]];
        pairs.forEach(function (p) { var r = rel(s[p[0]], s[p[1]]); f.push(["p" + p[0] + p[1] + ":" + r, POS[p[0]] + " ile " + POS[p[1]] + " " + REL[r]]); });
        return f;
    }
    function cat(k) { return k.split(":")[0]; }
    function short(n) { return n.replace(" perm", ""); }

    // Case başına tanıma ipucu (iki yüze bakınca; oll-pll.json desenleriyle doğrulandı)
    var TIP = {
        "Aa perm": "Far (ortası komşu renk) ve fara değmeyen bir 2'li blok, toplam 3 renk. Far solda, blok sağda kalır.",
        "Ab perm": "Far (ortası komşu renk) ve fara değmeyen bir 2'li blok, toplam 3 renk. Far sağda, blok solda kalır.",
        "F perm": "Bir yüzde 3'lü çizgi, diğer yüzde ne far ne blok: üç farklı renk.",
        "Ja perm": "Bir yüzde 3'lü çizgi, diğerinde 2'li blok. Blok kendi yüzünün sol ucundaysa Ja.",
        "Jb perm": "Bir yüzde 3'lü çizgi, diğerinde 2'li blok. Blok kendi yüzünün sağ ucundaysa Jb.",
        "Ra perm": "Far (ortası komşu renk) ve ona yapışık 2'li blok. Far solda, blok sağda.",
        "Rb perm": "Far (ortası komşu renk) ve ona yapışık 2'li blok. Blok solda, far sağda.",
        "T perm": "Far ve ona yapışık 2'li blok; farın ortası farın karşıt rengi. (R perm'de orta komşu renktir.)",
        "E perm": "Hiçbir açıdan far, blok ya da çizgi yok; iki yüzde 4 farklı renk.",
        "Na perm": "Her açıdan iki yüzde de 2'li blok, bloklar yüzlerin sağ ucunda ve 4 farklı renk.",
        "Nb perm": "Her açıdan iki yüzde de 2'li blok, bloklar yüzlerin sol ucunda ve 4 farklı renk.",
        "V perm": "İki 2'li blok ortadaki köşede birleşir ve 4 renk vardır. (A perm'de aynı görüntü 3 renktir.)",
        "Y perm": "İki yüzde de 2'li blok, ikisi de dış uçlarda (ortadaki köşeden uzak).",
        "Ga perm": "Far (ortası komşu renk) ve fara değmeyen 2'li blok, ama 4 renk (A'da 3). Far solda.",
        "Gb perm": "Farın ortası karşıt renk ve diğer yüzde blok yok. Far solda ise 4 renk, sağda ise 3 renk.",
        "Gc perm": "Far (ortası komşu renk) ve fara değmeyen 2'li blok, ama 4 renk (A'da 3). Far sağda.",
        "Gd perm": "Farın ortası karşıt renk ve diğer yüzde blok yok. Far solda ise 3 renk, sağda ise 4 renk.",
        "H perm": "İki yüzde de far, ikisinin de ortası karşıt renk.",
        "Ua perm": "Bir yüzde 3'lü çizgi, diğerinde far. Çizgi sağdayken far ortası karşıt renkse Ua.",
        "Ub perm": "Bir yüzde 3'lü çizgi, diğerinde far. Çizgi sağdayken far ortası komşu renkse Ub.",
        "Z perm": "İki yüzde de far, ortaları komşu renk; 2 ya da 4 renk görünür (U'da 3)."
    };

    function strip(s, colors) {
        colors = colors || COL;
        return '<span class="rc-strip" aria-hidden="true">' + s.map(function (c, i) { return (i === 3 ? '<i class="gap"></i>' : "") + '<i style="background:' + (colors[c] || "#888") + '"></i>'; }).join("") + "</span>";
    }
    function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }

    /* Yanlış cevap: neden "guess" değil de "real"? view: tanima-pll.json görünüm dizisi (sol yüz 9-17, sağ yüz 18-26) */
    function explain(real, guess, view, PAT, colors) {
        var s = [9, 10, 11, 18, 19, 20].map(function (i) { return view.charAt(i); });
        var fs = facts(s), html = '<h4>Neden ' + esc(short(guess)) + ' değil de ' + esc(short(real)) + '?</h4>';
        html += '<div class="rw-seen">' + strip(s, colors) + '<span>Gördüğün: ' + esc(fs[0][1]) + ", " + esc(fs[1][1]) + ".</span></div>";
        var gp = PAT[guess];
        if (gp) {
            var ga = angles(gp).map(facts), gkeys = {};
            ga.forEach(function (f) { f.forEach(function (x) { gkeys[x[0]] = 1; }); });
            var never = fs.filter(function (x) { return !gkeys[x[0]]; })[0];
            if (never) {
                html += "<p><b>" + esc(guess) + "</b>'de hiçbir açıdan böyle olmaz: " + esc(never[1]) + ".</p>";
            } else {
                // en çok benzeyen açıyla ilk farkı göster
                var best = null, bestN = -1, mine = {};
                fs.forEach(function (x) { mine[x[0]] = 1; });
                ga.forEach(function (f) { var n = f.filter(function (x) { return mine[x[0]]; }).length; if (n > bestN) { bestN = n; best = f; } });
                var diff = fs.filter(function (x) { return best.every(function (y) { return y[0] !== x[0]; }); })[0];
                var other = diff && best.filter(function (y) { return cat(y[0]) === cat(diff[0]); })[0];
                if (diff && other) html += "<p><b>" + esc(guess) + "</b> bu açıdan çok benzer görünür, ama onda " + esc(other[1]) + " olurdu. Burada ise " + esc(diff[1]) + ".</p>";
            }
        }
        if (TIP[real]) html += '<div class="rw-tip"><b>' + esc(short(real)) + ":</b> " + esc(TIP[real]) + "</div>";
        if (TIP[guess]) html += '<div class="rw-tip"><b>' + esc(short(guess)) + ":</b> " + esc(TIP[guess]) + "</div>";
        return html;
    }

    /* Rehber: terimler, karar sırası, case ipuçları */
    /* Öğrenme sayfası: bölüm bölüm (her bölüm ayrı sekmede gösterilir) → [{id, title, html}] */
    function guideSections(PAT, draw) {
        var term = function (six, name, txt) { return '<div class="rg-term">' + strip(six.split("")) + "<b>" + name + "</b><span>" + txt + "</span></div>"; };
        var cards = function (names) {
            return "<div class='rg-cases'>" + names.map(function (s) {
                var n = s + " perm";
                return '<div class="rg-case">' + (PAT[n] && draw ? draw(n) : "") + "<div><b>" + esc(s) + "</b>" + esc(TIP[n] || "") + "</div></div>";
            }).join("") + "</div>";
        };
        var lead = function (t) { return "<p class='rg-lead'>" + t + "</p>"; };
        return [
            { id: "bak", title: "Nasıl bakılır", html: lead("Küpü çevirmeden yalnız <b>iki yan yüzün üst sırasına</b> bak: soldaki 3 ve sağdaki 3 çıkartma. Önce bu dört deseni bir bakışta görmeyi öğren.") +
                "<div class='rg-terms'>" +
                term("RFR", "Far", "Bir yüzün iki köşesi aynı renk, ortası farklı (araba farları gibi).") +
                term("FBF", "Karşıt / komşu renk", "Yeşil ↔ mavi ve kırmızı ↔ turuncu karşıt renklerdir. Farın ortası karşıt mı, komşu mu? Çok şey söyler.") +
                term("RRR", "3'lü çizgi", "Bir yüzün üç çıkartması da aynı renk: o yüz zaten çözülmüş.") +
                term("FFR", "2'li blok", "Yan yana iki çıkartma aynı renk. Ortadaki köşeye yapışık mı, dış uçta mı, ona bak.") +
                "</div>" },
            { id: "karar", title: "Karar sırası", html: lead("Desenleri tanıdıktan sonra şu soruları <b>sırayla</b> sor. İlk “evet” dediğin soru seni doğru gruba götürür.") +
                "<ol class='rg-steps'>" +
                "<li><b>3'lü çizgi var mı?</b><ul><li>Diğer yüzde far → <b>U</b></li><li>Diğer yüzde 2'li blok → <b>J</b></li><li>Diğer yüzde hiçbiri (3 farklı renk) → <b>F</b></li></ul></li>" +
                "<li><b>İki yüzde de far mı var?</b><ul><li>İki farın ortası da karşıt renk → <b>H</b></li><li>Biri karşıt, biri komşu → <b>U</b></li><li>İkisi de komşu: 3 renk → <b>U</b>, 2 ya da 4 renk → <b>Z</b></li></ul></li>" +
                "<li><b>Far + fara yapışık 2'li blok?</b><ul><li>Far ortası karşıt renk → <b>T</b></li><li>Far ortası komşu renk → <b>R</b></li></ul></li>" +
                "<li><b>Far + fara değmeyen 2'li blok?</b><ul><li>Toplam 3 renk → <b>A</b></li><li>Toplam 4 renk → <b>G</b></li></ul></li>" +
                "<li><b>Tek far, blok yok?</b><ul><li>Far ortası karşıt → <b>Gb / Gd</b></li><li>Far ortası komşu: 3 renk → <b>R</b>, 4 renk → <b>A</b> ya da <b>G</b></li></ul></li>" +
                "<li><b>Far da çizgi de yok?</b> İki yüzde de blok varsa <b>N · V · Y</b> (ya da A/J); hiçbir şey yoksa <b>E</b>.</li>" +
                "</ol>" },
            { id: "cizgi", title: "U · J · F", html: lead("Bir yüzde <b>3'lü çizgi</b> varsa diğer yüze bak: far → U, blok → J, hiçbiri → F.") + cards(["Ua", "Ub", "Ja", "Jb", "F"]) },
            { id: "far", title: "H · Z", html: lead("<b>İki yüzde de far</b> var. Farların ortası karşıt renkse H, komşu renkse Z.") + cards(["H", "Z"]) },
            { id: "tr", title: "T · R", html: lead("<b>Far ve ona yapışık 2'li blok.</b> Far ortası karşıt renk → T; komşu renk → R (far hangi tarafta, ona bak).") + cards(["T", "Ra", "Rb"]) },
            { id: "ag", title: "A · G", html: lead("<b>Far ve fara değmeyen 2'li blok</b> ya da tek far. Renkleri say: 3 renk → A, 4 renk → G.") + cards(["Aa", "Ab", "Ga", "Gb", "Gc", "Gd"]) },
            { id: "blok", title: "N · V · Y · E", html: lead("<b>Far yok.</b> İki yüzde de 2'li blok varsa N, V ya da Y; hiçbir desen yoksa E.") + cards(["Na", "Nb", "V", "Y", "E"]) +
                "<p class='rg-note'>Antrenörde yanlış cevap verdiğinde, gördüğün iki yüzün neden o case olmadığı da cevabın altında açıklanır.</p>" }
        ];
    }

    var TYPE_S = { BAR: "3'lü çizgi", FARo: "far (ortası karşıt)", FARa: "far (ortası komşu)", BLi: "ortaya yapışık blok", BLd: "dış uçta blok", NO: "ne far ne blok" };
    /* Doğru cevapta kısa gerekçe: bu görünümde ne var → case */
    function reason(real, view) {
        var s = [9, 10, 11, 18, 19, 20].map(function (i) { return view.charAt(i); }), n = {};
        s.forEach(function (c) { n[c] = 1; });
        return "Sol: " + TYPE_S[sideType(s.slice(0, 3), true)] + " · Sağ: " + TYPE_S[sideType(s.slice(3), false)] + " · " + Object.keys(n).length + " renk → " + short(real);
    }
    window.PllRehber = { explain: explain, reason: reason, guideSections: guideSections, tip: function (n) { return TIP[n] || ""; } };
})();
