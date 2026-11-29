/* Rubik Academy Timer (geliştiricilere özel, deneme)
   Özellik seti ZKT Timer'dan esinlenmiştir: basılı tut–bırak, donma süresi, WCA incelemesi (8/12 sn uyarı,
   otomatik +2/DNF), elle giriş, oturumlar, +2/DNF/sil, kilitli karıştırma, önceki/sonraki karıştırma,
   mo3/ao5/ao12/ao50/ao100, PB vurgusu ve konfeti, süre grafiği, karıştırma görseli, dışa/içe aktarma.
   Veriler bu tarayıcıda saklanır (localStorage). Mantık: js/timer-core.js */
(function () {
    "use strict";
    var T = window.TimerCore;
    var $ = function (id) { return document.getElementById(id); };
    var LS_DATA = "ra-timer-v1", LS_SET = "ra-timer-set";

    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

    /* ---------- ayarlar ---------- */
    var DEF = {
        inspection: false,      // WCA 15 sn incelemesi
        inspAlert: "voice",     // voice | beep | off : 8 ve 12. saniyede uyarı
        freeze: 0.3,            // basılı tutma süresi (sn) — yeşile dönmeden bırakılırsa başlamaz
        dp: 2,                  // ondalık hane
        hideTime: false,        // çözerken süreyi gizle
        focus: true,            // çözerken diğer her şeyi gizle
        confirmDel: true,
        pbConfetti: true,
        timeSize: 120,
        scrSize: 22,
        scrClick: "none",       // none | copy | next
        listAvg: true,          // listede ao5 / ao12 sütunları
        manual: false
    };
    var set = Object.assign({}, DEF);
    try { var so = JSON.parse(lsGet(LS_SET)); if (so) for (var k in DEF) if (k in so) set[k] = so[k]; } catch (e) {}
    function saveSet() { lsSet(LS_SET, JSON.stringify(set)); }

    /* ---------- veri: oturumlar ---------- */
    var data = null;
    function loadData() {
        try { data = JSON.parse(lsGet(LS_DATA)); } catch (e) { data = null; }
        if (!data || !Array.isArray(data.sessions)) data = { sessions: [], cur: {}, ev: "333" };
        data.cur = data.cur || {};
        if (!T.EVENTS.some(function (e) { return e.id === data.ev; })) data.ev = "333";
    }
    function saveData() {
        if (!lsSet(LS_DATA, JSON.stringify(data))) toast("⚠️ Kaydedilemedi: tarayıcı depolaması dolu ya da kapalı.");
    }
    function sessionsOf(ev) { return data.sessions.filter(function (s) { return s.ev === ev; }); }
    function curSession() {
        var list = sessionsOf(data.ev), id = data.cur[data.ev], s = null;
        for (var i = 0; i < list.length; i++) if (list[i].id === id) s = list[i];
        if (!s) {
            s = list[0];
            if (!s) { s = { id: uid(), name: "Oturum 1", ev: data.ev, solves: [] }; data.sessions.push(s); }
            data.cur[data.ev] = s.id; saveData();
        }
        return s;
    }
    function solves() { return curSession().solves; } // en yeni başta

    /* ---------- karıştırma ---------- */
    var scrHist = [], scrIdx = -1, scrLocked = false;
    function ev() { return T.eventById(data.ev); }
    function curScr() { return scrHist[scrIdx] || ""; }
    function nextScramble() {
        if (scrIdx < scrHist.length - 1) scrIdx++;
        else { scrHist.push(ev().gen()); if (scrHist.length > 50) scrHist.shift(); scrIdx = scrHist.length - 1; }
        renderScr();
    }
    function prevScramble() { if (scrIdx > 0) { scrIdx--; renderScr(); } else toast("Daha eski karıştırma yok."); }
    function resetScrambles() { scrHist = []; scrIdx = -1; nextScramble(); }
    function renderScr() {
        var el = $("tmScr"), e = ev();
        el.textContent = curScr();
        el.classList.toggle("mega", !!e.mega);
        el.classList.toggle("locked", scrLocked);
        el.classList.toggle("clickable", set.scrClick !== "none");
        el.title = set.scrClick === "copy" ? "Kopyalamak için tıkla" : set.scrClick === "next" ? "Yeni karıştırma için tıkla" : "";
        $("tmLockScr").textContent = scrLocked ? "🔒" : "🔓";
        $("tmLockScr").classList.toggle("on", scrLocked);
        $("tmPrev").disabled = scrIdx <= 0;
        if (vizMode === "scr") renderViz();
    }

    /* ---------- süre tutma ---------- */
    // durum: idle | insp | hold | ready | run
    var st = "idle", pressT = 0, holdTimer = 0, t0 = 0, raf = 0, inspStart = 0, inspPen = "", alerted = {}, ignoreUp = false, lastShown = null;

    function setTimeText(txt, cls) {
        var el = $("tmTime");
        el.textContent = txt;
        el.className = "tm-time" + (cls ? " " + cls : "");
    }
    function setSolving(on) {
        document.body.classList.toggle("tm-solving", on && set.focus);
        document.body.classList.toggle("tm-hidetime", on && set.hideTime);
    }

    function inspTick() {
        if (st !== "insp" && !((st === "hold" || st === "ready") && inspStart)) return;
        var el = performance.now() - inspStart, left = 15 - Math.floor(el / 1000);
        if (el >= 8000 && !alerted[8]) { alerted[8] = 1; alert8(8); }
        if (el >= 12000 && !alerted[12]) { alerted[12] = 1; alert8(12); }
        var txt = left > 0 ? String(left) : (el <= 17000 ? "+2" : "DNF");
        if (st === "insp") setTimeText(txt, "insp");
        else $("tmTime").textContent = txt;
        raf = requestAnimationFrame(inspTick);
    }
    function runTick() {
        if (st !== "run") return;
        $("tmTime").textContent = T.fmt(performance.now() - t0, set.dp);
        raf = requestAnimationFrame(runTick);
    }

    function press() {
        if (set.manual || modalOpen()) return;
        if (st === "run") { stopRun(); ignoreUp = true; return; }
        if (st === "idle" && set.inspection && ev().insp) return; // incelemeye bırakınca geçilir
        if (st !== "idle" && st !== "insp") return;
        st = "hold"; pressT = performance.now();
        setTimeText(inspStart ? $("tmTime").textContent : (lastShown || $("tmTime").textContent), "hold");
        clearTimeout(holdTimer);
        holdTimer = setTimeout(function () {
            if (st !== "hold") return;
            st = "ready";
            $("tmTime").className = "tm-time ready";
            if (!inspStart) $("tmTime").textContent = T.fmt(0, set.dp);
        }, Math.max(0, set.freeze * 1000));
    }
    function release() {
        if (ignoreUp) { ignoreUp = false; return; }
        if (set.manual || modalOpen()) return;
        if (st === "idle" && set.inspection && ev().insp) { startInsp(); return; }
        if (st === "hold") { // erken bırakıldı
            clearTimeout(holdTimer);
            if (inspStart) { st = "insp"; $("tmTime").className = "tm-time insp"; }
            else { st = "idle"; setTimeText(lastShown || T.fmt(0, set.dp)); }
            return;
        }
        if (st === "ready") startRun();
    }
    function startInsp() {
        st = "insp"; inspStart = performance.now(); alerted = {};
        setSolving(true);
        cancelAnimationFrame(raf); inspTick();
        hint("Hazır olunca basılı tut, bırakınca süre başlar · Esc: iptal");
    }
    function startRun() {
        cancelAnimationFrame(raf);
        inspPen = inspStart ? T.inspPenalty(performance.now() - inspStart) : "";
        st = "run"; t0 = performance.now(); inspStart = 0;
        setTimeText(T.fmt(0, set.dp));
        setSolving(true);
        runTick();
    }
    function stopRun() {
        var ms = Math.round(performance.now() - t0);
        cancelAnimationFrame(raf);
        st = "idle"; setSolving(false);
        addSolve({ t: ms, pen: inspPen, scr: curScr(), d: Date.now() });
        inspPen = "";
    }
    function cancelAll() {
        clearTimeout(holdTimer); cancelAnimationFrame(raf);
        var wasRun = st === "run";
        st = "idle"; inspStart = 0; inspPen = ""; setSolving(false);
        setTimeText(lastShown || T.fmt(0, set.dp));
        hint(wasRun ? "Çözüm iptal edildi (kaydedilmedi)." : "");
    }

    /* uyarı: konuşma ya da bip */
    var actx = null;
    function beep(freq, dur) {
        try {
            actx = actx || new (window.AudioContext || window.webkitAudioContext)();
            var o = actx.createOscillator(), g = actx.createGain();
            o.frequency.value = freq; o.connect(g); g.connect(actx.destination);
            g.gain.setValueAtTime(0.18, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
            o.start(); o.stop(actx.currentTime + dur);
        } catch (e) {}
    }
    function alert8(n) {
        if (set.inspAlert === "off") return;
        if (set.inspAlert === "beep" || !window.speechSynthesis) { beep(n === 8 ? 880 : 1180, 0.18); if (n === 12) setTimeout(function () { beep(1180, 0.18); }, 220); return; }
        try { var u = new SpeechSynthesisUtterance(n + " saniye"); u.lang = "tr-TR"; u.rate = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { beep(880, 0.18); }
    }

    /* ---------- çözüm ekleme / düzenleme ---------- */
    function addSolve(r) {
        var list = solves(), before = T.stats(list), prev = list[0];
        list.unshift(r);
        saveData();
        var after = T.stats(list), v = T.val(r);
        lastShown = T.fmtSolve(r, set.dp);
        var pb = [];
        if (list.length > 1 && v !== Infinity && (before.best == null || v < before.best)) pb.push("Tek");
        after.rows.forEach(function (row, i) {
            var b = before.rows[i];
            if (row.cur != null && row.cur !== Infinity && row.cur === row.best && b.best != null && row.cur < b.best) pb.push(row.name);
        });
        setTimeText(lastShown, pb.length ? "pb" : "");
        var sub = "";
        if (prev && v !== Infinity && T.val(prev) !== Infinity) {
            var d = v - T.val(prev);
            sub += '<span class="' + (d > 0 ? "up" : "down") + '">(' + (d > 0 ? "+" : "−") + T.fmt(Math.abs(d), set.dp) + ")</span>";
        }
        if (r.pen) sub += "<span>" + (r.pen === "dnf" ? "İnceleme aşıldı: DNF" : "İnceleme: +2") + "</span>";
        if (pb.length) sub += '<span class="tm-pbtag">🏆 PB · ' + pb.join(", ") + "</span>";
        $("tmSub").innerHTML = sub;
        hint("");
        if (pb.length && set.pbConfetti) confetti();
        if (!scrLocked) nextScramble();
        renderAll();
    }
    function setPen(r, pen) {
        r.pen = r.pen === pen ? "" : pen;
        saveData(); if (r === solves()[0]) { lastShown = T.fmtSolve(r, set.dp); setTimeText(lastShown); $("tmSub").innerHTML = ""; }
        renderAll();
    }
    function delSolve(r) {
        if (set.confirmDel && !confirm("Bu süre silinsin mi? (" + T.fmtSolve(r, set.dp) + ")")) return false;
        var list = solves(), i = list.indexOf(r);
        if (i < 0) return false;
        list.splice(i, 1); saveData();
        if (i === 0) { lastShown = list[0] ? T.fmtSolve(list[0], set.dp) : null; setTimeText(lastShown || T.fmt(0, set.dp)); $("tmSub").innerHTML = ""; }
        renderAll();
        return true;
    }

    /* ---------- elle giriş ---------- */
    function submitManual() {
        var inp = $("tmManualIn"), r = T.parseTime(inp.value);
        if (!r) { toast("Süre anlaşılmadı. Örnek: 12.34 · 1234 · 1:02.50 · DNF"); return; }
        addSolve({ t: r.t, pen: r.pen, scr: curScr(), d: Date.now() });
        inp.value = ""; inp.focus();
    }
    function applyManual() {
        $("tmManual").hidden = !set.manual;
        $("tmTime").hidden = set.manual;
        $("tmManualBtn").classList.toggle("on", set.manual);
        hint(set.manual ? "Süreyi yaz, Enter'a bas (12.34 · 1234 · 1:02.50 · DNF · 12.34+ = +2)" : defaultHint());
        if (set.manual) setTimeout(function () { $("tmManualIn").focus(); }, 0);
    }
    function defaultHint() {
        if (matchMedia("(pointer: coarse)").matches) return "Süre alanına basılı tut, bırakınca başlar · durdurmak için dokun";
        return set.inspection && ev().insp ? "Boşluk: incelemeyi başlat · sonra basılı tut, bırak" : "Boşluğa basılı tut, yeşil olunca bırak · durdurmak için herhangi bir tuş";
    }
    function hint(s) { $("tmHint").textContent = s == null ? defaultHint() : (s || defaultHint()); }

    /* ---------- çizimler ---------- */
    function renderAll() { renderList(); renderStats(); if (vizMode === "chart") renderViz(); applySizes(); }
    function applySizes() {
        document.documentElement.style.setProperty("--time-size", set.timeSize + "px");
        document.documentElement.style.setProperty("--scr-size", set.scrSize + "px");
    }

    var LIST_MAX = 300;
    function renderList() {
        var list = solves(), box = $("tmList");
        $("tmListCount").textContent = list.length ? list.length + " çözüm" : "";
        if (!list.length) { box.innerHTML = '<div class="tm-empty">Henüz süre yok. İlk çözümünü yap!</div>'; return; }
        var vals = list.map(T.val), best = Infinity;
        vals.forEach(function (x) { if (x < best) best = x; });
        var html = '<table class="tm-list"><tbody>';
        var n = Math.min(list.length, LIST_MAX);
        for (var i = 0; i < n; i++) {
            var r = list[i];
            html += '<tr data-i="' + i + '"><td class="n">' + (list.length - i) + '</td><td class="' + (vals[i] === best && best !== Infinity ? "pb" : "") + '">' + esc(T.fmtSolve(r, set.dp)) + "</td>";
            if (set.listAvg) html += '<td class="a">' + T.fmt(T.aoAt(vals, i, 5), set.dp) + '</td><td class="a">' + T.fmt(T.aoAt(vals, i, 12), set.dp) + "</td>";
            html += "</tr>";
        }
        html += "</tbody></table>";
        if (list.length > LIST_MAX) html += '<div class="tm-empty">Son ' + LIST_MAX + " çözüm gösteriliyor.</div>";
        box.innerHTML = html;
    }
    function renderStats() {
        var s = T.stats(solves()), dp = set.dp;
        var html = '<table class="tm-stats"><thead><tr><th></th><th>Şu an</th><th>En iyi</th></tr></thead><tbody>';
        var last = solves()[0];
        html += "<tr><td>Tek</td><td>" + (last ? esc(T.fmtSolve(last, dp)) : "-") + '</td><td class="best">' + T.fmt(s.best, dp) + "</td></tr>";
        s.rows.forEach(function (r) { html += "<tr><td>" + r.name + "</td><td>" + T.fmt(r.cur, dp) + '</td><td class="best">' + T.fmt(r.best, dp) + "</td></tr>"; });
        html += "</tbody></table>";
        html += '<div class="tm-count">Çözüm: ' + s.solved + "/" + s.count + " · Ortalama: " + T.fmt(s.mean, dp) + " · En kötü: " + T.fmt(s.worst, dp) + "</div>";
        $("tmStats").innerHTML = html;
    }

    var vizMode = "scr";
    var FACE_COL = { U: "#ffffff", R: "#e53935", F: "#43a047", D: "#fdd835", L: "#fb8c00", B: "#1e88e5" };
    function cubeNet(n) {
        if (!window.Cube) return "";
        var c;
        try { c = new Cube(); var s = curScr().trim(); if (s) c.move(s); } catch (e) { return ""; }
        var f = c.asString(), sz = 16, gap = 4, faceW = n * sz;
        var pos = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] }, order = "URFDLB";
        var idx = n === 2 ? [0, 2, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
        var W = 4 * faceW + 3 * gap, H = 3 * faceW + 2 * gap;
        var out = '<svg viewBox="-1 -1 ' + (W + 2) + " " + (H + 2) + '" width="' + W * 1.5 + '" role="img" aria-label="Karıştırma görseli">';
        for (var fi = 0; fi < 6; fi++) {
            var face = order[fi], p = pos[face], ox = p[0] * (faceW + gap), oy = p[1] * (faceW + gap);
            idx.forEach(function (k, j) {
                var col = FACE_COL[f[fi * 9 + k]] || "#888", x = ox + (j % n) * sz, y = oy + Math.floor(j / n) * sz;
                out += '<rect x="' + x + '" y="' + y + '" width="' + sz + '" height="' + sz + '" rx="2" fill="' + col + '" stroke="#111" stroke-width="1"/>';
            });
        }
        return out + "</svg>";
    }
    function renderViz() {
        var box = $("tmViz");
        $("tmVizScr").classList.toggle("on", vizMode === "scr");
        $("tmVizChart").classList.toggle("on", vizMode === "chart");
        if (vizMode === "scr") {
            $("tmVizT").textContent = "Karıştırma";
            var e = ev();
            box.innerHTML = e.viz ? cubeNet(e.viz) : '<div class="tm-empty">Bu etkinlik için görsel henüz yok.</div>';
            return;
        }
        $("tmVizT").textContent = "Süre grafiği";
        box.innerHTML = '<canvas class="tm-chart" id="tmChart"></canvas>';
        drawChart($("tmChart"));
    }
    function drawChart(cv) {
        var list = solves().slice(0, 100).reverse(), vals = list.map(T.val);
        var rect = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
        cv.width = Math.max(1, rect.width * dpr); cv.height = Math.max(1, rect.height * dpr);
        var g = cv.getContext("2d"); g.scale(dpr, dpr);
        var W = rect.width, H = rect.height, cs = getComputedStyle(document.documentElement);
        var txt = cs.getPropertyValue("--text-soft").trim() || "#888", acc = cs.getPropertyValue("--ui-accent").trim() || "#6c5ce7", grid = cs.getPropertyValue("--card-border").trim() || "#333";
        var ok = vals.filter(function (x) { return x !== Infinity; });
        if (ok.length < 2) { g.fillStyle = txt; g.font = "600 13px Inter"; g.textAlign = "center"; g.fillText("Grafik için en az 2 süre gerekli.", W / 2, H / 2); return; }
        var lo = Math.min.apply(null, ok), hi = Math.max.apply(null, ok), pad = (hi - lo) * 0.1 || 500;
        lo -= pad; hi += pad;
        var L = 44, R = 8, Tp = 8, B = 16;
        function X(i) { return L + (W - L - R) * (list.length === 1 ? 0.5 : i / (list.length - 1)); }
        function Y(v) { return Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo)); }
        g.strokeStyle = grid; g.lineWidth = 1; g.fillStyle = txt; g.font = "600 10.5px JetBrains Mono, monospace"; g.textAlign = "right"; g.textBaseline = "middle";
        for (var k = 0; k <= 3; k++) { var v = lo + (hi - lo) * k / 3, y = Y(v); g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillText(T.fmt(v, 2).replace(/\.\d+$/, function (m) { return m.slice(0, 2); }), L - 5, y); }
        // tek süreler
        g.strokeStyle = acc; g.globalAlpha = 0.45; g.lineWidth = 1.5; g.beginPath();
        var started = false;
        vals.forEach(function (v, i) { if (v === Infinity) { started = false; return; } if (!started) { g.moveTo(X(i), Y(v)); started = true; } else g.lineTo(X(i), Y(v)); });
        g.stroke(); g.globalAlpha = 1;
        g.fillStyle = acc; vals.forEach(function (v, i) { if (v !== Infinity) { g.beginPath(); g.arc(X(i), Y(v), 2.2, 0, 7); g.fill(); } });
        // ao5
        var rev = vals.slice().reverse(), n = vals.length;
        g.strokeStyle = "#f59e0b"; g.lineWidth = 2.2; g.beginPath(); started = false;
        for (var i = 4; i < n; i++) {
            var a = T.aoN(rev.slice(n - 1 - i, n - 1 - i + 5), 5);
            if (a == null || a === Infinity) { started = false; continue; }
            if (!started) { g.moveTo(X(i), Y(a)); started = true; } else g.lineTo(X(i), Y(a));
        }
        g.stroke();
        g.fillStyle = txt; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = "700 10.5px Inter";
        g.fillText("● tek", L + 4, H - 3); g.fillStyle = "#f59e0b"; g.fillText("— ao5", L + 44, H - 3);
    }

    /* ---------- konfeti ---------- */
    function confetti() {
        var cv = $("tmConfetti"), g = cv.getContext("2d"), W = cv.width = innerWidth, H = cv.height = innerHeight, parts = [], cols = ["#f59e0b", "#22c55e", "#3b82f6", "#ef4444", "#a855f7", "#fde047"];
        for (var i = 0; i < 140; i++) parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.45, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, c: cols[i % cols.length], s: 5 + Math.random() * 6 });
        var t = 0;
        (function f() {
            g.clearRect(0, 0, W, H); t++;
            parts.forEach(function (p) { p.vy += 0.38; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); });
            if (t < 120) requestAnimationFrame(f); else g.clearRect(0, 0, W, H);
        })();
    }

    /* ---------- modallar ---------- */
    function modalOpen() { return !!document.querySelector(".tm-modal.open"); }
    function openM(id) { $(id).classList.add("open"); }
    function closeM(id) { $(id).classList.remove("open"); }
    function toast(s) { var t = $("tmToast"); t.textContent = s; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove("show"); }, 2200); }

    function openSolve(i) {
        var r = solves()[i]; if (!r) return;
        var d = new Date(r.d || Date.now());
        var html = '<h2>Çözüm #' + (solves().length - i) + '<span class="sp"></span><button type="button" class="btn" data-x>✕</button></h2>' +
            '<div class="tm-detail-t" dir="ltr">' + esc(T.fmtSolve(r, set.dp)) + "</div>" +
            '<div style="color:var(--text-soft);font-size:13px;margin:4px 0 12px">' + d.toLocaleString("tr-TR") + " · " + esc(T.eventById(curSession().ev).name) + "</div>" +
            '<div class="tm-chips"><button type="button" class="btn' + (!r.pen ? " on" : "") + '" data-p="">OK</button><button type="button" class="btn' + (r.pen === "+2" ? " on" : "") + '" data-p="+2">+2</button><button type="button" class="btn' + (r.pen === "dnf" ? " on" : "") + '" data-p="dnf">DNF</button></div>' +
            "<h4>Karıştırma</h4><div class=\"tm-detail-s\" dir=\"ltr\">" + esc(r.scr || "—") + "</div>" +
            '<h4>Not</h4><textarea id="tmNote" maxlength="300" placeholder="Bu çözümle ilgili not (ör. PLL atlandı)">' + esc(r.c || "") + "</textarea>" +
            '<div class="tm-dlg-actions"><button type="button" class="btn" data-copy>📋 Kopyala</button><button type="button" class="btn" data-use>🔁 Bu karıştırmayı kullan</button><span style="flex:1"></span><button type="button" class="btn danger" data-del>🗑️ Sil</button></div>';
        var dlg = $("tmSolveDlg"); dlg.innerHTML = html;
        dlg.querySelector("[data-x]").onclick = function () { closeM("tmSolveM"); };
        dlg.querySelectorAll("[data-p]").forEach(function (b) { b.onclick = function () { r.pen = b.getAttribute("data-p"); saveData(); renderAll(); if (r === solves()[0]) { lastShown = T.fmtSolve(r, set.dp); setTimeText(lastShown); } openSolve(i); }; });
        $("tmNote").onchange = function () { r.c = this.value.slice(0, 300); saveData(); };
        dlg.querySelector("[data-copy]").onclick = function () { copy(T.fmtSolve(r, set.dp) + "   " + (r.scr || "")); };
        dlg.querySelector("[data-use]").onclick = function () { if (r.scr) { scrHist.splice(scrIdx + 1, 0, r.scr); scrIdx++; renderScr(); closeM("tmSolveM"); toast("Karıştırma yüklendi."); } };
        dlg.querySelector("[data-del]").onclick = function () { if (delSolve(r)) closeM("tmSolveM"); };
        openM("tmSolveM");
    }
    function copy(s) {
        (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(function () { toast("Kopyalandı."); }, function () { prompt("Kopyala:", s); });
    }

    function openSessions() {
        var list = sessionsOf(data.ev), cur = curSession();
        var html = '<h2>🗂️ ' + esc(ev().name) + ' oturumları<span class="sp"></span><button type="button" class="btn" data-x>✕</button></h2>';
        list.forEach(function (s) {
            var stt = T.stats(s.solves);
            html += '<div class="tm-row"><label data-sel="' + s.id + '">' + (s.id === cur.id ? "● " : "") + esc(s.name) + "<small>" + s.solves.length + " çözüm · ao5 en iyi " + T.fmt(stt.rows[1].best, set.dp) + " · tek " + T.fmt(stt.best, set.dp) + "</small></label>" +
                '<button type="button" class="btn" data-ren="' + s.id + '">✏️</button><button type="button" class="btn danger" data-rm="' + s.id + '">🗑️</button></div>';
        });
        html += '<div class="tm-dlg-actions"><button type="button" class="btn primary" data-new>➕ Yeni oturum</button></div>';
        var dlg = $("tmSessDlg"); dlg.innerHTML = html;
        dlg.querySelector("[data-x]").onclick = function () { closeM("tmSessM"); };
        dlg.querySelectorAll("[data-sel]").forEach(function (b) { b.onclick = function () { data.cur[data.ev] = b.getAttribute("data-sel"); saveData(); afterSessionChange(); openSessions(); }; });
        dlg.querySelectorAll("[data-ren]").forEach(function (b) {
            b.onclick = function () {
                var s = data.sessions.filter(function (x) { return x.id === b.getAttribute("data-ren"); })[0];
                var n = prompt("Oturum adı:", s.name); if (n && n.trim()) { s.name = n.trim().slice(0, 40); saveData(); fillSessions(); openSessions(); }
            };
        });
        dlg.querySelectorAll("[data-rm]").forEach(function (b) {
            b.onclick = function () {
                var id = b.getAttribute("data-rm"), s = data.sessions.filter(function (x) { return x.id === id; })[0];
                if (!confirm("“" + s.name + "” oturumu ve içindeki " + s.solves.length + " çözüm silinsin mi?")) return;
                data.sessions = data.sessions.filter(function (x) { return x.id !== id; });
                if (data.cur[data.ev] === id) delete data.cur[data.ev];
                saveData(); afterSessionChange(); openSessions();
            };
        });
        dlg.querySelector("[data-new]").onclick = function () { newSession(); openSessions(); };
        openM("tmSessM");
    }
    function newSession() {
        var n = sessionsOf(data.ev).length + 1;
        var name = prompt("Yeni oturum adı:", "Oturum " + n); if (name == null) return;
        var s = { id: uid(), name: (name.trim() || "Oturum " + n).slice(0, 40), ev: data.ev, solves: [] };
        data.sessions.push(s); data.cur[data.ev] = s.id; saveData(); afterSessionChange();
    }
    function afterSessionChange() {
        fillSessions(); lastShown = solves()[0] ? T.fmtSolve(solves()[0], set.dp) : null;
        setTimeText(lastShown || T.fmt(0, set.dp)); $("tmSub").innerHTML = ""; renderAll();
    }
    function fillSessions() {
        var sel = $("tmSession"), cur = curSession();
        sel.innerHTML = sessionsOf(data.ev).map(function (s) { return '<option value="' + s.id + '"' + (s.id === cur.id ? " selected" : "") + ">" + esc(s.name) + " (" + s.solves.length + ")</option>"; }).join("") + '<option value="__new">➕ Yeni oturum…</option>';
    }

    function openSettings() {
        function row(lbl, desc, ctrl) { return '<div class="tm-row"><label>' + lbl + (desc ? "<small>" + desc + "</small>" : "") + "</label>" + ctrl + "</div>"; }
        function chk(k) { return '<input type="checkbox" data-k="' + k + '"' + (set[k] ? " checked" : "") + ">"; }
        function sel(k, opts) { return '<select data-k="' + k + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(set[k]) === String(o[0]) ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>"; }
        function rng(k, min, max, stp, unit) { return '<input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + stp + '" value="' + set[k] + '"><b style="min-width:52px;text-align:right" data-v="' + k + '">' + set[k] + unit + "</b>"; }
        var html = '<h2 id="tmSetH">⚙️ Ayarlar<span class="sp"></span><button type="button" class="btn" data-x>✕</button></h2>' +
            "<h4>Süre tutma</h4>" +
            row("Donma süresi", "Başlamadan önce ne kadar basılı tutulmalı (yeşile dönme)", rng("freeze", 0, 1, 0.05, " sn")) +
            row("Elle süre girişi", "Süreyi klavyeden yaz (dış timer kullananlar için)", chk("manual")) +
            row("Ondalık hane", "", sel("dp", [[2, "2 (12.34)"], [3, "3 (12.345)"]])) +
            "<h4>İnceleme (WCA)</h4>" +
            row("15 saniye inceleme", "Boşluk incelemeyi başlatır; 15 sn aşılırsa +2, 17 sn aşılırsa DNF. Körlemede kapalı.", chk("inspection")) +
            row("8 / 12 saniye uyarısı", "", sel("inspAlert", [["voice", "Sesli (konuşma)"], ["beep", "Bip"], ["off", "Kapalı"]])) +
            "<h4>Görünüm</h4>" +
            row("Çözerken odak modu", "Süre dışındaki her şey gizlenir", chk("focus")) +
            row("Çözerken süreyi gizle", "Süre yalnızca bitince görünür", chk("hideTime")) +
            row("Süre boyutu", "", rng("timeSize", 60, 200, 5, " px")) +
            row("Karıştırma boyutu", "", rng("scrSize", 14, 34, 1, " px")) +
            row("Listede ao5 / ao12", "", chk("listAvg")) +
            row("Karıştırmaya tıklayınca", "", sel("scrClick", [["none", "Hiçbir şey"], ["copy", "Kopyala"], ["next", "Yeni karıştırma"]])) +
            "<h4>Diğer</h4>" +
            row("PB konfetisi", "Yeni en iyi süre ya da ortalamada", chk("pbConfetti")) +
            row("Silmeden önce sor", "", chk("confirmDel")) +
            "<h4>Veriler</h4>" +
            '<div class="tm-dlg-actions" style="margin-top:4px"><button type="button" class="btn" data-exp>⬇️ Dışa aktar (JSON)</button><button type="button" class="btn" data-imp>⬆️ İçe aktar</button><button type="button" class="btn" data-reset>↺ Ayarları sıfırla</button></div>' +
            '<p style="color:var(--text-soft);font-size:12.5px;line-height:1.6;margin-top:10px">Süreler bu tarayıcıda saklanır. Başka cihaza taşımak ya da yedeklemek için dışa aktar.</p>' +
            '<input type="file" id="tmImpFile" accept="application/json,.json" hidden>';
        var dlg = $("tmSetDlg"); dlg.innerHTML = html;
        dlg.querySelector("[data-x]").onclick = function () { closeM("tmSetM"); };
        dlg.querySelectorAll("[data-k]").forEach(function (el) {
            var k = el.getAttribute("data-k");
            el.addEventListener(el.type === "range" ? "input" : "change", function () {
                var v = el.type === "checkbox" ? el.checked : el.type === "range" ? parseFloat(el.value) : el.value;
                if (k === "dp") v = parseInt(v, 10);
                set[k] = v; saveSet();
                var lab = dlg.querySelector('[data-v="' + k + '"]'); if (lab) lab.textContent = v + (k === "freeze" ? " sn" : " px");
                if (k === "manual") applyManual();
                if (k === "scrClick") renderScr();
                if (k === "dp" || k === "listAvg") { lastShown = solves()[0] ? T.fmtSolve(solves()[0], set.dp) : null; setTimeText(lastShown || T.fmt(0, set.dp)); }
                if (k === "inspection") hint("");
                renderAll();
            });
        });
        dlg.querySelector("[data-exp]").onclick = exportData;
        dlg.querySelector("[data-imp]").onclick = function () { $("tmImpFile").click(); };
        $("tmImpFile").onchange = function () { if (this.files[0]) importData(this.files[0]); this.value = ""; };
        dlg.querySelector("[data-reset]").onclick = function () { if (!confirm("Ayarlar varsayılana dönsün mü? (Süreler silinmez)")) return; set = Object.assign({}, DEF); saveSet(); applyManual(); renderScr(); renderAll(); openSettings(); };
        openM("tmSetM");
    }
    function exportData() {
        var blob = new Blob([JSON.stringify({ app: "rubikacademy-timer", v: 1, exported: new Date().toISOString(), data: data }, null, 1)], { type: "application/json" });
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "rubikacademy-timer-" + new Date().toISOString().slice(0, 10) + ".json";
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }
    function importData(file) {
        var fr = new FileReader();
        fr.onload = function () {
            var j; try { j = JSON.parse(fr.result); } catch (e) { toast("Dosya okunamadı."); return; }
            var d = j && j.data;
            if (!d || !Array.isArray(d.sessions)) { toast("Bu dosya bir Rubik Academy Timer yedeği değil."); return; }
            var ok = d.sessions.filter(function (s) { return s && typeof s.ev === "string" && Array.isArray(s.solves); }).map(function (s) {
                return { id: uid(), name: String(s.name || "Oturum").slice(0, 40) + " (içe aktarılan)", ev: s.ev, solves: s.solves.filter(function (r) { return r && typeof r.t === "number" && r.t >= 0; }).map(function (r) { return { t: r.t, pen: r.pen === "+2" || r.pen === "dnf" ? r.pen : "", scr: String(r.scr || ""), d: Number(r.d) || 0, c: r.c ? String(r.c).slice(0, 300) : undefined }; }) };
            });
            if (!ok.length) { toast("İçe aktarılacak oturum bulunamadı."); return; }
            var n = ok.reduce(function (a, s) { return a + s.solves.length; }, 0);
            if (!confirm(ok.length + " oturum ve " + n + " çözüm eklenecek (mevcutlar silinmez). Devam?")) return;
            data.sessions = data.sessions.concat(ok); saveData(); afterSessionChange(); toast("İçe aktarıldı.");
        };
        fr.readAsText(file);
    }

    /* ---------- etkinlik ---------- */
    function fillEvents() {
        $("tmEvent").innerHTML = T.EVENTS.map(function (e) { return '<option value="' + e.id + '"' + (e.id === data.ev ? " selected" : "") + ">" + esc(e.name) + "</option>"; }).join("");
    }
    function changeEvent(id) {
        data.ev = id; saveData(); scrLocked = false;
        fillSessions(); resetScrambles(); afterSessionChange(); hint("");
    }

    /* ---------- olaylar ---------- */
    function bind() {
        $("tmEvent").onchange = function () { this.blur(); changeEvent(this.value); };
        $("tmSession").onchange = function () {
            this.blur();
            if (this.value === "__new") { newSession(); fillSessions(); return; }
            data.cur[data.ev] = this.value; saveData(); afterSessionChange();
        };
        $("tmSessBtn").onclick = openSessions;
        $("tmSetBtn").onclick = openSettings;
        $("tmManualBtn").onclick = function () { set.manual = !set.manual; saveSet(); applyManual(); };
        $("tmManualOk").onclick = submitManual;
        $("tmManualIn").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submitManual(); } });
        $("tmP2").onclick = function () { var r = solves()[0]; if (r) setPen(r, "+2"); };
        $("tmDnf").onclick = function () { var r = solves()[0]; if (r) setPen(r, "dnf"); };
        $("tmDel").onclick = function () { var r = solves()[0]; if (r) delSolve(r); };
        $("tmLockScr").onclick = function () { scrLocked = !scrLocked; renderScr(); toast(scrLocked ? "Karıştırma kilitlendi: çözümden sonra değişmez." : "Kilit açıldı."); };
        $("tmPrev").onclick = prevScramble;
        $("tmNext").onclick = nextScramble;
        $("tmScr").onclick = function () { if (set.scrClick === "copy") copy(curScr()); else if (set.scrClick === "next") nextScramble(); };
        $("tmVizScr").onclick = function () { vizMode = "scr"; renderViz(); };
        $("tmVizChart").onclick = function () { vizMode = "chart"; renderViz(); };
        $("tmList").onclick = function (e) { var tr = e.target.closest("tr[data-i]"); if (tr) openSolve(+tr.getAttribute("data-i")); };
        document.querySelectorAll(".tm-mtabs button").forEach(function (b) {
            b.onclick = function () {
                var p = b.getAttribute("data-p");
                document.querySelectorAll(".tm-mtabs button").forEach(function (x) { x.classList.toggle("on", x === b); });
                document.querySelectorAll(".tm-bottom > .tm-pn").forEach(function (x) { x.classList.toggle("mon", x.getAttribute("data-p") === p); });
                if (p === "viz") renderViz();
            };
        });
        document.querySelectorAll(".tm-modal").forEach(function (m) { m.addEventListener("click", function (e) { if (e.target === m) m.classList.remove("open"); }); });

        // klavye: boşluk
        function typing(e) { var t = e.target; return t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable); }
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape") { if (modalOpen()) { document.querySelectorAll(".tm-modal.open").forEach(function (m) { m.classList.remove("open"); }); return; } if (st !== "idle") { cancelAll(); return; } }
            if (typing(e) || modalOpen()) return;
            if (st === "run") { e.preventDefault(); press(); return; } // herhangi bir tuş durdurur
            if (e.code === "Space" || e.key === " ") { e.preventDefault(); if (!e.repeat) press(); }
        });
        document.addEventListener("keyup", function (e) {
            if (typing(e) || modalOpen()) return;
            if (e.code === "Space" || e.key === " " || ignoreUp) { e.preventDefault(); release(); }
        });
        // dokunma / fare: süre alanı; çözerken ekranın her yeri durdurur
        var stage = $("tmStage");
        stage.addEventListener("pointerdown", function (e) {
            if (e.target.closest(".tm-manual") || e.button > 0) return;
            if (st === "run") return; // belge dinleyicisi durdurur
            e.preventDefault(); press();
        });
        // çözerken ekranın herhangi bir yerine dokunmak durdurur; aynı dokunuş yeni çözüm başlatmasın
        document.addEventListener("pointerdown", function (e) { if (st === "run") { e.preventDefault(); e.stopPropagation(); press(); } }, true);
        // tıklanan düğme odakta kalırsa boşluk tuşu onu da tetikler: odağı bırak
        document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("button"); if (b && !b.closest(".tm-modal")) b.blur(); });
        document.addEventListener("pointerup", function (e) {
            if (e.target.closest && e.target.closest(".tm-manual")) return;
            if (st === "hold" || st === "ready" || ignoreUp || (st === "idle" && set.inspection && ev().insp && e.target.closest && e.target.closest("#tmStage"))) release();
        });
        document.addEventListener("pointercancel", function () { if (st === "hold" || st === "ready") { clearTimeout(holdTimer); st = inspStart ? "insp" : "idle"; if (!inspStart) setTimeText(lastShown || T.fmt(0, set.dp)); } });
        stage.addEventListener("contextmenu", function (e) { e.preventDefault(); });
        window.addEventListener("resize", function () { if (vizMode === "chart") renderViz(); });
        window.addEventListener("blur", function () { if (st === "hold" || st === "ready") { clearTimeout(holdTimer); st = inspStart ? "insp" : "idle"; if (!inspStart) setTimeText(lastShown || T.fmt(0, set.dp)); } });
    }

    /* ---------- erişim: yalnız geliştirici (şimdilik) ---------- */
    var opened = false;
    function lock(t, p) { $("tmLock").hidden = false; $("tmApp").hidden = true; $("tmLockT").textContent = t; $("tmLockP").innerHTML = p; }
    function open() {
        if (opened) return; opened = true;
        $("tmLock").hidden = true; $("tmApp").hidden = false;
        init();
    }
    function checkAccess() {
        var A = window.Account;
        if (!A || !A.onChange) { lock("Erişim yok", "Hesap sistemi yüklenemedi."); return; }
        A.onChange(function (u) {
            if (!u) { if (opened) location.reload(); lock("Giriş gerekli", 'Bu sayfa şu an yalnızca geliştiricilere açık. <a href="/giris">Giriş yap</a>.'); return; }
            if (A.isAdmin && A.isAdmin()) { open(); return; }
            A.getAccess(u.uid).then(function (a) {
                if (a.role === "gelistirici") open();
                else { if (opened) location.reload(); lock("Geliştiricilere özel", "Timer şu an deneme aşamasında ve yalnızca geliştirici rolündeki hesaplara açık."); }
            }, function () { lock("Erişim kontrol edilemedi", "Bağlantını kontrol edip sayfayı yenile."); });
        });
    }

    function init() {
        loadData();
        fillEvents(); fillSessions(); bind(); applySizes();
        resetScrambles();
        lastShown = solves()[0] ? T.fmtSolve(solves()[0], set.dp) : null;
        setTimeText(lastShown || T.fmt(0, set.dp));
        applyManual(); renderAll(); renderViz(); hint("");
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", checkAccess); else checkAccess();
})();
