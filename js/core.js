/* Süreç madenciliğinin hesap kısmı. Ekrandan bağımsızdır, test edilebilir. */
(function (root) {
  "use strict";
  const START = "\u0001start", END = "\u0001end", SEP = "\u0002";

  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");
    const first = text.split(/\r?\n/, 1)[0];
    const delim = [";", "\t", ","].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    if (!text.includes('"')) return text.split(/\r?\n/).filter(l => l.split(delim).some(x => x.trim() !== "")).map(l => l.split(delim)); // hızlı yol
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && cell === "") q = true;
      else if (c === delim) { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== ""));
  }

  /* Milisaniye döner, okunamazsa NaN. Belirsiz tarihlerde gün önce gelir: 03.04.2026 = 3 Nisan. */
  function parseTime(v) {
    const s = String(v == null ? "" : v).trim();
    let m;
    if (/^\d{5}(\.\d+)?$/.test(s)) return Math.round((+s - 25569) * 86400) * 1000; // Excel seri numarası
    const make = (y, mo, d, h, mi, se) => {
      const t = Date.UTC(y, mo - 1, d, h || 0, mi || 0, se || 0), x = new Date(t);
      return x.getUTCMonth() === mo - 1 && x.getUTCDate() === +d && (h || 0) < 24 && (mi || 0) < 60 ? t : NaN;
    };
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/))) {
      let t = make(+m[1], +m[2], +m[3], +m[4], +m[5], +m[6]);
      if (m[7] && m[7] !== "Z") { const z = m[7].replace(":", ""); t -= (z[0] === "-" ? -1 : 1) * (+z.slice(1, 3) * 60 + +z.slice(3)) * 60000; }
      return t;
    }
    if ((m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/))) {
      let d = +m[1], mo = +m[2]; if (mo > 12 && d <= 12) [d, mo] = [mo, d];
      return make(+m[3], mo, d, +m[4], +m[5], +m[6]);
    }
    return NaN;
  }

  /* Sütunları adına ve asıl olarak içindeki veriye bakarak tahmin eder. */
  function guessColumns(header, rows) {
    const names = header.map(h => String(h).toLocaleLowerCase("tr").replace(/ı/g, "i")), S = rows.slice(0, 3000);
    const val = (r, i) => String(r[i] == null ? "" : r[i]).trim(), cols = header.map((_, i) => i);
    const T = /tarih|zaman|time|(^|[^p])date|saat|_at$/, A = /aktivite|adim|aşama|işlem|activity|event|durum|status|state|step|olay|faaliyet/, K = /case|dosya|vaka|numara|^number$|(^|[ _])(no|id)$/;
    const info = cols.map(i => { const v = S.map(r => val(r, i)).filter(x => x && x !== "?"); return { n: v.length, distinct: new Set(v).size, dates: v.filter(x => !isNaN(parseTime(x))).length, numeric: v.length > 0 && v.every(x => /^-?\d+([.,]\d+)?$/.test(x)) }; });
    const best = (list, score) => list.reduce((b, i) => { const s = score(i); return b === null || s > b.s ? { i, s } : b; }, null);
    let times = cols.filter(i => info[i].n && info[i].dates / info[i].n >= .8 && (!info[i].numeric || T.test(names[i])));
    if (!times.length) times = cols.filter(i => T.test(names[i])).slice(0, 1);
    if (!times.length) times = [cols.length - 1];
    const other = cols.filter(i => !times.includes(i));
    // İşlem numarası: birkaç satırda tekrar eder ama yine de çok farklı değer içerir.
    const kc = best(other.filter(i => !(A.test(names[i]) && !K.test(names[i]))), i => (K.test(names[i]) ? 1 : 0) - (/_id$/.test(names[i]) && names.some(x => /^(number|.*(case|dosya).*)$/.test(x)) ? .8 : 0) + (info[i].n ? info[i].distinct / info[i].n * (info[i].distinct < info[i].n ? 1 : .3) : 0));
    const cas = kc ? kc.i : other[0] || 0;
    // Aynı işlemin içinde ne sıklıkla değişiyor? Doğru tarih ve adım sütunu en çok değişendir.
    const change = i => { const last = new Map(); let p = 0, c = 0; for (const r of S) { const k = val(r, cas), v = val(r, i); if (last.has(k)) { p++; if (last.get(k) !== v) c++; } last.set(k, v); } return p ? c / p : 0; };
    const time = best(times, i => change(i) + (T.test(names[i]) ? .05 : 0)).i;
    const ac = best(other.filter(i => i !== cas), i => (A.test(names[i]) ? 1 : 0) + change(i) - (info[i].numeric ? .7 : 0) - (info[i].distinct > 60 ? 1 : 0));
    return { cas, act: ac ? ac.i : cas, time };
  }

  /* merge: art arda gelen aynı adımlar tek adım sayılır, ilk kaydın zamanı alınır. */
  function buildLog(rows, map, merge) {
    const cases = new Map(); let skipped = 0, repeats = 0, pairs = 0;
    rows.forEach((r, i) => {
      const id = String(r[map.cas] == null ? "" : r[map.cas]).trim(), a = String(r[map.act] == null ? "" : r[map.act]).trim(), t = parseTime(r[map.time]);
      if (!id || !a || a === "?" || isNaN(t)) { skipped++; return; }
      if (!cases.has(id)) cases.set(id, []);
      cases.get(id).push({ a, t, i });
    });
    const list = [...cases].map(([id, ev]) => {
      ev.sort((x, y) => x.t - y.t || x.i - y.i);
      const once = ev.filter((e, k) => !k || e.a !== ev[k - 1].a);
      repeats += ev.length - once.length; pairs += ev.length - 1;
      return { id, ev: merge ? once : ev };
    });
    return { cases: list, skipped, repeats, repeatRate: pairs ? repeats / pairs : 0, events: list.reduce((s, c) => s + c.ev.length, 0) };
  }

  const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

  function analyze(log) {
    const nodes = new Map(), edges = new Map(), variants = new Map(), durs = []; let rework = 0;
    const edge = (a, b) => { const k = a + SEP + b; if (!edges.has(k)) edges.set(k, { key: k, from: a, to: b, n: 0, sum: 0, d: [] }); return edges.get(k); };
    for (const c of log.cases) {
      const seen = new Set(); let again = false;
      c.ev.forEach((e, i) => {
        nodes.set(e.a, (nodes.get(e.a) || 0) + 1);
        if (seen.has(e.a)) again = true; seen.add(e.a);
        if (i) { const x = edge(c.ev[i - 1].a, e.a), d = e.t - c.ev[i - 1].t; x.n++; x.sum += d; x.d.push(d); }
      });
      if (again) rework++;
      edge(START, c.ev[0].a).n++; edge(c.ev[c.ev.length - 1].a, END).n++;
      durs.push(c.ev[c.ev.length - 1].t - c.ev[0].t);
      c.variant = c.ev.map(e => e.a).join(SEP);
      if (!variants.has(c.variant)) variants.set(c.variant, { key: c.variant, steps: c.ev.map(e => e.a), n: 0, sum: 0 });
      const v = variants.get(c.variant); v.n++; v.sum += durs[durs.length - 1];
    }
    const total = durs.reduce((a, b) => a + b, 0), N = log.cases.length;
    const E = [...edges.values()].map(e => ({ ...e, mean: e.n ? e.sum / e.n : 0, median: median(e.d), share: total ? e.sum / total : 0, real: e.from !== START && e.to !== END }));
    return {
      N, total, mean: N ? total / N : 0, median: median(durs), rework: N ? rework / N : 0, nodes, edges: E,
      variants: [...variants.values()].map(v => ({ ...v, mean: v.sum / v.n, share: v.n / N })).sort((a, b) => b.n - a.n),
      bottlenecks: E.filter(e => e.real && e.sum > 0).sort((a, b) => b.sum - a.sum)
    };
  }

  /* Sık yolları tutar; hiçbir adım bağlantısız kalmasın diye her adımın en sık giriş ve çıkışını da korur. */
  function visibleEdges(model, coverage) {
    const s = [...model.edges].sort((a, b) => b.n - a.n), all = s.reduce((x, e) => x + e.n, 0), keep = new Set(); let acc = 0;
    for (const e of s) { if (acc / all >= coverage && coverage < 1) break; keep.add(e.key); acc += e.n; }
    for (const a of model.nodes.keys()) {
      const i = s.find(e => e.to === a && e.from !== a), o = s.find(e => e.from === a && e.to !== a);
      if (i) keep.add(i.key); if (o) keep.add(o.key);
    }
    return model.edges.filter(e => keep.has(e.key));
  }

  /* Bir geçiş yüzde p kısalırsa dosya başına ortalama süre ne olur? (diğer her şey aynı kalırsa) */
  const whatIf = (model, e, p) => model.mean - (e.sum * p) / model.N;

  const api = { START, END, SEP, parseCSV, parseTime, guessColumns, buildLog, analyze, visibleEdges, whatIf };
  if (typeof module !== "undefined") module.exports = api; else root.Core = api;
})(typeof self !== "undefined" ? self : this);
