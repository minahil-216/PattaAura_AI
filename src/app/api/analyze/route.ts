import { NextResponse } from "next/server";
import { parseDiagnosisJson } from "@/lib/jsonParser";
import { PRODUCT_CATALOG } from "@/lib/products";
import type {
  DiagnosisResponse,
  LanguageMode,
  PlantIdentification,
} from "@/lib/types";

export const maxDuration = 60;

const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const MAX_IMAGE_DATA_URL_CHARS = 3.5 * 1024 * 1024;
const PLANTNET_TIMEOUT_MS = 8_000;
const AI_PROVIDER_TIMEOUT_MS = 15_000;
const MAX_OUTPUT_TOKENS = 1200;

const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-flash-lite-latest",
  "gemini-3.6-flash",
  "gemini-3-flash-preview",
] as const;
const NVIDIA_MODELS = [
  "minimaxai/minimax-m3.1-flash",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
  "moonshotai/kimi-k3.1-pro",
  "nvidia/nemotron-3.5-super-vl-120b-a12b",
] as const;
const OPENROUTER_MODELS = [
  "google/gemma-4-26b-a4b-it:free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
] as const;
const NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const GEMINI_ENDPOINT_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";
const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const PLANTNET_ENDPOINT = "https://my-api.plantnet.org/v2/identify/all";

type VisionProvider = "gemini" | "nvidia" | "openrouter";

interface PromptPlantContext {
  userPlantName?: string;
}

