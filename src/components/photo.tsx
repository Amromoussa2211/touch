"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * One image element for the whole app.
 *
 * Local files under /public go through next/image, so a 390px phone downloads a
 * 390px AVIF/WebP instead of the full JPEG. A photo that lives on another host
 * (an upload URL) stays a plain img: next/image refuses unknown hosts, and a
 * missing remote pattern must never take a page down.
 *
 * A photo that is missing, empty or fails to load (a path that 404s, a row whose
 * cover was never set) becomes a tinted tile with the first letter of the name,
 * never the browser's broken-image marker.
 */
export function Photo({
  src,
  alt = "",
  className = "",
  sizes,
  fill = false,
  width,
  height,
  priority = false,
}: {
  src?: string | null;
  alt?: string;
  className?: string;
  sizes?: string;
  fill?: boolean;
  width?: number;
  height?: number;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const letter = Array.from((alt || "Touch").trim())[0] ?? "T";
    return (
      <span
        aria-hidden
        className={`${fill ? "absolute inset-0 h-full w-full" : ""} grid place-items-center bg-blush2 font-kufi font-extrabold text-rosedeep ${className}`}
      >
        <span className="text-[clamp(13px,26%,30px)] leading-none opacity-70">{letter}</span>
      </span>
    );
  }

  const local = src.startsWith("/");
  const onError = () => setFailed(true);

  if (!local) {
    return fill ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} onError={onError} className={`absolute inset-0 h-full w-full ${className}`} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} width={width} height={height} loading={priority ? "eager" : "lazy"} onError={onError} className={className} />
    );
  }

  return fill ? (
    <Image src={src} alt={alt} fill sizes={sizes} priority={priority} onError={onError} className={className} />
  ) : (
    <Image src={src} alt={alt} width={width ?? 64} height={height ?? 64} sizes={sizes} priority={priority} onError={onError} className={className} />
  );
}
