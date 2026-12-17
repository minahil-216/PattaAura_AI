export type LanguageMode = "en" | "ur";

export interface BilingualText {
  en: string;
  ur: string;
}

export type ProductCategory = "fertilizer" | "fungicide" | "insecticide";

export type IssueCategory =
  | "healthy"
  | "fungal_or_bacterial"
  | "pest_or_insect"
  | "nutrient_deficiency"
  | "watering_or_environmental"
  | "viral"
  | "uncertain";

export interface RecommendedProduct {
  id: string;
  name: BilingualText;
  use: BilingualText;
  reason: BilingualText;
  darazKeyword: string;
  type: ProductCategory;
}

export interface PlantIdentification {
  source: "plantnet" | "user" | "nvidia";
  name: string;
  commonName?: string;
  score?: number;
}

export interface DiagnosisResponse {
  isPlantOrLeaf: boolean;
  plantName: BilingualText;
  diseaseOrCondition: BilingualText;
  isHealthy: boolean;
  confidence: number;
  confidenceLevel: "high" | "medium" | "low";
  issueCategory?: IssueCategory;
  isDiagnosisUncertain?: boolean;
  treatment: BilingualText;
  fertilizerOrMedicine: RecommendedProduct[];
  whatWillImprove: BilingualText;
  plantIdentification?: PlantIdentification;
}

export interface CompressedImageResult {
  dataUrl: string;
  originalSizeKB: number;
  compressedSizeKB: number;
  width: number;
  height: number;
}

export type WateringAction = "water" | "skip_rain" | "rest";

export interface CareScheduleDay {
  date: string;
  precipitationMm: number;
  rainProbability: number;
  tempMaxC: number | null;
  humidityMean: number | null;
  action: WateringAction;
}

export type DiseaseRiskLevel = "low" | "medium" | "high";

export interface DiseaseRiskSummary {
  level: DiseaseRiskLevel;
  averageHumidity: number | null;
  rainyDaysCount: number;
}

export interface CareScheduleResult {
  plantName: string;
  cityLabel: string;
  latitude: number;
  longitude: number;
  wateringIntervalDays: number;
  days: CareScheduleDay[];
  diseaseRisk: DiseaseRiskSummary;
}

export interface SavedPlant {
  id: string;
  plantName: string;
  city: string;
  latitude: number;
  longitude: number;
  wateringIntervalDays: number;
  lastWateredDate: string | null;
  createdAt: string;
}
