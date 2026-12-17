import type {
  DiagnosisResponse,
  LanguageMode,
  RecommendedProduct,
} from "./types";

/**
 * Formats product category names strictly in the selected language.
 */
export function formatProductTypeLabel(
  type: RecommendedProduct["type"] | string,
  language: LanguageMode
): string {
  const isUrdu = language === "ur";
  if (type === "fertilizer") return isUrdu ? "کھاد" : "Fertilizer";
  if (type === "fungicide") {
    return isUrdu ? "فنجی سائیڈ (فنگس کش)" : "Fungicide";
  }
  if (type === "insecticide") {
    return isUrdu ? "کیڑے مار دوائی" : "Insecticide";
  }
  if (type === "organic") return isUrdu ? "قدرتی" : "Organic";
  return isUrdu ? "دوائی" : "Treatment";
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

  const isUncertain =
    Boolean(diagnosis.isDiagnosisUncertain) ||
    !diagnosis.isPlantOrLeaf ||
    diagnosis.confidence < 60 ||
    diagnosis.confidenceLevel === "low";

  const productsLines =
    diagnosis.fertilizerOrMedicine.length > 0
      ? diagnosis.fertilizerOrMedicine.map((item) => {
          const typeLabel = formatProductTypeLabel(item.type, language);
          const productName = isUrdu ? item.name.ur : item.name.en;
          const usage = isUrdu ? item.reason.ur : item.reason.en;
          return `- ${productName} (${typeLabel}): ${usage}`;
        })
      : isUncertain
        ? [
            isUrdu
              ? "- تشخیص واضح نہ ہونے کی وجہ سے ابھی کسی پروڈکٹ کی تصدیق نہیں کی جا سکتی۔"
              : "- Diagnosis is uncertain, so a product recommendation cannot be confirmed yet.",
          ]
        : [isUrdu ? "- ابھی کسی کھاد یا دوائی کی ضرورت نہیں" : "- None needed"];

  if (isUrdu) {
    return [
      "پتہ اورا اے آئی تشخیص",
      `پودا: ${plantName}`,
      `حالت: ${condition}`,
      `علاج: ${treatment}`,
      "تجویز کردہ مصنوعات:",
      ...productsLines,
      "",
      "نوٹ: خوراک اور استعمال کے لیے پروڈکٹ کے پیکٹ پر دی گئی ہدایات پر عمل کریں۔",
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
    "Note: Follow the product label for dosage and instructions. This is AI advice only and not a substitute for an agricultural expert.",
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
