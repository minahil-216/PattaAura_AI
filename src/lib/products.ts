import type { BilingualText, ProductCategory } from "./types";

export const PRODUCT_IDS = [
  // Fertilizers (only for confirmed nutrient deficiencies)
  "urea-nitrogen",
  "npk-20-20-20",
  "npk-12-61-0",
  "npk-5-15-45",
  "sop-potash",
  "seaweed-liquid",
  "epsom-salt",
  "bone-meal",
  // Fungicides (for fungal / copper-manageable bacterial diseases)
  "copper-fungicide",
  "mancozeb-fungicide",
  "sulfur-fungicide",
  // Insecticides (for insect / mite / pest attacks)
  "neem-oil",
  "insecticidal-soap",
  "spinosad-insecticide",
  "imidacloprid-insecticide",
  "neem-cake",
] as const;

export type ProductId = (typeof PRODUCT_IDS)[number];

export interface CatalogProduct {
  id: ProductId;
  name: BilingualText;
  use: BilingualText;
  darazKeyword: string;
  type: ProductCategory;
}

export const PRODUCT_CATALOG: readonly CatalogProduct[] = [
  // --- FERTILIZERS ---
  {
    id: "urea-nitrogen",
    name: {
      en: "Urea / Nitrogen Fertilizer",
      ur: "یوریا / نائٹروجن کھاد",
    },
    use: {
      en: "For confirmed nitrogen deficiency (uniform pale-yellow older leaves and weak leafy growth).",
      ur: "نائٹروجن کی تصدیق شدہ کمی کے لیے (پرانے پتوں کا یکساں پیلا پڑنا اور کمزور بڑھوتری)۔",
    },
    darazKeyword: "urea nitrogen fertilizer for plants",
    type: "fertilizer",
  },
  {
    id: "npk-20-20-20",
    name: {
      en: "NPK 20-20-20 Fertilizer",
      ur: "این پی کے 20-20-20 کھاد",
    },
    use: {
      en: "For general nutrient deficiency causing pale foliage and weak growth.",
      ur: "غذائی اجزاء کی عمومی کمی سے کمزور نشوونما اور ہلکے رنگ کے پتوں کے لیے۔",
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
      en: "For phosphorus deficiency (purplish leaves and weak root development).",
      ur: "فاسفورس کی کمی (ارغوانی رنگ کے پتے اور کمزور جڑوں) کے لیے۔",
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
      en: "For potassium deficiency during flowering and fruiting.",
      ur: "پھول اور پھل لگنے کے دوران پوٹاشیم کی کمی دور کرنے کے لیے۔",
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
      en: "For potassium deficiency (scorched or yellowed leaf edges).",
      ur: "پوٹاشیم کی کمی (پتوں کے کناروں کا جھلسنا یا پیلا ہونا) کے لیے۔",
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
      en: "For mild micronutrient deficiency and weak nutrient uptake.",
      ur: "مائیکرو نیوٹرینٹس کی ہلکی کمی دور کرنے کے لیے نامیاتی کھاد۔",
    },
    darazKeyword: "seaweed liquid fertilizer",
    type: "fertilizer",
  },
  {
    id: "epsom-salt",
    name: {
      en: "Epsom Salt for Plants",
      ur: "ایپسم سالٹ",
    },
    use: {
      en: "For magnesium deficiency (yellowing between green leaf veins).",
      ur: "میگنیشیم کی کمی (پتوں کی رگوں کے درمیان پیلا پن) کے لیے۔",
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
      en: "For phosphorus and calcium deficiency in soil.",
      ur: "مٹی میں فاسفورس اور کیلشیم کی کمی پوری کرنے کے لیے۔",
    },
    darazKeyword: "bone meal fertilizer",
    type: "fertilizer",
  },

  // --- FUNGICIDES ---
  {
    id: "copper-fungicide",
    name: {
      en: "Copper Fungicide (Copper Oxychloride)",
      ur: "کاپر فنجی سائیڈ (کاپر آکسی کلورائیڈ)",
    },
    use: {
      en: "For fungal and bacterial leaf diseases such as Tomato Early Blight, Late Blight, and leaf spots.",
      ur: "فنگل اور بیکٹیریل پتوں کی بیماریوں مثلاً ٹماٹر کی ارلی بلائٹ، لیٹ بلائٹ اور پتوں کے دھبوں کے لیے۔",
    },
    darazKeyword: "copper oxychloride fungicide for plants",
    type: "fungicide",
  },
  {
    id: "mancozeb-fungicide",
    name: {
      en: "Mancozeb Fungicide",
      ur: "مینکوزیب فنجی سائیڈ",
    },
    use: {
      en: "Broad-spectrum protectant fungicide for Tomato Early Blight, Septoria leaf spot, rust, and blights.",
      ur: "ٹماٹر کی ارلی بلائٹ، سیپٹوریا لیف اسپاٹ، زنگ اور دیگر فنگل بیماریوں سے بچاؤ کے لیے۔",
    },
    darazKeyword: "mancozeb fungicide for plants",
    type: "fungicide",
  },
  {
    id: "sulfur-fungicide",
    name: {
      en: "Wettable Sulfur Fungicide",
      ur: "گندھک (سلفر) فنجی سائیڈ",
    },
    use: {
      en: "For powdery mildew and fungal leaf spots.",
      ur: "پاؤڈری ملڈیو (سفید سفوف والی بیماری) اور فنگل دھبوں کے لیے۔",
    },
    darazKeyword: "wettable sulfur fungicide for plants",
    type: "fungicide",
  },

  // --- INSECTICIDES / PESTICIDES ---
  {
    id: "neem-oil",
    name: {
      en: "Neem Oil Insecticide",
      ur: "نیم کا تیل (کیڑے مار)",
    },
    use: {
      en: "Insecticide/miticide for soft-bodied pests such as aphids, whiteflies, spider mites, and mealybugs.",
      ur: "رس چوسنے والے کیڑوں مثلاً افڈز، سفید مکھی، اسپائیڈر مائٹس اور میلی بگ کے لیے۔",
    },
    darazKeyword: "neem oil insecticide for plants",
    type: "insecticide",
  },
  {
    id: "insecticidal-soap",
    name: {
      en: "Insecticidal Soap Spray",
      ur: "کیڑے مار صابن اسپرے",
    },
    use: {
      en: "Contact pest control for aphids, whiteflies, spider mites, and mealybugs.",
      ur: "افڈز، سفید مکھی، مائٹس اور میلی بگ پر فوری اثر کرنے والا اسپرے۔",
    },
    darazKeyword: "insecticidal soap spray for plants",
    type: "insecticide",
  },
  {
    id: "spinosad-insecticide",
    name: {
      en: "Spinosad Garden Insecticide",
      ur: "اسپائنوساڈ کیڑے مار دوائی",
    },
    use: {
      en: "For chewing caterpillars, leafminers, and thrips.",
      ur: "پتے کھانے والی سنڈیوں، لیف مائنر اور تھرپس کے خاتمے کے لیے۔",
    },
    darazKeyword: "spinosad insecticide for plants",
    type: "insecticide",
  },
  {
    id: "imidacloprid-insecticide",
    name: {
      en: "Imidacloprid Systemic Insecticide",
      ur: "امیڈاکلوپرڈ کیڑے مار دوائی",
    },
    use: {
      en: "Systemic insecticide for severe sucking pest infestations (aphids, whiteflies, jassids).",
      ur: "رس چوسنے والے کیڑوں (افڈز، سفید مکھی، تیلا) کے شدید حملے کے لیے۔",
    },
    darazKeyword: "imidacloprid insecticide for plants",
    type: "insecticide",
  },
  {
    id: "neem-cake",
    name: {
      en: "Neem Cake (Khali) Soil Pest Control",
      ur: "نیم کی کھلی (مٹی کے کیڑوں کے لیے)",
    },
    use: {
      en: "Soil-applied organic pest control for root-feeding insects and soil pests.",
      ur: "مٹی اور جڑوں کو نقصان پہنچانے والے کیڑوں کی روک تھام کے لیے۔",
    },
    darazKeyword: "neem cake khali for plants",
    type: "insecticide",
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
