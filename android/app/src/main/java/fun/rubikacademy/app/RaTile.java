package fun.rubikacademy.app;

import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/**
 * Hızlı Ayarlar kutucuğu (bildirim perdesi): yarışma / düello / odadaysan oraya döner,
 * değilsen Ev yarışması sayfasını açar.
 */
public class RaTile extends TileService {

    /** Canlı kart açıksa (yarışma / düello / oda sürüyor) onun adresi, değilse null. */
    static String liveUrl(Context c) {
        SharedPreferences p = Live.prefs(c);
        String u = p.getString("live_url", null);
        boolean on = isLive(c);
        return on && u != null && u.startsWith("/") ? u : null;
    }

    static boolean isLive(Context c) {
        android.app.NotificationManager nm = (android.app.NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;
        try {
            for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications()) if (n.getId() == Live.ID) return true;
        } catch (Exception ignored) { }
        return false;
    }

    static void refresh(Context c) {
        try { requestListeningState(c, new ComponentName(c, RaTile.class)); } catch (Exception ignored) { }
    }

    @Override
    public void onStartListening() {
        Tile t = getQsTile(); if (t == null) return;
        String u = liveUrl(this);
        t.setState(u != null ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
        t.setLabel(u != null ? "Yarışmaya dön" : "Rubik Academy");
        if (Build.VERSION.SDK_INT >= 29) t.setSubtitle(u != null ? Live.prefs(this).getString("live_title", "") : "Ev yarışması");
        t.updateTile();
    }

    @Override
    public void onClick() {
        String u = liveUrl(this);
        Intent i = new Intent(this, MainActivity.class);
        i.putExtra("url", u != null ? u : "/icerikler/ev-yarismasi");
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (Build.VERSION.SDK_INT >= 34) {
            PendingIntent pi = PendingIntent.getActivity(this, 7102, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            startActivityAndCollapse(pi);
        } else startActivityAndCollapseCompat(i);
    }

    @SuppressWarnings("deprecation")
    private void startActivityAndCollapseCompat(Intent i) { startActivityAndCollapse(i); }
}
