/* Timer çekirdeği (DOM yok, test edilebilir): etkinlikler, karıştırma üreticileri, istatistikler,
   süre biçimleme / okuma. Rubik Academy için yazıldı; özellik seti ZKT Timer'dan esinlenmiştir. */
(function (root) {
    "use strict";

    function rnd(n) { return Math.floor(Math.random() * n); }
    function pick(a) { return a[rnd(a.length)]; }

    /* ---------- karıştırmalar ---------- */
    // NxN: aynı eksende art arda gelen hamleler birbirini iptal etmesin / sıkıştırılabilmesin diye
    // aynı yüz tekrar gelmez ve aynı eksende üç hamle üst üste olmaz.
    var AXIS = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
    function nxn(n, len) {
        var faces = n === 2 ? ["R", "U", "F"] : ["U", "D", "R", "L", "F", "B"];
        var sfx = ["", "'", "2"], out = [], last = null, prev = null;
        var maxW = Math.floor(n / 2); // en geniş katman
        while (out.length < len) {
            var f = pick(faces), w = 1;
            if (n >= 4) {
                w = 1 + rnd(maxW);
                // 4x4/5x5'te WCA tarzı geniş hamleler yalnız Rw/Uw/Fw (+ 5x5'te tümü); 6x6+ tüm yüzler
                if (n === 4 && w > 1 && "RUF".indexOf(f) < 0) w = 1;
            }
            var key = f + w;
            if (last && last.f === f && last.w === w) continue;
            if (last && prev && AXIS[f] === AXIS[last.f] && AXIS[f] === AXIS[prev.f]) continue;
            if (last && last.f === f) continue;
            var m = (w >= 3 ? w : "") + f + (w >= 2 ? "w" : "");
            out.push(m + pick(sfx));
            prev = last; last = { f: f, w: w, key: key };
        }
        return out.join(" ");
    }
    function pyraminx() {
        var faces = ["R", "L", "U", "B"], out = [], last = "";
        while (out.length < 10) { var f = pick(faces); if (f === last) continue; out.push(f + pick(["", "'"])); last = f; }
        ["r", "l", "u", "b"].forEach(function (t) { var k = rnd(3); if (k) out.push(t + (k === 2 ? "'" : "")); });
        return out.join(" ");
    }
    function skewb() {
        var faces = ["R", "L", "U", "B"], out = [], last = "";
        while (out.length < 9) { var f = pick(faces); if (f === last) continue; out.push(f + pick(["", "'"])); last = f; }
        return out.join(" ");
    }
    function megaminx() {
        var lines = [];
        for (var i = 0; i < 7; i++) {
            var l = [];
            for (var j = 0; j < 10; j++) l.push((j % 2 ? "D" : "R") + (rnd(2) ? "++" : "--"));
            l.push(rnd(2) ? "U" : "U'");
            lines.push(l.join(" "));
        }
        return lines.join("\n");
    }
    function clock() {
        function v() { var x = rnd(12) - 5; return (x < 0 ? -x + "-" : x + "+"); }
        var s = ["UR", "DR", "DL", "UL", "U", "R", "D", "L", "ALL"].map(function (p) { return p + v(); });
        s.push("y2");
        ["U", "R", "D", "L", "ALL"].forEach(function (p) { s.push(p + v()); });
        var pins = ["UR", "DR", "DL", "UL"].filter(function () { return rnd(2); });
        if (pins.length) s.push(pins.join(" "));
        return s.join(" ");
    }
    // BLD: karıştırma + rastgele yön (küp hangi yüzü üstte tutulacağını bilinmesin)
    function bld() {
        var s = nxn(3, 20), r = pick(["", "Rw", "Rw'", "Rw2", "Fw", "Fw'"]), u = pick(["", "Uw", "Uw'", "Uw2"]);
        return [s, r, u].filter(Boolean).join(" ");
    }

    var EVENTS = [
        { id: "333", name: "3x3", gen: function () { return nxn(3, 20); }, viz: 3, insp: true },
        { id: "222", name: "2x2", gen: function () { return nxn(2, 10); }, viz: 2, insp: true },
        { id: "444", name: "4x4", gen: function () { return nxn(4, 42); }, insp: true },
        { id: "555", name: "5x5", gen: function () { return nxn(5, 60); }, insp: true },
        { id: "666", name: "6x6", gen: function () { return nxn(6, 80); }, insp: true },
        { id: "777", name: "7x7", gen: function () { return nxn(7, 100); }, insp: true },
        { id: "333oh", name: "3x3 Tek El", gen: function () { return nxn(3, 20); }, viz: 3, insp: true },
        { id: "333bf", name: "3x3 Körleme", gen: bld, insp: false },
        { id: "pyram", name: "Pyraminx", gen: pyraminx, insp: true },
        { id: "skewb", name: "Skewb", gen: skewb, insp: true },
        { id: "minx", name: "Megaminx", gen: megaminx, insp: true, mega: true },
        { id: "clock", name: "Clock", gen: clock, insp: true }
    ];
    function eventById(id) { for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === id) return EVENTS[i]; return EVENTS[0]; }

    /* ---------- süre ---------- */
    // r: {t: ms (ham), pen: "" | "+2" | "dnf"}
    function val(r) { return !r ? null : r.pen === "dnf" ? Infinity : r.t + (r.pen === "+2" ? 2000 : 0); }

    function fmt(ms, dp) {
        if (ms == null || isNaN(ms)) return "-";
        if (ms === Infinity) return "DNF";
        dp = dp === 3 ? 3 : 2;
        var unit = dp === 3 ? 1 : 10, n = Math.floor(ms / unit + 1e-9);
        var frac = n % (dp === 3 ? 1000 : 100), s = Math.floor(n / (dp === 3 ? 1000 : 100));
        var fs = String(frac); while (fs.length < dp) fs = "0" + fs;
        if (s >= 3600) { var h = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60; return h + ":" + (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss + "." + fs; }
        if (s >= 60) { var m = Math.floor(s / 60); s %= 60; return m + ":" + (s < 10 ? "0" : "") + s + "." + fs; }
        return s + "." + fs;
    }
    function fmtSolve(r, dp) {
        if (!r) return "-";
        if (r.pen === "dnf") return "DNF";
        return fmt(val(r), dp) + (r.pen === "+2" ? "+" : "");
    }

    // Elle giriş: "1234" → 12.34, "12.34", "1:02.5", "1:02:03.4", "DNF", "12.34+" (+2)
    function parseTime(str) {
        var s = String(str || "").trim().replace(",", ".").toUpperCase();
        if (!s) return null;
        if (s === "DNF") return { t: 0, pen: "dnf" };
        var pen = "";
        if (/\+2?$/.test(s)) { pen = "+2"; s = s.replace(/\+2?$/, "").trim(); }
        var ms;
        if (/^\d+$/.test(s)) {
            // yalnız rakam: son iki hane salise, öncesi sn; 4+ hanede dakika (csTimer gibi)
            var d = s.replace(/^0+(?=\d)/, "");
            if (d.length <= 2) ms = parseInt(d, 10) * 10;
            else {
                var cs = parseInt(d.slice(-2), 10), rest = d.slice(0, -2), sec, min = 0;
                if (rest.length > 2) { min = parseInt(rest.slice(0, -2), 10); sec = parseInt(rest.slice(-2), 10); }
                else sec = parseInt(rest, 10);
                if (sec >= 60 && min) return null;
                ms = (min * 60 + sec) * 1000 + cs * 10;
            }
        } else if (/^(\d+:){0,2}\d+(\.\d+)?$/.test(s)) {
            var parts = s.split(":"), total = 0;
            for (var i = 0; i < parts.length; i++) total = total * 60 + parseFloat(parts[i]);
            ms = Math.round(total * 1000);
        } else return null;
        if (!(ms > 0) || ms > 24 * 3600 * 1000) return null;
        return { t: ms, pen: pen };
    }

    /* ---------- istatistikler ---------- */
    // aoN: WCA usulü; her iki uçtan ceil(%5) atılır. Atılandan fazla DNF → DNF.
    function aoN(vals, n) {
        if (vals.length < n) return null;
        var v = vals.slice(0, n).slice().sort(function (a, b) { return a - b; });
        var k = n <= 12 ? 1 : Math.ceil(n * 0.05);
        if (n < 5) k = 0;
        var mid = v.slice(k, n - k);
        if (mid.some(function (x) { return x === Infinity; })) return Infinity;
        return mid.reduce(function (a, b) { return a + b; }, 0) / mid.length;
    }
    function moN(vals, n) {
        if (vals.length < n) return null;
        var v = vals.slice(0, n);
        if (v.some(function (x) { return x === Infinity; })) return Infinity;
        return v.reduce(function (a, b) { return a + b; }, 0) / n;
    }
    // solves: en yeniden en eskiye. Dönen: her pencere için {cur, best}
    function stats(solves) {
        var vals = solves.map(val);
        var out = { count: solves.length, solved: 0, mean: null, best: null, worst: null, rows: [] };
        var ok = vals.filter(function (x) { return x !== Infinity; });
        out.solved = ok.length;
        if (ok.length) {
            out.mean = ok.reduce(function (a, b) { return a + b; }, 0) / ok.length;
            out.best = Math.min.apply(null, ok);
            out.worst = Math.max.apply(null, ok);
        }
        [["mo3", 3, moN], ["ao5", 5, aoN], ["ao12", 12, aoN], ["ao50", 50, aoN], ["ao100", 100, aoN]].forEach(function (w) {
            var n = w[1], f = w[2];
            if (vals.length < n) { out.rows.push({ name: w[0], n: n, cur: null, best: null }); return; }
            var cur = f(vals, n), best = Infinity;
            // en iyi pencere: kaydırarak (100 için 1000 çözümde de hızlı kalsın diye en çok 2000 pencere)
            var lim = Math.min(vals.length - n, 2000);
            for (var i = 0; i <= lim; i++) { var a = f(vals.slice(i, i + n), n); if (a < best) best = a; }
            out.rows.push({ name: w[0], n: n, cur: cur, best: best });
        });
        return out;
    }
    // i. çözümden başlayan aoN (liste sütunu için)
    function aoAt(vals, i, n) { return vals.length - i < n ? null : (n === 3 ? moN : aoN)(vals.slice(i, i + n), n); }

    /* ---------- WCA incelemesi ---------- */
    // incelemede geçen süreye göre ceza: <=15 sn yok, 15-17 sn +2, >17 sn DNF
    function inspPenalty(ms, limit) {
        limit = limit || 15000;
        if (ms <= limit) return "";
        if (ms <= limit + 2000) return "+2";
        return "dnf";
    }

    var api = { EVENTS: EVENTS, eventById: eventById, nxn: nxn, val: val, fmt: fmt, fmtSolve: fmtSolve, parseTime: parseTime, aoN: aoN, moN: moN, aoAt: aoAt, stats: stats, inspPenalty: inspPenalty };
    root.TimerCore = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : this);
