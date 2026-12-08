package fun.rubikacademy.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Günün algoritması: her gün bir PLL ya da OLL (assets/ll.json, sitedeki oll-pll.json'dan). İnternet kullanmaz.
 * "PLL / OLL" çipi seti değiştirir, "Sonraki ›" bugünün yerine sıradakini gösterir. Şekil sitedeki çizimle aynı (ll.js).
 */
public class AlgWidget extends AppWidgetProvider {
    static final String ACT_NEXT = "fun.rubikacademy.app.ALG_NEXT", ACT_SET = "fun.rubikacademy.app.ALG_SET";
    static final String P = "ra_alg_widget";
    static final long D = 86400000L, TR = 3 * 3600000L;
    static JSONArray cache;

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { render(c); }

    @Override
    public void onReceive(Context c, Intent in) {
        super.onReceive(c, in);
        String a = in.getAction();
        if (!ACT_NEXT.equals(a) && !ACT_SET.equals(a)) return;
        SharedPreferences p = c.getSharedPreferences(P, Context.MODE_PRIVATE);
        if (ACT_SET.equals(a)) p.edit().putBoolean("oll", !p.getBoolean("oll", false)).putInt("off", 0).apply();
        else p.edit().putInt("off", p.getInt("off", 0) + 1).putLong("offDay", today()).apply();
        render(c);
    }

    static long today() { return (System.currentTimeMillis() + TR) / D; }

    static JSONArray all(Context c) {
        if (cache != null) return cache;
        try (InputStream in = c.getAssets().open("ll.json")) {
            ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            cache = new JSONArray(b.toString("UTF-8"));
        } catch (Exception e) { cache = new JSONArray(); }
        return cache;
    }

    static void render(Context c) {
        SharedPreferences p = c.getSharedPreferences(P, Context.MODE_PRIVATE);
        boolean oll = p.getBoolean("oll", false);
        long day = today();
        int off = p.getLong("offDay", -1) == day ? p.getInt("off", 0) : 0; // "Sonraki" yalnız o gün geçerli
        String set = oll ? "oll" : "pll";
        List<JSONObject> l = new ArrayList<>();
        JSONArray a = all(c);
        for (int i = 0; i < a.length(); i++) { JSONObject o = a.optJSONObject(i); if (o != null && set.equals(o.optString("s"))) l.add(o); }
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_alg);
        v.setTextViewText(R.id.a_set, oll ? "OLL ⇄" : "PLL ⇄");
        if (l.isEmpty()) {
            v.setTextViewText(R.id.a_name, "Algoritmalar yüklenemedi");
            v.setTextViewText(R.id.a_alg, "");
        } else {
            // gün sırası karışık gelsin diye 5 ile adımla (5, 21 ve 57 ile aralarında asal: her algoritma sırayla gelir)
            int idx = (int) (((day + off) * 5) % l.size());
            JSONObject o = l.get(idx);
            String n = o.optString("n");
            v.setTextViewText(R.id.a_head, off == 0 ? "GÜNÜN ALGORİTMASI" : "ALGORİTMA");
            v.setTextViewText(R.id.a_name, (oll ? "" : "PLL · ") + n.replace(" perm", ""));
            v.setTextViewText(R.id.a_alg, o.optString("a"));
            v.setImageViewBitmap(R.id.a_img, draw(o.optString("p"), oll, c.getResources().getDisplayMetrics().density));
        }
        v.setOnClickPendingIntent(R.id.a_next, act(c, ACT_NEXT, 501));
        v.setOnClickPendingIntent(R.id.a_set, act(c, ACT_SET, 502));
        v.setOnClickPendingIntent(R.id.a_body, WidgetNet.open(c, oll ? "/icerikler/algoritmalar/oll" : "/icerikler/algoritmalar/pll", 503));
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, AlgWidget.class), v);
    }

    static PendingIntent act(Context c, String a, int req) {
        Intent in = new Intent(c, AlgWidget.class).setAction(a);
        return PendingIntent.getBroadcast(c, req, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /* ---------- son katman çizimi (icerikler/algoritmalar/ll.js ile aynı yerleşim) ----------
       desen 21 harf: 0-8 üst yüz satır satır, 9-11 ön, 12-14 sağ, 15-17 arka, 18-20 sol şerit */
    static int col(char ch, boolean oll) {
        int y = 0xFFF6C719, gray = 0xFF4B515C;
        if (oll) return ch == 'U' ? y : gray;
        switch (ch) {
            case 'U': return y;
            case 'F': return 0xFF179E4F;
            case 'R': return 0xFFFF7A1A;
            case 'B': return 0xFF2C6FE6;
            case 'L': return 0xFFD12D28;
            case 'D': return 0xFFEEF2F3;
            default: return gray;
        }
    }

    static Bitmap draw(String pat, boolean oll, float density) {
        final float S = 24, G = 2, W = 8, o = W + G, T = o + 3 * (S + G) + W;
        int px = Math.max(64, Math.round(68 * density));
        float k = px / T;
        Bitmap bm = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        if (pat == null || pat.length() < 21) return bm;
        Canvas cv = new Canvas(bm);
        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG);
        line.setStyle(Paint.Style.STROKE); line.setStrokeWidth(0.9f * k); line.setColor(0xFF14171C);
        List<float[]> r = new ArrayList<>(); // x, y, w, h, köşe, harf sırası
        for (int i = 0; i < 9; i++) r.add(new float[] { o + (i % 3) * (S + G), o + (i / 3) * (S + G), S, S, 2, i });
        for (int j = 0; j < 3; j++) {
            float q = o + j * (S + G);
            r.add(new float[] { q, o + 3 * (S + G), S, W, 1, 9 + j });   // ön
            r.add(new float[] { o + 3 * (S + G), q, W, S, 1, 12 + j });  // sağ
            r.add(new float[] { q, 0, S, W, 1, 15 + j });                // arka
            r.add(new float[] { 0, q, W, S, 1, 18 + j });                // sol
        }
        for (float[] a : r) {
            RectF rc = new RectF(a[0] * k, a[1] * k, (a[0] + a[2]) * k, (a[1] + a[3]) * k);
            fill.setColor(col(pat.charAt((int) a[5]), oll));
            cv.drawRoundRect(rc, a[4] * k, a[4] * k, fill);
            cv.drawRoundRect(rc, a[4] * k, a[4] * k, line);
        }
        return bm;
    }
}
