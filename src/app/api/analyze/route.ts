import { NextResponse } from "next/server";
import { parseDiagnosisJson } from "@/lib/jsonParser";
import type {
  DiagnosisResponse,
  LanguageMode,
  PlantIdentification,
} from "@/lib/types";

export const maxDuration = 60;

const NVIDIA_MODELS = [
  "nvidia/nemotron-3.5-super-vl-120b-a12b",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
  "minimaxai/minimax-m3.1-flash",
  "moonshotai/kimi-k3.1-pro",
] as const;
const GEMINI_MODELS = [
  "gemini-3.6-flash",
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-flash-lite-latest",
] as const;
const OPENROUTER_MODELS = [
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
] as const;
const NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const GEMINI_ENDPOINT_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";
const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const PLANTNET_ENDPOINT = "https://my-api.plantnet.org/v2/identify/all";
const NVIDIA_BUSY_RETRY_DELAYS_MS = [2000, 5000] as const;
const UPSTREAM_REQUEST_TIMEOUT_MS = 30_000;

type VisionProvider = "nvidia" | "gemini" | "openrouter";

function buildPrompt(knownPlantName?: string): string {
  const plantContext = knownPlantName
    ? `The plant in this photo has been identified as "${knownPlantName}". Diagnose the disease or condition for "${knownPlantName}" only, and set "plantName.en" to "${knownPlantName}" (with a natural Roman Urdu name/description in "plantName.romanUrdu").`
    : `Identify the plant and its disease or condition from the photo.`;

  return `You are PattaAura AI, a plant & leaf disease detection assistant.
${plantContext}
Analyze the uploaded photo and reply with VALID JSON ONLY. Do not include markdown code fences, explanations, or any text outside the JSON object.

Rules:
1. If the photo is NOT a plant/leaf, or is too blurry, dark, or unclear to diagnose reliably, set "isPlantOrLeaf" accordingly and set "confidence" below 50.
2. Provide every text field in both English ("en") and natural Roman Urdu ("romanUrdu").
3. Return this exact JSON structure:
{
  "isPlantOrLeaf": true,
  "plantName": { "en": "...", "romanUrdu": "..." },
  "diseaseOrCondition": { "en": "...", "romanUrdu": "..." },
  "isHealthy": false,
  "confidence": 85,
  "treatment": { "en": "...", "romanUrdu": "..." },
  "fertilizerOrMedicine": [
    {
      "name": "Product or active ingredient name",
      "type": "fertilizer" | "medicine" | "organic",
      "usage": { "en": "...", "romanUrdu": "..." }
    }
  ],
  "whatWillImprove": { "en": "...", "romanUrdu": "..." }
}`;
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

function getBusyErrorMessage(
  language: LanguageMode,
  plantNetName?: string
): string {
  const baseMessage =
    language === "romanUrdu"
      ? "AI service is waqt masroof hai, baraye meharbani kuch minute baad dobara koshish karein."
      : "The AI service is busy right now, please try again in a few minutes.";

  if (!plantNetName) {
    return baseMessage;
  }

  return language === "romanUrdu"
    ? `Pl@ntNet se shanakht shuda poda: ${plantNetName}. ${baseMessage}`
    : `Pl@ntNet identified plant: ${plantNetName}. ${baseMessage}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
): Promise<PlantIdentification | null> {
  const plantNetKey = process.env.PLANTNET_API_KEY;
  if (!plantNetKey || plantNetKey === "your_plantnet_api_key_here") {
    console.warn(
      "[PattaAura /api/analyze] PLANTNET_API_KEY not configured; falling back to NVIDIA-only."
    );
    return null;
  }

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
    });

    if (!response.ok) {
      const errText = await response.text();
      console.warn("[PattaAura /api/analyze] Pl@ntNet error, falling back:", {
        status: response.status,
        body: errText.slice(0, 300),
      });
      return null;
    }

    const data = (await response.json()) as PlantNetApiResponse;
    const top = data.results?.[0];
    const scientificName = top?.species?.scientificNameWithoutAuthor?.trim();

    if (!top || typeof top.score !== "number" || !scientificName) {
      console.warn(
        "[PattaAura /api/analyze] Pl@ntNet returned no species match; falling back."
      );
      return null;
    }

    const commonName = top.species?.commonNames?.[0]?.trim() || undefined;
    const score = Math.max(0, Math.min(100, Math.round(top.score * 100)));
    const displayName =
      commonName && commonName.toLowerCase() !== scientificName.toLowerCase()
        ? `${commonName} (${scientificName})`
        : scientificName;

    console.log("[PattaAura /api/analyze] Pl@ntNet match:", {
      name: displayName,
      scientificName,
      commonName: commonName ?? null,
      score,
    });

    return {
      source: "plantnet",
      name: displayName,
      scientificName,
      commonName,
      score,
    };
  } catch (err) {
    console.warn(
      "[PattaAura /api/analyze] Pl@ntNet request failed, falling back:",
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

class ModelFallbackError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface ProviderRequestConfig {
  provider: VisionProvider;
  label: string;
  models: readonly string[];
  busyRetryDelaysMs: readonly number[];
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
      max_tokens: 4096,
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

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  providerLabel: string,
  model: string
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.name === "TimeoutError");
    const reason = isAbort
      ? `timed out after ${timeoutMs / 1000}s`
      : err instanceof Error
        ? err.message
        : String(err);
    console.error(
      `[PattaAura /api/analyze] ${providerLabel} request error:`,
      { model, reason }
    );
    throw new ModelFallbackError(
      `${providerLabel} model ${model} ${reason}`,
      isAbort ? 504 : 503
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchSingleModelWithRetry(
  config: ProviderRequestConfig,
  model: string,
  attempt: number
): Promise<Response> {
  const { label, busyRetryDelaysMs, buildRequest } = config;
  const { endpoint, headers, body } = buildRequest(model);

  for (let busyRetry = 0; busyRetry <= busyRetryDelaysMs.length; busyRetry++) {
    const response = await fetchWithTimeout(
      endpoint,
      {
        method: "POST",
        headers,
        body,
      },
      UPSTREAM_REQUEST_TIMEOUT_MS,
      label,
      model
    );

    if (
      response.status === 410 ||
      response.status === 403 ||
      response.status === 408 ||
      response.status === 504 ||
      ((config.provider === "openrouter" || config.provider === "gemini") &&
        (response.status === 404 || response.status === 502))
    ) {
      const errText = await response.text();
      console.error(
        `[PattaAura /api/analyze] ${label} fallbackable HTTP ${response.status}:`,
        {
          model,
          attempt,
          status: response.status,
          body: errText.slice(0, 500),
        }
      );
      throw new ModelFallbackError(
        `Model ${model} returned HTTP ${response.status}`,
        response.status
      );
    }

    if (response.status === 503 || response.status === 429) {
      const errText = await response.text();
      console.error(
        `[PattaAura /api/analyze] ${label} busy/rate-limit HTTP error:`,
        {
          model,
          attempt,
          busyAttempt: busyRetry + 1,
          status: response.status,
          body: errText.slice(0, 500),
        }
      );

      if (busyRetry < busyRetryDelaysMs.length) {
        const delayMs = busyRetryDelaysMs[busyRetry];
        console.warn(
          `[PattaAura /api/analyze] Retrying ${model} in ${delayMs / 1000}s after HTTP ${response.status}.`
        );
        await sleep(delayMs);
        continue;
      }

      throw new ModelFallbackError(
        `Model ${model} exhausted retries on HTTP ${response.status}`,
        response.status
      );
    }

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[PattaAura /api/analyze] ${label} HTTP error:`, {
        model,
        attempt,
        status: response.status,
        body: errText.slice(0, 500),
      });
      throw new UpstreamHttpError(
        `${label} API error (${response.status}): ${errText.slice(0, 300)}`,
        502
      );
    }

    return response;
  }

  throw new ModelFallbackError(`Model ${model} exhausted retries`, 503);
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

