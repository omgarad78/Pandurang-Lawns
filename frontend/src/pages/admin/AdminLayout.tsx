import { useState } from "react";
import { Helmet } from "react-helmet-async";
import {
  Building2,
  ExternalLink,
  FileText,
  Images,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useLang } from "../../lib/useLang";
import { useAdminAuth } from "./AdminAuthContext";
import { AdminLangToggle } from "./AdminUi";

const NAV_ITEMS = [
  { to: "/admin", key: "admin.nav.overview", icon: LayoutDashboard, end: true },
  { to: "/admin/media", key: "admin.nav.media", icon: Images, end: false },
  { to: "/admin/enquiries", key: "admin.nav.enquiries", icon: Inbox, end: false },
  { to: "/admin/content", key: "admin.nav.content", icon: FileText, end: false },
  { to: "/admin/venue", key: "admin.nav.venue", icon: Building2, end: false },
  { to: "/admin/settings", key: "admin.nav.settings", icon: Settings, end: false },
] as const;

export function AdminLayout() {
  const { t, lang } = useLang();
  const { user, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate("/admin/login", { replace: true });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="border-b border-sand px-5 py-5">
          <Link to="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-3">
            <img src="/brand/emblem.png" alt="" className="h-11 w-auto" />
            <div>
              <p className="font-serif text-xl leading-none text-maroon">{t("admin.brand")}</p>
              <p className="mt-1 text-[0.65rem] uppercase tracking-[0.2em] text-muted">{t("admin.subtitle")}</p>
            </div>
          </Link>
          <div className="mt-4">
            <AdminLangToggle />
          </div>
        </div>
        <nav className="grid gap-1 p-3" aria-label="Admin navigation">
          {NAV_ITEMS.map(({ to, key, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 text-sm transition-colors ${
                  isActive
                    ? "bg-maroon text-ivory"
                    : "text-ink/80 hover:bg-sand/40 hover:text-maroon"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t(key)}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-sand p-4 text-sm">
        <Link
          to="/"
          target="_blank"
          rel="noreferrer"
          className="mb-4 flex items-center justify-between border border-sand bg-ivory px-3 py-2 text-xs uppercase tracking-[0.14em] text-maroon hover:border-maroon"
        >
          <span>{t("admin.nav.viewSite")}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <p className="truncate font-medium text-ink">{user?.name}</p>
        <p className="truncate text-xs text-muted">{user?.email}</p>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center gap-2 border border-sand px-3 py-2 text-xs uppercase tracking-[0.14em] text-muted hover:border-maroon hover:text-maroon"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t("admin.nav.signOut")}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ivory text-ink">
      <Helmet>
        <html lang={lang} />
        <meta name="robots" content="noindex,nofollow" />
        <title>{t("admin.metaTitle")}</title>
      </Helmet>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-sand bg-cream px-4 py-3 lg:hidden">
        <Link to="/admin" className="flex items-center gap-2.5">
          <img src="/brand/emblem.png" alt="" className="h-9 w-auto" />
          <span className="font-serif text-xl text-maroon">{t("admin.brand")}</span>
        </Link>
        <div className="flex items-center gap-2">
          <AdminLangToggle />
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? t("admin.nav.closeMenu") : t("admin.nav.openMenu")}
            className="inline-flex h-10 w-10 items-center justify-center text-maroon"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-sand bg-cream lg:sticky lg:top-0 lg:block lg:h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {menuOpen ? (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-72 border-r border-sand bg-cream">{sidebarContent}</div>
            <button
              type="button"
              aria-label={t("admin.nav.closeMenu")}
              onClick={() => setMenuOpen(false)}
              className="flex-1 bg-ink/40"
            />
          </div>
        ) : null}

        {/* Main Workspace */}
        <div className="min-w-0 flex-1">
          {user?.must_change_password ? (
            <div className="border-b border-gold bg-gold/20 px-6 py-3 text-sm text-ink">
              <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-maroon" />
                  <span>{t("admin.banner.defaultPassword")}</span>
                </div>
                <Link to="/admin/settings#password" className="text-xs font-medium uppercase tracking-[0.14em] text-maroon underline">
                  {t("admin.banner.changePassword")}
                </Link>
              </div>
            </div>
          ) : null}

          <main className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
