/* Tanıma rehberi sayfaları: bölümleri sekmelerde, aynı anda tek bölüm gösterir (#bolum-id ile bağlantılanabilir). */
(function () {
    function mount(box, secs, opts) {
        opts = opts || {};
        var cur = 0;
        box.innerHTML = "<nav class='rg-tabs' role='tablist'>" + secs.map(function (s, i) {
            return "<button type='button' role='tab' data-i='" + i + "'><em>" + (i + 1) + "</em>" + s.title + "</button>";
        }).join("") + "</nav><div class='rg-panel' role='tabpanel'></div><div class='rg-nav'></div>";
        var tabs = box.querySelectorAll(".rg-tabs button"), panel = box.querySelector(".rg-panel"), nav = box.querySelector(".rg-nav");
        function show(i, scroll) {
            cur = Math.max(0, Math.min(secs.length - 1, i));
            var s = secs[cur], last = cur === secs.length - 1;
            panel.innerHTML = "<h3><em>" + (cur + 1) + "/" + secs.length + "</em> " + s.title + "</h3>" + s.html;
            tabs.forEach(function (t, j) { t.classList.toggle("on", j === cur); t.setAttribute("aria-selected", j === cur); t.classList.toggle("done", j < cur); });
            nav.innerHTML = (cur > 0 ? "<button type='button' data-go='-1'>← Önceki</button>" : "<span></span>") +
                (last ? (opts.startHref ? "<a class='rg-start' href='" + opts.startHref + "'>🎯 Anladım, antrenörde çalış</a>" : "")
                      : "<button type='button' class='rg-next' data-go='1'>Sonraki: " + secs[cur + 1].title + " →</button>");
            tabs[cur].scrollIntoView({ block: "nearest", inline: "center" });
            try { history.replaceState(null, "", "#" + s.id); } catch (e) {}
            if (scroll) box.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        box.addEventListener("click", function (e) {
            var t = e.target.closest("[data-i],[data-go]"); if (!t) return;
            show(t.hasAttribute("data-i") ? +t.getAttribute("data-i") : cur + +t.getAttribute("data-go"), t.hasAttribute("data-go"));
        });
        var h = location.hash.slice(1), start = 0;
        secs.forEach(function (s, i) { if (s.id === h) start = i; });
        show(start, false);
    }
    window.RgTabs = { mount: mount };
})();
