/* =========================================================
   Haftalık ev yarışması (/icerikler/haftalik)
   Her hafta sonu kendiliğinden açılır: Cumartesi 09:00 → Pazar 21:00 (Türkiye saati).
   Her hafta sonunun kendi adı var (şehir + yarışma türü + yıl). Tek tur = final: 3x3, Ao5.
   Herkes istediği an girer, 5 çözümünü yapar; aynı anda yarışanlar birbirini canlı görür ama kimse kimseyi beklemez.
   Firestore: weekly/{Cumartesi tarihi} tek belge, L = { uid: { n, t, s, z } } — her yoklama tek okuma.
========================================================= */
(function () {
    "use strict";
    var K = window.OdaKit, $ = K.$, esc = K.esc, fmt = K.fmt;
    var H = 3600000, D = 86400000, TR = 3 * H, N = 5, EV = "333";
    var POLL_OPEN = 10000, HB_MS = 25000, LIVE_MS = 75000;

    /* ---------- takvim (Türkiye saati, UTC+3, yaz saati yok) ---------- */
    function weekend(ms) {
        var d = new Date(ms + TR), dow = d.getUTCDay();
        var mid = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - TR; // bugün 00:00 TSİ
        var sat = dow === 6 ? mid : dow === 0 ? mid - D : mid + (6 - dow) * D;
        if (ms >= sat + D + 21 * H) sat += 7 * D; // pazar 21:00'den sonra: gelecek hafta
        return info(sat);
    }
    function info(sat) {
        var d = new Date(sat + TR), y = d.getUTCFullYear();
        var id = y + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
        return { sat: sat, id: id, start: sat + 9 * H, end: sat + D + 21 * H, name: compName(sat), year: y, month: d.getUTCMonth(), day: d.getUTCDate() };
    }
    var CITIES = ["İstanbul", "Ankara", "İzmir", "Bursa", "Antalya", "Eskişehir", "Konya", "Kayseri", "Trabzon", "Samsun", "Gaziantep", "Adana", "Mersin", "Denizli",
        "Muğla", "Çanakkale", "Edirne", "Kocaeli", "Sakarya", "Bolu", "Erzurum", "Van", "Diyarbakır", "Malatya", "Sivas", "Kastamonu", "Rize", "Hatay", "Aydın",
        "Manisa", "Balıkesir", "Tekirdağ", "Zonguldak", "Ordu", "Giresun", "Nevşehir", "Afyon", "Isparta", "Uşak", "Kütahya", "Yalova"];
    function season(m) { return m === 11 || m <= 1 ? "Kış" : m <= 4 ? "Bahar" : m <= 7 ? "Yaz" : "Sonbahar"; }
    function compName(sat) {
        var d = new Date(sat + TR), idx = Math.round(sat / (7 * D)), se = season(d.getUTCMonth());
        var styles = ["Open", se + " Open", "Cube Days", "Speedcubing", "Küp Kupası", se + " Kupası", "Challenge", "Cubing Fest"];
        return CITIES[((idx % CITIES.length) + CITIES.length) % CITIES.length] + " " + styles[((idx % 8) + 8) % 8] + " " + d.getUTCFullYear();
    }
    var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
    function dateLabel(w) { var e = new Date(w.sat + D + TR); return w.day + (e.getUTCMonth() !== w.month ? " " + AY[w.month] : "") + "-" + e.getUTCDate() + " " + AY[e.getUTCMonth()] + " " + e.getUTCFullYear(); }

    /* ---------- durum ---------- */
    var cur = null, prev = null, doc = null, prevDoc = null, mine = null, joined = false, pollT = 0, hbT = 0, timer = null, lastStatus = "";
    function isOpen() { var t = Date.now(); return cur && t >= cur.start && t < cur.end; }
    function scr(i) { return K.scramble(EV, "haftalik-" + cur.id, i); }

    /* ---------- geri sayım + başlık ---------- */
    function cdHtml(ms, label) {
        ms = Math.max(0, ms);
        var d = Math.floor(ms / D), h = Math.floor(ms % D / H), m = Math.floor(ms % H / 60000), s = Math.floor(ms % 60000 / 1000);
        var cell = function (v, l) { return '<div><b>' + String(v).padStart(2, "0") + '</b><span>' + l + '</span></div>'; };
        return '<div class="wk-cd-l">' + label + '</div>' + (d ? cell(d, "gün") : "") + cell(h, "saat") + cell(m, "dk") + (d ? "" : cell(s, "sn"));
    }
    function renderHero() {
        var open = isOpen(), t = Date.now(), n = doc && doc.L ? Object.keys(doc.L).length : 0;
        $("wState").innerHTML = open ? '<span class="ok-pill live" style="background:rgba(255,255,255,.15);color:#fff">CANLI</span>' : '<span class="ok-pill" style="background:rgba(255,255,255,.15);color:#fff">⏳ YAKINDA</span>';
        $("wName").textContent = cur.name;
        $("wDesc").innerHTML = open ? "Hafta sonu yarışması açık! İstediğin an gir, <b>5 çözümünü</b> yap. Bekleme yok, tek tur: doğrudan final." :
            "Her hafta sonu yeni bir yarışma. <b>Cumartesi 09:00</b>'da kendiliğinden açılır, <b>Pazar 21:00</b>'de kapanır.";
        $("wMeta").innerHTML = '<span>🧊 3x3</span><span>🏁 Ao5 · tek tur (final)</span><span>📅 ' + esc(dateLabel(cur)) + '</span>' + (open ? '<span>👥 ' + n + ' yarışmacı</span>' : '');
        $("wCd").innerHTML = open ? cdHtml(cur.end - t, "Kapanışa") : cdHtml(cur.start - t, "Açılışa");
        var b = $("wGo");
        if (!open) { b.hidden = true; return; }
        b.hidden = false;
        var c = mine ? mine.length : 0;
        b.textContent = !K.signedIn() ? "🔒 Katılmak için giriş yap" : c >= N ? "✅ Yarışmayı tamamladın" : c ? "▶ Devam et (" + c + "/" + N + ")" : "▶ Yarışmaya katıl";
        b.disabled = c >= N && joined;
    }

    /* ---------- yoklama ---------- */
    function load(w) { return K.getDoc("/weekly/" + w.id).catch(function () { return null; }); }
    function poll() {
        return load(cur).then(function (o) {
            doc = o || { L: {} };
            var me = K.uid(), e = me && doc.L && doc.L[me];
            if (mine == null && me) mine = e ? K.listOf(e.t) : [];
            if (!joined && mine && mine.length && mine.length < N && isOpen()) { /* devam edebilir */ }
            render();
        });
    }
    function startPoll() {
        clearInterval(pollT);
        pollT = setInterval(function () { if (document.visibilityState === "visible" && isOpen()) poll(); }, POLL_OPEN);
    }

    /* ---------- katılım ---------- */
    function entry(s) { return { n: K.myName(), t: K.joinList(mine), s: s || "", z: new Date() }; }
    function writeMe(s) {
        if (!mine || !isOpen()) return Promise.resolve();
        var f = {}; f["L." + K.uid()] = entry(s);
        if (doc) { doc.L = doc.L || {}; doc.L[K.uid()] = entry(s); doc.L[K.uid()].z = Date.now(); }
        return K.patch("/weekly/" + cur.id, f).then(function (r) { if (!r.ok) K.toast(r.status === 403 ? "Yarışma kapalı ya da kaydedilemedi." : "Kaydedilemedi (" + r.status + ")"); }, function () { K.toast("Bağlantı hatası: süre kaydedilemedi, tekrar denenecek."); setTimeout(function () { writeMe(lastStatus); }, 4000); });
    }
    function status(s) { if (s === lastStatus) return; lastStatus = s; writeMe(s); }
    function go() {
        if (!K.signedIn()) { if (window.Account && Account.openLogin) Account.openLogin(); return; }
        if (!isOpen() || !mine) return;
        joined = true;
        $("wPlay").hidden = false;
        if (!timer) timer = new K.Timer({
            el: $("wTimer"),
            canStart: function () { return joined && isOpen() && mine && mine.length < N; },
            blockedText: function () { return mine && mine.length >= N ? "5 çözümünü tamamladın 🎉" : "Yarışma kapalı."; },
            onState: function (st) { document.documentElement.classList.toggle("ok-running", st === "run"); if (st === "run") status("çözüyor"); else if (st === "insp") status("inceliyor"); },
            onDone: function (ms, pen) { addSolve({ ms: ms, pen: pen }); }
        });
        status(mine.length >= N ? "bitti" : "hazır");
        clearInterval(hbT); hbT = setInterval(function () { if (document.visibilityState === "visible" && joined && mine.length < N) writeMe(lastStatus); }, HB_MS);
        render();
        setTimeout(function () { $("wPlay").scrollIntoView({ behavior: "smooth", block: "start" }); }, 50);
    }
    function addSolve(r) {
        if (!mine || mine.length >= N) return;
        mine.push(r); lastStatus = mine.length >= N ? "bitti" : "hazır";
        writeMe(lastStatus); render();
        if (mine.length >= N) setTimeout(celebrate, 400);
    }
    function setPen(pen) {
        if (!mine || !mine.length) return;
        var r = mine[mine.length - 1]; r.pen = r.pen === pen ? "" : pen;
        writeMe(lastStatus); render();
    }
    function celebrate() {
        var st = K.stats(mine), rk = rankOf(K.uid());
        var m = document.createElement("div"); m.className = "ok-modal";
        m.innerHTML = '<div class="ok-modal-b"><h3>🏁 Tamamladın!</h3><p>' + esc(cur.name) + '</p><div class="wk-done"><b class="big" dir="ltr">' + fmt(st.ao5) + '</b><p>Ao5 · en iyi tek <b dir="ltr">' + fmt(st.best) + '</b>' + (rk ? ' · şu an <b>' + rk + '.</b> sıradasın' : '') + '</p></div>' +
            '<div class="ok-modal-a"><button type="button" class="btn" data-share="1">📤 Paylaş</button><button type="button" class="btn primary" data-x="1">Sıralamayı gör</button></div></div>';
        document.body.appendChild(m);
        m.onclick = function (e) {
            if (e.target.closest("[data-share]")) { share(); return; }
            if (e.target === m || e.target.closest("[data-x]")) { m.remove(); $("wBoard").scrollIntoView({ behavior: "smooth", block: "start" }); }
        };
    }
    function share() {
        var st = K.stats(mine), rk = rankOf(K.uid());
        var t = "🏁 " + cur.name + " (Rubik Academy hafta sonu yarışması)\n3x3 Ao5: " + fmt(st.ao5) + " (" + mine.map(K.fmtR).join(", ") + ")" + (rk ? "\nSıralama: " + rk + "." : "") + "\nrubikacademy.fun/icerikler/haftalik";
        if (navigator.share) navigator.share({ text: t }).catch(function () {}); else K.copy(t);
    }

    /* ---------- sıralama ---------- */
    function rows(o) {
        var L = (o && o.L) || {}, me = K.uid();
        return Object.keys(L).map(function (u) {
            var e = L[u], list = u === me && mine && o === doc ? mine : K.listOf(e.t), st = K.stats(list);
            return { uid: u, n: e.n || "?", list: list, a: list.length >= N ? K.aoN(list.map(K.val), N) : null, b: st.best, s: e.s || "", z: e.z || 0, me: u === me };
        }).sort(function (x, y) {
            var ax = x.a == null ? Infinity : x.a, ay = y.a == null ? Infinity : y.a;
            if (ax !== ay) return ax - ay;
            if (x.list.length !== y.list.length) return y.list.length - x.list.length;
            return (x.b == null ? Infinity : x.b) - (y.b == null ? Infinity : y.b);
        });
    }
    function rankOf(uid) { var r = rows(doc).filter(function (x) { return x.a != null; }); for (var i = 0; i < r.length; i++) if (r[i].uid === uid) return i + 1; return 0; }
    function chips(list) {
        var h = ""; for (var i = 0; i < N; i++) { var r = list[i]; h += '<span class="ok-chip' + (!r ? " e" : r.pen === "dnf" ? " dnf" : "") + '" dir="ltr">' + (r ? K.fmtR(r) : "–") + '</span>'; }
        return '<div class="ok-chips">' + h + '</div>';
    }
    function podium(rs) {
        var top = rs.filter(function (r) { return r.a != null; }).slice(0, 3);
        if (!top.length) return "";
        var cell = function (r, i) { return r ? '<div class="p' + (i + 1) + '"><i>' + ["🥇", "🥈", "🥉"][i] + '</i><b>' + esc(r.n) + '</b><span dir="ltr">' + fmt(r.a) + '</span></div>' : "<div></div>"; };
        return '<div class="wk-pod">' + cell(top[1], 1) + cell(top[0], 0) + cell(top[2], 2) + '</div>';
    }
    function table(rs) {
        if (!rs.length) return '<p class="ok-empty">Henüz yarışmacı yok.</p>';
        return '<div class="ok-scroll"><table class="ok-t"><thead><tr><th>#</th><th style="text-align:start">Yarışmacı</th><th>Ao5</th><th>En iyi</th>' + [1, 2, 3, 4, 5].map(function (i) { return "<th>" + i + "</th>"; }).join("") + '</tr></thead><tbody>' +
            rs.map(function (r, i) {
                var v = r.list.map(K.val), bi = -1, wi = -1;
                if (v.length >= N) { var srt = v.map(function (x, k) { return [x, k]; }).sort(function (a, b) { return a[0] - b[0]; }); bi = srt[0][1]; wi = srt[N - 1][1]; }
                var cells = ""; for (var k = 0; k < N; k++) { var x = r.list[k]; cells += '<td class="' + (r.me ? "me " : "") + (x && x.pen === "dnf" ? "dnf" : k === bi || k === wi ? "worst" : "") + '" dir="ltr">' + (x ? (k === bi || k === wi ? "(" + K.fmtR(x) + ")" : K.fmtR(x)) : "·") + '</td>'; }
                return '<tr><td class="' + (r.me ? "me" : "") + '">' + (r.a == null ? "–" : i + 1) + '</td><td class="nm ' + (r.me ? "me" : "") + '">' + esc(r.n) + (r.me ? " <small class=\"muted\">(sen)</small>" : "") + '</td><td class="' + (r.me ? "me " : "") + (i === 0 && r.a != null ? "best" : "") + '" dir="ltr"><b>' + fmt(r.a) + '</b></td><td class="' + (r.me ? "me" : "") + '" dir="ltr">' + fmt(r.b) + '</td>' + cells + '</tr>';
            }).join("") + '</tbody></table></div>';
    }

    /* ---------- çizim ---------- */
    function render() {
        renderHero();
        var open = isOpen(), rs = rows(doc);
        // yarışma alanı
        if (joined && open && mine) {
            var c = mine.length, done = c >= N;
            $("wProg").innerHTML = [0, 1, 2, 3, 4].map(function (i) { var r = mine[i]; return '<div class="' + (i === c ? "cur" : "") + (r && r.pen === "dnf" ? " dnf" : "") + '"><span>' + (i + 1) + '. çözüm</span><b dir="ltr">' + (r ? K.fmtR(r) : i === c ? "▶" : "–") + '</b></div>'; }).join("");
            var box = $("wScr");
            if (done) { box.innerHTML = '<span style="font-family:Inter,sans-serif">🎉 5 çözümün bitti. Sonucun sıralamada.</span>'; box.removeAttribute("data-k"); }
            else if (box.getAttribute("data-k") !== String(c)) { box.setAttribute("data-k", String(c)); box.innerHTML = K.scrHtml(scr(c)); }
            $("wScrN").textContent = done ? "bitti" : (c + 1) + " / " + N;
            var last = mine[c - 1];
            $("wLast").innerHTML = last ? (c) + '. çözüm: <b dir="ltr">' + K.fmtR(last) + '</b><button type="button" data-p="+2" class="' + (last.pen === "+2" ? "on" : "") + '">+2</button><button type="button" data-p="dnf" class="' + (last.pen === "dnf" ? "on" : "") + '">DNF</button>' : '<span>Karıştırmayı uygula, sonra timer\'ı başlat.</span>';
            Array.prototype.forEach.call($("wLast").querySelectorAll("[data-p]"), function (b) { b.onclick = function () { setPen(b.getAttribute("data-p")); }; });
            var st = K.stats(mine), mo = c >= 3 && c < N ? K.aoN([0, 1, 2].map(function (i) { return K.val(mine[i]); }), 3) : null;
            var tile = function (l, v, hl) { return '<div class="ok-stat' + (hl ? " hl" : "") + '"><span>' + l + '</span><b dir="ltr">' + v + '</b></div>'; };
            $("wStats").innerHTML = tile("Ao5", done ? fmt(K.aoN(mine.map(K.val), N)) : "–", 1) + tile("En iyi", fmt(st.best)) + tile(done ? "Sıra" : "Ortalama", done ? (rankOf(K.uid()) || "–") + "." : fmt(st.mean));
            if (timer) timer.refresh();
            $("wTimer").hidden = done;
        }
        $("wPlay").hidden = !(joined && open);
        // canlı: son 75 sn içinde sayfada olanlar
        var live = open ? rs.filter(function (r) { return !r.me && Date.now() - r.z < LIVE_MS && r.s !== "bitti"; }) : [];
        $("wLiveBox").hidden = !open;
        $("wLiveN").textContent = live.length ? live.length + " kişi" : "";
        $("wLive").innerHTML = live.length ? live.map(function (r) {
            var run = r.s === "çözüyor" || r.s === "inceliyor";
            return '<div class="ok-mem"><span class="ok-mem-r"><span class="ok-dot' + (run ? " run" : " on") + '"></span></span><div class="ok-mem-n"><b>' + esc(r.n) + '</b><small>' + (run ? r.s + "…" : r.list.length + ". çözümü bitirdi") + '</small>' + chips(r.list) + '</div><div class="ok-mem-a" dir="ltr">' + r.list.length + '/' + N + '<small>çözüm</small></div></div>';
        }).join("") : '<p class="ok-empty">Şu an seninle aynı anda yarışan yok. Kimseyi beklemene gerek yok, çözümlerine başla!</p>';
        // sıralama
        var board = open ? doc : prevDoc, w = open ? cur : prev, brs = open ? rs : rows(prevDoc);
        $("wBoardT").textContent = open ? "🏆 Canlı sıralama" : "🏆 Geçen hafta sonu: " + w.name;
        $("wBoardS").textContent = open ? brs.filter(function (r) { return r.a != null; }).length + " kişi tamamladı" : board && board.L && Object.keys(board.L).length ? dateLabel(w) + " · " + Object.keys(board.L).length + " yarışmacı" : dateLabel(w);
        $("wBoard").innerHTML = podium(brs) + (brs.length ? table(brs) : '<p class="ok-empty">' + (open ? "Henüz kimse süre girmedi. İlk sen ol!" : "Bu yarışmaya kimse katılmadı.") + '</p>');
    }

    /* ---------- başlat ---------- */
    function init() {
        cur = weekend(Date.now()); prev = info(cur.sat - 7 * D);
        $("wGo").onclick = go;
        $("wShare").onclick = share;
        render();
        var p = isOpen() ? poll() : Promise.all([load(prev).then(function (o) { prevDoc = o || { L: {} }; }), Promise.resolve()]).then(render);
        p.then(function () { if (isOpen() && new URLSearchParams(location.search).get("katil") && mine && mine.length < N) go(); });
        startPoll();
        // her saniye geri sayım; açılış/kapanış anında sayfa kendini yeniler
        var wasOpen = isOpen();
        setInterval(function () {
            renderHero();
            var o = isOpen();
            if (o !== wasOpen) { wasOpen = o; joined = joined && o; if (!o) { prev = cur; prevDoc = doc; cur = weekend(Date.now()); } else { mine = null; poll(); } render(); }
        }, 1000);
        if (window.Account && Account.onChange) Account.onChange(function (u) { if (u && mine == null && isOpen()) poll(); renderHero(); });
        document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && isOpen()) { poll(); if (joined && mine && mine.length < N) writeMe(lastStatus); } });
    }
    // şimdilik yalnız tester rolündekiler (OdaKit.gate)
    function boot() { K.gate(init); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
