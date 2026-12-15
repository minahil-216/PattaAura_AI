import type { BilingualText } from "./types";

export const PRODUCT_IDS = [
  "neem-oil",
  "npk-20-20-20",
  "npk-12-61-0",
  "npk-5-15-45",
  "sop-potash",
  "seaweed-liquid",
  "epsom-salt",
  "bone-meal",
  "neem-cake",
] as const;

export type ProductId = (typeof PRODUCT_IDS)[number];

export interface CatalogProduct {
  id: ProductId;
  name: BilingualText;
  use: BilingualText;
  darazKeyword: string;
  type: "fertilizer" | "medicine" | "organic";
}

export const PRODUCT_CATALOG: readonly CatalogProduct[] = [
  {
    id: "neem-oil",
    name: {
      en: "Neem Oil for Plants",
      ur: "نیم کا تیل",
    },
    use: {
      en: "Helps control fungus, mites, aphids, and whiteflies.",
      ur: "فنگس، مائٹس، افڈز اور سفید مکھی کو روکنے میں مددگار۔",
    },
    darazKeyword: "neem oil for plants",
    type: "organic",
  },
  {
    id: "npk-20-20-20",
    name: {
      en: "NPK 20-20-20 Fertilizer",
      ur: "این پی کے 20-20-20 کھاد",
    },
    use: {
      en: "All-purpose feeding for weak plant growth.",
      ur: "کمزور نشوونما کے لیے متوازن عام کھاد۔",
    },
    darazKeyword: "npk 20-20-20 fertilizer",
    type: "fertilizer",
  },
  {
    id: "npk-12-61-0",
    name: {
      en: "NPK 12-61-0 Fertilizer",
      ur: "این پی کے 12-61-0 کھاد",
    },
    use: {
      en: "Supports roots, seedlings, and recovery after stress.",
      ur: "جڑوں، نئے پودوں اور دباؤ کے بعد بحالی کے لیے۔",
    },
    darazKeyword: "npk 12-61-0 fertilizer",
    type: "fertilizer",
  },
  {
    id: "npk-5-15-45",
    name: {
      en: "NPK 5-15-45 Fertilizer",
      ur: "این پی کے 5-15-45 کھاد",
    },
    use: {
      en: "Promotes flowering and fruiting.",
      ur: "پھول اور پھل لگنے کو بہتر بنانے کے لیے۔",
    },
    darazKeyword: "npk 5-15-45 fertilizer",
    type: "fertilizer",
  },
  {
    id: "sop-potash",
    name: {
      en: "SOP Potash Fertilizer",
      ur: "ایس او پی پوٹاش کھاد",
    },
    use: {
      en: "Supports healthy flowering and fruiting.",
      ur: "صحت مند پھولوں اور پھلوں کی بہتری کے لیے۔",
    },
    darazKeyword: "sop potash fertilizer",
    type: "fertilizer",
  },
  {
    id: "seaweed-liquid",
    name: {
      en: "Seaweed Liquid Fertilizer",
      ur: "سی ویڈ مائع کھاد",
    },
    use: {
      en: "Boosts general plant health and stress recovery.",
      ur: "پودے کی عمومی صحت اور دباؤ سے بحالی کے لیے۔",
    },
    darazKeyword: "seaweed liquid fertilizer",
    type: "organic",
  },
  {
    id: "epsom-salt",
    name: {
      en: "Epsom Salt for Plants",
      ur: "ایپسم سالٹ",
    },
    use: {
      en: "Helps fix yellow leaves caused by magnesium deficiency.",
      ur: "میگنیشیم کی کمی سے پیلے پتوں کے علاج کے لیے۔",
    },
    darazKeyword: "epsom salt for plants",
    type: "fertilizer",
  },
  {
    id: "bone-meal",
    name: {
      en: "Bone Meal Fertilizer",
      ur: "ہڈیوں کا چورا (بون میل)",
    },
    use: {
      en: "Slow-release nutrition for strong roots and flowers.",
      ur: "مضبوط جڑوں اور پھولوں کے لیے آہستہ اثر کرنے والی کھاد۔",
    },
    darazKeyword: "bone meal fertilizer",
    type: "organic",
  },
  {
    id: "neem-cake",
    name: {
      en: "Neem Cake (Khali) Fertilizer",
      ur: "نیم کی کھلی",
    },
    use: {
      en: "Organic feeding that helps protect against soil pests.",
      ur: "قدرتی کھاد جو مٹی کے کیڑوں سے بھی بچاتی ہے۔",
    },
    darazKeyword: "neem cake khali fertilizer",
    type: "organic",
  },
] as const;

const PRODUCT_BY_ID = new Map<string, CatalogProduct>(
  PRODUCT_CATALOG.map((item) => [item.id, item])
);

export function getCatalogProductById(id: string): CatalogProduct | undefined {
  return PRODUCT_BY_ID.get(id.trim().toLowerCase());
}

export function buildDarazSearchUrl(keyword: string): string {
  return `https://www.daraz.pk/catalog/?q=${encodeURIComponent(keyword.trim())}`;
}
