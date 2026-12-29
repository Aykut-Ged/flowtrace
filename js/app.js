(function () {
  "use strict";
  const C = Core, $ = id => document.getElementById(id), NS = "http://www.w3.org/2000/svg", D = 864e5;
  const nf = (x, d = 1) => x.toLocaleString("tr-TR", { maximumFractionDigits: d }), pct = x => "%" + nf(100 * x, x < .1 ? 1 : 0);
  const dur = (ms, short) => ms < 36e5 ? nf(ms / 6e4, 0) + (short ? " dk" : " dakika") : ms < D ? nf(ms / 36e5) + (short ? " sa" : " saat") : nf(ms / D) + (short ? " g" : " gün");
  const name = a => a === C.START ? "Başlangıç" : a === C.END ? "Bitiş" : a;
  const el = (tag, props, ...kids) => { const n = document.createElement(tag); Object.assign(n, props || {}); n.append(...kids); return n; };
  const svg = (tag, attrs, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
  const mix = t => { const a = [76, 96, 105], b = [255, 179, 71]; return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t))})`; };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let log, model, sel, variant = null, paths = new Map(), W = 0, H = 0, tMin = 0, tMax = 1, now = 0, playing = false, last = 0, maxMean = 1, stride = 1, ordersLog = null;

  function show(l, source, isOrders) {
    log = l; model = C.analyze(l); variant = null; sel = model.bottlenecks[0] || null; $("rare").checked = false;
    tMin = Infinity; tMax = -Infinity;
    for (const c of l.cases) { tMin = Math.min(tMin, c.ev[0].t); tMax = Math.max(tMax, c.ev[c.ev.length - 1].t); }
    now = tMin + (tMax - tMin) * .3;
    // Aynı anda en çok ~150 nokta: büyük dosyada her N işlemden biri çizilir.
    stride = Math.max(1, Math.ceil(model.total / Math.max(1, tMax - tMin) / 150));
    $("dotnote").textContent = stride > 1 ? `her ${stride} işlemden biri` : "ilerleyen bir işlem";
    $("source").textContent = source; $("orders").hidden = isOrders; $("returns").hidden = false; $("error").hidden = true; 
    headline(isOrders); draw(); lists(); detail(); setPlay(!calm);
  }

  function headline(isOrders) {
    const h = $("headline"), b = model.bottlenecks[0]; h.replaceChildren();
    const find = to => model.edges.find(e => e.from === "Kargoya verildi" && e.to === to);
    if (isOrders) { sel = find("Geç teslim edildi"); h.append("Geciken siparişler kargoda ", el("mark", { textContent: dur(sel.mean) }), " geçiriyor, zamanında gelenler ", el("mark", { textContent: dur(find("Zamanında teslim edildi").mean) })); }
    else if (b) h.append("Zamanın ", el("mark", { textContent: pct(b.share) }), " kadarı tek bir geçişte harcanıyor: ", el("mark", { textContent: `${b.from} → ${b.to}` }));
    else h.append("Bu kayıtta adımlar arasında geçen süre bulunamadı");
    $("facts").replaceChildren(el("b", { textContent: nf(model.N, 0) }), " işlem incelendi. Bir işlem ortalama ", el("b", { textContent: dur(model.mean) }), " sürüyor" + (model.rework ? "; " : "."), ...(model.rework ? [el("b", { textContent: pct(model.rework) }), " kadarında en az bir adım tekrarlanmış."] : []));
  }

  function draw() {
    const shown = new Set(C.visibleEdges(model, $("rare").checked ? 1 : .98).map(e => e.key));
    if (variant) { const st = [C.START, ...variant.steps, C.END]; st.slice(1).forEach((x, i) => shown.add(st[i] + C.SEP + x)); } // seçilen yol nadir de olsa tam çizilir
    const edges = model.edges.filter(e => shown.has(e.key)), g = new dagre.graphlib.Graph({ multigraph: true });
    maxMean = Math.max(1, ...edges.filter(e => e.real).map(e => e.mean)); $("maxlabel").textContent = dur(maxMean);
    g.setGraph({ rankdir: "TB", nodesep: 46, ranksep: 34, edgesep: 26, marginx: 14, marginy: 10 }); g.setDefaultEdgeLabel(() => ({}));
    const ctx = document.createElement("canvas").getContext("2d"); ctx.font = "600 14px 'Segoe UI', sans-serif";
    const cut = s => s.length > 30 ? s.slice(0, 29) + "…" : s;
    for (const a of [C.START, ...model.nodes.keys(), C.END]) { const cap = a === C.START || a === C.END; g.setNode(a, { width: cap ? 96 : Math.max(136, ctx.measureText(cut(a)).width + 34), height: cap ? 26 : 46 }); }
    for (const e of edges) g.setEdge(e.from, e.to, e.real ? { width: 58, height: 18, labelpos: "r", labeloffset: 9, weight: e.n } : { weight: e.n }, e.key);
    dagre.layout(g);
    W = Math.ceil(g.graph().width); H = Math.ceil(g.graph().height);
    const root = $("map"); root.setAttribute("viewBox", `0 0 ${W} ${H}`); root.replaceChildren(); paths = new Map();
    $("stage").style.maxWidth = W * 1.15 + "px"; $("stage").style.minWidth = Math.min(W * .78, 1100) + "px";
    const maxN = Math.max(...edges.map(e => e.n)), labels = [];
    for (const e of edges) {
      const ge = g.edge(e.from, e.to, e.key), p = ge.points;
      let d = `M${p[0].x},${p[0].y}`;
      for (let i = 1; i < p.length - 1; i++) { const q = p[i], r = p[i + 1], end = i === p.length - 2; d += `Q${q.x},${q.y} ${end ? r.x : (q.x + r.x) / 2},${end ? r.y : (q.y + r.y) / 2}`; }
      if (p.length === 2) d += `L${p[1].x},${p[1].y}`;
      const heat = e.real ? e.mean / maxMean : 0, w = 1.4 + 6 * Math.sqrt(e.n / maxN);
      const line = svg("path", { d, class: "ln", stroke: mix(heat), "stroke-width": w, "stroke-linecap": "round" });
      const G = svg("g", { class: "edge" + (e.real ? "" : " cap"), "data-key": e.key }, line);
      const q = p[p.length - 1], o = p[p.length - 2], ang = Math.atan2(q.y - o.y, q.x - o.x) * 180 / Math.PI;
      G.append(svg("path", { d: "M-9,-6L1,0L-9,6Z", transform: `translate(${q.x},${q.y}) rotate(${ang})`, style: `fill:${mix(heat)}` }));
      if (e.real) {
        G.append(svg("path", { d, class: "hit" }));
        G.setAttribute("tabindex", 0); G.setAttribute("role", "button"); G.setAttribute("aria-label", `${e.from} → ${e.to}, ortalama ${dur(e.mean)}, ${e.n} geçiş`);
        const t = svg("title", {}); t.textContent = `${e.from} → ${e.to}\nOrtalama ${dur(e.mean)} · ${nf(e.n, 0)} geçiş`; G.append(t);
        G.addEventListener("click", () => pick(e)); G.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(e); } });
        const tx = svg("text", { x: ge.x, y: ge.y + 4.5 }); tx.textContent = dur(e.mean, true);
        labels.push([G, svg("rect", { x: ge.x - 27, y: ge.y - 9, width: 54, height: 18, rx: 4 }), tx]);
      }
      root.append(G);
      const L = line.getTotalLength(), pts = []; for (let i = 0; i <= 40; i++) { const z = line.getPointAtLength(L * i / 40); pts.push(z.x, z.y); }
      paths.set(e.key, pts);
    }
    for (const [G, r, t] of labels) G.append(r, t);
    for (const a of g.nodes()) {
      const n = g.node(a), cap = a === C.START || a === C.END, G = svg("g", { class: "node" + (cap ? " cap" : ""), "data-node": a, transform: `translate(${n.x},${n.y})` });
      const t = svg("text", { y: cap ? 4.5 : -2 }); t.textContent = cut(name(a));
      const full = svg("title", {}); full.textContent = name(a);
      G.append(svg("rect", { x: -n.width / 2, y: -n.height / 2, width: n.width, height: n.height, rx: cap ? 13 : 8 }), t, full);
      if (!cap) { const c = svg("text", { y: 15, class: "cnt" }); c.textContent = nf(model.nodes.get(a), 0) + " kez"; G.append(c); }
      root.append(G);
    }
    marks(); size(); dots();
  }

  function marks() {
    const on = variant && new Set(variant.steps.map((s, i) => (i ? variant.steps[i - 1] : C.START) + C.SEP + s).concat(variant.steps[variant.steps.length - 1] + C.SEP + C.END));
    const ns = variant && new Set([C.START, C.END, ...variant.steps]);
    document.querySelectorAll(".edge").forEach(g => { g.classList.toggle("sel", !!sel && g.dataset.key === sel.key); g.classList.toggle("off", !!on && !on.has(g.dataset.key)); });
    document.querySelectorAll(".node").forEach(g => g.classList.toggle("off", !!ns && !ns.has(g.dataset.node)));
    document.querySelectorAll("#necks button").forEach(b => b.setAttribute("aria-pressed", !!sel && b.dataset.key === sel.key));
    document.querySelectorAll("#variants button").forEach(b => b.setAttribute("aria-pressed", !!variant && b.dataset.key === variant.key));
  }
  function pick(e) { sel = e; marks(); detail(); }

  function detail() {
    const box = $("detail"); box.replaceChildren(); box.hidden = !sel; if (!sel) return;

    const rows = [.25, .5, .75, 1].map(p => el("tr", {}, el("td", { textContent: p < 1 ? `%${p * 100} kısalsaydı` : "%100, yani hiç beklenmeseydi" }), el("td", { textContent: dur(C.whatIf(model, sel, p)) })));
    box.append(el("h3", { textContent: `${sel.from} → ${sel.to}` }),
      el("p", {}, "Ortalama ", el("b", { textContent: dur(sel.mean) }), ", ortanca ", el("b", { textContent: dur(sel.median) }), ". ", el("b", { textContent: nf(sel.n, 0) }), " kez yaşandı ve toplam sürenin ", el("b", { textContent: pct(sel.share) }), " kadarını aldı."),
      el("table", {}, el("caption", { textContent: "Bu adım hızlansaydı ortalama toplam süre" }), el("tbody", {}, el("tr", {}, el("td", { textContent: "Şu an" }), el("td", { textContent: dur(model.mean) })), ...rows)), el("small", { textContent: "Diğer adımların süresi değişmezse geçerlidir." }));
  }

  function order(s, base) {
    if (s.length !== base.length || new Set(s).size < s.length) return "Farkı: tekrar eden adım var";
    const i = s.findIndex((x, k) => x !== base[k]); return `Sırası farklı: önce ${s[i]}, sonra ${base[i]}`;
  }
  function lists() {
    const top = model.bottlenecks.slice(0, 5), m = top.length ? top[0].share : 1;
    $("necks").replaceChildren(...top.map(e => { const bar = el("div", { className: "bar" }); bar.style.width = 100 * e.share / m + "%";
      const b = el("button", { onclick: () => pick(e) }, el("div", { className: "row" }, el("span", { textContent: `${e.from} → ${e.to}` }), el("span", { textContent: pct(e.share) })), bar); b.dataset.key = e.key; return el("li", {}, b); }));
    $("variants").replaceChildren(...model.variants.filter((v, i) => !i || v.share >= .01).slice(0, 6).map((v, i) => {
      const extra = i ? [...new Set(v.steps.filter(s => !model.variants[0].steps.includes(s)))] : [], miss = i ? model.variants[0].steps.filter(s => !v.steps.includes(s)) : [];
      const title = !i ? "En sık izlenen yol" : extra.length && extra.length === miss.length ? `${miss.join(", ")} yerine ${extra.join(", ")}` : extra.length || miss.length ? [extra.length ? "Eklenen: " + extra.join(", ") : "", miss.length ? "Atlanan: " + miss.join(", ") : ""].filter(Boolean).join(" · ") : order(v.steps, model.variants[0].steps);
      const b = el("button", { onclick: () => { variant = variant === v ? null : v; draw(); } }, el("div", { className: "row" }, el("span", { textContent: title }), el("span", { textContent: pct(v.share) })), el("small", { textContent: `${v.steps.length} adım, ortalama ${dur(v.mean)}` })); b.dataset.key = v.key; return el("li", {}, b); }));
  }

  /* Her nokta bir işlemdir; iki kayıt arasındaki yerini, geçen süreye oranla alır. */
  function size() { const c = $("dots"), r = Math.min(2, devicePixelRatio || 1), w = $("map").getBoundingClientRect().width; c.width = w * r; c.height = w * H / W * r; }
  function dots() {
    const c = $("dots"), x = c.getContext("2d"), k = c.width / W; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = "#fff";
    // Bitişe kayma yalnızca görseldir (yaklaşık 1 saniye); hiçbir süre hesabına girmez.
    const exit = Math.max(1, (tMax - tMin) / (stride > 1 ? 150 : 75));
    for (let j = 0; j < log.cases.length; j += stride) {
      const cs = log.cases[j];
      if (variant && cs.variant !== variant.key) continue;
      const ev = cs.ev, end = ev[ev.length - 1]; if (now < ev[0].t || now >= end.t + exit) continue;
      let p, f;
      if (now >= end.t) { p = paths.get(end.a + C.SEP + C.END); f = 40 * (now - end.t) / exit; }
      else { let i = 1; while (ev[i].t <= now) i++; p = paths.get(ev[i - 1].a + C.SEP + ev[i].a); f = 40 * (now - ev[i - 1].t) / (ev[i].t - ev[i - 1].t); }
      if (!p) continue;
      const a = Math.min(39, f | 0), u = f - a, off = ((j * 7) % 11 - 5) * .9;
      x.beginPath(); x.arc(p[2 * a] + (p[2 * a + 2] - p[2 * a]) * u + off, p[2 * a + 1] + (p[2 * a + 3] - p[2 * a + 1]) * u, 3, 0, 7); x.fill();
    }
    $("seek").value = 1000 * (now - tMin) / Math.max(1, tMax - tMin);
    $("clock").textContent = new Date(now).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }
  function setPlay(v) { playing = v; $("play").textContent = v ? "Duraklat" : "Oynat"; $("play").setAttribute("aria-label", v ? "Duraklat" : "Oynat"); if (v) { last = 0; requestAnimationFrame(tick); } }
  function tick(t) { if (!playing) return; if (last) { now += (tMax - tMin) * Math.min(100, t - last) / (stride > 1 ? 150000 : 75000); if (now > tMax) now = tMin; } last = t; dots(); requestAnimationFrame(tick); }

  /* Dosya yükleme */
  const fail = m => { $("error").textContent = m; $("error").hidden = false; };
  const decode = buf => { try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return new TextDecoder("windows-1254").decode(buf); } };
  async function load(f) {
    const before = $("source").textContent, back = () => { $("source").textContent = before; }, stop = m => { back(); fail(m); };
    try {
      $("error").hidden = true;
      if (/\.xls$/i.test(f.name)) return fail("Bu eski Excel biçimi (.xls). Excel'de Farklı Kaydet ile .xlsx yapıp yeniden yükle.");
      if (!/\.(xlsx|csv|txt|zip)$/i.test(f.name)) return fail("Yalnızca .xlsx, .csv ve içinde CSV olan .zip dosyaları açılabiliyor.");
      $("source").textContent = "Dosya okunuyor…"; await new Promise(r => setTimeout(r, 30));
      let buf = await f.arrayBuffer(), rows;
      if (/\.xlsx$/i.test(f.name)) rows = await readXlsx(buf);
      else {
        if (/\.zip$/i.test(f.name)) { const z = await unzip(buf), n = Object.keys(z).find(x => /\.(csv|txt)$/i.test(x) && !/^__MACOSX/.test(x)); if (!n) return stop("Bu zip dosyasının içinde CSV yok."); buf = await z[n](); }
        rows = C.parseCSV(decode(buf));
      }
      if (rows.length < 2 || rows[0].length < 3) return stop("Dosyada başlık satırı ve en az üç sütun olmalı: işlem numarası, adım, tarih.");
      const head = rows[0], body = rows.slice(1), g = C.guessColumns(head, body), S = { cas: $("mcas"), act: $("mact"), time: $("mtime") }, merge = $("merge");
      const ex = head.map((_, i) => { const r = body.slice(0, 200).find(r => r[i] && r[i] !== "?"); if (!r) return "boş"; const v = String(r[i]);
        // Excel tarihleri sayı olarak saklar; örnekte okunur tarih gösterilir.
        return /^\d{5}\.\d+$/.test(v) ? new Date(C.parseTime(v)).toLocaleString("tr-TR", { timeZone: "UTC", dateStyle: "short", timeStyle: "short" }) : v.slice(0, 24); });
      for (const k in S) { S[k].replaceChildren(...head.map((h, i) => el("option", { value: i, textContent: `${h || "Sütun " + (i + 1)} (örnek: ${ex[i]})` }))); S[k].value = g[k]; }
      const cols = () => ({ cas: +S.cas.value, act: +S.act.value, time: +S.time.value });
      let res; const check = () => {
        const m = cols(), dup = new Set(Object.values(m)).size < 3; res = C.buildLog(body, m, merge.checked); $("mergerow").hidden = !res.repeats;
        $("mapinfo").textContent = dup ? "Üç alan için farklı sütunlar seç." : !res.events ? `"${head[m.time]}" sütununda okunabilen tarih yok. Tarih ve saat için başka bir sütun seç.`
          : `${nf(res.cases.length, 0)} işlem bulundu.` + (res.skipped ? ` ${nf(res.skipped, 0)} satır eksik ya da hatalı olduğu için atlanıyor.` : "");
        $("mapok").disabled = dup || !res.events;
      };
      const auto = () => { merge.checked = C.buildLog(body, cols()).repeatRate > .2; check(); };
      for (const k in S) S[k].onchange = auto; merge.onchange = check; auto();
      const dlg = $("mapper"); dlg.oncancel = back; dlg.showModal();
      // Form kullanılmaz: kısıtlı önizleme çerçeveleri form göndermeyi engeller.
      $("mapcancel").onclick = () => { dlg.close(); back(); };
      $("mapok").onclick = () => {
        dlg.close();
        const steps = new Set(); for (const c of res.cases) for (const e of c.ev) steps.add(e.a);
        if (steps.size > 60) return stop("Adım sütununda 60'tan fazla farklı değer var. Büyük olasılıkla yanlış sütun seçildi.");
        show(res, `${f.name}: ${nf(res.events, 0)} adım` + (res.skipped ? `, ${nf(res.skipped, 0)} satır atlandı` : "") + (merge.checked && res.repeats ? ", art arda aynı adımlar birleştirildi" : ""), false);
      };
    } catch (e) { stop("Dosya okunamadı. CSV veya .xlsx olarak kaydedip yeniden dene."); console.error(e); }
  }
  const openOrders = () => { ordersLog = ordersLog || olistLog(); show(ordersLog, "Örnek: Olist e-ticaret sitesinden gerçek siparişler (Brezilya, 2017-2018)", true); };
  $("open").onclick = () => $("file").click(); $("file").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) load(f); }; $("orders").onclick = openOrders;
  $("returns").onclick = () => { show(iadeLog(), "Örnek: hayali bir şirketin iade süreci (yapay veri)", false); $("returns").hidden = true; };
  let depth = 0; const drag = v => { depth = v; $("drop").hidden = v <= 0; };
  addEventListener("dragenter", e => { e.preventDefault(); drag(depth + 1); }); addEventListener("dragleave", () => drag(depth - 1));
  addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); drag(0); const f = e.dataTransfer.files[0]; if (f && !$("mapper").open) load(f); });
  $("play").onclick = () => setPlay(!playing); $("seek").oninput = e => { now = tMin + (tMax - tMin) * e.target.value / 1000; dots(); }; $("rare").onchange = draw;
  addEventListener("resize", () => { size(); dots(); });
  openOrders();
})();
