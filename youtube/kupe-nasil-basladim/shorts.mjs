// 5 parça YouTube Short üretir: 1080x1920, 60 fps, Türkçe anlatıcı. Kullanım: node shorts.mjs SES_MODELI_KLASORU CIKTI
// (pip install piper-tts soundfile; model için ses.py başlığına bak). ONIZLE=1: yalnız sesler + zaman çizelgesi
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cpus } from "node:os";
const { chromium } = createRequire(import.meta.url)("playwright");
const DIR = dirname(fileURLToPath(import.meta.url)), MODEL = resolve(process.argv[2]), OUT = resolve(process.argv[3] || join(DIR, "cikti")), TMP = join(OUT, "gecici"), FPS = 60;
mkdirSync(TMP, { recursive: true });
execFileSync("python3", ["-W", "ignore", join(DIR, "ses.py"), MODEL, TMP], { stdio: "inherit" });
writeFileSync(join(DIR, "metin.js"), "const METIN = " + readFileSync(join(DIR, "metin.json"), "utf8") + ";"); writeFileSync(join(DIR, "sure.js"), "const SES = " + readFileSync(join(TMP, "sure.json"), "utf8") + ";");
const br = await chromium.launch({ args: ["--allow-file-access-from-files"] });
const ac = async () => { const p = await br.newPage({ viewport: { width: 1080, height: 1920 } }); p.on("pageerror", (e) => { throw e; }); await p.goto("file://" + join(DIR, "dikey.html")); await p.evaluate(() => window.hazir); return p; };
const S = await (await ac()).evaluate(() => SHORTS), run = (c, a) => new Promise((r, x) => spawn(c, a, { stdio: "inherit" }).on("close", (k) => (k ? x(new Error(c + " " + k)) : r())));
const z = (t) => new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace(".", ","), ad = (k) => join(OUT, `kupe-nasil-basladim-${k + 1}`);
await Promise.all(S.map(async (s, k) => { const j = join(TMP, `d${k}.json`); writeFileSync(j, JSON.stringify(s)); writeFileSync(ad(k) + ".srt", s.alt.map(([a, b, m], i) => `${i + 1}\n${z(a)} --> ${z(b)}\n${m.replaceAll("*", "")}\n`).join("\n")); await run("python3", [join(DIR, "muzik.py"), j, join(TMP, `s${k}.wav`), TMP]); }));
if (process.env.ONIZLE) { await br.close(); process.exit(0); }
const is = S.flatMap((s, k) => { const n = Math.round(s.sure * FPS), y = Math.ceil(n / 2); return [[k, 0, y], [k, y, n]]; }); let kalan = [...is];
await Promise.all(Array.from({ length: Math.min(cpus().length, is.length) }, async () => {
  const p = await ac(); for (let q; (q = kalan.shift());) {
    const [k, a, b] = q, e = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-threads", "1", join(TMP, `v${k}_${a ? 1 : 0}.mp4`)], { stdio: ["pipe", "inherit", "inherit"] }), bitti = new Promise((r, x) => e.on("close", (c) => (c ? x(new Error("ffmpeg " + c)) : r())));
    for (let i = a; i < b; i++) { const v = await p.evaluate(([k, t]) => { renderShort(k, t); return cv.toDataURL("image/jpeg", .95).slice(23); }, [k, i / FPS]); if (!e.stdin.write(Buffer.from(v, "base64"))) await new Promise((r) => e.stdin.once("drain", r)); }
    e.stdin.end(); await bitti; console.log("parça", k + 1, a ? "2/2" : "1/2");
  }
}));
await br.close();
for (const [k, s] of S.entries()) { const l = join(TMP, `l${k}.txt`); writeFileSync(l, [0, 1].map((i) => `file '${join(TMP, `v${k}_${i}.mp4`)}'`).join("\n")); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", l, "-i", join(TMP, `s${k}.wav`), "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-t", String(s.sure), "-movflags", "+faststart", ad(k) + ".mp4"]); console.log(ad(k) + ".mp4", s.sure.toFixed(1)); }
rmSync(TMP, { recursive: true });
