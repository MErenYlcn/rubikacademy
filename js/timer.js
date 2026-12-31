/* Rubik Academy Timer (geliştiricilere özel, deneme)
   Özellik seti ZKT Timer'dan esinlenmiştir (kod ondan alınmamıştır, burada yazılmıştır):
   - Giriş: klavye / dokunmatik (basılı tut–bırak, donma süresi), elle giriş, kablolu timer (Stackmat), GAN akıllı timer
   - WCA incelemesi: ayarlanabilir süre, 8/12 sn sesli/bip uyarı, otomatik +2/DNF, süre bitince otomatik başlat, BLD'de yok
   - Elle faz bölme (çözerken her basış bir fazı kapatır), ısınma modu (kaydetme / PB / eşik altı otomatik kaydet)
   - Oturumlar (yeni, ad değiştir, sil, birleştir), özel küp türleri; 3x3 karıştırması WCA tarzı rastgele durum
   - Renk nötr karıştırma, karıştırmayı düzenle / kilitle / önceki / sonraki, tıklayınca kopyala / sonraki
   - Ayarlanabilir istatistik tablosu ve liste sütunları, ortalama ayrıntısı + kopyala, PB vurgusu, konfeti
   - Grafikler: süre grafiği, süre dağılımı; İstatistik penceresi: seri, 365 gün etkinlik, günlük / saatlik, etkinlik dağılımı
   - Günlük hedef, kısa cross bildirimi (3x3), titreşim, sesler, uzak bağlantı uyumluluğu, tam ekran, hazır arka planlar
   - Kısayollar: Alt+Z son çözümü sil, 1/2/3 OK/+2/DNF, I inceleme, Esc iptal, Alt+2..7/P/M/C/S/O etkinlik
   - csTimer ve bu timer'ın JSON yedeğinden içe aktarma, dışa aktarma
   Veriler bu tarayıcıda saklanır (localStorage). Hesaplamalar: js/timer-core.js */