function buildPrompt(
  context: PromptPlantContext,
  language: LanguageMode
): string {
  const plantContext = context.userPlantName
    ? `The user identified this plant as "${context.userPlantName}". Diagnose the disease or condition for "${context.userPlantName}" only. Set "plantName.en" to the English common name (or "${context.userPlantName}"), and set "plantName.ur" to its natural common name in Urdu script (اردو رسم الخط، مثلاً "ٹماٹر"، "گلاب"، "ایلیفینٹ بش"؛ NEVER Roman Urdu). If no Urdu name exists, use the English common name.`
    : `Identify the plant using ONLY its common everyday name (never use a Latin/scientific name) in "plantName.en" (English) and "plantName.ur" (Urdu script, e.g. "ایلیفینٹ بش"; NEVER Roman Urdu), and diagnose its disease or condition from the photo. If no Urdu name is possible, put the English common name in "plantName.ur".`;

  const fertilizersText = PRODUCT_CATALOG.filter(
    (item) => item.type === "fertilizer"
  )
    .map((item) => `  - "${item.id}": ${item.use.en}`)
    .join("\n");
  const fungicidesText = PRODUCT_CATALOG.filter(
    (item) => item.type === "fungicide"
  )
    .map((item) => `  - "${item.id}": ${item.use.en}`)
    .join("\n");
  const insecticidesText = PRODUCT_CATALOG.filter(
    (item) => item.type === "insecticide"
  )
    .map((item) => `  - "${item.id}": ${item.use.en}`)
    .join("\n");

  const languageRule =
    language === "ur"
      ? `2. IMPORTANT — Selected language is Urdu ("ur"): Write EVERY "ur" field ("plantName.ur", "diseaseOrCondition.ur", "treatment.ur", "fertilizerOrMedicine[].reason.ur", and "whatWillImprove.ur") strictly in real, natural Urdu script (اردو رسم الخط، مثلاً "ایلیفینٹ بش" یا "پتوں پر فنگس کا اثر ہے"). NEVER use Roman Urdu (Urdu in Latin script) and NEVER mix English words into "ur" fields. Also fill "en" fields concisely in English.`
      : `2. Provide every text field in both English ("en") and natural Urdu script ("ur", e.g. "ایلیفینٹ بش"). NEVER use Roman Urdu anywhere.`;

  return `You are PattaAura AI, a fast plant & leaf disease assistant.
${plantContext}
Analyze the photo and reply with COMPACT single-line JSON ONLY (no markdown fences, no extra whitespace, no text outside JSON).

Allowed Product Catalog (choose ONLY from these IDs, maximum 3):
Fertilizers (ONLY when a genuine nutrient deficiency is visible):
${fertilizersText}
Fungicides (for fungal/bacterial leaf diseases):
${fungicidesText}
Insecticides (ONLY for insect/mite pest infestations):
${insecticidesText}

Rules:
1. If the photo is NOT a plant/leaf or is too unclear, set "isPlantOrLeaf" accordingly, "issueCategory":"uncertain", "confidence" below 50, and "fertilizerOrMedicine":[].
${languageRule}
3. Never output scientific/Latin plant names; use common everyday names only.
4. Set "issueCategory" to one of: "healthy", "fungal_or_bacterial", "pest_or_insect", "nutrient_deficiency", "watering_or_environmental", "viral", "uncertain".
5. Strict Product Rules:
   - Recommend fertilizers ONLY when a genuine nutritional deficiency is identified. NEVER recommend fertilizers for fungal/bacterial diseases, pest attacks, healthy plants, or overwatering.
   - For fungal diseases such as Tomato Early Blight, recommend appropriate disease management ("copper-fungicide" or "mancozeb-fungicide"; "sulfur-fungicide" for powdery mildew) — NEVER recommend "neem-oil" as a default for Tomato Early Blight.
   - Recommend insecticides ONLY for active insect/mite pest problems.
   - For healthy plants, overwatering/environmental stress, viral issues without insect vectors, or uncertain diagnosis, set "fertilizerOrMedicine": [].
   - NEVER invent product dosages, mixing ratios, or custom application instructions (no ml, grams, spoons, or spray schedules); tell users to follow the package label.
6. Keep every text field short and direct:
   - "diseaseOrCondition": 1 short sentence.
   - "treatment": at most 3 short, practical care tips in 1–2 concise sentences (no invented dosages).
   - "fertilizerOrMedicine": at most 3 matching product IDs from the catalog above, each with 1 short phrase for "reason" (or [] when none needed/uncertain). Never invent products.
   - "whatWillImprove": 1 short sentence.
7. Exact JSON keys:
{"isPlantOrLeaf":true,"plantName":{"en":"Elephant Bush","ur":"ایلیفینٹ بش"},"diseaseOrCondition":{"en":"...","ur":"..."},"isHealthy":false,"confidence":85,"issueCategory":"fungal_or_bacterial","treatment":{"en":"...","ur":"..."},"fertilizerOrMedicine":[{"id":"copper-fungicide","reason":{"en":"...","ur":"..."}}],"whatWillImprove":{"en":"...","ur":"..."}}`;
}

interface PlantNetApiResponse {
  results?: Array<{
    score?: number;
    species?: {
      scientificNameWithoutAuthor?: string;
      commonNames?: string[];
    };
  }>;
}

interface NvidiaCompletionResponse {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    completion_tokens_details?: {
      reasoning_tokens?: number;
    };
  };
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    finishReason?: string | null;
    content?: {
      parts?: Array<{
        text?: string;
        thought?: boolean;
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
    thoughtsTokenCount?: number;
  };
}

class RetryableDiagnosisError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

class UpstreamHttpError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

class UpstreamBusyError extends Error {
  status: number;

  constructor(message: string, status = 503) {
    super(message);
    this.status = status;
  }
}

function getBusyErrorMessage(language: LanguageMode): string {
  return language === "ur"
    ? "اے آئی سروس اس وقت مصروف ہے، براہِ کرم چند منٹ بعد دوبارہ کوشش کریں۔"
    : "The AI service is busy right now, please try again in a few minutes.";
}

function getTooLargeErrorMessage(language: LanguageMode): string {
  return language === "ur"
    ? "یہ تصویر تجزیے کے لیے بہت بڑی ہے۔ براہِ کرم کوئی دوسری تصویر آزمائیں۔"
    : "This photo is too large to analyze. Please try a different photo.";
}

