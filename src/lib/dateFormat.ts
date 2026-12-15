import type { LanguageMode } from "./types";

const URDU_WEEKDAYS = [
  "اتوار",
  "پیر",
  "منگل",
  "بدھ",
  "جمعرات",
  "جمعہ",
  "ہفتہ",
] as const;

const URDU_MONTHS = [
  "جنوری",
  "فروری",
  "مارچ",
  "اپریل",
  "مئی",
  "جون",
  "جولائی",
  "اگست",
  "ستمبر",
  "اکتوبر",
  "نومبر",
  "دسمبر",
] as const;

/**
 * Returns today's local date as YYYY-MM-DD.
 */
export function getTodayLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Computes whole-day difference (toIsoDate - fromIsoDate) using YYYY-MM-DD strings.
 */
export function diffCalendarDays(fromIsoDate: string, toIsoDate: string): number | null {
  const fromParts = fromIsoDate.split("-").map(Number);
  const toParts = toIsoDate.split("-").map(Number);
  if (fromParts.length !== 3 || toParts.length !== 3) return null;

  const [fy, fm, fd] = fromParts;
  const [ty, tm, td] = toParts;
  if (!fy || !fm || !fd || !ty || !tm || !td) return null;

  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

/**
 * Formats an ISO YYYY-MM-DD date strictly in the selected language.
 */
export function formatScheduleDayLabel(
  isoDate: string,
  index: number,
  language: LanguageMode
): string {
  const isUrdu = language === "ur";

  if (index === 0) {
    return isUrdu ? "آج" : "Today";
  }
  if (index === 1) {
    return isUrdu ? "کل" : "Tomorrow";
  }

  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }

  if (isUrdu) {
    const dayName = URDU_WEEKDAYS[parsed.getDay()];
    const monthName = URDU_MONTHS[parsed.getMonth()];
    return `${dayName}، ${parsed.getDate()} ${monthName}`;
  }

  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/**
 * Formats a YYYY-MM-DD date cleanly for display (e.g. "Dec 10, 2026" or "10 دسمبر 2026").
 */
export function formatShortDate(isoDate: string, language: LanguageMode): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }

  if (language === "ur") {
    const monthName = URDU_MONTHS[parsed.getMonth()];
    return `${parsed.getDate()} ${monthName} ${parsed.getFullYear()}`;
  }

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
