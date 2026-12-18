import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useSite } from "../context/SiteContext";
import type { Block, Media, Section } from "../lib/types";
import { telHref, useLang, whatsAppHref } from "../lib/useLang";
import { Cta, Prose, Reveal, Seo } from "../components/Chrome";
import { EnquiryForm } from "../components/EnquiryForm";
import { VenueImage } from "../components/VenueImage";

export function HomePage() {
  const { data } = useSite();
  if (!data) return null;
  return (
    <>
      {data.sections.map((section) => {
        if (section.key === "hero") return <Hero key={section.key} section={section} />;
        if (section.key === "introduction") return <Introduction key={section.key} section={section} />;
        if (section.key === "why") return <Why key={section.key} section={section} />;
        if (section.key === "amenities") return <Amenities key={section.key} section={section} />;
        if (section.key === "gallery") return <GalleryBand key={section.key} section={section} />;
        if (section.key === "services") return <ServicesBand key={section.key} section={section} />;
        if (section.key === "testimonials") return <Testimonials key={section.key} section={section} />;
        if (section.key === "visit") return <Visit key={section.key} section={section} />;
        return null;
      })}
    </>
  );
}

function Hero({ section }: { section: Section }) {
  const { data } = useSite();
  const { L, t } = useLang();
  const heroes = data?.images.hero ?? [];
  const [index] = useState(0);
  const hero = heroes[index];
  const onPhoto = Boolean(hero);
  const heading = L(section.heading) || t("hero.fallbackTitle");
  const body = L(section.body) || t("hero.fallbackBody");
  const image = hero?.variants.large?.url || hero?.variants.lightbox?.url;

  return (
    <section className={`relative flex min-h-[100svh] items-end ${onPhoto ? "text-ivory" : "bg-ivory text-maroon"}`}>
      {hero ? (
        <>
          <Helmet>
            <link rel="preload" as="image" href={image} />
          </Helmet>
          <div className="absolute inset-0">
            <VenueImage media={hero} sizes="100vw" priority fit="cover" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-maroon-deep/95 via-maroon-deep/60 to-maroon-deep/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-maroon-deep/70 via-maroon-deep/25 to-transparent" />
        </>
      ) : null}
      <div
        className={`page relative z-10 pb-24 pt-36 md:pb-28 ${
          onPhoto ? "[text-shadow:0_2px_18px_rgba(32,10,15,0.65)]" : ""
        }`}
      >
        <p className={`eyebrow ${onPhoto ? "text-ivory/90" : ""}`}>{L(data?.settings.tagline)}</p>
        <h1 className="mt-4 max-w-4xl font-serif text-[clamp(3rem,7vw,6.4rem)] leading-[0.95]">{heading}</h1>
        <p className={`mt-6 max-w-xl text-lg leading-relaxed ${onPhoto ? "text-ivory/95" : "text-ink/75"}`}>{body}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Cta href={section.cta_href} className="btn-solid">
            {L(section.cta_label)}
          </Cta>
          <Cta
            href={section.secondary_cta_href}
            className={onPhoto ? "btn-line-light bg-maroon-deep/40 backdrop-blur-[2px]" : "btn-line"}
          >
            {L(section.secondary_cta_label)}
          </Cta>
        </div>
      </div>
      <Seo
        path="/"
        title={L(data?.settings.seo_title) || data?.settings.site_name || "Pandurang Lawns"}
        description={L(data?.settings.seo_description)}
        image={image}
      />
    </section>
  );
}

function Introduction({ section }: { section: Section }) {
  const { data } = useSite();
  const { L } = useLang();
  const block = data?.blocks.home_intro;
  const photo = data?.images.venue[0];
  return (
    <section className="page grid items-center gap-12 py-20 md:grid-cols-2 md:py-28">
      <Reveal>
        <p className="eyebrow">{L(section.heading)}</p>
        <h2 className="mt-4 font-serif text-4xl leading-tight text-maroon md:text-5xl">{L(block?.title)}</h2>
        <Prose text={L(block?.body)} className="mt-6" />
        <Cta href={section.cta_href} className="btn-line mt-8">
          {L(section.cta_label)}
        </Cta>
      </Reveal>
      {photo ? <Photo media={photo} sizes="(min-width: 768px) 45vw, 100vw" /> : null}
    </section>
  );
}