(function () {
    "use strict";
    var T = window.TimerCore;
    var $ = function (id) { return document.getElementById(id); };
    var LS_DATA = "ra-timer-v1", LS_SET = "ra-timer-set";

    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
    function coarse() { return matchMedia("(pointer: coarse)").matches; }

    /* ---------- ayarlar ---------- */
    var DEF = {
        input: "keyboard",      // keyboard | manual | stackmat | gan
        freeze: 0.3, remoteCompat: false, phases: 1, dp: 2, zeroAfter: false,
        inspection: false, inspTime: 15, inspAlert: "voice", inspAuto: false,
        sounds: true, haptic: true,
        hideTime: false, focus: true, timeSize: 120, scrSize: 22, bg: "aurora", bgMotion: true,
        scrMono: true, scrAlign: "center", scrClick: "none", cn: "none", sub333: "rs",
        statRows: [3, 5, 12, 50, 100], listCols: [5, 12], highlightPb: "color",
        pbConfetti: true, confirmDel: true, shortcutHint: true, shortcutVoice: false,
        warmup: false, warmupAuto: "off", warmupThr: {}, goals: {}
    };
    var set = JSON.parse(JSON.stringify(DEF));
    try {
        var so = JSON.parse(lsGet(LS_SET));
        if (so) { for (var k in DEF) if (k in so) set[k] = so[k]; if (so.manual && !so.input) set.input = "manual"; }
    } catch (e) {}
    set.sub333 = "rs"; // karıştırma türü seçimi yok: 3x3 her zaman WCA (rastgele durum)
    function saveSet() { lsSet(LS_SET, JSON.stringify(set)); }

    /* ---------- veri: oturumlar ---------- */
    var data = null;
    function loadData() {
        try { data = JSON.parse(lsGet(LS_DATA)); } catch (e) { data = null; }
        if (!data || !Array.isArray(data.sessions)) data = { sessions: [], cur: {}, ev: "333", custom: [] };
        data.cur = data.cur || {}; data.custom = data.custom || [];
        T.setCustom(data.custom);
        if (!T.allEvents().some(function (e) { return e.id === data.ev; })) data.ev = "333";
    }
    function saveData() { if (!lsSet(LS_DATA, JSON.stringify(data))) toast("⚠️ Kaydedilemedi: tarayıcı depolaması dolu ya da kapalı."); }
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
    function ev() { return T.eventById(data.ev); }
    function fmt(ms) { return T.fmt(ms, set.dp); }
    function fmtS(r) { return T.fmtSolve(r, set.dp); }

    /* ---------- karıştırma ---------- */
    var scrHist = [], scrIdx = -1, scrLocked = false;
    var rsQueue = [], rsWorker = null, rsBusy = false, rsFailed = false, rsWaiting = false;
    function rsNeeded() { var e = ev(); return !!(e.subs && set.sub333 === "rs" && !rsFailed); }
    function rsFill() {
        if (rsFailed || rsBusy || rsQueue.length >= 4) return;
        if (!rsWorker) {
            try { rsWorker = new Worker("/js/timer-rs-worker.js?v=20270141"); }
            catch (e) { rsFailed = true; return; }
            rsWorker.onmessage = function (m) {
                rsBusy = false;
                if (!m.data.ok) { rsFailed = true; if (rsWaiting) { rsWaiting = false; replaceCurrent(genBase()); } return; }
                rsQueue = rsQueue.concat(m.data.scr);
                if (rsWaiting && rsQueue.length) { rsWaiting = false; replaceCurrent(withCn(rsQueue.shift())); }
                rsFill();
            };
            rsWorker.onerror = function () { rsBusy = false; rsFailed = true; if (rsWaiting) { rsWaiting = false; replaceCurrent(genBase()); } };
        }
        rsBusy = true; rsWorker.postMessage({ n: 2 });
    }
    function withCn(s) { var e = ev(); return (e.subs || e.id === "333oh" || e.id === "222") ? T.colorNeutral(s, set.cn) : s; }
    function genBase() {
        var e = ev();
        if (e.subs) { var sub = e.subs.filter(function (x) { return x.id === set.sub333; })[0]; if (sub && sub.gen) return withCn(sub.gen()); if (sub && sub.id === "rs") return withCn(T.nxn(3, 20)); }
        return withCn(e.gen());
    }
    // WCA resmi karıştırması (cubing.js, js/karistirma.js): her kategori; hazır olana kadar yuva null kalır ("hazırlanıyor")
    var offGen = 0;
    function offId() {
        var e = ev(), id = e.custom ? e.base : e.id;
        if (e.subs && set.sub333 !== "rs") return null;
        return window.Karistirma && Karistirma.ok(id) ? id : null;
    }
    function fillPending(g, s) {
        if (g !== offGen) return; // bu arada kategori / ayar değişti
        for (var i = 0; i < scrHist.length; i++) if (scrHist[i] == null) { scrHist[i] = s; if (i === scrIdx) renderScr(); return; }
    }
    function genScramble() {
        var id = offId();
        if (id) {
            var g = offGen;
            Karistirma.next(id).then(function (s) { fillPending(g, withCn(s)); }, function () { fillPending(g, rsNeeded() ? withCn(T.nxn(3, 20)) : genBase()); });
            return null;
        }
        if (rsNeeded()) {
            rsFill();
            if (rsQueue.length) { var s = rsQueue.shift(); rsFill(); return withCn(s); }
            rsWaiting = true; return null; // hazırlanınca replaceCurrent
        }
        return genBase();
    }
    function replaceCurrent(s) { scrHist[scrIdx] = s; renderScr(); }
    function curScr() { return scrHist[scrIdx] || ""; }
    function nextScramble() {
        if (scrIdx < scrHist.length - 1) scrIdx++;
        else { scrHist.push(genScramble()); if (scrHist.length > 50) { scrHist.shift(); } scrIdx = scrHist.length - 1; }
        renderScr();
    }
    function prevScramble() { if (scrIdx > 0) { scrIdx--; renderScr(); } else toast("Daha eski karıştırma yok."); }
    function resetScrambles() { scrHist = []; scrIdx = -1; rsWaiting = false; offGen++; nextScramble(); }
    function renderScr() {
        var el = $("tmScr"), e = ev(), s = scrHist[scrIdx];
        el.textContent = s == null ? "⏳ WCA karıştırması hazırlanıyor…" : (s || (e.id === "other" || (e.custom && e.base === "none") ? "Bu küp türünde karıştırma yok" : ""));
        el.classList.toggle("mega", !!e.mega);
        el.classList.toggle("locked", scrLocked);
        el.classList.toggle("clickable", set.scrClick !== "none");
        el.style.fontFamily = set.scrMono ? "" : "Inter, sans-serif";
        el.style.textAlign = set.scrAlign;
        el.title = set.scrClick === "copy" ? "Kopyalamak için tıkla" : set.scrClick === "next" ? "Yeni karıştırma için tıkla" : "";
        $("tmLockScr").classList.toggle("on", scrLocked); $("tmLockM").classList.toggle("on", scrLocked);
        $("tmPrev").disabled = scrIdx <= 0; $("tmPrevM").disabled = scrIdx <= 0;
        renderViz();
    }

    /* ---------- süre tutma ---------- */
    // durum: idle | insp | hold | ready | run
    var st = "idle", holdTimer = 0, t0 = 0, raf = 0, inspStart = 0, inspPen = "", alerted = {}, ignoreUp = false, lastShown = null, splits = [], startPending = 0;

    // "12.34" → büyük saniye + küçük ondalık
    function timeHTML(txt) { var m = /^([\d:]+)(\.\d+\+?)$/.exec(txt); return m ? m[1] + '<span class="dec">' + m[2] + "</span>" : esc(txt); }
    function showTime(txt) { $("tmTime").innerHTML = timeHTML(txt); }
    function setTimeText(txt, cls) { var el = $("tmTime"); el.innerHTML = timeHTML(txt); el.className = "tm-time" + (cls ? " " + cls : ""); }
    function idleText() { return set.zeroAfter || !lastShown ? fmt(0) : lastShown; }
    function setSolving(on) {
        document.body.classList.toggle("tm-solving", on && set.focus);
        document.body.classList.toggle("tm-hidetime", on && set.hideTime && st === "run");
        document.body.classList.toggle("tm-running", on);
    }
    function vibrate(ms) { if (set.haptic && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
    function inspLimit() { return Math.max(1, +set.inspTime || 15) * 1000; }
    function useInsp() { return set.inspection && ev().insp && !ev().bld && set.input !== "manual"; }

    function inspTick() {
        if (!inspStart || st === "run" || st === "idle") return;
        var el = performance.now() - inspStart, lim = inspLimit(), left = Math.ceil((lim - el) / 1000);
        if (lim >= 9000 && el >= lim - 7000 && !alerted[8]) { alerted[8] = 1; inspAlert(8); }
        if (lim >= 13000 && el >= lim - 3000 && !alerted[12]) { alerted[12] = 1; inspAlert(12); }
        if (set.inspAuto && el >= lim && st === "insp") { startRun(); return; }
        var txt = left > 0 ? String(left) : (el <= lim + 2000 ? "+2" : "DNF");
        if (st === "insp") setTimeText(txt, "insp"); else $("tmTime").textContent = txt;
        raf = requestAnimationFrame(inspTick);
    }
    function runTick() {
        if (st !== "run") return;
        var ms = performance.now() - t0;
        showTime(fmt(ms));
        if (set.phases > 1) $("tmPhase").textContent = "Faz " + (splits.length + 1) + " / " + set.phases;
        raf = requestAnimationFrame(runTick);
    }

    function press() {
        if (set.input === "manual" || modalOpen()) return;
        if (st === "run") {
            if (hwActive()) return; // donanım timer'ı kendisi durdurur
            if (set.phases > 1 && splits.length < set.phases - 1) { splits.push(Math.round(performance.now() - t0)); vibrate(15); ignoreUp = true; return; }
            stopRun(); ignoreUp = true; return;
        }
        if (startPending) { clearTimeout(startPending); startPending = 0; st = "ready"; return; } // uzak bağlantı: tekrar basış
        if (hwActive()) return; // donanım timer'ında başlatma timer'ın kendisinden gelir
        if (st === "idle" && useInsp()) return; // bırakınca inceleme
        if (st !== "idle" && st !== "insp") return;
        st = "hold";
        setTimeText(inspStart ? $("tmTime").textContent : idleText(), "hold");
        clearTimeout(holdTimer);
        holdTimer = setTimeout(function () {
            if (st !== "hold") return;
            st = "ready";
            $("tmTime").className = "tm-time ready";
            if (!inspStart) showTime(fmt(0));
        }, Math.max(0, set.freeze * 1000));
    }
    function release() {
        if (ignoreUp) { ignoreUp = false; return; }
        if (set.input === "manual" || modalOpen()) return;
        if (st === "idle" && useInsp()) { startInsp(); return; }
        if (hwActive()) return;
        if (st === "hold") {
            clearTimeout(holdTimer);
            if (inspStart) { st = "insp"; $("tmTime").className = "tm-time insp"; }
            else { st = "idle"; setTimeText(idleText()); }
            return;
        }
        if (st === "ready") {
            if (set.remoteCompat) { // uzak masaüstü: bırakma, otomatik tekrar eden tuşla gelmiş olabilir
                startPending = setTimeout(function () { startPending = 0; if (st === "ready") startRun(); }, 90);
                return;
            }
            startRun();
        }
    }
    function startInsp() {
        st = "insp"; inspStart = performance.now(); alerted = {};
        setSolving(true); cancelAnimationFrame(raf); inspTick();
    }
    function startRun(at) {
        cancelAnimationFrame(raf);
        inspPen = inspStart ? T.inspPenalty(performance.now() - inspStart, inspLimit()) : "";
        st = "run"; t0 = at || performance.now(); inspStart = 0; splits = [];
        setTimeText(fmt(0)); setSolving(true); vibrate(20);
        $("tmPhase").textContent = "";
        runTick();
    }
    function stopRun(hwMs) {
        var ms = hwMs != null ? hwMs : Math.round(performance.now() - t0);
        cancelAnimationFrame(raf);
        st = "idle"; setSolving(false); vibrate(40);
        $("tmPhase").textContent = "";
        var r = { t: ms, pen: inspPen, scr: curScr(), d: Date.now() };
        if (splits.length) { var ph = [], prev = 0; splits.concat([ms]).forEach(function (x) { ph.push(Math.max(0, x - prev)); prev = x; }); r.ph = ph; }
        if (hwMs != null) r.hw = set.input;
        addSolve(r);
        inspPen = ""; splits = [];
    }
    function cancelAll() {
        clearTimeout(holdTimer); clearTimeout(startPending); startPending = 0; cancelAnimationFrame(raf);
        var wasRun = st === "run";
        st = "idle"; inspStart = 0; inspPen = ""; splits = []; setSolving(false); $("tmPhase").textContent = "";
        setTimeText(idleText());
        if (wasRun) toast("Çözüm iptal edildi (kaydedilmedi).");
    }

    /* ---------- sesler ---------- */
    var actx = null;
    function beep(freq, dur) {
        if (!set.sounds) return;
        try {
            actx = actx || new (window.AudioContext || window.webkitAudioContext)();
            var o = actx.createOscillator(), g = actx.createGain();
            o.frequency.value = freq; o.connect(g); g.connect(actx.destination);
            g.gain.setValueAtTime(0.18, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
            o.start(); o.stop(actx.currentTime + dur);
        } catch (e) {}
    }
    function say(text) {
        if (!set.sounds || !window.speechSynthesis) return false;
        try { var u = new SpeechSynthesisUtterance(text); u.lang = "tr-TR"; u.rate = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); return true; } catch (e) { return false; }
    }
    function inspAlert(n) {
        if (set.inspAlert === "off" || !set.sounds) return;
        if (set.inspAlert === "voice" && say(n + " saniye")) return;
        beep(n === 8 ? 880 : 1180, 0.18); if (n === 12) setTimeout(function () { beep(1180, 0.18); }, 220);
    }

    /* ---------- donanım timer'ı (Stackmat / GAN) ---------- */
    var hwOn = false;
    function hwActive() { return (set.input === "stackmat" || set.input === "gan") && hwOn; }
    function hwSetup() {
        var H = window.HwTimer;
        $("tmHwBtn").hidden = !(set.input === "stackmat" || set.input === "gan");
        if (!H) return;
        H.on(function (type, d) {
            if (!(set.input === "stackmat" || set.input === "gan")) return;
            if (type === "status") { hwOn = !!d.on; $("tmHwBtn").textContent = d.on ? (set.input === "gan" ? "GAN bağlı" : "Stackmat bağlı") : "Bağlan"; hint(d.msg || ""); }
            else if (type === "ready") { if (st === "idle" || st === "insp") $("tmTime").className = "tm-time ready"; }
            else if (type === "start") { if (st !== "run") startRun(); }
            else if (type === "tick") { if (st === "run") { cancelAnimationFrame(raf); showTime(fmt(d)); } }
            else if (type === "stop") { if (st === "run") stopRun(d); }
            else if (type === "reset") { if (st === "idle") setTimeText(fmt(0)); }
        });
    }
    function hwConnect() {
        var H = window.HwTimer; if (!H) { toast("Donanım timer modülü yüklenemedi."); return; }
        H.connect(set.input === "gan" ? "gan" : "stackmat");
    }

    /* ---------- çözüm ekleme / düzenleme ---------- */
    var pendingWarm = null;
    function addSolve(r) {
        var list = solves(), before = T.stats(list, set.statRows), prev = list[0], v = T.val(r);
        var isPbSingle = list.length > 0 && v !== Infinity && (before.best == null || v < before.best);
        var shown = fmtS(r);
        if (set.warmup) {
            var thr = set.warmupThr[data.ev];
            var auto = (set.warmupAuto === "pb" && isPbSingle) || (set.warmupAuto === "threshold" && v !== Infinity && thr > 0 && (v <= thr * 1000 || isPbSingle));
            if (!auto) {
                pendingWarm = r; lastShown = shown; setTimeText(shown, isPbSingle ? "pb" : "");
                $("tmSub").innerHTML = '<span class="tm-chip warm">Isınma · kaydedilmedi <button type="button" class="btn' + (isPbSingle ? " primary" : "") + '" id="tmWarmSave">' + (isPbSingle ? "PB · Kaydet" : "Kaydet") + "</button></span>";
                $("tmWarmSave").onclick = function () { if (pendingWarm) { var x = pendingWarm; pendingWarm = null; commitSolve(x, solves()[0]); toast("Kaydedildi."); } };
                if (!scrLocked) nextScramble();
                return;
            }
        }
        pendingWarm = null;
        commitSolve(r, prev, before);
    }
    function commitSolve(r, prev, before) {
        var list = solves(); before = before || T.stats(list, set.statRows);
        list.unshift(r); saveData(); window.raPracticed && window.raPracticed();
        var after = T.stats(list, set.statRows), v = T.val(r);
        lastShown = fmtS(r);
        var pb = [];
        if (list.length > 1 && v !== Infinity && (before.best == null || v < before.best)) pb.push("Tek");
        after.rows.forEach(function (row, i) {
            var b = before.rows[i];
            if (row.cur != null && row.cur !== Infinity && row.cur === row.best && b && b.best != null && row.cur < b.best) pb.push(row.name);
        });
        setTimeText(set.zeroAfter ? fmt(0) : lastShown, pb.length && !set.zeroAfter ? "pb" : "");
        var sub = "";
        if (prev && v !== Infinity && T.val(prev) !== Infinity) {
            var d = v - T.val(prev);
            sub += '<span class="tm-chip ' + (d > 0 ? "up" : "down") + '">' + (d > 0 ? "+" : "−") + fmt(Math.abs(d)) + "</span>";
        }
        if (r.pen) sub += '<span class="tm-chip">' + (r.pen === "dnf" ? "İnceleme aşıldı · DNF" : "İnceleme · +2") + "</span>";
        if (r.ph) sub += '<span class="tm-chip">' + r.ph.map(function (x) { return fmt(x); }).join(" · ") + "</span>";
        if (pb.length) sub += '<span class="tm-chip pb">🏆 Yeni PB · ' + pb.join(", ") + "</span>";
        $("tmSub").innerHTML = sub;
        shortcutHint(r.scr);
        if (pb.length && set.pbConfetti) confetti();
        if (!scrLocked) nextScramble();
        renderAll();
    }
    function shortcutHint(scr) {
        var e = ev(); $("tmShort").textContent = "";
        if (!set.shortcutHint || !window.CrossSolver || !(e.subs) || !scr) return;
        var base = scr.replace(/\s+(z2|z'|z|x'|x|x2|y|y'|y2)$/, "");
        var L = T.crossLengths(base, window.CrossSolver); if (!L) return;
        var faces = set.cn === "six" ? ["U", "D", "F", "B", "R", "L"] : set.cn === "dual" ? ["U", "D"] : ["U"];
        var best = null; faces.forEach(function (f) { if (L[f] != null && (best == null || L[f] < L[best])) best = f; });
        var lim = set.cn === "six" ? 3 : 4;
        if (best == null || L[best] > lim) return;
        var msg = "Az önceki karıştırmada " + L[best] + " hamlelik " + T.ROT[best].name + " cross vardı";
        $("tmShort").textContent = msg;
        if (set.shortcutVoice) say(L[best] + " hamlelik " + T.ROT[best].name + " cross vardı");
    }
    function setPen(r, pen) {
        r.pen = r.pen === pen ? "" : pen;
        saveData(); if (r === solves()[0]) { lastShown = fmtS(r); setTimeText(idleText()); $("tmSub").innerHTML = ""; }
        renderAll();
    }
    function delSolve(r, after) {
        if (set.confirmDel) { ask({ title: "Süre silinsin mi?", text: fmtS(r) + " kalıcı olarak silinecek.", ok: "Sil", danger: true }).then(function (y) { if (y) { doDel(r); if (after) after(); } }); return; }
        doDel(r); if (after) after();
    }
    function doDel(r) {
        var list = solves(), i = list.indexOf(r);
        if (i < 0) return false;
        list.splice(i, 1); saveData();
        if (i === 0) { lastShown = list[0] ? fmtS(list[0]) : null; setTimeText(idleText()); $("tmSub").innerHTML = ""; $("tmShort").textContent = ""; }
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
    function applyInput() {
        var man = set.input === "manual";
        $("tmManual").hidden = !man; $("tmTime").hidden = man;
        $("tmManualBtn").classList.toggle("on", man);
        $("tmInput").value = set.input; syncSelects();
        hwSetup();
        if (set.input === "stackmat" && window.HwTimer && !hwOn) HwTimer.auto();
        hint("");
        if (man && !coarse()) setTimeout(function () { $("tmManualIn").focus(); }, 0);
    }
    function defaultHint() {
        if (set.input === "manual") return "Süreyi yaz, Enter'a bas (12.34 · 1234 · 1:02.50 · DNF · 12.34+ = +2)";
        if (set.input === "stackmat") return hwOn ? "Kablolu timer bağlı: ellerini timer'a koy" : "Kablolu timer'ı ses kablosuyla bağla, “Bağlan”a bas";
        if (set.input === "gan") return hwOn ? "GAN timer bağlı: ellerini timer'a koy" : "“Bağlan”a basıp GAN timer'ı seç";
        if (coarse()) return useInsp() ? "Dokun: incelemeyi başlat · sonra basılı tut, bırak" : "Süre alanına basılı tut, bırakınca başlar · durdurmak için dokun";
        return useInsp() ? "Boşluk: incelemeyi başlat · sonra basılı tut, bırak" : "Boşluğa basılı tut, yeşil olunca bırak · durdurmak için herhangi bir tuş";
    }
    function hint(s) { $("tmHint").textContent = s || defaultHint(); }

    /* ---------- çizimler ---------- */
    function renderAll() { renderList(); renderStats(); renderGoal(); renderWarm(); renderChart(); applyLook(); }
    var BG = { none: "Yok", aurora: "Kuzey Işığı", galaxy: "Galaksi", horizon: "Neon Ufuk", liquid: "Akışkan", bokeh: "Bokeh" };
    function applyLook() {
        var r = document.documentElement.style;
        r.setProperty("--time-size", set.timeSize + "px"); r.setProperty("--scr-size", set.scrSize + "px");
        document.body.setAttribute("data-bg", set.bg); document.body.classList.toggle("tm-bgstill", !set.bgMotion);
    }
    function renderWarm() { $("tmWarmBtn").classList.toggle("on", !!set.warmup); $("tmWarmNote").hidden = !set.warmup;
        $("tmWarmNote").textContent = set.warmupAuto === "pb" ? "Isınma açık. Sadece PB'ler kaydedilir." : set.warmupAuto === "threshold" && set.warmupThr[data.ev] ? "Isınma açık. " + set.warmupThr[data.ev] + " sn ve altı kaydedilir." : "Isınma açık. Çözümler kaydedilmez."; }
    function renderGoal() {
        var g = +set.goals[data.ev] || 0, box = $("tmGoal");
        if (!g) { box.hidden = true; return; }
        var today = T.dayKey(Date.now()), n = 0;
        sessionsOf(data.ev).forEach(function (s) { s.solves.forEach(function (r) { if (r.d && T.dayKey(r.d) === today) n++; }); });
        box.hidden = false;
        $("tmGoalT").textContent = ev().name + " · bugün " + n + "/" + g + " çözüm" + (n >= g ? " · 🎯 Hedefe ulaşıldı!" : "");
        $("tmGoalBar").style.width = Math.min(100, n / g * 100) + "%";
        $("tmGoalP").textContent = Math.min(100, Math.round(n / g * 100)) + "%";
    }

    var LIST_MAX = 300, listFilter = "all";
    function renderList() {
        var list = solves(), box = $("tmList");
        $("tmListCount").textContent = list.length ? list.length + " çözüm" : "";
        if (!list.length) { box.innerHTML = '<div class="tm-empty"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M32 14 48 22v18L32 48 16 40V22z"/><path d="M16 22l16 8 16-8M32 30v18"/><path d="M24 18l16 8M40 18 24 26" opacity=".5"/><path d="M10 30a22 10 0 0 0 44 4M54 30a22 10 0 0 0-44-4" stroke-dasharray="3 4"/></svg>Henüz çözüm yok</div>'; return; }
        var vals = list.map(T.val), pbs = {}, run = Infinity;
        for (var j = list.length - 1; j >= 0; j--) if (vals[j] < run) { run = vals[j]; pbs[j] = 1; }
        var cols = set.listCols || [];
        var html = '<table class="tm-list"><thead><tr><th></th><th>Süre</th>' + cols.map(function (n) { return "<th>" + T.winName(n) + "</th>"; }).join("") + "</tr></thead><tbody>";
        var shown = 0;
        for (var i = 0; i < list.length && shown < LIST_MAX; i++) {
            var r = list[i];
            if (listFilter === "p2" && r.pen !== "+2") continue;
            if (listFilter === "dnf" && r.pen !== "dnf") continue;
            if (listFilter === "note" && !r.c) continue;
            shown++;
            var pbc = pbs[i] && set.highlightPb !== "off" ? (set.highlightPb === "bold" ? "pbb" : "pb") : "";
            html += '<tr data-i="' + i + '"><td class="n">' + (list.length - i) + '</td><td class="' + pbc + '">' + esc(fmtS(r)) + (r.c ? " 📝" : "") + "</td>";
            cols.forEach(function (n) { html += '<td class="a" data-avg="' + n + '">' + fmt(T.aoAt(vals, i, n)) + "</td>"; });
            html += "</tr>";
        }
        html += "</tbody></table>";
        if (!shown) html = '<div class="tm-empty">Bu filtrede çözüm yok.</div>';
        else if (shown >= LIST_MAX) html += '<div class="tm-empty">İlk ' + LIST_MAX + " çözüm gösteriliyor.</div>";
        box.innerHTML = html;
    }
    function renderStats() {
        var s = T.stats(solves(), set.statRows);
        var pref = s.rows.filter(function (r) { return r.n === 5 || r.n === 12 || r.n === 100; });
        if (pref.length < 3) pref = pref.concat(s.rows.filter(function (r) { return r.n !== 3 && pref.indexOf(r) < 0; })).slice(0, 3);
        var tiles = pref.slice(0, 3).map(function (r) { return '<div class="tm-tile" data-avg="' + r.n + '"><small>' + r.name + "</small><b>" + fmt(r.cur) + "</b></div>"; }).join("");
        var tilesHtml = tiles + '<div class="tm-tile"><small>Ortalama</small><b>' + fmt(s.mean) + "</b></div>";
        var tm = $("tmTilesM"); if (tm) tm.innerHTML = tilesHtml;
        var html = '<div class="tm-tiles">' + tilesHtml + "</div>";
        html += '<table class="tm-stats"><thead><tr><th></th><th>Şu an</th><th>En iyi</th></tr></thead><tbody>';
        var last = solves()[0];
        html += "<tr><td>Tek</td><td>" + (last ? esc(fmtS(last)) : "-") + '</td><td class="best">' + fmt(s.best) + "</td></tr>";
        s.rows.forEach(function (r) { html += '<tr data-avg="' + r.n + '" class="clk"><td>' + r.name + "</td><td>" + fmt(r.cur) + '</td><td class="best">' + fmt(r.best) + "</td></tr>"; });
        html += "</tbody></table>";
        html += '<div class="tm-count">Çözüm: ' + s.solved + "/" + s.count + " · Ortalama: " + fmt(s.mean) + " · En kötü: " + fmt(s.worst) + "</div>";
        $("tmStats").innerHTML = html;
    }

    var FACE_COL = { U: "#ffffff", R: "#e53935", F: "#43a047", D: "#fdd835", L: "#fb8c00", B: "#1e88e5" };
    function cubeNet(n, scr) {
        if (!window.Cube) return "";
        var c;
        try { c = new Cube(); var s = (scr || "").trim(); if (s) c.move(s); } catch (e) { return ""; }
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
    // karıştırma görseli (sağ alt modül)
    function renderViz() {
        var box = $("tmViz"), e = ev(), sc = (curScr() || "").replace(/\s+(z2|z'|z|x'|x|x2)$/, "");
        box.innerHTML = e.viz && /^[URFDLB'2\s]*$/.test(sc) ? cubeNet(e.viz, sc) : '<div class="tm-empty">Bu karıştırma için görsel yok.</div>';
    }
    // grafik modülü: süre grafiği / dağılım
    var chartMode = "chart";
    function renderChart() {
        var box = $("tmChartBox"); if (!box || !box.offsetParent) return;
        $("tmCh_chart").classList.toggle("on", chartMode === "chart"); $("tmCh_dist").classList.toggle("on", chartMode === "dist");
        box.innerHTML = '<canvas class="tm-chart" id="tmChart"></canvas>';
        if (chartMode === "chart") drawChart($("tmChart"), solves()); else drawDist($("tmChart"), solves());
    }
    function chartCtx(cv) {
        var rect = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
        cv.width = Math.max(1, rect.width * dpr); cv.height = Math.max(1, rect.height * dpr);
        var g = cv.getContext("2d"); g.scale(dpr, dpr);
        var cs = getComputedStyle(document.documentElement);
        return { g: g, W: rect.width, H: rect.height, txt: cs.getPropertyValue("--text-soft").trim() || "#888", acc: cs.getPropertyValue("--ui-accent").trim() || "#6c5ce7", grid: cs.getPropertyValue("--card-border").trim() || "#333" };
    }
    function shortT(v) { return fmt(v).replace(/\.(\d)\d*$/, ".$1"); }
    function drawChart(cv, src) {
        var list = src.slice(0, 100).reverse(), vals = list.map(T.val), c = chartCtx(cv), g = c.g, W = c.W, H = c.H;
        var ok = vals.filter(function (x) { return x !== Infinity; });
        if (ok.length < 2) { g.fillStyle = c.txt; g.font = "600 13px Inter"; g.textAlign = "center"; g.fillText("Grafik için en az 2 süre gerekli.", W / 2, H / 2); return; }
        var lo = Math.min.apply(null, ok), hi = Math.max.apply(null, ok), pad = (hi - lo) * 0.1 || 500; lo = Math.max(0, lo - pad); hi += pad;
        var L = 44, R = 8, Tp = 8, B = 16;
        function X(i) { return L + (W - L - R) * (list.length === 1 ? 0.5 : i / (list.length - 1)); }
        function Y(v) { return Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo)); }
        g.strokeStyle = c.grid; g.lineWidth = 1; g.fillStyle = c.txt; g.font = "600 10.5px JetBrains Mono, monospace"; g.textAlign = "right"; g.textBaseline = "middle";
        for (var k = 0; k <= 3; k++) { var v = lo + (hi - lo) * k / 3, y = Y(v); g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillText(shortT(v), L - 5, y); }
        g.strokeStyle = c.acc; g.globalAlpha = 0.45; g.lineWidth = 1.5; g.beginPath(); var started = false;
        vals.forEach(function (v, i) { if (v === Infinity) { started = false; return; } if (!started) { g.moveTo(X(i), Y(v)); started = true; } else g.lineTo(X(i), Y(v)); });
        g.stroke(); g.globalAlpha = 1;
        g.fillStyle = c.acc; vals.forEach(function (v, i) { if (v !== Infinity) { g.beginPath(); g.arc(X(i), Y(v), 2.2, 0, 7); g.fill(); } });
        var rev = vals.slice().reverse(), n = vals.length;
        g.strokeStyle = "#f59e0b"; g.lineWidth = 2.2; g.beginPath(); started = false;
        for (var i = 4; i < n; i++) { var a = T.aoN(rev.slice(n - 1 - i, n - 1 - i + 5), 5); if (a == null || a === Infinity) { started = false; continue; } if (!started) { g.moveTo(X(i), Y(a)); started = true; } else g.lineTo(X(i), Y(a)); }
        g.stroke();
        g.fillStyle = c.txt; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = "700 10.5px Inter";
        g.fillText("● tek", L + 4, H - 3); g.fillStyle = "#f59e0b"; g.fillText("— ao5", L + 44, H - 3);
    }
    // süre dağılımı: 1 sn'lik (ya da uygun) kutular
    function drawDist(cv, src) {
        var vals = src.map(T.val).filter(function (x) { return x !== Infinity; }), c = chartCtx(cv), g = c.g, W = c.W, H = c.H;
        if (vals.length < 3) { g.fillStyle = c.txt; g.font = "600 13px Inter"; g.textAlign = "center"; g.fillText("Dağılım için en az 3 süre gerekli.", W / 2, H / 2); return; }
        vals.sort(function (a, b) { return a - b; });
        var lo = vals[Math.floor(vals.length * 0.02)], hi = vals[Math.ceil(vals.length * 0.98) - 1];
        var span = Math.max(1, hi - lo), steps = [100, 200, 250, 500, 1000, 2000, 5000, 10000, 30000, 60000], bw = steps[steps.length - 1];
        for (var i = 0; i < steps.length; i++) if (span / steps[i] <= 14) { bw = steps[i]; break; }
        var start = Math.floor(lo / bw) * bw, nb = Math.max(1, Math.ceil((hi - start + 1) / bw)), bins = new Array(nb).fill(0);
        vals.forEach(function (v) { var b = Math.floor((v - start) / bw); if (b < 0) b = 0; if (b >= nb) b = nb - 1; bins[b]++; });
        var mx = Math.max.apply(null, bins), L = 8, R = 8, Tp = 14, B = 18, bwPx = (W - L - R) / nb;
        g.font = "600 10px JetBrains Mono, monospace"; g.textAlign = "center";
        bins.forEach(function (n, k) {
            var h = (H - Tp - B) * n / mx, x = L + k * bwPx;
            g.fillStyle = c.acc; g.globalAlpha = 0.85; g.fillRect(x + 2, H - B - h, Math.max(1, bwPx - 4), h); g.globalAlpha = 1;
            g.fillStyle = c.txt; if (n) g.fillText(n, x + bwPx / 2, H - B - h - 3);
            if (nb <= 8 || k % 2 === 0) g.fillText(shortT(start + k * bw), x + bwPx / 2, H - 4);
        });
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
    function modalOpen() { return !!document.querySelector(".tm-modal.open, .tm-dd-menu"); }

    /* ---------- özel açılır menü: tarayıcının düz <select> listesi yerine ----------
       <select> değerin kaynağı olarak kalır (gizli); seçimde "change" olayı tetiklenir. */
    var CHEV = '<svg class="tm-dd-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    var CHECK = '<svg class="tm-dd-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    var ddOpen = null;
    function enhanceSelect(sel) {
        if (sel._dd) { sel._dd.sync(); return; }
        var wrap = document.createElement("span"), btn = document.createElement("button");
        wrap.className = "tm-dd" + (sel.classList.contains("tm-sel") ? " pill" : sel.closest("h3") ? " mini" : " box");
        if (sel.id) wrap.setAttribute("data-for", sel.id);
        btn.type = "button"; btn.className = "tm-dd-btn"; btn.setAttribute("aria-haspopup", "listbox");
        if (sel.getAttribute("aria-label")) btn.setAttribute("aria-label", sel.getAttribute("aria-label"));
        if (sel.title) btn.title = sel.title;
        sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(btn); wrap.appendChild(sel);
        sel.style.display = "none";
        function sync() { var o = sel.options[sel.selectedIndex]; btn.innerHTML = '<span class="tm-dd-v">' + esc(o ? o.textContent : "") + "</span>" + CHEV; }
        btn.addEventListener("click", function (e) { e.stopPropagation(); if (ddOpen && ddOpen.sel === sel) closeDD(); else openDD(sel, btn); });
        sel._dd = { sync: sync }; sync();
    }
    function syncSelects() { document.querySelectorAll("select").forEach(function (x) { if (x._dd) x._dd.sync(); }); }
    function closeDD() {
        if (!ddOpen) return;
        ddOpen.menu.remove(); ddOpen.btn.classList.remove("open"); ddOpen.btn.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", ddOutside, true); document.removeEventListener("keydown", ddKey, true);
        window.removeEventListener("resize", closeDD); window.removeEventListener("scroll", ddScroll, true);
        ddOpen = null;
    }
    function ddOutside(e) { if (ddOpen && !ddOpen.menu.contains(e.target) && !ddOpen.btn.contains(e.target)) { e.stopPropagation(); closeDD(); } }
    function ddScroll(e) { if (ddOpen && !ddOpen.menu.contains(e.target)) closeDD(); }
    function ddKey(e) {
        if (!ddOpen) return;
        var items = [].slice.call(ddOpen.menu.querySelectorAll(".tm-dd-opt")), i = items.indexOf(document.activeElement);
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); var b = ddOpen.btn; closeDD(); b.focus(); }
        else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); var n = items[Math.max(0, Math.min(items.length - 1, (i < 0 ? 0 : i + (e.key === "ArrowDown" ? 1 : -1))))]; if (n) n.focus(); }
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); if (i >= 0) items[i].click(); }
        else if (e.key === "Tab") closeDD();
        else e.stopPropagation();
    }
    function openDD(sel, btn) {
        closeDD();
        var menu = document.createElement("div"); menu.className = "tm-dd-menu"; menu.setAttribute("role", "listbox");
        [].forEach.call(sel.options, function (o, k) {
            var it = document.createElement("button"); it.type = "button"; it.className = "tm-dd-opt" + (k === sel.selectedIndex ? " on" : "") + (o.value === "__new" ? " act" : "");
            it.setAttribute("role", "option"); it.setAttribute("aria-selected", k === sel.selectedIndex ? "true" : "false");
            it.innerHTML = "<span>" + esc(o.textContent) + "</span>" + (k === sel.selectedIndex ? CHECK : "");
            it.onclick = function () {
                closeDD();
                if (sel.selectedIndex !== k || o.value === "__new") { sel.selectedIndex = k; sel._dd.sync(); sel.dispatchEvent(new Event("change", { bubbles: true })); }
                btn.blur();
            };
            menu.appendChild(it);
        });
        document.body.appendChild(menu);
        var r = btn.getBoundingClientRect(), mw = Math.max(r.width, menu.offsetWidth), vw = innerWidth, vh = innerHeight;
        var left = Math.min(Math.max(8, r.left), vw - mw - 8), below = vh - r.bottom - 8, above = r.top - 8;
        menu.style.minWidth = r.width + "px"; menu.style.left = left + "px";
        if (below >= Math.min(menu.offsetHeight, 260) || below >= above) { menu.style.top = (r.bottom + 6) + "px"; menu.style.maxHeight = Math.max(140, below - 6) + "px"; }
        else { menu.style.maxHeight = Math.max(140, above - 6) + "px"; menu.style.top = Math.max(8, r.top - 6 - Math.min(menu.offsetHeight, above - 6)) + "px"; menu.classList.add("up"); }
        btn.classList.add("open"); btn.setAttribute("aria-expanded", "true");
        ddOpen = { sel: sel, btn: btn, menu: menu };
        var cur = menu.querySelector(".on"); if (cur) { cur.scrollIntoView({ block: "nearest" }); cur.focus({ preventScroll: true }); }
        setTimeout(function () { document.addEventListener("pointerdown", ddOutside, true); document.addEventListener("keydown", ddKey, true); window.addEventListener("resize", closeDD); window.addEventListener("scroll", ddScroll, true); }, 0);
    }
    function openM(id) { $(id).classList.add("open"); }
    function closeM(id) { closeDD(); $(id).classList.remove("open"); }
    function dlg(html) { closeDD(); var d = $("tmDlg"); d.innerHTML = html; d.querySelectorAll("select").forEach(enhanceSelect); var x = d.querySelector("[data-x]"); if (x) x.onclick = function () { closeM("tmM"); }; openM("tmM"); return d; }
    function head(t) { return "<h2>" + t + '<span class="sp"></span><button type="button" class="btn" data-x aria-label="Kapat">✕</button></h2>'; }
    // Tarayıcının confirm/prompt pencereleri yerine sayfanın tasarımına uygun pencere.
    // o: {title, text, input (bool), value, max, ok, cancel, danger} → Promise (onay: true/false, metin: string/null)
    function ask(o) {
        return new Promise(function (res) {
            var d = $("tmAskDlg"), M = $("tmAskM");
            d.innerHTML = "<h3>" + esc(o.title) + "</h3>" + (o.text ? "<p>" + esc(o.text) + "</p>" : "") +
                (o.input ? '<input id="tmAskIn" autocomplete="off" maxlength="' + (o.max || 60) + '" value="' + esc(o.value || "") + '"' + (o.mono ? ' class="mono" dir="ltr"' : "") + ">" : "") +
                '<div class="tm-ask-act"><button type="button" class="btn" data-c>' + esc(o.cancel || "Vazgeç") + '</button><button type="button" class="btn ' + (o.danger ? "dangerf" : "primary") + '" data-o>' + esc(o.ok || "Tamam") + "</button></div>";
            var closed = false;
            function done(v) { if (closed) return; closed = true; M.classList.remove("open"); document.removeEventListener("keydown", key, true); M.onclick = null; res(v); }
            function no() { done(o.input ? null : false); }
            function ok() { done(o.input ? $("tmAskIn").value : true); }
            function key(e) {
                if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); no(); }
                else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); ok(); }
                else e.stopPropagation();
            }
            d.querySelector("[data-c]").onclick = no; d.querySelector("[data-o]").onclick = ok;
            M.onclick = function (e) { if (e.target === M) no(); };
            M.classList.add("open"); document.addEventListener("keydown", key, true);
            setTimeout(function () { var i = $("tmAskIn"); if (i) { i.focus(); i.select(); } else d.querySelector("[data-o]").focus(); }, 0);
        });
    }
    function toast(s) { var t = $("tmToast"); t.textContent = s; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove("show"); }, 2400); }
    function copy(s) { (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(function () { toast("Kopyalandı."); }, function () { ask({ title: "Kopyala", text: "Panoya kopyalanamadı, metni seçip kopyala.", input: true, value: s, max: 5000, mono: true, ok: "Kapat", cancel: "Kapat" }); }); }

    function openSolve(i) {
        var list = solves(), r = list[i]; if (!r) return;
        var d = new Date(r.d || Date.now());
        // önceki 12 çözüme göre durum
        var prev = list.slice(i + 1, i + 13).map(T.val).filter(function (x) { return x !== Infinity; }), standing = "";
        var v = T.val(r);
        if (v !== Infinity && prev.length >= 3) {
            var mean = prev.reduce(function (a, b) { return a + b; }, 0) / prev.length, df = (v - mean) / 1000;
            var allPrev = list.slice(i + 1).map(T.val);
            if (allPrev.length && v < Math.min.apply(null, allPrev)) standing = "🏆 Kişisel rekor";
            else standing = "Önceki " + prev.length + " çözümünün ortalamasından " + Math.abs(df).toFixed(2) + " sn " + (df < 0 ? "hızlı" : "yavaş");
        }
        var html = head("Çözüm #" + (list.length - i)) +
            '<div class="tm-detail-t" dir="ltr">' + esc(fmtS(r)) + "</div>" +
            '<div style="color:var(--text-soft);font-size:13px;margin:4px 0 12px">' + d.toLocaleString("tr-TR") + " · " + esc(T.eventById(curSession().ev).name) + (r.hw ? " · " + (r.hw === "gan" ? "GAN timer" : "Stackmat") : "") + (standing ? "<br>" + standing : "") + "</div>" +
            '<div class="tm-chips"><button type="button" class="btn' + (!r.pen ? " on" : "") + '" data-p="">OK</button><button type="button" class="btn' + (r.pen === "+2" ? " on" : "") + '" data-p="+2">+2</button><button type="button" class="btn' + (r.pen === "dnf" ? " on" : "") + '" data-p="dnf">DNF</button></div>' +
            (r.ph ? "<h4>Faz kırılımı</h4><div class=\"tm-detail-s\" dir=\"ltr\">" + r.ph.map(function (x, k) { return "Faz " + (k + 1) + ": " + fmt(x); }).join("\n") + "</div><p style=\"color:var(--text-soft);font-size:12px\">Süreler basışların anlarında ölçülür; tepki süren de dahildir.</p>" : "") +
            "<h4>Karıştırma</h4><div class=\"tm-detail-s\" dir=\"ltr\">" + esc(r.scr || "—") + "</div>" +
            '<h4>Not</h4><textarea id="tmNote" maxlength="300" placeholder="Bu çözümle ilgili not (ör. PLL atlandı)">' + esc(r.c || "") + "</textarea>" +
            '<div class="tm-dlg-actions"><button type="button" class="btn" data-copy>Kopyala</button><button type="button" class="btn" data-use>Bu karıştırmayı kullan</button><span style="flex:1"></span><button type="button" class="btn danger" data-del>Sil</button></div>';
        var dl = dlg(html);
        dl.querySelectorAll("[data-p]").forEach(function (b) { b.onclick = function () { r.pen = b.getAttribute("data-p"); saveData(); if (r === solves()[0]) { lastShown = fmtS(r); setTimeText(idleText()); } renderAll(); openSolve(i); }; });
        $("tmNote").onchange = function () { r.c = this.value.slice(0, 300) || undefined; saveData(); renderList(); };
        dl.querySelector("[data-copy]").onclick = function () { copy(fmtS(r) + "   " + (r.scr || "") + (r.ph ? "\n" + r.ph.map(function (x) { return fmt(x); }).join(" / ") : "")); };
        dl.querySelector("[data-use]").onclick = function () { if (r.scr) { scrHist.splice(scrIdx + 1, 0, r.scr); scrIdx++; renderScr(); closeM("tmM"); toast("Karıştırma yüklendi."); } };
        dl.querySelector("[data-del]").onclick = function () { delSolve(r, function () { closeM("tmM"); }); };
    }
    function openAvg(n, from) {
        var list = solves().slice(from || 0);
        if (list.length < n) return;
        var det = T.avgDetail(list, n), name = T.winName(n);
        var lines = det.items.map(function (x, k) { var t = fmtS(x.r); return (k + 1) + ". " + (x.dropped ? "(" + t + ")" : t) + "   " + (x.r.scr || ""); });
        var txt = "Rubik Academy Timer · " + ev().name + " " + name + ": " + fmt(det.avg) + "\n\n" + lines.join("\n");
        var html = head(name + ": " + esc(fmt(det.avg))) +
            '<div class="tm-detail-s" dir="ltr" style="max-height:50vh;overflow:auto">' + det.items.map(function (x, k) { var t = esc(fmtS(x.r)); return '<span style="color:var(--text-soft)">' + (k + 1) + ".</span> " + (x.dropped ? '<span style="color:var(--text-soft)">(' + t + ")</span>" : "<b>" + t + "</b>") + '   <span style="color:var(--text-soft)">' + esc(x.r.scr || "") + "</span>"; }).join("\n") + "</div>" +
            '<p style="color:var(--text-soft);font-size:12px;margin-top:8px">Parantez içindekiler ortalamaya katılmayan en iyi/en kötü süreler.</p>' +
            '<div class="tm-dlg-actions"><button type="button" class="btn primary" data-copy>Metni kopyala</button><button type="button" class="btn" data-csv>CSV indir</button></div>';
        var dl = dlg(html);
        dl.querySelector("[data-copy]").onclick = function () { copy(txt); };
        dl.querySelector("[data-csv]").onclick = function () { download("ortalama-" + name + ".csv", "No;Süre;Ceza;Karıştırma;Tarih\n" + det.items.map(function (x, k) { return [k + 1, (x.r.t / 1000).toFixed(3), x.r.pen || "", '"' + (x.r.scr || "").replace(/"/g, "'") + '"', x.r.d ? new Date(x.r.d).toISOString() : ""].join(";"); }).join("\n"), "text/csv"); };
    }
    function download(name, text, type) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type || "application/json" })); a.download = name;
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }

    function openSessions() {
        var list = sessionsOf(data.ev), cur = curSession();
        var html = head(esc(ev().name) + " oturumları");
        list.forEach(function (s) {
            var stt = T.stats(s.solves, [5]);
            html += '<div class="tm-row"><label data-sel="' + s.id + '">' + (s.id === cur.id ? "● " : "") + esc(s.name) + "<small>" + s.solves.length + " çözüm · tek " + fmt(stt.best) + " · ao5 en iyi " + fmt(stt.rows[0].best) + "</small></label>" +
                '<button type="button" class="btn" data-ren="' + s.id + '" title="Yeniden adlandır">✏️</button>' +
                (s.id !== cur.id ? '<button type="button" class="btn" data-merge="' + s.id + '" title="Geçerli oturuma birleştir">⤵️</button>' : "") +
                '<button type="button" class="btn danger" data-rm="' + s.id + '" title="Sil">🗑️</button></div>';
        });
        html += '<p style="color:var(--text-soft);font-size:12px;margin-top:8px">⤵️ birleştir: o oturumun çözümleri geçerli oturuma (●) taşınır.</p><div class="tm-dlg-actions"><button type="button" class="btn primary" data-new>+ Yeni oturum</button></div>';
        var dl = dlg(html);
        function byId(id) { return data.sessions.filter(function (x) { return x.id === id; })[0]; }
        dl.querySelectorAll("[data-sel]").forEach(function (b) { b.onclick = function () { data.cur[data.ev] = b.getAttribute("data-sel"); saveData(); afterSessionChange(); openSessions(); }; });
        dl.querySelectorAll("[data-ren]").forEach(function (b) { b.onclick = function () { var s = byId(b.getAttribute("data-ren")); ask({ title: "Oturumu yeniden adlandır", input: true, value: s.name, max: 40, ok: "Kaydet" }).then(function (n) { if (n && n.trim()) { s.name = n.trim().slice(0, 40); saveData(); fillSessions(); openSessions(); } }); }; });
        dl.querySelectorAll("[data-merge]").forEach(function (b) {
            b.onclick = function () {
                var s = byId(b.getAttribute("data-merge")), c = curSession();
                ask({ title: "Oturumlar birleştirilsin mi?", text: "“" + s.name + "” (" + s.solves.length + " çözüm) “" + c.name + "” içine taşınacak ve “" + s.name + "” silinecek.", ok: "Birleştir" }).then(function (y) { if (!y) return;
                c.solves = c.solves.concat(s.solves).sort(function (a, b) { return (b.d || 0) - (a.d || 0); });
                data.sessions = data.sessions.filter(function (x) { return x !== s; });
                saveData(); afterSessionChange(); openSessions(); });
            };
        });
        dl.querySelectorAll("[data-rm]").forEach(function (b) {
            b.onclick = function () {
                var id = b.getAttribute("data-rm"), s = byId(id);
                ask({ title: "Oturum silinsin mi?", text: "“" + s.name + "” ve içindeki " + s.solves.length + " çözüm kalıcı olarak silinecek.", ok: "Sil", danger: true }).then(function (y) { if (!y) return;
                data.sessions = data.sessions.filter(function (x) { return x.id !== id; });
                if (data.cur[data.ev] === id) delete data.cur[data.ev];
                saveData(); afterSessionChange(); openSessions(); });
            };
        });
        dl.querySelector("[data-new]").onclick = function () { newSession(openSessions); };
    }
    function newSession(after) {
        var n = sessionsOf(data.ev).length + 1;
        ask({ title: "Yeni oturum", text: ev().name + " için yeni bir oturum açılacak.", input: true, value: "Oturum " + n, max: 40, ok: "Oluştur" }).then(function (name) {
            if (name == null) { fillSessions(); return; }
            var s = { id: uid(), name: (name.trim() || "Oturum " + n).slice(0, 40), ev: data.ev, solves: [] };
            data.sessions.push(s); data.cur[data.ev] = s.id; saveData(); afterSessionChange();
            if (after) after();
        });
    }
    function afterSessionChange() {
        fillSessions(); lastShown = solves()[0] ? fmtS(solves()[0]) : null;
        setTimeText(idleText()); $("tmSub").innerHTML = ""; $("tmShort").textContent = ""; renderAll();
    }
    function fillSessions() {
        var sel = $("tmSession"), cur = curSession();
        sel.innerHTML = sessionsOf(data.ev).map(function (s) { return '<option value="' + s.id + '"' + (s.id === cur.id ? " selected" : "") + ">" + esc(s.name) + " (" + s.solves.length + ")</option>"; }).join("") + '<option value="__new">+ Yeni oturum…</option>';
        if (sel._dd) sel._dd.sync();
    }

    /* ---------- genel istatistik penceresi ---------- */
    function openBigStats() {
        var all = [], byEv = {};
        data.sessions.forEach(function (s) { s.solves.forEach(function (r) { all.push(r); }); byEv[s.ev] = (byEv[s.ev] || 0) + s.solves.length; });
        var total = all.reduce(function (a, r) { return a + (r.t || 0); }, 0), dates = all.map(function (r) { return r.d; }).filter(Boolean);
        var sk = T.streaks(dates);
        function dur(ms) { var m = Math.floor(ms / 60000), h = Math.floor(m / 60), dd = Math.floor(h / 24); return (dd ? dd + " gün " : "") + (h % 24 ? h % 24 + " sa " : "") + (m % 60) + " dk"; }
        var perDay = {}; dates.forEach(function (d) { var k = T.dayKey(d); perDay[k] = (perDay[k] || 0) + 1; });
        // 365 gün ısı haritası (53 hafta x 7)
        var today = new Date(); today.setHours(12, 0, 0, 0);
        var start = new Date(today.getTime() - 364 * 864e5); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // pazartesiye
        var cells = "", mx = 1, d0 = start.getTime(); Object.keys(perDay).forEach(function (k) { if (perDay[k] > mx) mx = perDay[k]; });
        for (var w = 0; w < 53; w++) for (var dy = 0; dy < 7; dy++) {
            var t = d0 + (w * 7 + dy) * 864e5; if (t > today.getTime()) continue;
            var n = perDay[T.dayKey(t)] || 0, lv = n ? Math.ceil(n / mx * 4) : 0;
            cells += '<rect x="' + w * 11 + '" y="' + dy * 11 + '" width="9" height="9" rx="2" class="hm' + lv + '"><title>' + new Date(t).toLocaleDateString("tr-TR") + ": " + n + " çözüm</title></rect>";
        }
        // son 14 gün
        var bars = [], bmx = 1; for (var i = 13; i >= 0; i--) { var tt = today.getTime() - i * 864e5, c = perDay[T.dayKey(tt)] || 0; bars.push([new Date(tt), c]); if (c > bmx) bmx = c; }
        var barsHtml = bars.map(function (b) { return '<div class="tm-bcol"><span>' + (b[1] || "") + '</span><i style="height:' + (b[1] / bmx * 100) + '%"></i><small>' + b[0].getDate() + "</small></div>"; }).join("");
        // saatlik
        var hrs = new Array(24).fill(0), hmx = 1; dates.forEach(function (d) { var h = new Date(d).getHours(); hrs[h]++; if (hrs[h] > hmx) hmx = hrs[h]; });
        var hrsHtml = hrs.map(function (c, h) { return '<div class="tm-bcol"><span></span><i style="height:' + (c / hmx * 100) + '%" title="' + h + ":00 · " + c + ' çözüm"></i><small>' + (h % 3 === 0 ? h : "") + "</small></div>"; }).join("");
        var evHtml = Object.keys(byEv).filter(function (k) { return byEv[k]; }).sort(function (a, b) { return byEv[b] - byEv[a]; }).map(function (k) { return '<div class="tm-evrow"><span>' + esc(T.eventById(k).name) + '</span><i style="width:' + (byEv[k] / all.length * 100) + '%"></i><b>' + byEv[k] + "</b></div>"; }).join("");
        var html = head("İstatistikler") +
            '<div class="tm-kpis"><div><small>Toplam çözüm</small><b>' + all.length + "</b></div><div><small>Küp çözme süresi</small><b>" + dur(total) + "</b></div><div><small>Güncel seri</small><b>" + sk.cur + " gün</b></div><div><small>En uzun seri</small><b>" + sk.best + " gün</b></div><div><small>Aktif gün</small><b>" + sk.days + "</b></div><div><small>Etkinlik sayısı</small><b>" + Object.keys(byEv).filter(function (k) { return byEv[k]; }).length + "</b></div></div>" +
            "<h4>365 günlük etkinlik</h4><div class=\"tm-hm\"><svg viewBox=\"0 0 583 77\" role=\"img\" aria-label=\"365 günlük etkinlik\">" + cells + "</svg></div>" +
            "<h4>Son 14 gün</h4><div class=\"tm-bars\">" + barsHtml + "</div>" +
            "<h4>Saatlik etkinlik</h4><div class=\"tm-bars\">" + hrsHtml + "</div>" +
            "<h4>Etkinlik dağılımı</h4>" + (evHtml || '<div class="tm-empty">Henüz çözüm yok.</div>') +
            "<h4>" + esc(ev().name) + " · " + esc(curSession().name) + " süre dağılımı</h4><div style=\"height:180px\"><canvas class=\"tm-chart\" id=\"tmBigDist\"></canvas></div>";
        dlg(html);
        $("tmDlg").classList.add("wide");
        drawDist($("tmBigDist"), solves());
    }

    /* ---------- ayarlar ---------- */
    function openSettings(section) {
        function row(lbl, desc, ctrl) { return '<div class="tm-row"><label>' + lbl + (desc ? "<small>" + desc + "</small>" : "") + "</label>" + ctrl + "</div>"; }
        function chk(k) { return '<input type="checkbox" data-k="' + k + '"' + (set[k] ? " checked" : "") + ">"; }
        function sel(k, opts) { return '<select data-k="' + k + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(set[k]) === String(o[0]) ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>"; }
        function rng(k, min, max, stp, unit) { return '<input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + stp + '" value="' + set[k] + '"><b style="min-width:56px;text-align:right" data-v="' + k + '" data-u="' + unit + '">' + set[k] + unit + "</b>"; }
        function num(k, min, max, stp) { return '<input type="number" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + stp + '" value="' + set[k] + '" style="width:76px">'; }
        var e = ev();
        var html = head("Ayarlar") +
            "<h4>Giriş</h4>" +
            row("Timer giriş türü", "Klavye/dokunmatik, elle yazma, kablolu timer (Stackmat, ses girişi) ya da GAN akıllı timer (Bluetooth)", sel("input", [["keyboard", "Klavye / dokunmatik"], ["manual", "Elle giriş"], ["stackmat", "Kablolu timer (Stackmat)"], ["gan", "GAN akıllı timer"]])) +
            row("Donma süresi", "Başlamadan önce ne kadar basılı tutulmalı (yeşile dönme)", rng("freeze", 0, 1, 0.05, " sn")) +
            row("Elle faz bölme", "Çözerken her basış bir fazı kapatır, son basış süreyi durdurur", sel("phases", [[1, "Kapalı"], [2, "2 faz"], [3, "3 faz"], [4, "4 faz (CFOP)"], [5, "5 faz"], [6, "6 faz"], [7, "7 faz"], [8, "8 faz"]])) +
            row("Uzak bağlantı uyumluluğu", "Uzak masaüstü / yayın aracıyla bağlanıyorsan aç: basılı boşluğun kendi kendine başlatıp durdurmasını önler", chk("remoteCompat")) +
            row("Titreşim", "Çözüm başlarken ve biterken (telefonda)", chk("haptic")) +
            "<h4>İnceleme (WCA)</h4>" +
            row("İnceleme", "Boşluk incelemeyi başlatır; süre aşılırsa +2, 2 sn daha aşılırsa DNF. Körlemede yok.", chk("inspection")) +
            row("İnceleme süresi", "saniye", num("inspTime", 3, 60, 1)) +
            row("8 / 12 saniye uyarısı", "", sel("inspAlert", [["voice", "Sesli (konuşma)"], ["beep", "Bip"], ["off", "Kapalı"]])) +
            row("İnceleme bitince otomatik başlat", "", chk("inspAuto")) +
            "<h4>Isınma</h4>" +
            row("Isınmada otomatik kaydet", "Isınma modunda hangi çözümler kendiliğinden kaydedilsin", sel("warmupAuto", [["off", "Kapalı"], ["pb", "PB olursa"], ["threshold", "Eşik süresinden hızlıysa"]])) +
            row("Eşik süresi (" + esc(e.name) + ")", "saniye · bu süre ve altındaki çözümler kaydedilir", '<input type="number" id="tmThr" min="0" max="600" step="0.5" value="' + (set.warmupThr[data.ev] || "") + '" style="width:76px">') +
            row("Günlük hedef (" + esc(e.name) + ")", "Bugün yapmak istediğin çözüm sayısı (0 = kapalı)", '<input type="number" id="tmGoalIn" min="0" max="5000" step="1" value="' + (set.goals[data.ev] || 0) + '" style="width:76px">') +
            "<h4>Karıştırma</h4>" +
            row("Renk nötr", "Her karıştırmayı farklı bir yüzden başlat (cross antrenmanı)", sel("cn", [["none", "Kapalı"], ["dual", "İki renk (beyaz/sarı)"], ["six", "Altı renk"]])) +
            row("Kısa cross bildirimi", "3x3'te karıştırmada çok kısa bir cross varsa çözümden sonra söyler", chk("shortcutHint")) +
            row("Kısa cross sesi", "", chk("shortcutVoice")) +
            row("Tek aralıklı yazı", "", chk("scrMono")) +
            row("Hizalama", "", sel("scrAlign", [["left", "Sol"], ["center", "Orta"], ["right", "Sağ"]])) +
            row("Karıştırmaya tıklayınca", "", sel("scrClick", [["none", "Hiçbir şey"], ["copy", "Kopyala"], ["next", "Yeni karıştırma"]])) +
            "<h4>Görünüm</h4>" +
            row("Çözerken odak modu", "Süre dışındaki her şey gizlenir", chk("focus")) +
            row("Çözerken süreyi gizle", "Süre yalnızca bitince görünür", chk("hideTime")) +
            row("Çözümden sonra süreyi sıfırla", "Son süre yerine 0.00 gösterilir", chk("zeroAfter")) +
            row("Ondalık hane", "", sel("dp", [[2, "2 (12.34)"], [3, "3 (12.345)"]])) +
            row("Süre boyutu", "", rng("timeSize", 60, 220, 5, " px")) +
            row("Karıştırma boyutu", "", rng("scrSize", 14, 36, 1, " px")) +
            row("Hazır arka plan", "Çözüm sırasında hareket durur", sel("bg", Object.keys(BG).map(function (k) { return [k, BG[k]]; }))) +
            row("Hareketli arka plan", "", chk("bgMotion")) +
            row("Kişisel rekorları vurgula", "Listede rekor kıran çözümler", sel("highlightPb", [["color", "Renk"], ["bold", "Kalın"], ["off", "Kapalı"]])) +
            row("İstatistik tablosu", "Virgülle ayır (3 = mo3, diğerleri ao). Ör: 3, 5, 12, 50, 100", '<input id="tmRowsIn" value="' + set.statRows.join(", ") + '" style="width:150px;font:700 13px Inter;padding:6px 8px;border-radius:9px;border:var(--card-bw) solid var(--card-border);background:var(--surface-soft);color:var(--text)">') +
            row("Liste sütunları", "Her sürenin yanındaki ortalamalar. Ör: 5, 12", '<input id="tmColsIn" value="' + set.listCols.join(", ") + '" style="width:150px;font:700 13px Inter;padding:6px 8px;border-radius:9px;border:var(--card-bw) solid var(--card-border);background:var(--surface-soft);color:var(--text)">') +
            "<h4>Sesler ve onaylar</h4>" +
            row("Tüm sesler", "Kapatınca timer'daki bütün sesler susar", chk("sounds")) +
            row("PB konfetisi", "Yeni en iyi süre ya da ortalamada", chk("pbConfetti")) +
            row("Silmeden önce sor", "", chk("confirmDel")) +
            '<h4 id="tmSecTypes">Küp türleri</h4>' +
            '<div id="tmTypes"></div>' +
            '<div class="tm-row"><input id="tmTypeName" maxlength="24" placeholder="Yeni küp türü adı" style="flex:1;font:600 13px Inter;padding:7px 9px;border-radius:9px;border:var(--card-bw) solid var(--card-border);background:var(--surface-soft);color:var(--text)">' +
            '<select id="tmTypeBase"><option value="none">Karıştırmasız</option>' + T.EVENTS.filter(function (x) { return x.id !== "other"; }).map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + " karıştırması</option>"; }).join("") + '</select><button type="button" class="btn primary" id="tmTypeAdd">➕</button></div>' +
            "<h4>Veriler</h4>" +
            '<div class="tm-dlg-actions" style="margin-top:4px"><button type="button" class="btn" data-exp>Dışa aktar (JSON)</button><button type="button" class="btn" data-imp>İçe aktar (bu timer / csTimer)</button><button type="button" class="btn" data-reset>Ayarları sıfırla</button></div>' +
            '<p style="color:var(--text-soft);font-size:12.5px;line-height:1.6;margin-top:10px">Süreler bu tarayıcıda saklanır. Başka cihaza taşımak ya da yedeklemek için dışa aktar.</p>' +
            "<h4>Kısayollar</h4><p style=\"color:var(--text-soft);font-size:12.5px;line-height:1.8\"><b>Boşluk</b> başlat/durdur · <b>Esc</b> incelemeyi/çözümü iptal · <b>Alt+Z</b> son çözümü sil · <b>1 / 2 / 3</b> son çözüm OK / +2 / DNF · <b>I</b> incelemeyi aç/kapat · <b>Alt+2…7</b> 2x2…7x7 · <b>Alt+P / M / C / S / O</b> Pyraminx / Megaminx / Clock / Skewb / Diğer</p>" +
            '<input type="file" id="tmImpFile" accept="application/json,.json,.txt" hidden>';
        var dl = dlg(html);
        dl.querySelectorAll("[data-k]").forEach(function (el) {
            var k = el.getAttribute("data-k");
            el.addEventListener(el.type === "range" ? "input" : "change", function () {
                var v = el.type === "checkbox" ? el.checked : (el.type === "range" || el.type === "number") ? parseFloat(el.value) : el.value;
                if (k === "dp" || k === "phases") v = parseInt(v, 10);
                if (k === "inspTime") v = Math.min(60, Math.max(3, v || 15));
                set[k] = v; saveSet();
                var lab = dl.querySelector('[data-v="' + k + '"]'); if (lab) lab.textContent = v + lab.getAttribute("data-u");
                if (k === "input") { cancelAll(); if (window.HwTimer) HwTimer.stop(); hwOn = false; applyInput(); }
                if (k === "sub333" || k === "cn") { rsQueue = []; resetScrambles(); }
                if (k === "scrClick" || k === "scrMono" || k === "scrAlign") renderScr();
                if (k === "dp" || k === "zeroAfter") { lastShown = solves()[0] ? fmtS(solves()[0]) : null; setTimeText(idleText()); }
                hint(""); renderAll();
            });
        });
        $("tmThr").onchange = function () { var v = parseFloat(this.value); if (v > 0) set.warmupThr[data.ev] = v; else delete set.warmupThr[data.ev]; saveSet(); renderWarm(); };
        $("tmGoalIn").onchange = function () { var v = parseInt(this.value, 10); if (v > 0) set.goals[data.ev] = v; else delete set.goals[data.ev]; saveSet(); renderGoal(); };
        function parseWins(str) { return String(str).split(/[\s,;]+/).map(function (x) { return parseInt(x, 10); }).filter(function (n) { return n >= 3 && n <= 10000; }).filter(function (n, i, a) { return a.indexOf(n) === i; }).slice(0, 8); }
        $("tmRowsIn").onchange = function () { var w = parseWins(this.value); set.statRows = w.length ? w : DEF.statRows.slice(); this.value = set.statRows.join(", "); saveSet(); renderAll(); };
        $("tmColsIn").onchange = function () { set.listCols = parseWins(this.value).slice(0, 4); this.value = set.listCols.join(", "); saveSet(); renderAll(); };
        renderTypes();
        $("tmTypeAdd").onclick = function () {
            var n = $("tmTypeName").value.trim(); if (!n) { toast("Bir ad yaz."); return; }
            var c = { id: "c_" + uid(), name: n.slice(0, 24), base: $("tmTypeBase").value };
            data.custom.push(c); T.setCustom(data.custom); saveData(); fillEvents(); $("tmTypeName").value = ""; renderTypes(); toast("Küp türü eklendi.");
        };
        dl.querySelector("[data-exp]").onclick = exportData;
        dl.querySelector("[data-imp]").onclick = function () { $("tmImpFile").click(); };
        $("tmImpFile").onchange = function () { if (this.files[0]) importData(this.files[0]); this.value = ""; };
        dl.querySelector("[data-reset]").onclick = function () { ask({ title: "Ayarlar sıfırlansın mı?", text: "Tüm ayarlar varsayılana döner. Süreler ve küp türleri silinmez.", ok: "Sıfırla", danger: true }).then(function (y) { if (!y) return; set = JSON.parse(JSON.stringify(DEF)); saveSet(); applyInput(); resetScrambles(); renderAll(); openSettings(); }); };
        if (section) { var h = $(section); if (h) h.scrollIntoView(); }
    }
    function renderTypes() {
        var box = $("tmTypes"); if (!box) return;
        box.innerHTML = data.custom.length ? data.custom.map(function (c) { var b = c.base === "none" ? "Karıştırmasız" : T.eventById(c.base, true).name + " karıştırması"; return '<div class="tm-row"><label>' + esc(c.name) + "<small>" + esc(b) + '</small></label><button type="button" class="btn danger" data-rmtype="' + c.id + '">🗑️</button></div>'; }).join("") : '<div class="tm-empty" style="text-align:left;padding:4px 0">Özel küp türü yok. Karıştırmalı ya da karıştırmasız ekleyebilirsin (ör. “3x3 ayak”, “Mirror”).</div>';
        box.querySelectorAll("[data-rmtype]").forEach(function (b) {
            b.onclick = function () {
                var id = b.getAttribute("data-rmtype"), c = data.custom.filter(function (x) { return x.id === id; })[0], n = sessionsOf(id).reduce(function (a, s) { return a + s.solves.length; }, 0);
                ask({ title: "Küp türü silinsin mi?", text: "“" + c.name + "” ve bu türdeki " + n + " çözüm kalıcı olarak silinecek.", ok: "Sil", danger: true }).then(function (y) { if (!y) return;
                data.custom = data.custom.filter(function (x) { return x.id !== id; }); data.sessions = data.sessions.filter(function (s) { return s.ev !== id; });
                T.setCustom(data.custom); if (data.ev === id) data.ev = "333"; saveData(); fillEvents(); changeEvent(data.ev); renderTypes(); });
            };
        });
    }
    function exportData() { download("rubikacademy-timer-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify({ app: "rubikacademy-timer", v: 1, exported: new Date().toISOString(), data: data }, null, 1)); }
    function cleanSolve(r) { return { t: r.t, pen: r.pen === "+2" || r.pen === "dnf" ? r.pen : "", scr: String(r.scr || ""), d: Number(r.d) || 0, c: r.c ? String(r.c).slice(0, 300) : undefined, ph: Array.isArray(r.ph) ? r.ph.filter(function (x) { return typeof x === "number"; }) : undefined }; }
    function importData(file) {
        var fr = new FileReader();
        fr.onload = function () {
            var j; try { j = JSON.parse(fr.result); } catch (e) { toast("Dosya okunamadı (JSON değil)."); return; }
            var sess = [], src = "";
            if (j && j.data && Array.isArray(j.data.sessions)) { sess = j.data.sessions; src = "Rubik Academy Timer"; if (Array.isArray(j.data.custom)) j.data.custom.forEach(function (c) { if (c && c.id && !data.custom.some(function (x) { return x.id === c.id; })) data.custom.push({ id: String(c.id), name: String(c.name || "Özel").slice(0, 24), base: String(c.base || "none") }); }); }
            else if (j && Object.keys(j).some(function (k) { return /^session\d+$/.test(k); })) { sess = T.fromCsTimer(j); src = "csTimer"; }
            else { toast("Tanınmayan dosya. Bu timer'ın ya da csTimer'ın yedeğini seç."); return; }
            T.setCustom(data.custom);
            var ok = sess.filter(function (s) { return s && typeof s.ev === "string" && Array.isArray(s.solves) && s.solves.length; }).map(function (s) {
                return { id: uid(), name: String(s.name || "Oturum").slice(0, 34) + " (içe aktarılan)", ev: T.allEvents().some(function (e) { return e.id === s.ev; }) ? s.ev : "333", solves: s.solves.filter(function (r) { return r && typeof r.t === "number" && r.t >= 0; }).map(cleanSolve) };
            });
            if (!ok.length) { toast("İçe aktarılacak çözüm bulunamadı."); return; }
            var n = ok.reduce(function (a, s) { return a + s.solves.length; }, 0);
            ask({ title: src + " yedeği içe aktarılsın mı?", text: ok.length + " oturum ve " + n + " çözüm eklenecek. Mevcut süreler silinmez.", ok: "İçe aktar" }).then(function (y) { if (!y) return;
            data.sessions = data.sessions.concat(ok); saveData(); fillEvents(); afterSessionChange(); toast("İçe aktarıldı: " + n + " çözüm."); });
        };
        fr.readAsText(file);
    }

    /* ---------- etkinlik ---------- */
    function fillEvents() {
        $("tmEvent").innerHTML = T.allEvents().map(function (e) { return '<option value="' + e.id + '"' + (e.id === data.ev ? " selected" : "") + ">" + esc(e.name) + "</option>"; }).join("");
        syncSelects();
    }
    function changeEvent(id) {
        if (st !== "idle") cancelAll();
        data.ev = id; saveData(); scrLocked = false; pendingWarm = null;
        $("tmEvent").value = id; syncSelects();
        fillSessions(); resetScrambles(); afterSessionChange(); hint("");
    }

    /* ---------- olaylar ---------- */
    function bind() {
        $("tmEvent").onchange = function () { this.blur(); changeEvent(this.value); };
        $("tmSession").onchange = function () {
            this.blur();
            if (this.value === "__new") { newSession(); return; }
            data.cur[data.ev] = this.value; saveData(); afterSessionChange();
        };
        $("tmSessBtn").onclick = openSessions;
        $("tmSetBtn").onclick = function () { openSettings(); };
        $("tmStatBtn").onclick = openBigStats;
        $("tmInput").onchange = function () { this.blur(); cancelAll(); if (window.HwTimer) HwTimer.stop(); hwOn = false; set.input = this.value; saveSet(); applyInput(); };
        $("tmHwBtn").onclick = hwConnect;
        $("tmManualBtn").onclick = function () { set.input = set.input === "manual" ? "keyboard" : "manual"; saveSet(); applyInput(); };
        $("tmWarmBtn").onclick = function () { set.warmup = !set.warmup; saveSet(); pendingWarm = null; renderWarm(); toast(set.warmup ? "Isınma açık: çözümler kaydedilmez." : "Isınma kapandı."); };
        $("tmFsBtn").onclick = function () { var d = document; if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(function () {}); };
        $("tmManualOk").onclick = submitManual;
        $("tmManualIn").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submitManual(); } });
        $("tmP2").onclick = function () { var r = solves()[0]; if (r) setPen(r, "+2"); };
        $("tmDnf").onclick = function () { var r = solves()[0]; if (r) setPen(r, "dnf"); };
        $("tmDel").onclick = function () { var r = solves()[0]; if (r) delSolve(r); };
        $("tmLockScr").onclick = function () { scrLocked = !scrLocked; renderScr(); toast(scrLocked ? "Karıştırma kilitlendi: çözümden sonra değişmez." : "Kilit açıldı."); };
        $("tmEditScr").onclick = function () { ask({ title: "Karıştırmayı düzenle", text: "Kendi karıştırmanı yaz ya da yapıştır.", input: true, value: curScr(), max: 2000, mono: true, ok: "Kullan" }).then(function (s) { if (s != null && s.trim()) { scrHist.splice(scrIdx + 1, 0, s.trim().replace(/\s+/g, " ")); scrIdx++; renderScr(); } }); };
        $("tmPrev").onclick = prevScramble; $("tmPrevM").onclick = prevScramble;
        $("tmNext").onclick = nextScramble; $("tmNextM").onclick = nextScramble;
        $("tmLockM").onclick = function () { $("tmLockScr").click(); };
        $("tmScr").onclick = function () { if (set.scrClick === "copy") copy(curScr()); else if (set.scrClick === "next") nextScramble(); };
        ["chart", "dist"].forEach(function (m) { $("tmCh_" + m).onclick = function () { chartMode = m; renderChart(); }; });
        $("tmCopyScr").onclick = function () { copy(curScr()); };
        $("tmNewScr").onclick = function () { if (scrIdx < scrHist.length - 1) scrHist.length = scrIdx + 1; nextScramble(); };
        $("tmList").onclick = function (e) {
            var td = e.target.closest("td[data-avg]"), tr = e.target.closest("tr[data-i]");
            if (td && tr) { openAvg(+td.getAttribute("data-avg"), +tr.getAttribute("data-i")); return; }
            if (tr) openSolve(+tr.getAttribute("data-i"));
        };
        $("tmTilesM").onclick = function (e) { var t = e.target.closest("[data-avg]"); if (t) openAvg(+t.getAttribute("data-avg"), 0); };
        $("tmStats").onclick = function (e) { var tr = e.target.closest("[data-avg]"); if (tr) openAvg(+tr.getAttribute("data-avg"), 0); };
        $("tmFilter").onchange = function () { listFilter = this.value; this.blur(); renderList(); };
        $("tmGoal").onclick = function () { openSettings(); };
        document.querySelectorAll(".tm-mtabs button").forEach(function (b) {
            b.onclick = function () {
                var p = b.getAttribute("data-p");
                document.querySelectorAll(".tm-mtabs button").forEach(function (x) { x.classList.toggle("on", x === b); });
                document.querySelectorAll(".tm-bottom > .tm-pn").forEach(function (x) { x.classList.toggle("mon", x.getAttribute("data-p") === p); });
                if (p === "viz") renderViz(); if (p === "chart") renderChart();
            };
        });
        $("tmM").addEventListener("click", function (e) { if (e.target === this) closeM("tmM"); });
        new MutationObserver(function () { if (!$("tmM").classList.contains("open")) $("tmDlg").classList.remove("wide"); }).observe($("tmM"), { attributes: true });

        function typing(e) { var t = e.target; return t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable); }
        var EVKEY = {}; T.EVENTS.forEach(function (x) { if (x.key) EVKEY[x.key] = x.id; });
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape") {
                if (modalOpen()) { closeM("tmM"); return; }
                if (st !== "idle") { cancelAll(); return; }
            }
            if (typing(e) || modalOpen()) return;
            if (st === "run") { e.preventDefault(); if (!e.repeat) press(); return; } // herhangi bir tuş durdurur / faz böler
            if (e.code === "Space" || e.key === " ") { e.preventDefault(); if (!e.repeat) press(); return; }
            if (st !== "idle") return;
            var k = (e.key || "").toLowerCase(), last = solves()[0];
            if ((e.altKey || e.metaKey) && (k === "z" || e.code === "KeyZ")) { e.preventDefault(); if (last) delSolve(last); return; }
            if (e.altKey) {
                var code = (e.code || "").replace(/^Digit|^Key/, "").toLowerCase();
                if (EVKEY[code]) { e.preventDefault(); changeEvent(EVKEY[code]); toast(ev().name); return; }
                if (code === "i") { e.preventDefault(); toggleInsp(); return; }
            }
            if (e.ctrlKey || e.metaKey || e.altKey) { if (!/^[123]$/.test(k)) return; }
            if (k === "1" && last) { e.preventDefault(); last.pen = ""; saveData(); lastShown = fmtS(last); setTimeText(idleText()); $("tmSub").innerHTML = ""; renderAll(); }
            else if (k === "2" && last) { e.preventDefault(); setPen(last, "+2"); }
            else if (k === "3" && last) { e.preventDefault(); setPen(last, "dnf"); }
            else if (k === "i") { e.preventDefault(); toggleInsp(); }
        });
        document.addEventListener("keyup", function (e) {
            if (typing(e) || modalOpen()) return;
            if (e.code === "Space" || e.key === " " || ignoreUp) { e.preventDefault(); release(); }
        });
        var stage = $("tmStage");
        stage.addEventListener("pointerdown", function (e) {
            if (e.target.closest(".tm-manual, button, a") || e.button > 0) return;
            if (st === "run") return;
            e.preventDefault(); press();
        });
        // çözerken ekranın herhangi bir yerine dokunmak durdurur; aynı dokunuş yeni çözüm başlatmasın
        document.addEventListener("pointerdown", function (e) { if (st === "run" && !modalOpen()) { e.preventDefault(); e.stopPropagation(); press(); } }, true);
        document.addEventListener("pointerup", function (e) {
            var inStage = e.target.closest && e.target.closest("#tmStage") && !e.target.closest(".tm-manual, button, a");
            if (st === "hold" || st === "ready" || ignoreUp || (st === "idle" && useInsp() && inStage)) release();
        });
        function abortHold() { if (st === "hold" || st === "ready") { clearTimeout(holdTimer); st = inspStart ? "insp" : "idle"; if (inspStart) $("tmTime").className = "tm-time insp"; else setTimeText(idleText()); } }
        document.addEventListener("pointercancel", abortHold);
        window.addEventListener("blur", abortHold);
        // tıklanan düğme odakta kalırsa boşluk tuşu onu da tetikler: odağı bırak
        document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("button"); if (b && !b.closest(".tm-modal")) b.blur(); });
        stage.addEventListener("contextmenu", function (e) { e.preventDefault(); });
        window.addEventListener("resize", function () { clearTimeout(renderChart.t); renderChart.t = setTimeout(renderChart, 120); });
        document.addEventListener("visibilitychange", function () { if (!document.hidden) renderGoal(); });
    }
    // yerleşim: geniş ekranda modüller sol/sağ sütunda (ZKT gibi), dar ekranda alt satırda
    function layout() {
        var narrow = matchMedia("(max-width: 1180px)").matches, cols = document.querySelectorAll(".tm-col"), bot = document.querySelector(".tm-bottom");
        function P(k) { return document.querySelector('.tm-pn[data-p="' + k + '"]'); }
        if (narrow) ["list", "viz", "stats"].forEach(function (k) { bot.appendChild(P(k)); });
        else { cols[0].appendChild(P("list")); cols[0].appendChild(P("chart")); cols[1].appendChild(P("stats")); cols[1].appendChild(P("viz")); }
        renderChart();
    }
    function toggleInsp() { set.inspection = !set.inspection; saveSet(); hint(""); toast(set.inspection ? "İnceleme açık" : "İnceleme kapalı"); }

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
        fillEvents(); fillSessions(); bind(); applyLook();
        ["tmEvent", "tmSession", "tmInput", "tmFilter"].forEach(function (id) { enhanceSelect($(id)); });
        layout(); var mq = matchMedia("(max-width: 1180px)"); if (mq.addEventListener) mq.addEventListener("change", layout); else if (mq.addListener) mq.addListener(layout);
        resetScrambles();
        lastShown = solves()[0] ? fmtS(solves()[0]) : null;
        setTimeText(idleText());
        applyInput(); renderAll(); renderViz(); hint("");
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", checkAccess); else checkAccess();
})();
