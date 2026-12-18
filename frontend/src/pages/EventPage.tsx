import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import type { ServicePayload } from "../lib/types";
import { useLang } from "../lib/useLang";
import { useSite } from "../context/SiteContext";
import { PageIntro, Prose, Seo } from "../components/Chrome";
import { VenueImage } from "../components/VenueImage";

export function EventPage() {
  const { slug = "" } = useParams();
  const { data } = useSite();
  const { L, t } = useLang();
  const [payload, setPayload] = useState<ServicePayload | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setPayload(null);
    setMissing(false);
    api<ServicePayload>(`/api/public/services/${slug}`)
      .then(setPayload)
      .catch(() => setMissing(true));
  }, [slug]);

  const site = data?.settings.site_name || "Pandurang Lawns";
  if (missing) {
    return (
      <div className="page py-40">
        <p className="font-serif text-4xl text-maroon">{t("events.missing")}</p>
        <Link to="/events" className="btn-line mt-8">
          {t("events.back")}
        </Link>
      </div>
    );
  }
  if (!payload) {
    return <p className="page py-40 font-serif text-3xl text-maroon">{t("common.loading")}</p>;
  }
  const service = payload.service;
  return (
    <>
      <Seo
        path={`/events/${service.slug}`}
        title={`${L(service.name)} — ${site}`}
        description={L(service.summary).slice(0, 160)}
        image={payload.images[0]?.variants.large?.url}
      />
      <PageIntro eyebrow={t("events.eyebrow")} title={L(service.name)} text={L(service.summary)} />
      <div className="page pb-8">
        <Prose text={L(service.description)} />
        <Link to={`/contact?event=${service.slug}`} className="btn-solid mt-8">
          {t("events.enquire")}
        </Link>
      </div>
      {payload.images.length ? (
        <section className="page pb-20">
          <h2 className="mb-6 font-serif text-3xl text-maroon">{t("events.photos")}</h2>
          <div className="masonry">
            {payload.images.map((media) => (
              <figure key={media.id}>
                <VenueImage media={media} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
              </figure>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
