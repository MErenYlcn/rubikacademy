package fun.rubikacademy.app;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/** Süre widget'ı için internetsiz 3x3 karıştırma üreticisi. */
final class Scrambles {
    private Scrambles() {}
    static final Random RND = new SecureRandom();
    static final String[] FACES = { "U", "R", "F", "D", "L", "B" }, SFX = { "", "'", "2" };

    /** 20 hamle: aynı yüz art arda gelmez; aynı eksende üç hamle (ör. R L R) olmaz. */
    static String cube3() {
        List<String> out = new ArrayList<>();
        int last = -1, prev = -1;
        while (out.size() < 20) {
            int f = RND.nextInt(6), ax = f % 3;
            if (f == last) continue;
            if (last >= 0 && prev >= 0 && last % 3 == ax && prev % 3 == ax) continue;
            out.add(FACES[f] + SFX[RND.nextInt(3)]);
            prev = last; last = f;
        }
        return android.text.TextUtils.join(" ", out);
    }
}
