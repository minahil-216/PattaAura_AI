import { getCatalogProductById, type CatalogProduct, type ProductId } from "./products";
import type {
  BilingualText,
  DiagnosisResponse,
  IssueCategory,
  RecommendedProduct,
} from "./types";

const MAX_RECOMMENDED_PRODUCTS = 3;

const VALID_ISSUE_CATEGORIES = new Set<IssueCategory>([
  "healthy",
  "fungal_or_bacterial",
  "pest_or_insect",
  "nutrient_deficiency",
  "watering_or_environmental",
  "viral",
  "uncertain",
]);

const UNCERTAIN_REGEX =
  /\b(uncertain|unclear|indeterminate|cannot determine|cannot confirm|hard to tell|not sure|inconclusive|ambiguous|too blurry|not a plant)\b/i;

const OVERWATER_OR_ENV_REGEX =
  /\b(overwater|over-water|over watering|waterlog|excess water|soggy|poor drainage|underwater|under-water|drought stress|sunburn|sunscald|heat stress|cold damage|frost|transplant shock|edema)\b/i;

const FUNGAL_BACTERIAL_REGEX =
  /\b(early blight|late blight|blight|powdery mildew|downy mildew|mildew|rust|leaf spot|septoria|black rot|cercospora|alternaria|anthracnose|scab|leaf scorch|mold|mould|fungal|fungus|bacterial|canker|wilt|damping off|fusarium|verticillium|botrytis)\b/i;

const EARLY_BLIGHT_REGEX =
  /\b(early blight|alternaria solani|alternaria)\b/i;

const POWDERY_MILDEW_REGEX = /\b(powdery mildew|mildew)\b/i;

const PEST_INSECT_REGEX =
  /\b(aphid|spider mite|mite|whitefly|whiteflies|thrips|mealybug|scale insect|caterpillar|hornworm|armyworm|cutworm|beetle|leafminer|leaf miner|borer|weevil|jassid|hopper|psyllid|slug|snail|insect|pest|bug|chewed|larvae)\b/i;

const CHEWING_PEST_REGEX =
  /\b(caterpillar|hornworm|armyworm|cutworm|leafminer|leaf miner|thrips|beetle|larvae|chewed)\b/i;

const NUTRIENT_DEFICIENCY_REGEX =
  /\b(deficien|nitrogen|phosphorus|potassium|magnesium|iron|calcium|zinc|manganese|boron|chlorosis|nutrient|malnutrition|starvation|fertiliz)\b/i;

const VIRAL_REGEX =
  /\b(virus|viral|mosaic|curl virus|yellow leaf curl|leaf curl)\b/i;

const INVENTED_DOSAGE_REGEX =
  /\b(\d+(?:\.\d+)?\s*(?:ml|milliliter|millilitre|l|liter|litre|g|gm|gram|kg|oz|tsp|tbsp|teaspoon|tablespoon|cup|drop|drops|gallon|gal|ppm|%)\b|\bper\s+(?:liter|litre|gallon|plant|pot)\b|\bevery\s+\d+\s+(?:day|days|week|weeks)\b)/i;

function toBilingualText(
  value: unknown,
  fallbackEn: string,
  fallbackUr: string,
  preferEnFallbackForUr = false
): BilingualText {
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const rawEn = typeof obj.en === "string" ? obj.en.trim() : "";
    const rawUr = typeof obj.ur === "string" ? obj.ur.trim() : "";
    const en = rawEn || rawUr || fallbackEn;
    const ur = rawUr || (preferEnFallbackForUr && rawEn ? rawEn : fallbackUr);
    return { en, ur };
  }
  if (typeof value === "string" && value.trim()) {
    return { en: value.trim(), ur: value.trim() };
  }
  return { en: fallbackEn, ur: fallbackUr };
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

function sanitizeProductReason(
  rawReason: unknown,
  catalogItem: CatalogProduct
): BilingualText {
  const reason = toBilingualText(
    rawReason,
    catalogItem.use.en,
    catalogItem.use.ur
  );

  // Never allow invented dosages or improvised mixing measurements to pass through
  if (
    INVENTED_DOSAGE_REGEX.test(reason.en) ||
    INVENTED_DOSAGE_REGEX.test(reason.ur)
  ) {
    return catalogItem.use;
  }

  return reason;
}

function toRecommendedProduct(
  catalogItem: CatalogProduct,
  reason?: BilingualText
): RecommendedProduct {
  return {
    id: catalogItem.id,
    name: catalogItem.name,
    use: catalogItem.use,
    reason: reason ?? catalogItem.use,
    darazKeyword: catalogItem.darazKeyword,
    type: catalogItem.type,
  };
}

