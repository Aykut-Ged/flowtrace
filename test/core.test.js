const test = require("node:test"), assert = require("node:assert"), C = require("../js/core.js"), sample = require("./sample.js");
const H = 36e5;
const rows = [["1", "A", "2026-01-01 00:00"], ["1", "C", "2026-01-01 05:00"], ["1", "B", "2026-01-01 02:00"],
              ["2", "A", "01.01.2026 00:00"], ["2", "B", "01.01.2026 04:00"], ["2", "A", "01.01.2026 05:00"], ["3", "A", "bozuk"]];
const m = C.analyze(C.buildLog(rows, { cas: 0, act: 1, time: 2 }));
const e = (a, b) => m.edges.find(x => x.from === a && x.to === b);
test("olaylar zamana göre sıralanır, süreler doğru", () => { assert.equal(e("A", "B").n, 2); assert.equal(e("A", "B").mean, 3 * H); assert.equal(e("B", "C").mean, 3 * H); });
test("bozuk satır atlanıp sayılır", () => assert.equal(C.buildLog(rows, { cas: 0, act: 1, time: 2 }).skipped, 1));
test("tekrar oranı", () => assert.equal(m.rework, .5));
test("geçiş süreleri toplam süreye eşittir", () => { const s = C.analyze(C.buildLog(sample().slice(1), { cas: 0, act: 1, time: 2 })); assert.ok(Math.abs(s.edges.reduce((a, x) => a + x.sum, 0) - s.total) < 1); });
test("ya olsaydı hesabı", () => assert.equal(C.whatIf(m, e("A", "B"), .5), 5 * H - 1.5 * H));
test("CSV: noktalı virgül, tırnak, BOM", () => assert.deepEqual(C.parseCSV('\uFEFFa;b\r\n"x;1";"y""z"\r\n'), [["a", "b"], ["x;1", 'y"z']]));
test("tarih biçimleri", () => { const t = Date.UTC(2026, 3, 3, 9, 30);
  for (const s of ["2026-04-03 09:30", "03.04.2026 09:30", "3/4/2026 09:30", "2026-04-03T12:30:00+03:00"]) assert.equal(C.parseTime(s), t, s);
  assert.equal(C.parseTime("46115"), Date.UTC(2026, 3, 3)); assert.ok(isNaN(C.parseTime("31.02.2026"))); assert.ok(isNaN(C.parseTime(""))); });
test("sütun tahmini", () => assert.deepEqual(C.guessColumns(["dosya_no", "aktivite", "tarih"], []), { cas: 0, act: 1, time: 2 }));

test("sütun tahmini: çok sütunlu IT destek kaydı", () => {
  const h = ["number", "incident_state", "active", "reassignment_count", "sys_mod_count", "caller_id", "opened_by", "opened_at", "sys_created_by", "sys_updated_by", "sys_updated_at", "closed_at"], r = [];
  for (let i = 0; i < 50; i++) for (let j = 0; j < 4; j++) r.push(["INC" + i, ["New", "Active", "Resolved", "Closed"][j], "true", "0", String(j), "Caller " + i % 20, "Opened by " + i % 5, "29/2/2016 01:16", "Created by 6", "Updated by " + (i + j) % 30, `${1 + j}/3/2016 0${j}:23`, "5/3/2016 12:00"]);
  const g = C.guessColumns(h, r); assert.deepEqual([h[g.cas], h[g.act], h[g.time]], ["number", "incident_state", "sys_updated_at"]);
});
test("sütun tahmini: büyük harfli başlık ve karışık sıra", () => {
  const r = sample().slice(1).map(x => [x[2], "Ali", x[1], x[0]]); assert.deepEqual(C.guessColumns(["TARİH", "PERSONEL", "YAPILAN İŞLEM", "FATURA NO"], r), { cas: 3, act: 2, time: 0 });
});
test("art arda aynı adım birleştirilir", () => {
  const x = [["1", "A", "2026-01-01"], ["1", "A", "2026-01-02"], ["1", "B", "2026-01-04"]], l = C.buildLog(x, { cas: 0, act: 1, time: 2 }, true);
  assert.equal(l.events, 2); assert.equal(l.repeatRate, .5); assert.equal(l.cases[0].ev[1].t - l.cases[0].ev[0].t, 72 * H);
});
