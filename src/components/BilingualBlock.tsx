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
  const content = mode === "romanUrdu" ? text.romanUrdu : text.en;
  return <p className={`leading-relaxed ${className}`}>{content}</p>;
}
