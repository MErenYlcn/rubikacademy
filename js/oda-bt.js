/* =========================================================
   Odalarda akıllı küp (Bluetooth, 3x3): bağlan → karıştırmayı küpte uygula (ilerleme gösterilir)
   → ilk hamlede süre başlar → küp çözülünce durur ve süre kaydedilir.
   Kütüphane ve kayıtlı MAC adresleri Çözüm Analizi (akilli-kup.js) ile ortaktır.
   OdaBT.attach({ box, timer, scramble(): string, canSolve(): bool, onStart(), onDone(ms) })
========================================================= */
(function () {
    var LIB_URL = "/js/vendor/smartcube-bluetooth.min.js?v=20270141";
    var MAC_KEY = "trainer-bt-mac-v1", FACES = "URFDLB";
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    function supported() { return !!(navigator.bluetooth && navigator.bluetooth.requestDevice); }
    function loadLib() {
        if (window.GanBT) return Promise.resolve();
        return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = LIB_URL; s.onload = res; s.onerror = function () { rej(new Error("Kütüphane yüklenemedi")); }; document.head.appendChild(s); });
    }
    function savedMacs() { try { return JSON.parse(localStorage.getItem(MAC_KEY)) || {}; } catch (e) { return {}; } }
    function inv(m) { return m.slice(-1) === "'" ? m.slice(0, -1) : m.slice(-1) === "2" ? m : m + "'"; }
    // art arda aynı yüz hamlelerini birleştir (R R -> R2, L' L -> yok)
    function simplify(list) {
        var out = [];
        list.forEach(function (m) {
            var q = m[1] === "2" ? 2 : (m[1] === "'" ? 3 : 1), last = out[out.length - 1];
            if (last && last.f === m[0]) { last.q = (last.q + q) % 4; if (!last.q) out.pop(); } else out.push({ f: m[0], q: q });
        });
        return out.map(function (x) { return x.f + (x.q === 2 ? "2" : x.q === 3 ? "'" : ""); });
    }
    function fmt(ms) { var s = ms / 1000; return s < 60 ? s.toFixed(2) : Math.floor(s / 60) + ":" + (s % 60).toFixed(2).padStart(5, "0"); }

    function attach(o) {
        var box = o.box, conn = null, sub = null, cube = null, known = false;
        var phase = "off", scr = "", moves = [], prefix = [], prog = 0, dev = [], t0 = 0, raf = 0, SOLVED = null;
        box.innerHTML = '<div class="obt"><span class="obt-ic" aria-hidden="true">📶</span><div class="obt-tx"><b>Akıllı küp</b><small class="obt-st">' +
            (supported() ? "Bağlı değil" : "Bu tarayıcı Bluetooth desteklemiyor (Chrome / Edge kullan).") + '</small></div>' +
            '<button type="button" class="btn sm obt-reset" hidden title="Küpüm şu an çözülmüş">↺ Çözülmüş</button>' +
            '<button type="button" class="btn sm primary obt-go"' + (supported() ? "" : " disabled") + '>Bağla</button></div>';
        var st = box.querySelector(".obt-st"), go = box.querySelector(".obt-go"), rs = box.querySelector(".obt-reset");
        function state(t) { st.innerHTML = t; }
        function newCube() { if (!window.Cube) return null; var c = new Cube(); if (!SOLVED) SOLVED = c.asString(); return c; }
        function prepare() {
            scr = o.scramble() || ""; moves = scr.split(/\s+/).filter(Boolean); prefix = [];
            var c = newCube(); if (!c) return; prefix.push(c.asString());
            moves.forEach(function (m) { c.move(m); prefix.push(c.asString()); });
            prog = 0; dev = []; sync(); render();
        }
        function sync() {
            if (!cube) return;
            var k = prefix.lastIndexOf(cube.asString());
            if (k >= 0) { prog = k; dev = []; if (o.onCubeSync) o.onCubeSync(moves.slice(0, k).join(" ")); }
            phase = prog === moves.length && moves.length ? "ready" : "scr";
        }
        function render() {
            if (!conn) return;
            // karıştırma satırında yapılan hamleleri işaretle
            var el = o.scrEl && o.scrEl();
            if (el) {
                var sp = el.querySelectorAll("[data-mi]");
                if (!sp.length) { el.innerHTML = moves.map(function (m, i) { return '<span data-mi="' + i + '">' + esc(m) + '</span>'; }).join(" "); sp = el.querySelectorAll("[data-mi]"); }
                Array.prototype.forEach.call(sp, function (s, i) { s.className = phase !== "scr" || i < prog ? (phase === "scr" ? "obt-done" : "obt-done") : i === prog && !dev.length ? "obt-cur" : ""; });
            }
            var h;
            if (!o.canSolve()) h = o.blockedText ? o.blockedText() : "Oda yükleniyor…";
            else if (phase === "run") h = "Çözülüyor… küp çözülünce süre durur.";
            else if (phase === "ready") h = "✅ Karıştırma tamam. <b>İlk hamlende süre başlar.</b>";
            else if (!known && prog === 0 && !dev.length) h = "Küpü çözülmüş tut (beyaz üst, yeşil ön) ve karıştırmayı uygula. Küp çözülmüş ama sayaç ilerlemiyorsa <b>↺ Çözülmüş</b>'e bas.";
            else if (dev.length) h = "⚠️ Yanlış hamle, geri al: <b dir=\"ltr\">" + esc(simplify(dev.slice().reverse().map(inv)).join(" ")) + "</b>";
            else if (cube && prefix.lastIndexOf(cube.asString()) < 0) h = "⚠️ Küp karıştırmayla uyuşmuyor. Küpü çözülmüş hale getir ve <b>↺ Çözülmüş</b>'e bas.";
            else h = "Karıştırmayı küpte uygula (" + prog + " / " + moves.length + ")";
            o.timer.external(h);
        }
        function tick() { o.timer.setTime(fmt(performance.now() - t0).replace(/(\.\d)\d$/, "$1")); raf = requestAnimationFrame(tick); }
        function onMove(face, dir) {
            var m = FACES[face] + (dir === 0 ? "" : "'");
            if (!cube) cube = newCube(); if (!cube) return;
            cube.move(m);
            if (o.onCubeMove) o.onCubeMove(m); // canlı 3D küp
            // beklerken de karıştırma takip edilir (ilerleme görünür); yalnız süre başlamaz
            if (!o.canSolve()) { if (phase === "scr" || phase === "ready") { var k0 = prefix.lastIndexOf(cube.asString()); if (k0 >= 0) { prog = k0; dev = []; } else { dev = simplify(dev.concat([m])); resync(); } phase = prog === moves.length && moves.length ? "ready" : "scr"; render(); } return; }
            if (phase === "scr") {
                var k = prefix.lastIndexOf(cube.asString());
                if (k >= 0) { prog = k; dev = []; } else { dev = simplify(dev.concat([m])); resync(); }
                if (prog === moves.length) phase = "ready";
                render(); return;
            }
            if (phase === "ready") { phase = "run"; t0 = performance.now(); cancelAnimationFrame(raf); tick(); if (o.onStart) o.onStart(); render(); return; }
            if (phase === "run" && cube.asString() === SOLVED) {
                var ms = Math.round(performance.now() - t0); cancelAnimationFrame(raf);
                o.timer.setTime(fmt(ms)); phase = "done"; known = true;
                o.onDone(ms);   // oda yeni karıştırmaya geçer, sonra newScramble() çağrılır
            }
        }
        // bir hamle Bluetooth'ta kaybolursa model küpten kayar ve doğru hamleler de "yanlış" görünür:
        // karıştırma tutmayınca küpün gerçek durumunu iste (en çok 1,5 sn'de bir)
        // R2 gibi iki hamlelik adımlarda ara durum da "uyuşmaz" görünür: hamleler 0,7 sn durunca hâlâ uyuşmuyorsa sorulur
        var reqT = 0, rsT = 0;
        function resync() {
            clearTimeout(rsT);
            rsT = setTimeout(function () {
                if (!conn || !cube || phase === "run" || prefix.lastIndexOf(cube.asString()) >= 0) return;
                if (Date.now() - reqT < 1500 || (conn.capabilities && !conn.capabilities.facelets)) return;
                reqT = Date.now(); try { conn.sendCommand({ type: "REQUEST_FACELETS" }).catch(function () {}); } catch (e) {}
            }, 700);
        }
        function connect() {
            if (conn || !supported()) return;
            go.disabled = true; state("Bağlanıyor…");
            loadLib().then(function () {
                return window.GanBT.connectSmartCube(function (device, fallback) {
                    var saved = savedMacs()[(device && device.name) || "?"];
                    if (!fallback) return Promise.resolve(saved || null);
                    return window.RADialog.prompt("Küpün MAC adresini yaz (ör. AB:12:CD:34:EF:56). Bulmak için Çözüm Analizi sayfasındaki yardıma bak.", saved || "", { ok: "Bağlan", placeholder: "AB:12:CD:34:EF:56" })
                        .then(function (v) { return v ? v.trim().toUpperCase() : null; });
                });
            }).then(function (c) {
                conn = c; cube = newCube(); known = false;
                try { if (c.deviceMAC) { var macs = savedMacs(); macs[c.deviceName || "?"] = c.deviceMAC; localStorage.setItem(MAC_KEY, JSON.stringify(macs)); } } catch (e) {}
                sub = c.events$.subscribe(function (ev) {
                    if (ev.type === "MOVE") onMove(ev.face, ev.direction);
                    else if (ev.type === "FACELETS" && ev.facelets && ev.facelets.length === 54 && (!known || phase !== "run")) {
                        // ilk bağlanışta ve karıştırırken küpün gerçek durumu modelin yerine geçer
                        // küpün bildirdiği durum yalnız karıştırmanın bir adımına uyuyorsa alınır (kaybolan hamleyi onarır).
                        // Küpün kendi hafızası kaymış olabilir (fiziksel küp çözülü ama küp "karışık" sanıyor): o durum modeli bozmasın
                        try { var c2 = Cube.fromString(ev.facelets), fs = c2.asString(), okNow = known && cube && prefix.lastIndexOf(cube.asString()) >= 0;
                            if (!known || (!okNow && prefix.lastIndexOf(fs) >= 0)) { if (!cube || fs !== cube.asString()) { cube = c2; dev = []; } }
                            known = true; } catch (e) {}
                        if (phase !== "run") { sync(); render(); }
                    } else if (ev.type === "GYRO") { if (o.onGyro) o.onGyro(ev.quaternion); }
                    else if (ev.type === "DISCONNECT") drop();
                });
                if (!c.capabilities || c.capabilities.facelets) c.sendCommand({ type: "REQUEST_FACELETS" }).catch(function () {});
                state("Bağlı: <b>" + esc(c.deviceName || "akıllı küp") + "</b>");
                go.textContent = "Kes"; go.classList.remove("primary"); go.disabled = false; rs.hidden = false;
                if (window.raNoteCube) try { raNoteCube(c.deviceName); } catch (e) {}
                if (o.onConn) o.onConn(true);
                prepare();
            }).catch(function (err) {
                go.disabled = false;
                state(err && err.name === "NotFoundError" ? "Bağlı değil" : "Bağlanamadı" + (err && err.message ? ": " + esc(err.message) : ""));
            });
        }
        function drop() {
            if (sub) try { sub.unsubscribe(); } catch (e) {}
            var wasRun = phase === "run";
            sub = null; conn = null; phase = "off"; cancelAnimationFrame(raf);
            go.textContent = "Bağla"; go.classList.add("primary"); rs.hidden = true; state("Bağlı değil");
            o.timer.external(null); o.timer.setTime("0.00");
            if (o.onConn) o.onConn(false);
            if (wasRun && o.onDrop) o.onDrop();
            var el = o.scrEl && o.scrEl(); if (el && o.redrawScramble) o.redrawScramble();
        }
        go.onclick = function () { if (conn) { var c = conn; drop(); c.disconnect().catch(function () {}); } else connect(); };
        // "Çözülmüş": model sıfırlanır ve küpün kendi hafızası da çözülmüş yapılır (yoksa küp yanlış durum bildirmeye devam eder)
        rs.onclick = function () {
            cube = newCube(); known = true; dev = [];
            if (conn) try { conn.sendCommand({ type: "REQUEST_RESET" }).catch(function () {}); } catch (e) {}
            if (o.onCubeSync) o.onCubeSync("");
            if (phase !== "run") { sync(); render(); }
        };
        return {
            connected: function () { return !!conn; },
            running: function () { return phase === "run"; },
            newScramble: function () { if (conn && phase !== "run") prepare(); },
            refresh: function () { if (conn && phase !== "run") render(); },
            destroy: function () { if (conn) { var c = conn; drop(); c.disconnect().catch(function () {}); } }
        };
    }
    window.OdaBT = { attach: attach, supported: supported };
})();
