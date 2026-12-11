/* ============================================================
   SQUARE-1 PARİTE İZİ ANTRENMANI (antrenör sayfası, ?tool=parity)
   CSP: rastgele karıştırma gösterilir; izin çift mi tek mi olduğunu söylersin.
   CPP: karıştırma sitedeki cubeshape + CO + EO ile CP adımına getirilir;
        parite var mı yok mu söylersin (iki katman da olası/olmayan PLL → yok).
   Hesaplar /js/csp.js ile; diyagram sq1Svg.js ile. İstatistik localStorage.
   ============================================================ */
(function () {
    "use strict";
    var $ = function (id) { return document.getElementById(id); };
    var KEY = "parity-trainer-v1", MODE_KEY = "parity-trainer-mode-v1";
    var mode = "csp", phaseSets = null, cur = null, answered = false, loading = null;
    var PART_NAMES = {
        cmix: "Köşeler üst/alt", emix: "Kenarlar üst/alt", ctop: "Üst köşe sırası",
        cbot: "Alt köşe sırası", etop: "Üst kenar sırası", ebot: "Alt kenar sırası"
    };
    try { if (localStorage.getItem(MODE_KEY) === "cpp") mode = "cpp"; } catch (e) {}

    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function loadStats() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
    function stats() { var a = loadStats(); return a[mode] || { n: 0, ok: 0, streak: 0, best: 0 }; }
    function saveStats(s) { var a = loadStats(); a[mode] = s; try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} }

    function ensureData() {
        if (phaseSets) return Promise.resolve();
        if (loading) return loading;
        loading = fetch("/icerikler/algoritmalar/square1.json?v=20261203a").then(function (r) {
            if (!r.ok) throw new Error("HTTP " + r.status);
            return r.json();
        }).then(function (d) { phaseSets = {}; d.sets.forEach(function (s) { phaseSets[s.id] = s; }); });
        return loading;
    }

    /* sayma noktası işareti (mor çizgi): üst ve alt katman 0. yuvadan okunur */
    function diagram(st) {
        var svg = sq1Svg(st.join(""), 150, { horizontal: true });
        function P(cx, bottom, deg, r) { var a = (deg - 15) * Math.PI / 180, s = bottom ? -1 : 1; return [cx - Math.sin(a) * r, 50 + s * Math.cos(a) * r]; }
        var extra = [[50, false, 15], [150, true, 15]].map(function (m) {
            var e = P(m[0], m[1], m[2], 47);
            return '<line x1="' + m[0] + '" y1="50" x2="' + e[0].toFixed(2) + '" y2="' + e[1].toFixed(2) + '" stroke="#a855f7" stroke-width="2.6" stroke-linecap="round"/>' +
                '<circle cx="' + e[0].toFixed(2) + '" cy="' + e[1].toFixed(2) + '" r="3.2" fill="#a855f7" stroke="#fff" stroke-width="1"/>';
        }).join("");
        return svg.replace("</svg>", extra + "</svg>");
    }

    function makeCsp() {
        for (var i = 0; i < 40; i++) {
            var scr = CSP.randomScramble(12), st = CSP.apply(CSP.solved(), CSP.parse(scr)).state;
            if (CSP.isCube(st)) continue;
            var m = CSP.matchSiteAlgs(st, phaseSets.shape);
            if (!m.length) continue;
            var tr = CSP.trace(st, 0, 0);
            return { mode: "csp", scr: scr, show: st, answer: tr.odd ? 1 : 0, tr: tr, site: m[0] };
        }
        return null;
    }
    function makeCpp() {
        for (var i = 0; i < 40; i++) {
            var scr = CSP.randomScramble(12), st = CSP.apply(CSP.solved(), CSP.parse(scr)).state;
            if (!CSP.isCube(st)) {
                var m = CSP.matchSiteAlgs(st, phaseSets.shape);
                if (!m.length) continue;
                st = CSP.apply(st, m[0].full).state;
            }
            var ok = true;
            ["co", "eo"].forEach(function (id) { if (!ok) return; var r = CSP.solvePhase(st, phaseSets[id], id); if (!r) ok = false; else st = r.state; });
            if (!ok) continue;
            var al = CSP.align(st), tr = CSP.trace(al, 0, 0), P = {};
            tr.parts.forEach(function (x) { P[x.key] = x.part; });
            var top = (P.ctop.count + P.etop.count) % 2, bot = (P.cbot.count + P.ebot.count) % 2;
            return { mode: "cpp", scr: scr, show: al, answer: top !== bot ? 1 : 0, top: top, bot: bot, P: P };
        }
        return null;
    }

    function paintModes() {
        Array.prototype.forEach.call(document.querySelectorAll("#ptModes .rc-mode"), function (b) {
            var on = b.getAttribute("data-mode") === mode;
            b.classList.toggle("active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        $("ptQ").textContent = mode === "csp"
            ? "Mor çizgiden başlayarak oku: CSP izi çift mi, tek mi?"
            : "CO ve EO bitti, sıra CP'de. Parite var mı? (Her katman olası mı olmayan PLL mi?)";
        $("ptAnswers").innerHTML = mode === "csp"
            ? '<button type="button" class="pt-ans" data-a="0">ÇİFT</button><button type="button" class="pt-ans" data-a="1">TEK</button>'
            : '<button type="button" class="pt-ans" data-a="0">Parite yok</button><button type="button" class="pt-ans" data-a="1">Parite var</button>';
    }
    function paintStats() {
        var s = stats();
        $("ptAcc").textContent = s.n ? "%" + Math.round(s.ok / s.n * 100) : "-";
        $("ptStreak").textContent = s.streak || 0;
        $("ptBest").textContent = s.best || 0;
        $("ptCount").textContent = s.n || 0;
    }

    function next() {
        answered = false;
        $("ptReveal").hidden = true;
        $("ptFeedback").textContent = "";
        $("ptFeedback").className = "rc-feedback";
        Array.prototype.forEach.call(document.querySelectorAll(".pt-ans"), function (b) { b.disabled = false; b.classList.remove("good", "bad"); });
        cur = mode === "csp" ? makeCsp() : makeCpp();
        if (!cur) { $("ptFeedback").textContent = "Karıştırma üretilemedi, tekrar dene."; return; }
        $("ptCube").innerHTML = diagram(cur.show);
        $("ptScr").textContent = mode === "csp" ? cur.scr : "Başlangıç karıştırması (cubeshape, CO, EO uygulandı): " + cur.scr;
    }

    function answer(a) {
        if (answered || !cur) return;
        answered = true;
        var right = a === cur.answer, s = stats();
        s.n++; if (right) { s.ok++; s.streak++; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
        saveStats(s); paintStats();
        Array.prototype.forEach.call(document.querySelectorAll(".pt-ans"), function (b) {
            var v = +b.getAttribute("data-a");
            b.disabled = true;
            if (v === cur.answer) b.classList.add("good"); else if (v === a) b.classList.add("bad");
        });
        $("ptFeedback").textContent = right ? "✓ Doğru" : "✗ Yanlış";
        $("ptFeedback").className = "rc-feedback " + (right ? "ok" : "bad");
        var html = "";
        if (cur.mode === "csp") {
            html += '<div class="pt-parts">' + cur.tr.parts.map(function (x) {
                return '<span class="' + (x.part.odd ? "odd" : "even") + '">' + PART_NAMES[x.key] + ": <b>" + x.part.count + "</b></span>";
            }).join("") + "</div>";
            html += "<p>" + cur.tr.odds + " sayım tek → iz <b>" + (cur.tr.odd ? "TEK" : "ÇİFT") + "</b>. Sitedeki <b>" + esc(cur.site.name) +
                "</b> cubeshape algoritmasıyla parite <b>" + (cur.site.parity ? "gelir" : "gelmez") + "</b>.</p>";
        } else {
            var P = cur.P;
            html += '<div class="pt-parts">' +
                '<span class="' + (cur.top ? "odd" : "even") + '">Üst: köşe ' + P.ctop.count + " + kenar " + P.etop.count + " → <b>" + (cur.top ? "olmayan" : "olası") + " PLL</b></span>" +
                '<span class="' + (cur.bot ? "odd" : "even") + '">Alt: köşe ' + P.cbot.count + " + kenar " + P.ebot.count + " → <b>" + (cur.bot ? "olmayan" : "olası") + " PLL</b></span></div>";
            html += "<p>" + (cur.answer ? "Katmanlar farklı → <b>parite var</b>: CP'yi pariteli algoritmayla yap." : "Katmanlar aynı → <b>parite yok</b>: normal CP algoritması.") + "</p>";
        }
        html += '<p><a href="/icerikler/algoritmalar/antrenor?arac=' + cur.mode + "&scr=" + encodeURIComponent(cur.scr) + '" data-arac="' + cur.mode + '" data-scr="' + esc(cur.scr) + '">Bu karıştırmayı izleyicide incele →</a></p>';
        $("ptRevealBody").innerHTML = html;
        $("ptReveal").hidden = false;
    }

    function start(m) {
        if (m === "csp" || m === "cpp") { mode = m; cur = null; }
        var t = $("ptTitle"); if (t) t.textContent = mode === "csp" ? "CSP İzi" : "CPP İzi";
        paintModes(); paintStats();
        $("ptCube").innerHTML = '<div class="pt-wait">Yükleniyor…</div>';
        ensureData().then(next).catch(function () { $("ptFeedback").textContent = "Square-1 verisi yüklenemedi."; });
    }

    document.addEventListener("DOMContentLoaded", function () {});
    function bind() {
        if (!$("toolParity")) return;
        $("ptModes").addEventListener("click", function (e) {
            var b = e.target.closest(".rc-mode"); if (!b) return;
            mode = b.getAttribute("data-mode");
            try { localStorage.setItem(MODE_KEY, mode); } catch (e2) {}
            paintModes(); paintStats(); if (phaseSets) next();
        });
        $("ptAnswers").addEventListener("click", function (e) { var b = e.target.closest(".pt-ans"); if (b) answer(+b.getAttribute("data-a")); });
        $("ptNext").addEventListener("click", next);
        $("ptReset").addEventListener("click", function () {
            window.RADialog.confirm("Bu modun istatistikleri sıfırlansın mı?", { ok: "Sıfırla", danger: true }).then(function (y) {
                if (y) { saveStats({ n: 0, ok: 0, streak: 0, best: 0 }); paintStats(); }
            });
        });
        document.addEventListener("keydown", function (e) {
            if ($("toolParity").hidden || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || "")) return;
            if (!answered && (e.key === "1" || e.key === "2")) { answer(e.key === "1" ? 0 : 1); e.preventDefault(); }
            else if (answered && (e.key === "Enter" || e.key === " ")) { next(); e.preventDefault(); }
        });
    }
    bind();
    window.ParityTrainer = { start: start };
})();
