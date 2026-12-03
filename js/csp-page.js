/* Square-1 CSP İzleyici — sayfa arayüzü (çekirdek: /js/csp.js, çizim: sq1Svg.js) */
(function () {
    "use strict";
    var $ = function (id) { return document.getElementById(id); };
    var SIDE = { R: "#e5262d", G: "#1fa34a", O: "#ff8a1f", B: "#2563eb" };
    var PRESETS = [
        { id: "yw", name: "Sarı / Beyaz", t: "#f8c81c", b: "#ffffff" },
        { id: "wy", name: "Beyaz / Sarı", t: "#ffffff", b: "#f8c81c" },
        { id: "kw", name: "Siyah / Beyaz", t: "#1b1d23", b: "#ffffff" },
        { id: "wk", name: "Beyaz / Siyah", t: "#ffffff", b: "#1b1d23" },
        { id: "ky", name: "Siyah / Sarı", t: "#1b1d23", b: "#f8c81c" },
        { id: "yk", name: "Sarı / Siyah", t: "#f8c81c", b: "#1b1d23" }
    ];
    var REF = { ctop: "RBOG", cbot: "RGOB", etop: "BOGR", ebot: "RGOB" };
    var PART_INFO = {
        cmix: { title: "Köşeler: üst/alt dağılımı", how: "Her üst renkli köşenin önündeki alt renkli köşeleri topla" },
        emix: { title: "Kenarlar: üst/alt dağılımı", how: "Her üst renkli kenarın önündeki alt renkli kenarları topla" },
        ctop: { title: "Üst renkli köşelerin sırası", how: "Çözülmüş sıraya göre ters duran çiftleri say" },
        cbot: { title: "Alt renkli köşelerin sırası", how: "Çözülmüş sıraya göre ters duran çiftleri say" },
        etop: { title: "Üst renkli kenarların sırası", how: "Çözülmüş sıraya göre ters duran çiftleri say" },
        ebot: { title: "Alt renkli kenarların sırası", how: "Çözülmüş sıraya göre ters duran çiftleri say" }
    };

    var posT = 0, posB = 0, colors = PRESETS[0], shapeSet = null, phaseSets = null, timer = null, bfsTimer = null, lastState = null;
    try {
        var savedC = localStorage.getItem("csp-colors");
        PRESETS.forEach(function (p) { if (p.id === savedC) colors = p; });
        posT = parseInt(localStorage.getItem("csp-pos-t"), 10) || 0;
        posB = parseInt(localStorage.getItem("csp-pos-b"), 10) || 0;
    } catch (e) {}

    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function pill(odd) { return '<span class="pill ' + (odd ? "odd" : "even") + '">' + (odd ? "TEK" : "ÇİFT") + "</span>"; }
    function recolor(svg) {
        return svg.replace(/fill="#f8c81c"/g, "fill=\"@T\"").replace(/fill="#ffffff"/g, "fill=\"@B\"")
            .replace(/@T/g, colors.t).replace(/@B/g, colors.b);
    }
    function faceColor(f) { return f === "Y" ? colors.t : colors.b; }
    /* Renk körlüğü paleti (common.js) inline style ile boyanan kutulara da uygulansın */
    function cv(hex) { return typeof raCvdColor === "function" ? raCvdColor(hex) : hex; }

    /* Diyagram: pieces verilirse yalnız onlar renkli, diğerleri gri; numara = okuma sırası */
    function P(cx, cy, bottom, deg, r) {
        var a = (deg - 15) * Math.PI / 180, s = bottom ? -1 : 1;
        return [cx - Math.sin(a) * r, cy + s * Math.cos(a) * r];
    }
    function diagram(st, pieces, size, mt, mb) {
        if (mt === undefined) { mt = posT; mb = posB; }
        var keep = null;
        if (pieces) {
            keep = {};
            pieces.forEach(function (p) {
                var base = p.layer === "t" ? 0 : 12;
                for (var w = 0; w < p.width; w++) keep[base + (p.slot + w) % 12] = 1;
            });
        }
        var pat = "";
        for (var i = 0; i < 24; i++) pat += keep && !keep[i] ? st[i][0] + "XX" : st[i];
        var svg = recolor(sq1Svg(pat, size, { horizontal: true })), extra = [];
        // sayma noktası işaretleri
        [[50, false, 15 + 30 * mt], [150, true, 15 - 30 * mb]].forEach(function (m) {
            var e = P(m[0], 50, m[1], m[2], 47);
            extra.push('<line x1="' + m[0] + '" y1="50" x2="' + e[0].toFixed(2) + '" y2="' + e[1].toFixed(2) + '" stroke="#a855f7" stroke-width="2.6" stroke-linecap="round"/>' +
                '<circle cx="' + e[0].toFixed(2) + '" cy="' + e[1].toFixed(2) + '" r="3.2" fill="#a855f7" stroke="#fff" stroke-width="1"/>');
        });
        if (pieces) {
            pieces.forEach(function (p, n) {
                var bottom = p.layer === "b", cx = bottom ? 150 : 50;
                var deg = bottom ? 15 - 30 * p.slot - 15 * p.width : 15 + 30 * p.slot + 15 * p.width;
                var q = P(cx, 50, bottom, deg, p.width === 2 ? 25 : 23);
                extra.push('<text x="' + q[0].toFixed(2) + '" y="' + (q[1] + 3.3).toFixed(2) + '" text-anchor="middle" font-family="Inter,sans-serif" font-size="9.5" font-weight="900" fill="#fff" stroke="#1b1d23" stroke-width="2.4" paint-order="stroke">' + (n + 1) + "</text>");
            });
        }
        return svg.replace("</svg>", extra.join("") + "</svg>");
    }

    function chips(pieces, mode) {
        return pieces.map(function (p, n) {
            var bg = mode === "face" ? faceColor(p.face) : SIDE[p.side];
            var fg = (mode === "face" && bg === "#1b1d23") || mode !== "face" ? "#fff" : "#1b1d23";
            return '<span class="chip" style="background:' + cv(bg) + ';color:' + fg + '">' + (n + 1) + "</span>";
        }).join("");
    }

    function renderPresets() {
        $("presets").innerHTML = PRESETS.map(function (p) {
            return '<button type="button" class="preset' + (p === colors ? " active" : "") + '" data-p="' + p.id + '">' +
                '<span class="sw" style="background:' + cv(p.t) + '"></span><span class="sw" style="background:' + cv(p.b) + '"></span>' + esc(p.name) + "</button>";
        }).join("");
    }

    function readState() {
        var txt = $("scr").value.trim(), moves;
        try { moves = CSP.parse(txt); } catch (e) {
            return { error: "Anlaşılamayan karakter: “" + e.bad + "”. Biçim: (1,-1) / (0,-3) / …" };
        }
        var r = CSP.apply(CSP.solved(), moves);
        if (r.error) {
            var n = 0; for (var i = 0; i <= r.index; i++) if (moves[i] === "/") n++;
            return { error: n + ". “/” hamlesi yapılamıyor: bir köşe kesiğin üstünde kalıyor. Karıştırmayı kontrol et." };
        }
        return { state: r.state, empty: !txt };
    }

    function render() {
        var rs = readState();
        $("scrErr").textContent = rs.error || "";
        if ($("posT")) { $("posT").textContent = posT * 30 + "°"; $("posB").textContent = posB * 30 + "°"; }
        if (rs.error) return;
        var st = rs.state;
        lastState = st;
        var emb = /[?&]embed=1/.test(location.search) ? "embed=1" : "";
        try { history.replaceState(null, "", rs.empty ? location.pathname + (emb ? "?" + emb : "") : "?" + (emb ? emb + "&" : "") + "scr=" + encodeURIComponent($("scr").value.trim())); } catch (e) {}

        if (!$("traceBox")) { renderCpp(st); return; }
        var tr = CSP.trace(st, posT, posB);
        $("traceTitle").textContent = "CSP İzi: " + tr.odds;
        $("tracePill").className = "pill " + (tr.odd ? "odd" : "even");
        $("tracePill").textContent = tr.odd ? "TEK" : "ÇİFT";
        $("scrDiagram").innerHTML = diagram(st, null, 150);

        $("parts").innerHTML = tr.parts.map(function (x) {
            var info = PART_INFO[x.key], mix = /mix$/.test(x.key), part = x.part;
            var ref = "";
            if (!mix) ref = '<div class="ref">Çözülmüş sıra: ' + REF[x.key].split("").map(function (c) { return '<span class="chip" style="background:' + cv(SIDE[c]) + '"></span>'; }).join("") + "</div>";
            return '<div class="part"><h3>' + esc(info.title) + pill(part.odd) + "</h3>" +
                '<div class="dia" dir="ltr">' + diagram(st, part.pieces, 100) + "</div>" +
                '<div class="chips" dir="ltr">' + chips(part.pieces, mix ? "face" : "side") + "</div>" + ref +
                '<div class="how">' + esc(info.how) + ": <b>" + part.count + "</b></div></div>";
        }).join("");

        renderSite(st, tr);
        if ($("cppOut")) renderCpp(st);
        $("bfsOut").innerHTML = "Hesaplanıyor…";
        clearTimeout(bfsTimer);
        bfsTimer = setTimeout(function () { renderBfs(st); }, 30);
    }

    function verdict(par) {
        return par ? '<span class="pill odd">PARİTE GELİR</span>' : '<span class="pill even">PARİTE GELMEZ</span>';
    }
    function renderSite(st, tr) {
        var out = $("siteOut");
        if (CSP.isCube(st)) {
            out.innerHTML = '<div class="verdict">Karıştırma zaten küp şeklinde. ' + verdict(CSP.cubeParity(st)) + "</div>";
            return;
        }
        if (!shapeSet) { out.textContent = "Algoritma listesi yükleniyor…"; return; }
        var m = CSP.matchSiteAlgs(st, shapeSet);
        if (!m.length) { out.textContent = "Bu şekil sitedeki cubeshape listesinde bulunamadı; aşağıdaki çözümleri kullan."; return; }
        var a = m[0], html =
            '<div class="muted">Şekil: <a href="/icerikler/algoritmalar/square1#shape"><b>' + esc(a.name) + "</b></a>" +
                (a.u || a.d ? " · önce (" + a.u + "," + a.d + ") ile hizala, sonra sitedeki algoritma (birleştirilmiş hali aşağıda)" : "") + "</div>" +
            '<div class="algline" dir="ltr">' + esc(CSP.format(a.full)) + "</div>" +
            '<div class="verdict">Bu hizayla uygularsan: ' + verdict(a.parity) + "</div>";
        var rule = (tr.odd ? 1 : 0) ^ a.parity;
        html += '<p class="muted">Kural (bu şekil, bu hiza ve bu sayma noktası): iz <b>ÇİFT</b> → parite ' + (rule ? "<b>gelir</b>" : "<b>gelmez</b>") +
            ", iz <b>TEK</b> → parite " + (rule ? "<b>gelmez</b>" : "<b>gelir</b>") + ".</p>";
        if (a.parity) {
            var alt = m.filter(function (x) { return !x.parity; })[0];
            if (alt) html += '<div class="verdict" style="margin-top:10px">Bunun yerine şu hizayla yap: ' + verdict(0) + "</div>" +
                '<div class="algline" dir="ltr">' + esc(CSP.format(alt.full)) + "</div>";
            else html += '<p class="muted">Bu algoritmanın hiçbir hizası pariteyi önlemiyor: aşağıdaki paritesiz çözümü kullan ya da sonda parite algoritmasını yap.</p>';
        }
        out.innerHTML = html;
    }


    /* ---------- CPP: sitedeki cubeshape + CO + EO ile CP adımına gel, orada pariteyi izle ---------- */
    function stepLine(label, r) {
        if (r.skip) return '<div class="step"><b>' + label + ":</b> zaten tamam (atla)</div>";
        return '<div class="step"><b>' + label + ":</b> " + esc(r.name) + '<div class="algline" dir="ltr">' + esc(CSP.format(r.full) || "—") + "</div></div>";
    }
    function renderCpp(st) {
        var out = $("cppOut");
        if (!phaseSets) { out.textContent = "Algoritma listesi yükleniyor…"; return; }
        var html = "", cur = st;
        if (!CSP.isCube(cur)) {
            var m = CSP.matchSiteAlgs(cur, phaseSets.shape);
            if (!m.length) { out.textContent = "Bu şekil sitedeki cubeshape listesinde bulunamadı."; return; }
            html += stepLine("Cubeshape", { name: m[0].name, full: m[0].full });
            cur = CSP.apply(cur, m[0].full).state;
        } else html += stepLine("Cubeshape", { skip: true });
        var labels = { co: "CO (köşe yönü)", eo: "EO (kenar yönü)" };
        for (var i = 0; i < 2; i++) {
            var id = ["co", "eo"][i], r = CSP.solvePhase(cur, phaseSets[id], id);
            if (!r) { out.innerHTML = html + '<p class="muted">' + labels[id] + " için eşleşen algoritma bulunamadı.</p>"; return; }
            html += stepLine(labels[id], r);
            cur = r.state;
        }
        var al = CSP.align(cur), tr = CSP.trace(al, 0, 0), cp = CSP.solvePhase(cur, phaseSets.cp, "cp");
        var P = {}; tr.parts.forEach(function (x) { P[x.key] = x.part; });
        function refChips(k) { return REF[k].split("").map(function (c) { return '<span class="chip" style="background:' + cv(SIDE[c]) + '"></span>'; }).join(""); }
        function layer(title, cKey, eKey) {
            var c = P[cKey], e = P[eKey], total = c.count + e.count, odd = total % 2 === 1;
            var pcs = c.pieces.concat(e.pieces);
            return { odd: odd, html: '<div class="part"><h3>' + title + '<span class="pill ' + (odd ? "odd" : "even") + '">' + (odd ? "OLMAYAN PLL" : "OLASI PLL") + "</span></h3>" +
                '<div class="dia" dir="ltr">' + diagram(al, pcs, 100, 0, 0) + "</div>" +
                '<div class="how"><b>Köşeler</b> (1–4):</div><div class="chips" dir="ltr">' + chips(c.pieces, "side") + '</div><div class="ref">Çözülmüş sıra: ' + refChips(cKey) + "</div>" +
                '<div class="how">Ters duran çift: <b>' + c.count + "</b></div>" +
                '<div class="how" style="margin-top:8px"><b>Kenarlar</b> (5–8):</div><div class="chips" dir="ltr">' + chips(e.pieces, "side").replace(/>(\d)</g, function (m, n) { return ">" + (+n + 4) + "<"; }) + '</div><div class="ref">Çözülmüş sıra: ' + refChips(eKey) + "</div>" +
                '<div class="how">Ters duran çift: <b>' + e.count + "</b></div>" +
                '<div class="how" style="margin-top:8px">Toplam ' + c.count + " + " + e.count + " = <b>" + total + "</b> → " + (odd ? "tek → katman 3x3'te olmayan bir PLL" : "çift → katman 3x3'te olası bir PLL") + "</div></div>" };
        }
        var top = layer("Üst katman", "ctop", "etop"), bot = layer("Alt katman", "cbot", "ebot");
        html += '<div class="result-head" style="margin-top:14px"><h2>CPP: üst ' + (top.odd ? "olmayan" : "olası") + " · alt " + (bot.odd ? "olmayan" : "olası") + "</h2>" + verdict(top.odd !== bot.odd ? 1 : 0) + "</div>";
        /* 4 durum tablosu: bu karıştırmanın durumu vurgulu */
        var par = top.odd !== bot.odd;
        html += '<div class="cpp-grid" role="list">' + [[0, 0], [1, 1], [0, 1], [1, 0]].map(function (c) {
            var on = (top.odd ? 1 : 0) === c[0] && (bot.odd ? 1 : 0) === c[1], p = c[0] !== c[1];
            return '<div role="listitem" class="cpp-cell ' + (p ? "bad" : "ok") + (on ? " on" : "") + '">' +
                (on ? '<span class="cpp-here">senin durumun</span>' : "") +
                "<b>Üst " + (c[0] ? "✗" : "✓") + " · Alt " + (c[1] ? "✗" : "✓") + "</b><small>" + (p ? "parite var" : "parite yok") + "</small></div>";
        }).join("") + "</div>";
        html += '<p class="muted" style="margin-top:6px">✓ = katman 3x3\'te <b>olası</b> bir PLL (çift), ✗ = <b>olmayan</b> PLL (tek). İkisi aynıysa parite yok, farklıysa var.</p>';
        /* akış: bu karıştırmanın yolu vurgulu */
        html += '<div class="cpp-flow">' +
            '<div class="cpp-step on"><i>1</i><b>İki katmana bak</b><small>köşe + kenar dizilimi</small></div><span class="cpp-arr">→</span>' +
            '<div class="cpp-fork">' +
              '<div class="cpp-step bad' + (par ? " on" : "") + '"><i>2</i><b>Parite var</b><small>pariteli (tek) CP algoritması</small></div>' +
              '<div class="cpp-step ok' + (!par ? " on" : "") + '"><i>2</i><b>Parite yok</b><small>normal CP algoritması</small></div>' +
            '</div><span class="cpp-arr">→</span>' +
            '<div class="cpp-step on"><i>3</i><b>EP\'ye geç</b><small>paritesiz kenar dizme</small></div>' +
        "</div>";
        html += '<p class="muted" style="margin-top:12px">Katmanlar çözülmüş hizaya çevrildi; numaralar mor çizgiden başlayan okuma sırası.</p>';
        html += '<div class="parts">' + top.html + bot.html + "</div>";
        if (cp) html += '<p class="muted" style="margin-top:12px">CP durumu: <b>' + (cp.skip ? "köşeler zaten dizili" : esc(cp.name)) + "</b></p>";
        html += tr.odd
            ? '<div class="verdict">' + verdict(1) + ' CP\'yi <b>tek (pariteli) CP algoritmasıyla</b> yap; böylece parite köşeleri dizerken yok olur.</div>' +
              '<p class="muted">Sitedeki CP algoritmaları pariteyi değiştirmez: onları kullanırsan EP adımında <a href="/icerikler/algoritmalar/square1#ep">parite algoritması</a> gerekir.</p>'
            : '<div class="verdict">' + verdict(0) + " Normal (çift) CP algoritmasını kullan.</div>";
        out.innerHTML = html;
    }

    function slices(path) { return path.filter(function (m) { return m === "/"; }).length; }
    function renderBfs(st) {
        if (st !== lastState) return;
        var even = CSP.shortestCubeshape(st, 0, 9), odd = CSP.shortestCubeshape(st, 1, 9), html = "";
        function row(label, path, par) {
            if (!path) return '<p class="muted">' + label + ": 9 slice içinde bulunamadı.</p>";
            if (!path.length) return '<div class="verdict">' + label + ": zaten küp şeklinde " + verdict(par) + "</div>";
            return '<div class="verdict">' + label + " · " + slices(path) + " slice " + verdict(par) + "</div>" +
                '<div class="algline" dir="ltr">' + esc(CSP.format(path)) + "</div>";
        }
        html += row("Paritesiz en kısa", even, 0);
        html += row("Pariteli en kısa", odd, 1);
        html += '<p class="muted">Bilgisayarın bulduğu en kısa yollardır; ezberlenen algoritmalardan farklı olabilir.</p>';
        $("bfsOut").innerHTML = html;
    }

    function schedule() { clearTimeout(timer); timer = setTimeout(render, 220); }

    $("scr").addEventListener("input", schedule);
    $("btnRandom").addEventListener("click", function () { $("scr").value = CSP.randomScramble(12); render(); });
    $("btnClear").addEventListener("click", function () { $("scr").value = ""; render(); });
    document.querySelectorAll("[data-pos]").forEach(function (b) {
        b.addEventListener("click", function () {
            var d = parseInt(b.getAttribute("data-d"), 10);
            if (b.getAttribute("data-pos") === "t") posT = (posT + d + 12) % 12; else posB = (posB + d + 12) % 12;
            try { localStorage.setItem("csp-pos-t", posT); localStorage.setItem("csp-pos-b", posB); } catch (e) {}
            render();
        });
    });
    $("presets").addEventListener("click", function (e) {
        var b = e.target.closest(".preset"); if (!b) return;
        PRESETS.forEach(function (p) { if (p.id === b.getAttribute("data-p")) colors = p; });
        try { localStorage.setItem("csp-colors", colors.id); } catch (e2) {}
        renderPresets(); render();
    });

    var q = new URLSearchParams(location.search).get("scr");
    if (q) $("scr").value = q;
    renderPresets();
    render();

    fetch("/icerikler/algoritmalar/square1.json?v=20261203a")
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (d) { shapeSet = d.sets.filter(function (s) { return s.id === "shape"; })[0];
            phaseSets = {}; d.sets.forEach(function (s) { phaseSets[s.id] = s; }); render(); })
        .catch(function () { var o = $("siteOut") || $("cppOut"); if (o) o.textContent = "Square-1 algoritma listesi yüklenemedi."; });
})();
