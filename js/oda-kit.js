/* =========================================================
   Oda kiti — Odalar (/icerikler/odalar) ve Haftalık yarışma (/icerikler/haftalik) için ortak parçalar:
    - Firestore REST (map alanları dahil)
    - tohumlu karıştırma (herkese aynı karıştırma, sunucusuz): TimerCore üreticileri + FTO
    - süre biçimi / ortalamalar (ao5, ao12)
    - timer: boşluk / dokunma ile basılı tut-bırak, isteğe bağlı 15 sn inceleme, elle giriş
   Gerekenler: TimerCore (timer-core.js), Account (account.js), RA_FIREBASE (firebase-config.js)
========================================================= */
(function () {
    "use strict";
    var DNF = Infinity;
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

    /* ---------- süre ---------- */
    // Kayıt biçimi (virgüllü liste): "12345" = 12.345 sn, "12345+" = +2 cezalı (ham süre), "D12345" = DNF,
    // sonda "b" = akıllı küple (Bluetooth) yapıldı (süresi düzenlenemez), "-" = o tur atlandı (odaya sonradan katıldı)
    function parseTok(s) {
        s = String(s || "").trim(); if (!s) return null;
        if (s === "-") return { ms: 0, pen: "skip" };
        var bt = s.indexOf("b") >= 0; if (bt) s = s.replace(/b/g, "");
        var dnf = s[0] === "D", p2 = s[s.length - 1] === "+";
        var ms = parseInt(s.replace(/[^0-9]/g, ""), 10) || 0;
        var r = { ms: ms, pen: dnf ? "dnf" : p2 ? "+2" : "" }; if (bt) r.bt = true; return r;
    }
    function tok(r) { if (r.pen === "skip") return "-"; return (r.pen === "dnf" ? "D" + r.ms : r.ms + (r.pen === "+2" ? "+" : "")) + (r.bt ? "b" : ""); }
    function listOf(str) { return String(str || "").split(",").map(parseTok).filter(Boolean); }
    function joinList(arr) { return arr.map(tok).join(","); }
    function val(r) { return !r || r.pen === "skip" ? null : r.pen === "dnf" ? DNF : r.ms + (r.pen === "+2" ? 2000 : 0); }
    function fmt(ms) {
        if (ms == null || isNaN(ms)) return "-";
        if (ms === DNF) return "DNF";
        var s = Number.isInteger(ms) ? Math.floor(ms / 10) / 100 : Math.round(ms / 10) / 100; // tek süre kesilir, ortalama yuvarlanır (WCA)
        if (s < 60) return s.toFixed(2);
        var m = Math.floor(s / 60); return m + ":" + (s - m * 60).toFixed(2).padStart(5, "0");
    }
    function fmtR(r) { if (!r) return "-"; if (r.pen === "skip") return "—"; if (r.pen === "dnf") return "DNF"; return fmt(val(r)) + (r.pen === "+2" ? "+" : ""); }
    // aoN: en iyi ve en kötü atılır (ao5'te 1+1, ao12'de 1+1); 2+ DNF varsa DNF
    function aoN(vals, n) {
        if (vals.length < n) return null;
        var a = vals.slice(0, n).slice().sort(function (x, y) { return x - y; });
        var cut = n >= 5 ? 1 : 0; a = a.slice(cut, n - cut);
        if (a.some(function (x) { return x === DNF; })) return DNF;
        return a.reduce(function (x, y) { return x + y; }, 0) / a.length;
    }
    // listedeki çözümler (eskiden yeniye) -> istatistik
    function stats(list) {
        var v = list.filter(function (r) { return r.pen !== "skip"; }).map(val), ok = v.filter(function (x) { return x !== DNF; });
        var lastN = function (n) { return v.length >= n ? aoN(v.slice(-n), n) : null; };
        var bestN = function (n) { var b = null; for (var i = 0; i + n <= v.length; i++) { var a = aoN(v.slice(i, i + n), n); if (a != null && (b == null || a < b)) b = a; } return b; };
        return {
            count: v.length,
            best: ok.length ? Math.min.apply(null, ok) : (v.length ? DNF : null),
            mean: ok.length ? ok.reduce(function (a, b) { return a + b; }, 0) / ok.length : null,
            ao5: lastN(5), ao12: lastN(12), bestAo5: bestN(5), bestAo12: v.length <= 600 ? bestN(12) : null
        };
    }
    // "1234" = 12.34 · "10234" = 1:02.34 · "12.34" · "1:02.34"
    function parseInput(str) {
        str = String(str || "").trim().replace(",", ".");
        if (!str) return null;
        var m;
        if ((m = str.match(/^(\d+):(\d{1,2})(?:\.(\d{1,3}))?$/))) return (+m[1] * 60 + +m[2]) * 1000 + Math.round(+("0." + (m[3] || "0")) * 1000);
        if ((m = str.match(/^(\d+)\.(\d{1,3})$/))) return +m[1] * 1000 + Math.round(+("0." + m[2]) * 1000);
        if (/^\d+$/.test(str)) {
            var d = str.padStart(3, "0"), cs = +d.slice(-2), rest = d.slice(0, -2), sec = +rest.slice(-2), min = +(rest.slice(0, -2) || 0);
            if (rest.length > 2 && sec >= 60) return null;
            return (min * 60 + sec) * 1000 + cs * 10;
        }
        return null;
    }

    /* ---------- tohumlu karıştırma ---------- */
    function hash(str) { var h = 1779033703 ^ str.length; for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
    function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function withSeed(seed, fn) {
        var orig = Math.random; Math.random = mulberry(hash(String(seed)));
        try { return fn(); } finally { Math.random = orig; }
    }
    function fto() {
        var faces = ["U", "F", "R", "L", "B", "BR", "BL", "D"], out = [], last = "";
        while (out.length < 30) { var f = faces[Math.floor(Math.random() * faces.length)]; if (f === last) continue; out.push(f + (Math.random() < .5 ? "" : "'")); last = f; }
        return out.join(" ");
    }
    var EVENTS = [
        { id: "222", name: "2x2", short: "2x2" },
        { id: "333", name: "3x3", short: "3x3" },
        { id: "444", name: "4x4", short: "4x4" },
        { id: "555", name: "5x5", short: "5x5" },
        { id: "pyram", name: "Pyraminx", short: "Pyra" },
        { id: "skewb", name: "Skewb", short: "Skewb" },
        { id: "minx", name: "Megaminx", short: "Mega" },
        { id: "fto", name: "FTO", short: "FTO" },
        { id: "clock", name: "Clock", short: "Clock" }
    ];
    function evInfo(id) { for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === id) return EVENTS[i]; return EVENTS[1]; }
    function genFor(ev) {
        if (ev === "fto") return fto();
        var TC = window.TimerCore, e = TC && TC.eventById(ev);
        return e && e.gen ? e.gen() : "";
    }
    // "w2" önekli tohumlar WCA resmi karıştırması (cubing.js, js/karistirma.js) kullanır: worker'da tohumdan
    // üretilir, herkes aynı karıştırmayı alır. Eski tohumlar (önceden açılmış odalar) eski üreticiyle devam eder:
    // aynı odadaki eski ve yeni sürüm sayfalar farklı karıştırma görmesin.
    var SEED_V2 = "w2";
    function seedV2() { return SEED_V2 + Math.random().toString(36).slice(2, 12); }
    var scrCache = {}, scrFail = {}, readyFns = [];
    function onScramble(fn) { readyFns.push(fn); }
    function official(ev, seed) { return String(seed).indexOf(SEED_V2) === 0 && window.Karistirma && Karistirma.ok(ev); }
    function legacy(ev, seed, i) { return withSeed(seed + ":" + ev + ":" + i, function () { return genFor(ev); }); }
    function fetchScr(ev, seed, i) {
        var k = ev + "|" + seed + "|" + i;
        if (scrCache[k] || scrFail[k]) return;
        Karistirma.get(ev, seed + ":" + i).then(function (s) { scrCache[k] = s; }, function () { scrFail[k] = true; })
            .then(function () { readyFns.forEach(function (f) { try { f(); } catch (e) {} }); });
    }
    // Eşzamanlı: hazırsa karıştırmayı, resmi karıştırma henüz üretiliyorsa "" döner (hazır olunca onScramble çağrılır).
    // Bir sonrakini de arka planda hazırlar.
    function scramble(ev, seed, i) {
        var k = ev + "|" + seed + "|" + i;
        if (scrCache[k]) { if (official(ev, seed)) fetchScr(ev, seed, i + 1); return scrCache[k]; }
        if (official(ev, seed) && !scrFail[k]) { fetchScr(ev, seed, i); return ""; }
        // worker yok / hata: eski üretici (bu cihaz diğerlerinden farklı karıştırma görebilir)
        scrCache[k] = legacy(ev, seed, i);
        return scrCache[k];
    }
    function scrHtml(s) {
        return esc(s).split("\n").map(function (l) { return l.split(" ").map(function (m) { return "<span>" + m + "</span>"; }).join(" "); }).join("<br>");
    }

    /* ---------- Firestore REST ---------- */
    var cfg = window.RA_FIREBASE || {};
    function base() { return ((cfg.emulator && cfg.emulator.firestore) || "https://firestore.googleapis.com") + "/v1/projects/" + cfg.projectId + "/databases/(default)/documents"; }
    function signedIn() { return !!(window.Account && Account.user && Account.user()); }
    function uid() { return signedIn() ? Account.user().uid : null; }
    function myName() {
        var u = window.Account && Account.user && Account.user(), p = window.Account && Account.localProfile && Account.localProfile();
        var n = (p && p.name) || (u && (u.displayName || (u.email || "").split("@")[0])) || "Cuber";
        return String(n).trim().slice(0, 24) || "Cuber";
    }
    function api(path, opts) {
        opts = opts || {};
        var go = function (tok) {
            var h = { "Content-Type": "application/json" }; if (tok) h.Authorization = "Bearer " + tok;
            var sep = path.indexOf("?") >= 0 ? "&" : "?";
            return fetch(base() + path + (tok ? "" : sep + "key=" + encodeURIComponent(cfg.apiKey)), { method: opts.method || "GET", headers: h, body: opts.body });
        };
        if (signedIn() && Account.token) return Account.token().then(go, function () { return go(null); });
        return go(null);
    }
    function enc(v) {
        if (v === null || v === undefined) return { nullValue: null };
        if (v instanceof Date) return { timestampValue: v.toISOString() };
        if (typeof v === "boolean") return { booleanValue: v };
        if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
        if (typeof v === "object") { var f = {}; Object.keys(v).forEach(function (k) { f[k] = enc(v[k]); }); return { mapValue: { fields: f } }; }
        return { stringValue: String(v) };
    }
    function dec(x) {
        if (!x) return null;
        if ("stringValue" in x) return x.stringValue;
        if ("integerValue" in x) return +x.integerValue;
        if ("doubleValue" in x) return +x.doubleValue;
        if ("booleanValue" in x) return x.booleanValue;
        if ("timestampValue" in x) return Date.parse(x.timestampValue);
        if ("mapValue" in x) { var o = {}, f = x.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = dec(f[k]); }); return o; }
        if ("arrayValue" in x) return (x.arrayValue.values || []).map(dec);
        return null;
    }
    function parseDoc(d) { var o = {}, f = (d && d.fields) || {}; Object.keys(f).forEach(function (k) { o[k] = dec(f[k]); }); if (d && d.name) o._id = d.name.split("/").pop(); if (d && d.updateTime) o._up = Date.parse(d.updateTime); return o; }
    function fieldsOf(obj) { var f = {}; Object.keys(obj).forEach(function (k) { if (obj[k] !== undefined) f[k] = enc(obj[k]); }); return f; }
    function fp(path) { return path.split(".").map(function (p) { return /^[A-Za-z_][A-Za-z_0-9]*$/.test(p) ? p : "`" + p.replace(/`/g, "\\`") + "`"; }).join("."); }
    // patch(yol, {alan: değer}, [silinecek alan yolları]) — yalnız verilen alanlar değişir
    function patch(path, fields, del) {
        var body = {}, mask = [];
        Object.keys(fields).forEach(function (k) {
            mask.push(k);
            var parts = k.split("."), cur = body;
            for (var i = 0; i < parts.length - 1; i++) {
                cur[parts[i]] = cur[parts[i]] || { mapValue: { fields: {} } };
                cur = cur[parts[i]].mapValue.fields;
            }
            cur[parts[parts.length - 1]] = enc(fields[k]);
        });
        (del || []).forEach(function (k) { mask.push(k); });
        var q = mask.map(function (k) { return "updateMask.fieldPaths=" + encodeURIComponent(fp(k)); }).join("&");
        return api(path + "?" + q, { method: "PATCH", body: JSON.stringify({ fields: body }) });
    }
    function getDoc(path) { return api(path).then(function (r) { if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { return d ? parseDoc(d) : null; }); }
    // Canlı dinleme (Firestore SDK): belge yalnız DEĞİŞİNCE okunur (yoklamada her bakış 1 okuma).
    // cb(obj | null): null = belge silindi. SDK yüklenemezse ya da dinleme koparsa yavaş yoklamaya düşer.
    // Bazı tarayıcılarda (iPhone Safari) dinleme hata vermeden donabiliyor: 90 sn'de bir ve sayfaya dönünce tek okumalık yedek kontrol.
    function snapVal(v) {
        if (v == null) return null;
        if (typeof v.toMillis === "function") return v.toMillis();
        if (Array.isArray(v)) return v.map(snapVal);
        if (typeof v === "object") { var o = {}; Object.keys(v).forEach(function (k) { o[k] = snapVal(v[k]); }); return o; }
        return v;
    }
    function watch(path, cb, fallbackMs) {
        var stopped = false, unsub = null, pollT = 0, chkT = 0, last = 0, lastSig = "";
        var parts = path.replace(/^\//, "").split("/");
        function give(o, sig) { if (stopped) return; last = Date.now(); if (sig != null) lastSig = sig; cb(o); }
        function getOnce() {
            return getDoc(path).then(function (o) {
                if (stopped) return;
                var sig = o ? JSON.stringify(o, function (k, v) { return k === "_up" || k === "_id" ? undefined : v; }) : "null";
                if (sig !== lastSig) give(o, sig); else last = Date.now();
            }).catch(function () {});
        }
        function poll() { clearInterval(pollT); pollT = setInterval(function () { if (document.visibilityState === "visible") getOnce(); }, fallbackMs || 6000); }
        function onVis() { if (!stopped && document.visibilityState === "visible" && Date.now() - last > 20000) getOnce(); }
        document.addEventListener("visibilitychange", onVis);
        chkT = setInterval(function () { if (!pollT && document.visibilityState === "visible" && Date.now() - last > 90000) getOnce(); }, 30000);
        var A = window.Account, gotSnap = false;
        getOnce(); // ilk çizim beklemesin (SDK yüklenmesi birkaç saniye sürebilir)
        if (!(A && A.firestore)) poll();
        else A.firestore().then(function (F) {
            if (stopped) return;
            // dinleme 12 sn içinde hiç veri getirmezse (ağ akışı engelli olabilir) yoklamaya geç; sonra gelirse yoklama durur
            setTimeout(function () { if (!stopped && !gotSnap && !pollT) poll(); }, 12000);
            unsub = F.fs.onSnapshot(F.fs.doc.apply(null, [F.db].concat(parts)), function (s) {
                if (!s.exists() && s.metadata && s.metadata.fromCache) return; // bağlantı yokken "yok" sayma
                gotSnap = true; if (pollT) { clearInterval(pollT); pollT = 0; }
                var o = null;
                if (s.exists()) { o = snapVal(s.data() || {}); o._id = s.id; }
                give(o, o ? JSON.stringify(o, function (k, v) { return k === "_up" || k === "_id" ? undefined : v; }) : "null");
            }, function () { unsub = null; gotSnap = false; if (!stopped) { getOnce(); poll(); } });
        }, function () { if (!stopped) poll(); });
        return {
            stop: function () { stopped = true; clearInterval(pollT); clearInterval(chkT); document.removeEventListener("visibilitychange", onVis); if (unsub) try { unsub(); } catch (e) {} },
            refresh: getOnce,
            polling: function () { return !!pollT; },
            // belgeye az önce yazıldı: sağlıklı dinleme bu değişikliği birkaç saniyede getirir. Getirmezse dinleme
            // donmuştur (iPhone Safari): hemen bir kez oku ve yoklamaya geç (dinleme düzelirse yoklama kendiliğinden durur)
            expect: function () { var t = Date.now(); setTimeout(function () { if (stopped || pollT || last >= t) return; getOnce(); poll(); }, 6000); }
        };
    }
    function code5() { var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }

    /* ---------- timer ---------- */
    // opts: { el (kutu), canStart(): bool, onState(st), onDone(ms, pen) }
    // st: idle | hold | ready | insp | run | done
    var INSP_KEY = "oda-insp-v1", MODE_KEY = "oda-entry-v1";
    function Timer(opts) {
        var self = this, el = opts.el;
        self.state = "idle"; self.insp = localStorage.getItem(INSP_KEY) === "1"; self.manual = localStorage.getItem(MODE_KEY) === "manual";
        if (opts.manual != null) self.manual = !!opts.manual;
        el.innerHTML =
            '<div class="ok-tm" tabindex="0" role="button" aria-label="Timer: basılı tut, bırakınca başlar">' +
            '<div class="ok-tm-t" dir="ltr">0.00</div><div class="ok-tm-h"></div></div>' +
            '<div class="ok-man" hidden><input inputmode="numeric" pattern="[0-9]*" placeholder="1234" dir="ltr" autocomplete="off" enterkeyhint="done" aria-label="Süre"><button type="button" class="ok-man-ok">Kaydet</button><button type="button" class="ok-man-p">+2</button><button type="button" class="ok-man-d">DNF</button><div class="ok-man-h">1234 = 12.34 · 10234 = 1:02.34</div><div class="ok-man-e"></div></div>' +
            '<div class="ok-tm-opts"><label><input type="checkbox" class="ok-o-insp"> 15 sn inceleme</label><label><input type="checkbox" class="ok-o-man"> Elle gir</label></div>';
        var pad = el.querySelector(".ok-tm"), tEl = el.querySelector(".ok-tm-t"), hEl = el.querySelector(".ok-tm-h");
        var man = el.querySelector(".ok-man"), inp = man.querySelector("input"), err = el.querySelector(".ok-man-e");
        var oI = el.querySelector(".ok-o-insp"), oM = el.querySelector(".ok-o-man");
        oI.checked = self.insp; oM.checked = self.manual;
        var holdT = 0, t0 = 0, iT0 = 0, raf = 0, inspPen = "";
        function now() { return performance.now(); }
        function set(st) { self.state = st; pad.className = "ok-tm " + st; if (opts.onState) opts.onState(st); hint(); }
        function hint() {
            var h = { idle: "Basılı tut, bırakınca başlar <small>(boşluk tuşu ya da dokun)</small>", hold: "Bekle…", ready: "Bırak!", insp: "İnceleme · basılı tut, bırakınca başlar", run: "Durdurmak için dokun / bir tuşa bas", done: "" }[self.state] || "";
            if (self.state === "idle" && opts.canStart && !opts.canStart()) h = opts.blockedText ? opts.blockedText() : "";
            if (self.ext != null) h = self.ext;
            hEl.innerHTML = h;
        }
        function loop() {
            if (self.state === "run") tEl.textContent = fmt(now() - t0).replace(/(\.\d)\d$/, "$1");
            else if (self.state === "insp" || ((self.state === "hold" || self.state === "ready") && iT0)) {
                var e = now() - iT0, left = Math.ceil(15 - e / 1000);
                tEl.textContent = left > 0 ? String(left) : e < 17000 ? "+2" : "DNF";
                inspPen = e <= 15000 ? "" : e <= 17000 ? "+2" : "dnf";
            }
            raf = requestAnimationFrame(loop);
        }
        function down() {
            if (self.manual || self.ext != null) return;
            if (self.state === "run") { stop(); return; }
            if (self.state === "done") return;
            if (self.state !== "idle" && self.state !== "insp") return;
            if (opts.canStart && !opts.canStart()) return;
            if (self.insp && self.state === "idle") { iT0 = now(); inspPen = ""; set("insp"); return; }
            set("hold"); if (!iT0) tEl.textContent = "0.00";
            clearTimeout(holdT); holdT = setTimeout(function () { if (self.state === "hold") set("ready"); }, 300);
        }
        function up() {
            if (self.state === "hold") { clearTimeout(holdT); set(iT0 ? "insp" : "idle"); return; }
            if (self.state === "ready") { t0 = now(); set("run"); }
        }
        function stop() {
            var ms = Math.round(now() - t0), pen = inspPen;
            iT0 = 0; inspPen = "";
            tEl.textContent = fmt(ms + (pen === "+2" ? 2000 : 0)) + (pen === "+2" ? "+" : "");
            if (pen === "dnf") tEl.textContent = "DNF";
            set("done");
            setTimeout(function () { if (self.state === "done") set("idle"); }, 500);
            if (opts.onDone) opts.onDone(ms, pen);
        }
        self.cancel = function () { clearTimeout(holdT); iT0 = 0; inspPen = ""; tEl.textContent = "0.00"; set("idle"); };
        self.show = function (txt) { if (self.state === "idle" || self.state === "done") tEl.textContent = txt; };
        self.refresh = hint;
        // dış kaynak (akıllı küp) süreyi yönetirken: dokunma/boşluk devre dışı, ipucu ve süre dışarıdan
        self.ext = null;
        self.external = function (h) { self.ext = h; if (h != null) { clearTimeout(holdT); iT0 = 0; if (self.state !== "idle") { self.state = "idle"; pad.className = "ok-tm idle"; } } pad.classList.toggle("ext", h != null); hint(); };
        self.setTime = function (txt) { tEl.textContent = txt; };
        self.focus = function () { if (self.manual) inp.focus(); };
        function busy(e) { var t = e.target; return t && t.closest && t.closest("input, textarea, select, [contenteditable], .ok-modal, .ra-hw"); }
        function key(e) {
            if (busy(e) || !el.isConnected || el.offsetParent === null) return;
            if (e.type === "keydown") {
                if (self.state === "run") { e.preventDefault(); stop(); return; }
                if (e.code === "Space" || e.key === " ") { e.preventDefault(); if (!e.repeat) down(); }
                else if (e.key === "Escape" && (self.state === "insp" || self.state === "hold")) self.cancel();
            } else if (e.code === "Space" || e.key === " ") { e.preventDefault(); up(); }
        }
        document.addEventListener("keydown", key); document.addEventListener("keyup", key);
        pad.addEventListener("pointerdown", function (e) { e.preventDefault(); down(); });
        pad.addEventListener("pointerup", function (e) { e.preventDefault(); up(); });
        pad.addEventListener("pointercancel", function () { if (self.state === "hold" || self.state === "ready") { clearTimeout(holdT); set(iT0 ? "insp" : "idle"); } });
        pad.addEventListener("contextmenu", function (e) { e.preventDefault(); });
        // çalışırken ekranın herhangi bir yerine dokununca dur
        document.addEventListener("pointerdown", function (e) { if (self.state === "run" && !pad.contains(e.target)) stop(); }, true);
        oI.onchange = function () { self.insp = oI.checked; try { localStorage.setItem(INSP_KEY, self.insp ? "1" : "0"); } catch (x) {} };
        oM.onchange = function () { self.manual = oM.checked; try { localStorage.setItem(MODE_KEY, self.manual ? "manual" : "timer"); } catch (x) {} apply(); };
        function apply() { pad.hidden = self.manual; man.hidden = !self.manual; oI.parentNode.hidden = self.manual; if (self.manual) self.cancel(); }
        function submit(pen) {
            if (opts.canStart && !opts.canStart()) { err.textContent = opts.blockedText ? opts.blockedText().replace(/<small>/g, " · ").replace(/<[^>]+>/g, "") : "Şu an süre girilemez."; return; }
            var ms = parseInput(inp.value);
            if (ms == null || ms <= 0) { if (pen === "dnf") ms = 0; else { err.textContent = "Süreyi anlayamadım (ör. 1234 ya da 12.34)."; return; } }
            if (ms > 3600000) { err.textContent = "Süre çok uzun."; return; }
            err.textContent = ""; inp.value = "";
            if (opts.onDone) opts.onDone(ms, pen || "");
        }
        man.querySelector(".ok-man-ok").onclick = function () { submit(""); };
        man.querySelector(".ok-man-p").onclick = function () { submit("+2"); };
        man.querySelector(".ok-man-d").onclick = function () { submit("dnf"); };
        inp.onkeydown = function (e) { if (e.key === "Enter") submit(""); };
        // ayarlar dışarıdan (oda ⚙️ penceresi): seçenek satırı gizlenir
        if (opts.noOpts) el.querySelector(".ok-tm-opts").hidden = true;
        self.setManual = function (v) { self.manual = !!v; oM.checked = self.manual; apply(); hint(); };
        self.setInsp = function (v) { self.insp = !!v; oI.checked = self.insp; try { localStorage.setItem(INSP_KEY, self.insp ? "1" : "0"); } catch (x) {} };
        apply(); hint(); loop();
    }

    /* ---------- küçük yardımcılar ---------- */
    function ask(html, okTx, danger) {
        return new Promise(function (res) {
            var m = document.createElement("div"); m.className = "ok-modal";
            m.innerHTML = '<div class="ok-modal-b" role="dialog" aria-modal="true"><p>' + html + '</p><div class="ok-modal-a"><button type="button" class="btn" data-a="0">Vazgeç</button><button type="button" class="btn primary' + (danger ? " danger" : "") + '" data-a="1">' + esc(okTx || "Tamam") + "</button></div></div>";
            document.body.appendChild(m);
            m.onclick = function (e) { var b = e.target.closest("[data-a]"); if (b || e.target === m) { m.remove(); res(!!b && b.getAttribute("data-a") === "1"); } };
        });
    }
    function toast(t) {
        var d = document.createElement("div"); d.className = "ok-toast"; d.innerHTML = t; document.body.appendChild(d);
        setTimeout(function () { d.classList.add("show"); }, 10);
        setTimeout(function () { d.classList.remove("show"); setTimeout(function () { d.remove(); }, 300); }, 2600);
    }
    function copy(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { toast("Kopyalandı ✓"); }, function () { prompt("Bağlantı:", text); });
        prompt("Bağlantı:", text); return Promise.resolve();
    }
    function ago(ts) { var s = Math.max(0, (Date.now() - ts) / 1000); return s < 60 ? "az önce" : s < 3600 ? Math.floor(s / 60) + " dk önce" : s < 86400 ? Math.floor(s / 3600) + " sa önce" : Math.floor(s / 86400) + " gün önce"; }

    /* ---------- test aşaması: yalnız tester / geliştirici / admin ---------- */
    var GATE_ROLES = ["tester", "gelistirici", "admin"];
    function gate(run) {
        var html = document.documentElement, started = false, box = $("okGate");
        function show(state, text) {
            html.classList.toggle("ok-ok", state === "ok");
            if (box) { box.hidden = state === "ok"; var t = box.querySelector(".ok-gate-t"); if (t) t.innerHTML = text || ""; var b = box.querySelector(".ok-gate-l"); if (b) b.hidden = state !== "out"; }
        }
        function check(u) {
            if (!u) { if (window.Account && Account.isPending && Account.isPending()) { show("wait", "Hesabın kontrol ediliyor…"); return; } show("out", "Bu bölüm şu an <b>test aşamasında</b>. Tester rolün varsa giriş yap."); return; }
            show("wait", "Hesabın kontrol ediliyor…");
            var adm = Account.isAdmin && Account.isAdmin();
            (adm ? Promise.resolve(true) : Account.getAccess(u.uid).then(function (a) { return GATE_ROLES.indexOf(a.role) >= 0; }, function () { return false; })).then(function (ok) {
                if (!ok) { show("no", "🔒 Bu bölüm şu an <b>test aşamasında</b>: yalnızca <b>tester</b> rolündekiler kullanabilir. Yakında herkese açılacak!"); return; }
                show("ok");
                if (!started) { started = true; run(); }
            });
        }
        if (box) { var lb = box.querySelector(".ok-gate-l"); if (lb) lb.onclick = function () { if (window.Account && Account.openLogin) Account.openLogin(); }; }
        show("wait", "Yükleniyor…");
        if (window.Account && Account.onChange) Account.onChange(check); else show("no", "Hesap sistemi yüklenemedi.");
    }

    window.OdaKit = {
        gate: gate,
        DNF: DNF, esc: esc, $: $, fmt: fmt, fmtR: fmtR, parseTok: parseTok, tok: tok, listOf: listOf, joinList: joinList, val: val, aoN: aoN, stats: stats, parseInput: parseInput,
        EVENTS: EVENTS, evInfo: evInfo, scramble: scramble, onScramble: onScramble, seedV2: seedV2, scrHtml: scrHtml, withSeed: withSeed, hash: hash,
        api: api, patch: patch, getDoc: getDoc, watch: watch, enc: enc, dec: dec, parseDoc: parseDoc, fieldsOf: fieldsOf, signedIn: signedIn, uid: uid, myName: myName, code5: code5,
        Timer: Timer, ask: ask, toast: toast, copy: copy, ago: ago
    };
})();
