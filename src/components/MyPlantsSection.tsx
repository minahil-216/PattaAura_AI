"use client";

import { useEffect, useState } from "react";
import {
  CloudRain,
  Droplets,
  Leaf,
  Loader2,
  MapPin,
  MessageCircle,
  ShieldAlert,
  Sprout,
  Sun,
  Trash2,
} from "lucide-react";
import {
  diffCalendarDays,
  formatScheduleDayLabel,
  formatShortDate,
  getTodayLocalDateString,
} from "@/lib/dateFormat";
import {
  fetchCareScheduleByCoords,
  isRainyDay,
  recalculateScheduleDays,
} from "@/lib/weather";
import {
  buildPlantStatusWhatsAppMessage,
  buildWhatsAppShareUrl,
} from "@/lib/whatsapp";
import type { CareScheduleDay, LanguageMode, SavedPlant } from "@/lib/types";

interface MyPlantsSectionProps {
  plants: SavedPlant[];
  language: LanguageMode;
  onWateredToday: (plantId: string) => void;
  onRemovePlant: (plantId: string) => void;
}

interface SavedPlantCardProps {
  plant: SavedPlant;
  language: LanguageMode;
  onWateredToday: (plantId: string) => void;
  onRemovePlant: (plantId: string) => void;
}

function SavedPlantCard({
  plant,
  language,
  onWateredToday,
  onRemovePlant,
}: SavedPlantCardProps) {
  const isUrdu = language === "ur";

  const [rawDays, setRawDays] = useState<CareScheduleDay[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadForecast() {
      try {
        setIsLoading(true);
        setWeatherError(null);
        const result = await fetchCareScheduleByCoords({
          plantName: plant.plantName,
          cityLabel: plant.city,
          latitude: plant.latitude,
          longitude: plant.longitude,
          wateringIntervalDays: plant.wateringIntervalDays,
          lastWateredDate: plant.lastWateredDate,
          language,
        });
        if (active) {
          setRawDays(result.days);
        }
      } catch (err) {
        if (active) {
          setWeatherError(
            err instanceof Error
              ? err.message
              : isUrdu
                ? "موسم کی معلومات لوڈ نہیں ہو سکیں۔"
                : "Could not load forecast."
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadForecast();
    return () => {
      active = false;
    };
  }, [
    plant.id,
    plant.city,
    plant.latitude,
    plant.longitude,
    plant.plantName,
    plant.wateringIntervalDays,
    language,
    isUrdu,
  ]);

  const scheduleDays = rawDays
    ? recalculateScheduleDays(
        rawDays,
        plant.wateringIntervalDays,
        plant.lastWateredDate
      )
    : null;

  const todayStr = getTodayLocalDateString();
  const daysSinceWatered = plant.lastWateredDate
    ? diffCalendarDays(plant.lastWateredDate, todayStr)
    : null;
  const wateredToday = daysSinceWatered === 0;
  const wateredRecently =
    daysSinceWatered !== null &&
    daysSinceWatered >= 0 &&
    daysSinceWatered < plant.wateringIntervalDays;

  const todayWeather = scheduleDays?.[0];
  const todayRainy = todayWeather
    ? isRainyDay(todayWeather.precipitationMm, todayWeather.rainProbability)
    : false;

  let todayBadge: {
    classes: string;
    icon: React.ReactNode;
    label: string;
  };

  if (todayRainy || wateredRecently) {
    todayBadge = {
      classes: "border-[#f3cfa6] bg-[#fff5e9] text-[#8d491f]",
      icon: todayRainy ? (
        <CloudRain className="h-4 w-4" />
      ) : (
        <ShieldAlert className="h-4 w-4" />
      ),
      label: isUrdu ? "آج پانی نہ دیں" : "Don't water today",
    };
  } else if (todayWeather?.action === "water" || !todayWeather) {
    todayBadge = {
      classes: "border-[#b7dcc0] bg-[#e4f3e7] text-[#1f5133]",
      icon: <Droplets className="h-4 w-4" />,
      label: isUrdu ? "آج پانی دیں" : "Water today",
    };
  } else {
    todayBadge = {
      classes: "border-[#dde6da] bg-[#f4f7f1] text-[#425c4b]",
      icon: <Sun className="h-4 w-4" />,
      label: isUrdu ? "مٹی چیک کریں" : "Check soil",
    };
  }

  let lastWateredLabel: string;
  if (!plant.lastWateredDate) {
    lastWateredLabel = isUrdu ? "ابھی درج نہیں" : "Not logged yet";
  } else if (wateredToday) {
    lastWateredLabel = isUrdu ? "آج" : "Today";
  } else if (daysSinceWatered === 1) {
    lastWateredLabel = isUrdu ? "کل" : "Yesterday";
  } else {
    lastWateredLabel = formatShortDate(plant.lastWateredDate, language);
  }

  const whatsappShareUrl = buildWhatsAppShareUrl(
    buildPlantStatusWhatsAppMessage({
      plantName: plant.plantName,
      todayStatus: todayBadge.label,
      language,
    })
  );

  return (
    <article className="animate-soft-fade-in overflow-hidden rounded-t-[28px] rounded-b-[38px] border border-[#ebc8b2] border-b-[5px] border-b-[#de9f7f] bg-gradient-to-b from-[#fffbf5] to-[#fdf1e7] shadow-[0_12px_30px_rgba(180,105,65,0.09)]">
      {/* Sprout / Foliage Top */}
      <div className="bg-gradient-to-r from-[#eaf5ec] via-[#f2f9f2] to-[#fff4ec] px-5 pb-4 pt-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#f5d5df] bg-white text-[#35684b] shadow-sm">
              <Sprout className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#3a7051]">
                <Leaf className="h-3.5 w-3.5" />
                <span>{isUrdu ? "محفوظ پودا" : "Potted Plant"}</span>
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#1e3d2b]">
                {plant.plantName} 🪴
              </h3>
              <p className="inline-flex items-center gap-1.5 text-xs text-[#4f6858]">
                <MapPin className="h-3.5 w-3.5 text-[#3a7051]" />
                <span>{plant.city}</span>
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-sm ${todayBadge.classes}`}
          >
            {todayBadge.icon}
            <span>{todayBadge.label}</span>
          </span>
        </div>
      </div>

      {/* Terracotta Pot Rim */}
      <div className="h-2.5 w-full border-y border-[#ecc3aa] bg-gradient-to-r from-[#f6d5c0] via-[#fadfd1] to-[#f4cdb5]" />

      {/* Pot Body */}
      <div className="px-5 pb-6 pt-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f2dfd4] bg-white/80 px-4 py-2.5 text-xs text-[#4f6858]">
          <span>
            {isUrdu ? "آخری بار پانی:" : "Last watered:"}{" "}
            <strong className="font-semibold text-[#1e3d2b]">
              {lastWateredLabel}
            </strong>
          </span>
          <span>
            {isUrdu
              ? `وقفہ: ہر ${plant.wateringIntervalDays} دن`
              : `Interval: every ${plant.wateringIntervalDays} days`}
          </span>
        </div>

        {isLoading ? (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[#f2dfd4] bg-white/80 px-4 py-4 text-sm text-[#4f6858]">
            <Loader2 className="h-4 w-4 animate-spin text-[#35684b]" />
            <span>
              {isUrdu
                ? "7 دن کا موسم لوڈ ہو رہا ہے..."
                : "Loading 7-day forecast..."}
            </span>
          </div>
        ) : weatherError ? (
          <p className="mt-4 rounded-2xl border border-[#f3c6cf] bg-[#fff2f4] px-4 py-2.5 text-xs text-[#8e2a3f]">
            {weatherError}
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {scheduleDays?.map((day, idx) => {
              const badge =
                day.action === "water"
                  ? {
                      classes: "border-[#b7dcc0] bg-[#e4f3e7] text-[#1f5133]",
                      icon: <Droplets className="h-3 w-3" />,
                      label: isUrdu ? "پانی دیں" : "Water",
                    }
                  : day.action === "skip_rain"
                    ? {
                        classes: "border-[#bce0f2] bg-[#e8f5fc] text-[#1c516b]",
                        icon: <CloudRain className="h-3 w-3" />,
                        label: isUrdu
                          ? "بارش — پانی نہ دیں"
                          : "Skip (Rain)",
                      }
                    : {
                        classes: "border-[#e5e9e2] bg-[#f5f7f2] text-[#4f6858]",
                        icon: <Sun className="h-3 w-3" />,
                        label: isUrdu ? "مٹی چیک کریں" : "Check Soil",
                      };

              return (
                <div
                  key={day.date}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#f1dfd3] bg-white/85 px-3.5 py-2.5 text-xs"
                >
                  <span className="min-w-[110px] font-semibold text-[#1e3d2b]">
                    {formatScheduleDayLabel(day.date, idx, language)}
                  </span>

                  <span className="text-[#4f6858]">
                    {day.tempMaxC !== null
                      ? isUrdu
                        ? `${day.tempMaxC}° سینٹی گریڈ · `
                        : `${day.tempMaxC}°C · `
                      : ""}
                    {isUrdu
                      ? `بارش: ${day.precipitationMm} ملی میٹر (`
                      : `Rain: ${day.precipitationMm} mm (`}
                    <span dir="ltr" className="inline-block">
                      {day.rainProbability}%
                    </span>
                    )
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold ${badge.classes}`}
                  >
                    {badge.icon}
                    <span>{badge.label}</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#f0dbce] pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onWateredToday(plant.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-all duration-200 ${
                wateredToday
                  ? "border border-[#b7dcc0] bg-[#e4f3e7] text-[#1f5133]"
                  : "bg-gradient-to-r from-[#d9754f] to-[#c96244] text-white shadow-sm hover:-translate-y-0.5 hover:from-[#c86642] hover:to-[#b95539] hover:shadow"
              }`}
            >
              <Droplets className="h-3.5 w-3.5" />
              <span>
                {isUrdu ? "میں نے آج پانی دیا" : "I watered today"}
              </span>
            </button>

            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#2b7a52] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#216341] hover:shadow"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>
                {isUrdu ? "واٹس ایپ پر شیئر کریں" : "Share on WhatsApp"}
              </span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => onRemovePlant(plant.id)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#f3ccd6] bg-[#fff4f6] px-4 py-2.5 text-xs font-semibold text-[#98364c] transition hover:bg-[#fde6eb]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{isUrdu ? "پودا ہٹائیں" : "Remove plant"}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function MyPlantsSection({
  plants,
  language,
  onWateredToday,
  onRemovePlant,
}: MyPlantsSectionProps) {
  if (plants.length === 0) {
    return null;
  }

  const isUrdu = language === "ur";

  return (
    <section className="space-y-4 pt-2">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#f5d5df] bg-gradient-to-br from-[#dff0e3] to-[#fde9dc] text-[#2e6345] shadow-sm">
          <Sprout className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1e3d2b] sm:text-2xl">
            {isUrdu ? "میرے پودے 🪴" : "My Plants 🪴"}
          </h2>
          <p className="text-xs text-[#4f6858]">
            {isUrdu
              ? "آپ کے محفوظ کیے ہوئے پودے اور بارش کے مطابق روزانہ پانی کی رہنمائی"
              : "Your saved potted plants with live rain-aware watering reminders"}
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {plants.map((plant) => (
          <SavedPlantCard
            key={plant.id}
            plant={plant}
            language={language}
            onWateredToday={onWateredToday}
            onRemovePlant={onRemovePlant}
          />
        ))}
      </div>
    </section>
  );
}
