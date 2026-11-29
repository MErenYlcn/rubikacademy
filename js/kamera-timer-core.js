/* Kamera Timer çekirdeği: el eklemlerinden durum makinesi (DOM yok, test edilebilir).
   Ölçüler "el boyu" (bilek → orta parmak kökü) cinsinden. Hız yerine bir zaman penceresindeki
   yer değiştirme kullanılır: eklem titremesi küçük ve yönsüz olduğu için pencereyi aşmaz.
   Eller etikete (sağ/sol) göre değil, bir önceki karedeki en yakın ele göre eşlenir.

   Durumlar: nohands | scrambling | orange | green | solving | done
   cfg: need() → gereken el sayısı, useRest() → yerine dönünce dur, sens() → hamle hassasiyeti,
        auto() → hamle say, moveInfo() → {idx, len, dbl}, onState(s), onMove(), onFinish(ms) */
(function (root) {
    "use strict";

    var C = {
        WIN_MS: 250,      // sabitlik penceresi
        STILL_R: 0.15,    // pencere içinde avuç merkezi bundan az oynarsa "sabit"
        LIFT_R: 0.35,     // yeşilken avuç yerinden bu kadar ayrılırsa "kalktı" → başla
        WAKE_R: 0.5,      // bittikten sonra bu kadar oynarsa yeni karıştırmaya geç
        ORANGE_MS: 100,   // sabit kalınca turuncu (pencereye ek)
        GREEN_MS: 650,    // sabit kalınca yeşil
        GREEN_EARLY_MS: 1000, // karıştırma (hamle sayacına göre) bitmeden durulursa yeşil için daha uzun bekle
        STOP_MS: 60,      // çözümden sonra yerinde sabit → dur
        MIN_SOLVE_MS: 800,
        LOST_MS: 150,     // yeşilken el kaybolursa (hızlı kaldırma) başla
        REST_R: 1.0,      // yerine dönme yarıçapı
        BASE_MS: 450,     // el içi taban çizgisinin zaman sabiti
        TURN_AMT: 0.30,   // bilek dönüşü: avuç genişlik vektörü değişimi
        FLICK_AMT: 0.35,   // parmak vuruşu: parmak ucunun avuca göre yer değiştirmesi
        REARM: 0.5,       // hamle sinyali bunun altına inince yeni hamle beklenir
        INNER_STILL: 0.85, // el içi hareket (hamle eşiğine oranla) bunun altındaysa el "sabit" sayılabilir
        EV_GAP: 140, DOUBLE_WIN: 350,
        KEEP_MS: 900
    };

    // One Euro filtresi: dururken titremeyi bastırır, hızlı harekette gecikme eklemez
    var F_MIN = 1.0, F_BETA = 12, F_D = 1.0;
    function alpha(cut, dt) { var r = 2 * Math.PI * cut * dt; return r / (r + 1); }
    function oneEuro(st, x, dt) {
        if (!st.init) { st.init = true; st.x = x; st.dx = 0; return x; }
        var dx = (x - st.x) / dt;
        st.dx = st.dx + alpha(F_D, dt) * (dx - st.dx);
        var cut = F_MIN + F_BETA * Math.abs(st.dx);
        st.x = st.x + alpha(cut, dt) * (x - st.x);
        return st.x;
    }
    function filterPts(tr, pts, ts) {
        var dt = tr.lastT ? Math.max(0.005, (ts - tr.lastT) / 1000) : 1 / 30;
        tr.lastT = ts;
        if (!tr.f) { tr.f = []; for (var i = 0; i < 21; i++) tr.f.push([{}, {}]); }
        return pts.map(function (p, i) { return { x: oneEuro(tr.f[i][0], p.x, dt), y: oneEuro(tr.f[i][1], p.y, dt) }; });
    }
    function rawCenter(pts) { return [(pts[0].x + pts[5].x + pts[9].x + pts[13].x + pts[17].x) / 5, (pts[0].y + pts[5].y + pts[9].y + pts[13].y + pts[17].y) / 5]; }

    function d2(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

    // pencere içindeki (ve pencerenin hemen öncesindeki tek) örneklere göre son örneğin en büyük uzaklığı.
    // Yavaş cihazda (düşük fps) pencerede örnek kalmasa da sınırdaki örnek sayılır.
    function excursion(buf, key, ms) {
        var n = buf.length; if (n < 2) return 0;
        var last = buf[n - 1], now = last.t, m = 0;
        for (var i = n - 2; i >= 0; i--) {
            var d = d2(buf[i][key], last[key]); if (d > m) m = d;
            if (now - buf[i].t >= ms) break;
        }
        return m;
    }
    function covered(buf, ms) { return buf.length > 1 && buf[buf.length - 1].t - buf[0].t >= ms; }

    function measure(pts, ts) {
        var w = pts[0], m = pts[9];
        var scale = Math.max(0.02, Math.hypot(w.x - m.x, w.y - m.y));
        var px = (pts[0].x + pts[5].x + pts[9].x + pts[13].x + pts[17].x) / 5;
        var py = (pts[0].y + pts[5].y + pts[9].y + pts[13].y + pts[17].y) / 5;
        var ux = (m.x - w.x) / scale, uy = (m.y - w.y) / scale;
        function rel(p) { var dx = (p.x - w.x) / scale, dy = (p.y - w.y) / scale; return [dx * ux + dy * uy, -dx * uy + dy * ux]; }
        return {
            pts: pts, scale: scale, cx: px, cy: py,
            // c: ham konum (normalize görüntü); bölme sonra güncel el boyuyla yapılır
            smp: { t: ts, c: [px, py], wv: [(pts[17].x - pts[5].x) / scale, (pts[17].y - pts[5].y) / scale], t8: rel(pts[8]), t12: rel(pts[12]), t4: rel(pts[4]) }
        };
    }

    function create(cfg) {
        var S = {
            state: "nohands", hands: [], tracks: [], rest: null,
            stillSince: 0, lastStillTs: 0, lostSince: 0, t0: 0, stopCand: 0,
            armed: true, lastMoveTs: 0, absorbDouble: false, sig: 0, sigTurn: 0, sigFlick: 0, fps: 0, lastTs: 0
        };
        function set(s) { if (S.state === s) return; S.state = s; if (cfg.onState) cfg.onState(s); }

        // her ham eli, bir önceki karede en yakın olan izle eşle; ize ait filtreden geçir, ölç
        function track(raws, ts) {
            var used = {}, next = [], out = [];
            raws.forEach(function (pts) {
                var c = rawCenter(pts), sc = Math.max(0.02, Math.hypot(pts[0].x - pts[9].x, pts[0].y - pts[9].y));
                var best = -1, bd = Infinity;
                S.tracks.forEach(function (tr, i) {
                    if (used[i] || !tr.buf.length) return;
                    var l = tr.buf[tr.buf.length - 1], d = Math.hypot(l.c[0] - c[0], l.c[1] - c[1]) / sc;
                    if (d < bd) { bd = d; best = i; }
                });
                var tr;
                if (best >= 0 && bd < 3) { used[best] = 1; tr = S.tracks[best]; tr.buf = tr.buf.filter(function (x) { return ts - x.t < C.KEEP_MS; }); }
                else tr = { buf: [] };
                var h = measure(filterPts(tr, pts, ts), ts);
                tr.buf.push(h.smp);
                // el içi özelliklerin yavaş taban çizgisi: parmak vuruşu/bilek dönüşü bu tabandan sapma olarak ölçülür,
                // parmak geri dönünce sapma hemen düşer (ardışık hızlı hamleler ayrı sayılır)
                var a = 1 - Math.exp(-(tr.bT ? Math.max(1, ts - tr.bT) : 33) / C.BASE_MS);
                tr.bT = ts;
                if (!tr.base) tr.base = { wv: h.smp.wv.slice(), t8: h.smp.t8.slice(), t12: h.smp.t12.slice(), t4: h.smp.t4.slice() };
                h.dev = {};
                ["wv", "t8", "t12", "t4"].forEach(function (k) {
                    var b = tr.base[k], v = h.smp[k], dv = d2(v, b);
                    h.dev[k] = dv;
                    // sapma büyükken (hamle sürerken) taban neredeyse donar; kalıcı duruş değişiminde yavaşça yetişir
                    var thr = (k === "wv" ? C.TURN_AMT : C.FLICK_AMT) * C.REARM;
                    var ak = dv < thr ? a : a * 0.15;
                    b[0] += (v[0] - b[0]) * ak; b[1] += (v[1] - b[1]) * ak;
                });
                h.buf = tr.buf;
                next.push(tr); out.push(h);
            });
            S.tracks = next;
            return out;
        }

        function analyse(res, ts) {
            if (S.lastTs) S.fps = S.fps * 0.8 + (1000 / Math.max(1, ts - S.lastTs)) * 0.2;
            S.lastTs = ts;
            var list = track(res.landmarks || [], ts);
            S.sigTurn = 0; S.sigFlick = 0;
            list.forEach(function (h) {
                h.ex = excursion(h.buf, "c", C.WIN_MS) / h.scale;
                var turn = h.dev.wv;
                var flick = Math.max(h.dev.t8, h.dev.t12, h.dev.t4 * 0.8);
                // sabit: avuç yerinde VE parmaklar/bilek oynamıyor (küpü havada tutup parmakla çevirmek "sabit" değildir)
                h.inner = Math.max(turn / C.TURN_AMT, flick / C.FLICK_AMT);
                h.still = covered(h.buf, C.WIN_MS) && h.ex < C.STILL_R && h.inner < C.INNER_STILL;
                if (turn > S.sigTurn) S.sigTurn = turn;
                if (flick > S.sigFlick) S.sigFlick = flick;
            });
            S.hands = list;
        }

        function allStill() { return S.hands.length >= cfg.need() && S.hands.every(function (h) { return h.still; }); }
        function nearest(r) {
            var b = Infinity;
            S.hands.forEach(function (h) { var d = Math.hypot(h.cx - r.cx, h.cy - r.cy) / r.scale; if (d < b) b = d; });
            return b;
        }
        function lifted() { return !!S.rest && S.rest.some(function (r) { return nearest(r) > C.LIFT_R; }); }
        function atRest() { return !cfg.useRest() || !S.rest || S.rest.every(function (r) { return nearest(r) < C.REST_R; }); }

        function countMoves(ts) {
            var sens = cfg.sens();
            S.sig = Math.max(S.sigTurn / (C.TURN_AMT / sens), S.sigFlick / (C.FLICK_AMT / sens));
            var mi = cfg.moveInfo();
            if (!cfg.auto() || S.state !== "scrambling" || mi.idx >= mi.len) { S.armed = S.sig < C.REARM; return; }
            if (!S.armed) { if (S.sig < C.REARM) S.armed = true; return; }
            if (S.sig < 1 || ts - S.lastMoveTs < C.EV_GAP) return;
            S.armed = false;
            if (S.absorbDouble && ts - S.lastMoveTs < C.DOUBLE_WIN) { S.absorbDouble = false; S.lastMoveTs = ts; return; }
            S.lastMoveTs = ts;
            S.absorbDouble = !!mi.dbl;
            cfg.onMove();
        }

        function finish(at) {
            if (S.state !== "solving") return;
            var ms = Math.max(0, Math.round(at - S.t0));
            set("done");
            cfg.onFinish(ms);
        }

        function step(ts) {
            countMoves(ts);
            var still = allStill();
            if (still) S.lastStillTs = ts;
            var n = cfg.need();
            switch (S.state) {
                case "nohands": case "scrambling": case "orange":
                    if (S.hands.length < n) { S.stillSince = 0; set("nohands"); break; }
                    if (still) {
                        if (!S.stillSince) S.stillSince = ts;
                        var dt = ts - S.stillSince;
                        var mi = cfg.moveInfo(), greenMs = (cfg.auto() && mi.idx < mi.len) ? C.GREEN_EARLY_MS : C.GREEN_MS;
                        if (dt >= greenMs) {
                            S.rest = S.hands.slice().sort(function (a, b) { return a.cx - b.cx; }).slice(0, n).map(function (h) { return { cx: h.cx, cy: h.cy, scale: h.scale }; });
                            S.lostSince = 0;
                            set("green");
                        } else if (dt >= C.ORANGE_MS) set("orange");
                        else if (S.state === "nohands") set("scrambling");
                    } else { S.stillSince = 0; set("scrambling"); }
                    break;
                case "green":
                    if (S.hands.length < n) {
                        if (!S.lostSince) S.lostSince = ts;
                        if (ts - S.lostSince > C.LOST_MS) start(S.lastStillTs || S.lostSince);
                        break;
                    }
                    S.lostSince = 0;
                    if (lifted()) start(S.lastStillTs || ts);
                    break;
                case "solving":
                    if (ts - S.t0 < C.MIN_SOLVE_MS) break;
                    if (still && atRest()) {
                        if (!S.stopCand) S.stopCand = ts;
                        // eller pencere süresi kadar önce oturmuştu: bitişi oraya çek
                        if (ts - S.stopCand >= C.STOP_MS) finish(Math.max(S.t0 + 1, S.stopCand - C.WIN_MS));
                    } else S.stopCand = 0;
                    break;
                case "done":
                    if (S.hands.some(function (h) { return h.ex > C.WAKE_R; })) { S.stillSince = 0; set("scrambling"); }
                    break;
            }
        }
        function start(at) { S.t0 = Math.min(at, S.lastTs || at); S.stopCand = 0; set("solving"); }

        return {
            S: S, C: C,
            frame: function (res, ts) { analyse(res, ts); step(ts); },
            stop: function (ts) { finish(ts); },
            cancel: function () { S.stillSince = 0; set("scrambling"); },
            reset: function () { S.tracks = []; S.hands = []; S.rest = null; S.stillSince = 0; S.lastTs = 0; S.fps = 0; S.state = "nohands"; if (cfg.onState) cfg.onState("nohands"); },
            debug: function () {
                return "oynama " + S.hands.map(function (h) { return h.ex.toFixed(2); }).join(" / ") + " (sabit<" + C.STILL_R + ") · " + Math.round(S.fps) +
                    " fps · bilek " + S.sigTurn.toFixed(2) + " · parmak " + S.sigFlick.toFixed(2) + " · hamle sinyali " + S.sig.toFixed(2);
            }
        };
    }

    var api = { create: create, C: C };
    root.KTCore = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : this);
