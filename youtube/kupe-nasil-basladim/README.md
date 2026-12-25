# YouTube animasyonu: Küpe Nasıl Başladım (1. bölüm)

2 dk 22 sn · 1920×1080 · 60 fps. Video repoda değil; bu klasör onu üreten kod.

```bash
node youtube/kupe-nasil-basladim/uret.mjs ~/video        # MP4 + kapak (1280×720) + altyazı (SRT)
SES=1 node youtube/kupe-nasil-basladim/uret.mjs ~/video  # görüntüyü yeniden çizmeden ses/kapak/SRT
```

Tarayıcıda izlemek için `sahne.html#oynat` (`#oynat=60`: 60. saniyeden) (yerel sunucudan, repo kökü sunulmalı).

| Dosya | İş |
|---|---|
| `hikaye.js` | Sahneler, süreler ve **anlatım yazıları** (`ALT` listesi; `*vurgu*`), kapak |
| `mekan.js` | Oda, sokak, bilgisayar, telefon, ışık ve kamera; Twisty Timer ekranı |
| `cocuk.js` | Karakter: saç, ten, kapüşon rengi, yüz ifadeleri |
| `kup.js` | Gerçek hamlelerle dönen 3×3, 2×2, Pyraminx ve OLL/PLL şemaları |
| `muzik.py` | Özgün müzik ve efektler (kodla sentezlenir, telif yok) |

## Shorts (5 parça, ~30 sn, 1080×1920, anlatıcılı)

```bash
pip install piper-tts soundfile   # Türkçe ses: vits-piper-tr_TR-fettah-medium (CC0), indirme adresi ses.py başında
node youtube/kupe-nasil-basladim/shorts.mjs MODEL_KLASORU ~/shorts
```

| Dosya | İş |
|---|---|
| `metin.json` | Bölümler: `[sahne, başlangıç, bitiş, ekrandaki yazı, okunuş]`. Metni değiştirince süreler kendiliğinden uyar |
| `ses.py` | Satırları seslendirir |
| `dikey.html`, `dikey.js` | Aynı sahnelerin dikey yerleşimi, kelime kelime altyazı, zaman çizelgesi |
| `shorts.mjs` | Ses + müzik + görüntüyü birleştirir |
