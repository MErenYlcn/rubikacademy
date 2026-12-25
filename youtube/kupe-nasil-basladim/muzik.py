"""Özgün müzik + ses efektleri (tamamen kodla sentezlenir, telif yok). Kullanım: muzik.py olaylar.json cikti.wav"""
import json, sys, wave
import numpy as np
SR = 48000; d = json.load(open(sys.argv[1])); N = int(SR * (d["sure"] + .05)); V = .6; O = 2.4
rng = np.random.default_rng(3); kuru = np.zeros((N, 2)); yas = np.zeros((N, 2)); fx = np.zeros((N, 2))
f = lambda m: 440 * 2 ** ((m - 69) / 12)
def koy(buf, t, x, v=1., pan=0.):
    i = int(t * SR)
    if i < 0 or i >= N: return
    x = x[: N - i]; buf[i:i + len(x), 0] += x * v * np.cos((pan + 1) * np.pi / 4); buf[i:i + len(x), 1] += x * v * np.sin((pan + 1) * np.pi / 4)
tt = lambda s: np.arange(int(s * SR)) / SR
def marimba(m, s=1.1):
    t = tt(s); w = 2 * np.pi * f(m); return (np.sin(w * t) * np.exp(-t * 5) + .35 * np.sin(3.93 * w * t) * np.exp(-t * 16) + .1 * np.sin(9.2 * w * t) * np.exp(-t * 40)) * np.minimum(1, t * 600)
def piyano(m, s=2.6):
    t = tt(s); w = 2 * np.pi * f(m); return np.sin(w * t + 1.1 * np.exp(-t * 4) * np.sin(w * t)) * np.exp(-t * 1.7) * np.minimum(1, t * 250) * np.minimum(1, (s - t) * 8)
def ped(m, s):
    t = tt(s); w = 2 * np.pi * f(m); x = sum(np.sin(w * k * t * c) / k ** 1.7 for k in (1, 2, 3, 4) for c in (.997, 1.003)); return x * np.minimum(1, t / .5) * np.minimum(1, (s - t) / .5)
def bas(m, s):
    t = tt(s); w = 2 * np.pi * f(m); return np.tanh(1.5 * np.sin(w * t) + .4 * np.sin(2 * w * t)) * np.minimum(1, t * 200) * np.exp(-t * 1.6) * np.minimum(1, (s - t) * 30)
def gurultu(s): return rng.standard_normal(int(s * SR))
def yuksek(x): return np.diff(x, prepend=0)
def alcak(x, n): return np.convolve(x, np.ones(n) / n, "same")
t = tt(.3); KICK = np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 26)))) * np.exp(-t * 11)
t = tt(.2); ALKIS = yuksek(gurultu(.2)) * np.exp(-t * 24) * .5 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 32) * .4
t = tt(.06); HAT = yuksek(yuksek(gurultu(.06))) * np.exp(-t * 75) * .22
AK = {"C": (48, [60, 64, 67, 72]), "G": (43, [59, 62, 67, 71]), "Am": (45, [60, 64, 69, 72]), "F": (41, [60, 65, 69, 72]), "Dm": (38, [62, 65, 69, 74]), "Em": (40, [59, 64, 67, 71]), "E": (40, [59, 64, 68, 71])}
# ölçü başına (akor, enerji 0..4) — sahnelerle aynı sırada, toplam 59 ölçü
P = [("C", 3), ("G", 3), ("Am", 0), ("F", 0), ("Am", 1), ("F", 2), ("C", 2), ("G", 2), ("Am", 2), ("F", 2), ("C", 4), ("F", 4), ("G", 4),  # açılış, pandemi, okul, ilk küp
     ("F", 2), ("G", 2), ("Am", 3), ("C", 4), ("G", 4), ("Am", 3), ("F", 3), ("C", 3), ("G", 3), ("C", 1), ("Am", 1), ("F", 2), ("G", 2),  # video, twisty, raf
     ("Am", 3), ("F", 3), ("G", 3), ("F", 1), ("C", 1), ("G", 3), ("C", 3), ("F", 3), ("F", 2), ("G", 2), ("Am", 0), ("E", 0),  # lise, hoca, f2l
     ("Am", 1), ("F", 1), ("Dm", 0), ("E", 0), ("C", 3), ("F", 3), ("Dm", 1), ("G", -1), ("C", 4), ("Am", -1), ("G", -1),  # kaçtı, karar, bildirim
     ("C", 4), ("F", 4), ("Am", 4), ("G", 4), ("C", 3), ("G", 3), ("Am", 3), ("F", 2), ("C", 9)]
