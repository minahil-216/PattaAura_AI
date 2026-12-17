"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Leaf,
  MessageCircle,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  TrendingUp,
} from "lucide-react";
import { BilingualBlock } from "./BilingualBlock";
import { CareScheduleCard } from "./CareScheduleCard";
import { buildDarazSearchUrl } from "@/lib/products";
import type { NewPlantInput } from "@/lib/storage";
import type { DiagnosisResponse, LanguageMode } from "@/lib/types";
import {
  buildDiagnosisWhatsAppMessage,
  buildWhatsAppShareUrl,
  formatProductTypeLabel,
} from "@/lib/whatsapp";

interface DiagnosisResultProps {
  diagnosis: DiagnosisResponse;
  language: LanguageMode;
  onRetry: () => void;
  onSavePlant: (plant: NewPlantInput) => void;
}

export function DiagnosisResult({
  diagnosis,
  language,
  onRetry,
  onSavePlant,
}: DiagnosisResultProps) {
  const isUrdu = language === "ur";

  const isLowConfidence =
    !diagnosis.isPlantOrLeaf ||
    diagnosis.confidence < 60 ||
    diagnosis.confidenceLevel === "low" ||
    Boolean(diagnosis.isDiagnosisUncertain);

  const confidenceBadgeClasses =
    diagnosis.confidenceLevel === "high"
      ? "bg-[#e4f3e7] text-[#1f5133] border-[#b7dcc0]"
      : diagnosis.confidenceLevel === "medium"
        ? "bg-[#fdecd8] text-[#8d491f] border-[#f4cb9f]"
        : "bg-[#fce7ec] text-[#943147] border-[#f2bbc8]";

  const confidenceLabel =
    diagnosis.confidenceLevel === "high"
      ? isUrdu
        ? "زیادہ اعتماد"
        : "High confidence"
      : diagnosis.confidenceLevel === "medium"
        ? isUrdu
          ? "درمیانہ اعتماد"
          : "Medium confidence"
        : isUrdu
          ? "کم اعتماد"
          : "Low confidence";

  const issueStatusLabel = diagnosis.isHealthy
    ? isUrdu
      ? "کوئی مسئلہ نہیں ملا"
      : "No issue detected"
    : isUrdu
      ? "مسئلہ ملا"
      : "Issue detected";

  const displayPlantName = isUrdu
    ? diagnosis.plantName.ur
    : diagnosis.plantName.en;

  const identificationScore =
    diagnosis.plantIdentification?.source === "plantnet" &&
    typeof diagnosis.plantIdentification.score === "number"
      ? diagnosis.plantIdentification.score
      : null;

  if (isLowConfidence) {
    return (
      <section className="animate-soft-fade-in rounded-[28px] border border-[#f5d0a9] bg-[#fff9f0] p-5 shadow-[0_10px_28px_rgba(180,100,45,0.08)] sm:p-7">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#fde7d2] text-[#b45b25]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-serif text-xl font-semibold text-[#783c17]">
                {isUrdu
                  ? "یقین نہیں ہے، براہِ کرم واضح تصویر اپ لوڈ کریں 📸"
                  : "Not sure, please upload a clearer photo 📸"}
              </h2>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${confidenceBadgeClasses}`}
              >
                <span dir="ltr" className="inline-block">
                  {diagnosis.confidence}%
                </span>{" "}
                · {confidenceLabel}
              </span>
            </div>

            <p
              className={`text-sm text-[#7c4d2d] ${
                isUrdu ? "leading-[2]" : "leading-relaxed"
              }`}
            >
              {isUrdu
                ? "تشخیص ابھی یقینی نہیں ہے، اس لیے کسی کھاد یا دوائی کی تصدیق نہیں کی جا سکتی۔ بہتر نتیجے کے لیے قدرتی روشنی میں پتے کے بالکل قریب سے صاف اور واضح تصویر اپ لوڈ کریں۔"
                : "Because the diagnosis is uncertain, the right product recommendation cannot be confirmed yet. Please upload a sharp close-up photo in bright, even natural light."}
            </p>

            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-[#d9754f] to-[#c96244] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-[#c86642] hover:to-[#b95539]"
            >
              <RotateCcw className="h-4 w-4" />
              {isUrdu ? "واضح تصویر اپ لوڈ کریں" : "Upload Clearer Photo"}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const whatsappShareUrl = buildWhatsAppShareUrl(
    buildDiagnosisWhatsAppMessage(diagnosis, language)
  );

  return (
    <div className="animate-soft-fade-in space-y-5">
      {/* Header + Condition Highlight Card */}
      <section className="rounded-[28px] border border-[#d6e7d9] bg-white/95 p-5 shadow-[0_12px_34px_rgba(45,90,63,0.06)] sm:p-7">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#3a7051]">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#e5f3e8] text-[#2d6244]">
              <Leaf className="h-3.5 w-3.5" />
            </span>
            <span>{isUrdu ? "شناخت شدہ پودا" : "Identified Plant"}</span>
          </div>
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#1e3d2b] sm:text-3xl">
            {displayPlantName}
            {identificationScore !== null && (
              <>
                {" · "}
                <span dir="ltr" className="inline-block">
                  {identificationScore}%
                </span>
              </>
            )}
          </h2>
        </div>

        {/* Highlighted Condition Card */}
        <div className="mt-5 rounded-3xl border border-[#cce3d0] bg-gradient-to-br from-[#eff8f0] to-[#f8fcf6] p-4 sm:p-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-[#27543a]">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#35684b] shadow-sm">
                <Stethoscope className="h-4 w-4" />
              </div>
              <h3 className="font-serif text-base font-semibold">
                {isUrdu ? "بیماری یا حالت 🩺" : "Condition 🩺"}
              </h3>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${confidenceBadgeClasses}`}
            >
              {diagnosis.isHealthy ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" />
              )}
              <span>
                <span dir="ltr" className="inline-block">
                  {diagnosis.confidence}%
                </span>{" "}
                · {confidenceLabel} · {issueStatusLabel}
              </span>
            </span>
          </div>
          <BilingualBlock
            text={diagnosis.diseaseOrCondition}
            mode={language}
            className="text-sm font-medium text-[#213328] sm:text-base"
          />
        </div>
      </section>

      {/* Treatment Card */}
      <section className="rounded-[28px] border border-[#d6e7d9] bg-white/95 p-5 shadow-[0_10px_28px_rgba(45,90,63,0.05)] sm:p-7">
        <div className="mb-3 flex items-center gap-2.5 text-[#27543a]">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#e7f4ea] text-[#2e6345]">
            <Sparkles className="h-4 w-4" />
          </div>
          <h3 className="font-serif text-lg font-semibold text-[#1e3d2b]">
            {isUrdu ? "علاج اور دیکھ بھال 💚" : "Treatment 💚"}
          </h3>
        </div>
        <BilingualBlock
          text={diagnosis.treatment}
          mode={language}
          className="text-sm text-[#2b4234] sm:text-base"
        />
      </section>

      {/* Recommended Products Card */}
      {diagnosis.fertilizerOrMedicine.length > 0 ? (
        <section className="rounded-[28px] border border-[#f2d6c6] bg-white/95 p-5 shadow-[0_10px_28px_rgba(180,100,60,0.06)] sm:p-7">
          <div className="mb-4 flex items-center gap-2.5 text-[#7a3f26]">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#fde9dc] text-[#c2633e]">
              <FlaskConical className="h-4 w-4" />
            </div>
            <h3 className="font-serif text-lg font-semibold text-[#1e3d2b]">
              {isUrdu
                ? "تجویز کردہ مصنوعات 🧪"
                : "Recommended Products 🧪"}
            </h3>
          </div>

          <div className="space-y-3">
            {diagnosis.fertilizerOrMedicine.map((item) => {
              const darazUrl = buildDarazSearchUrl(item.darazKeyword);
              const productName = isUrdu ? item.name.ur : item.name.en;
              const productUse = isUrdu ? item.use.ur : item.use.en;
              const productReason = isUrdu ? item.reason.ur : item.reason.en;
              const showDistinctReason =
                productReason.trim().toLowerCase() !==
                productUse.trim().toLowerCase();
              const categoryBadgeClasses =
                item.type === "fertilizer"
                  ? "border-[#b7dcc0] bg-[#e4f3e7] text-[#1f5133]"
                  : item.type === "fungicide"
                    ? "border-[#f4cb9f] bg-[#fdecd8] text-[#8d491f]"
                    : "border-[#f5d2dc] bg-[#fff1f4] text-[#8a3f54]";

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-3xl border border-[#f2dfd4] bg-[#fffaf5] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#1e3d2b]">
                        {productName}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${categoryBadgeClasses}`}
                      >
                        {formatProductTypeLabel(item.type, language)}
                      </span>
                    </div>
                    <p
                      className={`text-sm text-[#3b5244] ${
                        isUrdu ? "leading-[2]" : "leading-relaxed"
                      }`}
                    >
                      {productUse}
                    </p>
                    {showDistinctReason && (
                      <BilingualBlock
                        text={item.reason}
                        mode={language}
                        className="text-xs text-[#5b7163]"
                      />
                    )}
                  </div>

                  <a
                    href={darazUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#d9754f] to-[#c96244] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-[#c86642] hover:to-[#b95539] hover:shadow"
                  >
                    <span>
                      {isUrdu
                        ? "دراز پاکستان پر تلاش کریں"
                        : "Search on Daraz Pakistan"}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-xs text-[#6a7d70]">
            {isUrdu
              ? "خوراک، استعمال کے طریقے اور حفاظتی تدابیر کے لیے پروڈکٹ کے پیکٹ پر دی گئی ہدایات پر عمل کریں۔ دراز پر دستیابی اور قیمتیں بدل سکتی ہیں۔"
              : "Always follow the product package label for dosage, instructions, and safety precautions. Availability and prices on Daraz can change."}
          </p>
        </section>
      ) : (
        <section className="rounded-[28px] border border-[#dceadf] bg-white/95 p-5 shadow-[0_10px_28px_rgba(45,90,63,0.05)] sm:p-7">
          <div className="mb-2 flex items-center gap-2.5 text-[#27543a]">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#e7f4ea] text-[#2e6345]">
              <FlaskConical className="h-4 w-4" />
            </div>
            <h3 className="font-serif text-lg font-semibold text-[#1e3d2b]">
              {isUrdu
                ? "کھاد یا دوائی کی ضرورت 🧪"
                : "Product Recommendation 🧪"}
            </h3>
          </div>
          <p
            className={`text-sm text-[#3b5244] ${
              isUrdu ? "leading-[2]" : "leading-relaxed"
            }`}
          >
            {diagnosis.isHealthy
              ? isUrdu
                ? "پودا صحت مند نظر آ رہا ہے، اس لیے اس وقت کسی کھاد، فنجی سائیڈ یا کیڑے مار دوائی کی ضرورت نہیں ہے۔"
                : "Your plant looks healthy, so no fertilizer, fungicide, or insecticide is needed right now."
              : isUrdu
                ? "اس حالت کے لیے کسی کھاد یا کیمیکل اسپرے کی ضرورت نہیں ہے۔ اوپر دی گئی دیکھ بھال کی ہدایات پر عمل کریں۔"
                : "No fertilizer or chemical product is recommended for this issue right now. Follow the care guidance above."}
          </p>
        </section>
      )}

      {/* What Will Improve Card */}
      <section className="rounded-[28px] border border-[#f3d4de] bg-white/95 p-5 shadow-[0_10px_28px_rgba(160,80,105,0.06)] sm:p-7">
        <div className="mb-3 flex items-center gap-2.5 text-[#8a3f54]">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#fde9ef] text-[#b4506c]">
            <TrendingUp className="h-4 w-4" />
          </div>
          <h3 className="font-serif text-lg font-semibold text-[#1e3d2b]">
            {isUrdu ? "کیا بہتر ہوگا 🌸" : "What Will Improve 🌸"}
          </h3>
        </div>
        <BilingualBlock
          text={diagnosis.whatWillImprove}
          mode={language}
          className="text-sm text-[#2b4234] sm:text-base"
        />

        <div className="mt-5 flex flex-wrap items-center justify-end border-t border-[#f4e6ea] pt-4">
          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#2b7a52] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#216341] hover:shadow"
          >
            <MessageCircle className="h-4 w-4" />
            <span>
              {isUrdu ? "واٹس ایپ پر شیئر کریں" : "Share on WhatsApp"}
            </span>
          </a>
        </div>
      </section>

      <CareScheduleCard
        initialPlantName={displayPlantName}
        language={language}
        onSavePlant={onSavePlant}
      />
    </div>
  );
}
