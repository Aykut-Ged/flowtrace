"""Kurgusal bir e-ticaret şirketinin iade süreci. Veri YAPAYDIR; sabit tohumla her seferinde aynı üretilir.
Çıktı: ornek-veri/iade-sureci.xlsx ve uygulamadaki düğme için data/iade.js"""
import json, math, random
from datetime import datetime, timedelta
from pathlib import Path
from openpyxl import Workbook

random.seed(2026)
rows = []
for i in range(1, 1201):
    t = datetime(2026, 1, 5, 8) + timedelta(days=random.random() * 200)
    no = f"IADE-{i:04d}"

    def add(step, median_days=0, spread=.5):
        global t
        t += timedelta(days=median_days * math.exp(random.gauss(0, spread)))
        rows.append((no, step, t.replace(microsecond=0)))

    add("İade talebi açıldı")
    if random.random() < .15:
        add("Ek fotoğraf istendi", .5)
        add("Fotoğraf geldi", 1.6, .7)
    if random.random() < .08:
        add("Talep reddedildi", .8)
        continue
    add("Talep onaylandı", .6)
    add("Müşteri kargoya verdi", 2.1, .6)
    add("Depoya ulaştı", 2.4, .35)
    if random.random() < .12:
        add("Müşteri şikayet etti", 4.5, .4)
        add("Ürün kontrol edildi", 1.2)
    else:
        add("Ürün kontrol edildi", 5.2, .5)
    if random.random() < .10:
        add("Hasar incelemesi", .7)
        add("Ürün kontrol edildi", 3.4)
    add("Para iadesi yapıldı", 1.3)

wb = Workbook()
ws = wb.active
ws.title = "Kayıtlar"
ws.append(("iade_no", "yapılan_işlem", "tarih"))
for r in rows:
    ws.append(r)
for c in ws["C"][1:]:
    c.number_format = "dd.mm.yyyy hh:mm"
for col, w in zip("ABC", (14, 26, 18)):
    ws.column_dimensions[col].width = w
ws.freeze_panes = "A2"
out = Path(__file__).resolve().parent.parent / "ornek-veri" / "iade-sureci.xlsx"
wb.save(out)

names, cases = list(dict.fromkeys(r[1] for r in rows)), {}
for no, step, when in rows:
    cases.setdefault(no, []).extend((names.index(step), int((when - datetime(2026, 1, 1)).total_seconds() // 60)))
(out.parent.parent / "data" / "iade.js").write_text(
    "self.IADE=" + json.dumps([names, list(cases.values())], ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
print(len(rows), "satır")