function makeProductFromId(
  id: ProductId,
  reason?: BilingualText
): RecommendedProduct | null {
  const item = getCatalogProductById(id);
  return item ? toRecommendedProduct(item, reason) : null;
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
    products.push(
      toRecommendedProduct(
        catalogItem,
        sanitizeProductReason(rawReason, catalogItem)
      )
    );
  }

  return products;
}

function resolveIssueCategory(params: {
  rawCategory: unknown;
  isPlantOrLeaf: boolean;
  isHealthy: boolean;
  confidence: number;
  conditionEn: string;
}): IssueCategory {
  const { rawCategory, isPlantOrLeaf, isHealthy, confidence, conditionEn } =
    params;

  if (
    !isPlantOrLeaf ||
    confidence < 60 ||
    UNCERTAIN_REGEX.test(conditionEn)
  ) {
    return "uncertain";
  }

  const parsedCategory =
    typeof rawCategory === "string" &&
    VALID_ISSUE_CATEGORIES.has(rawCategory.trim() as IssueCategory)
      ? (rawCategory.trim() as IssueCategory)
      : null;

  if (parsedCategory === "uncertain") {
    return "uncertain";
  }

  if (isHealthy) {
    return "healthy";
  }

  // Condition text signals override mismatched LLM category tags
  if (FUNGAL_BACTERIAL_REGEX.test(conditionEn)) {
    return "fungal_or_bacterial";
  }
  if (PEST_INSECT_REGEX.test(conditionEn)) {
    return "pest_or_insect";
  }
  if (NUTRIENT_DEFICIENCY_REGEX.test(conditionEn)) {
    return "nutrient_deficiency";
  }
  if (OVERWATER_OR_ENV_REGEX.test(conditionEn)) {
    return "watering_or_environmental";
  }
  if (VIRAL_REGEX.test(conditionEn)) {
    return "viral";
  }

  if (parsedCategory && parsedCategory !== "healthy") {
    return parsedCategory;
  }

  return "watering_or_environmental";
}

