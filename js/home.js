/* =========================================================
   ANA SAYFA (home.js)
   - Giriş yapan kişiye üstte kişisel özet
   - Site istatistikleri (sayaç animasyonu; üye sayısı admin panelinin config/site'a yazdığı değerden)
========================================================= */
(function () {
    function $(id) { return document.getElementById(id); }
    function lang() { try { return localStorage.getItem("site-lang") || "tr"; } catch (e) { return "tr"; } }
    function T(k, fb) { var p = (window.SITE_I18N && SITE_I18N.pages.index) || {}; return (p[lang()] && p[lang()][k]) || (p.tr && p.tr[k]) || fb || k; }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function json(k) { try { return JSON.parse(ls(k) || "null"); } catch (e) { return null; } }
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- kişisel özet (giriş yapan) ---------- */
    function knownCount() {
        var n = 0;
        try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf("algo-progress-") === 0) { var o = json(k) || {}; for (var c in o) if (o[c] === "known") n++; } } } catch (e) {}
        return n;
    }
    function trainerSolves() {
        var tr = json("trainer-stats-v1") || {}, n = 0;
        for (var s in tr) { var cs = tr[s]; if (cs && typeof cs === "object") for (var c in cs) { var v = cs[c] && cs[c].n; if (typeof v === "number") n += v; } }
        return n;
    }
    function dailyDone() {
        var d = new Date(), pad = function (x) { return (x < 10 ? "0" : "") + x; }, t = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
        var r = json("daily-results-v1") || {};
        return Object.keys(r).some(function (k) { return k.split(":")[0] === t; });
    }
    /* Günlük seri: 🔥 kutucuğu + bugün henüz çözülmediyse küçük hatırlatma */
    function streak() { return window.raStreak ? raStreak.info() : null; }
    function streakChip(cls) {
        var s = streak(); if (!s) return "";
        return '<a class="' + cls + ' ra-streak' + (s.today ? " on" : "") + '" href="/icerikler/algoritmalar/antrenor" title="' + esc(T("meBest", "En uzun seri") + ": " + s.best) + '"><b>' + (s.cur ? "🔥 " : "") + s.cur + '</b><span>' + esc(T("meStreak", "günlük seri")) + '</span></a>';
    }
    function streakHint(cls) {
        var s = streak(); if (!s || s.today) return "";
        var msg = s.cur ? T("meStreakKeep", "Bugün bir çözüm yap, serin bozulmasın!") : T("meStreakStart", "Bugün bir çözüm yap, serin başlasın!");
        return '<a class="' + cls + '" href="/icerikler/algoritmalar/antrenor">⏱️ ' + esc(msg) + ' <span aria-hidden="true">→</span></a>';
    }
    window.addEventListener("ra-streak", function () { try { renderMe(); } catch (e) {} });
    /* "Kaldığın yerden devam et": yalnızca algoritma sayfaları (/icerikler/algoritmalar/<set>) */
    function contCard(last) {
        if (!last || !last.p || !/^\/icerikler\/algoritmalar\/[^\/]+$/.test(last.p) || /\/antrenor$/.test(last.p)) return "";
        var slug = last.p.split("/").pop(), known = 0;
        try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && (k === "algo-progress-" + slug || k.indexOf("algo-progress-" + slug + "-") === 0)) { var o = json(k) || {}; for (var c in o) if (o[c] === "known") known++; } } } catch (e) {}
        return '<a class="h-me-cont" href="' + esc(last.p) + '">' +
            '<span class="hc-ic" aria-hidden="true">🧩</span>' +
            '<span class="hc-tx"><small>' + esc(T("meContinue", "Kaldığın yerden devam et")) + '</small><b>' + esc(last.t || slug) + '</b>' +
            (known ? '<i>✓ ' + known + ' ' + esc(T("meKnown", "bildiğin algoritma")) + '</i>' : "") + '</span>' +
            '<span class="hc-go" aria-hidden="true">→</span></a>';
    }
    function renderMe() {
        var box = $("hMe"); if (!box) return;
        var u = window.Account && Account.user && Account.user();
        if (!u) { box.hidden = true; renderV2(null); return; }
        var prof = json("ra-profile-v1") || {}, name = (prof.name || u.displayName || (u.email || "").split("@")[0] || "").split(" ")[0];
        var last = json("ra-last-page"), dd = dailyDone();
        box.innerHTML = '<div class="h-me-hi">👋 ' + esc(T("meHi", "Tekrar hoş geldin") + (name ? ", " + name : "")) + '!</div>' +
            '<div class="h-me-row">' +
            '<a class="h-chip" href="/icerikler/algoritmalar"><b>' + knownCount() + '</b><span>' + esc(T("meKnown", "bildiğin algoritma")) + '</span></a>' +
            '<a class="h-chip" href="/icerikler/algoritmalar/antrenor"><b>' + trainerSolves() + '</b><span>' + esc(T("meSolves", "antrenör çözümü")) + '</span></a>' +
            streakChip("h-chip") +
            '</div>' + streakHint("h-me-hint") +
            contCard(last);
        box.hidden = false;
        renderV2({ name: name, last: last });
    }

    /* ---------- yeni tasarım önizlemesi (html.ra-v2) ---------- */
    var V2_CUBE = '<svg viewBox="-85 -95 170 185" aria-hidden="true"><g stroke="#16151A" stroke-width="4" stroke-linejoin="round"><polygon points="0,-90 77.9,-45 77.9,45 0,90 -77.9,45 -77.9,-45" fill="#16151A" stroke="#16151A" stroke-width="8" stroke-linejoin="round"/><polygon points="0,-88.5 23.4,-75 0,-61.5 -23.4,-75" fill="#FFD43B"/><polygon points="-76.6,-42.8 -53.3,-29.3 -53.3,-2.3 -76.6,-15.8" fill="#17B26A"/><polygon points="1.3,0.8 24.7,-12.8 24.7,14.3 1.3,27.8" fill="#FF7A1A"/><polygon points="26,-73.5 49.4,-60 26,-46.5 2.6,-60" fill="#FFD43B"/><polygon points="-50.7,-27.8 -27.3,-14.3 -27.3,12.8 -50.7,-0.8" fill="#17B26A"/><polygon points="27.3,-14.3 50.7,-27.8 50.7,-0.8 27.3,12.8" fill="#FF7A1A"/><polygon points="52,-58.5 75.3,-45 52,-31.5 28.6,-45" fill="#FFD43B"/><polygon points="-24.7,-12.8 -1.3,0.8 -1.3,27.8 -24.7,14.3" fill="#17B26A"/><polygon points="53.3,-29.3 76.6,-42.8 76.6,-15.8 53.3,-2.3" fill="#FF7A1A"/><polygon points="-26,-73.5 -2.6,-60 -26,-46.5 -49.4,-60" fill="#FFD43B"/><polygon points="-76.6,-12.8 -53.3,0.8 -53.3,27.8 -76.6,14.3" fill="#17B26A"/><polygon points="1.3,30.8 24.7,17.3 24.7,44.3 1.3,57.8" fill="#FF7A1A"/><polygon points="0,-58.5 23.4,-45 0,-31.5 -23.4,-45" fill="#FFD43B"/><polygon points="-50.7,2.3 -27.3,15.8 -27.3,42.8 -50.7,29.3" fill="#17B26A"/><polygon points="27.3,15.8 50.7,2.3 50.7,29.3 27.3,42.8" fill="#FF7A1A"/><polygon points="26,-43.5 49.4,-30 26,-16.5 2.6,-30" fill="#FFD43B"/><polygon points="-24.7,17.3 -1.3,30.8 -1.3,57.8 -24.7,44.3" fill="#17B26A"/><polygon points="53.3,0.8 76.6,-12.8 76.6,14.3 53.3,27.8" fill="#FF7A1A"/><polygon points="-52,-58.5 -28.6,-45 -52,-31.5 -75.3,-45" fill="#FFD43B"/><polygon points="-76.6,17.3 -53.3,30.8 -53.3,57.8 -76.6,44.3" fill="#17B26A"/><polygon points="1.3,60.8 24.7,47.3 24.7,74.3 1.3,87.8" fill="#FF7A1A"/><polygon points="-26,-43.5 -2.6,-30 -26,-16.5 -49.4,-30" fill="#FFD43B"/><polygon points="-50.7,32.3 -27.3,45.8 -27.3,72.8 -50.7,59.3" fill="#17B26A"/><polygon points="27.3,45.8 50.7,32.3 50.7,59.3 27.3,72.8" fill="#FF7A1A"/><polygon points="0,-28.5 23.4,-15 0,-1.5 -23.4,-15" fill="#FFD43B"/><polygon points="-24.7,47.3 -1.3,60.8 -1.3,87.8 -24.7,74.3" fill="#17B26A"/><polygon points="53.3,30.8 76.6,17.3 76.6,44.3 53.3,57.8" fill="#FF7A1A"/></g></svg>';
    function renderV2(me) {
        if (!document.documentElement.classList.contains("ra-v2")) return;
        var top = $("v2Top"), box = $("v2Me"); if (!top || !box) return;
        if (!me) { top.hidden = true; box.hidden = true; return; }
        var h = new Date().getHours();
        $("v2Greet").textContent = h < 5 ? "İyi geceler" : h < 12 ? "Günaydın" : h < 18 ? "İyi günler" : "İyi akşamlar";
        $("v2Name").textContent = (me.name || "Küpçü") + " 👋";
        $("v2Av").textContent = (me.name || "K").charAt(0).toUpperCase();
        top.hidden = false;
        var last = me.last, cont = "";
        if (last && last.p && /^\/icerikler\/algoritmalar\/[^\/]+$/.test(last.p) && !/\/antrenor$/.test(last.p)) {
            var slug = last.p.split("/").pop(), known = 0;
            try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && (k === "algo-progress-" + slug || k.indexOf("algo-progress-" + slug + "-") === 0)) { var o = json(k) || {}; for (var c in o) if (o[c] === "known") known++; } } } catch (e) {}
            cont = '<a class="v2-cont" href="' + esc(last.p) + '"><span class="ic">' + V2_CUBE + '</span><span class="tx"><small>Kaldığın yerden devam et</small><b>' + esc(last.t || slug) + '</b></span>' +
                (known ? '<span class="go">✓ ' + known + '</span>' : '<span class="go">›</span>') + '</a>';
        } else {
            cont = '<a class="v2-cont" href="/icerikler/algoritmalar"><span class="ic">' + V2_CUBE + '</span><span class="tx"><small>Bugün ne çalışalım?</small><b>Algoritma setlerine göz at</b></span><span class="go">›</span></a>';
        }
        box.innerHTML = cont + '<div class="v2-chips">' +
            '<a class="v2-chip" href="/icerikler/algoritmalar"><b>' + knownCount() + '</b><span>bildiğin algoritma</span></a>' +
            '<a class="v2-chip" href="/icerikler/algoritmalar/antrenor"><b>' + trainerSolves() + '</b><span>antrenör çözümü</span></a>' + streakChip("v2-chip") + '</div>' + streakHint("v2-hint");
        box.hidden = false;
    }

    /* ---------- istatistikler ---------- */
    function countUp(el, to, suffix) {
        if (!el) return;
        if (reduce || !("IntersectionObserver" in window)) { el.textContent = to.toLocaleString("tr-TR") + (suffix || ""); return; }
        var io = new IntersectionObserver(function (es) {
            if (!es[0].isIntersecting) return; io.disconnect();
            var t0 = performance.now();
            (function step(now) {
                var k = Math.min(1, (now - t0) / 1400), e = 1 - Math.pow(1 - k, 3);
                el.textContent = Math.round(to * e).toLocaleString("tr-TR") + (suffix || "");
                if (k < 1) requestAnimationFrame(step);
            })(t0);
        });
        io.observe(el);
    }
    function stats() {
        countUp($("stAlg"), 1400, "+");
        countUp($("stCubes"), 8);
        // Kullanıcı sayısı = üyeler + hesapsız ziyaretçi cihazları. GitHub Actions saatte bir config/site'a yazar;
        // bakım kontrolünün önbelleğinden okunur (yoksa bir kez config okunur)
        function show(c) {
            var n = c ? (c.members || 0) + (c.visitors || 0) : 0; if (!n) return false;
            $("stMemWrap").hidden = false; $("stMemWrap").parentNode.classList.add("n3");
            countUp($("stMem"), n, "+"); return true;
        }
        var tries = 0;
        (function read() {
            var c = json("ra-cfg-cache");
            if (c && c.c && "visitors" in c.c) { show(c.c); return; }
            if (++tries < 4) { setTimeout(read, 1000); return; }
            if (window.Account && Account.getConfig) Account.getConfig().then(function (cf) {
                try { localStorage.setItem("ra-cfg-cache", JSON.stringify({ at: Date.now(), c: cf })); } catch (e) {}
                show(cf);
            });
        })();
    }

    function init() {
        if ($("stAlg")) stats(); renderMe();
        if (window.Account && Account.onChange) Account.onChange(function () { renderMe(); });
        document.addEventListener("account-synced", renderMe);
        document.addEventListener("site-lang-change", renderMe);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
