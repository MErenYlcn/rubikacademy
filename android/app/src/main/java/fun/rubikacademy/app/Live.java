package fun.rubikacademy.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;

/**
 * Yarışma sırasında uygulamanın yerel yardımcıları:
 *  - Canlı kart: ev yarışması / düello / odadayken bildirim çubuğunda sabit kart (tur, sıra, süre sınırı geri sayımı).
 *  - Rahatsız Etmeyin: yarışırken telefon sessize alınır, bitince (ya da uygulamadan çıkınca) eski hali geri gelir.
 * Site bunları RAAppNative.live / RAAppNative.dnd ile çağırır (MainActivity.Bridge).
 */
final class Live {
    static final String CH = "ra_live";
    static final int ID = 7101;

    private Live() { }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("ra", Context.MODE_PRIVATE); }

    /** DND izni varken kullanılan kanal: Rahatsız Etmeyin açıkken de görünür (bypassDnd yalnız izinli uygulamada geçerli). */
    static final String CH_DND = "ra_live_dnd";
    // son gösterilen kart: kanal değişince (izin verildi) ya da bildirim izni gelince yeniden gösterilir
    private static String lTitle, lText, lUrl;
    private static long lEnd;

    /** Kartın gideceği kanalı hazırlar ve kimliğini döner. */
    static String ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return CH;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return CH;
        boolean dnd = dndAllowed(c);
        String id = dnd ? CH_DND : CH;
        NotificationChannel ch = new NotificationChannel(id, "Canlı yarışma", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Yarışma, düello ya da odadayken tur ve süre bilgisi");
        ch.setShowBadge(false);
        ch.enableVibration(false);
        ch.setSound(null, null);
        if (dnd) ch.setBypassDnd(true);
        try { nm.createNotificationChannel(ch); } catch (Exception ignored) { } // var olan kanalda ad/açıklama güncellenir, kullanıcı ayarı korunur
        // ayarlarda iki "Canlı yarışma" görünmesin
        try { nm.deleteNotificationChannel(dnd ? CH : CH_DND); } catch (Exception ignored) { }
        return id;
    }

    /** end > 0 ise kart o ana kadar geri sayar (düello süre sınırı). */
    static void show(Context c, String title, String text, String url, long end) {
        lTitle = title; lText = text; lUrl = url; lEnd = end;
        String chId = ensureChannel(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Intent i = new Intent(c, MainActivity.class);
        i.putExtra("url", url == null || !url.startsWith("/") ? "/" : url);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, ID, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, chId) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notification)
                .setColor(Color.parseColor("#111111"))
                .setContentTitle(title)
                .setContentText(text)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_EVENT)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(pi);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_LOW);
        if (end > System.currentTimeMillis()) {
            b.setWhen(end).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true);
        } else b.setShowWhen(false);
        try { nm.notify(ID, b.build()); } catch (SecurityException ignored) { }
        // hızlı ayarlar kutucuğu "Yarışmaya dön" desin
        prefs(c).edit().putString("live_url", url).putString("live_title", title).putLong("live_at", System.currentTimeMillis()).apply();
        RaTile.refresh(c);
    }

    /** Kart açıksa yeniden gösterir (ör. DND ya da bildirim izni yeni verildi). */
    static void reshow(Context c) {
        if (lTitle != null) show(c, lTitle, lText, lUrl, lEnd);
    }

    static void clear(Context c) {
        lTitle = null;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(ID);
        prefs(c).edit().putLong("live_at", System.currentTimeMillis()).apply();
        RaTile.refresh(c);
    }

    /* ---------------- Rahatsız Etmeyin ---------------- */

    static boolean dndAllowed(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.isNotificationPolicyAccessGranted();
    }

    /** Sessize al: telefonun normal Rahatsız Etmeyin modu (öncelik). "Yalnız alarmlar" modu bildirim çubuğunu da
     *  boşalttığı için canlı kart görünmüyordu; öncelik modunda kartın kanalı (bypassDnd) görünür kalır.
     *  Önceki mod saklanır; telefon zaten sessizdeyse dokunulmaz. */
    static void dndOn(Context c) {
        if (!dndAllowed(c)) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        SharedPreferences p = prefs(c);
        if (p.getBoolean("dnd_ours", false)) return;
        int cur = nm.getCurrentInterruptionFilter();
        if (cur != NotificationManager.INTERRUPTION_FILTER_ALL) return; // kullanıcı kendisi bir mod açmış: bozma
        try {
            nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
            p.edit().putBoolean("dnd_ours", true).putInt("dnd_prev", cur).apply();
        } catch (SecurityException ignored) { }
        reshow(c); // kart DND'yi aşan kanala geçsin
    }

    /** Yalnız bizim açtığımız sessiz modu kapatır. */
    static void dndOff(Context c) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("dnd_ours", false)) return;
        p.edit().putBoolean("dnd_ours", false).apply();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || !dndAllowed(c)) return;
        // bu arada kullanıcı modu kendisi değiştirdiyse dokunma
        int f = nm.getCurrentInterruptionFilter(); // eski sürüm "yalnız alarmlar" açmış olabilir
        if (f != NotificationManager.INTERRUPTION_FILTER_PRIORITY && f != NotificationManager.INTERRUPTION_FILTER_ALARMS) return;
        try { nm.setInterruptionFilter(p.getInt("dnd_prev", NotificationManager.INTERRUPTION_FILTER_ALL)); } catch (SecurityException ignored) { }
    }
}
