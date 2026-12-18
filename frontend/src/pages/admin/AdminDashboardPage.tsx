import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../../lib/api";
import type { AdminStats } from "../../lib/types";
import { useLang } from "../../lib/useLang";
import { AdminPageHeader, EnquiryStatusBadge, NoticeBanner, formatDateTime } from "./AdminUi";

const CHECK_ROUTES: Record<string, string> = {
  hero: "/admin/media",
  gallery: "/admin/media",
  phone: "/admin/settings",
  whatsapp: "/admin/settings",
  address: "/admin/settings",
  maps: "/admin/settings",
  seo: "/admin/settings",
};

export function AdminDashboardPage() {
  const { t, lang } = useLang();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<AdminStats>("/api/admin/stats")
      .then(setStats)
      .catch((err) => setError(err instanceof ApiError && err.message ? err.message : t("admin.dashboard.loadError")))
      .finally(() => setLoading(false));
  }, [t]);

  if (loading) {
    return <p className="py-12 font-serif text-2xl text-maroon">{t("admin.dashboard.loading")}</p>;
  }

  return (
    <div>
      <AdminPageHeader
        title={t("admin.dashboard.title")}
        description={t("admin.dashboard.description")}
        actions={
          <>
            <Link to="/admin/media" className="btn-solid min-h-10 px-4 text-xs">
              {t("admin.dashboard.uploadPhotos")}
            </Link>
            <Link to="/admin/settings" className="btn-line min-h-10 px-4 text-xs">
              {t("admin.dashboard.venueSettings")}
            </Link>
          </>
        }
      />

      <NoticeBanner kind="error" message={error} onDismiss={() => setError("")} />

      {stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={t("admin.dashboard.newEnquiries")}
              value={stats.enquiries_new}
              sub={t("admin.dashboard.totalEnquiries", { total: stats.enquiries_total })}
              to="/admin/enquiries"
            />
            <StatCard
              label={t("admin.dashboard.publishedPhotos")}
              value={stats.images_published}
              sub={t("admin.dashboard.photosSub", { total: stats.images_total, hidden: stats.images_hidden })}
              to="/admin/media"
            />
            <StatCard
              label={t("admin.dashboard.homepageSections")}
              value={`${stats.sections_enabled} / ${stats.sections_total}`}
              sub={t("admin.dashboard.visibleOnHomepage")}
              to="/admin/content"
            />
            <StatCard
              label={t("admin.dashboard.readinessChecks")}
              value={`${stats.checks.filter((c) => c.ok).length} / ${stats.checks.length}`}
              sub={t("admin.dashboard.launchEssentials")}
              to="/admin/settings"
            />
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-2">
            {/* Launch Readiness Checklist */}
            <section className="border border-sand bg-cream p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-serif text-2xl text-maroon">{t("admin.dashboard.launchChecklist")}</h2>
                <span className="text-xs uppercase tracking-[0.14em] text-muted">
                  {t("admin.dashboard.readyOf", {
                    ok: stats.checks.filter((c) => c.ok).length,
                    total: stats.checks.length,
                  })}
                </span>
              </div>
              <ul className="divide-y divide-sand">
                {stats.checks.map((check) => {
                  const to = CHECK_ROUTES[check.key] || "/admin/settings";
                  const cta = t(`admin.dashboard.checkCta.${check.key}`, { defaultValue: t("admin.dashboard.review") });
                  const label = t(`admin.dashboard.checkLabels.${check.key}`, { defaultValue: check.label });
                  return (
                    <li key={check.key} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="flex items-center gap-3">
                        {check.ok ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-forest" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-gold" />
                        )}
                        <span className={check.ok ? "text-ink" : "font-medium text-ink"}>{label}</span>
                      </div>
                      <Link
                        to={to}
                        className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.12em] text-maroon hover:underline"
                      >
                        <span>{check.ok ? t("admin.dashboard.review") : cta}</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Recent Enquiries */}
            <section className="border border-sand bg-cream p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-serif text-2xl text-maroon">{t("admin.dashboard.recentEnquiries")}</h2>
                <Link to="/admin/enquiries" className="text-xs uppercase tracking-[0.14em] text-maroon hover:underline">
                  {t("admin.dashboard.viewAll")}
                </Link>
              </div>
              {stats.recent_enquiries.length === 0 ? (
                <p className="py-6 text-sm text-muted">{t("admin.dashboard.noEnquiries")}</p>
              ) : (
                <ul className="divide-y divide-sand">
                  {stats.recent_enquiries.map((item) => (
                    <li key={item.id} className="py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-ink">{item.name}</p>
                          <p className="mt-0.5 text-xs text-muted">
                            {item.phone}
                            {item.event_type ? ` · ${item.event_type}` : ""}
                            {item.event_date ? ` · ${item.event_date}` : ""}
                          </p>
                        </div>
                        <EnquiryStatusBadge status={item.status} />
                      </div>
                      <p className="mt-1 text-xs text-muted">{formatDateTime(item.created_at, lang)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  to,
}: {
  label: string;
  value: string | number;
  sub: string;
  to: string;
}) {
  return (
    <Link to={to} className="block border border-sand bg-cream p-5 transition-colors hover:border-gold">
      <p className="text-xs uppercase tracking-[0.18em] text-muted">{label}</p>
      <p className="mt-2 font-serif text-4xl text-maroon">{value}</p>
      <p className="mt-2 text-xs text-muted">{sub}</p>
    </Link>
  );
}
