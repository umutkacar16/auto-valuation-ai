# Kullanım senaryosu

## Kim kullanır

İkinci el araç **almayı veya satmayı düşünen bireysel kullanıcı.** Örnek: 2020 model Fiat Egea 1.3 Multijet'ini satmak isteyen biri, ilan fiyatını belirlemeden önce piyasanın nerede olduğunu görmek istiyor.

## Sorun

- Aynı aracın ilanları sahibinden.com ve arabam.com'da dağınık, yüzlerce sonuç arasında.
- Liste sayfaları farklı yılları ve modelleri karıştırıyor (2020 Egea ararken 2024 model veya Linea ilanları çıkıyor).
- Tek tek ilanlara bakmak hem zaman alıyor hem de uç ilanlar (aşırı pahalı, peşinat fiyatı yazılmış) yanıltıyor.
- Genel amaçlı bir sohbet botuna sormak, kaynağı belirsiz ve uydurulabilen bir rakam veriyor.

## Akış

1. Kullanıcı marka, model, motor ve yılı açılır listelerden seçer (katalog Supabase'den gelir; serbest metin yoktur).
2. "Güncel Piyasa Fiyatını Araştır" düğmesine basar.
3. Uygulama iki hedefli arama yapar ve sonuçları toplar.
4. Model, sonuçlardan bu araca ait fiyatları kaynaklarıyla çıkarır.
5. Kod her fiyatı kaynak metne, yıla ve modele karşı doğrular; uç değerleri ve tekrarları eler.
6. Kullanıcı şunları görür:
   - Alt / medyan / üst değer ve kaç doğrulanmış gözleme dayandığı
   - Her gözlem ve kaynak numarası (`[S4] 947.500 TL — 2020 Urban, 100 bin km`)
   - Fiyatı etkileyen faktörler
   - Sınırlamalar ve kaç gözlemin neden elendiği
   - Tüm arama kaynakları ve ilanı açma bağlantıları

## Örnek sonuçlar

| Araç | Sonuç | Yorum |
|---|---|---|
| 2020 Fiat Egea 1.3 Multijet | 10 gözlem, medyan 757.500 TL | Yeterli veri; farklı yıl ve tekrar ilanlar elendi |
| 2024 Chevrolet Corvette Z06 | Veri yetersiz (0 gözlem) | Sonuçlarda yalnız 2016, 2017, 2025 model vardı; uydurma aralık üretilmedi |

## Karar noktası

Uygulama bir öneri veya işlem yapmaz. Kullanıcı aralığa ve kaynaklara bakar, gerekirse ilanları açıp kendisi doğrular, ilan fiyatına veya teklifine **kendisi** karar verir. Kilometre, hasar kaydı ve donanım farkları için ekspertiz önerilir.

## Kapsam dışı

- Kilometre ve hasar kaydına göre kişisel değerleme
- Ekspertiz, sigorta veya kredi amaçlı değerleme
- İlanların tam metnini veya fotoğraflarını okuma
- Fiyat geçmişi ve trend tahmini
