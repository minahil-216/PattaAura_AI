import type {
  DiagnosisResponse,
  LanguageMode,
  RecommendedProduct,
} from "./types";

/**
 * Formats product category names strictly in the selected language.
 */
export function formatProductTypeLabel(
  type: RecommendedProduct["type"],
  language: LanguageMode
): string {
  const isUrdu = language === "ur";
  if (type === "fertilizer") return isUrdu ? "کھاد" : "Fertilizer";
  if (type === "organic") return isUrdu ? "قدرتی" : "Organic";
  return isUrdu ? "دوائی" : "Medicine";
}

/**
 * Builds a WhatsApp share URL (`https://wa.me/?text=...`) for any message.
 */
export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Builds the WhatsApp share message for a plant diagnosis in the selected language.
 */
export function buildDiagnosisWhatsAppMessage(
  diagnosis: DiagnosisResponse,
  language: LanguageMode
): string {
  const isUrdu = language === "ur";
  const plantName = isUrdu ? diagnosis.plantName.ur : diagnosis.plantName.en;
  const condition = isUrdu
    ? diagnosis.diseaseOrCondition.ur
    : diagnosis.diseaseOrCondition.en;
  const treatment = isUrdu
    ? diagnosis.treatment.ur
    : diagnosis.treatment.en;

  const productsLines =
    diagnosis.fertilizerOrMedicine.length > 0
      ? diagnosis.fertilizerOrMedicine.map((item) => {
          const typeLabel = formatProductTypeLabel(item.type, language);
          const productName = isUrdu ? item.name.ur : item.name.en;
          const usage = isUrdu ? item.reason.ur : item.reason.en;
          return `- ${productName} (${typeLabel}): ${usage}`;
        })
      : [isUrdu ? "- کوئی نہیں" : "- None"];

  if (isUrdu) {
    return [
      "پتہ اورا اے آئی تشخیص",
      `پودا: ${plantName}`,
      `حالت: ${condition}`,
      `علاج: ${treatment}`,
      "تجویز کردہ کھاد یا دوائی:",
      ...productsLines,
      "",
      "وضاحت: یہ صرف اے آئی مشورہ ہے، کسی ماہرِ زراعت کے مشورے کا متبادل نہیں۔",
    ].join("\n");
  }

  return [
    "PattaAura AI Diagnosis",
    `Plant: ${plantName}`,
    `Condition: ${condition}`,
    `Treatment: ${treatment}`,
    "Recommended Products:",
    ...productsLines,
    "",
    "Note: This is AI advice only and not a substitute for an agricultural expert.",
  ].join("\n");
}

/**
 * Builds the WhatsApp share message for a saved plant's today watering status.
 */
export function buildPlantStatusWhatsAppMessage(params: {
  plantName: string;
  todayStatus: string;
  language: LanguageMode;
}): string {
  const isUrdu = params.language === "ur";
  if (isUrdu) {
    return [
      "پتہ اورا اے آئی پودے کی دیکھ بھال",
      `پودا: ${params.plantName}`,
      `آج پانی کی صورتحال: ${params.todayStatus}`,
      "",
      "وضاحت: یہ صرف اے آئی مشورہ ہے۔",
    ].join("\n");
  }

  return [
    "PattaAura AI Plant Care",
    `Plant: ${params.plantName}`,
    `Today's Watering Status: ${params.todayStatus}`,
    "",
    "Note: This is AI advice only.",
  ].join("\n");
}
