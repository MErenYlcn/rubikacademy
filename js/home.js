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
    var V2_CUBE = '<svg viewBox="-85 -95 170 185" aria-hidden="true"><defs><linearGradient id="csh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".35" stop-color="#fff" stop-opacity=".05"/><stop offset=".8" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient><radialGradient id="css" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><ellipse cx="0" cy="84" rx="70" ry="9" fill="url(#css)"/><polygon points="0,-90 77.9,-45 77.9,45 0,90 -77.9,45 -77.9,-45" fill="#141318" stroke="#141318" stroke-width="1" stroke-linejoin="round"/><path d="M2.9,-87.7L22,-76.7Q24.8,-75 22,-73.4L2.9,-62.3Q0,-60.7 -2.9,-62.3L-22,-73.4Q-24.8,-75 -22,-76.7L-2.9,-87.7Q0,-89.3 2.9,-87.7Z" fill="#ffd500"/><path d="M2.9,-87.7L22,-76.7Q24.8,-75 22,-73.4L2.9,-62.3Q0,-60.7 -2.9,-62.3L-22,-73.4Q-24.8,-75 -22,-76.7L-2.9,-87.7Q0,-89.3 2.9,-87.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M28.8,-72.7L48,-61.7Q50.8,-60 48,-58.4L28.8,-47.3Q26,-45.7 23.1,-47.3L4,-58.3Q1.1,-60 4,-61.6L23.1,-72.7Q26,-74.3 28.8,-72.7Z" fill="#1766f5"/><path d="M28.8,-72.7L48,-61.7Q50.8,-60 48,-58.4L28.8,-47.3Q26,-45.7 23.1,-47.3L4,-58.3Q1.1,-60 4,-61.6L23.1,-72.7Q26,-74.3 28.8,-72.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M54.8,-57.7L73.9,-46.6Q76.8,-45 73.9,-43.3L54.8,-32.3Q52,-30.7 49.1,-32.3L30,-43.4Q27.1,-45 30,-46.7L49.1,-57.7Q52,-59.3 54.8,-57.7Z" fill="#00ae4c"/><path d="M54.8,-57.7L73.9,-46.6Q76.8,-45 73.9,-43.3L54.8,-32.3Q52,-30.7 49.1,-32.3L30,-43.4Q27.1,-45 30,-46.7L49.1,-57.7Q52,-59.3 54.8,-57.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-23.1,-72.7L-4,-61.6Q-1.1,-60 -4,-58.3L-23.1,-47.3Q-26,-45.7 -28.8,-47.3L-48,-58.4Q-50.8,-60 -48,-61.7L-28.8,-72.7Q-26,-74.3 -23.1,-72.7Z" fill="#e8232a"/><path d="M-23.1,-72.7L-4,-61.6Q-1.1,-60 -4,-58.3L-23.1,-47.3Q-26,-45.7 -28.8,-47.3L-48,-58.4Q-50.8,-60 -48,-61.7L-28.8,-72.7Q-26,-74.3 -23.1,-72.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M2.9,-57.7L22,-46.7Q24.8,-45 22,-43.3L2.9,-32.3Q0,-30.7 -2.9,-32.3L-22,-43.3Q-24.8,-45 -22,-46.7L-2.9,-57.7Q0,-59.3 2.9,-57.7Z" fill="#ffd500"/><path d="M2.9,-57.7L22,-46.7Q24.8,-45 22,-43.3L2.9,-32.3Q0,-30.7 -2.9,-32.3L-22,-43.3Q-24.8,-45 -22,-46.7L-2.9,-57.7Q0,-59.3 2.9,-57.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M28.8,-42.7L48,-31.6Q50.8,-30 48,-28.3L28.8,-17.3Q26,-15.7 23.1,-17.3L4,-28.4Q1.1,-30 4,-31.7L23.1,-42.7Q26,-44.3 28.8,-42.7Z" fill="#ffd500"/><path d="M28.8,-42.7L48,-31.6Q50.8,-30 48,-28.3L28.8,-17.3Q26,-15.7 23.1,-17.3L4,-28.4Q1.1,-30 4,-31.7L23.1,-42.7Q26,-44.3 28.8,-42.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-49.1,-57.7L-30,-46.7Q-27.1,-45 -30,-43.4L-49.1,-32.3Q-52,-30.7 -54.8,-32.3L-73.9,-43.3Q-76.8,-45 -73.9,-46.6L-54.8,-57.7Q-52,-59.3 -49.1,-57.7Z" fill="#ffd500"/><path d="M-49.1,-57.7L-30,-46.7Q-27.1,-45 -30,-43.4L-49.1,-32.3Q-52,-30.7 -54.8,-32.3L-73.9,-43.3Q-76.8,-45 -73.9,-46.6L-54.8,-57.7Q-52,-59.3 -49.1,-57.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-23.1,-42.7L-4,-31.7Q-1.1,-30 -4,-28.4L-23.1,-17.3Q-26,-15.7 -28.8,-17.3L-48,-28.3Q-50.8,-30 -48,-31.6L-28.8,-42.7Q-26,-44.3 -23.1,-42.7Z" fill="#ff7300"/><path d="M-23.1,-42.7L-4,-31.7Q-1.1,-30 -4,-28.4L-23.1,-17.3Q-26,-15.7 -28.8,-17.3L-48,-28.3Q-50.8,-30 -48,-31.6L-28.8,-42.7Q-26,-44.3 -23.1,-42.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M2.9,-27.7L22,-16.6Q24.8,-15 22,-13.4L2.9,-2.3Q0,-0.7 -2.9,-2.3L-22,-13.4Q-24.8,-15 -22,-16.6L-2.9,-27.7Q0,-29.3 2.9,-27.7Z" fill="#ffd500"/><path d="M2.9,-27.7L22,-16.6Q24.8,-15 22,-13.4L2.9,-2.3Q0,-0.7 -2.9,-2.3L-22,-13.4Q-24.8,-15 -22,-16.6L-2.9,-27.7Q0,-29.3 2.9,-27.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-74.5,-42.4L-55.4,-31.3Q-52.5,-29.7 -52.5,-26.4L-52.5,-4.3Q-52.5,-1 -55.4,-2.6L-74.5,-13.7Q-77.4,-15.3 -77.4,-18.6L-77.4,-40.7Q-77.4,-44 -74.5,-42.4Z" fill="#009d44"/><path d="M-74.5,-42.4L-55.4,-31.3Q-52.5,-29.7 -52.5,-26.4L-52.5,-4.3Q-52.5,-1 -55.4,-2.6L-74.5,-13.7Q-77.4,-15.3 -77.4,-18.6L-77.4,-40.7Q-77.4,-44 -74.5,-42.4Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-48.5,-27.4L-29.4,-16.3Q-26.6,-14.7 -26.6,-11.4L-26.6,10.7Q-26.6,14 -29.4,12.4L-48.5,1.3Q-51.4,-0.3 -51.4,-3.6L-51.4,-25.7Q-51.4,-29 -48.5,-27.4Z" fill="#009d44"/><path d="M-48.5,-27.4L-29.4,-16.3Q-26.6,-14.7 -26.6,-11.4L-26.6,10.7Q-26.6,14 -29.4,12.4L-48.5,1.3Q-51.4,-0.3 -51.4,-3.6L-51.4,-25.7Q-51.4,-29 -48.5,-27.4Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-22.6,-12.4L-3.4,-1.3Q-0.6,0.3 -0.6,3.6L-0.6,25.7Q-0.6,29 -3.4,27.4L-22.6,16.3Q-25.4,14.7 -25.4,11.4L-25.4,-10.7Q-25.4,-14 -22.6,-12.4Z" fill="#e66800"/><path d="M-22.6,-12.4L-3.4,-1.3Q-0.6,0.3 -0.6,3.6L-0.6,25.7Q-0.6,29 -3.4,27.4L-22.6,16.3Q-25.4,14.7 -25.4,11.4L-25.4,-10.7Q-25.4,-14 -22.6,-12.4Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-74.5,-12.4L-55.4,-1.3Q-52.5,0.3 -52.5,3.6L-52.5,25.7Q-52.5,29 -55.4,27.4L-74.5,16.3Q-77.4,14.7 -77.4,11.4L-77.4,-10.7Q-77.4,-14 -74.5,-12.4Z" fill="#009d44"/><path d="M-74.5,-12.4L-55.4,-1.3Q-52.5,0.3 -52.5,3.6L-52.5,25.7Q-52.5,29 -55.4,27.4L-74.5,16.3Q-77.4,14.7 -77.4,11.4L-77.4,-10.7Q-77.4,-14 -74.5,-12.4Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-48.5,2.6L-29.4,13.7Q-26.6,15.3 -26.6,18.6L-26.6,40.7Q-26.6,44 -29.4,42.4L-48.5,31.3Q-51.4,29.7 -51.4,26.4L-51.4,4.3Q-51.4,1 -48.5,2.6Z" fill="#009d44"/><path d="M-48.5,2.6L-29.4,13.7Q-26.6,15.3 -26.6,18.6L-26.6,40.7Q-26.6,44 -29.4,42.4L-48.5,31.3Q-51.4,29.7 -51.4,26.4L-51.4,4.3Q-51.4,1 -48.5,2.6Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-22.6,17.6L-3.4,28.7Q-0.6,30.3 -0.6,33.6L-0.6,55.7Q-0.6,59 -3.4,57.4L-22.6,46.3Q-25.4,44.7 -25.4,41.4L-25.4,19.3Q-25.4,16 -22.6,17.6Z" fill="#d12026"/><path d="M-22.6,17.6L-3.4,28.7Q-0.6,30.3 -0.6,33.6L-0.6,55.7Q-0.6,59 -3.4,57.4L-22.6,46.3Q-25.4,44.7 -25.4,41.4L-25.4,19.3Q-25.4,16 -22.6,17.6Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-74.5,17.6L-55.4,28.7Q-52.5,30.3 -52.5,33.6L-52.5,55.7Q-52.5,59 -55.4,57.4L-74.5,46.3Q-77.4,44.7 -77.4,41.4L-77.4,19.3Q-77.4,16 -74.5,17.6Z" fill="#009d44"/><path d="M-74.5,17.6L-55.4,28.7Q-52.5,30.3 -52.5,33.6L-52.5,55.7Q-52.5,59 -55.4,57.4L-74.5,46.3Q-77.4,44.7 -77.4,41.4L-77.4,19.3Q-77.4,16 -74.5,17.6Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-48.5,32.6L-29.4,43.7Q-26.6,45.3 -26.6,48.6L-26.6,70.7Q-26.6,74 -29.4,72.4L-48.5,61.3Q-51.4,59.7 -51.4,56.4L-51.4,34.3Q-51.4,31 -48.5,32.6Z" fill="#e66800"/><path d="M-48.5,32.6L-29.4,43.7Q-26.6,45.3 -26.6,48.6L-26.6,70.7Q-26.6,74 -29.4,72.4L-48.5,61.3Q-51.4,59.7 -51.4,56.4L-51.4,34.3Q-51.4,31 -48.5,32.6Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M-22.6,47.6L-3.4,58.7Q-0.6,60.3 -0.6,63.6L-0.6,85.7Q-0.6,89 -3.4,87.4L-22.6,76.3Q-25.4,74.7 -25.4,71.4L-25.4,49.3Q-25.4,46 -22.6,47.6Z" fill="#009d44"/><path d="M-22.6,47.6L-3.4,58.7Q-0.6,60.3 -0.6,63.6L-0.6,85.7Q-0.6,89 -3.4,87.4L-22.6,76.3Q-25.4,74.7 -25.4,71.4L-25.4,49.3Q-25.4,46 -22.6,47.6Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M3.4,-1.3L22.6,-12.4Q25.4,-14 25.4,-10.7L25.4,11.4Q25.4,14.7 22.6,16.3L3.4,27.4Q0.6,29 0.6,25.7L0.6,3.6Q0.6,0.3 3.4,-1.3Z" fill="#cc5c00"/><path d="M3.4,-1.3L22.6,-12.4Q25.4,-14 25.4,-10.7L25.4,11.4Q25.4,14.7 22.6,16.3L3.4,27.4Q0.6,29 0.6,25.7L0.6,3.6Q0.6,0.3 3.4,-1.3Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M29.4,-16.3L48.5,-27.4Q51.4,-29 51.4,-25.7L51.4,-3.6Q51.4,-0.3 48.5,1.3L29.4,12.4Q26.6,14 26.6,10.7L26.6,-11.4Q26.6,-14.7 29.4,-16.3Z" fill="#cc5c00"/><path d="M29.4,-16.3L48.5,-27.4Q51.4,-29 51.4,-25.7L51.4,-3.6Q51.4,-0.3 48.5,1.3L29.4,12.4Q26.6,14 26.6,10.7L26.6,-11.4Q26.6,-14.7 29.4,-16.3Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M55.4,-31.3L74.5,-42.4Q77.4,-44 77.4,-40.7L77.4,-18.6Q77.4,-15.3 74.5,-13.7L55.4,-2.6Q52.5,-1 52.5,-4.3L52.5,-26.4Q52.5,-29.7 55.4,-31.3Z" fill="#1252c4"/><path d="M55.4,-31.3L74.5,-42.4Q77.4,-44 77.4,-40.7L77.4,-18.6Q77.4,-15.3 74.5,-13.7L55.4,-2.6Q52.5,-1 52.5,-4.3L52.5,-26.4Q52.5,-29.7 55.4,-31.3Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M3.4,28.7L22.6,17.6Q25.4,16 25.4,19.3L25.4,41.4Q25.4,44.7 22.6,46.3L3.4,57.4Q0.6,59 0.6,55.7L0.6,33.6Q0.6,30.3 3.4,28.7Z" fill="#cc5c00"/><path d="M3.4,28.7L22.6,17.6Q25.4,16 25.4,19.3L25.4,41.4Q25.4,44.7 22.6,46.3L3.4,57.4Q0.6,59 0.6,55.7L0.6,33.6Q0.6,30.3 3.4,28.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M29.4,13.7L48.5,2.6Q51.4,1 51.4,4.3L51.4,26.4Q51.4,29.7 48.5,31.3L29.4,42.4Q26.6,44 26.6,40.7L26.6,18.6Q26.6,15.3 29.4,13.7Z" fill="#ba1c22"/><path d="M29.4,13.7L48.5,2.6Q51.4,1 51.4,4.3L51.4,26.4Q51.4,29.7 48.5,31.3L29.4,42.4Q26.6,44 26.6,40.7L26.6,18.6Q26.6,15.3 29.4,13.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M55.4,-1.3L74.5,-12.4Q77.4,-14 77.4,-10.7L77.4,11.4Q77.4,14.7 74.5,16.3L55.4,27.4Q52.5,29 52.5,25.7L52.5,3.6Q52.5,0.3 55.4,-1.3Z" fill="#1252c4"/><path d="M55.4,-1.3L74.5,-12.4Q77.4,-14 77.4,-10.7L77.4,11.4Q77.4,14.7 74.5,16.3L55.4,27.4Q52.5,29 52.5,25.7L52.5,3.6Q52.5,0.3 55.4,-1.3Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M3.4,58.7L22.6,47.6Q25.4,46 25.4,49.3L25.4,71.4Q25.4,74.7 22.6,76.3L3.4,87.4Q0.6,89 0.6,85.7L0.6,63.6Q0.6,60.3 3.4,58.7Z" fill="#cc5c00"/><path d="M3.4,58.7L22.6,47.6Q25.4,46 25.4,49.3L25.4,71.4Q25.4,74.7 22.6,76.3L3.4,87.4Q0.6,89 0.6,85.7L0.6,63.6Q0.6,60.3 3.4,58.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M29.4,43.7L48.5,32.6Q51.4,31 51.4,34.3L51.4,56.4Q51.4,59.7 48.5,61.3L29.4,72.4Q26.6,74 26.6,70.7L26.6,48.6Q26.6,45.3 29.4,43.7Z" fill="#cc5c00"/><path d="M29.4,43.7L48.5,32.6Q51.4,31 51.4,34.3L51.4,56.4Q51.4,59.7 48.5,61.3L29.4,72.4Q26.6,74 26.6,70.7L26.6,48.6Q26.6,45.3 29.4,43.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/><path d="M55.4,28.7L74.5,17.6Q77.4,16 77.4,19.3L77.4,41.4Q77.4,44.7 74.5,46.3L55.4,57.4Q52.5,59 52.5,55.7L52.5,33.6Q52.5,30.3 55.4,28.7Z" fill="#ccaa00"/><path d="M55.4,28.7L74.5,17.6Q77.4,16 77.4,19.3L77.4,41.4Q77.4,44.7 74.5,46.3L55.4,57.4Q52.5,59 52.5,55.7L52.5,33.6Q52.5,30.3 55.4,28.7Z" fill="url(#csh)" stroke="#fff" stroke-opacity=".14" stroke-width=".6"/></svg>';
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
