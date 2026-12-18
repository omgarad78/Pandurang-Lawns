import { Link } from "react-router-dom";
import { useSite } from "../context/SiteContext";
import { useLang } from "../lib/useLang";
import { PageIntro, Prose, Reveal, Seo } from "../components/Chrome";
import { VenueImage } from "../components/VenueImage";

export function AboutPage() {
  const { data } = useSite();
  const { L, t } = useLang();
  if (!data) return null;
  const story = data.blocks.about_story;
  const vision = data.blocks.about_vision;
  const values = data.blocks.about_values;
  const connection = data.blocks.about_connection;
  const site = data.settings.site_name;
  return (
    <>
      <Seo path="/about" title={`${t("nav.about")} — ${site}`} description={L(story?.body).slice(0, 160)} />
      <PageIntro eyebrow={t("about.eyebrow")} title={L(story?.title) || t("nav.about")} text={L(story?.body)} />
      {data.images.about.length ? (
        <div className="page grid gap-3 pb-8 md:grid-cols-2">
          {data.images.about.map((media) => (
            <VenueImage key={media.id} media={media} sizes="(min-width: 768px) 50vw, 100vw" />
          ))}
        </div>
      ) : null}
      <section className="page grid gap-12 py-12 md:grid-cols-2 md:py-16">
        <Reveal>
          <h2 className="font-serif text-4xl text-maroon">{L(vision?.title)}</h2>
          <Prose text={L(vision?.body)} className="mt-5" />
        </Reveal>
        <Reveal>
          <h2 className="font-serif text-4xl text-maroon">{L(values?.title)}</h2>
          <Prose text={L(values?.body)} className="mt-5" />
        </Reveal>
      </section>
      <section className="border-t border-sand bg-cream">
        <div className="page grid items-center gap-10 py-16 md:grid-cols-[16rem_1fr] md:py-24">
          <img src="/brand/emblem.png" alt="" className="mx-auto h-auto w-48" />
          <div>
            <h2 className="font-serif text-4xl text-maroon">{L(connection?.title)}</h2>
            <Prose text={L(connection?.body)} className="mt-5" />
            <Link to="/contact" className="btn-line mt-8">
              {t("nav.enquire")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
