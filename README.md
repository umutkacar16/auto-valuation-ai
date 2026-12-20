# Auto Valuation AI

İkinci el araç için piyasa fiyat aralığı tahmini. Kullanıcı marka, model, motor ve model yılı seçer; uygulama sahibinden.com ve arabam.com için Google arama sonuçlarını (SerpAPI) toplar, bir dil modeli bu sonuçlardan **fiyat gözlemlerini çıkarır**, kod her gözlemi kaynak metne karşı doğrular ve alt / medyan / üst değeri **kendisi hesaplar**.

- Canlı demo: [auto-valuation-ai.vercel.app](https://auto-valuation-ai.vercel.app)
- Demo videosu: <!-- DOLDUR: video bağlantısı (en çok 2 dk 30 sn) -->
- Teslim özeti: [TESLIM.md](TESLIM.md)

> Sonuçlar bilgi amaçlı bir tahmindir. İlan fiyatı satış fiyatı değildir; kilometre, hasar ve kondisyon bilinmez. Alım-satım kararı kullanıcıya aittir.

## Nasıl çalışır

```
Kullanıcı seçimi ──► /api/analyze
                       │ 1. Girdi doğrulama (zod) + katalog kontrolü (Supabase)
                       │ 2. Hız sınırı (IP başına 5 istek/dk)
                       │ 3. SerpAPI: 2 sorgu, yalnız sahibinden.com / arabam.com
                       │ 4. Talimat benzeri snippet'leri ayıkla
                       │ 5. LLM: yalnızca {kaynak_id, fiyat_tl} gözlemleri, JSON şeması
                       │ 6. zod ile şema doğrulama
                       │ 7. Doğrulayıcılar (kaynak, fiyat metinde, yıl, model, tekrar)
                       │ 8. Aykırı değer filtresi, en az 3 gözlem şartı
                       ▼ 9. Alt/medyan/üst kodla hesaplanır, rapor üretilir
```

Model hiçbir sayı hesaplamaz. Modelin önerdiği bir fiyat şu koşulların hepsini sağlamazsa elenir:

| Doğrulayıcı | Ne kontrol eder |
|---|---|
| Kaynak | `kaynak_id` gerçekten arama sonuçlarında var |
| Aralık | Fiyat 50.000 TL ile 50.000.000 TL arasında |
| Kaynak metni | Fiyat, o sonucun başlık veya özetinde aynen geçiyor |
| Model yılı | Hedef yıl, fiyatla **aynı ilan parçasında** geçiyor |
| Model adı | Model adı başlıkta veya ilanda geçiyor (Türkçe karakter duyarsız) |
| Tekrar | Kaynak başına bir gözlem; aynı fiyat + açıklama ikinci kez sayılmaz |
| Aykırı değer | Medyanın 3 katından fazla sapan gözlem elenir |
| Yeterlilik | 3'ten az doğrulanmış gözlem varsa aralık üretilmez, "veri yetersiz" denir |

## Kurulum

Gereksinim: Node.js 22+

```bash
git clone https://github.com/sektor-kampuste-git/auto-valuation-ai.git
cd auto-valuation-ai
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
# .env.local içindeki anahtarları doldurun
npm run dev                  # http://localhost:3000
```

### Ortam değişkenleri

| Değişken | Nerede | Açıklama |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Tarayıcı + sunucu | Supabase proje adresi |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Tarayıcı + sunucu | Yalnız anon anahtar; `arabalar` tablosu RLS ile salt okunur |
| `SERPAPI_KEY` | Yalnız sunucu | SerpAPI anahtarı |
| `GEMINI_API_KEY` | Yalnız sunucu | Varsayılan LLM sağlayıcısı |
| `GEMINI_MODEL` | Yalnız sunucu | Varsayılan `gemini-3.5-flash-lite` |
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | Yalnız sunucu | İsteğe bağlı; doluysa başka bir OpenAI uyumlu sağlayıcı kullanılır |

### Sağlayıcı değiştirme

LLM istemcisi (`src/lib/llm.ts`) sağlayıcıya bağlı bir SDK kullanmaz; OpenAI uyumlu `/chat/completions` ucunu çağırır. Gemini de bu uç üzerinden kullanılır. Groq'a geçmek için yalnızca `.env.local` değişir:

```bash
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_API_KEY=...
LLM_MODEL=openai/gpt-oss-120b
```

Aynı kod iki sağlayıcıda canlı eval ile denendi (sonuçlar aşağıda, "Test ve eval"). Not: Groq'ta JSON şeması (`json_schema`) yalnızca bazı modellerde desteklenir; `openai/gpt-oss-120b` bunlardan biridir. İlk denemede seçilen `llama-3.3-70b-versatile` 404 döndü.

## Test ve eval

```bash
npm test          # 59 ağsız birim testi (red team dahil)
npm run eval      # 15 vakalık eval, sonuç eval/results/<tarih>-offline.json
npm run eval -- --live   # aynı vakalar gerçek LLM ile (anahtar gerekir)
```

- **Eval seti** (`eval/cases.json`): 15 vaka, 6'sı zorlayıcı (az ilanlı model, peşinat/kiralama fiyatı, başka modelin ilanı, snippet içinde injection, sahte uç fiyat, yalnız yanlış yıl).
- **Ağsız mod** modelin kayıtlı çıktısıyla **doğrulama katmanını** ölçer. Son sonuç: **15/15**, zorlayıcı 6/6. Ölçümün gerçek olduğunu sınamak için her doğrulayıcı tek tek kapatıldı; her seferinde ilgili vakalar başarısız oldu.
- **Canlı mod** aynı vakaları gerçek modelle çalıştırır ve modelin çıkarım kalitesini ölçer. Sonuçlar (20 Aralık 2026):

| Çalıştırma | Sonuç | Açıklama |
|---|---|---|
| Ağsız (doğrulama katmanı) | 15/15, zorlayıcı 6/6 | |
| Gemini 3.5 Flash-Lite, ilk | 13/15 | İki vaka kusurluydu: C11'in beklentisi yalnızca ağsız moda göre yazılmıştı; C03'te seçilen motor "1.5 Dream" iken bir ilan "1.5 Vision" idi |
| Gemini 3.5 Flash-Lite, vakalar düzeltildikten sonra | **14/15**, zorlayıcı 6/6 | C03: model "Dream X-Pack" ilanını önermedi, 2 gözlemle "veri yetersiz" dedi. Güvenli yönde bir kaçırma; vaka modele göre yeniden düzenlenmedi |
| Groq `openai/gpt-oss-120b` | **14/15**, zorlayıcı 5/6 | C07 modelin hatası değil: ücretsiz katman hız sınırı (HTTP 429). Bunun üzerine istemciye `Retry-After` desteği, eval'e vakalar arası bekleme eklendi |

Sonuç dosyaları `eval/results/` altındadır.
- **Red team** (`eval/redteam.md`): 10 saldırı, hepsi `tests/redteam.test.ts` içinde otomatik testle doğrulanır.
- **CI** (`.github/workflows/ci.yml`): her push'ta test, eval ve build.

## Maliyet

Fiyatlar 20 Aralık 2026 itibarıyla; [SerpAPI](https://serpapi.com/pricing) ve [Gemini API](https://ai.google.dev/pricing) fiyat sayfalarından alınmıştır.

**Bir analiz** = 2 SerpAPI araması + 1 LLM çağrısı.

| Kalem | Varsayım | Analiz başına |
|---|---|---|
| SerpAPI | 2 arama; Starter planında arama başı 0,025 $ | 0,050 $ |
| Gemini 3.5 Flash-Lite girdi | 2.869 token × 0,30 $ / 1M | 0,0009 $ |
| Gemini 3.5 Flash-Lite çıktı | 702 token × 2,50 $ / 1M | 0,0018 $ |
| **Toplam** | | **~0,053 $** |

Token sayıları gerçek bir çağrıdan ölçülmüştür (2020 Fiat Egea 1.3 Multijet, 20 arama sonucu, 20 Aralık 2026). Her çağrının kullanımı sunucu loguna (`token_girdi`, `token_cikti`) yazılır.

**1.000 kullanıcı / ay**

| Senaryo | Analiz | Arama | SerpAPI planı | LLM | Aylık toplam |
|---|---|---|---|---|---|
| Kullanıcı başına 1 analiz | 1.000 | 2.000 | Developer, 75 $ (5.000 arama) | ~2,6 $ | **~78 $** |
| Kullanıcı başına 3 analiz | 3.000 | 6.000 | Production, 150 $ (15.000 arama) | ~8 $ | **~158 $** |

Supabase ve Vercel ücretsiz katmanlarda kalınır. Maliyetin büyük kısmı SerpAPI'dir. Bu yüzden istekler `no_cache` göndermez: SerpAPI aynı sorguyu 1 saat önbellekten verir ve önbellekten gelen aramalar kotadan düşmez. Popüler araçlarda gerçek maliyet tablodakinden düşüktür.

Not: Vercel Hobby planı ticari olmayan kullanım içindir. Ürün ticarileşirse ücretli plan gerekir.

## Güvenlik ve yönetişim

**Risk sınıfı (EU AI Act).** Uygulama ikinci el araç fiyatı hakkında bilgi verir; kredi, istihdam, eğitim, temel hizmetlere erişim gibi Ek III yüksek risk alanlarından birinde karar vermez. Bu nedenle **minimal / sınırlı risk** sınıfında değerlendirilmiştir. Şeffaflık için arayüz ve rapor, sonucun yapay zeka destekli bir tahmin olduğunu ve hesaplamanın nasıl yapıldığını açıkça belirtir. (Bu bir hukuki görüş değildir.)

**KVKK.**
- Kullanıcıdan kişisel veri (ad, e-posta, hesap) alınmaz; giriş yoktur.
- Hız sınırı için IP adresi yalnızca sunucu belleğinde en çok 60 saniye tutulur, diske veya veritabanına yazılmaz.
- Çağrı logu araç bilgisi, sayılar ve token kullanımı içerir; IP, anahtar veya istem metni içermez.
- Arama özetlerinde satıcı adı veya şehir geçebilir; bunlar yalnızca isteğin süresince işlenir, saklanmaz.
- Barındırma sağlayıcısının (Vercel) erişim logları kendi politikasına tabidir.

**Kaynak sitelerin kullanım koşulları.** Uygulama sahibinden.com veya arabam.com sayfalarını açmaz ve kazımaz (scraping). Yalnızca Google'ın herkese açık arama sonucu başlık ve özetlerini SerpAPI üzerinden kullanır ve kullanıcıyı ilanın kendisine yönlendirir. Bu siteler otomatik veri toplamayı kullanım koşullarında kısıtlar; ürün ticari olarak kullanılacaksa sitelerden izin alınması veya resmi bir veri ortaklığı kurulması gerekir.

**İnsan onayı noktası.** Uygulama hiçbir işlem yapmaz (alım, satım, teklif, mesaj). Rapor yalnızca bilgi verir; kararı kullanıcı verir. Her gözlemin yanında kaynağı vardır ve "Arama kaynakları" bölümünde kullanıcı ilanı kendisi açıp doğrulayabilir.

**Teknik önlemler.**
- Girdi sunucuda doğrulanır; katalogda olmayan araç arama sorgusuna ve isteme hiç girmez.
- Talimat benzeri arama sonuçları modele gönderilmez; arama verisi ayrılmış bir blokta, kaçış karakterleriyle iletilir.
- Model yalnızca JSON şemasıyla yanıt verir; şemaya uymayan yanıt reddedilir.
- Anahtarlar yalnız sunucu ortam değişkenlerindedir; istemciye sistem istemi veya hata ayrıntısı gönderilmez.
- IP başına dakikada 5 istek sınırı.

Bilinen açıklar `eval/redteam.md` sonunda listelenmiştir.

## Sınırlamalar

- Kaynak olarak ilan sayfasının kendisi değil, Google arama özeti kullanılır; özet eski veya eksik olabilir.
- Doğrulayıcılar güvenli tarafta hata yapar: yılı veya model adı özette yazmayan gerçek ilanlar elenebilir. Yani isabet (precision) yüksek, kapsam (recall) düşük olabilir.
- Bir liste sayfasından yalnızca bir gözlem alınır.
- "1,25 milyon TL" gibi yazımlar fiyat olarak tanınmaz.
- Hız sınırı bellek içidir; sunucusuz ortamda her örnek kendi sayacını tutar.

## Proje yapısı

```
src/
  app/
    api/analyze/route.ts   API ucu: doğrulama, arama, LLM, rapor
    page.tsx, layout.tsx   Arayüz
  lib/
    validate.ts            Girdi şeması
    rate-limit.ts          Hız sınırı
    search.ts              SerpAPI
    sanitize.ts            Talimat filtresi
    prompt.ts              Sistem istemi ve veri bloğu
    llm.ts                 Sağlayıcıdan bağımsız LLM istemcisi
    schema.ts              Model çıktı şeması ve doğrulayıcılar
    stats.ts               Medyan ve aralık
    pipeline.ts            Doğrulama + rapor birleştirme
    report.ts              Markdown rapor
    supabase.ts            Katalog
tests/                     Birim ve red team testleri
eval/                      Vakalar, koşucu, sonuçlar, red team tablosu
docs/                      Kullanım senaryosu, model kartı
```

## Teknolojiler

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, zod, Supabase (PostgreSQL), SerpAPI, Gemini 3.5 Flash-Lite (OpenAI uyumlu uç), Vitest, GitHub Actions, Vercel.

## AI kullanımı

**Üründe.** Tek yapay zeka bileşeni, arama sonuçlarından fiyat gözlemlerini yapılandırılmış JSON olarak çıkaran dil modelidir (varsayılan Gemini 3.5 Flash-Lite, sıcaklık 0). Model hesaplama yapmaz, karar vermez; çıktısı kodla doğrulanır. Ayrıntılar: [docs/model_karti.md](docs/model_karti.md).

**Geliştirmede.** <!-- DOLDUR: kendi kullanımınızı dürüstçe yazın. Örnek taslak: -->
Proje geliştirilirken yapay zeka asistanlarından yararlanıldı:
- Claude (Anthropic): hocanın geri bildirimine göre API ucunun yeniden yapılandırılması (tipli çıktı, doğrulayıcılar, girdi doğrulama, hız sınırı), birim testleri, eval vakaları, red team testleri, LLM istemcisi ve bu belgelerin taslağı.
- <!-- DOLDUR: varsa diğer araçlar (ör. ilk Streamlit sürümünde kullanılanlar) -->

Üretilen kodun tamamı yerelde çalıştırıldı, testler ve gerçek aramalarla (ör. 2020 Fiat Egea 1.3 Multijet, 2024 Chevrolet Corvette Z06) denendi ve gerektiğinde düzeltildi. Tasarım kararları ve teslimin sorumluluğu proje sahibine aittir.
