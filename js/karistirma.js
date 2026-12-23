/* =========================================================
   Karıştırma servisi: WCA resmi karıştırmaları (cubing.js, TNoodle'ın JavaScript karşılığı) bir worker'da üretir.
   Her kategori rastgele durum (random-state); 5x5/6x6/7x7/Megaminx WCA'da olduğu gibi rastgele hamle.
     Karistirma.ok(ev)            -> bu kategori destekleniyor mu (worker açılamazsa false olur)
     Karistirma.get(ev, seed)     -> Promise<string>; seed verilirse her cihazda aynı sonuç (oda, haftalık)
     Karistirma.peek(ev, seed)    -> önceden üretilmişse string, değilse undefined (eşzamanlı çizim için)
     Karistirma.next(ev)          -> Promise<string>; tohumsuz, önceden hazırlanmış kuyruktan (timer, yarışma)
     Karistirma.warm(ev)          -> kuyruğu arka planda doldurmaya başla
   Worker hiç açılamazsa (çok eski tarayıcı) ya da hata verirse Promise reddedilir: çağıran eski üreticiye düşer.
   Worker kaynağı: tools/karistirma/worker-entry.js
========================================================= */
(function () {
    "use strict";
    var URL_W = "/js/vendor/cubing-scramble/worker.js?v=20261210";
    var EVS = { "222": 1, "333": 1, "333oh": 1, "333bf": 1, "444": 1, "555": 1, "666": 1, "777": 1, pyram: 1, skewb: 1, minx: 1, clock: 1, sq1: 1, fto: 1 };
    var w = null, dead = false, seq = 0, wait = {}, cache = {}, inflight = {}, queues = {}, filling = {};
    var QN = 3; // tohumsuz kuyrukta hazır bekleyen karıştırma sayısı

    function fail(msg) {
        dead = true;
        try { if (w) w.terminate(); } catch (e) {}
        w = null;
        Object.keys(wait).forEach(function (k) { wait[k].reject(new Error(msg)); });
        wait = {};
    }
    function worker() {
        if (w || dead) return w;
        try { w = new Worker(URL_W, { type: "module" }); }
        catch (e) { fail("worker açılamadı"); return null; }
        w.onmessage = function (m) {
            var d = m.data || {}, p = wait[d.id];
            if (!p) return;
            delete wait[d.id];
            if (d.ok && d.scr) p.resolve(d.scr); else p.reject(new Error(d.msg || "karıştırma üretilemedi"));
        };
        // Modül worker desteklemeyen tarayıcıda dosya klasik betik gibi yüklenir ve "import" hatası verir
        w.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); fail("worker hatası"); };
        return w;
    }
    function call(ev, seed) {
        return new Promise(function (resolve, reject) {
            var x = worker();
            if (!x) { reject(new Error("worker yok")); return; }
            var id = ++seq;
            wait[id] = { resolve: resolve, reject: reject };
            x.postMessage({ id: id, ev: ev, seed: seed == null ? null : String(seed) });
        });
    }
    function ok(ev) { return !dead && !!EVS[ev] && typeof Worker !== "undefined"; }
    function key(ev, seed) { return ev + "|" + seed; }
    function get(ev, seed) {
        if (!ok(ev)) return Promise.reject(new Error("desteklenmiyor"));
        if (seed == null) return next(ev);
        var k = key(ev, seed);
        if (cache[k]) return Promise.resolve(cache[k]);
        if (!inflight[k]) {
            inflight[k] = call(ev, seed).then(function (s) { cache[k] = s; delete inflight[k]; return s; }, function (e) { delete inflight[k]; throw e; });
        }
        return inflight[k];
    }
    function peek(ev, seed) { return cache[key(ev, seed)]; }
    function warm(ev) {
        if (!ok(ev) || filling[ev]) return;
        var q = queues[ev] = queues[ev] || [];
        if (q.length >= QN) return;
        filling[ev] = true;
        call(ev, null).then(function (s) { filling[ev] = false; q.push(s); warm(ev); }, function () { filling[ev] = false; });
    }
    function next(ev) {
        if (!ok(ev)) return Promise.reject(new Error("desteklenmiyor"));
        var q = queues[ev] = queues[ev] || [];
        var p = q.length ? Promise.resolve(q.shift()) : call(ev, null);
        p.then(function () { warm(ev); }, function () {});
        return p;
    }
    window.Karistirma = { ok: ok, get: get, peek: peek, next: next, warm: warm };
})();
