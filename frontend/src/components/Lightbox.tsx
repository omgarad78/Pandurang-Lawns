import { useEffect } from "react";
import { X } from "lucide-react";
import type { Media } from "../lib/types";
import { useLang } from "../lib/useLang";
import { VenueImage } from "./VenueImage";

export function Lightbox({
  items,
  index,
  onClose,
  onIndex,
}: {
  items: Media[];
  index: number;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const { t, L } = useLang();
  const media = items[index];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex((index + 1) % items.length);
      if (event.key === "ArrowLeft") onIndex((index - 1 + items.length) % items.length);
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [index, items.length, onClose, onIndex]);

  if (!media) return null;
  const caption = L(media.title) || L(media.alt);

  function swipe(startX: number, endX: number) {
    const delta = endX - startX;
    if (Math.abs(delta) < 40) return;
    onIndex(delta < 0 ? (index + 1) % items.length : (index - 1 + items.length) % items.length);
  }

  let touchStart = 0;

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-maroon-deep/95 text-ivory" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between px-4 py-4 md:px-8">
        <p className="text-sm tracking-wide text-ivory/70">
          {index + 1} / {items.length}
        </p>
        <button type="button" className="inline-flex min-h-12 min-w-12 items-center justify-center" onClick={onClose} aria-label={t("gallery.close")}>
          <X />
        </button>
      </div>
      <div
        className="relative flex flex-1 items-center justify-center px-4"
        onTouchStart={(event) => {
          touchStart = event.changedTouches[0]?.clientX ?? 0;
        }}
        onTouchEnd={(event) => swipe(touchStart, event.changedTouches[0]?.clientX ?? 0)}
      >
        <button
          type="button"
          className="absolute left-2 hidden min-h-12 min-w-12 items-center justify-center text-2xl md:inline-flex"
          onClick={() => onIndex((index - 1 + items.length) % items.length)}
          aria-label={t("gallery.previous")}
        >
          ‹
        </button>
        <VenueImage media={media} sizes="100vw" priority fit="contain" />
        <button
          type="button"
          className="absolute right-2 hidden min-h-12 min-w-12 items-center justify-center text-2xl md:inline-flex"
          onClick={() => onIndex((index + 1) % items.length)}
          aria-label={t("gallery.next")}
        >
          ›
        </button>
      </div>
      {caption ? <p className="px-6 pb-8 text-center font-serif text-2xl">{caption}</p> : <div className="pb-6" />}
    </div>
  );
}
