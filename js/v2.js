/* =========================================================
   YENİ TASARIM ÖNİZLEMESİ: yerleşim (yalnız html.ra-v2'de yüklenir, js/common.js)
   - Bilgisayarda soldaki kenar menüsüne logo
   - Bölüm başlıklarından yapışkan "bölümlere git" şeridi (İçerikler, algoritma setleri…)
   - İçerikler: arama kutusu
========================================================= */
(function () {
    var d = document.documentElement;
    if (!d.classList.contains("ra-v2")) return;
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function norm(s) { return String(s || "").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim(); }

    /* --- kenar menüsü: üstte logo (bilgisayar) --- */
    function sideLogo() {
        var n = document.getElementById("raTabbar"); if (!n || n.querySelector(".v2-side-logo")) return !!n;
        var a = document.createElement("a"); a.className = "v2-side-logo"; a.href = "/"; a.setAttribute("aria-label", "Rubik Academy ana sayfa");
        a.innerHTML = '<img src="/icons/favicon-48.png" alt="" width="40" height="40">';
        n.insertBefore(a, n.firstChild);
        return true;
    }

    /* --- bölüm şeridi --- */
    function heads() {
        var page = document.querySelector(".page") || document.body;
        return [].slice.call(page.querySelectorAll("h2")).filter(function (h) {
            if (h.closest(".hero, .intro, .v2home, .item, .case-card, .box .p-head, dialog, [hidden], .ra-ask, .c-rw")) return false;
            var t = (h.textContent || "").trim(); return t.length > 0 && t.length < 48 && h.offsetParent !== null;
        });
    }
    function chips() {
        if (document.getElementById("v2Chips")) return;
        var hs = heads(); if (hs.length < 3) return;
        var bar = document.createElement("nav"); bar.id = "v2Chips"; bar.className = "v2-chips-bar"; bar.setAttribute("aria-label", "Bölümler");
        bar.innerHTML = hs.map(function (h, i) {
            if (!h.id) h.id = "v2s-" + i;
            var cl = h.cloneNode(true), x = cl.querySelector(".v2-gc"); if (x) x.remove();
            return '<a href="#' + h.id + '" data-i="' + i + '">' + esc((cl.textContent || "").trim()) + '</a>';
        }).join("");
        // ilk bölüm kutusunun hemen üstüne
        var first = hs[0], anchor = first.closest(".group, .subset-block, section") || first;
        if (anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor);
        bar.addEventListener("click", function (e) {
            var a = e.target.closest("a"); if (!a) return; e.preventDefault();
            var h = document.getElementById(a.getAttribute("href").slice(1)); if (!h) return;
            var y = h.getBoundingClientRect().top + window.pageYOffset - (bar.offsetHeight + 84);
            window.scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        });
        // görünen bölümü işaretle
        var links = bar.querySelectorAll("a"), cur = -1;
        function mark() {
            var top = bar.getBoundingClientRect().bottom + 30, k = 0;
            for (var i = 0; i < hs.length; i++) if (hs[i].getBoundingClientRect().top <= top) k = i;
            if (k === cur) return; cur = k;
            for (var j = 0; j < links.length; j++) links[j].classList.toggle("on", j === k);
            var l = links[k]; if (l && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: l.offsetLeft - 16, behavior: "auto" });
        }
        window.addEventListener("scroll", mark, { passive: true }); mark();
    }

    /* --- İçerikler: arama --- */
    function search() {
        var groups = document.querySelectorAll(".group .items"); if (!groups.length || document.getElementById("v2Search")) return;
        var intro = document.querySelector("section.intro"); if (!intro) return;
        var box = document.createElement("label"); box.className = "v2-search"; box.id = "v2Search";
        box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input type="search" placeholder="Rehber, algoritma ya da araç ara…" aria-label="İçeriklerde ara"><span class="v2-search-n" aria-live="polite"></span>';
        document.body.classList.add("v2-ic");
        intro.appendChild(box);
        // grup başlıklarına içerik sayısı, her grubun ilk kartı öne çıkan kart
        [].forEach.call(document.querySelectorAll(".group"), function (g, gi) {
            g.classList.add("v2-g" + (gi % 4));
            var t = g.querySelector(".group-title"), its = g.querySelectorAll(".items > .item");
            if (t && its.length && !t.querySelector(".v2-gc")) { var c = document.createElement("span"); c.className = "v2-gc"; c.textContent = its.length; t.appendChild(c); }
            if (its.length > 2) its[0].classList.add("v2-feat");
        });
        var inp = box.querySelector("input"), out = box.querySelector(".v2-search-n");
        inp.addEventListener("input", function () {
            var q = norm(inp.value), shown = 0;
            [].forEach.call(document.querySelectorAll(".group"), function (g) {
                var any = false;
                [].forEach.call(g.querySelectorAll(".item"), function (it) { var ok = !q || norm(it.textContent).indexOf(q) >= 0; it.style.display = ok ? "" : "none"; if (ok) { any = true; shown++; } });
                g.style.display = any ? "" : "none";
            });
            var bar = document.getElementById("v2Chips"); if (bar) bar.style.display = q ? "none" : "";
            out.textContent = q ? (shown ? shown + " sonuç" : "Sonuç yok") : "";
        });
    }

    /* --- Yarışma sayfaları ve Videolar: fotoğraflı koyu başlık --- */
    var PH = {
        yarisma: ["/img/v2/yarisma.jpg", "Ivo Kruusamägi", "https://commons.wikimedia.org/wiki/File:Megaminx,_Estonian_Open_2011.jpg", "CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/"],
        masa: ["/img/v2/masa.jpg", "Matěj Baťha", "https://commons.wikimedia.org/wiki/File:Rubiks_cube_and_Cube21.jpg", "CC BY-SA 2.5", "https://creativecommons.org/licenses/by-sa/2.5/"],
        kupler: ["/img/v2/kupler.jpg", "Gerwin Sturm", "https://commons.wikimedia.org/wiki/File:Rubik%27s_Cube_Collection_(4214513596).jpg", "CC BY-SA 2.0", "https://creativecommons.org/licenses/by-sa/2.0/"]
    };
    var CUR_PH = { ev: "yarisma", rek: "yarisma", hafta: "masa", oda: "kupler", duel: "yarisma" };
    // Videolar: küp düğmelerinin üstüne küçük bulmaca çizimi (js/puzzle-icons.js)
    var VID_IC = { "3x3": "333", "2x2": "222", "4x4": "444", "5x5": "555", "6x6": "666", "7x7": "777", "3x3onehand": "333", pyraminx: "pyram", skewb: "skewb", square1: "sq1", megaminx: "minx", clock: "clock", fto: "fto" };
    function vidIcons() {
        function put() {
            [].forEach.call(document.querySelectorAll(".vt-tab"), function (b) {
                if (b.querySelector(".v2-vic")) return;
                var id = VID_IC[b.getAttribute("data-v")]; if (!id) return;
                var i = document.createElement("i"); i.className = "v2-vic"; i.innerHTML = PuzzleIcon(id);
                if (b.getAttribute("data-v") === "3x3onehand") i.classList.add("v2-vic-1h");
                b.insertBefore(i, b.firstChild);
            });
        }
        if (window.PuzzleIcon) return put();
        var s = document.createElement("script"); s.src = "/js/puzzle-icons.js?v=20261229a"; s.onload = put; document.head.appendChild(s);
    }
    function arena() {
        var intro = document.querySelector("section.intro"); if (!intro || intro.querySelector(".v2-ph")) return;
        var nav = document.getElementById("yrNav"), vid = document.querySelector(".vt-tabs");
        if (!nav && !vid) return;
        var key;
        if (nav) {
            var on = nav.querySelector("a.on"), href = on ? on.getAttribute("href") : "";
            var cur = /haftalik/.test(href) ? "hafta" : /odalar/.test(href) ? "oda" : /duello/.test(href) ? "duel" : /rekorlar/.test(href) ? "rek" : "ev";
            document.body.classList.add("v2-yr", "v2-yr-" + cur); key = CUR_PH[cur];
            // gezinme şeridi başlığın içine, altına
            intro.appendChild(nav);
        } else { document.body.classList.add("v2-vid"); key = "kupler"; vidIcons(); }
        var p = PH[key];
        var ph = document.createElement("div"); ph.className = "v2-ph"; ph.setAttribute("aria-hidden", "true");
        ph.style.backgroundImage = "url('" + p[0] + "')";
        intro.insertBefore(ph, intro.firstChild);
        var cr = document.createElement("small"); cr.className = "v2-cr";
        cr.innerHTML = 'Fotoğraf: <a href="' + p[2] + '" target="_blank" rel="noopener">' + esc(p[1]) + '</a> · <a href="' + p[4] + '" target="_blank" rel="noopener">' + p[3] + '</a>';
        intro.appendChild(cr);
    }

    function run() { sideLogo(); arena(); search(); if (!document.body.classList.contains("v2-yr")) chips(); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
    // sekme çubuğu ve sonradan çizilen bölümler (algoritma setleri JSON'dan gelir) için birkaç kez dene
    var tries = 0, t = setInterval(function () { run(); if (++tries > 12 || document.getElementById("v2Chips")) { sideLogo(); if (tries > 12) clearInterval(t); } }, 500);
})();
