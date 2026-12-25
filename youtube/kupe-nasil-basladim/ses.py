"""Anlatıcı sesi: metin.json satırlarını Piper Türkçe modeliyle seslendirir. Kullanım: ses.py MODEL_KLASORU CIKTI [hız]
Model (CC0 ses): github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models → vits-piper-tr_TR-*-medium"""
import json, sys, glob, os
import numpy as np, soundfile as sf
from piper import PiperVoice, SynthesisConfig
mdl, out = sys.argv[1:3]; hiz = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0; os.makedirs(out, exist_ok=True)
tts = PiperVoice.load(glob.glob(mdl + "/*.onnx")[0]); ayar = SynthesisConfig(length_scale=1 / hiz, noise_scale=.55, noise_w_scale=.65); SR = tts.config.sample_rate
sure = []
for i, b in enumerate(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "metin.json")))):
    s = []
    for j, l in enumerate(b["satir"]):
        x = np.concatenate([np.r_[c.audio_float_array, np.zeros(int(.12 * SR), np.float32)] for c in tts.synthesize(l[4], ayar)]); k = np.where(np.abs(x) > .012)[0]
        x = x[max(0, k[0] - 400): k[-1] + 1400]; sf.write(f"{out}/{i}_{j}.wav", x, SR); s.append(round(len(x) / SR, 3))
    sure.append(s); print(i + 1, round(sum(s), 1), s)
json.dump(sure, open(out + "/sure.json", "w"))
