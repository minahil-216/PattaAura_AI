"use client";

import { useEffect, useState } from "react";
import { Info, Leaf } from "lucide-react";
import { DiagnosisResult } from "@/components/DiagnosisResult";
import { ImageUploader } from "@/components/ImageUploader";
import { MyPlantsSection } from "@/components/MyPlantsSection";
import {
  getCachedDiagnosis,
  hashImageDataUrl,
  setCachedDiagnosis,
} from "@/lib/analysisCache";
import {
  addSavedPlant,
  getSavedPlants,
  markPlantWateredToday,
  removeSavedPlant,
  type NewPlantInput,
} from "@/lib/storage";
import type {
  CompressedImageResult,
  DiagnosisResponse,
  LanguageMode,
  PlantIdentification,
  SavedPlant,
} from "@/lib/types";

const LANGUAGE_STORAGE_KEY = "pattaaura_language";

export default function HomePage() {
  const [language, setLanguage] = useState<LanguageMode>("en");
  const [compressedImage, setCompressedImage] =
    useState<CompressedImageResult | null>(null);
  const [plantName, setPlantName] = useState("");
  const [diagnosis, setDiagnosis] = useState<DiagnosisResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isBusyError, setIsBusyError] = useState(false);
  const [busyPlantIdentification, setBusyPlantIdentification] =
    useState<PlantIdentification | null>(null);
  const [savedPlants, setSavedPlants] = useState<SavedPlant[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === "en" || saved === "ur") {
        setLanguage(saved);
      }
    } catch {
      // Fall back to English without crashing if browser storage is blocked
    }
    setSavedPlants(getSavedPlants());
  }, []);

  useEffect(() => {
    document.documentElement.dir = language === "ur" ? "rtl" : "ltr";
    document.documentElement.lang = language === "ur" ? "ur" : "en";
  }, [language]);

  function handleSavePlant(plant: NewPlantInput) {
    setSavedPlants(addSavedPlant(plant));
  }

  function handleWateredToday(plantId: string) {
    setSavedPlants(markPlantWateredToday(plantId));
  }

  function handleRemovePlant(plantId: string) {
    setSavedPlants(removeSavedPlant(plantId));
  }

  function handleLanguageChange(nextLanguage: LanguageMode) {
    setLanguage(nextLanguage);
    document.documentElement.dir = nextLanguage === "ur" ? "rtl" : "ltr";
    document.documentElement.lang = nextLanguage === "ur" ? "ur" : "en";
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
    } catch {
      // Ignore localStorage write issues
    }
  }

  function handleImageReady(result: CompressedImageResult | null) {
    setCompressedImage(result);
    setDiagnosis(null);
    setError(null);
    setIsBusyError(false);
    setBusyPlantIdentification(null);
  }

  async function handleAnalyze() {
    if (!compressedImage) return;

    setError(null);
    setIsBusyError(false);
    setBusyPlantIdentification(null);

    const imageHash = await hashImageDataUrl(compressedImage.dataUrl);
    const cached = getCachedDiagnosis(imageHash, plantName, language);
    if (cached) {
      setDiagnosis(cached);
      return;
    }

    setIsAnalyzing(true);
    setDiagnosis(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Language": language,
        },
        body: JSON.stringify({
          imageDataUrl: compressedImage.dataUrl,
          plantName: plantName.trim() || undefined,
          language,
        }),
      });

      const rawText = await response.text();
      let data: {
        diagnosis?: DiagnosisResponse;
        plantIdentification?: PlantIdentification;
        error?: string;
        errorCode?: string;
      } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          data = {};
        }
      }

      if (response.status === 413 || data.errorCode === "PAYLOAD_TOO_LARGE") {
        throw new Error(
          language === "ur"
            ? data.error && /[\u0600-\u06FF]/.test(data.error)
              ? data.error
              : "یہ تصویر تجزیے کے لیے بہت بڑی ہے۔ براہِ کرم کوئی دوسری تصویر آزمائیں۔"
            : data.error ||
                "This photo is too large to analyze. Please try a different photo."
        );
      }

      if (
        data.errorCode === "AI_SERVICE_BUSY" ||
        response.status === 503 ||
        response.status === 429
      ) {
        setBusyPlantIdentification(
          data.plantIdentification?.source === "plantnet" &&
            data.plantIdentification.name
            ? data.plantIdentification
            : null
        );
        setIsBusyError(true);
        return;
      }

      if (!response.ok || !data.diagnosis) {
        throw new Error(
          language === "ur"
            ? data.error && /[\u0600-\u06FF]/.test(data.error)
              ? data.error
              : "تصویر کا تجزیہ نہیں ہو سکا۔"
            : data.error || "Failed to analyze the photo."
        );
      }

      setCachedDiagnosis(imageHash, plantName, language, data.diagnosis);
      setDiagnosis(data.diagnosis);
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "";
      setError(
        language === "ur"
          ? rawMessage && /[\u0600-\u06FF]/.test(rawMessage)
            ? rawMessage
            : "کچھ مسئلہ پیش آیا۔ براہِ کرم دوبارہ کوشش کریں۔"
          : rawMessage || "Something went wrong. Please retry."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  const isUrdu = language === "ur";
  const displayedError = isBusyError
    ? isUrdu
      ? "اے آئی سروس اس وقت مصروف ہے، براہِ کرم چند منٹ بعد دوبارہ کوشش کریں۔"
      : "The AI service is busy right now, please try again in a few minutes."
    : error;

  return (
    <div
      dir={isUrdu ? "rtl" : "ltr"}
      lang={isUrdu ? "ur" : "en"}
      className={`relative min-h-screen overflow-hidden ${isUrdu ? "font-urdu" : ""}`}
    >
      {/* Soft decorative leaf & blossom blobs in the background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="animate-gentle-float absolute -left-20 -top-16 h-72 w-72 rounded-[60%_40%_55%_45%/45%_55%_45%_55%] bg-[#d9ecdc]/70 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute -right-20 top-24 h-64 w-64 rounded-[45%_55%_40%_60%/55%_45%_55%_45%] bg-[#fde4d6]/70 blur-3xl sm:h-80 sm:w-80" />
        <div className="absolute -left-14 bottom-16 h-64 w-64 rounded-[55%_45%_60%_40%/40%_60%_45%_55%] bg-[#f9dde4]/65 blur-3xl sm:h-80 sm:w-80" />
        <div className="animate-gentle-float absolute -bottom-20 right-4 h-72 w-72 rounded-[50%_50%_40%_60%/55%_45%_60%_40%] bg-[#dcefe0]/70 blur-3xl sm:h-96 sm:w-96" />

        <svg
          className="absolute right-6 top-6 h-24 w-24 text-[#cbe4cf]/55 sm:right-12 sm:top-10 sm:h-32 sm:w-32"
          viewBox="0 0 120 120"
          fill="currentColor"
        >
          <path d="M96 18C62 18 34 40 32 76C32 82 34 88 38 92C44 96 52 98 60 98C86 98 102 72 102 32C102 25 100 18 96 18Z" />
        </svg>
        <svg
          className="absolute bottom-12 left-4 h-20 w-20 -rotate-45 text-[#f7d7df]/55 sm:left-10 sm:h-28 sm:w-28"
          viewBox="0 0 120 120"
          fill="currentColor"
        >
          <path d="M96 18C62 18 34 40 32 76C32 82 34 88 38 92C44 96 52 98 60 98C86 98 102 72 102 32C102 25 100 18 96 18Z" />
        </svg>
      </div>

      <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-5 sm:px-6 sm:py-10">
        <header className="mb-6 space-y-3 sm:mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#f5d2dc] bg-[#fff3f6]/90 px-3.5 py-1 text-xs font-medium text-[#8a3f54] shadow-sm">
              {isUrdu
                ? "السلام علیکم، پودوں کے دوست 🌿"
                : "Hello, plant friend 🌿"}
            </span>

            <div
              className="inline-flex rounded-full border border-[#cfe3d3] bg-white/90 p-1 text-xs font-semibold shadow-sm"
              role="group"
              aria-label={isUrdu ? "زبان کا انتخاب" : "Language toggle"}
            >
              {(
                [
                  { id: "en", label: "English" },
                  { id: "ur", label: "اردو" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  lang={option.id}
                  onClick={() => handleLanguageChange(option.id)}
                  className={`min-h-[44px] rounded-full px-4 py-2 transition-all duration-200 ${
                    option.id === "en" ? "font-latin-ui" : "font-urdu leading-[2]"
                  } ${
                    language === option.id
                      ? "bg-[#35684b] text-white shadow-sm"
                      : "text-[#425c4b] hover:bg-[#eef7ef] hover:text-[#1f3b2a]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-[28px] border border-[#dceadf] bg-white/85 px-4 py-3.5 shadow-[0_10px_28px_rgba(45,90,63,0.06)] backdrop-blur-sm sm:px-5 sm:py-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#f6d5c1] bg-gradient-to-br from-[#dff0e3] via-[#eaf6ec] to-[#fde9dc] text-[#2f6345] shadow-sm">
              <Leaf className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-2xl font-semibold tracking-tight text-[#1e3d2b] sm:text-3xl">
                {isUrdu ? "پتہ اورا اے آئی 🌱" : "PattaAura AI 🌱"}
              </h1>
              <p className="text-xs text-[#4f6858] sm:text-sm">
                {isUrdu
                  ? "پودوں اور پتوں کی صحت کے لیے آسان اور پُرسکون اے آئی رہنمائی"
                  : "Cozy AI care for happy leaves and thriving little gardens"}
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 space-y-6">
          <ImageUploader
            language={language}
            isAnalyzing={isAnalyzing}
            compressedImage={compressedImage}
            plantName={plantName}
            onPlantNameChange={setPlantName}
            onImageReady={handleImageReady}
            onAnalyze={handleAnalyze}
          />

          {isBusyError && busyPlantIdentification ? (
            <section className="animate-soft-fade-in rounded-[28px] border border-[#d6e7d9] bg-white/95 p-5 shadow-[0_12px_34px_rgba(45,90,63,0.06)] sm:p-7">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#3a7051]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#e5f3e8] text-[#2d6244]">
                    <Leaf className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    {isUrdu ? "شناخت شدہ پودا" : "Identified Plant"}
                  </span>
                </div>
                <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#1e3d2b] sm:text-3xl">
                  {busyPlantIdentification.name}
                  {typeof busyPlantIdentification.score === "number" && (
                    <>
                      {" · "}
                      <span dir="ltr" className="inline-block">
                        {busyPlantIdentification.score}%
                      </span>
                    </>
                  )}
                </h2>
              </div>

              <div className="mt-4 rounded-2xl border border-[#f3c6cf] bg-[#fff2f4] px-4 py-3 text-sm text-[#8e2a3f]">
                <p>{displayedError}</p>
              </div>
            </section>
          ) : (
            displayedError && (
              <div className="animate-soft-fade-in rounded-3xl border border-[#f3c6cf] bg-[#fff2f4] px-5 py-4 text-sm text-[#8e2a3f] shadow-sm">
                <p>{displayedError}</p>
              </div>
            )
          )}

          {diagnosis && (
            <DiagnosisResult
              diagnosis={diagnosis}
              language={language}
              onRetry={() => handleImageReady(null)}
              onSavePlant={handleSavePlant}
            />
          )}

          <MyPlantsSection
            plants={savedPlants}
            language={language}
            onWateredToday={handleWateredToday}
            onRemovePlant={handleRemovePlant}
          />
        </main>

        <footer
          className={`mt-8 rounded-3xl border border-[#dceadf] bg-white/80 px-5 py-4 text-xs text-[#4f6858] shadow-sm ${
            isUrdu ? "leading-[2]" : "leading-relaxed"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#498060]" />
            <p>
              {isUrdu ? (
                <>
                  <strong>وضاحت:</strong> پتہ اورا اے آئی صرف مصنوعی ذہانت پر
                  مبنی مشورہ فراہم کرتا ہے۔ یہ صرف معلومات کے لیے ہے اور کسی
                  ماہرِ زراعت یا نباتات کے مشورے کا متبادل نہیں ہے۔
                </>
              ) : (
                <>
                  <strong>Disclaimer:</strong> PattaAura AI provides
                  AI-generated suggestions for informational purposes only. This
                  is only advice and not a substitute for a professional
                  botanist or agricultural expert.
                </>
              )}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
