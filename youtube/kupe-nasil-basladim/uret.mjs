// "Küpe Nasıl Başladım" animasyonunu üretir: 1920x1080, 60 fps MP4 + küçük resim + altyazı (SRT).
// Kullanım (repo kökünden): node youtube/kupe-nasil-basladim/uret.mjs [çıktı klasörü]
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, renameSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cpus } from "node:os";
const { chromium } = createRequire(import.meta.url)("playwright");
const DIR = dirname(fileURLToPath(import.meta.url)), OUT = resolve(process.argv[2] || join(DIR, "cikti")), FPS = 60, AD = join(OUT, "kupe-nasil-basladim");
mkdirSync(OUT, { recursive: true });
const ff = (a) => execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...a], { stdio: "inherit" });
const br = await chromium.launch({ args: ["--allow-file-access-from-files"] });
const ac = async () => { const p = await br.newPage({ viewport: { width: 1920, height: 1080 } }); p.on("pageerror", (e) => { throw e; }); await p.goto("file://" + join(DIR, "sahne.html")); await p.evaluate(() => window.hazir); return p; };
const p0 = await ac(), { sure, olay, alt } = await p0.evaluate(() => ({ sure: DURATION, olay: OLAY, alt: ALT }));
const js = join(OUT, "olay.json"), wav = join(OUT, "ses.wav"); writeFileSync(js, JSON.stringify({ sure, olay }));
execFileSync("python3", [join(DIR, "muzik.py"), js, wav], { stdio: "inherit" });
const z = (t) => new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace(".", ",");
writeFileSync(AD + ".srt", alt.map(([a, b, m], i) => `${i + 1}\n${z(a)} --> ${z(b)}\n${m.replaceAll("*", "")}\n`).join("\n"));
// küçük resim
await p0.evaluate(() => window.kapak()); await p0.screenshot({ path: join(OUT, "kapak-ham.png") });
ff(["-i", join(OUT, "kapak-ham.png"), "-vf", "scale=1280:720:flags=lanczos", "-q:v", "2", "-update", "1", AD + "-kapak.jpg"]);
const sesle = (girdi, cikti) => ff([...girdi, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-t", String(sure), "-movflags", "+faststart", cikti]);
if (process.env.SES === "1") { // görüntü aynı kalsın, yalnız ses + kapak + altyazı yenilensin
  await br.close(); renameSync(AD + ".mp4", join(OUT, "eski.mp4")); sesle(["-i", join(OUT, "eski.mp4")], AD + ".mp4");
  for (const f of [js, wav, join(OUT, "eski.mp4"), join(OUT, "kapak-ham.png")]) rmSync(f);
  console.log("ses yenilendi:", AD + ".mp4"); process.exit(0);
}
// kareler: parçalar paralel çizilir, sonra birleştirilir
const n = Math.round(sure * FPS), K = Math.max(1, cpus().length), sn = Math.ceil(n / K), par = [];
await Promise.all([...Array(K).keys()].map(async (k) => {
  const p = await ac(), f = join(OUT, `p${k}.mp4`); par.push(f);
  const e = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-threads", "1", f], { stdio: ["pipe", "inherit", "inherit"] });
  const bitti = new Promise((r, x) => e.on("close", (c) => (c ? x(new Error("ffmpeg " + c)) : r())));
  for (let i = k * sn; i < Math.min(n, (k + 1) * sn); i++) {
    const b = await p.evaluate((t) => { render(t); return cv.toDataURL("image/jpeg", .96).slice(23); }, i / FPS);
    if (!e.stdin.write(Buffer.from(b, "base64"))) await new Promise((r) => e.stdin.once("drain", r));
    if (k === 0 && i % 200 === 0) console.log(`%${Math.round((i / sn) * 100)}`);
  }
  e.stdin.end(); await bitti;
}));
await br.close(); par.sort(); writeFileSync(join(OUT, "p.txt"), par.map((f) => `file '${f}'`).join("\n"));
sesle(["-f", "concat", "-safe", "0", "-i", join(OUT, "p.txt")], AD + ".mp4");
for (const f of [...par, js, wav, join(OUT, "p.txt"), join(OUT, "kapak-ham.png")]) rmSync(f);
console.log("hazır:", AD + ".mp4");