function Why({ section }: { section: Section }) {
  const { data } = useSite();
  const { L } = useLang();
  const points = ["why_1", "why_2", "why_3"]
    .map((key) => data?.blocks[key])
    .filter((item): item is Block => Boolean(item && (L(item.title) || L(item.body))));
  if (!points.length) return null;
  return (
    <section className="border-y border-sand bg-cream">
      <div className="page py-20 md:py-28">
        <Reveal>
          <h2 className="max-w-xl font-serif text-4xl text-maroon md:text-5xl">{L(section.heading)}</h2>
        </Reveal>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {points.map((point, index) => (
            <Reveal key={point.key}>
              <p className="font-serif text-2xl text-gold">0{index + 1}</p>
              <h3 className="mt-3 font-serif text-3xl text-ink">{L(point.title)}</h3>
              <Prose text={L(point.body)} className="mt-4" />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Amenities({ section }: { section: Section }) {
  const { data } = useSite();
  const { L } = useLang();
  const items = data?.amenities ?? [];
  if (!items.length) return null;
  return (
    <section className="page py-20 md:py-28">
      <h2 className="font-serif text-4xl text-maroon md:text-5xl">{L(section.heading)}</h2>
      <dl className="mt-10 divide-y divide-sand border-y border-sand">
        {items.map((item) => (
          <div key={item.id} className="grid gap-2 py-5 md:grid-cols-[16rem_1fr] md:gap-8">
            <dt className="font-serif text-2xl text-ink">{L(item.name)}</dt>
            <dd className="text-ink/75">{L(item.description)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function GalleryBand({ section }: { section: Section }) {
  const { data } = useSite();
  const { L } = useLang();
  const images = data?.images.featured ?? [];
  if (!images.length) return null;
  return (
    <section className="page py-20 md:py-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="font-serif text-4xl text-maroon md:text-5xl">{L(section.heading)}</h2>
        <Cta href={section.cta_href || "/gallery"} className="btn-line">
          {L(section.cta_label)}
        </Cta>
      </div>
      <div className="mt-10 grid auto-rows-[9.5rem] grid-cols-2 gap-3 md:auto-rows-[12rem] md:grid-cols-4">
        {images.slice(0, 5).map((media, index) => (
          <Link
            key={media.id}
            to="/gallery"
            className={`overflow-hidden bg-sand ${index === 0 ? "col-span-2 row-span-2" : ""}`}
          >
            <VenueImage
              media={media}
              fit="cover"
              sizes={index === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
            />
          </Link>
        ))}
      </div>
    </section>
  );
}

function ServicesBand({ section }: { section: Section }) {
  const { data } = useSite();
  const { L } = useLang();
  const services = data?.services ?? [];
  if (!services.length) return null;
  return (
    <section className="border-t border-sand">
      <div className="page py-20 md:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="font-serif text-4xl text-maroon md:text-5xl">{L(section.heading)}</h2>
          <Cta href={section.cta_href || "/events"} className="btn-line">
            {L(section.cta_label)}
          </Cta>
        </div>
        <div className="mt-10 divide-y divide-sand border-y border-sand">
          {services.map((service) => (
            <div key={service.id} className="grid gap-4 py-7 md:grid-cols-[16rem_1fr_auto] md:items-center">
              <h3 className="font-serif text-3xl text-ink">
                <Link to={`/events/${service.slug}`}>{L(service.name)}</Link>
              </h3>
              <p className="text-ink/75">{L(service.summary)}</p>
              <Link to={`/contact?event=${service.slug}`} className="text-sm uppercase tracking-[0.16em] text-maroon">
                {L(section.secondary_cta_label) || "Enquire"}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials({ section }: { section: Section }) {
  const { data } = useSite();
  const { L } = useLang();
  const items = data?.testimonials ?? [];
  if (!items.length) return null;
  return (
    <section className="bg-forest text-ivory">
      <div className="page py-20 md:py-28">
        <h2 className="font-serif text-4xl md:text-5xl">{L(section.heading)}</h2>
        <div className="mt-12 grid gap-12 md:grid-cols-2">
          {items.map((item) => (
            <blockquote key={item.id}>
              <p className="font-serif text-3xl leading-snug">“{L(item.quote)}”</p>
              <footer className="mt-5 text-sm text-ivory/70">
                {item.author_name}
                {L(item.event_label) ? ` · ${L(item.event_label)}` : ""}
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}

function Visit({ section }: { section: Section }) {
  const { data } = useSite();
  const { L, t, lang } = useLang();
  const settings = data?.settings;
  if (!settings) return null;
  const whatsapp = whatsAppHref(settings.whatsapp, lang);
  const phone = telHref(settings.phone);
  return (
    <section className="page grid gap-14 py-20 md:grid-cols-2 md:py-28">
      <div>
        <p className="eyebrow">{t("contact.eyebrow")}</p>
        <h2 className="mt-4 font-serif text-4xl text-maroon md:text-5xl">{L(section.heading)}</h2>
        <Prose text={L(section.body)} className="mt-6" />
        <div className="mt-8 grid gap-4 text-ink/80">
          {phone ? (
            <a href={phone}>
              {t("contact.call")}: {settings.phone}
            </a>
          ) : null}
          {whatsapp ? <a href={whatsapp}>{t("contact.whatsapp")}</a> : null}
          {settings.email ? <a href={`mailto:${settings.email}`}>{settings.email}</a> : null}
          {L(settings.address) ? <p className="whitespace-pre-line">{L(settings.address)}</p> : null}
          {L(settings.hours) ? (
            <p>
              {t("contact.hours")}: {L(settings.hours)}
            </p>
          ) : null}
          {settings.maps_url ? (
            <a href={settings.maps_url} className="text-maroon" rel="noreferrer">
              {t("contact.directions")}
            </a>
          ) : null}
          {settings.maps_embed_url ? (
            <iframe
              title={t("contact.directions")}
              src={settings.maps_embed_url}
              className="mt-2 h-64 w-full border border-sand"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : null}
        </div>
      </div>
      <EnquiryForm />
    </section>
  );
}

function Photo({ media, sizes }: { media: Media; sizes: string }) {
  return (
    <div className="min-h-[22rem] overflow-hidden bg-sand">
      <VenueImage media={media} sizes={sizes} fit="cover" className="min-h-[22rem]" />
    </div>
  );
}
