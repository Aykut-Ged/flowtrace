"""Olist sipariş tablosunu uygulamanın verisine çevirir -> data/olist.js
Kullanım: python tools/olist_hazirla.py olist_orders_dataset.csv
Sipariş başına 4 zaman (dakika, 3 bayt): verildi, onaylandı, kargoya verildi, teslim edildi; en üst bit = geç teslim.
0 = kayıt yok. Sipariş ve müşteri kimlikleri uygulamaya alınmaz."""
import base64, sys
from pathlib import Path
import pandas as pd

C = ["order_purchase_timestamp", "order_approved_at", "order_delivered_carrier_date", "order_delivered_customer_date"]
E = "order_estimated_delivery_date"
d = pd.read_csv(sys.argv[1], parse_dates=C + [E])
d = d[(d[C[0]] >= "2017-01-01") & (d[C[0]] < "2018-09-01") & d.order_status.eq("delivered") & d[C[3]].notna()].sort_values(C[0])
late = d[C[3]].dt.normalize() > d[E].dt.normalize()   # saat değil gün karşılaştırılır
base = pd.Timestamp("2017-01-01")
m = [((d[c] - base).dt.total_seconds() // 60 + 1).fillna(0).astype(int).to_numpy() for c in C]
out = bytearray()
for i, l in enumerate(late):
    for k in range(4):
        v = int(m[k][i]); assert 0 <= v < 1 << 23
        out += (v | (int(l) << 23 if k == 3 else 0)).to_bytes(3, "little")
p = Path(__file__).resolve().parent.parent / "data" / "olist.js"
p.write_text('self.OLIST="' + base64.b64encode(out).decode() + '";\n')
print(len(d), "sipariş,", int(late.sum()), "geç,", p.stat().st_size, "bayt")
