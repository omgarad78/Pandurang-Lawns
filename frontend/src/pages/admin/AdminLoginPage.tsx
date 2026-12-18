import { useState, type FormEvent } from "react";
import { Helmet } from "react-helmet-async";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../../lib/api";
import { useLang } from "../../lib/useLang";
import { useAdminAuth } from "./AdminAuthContext";
import { AdminLangToggle, NoticeBanner } from "./AdminUi";

export function AdminLoginPage() {
  const { t, lang } = useLang();
  const { user, loading, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || "/admin";

  const [email, setEmail] = useState("admin@panduranglawns.local");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!loading && user) {
    return <Navigate to={from} replace />;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.message) {
        setError(err.message);
      } else {
        setError(t("admin.login.error"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-ivory px-5 py-12">
      <Helmet>
        <html lang={lang} />
        <meta name="robots" content="noindex,nofollow" />
        <title>{t("admin.loginMetaTitle")}</title>
      </Helmet>
      <div className="w-full max-w-md border border-sand bg-cream p-8 md:p-10">
        <div className="mb-4 flex justify-end">
          <AdminLangToggle />
        </div>
        <div className="mb-8 text-center">
          <img src="/brand/emblem.png" alt="" className="mx-auto mb-4 h-20 w-auto" />
          <p className="eyebrow">{t("admin.login.eyebrow")}</p>
          <h1 className="mt-2 font-serif text-4xl text-maroon">{t("admin.brand")}</h1>
        </div>

        <NoticeBanner kind="error" message={error} onDismiss={() => setError("")} />

        <form onSubmit={onSubmit} className="grid gap-5">
          <div>
            <label htmlFor="admin-email" className="label">
              {t("admin.login.email")}
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field bg-ivory"
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="label">
              {t("admin.login.password")}
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field bg-ivory"
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-solid mt-2 w-full">
            {submitting ? t("admin.login.submitting") : t("admin.login.submit")}
          </button>
        </form>

        <div className="mt-8 border-t border-sand pt-5 text-center">
          <Link to="/" className="text-xs uppercase tracking-[0.16em] text-muted hover:text-maroon">
            {t("admin.login.returnSite")}
          </Link>
        </div>
      </div>
    </div>
  );
}
