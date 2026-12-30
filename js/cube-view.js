/* =========================================================
   Küp görünümü (odalar, düello):
   - CubeView.scramble(box, ev, scr): karıştırmanın görseli. 2x2/3x3 anında SVG açılım (cubejs),
     diğer bulmacalar cubing.js 2D çizimiyle (kütüphane ilk kez gerektiğinde yüklenir).
   - CubeView.live(box): akıllı küp bağlıyken canlı 3D küp. Hamleler anında uygulanır;
     küp jiroskop verisi gönderiyorsa (GAN vb.) 3D küp elindeki küp gibi döner. Dokununca yön sıfırlanır.
   cubing.js: MPL-2.0, /js/vendor/cubing/
========================================================= */
(function () {
    "use strict";
    var V = "20270141", lib = null;
    function loadLib() { if (!lib) lib = import("/js/vendor/cubing/twisty.js?v=" + V).catch(function (e) { lib = null; throw e; }); return lib; }
    var COL = { U: "#ffffff", R: "#e53935", F: "#43a047", D: "#fdd835", L: "#fb8c00", B: "#1e88e5" };
    var PUZ = { "222": "2x2x2", "333": "3x3x3", "444": "4x4x4", "555": "5x5x5", pyram: "pyraminx", skewb: "skewb", minx: "megaminx", fto: "fto", clock: "clock" };

    // 2x2 / 3x3 açılım (U üstte; L F R B ortada; D altta)
    function netSvg(n, scr) {
        if (!window.Cube) return "";
        var f;
        try { var c = new Cube(); if (scr) c.move(scr); f = c.asString(); } catch (e) { return ""; }
        var sz = 10, gap = 2, fw = n * sz, pos = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] }, order = "URFDLB";
        var idx = n === 2 ? [0, 2, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8], W = 4 * fw + 3 * gap, H = 3 * fw + 2 * gap;
        var out = '<svg class="cv-net" viewBox="-1 -1 ' + (W + 2) + " " + (H + 2) + '" role="img" aria-label="Karıştırma görseli">';
        for (var fi = 0; fi < 6; fi++) {
            var face = order[fi], p = pos[face], ox = p[0] * (fw + gap), oy = p[1] * (fw + gap);
            idx.forEach(function (k, j) {
                out += '<rect x="' + (ox + (j % n) * sz) + '" y="' + (oy + Math.floor(j / n) * sz) + '" width="' + sz + '" height="' + sz + '" rx="1.6" fill="' + (COL[f[fi * 9 + k]] || "#888") + '" stroke="#111" stroke-width=".8"/>';
            });
        }
        return out + "</svg>";
    }

    function scramble(box, ev, scr) {
        if (!box) return;
        var alg = String(scr || "").replace(/\s+/g, " ").trim(), key = ev + "|" + alg;
        if (box._cvKey === key) return; box._cvKey = key;
        if (box._cvLive) return; // canlı küp gösteriliyorsa dokunma
        if (ev === "333" || ev === "222") {
            if (box._cvP) { box._cvP.remove(); box._cvP = null; }
            box.innerHTML = netSvg(ev === "222" ? 2 : 3, alg); box.setAttribute("data-mode", "net"); return;
        }
        box.setAttribute("data-mode", "2d");
        loadLib().then(function (m) {
            if (box._cvKey !== key || box._cvLive) return;
            var p = box._cvP;
            if (!p || p._ev !== ev) {
                box.innerHTML = "";
                p = new m.TwistyPlayer({ puzzle: PUZ[ev] || "3x3x3", visualization: "2D", background: "none", controlPanel: "none", hintFacelets: "none", experimentalSetupAnchor: "end" });
                p._ev = ev; p.className = "cv-2d"; box.appendChild(p); box._cvP = p;
            }
            try { p.alg = alg; } catch (e) { box.innerHTML = '<small class="cv-none">Görsel yok</small>'; box._cvP = null; }
        }, function () { if (box._cvKey === key) box.innerHTML = '<small class="cv-none">Görsel yüklenemedi</small>'; });
    }

    /* ---------- canlı 3D küp ---------- */
    // Euler(25°, -30°, 0) — küp hafif yukarıdan ve sağdan görünsün
    var HOME = (function () { var x = 25 * Math.PI / 360, y = -30 * Math.PI / 360; return { x: Math.sin(x) * Math.cos(y), y: Math.cos(x) * Math.sin(y), z: Math.sin(x) * Math.sin(y), w: Math.cos(x) * Math.cos(y) }; })();
    function live(box) {
        var api = { alg: "", on: false }, player = null, obj = null, vantage = null, target = null, basis = null, raf = 0, ready = null, gyro = false;
        function build() {
            if (ready) return ready;
            var mine = ready = loadLib().then(function (m) {
                if (ready !== mine) return Promise.reject("stale");
                box.innerHTML = "";
                player = new m.TwistyPlayer({ puzzle: "3x3x3", visualization: "PG3D", background: "none", controlPanel: "none", hintFacelets: "none",
                    experimentalSetupAnchor: "start", experimentalDragInput: "none", cameraLatitude: 0, cameraLongitude: 0, cameraLatitudeLimit: 0, tempoScale: 5, alg: api.alg });
                player.className = "cv-3d"; box.appendChild(player);
                return Promise.all([player.experimentalCurrentThreeJSPuzzleObject(), player.experimentalCurrentVantages()]);
            }).then(function (r) {
                if (ready !== mine) return;
                obj = r[0]; vantage = Array.from(r[1])[0] || null;
                obj.quaternion.set(HOME.x, HOME.y, HOME.z, HOME.w); paint();
            }).catch(function (e) { if (e !== "stale" && ready === mine) box.innerHTML = '<small class="cv-none">3D görünüm yüklenemedi</small>'; });
            return mine;
        }
        // 3D çizici oyuncu ekrana girince oluşur; o ana kadar yeniden sor
        function paint() {
            if (vantage) { vantage.render(); return; }
            if (!player || paint._w) return; paint._w = true;
            var p = player;
            p.experimentalCurrentVantages().then(function (vs) {
                if (p !== player) return;
                paint._w = false; vantage = Array.from(vs)[0] || null;
                if (vantage) vantage.render(); else setTimeout(paint, 300);
            }, function () { paint._w = false; });
        }
        function loop() {
            raf = 0; if (!obj || !target || !api.on) return;
            obj.quaternion.slerp(target, 0.25); paint();
            if (Math.abs(obj.quaternion.dot(target)) < 0.99999) raf = requestAnimationFrame(loop);
        }
        api.show = function () {
            if (api.on) return; api.on = true; box._cvLive = true; box._cvKey = ""; box.setAttribute("data-mode", "3d");
            if (box._cvP) { box._cvP.remove(); box._cvP = null; }
            build();
        };
        api.hide = function () {
            if (!api.on) return; api.on = false; box._cvLive = false; box._cvKey = ""; cancelAnimationFrame(raf); raf = 0;
            // oyuncu yeniden eklenince 3D sahnesi bozuluyor: her bağlantıda yenisi kurulur
            if (player && player.parentNode) player.parentNode.removeChild(player);
            player = obj = vantage = target = null; ready = null; paint._w = false;
            box.removeAttribute("data-mode"); basis = null; gyro = false; box.classList.remove("cv-gyro");
        };
        // küpün durumu: çözülmüş halden bu hamlelerle (ör. karıştırmanın yapılan kısmı)
        api.reset = function (alg) { alg = String(alg || "").trim(); if (alg === api.alg) return; api.alg = alg; if (player) player.alg = alg; };
        api.move = function (m) {
            api.alg = (api.alg ? api.alg + " " : "") + m;
            if (player) try { player.experimentalAddMove(m, { cancel: false }); } catch (e) { player.alg = api.alg; }
        };
        // GAN demo eşlemesi: (x, z, -y, w); ilk veri "düz" kabul edilir (basis), HOME eğimi eklenir
        api.gyro = function (q) {
            if (!obj || !q || !api.on) return;
            if (!gyro) { gyro = true; box.classList.add("cv-gyro"); }
            var cur = obj.quaternion.clone().set(q.x, q.z, -q.y, q.w).normalize();
            if (!basis) basis = cur.clone().conjugate();
            var home = obj.quaternion.clone().set(HOME.x, HOME.y, HOME.z, HOME.w);
            target = cur.premultiply(basis).premultiply(home);
            if (!raf) raf = requestAnimationFrame(loop);
        };
        api.recenter = function () { basis = null; if (obj) { obj.quaternion.set(HOME.x, HOME.y, HOME.z, HOME.w); target = null; paint(); } };
        box.addEventListener("click", function () { if (api.on && gyro) { api.recenter(); if (window.OdaKit && OdaKit.toast) OdaKit.toast("Küp yönü sıfırlandı"); } });
        return api;
    }
    window.CubeView = { scramble: scramble, live: live, net: netSvg };
})();
