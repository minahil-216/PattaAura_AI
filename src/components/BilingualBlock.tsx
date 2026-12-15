"use client";

import type { BilingualText, LanguageMode } from "@/lib/types";

interface BilingualBlockProps {
  text: BilingualText;
  mode: LanguageMode;
  className?: string;
}

export function BilingualBlock({
  text,
  mode,
  className = "",
}: BilingualBlockProps) {
  const isUrdu = mode === "ur";
  const content = isUrdu ? text.ur : text.en;
  return (
    <p className={`${isUrdu ? "leading-[2]" : "leading-relaxed"} ${className}`}>
      {content}
    </p>
  );
}
