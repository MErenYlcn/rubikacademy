/* =========================================================
   EV YARIŞMASI SONUÇ GÖRSELİ / METNİ (comp-share.js)
   Yarışma sayfası (akilli-kup.js) ve yönetim paneli (admin.js) aynı görseli üretir.
   RACompShare.image(d, r) → Promise<Blob>   (d: comps/{kod} belgesi, r: R listesindeki bir tur)
   RACompShare.text(d, r)  → paylaşım metni
========================================================= */
(function () {
    if (window.RACompShare) return;
    var DNF = 99999999;
    function fmt(ms) { if (ms == null || isNaN(ms)) return "-"; if (ms >= DNF) return "DNF"; var s = ms / 1000; if (s < 60) return s.toFixed(2); var m = Math.floor(s / 60); return m + ":" + (s - m * 60).toFixed(2).padStart(5, "0"); }
    function evName(e) { return e === "222" ? "2x2" : e === "444" ? "4x4" : e === "333oh" ? "3x3 OH" : "3x3"; }
    function rLab(r) { return r.f ? "Final" : "Tur " + (r.i || r.n); }
    function rS(r) { return (r && r.s) || 5; }
    function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
    function shareTextR(d, r) {
        return "🏠 " + d.name + " · " + rLab(r) + " (" + evName(r.e || d.ev) + " Ao" + rS(r) + ")\n" + r.rows.map(function (x, i) {
            return (i + 1) + ". " + x.n + " — " + (x.a == null ? "-" : fmt(x.a)) + "  (" + x.t.map(fmt).join(", ") + ")";
        }).join("\n") + "\nrubikacademy.fun/icerikler/ev-yarismasi";
    }
    var logoP = null;
    function loadLogo() {
        if (!logoP) logoP = new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = "/RubikAcademyLogo.png"; });
        return logoP;
    }
    // Metni verilen genişliğe sığdırır: önce yazıyı küçültür, yetmezse sonunu "…" ile keser
    function fitText(x, s, maxW, weight, size, minSize, fam) {
        s = String(s || ""); fam = fam || "Inter, sans-serif";
        for (var z = size; z >= minSize; z -= 2) { x.font = weight + " " + z + "px " + fam; if (x.measureText(s).width <= maxW) return s; }
        while (s.length > 1 && x.measureText(s + "…").width > maxW) s = s.slice(0, -1);
        return s + "…";
    }
    // Madalya (emoji yerine çizim): kurdele + altın/gümüş/bronz daire + sıra numarası
    var MEDAL = [["#fde68a", "#f59e0b", "#b45309"], ["#f1f5f9", "#cbd5e1", "#64748b"], ["#fed7aa", "#d97706", "#92400e"]];
    function drawMedal(x, cx, cy, r, n) {
        var m = MEDAL[Math.max(0, Math.min(2, n - 1))];
        x.save();
        x.fillStyle = "#2F6BFF"; x.beginPath(); x.moveTo(cx - r * .62, cy - r * 1.55); x.lineTo(cx - r * .12, cy - r * 1.55); x.lineTo(cx + r * .2, cy - r * .55); x.lineTo(cx - r * .3, cy - r * .55); x.closePath(); x.fill();
        x.fillStyle = "#D93344"; x.beginPath(); x.moveTo(cx + r * .62, cy - r * 1.55); x.lineTo(cx + r * .12, cy - r * 1.55); x.lineTo(cx - r * .2, cy - r * .55); x.lineTo(cx + r * .3, cy - r * .55); x.closePath(); x.fill();
        var g = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, m[0]); g.addColorStop(.55, m[1]); g.addColorStop(1, m[2]);
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy + r * .15, r, 0, Math.PI * 2); x.fill();
        x.strokeStyle = "rgba(255,255,255,.65)"; x.lineWidth = Math.max(2, r * .09); x.beginPath(); x.arc(cx, cy + r * .15, r * .78, 0, Math.PI * 2); x.stroke();
        x.fillStyle = n === 2 ? "#334155" : "#fff"; x.font = "900 " + Math.round(r * 1.05) + "px Inter, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText(String(n), cx, cy + r * .2);
        x.restore();
    }
    // Açık tema: krem zemin, köşelerde yumuşak renk lekeleri, altta küp renklerinden şerit
    var P = { bg: "#F5F2EC", card: "#FFFFFF", line: "#E7E2D8", ink: "#16151A", soft: "#6B6672", acc: "#2F6BFF", yel: "#FFC531" };
    var STRIPE = ["#2F6BFF", "#0E9456", "#FFC531", "#D9570B", "#D93344", "#6E4FF0"];
    function shareBg(x, W, H) {
        x.fillStyle = P.bg; x.fillRect(0, 0, W, H);
        [[W * 0.95, 40, 520, "#2F6BFF"], [0, H * 0.8, 520, "#FFC531"]].forEach(function (b) {
            var g = x.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]); g.addColorStop(0, b[3] + "2A"); g.addColorStop(1, b[3] + "00");
            x.fillStyle = g; x.fillRect(0, 0, W, H);
        });
        var w = W / STRIPE.length; STRIPE.forEach(function (c, i) { x.fillStyle = c; x.fillRect(i * w, H - 14, w + 1, 14); });
    }
    function shareHead(x, W, logo, kicker) {
        if (logo) { x.fillStyle = P.card; roundRect(x, 60, 52, 76, 76, 20); x.fill(); x.strokeStyle = P.line; x.lineWidth = 2; x.stroke(); x.drawImage(logo, 69, 61, 58, 58); }
        x.textAlign = "left"; x.fillStyle = P.ink; x.font = "800 36px Inter, sans-serif"; x.fillText("Rubik Academy", logo ? 156 : 60, 102);
        x.font = "800 24px Inter, sans-serif"; var kw = x.measureText(kicker).width + 44;
        x.fillStyle = P.ink; roundRect(x, W - 60 - kw, 64, kw, 52, 26); x.fill();
        x.fillStyle = P.yel; x.textAlign = "center"; x.fillText(kicker, W - 60 - kw / 2, 98);
    }
    function shareImageR(d, r) {
        return loadLogo().then(function (logo) {
            var W = 1080, rowH = 112, top = 360, H = Math.max(1080, top + r.rows.length * rowH + 130);
            var c = document.createElement("canvas"); c.width = W; c.height = H;
            var x = c.getContext("2d");
            shareBg(x, W, H);
            shareHead(x, W, logo, "EV YARIŞMASI");
            x.textAlign = "left"; x.fillStyle = P.ink;
            x.fillText(fitText(x, d.name, W - 120, "900", 64, 40), 60, 220);
            x.font = "800 34px Inter, sans-serif"; x.fillStyle = P.acc;
            x.fillText((r.f ? "FİNAL" : "Tur " + (r.i || r.n)) + " · " + evName(r.e || d.ev) + " · Ao" + rS(r) + " · " + r.rows.length + " yarışmacı", 60, 280);
            var aoW = 230;
            r.rows.forEach(function (row, i) {
                var y = top + i * rowH, win = i === 0;
                x.save(); if (!win) { x.shadowColor = "rgba(22,21,26,.06)"; x.shadowBlur = 12; x.shadowOffsetY = 3; }
                x.fillStyle = win ? P.ink : P.card; roundRect(x, 60, y, W - 120, rowH - 14, 22); x.fill(); x.restore();
                if (!win) { x.strokeStyle = P.line; x.lineWidth = 2; x.stroke(); }
                var mid = y + (rowH - 14) / 2;
                x.textAlign = "center";
                if (i < 3) drawMedal(x, 116, mid + 4, 25, i + 1);
                else { x.fillStyle = P.soft; x.font = "900 36px Inter, sans-serif"; x.fillText(i + 1, 116, mid + 13); }
                // Ao kutusu (sağ): isim ve süreler bu kutuya asla taşmaz
                var bx = W - 60 - 18 - aoW;
                x.fillStyle = win ? P.yel : "#F1EEE7"; roundRect(x, bx, y + 14, aoW, rowH - 42, 16); x.fill();
                x.fillStyle = P.ink; x.textAlign = "center";
                x.fillText(fitText(x, row.a == null ? "DNF" : fmt(row.a), aoW - 24, "900", 42, 26, "'JetBrains Mono', monospace"), bx + aoW / 2, mid + 15);
                var nx = 166, nw = bx - 24 - nx;
                x.textAlign = "left"; x.fillStyle = win ? "#fff" : P.ink;
                x.fillText(fitText(x, row.n, nw, "800", 34, 22), nx, y + 46);
                x.fillStyle = win ? "#CFCBD6" : P.soft;
                x.fillText(fitText(x, row.t.map(fmt).join(row.t.length > 5 ? " " : "  ·  "), nw, "600", 22, 14, "'JetBrains Mono', monospace"), nx, y + 80);
            });
            x.textAlign = "center"; x.fillStyle = P.soft; x.font = "700 28px Inter, sans-serif"; x.fillText("rubikacademy.fun/icerikler/ev-yarismasi", W / 2, H - 50);
            return new Promise(function (res) { c.toBlob(res, "image/png"); });
        });
    }
    // Final sertifikası (ilk 3): beyaz, sade. o = { name, comp, ev, place: 1-3, a: ortalama (ms), n: 5|12, ts }
    function certImage(o) {
        return loadLogo().then(function (logo) {
            var W = 2000, H = 1414, c = document.createElement("canvas"); c.width = W; c.height = H;
            var x = c.getContext("2d"), place = Math.max(1, Math.min(3, o.place || 1)), m = MEDAL[place - 1];
            var INK = "#111827", SOFT = "#6b7280", ACC = "#2F6BFF", GOLD = m[1];
            var CUBE = ["#e3262c", "#16a34a", "#2c6fe6", "#f6c719", "#ff7a1a", "#e5e7eb"];
            x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);
            // ince çift çerçeve
            x.strokeStyle = "#e5e7eb"; x.lineWidth = 3; roundRect(x, 50, 50, W - 100, H - 100, 26); x.stroke();
            x.strokeStyle = GOLD; x.lineWidth = 2; roundRect(x, 72, 72, W - 144, H - 144, 18); x.stroke();
            // köşelerde küp yüzü süsü (3x3 küçük kare)
            [[110, 110], [W - 110 - 66, 110], [110, H - 110 - 66], [W - 110 - 66, H - 110 - 66]].forEach(function (p, k) {
                for (var i = 0; i < 9; i++) { x.fillStyle = CUBE[(i + k * 2) % 6]; x.globalAlpha = .9; roundRect(x, p[0] + (i % 3) * 23, p[1] + Math.floor(i / 3) * 23, 19, 19, 4); x.fill(); }
                x.globalAlpha = 1;
            });
            x.textAlign = "center"; x.textBaseline = "alphabetic";
            if (logo) x.drawImage(logo, W / 2 - 46, 128, 92, 92);
            x.fillStyle = SOFT; x.font = "800 26px Inter, sans-serif";
            if (x.letterSpacing !== undefined) x.letterSpacing = "8px";
            x.fillText("RUBIK ACADEMY", W / 2, 268);
            x.fillStyle = INK; x.font = "900 112px Inter, sans-serif"; if (x.letterSpacing !== undefined) x.letterSpacing = "2px";
            x.fillText("BAŞARI SERTİFİKASI", W / 2, 400);
            if (x.letterSpacing !== undefined) x.letterSpacing = "6px";
            x.fillStyle = ACC; x.font = "800 30px Inter, sans-serif";
            x.fillText("EV YARIŞMASI · " + evName(o.ev).toUpperCase() + " FİNALİ", W / 2, 462);
            if (x.letterSpacing !== undefined) x.letterSpacing = "0px";
            // isim
            x.fillStyle = SOFT; x.font = "600 34px Inter, sans-serif"; x.fillText("Bu sertifika", W / 2, 560);
            x.fillStyle = INK; x.fillText(fitText(x, o.name || "Yarışmacı", W - 520, "900", 120, 60), W / 2, 690);
            var lg = x.createLinearGradient(W / 2 - 420, 0, W / 2 + 420, 0); lg.addColorStop(0, "rgba(0,0,0,0)"); lg.addColorStop(.2, GOLD); lg.addColorStop(.8, GOLD); lg.addColorStop(1, "rgba(0,0,0,0)");
            x.fillStyle = lg; x.fillRect(W / 2 - 420, 722, 840, 4);
            // açıklama
            var title = ["birincisi", "ikincisi", "üçüncüsü"][place - 1];
            x.fillStyle = "#374151"; x.font = "600 38px Inter, sans-serif";
            x.fillText(fitText(x, "“" + (o.comp || "Ev yarışması") + "” yarışmasının", W - 520, "600", 38, 26), W / 2, 806);
            x.fillText("final turunu " + title + " olarak tamamlayan", W / 2, 858);
            x.fillStyle = INK; x.font = "800 38px Inter, sans-serif";
            x.fillText("yarışmacıya başarısından dolayı verilmiştir.", W / 2, 910);
            // alt satır: tarih · madalya · sonuç
            var by = 1130;
            var dt = new Date(o.ts || Date.now()).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
            [[W / 2 - 560, dt, "TARİH"], [W / 2 + 560, (o.a == null || o.a >= DNF ? (o.b ? "En iyi  " + fmt(o.b) : "Ao" + (o.n || 5) + "  DNF") : "Ao" + (o.n || 5) + "  " + fmt(o.a)), "SONUÇ"]].forEach(function (b, k) {
                x.fillStyle = INK; x.font = (k ? "800 40px 'JetBrains Mono', monospace" : "800 38px Inter, sans-serif"); x.fillText(b[1], b[0], by);
                x.fillStyle = "#d1d5db"; x.fillRect(b[0] - 190, by + 26, 380, 3);
                x.fillStyle = SOFT; x.font = "800 22px Inter, sans-serif"; if (x.letterSpacing !== undefined) x.letterSpacing = "4px"; x.fillText(b[2], b[0], by + 66); if (x.letterSpacing !== undefined) x.letterSpacing = "0px";
            });
            // ortada madalya mührü
            x.save(); x.shadowColor = "rgba(0,0,0,.18)"; x.shadowBlur = 24; x.shadowOffsetY = 8; drawMedal(x, W / 2, by - 30, 92, place); x.restore();
            x.fillStyle = SOFT; x.font = "700 24px Inter, sans-serif"; x.fillText(["BİRİNCİ", "İKİNCİ", "ÜÇÜNCÜ"][place - 1], W / 2, by + 122);
            x.fillStyle = "#9ca3af"; x.font = "700 22px Inter, sans-serif"; x.fillText("rubikacademy.fun", W / 2, H - 92);
            return new Promise(function (res) { c.toBlob(res, "image/png"); });
        });
    }
    // Bir final turundan ilk 3 için sertifika bilgisi
    function certInfo(d, r, i) {
        var row = r.rows[i]; if (!row) return null;
        var ok = (row.t || []).filter(function (t) { return t > 0 && t < DNF; });
        return { name: row.n, comp: d.name, ev: r.e || d.ev, place: i + 1, a: row.a, b: ok.length ? Math.min.apply(null, ok) : null, n: rS(r), ts: d.ts ? Date.parse(d.ts) : Date.now() };
    }
    function save(blob, name) {
        // Android uygulaması: WebView'de indirme yok → Android'in kaydet/paylaş menüsü
        if (window.RAApp && RAApp.native) {
            return new Promise(function (res) {
                var fr = new FileReader();
                fr.onload = function () { RAApp.call("saveFile", { name: name, mime: blob.type || "image/png", b64: String(fr.result).split(",")[1] || "" }).then(res, res); };
                fr.onerror = function () { res(); };
                fr.readAsDataURL(blob);
            });
        }
        var file = null; try { file = new File([blob], name, { type: "image/png" }); } catch (e) {}
        var dl = function () { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); };
        // telefonda paylaşım menüsü (galeriye kaydet / WhatsApp), masaüstünde indirme
        if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) return navigator.share({ files: [file] }).catch(function (e) { if (!e || e.name !== "AbortError") dl(); });
        dl(); return Promise.resolve();
    }
    // Dosya adı yalnız ASCII (bazı tarayıcılar Türkçe harfli adı yok sayıp "download" diye kaydediyor)
    function certFile(o) {
        var tr = { "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u", "Ç": "c", "Ğ": "g", "İ": "i", "Ö": "o", "Ş": "s", "Ü": "u" };
        var n = String(o.name || "yarismaci").replace(/[çğıöşüÇĞİÖŞÜ]/g, function (c) { return tr[c]; }).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "yarismaci";
        return "sertifika-" + n + "-" + (o.place || 1) + ".png";
    }
    function downloadCert(o) { return certImage(o).then(function (b) { return save(b, certFile(o)); }); }
    // Şüpheli süre kontrolü (yalnız yöneticiye uyarı; süreyi değiştirmez)
    //  - dünya rekoru seviyesinde süre: 3x3 < 4.00, 2x2 < 0.70, 4x4 < 16.00, 3x3 OH < 6.00
    //  - kişinin bu turdaki diğer (DNF olmayan) sürelerinin ortancasının yarısından hızlı (en az 3 süre daha varsa)
    function suspect(times, ev) {
        var out = {}, lim = ev === "222" ? 700 : ev === "444" ? 16000 : ev === "333oh" ? 6000 : 4000;
        var ok = (times || []).map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return o.x != null && o.x > 0 && o.x < DNF; });
        ok.forEach(function (o) {
            if (o.x < lim) { out[o.i] = "Dünya rekoru seviyesinde süre (" + fmt(o.x) + ")"; return; }
            var rest = ok.filter(function (p) { return p.i !== o.i; }).map(function (p) { return p.x; }).sort(function (a, b) { return a - b; });
            if (rest.length >= 3) { var med = rest[Math.floor(rest.length / 2)]; if (o.x < med * 0.5) out[o.i] = "Kişinin diğer sürelerinin yarısından hızlı (ortanca " + fmt(med) + ")"; }
        });
        return out;
    }
    /* --- Rekorlar ve yarışmalar (herkese açık okuma, 5 dk bellekte) --- */
    var memo = {};
    function cfg() { return window.RA_FIREBASE || {}; }
    function runQuery(q) {
        var c = cfg(); if (!c.apiKey) return Promise.resolve([]);
        var base = ((c.emulator && c.emulator.firestore) || "https://firestore.googleapis.com") + "/v1/projects/" + c.projectId + "/databases/(default)/documents:runQuery?key=" + encodeURIComponent(c.apiKey);
        return fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ structuredQuery: q }) })
            .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
            .then(function (a) { return (a || []).filter(function (x) { return x.document; }).map(function (x) { return x.document; }); });
    }
    function cached(key, fn) {
        var m = memo[key]; if (m && Date.now() - m.t < 300000) return m.p;
        var p = fn().catch(function () { delete memo[key]; return []; }); memo[key] = { t: Date.now(), p: p }; return p;
    }
    function fv(f, k) { var x = f[k]; return x == null ? null : x.integerValue != null ? +x.integerValue : x.stringValue != null ? x.stringValue : x.timestampValue != null ? x.timestampValue : null; }
    // Rekor tablosu: kind "s" (tekil), "a5", "a12"; ev "333" | "222" | "444" | "333oh"
    function records(ev, kind, n) {
        var f = kind === "s" ? "s" + ev : kind + "_" + ev;
        return cached("rec:" + f + ":" + (n || 10), function () {
            return runQuery({ from: [{ collectionId: "records" }], where: { fieldFilter: { field: { fieldPath: f }, op: "GREATER_THAN", value: { integerValue: "0" } } }, orderBy: [{ field: { fieldPath: f }, direction: "ASCENDING" }], limit: n || 10 })
                .then(function (docs) { return docs.map(function (d) { var x = d.fields || {}; return { uid: d.name.split("/").pop(), name: fv(x, "name") || "Cuber", t: fv(x, f), n: fv(x, "n") || 0, w: fv(x, "w") || 0 }; }); });
        });
    }
    // Son güncellenen yarışmalar: canlı olanlar ve finali bitenlerin şampiyonları
    function comps() {
        return cached("comps", function () {
            return runQuery({ from: [{ collectionId: "comps" }], orderBy: [{ field: { fieldPath: "ts" }, direction: "DESCENDING" }], limit: 40 }).then(function (docs) {
                return docs.map(function (d) { var x = d.fields || {}, o = {}; Object.keys(x).forEach(function (k) { o[k] = fv(x, k); }); o.code = d.name.split("/").pop(); o.up = Date.parse(d.updateTime) || 0; o.created = Date.parse(d.createTime) || 0; return o; });
            });
        });
    }
    function liveComps() { var now = Date.now(); return comps().then(function (l) { return l.filter(function (o) { return o.st && o.st !== "lobby" && !(o.st === "end" && o.fin) && now - o.up < 6 * 3600000; }); }); }
    function champions(n) {
        return comps().then(function (l) {
            return l.filter(function (o) { return o.fin && o.st === "end" && (o.ok === 1 || (o.ok !== -1 && (o.created || 0) < Date.UTC(2026, 10, 12, 8, 0))); }).map(function (o) {
                var R = []; try { R = JSON.parse(o.R || "[]"); } catch (e) {}
                var fin = R.filter(function (r) { return r.f; }).pop() || R[R.length - 1]; if (!fin || !fin.rows || !fin.rows.length) return null;
                return { code: o.code, comp: o.name, ev: fin.e || o.ev, name: fin.rows[0].n, uid: fin.rows[0].u, a: fin.rows[0].a, n: rS(fin), ts: o.up, rows: fin.rows.length };
            }).filter(Boolean).slice(0, n || 6);
        });
    }
    // Kişisel rekor kartı (hikâye boyutu 1080x1920): profildeki "Rekorlarımı paylaş"
    function pbCard(name, pb) {
        return loadLogo().then(function (logo) {
            var W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
            var x = c.getContext("2d");
            shareBg(x, W, H); shareHead(x, W, logo, "REKORLARIM");
            x.textAlign = "center"; x.fillStyle = P.ink; x.font = "900 84px Inter, sans-serif";
            var nm = String(name || "Cuber"); while (x.measureText(nm).width > W - 160 && nm.length > 3) nm = nm.slice(0, -2);
            if (nm !== String(name || "Cuber")) nm += "…";
            x.fillText(nm, W / 2, 330);
            x.fillStyle = P.soft; x.font = "700 34px Inter, sans-serif"; x.fillText("Ev yarışması kişisel rekorları", W / 2, 392);
            var EVS = [["333", "3x3", P.acc], ["222", "2x2", "#0E9456"], ["444", "4x4", "#D9570B"], ["333oh", "3x3 OH", "#7C3AED"]].filter(function (e) { return pb && pb[e[0]]; });
            // 3-4 küp varsa kartlar sıkışır (hikâye boyutuna sığsın)
            var four = EVS.length > 3, three = EVS.length > 2, ch = four ? 318 : three ? 410 : 560, step = four ? 338 : three ? 440 : 620, top0 = four ? 22 : three ? 30 : 44, row0 = four ? 140 : three ? 180 : 220, rowG = four ? 70 : three ? 95 : 120;
            var y = four ? 440 : three ? 450 : 480;
            EVS.forEach(function (e) {
                var p = pb[e[0]];
                x.save(); x.shadowColor = "rgba(22,21,26,.08)"; x.shadowBlur = 30; x.shadowOffsetY = 8;
                x.fillStyle = P.card; roundRect(x, 80, y, W - 160, ch, 40); x.fill(); x.restore();
                x.strokeStyle = P.line; x.lineWidth = 2; x.stroke();
                x.fillStyle = e[2]; roundRect(x, W / 2 - 120, y + top0, 240, 76, 38); x.fill();
                x.fillStyle = "#fff"; x.font = "900 48px Inter, sans-serif"; x.fillText(e[1], W / 2, y + top0 + 55);
                [["Tekil", p.s], ["Ao5", p.a5], ["Ao12", p.a12]].forEach(function (r, i) {
                    var yy = y + row0 + i * rowG;
                    if (i) { x.fillStyle = P.line; x.fillRect(150, yy - 78, W - 300, 2); }
                    x.textAlign = "left"; x.fillStyle = P.soft; x.font = "800 40px Inter, sans-serif"; x.fillText(r[0], 150, yy);
                    x.textAlign = "right"; x.fillStyle = r[1] ? P.ink : "#B9B3AA"; x.font = "900 64px JetBrains Mono, monospace"; x.fillText(r[1] ? fmt(r[1]) : "-", W - 150, yy + 4);
                    x.textAlign = "center";
                });
                y += step;
            });
            x.fillStyle = P.ink; x.font = "800 38px Inter, sans-serif"; x.fillText("Sen de yarış: rubikacademy.fun", W / 2, H - 120);
            return new Promise(function (res) { c.toBlob(res, "image/png"); });
        });
    }
    window.RACompShare = { pbCard: pbCard, records: records, comps: comps, liveComps: liveComps, champions: champions, suspect: suspect, image: shareImageR, save: save, downloadCert: downloadCert, text: shareTextR, cert: certImage, certInfo: certInfo, fmt: fmt };
})();