if d.get("akor"): P = [tuple(a) for a in d["akor"]]  # Shorts: akorlar JSON'dan gelir
EZGI = [[0, 2, 3, None, 2, 1, 2, None], [1, 2, 3, 2, None, 1, 0, None], [3, None, 2, 3, 1, None, 2, 1], [2, 3, None, 2, 1, 0, None, 1]]
for b, (ad, e) in enumerate(P):
    T = b * O; kok, nt = AK[ad]
    if T >= d["sure"]: break
    if e == -1: # son hamle: gerilim
        for k in range(8): koy(kuru, T + k * V / 2, KICK, .22 + (P[b - 1][1] == -1) * .2 + k * .02) if k % 2 == 0 or P[b - 1][1] == -1 else None
        koy(yas, T, ped(nt[0] - 12, O + .3), .05); koy(yas, T, ped(nt[2], O), .04); continue
    if e == 9:
        for i, m in enumerate([48] + nt + [76]): koy(yas, T + i * .06, piyano(m, 2.3), .2)
        continue
    for m in nt[:3]: koy(yas, T, ped(m, O + .4), .022 + .006 * e)
    if e == 0:
        for i, m in enumerate(nt[:3][::-1]): koy(yas, T + i * V, piyano(m), .17)
        koy(yas, T, piyano(kok), .2); continue
    for k in range(2): 
        for m in nt[:3]: koy(yas, T + k * 2 * V, piyano(m), .075)
    for k, i in enumerate(EZGI[b % 4]):
        if i is not None: koy(yas, T + k * V / 2, marimba(nt[i] + 12), .19 if e > 1 else .15, .3 * (-1) ** k)
    if e >= 3:
        for k in range(16): koy(yas, T + k * V / 4, marimba(nt[(k * 3) % 4] + (24 if k % 4 == 2 else 12), .4), .055, .6 * (-1) ** k)
    for k in ([0, 1.5, 2, 3.5] if e >= 2 else [0, 2]): koy(kuru, T + k * V, bas(kok, .5 if e >= 2 else 1.1), .27)
    if e >= 2:
        for k in range(4): koy(kuru, T + k * V, KICK, .5) if (e >= 3 or k % 2 == 0) else None
        for k in range(8): koy(kuru, T + k * V / 2, HAT, .5 if k % 2 else .25, .2)
    if e >= 3:
        for k in (1, 3): koy(kuru, T + k * V, ALKIS, .33)
# --- efektler ---
def tik(v):
    s = .05; t = tt(s); return (yuksek(gurultu(s)) * np.exp(-t * 170) * .5 + np.sin(2 * np.pi * v * t) * np.exp(-t * 130) * .7)
