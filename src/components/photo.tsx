import Image from "next/image";

/**
 * One image element for the whole app.
 *
 * Local files under /public go through next/image, so a 390px phone downloads a
 * 390px AVIF/WebP instead of the full JPEG. A photo that lives on another host
 * (an upload URL) stays a plain img: next/image refuses unknown hosts, and a
 * missing remote pattern must never take a page down.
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
  src: string;
  alt?: string;
  className?: string;
  sizes?: string;
  fill?: boolean;
  width?: number;
  height?: number;
  priority?: boolean;
}) {
  const local = src.startsWith("/");

  if (!local) {
    return fill ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} className={`absolute inset-0 h-full w-full ${className}`} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} width={width} height={height} loading={priority ? "eager" : "lazy"} className={className} />
    );
  }

  return fill ? (
    <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={className} />
  ) : (
    <Image src={src} alt={alt} width={width ?? 64} height={height ?? 64} sizes={sizes} priority={priority} className={className} />
  );
}
