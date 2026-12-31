/* =========================================================
   Takım düellosu (/icerikler/duello): 1v1, 2v2, 3v3 — yalnız Bluetooth akıllı küple.
   Herkes aynı karıştırmayı çözer. Bir turda takımın süresi = takımdaki herkesin süresinin ortalaması
   (2v2'de iki süre toplanıp 2'ye, 3v3'te üç süre toplanıp 3'e bölünür; biri DNF ise takım DNF).
   Maç formatı mo3 / ao5 / ao12: takım süreleriyle ortalama alınır, düşük olan kazanır.
   Firestore: duels/{kod} tek belge (her yoklama tek okuma). Slot 0..mode-1 = Kırmızı, mode..2*mode-1 = Mavi.
   Küp bağlantısı, karıştırma takibi ve süre akilli-kup.js'ten gelir (window.AK_HOOKS).
========================================================= */
(function () {
    "use strict";
    var K = window.OdaKit, $ = K.$, esc = K.esc;
    var DNF = 99999999, SLOTS = 6;
    var TEAM = [{ k: "a", name: "Kırmızı", col: "#ef4444" }, { k: "b", name: "Mavi", col: "#3b82f6" }];
    var duel = null; // { code, doc, me (slot), pollT, seenRound, shown, advT }
    var pendingJoin = null;

    function fmt(ms) { if (ms == null || isNaN(ms)) return "-"; if (ms >= DNF) return "DNF"; var s = Number.isInteger(ms) ? Math.floor(ms / 10) / 100 : Math.round(ms / 10) / 100; if (s < 60) return s.toFixed(2); var m = Math.floor(s / 60); return m + ":" + (s - m * 60).toFixed(2).padStart(5, "0"); }
    function listOf(s) { return String(s || "").split(",").filter(function (x) { return x !== ""; }).map(Number); }
    function fmtName(n) { return n === 3 ? "mo3" : n === 12 ? "ao12" : "ao5"; }
    function avgOf(arr, n) {
        if (arr.length < n) return null;
        var a = arr.slice(0, n);
        if (n !== 3) a = a.slice().sort(function (x, y) { return x - y; }).slice(1, -1);
        if (a.some(function (x) { return x >= DNF; })) return DNF;
        return a.reduce(function (x, y) { return x + y; }, 0) / a.length;
    }
    function connected() { return !!(window.AkilliKup && AkilliKup.state && AkilliKup.state().conn); }
    function msg(t, bad) { var m = $("dMsg"); m.innerHTML = t || ""; m.className = "ok-msg" + (bad ? " bad" : ""); }

    /* ---------- belge yardımcıları ---------- */
    function slotsOf(d) {
        var out = [];
        for (var s = 0; s < (d.mode || 1) * 2; s++) out.push({ s: s, team: s < d.mode ? 0 : 1, uid: d["u" + s] || "", name: d["n" + s] || "", x: d["x" + s] || "", l: listOf(d["l" + s]) });
        return out;
    }
    function mySlot(d) { var me = K.uid(); for (var s = 0; s < SLOTS; s++) if (me && d["u" + s] === me) return s; return -1; }
    function filled(d) { return slotsOf(d).filter(function (p) { return p.uid; }); }
    function full(d) { return filled(d).length === d.mode * 2; }
    // i. tur için takım süresi: takımdaki oyuncuların ortalaması (hepsi bitirmediyse null)
    function teamTime(d, team, i) {
        var ps = slotsOf(d).filter(function (p) { return p.uid && p.team === team; });
        if (!ps.length) return null;
        var v = ps.map(function (p) { return p.l[i]; });
        if (v.some(function (x) { return x == null; })) return null;
        if (v.some(function (x) { return x >= DNF; })) return DNF;
        return v.reduce(function (a, b) { return a + b; }, 0) / v.length;
    }
    function roundDone(d, i) { return filled(d).every(function (p) { return p.l[i] != null; }); }
    function matchData(d) {
        var n = d.fmt || 5, ta = [], tb = [], wa = 0, wb = 0, res = [];
        for (var i = 0; i < n; i++) {
            var a = teamTime(d, 0, i), b = teamTime(d, 1, i);
            if (a == null || b == null) break;
            ta.push(a); tb.push(b);
            var w = a < b ? 0 : b < a ? 1 : -1; res.push(w); if (w === 0) wa++; else if (w === 1) wb++;
        }
        var aa = avgOf(ta, n), ab = avgOf(tb, n), win = aa == null || ab == null ? null : aa < ab ? 0 : ab < aa ? 1 : (wa > wb ? 0 : wb > wa ? 1 : -1);
        return { n: n, f: fmtName(n), ta: ta, tb: tb, wa: wa, wb: wb, res: res, aa: aa, ab: ab, win: win, played: ta.length };
    }
    function over(d) { return d.st === "end" || (d.st === "run" && matchData(d).played >= (d.fmt || 5)); }

    /* ---------- Firestore ---------- */
    function patch(fields) { fields.ts = new Date(); return K.patch("/duels/" + duel.code, fields); }
    function create() {
        if (!K.signedIn()) { Account.openLogin && Account.openLogin(); return; }
        if (!connected()) { msg("⚔️ Düello yalnızca Bluetooth akıllı küple oynanır. Önce yukarıdan <b>küpünü bağla</b>.", 1); $("akConnBox").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
        var mode = +(document.querySelector('input[name="dMode"]:checked') || {}).value || 1;
        var fm = +(document.querySelector('input[name="dFmt"]:checked') || {}).value || 5;
        var lim = +(document.querySelector('input[name="dLim"]:checked') || {}).value || 0;
        var c = K.code5(), me = K.uid(), f = { host: me, mode: mode, fmt: fm, lim: lim, round: 0, scr: "", st: "lobby", ts: new Date() };
        for (var s = 0; s < SLOTS; s++) { f["u" + s] = ""; f["n" + s] = ""; f["x" + s] = ""; f["l" + s] = ""; }
        f.u0 = me; f.n0 = K.myName(); f.x0 = "hazır";
        msg("Oda kuruluyor…");
        K.api("/duels?documentId=" + c, { method: "POST", body: JSON.stringify({ fields: K.fieldsOf(f) }) }).then(function (r) {
            if (!r.ok) throw new Error(r.status);
            msg(""); enter(c);
        }).catch(function (e) { msg("Oda kurulamadı (" + esc(e.message) + ").", 1); });
    }
    function join(c) {
        c = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (c.length !== 5) { msg("Oda kodu 5 karakter olmalı.", 1); return; }
        if (!K.signedIn()) { pendingJoin = c; Account.openLogin && Account.openLogin(); return; }
        if (!connected()) { pendingJoin = c; msg("🧊 Önce yukarıdan <b>akıllı küpünü bağla</b>; bağlanınca odaya kendiliğinden girersin.", 1); $("akConnBox").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
        pendingJoin = null; msg("Odaya bağlanılıyor…");
        K.getDoc("/duels/" + c).then(function (d) {
            if (!d) throw new Error("Oda bulunamadı");
            if (mySlot(d) >= 0) return enter(c);
            if (d.st !== "lobby") throw new Error("Maç başlamış, şu an katılamazsın");
            // az kişili takıma otur
            var ps = slotsOf(d), na = ps.filter(function (p) { return p.team === 0 && p.uid; }).length, nb = ps.filter(function (p) { return p.team === 1 && p.uid; }).length;
            var free = ps.filter(function (p) { return !p.uid; }).sort(function (x, y) { var px = x.team === 0 ? na : nb, py = y.team === 0 ? na : nb; return px - py || x.s - y.s; })[0];
            if (!free) throw new Error("Oda dolu");
            var f = {}; f["u" + free.s] = K.uid(); f["n" + free.s] = K.myName(); f["x" + free.s] = "hazır"; f["l" + free.s] = "";
            duel = { code: c };
            return patch(f).then(function (r) { if (!r.ok) throw new Error(r.status === 403 ? "Koltuk dolmuş olabilir, tekrar dene" : r.status); enter(c); });
        }).catch(function (e) { duel = null; msg(esc(e.message), 1); });
    }
    function enter(c) {
        duel = { code: c, doc: null, me: -1, seenRound: -1, shown: "", lastX: "" };
        try { history.replaceState(null, "", "?duel=" + c); } catch (e) {}
        $("dLobby").hidden = true; $("dRoom").hidden = false; $("dTableBox").hidden = false; msg(""); document.documentElement.classList.add("ok-inroom");
        // canlı dinleme: maç belgesi yalnız değişince okunur (eskiden 1,5 sn'de bir okunuyordu)
        var code = c;
        duel.w = K.watch("/duels/" + c, function (d) { if (duel && duel.code === code) onDoc(d); }, 4000);
        duel.limI = setInterval(limTick, 250);
    }
    /* ---------- süre sınırı: turda ilk biten olunca kalanların d.lim saniyesi var; dolunca çözüm DNF sayılır.
       Herkes kendi süresini kendisi DNF'ler; bağlantısı kopan oyuncu için oda sahibi 15 sn sonra DNF yazar ---------- */
    function limOf(d) { return d && +d.lim > 0 ? +d.lim : 0; }
    function limLeft() {
        var d = duel && duel.doc; if (!d || d.st !== "run" || !limOf(d) || over(d)) return null;
        var ri = (d.round || 1) - 1;
        if (!duel.fs || duel.fs.r !== d.round || roundDone(d, ri)) return null;
        return duel.fs.t + limOf(d) * 1000 - Date.now();
    }
    function limNote(d) {
        var ri = (d.round || 1) - 1;
        if (!limOf(d) || d.st !== "run" || roundDone(d, ri)) return;
        if (filled(d).some(function (p) { return p.l[ri] != null; })) { if (!duel.fs || duel.fs.r !== d.round) duel.fs = { r: d.round, t: Date.now() }; }
        else if (duel.fs && duel.fs.r === d.round) duel.fs = null;
    }
    function limTick() {
        var left = limLeft(), el = $("dLimC");
        if (left == null) { if (el) el.textContent = ""; return; }
        var sec = Math.max(0, Math.ceil(left / 1000));
        if (el) el.textContent = sec + " sn";
        if (left <= 0 && canSolve() && !duel.limDone) {
            duel.limDone = duel.doc.round;
            if (window.AkilliKup && AkilliKup.giveUp) AkilliKup.giveUp("Süre doldu");
            if (canSolve()) submit(DNF);
            K.toast("⏱️ Süre doldu: bu tur DNF sayıldı.");
        }
        var d = duel.doc;
        if (left <= -15000 && d.host === K.uid() && duel.limHost !== d.round) {
            duel.limHost = d.round;
            var ri = (d.round || 1) - 1, f = {}, any = false;
            filled(d).forEach(function (p) { if (p.l[ri] == null) { var L = p.l.slice(); while (L.length < ri) L.push(DNF); L[ri] = DNF; f["l" + p.s] = L.join(","); f["x" + p.s] = "süre doldu"; any = true; } });
            if (any) patch(f).then(poll);
        }
        if (window.AkilliKup && AkilliKup.renderHint && canSolve()) AkilliKup.renderHint();
    }
    function leaveUi() {
        if (!duel) return;
        if (duel.w) duel.w.stop(); clearTimeout(duel.advT); clearInterval(duel.limI); duel = null;
        if (window.raLive) { window.raLive(null); window.raDnd(false); }
        try { history.replaceState(null, "", location.pathname); } catch (e) {}
        $("dLobby").hidden = false; $("dRoom").hidden = true; $("dTableBox").hidden = true; closeFinal(); document.documentElement.classList.remove("ok-inroom");
        if (window.AkilliKup) AkilliKup.setScramble("");
    }
    function leave() {
        if (!duel || !duel.doc) { leaveUi(); return; }
        var d = duel.doc, host = d.host === K.uid(), s = duel.me, code = duel.code;
        K.ask(host ? "Odadan çıkarsan oda kapanır. Emin misin?" : d.st === "run" && !over(d) ? "Maç sürüyor. Çıkarsan takımın senin sürelerin olmadan devam eder." : "Odadan çıkılsın mı?", "Çık", true).then(function (ok) {
            if (!ok) return;
            if (host) K.api("/duels/" + code, { method: "DELETE" }).catch(function () {});
            else if (s >= 0) { var f = {}; f["u" + s] = ""; f["n" + s] = ""; f["x" + s] = ""; f["l" + s] = ""; patch(f).catch(function () {}); }
            leaveUi();
        });
    }
    // yazdıktan sonra ayrıca okumaya gerek yok: değişiklik canlı dinlemeyle gelir (yalnız yedek yoklamadaysa hemen bak)
    function poll() { if (duel && duel.w && duel.w.polling && duel.w.polling()) duel.w.refresh(); }
    function onDoc(d) {
        {
            if (!d) { leaveUi(); K.ask("Oda kapatıldı.", "Tamam"); return; }
            var was = duel.me;
            duel.doc = d; duel.me = mySlot(d);
            if (was >= 0 && duel.me < 0) { leaveUi(); K.ask("Oda sahibi seni odadan çıkardı.", "Tamam"); return; }
            if (d.st === "run" && d.round !== duel.seenRound) { duel.seenRound = d.round; if (window.AkilliKup) AkilliKup.setScramble(d.scr || ""); }
            if (d.st !== "run" && duel.seenRound !== -1) { duel.seenRound = -1; if (window.AkilliKup) AkilliKup.setScramble(""); }
            limNote(d);
            hostTick(d);
            render(d);
        }
    }
    // Oda sahibi: tur bitince 3 sn sonra sıradaki tura geçer; son tur bitince maçı bitirir
    function hostTick(d) {
        if (d.host !== K.uid() || d.st !== "run") return;
        var i = (d.round || 1) - 1;
        if (!roundDone(d, i) || duel.advT) return;
        duel.advT = setTimeout(function () { duel && (duel.advT = 0); next(); }, 3000);
    }
    function next() {
        if (!duel || !duel.doc) return;
        var d = duel.doc, n = d.fmt || 5;
        if (d.st !== "run" || !roundDone(d, (d.round || 1) - 1)) return;
        if (d.round >= n) { patch({ st: "end" }).then(poll); return; }
        // tur başına bir kez (karıştırma üretilirken yoklama next'i tekrar çağırabilir); rövanşta tur 1'e döner, scr ayırt eder
        if (duel.nexting === d.round + ":" + d.scr) return;
        duel.nexting = d.round + ":" + d.scr;
        AkilliKup.officialScr("333").then(function (scr) {
            if (!duel || !duel.doc || duel.doc.round !== d.round || duel.doc.scr !== d.scr || duel.doc.st !== "run") return;
            patch({ round: d.round + 1, scr: scr }).then(poll);
        });
    }
    function start() {
        var d = duel && duel.doc; if (!d) return;
        if (!full(d)) { K.toast("Tüm koltuklar dolmadan maç başlamaz."); return; }
        if (duel.starting) return;
        duel.starting = true;
        var du = duel;
        AkilliKup.officialScr("333").then(function (scr) {
            du.starting = false;
            if (duel !== du || !duel.doc || duel.doc.st === "run") return;
            var f = { st: "run", round: 1, scr: scr };
            slotsOf(duel.doc).forEach(function (p) { f["l" + p.s] = ""; f["x" + p.s] = p.uid ? "bekliyor" : ""; });
            closeFinal(); duel.shown = "";
            patch(f).then(poll);
        });
    }
    function toLobby() {
        var d = duel && duel.doc; if (!d) return;
        var f = { st: "lobby", round: 0, scr: "" };
        slotsOf(d).forEach(function (p) { f["l" + p.s] = ""; f["x" + p.s] = p.uid ? "hazır" : ""; });
        closeFinal(); patch(f).then(poll);
    }
    // Oda sahibi: oyuncuyu diğer takıma geçirir (boş koltuk yoksa diğer takımın son oyuncusuyla yer değiştirir)
    function swap(s) {
        var d = duel.doc, ps = slotsOf(d), p = ps[s], other = ps.filter(function (q) { return q.team !== p.team; });
        var dst = other.filter(function (q) { return !q.uid; })[0] || other[other.length - 1];
        var f = {}, keys = ["u", "n", "x", "l"];
        keys.forEach(function (k) { f[k + dst.s] = d[k + s] || ""; f[k + s] = d[k + dst.s] || ""; });
        patch(f).then(poll);
    }
    function kick(s) {
        var d = duel.doc;
        K.ask("<b>" + esc(d["n" + s]) + "</b> odadan çıkarılsın mı?", "Çıkar", true).then(function (ok) {
            if (!ok) return; var f = {}; f["u" + s] = ""; f["n" + s] = ""; f["x" + s] = ""; f["l" + s] = ""; patch(f).then(poll);
        });
    }

    /* ---------- benim durumum / sürem ---------- */
    var xT = 0, xPending = null;
    function setX(t) {
        if (!duel || duel.me < 0 || duel.lastX === t) return;
        duel.lastX = t; xPending = t;
        if (xT) return;
        var flush = function () { xT = 0; if (!duel || xPending == null || duel.me < 0) return; var f = {}; f["x" + duel.me] = xPending; xPending = null; patch(f); };
        xT = setTimeout(flush, 500);
    }
    function canSolve() {
        var d = duel && duel.doc; if (!d || d.st !== "run" || duel.me < 0) return false;
        return listOf(d["l" + duel.me]).length < (d.round || 1) && !over(d);
    }
    function submit(ms) {
        var d = duel && duel.doc; if (!d || duel.me < 0 || d.st !== "run") return;
        var ri = (d.round || 1) - 1, L = listOf(d["l" + duel.me]);
        if (L.length > ri) return; // bu turda zaten gönderdi
        while (L.length < ri) L.push(DNF);
        L[ri] = ms;
        if (ms > 0 && ms < DNF && window.raPracticed) window.raPracticed();
        var f = {}; f["l" + duel.me] = L.join(","); f["x" + duel.me] = "bitti"; duel.lastX = "bitti";
        d["l" + duel.me] = f["l" + duel.me]; // hemen göster
        clearTimeout(xT); xT = 0; xPending = null;
        patch(f).then(function (r) { if (!r.ok) K.toast("Süre gönderilemedi (" + r.status + "), tekrar deneniyor…"); poll(); }, function () { K.toast("Bağlantı hatası: süre gönderilemedi."); });
        render(d);
    }
    function setDnf(dnf, ms) {
        var d = duel && duel.doc; if (!d || duel.me < 0) return;
        var ri = (d.round || 1) - 1, L = listOf(d["l" + duel.me]);
        if (L.length !== ri + 1) return; // tur ilerlediyse değiştirilemez
        L[ri] = dnf ? DNF : ms;
        var f = {}; f["l" + duel.me] = L.join(","); d["l" + duel.me] = f["l" + duel.me];
        patch(f).then(poll); render(d);
    }
    // karıştırma görseli / canlı 3D küp (cube-view.js)
    var dCube = null;
    function vizScr(d) {
        var box = $("dViz"); if (!box || !window.CubeView || connected()) return;
        if (d && d.st === "run" && d.scr && !over(d)) CubeView.scramble(box, "333", d.scr);
        else if (box._cvKey) { box._cvKey = ""; box.innerHTML = ""; box.removeAttribute("data-mode"); }
    }
    window.AK_HOOKS = {
        init: function () {},
        move: function (m) { if (dCube) dCube.move(m); },
        sync: function (alg) { if (dCube) dCube.reset(alg); },
        gyro: function (q) { if (dCube) dCube.gyro(q); },
        canSolve: canSolve,
        scramble: function () { var d = duel && duel.doc; return d && d.st === "run" ? d.scr : ""; },
        scrambling: function (p, n) { if (canSolve()) setX("karıştırıyor"); },
        ready: function () { if (canSolve()) setX("hazır ✓"); },
        start: function () { if (canSolve()) setX("çözüyor"); },
        // aşama (Cross/F2L/OLL/PLL): rakip çözümde nerede olduğunu görsün (çözüm başına birkaç yazma)
        stage: function (s) { if (canSolve() && s) setX("çözüyor · " + s); },
        done: function (ms) { if (canSolve()) submit(ms); },
        dnf: function (dnf, ms) { setDnf(dnf, ms); },
        conn: function (on) {
            renderReq();
            if (!dCube && window.CubeView && $("dViz")) dCube = CubeView.live($("dViz"));
            if (dCube) { if (on) dCube.show(); else { dCube.hide(); vizScr(duel && duel.doc); } }
            if (on && pendingJoin && !duel) join(pendingJoin);
            if (duel && duel.me >= 0) setX(on ? (duel.doc && duel.doc.st === "run" ? "karıştırıyor" : "hazır") : "küp bağlı değil");
        },
        hint: function (phase, h) {
            var d = duel && duel.doc;
            if (!connected()) return "🔗 Düello için akıllı küpünü bağla.";
            if (!d) return "Bir oda kur ya da koda katıl.";
            if (d.st === "lobby") return full(d) ? (d.host === K.uid() ? "Herkes hazır. <b>Maçı başlat</b>!" : "Herkes hazır, oda sahibinin başlatması bekleniyor…") : "Oyuncular bekleniyor… Kodu arkadaşlarınla paylaş.";
            if (over(d)) return "🏁 Maç bitti.";
            if (!canSolve() && duel.me >= 0) return "✅ Turu bitirdin. Diğer oyuncular bekleniyor…";
            var left = limLeft();
            if (left != null) return "⏱️ <b>" + Math.max(0, Math.ceil(left / 1000)) + " sn</b> içinde bitirmezsen DNF · " + h;
            return h;
        }
    };

    /* ---------- çizim ---------- */
    function renderReq() { $("dReq").hidden = connected(); }
    function render(d) {
        if (!duel) return;
        renderReq(); vizScr(d);
        $("dCode").textContent = duel.code;
        var n = d.fmt || 5, m = matchData(d), ps = slotsOf(d), me = duel.me, host = d.host === K.uid(), ri = Math.max(1, d.round || 1) - 1, isOver = over(d);
        $("dFmt").textContent = d.mode + "v" + d.mode + " · " + fmtName(n) + (limOf(d) ? " · ⏱️ " + (limOf(d) >= 60 ? limOf(d) / 60 + " dk" : limOf(d) + " sn") : "");
        $("dRound").textContent = d.st === "lobby" ? "Lobi · " + filled(d).length + "/" + d.mode * 2 : isOver ? "Bitti" : "Tur " + Math.min(d.round || 1, n) + " / " + n;
        // takımlar
        [0, 1].forEach(function (t) {
            var tp = ps.filter(function (p) { return p.team === t; }), tt = d.st === "run" ? teamTime(d, t, ri) : null;
            var teamWin = isOver && m.win === t;
            var avg = t === 0 ? m.aa : m.ab;
            var html = '<div class="dv-team-h"><b>' + TEAM[t].name + (d.mode > 1 ? " takım" : "") + '</b><span>' + (t === 0 ? m.wa : m.wb) + '</span></div>' +
                '<div class="dv-tt"><small>' + (d.st === "run" && !isOver ? (d.mode > 1 ? "Bu tur takım süresi" : "Bu tur") : isOver ? "Maç " + m.f : "Takım") + '</small><b dir="ltr">' + (d.st === "run" && !isOver ? (tt == null ? "…" : fmt(tt)) : isOver ? fmt(avg) : (d.mode > 1 ? d.mode + " kişi" : "1 kişi")) + '</b>' +
                '</div>' +
                tp.map(function (p) {
                    if (!p.uid) return '<div class="dv-pl empty">' + (d.st === "lobby" ? "Boş koltuk · kodu paylaş" : "Boş") + '</div>';
                    var t2 = p.l[ri], acts = host && d.st === "lobby" ? '<button type="button" data-sw="' + p.s + '" title="Diğer takıma geçir">⇄ takım</button>' + (p.uid !== K.uid() ? '<button type="button" data-k="' + p.s + '" title="Odadan çıkar">✕</button>' : "") : "";
                    return '<div class="dv-pl' + (p.s === me ? " me" : "") + '"><div class="dv-pl-n">' + esc(p.name) + (p.s === me ? " <small>(sen)</small>" : "") + (p.uid === d.host ? " <small>👑</small>" : "") + '</div>' +
                        '<div class="dv-pl-t" dir="ltr">' + (d.st === "run" && !isOver ? (t2 == null ? "—" : fmt(t2)) : "") + '</div>' +
                        '<div class="dv-pl-s"><span class="ok-dot' + (/çözüyor/.test(p.x) ? " run" : /bağlı değil/.test(p.x) ? "" : " on") + '"></span>' + esc(p.x || "") + acts + '</div></div>';
                }).join("");
            var el = $(t === 0 ? "dTeamA" : "dTeamB"); el.innerHTML = html; el.classList.toggle("win", teamWin);
        });
        Array.prototype.forEach.call(document.querySelectorAll("#dRoom [data-sw]"), function (b) { b.onclick = function () { swap(+b.getAttribute("data-sw")); }; });
        Array.prototype.forEach.call(document.querySelectorAll("#dRoom [data-k]"), function (b) { b.onclick = function () { kick(+b.getAttribute("data-k")); }; });
        $("dVsS").textContent = d.mode > 1 ? "takım süresi = " + d.mode + " sürenin ortalaması" : "";
        // tur noktaları
        var dots = ""; for (var i = 0; i < n; i++) { var w = m.res[i]; dots += '<span class="' + (w === 0 ? "a" : w === 1 ? "b" : w === -1 ? "t" : "") + (d.st === "run" && !isOver && i === ri ? " cur" : "") + '" title="' + (i + 1) + '. tur">' + (i + 1) + '</span>'; }
        $("dRounds").innerHTML = d.st === "lobby" ? "" : dots;
        // kontrol
        var hint = "", btns = "";
        if (d.st === "lobby") {
            hint = full(d) ? (host ? "Herkes geldi. Maçı başlatabilirsin." : "Oda sahibinin maçı başlatması bekleniyor…") : "Oyuncular bekleniyor (<b>" + filled(d).length + "/" + d.mode * 2 + "</b>). Kodu ya da bağlantıyı paylaş." + (host && d.mode > 1 ? " Oyuncuları ⇄ ile takım değiştirebilirsin." : "");
            if (host) btns = '<button type="button" class="btn primary" id="dStart"' + (full(d) ? "" : " disabled") + '>▶ Maçı başlat</button>';
        } else if (isOver) {
            hint = m.win === -1 ? "🤝 Berabere!" : "🏆 <b>" + TEAM[m.win].name + (d.mode > 1 ? " takım" : "") + "</b> kazandı · " + m.f + " " + fmt(m.win === 0 ? m.aa : m.ab);
            btns = '<button type="button" class="btn" id="dShowFin">🏁 Sonuçlar</button>' + (host ? '<button type="button" class="btn primary" id="dRematch">🔁 Rövanş</button><button type="button" class="btn" id="dToLobby">↩ Lobiye dön</button>' : "");
        } else {
            var waiting = filled(d).filter(function (p) { return p.l[ri] == null; }).map(function (p) { return p.name; });
            hint = roundDone(d, ri) ? "Tur bitti! Sıradaki tur birazdan başlıyor…" : "Herkes aynı karıştırmayı çözüyor. Bekleniyor: <b>" + esc(waiting.join(", ")) + "</b>";
            if (limLeft() != null) hint += ' · ⏱️ <b id="dLimC" dir="ltr">' + Math.max(0, Math.ceil(limLeft() / 1000)) + ' sn</b>';
            // çözümü istediği an bırakabilir: bu tur DNF sayılır
            if (canSolve()) btns = '<button type="button" class="btn sm" id="dGiveUp">🏳️ DNF olarak bırak</button>';
            if (host) btns += '<button type="button" class="btn sm" id="dToLobby">↩ Maçı bitir, lobiye dön</button>';
        }
        $("dHint").innerHTML = hint; $("dBtns").innerHTML = btns;
        if ($("dStart")) $("dStart").onclick = start;
        if ($("dGiveUp")) $("dGiveUp").onclick = function () {
            K.ask("Bu tur DNF olarak bırakılsın mı?", "DNF olarak bırak", true).then(function (ok) {
                if (!ok || !canSolve()) return;
                if (window.AkilliKup && AkilliKup.giveUp) AkilliKup.giveUp("Bırakıldı");
                if (canSolve()) submit(DNF);
            });
        };
        if ($("dRematch")) $("dRematch").onclick = start;
        if ($("dToLobby")) $("dToLobby").onclick = function () { K.ask("Maç bitirilip lobiye dönülsün mü?", "Lobiye dön").then(function (ok) { if (ok) toLobby(); }); };
        if ($("dShowFin")) $("dShowFin").onclick = function () { showFinal(d); };
        renderTable(d, m);
        appLive(d, m);
        // maç bitti penceresi (bir kez)
        if (isOver) { var fk = duel.code + "|" + ps.map(function (p) { return p.l.join(","); }).join("|"); if (duel.shown !== fk) { duel.shown = fk; showFinal(d); } }
        if (window.AkilliKup) AkilliKup.renderHint();
    }
    // Uygulamada: bildirim çubuğunda canlı kart (tur, skor, süre sınırı) ve maç sürerken Rahatsız Etmeyin
    function appLive(d, m) {
        if (!window.raLive) return;
        var run = d.st === "run" && !over(d) && duel.me >= 0, ri = Math.max(1, d.round || 1) - 1;
        window.raDnd(run);
        if (d.st === "lobby") { window.raLive({ title: "⚔️ Düello · " + d.mode + "v" + d.mode, text: "Lobi · " + filled(d).length + "/" + d.mode * 2 + " oyuncu", url: "/icerikler/duello?duel=" + duel.code }); return; }
        if (!run) { window.raLive(null); return; }
        var left = limLeft(), mine = duel.me >= 0 ? slotsOf(d)[duel.me].l[ri] : null;
        var st = roundDone(d, ri) ? "tur bitti" : mine != null ? "rakip bekleniyor" : left != null ? "süre işliyor, bitir!" : "sıra sende";
        window.raLive({ title: "⚔️ Düello · Tur " + Math.min(d.round || 1, m.n) + "/" + m.n, text: TEAM[0].name + " " + m.wa + " - " + m.wb + " " + TEAM[1].name + " · " + st,
            url: "/icerikler/duello?duel=" + duel.code, end: left != null && mine == null ? duel.fs.t + limOf(d) * 1000 : 0 });
    }
    function renderTable(d, m) {
        var ps = filled(d), n = d.fmt || 5, box = $("dTable");
        if (d.st === "lobby" || !m.played && !ps.some(function (p) { return p.l.length; })) { box.innerHTML = '<p class="ok-empty" style="padding:12px">Maç başlayınca tur tur süreler burada görünür.</p>'; $("dSum").innerHTML = ""; return; }
        var rows = [], last = Math.min(n, Math.max.apply(null, ps.map(function (p) { return p.l.length; }).concat([m.played]))) - 1;
        for (var i = last; i >= 0; i--) {
            var a = teamTime(d, 0, i), b = teamTime(d, 1, i), w = m.res[i];
            rows.push('<tr><td class="n">' + (i + 1) + '</td>' + ps.map(function (p) { var x = p.l[i]; return '<td class="' + (p.s === duel.me ? "me " : "") + (x >= DNF ? "dnf" : "") + '" dir="ltr">' + (x == null ? "…" : fmt(x)) + '</td>'; }).join("") +
                (d.mode > 1 ? '<td dir="ltr" class="' + (w === 0 ? "best" : "") + '" style="color:' + TEAM[0].col + '"><b>' + (a == null ? "…" : fmt(a)) + '</b></td><td dir="ltr" class="' + (w === 1 ? "best" : "") + '" style="color:' + TEAM[1].col + '"><b>' + (b == null ? "…" : fmt(b)) + '</b></td>' : '') +
                '<td>' + (w === 0 ? "🔴" : w === 1 ? "🔵" : w === -1 ? "🤝" : "") + '</td></tr>');
        }
        box.innerHTML = '<table class="ok-t"><thead><tr><th class="n">Tur</th>' + ps.map(function (p) { return '<th class="' + (p.s === duel.me ? "me" : "") + '" style="color:' + TEAM[p.team].col + '">' + esc(p.name.length > 9 ? p.name.slice(0, 8) + "…" : p.name) + '</th>'; }).join("") +
            (d.mode > 1 ? '<th style="color:' + TEAM[0].col + '">Kırmızı</th><th style="color:' + TEAM[1].col + '">Mavi</th>' : '') + '<th></th></tr></thead><tbody>' + rows.join("") + '</tbody></table>';
        // ortalama ancak format tamamlanınca (ör. ao12 için 12 tur) hesaplanır; öncesinde kaç tur oynandığı görünür
        var tile = function (l, v, col) { return '<div class="ok-stat"><span style="color:' + col + '">' + l + '</span><b dir="ltr">' + v + '</b></div>'; };
        var av = function (x) { return x != null ? fmt(x) : m.played + "/" + n; };
        $("dSum").innerHTML = tile("Kırmızı " + m.f, av(m.aa), TEAM[0].col) + tile("Skor", m.wa + " - " + m.wb, "var(--text-soft)") + tile("Mavi " + m.f, av(m.ab), TEAM[1].col);
    }

    /* ---------- maç sonu ---------- */
    function closeFinal() { var f = $("dFinal"); if (f) f.remove(); }
    function shareText(d, m) {
        var ps = filled(d), team = function (t) { return ps.filter(function (p) { return p.team === t; }).map(function (p) { return p.name; }).join(" & "); };
        var w = m.win == null || m.win === -1 ? "🤝 Berabere" : "🏆 Kazanan: " + TEAM[m.win].name + " (" + team(m.win) + ")";
        return "⚔️ Rubik Academy " + d.mode + "v" + d.mode + " düello (" + m.f + ")\n🔴 " + team(0) + ": " + fmt(m.aa) + " (" + m.ta.map(fmt).join(", ") + ")\n🔵 " + team(1) + ": " + fmt(m.ab) + " (" + m.tb.map(fmt).join(", ") + ")\n" + w + " · Tur skoru " + m.wa + "-" + m.wb + "\nrubikacademy.fun/icerikler/duello";
    }
    function showFinal(d) {
        closeFinal();
        var m = matchData(d), ps = filled(d), host = d.host === K.uid();
        var col = function (t) {
            var avg = t === 0 ? m.aa : m.ab, list = t === 0 ? m.ta : m.tb;
            return '<div class="' + TEAM[t].k + (m.win === t ? " win" : "") + '"><small>' + TEAM[t].name + (d.mode > 1 ? " takım" : "") + (m.win === t ? " · 🏆" : "") + '</small><b dir="ltr">' + fmt(avg) + '</b><p>' + esc(ps.filter(function (p) { return p.team === t; }).map(function (p) { return p.name; }).join(" · ")) + '</p><p dir="ltr">' + list.map(fmt).join(" · ") + '</p></div>';
        };
        var box = document.createElement("div"); box.className = "ok-modal"; box.id = "dFinal";
        box.innerHTML = '<div class="ok-modal-b wide"><h3>🏁 Maç bitti · ' + d.mode + 'v' + d.mode + ' ' + m.f + '</h3><p>' + (m.win === -1 || m.win == null ? "🤝 <b>Berabere</b>" : "🏆 <b>" + TEAM[m.win].name + (d.mode > 1 ? " takım" : "") + "</b> kazandı") + ' · tur skoru <b>' + m.wa + ' - ' + m.wb + '</b></p>' +
            '<div class="dv-fin-teams">' + col(0) + col(1) + '</div>' +
            (d.mode > 1 ? '<p style="font-size:12.5px">Her turda takım süresi, takımdaki ' + d.mode + ' oyuncunun süresinin ortalamasıdır.</p>' : '') +
            '<div class="ok-modal-a"><button type="button" class="btn" id="dFinShare">📤 Paylaş</button>' + (host ? '<button type="button" class="btn primary" id="dFinRe">🔁 Rövanş</button>' : '') + '<button type="button" class="btn" id="dFinX">Kapat</button></div></div>';
        document.body.appendChild(box);
        box.onclick = function (e) { if (e.target === box) closeFinal(); };
        $("dFinX").onclick = closeFinal;
        if ($("dFinRe")) $("dFinRe").onclick = function () { closeFinal(); start(); };
        $("dFinShare").onclick = function () { var t = shareText(d, m); if (navigator.share) navigator.share({ text: t }).catch(function () {}); else K.copy(t); };
    }

    /* ---------- başlat ---------- */
    function init() {
        $("dCreate").onclick = create;
        $("dJoin").onclick = function () { join($("dJoinIn").value); };
        $("dJoinIn").onkeydown = function (e) { if (e.key === "Enter") join($("dJoinIn").value); };
        $("dLeave").onclick = leave;
        $("dCopy").onclick = function () { if (duel) K.copy(location.origin + "/icerikler/duello?duel=" + duel.code); };
        $("dLoginBtn").onclick = function () { Account.openLogin && Account.openLogin(); };
        var upd = function () { $("dLogin").hidden = K.signedIn(); };
        if (window.Account && Account.onChange) Account.onChange(function (u) { upd(); if (u && pendingJoin && !duel) join(pendingJoin); });
        upd(); renderReq();
        var q = new URLSearchParams(location.search).get("duel");
        if (q) {
            $("dJoinIn").value = q.toUpperCase().slice(0, 5); pendingJoin = q.toUpperCase();
            setTimeout(function () { if (!duel && pendingJoin) { if (K.signedIn()) join(pendingJoin); else if (!(Account.isPending && Account.isPending())) msg("Düelloya katılmak için giriş yap ve küpünü bağla.", 1); } }, 1200);
        }
    }
    // şimdilik yalnız tester rolündekiler (OdaKit.gate)
    function boot() { K.gate(init); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
