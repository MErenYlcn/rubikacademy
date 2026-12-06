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
    var CITIES = ["İstanbul", "Ankara", "İzmir", "Bursa", "Antalya", "Eskişehir", "Konya", "Kayseri", "Trabzon", "Samsun", "Gaziantep", "Adana", "Mersin", "Denizli",
        "Muğla", "Çanakkale", "Edirne", "Kocaeli", "Sakarya", "Bolu", "Erzurum", "Van", "Diyarbakır", "Malatya", "Sivas", "Kastamonu", "Rize", "Hatay", "Aydın",
        "Manisa", "Balıkesir", "Tekirdağ", "Zonguldak", "Ordu", "Giresun", "Nevşehir", "Afyon", "Isparta", "Uşak", "Kütahya", "Yalova"];
    function season(m) { return m === 11 || m <= 1 ? "Kış" : m <= 4 ? "Bahar" : m <= 7 ? "Yaz" : "Sonbahar"; }
    function compName(sat) {
        var d = new Date(sat + TR), idx = Math.round(sat / (7 * D)), se = season(d.getUTCMonth());
        var styles = ["Open", se + " Open", "Cube Days", "Speedcubing", "Küp Kupası", se + " Kupası", "Challenge", "Cubing Fest"];
        return CITIES[((idx % CITIES.length) + CITIES.length) % CITIES.length] + " " + styles[((idx % 8) + 8) % 8] + " " + d.getUTCFullYear();
    }
    window.HaftaTakvim = { weekend: weekend, info: info, compName: compName, H: H, D: D, TR: TR };
})();
