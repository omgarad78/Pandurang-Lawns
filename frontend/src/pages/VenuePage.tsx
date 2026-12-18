import { useSite } from "../context/SiteContext";
import { useLang } from "../lib/useLang";
import { PageIntro, Prose, Seo } from "../components/Chrome";
import { VenueImage } from "../components/VenueImage";

export function VenuePage() {
  const { data } = useSite();
  const { L, t } = useLang();
  if (!data) return null;
  const intro = data.blocks.venue_intro;
  const site = data.settings.site_name;
  return (
    <>
      <Seo path="/venue" title={`${t("venue.title")} — ${site}`} description={L(intro?.body).slice(0, 160)} />
      <PageIntro eyebrow={t("venue.eyebrow")} title={L(intro?.title) || t("venue.title")} text={L(intro?.body)} />
      {data.images.venue.length ? (
        <div className="page grid gap-3 md:grid-cols-2">
          {data.images.venue.map((media, index) => (
            <div key={media.id} className={index === 0 ? "md:col-span-2" : ""}>
              <VenueImage media={media} sizes={index === 0 ? "100vw" : "(min-width: 768px) 50vw, 100vw"} />
            </div>
          ))}
        </div>
      ) : null}
      <section className="page py-16">
        {data.venue_details.length ? (
          <dl className="divide-y divide-sand border-y border-sand">
            {data.venue_details.map((detail) => (
              <div key={detail.id} className="grid gap-2 py-6 md:grid-cols-[16rem_1fr]">
                <dt className="font-serif text-2xl text-maroon">{L(detail.label)}</dt>
                <dd className="whitespace-pre-line text-lg text-ink/80">{L(detail.value)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="max-w-xl text-lg text-ink/70">{t("venue.empty")}</p>
        )}
        {data.amenities.length ? (
          <div className="mt-14 grid gap-8 md:grid-cols-2">
            {data.amenities.map((item) => (
              <article key={item.id}>
                <h2 className="font-serif text-3xl text-ink">{L(item.name)}</h2>
                <Prose text={L(item.description)} className="mt-3" />
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </>
  );
}
