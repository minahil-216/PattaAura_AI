import type { CompressedImageResult } from "./types";

const MAX_DIMENSION = 1024;
const QUALITY_STEPS = [0.85, 0.75, 0.65] as const;
const TARGET_MAX_BYTES = Math.round(1.5 * 1024 * 1024);

interface LoadedDrawable {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

function loadImageElement(file: File): Promise<LoadedDrawable> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Could not read the selected image file."));
        return;
      }
      resolve({
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read the selected image file."));
    };
    img.src = objectUrl;
  });
}

async function loadImageWithOrientation(file: File): Promise<LoadedDrawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
      // Fall back to <img> decoding if createImageBitmap with options fails
    }
  }

  return loadImageElement(file);
}

function renderJpegDataUrl(
  drawable: LoadedDrawable,
  maxDimension: number,
  quality: number
): { dataUrl: string; width: number; height: number } {
  let { width, height } = drawable;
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
  ctx.drawImage(drawable.source, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  if (!dataUrl || !dataUrl.startsWith("data:image/jpeg")) {
    throw new Error("Could not encode image as JPEG.");
  }
  return { dataUrl, width: canvas.width, height: canvas.height };
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64Part = dataUrl.split(",")[1] ?? "";
  return Math.floor((base64Part.length * 3) / 4);
}

/**
 * Resizes an image client-side (longest side at most 1024px) respecting EXIF
 * orientation and re-encodes as JPEG (quality 0.85, stepping down to 0.75 / 0.65
 * if larger than ~1.5 MB).
 */
export async function compressImageStrongly(
  file: File
): Promise<CompressedImageResult> {
  const drawable = await loadImageWithOrientation(file);

  try {
    const originalSizeKB = Math.max(1, Math.round(file.size / 1024));

    let result = renderJpegDataUrl(drawable, MAX_DIMENSION, QUALITY_STEPS[0]);

    for (const quality of QUALITY_STEPS.slice(1)) {
      if (estimateDataUrlBytes(result.dataUrl) <= TARGET_MAX_BYTES) {
        break;
      }
      result = renderJpegDataUrl(drawable, MAX_DIMENSION, quality);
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
  } finally {
    drawable.cleanup();
  }
}
