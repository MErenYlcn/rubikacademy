/* ============================================================
   SQUARE-1 CSP (CubeShape Parity) İZLEYİCİ — çekirdek
   Durum: 24 yuva x 3 harf (sq1Svg.js biçimi). 0-11 üst, 12-23 alt katman.
     [tür, yüz rengi, yan renk]  tür: c = köşe (ilk yarı), d = köşe (ikinci yarı), e = kenar
   Hamle kuralları sitedeki square1.json algoritmalarıyla (77 çözüm + 169 cubeshape) doğrulandı:
     (a,b): üst katman a yuva, alt katman b yuva kayar (yeni[k+a] = eski[k])
     /    : üst yuvalar 6-11 ile alt yuvalar 0-5 yer değiştirir
   ============================================================ */
(function (root) {
    "use strict";

    var SOLVED = "cYRdYBeYBcYBdYOeYOcYOdYGeYGcYGdYReYReWRcWRdWGeWGcWGdWOeWOcWOdWBeWBcWBdWR";
    var SQ_TOP = "cdecdecdecde", SQ_BOT = "ecdecdecdecd";

    function slots(p) { var a = []; for (var i = 0; i < 24; i++) a.push(p.substr(i * 3, 3)); return a; }
    function solved() { return slots(SOLVED); }
    function kinds(st, from) { var s = ""; for (var i = 0; i < 12; i++) s += st[from + i][0]; return s; }
    function mod(n, m) { return ((n % m) + m) % m; }

    /* "(1,-1) / (0,-3) / ..." -> [{a,b} | "/"]. "1,-1/0,3" ve "/ (3,0)" biçimleri de kabul edilir. */
    function parse(str) {
        var out = [], re = /\(?\s*(-?\d+)\s*,\s*(-?\d+)\s*\)?|\/|(\S)/g, m;
        /* kopyala-yapıştırdan gelen ` ' " [ ] { } ; . | gibi süsleri ve sıfır genişlikli boşlukları yok say */
        str = String(str || "").replace(/[−–—‒﹣－]/g, "-").replace(/[／⁄∕]/g, "/").replace(/[，、]/g, ",")
            .replace(/[（]/g, "(").replace(/[）]/g, ")")
            .replace(/[`´'‘’"“”\[\]{};.|\u00a0\u200b-\u200d\ufeff]/g, " ");
        while ((m = re.exec(str))) {
            if (m[3] !== undefined) throw { bad: m[3], at: m.index };
            if (m[0] === "/") out.push("/");
            else out.push({ a: parseInt(m[1], 10), b: parseInt(m[2], 10) });
        }
        return out;
    }

    function turn(st, a, b) {
        var x = mod(a, 12), y = mod(b, 12), n = st.slice();
        for (var k = 0; k < 12; k++) { n[(k + x) % 12] = st[k]; n[12 + (k + y) % 12] = st[12 + k]; }
        return n;
    }
    function canSlice(st) { return st[0][0] !== "d" && st[6][0] !== "d" && st[12][0] !== "d" && st[18][0] !== "d"; }
    function slice(st) {
        var n = st.slice();
        for (var i = 0; i < 6; i++) { n[6 + i] = st[12 + i]; n[12 + i] = st[6 + i]; }
        return n;
    }
    /* Hamleleri uygula; kesilemeyen bir / olursa {error, index} döner */
    function apply(st, moves) {
        for (var i = 0; i < moves.length; i++) {
            var mv = moves[i];
            if (mv === "/") {
                if (!canSlice(st)) return { error: "slice", index: i, state: st };
                st = slice(st);
            } else st = turn(st, mv.a, mv.b);
        }
        return { state: st };
    }

    /* ---------- Okuma sırası ve parite ---------- */
    function inversions(seq, ref) {
        var n = 0;
        for (var i = 0; i < seq.length; i++)
            for (var j = i + 1; j < seq.length; j++)
                if (ref.indexOf(seq[i]) > ref.indexOf(seq[j])) n++;
        return n;
    }
    /* Katmanı "sayma noktası"ndan başlayarak yuva sırasıyla oku; her parça başladığı yuvada sayılır */
    function readLayer(st, from, start) {
        var list = [];
        for (var i = 0; i < 12; i++) {
            var k = (start + i) % 12, s = st[from + k];
            if (s[0] === "d") continue;
            var w = s[0] === "c" ? 2 : 1;
            list.push({ kind: s[0] === "c" ? "c" : "e", face: s[1], side: s[2], id: s[1] + s[2], slot: k, layer: from ? "b" : "t", width: w });
        }
        return list;
    }

    var REF = {
        cY: ["YR", "YB", "YO", "YG"], cW: ["WR", "WG", "WO", "WB"],
        eY: ["YB", "YO", "YG", "YR"], eW: ["WR", "WG", "WO", "WB"]
    };

    /* CSP izi: 6 bileşen. Toplam = köşe permütasyon paritesi + kenar permütasyon paritesi
       (okuma sırasına göre). Aynı şekil + aynı sayma noktası için iz ile sonuç paritesi
       arasındaki ilişki sabittir; CSP'de her şekil için çift/tek algoritması bu yüzden ezberlenir. */
    function trace(st, startTop, startBot) {
        var read = readLayer(st, 0, mod(startTop || 0, 12)).concat(readLayer(st, 12, mod(startBot || 0, 12)));
        function comp(kind) {
            var pcs = read.filter(function (p) { return p.kind === kind; });
            var faces = pcs.map(function (p) { return p.face; });
            var bw = 0, whiteSeen = 0;
            faces.forEach(function (f) { if (f === "W") whiteSeen++; else bw += whiteSeen; });
            var top = pcs.filter(function (p) { return p.face === "Y"; });
            var bot = pcs.filter(function (p) { return p.face === "W"; });
            var topIds = top.map(function (p) { return p.id; }), botIds = bot.map(function (p) { return p.id; });
            return {
                mix: { pieces: pcs, count: bw, odd: bw % 2 === 1 },
                top: { pieces: top, count: inversions(topIds, REF[kind + "Y"]), get odd() { return this.count % 2 === 1; } },
                bot: { pieces: bot, count: inversions(botIds, REF[kind + "W"]), get odd() { return this.count % 2 === 1; } }
            };
        }
        var c = comp("c"), e = comp("e");
        var parts = [
            { key: "cmix", part: c.mix }, { key: "emix", part: e.mix },
            { key: "ctop", part: c.top }, { key: "cbot", part: c.bot },
            { key: "etop", part: e.top }, { key: "ebot", part: e.bot }
        ];
        var odds = parts.filter(function (p) { return p.part.odd; }).length;
        return { parts: parts, odds: odds, odd: odds % 2 === 1, read: read };
    }

    /* ---------- Küp şekli ve gerçek parite ---------- */
    function rotations(k, target) { var r = []; for (var i = 0; i < 12; i++) if (k.slice(12 - i) + k.slice(0, 12 - i) === target) r.push(i); return r; }
    function isCube(st) { return rotations(kinds(st, 0), SQ_TOP).length > 0 && rotations(kinds(st, 12), SQ_BOT).length > 0; }
    /* Küp şeklindeki durumun paritesi (orta katman hariç): katmanları çözülmüş hizaya getir,
       16 parçanın permütasyon paritesine bak. 90°'lik farklar çift olduğu için hizalama seçimi önemsiz. */
    function cubeParity(st) {
        var rt = rotations(kinds(st, 0), SQ_TOP), rb = rotations(kinds(st, 12), SQ_BOT);
        if (!rt.length || !rb.length) return null;
        var al = turn(st, rt[0], rb[0]), sol = solved();
        function ids(s, kind) { return s.filter(function (x) { return x[0] === kind; }).map(function (x) { return x.slice(1); }); }
        var inv = inversions(ids(al, "c"), ids(sol, "c")) + inversions(ids(al, "e"), ids(sol, "e"));
        return inv % 2;
    }

    /* ---------- Paritesiz en kısa cubeshape (BFS, slice sayısına göre) ---------- */
    function readParity(st) {
        var sol = solved(), ref = sol.filter(function (x) { return x[0] !== "d"; }).map(function (x) { return x[0] + x.slice(1); });
        var cur = st.filter(function (x) { return x[0] !== "d"; }).map(function (x) { return x[0] + x.slice(1); });
        return inversions(cur, ref) % 2;
    }
    function canonRot(k) { var best = null, r = 0; for (var i = 0; i < 12; i++) { var s = k.slice(i) + k.slice(0, i); if (best === null || s < best) { best = s; r = i; } } return { s: best, r: r }; }
    function nodeKey(st) {
        var t = canonRot(kinds(st, 0)), b = canonRot(kinds(st, 12));
        var c = turn(st, -t.r, -b.r);
        return t.s + b.s + readParity(c);
    }
    function signed(n) { n = mod(n, 12); return n > 6 ? n - 12 : n; }
    /* want: 0 = paritesiz, 1 = pariteli, null = farketmez. En fazla maxSlices slice. */
    function shortestCubeshape(st, want, maxSlices) {
        maxSlices = maxSlices || 9;
        function done(s) { if (!isCube(s)) return false; return want === null || want === undefined || cubeParity(s) === want; }
        if (done(st)) return [];
        var seen = {}, frontier = [{ st: st, path: [] }];
        seen[nodeKey(st)] = 1;
        for (var depth = 0; depth < maxSlices; depth++) {
            var next = [];
            for (var f = 0; f < frontier.length; f++) {
                var node = frontier[f];
                for (var u = 0; u < 12; u++) for (var d = 0; d < 12; d++) {
                    var t = turn(node.st, u, d);
                    if (!canSlice(t)) continue;
                    var s = slice(t), key = nodeKey(s);
                    if (seen[key]) continue;
                    seen[key] = 1;
                    var path = node.path.concat([{ a: signed(u), b: signed(d) }, "/"]);
                    if (done(s)) return path;
                    next.push({ st: s, path: path });
                }
            }
            frontier = next;
        }
        return null;
    }

    function format(moves) {
        var out = [];
        moves.forEach(function (m) {
            if (m === "/") out.push("/");
            else if (m.a || m.b) out.push("(" + m.a + "," + m.b + ")");
        });
        return out.join(" ").replace(/\) \(/g, ") / (");
    }
    /* (u,d) ön çevirmesini algoritmanın başındaki çevirmeyle birleştir */
    function prepend(a, b, moves) {
        moves = moves.slice();
        if (moves.length && moves[0] !== "/") moves[0] = { a: signed(moves[0].a + a), b: signed(moves[0].b + b) };
        else moves.unshift({ a: signed(a), b: signed(b) });
        return moves;
    }

    /* ---------- Sitedeki cubeshape algoritmasıyla eşleştir ---------- */
    /* shapeSet: square1.json "shape" seti. Her (u,d) hizası için: algoritma uygulanınca parite var mı? */
    function matchSiteAlgs(st, shapeSet) {
        var res = [], kt = kinds(st, 0) + kinds(st, 12);
        shapeSet.groups.forEach(function (g) {
            g.cases.forEach(function (c) {
                var want = ""; for (var i = 0; i < 24; i++) want += c.p[i * 3];
                for (var u = 0; u < 12; u++) for (var d = 0; d < 12; d++) {
                    var t = turn(st, u, d);
                    if (kinds(t, 0) + kinds(t, 12) !== want) continue;
                    var moves = parse(c.alg), r = apply(t, moves);
                    if (r.error || !isCube(r.state)) continue;
                    res.push({ name: c.name, alg: c.alg, u: signed(u), d: signed(d), full: prepend(u, d, moves), parity: cubeParity(r.state) });
                }
            });
        });
        // önce az ön çevirme
        res.sort(function (x, y) { return (Math.abs(x.u) + Math.abs(x.d)) - (Math.abs(y.u) + Math.abs(y.d)); });
        return res;
    }


    /* ---------- CPP: cubeshape -> CO -> EO (sitedeki algoritmalarla), sonra CP adımında parite ---------- */
    var PHASE_KEY = {
        co: function (x) { return x[0] === "e" ? "e" : x.slice(0, 2); },
        eo: function (x) { return x[0] === "e" ? x.slice(0, 2) : x[0]; },
        cp: function (x) { return x[0] === "e" ? "e" : x; }
    };
    function phaseKey(st, id) { return st.map(PHASE_KEY[id]).join("|"); }
    function phaseDone(st, id) {
        var goal = phaseKey(solved(), id);
        for (var u = 0; u < 12; u++) for (var d = 0; d < 12; d++) if (phaseKey(turn(st, u, d), id) === goal) return true;
        return false;
    }
    /* set: square1.json içindeki co / eo / cp seti. Döner: {state, name, alg, full} | {skip} | null */
    function solvePhase(st, set, id) {
        if (phaseDone(st, id)) return { state: st, skip: true, full: [] };
        for (var g = 0; g < set.groups.length; g++) {
            var cases = set.groups[g].cases;
            for (var c = 0; c < cases.length; c++) {
                var cs = cases[c], want = id === "cp" ? null : phaseKey(slots(cs.p), id), moves = parse(cs.alg);
                for (var u = 0; u < 12; u++) for (var d = 0; d < 12; d++) {
                    var t = turn(st, u, d);
                    if (want && phaseKey(t, id) !== want) continue;
                    var r = apply(t, moves);
                    if (!r.error && isCube(r.state) && phaseDone(r.state, id))
                        return { state: r.state, name: cs.name, alg: cs.alg, full: prepend(u, d, moves) };
                }
            }
        }
        return null;
    }
    /* Küp şeklindeki durumu çözülmüş hizaya getir (CPP izi bu hizada, sayma noktası 0'dan okunur) */
    function align(st) {
        var rt = rotations(kinds(st, 0), SQ_TOP), rb = rotations(kinds(st, 12), SQ_BOT);
        return rt.length && rb.length ? turn(st, rt[0], rb[0]) : null;
    }

    function randomScramble(n) {
        var st = solved(), moves = [];
        n = n || 12;
        for (var i = 0; i < n; i++) {
            var opts = [];
            for (var u = -5; u <= 6; u++) for (var d = -5; d <= 6; d++) {
                if (i > 0 && u === 0 && d === 0) continue;
                if (canSlice(turn(st, u, d))) opts.push([u, d]);
            }
            var pick = opts[Math.floor(Math.random() * opts.length)];
            st = slice(turn(st, pick[0], pick[1]));
            moves.push({ a: pick[0], b: pick[1] }, "/");
        }
        return format(moves);
    }

    var api = {
        SOLVED: SOLVED, slots: slots, solved: solved, parse: parse, apply: apply, turn: turn, slice: slice,
        canSlice: canSlice, trace: trace, isCube: isCube, cubeParity: cubeParity, shortestCubeshape: shortestCubeshape,
        matchSiteAlgs: matchSiteAlgs, solvePhase: solvePhase, align: align, prepend: prepend, format: format, randomScramble: randomScramble, kinds: kinds, signed: signed
    };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.CSP = api;
})(this);
