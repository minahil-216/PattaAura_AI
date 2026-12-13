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
  const isUrdu = language === "romanUrdu";
  if (type === "fertilizer") return isUrdu ? "Khad" : "Fertilizer";
  if (type === "organic") return isUrdu ? "Qudrati" : "Organic";
  return isUrdu ? "Dawai" : "Medicine";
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
  const isUrdu = language === "romanUrdu";
  const plantName = isUrdu
    ? diagnosis.plantName.romanUrdu
    : diagnosis.plantName.en;
  const condition = isUrdu
    ? diagnosis.diseaseOrCondition.romanUrdu
    : diagnosis.diseaseOrCondition.en;
  const treatment = isUrdu
    ? diagnosis.treatment.romanUrdu
    : diagnosis.treatment.en;

  const productsLines =
    diagnosis.fertilizerOrMedicine.length > 0
      ? diagnosis.fertilizerOrMedicine.map((item) => {
          const typeLabel = formatProductTypeLabel(item.type, language);
          const productName = isUrdu ? item.name.romanUrdu : item.name.en;
          const usage = isUrdu ? item.reason.romanUrdu : item.reason.en;
          return `- ${productName} (${typeLabel}): ${usage}`;
        })
      : [isUrdu ? "- Koi nahi" : "- None"];

  if (isUrdu) {
    return [
      "PattaAura AI Tashkhees",
      `Poda: ${plantName}`,
      `Halat: ${condition}`,
      `Ilaj: ${treatment}`,
      "Tajweez Shuda Khad ya Dawai:",
      ...productsLines,
      "",
      "Wazahat: Yeh sirf AI mashwara hai, kisi mahir-e-zaraat ke mashware ka mutabadil nahi.",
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
  const isUrdu = params.language === "romanUrdu";
  if (isUrdu) {
    return [
      "PattaAura AI Pode ki Dekhbhal",
      `Poda: ${params.plantName}`,
      `Aaj ka Paani Status: ${params.todayStatus}`,
      "",
      "Wazahat: Yeh sirf AI mashwara hai.",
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
