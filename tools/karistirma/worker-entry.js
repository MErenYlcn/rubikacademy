/* Karıştırma worker'ı (esbuild ile js/vendor/cubing-scramble/ altına paketlenir: tools/karistirma/README.md).
   cubing.js'in WCA karıştırıcıları (TNoodle'ın JavaScript karşılığı) — her kategori rastgele durum (random-state),
   5x5/6x6/7x7/Megaminx WCA kuralı gereği rastgele hamle.
   Tohum verilirse sonuç tohumdan belirlenir: aynı tohumu alan her cihaz aynı karıştırmayı üretir (oda, haftalık).
   Tohum yoksa gerçek rastgelelik (crypto) kullanılır. */
import { wasmDeriveScrambleForEvent } from "cubing-chunks/twips-J732JDZJ.js";
import { setIsInsideWorker } from "cubing-chunks/chunk-CAQY24I5.js";

setIsInsideWorker(true);

// twips ile tohumdan türetilen kategoriler (WCA kimlikleri); 4x4 ve FTO cubing.js'in JS çözücüleriyle
const TWIPS = { "222": 1, "333": 1, "333oh": 1, "333bf": 1, "555": 1, "666": 1, "777": 1, pyram: 1, skewb: 1, minx: 1, clock: 1, sq1: 1 };

/* --- tohumlu rastgelelik: JS çözücüler crypto.getRandomValues / Math.random kullanır, ikisi de buraya bağlanır --- */
const realGRV = crypto.getRandomValues.bind(crypto);
let rng = null; // null: gerçek rastgelelik
function sfc32(a, b, c, d) {
    return function () {
        a |= 0; b |= 0; c |= 0; d |= 0;
        const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0;
        return t >>> 0;
    };
}
crypto.getRandomValues = function (arr) {
    if (!rng) return realGRV(arr);
    const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    for (let i = 0; i < b.length; i++) b[i] = rng() & 255;
    return arr;
};
Math.random = function () { if (!rng) { const u = new Uint32Array(1); realGRV(u); return u[0] / 4294967296; } return rng() / 4294967296; };

async function sha256(str) {
    return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)));
}
function hex(bytes) { return Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join(""); }

let solver4 = null, solverFto = null;
async function gen(ev, seed) {
    if (seed == null) { const r = new Uint8Array(16); realGRV(r); seed = "r:" + hex(r); }
    const h = await sha256("ra-scr:" + ev + ":" + seed);
    if (TWIPS[ev]) {
        // twips tohum biçimi: 0x67, kalan seviye (8 - tuz sayısı), 30 bayt; sondan ikinci tuz kategori olmalı
        const alg = await wasmDeriveScrambleForEvent("6705" + hex(h).slice(0, 60), ["ra", ev, "s"], ev);
        return alg.toString();
    }
    const w = new DataView(h.buffer);
    rng = sfc32(w.getUint32(0), w.getUint32(4), w.getUint32(8), w.getUint32(12));
    for (let i = 0; i < 12; i++) rng();
    try {
        if (ev === "444") {
            solver4 = solver4 || await import("cubing-chunks/search-dynamic-solve-4x4x4-OLWUV6G6.js");
            return (await solver4.random444Scramble()).toString();
        }
        if (ev === "fto") {
            solverFto = solverFto || await import("cubing-chunks/search-dynamic-solve-fto-WLOW7LAM.js");
            return String(await solverFto.getRandomFTOScramble());
        }
        throw new Error("desteklenmeyen kategori: " + ev);
    } finally { rng = null; }
}

// İstekler sırayla işlenir: tohumlu rastgelelik paylaşılan bir durum, iç içe geçmemeli
let chain = Promise.resolve();
self.onmessage = (e) => {
    const { id, ev, seed } = e.data || {};
    chain = chain.then(() => gen(ev, seed)).then(
        (scr) => self.postMessage({ id, ok: true, scr }),
        (err) => self.postMessage({ id, ok: false, msg: String((err && err.message) || err) })
    );
};
self.postMessage({ ready: true });