function getLanguageFromHeader(request: Request): LanguageMode {
  return request.headers.get("x-language") === "ur" ? "ur" : "en";
}

interface PlantNetMatch {
  scientificName: string;
  commonName?: string;
  score: number;
}

function decodeImageDataUrl(dataUrl: string): {
  buffer: Buffer;
  mimeType: string;
  filename: string;
} {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
  if (!match) {
    throw new Error("Invalid base64 image data URL.");
  }
  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];
  const ext =
    mimeType === "image/png"
      ? "png"
      : mimeType === "image/webp"
        ? "webp"
        : "jpg";
  return {
    buffer: Buffer.from(base64Data, "base64"),
    mimeType,
    filename: `leaf.${ext}`,
  };
}

async function identifyWithPlantNet(
  imageDataUrl: string
): Promise<PlantNetMatch | null> {
  const startMs = Date.now();
  const plantNetKey = process.env.PLANTNET_API_KEY;
  if (!plantNetKey || plantNetKey === "your_plantnet_api_key_here") {
    console.log(
      `[PattaAura /api/analyze] Timing Pl@ntNet: ${Date.now() - startMs}ms (outcome: skipped_unconfigured)`
    );
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PLANTNET_TIMEOUT_MS);

  try {
    const { buffer, mimeType, filename } = decodeImageDataUrl(imageDataUrl);
    const formData = new FormData();
    const imageBlob = new Blob([new Uint8Array(buffer)], { type: mimeType });
    formData.append("images", imageBlob, filename);
    formData.append("organs", "leaf");

    const url = `${PLANTNET_ENDPOINT}?lang=en&api-key=${encodeURIComponent(plantNetKey)}`;
    const response = await fetch(url, {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text();
      console.warn("[PattaAura /api/analyze] Pl@ntNet HTTP error, continuing:", {
        status: response.status,
        body: errText.slice(0, 200),
      });
      console.log(
        `[PattaAura /api/analyze] Timing Pl@ntNet: ${Date.now() - startMs}ms (outcome: http_${response.status})`
      );
      return null;
    }

    const data = (await response.json()) as PlantNetApiResponse;
    const top = data.results?.[0];
    const scientificName = top?.species?.scientificNameWithoutAuthor?.trim();

    if (!top || typeof top.score !== "number" || !scientificName) {
      console.log(
        `[PattaAura /api/analyze] Timing Pl@ntNet: ${Date.now() - startMs}ms (outcome: no_match)`
      );
      return null;
    }

    const commonName =
      top.species?.commonNames
        ?.map((name) => name.trim())
        .find(
          (name) =>
            name.length > 0 &&
            name.toLowerCase() !== scientificName.toLowerCase()
        ) || undefined;
    const score = Math.max(0, Math.min(100, Math.round(top.score * 100)));

    console.log(
      `[PattaAura /api/analyze] Timing Pl@ntNet: ${Date.now() - startMs}ms (outcome: matched, score=${score})`
    );

    return {
      scientificName,
      commonName,
      score,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.name === "TimeoutError");
    console.warn(
      `[PattaAura /api/analyze] Timing Pl@ntNet: ${Date.now() - startMs}ms (outcome: ${
        isAbort ? "timeout_8s" : "error"
      })`
    );
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

class ModelFallbackError extends Error {
  status: number;
  moveToNextProvider: boolean;

  constructor(message: string, status: number, moveToNextProvider = false) {
    super(message);
    this.status = status;
    this.moveToNextProvider = moveToNextProvider;
  }
}

interface ProviderRequestConfig {
  provider: VisionProvider;
  label: string;
  models: readonly string[];
  buildRequest: (model: string) => {
    endpoint: string;
    headers: Record<string, string>;
    body: string;
  };
}

function buildChatCompletionsRequest(
  endpoint: string,
  apiKey: string,
  imageDataUrl: string,
  promptText: string
): (model: string) => {
  endpoint: string;
  headers: Record<string, string>;
  body: string;
} {
  return (model: string) => ({
    endpoint,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      top_p: 0.7,
      max_tokens: MAX_OUTPUT_TOKENS,
      stream: false,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: promptText,
            },
            {
              type: "image_url",
              image_url: {
                url: imageDataUrl,
              },
            },
          ],
        },
      ],
    }),
  });
}

