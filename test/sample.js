/* Kurgusal bir şirketin satın alma süreci. Veri YAPAYDIR; sabit tohumla her seferinde aynı üretilir. */
(function (root) {
  function sample() {
    let s = 20260105;
    const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const norm = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    const days = (med, sp) => med * Math.exp(norm() * sp);
    const rows = [["dosya_no", "aktivite", "tarih"]];
    for (let i = 1; i <= 480; i++) {
      let t = Date.UTC(2026, 0, 5) + rnd() * 170 * 864e5 + 8 * 36e5;
      const id = "SA-" + String(i).padStart(4, "0");
      const add = (a, d) => { t += d * 864e5; rows.push([id, a, new Date(t).toISOString().slice(0, 19).replace("T", " ")]); };
      add("Talep açıldı", 0);
      add("Yönetici onayı", days(1.3, .6));
      if (rnd() < .06) { add("Talep reddedildi", days(.2, .5)); continue; }
      while (rnd() < .17) { add("Talep düzeltildi", days(1.1, .5)); add("Yönetici onayı", days(1.5, .5)); }
      add("Sipariş açıldı", days(.7, .5));
      add("Mal teslim alındı", days(4.2, .4));
      add("Fatura geldi", days(1.4, .6));
      add("Fatura kontrolü", days(.8, .5));
      if (rnd() < .24) { add("Uyuşmazlık incelemesi", days(1, .5)); add("Fatura kontrolü", days(4.8, .5)); }
      add("Ödeme onayı", days(6.1, .55));
      add("Ödeme yapıldı", days(.9, .5));
    }
    return rows;
  }
  if (typeof module !== "undefined") module.exports = sample; else root.sampleLog = sample;
})(typeof self !== "undefined" ? self : this);
