/* Kamera Timer (geliştiricilere özel, deneysel)
   MediaPipe Hand Landmarker ile eller takip edilir:
   - eller hareket ediyor  → karıştırma (scramble gösterilir)
   - eller sabit           → turuncu, sonra yeşil (hazır)
   - yeşilken el kalkar     → süre başlar (başlangıç = son sabit kare)
   - eller başlangıç yerine dönüp sabitlenir → süre durur (bitiş = sabitlenmenin başladığı an)
   - karıştırırken her el hareketi patlaması bir hamle sayılır, karıştırma hamle hamle ilerler (tahmini; hamleye dokunarak / ← → ile düzeltilir)
   - kamera karesi ve eklemler aynı tuvale birlikte çizilir: iskelet görüntünün gerisinde kalmaz
   Görüntü cihazdan çıkmaz; model ve wasm jsDelivr / Google Storage'dan bir kez indirilir. */
(function () {
    "use strict";
    var $ = function (id) { return document.getElementById(id); };

    var MP_VER = "0.10.14";
    var MP_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MP_VER;
    var MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
    var LS_TIMES = "ra-kamtimer-times", LS_OPTS = "ra-kamtimer-opts";

    /* ---------- ayarlar (hareket: el boyu / saniye) ---------- */
    var STILL_V = 0.55;      // bunun altı "sabit"
    var MOVE_V = 1.6;        // yeşilken bunun üstü "kalktı" → başla
    var ORANGE_MS = 300;     // sabit kalınca turuncu
    var GREEN_MS = 1000;     // sabit kalınca yeşil
    var STOP_MS = 280;       // çözümden sonra bu kadar sabit kalınca dur
    var MIN_SOLVE_MS = 1000; // çok kısa sürede durmasın
    var LOST_MS = 180;       // yeşilken el bu kadar kaybolursa (hızlı kaldırma) başla
    var REST_R = 1.3;        // yerine dönme yarıçapı (el boyu cinsinden)
    // hamle algılama: el içi hareket (bilek dönüşü + parmak vuruşu); elin bütün olarak taşınması sayılmaz
    var TURN_REF = 3.2;      // bilek dönüşü: avuç genişlik vektörünün değişimi (el boyu / sn)
    var FLICK_REF = 6.0;     // parmak vuruşu: işaret/orta parmak ucunun avuca göre hızı (el boyu / sn)
    var EV_ON = 1.0, EV_OFF = 0.45; // birleşik sinyal eşikleri
    var EV_MIN = 40, EV_GAP = 170, DOUBLE_WIN = 320; // ms

    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

    /* ---------- karıştırma ---------- */
    var FACES = "URFDLB";
    function genScramble(ev) {
        var sfx = ["", "'", "2"], out = [], last = -1, prev = -1;
        if (ev === "222") {
            while (out.length < 10) { var g = Math.floor(Math.random() * 3); if (g === last) continue; out.push("RUF"[g] + sfx[Math.floor(Math.random() * 3)]); last = g; }
            return out.join(" ");
        }
        while (out.length < 20) {
            var f = Math.floor(Math.random() * 6);
            if (f === last || (f % 3 === last % 3 && f % 3 === prev % 3)) continue;
            out.push(FACES[f] + sfx[Math.floor(Math.random() * 3)]); prev = last; last = f;
        }
        return out.join(" ");
    }

    /* ---------- süre biçimi / istatistik ---------- */
    function fmt(ms) {
        if (ms == null) return "-";
        if (ms === Infinity) return "DNF";
        var cs = Math.floor(ms / 10), s = Math.floor(cs / 100), c = cs % 100;
        var str = (c < 10 ? "0" : "") + c;
        if (s >= 60) { var m = Math.floor(s / 60); s %= 60; return m + ":" + (s < 10 ? "0" : "") + s + "." + str; }
        return s + "." + str;
    }
    function val(r) { return r.pen === "dnf" ? Infinity : r.t + (r.pen === "+2" ? 2000 : 0); }
    function aoN(list, n) {
        if (list.length < n) return null;
        var v = list.slice(0, n).map(val).sort(function (a, b) { return a - b; });
        var k = Math.ceil(n * 0.05), mid = v.slice(k, n - k);
        if (mid.some(function (x) { return x === Infinity; })) return Infinity;
        return mid.reduce(function (a, b) { return a + b; }, 0) / mid.length;
    }

    var times = [];
    try { times = JSON.parse(lsGet(LS_TIMES)) || []; } catch (e) { times = []; }
    function saveTimes() { lsSet(LS_TIMES, JSON.stringify(times.slice(0, 500))); }

    function renderTimes() {
        var ok = times.map(val).filter(function (x) { return x !== Infinity; });
        $("sBest").textContent = ok.length ? fmt(Math.min.apply(null, ok)) : "-";
        $("sAo5").textContent = fmt(aoN(times, 5));
        $("sAo12").textContent = fmt(aoN(times, 12));
        $("sMean").textContent = ok.length ? fmt(ok.reduce(function (a, b) { return a + b; }, 0) / ok.length) : "-";
        $("ktCount").textContent = times.length;
        var L = $("ktList");
        if (!times.length) { L.innerHTML = '<div class="kt-empty">Henüz süre yok.</div>'; return; }
        L.innerHTML = "";
        times.forEach(function (r, i) {
            var row = document.createElement("div"); row.className = "kt-tr"; row.title = r.scr || "";
            row.innerHTML = '<span class="n">' + (times.length - i) + '</span><span class="t" dir="ltr"></span>' +
                '<span class="b"><button data-p="+2">+2</button><button data-p="dnf">DNF</button><button data-p="del" aria-label="Sil">✕</button></span>';
            row.querySelector(".t").textContent = r.pen === "dnf" ? "DNF" : fmt(val(r)) + (r.pen === "+2" ? "+" : "");
            row.querySelectorAll("button").forEach(function (b) {
                var p = b.getAttribute("data-p");
                if (p === r.pen) b.className = "on";
                b.onclick = function () {
                    if (p === "del") { if (!confirm("Bu süre silinsin mi?")) return; times.splice(i, 1); }
                    else r.pen = r.pen === p ? "" : p;
                    saveTimes(); renderTimes();
                };
            });
            L.appendChild(row);
        });
    }

    /* ---------- seçenekler ---------- */
    var opts = { one: false, rest: true, sens: 1, debug: false, ev: "333", auto: true };
    try { var o = JSON.parse(lsGet(LS_OPTS)); if (o) for (var k in opts) if (k in o) opts[k] = o[k]; } catch (e) {}
    function saveOpts() { lsSet(LS_OPTS, JSON.stringify(opts)); }
    function need() { return opts.one ? 1 : 2; }
    // hassasiyet yüksek → eşikler düşük
    function stillV() { return STILL_V / opts.sens; }
    function moveV() { return MOVE_V / opts.sens; }

    /* ---------- durum ---------- */
    var landmarker = null, stream = null, running = false, lastVideoT = -1, rafId = 0;
    var video, canvas, ctx;
    var state = "off";   // off | loading | nohands | scrambling | orange | green | solving | done
    var scr = "";
    var hands = [];      // [{key, pts, scale, v, cx, cy}]
    var prevByKey = {};  // key → {pts, t, v}
    var instMax = 0;
    var stillSince = 0, lastStillTs = 0, lostSince = 0, rest = null;
    var t0 = 0, stopCand = 0, tickId = 0, lastTime = null;

    var scrMoves = [], mvIdx = 0, evOn = 0, evOff = 0, lastMoveTs = 0, absorbDouble = false, sig = 0, sigTurn = 0, sigFlick = 0;
    function setScramble(s) {
        scr = s; scrMoves = s.split(" "); mvIdx = 0;
        var box = $("ktScr"); box.innerHTML = "";
        scrMoves.forEach(function (m, i) {
            var sp = document.createElement("span"); sp.className = "kt-mv"; sp.textContent = m;
            sp.onclick = function (e) { e.stopPropagation(); if (state !== "solving") setMv(i); };
            box.appendChild(sp);
        });
        renderMv();
    }
    function setMv(i) { mvIdx = Math.max(0, Math.min(scrMoves.length, i)); absorbDouble = false; renderMv(); }
    function renderMv() {
        var box = $("ktScr"), kids = box.children, fin = mvIdx >= scrMoves.length;
        for (var i = 0; i < kids.length; i++) kids[i].className = "kt-mv" + (i < mvIdx ? " done" : i === mvIdx ? " cur" : "");
        box.classList.toggle("fin", fin);
        box.classList.toggle("solving", state === "solving");
        $("ktProg").textContent = state === "solving" ? "" : fin ? "✅ Karıştırma bitti — ellerini masaya koy" : (mvIdx + 1) + " / " + scrMoves.length + (opts.auto ? "  ·  hamleler hareketinle ilerler" : "  ·  → ile ilerlet");
    }
    function newScramble() { setScramble(genScramble(opts.ev)); }

    var HINTS = {
        off: "Başlamak için kamerayı aç.",
        loading: "El takip modeli yükleniyor…",
        nohands: "Ellerini kameraya göster.",
        scrambling: "Karıştır. Bitince ellerini masaya koy ve sabit tut.",
        orange: "Sabit tut…",
        green: "Hazır! Ellerini kaldırınca süre başlar.",
        solving: "Çözülüyor… ellerini yerine koyunca durur (dokun / boşluk ile de durur).",
        done: "Yeni çözüm için karıştırmaya başla."
    };
    var SUBS = { off: "Kamerayı aç", loading: "Yükleniyor…", nohands: "Ellerini göster", scrambling: "Karıştır", orange: "Sabit tut", green: "Kaldır → başla", solving: "", done: "" };
    var LABELS = { off: "Kamera kapalı", loading: "Yükleniyor", nohands: "El yok", scrambling: "🔀 Karıştırılıyor", orange: "🟠 Bekle", green: "🟢 Hazır", solving: "⏱️ Çözülüyor", done: "✅ Bitti" };

    function setState(s) {
        if (state === s) return;
        state = s;
        $("ktState").textContent = LABELS[s] || s;
        $("ktHint").textContent = HINTS[s] || "";
        var c = s === "orange" ? "orange" : s === "green" ? "green" : "";
        $("ktL1").className = "kt-light " + c; $("ktL2").className = "kt-light " + c;
        var big = $("ktBig");
        big.className = "kt-big " + c;
        if (s === "orange" || s === "green") big.textContent = "0.00";
        $("ktSub").textContent = SUBS[s] || "";
        if (s === "green" || s === "orange") { if (mvIdx < scrMoves.length && mvIdx > scrMoves.length - 4) setMv(scrMoves.length); }
        renderMv();
    }

    /* ---------- kamera + model ----------
       Model ayrı bir iş parçacığında (Web Worker) çalışır: sayfa, süre ve kamera görüntüsü kasmaz.
       Worker açılamazsa ana iş parçacığında çalışır (kare atlayarak). */
    var WORKER_SRC = [
        "var lm = null;",
        "self.onmessage = function (e) {",
        "  var d = e.data;",
        "  if (d.type === 'init') {",
        "    import(d.url + '/vision_bundle.mjs').then(function (mp) {",
        "      return mp.FilesetResolver.forVisionTasks(d.url + '/wasm').then(function (files) {",
        "        function mk(dlg) { return mp.HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: d.model, delegate: dlg }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 }); }",
        "        return mk('GPU').then(function (l) { return [l, 'GPU']; }, function () { return mk('CPU').then(function (l) { return [l, 'CPU']; }); });",
        "      });",
        "    }).then(function (r) { lm = r[0]; self.postMessage({ type: 'ready', dlg: r[1] }); },",
        "            function (err) { self.postMessage({ type: 'error', msg: String((err && err.message) || err) }); });",
        "  } else if (d.type === 'frame') {",
        "    var res = null;",
        "    try { res = lm.detectForVideo(d.bmp, d.ts); } catch (err) {}",
        "    try { d.bmp.close(); } catch (err) {}",
        "    self.postMessage({ type: 'result', ts: d.ts, landmarks: res ? res.landmarks : [], handedness: res ? (res.handedness || res.handednesses) : [] });",
        "  }",
        "};"
    ].join("\n");
    var worker = null, busy = false, delegate = "";

    function startWorker() {
        return new Promise(function (resolve, reject) {
            var w;
            try { w = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }))); } catch (e) { reject(e); return; }
            var to = setTimeout(function () { w.terminate(); reject(new Error("worker zaman aşımı")); }, 45000);
            w.onmessage = function (e) {
                var d = e.data;
                if (d.type === "ready") { clearTimeout(to); worker = w; delegate = d.dlg; w.onmessage = onWorkerMsg; resolve(); }
                else if (d.type === "error") { clearTimeout(to); w.terminate(); reject(new Error(d.msg)); }
            };
            w.onerror = function (e) { clearTimeout(to); w.terminate(); reject(e); };
            w.postMessage({ type: "init", url: MP_URL, model: MODEL_URL });
        });
    }
    function loadMain() {
        return import(MP_URL + "/vision_bundle.mjs").then(function (mp) {
            return mp.FilesetResolver.forVisionTasks(MP_URL + "/wasm").then(function (files) {
                function mk(dlg) {
                    return mp.HandLandmarker.createFromOptions(files, {
                        baseOptions: { modelAssetPath: MODEL_URL, delegate: dlg },
                        runningMode: "VIDEO", numHands: 2,
                        minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5
                    });
                }
                return mk("GPU").then(function (l) { delegate = "GPU"; return l; }, function () { delegate = "CPU"; return mk("CPU"); });
            });
        }).then(function (l) { landmarker = l; });
    }
    function loadModel() {
        if (worker || landmarker) return Promise.resolve();
        return startWorker().catch(function (e) { console.warn("Worker açılamadı, ana iş parçacığı kullanılıyor:", e); worker = null; return loadMain(); });
    }
    function onWorkerMsg(e) {
        var d = e.data;
        if (d.type !== "result") return;
        busy = false;
        if (running) handleResult(d, d.ts);
    }

    function startCam() {
        if (running) { stopCam(); return; }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $("ktHint").textContent = "Bu tarayıcı kamerayı desteklemiyor."; return; }
        setState("loading");
        $("ktCam").disabled = true;
        Promise.all([
            navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false }),
            loadModel()
        ]).then(function (r) {
            stream = r[0];
            video.srcObject = stream;
            return video.play();
        }).then(function () {
            running = true;
            $("ktCover").hidden = true;
            $("ktCam").textContent = "⏹ Kamerayı kapat";
            $("ktCam").disabled = false;
            setState("nohands");
            loop();
        }).catch(function (e) {
            console.warn(e);
            if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
            $("ktCam").disabled = false;
            setState("off");
            $("ktHint").textContent = (e && e.name === "NotAllowedError") ? "Kamera izni verilmedi." : "Kamera ya da el takip modeli açılamadı.";
        });
    }
    function stopCam() {
        running = false; cancelAnimationFrame(rafId);
        if (state === "solving") cancelSolve();
        busy = false;
        if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
        stream = null; video.srcObject = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        hands = []; prevByKey = {};
        $("ktCover").hidden = false;
        $("ktCam").textContent = "📷 Kamerayı aç";
        setState("off");
    }

    /* ---------- el hareketi ---------- */
    function analyse(res, ts) {
        var lms = res.landmarks || [], hd = res.handednesses || res.handedness || [];
        var list = lms.map(function (pts, i) {
            var lab = (hd[i] && hd[i][0] && hd[i][0].categoryName) || ("h" + i);
            var w = pts[0], m = pts[9];
            var scale = Math.max(0.02, Math.hypot(w.x - m.x, w.y - m.y));
            var cx = 0, cy = 0; pts.forEach(function (p) { cx += p.x; cy += p.y; }); cx /= pts.length; cy /= pts.length;
            // avuç çerçevesi: başlangıç bilek, eksen bilek→orta parmak kökü
            var ux = (m.x - w.x) / scale, uy = (m.y - w.y) / scale;
            function rel(p) { var dx = (p.x - w.x) / scale, dy = (p.y - w.y) / scale; return [dx * ux + dy * uy, -dx * uy + dy * ux]; }
            // avuç genişliği vektörü (işaret kökü → serçe kökü): bilek dönünce boyu ve yönü değişir
            var wv = [(pts[17].x - pts[5].x) / scale, (pts[17].y - pts[5].y) / scale];
            return { key: lab, pts: pts, scale: scale, cx: cx, cy: cy, v: 0, f: { wv: wv, ang: Math.atan2(uy, ux), t8: rel(pts[8]), t12: rel(pts[12]), t4: rel(pts[4]) } };
        });
        // aynı etiket iki kez gelirse soldan sağa sıraya göre ayır
        if (list.length === 2 && list[0].key === list[1].key) {
            list.sort(function (a, b) { return a.cx - b.cx; });
            list[0].key = "A"; list[1].key = "B";
        }
        var next = {};
        instMax = 0; sigTurn = 0; sigFlick = 0;
        list.forEach(function (h) {
            var p = prevByKey[h.key], v = 0;
            // özellikleri yumuşat (eklem titremesi sahte hamle saymasın)
            if (p && p.f) {
                var a = 0.5, f = h.f, q = p.f;
                f.wv = [q.wv[0] + (f.wv[0] - q.wv[0]) * a, q.wv[1] + (f.wv[1] - q.wv[1]) * a];
                ["t8", "t12", "t4"].forEach(function (k) { f[k] = [q[k][0] + (f[k][0] - q[k][0]) * a, q[k][1] + (f[k][1] - q[k][1]) * a]; });
                var sec = Math.max(0.008, (ts - p.t) / 1000);
                var dAng = Math.abs(Math.atan2(Math.sin(f.ang - q.ang), Math.cos(f.ang - q.ang)));
                var turn = (Math.hypot(f.wv[0] - q.wv[0], f.wv[1] - q.wv[1]) + dAng * 0.6) / sec;
                var flick = Math.max(
                    Math.hypot(f.t8[0] - q.t8[0], f.t8[1] - q.t8[1]),
                    Math.hypot(f.t12[0] - q.t12[0], f.t12[1] - q.t12[1]),
                    Math.hypot(f.t4[0] - q.t4[0], f.t4[1] - q.t4[1]) * 0.8) / sec;
                if (turn > sigTurn) sigTurn = turn;
                if (flick > sigFlick) sigFlick = flick;
            }
            if (p && ts > p.t) {
                var d = 0;
                for (var j = 0; j < 21; j++) d += Math.hypot(h.pts[j].x - p.pts[j].x, h.pts[j].y - p.pts[j].y);
                d = d / 21 / h.scale;
                var inst = d / ((ts - p.t) / 1000);
                v = p.v * 0.35 + inst * 0.65; // hafif yumuşatma (hızlı tepki)
                if (inst > instMax) instMax = inst;
            } else v = MOVE_V; // yeni görünen el: hareketli say
            h.v = v;
            next[h.key] = { pts: h.pts, t: ts, v: v, f: h.f };
        });
        prevByKey = next;
        hands = list;
    }

    function allStill() {
        if (hands.length < need()) return false;
        var sv = stillV();
        return hands.every(function (h) { return h.v < sv; });
    }
    function anyMoving() { var mv = moveV(); return hands.some(function (h) { return h.v > mv; }); }
    function atRest() {
        if (!opts.rest || !rest) return true;
        var cur = hands.slice().sort(function (a, b) { return a.cx - b.cx; });
        if (cur.length < rest.length) return false;
        if (rest.length === 1) return cur.some(function (h) { return Math.hypot(h.cx - rest[0].cx, h.cy - rest[0].cy) < REST_R * rest[0].scale * 1.2; });
        return rest.every(function (r, i) { var h = cur[i]; return h && Math.hypot(h.cx - r.cx, h.cy - r.cy) < REST_R * Math.max(r.scale, h.scale); });
    }

    // Hamle sayacı: el içi hareket sinyali eşiği geçip geri düşünce bir hamle.
    // X2 hamlelerde (U2 = iki parmak vuruşu) hemen ardından gelen ikinci vuruş aynı hamleye sayılır.
    function countMoves(ts) {
        sig = Math.max(sigTurn / (TURN_REF / opts.sens), sigFlick / (FLICK_REF / opts.sens));
        if (!opts.auto || state !== "scrambling" || mvIdx >= scrMoves.length) { evOn = 0; return; }
        if (!evOn) { if (sig > EV_ON) { evOn = ts; evOff = 0; } return; }
        if (sig < EV_OFF) {
            if (!evOff) evOff = ts;
            if (ts - evOff > 50) {
                var dur = evOff - evOn; evOn = 0;
                if (dur < EV_MIN || ts - lastMoveTs < EV_GAP) return;
                if (absorbDouble && ts - lastMoveTs < DOUBLE_WIN) { absorbDouble = false; lastMoveTs = ts; return; }
                var wasDouble = scrMoves[mvIdx] && scrMoves[mvIdx].indexOf("2") > 0;
                lastMoveTs = ts;
                setMv(mvIdx + 1);
                absorbDouble = wasDouble;
            }
        } else evOff = 0;
    }

    function step(ts) {
        countMoves(ts);
        var still = allStill();
        if (still) lastStillTs = ts;

        switch (state) {
            case "nohands":
            case "scrambling":
            case "orange":
                if (hands.length < need()) { stillSince = 0; setState("nohands"); break; }
                if (still) {
                    if (!stillSince) stillSince = ts;
                    var dt = ts - stillSince;
                    if (dt >= GREEN_MS) {
                        rest = hands.slice().sort(function (a, b) { return a.cx - b.cx; }).slice(0, need()).map(function (h) { return { cx: h.cx, cy: h.cy, scale: h.scale }; });
                        lostSince = 0;
                        setState("green");
                    } else if (dt >= ORANGE_MS) setState("orange");
                    else if (state === "nohands") setState("scrambling");
                } else { stillSince = 0; setState("scrambling"); }
                break;
            case "green":
                if (hands.length < need()) {
                    if (!lostSince) lostSince = ts;
                    if (ts - lostSince > LOST_MS) startSolve(lastStillTs || lostSince);
                    break;
                }
                lostSince = 0;
                if (anyMoving()) startSolve(lastStillTs || ts);
                break;
            case "solving":
                if (ts - t0 < MIN_SOLVE_MS) break;
                if (still && atRest()) {
                    if (!stopCand) stopCand = ts;
                    if (ts - stopCand >= STOP_MS) finishSolve(stopCand);
                } else stopCand = 0;
                break;
            case "done":
                // tekrar karıştırmaya başlayınca (hareket) yeni tura geç
                if (hands.length >= 1 && anyMoving()) { stillSince = 0; setState("scrambling"); }
                break;
        }
        if (opts.debug) $("ktHint").textContent = "el hızı " + hands.map(function (h) { return h.v.toFixed(2); }).join(" / ") + " (sabit<" + stillV().toFixed(2) + ", kalkış>" + moveV().toFixed(2) + ") · bilek " + sigTurn.toFixed(1) + " · parmak " + sigFlick.toFixed(1) + " · hamle sinyali " + sig.toFixed(2) + " · " + (worker ? "worker" : "ana") + "/" + delegate;
    }

    /* ---------- süre ---------- */
    function tick() {
        if (state !== "solving") return;
        $("ktBig").textContent = fmt(performance.now() - t0);
        tickId = requestAnimationFrame(tick);
    }
    function startSolve(at) {
        t0 = Math.min(at, performance.now()); stopCand = 0;
        setState("solving");
        $("ktBig").className = "kt-big";
        tick();
    }
    function finishSolve(at) {
        if (state !== "solving") return;
        cancelAnimationFrame(tickId);
        var ms = Math.max(0, Math.round(at - t0));
        $("ktBig").textContent = fmt(ms);
        times.unshift({ t: ms, scr: scr, pen: "", d: Date.now(), ev: opts.ev });
        saveTimes(); renderTimes();
        lastTime = ms;
        setState("done");
        newScramble();
    }
    function cancelSolve() {
        cancelAnimationFrame(tickId);
        $("ktBig").textContent = "0.00";
        stillSince = 0;
        setState(running ? "scrambling" : "off");
    }

    /* ---------- çizim ---------- */
    var CONN = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
    function draw() {
        var W = video.videoWidth, H = video.videoHeight;
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        ctx.clearRect(0, 0, W, H);
        var col = state === "green" ? "#22c55e" : state === "orange" ? "#f97316" : state === "solving" ? "#60a5fa" : "#ffffff";
        ctx.lineWidth = Math.max(2, W / 220);
        hands.forEach(function (h) {
            ctx.strokeStyle = col; ctx.globalAlpha = 0.9;
            ctx.beginPath();
            CONN.forEach(function (c) { var a = h.pts[c[0]], b = h.pts[c[1]]; ctx.moveTo(a.x * W, a.y * H); ctx.lineTo(b.x * W, b.y * H); });
            ctx.stroke();
            ctx.fillStyle = col;
            h.pts.forEach(function (p) { ctx.beginPath(); ctx.arc(p.x * W, p.y * H, Math.max(3, W / 200), 0, Math.PI * 2); ctx.fill(); });
        });
        // dinlenme yerleri
        if (rest && (state === "green" || state === "solving") && opts.rest) {
            ctx.globalAlpha = 0.5; ctx.strokeStyle = "#22c55e"; ctx.setLineDash([8, 8]);
            rest.forEach(function (r) { ctx.beginPath(); ctx.arc(r.cx * W, r.cy * H, REST_R * r.scale * Math.min(W, H) * 0.9, 0, Math.PI * 2); ctx.stroke(); });
            ctx.setLineDash([]);
        }
        ctx.globalAlpha = 1;
    }

    function handleResult(res, ts) { analyse(res, ts); draw(); step(ts); }
    var skip = 0;
    function loop() {
        if (!running) return;
        rafId = requestAnimationFrame(loop);
        if (busy || video.readyState < 2 || video.currentTime === lastVideoT) return;
        lastVideoT = video.currentTime;
        var ts = performance.now();
        if (worker) {
            // küçültülmüş kareyi worker'a gönder; yanıt gelmeden yenisini gönderme (kuyruk birikmesin)
            busy = true;
            var vw = video.videoWidth || 640, vh = video.videoHeight || 480, tw = Math.min(384, vw);
            createImageBitmap(video, { resizeWidth: tw, resizeHeight: Math.round(tw * vh / vw), resizeQuality: "low" }).then(function (bmp) {
                if (!worker || !running) { bmp.close(); busy = false; return; }
                worker.postMessage({ type: "frame", bmp: bmp, ts: ts }, [bmp]);
            }, function () { busy = false; });
            return;
        }
        // yedek: ana iş parçacığı, iki karede bir
        if ((skip = (skip + 1) % 2)) return;
        var res;
        try { res = landmarker.detectForVideo(video, ts); } catch (e) { console.warn(e); return; }
        handleResult(res, ts);
    }

    /* ---------- elle durdurma ---------- */
    function manualStop() { if (state === "solving") finishSolve(performance.now()); }

    /* ---------- erişim: yalnız geliştirici ---------- */
    var opened = false;
    function lock(t, p) { $("ktLock").hidden = false; $("ktApp").hidden = true; $("ktLockT").textContent = t; $("ktLockP").innerHTML = p; }
    function open() {
        if (opened) return; opened = true;
        $("ktLock").hidden = true; $("ktApp").hidden = false;
        init();
    }
    function checkAccess() {
        var A = window.Account;
        if (!A || !A.onChange) { lock("Erişim yok", "Hesap sistemi yüklenemedi."); return; }
        A.onChange(function (u) {
            if (!u) { if (opened) location.reload(); lock("Giriş gerekli", 'Bu sayfa yalnızca geliştiricilere açık. <a href="/giris">Giriş yap</a>.'); return; }
            if (A.isAdmin && A.isAdmin()) { open(); return; }
            A.getAccess(u.uid).then(function (a) {
                if (a.role === "gelistirici") open();
                else { if (opened) location.reload(); lock("Geliştiricilere özel", "Bu deneysel özellik şu an yalnızca geliştirici rolündeki hesaplara açık."); }
            }, function () { lock("Erişim kontrol edilemedi", "Bağlantını kontrol edip sayfayı yenile."); });
        });
    }

    function init() {
        video = $("ktVideo"); canvas = $("ktCanvas"); ctx = canvas.getContext("2d");
        $("ktAuto").checked = opts.auto;
        $("ktAuto").onchange = function () { opts.auto = this.checked; saveOpts(); renderMv(); };
        $("ktListBtn").onclick = function () { $("ktListWrap").classList.add("open"); };
        $("ktListX").onclick = function () { $("ktListWrap").classList.remove("open"); };
        $("ktTimebox").addEventListener("pointerdown", manualStop);
        $("ktOneHand").checked = opts.one; $("ktRest").checked = opts.rest; $("ktSens").value = opts.sens; $("ktDebug").checked = opts.debug; $("ktEv").value = opts.ev;
        $("ktOneHand").onchange = function () { opts.one = this.checked; saveOpts(); };
        $("ktRest").onchange = function () { opts.rest = this.checked; saveOpts(); };
        $("ktSens").oninput = function () { opts.sens = parseFloat(this.value) || 1; saveOpts(); };
        $("ktDebug").onchange = function () { opts.debug = this.checked; saveOpts(); if (!opts.debug) $("ktHint").textContent = HINTS[state] || ""; };
        $("ktEv").onchange = function () { opts.ev = this.value; saveOpts(); if (state !== "solving") newScramble(); };
        $("ktCam").onclick = startCam;
        $("ktNew").onclick = function () { if (state !== "solving") newScramble(); };
        $("ktClear").onclick = function () { if (times.length && confirm("Tüm süreler silinsin mi?")) { times = []; saveTimes(); renderTimes(); } };
        $("ktStage").addEventListener("pointerdown", manualStop);
        document.addEventListener("keydown", function (e) {
            if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
            if (state !== "solving") {
                if (e.key === "ArrowRight") { e.preventDefault(); setMv(mvIdx + 1); }
                else if (e.key === "ArrowLeft") { e.preventDefault(); setMv(mvIdx - 1); }
                else if (e.key === "n" || e.key === "N") newScramble();
                return;
            }
            if (e.key === "Escape") { cancelSolve(); return; }
            e.preventDefault(); manualStop();
        });
        document.addEventListener("visibilitychange", function () { if (document.hidden && running) stopCam(); });
        newScramble(); renderTimes(); setState("off"); $("ktHint").textContent = HINTS.off;
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", checkAccess); else checkAccess();
})();
