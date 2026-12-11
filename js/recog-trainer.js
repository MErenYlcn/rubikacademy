/* Tanıma antrenörü (antrenör sayfasındaki "Tanıma" sekmesi): 3x3 PLL ve OLL modları. tanima-*.json içinde her case için
   küp simülasyonuyla üretilmiş farklı görünümler (AUF, küp döndürme) var; 3B görünümden case seçilir. */
(function () {
    var started = false;
    var V = "20270141";
    var MODES = {
        pll: { file: "tanima-pll.json", key: "recog-pll-v1", set: "pll", thumbs: false },
        oll: { file: "tanima-oll.json", key: "recog-oll-v1", set: "oll", thumbs: true, draw: function (c, s) { return llSvg(c.pattern, "oll", s); } }
    };
    var MODE_KEY = "recog-mode-v1", mode = "pll", cache = {};
    try { if (MODES[localStorage.getItem(MODE_KEY)]) mode = localStorage.getItem(MODE_KEY); } catch (e) {}
    var STATS_KEY = MODES[mode].key;
    var DATA = null, cur = null, curView = "", okTimer = 0, startT = 0, raf = 0, answered = false, lastName = null;
    var stats = load();
    // OLL: önce şekil (alt grup), sonra o gruptaki case seçilir (57 case arasında kaydırmak yerine iki dokunuş)
    var GRP_KEY = "recog-oll-all-v1", grp = null, showAll = false;
    try { showAll = localStorage.getItem(GRP_KEY) === "1"; } catch (e) {}
    // PLL: iki yüz kategorisine göre çalışma (pll-rehber.js FAMS). kat = null → tüm görünümler
    var KAT_KEY = "recog-pll-kat-v1", kat = null, KV = null;
    try { kat = localStorage.getItem(KAT_KEY) || null; } catch (e) {}
    function PR() { return mode === "pll" && window.PllRehber && PllRehber.classify ? PllRehber : null; }
    function famView(v) { return PR() ? PllRehber.classify(PllRehber.viewSix(v)) : null; }
    function buildKV() {
        KV = null; if (!PR() || !kat || !DATA) return;
        KV = {}; var any = false;
        DATA.cases.forEach(function (c) { var l = c.views.filter(function (v) { return famView(v).fam.id === kat; }); if (l.length) { KV[c.name] = l; any = true; } });
        if (!any) { kat = null; KV = null; }
    }
    function load() { try { return JSON.parse(localStorage.getItem(STATS_KEY)) || { n: 0, ok: 0, sum: 0, streak: 0, cases: {} }; } catch (e) { return { n: 0, ok: 0, sum: 0, streak: 0, cases: {} }; } }
    function save() { try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) {} }
    function lang() { return localStorage.getItem("site-lang") || "tr"; }
    function T(k, fb) { var p = (window.SITE_I18N && SITE_I18N.pages.tanima) || {}; return (p[lang()] && p[lang()][k]) || (p.tr && p.tr[k]) || fb || k; }
    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    function short(n) { return n.replace(" perm", "").replace(/^OLL /, ""); }
    function diag(c, size) { return MODES[mode].draw ? MODES[mode].draw(c, size) : llSvg(PAT[c.name], "pll", size); }
    function cubeSvg(v) {
        var g = DATA.geom, b = g.view, sw = (b[2] / 120).toFixed(3);
        return '<svg viewBox="' + b.join(" ") + '" xmlns="http://www.w3.org/2000/svg">' + g.polys.map(function (p, i) {
            return '<polygon points="' + p.map(function (q) { return q[0] + "," + q[1]; }).join(" ") + '" fill="' + DATA.colors[v.charAt(i)] + '" stroke="#17171f" stroke-width="' + sw + '" stroke-linejoin="round"/>';
        }).join("") + '</svg>';
    }
    function tick() { document.getElementById("rcTimer").textContent = ((performance.now() - startT) / 1000).toFixed(2); raf = requestAnimationFrame(tick); }
    function pick() {
        // zorlandığın ve az gördüğün case'ler daha sık gelir
        var w = DATA.cases.map(function (c) {
            var s = stats.cases[c.name];
            if (KV && !KV[c.name]) return 0;
            if (c.name === lastName) return KV ? 0.6 : 0.2;
            if (!s) return 3;
            return 1 + 3 * (1 - s.ok / s.n) + Math.min(2, (s.sum / Math.max(1, s.ok)) / 2000);
        });
        var tot = w.reduce(function (a, b) { return a + b; }, 0), r = Math.random() * tot;
        for (var i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return DATA.cases[i]; }
        return DATA.cases[0];
    }
    function next() {
        clearTimeout(okTimer);
        cur = pick(); lastName = cur.name; answered = false;
        var vs = KV && KV[cur.name] ? KV[cur.name] : cur.views;
        var v = vs[Math.floor(Math.random() * vs.length)]; curView = v;
        var why = document.getElementById("rcWhy"); if (why) { why.hidden = true; why.innerHTML = ""; }
        document.getElementById("rcCube").innerHTML = cubeSvg(v);
        document.getElementById("rcFeedback").textContent = ""; document.getElementById("rcFeedback").className = "rc-feedback";
        document.getElementById("rcReveal").classList.remove("show");
        if (MODES[mode].thumbs && grp !== null) { grp = null; renderAnswers(); }
        Array.prototype.forEach.call(document.querySelectorAll(".rc-ans"), function (b) { b.disabled = false; b.classList.remove("right", "wrong"); });
        cancelAnimationFrame(raf); startT = performance.now(); tick();
    }
    function whyShort() {
        var fv = famView(curView);
        if (fv && fv.row) return '<p class="rw-short"><b>' + esc(fv.fam.t) + '</b> · ' + esc(fv.row[1]) + ' → <b>' + esc(short(cur.name)) + '</b></p><p class="rw-skip">Dokun ya da Enter: sonraki</p>';
        var r = mode === "pll" && window.PllRehber ? PllRehber.reason(cur.name, curView) : mode === "oll" && window.OllRehber ? OllRehber.reason(cur, curView) : "";
        if (!r) return "";
        var tip = mode === "pll" && window.PllRehber ? PllRehber.tip(cur.name) : "";
        return '<p class="rw-short"><b>Neden ' + esc(mode === "oll" ? cur.name : short(cur.name)) + '?</b> ' + esc(r) + '</p>' + (tip ? '<p class="rw-tipline">' + esc(tip) + '</p>' : "") + '<p class="rw-skip">Dokun ya da Enter: sonraki</p>';
    }
    function answer(name, btn) {
        if (answered) return; answered = true;
        cancelAnimationFrame(raf);
        var t = performance.now() - startT, ok = name === cur.name;
        var cs = stats.cases[cur.name] || (stats.cases[cur.name] = { n: 0, ok: 0, sum: 0 });
        stats.n++; cs.n++;
        if (ok) { stats.ok++; stats.sum += t; stats.streak++; cs.ok++; cs.sum += t; } else stats.streak = 0;
        var fv = famView(curView);
        if (fv) { var ks = (stats.kat = stats.kat || {}), kk = ks[fv.fam.id] || (ks[fv.fam.id] = { n: 0, ok: 0 }); kk.n++; if (ok) kk.ok++; }
        save(); renderStats(); renderKats();
        var fb = document.getElementById("rcFeedback");
        // yanlışta doğru case'in grubunu aç ki doğrusu yeşil görünsün
        if (!ok && MODES[mode].thumbs && !showAll && grp !== cur.subset) { grp = cur.subset; renderAnswers(); btn = document.querySelector('.rc-ans[data-n="' + name.replace(/"/g, '\\"') + '"]') || btn; }
        Array.prototype.forEach.call(document.querySelectorAll(".rc-ans"), function (b) {
            b.disabled = true;
            if (b.getAttribute("data-n") === cur.name) b.classList.add("right");
        });
        if (ok) {
            fb.className = "rc-feedback ok"; fb.textContent = "✓ " + short(cur.name) + " · " + (t / 1000).toFixed(2) + " s";
            // kısa gerekçe: neden bu case? (okumak için biraz bekler; dokunup/Enter ile hemen geçilir)
            var wy = document.getElementById("rcWhy"), rs = whyShort();
            if (wy && rs) { wy.innerHTML = rs; wy.hidden = false; }
            okTimer = setTimeout(function () { if (answered) next(); }, rs ? 2200 : 650);
        } else {
            if (btn && btn.classList) btn.classList.add("wrong");
            fb.className = "rc-feedback bad"; fb.textContent = "✗ " + T("was", "Doğrusu:") + " " + short(cur.name);
            var mine = window.CustomAlgs ? CustomAlgs.get(MODES[mode].set, "", cur.name) : null;
            document.getElementById("rcRevealDiag").innerHTML = diag(cur, 70);
            document.getElementById("rcRevealName").textContent = cur.name;
            document.getElementById("rcRevealAlg").textContent = mine || cur.alg;
            document.getElementById("rcReveal").classList.add("show");
            var why = document.getElementById("rcWhy");
            var ex = mode === "pll" && window.PllRehber ? PllRehber.explain(cur.name, name, curView, PAT, DATA.colors, function (n) { return diag({ name: n }, 64); })
                : mode === "oll" && window.OllRehber ? OllRehber.explain(cur.name, name, curView, DATA.cases, function (c) { return diag(c, 64); }) : "";
            if (why && ex) { why.innerHTML = ex + '<a class="rw-more" href="/icerikler/' + mode + '-tanima' + (famView(curView) ? "#" + famView(curView).fam.id : "") + '"><span>📖</span>' + (famView(curView) ? esc(famView(curView).fam.t) + " kartını rehberde gör" : mode.toUpperCase() + " tanıma rehberi") + '<b>→</b></a>'; why.hidden = false; }
            document.getElementById("rcNext").focus();
        }
    }
    var PAT = {};
    function renderAnswers() {
        var box = document.getElementById("rcAnswers");
        box.classList.toggle("thumbs", MODES[mode].thumbs);
        if (!MODES[mode].thumbs) {
            box.innerHTML = DATA.cases.map(function (c) { return c.name; }).sort().map(function (n) {
                return '<button type="button" class="rc-ans" data-n="' + esc(n) + '">' + esc(short(n)) + '</button>';
            }).join("");
            return;
        }
        // OLL: 1) şekil seç (grup), 2) o gruptaki case'i seç. "Tümü" ile eski uzun liste.
        var groups = [], by = {};
        DATA.cases.forEach(function (c) { if (!by[c.subset]) { by[c.subset] = []; groups.push(c.subset); } by[c.subset].push(c); });
        var thumb = function (c, size) { return '<button type="button" class="rc-ans rc-thumb" data-n="' + esc(c.name) + '" aria-label="' + esc(c.name) + '">' + diag(c, size) + '<small>' + esc(short(c.name)) + '</small></button>'; };
        var html = '<div class="rc-grps" role="group" aria-label="Şekil">' + groups.map(function (g) {
            return '<button type="button" class="rc-grp' + (!showAll && grp === g ? " on" : "") + '" data-g="' + esc(g) + '">' + diag(by[g][0], 30) + '<span>' + esc(g) + '</span><i>' + by[g].length + '</i></button>';
        }).join("") + '<button type="button" class="rc-grp rc-grp-all' + (showAll ? " on" : "") + '" data-g="*"><b>☰</b><span>Tümü</span></button></div>';
        if (showAll) {
            html += '<div class="rc-gcases all">';
            groups.forEach(function (g) { html += '<div class="rc-sub">' + esc(g) + '</div>' + by[g].map(function (c) { return thumb(c, 46); }).join(""); });
            html += '</div>';
        } else if (grp && by[grp]) html += '<div class="rc-gcases"><div class="rc-sub">' + esc(grp) + '</div>' + by[grp].map(function (c) { return thumb(c, 58); }).join("") + '</div>';
        else html += '<p class="rc-ghint">👆 Önce üst yüzdeki <b>şekli</b> seç, sonra case\'i.</p>';
        box.innerHTML = html;
        if (answered) Array.prototype.forEach.call(box.querySelectorAll(".rc-ans"), function (b) { b.disabled = true; if (cur && b.getAttribute("data-n") === cur.name) b.classList.add("right"); });
    }
    // Kategoriler rehberde; burada yalnız rehberden "bu kategoriyi çalış" ile gelinince küçük bir şerit görünür
    function renderKats() {
        var box = document.getElementById("rcKats"); if (!box) return;
        var F = PR() && kat ? PllRehber.FAMS.filter(function (x) { return x.id === kat; })[0] : null;
        if (!F || view === "guide") { box.hidden = true; if (!F) box.innerHTML = ""; return; }
        var st = (stats.kat || {})[kat], pc = st && st.n ? " · %" + Math.round(100 * st.ok / st.n) : "";
        box.hidden = false;
        box.innerHTML = '<span>🎯 <b>' + esc(F.t) + '</b> çalışılıyor' + pc + '</span><button type="button" class="rc-kat" data-k="">✕ Tümü</button>';
    }
    function setKat(k) {
        kat = k || null; try { if (kat) localStorage.setItem(KAT_KEY, kat); else localStorage.removeItem(KAT_KEY); } catch (e) {}
        buildKV(); renderKats(); lastName = null; next();
    }
    function renderModes() {
        Array.prototype.forEach.call(document.querySelectorAll(".rc-mode"), function (b) {
            var on = b.getAttribute("data-mode") === mode;
            b.classList.toggle("active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        guideSync();
        var intro = document.getElementById("rcIntro");
        intro.setAttribute("data-i18n", mode === "pll" ? "intro" : "intro_" + mode);
        intro.textContent = T(intro.getAttribute("data-i18n"), intro.textContent);
    }
    /* PLL rehberi ayrı öğrenme sayfasında (/icerikler/pll-tanima); burada yalnız ona giden bağlantı görünür */
    /* Rehber artık antrenörün içinde: "Antrenman / Rehber" geçişi. Rehber seçili moda (PLL/OLL) göre çizilir. */
    var view = "train", guideFor = null;
    function guideSync() {
        var gb = document.getElementById("rcGuideBox"), tr = document.getElementById("rcTrain"); if (!gb || !tr) return;
        Array.prototype.forEach.call(document.querySelectorAll("#rcView button"), function (b) { var on = b.getAttribute("data-v") === view; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
        var g = view === "guide";
        gb.hidden = !g; tr.hidden = g;
        document.getElementById("rcKats").hidden = g || !kat || mode !== "pll";
        document.getElementById("rcIntro").hidden = g;
        if (g) { cancelAnimationFrame(raf); if (guideFor !== mode && DATA && cache[mode] === DATA) renderGuide(); }
    }
    function renderGuide() {
        var gb = document.getElementById("rcGuideBox"); if (!window.RgTabs) return;
        guideFor = mode;
        var secs = mode === "pll" && window.PllRehber ? PllRehber.guideSections(PAT, function (n) { return llSvg(PAT[n], "pll", 58); })
            : mode === "oll" && window.OllRehber ? OllRehber.guideSections(DATA.cases, function (c) { return llSvg(c.pattern, "oll", 56); }) : null;
        if (!secs) { gb.innerHTML = "<p>Rehber yüklenemedi.</p>"; return; }
        RgTabs.mount(gb, secs, { startHref: "#antrenman" });
    }
    function setView(v) {
        var was = view; view = v; guideSync();
        if (v === "train" && was !== "train" && DATA) { if (!answered) { cancelAnimationFrame(raf); startT = performance.now(); tick(); } }
        var t = document.getElementById("toolRecog"); if (t) t.scrollIntoView({ block: "start", behavior: "smooth" });
    }
    document.getElementById("rcView").addEventListener("click", function (e) { var b = e.target.closest("button[data-v]"); if (b) setView(b.getAttribute("data-v")); });
    document.getElementById("rcGuideBox").addEventListener("click", function (e) {
        var go = e.target.closest(".pc-go, .rg-start"); if (!go) return;
        e.preventDefault();
        var m = go.classList.contains("pc-go") && /kat=([\w-]+)/.exec(go.getAttribute("href"));
        view = "train";
        if (m) setKat(m[1]); else guideSync();
        setView("train");
    });
    function loadMode(m) {
        mode = m; STATS_KEY = MODES[m].key; stats = load();
        try { localStorage.setItem(MODE_KEY, m); } catch (e) {}
        renderModes(); cancelAnimationFrame(raf);
        var got = cache[m] ? Promise.resolve(cache[m]) : fetch("/icerikler/algoritmalar/" + MODES[m].file + "?v=" + V).then(function (r) { return r.json(); });
        return got.then(function (d) {
            cache[m] = d; if (mode !== m) return;
            DATA = d; lastName = null; buildKV(); renderKats(); renderAnswers(); renderStats(); next(); if (view === "guide") { renderGuide(); guideSync(); }

        });
    }
    document.getElementById("rcModes").addEventListener("click", function (e) {
        var b = e.target.closest(".rc-mode"); if (b && b.getAttribute("data-mode") !== mode) loadMode(b.getAttribute("data-mode")).catch(fail);
    });
    function fail() { document.getElementById("rcFeedback").textContent = T("load_err", "Veriler yüklenemedi."); }
    function renderStats() {
        document.getElementById("stAcc").textContent = stats.n ? Math.round(100 * stats.ok / stats.n) + "%" : "-";
        document.getElementById("stAvg").textContent = stats.ok ? (stats.sum / stats.ok / 1000).toFixed(2) + " s" : "-";
        document.getElementById("stStreak").textContent = stats.streak;
        document.getElementById("stCount").textContent = stats.n;
        var rows = Object.keys(stats.cases).map(function (k) { var s = stats.cases[k]; return { k: k, acc: s.ok / s.n, avg: s.ok ? s.sum / s.ok : 99999, n: s.n }; })
            .sort(function (a, b) { return a.acc - b.acc || b.avg - a.avg; }).slice(0, 6);
        document.getElementById("weakList").innerHTML = rows.length ? rows.map(function (r) {
            return '<div class="rc-row"><span>' + esc(short(r.k)) + '</span><small>' + Math.round(100 * r.acc) + '% · ' + (r.avg < 99999 ? (r.avg / 1000).toFixed(2) + "s" : "-") + '</small></div>';
        }).join("") : '<p class="rc-empty">' + esc(T("no_stats", "Henüz deneme yok.")) + '</p>';
    }
    document.getElementById("rcAnswers").addEventListener("click", function (e) {
        var g = e.target.closest(".rc-grp");
        if (g) {
            var k = g.getAttribute("data-g");
            if (k === "*") { showAll = !showAll; try { localStorage.setItem(GRP_KEY, showAll ? "1" : "0"); } catch (x) {} grp = null; }
            else { showAll = false; try { localStorage.setItem(GRP_KEY, "0"); } catch (x) {} grp = grp === k ? null : k; }
            renderAnswers(); return;
        }
        var b = e.target.closest(".rc-ans"); if (b) answer(b.getAttribute("data-n"), b);
    });
    document.getElementById("rcNext").addEventListener("click", next);
    document.getElementById("rcWhy").addEventListener("click", function (e) { if (answered && !document.getElementById("rcReveal").classList.contains("show") && !e.target.closest("a")) next(); });
    document.addEventListener("keydown", function (e) { if (!document.getElementById("toolRecog").hidden && answered && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); next(); } });
    document.getElementById("rcReset").addEventListener("click", function () {
        window.RADialog.confirm(T("reset_confirm", "Tanıma istatistikleri silinsin mi?"), { danger: true }).then(function (y) {
            if (y) { stats = { n: 0, ok: 0, sum: 0, streak: 0, cases: {} }; save(); renderStats(); renderKats(); }
        });
    });
    function onLang() { if (DATA) { renderStats(); renderModes(); } }
    function start() {
        if (started) return; started = true;
        fetch("/icerikler/algoritmalar/oll-pll.json?v=" + V).then(function (r) { return r.json(); }).then(function (d) {
            d.pll.forEach(function (g) { g.cases.forEach(function (c) { PAT[c.name] = c.pattern; }); });
            var qs = new URLSearchParams(location.search), qm = qs.get("mod"); if (MODES[qm]) mode = qm;
            if (qs.get("kat")) { kat = qs.get("kat"); try { localStorage.setItem(KAT_KEY, kat); } catch (e) {} }
            var kb = document.getElementById("rcKats");
            if (kb) kb.addEventListener("click", function (e) { var b = e.target.closest(".rc-kat"); if (b) setKat(b.getAttribute("data-k")); });
            return loadMode(mode);
        }).catch(fail);
    }
    window.RecogTrainer = { start: start, onLang: onLang };
})();
