import { diffCalendarDays, getTodayLocalDateString } from "./dateFormat";
import type {
  CareScheduleDay,
  CareScheduleResult,
  DiseaseRiskLevel,
  DiseaseRiskSummary,
  LanguageMode,
} from "./types";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
export const DEFAULT_WATER_INTERVAL_DAYS = 2;

interface GeocodingResponse {
  results?: Array<{
    name?: string;
    admin1?: string;
    country?: string;
    latitude?: number;
    longitude?: number;
  }>;
}

interface ForecastResponse {
  daily?: {
    time?: string[];
    precipitation_sum?: Array<number | null>;
    precipitation_probability_max?: Array<number | null>;
    temperature_2m_max?: Array<number | null>;
    relative_humidity_2m_mean?: Array<number | null>;
  };
}

interface GeocodedCity {
  latitude: number;
  longitude: number;
  label: string;
}

export function isRainyDay(precipitationMm: number, rainProbability: number): boolean {
  return precipitationMm >= 2 || rainProbability >= 50;
}

async function geocodeCity(
  city: string,
  language: LanguageMode = "en"
): Promise<GeocodedCity> {
  const isUrdu = language === "romanUrdu";
  const trimmed = city.trim();
  if (!trimmed) {
    throw new Error(
      isUrdu
        ? "Baraye meharbani shehar ka naam likhein."
        : "Please enter a city name."
    );
  }

  const url = `${GEOCODING_URL}?name=${encodeURIComponent(trimmed)}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      isUrdu
        ? `Shehar talash karne mein masla aaya (${res.status}).`
        : `Could not look up city (${res.status}).`
    );
  }

  const data = (await res.json()) as GeocodingResponse;
  const match = data.results?.[0];
  if (
    !match ||
    typeof match.latitude !== "number" ||
    typeof match.longitude !== "number"
  ) {
    throw new Error(
      isUrdu
        ? `"${trimmed}" nahi mil saka. Baraye meharbani spelling check karein ya qareebi shehar likhein.`
        : `Could not find "${trimmed}". Please check the spelling or try a nearby city.`
    );
  }

  const label = [match.name, match.admin1, match.country]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(", ");

  return {
    latitude: match.latitude,
    longitude: match.longitude,
    label: label || trimmed,
  };
}

function buildScheduleDays(
  data: ForecastResponse,
  wateringIntervalDays: number,
  lastWateredDate: string | null,
  language: LanguageMode = "en"
): CareScheduleDay[] {
  const dates = data.daily?.time ?? [];
  const precipSums = data.daily?.precipitation_sum ?? [];
  const precipProbs = data.daily?.precipitation_probability_max ?? [];
  const tempMaxes = data.daily?.temperature_2m_max ?? [];
  const humidities = data.daily?.relative_humidity_2m_mean ?? [];

  if (dates.length === 0) {
    throw new Error(
      language === "romanUrdu"
        ? "Is maqam ke liye mausam ki maloomat dastiyab nahi hain."
        : "Weather forecast data was unavailable for this location."
    );
  }

  const todayStr = getTodayLocalDateString();
  const elapsedFromLastWater = lastWateredDate
    ? diffCalendarDays(lastWateredDate, todayStr)
    : null;

  let daysSinceLastWater =
    elapsedFromLastWater !== null && elapsedFromLastWater >= 0
      ? elapsedFromLastWater
      : wateringIntervalDays;

  return dates.slice(0, 7).map((date, idx) => {
    const precipitationMm = Math.round((precipSums[idx] ?? 0) * 10) / 10;
    const rainProbability = Math.round(precipProbs[idx] ?? 0);
    const rawTemp = tempMaxes[idx];
    const tempMaxC =
      typeof rawTemp === "number" ? Math.round(rawTemp) : null;
    const rawHumidity = humidities[idx];
    const humidityMean =
      typeof rawHumidity === "number" ? Math.round(rawHumidity) : null;

    const rainy = isRainyDay(precipitationMm, rainProbability);

    let action: CareScheduleDay["action"];
    if (rainy) {
      action = "skip_rain";
      daysSinceLastWater += 1;
    } else if (daysSinceLastWater >= wateringIntervalDays) {
      action = "water";
      daysSinceLastWater = 0;
    } else {
      action = "rest";
      daysSinceLastWater += 1;
    }

    return {
      date,
      precipitationMm,
      rainProbability,
      tempMaxC,
      humidityMean,
      action,
    };
  });
}

/**
 * Computes weekly fungal disease risk from 7-day forecast humidity and rainy days.
 */
export function calculateDiseaseRisk(
  days: CareScheduleDay[]
): DiseaseRiskSummary {
  const rainyDaysCount = days.filter((day) =>
    isRainyDay(day.precipitationMm, day.rainProbability)
  ).length;

  const validHumidities = days
    .map((day) => day.humidityMean)
    .filter((value): value is number => typeof value === "number");

  const averageHumidity =
    validHumidities.length > 0
      ? Math.round(
          validHumidities.reduce((sum, val) => sum + val, 0) /
            validHumidities.length
        )
      : null;

  let level: DiseaseRiskLevel = "low";
  if (
    rainyDaysCount >= 3 ||
    (averageHumidity !== null && averageHumidity >= 80)
  ) {
    level = "high";
  } else if (averageHumidity !== null && averageHumidity >= 65) {
    level = "medium";
  }

  return {
    level,
    averageHumidity,
    rainyDaysCount,
  };
}

/**
 * Recalculates watering actions on existing forecast days when lastWateredDate updates.
 */
export function recalculateScheduleDays(
  days: CareScheduleDay[],
  wateringIntervalDays: number,
  lastWateredDate: string | null
): CareScheduleDay[] {
  const todayStr = getTodayLocalDateString();
  const elapsedFromLastWater = lastWateredDate
    ? diffCalendarDays(lastWateredDate, todayStr)
    : null;

  let daysSinceLastWater =
    elapsedFromLastWater !== null && elapsedFromLastWater >= 0
      ? elapsedFromLastWater
      : wateringIntervalDays;

  return days.map((day) => {
    const rainy = isRainyDay(day.precipitationMm, day.rainProbability);
    let action: CareScheduleDay["action"];
    if (rainy) {
      action = "skip_rain";
      daysSinceLastWater += 1;
    } else if (daysSinceLastWater >= wateringIntervalDays) {
      action = "water";
      daysSinceLastWater = 0;
    } else {
      action = "rest";
      daysSinceLastWater += 1;
    }
    return { ...day, action };
  });
}

/**
 * Fetches a 7-day Open-Meteo forecast for known coordinates (used by saved plants).
 */
export async function fetchCareScheduleByCoords(params: {
  plantName: string;
  cityLabel: string;
  latitude: number;
  longitude: number;
  wateringIntervalDays?: number;
  lastWateredDate?: string | null;
  language?: LanguageMode;
}): Promise<CareScheduleResult> {
  const language = params.language ?? "en";
  const isUrdu = language === "romanUrdu";
  const interval = params.wateringIntervalDays ?? DEFAULT_WATER_INTERVAL_DAYS;
  const forecastUrl = `${FORECAST_URL}?latitude=${params.latitude}&longitude=${params.longitude}&daily=precipitation_sum,precipitation_probability_max,temperature_2m_max,relative_humidity_2m_mean&timezone=auto&forecast_days=7`;
  const res = await fetch(forecastUrl);
  if (!res.ok) {
    throw new Error(
      isUrdu
        ? `Mausam ka forecast hasil karne mein masla aaya (${res.status}).`
        : `Weather forecast request failed (${res.status}).`
    );
  }

  const data = (await res.json()) as ForecastResponse;
  const days = buildScheduleDays(
    data,
    interval,
    params.lastWateredDate ?? null,
    language
  );

  return {
    plantName:
      params.plantName.trim() || (isUrdu ? "Aapka Poda" : "Your Plant"),
    cityLabel: params.cityLabel,
    latitude: params.latitude,
    longitude: params.longitude,
    wateringIntervalDays: interval,
    days,
    diseaseRisk: calculateDiseaseRisk(days),
  };
}

/**
 * Geocodes a city and fetches a 7-day Open-Meteo watering schedule skipping rainy days
 * (precipitation >= 2 mm or rain probability >= 50%).
 */
export async function fetchSevenDayCareSchedule(
  plantName: string,
  city: string,
  language: LanguageMode = "en"
): Promise<CareScheduleResult> {
  const location = await geocodeCity(city, language);
  return fetchCareScheduleByCoords({
    plantName,
    cityLabel: location.label,
    latitude: location.latitude,
    longitude: location.longitude,
    wateringIntervalDays: DEFAULT_WATER_INTERVAL_DAYS,
    lastWateredDate: null,
    language,
  });
}