for t0, tip in d["olay"]:
    if tip in ("tik", "tik2"): koy(fx, t0, tik(rng.uniform(1100, 1700)), .34 if tip == "tik" else .15, rng.uniform(-.2, .3)); koy(fx, t0 + .07, tik(800), .16 if tip == "tik" else .07)
    elif tip == "vus": s = .75; t = tt(s); koy(fx, t0, alcak(gurultu(s), 14) * np.sin(np.pi * t / s) ** 2, .34)
    elif tip == "tok": t = tt(.25); koy(fx, t0, np.sin(2 * np.pi * (95 * t + 4 * (1 - np.exp(-t * 40)))) * np.exp(-t * 18), .6); koy(fx, t0, tik(600), .5)
    elif tip == "hop": t = tt(.16); koy(fx, t0, np.sin(2 * np.pi * (380 * t + 1500 * t * t)) * np.sin(np.pi * t / .16), .15)
    elif tip == "kagit": t = tt(.28); koy(fx, t0, yuksek(gurultu(.28)) * np.sin(np.pi * t / .28) ** 2 * (1 + .6 * np.sin(2 * np.pi * 31 * t)), .13, .6)
    elif tip == "adim": koy(fx, t0, alcak(gurultu(.07), 6) * np.exp(-tt(.07) * 60), .5)
    elif tip == "bildirim":
        for i, m in enumerate((88, 93)): koy(yas, t0 + i * .13, marimba(m, 1.2), .3)
        t = tt(.35); koy(fx, t0, np.sin(2 * np.pi * 62 * t) * (np.sin(2 * np.pi * 9 * t) > 0) * .5, .3)
    elif tip == "zil":
        for i, m in enumerate((91, 86)): t = tt(1.0); koy(yas, t0 + i * .22, (np.sin(2 * np.pi * f(m) * t) + .4 * np.sin(2 * np.pi * 2.76 * f(m) * t)) * np.exp(-t * 5), .14)
    elif tip == "kasa":
        koy(fx, t0, tik(900), .5); t = tt(1.0)
        for i, h in enumerate((2093, 2637, 3136)): koy(yas, t0 + .09 + i * .035, np.sin(2 * np.pi * h * t) * np.exp(-t * 6), .1)
    elif tip == "damga": t = tt(.3); koy(fx, t0, np.sin(2 * np.pi * (70 * t + 5 * (1 - np.exp(-t * 35)))) * np.exp(-t * 14), .75); koy(fx, t0, alcak(gurultu(.09), 5) * np.exp(-tt(.09) * 45), .7)
    elif tip == "ding":
        for i, m in enumerate((84, 88, 91)): koy(yas, t0 + i * .07, marimba(m, 1.4), .2)
    elif tip == "pat":
        koy(fx, t0, KICK, .8); t = tt(1.6); koy(fx, t0, yuksek(gurultu(1.6)) * np.exp(-t * 3.2), .2)
        for i, m in enumerate((72, 76, 79, 84, 88, 91)): koy(yas, t0 + i * .05, marimba(m, 1.6), .2)
        s = 2.0; t = tt(s); koy(fx, t0 - s, yuksek(gurultu(s)) * (t / s) ** 3, .1)
# yankı
n = int(1.6 * SR); ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 4.2)[:, None]; ir[:400] *= .2; L = 1 << int(np.ceil(np.log2(N + n)))
SES = d.get("ses"); fx *= .6 if SES else 1; mix = kuru + yas + fx
for c in (0, 1):
    w = np.fft.irfft(np.fft.rfft(yas[:, c] + .25 * fx[:, c], L) * np.fft.rfft(alcak(ir[:, c], 5), L), L)[:N]; mix[:, c] += .055 * w
son = int(1.0 * SR); mix[-son:] *= np.linspace(1, 0, son)[:, None]
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.9) * .95) * .65
if SES: # anlatıcı: temizle, sıkıştır, konuşurken müziği kıs
    import os, subprocess
    an = np.zeros(N); kis = np.zeros(N)
    for t0, ad in SES:
        x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(sys.argv[3], ad), "-af", "highpass=f=85,equalizer=f=250:t=q:w=1:g=-2,equalizer=f=3300:t=q:w=1:g=3,acompressor=threshold=-22dB:ratio=3:attack=5:release=90", "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout, dtype="<f4").astype(float)
        x = x * (.17 / np.sqrt(np.mean(x[np.abs(x) > .02] ** 2))); i = int(t0 * SR); x = x[: N - i]; an[i:i + len(x)] += x; kis[max(0, i - int(.12 * SR)): i + len(x) + int(.1 * SR)] = 1
    kis = np.clip(np.interp(np.arange(N), np.arange(0, N, 480), np.convolve(kis[::480], np.ones(18) / 18, "same")), 0, 1)
    mix = mix * (.62 - .42 * kis)[:, None] + np.tanh(an * 1.15)[:, None] * .87
    mix *= 1.18
with wave.open(sys.argv[2], "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())