async function fetchSingleModelOnce(
  config: ProviderRequestConfig,
  model: string,
  signal: AbortSignal
): Promise<Response> {
  const { label, buildRequest } = config;
  const { endpoint, headers, body } = buildRequest(model);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body,
      signal,
    });
  } catch (err) {
    const isAbort =
      signal.aborted ||
      (err instanceof Error &&
        (err.name === "AbortError" || err.name === "TimeoutError"));
    const reason = isAbort
      ? `timed out after ${AI_PROVIDER_TIMEOUT_MS / 1000}s`
      : err instanceof Error
        ? err.message
        : String(err);
    console.warn(
      `[PattaAura /api/analyze] ${label} request failed (${model}): ${reason}`
    );
    throw new ModelFallbackError(
      `${label} model ${model} ${reason}`,
      isAbort ? 504 : 503,
      true
    );
  }

  if (response.status === 503 || response.status === 429 || response.status === 408 || response.status === 504) {
    const errText = await response.text();
    console.warn(
      `[PattaAura /api/analyze] ${label} busy/timeout HTTP ${response.status} on ${model}; moving to next provider:`,
      errText.slice(0, 200)
    );
    throw new ModelFallbackError(
      `Model ${model} returned HTTP ${response.status}`,
      response.status,
      true
    );
  }

  if (
    response.status === 410 ||
    response.status === 403 ||
    ((config.provider === "openrouter" || config.provider === "gemini") &&
      (response.status === 404 || response.status === 502))
  ) {
    const errText = await response.text();
    console.warn(
      `[PattaAura /api/analyze] ${label} unavailable model HTTP ${response.status} on ${model}:`,
      errText.slice(0, 200)
    );
    throw new ModelFallbackError(
      `Model ${model} returned HTTP ${response.status}`,
      response.status,
      false
    );
  }

  if (!response.ok) {
    const errText = await response.text();
    console.error(`[PattaAura /api/analyze] ${label} HTTP error:`, {
      model,
      status: response.status,
      body: errText.slice(0, 200),
    });
    throw new UpstreamHttpError(
      `${label} API error (${response.status}): ${errText.slice(0, 200)}`,
      502
    );
  }

  return response;
}

function finalizeDiagnosis(
  provider: VisionProvider,
  providerLabel: string,
  model: string,
  attempt: number,
  rawContent: string,
  finishReason: string | null,
  metadata: Record<string, unknown>
): DiagnosisResponse {
  console.log(`[PattaAura /api/analyze] ${providerLabel} response:`, {
    provider,
    model,
    attempt,
    finish_reason: finishReason,
    ...metadata,
    content_preview:
      typeof rawContent === "string"
        ? rawContent.slice(0, 500)
        : String(rawContent),
  });

  if (finishReason === "length" || finishReason === "MAX_TOKENS") {
    throw new RetryableDiagnosisError(
      `The AI response was cut off before completion (finish_reason: ${finishReason}). Please try again.`,
      502
    );
  }

  if (!rawContent || typeof rawContent !== "string") {
    throw new RetryableDiagnosisError(
      `${providerLabel} API returned an empty response.`,
      502
    );
  }

  try {
    const parsed = parseDiagnosisJson(rawContent);
    console.log("[PattaAura /api/analyze] Model finally answered:", {
      provider,
      model,
      attempt,
    });
    return parsed;
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "AI response could not be parsed as valid JSON.";
    throw new RetryableDiagnosisError(message, 502);
  }
}

