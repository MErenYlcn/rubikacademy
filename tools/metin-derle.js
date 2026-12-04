/* Sabit metin çevirilerini derler: tools/metin/*.txt → js/metin/<dil>.js
   Kullanım: node tools/metin-derle.js

   Kaynak dosya biçimi (boş satırla ayrılan bloklar, # ile başlayan satır yorum):
     = Türkçe metin (sitede göründüğü gibi; boşluklar sadeleşir)
     en English text
     fr Texte français
     ru Русский текст
     de Deutscher Text
     ar نص عربي
   "{0}", "{1}" … değişken yerleridir: "= {0} gün kaldı" / "en {0} days left".
   Her blokta beş dilin de olması zorunlu; eksik ya da çift kayıt hata verir. */
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "metin"), OUT = path.join(__dirname, "..", "js", "metin");
const LANGS = ["en", "fr", "ru", "de", "ar"];
const norm = s => s.replace(/\s+/g, " ").trim();
const data = {}; LANGS.forEach(l => data[l] = {});
const seen = {}; let errors = 0, count = 0;
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".txt")).sort()) {
    const lines = fs.readFileSync(path.join(DIR, f), "utf8").split("\n");
    let cur = null;
    const flush = () => {
        if (!cur) return;
        const miss = LANGS.filter(l => cur.t[l] == null);
        if (miss.length) { console.error(`${f}:${cur.line} eksik dil (${miss.join(",")}): ${cur.k}`); errors++; }
        else if (seen[cur.k]) { console.error(`${f}:${cur.line} çift kayıt (önceki ${seen[cur.k]}): ${cur.k}`); errors++; }
        else { seen[cur.k] = `${f}:${cur.line}`; LANGS.forEach(l => data[l][cur.k] = cur.t[l]); count++; }
        cur = null;
    };
    lines.forEach((ln, i) => {
        if (/^\s*#/.test(ln)) return;
        if (!ln.trim()) { flush(); return; }
        if (ln.startsWith("= ")) { flush(); cur = { k: norm(ln.slice(2)), t: {}, line: i + 1 }; return; }
        const m = /^(en|fr|ru|de|ar)(?: (.*))?$/.exec(ln);
        if (!m || !cur) { console.error(`${f}:${i + 1} anlaşılmayan satır: ${ln}`); errors++; return; }
        cur.t[m[1]] = (m[2] || "").trim();
    });
    flush();
}
if (errors) { console.error(errors + " hata"); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
for (const l of LANGS) {
    const body = "/* Otomatik üretildi: tools/metin/*.txt → node tools/metin-derle.js (elle düzenleme) */\n" +
        "SITE_I18N.text = SITE_I18N.text || {};\nSITE_I18N.text." + l + " = " + JSON.stringify(data[l], null, 0).replace(/","/g, '",\n"') + ";\n";
    fs.writeFileSync(path.join(OUT, l + ".js"), body);
}
console.log(count + " metin, " + LANGS.length + " dil yazıldı");
