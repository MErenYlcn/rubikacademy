/* Hafta sonu yarışması takvimi (Türkiye saati, UTC+3, yaz saati yok): Cumartesi 09:00 → Pazar 21:00.
   haftalik.js ve Yarışmalar merkezi (yarismalar.html) ortak kullanır. */
(function () {
    var H = 3600000, D = 86400000, TR = 3 * H;
    function weekend(ms) {
        var d = new Date(ms + TR), dow = d.getUTCDay();
        var mid = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - TR; // bugün 00:00 TSİ
        var sat = dow === 6 ? mid : dow === 0 ? mid - D : mid + (6 - dow) * D;
        if (ms >= sat + D + 21 * H) sat += 7 * D; // pazar 21:00'den sonra: gelecek hafta
        return info(sat);
    }
    function info(sat) {
        var d = new Date(sat + TR), y = d.getUTCFullYear();
        var id = y + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
        return { sat: sat, id: id, start: sat + 9 * H, end: sat + D + 21 * H, name: compName(sat), year: y, month: d.getUTCMonth(), day: d.getUTCDate() };
    }
    /* Ad: ayın kaçıncı hafta sonu olduğuna göre (Cumartesi tarihi). Ayın son hafta sonu "Finali".
       Örnek: Aralık Open 2026 → Aralık Kupası 2026 → Aralık Challenge 2026 → Aralık Hız Kupası 2026 → Aralık Finali 2026 */
    var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
    var KIND = ["Open", "Kupası", "Challenge", "Hız Kupası"];
    function compName(sat) {
        var d = new Date(sat + TR), m = d.getUTCMonth(), y = d.getUTCFullYear(), day = d.getUTCDate();
        var last = new Date(sat + 7 * D + TR).getUTCMonth() !== m;
        return AY[m] + " " + (last ? "Finali" : KIND[Math.min(3, Math.floor((day - 1) / 7))]) + " " + y;
    }
    window.HaftaTakvim = { weekend: weekend, info: info, compName: compName, H: H, D: D, TR: TR };
})();