function parseCompletionResponse(
  provider: VisionProvider,
  providerLabel: string,
  model: string,
  attempt: number,
  data: NvidiaCompletionResponse
): DiagnosisResponse {
  const choice = data.choices?.[0];
  const finishReason = choice?.finish_reason ?? null;
  const rawContent = choice?.message?.content ?? "";
  const reasoningTokens =
    data.usage?.completion_tokens_details?.reasoning_tokens ?? null;

  return finalizeDiagnosis(
    provider,
    providerLabel,
    model,
    attempt,
    rawContent,
    finishReason,
    {
      usage: data.usage ?? null,
      reasoning_tokens: reasoningTokens,
    }
  );
}

function parseGeminiResponse(
  model: string,
  attempt: number,
  data: GeminiGenerateContentResponse
): DiagnosisResponse {
  const candidate = data.candidates?.[0];
  const finishReason = candidate?.finishReason ?? null;
  const parts = candidate?.content?.parts ?? [];
  const answerParts = parts.filter(
    (part) => !part.thought && typeof part.text === "string"
  );
  const rawContent = (answerParts.length > 0 ? answerParts : parts)
    .map((part) => part.text ?? "")
    .join("");

  return finalizeDiagnosis(
    "gemini",
    "Gemini",
    model,
    attempt,
    rawContent,
    finishReason,
    {
      usage: data.usageMetadata ?? null,
    }
  );
}

async function executeProvider<TResponse>(
  config: ProviderRequestConfig,
  parseResponse: (model: string, data: TResponse) => DiagnosisResponse,
  language: LanguageMode
): Promise<DiagnosisResponse> {
  const providerStartMs = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    AI_PROVIDER_TIMEOUT_MS
  );

  try {
    for (let i = 0; i < config.models.length; i++) {
      const model = config.models[i];
      try {
        const response = await fetchSingleModelOnce(
          config,
          model,
          controller.signal
        );
        const data = (await response.json()) as TResponse;
        const parsed = parseResponse(model, data);
        console.log(
          `[PattaAura /api/analyze] Timing ${config.label}: ${Date.now() - providerStartMs}ms (model=${model}, outcome=success)`
        );
        return parsed;
      } catch (err) {
        if (err instanceof ModelFallbackError) {
          if (err.moveToNextProvider || controller.signal.aborted) {
            console.log(
              `[PattaAura /api/analyze] Timing ${config.label}: ${Date.now() - providerStartMs}ms (model=${model}, outcome=fallback_provider)`
            );
            throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
          }
          if (i < config.models.length - 1) {
            console.warn(
              `[PattaAura /api/analyze] ${config.label} switching model from ${model} to ${config.models[i + 1]}.`
            );
            continue;
          }
          console.log(
            `[PattaAura /api/analyze] Timing ${config.label}: ${Date.now() - providerStartMs}ms (outcome=models_exhausted)`
          );
          throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
        }

        if (err instanceof RetryableDiagnosisError) {
          console.log(
            `[PattaAura /api/analyze] Timing ${config.label}: ${Date.now() - providerStartMs}ms (model=${model}, outcome=invalid_output)`
          );
          throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
        }

        if (err instanceof UpstreamHttpError) {
          console.log(
            `[PattaAura /api/analyze] Timing ${config.label}: ${Date.now() - providerStartMs}ms (model=${model}, outcome=http_error)`
          );
          throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
        }

        throw err;
      }
    }

    console.log(
      `[PattaAura /api/analyze] Timing ${config.label}: ${Date.now() - providerStartMs}ms (outcome=exhausted)`
    );
    throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
  } finally {
    clearTimeout(timeoutId);
  }
}

