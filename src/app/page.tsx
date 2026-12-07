"use client";

import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { getAllCars } from "@/lib/supabase";
import type { AnalyzeResponse, CarRow } from "@/lib/types";

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR - 1979 }, (_, i) => CURRENT_YEAR - i);

export default function HomePage() {
  const [cars, setCars] = useState<CarRow[]>([]);
  const [carsError, setCarsError] = useState<string | null>(null);

  const [marka, setMarka] = useState<string>("");
  const [model, setModel] = useState<string>("");
  const [motor, setMotor] = useState<string>("");
  const [yil, setYil] = useState<string>("");

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const rows = await getAllCars();
        if (active) {
          setCars(rows);
        }
      } catch (err) {
        if (active) {
          setCarsError(
            err instanceof Error ? err.message : "Supabase bağlantı hatası."
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const markalar = useMemo(() => {
    const set = new Set<string>();
    for (const r of cars) {
      if (r.marka) set.add(r.marka);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [cars]);

  const modeller = useMemo(() => {
    const set = new Set<string>();
    for (const r of cars) {
      if (!r.model) continue;
      if (marka && r.marka !== marka) continue;
      set.add(r.model);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [cars, marka]);

  const motorlar = useMemo(() => {
    const set = new Set<string>();
    for (const r of cars) {
      if (!r.motor) continue;
      if (marka && r.marka !== marka) continue;
      if (model && r.model !== model) continue;
      set.add(r.motor);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [cars, marka, model]);

  const isReady = Boolean(marka && model && motor && yil);

  async function handleAnalyze() {
    if (!isReady) return;
    setAnalyzing(true);
    setAnalysis(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marka,
          model,
          motor,
          yil: Number(yil),
        }),
      });
      const data: AnalyzeResponse = await res.json();
      setAnalysis(data);
    } catch (err) {
      setAnalysis({
        queries: [],
        results: [],
        warnings: [],
        answer: null,
        systemPrompt: "",
        error:
          err instanceof Error ? err.message : "İstek sırasında hata oluştu.",
      });
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-gradient-to-br from-slate-950 via-[#0d1b2a] to-slate-900 text-slate-100 px-4 py-10">
      {/* İsteğe bağlı arka plan fotoğrafı: public/bg-car.jpg eklersen saydam olarak görünür */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[url('/bg-car.jpg')] bg-cover bg-center opacity-15 mix-blend-luminosity"
      />
      {/* Canlı ışık/gradyan katmanları */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 h-80 w-[44rem] rounded-full bg-cyan-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-0 h-72 w-96 rounded-full bg-amber-400/10 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-4xl space-y-8">
        <header className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            AI Araç Fiyat Analizi
          </h1>
        </header>

        {carsError ? (
          <div className="rounded-xl border border-rose-400/30 bg-rose-950/60 backdrop-blur-md p-4 text-sm text-rose-100">
            Supabase bağlantı hatası: {carsError}
          </div>
        ) : null}

        <section className="rounded-2xl border border-white/15 bg-slate-900/65 backdrop-blur-xl shadow-2xl p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Marka
              </label>
              <select
                value={marka}
                onChange={(e) => {
                  const nextMarka = e.target.value;
                  setMarka(nextMarka);
                  const validModel =
                    model &&
                    cars.some(
                      (r) =>
                        r.model === model && (!nextMarka || r.marka === nextMarka)
                    );
                  const resolvedModel = validModel ? model : "";
                  setModel(resolvedModel);

                  const validMotor =
                    motor &&
                    cars.some(
                      (r) =>
                        r.motor === motor &&
                        (!nextMarka || r.marka === nextMarka) &&
                        (!resolvedModel || r.model === resolvedModel)
                    );
                  if (!validMotor) {
                    setMotor("");
                  }
                }}
                className="w-full rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2.5 text-sm text-slate-100 transition focus:border-amber-400 focus:outline-none"
              >
                <option value="">Seçiniz</option>
                {markalar.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Model
              </label>
              <select
                value={model}
                onChange={(e) => {
                  const nextModel = e.target.value;
                  setModel(nextModel);
                  const validMotor =
                    motor &&
                    cars.some(
                      (r) =>
                        r.motor === motor &&
                        (!marka || r.marka === marka) &&
                        (!nextModel || r.model === nextModel)
                    );
                  if (!validMotor) {
                    setMotor("");
                  }
                }}
                className="w-full rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2.5 text-sm text-slate-100 transition focus:border-amber-400 focus:outline-none"
              >
                <option value="">Seçiniz</option>
                {modeller.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Motor
              </label>
              <select
                value={motor}
                onChange={(e) => setMotor(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2.5 text-sm text-slate-100 transition focus:border-amber-400 focus:outline-none"
              >
                <option value="">Seçiniz</option>
                {motorlar.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Model yılı
              </label>
              <select
                value={yil}
                onChange={(e) => setYil(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2.5 text-sm text-slate-100 transition focus:border-amber-400 focus:outline-none"
              >
                <option value="">Seçiniz</option>
                {YEARS.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={!isReady || analyzing}
            onClick={handleAnalyze}
            className="w-full rounded-xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-400/15 transition hover:bg-amber-300 active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {analyzing ? "Analiz yapılıyor..." : "Güncel Piyasa Fiyatını Araştır"}
          </button>
        </section>

        {analysis ? (
          <section className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/15 pb-3">
              <h2 className="text-xl font-semibold text-white">
                {yil} {marka} {model} {motor}
              </h2>
              <span className="text-xs text-slate-300">
                {(analysis.results ?? []).length} benzersiz arama sonucu bulundu (ilan sayısı değildir).
              </span>
            </div>

            {(analysis.warnings ?? []).map((w, i) => (
              <div
                key={i}
                className="rounded-xl border border-amber-300/30 bg-amber-950/50 backdrop-blur-md p-3 text-xs text-amber-100"
              >
                {w}
              </div>
            ))}

            {analysis.error ? (
              <div className="rounded-xl border border-rose-400/30 bg-rose-950/60 backdrop-blur-md p-4 text-sm text-rose-100">
                {analysis.error}
              </div>
            ) : analysis.answer ? (
              <article className="rounded-2xl border border-white/15 bg-slate-900/60 backdrop-blur-xl p-6 space-y-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-amber-300 [&_h2]:mt-5 [&_h2]:mb-2 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-slate-200 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_li]:text-sm [&_li]:text-slate-200">
                <ReactMarkdown>{analysis.answer}</ReactMarkdown>
              </article>
            ) : (
              <div className="rounded-xl border border-amber-300/30 bg-amber-950/50 backdrop-blur-md p-4 text-sm text-amber-100">
                Arama sonucu bulunamadı. Gemini çağrısı yapılmadı.
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-base font-semibold text-white">Arama kaynakları</h3>
              <div className="space-y-3">
                {(analysis.results ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/15 bg-slate-900/60 backdrop-blur-md p-4 space-y-2 transition hover:border-white/25"
                  >
                    <div className="text-sm font-medium text-white">
                      [{item.id}] {item.title}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {item.snippet}
                    </p>
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs font-semibold text-amber-300 hover:text-amber-200 hover:underline"
                    >
                      Kaynağı aç →
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}