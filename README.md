# FlowTrace

İşlem kayıtlarını (CSV, Excel veya zip içindeki CSV) okuyup sürecin haritasını çıkaran ve zamanın nerede kaybedildiğini gösteren tarayıcı uygulaması.

**[Uygulamayı aç](https://aykut-ged.github.io/flowtrace/)**

![Süreç haritası](ekran.png)

## Ne yapıyor?

- Kayıtlardan sürecin gerçek akışını çizer; akışı elle tanımlamak gerekmez.
- En çok zaman alan geçişleri sıralar ve "bu geçiş %25, %50, %75 veya %100 kısalsaydı ne olurdu?" hesabını yapar.
- İşlemleri zaman içinde oynatır, böylece yığılma gözle görülür.
- İşlemlerin izlediği farklı yolları ve sıklıklarını karşılaştırır.

Dosya sunucuya gönderilmez, tüm hesap tarayıcıda yapılır.

## Çalıştırma

`index.html` dosyasını tarayıcıda aç. Kurulum gerekmez. Testler için: `node --test` (Node 20+).

## Dosya biçimi

Her satır bir olaydır ve üç bilgi yeterlidir. Sütun adları farklı olabilir, yüklerken seçilir.

| dosya_no | aktivite | tarih |
|---|---|---|
| 101 | Sipariş verildi | 2026-03-01 10:00:00 |
| 101 | Kargoya verildi | 2026-03-03 14:00:00 |

Yüklemeyi denemek için: `ornek-veri/iade-sureci.xlsx` veya `ornek-veri/satin-alma.csv` (ikisi de yapay veri).

## Açılıştaki veri

Açılıştaki harita, [Olist'in açık e-ticaret verisindeki](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce) 96.203 teslim edilmiş gerçek siparişi gösterir (Ocak 2017 - Ağustos 2018).

- Geciken siparişler kargoda ortalama 27,9 gün geçiriyor, zamanında gelenler 8 gün.
- Siparişin söz verilen günden sonraki bir günde gelmesi gecikme sayılır.
- Kaynak verinin lisansı CC BY-NC-SA 4.0'dır; `data/olist.js` ondan türetilmiştir ve aynı lisansa tabidir.
- Yeniden üretmek için: `python tools/olist_hazirla.py olist_orders_dataset.csv`

## Gerçek bir dosyayla deneme

Uygulama, bir BT şirketinin 24.918 destek talebini içeren [UCI olay kaydıyla](https://archive.ics.uci.edu/dataset/498/incident+management+process+enriched+event+log) da denendi (CC BY 4.0, dosya bu depoda yok).

- Toplam sürenin %47'si "Resolved → Closed" geçişinde görünüyor.
- Taleplerin %86'sı çözüldükten yaklaşık 5 gün sonra kapanıyor. Bu, otomatik bir kapatma kuralına işaret ediyor; gerçek bir tıkanma olmayabilir.
- Bu bekleme dışarıda bırakılınca öne çıkan alan, kullanıcıdan bilgi beklenen süre (ortalama 8,8 gün).

## Nasıl hesaplanıyor?

1. Olaylar işlem numarasına göre gruplanır ve zamana göre sıralanır.
2. Art arda gelen her iki adım bir geçiştir; süresi iki kayıt arasındaki farktır.
3. Bir geçişin payı = o geçişte geçen toplam süre / tüm işlemlerin toplam süresi.
4. En yüksek paya sahip geçiş tıkanma noktası olarak gösterilir.

## Sınırlar

- Geçiş süresi bekleme ile çalışmayı birlikte içerir; kayıtta başlangıç ve bitiş ayrı olmadığı için ayrılamaz.
- Süreler takvim günüdür, hafta sonları ve tatiller düşülmez.
- Çok sayıda işlem varsa harita hepsini hesaba katar ama noktaların yalnızca bir örneklemini oynatır.
- Henüz bitmemiş işlemler son kayıtlı adımda bitmiş sayılır.
- Belirsiz tarihlerde günün ayın önünde olduğu varsayılır: 03.04.2026, 3 Nisan demektir.
- Kısalma hesabı diğer adımların değişmediğini varsayar.

## Yapı

`js/core.js` hesaplar · `js/app.js` ekran · `js/xlsx.js` Excel okuma · `js/samples.js` hazır veriler · `test/` testler

JavaScript, SVG ve Canvas ile yazıldı. Harita yerleşimi için [dagre](https://github.com/dagrejs/dagre) (MIT) kullanıldı.
