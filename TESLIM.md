# Teslim özeti

- **Proje:** Auto Valuation AI
- **Öğrenci:** <!-- DOLDUR: ad soyad, numara -->
- **Depo:** https://github.com/sektor-kampuste-git/auto-valuation-ai (`main`)
- **Canlı demo:** https://auto-valuation-ai.vercel.app
- **Demo videosu:** <!-- DOLDUR: bağlantı (en çok 2 dk 30 sn) -->

## Zorunlu bileşenler

| # | Bileşen | Durum | Nerede |
|---|---|---|---|
| 1 | Tipli çıktı + doğrulayıcılar | Var | `src/lib/schema.ts` (zod şeması, 7 doğrulayıcı + aykırı değer filtresi); `tests/schema.test.ts` |
| 2 | RAG, kaynak atıflı | Var | `src/lib/search.ts` arama; her gözlem `kaynak_id` taşır ve kaynak metne karşı doğrulanır; çağrı logu `src/app/api/analyze/route.ts` |
| 3 | Deploy + secret'lar env'de | Var | Vercel; `.env.example`; anahtarlar yalnız sunucuda |
| 4 | Eval ≥15 (≥5 zorlayıcı), koşucu, tarihli sonuç, red team ≥8 | Var | `eval/cases.json` (15 vaka, 6 zorlayıcı), `eval/run-eval.ts`, `eval/results/`, `eval/redteam.md` (10 saldırı) |
| 5 | Maliyet tablosu | Var | README "Maliyet" |
| 6 | Güvenlik / yönetişim | Var | README "Güvenlik ve yönetişim" (EU AI Act, KVKK, kullanım koşulları, insan onayı); `tests/redteam.test.ts` |
| 7 | Sağlayıcıdan bağımsız istemci | Var | `src/lib/llm.ts` (OpenAI uyumlu, `LLM_*` değişkenleri); `tests/llm.test.ts`; canlı eval Gemini 14/15, Groq gpt-oss-120b 14/15 |
| 8 | README "AI kullanımı" | Var | README son bölüm |

## Geri bildirim maddeleri

| # | Madde | Yapılan |
|---|---|---|
| 1 | Tipli çıktı | Model JSON şemasıyla yanıt verir, zod ile doğrulanır |
| 2 | Aralığı kodla hesapla | Model yalnız `{kaynak_id, fiyat_tl}` çıkarır; `stats.ts` hesaplar |
| 3 | Girdiyi sunucuda doğrula | `validate.ts` + Supabase katalog kontrolü (`carExists`) |
| 4 | Ucu koru, yanıtı sadeleştir | Hız sınırı; `systemPrompt` ve `err.message` yanıttan çıkarıldı |
| 5 | Sağlayıcıdan bağımsız istemci | `@google/genai` kaldırıldı; OpenAI uyumlu `fetch` istemcisi |
| 6 | `.env.example` | Eklendi; `.gitignore` içinde `!.env.example` |
| 7 | Eval, test, CI | 15 vaka (ağsız + iki sağlayıcıda canlı), 59 birim testi (10 red team dahil), GitHub Actions |
| 8 | README | Kurulum, maliyet, yönetişim, AI kullanımı, `docs/` |
| 9 | Şablon izleri | `layout.tsx` başlığı ve `lang="tr"`; örnek SVG'ler ve emojiler kaldırıldı; "halüsinasyonsuz" iddiası ölçümle değiştirildi |

## Çalıştırma

```bash
npm install
cp .env.example .env.local   # anahtarları doldurun
npm run dev
npm test
npm run eval
```