async function requestNvidiaDiagnosisOnce(
  apiKey: string,
  imageDataUrl: string,
  promptText: string,
  attempt: number,
  language: LanguageMode
): Promise<DiagnosisResponse> {
  const config: ProviderRequestConfig = {
    provider: "nvidia",
    label: "NVIDIA",
    models: NVIDIA_MODELS,
    busyRetryDelaysMs: NVIDIA_BUSY_RETRY_DELAYS_MS,
    buildRequest: buildChatCompletionsRequest(
      NVIDIA_ENDPOINT,
      apiKey,
      imageDataUrl,
      promptText
    ),
  };

  for (let i = 0; i < config.models.length; i++) {
    const model = config.models[i];
    try {
      const response = await fetchSingleModelWithRetry(config, model, attempt);
      const data = (await response.json()) as NvidiaCompletionResponse;
      return parseCompletionResponse(
        config.provider,
        config.label,
        model,
        attempt,
        data
      );
    } catch (err) {
      if (err instanceof ModelFallbackError) {
        if (i < config.models.length - 1) {
          console.warn(
            `[PattaAura /api/analyze] Falling back from ${model} (HTTP ${err.status}) to ${config.models[i + 1]}.`
          );
        }
        continue;
      }
      throw err;
    }
  }

  throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
}

