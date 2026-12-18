import { Link } from "react-router-dom";
import { useSite } from "../context/SiteContext";
import { useLang } from "../lib/useLang";
import { PageIntro, Seo } from "../components/Chrome";

export function EventsPage() {
  const { data } = useSite();
  const { L, t } = useLang();
  if (!data) return null;
  const site = data.settings.site_name;
  return (
    <>
      <Seo path="/events" title={`${t("events.title")} — ${site}`} description={t("events.intro")} />
      <PageIntro eyebrow={t("events.eyebrow")} title={t("events.title")} text={t("events.intro")} />
      <section className="page pb-20">
        {data.services.length ? (
          <div className="divide-y divide-sand border-y border-sand">
            {data.services.map((service) => (
              <article key={service.id} className="grid gap-4 py-8 md:grid-cols-[1fr_auto] md:items-center">
                <div>
                  <h2 className="font-serif text-4xl text-maroon">
                    <Link to={`/events/${service.slug}`}>{L(service.name)}</Link>
                  </h2>
                  <p className="mt-3 max-w-2xl text-ink/75">{L(service.summary)}</p>
                </div>
                <Link to={`/contact?event=${service.slug}`} className="btn-line">
                  {t("events.enquire")}
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-lg text-ink/70">{t("events.empty")}</p>
        )}
      </section>
    </>
  );
}