function enforceProductRecommendations(params: {
  products: RecommendedProduct[];
  issueCategory: IssueCategory;
  conditionEn: string;
}): RecommendedProduct[] {
  const { products, issueCategory, conditionEn } = params;

  // Rule 7: Uncertain diagnosis -> never recommend products
  if (issueCategory === "uncertain") {
    return [];
  }

  // Healthy plants, overwatering/environmental stress -> no products
  if (
    issueCategory === "healthy" ||
    issueCategory === "watering_or_environmental"
  ) {
    return [];
  }

  const hasFungal = FUNGAL_BACTERIAL_REGEX.test(conditionEn);
  const hasPest = PEST_INSECT_REGEX.test(conditionEn);
  const hasNutrient = NUTRIENT_DEFICIENCY_REGEX.test(conditionEn);

  // Rule 3, 4 & 5: Fungal / bacterial infections never get fertilizers or default Neem Oil
  if (issueCategory === "fungal_or_bacterial") {
    const isEarlyBlight = EARLY_BLIGHT_REGEX.test(conditionEn);
    const isPowderyMildew = POWDERY_MILDEW_REGEX.test(conditionEn);

    const filtered = products.filter((item) => {
      // Never recommend fertilizer for fungal/bacterial infections
      if (item.type === "fertilizer") return false;
      // Never recommend Neem Oil for Tomato Early Blight or fungal diseases unless a pest is also diagnosed
      if (item.type === "insecticide") {
        if (isEarlyBlight || !hasPest) return false;
      }
      return true;
    });

    if (filtered.length > 0) {
      return filtered.slice(0, MAX_RECOMMENDED_PRODUCTS);
    }

    // Appropriate disease management fallbacks when invalid items were stripped
    const fallbacks: RecommendedProduct[] = [];
    if (isPowderyMildew) {
      const sulfur = makeProductFromId("sulfur-fungicide", {
        en: "Targeted fungicide for powdery mildew management. Follow label directions.",
        ur: "پاؤڈری ملڈیو پر قابو پانے کے لیے فنجی سائیڈ۔ لیبل کی ہدایات پر عمل کریں۔",
      });
      if (sulfur) fallbacks.push(sulfur);
    } else {
      const copper = makeProductFromId("copper-fungicide", {
        en: isEarlyBlight
          ? "Appropriate copper fungicide for Tomato Early Blight management alongside pruning infected lower leaves."
          : "Appropriate fungicide for fungal or bacterial leaf disease management.",
        ur: isEarlyBlight
          ? "ٹماٹر کی ارلی بلائٹ پر قابو پانے کے لیے متاثرہ نچلے پتے ہٹانے کے ساتھ موزوں کاپر فنجی سائیڈ۔"
          : "فنگل یا بیکٹیریل پتوں کی بیماریوں کے علاج کے لیے موزوں فنجی سائیڈ۔",
      });
      const mancozeb = makeProductFromId("mancozeb-fungicide", {
        en: "Protectant fungicide to help stop leaf blight and spot spread. Follow package label.",
        ur: "پتوں کی بلائٹ اور دھبوں کے پھیلاؤ کو روکنے کے لیے حفاظتی فنجی سائیڈ۔ پیکٹ کے لیبل پر عمل کریں۔",
      });
      if (copper) fallbacks.push(copper);
      if (mancozeb) fallbacks.push(mancozeb);
    }
    return fallbacks;
  }

  // Rule 5: Insect / pest attacks get insecticides only (no fertilizers)
  if (issueCategory === "pest_or_insect") {
    const filtered = products.filter((item) => {
      if (item.type === "fertilizer" && !hasNutrient) return false;
      if (item.type === "fungicide" && !hasFungal) return false;
      return true;
    });

    if (filtered.length > 0) {
      return filtered.slice(0, MAX_RECOMMENDED_PRODUCTS);
    }

    const fallbacks: RecommendedProduct[] = [];
    if (CHEWING_PEST_REGEX.test(conditionEn)) {
      const spinosad = makeProductFromId("spinosad-insecticide");
      if (spinosad) fallbacks.push(spinosad);
    } else {
      const soap = makeProductFromId("insecticidal-soap");
      const neem = makeProductFromId("neem-oil");
      if (soap) fallbacks.push(soap);
      if (neem) fallbacks.push(neem);
    }
    return fallbacks;
  }

  // Rule 3: Fertilizers only when a genuine nutritional need is identified
  if (issueCategory === "nutrient_deficiency") {
    const filtered = products.filter((item) => {
      if (item.type === "fungicide" && !hasFungal) return false;
      if (item.type === "insecticide" && !hasPest) return false;
      return true;
    });

    if (filtered.length > 0) {
      return filtered.slice(0, MAX_RECOMMENDED_PRODUCTS);
    }

    const lower = conditionEn.toLowerCase();
    const fallbacks: RecommendedProduct[] = [];
    if (lower.includes("nitrogen")) {
      const urea = makeProductFromId("urea-nitrogen");
      const npk = makeProductFromId("npk-20-20-20");
      if (urea) fallbacks.push(urea);
      if (npk) fallbacks.push(npk);
    } else if (lower.includes("magnesium")) {
      const epsom = makeProductFromId("epsom-salt");
      if (epsom) fallbacks.push(epsom);
    } else if (lower.includes("potassium") || lower.includes("potash")) {
      const sop = makeProductFromId("sop-potash");
      if (sop) fallbacks.push(sop);
    } else if (lower.includes("phosphorus")) {
      const map = makeProductFromId("npk-12-61-0");
      if (map) fallbacks.push(map);
    } else {
      const npk = makeProductFromId("npk-20-20-20");
      if (npk) fallbacks.push(npk);
    }
    return fallbacks;
  }

  // Viral: no cure via fertilizer or fungicide; insecticides only if insect vectors are explicitly noted
  if (issueCategory === "viral") {
    if (!hasPest) return [];
    return products.filter((item) => item.type === "insecticide");
  }

  // Default safety: never allow fertilizers without a confirmed nutritional need
  return products.filter((item) => item.type !== "fertilizer");
}

/**
 * Safely parses and validates the AI vision model JSON reply into a DiagnosisResponse.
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

  const diseaseOrCondition = toBilingualText(
    parsed.diseaseOrCondition,
    "Unclear condition",
    "حالت واضح نہیں ہے"
  );

  const issueCategory = resolveIssueCategory({
    rawCategory: parsed.issueCategory,
    isPlantOrLeaf,
    isHealthy,
    confidence,
    conditionEn: diseaseOrCondition.en,
  });

  const isDiagnosisUncertain = issueCategory === "uncertain";

  const rawProducts = normalizeProducts(
    parsed.fertilizerOrMedicine ?? parsed.recommendedProducts
  );
  const fertilizerOrMedicine = enforceProductRecommendations({
    products: rawProducts,
    issueCategory,
    conditionEn: diseaseOrCondition.en,
  });

  return {
    isPlantOrLeaf,
    plantName: toBilingualText(
      parsed.plantName,
      "Unknown Plant",
      "نامعلوم پودا",
      true
    ),
    diseaseOrCondition,
    isHealthy,
    confidence,
    confidenceLevel,
    issueCategory,
    isDiagnosisUncertain,
    treatment: toBilingualText(
      parsed.treatment,
      "Remove severely affected leaves and monitor the plant.",
      "زیادہ خراب پتے ہٹا دیں اور پودے کی نگرانی کریں۔"
    ),
    fertilizerOrMedicine,
    whatWillImprove: toBilingualText(
      parsed.whatWillImprove,
      "New leaf growth should look greener and healthier within 1-2 weeks.",
      "1 سے 2 ہفتوں میں نئے پتے زیادہ ہرے اور صحت مند نظر آئیں گے۔"
    ),
  };
}
