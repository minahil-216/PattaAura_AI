import type { CompressedImageResult } from "./types";

const MAX_DIMENSION = 1024;
const INITIAL_QUALITY = 0.85;
const TARGET_MAX_BYTES = 400 * 1024;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read the selected image file."));
    };
    img.src = objectUrl;
  });
}

function renderCompressedDataUrl(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): { dataUrl: string; width: number; height: number } {
  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is not available.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  return { dataUrl, width: canvas.width, height: canvas.height };
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64Part = dataUrl.split(",")[1] ?? "";
  return Math.floor((base64Part.length * 3) / 4);
}

/**
 * Compresses an image client-side (up to 1024px on the longest side without upscaling,
 * JPEG quality 0.85, targeting ~200-400 KB) while keeping leaf details sharp.
 */
export async function compressImageStrongly(
  file: File
): Promise<CompressedImageResult> {
  const img = await loadImage(file);
  const originalSizeKB = Math.max(1, Math.round(file.size / 1024));

  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: MAX_DIMENSION, quality: INITIAL_QUALITY },
    { maxDim: MAX_DIMENSION, quality: 0.75 },
    { maxDim: 896, quality: 0.7 },
    { maxDim: 768, quality: 0.65 },
  ];

  let result = renderCompressedDataUrl(
    img,
    attempts[0].maxDim,
    attempts[0].quality
  );

  for (const attempt of attempts.slice(1)) {
    if (estimateDataUrlBytes(result.dataUrl) <= TARGET_MAX_BYTES) {
      break;
    }
    result = renderCompressedDataUrl(img, attempt.maxDim, attempt.quality);
  }

  const compressedSizeKB = Math.max(
    1,
    Math.round(estimateDataUrlBytes(result.dataUrl) / 1024)
  );

  return {
    dataUrl: result.dataUrl,
    originalSizeKB,
    compressedSizeKB,
    width: result.width,
    height: result.height,
  };
}
