import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { GalleryCategory, GalleryPayload, Media } from "../lib/types";
import { useLang } from "../lib/useLang";
import { useSite } from "../context/SiteContext";
import { PageIntro, Seo } from "../components/Chrome";
import { Lightbox } from "../components/Lightbox";
import { VenueImage } from "../components/VenueImage";

export function GalleryPage() {
  const { data } = useSite();
  const { t, L } = useLang();
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Media[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<GalleryCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    const query = new URLSearchParams({ page: String(page), page_size: "12" });
    if (category) query.set("category", category);
    api<GalleryPayload>(`/api/public/gallery?${query.toString()}`)
      .then((payload) => {
        if (ignore) return;
        setCategories(payload.categories);
        setTotal(payload.total);
        setItems((current) => (page === 1 ? payload.items : [...current, ...payload.items]));
      })
      .catch(() => {
        if (!ignore && page === 1) setItems([]);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [category, page]);

  const site = data?.settings.site_name || "Pandurang Lawns";

  return (
    <>
      <Seo path="/gallery" title={`${t("gallery.title")} — ${site}`} description={t("gallery.intro")} />
      <PageIntro eyebrow={t("gallery.eyebrow")} title={t("gallery.title")} text={t("gallery.intro")} />
      {categories.length ? (
        <div className="page flex gap-2 overflow-x-auto pb-8">
          <FilterButton active={category === ""} onClick={() => choose("")}>
            {t("gallery.all")}
          </FilterButton>
          {categories.map((item) => (
            <FilterButton key={item.slug} active={category === item.slug} onClick={() => choose(item.slug)}>
              {L(item.name)}
            </FilterButton>
          ))}
        </div>
      ) : null}
      <section className="page pb-20">
        {!loading && total === 0 ? (
          <p className="max-w-xl text-lg text-ink/70">{category ? t("gallery.emptyCategory") : t("gallery.preparing")}</p>
        ) : null}
        {total > 0 ? <p className="mb-6 text-sm text-muted">{t("gallery.count", { count: total })}</p> : null}
        <div className="masonry">
          {items.map((media, index) => (
            <figure key={media.id}>
              <button type="button" className="block w-full text-left" onClick={() => setOpen(index)}>
                <VenueImage media={media} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
              </button>
              {L(media.title) ? <figcaption className="mt-2 font-serif text-xl text-ink">{L(media.title)}</figcaption> : null}
            </figure>
          ))}
        </div>
        {items.length < total ? (
          <button type="button" className="btn-line mt-8" onClick={() => setPage((value) => value + 1)} disabled={loading}>
            {t("gallery.more")}
          </button>
        ) : null}
      </section>
      {open !== null ? (
        <Lightbox items={items} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />
      ) : null}
    </>
  );

  function choose(slug: string) {
    setCategory(slug);
    setPage(1);
  }
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 border px-4 py-2 text-sm ${active ? "border-maroon bg-maroon text-ivory" : "border-sand text-ink"}`}
    >
      {children}
    </button>
  );
}
