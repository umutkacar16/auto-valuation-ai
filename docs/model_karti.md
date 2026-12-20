# Model kartı

## Bileşen

| Alan | Değer |
|---|---|
| Görev | Arama sonucu başlık ve özetlerinden ikinci el araç fiyat gözlemlerini çıkarma |
| Varsayılan model | `gemini-3.5-flash-lite` (Google), OpenAI uyumlu uç üzerinden |
| Değiştirilebilir | Evet: `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` |
| Sıcaklık | 0 |
| Çıktı | JSON şeması: `gozlemler[{kaynak_id, fiyat_tl, not?}]`, `faktorler[]`, `sinirlamalar[]` |
| Eğitim / ince ayar | Yok; hazır model, sistem istemiyle kullanılır |

## Modelin yaptığı ve yapmadığı

Model **yalnızca çıkarım yapar**: hangi arama sonucunda hangi TL fiyatın hedef araca ait olduğunu söyler. Şunları **yapmaz**:

- Alt, medyan veya üst değeri hesaplamaz (kod hesaplar, `stats.ts`).
- Gözlemin geçerli olduğuna karar vermez (kod doğrular, `schema.ts`).
- Veri yetersizliğine karar vermez (en az 3 doğrulanmış gözlem kuralı koddadır).

## Girdi

- Sistem istemi: rol, araç bilgisi (katalogdan doğrulanmış), kurallar.
- Kullanıcı mesajı: en çok 20 arama sonucu (`id`, `title`, `snippet`, `date`), `<arama_sonuclari>` bloğunda; `<` karakteri kaçırılmış.
- Talimat benzeri içerik taşıyan sonuçlar modele gönderilmez.

## Doğrulama (model çıktısından sonra)

Kaynak var mı, fiyat makul mü, fiyat kaynak metinde aynen geçiyor mu, hedef yıl fiyatla aynı ilan parçasında mı, model adı eşleşiyor mu, tekrar mı, medyandan aşırı sapıyor mu. Ayrıntı: README "Nasıl çalışır".

## Değerlendirme

| Ölçüm | Sonuç | Kaynak |
|---|---|---|
| Doğrulama katmanı (ağsız eval) | 15/15, zorlayıcı 6/6 | `eval/results/2026-12-20-offline.json` |
| Canlı eval, Gemini 3.5 Flash-Lite | 14/15, zorlayıcı 6/6 (ilk sürüm 13/15, iki vaka kusuru giderildi) | `eval/results/2026-12-20-live-gemini-3.5-flash-lite.json` |
| Canlı eval, Groq `openai/gpt-oss-120b` | 14/15 (tek kayıp HTTP 429 hız sınırı) | `eval/results/2026-12-20-live-openai_gpt-oss-120b.json` |
| Red team | 10/10 saldırı engellendi | `tests/redteam.test.ts`, `eval/redteam.md` |

Gerçek aramalarla elle denemeler (20 Aralık 2026):

- **2020 Fiat Egea 1.3 Multijet:** 20 sonuçtan 10 doğrulanmış gözlem; alt 459.999 TL, medyan 757.500 TL, üst 947.500 TL. Liste sayfalarındaki 2017, 2023 ve 2024 model ilanlar ile tekrar eden bir ilan elendi.
- **2024 Chevrolet Corvette Z06:** 18 sonuçta yalnızca 2016, 2017 ve 2025 model ilanlar vardı; 0 gözlem, "veri yetersiz". Sayısal aralık üretilmedi.

## Bilinen hata türleri

- **Kaçırma:** Yılı veya model adı özette yazmayan gerçek ilanlar elenir. Model de donanım varyantlarında temkinlidir (canlı eval C03: "Dream X-Pack" ilanı "1.5 Dream" için önerilmedi). Sistem bilerek bu tarafta hata yapar.
- **Liste sayfaları:** Birden çok ilan içeren bir sonuçtan yalnızca bir gözlem alınır.
- **Biçim:** "1,25 milyon TL" gibi yazımlar tanınmaz.
- **Makul görünen sahte ilan:** Tüm alanları uyumlu ve medyana yakın fiyatlı sahte bir ilan doğrulayıcıları geçebilir.
- **Güncellik:** Google özeti eski olabilir; ilan kaldırılmış veya fiyatı değişmiş olabilir.

## Kullanım sınırları

Bilgi amaçlıdır. Ekspertiz, kredi, sigorta, vergi veya hukuki değerleme için kullanılmamalıdır. Kilometre, hasar kaydı, donanım ve kondisyon hesaba katılmaz.
