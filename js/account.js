/* =========================================================
   HESAP (account.js) — Firebase Authentication + ilerleme senkronu
   - Giriş: Google ya da e-posta + şifre (kayıt, şifremi unuttum)
   - Navbar'a giriş / profil butonu eklenir (tüm sayfalarda)
   - Senkron: aşağıdaki localStorage kayıtları users/{uid}/kv/{anahtar}
     belgelerine yazılır, başka cihazda giriş yapınca geri gelir.
   - Firebase SDK yalnızca gerektiğinde yüklenir (giriş yapılmışsa ya da
     giriş penceresi açılınca). Firestore'a REST API ile, giriş belirteciyle erişilir.
   Site girişsiz de eskisi gibi çalışır; veriler o cihazda kalır.
========================================================= */
(function () {
    var V = "20270141";
    var cfg = window.RA_FIREBASE || {};
    var SIGNED_KEY = "ra-auth-v1";      // bu cihazda giriş yapılmış mı (SDK'yı erken yüklemek için)
    var META_KEY = "ra-sync-meta-v1";   // { uid, h: {anahtar: özet}, t: {anahtar: zaman} }
    // Son oturumun özeti (ad, fotoğraf, yönetici mi): sayfa açılır açılmaz profil düğmesi ve Yönetim sekmesi
    // bununla çizilir, Firebase oturumu geri yükleyince doğrulanır. Çıkışta silinir.
    var HINT_KEY = "ra-acc-hint-v1";

    /* ---------- metinler ---------- */
    var TXT = {
        tr: { login: "Giriş", login_t: "Giriş yap", signup_t: "Kayıt ol", google: "Google ile devam et", or: "veya", name: "Adın", email: "E-posta", pass: "Şifre (en az 6 karakter)",
            do_login: "Giriş yap", do_signup: "Hesap oluştur", forgot: "Şifremi unuttum", reset_sent: "Şifre sıfırlama bağlantısı e-postana gönderildi.", need_email: "Önce e-posta adresini yaz.",
            why: "Hesapla ilerlemen (bildiğin case'ler, istatistikler, kendi algoritmaların) her cihazda seninle olur ve günün sıralamasına katılırsın.",
            privacy: "Giriş yaparak <a href=\"/gizlilik\">gizlilik metnini</a> kabul etmiş olursun.", close: "Kapat", profile: "Profilim",
            e_cred: "E-posta ya da şifre hatalı.", e_inuse: "Bu e-posta ile zaten bir hesap var. Giriş yap'ı dene.", e_weak: "Şifre en az 6 karakter olmalı.",
            e_email: "E-posta adresi geçersiz.", e_many: "Çok fazla deneme yapıldı. Biraz sonra tekrar dene.", e_net: "İnternet bağlantısı yok gibi görünüyor.",
            e_popup: "Açılır pencere engellendi. Tarayıcının açılır pencere iznini ver ve tekrar dene.", e_domain: "Bu adres için giriş henüz açılmamış (yetkili alan adı).",
            e_name: "Adın 2-20 karakter olmalı.", e_gen: "Giriş yapılamadı. Tekrar dene.", e_load: "Giriş sistemi yüklenemedi. İnternet bağlantını kontrol et." },
        en: { login: "Sign in", login_t: "Sign in", signup_t: "Sign up", google: "Continue with Google", or: "or", name: "Your name", email: "Email", pass: "Password (at least 6 characters)",
            do_login: "Sign in", do_signup: "Create account", forgot: "Forgot password", reset_sent: "A password reset link has been sent to your email.", need_email: "Type your email address first.",
            why: "With an account, your progress (known cases, stats, your own algorithms) follows you on every device and you can join the daily leaderboard.",
            privacy: "By signing in you accept the <a href=\"/gizlilik\">privacy notice</a>.", close: "Close", profile: "My profile",
            e_cred: "Wrong email or password.", e_inuse: "An account with this email already exists. Try signing in.", e_weak: "Password must be at least 6 characters.",
            e_email: "Invalid email address.", e_many: "Too many attempts. Try again a bit later.", e_net: "You seem to be offline.",
            e_popup: "The pop-up was blocked. Allow pop-ups in your browser and try again.", e_domain: "Sign-in is not enabled for this address yet (authorized domain).",
            e_name: "Name must be 2–20 characters.", e_gen: "Couldn't sign in. Please try again.", e_load: "Couldn't load sign-in. Check your internet connection." },
        fr: { login: "Connexion", login_t: "Se connecter", signup_t: "S'inscrire", google: "Continuer avec Google", or: "ou", name: "Ton nom", email: "E-mail", pass: "Mot de passe (6 caractères min.)",
            do_login: "Se connecter", do_signup: "Créer un compte", forgot: "Mot de passe oublié", reset_sent: "Un lien de réinitialisation a été envoyé à ton e-mail.", need_email: "Écris d'abord ton adresse e-mail.",
            why: "Avec un compte, ta progression (cas connus, statistiques, tes algorithmes) te suit sur tous tes appareils et tu participes au classement du jour.",
            privacy: "En te connectant, tu acceptes la <a href=\"/gizlilik\">politique de confidentialité</a>.", close: "Fermer", profile: "Mon profil",
            e_cred: "E-mail ou mot de passe incorrect.", e_inuse: "Un compte existe déjà avec cet e-mail. Essaie de te connecter.", e_weak: "Le mot de passe doit faire au moins 6 caractères.",
            e_email: "Adresse e-mail invalide.", e_many: "Trop de tentatives. Réessaie un peu plus tard.", e_net: "Tu sembles hors ligne.",
            e_popup: "La fenêtre a été bloquée. Autorise les pop-ups et réessaie.", e_domain: "La connexion n'est pas encore activée pour cette adresse.",
            e_name: "Le nom doit faire 2 à 20 caractères.", e_gen: "Connexion impossible. Réessaie.", e_load: "Impossible de charger la connexion. Vérifie ta connexion internet." },
        ru: { login: "Войти", login_t: "Вход", signup_t: "Регистрация", google: "Продолжить с Google", or: "или", name: "Твоё имя", email: "Эл. почта", pass: "Пароль (не менее 6 символов)",
            do_login: "Войти", do_signup: "Создать аккаунт", forgot: "Забыл пароль", reset_sent: "Ссылка для сброса пароля отправлена на почту.", need_email: "Сначала введи адрес почты.",
            why: "С аккаунтом твой прогресс (выученные случаи, статистика, свои алгоритмы) доступен на всех устройствах, и ты участвуешь в рейтинге дня.",
            privacy: "Входя, ты принимаешь <a href=\"/gizlilik\">политику конфиденциальности</a>.", close: "Закрыть", profile: "Мой профиль",
            e_cred: "Неверная почта или пароль.", e_inuse: "Аккаунт с этой почтой уже есть. Попробуй войти.", e_weak: "Пароль должен быть не короче 6 символов.",
            e_email: "Неверный адрес почты.", e_many: "Слишком много попыток. Попробуй позже.", e_net: "Похоже, нет подключения к интернету.",
            e_popup: "Всплывающее окно заблокировано. Разреши всплывающие окна и попробуй снова.", e_domain: "Вход для этого адреса ещё не включён.",
            e_name: "Имя должно быть от 2 до 20 символов.", e_gen: "Не удалось войти. Попробуй снова.", e_load: "Не удалось загрузить вход. Проверь интернет." },
        de: { login: "Anmelden", login_t: "Anmelden", signup_t: "Registrieren", google: "Mit Google fortfahren", or: "oder", name: "Dein Name", email: "E-Mail", pass: "Passwort (mind. 6 Zeichen)",
            do_login: "Anmelden", do_signup: "Konto erstellen", forgot: "Passwort vergessen", reset_sent: "Ein Link zum Zurücksetzen wurde an deine E-Mail gesendet.", need_email: "Gib zuerst deine E-Mail-Adresse ein.",
            why: "Mit einem Konto ist dein Fortschritt (gelernte Fälle, Statistiken, eigene Algorithmen) auf jedem Gerät dabei und du nimmst an der Tagesbestenliste teil.",
            privacy: "Mit der Anmeldung akzeptierst du den <a href=\"/gizlilik\">Datenschutzhinweis</a>.", close: "Schließen", profile: "Mein Profil",
            e_cred: "E-Mail oder Passwort falsch.", e_inuse: "Mit dieser E-Mail gibt es schon ein Konto. Versuch dich anzumelden.", e_weak: "Das Passwort muss mindestens 6 Zeichen lang sein.",
            e_email: "Ungültige E-Mail-Adresse.", e_many: "Zu viele Versuche. Versuch es etwas später.", e_net: "Du scheinst offline zu sein.",
            e_popup: "Das Pop-up wurde blockiert. Erlaube Pop-ups und versuch es erneut.", e_domain: "Die Anmeldung ist für diese Adresse noch nicht freigeschaltet.",
            e_name: "Der Name muss 2–20 Zeichen lang sein.", e_gen: "Anmeldung fehlgeschlagen. Versuch es erneut.", e_load: "Anmeldung konnte nicht geladen werden. Prüfe deine Internetverbindung." },
        ar: { login: "دخول", login_t: "تسجيل الدخول", signup_t: "إنشاء حساب", google: "المتابعة باستخدام Google", or: "أو", name: "اسمك", email: "البريد الإلكتروني", pass: "كلمة المرور (6 أحرف على الأقل)",
            do_login: "تسجيل الدخول", do_signup: "إنشاء الحساب", forgot: "نسيت كلمة المرور", reset_sent: "أُرسل رابط إعادة تعيين كلمة المرور إلى بريدك.", need_email: "اكتب بريدك الإلكتروني أولاً.",
            why: "مع الحساب يرافقك تقدّمك (الحالات التي تعرفها والإحصاءات وخوارزمياتك) على كل الأجهزة وتشارك في ترتيب اليوم.",
            privacy: "بتسجيل الدخول توافق على <a href=\"/gizlilik\">سياسة الخصوصية</a>.", close: "إغلاق", profile: "ملفي",
            e_cred: "البريد أو كلمة المرور غير صحيحة.", e_inuse: "يوجد حساب بهذا البريد بالفعل. جرّب تسجيل الدخول.", e_weak: "يجب أن تتكوّن كلمة المرور من 6 أحرف على الأقل.",
            e_email: "عنوان البريد غير صالح.", e_many: "محاولات كثيرة جداً. حاول لاحقاً.", e_net: "يبدو أنك غير متصل بالإنترنت.",
            e_popup: "تم حظر النافذة المنبثقة. اسمح بالنوافذ المنبثقة وحاول مجدداً.", e_domain: "تسجيل الدخول غير مفعّل لهذا العنوان بعد.",
            e_name: "يجب أن يكون الاسم من 2 إلى 20 حرفاً.", e_gen: "تعذّر تسجيل الدخول. حاول مجدداً.", e_load: "تعذّر تحميل تسجيل الدخول. تحقّق من اتصالك." }
    };
    function lang() { try { return localStorage.getItem("site-lang") || "tr"; } catch (e) { return "tr"; } }
    function t(k) { return (TXT[lang()] || TXT.tr)[k] || TXT.tr[k] || k; }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) {
        try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }
        catch (e) {
            // Depo doluysa (QuotaExceeded) kayıtlar sessizce kayboluyordu (ör. okunan bildirimler her açılışta yeni görünür):
            // yeniden indirilebilen önbellekleri sil ve bir kez daha dene
            try {
                var del = [];
                for (var i = 0; i < localStorage.length; i++) { var kk = localStorage.key(i); if (kk && /^(ra-gw-c:|ra-cfg-cache$)/.test(kk)) del.push(kk); }
                del.forEach(function (kk) { localStorage.removeItem(kk); });
                if (v !== null) localStorage.setItem(k, v);
            } catch (e2) {}
        }
    }

    var enabled = !!(cfg.apiKey && cfg.projectId && cfg.authDomain);

    /* ---------- SDK ---------- */
    var fb = null, auth = null, sdkP = null, user = null, listeners = [], fbApp = null, fsP = null, authResolved = false;
    // Giriş sorunu: sebebini ekranda göster (telefonda konsol olmadığı için) ve "Giriş" butonuna dön
    function authErr(msg) {
        try { console.error(msg); } catch (e) {}
        lsSet(SIGNED_KEY, null); lsSet(HINT_KEY, null); renderNav();
        // "oturum geri yükleniyor" durumu bitti: üyelere özel sayfalar kilitlensin
        listeners.forEach(function (f) { try { f(null); } catch (e) {} });
        setTimeout(function () { try { showToast("⚠️ " + msg + " Sayfayı yenile ya da tekrar giriş yap."); } catch (e) {} }, 300);
    }
    // Firestore SDK (yalnız canlı dinleme gereken sayfalarda yüklenir; auth ile aynı uygulamayı paylaşır)
    function firestore() {
        if (fsP) return fsP;
        fsP = loadSDK().then(function () { return import("/js/vendor/firebase/firebase-firestore.js?v=" + V); }).then(function (fs) {
            return { fs: fs, db: fs.getFirestore(fbApp) };
        });
        fsP.catch(function () { fsP = null; });
        return fsP;
    }
    // Android uygulamasında (TWA) Google girişi açılır pencereyle çalışmaz; yönlendirme ile yapılır.
    // Yönlendirmenin üçüncü taraf depolama engeline takılmaması için giriş yardımcısı sitenin kendi
    // alan adından sunulur (/__/auth/*, .github/workflows/auth-helper.yml ile Firebase'den kopyalanır).
    function inApp() { return !!window.RA_APP; }
    function authDomain() { return (inApp() && cfg.authDomainApp) || cfg.authDomain; }
    function googleIn(m, p) {
        // Android uygulaması (kendi WebView'i): Google, uygulama içi tarayıcıda girişi engeller → Android'in Google giriş penceresi
        if (window.RAApp && RAApp.native) {
            return RAApp.call("googleSignIn").then(function (r) {
                if (r && r.token) return m.signInWithCredential(auth, m.GoogleAuthProvider.credential(r.token));
                var msg = (r && r.msg) || "";
                var e = new Error(msg || "Google girişi yapılamadı");
                // Hesap seçildikten sonra gelen "iptal" çoğu zaman gerçek iptal değildir: uygulamanın imza
                // parmak izi (SHA-1) Firebase'de kayıtlı değilse Google "[16] Account reauth failed" döner
                // ve bu iptal gibi görünür. Gerçek iptal değilse kullanıcıya hata göster, sessizce yutma.
                var realCancel = r && r.err === "cancel" && !/\[\d+\]|reauth|developer|config/i.test(msg);
                e.code = realCancel ? "auth/popup-closed-by-user" : r && r.err === "unavailable" ? "auth/operation-not-supported-in-this-environment" : "auth/app-google-" + ((r && r.err) || "fail");
                try { console.warn("Android Google girişi:", r); } catch (x) {}
                throw e;
            });
        }
        if (inApp()) return m.signInWithRedirect(auth, p);
        return m.signInWithPopup(auth, p).catch(function (err) {
            if (err && /popup-blocked|operation-not-supported/.test(err.code || "")) return m.signInWithRedirect(auth, p);
            throw err;
        });
    }
    function loadSDK() {
        if (sdkP) return sdkP;
        // Yükleme bir kez başarısız olursa (bozuk önbellek, kesik bağlantı) önbelleği atlayarak bir kez daha dene
        var imp = import("/js/vendor/firebase/firebase-auth.js?v=" + V).catch(function (e) {
            console.warn("Firebase giriş modülü yüklenemedi, tekrar deneniyor:", e);
            return import("/js/vendor/firebase/firebase-auth.js?v=" + V + "&r=" + Date.now());
        });
        sdkP = imp.then(function (m) {
            fb = m;
            var app = fbApp = m.initializeApp({ apiKey: cfg.apiKey, authDomain: authDomain(), projectId: cfg.projectId, appId: cfg.appId });
            auth = m.getAuth(app);
            if (cfg.emulator && cfg.emulator.auth) m.connectAuthEmulator(auth, cfg.emulator.auth, { disableWarnings: true });
            try { auth.languageCode = lang(); } catch (e) {}
            m.onAuthStateChanged(auth, function (u) {
                user = u; authResolved = true;
                lsSet(SIGNED_KEY, u ? "1" : null);
                lsSet(HINT_KEY, u ? JSON.stringify({ n: u.displayName || "", p: u.photoURL || "", a: isAdmin() ? 1 : 0 }) : null);
                // Oturum yok (çıkış yapıldı ya da süresi doldu): cihazda kalan kişisel veriyi sil
                if (!u && window.raPurgePrivate) raPurgePrivate();
                renderNav();
                if (u) { closeModal(); startSync(); logSession(); checkLogoutAll(); checkSuspended(); ensurePush(); } else { stopSync(); setTimeout(checkRemovedSignedOut, 1500); }
                listeners.forEach(function (f) { try { f(u); } catch (e) {} });
                try { document.dispatchEvent(new CustomEvent("account-change", { detail: u })); } catch (e) {}
            });
            // Yönlendirmeyle girişten dönüldüyse hata varsa göster
            m.getRedirectResult(auth).catch(function (e) { if (e && e.code && !/no-auth-event|redirect-cancelled/.test(e.code)) setTimeout(function () { try { showToast("⚠️ " + errMsg(e)); } catch (x) {} }, 400); });
            return m;
        });
        sdkP.catch(function (e) {
            sdkP = null;
            authErr("Giriş sistemi yüklenemedi: " + ((e && (e.message || e.code)) || e));
        });
        // Giriş 12 sn içinde geri yüklenemezse kullanıcıyı "giriş bekleniyor" durumunda bırakma
        setTimeout(function () {
            if (!user && lsGet(SIGNED_KEY) === "1" && !authResolved) authErr("Oturum geri yüklenemedi (zaman aşımı).");
        }, 12000);
        return sdkP;
    }

    /* ---------- navbar butonu + hesap menüsü ---------- */
    var MENU_TXT = {
        tr: { profile: "Profilim", settings: "Ayarlar", help: "Yardım", logout: "Çıkış yap", rate: "Uygulamayı puanla" },
        en: { profile: "My profile", settings: "Settings", help: "Help", logout: "Sign out", rate: "Rate the app" },
        fr: { profile: "Mon profil", settings: "Paramètres", help: "Aide", logout: "Déconnexion", rate: "Noter l'app" },
        ru: { profile: "Мой профиль", settings: "Настройки", help: "Помощь", logout: "Выйти", rate: "Оценить приложение" },
        de: { profile: "Mein Profil", settings: "Einstellungen", help: "Hilfe", logout: "Abmelden", rate: "App bewerten" },
        ar: { profile: "ملفي", settings: "الإعدادات", help: "مساعدة", logout: "تسجيل الخروج", rate: "قيّم التطبيق" }
    };
    function mt(k) { return (MENU_TXT[lang()] || MENU_TXT.tr)[k] || MENU_TXT.tr[k]; }
    var navBtn = null, navWrap = null, navMenu = null;
    function accMenuHtml() {
        return '<a class="acc-mi" href="/icerikler/profil">👤 ' + esc(mt("profile")) + '</a>' +
            '<a class="acc-mi" href="/ayarlar">⚙️ ' + esc(mt("settings")) + '</a>' +
            '<a class="acc-mi" href="/icerikler/sss">❓ ' + esc(mt("help")) + '</a>' +
            // uygulamanın içinden girenlere: Play Store'da puan ver
            (window.RA_PLAY && RA_PLAY.native() ? '<a class="acc-mi" href="' + esc(RA_PLAY.rateUrl()) + '">⭐ ' + esc(mt("rate")) + '</a>' : '') +
            '<button type="button" class="acc-mi danger" data-act="logout">🚪 ' + esc(mt("logout")) + '</button>';
    }
    function bindAccMenu() {
        var o = navMenu.querySelector('[data-act="logout"]');
        if (o) o.onclick = function () { navWrap.classList.remove("open"); signOut(); };
    }
    function renderNav() {
        if (!enabled) return;
        var right = document.querySelector(".nav-right");
        if (!right) return;
        if (!navWrap) {
            navWrap = document.createElement("div"); navWrap.className = "acc-wrap"; navWrap.id = "accWrap";
            navBtn = document.createElement("a"); navBtn.className = "acc-btn"; navBtn.id = "accBtn";
            navMenu = document.createElement("div"); navMenu.className = "acc-menu"; navMenu.id = "accMenu"; navMenu.setAttribute("role", "menu");
            navWrap.appendChild(navBtn); navWrap.appendChild(navMenu);
            var lang0 = document.getElementById("langSwitcher");
            right.insertBefore(navWrap, lang0 || null);
            navBtn.addEventListener("click", function (e) {
                e.preventDefault();
                if (user || lsGet(SIGNED_KEY) === "1") navWrap.classList.toggle("open");
                else openLogin();
            });
            document.addEventListener("click", function (e) { if (navWrap && !navWrap.contains(e.target)) navWrap.classList.remove("open"); });
        }
        // Daha önce giriş yapılmışsa, oturum geri yüklenene kadar "giriş yap" GÖSTERME (flicker önlenir)
        var restoring = !user && lsGet(SIGNED_KEY) === "1";
        if (user || restoring) {
            var prof = (function () { try { return JSON.parse(lsGet(PROF_KEY)) || {}; } catch (e) { return {}; } })();
            var hint = (function () { try { return JSON.parse(lsGet(HINT_KEY)) || {}; } catch (e) { return {}; } })();
            var nm = (user && (user.displayName || (user.email || "?").split("@")[0])) || prof.name || hint.n || "·";
            var photo = user ? user.photoURL : hint.p;
            navBtn.href = "/icerikler/profil";
            navBtn.title = t("profile") + (user ? " · " + nm : "");
            navBtn.setAttribute("aria-label", t("profile"));
            navBtn.classList.add("in");
            navBtn.innerHTML = photo
                ? '<img src="' + esc(photo) + '" alt="" referrerpolicy="no-referrer">'
                : '<span class="acc-ini">' + esc((nm.charAt(0) || "·").toUpperCase()) + '</span>';
            navMenu.innerHTML = accMenuHtml(); bindAccMenu();
        } else {
            navBtn.href = LOGIN_URL;
            navBtn.classList.remove("in");
            navBtn.title = t("login_t");
            navBtn.setAttribute("aria-label", t("login_t"));
            navBtn.innerHTML = '<span class="acc-ico" aria-hidden="true">👤</span><span class="acc-txt">' + esc(t("login")) + '</span>';
            navWrap.classList.remove("open"); navMenu.innerHTML = "";
        }
    }

    /* ---------- giriş penceresi ---------- */
    var modal = null, tab = "login";
    function errMsg(err) {
        var c = (err && err.code) || "";
        if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return t("e_cred");
        if (/email-already-in-use/.test(c)) return t("e_inuse");
        if (/weak-password/.test(c)) return t("e_weak");
        if (/invalid-email|missing-email/.test(c)) return t("e_email");
        if (/too-many-requests/.test(c)) return t("e_many");
        if (/network-request-failed/.test(c)) return t("e_net");
        if (/popup-blocked/.test(c)) return t("e_popup");
        if (/unauthorized-domain/.test(c)) return t("e_domain");
        if (/^auth\/app-google-/.test(c)) return t("e_gen") + " (" + c.slice(5) + (err.message ? ": " + err.message : "") + ")";
        return t("e_gen") + (c ? " (" + c + ")" : "");
    }
    function buildModal() {
        modal = document.createElement("div");
        modal.className = "acc-modal";
        modal.innerHTML = '<div class="acc-box" role="dialog" aria-modal="true" aria-labelledby="accTitle">' +
            '<button type="button" class="acc-x" data-x>✕</button>' +
            '<div class="acc-tabs" role="tablist"><button type="button" class="acc-tab" data-tab="login"></button><button type="button" class="acc-tab" data-tab="signup"></button></div>' +
            '<h3 id="accTitle" class="sr"></h3><p class="acc-why"></p>' +
            '<button type="button" class="acc-google"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg><span></span></button>' +
            '<div class="acc-or"><span></span></div>' +
            '<form class="acc-form" novalidate>' +
            '<input type="text" name="name" autocomplete="nickname" maxlength="20" class="acc-in acc-name">' +
            '<input type="email" name="email" autocomplete="email" class="acc-in" required>' +
            '<input type="password" name="pass" autocomplete="current-password" class="acc-in" minlength="6" required>' +
            '<p class="acc-err" role="alert"></p>' +
            '<button type="submit" class="acc-submit"></button>' +
            '<button type="button" class="acc-forgot"></button>' +
            '</form><p class="acc-priv"></p></div>';
        document.body.appendChild(modal);
        modal.addEventListener("click", function (e) {
            if (e.target === modal || e.target.closest("[data-x]")) closeModal();
            var tb = e.target.closest(".acc-tab"); if (tb) { tab = tb.getAttribute("data-tab"); renderModal(); }
        });
        modal.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") closeModal(); });
        modal.addEventListener("keyup", function (e) { e.stopPropagation(); });
        modal.querySelector(".acc-google").addEventListener("click", google);
        modal.querySelector(".acc-form").addEventListener("submit", function (e) { e.preventDefault(); emailSubmit(); });
        modal.querySelector(".acc-forgot").addEventListener("click", forgot);
    }
    function renderModal() {
        var q = function (s) { return modal.querySelector(s); };
        Array.prototype.forEach.call(modal.querySelectorAll(".acc-tab"), function (b) {
            var k = b.getAttribute("data-tab"); b.textContent = t(k === "login" ? "login_t" : "signup_t");
            b.classList.toggle("on", k === tab); b.setAttribute("aria-selected", k === tab ? "true" : "false");
        });
        q("#accTitle").textContent = t(tab === "login" ? "login_t" : "signup_t");
        q(".acc-why").textContent = t("why");
        q(".acc-google span").textContent = t("google");
        q(".acc-or span").textContent = t("or");
        q(".acc-name").placeholder = t("name"); q(".acc-name").hidden = tab !== "signup";
        q("[name=email]").placeholder = t("email");
        q("[name=pass]").placeholder = t("pass");
        q("[name=pass]").autocomplete = tab === "signup" ? "new-password" : "current-password";
        q(".acc-submit").textContent = t(tab === "login" ? "do_login" : "do_signup");
        q(".acc-forgot").textContent = t("forgot"); q(".acc-forgot").hidden = tab !== "login";
        q(".acc-priv").innerHTML = t("privacy");
        q(".acc-x").setAttribute("aria-label", t("close"));
    }
    function setErr(m, ok) { var e = modal.querySelector(".acc-err"); e.textContent = m || ""; e.classList.toggle("ok", !!ok); }
    function busy(b) { Array.prototype.forEach.call(modal.querySelectorAll("button, input"), function (x) { if (!x.hasAttribute("data-x")) x.disabled = b; }); }
    var LOGIN_URL = "/giris";
    // Giriş artık ayrı sayfada (panel değil): mevcut sayfaya dönebilmek için ?return eklenir
    function openLogin(which) {
        if (!enabled) return;
        if (user) return;
        var here = location.pathname + location.search;
        if (location.pathname.replace(/\.html$/, "") === LOGIN_URL) return;
        var ret = /\/giris/.test(here) ? "" : "?return=" + encodeURIComponent(here) + (which === "signup" ? "&mod=signup" : "");
        location.href = LOGIN_URL + ret;
    }
    function closeModal() { if (modal) modal.classList.remove("open"); }
    /* ---------- giriş sayfası (giris.html) için genel API ---------- */
    function doGoogle() {
        return loadSDK().then(function (m) {
            var p = new m.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
            return googleIn(m, p);
        });
    }
    function doEmail(mode, email, pass, name) {
        return loadSDK().then(function (m) {
            if (mode === "signup") return m.createUserWithEmailAndPassword(auth, email, pass).then(function (cred) {
                return m.updateProfile(cred.user, { displayName: name }).then(function () { user = auth.currentUser; renderNav(); });
            });
            return m.signInWithEmailAndPassword(auth, email, pass);
        });
    }
    function doReset(email) { return loadSDK().then(function (m) { return m.sendPasswordResetEmail(auth, email); }); }
    function google() {
        setErr(""); busy(true);
        loadSDK().then(function (m) {
            var p = new m.GoogleAuthProvider();
            p.setCustomParameters({ prompt: "select_account" });
            return googleIn(m, p);
        }).catch(function (err) {
            if (err && /popup-closed-by-user|cancelled-popup-request/.test(err.code || "")) return;
            setErr(err && err.code ? errMsg(err) : t("e_load"));
        }).then(function () { busy(false); });
    }
    function emailSubmit() {
        var f = modal.querySelector(".acc-form"), email = f.email.value.trim(), pass = f.pass.value, name = f.name.value.replace(/\s+/g, " ").trim();
        if (tab === "signup" && (name.length < 2 || name.length > 20)) { setErr(t("e_name")); return; }
        setErr(""); busy(true);
        loadSDK().then(function (m) {
            if (tab === "login") return m.signInWithEmailAndPassword(auth, email, pass);
            return m.createUserWithEmailAndPassword(auth, email, pass).then(function (cred) {
                return m.updateProfile(cred.user, { displayName: name }).then(function () { user = auth.currentUser; renderNav(); });
            });
        }).catch(function (err) { setErr(err && err.code ? errMsg(err) : t("e_load")); }).then(function () { busy(false); });
    }
    function forgot() {
        var email = modal.querySelector("[name=email]").value.trim();
        if (!email) { setErr(t("need_email")); modal.querySelector("[name=email]").focus(); return; }
        busy(true);
        loadSDK().then(function (m) { return m.sendPasswordResetEmail(auth, email); })
            .then(function () { setErr(t("reset_sent"), true); }, function (err) { setErr(errMsg(err)); })
            .then(function () { busy(false); });
    }

    /* ---------- Firestore REST (giriş belirteciyle) ---------- */
    function base() { return ((cfg.emulator && cfg.emulator.firestore) || "https://firestore.googleapis.com") + "/v1/projects/" + cfg.projectId + "/databases/(default)/documents"; }
    function docName(path) { return "projects/" + cfg.projectId + "/databases/(default)/documents/" + path; }
    function token() { return user ? user.getIdToken() : Promise.reject(new Error("signed-out")); }
    function api(path, opts) {
        return token().then(function (tk) {
            opts = opts || {};
            opts.headers = Object.assign({ "Authorization": "Bearer " + tk, "Content-Type": "application/json" }, opts.headers || {});
            return fetch(base() + path, opts);
        });
    }

    /* ---------- senkron ---------- */
    var SYNC_PREFIX = ["algo-progress-", "algo-set-", "recog-"];
    var SYNC_KEYS = ["site-prefs-v1", "custom-algs-v1", "trainer-stats-v1", "roadmap-done-v1", "roadmap-track-v1", "daily-results-v1", "daily-sent-v1", "smart-solves-v1", "vcube-times-v1", "activity-days-v1", "daily-name-v1", "comp-stats-v1", "lessons-v1"];
    function synced(k) { return SYNC_KEYS.indexOf(k) >= 0 || SYNC_PREFIX.some(function (p) { return k.indexOf(p) === 0; }); }
    function localKeys() { var out = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && synced(k)) out.push(k); } } catch (e) {} return out; }
    function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ":" + s.length; }
    function loadMeta() { try { return JSON.parse(lsGet(META_KEY)) || {}; } catch (e) { return {}; } }
    function saveMeta(m) { lsSet(META_KEY, JSON.stringify(m)); }
    function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
    function isObj(o) { return o && typeof o === "object" && !Array.isArray(o); }
    // İki cihazda da değişmiş kayıtları birleştir
    function merge(k, loc, cl) {
        var a = parse(loc), b = parse(cl);
        if (!isObj(a) || !isObj(b)) return loc;
        var o = {}, x;
        if (k.indexOf("algo-progress-") === 0) { // "known" > "learning"
            for (x in b) o[x] = b[x];
            for (x in a) if (!(x in o) || a[x] === "known") o[x] = a[x];
            return JSON.stringify(o);
        }
        if (k === "trainer-stats-v1") { // case başına daha çok çözülmüş olanı al
            for (x in b) o[x] = b[x];
            for (x in a) {
                if (!isObj(a[x]) || !isObj(o[x])) { if (!(x in o)) o[x] = a[x]; continue; }
                var s = Object.assign({}, o[x]);
                for (var c in a[x]) if (!s[c] || ((a[x][c] && a[x][c].n) || 0) >= ((s[c] && s[c].n) || 0)) s[c] = a[x][c];
                o[x] = s;
            }
            return JSON.stringify(o);
        }
        if (k.indexOf("recog-") === 0) return ((a.n || 0) >= (b.n || 0)) ? loc : cl;
        if (k === "comp-stats-v1") { // odalar ve turlar: iki cihazdakinin birleşimi
            o.rooms = Object.assign({}, b.rooms || {}, a.rooms || {}); o.r = Object.assign({}, b.r || {}, a.r || {});
            // onay (double check) sonucu bir cihazda varsa o kayıt geçerli (admin düzeltmesi dahil)
            for (x in b.r || {}) if (b.r[x] && b.r[x].ok != null && (!a.r || !a.r[x] || a.r[x].ok == null)) o.r[x] = b.r[x];
            if (a.inp || b.inp) o.inp = a.inp || b.inp;
            return JSON.stringify(o);
        }
        if (k === "site-prefs-v1") return (b.t || 0) >= (a.t || 0) ? cl : loc; // en son seçilen tema geçerli
        if (k === "activity-days-v1") { // günlük seri: iki cihazın günleri birleşir, aynı günde çok olan sayı
            for (x in b) o[x] = b[x];
            for (x in a) o[x] = Math.max(+a[x] || 0, +o[x] || 0);
            return JSON.stringify(o);
        }
        // diğerleri: birleşim, çakışmada bu cihaz
        for (x in b) o[x] = b[x];
        for (x in a) o[x] = a[x];
        return JSON.stringify(o);
    }
    var syncing = false, pushTimer = 0, synced1 = false, STAMP_KEY = "ra-stamp";
    // Bu cihazın kimliği (senkron damgasında kendi yazdığını tanımak için; buluta senkronlanmaz)
    function devId() {
        var d = lsGet("ra-dev-id");
        if (!d) { d = Date.now().toString(36) + Math.random().toString(36).slice(2, 10); lsSet("ra-dev-id", d); }
        return d;
    }
    // Başka cihazda (ör. mobil uygulama) yeni kayıt var mı? Tek belge okur; varsa tam senkron yapar.
    // Önceden tam senkron 6 saatte bir olduğu için uygulamadaki çözümler siteye saatlerce geçmiyordu.
    var lastCheck = 0;
    // Başka cihazda değişiklik var mı (1 okuma): sayfa açık dururken 10 dk'da, sayfaya/uygulamaya dönünce en sık 2 dk'da bir
    function checkRemote(gap) {
        if (!user || syncing || !synced1 || Date.now() - lastCheck < (gap || 600000)) return;
        var meta = loadMeta(); if (meta.uid !== user.uid) return;
        lastCheck = Date.now();
        api("/users/" + user.uid + "/kv/" + STAMP_KEY, { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
            var f = (d && d.fields) || {}, t = +((f.t && f.t.integerValue) || 0), v = f.v && f.v.stringValue;
            if (t > (loadMeta().stamp || 0) && v !== devId()) fullSync();
        }).catch(function () {});
    }
    function pull() {
        return api("/users/" + user.uid + "/kv?pageSize=300").then(function (r) {
            if (!r.ok) throw new Error("pull " + r.status);
            return r.json();
        }).then(function (j) {
            var cloud = {};
            (j.documents || []).forEach(function (d) {
                var k = decodeURIComponent(d.name.split("/").pop()), f = d.fields || {};
                if (f.v && typeof f.v.stringValue === "string") cloud[k] = { v: f.v.stringValue, t: +(f.t && f.t.integerValue || 0) };
            });
            return cloud;
        });
    }
    function push(keys, meta, keepalive) {
        if (!keys.length) return Promise.resolve();
        return token().then(function (tk) {
            var now = Date.now(), writes = keys.map(function (k) {
                var v = lsGet(k);
                return { update: { name: docName("users/" + user.uid + "/kv/" + encodeURIComponent(k)), fields: { v: { stringValue: v == null ? "" : v }, t: { integerValue: String(now) } } } };
            });
            // Değişiklik damgası: diğer cihazlar (uygulama ↔ site) tek okumayla yeni veri olduğunu anlar
            writes.push({ update: { name: docName("users/" + user.uid + "/kv/" + STAMP_KEY), fields: { v: { stringValue: devId() }, t: { integerValue: String(now) } } } });
            return fetch(base() + ":commit", { method: "POST", keepalive: !!keepalive, headers: { "Authorization": "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify({ writes: writes }) })
                .then(function (r) {
                    if (!r.ok) throw new Error("push " + r.status);
                    keys.forEach(function (k) { meta.h[k] = hash(lsGet(k)); meta.t[k] = now; });
                    meta.stamp = Math.max(meta.stamp || 0, now);
                    saveMeta(meta);
                });
        });
    }
    // Giriş yapınca / sayfa açılınca: buluttakini al, birleştir, değişenleri gönder
    function fullSync() {
        if (!user || syncing) return Promise.resolve();
        syncing = true;
        var meta = loadMeta();
        var firstSync = meta.uid !== user.uid;
        if (firstSync) meta = { uid: user.uid, h: {}, t: {} }; // bu cihazda bu hesapla ilk senkron
        meta.h = meta.h || {}; meta.t = meta.t || {};
        var applied = 0;
        return pull().then(function (cloud) {
            if (firstSync) { if (cloud["wipe-v1"]) lsSet("ra-wipe-seen", String(+cloud["wipe-v1"].v || cloud["wipe-v1"].t)); }
            else if (applyRemoteWipe(cloud)) { meta = { uid: user.uid, h: {}, t: {} }; applied++; }
            if (cloud[STAMP_KEY]) meta.stamp = Math.max(meta.stamp || 0, cloud[STAMP_KEY].t);
            var keys = {}, up = [], prefs0 = lsGet("site-prefs-v1");
            localKeys().forEach(function (k) { keys[k] = 1; });
            Object.keys(cloud).forEach(function (k) { if (synced(k)) keys[k] = 1; });
            Object.keys(keys).forEach(function (k) {
                var loc = lsGet(k), cl = cloud[k];
                var locChanged = loc !== null && hash(loc) !== meta.h[k];
                var clChanged = cl && cl.t > (meta.t[k] || 0);
                if (cl && loc === null) { lsSet(k, cl.v); applied++; meta.h[k] = hash(cl.v); meta.t[k] = cl.t; return; }
                if (!cl) { if (loc !== null) up.push(k); return; }
                if (loc === cl.v) { meta.h[k] = hash(loc); meta.t[k] = Math.max(cl.t, meta.t[k] || 0); return; }
                if (clChanged && !locChanged) { lsSet(k, cl.v); applied++; meta.h[k] = hash(cl.v); meta.t[k] = cl.t; return; }
                if (locChanged && !clChanged) { up.push(k); return; }
                // ikisi de değişmiş: birleştir
                var m = merge(k, loc, cl.v);
                if (m !== loc) { lsSet(k, m); applied++; }
                up.push(k);
            });
            saveMeta(meta);
            // tema tercihleri buluttan değiştiyse uygula (sayfa yenilenince yeni tema açılır)
            if (lsGet("site-prefs-v1") !== prefs0 && window.raApplyPrefs) raApplyPrefs(lsGet("site-prefs-v1"));
            return push(up, meta);
        }).then(function () {
            syncing = false;
            synced1 = true;
            try { document.dispatchEvent(new CustomEvent("account-synced", { detail: { applied: applied } })); } catch (e) {}
            // Sayfa eski verilerle çizildiyse bir kez yenile (döngüye girmesin)
            if (applied && !window.RA_NO_SYNC_RELOAD) {
                var last = +(sessionStorage.getItem("ra-sync-reload") || 0);
                if (Date.now() - last > 15000) { sessionStorage.setItem("ra-sync-reload", String(Date.now())); location.reload(); }
            }
        }, function (e) { syncing = false; console.warn("Senkron başarısız:", e); });
    }
    // Bu cihazdaki değişiklikleri gönder (periyodik ve sayfadan çıkarken)
    function pushChanged(keepalive) {
        if (!user || syncing || !synced1) return Promise.resolve();
        var meta = loadMeta(); if (meta.uid !== user.uid) return Promise.resolve();
        meta.h = meta.h || {}; meta.t = meta.t || {};
        var ch = localKeys().filter(function (k) { return hash(lsGet(k)) !== meta.h[k]; });
        return push(ch, meta, keepalive).catch(function () {});
    }
    // Firestore kotasını korumak için: aynı işi kısa sürede tekrar yapma (sayfa geçişlerinde)
    function every(key, ms) {
        var k = "ra-thr-" + key + (user ? "-" + user.uid : ""), last = +(lsGet(k) || 0);
        if (Date.now() - last < ms) return false;
        lsSet(k, String(Date.now())); return true;
    }
    function startSync() {
        // tam senkron (tüm kayıtları buluttan çekme) 5 dakikada bir; arada yalnız değişenler gönderilir
        var meta = loadMeta();
        // ücretsiz veritabanı kotası için: tam senkron 6 saatte bir (arada değişenler yine gönderilir)
        if (meta.uid === user.uid && !every("sync", 6 * 3600000)) {
            synced1 = true;
            try { document.dispatchEvent(new CustomEvent("account-synced", { detail: { applied: 0, quick: true } })); } catch (e) {}
            checkRemote(120000);
        } else fullSync();
        clearInterval(pushTimer);
        pushTimer = setInterval(function () { pushChanged(false); }, 20000);
    }
    function stopSync() { clearInterval(pushTimer); synced1 = false; }
    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") pushChanged(true);
        else { checkRemote(120000); beat(); } // uygulama/sekme geri açılınca: diğer cihazdaki değişiklikleri al, çevrimiçi göster
    });
    window.addEventListener("pagehide", function () { pushChanged(true); });

    /* ---------- hesap işlemleri ---------- */
    function signOut() {
        return pushChanged(false).then(function () { return loadSDK(); }).then(function (m) { return m.signOut(auth); }).then(function () {
            lsSet(META_KEY, null);
            if (window.raPurgePrivate) raPurgePrivate(); // çıkış yapınca ilerleme, geçmiş vb. bu cihazda görünmesin
        });
    }
    function setName(name) {
        return loadSDK().then(function (m) { return m.updateProfile(auth.currentUser, { displayName: name }); }).then(function () {
            user = auth.currentUser; renderNav();
            listeners.forEach(function (f) { try { f(user); } catch (e) {} });
        });
    }
    // Hesabı sil: buluttaki kayıtlar, sıralama girdileri ve hesap
    /* ---------- veri silme ---------- */
    var LOCAL_DATA_RE = /^algo-progress-|^algo-set-|^recog-|^trainer-|^roadmap-|^daily-results-v1|^daily-sent-v1|^custom-algs-v1/;
    function wipeLocal() {
        var del = [];
        try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && LOCAL_DATA_RE.test(k)) del.push(k); } } catch (e) {}
        del.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        return del.length;
    }
    function sentDays() {
        var sent = parse(lsGet("daily-sent-v1")) || {}, out = [];
        Object.keys(sent).forEach(function (d) { var p = d.split("-"); if (p.length === 3) out.push(Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000)); });
        // Bu cihazda kaydı olmayan günler de silinsin: son ~1 yılın tamamı (olmayan belgeyi silmek zararsız)
        var td = Math.floor(Date.now() / 86400000);
        for (var d = td - 370; d <= td + 1; d++) if (out.indexOf(d) < 0) out.push(d);
        return out;
    }
    function commit(writes) {
        if (!writes.length) return Promise.resolve();
        var chunks = []; for (var i = 0; i < writes.length; i += 400) chunks.push(writes.slice(i, i + 400));
        return chunks.reduce(function (p, w) {
            return p.then(function () { return token(); }).then(function (tk) {
                return fetch(base() + ":commit", { method: "POST", headers: { "Authorization": "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify({ writes: w }) })
                    .then(function (r) { if (!r.ok) throw new Error("commit " + r.status); });
            });
        }, Promise.resolve());
    }
    // Bir alt koleksiyondaki tüm belge yolları (sayfalı)
    function listPaths(path) {
        var out = [];
        function page(tok) {
            return api(path + "?pageSize=300&mask.fieldPaths=zz" + (tok ? "&pageToken=" + encodeURIComponent(tok) : ""), { method: "GET" })
                .then(function (r) { return r.ok ? r.json() : {}; })
                .then(function (d) { (d.documents || []).forEach(function (x) { out.push(x.name); }); return d.nextPageToken ? page(d.nextPageToken) : out; });
        }
        return page("");
    }
    // Tüm ilerleme verisini sil: bu cihaz + bulut + sıralama girdileri. Diğer cihazlar da "wipe-v1" işaretini görünce siler.
    function wipeAllData() {
        var days = sentDays();
        var n = wipeLocal();
        if (!user) return Promise.resolve(n);
        var uid = user.uid, now = Date.now();
        return pull().then(function (cloud) {
            var writes = Object.keys(cloud).filter(function (k) { return k !== "wipe-v1"; }).map(function (k) { return { delete: docName("users/" + uid + "/kv/" + encodeURIComponent(k)) }; });
            days.forEach(function (dn) { writes.push({ delete: docName("days/" + dn + "/times/" + uid) }); });
            writes.push({ update: { name: docName("users/" + uid + "/kv/wipe-v1"), fields: { v: { stringValue: String(now) }, t: { integerValue: String(now) } } } });
            return commit(writes);
        }).then(function () {
            lsSet("ra-wipe-seen", String(now));
            saveMeta({ uid: uid, h: {}, t: {} });
            return Promise.all([writeProfile(), writeMeta()]);
        }).then(function () { return n; });
    }
    // Başka cihazda "verileri sil" yapıldıysa bu cihazdakini de temizle (eski veri geri gönderilmesin)
    function applyRemoteWipe(cloud) {
        var w = cloud["wipe-v1"]; if (!w) return false;
        var at = +w.v || w.t; if (!(at > +(lsGet("ra-wipe-seen") || 0))) return false;
        wipeLocal(); lsSet("ra-wipe-seen", String(at));
        return true;
    }
    // Hesabı sil: bulutta ne varsa (profil, ilerleme, ziyaretler, oturumlar, bildirimler, sıralama, bildirim aboneliği) ve Firebase hesabı
    function deleteAccount() {
        var uid = user && user.uid;
        if (!uid) return Promise.reject(new Error("signed-out"));
        var days = sentDays();
        return loadSDK().then(function (m) {
            // Uzun süredir girişliyse önce yeniden doğrula (veriler silinip hesap kalmasın)
            var u = auth.currentUser, last = Date.parse((u.metadata && u.metadata.lastSignInTime) || "") || 0;
            if (Date.now() - last < 4 * 60000) return m;
            var isG = u.providerData.some(function (p) { return p.providerId === "google.com"; });
            if (isG) return m.reauthenticateWithPopup(u, new m.GoogleAuthProvider()).then(function () { return m; });
            var pw = window.prompt(t("pass")); if (!pw) throw new Error("reauth-cancelled");
            return m.reauthenticateWithCredential(u, m.EmailAuthProvider.credential(u.email, pw)).then(function () { return m; });
        }).then(function (m) {
            return Promise.all(["kv", "visits", "sessions", "notifications", "meta"].map(function (c) { return listPaths("/users/" + uid + "/" + c); }))
                .then(function (lists) {
                    var writes = [].concat.apply([], lists).map(function (name) { return { delete: name }; });
                    days.forEach(function (dn) { writes.push({ delete: docName("days/" + dn + "/times/" + uid) }); });
                    writes.push({ delete: docName("users/" + uid) });
                    return commit(writes);
                })
                .then(function () { return api("/records/" + uid, { method: "DELETE" }).catch(function () {}); })
                .then(function () { return api("/roles/" + uid, { method: "DELETE" }).catch(function () {}); })
                .then(function () { return dropPushSub(); })
                .then(function () { return m.deleteUser(auth.currentUser); });
        }).then(clearAccountLocal);
    }

    /* ---------- herkese açık profil dokümanı + ziyaret kaydı ---------- */
    var ADMIN_EMAIL = "pikapikachuyt0@gmail.com";
    function isAdmin() { return !!(user && user.email === ADMIN_EMAIL && user.providerData && user.providerData.some(function (p) { return p.providerId === "google.com"; })); }
    var PROF_KEY = "ra-profile-v1"; // yerel profil tercihleri: { name, bio, joined }
    var STAT_SETS = [["oll", 57], ["pll", 21], ["2look-2lo", 10], ["2look-2lp", 6], ["f2l", 41], ["coll", 42], ["wv", 27], ["cll", 42], ["eg1", 42], ["eg2", 42], ["ortega-oll", 7], ["ortega-pbl", 5], ["roux-cmll", 42], ["zbll", 472], ["megaminx-oll", 19], ["megaminx-pll", 18], ["square1-shape", 89], ["square1-co", 7], ["square1-eo", 7], ["square1-cp", 35], ["square1-ep", 16]];
    function computeStats() {
        var known = 0, learning = 0, sets = {};
        STAT_SETS.forEach(function (s) {
            var o = parse(lsGet("algo-progress-" + s[0])) || {}, kn = 0, ln = 0;
            if (isObj(o)) for (var c in o) { if (o[c] === "known") kn++; else if (o[c] === "learning") ln++; }
            if (kn || ln) sets[s[0]] = { k: kn, l: ln, t: s[1] };
            known += kn; learning += ln;
        });
        var tr = parse(lsGet("trainer-stats-v1")) || {}, solves = 0;
        if (isObj(tr)) for (var set in tr) { var cs = tr[set]; if (isObj(cs)) for (var cc in cs) { var n = cs[cc] && cs[cc].n; if (typeof n === "number") solves += n; } }
        var dr = parse(lsGet("daily-results-v1")) || {}, best = 0, dcount = 0, dlist = [];
        if (isObj(dr)) for (var d in dr) {
            var r = dr[d]; dcount++; var v = r && r.t;
            if (typeof v === "number" && r.pen !== "dnf" && (!best || v < best)) best = v;
            if (r && typeof r.t === "number") dlist.push({ d: d.split(":")[0], t: r.t, pen: r.pen || "" });
        }
        dlist.sort(function (a, b) { return a.d < b.d ? 1 : -1; });
        // Ev yarışması: oda/tur sayısı, şampiyonluk, küp başına en iyi tekil ve Ao5 / Ao12
        var cs = parse(lsGet("comp-stats-v1")) || {}, comp = null;
        if (isObj(cs) && isObj(cs.r)) {
            comp = { rooms: Object.keys(cs.rooms || {}).length, rounds: 0, wins: 0, finals: 0, pb: {}, list: [] };
            for (var rk in cs.r) {
                var e = cs.r[rk]; if (!isObj(e)) continue;
                var okd = compOk(e); if (okd < 0) continue; // reddedilen yarışma hiç sayılmaz
                comp.list.push({ c: rk.split(":")[0], r: +rk.split(":")[1] || 0, i: e.i || undefined, nm: e.nm || "", ev: e.ev, n: e.n || 5, s: e.s, a: e.a, rk: e.rk, p: e.p, f: e.f ? 1 : 0, t: Array.isArray(e.t) ? e.t.slice(0, 12) : undefined, ts: e.ts || 0, pd: okd ? undefined : 1 });
                if (!okd) { comp.pending = (comp.pending || 0) + 1; continue; } // onay bekliyor: rekor sayılmaz
                if (recXc().indexOf(rk.split(":")[0]) >= 0) continue; // yönetici bu yarışmayı saymıyor (records/{uid}.xc)
                comp.rounds++;
                if (e.f) { comp.finals++; if (e.rk === 1) comp.wins++; }
                var pb = comp.pb[e.ev] || (comp.pb[e.ev] = {});
                // yöneticinin rekor tablosundan sildiği değerler (records/{uid}.xs) rekor sayılmaz; sıradaki en iyi geçer
                if (typeof e.s === "number" && !recX("s" + e.ev, e.s) && (!pb.s || e.s < pb.s)) pb.s = e.s;
                var ak = e.n === 12 ? "a12" : "a5";
                if (typeof e.a === "number" && !recX(ak + "_" + e.ev, e.a) && (!pb[ak] || e.a < pb[ak])) pb[ak] = e.a;
                // Ao12 finali: art arda 5 çözümün en iyi Ao5'i Ao5 rekoruna da sayılır (yönetici düzeltmesi varsa süre listesinden yeniden hesaplanır)
                if (e.n === 12) {
                    var b5 = Array.isArray(e.t) && e.t.length >= 5 ? bestAo5Of(e.t) : (typeof e.b5 === "number" ? e.b5 : null);
                    if (typeof b5 === "number" && !recX("a5_" + e.ev, b5) && (!pb.a5 || b5 < pb.a5)) pb.a5 = b5;
                }
            }
            // yöneticinin sabitlediği rekorlar (records/{uid}.pin): 0 = rekor yok, sayı = o değer
            var pins = recPins();
            REC_F.forEach(function (r) {
                if (!(r[0] in pins)) return;
                var pbx = comp.pb[r[1]] || (comp.pb[r[1]] = {});
                if (pins[r[0]] > 0) pbx[r[2]] = pins[r[0]]; else delete pbx[r[2]];
            });
            // geçmiş listesi: en yeni 40 tur (profil verisi sınırı için kısa; süreler dahil)
            comp.list.sort(function (x, y) { return y.ts - x.ts; });
            comp.list = comp.list.slice(0, 40);
            if (!comp.rounds && !comp.rooms && !comp.list.length) comp = null;
        }
        // Admin istatistikleri için sayaçlar: çözüm sayıları (akıllı küp / sanal küp / ev yarışması), giriş yöntemi, akıllı küp modelleri
        var len = function (k) { var v = parse(lsGet(k)); return Array.isArray(v) ? v.length : (isObj(v) && Array.isArray(v.list) ? v.list.length : 0); };
        var evn = 0; if (isObj(cs) && isObj(cs.r)) for (var rk2 in cs.r) { var e2 = cs.r[rk2]; if (isObj(e2)) evn += e2.n || 5; }
        var cnt = { sm: len("smart-solves-v1"), vc: len("vcube-times-v1"), ev: evn, tr: solves };
        if (isObj(cs) && isObj(cs.inp)) { cnt.mag = cs.inp.mag || 0; cnt.man = cs.inp.man || 0; }
        var cubes = parse(lsGet("ra-bt-cubes-v1")), cl = isObj(cubes) ? Object.keys(cubes).sort(function (a, b) { return cubes[b] - cubes[a]; }).slice(0, 5) : [];
        var out = { known: known, learning: learning, sets: sets, solves: solves, best: best, daily: dcount, dlist: dlist.slice(0, 20), comp: comp, cnt: cnt };
        if (cl.length) out.cubes = cl;
        // günlük seri (profilde görünür): c = o anki seri, b = en uzun, l = son çözüm günü (seri bayatladıysa profil sıfır gösterir)
        if (window.raStreak) { var sk = window.raStreak.info(); if (sk.days) out.streak = { c: sk.cur, b: sk.best, l: sk.last }; }
        return out;
    }
    // Ao12 süre listesinden (DNF = -1) art arda 5 çözümün en iyi Ao5'i (WCA: en iyi ve en kötü atılır)
    function bestAo5Of(t) {
        var best = null;
        for (var i = 0; i + 5 <= t.length; i++) {
            var w = t.slice(i, i + 5).map(function (x) { return x < 0 || x == null ? Infinity : x; }).sort(function (a, b) { return a - b; }).slice(1, 4);
            if (w.some(function (x) { return x === Infinity; })) continue;
            var a = Math.round((w[0] + w[1] + w[2]) / 3); if (best == null || a < best) best = a;
        }
        return best;
    }
    // Profil istatistiği en fazla 8000 karakter (kural sınırı). Kesip JSON'u bozmak yerine küçült:
    // önce eski yarışma turlarının süreleri, sonra eski turlar, sonra günlük listesi atılır
    function fitStats(st) {
        var j = JSON.stringify(st), L = st.comp && st.comp.list;
        if (L) for (var i = L.length - 1; j.length > 7900 && i >= 0; i--) { delete L[i].t; j = JSON.stringify(st); }
        while (j.length > 7900 && L && L.length > 5) { L.pop(); j = JSON.stringify(st); }
        while (j.length > 7900 && st.dlist && st.dlist.length) { st.dlist.pop(); j = JSON.stringify(st); }
        return j.length > 8000 ? JSON.stringify({ known: st.known, learning: st.learning, solves: st.solves, best: st.best, daily: st.daily, streak: st.streak }) : j;
    }
    function localProfile() { var p = parse(lsGet(PROF_KEY)); return isObj(p) ? p : {}; }
    // Ev yarışması onayı (double check): 1 onaylı, 0 bekliyor, -1 reddedildi.
    // Bu özellikten önce biten yarışmalar onaylı sayılır.
    var COMP_OK_FROM = Date.UTC(2026, 10, 12, 8, 0);
    function compOk(e) { return e.ok === 1 ? 1 : e.ok === -1 ? -1 : (e.ts || 0) < COMP_OK_FROM ? 1 : 0; }
    // Onay bekleyen yarışmaların durumunu (herkese açık) oda belgesinden öğren; onaylandıysa admin'in
    // düzelttiği sonuçları al, reddedildi / silindiyse işaretle. 10 dakikada bir, en çok 8 oda.
    function syncCompOk() {
        if (!user || !every("compok", 30 * 60000)) return Promise.resolve(false);
        var cs = parse(lsGet("comp-stats-v1")); if (!isObj(cs) || !isObj(cs.r)) return Promise.resolve(false);
        // bekleyenler + adı 3 günden uzun süredir kontrol edilmeyen (admin adını değiştirmiş olabilir) yarışmalar, en yeniler önce
        var codes = {}, last = {}, now = Date.now();
        Object.keys(cs.r).forEach(function (k) {
            var e = cs.r[k]; if (!isObj(e)) return; var c = k.split(":")[0];
            if (!compOk(e)) codes[c] = 2; else if (compOk(e) > 0 && (!e.nmAt || now - e.nmAt > 2 * 3600000 || !(cs.fill || {})[c]) && !codes[c]) codes[c] = 1;
            last[c] = Math.max(last[c] || 0, e.ts || 0);
        });
        var list = Object.keys(codes).sort(function (a, b) { return (codes[b] - codes[a]) || (last[b] - last[a]); }).slice(0, 8); if (!list.length) return Promise.resolve(false);
        return Promise.all(list.map(function (code) {
            return fetch(pubUrl("/comps/" + code)).then(function (r) { return r.status === 404 ? { gone: 1 } : r.ok ? r.json() : null; }, function () { return null; });
        })).then(function (docs) {
            var cur = parse(lsGet("comp-stats-v1")) || cs, changed = false, me = user.uid;
            docs.forEach(function (d, i) {
                if (!d) return;
                var code = list[i], f = d.fields || {}, ok = d.gone ? -1 : f.ok ? +(f.ok.integerValue || 0) : 0;
                var nm = f.name && f.name.stringValue;
                Object.keys(cur.r).forEach(function (k) { var e = cur.r[k]; if (k.split(":")[0] !== code || !isObj(e)) return; if (nm && e.nm !== nm.slice(0, 40)) { e.nm = nm.slice(0, 40); changed = true; } e.nmAt = Date.now(); });
                // Eksik turları tamamla (ör. final sonucu cihaza hiç yazılmamış → profilde sıra/sertifika yoktu): bir kez
                cur.fill = cur.fill || {};
                if (!cur.fill[code] && !d.gone && (ok === 1 || (ok === 0 && (Date.parse(d.createTime) || 0) < COMP_OK_FROM))) {
                    var RR = []; try { RR = JSON.parse((f.R && f.R.stringValue) || "[]") || []; } catch (x) {}
                    var EVK = ["222", "444", "333oh"], ev = f.ev && EVK.indexOf(f.ev.stringValue) >= 0 ? f.ev.stringValue : "333", DN2 = 99999999, uts = Date.parse(d.updateTime) || Date.now();
                    RR.forEach(function (r) {
                        var k = code + ":" + r.n; if (cur.r[k]) return;
                        var j = -1; (r.rows || []).forEach(function (x, q) { if (x.u === me) j = q; }); if (j < 0) return;
                        var row = r.rows[j], okT = (row.t || []).filter(function (t) { return t > 0 && t < DN2; });
                        cur.r[k] = { nm: String(nm || "").slice(0, 40), ev: r.e && (r.e === "333" || EVK.indexOf(r.e) >= 0) ? r.e : ev, n: r.s === 12 ? 12 : 5, s: okT.length ? Math.min.apply(null, okT) : null, a: row.a != null && row.a < DN2 ? Math.round(row.a) : null,
                            rk: j + 1, p: r.rows.length, f: r.f ? 1 : 0, t: (row.t || []).slice(0, 12).map(function (t) { return t >= DN2 ? -1 : Math.round(t); }), ts: uts, ok: 1, nmAt: Date.now() };
                        if (r.i) cur.r[k].i = r.i;
                    });
                    cur.fill[code] = 1; changed = true;
                }
                // Yönetici onaylı yarışmayı sonradan düzenlediyse (okTs değişti) sonuçları yeniden al
                var okv = (f.okTs && f.okTs.timestampValue) || "";
                var stale = ok === 1 && okv && Object.keys(cur.r).some(function (k) { var e = cur.r[k]; return k.split(":")[0] === code && isObj(e) && e.ok !== -1 && e.okv !== okv; });
                if (codes[code] === 1 && !stale) { changed = true; return; } // yalnız ad kontrolü (onaylı yarışma)
                if (!ok) return;
                var R = []; try { R = JSON.parse((f.R && f.R.stringValue) || "[]") || []; } catch (x) {}
                Object.keys(cur.r).forEach(function (k) {
                    if (k.split(":")[0] !== code || !isObj(cur.r[k])) return;
                    var pend = compOk(cur.r[k]) === 0, upd = ok === 1 && okv && cur.r[k].ok !== -1 && cur.r[k].okv !== okv;
                    if (!pend && !upd) return;
                    var e = cur.r[k], rn = +k.split(":")[1], r = R.filter(function (x) { return x.n === rn; })[0];
                    e.okv = okv;
                    if (ok === 1 && r) {
                        var i2 = -1; (r.rows || []).forEach(function (x, j) { if (x.u === me) i2 = j; });
                        if (i2 < 0) { e.ok = -1; changed = true; return; } // diskalifiye edildi
                        var row = r.rows[i2], DN = 99999999, okT = (row.t || []).filter(function (t) { return t < DN; });
                        e.s = okT.length ? Math.min.apply(null, okT) : null; e.a = row.a != null && row.a < DN ? Math.round(row.a) : null;
                        e.rk = i2 + 1; e.p = r.rows.length; e.f = r.f ? 1 : 0; e.t = (row.t || []).slice(0, 12).map(function (t) { return t >= DN ? -1 : Math.round(t); });
                    }
                    e.ok = ok === 1 && r ? 1 : -1; changed = true;
                });
            });
            if (changed) { lsSet("comp-stats-v1", JSON.stringify(cur)); writeProfile(); }
            return changed;
        });
    }
    // Rekor tablosu (records/{uid}): ev yarışması kişisel rekorları, herkes okur (icerikler/rekorlar)
    var REC_F = [["s333", "333", "s"], ["a5_333", "333", "a5"], ["a12_333", "333", "a12"], ["s222", "222", "s"], ["a5_222", "222", "a5"], ["a12_222", "222", "a12"], ["s444", "444", "s"], ["a5_444", "444", "a5"], ["a12_444", "444", "a12"], ["s333oh", "333oh", "s"], ["a5_333oh", "333oh", "a5"], ["a12_333oh", "333oh", "a12"]];
    // Yöneticinin sildiği rekor değerleri: "alan:ms" listesi (records/{uid}.xs), cihazda ra-rec-x
    function recXList() { var a = parse(lsGet("ra-rec-x")); return Array.isArray(a) ? a : []; }
    function recX(field, v) { return typeof v === "number" && recXList().indexOf(field + ":" + Math.round(v)) >= 0; }
    // Yöneticinin sabitlediği rekorlar (pin: "alan:ms" — 0 = rekor yok) ve saymadığı yarışmalar (xc: "KOD,KOD")
    function recPins() { var o = parse(lsGet("ra-rec-pin")); return isObj(o) ? o : {}; }
    function recXc() { var a = parse(lsGet("ra-rec-xc")); return Array.isArray(a) ? a : []; }
    function writeRecords(name, comp) {
        if (!user || !comp) return;
        // önce yöneticinin ayarlarını (xs, pin, xc) al (6 saatte bir); değiştiyse istatistikleri onlara göre yeniden hesapla
        if (!every("recget", 6 * 3600000)) { writeRecordsNow(name, comp); return; }
        api("/records/" + user.uid, { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; }).then(function (d) {
            if (!user) return;
            var fl = (d && d.fields) || {}, sv = function (k) { return (fl[k] && fl[k].stringValue) || ""; };
            var arr = sv("xs").split(",").filter(Boolean), xc = sv("xc").split(",").filter(Boolean), pins = {};
            sv("pin").split(",").forEach(function (x) { var p = x.split(":"); if (p.length === 2 && /^[a-z0-9_]+$/.test(p[0]) && /^\d+$/.test(p[1])) pins[p[0]] = +p[1]; });
            var ch = false;
            if (JSON.stringify(arr) !== JSON.stringify(recXList())) { lsSet("ra-rec-x", JSON.stringify(arr)); ch = true; }
            if (JSON.stringify(xc) !== JSON.stringify(recXc())) { lsSet("ra-rec-xc", JSON.stringify(xc)); ch = true; }
            if (JSON.stringify(pins) !== JSON.stringify(recPins())) { lsSet("ra-rec-pin", JSON.stringify(pins)); ch = true; }
            if (ch) { comp = computeStats().comp || comp; lsSet("ra-rec-last", null); }
            writeRecordsNow(name, comp);
        });
    }
    function writeRecordsNow(name, comp) {
        if (!user || !comp) return;
        comp.pb = comp.pb || {};
        var f = { name: { stringValue: name }, n: { integerValue: String(comp.rounds || 0) }, w: { integerValue: String(comp.wins || 0) }, ts: { timestampValue: new Date().toISOString() } }, any = false;
        REC_F.forEach(function (r) {
            var v = comp.pb[r[1]] && comp.pb[r[1]][r[2]];
            v = typeof v === "number" && v > 0 && v < 3600000 ? Math.round(v) : 0;
            if (v) any = true;
            f[r[0]] = { integerValue: String(v) };
        });
        // onaylı sonucu kalmadıysa (reddedildi / diskalifiye) daha önce yazılmış rekoru sıfırla (tablo 0'ları göstermez)
        if (!any && !lsGet("ra-rec-last")) return;
        var key = JSON.stringify(f).replace(/"ts":\{[^}]*\}/, "");
        if (lsGet("ra-rec-last") === key) return; // değişmediyse yazma (kota)
        // updateMask: yöneticinin xs alanına dokunulmaz
        var mask = "?" + Object.keys(f).map(function (k) { return "updateMask.fieldPaths=" + k; }).join("&");
        api("/records/" + user.uid + mask, { method: "PATCH", body: JSON.stringify({ fields: f }) }).then(function (r) { if (r.ok) lsSet("ra-rec-last", key); }).catch(function () {});
    }
    // users/{uid} belgesi başka yerde (ör. Küp Arena oyunu) oluşturulmuş olabilir: yazmadan önce bir kez oku,
    // sitede ad belirlenmediyse oradaki adı, katılma tarihi olarak da ikisinin eskisini koru
    var profSync = {};
    function reconcileProfile() {
        var uid = user.uid;
        if (profSync[uid]) return profSync[uid];
        // oturum başına bir kez okunur (her sayfada değil)
        try { if (sessionStorage.getItem("ra-prof-rec") === uid) return (profSync[uid] = Promise.resolve(true)); } catch (e) {}
        var done = function () { try { sessionStorage.setItem("ra-prof-rec", uid); } catch (e) {} return true; };
        return (profSync[uid] = api("/users/" + uid, { method: "GET" }).then(function (r) {
            if (r.status === 404) return done();          // belge yok: olduğu gibi yaz
            if (!r.ok) throw new Error(r.status);         // okunamadı: üzerine yazma
            return r.json().then(function (d) {
                var f = (d && d.fields) || {}, prof = localProfile(), ch = false;
                var rName = f.name && f.name.stringValue, rJoined = +((f.joined && (f.joined.integerValue || f.joined.doubleValue)) || 0);
                if (!prof.name && rName) { prof.name = String(rName).slice(0, 24); ch = true; }
                if (rJoined > 0 && (!prof.joined || rJoined < prof.joined)) { prof.joined = rJoined; ch = true; }
                if (ch) lsSet(PROF_KEY, JSON.stringify(prof));
                return done();
            });
        }).catch(function (e) { delete profSync[uid]; throw e; }));
    }
    function writeProfile() {
        if (!user) return Promise.resolve();
        return reconcileProfile().then(writeProfileNow, function () {});
    }
    function writeProfileNow() {
        if (!user) return;
        var prof = localProfile();
        if (!prof.joined) { prof.joined = Date.now(); lsSet(PROF_KEY, JSON.stringify(prof)); }
        var name = (prof.name || user.displayName || (user.email || "?").split("@")[0] || "Cuber").slice(0, 24);
        var st = computeStats();
        // Profil özelleştirme (renk vurgusu + favori küp) stats içine gömülür — kural değişikliği gerektirmez
        if (prof.accent) st.accent = String(prof.accent).slice(0, 12);
        if (prof.fav) st.fav = String(prof.fav).slice(0, 24);
        var fields = {
            name: { stringValue: name },
            photo: { stringValue: String(prof.photo || user.photoURL || "").slice(0, 40000) },
            bio: { stringValue: String(prof.bio || "").slice(0, 160) },
            joined: { integerValue: String(prof.joined) },
            seen: { integerValue: String(Date.now()) },
            stats: { stringValue: fitStats(st) }
        };
        var mask = "?updateMask.fieldPaths=name&updateMask.fieldPaths=photo&updateMask.fieldPaths=bio&updateMask.fieldPaths=joined&updateMask.fieldPaths=seen&updateMask.fieldPaths=stats";
        writeRecords(name, st.comp);
        return api("/users/" + user.uid + mask, { method: "PATCH", body: JSON.stringify({ fields: fields }) }).catch(function () {});
    }
    function logVisit() {
        if (!user) return;
        // aynı sayfa 6 saatte bir yazılır (her oturumda değil): yazma kotası için
        var p = String(location.pathname || "/").slice(0, 120), vs = parse(lsGet("ra-visits-v1")), now = Date.now();
        if (!isObj(vs)) vs = {};
        if (now - (vs[p] || 0) < 6 * 3600000) return;
        vs[p] = now; Object.keys(vs).forEach(function (k) { if (now - vs[k] > 6 * 3600000) delete vs[k]; });
        lsSet("ra-visits-v1", JSON.stringify(vs));
        api("/users/" + user.uid + "/visits", { method: "POST", body: JSON.stringify({ fields: { p: { stringValue: p }, ts: { timestampValue: new Date().toISOString() } } }) }).catch(function () {});
    }
    // İşaretlenen tüm case'ler (bildiklerim/öğreniyorum) — admin paneli için
    function allMarks() {
        var out = {};
        STAT_SETS.forEach(function (s) { var o = parse(lsGet("algo-progress-" + s[0])); if (isObj(o)) { var kept = {}, any = false; for (var c in o) { if (o[c] === "known" || o[c] === "learning") { kept[c] = o[c] === "known" ? "k" : "l"; any = true; } } if (any) out[s[0]] = kept; } });
        return out;
    }
    // Özel üye bilgisi (yalnızca sahibi + admin okur): e-posta, giriş türü, tema, dil, işaretler
    function writeMeta() {
        if (!user) return Promise.resolve();
        var prov = (user.providerData && user.providerData[0] && user.providerData[0].providerId) || "password";
        var fields = {
            email: { stringValue: String(user.email || "").slice(0, 120) },
            provider: { stringValue: String(prov).slice(0, 40) },
            name: { stringValue: String(user.displayName || (localProfile().name) || "").slice(0, 60) },
            theme: { stringValue: (lsGet("theme") === "dark" ? "dark" : "light") },
            cvd: { stringValue: String(lsGet("cvd-theme") || "").slice(0, 24) },
            skin: { stringValue: String(lsGet("site-skin") || "standart").slice(0, 24) },
            lang: { stringValue: String(lsGet("site-lang") || "tr").slice(0, 8) },
            seen: { integerValue: String(Date.now()) },
            dev: { stringValue: deviceStr().slice(0, 40) },
            marks: { stringValue: JSON.stringify(allMarks()).slice(0, 40000) }
        };
        // Firebase'in tuttuğu gerçek hesap açılış ve son giriş zamanı (çekilişte "yeni hesap mı?" kontrolü için)
        var md = user.metadata || {}, cr = Date.parse(md.creationTime || "") || 0, li = Date.parse(md.lastSignInTime || "") || 0;
        if (cr) fields.created = { integerValue: String(cr) };
        if (li) fields.lastIn = { integerValue: String(li) };
        var mask = "?" + ["email", "provider", "name", "theme", "cvd", "skin", "lang", "seen", "dev", "marks"].concat(cr ? ["created"] : []).concat(li ? ["lastIn"] : []).map(function (k) { return "updateMask.fieldPaths=" + k; }).join("&");
        return api("/users/" + user.uid + "/meta/self" + mask, { method: "PATCH", body: JSON.stringify({ fields: fields }) }).catch(function () {});
    }
    document.addEventListener("account-synced", function () { if (every("prof", 30 * 60000)) { writeProfile(); writeMeta(); } else beat(); logVisit(); syncCompOk(); });
    // Çevrimiçi nabzı: sayfa açıkken (uygulamada sayfa saatlerce yenilenmeden kalabiliyor) yalnız "seen" alanı
    // en çok 4 dakikada bir yazılır → yönetim panelindeki "şu an aktif" yeşil noktası mobil kullanıcılarda da görünür
    function beat() {
        if (!user || !synced1 || document.visibilityState === "hidden" || !every("beat", 4 * 60000)) return;
        api("/users/" + user.uid + "?updateMask.fieldPaths=seen&currentDocument.exists=true", { method: "PATCH", body: JSON.stringify({ fields: { seen: { integerValue: String(Date.now()) } } }) }).catch(function () {});
    }
    setInterval(function () { beat(); checkRemote(); }, 120000);

    /* ---------- sosyal: takip, beğeni, bildirim ---------- */
    function pubUrl(path) { return base() + path + (path.indexOf("?") < 0 ? "?" : "&") + "key=" + encodeURIComponent(cfg.apiKey); }
    function pubList(path) { return fetch(pubUrl(path + (path.indexOf("?") < 0 ? "?" : "&") + "pageSize=300")).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return (d && d.documents) || []; }).catch(function () { return []; }); }
    // Bildirim gönder (admin)
    // at: planlı gönderim zamanı (ms) — yoksa hemen. pushed:false → Web Push göndericisi alır
    function noteFields(text, at) {
        var f = { text: { stringValue: String(text).slice(0, 500) }, ts: { timestampValue: new Date().toISOString() }, pushed: { booleanValue: false } };
        if (at && at > Date.now()) f.at = { timestampValue: new Date(at).toISOString() };
        return JSON.stringify({ fields: f });
    }
    function sendNotif(tid, text, at) { if (!isAdmin()) return Promise.resolve(false); return api("/users/" + tid + "/notifications", { method: "POST", body: noteFields(text, at) }).then(function (r) { return r.ok; }); }
    function sendBroadcast(text, at) { if (!isAdmin()) return Promise.resolve(false); return api("/broadcasts", { method: "POST", body: noteFields(text, at) }).then(function (r) { return r.ok; }); }
    function effTs(f) { return Date.parse((f.at && f.at.timestampValue) || (f.ts && f.ts.timestampValue) || "") || 0; }
    function listBroadcasts() { return pubList("/broadcasts").then(function (docs) { return docs.map(function (d) { var f = d.fields || {}; return { id: d.name.split("/").pop(), text: (f.text && f.text.stringValue) || "", ts: Date.parse((f.ts && f.ts.timestampValue) || "") || 0, at: Date.parse((f.at && f.at.timestampValue) || "") || 0, pushed: !!(f.pushed && f.pushed.booleanValue) }; }).sort(function (a, b) { return (b.at || b.ts) - (a.at || a.ts); }); }); }
    function deleteBroadcast(id) { if (!isAdmin()) return Promise.resolve(false); return api("/broadcasts/" + id, { method: "DELETE" }).then(function (r) { return r.ok; }); }
    // Bakım modu (config/site): herkes okur, admin yazar
    function getConfig() { return fetch(pubUrl("/config/site")).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { var f = (d && d.fields) || {}; return { maintenance: !!(f.maintenance && f.maintenance.booleanValue), msg: (f.msg && f.msg.stringValue) || "", members: +((f.members && f.members.integerValue) || 0), visitors: +((f.visitors && f.visitors.integerValue) || 0) }; }).catch(function () { return { maintenance: false, msg: "" }; }); }
    // Ana sayfadaki üye sayısı (herkese açık config/site.members; admin paneli günceller)
    function setMemberCount(n, field) { if (!isAdmin()) return Promise.resolve(false); field = field || "members"; var f = {}; f[field] = { integerValue: String(n) }; return api("/config/site?updateMask.fieldPaths=" + field, { method: "PATCH", body: JSON.stringify({ fields: f }) }).then(function (r) { return r.ok; }, function () { return false; }); }
    function setMaintenance(on, msg) { if (!isAdmin()) return Promise.resolve(false); return api("/config/site?updateMask.fieldPaths=maintenance&updateMask.fieldPaths=msg", { method: "PATCH", body: JSON.stringify({ fields: { maintenance: { booleanValue: !!on }, msg: { stringValue: String(msg || "").slice(0, 300) } } }) }).then(function (r) { return r.ok; }); }
    // En yeni duyurular (sıralı ve sınırlı sorgu: tüm koleksiyonu okumaz)
    // after (ms): yalnız bundan sonra oluşturulanlar — yeni duyuru yoksa sorgu tek okuma tutar
    function latestBroadcasts(n, after) {
        var q = { structuredQuery: { from: [{ collectionId: "broadcasts" }], orderBy: [{ field: { fieldPath: "ts" }, direction: "DESCENDING" }], limit: n } };
        if (after) q.structuredQuery.where = { fieldFilter: { field: { fieldPath: "ts" }, op: "GREATER_THAN", value: { timestampValue: new Date(after).toISOString() } } };
        return fetch(pubUrl(":runQuery"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(q) })
            .then(function (r) { return r.ok ? r.json() : []; })
            .then(function (a) { return (a || []).map(function (x) { return x.document; }).filter(Boolean); })
            .catch(function () { return []; });
    }
    // Bildirim oku (yeni broadcast + kendi okunmamış bildirimlerim)
    function fetchNotes() {
        var out = [], seenB = 0; try { seenB = +(lsGet("ra-bcast-seen") || 0); } catch (e) {}
        // ücretsiz veritabanı kotası için: yalnız en yeni 8 duyuru, 30 dakikada bir
        var pB = !every("bcast", 30 * 60000) ? Promise.resolve() : latestBroadcasts(8, seenB ? seenB - 14 * 86400000 : Date.now() - 30 * 86400000).then(function (docs) { docs.forEach(function (d) { var f = d.fields || {}, ts = effTs(f), txt = (f.text && f.text.stringValue) || ""; if (ts > seenB && ts <= Date.now() && txt) out.push({ id: "b:" + ts, text: txt, ts: ts }); }); });
        var pN = user && every("notes", 30 * 60000) ? api("/users/" + user.uid + "/notifications?pageSize=20", { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
            var seen = {}; try { (JSON.parse(lsGet("ra-note-seen")) || []).forEach(function (x) { seen[x] = 1; }); } catch (e) {}
            ((d && d.documents) || []).forEach(function (x) { var id = x.name.split("/").pop(), f = x.fields || {}, txt = (f.text && f.text.stringValue) || "", ts = effTs(f); if (!seen[id] && txt && ts <= Date.now()) out.push({ id: "n:" + id, text: txt, ts: ts }); });
        }).catch(function () {}) : Promise.resolve();
        return Promise.all([pB, pN]).then(function () { return out.sort(function (a, b) { return b.ts - a.ts; }); });
    }
    function markNotesSeen(notes) {
        var maxB = 0, ids = [];
        notes.forEach(function (n) { if (n.id.indexOf("b:") === 0) maxB = Math.max(maxB, n.ts); else if (n.id.indexOf("n:") === 0) ids.push(n.id.slice(2)); });
        if (maxB) try { lsSet("ra-bcast-seen", String(Math.max(maxB, +(lsGet("ra-bcast-seen") || 0)))); } catch (e) {}
        if (ids.length) try { var cur = JSON.parse(lsGet("ra-note-seen")) || []; lsSet("ra-note-seen", JSON.stringify(cur.concat(ids).slice(-300))); } catch (e) {}
        // Sitede görüldüyse telefona ayrıca gönderilmesin
        if (ids.length && user) ids.forEach(function (id) { api("/users/" + user.uid + "/notifications/" + id + "?updateMask.fieldPaths=pushed", { method: "PATCH", body: JSON.stringify({ fields: { pushed: { booleanValue: true } } }) }).catch(function () {}); });
    }
    // Site içi banner + (izin varsa) sistem/telefon bildirimi
    // Site içi akşam hatırlatması: üye, saat 18'i geçti, bugünkü karıştırmayı çözmedi → günde bir kez
    function dailyNudge() {
        if (!user || /\/gunluk/.test(location.pathname)) return;
        var d = new Date(); if (d.getHours() < 18) return;
        var p = function (x) { return (x < 10 ? "0" : "") + x; }, today = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
        if (lsGet("ra-dnudge") === today) return;
        var r = parse(lsGet("daily-results-v1")) || {};
        if (Object.keys(r).some(function (k) { return k.split(":")[0] === today; })) return;
        lsSet("ra-dnudge", today);
        showToast("📅 Günün karıştırmasını henüz çözmedin. Bugünkü sıralamada yerini al!");
        var t = document.querySelector("#raToasts .ra-toast:last-child .ra-toast-tx");
        if (t) { t.style.cursor = "pointer"; t.onclick = function () { location.href = "/icerikler/gunluk"; }; }
    }
    // Günün karıştırması siteden kaldırıldı: akşam hatırlatması kapalı (dailyNudge kullanılmıyor)
    // Çekiliş: katıldığın çekilişin saati geldiyse (çekiliş anından 10 dk sonrasına kadar) sitenin her sayfasında
    // 30 sn'de bir bakılır; kazandıysan uyarı çıkar (onay için 2 dakikan var). Okuma kotası: katılımcı sayısı × yoklama
    // olduğu için pencere dar, aralık seyrek; çekiliş sayfası zaten kendi yoklamasını yapar.
    var gwT = 0;
    function gwWatch() {
        clearInterval(gwT);
        var j = parse(lsGet("ra-gw-joined")) || {}, now = Date.now(), ids = Object.keys(j).filter(function (k) { return now > j[k] - 5000 && now < j[k] + 600000; });
        // sayfa açık kalırsa çekiliş saati gelince izlemeye başla
        Object.keys(j).forEach(function (k) { var dt = j[k] - 5000 - now; if (dt > 0 && dt < 12 * 3600000) setTimeout(gwWatch, dt + 500); });
        if (!user || !ids.length || /\/cekilis/.test(location.pathname)) return;
        var shown = {};
        var tick = function () {
            var t = Date.now(); ids = ids.filter(function (k) { return t < j[k] + 600000; });
            if (!ids.length) { clearInterval(gwT); return; }
            ids.forEach(function (id) {
                fetch(pubUrl("/giveaways/" + id)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
                    var f = (d && d.fields) || {}, w = f.w && f.w.stringValue, st = f.st && f.st.stringValue, cb = Date.parse((f.claimBy && f.claimBy.timestampValue) || "") || 0;
                    if (!user || w !== user.uid || st !== "drawn" || Date.now() > cb || shown[id + cb]) return;
                    shown[id + cb] = 1;
                    showToast("🎉 Tebrikler! “" + ((f.title && f.title.stringValue) || "Çekiliş") + "” çekilişini kazandın. 2 dakika içinde onaylamak için dokun!");
                    var t = document.querySelector("#raToasts .ra-toast:last-child .ra-toast-tx");
                    if (t) { t.style.cursor = "pointer"; t.onclick = function () { location.href = "/icerikler/cekilis?id=" + id; }; }
                    try { if ("Notification" in window && Notification.permission === "granted") new Notification("Rubik Academy", { body: "Çekilişi kazandın! 2 dakika içinde onayla.", icon: "/icons/icon-192.png" }); } catch (e) {}
                }).catch(function () {});
            });
        };
        tick(); gwT = setInterval(function () { if (document.visibilityState === "visible") tick(); }, 30000);
    }
    document.addEventListener("account-synced", function () { setTimeout(gwWatch, 1500); });
    function showToast(text) {
        var host = document.getElementById("raToasts");
        if (!host) { host = document.createElement("div"); host.id = "raToasts"; host.className = "ra-toasts"; (document.body || document.documentElement).appendChild(host); }
        var el = document.createElement("div"); el.className = "ra-toast";
        el.innerHTML = '<span class="ra-toast-ic">🔔</span><div class="ra-toast-tx"></div><button class="ra-toast-x" aria-label="Kapat">✕</button>';
        el.querySelector(".ra-toast-tx").textContent = text;
        el.querySelector(".ra-toast-x").onclick = function () { el.remove(); };
        host.appendChild(el); setTimeout(function () { el.classList.add("go"); }, 12000);
    }
    /* ---------- bildirim zili: duyurular burada birikir (cihazda son 20) ---------- */
    function inboxGet() { var a = parse(lsGet("ra-inbox")); return Array.isArray(a) ? a : []; }
    function inboxAdd(notes) {
        var a = inboxGet(), ids = {};
        a.forEach(function (x) { ids[x.id] = 1; });
        // Yeni kurulumda / veriler silinince eski duyurular "yeni" diye zili doldurmasın: yalnız son 2 günün
        // duyuruları okunmamış sayılır, daha eskiler okunmuş olarak listeye girer. Saat, duyurunun kendi saati.
        var base = +(lsGet("ra-inbox-base") || 0);
        if (!base) { base = Date.now() - 2 * 86400000; lsSet("ra-inbox-base", String(base)); a.forEach(function (x) { if ((x.at || 0) < base) x.u = 0; }); }
        notes.slice().reverse().forEach(function (n) { if (!ids[n.id]) a.unshift({ id: n.id, t: String(n.text || "").slice(0, 600), at: n.ts || Date.now(), u: (n.ts || Date.now()) > base ? 1 : 0 }); });
        a.sort(function (p, q) { return (q.at || 0) - (p.at || 0); });
        lsSet("ra-inbox", JSON.stringify(a.slice(0, 20)));
        bellPaint();
    }
    function bellPaint() {
        var b = document.getElementById("raBell"); if (!b) return;
        var n = inboxGet().filter(function (x) { return x.u; }).length, c = b.querySelector("b");
        c.textContent = n > 9 ? "9+" : String(n); c.hidden = !n; b.classList.toggle("has", !!n);
        b.setAttribute("aria-label", n ? "Duyurular (" + n + " yeni)" : "Duyurular");
    }
    function bellMount() {
        if (document.getElementById("raBell") || /\/(admin|yazdir)/.test(location.pathname)) return;
        var host = document.querySelector(".navbar .nav-right"); if (!host) return;
        var css = document.createElement("style");
        // Site zili: ince çizgili çan, tokmağı küçük bir küp (yeni duyuru varken vurgu renginde ve bir kez sallanır)
        css.textContent = ".ra-bell{position:relative;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border-radius:12px;border:0;background:transparent;color:var(--text);cursor:pointer;-webkit-tap-highlight-color:transparent}" +
            ".ra-bell:hover,.ra-bell:active{background:color-mix(in srgb,var(--text) 7%,transparent)}" +
            ".ra-bell svg{width:24px;height:24px;overflow:visible}.ra-bell .rb-c{fill:var(--text-soft);transition:fill .2s}" +
            ".ra-bell.has .rb-c{fill:var(--ui-accent,#6c5ce7)}.ra-bell.has svg .rb-s{transform-origin:12px 3px;animation:raBellRing 1.1s ease-in-out 1}" +
            "@keyframes raBellRing{0%,100%{transform:rotate(0)}15%{transform:rotate(14deg)}30%{transform:rotate(-12deg)}45%{transform:rotate(8deg)}60%{transform:rotate(-5deg)}75%{transform:rotate(2deg)}}" +
            "@media(prefers-reduced-motion:reduce){.ra-bell.has svg .rb-s{animation:none}}" +
            ".ra-bell b{position:absolute;top:2px;right:0;min-width:15px;height:15px;padding:0 4px;box-sizing:border-box;border-radius:99px;background:#ef4444;color:#fff;font:800 9.5px/15px Inter,sans-serif;text-align:center;box-shadow:0 0 0 2px var(--surface,#fff)}" +
            ".ra-bell b[hidden]{display:none}" +
            ".ra-inbox{position:fixed;top:64px;right:12px;z-index:1100;width:min(360px,calc(100% - 24px));max-height:70vh;overflow:auto;border-radius:16px;background:var(--surface);border:1px solid var(--border);box-shadow:0 18px 50px rgba(0,0,0,.3);font-family:Inter,sans-serif}" +
            ".ra-inbox h3{margin:0;padding:12px 14px;font-size:15px;color:var(--text);border-bottom:1px solid var(--border)}" +
            ".ra-inbox div{padding:11px 14px;border-bottom:1px solid var(--border);font-size:14px;line-height:1.5;color:var(--text)}" +
            ".ra-inbox div small{display:block;margin-top:3px;color:var(--text-soft);font-size:12px}.ra-inbox div.u{background:var(--surface-soft)}" +
            ".ra-inbox p{margin:0;padding:18px 14px;text-align:center;color:var(--text-soft);font-size:14px}";
        document.head.appendChild(css);
        var b = document.createElement("button"); b.type = "button"; b.id = "raBell"; b.className = "ra-bell ra-noico"; b.setAttribute("aria-label", "Duyurular");
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="rb-s"><path d="M12 3.2c-3.3 0-5.6 2.5-5.6 5.8v3.3c0 1.1-.5 2.1-1.3 2.9l-.6.6c-.4.4-.1 1 .4 1h14.2c.5 0 .8-.6.4-1l-.6-.6c-.8-.8-1.3-1.8-1.3-2.9V9c0-3.3-2.3-5.8-5.6-5.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
            '<path d="M12 1.6v1.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
            '<g stroke="currentColor" stroke-width=".9" stroke-linejoin="round"><path d="M12 17.5l2.5 1.4-2.5 1.4-2.5-1.4Z" fill="#f6c719"/><path d="M9.5 18.9l2.5 1.4v2.8l-2.5-1.4Z" fill="#e6252f"/><path d="M14.5 18.9l-2.5 1.4v2.8l2.5-1.4Z" fill="#2c6fe6"/></g></g></svg><b hidden>0</b>';
        host.insertBefore(b, host.firstChild);
        var pop = null;
        function closePop() { if (pop) { pop.remove(); pop = null; } }
        b.onclick = function (e) {
            e.stopPropagation();
            if (pop) { closePop(); return; }
            var a = inboxGet();
            pop = document.createElement("div"); pop.className = "ra-inbox"; pop.setAttribute("role", "dialog");
            pop.innerHTML = '<h3>Duyurular</h3>' + (a.length ? a.map(function (x) {
                var d = new Date(x.at), p2 = function (n) { return (n < 10 ? "0" : "") + n; };
                return '<div class="' + (x.u ? "u" : "") + '"></div>';
            }).join("") : '<p>Henüz duyuru yok.</p>');
            Array.prototype.forEach.call(pop.querySelectorAll("div"), function (el, i) {
                var x = a[i], d = new Date(x.at), p2 = function (n) { return (n < 10 ? "0" : "") + n; };
                el.textContent = x.t;
                var s = document.createElement("small"); s.textContent = p2(d.getDate()) + "." + p2(d.getMonth() + 1) + " " + p2(d.getHours()) + ":" + p2(d.getMinutes()); el.appendChild(s);
            });
            pop.addEventListener("click", function (ev) { ev.stopPropagation(); });
            document.body.appendChild(pop);
            a.forEach(function (x) { x.u = 0; }); lsSet("ra-inbox", JSON.stringify(a)); bellPaint();
        };
        document.addEventListener("click", closePop);
        bellPaint();
    }
    function showNotes() {
        bellMount();
        if (!enabled) return;
        fetchNotes().then(function (notes) {
            if (!notes.length) return;
            // Duyurular ekranda kutu olarak çıkmaz; üst bardaki 🔔 zilin altında toplanır
            inboxAdd(notes);
            if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) {
                // Push aboneliği varsa sistem bildirimini gönderici yapar (çift bildirim olmasın)
                navigator.serviceWorker.ready.then(function (reg) {
                    return (reg.pushManager ? reg.pushManager.getSubscription() : Promise.resolve(null)).then(function (sub) {
                        if (sub || document.hasFocus()) return;
                        notes.slice(0, 5).forEach(function (n) { try { reg.showNotification("Rubik Academy", { body: n.text, icon: "/icons/icon-192.png", tag: n.id, data: { url: "/" } }); } catch (e) {} });
                    });
                }).catch(function () {});
            }
            markNotesSeen(notes);
        });
    }

    /* ---------- güvenlik: e-posta doğrulama, şifre değiştir ---------- */
    function isPasswordUser() { return !!(user && user.providerData && user.providerData.some(function (p) { return p.providerId === "password"; })); }
    function emailVerified() { return !!(user && user.emailVerified); }
    function verifyEmail() { if (!user) return Promise.reject(new Error("signed-out")); return loadSDK().then(function (m) { return m.sendEmailVerification(auth.currentUser); }); }
    function changePassword(newPass, curPass) {
        if (!user) return Promise.reject(new Error("signed-out"));
        return loadSDK().then(function (m) {
            return m.updatePassword(auth.currentUser, newPass).catch(function (err) {
                if (!err || !/requires-recent-login/.test(err.code || "")) throw err;
                if (!curPass) { var e = new Error("reauth"); e.code = "need-current"; throw e; }
                return m.reauthenticateWithCredential(auth.currentUser, m.EmailAuthProvider.credential(user.email, curPass)).then(function () { return m.updatePassword(auth.currentUser, newPass); });
            });
        });
    }

    /* ---------- oturum geçmişi + tüm cihazlardan çıkış ---------- */
    function sessId() { var id = lsGet("ra-sess-id"); if (!id || !/^[a-z0-9]{16}$/.test(id)) { var a = "abcdefghijklmnopqrstuvwxyz0123456789", r = ""; for (var i = 0; i < 16; i++) r += a.charAt(Math.floor(Math.random() * a.length)); id = r; lsSet("ra-sess-id", id); } return id; }
    function deviceStr() {
        var ua = navigator.userAgent || "", os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Mac/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "?";
        var br = /Edg/.test(ua) ? "Edge" : /OPR|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung" : /Chrome/.test(ua) ? "Chrome" : /Firefox/.test(ua) ? "Firefox" : /Safari/.test(ua) ? "Safari" : "Tarayıcı";
        return br + " · " + os;
    }
    // Hesapsız ziyaretçi sayımı: giriş yapmamış her cihaz oturum başına bir kez anon/{id} yazar (yalnız admin okur)
    function logAnon() {
        if (!enabled || user || lsGet(SIGNED_KEY) === "1" || navigator.webdriver) return;
        try { if (sessionStorage.getItem("ra-anon-s")) return; sessionStorage.setItem("ra-anon-s", "1"); } catch (e) { return; }
        var vid = lsGet("ra-viewer-id");
        if (!vid || !/^v[a-z0-9]{6,20}$/.test(vid)) { vid = "v" + Math.random().toString(36).slice(2, 14); lsSet("ra-viewer-id", vid); }
        var st = parse(lsGet("ra-anon-v1")); if (!isObj(st)) st = {};
        var now = Date.now(), day = new Date().toDateString();
        st.f = st.f || now; st.s = (st.s || 0) + 1;
        if (st.day !== day) { st.day = day; st.d = (st.d || 0) + 1; }
        lsSet("ra-anon-v1", JSON.stringify(st));
        var I = function (n) { return { integerValue: String(n) }; };
        var fields = { f: I(st.f), l: I(now), d: I(st.d), s: I(st.s), p: { stringValue: String(location.pathname || "/").slice(0, 120) }, dev: { stringValue: deviceStr().slice(0, 40) } };
        fetch(pubUrl("/anon/" + vid), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: fields }) }).catch(function () {});
    }
    function logSession() {
        if (!user) return;
        try { if (sessionStorage.getItem("ra-sess-logged")) { return; } sessionStorage.setItem("ra-sess-logged", "1"); } catch (e) {}
        lsSet("ra-login-ts", String(Date.now()));
        api("/users/" + user.uid + "/sessions/" + sessId() + "?updateMask.fieldPaths=device&updateMask.fieldPaths=ts", { method: "PATCH", body: JSON.stringify({ fields: { device: { stringValue: deviceStr() }, ts: { integerValue: String(Date.now()) } } }) }).catch(function () {});
    }
    function listSessions() {
        if (!user) return Promise.resolve([]);
        return api("/users/" + user.uid + "/sessions?pageSize=100", { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
            var me = sessId();
            return ((d && d.documents) || []).filter(function (x) { return x.name.split("/").pop() !== "control"; }).map(function (x) {
                var f = x.fields || {}; return { sid: x.name.split("/").pop(), device: (f.device && f.device.stringValue) || "?", ts: +((f.ts && f.ts.integerValue) || 0), me: x.name.split("/").pop() === me };
            }).sort(function (a, b) { return b.ts - a.ts; });
        }).catch(function () { return []; });
    }
    function logoutOthers() {
        if (!user) return Promise.resolve(false);
        return api("/users/" + user.uid + "/sessions/control?updateMask.fieldPaths=before", { method: "PATCH", body: JSON.stringify({ fields: { before: { integerValue: String(Date.now()) } } }) })
            .then(function (r) { lsSet("ra-login-ts", String(Date.now())); try { sessionStorage.setItem("ra-sess-logged", "1"); } catch (e) {} return r.ok; });
    }
    function checkLogoutAll() {
        if (!user || !every("logoutall", 30 * 60000)) return;
        api("/users/" + user.uid + "/sessions/control", { method: "GET" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
            var before = d && d.fields && d.fields.before && +d.fields.before.integerValue;
            var mine = +(lsGet("ra-login-ts") || 0);
            if (before && mine && mine < before) signOut();
        }).catch(function () {});
    }
    /* ---------- Web Push aboneliği (arka plan / telefon bildirimi) ---------- */
    var VAPID_PUBLIC = "BMwVZRwQzVDgRKtUfF6J-WCwdXdLLT4rVXaatCqkbFDV2x147sPH99Kzp9PXktSjvYEs3Y-Vw0nU8wZrLogH1Q4";
    function pushSupported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
    function b64ToBytes(b) { b = b.replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "="; var raw = atob(b), out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; }
    function subId(endpoint) {
        return crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)).then(function (h) {
            return Array.prototype.map.call(new Uint8Array(h), function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join("").slice(0, 32);
        });
    }
    // Aboneliği pushsubs/{id} belgesine yaz (giriş yapılmışsa kullanıcıya bağlı)
    function saveSub(sub) {
        var json = JSON.stringify(sub), uid = user ? user.uid : "", rem = String(lsGet("ra-remind-v1") || "").slice(0, 20), key = uid + "|" + rem + "|" + sub.endpoint;
        if (lsGet("ra-push-saved") === key) return Promise.resolve(true);
        return subId(sub.endpoint).then(function (id) {
            var body = JSON.stringify({ fields: { sub: { stringValue: json }, uid: { stringValue: uid }, rem: { stringValue: rem }, ts: { timestampValue: new Date().toISOString() } } });
            var path = "/pushsubs/" + id + "?updateMask.fieldPaths=sub&updateMask.fieldPaths=uid&updateMask.fieldPaths=rem&updateMask.fieldPaths=ts";
            var p = user ? api(path, { method: "PATCH", body: body }) : fetch(pubUrl(path), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: body });
            return p.then(function (r) { if (r.ok) lsSet("ra-push-saved", key); return r.ok; });
        }).catch(function () { return false; });
    }
    // Hesap silinirken bu cihazın bildirim aboneliğini de kaldır
    function dropPushSub() {
        if (appPush()) return RAApp.call("pushToken").then(function (tok) { return tok ? subId("fcm:" + tok).then(function (id) { return api("/pushsubs/" + id, { method: "DELETE" }).catch(function () {}); }) : null; }).catch(function () {});
        if (!pushSupported()) return Promise.resolve();
        return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
            if (!sub) return;
            return subId(sub.endpoint).then(function (id) { return api("/pushsubs/" + id, { method: "DELETE" }).catch(function () {}); })
                .then(function () { return sub.unsubscribe().catch(function () {}); });
        }).catch(function () {});
    }
    function appPush() { return !!(window.RAApp && RAApp.native); }
    function ensurePush() {
        // Android uygulaması: Firebase Cloud Messaging jetonu, aynı pushsubs belgesine { endpoint: "fcm:…", fcm } olarak
        if (appPush()) {
            if (!enabled || RAApp.info().push !== "granted") return Promise.resolve(false);
            return RAApp.call("pushToken").then(function (tok) { return tok ? saveSub({ endpoint: "fcm:" + tok, fcm: tok }) : false; });
        }
        if (!enabled || !pushSupported() || Notification.permission !== "granted") return Promise.resolve(false);
        return navigator.serviceWorker.ready.then(function (reg) {
            var key = b64ToBytes(VAPID_PUBLIC);
            var sub0 = function () { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); };
            return reg.pushManager.getSubscription().then(function (sub) {
                // anahtar değiştiyse (yeni VAPID) eski aboneliği bırak, yenisiyle abone ol
                var old = sub && sub.options && sub.options.applicationServerKey;
                if (sub && old) { var a = new Uint8Array(old), same = a.length === key.length; for (var i = 0; same && i < a.length; i++) if (a[i] !== key[i]) same = false; if (!same) return sub.unsubscribe().then(sub0, sub0); }
                return sub || sub0();
            });
        }).then(saveSub).catch(function () { return false; });
    }
    function enablePush() {
        if (appPush()) return RAApp.call("requestPush").then(function (st) { st = st || "unsupported"; if (st === "granted") return ensurePush().then(function () { return st; }); return st === "unavailable" ? "unsupported" : st; });
        if (!("Notification" in window)) return Promise.resolve("unsupported");
        // Bazı cihazlarda (eski uygulama sürümü) izin penceresi hiç dönmeyebilir: 20 sn sonra yardım göster
        var ask = Promise.resolve(Notification.requestPermission());
        var to = new Promise(function (res) { setTimeout(function () { res(Notification.permission === "default" ? "stuck" : Notification.permission); }, 20000); });
        return Promise.race([ask, to]).then(function (perm) { if (perm === "granted") return ensurePush().then(function () { return perm; }); return perm; });
    }
    // Bildirim izni zorunlu: izin verilmedikçe her oturumda pencere çıkar ("Şimdi değil" yalnız o oturum için kapatır).
    // iPhone/iPad'de bildirim yalnız siteyi Ana Ekran'a ekleyince çalışır → nasıl yapılacağı gösterilir.
    function pushState() {
        if (appPush()) { var ps = RAApp.info().push; return ps === "unavailable" || !ps ? "unsupported" : ps; }
        if (!("Notification" in window) || !pushSupported()) return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios" : "unsupported";
        return Notification.permission; // default | granted | denied
    }
    function pushHelpHtml(st) {
        return st === "ios" ? 'iPhone\'da bildirim almak için siteyi uygulama gibi ekle: Safari\'de <b>Paylaş</b> (kare + ok) → <b>Ana Ekrana Ekle</b>. Sonra Ana Ekran\'daki Rubik Academy simgesinden aç ve bildirimlere izin ver.'
            : st === "stuck" ? 'İzin penceresi açılmadı. Uygulamayı Play Store\'dan güncelle; olmazsa telefonun <b>Ayarlar → Uygulamalar → Rubik Academy → Bildirimler</b> bölümünden aç.'
            : st === "denied" && window.RA_APP ? 'Bildirimleri daha önce kapatmışsın. Telefonun <b>Ayarlar → Uygulamalar → Rubik Academy → Bildirimler</b> bölümünden aç, sonra uygulamaya dön.'
            : st === "denied" ? 'Bildirimleri daha önce engellemişsin. Adres çubuğundaki <b>kilit / ayar</b> simgesine dokun → <b>Bildirimler</b> → <b>İzin ver</b>, sonra sayfayı yenile.'
            : st === "unsupported" ? 'Bu tarayıcı bildirimleri desteklemiyor. Chrome, Edge, Firefox ya da Safari\'nin güncel sürümünü kullan.' : '';
    }
    function askPushBanner(force, why) {
        if (!enabled || document.getElementById("raPushAsk") || document.getElementById("raMaint") || /\/(admin|yazdir)/.test(location.pathname) || document.documentElement.classList.contains("ra-embed")) return;
        if (document.getElementById("raHwAsk")) { setTimeout(function () { askPushBanner(force); }, 3000); return; } // tema penceresi açıksa sonra
        var st = pushState(); if (st === "granted") return;
        if (why === "stuck") st = "stuck";
        if (!force) { try { if (sessionStorage.getItem("ra-push-later")) return; } catch (e) {} }
        if (st === "unsupported" && !force) return;
        var el = document.createElement("div"); el.id = "raPushAsk"; el.className = "ra-pushmod";
        el.innerHTML = '<div class="ra-pushmod-b"><div class="ra-pushmod-ic">🔔</div><b>Bildirimleri aç</b>' +
            '<p>Çekiliş sonuçları, yarışmalar ve duyurular için bildirimler gerekli. <b>Çekilişi kazanırsan 2 dakika içinde onaylaman gerekiyor</b>; bildirim kapalıysa haberin olmaz.</p>' +
            (st === "default" ? '<button type="button" class="ra-pushmod-ok">🔔 Bildirimlere izin ver</button>' : '<div class="ra-pushmod-help">' + pushHelpHtml(st) + '</div>') +
            '<button type="button" class="ra-pushmod-no">' + (window.RA_APP ? "Daha sonra" : "Şimdi değil") + '</button></div>';
        var ok = el.querySelector(".ra-pushmod-ok");
        if (ok) ok.onclick = function () { ok.disabled = true; enablePush().then(function (p) { if (p === "granted") { el.remove(); showToast("Bildirimler açıldı ✓"); document.dispatchEvent(new CustomEvent("ra-push-change")); } else { el.remove(); askPushBanner(true, p); } }); };
        el.querySelector(".ra-pushmod-no").onclick = function () { el.remove(); try { sessionStorage.setItem("ra-push-later", "1"); } catch (e) {} };
        (document.body || document.documentElement).appendChild(el);
    }
    // Site öndeyken gelen push → site içi bildirim
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", function (e) {
        var d = e.data || {}; if (d.type !== "ra-push" || !d.body) return;
        var tag = String(d.tag || ""), n = +tag.slice(2) || 0;
        try { if (tag.indexOf("n:") === 0 ? (JSON.parse(lsGet("ra-note-seen")) || []).indexOf(tag.slice(2)) >= 0 : n <= +(lsGet("ra-bcast-seen") || 0)) return; } catch (x) {}
        showToast(d.body);
        markNotesSeen([{ id: d.tag && d.tag.indexOf("n:") === 0 ? d.tag : "b:" + (+String(d.tag || "").slice(2) || 0), ts: +String(d.tag || "").slice(2) || 0 }]);
    });

    /* ---------- yönetici tarafından silinmiş hesap ---------- */
    // roles/{uid} = "silindi": bu cihazdaki verileri temizle, (mümkünse) hesabı sil, çıkış yap
    function clearAccountLocal() {
        wipeLocal();
        ["ra-profile-v1", "ra-push-saved", "ra-wipe-seen", "ra-login-ts"].forEach(function (k) { lsSet(k, null); });
        lsSet(META_KEY, null); lsSet(SIGNED_KEY, null); lsSet(HINT_KEY, null);
    }
    function removedByAdmin() {
        clearAccountLocal();
        loadSDK().then(function (m) {
            return m.deleteUser(auth.currentUser).catch(function () { return m.signOut(auth); });
        }).catch(function () {}).then(function () {
            clearAccountLocal();
            setTimeout(function () { alert("Hesabın yönetici tarafından silindi."); location.href = "/"; }, 200);
        });
    }
    // Hesap silinip oturum kendiliğinden kapandıysa (son giriş yapılan hesap bilgisi duruyor) kontrol et
    function checkRemovedSignedOut() {
        var meta = loadMeta(); if (!meta.uid || sessionStorage.getItem("ra-rm-chk") === meta.uid) return;
        try { sessionStorage.setItem("ra-rm-chk", meta.uid); } catch (e) {}
        window.Account.getRole(meta.uid).then(function (r) { if (r === "silindi" && !user) clearAccountLocal(); }, function () {});
    }

    /* ---------- askıya alınmış hesap ---------- */
    function checkSuspended() {
        if (!user || isAdmin() || !every("susp", 30 * 60000)) return;
        window.Account.getRole(user.uid).then(function (r) {
            if (r === "silindi") { removedByAdmin(); return; }
            if (r !== "askida") return;
            signOut();
            setTimeout(function () { alert("Hesabın yönetici tarafından askıya alındı. Bir hata olduğunu düşünüyorsan bizimle iletişime geç."); }, 300);
        });
    }

    // Bakım modu: açıksa admin olmayan herkese tam ekran "bakımda" göster
    function checkMaintenance() {
        if (!enabled) return;
        var cached = null; try { cached = JSON.parse(lsGet("ra-cfg-cache") || "null"); } catch (e) {}
        var pc = cached && Date.now() - cached.at < 10 * 60000 ? Promise.resolve(cached.c) : getConfig().then(function (c) { lsSet("ra-cfg-cache", JSON.stringify({ at: Date.now(), c: c })); return c; });
        pc.then(function (c) {
            var o = document.getElementById("raMaint");
            if (!c.maintenance || isAdmin()) { if (o) o.remove(); return; }
            if (o) return;
            o = document.createElement("div"); o.id = "raMaint"; o.className = "ra-maint";
            o.innerHTML = '<div class="ra-maint-box"><div class="ra-maint-ic">🛠️</div><h1>Bakımdayız</h1><p></p><a class="ra-maint-a" href="/giris">Yönetici girişi</a></div>';
            o.querySelector("p").textContent = c.msg || "Site kısa süreliğine bakımda. Birazdan tekrar dene.";
            (document.body || document.documentElement).appendChild(o);
        });
    }

    window.Account = {
        enabled: function () { return enabled; },
        writeProfile: writeProfile,
        computeStats: computeStats,
        localProfile: localProfile,
        setProfile: function (o) { var p = localProfile(); for (var k in o) p[k] = o[k]; lsSet(PROF_KEY, JSON.stringify(p)); return writeProfile(); },
        getProfile: function (uid) {
            var u = ((cfg.emulator && cfg.emulator.firestore) || "https://firestore.googleapis.com") + "/v1/projects/" + cfg.projectId + "/databases/(default)/documents/users/" + encodeURIComponent(uid) + "?key=" + encodeURIComponent(cfg.apiKey);
            return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
                if (!d || !d.fields) return null; var f = d.fields, g = function (x) { return f[x] && (f[x].stringValue != null ? f[x].stringValue : f[x].integerValue); };
                var st = {}; try { st = JSON.parse(g("stats") || "{}"); } catch (e) {}
                return { name: g("name") || "Cuber", photo: g("photo") || "", bio: g("bio") || "", joined: +(g("joined") || 0), seen: +(g("seen") || 0), stats: st };
            }).catch(function () { return null; });
        },
        user: function () { return user; },
        uid: function () { return user ? user.uid : null; },
        isAdmin: isAdmin,
        // Oturum henüz geri yüklenmediyse son oturumdaki yönetici bilgisi (yalnız arayüz için; yetki sunucuda)
        adminHint: function () { if (user || authResolved) return isAdmin(); if (lsGet(SIGNED_KEY) !== "1") return false; try { return !!(JSON.parse(lsGet(HINT_KEY)) || {}).a; } catch (e) { return false; } },
        // Rol + profile bağlı izinler (perms: 'oda', 'odaTek', 'cekilis'). Askıdaki/silinen hesabın izni yok sayılır.
        getAccess: function (uid) {
            var u = ((cfg.emulator && cfg.emulator.firestore) || "https://firestore.googleapis.com") + "/v1/projects/" + cfg.projectId + "/databases/(default)/documents/roles/" + encodeURIComponent(uid) + "?key=" + encodeURIComponent(cfg.apiKey);
            function mk(role, perms) { return { role: role, perms: perms, has: function (p) { return perms.indexOf(p) >= 0; } }; }
            return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
                var f = (d && d.fields) || {}, role = (f.role && f.role.stringValue) || "uye";
                var perms = ((f.perms && f.perms.arrayValue && f.perms.arrayValue.values) || []).map(function (v) { return v.stringValue; }).filter(Boolean);
                return mk(role, (role === "askida" || role === "silindi") ? [] : perms);
            }).catch(function () { return mk("uye", []); });
        },
        getRole: function (uid) {
            var u = ((cfg.emulator && cfg.emulator.firestore) || "https://firestore.googleapis.com") + "/v1/projects/" + cfg.projectId + "/databases/(default)/documents/roles/" + encodeURIComponent(uid) + "?key=" + encodeURIComponent(cfg.apiKey);
            return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
                return (d && d.fields && d.fields.role && d.fields.role.stringValue) || "uye";
            }).catch(function () { return "uye"; });
        },
        token: token,
        // Oturum geri yüklenirken (bu cihazda giriş yapılmış, Firebase henüz yanıt vermedi) "kullanıcı yok" diye
        // hemen çağırma: sayfalar bir an giriş ekranı gösteriyordu. Yanıt gelince onAuthStateChanged çağırır.
        onChange: function (f) { listeners.push(f); if (authResolved || (sdkP && lsGet(SIGNED_KEY) !== "1")) f(user); },
        openLogin: openLogin,
        googleSignIn: doGoogle,
        emailAuth: doEmail,
        resetPassword: doReset,
        errText: function (err) { return errMsg(err); },
        txt: function (k) { return t(k); },
        signOut: signOut,
        setName: setName,
        deleteAccount: deleteAccount,
        wipeAllData: wipeAllData,
        // Geçmiş bir günün sıralama girdisini sil (bugünkü silinemez: ikinci deneme açığı olmasın)
        deleteDailyEntry: function (dateStr) {
            if (!user) return Promise.resolve(false);
            var p = dateStr.split("-"), dn = Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
            return api("/days/" + dn + "/times/" + user.uid, { method: "DELETE" }).then(function (r) { return r.ok; }, function () { return false; });
        },
        syncNow: function () { return pushChanged(false); },
        load: loadSDK,
        // SDK yüklenmeye başlamış olsa da oturum yanıtı gelene kadar "bekleniyor" sayılır
        isPending: function () { return lsGet(SIGNED_KEY) === "1" && !authResolved; },
        // Bu cihazda giriş yapılmış ama oturum henüz geri yüklenmedi (üye sayılır; kilit gösterilmez)
        authPending: function () { return lsGet(SIGNED_KEY) === "1" && !authResolved; },
        sendNotif: sendNotif, sendBroadcast: sendBroadcast, showNotes: showNotes,
        listBroadcasts: listBroadcasts, deleteBroadcast: deleteBroadcast, getConfig: getConfig, setMaintenance: setMaintenance, setMemberCount: setMemberCount,
        notifyPermission: enablePush, enablePush: enablePush, pushSupported: pushSupported, pushState: pushState, pushHelpHtml: pushHelpHtml, askPush: askPushBanner,
        // Hatırlatıcılar: "d" = günün karıştırması (akşam), "c" = yeni ev yarışması. Bildirim izni ister.
        reminders: function () { return String(lsGet("ra-remind-v1") || "").split(",").filter(Boolean); },
        setReminders: function (list) {
            lsSet("ra-remind-v1", list.length ? list.join(",") : null);
            if (!list.length) return ensurePush().then(function () { return "ok"; });
            return enablePush().then(function (perm) { return perm === "granted" ? "ok" : perm; });
        },
        isPasswordUser: isPasswordUser, emailVerified: emailVerified, verifyEmail: verifyEmail, changePassword: changePassword,
        listSessions: listSessions, logoutOthers: logoutOthers, sessId: sessId, firestore: firestore
    };

    function init() {
        try { localStorage.removeItem("timer-solves-v1"); } catch (e) {} // eski zamanlayıcı sayfasının kayıtları
        if (!enabled) return;
        renderNav();
        // Daha önce giriş yapılmışsa oturumu geri yükle (yoksa SDK hiç yüklenmez)
        if (lsGet(SIGNED_KEY) === "1" || window.RA_ACCOUNT_EAGER) loadSDK().catch(function () {});
        document.addEventListener("site-lang-change", function () { renderNav(); if (modal && modal.classList.contains("open")) renderModal(); });
        // Duyurular/bildirimler: herkese açık broadcast'leri her sayfada, kişisel bildirimleri girişten sonra göster
        // Zil hemen görünsün (cihazdaki okunmamış sayısıyla); sunucudan yeni duyuru çekme gecikmeli kalır
        try { bellMount(); } catch (e) {}
        setTimeout(showNotes, 1800);
        document.addEventListener("account-synced", function () { setTimeout(showNotes, 400); });
        // Bakım modu kontrolü (admin oturumu çözülsün diye kısa gecikme) + giriş/çıkışta yeniden
        setTimeout(checkMaintenance, 2200);
        setTimeout(logAnon, 3500);
        // Bildirim izni: verilmişse aboneliği tazele. İzin penceresi kendiliğinden açılmaz; Ayarlar/Profil'deki düğmeyle sorulur
        setTimeout(ensurePush, 4000);
        document.addEventListener("account-change", function () { checkMaintenance(); });
    }
    // Oturumu DOM'un bitmesini beklemeden geri yüklemeye başla (profil/Yönetim daha erken gelsin)
    try { if (enabled && lsGet(SIGNED_KEY) === "1") loadSDK().catch(function () {}); } catch (e) {}
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* =========================================================
   ÜYELERE ÖZEL ÖZELLİKLER
   - Sayfa kilidi: sayfa <script>window.RA_MEMBERS_ONLY = "Antrenör"</script> der; üyeliksiz ziyaretçi
     sayfanın üstünde kapatılamayan "üyelere özel" kartı görür (giriş yapınca kalkar).
   - Algoritma sayfaları: ilerleme işaretleri (karta tıklama, "Hepsini"), ✏️ Düzenle ve 🖨️ Yazdır
     üyeliksiz tıklanınca giriş penceresi açılır. ▶ İzle herkese açık.
