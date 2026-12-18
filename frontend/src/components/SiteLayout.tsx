import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useSite } from "../context/SiteContext";
import { telHref, useLang, whatsAppHref } from "../lib/useLang";
import { VenueJsonLd } from "./Chrome";

const LINKS = [
  ["/", "nav.home"],
  ["/about", "nav.about"],
  ["/venue", "nav.venue"],
  ["/gallery", "nav.gallery"],
  ["/events", "nav.events"],
  ["/contact", "nav.contact"],
] as const;

export function SiteLayout() {
  const { data, error, reload } = useSite();
  const { t, lang, setLanguage, L } = useLang();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!data && !error) {
    return (
      <div className="grid min-h-screen place-items-center">
        <p className="font-serif text-4xl text-maroon">{t("common.loading")}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div>
          <p className="font-serif text-4xl text-maroon">{t("common.error")}</p>
          <button type="button" className="btn-solid mt-8" onClick={reload}>
            {t("common.retry")}
          </button>
        </div>
      </div>
    );
  }

  const overPhoto = location.pathname === "/" && data.images.hero.length > 0 && !scrolled && !open;
  const logo = data.images.logo;
  const whatsapp = whatsAppHref(data.settings.whatsapp, lang);
  const phone = telHref(data.settings.phone);
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[80] focus:bg-ivory focus:px-4 focus:py-2">
        {t("nav.skip")}
      </a>
      <VenueJsonLd />
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors ${
          overPhoto
            ? "bg-gradient-to-b from-maroon-deep/75 via-maroon-deep/40 to-transparent"
            : "border-b border-sand/80 bg-ivory/95 backdrop-blur"
        }`}
      >
        <div className="page flex h-20 items-center justify-between gap-4 md:h-24">
          <Link to="/" className={`shrink-0 ${overPhoto ? "bg-ivory/95 px-2 py-1" : ""}`} aria-label={data.settings.site_name}>
            <img
              src={logo?.variants.medium?.url || "/brand/emblem.png"}
              alt=""
              className="h-14 w-auto md:h-16"
            />
          </Link>
          <nav className="hidden items-center gap-6 lg:flex" aria-label={data.settings.site_name}>
            {LINKS.map(([href, key]) => (
              <NavLink
                key={href}
                to={href}
                end={href === "/"}
                className={({ isActive }) =>
                  `nav-link ${overPhoto ? "text-ivory/90 hover:text-ivory" : ""} ${
                    isActive ? (overPhoto ? "text-ivory" : "text-maroon") : ""
                  }`
                }
              >
                {t(key)}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 text-xs ${overPhoto ? "text-ivory" : "text-ink"}`} role="group" aria-label={t("language.label")}>
              <button type="button" className={`min-h-11 px-1 ${lang === "en" ? "underline decoration-gold underline-offset-4" : ""}`} aria-pressed={lang === "en"} onClick={() => setLanguage("en")}>
                EN
              </button>
              <span aria-hidden>/</span>
              <button type="button" className={`min-h-11 px-1 ${lang === "mr" ? "underline decoration-gold underline-offset-4" : ""}`} aria-pressed={lang === "mr"} onClick={() => setLanguage("mr")}>
                मराठी
              </button>
            </div>
            <Link to="/contact" className={`hidden md:inline-flex ${overPhoto ? "btn-line-light" : "btn-solid"}`}>
              {t("nav.enquire")}
            </Link>
            <button type="button" className={`inline-flex min-h-12 min-w-12 items-center justify-center lg:hidden ${overPhoto ? "text-ivory" : "text-maroon"}`} onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? t("nav.close") : t("nav.menu")}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {open ? (
        <div className="fixed inset-0 z-40 bg-ivory px-8 pt-28 lg:hidden">
          <nav className="grid gap-2">
            {LINKS.map(([href, key]) => (
              <Link key={href} to={href} className="border-b border-sand py-4 font-serif text-4xl text-maroon">
                {t(key)}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
      <main id="content" className="pb-24 md:pb-0">
        <Outlet />
      </main>
      <footer className="bg-maroon-deep text-ivory">
        <div className="page grid gap-10 py-16 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-serif text-4xl">{data.settings.site_name}</p>
            <p className="mt-4 max-w-sm text-ivory/75">{L(data.settings.tagline)}</p>
            <p className="mt-6 text-sm text-ivory/60">{t("footer.note")}</p>
          </div>
          <div className="grid content-start gap-3 text-sm">
            {LINKS.map(([href, key]) => (
              <Link key={href} to={href} className="text-ivory/80 hover:text-ivory">
                {t(key)}
              </Link>
            ))}
          </div>
          <div className="grid content-start gap-3 text-sm text-ivory/80">
            {data.settings.phone ? <a href={phone}>{data.settings.phone}</a> : null}
            {data.settings.email ? <a href={`mailto:${data.settings.email}`}>{data.settings.email}</a> : null}
            {L(data.settings.address) ? <p className="whitespace-pre-line">{L(data.settings.address)}</p> : null}
            {socialLinks(data.settings.social).length ? (
              <div className="mt-2 flex flex-wrap gap-4">
                {socialLinks(data.settings.social).map((item) => (
                  <a key={item.label} href={item.href} rel="noreferrer" className="text-gold">
                    {item.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="page py-5 text-xs tracking-wide text-ivory/50">
            © {year} {t("footer.rights")}
          </p>
        </div>
      </footer>
      <div className={`fixed inset-x-0 bottom-0 z-40 grid border-t border-sand bg-ivory md:hidden ${whatsapp ? "grid-cols-2" : "grid-cols-1"}`}>
        {whatsapp ? (
          <a href={whatsapp} className="flex min-h-14 items-center justify-center text-sm text-forest">
            {t("sticky.whatsapp")}
          </a>
        ) : null}
        <Link to="/contact" className="flex min-h-14 items-center justify-center bg-maroon text-sm text-ivory">
          {t("sticky.enquire")}
        </Link>
      </div>
    </div>
  );
}

function socialLinks(social: { facebook: string; instagram: string; youtube: string }) {
  return [
    ["Instagram", social.instagram],
    ["Facebook", social.facebook],
    ["YouTube", social.youtube],
  ]
    .filter((item): item is [string, string] => item[1].startsWith("http"))
    .map(([label, href]) => ({ label, href }));
}
