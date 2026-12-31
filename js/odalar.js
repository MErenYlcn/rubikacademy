/* =========================================================
   Odalar (/icerikler/odalar): herkes oda kurar (8-16 üye), etkinlik seçer
   (2x2-5x5, Pyraminx, Skewb, Megaminx, FTO, Clock). Tur tur: aktif herkes i. çözümü bitirmeden kimse
   (i+1). karıştırmaya geçemez; i. çözümün karıştırması herkes için aynı (odanın tohumundan).
   Firestore: rooms/{kod} tek belge (M = üyeler) — her yoklama tek okuma.
========================================================= */
(function () {
    "use strict";
    var K = window.OdaKit, $ = K.$, esc = K.esc, fmt = K.fmt;
    // resmi karıştırma worker'da hazırlanınca ekranı güncelle
    K.onScramble(function () { if (room && room.doc && room.list) render(); });
    // bulmaca görselleri antrenördekilerle aynı (js/puzzle-icons.js)
    function evIc(id) { return window.PuzzleIcon ? PuzzleIcon(id) : ""; }
    var MINE_KEY = "oda-mine-v1", MODE_KEY = "oda-entry-v1", HB_MS = 120000, LIVE_MS = 300000, MAX_ROWS = 200;
    // giriş yöntemi (⚙️): "timer" dokunarak / boşluk, "manual" elle, "bt" akıllı küp
    function mode() { try { var v = localStorage.getItem(MODE_KEY); return v === "manual" || v === "bt" ? v : "timer"; } catch (e) { return "timer"; } }
    function btAllowed() { return !!(room && room.doc && room.doc.ev === "333" && window.OdaBT && OdaBT.supported()); }
    function useBt() { return mode() === "bt" && btAllowed(); }
    var room = null; // { code, doc, list (benim süreler), pollT, hbT, busy }
    var timer = null, bt = null, liveCube = null;

    /* ---------- lobi ---------- */
    function msg(t, bad) { var m = $("rMsg"); m.innerHTML = t || ""; m.className = "ok-msg" + (bad ? " bad" : ""); }
    function renderEvs() {
        $("rEvs").innerHTML = K.EVENTS.map(function (e, i) {
            return '<label><input type="radio" name="rEv" value="' + e.id + '"' + (e.id === "333" ? " checked" : "") + '><span><i>' + evIc(e.id) + '</i>' + esc(e.name) + '</span></label>';
        }).join("");
    }
    function mineList() { try { return JSON.parse(localStorage.getItem(MINE_KEY)) || []; } catch (e) { return []; } }
    function remember(code, name, ev, lock) {
        var l = mineList().filter(function (x) { return x.c !== code; });
        l.unshift({ c: code, n: name, e: ev, t: Date.now(), l: !!lock }); l = l.slice(0, 8);
        try { localStorage.setItem(MINE_KEY, JSON.stringify(l)); } catch (e) {}
    }
    function forget(code) { try { localStorage.setItem(MINE_KEY, JSON.stringify(mineList().filter(function (x) { return x.c !== code; }))); } catch (e) {} }
    function roomBtn(code, name, ev, sub, n, lock) {
        return '<button type="button" class="ok-room" data-c="' + esc(code) + '"><span class="ok-room-ev" title="' + esc(K.evInfo(ev).name) + '">' + evIc(ev) + '</span><span class="ok-room-tx"><b>' + (lock ? '<span class="ok-lock" title="Şifreli oda">🔒</span> ' : "") + esc(name) + '</b><small>' + sub + '</small></span>' + (n ? '<span class="ok-room-n">' + n + '</span>' : '') + '</button>';
    }
    function bindRooms(box) { Array.prototype.forEach.call(box.querySelectorAll("[data-c]"), function (b) { b.onclick = function () { join(b.getAttribute("data-c")); }; }); }
    function renderMine() {
        var l = mineList(); $("rMineBox").hidden = !l.length;
        $("rMine").innerHTML = l.map(function (x) { return roomBtn(x.c, x.n || x.c, x.e, K.ago(x.t), 0, x.l); }).join("");
        bindRooms($("rMine"));
    }
    function loadList() {
        var box = $("rList"); box.innerHTML = '<p class="ok-empty">Yükleniyor…</p>';
        var q = { structuredQuery: { from: [{ collectionId: "rooms" }], orderBy: [{ field: { fieldPath: "ts" }, direction: "DESCENDING" }], limit: 20 } };
        K.api(":runQuery", { method: "POST", body: JSON.stringify(q) }).then(function (r) { return r.ok ? r.json() : []; }).then(function (arr) {
            var rows = (Array.isArray(arr) ? arr : []).filter(function (x) { return x.document; }).map(function (x) { return K.parseDoc(x.document); })
                .filter(function (o) { return o.pub !== false && Date.now() - (o.ts || 0) < 7 * 86400000; });
            var liveN = function (o) { var M = o.M || {}; return Object.keys(M).filter(function (u) { return Date.now() - (M[u].z || 0) < LIVE_MS; }).length; };
            // içinde kimse kalmamış odalar listede görünmez; sahibinin uzun süredir boş kalan odaları da silinir
            rows.forEach(function (o) { if (o.host === K.uid() && !liveN(o) && Date.now() - (o.ts || 0) > 6 * 3600000) dropRoom(o._id, o.lock); });
            rows = rows.filter(function (o) { return liveN(o) > 0; });
            if (!rows.length) { box.innerHTML = '<p class="ok-empty">Şu an açık oda yok. İlk odayı sen kur!</p>'; return; }
            box.innerHTML = rows.map(function (o) {
                var M = o.M || {}, n = Object.keys(M).length, live = Object.keys(M).filter(function (u) { return Date.now() - (M[u].z || 0) < LIVE_MS; }).length;
                return roomBtn(o._id, o.name, o.ev, esc(K.evInfo(o.ev).name) + " · " + (live ? '<span style="color:#16a34a">● ' + live + " aktif</span>" : K.ago(o.ts)) + " · " + esc(o.hn || ""), n + "/" + o.cap, o.lock);
            }).join("");
            bindRooms(box);
        }, function () { box.innerHTML = '<p class="ok-empty">Liste yüklenemedi.</p>'; });
    }
    function needLogin() { if (K.signedIn()) return false; if (window.Account && Account.openLogin) Account.openLogin(); else msg("Önce giriş yap.", 1); return true; }
    function create() {
        if (needLogin()) return;
        var name = $("rName").value.trim() || (K.myName() + " odası");
        var ev = (document.querySelector('input[name="rEv"]:checked') || {}).value || "333";
        var cap = Math.max(8, Math.min(16, +$("rCap").value || 12));
        var code = K.code5(), me = K.uid();
        var M = {}; M[me] = { n: K.myName(), t: "", s: "", z: new Date() };
        var lock = $("rLock").checked, pw = $("rPw").value.trim();
        if (lock && (pw.length < 4 || pw.length > 32)) { msg("Şifre 4-32 karakter olmalı.", 1); $("rPw").focus(); return; }
        var doc = { name: name.slice(0, 40), ev: ev, cap: cap, host: me, hn: K.myName(), seed: K.seedV2(), M: M, ban: "", ts: new Date(), pub: true, lock: lock };
        $("rCreate").disabled = true; msg("Oda kuruluyor…");
        K.api("/rooms?documentId=" + code, { method: "POST", body: JSON.stringify({ fields: K.fieldsOf(doc) }) }).then(function (r) {
            if (!r.ok) throw new Error(r.status === 403 ? "izin yok" : r.status);
            // şifre ayrı belgede: kimse okuyamaz, yalnız giriş biletini doğrulamak için kullanılır
            if (lock) return K.patch("/roomkeys/" + code, { pw: pw }).then(function (k) { if (!k.ok) throw new Error("şifre kaydedilemedi"); });
        }).then(function () {
            $("rCreate").disabled = false; $("rPw").value = "";
            msg(""); remember(code, doc.name, ev, lock); enter(code);
        }).catch(function (e) { $("rCreate").disabled = false; msg("Oda kurulamadı (" + esc(e.message) + ").", 1); });
    }
    function join(code) {
        code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length !== 5) { msg("Oda kodu 5 karakter olmalı.", 1); return; }
        if (needLogin()) return;
        msg("Odaya bağlanılıyor…");
        K.getDoc("/rooms/" + code).then(function (o) {
            if (!o) { forget(code); renderMine(); throw new Error("Oda bulunamadı (silinmiş olabilir)"); }
            var me = K.uid(), M = o.M || {};
            if (String(o.ban || "").split(",").indexOf(me) >= 0) throw new Error("Bu odadan çıkarıldın");
            if (!M[me]) {
                if (Object.keys(M).length >= o.cap) throw new Error("Oda dolu (" + o.cap + " kişi)");
                var add = function () {
                    var f = {}; f["M." + me] = { n: K.myName(), t: "", s: "", z: new Date() }; f.ts = new Date();
                    return K.patch("/rooms/" + code, f).then(function (r) { if (!r.ok) throw new Error(r.status === 403 ? "Odaya girilemedi (dolu olabilir)" : r.status); remember(code, o.name, o.ev, o.lock); enter(code); });
                };
                if (!o.lock) return add();
                msg("");
                return askPw(o.name).then(function (pw) {
                    if (pw == null) return;
                    msg("Şifre kontrol ediliyor…");
                    return K.patch("/roomjoin/" + code + "_" + me, { pw: pw }).then(function (r) {
                        if (!r.ok) throw new Error(r.status === 403 ? "🔒 Şifre yanlış." : "Bağlantı hatası (" + r.status + ")");
                        return add();
                    });
                });
            }
            remember(code, o.name, o.ev, o.lock); enter(code);
        }).catch(function (e) { msg(esc(e.message), 1); });
    }

    function askPw(name) {
        return new Promise(function (res) {
            var m = document.createElement("div"); m.className = "ok-modal ok-pwm";
            m.innerHTML = '<div class="ok-modal-b"><h3>🔒 ' + esc(name) + '</h3><p>Bu oda şifreli. Oda sahibinden aldığın şifreyi yaz.</p>' +
                '<input type="password" class="ok-in" maxlength="32" autocomplete="off" placeholder="Şifre"><div class="ok-modal-a"><button type="button" class="btn" data-x>Vazgeç</button><button type="button" class="btn primary" data-ok>Gir</button></div></div>';
            document.body.appendChild(m);
            var inp = m.querySelector("input");
            function done(v) { m.remove(); res(v); }
            m.querySelector("[data-x]").onclick = function () { done(null); };
            m.querySelector("[data-ok]").onclick = function () { if (inp.value.trim()) done(inp.value.trim()); else inp.focus(); };
            inp.onkeydown = function (e) { if (e.key === "Enter") m.querySelector("[data-ok]").click(); else if (e.key === "Escape") done(null); };
            m.onclick = function (e) { if (e.target === m) done(null); };
            setTimeout(function () { inp.focus(); }, 30);
        });
    }

    /* ---------- oda ---------- */
    function enter(code) {
        room = { code: code, doc: null, list: null, chat: null, busy: 0 };
        try { history.replaceState(null, "", "?oda=" + code); } catch (e) {}
        $("rLobby").hidden = true; $("okIntro").hidden = true; $("rRoom").hidden = false; msg("");
        document.documentElement.classList.add("ok-inroom");
        if (!timer) timer = new K.Timer({
            el: $("rTimer"),
            canStart: canGo, blockedText: blockedTx, noOpts: true, manual: mode() === "manual",
            onState: function (st) {
                document.documentElement.classList.toggle("ok-running", st === "run");
                if (st === "run") status("çözüyor");
            },
            onDone: function (ms, pen) { addSolve({ ms: ms, pen: pen }); }
        });
        if (!bt && window.OdaBT) bt = OdaBT.attach({
            box: $("rBt"), timer: timer,
            scramble: function () { return room && room.doc ? K.scramble(room.doc.ev, room.doc.seed, room.list ? room.list.length : 0) : ""; },
            scrEl: function () { return $("rScr"); },
            redrawScramble: function () { $("rScr").removeAttribute("data-k"); render(); },
            canSolve: canGo, blockedText: blockedTx,
            onStart: function () { document.documentElement.classList.add("ok-running"); status("çözüyor"); },
            onDone: function (ms) { document.documentElement.classList.remove("ok-running"); addSolve({ ms: ms, pen: "", bt: true }); },
            onDrop: function () { document.documentElement.classList.remove("ok-running"); addSolve({ ms: 0, pen: "dnf", bt: true }); K.toast("Bağlantı koptu: çözüm DNF sayıldı."); },
            // canlı 3D küp (hamleler + jiroskop)
            onConn: function (on) { if (!liveCube) return; if (on) liveCube.show(); else liveCube.hide(); render(); },
            onCubeMove: function (m) { if (liveCube) liveCube.move(m); },
            onCubeSync: function (alg) { if (liveCube) liveCube.reset(alg); },
            onGyro: function (q) { if (liveCube) liveCube.gyro(q); }
        });
        if (!liveCube && window.CubeView) liveCube = CubeView.live($("rViz"));
        // canlı dinleme: oda belgesi yalnız değişince okunur (eskiden 3,5 sn'de bir okunuyordu).
        // "Buradayım" yazısı 2 dakikada bir: her yazma odadaki herkese 1 okuma olduğu için seyrek
        var code0 = room.code, first = true;
        room.w = K.watch("/rooms/" + code0, function (o) { if (room && room.code === code0) { onDoc(o, first); first = false; } }, 8000);
        clearInterval(room.hbT); room.hbT = setInterval(function () { if (document.visibilityState === "visible" && Date.now() - (room.lastW || 0) > HB_MS - 10000) writeMe(lastStatus); if (room && room.doc && document.visibilityState === "visible") render(); }, 30000);
        window.scrollTo({ top: 0 });
    }
    function leave(stay) {
        if (!room) return;
        if (room.w) room.w.stop(); clearInterval(room.hbT);
        var code = room.code; room = null;
        if (window.raLive) { window.raLive(null); window.raDnd(false); }
        try { history.replaceState(null, "", location.pathname); } catch (e) {}
        $("rRoom").hidden = true; $("rLobby").hidden = false; $("okIntro").hidden = false; if ($("rMemsM")) $("rMemsM").remove(); $("rChat").removeAttribute("data-k");
        document.documentElement.classList.remove("ok-inroom");
        if (bt && bt.connected()) bt.destroy();
        document.documentElement.classList.remove("ok-running");
        if (!stay) { renderMine(); loadList(); }
        return code;
    }
    // yazdıktan sonra ayrıca okumaya gerek yok: değişiklik canlı dinlemeyle gelir (yalnız yedek yoklamadaysa hemen bak)
    function poll() { if (room && room.w && room.w.polling()) room.w.refresh(); }
    function onDoc(o, first) {
        var code = room.code;
        {
            if (!o) { leave(); forget(code); renderMine(); K.ask("Bu oda silinmiş.", "Tamam"); return; }
            var me = K.uid(), M = o.M || {};
            if (!M[me] && !room.busy) {
                if (String(o.ban || "").split(",").indexOf(me) >= 0) { leave(); K.ask("Oda sahibi seni odadan çıkardı.", "Tamam"); return; }
                if (first) { leave(); msg("Odada değilsin.", 1); return; }
            }
            room.doc = o;
            if (room.list == null) room.list = K.listOf(M[me] ? M[me].t : "");
            if (room.chat == null) room.chat = chatOf(M[me] && M[me].c);
            catchUp();
            if (first && timer && timer.refresh) timer.refresh(); // "Oda yükleniyor…" ipucu kalmasın
            render();
        }
    }
    /* ---------- turlar: herkes aynı turu bitirmeden kimse sıradaki karıştırmaya geçemez ----------
       Yalnız aktif üyeler (son 5 dk'da görülen) beklenir; uzun süre yok olan beklenmez. Sonradan katılan ya da
       uzun süre ayrılıp dönen, kaçırdığı turları "atlandı" olarak geçer ve odanın turuna katılır. */
    function liveOthers() {
        var M = (room && room.doc && room.doc.M) || {}, me = K.uid();
        return Object.keys(M).filter(function (u) { return u !== me && Date.now() - (M[u].z || 0) < LIVE_MS; })
            .map(function (u) { return { uid: u, n: M[u].n || "?", c: K.listOf(M[u].t).length }; });
    }
    function waitFor() { if (!room || !room.list) return []; var n = room.list.length; return liveOthers().filter(function (o) { return o.c < n; }); }
    function scrNow() { return room && room.doc && room.list ? K.scramble(room.doc.ev, room.doc.seed, room.list.length) : ""; }
    function canGo() { return !!(room && room.doc && room.list) && !waitFor().length && !!scrNow(); }
    function blockedTx() {
        if (!(room && room.doc && room.list)) return "Oda yükleniyor…";
        if (!scrNow()) return "⏳ Karıştırma hazırlanıyor…";
        // kalabalık odada isimler uzayıp ekranı kaplamasın: ilk 3 isim + kalan sayısı
        var w = waitFor().map(function (o) { return o.n; }), nm = w.length > 3 ? w.slice(0, 3).join(", ") + " +" + (w.length - 3) + " kişi" : w.join(", ");
        return "⏳ Bekleniyor: <b>" + esc(nm) + "</b><small>Herkes bu turu bitirince sıradaki karıştırma açılır</small>";
    }
    function catchUp() {
        if (!room || !room.list || (timer && timer.state !== "idle") || (bt && bt.running())) return;
        var o = liveOthers(); if (!o.length) return;
        var mn = Math.min.apply(null, o.map(function (x) { return x.c; })), n = room.list.length;
        // 1 tur gerideysen o turu çözersin (diğerleri bekler); daha gerideysen kaçırdıkların atlanır
        if (n < mn - 1) {
            while (room.list.length < mn) room.list.push({ ms: 0, pen: "skip" });
            K.toast("Oda " + (mn + 1) + ". turda: oradan devam ediyorsun.");
            writeMe("");
        }
    }
    function myEntry(s) { var e = { n: K.myName(), t: K.joinList(room.list), s: s || "", z: new Date() }; if (room.chat && room.chat.length) e.c = JSON.stringify(room.chat); return e; }

    /* ---------- sohbet: her üyenin son mesajları kendi kaydında (M.<uid>.c) durur, oda belgesiyle birlikte gelir;
       ayrı dinleyici / ek okuma yok. Herkes yalnız kendi kaydını yazar, çakışma olmaz ---------- */
    var CHAT_KEEP = 20, CHAT_MAX = 200;
    function chatOf(c) { try { var a = JSON.parse(c || "[]"); return Array.isArray(a) ? a.filter(function (x) { return Array.isArray(x) && x.length === 2; }) : []; } catch (e) { return []; } }
    function sendChat(text) {
        if (!room || !room.list || !room.chat) return;
        text = String(text || "").replace(/\s+/g, " ").trim().slice(0, CHAT_MAX); if (!text) return;
        var now = Date.now(); if (now - (room.chatT || 0) < 1200) { K.toast("Biraz yavaş 🙂"); return false; }
        room.chatT = now;
        room.chat.push([now, text]); room.chat = room.chat.slice(-CHAT_KEEP);
        while (JSON.stringify(room.chat).length > 5800) room.chat.shift();
        if (room.doc && room.doc.M) room.doc.M[K.uid()] = myEntry(lastStatus);
        room.chatSeen = now; render(); writeMe(lastStatus);
        return true;
    }
    function chatVisible() { var p = document.querySelector('#rRoom .ok-pane[data-pane="c"]'); return !!(p && p.offsetParent !== null); }
    function renderChat(mem) {
        var all = [], me = K.uid();
        mem.forEach(function (m) { (m.me ? room.chat || [] : chatOf(m.c)).forEach(function (x) { all.push({ t: +x[0] || 0, x: String(x[1] || ""), n: m.n, u: m.uid, me: m.me }); }); });
        all.sort(function (a, b) { return a.t - b.t; }); all = all.slice(-120);
        var box = $("rChat"), key = all.length + ":" + (all.length ? all[all.length - 1].t + all[all.length - 1].u : "");
        if (box.getAttribute("data-k") !== key) {
            var near = box.scrollHeight - box.scrollTop - box.clientHeight < 60 || !box.getAttribute("data-k");
            box.setAttribute("data-k", key);
            var col = function (u) { var h = 0; for (var i = 0; i < u.length; i++) h = (h * 31 + u.charCodeAt(i)) % 360; return "hsl(" + h + " 70% 60%)"; };
            var hm = function (t) { var d = new Date(t); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); };
            box.innerHTML = all.length ? all.map(function (m, i) {
                var cont = i && all[i - 1].u === m.u && m.t - all[i - 1].t < 180000;
                return '<div class="ok-cm' + (m.me ? " me" : "") + (cont ? " cont" : "") + '">' + (cont || m.me ? "" : '<b style="color:' + col(m.u) + '">' + esc(m.n) + (m.u === room.doc.host ? " 👑" : "") + '</b>') +
                    '<p>' + esc(m.x) + '<small>' + hm(m.t) + '</small></p></div>';
            }).join("") : '<p class="ok-cempty">Henüz mesaj yok. İlk mesajı sen yaz 👋</p>';
            if (near) box.scrollTop = box.scrollHeight;
        }
        // okunmamış rozeti (sohbet açık değilken gelen başkalarının mesajları)
        if (room.chatSeen == null) room.chatSeen = all.length ? all[all.length - 1].t : 0;
        if (chatVisible()) room.chatSeen = Math.max(room.chatSeen, all.length ? all[all.length - 1].t : 0);
        var un = all.filter(function (m) { return !m.me && m.t > room.chatSeen; }).length, b = $("rChatN");
        b.hidden = !un; b.textContent = un > 9 ? "9+" : String(un);
    }
    function writeMe(s) {
        if (!room || !room.list) return Promise.resolve();
        var f = {}; f["M." + K.uid()] = myEntry(s); f.ts = new Date();
        room.busy++; room.lastW = Date.now();
        return K.patch("/rooms/" + room.code, f).then(function (r) { room && room.busy--; if (r.ok && room && room.w && room.w.expect) room.w.expect(); if (!r.ok && r.status === 403) K.toast("Kaydedilemedi: odadan çıkarılmış olabilirsin."); }, function () { room && room.busy--; K.toast("Bağlantı hatası, tekrar denenecek."); });
    }
    var lastStatus = "";
    function status(s) { if (s === lastStatus) return; lastStatus = s; writeMe(s); }
    function addSolve(r) {
        if (!room || !room.list) return;
        room.list.push(r); lastStatus = ""; if (r && r.pen !== "skip") window.raPracticed && window.raPracticed();
        if (room.doc) { var me = K.uid(); room.doc.M = room.doc.M || {}; room.doc.M[me] = myEntry(""); }
        render(); writeMe("");
    }
    function setPen(pen) {
        if (!room || !room.list || !room.list.length) return;
        var r = room.list[room.list.length - 1]; if (r.pen === "skip" || (r.bt && pen === "+2")) return; r.pen = r.pen === pen ? "" : pen;
        if (room.doc && room.doc.M) room.doc.M[K.uid()] = myEntry("");
        render(); writeMe("");
    }
    function delLast() {
        if (!room || !room.list || !room.list.length) return;
        K.ask("Son çözüm silinsin mi? O karıştırma yeniden gelir.", "Sil", true).then(function (ok) {
            if (!ok || !room) return; room.list.pop();
            if (room.doc && room.doc.M) room.doc.M[K.uid()] = myEntry("");
            render(); writeMe("");
        });
    }
    // süre düzenleme (akıllı küple yapılanlar hariç)
    function editSolve(i) {
        var r = room && room.list && room.list[i]; if (!r || r.bt || r.pen === "skip") return;
        var m = document.createElement("div"); m.className = "ok-modal";
        m.innerHTML = '<div class="ok-modal-b ok-edm" role="dialog" aria-modal="true"><h3>✏️ ' + (i + 1) + '. tur süresi</h3><p>Şu an <b dir="ltr">' + K.fmtR(r) + '</b></p>' +
            '<input class="ok-in" id="rEdIn" inputmode="decimal" dir="ltr" autocomplete="off" value="' + esc(fmt(r.ms)) + '" aria-label="Süre">' +
            '<div class="ok-edp">' + [["", "Normal"], ["+2", "+2"], ["dnf", "DNF"]].map(function (x) { return '<button type="button" data-pp="' + x[0] + '" class="' + (r.pen === x[0] ? "on" : "") + '">' + x[1] + '</button>'; }).join("") + '</div>' +
            '<p class="ok-ede" id="rEdE"></p><div class="ok-modal-a"><button type="button" class="btn" data-x>Vazgeç</button><button type="button" class="btn primary" data-ok>Kaydet</button></div></div>';
        document.body.appendChild(m);
        var pen = r.pen, inp = m.querySelector("#rEdIn");
        Array.prototype.forEach.call(m.querySelectorAll("[data-pp]"), function (b) { b.onclick = function () { pen = b.getAttribute("data-pp"); Array.prototype.forEach.call(m.querySelectorAll("[data-pp]"), function (y) { y.classList.toggle("on", y === b); }); }; });
        var close = function () { m.remove(); };
        m.querySelector("[data-x]").onclick = close; m.onclick = function (e) { if (e.target === m) close(); };
        var save = function () {
            var ms = K.parseInput(inp.value);
            if (ms == null || ms <= 0) { if (pen === "dnf") ms = r.ms; else { m.querySelector("#rEdE").textContent = "Süreyi anlayamadım (ör. 12.34 ya da 1234)."; return; } }
            if (ms > 3600000) { m.querySelector("#rEdE").textContent = "Süre çok uzun."; return; }
            if (!room || room.list[i] !== r) { close(); return; }
            room.list[i] = { ms: ms, pen: pen }; close();
            if (room.doc && room.doc.M) room.doc.M[K.uid()] = myEntry("");
            render(); writeMe(""); K.toast("Süre güncellendi ✓");
        };
        m.querySelector("[data-ok]").onclick = save; inp.onkeydown = function (e) { if (e.key === "Enter") save(); };
        setTimeout(function () { inp.focus(); inp.select(); }, 30);
    }
    // ⚙️ ayarlar: giriş yöntemi + inceleme
    function showSettings() {
        var md = mode(), canBt = btAllowed(), insp = timer && timer.insp;
        var m = document.createElement("div"); m.className = "ok-modal";
        var opt = function (v, ic, t, sub, dis) { return '<label class="ok-opt' + (dis ? " dis" : "") + '"><input type="radio" name="rMode" value="' + v + '"' + (md === v || (v === "timer" && md === "bt" && !canBt) ? " checked" : "") + (dis ? " disabled" : "") + '><span><b>' + ic + ' ' + t + '</b><small>' + sub + '</small></span></label>'; };
        m.innerHTML = '<div class="ok-modal-b ok-setm" role="dialog" aria-modal="true"><h3>⚙️ Ayarlar</h3><p class="ok-setl">Süreyi nasıl gireceksin?</p>' +
            opt("timer", "👆", "Dokunarak", "Ekrana basılı tut, bırakınca başlar (bilgisayarda boşluk tuşu)") +
            opt("manual", "⌨️", "Elle gir", "Süreni başka bir timer'da tut, buraya yaz") +
            opt("bt", "📶", "Akıllı küp (Bluetooth)", !(window.OdaBT && OdaBT.supported()) ? "Bu tarayıcı Bluetooth desteklemiyor (Chrome / Edge kullan)" : room && room.doc && room.doc.ev !== "333" ? "Yalnız 3x3 odalarında" : "Karıştırmayı küpte uygula, ilk hamlede süre başlar", !canBt) +
            '<label class="ok-chk"><input type="checkbox" id="rInsp"' + (insp ? " checked" : "") + '> 15 sn WCA incelemesi <small>(dokunarak modunda)</small></label>' +
            '<div class="ok-modal-a"><button type="button" class="btn primary" data-x>Tamam</button></div></div>';
        document.body.appendChild(m);
        var apply = function () {
            var v = (m.querySelector('input[name="rMode"]:checked') || {}).value || "timer";
            try { localStorage.setItem(MODE_KEY, v); } catch (e) {}
            if (timer) { timer.setManual(v === "manual"); timer.setInsp(m.querySelector("#rInsp").checked); }
            if (v !== "bt" && bt && bt.connected()) bt.destroy();
            render();
        };
        Array.prototype.forEach.call(m.querySelectorAll("input"), function (x) { x.onchange = apply; });
        var close = function () { apply(); m.remove(); };
        m.querySelector("[data-x]").onclick = close; m.onclick = function (e) { if (e.target === m) close(); };
    }
    function isHost() { return !!(room && room.doc && (room.doc.host === K.uid() || (window.Account && Account.isAdmin && Account.isAdmin()))); }
    function modsOf() { return String((room && room.doc && room.doc.mods) || "").split(",").filter(Boolean); }
    function isMod(uid) { return modsOf().indexOf(uid || K.uid()) >= 0; }
    // sahip: moderatör atar / kaldırır, sahipliği devreder (eski sahip moderatör olur)
    function setMod(uid, on) {
        var l = modsOf().filter(function (u) { return u !== uid && room.doc.M && room.doc.M[u]; }); if (on) l.push(uid);
        K.patch("/rooms/" + room.code, { mods: l.join(","), ts: new Date() }).then(function (r) { if (!r.ok) K.toast("Kaydedilemedi (" + r.status + ")"); else K.toast(on ? "🛡️ Moderatör yapıldı" : "Moderatörlük kaldırıldı"); poll(); });
    }
    function makeHost(uid) {
        var M = room.doc.M || {}, nm = M[uid] ? M[uid].n : "Bu üye";
        K.ask("Oda sahipliği <b>" + esc(nm) + "</b>'e devredilsin mi? Sen moderatör olursun; geri almak için yeni sahibin sana devretmesi gerekir.", "Devret", true).then(function (ok) {
            if (!ok || !room || !room.doc.M[uid]) return;
            var old = room.doc.host, l = modsOf().filter(function (u) { return u !== uid && u !== old && room.doc.M[u]; });
            if (old && room.doc.M[old]) l.push(old);
            K.patch("/rooms/" + room.code, { host: uid, hn: String(nm).slice(0, 24), mods: l.join(","), ts: new Date() }).then(function (r) { if (!r.ok) K.toast("Devredilemedi (" + r.status + ")"); else K.toast("👑 Sahiplik devredildi"); poll(); });
        });
    }
    function kick(uid) {
        var M = room.doc.M || {}, nm = M[uid] ? M[uid].n : "Bu üye";
        K.ask("<b>" + esc(nm) + "</b> odadan çıkarılsın mı? Tekrar giremez.", "Çıkar", true).then(function (ok) {
            if (!ok || !room) return;
            var ban = String(room.doc.ban || "").split(",").filter(Boolean); if (ban.indexOf(uid) < 0) ban.push(uid);
            var f = { ban: ban.join(",").slice(0, 1500), ts: new Date() };
            if (isHost() && isMod(uid)) f.mods = modsOf().filter(function (u) { return u !== uid; }).join(",");
            K.patch("/rooms/" + room.code, f, ["M." + uid]).then(function (r) { if (!r.ok) K.toast("Çıkarılamadı (" + r.status + ")"); poll(); });
        });
    }
    function dropRoom(code, lock) {
        return K.api("/rooms/" + code, { method: "DELETE" }).then(function (r) { if (r.ok) { if (lock) K.api("/roomkeys/" + code, { method: "DELETE" }).catch(function () {}); forget(code); renderMine(); } return r.ok; }, function () { return false; });
    }
    function delRoom() {
        K.ask("Oda tamamen silinsin mi? Tüm süreler gider.", "Odayı sil", true).then(function (ok) {
            if (!ok || !room) return;
            var code = room.code;
            var wasLock = room.doc && room.doc.lock;
            K.api("/rooms/" + code, { method: "DELETE" }).then(function (r) { if (!r.ok) { K.toast("Silinemedi (" + r.status + ")"); return; } if (wasLock) K.api("/roomkeys/" + code, { method: "DELETE" }).catch(function () {}); forget(code); leave(); K.toast("Oda silindi"); });
        });
    }
    function quit() {
        if (!room) return;
        var M0 = (room.doc && room.doc.M) || {}, alone = !Object.keys(M0).some(function (u) { return u !== K.uid() && Date.now() - (M0[u].z || 0) < LIVE_MS; });
        K.ask(isHost() ? (alone ? "Odadan çıkılsın mı? Odada başka kimse yok, oda kapanır." : "Odadan çıkılsın mı? Oda diğerleri için açık kalır.") : "Odadan çıkılsın mı? Sürelerin odadan silinir.", "Çık", true).then(function (ok) {
            if (!ok || !room) return;
            var code = room.code, me = K.uid(), host = isHost(), lock = room.doc && room.doc.lock, M = (room.doc && room.doc.M) || {};
            var others = Object.keys(M).filter(function (u) { return u !== me && Date.now() - (M[u].z || 0) < LIVE_MS; }).length;
            leave(true);
            // sahibi çıkınca odada başka kimse yoksa oda silinir; varsa oda ve süreleri durur, "Odaların"dan geri döner
            if (host) { if (!others) { dropRoom(code, lock).then(function () { loadList(); }); return; } renderMine(); loadList(); return; }
            forget(code);
            K.patch("/rooms/" + code, { ts: new Date() }, ["M." + me]).then(function () { renderMine(); loadList(); }, function () { renderMine(); loadList(); });
        });
    }

    /* ---------- çizim ---------- */
    function members() {
        var M = (room.doc && room.doc.M) || {}, me = K.uid();
        return Object.keys(M).map(function (u) {
            var e = M[u], list = u === me ? room.list : K.listOf(e.t), st = K.stats(list);
            return { uid: u, n: e.n || "?", list: list, st: st, s: e.s || "", z: e.z || 0, me: u === me, c: e.c || "" };
        });
    }
    function render() {
        if (!room || !room.doc) return;
        var d = room.doc, ev = K.evInfo(d.ev), n = room.list.length, mem = members();
        $("rTitle").textContent = d.name;
        $("rSub").textContent = (d.lock ? "🔒 Şifreli · " : "") + ev.name;
        // Uygulamada: bildirim çubuğunda canlı kart; odadayken Rahatsız Etmeyin
        if (window.raLive) {
            var wf = waitFor();
            window.raDnd(true);
            window.raLive({ title: "🧊 " + d.name, text: ev.name + " · " + (n + 1) + ". karıştırma · " + (wf.length ? "bekleniyor: " + wf.map(function (o) { return o.n; }).join(", ") : "sıra sende") + " · " + mem.length + " kişi", url: "/icerikler/odalar?oda=" + room.code });
        }
        var btOn = useBt(); $("rBt").hidden = !btOn; if (!btOn && bt && bt.connected()) bt.destroy();
        var waiting = waitFor().length > 0 && !(timer && /hold|ready|insp|run/.test(timer.state)) && !(bt && bt.running());
        $("rScr").parentNode.classList.toggle("wait", waiting);
        $("rCount").textContent = "👥 " + mem.length + "/" + d.cap;
        $("rDel").hidden = !isHost();
        var s = K.scramble(d.ev, d.seed, n), box = $("rScr");
        // herkes bu turu bitirene kadar sıradaki karıştırma hiç gösterilmez (bulanık da değil), görseli de
        if (s && waiting) { if (box.getAttribute("data-k") !== "wait") { box.setAttribute("data-k", "wait"); box.innerHTML = '<span class="ok-scr-wait">🔒 Sıradaki karıştırma herkes bu turu bitirince açılır</span>'; box.className = "ok-scr"; } }
        else if (!s) { if (box.getAttribute("data-k") !== "pend") { box.setAttribute("data-k", "pend"); box.innerHTML = '<span class="ok-scr-wait">Karıştırma hazırlanıyor…</span>'; box.className = "ok-scr"; } }
        else if (box.getAttribute("data-k") !== d.ev + n) { box.setAttribute("data-k", d.ev + n); box.innerHTML = K.scrHtml(s); box.className = "ok-scr" + (d.ev === "minx" ? " minx" : (d.ev === "555" || d.ev === "444" || d.ev === "clock") ? " long" : ""); if (bt) bt.newScramble(); }
        else if (bt) bt.refresh();
        $("rScrN").textContent = "#" + (n + 1);
        // karıştırma görseli (akıllı küp bağlıyken yerinde canlı 3D küp)
        $("rViz").style.visibility = waiting ? "hidden" : "";
        if (s && !waiting && window.CubeView && !(bt && bt.connected())) CubeView.scramble($("rViz"), d.ev, s);
        // son çözüm
        var last = room.list[n - 1];
        $("rLast").innerHTML = !last ? '<span>İlk çözümün için timer\'ı kullan. Giriş yöntemini ⚙️ Ayarlar\'dan seçebilirsin.</span>' : last.pen === "skip" ? '<span>Odaya bu turda katıldın; sıradaki karıştırma senin.</span>' :
            'Son: <b dir="ltr">' + K.fmtR(last) + '</b>' + (last.bt ? '<small class="ok-btm" title="Akıllı küple yapıldı: süre düzenlenemez">📶</small>' : '<button type="button" data-p="+2" class="' + (last.pen === "+2" ? "on" : "") + '">+2</button>') +
            '<button type="button" data-p="dnf" class="' + (last.pen === "dnf" ? "on" : "") + '">DNF</button>' + (last.bt ? '' : '<button type="button" data-ed="1" title="Süreyi düzenle">✏️</button><button type="button" data-del="1" title="Sil">🗑</button>');
        Array.prototype.forEach.call($("rLast").querySelectorAll("[data-p]"), function (b) { b.onclick = function () { setPen(b.getAttribute("data-p")); }; });
        if ($("rLast").querySelector("[data-del]")) $("rLast").querySelector("[data-del]").onclick = delLast;
        if ($("rLast").querySelector("[data-ed]")) $("rLast").querySelector("[data-ed]").onclick = function () { editSolve(room.list.length - 1); };
        if (timer) timer.refresh();
        if (timer && last && last.pen !== "skip" && timer.state === "idle" && !(bt && bt.connected())) timer.show(K.fmtR(last));
        // istatistikler
        var st = K.stats(room.list), lastV = last ? K.fmtR(last) : "-";
        // alt şerit: güncel / en iyi (single, ao5, ao12) + ortalama ve çözüm sayısı — tek bakışta, kaydırmadan
        var tile = function (lbl, cur, sub, best) { return '<div class="ok-tile"><span>' + lbl + '</span><b dir="ltr">' + cur + '</b><small>' + (best ? '<em>★</em><i dir="ltr">' + sub + '</i>' : sub) + '</small></div>'; };
        $("rStats").innerHTML = '<div class="ok-tiles">' + tile("Son", lastV, fmt(st.best), 1) + tile("Ao5", fmt(st.ao5), fmt(st.bestAo5), 1) +
            tile("Ao12", fmt(st.ao12), fmt(st.bestAo12), 1) + tile("Ort.", fmt(st.mean), st.count + " çözüm") + '</div>';
        // sıralama (son Ao5'e göre)
        var key = function (m) { return m.st.ao5 == null ? Infinity : m.st.ao5; }, key2 = function (m) { return m.st.mean == null ? Infinity : m.st.mean; };
        mem.sort(function (a, b) { var x = key(a), y = key(b); if (x !== y) return x - y; x = key2(a); y = key2(b); if (x !== y) return x - y; return a.n.localeCompare(b.n, "tr"); });
        var host = isHost();
        renderChat(mem);
        renderRank(mem);
        if (!$("rMems")) { renderTable(mem); return; } // üye listesi yalnız "Üyeler" penceresi açıkken
        var canKick = host || isMod();
        // üyeler penceresi: sıralama / istatistik yok; yalnız kişi, rolü, durumu ve işlemler (sahip önce, sonra moderatörler)
        var rank = function (m) { return m.uid === d.host ? 0 : isMod(m.uid) ? 1 : 2; };
        $("rMems").innerHTML = mem.slice().sort(function (a, b) { return rank(a) - rank(b) || a.n.localeCompare(b.n, "tr"); }).map(function (m) {
            var live = Date.now() - m.z < LIVE_MS || m.me, run = m.s === "çözüyor" && live;
            var sub = (m.uid === d.host ? "Oda sahibi" : isMod(m.uid) ? "Moderatör" : "Üye") + " · " + (run ? "çözüyor…" : live ? "çevrimiçi" : "çevrimdışı");
            return '<div class="ok-mem nr' + (m.me ? " me" : "") + '">' +
                '<div class="ok-mem-n"><b><span class="ok-dot' + (run ? " run" : live ? " on" : "") + '"></span>' + esc(m.n) + (m.uid === d.host ? ' <small title="Oda sahibi">👑</small>' : isMod(m.uid) ? ' <small title="Moderatör">🛡️</small>' : '') + (m.me ? ' <small>(sen)</small>' : '') + '</b><small>' + sub + '</small></div>' +
                // sahip: moderatör yap / kaldır, sahip yap, çıkar · moderatör: sahip dışındakileri çıkarır
                (!m.me && m.uid !== d.host && canKick ? '<div class="ok-mem-act">' + (host ? '<button type="button" data-md="' + esc(m.uid) + '" data-on="' + (isMod(m.uid) ? 0 : 1) + '">' + (isMod(m.uid) ? "🛡️ Moderatörlüğü al" : "🛡️ Moderatör yap") + '</button><button type="button" data-hs="' + esc(m.uid) + '">👑 Sahip yap</button>' : '') +
                    '<button type="button" class="del" data-k="' + esc(m.uid) + '">✕ Çıkar</button></div>' : '') + '</div>';
        }).join("");
        Array.prototype.forEach.call($("rMems").querySelectorAll("[data-k]"), function (b) { b.onclick = function () { kick(b.getAttribute("data-k")); }; });
        Array.prototype.forEach.call($("rMems").querySelectorAll("[data-md]"), function (b) { b.onclick = function () { setMod(b.getAttribute("data-md"), b.getAttribute("data-on") === "1"); }; });
        Array.prototype.forEach.call($("rMems").querySelectorAll("[data-hs]"), function (b) { b.onclick = function () { makeHost(b.getAttribute("data-hs")); }; });
        renderTable(mem);
    }
    // sıralama: herkes görünür (çözümü olmasa da); bu turdaki durumu ve Ao5 / Ao12
    function renderRank(mem) {
        if (!$("rRank")) return; // oda içinde sıralama gösterilmiyor
        var live = function (m) { return m.me || Date.now() - m.z < LIVE_MS; };
        var lv = mem.filter(live), ri = lv.length ? Math.min.apply(null, lv.map(function (m) { return m.list.length; })) : 0;
        var html = '<div class="ok-rk-h"><b>' + (ri + 1) + '. tur</b><span>' + lv.filter(function (m) { return m.list.length > ri; }).length + ' / ' + lv.length + ' bitirdi</span></div>' + mem.map(function (m, i) {
            var on = live(m), run = on && m.s === "çözüyor", r = m.list[ri], cur;
            if (!on) cur = '<span class="ok-rk-s">çevrimdışı</span>';
            else if (r) cur = '<b class="ok-rk-t' + (r.pen === "dnf" ? " dnf" : "") + '" dir="ltr">' + K.fmtR(r) + '</b>';
            else cur = '<span class="ok-rk-s' + (run ? " run" : "") + '">' + (run ? "çözüyor…" : "sırada") + '</span>';
            return '<div class="ok-rk' + (m.me ? " me" : "") + (on ? "" : " off") + '"><span class="ok-rk-r">' + (m.st.count ? i + 1 : "–") + '</span>' +
                '<span class="ok-dot' + (run ? " run" : on ? " on" : "") + '"></span><span class="ok-rk-n">' + esc(m.n) + (m.uid === room.doc.host ? ' <small title="Oda sahibi">👑</small>' : isMod(m.uid) ? ' <small title="Moderatör">🛡️</small>' : '') + (m.me ? ' <small>(sen)</small>' : '') + '</span>' +
                '<span class="ok-rk-c">' + cur + '</span><span class="ok-rk-a" dir="ltr"><b>' + fmt(m.st.ao5) + '</b><small>ao12 ' + fmt(m.st.ao12) + '</small></span></div>';
        }).join("");
        var box = $("rRank"); if (!box) return; if (box._h !== html) { box._h = html; box.innerHTML = html; }
    }
    // süre tablosu: her kişi bir sütun (çözümü olmasa da), her çözüm bir satır (en yeni üstte); kendi süreni dokunarak düzenle
    var lastMem = null;
    window.addEventListener("resize", function () { if (lastMem && room && room.doc && $("rTable")) renderTable(lastMem); });
    function renderTable(mem) {
        lastMem = mem;
        var box0 = $("rTable"), wide = (box0 && box0.clientWidth) || 360;
        // kişi başına ~64px: sığmayacak kadar kalabalıksa tablo yana kaymasın, kişiler satır olsun
        if (mem.length > Math.max(3, Math.floor((wide - 44) / 64))) return renderRows(mem, wide);
        var cols = mem.slice().sort(function (a, b) { return (b.me ? 1 : 0) - (a.me ? 1 : 0); });
        var max = Math.max.apply(null, cols.map(function (m) { return m.list.length; }).concat([0]));
        var bestOf = cols.map(function (m) { var v = m.list.map(K.val).filter(function (x) { return x != null && x !== K.DNF; }); return v.length ? Math.min.apply(null, v) : null; });
        var rows = [], from = Math.max(0, max - MAX_ROWS);
        for (var i = max - 1; i >= from; i--) {
            rows.push('<tr><td class="n">' + (i + 1) + '</td>' + cols.map(function (m, ci) {
                var r = m.list[i]; if (!r) return '<td class="' + (m.me ? "me" : "") + '">·</td>';
                var v = K.val(r), ed = m.me && !r.bt && r.pen !== "skip";
                return '<td class="' + (m.me ? "me " : "") + (r.pen === "dnf" ? "dnf" : r.pen === "skip" ? "worst" : v === bestOf[ci] ? "best" : "") + (ed ? " ed" : "") + '" dir="ltr"' + (ed ? ' data-ed="' + i + '" title="Süreyi düzenle"' : '') + '>' + K.fmtR(r) + (r.bt ? '<small title="Akıllı küp">📶</small>' : '') + '</td>';
            }).join("") + '</tr>');
        }
        var host = room.doc.host;
        var html = '<table class="ok-t"><thead><tr><th class="n">#</th>' + cols.map(function (m) { var on = m.me || Date.now() - m.z < LIVE_MS; return '<th class="' + (m.me ? "me" : "") + (on ? "" : " off") + '" title="' + esc(m.n) + (on ? "" : " · çevrimdışı") + '">' + esc(m.n.length > 10 ? m.n.slice(0, 9) + "…" : m.n) + (m.uid === host ? ' <small>👑</small>' : isMod(m.uid) ? ' <small>🛡️</small>' : '') + '</th>'; }).join("") + '</tr>' +
            '<tr><th class="n">ao5</th>' + cols.map(function (m) { return '<th class="' + (m.me ? "me" : "") + '" dir="ltr">' + fmt(m.st.ao5) + '</th>'; }).join("") + '</tr>' +
            // ao12 satırı biri 12 çözüme ulaşınca çıkar; o zamana kadar ortalama (ort.) gösterilir
            (cols.some(function (m) { return m.st.ao12 != null; }) ? '<tr><th class="n">ao12</th>' + cols.map(function (m) { return '<th class="' + (m.me ? "me" : "") + '" dir="ltr">' + fmt(m.st.ao12) + '</th>'; }).join("") + '</tr>' : '') +
            '<tr><th class="n">ort.</th>' + cols.map(function (m) { return '<th class="' + (m.me ? "me" : "") + '" dir="ltr">' + fmt(m.st.mean) + '</th>'; }).join("") + '</tr></thead><tbody>' + rows.join("") + '</tbody></table>' +
            (!max ? '<p class="ok-empty" style="padding:12px">Henüz süre yok. İlk çözümü yap!</p>' : '') +
            (from ? '<p class="ok-empty" style="padding:8px 12px">Son ' + MAX_ROWS + ' çözüm gösteriliyor.</p>' : '');
        var box = $("rTable");
        if (box._h !== html) { box._h = html; box.innerHTML = html; Array.prototype.forEach.call(box.querySelectorAll("[data-ed]"), function (b) { b.onclick = function () { editSolve(+b.getAttribute("data-ed")); }; }); }
    }

    // kalabalık oda (dar ekran): her kişi bir satır — sıra, isim, Ao5, ort./Ao12 ve sığdığı kadar son çözüm
    function renderRows(mem, wide) {
        var max = Math.max.apply(null, mem.map(function (m) { return m.list.length; }).concat([0]));
        var k = Math.max(1, Math.min(max, Math.floor((wide - 214) / 54)));
        var a12 = mem.some(function (m) { return m.st.ao12 != null; }), host = room.doc.host;
        var head = '<tr><th class="n">#</th><th class="nm">Kişi</th><th>Ao5</th><th>' + (a12 ? "Ao12" : "Ort.") + '</th>';
        for (var i = max - 1; i >= max - k && max; i--) head += '<th class="r">' + (i + 1) + '.</th>';
        head += '</tr>';
        var body = mem.map(function (m, ri) {
            var on = m.me || Date.now() - m.z < LIVE_MS;
            var v = m.list.map(K.val).filter(function (x) { return x != null && x !== K.DNF; }), best = v.length ? Math.min.apply(null, v) : null;
            var tr = '<tr class="' + (m.me ? "me" : "") + (on ? "" : " off") + '"><td class="n">' + (m.st.ao5 != null || m.st.mean != null ? ri + 1 : "–") + '</td>' +
                '<td class="nm" title="' + esc(m.n) + (on ? "" : " · çevrimdışı") + '">' + esc(m.n) + (m.uid === host ? ' <small>👑</small>' : isMod(m.uid) ? ' <small>🛡️</small>' : '') + '</td>' +
                '<td class="a" dir="ltr">' + fmt(m.st.ao5) + '</td><td dir="ltr">' + fmt(a12 ? m.st.ao12 : m.st.mean) + '</td>';
            for (var i = max - 1; i >= max - k && max; i--) {
                var r = m.list[i]; if (!r) { tr += '<td>·</td>'; continue; }
                var val = K.val(r), ed = m.me && !r.bt && r.pen !== "skip";
                tr += '<td class="' + (r.pen === "dnf" ? "dnf" : r.pen === "skip" ? "worst" : val === best ? "best" : "") + (ed ? " ed" : "") + '" dir="ltr"' + (ed ? ' data-ed="' + i + '" title="Süreyi düzenle"' : '') + '>' + K.fmtR(r) + '</td>';
            }
            return tr + '</tr>';
        }).join("");
        var html = '<table class="ok-t ok-tr"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>' +
            (!max ? '<p class="ok-empty" style="padding:12px">Henüz süre yok. İlk çözümü yap!</p>' : '');
        var box = $("rTable");
        if (box._h !== html) { box._h = html; box.innerHTML = html; Array.prototype.forEach.call(box.querySelectorAll("[data-ed]"), function (b) { b.onclick = function () { editSolve(+b.getAttribute("data-ed")); }; }); }
    }

    // Üyeler penceresi: kim odada, kim çevrimiçi; oda sahibi buradan çıkarır
    function showMembers() {
        if (!room || !room.doc) return;
        var m = document.createElement("div"); m.className = "ok-modal"; m.id = "rMemsM";
        m.innerHTML = '<div class="ok-modal-b ok-memsm"><h3>👥 Üyeler</h3><div class="ok-mems" id="rMems"></div><div class="ok-modal-a"><button type="button" class="btn" data-x>Kapat</button></div></div>';
        document.body.appendChild(m);
        var close = function () { m.remove(); };
        m.querySelector("[data-x]").onclick = close; m.onclick = function (e) { if (e.target === m) close(); };
        render();
    }

    /* ---------- başlat ---------- */
    function init() {
        renderEvs(); renderMine();
        $("rCap").oninput = function () { $("rCapV").textContent = $("rCap").value; };
        $("rCreate").onclick = create;
        $("rLock").onchange = function () { $("rPwRow").hidden = !$("rLock").checked; if ($("rLock").checked) $("rPw").focus(); };
        $("rRefresh").onclick = loadList;
        $("rLeave").onclick = quit;
        $("rDel").onclick = function () { menu(false); delRoom(); };
        // oda ekranı: menü ve sekmeler (telefonda Süreler / Sıralama; geniş ekranda ikisi yan yana)
        var menu = function (on) { $("rMenu").hidden = !on; $("rMenuBtn").setAttribute("aria-expanded", on ? "true" : "false"); };
        $("rMenuBtn").onclick = function (e) { e.stopPropagation(); menu($("rMenu").hidden); };
        document.addEventListener("click", function (e) { if (!$("rMenu").hidden && !e.target.closest("#rMenu")) menu(false); });
        var tab = function (t) { $("rRoom").setAttribute("data-tab", t); Array.prototype.forEach.call(document.querySelectorAll("#rRoom .ok-tabs [data-tab]"), function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === t); }); };
        Array.prototype.forEach.call(document.querySelectorAll("#rRoom .ok-tabs [data-tab]"), function (b) { b.onclick = function () { tab(b.getAttribute("data-tab")); }; });
        $("rMemsBtn").onclick = function () { menu(false); showMembers(); };
        $("rSetBtn").onclick = function () { menu(false); showSettings(); };
        $("rChatF").onsubmit = function (e) { e.preventDefault(); if (sendChat($("rChatIn").value) !== false) $("rChatIn").value = ""; };
        var tab0 = tab; tab = function (t) { tab0(t); if (t === "c" && room && room.doc) { render(); var c = $("rChat"); c.scrollTop = c.scrollHeight; } };
        $("rCopy").onclick = function () { menu(false); if (room) { K.copy(location.origin + "/icerikler/odalar?oda=" + room.code); } };
        $("rLoginBtn").onclick = function () { if (window.Account && Account.openLogin) Account.openLogin(); };
        var upd = function () { $("rLogin").hidden = K.signedIn(); };
        if (window.Account && Account.onChange) Account.onChange(function (u) { upd(); if (u && pending) { var c = pending; pending = null; join(c); } });
        upd(); loadList();
        var q = new URLSearchParams(location.search).get("oda"), pending = null;
        if (q) {
            if (K.signedIn()) join(q); else { pending = q; setTimeout(function () { if (pending && !K.signedIn() && !(Account.isPending && Account.isPending())) msg("Odaya girmek için giriş yap.", 1); }, 1500); }
        }
        document.addEventListener("visibilitychange", function () { if (room && document.visibilityState === "visible") { writeMe(lastStatus === "çözüyor" ? "" : lastStatus); } });
    }
    // şimdilik yalnız tester rolündekiler (OdaKit.gate)
    function boot() { K.gate(init); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
