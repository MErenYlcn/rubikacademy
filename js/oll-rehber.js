/* OLL tanıma rehberi + antrenörde "neden bu?" açıklamaları (antrenör → Tanıma → OLL).
   3B görünümde üst yüzün tamamı ve iki yan yüzün üst sırası görünür. Gerçekler: üstteki sarı kenarların şekli
   (nokta / L / çizgi / artı), sarı köşe sayısı, yan yüzlerdeki sarılar. Yanlış cevapta görünüm, seçilen case'in
   4 olası açısıyla (U ile çevirme) karşılaştırılır. Desenler oll-pll.json / tanima-oll.json'dan. */
(function () {
    // pattern: 0-8 üst (arka sıradan, soldan sağa), 9-11 ön, 12-14 sağ, 15-17 arka, 18-20 sol (llSvg sırası)
    var ORD = [9, 10, 11, 14, 13, 12, 17, 16, 15, 18, 19, 20];
    function rotTop(t) { var o = []; for (var i = 0; i < 9; i++) o.push(t[(2 - (i % 3)) * 3 + Math.floor(i / 3)]); return o; }
    // görünüm: üst 9 (pattern ile aynı sıra) + sol yüz üst sırası (ön şerit) + sağ yüz üst sırası (sağ şerit, önden arkaya değil soldan sağa)
    function orientations(p) {
        var top = p.slice(0, 9).split(""), ring = ORD.map(function (i) { return p.charAt(i); }), out = [];
        for (var k = 0; k < 4; k++) {
            out.push(top.concat(ring.slice(0, 6)));
            top = rotTop(top); ring = ring.slice(3).concat(ring.slice(0, 3));
        }
        return out;
    }
    function fromView(v) { var a = []; for (var i = 0; i < 9; i++) a.push(v.charAt(i)); return a.concat([9, 10, 11, 18, 19, 20].map(function (i) { return v.charAt(i); })); }
    function Y(c) { return c === "U"; }

    function edgeType(s) {
        var e = [Y(s[1]), Y(s[3]), Y(s[5]), Y(s[7])], n = e.filter(Boolean).length;
        if (n === 0) return "nokta"; if (n === 4) return "arti";
        if (n === 2) return (e[0] && e[3]) || (e[1] && e[2]) ? "cizgi" : "L";
        return "tek";
    }
    var EDGE = { nokta: "nokta (hiçbir kenar sarı değil)", L: "L şekli (iki komşu kenar sarı)", cizgi: "düz çizgi (karşılıklı iki kenar sarı)", arti: "artı (dört kenar da sarı)", tek: "tek kenar" };
    var EDGE_S = { nokta: "nokta", L: "L", cizgi: "çizgi", arti: "artı", tek: "tek kenar" };
    function corners(s) { return [0, 2, 6, 8].filter(function (i) { return Y(s[i]); }).length; }
    var SIDE_POS = [["dış köşe", "orta", "iç köşe"], ["iç köşe", "orta", "dış köşe"]];
    function sideTxt(x, k) { var l = []; x.forEach(function (c, i) { if (Y(c)) l.push(SIDE_POS[k][i]); }); return l.length ? l.join(", ") : "yok"; }
    var TOP_POS = ["arka köşe", "sağ-arka kenar", "sağ köşe", "sol-arka kenar", "orta", "sağ-ön kenar", "sol köşe", "sol-ön kenar", "ön köşe"];

    function facts(s) {
        var et = edgeType(s), nc = corners(s), L = s.slice(9, 12), R = s.slice(12, 15), f = [];
        var nl = L.filter(Y).length, nr = R.filter(Y).length;
        f.push(["e:" + et, "üstte kenarlar " + EDGE[et]]);
        f.push(["c:" + nc, "üstte " + nc + " sarı köşe"]);
        f.push(["ec:" + et + nc, "üstte " + EDGE_S[et] + " ve " + nc + " sarı köşe"]);
        f.push(["sv:" + (nl + nr), "yan yüzlerde toplam " + (nl + nr) + " sarı"]);
        f.push(["sl:" + L.map(Y).join(), "sol yüzün üst sırasında sarı: " + sideTxt(L, 0)]);
        f.push(["sr:" + R.map(Y).join(), "sağ yüzün üst sırasında sarı: " + sideTxt(R, 1)]);
        [0, 2, 6, 8, 1, 3, 5, 7].forEach(function (i) { f.push(["t" + i + ":" + Y(s[i]), "üstte " + TOP_POS[i] + (Y(s[i]) ? " sarı" : " sarı değil")]); });
        return f;
    }
    function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    var SUBSET = { "Dot": "Nokta", "Edges oriented": "Artı · köşe OLL'leri", "Corners oriented": "Köşeler yönlü", "Line": "Çizgi", "L shape": "Küçük L", "Square": "Kare", "Fish": "Balık", "Lightning": "Şimşek", "Knight": "At", "Awkward": "Garip", "P shape": "P şekli", "T shape": "T şekli", "C shape": "C şekli", "W shape": "W şekli" };
    function subTr(s) { return SUBSET[s] || s || ""; }

    /* Doğru cevapta kısa gerekçe */
    function reason(c, view) {
        var s = fromView(view), et = edgeType(s), nc = corners(s), nl = s.slice(9, 12).filter(Y).length, nr = s.slice(12, 15).filter(Y).length;
        return "Üstte " + EDGE_S[et] + " + " + nc + " sarı köşe · yanlarda " + (nl + nr) + " sarı (sol " + nl + ", sağ " + nr + ") → " + c.name + (c.subset ? " (" + subTr(c.subset) + ")" : "");
    }
    /* Yanlış cevapta: neden "guess" değil de "real"? cases: tanima-oll.json case listesi */
    function explain(real, guess, view, cases, draw) {
        var byName = {}; cases.forEach(function (c) { byName[c.name] = c; });
        var s = fromView(view), fs = facts(s), rc = byName[real], gc = byName[guess];
        var key = "";
        if (gc) {
            var ga = orientations(gc.pattern).map(facts), gk = {};
            ga.forEach(function (f) { f.forEach(function (x) { gk[x[0]] = 1; }); });
            var never = fs.filter(function (x) { return !gk[x[0]]; })[0];
            if (never) key = "Burada <b>" + esc(never[1]) + "</b> var. " + esc(guess) + " hiçbir açıdan böyle görünmez.";
            else {
                var mine = {}, best = null, bn = -1; fs.forEach(function (x) { mine[x[0]] = 1; });
                ga.forEach(function (f) { var n = f.filter(function (x) { return mine[x[0]]; }).length; if (n > bn) { bn = n; best = f; } });
                var diff = fs.filter(function (x) { return best.every(function (y) { return y[0] !== x[0]; }); })[0];
                var cat = diff && diff[0].split(":")[0], other = diff && best.filter(function (y) { return y[0].split(":")[0] === cat; })[0];
                if (diff && other) key = "Çok benzerler. Burada <b>" + esc(diff[1]) + "</b>. " + esc(guess) + " olsaydı " + esc(other[1]) + " olurdu.";
            }
        }
        function card(c, cls, tag) {
            if (!c) return "";
            var p = c.pattern.split(""), side = 0; for (var i = 9; i < 21; i++) if (Y(p[i])) side++;
            return '<div class="rw-c ' + cls + '"><span class="rw-tag">' + tag + '</span>' + (draw ? '<div class="rw-d">' + draw(c) + '</div>' : "") +
                '<b class="rw-n">' + esc(c.name) + '</b><small>' + esc(subTr(c.subset)) + '</small>' +
                '<div class="rw-ch"><i>' + EDGE_S[edgeType(p)] + ' + ' + corners(p) + ' köşe</i><i>yanda ' + side + ' sarı</i></div></div>';
        }
        var L = s.slice(9, 12), R = s.slice(12, 15);
        var html = '<div class="rw-vs">' + card(gc, "bad", "✗ Senin cevabın") + '<span class="rw-vsx">vs</span>' + card(rc, "good", "✓ Doğrusu") + '</div>';
        if (key) html += '<div class="rw-key"><span>💡</span><p>' + key + '</p></div>';
        html += '<div class="rw-seen2"><span>Küpte gördüğün</span><div>' +
            '<i>Üst: ' + EDGE_S[edgeType(s)] + ' + ' + corners(s) + ' köşe</i>' +
            '<i>Sol sıra: ' + sideTxt(L, 0) + '</i><i>Sağ sıra: ' + sideTxt(R, 1) + '</i></div></div>';
        return html;
    }
    function summary(c) {
        var p = c.pattern.split(""), et = edgeType(p), nc = corners(p);
        var side = 0; for (var i = 9; i < 21; i++) if (Y(p[i])) side++;
        return subTr(c.subset) + " grubu: üstte " + EDGE_S[et] + " + " + nc + " sarı köşe, yanlarda toplam " + side + " sarı.";
    }

    /* Öğrenme sayfası: bölüm bölüm → [{id, title, html}] */
    function guideSections(cases, draw) {
        var groups = {};
        cases.forEach(function (c) { var p = c.pattern.split(""), k = edgeType(p) + corners(p); (groups[k] = groups[k] || []).push(c); });
        var ROWS = [["nokta", "Nokta", "Üstte yalnız orta sarı. En zor grup; köşelere ve yanlardaki sarılara bak."], ["L", "L şekli", "İki komşu kenar sarı, ortayla birlikte küçük bir L yapar."], ["cizgi", "Çizgi", "Karşılıklı iki kenar sarı, ortayla düz bir çizgi."], ["arti", "Artı", "Dört kenar sarı: yalnız köşeler kaldı (köşe OLL'leri, OCLL)."]];
        var ks = function (r) { return [0, 1, 2, 4].filter(function (n) { return groups[r[0] + n]; }); };
        var lead = function (t) { return "<p class='rg-lead'>" + t + "</p>"; };
        var out = [
            { id: "temel", title: "Nasıl bakılır", html: lead("OLL'de amaç üst yüzü tamamen sarı yapmak. Tanırken üç şeye <b>sırayla</b> bak: <b>1)</b> üstteki sarı kenarların şekli, <b>2)</b> üstte kaç sarı köşe var, <b>3)</b> yan yüzlerde sarılar nerede.") +
                "<div class='rg-terms'>" + ROWS.map(function (r) { return "<div class='rg-term'><b>" + r[1] + "</b><span>" + r[2] + "</span></div>"; }).join("") + "</div>" },
            { id: "kose", title: "Köşe sayısı", html: lead("Kenar şeklini bulduktan sonra <b>üstteki sarı köşeleri say</b>. Şekil + köşe sayısı seni küçük bir gruba indirir; parantezdeki sayı o gruptaki case sayısı.") +
                "<div class='og-table'>" + ROWS.map(function (r) {
                    return "<div class='og-row'><b>" + r[1] + "</b>" + ks(r).map(function (n) {
                        var subs = {}; groups[r[0] + n].forEach(function (c) { subs[subTr(c.subset)] = 1; });
                        return "<span><i>" + n + " köşe</i> " + Object.keys(subs).join(", ") + " <small>(" + groups[r[0] + n].length + ")</small></span>";
                    }).join("") + "</div>";
                }).join("") + "</div>" +
                "<p class='rg-note'>Aynı şekil ve köşe sayısındaki case'leri <b>yan yüzlerdeki sarılar</b> ayırır: iki köşenin birlikte sarı olduğu yüz (far), tek sarı ya da hiç sarı olmayan yüz. Sonraki bölümlerde her şeklin case'lerini gör.</p>" }
        ];
        ROWS.forEach(function (r) {
            var n = ks(r).reduce(function (a, k) { return a + groups[r[0] + k].length; }, 0);
            out.push({ id: r[0], title: r[1] + " (" + n + ")", html: lead(r[2]) + ks(r).map(function (k) {
                return "<div class='og-grp'><h4>" + r[1] + " + " + k + " sarı köşe</h4><div class='og-cases'>" + groups[r[0] + k].map(function (c) {
                    return "<div class='og-case'>" + (draw ? draw(c) : "") + "<b>" + esc(c.name.replace("OLL ", "")) + "</b><small>" + esc(subTr(c.subset)) + "</small></div>";
                }).join("") + "</div></div>";
            }).join("") });
        });
        out[out.length - 1].html += "<p class='rg-note'>Antrenörde her cevaptan sonra case'in neden o olduğu kısaca yazılır; yanlışta seçtiğinle farkı açıklanır.</p>";
        return out;
    }

    window.OllRehber = { explain: explain, reason: reason, guideSections: guideSections };
})();
