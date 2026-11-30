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
    // Belirli yüzlerle rastgele hamle (2-gen <R,U>, 3-gen <R,U,F>, <M,U> LSE ...)
    function gen(faces, len) {
        var sfx = ["", "'", "2"], out = [], last = "";
        while (out.length < len) { var f = pick(faces); if (f === last) continue; out.push(f + pick(sfx)); last = f; }
        return out.join(" ");
    }
    // BLD: karıştırma + rastgele yön (küp hangi yüzü üstte tutulacağını bilinmesin)
    function bld() {
        var s = nxn(3, 20), r = pick(["", "Rw", "Rw'", "Rw2", "Fw", "Fw'"]), u = pick(["", "Uw", "Uw'", "Uw2"]);
        return [s, r, u].filter(Boolean).join(" ");
    }

    // 3x3 alt türleri: rs = rastgele durum (worker'dan gelir), diğerleri burada üretilir
    var SUB333 = [
        { id: "rs", name: "WCA (rastgele durum)" },
        { id: "rm", name: "Rastgele hamle", gen: function () { return nxn(3, 25); } },
        { id: "ru", name: "2-gen <R,U>", gen: function () { return gen(["R", "U"], 25); } },
        { id: "ruf", name: "3-gen <R,U,F>", gen: function () { return gen(["R", "U", "F"], 25); } },
        { id: "rul", name: "3-gen <R,U,L>", gen: function () { return gen(["R", "U", "L"], 25); } },
        { id: "mu", name: "<M,U> (Roux LSE)", gen: function () { return gen(["M", "U"], 20); } }
    ];
    var EVENTS = [
        { id: "333", name: "3x3", gen: function () { return nxn(3, 20); }, viz: 3, insp: true, subs: SUB333, key: "3" },
        { id: "222", name: "2x2", gen: function () { return nxn(2, 10); }, viz: 2, insp: true, key: "2" },
        { id: "444", name: "4x4", gen: function () { return nxn(4, 42); }, insp: true, key: "4" },
        { id: "555", name: "5x5", gen: function () { return nxn(5, 60); }, insp: true, key: "5" },
        { id: "666", name: "6x6", gen: function () { return nxn(6, 80); }, insp: true, key: "6" },
        { id: "777", name: "7x7", gen: function () { return nxn(7, 100); }, insp: true, key: "7" },
        { id: "333oh", name: "3x3 Tek El", gen: function () { return nxn(3, 20); }, viz: 3, insp: true, subs: SUB333 },
        { id: "333bf", name: "3x3 Körleme", gen: bld, insp: false, bld: true },
        { id: "pyram", name: "Pyraminx", gen: pyraminx, insp: true, key: "p" },
        { id: "skewb", name: "Skewb", gen: skewb, insp: true, key: "s" },
        { id: "minx", name: "Megaminx", gen: megaminx, insp: true, mega: true, key: "m" },
        { id: "clock", name: "Clock", gen: clock, insp: true, key: "c" },
        { id: "other", name: "Diğer (karıştırmasız)", gen: function () { return ""; }, insp: true, key: "o" }
    ];
    // özel küp türleri: {id, name, base: etkinlik id ya da "none"}
    var CUSTOM = [];
    function setCustom(list) { CUSTOM = (list || []).map(function (c) { var b = c.base === "none" ? null : eventById(c.base, true); return { id: c.id, name: c.name, custom: true, base: c.base, gen: b ? b.gen : function () { return ""; }, viz: b && b.viz, insp: true, subs: b && b.subs }; }); }
    function allEvents() { return EVENTS.concat(CUSTOM); }
    function eventById(id, builtinOnly) {
        var l = builtinOnly ? EVENTS : allEvents();
        for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
        return EVENTS[0];
    }

    /* ---------- renk nötr: karıştırmanın sonuna rastgele küp çevirmesi ---------- */
    function colorNeutral(scr, mode) {
        if (!scr || mode === "none" || !mode) return scr;
        var rot = mode === "dual" ? pick(["", "z2"]) : pick(["", "z2", "z", "z'", "x", "x'"]);
        return rot ? scr + " " + rot : scr;
    }

    /* ---------- kısa cross ipucu ----------
       CrossSolver D yüzündeki artıyı çözer. Diğer renkler için karıştırma döndürülmüş eksene çevrilir.
       WCA tutuşu (beyaz üst, yeşil ön): U beyaz, D sarı, F yeşil, B mavi, R kırmızı, L turuncu. */
    var ROT = {
        D: { name: "sarı", map: null },
        U: { name: "beyaz", map: { U: "D", D: "U", F: "B", B: "F", R: "R", L: "L" } },
        F: { name: "yeşil", map: { F: "D", D: "B", B: "U", U: "F", R: "R", L: "L" } },
        B: { name: "mavi", map: { B: "D", D: "F", F: "U", U: "B", R: "R", L: "L" } },
        R: { name: "kırmızı", map: { R: "D", D: "L", L: "U", U: "R", F: "F", B: "B" } },
        L: { name: "turuncu", map: { L: "D", D: "R", R: "U", U: "L", F: "F", B: "B" } }
    };
    function crossLengths(scr, CS) {
        if (!CS || !scr) return null;
        var moves = scr.trim().split(/\s+/);
        if (moves.some(function (m) { return !/^[URFDLB]['2]?$/.test(m); })) return null; // geniş hamle / döndürme varsa hesaplama
        var out = {};
        Object.keys(ROT).forEach(function (f) {
            var mp = ROT[f].map, alg = mp ? moves.map(function (m) { return mp[m[0]] + m.slice(1); }).join(" ") : moves.join(" ");
            try { out[f] = CS.distance(alg); } catch (e) {}
        });
        return out;
    }

    /* ---------- csTimer yedeği ---------- */
    var CST = { "333": "333", "333ni": "333bf", "333oh": "333oh", "222so": "222", "222": "222", "444wca": "444", "444": "444", "555wca": "555", "555": "555", "666wca": "666", "666si": "666", "777wca": "777", "777si": "777", "pyrso": "pyram", "pyrm": "pyram", "skbso": "skewb", "skb": "skewb", "mgmp": "minx", "minx": "minx", "clkwca": "clock", "clk": "clock" };
    function fromCsTimer(j) {
        var meta = {};
        try { meta = JSON.parse((j.properties && j.properties.sessionData) || "{}"); } catch (e) {}
        var out = [];
        Object.keys(j).forEach(function (k) {
            var m = /^session(\d+)$/.exec(k); if (!m || !Array.isArray(j[k]) || !j[k].length) return;
            var md = meta[m[1]] || {}, st = (md.opt && md.opt.scrType) || "333";
            out.push({
                name: String(md.name || ("csTimer " + m[1])), ev: CST[st] || "333",
                solves: j[k].filter(function (r) { return Array.isArray(r) && Array.isArray(r[0]); }).map(function (r) {
                    var pen = r[0][0], t = r[0][1];
                    return { t: Math.max(0, t | 0), pen: pen === -1 ? "dnf" : pen > 0 ? "+2" : "", scr: String(r[1] || ""), c: r[2] ? String(r[2]).slice(0, 300) : undefined, d: (r[3] || 0) * 1000 };
                }).reverse() // csTimer eskiden yeniye; burada yeni başta
            });
        });
        return out;
    }

    /* ---------- günlere göre ---------- */
    function dayKey(ms) { var d = new Date(ms); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
    function streaks(dates) { // dates: ms dizisi
        var set = {}; dates.forEach(function (d) { if (d) set[dayKey(d)] = 1; });
        var cur = 0, best = 0, run = 0, today = new Date(); today.setHours(12, 0, 0, 0);
        // en uzun seri
        var keys = Object.keys(set).map(function (k) { var p = k.split("-"); return new Date(+p[0], p[1] - 1, +p[2], 12).getTime(); }).sort(function (a, b) { return a - b; });
        for (var i = 0; i < keys.length; i++) { run = i && Math.round((keys[i] - keys[i - 1]) / 864e5) === 1 ? run + 1 : 1; if (run > best) best = run; }
        // bugünkü seri (bugün yoksa dünden geriye)
        var d = today.getTime(); if (!set[dayKey(d)]) d -= 864e5;
        while (set[dayKey(d)]) { cur++; d -= 864e5; }
        return { cur: cur, best: best, days: Object.keys(set).length };
    }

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
    // wins: pencere boyları (3 = mo3, diğerleri aoN). Varsayılan [3, 5, 12, 50, 100]
    function winName(n) { return (n === 3 ? "mo" : "ao") + n; }
    function stats(solves, wins) {
        wins = wins || [3, 5, 12, 50, 100];
        var vals = solves.map(val);
        var out = { count: solves.length, solved: 0, mean: null, best: null, worst: null, rows: [], total: 0 };
        var ok = vals.filter(function (x) { return x !== Infinity; });
        out.solved = ok.length;
        solves.forEach(function (r) { out.total += r.t || 0; });
        if (ok.length) {
            out.mean = ok.reduce(function (a, b) { return a + b; }, 0) / ok.length;
            out.best = Math.min.apply(null, ok);
            out.worst = Math.max.apply(null, ok);
        }
        wins.forEach(function (n) {
            var f = n === 3 ? moN : aoN;
            if (vals.length < n) { out.rows.push({ name: winName(n), n: n, cur: null, best: null }); return; }
            var cur = f(vals, n), best = Infinity;
            var lim = Math.min(vals.length - n, n >= 500 ? 300 : 2000);
            for (var i = 0; i <= lim; i++) { var a = f(vals.slice(i, i + n), n); if (a < best) best = a; }
            out.rows.push({ name: winName(n), n: n, cur: cur, best: best });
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

    // ortalama ayrıntısı: hangi süreler atıldı (parantez içinde gösterilir)
    function avgDetail(list, n) {
        var part = list.slice(0, n), vals = part.map(val);
        var k = n < 5 ? 0 : n <= 12 ? 1 : Math.ceil(n * 0.05);
        var order = vals.map(function (v, i) { return [v, i]; }).sort(function (a, b) { return a[0] - b[0]; });
        var drop = {}; order.slice(0, k).concat(order.slice(n - k)).forEach(function (x) { drop[x[1]] = 1; });
        return { avg: n === 3 ? moN(vals, n) : aoN(vals, n), items: part.map(function (r, i) { return { r: r, dropped: !!drop[i] }; }) };
    }

    var api = { winName: winName, SUB333: SUB333, allEvents: allEvents, setCustom: setCustom, colorNeutral: colorNeutral, crossLengths: crossLengths, ROT: ROT, fromCsTimer: fromCsTimer, dayKey: dayKey, streaks: streaks, avgDetail: avgDetail, EVENTS: EVENTS, eventById: eventById, nxn: nxn, val: val, fmt: fmt, fmtSolve: fmtSolve, parseTime: parseTime, aoN: aoN, moN: moN, aoAt: aoAt, stats: stats, inspPenalty: inspPenalty };
    root.TimerCore = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : this);
