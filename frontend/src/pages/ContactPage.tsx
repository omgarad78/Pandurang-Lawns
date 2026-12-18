import { useSite } from "../context/SiteContext";
import { telHref, useLang, whatsAppHref } from "../lib/useLang";
import { PageIntro, Seo } from "../components/Chrome";
import { EnquiryForm } from "../components/EnquiryForm";

export function ContactPage() {
  const { data } = useSite();
  const { L, t, lang } = useLang();
  if (!data) return null;
  const settings = data.settings;
  const whatsapp = whatsAppHref(settings.whatsapp, lang);
  const phone = telHref(settings.phone);
  return (
    <>
      <Seo path="/contact" title={`${t("contact.title")} — ${settings.site_name}`} description={L(settings.seo_description)} />
      <PageIntro eyebrow={t("contact.eyebrow")} title={t("contact.title")} text={t("contact.intro")} />
      <section className="page grid gap-14 pb-20 md:grid-cols-2">
        <div className="grid content-start gap-5 text-ink/80">
          {phone ? (
            <p>
              {t("contact.call")}{" "}
              <a className="text-maroon" href={phone}>
                {settings.phone}
              </a>
            </p>
          ) : null}
          {whatsapp ? (
            <p>
              <a className="text-maroon" href={whatsapp}>
                {t("contact.whatsapp")}
              </a>
            </p>
          ) : null}
          {settings.email ? (
            <p>
              {t("contact.email")}{" "}
              <a className="text-maroon" href={`mailto:${settings.email}`}>
                {settings.email}
              </a>
            </p>
          ) : null}
          {L(settings.address) ? (
            <p>
              <span className="text-muted">{t("contact.address")}</span>
              <span className="mt-1 block whitespace-pre-line">{L(settings.address)}</span>
            </p>
          ) : null}
          {L(settings.hours) ? (
            <p>
              {t("contact.hours")}: {L(settings.hours)}
            </p>
          ) : null}
          {settings.maps_url ? (
            <a className="btn-line w-fit" href={settings.maps_url} rel="noreferrer">
              {t("contact.directions")}
            </a>
          ) : null}
          {settings.maps_embed_url ? (
            <iframe
              title={t("contact.directions")}
              src={settings.maps_embed_url}
              className="mt-2 h-80 w-full border border-sand"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : null}
        </div>
        <EnquiryForm />
      </section>
    </>
  );
}