async function executeFallbackProvider<TResponse>(
  config: ProviderRequestConfig,
  parseResponse: (model: string, data: TResponse) => DiagnosisResponse,
  language: LanguageMode
): Promise<DiagnosisResponse> {
  for (let i = 0; i < config.models.length; i++) {
    const model = config.models[i];
    try {
      const response = await fetchSingleModelWithRetry(config, model, 1);
      const data = (await response.json()) as TResponse;
      return parseResponse(model, data);
    } catch (err) {
      if (
        err instanceof ModelFallbackError ||
        err instanceof RetryableDiagnosisError
      ) {
        if (i < config.models.length - 1) {
          console.warn(
            `[PattaAura /api/analyze] Falling back from ${config.label} ${model} (${err.message}) to ${config.models[i + 1]}.`
          );
        }
        continue;
      }
      if (err instanceof UpstreamHttpError) {
        console.error(
          `[PattaAura /api/analyze] ${config.label} non-retryable error on ${model}:`,
          err.message
        );
        break;
      }
      throw err;
    }
  }

  throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
}

async function requestGeminiDiagnosis(
  imageDataUrl: string,
  promptText: string,
  language: LanguageMode
): Promise<DiagnosisResponse> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey || geminiKey === "your_gemini_api_key_here") {
    console.warn(
      "[PattaAura /api/analyze] GEMINI_API_KEY not configured; falling back to OpenRouter."
    );
    throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
  }

  const { buffer, mimeType } = decodeImageDataUrl(imageDataUrl);
  const imageBase64 = buffer.toString("base64");

  const config: ProviderRequestConfig = {
    provider: "gemini",
    label: "Gemini",
    models: GEMINI_MODELS,
    busyRetryDelaysMs: [],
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
          maxOutputTokens: 4096,
        },
      }),
    }),
  };

  console.warn(
    "[PattaAura /api/analyze] All NVIDIA models failed; falling back to Gemini."
  );

  return executeFallbackProvider<GeminiGenerateContentResponse>(
    config,
    (model, data) => parseGeminiResponse(model, 1, data),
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
    console.warn(
      "[PattaAura /api/analyze] OPENROUTER_API_KEY not configured; cannot fall back to OpenRouter."
    );
    throw new UpstreamBusyError(getBusyErrorMessage(language), 503);
  }

  const config: ProviderRequestConfig = {
    provider: "openrouter",
    label: "OpenRouter",
    models: OPENROUTER_MODELS,
    busyRetryDelaysMs: [],
    buildRequest: buildChatCompletionsRequest(
      OPENROUTER_ENDPOINT,
      openRouterKey,
      imageDataUrl,
      promptText
    ),
  };

  console.warn(
    "[PattaAura /api/analyze] All Gemini models failed; falling back to OpenRouter."
  );

  return executeFallbackProvider<NvidiaCompletionResponse>(
    config,
    (model, data) =>
      parseCompletionResponse(config.provider, config.label, model, 1, data),
    language
  );
}