async function requestGeminiDiagnosis(
  imageDataUrl: string,
  promptText: string,
  language: LanguageMode
): Promise<DiagnosisResponse> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey || geminiKey === "your_gemini_api_key_here") {
    console.log(
      "[PattaAura /api/analyze] Timing Gemini: 0ms (outcome=skipped_unconfigured)"
    );
    throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
  }

  const { buffer, mimeType } = decodeImageDataUrl(imageDataUrl);
  const imageBase64 = buffer.toString("base64");

  const config: ProviderRequestConfig = {
    provider: "gemini",
    label: "Gemini",
    models: GEMINI_MODELS,
    buildRequest: (model: string) => ({
      endpoint: `${GEMINI_ENDPOINT_BASE}/${encodeURIComponent(model)}:generateContent`,
      headers: {
        "x-goog-api-key": geminiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: promptText },
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          topP: 0.7,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
        },
      }),
    }),
  };

  return executeProvider<GeminiGenerateContentResponse>(
    config,
    (model, data) => parseGeminiResponse(model, 1, data),
    language
  );
}

async function requestNvidiaDiagnosis(
  imageDataUrl: string,
  promptText: string,
  language: LanguageMode
): Promise<DiagnosisResponse> {
  const nvidiaKey = process.env.NVIDIA_API_KEY;
  if (!nvidiaKey || nvidiaKey === "your_nvidia_api_key_here") {
    console.log(
      "[PattaAura /api/analyze] Timing NVIDIA: 0ms (outcome=skipped_unconfigured)"
    );
    throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
  }

  const config: ProviderRequestConfig = {
    provider: "nvidia",
    label: "NVIDIA",
    models: NVIDIA_MODELS,
    buildRequest: buildChatCompletionsRequest(
      NVIDIA_ENDPOINT,
      nvidiaKey,
      imageDataUrl,
      promptText
    ),
  };

  return executeProvider<NvidiaCompletionResponse>(
    config,
    (model, data) =>
      parseCompletionResponse(config.provider, config.label, model, 1, data),
    language
  );
}

async function requestOpenRouterDiagnosis(
  imageDataUrl: string,
  promptText: string,
  language: LanguageMode
): Promise<DiagnosisResponse> {
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  if (!openRouterKey || openRouterKey === "your_openrouter_api_key_here") {
    console.log(
      "[PattaAura /api/analyze] Timing OpenRouter: 0ms (outcome=skipped_unconfigured)"
    );
    throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
  }

  const config: ProviderRequestConfig = {
    provider: "openrouter",
    label: "OpenRouter",
    models: OPENROUTER_MODELS,
    buildRequest: buildChatCompletionsRequest(
      OPENROUTER_ENDPOINT,
      openRouterKey,
      imageDataUrl,
      promptText
    ),
  };

  return executeProvider<NvidiaCompletionResponse>(
    config,
    (model, data) =>
      parseCompletionResponse(config.provider, config.label, model, 1, data),
    language
  );
}

async function runAiDiagnosis(
  imageDataUrl: string,
  promptText: string,
  language: LanguageMode
): Promise<DiagnosisResponse> {
  const providers = [
    () => requestGeminiDiagnosis(imageDataUrl, promptText, language),
    () => requestNvidiaDiagnosis(imageDataUrl, promptText, language),
    () => requestOpenRouterDiagnosis(imageDataUrl, promptText, language),
  ];

  for (const invokeProvider of providers) {
    try {
      return await invokeProvider();
    } catch (err) {
      if (err instanceof UpstreamBusyError) {
        continue;
      }
      throw err;
    }
  }

  throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
}

function isSameAsScientificName(
  candidate: string | undefined,
  scientificName: string
): boolean {
  if (!candidate) return false;
  return candidate.trim().toLowerCase() === scientificName.trim().toLowerCase();
}

function isInvalidUrduPlantName(
  candidate: string | undefined,
  scientificName?: string
): boolean {
  if (!candidate) return true;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed === "نامعلوم پودا") return true;
  if (trimmed.toLowerCase() === "unknown plant") return true;
  if (scientificName && isSameAsScientificName(trimmed, scientificName)) {
    return true;
  }
  return false;
}

