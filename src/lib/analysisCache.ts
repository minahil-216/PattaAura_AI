import type { DiagnosisResponse, LanguageMode } from "./types";

const SESSION_CACHE_KEY = "pattaaura_analysis_cache_v2";
const MAX_CACHED_ENTRIES = 20;

const memoryCache = new Map<string, DiagnosisResponse>();

function fallbackHash(input: string): string {
  let hash1 = 0x811c9dc5;
  let hash2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    hash1 ^= code;
    hash1 = Math.imul(hash1, 0x01000193);
    hash2 ^= code + i;
    hash2 = Math.imul(hash2, 0x01000193);
  }
  return `${(hash1 >>> 0).toString(16).padStart(8, "0")}${(hash2 >>> 0).toString(16).padStart(8, "0")}`;
}

/**
 * Computes a deterministic hash for an image data URL using SHA-256 when available.
 */
export async function hashImageDataUrl(dataUrl: string): Promise<string> {
  if (
    typeof crypto !== "undefined" &&
    crypto.subtle &&
    typeof TextEncoder !== "undefined"
  ) {
    try {
      const bytes = new TextEncoder().encode(dataUrl);
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      // Fall back to deterministic hash if Web Crypto fails
    }
  }
  return fallbackHash(dataUrl);
}

function buildCacheKey(
  imageHash: string,
  plantName: string,
  language: LanguageMode
): string {
  return `${imageHash}:${plantName.trim().toLowerCase()}:${language}`;
}

function readSessionStorageCache(): Record<string, DiagnosisResponse> {
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, DiagnosisResponse>;
  } catch {
    return {};
  }
}

function writeSessionStorageCache(
  entries: Record<string, DiagnosisResponse>
): void {
  try {
    const keys = Object.keys(entries);
    const trimmedEntries: Record<string, DiagnosisResponse> = {};
    for (const key of keys.slice(-MAX_CACHED_ENTRIES)) {
      trimmedEntries[key] = entries[key];
    }
    window.sessionStorage.setItem(
      SESSION_CACHE_KEY,
      JSON.stringify(trimmedEntries)
    );
  } catch {
    // Ignore sessionStorage failures (e.g. blocked storage or quota exceeded)
  }
}

export function getCachedDiagnosis(
  imageHash: string,
  plantName: string,
  language: LanguageMode
): DiagnosisResponse | null {
  const key = buildCacheKey(imageHash, plantName, language);
  const inMemory = memoryCache.get(key);
  if (inMemory) {
    return inMemory;
  }

  const stored = readSessionStorageCache();
  const hit = stored[key];
  if (hit) {
    memoryCache.set(key, hit);
    return hit;
  }

  return null;
}

export function setCachedDiagnosis(
  imageHash: string,
  plantName: string,
  language: LanguageMode,
  diagnosis: DiagnosisResponse
): void {
  const key = buildCacheKey(imageHash, plantName, language);
  if (memoryCache.size >= MAX_CACHED_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) {
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, diagnosis);

  const stored = readSessionStorageCache();
  delete stored[key];
  stored[key] = diagnosis;
  writeSessionStorageCache(stored);
}
