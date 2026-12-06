/* Yarışma sayfaları arasında ortak gezinme şeridi: Tümü · Ev Yarışması · Hafta Sonu · Odalar · Düello · Rekorlar.
   <script src="/js/yaris-nav.js" data-cur="ev|hafta|oda|duel|hub"></script> — .nav-bar'ın hemen altına eklenir. */
(function () {
    var me = document.currentScript, cur = (me && me.getAttribute("data-cur")) || "";
    var ITEMS = [
        ["hub", "/icerikler/yarismalar", "🏁", "Tümü"],
        ["ev", "/icerikler/ev-yarismasi", "📺", "Ev Yarışması"],
        ["hafta", "/icerikler/haftalik", "📅", "Hafta Sonu", 1],
        ["oda", "/icerikler/odalar", "🧊", "Odalar", 1],
        ["duel", "/icerikler/duello", "⚔️", "Düello", 1],
        ["rek", "/icerikler/ev-yarismasi#rekorlar", "🥇", "Rekorlar"]
    ];
    var css = ".yr-nav{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 0 18px;padding:2px}" +
        ".yr-nav::-webkit-scrollbar{display:none}" +
        ".yr-nav a{flex-shrink:0;display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:999px;border:1.5px solid var(--border);background:var(--surface);color:var(--text-soft);font:800 13.5px Inter,sans-serif;text-decoration:none;white-space:nowrap}" +
        ".yr-nav a:hover{color:var(--text)}" +
        ".yr-nav a.on{background:var(--ui-accent,var(--primary));border-color:transparent;color:var(--ui-accent-text,#fff)}" +
        ".yr-nav a sup{font-size:9px;font-weight:900;letter-spacing:.3px;padding:1px 5px;border-radius:6px;background:rgba(139,92,246,.18);color:#a78bfa;vertical-align:middle}" +
        ".yr-nav a.on sup{background:rgba(255,255,255,.25);color:inherit}" +
        "html.c-stream .yr-nav,body.c-in-room .yr-nav{display:none}";
    function run() {
        if (document.getElementById("yrNav")) return;
        var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
        var rek = cur === "ev" && location.hash === "#rekorlar";
        var n = document.createElement("nav"); n.id = "yrNav"; n.className = "yr-nav"; n.setAttribute("aria-label", "Yarışmalar");
        n.innerHTML = ITEMS.map(function (it) {
            var on = rek ? it[0] === "rek" : it[0] === cur;
            return '<a href="' + it[1] + '"' + (on ? ' class="on" aria-current="page"' : "") + '><span aria-hidden="true">' + it[2] + "</span>" + it[3] + (it[4] ? " <sup>TEST</sup>" : "") + "</a>";
        }).join("");
        var bar = document.querySelector(".nav-bar");
        if (bar) {
            bar.parentNode.insertBefore(n, bar.nextSibling);
            var back = bar.querySelector(".back-btn"); if (back && cur !== "hub") back.setAttribute("href", "/icerikler/yarismalar");
        } else { var w = document.querySelector(".wrap") || document.body; w.insertBefore(n, w.firstChild); }
        var on = n.querySelector(".on"); if (on && on.scrollIntoView) n.scrollLeft = on.offsetLeft - 40;
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
