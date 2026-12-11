/* =========================================================
   ÇEKİLİŞ (/icerikler/cekilis) — cekilis.js
   - Admin / Geliştirici rolündekiler (ve site yöneticisi) sitede çekiliş kurar
   - Üyeler katılır; kayıtlar çekiliş anına kadar açık (mini: 10 dk önce kapanır)
   - Çekiliş saatinde rastgele bir katılımcı seçilir (sayfa açık olan yönetici yapar; herkes canlı görür)
   - Kazanana bildirim gider; 2 dakika içinde onaylamazsa yeni kişi çekilir
   - Onaylayan kazanan teslimat bilgilerini gönderir; bilgiler yalnız yöneticilere gelir (+ kurana bildirim)
   Firestore: giveaways/{id}, giveaways/{id}/e/{uid} (katılımcı), giveaways/{id}/claim/{uid} (teslimat)
========================================================= */
(function () {
    var cfg = window.RA_FIREBASE || {};
    var ROOT = ((cfg.emulator && cfg.emulator.firestore) || "https://firestore.googleapis.com") + "/v1/projects/" + cfg.projectId + "/databases/(default)/documents";
    var CLAIM_MS = 2 * 60000;
    var TS = { drawAt: 1, closeAt: 1, wAt: 1, claimBy: 1, cAt: 1, ts: 1 };
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function me() { return window.Account && Account.user && Account.user(); }
    function myName() { var u = me(); var p = window.Account && Account.localProfile ? Account.localProfile() : {}; return String((p && p.name) || (u && (u.displayName || (u.email || "").split("@")[0])) || "Cuber").slice(0, 24); }
    // veritabanı kotası/yoğunluğu (429, 503): birkaç kez bekleyip yeniden dene
    var _fetch = window.fetch.bind(window);
    function fetch(url, o) {
        var n = 0;
        return (function go() {
            return _fetch(url, o).then(function (r) {
                // kota doluysa bekletme: bir kez kısa dene, sonra hemen yedeğe geç
                // çekiliş sırasında kota sınırındaysa (429 arada geçiyor) pes etme: birkaç kez artan aralıkla yeniden dene
                if ((r.status === 429 || r.status === 503) && (S.drawing ? n < 14 : !S.quota && n < 1)) { n++; return new Promise(function (res) { setTimeout(res, S.drawing ? 300 + n * 250 : 300); }).then(go); }
                if (r.status === 429) S.quota = true; else if (r.ok) S.quota = false;
                return r;
            });
        })();
    }
    var _bk = null;
    function backup() { return _bk || (_bk = _fetch("/data/cekilis-yedek.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })); }
    // kaydedilen değişikliği hemen göster (veritabanı okunamasa bile): sayfadaki, önbellekteki ve listedeki kayıt güncellenir
    function applyLocal(id, o, only) {
        var f = enc(o);
        if (S.g && S.g.id === id) Object.keys(o).forEach(function (k) { S.g[k] = o[k]; });
        if (only) return;
        var d = cacheGet("g:" + id);
        if (!d && S.g && S.g.id === id) { var o2 = {}; Object.keys(S.g).forEach(function (k) { if (k !== "id" && k.charAt(0) !== "_" && S.g[k] != null) o2[k] = S.g[k]; }); d = { name: docName("/giveaways/" + id), fields: enc(o2) }; }
        if (d && d.fields) { Object.assign(d.fields, f); cacheSet("g:" + id, d); }
        var l = cacheGet("list"); if (!l && S.list && S.list.length) { l = { documents: S.list.map(function (x) { var o3 = {}; Object.keys(x).forEach(function (k) { if (k !== "id" && k.charAt(0) !== "_" && x[k] != null) o3[k] = x[k]; }); return { name: docName("/giveaways/" + x.id), fields: enc(o3) }; }) }; }
        if (l && l.documents) { l.documents.forEach(function (x) { if (x.name.split("/").pop() === id) Object.assign(x.fields, f); }); cacheSet("list", l); }
        (S.list || []).forEach(function (x) { if (x.id === id) Object.keys(o).forEach(function (k) { x[k] = o[k]; }); });
    }
    // büyük veri (ör. base64 görselli liste) cihaz deposunu doldurup diğer kayıtları bozmasın: 150 KB üstü önbelleğe alınmaz
    function cacheSet(k, v) { try { var j = JSON.stringify(v); if (j && j.length > 150000) { localStorage.removeItem("ra-gw-c:" + k); return; } localStorage.setItem("ra-gw-c:" + k, j); } catch (e) {} }
    function cacheGet(k) { try { return JSON.parse(localStorage.getItem("ra-gw-c:" + k) || "null"); } catch (e) { return null; } }
    function req(path, opts) {
        opts = opts || {};
        var u = me(), url = ROOT + path;
        var h = { "Content-Type": "application/json" };
        if (!u || !Account.token) return fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "key=" + encodeURIComponent(cfg.apiKey), { method: opts.method || "GET", headers: h, body: opts.body });
        var pub = function () { return fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "key=" + encodeURIComponent(cfg.apiKey), { method: "GET", headers: { "Content-Type": "application/json" } }); };
        var get = !opts.method || opts.method === "GET";
        return Account.token().then(function (t) { h.Authorization = "Bearer " + t; return fetch(url, { method: opts.method || "GET", headers: h, body: opts.body }); }, function (e) { if (get) return pub(); throw e; })
            // oturum anahtarı geçersiz/eskiyse herkese açık okumayı girişsiz yeniden dene (liste boş görünmesin)
            .then(function (r) { if (get && (r.status === 401 || r.status === 403) && !/\/(proof|claim|rev)(\/|\?|$)/.test(path)) return pub().then(function (r2) { return r2.ok ? r2 : r; }); return r; });
    }
    function dec(d) {
        var f = (d && d.fields) || {}, o = {};
        Object.keys(f).forEach(function (k) {
            var v = f[k];
            o[k] = v.stringValue != null ? v.stringValue : v.integerValue != null ? +v.integerValue : v.timestampValue != null ? Date.parse(v.timestampValue) : v.booleanValue != null ? v.booleanValue : null;
        });
        if (d && d.name) o.id = d.name.split("/").pop();
        if (d && d.updateTime) o._ut = d.updateTime;
        return o;
    }
    function enc(o) {
        var f = {};
        Object.keys(o).forEach(function (k) {
            var v = o[k];
            if (TS[k]) f[k] = { timestampValue: new Date(v).toISOString() };
            else if (typeof v === "boolean") f[k] = { booleanValue: v };
            else if (typeof v === "number") f[k] = { integerValue: String(Math.round(v)) };
            else f[k] = { stringValue: String(v == null ? "" : v) };
        });
        return f;
    }
    function mask(o) { return Object.keys(o).map(function (k) { return "updateMask.fieldPaths=" + k; }).join("&"); }
    function patch(path, o, extra) { return req(path + "?" + mask(o) + (extra || ""), { method: "PATCH", body: JSON.stringify({ fields: enc(o) }) }); }
    function docName(path) { return "projects/" + cfg.projectId + "/databases/(default)/documents" + path; }
    function left(ms) {
        if (ms <= 0) return "şimdi";
        var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
        return d ? d + " gün " + h + " sa" : h ? h + " sa " + m + " dk" : m ? m + " dk " + ss + " sn" : ss + " sn";
    }
    function dt(ms) { try { return new Date(ms).toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }
    function rnd(n) { var a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a); return a[0] % n; }
    // elle eklenen katılımcı (hesabı yok): kimliği "m_" ile başlar; yalnız site sahibi ekler
    // kazanandan istenecek bilgiler: ask yoksa (eski çekilişler) ad + telefon + e-posta + adres
    var ASK = [["name", "Ad soyad"], ["phone", "Telefon"], ["email", "E-posta"], ["address", "Posta adresi (il, ilçe, açık adres)"]];
    function askL(g) { return g.ask == null ? ["name", "phone", "email", "address"] : String(g.ask).split(",").filter(Boolean); }
    function needInfo(g) { return !!(askL(g).length || g.askQ); }
    function isM(uid) { return /^m_/.test(String(uid || "")); }
    function isOwner() { return !!(window.Account && Account.isAdmin && Account.isAdmin()); }
    function newId() { var c = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", s = ""; for (var i = 0; i < 12; i++) s += c[rnd(c.length)]; return s; }

    // Hazır çekiliş görselleri (/img/cekilis/*.svg): tür seçilince başlık/ödül önerisi de gelir
    var PRESETS = [
        ["kup", "Küp", "Küp çekilişi", "3x3 manyetik speed küp"], ["timer", "Timer", "Timer çekilişi", "Speed timer"],
        ["mat", "Mat", "Mat çekilişi", "Küp matı"], ["kocluk", "Koçluk", "Koçluk çekilişi", "1 saatlik birebir online ders"],
        ["akilli-kup", "Akıllı küp", "Akıllı küp çekilişi", "Bluetooth akıllı küp"], ["yag", "Lube", "Lube çekilişi", "Küp yağı ve bakım seti"]
    ];
    function imgOf(g) { return g.img || "/img/cekilis/kup.svg"; }
    function modeOf(g) { return g.mode === "mini" || g.mode === "rastgele" ? g.mode : "cark"; }
    var MODE_LBL = { cark: "🎡 Çark", mini: "⚡ Mini", rastgele: "🎲 Rastgele" };
    function badges(g) {
        return '<span class="gw-tag ' + modeOf(g) + '">' + MODE_LBL[modeOf(g)] + '</span>' + (g.test ? '<span class="gw-tag test">🧪 Deneme</span>' : '');
    }
    var CLOSE = { cark: 0, mini: 10 * 60000, rastgele: 0 };
    // varsayılan katılım şartı: bu kanala abone olduğunu gösteren ekran görüntüsü (oluştururken değiştirilebilir)
    var YT_DEF = [["Mert Sağdınç", "https://www.youtube.com/@AlgoMert"], ["Rubik Academy", "https://www.youtube.com/@rubikacademyy"]];
    // g.yt = "Kanal 1|Kanal 2", g.ytUrl = "url1|url2": her kanal için ayrı abonelik görseli istenir (en çok 2)
    function chans(g) { var n = String(g.yt || "").split("|"), u = String(g.ytUrl || "").split("|"); return n.map(function (x, i) { return { name: x.trim(), url: (u[i] || "").trim() }; }).filter(function (c) { return c.name; }).slice(0, 2); }
    var PF = ["img", "img2", "img3", "img4"]; // img3 / img4: 1. ve 2. WhatsApp topluluğu bonus görseli
    var WA_DEF = [["Mert Sağdınç", ""], ["Rubik Academy", ""]];
    function waList(g) { var n = String(g.wa || "").split("|"), u = String(g.waUrl || "").split("|"); return n.map(function (x, i) { return { name: x.trim(), url: (u[i] || "").trim() }; }).filter(function (c) { return c.name; }).slice(0, 2); }
    function waLabel(g) { return waList(g).map(function (c) { return c.name; }).join(" veya ") + " WhatsApp topluluğu"; }

    // ?izle=1: başka bir sayfadaki açılır pencerede (iframe) kaçırılan çarkı göster
    var IZLE = /[?&]izle=1/.test(location.search), EMBED = (function () { try { return window.top !== window; } catch (e) { return true; } })();
    var S = { list: [], g: null, mgr: false, joined: false, count: 0, entries: null, pollT: 0, tickT: 0, busy: false, seenW: {} };
    // Birden çok kazanan: kazananlar sırayla çekilir. nw = kazanan sayısı; wu / wl = onaylamış önceki kazananlar (uid ve ad listesi)
    function nwOf(g) { return Math.max(1, Math.min(20, +g.nw || 1)); }
    function prevW(g) { var u = String(g.wu || "").split(",").filter(Boolean), n = String(g.wl || "").split("|"); return u.map(function (x, i) { return { uid: x, name: n[i] || "?" }; }); }
    function wonBefore(g, uid) { return !!uid && prevW(g).some(function (x) { return x.uid === uid; }); }
    function moreLeft(g) { return phase(g) === "claimed" && prevW(g).length + 1 < nwOf(g); }
    function wIdx(g) { return prevW(g).length + 1; }
    function phase(g, now) {
        now = now || Date.now();
        if (g.st === "claimed") return "claimed";
        if (g.st === "drawn") return now <= g.claimBy ? "drawn" : "expired";
        if (g.st === "empty") return "empty";
        if (now < g.closeAt) return "open";
        if (now < g.drawAt) return "closed";
        return "drawing";
    }
    function stLabel(g) {
        var p = phase(g), now = Date.now();
        return p === "open" ? '<span class="gw-chip on">Kayıtlar açık · kapanmasına ' + left(g.closeAt - now) + '</span>'
            : p === "closed" ? '<span class="gw-chip">Kayıtlar kapandı · çekilişe ' + left(g.drawAt - now) + '</span>'
            : p === "drawing" ? '<span class="gw-chip live">Çekiliş birazdan başlıyor…</span>'
            : p === "drawn" ? '<span class="gw-chip live">' + (nwOf(g) > 1 ? wIdx(g) + '. kazanan' : 'Kazanan') + ': ' + esc(g.wName) + ' · onay bekleniyor</span>'
            : p === "expired" ? '<span class="gw-chip">Onay süresi doldu · yeni kişiyi yetkili çekecek</span>'
            : p === "claimed" && nwOf(g) > 1 ? '<span class="gw-chip win">🏆 Kazananlar (' + wIdx(g) + '/' + nwOf(g) + '): ' + prevW(g).map(function (x) { return esc(x.name); }).concat([esc(g.wName)]).join(", ") + (moreLeft(g) ? ' · sıradaki çekilecek' : '') + '</span>'
            : p === "claimed" ? '<span class="gw-chip win">🏆 Kazanan: ' + esc(g.wName) + '</span>'
            : '<span class="gw-chip">Katılımcı olmadı</span>';
    }

    /* ---------- düzenleyen kişi, geri sayım, paylaş ---------- */
    var HOSTS = {};
    function initials(n) { return String(n || "R").trim().split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0).toLocaleUpperCase("tr"); }).join("") || "R"; }
    function orgHtml(g, big) {
        return '<div class="gw-org' + (big ? ' big' : '') + '"><span class="gw-ava" data-host="' + esc(g.host || "") + '">' + esc(initials(g.hName)) + '</span>' +
            '<div class="gw-orgt"><b data-hname="' + esc(g.host || "") + '">' + esc(g.hName || "Rubik Academy") + '</b><small>Çekilişi düzenleyen</small></div>' +
            (big && g.host ? '<a class="btn sm gw-orgp" href="/icerikler/profil?u=' + encodeURIComponent(g.host) + '" target="_blank" rel="noopener">Profil</a>' : '') + '</div>';
    }
    // düzenleyenin profil fotoğrafı ve adı (herkese açık profil)
    function fillHosts(root) {
        Array.prototype.forEach.call((root || document).querySelectorAll("[data-host]"), function (el) {
            var uid = el.getAttribute("data-host"); if (!uid) return;
            if (!HOSTS[uid]) HOSTS[uid] = req("/users/" + uid).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d ? dec(d) : {}; }, function () { return {}; });
            HOSTS[uid].then(function (h) {
                if (h.photo && /^(https:|data:image\/)/.test(h.photo)) el.innerHTML = '<img src="' + esc(h.photo) + '" alt="" referrerpolicy="no-referrer">';
                if (h.accent && /^#[0-9a-f]{3,8}$/i.test(h.accent)) el.style.background = h.accent;
                if (h.name) Array.prototype.forEach.call(document.querySelectorAll('[data-hname="' + uid + '"]'), function (b) { b.textContent = String(h.name).slice(0, 40); });
            });
        });
    }
    function cdTarget(g) { var p = phase(g); return p === "open" ? [g.closeAt, g.closeAt < g.drawAt ? "Kayıtların kapanmasına" : "Çekilişe kalan"] : p === "closed" ? [g.drawAt, "Çekilişe kalan"] : null; }
    function cdHtml(g) {
        var t = cdTarget(g); if (!t) return '<div class="gw-cdst">' + stLabel(g) + '</div>';
        return '<div class="gw-cdw"><small>' + t[1] + '</small><div class="gw-cd" data-t="' + t[0] + '">' + ["Gün", "Saat", "Dakika", "Saniye"].map(function (x) { return '<div><b>00</b><span>' + x + '</span></div>'; }).join("") + '</div></div>';
    }
    function updCd() {
        Array.prototype.forEach.call(document.querySelectorAll(".gw-cd[data-t]"), function (el) {
            var l = Math.max(0, +el.getAttribute("data-t") - Date.now()), sec = Math.floor(l / 1000);
            var v = [Math.floor(sec / 86400), Math.floor(sec % 86400 / 3600), Math.floor(sec % 3600 / 60), sec % 60];
            Array.prototype.forEach.call(el.querySelectorAll("b"), function (b, i) { var t = String(v[i]).padStart(2, "0"); if (b.textContent !== t) b.textContent = t; });
        });
    }
    function share(g, btn) {
        var url = "https://rubikacademy.fun/icerikler/cekilis?id=" + encodeURIComponent(g.id), t = g.title + " — " + (g.prize || "") + " | Rubik Academy";
        if (navigator.share) { navigator.share({ title: t, text: "🎁 " + t, url: url }).catch(function () {}); return; }
        var ok = function () { if (btn) { var o = btn.innerHTML; btn.innerHTML = "✓ Bağlantı kopyalandı"; setTimeout(function () { btn.innerHTML = o; }, 1800); } };
        try { navigator.clipboard.writeText(url).then(ok, function () { window.RADialog.copy("Bağlantı:", url); }); } catch (e) { window.RADialog.copy("Bağlantı:", url); }
    }

    /* ---------- liste ---------- */
    function loadList() {
        // çekiliş listesi herkese açık: oturum anahtarı beklenmeden doğrudan okunur
        var url = ROOT + "/giveaways?pageSize=60&key=" + encodeURIComponent(cfg.apiKey);
        // okuma kotası: liste (çekiliş başına 1 okuma) bu cihazda 3 dakika tekrar okunmaz; açılan çekilişin kendisi her zaman taze okunur
        var c0 = cacheGet("list"), t0 = +(cacheGet("listT") || 0);
        var get = c0 && c0.documents && Date.now() - t0 < 180000 ? Promise.resolve({ ok: true, json: function () { return c0; }, cached: true }) : fetch(url);
        return get.then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { if (d !== c0) { cacheSet("list", d); cacheSet("listT", Date.now()); } return d; }, function (e) {
            var c = cacheGet("list"); if (c) { S.stale = true; return c; }
            // veritabanı kotası dolduysa sitedeki yedek liste
            return backup().then(function (b) { if (b) { S.stale = true; return b; } throw e; });
        }).then(function (d) {
            S.list = ((d && d.documents) || []).map(dec).sort(function (a, b) {
                // yöneticinin sabitlediği çekiliş en üstte (herkese etiketsiz görünür)
                var qa = +a.pin || 0, qb = +b.pin || 0; if (qa || qb) return qb - qa;
                var pa = phase(a) === "claimed" || phase(a) === "empty" ? 1 : 0, pb = phase(b) === "claimed" || phase(b) === "empty" ? 1 : 0;
                return pa - pb || (pa ? b.drawAt - a.drawAt : a.drawAt - b.drawAt);
            });
            S.listLoaded = true; renderList();
        }).catch(function (e) { $("gwList").innerHTML = '<p class="gw-empty">' + (String(e && e.message) === "429" ? "Site şu an çok yoğun, çekilişler birazdan yüklenecek. Lütfen biraz sonra sayfayı yenile." : "Çekilişler yüklenemedi (" + esc(e && e.message || "bağlantı") + "). Sayfayı yenile.") + '</p>'; setTimeout(loadList, 15000); });
    }
    function card(g) {
        var p = phase(g);
        return '<a class="gw-card" href="/icerikler/cekilis?id=' + encodeURIComponent(g.id) + '" data-id="' + esc(g.id) + '">' + orgHtml(g, false) +
            '<div class="gw-imgw"><img class="gw-img" src="' + esc(imgOf(g)) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=\'/img/cekilis/kup.svg\'"><div class="gw-tags">' + badges(g) + '</div>' +
            // yalnız yetkililer görür: listeden de sabitle / kaldır
            (S.mgr ? '<button type="button" class="gw-pinb' + (g.pin ? ' on' : '') + '" data-pin="' + esc(g.id) + '" title="' + (g.pin ? 'Sabitlemeyi kaldır' : 'En üste sabitle') + '">📌 ' + (g.pin ? 'Sabitli' : 'Sabitle') + '</button>' : '') + '</div>' +
            '<div class="gw-cbody"><b>' + esc(g.title) + '</b>' +
            '<div class="gw-cstats"><div><span>Katılımcı</span><b class="gw-cn" data-n="' + esc(g.id) + '">' + (p === "open" || p === "closed" ? "…" : (g.n || 0)) + '</b></div><div><span>Ödül</span><b class="gw-prize">' + esc(g.prize || "") + '</b></div></div>' +
            cdHtml(g) +
            '<div class="gw-cbtns"><span class="btn sm">Detaylar</span>' + (p === "open" ? '<span class="btn sm primary">Çekilişe katıl</span>' : '') + '</div>' +
            '<button type="button" class="btn sm gw-share" data-share="' + esc(g.id) + '">↗ Çekilişi paylaş</button></div></a>';
    }
    function renderList() {
        var box = $("gwList");
        if (!S.listLoaded) { box.innerHTML = '<p class="gw-empty">Yükleniyor…</p>'; return; }
        box.innerHTML = S.list.length ? S.list.map(card).join("") : '<div class="gw-emptyc"><img src="/img/cekilis/kup.svg" alt=""><div><b>Şu an açık çekiliş yok</b><p>Yeni çekilişler burada ve bildirimlerde duyurulur. Takipte kal!</p></div></div>';
        Array.prototype.forEach.call(box.querySelectorAll(".gw-card"), function (a) {
            a.onclick = function (e) { e.preventDefault(); openOne(a.getAttribute("data-id")); };
        });
        Array.prototype.forEach.call(box.querySelectorAll("[data-share]"), function (b) {
            b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var g = S.list.filter(function (x) { return x.id === b.getAttribute("data-share"); })[0]; if (g) share(g, b); };
        });
        // açık çekilişlerin katılımcı sayısı
        S.list.forEach(function (g) { var p = phase(g); if (p !== "open" && p !== "closed") return; countEntries(g.id).then(function (n) { var e = box.querySelector('.gw-cn[data-n="' + g.id + '"]'); if (e && n != null) e.textContent = n; }); });
        fillHosts(box); updCd(); deletedBox();
        Array.prototype.forEach.call(box.querySelectorAll("[data-pin]"), function (b) {
            b.onclick = function (e) {
                e.preventDefault(); e.stopPropagation(); b.disabled = true;
                var g = S.list.filter(function (x) { return x.id === b.getAttribute("data-pin"); })[0]; if (!g) return;
                patch("/giveaways/" + g.id, { pin: g.pin ? 0 : Date.now() }).then(function (r) { if (!r.ok) throw 0; return loadList(); }).catch(function () { b.disabled = false; window.RADialog.alert("Sabitlenemedi."); });
            };
        });
    }

    /* ---------- site sahibi: yanlışlıkla silinen çekilişi yedekten geri yükle ----------
       Silmek yalnız çekiliş belgesini siler; katılımcılar, görseller ve incelemeler (alt koleksiyonlar) durur.
       Belge, sitedeki yedekteki (data/cekilis-yedek.json) son hâliyle yeniden yazılır. */
    var GK = ["title", "prize", "desc", "img", "drawAt", "closeAt", "host", "hName", "st", "w", "wName", "wAt", "claimBy", "cAt", "x", "n", "ts", "mode", "test", "yt", "ytUrl", "pin", "onlyOk", "wa", "waUrl", "wn", "man", "ask", "askQ", "nw", "wu", "wl"];
    function deletedBox() {
        if (!isOwner() || S.stale || !S.listLoaded) return;
        backup().then(function (b) {
            var have = {}; S.list.forEach(function (g) { have[g.id] = 1; });
            var del = ((b && b.documents) || []).map(dec).filter(function (g) { return !have[g.id]; });
            var box = $("gwList"); if (!del.length || !box || box.querySelector(".gw-delb")) return;
            var d = document.createElement("div"); d.className = "gw-delb";
            d.innerHTML = '<h4>🗂 Silinen çekilişler</h4><p class="gw-note">Yalnız sen görürsün. Geri yüklenince katılımcılar ve görselleri aynen geri gelir (silme yalnız çekilişin kendisini siler).</p>' +
                del.map(function (g) { return '<div class="gw-delr"><span><b>' + esc(g.title) + '</b><small>' + esc(dtS(g.drawAt)) + ' · yedekteki son hâli</small></span><button type="button" class="btn sm primary" data-restore="' + esc(g.id) + '">↩ Geri yükle</button></div>'; }).join("");
            box.insertBefore(d, box.firstChild);
            Array.prototype.forEach.call(d.querySelectorAll("[data-restore]"), function (btn) {
                btn.onclick = function () {
                    var g = del.filter(function (x) { return x.id === btn.getAttribute("data-restore"); })[0]; if (!g) return; window.RADialog.confirm("“" + g.title + "” geri yüklensin mi?", { ok: "Geri yükle" }).then(function (y) { if (!y) return;
                    btn.disabled = true; btn.textContent = "Yükleniyor…";
                    restoreGw(g).then(function () { openOne(g.id); }, function () { btn.disabled = false; btn.textContent = "↩ Geri yükle"; window.RADialog.alert("Geri yüklenemedi. Tekrar dene."); }); });
                };
            });
        });
    }
    function restoreGw(g) {
        var o = {}; GK.forEach(function (k) { if (g[k] != null && g[k] !== "") o[k] = g[k]; });
        // kural gereği yeni belge geleceğe tarihli ve "open" açılır; hemen ardından asıl alanlar yazılır
        var t = Date.now() + 10 * 60000, first = Object.assign({}, o, { host: me().uid, st: "open", drawAt: t, closeAt: t });
        ["w", "wName", "wAt", "claimBy", "cAt"].forEach(function (k) { delete first[k]; });
        return patch("/giveaways/" + g.id, first, "&currentDocument.exists=false").then(function (r) {
            if (!r.ok) throw 0;
            return patch("/giveaways/" + g.id, o);
        }).then(function (r) { if (!r.ok) throw 0; cacheSet("list", null); });
    }

    /* ---------- site sahibi: kazananı elle düzenle ---------- */
    function winEdHtml(g, p) {
        if (!isOwner() || p === "open") return "";
        return '<details class="gw-madd gw-wed" id="gwWEd"><summary>✍️ Kazananı elle düzenle</summary><p class="gw-note">Yanlış kişi görünüyorsa katılımcılardan doğru kişiyi seç. Onaylanmış sayılır; çark yeniden dönmez, kazanana bildirim gider. Yalnız sen görürsün.</p>' +
            // çok kazananlı: hangi sıradaki kazananın değişeceği seçilir (boş sıra = yeni kazanan eklenir)
            (nwOf(g) > 1 ? (function () { var l = winList(g), o = l.map(function (x, i) { return '<option value="' + i + '"' + (i === l.length - 1 ? ' selected' : '') + '>' + (i + 1) + '. kazanan — ' + esc(x.name) + '</option>'; }); if (l.length < nwOf(g)) o.push('<option value="' + l.length + '"' + (l.length ? '' : ' selected') + '>' + (l.length + 1) + '. kazanan — (yeni ekle)</option>'); return '<label class="gw-f"><span>Kaçıncı kazanan</span><select id="gwWSlot">' + o.join("") + '</select></label>'; })() : '') +
            '<div class="gw-maddr"><select id="gwWSel" aria-label="Kazanan"><option value="">Katılımcılar yükleniyor…</option></select></div>' +
            // çekiliş başka yerde / veritabanı kapalıyken yapıldıysa gerçek çekiliş saati girilir (boş = şimdi)
            (nwOf(g) > 1 ? '' : '<label class="gw-f" style="margin-top:8px"><span>Çekiliş saati</span><input type="datetime-local" id="gwWAt" value="' + (function () { var t = g.wAt || Date.now(), d = new Date(t); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); })() + '"></label>') +
            '<div class="gw-maddr"><button type="button" class="btn sm primary" id="gwWBtn" disabled>Kazanan yap</button></div><p class="gw-msg" id="gwWMsg"></p></details>';
    }
    function bindWinEd(g) {
        var d = $("gwWEd"); if (!d) return;
        d.addEventListener("toggle", function () {
            if (!d.open || d._ld) return; d._ld = 1;
            listEntries(g.id).then(function (l) {
                l = l.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), "tr"); });
                var gg = S.g || g, wl = winList(gg), pos = {}; wl.forEach(function (y, i) { pos[y.uid] = i + 1; });
                $("gwWSel").innerHTML = '<option value="">Kişi seç…</option>' + l.map(function (x) { return '<option value="' + esc(x.uid) + '">' + esc(x.name) + (pos[x.uid] ? (nwOf(gg) > 1 ? ' (' + pos[x.uid] + '. kazanan)' : ' (şu anki kazanan)') : '') + '</option>'; }).join("");
                S.wedList = l; $("gwWBtn").disabled = false; slotSel();
            }, function () { $("gwWMsg").textContent = "Katılımcılar yüklenemedi."; });
        });
        // sıra seçilince o sıradaki kazanan seçili gelir
        var slotSel = function () { var gg = S.g || g, l = winList(gg), sl = $("gwWSlot"), sel = $("gwWSel"); if (!sel) return; var y = sl ? l[+sl.value] : l[l.length - 1]; sel.value = y ? y.uid : ""; };
        if ($("gwWSlot")) $("gwWSlot").onchange = slotSel;
        $("gwWBtn").onclick = function () {
            var uid = $("gwWSel").value, x = (S.wedList || []).filter(function (y) { return y.uid === uid; })[0], m = $("gwWMsg"), b = this;
            if (!x) { m.textContent = "Bir kişi seç."; m.className = "gw-msg bad"; return; }
            if ($("gwWSlot")) {
                var gg = S.g || g, l = winList(gg), i = +$("gwWSlot").value, dup = -1;
                l.forEach(function (y, k) { if (y.uid === x.uid && k !== i) dup = k; });
                if (dup >= 0) { m.textContent = x.name + " zaten " + (dup + 1) + ". kazanan. Önce onu değiştir ya da kaldır."; m.className = "gw-msg bad"; return; }
                if (l[i] && l[i].uid === x.uid) { m.textContent = x.name + " zaten " + (i + 1) + ". kazanan."; m.className = "gw-msg bad"; return; }
                window.RADialog.confirm((i + 1) + ". kazanan “" + x.name + "” olarak kaydedilsin mi?" + (l[i] ? "\n(" + l[i].name + " kazananlardan çıkar)" : ""), { ok: "Kaydet" }).then(function (y) { if (!y) return;
                var xs = xList(gg).filter(function (q) { return q.uid !== x.uid; });
                if (i < l.length) l[i] = { uid: x.uid, name: x.name }; else l.push({ uid: x.uid, name: x.name });
                b.disabled = true; m.textContent = ""; m.className = "gw-msg";
                saveWins(gg, l, xs, x).then(function () { b.disabled = false; });
                return; });
            }
            window.RADialog.confirm("Kazanan “" + x.name + "” olarak kaydedilsin mi?\nÇekiliş saati: " + ($("gwWAt") && $("gwWAt").value ? new Date($("gwWAt").value).toLocaleString("tr-TR") : "şimdi"), { ok: "Kaydet" }).then(function (y) { if (!y) return;
            b.disabled = true;
            var at = $("gwWAt") && $("gwWAt").value ? new Date($("gwWAt").value).getTime() : Date.now();
            if (!at || at > Date.now() + 60000) { m.textContent = "Geçerli bir çekiliş saati seç (gelecekte olamaz)."; m.className = "gw-msg bad"; b.disabled = false; return; }
            var o = { st: "claimed", w: x.uid, wName: x.name, wAt: at, claimBy: at, cAt: at, man: true };
            patch("/giveaways/" + g.id, o).then(function (r) {
                if (!r.ok) throw 0;
                if (!isM(x.uid)) patch("/users/" + x.uid + "/notifications/" + newId(), { text: "🎉 Tebrikler! “" + g.title + "” çekilişinin kazananı sensin. Ödül için çekiliş sayfasını aç: rubikacademy.fun/icerikler/cekilis?id=" + g.id, ts: Date.now(), pushed: false }).catch(function () {});
                return fetchOne(g.id).then(function () { renderOne(); });
            }).catch(function () { b.disabled = false; m.textContent = "Kaydedilemedi, tekrar dene."; m.className = "gw-msg bad"; }); });
        };
    }

    /* ---------- tek çekiliş ---------- */
    function openOne(id, noPush) {
        if (!noPush) try { history.pushState(null, "", "/icerikler/cekilis?id=" + encodeURIComponent(id)); } catch (e) {}
        $("gwListWrap").hidden = true; $("gwOne").hidden = false; $("gwOne").innerHTML = '<p class="gw-empty">Yükleniyor…</p>';
        S.g = null; S.entries = null; S.pplSeen = 0; S.rendered = "";
        fetchOne(id).then(function () { if (!S.g) { $("gwOne").innerHTML = '<p class="gw-empty">Çekiliş bulunamadı. <a href="/icerikler/cekilis">Tüm çekilişler</a></p>'; return; } renderOne(); schedule(); });
        try { window.scrollTo(0, 0); } catch (e) {}
    }
    function backToList() {
        clearTimeout(S.pollT); S.g = null;
        try { history.pushState(null, "", "/icerikler/cekilis"); } catch (e) {}
        $("gwOne").hidden = true; $("gwListWrap").hidden = false; loadList();
    }
    // light: yalnız çekiliş belgesi (1 okuma); katılımım ve kişi sayısı önceki değerinde kalır
    function fetchOne(id, light) {
        var u = light ? null : me();
        return Promise.all([
            fetch(ROOT + "/giveaways/" + id + "?key=" + encodeURIComponent(cfg.apiKey)).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) { cacheSet("g:" + id, d); return d; }, function () { return cacheGet("g:" + id) || backup().then(function (b) { return b && (b.documents || []).filter(function (x) { return x.name.split("/").pop() === id; })[0] || null; }); }),
            // kendi katılımım: herkese açık belge, oturum beklenmeden okunur
            u ? fetch(ROOT + "/giveaways/" + id + "/e/" + u.uid + "?key=" + encodeURIComponent(cfg.apiKey)).then(function (r) { return r.ok ? r.json() : r.status === 404 ? null : (localJoined(id) ? { fields: {} } : null); }, function () { return localJoined(id) ? { fields: {} } : null; }) : Promise.resolve(null),
            light ? Promise.resolve(null) : countEntries(id)
        ]).then(function (res) {
            if (light) res[1] = undefined;
            if (!res[0]) { if (!S.g || S.g.id !== id) S.g = null; return; }
            var prev = S.g; S.g = dec(res[0]); S.joined = !!res[1] || (prev && prev.id === S.g.id && S.joined && res[1] === undefined); S.myBonus = res[1] ? (function (e) { return (e.b ? 1 : 0) + (e.b2 ? 1 : 0); })(dec(res[1])) : 0; if (res[2] != null) S.count = res[2];
            if (S.joined) remember(S.g);
            if (prev && prev.id === S.g.id && S.g.w && S.g.w !== prev.w && !S.g.man && (S.g.st === "drawn" || (S.g.st === "claimed" && (isM(S.g.w) || S.g.cAt === S.g.wAt)))) {
                if (me() && me().uid === S.g.w) S.winShown = 1; // onay penceresini animasyon sonunda aç
                reveal(S.g);
            } else if ((!prev || prev.id !== S.g.id) && missed(S.g)) {
                if (me() && me().uid === S.g.w) S.winShown = 1;
                reveal(S.g, true);
            } else if (EMBED && !S.embedDone) embedClose();
            S.embedDone = 1;
        }).catch(function () {});
    }
    function countEntries(id) {
        var body = { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: "e" }] }, aggregations: [{ alias: "n", count: {} }] } };
        return fetch(ROOT + "/giveaways/" + id + ":runAggregationQuery?key=" + encodeURIComponent(cfg.apiKey), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.ok ? r.json() : []; }).then(function (a) {
            var x = a && a[0] && a[0].result && a[0].result.aggregateFields && a[0].result.aggregateFields.n;
            if (x) { cacheSet("n:" + id, +x.integerValue); return +x.integerValue; }
            throw 0;
        }).catch(function () {
            // kota doluyken: bilinen son sayı (bu cihazdaki kayıt ya da sitedeki yedek); bu cihazda katıldıysan en az o kadar
            var c = cacheGet("n:" + id);
            return backup().then(function (b) { var n = Math.max(c || 0, (b && b._n && b._n[id]) || 0); return n ? n + (localJoined(id) && c == null ? 1 : 0) : null; });
        });
    }
    // yönetici inceleme sonuçları: { uid: "ok" | "no" }
    function listRev(id, strict) {
        var out = {};
        function page(tok) {
            return req("/giveaways/" + id + "/rev?pageSize=300" + (tok ? "&pageToken=" + encodeURIComponent(tok) : "")).then(function (r) { if (!r.ok && strict) throw new Error(r.status); return r.ok ? r.json() : {}; }).then(function (d) {
                (d.documents || []).forEach(function (x) { var o = dec(x); out[o.id] = { v: o.v || "", b: o.b || "", b2: o.b2 || "", ts: o.ts || 0 }; });
                return d.nextPageToken ? page(d.nextPageToken) : out;
            });
        }
        return page().catch(function (e) { if (strict) throw e; return out; });
    }
    // Kalıcı çekiliş banı: gwban/{uid} = { name, why, by, ts, d (cihaz kimliği), f (cihaz özeti) }
    // Kurallar banlı hesabın hiçbir çekilişe katılmasına izin vermez; cihaz bilgisi aynı cihazdan açılan yeni hesapları işaretlemek için saklanır.
    function listBans() {
        var out = {};
        if (!S.mgr) return Promise.resolve(out);
        function page(tok) {
            return req("/gwban?pageSize=300" + (tok ? "&pageToken=" + encodeURIComponent(tok) : "")).then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) {
                (d.documents || []).forEach(function (x) { var o = dec(x); out[o.id] = o; });
                return d.nextPageToken ? page(d.nextPageToken) : out;
            });
        }
        return page().then(function (o) { S.bans = o; return o; }).catch(function () { return S.bans || out; });
    }
    function banOf(x) {
        var B = S.bans || {}; if (B[x.uid]) return { self: 1, b: B[x.uid] };
        var hit = null;
        Object.keys(B).forEach(function (k) {
            var b = B[k]; if (hit) return;
            var dv = String(b.d || "");
            if (dv && devOf(x) && dv === devOf(x)) hit = { dev: 1, b: b };
            else if (b.f && fpOf(x) && /güçlü/.test(fpMatch({ d: "." + b.f }, x))) hit = { fp: 1, b: b };
        });
        return hit;
    }
    function banUser(x) {
        if (!S.mgr || !x || isM(x.uid)) return;
        window.RADialog.prompt((x.name || "Bu kişi") + " tüm çekilişlerden kalıcı olarak banlansın mı?\n\nBanlı kişi yeni çekilişlere katılamaz ve bu çekilişten çıkarılır.\nİstersen nedenini yaz (isteğe bağlı):", "", { ok: "Banla", danger: true, placeholder: "Neden (isteğe bağlı)" }).then(function (why) { if (why === null) return;
        var o = { name: String(x.name || "Cuber").slice(0, 40), why: String(why).slice(0, 200), by: (me() || {}).uid || "", d: devOf(x).slice(0, 40), f: fpOf(x).slice(0, 40) };
        req("/gwban/" + x.uid, { method: "PATCH", body: JSON.stringify({ fields: Object.assign(enc(o), { ts: { timestampValue: new Date().toISOString() } }) }) }).then(function (r) {
            if (!r.ok) throw 0;
            S.bans = S.bans || {}; S.bans[x.uid] = Object.assign({ id: x.uid, ts: Date.now() }, o);
            removeMany([x.uid]); msg("⛔ " + o.name + " kalıcı olarak banlandı.");
        }).catch(function () { window.RADialog.alert("Banlanamadı."); }); });
    }
    function unban(uid) {
        return req("/gwban/" + uid, { method: "DELETE" }).then(function (r) { if (!r.ok) throw 0; if (S.bans) delete S.bans[uid]; });
    }
    function bansBox() {
        var B = S.bans || {}, ks = Object.keys(B).sort(function (a, b) { return (B[b].ts || 0) - (B[a].ts || 0); });
        askBox("⛔ Kalıcı banlılar",
            '<p class="gw-note">Bu kişiler hiçbir çekilişe katılamaz. Aynı cihazdan açılan yeni hesaplar katılımcı listesinde ⛔ ile işaretlenir.</p>' +
            (ks.length ? '<div class="gw-bans">' + ks.map(function (k) { var b = B[k]; return '<div class="gw-ban" data-bn="' + esc(k) + '"><div><a href="/icerikler/profil?u=' + encodeURIComponent(k) + '" target="_blank" rel="noopener"><b>' + esc(b.name || "Cuber") + '</b></a><small>' + esc(b.ts ? dtS(b.ts) : "") + (b.why ? ' · ' + esc(b.why) : '') + '</small></div><button type="button" class="btn sm" data-unban="' + esc(k) + '">Banı kaldır</button></div>'; }).join("") + '</div>' : '<p class="gw-note">Banlı kimse yok.</p>'),
            "Kapat");
        var m = $("gwModal"); if (!m) return;
        if ($("gwAskNo")) $("gwAskNo").hidden = true;
        Array.prototype.forEach.call(m.querySelectorAll("[data-unban]"), function (b) {
            b.onclick = function () {
                var k = b.getAttribute("data-unban"); window.RADialog.confirm(((B[k] || {}).name || "Bu kişi") + " için ban kaldırılsın mı?", { ok: "Banı kaldır" }).then(function (y) { if (!y) return;
                b.disabled = true; unban(k).then(function () { var r = b.closest(".gw-ban"); if (r) r.remove(); paintCheck(); }, function () { b.disabled = false; window.RADialog.alert("Kaldırılamadı."); }); });
            };
        });
    }
    function changedAfter(uid) { var r = (S.rev || {})[uid], c = (S.chk || {})[uid]; return !!(r && c && c.pts && r.ts && c.pts > r.ts + 1000); }
    function revOf(uid) { return changedAfter(uid) ? "" : ((S.rev || {})[uid] || {}).v || ""; }
    function revB(uid, k) { return changedAfter(uid) ? "" : ((S.rev || {})[uid] || {})[k || "b"] || ""; }
    // WhatsApp bonusu: her topluluk ayrı görsel + ayrı onay. Bir topluluk 2×, iki topluluk 3×.
    // b = 1. topluluk görseli (img3), b2 = 2. topluluk görseli (img4); onaylar rev.b / rev.b2
    var BK = ["b", "b2"];
    function waN(g) { return g && g.wa ? waList(g).length : 0; }
    function hasBk(x, i) { return !!(x[BK[i]] && i < waN(S.g)); }
    function bonusCnt(x, rv) { var r = (rv || S.rev || {})[x.uid] || {}; return [0, 1].filter(function (i) { return hasBk(x, i) && r[BK[i]] === "ok"; }).length; }
    // çarktaki ağırlık: 1 + onaylı bonus sayısı (+ site sahibinin verdiği ×2), en çok 3
    function weightOf(x, rv) { return 1 + Math.min(2, bonusCnt(x, rv) + (x.x2 ? 1 : 0)); }
    function bonusOk(x, rv) { return weightOf(x, rv) > 1; }
    // yüklenen (henüz incelenmemiş olabilir) bonus görsel sayısı
    function bonusUp(x) { return [0, 1].filter(function (i) { return hasBk(x, i); }).length; }
    // herkese açık katılımcı listesi inceleme kararlarını okuyamaz: onaylı bonus sayısı katılımcı kaydına (bw) yazılır.
    // Böylece ×2 / ×3 yalnız yönetici WhatsApp görselini onaylayınca görünür.
    function syncBw(uid) {
        var g = S.g, x = (S.entries || []).filter(function (y) { return y.uid === uid; })[0]; if (!g || !x || x.m || !S.mgr) return;
        var n = bonusCnt(x); if ((+x.bw || 0) === n) return;
        x.bw = n; patch("/giveaways/" + g.id + "/e/" + uid, { bw: n }, "&currentDocument.exists=true").catch(function () {});
    }
    function setRev(uid, v) {
        return setRevF(uid, "v", v);
    }
    // onay/ret kaldırılır: kişi yeniden "bekliyor" olur
    function clearRev(uid) {
        S.rev = S.rev || {}; var old = S.rev[uid]; delete S.rev[uid];
        return req("/giveaways/" + S.g.id + "/rev/" + uid, { method: "DELETE" }).then(function (r) { if (!r.ok) throw 0; syncBw(uid); }).catch(function () { S.rev[uid] = old; window.RADialog.alert("Geri alınamadı."); paintCheck(); });
    }
    function setRevF(uid, k, v) {
        // görseller incelemeden sonra değiştiyse eski kararın diğer yarısı da silinir (yeniden incelensin)
        var stale = changedAfter(uid), others = ["v", "b", "b2"].filter(function (x) { return x !== k; });
        S.rev = S.rev || {}; var old = S.rev[uid]; S.rev[uid] = Object.assign({}, old || {}); S.rev[uid][k] = v; S.rev[uid].ts = Date.now(); if (stale) others.forEach(function (x) { delete S.rev[uid][x]; });
        var o = { ts: Date.now() }; o[k] = v;
        var pr = req("/giveaways/" + S.g.id + "/rev/" + uid + "?" + mask(o) + (stale ? others.map(function (x) { return "&updateMask.fieldPaths=" + x; }).join("") : ""), { method: "PATCH", body: JSON.stringify({ fields: enc(o) }) }).then(function (r) { if (!r.ok) throw 0; }).catch(function () { S.rev[uid] = old; window.RADialog.alert("Kaydedilemedi, tekrar dene."); paintCheck(); });
        pr.then(function () { syncBw(uid); }); return pr;
    }
    function listEntries(id) {
        var out = [];
        function page(tok) {
            return fetch(ROOT + "/giveaways/" + id + "/e?pageSize=300&key=" + encodeURIComponent(cfg.apiKey) + (tok ? "&pageToken=" + encodeURIComponent(tok) : "")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
                (d.documents || []).forEach(function (x) { var o = dec(x); out.push({ uid: o.id, name: o.name || "Cuber", d: o.d || "", ts: o.ts || 0, b: !!o.b, b2: !!o.b2, m: !!o.m, x2: !!o.x2, oc: !!o.oc, bw: +o.bw || 0 }); });
                return d.nextPageToken && out.length < 20000 ? page(d.nextPageToken) : out;
            });
        }
        return page();
    }
    // cihaz kimliği: aynı cihazdan birden çok hesapla katılımı yöneticiye göstermek için (kişisel bilgi değil, rastgele)
    // Biçim: "<rastgele kimlik>.<cihaz özeti>". Rastgele kimlik tarayıcı verisi silinince / uygulama ile Chrome
    // arasında değişir; cihaz özeti (ekran, saat dilimi, işlemci, model) değişmez ama aynı model iki farklı
    // telefonda da aynı çıkabilir → yalnız "muhtemelen aynı kişi" uyarısı olarak kullanılır, kendiliğinden çıkarmaz.
    // Sürüm 2 (16 karakter): "2" + donanım(5) + ekran kartı(5) + çizim izi(5).
    //   donanım: ekran, ölçek, saat dilimi, işlemci, bellek, dokunmatik, model, platform, renk derinliği
    //   ekran kartı: WebGL üretici/model ve sınırları (aynı bilgisayarda Chrome/Edge/uygulama arasında çoğunlukla aynı)
    //   çizim izi: tuvale çizilen yazı/şeklin piksel özeti (ekran kartı + sürücü + yazı tipine göre değişir)
    // Üçü birden aynıysa güçlü işaret; biri aynıysa sayılmaz. Bilinmeyen parça "00000".
    function h5(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ("00000" + (h >>> 0).toString(36)).slice(-5); }
    function fpGpu() {
        try {
            var c = document.createElement("canvas"), gl = c.getContext("webgl") || c.getContext("experimental-webgl"); if (!gl) return "";
            var x = gl.getExtension("WEBGL_debug_renderer_info"), v = x ? gl.getParameter(x.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), r = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
            return [v, r, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS), (gl.getSupportedExtensions() || []).length].join("|");
        } catch (e) { return ""; }
    }
    function fpCanvas() {
        try {
            var c = document.createElement("canvas"); c.width = 240; c.height = 60; var x = c.getContext("2d"); if (!x) return "";
            x.textBaseline = "alphabetic"; x.fillStyle = "#f60"; x.fillRect(100, 1, 62, 20);
            x.fillStyle = "#069"; x.font = "15px Arial"; x.fillText("Rubik Academy çğıöşü 🧩", 2, 15);
            x.fillStyle = "rgba(102,204,0,0.7)"; x.font = "17px Georgia"; x.fillText("R U R' U' 3x3", 4, 45);
            x.globalCompositeOperation = "multiply"; x.fillStyle = "rgb(255,0,255)"; x.beginPath(); x.arc(50, 30, 25, 0, Math.PI * 2); x.fill();
            return c.toDataURL();
        } catch (e) { return ""; }
    }
    function devFp() {
        try {
            var sc = window.screen || {}, a = [sc.width || 0, sc.height || 0].sort(function (p, q) { return p - q; }), ua = navigator.userAgent || "";
            var mm = /Android [\d.]+; ([^;)]+)[;)]/.exec(ua), model = mm && mm[1] !== "K" ? mm[1].trim() : /iPhone|iPad/.exec(ua) ? /iPhone|iPad/.exec(ua)[0] : "";
            var hw = [a[0], a[1], Math.round((window.devicePixelRatio || 1) * 100), (Intl.DateTimeFormat().resolvedOptions().timeZone || ""), navigator.hardwareConcurrency || 0, navigator.deviceMemory || 0, navigator.maxTouchPoints || 0, model, navigator.platform || "", sc.colorDepth || 0].join("|");
            var gp = fpGpu(), cv = fpCanvas();
            return "2" + h5(hw) + (gp ? h5(gp) : "00000") + (cv ? h5(cv) : "00000");
        } catch (e) { return ""; }
    }
    // cihaz özetinin parçaları: v2 → { hw, gpu, cv }, eski → { old }
    function fpParts(fp) { fp = String(fp || ""); return fp.length === 16 && fp.charAt(0) === "2" ? { hw: fp.substr(1, 5), gpu: fp.substr(6, 5), cv: fp.substr(11, 5) } : fp ? { old: fp } : {}; }
    // iki katılımcının cihaz özeti benzerliği: "" | açıklama
    function fpMatch(a, b) {
        var p = fpParts(fpOf(a)), q = fpParts(fpOf(b)), ok = function (k) { return p[k] && p[k] !== "00000" && p[k] === q[k]; };
        if (p.old || q.old) return p.old && p.old === q.old ? "aynı cihaz özellikleri (eski ölçüm, zayıf)" : "";
        if (ok("hw") && ok("gpu") && ok("cv")) return "aynı cihaz izi: donanım, ekran kartı ve çizim aynı (güçlü)";
        if (ok("hw") && ok("gpu")) return "aynı donanım ve ekran kartı, farklı tarayıcı olabilir (orta)";
        if (ok("gpu") && ok("cv")) return "aynı ekran kartı ve çizim izi, ekran ayarı farklı (orta)";
        return "";
    }
    function devId() {
        var d = "";
        try { d = localStorage.getItem("ra-dev"); if (!d || !/^[a-z0-9]{16}$/.test(d)) { var c = "abcdefghijklmnopqrstuvwxyz0123456789"; d = ""; for (var i = 0; i < 16; i++) d += c[rnd(c.length)]; localStorage.setItem("ra-dev", d); } } catch (e) { d = ""; }
        var f = devFp(); return f ? d + "." + f : d;
    }
    function gapTxt(ms) { var m = Math.round(ms / 60000); return m < 60 ? Math.max(1, m) + " dk" : m < 1440 ? Math.round(m / 60) + " sa" : Math.round(m / 1440) + " gün"; }
    function devOf(x) { return String(x.d || "").split(".")[0]; }
    function fpOf(x) { return String(x.d || "").split(".")[1] || ""; }
    function normName(n) { return String(n || "").toLocaleLowerCase("tr").replace(/[^a-zçğıöşü0-9 ]+/g, " ").trim().split(/\s+/).filter(Boolean); }
    // "Özgür" ↔ "Özgür Ayan": birinin kelimeleri diğerinin başı
    function similarName(a, b) {
        var p = normName(a), q = normName(b); if (!p.length || !q.length) return false;
        if (p.length > q.length) { var t = p; p = q; q = t; }
        if (p[0].length < 3) return false;
        for (var i = 0; i < p.length; i++) if (p[i] !== q[i]) return false;
        return true;
    }
    // Aynı cihaz kimliği olmayan ama muhtemelen aynı kişi olan gruplar: aynı cihaz özeti ya da 2 gün içinde benzer isimle katılım
    function maybeSame(l) {
        // aynı cihaz kimliğinden yalnız ilk katılan karşılaştırılır (diğerleri zaten kesin listede çıkarılır)
        var first = {}; l.slice().sort(function (p, q) { return (p.ts || 0) - (q.ts || 0); }).forEach(function (x) { var k = devOf(x); if (!x.m && (!k || !first[k])) first[k || x.uid] = x; });
        var xs = Object.keys(first).map(function (k) { return first[k]; }), par = {}, why = {};
        var find = function (u) { while (par[u] && par[u] !== u) u = par[u]; return u; };
        xs.forEach(function (x) { par[x.uid] = x.uid; });
        for (var i = 0; i < xs.length; i++) for (var j = i + 1; j < xs.length; j++) {
            var a = xs[i], b = xs[j]; if (devOf(a) && devOf(a) === devOf(b)) continue;
            var r = "";
            r = fpMatch(a, b);
            if (!r && similarName(a.name, b.name) && Math.abs((a.ts || 0) - (b.ts || 0)) < 2 * 86400000) r = "benzer isim, " + gapTxt(Math.abs((a.ts || 0) - (b.ts || 0))) + " arayla";
            if (!r) continue;
            par[find(b.uid)] = find(a.uid); why[a.uid] = why[a.uid] || r; why[b.uid] = why[b.uid] || r;
        }
        var g = {}; xs.forEach(function (x) { if (why[x.uid]) (g[find(x.uid)] = g[find(x.uid)] || []).push(x); });
        return Object.keys(g).map(function (k) { return g[k].sort(function (p, q) { return (p.ts || 0) - (q.ts || 0); }); }).filter(function (a) { return a.length > 1; }).map(function (a) { a.why = why; return a; });
    }
    // "farklı kişiler" diye işaretlenen gruplar bu cihazda bir daha gösterilmez
    function grpKey(a) { return a.map(function (y) { return y.uid; }).sort().join(","); }
    function notDup(gid) { try { return JSON.parse(localStorage.getItem("ra-gw-nd:" + gid) || "{}") || {}; } catch (e) { return {}; } }
    function setNotDup(gid, k) { var o = notDup(gid); o[k] = 1; try { localStorage.setItem("ra-gw-nd:" + gid, JSON.stringify(o)); } catch (e) {} }
    // gizli hesap bilgisi (e-posta, giriş türü, cihaz): yalnız site sahibi okuyabilir
    function provName(p) { return p === "google.com" ? "Google" : p === "password" ? "E-posta/şifre" : p === "apple.com" ? "Apple" : (p || ""); }
    function loadMeta(uids) {
        S.meta = S.meta || {};
        var need = uids.filter(function (u) { return !isM(u) && !S.meta[u]; });
        if (!need.length || !isOwner()) return Promise.resolve(S.meta);
        return batchGet(need.map(function (u) { return "/users/" + u + "/meta/self"; })).then(function (d) {
            need.forEach(function (u) { var x = d["/users/" + u + "/meta/self"]; S.meta[u] = x ? dec(x) : { none: 1 }; });
            return S.meta;
        }, function () { return S.meta; });
    }
    // tarih satırları: çekilişe katılım (sunucu saati), gerçek hesap açılışı ve son giriş (Firebase), siteyi son açış.
    // Eski "Hesap" tarihi aslında profil kaydının ilk yazıldığı an; gerçek tarih yoksa böyle etiketlenir.
    function dtY(ms) { try { var d = new Date(ms), o = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }; if (d.getFullYear() !== new Date().getFullYear()) o.year = "numeric"; return d.toLocaleString("tr-TR", o); } catch (e) { return ""; } }
    function createdOf(uid) { return +(((S.meta || {})[uid] || {}).created) || 0; }
    function dateHtml(uid) {
        var y = (S.entries || []).filter(function (x) { return x.uid === uid; })[0] || {}, c = (S.chk || {})[uid] || {}, u = c.u || {}, m = (S.meta || {})[uid] || {}, o = [];
        if (y.ts) o.push('<span>🕒 Çekilişe katıldı: ' + esc(dtY(y.ts)) + '</span>');
        var cr = +m.created || 0;
        if (cr) o.push('<span>🆕 Hesap açıldı: ' + esc(dtY(cr)) + (y.ts && y.ts >= cr ? ' · katılmadan ' + age(y.ts - cr) + ' önce' : '') + '</span>');
        else if (u.joined) o.push('<span>📝 Profil kaydı: ' + esc(dtY(u.joined)) + ' · gerçek hesap tarihi kişi yeniden giriş yapınca görünür</span>');
        if (+m.lastIn) o.push('<span>🔐 Son giriş: ' + esc(dtY(+m.lastIn)) + '</span>');
        if (u.seen) o.push('<span>👁 Siteyi son açtı: ' + esc(dtY(u.seen)) + '</span>');
        return o.join("");
    }
    function metaHtml(uid) {
        if (isM(uid)) return '<span>✋ Hesapsız (elle eklendi)</span>';
        if (!isOwner()) return '<span>🔒 E-posta ve cihaz yalnız site sahibine görünür</span>';
        var m = (S.meta || {})[uid];
        if (!m) return '<span>⏳ Hesap bilgisi yükleniyor…</span>';
        if (m.none) return '<span>❓ Hesap bilgisi yok</span>';
        var o = [];
        if (m.email) o.push('<span class="gw-dpmail" data-same="m:' + esc(String(m.email).toLowerCase()) + '">✉️ ' + esc(m.email) + '</span>');
        if (m.provider) o.push('<span>🔑 ' + esc(provName(m.provider)) + '</span>');
        if (m.dev) o.push('<span data-same="v:' + esc(m.dev) + '">💻 ' + esc(m.dev) + '</span>');
        return o.join("") || '<span>❓ Hesap bilgisi yok</span>';
    }
    // aynı gruptaki kişilerde ortak çıkan değerleri (cihaz, e-posta vb.) turuncu göster
    function markSame(root) {
        Array.prototype.forEach.call(root.querySelectorAll(".gw-dup"), function (grp) {
            var c = {}, els = grp.querySelectorAll("[data-same]");
            Array.prototype.forEach.call(els, function (e) { var k = e.getAttribute("data-same"); c[k] = (c[k] || 0) + 1; });
            Array.prototype.forEach.call(els, function (e) { e.classList.toggle("same", c[e.getAttribute("data-same")] > 1); });
            // kapalı "Bilgileri göster" satırında kaç bilginin ortak çıktığı görünsün
            Array.prototype.forEach.call(grp.querySelectorAll(".gw-dp"), function (card) { var n = card.querySelectorAll("[data-same].same").length, b = card.querySelector(".gw-dpc"); if (b) { b.textContent = n ? n + " ortak bilgi" : ""; b.classList.toggle("on", n > 0); } });
        });
    }
    // 📱 Aynı kişi kontrolü: her kişinin bilgileri, onay / ret ve çıkarma seçimi tek pencerede
    function dupBox(g, dupG, maybe, twOnly) {
        var pick = {};
        var stOf = function (u) { var v = revOf(u); return v === "ok" ? '<span class="gw-dpst ok">✅ Onaylı</span>' : v === "no" ? '<span class="gw-dpst no">❌ Uygun değil</span>' : '<span class="gw-dpst">⏳ Bekliyor</span>'; };
        var card = function (y, tag, out, why) {
            var c = (S.chk || {})[y.uid] || {}, u = c.u || {}, st = c.st || {}, it = [];
            if (out) pick[y.uid] = 1;
            it.push('<span class="gw-dpm" data-dt="' + esc(y.uid) + '">' + dateHtml(y.uid) + '</span>');
            var act = (+st.solves || 0), kn = (+st.known || 0);
            if (c.u) it.push('<span>📊 ' + act + ' çözüm · ' + kn + ' algoritma</span>');
            if (devOf(y)) it.push('<span data-same="d:' + esc(devOf(y)) + '">📱 Cihaz kimliği ' + esc(devOf(y).slice(0, 6)) + '</span>');
            var fq = fpParts(fpOf(y));
            if (fq.old) it.push('<span data-same="f:' + esc(fq.old) + '">🧬 Cihaz özeti (eski ölçüm) ' + esc(fq.old) + '</span>');
            [["hw", "🖥️ Donanım"], ["gpu", "🎮 Ekran kartı"], ["cv", "🎨 Çizim izi"]].forEach(function (k) { if (fq[k[0]]) it.push(fq[k[0]] === "00000" ? '<span>' + k[1] + ': ölçülemedi</span>' : '<span data-same="' + k[0] + ':' + esc(fq[k[0]]) + '">' + k[1] + ': ' + esc(fq[k[0]]) + '</span>'); });
            return '<div class="gw-dp' + (out ? ' x' : '') + '" data-dp="' + esc(y.uid) + '">' +
                '<div class="gw-dph"><span class="gw-tag ' + (out ? 'out' : 'keep') + '">' + tag + '</span><a' + (isM(y.uid) ? '' : ' href="/icerikler/profil?u=' + encodeURIComponent(y.uid) + '" target="_blank" rel="noopener"') + '>' + esc(y.name || "Cuber") + '</a></div>' +
                (why ? '<div class="gw-dpwhy">🧩 ' + esc(why) + '</div>' : '') +
                '<details class="gw-dpd"><summary>ℹ️ Bilgileri göster <b class="gw-dpc"></b></summary><div class="gw-dpi">' + it.join("") + '<span class="gw-dpm" data-mt="' + esc(y.uid) + '">' + metaHtml(y.uid) + '</span></div></details>' +
                '<div class="gw-dpa">' + (y.m ? stOf(y.uid) : '<div class="gw-dprv"><button type="button" class="ok' + (revOf(y.uid) === "ok" ? " on" : "") + '" data-dv="ok" data-u="' + esc(y.uid) + '">✓ Onayla</button><button type="button" class="no' + (revOf(y.uid) === "no" ? " on" : "") + '" data-dv="no" data-u="' + esc(y.uid) + '">✗ Uygun değil</button></div>') +
                '<label class="gw-dpo"><input type="checkbox" data-mb="' + esc(y.uid) + '"' + (out ? ' checked' : '') + '> Çıkar</label></div></div>';
        };
        var all = [];
        dupG.forEach(function (a) { all = all.concat(a); }); maybe.forEach(function (a) { all = all.concat(a); });
        // 🖼️ aynı görsel grupları: görseller yan yana, altında kişiler (önce kaydeden en üstte)
        var on = {}; (S.entries || []).forEach(function (y) { on[y.uid] = y; });
        var pts = function (u) { return +(((S.chk || {})[u] || {}).pts) || 0; };
        var tgs = !twOnly ? [] : (S.twinG || []).map(function (grp) {
            var its = grp.filter(function (it) { return on[it.uid]; }), us = [];
            its.forEach(function (it) { if (us.indexOf(it.uid) < 0) us.push(it.uid); });
            us.sort(function (a, b) { return pts(a) - pts(b); });
            var ex = us.some(function (u) { return (S.twin[u] || []).some(function (t) { return t.ex && us.indexOf(t.o) >= 0; }); });
            return { its: its, us: us, ex: ex };
        }).filter(function (t) { return t.its.length > 1; });
        tgs.forEach(function (t) { t.us.forEach(function (u) { if (all.indexOf(on[u]) < 0) all.push(on[u]); }); });
        var twWhy = function (t, u) { return (t.ex ? "Dosya birebir aynı" : "Aynı ekran görüntüsü (yeniden kaydedilmiş kopya)") + (pts(u) ? " · görsel kaydı " + dtY(pts(u)) : ""); };
        var okTxt = function () { var n = Object.keys(pick).length; return n ? "🗑 " + n + " hesabı çıkar" : "Çıkarılacak hesap seçilmedi"; };
        var p = askBox(twOnly ? "🖼️ Aynı görsel kontrolü" : "📱 Aynı kişi kontrolü",
            (twOnly ? '<p class="gw-note">Bu kişilerin yüklediği görsel <b>birebir aynı</b> (aynı ekran görüntüsü; saat, pil, bildirimler, profil resmi dahil her şey aynı). Aynı kanala abone olan farklı kişilerin ekranları benzer olsa da saat gibi küçük farklar olduğundan burada çıkmaz. ' +
                'Görselleri büyütüp kontrol et; uygun değilse <b>✗ Uygun değil</b> ya da <b>Çıkar</b>. Kimse kendiliğinden çıkarılmaz.</p>' +
                (tgs.length ? '<div class="gw-dups">' + tgs.map(function (t) {
                    return '<div class="gw-dup tw"><div class="gw-twims">' + t.its.map(function (it) { return '<figure><img src="' + it.src + '" alt="" loading="lazy" title="Büyütmek için dokun"><figcaption><b>' + esc(on[it.uid].name || "Cuber") + '</b>' + esc(twSlot(g, it.s)) + '</figcaption></figure>'; }).join("") + '</div>' +
                        t.us.map(function (u, k) { return card(on[u], t.us.length < 2 ? "Aynı görsel iki yerde" : k ? "Sonra kaydeden" : "Önce kaydeden", false, twWhy(t, u)); }).join("") + '</div>';
                }).join("") + '</div>' : '<p class="gw-note">Aynı görsel bulunmadı ✓</p>') : '') +
            (twOnly ? '' : '<p class="gw-note">Her kişinin bilgilerine bak; uygunsa <b>✓ Onayla</b>, aynı kişiyse <b>Çıkar</b>\'ı işaretle. Gruptaki kişilerde <span class="gw-samek">ortak çıkan</span> bilgiler turuncu görünür.</p>') +
            (dupG.length ? '<div class="gw-dups"><h5>📱 Kesin: aynı cihazdan katılmış</h5><p class="gw-note" style="margin:0">Her cihazdan ilk katılan kalır, diğerleri çıkarılmak üzere işaretli. İstersen değiştir.</p>' +
                dupG.map(function (a) { return '<div class="gw-dup">' + card(a[0], "✓ İlk katılan", false) + a.slice(1).map(function (y) { return card(y, "✕ Aynı cihaz", true); }).join("") + '</div>'; }).join("") + '</div>' : '') +
            (maybe.length ? '<div class="gw-dups"><h5>🧩 Kontrol et (kesin değil)</h5><p class="gw-note" style="margin:0">Farklı tarayıcıdan, uygulamadan ya da verileri silip yeniden katılmış olabilir.</p>' +
                maybe.map(function (a, i) { return '<div class="gw-dup maybe" data-grp="' + i + '">' + card(a[0], "İlk katılan", false, a.why[a[0].uid]) + a.slice(1).map(function (y) { return card(y, "Sonra katılan", false, a.why[y.uid]); }).join("") +
                    '<button type="button" class="btn sm gw-ndb" data-nd="' + i + '">👥 Farklı kişiler, hepsini onayla</button></div>'; }).join("") + '</div>' : ''),
            okTxt(), true);
        var m = $("gwModal"), okB = $("gwAskOk"); if (!m || !okB) return;
        m.querySelector(".gw-mbox").classList.add("gw-dupbox");
        if ($("gwAskNo")) $("gwAskNo").textContent = "Kapat";
        var sync = function () { okB.textContent = okTxt(); okB.disabled = !Object.keys(pick).length; };
        var paintRv = function (u) { Array.prototype.forEach.call(m.querySelectorAll('[data-dv][data-u="' + u + '"]'), function (b) { b.classList.toggle("on", revOf(u) === b.getAttribute("data-dv")); }); };
        sync(); markSame(m);
        Array.prototype.forEach.call(m.querySelectorAll(".gw-twims img"), function (im) { im.onclick = function () { im.closest(".gw-twims").classList.toggle("zoom"); }; });
        Array.prototype.forEach.call(m.querySelectorAll("[data-mb]"), function (cb) {
            cb.onchange = function () { var u = cb.getAttribute("data-mb"); if (cb.checked) pick[u] = 1; else delete pick[u]; Array.prototype.forEach.call(m.querySelectorAll('[data-mb="' + u + '"]'), function (o) { o.checked = cb.checked; var c = o.closest(".gw-dp"); if (c) c.classList.toggle("x", cb.checked); }); sync(); };
        });
        Array.prototype.forEach.call(m.querySelectorAll("[data-dv]"), function (b) {
            b.onclick = function () {
                var u = b.getAttribute("data-u"), v = b.getAttribute("data-dv");
                if (revOf(u) === v) clearRev(u); else setRev(u, v);
                // onaylanan kişi çıkarılmaz
                if (v === "ok" && revOf(u) === "ok") { var cb = m.querySelector('[data-mb="' + u + '"]'); if (cb && cb.checked) { cb.checked = false; cb.onchange(); } }
                paintRv(u); paintCheck();
            };
        });
        Array.prototype.forEach.call(m.querySelectorAll("[data-nd]"), function (b) {
            b.onclick = function () {
                var a = maybe[+b.getAttribute("data-nd")]; if (!a) return;
                a.forEach(function (y) { var cb = m.querySelector('[data-mb="' + y.uid + '"]'); if (cb && cb.checked) { cb.checked = false; cb.onchange(); } if (!y.m && revOf(y.uid) !== "ok") setRev(y.uid, "ok"); paintRv(y.uid); });
                setNotDup(g.id, grpKey(a));
                var grp = b.closest(".gw-dup"); if (grp) { grp.classList.add("done"); b.disabled = true; b.textContent = "✓ Farklı kişiler olarak işaretlendi"; }
                paintCheck();
            };
        });
        loadMeta(all.map(function (y) { return y.uid; })).then(function () {
            if (!m.classList.contains("open")) return;
            Array.prototype.forEach.call(m.querySelectorAll("[data-mt]"), function (e) { e.innerHTML = metaHtml(e.getAttribute("data-mt")); });
            Array.prototype.forEach.call(m.querySelectorAll("[data-dt]"), function (e) { e.innerHTML = dateHtml(e.getAttribute("data-dt")); });
            markSame(m);
        });
        p.then(function (ok) { var u = Object.keys(pick); if (ok && u.length) removeMany(u); });
    }
    function remember(g) { try { var j = JSON.parse(localStorage.getItem("ra-gw-joined") || "{}") || {}; j[g.id] = g.drawAt; localStorage.setItem("ra-gw-joined", JSON.stringify(j)); } catch (e) {} }
    function localJoined(id) { try { return !!(JSON.parse(localStorage.getItem("ra-gw-joined") || "{}") || {})[id]; } catch (e) { return false; } }
    function forget(g) { try { var j = JSON.parse(localStorage.getItem("ra-gw-joined") || "{}") || {}; delete j[g.id]; localStorage.setItem("ra-gw-joined", JSON.stringify(j)); } catch (e) {} }

    function dtS(ms) { try { return new Date(ms).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }
    function winsHtml(g) {
        var p = phase(g), past = skipNames(g), mg = S.mgr;
        var tools = function (i) { return mg ? '<div class="gw-wact"><button type="button" data-wch="' + i + '" title="Başka biriyle değiştir">✏️<span>Değiştir</span></button><button type="button" data-wdel="' + i + '" title="Kazananlardan çıkar">🗑<span>Kaldır</span></button></div>' : ''; };
        var pw = prevW(g).map(function (x, i) { return '<div class="gw-winr ok"><span class="gw-wava">' + esc(initials(x.name)) + '</span><div><b>' + (nwOf(g) > 1 ? (i + 1) + '. ' : '') + esc(x.name) + '</b><small>✅ Ödülü onayladı</small></div>' + tools(i) + '</div>'; }).join("");
        var win = g.w && (p === "drawn" || p === "claimed" || p === "expired") ? '<div class="gw-winr' + (p === "claimed" ? " ok" : "") + '"><span class="gw-wava">' + esc(initials(g.wName)) + '</span><div><b>' + (nwOf(g) > 1 ? wIdx(g) + '. ' : '') + esc(g.wName) + '</b><small>' +
            (p === "claimed" ? "✅ Ödülü onayladı" : p === "drawn" ? "⏳ Onay bekleniyor (<span data-left=\"" + g.claimBy + "\">" + left(g.claimBy - Date.now()) + "</span>)" : "⌛ Onay süresi doldu") + '</small></div>' + tools(prevW(g).length) + '</div>' : '';
        if (!win && p !== "empty") return '<div class="gw-winfo">ℹ️ Bu çekiliş henüz sonuçlanmadı. Çekiliş yapılınca ' + (nwOf(g) > 1 ? nwOf(g) + ' kazanan sırayla' : 'kazanan') + ' burada görünür.</div>';
        return pw + (win || '<div class="gw-winfo">Çekilebilecek katılımcı kalmadı.</div>') + (moreLeft(g) ? '<div class="gw-winfo">🎁 ' + (nwOf(g) - wIdx(g)) + ' kazanan daha çekilecek.</div>' : '') + (past.length ? (mg ? '<div class="gw-xl"><p class="gw-note">Onaylamayan / iptal edilenler <small>(tekrar çekilmezler)</small></p>' + past.map(function (n, k) { return '<div class="gw-xr"><b>' + esc(n) + '</b><button type="button" data-xwin="' + k + '">🏆 Kazanan yap</button><button type="button" data-xdel="' + k + '">🗑 Listeden sil</button></div>'; }).join("") + '</div>'
                : '<p class="gw-note">Onaylamayan: ' + past.map(esc).join(", ") + '</p>') : '');
    }
    // Yönetici: kazanan listesi (önceki kazananlar + şu anki) ve "onaylamayan" listesi (x) elle düzenlenir
    function winList(g) { var l = prevW(g); if (g.w && (g.st === "drawn" || g.st === "claimed")) l = l.concat([{ uid: g.w, name: g.wName || "?", cur: 1 }]); return l; }
    function xList(g) { return String(g.x || "").split(",").filter(Boolean).map(function (x) { var a = x.split("|"); return { uid: a[0], name: a[1] || "?" }; }); }
    function clean(n) { return String(n || "?").replace(/[|,]/g, " ").slice(0, 24); }
    // list: yeni kazanan sırası; keepCur: son kişi şu anki kazanansa durumu (onay bekleniyor vb.) korunur
    function saveWins(g, list, x, notify) {
        var o = {}, last = list[list.length - 1];
        o.wu = list.slice(0, -1).map(function (y) { return y.uid; }).join(",");
        o.wl = list.slice(0, -1).map(function (y) { return clean(y.name); }).join("|");
        if (!last) { o.st = "open"; o.w = ""; o.wName = ""; }
        else if (!(last.uid === g.w && last.cur)) { var t = Date.now(); o.w = last.uid; o.wName = clean(last.name); o.st = "claimed"; o.cAt = t; o.claimBy = t; if (!g.wAt) o.wAt = t; o.man = true; }
        if (x) o.x = x.map(function (y) { return y.uid + "|" + clean(y.name); }).join(",").slice(0, 20000);
        S.busy = true;
        return patch("/giveaways/" + g.id, o).then(function (r) {
            S.busy = false;
            if (!r.ok) throw new Error(r.status);
            if (notify && !isM(notify.uid)) patch("/users/" + notify.uid + "/notifications/" + newId(), { text: "🎉 Tebrikler! “" + g.title + "” çekilişinin kazananlarından birisin. Ödül için çekiliş sayfasını aç: rubikacademy.fun/icerikler/cekilis?id=" + g.id, ts: Date.now(), pushed: false }).catch(function () {});
            return fetchOne(g.id).then(function () { renderOne(); msg("Kazananlar güncellendi ✓"); });
        }, function (e) { S.busy = false; throw e; }).catch(function () { window.RADialog.alert("Kaydedilemedi, tekrar dene."); });
    }
    function bindWins(g) {
        if (!S.mgr) return;
        var root = document.querySelector(".gw-wins"); if (!root) return;
        Array.prototype.forEach.call(root.querySelectorAll("[data-wdel]"), function (b) {
            b.onclick = function () {
                var l = winList(g), i = +b.getAttribute("data-wdel"), y = l[i]; if (!y) return;
                askBox("🗑 " + y.name + " kazananlardan çıkarılsın mı?", '<p>Yerine yeni kişi çekmek için sonra <b>' + (nwOf(g) > 1 ? 'Sıradaki kazananı çek' : 'Şimdi çek') + '</b>e basabilirsin.</p><label class="gw-chkf"><input type="checkbox" id="gwNoRe" checked> Tekrar çekilmesin (onaylamayanlar listesine eklensin)</label>', "Çıkar", true).then(function (ok) {
                    if (!ok) return;
                    var noRe = $("gwNoRe") && $("gwNoRe").checked, x = xList(g);
                    l.splice(i, 1); if (noRe && !x.some(function (z) { return z.uid === y.uid; })) x.push(y);
                    // şu anki kazanan çıkarıldıysa sıradaki önceki kazanan "şu anki" olur (onaylı)
                    l.forEach(function (z) { if (z.uid !== g.w) delete z.cur; });
                    saveWins(g, l, x);
                });
            };
        });
        Array.prototype.forEach.call(root.querySelectorAll("[data-wch]"), function (b) {
            b.onclick = function () {
                var l = winList(g), i = +b.getAttribute("data-wch"), y = l[i]; if (!y) return;
                modal('<h3>✏️ ' + esc(y.name) + ' yerine kim kazansın?</h3><p class="gw-note">Seçtiğin kişi onaylanmış sayılır, çark dönmez ve kişiye bildirim gider.</p><div class="gw-maddr"><select id="gwChSel" aria-label="Yeni kazanan"><option value="">Katılımcılar yükleniyor…</option></select></div>' +
                    '<label class="gw-chkf"><input type="checkbox" id="gwChRe"> ' + esc(y.name) + ' tekrar çekilmesin</label><div class="gw-act"><button type="button" class="btn primary" id="gwChOk" disabled>Kaydet</button><button type="button" class="btn" id="gwChX">Vazgeç</button></div>');
                $("gwChX").onclick = closeModal;
                var have = {}; l.forEach(function (z) { have[z.uid] = 1; });
                listEntries(g.id).then(function (es) {
                    es = es.filter(function (z) { return !have[z.uid]; }).sort(function (a, c) { return String(a.name).localeCompare(String(c.name), "tr"); });
                    $("gwChSel").innerHTML = '<option value="">Kişi seç…</option>' + es.map(function (z) { return '<option value="' + esc(z.uid) + '">' + esc(z.name) + '</option>'; }).join("");
                    $("gwChOk").disabled = false;
                    $("gwChOk").onclick = function () {
                        var z = es.filter(function (q) { return q.uid === $("gwChSel").value; })[0]; if (!z) return;
                        var x = xList(g).filter(function (q) { return q.uid !== z.uid; });
                        if ($("gwChRe").checked && !x.some(function (q) { return q.uid === y.uid; })) x.push(y);
                        l[i] = { uid: z.uid, name: z.name }; closeModal(); saveWins(g, l, x, z);
                    };
                }, function () { $("gwChSel").innerHTML = '<option value="">Katılımcılar yüklenemedi</option>'; });
            };
        });
        Array.prototype.forEach.call(root.querySelectorAll("[data-xdel]"), function (b) {
            b.onclick = function () {
                var x = xList(g), k = +b.getAttribute("data-xdel"), y = x[k]; if (!y) return;
                window.RADialog.confirm(y.name + " onaylamayanlar listesinden silinsin mi? Sonraki çekilişlerde yeniden çekilebilir.", { ok: "Sil", danger: true }).then(function (ok) { if (!ok) return;
                x.splice(k, 1); saveWins(g, winList(g), x); });
            };
        });
        Array.prototype.forEach.call(root.querySelectorAll("[data-xwin]"), function (b) {
            b.onclick = function () {
                var x = xList(g), k = +b.getAttribute("data-xwin"), y = x[k], l = winList(g), p = phase(g); if (!y) return;
                // şu anki kazanan henüz onaylamadıysa onun yerine geçer; onaylıysa ve yer varsa sıraya eklenir
                var replace = l.length && l[l.length - 1].cur && (p === "drawn" || p === "expired");
                if (!replace && l.length >= nwOf(g)) { window.RADialog.alert("Kazanan sayısı dolu (" + nwOf(g) + "). Önce bir kazananı kaldır ya da Düzenle'den kazanan sayısını artır."); return; }
                askBox("🏆 " + y.name + " kazanan yapılsın mı?", '<p>' + (replace ? esc(g.wName) + " yerine geçer (o henüz onaylamadı ve onaylamayanlara eklenir)." : "Kazananlar listesine eklenir.") + ' Onaylanmış sayılır, kişiye bildirim gider.</p>', "Kazanan yap").then(function (ok) {
                    if (!ok) return;
                    x.splice(k, 1);
                    if (replace) { var old = l.pop(); if (!x.some(function (q) { return q.uid === old.uid; })) x.push({ uid: old.uid, name: old.name }); }
                    l.push({ uid: y.uid, name: y.name }); saveWins(g, l, x, y);
                });
            };
        });
    }
    // yenilenen sayfada ekranın üstündeki bölümü bul; çizimden ve sonradan yüklenen listelerden sonra aynı yere hizala
    var ANCH = ["#gwChk", "#gwClaim", "#gwClaimPrev", "#gwMgrOne", ".gw-wins", ".gw-ppl", ".gw-hbody", ".gw-detail"];
    function scrollAnchor() {
        var best = null;
        // ekranın üst kenarına en yakın bölüm (görünür olan ya da hemen üstteki)
        ANCH.forEach(function (sel) { var e = document.querySelector(sel); if (!e) return; var t = e.getBoundingClientRect().top; if (t < window.innerHeight * 0.6 && (!best || Math.abs(t) < Math.abs(best.top))) best = { sel: sel, top: t }; });
        return best;
    }
    function keepAnchor(a) {
        clearTimeout(S.ancT); var n = 0, exp = null;
        var fix = function () {
            if (exp != null && Math.abs(window.scrollY - exp) > 3) return; // kullanıcı kendisi kaydırdı: karışma
            var e = document.querySelector(a.sel); if (e) { var d = e.getBoundingClientRect().top - a.top; if (Math.abs(d) > 2) window.scrollTo({ top: window.scrollY + d, behavior: "instant" }); }
            exp = window.scrollY;
            if (++n < 8) S.ancT = setTimeout(fix, n < 3 ? 120 : 400);
        };
        fix();
    }
    // sayfa kendiliğinden yeniden çizilince: sonradan yüklenen kutular (katılımcılar, kontrol, önceki kazananlar,
    // teslimat bilgileri) eski içerikleriyle kalır, açık bölümler açık, seçimler ve yazılanlar yerinde kalır
    var KEEP = ["gwPplList", "gwPg", "gwClaimPrev", "gwClaim", "gwChk", "gwMRes"];
    function dKey(d) { if (d.id) return "#" + d.id; var all = document.querySelectorAll("#gwOne details." + (d.className || "x").split(" ")[0]); return d.className + ":" + Array.prototype.indexOf.call(all, d); }
    function keepUi() {
        var k = { n: {}, open: {}, v: {}, opts: {}, act: document.activeElement && document.activeElement.id };
        KEEP.forEach(function (id) { var e = $(id); if (e && e.childNodes.length) k.n[id] = Array.prototype.slice.call(e.childNodes); });
        Array.prototype.forEach.call(document.querySelectorAll("#gwOne details"), function (d) { if (d.open && !d.closest("#" + KEEP.join(",#"))) k.open[dKey(d)] = 1; });
        Array.prototype.forEach.call(document.querySelectorAll("#gwOne input[id], #gwOne select[id], #gwOne textarea[id]"), function (e) {
            if (e.closest("#" + KEEP.join(",#"))) return;
            if (e.tagName === "SELECT" && e.options.length > 1) k.opts[e.id] = e.innerHTML;
            k.v[e.id] = e.type === "checkbox" ? e.checked : e.value;
        });
        k.wedLd = $("gwWEd") && $("gwWEd")._ld;
        return k;
    }
    function restoreUi(k, after) {
        if (!after) {
            Object.keys(k.n).forEach(function (id) { var e = $(id); if (!e) return; e.textContent = ""; k.n[id].forEach(function (c) { e.appendChild(c); }); });
            return;
        }
        Object.keys(k.n).forEach(function (id) { var e = $(id); if (e && !e.childNodes.length) k.n[id].forEach(function (c) { e.appendChild(c); }); });
        var wd = $("gwWEd"); if (wd && k.wedLd && k.opts.gwWSel) { wd._ld = 1; $("gwWSel").innerHTML = k.opts.gwWSel; if ($("gwWBtn")) $("gwWBtn").disabled = false; }
        Object.keys(k.v).forEach(function (id) { var e = $(id); if (!e) return; if (e.type === "checkbox") e.checked = k.v[id]; else if (e.type !== "file") { var had = e.value; e.value = k.v[id]; if (e.tagName === "SELECT" && e.value !== k.v[id]) e.value = had; } });
        Array.prototype.forEach.call(document.querySelectorAll("#gwOne details"), function (d) { if (k.open[dKey(d)]) d.open = true; });
        if (k.act && $(k.act) && document.activeElement !== $(k.act)) try { $(k.act).focus({ preventScroll: true }); } catch (e) {}
    }
    function renderOne() {
        var g = S.g; if (!g) return;
        var p = phase(g), u = me(), now = Date.now(), iWon = u && g.w === u.uid, iWonB = u && wonBefore(g, u.uid);
        var act = "";
        if (p !== "open") S.editing = false;
        if (p === "open") act = S.joined && !S.editing ? '<div class="gw-in">✅ Çekilişe katıldın. Çekiliş günü sayfada ol: kazanırsan 2 dakika içinde onaylaman gerekiyor.' + (g.wa && (S.myBonus || 0) < waN(g) ? '<br><small>⭐ Bonus: WhatsApp topluluğu görseli ekle; ' + (waN(g) > 1 ? 'bir topluluk 2×, iki topluluk 3× şans' : 'çarkta adın 2 kez yazılır') + '. <b>Görsellerimi düzenle</b>ye dokun.</small>' : '') + '</div>' +
                '<div class="gw-mrow">' + (g.yt || g.wa ? '<button type="button" class="btn sm" id="gwEdit">📸 Görsellerimi düzenle</button>' : '') + '<button type="button" class="btn sm" id="gwLeave">Katılımı geri al</button></div>'
            : reqHtml(g);
        else if (p === "closed" || p === "drawing") act = S.joined ? '<div class="gw-in">✅ Katıldın. Çekiliş ' + (p === "drawing" ? "şimdi yapılıyor…" : esc(dt(g.drawAt)) + "'de") + ' — sayfada kal!</div>' : '<div class="gw-note">Kayıtlar kapandı.</div>';
        else if (p === "drawn") act = iWon ? '<button type="button" class="btn primary gw-big" id="gwClaimOpen">🎉 Kazandın! Onaylamak için dokun</button>' : '<div class="gw-note">Kazananın onayı bekleniyor (<span data-left="' + g.claimBy + '">' + left(g.claimBy - now) + '</span>).</div>';
        else if (p === "claimed") act = iWon ? (needInfo(g) ? '<button type="button" class="btn primary" id="gwAddr">' + (askL(g).indexOf("address") >= 0 ? "📦 Teslimat bilgilerim" : "📝 Bilgilerim") + '</button>' : '<div class="gw-in">✅ Onayladın. Çekilişi düzenleyen kişi ödülün için seninle iletişime geçecek.</div>') : '';
        // önceki kazanan (çok kazananlı çekiliş): sıradaki kişi çekilirken de kendi bilgilerini gönderebilir
        if (iWonB) act = '<div class="gw-in">🏆 Bu çekilişi kazandın ve onayladın.</div>' + (needInfo(g) ? '<button type="button" class="btn primary" id="gwAddr">' + (askL(g).indexOf("address") >= 0 ? "📦 Teslimat bilgilerim" : "📝 Bilgilerim") + '</button>' : '');
        // sayfa kendiliğinden yenilenince (yoklama) bulunduğun yer kaymasın: eski yükseklik ve kaydırma korunur
        var one = $("gwOne"), again = S.rendered === g.id, anc = again ? scrollAnchor() : null;
        if (again) { one.style.minHeight = one.offsetHeight + "px"; clearTimeout(S.mhT); S.mhT = setTimeout(function () { one.style.minHeight = ""; }, 4000); }
        S.rendered = g.id;
        var kept = again ? keepUi() : null;
        $("gwOne").innerHTML = '<button type="button" class="gw-back" id="gwBack">← Tüm çekilişler</button>' +
            '<div class="gw-detail"><div class="gw-hero">' + orgHtml(g, true) +
            '<div class="gw-imgw"><img class="gw-himg" src="' + esc(imgOf(g)) + '" alt="" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=\'/img/cekilis/kup.svg\'"><div class="gw-tags">' + badges(g) + '</div></div>' +
            '<div class="gw-hhead"><h2>' + esc(g.title) + '</h2>' + (g.desc ? '<p class="gw-desc">' + esc(g.desc).replace(/\n/g, "<br>") + '</p>' : '') +
            '<div class="gw-dstats"><div><span>Katılımcı</span><b id="gwCnt">' + S.count + '</b></div><div><span>Tür</span><b>' + MODE_LBL[modeOf(g)] + '</b></div>' + (nwOf(g) > 1 ? '<div><span>Kazanan</span><b>' + nwOf(g) + ' kişi</b></div>' : '') + '<div><span>Çekiliş</span><b>' + esc(dtS(g.drawAt)) + '</b></div></div>' +
            '<div class="gw-pbox"><span>Ödül</span><b class="gw-prize big">🏆 ' + esc(g.prize || "") + '</b></div>' +
            '<div class="gw-stl">' + stLabel(g) + '</div>' + (cdTarget(g) ? cdHtml(g) : '') + '</div>' +
            '<div class="gw-hbody"><div class="gw-act">' + topDrawHtml(g, p) + act + '</div><div class="gw-msg" id="gwMsg"></div><button type="button" class="btn gw-big gw-sharebtn" id="gwShare">↗ Çekilişi paylaş</button></div></div>' +
            '<section class="gw-ppl"><h3>👥 Katılımcılar <span id="gwPplN">' + S.count + '</span></h3><div class="gw-pplc" id="gwPplList"><p class="gw-note">Yükleniyor…</p></div><div class="gw-pg" id="gwPg"></div></section>' +
            '<section class="gw-wins"><h3>🏆 Kazananlar</h3>' + winsHtml(g) + '</section></div>' +
            (S.mgr ? '<div class="gw-mgrbox" id="gwMgrOne"></div>' : '') +
            '<p class="gw-rules">Kurallar: Yalnız site üyeleri katılabilir, herkesin tek hakkı vardır. ' + (g.test ? 'Bu bir deneme çekilişidir; ödül verilmez. ' : modeOf(g) === "mini" ? 'Mini çekilişte kayıtlar çekilişten 10 dakika önce kapanır. ' : 'Kayıtlar çekiliş anına kadar açıktır. ') + '' + (nwOf(g) > 1 ? nwOf(g) + ' kazanan sırayla rastgele seçilir; her biri 2 dakika içinde onaylamazsa yerine yeni bir kişi çekilir. Bir kişi en fazla bir kez kazanır.' : 'Kazanan rastgele seçilir ve 2 dakika içinde onaylamazsa yeni bir kişi çekilir.') + ' Teslimat bilgileri yalnız çekilişi düzenleyenlerle paylaşılır.</p>';
        $("gwShare").onclick = function () { share(g, this); };
        fillHosts($("gwOne")); updCd();
        $("gwBack").onclick = backToList;
        if ($("gwLogin")) $("gwLogin").onclick = function () { Account.openLogin && Account.openLogin(); };
        if ($("gwJoin")) $("gwJoin").onclick = function () { join(false); };
        bindReq(g);
        if ($("gwLeave")) $("gwLeave").onclick = leave;
        if ($("gwEdit")) $("gwEdit").onclick = editProofs;
        if ($("gwClaimOpen")) $("gwClaimOpen").onclick = function () { winModal(g); };
        if ($("gwAddr")) $("gwAddr").onclick = function () { addrModal(g); };
        if (kept) restoreUi(kept);
        S.reuse = kept;
        try { if (S.mgr) renderMgrOne(); else bindDraw(g); } finally { S.reuse = null; }
        if (kept) restoreUi(kept, true);
        bindWins(g);
        if (anc) keepAnchor(anc);
        loadPeople();
        // kazandıysan ve süre varsa onay penceresini kendiliğinden aç
        if (iWon && p === "drawn" && !S.winShown) { S.winShown = g.w + g.wAt; winModal(g); }
        if ((iWon && p === "claimed" || iWonB) && !S.addrChecked && needInfo(g)) {
            S.addrChecked = 1;
            req("/giveaways/" + g.id + "/claim/" + u.uid).then(function (r) { if (!r.ok) addrModal(g); });
        }
    }
    function msg(t, bad) { var m = $("gwMsg"); if (m) { m.textContent = t || ""; m.className = "gw-msg" + (bad ? " bad" : ""); } }
    // Katılmak için bildirim izni şart (kazanınca 2 dakikada haber alabilmek için)
    function pushOk() { return !window.Account || !Account.pushState || Account.pushState() === "granted"; }
    /* ---------- katılım şartları: 1) hesap 2) bildirimler 3) (istenirse) YouTube abonelik görseli ---------- */
    function reqState(g) {
        var u = me(), ps = window.Account && Account.pushState ? Account.pushState() : "granted";
        var pr = S.proof && S.proof.id === g.id ? S.proof.imgs : [], ch = chans(g);
        return { acc: !!u, push: pushOk(), ps: ps, yt: ch.every(function (c, i) { return !!pr[i]; }), proofs: pr, ch: ch, bonus: pr[2] || "", bonus2: pr[3] || "" };
    }
    function reqHtml(g) {
        var r = reqState(g), u = me();
        // sıkı satır: numara · başlık + kısa not + küçük düğmeler · sağda küçük önizleme
        var row = function (ok, n, title, body, thumb, cls) { return '<li class="gw-rq' + (ok ? " ok" : "") + (cls ? " " + cls : "") + '"><b>' + (ok ? "✓" : n) + '</b><div><strong>' + title + '</strong>' + (body || "") + '</div>' + (thumb ? '<img class="gw-proofp" src="' + thumb + '" alt="Yüklenen görsel" title="Yüklenen görsel">' : '') + '</li>'; };
        var up = function (i, p, lbl) { return '<label class="btn sm' + (p ? '' : ' primary') + '">📸 ' + (p ? "Değiştir" : lbl) + '<input type="file" accept="image/*" class="gwProof" data-i="' + i + '" hidden' + (r.acc ? '' : ' disabled') + '></label>'; };
        var all = r.acc && r.yt; // bildirim artık şart değil
        var ed = !!S.editing;
        return '<div class="gw-req"><h3>' + (ed ? "📸 Görsellerimi düzenle" : "Katılma şartları") + '</h3>' +
            (u && (r.ch.length || g.wa) ? '<p class="gw-pchint">💡 Ekran görüntülerinde <b>Abone olundu</b> yazısı görünmeli; yalnız düzenleyenler görür.<span class="gw-pch2"> Bilgisayarda görseli kutuya <b>sürükle</b> ya da kutuya tıklayıp <b>Ctrl+V</b> ile yapıştır.</span></p>' : '') + '<ol>' +
            row(r.acc, 1, "Rubik Academy hesabın açık olsun", r.acc ? '<span>' + esc(myName()) + ' olarak giriş yaptın</span>' : '<div class="gw-reqb"><button type="button" class="btn sm primary" id="gwLogin">Giriş yap / Üye ol</button></div>') +
            r.ch.map(function (c, i) {
                var p = r.proofs[i] || "";
                return row(!!p, 2 + i, esc(c.name) + " kanalına abone ol", '<div class="gw-reqb">' + (c.url ? '<a class="btn sm gw-yt" href="' + esc(c.url) + '" target="_blank" rel="noopener">▶ Kanala git</a>' : '') + up(i, p, "Görüntü yükle") + '</div>', p);
            }).join("") +
            (g.wa ? waList(g).map(function (c, i, wl) {
                var p = i ? r.bonus2 : r.bonus;
                return row(!!p, "⭐", "Bonus: " + esc(c.name) + ' WhatsApp topluluğu <em>isteğe bağlı · ' + (wl.length > 1 ? 'biri 2×, ikisi 3× şans' : 'çarkta 2×') + '</em>',
                    '<div class="gw-reqb">' + (c.url ? '<a class="btn sm gw-wa" href="' + esc(c.url) + '" target="_blank" rel="noopener">💬 Topluluğa git</a>' : '') + up(2 + i, p, "Görüntü yükle") +
                    (p ? '<button type="button" class="btn sm" data-bx="' + (2 + i) + '">Kaldır</button>' : '') + '</div>', p, "gw-bonus");
            }).join("") : '') +
            '</ol>' + (ed ? '<div class="gw-edact"><button type="button" class="btn primary gw-big" id="gwEdSave"' + (all ? '' : ' disabled') + '>💾 Değişiklikleri kaydet</button><button type="button" class="btn" id="gwEdX">Vazgeç</button></div>'
                : u ? '<button type="button" class="btn primary gw-big" id="gwJoin"' + (all ? '' : ' disabled') + '>🎟 Çekilişe katıl</button>' : '') +
            (u && !all ? '<p class="gw-note" style="text-align:center">' + (ed ? "Abonelik görselleri olmadan kaydedilemez." : "Şartların hepsi tamamlanınca katılabilirsin.") + '</p>' : '') + '</div>';
    }
    function bindReq(g) {
        Array.prototype.forEach.call(document.querySelectorAll("[data-bx]"), function (b) { b.onclick = function () { if (S.proof) S.proof.imgs[+b.getAttribute("data-bx")] = ""; renderOne(); }; });
        if ($("gwEdX")) $("gwEdX").onclick = function () { S.editing = false; S.proof = null; renderOne(); };
        if ($("gwEdSave")) $("gwEdSave").onclick = function () { saveProofs(g, this); };
        if ($("gwPush")) $("gwPush").onclick = function () {
            var b = this; b.disabled = true;
            Account.enablePush().then(function (p) { renderOne(); if (p !== "granted") pushHelp(p); else msg("Bildirimler açıldı ✓"); }, function () { b.disabled = false; pushHelp("denied"); });
        };
        Array.prototype.forEach.call(document.querySelectorAll(".gwProof"), function (inp) {
            var idx = +inp.getAttribute("data-i"), li = inp.closest("li");
            inp.onchange = function () { useFile(this.files && this.files[0], idx, g); };
            if (!li) return;
            // bilgisayarda: kutuya sürükle-bırak; kutuya tıklayınca yapıştırma (Ctrl+V) hedefi olur
            li.setAttribute("data-slot", idx);
            li.ondragover = function (e) { e.preventDefault(); li.classList.add("drop"); };
            li.ondragleave = function () { li.classList.remove("drop"); };
            li.ondrop = function (e) { e.preventDefault(); li.classList.remove("drop"); var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; useFile(f, idx, g); };
            li.onclick = function (e) { if (e.target.closest("a,button,label")) return; S.pasteSlot = idx; Array.prototype.forEach.call(document.querySelectorAll(".gw-req li[data-slot]"), function (x) { x.classList.toggle("tgt", x === li); }); };
            if (S.pasteSlot === idx) li.classList.add("tgt");
        });
    }
    function useFile(f, idx, g) {
        if (!f) return;
        if (!/^image\//.test(f.type)) { msg("Lütfen bir görsel seç.", 1); return; }
        msg("Görsel hazırlanıyor…");
        shrink(f).then(function (img) {
            if (!S.proof || S.proof.id !== g.id) S.proof = { id: g.id, imgs: [] };
            S.proof.imgs[idx] = img;
            // sıradaki boş kutu yapıştırma hedefi olsun
            var nx = [0, 1, 2, 3].filter(function (k) { return document.querySelector('.gw-req li[data-slot="' + k + '"]') && !S.proof.imgs[k]; })[0];
            S.pasteSlot = nx == null ? idx : nx;
            renderOne(); msg(S.editing ? "Görsel hazır ✓ — kaydetmeyi unutma" : "Görsel hazır ✓");
        }, function () { msg("Görsel okunamadı, başka bir görsel dene.", 1); });
    }
    // Ctrl+V: panodaki ekran görüntüsünü seçili (ya da ilk boş) kutuya koy
    document.addEventListener("paste", function (e) {
        var g = S.g; if (!g || !document.querySelector(".gw-req li[data-slot]") || /^(INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || "")) return;
        var it = Array.prototype.filter.call((e.clipboardData && e.clipboardData.items) || [], function (x) { return /^image\//.test(x.type); })[0]; if (!it) return;
        e.preventDefault();
        var imgs = (S.proof && S.proof.id === g.id ? S.proof.imgs : []) || [];
        var idx = S.pasteSlot != null && document.querySelector('.gw-req li[data-slot="' + S.pasteSlot + '"]') ? S.pasteSlot : [0, 1, 2, 3].filter(function (k) { return document.querySelector('.gw-req li[data-slot="' + k + '"]') && !imgs[k]; })[0];
        if (idx == null) idx = 0;
        useFile(it.getAsFile(), idx, g);
    });
    // izin verilmediyse: nasıl açılacağını adım adım göster, geri dönünce kendiliğinden yenile
    function pushHelp(st) {
        var app = !!window.RA_APP, ios = st === "ios", uns = st === "unsupported";
        var steps = ios || uns ? '<p>' + (Account.pushHelpHtml ? Account.pushHelpHtml(st) : "") + '</p>'
            : app ? '<ol class="gw-steps2"><li>Telefonun <b>Ayarlar</b> uygulamasını aç</li><li><b>Uygulamalar → Rubik Academy</b></li><li><b>Bildirimler</b> → aç</li><li>Buraya geri dön</li></ol>'
            : '<ol class="gw-steps2"><li>Adres çubuğunun solundaki <b>kilit / ayar</b> simgesine dokun</li><li><b>İzinler</b> ya da <b>Site ayarları</b>na gir</li><li><b>Bildirimler</b> → <b>İzin ver</b></li><li>Aşağıdaki <b>Sayfayı yenile</b>ye dokun</li></ol>';
        modal('<div class="gw-confetti">🔔</div><h3>Bildirimleri aç</h3><p>Tarayıcı izin penceresini göstermedi; bildirimler daha önce engellenmiş. Şöyle açabilirsin:</p>' + steps +
            '<div class="gw-act">' + (ios || uns ? '' : '<button type="button" class="btn primary gw-big" id="gwPushRe">🔄 Sayfayı yenile</button>') + '<button type="button" class="btn" id="gwPushX">Kapat</button></div>');
        if ($("gwPushRe")) $("gwPushRe").onclick = function () { location.reload(); };
        $("gwPushX").onclick = closeModal;
    }
    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState !== "visible" || !S.g || $("gwOne").hidden || pushOk() || phase(S.g) !== "open" || S.joined) return;
        renderOne(); if (pushOk()) { closeModal(); msg("Bildirimler açıldı ✓"); }
    });
    // ekran görüntüsünü küçült: en uzun kenar 1000 px, JPEG; 380 KB'ı geçmeyecek şekilde
    function shrink(file) {
        return new Promise(function (res, rej) {
            var url = URL.createObjectURL(file), im = new Image();
            im.onload = function () {
                URL.revokeObjectURL(url);
                var max = 1000, w = im.naturalWidth, h = im.naturalHeight;
                for (var tries = 0; tries < 6; tries++) {
                    var k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas");
                    c.width = Math.round(w * k); c.height = Math.round(h * k);
                    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
                    var d = c.toDataURL("image/jpeg", tries < 3 ? 0.72 : 0.6);
                    if (d.length <= 230000) return res(d); // 4 görsel tek belgeye sığsın (1 MB sınırı)
                    max = Math.round(max * 0.8);
                }
                rej(new Error("big"));
            };
            im.onerror = function () { URL.revokeObjectURL(url); rej(new Error("img")); };
            im.src = url;
        });
    }
    function join(skipPush) {
        var u = me(), g = S.g; if (!u || !g) return;
        // bildirim şart değil: izin sorulmamışsa katılırken bir kez sor, beklemeden devam et
        if (!skipPush && window.Account && Account.pushState && Account.pushState() === "default") try { Account.enablePush(); } catch (e) {}
        $("gwJoin").disabled = true;
        var r0 = reqState(g);
        if (!r0.yt) { msg("Önce abonelik ekran görüntülerini yükle.", 1); return; }
        if (tooBig(r0)) { $("gwJoin").disabled = false; msg("Görseller çok büyük; birini yeniden yükle.", 1); return; }
        var w = { writes: [{ update: { name: docName("/giveaways/" + g.id + "/e/" + u.uid), fields: (function () { var f = { name: { stringValue: myName() }, d: { stringValue: devId() } }; if (g.wa && r0.bonus) f.b = { booleanValue: true }; if (waN(g) > 1 && r0.bonus2) f.b2 = { booleanValue: true }; return f; })() }, updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } }] };
        if (g.yt || (g.wa && (r0.bonus || r0.bonus2))) w.writes.unshift({ update: { name: docName("/giveaways/" + g.id + "/proof/" + u.uid), fields: proofFields(g, r0) }, updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }] });
        req(":commit", { method: "POST", body: JSON.stringify(w) }).then(function (r) {
            if (!r.ok) throw new Error(r.status);
            S.joined = true; S.count++; cacheSet("n:" + g.id, S.count); remember(g); renderOne(); msg("Katıldın, bol şans! 🍀");
        }).catch(function (e) {
            if ($("gwJoin")) $("gwJoin").disabled = false;
            if (String(e.message) !== "403") { msg("Katılınamadı, tekrar dene.", 1); return; }
            req("/gwban/" + u.uid).then(function (r) { msg(r.ok ? "⛔ Çekilişlere katılımın kalıcı olarak engellendi." : "Katılınamadı: kayıtlar kapanmış olabilir.", 1); }, function () { msg("Katılınamadı: kayıtlar kapanmış olabilir.", 1); });
        });
    }
    function tooBig(r0) { return r0.proofs.slice(0, 4).reduce(function (a, x) { return a + String(x || "").length; }, 0) > 1000000; }
    function proofFields(g, r0) { var o = {}; r0.ch.forEach(function (c, i) { o[PF[i]] = { stringValue: r0.proofs[i] }; }); if (g.wa && r0.bonus) o.img3 = { stringValue: r0.bonus }; if (waN(g) > 1 && r0.bonus2) o.img4 = { stringValue: r0.bonus2 }; return o; }
    // katıldıktan sonra görselleri değiştir: önce kendi görsellerini getir
    function editProofs() {
        var u = me(), g = S.g; if (!u || !g) return;
        msg("Görsellerin yükleniyor…");
        req("/giveaways/" + g.id + "/proof/" + u.uid).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
            var o = d ? dec(d) : {}; S.proof = { id: g.id, imgs: PF.map(function (k) { return o[k] || ""; }) }; S.editing = true; renderOne(); msg("");
            var e = document.querySelector(".gw-req"); if (e) e.scrollIntoView({ behavior: "smooth", block: "start" });
        }).catch(function () { msg("Görseller getirilemedi.", 1); });
    }
    function saveProofs(g, b) {
        var u = me(); if (!u) return; var r0 = reqState(g); if (!r0.yt) return;
        b.disabled = true;
        if (tooBig(r0)) { b.disabled = false; msg("Görseller çok büyük; birini yeniden yükle.", 1); return; }
        var w = { writes: [{ update: { name: docName("/giveaways/" + g.id + "/proof/" + u.uid), fields: proofFields(g, r0) }, updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }] }] };
        if (g.wa) w.writes.push({ update: { name: docName("/giveaways/" + g.id + "/e/" + u.uid), fields: { b: { booleanValue: !!r0.bonus }, b2: { booleanValue: waN(g) > 1 && !!r0.bonus2 } } }, updateMask: { fieldPaths: ["b", "b2"] }, currentDocument: { exists: true } });
        req(":commit", { method: "POST", body: JSON.stringify(w) }).then(function (r) {
            if (!r.ok) throw new Error(r.status);
            S.editing = false; S.proof = null; renderOne(); msg("Görsellerin güncellendi ✓");
        }).catch(function (e) { b.disabled = false; msg(String(e.message) === "403" ? "Kaydedilemedi: kayıtlar kapanmış olabilir." : "Kaydedilemedi, tekrar dene.", 1); });
    }
    function leave() {
        var u = me(), g = S.g; if (!u || !g) return; window.RADialog.confirm("Çekiliş katılımın geri alınsın mı?", { ok: "Geri al", danger: true }).then(function (y) { if (!y) return;
        req("/giveaways/" + g.id + "/e/" + u.uid, { method: "DELETE" }).then(function (r) {
            if (!r.ok) throw new Error(r.status);
            if (g.yt) req("/giveaways/" + g.id + "/proof/" + u.uid, { method: "DELETE" }).catch(function () {});
            S.joined = false; S.count = Math.max(0, S.count - 1); forget(g); renderOne();
        }).catch(function () { msg("Geri alınamadı.", 1); }); });
    }

    /* ---------- kazanan: 2 dakikalık onay + teslimat bilgileri ---------- */
    var winT = 0;
    function modal(html) {
        var m = $("gwModal"); m.classList.remove("gw-full"); m.innerHTML = '<div class="gw-mbox">' + html + '</div>'; m.classList.add("open");
        return m;
    }
    function closeModal() { clearInterval(winT); $("gwModal").classList.remove("open"); embedClose(); }
    // site içi onay penceresi (tarayıcının confirm'ü yerine)
    function askBox(title, body, okTxt, danger) {
        return new Promise(function (res) {
            modal('<h3>' + title + '</h3>' + body + '<div class="gw-askb"><button type="button" class="btn gw-big ' + (danger ? 'gw-dangerbtn' : 'primary') + '" id="gwAskOk">' + okTxt + '</button><button type="button" class="btn" id="gwAskNo">Vazgeç</button></div>');
            var end = function (v) { closeModal(); res(v); };
            $("gwAskOk").onclick = function () { end(true); }; $("gwAskNo").onclick = function () { end(false); };
        });
    }
    // çekiliş zamanı gelince (ya da kazanan onaylamayınca) çekme düğmesi yöneticiye sayfanın en üstünde görünür
    function topDrawHtml(g, p) {
        if (!S.mgr) return "";
        if (p === "drawing") return '<button type="button" class="btn primary gw-big gw-drawtop" id="gwDraw">' + MODE_LBL[modeOf(g)].split(" ")[0] + ' Şimdi çek</button>';
        if (p === "expired") return '<button type="button" class="btn primary gw-big gw-drawtop" id="gwRedraw">🔁 Sıradaki kişiyi çek</button>';
        if (moreLeft(g)) return '<button type="button" class="btn primary gw-big gw-drawtop" id="gwNext">🎁 ' + (wIdx(g) + 1) + '. kazananı çek (' + (wIdx(g) + 1) + '/' + nwOf(g) + ')</button>';
        return "";
    }
    function bindDraw(g) {
        if ($("gwNext")) $("gwNext").onclick = function () { askBox("🎁 " + (wIdx(S.g || g) + 1) + ". kazanan çekilsin mi?", '<p>' + esc((S.g || g).wName) + ' kazananlar listesinde kalır. Önceki kazananlar tekrar çekilmez; herkes çarkı aynı anda görür.</p>', "Şimdi çek").then(function (ok) { if (ok) draw("next"); }); };
        if ($("gwDraw")) $("gwDraw").onclick = function () { askBox("🎡 Kazanan şimdi çekilsin mi?", '<p>Herkes çarkı aynı anda görür.</p>', "Şimdi çek").then(function (ok) { if (ok) draw(false); }); };
        if ($("gwRedraw")) $("gwRedraw").onclick = function () {
            var ex = phase(S.g || g) === "expired";
            askBox(ex ? "🔁 Sıradaki kişi çekilsin mi?" : "🔁 Yeniden çekilsin mi?", '<p>' + (ex ? "Kazanan süresinde onaylamadı." : "Mevcut kazanan iptal edilip yeni kişi çekilir.") + '</p>', ex ? "Sıradakini çek" : "Yeniden çek", !ex).then(function (ok) { if (ok) draw(true); });
        };
    }
    function winModal(g) {
        var m = modal('<div class="gw-confetti">🎉</div><h3>Tebrikler, kazandın!</h3><p>“' + esc(g.title) + '” çekilişinin ödülü <b>' + esc(g.prize) + '</b> senin. Ödülü almak için onayla:</p>' +
            '<div class="gw-timer" id="gwWinT">2:00</div><button type="button" class="btn primary gw-big" id="gwOk">✅ Onaylıyorum</button><div class="gw-msg" id="gwWinMsg"></div>');
        var t = function () {
            var l = g.claimBy - Date.now(), e = $("gwWinT"); if (!e) return clearInterval(winT);
            if (l <= 0) { clearInterval(winT); e.textContent = "0:00"; $("gwOk").disabled = true; $("gwWinMsg").textContent = "Onay süresi doldu. Üzgünüz, yeni bir kişi çekilecek."; return; }
            var s = Math.ceil(l / 1000); e.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
        };
        clearInterval(winT); t(); winT = setInterval(t, 250);
        $("gwOk").onclick = function () {
            var b = this; b.disabled = true;
            patch("/giveaways/" + g.id, { st: "claimed", cAt: Date.now() }).then(function (r) {
                if (!r.ok) throw new Error(r.status);
                clearInterval(winT); S.g.st = "claimed";
                if (needInfo(g)) addrModal(g);
                else { modal('<div class="gw-confetti">🏆</div><h3>Onaylandı!</h3><p>Bu çekilişte senden ek bilgi istenmiyor. Çekilişi düzenleyen kişi ödülün için seninle iletişime geçecek.</p><button type="button" class="btn primary" id="gwDone">Tamam</button>'); $("gwDone").onclick = closeModal; }
                renderOne();
            }).catch(function () { b.disabled = false; $("gwWinMsg").textContent = "Onaylanamadı (süre dolmuş olabilir). Tekrar dene."; });
        };
        m.onclick = function (e) { if (e.target === m) { /* dışına dokununca kapanmasın: süre önemli */ } };
    }
    function addrModal(g) {
        var u = me(); if (!u) return;
        var a = askL(g), has = function (k) { return a.indexOf(k) >= 0; }, adr = has("address");
        var f = function (id, lb, ph, type, req2, max) { return '<label class="gw-f"><span>' + lb + (req2 ? ' *' : '') + '</span><input id="' + id + '" ' + (type ? 'type="' + type + '" ' : '') + 'maxlength="' + max + '" placeholder="' + ph + '"' + (req2 ? ' required' : '') + '></label>'; };
        modal('<h3>' + (adr ? '📦 Teslimat bilgileri' : '📝 Bilgilerin') + '</h3><p>' + (adr ? 'Ödülünü gönderebilmemiz için bilgilerini yaz.' : 'Ödülün için çekilişi düzenleyen kişinin istediği bilgileri yaz.') + ' Bu bilgileri yalnız çekilişi düzenleyenler görür.</p>' +
            '<form id="gwForm" class="gw-form">' + (has("name") ? f("gfName", "Ad soyad", "Ad Soyad", "", 1, 80) : '') + (has("phone") ? f("gfPhone", "Telefon", "05xx xxx xx xx", "tel", 1, 25) : '') + (has("email") ? f("gfMail", "E-posta", "ornek@mail.com", "email", 1, 120) : '') +
            (adr ? '<div class="gw-row">' + f("gfCity", "İl", "İstanbul", "", 1, 40) + f("gfDist", "İlçe", "Kadıköy", "", 1, 60) + '</div>' +
                '<label class="gw-f"><span>Açık adres *</span><textarea id="gfAddr" maxlength="400" rows="3" placeholder="Mahalle, sokak, bina no, daire" required></textarea></label>' + f("gfZip", "Posta kodu", "34000", "", 0, 10) : '') +
            (g.askQ ? f("gfExtra", esc(g.askQ), "", "", 1, 200) : '') + f("gfNote", "Not", "İsteğe bağlı", "", 0, 300) +
            '<button type="submit" class="btn primary gw-big">Gönder</button><div class="gw-msg" id="gwFMsg"></div></form>');
        if (u.email && $("gfMail")) $("gfMail").value = u.email;
        $("gwForm").onsubmit = function (e) {
            e.preventDefault();
            var v = function (id) { return $(id) ? $(id).value.trim() : ""; };
            if ((has("name") && v("gfName").length < 2) || (has("phone") && v("gfPhone").replace(/\D/g, "").length < 7) || (has("email") && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("gfMail"))) ||
                (adr && (v("gfAddr").length < 6 || !v("gfCity") || !v("gfDist"))) || (g.askQ && !v("gfExtra"))) { $("gwFMsg").textContent = "Lütfen yıldızlı alanları doğru doldur."; return; }
            var o = { ts: Date.now() };
            if (has("name")) o.name = v("gfName"); if (has("phone")) o.phone = v("gfPhone"); if (has("email")) o.email = v("gfMail");
            if (adr) { o.city = v("gfCity"); o.district = v("gfDist"); o.address = v("gfAddr"); o.zip = v("gfZip"); }
            if (g.askQ) o.extra = v("gfExtra"); if (v("gfNote")) o.note = v("gfNote");
            var b = this.querySelector("button"); b.disabled = true;
            // claim belgesi her seferinde baştan yazılır (updateMask yok): eski alanlar kalmaz
            req("/giveaways/" + g.id + "/claim/" + u.uid, { method: "PATCH", body: JSON.stringify({ fields: enc(o) }) }).then(function (r) {
                if (!r.ok) throw new Error(r.status);
                // çekilişi kurana bildirim (belge adı = çekiliş kodu: tek bildirim)
                patch("/users/" + g.host + "/notifications/" + g.id + (nwOf(g) > 1 ? "_" + u.uid : ""), { text: "📦 “" + g.title + "” çekilişinin kazananı " + (o.name || (g.w === u.uid ? g.wName : "") || myName()) + " bilgilerini gönderdi. Çekiliş sayfasından görebilirsin.", ts: Date.now(), pushed: false }).catch(function () {});
                modal('<div class="gw-confetti">' + (adr ? '📦' : '📝') + '</div><h3>Bilgilerin iletildi</h3><p>Teşekkürler! Çekilişi düzenleyen kişi ödülün için seninle iletişime geçecek.</p><button type="button" class="btn primary" id="gwDone">Tamam</button>');
                $("gwDone").onclick = closeModal;
            }).catch(function () { b.disabled = false; $("gwFMsg").textContent = "Gönderilemedi, tekrar dene."; });
        };
    }

    /* ---------- çekiliş animasyonu (herkes görür) ---------- */
    function confetti(el) {
        var C = ["#f6c719", "#e6252f", "#2b50d6", "#179e4f", "#ff7a1a", "#ffffff", "#7c3aed"], h = "";
        for (var k = 0; k < 90; k++) h += '<i style="left:' + rnd(100) + '%;background:' + C[k % C.length] + ';animation-delay:' + (rnd(900) / 1000) + 's;animation-duration:' + (2.2 + rnd(1600) / 1000) + 's;transform:rotate(' + rnd(360) + 'deg)"></i>';
        var d = document.createElement("div"); d.className = "gw-conf"; d.innerHTML = h; el.appendChild(d);
    }
    // canlı yayına uygun tam ekran sahne: ekran kararır, çark ortada büyük döner, kazanan büyük yazılır
    // görülen sonuçlar: { çekilişId: kazananUid } — aynı sonuç bir daha gösterilmez (diğer sayfalardaki açılır pencere de bunu okur)
    function seenGet() { try { return JSON.parse(localStorage.getItem("ra-gw-seen") || "{}") || {}; } catch (e) { return {}; } }
    function seenSet(g) { try { var o = seenGet(); o[g.id] = g.w; localStorage.setItem("ra-gw-seen", JSON.stringify(o)); } catch (e) {} }
    function agoTxt(ms) { var m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24); return m < 1 ? "az önce" : d ? d + " gün önce" : h ? h + " saat önce" : m + " dakika önce"; }
    function embedClose() { if (EMBED) try { parent.postMessage({ raGw: "close" }, location.origin); } catch (e) {} }
    // çekiliş anında sayfada olmayan katılımcıya sonradan: aynı çark, "… önce çevrildi" yazısıyla
    function missed(g) {
        if (!g || !g.w || !g.wAt || g.man || !(g.st === "drawn" || g.st === "claimed")) return false;
        if (seenGet()[g.id] === g.w) return false;
        return IZLE || Date.now() - g.wAt < 3 * 86400000;
    }
    function reveal(g, late) {
        // bu cihazda giriş yapılmış ama oturum henüz geri yüklenmediyse bekle: yoksa çark "izleyen yok" diye döner,
        // kazanan/katılımcı kendi dilimini göremez ve onay penceresi çarkın üstüne açılır
        if (window.Account && Account.isPending && Account.isPending() && !g._rw) {
            var once = 0;
            Account.onChange(function () { if (once++) return; var c = S.g && S.g.id === g.id ? S.g : g; c._rw = 1; if (me() && me().uid === c.w) S.winShown = 1; reveal(c, late); });
            return;
        }
        var key = "ra-gw-rev:" + g.id + ":" + g.w; try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch (e) {}
        if (!late && Date.now() - g.wAt > 10 * 60000) return;
        seenSet(g);
        if (EMBED) try { parent.postMessage({ raGw: "shown" }, location.origin); } catch (e) {}
        var names = []; try { names = JSON.parse(g.wn || "[]"); } catch (e) {}
        if (!names.length) names = (S.entries || []).map(function (x) { return x.name; });
        if (names.length < 2) names = names.concat(["…"]);
        var iWon = me() && me().uid === g.w;
        var m = modal('<div class="gw-fs"><button type="button" class="gw-fsx" id="gwFsX" aria-label="Kapat">✕</button>' +
            '<div class="gw-fst"><small>' + ({ mini: "⚡ Mini çekiliş", rastgele: "🎲 Rastgele seçim", cark: "🎡 Çekiliş" })[modeOf(g)] + '</small><h2>' + esc(g.title) + '</h2><p>🏆 ' + esc(g.prize || "") + '</p>' +
            (late ? '<p class="gw-ago">🕒 Bu çark ' + esc(agoTxt(Date.now() - g.wAt)) + ' çevrildi · tekrar gösteriliyor</p>' : '') + '</div>' +
            '<div id="gwAnim"></div><div class="gw-fsw" id="gwRollMsg"></div></div>');
        m.classList.add("gw-full");
        $("gwFsX").onclick = closeModal;
        Draw.run($("gwAnim"), modeOf(g), names, g.wName, function () {
            var e = $("gwRollMsg"); if (!e) return;
            var cur = S.g && S.g.id === g.id ? S.g : g, pc = phase(cur), canClaim = iWon && pc === "drawn";
            var sub = late ? (pc === "claimed" ? "Kazanan ödülünü onayladı ✓" : pc === "drawn" ? (iWon ? "Onaylamak için birazdan pencere açılacak" : "Onaylaması bekleniyor") : "Kazanan süresinde onaylamadı; yetkili yeni kişiyi çekecek")
                : (iWon ? "Onaylamak için birazdan pencere açılacak" : "2 dakika içinde onaylaması bekleniyor");
            e.innerHTML = '<small>' + (iWon ? "🎉 Kazanan sensin!" : nwOf(g) > 1 ? "🎉 " + wIdx(g) + ". kazanan" : "🎉 Kazanan") + '</small><b>' + esc(g.wName) + '</b><span>' + sub + '</span>' +
                (EMBED ? '<a class="btn gw-fsgo" href="/icerikler/cekilis?id=' + encodeURIComponent(g.id) + '" target="_top">Çekiliş sayfasını aç</a>' : '');
            e.classList.add("on"); confetti(m.querySelector(".gw-fs"));
            // sonradan izleyen kendi kapatır; canlıda kazanan olmayan için kendiliğinden kapanır
            if (canClaim) setTimeout(function () { winModal(S.g || g); }, 2600);
            else if (!late && !iWon) setTimeout(function () { if ($("gwModal").classList.contains("gw-full")) closeModal(); }, 12000);
        }, { n: +g.n || names.length, me: iWon ? "win" : (S.joined && S.g && S.g.id === g.id ? "in" : ""), myName: myName() });
        m.onclick = function (ev) { if (ev.target === m && !iWon) closeModal(); };
    }

    /* ---------- yönetici ---------- */
    function renderMgrOne() {
        var g = S.g, box = $("gwMgrOne"); if (!box) return;
        // eski 24 saat kuralıyla açılmış çark/rastgele çekilişlerini yöneticide kendiliğinden yeniden aç
        // katılan yokken yanlışlıkla çekilip "boş" kalan çekilişi de yeniden aç
        // (yalnız tam 24 saat önce kapanan eski kayıtlar: yöneticinin "Katılımı şimdi kapat"ı geri açılmaz)
        if (g.drawAt > Date.now() && !S.fixing && ((g.st === "open" && !g.test && modeOf(g) !== "mini" && g.closeAt === g.drawAt - 86400000) || g.st === "empty")) {
            S.fixing = 1;
            patch("/giveaways/" + g.id, g.st === "empty" ? { st: "open", closeAt: modeOf(g) === "mini" && !g.test ? g.drawAt - 10 * 60000 : g.drawAt } : { closeAt: g.drawAt }).then(function (r) { S.fixing = 0; if (r.ok) return fetchOne(g.id).then(renderOne); }, function () { S.fixing = 0; });
        }
        var top, p = phase(g), now = Date.now(), canDraw = p === "closed" || p === "drawing" || (g.test && p === "open"), reDraw = p === "drawn" || p === "expired" || p === "claimed" || p === "empty";
        // kayıtları erken kapat / yeniden aç: closeAt şimdiye çekilir (kurallar da closeAt'e bakar, yeni katılım hemen reddedilir)
        var natClose = g.test ? g.drawAt : g.drawAt - (CLOSE[modeOf(g)] || 0);
        var early = g.st === "open" && g.closeAt < natClose && now < g.drawAt, canToggle = g.st === "open" && now < g.drawAt && (p === "open" || early);
        var sl = function (ms) { var m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? d + " gün" : h ? h + " sa" : (m % 60) + " dk"; }, left = sl;
        var when = p === "open" ? [left(g.closeAt - now), g.closeAt < g.drawAt ? "kayıt kapanışına" : "çekilişe"] : p === "closed" ? [left(g.drawAt - now), "çekilişe"] : p === "drawn" ? [left(g.claimBy - now), "onay süresi"] : ["—", p === "claimed" ? "onaylandı" : "bitti"];
        box.innerHTML = '<div class="gwm-head"><div class="gwm-ic">🛡</div><div><h3>Yönetim</h3><small>Bu bölümü yalnız yetkililer görür</small></div></div>' +
            '<div class="gwm-stats"><div><b>' + S.count + '</b><span>katılımcı</span></div><div><b id="gwmOk">…</b><span>onaylı</span></div><div><b' + (p === "drawn" ? ' data-left="' + g.claimBy + '"' : p === "open" ? ' data-left="' + g.closeAt + '"' : p === "closed" ? ' data-left="' + g.drawAt + '"' : '') + '>' + esc(when[0]) + '</b><span>' + when[1] + '</span></div></div>' +
            (top = p === "drawing" || p === "expired", canDraw && !top || reDraw && !top ? '<div class="gwm-main">' + (canDraw && !top ? '<button type="button" class="btn primary gw-big" id="gwDraw">' + MODE_LBL[modeOf(g)].split(" ")[0] + ' Şimdi çek</button>' : '') +
                (reDraw && !top ? '<button type="button" class="btn gw-big' + (p === "expired" ? ' primary' : '') + '" id="gwRedraw">' + (p === "expired" ? '🔁 Sıradaki kişiyi çek' : '🔁 Yeniden çek') + '</button>' : '') + '</div>' : '') +
            '<div class="gwm-acts">' + (canToggle ? '<button type="button" class="gwm-a gwm-close' + (early ? ' on' : '') + '" id="gwClose"><i>' + (early ? '🔓' : '🔒') + '</i><span>' + (early ? 'Katılımı yeniden aç<small>Kayıtları erken kapattın; çekiliş saatine kadar yeniden açılır</small>' : 'Katılımı şimdi kapat<small>Yeni kimse katılamaz; çekiliş saatini beklemeden çekebilirsin</small>') + '</span></button>' : '') +
            '<button type="button" class="gwm-a' + (g.pin ? ' on' : '') + '" id="gwPin"><i>📌</i><span>' + (g.pin ? 'Sabitlendi<small>Kaldırmak için dokun</small>' : 'En üste sabitle<small>Listede ilk sırada görünür</small>') + '</span></button>' +
            '<button type="button" class="gwm-a" id="gwEditGw"><i>✏️</i><span>Düzenle<small>Başlık, ödül, tarih, şartlar</small></span></button>' +
            '<button type="button" class="gwm-a" id="gwLink"><i>🔗</i><span>Bağlantıyı kopyala<small>Paylaşmak için</small></span></button>' +
            '<button type="button" class="gwm-a del" id="gwDel"><i>🗑</i><span>Çekilişi sil<small>Geri alınamaz</small></span></button></div>' +
            '<details class="gwm-help"><summary>Nasıl çalışır?</summary><p>Kayıtlar kapanınca <b>Şimdi çek</b>e dokun; herkes çarkı aynı anda görür. Kazanan 2 dakika içinde onaylamazsa sıradaki kişi kendiliğinden çekilmez: <b>Sıradaki kişiyi çek</b>e sen dokunursun. Sabitlenen çekiliş listede en üstte durur, katılımcılar bunu görmez. Görselleri incele: <b>yalnız onayladığın kişiler çekilir</b>; reddedilen ve bekleyenler çekilmez. WhatsApp bonusu: onaylanan her topluluk çarkta +1 sayılır (bir topluluk 2×, iki topluluk 3×).</p></details>' +
            (skipNames(g).length ? '<p class="gw-note">Onaylamayan / iptal edilenler: <b>' + skipNames(g).map(esc).join(" → ") + '</b> · düzenlemek için yukarıdaki <b>Kazananlar</b> bölümüne bak</p>' : '') +
            (isOwner() && (p === "open" || p === "closed" || p === "drawing") ? '<form class="gw-madd" id="gwMAdd" autocomplete="off"><h4>✋ Elle katılımcı ekle</h4><p class="gw-note">Hesabı olan birini adıyla ya da profil bağlantısıyla bul, ya da hesabı olmayan birini adıyla ekle. Onaylı sayılır, görsel istenmez. Yalnız sen görürsün.</p>' +
                '<div class="gw-maddr"><input id="gwMName" maxlength="200" placeholder="Ad veya profil bağlantısı" required><label class="gw-mx2"><input type="checkbox" id="gwMX2"> ×2 şans</label><button type="submit" class="btn sm primary" id="gwMBtn">Ara</button></div><div class="gw-mres" id="gwMRes"></div><p class="gw-msg" id="gwMMsg"></p></form>' : '') +
            winEdHtml(g, p) +
            '<div id="gwClaimPrev"></div><div id="gwClaim"></div><div class="gw-chk" id="gwChk"><h4>🔍 Katılımcı kontrolü</h4><p class="gw-note">Yükleniyor…</p></div>';
        if (S.reuse) restoreUi(S.reuse); // yeniden çizim: yüklenmiş kutular eski içerikleriyle kalır
        if ($("gwMAdd")) $("gwMAdd").onsubmit = function (e) { e.preventDefault(); findPerson(g); };
        bindWinEd(g);
        $("gwPin").onclick = function () {
            var b = this; b.disabled = true;
            patch("/giveaways/" + g.id, { pin: g.pin ? 0 : Date.now() }).then(function (r) { if (!r.ok) throw 0; return fetchOne(g.id).then(renderOne); }).catch(function () { b.disabled = false; window.RADialog.alert("Sabitlenemedi."); });
        };
        $("gwEditGw").onclick = editGw;
        if ($("gwClose")) $("gwClose").onclick = function () {
            var b = this, reopen = early;
            if (reopen && natClose <= Date.now()) { window.RADialog.alert("Normal kapanış saati geçmiş; yeniden açılamaz."); return; }
            askBox(reopen ? "🔓 Katılım yeniden açılsın mı?" : "🔒 Katılım şimdi kapatılsın mı?", '<p>' + (reopen ? "Kayıtlar normal kapanış saatine kadar yeniden açılır." : "Bundan sonra kimse katılamaz. Katılmış olanlar çekilişte kalır; istersen hemen <b>Şimdi çek</b>e basabilirsin.") + '</p>', reopen ? "Yeniden aç" : "Katılımı kapat", !reopen).then(function (ok) {
                if (!ok) return; b.disabled = true;
                patch("/giveaways/" + g.id, { closeAt: reopen ? natClose : Date.now() }).then(function (r) { if (!r.ok) throw 0; return fetchOne(g.id).then(function () { renderOne(); schedule(); }); })
                    .catch(function () { b.disabled = false; window.RADialog.alert(reopen ? "Yeniden açılamadı, tekrar dene." : "Kapatılamadı, tekrar dene."); });
            });
        };
        $("gwLink").onclick = function () {
            var u = "https://rubikacademy.fun/icerikler/cekilis?id=" + encodeURIComponent(g.id), b = this;
            var ok = function () { var sp = b.lastElementChild; sp.innerHTML = 'Kopyalandı<small>' + esc(u.replace("https://", "")) + '</small>'; b.classList.add("on"); setTimeout(function () { b.classList.remove("on"); sp.innerHTML = 'Bağlantıyı kopyala<small>Paylaşmak için</small>'; }, 2500); };
            try { navigator.clipboard.writeText(u).then(ok, function () { window.RADialog.copy("Bağlantı:", u); }); } catch (e) { window.RADialog.copy("Bağlantı:", u); }
        };
        bindDraw(g);
        checkPeople();
        $("gwDel").onclick = function () {
            window.RADialog.confirm("Çekiliş silinsin mi? Bu geri alınamaz.", { ok: "Sil", danger: true }).then(function (y) { if (!y) return;
            req("/giveaways/" + g.id, { method: "DELETE" }).then(function (r) { if (r.ok) backToList(); else window.RADialog.alert("Silinemedi."); }); });
        };
        if ($("gwClaim")) $("gwClaim").textContent = "";
        loadPrevClaims(g);
    }
    // site sahibi: hesabı olanı ada / profil bağlantısına göre bul (az okuma: önek araması, en çok 6 sonuç)
    function findPerson(g) {
        var q = $("gwMName").value.trim().replace(/\s+/g, " "), box = $("gwMRes"), m = $("gwMMsg"), b = $("gwMBtn");
        if (!q) return;
        m.textContent = ""; m.className = "gw-msg"; box.innerHTML = '<p class="gw-note">Aranıyor…</p>'; b.disabled = true;
        var idm = q.match(/[?&]u=([A-Za-z0-9]{20,40})/) || (/^[A-Za-z0-9]{20,40}$/.test(q) ? [0, q] : null);
        var find = idm ? req("/users/" + idm[1]).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d ? [dec(d)] : []; })
            : Promise.all([q, q.charAt(0).toLocaleUpperCase("tr") + q.slice(1)].filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (v) {
                var body = { structuredQuery: { from: [{ collectionId: "users" }], where: { compositeFilter: { op: "AND", filters: [
                    { fieldFilter: { field: { fieldPath: "name" }, op: "GREATER_THAN_OR_EQUAL", value: { stringValue: v } } },
                    { fieldFilter: { field: { fieldPath: "name" }, op: "LESS_THAN", value: { stringValue: v + "\uf8ff" } } }] } }, limit: 6 } };
                return req(":runQuery", { method: "POST", body: JSON.stringify(body) }).then(function (r) { return r.ok ? r.json() : []; }).then(function (a) { return (a || []).filter(function (x) { return x.document; }).map(function (x) { return dec(x.document); }); }, function () { return []; });
            })).then(function (ls) { var seen = {}, out = []; ls.forEach(function (l) { l.forEach(function (u) { if (!seen[u.id]) { seen[u.id] = 1; out.push(u); } }); }); return out.slice(0, 8); });
        find.then(function (us) {
            b.disabled = false;
            var have = {}; (S.entries || []).forEach(function (y) { have[y.uid] = 1; });
            box.innerHTML = us.map(function (u) {
                var nm = String(u.name || "Cuber").slice(0, 24);
                return '<button type="button" class="gw-mpick" data-uid="' + esc(u.id) + '" data-nm="' + esc(nm) + '"' + (have[u.id] ? ' disabled' : '') + '><b>' + esc(nm) + '</b><small>' + (have[u.id] ? "zaten katılıyor" : "hesabı var · ekle") + '</small></button>';
            }).join("") + (idm ? "" : '<button type="button" class="gw-mpick nm" data-uid="" data-nm="' + esc(q.slice(0, 24)) + '"><b>' + esc(q.slice(0, 24)) + '</b><small>hesapsız olarak ekle</small></button>') +
                (!us.length ? '<p class="gw-note">' + (idm ? "Bu bağlantıyla hesap bulunamadı." : "Bu adla başlayan hesap bulunamadı (büyük/küçük harf önemli).") + '</p>' : "");
            Array.prototype.forEach.call(box.querySelectorAll(".gw-mpick"), function (x) { x.onclick = function () { addManual(g, x.getAttribute("data-uid"), x.getAttribute("data-nm")); }; });
        }, function () { b.disabled = false; box.innerHTML = ""; m.textContent = "Aranamadı, tekrar dene."; m.className = "gw-msg bad"; });
    }
    function addManual(g, uid, nm) {
        nm = String(nm || "").trim().slice(0, 24); var x2 = $("gwMX2").checked, b = $("gwMBtn"), m = $("gwMMsg");
        if (!nm) return;
        (!uid && (S.entries || []).some(function (y) { return String(y.name).toLocaleLowerCase("tr") === nm.toLocaleLowerCase("tr"); }) ? window.RADialog.confirm("“" + nm + "” adında biri zaten var. Yine de eklensin mi?", { ok: "Ekle" }) : Promise.resolve(true)).then(function (ok) { if (!ok) return;
        var id = uid || "m_" + newId(); b.disabled = true; m.textContent = ""; m.className = "gw-msg";
        var w = { writes: [
            { update: { name: docName("/giveaways/" + g.id + "/e/" + id), fields: { name: { stringValue: nm }, m: { booleanValue: true }, x2: { booleanValue: x2 } } }, updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } },
            { update: { name: docName("/giveaways/" + g.id + "/rev/" + id), fields: enc({ v: "ok", ts: Date.now() }) } }] };
        req(":commit", { method: "POST", body: JSON.stringify(w) }).then(function (r) {
            if (!r.ok) throw new Error(r.status);
            if ($("gwMRes")) $("gwMRes").innerHTML = "";
            S.count = (S.count || 0) + 1; S.rev = S.rev || {}; S.rev[id] = { v: "ok", b: "", ts: Date.now() };
            (S.entries = S.entries || []).push({ uid: id, name: nm, d: "", ts: Date.now(), b: false, m: true, x2: x2 });
            $("gwMName").value = ""; $("gwMX2").checked = false; b.disabled = false;
            m.textContent = "✓ " + nm + " eklendi" + (x2 ? " (×2)" : ""); m.className = "gw-msg";
            if ($("gwPplN")) $("gwPplN").textContent = S.count;
            paintCheck(); loadPeople();
        }).catch(function (e) { b.disabled = false; m.textContent = String(e && e.message) === "403" ? "Eklenemedi: yetki yok." : String(e && e.message) === "400" || String(e && e.message) === "409" ? "Bu kişi zaten katılıyor." : "Eklenemedi, tekrar dene."; m.className = "gw-msg bad"; }); });
    }
    // birden çok kazananlı çekilişte önceki kazananların gönderdiği bilgiler (yönetici)
    function claimRows(g, o) {
        return [["Ad soyad", o.name], ["Telefon", o.phone], ["E-posta", o.email], ["İl / ilçe", o.city != null ? o.city + " / " + (o.district || "") : null], ["Adres", o.address], ["Posta kodu", o.zip], [g.askQ || "Özel soru", o.extra], ["Not", o.note], ["Gönderim", dt(o.ts)]]
            .filter(function (x) { return x[1] != null && x[1] !== ""; });
    }
    // tüm kazananların gönderdiği bilgiler (yönetici): önceki + şu anki kazanan aynı listede, aynı görünümde
    function loadPrevClaims(g, force) {
        var box = $("gwClaimPrev"); if (!box) return;
        var pw = prevW(g).slice(), curOn = g.st === "claimed" && g.w;
        if (curOn) pw.push({ uid: g.w, name: g.wName || "?", cur: 1 });
        if (!pw.length) { box.textContent = ""; return; }
        var key = g.id + "|" + g.wu + "|" + g.wl + "|" + g.st + "|" + g.w; if (!force && S.reuse && S.pcKey === key && box.childNodes.length) return; S.pcKey = key;
        var many = pw.length > 1 || nwOf(g) > 1;
        Promise.all(pw.map(function (x) { return isM(x.uid) || !needInfo(g) ? Promise.resolve(null) : req("/giveaways/" + g.id + "/claim/" + x.uid).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; }); })).then(function (ds) {
            var b = $("gwClaimPrev"); if (!b) return;
            if (curOn && (isM(g.w) || !needInfo(g) || ds[ds.length - 1])) S.claimSeen = g.id + g.w;
            var all = [], op = {}; Array.prototype.forEach.call(b.querySelectorAll("details.gw-pclaim"), function (e, k) { if (e.open) op[k] = 1; });
            b.innerHTML = '<h4>🏆 ' + (many ? 'Kazananlar' : 'Kazanan') + '</h4>' + pw.map(function (x, i) {
                var d = ds[i], rows = d ? claimRows(g, dec(d)) : []; all[i] = rows;
                var st = isM(x.uid) ? "elle eklenen (hesabı yok)" : !needInfo(g) ? "onayladı (bilgi istenmedi)" : d ? "bilgilerini gönderdi" : "bilgilerini henüz göndermedi" + (x.cur && g.cAt ? ' (<span data-ago="' + g.cAt + '">' + left(Date.now() - g.cAt).replace("şimdi", "az önce") + '</span> önce onayladı)' : '');
                return '<details class="gw-pclaim' + (d || isM(x.uid) || !needInfo(g) ? '' : ' no') + '"' + (op[i] ? ' open' : '') + '><summary><b>' + (many ? (i + 1) + '. ' : '') + esc(x.name) + '</b> · ' + st + '</summary>' +
                    (rows.length ? '<div class="gw-claim">' + rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + esc(r[1] || "—") + '</b></div>'; }).join("") + '</div>' : '') +
                    (isM(x.uid) && !rows.length ? '<p class="gw-note">Hesabı yok; ödülün teslimatını kendin ayarla.</p>' : !needInfo(g) && !isM(x.uid) ? '<p class="gw-note">Bu çekilişte bilgi istenmedi; ödül için kazananla sen iletişime geç.</p>' : '') +
                    '<div class="gw-pcact">' + (rows.length ? '<button type="button" class="btn sm" data-pccopy="' + i + '">📋 Kopyala</button>' : '') +
                    '<button type="button" class="btn sm gw-del" data-pcre="' + i + '">🔁 Yerine yeniden çek</button>' +
                    (isM(x.uid) ? '' : '<a class="btn sm" href="/icerikler/profil?u=' + encodeURIComponent(x.uid) + '" target="_blank" rel="noopener">Profil ↗</a>') + '</div></details>';
            }).join("");
            Array.prototype.forEach.call(b.querySelectorAll("[data-pccopy]"), function (e) {
                e.onclick = function () { var t = all[+e.getAttribute("data-pccopy")].map(function (x) { return x[0] + ": " + (x[1] || "-"); }).join("\n"); try { navigator.clipboard.writeText(t).then(function () { e.textContent = "Kopyalandı ✓"; }, function () { window.RADialog.copy("Bilgiler:", t); }); } catch (er) { window.RADialog.copy("Bilgiler:", t); } };
            });
            Array.prototype.forEach.call(b.querySelectorAll("[data-pcre]"), function (e) {
                e.onclick = function () {
                    var i = +e.getAttribute("data-pcre"), x = pw[i]; if (!x) return;
                    window.RADialog.confirm((many ? (i + 1) + ". kazanan " : "") + x.name + " çıkarılıp yerine rastgele yeni bir kişi çekilsin mi?\n" + x.name + " tekrar çekilmez.", { ok: "Yeniden çek", danger: true }).then(function (y) { if (!y) return;
                    if (x.cur) draw(true); else draw("slot", i); });
                };
            });
        });
    }
    function loadClaim(g) { var c = $("gwClaim"); if (c) c.textContent = ""; loadPrevClaims(g, true); }

    // çarkta görünecek adlar (en çok 40): kazananın tüm kopyaları + rastgele diğerleri
    function wheelNames(pool, w) {
        var win = pool.filter(function (x) { return x.uid === w.uid; }).map(function (x) { return x.name; });
        var oth = pool.filter(function (x) { return x.uid !== w.uid; }).map(function (x) { return x.name; });
        for (var i = oth.length - 1; i > 0; i--) { var j = rnd(i + 1), t = oth[i]; oth[i] = oth[j]; oth[j] = t; }
        return JSON.stringify(win.concat(oth.slice(0, 40 - win.length)).map(function (n) { return String(n).slice(0, 24); }));
    }
    // redo: true = şu anki kazananı yeniden çek, "next" = sıradaki kazanan, "slot" = slot. önceki kazananın yerine yeni kişi
    function draw(redo, slot) {
        var g = S.g; if (!g || S.busy) return; S.busy = true; S.drawing = true;
        // kota sınırında yeniden denemeler 1 dakikayı bulabilir: yöneticiye beklediğini göster
        modal('<div id="gwDrawWait" style="text-align:center"><div class="gw-confetti">⏳</div><h3>Çekiliş yapılıyor…</h3><p>Veritabanı şu an yoğun; otomatik olarak tekrar deneniyor. Bu 1 dakikayı bulabilir. <b>Sayfayı kapatma, tekrar basma.</b></p><p class="gw-note" id="gwDrawTry"></p></div>');
        var waitT0 = Date.now(), waitT = setInterval(function () { var e = $("gwDrawTry"); if (!e) return clearInterval(waitT); e.textContent = Math.round((Date.now() - waitT0) / 1000) + " sn"; }, 1000);
        var unwait = function () { clearInterval(waitT); if ($("gwDrawWait")) closeModal(); };
        var fail = function () { unwait(); window.RADialog.alert("Veritabanı şu an çok yoğun (kota sınırı), çekiliş yapılamadı. Hiçbir şey değişmedi; birkaç saniye sonra tekrar dene."); };
        listEntries(g.id).then(function (l) {
            S.entries = l;
            // katılan yokken çekiliş yapılmaz: hiçbir şey yazmadan uyar
            if (!l.length) { unwait(); window.RADialog.alert("Henüz katılan yok, çekiliş yapılamaz."); return; }
            // x: onaylamayan / iptal edilen kazananlar ("uid|isim,uid|isim"), tekrar çekilmezler
            var skip = String(g.x || "").split(",").filter(Boolean);
            if (redo === true && g.w) skip.push(g.w + "|" + String(g.wName || "").replace(/[,|]/g, " ").slice(0, 24));
            var skipU = skip.map(function (x) { return x.split("|")[0]; });
            var wonU = prevW(g).map(function (x) { return x.uid; }); if ((redo === "next" || redo === "slot") && g.w) wonU.push(g.w);
            var old = redo === "slot" ? prevW(g)[slot] : null;
            if (redo === "slot" && !old) { unwait(); S.busy = false; S.drawing = false; return; }
            if (old) skip.push(old.uid + "|" + clean(old.name));
            var pool = l.filter(function (x) { return skipU.indexOf(x.uid) < 0 && wonU.indexOf(x.uid) < 0; });
            // askıya alınmış / silinmiş hesaplar çekilmez: seçileni kontrol et, uygunsa kabul et
            function pick() {
                if (!pool.length) return Promise.resolve(null);
                var i = rnd(pool.length), w = pool[i];
                return (isM(w.uid) ? Promise.resolve("") : roleOf(w.uid)).then(function (r) { if (r === "askida" || r === "silindi") { pool = pool.filter(function (y) { return y.uid !== w.uid; }); return pick(); } return w; });
            }
            // yönetici incelemesi: "uygun değil" işaretlenenler hiç çekilmez; istenirse yalnız onaylananlar arasından
            return listBans().then(function () { return listRev(g.id, true); }).then(function (rv) {
                S.rev = rv;
                // görsel istenen çekilişte yalnız onaylananlar çekilir; reddedilen ve bekleyen asla
                pool = pool.filter(function (x) { var v = (rv[x.uid] || {}).v; return g.yt ? v === "ok" : v !== "no"; });
                // kalıcı banlılar hiç çekilmez
                pool = pool.filter(function (x) { return !(S.bans || {})[x.uid]; });
                // WhatsApp topluluğu bonusu: onaylı her topluluk +1 (biri 2×, ikisi 3×); site sahibinin ×2'si de +1 (en çok 3×)
                pool = pool.reduce(function (a, x) { for (var k = weightOf(x, rv); k > 0; k--) a.push(x); return a; }, []);
                if (!pool.length && !redo) { unwait(); window.RADialog.alert(g.yt ? "Onaylanmış katılımcı yok. Önce görselleri incele ve onayla." : "Çekilebilecek katılımcı yok."); return "stop"; }
                return pick();
            }).then(function (w) {
                if (w === "stop") return;
                if (!w && (redo === "next" || redo === "slot")) { unwait(); window.RADialog.alert("Çekilebilecek başka katılımcı kalmadı."); return; }
                var now = Date.now(), o;
                // önceki bir kazananın yerine: sıra korunur, yeni kişi onaylı sayılır; şu anki kazanan değişmez
                if (old) { var nl = prevW(g); nl[slot] = { uid: w.uid, name: w.name }; o = { wu: nl.map(function (y) { return y.uid; }).join(","), wl: nl.map(function (y) { return clean(y.name); }).join("|"), x: skip.join(",").slice(0, 20000) }; }
                else if (!w) o = { st: "empty", x: skip.join(",").slice(0, 20000), n: l.length };
                else o = { st: isM(w.uid) || w.oc ? "claimed" : "drawn", w: w.uid, wName: w.name, wAt: now, claimBy: now + CLAIM_MS + 5000, x: skip.join(",").slice(0, 20000), n: l.length, wn: wheelNames(pool, w) };
                // elle eklenen kazananın hesabı yok: onay beklenmez, teslimatı yönetici kendisi ayarlar
                // yönetimin "onaysız" seçtiği kişi de onay beklemeden kazanır (cAt == wAt)
                if (!old && w && (isM(w.uid) || w.oc)) o.cAt = now;
                if (!old && g.man) o.man = false;
                if (w && redo === "next") { o.wu = wonU.join(","); o.wl = prevW(g).map(function (x) { return x.name; }).concat([String(g.wName || "?")]).map(function (n) { return String(n).replace(/[|,]/g, " ").slice(0, 24); }).join("|"); }
                // aynı anda iki yöneticinin çekmesini önle: yazmadan hemen önce belge hâlâ aynı mı bak
                return req("/giveaways/" + g.id).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
                    var cur = d ? dec(d) : null;
                    if (!cur || cur.st !== g.st || (cur.w || "") !== (g.w || "") || (cur.wu || "") !== (g.wu || "")) { window.RADialog.alert("Çekiliş bu arada başka bir yönetici tarafından değiştirilmiş; sayfa yenileniyor."); return { ok: true, skip: 1 }; }
                    // okuma ile yazma arasında başka biri (ikinci yönetici / onaylayan kazanan) değiştirdiyse yazma
                    return patch("/giveaways/" + g.id, o, d.updateTime ? "&currentDocument.updateTime=" + encodeURIComponent(d.updateTime) : "");
                }).then(function (r) {
                    if (r.skip) return;
                    if (!r.ok) throw new Error(r.status);
                    if (old && !isM(w.uid)) patch("/users/" + w.uid + "/notifications/" + newId(), { text: "🎉 Tebrikler! “" + g.title + "” çekilişinin kazananlarından birisin (" + (slot + 1) + ". kazanan). Ödül için çekiliş sayfasını aç: rubikacademy.fun/icerikler/cekilis?id=" + g.id, ts: Date.now(), pushed: false }).catch(function () {});
                    if (o.st === "drawn") patch("/users/" + o.w + "/notifications/" + newId(), { text: "🎉 Tebrikler! “" + g.title + "” çekilişini " + (nwOf(g) > 1 ? "(" + (prevW(g).length + (redo === "next" ? 2 : 1)) + ". kazanan olarak) " : "") + "kazandın! 2 dakika içinde onaylamak için çekiliş sayfasını aç: rubikacademy.fun/icerikler/cekilis?id=" + g.id, ts: Date.now(), pushed: false }).catch(function () {});
                });
            });
        }).then(function () { S.busy = false; S.drawing = false; unwait(); return fetchOne(g.id); }, function () { S.busy = false; S.drawing = false; fail(); }).then(function () { unwait(); renderOne(); schedule(); });
    }
    var ROLE = {};
    function roleOf(uid) {
        if (ROLE[uid] !== undefined) return Promise.resolve(ROLE[uid]);
        return req("/roles/" + uid).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { var v = d ? (dec(d).role || "") : ""; ROLE[uid] = v; return v; }, function () { return ""; });
    }

    /* ---------- katılımcılar: herkese isimler, yöneticiye kontrol + çıkarma ---------- */
    function loadPeople() {
        var g = S.g; if (!g) return;
        var box = $("gwPplList"); if (!box) return;
        var paint = function (l) {
            var b = $("gwPplList"); if (!b) return;
            $("gwPplN").textContent = l.length;
            var shown = l.slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }), per = 12, pages = Math.max(1, Math.ceil(shown.length / per));
            S.pplPage = Math.min(S.pplPage || 0, pages - 1); var pg = S.pplPage;
            b.innerHTML = l.length ? shown.slice(pg * per, pg * per + per).map(function (x) {
                return '<div class="gw-prow2' + (me() && me().uid === x.uid ? ' me' : '') + '"><a' + (isM(x.uid) ? '' : ' href="/icerikler/profil?u=' + encodeURIComponent(x.uid) + '" target="_blank" rel="noopener"') + '><b class="gw-pnm">' + esc(x.name) + '</b>' + (function () { var bw = Math.min(+x.bw || 0, bonusUp(x)), n = Math.min(2, bw + (x.x2 ? 1 : 0)); return n ? '<i class="gw-star" title="Çarkta ' + (n + 1) + ' kez">' + (bw ? '⭐' : '') + '×' + (n + 1) + '</i>' : ''; })() + '</a><span>🕒 ' + esc(dtS(x.ts)) + '</span></div>';
            }).join("") : '<p class="gw-note">Henüz katılan yok. İlk sen katıl!</p>';
            var pgEl = $("gwPg"); if (!pgEl) return;
            pgEl.innerHTML = pages > 1 ? '<button type="button" data-pg="' + (pg - 1) + '"' + (pg ? '' : ' disabled') + '>‹</button>' + Array.apply(null, Array(pages)).map(function (_, i) { return i < 7 || i === pages - 1 ? '<button type="button" data-pg="' + i + '"' + (i === pg ? ' class="on"' : '') + '>' + (i + 1) + '</button>' : i === 7 ? '<span>…</span>' : ''; }).join("") + '<button type="button" data-pg="' + (pg + 1) + '"' + (pg < pages - 1 ? '' : ' disabled') + '>›</button>' : '';
            Array.prototype.forEach.call(pgEl.querySelectorAll("[data-pg]"), function (x) { x.onclick = function () { S.pplPage = +x.getAttribute("data-pg"); paint(l); }; });
        };
        if (S.entries && S.entriesFor === g.id && S.entriesN === S.count) { paint(S.entries); return; }
        // okuma tasarrufu: liste her katılımcı için 1 okuma demek. Bu tarayıcıda son 10 dakikada okunduysa
        // ve katılımcı sayısı değişmediyse önbellekten çiz; okumayı da yalnız liste ekrana yaklaşınca yap
        var ck = cacheGet("ppl:" + g.id);
        if (ck && ck.n === S.count && Date.now() - ck.t < 600000 && ck.l) { paint(ck.l); return; }
        if (EMBED) return;
        if (!S.pplSeen && window.IntersectionObserver) {
            if (S.pplObs) S.pplObs.disconnect();
            S.pplObs = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { S.pplObs.disconnect(); S.pplSeen = 1; loadPeople(); } }, { rootMargin: "400px" });
            S.pplObs.observe(box); return;
        }
        listEntries(g.id).then(function (l) {
            S.entries = l; S.entriesFor = g.id; S.entriesN = l.length; paint(l);
            cacheSet("ppl:" + g.id, { t: Date.now(), n: l.length, l: l.map(function (x) { return { uid: x.uid, name: x.name, ts: x.ts, b: x.b, b2: x.b2, x2: x.x2, m: x.m, bw: x.bw || 0 }; }) });
        }).catch(function () {
            // kota doluyken: sitedeki yedekteki son katılımcı listesi
            backup().then(function (bk) {
                var e = bk && bk._e && bk._e[g.id];
                if (e && e.length) { paint(e.map(function (x) { return { uid: x.uid, name: x.name, ts: Date.parse(x.ts) || 0, b: !!x.b }; })); if ($("gwPplN")) $("gwPplN").textContent = Math.max(S.count || 0, e.length); return; }
                var b = $("gwPplList"); if (b) b.innerHTML = '<p class="gw-note">Site şu an çok yoğun; katılımcı listesi birazdan görünecek. Katılımlar kaydediliyor.</p>';
                if ($("gwPplN")) $("gwPplN").textContent = S.count || "…";
            });
        });
    }
    function age(ms) { var d = Math.floor(ms / 86400000); return d >= 1 ? d + " gün" : Math.max(1, Math.floor(ms / 3600000)) + " sa"; }
    // Firestore toplu okuma (tek istekte 100 belgeye kadar); izin hatasında tek tek okumaya düşer
    function batchGet(paths) {
        var pre = "projects/" + cfg.projectId + "/databases/(default)/documents", out = {}, ch = [];
        for (var i = 0; i < paths.length; i += 100) ch.push(paths.slice(i, i + 100));
        return Promise.all(ch.map(function (c) {
            return req(":batchGet", { method: "POST", body: JSON.stringify({ documents: c.map(function (p) { return pre + p; }) }) })
                .then(function (r) { if (!r.ok) throw 0; return r.json(); })
                .then(function (a) { (a || []).forEach(function (x) { if (x.found) out[x.found.name.slice(pre.length)] = x.found; }); })
                .catch(function () {
                    return Promise.all(c.map(function (p) { return req(p).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d) out[p] = d; }, function () {}); }));
                });
        })).then(function () { return out; });
    }
    // Katılımcı kontrolü: bir kez yüklenen kişiler hafızada kalır; yeniden çizimde yalnız yeni katılanlar okunur
    // (Firebase okuma kotası için). "Yenile" (force) hepsini baştan okur.
    function checkPeople(force) {
        var g = S.g, box = $("gwChk"); if (!g || !box) return;
        var cached = S.chkFor === g.id && S.chk && S.entries;
        // elde bu çekilişin güncel listesi varsa (sayı değişmemiş) yeniden okuma; yalnız eksik kişileri tamamla
        var useList = cached && !force && S.entriesFor === g.id && S.entries.length === S.count;
        if (useList) { if (!(S.reuse && box.querySelector(".gw-plist"))) paintCheck(); if (S.entries.every(function (x) { return S.chk[x.uid]; })) return; }
        if (force || !cached) { S.chk = {}; S.chkFor = g.id; pfTok++; }
        if (S.chkBusy === g.id) return; S.chkBusy = g.id;
        Promise.all([useList ? S.entries : listEntries(g.id), useList ? (S.rev || {}) : listRev(g.id), useList && S.bans ? S.bans : listBans()]).then(function (res) {
            var l = res[0], out = S.chk;
            S.rev = res[1]; S.entries = l; S.entriesFor = g.id; S.entriesN = l.length; S.bans = res[2] || S.bans || {};
            if (S.mgr) l.forEach(function (x) { if (!x.m && (+x.bw || 0) !== bonusCnt(x)) syncBw(x.uid); });
            var need = l.filter(function (x) { if (x.m) out[x.uid] = { u: null, role: "", st: {}, proofs: [], pts: 0, m: 1 }; return !x.m && !out[x.uid]; });
            // 1) profiller ve roller (küçük): hemen çiz  2) görseller (büyük, base64) küçük gruplar halinde,
            // önce incelenmemiş kişiler; her grup gelince çizilir. Eskiden hepsi tek seferde bekleniyordu:
            // görseller hep birlikte, geç geliyordu ve bu arada "Görsel yok" yazıyordu.
            var paths = [], withProof = !!(g.yt || g.wa);
            need.forEach(function (x) { paths.push("/users/" + x.uid); if (ROLE[x.uid] === undefined) paths.push("/roles/" + x.uid); });
            return (paths.length ? batchGet(paths) : Promise.resolve({})).then(function (d) {
                need.forEach(function (x) {
                    var ud = d["/users/" + x.uid], u = ud ? dec(ud) : null, st = {};
                    if (ROLE[x.uid] === undefined) { var rd = d["/roles/" + x.uid]; ROLE[x.uid] = rd ? (dec(rd).role || "") : ""; }
                    try { st = u && u.stats ? JSON.parse(u.stats) : {}; } catch (e) {}
                    out[x.uid] = { u: u, role: ROLE[x.uid], st: st || {}, proofs: [], pts: 0, pl: withProof ? 0 : 1 };
                });
                S.chkBusy = null; if (S.g && S.g.id === g.id) paintCheck();
                if (withProof && need.length) loadProofs(g, need.slice().sort(function (a, b) { return (revOf(a.uid) ? 1 : 0) - (revOf(b.uid) ? 1 : 0) || (b.ts || 0) - (a.ts || 0); }), out);
            });
        }).catch(function () { S.chkBusy = null; if (!S.chk || !Object.keys(S.chk).length) box.innerHTML = '<h4>🔍 Katılımcı kontrolü</h4><p class="gw-note">Yüklenemedi. <button type="button" class="btn sm" id="gwReChk2">↻ Tekrar dene</button></p>'; if ($("gwReChk2")) $("gwReChk2").onclick = function () { checkPeople(true); }; });
    }
    var pfTok = 0, pfPaintT = 0;
    function loadProofs(g, list, out) {
        var tok = ++pfTok, CH = 6, chunks = [];
        for (var i = 0; i < list.length; i += CH) chunks.push(list.slice(i, i + CH));
        function repaint(uids) {
            // inceleme penceresinde şu an gösterilen kişinin görseli geldiyse pencereyi tazele
            if (S.rvCur && uids.indexOf(S.rvCur) >= 0 && S.rvShow && $("gwRvOk")) S.rvShow();
            // listeyi baştan çizme (kaydırma en üste atıyordu): yalnız gelen kişilerin küçük görselini yerinde güncelle
            var box = $("gwChk"); if (!box) return;
            uids.forEach(function (u) { var b = box.querySelector('[data-proof="' + u + '"]'); if (b) b.innerHTML = thumbHtml(u); });
        }
        function next() {
            if (tok !== pfTok || !chunks.length) { if (tok === pfTok && S.g && S.g.id === g.id) paintCheck(); return Promise.resolve(); }
            var c = chunks.shift();
            return batchGet(c.map(function (x) { return "/giveaways/" + g.id + "/proof/" + x.uid; })).then(function (d) {
                if (tok !== pfTok) return;
                c.forEach(function (x) { var pd = d["/giveaways/" + g.id + "/proof/" + x.uid]; pd = pd ? dec(pd) : {}; var o = out[x.uid]; if (!o) return; o.proofs = PF.map(function (k) { return pd[k] || ""; }); o.pts = pd.ts || 0; o.pl = 1; });
                repaint(c.map(function (x) { return x.uid; }));
            }, function () { c.forEach(function (x) { if (out[x.uid]) out[x.uid].pl = 1; }); }).then(next);
        }
        // aynı anda 3 grup
        next(); next(); next();
    }
    function thumbHtml(uid) {
        var prs = (((S.chk || {})[uid] || {}).proofs || []).filter(Boolean);
        return prs.length ? '<img src="' + prs[0] + '" alt="" loading="lazy" decoding="async">' + (prs.length > 1 ? '<i>' + prs.length + '</i>' : '') : proofLoading(uid) ? '<span class="gw-pld" aria-label="Yükleniyor"></span>' : '📷';
    }
    function proofLoading(uid) { var c = (S.chk || {})[uid]; return !!(c && c.pl === 0); }
    // ---------- 🖼️ Aynı görsel kontrolü ----------
    // Herkes aynı kanala abone olduğu için ekran görüntüleri birbirine çok benzer; bu yüzden "benzer" değil
    // "birebir aynı görsel" aranır (birinin görselini başkasının yüklemesi, aynı görseli iki kanala koyma):
    //  1) dosya aynen aynıysa kesin
    //  2) değilse ön eleme: en-boy oranı (ekran şekli) + 25×50 genel ızgara + üst şerit (saat, pil, bildirim
    //     simgeleri, profil resmi) küçük karelerle; yalnız bunlardan geçen çiftler
    //  3) piksel piksel, küçültmeden (küçük olanın kendi çözünürlüğünde, 3×3 yumuşatılmış) karşılaştırılır.
    //     Saat 1 dakika farklıysa (16:06 ↔ 18:56 gibi çok benzeyen rakamlar dahil), pil %1 farklıysa, profil resmi
    //     ya da bildirim simgesi farklıysa en az bir pikselde büyük parlaklık farkı çıkar (denemede normal saat/pil
    //     ≥ 111; soluk gri yazıda 8↔9 bile 52) → aynı sayılmaz. Yalnız rengi değişen (profil resmi) için renk farkı.
    //     Yeniden kaydedilmiş / WhatsApp'tan geçmiş / küçültülmüş kopyada yalnız sıkıştırma gürültüsü kalır (≤ 41).
    //     Sınır 45 (renk 90): şüphede "farklı" der; çok bozulmuş bir kopya kaçabilir ama farklı ekran "aynı" çıkmaz.
    //     Küçültünce ince çizgiler silikleştiği için küçültme yapılmaz.
    // Kimse kendiliğinden çıkarılmaz: yalnız işaret konur, yönetici görselleri yan yana görüp karar verir.
    var TWF = new Map(), TWP = new Map(), twTok = 0, twSig = "";
    function twDraw(im, W, H) {
        var c = document.createElement("canvas"); c.width = W; c.height = H;
        var x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
        x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(im, 0, 0, W, H);
        return x.getImageData(0, 0, W, H).data;
    }
    // kutu ortalaması: (x0,y0,w,h) bölgesini cols×rows kareye böl; ch=1 gri, ch=3 renkli
    function twBox(d, W, x0, y0, w, h, cols, rows, ch) {
        var o = new Float32Array(cols * rows * ch);
        for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
            var xa = x0 + Math.floor(c * w / cols), xb = Math.max(xa + 1, x0 + Math.floor((c + 1) * w / cols)), ya = y0 + Math.floor(r * h / rows), yb = Math.max(ya + 1, y0 + Math.floor((r + 1) * h / rows));
            var s0 = 0, s1 = 0, s2 = 0, n = (xb - xa) * (yb - ya);
            for (var y = ya; y < yb; y++) for (var x = xa; x < xb; x++) { var k = (y * W + x) * 4; s0 += d[k]; s1 += d[k + 1]; s2 += d[k + 2]; }
            var q = (r * cols + c) * ch;
            if (ch === 1) o[q] = (0.299 * s0 + 0.587 * s1 + 0.114 * s2) / n; else { o[q] = s0 / n; o[q + 1] = s1 / n; o[q + 2] = s2 / n; }
        }
        return o;
    }
    // 3×3 yumuşatma, yalnız ilk "rows" satır: sıkıştırma gürültüsü azalır, yazı/simge farkı kalır. ch: 3 renkli, 1 gri
    function twBlur(d, W, H, rows, ch) {
        var b = new Uint8ClampedArray(W * rows * ch);
        for (var y = 0; y < rows; y++) for (var x = 0; x < W; x++) {
            var r = 0, g = 0, bl = 0, n = 0;
            for (var yy = Math.max(0, y - 1); yy <= Math.min(H - 1, y + 1); yy++) for (var xx = Math.max(0, x - 1); xx <= Math.min(W - 1, x + 1); xx++) { var q = (yy * W + xx) * 4; r += d[q]; g += d[q + 1]; bl += d[q + 2]; n++; }
            var o = (y * W + x) * ch;
            if (ch === 1) b[o] = (0.299 * r + 0.587 * g + 0.114 * bl) / n; else { b[o] = r / n; b[o + 1] = g / n; b[o + 2] = bl / n; }
        }
        return b;
    }
    // kopya ölçütü: hiçbir pikselde parlaklık farkı 45'e, renk kanalı farkı 90'a ulaşmaz (ch: 1 gri, 3 renkli)
    function twDiff(pa, pb, ch) {
        if (!pa || !pb || pa.length !== pb.length) return false;
        if (ch === 1) { for (var i = 0; i < pa.length; i++) if (Math.abs(pa[i] - pb[i]) >= 45) return false; return true; }
        for (var j = 0; j < pa.length; j += 3) {
            var r = pa[j] - pb[j], g = pa[j + 1] - pb[j + 1], b = pa[j + 2] - pb[j + 2];
            if (Math.abs(0.299 * r + 0.587 * g + 0.114 * b) >= 45 || Math.abs(r) >= 90 || Math.abs(g) >= 90 || Math.abs(b) >= 90) return false;
        }
        return true;
    }
    function twImg(src) { return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im.naturalWidth && im.naturalHeight ? im : null); }; im.onerror = function () { res(null); }; im.src = src; }); }
    // görselin izi (önbellekli): oran, genel ızgara, üst şerit
    function twFp(src) {
        if (TWF.has(src)) return Promise.resolve(TWF.get(src));
        return twImg(src).then(function (im) {
            var f = null;
            try {
                if (im) {
                    var w = im.naturalWidth, h = im.naturalHeight, W = 240, H = Math.max(40, Math.min(1100, Math.round(W * h / w))), d = twDraw(im, W, H), sh = Math.max(9, Math.round(H * 0.12));
                    f = { w: w, h: h, r: w / h, g: twBox(d, W, 0, 0, W, H, 25, 50, 1), t: twBox(d, W, 0, 0, W, sh, 80, Math.max(3, Math.round(sh / 3)), 3) };
                    // üst şerit kendi çözünürlüğünde, gri (bellek az): saat / pil farkı burada hızlıca elenir
                    f.p = twBlur(twDraw(im, w, h), w, h, Math.max(8, Math.round(h * 0.12)), 1);
                }
            } catch (e) { f = null; }
            TWF.set(src, f); return f;
        });
    }
    // ön eleme: aynı ekran şekli, genel görünüm ve üst şerit neredeyse aynı mı
    function twNear(a, b) {
        if (Math.abs(a.r - b.r) > 0.012 * Math.max(a.r, b.r) || a.t.length !== b.t.length) return false;
        var s = 0, lim = 4 * a.g.length, i;
        for (i = 0; i < a.g.length; i++) { s += Math.abs(a.g[i] - b.g[i]); if (s > lim) return false; }
        for (i = 0; i < a.t.length; i++) if (Math.abs(a.t[i] - b.t[i]) > 70) return false;
        // genişlikleri aynıysa (aynı model telefon) üst şeridi küçültmeden karşılaştır (tam karşılaştırmayla aynı ölçüt)
        return a.w !== b.w || a.p.length !== b.p.length || twDiff(a.p, b.p, 1);
    }
    // piksel düzeyi (renkli, 3×3 yumuşatılmış); son 8 görsel bellekte tutulur
    function twPix(src, W, H) {
        var k = W + "x" + H + "|" + src;
        if (TWP.has(k)) { var v = TWP.get(k); TWP.delete(k); TWP.set(k, v); return Promise.resolve(v); }
        return twImg(src).then(function (im) {
            var b = null;
            try {
                if (im) {
                    b = twBlur(twDraw(im, W, H), W, H, H, 3);
                }
            } catch (e) { b = null; }
            TWP.set(k, b); if (TWP.size > 8) TWP.delete(TWP.keys().next().value);
            return b;
        });
    }
    // iki görsel birebir aynı mı (kopya), tüm görsel piksel piksel
    function twSame(a, b) {
        var fa = TWF.get(a), fb = TWF.get(b); if (!fa || !fb) return Promise.resolve(false);
        var W = Math.min(fa.w, fb.w), H = fa.w === fb.w && fa.h === fb.h ? fa.h : Math.round(W * (1 / fa.r + 1 / fb.r) / 2);
        return twPix(a, W, H).then(function (pa) { return twPix(b, W, H).then(function (pb) {
            return twDiff(pa, pb, 3);
        }); });
    }
    function twSlot(g, s) { var c = chans(g), w = waList(g); return s < 2 ? "📺 " + ((c[s] || {}).name || "Kanal " + (s + 1)) : "⭐ " + ((w[s - 2] || {}).name || "WhatsApp"); }
    function twStat(t) { S.twSt = t; var e = $("gwTwSt"); if (e) { e.textContent = t; e.hidden = !t; } }
    // tüm katılımcıların görsellerini tara; sonuç: S.twin[uid] = [{ s, o, os, ex }], S.twinG = gruplar
    function twScan(g) {
        if (!S.mgr || !g || !(g.yt || g.wa) || !S.chk || S.chkFor !== g.id) return;
        var items = [], keys = [], wait = 0;
        (S.entries || []).forEach(function (x) {
            var c = S.chk[x.uid]; if (!c || x.m) return; if (c.pl === 0) wait = 1;
            (c.proofs || []).forEach(function (src, s) { if (src && /^data:image\//.test(src)) { items.push({ uid: x.uid, s: s, src: src }); keys.push(x.uid + s + ":" + src.length); } });
        });
        if (wait) { twStat("🖼️ Görseller yükleniyor, sonra karşılaştırılacak…"); return; }
        var sig = g.id + "|" + items.length + "|" + h5(keys.join(","));
        if (sig === twSig) return; twSig = sig;
        var tok = ++twTok, i = 0, t0 = 0;
        var found = [], cand = [], a = 0; // fps() görsel yoksa near()'ı hemen çağırır: önce tanımlanmalı
        // 1) izler (görsel başına bir kez, sonra önbellekten)
        (function fps() {
            if (tok !== twTok) return;
            if (i >= items.length) return near();
            var it = items[i++];
            twFp(it.src).then(function (f) { it.f = f; if (i % 8 === 0 || i === items.length) twStat("🖼️ Görseller karşılaştırılıyor… " + i + "/" + items.length); setTimeout(fps, 0); });
        })();
        // 2) çiftler: birebir aynı dosya → kesin; değilse ön eleme (sayfayı kilitlememek için parça parça)
        function near() {
            if (tok !== twTok) return;
            t0 = Date.now();
            for (; a < items.length; a++) {
                if (Date.now() - t0 > 30) { twStat("🖼️ Görseller karşılaştırılıyor… " + Math.round(100 * a / items.length) + "%"); setTimeout(near, 0); return; }
                for (var b = a + 1; b < items.length; b++) {
                    var p = items[a], q = items[b]; if (p.uid === q.uid && p.s === q.s) continue;
                    if (p.src === q.src) found.push([p, q, 1]); else if (p.f && q.f && twNear(p.f, q.f)) cand.push([p, q]);
                }
            }
            pix(0);
        }
        // 3) ön elemeden geçenler piksel piksel
        function pix(k) {
            if (tok !== twTok) return;
            if (k >= cand.length) return done();
            if (k % 5 === 0) twStat("🖼️ Benzer görseller inceleniyor… " + k + "/" + cand.length);
            twSame(cand[k][0].src, cand[k][1].src).then(function (y) { if (y) found.push([cand[k][0], cand[k][1], 0]); setTimeout(function () { pix(k + 1); }, 0); });
        }
        function done() {
            var tw = {}, par = {}, key = function (it) { return it.uid + "#" + it.s; };
            var find = function (u) { while (par[u] && par[u] !== u) u = par[u]; return u; };
            found.forEach(function (f) {
                var p = f[0], q = f[1];
                (tw[p.uid] = tw[p.uid] || []).push({ s: p.s, o: q.uid, os: q.s, ex: f[2] });
                (tw[q.uid] = tw[q.uid] || []).push({ s: q.s, o: p.uid, os: p.s, ex: f[2] });
                par[key(p)] = par[key(p)] || key(p); par[key(q)] = par[key(q)] || key(q); par[find(key(q))] = find(key(p));
            });
            var gr = {}; items.forEach(function (it) { if (par[key(it)]) (gr[find(key(it))] = gr[find(key(it))] || []).push(it); });
            S.twin = tw; S.twinG = Object.keys(gr).map(function (k) { return gr[k]; });
            S.twinFor = g.id;
            // eski görsellerin izlerini bellekten at
            var live = {}; items.forEach(function (it) { live[it.src] = 1; }); TWF.forEach(function (v, k) { if (!live[k]) TWF.delete(k); });
            twStat(found.length ? "" : "🖼️ Görseller karşılaştırıldı: aynı görsel yok ✓");
            if (S.g && S.g.id === g.id) paintCheck();
        }
    }
    // bir kişinin "aynı görsel" eşleşmeleri (çıkarılmış kişiler hariç)
    function twinsOf(uid, all) {
        if (!S.twin || !S.g || S.twinFor !== S.g.id) return [];
        var on = {}; (all || S.entries || []).forEach(function (y) { on[y.uid] = y; });
        return (S.twin[uid] || []).filter(function (t) { return on[t.o]; });
    }
    // inceleme penceresinde: eşleşen görseller küçük olarak (kimin, hangi görseli)
    function twRevHtml(x, all) {
        var tw = twinsOf(x.uid, all); if (!tw.length) return "";
        var on = {}; (all || []).forEach(function (y) { on[y.uid] = y; });
        return '<div class="gw-rvtw"><b>🖼️ Bu kişinin görselinin birebir aynısı başka yerde de yüklenmiş:</b><div class="gw-twims">' + tw.map(function (t) {
            var src = (((S.chk || {})[t.o] || {}).proofs || [])[t.os];
            return '<figure>' + (src ? '<img src="' + src + '" alt="">' : '') + '<figcaption><b>' + esc(t.o === x.uid ? "Kendi görseli" : (on[t.o] || {}).name || "?") + '</b>' + esc(twSlot(S.g, t.os)) + ' = bunun ' + esc(twSlot(S.g, t.s).replace(/^\S+ /, "")) + ' görseli' + (t.ex ? ' (dosya aynı)' : '') + '</figcaption></figure>';
        }).join("") + '</div></div>';
    }
    function twFlags(x, all) {
        var by = {}, on = {}; (all || []).forEach(function (y) { on[y.uid] = y; });
        twinsOf(x.uid, all).forEach(function (t) { (by[t.s] = by[t.s] || []).push(t); });
        return Object.keys(by).map(function (s) {
            var ts = by[s], self = ts.filter(function (t) { return t.o === x.uid; }), oth = ts.filter(function (t) { return t.o !== x.uid; });
            var parts = oth.map(function (t) { return (on[t.o] || {}).name || "?"; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
            return ["bad", "🖼️ " + twSlot(S.g, +s).replace(/^\S+ /, "") + " görseli aynı: " + (parts.length ? parts.join(", ") : "") + (self.length ? (parts.length ? " · " : "") + "kendi " + self.map(function (t) { return twSlot(S.g, t.os).replace(/^\S+ /, ""); }).join(", ") + " görseliyle" : "")];
        });
    }
    function flagsOf(x, all) {
        var c = (S.chk || {})[x.uid] || {}, u = c.u, f = [];
        if (x.m) return [["star", isM(x.uid) ? "✋ Elle eklendi (hesapsız)" : "✋ Elle eklendi"]].concat(x.x2 ? [["star", "×2 şans"]] : []);
        if (x.x2) f.push(["star", "×2 şans (site sahibi verdi)"]);
        if (c.role === "askida" || c.role === "silindi") f.push(["bad", "⛔ Askıda: çekilmez"]);
        var bn = banOf(x); if (bn) f.push(["bad", bn.self ? "⛔ Kalıcı banlı: çekilmez" : bn.dev ? "⛔ Banlı kişinin cihazından (" + (bn.b.name || "?") + ")" : "⛔ Banlı kişiyle aynı cihaz izi (" + (bn.b.name || "?") + ")"]);
        if (S.g && S.g.yt && S.chk && c.pl !== 0) chans(S.g).forEach(function (ch, i) { if (!(c.proofs || [])[i]) f.push(["bad", "📸 " + ch.name + " görseli yok"]); });
        if (devOf(x)) { var n = all.filter(function (y) { return devOf(y) === devOf(x); }).length; if (n > 1) f.push(["bad", "📱 Aynı cihaz ×" + n]); }
        twFlags(x, all).forEach(function (t) { f.push(t); });
        (S.maybe || []).forEach(function (grp) { if (grp.some(function (y) { return y.uid === x.uid; })) f.push(["warn", "🧩 Muhtemelen aynı kişi: " + grp.filter(function (y) { return y.uid !== x.uid; }).map(function (y) { return y.name; }).join(", ")]); });
        var nm = String(x.name || "").toLocaleLowerCase("tr").trim(), sn = all.filter(function (y) { return String(y.name || "").toLocaleLowerCase("tr").trim() === nm; }).length;
        if (sn > 1) f.push(["warn", "👯 Aynı isim ×" + sn]);
        if (changedAfter(x.uid)) f.unshift(["new", "🔄 Görselini güncelledi"]);
        [0, 1].forEach(function (i) {
            if (!hasBk(x, i)) return; var v = revB(x.uid, BK[i]), nm = waList(S.g)[i].name;
            f.push([v === "no" ? "bad" : "star", "⭐ " + nm + ": " + (v === "no" ? "bonus geçersiz" : v === "ok" ? "bonus onaylı" : "bonus bekliyor")]);
        });
        if (bonusUp(x)) f.push(["star", "🎡 Çarkta " + weightOf(x) + "×"]);
        if (!u) f.push(["warn", "❓ Profil yok"]);
        else {
            // gerçek hesap açılış tarihi varsa o, yoksa profil kaydı
            var cr0 = createdOf(x.uid) || u.joined;
            if (cr0 && x.ts && x.ts - cr0 < 3 * 86400000) f.push(["warn", "🆕 Yeni hesap (" + age(Math.max(0, x.ts - cr0)) + ")"]);
            var act = (+c.st.known || 0) + (+c.st.solves || 0) + (c.st.comp && c.st.comp.length ? c.st.comp.length : 0);
            if (!act) f.push(["warn", "💤 Sitede etkinliği yok"]);
        }
        return f;
    }
    // Katılımcı arama: listeyi yeniden çizmeden satırları gizler/gösterir
    function applyFind(box) {
        var q = String(S.q || "").toLocaleLowerCase("tr").trim(), shown = 0;
        Array.prototype.forEach.call(box.querySelectorAll(".gw-prow[data-q]"), function (r) { var on = !q || r.getAttribute("data-q").indexOf(q) >= 0; r.hidden = !on; if (on) shown++; });
        var c = box.querySelector(".gw-findn"); if (c) c.textContent = q ? shown + " sonuç" : "";
    }
    function paintCheck() {
        var g = S.g, box = $("gwChk"); if (!g || !box) return;
        // yeniden çizimde kaydırma yeri, arama ve odak korunur
        var pl0 = box.querySelector(".gw-plist"), st0 = pl0 ? pl0.scrollTop : 0, wy = window.scrollY, fq = document.activeElement && document.activeElement.id === "gwFind";
        var l = S.entries || [], tab = S.tab || "all";
        var nd = notDup(g.id); S.maybe = maybeSame(l).filter(function (a) { return !nd[grpKey(a)]; });
        var rows = l.map(function (x) { return { x: x, f: flagsOf(x, l).filter(function (t) { return t[0] !== "star"; }), s: flagsOf(x, l).filter(function (t) { return t[0] === "star"; }), v: revOf(x.uid) }; });
        var n = { all: rows.length, wait: 0, ok: 0, no: 0, sus: 0, wa: 0, wawait: 0 };
        rows.forEach(function (r) { n[r.v || "wait"]++; if (r.f.some(function (t) { return t[0] !== "new"; })) n.sus++; if (bonusUp(r.x)) { n.wa++; if ([0, 1].some(function (i) { return hasBk(r.x, i) && !revB(r.x.uid, BK[i]); })) n.wawait++; } });
        var groups = {}; l.forEach(function (x) { if (devOf(x)) (groups[devOf(x)] = groups[devOf(x)] || []).push(x); });
        var maybe = S.maybe, maybeN = maybe.reduce(function (n, a) { return n + a.length - 1; }, 0);
        var twN = l.filter(function (x) { return twinsOf(x.uid, l).length; }).length;
        var extra = [], dupG = []; Object.keys(groups).forEach(function (d) { var a = groups[d].slice().sort(function (p, q) { return (p.ts || 0) - (q.ts || 0); }); extra = extra.concat(a.slice(1));
            if (a.length > 1) dupG.push(a); });
        var list = rows.filter(function (r) { return tab === "all" || (tab === "sus" ? r.f.some(function (t) { return t[0] !== "new"; }) : tab === "wa" ? bonusUp(r.x) > 0 : (r.v || "wait") === tab); })
            // bekleyenler önce; onlar içinde görselini güncelleyen ve en yeni katılan en üstte
            .sort(function (a, b) { return (a.v ? 1 : 0) - (b.v ? 1 : 0) || (changedAfter(b.x.uid) ? 1 : 0) - (changedAfter(a.x.uid) ? 1 : 0) || (b.x.ts || 0) - (a.x.ts || 0); });
        if ($("gwmOk")) $("gwmOk").textContent = n.ok + "/" + n.all;
        var TABS = [["all", "Tümü"], ["wait", "⏳ Bekleyen"], ["ok", "✅ Onaylı"], ["no", "❌ Uygun değil"]].concat(g.wa ? [["wa", "💬 WhatsApp"]] : []).concat([["sus", "⚠️ İşaretli"]]);
        var ST = { ok: '<span class="gw-rvst ok">✅ Onaylı</span>', no: '<span class="gw-rvst no">❌ Uygun değil</span>', "": '<span class="gw-rvst">⏳ Bekliyor</span>' };
        box.innerHTML = '<h4>🔍 Katılımcılar ve görseller <span class="gw-sub">' + n.all + ' kişi</span></h4>' +
            (n.all && (g.yt || g.wa) ? '<div class="gw-rvgos">' + (g.yt ? '<button type="button" class="btn primary gw-big gw-rvgo" id="gwRev">📺 YouTube görselleri<small>' + (n.wait ? n.wait + ' bekleyen' : 'hepsi incelendi ✓') + '</small></button>' : '') +
                (g.wa ? '<button type="button" class="btn gw-big gw-rvgo gw-rvwa" id="gwRevWa">💬 WhatsApp görselleri<small>' + (n.wa ? (n.wawait ? n.wawait + ' bekleyen · ' : 'hepsi incelendi ✓ · ') + n.wa + ' kişi' : 'henüz yükleyen yok') + '</small></button>' : '') + '</div>' : '') +
            '<div class="gw-tabs">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '"' + (tab === t[0] ? ' class="on"' : '') + '>' + t[1] + ' <b>' + n[t[0]] + '</b></button>'; }).join("") + '</div>' +
            '<div class="gw-mrow">' + (extra.length || maybeN ? '<button type="button" class="btn sm gw-del" id="gwDupOut">📱 Aynı kişi kontrolü (' + (extra.length + maybeN) + ')</button>' : '') +
            (twN ? '<button type="button" class="btn sm gw-del" id="gwTwOut">🖼️ Aynı görsel (' + twN + ' kişi)</button>' : '') +
            '<button type="button" class="btn sm" id="gwBans">⛔ Banlılar (' + Object.keys(S.bans || {}).length + ')</button>' +
            '<button type="button" class="btn sm" id="gwReChk">↻ Yenile</button></div>' +
            ((g.yt || g.wa) && n.all ? '<p class="gw-note gw-twst" id="gwTwSt"' + (S.twSt ? '' : ' hidden') + '>' + esc(S.twSt || "") + '</p>' : '') +
            '<div class="gw-find"><input type="search" id="gwFind" placeholder="🔍 Katılımcı ara (ad)…" autocomplete="off" value="' + esc(S.q || "") + '"><span class="gw-findn"></span></div>' +
            '<div class="gw-plist">' + (list.map(function (r) {
                var x = r.x, prs = (((S.chk || {})[x.uid] || {}).proofs || []).filter(Boolean), vb = revB(x.uid) || revB(x.uid, "b2"), any = r.v || vb, wt = weightOf(x);
                var stt = r.v === "ok" ? '<b class="ok">✅ Onaylı</b>' : r.v === "no" ? '<b class="no">❌ Uygun değil</b>' : '<b>⏳ Bekliyor</b>';
                var upd = r.f.some(function (t) { return t[0] === "new"; }), ff = r.f.filter(function (t) { return t[0] !== "new"; });
                var warn = ff.map(function (t) { return t[1]; }), bad = ff.some(function (t) { return t[0] === "bad"; });
                return '<div class="gw-prow' + (r.v === "ok" ? " okd" : r.v === "no" ? " nod" : "") + '" data-q="' + esc(String(x.name || "").toLocaleLowerCase("tr") + " " + x.uid.toLowerCase()) + '">' +
                    '<button type="button" class="gw-pth" data-proof="' + esc(x.uid) + '" title="Görselleri incele">' + thumbHtml(x.uid) + '</button>' +
                    '<div class="gw-pn"><div class="gw-pl1"><a' + (isM(x.uid) ? '' : ' href="/icerikler/profil?u=' + encodeURIComponent(x.uid) + '" target="_blank" rel="noopener"') + '>' + esc(x.name) + '</a>' + (x.m ? '<i class="gw-star" title="' + (isM(x.uid) ? "Elle eklendi (hesapsız)" : "Elle eklendi") + '">✋</i>' : '') + '</div>' +
                    '<div class="gw-pl2">' + stt + (x.x2 ? '<i class="gw-star" title="Site sahibi verdi">×2</i>' : '') + (x.oc ? '<i class="gw-star" title="Kazanırsa onay beklenmez">⚡</i>' : '') + (bonusUp(x) ? '<i class="gw-star" title="WhatsApp bonusu: ' + bonusUp(x) + ' görsel, ' + bonusCnt(x) + ' onaylı">⭐' + bonusCnt(x) + '/' + bonusUp(x) + '</i>' : '') + (wt > 1 ? '<i class="gw-star" title="Çarkta ' + wt + ' kez">🎡×' + wt + '</i>' : '') + (upd ? '<span class="new">🔄 Görselini güncelledi</span>' : '') + (warn.length ? '<span class="' + (bad ? "bad" : "warn") + '" title="' + esc(warn.join(" · ")) + '">⚠️ ' + esc(warn.join(" · ")) + '</span>' : '') + '</div></div>' +
                    // görünür: yalnız ✓ / ✗ ve "⋯"; seyrek işlemler "⋯" ile satırın altında açılır
                    '<div class="gw-pact">' + (x.m ? '' : '<div class="gw-okno"><button type="button" class="gw-qb ok' + (r.v === "ok" ? " on" : "") + '" data-rv="ok" data-u="' + esc(x.uid) + '" title="Onayla" aria-label="Onayla">✓</button><button type="button" class="gw-qb no' + (r.v === "no" ? " on" : "") + '" data-rv="no" data-u="' + esc(x.uid) + '" title="Uygun değil" aria-label="Uygun değil">✗</button></div>') +
                    '<button type="button" class="gw-qb more" data-more title="Diğer işlemler" aria-label="Diğer işlemler" aria-expanded="false">⋯</button></div>' +
                    '<div class="gw-pmore">' + (isOwner() ? '<button type="button" class="gw-mb' + (x.x2 ? " on" : "") + '" data-x2="' + esc(x.uid) + '">×2 ' + (x.x2 ? "şansı kaldır" : "şans ver") + '</button><button type="button" class="gw-mb' + (x.oc ? " on" : "") + '" data-oc="' + esc(x.uid) + '">⚡ ' + (x.oc ? "Onaysızı kaldır" : "Onaysız kazansın") + '</button>' : '') +
                    (!x.m && any ? '<button type="button" class="gw-mb" data-rst="' + esc(x.uid) + '">↺ Beklemeye al</button>' : '') +
                    '<button type="button" class="gw-mb del" data-out="' + esc(x.uid) + '">🗑 Çıkar</button>' + (x.m ? '' : '<button type="button" class="gw-mb del" data-ban="' + esc(x.uid) + '">⛔ Kalıcı banla</button>') + '</div></div>';
            }).join("") || '<p class="gw-note">' + (n.all ? "Bu bölümde kimse yok." : "Henüz katılımcı yok.") + '</p>') + '</div>';
        var pl1 = box.querySelector(".gw-plist"); if (pl1) pl1.scrollTop = st0;
        if (Math.abs(window.scrollY - wy) > 2) window.scrollTo(0, wy);
        var fi = $("gwFind");
        if (fi) { fi.oninput = function () { S.q = fi.value; applyFind(box); if (pl1) pl1.scrollTop = 0; }; if (fq) { fi.focus(); try { fi.setSelectionRange(fi.value.length, fi.value.length); } catch (e) {} } }
        applyFind(box);
        Array.prototype.forEach.call(box.querySelectorAll("[data-more]"), function (b) {
            b.onclick = function () {
                var row = b.closest(".gw-prow"), on = !row.classList.contains("more");
                Array.prototype.forEach.call(box.querySelectorAll(".gw-prow.more"), function (o) { o.classList.remove("more"); var mb = o.querySelector("[data-more]"); if (mb) mb.setAttribute("aria-expanded", "false"); });
                row.classList.toggle("more", on); b.setAttribute("aria-expanded", on ? "true" : "false");
            };
        });
        Array.prototype.forEach.call(box.querySelectorAll("[data-tab]"), function (b) { b.onclick = function () { S.tab = b.getAttribute("data-tab"); paintCheck(); }; });
        Array.prototype.forEach.call(box.querySelectorAll("[data-proof]"), function (b) { b.onclick = function () { review(b.getAttribute("data-proof")); }; });
        Array.prototype.forEach.call(box.querySelectorAll("[data-x2]"), function (b) {
            b.onclick = function () {
                var uid = b.getAttribute("data-x2"), x = l.filter(function (y) { return y.uid === uid; })[0]; if (!x) return;
                var v = !x.x2; b.disabled = true;
                patch("/giveaways/" + g.id + "/e/" + uid, { x2: v }, "&currentDocument.exists=true").then(function (r) { if (!r.ok) throw 0; x.x2 = v; paintCheck(); }).catch(function () { b.disabled = false; window.RADialog.alert("Kaydedilemedi."); });
            };
        });
        Array.prototype.forEach.call(box.querySelectorAll("[data-oc]"), function (b) {
            b.onclick = function () {
                var uid = b.getAttribute("data-oc"), x = l.filter(function (y) { return y.uid === uid; })[0]; if (!x) return;
                var v = !x.oc; b.disabled = true;
                patch("/giveaways/" + g.id + "/e/" + uid, { oc: v }, "&currentDocument.exists=true").then(function (r) { if (!r.ok) throw 0; x.oc = v; paintCheck(); }).catch(function () { b.disabled = false; window.RADialog.alert("Kaydedilemedi."); });
            };
        });
        Array.prototype.forEach.call(box.querySelectorAll("[data-rst]"), function (b) { b.onclick = function () { clearRev(b.getAttribute("data-rst")); paintCheck(); }; });
        Array.prototype.forEach.call(box.querySelectorAll("[data-rv]"), function (b) {
            b.onclick = function () { var u = b.getAttribute("data-u"), v = b.getAttribute("data-rv"); if (revOf(u) === v) clearRev(u); else setRev(u, v); paintCheck(); };
        });
        if ($("gwRev")) $("gwRev").onclick = function () { review(null, "yt"); };
        if ($("gwRevWa")) $("gwRevWa").onclick = function () { review(null, "wa"); };
        $("gwReChk").onclick = function () { this.disabled = true; this.textContent = "Yenileniyor…"; checkPeople(true); };
        if ($("gwDupOut")) $("gwDupOut").onclick = function () { dupBox(g, dupG, maybe); };
        if ($("gwTwOut")) $("gwTwOut").onclick = function () { dupBox(g, [], [], true); };
        setTimeout(function () { twScan(g); }, 0);
        if ($("gwBans")) $("gwBans").onclick = function () { bansBox(); };
        Array.prototype.forEach.call(box.querySelectorAll("[data-ban]"), function (b) { b.onclick = function () { banUser(l.filter(function (y) { return y.uid === b.getAttribute("data-ban"); })[0]); }; });
        Array.prototype.forEach.call(box.querySelectorAll("[data-out]"), function (b) {
            b.onclick = function () {
                var uid = b.getAttribute("data-out"), x = l.filter(function (y) { return y.uid === uid; })[0];
                window.RADialog.confirm((x ? x.name : "Bu kişi") + " çekilişten çıkarılsın mı?", { ok: "Çıkar", danger: true }).then(function (y) { if (y) removeMany([uid]); });
            };
        });
    }
    // inceleme penceresi açıkken klavye: 1 = uygun değil, 2 = onayla, boşluk = atla, Esc = kapat
    document.addEventListener("keydown", function (e) {
        var m = $("gwModal"); if (!m || !m.classList.contains("open") || !$("gwRvOk") || e.ctrlKey || e.metaKey || e.altKey) return;
        if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) return;
        var id = e.key === "1" ? "gwRvNo" : e.key === "2" ? "gwRvOk" : e.key === " " ? "gwRvSkip" : e.key === "Escape" ? "gwRvX" : "";
        if (!id || !$(id)) return; e.preventDefault(); if (e.repeat) return; $(id).click();
    });
    // görselleri sırayla incele: büyük görseller, Onayla / Uygun değil / Atla, sonra sıradaki kişi
    function review(start, mode) {
        var l = S.entries || []; if (!l.length) return;
        var hasWa = function (x) { return bonusUp(x) > 0; };
        var waPend = function (x) { return [0, 1].some(function (k) { return hasBk(x, k) && !revB(x.uid, BK[k]); }); };
        var pool = mode === "wa" ? l.filter(hasWa) : l;
        if (!pool.length) { window.RADialog.alert("WhatsApp görseli yükleyen kimse yok."); return; }
        var isPend = function (x) { return mode === "wa" ? waPend(x) : mode === "yt" ? !revOf(x.uid) : !revOf(x.uid) || waPend(x); };
        var newest = function (a, b) { return (changedAfter(b.uid) ? 1 : 0) - (changedAfter(a.uid) ? 1 : 0) || (b.ts || 0) - (a.ts || 0); };
        var pend = pool.filter(isPend).sort(newest).map(function (x) { return x.uid; });
        var q = start ? [start].concat(pend.filter(function (u) { return u !== start; })) : pend.length ? pend : pool.slice().sort(newest).map(function (x) { return x.uid; });
        var i = 0, ch = chans(S.g);
        function done() {
            var n = { ok: 0, no: 0, wait: 0 }; l.forEach(function (x) { n[revOf(x.uid) || "wait"]++; });
            modal('<div class="gw-confetti">✅</div><h3>İnceleme bitti</h3><p><b>' + n.ok + '</b> onaylı · <b>' + n.no + '</b> uygun değil · <b>' + n.wait + '</b> bekleyen</p><button type="button" class="btn primary gw-big" id="gwRvEnd">Tamam</button>');
            S.rvCur = null;
            $("gwRvEnd").onclick = function () { closeModal(); paintCheck(); };
        }
        // her kişi için adım adım: her kanal ayrı onaylanır, varsa WhatsApp topluluğu da ayrı onaylanır
        var st = 0;
        function show() {
            var x = null; while (i < q.length && !(x = l.filter(function (y) { return y.uid === q[i]; })[0])) i++;
            if (!x) return done();
            S.rvCur = x.uid; S.rvShow = show;
            var ldg = proofLoading(x.uid);
            var prs = ((S.chk || {})[x.uid] || {}).proofs || [], f = flagsOf(x, l).filter(function (t) { return t[0] !== "star"; }), v = revOf(x.uid), vb = revB(x.uid), vb2 = revB(x.uid, "b2");
            var items = mode === "wa" ? [] : ch.map(function (c, k) { return { k: k, cap: "📺 " + c.name + " kanalı", img: prs[k], kind: "ch" }; });
            if (mode !== "yt") [0, 1].forEach(function (k) { if (hasBk(x, k)) items.push({ k: 2 + k, cap: "⭐ WhatsApp: " + waList(S.g)[k].name, img: prs[2 + k], kind: "wa", bk: BK[k] }); });
            if (!items.length) { i++; st = 0; return show(); }
            if (st >= items.length) st = 0;
            var cur = items[st];
            var dots = items.map(function (it, n) { return '<span class="' + (n < st ? "ok" : n === st ? "on" : "") + '">' + (n < st ? "✓" : n + 1) + '</span>'; }).join("");
            modal('<div class="gw-rvtop"><span>' + (mode === "wa" ? "💬 WhatsApp · " : mode === "yt" ? "📺 YouTube · " : "") + 'Kişi ' + (i + 1) + ' / ' + q.length + '</span><button type="button" class="gw-rvx" id="gwRvX" aria-label="Kapat">✕</button></div>' +
                '<h3 class="gw-rvname">' + esc(x.name) + '</h3>' +
                (v || vb || vb2 ? '<p>' + (v === "ok" ? '<span class="gw-rvst ok">✅ Kanallar onaylı</span>' : v === "no" ? '<span class="gw-rvst no">❌ Uygun değil</span>' : '') + [vb, vb2].map(function (z, k) { return !z || !hasBk(x, k) ? '' : '<span class="gw-rvst ' + z + '">⭐ ' + esc(waList(S.g)[k].name) + (z === "ok" ? ' onaylı' : ' geçersiz') + '</span>'; }).join("") + '</p>' : '') +
                (f.length ? '<div class="gw-flags" style="justify-content:center">' + f.map(function (t) { return '<span class="' + t[0] + '">' + esc(t[1]) + '</span>'; }).join("") + '</div>' : '') +
                twRevHtml(x, l) +
                '<div class="gw-rvstep"><div class="gw-rvdots">' + dots + '</div><b>Adım ' + (st + 1) + ' / ' + items.length + ': ' + esc(cur.cap) + '</b><small>' + (cur.kind === "wa" ? "Görselde topluluk adı ve üyelik görünmeli." : "Görselde kanal adı ve <b>Abone olundu</b> yazısı görünmeli.") + '</small></div>' +
                '<div class="gw-rvimgs">' + items.map(function (it, n) { return '<figure class="' + (it.kind === "wa" ? "gw-rvb " : "") + (n === st ? "cur" : n < st ? "done" : "dim") + '"><figcaption>' + (n < st ? "✓ " : "") + esc(it.cap) + '</figcaption>' + (it.img ? '<img src="' + it.img + '" alt="" title="Büyütmek için dokun">' : ldg ? '<div class="gw-rvnone ld"><span class="gw-pld"></span>Görsel yükleniyor…</div>' : '<div class="gw-rvnone">Görsel yok</div>') + '</figure>'; }).join("") + '</div>' +
                '<div class="gw-rvact"><button type="button" class="btn gw-rvno" id="gwRvNo"><kbd>1</kbd> ✗ ' + (cur.kind === "wa" ? "Bonus geçersiz" : "Uygun değil") + '</button><button type="button" class="btn" id="gwRvSkip">Atla</button><button type="button" class="btn gw-rvok" id="gwRvOk"><kbd>2</kbd> ✓ Onayla' + (st < items.length - 1 ? ' → sonraki görsel' : '') + '</button></div>' +
                '<p class="gw-rvkeys">Klavye: <kbd>1</kbd> reddet · <kbd>2</kbd> onayla · <kbd>Boşluk</kbd> kişiyi atla · <kbd>Esc</kbd> kapat</p>' +
                '<div class="gw-rvlinks">' + (v || vb || vb2 ? '<button type="button" class="gw-rvrst" id="gwRvRst">↺ Beklemeye geri al</button>' : '') + '<button type="button" class="gw-rvout" id="gwRvOut">🗑 Çekilişten çıkar</button></div>');
            if ($("gwRvRst")) $("gwRvRst").onclick = function () { clearRev(x.uid); st = 0; show(); };
            Array.prototype.forEach.call(document.querySelectorAll(".gw-rvimgs img"), function (im) { im.onclick = function () { im.closest(".gw-rvimgs").classList.toggle("zoom"); }; });
            var c = document.querySelector(".gw-rvimgs figure.cur"); if (c && c.scrollIntoView) c.scrollIntoView({ block: "nearest" });
            var nextPerson = function () { i++; st = 0; show(); };
            if (ldg) $("gwRvOk").disabled = true; // görsel gelmeden onaylanmasın
            $("gwRvOk").onclick = function () {
                if (cur.kind === "wa") setRevF(x.uid, cur.bk, "ok");
                else if (!items.slice(st + 1).some(function (it) { return it.kind === "ch"; })) setRev(x.uid, "ok"); // son kanal da onaylandı
                st++; if (st >= items.length) nextPerson(); else show();
            };
            $("gwRvNo").onclick = function () {
                if (cur.kind === "wa") { setRevF(x.uid, cur.bk, "no"); st++; if (st >= items.length) nextPerson(); else show(); return; } // bonus reddi yalnız o bonusu düşürür
                setRev(x.uid, "no"); // kanal reddi: kişi uygun değil
                nextPerson();
            };
            $("gwRvSkip").onclick = nextPerson;
            $("gwRvX").onclick = function () { closeModal(); paintCheck(); };
            $("gwRvOut").onclick = function () { window.RADialog.confirm(x.name + " çekilişten çıkarılsın mı?", { ok: "Çıkar", danger: true }).then(function (y) { if (y) { closeModal(); removeMany([x.uid]); } }); };
        }
        show();
    }
    function removeMany(uids) {
        var g = S.g; if (!g) return;
        Promise.all(uids.map(function (u) { return req("/giveaways/" + g.id + "/e/" + u, { method: "DELETE" }).then(function (r) { return r.ok; }, function () { return false; }); })).then(function (res) {
            var ok = res.filter(Boolean).length;
            S.entries = (S.entries || []).filter(function (x) { return uids.indexOf(x.uid) < 0 || !res[uids.indexOf(x.uid)]; });
            S.count = S.entries.length; S.entriesN = S.count;
            paintCheck(); loadPeople();
            var c = $("gwCnt"); if (c) c.textContent = S.count;
            msg(ok + " kişi çıkarıldı." + (ok < uids.length ? " (" + (uids.length - ok) + " çıkarılamadı)" : ""), ok < uids.length);
        });
    }
    function skipNames(g) { return String(g.x || "").split(",").filter(Boolean).map(function (x) { return x.split("|")[1] || "?"; }); }
    function autoMgr() {
        var g = S.g; if (!S.mgr || !g || S.busy) return;
        var p = phase(g);
        // birden çok yönetici açıksa çakışmasın diye kısa rastgele gecikme
        // çekilişi ve yeniden çekilişi yalnız yetkili elle başlatır: kazanan süresinde onaylamazsa
        // sıradaki kişi kendiliğinden çekilmez, yetkili "Sıradaki kişiyi çek"e basar
        void p;
    }
    function waFormHtml(px, g, isNew) {
        var cur = waList(g);
        return '<div class="gw-wabox"><p class="gw-wah">⭐ <b>Bonus: WhatsApp topluluğu</b> — bir topluluğun üyesi 2×, iki topluluğun üyesi 3× şans (isteğe bağlı, her topluluk için ayrı görsel)</p>' +
            [0, 1].map(function (i) {
                var c = cur[i] || { name: WA_DEF[i][0], url: WA_DEF[i][1] }, on = isNew ? true : !!cur[i];
                return '<div class="gw-ych gw-wab"><label class="gw-chkf"><input type="checkbox" class="' + px + 'WaC"' + (on ? ' checked' : '') + '> WhatsApp topluluğu: <b>' + esc(c.name) + '</b></label>' +
                    '<div class="gw-row"><input class="' + px + 'WaN" maxlength="40" value="' + esc(c.name) + '" aria-label="Topluluk adı"><input class="' + px + 'WaU" maxlength="200" value="' + esc(c.url) + '" placeholder="https://chat.whatsapp.com/…" aria-label="Topluluk bağlantısı"></div></div>';
            }).join("") + '<p class="gw-note" style="margin:6px 0 0">İşaretli topluluklar katılımcıya gösterilir. Her topluluğun görseli ayrı incelenir: onaylı her topluluk çarkta +1 sayılır. Hiçbiri işaretli değilse bonus kapalıdır.</p></div>';
    }
    function waFormRead(px) {
        var ns = [], us = [], bad = "";
        Array.prototype.forEach.call(document.querySelectorAll("." + px + "WaC"), function (cb) {
            if (!cb.checked) return; var row = cb.closest(".gw-wab");
            var n = row.querySelector("." + px + "WaN").value.replace(/\|/g, " ").trim(), u = row.querySelector("." + px + "WaU").value.replace(/\|/g, "").trim();
            if (!n) bad = "Topluluk adını yaz."; else if (u && !/^https:\/\//.test(u)) bad = "Topluluk bağlantısı https:// ile başlamalı.";
            ns.push(n.slice(0, 40)); us.push(u);
        });
        if (bad) return { err: bad };
        return { wa: ns.join("|"), waUrl: us.some(Boolean) ? us.join("|") : "" };
    }
    // yönetici: çekilişi sonradan düzenle
    function askFormHtml(px, g) {
        var a = askL(g);
        return '<div class="gw-f"><span>Kazanandan istenecek bilgiler</span><div class="gw-reqbox gw-askbox">' +
            '<div class="gw-askp" id="' + px + 'AskP"><button type="button" data-a="name,phone,email,address">📦 Kargo (hepsi)</button><button type="button" data-a="name,phone,email">📞 Yalnız iletişim</button><button type="button" data-a="">🚫 Hiçbir şey isteme</button></div>' +
            ASK.map(function (x) { return '<label class="gw-chkf"><input type="checkbox" class="' + px + 'Ask" value="' + x[0] + '"' + (a.indexOf(x[0]) >= 0 ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join("") +
            '<label class="gw-f" style="margin-top:8px"><span>Özel soru (isteğe bağlı)</span><input id="' + px + 'AskQ" maxlength="80" value="' + esc(g.askQ || "") + '" placeholder="Ör. Discord kullanıcı adın"></label>' +
            '<p class="gw-note" style="margin:4px 0 0">Kazanan onayladıktan sonra yalnız işaretli bilgiler istenir. Hiçbiri işaretli değilse ve özel soru boşsa bilgi istenmez; kazananla sen iletişime geçersin.</p></div></div>';
    }
    function askFormBind(px) {
        $(px + "AskP").onclick = function (e) {
            var b = e.target.closest("button"); if (!b) return; var v = b.getAttribute("data-a").split(",");
            Array.prototype.forEach.call(document.querySelectorAll("." + px + "Ask"), function (c) { c.checked = v.indexOf(c.value) >= 0; });
        };
    }
    function askFormRead(px) {
        var a = []; Array.prototype.forEach.call(document.querySelectorAll("." + px + "Ask"), function (c) { if (c.checked) a.push(c.value); });
        return { ask: a.join(","), askQ: $(px + "AskQ").value.trim().slice(0, 80) };
    }
    // Görseli dosyadan seç: telefonda küçültülüp sıkıştırılır (en çok 800 px, webp/jpeg) ve çekiliş belgesine gömülür
    function compressImg(file) {
        return new Promise(function (res, rej) {
            if (!file || !/^image\//.test(file.type)) return rej(new Error("Görsel dosyası seç."));
            var u = URL.createObjectURL(file), im = new Image();
            im.onload = function () {
                URL.revokeObjectURL(u);
                var tries = [[800, .82], [640, .75], [480, .7]], out = "";
                for (var i = 0; i < tries.length; i++) {
                    var k = Math.min(1, tries[i][0] / Math.max(im.width, im.height)), c = document.createElement("canvas");
                    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
                    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
                    out = c.toDataURL("image/webp", tries[i][1]); if (out.indexOf("data:image/webp") !== 0) out = c.toDataURL("image/jpeg", tries[i][1]);
                    if (out.length <= 160000) break;
                }
                out.length <= 160000 ? res(out) : rej(new Error("Görsel çok büyük, daha küçük bir görsel seç."));
            };
            im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("Görsel açılamadı.")); };
            im.src = u;
        });
    }
    // Görsel alanı: internetten bağlantı ya da dosyadan seç (önizlemeli)
    function imgFieldHtml(pre, cur) {
        var link = cur && /^https:\/\//.test(cur) ? cur : "";
        return '<div class="gw-f"><span>Kendi görselin (isteğe bağlı, hazır görselin yerine)</span><div class="gw-imgf">' +
            '<input id="' + pre + 'Img" maxlength="500" value="' + esc(link) + '" placeholder="İnternetten: https://…jpg">' +
            '<label class="btn sm">📁 Dosyadan seç<input type="file" id="' + pre + 'File" accept="image/*" hidden></label></div>' +
            '<div class="gw-imgp" id="' + pre + 'Prev">' + (cur && !/^\/img\/cekilis\//.test(cur) ? '<img src="' + esc(cur) + '" alt=""><button type="button" class="gw-imgx" id="' + pre + 'ImgX" aria-label="Görseli kaldır">✕</button>' : '') + '</div></div>';
    }
    function imgFieldBind(pre, st) {
        var prev = $(pre + "Prev"), show = function (src) { prev.innerHTML = src ? '<img src="' + esc(src) + '" alt=""><button type="button" class="gw-imgx" id="' + pre + 'ImgX" aria-label="Görseli kaldır">✕</button>' : ''; var x = $(pre + "ImgX"); if (x) x.onclick = function () { st.file = ""; st.cleared = true; $(pre + "Img").value = ""; show(""); }; };
        var x0 = $(pre + "ImgX"); if (x0) x0.onclick = function () { st.file = ""; st.cleared = true; $(pre + "Img").value = ""; show(""); };
        $(pre + "File").onchange = function () {
            var f = this.files && this.files[0]; if (!f) return;
            compressImg(f).then(function (d) { st.file = d; st.cleared = false; $(pre + "Img").value = ""; show(d); }, function (e) { window.RADialog.alert(e.message); });
        };
        $(pre + "Img").oninput = function () { var v = this.value.trim(); if (/^https:\/\/.+/.test(v)) { st.file = ""; st.cleared = false; show(v); } };
    }
    // Düzenleyen: profil bağlantısı (…/profil?u=KİMLİK) ya da kimlik
    function hostOf(v) { v = String(v || "").trim(); var m = /[?&]u=([A-Za-z0-9]{20,40})/.exec(v); if (m) return m[1]; return /^[A-Za-z0-9]{20,40}$/.test(v) ? v : null; }
    function editGw() {
        var g = S.g; if (!g || !S.mgr) return;
        var owner = !!(window.Account && Account.isAdmin && Account.isAdmin()), p = phase(g), canDate = p === "open" || p === "closed", m0 = modeOf(g), ch = chans(g);
        var loc = function (t) { var d = new Date(t); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
        modal('<h3>✏️ Çekilişi düzenle</h3><form id="geForm" class="gw-form">' +
            '<label class="gw-f"><span>Başlık *</span><input id="geTitle" maxlength="80" required value="' + esc(g.title) + '"></label>' +
            '<label class="gw-f"><span>Ödül *</span><input id="gePrize" maxlength="120" required value="' + esc(g.prize || "") + '"></label>' +
            (owner ? '<label class="gw-f"><span>Açıklama</span><textarea id="geDesc" maxlength="1500" rows="3">' + esc(g.desc || "") + '</textarea></label>' : '') +
            '<div class="gw-f"><span>Görsel</span><div class="gw-presets" id="gePre">' + PRESETS.map(function (x) { return '<button type="button" data-p="' + x[0] + '"' + (imgOf(g) === "/img/cekilis/" + x[0] + ".svg" ? ' class="on"' : '') + '><img src="/img/cekilis/' + x[0] + '.svg" alt="" loading="lazy"><span>' + esc(x[1]) + '</span></button>'; }).join("") + '</div></div>' +
            imgFieldHtml("ge", imgOf(g)) +
            '<div class="gw-row2"><label class="gw-f"><span>Düzenleyen adı</span><input id="geHName" maxlength="40" value="' + esc(g.hName || "") + '" placeholder="Rubik Academy"></label>' +
            '<label class="gw-f"><span>Düzenleyen profili (bağlantı ya da kimlik)</span><input id="geHost" maxlength="200" value="' + esc(g.host ? location.origin + "/icerikler/profil?u=" + g.host : "") + '" placeholder="https://rubikacademy.fun/icerikler/profil?u=…"></label></div>' +
            '<div class="gw-f"><span>Çekiliş türü</span><div class="gw-seg" id="geMode">' + ["cark", "mini", "rastgele"].map(function (k) { return '<button type="button" data-m="' + k + '"' + (k === m0 ? ' class="on"' : '') + '>' + MODE_LBL[k] + '</button>'; }).join("") + '</div></div>' +
            '<div class="gw-row2"><label class="gw-f"><span>Çekiliş tarihi ve saati *' + (canDate ? '' : ' (çekiliş yapıldı, değiştirilemez)') + '</span><input id="geAt" type="datetime-local" value="' + loc(g.drawAt) + '"' + (canDate ? '' : ' disabled') + '></label>' +
            '<label class="gw-f"><span>Kazanan sayısı</span><input id="geNw" type="number" min="' + (g.w ? wIdx(g) : 1) + '" max="20" value="' + nwOf(g) + '" inputmode="numeric"></label></div>' +
            '<div class="gw-f"><span>Katılma şartları</span><div class="gw-reqbox">' + [0, 1].map(function (i) { var c = ch[i] || { name: YT_DEF[i][0], url: YT_DEF[i][1] }; return '<div class="gw-ych"><label class="gw-chkf"><input type="checkbox" class="geYt"' + (ch[i] ? ' checked' : '') + '> YouTube aboneliği</label><div class="gw-row"><input class="geYtName" maxlength="40" value="' + esc(c.name) + '" aria-label="Kanal adı"><input class="geYtUrl" maxlength="120" value="' + esc(c.url) + '" aria-label="Kanal bağlantısı"></div></div>'; }).join("") +
            waFormHtml("ge", g, false) + '</div></div>' + askFormHtml("ge", g) +
            '<p class="gw-note">Şartları değiştirirsen daha önce katılanların görselleri yeni şartlara uymayabilir; kontrol listesinde görünür.</p>' +
            '<div class="gw-act"><button type="submit" class="btn primary gw-big">💾 Kaydet</button><button type="button" class="btn" id="geX">Vazgeç</button></div><div class="gw-msg" id="geMsg"></div></form>');
        var pick = null, mode = m0;
        $("gePre").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; pick = b.getAttribute("data-p"); Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); };
        $("geMode").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; mode = b.getAttribute("data-m"); Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); };
        $("geX").onclick = closeModal; askFormBind("ge");
        var gim = { file: "", cleared: false }; imgFieldBind("ge", gim);
        $("geForm").onsubmit = function (e) {
            e.preventDefault();
            var o = { title: $("geTitle").value.trim(), prize: $("gePrize").value.trim(), mode: mode };
            if (!o.title) { $("geMsg").textContent = "Başlık boş olamaz."; return; }
            if ($("geDesc")) o.desc = $("geDesc").value.trim();
            var own = $("geImg").value.trim();
            if (own && !/^https:\/\//.test(own)) { $("geMsg").textContent = "Görsel bağlantısı https:// ile başlamalı."; return; }
            if (gim.file) o.img = gim.file; else if (own) o.img = own; else if (pick) o.img = "/img/cekilis/" + pick + ".svg"; else if (gim.cleared || !/^\/img\/cekilis\//.test(imgOf(g)) && !/^data:/.test(imgOf(g))) o.img = "/img/cekilis/kup.svg";
            var hn = $("geHName").value.trim(), hv = $("geHost").value.trim();
            if (hn) o.hName = hn.slice(0, 40);
            if (hv) { var hu = hostOf(hv); if (!hu) { $("geMsg").textContent = "Düzenleyen profili için profil bağlantısını ya da kimliği yapıştır."; return; } if (hu !== g.host) o.host = hu; }
            var ycs = [], bad = "";
            Array.prototype.forEach.call(document.querySelectorAll("#geForm .gw-ych:not(.gw-wab)"), function (row) {
                if (!row.querySelector(".geYt").checked) return;
                var n = row.querySelector(".geYtName").value.replace(/\|/g, " ").trim(), u = row.querySelector(".geYtUrl").value.replace(/\|/g, "").trim();
                if (!n) bad = "Kanal adını yaz."; else if (u && !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(u)) bad = "Kanal bağlantısı bir YouTube adresi olmalı.";
                ycs.push([n, u]);
            });
            if (bad) { $("geMsg").textContent = bad; return; }
            o.yt = ycs.map(function (c) { return c[0]; }).join("|"); o.ytUrl = ycs.length ? ycs.map(function (c) { return c[1]; }).join("|") : "";
            var wa = waFormRead("ge"); if (wa.err) { $("geMsg").textContent = wa.err; return; } o.wa = wa.wa; o.waUrl = wa.waUrl;
            var ak = askFormRead("ge"); o.ask = ak.ask; o.askQ = ak.askQ;
            var nw = Math.round(+$("geNw").value || 1), nwMin = g.w ? wIdx(g) : 1;
            if (nw < nwMin || nw > 20) { $("geMsg").textContent = "Kazanan sayısı " + nwMin + " ile 20 arasında olmalı" + (nwMin > 1 ? " (" + (nwMin - 1) + " kişi zaten kazandı)" : "") + "."; return; }
            if (nw !== nwOf(g)) o.nw = nw;
            if (canDate) {
                var at = new Date($("geAt").value).getTime();
                if (!at) { $("geMsg").textContent = "Tarih seç."; return; }
                if (at !== g.drawAt || mode !== m0) {
                    if (at <= Date.now() + 60000) { $("geMsg").textContent = "En az 1 dakika sonrası için bir tarih seç."; return; }
                    o.drawAt = at; o.closeAt = g.test ? at : at - (CLOSE[mode] || 0);
                    if (g.st === "open" || phase(g) === "closed") o.st = "open";
                }
            }
            var b = this.querySelector("button[type=submit]"); b.disabled = true;
            patch("/giveaways/" + g.id, o).then(function (r) {
                if (!r.ok) throw new Error(r.status);
                closeModal(); applyLocal(g.id, o);
                return fetchOne(g.id).then(function () { applyLocal(g.id, o, true); renderOne(); msg("Çekiliş güncellendi ✓"); });
            }).catch(function (er) { b.disabled = false; $("geMsg").textContent = "Kaydedilemedi (" + er.message + ")."; });
        };
    }
    function createForm() {
        var box = $("gwMgr"); if (!box) return;
        box.hidden = !S.mgr; if (!S.mgr) return;
        var owner = !!(window.Account && Account.isAdmin && Account.isAdmin());
        var pick = "kup", mode = "cark";
        box.innerHTML = '<details class="gw-new"><summary>➕ Yeni çekiliş oluştur</summary><form id="gwNew" class="gw-form">' +
            '<div class="gw-f"><span>Çekiliş türü</span><div class="gw-seg" id="gnMode"><button type="button" data-m="cark" class="on">🎡 Çark<small>Kayıtlar çekilişe kadar açık, çark döner</small></button><button type="button" data-m="mini">⚡ Mini<small>Kısa çekiliş: kayıtlar 10 dk önce kapanır</small></button><button type="button" data-m="rastgele">🎲 Rastgele<small>Katılanlar arasından ışık gezer, bir kişide durur</small></button></div></div>' +
            '<div class="gw-f"><span>Görsel</span><div class="gw-presets" id="gnPre">' + PRESETS.map(function (p) { return '<button type="button" data-p="' + p[0] + '"' + (p[0] === pick ? ' class="on"' : '') + '><img src="/img/cekilis/' + p[0] + '.svg" alt="" loading="lazy"><span>' + esc(p[1]) + '</span></button>'; }).join("") + '</div></div>' +
            '<div class="gw-row2"><label class="gw-f"><span>Başlık *</span><input id="gnTitle" maxlength="80" required placeholder="Küp çekilişi"></label>' +
            '<label class="gw-f"><span>Ödül *</span><input id="gnPrize" maxlength="120" required placeholder="3x3 manyetik speed küp"></label></div>' +
            // açıklama ve kendi görsel bağlantısı yalnız site sahibinin hesabında görünür
            (owner ? '<label class="gw-f"><span>Açıklama</span><textarea id="gnDesc" maxlength="1500" rows="3" placeholder="Şartlar, sponsor, notlar…"></textarea></label>' +
            '' : '') + imgFieldHtml("gn", "") +
            '<div class="gw-row2"><label class="gw-f"><span>Çekiliş tarihi ve saati *</span><input id="gnAt" type="datetime-local" required></label>' +
            '<label class="gw-f"><span>Kazanan sayısı</span><input id="gnNw" type="number" min="1" max="20" value="1" inputmode="numeric"></label></div>' +
            '<p class="gw-note" style="margin:-4px 0 8px">Birden fazla kazanan varsa sırayla çekilir: her biri 2 dakika içinde onaylar, sonra <b>Sıradaki kazananı çek</b>e basarsın. Bir kişi en fazla bir kez kazanır.</p>' +
            '<div class="gw-f"><span>Katılma şartları</span><div class="gw-reqbox"><p class="gw-note" style="margin:0 0 8px">Her çekilişte: hesap açık ve bildirimler açık olmalı.</p>' +
            YT_DEF.map(function (c, i) { return '<div class="gw-ych"><label class="gw-chkf"><input type="checkbox" class="gnYt" data-i="' + i + '" checked> YouTube aboneliği: <b>' + esc(c[0]) + '</b></label>' +
                '<div class="gw-row"><input class="gnYtName" maxlength="40" value="' + esc(c[0]) + '" aria-label="Kanal adı"><input class="gnYtUrl" maxlength="120" value="' + esc(c[1]) + '" placeholder="https://www.youtube.com/@kanal" aria-label="Kanal bağlantısı"></div></div>'; }).join("") +
            '<p class="gw-note" style="margin:6px 0 0">İşaretli her kanal için katılımcıdan ayrı bir abonelik ekran görüntüsü istenir.</p>' + waFormHtml("gn", {}, true) + '</div></div>' + askFormHtml("gn", {}) +
            '<label class="gw-check"><input type="checkbox" id="gnTest"> <span><b>🧪 Deneme çekilişi</b><small>Ödül verilmez, kartında "Deneme" yazar. Herkes katılabilir; katılanların adı kendiliğinden listeye gelir. Kayıtlar çekiliş anına kadar açık kalır, istediğin an çekebilirsin.</small></span></label>' +
            '<p class="gw-note" id="gnInfo"></p>' +
            '<button type="submit" class="btn primary">Oluştur</button><div class="gw-msg" id="gnMsg"></div></form></details>';
        function info() {
            var t = $("gnTest").checked;
            $("gnInfo").textContent = t ? "Deneme: kayıtlar çekiliş saatine kadar açık; Şimdi çek ile hemen çekebilirsin." : mode === "mini" ? "Mini: kayıtlar çekilişten 10 dakika önce kapanır." : mode === "rastgele" ? "Rastgele: kayıtlar çekiliş anına kadar açık; kazanan katılımcı listesinden rastgele seçilir." : "Çark: kayıtlar çekiliş anına kadar açık.";
        }
        function suggest() {
            var p = PRESETS.filter(function (x) { return x[0] === pick; })[0];
            $("gnTitle").placeholder = (mode === "mini" ? "Mini " + p[2].charAt(0).toLocaleLowerCase("tr") + p[2].slice(1) : p[2]); $("gnPrize").placeholder = p[3];
        }
        $("gnMode").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; mode = b.getAttribute("data-m"); Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); info(); suggest(); };
        var nim = { file: "", cleared: false }; imgFieldBind("gn", nim);
        $("gnPre").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; pick = b.getAttribute("data-p"); Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); suggest(); };
        $("gnTest").onchange = function () {
            info();
            if (this.checked && !$("gnAt").value) { var d = new Date(Date.now() + 5 * 60000); d.setSeconds(0, 0); $("gnAt").value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
            if (this.checked && !$("gnTitle").value) $("gnTitle").value = "Deneme çekilişi";
            if (this.checked && !$("gnPrize").value) $("gnPrize").value = "Deneme (ödül yok)";
        };
        info(); suggest(); askFormBind("gn");
        $("gwNew").onsubmit = function (e) {
            e.preventDefault();
            var test = $("gnTest").checked, close = test ? 0 : CLOSE[mode];
            var at = new Date($("gnAt").value).getTime(), img = $("gnImg") ? $("gnImg").value.trim() : "";
            if (!at || at <= Date.now() + 60000) { $("gnMsg").textContent = "En az 1 dakika sonrası için bir tarih seç."; return; }
            (!test && close && at - close < Date.now() ? window.RADialog.confirm("Çekilişe 10 dakikadan az var: kayıtlar hemen kapalı olur. Yine de oluşturulsun mu?", { ok: "Oluştur" }) : Promise.resolve(true)).then(function (ok) { if (!ok) return;
            if (img && !/^https:\/\//.test(img)) { $("gnMsg").textContent = "Görsel bağlantısı https:// ile başlamalı."; return; }
            var ycs = [], bad = "";
            Array.prototype.forEach.call(document.querySelectorAll("#gwNew .gw-ych:not(.gw-wab)"), function (row) {
                if (!row.querySelector(".gnYt").checked) return;
                var n = row.querySelector(".gnYtName").value.replace(/\|/g, " ").trim(), u = row.querySelector(".gnYtUrl").value.replace(/\|/g, "").trim();
                if (!n) bad = "Kanal adını yaz.";
                else if (u && !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(u)) bad = "Kanal bağlantısı bir YouTube adresi olmalı.";
                ycs.push([n, u]);
            });
            if (bad) { $("gnMsg").textContent = bad; return; }
            var yt = ycs.map(function (c) { return c[0]; }).join("|"), ytUrl = ycs.length ? ycs.map(function (c) { return c[1]; }).join("|") : "";
            var wa = waFormRead("gn"); if (wa.err) { $("gnMsg").textContent = wa.err; return; }
            var u = me(), id = newId(), o = { title: $("gnTitle").value.trim(), prize: $("gnPrize").value.trim(), desc: $("gnDesc") ? $("gnDesc").value.trim() : "", img: img || "/img/cekilis/" + pick + ".svg", drawAt: at, closeAt: at - close, host: u.uid, hName: myName(), st: "open", n: 0, x: "", ts: Date.now(), mode: mode, test: test, yt: yt, ytUrl: ytUrl, wa: wa.wa, waUrl: wa.waUrl };
            var ak = askFormRead("gn"); o.ask = ak.ask; o.askQ = ak.askQ;
            var nw = Math.round(+$("gnNw").value || 1); if (nw < 1 || nw > 20) { $("gnMsg").textContent = "Kazanan sayısı 1 ile 20 arasında olmalı."; return; } if (nw > 1) o.nw = nw;
            var b = $("gwNew").querySelector("button[type=submit]"); b.disabled = true;
            patch("/giveaways/" + id, o, "&currentDocument.exists=false").then(function (r) {
                b.disabled = false;
                if (!r.ok) { $("gnMsg").textContent = "Oluşturulamadı (" + r.status + ")."; return; }
                // dosyadan seçilen görsel: oluşturma kuralı yalnız kısa bağlantıya izin verdiği için hemen ardından eklenir
                if (nim.file) return patch("/giveaways/" + id, { img: nim.file }).then(function () { openOne(id); }, function () { openOne(id); });
                openOne(id);
            }, function () { b.disabled = false; $("gnMsg").textContent = "Bağlantı hatası."; }); });
        };
    }

    /* ---------- animasyonlar: çark ve mini (slot) ---------- */
    var Draw = {
        COLORS: ["#2b50d6", "#e6252f", "#f6c719", "#179e4f", "#ff7a1a", "#7c3aed", "#0ea5e9", "#db2777"],
        run: function (el, mode, names, winner, done, opt) { if (!el) return; return mode === "mini" ? this.mini(el, names, winner, done) : mode === "rastgele" ? this.grid(el, names, winner, done) : this.wheel(el, names, winner, done, opt); },
        // rastgele: katılımcı kutuları arasında ışık gezer, yavaşlayıp kazananda durur
        grid: function (el, names, winner, done) {
            var others = names.filter(function (n) { return n !== winner; });
            for (var i = others.length - 1; i > 0; i--) { var j = rnd(i + 1), t = others[i]; others[i] = others[j]; others[j] = t; }
            var list = others.slice(0, 29); list.splice(rnd(list.length + 1), 0, winner);
            el.innerHTML = '<div class="gw-grid">' + list.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join("") + '</div>';
            var cells = el.querySelectorAll(".gw-grid span"), wi = list.indexOf(winner), cur = -1, delay = 60, steps = 0, total = 20 + rnd(6);
            (function step() {
                if (!el.isConnected) return;
                if (cur >= 0) cells[cur].classList.remove("on");
                if (steps >= total) { cells[wi].classList.add("on", "win"); if (done) done(); return; }
                var nx; do { nx = rnd(cells.length); } while (cells.length > 1 && nx === cur);
                if (steps === total - 1) nx = wi;
                cur = nx; cells[cur].classList.add("on"); steps++; delay = Math.min(420, delay * 1.12); setTimeout(step, delay);
            })();
        },
        // opt: { n: toplam katılımcı, me: "win" (izleyen kazanan) | "in" (izleyen katılımcı) | "", myName }
        wheel: function (el, names, winner, done, opt) {
            opt = opt || {};
            // kalabalıkta (24+) herkes çarkta: isimsiz ince dilimler, izleyenin kendi dilimi parlar
            if ((+opt.n || 0) > 24) return this.wheelAll(el, +opt.n, winner, done, opt);
            var others = names.filter(function (n, i) { return n !== winner || names.indexOf(winner) !== i; }).filter(function (n) { return n !== winner; });
            for (var i = others.length - 1; i > 0; i--) { var j = rnd(i + 1), t = others[i]; others[i] = others[j]; others[j] = t; }
            var wn = Math.max(1, names.filter(function (n) { return n === winner; }).length), list = others.slice(0, 24 - wn);
            for (var k = 0; k < wn; k++) list.splice(rnd(list.length + 1), 0, winner);
            if (list.length < 2) list.push("…");
            var n = list.length, seg = 360 / n, R = 140, C = this.COLORS, wi = list.indexOf(winner);
            var mi = opt.me === "win" ? wi : opt.me === "in" ? list.indexOf(opt.myName) : -1;
            var p = this.pt;
            var sl = list.map(function (nm, i) {
                var a0 = i * seg, a1 = (i + 1) * seg, col = C[i % C.length]; if (n % C.length === 1 && i === n - 1) col = C[2];
                var dark = col === "#f6c719" || col === "#0ea5e9";
                var label = nm.length > 12 ? nm.slice(0, 11) + "…" : nm, mid = a0 + seg / 2;
                return '<path d="' + Draw.wedge(a0, a1, R) + '" fill="' + col + '" stroke="#fff" stroke-width="2"/>' +
                    '<text x="150" y="150" transform="rotate(' + (mid - 90) + ' 150 150) translate(' + (R - 12) + ' 0)" text-anchor="end" dominant-baseline="middle" font-size="' + (n > 16 ? 10 : n > 10 ? 12 : 14) + '" font-weight="800" fill="' + (dark ? "#15171c" : "#fff") + '" font-family="Inter,sans-serif">' + esc(label) + '</text>';
            }).join("");
            if (mi >= 0) sl += '<path class="gw-me" d="' + Draw.wedge(mi * seg, (mi + 1) * seg, R) + '" fill="none" stroke="#fff" stroke-width="4" filter="url(#gwMeF)"/>';
            this.spin(el, sl, wi, seg, winner, done, mi >= 0 ? "✨ Parlayan dilim sensin" : "");
        },
        // tüm katılımcılar: her kişi bir dilim (isimsiz); kazananın ve izleyenin yeri rastgele
        wheelAll: function (el, n, winner, done, opt) {
            n = Math.min(n, 1500); // çok kalabalıkta çizim hafif kalsın (dilimler zaten piksel altı)
            var seg = 360 / n, R = 140, C = this.COLORS, wi = rnd(n), mi = -1;
            if (opt.me === "win") mi = wi; else if (opt.me === "in") { do { mi = rnd(n); } while (mi === wi && n > 1); }
            var st = n <= 120 ? ' stroke="rgba(255,255,255,.55)" stroke-width=".6"' : n <= 400 ? ' stroke="rgba(255,255,255,.3)" stroke-width=".3"' : '';
            var sl = "";
            for (var i = 0; i < n; i++) { var col = C[i % C.length]; if (n % C.length === 1 && i === n - 1) col = C[2]; sl += '<path d="' + this.wedge(i * seg, (i + 1) * seg, R) + '" fill="' + col + '"' + st + '/>'; }
            // kazananın dilimi durunca altın rengiyle belirir
            var ww = Math.max(seg, 3), wc = wi * seg + seg / 2;
            sl += '<path class="gw-wwin" d="' + this.wedge(wc - ww / 2, wc + ww / 2, R) + '" fill="#fde047" stroke="#fff" stroke-width="1.5"/>';
            if (mi >= 0) {
                // kendi dilimin: ince olsa da görünsün diye en az 7° genişlikte parlayan beyaz dilim + "SEN"
                var mw = Math.max(seg, 7), mc = mi * seg + seg / 2;
                sl += '<g class="gw-me"><path d="' + this.wedge(mc - mw / 2, mc + mw / 2, R) + '" fill="#fff" stroke="#fde047" stroke-width="2" filter="url(#gwMeF)"/>' +
                    '<text x="150" y="150" transform="rotate(' + (mc - 90) + ' 150 150) translate(' + (R - 8) + ' 0)" text-anchor="end" dominant-baseline="middle" font-size="9" font-weight="900" fill="#15171c" font-family="Inter,sans-serif">SEN</text></g>';
            }
            this.spin(el, sl, wi, seg, winner, done, (mi >= 0 ? "✨ Parlayan dilim sensin · " : "") + n + " katılımcının hepsi çarkta");
        },
        pt: function (a, r) { a = (a - 90) * Math.PI / 180; return (150 + r * Math.cos(a)).toFixed(2) + "," + (150 + r * Math.sin(a)).toFixed(2); },
        wedge: function (a0, a1, R) { return "M150,150 L" + Draw.pt(a0, R) + " A" + R + "," + R + " 0 " + (a1 - a0 > 180 ? 1 : 0) + ",1 " + Draw.pt(a1, R) + " Z"; },
        spin: function (el, sl, wi, seg, winner, done, leg) {
            var p = this.pt;
            var bulbs = ""; for (var k = 0; k < 24; k++) bulbs += '<circle class="gw-bulb' + (k % 2 ? ' b2' : '') + '" cx="' + p(k * 15, 146).split(",")[0] + '" cy="' + p(k * 15, 146).split(",")[1] + '" r="2.6"/>';
            el.innerHTML = '<div class="gw-wheel"><div class="gw-ptr"></div><svg viewBox="0 0 300 300"><defs><radialGradient id="gwHub" cx="40%" cy="35%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e5e7eb"/></radialGradient><radialGradient id="gwShade" cx="50%" cy="50%" r="50%"><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient>' +
                '<filter id="gwMeF" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
                '<circle cx="150" cy="150" r="150" fill="#15171c"/><g class="gw-wg">' + sl + '</g><circle cx="150" cy="150" r="140" fill="url(#gwShade)" pointer-events="none"/>' + bulbs +
                '<circle cx="150" cy="150" r="26" fill="url(#gwHub)" stroke="#15171c" stroke-width="4"/><image href="/RubikAcademyLogo.png" x="134" y="134" width="32" height="32"/></svg></div>' +
                (leg ? '<div class="gw-wleg">' + esc(leg) + '</div>' : '') + '<div class="gw-wname" id="gwWName"></div>';
            var g = el.querySelector(".gw-wg"), target = 360 * 6 - (wi * seg + seg / 2) + (rnd(60) - 30) / 100 * seg;
            g.style.transformOrigin = "150px 150px"; g.style.transform = "rotate(0deg)";
            var wh = el.querySelector(".gw-wheel"); wh.classList.add("spin");
            requestAnimationFrame(function () { requestAnimationFrame(function () { g.style.transition = "transform 6s cubic-bezier(.12,.62,.08,1)"; g.style.transform = "rotate(" + target + "deg)"; }); });
            setTimeout(function () { wh.classList.remove("spin"); wh.classList.add("won"); var w = el.querySelector(".gw-wname"); if (w) { w.textContent = "🏆 " + winner; w.classList.add("on"); } if (done) done(); }, 6200);
        },
        mini: function (el, names, winner, done) {
            el.innerHTML = '<div class="gw-slot"><div class="gw-slot-in" id="gwSlotIn"></div></div>';
            var box = el.querySelector(".gw-slot-in"), delay = 45, steps = 0;
            (function step() {
                if (!box.isConnected) return;
                if (delay > 380) { box.textContent = winner; box.parentNode.classList.add("win"); if (done) done(); return; }
                box.textContent = names[rnd(names.length)]; box.classList.remove("tick"); void box.offsetWidth; box.classList.add("tick");
                steps++; delay *= 1.1; setTimeout(step, delay);
            })();
        }
    };

    /* ---------- yenileme ---------- */
    function schedule() {
        clearTimeout(S.pollT);
        var g = S.g; if (!g) return;
        // yönetici, kazanan teslimat bilgilerini gönderene kadar sık yoklar (sayfayı yenilemeden görsün)
        var waitClaim = S.mgr && g.st === "claimed" && !isM(g.w) && needInfo(g) && S.claimSeen !== g.id + g.w;
        // okuma tasarrufu: sık yoklama yalnız sonuç beklenirken (çekilişten önce / çekiliş anında);
        // sonuç çıktıktan sonra yalnız yönetici ve kazanan sık yoklar, diğer izleyiciler dakikada bir
        var now = Date.now(), waitDraw = (g.st === "open" || !g.st) && now > g.drawAt - 90000 && now < g.drawAt + 1800000;
        var iWin = !!(me() && me().uid === g.w), near = waitDraw || (g.st === "drawn" && now < g.claimBy + 600000 && (S.mgr || iWin || S.joined)) || waitClaim
            || (moreLeft(g) && S.joined && now < (g.cAt || g.wAt || 0) + 1800000); // sıradaki kazanan çekilecek // katılan, yeniden çekilişte kendisi seçilebilir
        // sık yoklamada yalnız çekiliş belgesi okunur; tam yenileme (katılımım + sayı) 5 dakikada bir
        S.pollN = (S.pollN || 0) + 1;
        var light = near || S.pollN % 5 !== 0;

        // okuma tasarrufu: sık yoklama yalnız yönetici ve kazanan için 5 sn; diğer izleyiciler 15 sn
        // (sonuç geldiğinde çark animasyonu zaten oynar, birkaç saniyelik gecikme fark edilmez)
        var fast = S.mgr || iWin || waitClaim;
        S.pollT = setTimeout(function () { pollNow(light, waitClaim); }, document.hidden ? 120000 : near ? (fast ? 5000 : 15000) : 60000);
    }
    function pollNow(light, waitClaim) {
        var g = S.g; if (!g) return;
        clearTimeout(S.pollT);
        var sig = function () { var o = {}; Object.keys(S.g || {}).forEach(function (k) { if (k !== "_ut") o[k] = S.g[k]; }); return JSON.stringify([o, S.joined, S.count]); }, before = sig();
        fetchOne(g.id, light).then(function () {
            if (!S.g) return;
            try { if (sig() !== before) renderOne(); else if (waitClaim && S.g.st === "claimed" && $("gwClaim")) loadClaim(S.g); autoMgr(); }
            finally { schedule(); } // çizimde hata olsa da yoklama durmasın
        });
    }
    // telefonda başka uygulamaya geçip dönünce (sayfa arka planda 2 dakikada bir yokluyordu) hemen güncelle
    function wake() {
        if (!S.g || document.hidden || $("gwOne").hidden) return;
        var t = Date.now(); if (t - (S.lastWake || 0) < 4000) return; S.lastWake = t;
        var g = S.g, waitClaim = S.mgr && g.st === "claimed" && !isM(g.w) && needInfo(g) && S.claimSeen !== g.id + g.w;
        pollNow(true, waitClaim);
    }
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", wake);
    function tick() {
        updCd();
        var tn = Date.now();
        Array.prototype.forEach.call(document.querySelectorAll("[data-left]"), function (el) { var v = left(+el.getAttribute("data-left") - tn); if (el.textContent !== v) el.textContent = v; });
        Array.prototype.forEach.call(document.querySelectorAll("[data-ago]"), function (el) { var v = left(tn - +el.getAttribute("data-ago")); if (el.textContent !== v) el.textContent = v; });
        // geri sayımlar
        if (S.g && !$("gwOne").hidden) {
            var g = S.g, ch = $("gwOne").querySelector(".gw-chip"), nl = stLabel(g); if (ch && ch.outerHTML !== nl) ch.outerHTML = nl;
            var p = phase(g); if (p !== S.lastP) { S.lastP = p; renderOne(); autoMgr(); }
        } else if (!$("gwListWrap").hidden) {
            Array.prototype.forEach.call(document.querySelectorAll("#gwList .gw-card"), function (a) {
                var g = S.list.filter(function (x) { return x.id === a.getAttribute("data-id"); })[0]; var ch = a.querySelector(".gw-chip"); if (g && ch) ch.outerHTML = stLabel(g);
            });
        }
    }
    function checkRole() {
        var u = me(); S.mgr = false;
        if (!u) { createForm(); return Promise.resolve(); }
        if (Account.isAdmin && Account.isAdmin()) { S.mgr = true; createForm(); if (S.list && !$("gwListWrap").hidden) renderList(); return Promise.resolve(); }
        return Account.getAccess(u.uid).then(function (a) { S.mgr = a.role === "admin" || a.role === "gelistirici" || a.has("cekilis"); createForm(); if (S.mgr && S.list && !$("gwListWrap").hidden) renderList(); }, function () { createForm(); });
    }
    document.addEventListener("ra-push-change", function () { if (S.g) renderOne(); });
    function start() {
        $("gwModal").onclick = function (e) { if (e.target === $("gwModal") && !$("gwModal").querySelector("#gwOk,#gwForm")) closeModal(); };
        var id = (/[?&]id=([^&]+)/.exec(location.search) || [])[1];
        // liste/çekiliş hesaptan bağımsız hemen yüklenir; rol öğrenilince yönetim araçları eklenir
        if (id) openOne(decodeURIComponent(id), true); else loadList();
        try { checkRole().then(function () { if (S.g) renderOne(); else if (S.listLoaded) renderList(); }, function () {}); } catch (e) {}
        clearInterval(S.tickT); S.tickT = setInterval(tick, 1000);
        window.addEventListener("popstate", function () { var i = (/[?&]id=([^&]+)/.exec(location.search) || [])[1]; if (i) openOne(decodeURIComponent(i), true); else { $("gwOne").hidden = true; $("gwListWrap").hidden = false; loadList(); } });
        if (Account.onChange) Account.onChange(function () { checkRole().then(function () { if (S.g) fetchOne(S.g.id).then(renderOne); else renderList(); }); });
    }
    if (window.Account) start(); else document.addEventListener("DOMContentLoaded", start);
    // test / geliştirme: hesap değişince yeniden yükle
    window.Cekilis = { _s: S, draw: draw, Draw: Draw, weight: weightOf, refresh: function () { return checkRole().then(function () { if (S.g) return fetchOne(S.g.id).then(renderOne); return loadList(); }); } };
})();