========================================================= */
(function () {
    if (!window.Account) return;
    var TX = {
        tr: { t: "Üyelere özel", p: "{f} yalnızca üyelere açık. Ücretsiz üye ol ya da giriş yap; ilerlemen de tüm cihazlarına kaydedilsin.", go: "Giriş yap / Üye ol", home: "Ana sayfaya dön", later: "Vazgeç",
              mark: "İlerleme işaretleri", edit: "Kendi algoritmanı yazmak", print: "Yazdır / PDF", train: "Antrenör", solver: "Küp çözücü", analysis: "Çözüm Analizi" },
        en: { t: "Members only", p: "{f} is for members. Sign up for free or log in, and your progress is saved on all your devices.", go: "Log in / Sign up", home: "Back to home", later: "Not now",
              mark: "Progress marks", edit: "Writing your own algorithm", print: "Print / PDF", train: "The trainer", solver: "The cube solver", analysis: "Solve analysis" },
        fr: { t: "Réservé aux membres", p: "{f} est réservé aux membres. Inscris-toi gratuitement ou connecte-toi, et ta progression sera enregistrée sur tous tes appareils.", go: "Se connecter / S'inscrire", home: "Retour à l'accueil", later: "Plus tard",
              mark: "Les marques de progression", edit: "L'écriture de ton propre algorithme", print: "Impression / PDF", train: "L'entraîneur", solver: "Le solveur de cube", analysis: "L'analyse de résolution", login: "Se connecter", for_login: "{f} : connecte-toi" },
        ru: { t: "Только для участников", p: "{f} — только для зарегистрированных. Зарегистрируйся бесплатно или войди, и прогресс сохранится на всех твоих устройствах.", go: "Войти / Регистрация", home: "На главную", later: "Не сейчас",
              mark: "Отметки прогресса", edit: "Свой алгоритм", print: "Печать / PDF", train: "Тренажёр", solver: "Решатель кубика", analysis: "Анализ сборки", login: "Войти", for_login: "{f}: войди в аккаунт" },
        de: { t: "Nur für Mitglieder", p: "{f} ist nur für Mitglieder. Registriere dich kostenlos oder melde dich an, dann wird dein Fortschritt auf all deinen Geräten gespeichert.", go: "Anmelden / Registrieren", home: "Zur Startseite", later: "Nicht jetzt",
              mark: "Fortschrittsmarkierungen", edit: "Eigene Algorithmen schreiben", print: "Drucken / PDF", train: "Der Trainer", solver: "Der Würfel-Löser", analysis: "Die Lösungsanalyse", login: "Anmelden", for_login: "{f}: bitte anmelden" },
        ar: { t: "للأعضاء فقط", p: "{f} متاح للأعضاء فقط. سجّل مجانًا أو سجّل الدخول، وسيُحفظ تقدّمك على كل أجهزتك.", go: "تسجيل الدخول / إنشاء حساب", home: "العودة إلى الرئيسية", later: "ليس الآن",
              mark: "علامات التقدّم", edit: "كتابة خوارزميتك الخاصة", print: "الطباعة / PDF", train: "المدرّب", solver: "حلّال المكعب", analysis: "تحليل الحل", login: "تسجيل الدخول", for_login: "{f}: سجّل الدخول" }
    };
    TX.tr.login = "Giriş yap"; TX.tr.for_login = "{f} için giriş yap";
    TX.en.login = "Log in"; TX.en.for_login = "{f}: log in";
    /* Sayfanın verdiği Türkçe özellik adını (RA_MEMBERS_ONLY) seçili dile çevir */
    var PAGE_NAMES = { "Yazdır / PDF": "print", "Antrenör": "train", "Küp çözücü": "solver", "Çözüm Analizi": "analysis" };
    function featureName(f) { var k = PAGE_NAMES[f]; return k ? tx()[k] : (typeof raTxStr === "function" ? raTxStr(f) : f); }
    function tx() { var l = "tr"; try { l = localStorage.getItem("site-lang") || "tr"; } catch (e) {} return TX[l] || (l === "tr" ? TX.tr : TX.en); }
    function member() { return !!Account.user() || !!(Account.authPending && Account.authPending()); }
    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    var css = document.createElement("style");
    css.textContent =
        ".ra-lock{position:fixed;inset:0;z-index:1050;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(8,9,14,.62);-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px)}" +
        ".ra-lock-box{max-width:400px;width:100%;background:var(--surface,#151826);border:1px solid var(--border,#2a2f42);border-radius:22px;padding:26px 22px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.45);font-family:Inter,sans-serif}" +
        ".ra-lock-ic{font-size:40px;line-height:1;margin-bottom:10px}" +
        ".ra-lock-box h2{margin:0 0 8px;font-size:21px;color:var(--text,#eef0f7)}" +
        ".ra-lock-box p{margin:0 0 18px;font-size:14.5px;line-height:1.6;color:var(--text-soft,#a4aabe)}" +
        ".ra-lock-b{display:flex;flex-direction:column;gap:8px}" +
        ".ra-lock-b button,.ra-lock-b a{display:block;padding:12px 14px;border-radius:13px;font:800 14.5px Inter,sans-serif;cursor:pointer;text-decoration:none;border:1px solid var(--border,#2a2f42);background:var(--surface-soft,#1c2030);color:var(--text,#eef0f7)}" +
        ".ra-lock-b .go{background:var(--ui-accent,#6c5ce7);border-color:transparent;color:var(--ui-accent-text,#fff)}" +
        "html.ra-locked,html.ra-locked body{overflow:hidden}" +
        ".ra-lnote{position:fixed;left:50%;bottom:calc(84px + " + (window.RAAppNative ? "0px" : "env(safe-area-inset-bottom,0px)") + ");transform:translateX(-50%);z-index:1050;display:flex;align-items:center;gap:10px;max-width:calc(100% - 32px);box-sizing:border-box;padding:10px 12px 10px 16px;border-radius:14px;background:var(--surface,#151826);border:1px solid var(--border,#2a2f42);box-shadow:0 10px 30px rgba(0,0,0,.3);font:700 14px Inter,sans-serif;color:var(--text,#eef0f7)}" +
        ".ra-lnote button{flex:none;border:0;border-radius:10px;padding:8px 12px;font:800 13px Inter,sans-serif;cursor:pointer;background:var(--ui-accent,#6c5ce7);color:var(--ui-accent-text,#fff)}";
    (document.head || document.documentElement).appendChild(css);

    var box = null, pageLock = window.RA_MEMBERS_ONLY || "";
    function show(feature, closable) {
        hide();
        var x = tx();
        box = document.createElement("div"); box.className = "ra-lock"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
        box.innerHTML = '<div class="ra-lock-box"><div class="ra-lock-ic">🔒</div><h2>' + esc(x.t) + '</h2><p>' + esc(x.p.replace("{f}", featureName(feature))) + '</p>' +
            '<div class="ra-lock-b"><button type="button" class="go">' + esc(x.go) + '</button>' +
            (closable ? '<button type="button" class="later">' + esc(x.later) + '</button>' : '<a href="/">' + esc(x.home) + '</a>') + '</div></div>';
        box.querySelector(".go").onclick = function () { Account.openLogin && Account.openLogin(); };
        if (closable) {
            box.querySelector(".later").onclick = hide;
            box.addEventListener("click", function (e) { if (e.target === box) hide(); });
        } else document.documentElement.classList.add("ra-locked");
        document.body.appendChild(box);
    }
    function hide() { if (box) { box.remove(); box = null; } document.documentElement.classList.remove("ra-locked"); }
    // Kapatılabilir kilitler pencere yerine kısa not: "🔒 X için giriş yap  [Giriş yap]"
    var noteEl = null, noteT = 0;
    function note(feature) {
        if (noteEl) noteEl.remove();
        var x = tx();
        noteEl = document.createElement("div"); noteEl.className = "ra-lnote"; noteEl.setAttribute("role", "status");
        noteEl.innerHTML = '<span>🔒 ' + esc(x.for_login.replace("{f}", feature)) + '</span><button type="button">' + esc(x.login) + '</button>';
        noteEl.querySelector("button").onclick = function () { noteEl.remove(); noteEl = null; Account.openLogin && Account.openLogin(); };
        document.body.appendChild(noteEl);
        clearTimeout(noteT); noteT = setTimeout(function () { if (noteEl) { noteEl.remove(); noteEl = null; } }, 4000);
    }
    function check() {
        if (member()) { hide(); return; }
        if (pageLock && !box) show(pageLock, false);
    }
    // Algoritma sayfalarındaki üyelik isteyen tıklamalar (sayfanın kendi dinleyicilerinden önce yakalanır)
    var GATES = [[".alg-edit-btn", "edit"], ["#raMarkAll button", "mark"], [".case-card[data-case]", "mark"]];
    // Üyelere özel sayfalara giden bağlantılar: sayfaya gitmeden önce kart gösterilir
    var LOCKED = [[/\/algoritmalar\/yazdir/, "print"],[/\/icerikler\/cozucu/, "solver"], [/\/icerikler\/akilli-kup/, "analysis"]];
    function gate(e) {
        if (member() || pageLock) return;
        var t = e.target; if (!t || !t.closest) return;
        if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
        if (t.closest(".acc-modal, .ra-lock")) return;
        var a = t.closest("a[href]");
        if (a) {
            var h = a.getAttribute("href") || "";
            for (var j = 0; j < LOCKED.length; j++) if (LOCKED[j][0].test(h)) { e.preventDefault(); e.stopPropagation(); note(tx()[LOCKED[j][1]]); return; }
            return;
        }
        if (t.closest(".alg-play-btn, .alg-player, .alg-more, .alg-alt-tg")) return;
        for (var i = 0; i < GATES.length; i++) {
            if (t.closest(GATES[i][0])) {
                // karttaki algoritma metnini seçip kopyalamak serbest
                if (GATES[i][1] === "mark" && window.getSelection && String(window.getSelection()).length) return;
                e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
                note(tx()[GATES[i][1]]);
                return;
            }
        }
    }
    document.addEventListener("click", gate, true);
    document.addEventListener("keydown", gate, true);
    Account.onChange(function () { check(); });
    function boot() { check(); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
    // Oturum geri yüklenirken (isPending) bekleriz; sonuç gelmezse yine de kontrol et
    setTimeout(check, 4000);
    window.raMembersCheck = check;
    /* Sayfanın kendi kilidi (antrenör): üye değilse kapatılabilir "üyelere özel" penceresi açar, false döner */
    window.raMemberGate = function (feature) { if (member()) return true; show(feature || tx().train, true); return false; };
    window.raIsMember = member;
})();
