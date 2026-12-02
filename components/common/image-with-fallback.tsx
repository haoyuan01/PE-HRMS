"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";

const FALLBACK_IMAGE = "/image-placeholder.svg";

export function ImageWithFallback({ src, alt, ...props }: ImageProps) {
  const [failedSrc, setFailedSrc] = useState<ImageProps["src"] | null>(null);
  const showFallback = !src || failedSrc === src;

  return (
    <Image
      {...props}
      src={showFallback ? FALLBACK_IMAGE : src}
      alt={showFallback && alt ? `${alt} (image unavailable)` : alt}
      // Load uploaded images directly, including local Laravel storage URLs.
      // This also lets load errors reach onError for unconfigured hosts.
      unoptimized
      onError={showFallback ? undefined : () => setFailedSrc(src)}
    />
  );
}