export async function POST(request: Request) {
  const requestStartMs = Date.now();
  let language: LanguageMode = getLanguageFromHeader(request);
  let plantNetMatch: PlantNetMatch | null = null;

  try {
    const hasGemini =
      Boolean(process.env.GEMINI_API_KEY) &&
      process.env.GEMINI_API_KEY !== "your_gemini_api_key_here";
    const hasNvidia =
      Boolean(process.env.NVIDIA_API_KEY) &&
      process.env.NVIDIA_API_KEY !== "your_nvidia_api_key_here";
    const hasOpenRouter =
      Boolean(process.env.OPENROUTER_API_KEY) &&
      process.env.OPENROUTER_API_KEY !== "your_openrouter_api_key_here";

    if (!hasGemini && !hasNvidia && !hasOpenRouter) {
      console.log(
        `[PattaAura /api/analyze] Timing total: ${Date.now() - requestStartMs}ms (status=500_unconfigured)`
      );
      return NextResponse.json(
        {
          error:
            language === "ur"
              ? "اے آئی سروس ترتیب نہیں دی گئی۔ براہِ کرم سرور کی ترتیب چیک کریں۔"
              : "No AI provider key is configured. Please add your key to .env.local and restart the server.",
        },
        { status: 500 }
      );
    }

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
        return NextResponse.json(
          {
            error: getTooLargeErrorMessage(language),
            errorCode: "PAYLOAD_TOO_LARGE",
          },
          { status: 413 }
        );
      }
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        {
          error: getTooLargeErrorMessage(language),
          errorCode: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    let body: {
      imageDataUrl?: unknown;
      plantName?: unknown;
      language?: unknown;
    };
    try {
      body = JSON.parse(rawBody) as {
        imageDataUrl?: unknown;
        plantName?: unknown;
        language?: unknown;
      };
    } catch {
      return NextResponse.json(
        {
          error:
            language === "ur"
              ? "غلط درخواست۔ براہِ کرم دوبارہ کوشش کریں۔"
              : "Invalid request payload.",
        },
        { status: 400 }
      );
    }

    const imageDataUrl = body.imageDataUrl;
    const userPlantName =
      typeof body.plantName === "string" ? body.plantName.trim() : "";
    language = body.language === "ur" ? "ur" : "en";

    if (
      typeof imageDataUrl !== "string" ||
      !imageDataUrl.startsWith("data:image/")
    ) {
      return NextResponse.json(
        {
          error:
            language === "ur"
              ? "براہِ کرم درست تصویر اپ لوڈ کریں۔"
              : "Please provide a valid image.",
        },
        { status: 400 }
      );
    }

    if (imageDataUrl.length > MAX_IMAGE_DATA_URL_CHARS) {
      return NextResponse.json(
        {
          error: getTooLargeErrorMessage(language),
          errorCode: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      );
    }

    const promptText = buildPrompt(
      {
        userPlantName: userPlantName || undefined,
      },
      language
    );

    const plantNetPromise = userPlantName
      ? Promise.resolve<PlantNetMatch | null>(null)
      : identifyWithPlantNet(imageDataUrl);
    const aiPromise = runAiDiagnosis(imageDataUrl, promptText, language);

    const [plantNetSettled, aiSettled] = await Promise.allSettled([
      plantNetPromise,
      aiPromise,
    ]);

    if (plantNetSettled.status === "fulfilled") {
      plantNetMatch = plantNetSettled.value;
    }

    if (aiSettled.status === "rejected") {
      throw aiSettled.reason;
    }

    const diagnosis = aiSettled.value;

    if (userPlantName) {
      const commonEn =
        diagnosis.plantName.en && diagnosis.plantName.en !== "Unknown Plant"
          ? diagnosis.plantName.en
          : userPlantName;
      const commonUr = !isInvalidUrduPlantName(diagnosis.plantName.ur)
        ? diagnosis.plantName.ur
        : userPlantName;

      diagnosis.plantName = {
        en: commonEn,
        ur: commonUr,
      };
      diagnosis.plantIdentification = {
        source: "user",
        name: language === "ur" ? commonUr : commonEn,
      };
    } else if (plantNetMatch) {
      const safeAiEn = isSameAsScientificName(
        diagnosis.plantName.en,
        plantNetMatch.scientificName
      )
        ? ""
        : diagnosis.plantName.en;
      const safeAiUr = isInvalidUrduPlantName(
        diagnosis.plantName.ur,
        plantNetMatch.scientificName
      )
        ? ""
        : diagnosis.plantName.ur;

      const commonEn =
        plantNetMatch.commonName ||
        (safeAiEn && safeAiEn !== "Unknown Plant" ? safeAiEn : "") ||
        "Unknown Plant";
      const commonUr =
        safeAiUr || (commonEn !== "Unknown Plant" ? commonEn : "نامعلوم پودا");

      diagnosis.plantName = {
        en: commonEn,
        ur: commonUr,
      };
      diagnosis.plantIdentification = {
        source: "plantnet",
        name: language === "ur" ? commonUr : commonEn,
        ...(plantNetMatch.commonName
          ? { commonName: plantNetMatch.commonName }
          : {}),
        score: plantNetMatch.score,
      };
    } else {
      if (
        isInvalidUrduPlantName(diagnosis.plantName.ur) &&
        diagnosis.plantName.en &&
        diagnosis.plantName.en !== "Unknown Plant"
      ) {
        diagnosis.plantName.ur = diagnosis.plantName.en;
      }
      diagnosis.plantIdentification = {
        source: "nvidia",
        name:
          language === "ur"
            ? diagnosis.plantName.ur
            : diagnosis.plantName.en,
      };
    }

    console.log(
      `[PattaAura /api/analyze] Timing total: ${Date.now() - requestStartMs}ms (status=200)`
    );
    return NextResponse.json({ diagnosis });
  } catch (error) {
    if (error instanceof UpstreamBusyError) {
      const busyPlantIdentification: PlantIdentification | null =
        plantNetMatch?.commonName
          ? {
              source: "plantnet",
              name: plantNetMatch.commonName,
              commonName: plantNetMatch.commonName,
              score: plantNetMatch.score,
            }
          : null;
      console.log(
        `[PattaAura /api/analyze] Timing total: ${Date.now() - requestStartMs}ms (status=${error.status}_busy)`
      );
      return NextResponse.json(
        {
          error: getBusyErrorMessage(language),
          errorCode: "AI_SERVICE_BUSY",
          ...(busyPlantIdentification
            ? { plantIdentification: busyPlantIdentification }
            : {}),
        },
        { status: error.status }
      );
    }
    if (error instanceof RetryableDiagnosisError) {
      console.error("[PattaAura /api/analyze] Retryable error:", error.message);
      console.log(
        `[PattaAura /api/analyze] Timing total: ${Date.now() - requestStartMs}ms (status=${error.status})`
      );
      return NextResponse.json(
        {
          error:
            language === "ur"
              ? "اے آئی کا جواب درست طریقے سے پڑھا نہیں جا سکا۔ براہِ کرم دوبارہ کوشش کریں۔"
              : error.message,
        },
        { status: error.status }
      );
    }
    if (error instanceof UpstreamHttpError) {
      console.error("[PattaAura /api/analyze] Upstream error:", error.message);
      console.log(
        `[PattaAura /api/analyze] Timing total: ${Date.now() - requestStartMs}ms (status=${error.status})`
      );
      return NextResponse.json(
        {
          error:
            language === "ur"
              ? "تصویر کا تجزیہ نہیں ہو سکا۔ براہِ کرم دوبارہ کوشش کریں۔"
              : error.message,
        },
        { status: error.status }
      );
    }
    console.error("[PattaAura /api/analyze] Unexpected error:", error);
    console.log(
      `[PattaAura /api/analyze] Timing total: ${Date.now() - requestStartMs}ms (status=500)`
    );
    const message =
      language === "ur"
        ? "تجزیے کے دوران غیر متوقع مسئلہ پیش آیا۔ براہِ کرم دوبارہ کوشش کریں۔"
        : error instanceof Error
          ? error.message
          : "Unexpected analysis error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
