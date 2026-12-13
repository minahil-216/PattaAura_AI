import { getCatalogProductById } from "./products";
import type { BilingualText, DiagnosisResponse, RecommendedProduct } from "./types";

const MAX_RECOMMENDED_PRODUCTS = 3;

function toBilingualText(
  value: unknown,
  fallbackEn: string,
  fallbackRomanUrdu: string
): BilingualText {
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const en = typeof obj.en === "string" && obj.en.trim() ? obj.en.trim() : fallbackEn;
    const romanUrdu =
      typeof obj.romanUrdu === "string" && obj.romanUrdu.trim()
        ? obj.romanUrdu.trim()
        : fallbackRomanUrdu;
    return { en, romanUrdu };
  }
  if (typeof value === "string" && value.trim()) {
    return { en: value.trim(), romanUrdu: value.trim() };
  }
  return { en: fallbackEn, romanUrdu: fallbackRomanUrdu };
}

interface JsonBlockExtraction {
  json: string | null;
  hasOpenBrace: boolean;
  isTruncated: boolean;
}

/**
 * Extracts the first balanced {...} JSON object from raw model output,
 * respecting string literals and detecting truncated/unclosed JSON objects.
 */
function extractFirstJsonBlock(rawText: string): JsonBlockExtraction {
  const firstBrace = rawText.indexOf("{");
  if (firstBrace === -1) {
    return { json: null, hasOpenBrace: false, isTruncated: false };
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = firstBrace; i < rawText.length; i++) {
    const ch = rawText[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return {
          json: rawText.slice(firstBrace, i + 1),
          hasOpenBrace: true,
          isTruncated: false,
        };
      }
    }
  }

  return {
    json: rawText.slice(firstBrace),
    hasOpenBrace: true,
    isTruncated: true,
  };
}

function normalizeProducts(value: unknown): RecommendedProduct[] {
  if (!Array.isArray(value)) return [];

  const seenIds = new Set<string>();
  const products: RecommendedProduct[] = [];

  for (const rawItem of value) {
    if (products.length >= MAX_RECOMMENDED_PRODUCTS) break;

    let rawId = "";
    let rawReason: unknown = undefined;

    if (typeof rawItem === "string") {
      rawId = rawItem;
    } else if (rawItem && typeof rawItem === "object") {
      const obj = rawItem as Record<string, unknown>;
      rawId = typeof obj.id === "string" ? obj.id : "";
      rawReason = obj.reason ?? obj.usage;
    }

    if (!rawId.trim()) continue;

    const catalogItem = getCatalogProductById(rawId);
    if (!catalogItem || seenIds.has(catalogItem.id)) {
      continue;
    }

    seenIds.add(catalogItem.id);
    products.push({
      id: catalogItem.id,
      name: catalogItem.name,
      use: catalogItem.use,
      reason: toBilingualText(
        rawReason,
        catalogItem.use.en,
        catalogItem.use.romanUrdu
      ),
      darazKeyword: catalogItem.darazKeyword,
      type: catalogItem.type,
    });
  }

  return products;
}

/**
 * Safely parses the text reply from the NVIDIA vision model into a DiagnosisResponse.
 */
export function parseDiagnosisJson(rawText: string): DiagnosisResponse {
  const { json, hasOpenBrace, isTruncated } = extractFirstJsonBlock(rawText);

  if (!hasOpenBrace || !json) {
    throw new Error("AI response did not contain a valid JSON object.");
  }

  if (isTruncated) {
    throw new Error(
      "AI response was cut off before finishing JSON output. Please try again."
    );
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(json) as Record<string, unknown>;
  } catch {
    throw new Error("AI response could not be parsed as valid JSON.");
  }

  const isPlantOrLeaf =
    typeof parsed.isPlantOrLeaf === "boolean" ? parsed.isPlantOrLeaf : true;

  const rawConfidence =
    typeof parsed.confidence === "number"
      ? parsed.confidence
      : Number(parsed.confidence);
  const confidence = Number.isFinite(rawConfidence)
    ? Math.max(0, Math.min(100, Math.round(rawConfidence)))
    : 0;

  let confidenceLevel: DiagnosisResponse["confidenceLevel"] = "low";
  if (isPlantOrLeaf && confidence >= 75) {
    confidenceLevel = "high";
  } else if (isPlantOrLeaf && confidence >= 60) {
    confidenceLevel = "medium";
  }

  const isHealthy = typeof parsed.isHealthy === "boolean" ? parsed.isHealthy : false;

  return {
    isPlantOrLeaf,
    plantName: toBilingualText(
      parsed.plantName,
      "Unknown Plant",
      "Na-maloom Poda"
    ),
    diseaseOrCondition: toBilingualText(
      parsed.diseaseOrCondition,
      "Unclear condition",
      "Halat wazeh nahi hai"
    ),
    isHealthy,
    confidence,
    confidenceLevel,
    treatment: toBilingualText(
      parsed.treatment,
      "Remove severely affected leaves and monitor the plant.",
      "Zyada kharab pattay hata dein aur pode ki nigrani karein."
    ),
    fertilizerOrMedicine: normalizeProducts(
      parsed.fertilizerOrMedicine ?? parsed.recommendedProducts
    ),
    whatWillImprove: toBilingualText(
      parsed.whatWillImprove,
      "New leaf growth should look greener and healthier within 1-2 weeks.",
      "1 se 2 hafton mein naye pattay zyada hare aur sehatmand nazar aayenge."
    ),
  };
}
