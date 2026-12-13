"use client";

import { useRef, useState } from "react";
import { Leaf, Loader2, Sparkles, Trash2 } from "lucide-react";
import { compressImageStrongly } from "@/lib/imageCompression";
import type { CompressedImageResult, LanguageMode } from "@/lib/types";

interface ImageUploaderProps {
  language: LanguageMode;
  isAnalyzing: boolean;
  compressedImage: CompressedImageResult | null;
  plantName: string;
  onPlantNameChange: (value: string) => void;
  onImageReady: (result: CompressedImageResult | null) => void;
  onAnalyze: () => void;
}

export function ImageUploader({
  language,
  isAnalyzing,
  compressedImage,
  plantName,
  onPlantNameChange,
  onImageReady,
  onAnalyze,
}: ImageUploaderProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [fileErrorType, setFileErrorType] = useState<
    "invalid_type" | "unreadable" | null
  >(null);

  const isUrdu = language === "romanUrdu";

  const fileError =
    fileErrorType === "invalid_type"
      ? isUrdu
        ? "Baraye meharbani durust tasveer select karein (JPG, PNG, ya WebP)."
        : "Please select a valid image file (JPG, PNG, or WebP)."
      : fileErrorType === "unreadable"
        ? isUrdu
          ? "Ye photo parhi nahi ja saki. Dosri photo try karein."
          : "This photo could not be read. Please try another one."
        : null;

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    void handleFile(file);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setFileErrorType(null);

    if (file.type && !file.type.startsWith("image/")) {
      setFileErrorType("invalid_type");
      return;
    }

    try {
      setIsCompressing(true);
      const compressed = await compressImageStrongly(file);
      onImageReady(compressed);
    } catch {
      setFileErrorType("unreadable");
    } finally {
      setIsCompressing(false);
    }
  }

  function handleClear() {
    setFileErrorType(null);
    onImageReady(null);
    if (cameraInputRef.current) {
      cameraInputRef.current.value = "";
    }
    if (galleryInputRef.current) {
      galleryInputRef.current.value = "";
    }
  }

  return (
    <section className="rounded-[28px] border border-[#d6e7d9] bg-white/95 p-5 shadow-[0_12px_34px_rgba(45,90,63,0.06)] backdrop-blur-sm sm:p-7">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleInputChange}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleInputChange}
      />

      {!compressedImage ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex min-h-[220px] flex-col items-center justify-center rounded-3xl border-2 border-dashed px-5 py-10 text-center transition-all duration-200 sm:py-12 ${
            isDragging
              ? "border-[#35684b] bg-[#e9f5ec]"
              : "border-[#b9d6bf] bg-gradient-to-b from-[#fbfdf9] to-[#f2f9f3]"
          }`}
        >
          {isCompressing ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-10 w-10 animate-spin text-[#35684b]" />
              <p className="text-sm font-medium text-[#2c573e]">
                {isUrdu
                  ? "Tasveer tayyar ki ja rahi hai..."
                  : "Preparing your photo..."}
              </p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl border border-[#f5d5df] bg-gradient-to-br from-[#e2f2e5] via-[#eef7ef] to-[#fdeae3] text-[#2e6345] shadow-sm">
                <Leaf className="h-7 w-7" />
              </div>

              <h2 className="font-serif text-xl font-semibold text-[#1e3d2b] sm:text-2xl">
                {isUrdu
                  ? "Pode ya pattay ki tasveer upload karein 🌿"
                  : "Upload a plant or leaf photo 🌿"}
              </h2>

              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#526a5b]">
                {isUrdu
                  ? "Camera se taaza tasveer lein ya apni gallery se muntakhab karein (JPG, PNG, WebP)."
                  : "Snap a close-up photo with your camera or pick one from your gallery."}
              </p>

              <div className="mt-6 flex w-full max-w-md flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#35684b] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2a543c] hover:shadow sm:w-auto"
                >
                  <span aria-hidden="true">📷</span>
                  <span>{isUrdu ? "Photo Khenchein" : "Take Photo"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#f2c8b4] bg-[#fff5ee] px-6 py-3 text-sm font-semibold text-[#8a4326] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#fde9dc] hover:shadow sm:w-auto"
                >
                  <span aria-hidden="true">🖼️</span>
                  <span>
                    {isUrdu ? "Gallery Se Chunein" : "Choose from Gallery"}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="animate-soft-fade-in space-y-5">
          <div className="space-y-3 rounded-3xl border border-[#dceadf] bg-[#fbf9f4] p-3.5">
            <div className="overflow-hidden rounded-2xl bg-white/80 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={compressedImage.dataUrl}
                alt={
                  isUrdu
                    ? "Upload ki gayi pode ki tasveer"
                    : "Uploaded plant preview"
                }
                className="mx-auto max-h-80 w-full rounded-xl object-contain"
              />
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleClear}
                disabled={isAnalyzing}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#f3ccd6] bg-[#fff4f6] px-4 py-2 text-xs font-semibold text-[#98364c] transition-colors hover:bg-[#fde6eb] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{isUrdu ? "Tasveer hataein" : "Remove photo"}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="optional-plant-name"
              className="block text-sm font-medium text-[#27543a]"
            >
              {isUrdu ? "Pode ka naam (ikhtiyari)" : "Plant name (optional)"}
            </label>
            <input
              id="optional-plant-name"
              type="text"
              value={plantName}
              onChange={(e) => onPlantNameChange(e.target.value)}
              disabled={isAnalyzing}
              placeholder={
                isUrdu
                  ? "Maslan Tamatar, Gulab, Aam — khali chor dein agar maloom nahi"
                  : "e.g. Tomato, Rose, Mango — leave blank to auto-identify"
              }
              className="min-h-[44px] w-full rounded-2xl border border-[#cde0d1] bg-[#fffdf9] px-4 py-3 text-sm text-[#213328] placeholder:text-[#7c9284] transition focus:border-[#35684b] focus:outline-none focus:ring-2 focus:ring-[#88b996]/30 disabled:bg-[#f4f8f4]"
            />
          </div>

          <button
            type="button"
            onClick={onAnalyze}
            disabled={isAnalyzing}
            className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#d9754f] to-[#c96244] px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-[#c86642] hover:to-[#b95539] hover:shadow-md active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>
                  {isUrdu
                    ? "Aapke pode ka tajziya kiya ja raha hai..."
                    : "Analyzing your plant..."}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" />
                <span>
                  {isUrdu
                    ? "Pode aur Bimari ki Shanakht Karein"
                    : "Detect Plant & Disease"}
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {fileError && (
        <p className="mt-4 rounded-2xl border border-[#f3c6cf] bg-[#fff2f4] px-4 py-3 text-sm text-[#8e2a3f]">
          {fileError}
        </p>
      )}
    </section>
  );
}
