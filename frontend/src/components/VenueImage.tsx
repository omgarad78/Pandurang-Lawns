import type { Media } from "../lib/types";
import { useLang } from "../lib/useLang";

function srcSet(media: Media, keys: string[]) {
  return keys
    .map((key) => {
      const variant = media.variants[key];
      return variant ? `${variant.url} ${variant.width}w` : "";
    })
    .filter(Boolean)
    .join(", ");
}

type Props = {
  media: Media;
  sizes: string;
  priority?: boolean;
  fit?: "natural" | "cover" | "contain";
  className?: string;
};

export function VenueImage({ media, sizes, priority = false, fit = "natural", className = "" }: Props) {
  const { L } = useLang();
  const alt = L(media.alt) || L(media.title) || "Pandurang Lawns";
  const avif = srcSet(media, ["medium_avif", "large_avif", "lightbox_avif"]);
  const webp = srcSet(media, ["thumb", "medium", "large", "lightbox"]);
  const fallback = media.variants.fallback || media.variants.medium || media.variants.large;
  const position = `${media.focal_x * 100}% ${media.focal_y * 100}%`;

  const fitClass =
    fit === "cover"
      ? "h-full w-full object-cover"
      : fit === "contain"
        ? "mx-auto max-h-[78vh] w-auto max-w-full object-contain"
        : "h-auto w-full bg-sand";

  return (
    <picture className={fit === "cover" ? "block h-full w-full" : "block"}>
      {avif ? <source type="image/avif" srcSet={avif} sizes={sizes} /> : null}
      {webp ? <source type="image/webp" srcSet={webp} sizes={sizes} /> : null}
      <img
        src={fallback?.url}
        alt={alt}
        width={media.width}
        height={media.height}
        sizes={sizes}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        style={{ objectPosition: position }}
        className={`${fitClass} ${className}`}
      />
    </picture>
  );
}
