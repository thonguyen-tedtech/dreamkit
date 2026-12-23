"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { cn } from "@dreamkit/shared/lib/cn";

type ImageWithFallbackProps = Omit<ImageProps, "src"> & {
  src: string | undefined;
  /** Classes for the placeholder box (it fills the parent like `fill` images). */
  fallbackClassName?: string;
};

/**
 * next/image that swaps to a jersey placeholder when the source is missing or
 * fails to load (e.g. a dead remote product URL), instead of showing the
 * browser's broken-image icon and alt text.
 */
export function ImageWithFallback({ src, alt, fallbackClassName, ...props }: ImageWithFallbackProps) {
  // Remember which src failed, so a new src gets a fresh attempt.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <span
        role="img"
        aria-label={alt}
        className={cn(
          "absolute inset-0 grid place-items-center bg-surface text-muted/60",
          fallbackClassName,
        )}
      >
        <JerseyIcon />
      </span>
    );
  }

  return <Image {...props} src={src} alt={alt} onError={() => setFailedSrc(src)} />;
}

function JerseyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-1/2 max-h-10 max-w-10"
    >
      <path d="M8.5 3 4 5.5 2.5 10l3 1.2L6.5 10v11h11V10l1 1.2 3-1.2L20 5.5 15.5 3a3.5 3.5 0 0 1-7 0Z" />
    </svg>
  );
}
