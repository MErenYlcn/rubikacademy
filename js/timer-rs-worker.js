/* Timer: WCA tarzı rastgele durum 3x3 karıştırması (Kociemba iki aşamalı çözücü, cubejs).
   Çözücü tablolarını kurmak ~1-2 sn sürdüğü için sayfayı dondurmasın diye worker'da çalışır. */
importScripts("/js/vendor/cubejs/cube.js?v=20270141", "/js/vendor/cubejs/solve.js?v=20270141");
var ready = false;
self.onmessage = function (e) {
    try {
        if (!ready) { self.Cube.initSolver(); ready = true; }
        var n = (e.data && e.data.n) || 1, out = [];
        for (var i = 0; i < n; i++) out.push(self.Cube.scramble());
        self.postMessage({ ok: true, scr: out });
    } catch (err) { self.postMessage({ ok: false, msg: String(err && err.message || err) }); }
};
