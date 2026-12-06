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
    function explain(real, guess, view, PAT, colors, draw) {
        var s = viewSix(view), fs = facts(s), key = "";
        var gp = PAT[guess];
        if (gp) {
            var ga = angles(gp).map(facts), gkeys = {};
            ga.forEach(function (f) { f.forEach(function (x) { gkeys[x[0]] = 1; }); });
            var never = fs.filter(function (x) { return !gkeys[x[0]]; })[0];
            if (never) key = "Burada <b>" + esc(never[1]) + "</b>. " + esc(short(guess)) + " hiçbir açıdan böyle görünmez.";
            else {
                var best = null, bestN = -1, mine = {};
                fs.forEach(function (x) { mine[x[0]] = 1; });
                ga.forEach(function (f) { var n = f.filter(function (x) { return mine[x[0]]; }).length; if (n > bestN) { bestN = n; best = f; } });
                var diff = fs.filter(function (x) { return best.every(function (y) { return y[0] !== x[0]; }); })[0];
                var other = diff && best.filter(function (y) { return cat(y[0]) === cat(diff[0]); })[0];
                if (diff && other) key = "Çok benzerler. Burada <b>" + esc(diff[1]) + "</b>. " + esc(short(guess)) + " olsaydı " + esc(other[1]) + " olurdu.";
            }
        }
        var card = function (n, cls, tag) {
            return '<div class="rw-c ' + cls + '"><span class="rw-tag">' + tag + '</span>' + (draw && PAT[n] ? '<div class="rw-d">' + draw(n) + '</div>' : "") + '<b class="rw-n">' + esc(short(n)) + '</b></div>';
        };
        var html = '<div class="rw-vs">' + card(guess, "bad", "✗ Senin cevabın") + '<span class="rw-vsx">vs</span>' + card(real, "good", "✓ Doğrusu") + '</div>';
        if (key) html += '<div class="rw-key"><span>💡</span><p>' + key + '</p></div>';
        var c = classify(s);
        if (c.row) {
            // antrenörde yalnız eşleşen kural (kategorinin tamamı rehberde)
            var r = c.row, flip = c.mir && r[3], hl = c.mir ? r[5].map(function (i) { return 5 - i; }) : r[5];
            html += '<div class="rw-rule">' + stripHl(s, colors, hl) + '<span><small>' + esc(c.fam.t) + '</small>' + esc(flip ? r[1].replace("sağ ucunda", "sol ucunda") : r[1]) + '</span><b>' + esc(flip ? r[3] : r[2]) + '</b></div>';
        } else if (TIP[real]) html += '<div class="rw-tip"><b>' + esc(short(real)) + ":</b> " + esc(TIP[real]) + "</div>";
        return html;
    }

    /* Rehber: terimler, karar sırası, case ipuçları */
    /* Öğrenme sayfası: bölüm bölüm (her bölüm ayrı sekmede gösterilir) → [{id, title, html}] */
    function guideSections(PAT, draw) {
        var term = function (six, name, txt) { return '<div class="rg-term">' + strip(six.split("")) + "<b>" + name + "</b><span>" + txt + "</span></div>"; };
        var lead = function (t) { return "<p class='rg-lead'>" + t + "</p>"; };
        var ex = examples(patSixes(PAT)), drill = "/icerikler/algoritmalar/antrenor?tool=recog&mod=pll&kat=";
        var secs = [
            { id: "bak", title: "Nasıl bakılır", html: lead("Küpü çevirmeden yalnız <b>iki yan yüzün üst sırasına</b> bak: soldaki 3 ve sağdaki 3 çıkartma. Önce şu desenleri bir bakışta görmeyi öğren.") +
                "<div class='rg-terms'>" +
                term("RRR", "3'lü çizgi", "Bir yüzün üç çıkartması da aynı renk.") +
                term("RFR", "Far", "Bir yüzün iki köşesi aynı renk, ortası farklı.") +
                term("FFR", "2'li blok", "Yan yana iki çıkartma aynı renk. Ortadaki köşeye yapışık mı, dış uçta mı?") +
                term("RFLFBR", "Kapak", "Sol yüzün dış köşesiyle sağ yüzün dış köşesi aynı renk.") +
                term("FBF", "Karşıt / komşu", "Yeşil ↔ mavi, kırmızı ↔ turuncu karşıt renklerdir. Diğer çiftler komşudur.") +
                "</div>" +
                "<h4 class='pc-h'>Bakış sırası</h4><ol class='pc-order'>" + FAMS.map(function (F) { return "<li><b>" + esc(F.t) + "</b> " + stripHl(F.head.split(""), HEADC) + "</li>"; }).join("") + "</ol>" +
                "<p class='rg-note'>Yukarıdan aşağı ilk gördüğün desen seni kategoriye götürür. Her kategoride birkaç küçük soru case'i kesinleştirir. Kartlardaki koyu çıkartmalar o satırda bakman gereken yerlerdir.</p>" }
        ];
        FAMS.forEach(function (F) {
            secs.push({ id: F.id, title: F.t, html: famCard(F, ex, COL, { drill: drill }) +
                (F.side ? "<p class='rg-note'>Kartlarda " + esc(F.side) + " hep solda gösterilir. " + esc(F.side.charAt(0).toUpperCase() + F.side.slice(1)) + " sağdaysa küçük yazan case geçerlidir.</p>" : "") });
        });
        secs.push({ id: "hepsi", title: "21 PLL ipuçları", html: lead("Her case için tek cümlelik hatırlatma.") +
            "<div class='rg-cases'>" + Object.keys(TIP).map(function (n) {
                return '<div class="rg-case">' + (PAT[n] && draw ? draw(n) : "") + "<div><b>" + esc(short(n)) + "</b>" + esc(TIP[n]) + "</div></div>";
            }).join("") + "</div>" });
        return secs;
    }

    /* ── İki yüz kategorileri ──────────────────────────────────────────────
       Görünen 6 çıkartma (sol yüz 3 + sağ yüz 3) önce en güçlü desene göre bir kategoriye ayrılır, sonra kategorinin
       satırlarından biri case'i belirler. Güçlü desen hep solda olacak şekilde görünüm gerekirse aynalanır; aynalanınca
       a/b case'leri yer değiştirir (Aa ↔ Ab …). Kurallar tanima-pll.json'daki tüm görünümlerle doğrulandı. */
    var MIR = { Aa: "Ab", Ab: "Aa", Ja: "Jb", Jb: "Ja", Ra: "Rb", Rb: "Ra", Ua: "Ub", Ub: "Ua", Na: "Nb", Nb: "Na", Ga: "Gc", Gc: "Ga", Gb: "Gd", Gd: "Gb" };
    var RANK = ["BAR", "FARo", "FARa", "BLi", "BLd", "NO"];
    function feat(s) {
        var L = sideType(s.slice(0, 3), true), R = sideType(s.slice(3), false), n = {};
        s.forEach(function (c) { n[c] = 1; });
        return { L: L, R: R, nc: Object.keys(n).length, bk: rel(s[0], s[5]), m: rel(s[1], s[4]),
            r04: rel(s[0], s[4]), r15: rel(s[1], s[5]), r24: rel(s[2], s[4]), r13: rel(s[1], s[3]), r03: rel(s[0], s[3]) };
    }
    function is(t, k) { return t.indexOf(k) === 0; }
    // satır: [id, metin, sonuç (a, b?), koşul, vurgulanan çıkartmalar]; b = desen sağdayken (aynalı) case
    var FAMS = [
        { id: "cizgi", t: "3'lü çizgi", d: "Bir yüzün üç çıkartması aynı renk. Gözünü diğer yüze çevir.", head: "GGGxxx", side: "çizgi", rows: [
            ["far-k", "Yanında far, ortası komşu renk", "Ua", "Ub", function (f) { return f.R === "FARa"; }, [3, 4, 5]],
            ["far-o", "Yanında far, ortası karşıt renk", "Ub", "Ua", function (f) { return f.R === "FARo"; }, [3, 4, 5]],
            ["blok-y", "Blok çizgiye yapışık", "Ja", "Jb", function (f) { return f.R === "BLi"; }, [3, 4]],
            ["blok-u", "Blok çizgiden uzakta", "Jb", "Ja", function (f) { return f.R === "BLd"; }, [4, 5]],
            ["bos", "Yanında desen yok", "F", "", function (f) { return f.R === "NO"; }, [3, 4, 5]] ] },
        { id: "ciftfar", t: "Çift far", d: "İki yüzde de far var. Farların ortasına bak.", head: "GxGOxO", side: "karşıt ortalı far", rows: [
            ["oo", "İki ortası da karşıt renk", "H", "", function (f) { return f.L === "FARo" && f.R === "FARo"; }, [1, 4]],
            ["ok", "Biri karşıt, biri komşu", "Ub", "Ua", function (f) { return f.L === "FARo" && f.R === "FARa"; }, [1, 4]],
            ["kk24", "İkisi komşu · 2 ya da 4 renk", "Z", "", function (f) { return f.L === "FARa" && f.nc !== 3; }, [1, 4]],
            ["kk3a", "İkisi komşu · 3 renk · sol farın ortası sağ farın renginde", "Ua", "", function (f) { return f.L === "FARa" && f.nc === 3 && f.r15 === "s"; }, [1, 3, 5]],
            ["kk3b", "İkisi komşu · 3 renk · sağ farın ortası sol farın renginde", "Ub", "", function (f) { return f.L === "FARa" && f.nc === 3 && f.r04 === "s"; }, [0, 2, 4]] ] },
        { id: "farblok", t: "Far + blok", d: "Bir yüzde far, diğerinde 2'li blok. Blok fara yapışık mı?", head: "GxGOOx", side: "far", rows: [
            ["y-o", "Blok fara yapışık · far ortası karşıt", "T", "", function (f) { return f.R === "BLi" && f.L === "FARo"; }, [1, 3, 4]],
            ["y-k", "Blok fara yapışık · far ortası komşu", "Ra", "Rb", function (f) { return f.R === "BLi" && f.L === "FARa"; }, [1, 3, 4]],
            ["u3", "Blok uzakta · 3 renk", "Aa", "Ab", function (f) { return f.R === "BLd" && f.nc === 3; }, [0, 2, 4, 5]],
            ["u4", "Blok uzakta · 4 renk", "Ga", "Gc", function (f) { return f.R === "BLd" && f.nc === 4; }, [0, 2, 4, 5]] ] },
        { id: "tekfar", t: "Yalnız far", d: "Bir yüzde far var, diğer yüzde hiçbir desen yok.", head: "GxGxxx", side: "far", rows: [
            ["o3", "Far ortası karşıt · 3 renk", "Gd", "Gb", function (f) { return f.L === "FARo" && f.nc === 3; }, [0, 1, 2]],
            ["o4", "Far ortası karşıt · 4 renk", "Gb", "Gd", function (f) { return f.L === "FARo" && f.nc === 4; }, [0, 1, 2]],
            ["k3", "Far ortası komşu · 3 renk", "Rb", "Ra", function (f) { return f.L === "FARa" && f.nc === 3; }, [0, 1, 2]],
            ["k4o", "Far ortası komşu · 4 renk · iki yüzün ortaları karşıt", "Gc", "Ga", function (f) { return f.L === "FARa" && f.nc === 4 && f.m === "o"; }, [1, 4]],
            ["k4", "Far ortası komşu · 4 renk · ortalar karşıt değil", "Ab", "Aa", function (f) { return f.L === "FARa" && f.nc === 4 && f.m !== "o"; }, [1, 4]] ] },
        { id: "ciftblok", t: "Çift blok", d: "İki yüzde de 2'li blok var. Bloklar nerede duruyor?", head: "xGGOOx", side: "", rows: [
            ["dd", "İkisi de dış uçta", "Y", "", function (f) { return f.L === "BLd"; }, [0, 1, 4, 5]],
            ["ii4", "Ortadaki köşede birleşiyor · 4 renk", "V", "", function (f) { return f.L === "BLi" && f.R === "BLi" && f.nc === 4; }, [1, 2, 3, 4]],
            ["ii3a", "Köşede birleşiyor · 3 renk · sağ orta, dış köşelerin karşıt rengi", "Aa", "", function (f) { return f.L === "BLi" && f.R === "BLi" && f.nc === 3 && f.r04 === "o"; }, [0, 4, 5]],
            ["ii3b", "Köşede birleşiyor · 3 renk · sol orta, dış köşelerin karşıt rengi", "Ab", "", function (f) { return f.L === "BLi" && f.R === "BLi" && f.nc === 3 && f.r15 === "o"; }, [0, 1, 5]],
            ["ay4", "İki blok da yüzünün sağ ucunda · 4 renk", "Na", "Nb", function (f) { return f.L === "BLi" && f.R === "BLd" && f.nc === 4; }, [1, 2, 4, 5], "sol ucundaysa"],
            ["ay3", "İki blok da yüzünün sağ ucunda · 3 renk", "Jb", "Ja", function (f) { return f.L === "BLi" && f.R === "BLd" && f.nc === 3; }, [1, 2, 4, 5], "sol ucundaysa"] ] },
        { id: "tekblok", t: "Yalnız blok", d: "Bir yüzde 2'li blok, diğerinde desen yok. Önce dış köşelere bak: aynı renkse buna kapak denir.", head: "OOxxxx", side: "blok", rows: [
            ["d-", "Blok dış uçta · kapak yok", "V", "", function (f) { return f.L === "BLd" && f.bk !== "s"; }, [0, 1, 5]],
            ["d3k", "Blok dış uçta · kapak · 3 renk · ortalar komşu", "Ra", "Rb", function (f) { return f.L === "BLd" && f.bk === "s" && f.nc === 3 && f.m !== "o"; }, [1, 4]],
            ["d3o", "Blok dış uçta · kapak · 3 renk · ortalar karşıt", "Gd", "Gb", function (f) { return f.L === "BLd" && f.bk === "s" && f.nc === 3 && f.m === "o"; }, [1, 4]],
            ["d4k", "Blok dış uçta · kapak · 4 renk · sağ iç köşe kapağa komşu", "Aa", "Ab", function (f) { return f.L === "BLd" && f.bk === "s" && f.nc === 4 && f.r03 !== "o"; }, [0, 3, 5]],
            ["d4o", "Blok dış uçta · kapak · 4 renk · sağ iç köşe kapağın karşıtı", "T", "", function (f) { return f.L === "BLd" && f.bk === "s" && f.nc === 4 && f.r03 === "o"; }, [0, 3, 5]],
            ["i-", "Blok köşeye yapışık · kapak yok", "Y", "", function (f) { return f.L === "BLi" && f.bk !== "s"; }, [0, 1, 2, 5]],
            ["iko", "Blok köşeye yapışık · kapak · ortalar karşıt", "Ga", "Gc", function (f) { return f.L === "BLi" && f.bk === "s" && f.m === "o"; }, [1, 4]],
            ["ikk", "Blok köşeye yapışık · kapak · ortalar komşu", "Gb", "Gd", function (f) { return f.L === "BLi" && f.bk === "s" && f.m !== "o"; }, [1, 4]] ] },
        { id: "desensiz", t: "Desen yok", d: "Ne far, ne blok, ne çizgi. Renkleri say, sonra dış köşelere bak.", head: "xxxxxx", side: "", rows: [
            ["3", "Sadece 3 renk", "F", "", function (f) { return f.nc === 3; }, [0, 1, 2, 3, 4, 5]],
            ["v", "Kapak yok · iki dış köşe de karşı yüzün ortasının karşıtı", "V", "", function (f) { return f.nc === 4 && f.bk !== "s" && f.r04 === "o" && f.r15 === "o"; }, [0, 1, 4, 5]],
            ["y", "Kapak yok · iki dış köşe de karşı yüzün ortasıyla aynı", "Y", "", function (f) { return f.nc === 4 && f.bk !== "s" && f.r04 === "s" && f.r15 === "s"; }, [0, 1, 4, 5]],
            ["e", "Kapak yok · biri aynı, biri karşıt", "E", "", function (f) { return f.nc === 4 && f.bk !== "s" && f.r04 !== f.r15; }, [0, 1, 4, 5]],
            ["ra", "Kapak · ortalar karşıt · sol orta sağ iç köşeyle aynı", "Ra", "", function (f) { return f.nc === 4 && f.bk === "s" && f.m === "o" && f.r13 === "s"; }, [1, 3]],
            ["rb", "Kapak · ortalar karşıt · sağ orta sol iç köşeyle aynı", "Rb", "", function (f) { return f.nc === 4 && f.bk === "s" && f.m === "o" && f.r24 === "s"; }, [2, 4]],
            ["gc", "Kapak · ortalar komşu · sol orta sağ iç köşeyle aynı", "Gc", "", function (f) { return f.nc === 4 && f.bk === "s" && f.m !== "o" && f.r13 === "s"; }, [1, 3]],
            ["ga", "Kapak · ortalar komşu · sağ orta sol iç köşeyle aynı", "Ga", "", function (f) { return f.nc === 4 && f.bk === "s" && f.m !== "o" && f.r24 === "s"; }, [2, 4]] ] }
    ];
    function famOf(f) {
        var a = f.L.replace(/[oaid]$/, ""), b = f.R.replace(/[oaid]$/, "");
        if (a === "BAR" || b === "BAR") return "cizgi";
        if (a === "FAR" && b === "FAR") return "ciftfar";
        if (a === "FAR" && b === "BL") return "farblok";
        if (a === "FAR") return "tekfar";
        if (a === "BL" && b === "BL") return "ciftblok";
        if (a === "BL") return "tekblok";
        return "desensiz";
    }
    /* s: 6 harf (sol 3 + sağ 3) → { fam, row, mir, s (kanonik), name } */
    function classify(s) {
        var L = sideType(s.slice(0, 3), true), R = sideType(s.slice(3), false), mir = RANK.indexOf(R) < RANK.indexOf(L);
        var cs = mir ? s.slice().reverse() : s, f = feat(cs), fid = famOf(f), F = FAMS.filter(function (x) { return x.id === fid; })[0];
        var row = F.rows.filter(function (r) { return r[4](f); })[0] || null;
        return { fam: F, row: row, mir: mir, s: cs, name: row ? (mir && row[3] ? row[3] : row[2]) : "" };
    }
    function viewSix(view) { return [9, 10, 11, 18, 19, 20].map(function (i) { return view.charAt(i); }); }
    /* Kategori kartı. ex: { rowId: 6 harf } örnek görünümler; on: vurgulanacak satır */
    function stripHl(s, colors, hl) {
        return '<span class="pc-strip" aria-hidden="true">' + s.map(function (c, i) {
            return (i === 3 ? '<i class="gap"></i>' : "") + '<i class="' + (c === "x" ? "nil" : hl && hl.indexOf(i) < 0 ? "dim" : "") + '" style="background:' + (c === "x" ? "" : (colors[c] || COL[c] || "#888")) + '"></i>';
        }).join("") + "</span>";
    }
    var HEADC = { G: "#22b357", O: "#f39c12" };
    function famCard(F, ex, colors, opts) {
        opts = opts || {};
        var row = function (r) {
            var on = opts.on === r[0], e = on && opts.seen ? opts.seen : ex[F.id + ":" + r[0]]; if (!e) return "";
            var flip = on && opts.mir && r[3], hl = on && opts.mir ? r[5].map(function (i) { return 5 - i; }) : r[5];
            var note = !r[3] ? "" : flip ? (r[6] ? "sağ uçtaysa" : F.side + " solda olsaydı") + " → " + r[2] : (r[6] || F.side + " sağdaysa") + " → " + r[3];
            return '<div class="pc-row' + (on ? " on" : "") + '">' + stripHl(e, colors, hl) +
                '<span class="pc-txt">' + esc(flip ? r[1].replace("sağ ucunda", "sol ucunda") : r[1]) + (note ? '<small>' + esc(note) + '</small>' : "") + '</span>' +
                '<b class="pc-res">' + esc(flip ? r[3] : r[2]) + '</b></div>';
        };
        var h = '<div class="pc-card" data-fam="' + F.id + '"><div class="pc-head">' + stripHl(F.head.split(""), HEADC) +
            '<div><b>' + esc(F.t) + '</b><small>' + esc(F.d) + '</small></div></div><div class="pc-rows">';
        if (opts.on) {
            h += F.rows.filter(function (r) { return r[0] === opts.on; }).map(row).join("");
            var rest = F.rows.filter(function (r) { return r[0] !== opts.on; });
            if (rest.length) h += '<details class="pc-more"><summary>Bu kategorideki diğer ' + rest.length + ' kural</summary>' + rest.map(row).join("") + '</details>';
        } else h += F.rows.map(row).join("");
        h += '</div>' + (opts.drill ? '<a class="pc-go" href="' + opts.drill + F.id + '">⚡ Bu kategoriyi çalış</a>' : "") + '</div>';
        return h;
    }
    /* Görünüm listesinden her satır için bir örnek seç (aynalanmamış olanı tercih et) */
    function examples(sixes) {
        var ex = {}, mirEx = {};
        sixes.forEach(function (s) {
            var c = classify(s); if (!c.row) return;
            var k = c.fam.id + ":" + c.row[0];
            if (!c.mir) { if (!ex[k]) ex[k] = c.s; } else if (!mirEx[k]) mirEx[k] = c.s;
        });
        Object.keys(mirEx).forEach(function (k) { if (!ex[k]) ex[k] = mirEx[k]; });
        return ex;
    }
    function patSixes(PAT) { var o = []; Object.keys(PAT).forEach(function (n) { angles(PAT[n]).forEach(function (s) { o.push(s); }); }); return o; }

    var TYPE_S = { BAR: "3'lü çizgi", FARo: "far (ortası karşıt)", FARa: "far (ortası komşu)", BLi: "ortaya yapışık blok", BLd: "dış uçta blok", NO: "ne far ne blok" };
    /* Doğru cevapta kısa gerekçe: bu görünümde ne var → case */
    function reason(real, view) {
        var s = [9, 10, 11, 18, 19, 20].map(function (i) { return view.charAt(i); }), n = {};
        s.forEach(function (c) { n[c] = 1; });
        return "Sol: " + TYPE_S[sideType(s.slice(0, 3), true)] + " · Sağ: " + TYPE_S[sideType(s.slice(3), false)] + " · " + Object.keys(n).length + " renk → " + short(real);
    }
    window.PllRehber = { FAMS: FAMS, classify: classify, viewSix: viewSix, famCard: famCard, examples: examples, patSixes: patSixes, angles: angles, explain: explain, reason: reason, guideSections: guideSections, tip: function (n) { return TIP[n] || ""; } };
})();
