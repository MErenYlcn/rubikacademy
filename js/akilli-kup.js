/* =========================================================
   AKILLI KÜP (akilli-kup.js) — Bluetooth özellikleri
   - Bağlantı: smartcube-bluetooth (GAN vb.), "Bağlan"a basınca yüklenir
   - Çözüm analizi: karıştırma takibi, ilk hamlede süre, CFOP aşamaları
     (Cross, F2L 1-4, OLL, PLL) süre / hamle / TPS, öneri, geçmiş
     (1 sn'de bir yoklama). Yalnızca akıllı küple.
   Küp modeli: cubejs (Cube) — küpün kendi çerçevesi (beyaz üst, yeşil önde).
========================================================= */
(function () {
    var DNF = 99999999;
    var LIB_URL = "/js/vendor/smartcube-bluetooth.min.js?v=20270141";
    var MAC_KEY = "trainer-bt-mac-v1", HIST_KEY = "smart-solves-v1";
    var FACES = "URFDLB";
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function fmt(ms) { if (ms == null || isNaN(ms)) return "-"; if (ms >= 99999999) return "DNF"; var s = ms / 1000; if (s < 60) return s.toFixed(2); var m = Math.floor(s / 60); return m + ":" + (s - m * 60).toFixed(2).padStart(5, "0"); }
    function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

    /* ---------- küp modeli ve aşama tespiti ---------- */
    // cubejs sırası — kenarlar: UR UF UL UB DR DF DL DB FR FL BL BR · köşeler: URF UFL ULB UBR DFR DLF DBL DRB
    var EDGE_F = ["UR", "UF", "UL", "UB", "DR", "DF", "DL", "DB", "FR", "FL", "BL", "BR"];
    var CORN_F = ["URF", "UFL", "ULB", "UBR", "DFR", "DLF", "DBL", "DRB"];
    var OPP = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };
    var FACE_INFO = {};
    FACES.split("").forEach(function (X) {
        var cross = [], slots = [];
        EDGE_F.forEach(function (e, i) {
            if (e.indexOf(X) >= 0) cross.push(i);
            else if (e.indexOf(OPP[X]) < 0) {
                var c = -1;
                CORN_F.forEach(function (k, j) { if (k.indexOf(X) >= 0 && k.indexOf(e[0]) >= 0 && k.indexOf(e[1]) >= 0) c = j; });
                slots.push([i, c]);
            }
        });
        FACE_INFO[X] = { cross: cross, slots: slots };
    });
    function edgeOk(c, i) { return c.ep[i] === i && c.eo[i] === 0; }
    function cornOk(c, j) { return c.cp[j] === j && c.co[j] === 0; }
    function crossOk(c, X) { return FACE_INFO[X].cross.every(function (i) { return edgeOk(c, i); }); }
    function pairsOk(c, X) { return FACE_INFO[X].slots.filter(function (s) { return edgeOk(c, s[0]) && cornOk(c, s[1]); }).length; }
    function faceUniform(c, Y) { var s = c.asString(), k = FACES.indexOf(Y) * 9, ch = s[k + 4]; for (var i = 0; i < 9; i++) if (s[k + i] !== ch) return false; return true; }
    function solved(c) { return c.asString() === SOLVED_STR; }
    var SOLVED_STR = null;

    // 2x2: R U F ile rastgele 10 hamle (aynı yüz art arda gelmez)
    function genScramble222() {
        var sfx = ["", "'", "2"], out = [], last = -1, n = 10;
        while (out.length < n) { var f = Math.floor(Math.random() * 3); if (f === last) continue; out.push("RUF"[f] + sfx[Math.floor(Math.random() * 3)]); last = f; }
        return out.join(" ");
    }
    // 4x4: WCA tarzı 40 hamle (dış katman + Rw/Uw/Fw), aynı yüz art arda gelmez
    function genScramble444() {
        var sfx = ["", "'", "2"], faces = ["U", "D", "R", "L", "F", "B"], out = [], last = -1, prev = -1;
        while (out.length < 40) {
            var f = Math.floor(Math.random() * 6);
            if (f === last || (f % 3 === last % 3 && f % 3 === prev % 3)) continue;
            var w = "RUF".indexOf(faces[f]) >= 0 && Math.random() < 0.4 ? "w" : "";
            out.push(faces[f] + w + sfx[Math.floor(Math.random() * 3)]); prev = last; last = f;
        }
        return out.join(" ");
    }
    function genScramble() {
        var sfx = ["", "'", "2"], out = [], last = -1, prev = -1;
        while (out.length < 20) {
            var f = Math.floor(Math.random() * 6);
            if (f === last || (f % 3 === last % 3 && f % 3 === prev % 3)) continue;
            out.push(FACES[f] + sfx[Math.floor(Math.random() * 3)]); prev = last; last = f;
        }
        return out.join(" ");
    }
    // WCA resmi karıştırması (rastgele durum, js/karistirma.js); worker yoksa / 15 sn'de gelmezse eski üretici
    function officialScr(ev) {
        if (ev === "333oh") ev = "333";
        var fb = function () { return ev === "222" ? genScramble222() : ev === "444" ? genScramble444() : genScramble(); };
        if (!(window.Karistirma && Karistirma.ok(ev))) return Promise.resolve(fb());
        return Promise.race([Karistirma.next(ev), new Promise(function (r) { setTimeout(r, 15000); })]).then(function (x) { return x || fb(); }, fb);
    }
    // antrenman sekmesi: yeni karıştırma (istekler üst üste gelirse yalnız sonuncusu uygulanır)
    var scrReq = 0;
    function newScramble(keep) {
        var my = ++scrReq;
        officialScr("333").then(function (x) { if (my === scrReq) setScramble(x, keep); });
    }
    function inv(m) { return m[1] === "2" ? m : (m[1] === "'" ? m[0] : m[0] + "'"); }
    // art arda aynı yüz hamlelerini birleştir (R R -> R2, R R' -> yok)
    function simplify(list) {
        var out = [];
        list.forEach(function (m) {
            var q = m[1] === "2" ? 2 : (m[1] === "'" ? 3 : 1);
            var last = out[out.length - 1];
            if (last && last.f === m[0]) { last.q = (last.q + q) % 4; if (!last.q) out.pop(); }
            else out.push({ f: m[0], q: q });
        });
        return out.map(function (x) { return x.f + (x.q === 2 ? "2" : x.q === 3 ? "'" : ""); });
    }

    /* ---------- durum ---------- */
    var cube = null;                 // Cube (cubejs)
    var conn = null, sub = null, connecting = false, lastDevice = null, modelKnown = false;
    var tab = "analysis";
    var scr = "", scrMoves = [], prefix = [], prog = 0, dev = [];
    // seq: karıştırma başından beri yapılan hamleler. Küpün hafızası kaymışsa (çözülü küp "karışık" bildirilir)
    // bu hamleler çözülü küpe uygulanınca karıştırmaya uyuyorsa küp aslında çözülüydü: model ona göre düzeltilir
    var seq = [], drifted = false;
    function tryShadow(m) {
        seq = simplify(seq.concat([m]));
        if (prog > 0 || !seq.length || seq.length > 30) return false;
        var c = new Cube(); seq.forEach(function (x) { c.move(x); });
        var k = prefix.lastIndexOf(c.asString());
        if (k < 1) return false;
        cube = c; dev = []; prog = k; drifted = true; modelKnown = true; emitSync();
        return true;
    }
    var phase = "idle";              // idle | scrambling | ready | solving | done
    var t0 = 0, tick = 0, moves = [], st = null, lastResult = null;
    // Takım düellosu (/icerikler/duello, js/duello.js) çözüm olaylarını buradan alır
    function hook(name, a, b) { var h = window.AK_HOOKS; if (h && typeof h[name] === "function") { try { return h[name](a, b); } catch (e) { if (window.console) console.error(e); } } }
    function el(id) { return document.getElementById(id) || { style: {}, classList: { add: function () {}, remove: function () {}, toggle: function () {} } }; }

    /* ---------- karıştırma takibi ---------- */
    // keep: son çözümün süresi, aşamaları ve DNF düğmesi ekranda kalsın (bt ile otomatik yeni karıştırma)
    var autoScr = false; // son karıştırma çözüm bitince otomatik geldi
    function setScramble(s, keep) {
        scr = s; scrMoves = s.split(/\s+/).filter(Boolean);
        prefix = [];
        var c = new Cube(); prefix.push(c.asString());
        scrMoves.forEach(function (m) { c.move(m); prefix.push(c.asString()); });
        prog = 0; dev = []; seq = [];
        phase = conn ? "scrambling" : "idle";
        if (conn && cube) syncProgress();
        if (!keep) { stopTick(); $("akTime").textContent = "0.00"; miniHide(); last = null; renderLast(); renderStages(null); }
        renderScramble(); renderHint();
    }
    function syncProgress() {
        var s = cube.asString(), k = prefix.lastIndexOf(s);
        if (k >= 0) { prog = k; dev = []; }
        if (prog === scrMoves.length && phase === "scrambling") { phase = "ready"; dev = []; }
        emitSync();
    }
    // canlı 3D küp için: küp karıştırmanın bir adımındaysa (ya da çözülmüşse) o duruma eşitle
    var SOLVED_S = null;
    function emitSync() {
        if (!cube || !window.AK_HOOKS) return;
        var s = cube.asString(), k = prefix.lastIndexOf(s);
        if (k >= 0) hook("sync", scrMoves.slice(0, k).join(" "));
        else if (s === (SOLVED_S || (SOLVED_S = new Cube().asString()))) hook("sync", "");
    }
    function renderScramble() {
        var html = scrMoves.map(function (m, i) {
            var cls = conn && (phase === "scrambling" || phase === "ready" || phase === "solving" || phase === "done") && i < prog ? "done" : (conn && phase === "scrambling" && i === prog && !dev.length ? "cur" : "");
            return '<span class="' + cls + '">' + esc(m) + "</span>";
        }).join(" ");
        $("akScr").innerHTML = html || "&nbsp;";
        compScrPaint();
    }
    // Ev yarışması (akıllı küp): büyük karıştırmada yapılan hamleler soluklaşır, sıradaki vurgulanır (odalardaki gibi)
    function compScrPaint() {
        var box = document.getElementById("cScrBig"); if (!box) return;
        // yalnız karıştırma hamleleri (doğrudan alt span'lar); bekleme yazısı ve içindeki simgeye dokunulmaz
        if (box.querySelector(".c-scr-wait")) return;
        var sp = box.querySelectorAll(":scope > span");
        var on = tab === "comp" && conn && comp && comp.mode === "bt" && sp.length === scrMoves.length &&
            Array.prototype.every.call(sp, function (x, i) { return x.textContent === scrMoves[i]; });
        Array.prototype.forEach.call(sp, function (x, i) {
            var done = on && (phase !== "scrambling" || i < prog), cur = on && phase === "scrambling" && i === prog && !dev.length;
            x.className = done ? "obt-done" : cur ? "obt-cur" : "";
        });
    }
    function renderHint() {
        var h = "";
        if (phase === "scrambling") {
            if (!modelKnown && prog === 0) h = "Küpü çözülmüş hale getir, beyaz üstte yeşil önde tutarak karıştırmayı uygula.";
            else if (dev.length) h = "⚠️ Yanlış hamle — geri al: <b dir=\"ltr\">" + esc(simplify(dev.slice().reverse().map(inv)).join(" ")) + "</b>";
            else if (cube && prefix.lastIndexOf(cube.asString()) < 0) h = "⚠️ Küp karıştırmayla uyuşmuyor. Küpü çözülmüş yap ve <b>Küpüm çözülmüş</b>'e bas.";
            else h = "Karıştırmayı uygula (" + prog + " / " + scrMoves.length + ")";
        } else if (phase === "ready") h = "✅ Karıştırma tamam. <b>İlk hamlende süre başlar.</b>";
        else if (phase === "solving") h = "Çözülüyor…";
        else if (phase === "done") h = tab === "comp" ? "Kaydedildi ✓" : tab === "duel" ? "Bitti! Süren takımına gönderildi." : "Bitti! Yeni karıştırma için butona bas.";
        if (phase === "scrambling" && autoScr && !prog && !dev.length) h = "✅ Bitti! Yeni karıştırma hazır, uygula.";
        else if (phase === "holding") h = "Bırakınca süre başlar…";
        else if (tab === "comp" && comp && !(conn && cubeMode() && (compCanSolve() || phase === "solving"))) h = compHint();
        else if (!h) h = conn ? "" : "🔗 Başlamak için akıllı küpünü bağla.";
        if (tab === "duel") { var dh = hook("hint", phase, h); if (typeof dh === "string") h = dh; }
        $("akHint").innerHTML = h;
        var db = $("cCubeDnf"); if (db) db.hidden = !(tab === "comp" && phase === "solving" && comp && comp.mode === "bt" && compCanSolve());
        if (tab === "comp") cubePaint(h);
        var sv = $("akSolve"); if (sv) sv.hidden = tab === "comp"; // yarışmada süre girişi oda içinde
    }

    /* ---------- hamle geldi ---------- */
    function onMove(face, dir) {
        var m = FACES[face] + (dir === 0 ? "" : "'");
        if (!cube) cube = new Cube();
        cube.move(m); hook("move", m);
        if (tab === "comp" && (!comp || comp.mode !== "bt")) return;
        // sıradakini beklerken de karıştırma takip edilir (ilerleme görünür); yalnız süre başlamaz
        if (tab === "comp" && !compCanSolve()) {
            if (phase === "scrambling" || phase === "ready" || phase === "done") {
                var kw = prefix.lastIndexOf(cube.asString());
                if (kw >= 0) { prog = kw; dev = []; if (!kw) seq = []; } else if (phase !== "done" && !tryShadow(m)) { dev = simplify(dev.concat([m])); resyncFacelets(); }
                if (phase !== "done" || kw >= 0) phase = prog === scrMoves.length && scrMoves.length ? "ready" : "scrambling";
                renderScramble(); renderHint();
            }
            return;
        }
        if (tab === "duel" && !hook("canSolve")) return;
        if (phase === "scrambling") {
            var s = cube.asString(), k = prefix.lastIndexOf(s);
            if (k >= 0) { prog = k; dev = []; if (!k) seq = []; } else if (!tryShadow(m)) { dev = simplify(dev.concat([m])); resyncFacelets(); }
            if (prog === scrMoves.length) { phase = "ready"; dev = []; hook("ready"); } else hook("scrambling", prog, scrMoves.length);
            renderScramble(); renderHint();
            return;
        }
        if (phase === "ready") { startSolve(); }
        if (phase === "solving") {
            moves.push({ m: m, t: now() - t0 });
            stageCheck();
            if (solved(cube)) finishSolve();
        } else if (phase === "done" || phase === "idle") {
            // çözüldükten sonra yeniden karıştırmaya başlarsa takip et
            if (scr) { phase = "scrambling"; seq = []; var s2 = cube.asString(), k2 = prefix.lastIndexOf(s2); prog = k2 >= 0 ? k2 : 0; dev = k2 >= 0 ? [] : [m]; if (k2 < 0 && !tryShadow(m)) resyncFacelets(); else if (k2 < 0) dev = []; renderScramble(); renderHint(); }
        }
    }

    /* ---------- çözüm ve aşamalar ---------- */
    function startSolve() {
        phase = "solving"; t0 = now(); moves = [];
        st = { face: null, cross: null, pairs: [null, null, null, null], oll: null, pll: null, crossIdx: 0, pairIdx: [0, 0, 0, 0], ollIdx: 0 };
        startTick(); renderHint(); renderStages(st); miniShow("run"); hook("start");
    }
    function stageCheck() {
        var t = now() - t0, n = moves.length;
        if (!st.face) {
            for (var i = 0; i < 6; i++) { var X = FACES[i]; if (crossOk(cube, X)) { st.face = X; st.cross = t; st.crossIdx = n; break; } }
        }
        if (st.face && crossOk(cube, st.face)) {
            var p = pairsOk(cube, st.face);
            for (var k = 0; k < p; k++) if (st.pairs[k] == null) { st.pairs[k] = t; st.pairIdx[k] = n; }
            if (p === 4 && st.oll == null && faceUniform(cube, OPP[st.face])) { st.oll = t; st.ollIdx = n; }
        }
        renderStages(st);
        var p = st.pairs.filter(function (x) { return x != null; }).length;
        hook("stage", st.oll != null ? "PLL" : p ? "F2L " + p + "/4" : st.cross != null ? "F2L" : "Cross");
    }
    // Ev yarışmasında akıllı küple süre ilk hamlede başlar: timer'daki gibi küpü kaldırma payı eklenir
    var PICKUP_MS = 300;
    function finishSolve() {
        var t = now() - t0 + (tab === "comp" ? PICKUP_MS : 0);
        stopTick(); phase = "done";
        // hafızası kaymış küp: şimdi gerçekten çözülü, hafızasını da çözülmüş yap
        if (drifted && conn) { drifted = false; try { conn.sendCommand({ type: "REQUEST_RESET" }).catch(function () {}); } catch (e) {} }
        $("akTime").textContent = fmt(t);
        if (st.face) { for (var k = 0; k < 4; k++) if (st.pairs[k] == null) { st.pairs[k] = t; st.pairIdx[k] = moves.length; } if (st.oll == null) { st.oll = t; st.ollIdx = moves.length; } }
        st.pll = t;
        var r = buildResult(t);
        lastResult = r;
        if (tab === "analysis") { saveHist(r); window.raPracticed && window.raPracticed(); }
        renderStages(st); renderResult(r); renderHist(); renderHint();
        setLast(Math.round(t), false);
        if (tab === "comp") miniHide(); else miniShow("done"); // yarışmada süre kutuda görünür: mini ekran hemen kapanır
        compDone(Math.round(t)); hook("done", Math.round(t));
        // Çözüm analizi: küp çözüldü, yeni karıştırmayı otomatik ver (sonuçlar ekranda kalır)
        if (tab === "analysis" && conn) { autoScr = true; newScramble(true); }
    }
    function buildResult(total) {
        var segs = [];
        var names = ["Cross", "F2L 1", "F2L 2", "F2L 3", "F2L 4", "OLL", "PLL"];
        if (st.face) {
            var ends = [st.cross, st.pairs[0], st.pairs[1], st.pairs[2], st.pairs[3], st.oll, total];
            var idx = [st.crossIdx, st.pairIdx[0], st.pairIdx[1], st.pairIdx[2], st.pairIdx[3], st.ollIdx, moves.length];
            var pt = 0, pi = 0;
            for (var i = 0; i < 7; i++) {
                var mv = moves.slice(pi, idx[i]).map(function (x) { return x.m; });
                segs.push({ n: names[i], t: Math.max(0, ends[i] - pt), mv: simplify(mv) });
                pt = ends[i]; pi = idx[i];
            }
        }
        var all = simplify(moves.map(function (x) { return x.m; }));
        return { t: Math.round(total), ts: Date.now(), scr: scr, face: st.face, segs: segs.map(function (s) { return { n: s.n, t: Math.round(s.t), k: s.mv.length, mv: s.mv.join(" ") }; }), moves: all.length };
    }
    /* ---------- mini süre ekranı (çözüm sırasında ortada) ---------- */
    var miniT = 0;
    function miniShow(state) {
        var m = $("akMini"); clearTimeout(miniT);
        m.className = "ak-mini show " + (state || "") + (tab === "comp" && comp && comp.mode !== "bt" ? " nobt" : "");
        if (state === "done") miniT = setTimeout(miniHide, 1800);
    }
    function miniHide() { clearTimeout(miniT); $("akMini").className = "ak-mini"; }
    /* ---------- son çözüm + DNF ---------- */
    var last = null; // { ms, dnf, ctx: "a"|"d", ts }
    function setLast(ms, dnf, why) {
        last = { ms: ms, dnf: !!dnf, ctx: tab === "comp" ? "c" : tab === "duel" ? "d" : "a", ts: Date.now(), idx: comp ? myTimes().length : -1 };
        renderLast(why);
    }
    function renderLast(why) {
        var b = $("akLast");
        if (!last) { b.hidden = true; return; }
        b.hidden = false;
        $("akLastT").textContent = last.dnf ? "DNF" + (last.ms < DNF ? " (" + fmt(last.ms) + ")" : "") : fmt(last.ms);
        $("akLastWhy").textContent = why || "";
        $("akDnf").textContent = last.dnf ? "↩︎ DNF'yi kaldır" : "DNF";
        $("akDnf").hidden = last.ms >= DNF; // bağlantı kopması: geri alınamaz
        $("akMiniDnf").textContent = $("akDnf").textContent; $("akMiniDnf").hidden = $("akDnf").hidden;
        $("akTime").textContent = last.dnf ? "DNF" : fmt(last.ms);
    }
    function toggleDnf() {
        if (!last || last.ms >= DNF) return;
        last.dnf = !last.dnf;
        if (last.ctx === "a") {
            var h = loadHist(); if (h[0] && Math.abs(h[0].ts - last.ts) < 5000) { h[0].dnf = last.dnf; try { localStorage.setItem(HIST_KEY, JSON.stringify(h)); } catch (e) {} renderHist(); }
        } else if (last.ctx === "c") compSetDnf(last.idx, last.dnf);
        else if (last.ctx === "d") hook("dnf", last.dnf, last.ms);
        renderLast();
    }
    function startTick() { stopTick(); tick = setInterval(function () { var x = fmt(now() - t0); $("akTime").textContent = x; var ct = $("cCubeT"); if (ct && !ct.closest("[hidden]")) ct.textContent = x; }, 37); }
    function stopTick() { clearInterval(tick); tick = 0; }

    var STAGE_COL = ["#ef4444", "#f59e0b", "#eab308", "#84cc16", "#22c55e", "#3b82f6", "#8b5cf6"];
    function renderStages(s) {
        var items = [["Cross", s && s.cross != null], ["F2L 1", s && s.pairs[0] != null], ["F2L 2", s && s.pairs[1] != null], ["F2L 3", s && s.pairs[2] != null], ["F2L 4", s && s.pairs[3] != null], ["OLL", s && s.oll != null], ["PLL", phase === "done" && s]];
        $("akStages").innerHTML = items.map(function (x, i) { return '<span class="ak-st' + (x[1] ? " on" : "") + '" style="--c:' + STAGE_COL[i] + '">' + x[0] + "</span>"; }).join("");
    }
    function adviceFor(r) {
        if (!r.segs.length) return "Aşamalar CFOP'a uymadı (cross bulunamadı). Analiz CFOP çözümleri için çalışır.";
        var s = r.segs, f2l = s[1].t + s[2].t + s[3].t + s[4].t, out = [];
        var tps = function (x) { return x.t ? x.k / (x.t / 1000) : 0; };
        if (s[0].k > 9) out.push("Cross " + s[0].k + " hamle sürdü: inceleme sırasında cross'u <b>8 hamle ve altı</b> planlamaya çalış. <a href=\"/icerikler/algoritmalar/antrenor\">Cross antrenörü →</a>");
        if (f2l / r.t > 0.55) out.push("Sürenin <b>%" + Math.round(f2l / r.t * 100) + "</b>'i F2L'de geçti. Çiftler arasındaki duraksamaları azaltmak için yavaş ama kesintisiz (look-ahead) çöz.");
        if (s[5].k && tps(s[5]) < 3) out.push("OLL'de hamle hızın düşük (" + tps(s[5]).toFixed(1) + " TPS): tanıma süresi uzun. <a href=\"/icerikler/algoritmalar/antrenor\">Tanıma antrenörü →</a>");
        if (s[6].k && tps(s[6]) < 3) out.push("PLL'de tanıma/duraksama var (" + tps(s[6]).toFixed(1) + " TPS). PLL'leri AUF'tan önce tanımaya çalış.");
        if (!out.length) out.push("Dengeli bir çözüm! En uzun aşaman: <b>" + s.slice().sort(function (a, b) { return b.t - a.t; })[0].n + "</b>.");
        return out.join("<br>");
    }
    function renderResult(r) {
        var box = $("akResult"); box.hidden = false;
        var tps = r.t ? (r.moves / (r.t / 1000)).toFixed(2) : "-";
        var bar = r.segs.map(function (s, i) { return '<i style="flex:' + Math.max(s.t, 1) + ';background:' + STAGE_COL[i] + '" title="' + s.n + " " + fmt(s.t) + '"></i>'; }).join("");
        var rows = r.segs.map(function (s, i) {
            return '<tr><td><span class="ak-dot" style="background:' + STAGE_COL[i] + '"></span>' + s.n + '</td><td>' + fmt(s.t) + '</td><td>' + s.k + '</td><td>' + (s.t ? (s.k / (s.t / 1000)).toFixed(1) : "-") + '</td><td class="ak-mv" dir="ltr">' + esc(s.mv) + "</td></tr>";
        }).join("");
        box.innerHTML = '<h2>📊 Çözüm analizi</h2>' +
            '<div class="ak-sum"><div><b>' + fmt(r.t) + '</b><span>Süre</span></div><div><b>' + r.moves + '</b><span>Hamle</span></div><div><b>' + tps + '</b><span>TPS</span></div><div><b>' + (r.face ? r.face.replace("D", "Alt").replace("U", "Üst").replace("F", "Ön").replace("B", "Arka").replace("R", "Sağ").replace("L", "Sol") : "-") + '</b><span>Cross yüzü</span></div></div>' +
            (r.segs.length ? '<div class="ak-bar">' + bar + '</div><div class="ak-tbl"><table><thead><tr><th>Aşama</th><th>Süre</th><th>Hamle</th><th>TPS</th><th>Hamleler</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : "") +
            '<div class="ak-tip">💡 ' + adviceFor(r) + '</div>' +
            (window.SolveReplay && SolveReplay.ok(r) ? '<div class="ak-fin-b" style="margin-top:12px"><button type="button" class="btn primary" id="akReplay">▶ Tekrar izle</button></div>' : '');
        if ($("akReplay")) { $("akReplay").onclick = function () { SolveReplay.open(r); }; }
    }

    /* ---------- geçmiş ---------- */
    function loadHist() { try { return JSON.parse(localStorage.getItem(HIST_KEY)) || []; } catch (e) { return []; } }
    function saveHist(r) { var h = loadHist(); h.unshift(r); h = h.slice(0, 100); try { localStorage.setItem(HIST_KEY, JSON.stringify(h)); } catch (e) {} }
    function renderHist() {
        var h = loadHist(), box = $("akHist");
        if (!h.length) { box.innerHTML = '<p class="ak-empty">Henüz analiz edilmiş çözüm yok. Akıllı küpünü bağla ve bir çözüm yap.</p>'; return; }
        var last = h.slice(0, 12), withSegs = last.filter(function (r) { return r.segs && r.segs.length === 7; });
        var avg = function (arr) { return arr.length ? arr.reduce(function (a, b) { return a + b; }, 0) / arr.length : null; };
        var mean = avg(last.filter(function (r) { return !r.dnf; }).map(function (r) { return r.t; }));
        var segAvg = withSegs.length ? ["Cross", "F2L", "OLL", "PLL"].map(function (n, i) {
            var v = avg(withSegs.map(function (r) { return i === 0 ? r.segs[0].t : i === 1 ? r.segs[1].t + r.segs[2].t + r.segs[3].t + r.segs[4].t : i === 2 ? r.segs[5].t : r.segs[6].t; }));
            return '<div><b>' + fmt(v) + '</b><span>' + n + ' ort.</span></div>';
        }).join("") : "";
        box.innerHTML = '<div class="ak-sum">' + '<div><b>' + fmt(mean) + '</b><span>Son ' + last.length + ' ort.</span></div>' + segAvg + '</div>' +
            '<ul class="ak-list">' + h.slice(0, 10).map(function (r, i) {
                var d = new Date(r.ts);
                return '<li><button type="button" data-h="' + i + '"><b>' + (r.dnf ? "DNF" + (r.t < DNF ? " (" + fmt(r.t) + ")" : "") : fmt(r.t)) + '</b><span>' + r.moves + ' hamle · ' + d.toLocaleDateString("tr-TR") + " " + d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) + '</span></button></li>';
            }).join("") + '</ul><button type="button" class="ak-link" id="akHistClear">Geçmişi temizle</button>';
        Array.prototype.forEach.call(box.querySelectorAll("[data-h]"), function (b) { b.onclick = function () { renderResult(loadHist()[+b.getAttribute("data-h")]); $("akResult").scrollIntoView({ behavior: "smooth", block: "start" }); }; });
        $("akHistClear").onclick = function () { ask("Analiz geçmişi silinsin mi?", "Sil", true).then(function (ok) { if (ok) { try { localStorage.removeItem(HIST_KEY); } catch (e) {} renderHist(); } }); };
    }


    /* ---------- Bluetooth bağlantısı ---------- */
    function supported() { return !!(navigator.bluetooth && navigator.bluetooth.requestDevice); }
    function loadLib() {
        if (window.GanBT) return Promise.resolve();
        return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = LIB_URL; s.onload = res; s.onerror = function () { rej(new Error("lib")); }; document.head.appendChild(s); });
    }
    function savedMacs() { try { return JSON.parse(localStorage.getItem(MAC_KEY)) || {}; } catch (e) { return {}; } }
    function askMac(initial) {
        return new Promise(function (resolve) {
            var m = $("akMac"), inp = $("akMacIn");
            inp.value = initial || ""; $("akMacErr").textContent = ""; m.classList.add("show"); setTimeout(function () { inp.focus(); }, 50);
            function close(v) { m.classList.remove("show"); resolve(v); }
            inp.oninput = function () { var hex = inp.value.toUpperCase().replace(/[^0-9A-F]/g, "").slice(0, 12); inp.value = hex.replace(/(..)(?=.)/g, "$1:"); };
            $("akMacOk").onclick = function () { var v = inp.value.trim().toUpperCase(); if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(v)) { $("akMacErr").textContent = "Geçerli bir MAC adresi yaz (ör. AB:12:CD:34:EF:56)."; return; } close(v); };
            $("akMacNo").onclick = function () { close(null); };
        });
    }
    function macProvider(device, isFallback) {
        var saved = savedMacs()[(device && device.name) || "?"];
        if (!isFallback) return Promise.resolve(saved || null);
        return askMac(saved || "");
    }
    function setConn(text, cls) { var s = $("akConnState"); s.textContent = text; s.className = "ak-pill " + (cls || ""); }
    function connect() {
        if (!supported()) return;
        if (conn || connecting) return;
        connecting = true; $("akConnect").disabled = true; setConn("Bağlanıyor…", "wait");
        var P222 = ["GAN251", "gan251", "Gan251", "GANic251", "ganic251", "Ganic251"].map(function (x) { return { namePrefix: x }; });
        var bt = navigator.bluetooth, orig = bt.requestDevice;
        bt.requestDevice = function (opts) { bt.requestDevice = orig; opts = Object.assign({}, opts, { exclusionFilters: P222 }); return orig.call(bt, opts).then(function (d) { lastDevice = d; return d; }); };
        loadLib().then(function () { return window.GanBT.connectSmartCube(macProvider); }).then(function (c) {
            if (bt.requestDevice !== orig) bt.requestDevice = orig;
            conn = c; connecting = false; modelKnown = false; cube = new Cube();
            try { if (c.deviceMAC) { var macs = savedMacs(); macs[c.deviceName || "?"] = c.deviceMAC; localStorage.setItem(MAC_KEY, JSON.stringify(macs)); } } catch (e) {}
            sub = c.events$.subscribe(function (ev) {
                if (ev.type === "MOVE") onMove(ev.face, ev.direction);
                else if (ev.type === "FACELETS") {
                    // ilk bağlanışta ve karıştırırken (kaybolan hamle sonrası) küpün gerçek durumu modelin yerine geçer
                    if ((!modelKnown || phase === "scrambling") && ev.facelets && ev.facelets.length === 54) {
                        // küpün bildirdiği durum yalnız karıştırmanın bir adımına uyuyorsa alınır (kaybolan hamleyi onarır);
                        // küpün hafızası kaymışsa (çözülü küp "karışık" görünür) model bozulmasın
                        try { var c2 = Cube.fromString(ev.facelets), fs = c2.asString(), okNow = modelKnown && cube && prefix.lastIndexOf(cube.asString()) >= 0;
                            if (!modelKnown || (!okNow && prefix.lastIndexOf(fs) >= 0)) { if (!cube || fs !== cube.asString()) { cube = c2; dev = []; } }
                            modelKnown = true; emitSync(); } catch (e) {}
                        if (phase === "scrambling" || phase === "idle") { phase = "scrambling"; syncProgress(); renderScramble(); renderHint(); }
                    }
                } else if (ev.type === "GYRO") hook("gyro", ev.quaternion);
                else if (ev.type === "BATTERY") { $("akBatt").textContent = ev.batteryLevel != null ? "🔋 %" + ev.batteryLevel : ""; }
                else if (ev.type === "DISCONNECT") dropConn();
            });
            if (!c.capabilities || c.capabilities.facelets) c.sendCommand({ type: "REQUEST_FACELETS" }).catch(function () {});
            try { c.sendCommand({ type: "REQUEST_BATTERY" }).catch(function () {}); } catch (e) {}
            setConn("Bağlı: " + (c.deviceName || "akıllı küp"), "ok");
            if (window.raNoteCube) raNoteCube(c.deviceName);
            $("akConnect").hidden = true; $("akDisc").hidden = false; $("akConnect").disabled = false; $("akReset").hidden = false;
            if (phase !== "solving") { phase = "scrambling"; syncProgress(); }
            renderScramble(); renderHint(); hook("conn", true); emitSync();
        }).catch(function (err) {
            if (bt.requestDevice !== orig) bt.requestDevice = orig;
            connecting = false; $("akConnect").disabled = false;
            if (err && err.name === "NotFoundError") { setConn("Bağlı değil", ""); return; }
            setConn("Bağlanamadı" + (err && err.message ? ": " + err.message : ""), "bad");
        });
    }
    // karıştırma tutmayınca küpün gerçek durumunu iste (Bluetooth'ta kaybolan hamle modeli kaydırır); en çok 1,5 sn'de bir
    // R2 gibi iki hamlelik adımların ara durumu için hemen sorulmaz: hamleler 0,7 sn durunca hâlâ uyuşmuyorsa sorulur
    var faceReqT = 0, faceRsT = 0;
    function resyncFacelets() {
        clearTimeout(faceRsT);
        faceRsT = setTimeout(function () {
            if (!conn || !cube || phase !== "scrambling" || prefix.lastIndexOf(cube.asString()) >= 0) return;
            if (Date.now() - faceReqT < 1500 || (conn.capabilities && !conn.capabilities.facelets)) return;
            faceReqT = Date.now(); try { conn.sendCommand({ type: "REQUEST_FACELETS" }).catch(function () {}); } catch (e) {}
        }, 700);
    }
    function dropConn() {
        if (sub) { try { sub.unsubscribe(); } catch (e) {} }
        sub = null; conn = null; modelKnown = false;
        if (phase === "solving") { // çözüm sırasında bağlantı koptu: DNF
            var t = now() - t0; stopTick(); phase = "done";
            if (tab === "analysis") { var r = buildResult(t); r.dnf = true; r.t = DNF; saveHist(r); renderHist(); }
            setLast(DNF, true, "Bağlantı koptu"); miniShow("done");
            compDone(DNF); hook("done", DNF);
        }
        if (phase !== "done") phase = "idle";
        hook("conn", false);
        setConn("Bağlı değil", ""); $("akConnect").hidden = false; $("akDisc").hidden = true; $("akReset").hidden = true; $("akBatt").textContent = "";
        renderScramble(); renderHint();
    }
    function disconnect() { var c = conn; dropConn(); if (c) c.disconnect().catch(function () {}); }
    // Kullanıcı "küpüm çözülmüş" derse modeli sıfırla (küp durumu bildiremiyorsa)
    function resetModel() {
        cube = new Cube(); modelKnown = true; dev = []; seq = []; drifted = false;
        // küpün kendi hafızasını da çözülmüş yap: yoksa küp yanlış durum bildirmeye devam eder
        if (conn) try { conn.sendCommand({ type: "REQUEST_RESET" }).catch(function () {}); } catch (e) {}
        if (phase !== "solving") { phase = "scrambling"; syncProgress(); } else emitSync(); renderScramble(); renderHint(); }

    /* ---------- Firestore REST ---------- */
    var cfg = window.RA_FIREBASE || {};
    function docsBase() { return "https://firestore.googleapis.com/v1/projects/" + cfg.projectId + "/databases/(default)/documents"; }
    function api(path, opts) {
        return window.Account.token().then(function (tok) {
            opts = opts || {}; opts.headers = { "Content-Type": "application/json", "Authorization": "Bearer " + tok };
            return fetch(docsBase() + path + (path.indexOf("?") < 0 ? "?" : "&") + "key=" + encodeURIComponent(cfg.apiKey), opts);
        });
    }
    function val(v) { return typeof v === "number" ? { integerValue: String(v) } : { stringValue: String(v) }; }
    function parseDoc(d) { var o = {}, f = (d && d.fields) || {}; Object.keys(f).forEach(function (k) { var x = f[k]; o[k] = x.integerValue != null ? +x.integerValue : (x.stringValue != null ? x.stringValue : x.timestampValue); }); return o; }
    function myName() { var u = window.Account && Account.user && Account.user(); return String((u && (u.displayName || (u.email || "").split("@")[0])) || "Oyuncu").slice(0, 24); }
    function code5() { var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
    function signedIn() { return !!(window.Account && Account.user && Account.user()); }
    /* ---------- ortalama ---------- */
    function listOf(str) { return String(str || "").split(",").filter(Boolean).map(Number); }
    function avgOf(arr, n) {
        if (arr.length < n) return null;
        var a = arr.slice(0, n);
        if (n !== 3) a = a.slice().sort(function (x, y) { return x - y; }).slice(1, -1); // en iyi ve en kötü atılır (DNF en kötüdür)
        if (a.some(function (x) { return x >= DNF; })) return DNF;
        return a.reduce(function (x, y) { return x + y; }, 0) / a.length;
    }
    // Ao12 finalinde art arda her 5 çözümün Ao5'i: en iyisi (DNF'li pencereler sayılmaz)
    function bestAo5(t) {
        var best = null;
        for (var i = 0; i + 5 <= t.length; i++) { var a = avgOf(t.slice(i, i + 5), 5); if (a != null && a < DNF && (best == null || a < best)) best = a; }
        return best;
    }
    function clip(s, n) { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
    function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
    function closeFinal() { $("akFinal").classList.remove("show"); }
    /* =========================================================
       EV YARIŞMASI — comps/{kod} + comps/{kod}/p/{uid}
       8-24 kişi, 3x3 ya da 2x2, her tur 5 (Ao5) ya da 12 çözüm (Ao12). Organizatör turları yönetir; istenirse ilk tur doğrudan final.
       Süre girişi: akıllı küp (bt), timer (boşluk/dokunma), elle yazma.
    ========================================================= */
    var comp = null; // { code, doc, players, mode, uid, round, orig, shownR }
    var compPollT = 0;
    function cPath(x) { return "/comps/" + comp.code + (x || ""); }
    // Site içi onay penceresi: tarayıcı "bu sayfanın başka iletişim kutusu açmasını engelle" deyince
    // confirm() sessizce false döner ve düğmeler çalışmaz görünür; bu pencere hep çalışır.
    var askBox = null;
    function ask(msg, okTx, danger, noCancel) {
        return new Promise(function (res) {
            if (!askBox) {
                askBox = document.createElement("div"); askBox.className = "ra-ask"; askBox.setAttribute("role", "dialog"); askBox.setAttribute("aria-modal", "true");
                document.body.appendChild(askBox);
            }
            askBox.innerHTML = '<div class="ra-ask-b"><div class="ra-ask-h"><span class="ra-i ra-i-ra">' + (window.RAIcons ? RAIcons.svg("ra") : "") + '</span><b>Rubik Academy</b></div><p class="ra-ask-p"></p><div class="ra-ask-a">' +
                (noCancel ? '' : '<button type="button" class="btn" data-a="0">Vazgeç</button>') + '<button type="button" class="btn primary' + (danger ? ' ra-danger' : '') + '" data-a="1"></button></div></div>';
            askBox.querySelector(".ra-ask-p").innerHTML = msg;
            askBox.querySelector('[data-a="1"]').textContent = okTx || "Tamam";
            askBox.classList.add("open");
            var kd = function (e) { if (e.key === "Escape") done(false); };
            var done = function (v) { askBox.classList.remove("open"); askBox.onclick = null; askBox.done = null; document.removeEventListener("keydown", kd); res(v); };
            askBox.done = done;
            document.addEventListener("keydown", kd);
            askBox.onclick = function (e) { var b = e.target.closest("[data-a]"); if (b) done(b.getAttribute("data-a") === "1"); else if (e.target === askBox) done(false); };
            setTimeout(function () { var o = askBox.querySelector('[data-a="1"]'); if (o) try { o.focus(); } catch (x) {} }, 30);
        });
    }
    function say(msg) { return ask(msg, "Tamam", false, true); }
    function askClose() { if (askBox && askBox.done) askBox.done(false); }
    (function () {
        var st = document.createElement("style");
        st.textContent = ".ra-ask{position:fixed;inset:0;z-index:2000;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(10,12,18,.62);backdrop-filter:blur(3px)}" +
            ".ra-ask.open{display:flex}" +
            ".ra-ask-b{width:min(400px,100%);box-sizing:border-box;padding:18px 18px 16px;border-radius:20px;background:var(--surface);color:var(--text);border:var(--card-bw,2px) solid var(--card-border,var(--border));box-shadow:0 24px 60px rgba(0,0,0,.35);animation:raAsk .16s ease-out}" +
            "@keyframes raAsk{from{transform:translateY(8px) scale(.97);opacity:0}}" +
            ".ra-ask-h{display:flex;align-items:center;gap:2px;font:800 12px Inter,sans-serif;letter-spacing:.3px;color:var(--text-soft)}" +
            ".ra-ask-h .ra-i{width:22px;height:22px}" +
            ".ra-ask-p{margin:10px 0 16px;font:650 15.5px/1.5 Inter,sans-serif;color:var(--text)}" +
            ".ra-ask-a{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}" +
            ".ra-ask-a .btn.ra-danger{background:#dc2626;border-color:#dc2626;color:#fff}";
        (document.head || document.documentElement).appendChild(st);
    })();
    function cMsg(t, bad) { var m = $("cMsg"); m.innerHTML = t || ""; m.className = "ak-msg" + (bad ? " bad" : ""); }
    function flashMsg(t) { cMsg(t); clearTimeout(flashMsg.t); flashMsg.t = setTimeout(function () { if ($("cMsg").innerHTML === t) cMsg(""); }, 6000); }
    function cBody(fields) { var b = {}; Object.keys(fields).forEach(function (k) { b[k] = val(fields[k]); }); b.ts = { timestampValue: new Date().toISOString() }; return b; }
    function cMask(fields) { return Object.keys(fields).concat(["ts"]).map(function (k) { return "updateMask.fieldPaths=" + k; }).join("&"); }
    // Giriş yapmamış izleyici de okuyabilsin (kurallar comps okumayı herkese açar)
    function apiAny(path, opts) {
        if (signedIn()) return api(path, opts);
        opts = opts || {}; opts.headers = { "Content-Type": "application/json" };
        return fetch(docsBase() + path + (path.indexOf("?") < 0 ? "?" : "&") + "key=" + encodeURIComponent(cfg.apiKey), opts);
    }
    function viewerId() {
        if (signedIn()) return Account.user().uid;
        try { var v = localStorage.getItem("ra-viewer-id"); if (!v) { v = "v" + Math.random().toString(36).slice(2, 14); localStorage.setItem("ra-viewer-id", v); } return v; }
        catch (e) { return "v" + Math.random().toString(36).slice(2, 14); }
    }
    // Canlı izleyici sayısı: herkes 20 sn'de bir comps/{kod}/w/{id} yazar; son 45 sn'de yazanlar sayılır
    var HB_MS = 30000, FRESH_MS = 70000, hbT = 0;
    // Sayfaya geri dönünce hemen "buradayım" de ve güncelle (arka planda uzun kalan odadan çıkarılır)
    document.addEventListener("visibilitychange", function () { if (comp && document.visibilityState === "visible") { heartbeat(); compPoll(); } });
    // Sayfa/Chrome kapanırken kalp atışı kaydını sil: oda sahibi bunu görünce ~15 sn içinde odadan çıkarır.
    // (Yenilemede kayıt 1-2 sn içinde geri yazıldığı için yenileyen kişi atılmaz.)
    window.addEventListener("pagehide", function () {
        if (!comp || !comp.tok) return;
        try {
            fetch(docsBase() + cPath("/w/" + viewerId()) + "?key=" + encodeURIComponent(cfg.apiKey), { method: "DELETE", keepalive: true, headers: { "Authorization": "Bearer " + comp.tok } });
        } catch (e) {}
    });
    function heartbeat() {
        if (!comp) return;
        if (signedIn() && Account.token) Account.token().then(function (t) { if (comp) comp.tok = t; }, function () {});
        var c = comp, ms = Date.now(), body = { fields: { ts: { timestampValue: new Date(ms).toISOString() } } };
        apiAny(cPath("/w/" + viewerId()) + "?updateMask.fieldPaths=ts", { method: "PATCH", body: JSON.stringify(body) }).then(function (r) {
            if (r.ok && comp === c) c.hbSent = { ms: ms, at: Date.now() };
        }).catch(function () {});
    }
    function compPatch(fields) { return api(cPath() + "?" + cMask(fields), { method: "PATCH", body: JSON.stringify({ fields: cBody(fields) }) }); }
    function mePatch(fields) { return api(cPath("/p/" + comp.uid) + "?" + cMask(fields), { method: "PATCH", body: JSON.stringify({ fields: cBody(fields) }) }); }
    // Geliştirici (ve admin) turu tek başına başlatabilir (deneme için); diğerleri en az 2 kişi bekler
    var devRole = false;
    function minPlayers() { return devRole ? 1 : 2; }
    // Yayın modu yalnız yetkili kişilerde: admin, geliştirici ya da profiline "yayin" izni verilenler
    var canStream = false;
    function streamBtn() { if ($("cStream")) $("cStream").hidden = !canStream; if (!canStream && streamOn()) setStream(false); }
    function checkDev() {
        devRole = false; canStream = false; streamBtn();
        if (!signedIn()) return;
        if (Account.isAdmin && Account.isAdmin()) { devRole = true; canStream = true; streamBtn(); return; }
        Account.getAccess(Account.user().uid).then(function (a) { devRole = a.role === "gelistirici" || a.has("odaTek"); canStream = a.role === "gelistirici" || a.has("yayin"); streamBtn(); if (comp) renderComp(); }, function () {});
    }
    function isOrgUser() {
        if (!signedIn()) return Promise.resolve(false);
        if (Account.isAdmin && Account.isAdmin()) return Promise.resolve(true);
        return Account.getAccess(Account.user().uid).then(function (a) { return a.role === "organizator" || a.role === "gelistirici" || a.has("oda"); }, function () { return false; });
    }
    // Oda sahibi (ya da admin): moderatör atar, odayı devreder. Moderatör: turları yönetir, yarışmacı çıkarır.
    function isOwner() { return !!(comp && comp.doc && (comp.doc.host === comp.uid || (Account.isAdmin && Account.isAdmin()))); }
    function modList() { return String((comp && comp.doc && comp.doc.mods) || "").split(",").filter(Boolean); }
    function isMod(uid) { return modList().indexOf(uid) >= 0; }
    function isHost() { return isOwner() || !!(comp && isMod(comp.uid)); }
    function kickPlayer(uid) {
        var p = (comp.players || []).filter(function (x) { return x.uid === uid; })[0];
        ask("<b>" + esc(p ? p.name : "Bu yarışmacı") + "</b> odadan atılsın mı? Bu yarışmaya tekrar katılamaz.", "Odadan at", true).then(function (ok) { if (ok && comp) doKick(uid); });
    }
    function doKick(uid) {
        var bl = String(comp.doc.ban || "").split(",").filter(Boolean); if (bl.indexOf(uid) < 0) bl.push(uid);
        compPatch({ ban: bl.join(",") }).then(function () { return api(cPath("/p/" + uid), { method: "DELETE" }); }).then(function (r) {
            if (r && !r.ok) say("Atılamadı (" + r.status + "). Firebase kurallarını yayımladın mı?");
            if (comp) comp.tableHtml = ""; compPoll();
        }, function () { say("Atılamadı: bağlantı hatası."); });
    }
    function toggleMod(uid) {
        var l = modList(), i = l.indexOf(uid), p = (comp.players || []).filter(function (x) { return x.uid === uid; })[0], nm = esc(p ? p.name : "Bu kişi");
        ask(i >= 0 ? "<b>" + nm + "</b> artık moderatör olmasın mı?" : "<b>" + nm + "</b> moderatör yapılsın mı? Turları başlatıp bitirebilir ve yarışmacıları odadan atabilir.", i >= 0 ? "Moderatörlüğü al" : "Moderatör yap").then(function (ok) {
            if (!ok || !comp) return;
            l = modList(); i = l.indexOf(uid);
            if (i >= 0) l.splice(i, 1); else l.push(uid);
            compPatch({ mods: l.join(",") }).then(function (r) { if (r && !r.ok) say("Değiştirilemedi (" + r.status + ")."); if (comp) comp.tableHtml = ""; compPoll(); });
        });
    }
    function transferTo(uid, name) {
        ask("<b>" + esc(name) + "</b> kişisine oda devredilsin mi? Sen moderatör olarak kalırsın.", "Odayı devret").then(function (ok) { if (ok && comp) doTransfer(uid, name); });
    }
    function doTransfer(uid, name) {
        var l = modList().filter(function (x) { return x !== uid; });
        if (l.indexOf(comp.doc.host) < 0) l.push(comp.doc.host);
        compPatch({ host: uid, hName: String(name || "").slice(0, 24), mods: l.join(",") }).then(compPoll);
    }
    // Bir turda 2 DNF alan o tur için diskalifiye olur: kalan çözümleri DNF yazılır (tur ortalaması DNF),
    // odada kalır ve sonraki turda normal devam eder. Kendi ekranı hemen yazar; oda yöneticisi yedek olarak yazar.
    var DQ_DNF = 2;
    function dnfCount(t) { return t.filter(function (x) { return x >= DNF; }).length; }
    function dqFill(t, tt) {
        t = t.slice(); tt = (tt || []).slice(0, t.length);
        while (tt.length < t.length) tt.push("0");
        while (t.length < NS()) { t.push(DNF); tt.push(String(Date.now())); }
        return { t: t, tt: tt };
    }
    function isDq(t) { return dnfCount(t) >= DQ_DNF; }
    function selfDq() {
        if (!comp || !comp.doc || comp.watch || comp.doc.st !== "run" || !eligible(comp.uid)) return;
        var t = myTimes();
        if (!isDq(t)) return;
        if (t.length < NS()) {
            var f = dqFill(t, myTT());
            comp.local = { rnd: comp.doc.round, t: f.t, tt: f.tt };
            mePatch({ t: f.t.join(","), tt: f.tt.join(","), rnd: comp.doc.round }).then(compPoll);
            if (phase !== "solving") setScramble("");
            renderComp();
        }
        if (comp.dqSaid !== comp.doc.round) { comp.dqSaid = comp.doc.round; say("⛔ Bu turda <b>" + DQ_DNF + " DNF</b> aldın. Bu tur için diskalifiye oldun; kalan çözümlerin DNF sayıldı.<br>Odada kalıyorsun, <b>sonraki turda</b> normal devam edersin."); }
    }
    function autoDq() {
        if (!comp || !comp.doc || comp.watch || comp.doc.st !== "run" || !isHost() || comp.dqBusy) return;
        var todo = comp.players.filter(function (p) { var t = timesOf(p); return p.uid !== comp.uid && eligible(p.uid) && isDq(t) && t.length < NS(); });
        if (!todo.length) return;
        comp.dqBusy = true;
        Promise.all(todo.map(function (p) {
            var f = dqFill(timesOf(p), p.rnd === comp.doc.round ? String(p.tt || "").split(",").filter(Boolean) : []);
            return api(cPath("/p/" + p.uid) + "?updateMask.fieldPaths=t&updateMask.fieldPaths=tt&updateMask.fieldPaths=rnd&updateMask.fieldPaths=ts", { method: "PATCH", body: JSON.stringify({ fields: { t: val(f.t.join(",")), tt: val(f.tt.join(",")), rnd: val(comp.doc.round), ts: { timestampValue: new Date().toISOString() } } }) });
        })).then(function () { comp && (comp.dqBusy = false); compPoll(); }, function () { comp && (comp.dqBusy = false); });
    }
    function banned(uid) { return String((comp && comp.doc && comp.doc.ban) || "").split(",").indexOf(uid) >= 0; }
    var betaOk = true, betaP = Promise.resolve(true); // ev yarışması herkese açık (oda kurmak: organizatör / geliştirici)
    var SLOT_MS = window.__evSlotMs || 60000; // 1 dk içinde süre girilmezse DNF
    // k. çözümde ilk süreyi gönderen kişinin gönderim anı; kimse göndermediyse null (sayaç başlamaz)
    function slotStart(k) {
        var first = null;
        (comp.players || []).forEach(function (p) {
            if (!eligible(p.uid)) return;
            var tt = p.uid === comp.uid && !comp.watch ? myTT() : ttOf(p), n = p.uid === comp.uid && !comp.watch ? myTimes().length : timesOf(p).length;
            if (n > k && tt[k] > 0 && (first == null || tt[k] < first)) first = tt[k];
        });
        return first;
    }
    // Geçen süre: ilk gönderimden beri, ama bu cihazın o çözümü açık gördüğü andan uzun olamaz.
    // (Bir yarışmacının telefon saati geri ya da eski bir kaydı varsa "süre çoktan doldu" sanılıp herkese DNF yazılıyordu.)
    function slotWaited(k) {
        var st0 = slotStart(k); if (st0 == null) return null;
        var key = comp.doc.round + ":" + k, seen = comp.slotSeen || (comp.slotSeen = {});
        if (!seen[key]) seen[key] = Date.now();
        return Math.min(Date.now() - st0, Date.now() - seen[key]);
    }
    function slotLeft() { var si = syncInfo(); if (!comp.doc || comp.doc.st !== "run" || si.min >= NS()) return null; var w = slotWaited(si.min); return w == null ? null : SLOT_MS - w; }
    function onlineOf(uid) { var t = comp.seen && comp.seen[uid]; return t == null ? true : Date.now() - t < FRESH_MS; }
    // Süre dolunca: yarışmacı kendine DNF yazar; oda sahibi/moderatör gelmeyenlere (arka planda kalan, düşen) DNF yazar
    function checkTimeout() {
        if (!comp || !comp.doc || comp.doc.st !== "run") return;
        var si = syncInfo(), k = si.min; if (k >= NS()) return;
        var waited = slotWaited(k); if (waited == null) return;
        if (!comp.watch && myP() && eligible(comp.uid) && myTimes().length === k && comp.editIdx == null && waited > SLOT_MS) {
            $("cTypeIn") && ($("cTypeIn").value = "");
            compDone(DNF); cMsg("");
            return;
        }
        if (isHost() && waited > SLOT_MS + 6000) dnfLate();
    }
    // Bu çözümü henüz girmemiş yarışmacılara DNF yaz (süre dolunca kendiliğinden; organizatör "Atla" ile hemen)
    function dnfLate() {
        if (!comp || !comp.doc || comp.doc.st !== "run" || comp.dnfBusy) return;
        var k = syncInfo().min; if (k >= NS()) return;
        {
            var late = comp.players.filter(function (p) { return p.uid !== comp.uid && eligible(p.uid) && timesOf(p).length === k; });
            if (!late.length) return;
            comp.dnfBusy = true;
            Promise.all(late.map(function (p) {
                return apiAny(cPath("/p/" + p.uid), { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
                    if (!x) return;
                    var cur = parseDoc(x), t = cur.rnd === comp.doc.round ? listOf(cur.t) : [];
                    if (t.length !== k) return; // bu arada kendisi girmiş
                    var tt = cur.rnd === comp.doc.round ? String(cur.tt || "").split(",").filter(Boolean) : [];
                    while (tt.length < k) tt.push("0");
                    t.push(DNF); tt = tt.slice(0, k); tt.push(String(Date.now()));
                    return api(cPath("/p/" + p.uid) + "?updateMask.fieldPaths=t&updateMask.fieldPaths=tt&updateMask.fieldPaths=rnd&updateMask.fieldPaths=ts", { method: "PATCH", body: JSON.stringify({ fields: { t: val(t.join(",")), tt: val(tt.join(",")), rnd: val(comp.doc.round), ts: { timestampValue: new Date().toISOString() } } }) });
                });
            })).then(function () { comp && (comp.dnfBusy = false); compPoll(); }, function () { comp && (comp.dnfBusy = false); });
        }
    }
    function lateList() {
        if (!comp || !comp.doc || comp.doc.st !== "run") return [];
        var si = syncInfo(), k = si.min; if (k >= NS() || !si.counts.some(function (c) { return c > k; })) return [];
        return comp.players.filter(function (p) { return eligible(p.uid) && (p.uid === comp.uid && !comp.watch ? myTimes().length : timesOf(p).length) === k && p.uid !== comp.uid; });
    }
    function scrList() { return String((comp && comp.doc && comp.doc.scr) || "").split("|").filter(Boolean); }
    // Turdaki çözüm sayısı = karıştırma sayısı: her tur 5 (Ao5) ya da 12 (Ao12), turu başlatan seçer
    function NS() { return scrList().length === 12 ? 12 : 5; }
    function rS(r) { return (r && r.s) || 5; }
    function eligible(uid) { var a = String((comp.doc && comp.doc.adv) || ""); return !a || a.split(",").indexOf(uid) >= 0; }
    function timesOf(p) { return p && p.rnd === comp.doc.round ? listOf(p.t) : []; }
    function myP() { return (comp && comp.players || []).filter(function (p) { return p.uid === comp.uid; })[0]; }
    function myTimes() { return comp ? (comp.local && comp.local.rnd === comp.doc.round ? comp.local.t.slice() : timesOf(myP())) : []; }
    // Her çözümün gönderildiği an (ms), t ile aynı sırada; geri sayım bundan hesaplanır (sayfa yenilense de korunur)
    function ttOf(p) { return p && p.rnd === comp.doc.round ? String(p.tt || "").split(",").filter(Boolean).map(Number) : []; }
    function myTT() { return comp ? (comp.local && comp.local.rnd === comp.doc.round && comp.local.tt ? comp.local.tt.slice() : ttOf(myP())) : []; }
    // Herkes aynı anda: k. çözüme, tur içindeki herkes k-1 çözümü bitirince geçilir
    function syncInfo() {
        var rows = (comp.players || []).filter(function (p) { return eligible(p.uid); });
        var counts = rows.map(function (p) { return p.uid === comp.uid && !comp.watch ? myTimes().length : timesOf(p).length; });
        return { min: counts.length ? Math.min.apply(null, counts) : 0, counts: counts, total: rows.length };
    }
    function doneCount(k) { return syncInfo().counts.filter(function (c) { return c >= k; }).length; }
    function compCanSolve() {
        if (!(comp && !comp.watch && comp.doc && comp.doc.st === "run" && myP() && eligible(comp.uid))) return false;
        var n = myTimes().length;
        return n < NS() && n <= syncInfo().min;
    }
    var EVS = ["333", "222", "444", "333oh"];
    function evKey(e) { return EVS.indexOf(e) >= 0 ? e : "333"; }
    function evName(e) { return e === "222" ? "2x2" : e === "444" ? "4x4" : e === "333oh" ? "3x3 OH" : "3x3"; }
    /* PROGRAM (çok etkinlikli yarışma): d.plan = "333:2,333oh:1,444:2" → sırayla etkinlik ve tur sayısı.
       Her turda d.ev o turun etkinliğine geçer; her etkinliğin son turu o etkinliğin finalidir (R kaydında f:1, e: etkinlik, i: etkinlikteki tur no).
       d.fin yalnız programın son turunda 1 olur (o tur bitince yarışma biter). plan yoksa eski tek etkinlikli akış. */
    function parsePlan(d) {
        if (!d || !d.plan) return null;
        var p = String(d.plan).split(",").filter(Boolean).map(function (x) { var q = x.split(":"); return { e: evKey(q[0]), n: Math.max(1, Math.min(4, +q[1] || 1)) }; });
        return p.length ? p : null;
    }
    function planTotal(p) { return p ? p.reduce(function (a, x) { return a + x.n; }, 0) : 0; }
    // k. tur (1'den): { e, i (etkinlikteki tur), n (etkinliğin tur sayısı), last (programın son turu) }
    function planAt(p, k) {
        var c = 0;
        for (var j = 0; j < p.length; j++) { if (k <= c + p[j].n) return { e: p[j].e, i: k - c, n: p[j].n, j: j, last: k === planTotal(p) }; c += p[j].n; }
        return null;
    }
    // Program şeridi: biten turlar soluk, şu anki vurgulu
    function planPills(p, d) {
        var k = 0, cur = d.st === "lobby" ? 0 : (d.round || 0), out = [];
        p.forEach(function (x) { for (var i = 1; i <= x.n; i++) { k++; out.push('<span class="' + (k < cur || (k === cur && d.st === "end") ? "done" : k === cur ? "cur" : "") + (i === x.n ? " f" : "") + '">' + evName(x.e) + ' · ' + (i === x.n ? "Final" : "Tur " + i) + '</span>'); } });
        return out.join('<i>›</i>');
    }
    function rLabel(r) { return (r.e ? evName(r.e) + " · " : "") + (r.f ? "Final" : "Tur " + (r.i || r.n)); }
    function roundLabel(d) {
        var p = parsePlan(d), x = p && planAt(p, d.round || 1), ao = comp && d === comp.doc && NS() === 12 ? " · Ao12" : "";
        if (x) return (x.i === x.n ? "🏆 Final" : "Tur " + x.i + "/" + x.n) + ao;
        return (d.fin ? "🏆 Final" : "Tur " + (d.round || 1)) + ao;
    }
    function slotsArr() { var a = []; for (var i = 0; i < NS(); i++) a.push(i); return a; }
    function compHint() {
        var d = comp.doc || {};
        if (d.st === "lobby" || !d.st) return "Organizatör turu başlatınca karıştırmalar gelecek.";
        if (d.st === "end") return "Tur bitti. Sonuçları gör; organizatör yeni turu başlatacak.";
        if (!eligible(comp.uid)) return "Bu turda yoksun (bir sonraki tura kalmadın).";
        if (isDq(myTimes())) return "⛔ Bu turda " + DQ_DNF + " DNF aldın: bu tur için diskalifiye oldun. Sonraki turu bekle.";
        var n = myTimes().length;
        if (n >= NS()) return "✅ " + NS() + " çözümün tamam. Diğerleri bekleniyor…";
        return "⌨️ Karıştırmayı uygula, kendi timer'ınla çöz ve süreni aşağıya yaz. (" + (n + 1) + ". çözüm)";
    }
    // Süre girişi: noktasız rakamlar da olur — son iki hane salise: 192 = 1.92, 1943 = 19.43, 10234 = 1:02.34
    function parseTime(str) {
        str = String(str || "").trim().toUpperCase().replace(",", ".");
        if (str === "DNF") return DNF;
        var ms;
        if (/^\d+$/.test(str)) {
            if (str.length > 7) return null;
            var cs = +str.slice(-2), rest = str.slice(0, -2) || "0", sec = +rest.slice(-2) || 0, min = +rest.slice(0, -2) || 0;
            if (min > 0 && sec >= 60) return null;
            ms = ((min * 60 + sec) * 100 + cs) * 10;
        } else {
            var m = str.match(/^(?:(\d+):)?(\d+(?:\.\d{1,3})?)$/);
            if (!m) return null;
            ms = Math.round(((+m[1] || 0) * 60 + parseFloat(m[2])) * 1000);
        }
        return ms >= 300 && ms < 3600000 ? ms : null;
    }

    /* --- kur / katıl / çık --- */
    /* --- açık odamı bul / odaya dön / odayı kapat --- */
    var ROOM_KEY = "ra-ev-room", closedRooms = {};
    function rememberRoom(code, watch) { try { localStorage.setItem(ROOM_KEY, JSON.stringify({ c: code, w: !!watch, u: comp && comp.uid })); } catch (e) {} }
    function forgetRoom() { try { localStorage.removeItem(ROOM_KEY); } catch (e) {} }
    function activeComp(o) { var up = Date.parse(o.up || "") || 0; return o.st && !(o.st === "end" && o.fin) && Date.now() - up < 12 * 3600000; }
    // Bu kişinin kurduğu, bitmemiş odalar (en yenisi önce)
    function myHostedRooms() {
        if (!signedIn()) return Promise.resolve([]);
        var q = { structuredQuery: { from: [{ collectionId: "comps" }], where: { fieldFilter: { field: { fieldPath: "host" }, op: "EQUAL", value: { stringValue: Account.user().uid } } }, limit: 10 } };
        return api(":runQuery", { method: "POST", body: JSON.stringify(q) }).then(function (r) { return r.ok ? r.json() : []; }).then(function (arr) {
            return (Array.isArray(arr) ? arr : []).filter(function (x) { return x.document; }).map(function (x) { var o = parseDoc(x.document); o.code = x.document.name.split("/").pop(); o.up = x.document.updateTime; return o; })
                .filter(function (o) { return activeComp(o) && !closedRooms[o.code]; }).sort(function (a, b) { return (Date.parse(b.up) || 0) - (Date.parse(a.up) || 0); });
        }, function () { return []; });
    }
    // Boş odayı sil: sahibi değilsen kurallar yalnız uzun süredir değişmeyen odayı silmene izin verir
    function closeEmpty(code) {
        return api("/comps/" + code + "/p/" + (signedIn() ? Account.user().uid : "x"), { method: "DELETE" }).catch(function () {}).then(function () {
            // sonucu olan oda kurallar gereği silinmez (onay için saklanır); 403 sessizce yok sayılır
            return api("/comps/" + code, { method: "DELETE" }).then(function (r) { return r.ok || r.status === 403; }, function () { return false; });
        });
    }
    function closeRoom(code, quiet) {
        var del = function (path) { return api(path, { method: "DELETE" }).catch(function () {}); };
        var sub = function (c) { return api("/comps/" + code + "/" + c + "?pageSize=100&mask.fieldPaths=zz", { method: "GET" }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) {
            return Promise.all((d.documents || []).map(function (x) { return del("/comps/" + code + "/" + c + "/" + x.name.split("/").pop()); }));
        }, function () {}); };
        // Sonucu olan (en az bir turu bitmiş) oda silinmez: onay (double check) için saklanır, yarışma bitmiş sayılır
        var keepDoc = function () {
            return apiAny("/comps/" + code, { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; }).then(function (x) {
                var d = x ? parseDoc(x) : null, R = []; try { R = JSON.parse((d && d.R) || "[]") || []; } catch (e) {}
                if (!d || !R.length) return api("/comps/" + code, { method: "DELETE" });
                if (d.st === "end" && d.fin) return { ok: true };
                R[R.length - 1].f = 1; // son tur final sayılır (birincisi şampiyon)
                var f = { st: "end", fin: 1, R: JSON.stringify(R), pa: 0 };
                return api("/comps/" + code + "?" + Object.keys(f).concat(["ts"]).map(function (k) { return "updateMask.fieldPaths=" + k; }).join("&"), { method: "PATCH", body: JSON.stringify({ fields: cBody(f) }) });
            });
        };
        return Promise.all([sub("p"), sub("w"), sub("m")]).then(keepDoc).then(function (r) {
            if (!r || !r.ok) { if (quiet) return false; say("Oda kapatılamadı" + (r ? " (" + r.status + ")" : "") + ". " + (r && r.status === 403 ? "Firebase kurallarının son halini yayımladığından emin ol." : r && r.status === 429 ? "Firebase günlük kotası dolmuş; yarın tekrar dene." : "Tekrar dene.")); return false; }
            return true;
        }, function () { if (!quiet) say("Oda kapatılamadı: bağlantı hatası."); return false; });
    }
    // Sayfa açılınca: açık odam varsa "Odana dön" kutusu
    function showResume() {
        var box = $("cResume"); if (!box || comp || !signedIn()) { if (box) box.hidden = true; return; }
        var st = null; try { st = JSON.parse(localStorage.getItem(ROOM_KEY) || "null"); } catch (e) {}
        myHostedRooms().then(function (rooms) {
            var pr = rooms[0] ? Promise.resolve(rooms[0]) : !st || !st.c ? Promise.resolve(null)
                : apiAny("/comps/" + st.c, { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
                    if (!d) { forgetRoom(); return null; }
                    var o = parseDoc(d); o.code = st.c; o.up = d.updateTime; o.watch = st.w; return activeComp(o) ? o : (forgetRoom(), null);
                }, function () { return null; });
            return pr.then(function (o) {
                if (!o || comp || closedRooms[o.code]) { box.hidden = true; return; }
                var host = o.host === Account.user().uid;
                box.innerHTML = '<div class="c-res-tx">🔁 <b>' + (host ? "Açık bir odan var" : "Bir odadaydın") + '</b><span>' + esc(o.name || "Ev yarışması") + ' · ' + esc(o.code) + (o.st === "lobby" ? " · başlamayı bekliyor" : o.st === "prep" ? " · " + roundLabel(o) + " hazırlığı" : o.st === "run" ? " · " + roundLabel(o) + " sürüyor" : "") + '</span></div>' +
                    '<div class="c-res-b"><button type="button" class="btn primary" id="cResumeGo">Odana dön →</button>' + (host ? '<button type="button" class="btn sm" id="cResumeClose">🗑 Odayı kapat</button>' : '') + '</div>';
                box.hidden = false;
                $("cResumeGo").onclick = function () { joinComp(o.code, !!o.watch && !host); };
                if (!host && o.st === "run") apiAny("/comps/" + o.code + "/p/" + Account.user().uid, { method: "GET" }).then(function (r) {
                    if (r.ok) return;
                    var g = $("cResumeGo"); if (!g) return;
                    g.textContent = "👁 İzle"; g.onclick = function () { joinComp(o.code, true); };
                    var sp = box.querySelector(".c-res-tx span"); if (sp) sp.textContent += " · tur bitince hazırlıkta geri dönebilirsin";
                }, function () {});
                if ($("cResumeClose")) $("cResumeClose").onclick = function () {
                    var btn = this;
                    ask("“" + esc(o.name || o.code) + "” odası kapatılsın mı? Oda ve içindeki kayıtlar silinir.", "Odayı kapat", true).then(function (go) {
                        if (!go) return;
                        btn.disabled = true; btn.textContent = "Kapatılıyor…";
                        closeRoom(o.code).then(function (ok) { if (ok) { closedRooms[o.code] = 1; forgetRoom(); box.hidden = true; } else { btn.disabled = false; btn.textContent = "🗑 Odayı kapat"; } loadLive(); if (ok) showResume(); });
                    });
                };
            });
        });
    }
    function createComp() {
        if (!signedIn()) { Account.openLogin && Account.openLogin(); return; }
        isOrgUser().then(function (ok) {
            if (!ok) { cMsg("Yalnızca <b>organizatör</b> rolündeki kişiler yarışma kurabilir.", 1); return; }
            cMsg("Kontrol ediliyor…");
            return myHostedRooms().then(function (rooms) {
                if (rooms.length) {
                    cMsg("Zaten açık bir odan var: <b>" + esc(rooms[0].name || rooms[0].code) + "</b>. Önce ona dön ya da kapat.", 1);
                    showResume(); try { $("cJoinCard").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
                    return;
                }
                createCompNow();
            });
        });
    }
    var planRows = [{ e: "333", n: 2 }];
    function renderPlan() {
        var box = $("cPlan"); if (!box) return;
        var tot = planTotal(planRows);
        box.innerHTML = planRows.map(function (r, i) {
            return '<div class="c-pr" data-i="' + i + '"><span class="c-pr-n">' + (i + 1) + '</span><div class="c-pr-ev" role="radiogroup" aria-label="Etkinlik">' +
                EVS.map(function (e) { return '<button type="button" data-e="' + e + '" class="' + (r.e === e ? "on" : "") + '" aria-pressed="' + (r.e === e) + '">' + evName(e) + '</button>'; }).join("") + '</div>' +
                '<div class="c-pr-r"><button type="button" data-d="-1" aria-label="Tur azalt"' + (r.n <= 1 ? " disabled" : "") + '>−</button><b>' + r.n + ' tur</b><button type="button" data-d="1" aria-label="Tur artır"' + (r.n >= 4 || tot >= 12 ? " disabled" : "") + '>+</button></div>' +
                '<button type="button" class="c-pr-x" aria-label="Etkinliği kaldır"' + (planRows.length <= 1 ? " disabled" : "") + '>✕</button></div>';
        }).join("") + '<button type="button" class="c-plan-add" id="cPlanAdd"' + (planRows.length >= 6 || tot >= 12 ? " disabled" : "") + '>＋ Etkinlik ekle</button>';
        var tl = [], k = 0;
        planRows.forEach(function (r) { for (var i = 1; i <= r.n; i++) { k++; tl.push('<span' + (i === r.n ? ' class="f"' : '') + '>' + evName(r.e) + ' · ' + (i === r.n ? "🏆 Final" : "Tur " + i) + '</span>'); } });
        if ($("cPlanTl")) $("cPlanTl").innerHTML = tl.join('<i>→</i>') + ' <i>(' + k + ' tur)</i>';
    }
    function bindPlan() {
        var box = $("cPlan"); if (!box || box.raB) return; box.raB = 1;
        box.addEventListener("click", function (e) {
            var b = e.target.closest("button"); if (!b || b.disabled) return;
            if (b.id === "cPlanAdd") { var last = planRows[planRows.length - 1]; planRows.push({ e: EVS.filter(function (x) { return !planRows.some(function (r) { return r.e === x; }); })[0] || last.e, n: 1 }); renderPlan(); return; }
            var row = b.closest(".c-pr"); if (!row) return; var r = planRows[+row.getAttribute("data-i")];
            if (b.hasAttribute("data-e")) r.e = b.getAttribute("data-e");
            else if (b.hasAttribute("data-d")) r.n = Math.max(1, Math.min(4, r.n + +b.getAttribute("data-d")));
            else if (b.classList.contains("c-pr-x")) planRows.splice(+row.getAttribute("data-i"), 1);
            renderPlan();
        });
        renderPlan();
    }
    function createCompNow() {
            var c = code5(), u = Account.user(), cap = Math.max(8, Math.min(24, Math.round(+($("cCapN") && $("cCapN").value) || +($("cCapR") && $("cCapR").value) || 8)));
            var pl = planRows.length ? planRows : [{ e: "333", n: 1 }], evc = pl[0].e;
            var name = ($("cName").value || "").trim().slice(0, 40) || (myName() + " ev yarışması");
            var f = { host: u.uid, hName: myName(), name: name, cap: cap, ev: evc, round: 0, fin: 0, st: "lobby", scr: "", adv: "", R: "[]", mods: "", plan: pl.map(function (x) { return x.e + ":" + x.n; }).join(",") };
            var evTxt = pl.map(function (x) { return evName(x.e); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(" + ");
            cMsg("Oluşturuluyor…");
            api("/comps?documentId=" + c, { method: "POST", body: JSON.stringify({ fields: cBody(f) }) }).then(function (r) {
                if (!r.ok) throw new Error(r.status);
                // Yeni yarışma duyurusu: sitedeki herkese site içi bildirim (5 dk içinde), bildirim abonelerine telefon bildirimi.
                // Kurallar yarışma başına tek duyuruya ve yalnız oda sahibine izin verir (belge adı comp-KOD).
                api("/broadcasts?documentId=comp-" + c, { method: "POST", body: JSON.stringify({ fields: {
                    text: { stringValue: ("🏠 Yeni ev yarışması: " + name + " (" + evTxt + "). Katılmak için Ev Yarışması sayfasına gel, kod: " + c).slice(0, 200) },
                    pushed: { booleanValue: false }, ts: { timestampValue: new Date().toISOString() } } }) }).catch(function () {});
                joinComp(c);
            }).catch(function (e) { cMsg("Oluşturulamadı (" + esc(e.message) + "). Kurallar yayımlandı mı?", 1); });
    }
    function joinComp(code, watch, watch_retry) {
        code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length !== 5) { cMsg("Yarışma kodu 5 karakter olmalı.", 1); return; }
        if (!signedIn()) { if (!watch) Account.openLogin && Account.openLogin(); else cMsg("Yarışmaları izlemek için giriş yap.", 1); if (watch) return; return; }
        if (!betaOk && !watch_retry) { betaP.then(function () { joinComp(code, watch, true); }); return; }
        if (!betaOk) { cMsg("Yarışmaya katılmak için giriş yap.", 1); return; }
        cMsg(watch ? "Yarışma açılıyor…" : "Bağlanılıyor…");
        var uid = signedIn() ? Account.user().uid : viewerId();
        comp = { code: code, uid: uid, doc: null, players: [], mode: "manual", orig: {}, shownR: -1, local: null, watch: !!watch };
        Promise.all([apiAny(cPath(), { method: "GET" }), apiAny(cPath("/p?pageSize=50"), { method: "GET" })]).then(function (rs) {
            if (!rs[0].ok) throw new Error(rs[0].status === 404 ? "Yarışma bulunamadı" : rs[0].status);
            return Promise.all([rs[0].json(), rs[1].ok ? rs[1].json() : {}]);
        }).then(function (res) {
            comp.doc = parseDoc(res[0]);
            comp.players = parsePlayers(res[1]);
            var mine = myP();
            // Kaydı duran (bağlantısı kopmuş) yarışmacı "İzle" dese bile yarışmacı olarak geri döner
            if (mine) comp.watch = false;
            if (comp.watch) return null;
            if (banned(uid)) throw new Error("Bu yarışmadan çıkarıldın.");
            if (!mine && comp.players.length >= comp.doc.cap) throw new Error("Yarışma dolu (" + comp.doc.cap + " kişi)");
            comp.mode = baseMode();
            if (!mine && comp.doc.st === "run") throw new Error("Tur sürüyor: çözümler sırasında katılım kapalı. Bir sonraki turun hazırlık süresinde girebilirsin; şimdilik 👁 İzle ile takip edebilirsin.");
            return mine ? null : mePatch({ name: myName(), mode: comp.mode, t: "", rnd: 0 }).then(function (r) { if (!r.ok) throw new Error(r.status); });
        }).then(function () {
            try { history.replaceState(null, "", (comp.watch ? "?izle=" : "?ev=") + code); } catch (e) {}
            rememberRoom(code, comp.watch); if ($("cResume")) $("cResume").hidden = true;
            $("cLobby").hidden = true; $("cRoom").hidden = false; cMsg("");
            document.body.classList.add("c-in-room");
            try { $("akComp").scrollIntoView({ block: "start" }); } catch (e) {}
            comp.chat = []; comp.chatKey = null; chatUi(); compPoll(); heartbeat(); chatLoad(true);
            startPoll(); liveStart();
            clearInterval(hbT); hbT = setInterval(function () { if (document.visibilityState === "visible") heartbeat(); }, HB_MS);
            clearInterval(comp.cdT); comp.cdT = setInterval(function () { if (comp && comp.doc && comp.doc.st === "run") { renderNow(); checkTimeout(); } else if (comp && comp.doc && comp.doc.st === "prep") { renderNow(); checkPrep(); } }, 1000);
        }).catch(function (e) { comp = null; cMsg(esc(e.message), 1); });
    }
    function leaveComp(keep) {
        if (window.raLive) { window.raLive(null); window.raDnd(false); }
        if (mag.on) magToggle(false); mag.tried = false; // odadan çıkınca sensörleri kapat
        if (window.HwTimer) HwTimer.stop(); hw.auto = false;
        clearInterval(compPollT); clearInterval(hbT); if (comp) { clearInterval(comp.cdT); if (comp.liveStop) comp.liveStop(); }
        // Odadan çıkan son kişiysen oda kapanır (bitmemiş tur yüzünden boş oda açık kalmasın)
        // (yerel liste eski olabilir: sunucudaki yarışmacı listesine bakılır)
        if (comp && !comp.watch && !comp.closing && myP()) (function (lc, me, own) {
            apiAny("/comps/" + lc + "/p?pageSize=50&mask.fieldPaths=zz", { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; }).then(function (pd) {
                var others = pd ? (pd.documents || []).filter(function (x) { return x.name.split("/").pop() !== me; }).length : 1;
                if (others) return api("/comps/" + lc + "/p/" + me, { method: "DELETE" }).catch(function () {});
                closedRooms[lc] = 1; forgetRoom(); if ($("cResume")) $("cResume").hidden = true;
                return own ? closeRoom(lc, true) : closeEmpty(lc);
            }).then(function () { setTimeout(loadLive, 300); });
        })(comp.code, comp.uid, isOwner());
        // keep: yarışmacı kendi çıktıysa ya da bağlantısı koptuysa "Odana dön" ile geri gelebilsin
        var was = comp && !comp.watch;
        comp = null; closeFinal(); document.body.classList.remove("c-in-room"); if (!(keep && was)) forgetRoom();
        try { history.replaceState(null, "", location.pathname); } catch (e) {}
        $("cLobby").hidden = false; if (streamOn()) setStream(false); $("cRoom").hidden = true; $("cType").hidden = true; $("akPad").hidden = true;
        setScramble(""); loadLive(); setTimeout(showResume, 300);
    }
    function parsePlayers(d) {
        return ((d && d.documents) || []).map(function (x) { var o = parseDoc(x); o.uid = x.name.split("/").pop(); if (x.updateTime) o.up = x.updateTime; return o; });
    }
    // Canlı dinleme varsa yalnız ondan gelen veri kullanılır; yoksa REST ile yavaş yoklama (yedek)
    function compPoll() {
        if (!comp) return;
        if (comp.live) {
            // Canlı dinleme bazen (özellikle iPhone Safari'de) hata vermeden donuyor. Kendi kalp atışımız 20 sn içinde
            // dinlemeden geri gelmediyse donmuş say, yeniden kur; o arada REST'le oku. Oyuncuları yoklamak kişi sayısının
            // karesiyle büyür, bu yol kişi başı kalp atışı başına 1 okuma
            var hb = comp.hbSent, now = Date.now();
            if (hb && !comp.noEcho && !(comp.hbEcho >= hb.ms) && now - hb.at > 20000 && now - (comp.rsAt || 0) > 120000) {
                var code0 = comp.code;
                try { comp.live(); } catch (e) {}
                comp.live = null; comp.hbSent = null; comp.rsAt = now;
                setTimeout(function () { if (comp && comp.code === code0 && !comp.live) liveStart(); }, 2500);
                compPoll();
                return;
            }
            applyComp(comp.doc, comp.players);
            return;
        }
        // canlı dinleme yoksa: oda belgesi her yoklamada (1 okuma); yarışmacı listesi (kişi başı 1 okuma)
        // yalnız oda belgesi değiştiyse ya da 20 sn geçtiyse okunur
        var code1 = comp.code;
        apiAny(cPath(), { method: "GET" }).then(function (r0) {
            if (!r0.ok) throw new Error(r0.status);
            return r0.json();
        }).then(function (d0) {
            if (!comp || comp.live || comp.code !== code1) return;
            var t = Date.now(), changed = d0.updateTime !== comp.docUT;
            comp.docUT = d0.updateTime;
            if (!changed && comp.players && t - (comp.pT || 0) < 60000) { applyComp(parseDoc(d0), comp.players); return; }
            comp.pT = t;
            return apiAny(cPath("/p?pageSize=50"), { method: "GET" }).then(function (r1) { return r1.ok ? r1.json() : {}; }).then(function (pd) {
                if (!comp || comp.live || comp.code !== code1) return;
                applyComp(parseDoc(d0), parsePlayers(pd));
            });
        }).catch(function () {});
    }
    function applyComp(d, players) {
            if (!comp || !d) return;
            var prev = comp.prevDoc || {};
            comp.prevDoc = d; comp.doc = d; comp.players = players || [];
            if (comp.closing) return;
            if (!comp.watch && (!myP() || banned(comp.uid)) && prev.host) { var bn = banned(comp.uid); leaveComp(!bn); cMsg(bn ? "Yarışmadan çıkarıldın." : "Bağlantın koptuğu (sayfa kapandı ya da arka plana alındı) için odadan çıkarıldın. Bir sonraki turun hazırlık süresinde <b>Odana dön</b> ile geri dönebilirsin.", 1); return; }
            // sunucuda daha fazla süre varsa (ör. süre dolunca yazılan DNF) yerel kopyayı bırak
            var mp = myP(); if (comp.local && mp && timesOf(mp).length >= comp.local.t.length) comp.local = null;
            // izleyici sayısı (ucuz sayım sorgusu) ve oda yöneticisi için bağlantı durumu: 60 sn'de bir (okuma kotası)
            // okuma kotası: oda yöneticisinin bağlantı kontrolü (kişi başı 1 okuma) 2 dk'da, izleyici sayımı 3 dk'da bir
            if (!comp.cT || Date.now() - comp.cT > 180000) {
                comp.cT = Date.now();
                countFresh(comp.code).then(function (n) {
                    if (!comp) return; n = Math.max(0, n - comp.players.length);
                    comp.watchers = n; var w = $("cWatch"); if (w) { w.innerHTML = ic("eye") + n; w.title = n + " kişi izliyor"; }
                });
            }
            if (!comp.wT || Date.now() - comp.wT > 120000) {
                comp.wT = Date.now();
                if (isHost()) apiAny(cPath("/w?pageSize=60"), { method: "GET" }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (wd) {
                    if (!comp) return; comp.seen = {};
                    // Kimsenin telefon saatine güvenmeden: kayıtların sunucu yazılma anı (updateTime), en yeni kayda göre
                    // ne kadar eski olduğu ölçülür ve bu cihazın saatine çevrilir. (Saati ileri olan oda sahibi herkesi
                    // "bağlantısı koptu" sanıp odadan atabiliyordu; saati geri olan yarışmacı da sürekli atılıyordu.)
                    var docs = wd.documents || [], ref = 0, nowL = Date.now();
                    docs.forEach(function (x) { ref = Math.max(ref, Date.parse(x.updateTime || "") || 0); });
                    docs.forEach(function (x) { var u = Date.parse(x.updateTime || "") || 0; comp.seen[x.name.split("/").pop()] = u && ref ? nowL - (ref - u) : 0; });
                    comp.players.forEach(function (p) { if (comp.seen[p.uid] == null) comp.seen[p.uid] = 0; });
                    // Odadan otomatik çıkarma:
                    //  - Chrome'u / sekmeyi kapatan: kalp atışı kaydı silinir → 15 sn içinde geri gelmezse çıkarılır
                    //  - arka plana alan ya da bağlantısı kopan: kalp atışı 75 sn'den eskiyse çıkarılır
                    comp.ever = comp.ever || {}; comp.gone = comp.gone || {}; comp.noHb = comp.noHb || {};
                    if (isOwner() || isHost()) comp.players.forEach(function (p) {
                        if (p.uid === comp.uid || p.uid === comp.doc.host) return;
                        var t = comp.seen[p.uid], now = Date.now(), kick = false;
                        if (t > 0) { comp.ever[p.uid] = 1; delete comp.gone[p.uid]; delete comp.noHb[p.uid]; kick = now - t > FRESH_MS; }
                        else if (comp.ever[p.uid]) { if (!comp.gone[p.uid]) comp.gone[p.uid] = now; else kick = now - comp.gone[p.uid] > 15000; }
                        else if (p.ts && now - (Date.parse(p.up || p.ts) || now) > 180000 && (comp.noHb[p.uid] = (comp.noHb[p.uid] || 0) + 1) >= 2) kick = true; // hiç kaydı yok ve 3 dk'dır ses yok (iki kontrol üst üste)
                        if (kick) { delete comp.gone[p.uid]; delete comp.ever[p.uid]; api(cPath("/p/" + p.uid), { method: "DELETE" }).catch(function () {}); }
                    });
                    comp.tableHtml = ""; renderComp();
                }, function () {});
            }
            autoDq(); selfDq();
            if (!comp.live || comp.chatPoll) { comp.pn = (comp.pn || 0) + 1; if (comp.pn % 2 === 1) chatLoad(); else renderChat(); }
            chatUi();
            comp.mode = baseMode();
            // tur ya da durum değişti: sıradaki karıştırmayı göster
            if (prev.round !== d.round || prev.st !== d.st) {
                comp.local = null; comp.orig = {}; comp.editIdx = null; nextScramble(true);
                // Başka bir yönetici (sahip / moderatör) yeni turu başlattıysa: öndeki sonuç penceresi ve
                // "yeni tur / yarışmayı bitir" soruları eskide kalmasın
                if (prev.st && d.st !== "end") { closeFinal(); if (comp.askRound) { comp.askRound = false; askClose(); } }
                if (prev.st && prev.st !== d.st && d.st === "prep" && comp.startedByMe !== d.round) flashMsg((d.fin ? "🏆 Final turu" : "Tur " + d.round) + " başladı: hazırlık süresi işliyor.");
            }
            if (isHost() && d.st === "run") autoEnd();
            // yönetici: sıradaki turun karıştırmalarını arka planda hazırla
            if (isHost() && (d.st === "lobby" || d.st === "end") && window.Karistirma) { var wp = parsePlan(d), wx = wp && planAt(wp, (d.round || 0) + 1), we = wx ? wx.e : evKey(d.ev); Karistirma.warm(we === "333oh" ? "333" : we); }
            checkPrep();
            checkTimeout();
            if (d.st === "end" && comp.shownR !== d.round + ":" + d.fin) { comp.shownR = d.round + ":" + d.fin; showRoundResults(lastRound()); }
            renderComp();
    }
    /* --- canlı dinleme (Firestore SDK): yalnız değişen belgeler okunur --- */
    function snapObj(s) {
        var o = {}, x = s.data() || {};
        Object.keys(x).forEach(function (k) { var v = x[k]; o[k] = v && typeof v.toDate === "function" ? v.toDate().toISOString() : v; });
        return o;
    }
    function liveStart() {
        if (!comp || !(window.Account && Account.firestore)) return;
        var code = comp.code;
        Account.firestore().then(function (F) {
            if (!comp || comp.code !== code) return;
            var fs = F.fs, db = F.db, got = { d: null, p: null }, subs = [];
            var stop = function () { subs.forEach(function (u) { try { u(); } catch (e) {} }); };
            var fail = function () { stop(); if (comp && comp.code === code) { comp.live = null; startPoll(); } };
            var push = function () { if (comp && comp.code === code && got.d && got.p) { comp.live = stop; applyComp(got.d, got.p); } };
            subs.push(fs.onSnapshot(fs.doc(db, "comps", code), function (snap) {
                // Önbellekten gelen "yok" (bağlantı yok / henüz sunucudan gelmedi) silinme sayılmaz
                if (!snap.exists() && snap.metadata && snap.metadata.fromCache) return;
                if (!snap.exists()) { if (comp && comp.code === code && !comp.closing) { stop(); comp.live = null; leaveComp(); cMsg("Yarışma silindi.", 1); } return; }
                got.d = snapObj(snap); push();
            }, fail));
            subs.push(fs.onSnapshot(fs.collection(db, "comps", code, "p"), function (qs) {
                got.p = qs.docs.map(function (x) { var o = snapObj(x); o.uid = x.id; return o; }); push();
            }, fail));
            // kendi kalp atışımız: dinlemenin donup donmadığını compPoll buna bakarak anlar
            subs.push(fs.onSnapshot(fs.doc(db, "comps", code, "w", viewerId()), function (snap) {
                var x = snap.exists() ? snap.data() : null;
                if (comp && comp.code === code && x && x.ts && x.ts.toMillis) comp.hbEcho = x.ts.toMillis();
            }, function () { if (comp && comp.code === code) comp.noEcho = true; }));
            subs.push(fs.onSnapshot(fs.query(fs.collection(db, "comps", code, "m"), fs.orderBy("ts", "desc"), fs.limit(40)), function (qs) {
                if (!comp || comp.code !== code) return;
                comp.chat = qs.docs.map(function (x) { var o = snapObj(x); o.id = x.id; return o; }).reverse(); renderChat();
            }, function () { if (comp && comp.code === code) { comp.chatPoll = true; chatLoad(true); } }));
            comp.liveStop = stop;
        }, function () {});
    }
    function startPoll() {
        clearInterval(compPollT);
        compPollT = setInterval(function () { if (document.visibilityState === "visible") compPoll(); }, comp && comp.watch ? 10000 : 6000);
    }
    // Son 75 sn'de kalp atışı yazan (açık) cihaz sayısı — tek okuma sayılan sayım sorgusu
    function countFresh(code) {
        var body = { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: "w" }], where: { fieldFilter: { field: { fieldPath: "ts" }, op: "GREATER_THAN", value: { timestampValue: new Date(Date.now() - FRESH_MS).toISOString() } } } }, aggregations: [{ alias: "n", count: {} }] } };
        return apiAny("/comps/" + code + ":runAggregationQuery", { method: "POST", body: JSON.stringify(body) }).then(function (r) { return r.ok ? r.json() : []; }).then(function (a) {
            var x = a && a[0] && a[0].result && a[0].result.aggregateFields && a[0].result.aggregateFields.n; return x ? +x.integerValue : 0;
        }, function () { return 0; });
    }
    function countDocs(path) {
        var parts = path.split("/"), coll = parts.pop(), parent = parts.join("/");
        var body = { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: coll }] }, aggregations: [{ alias: "n", count: {} }] } };
        return apiAny(parent + ":runAggregationQuery", { method: "POST", body: JSON.stringify(body) }).then(function (r) { return r.ok ? r.json() : []; }).then(function (a) {
            var x = a && a[0] && a[0].result && a[0].result.aggregateFields && a[0].result.aggregateFields.n; return x ? +x.integerValue : 0;
        }, function () { return 0; });
    }
    function nextScramble(force) {
        if (!comp) return;
        var n = myTimes().length, list = scrList();
        if (comp.doc.st === "run" && eligible(comp.uid) && n < NS() && list[n]) { if (force || scr !== list[n]) setScramble(list[n]); }
        else if (force) setScramble("");
        renderModeUi();
    }
    /* --- süre kaydı --- */
    function compDone(ms) {
        if (tab !== "comp" || !comp || !compCanSolve()) return;
        var t = myTimes(), tt = myTT().slice(0, t.length); t.push(ms); comp.orig[t.length - 1] = ms;
        while (tt.length < t.length - 1) tt.push(0);
        tt.push(Date.now());
        comp.local = { rnd: comp.doc.round, t: t, tt: tt };
        window.raPracticed && window.raPracticed();
        // giriş yöntemi sayacı (admin istatistiği): mıknatıs timer mı, elle mi
        try { var cst = JSON.parse(localStorage.getItem(STATS_KEY) || "{}") || {}; cst.inp = cst.inp || {}; var ik = comp.mode === "timer" ? "mag" : comp.mode === "bt" ? "bt" : "man"; cst.inp[ik] = (cst.inp[ik] || 0) + 1; localStorage.setItem(STATS_KEY, JSON.stringify(cst)); } catch (e) {}
        mePatch({ name: myName(), mode: comp.mode, t: t.join(","), tt: tt.join(","), rnd: comp.doc.round }).then(compPoll);
        renderComp();
        if (isDq(t)) { selfDq(); return; }
        // akıllı küp: sıradaki karıştırma takibe alınır (son süre ekranda kalır)
        if (comp.mode === "bt") { var nl = scrList()[t.length]; if (nl && t.length < NS()) setScramble(nl, true); }
    }
    function compSetDnf(i, on) {
        var t = myTimes(); if (i < 0 || i >= t.length) return;
        if (isDq(t) && t.length >= NS() && comp.dqSaid === comp.doc.round) return; // tur için diskalifiye: süreler kilitli
        if (on) { if (t[i] < DNF) comp.orig[i] = t[i]; t[i] = DNF; }
        else if (comp.orig[i]) t[i] = comp.orig[i]; else return;
        comp.local = { rnd: comp.doc.round, t: t, tt: myTT() };
        mePatch({ t: t.join(","), rnd: comp.doc.round }).then(compPoll);
        renderComp(); selfDq();
    }
    function setMode(m) {
        if (!comp || phase === "solving") return;
        comp.mode = m; comp.modeLocked = true;
        mePatch({ name: myName(), mode: m, t: myTimes().join(","), rnd: (comp.doc && comp.doc.round) || 0 }).then(function () { comp && (comp.modeLocked = false); });
        nextScramble(true); renderComp();
    }
    function renderModeUi() {
        if (!comp) return;
        var can = compCanSolve();
        $("akPad").hidden = !(tab === "comp" && comp.mode === "timer" && can);
        $("cType").hidden = !(tab === "comp" && (can || comp.editIdx != null || mag.on || !!hwKind() || cubeMode()));
        magBind();
        if (window.HwTimer && !hw.auto && !$("cType").hidden) { hw.auto = true; hwInit(); HwTimer.auto(); }
        // mıknatıs seçiliyse odaya girince sensörü başlatmayı dene (iPhone dokunuş ister: kutuda "dokun" yazar)
        if (inPref() === "magnet" && !mag.on && !mag.tried && !$("cType").hidden) { mag.tried = true; magToggle(true, true); }
        applyInput();
        var ok = $("cTypeOk"); if (ok) { ok.textContent = "✓"; ok.title = comp.editIdx != null ? "Düzenlemeyi kaydet" : "Kaydet"; }
        renderHint();
    }
    /* --- klavye / dokunma süresi (yalnız yarışmada "timer" modu) --- */
    var holdT = 0;
    function manualOn() { return false; } // yarışmada timer kapalı: süre yalnızca elle yazılır
    function manualDown() {
        if (!manualOn()) return;
        if (phase === "solving") { manualStop(); return; }
        if (phase === "idle" || phase === "done") { phase = "holding"; holdT = now(); $("akTime").textContent = fmt(0); miniShow("hold"); renderHint(); }
    }
    function manualUp() {
        if (phase !== "holding") return;
        if (now() - holdT < 300) { phase = "idle"; miniHide(); renderHint(); return; }
        phase = "solving"; t0 = now(); moves = []; st = null; startTick(); miniShow("run"); renderHint();
    }
    function manualStop() {
        var t = Math.round(now() - t0); stopTick(); phase = "done";
        setLast(t, false); miniShow("done"); renderHint(); compDone(t);
    }
    document.addEventListener("keydown", function (e) {
        if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        if (!manualOn()) return;
        if (e.code === "Space") { e.preventDefault(); if (!e.repeat) manualDown(); }
        else if (phase === "solving") { e.preventDefault(); manualStop(); }
    });
    document.addEventListener("keyup", function (e) { if (e.code === "Space" && phase === "holding") { e.preventDefault(); manualUp(); } });
    /* --- mıknatıs timer (ZKT tarzı): telefonun pusulası/manyetometresiyle --- */
    var mag = { on: false, raf: 0 };
    var MAG_TXT = { white: "Küpü telefonun üstüne koy", orange: "Bekle… küpü oynatma (1 sn)", green: "Hazır! Küpü kaldırınca süre başlar", clear: "Küpü kaldır, karıştır ve tekrar telefona koy", running: "Çözülüyor… bitince küpü masaya bırak", done: "Kaydedildi ✓" };
    // (kutu yalnız durum gösterir; başlatma/durdurma mıknatıs ve titreşimle)
    function magPaint(st) {
        var box = $("cMagBox"); if (!box) return;
        var can = compCanSolve();
        // ayar yapılmadan mıknatısla çözüm yok
        var noCal = !!(window.MagnetTimer && mag.on && MagnetTimer.source() && !MagnetTimer.hasCal());
        if (window.MagnetTimer && mag.on) { MagnetTimer.arm(can && !noCal); st = MagnetTimer.state(); }
        var cls = st === "off" ? "wait" : (!can || noCal) && st !== "running" && st !== "done" ? "wait" : st === "clear" ? "white" : st;
        if (noCal && st !== "off") {
            box.className = "c-mag-box wait";
            $("cMagS").textContent = "Önce mıknatıs ayarını yap (aşağıda)"; magCubeUi(); return;
        }
        magCubeUi();
        box.className = "c-mag-box " + cls;
        if (st === "off") {
            var ios = window.MagnetTimer && MagnetTimer.needsTap();
            $("cMagS").innerHTML = mag.err === "perm" ? (ios ? '<span class="c-mag-perm"><b>İzin verilmedi.</b> iPhone izin penceresini bu oturumda tekrar göstermiyor. Safari sekmesini kapatıp siteyi yeniden aç ve <b>İzin Ver</b>\'e dokun. Pencere hiç çıkmazsa: <b>Ayarlar › Safari › Gelişmiş › Web Sitesi Verileri</b>\'nden rubikacademy.fun\'u sil (eski iOS\'ta: Ayarlar › Safari › Hareket ve Yön Erişimi\'ni aç).</span>' : 'Sensör izni verilmedi. Tarayıcı ayarlarından hareket/yön iznine izin ver.') + '<br><button type="button" id="cMagGo">Tekrar dene</button>'
                : mag.err === "nosensor" ? 'Bu cihaz ya da tarayıcı pusula sensörünü vermiyor. Telefonda Chrome (Android) ya da Safari (iPhone) kullan.<br><button type="button" id="cMagGo">Tekrar dene</button>'
                : (ios ? 'iPhone\'da hareket ve yön sensörü için izin gerekiyor' : 'Sensör kapalı') + '<br><button type="button" id="cMagGo">🧲 ' + (ios ? "Sensöre izin ver" : "Sensörü başlat") + '</button>';
            // izin isteği dokunuşun içinde, ilk iş olarak yapılmalı (iPhone)
            $("cMagGo").onclick = function () { mag.err = ""; magToggle(true); applyInput(); };
        } else $("cMagS").textContent = cls === "wait" ? "Sıradaki karıştırmayı bekle" : (MAG_TXT[st] || "");
        if (st !== "running") cancelAnimationFrame(mag.raf);
    }
    function magTick() { $("cMagT").textContent = fmt(MagnetTimer.elapsed()); mag.raf = requestAnimationFrame(magTick); }
    function magEvent(type, data) {
        if (type === "state") { magPaint(data); if (data === "white" || data === "orange" || data === "green" || data === "clear") $("cMagT").textContent = fmt(0); }
        else if (type === "start") { cancelAnimationFrame(mag.raf); magTick(); }
        else if (type === "stop") {
            cancelAnimationFrame(mag.raf); $("cMagT").textContent = fmt(data);
            if (compCanSolve()) { comp.mode = "timer"; compDone(data); }
            setTimeout(function () { MagnetTimer.reset(); }, 1800);
        }
        else if (type === "error") {
            mag.err = data;
            if (data === "needtap" || data === "perm") return; // kutu "kapalı" olarak izin tuşuyla çizilir
            $("cMagS").textContent = data === "perm" ? "Sensör izni verilmedi. Tarayıcı ayarlarından hareket/yön iznine izin ver." : "Bu cihaz ya da tarayıcı pusula sensörünü vermiyor. Telefonda Chrome (Android) ya da Safari (iPhone) kullan.";
            $("cMagBox").className = "c-mag-box wait";
        }
    }
    // Süre giriş yöntemi: "manual" (elle) ya da "magnet" (mıknatıs timer); ⚙️ menüsünden seçilir, cihazda hatırlanır
    function inPref() { try { var v = localStorage.getItem("ra-ev-input"); return v === "magnet" || v === "stackmat" || v === "gan" || v === "cube" ? v : "manual"; } catch (e) { return "manual"; } }
    // akıllı küp (Bluetooth) yalnız 3x3 yarışmada
    function cubeMode() { return inPref() === "cube" && !!(comp && comp.doc && evKey(comp.doc.ev) === "333"); }
    function baseMode() { return cubeMode() ? "bt" : "manual"; }
    function cubePaint(h) {
        var box = $("cCubeBox"); if (!box) return;
        if (!conn) {
            box.className = "c-mag-box wait"; $("cCubeT").textContent = "0.00"; $("cCubeName").textContent = "🧊 Akıllı küp";
            $("cCubeS").innerHTML = supported() ? "Bağlı değil" : "Bu tarayıcı Bluetooth desteklemiyor (Chrome / Edge kullan).";
            $("cCubeGo").hidden = !supported(); $("cCubeOff").hidden = true; if ($("cCubeRs")) $("cCubeRs").hidden = true; return;
        }
        $("cCubeGo").hidden = true; $("cCubeOff").hidden = false; if ($("cCubeRs")) $("cCubeRs").hidden = phase === "solving";
        $("cCubeName").textContent = "🧊 " + ((conn && conn.deviceName) || "Akıllı küp");
        var can = compCanSolve();
        box.className = "c-mag-box " + (phase === "solving" ? "running" : !can ? "wait" : phase === "ready" ? "green" : "white");
        if (phase !== "solving") $("cCubeT").textContent = $("akTime").textContent;
        $("cCubeS").innerHTML = !can && phase !== "solving" ? (phase === "done" ? "Kaydedildi ✓ · sıradaki karıştırmayı bekle" : "Sıradaki karıştırmayı bekle") : (h || "");
    }
    function setPref(v) { try { localStorage.setItem("ra-ev-input", v); } catch (e) {} }
    /* --- donanım timer (kablolu Stackmat / GAN akıllı timer): js/hw-timer.js --- */
    var hw = { bound: false, auto: false, st: {}, saved: 0 };
    function hwKind() { var v = inPref(); return v === "stackmat" || v === "gan" ? v : ""; }
    function hwPaint() {
        var box = $("cHwBox"); if (!box || !window.HwTimer) return;
        var k = hwKind(), on = k && HwTimer.connected(k), can = compCanSolve();
        var s = hw.st[k] || {};
        box.className = "c-mag-box " + (!on ? "wait" : HwTimer.running() ? "running" : can ? "green" : "white");
        var inf = k === "gan" && HwTimer.info ? HwTimer.info() : {};
        // bağlı akıllı timer'ın adı ve (destekliyorsa) pili
        $("cHwName").textContent = k === "gan" ? (on && inf.name ? "📶 " + inf.name + (inf.batt != null ? " · 🔋 %" + inf.batt : "") : "📶 Akıllı timer") : "⏱️ Kablolu timer";
        $("cHwS").innerHTML = !on ? esc(s.msg || (k === "gan" ? "Bağlı değil" : "Kapalı")) : HwTimer.running() ? "Çözülüyor…" : hw.saved && Date.now() - hw.saved < 2500 ? "Kaydedildi ✓" : can ? "Hazır: timer'ı başlat, süre kendiliğinden kaydedilir" : "Sıradaki karıştırmayı bekle";
        $("cHwGo").hidden = !!on || (k === "stackmat" && HwTimer.listening());
        $("cHwGo").textContent = k === "gan" ? "📶 Timer'a bağlan" : "🎙️ Kablolu timer'ı dinle";
        // bağlı akıllı timer kartı: ad, marka, pil, durum ve "Bağlantıyı kes" (Trainer'daki Bluetooth küp kartı gibi)
        var dv = $("cHwDev");
        if (!dv && $("cHwHelp")) { dv = document.createElement("div"); dv.id = "cHwDev"; dv.className = "c-hw-dev"; $("cHwHelp").parentNode.insertBefore(dv, $("cHwHelp")); }
        if (dv) {
            dv.hidden = !(k === "gan" && on);
            if (!dv.hidden) {
                dv.innerHTML = '<span class="c-hw-dot"></span><span class="c-hw-di"><b>' + esc(inf.name || "Akıllı timer") + '</b><small>' + "GAN Smart Timer" + (inf.batt != null ? " · 🔋 %" + inf.batt : "") + ' · bağlı</small></span><span class="c-hw-btns">' + '<button type="button" class="c-hw-off" id="cHwOff">Bağlantıyı kes</button></span>';
                $("cHwOff").onclick = function () { HwTimer.disconnect && HwTimer.disconnect(); hwPaint(); };
            }
        }
        $("cHwHelp").innerHTML = k === "gan" && on ? '<span class="c-hw-sig">Son sinyal: <code>' + esc(inf.last || "henüz yok (timer'ı başlatıp durdur)") + '</code></span>' : (k === "gan" ? "Desteklenenler: <b>GAN Smart Timer</b>, <b>GAN Halo</b>. Timer'ı aç, <b>Bağlan</b>'a dokun ve listeden seç. Bir kez eşleştikten sonra sonraki girişlerde kendiliğinden bağlanır; timer durunca süre otomatik kaydedilir. " +
                "<br>Bluetooth için Android'de ya da bilgisayarda <b>Chrome</b> gerekir (iPhone'da Safari desteklemez, <b>Bluefy</b> tarayıcısı kullan). MoYu, QiYi ve diğer markalar Bluetooth protokollerini yayımlamadığı için bu listede yok: timer'ında <b>veri çıkışı</b> varsa <b>Kablolu timer</b> seçeneğiyle bağla."
            : "Veri çıkışı olan her timer çalışır (SpeedStacks Gen 2–5, MoYu, YJ ve Stackmat uyumlu diğerleri). Timer'ın <b>veri çıkışını</b> (3,5 mm) ses kablosuyla telefonun ya da bilgisayarın <b>mikrofon girişine</b> tak (telefonda 4 kutuplu TRRS adaptör gerekir). Mikrofon izni ver; timer açılınca kendiliğinden algılanır, durunca süre otomatik kaydedilir.");
    }
    function hwEvent(type, d) {
        if (type === "status") { hw.st[d.kind] = d; hwPaint(); return; }
        if (type === "info") { hwPaint(); return; }
        if (type === "detected") {
            // timer bağlanınca giriş yöntemi kendiliğinden ona geçer
            if (comp && inPref() !== d) { setPref(d); applyInput(); flashMsg(d === "gan" ? "📶 Akıllı timer algılandı: süreler otomatik girilecek." : "⏱️ Kablolu timer algılandı: süreler otomatik girilecek."); }
            hwPaint(); return;
        }
        if (!hwKind()) return;
        if (type === "tick") { var el = $("cHwT"); if (el) el.textContent = fmt(d); }
        else if (type === "start" || type === "reset" || type === "ready") hwPaint();
        else if (type === "stop") {
            $("cHwT").textContent = fmt(d);
            if (compCanSolve() && d > 0) { comp.mode = "timer"; compDone(d); hw.saved = Date.now(); }
            else flashMsg("Süre kaydedilmedi: şu an sıradaki karıştırma bekleniyor.");
            hwPaint(); setTimeout(hwPaint, 2600);
        }
    }
    function hwInit() {
        if (!window.HwTimer || hw.bound || !$("cHwGo")) return; hw.bound = true;
        HwTimer.on(hwEvent);
        $("cHwGo").onclick = function () { var k = hwKind(); if (k) HwTimer.connect(k).then(hwPaint); };
    }
    function magToggle(on, quiet) {
        if (!window.MagnetTimer) return;
        if (on === mag.on) return;
        mag.on = on;
        if (on) { MagnetTimer.start(magEvent, quiet).then(function (ok) { if (!ok) { mag.on = false; magPaint("off"); } }); barLoop(); }
        else { MagnetTimer.stop(); cancelAnimationFrame(mag.raf); }
        // çözüm sırasında ekran kararmasın
        try {
            if (on && navigator.wakeLock) navigator.wakeLock.request("screen").then(function (l) { mag.lock = l; }).catch(function () {});
            else if (!on && mag.lock) { mag.lock.release(); mag.lock = null; }
        } catch (e) {}
    }
    // Hangi giriş görünür: mıknatıs seçiliyken süre kutusu gizli (son süreyi düzenlerken elle giriş görünür)
    function applyInput() {
        if (!$("cMag")) return;
        var editing = !!(comp && comp.editIdx != null);
        var magMode = inPref() === "magnet" && !editing, hwMode = !!hwKind() && !editing, cbMode = cubeMode() && !editing;
        $("cMag").hidden = !magMode; $("cManual").hidden = magMode || hwMode || cbMode;
        if ($("cCube")) $("cCube").hidden = !cbMode;
        if (comp && phase !== "solving") { var bm = baseMode(); if (comp.mode !== bm && (bm === "bt" || comp.mode === "bt")) comp.mode = bm; }
        if (cbMode) cubePaint($("akHint").innerHTML);
        Array.prototype.forEach.call(document.querySelectorAll('#cInMenu [data-in="cube"]'), function (b) { b.hidden = !!(comp && comp.doc && evKey(comp.doc.ev) !== "333"); });
        if ($("cHw")) { $("cHw").hidden = !hwMode; if (hwMode) { hwInit(); if (hwKind() === "stackmat" && !HwTimer.listening()) HwTimer.connect("stackmat").then(hwPaint); hwPaint(); } }
        Array.prototype.forEach.call(document.querySelectorAll("#cInMenu [data-in]"), function (b) { var on = b.getAttribute("data-in") === inPref(); b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); });
        if (!magMode && mag.on && inPref() !== "magnet") magToggle(false);
        if (magMode) magPaint(mag.on ? MagnetTimer.state() : "off");
    }
    function magBind() {
        if (!$("cInBtn") || $("cInBtn").bound) return; $("cInBtn").bound = 1;
        var menu = $("cInMenu");
        $("cInBtn").onclick = function (e) { e.stopPropagation(); menu.hidden = !menu.hidden; this.setAttribute("aria-expanded", menu.hidden ? "false" : "true"); };
        document.addEventListener("click", function (e) { if (!menu.hidden && !e.target.closest("#cInMenu")) { menu.hidden = true; $("cInBtn").setAttribute("aria-expanded", "false"); } });
        Array.prototype.forEach.call(menu.querySelectorAll("[data-in]"), function (b) {
            b.onclick = function () {
                var v = b.getAttribute("data-in");
                setPref(v);
                menu.hidden = true; $("cInBtn").setAttribute("aria-expanded", "false");
                if (window.HwTimer && v !== "stackmat") HwTimer.stop("stackmat"); // mikrofonu boşuna açık tutma
                if (v === "magnet") magToggle(true); // dokunuşla başlat (iPhone izni)
                applyInput(); if (comp && comp.doc) nextScramble(true);
            };
        });
        // Süre yalnız mıknatıs/titreşimle başlar ve durur: kutuya dokunmak bir şey yapmaz
        $("cMagCal").onclick = function () { openCal(); };
        if ($("cMagCalGo")) $("cMagCalGo").onclick = function () { openCal(); };
    }
    // Kayıtlı küpler: hangisiyle çözdüğünü seç ya da yeni küp ayarla
    function magCubeUi() {
        var el = $("cMagCube"); if (!el || !window.MagnetTimer) return;
        var list = mag.on ? MagnetTimer.cubes() : [], cur = MagnetTimer.cube();
        el.hidden = !list.length;
        var key = list.join("|") + "#" + cur; if (el.dataset.k === key) return; el.dataset.k = key;
        el.innerHTML = '<span>🧲 Küp</span><select id="cMagSel" aria-label="Küp">' + list.map(function (n) { return '<option' + (n === cur ? " selected" : "") + '>' + esc(n) + '</option>'; }).join("") + '</select>' +
            '<button type="button" class="c-linkbtn" id="cMagRe">Yeniden ayarla</button><button type="button" class="c-linkbtn" id="cMagNew">+ Yeni küp</button>' +
            '<label class="c-mag-sens">Durdurma <select id="cMagSens" aria-label="Titreşimle durdurma hassasiyeti"><option value="1">Az hassas</option><option value="2">Normal</option><option value="3">Çok hassas</option></select></label>';
        $("cMagSens").value = MagnetTimer.sens(); $("cMagSens").onchange = function () { MagnetTimer.sens(this.value); };
        $("cMagSel").onchange = function () { MagnetTimer.useCube(this.value); MagnetTimer.calMode(null); applyInput(); };
        $("cMagRe").onclick = function () { openCal(); };
        $("cMagNew").onclick = function () { openCal(""); };
    }
    /* --- sinyal barı: küp telefona ne kadar yakın (tabandan sapma) + "hazır" eşiği --- */
    var barT = 0;
    function barLoop() {
        clearInterval(barT);
        barT = setInterval(function () {
            if (!mag.on || !window.MagnetTimer || !$("cMag") || $("cMag").hidden) return;
            var L = MagnetTimer.level(), f = $("cMagFill"), m = $("cMagMark");
            if (!f) return;
            var max = Math.max(L.cal * 1.4, L.th * 3, 1);
            f.style.width = (L.v == null ? 0 : Math.min(100, L.v / max * 100)) + "%";
            m.style.left = Math.min(100, L.th / max * 100) + "%";
            if ($("cMagNoCal")) $("cMagNoCal").hidden = !L.src || MagnetTimer.hasCal() || mcOpen;
            // ayar durumu değiştiyse (ör. sensör türü belli oldu) kutuyu yeniden çiz
            // masaya hafif vurunca "tık" göstergesi (durdurma hassasiyetini denemek için)
            if (MagnetTimer.shake() > 1 && MagnetTimer.state() !== "running") { var bb = $("cMagBar"); bb.classList.remove("tap"); void bb.offsetWidth; bb.classList.add("tap"); }
            var hc = L.src ? MagnetTimer.hasCal() : null; if (hc !== mag.hc) { mag.hc = hc; magPaint(MagnetTimer.state()); }
        }, 80);
    }
    /* --- mıknatıs ayar sihirbazı (ZKT tarzı, 3 adım): taban → küp üstte → küp kalktı → kaydet --- */
    var mcOpen = false, mcT = 0, mcCal = 0, mcName = "";
    function mcUnit() { return MagnetTimer.source() === "magnet" ? " µT" : "°"; }
    function mcCube(on) {
        var c = ["#1a9c4a", "#c9a400", "#b3122b", "#1a9c4a", "#1a9c4a", "#d94f0a", "#ffffff", "#0b55c4", "#ffd500"];
        return '<div class="mc-cube' + (on ? " on" : "") + '">' + c.map(function (x) { return '<span style="background:' + (typeof raCvdColor === "function" ? raCvdColor(x) : x) + '"></span>'; }).join("") + '</div>';
    }
    function mcFrame(step, title, art, body) {
        return '<div class="mc-top"><small>Adım ' + step + '/3</small><div class="mc-dots">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= step ? "on" : "") + '"></i>'; }).join("") + '</div><button type="button" class="c-ab" id="mcX" aria-label="Kapat" title="Kapat">✕</button></div>' +
            '<h3 id="mcTitle">' + title + '</h3>' + (art ? '<div class="mc-art">' + art + '</div>' : '') + body;
    }
    function mcMeter() { return '<div class="mc-meter" id="mcMeter"><div class="c-mag-bar"><i id="mcFill"></i><b id="mcMark" hidden></b></div><span id="mcVal">0</span></div><div class="mc-st" id="mcSt"></div>'; }
    function mcShow(html) {
        $("mcBox").innerHTML = html; $("mcModal").classList.add("open"); mcOpen = true;
        $("mcX").onclick = closeCal;
    }
    function closeCal() {
        clearInterval(mcT); mcOpen = false; $("mcModal").classList.remove("open");
        if (window.MagnetTimer) MagnetTimer.calMode(null);
    }
    function openCal(newCube) {
        if (!window.MagnetTimer || !$("mcModal")) return;
        if (!mag.on) { magToggle(true); applyInput(); }
        clearInterval(mcT); mcName = typeof newCube === "string" ? newCube : (MagnetTimer.cube() || "");
        mcShow(mcFrame(1, "Telefonu masaya bırak", '<div class="mc-phone">0.00<em></em></div>' + mcCube(false),
            '<p>Bu ayarla telefonunun küpündeki mıknatısları ne kadar güçlü algıladığını ölçüyoruz. Yaklaşık yarım dakika sürer.</p>' +
            '<p><b>Ölçüm boyunca telefona dokunma.</b> Küpü de şimdilik telefondan uzak tut.</p>' +
            '<div class="mc-tips"><b>Başlamadan önce</b>Mıknatıslı kılıf, MagSafe cüzdan ya da yüzük tutucu varsa çıkar. Kulaklık kutusu, akıllı saat ve hoparlörü telefondan uzaklaştır. Telefonu şarjdan çıkar.</div>' +
            '<label class="mc-name"><span>Küpünün adı</span><input id="mcName" maxlength="30" placeholder="ör. XMan V3" autocomplete="off" enterkeyhint="done"></label>' +
            '<div class="mc-acts"><button type="button" class="btn primary" id="mcGo">Başla</button></div>'));
        $("mcName").value = mcName || "";
        $("mcGo").onclick = function () { mcName = $("mcName").value.trim().slice(0, 30); mcStep1(); };
    }
    function mcLoop(fn) { clearInterval(mcT); var t0 = Date.now(); mcT = setInterval(function () { if (!mcOpen) { clearInterval(mcT); return; } fn(MagnetTimer.level(), Date.now() - t0); }, 100); }
    function mcBar(v, max, ok) {
        if (!$("mcFill")) return;
        $("mcFill").style.width = Math.min(100, Math.max(0, v / max * 100)) + "%";
        $("mcVal").textContent = Math.round(v); $("mcMeter").classList.toggle("ok", !!ok);
    }
    // 1) taban: küp uzakta, sinyal 2.5 sn sabit kalmalı
    function mcStep1() {
        MagnetTimer.calMode("base");
        mcShow(mcFrame(1, "Telefonu masaya bırak", '<div class="mc-phone">0.00<em></em></div>' + mcCube(false), '<p>Ölçülüyor… telefona dokunma, küpü uzak tut.</p>' + mcMeter()));
        var since = 0;
        mcLoop(function (L, el) {
            if (!L.src) { $("mcSt").textContent = el > 3000 ? "Sensör verisi gelmiyor. Telefonda Chrome ya da Safari kullan ve hareket iznine izin ver." : "Sensör bekleniyor…"; return; }
            if (L.ready && L.stable) since = since || Date.now(); else since = 0;
            var p = since ? (Date.now() - since) / 2500 : 0;
            mcBar(p * 100, 100, p >= 1);
            $("mcVal").textContent = Math.min(100, Math.round(p * 100)) + "%";
            $("mcSt").textContent = !since && el > 6000 ? "Sinyal oynuyor: telefon kıpırdıyor ya da yakında mıknatıslı bir eşya var." : "";
            if (p >= 1) mcStep2();
        });
    }
    // 2) küp telefonun üstüne: sapma 1.5 sn sabit kalınca ölçülür
    function mcStep2() {
        MagnetTimer.calMode("cube");
        mcShow(mcFrame(2, "Küpü telefonun üstüne koy", '<div class="mc-phone">0.00<em></em></div>' + mcCube(true), '<p>Küpü, çözüme başlamadan önce hep koyacağın yere (ekranın ortası) koy ve elini çek.</p>' + mcMeter()));
        var since = 0, last = 0, min = MagnetTimer.source() === "magnet" ? 15 : 5;
        mcLoop(function (L) {
            var v = L.v || 0, max = Math.max(min * 6, v * 1.3, last * 1.3);
            last = Math.max(last * 0.98, v);
            mcBar(v, max, v > min && L.stable);
            $("mcVal").textContent = Math.round(v) + mcUnit();
            if (v > min && L.stable) since = since || Date.now(); else since = 0;
            $("mcSt").textContent = v <= min ? "Küp algılanmadı. Küpü telefona daha yakın koy (ekranın üst/orta kısmı)." : since ? "Ölçülüyor… küpü oynatma" : "Küpü sabit tut";
            if (since && Date.now() - since > 1500) { mcCal = v; mcStep3(); }
        });
    }
    // 3) küpü kaldır: sinyal ölçümün %30'unun altına inmeli
    function mcStep3() {
        mcShow(mcFrame(3, "Küpü kaldır", '<div class="mc-phone">0.00<em></em></div>' + mcCube(false), '<p>Şimdi telefona dokunmadan küpü alıp uzaklaştır.</p>' + mcMeter()));
        mcLoop(function (L) {
            var v = L.v || 0;
            mcBar(v, mcCal * 1.2, v < mcCal * 0.3);
            $("mcVal").textContent = Math.round(v) + mcUnit();
            if (v < mcCal * 0.3) mcDone();
        });
    }
    function mcDone() {
        clearInterval(mcT);
        var th = Math.max(MagnetTimer.source() === "magnet" ? 15 : 5, mcCal * 0.35), u = mcUnit(), max = mcCal * 1.2;
        mcShow(mcFrame(3, "Hazır", "", '<label class="mc-name"><span>Küpünün adı</span><input id="mcName2" maxlength="30" placeholder="ör. XMan V3" autocomplete="off"></label>' +
            '<p><b id="mcNm"></b> yerindeyken bu telefonda <b>' + Math.round(mcCal) + u + '</b> değerini gösteriyor. <b>' + Math.round(th) + u + '</b> üzerindeki değerler hazır sayılır.</p>' +
            '<div class="mc-meter ok"><div class="c-mag-bar"><i style="left:' + (th / max * 100) + '%;width:' + ((mcCal - th) / max * 100) + '%"></i><b style="left:' + (mcCal / max * 100) + '%"></b></div></div>' +
            '<p>Çözüme başlamadan önce küpü hep bu noktaya koy. Ekrandaki süre yeşile döndüğünde küpü kaldırman yeterli.</p>' +
            '<div class="mc-acts"><button type="button" class="btn primary" id="mcSave">Kaydet</button><button type="button" class="btn" id="mcAgain">Tekrar dene</button></div>'));
        var nm = function () { return $("mcName2").value.trim().slice(0, 30) || "Küpün"; };
        $("mcName2").value = mcName; $("mcNm").textContent = nm();
        $("mcName2").oninput = function () { $("mcNm").textContent = nm(); };
        $("mcSave").onclick = function () { mcName = $("mcName2").value.trim().slice(0, 30) || "Küpüm"; MagnetTimer.saveCal(mcCal, mcName); closeCal(); applyInput(); };
        $("mcAgain").onclick = mcStep1;
    }
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && mcOpen) closeCal(); });
    function typeSave(pen) {
        var ms = pen === "dnf" ? DNF : parseTime($("cTypeIn").value);
        if (ms == null) { $("cTypeErr").className = "ak-msg bad"; $("cTypeErr").textContent = "Süreyi rakamla yaz: 1943 = 19.43 · 10234 = 1:02.34"; $("cTypeIn").focus(); return; }
        if (pen === "+2" && ms < DNF) ms += 2000;
        $("cTypeErr").textContent = ""; $("cTypeIn").value = "";
        if (comp && comp.editIdx != null) { compEdit(comp.editIdx, ms); return; }
        compDone(ms);
    }
    function compEdit(i, ms) {
        var t = myTimes(); if (i < 0 || i >= t.length) return;
        t[i] = ms; comp.orig[i] = ms; comp.editIdx = null;
        comp.local = { rnd: comp.doc.round, t: t, tt: myTT() };
        mePatch({ t: t.join(","), rnd: comp.doc.round }).then(compPoll);
        renderComp();
    }
    function startEdit() {
        if (cubeMode()) return; // akıllı küple ölçülen süre elle değiştirilemez, yalnız DNF yapılabilir
        var n = myTimes().length; if (!n || comp.doc.st !== "run") return;
        comp.editIdx = n - 1; $("cTypeIn").value = ""; renderComp(); setTimeout(function () { $("cTypeIn").focus(); }, 30);
    }
    // Son süreyi düzelt: süre girişinin altında herkes için (tabloda ✏️ dar ekranda yoktu; yayın modunda tablo gizli)
    function editBtn() {
        var ed = $("cStrEdit"), host = document.querySelector(".c-entry");
        if (!ed && host) { ed = document.createElement("button"); ed.type = "button"; ed.id = "cStrEdit"; ed.className = "btn sm c-str-edit"; ed.hidden = true; ed.textContent = "✏️ Son süreyi düzelt"; ed.onclick = function () { startEdit(); }; host.appendChild(ed); }
        if (!ed) return;
        var can = !!(comp && comp.doc && !comp.watch && comp.doc.st === "run" && myP() && eligible(comp.uid) && myTimes().length && comp.editIdx == null && !cubeMode());
        if (ed.hidden === can) ed.hidden = !can;
    }
    function typePreview() {
        var v = $("cTypeIn").value.trim(), e = $("cTypeErr");
        if (!v) { e.textContent = ""; return; }
        var ms = parseTime(v);
        e.className = "ak-msg" + (ms == null ? " bad" : " ok");
        e.textContent = ms == null ? "Geçersiz süre" : "= " + fmt(ms);
    }
    /* --- sonuçlar --- */
    // YAYIN MODU (yalnız yetkililer): tam ekran; üstte karıştırma, altta dev süre (kamerada düz okunsun diye aynalı).
    // Site menüsü, sohbet, tablo gizlenir; süre giriş kontrolleri ortada küçük kalır.
    var bigT = 0, MIR_KEY = "ra-c-stream-mirror";
    function mirrorOn() { try { return localStorage.getItem(MIR_KEY) !== "0"; } catch (e) { return true; } }
    function streamBig() {
        var el = $("cBigT");
        if (!el) {
            el = document.createElement("div"); el.id = "cBigT"; el.className = "c-bigt"; el.setAttribute("aria-hidden", "true");
            el.innerHTML = '<span id="cBigTv">0.00</span>'; document.body.appendChild(el);
            var m = document.createElement("button"); m.type = "button"; m.className = "c-strip-x c-mir-x"; m.id = "cMirX";
            m.onclick = function () { var on = !mirrorOn(); try { localStorage.setItem(MIR_KEY, on ? "1" : "0"); } catch (e) {} syncBig(); };
            document.body.appendChild(m);
        }
        if (!$("cStreamX")) { var x = document.createElement("button"); x.type = "button"; x.className = "c-strip-x"; x.id = "cStreamX"; x.textContent = "✕ Yayın modundan çık"; x.onclick = function () { setStream(false); }; document.body.appendChild(x); }
        return el;
    }
    // Etkin timer'ın (mıknatıs / kablolu / Bluetooth / akıllı küp) ekranındaki süre; elle girişte son girilen süre
    function syncBig() {
        var el = streamBig(), v = $("cBigTv"), src = null, cls = "";
        ["cMagT", "cHwT", "cCubeT"].forEach(function (id) { var t = $(id), w = t && t.closest(".c-mag"); if (!src && t && w && !w.hidden && !$("cType").hidden) src = t; });
        var txt;
        if (src) { txt = src.textContent; var box = src.closest(".c-mag-box"); cls = box ? (box.className.match(/\b(white|orange|green|running|done|wait)\b/) || [""])[0] : ""; }
        else { var t = myTimes(), last = t.length ? t[t.length - 1] : null; txt = last == null ? "0.00" : fmt(last); cls = last == null ? "wait" : "done"; }
        if (v.textContent !== txt) v.textContent = txt;
        editBtn();
        var rb = $("cRoom") && $("cRoom").getBoundingClientRect().bottom, tp = Math.round(rb || 0) + "px"; if (rb && el.style.top !== tp) el.style.top = tp; // süre: üst bölümün altındaki tüm alan
        var c = "c-bigt" + (cls ? " " + cls : "") + (mirrorOn() ? " mir" : "");
        if (el.className !== c) el.className = c;
        $("cMirX").textContent = mirrorOn() ? "↔ Ayna: açık" : "↔ Ayna: kapalı";
    }
    function streamOn() { return document.documentElement.classList.contains("c-stream"); }
    function setStream(on) {
        if (on && !canStream) on = false;
        document.documentElement.classList.toggle("c-stream", !!on);
        try { sessionStorage.setItem("ra-c-stream", on ? "1" : ""); } catch (e) {}
        clearInterval(bigT); bigT = 0;
        if (on) { syncBig(); bigT = setInterval(syncBig, 40); }
        if (on && comp) streamStrip(rankRows());
        if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {});
        if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    }
    function streamStrip(rows) {
        var el = $("cStrip");
        if (!el) {
            el = document.createElement("div"); el.id = "cStrip"; el.className = "c-strip"; document.body.appendChild(el);
        }
        if (!streamOn() || !comp || !comp.doc) return;
        var d = comp.doc, me = rows.filter(function (r) { return r.uid === comp.uid; })[0], others = rows.filter(function (r) { return r.uid !== comp.uid; });
        var rk = me ? rows.indexOf(me) + 1 : 0;
        el.innerHTML = '<div class="c-strip-me">' + (me ? '<b>' + esc(me.n) + '</b><span>' + (me.a != null ? "Ao" + NS() + " " + fmt(me.a) + " · " : "") + (rk && me.a != null ? rk + ". sırada" : (me.t.length + "/" + NS() + " çözüm")) + '</span>' : '') +
            '<em>' + esc(d.name || "Ev yarışması") + ' · ' + (d.fin ? "Final" : "Tur " + (d.round || 1)) + '</em></div>' +
            '<div class="c-strip-o">' + (others.length ? others.map(function (r) {
                return '<div class="c-so"><div class="h"><i>' + (rows.indexOf(r) + 1) + '.</i><b>' + esc(r.n) + '</b><u>' + (r.a != null ? fmt(r.a) : r.t.length + "/" + NS()) + '</u></div><div class="t">' +
                    slotsArr().map(function (i) { var x = r.t[i]; return '<span class="' + (x == null ? "e" : x >= DNF ? "dnf" : "") + '">' + (x == null ? "·" : fmt(x)) + '</span>'; }).join("") + '</div></div>';
            }).join("") : '<div class="c-so"><b>Diğer yarışmacılar bekleniyor…</b></div>') + '</div>';
    }
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && streamOn()) setStream(false); });
    window.raCompStream = setStream;
    function rankRows() {
        var d = comp.doc;
        return comp.players.filter(function (p) { return eligible(p.uid); }).map(function (p) {
            var t = p.uid === comp.uid ? myTimes() : timesOf(p);
            var best = t.length ? Math.min.apply(null, t) : null;
            return { uid: p.uid, n: p.name, m: p.mode, t: t, a: t.length >= NS() ? avgOf(t, NS()) : null, b: best };
        }).sort(function (x, y) {
            // ortalamalar ekranda göründüğü gibi (salise) karşılaştırılır: eşitse daha iyi single üstte
            var ax = x.a == null ? Infinity : Math.round(x.a / 10), ay = y.a == null ? Infinity : Math.round(y.a / 10);
            if (ax !== ay) return ax - ay;
            if (y.t.length !== x.t.length) return y.t.length - x.t.length;
            return (x.b == null ? Infinity : x.b) - (y.b == null ? Infinity : y.b);
        });
    }
    function autoEnd() {
        var rows = rankRows();
        if (rows.length && rows.every(function (r) { return r.t.length >= NS(); })) endRound();
    }
    function hist() { try { return JSON.parse((comp.doc && comp.doc.R) || "[]") || []; } catch (e) { return []; } }
    // Kişisel ev yarışması istatistikleri (hesapla senkronlanır, profilde görünür):
    // comp-stats-v1 = { rooms: {KOD: ilk katılım}, r: {"KOD:tur": {ev, n (5|12), s: en iyi tekil, a: ortalama, rk: sıra, f: final, ts}} }
    var STATS_KEY = "comp-stats-v1";
    function recordStats() {
        if (!comp || !comp.doc || !signedIn()) return;
        var uid = Account.user().uid, d = comp.doc, st;
        try { st = JSON.parse(localStorage.getItem(STATS_KEY) || "{}") || {}; } catch (e) { st = {}; }
        st.rooms = st.rooms || {}; st.r = st.r || {};
        var before = JSON.stringify(st);
        if (!comp.watch && myP() && !st.rooms[comp.code]) st.rooms[comp.code] = Date.now();
        hist().forEach(function (r) {
            var i = -1; r.rows.forEach(function (x, j) { if (x.u === uid) i = j; });
            if (i < 0) return;
            var row = r.rows[i], ok = (row.t || []).filter(function (x) { return x < DNF; });
            var k = comp.code + ":" + r.n, old = st.r[k] || {};
            st.r[k] = { nm: String(d.name || "").slice(0, 40), ev: evKey(r.e || d.ev), n: rS(r), s: ok.length ? Math.min.apply(null, ok) : null, a: row.a != null && row.a < DNF ? Math.round(row.a) : null, rk: i + 1, p: r.rows.length, f: r.f ? 1 : 0, t: (row.t || []).slice(0, 12).map(function (x) { return x >= DNF ? -1 : Math.round(x); }), ts: old.ts || Date.now() };
            // onay (double check): admin onaylayana kadar rekorlara / profile işlenmez
            if (r.i) st.r[k].i = r.i;
            if (rS(r) === 12) { var b5 = bestAo5(row.t || []); if (b5 != null) st.r[k].b5 = Math.round(b5); }
            var okv = d.ok === 1 ? 1 : d.ok === -1 ? -1 : old.ok; if (okv != null) st.r[k].ok = okv;
            if (!st.rooms[comp.code]) st.rooms[comp.code] = st.r[k].ts;
        });
        var after = JSON.stringify(st);
        if (after === before) return;
        try { localStorage.setItem(STATS_KEY, after); } catch (e) {}
        clearTimeout(recordStats.t);
        recordStats.t = setTimeout(function () { if (Account.writeProfile) Account.writeProfile(); if (Account.syncNow) Account.syncNow(); }, 1500);
    }
    function lastRound() { var h = hist(); return h[h.length - 1] || null; }
    function endRound() {
        if (!isHost() || comp.ending) return;
        comp.ending = true;
        var d = comp.doc, h = hist().filter(function (x) { return x.n !== d.round; });
        var p = parsePlan(d), x = p && planAt(p, d.round), rec = { n: d.round, f: d.fin ? 1 : 0, s: NS() };
        if (x) { rec.e = x.e; rec.i = x.i; rec.f = x.i === x.n ? 1 : 0; }
        h.push(Object.assign(rec, { rows: rankRows().map(function (r) { return { u: r.uid, n: r.n, t: r.t, a: r.a }; }) }));
        compPatch({ st: "end", R: JSON.stringify(h) }).then(function () { comp && (comp.ending = false); compPoll(); });
    }
    function startRound(fin, topN, sn) {
        if (!isHost() || comp.starting) return;
        comp.starting = true;
        var base = comp.doc, c0 = comp;
        apiAny(cPath(), { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
            if (comp !== c0) return;
            comp.starting = false;
            var cur = x ? parseDoc(x) : base;
            if ((cur.round || 0) !== (base.round || 0) || cur.st !== base.st || (cur.st !== "lobby" && cur.st !== "end")) {
                closeFinal(); compPoll(); flashMsg("Tur başka bir yönetici tarafından zaten başlatıldı."); return;
            }
            doStartRound(fin, topN, sn);
        }, function () { if (comp === c0) { comp.starting = false; doStartRound(fin, topN, sn); } });
    }
    function doStartRound(fin, topN, sn) {
        var d = comp.doc, adv = "";
        var lr = lastRound(), p = parsePlan(d), nx = p && planAt(p, (d.round || 0) + 1), ev = evKey(d.ev);
        if (p && !nx) return; // program bitti
        if (nx) { fin = nx.last; ev = nx.e; if (nx.i === 1) topN = 0; } // yeni etkinlik: herkes yarışır
        if (topN && lr) adv = lr.rows.filter(function (r) { return r.a != null && r.a < DNF; }).slice(0, topN).map(function (r) { return r.u; }).join(",");
        var c0 = comp, ps = [];
        for (var i = 0; i < (sn === 12 ? 12 : 5); i++) ps.push(officialScr(ev));
        comp.starting = true;
        Promise.all(ps).then(function (s) {
            if (comp !== c0) return;
            comp.starting = false;
            if ((comp.doc.round || 0) !== (d.round || 0) || comp.doc.st !== d.st) return; // bu arada başka yönetici başlattı
            sendRound(d, fin, adv, s, ev);
        });
    }
    function sendRound(d, fin, adv, s, ev) {
        closeFinal();
        // Her turdan önce hazırlık (bu sürede odaya katılım açık): 1 dk
        var first = d.st === "lobby";
        comp.startedByMe = (d.round || 0) + 1;
        compPatch({ round: (d.round || 0) + 1, st: "prep", pa: Date.now() + (first ? FIRST_PREP_MS : PREP_MS), scr: s.join("|"), fin: fin ? 1 : 0, adv: adv, ev: evKey(ev || d.ev) }).then(function () { if (comp && ev && ev !== comp.doc.ev) { comp.doc.ev = ev; try { applyInput(); } catch (e) {} } compPoll(); });
    }
    // Oda sahibi yarışma sürerken de ayarları değiştirebilir: ad, katılımcı sınırı; kategori yalnız lobide (karıştırmalar ona göre üretilir)
    function openCompSettings() {
        if (!comp || !comp.doc || !isOwner()) return;
        var d = comp.doc, c0 = comp, n = comp.players.length, minCap = Math.max(8, n), lobby = d.st === "lobby";
        var msg = '<b>⚙️ Yarışma ayarları</b>' +
            '<label class="c-set">Yarışma adı<input id="cSetName" maxlength="40" value="' + esc(d.name || "") + '"></label>' +
            '<label class="c-set">Katılımcı sınırı <small>(' + minCap + '–24' + (n > 8 ? ', şu an ' + n + ' kişi' : '') + ')</small><input id="cSetCap" type="number" inputmode="numeric" min="' + minCap + '" max="24" step="1" value="' + (d.cap || 8) + '"></label>' +
            (parsePlan(d) ? '<div class="c-set">Program<div class="c-set-r">' + parsePlan(d).map(function (x) { return '<span>' + evName(x.e) + ' × ' + x.n + '</span>'; }).join(" → ") + '</div></div>' :
            '<div class="c-set">Kategori' + (lobby ? '' : ' <small>(yalnız lobide değişir)</small>') + '<div class="c-set-r">' +
            EVS.map(function (e) { return '<label><input type="radio" name="cSetEv" value="' + e + '"' + (evKey(d.ev) === e ? " checked" : "") + (lobby ? "" : " disabled") + '> ' + evName(e) + '</label>'; }).join("") + '</div></div>') +
            '<div class="ak-msg" id="cSetErr"></div>';
        ask(msg, "Kaydet").then(function (ok) {
            if (!ok || comp !== c0) return;
            var box = document.querySelector(".ra-ask"); if (!box) return;
            var name = (box.querySelector("#cSetName").value || "").trim().slice(0, 40) || d.name;
            var cap = Math.round(+box.querySelector("#cSetCap").value || d.cap);
            var evEl = box.querySelector('input[name="cSetEv"]:checked'), ev = lobby && evEl ? evEl.value : d.ev;
            if (!(cap >= minCap && cap <= 24)) { say("Katılımcı sınırı " + minCap + " ile 24 arasında olmalı" + (n > 8 ? " (odada " + n + " kişi var)" : "") + "."); return; }
            var f = {};
            if (name !== d.name) f.name = name;
            if (cap !== d.cap) f.cap = cap;
            if (lobby && !parsePlan(d) && ev !== d.ev && EVS.indexOf(ev) >= 0) f.ev = ev;
            if (!Object.keys(f).length) return;
            compPatch(f).then(function (r) {
                if (!r.ok) throw new Error(r.status);
                Object.keys(f).forEach(function (k) { comp.doc[k] = f[k]; });
                if (f.ev) { try { applyInput(); } catch (e) {} }
                renderComp(); compPoll();
            }).catch(function (e) { say("Kaydedilemedi (" + esc(e.message) + ")."); });
        });
    }
    // Tanıtım ve kurallar: ilk girişte bir kez, sonra "📜 Kurallar" düğmesiyle
    // Kural kartlarının küçük çizimleri (64x64)
    var RULE_ART = {
        code: '<rect x="6" y="16" width="52" height="32" rx="7" fill="#fff" opacity=".95"/><circle cx="6" cy="32" r="5" fill="var(--c)"/><circle cx="58" cy="32" r="5" fill="var(--c)"/>' +
            [0, 1, 2, 3, 4].map(function (k) { return '<rect x="' + (13 + k * 8) + '" y="26" width="6" height="12" rx="2" fill="' + ["#4f7cff", "#8b5cf6", "#22c55e", "#f59e0b", "#ef4444"][k] + '"/>'; }).join(""),
        scr: (function () { var c = ["#fff", "#ef4444", "#22c55e", "#f59e0b", "#3b82f6", "#facc15", "#f97316", "#fff", "#22c55e"], o = '<rect x="10" y="10" width="44" height="44" rx="9" fill="#111827"/>';
            for (var k = 0; k < 9; k++) o += '<rect x="' + (14 + (k % 3) * 13.3) + '" y="' + (14 + Math.floor(k / 3) * 13.3) + '" width="11" height="11" rx="3" fill="' + c[k] + '"/>'; return o; })(),
        avg: [18, 30, 24, 40, 27].map(function (h, k) { var x = 8 + k * 10.5, dim = k === 0 || k === 3; return '<rect x="' + x + '" y="' + (54 - h) + '" width="8" height="' + h + '" rx="3" fill="#fff" opacity="' + (dim ? ".35" : ".95") + '"/>'; }).join("") +
            '<path d="M8 42 L44 18" stroke="#fde047" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>',
        time: '<rect x="27" y="6" width="10" height="7" rx="2" fill="#fff"/><circle cx="32" cy="36" r="21" fill="#fff"/><circle cx="32" cy="36" r="16" fill="none" stroke="var(--c)" stroke-width="6" stroke-dasharray="75 101" transform="rotate(-90 32 36)" stroke-linecap="round"/><line x1="32" y1="36" x2="32" y2="24" stroke="#111827" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="36" r="3" fill="#111827"/>',
        cube: '<path d="M32 12 L52 23 L32 34 L12 23Z" fill="#fff"/><path d="M12 23 L32 34 L32 56 L12 45Z" fill="#16a34a"/><path d="M32 34 L52 23 L52 45 L32 56Z" fill="#dc2626"/><path d="M22 18.5 L42 29.5 M42 18.5 L22 29.5 M12 34 L32 45 M22 28.5 L22 50.5 M32 45 L52 34 M42 28.5 L42 50.5" stroke="#111827" stroke-width="1.6" opacity=".55"/>' +
            '<path d="M50 6 a8 8 0 0 1 8 8 M50 1 a13 13 0 0 1 13 13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
        cup: '<path d="M18 10 H46 V24 a14 14 0 0 1 -28 0Z" fill="#fde047"/><path d="M18 14 H10 a8 8 0 0 0 8 12 M46 14 H54 a8 8 0 0 1 -8 12" fill="none" stroke="#fde047" stroke-width="4"/><rect x="28" y="37" width="8" height="9" fill="#facc15"/><rect x="20" y="46" width="24" height="8" rx="3" fill="#fff"/><path d="M32 15 l2.6 5.3 5.8.8 -4.2 4.1 1 5.8 -5.2-2.7 -5.2 2.7 1-5.8 -4.2-4.1 5.8-.8Z" fill="#fff"/>',
        s30: '<circle cx="32" cy="32" r="24" fill="#fff"/><circle cx="32" cy="32" r="17" fill="var(--c)"/><circle cx="32" cy="32" r="10" fill="#fff"/><text x="32" y="37" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="14" fill="var(--c)">30</text>',
        s20: '<path d="M32 6 C40 18 50 24 48 40 A16 16 0 0 1 16 40 C14 30 22 26 24 16 C28 22 30 24 32 6Z" fill="#fde047"/><path d="M32 22 C37 30 42 34 41 43 A9 9 0 0 1 23 43 C22 37 27 34 28 28 C30 32 31 31 32 22Z" fill="#fff"/><text x="32" y="47" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="12" fill="var(--c)">20</text>',
        dq: '<rect x="8" y="12" width="22" height="40" rx="5" fill="#fff"/><rect x="34" y="12" width="22" height="40" rx="5" fill="#fff"/><text x="19" y="37" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="9" fill="var(--c)">DNF</text><text x="45" y="37" text-anchor="middle" font-family="Inter,sans-serif" font-weight="900" font-size="9" fill="var(--c)">DNF</text>' +
            '<circle cx="48" cy="48" r="12" fill="#111827"/><path d="M43 43 L53 53 M53 43 L43 53" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>',
        fair: '<path d="M32 6 L52 14 V30 C52 44 43 53 32 58 C21 53 12 44 12 30 V14Z" fill="#fff"/><path d="M22 32 L29 39 L43 24" fill="none" stroke="var(--c)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    };
    var RULES = [
        ["code", "#4f7cff", "Kodla katıl", "Yayındaki 5 harfli kodu gir, yarışmaya katıl."],
        ["scr", "#8b5cf6", "Aynı karıştırma", "Herkes aynı karıştırmayı kendi evinde çözer."],
        ["avg", "#06b6d4", "Ao5 · Ao12", "Her tur 5 ya da 12 çözüm. En iyi ve en kötü süre atılır."],
        ["time", "#f59e0b", "1:00 süre", "İlk süre girilince geri sayım başlar. Girmezsen DNF."],
        ["dq", "#e11d48", "2 DNF = tur dışı", "Bir turda 2 DNF alan o turdan çıkar, sonraki turda devam eder."],
        ["cube", "#22c55e", "Akıllı küp", "Süre ilk hamlede başlar, +0.30 sn eklenir. Yalnız DNF yapılabilir."],
        ["cup", "#eab308", "Final", "En iyiler finale kalır. Birinci şampiyon olur."],
        ["s30", "#3b82f6", "Sub-30", "Turlar için 30 saniye altı ortalama önerilir."],
        ["s20", "#ef4444", "Sub-20", "Finaller için 20 saniye altı ortalama önerilir."],
        ["fair", "#14b8a6", "Dürüst ol", "Karıştırmayı tam uygula, süreni olduğu gibi gir."]
    ];
    var rulesBox = null;
    function showRules() {
        try { localStorage.setItem("ra-ev-rules", "1"); } catch (e) {}
        if (!rulesBox) {
            rulesBox = document.createElement("div"); rulesBox.className = "ra-ask c-rw"; rulesBox.setAttribute("role", "dialog"); rulesBox.setAttribute("aria-modal", "true");
            document.body.appendChild(rulesBox);
        }
        var k = 0, n = RULES.length;
        function close() { rulesBox.classList.remove("open"); document.removeEventListener("keydown", kd); }
        function kd(e) { if (e.key === "Escape") close(); else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); go(1); } else if (e.key === "ArrowLeft") go(-1); }
        function go(d) { if (k + d >= n) { close(); return; } k = Math.max(0, k + d); paint(); }
        function paint() {
            var t = RULES[k];
            rulesBox.innerHTML = '<div class="ra-ask-b c-rw-b">' +
                '<div class="c-rw-top"><span>Ev yarışması · ' + (k + 1) + ' / ' + n + '</span><button type="button" class="c-rw-x" data-r="x" aria-label="Kapat">Atla</button></div>' +
                '<div class="c-rw-card" style="--c:' + t[1] + '"><svg class="c-rw-art" viewBox="0 0 64 64" aria-hidden="true">' + RULE_ART[t[0]] + '</svg></div>' +
                '<h3 class="c-rw-h">' + t[2] + '</h3><p class="c-rw-p">' + t[3] + '</p>' +
                '<div class="c-rw-dots">' + RULES.map(function (r, i) { return '<i' + (i === k ? ' class="on" style="--c:' + t[1] + '"' : i < k ? ' class="past"' : '') + '></i>'; }).join("") + '</div>' +
                '<div class="ra-ask-a">' + (k ? '<button type="button" class="btn" data-r="-1">Geri</button>' : '') +
                '<button type="button" class="btn primary" data-r="1">' + (k === n - 1 ? "Anladım, başla" : "Devam →") + '</button></div></div>';
            setTimeout(function () { var o = rulesBox.querySelector('[data-r="1"]'); if (o) try { o.focus(); } catch (x) {} }, 30);
        }
        rulesBox.onclick = function (e) {
            var b = e.target.closest("[data-r]");
            if (b) { var r = b.getAttribute("data-r"); if (r === "x") close(); else go(+r); }
        };
        if (rulesBox.kd) document.removeEventListener("keydown", rulesBox.kd);
        rulesBox.kd = kd; document.addEventListener("keydown", kd);
        paint(); rulesBox.classList.add("open");
    }
    var PREP_MS = window.__evPrepMs || 60000, FIRST_PREP_MS = window.__evPrepMs || 60000;
    function prepLeft() { return comp && comp.doc && comp.doc.st === "prep" ? Math.max(0, (comp.doc.pa || 0) - Date.now()) : null; }
    // Hazırlık bitince (ya da "Hemen başlat" ile) oda sahibi / moderatör turu başlatır
    function checkPrep(force) {
        if (!comp || !comp.doc || comp.doc.st !== "prep" || !isHost() || comp.prepBusy) return;
        if (!force && prepLeft() > 0) return;
        comp.prepBusy = true;
        compPatch({ st: "run", pa: 0 }).then(function () { comp && (comp.prepBusy = false); compPoll(); }, function () { comp && (comp.prepBusy = false); });
    }
    // Final turu yapmadan bitir: son tur final sayılır, birincisi şampiyon olur
    function finishComp() {
        if (!isHost() || !comp.doc || comp.doc.st !== "end" || comp.doc.fin) return;
        comp.askRound = true;
        ask("Yarışma burada bitirilsin mi? Son turun birincisi şampiyon olur.", "Yarışmayı bitir").then(function (ok) { if (comp) comp.askRound = false; if (ok && comp) doFinish(); });
    }
    function doFinish() {
        if (!isHost() || !comp.doc || comp.doc.st !== "end" || comp.doc.fin) return;
        var h = hist(); if (h.length) h[h.length - 1].f = 1;
        closeFinal();
        compPatch({ fin: 1, R: JSON.stringify(h) }).then(compPoll);
    }
    /* --- mini sohbet: comps/{kod}/m/{id} = {u, n, x, ts} --- */
    function chatLoad(force) {
        if (!comp || (comp.live && !comp.chatPoll && !force)) return;
        apiAny(cPath("/m?pageSize=40&orderBy=ts%20desc"), { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
            if (!comp || !d) return;
            comp.chat = (d.documents || []).map(function (x) { var o = parseDoc(x); o.id = x.name.split("/").pop(); return o; }).reverse();
            renderChat();
        }).catch(function () {});
    }
    function renderChat() {
        var box = $("cChatList"); if (!box || !comp) return;
        var list = comp.chat || [], host = isHost(), RR = window.RAReport, key = list.map(function (m) { return m.id; }).join(",") + "|" + host + "|" + (RR ? RR.list().join(",") : "");
        if (comp.chatKey === key) return;
        comp.chatKey = key;
        var atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
        box.innerHTML = list.length ? list.map(function (m) {
            var me = m.u === comp.uid, badge = comp.doc && m.u === comp.doc.host ? "👑 " : isMod(m.u) ? "🛡️ " : "";
            // engellenen kişinin mesajı gizli (Şikayet penceresinden engellenir)
            if (!me && RR && RR.blocked(m.u)) return '<div class="c-cm c-cblk">Engellediğin bir kişinin mesajı gizlendi · <button type="button" class="c-linkbtn" data-unb="' + esc(m.u) + '">Engeli kaldır</button></div>';
            return '<div class="c-cm' + (me ? " me" : "") + '"><b>' + badge + '<span class="c-cx">' + esc(m.n) + '</span></b> <span class="c-cx">' + esc(m.x) + '</span>' +
                (!me && RR && signedIn() ? '<button type="button" class="c-crep" data-rep="' + esc(m.id) + '" title="Şikayet et / engelle" aria-label="Şikayet et">⚑</button>' : '') +
                (host || me ? '<button type="button" class="c-cdel" data-mid="' + esc(m.id) + '" title="Sil">✕</button>' : '') + '</div>';
        }).join("") : '<p class="c-chat-empty">Henüz mesaj yok. İlk mesajı sen yaz 👋</p>';
        if (atEnd || !comp.chatSeen) box.scrollTop = box.scrollHeight;
        comp.chatSeen = true;
        Array.prototype.forEach.call(box.querySelectorAll("[data-mid]"), function (b) {
            b.onclick = function () { api(cPath("/m/" + b.getAttribute("data-mid")), { method: "DELETE" }).then(function () { comp && (comp.chatKey = ""); chatLoad(); }); };
        });
        Array.prototype.forEach.call(box.querySelectorAll("[data-rep]"), function (b) {
            b.onclick = function () { var m = (comp.chat || []).filter(function (x) { return x.id === b.getAttribute("data-rep"); })[0]; if (m) RR.open({ t: "chat", tu: m.u, tn: m.n, x: m.x, ref: "comps/" + comp.code + "/m/" + m.id }); };
        });
        Array.prototype.forEach.call(box.querySelectorAll("[data-unb]"), function (b) { b.onclick = function () { RR.block(b.getAttribute("data-unb"), false); }; });
    }
    document.addEventListener("ra-blocked-change", function () { if (comp) { comp.chatKey = ""; renderChat(); } });
    function chatSend() {
        var inp = $("cChatIn"), x = inp.value.trim().slice(0, 200), err = $("cChatErr");
        if (!x || !comp || !signedIn()) return;
        var now = Date.now();
        if (comp.chatT && now - comp.chatT < 1500) { err.textContent = "Biraz yavaş 🙂"; return; }
        comp.chatT = now; inp.value = ""; err.textContent = "";
        var id = now.toString(36) + Math.random().toString(36).slice(2, 7);
        var body = { fields: { u: val(Account.user().uid), n: val(myName()), x: val(x), ts: { timestampValue: new Date().toISOString() } } };
        api(cPath("/m") + "?documentId=" + id, { method: "POST", body: JSON.stringify(body) }).then(function (r) {
            if (!r.ok) { inp.value = x; err.textContent = "Mesaj gönderilemedi."; }
            chatLoad();
        }, function () { inp.value = x; err.textContent = "Mesaj gönderilemedi."; });
    }
    function chatUi() {
        if (!$("cChatForm")) return;
        var ok = signedIn() && !!comp && (!comp.watch || isHost());
        $("cChatForm").hidden = !ok; $("cChatLogin").hidden = ok;
        $("cChatLogin").innerHTML = !signedIn() ? 'Yazmak için <button type="button" class="c-linkbtn" id="cChatLoginBtn">giriş yap</button>.' : "👁 İzleyiciler sohbete yazamaz; yalnızca yarışmacılar yazabilir.";
        if ($("cChatLoginBtn")) $("cChatLoginBtn").onclick = function () { Account.openLogin && Account.openLogin(); };
    }
    function modeIcon(m) { return m === "bt" ? "🧊" : m === "manual" ? "⌨️" : "⏱️"; }
    // Sonuç görseli / metni js/comp-share.js içinde (yönetim paneli de kullanır)
    function shareTextR(r) { return RACompShare.text(comp.doc, r); }
    function shareImageR(r) { return RACompShare.image(comp.doc, r); }
    // Tur sonuçlarında rekor işaretleri: site rekoru (rekor tablosunun 1.'sinden hızlı) ve kişisel rekor (yalnız kendin için)
    function markRecords(r) {
        if (!window.RACompShare || !r || !r.rows) return;
        var d = comp.doc, ev = evKey(r.e || d.ev), ak = rS(r) === 12 ? "a12" : "a5", me = signedIn() ? Account.user().uid : "";
        var pb = {}; // bu yarışma dışındaki kişisel en iyiler
        try { var cs = JSON.parse(localStorage.getItem(STATS_KEY) || "{}") || {}; Object.keys(cs.r || {}).forEach(function (k) { var e = cs.r[k]; if (k.split(":")[0] === comp.code || e.ev !== ev) return; if (e.s != null && (pb.s == null || e.s < pb.s)) pb.s = e.s; if ((e.n === 12) === (ak === "a12") && e.a != null && (pb.a == null || e.a < pb.a)) pb.a = e.a; }); } catch (x) {}
        Promise.all([RACompShare.records(ev, "s", 1), RACompShare.records(ev, ak, 1)]).then(function (v) {
            var rs = v[0][0], ra = v[1][0], box = $("akFinalBox"); if (!box) return;
            r.rows.forEach(function (x, i) {
                var ok = (x.t || []).filter(function (t) { return t < DNF; }), best = ok.length ? Math.min.apply(null, ok) : null, b = [];
                // rekor tablosu bu turdan sonra güncellenmiş olabilir: kendisi zaten rekor sahibiyse ve süre eşitse de rekor say
                var siteS = best != null && (!rs || best < rs.t || (rs.uid === x.u && best === rs.t)), siteA = x.a != null && x.a < DNF && (!ra || x.a < ra.t || (ra.uid === x.u && Math.round(x.a) === ra.t));
                var pend = d.ok === 1 ? "" : " (onay bekliyor)";
                if (siteS) b.push("🔥 Tekil site rekoru" + pend); if (siteA) b.push("🔥 Ao" + rS(r) + " site rekoru" + pend);
                if (!siteS && !siteA && x.u === me && ((best != null && pb.s != null && best < pb.s) || (x.a != null && x.a < DNF && pb.a != null && x.a < pb.a))) b.push("⭐ Kişisel rekor");
                var cell = box.querySelector('tr[data-ri="' + i + '"] .c-recb'); if (cell && b.length) cell.innerHTML = b.map(function (t) { return '<span class="c-rec">' + t + '</span>'; }).join("");
            });
        });
    }
    function showRoundResults(r) {
        if (!r) return;
        var d = comp.doc, host = isHost(), latest = d.st === "end" && r.n === d.round;
        var p = parsePlan(d), nx = p && !d.fin ? planAt(p, (d.round || 0) + 1) : null;
        var champ = r.f && r.rows[0] ? '<p class="ak-fin-k">🏆 ' + (r.e ? evName(r.e) + " şampiyonu" : "Şampiyon") + ': <b>' + esc(r.rows[0].n) + '</b></p>' : "";
        var advSel = '<label>Sonraki tura geçenler <select id="cAdv"><option value="0">Herkes</option><option value="16">İlk 16</option><option value="12">İlk 12</option><option value="8">İlk 8</option><option value="4">İlk 4</option><option value="2">İlk 2</option></select></label>';
        var fmtSel = '<label class="c-finfmt">Tur formatı <select id="cFinFmt"><option value="5">Ao5 (5 çözüm)</option><option value="12">Ao12 (12 çözüm)</option></select></label>';
        // Programlı yarışma: sıradaki tur belli (etkinlik değişiyorsa herkes yarışır)
        var planNext = nx ? '<div class="c-next"><p class="c-next-t">Sıradaki: <b>' + evName(nx.e) + ' · ' + (nx.i === nx.n ? "🏆 Final" : "Tur " + nx.i) + '</b>' + (nx.i === 1 && r.e && r.e !== nx.e ? ' <small>(yeni etkinlik: herkes yarışır)</small>' : '') + '</p>' +
            (nx.i > 1 ? advSel : '') + fmtSel +
            '<div class="ak-fin-b"><button type="button" class="btn primary" id="cPlanR">▶ ' + evName(nx.e) + ' · ' + (nx.i === nx.n ? "Finali" : "Tur " + nx.i + "'i") + ' başlat</button></div>' +
            '<div class="ak-fin-b" style="margin-top:6px"><button type="button" class="btn" id="cFinishR">🏁 Yarışmayı burada bitir</button></div></div>' : "";
        $("akFinal").classList.add("show");
        $("akFinalBox").innerHTML = '<button type="button" class="ak-x" id="akFinClose" aria-label="Kapat">✕</button>' +
            '<h3>🏁 ' + (r.e ? rLabel(r) : (r.f ? "Final" : "Tur " + r.n)) + ' sonuçları</h3>' + champ +
            '<div class="c-res"><table><thead><tr><th>#</th><th>Yarışmacı</th><th>Ao' + rS(r) + '</th><th>Süreler</th></tr></thead><tbody>' +
            r.rows.map(function (x, i) { return '<tr data-ri="' + i + '"' + (i === 0 ? ' class="win"' : '') + '><td>' + (i + 1) + '</td><td>' + esc(x.n) + '<span class="c-recb"></span></td><td class="mono"><b>' + (x.a == null ? "-" : fmt(x.a)) + '</b></td><td class="mono small">' + x.t.map(fmt).join(", ") + '</td></tr>'; }).join("") +
            '</tbody></table></div>' +
            '<div class="ak-fin-b"><button type="button" class="btn primary" id="cShareImg">🖼️ Görsel paylaş</button><button type="button" class="btn" id="cShareTxt">📝 Metin paylaş</button></div>' +
            (host && latest && p ? planNext : "") +
            (host && latest && !p && !r.f ? '<div class="c-next"><label>Sonraki tura geçenler <select id="cAdv"><option value="0">Herkes</option><option value="16">İlk 16</option><option value="12">İlk 12</option><option value="8">İlk 8</option><option value="4">İlk 4</option><option value="2">İlk 2</option></select></label>' +
                '<div class="ak-fin-b"><button type="button" class="btn" id="cNextR">▶ Yeni tur başlat</button><button type="button" class="btn primary" id="cFinalR">🏆 Final turu başlat</button></div>' +
                '<label class="c-finfmt">Tur formatı <select id="cFinFmt"><option value="5">Ao5 (5 çözüm)</option><option value="12">Ao12 (12 çözüm)</option></select></label>' +
                '<div class="ak-fin-b" style="margin-top:6px"><button type="button" class="btn" id="cFinishR">🏁 Final olmadan yarışmayı bitir</button></div></div>' : "") +
            (latest && d.fin && (r.f || p) ? '<p class="ak-fin-s">Yarışma bitti 🎉</p>' : "") +
            (d.ok === 1 ? '' : '<p class="ak-fin-s c-pend">⏳ Sonuçlar yönetici kontrolünden (double check) sonra rekorlara, profillere ve sertifikalara işlenir.</p>') +
            (r.f && r.rows.length && d.ok === 1 ? '<div class="ak-fin-b c-certs"><span>🎓 Sertifika:</span>' + r.rows.slice(0, 3).map(function (x, i) { return '<button type="button" class="btn' + (signedIn() && x.u === Account.user().uid ? ' primary' : '') + '" data-cert="' + i + '">' + ["🥇", "🥈", "🥉"][i] + ' ' + esc(x.n) + '</button>'; }).join("") + '</div>' : "") +
            '<div class="ak-fin-b" style="margin-top:8px"><button type="button" class="btn" id="akFinClose2">Kapat</button></div><div class="ak-msg" id="akShareMsg"></div>';
        $("akFinClose").onclick = $("akFinClose2").onclick = closeFinal;
        $("cShareTxt").onclick = function () {
            var t = shareTextR(r);
            if (navigator.share) navigator.share({ text: t }).catch(function () {});
            else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { $("akShareMsg").textContent = "Metin kopyalandı ✓"; });
            else prompt("Sonuçlar:", t);
        };
        // Görsel pencere açılınca hazırlanır: tıklayınca beklemeden paylaşılır (tarayıcı paylaşım iznini kaybetmez).
        // Yalnız dosya gönderilir: metin eklenirse WhatsApp vb. görseli atıp sadece metni paylaşıyor.
        var imgP = shareImageR(r);
        $("cShareImg").onclick = function () {
            imgP.then(function (blob) {
                var file = new File([blob], "ev-yarismasi-" + (r.f ? "final" : "tur" + r.n) + ".png", { type: "image/png" });
                if (window.RAApp && RAApp.native && window.RACompShare) { RACompShare.save(blob, file.name); return; }
                var save = function () { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); $("akShareMsg").textContent = "Görsel indirildi ✓"; };
                if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch(function (e) { if (!e || e.name !== "AbortError") save(); });
                else save();
            });
        };
        if ($("cNextR")) $("cNextR").onclick = function () { startRound(false, +$("cAdv").value, +(($("cFinFmt") || {}).value || 5)); };
        if ($("cFinalR")) $("cFinalR").onclick = function () { startRound(true, +$("cAdv").value, +(($("cFinFmt") || {}).value || 5)); };
        if ($("cFinishR")) $("cFinishR").onclick = finishComp;
        if ($("cPlanR")) $("cPlanR").onclick = function () { startRound(false, +(($("cAdv") || {}).value || 0), +(($("cFinFmt") || {}).value || 5)); };
        markRecords(r);
        Array.prototype.forEach.call($("akFinalBox").querySelectorAll("[data-cert]"), function (b) {
            b.onclick = function () { var o = RACompShare.certInfo(comp.doc, r, +b.getAttribute("data-cert")); if (o) { o.ts = Date.now(); RACompShare.downloadCert(o); } };
        });
    }
    // Karıştırılmış küpün açılımı (beyaz üst, yeşil ön). 2x2: aynı R U F hamleleri 3x3 modelinde, yalnız köşeler.
    var NET_COL = { U: "#f4f4f4", R: "#e3262c", F: "#16a34a", D: "#f6c719", L: "#ff7a1a", B: "#2c6fe6" };
    var NET_POS = [["U", 1, 0], ["L", 0, 1], ["F", 1, 1], ["R", 2, 1], ["B", 3, 1], ["D", 1, 2]];
    function netHtml(sc, is2) {
        if (!sc || typeof Cube === "undefined") return "";
        var c = new Cube(); try { c.move(sc); } catch (e) { return ""; }
        var st = c.asString(), idx = is2 ? [0, 2, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
        return '<div class="c-netg' + (is2 ? " two" : "") + '">' + NET_POS.map(function (n) {
            var fi = "URFDLB".indexOf(n[0]);
            return '<div class="c-netf" style="grid-column:' + (n[1] + 1) + ';grid-row:' + (n[2] + 1) + '">' + idx.map(function (i) { return '<i style="background:' + (typeof raCvdColor === "function" ? raCvdColor(NET_COL[st[fi * 9 + i]]) : NET_COL[st[fi * 9 + i]]) + '"></i>'; }).join("") + '</div>';
        }).join("") + '</div>';
    }
    function renderNow() {
        var box = $("cNow"); if (!box) return;
        var d = comp.doc, list = scrList(), si = syncInfo(), n = myTimes().length, h = "", show = -1, head = "";
        var bar = function (k) { var c = doneCount(k); return '<div class="c-prog"><i style="width:' + (si.total ? Math.round(c / si.total * 100) : 0) + '%"></i></div><small class="c-prog-t">' + c + ' / ' + si.total + ' kişi ' + k + '. çözümü bitirdi</small>'; };
        var player = !comp.watch && myP() && eligible(comp.uid);
        var pp = parsePlan(d), progHtml = pp ? '<div class="c-prog-plan">' + planPills(pp, d) + '</div>' : "";
        if (d.st === "lobby" || !d.st) { head = "⏳ Hazırlık"; h = '<p class="c-now-p">Organizatör turu başlatınca karıştırma yukarıda görünecek.</p>' + progHtml; }
        else if (d.st === "prep") {
            var pl = Math.ceil((prepLeft() || 0) / 1000), mm = Math.floor(pl / 60) + ":" + ("0" + pl % 60).slice(-2);
            head = "⏳ " + roundLabel(d) + " · hazırlık";
            h = '<div class="c-now-h">' + roundLabel(d) + ' <b>' + mm + '</b> sonra başlıyor</div><p class="c-now-p">Hazırlık süresi: odaya katılım şu an açık. Tur başlayınca (1-' + NS() + '. çözümler) kimse katılamaz.</p>' +
                (isHost() ? '<button type="button" class="btn primary sm" id="cGoNow" style="margin-top:10px">▶ Hemen başlat</button>' : '');
        }
        else if (d.st === "end") { head = "🏁 " + roundLabel(d) + " bitti"; h = '<p class="c-now-p">' + (d.fin ? "Yarışma bitti, sonuçlara bak! 🏆" : "Organizatör yeni turu başlatacak.") + '</p>' + progHtml; }
        else if (!player) { show = Math.min(si.min, NS() - 1); head = roundLabel(d) + " · " + (si.min + 1 > NS() ? "bitti" : (si.min + 1) + ". çözüm"); h = comp.watch ? '<p class="c-now-p">👁 Canlı izliyorsun.</p>' + (si.min < NS() ? bar(si.min + 1) : "") : '<p class="c-now-p">Bu turda yoksun; tabloyu izleyebilirsin.</p>'; }
        else if (comp.editIdx != null) { show = Math.min(n, NS() - 1); head = roundLabel(d) + " · " + Math.min(n + 1, NS()) + ". çözüm"; h = '<div class="c-st">✏️ ' + (comp.editIdx + 1) + '. çözümü düzenle · şu an <b>' + fmt(myTimes()[comp.editIdx]) + '</b> · <button type="button" class="c-linkbtn" id="cEditCancel">Vazgeç</button></div>'; }
        else if (n >= NS()) { head = roundLabel(d) + " · " + NS() + " çözüm tamam"; h = '<div class="c-st">✅ ' + NS() + ' çözümün tamam · diğerleri bekleniyor</div>' + bar(NS()); }
        else if (n > si.min) { head = roundLabel(d) + " · " + (n + 1) + ". çözüm birazdan"; h = '<div class="c-st">✅ ' + n + '. çözüm kaydedildi · herkes bitirince ' + (n + 1) + '. karıştırma</div>' + bar(n); }
        else { show = n; head = roundLabel(d) + " · Çözüm " + (n + 1) + " / " + NS(); h = ''; }
        var left = slotLeft();
        if (left == null && d.st === "run" && player && si.min < NS() && n <= si.min && comp.editIdx == null) h += '<div class="c-cd">⏱ İlk süre girilince 1:00 geri sayım başlar</div>';
        if (left != null && d.st === "run" && player) { var sec = Math.max(0, Math.ceil(left / 1000)); h += '<div class="c-cd' + (sec <= 20 ? " warn" : "") + '">⏱ ' + Math.floor(sec / 60) + ':' + ("0" + sec % 60).slice(-2) + (sec ? ' · süre girmezsen <b>DNF</b>' : ' · süre doldu, DNF yazılıyor') + '</div>'; }
        // Organizatör: bu çözümü girmeyenleri beklemeden geç (onlara DNF yazılır)
        var lt = isHost() ? lateList() : [];
        if (lt.length) h += '<button type="button" class="btn sm c-skip" id="cSkip" title="' + esc(lt.map(function (p) { return p.name; }).join(", ")) + '">⏭ Bekleyenleri atla (' + lt.length + ' kişi DNF)</button>';
        box.innerHTML = h;
        if ($("cSkip")) $("cSkip").onclick = function () {
            var l = lateList(); if (!l.length) return;
            if (!confirm(l.map(function (p) { return p.name; }).join(", ") + " bu çözümü girmedi. Atlansın mı? Onlara bu çözüm için DNF yazılır.")) return;
            this.disabled = true; dnfLate();
        };
        if ($("cGoNow")) $("cGoNow").onclick = function () { this.disabled = true; checkPrep(true); };
        var c = $("cEditCancel"); if (c) c.onclick = function () { comp.editIdx = null; renderComp(); };
        editBtn();
        // üst: büyük karıştırma + görsel
        var sc = show >= 0 ? list[show] : "";
        $("cScrHead").textContent = head;
        $("cScrBig").innerHTML = sc ? sc.split(" ").map(function (m) { return "<span>" + esc(m) + "</span>"; }).join(" ") : '<span class="c-scr-wait">' + (d.st === "run" ? "⏳ Sıradaki karıştırma, herkes bitirince gelecek" : "—") + '</span>';
        compScrPaint();
        $("cNet").innerHTML = sc && evKey(d.ev) !== "444" ? netHtml(sc, d.ev === "222") : "";
    }
    // Uygulamada: bildirim çubuğunda canlı kart ve tur sürerken Rahatsız Etmeyin
    function appLive() {
        if (!window.raLive || !comp || !comp.doc) return;
        var d = comp.doc, me = !comp.watch && myP() && eligible(comp.uid), url = "/icerikler/ev-yarismasi?ev=" + comp.code;
        var n = me ? myTimes().length : 0, run = d.st === "run" && me && n < NS();
        window.raDnd(run);
        if (comp.watch || !myP() || (d.st === "end" && d.fin)) { window.raLive(null); return; }
        var txt = d.st === "lobby" ? "Lobi · " + comp.players.length + "/" + d.cap + " kişi" : d.st === "prep" ? roundLabel(d) + " birazdan başlıyor" :
            d.st === "end" ? roundLabel(d) + " bitti · sonuçlar" : !me ? roundLabel(d) + " · bu turda yoksun" : n >= NS() ? roundLabel(d) + " · bitirdin, diğerleri bekleniyor" :
            roundLabel(d) + " · " + (n + 1) + ". çözüm · " + (compCanSolve() ? "sıra sende" : "diğerleri bekleniyor");
        window.raLive({ title: "🏠 " + (d.name || "Ev yarışması"), text: txt, url: url, end: d.st === "prep" && d.pa > Date.now() ? d.pa : 0 });
    }
    function renderComp() {
        if (!comp || !comp.doc) return;
        appLive();
        var d = comp.doc, host = isHost(), owner = isOwner();
        $("cTitle").textContent = d.name || "Ev yarışması";
        $("cCode").textContent = comp.code;
        $("cRound").textContent = evName(d.ev) + " · " + (d.st === "lobby" ? "Lobi · " + comp.players.length + "/" + d.cap + " kişi" : roundLabel(d) + " · " + (d.st === "end" ? "bitti" : "sürüyor") + " · " + comp.players.length + "/" + d.cap);
        Array.prototype.forEach.call(document.querySelectorAll(".c-mode button"), function (b) { b.classList.toggle("on", b.getAttribute("data-m") === comp.mode); b.disabled = phase === "solving"; });
        $("cWatchBadge").hidden = !comp.watch;
        if (comp.watch) {
            var sl = scrList();
            $("cScrs").hidden = true;
            $("cScrs").innerHTML = '<b>' + roundLabel(d) + ' karıştırmaları</b>' + sl.map(function (x, i) { return '<div><span>' + (i + 1) + '.</span><code dir="ltr">' + esc(x) + '</code></div>'; }).join("");
        } else $("cScrs").hidden = true;
        // kendi süreleri
        var t = comp.watch ? [] : myTimes();
        $("cMine").innerHTML = !comp.watch && d.st === "run" && myP() && eligible(comp.uid) ? '<div class="c-mine-h"><span class="c-lbl">Sürelerin</span>' + (t.length && comp.editIdx == null && !cubeMode() ? '<button type="button" class="c-linkbtn" id="cEditLast">✏️ Son süreyi düzenle</button>' : '') + '</div><div class="c-chips">' + slotsArr().map(function (i) {
            if (i >= t.length) return '<span class="c-chip empty">' + (i + 1) + '</span>';
            return '<button type="button" class="c-chip' + (t[i] >= DNF ? " dnf" : "") + (i === comp.editIdx ? " edit" : "") + '" data-ci="' + i + '" title="DNF yap / kaldır">' + fmt(t[i]) + '</button>';
        }).join("") + '</div>' + (t.length >= NS() ? '<div class="c-ao">Ao' + NS() + ' <b>' + fmt(avgOf(t, NS())) + '</b></div>' : "") : "";
        if ($("cEditLast")) $("cEditLast").onclick = startEdit;
        Array.prototype.forEach.call($("cMine").querySelectorAll("[data-ci]"), function (b) {
            b.onclick = function () { var i = +b.getAttribute("data-ci"), on = myTimes()[i] < DNF; if (!on) { compSetDnf(i, on); return; } ask((i + 1) + ". çözüm DNF yapılsın mı?", "DNF yap", true).then(function (ok) { if (ok && comp) compSetDnf(i, on); }); };
        });
        // tablo: her yarışmacı bir sütun; satırlar Sıra, Ao5, 1-5. çözüm
        var rows = rankRows(), out = comp.players.filter(function (p) { return !eligible(p.uid); });
        var si2 = syncInfo(), cur = d.st === "run" ? si2.min : -1;
        var bestOf = slotsArr().map(function (i) { var v = rows.map(function (r) { return r.t[i]; }).filter(function (x) { return x != null && x < DNF; }); return v.length > 1 ? Math.min.apply(null, v) : null; });
        var bestAo = (function () { var v = rows.map(function (r) { return r.a; }).filter(function (x) { return x != null && x < DNF; }); return v.length > 1 ? Math.min.apply(null, v) : null; })();
        var headCells = rows.map(function (r) {
            var badge = r.uid === d.host ? '<span class="c-role own" title="Oda sahibi">' + ic("owner") + 'Sahip</span>' : isMod(r.uid) ? '<span class="c-role mod" title="Moderatör">' + ic("mod") + 'Mod</span>' : '';
            var mb = function (cls, attr, name, label) { return '<button type="button" class="c-ab ' + cls + '" ' + attr + ' title="' + label + '" aria-label="' + label + '">' + ic(name) + '</button>'; };
            var acts = host ? (owner && r.uid !== d.host ? mb(isMod(r.uid) ? "mod on" : "mod", 'data-mod="' + esc(r.uid) + '"', isMod(r.uid) ? "modDel" : "modAdd", isMod(r.uid) ? "Moderatörlüğü al" : "Moderatör yap") +
                    mb("own", 'data-tr="' + esc(r.uid) + '" data-n="' + esc(r.n) + '"', "transfer", "Odayı devret") : '') +
                (r.uid !== comp.uid && r.uid !== d.host ? mb("kick", 'data-k="' + esc(r.uid) + '"', "kick", "Odadan at") : '') : '';
            if (acts) acts = '<div class="c-acts">' + acts + '</div>';
            var off = r.uid !== comp.uid && !onlineOf(r.uid) ? '<span class="c-off" title="Bağlantısı yok / uygulama arka planda">' + ic("offline") + '</span>' : '';
            return '<th class="' + (r.uid === comp.uid ? "me" : "") + '"><div class="c-pn"><span class="c-cx">' + esc(r.n) + '</span>' + off + '</div>' + (badge ? '<div class="c-roles">' + badge + '</div>' : '') + acts + '</th>';
        }).join("");
        var line = function (label, cls, fn) { return '<tr class="' + cls + '"><td class="c-rl">' + label + '</td>' + rows.map(function (r) { return '<td class="' + (r.uid === comp.uid ? "me" : "") + '">' + fn(r) + '</td>'; }).join("") + '</tr>'; };
        // Özet satırları (sıra, ortalamalar) başlıkla birlikte üstte sabit; çözümler en yeni üstte (tablo kendi kutusunda kayar, sayfa uzamaz)
        var tHtml = rows.length ? '<table class="c-grid-t"><thead><tr><th class="c-rl">#</th>' + headCells + '</tr>' +
            line("SIRA", "c-rank", function (r) { return r.a == null ? "-" : (rows.indexOf(r) + 1) + "."; }) +
            line("AO" + NS(), "c-avg", function (r) { return '<b class="' + (bestAo != null && r.a === bestAo ? "best" : "") + '">' + (r.a == null ? "-" : fmt(r.a)) + "</b>"; }) +
            // Ao12 finalinde: son 5 çözümün Ao5'i ve şimdiye kadarki en iyi Ao5 (en iyisi Ao5 rekoru olarak sayılır)
            (NS() === 12 ? line("SON AO5", "c-avg5", function (r) { var t = r.t.filter(function (x) { return x != null; }), a = t.length >= 5 ? avgOf(t.slice(-5), 5) : null; return a == null ? "-" : fmt(a); }) +
                line("EN İYİ AO5", "c-avg5", function (r) { var b = bestAo5(r.t.filter(function (x) { return x != null; })); return b == null ? "-" : "<b>" + fmt(b) + "</b>"; }) : "") +
            '</thead><tbody>' +
            slotsArr().filter(function (i) { return i <= cur || rows.some(function (r) { return r.t[i] != null; }); }).reverse().map(function (i) {
                return line(String(i + 1), i === cur ? "cur" : "", function (r) {
                    var x = r.t[i]; if (x == null) return i === cur ? '<span class="c-wait">…</span>' : "-";
                    var sus = host && window.RACompShare ? (r.sus || (r.sus = RACompShare.suspect(r.t, d.ev)))[i] : null;
                    if (sus) return '<span class="c-sus" title="' + esc(sus) + '">⚠️ ' + fmt(x) + '</span>';
                    var pen = r.uid === comp.uid && !comp.watch && d.st === "run" && i === r.t.length - 1 && comp.editIdx == null && !cubeMode() ? ' <button type="button" class="c-pen" data-edit="1" title="Son süreyi düzenle">✏️</button>' : "";
                    return '<span class="' + (x >= DNF ? "dnf" : bestOf[i] === x ? "best" : "") + '">' + fmt(x) + "</span>" + pen;
                });
            }).join("") + '</tbody></table>' : '<p class="c-now-p">Henüz yarışmacı yok.</p>';
        // dar ekranda kişiler sütun olarak sığmıyorsa tablo yana kaymasın: her yarışmacı bir satır olsun
        // sekme gizliyken genişlik 0 gelir: odanın genişliğinden tahmin et (sekme açılınca gerçek genişlikle yeniden çizilir)
        var tw = ($("cTable") && $("cTable").clientWidth) || Math.min(window.innerWidth || 360, 1180) - 48;
        if (rows.length && rows.length * (host ? 104 : 72) + 52 > tw) {
            // her kişi bir satır: isim, altında bütün çözümleri (1., 2., … sırayla; şu anki işaretli), sağda Ao
            var sl = slotsArr();
            tHtml = '<table class="c-grid-t c-rows"><thead><tr><th class="c-rl">#</th><th class="c-nmh">Yarışmacı · çözümler</th><th>Ao' + NS() + '</th></tr></thead><tbody>' +
                rows.map(function (r, ri) {
                    var me = r.uid === comp.uid, mb = function (cls, attr, name, label) { return '<button type="button" class="c-ab ' + cls + '" ' + attr + ' title="' + label + '" aria-label="' + label + '">' + ic(name) + '</button>'; };
                    var acts = host ? (owner && r.uid !== d.host ? mb(isMod(r.uid) ? "mod on" : "mod", 'data-mod="' + esc(r.uid) + '"', isMod(r.uid) ? "modDel" : "modAdd", isMod(r.uid) ? "Moderatörlüğü al" : "Moderatör yap") +
                        mb("own", 'data-tr="' + esc(r.uid) + '" data-n="' + esc(r.n) + '"', "transfer", "Odayı devret") : '') + (r.uid !== comp.uid && r.uid !== d.host ? mb("kick", 'data-k="' + esc(r.uid) + '"', "kick", "Odadan at") : '') : '';
                    var role = r.uid === d.host ? '<span class="c-rico own" title="Oda sahibi">' + ic("owner") + '</span>' : isMod(r.uid) ? '<span class="c-rico mod" title="Moderatör">' + ic("mod") + '</span>' : '';
                    var off = r.uid !== comp.uid && !onlineOf(r.uid) ? '<span class="c-off" title="Bağlantısı yok / uygulama arka planda">' + ic("offline") + '</span>' : '';
                    // dar ekranda işlemler tek "⋯" düğmesinin arkasında: dokununca kişinin altında açılır
                    var narrow = tw < 560, open = acts && narrow && comp.actsOpen === r.uid;
                    var actCell = !acts ? '' : narrow ? '<button type="button" class="c-ab more' + (open ? " on" : "") + '" data-more="' + esc(r.uid) + '" title="İşlemler" aria-label="İşlemler" aria-expanded="' + (open ? "true" : "false") + '">⋯</button>' : '<span class="c-acts">' + acts + '</span>';
                    var extra = open ? '<tr class="c-actrow"><td colspan="3"><div class="c-acts c-acts-x">' + acts + '</div></td></tr>' : '';
                    var chips = sl.map(function (i) {
                        var x = r.t[i];
                        if (x == null) return '<span class="c-sv' + (i === cur ? " cur" : " fut") + '"><i>' + (i + 1) + '</i>' + (i === cur ? "…" : "–") + '</span>';
                        var sus = host && window.RACompShare ? (r.sus || (r.sus = RACompShare.suspect(r.t, d.ev)))[i] : null;
                        var pen2 = me && !comp.watch && d.st === "run" && i === r.t.length - 1 && comp.editIdx == null && !cubeMode() ? '<button type="button" class="c-pen" data-edit="1" title="Son süreyi düzenle" aria-label="Son süreyi düzenle">✏️</button>' : "";
                        return '<span class="c-sv' + (i === cur ? " cur" : "") + (x >= DNF ? " dnf" : bestOf[i] === x ? " best" : "") + (sus ? " sus" : "") + '"' + (sus ? ' title="' + esc(sus) + '"' : '') + '><i>' + (i + 1) + '</i>' + (sus ? "⚠️" : "") + fmt(x) + pen2 + '</span>';
                    }).join("");
                    return '<tr class="' + (me ? "me" : "") + '"><td class="c-rl">' + (r.a == null ? "–" : (ri + 1) + ".") + '</td>' +
                        '<td class="c-nm"><div class="c-nmw"><span class="c-cx">' + esc(r.n) + '</span>' + role + off + actCell + '</div><div class="c-svs" style="grid-template-columns:repeat(' + Math.min(sl.length, 6) + ',minmax(0,1fr))">' + chips + '</div></td>' +
                        '<td class="c-aot"><b class="' + (bestAo != null && r.a === bestAo ? "best" : "") + '">' + (r.a == null ? "-" : fmt(r.a)) + '</b></td></tr>' + extra;
                }).join("") + '</tbody></table>';
        }
        // tablo değişmediyse yeniden çizme (yoksa butona basarken buton yenilenip tıklama kayboluyor)
        if (comp.tableHtml !== tHtml) { comp.tableHtml = tHtml; $("cTable").innerHTML = tHtml; bindTable(); }
        $("cOut").textContent = out.length ? "Elenenler: " + out.map(function (p) { return p.name; }).join(", ") : "";
        var susL = host && window.RACompShare ? rows.reduce(function (acc, r) { var m = r.sus || RACompShare.suspect(r.t, d.ev); Object.keys(m).forEach(function (i) { acc.push("<b>" + esc(r.n) + "</b> " + (+i + 1) + ". çözüm: " + esc(m[i])); }); return acc; }, []) : [];
        var sb = $("cSus"); if (!sb) { sb = document.createElement("div"); sb.id = "cSus"; sb.className = "c-susbox"; $("cOut").parentNode.insertBefore(sb, $("cOut").nextSibling); }
        sb.hidden = !susL.length; sb.innerHTML = susL.length ? "⚠️ <b>Kontrol et</b> (yalnız yöneticiler görür):<br>" + susL.join("<br>") : "";
        renderComp2();
        streamStrip(rows);
        recordStats();
    }
    function ic(n) { return '<span class="ra-i ra-i-' + n + '">' + (window.RAIcons ? RAIcons.svg(n) : "") + '</span>'; }
    // Tablo düğmeleri tek bir dinleyiciyle (tablo yeniden çizilse de tıklama kaybolmaz)
    window.addEventListener("resize", function () { if (comp && comp.doc && $("cTable")) { clearTimeout(bindTable.rt); bindTable.rt = setTimeout(renderComp, 150); } });
    function bindTable() {
        var t = $("cTable"); if (!t || t.raBound) return; t.raBound = 1;
        t.addEventListener("click", function (e) {
            var b = e.target.closest && e.target.closest("button"); if (!b || !comp) return;
            if (b.hasAttribute("data-more")) { var u = b.getAttribute("data-more"); comp.actsOpen = comp.actsOpen === u ? null : u; renderComp(); return; }
            if (b.hasAttribute("data-edit")) { startEdit(); try { $("cTypeIn").focus(); } catch (x) {} }
            else if (b.hasAttribute("data-mod")) { if (isOwner()) toggleMod(b.getAttribute("data-mod")); }
            else if (b.hasAttribute("data-tr")) { if (isOwner()) transferTo(b.getAttribute("data-tr"), b.getAttribute("data-n")); }
            else if (b.hasAttribute("data-k")) { if (isHost()) kickPlayer(b.getAttribute("data-k")); }
        });
    }
    function renderComp2() {
        var d = comp.doc, host = isHost(), owner = isOwner();
        // organizatör / moderatör kontrolleri
        renderNow();
        $("cOrg").hidden = !host || (d.st === "end" && !!d.fin);
        var who = owner ? '<span class="c-role own">' + ic("owner") + 'Oda sahibi</span>' : '<span class="c-role mod">' + ic("mod") + 'Moderatör</span>';
        if ($("cOrgWho").innerHTML !== who) $("cOrgWho").innerHTML = who;
        $("cStart").hidden = d.st !== "lobby"; $("cStart").disabled = comp.players.length < minPlayers();
        if ($("cStartFin")) { $("cStartFin").hidden = d.st !== "lobby" || !!parsePlan(d); $("cStartFin").disabled = $("cStart").disabled; }
        if ($("cFmtWrap")) $("cFmtWrap").hidden = d.st !== "lobby";
        $("cEnd").hidden = d.st !== "run";
        if ($("cFinish")) $("cFinish").hidden = !(d.st === "end" && !d.fin);
        if ($("cCloseRoom")) { $("cCloseRoom").hidden = !owner; $("cCloseRoom").disabled = false; }
        if ($("cStream") && !$("cStream").raB) { $("cStream").raB = 1; $("cStream").onclick = function () { setStream(!streamOn()); }; }
        if ($("cSettings")) { $("cSettings").hidden = !owner; if (!$("cSettings").raB) { $("cSettings").raB = 1; $("cSettings").onclick = function () { $("cMenu").hidden = true; openCompSettings(); }; } }
        $("cShowRes").hidden = !hist().length;
        $("cHint").textContent = comp.watch ? "👁 İzleyici modundasın: tablo canlı güncellenir." : d.st === "lobby" ? (host ? (devRole ? "Turu başlatabilirsin (geliştirici: tek başına da olur)." : "Yarışmacılar katılınca turu başlat (en az 2 kişi).") : "Organizatörün turu başlatması bekleniyor.") : d.st === "run" ? "Herkes " + NS() + " çözümü bitirince tur kendiliğinden biter." : d.st === "prep" ? "Hazırlık: yeni katılımcılar şimdi girebilir." : (d.fin ? "Final bitti." : "Tur bitti.");
        renderModeUi();
    }
    /* --- şu an canlı yarışmalar (izle) --- */
    var liveT = 0;
    function loadLive() {
        var box = $("cLive"); if (!box) return;
        if (!betaOk) { $("cLiveWrap").hidden = true; if ($("cOpenWrap")) $("cOpenWrap").hidden = true; return; }
        // son güncellenen 15 yarışma (tümünü listelemek pahalı)
        var q = { structuredQuery: { from: [{ collectionId: "comps" }], orderBy: [{ field: { fieldPath: "ts" }, direction: "DESCENDING" }], limit: 15 } };
        apiAny(":runQuery", { method: "POST", body: JSON.stringify(q) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (arr) {
            var d = { documents: (arr || []).filter(function (x) { return x.document; }).map(function (x) { return x.document; }) };
            var now = Date.now();
            var all = (d.documents || []).map(function (x) { var o = parseDoc(x); o.code = x.name.split("/").pop(); o.up = Date.parse(x.updateTime) || 0; return o; });
            renderOpen(all.filter(function (o) { return !closedRooms[o.code] && (o.st === "lobby" || o.st === "prep" || (o.st === "end" && !o.fin)) && now - o.up < 6 * 3600000; }).sort(function (a, b) { return b.up - a.up; }).slice(0, 10));
            var list = (d.documents || []).map(function (x) { var o = parseDoc(x); o.code = x.name.split("/").pop(); o.up = Date.parse(x.updateTime) || 0; return o; })
                // başlatılmamış (lobi) yarışmalar listede görünmez
                .filter(function (o) { return o.st && o.st !== "lobby" && now - o.up < 6 * 3600000 && !(o.st === "end" && o.fin); })
                .sort(function (a, b) { return b.up - a.up; }).slice(0, 10);
            $("cLiveWrap").hidden = !list.length;
            if (!list.length) return;
            return Promise.all(list.map(function (o) {
                return Promise.all([countDocs("/comps/" + o.code + "/p"), countFresh(o.code)]).then(function (c) { o.n = c[0]; o.w = Math.max(0, c[1] - c[0]); return o; });
            })).then(function (rows) {
                rows = rows.filter(function (o) { return o.n > 0; }); // kimsenin kalmadığı oda izlenecek yarışma değildir
                $("cLiveWrap").hidden = !rows.length;
                box.innerHTML = rows.map(function (o) {
                    var stt = o.st === "lobby" ? "Lobi" : o.st === "run" ? roundLabel(o) + " sürüyor" : roundLabel(o) + " bitti";
                    return '<div class="c-live"><span class="c-dot' + (o.st === "run" ? " on" : "") + '"></span><div class="c-live-tx"><b>' + esc(o.name || "Ev yarışması") + '</b><small>' + evName(o.ev) + ' · ' + stt + ' · 👤 ' + o.n + '/' + o.cap + ' · 👁 ' + o.w + ' izliyor · ' + esc(o.hName || "") + '</small></div>' +
                        '<button type="button" class="btn sm" data-watch="' + esc(o.code) + '">👁 İzle</button></div>';
                }).join("");
                Array.prototype.forEach.call(box.querySelectorAll("[data-watch]"), function (b) { b.onclick = function () { joinComp(b.getAttribute("data-watch"), true); }; });
            });
        }).catch(function () { $("cLiveWrap").hidden = true; });
    }
    // Katılmaya açık yarışmalar (lobi ya da tur arası)
    function renderOpen(list) {
        var wrap = $("cOpenWrap"), box = $("cOpen"); if (!box) return;
        wrap.hidden = !list.length; if (!list.length) { box.innerHTML = ""; return; }
        Promise.all(list.map(function (o) {
            return countDocs("/comps/" + o.code + "/p").then(function (n) { o.n = n; return o; });
        })).then(function (rows) {
            // Boş odalar listede görünmez; 16 dk'dır boş ve değişmeyen oda temizlenir (kimse kalmadıysa açık durmasın)
            rows.forEach(function (o) { if (!o.n && signedIn() && Date.now() - o.up > 16 * 60000 && !closedRooms[o.code]) { closedRooms[o.code] = 1; (o.host === Account.user().uid ? closeRoom(o.code, true) : closeEmpty(o.code)); } });
            rows = rows.filter(function (o) { return o.n > 0 || (signedIn() && o.host === Account.user().uid && !closedRooms[o.code]); });
            wrap.hidden = !rows.length;
            box.innerHTML = rows.map(function (o) {
                var full = o.n >= o.cap, mine = signedIn() && o.host === Account.user().uid;
                if (mine) return '<div class="c-live"><span class="c-dot on"></span><div class="c-live-tx"><b>' + esc(o.name || "Ev yarışması") + ' <small>(senin odan)</small></b><small>' + evName(o.ev) + ' · ' + esc(o.code) + ' · 👤 ' + o.n + '/' + o.cap + '</small></div>' +
                    '<button type="button" class="btn primary sm" data-join="' + esc(o.code) + '">Dön</button><button type="button" class="btn sm" data-close="' + esc(o.code) + '" title="Odayı kapat">🗑</button></div>';
                return '<div class="c-live"><span class="c-dot on"></span><div class="c-live-tx"><b>' + esc(o.name || "Ev yarışması") + '</b><small>' + evName(o.ev) + ' · ' + (o.st === "lobby" ? "Başlamayı bekliyor" : o.st === "prep" ? roundLabel(o) + " hazırlığı · katılım açık" : roundLabel(o) + " bitti, yeni tur bekleniyor") + ' · 👤 ' + o.n + '/' + o.cap + ' · ' + esc(o.hName || "") + '</small></div>' +
                    (full ? '<span class="ak-pill">Dolu</span>' : '<button type="button" class="btn primary sm" data-join="' + esc(o.code) + '">Katıl</button>') + '</div>';
            }).join("");
            Array.prototype.forEach.call(box.querySelectorAll("[data-join]"), function (b) { b.onclick = function () { $("cJoinIn").value = b.getAttribute("data-join"); joinComp(b.getAttribute("data-join")); }; });
            Array.prototype.forEach.call(box.querySelectorAll("[data-close]"), function (b) { b.onclick = function () {
                ask("Bu oda kapatılsın mı? Oda ve içindeki kayıtlar silinir.", "Odayı kapat", true).then(function (go) {
                    if (!go) return;
                    var cc = b.getAttribute("data-close"); b.disabled = true;
                    closeRoom(cc).then(function (ok) { if (ok) { closedRooms[cc] = 1; forgetRoom(); } loadLive(); showResume(); });
                });
            }; });
        });
    }
    function initCompRole() {
        checkDev();
        isOrgUser().then(function (ok) { $("cCreateBox").classList.toggle("locked", !ok); $("cCreate").disabled = !ok; $("cOrgNote").hidden = ok; });
        // Herkese açık: izlemek için giriş gerekmez, katılmak için giriş yeterli
        var p = Promise.resolve(true);
        betaP = p.then(function (ok) {
            var was = betaOk; betaOk = ok;
            document.body.classList.remove("c-locked");
            if ($("cBeta")) $("cBeta").innerHTML = signedIn() ? "🔒 Ev yarışması şu an <b>test aşamasında</b>: yalnızca <b>tester</b>, <b>organizatör</b> ve <b>geliştirici</b> rolündekiler kullanabilir. Yakında herkese açılacak!" : '🔒 Ev yarışması şu an <b>test aşamasında</b>. Rolün varsa <button type="button" class="c-linkbtn" id="cBetaLogin">giriş yap</button>.';
            if ($("cBetaLogin")) $("cBetaLogin").onclick = function () { Account.openLogin && Account.openLogin(); };
            if (ok && !was && !comp) loadLive();
            return ok;
        });
    }
    function initComp() {
        initCompRole();
        loadLive(); clearInterval(liveT); liveT = setInterval(function () { if (!comp && document.visibilityState === "visible") loadLive(); }, 180000); // 15 okuma: 3 dakikada bir
        $("cCreate").onclick = createComp; bindPlan();
        if ($("cCapR")) $("cCapR").oninput = function () { if ($("cCapN")) $("cCapN").value = this.value; if ($("cCapV")) $("cCapV").textContent = this.value; };
        if ($("cCapN")) $("cCapN").oninput = $("cCapN").onchange = function (e) { var v = Math.round(+this.value); if (v >= 8 && v <= 24) $("cCapR").value = v; else if (e.type === "change") { v = Math.max(8, Math.min(24, v || 8)); this.value = v; $("cCapR").value = v; } };
        $("cJoin").onclick = function () { joinComp($("cJoinIn").value); };
        $("cJoinIn").onkeydown = function (e) { if (e.key === "Enter") joinComp($("cJoinIn").value); };
        if ($("cLoginNote")) $("cLoginNote").hidden = signedIn() || !!(window.Account && Account.isPending && Account.isPending());
        if ($("cLoginBtn")) $("cLoginBtn").onclick = function () { Account.openLogin && Account.openLogin(); };
        // Yenile: sayfayı yenilemeden listeyi / odayı güncelle
        var spin = function (b, txt) { b.classList.add("spin"); b.textContent = "🔄 Yenileniyor…"; setTimeout(function () { b.classList.remove("spin"); b.textContent = txt || "✓ Yenilendi"; setTimeout(function () { b.textContent = "🔄 Yenile"; }, 1500); }, 900); };
        if ($("cRules")) {
            $("cRules").onclick = showRules;
            // ilk girişte bir kez açılır
            var seen = false; try { seen = !!localStorage.getItem("ra-ev-rules"); } catch (e) {}
            if (!seen && !/[?&]ev=/.test(location.search)) setTimeout(showRules, 600);
        }
        if ($("cRefresh")) $("cRefresh").onclick = function () {
            spin(this); initCompRole(); betaP.then(function (ok) { if (ok && !comp) { loadLive(); showResume(); } });
        };
        if ($("cRoomRefresh")) $("cRoomRefresh").onclick = function () {
            if (!comp) return; spin(this);
            var c = comp;
            Promise.all([apiAny(cPath(), { method: "GET" }), apiAny(cPath("/p?pageSize=50"), { method: "GET" })]).then(function (rs) {
                if (!rs[0].ok) throw new Error(rs[0].status);
                return Promise.all([rs[0].json(), rs[1].ok ? rs[1].json() : {}]);
            }).then(function (res) {
                if (comp !== c) return;
                comp.tableHtml = ""; comp.chatKey = null; comp.wT = 0;
                applyComp(parseDoc(res[0]), parsePlayers(res[1]));
                chatLoad(true); heartbeat(); if (!comp.live) liveStart();
            }).catch(function (e) { cMsg("Yenilenemedi (" + esc(e.message) + ").", 1); });
        };
        $("cLeave").onclick = function () {
            if (!comp) { leaveComp(); return; }
            var playing = !comp.watch && myP() && comp.doc && comp.doc.st !== "lobby";
            var alone = !comp.watch && myP() && comp.players.filter(function (p) { return p.uid !== comp.uid; }).length === 0;
            var msg = comp.watch ? "İzlemeyi bırakıp odadan çıkılsın mı?" : alone && isOwner() ? "Odada senden başka kimse yok. Çıkarsan <b>oda kapanır</b>." : playing ? "Yarışmadan çıkılsın mı? Bu turdaki sürelerin sayılmaz; bir sonraki turun hazırlık süresinde geri dönebilirsin." : "Yarışmadan çıkılsın mı?";
            var c0 = comp;
            ask(msg, "Çık", !!(alone && isOwner())).then(function (ok) { if (ok && comp === c0) leaveComp(true); });
        };
        $("cStart").onclick = function () { startRound(false, 0, +(($("cFmt") || {}).value || 5)); };
        if ($("cStartFin")) $("cStartFin").onclick = function () { var c0 = comp, f = +(($("cFmt") || {}).value || 5); ask("İlk tur doğrudan final olsun mu? (" + (f === 12 ? "Ao12" : "Ao5") + ") Final bitince yarışma biter, birincisi şampiyon olur.", "🏆 Finali başlat").then(function (ok) { if (ok && comp && comp === c0) startRound(true, 0, f); }); };
        if ($("cFinish")) $("cFinish").onclick = finishComp;
        if ($("cCloseRoom")) $("cCloseRoom").onclick = function () {
            if (!comp || !isOwner()) return;
            var btn = this, c0 = comp;
            ask("Oda kapatılsın mı? Oda ve içindeki kayıtlar silinir, herkes odadan çıkar.", "Odayı kapat", true).then(function (go) { if (go && comp === c0) doCloseRoom(btn); });
        };
        function doCloseRoom(btn) {
            var code = comp.code; btn.disabled = true; comp.closing = true;
            closeRoom(code).then(function (ok) {
                if (!ok) { if (comp) comp.closing = false; $("cCloseRoom").disabled = false; return; }
                closedRooms[code] = 1;
                if (comp && comp.code === code) { comp.watch = true; leaveComp(); }
                forgetRoom(); if ($("cResume")) $("cResume").hidden = true;
                cMsg("Oda kapatıldı.");
            });
        }
        if ($("cChatForm")) {
            $("cChatForm").onsubmit = function (e) { e.preventDefault(); chatSend(); };
            $("cChatLoginBtn").onclick = function () { Account.openLogin && Account.openLogin(); };
        }
        $("cEnd").onclick = function () { var c0 = comp; ask("Tur şimdi bitirilsin mi? Eksik çözümü olanların ortalaması olmaz.", "Turu bitir").then(function (ok) { if (ok && comp && comp === c0) endRound(); }); };
        $("cShowRes").onclick = function () { var h = hist(); if (h.length) showRoundResults(h[h.length - 1]); };
        Array.prototype.forEach.call(document.querySelectorAll(".c-mode button"), function (b) { b.onclick = function () { setMode(b.getAttribute("data-m")); }; });
        $("cTypeOk").onclick = function () { typeSave(""); };
        $("cTypeP2").onclick = function () { typeSave("+2"); };
        $("cTypeDnf").onclick = function () { typeSave("dnf"); };
        $("cTypeIn").onkeydown = function (e) { if (e.key === "Enter") typeSave(""); };
        $("cTypeIn").oninput = typePreview;
        $("cCopy").onclick = function () {
            var link = location.origin + "/icerikler/ev-yarismasi?" + (comp && comp.watch ? "izle=" : "ev=") + (comp && comp.code);
            var done = function () { $("cCopy").textContent = "Kopyalandı ✓"; setTimeout(function () { $("cCopy").textContent = "🔗 Davet bağlantısı"; }, 1500); };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () {}); else prompt("Bağlantı:", link);
        };
        ["akPad", "akMini"].forEach(function (id) {
            var el = $(id);
            function inBtn(e) { var b = e.target.closest("button"); return b && b.id !== "akPad"; }
            el.addEventListener("touchstart", function (e) { if (!manualOn() || inBtn(e)) return; e.preventDefault(); manualDown(); }, { passive: false });
            el.addEventListener("touchend", function (e) { if (!manualOn() && phase !== "holding") return; if (inBtn(e)) return; e.preventDefault(); manualUp(); }, { passive: false });
            el.addEventListener("mousedown", function (e) { if (manualOn() && !inBtn(e)) manualDown(); });
            el.addEventListener("mouseup", function (e) { if (!inBtn(e)) manualUp(); });
        });
    }

    /* ---------- sekmeler ve başlangıç ---------- */
    function setTab(t) {
        tab = t;
        Array.prototype.forEach.call(document.querySelectorAll(".ak-tab"), function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === t); });
        el("akComp").hidden = t !== "comp"; el("akAnalysisExtra").hidden = t !== "analysis";
        el("akNew").hidden = t !== "analysis";
        el("akPad").hidden = true; el("cType").hidden = true;
        el("akConnBox").hidden = t === "comp"; // yarışmada akıllı küp kullanılmıyor
        if (t === "duel") { setScramble(hook("scramble") || ""); return; }
        if (t === "analysis") newScramble();
        else if (t === "comp") { if (comp && comp.doc) nextScramble(true); else setScramble(""); }
    }
    function init() {
        SOLVED_STR = new Cube().asString();
        if (!supported()) {
            $("akNoBt").hidden = false; $("akConnect").disabled = true;
            if (window.RA_BT_UPDATE) $("akNoBt").textContent = "Uygulaman Bluetooth'u desteklemeyen eski bir sürüm. Akıllı küp için Rubik Academy uygulamasını Play Store'dan güncelle.";
        }
        $("akConnect").onclick = connect;
        if ($("cCubeGo")) { $("cCubeGo").onclick = connect; $("cCubeOff").onclick = disconnect; }
        if ($("cCubeRs")) $("cCubeRs").onclick = resetModel;
        // çözüm takılırsa (bağlantı, kaçan hamle…) süre DNF olarak kaydedilir
        if ($("cCubeDnf")) $("cCubeDnf").onclick = function () {
            ask("Bu çözüm DNF olarak kaydedilsin mi?", "DNF gir", true).then(function (ok) {
                if (!ok || phase !== "solving" || tab !== "comp" || !comp) return;
                stopTick(); phase = "done"; miniHide(); seq = []; $("akTime").textContent = "DNF";
                compDone(DNF); renderHint();
            });
        };
        $("akDisc").onclick = disconnect;
        $("akReset").onclick = resetModel;
        $("akNew").onclick = function () { autoScr = false; newScramble(); };
        $("akDnf").onclick = toggleDnf; $("akMiniDnf").onclick = toggleDnf;
        $("akMiniX").onclick = miniHide;
        // bitmiş süreye dokununca kapanır (DNF düğmesi hariç)
        $("akMini").addEventListener("click", function (e) { if (/\bdone\b/.test($("akMini").className) && !e.target.closest("button")) miniHide(); });
        Array.prototype.forEach.call(document.querySelectorAll(".ak-tab"), function (b) { b.onclick = function () { setTab(b.getAttribute("data-tab")); }; });
        $("akFinal").onclick = function (e) { if (e.target === $("akFinal")) closeFinal(); };
        var qs = new URLSearchParams(location.search), ev = qs.get("ev"), EV_PAGE = window.AK_PAGE === "ev";
        if (window.AK_PAGE === "duel") { renderStages(null); setTab("duel"); hook("init"); return; }
        // Ev yarışması ayrı sayfada: eski bağlantılar oraya gitsin
        if (!EV_PAGE && (ev || qs.get("tab") === "ev")) { location.replace("/icerikler/ev-yarismasi" + (ev ? "?ev=" + encodeURIComponent(ev) : "")); return; }
        renderStages(null); renderHist();
        if (EV_PAGE) initComp(); // ev yarışması yalnız kendi sayfasında çalışır (Akıllı Küp sayfasında boşuna Firebase okuması yapmasın)
        if (EV_PAGE) {
            setTab("comp");
            var iz = qs.get("izle");
            if (iz) {
                var tryIz = function () { if (signedIn() && !comp) joinComp(iz, true); };
                if (window.Account && Account.onChange) Account.onChange(function (u) { if (u) tryIz(); });
                setTimeout(function () { if (!comp) { if (signedIn()) tryIz(); else if (!(Account.isPending && Account.isPending())) cMsg("Yarışmayı izlemek için giriş yap.", 1); } }, 1500);
            }
            if (!ev && !iz) {
                // açık odam varsa "Odana dön"; ?ev yoksa da sayfa yenilenince odaya geri dönülebilsin
                if (window.Account && Account.onChange) Account.onChange(function (u) { if (u) betaP.then(function (ok) { if (ok) showResume(); }); });
                setTimeout(function () { if (signedIn()) betaP.then(function (ok) { if (ok) showResume(); }); }, 1500);
            }
            if (ev) {
                if ($("cJoinIn")) $("cJoinIn").value = String(ev).toUpperCase().slice(0, 5);
                var tryEv = function () { if (signedIn() && !comp) joinComp(ev); };
                if (window.Account && Account.onChange) Account.onChange(function (u) { if (u) tryEv(); else cMsg("Yarışmaya katılmak için giriş yap.", 1); });
                setTimeout(tryEv, 1200);
            }
        }
        if (!EV_PAGE) setTab("analysis");
        if (EV_PAGE && window.Account && Account.onChange) Account.onChange(function () { $("cLoginNote").hidden = signedIn(); initCompRole(); if (comp) chatUi(); });
    }
    // Ev yarışması sayfasında emojiler yerine RA ikonları
    if (window.RAIcons && $("akComp")) RAIcons.watch([$("cJoinCard"), $("akComp"), $("akFinal"), document.querySelector(".ev-how")]);
    // çözümü bırak (pes et): karıştırırken, hazırken ya da çözerken DNF olarak biter
    function giveUp(why) {
        if (phase === "solving") stopTick();
        phase = "done"; dev = [];
        $("akTime").textContent = "DNF";
        setLast(DNF, true, why || "Bırakıldı"); miniShow("done"); renderHint();
        hook("done", DNF);
    }
    window.AkilliKup = { setScramble: setScramble, giveUp: giveUp, genScramble: genScramble, officialScr: officialScr, setTab: setTab, renderHint: function () { renderHint(); },
        state: function () { return { phase: phase, conn: !!conn, scr: scr, prog: prog, total: scrMoves.length }; }, comp: function () { return comp; }, refreshRole: function () { initCompRole(); return betaP; } }; // test/geliştirme için
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
