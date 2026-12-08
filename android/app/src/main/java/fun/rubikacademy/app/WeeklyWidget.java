package fun.rubikacademy.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

import java.util.Calendar;
import java.util.TimeZone;

/**
 * Haftalık (hafta sonu) yarışması: adı, açık mı, açılışa / kapanışa kalan süre.
 * Takvim sitedekiyle aynı (js/haftalik-takvim.js): Cumartesi 09:00 → Pazar 21:00, Türkiye saati (UTC+3).
 * İnternet ve Firebase kullanmaz; son 24 saatte geri sayım saniye saniye akar.
 */
public class WeeklyWidget extends AppWidgetProvider {
    static final long H = 3600000L, D = 24 * H, TR = 3 * H;
    static final String[] AY = { "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık" };
    static final String[] KIND = { "Open", "Kupası", "Challenge", "Hız Kupası" };

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { render(c, m, ids); }

    /** Türkiye saatine göre takvim alanı (UTC + 3 sa, yaz saati yok) */
    static Calendar tr(long ms) {
        Calendar k = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        k.setTimeInMillis(ms + TR);
        return k;
    }

    /** Bu (ya da gelecek) hafta sonunun Cumartesi 00:00'ı (TSİ), UTC milisaniye */
    static long saturday(long now) {
        Calendar k = tr(now);
        int dow = k.get(Calendar.DAY_OF_WEEK); // Pazar 1 … Cumartesi 7
        k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
        long mid = k.getTimeInMillis() - TR;
        long sat = dow == Calendar.SATURDAY ? mid : dow == Calendar.SUNDAY ? mid - D : mid + (Calendar.SATURDAY - dow) * D;
        if (now >= sat + D + 21 * H) sat += 7 * D; // Pazar 21:00'den sonra: gelecek hafta
        return sat;
    }

    static String name(long sat) {
        Calendar k = tr(sat);
        int m = k.get(Calendar.MONTH), y = k.get(Calendar.YEAR), day = k.get(Calendar.DAY_OF_MONTH);
        boolean last = tr(sat + 7 * D).get(Calendar.MONTH) != m;
        return AY[m] + " " + (last ? "Finali" : KIND[Math.min(3, (day - 1) / 7)]) + " " + y;
    }

    static void render(Context c, AppWidgetManager m, int[] ids) {
        long now = System.currentTimeMillis(), sat = saturday(now), start = sat + 9 * H, end = sat + D + 21 * H;
        boolean open = now >= start && now < end;
        long left = (open ? end : start) - now;
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_week);
        v.setTextViewText(R.id.k_state, open ? "🔴 CANLI · HAFTALIK YARIŞMA" : "⏳ HAFTALIK YARIŞMA");
        v.setTextViewText(R.id.k_name, name(sat));
        Calendar e = tr(sat + D);
        v.setTextViewText(R.id.k_meta, "3x3 · Ao5 · " + tr(sat).get(Calendar.DAY_OF_MONTH) + "-" + e.get(Calendar.DAY_OF_MONTH) + " " + AY[e.get(Calendar.MONTH)]);
        v.setTextViewText(R.id.k_lbl, open ? "Kapanışa" : "Açılışa");
        if (left > 0 && left < D) {
            // son 24 saat: canlı geri sayım (ss:dd:sn)
            v.setViewVisibility(R.id.k_cd, View.VISIBLE); v.setViewVisibility(R.id.k_left, View.GONE);
            v.setChronometer(R.id.k_cd, SystemClock.elapsedRealtime() + left, null, true);
            v.setChronometerCountDown(R.id.k_cd, true);
            WidgetNet.wakeAt(c, WeeklyWidget.class, ids, now + left + 2000, 231);
        } else {
            v.setChronometer(R.id.k_cd, SystemClock.elapsedRealtime(), null, false);
            v.setViewVisibility(R.id.k_cd, View.GONE); v.setViewVisibility(R.id.k_left, View.VISIBLE);
            v.setTextViewText(R.id.k_left, WidgetNet.left(Math.max(0, left)));
        }
        v.setOnClickPendingIntent(R.id.k_root, WidgetNet.open(c, "/icerikler/haftalik", 230));
        for (int id : ids) m.updateAppWidget(id, v);
    }
}
