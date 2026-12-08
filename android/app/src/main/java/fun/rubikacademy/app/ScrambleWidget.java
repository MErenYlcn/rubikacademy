package fun.rubikacademy.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.TypedValue;
import android.widget.RemoteViews;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Karıştırma widget'ı: 3x3, 2x2, 4x4, Pyraminx, Skewb için rastgele hamle karıştırması.
 * İnternet kullanmaz. "3x3 ▾" bulmacayı değiştirir, "↻ Yeni" yeni karıştırma verir, karıştırmaya dokununca timer açılır.
 */
public class ScrambleWidget extends AppWidgetProvider {
    static final String ACT_NEW = "fun.rubikacademy.app.SCR_NEW", ACT_EV = "fun.rubikacademy.app.SCR_EV";
    static final String P = "ra_scr_widget";
    static final String[] EVS = { "3x3", "2x2", "4x4", "Pyraminx", "Skewb" };
    static final Random RND = new SecureRandom();

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { render(c); }

    @Override
    public void onReceive(Context c, Intent in) {
        super.onReceive(c, in);
        String a = in.getAction();
        if (!ACT_NEW.equals(a) && !ACT_EV.equals(a)) return;
        SharedPreferences p = c.getSharedPreferences(P, Context.MODE_PRIVATE);
        int ev = p.getInt("ev", 0);
        if (ACT_EV.equals(a)) ev = (ev + 1) % EVS.length;
        p.edit().putInt("ev", ev).putString("scr", gen(ev)).apply();
        render(c);
    }

    static void render(Context c) {
        SharedPreferences p = c.getSharedPreferences(P, Context.MODE_PRIVATE);
        int ev = Math.max(0, Math.min(EVS.length - 1, p.getInt("ev", 0)));
        String scr = p.getString("scr", "");
        if (scr.isEmpty()) { scr = gen(ev); p.edit().putString("scr", scr).apply(); }
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_scramble);
        v.setTextViewText(R.id.s_ev, EVS[ev] + " ▾");
        v.setTextViewText(R.id.s_scr, scr);
        v.setTextViewTextSize(R.id.s_scr, TypedValue.COMPLEX_UNIT_SP, ev == 2 ? 12.5f : 15f);
        v.setOnClickPendingIntent(R.id.s_new, act(c, ACT_NEW, 401));
        v.setOnClickPendingIntent(R.id.s_ev, act(c, ACT_EV, 402));
        v.setOnClickPendingIntent(R.id.s_scr, WidgetNet.open(c, "/icerikler/timer", 403));
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, ScrambleWidget.class), v);
    }

    static PendingIntent act(Context c, String a, int req) {
        Intent in = new Intent(c, ScrambleWidget.class).setAction(a);
        return PendingIntent.getBroadcast(c, req, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /* ---------- karıştırma üreticileri ---------- */
    static final String[] SFX = { "", "'", "2" };

    /** ev: 0 3x3, 1 2x2, 2 4x4, 3 Pyraminx, 4 Skewb */
    static String gen(int ev) {
        switch (ev) {
            case 1: return cube(new String[] { "R", "U", "F" }, 10, false);
            case 2: return cube(new String[] { "U", "R", "F", "D", "L", "B" }, 40, true);
            case 3: return pyra();
            case 4: return corners(new String[] { "R", "L", "U", "B" }, 9);
            default: return cube(new String[] { "U", "R", "F", "D", "L", "B" }, 20, false);
        }
    }

    /** Yüz hamleleri: aynı yüz art arda gelmez; aynı eksende üç hamle (ör. R L R) olmaz. */
    static String cube(String[] faces, int len, boolean wide) {
        List<String> out = new ArrayList<>();
        int last = -1, prev = -1;
        while (out.size() < len) {
            int f = RND.nextInt(faces.length);
            if (f == last) continue;
            int ax = f % 3;
            if (faces.length == 6 && last >= 0 && prev >= 0 && last % 3 == ax && prev % 3 == ax) continue;
            String w = wide && f < 3 && RND.nextInt(3) == 0 ? "w" : "";
            out.add(faces[f] + w + SFX[RND.nextInt(3)]);
            prev = last; last = f;
        }
        return android.text.TextUtils.join(" ", out);
    }

    /** Pyraminx / Skewb gibi: hamle ya düz ya ters, aynı köşe art arda gelmez. */
    static String corners(String[] faces, int len) {
        List<String> out = new ArrayList<>();
        int last = -1;
        while (out.size() < len) {
            int f = RND.nextInt(faces.length);
            if (f == last) continue;
            out.add(faces[f] + (RND.nextBoolean() ? "" : "'"));
            last = f;
        }
        return android.text.TextUtils.join(" ", out);
    }

    static String pyra() {
        StringBuilder b = new StringBuilder(corners(new String[] { "U", "L", "R", "B" }, 8 + RND.nextInt(3)));
        for (String t : new String[] { "u", "l", "r", "b" }) {
            int k = RND.nextInt(3);
            if (k > 0) b.append(' ').append(t).append(k == 2 ? "'" : "");
        }
        return b.toString();
    }
}
