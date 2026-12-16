"use client";
import Image, { type ImageProps } from "next/image";
import { useState } from "react";
export default function Poster({ src, alt, ...props }: ImageProps) {
  const [failed, set] = useState<ImageProps["src"]>();
  const fallback = failed === src || src === "/press-512.png";
  return (
    <Image
      {...props}
      src={fallback ? "/press-512.png" : src}
      alt={fallback ? "News of Tech · Image unavailable" : alt}
      unoptimized={typeof src === "string" && src.startsWith("http")}
      referrerPolicy="no-referrer"
      onError={() => set(src)}
    />
  );
}
