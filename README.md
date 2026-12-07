# 🚗 Auto Valuation AI — Yapay Zeka Destekli İkinci El Araç Fiyat Analizi

Türkiye ikinci el otomobil piyasasındaki güncel ilan verilerini gerçek zamanlı olarak tarayan, ayrıştıran ve üretken yapay zeka (LLM) ile istatistiksel piyasa değerlemesi sunan web uygulaması.

> **Canlı Demo:** [https://auto-valuation-ai.vercel.app]

---

## 🎯 Projenin Amacı ve Çözülen Problem

İkinci el araç piyasasında fiyatlar; marka, model, motor hacmi, model yılı ve dönemsel piyasa dalgalanmalarına göre hızla değişmektedir. Tekil ilanlara bakarak gerçekçi bir piyasa aralığı belirlemek zaman alıcı ve yanıltıcı olabilir.

**Auto Valuation AI**, kullanıcının seçtiği araç kriterlerine göre güncel ilan kaynaklarından veri toplayarak (RAG / Retrieval-Augmented Generation yaklaşımıyla) halüsinasyonsuz, doğrudan kaynak referanslı (`[S1]`, `[S2]` vb.) bir piyasa analizi raporu oluşturur.

---

## ⚙️ Sistem Mimarisi ve Çalışma Akışı

1. **Veri Katmanı (Supabase / PostgreSQL):** Uygulama açılışında `arabalar` tablosundan marka, model ve motor kataloğu çekilerek dinamik filtreleme sunulur.
2. **Gerçek Zamanlı Arama Katmanı (SerpAPI):** Kullanıcının seçtiği `Yıl + Marka + Model + Motor` kombinasyonu için Türkiye ilan platformları (`sahibinden.com`, `arabam.com`) üzerinde hedefli arama sorguları çalıştırılır ve mükerrer kayıtlar temizlenir.
3. **Yapay Zeka Analiz Katmanı (Google Gemini API):** Toplanan arama sonuçları sıkı doğrulama kuralları içeren sistem talimatıyla modele iletilir. Model; yalnızca kanıtlı fiyat gözlemlerini kullanarak alt/üst fiyat aralığını, medyan değeri ve fiyatı etkileyen faktörleri Türkçe Markdown raporu olarak üretir.

---

## 🛠️ Kullanılan Teknolojiler

* **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS
* **Backend / API:** Next.js Route Handlers (`/api/analyze`), Otomatik Retry (503 Yoğunluk Koruması)
* **Veritabanı:** Supabase (PostgreSQL)
* **Dış Veri ve Arama:** SerpAPI (Google Search Engine)
* **Yapay Zeka:** Google GenAI SDK (`gemini-3.5-flash-lite`)
* **Deployment:** Vercel

---

## 📂 Proje Dizin Yapısı

```text
├── src/
│   ├── app/
│   │   ├── api/analyze/route.ts   # SerpAPI arama & Gemini analiz uç noktası
│   │   ├── globals.css            # Global stiller
│   │   ├── layout.tsx             # Ana sayfa düzeni ve metadata
│   │   └── page.tsx               # Kullanıcı arayüzü ve filtreleme mantığı
│   └── lib/
│       ├── supabase.ts            # Supabase istemcisi ve araç kataloğu sorguları
│       └── types.ts               # TypeScript tip tanımlamaları
├── public/                        # Statik varlıklar
└── package.json
