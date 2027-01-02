/* =========================================================
   BAKIM KAPISI (bakim.js) — her sayfanın <head>'inde ilk yüklenen betik
   Yönetim paneli → Bakım modu açıkken (config/site.maintenance) yönetici dışındaki herkese
   sayfanın yerine tam ekran "ara veriyoruz" ekranı gösterilir; sayfanın kendisi hiç görünmez.
   - Son bilinen durum cihazda tutulur: bakım açıksa sayfa daha çizilmeden kapanır (içerik bir an bile görünmez)
   - Yönetici: bu cihazda yönetici Google hesabıyla giriş yapılmışsa geçer (account.js sonra gerçekten doğrular)
   - Giriş için: /giris?yonetici=1 yalnız giriş formunu açar
   Not: bu bir görünüm kilididir; veriler zaten Firebase kurallarıyla korunur.
   ========================================================= */
(function () {
    var KEY = "ra-maint-v1", CFG = "https://firestore.googleapis.com/v1/projects/rubikacademydb/databases/(default)/documents/config/site?key=AIzaSyC5veIMb1gZLo4c36HlyCPLn2SeoJy2spI";
    var d = document.documentElement, path = location.pathname;
    if (/^\/__\//.test(path)) return; // Firebase giriş yardımcısı sayfaları (giriş çalışsın)
    var loginPage = /^\/giris(\.html)?$/.test(path) && /[?&]yonetici=1/.test(location.search);
    function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function adminHint() {
        if (ls("ra-auth-v1") !== "1") return false;
        try { return !!(JSON.parse(ls("ra-acc-hint-v1")) || {}).a; } catch (e) { return false; }
    }
    var st = null; try { st = JSON.parse(ls(KEY) || "null"); } catch (e) {}
    var admin = adminHint(), shown = false;

    var css = document.createElement("style");
    css.textContent =
        "#raMaint{display:none!important}" +
        "html.ra-bakim,html.ra-bakim body{overflow:hidden!important;height:100%!important}" +
        "html.ra-bakim body{display:none!important}" +
        "#raBakim{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;" +
        "background:radial-gradient(1200px 600px at 20% -10%,#3b2a7a 0%,transparent 60%),radial-gradient(900px 500px at 110% 110%,#0f5f73 0%,transparent 60%),#0d0f1a;" +
        "color:#f3f4fb;font-family:Inter,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-align:center;overflow:auto}" +
        "#raBakim .rb-box{max-width:560px;width:100%}" +
        "#raBakim .rb-cube{width:96px;height:96px;margin:0 auto 22px;display:grid;grid-template-columns:repeat(3,1fr);gap:5px;padding:7px;border-radius:18px;background:#05060b;box-shadow:0 18px 50px rgba(0,0,0,.45);animation:rbSpin 6s ease-in-out infinite}" +
        "#raBakim .rb-cube i{border-radius:5px}" +
        "@keyframes rbSpin{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg) scale(1.04)}}" +
        "#raBakim h1{font-size:clamp(28px,6vw,42px);line-height:1.1;margin:0 0 12px;font-weight:800;letter-spacing:-.02em}" +
        "#raBakim .rb-slogan{font-size:clamp(16px,3.6vw,20px);font-weight:700;margin:0 0 18px;background:linear-gradient(90deg,#ffd54a,#ff8a3d,#ff5fa2);-webkit-background-clip:text;background-clip:text;color:transparent}" +
        "#raBakim p{font-size:16px;line-height:1.6;color:#c8cbe0;margin:0 0 12px}" +
        "#raBakim .rb-note{margin-top:14px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.07);color:#e8e9f5;font-size:15px}" +
        "#raBakim .rb-sign{margin-top:22px;font-size:14px;color:#9a9eb8}" +
        "#raBakim .rb-adm{display:inline-block;margin-top:26px;font-size:12px;color:#6f7390;text-decoration:none;border-bottom:1px dashed #4a4e68}" +
        "html.ra-bakim-login body::before{content:'🛠️ Site bakımda — yalnız yönetici girişi';display:block;padding:10px;text-align:center;background:#ff8a3d;color:#111;font:700 14px Inter,sans-serif}";
    (document.head || d).appendChild(css);

    function el() {
        var o = document.getElementById("raBakim"); if (o) return o;
        var cols = ["#ffffff", "#ffd54a", "#2bb673", "#ff5a4e", "#3d8bff", "#ff8a3d", "#ffd54a", "#ffffff", "#2bb673"];
        o = document.createElement("div"); o.id = "raBakim"; o.setAttribute("role", "alert");
        o.innerHTML = '<div class="rb-box"><div class="rb-cube">' + cols.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + '</div>' +
            '<h1>Kısa bir mola veriyoruz</h1>' +
            '<div class="rb-slogan">Daha iyi bir Rubik Academy için küpü baştan karıştırıyoruz.</div>' +
            '<p>Rubik Academy bir süreliğine kapalı. Her şeyi daha hızlı, daha sağlam ve daha güzel hale getirip döneceğiz.</p>' +
            '<p>Sen çalışmaya devam et; döndüğümüzde yeni PB\'lerini bekliyoruz! 🧩</p>' +
            '<div class="rb-note" hidden></div>' +
            '<div class="rb-sign">— Rubik Academy</div>' +
            '<a class="rb-adm" href="/giris?yonetici=1">Yönetici girişi</a></div>';
        d.appendChild(o);
        return o;
    }
    function show(msg) {
        if (loginPage) { d.classList.add("ra-bakim-login"); return; }
        var o = el(), n = o.querySelector(".rb-note");
        if (msg) { n.textContent = msg; n.hidden = false; } else n.hidden = true;
        d.classList.add("ra-bakim"); shown = true;
        try { document.title = "Rubik Academy · Kısa bir mola"; } catch (e) {}
    }
    function hide() {
        d.classList.remove("ra-bakim", "ra-bakim-login"); shown = false;
        var o = document.getElementById("raBakim"); if (o) o.remove();
    }
    function apply() { if (st && st.on && !admin) show(st.msg); else hide(); }
    apply();

    // Güncel durumu sor: bakım açıkken her açılışta, kapalıyken en çok 3 dakikada bir (Firebase okuma kotası)
    if (!st || st.on || Date.now() - (st.at || 0) > 180000) {
        fetch(CFG, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
            if (!x) return;
            var f = x.fields || {};
            st = { on: !!(f.maintenance && f.maintenance.booleanValue), msg: (f.msg && f.msg.stringValue) || "", at: Date.now() };
            ls(KEY, JSON.stringify(st)); apply();
        }).catch(function () {});
    }
    // Hesap sistemi yüklenince yöneticiyi gerçekten doğrula (cihazdaki ipucu yanıltmasın) ya da girişten sonra aç
    var tries = 0, iv = setInterval(function () {
        var A = window.Account;
        if (A && A.onChange) {
            clearInterval(iv);
            A.onChange(function () { admin = !!(A.isAdmin && A.isAdmin()); apply(); if (admin && loginPage && st && st.on) location.replace("/"); });
        } else if (++tries > 100) clearInterval(iv);
    }, 100);
})();
