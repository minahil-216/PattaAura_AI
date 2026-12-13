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
      romanUrdu: "Podon ke liye Neem Oil",
    },
    use: {
      en: "Helps control fungus, mites, aphids, and whiteflies.",
      romanUrdu: "Fungus, mites, aphids aur whitefly ko rokne ke liye.",
    },
    darazKeyword: "neem oil for plants",
    type: "organic",
  },
  {
    id: "npk-20-20-20",
    name: {
      en: "NPK 20-20-20 Fertilizer",
      romanUrdu: "NPK 20-20-20 Khad",
    },
    use: {
      en: "All-purpose feeding for weak plant growth.",
      romanUrdu: "Kamzor nashonuma ke liye mutawazan aam khad.",
    },
    darazKeyword: "npk 20-20-20 fertilizer",
    type: "fertilizer",
  },
  {
    id: "npk-12-61-0",
    name: {
      en: "NPK 12-61-0 Fertilizer",
      romanUrdu: "NPK 12-61-0 Khad",
    },
    use: {
      en: "Supports roots, seedlings, and recovery after stress.",
      romanUrdu: "Jaron, naye podon aur dabao ke baad bahali ke liye.",
    },
    darazKeyword: "npk 12-61-0 fertilizer",
    type: "fertilizer",
  },
  {
    id: "npk-5-15-45",
    name: {
      en: "NPK 5-15-45 Fertilizer",
      romanUrdu: "NPK 5-15-45 Khad",
    },
    use: {
      en: "Promotes flowering and fruiting.",
      romanUrdu: "Phool aur phal lagne ko behtar banane ke liye.",
    },
    darazKeyword: "npk 5-15-45 fertilizer",
    type: "fertilizer",
  },
  {
    id: "sop-potash",
    name: {
      en: "SOP Potash Fertilizer",
      romanUrdu: "SOP Potash Khad",
    },
    use: {
      en: "Supports healthy flowering and fruiting.",
      romanUrdu: "Phoolon aur phalon ki behtari ke liye.",
    },
    darazKeyword: "sop potash fertilizer",
    type: "fertilizer",
  },
  {
    id: "seaweed-liquid",
    name: {
      en: "Seaweed Liquid Fertilizer",
      romanUrdu: "Seaweed Liquid Khad",
    },
    use: {
      en: "Boosts general plant health and stress recovery.",
      romanUrdu: "Pode ki aam sehat aur dabao se bahali ke liye.",
    },
    darazKeyword: "seaweed liquid fertilizer",
    type: "organic",
  },
  {
    id: "epsom-salt",
    name: {
      en: "Epsom Salt for Plants",
      romanUrdu: "Podon ke liye Epsom Salt",
    },
    use: {
      en: "Helps fix yellow leaves caused by magnesium deficiency.",
      romanUrdu: "Magnesium ki kami se peele patton ke ilaj ke liye.",
    },
    darazKeyword: "epsom salt for plants",
    type: "fertilizer",
  },
  {
    id: "bone-meal",
    name: {
      en: "Bone Meal Fertilizer",
      romanUrdu: "Bone Meal Khad",
    },
    use: {
      en: "Slow-release nutrition for strong roots and flowers.",
      romanUrdu: "Mazboot jaron aur phoolon ke liye ahista asar karne wali khad.",
    },
    darazKeyword: "bone meal fertilizer",
    type: "organic",
  },
  {
    id: "neem-cake",
    name: {
      en: "Neem Cake (Khali) Fertilizer",
      romanUrdu: "Neem Khali Khad",
    },
    use: {
      en: "Organic feeding that helps protect against soil pests.",
      romanUrdu: "Qudrati khad jo mitti ke keeron se bhi bachati hai.",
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
