/* data/olist.js içindeki sıkıştırılmış siparişleri olay listesine açar. */
self.olistLog = function () {
  const s = atob(self.OLIST), base = Date.UTC(2017, 0, 1), cases = []; let events = 0;
  const at = i => s.charCodeAt(i) | s.charCodeAt(i + 1) << 8 | s.charCodeAt(i + 2) << 16;
  for (let o = 0, n = 1; o < s.length; o += 12, n++) {
    const last = at(o + 9), late = last >> 23, v = [at(o), at(o + 3), at(o + 6), last & 0x7fffff];
    const a = ["Sipariş verildi", "Ödeme onaylandı", "Kargoya verildi", late ? "Geç teslim edildi" : "Zamanında teslim edildi"], ev = [];
    for (let i = 0; i < 4; i++) if (v[i]) ev.push({ a: a[i], t: base + (v[i] - 1) * 6e4, i });
    ev.sort((x, y) => x.t - y.t || x.i - y.i); events += ev.length; cases.push({ id: n, ev });
  }
  return { cases, skipped: 0, events };
};
/* data/iade.js: [adım adları, [işlem başına adım, dakika, adım, dakika ...]] */
self.iadeLog = function () {
  const [names, list] = self.IADE, base = Date.UTC(2026, 0, 1); let events = 0;
  const cases = list.map((c, n) => { const ev = []; for (let i = 0; i < c.length; i += 2) ev.push({ a: names[c[i]], t: base + c[i + 1] * 6e4, i }); events += ev.length; return { id: n + 1, ev }; });
  return { cases, skipped: 0, events };
};
