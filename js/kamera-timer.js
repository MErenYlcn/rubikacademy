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
    /* Ölçüler "el boyu" (bilek → orta parmak kökü) cinsinden. Hız yerine kısa bir zaman penceresindeki
       yer değiştirme kullanılır: eklem titremesi küçük ve yönsüz olduğu için pencereyi aşmaz. */
    var WIN_MS = 220;        // sabitlik penceresi
    var STILL_R = 0.10;      // pencere içinde avuç merkezi bundan az oynarsa "sabit"
    var LIFT_R = 0.30;       // yeşilken avuç yerinden bu kadar ayrılırsa "kalktı" → başla
    var WAKE_R = 0.45;       // bittikten sonra bu kadar oynarsa yeni karıştırmaya geç
    var ORANGE_MS = 150;     // sabit kalınca turuncu (pencereye ek)
    var GREEN_MS = 700;      // sabit kalınca yeşil
    var STOP_MS = 80;        // çözümden sonra yerinde sabit → dur (bitiş = ellerin oturduğu an)
    var MIN_SOLVE_MS = 1000; // çok kısa sürede durmasın
    var LOST_MS = 150;       // yeşilken el kaybolursa (hızlı kaldırma) başla
    var REST_R = 0.9;        // yerine dönme yarıçapı
    // hamle algılama: el içi hareketin pencere içindeki genliği (elin bütün olarak taşınması sayılmaz)
    var MV_WIN = 200;
    var TURN_AMT = 0.40;     // bilek dönüşü: avuç genişlik vektörü değişimi
    var FLICK_AMT = 0.55;    // parmak vuruşu: parmak ucunun avuca göre yer değiştirmesi
    var REARM = 0.45;        // sinyal bunun altına inince yeni hamle beklenir
    var EV_GAP = 140, DOUBLE_WIN = 350; // ms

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


    /* ---------- durum ---------- */
    var landmarker = null, stream = null, running = false, lastVideoT = -1, rafId = 0;
    var video, canvas, ctx;
    var state = "off";   // off | loading | nohands | scrambling | orange | green | solving | done
    var scr = "";
    var hands = [];      // [{key, pts, scale, v, cx, cy}]
    var hist = {};       // el anahtarı → son örnekler [{t, c:[x,y], s, wv, t8, t12, t4}]
    var armed = true, fps = 0, lastRes = 0;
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
        hands = []; hist = {};
        $("ktCover").hidden = false;
        $("ktCam").textContent = "📷 Kamerayı aç";
        setState("off");
    }

    /* ---------- el hareketi ---------- */
    function sub(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
    // pencere içinde, son örneğe göre en büyük yer değiştirme (el boyu cinsinden)
    function excursion(buf, key, ms, now) {
        var last = buf[buf.length - 1], m = 0;
        for (var i = buf.length - 2; i >= 0 && now - buf[i].t <= ms; i--) { var d = sub(buf[i][key], last[key]); if (d > m) m = d; }
        return m;
    }
    function span(buf, ms, now) { for (var i = 0; i < buf.length; i++) if (now - buf[i].t <= ms) return now - buf[i].t; return 0; }

    function analyse(res, ts) {
        if (lastRes) fps = fps * 0.8 + (1000 / Math.max(1, ts - lastRes)) * 0.2;
        lastRes = ts;
        var lms = res.landmarks || [], hd = res.handednesses || res.handedness || [];
        var list = lms.map(function (pts, i) {
            var lab = (hd[i] && hd[i][0] && hd[i][0].categoryName) || ("h" + i);
            var w = pts[0], m = pts[9];
            var scale = Math.max(0.02, Math.hypot(w.x - m.x, w.y - m.y));
            // avuç merkezi: bilek + parmak kökleri (parmak uçlarından çok daha az titrer)
            var px = (pts[0].x + pts[5].x + pts[9].x + pts[13].x + pts[17].x) / 5, py = (pts[0].y + pts[5].y + pts[9].y + pts[13].y + pts[17].y) / 5;
            var ux = (m.x - w.x) / scale, uy = (m.y - w.y) / scale;
            function rel(p) { var dx = (p.x - w.x) / scale, dy = (p.y - w.y) / scale; return [dx * ux + dy * uy, -dx * uy + dy * ux]; }
            return { key: lab, pts: pts, scale: scale, cx: px, cy: py, still: false, ex: 0,
                     smp: { t: ts, c: [px / scale, py / scale], wv: [(pts[17].x - pts[5].x) / scale, (pts[17].y - pts[5].y) / scale], t8: rel(pts[8]), t12: rel(pts[12]), t4: rel(pts[4]) } };
        });
        if (list.length === 2 && list[0].key === list[1].key) {
            list.sort(function (a, b) { return a.cx - b.cx; });
            list[0].key = "A"; list[1].key = "B";
        }
        var next = {};
        sigTurn = 0; sigFlick = 0;
        list.forEach(function (h) {
            var buf = (hist[h.key] || []).filter(function (x) { return ts - x.t < 600; });
            buf.push(h.smp);
            next[h.key] = buf;
            h.ex = excursion(buf, "c", WIN_MS, ts);
            h.still = span(buf, WIN_MS, ts) >= WIN_MS * 0.8 && h.ex < STILL_R;
            var turn = excursion(buf, "wv", MV_WIN, ts);
            var flick = Math.max(excursion(buf, "t8", MV_WIN, ts), excursion(buf, "t12", MV_WIN, ts), excursion(buf, "t4", MV_WIN, ts) * 0.8);
            if (turn > sigTurn) sigTurn = turn;
            if (flick > sigFlick) sigFlick = flick;
        });
        hist = next;
        hands = list;
    }

    function allStill() {
        if (hands.length < need()) return false;
        return hands.every(function (h) { return h.still; });
    }
    function anyWake() { return hands.some(function (h) { return h.ex > WAKE_R; }); }
    // yeşilken: avuç kayıtlı yerinden ayrıldı mı
    function lifted() {
        if (!rest) return false;
        return rest.some(function (r) {
            var best = Infinity;
            hands.forEach(function (h) { var d = Math.hypot(h.cx - r.cx, h.cy - r.cy) / r.scale; if (d < best) best = d; });
            return best > LIFT_R;
        });
    }
    function atRest() {
        if (!opts.rest || !rest) return true;
        return rest.every(function (r) {
            return hands.some(function (h) { return Math.hypot(h.cx - r.cx, h.cy - r.cy) / r.scale < REST_R; });
        });
    }

    // Hamle sayacı: el içi hareketin genliği eşiği geçince bir hamle; sinyal düşmeden ikincisi sayılmaz.
    // X2 hamlelerde (U2 = iki parmak vuruşu) hemen ardından gelen ikinci vuruş aynı hamleye sayılır.
    function countMoves(ts) {
        sig = Math.max(sigTurn / (TURN_AMT / opts.sens), sigFlick / (FLICK_AMT / opts.sens));
        if (!opts.auto || state !== "scrambling" || mvIdx >= scrMoves.length) { armed = sig < REARM; return; }
        if (!armed) { if (sig < REARM) armed = true; return; }
        if (sig < 1 || ts - lastMoveTs < EV_GAP) return;
        armed = false;
        if (absorbDouble && ts - lastMoveTs < DOUBLE_WIN) { absorbDouble = false; lastMoveTs = ts; return; }
        var wasDouble = scrMoves[mvIdx] && scrMoves[mvIdx].indexOf("2") > 0;
        lastMoveTs = ts;
        setMv(mvIdx + 1);
        absorbDouble = wasDouble;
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
                if (lifted()) startSolve(lastStillTs || ts);
                break;
            case "solving":
                if (ts - t0 < MIN_SOLVE_MS) break;
                if (still && atRest()) {
                    if (!stopCand) stopCand = ts;
                    // eller pencere süresi kadar önce oturmuştu: bitişi oraya çek
                    if (ts - stopCand >= STOP_MS) finishSolve(Math.max(t0 + 1, stopCand - WIN_MS));
                } else stopCand = 0;
                break;
            case "done":
                // tekrar karıştırmaya başlayınca (hareket) yeni tura geç
                if (hands.length >= 1 && anyWake()) { stillSince = 0; setState("scrambling"); }
                break;
        }
        if (opts.debug) $("ktHint").textContent = "oynama " + hands.map(function (h) { return h.ex.toFixed(2); }).join(" / ") + " (sabit<" + STILL_R + ") · " + Math.round(fps) + " fps · bilek " + sigTurn.toFixed(1) + " · parmak " + sigFlick.toFixed(1) + " · hamle sinyali " + sig.toFixed(2) + " · " + (worker ? "worker" : "ana") + "/" + delegate;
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
            var vw = video.videoWidth || 640, vh = video.videoHeight || 480, tw = Math.min(480, vw);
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