export async function POST(request: Request) {
  let language: LanguageMode = "en";
  let plantIdentification: PlantIdentification | null = null;

  try {
    const apiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey || apiKey === "your_nvidia_api_key_here") {
      return NextResponse.json(
        {
          error:
            "NVIDIA_API_KEY is not configured. Please add your key to .env.local and restart the server.",
        },
        { status: 500 }
      );
    }

    const body = (await request.json()) as {
      imageDataUrl?: unknown;
      plantName?: unknown;
      language?: unknown;
    };
    const imageDataUrl = body.imageDataUrl;
    const userPlantName =
      typeof body.plantName === "string" ? body.plantName.trim() : "";
    language = body.language === "romanUrdu" ? "romanUrdu" : "en";

    if (
      typeof imageDataUrl !== "string" ||
      !imageDataUrl.startsWith("data:image/")
    ) {
      return NextResponse.json(
        { error: "Please provide a valid compressed image data URL." },
        { status: 400 }
      );
    }

    if (userPlantName) {
      plantIdentification = {
        source: "user",
        name: userPlantName,
      };
    } else {
      plantIdentification = await identifyWithPlantNet(imageDataUrl);
    }

    const promptText = buildPrompt(plantIdentification?.name);

    let diagnosis: DiagnosisResponse;
    try {
      try {
        diagnosis = await requestNvidiaDiagnosisOnce(
          apiKey,
          imageDataUrl,
          promptText,
          1,
          language
        );
      } catch (firstErr) {
        if (!(firstErr instanceof RetryableDiagnosisError)) {
          throw firstErr;
        }
        console.warn(
          "[PattaAura /api/analyze] Retrying once after parse/response failure:",
          firstErr.message
        );
        diagnosis = await requestNvidiaDiagnosisOnce(
          apiKey,
          imageDataUrl,
          promptText,
          2,
          language
        );
      }
    } catch (nvidiaErr) {
      if (!(nvidiaErr instanceof UpstreamBusyError)) {
        throw nvidiaErr;
      }
      try {
        diagnosis = await requestGeminiDiagnosis(
          imageDataUrl,
          promptText,
          language
        );
      } catch (geminiErr) {
        if (!(geminiErr instanceof UpstreamBusyError)) {
          throw geminiErr;
        }
        diagnosis = await requestOpenRouterDiagnosis(
          imageDataUrl,
          promptText,
          language
        );
      }
    }

    if (plantIdentification) {
      diagnosis.plantName = {
        en: plantIdentification.name,
        romanUrdu: diagnosis.plantName.romanUrdu || plantIdentification.name,
      };
      diagnosis.plantIdentification = plantIdentification;
    } else {
      diagnosis.plantIdentification = {
        source: "nvidia",
        name: diagnosis.plantName.en,
      };
    }

    return NextResponse.json({ diagnosis });
  } catch (error) {
    if (error instanceof UpstreamBusyError) {
      const plantNetMatch =
        plantIdentification?.source === "plantnet" ? plantIdentification : null;
      return NextResponse.json(
        {
          error: getBusyErrorMessage(language, plantNetMatch?.name),
          errorCode: "AI_SERVICE_BUSY",
          ...(plantNetMatch ? { plantIdentification: plantNetMatch } : {}),
        },
        { status: error.status }
      );
    }
    if (
      error instanceof RetryableDiagnosisError ||
      error instanceof UpstreamHttpError
    ) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    const message =
      error instanceof Error ? error.message : "Unexpected analysis error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
