"use client";

import { useState } from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  CalendarDays,
  Check,
  CloudRain,
  Droplets,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { formatScheduleDayLabel, formatShortDate } from "@/lib/dateFormat";
import type { NewPlantInput } from "@/lib/storage";
import { fetchSevenDayCareSchedule } from "@/lib/weather";
import type {
  CareScheduleResult,
  DiseaseRiskSummary,
  LanguageMode,
} from "@/lib/types";

interface CareScheduleCardProps {
  initialPlantName: string;
  language: LanguageMode;
  onSavePlant: (plant: NewPlantInput) => void;
}

type CardStep = "ask" | "declined" | "form" | "ready";

export function CareScheduleCard({
  initialPlantName,
  language,
  onSavePlant,
}: CareScheduleCardProps) {
  const isUrdu = language === "ur";

  const [step, setStep] = useState<CardStep>("ask");
  const [plantName, setPlantName] = useState(initialPlantName);
  const [city, setCity] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<CareScheduleResult | null>(null);
  const [hasSaved, setHasSaved] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!plantName.trim()) {
      setError(
        isUrdu
          ? "براہِ کرم پودے کا نام لکھیں۔"
          : "Please enter a plant name."
      );
      return;
    }
    if (!city.trim()) {
      setError(
        isUrdu
          ? "براہِ کرم اپنے شہر کا نام لکھیں۔"
          : "Please enter your city name."
      );
      return;
    }

    try {
      setIsLoading(true);
      const result = await fetchSevenDayCareSchedule(plantName, city, language);
      setSchedule(result);
      setHasSaved(false);
      setStep("ready");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isUrdu
            ? "شیڈول نہیں بن سکا۔ براہِ کرم دوبارہ کوشش کریں۔"
            : "Could not create schedule. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSavePlant() {
    if (!schedule || hasSaved) return;
    onSavePlant({
      plantName: schedule.plantName,
      city: schedule.cityLabel,
      latitude: schedule.latitude,
      longitude: schedule.longitude,
      wateringIntervalDays: schedule.wateringIntervalDays,
      lastWateredDate: null,
    });
    setHasSaved(true);
  }

  if (step === "ask") {
    return (
      <section className="rounded-[28px] border border-[#cfe5d3] bg-gradient-to-br from-[#f2faf3] via-[#f7fbf5] to-[#fff6ef] p-5 shadow-[0_10px_28px_rgba(45,90,63,0.05)] sm:p-7">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#35684b] text-white shadow-sm">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1e3d2b] sm:text-xl">
                {isUrdu
                  ? "کیا آپ 7 دن کا دیکھ بھال کا شیڈول چاہتے ہیں؟ 🌦️"
                  : "Do you want a 7-day care schedule? 🌦️"}
              </h3>
              <p className="mt-1 text-sm text-[#4f6858]">
                {isUrdu
                  ? "ہم آپ کے شہر کے 7 دن کے موسم کا جائزہ لے کر بارش والے دن خودکار طریقے سے چھوڑ کر پانی دینے کا شیڈول بنائیں گے۔"
                  : "We will check your city's 7-day forecast and automatically skip rainy days."}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep("form")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-[#d9754f] to-[#c96244] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-[#c86642] hover:to-[#b95539] hover:shadow"
              >
                <Check className="h-4 w-4" />
                {isUrdu ? "جی ہاں، شیڈول بنائیں" : "Yes, create schedule"}
              </button>
              <button
                type="button"
                onClick={() => setStep("declined")}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#c8decb] bg-white px-5 py-2.5 text-sm font-medium text-[#425c4b] transition hover:border-[#9ec2a5] hover:text-[#1e3d2b]"
              >
                {isUrdu ? "نہیں، شکریہ" : "No, thanks"}
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (step === "declined") {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#dceadf] bg-white/85 px-5 py-3.5 text-xs text-[#4f6858]">
        <span>
          {isUrdu
            ? "کوئی بات نہیں — آپ جب چاہیں 7 دن کا دیکھ بھال کا شیڈول بنا سکتے ہیں۔"
            : "No problem — you can create a 7-day care schedule anytime."}
        </span>
        <button
          type="button"
          onClick={() => setStep("form")}
          className="inline-flex min-h-[44px] items-center rounded-full border border-[#cde3d2] bg-[#eff8f1] px-4 py-2 font-semibold text-[#27543a] transition hover:bg-[#e1f2e5]"
        >
          {isUrdu ? "شیڈول بنائیں" : "Create schedule"}
        </button>
      </section>
    );
  }

  if (step === "form") {
    return (
      <section className="animate-soft-fade-in rounded-[28px] border border-[#d6e7d9] bg-white/95 p-5 shadow-[0_10px_28px_rgba(45,90,63,0.05)] sm:p-7">
        <div className="mb-4 flex items-center gap-2.5 text-[#27543a]">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#e7f4ea]">
            <CalendarDays className="h-4 w-4" />
          </div>
          <h3 className="font-serif text-lg font-semibold text-[#1e3d2b]">
            {isUrdu
              ? "7 دن کا دیکھ بھال کا شیڈول بنائیں 🗓️"
              : "Set Up Your 7-Day Care Schedule 🗓️"}
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="schedule-plant-name"
                className="block text-sm font-medium text-[#27543a]"
              >
                {isUrdu ? "پودے کا نام" : "Plant name"}
              </label>
              <input
                id="schedule-plant-name"
                type="text"
                value={plantName}
                onChange={(e) => setPlantName(e.target.value)}
                disabled={isLoading}
                placeholder={isUrdu ? "مثلاً ٹماٹر، گلاب" : "e.g. Tomato, Rose"}
                className="min-h-[44px] w-full rounded-2xl border border-[#cde0d1] bg-[#fffdf9] px-4 py-2.5 text-sm text-[#213328] placeholder:text-[#7c9284] transition focus:border-[#35684b] focus:outline-none focus:ring-2 focus:ring-[#88b996]/30"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="schedule-city"
                className="block text-sm font-medium text-[#27543a]"
              >
                {isUrdu ? "شہر" : "City"}
              </label>
              <input
                id="schedule-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                disabled={isLoading}
                placeholder={
                  isUrdu
                    ? "مثلاً لاہور، کراچی، اسلام آباد"
                    : "e.g. Lahore, Karachi, Islamabad"
                }
                className="min-h-[44px] w-full rounded-2xl border border-[#cde0d1] bg-[#fffdf9] px-4 py-2.5 text-sm text-[#213328] placeholder:text-[#7c9284] transition focus:border-[#35684b] focus:outline-none focus:ring-2 focus:ring-[#88b996]/30"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-2xl border border-[#f3c6cf] bg-[#fff2f4] px-4 py-3 text-sm text-[#8e2a3f]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#d9754f] to-[#c96244] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-[#c86642] hover:to-[#b95539] hover:shadow disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {isUrdu
                      ? "موسم چیک کیا جا رہا ہے..."
                      : "Checking forecast..."}
                  </span>
                </>
              ) : (
                <span>
                  {isUrdu ? "7 دن کا شیڈول دیکھیں" : "Get 7-Day Schedule"}
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => setStep(schedule ? "ready" : "ask")}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#dceadf] bg-[#fafcf8] px-5 py-2 text-sm font-medium text-[#4f6858] transition hover:text-[#1e3d2b]"
            >
              {isUrdu ? "واپس" : "Cancel"}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="animate-soft-fade-in rounded-[28px] border border-[#d6e7d9] bg-white/95 p-5 shadow-[0_12px_34px_rgba(45,90,63,0.06)] sm:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[#e8f0e8] pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#3a7051]">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#e5f3e8] text-[#2d6244]">
              <CalendarDays className="h-3.5 w-3.5" />
            </span>
            <span>
              {isUrdu ? "7 دن کا پانی دینے کا شیڈول" : "7-Day Watering Schedule"}
            </span>
          </div>
          <h3 className="font-serif text-xl font-semibold text-[#1e3d2b]">
            {schedule?.plantName} 🗓️
          </h3>
          <p className="inline-flex items-center gap-1.5 text-xs text-[#4f6858]">
            <MapPin className="h-3.5 w-3.5 text-[#3a7051]" />
            <span>{schedule?.cityLabel}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setStep("form");
          }}
          className="inline-flex min-h-[44px] items-center rounded-full border border-[#cde0d1] bg-[#f7faf5] px-4 py-2 text-xs font-semibold text-[#27543a] transition hover:bg-[#eaf4ec]"
        >
          {isUrdu ? "پودا یا شہر تبدیل کریں" : "Edit plant / city"}
        </button>
      </div>

      <div className="space-y-2.5">
        {schedule?.days.map((day, idx) => {
          const badge =
            day.action === "water"
              ? {
                  classes: "border-[#b7dcc0] bg-[#e4f3e7] text-[#1f5133]",
                  icon: <Droplets className="h-3.5 w-3.5" />,
                  label: isUrdu ? "پانی دیں" : "Water Plant",
                }
              : day.action === "skip_rain"
                ? {
                    classes: "border-[#bce0f2] bg-[#e8f5fc] text-[#1c516b]",
                    icon: <CloudRain className="h-3.5 w-3.5" />,
                    label: isUrdu
                      ? "بارش — پانی نہ دیں"
                      : "Skip — Rain Expected",
                  }
                : {
                    classes: "border-[#e5e9e2] bg-[#f5f7f2] text-[#4f6858]",
                    icon: <Sun className="h-3.5 w-3.5" />,
                    label: isUrdu ? "مٹی چیک کریں" : "Check Soil",
                  };

          return (
            <div
              key={day.date}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5efe6] bg-[#fafcf8] px-4 py-3"
            >
              <div className="min-w-[130px]">
                <p className="text-sm font-semibold text-[#1e3d2b]">
                  {formatScheduleDayLabel(day.date, idx, language)}
                </p>
                <p className="text-xs text-[#607668]">
                  {formatShortDate(day.date, language)}
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs text-[#425c4b]">
                {day.tempMaxC !== null && (
                  <span className="rounded-full border border-[#f2dfd4] bg-[#fffaf5] px-2.5 py-1 font-medium">
                    {isUrdu ? `${day.tempMaxC}° سینٹی گریڈ` : `${day.tempMaxC}°C`}
                  </span>
                )}
                <span>
                  {isUrdu
                    ? `بارش: ${day.precipitationMm} ملی میٹر (`
                    : `Rain: ${day.precipitationMm} mm (`}
                  <span dir="ltr" className="inline-block">
                    {day.rainProbability}%
                  </span>
                  )
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badge.classes}`}
              >
                {badge.icon}
                <span>{badge.label}</span>
              </span>
            </div>
          );
        })}
      </div>

      {schedule && (
        <DiseaseRiskCard
          diseaseRisk={schedule.diseaseRisk}
          language={language}
        />
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e8f0e8] pt-4">
        <p className="text-xs text-[#607668]">
          {isUrdu
            ? "بارش والے دن (کم از کم 2 ملی میٹر بارش یا 50% سے زیادہ امکان) خودکار طریقے سے چھوڑ دیے گئے ہیں۔"
            : "Rainy days (precipitation ≥ 2 mm or rain probability ≥ 50%) are automatically skipped."}
        </p>

        <button
          type="button"
          onClick={handleSavePlant}
          disabled={hasSaved}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all duration-200 ${
            hasSaved
              ? "border border-[#b7dcc0] bg-[#e4f3e7] text-[#1f5133]"
              : "bg-[#35684b] text-white shadow-sm hover:-translate-y-0.5 hover:bg-[#2a543c] hover:shadow"
          }`}
        >
          {hasSaved ? (
            <>
              <BookmarkCheck className="h-4 w-4" />
              <span>
                {isUrdu
                  ? "میرے پودوں میں محفوظ ہو گیا"
                  : "Saved to My Plants"}
              </span>
            </>
          ) : (
            <>
              <BookmarkPlus className="h-4 w-4" />
              <span>{isUrdu ? "یہ پودا محفوظ کریں" : "Save this plant"}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}

function DiseaseRiskCard({
  diseaseRisk,
  language,
}: {
  diseaseRisk: DiseaseRiskSummary;
  language: LanguageMode;
}) {
  const isUrdu = language === "ur";

  const riskConfig =
    diseaseRisk.level === "high"
      ? {
          containerClasses: "border-[#f3c6d0] bg-[#fff3f6]",
          badgeClasses: "border-[#eca7b7] bg-[#fce3e9] text-[#943147]",
          icon: <ShieldAlert className="h-4 w-4 text-[#b44059]" />,
          badgeLabel: isUrdu
            ? "فنگل بیماری کا زیادہ خطرہ"
            : "High Fungal Risk",
          tip: isUrdu
            ? "مشورہ: پتوں کو گیلا کرنے سے بچیں، صرف صبح کے وقت پانی دیں، اور ہوا کا گزر بہتر رکھیں۔"
            : "Tip: Avoid wetting the leaves, water in the morning, and ensure good air circulation.",
        }
      : diseaseRisk.level === "medium"
        ? {
            containerClasses: "border-[#f4d2ae] bg-[#fff8ef]",
            badgeClasses: "border-[#ecc08d] bg-[#fde9d4] text-[#8d491f]",
            icon: <ShieldAlert className="h-4 w-4 text-[#b45b25]" />,
            badgeLabel: isUrdu
              ? "فنگل بیماری کا درمیانہ خطرہ"
              : "Medium Fungal Risk",
            tip: isUrdu
              ? "مشورہ: صبح کے وقت پودے کی جڑ میں پانی دیں اور پتوں پر نمی نہ رہنے دیں۔"
              : "Tip: Water in the morning at the base of the plant and avoid wetting the leaves.",
          }
        : {
            containerClasses: "border-[#c1e1c7] bg-[#f1f9f2]",
            badgeClasses: "border-[#a8d4b1] bg-[#e4f3e7] text-[#1f5133]",
            icon: <ShieldCheck className="h-4 w-4 text-[#2d6a4f]" />,
            badgeLabel: isUrdu
              ? "فنگل بیماری کا کم خطرہ"
              : "Low Fungal Risk",
            tip: isUrdu
              ? "مشورہ: صبح کے وقت پانی دیں اور پتوں کی سطح صاف اور خشک رکھیں۔"
              : "Tip: Water in the morning and keep leaves dry and clean.",
          };

  const statsParts: string[] = [];
  if (diseaseRisk.averageHumidity !== null) {
    statsParts.push(
      isUrdu
        ? `اوسط نمی: ${diseaseRisk.averageHumidity}%`
        : `Average humidity: ${diseaseRisk.averageHumidity}%`
    );
  }
  statsParts.push(
    isUrdu
      ? `بارش کے متوقع دن: ${diseaseRisk.rainyDaysCount}`
      : `Rainy days expected: ${diseaseRisk.rainyDaysCount}`
  );

  return (
    <div
      className={`mt-5 rounded-3xl border p-4 sm:p-5 ${riskConfig.containerClasses}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          {riskConfig.icon}
          <h4 className="font-serif text-base font-semibold text-[#1e3d2b]">
            {isUrdu ? "اس ہفتے بیماری کا خطرہ" : "Disease risk this week"}
          </h4>
        </div>

        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${riskConfig.badgeClasses}`}
        >
          {riskConfig.badgeLabel}
        </span>
      </div>

      <p className="mt-2 text-xs font-medium text-[#425c4b]">
        {statsParts.join(" · ")}
      </p>

      <p
        className={`mt-2 text-xs text-[#2b4234] sm:text-sm ${
          isUrdu ? "leading-[2]" : "leading-relaxed"
        }`}
      >
        {riskConfig.tip}
      </p>
    </div>
  );
}
