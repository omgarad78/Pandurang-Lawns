import { motion, useReducedMotion } from "framer-motion";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { useSite } from "../context/SiteContext";
import { useLang } from "../lib/useLang";

export function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function Cta({
  href,
  className,
  children,
}: {
  href?: string;
  className?: string;
  children: ReactNode;
}) {
  if (!href) return null;
  if (href.startsWith("/")) {
    return (
      <Link to={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className} rel="noreferrer">
      {children}
    </a>
  );
}

export function Prose({ text, className = "" }: { text: string; className?: string }) {
  if (!text.trim()) return null;
  return <div className={`whitespace-pre-line text-[1.05rem] leading-relaxed text-ink/80 ${className}`}>{text}</div>;
}

export function PageIntro({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text?: string;
}) {
  return (
    <header className="page pb-8 pt-32 md:pb-12 md:pt-40">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[1.05] text-maroon md:text-7xl">{title}</h1>
      {text ? <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink/75">{text}</p> : null}
    </header>
  );
}

export function Seo({
  title,
  description,
  path,
  image,
}: {
  title: string;
  description?: string;
  path: string;
  image?: string;
}) {
  const { data } = useSite();
  const { lang } = useLang();
  const base = (data?.settings.public_base_url || "").replace(/\/$/, "");
  const canonical = base ? `${base}${path}` : undefined;
  const imageUrl = image ? (image.startsWith("http") ? image : `${base}${image}`) : undefined;
  return (
    <Helmet>
      <html lang={lang} />
      <title>{title}</title>
      {description ? <meta name="description" content={description} /> : null}
      {canonical ? <link rel="canonical" href={canonical} /> : null}
      <meta property="og:title" content={title} />
      {description ? <meta property="og:description" content={description} /> : null}
      <meta property="og:type" content="website" />
      {canonical ? <meta property="og:url" content={canonical} /> : null}
      {imageUrl ? <meta property="og:image" content={imageUrl} /> : null}
    </Helmet>
  );
}

export function VenueJsonLd() {
  const { data } = useSite();
  const { L } = useLang();
  if (!data) return null;
  const settings = data.settings;
  const payload: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "EventVenue",
    name: settings.site_name,
  };
  const description = L(settings.seo_description);
  if (description) payload.description = description;
  if (settings.phone) payload.telephone = settings.phone;
  if (settings.email) payload.email = settings.email;
  if (settings.public_base_url) payload.url = settings.public_base_url;
  const address = L(settings.address);
  if (address) {
    payload.address = { "@type": "PostalAddress", streetAddress: address };
  }
  return (
    <Helmet>
      <script type="application/ld+json">{JSON.stringify(payload)}</script>
    </Helmet>
  );
}
