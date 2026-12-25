# YouTube animasyonu: Küpe Nasıl Başladım

86 sn · 1920×1080 · 60 fps. Video repoda değil; bu klasör onu üreten kod.

```bash
node youtube/kupe-nasil-basladim/uret.mjs ~/video        # MP4 + kapak (1280×720) + altyazı (SRT)
SES=1 node youtube/kupe-nasil-basladim/uret.mjs ~/video  # görüntüyü yeniden çizmeden ses/kapak/SRT
```

Tarayıcıda izlemek için `sahne.html#oynat` (yerel sunucudan, repo kökü sunulmalı).

| Dosya | İş |
|---|---|
| `hikaye.js` | Sahneler, süreler ve **anlatım yazıları** (`ALT` listesi; `*vurgu*`), kapak |
| `cocuk.js` | Karakter: saç, ten, kapüşon rengi, yüz ifadeleri |
| `kup.js` | Gerçek hamlelerle dönen 3×3 küp |
| `muzik.py` | Özgün müzik ve efektler (kodla sentezlenir, telif yok) |
