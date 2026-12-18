import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useSite } from "../../context/SiteContext";
import { ApiError, api } from "../../lib/api";
import type { Settings } from "../../lib/types";
import { useLang } from "../../lib/useLang";
import { useAdminAuth } from "./AdminAuthContext";
import { AdminPageHeader, LocalizedInputs, NoticeBanner } from "./AdminUi";

export function AdminSettingsPage() {
  const { t } = useLang();
  const { reload: reloadSite } = useSite();
  const { clearUser } = useAdminAuth();
  const navigate = useNavigate();

  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    api<Settings>("/api/admin/settings")
      .then(setSettings)
      .catch((err) =>
        setNotice({
          kind: "error",
          text: err instanceof ApiError && err.message ? err.message : t("admin.settings.loadError"),
        })
      )
      .finally(() => setLoading(false));
  }, [t]);

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setNotice(null);
    setSavingSettings(true);
    try {
      const updated = await api<Settings>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          site_name: settings.site_name,
          tagline: settings.tagline,
          phone: settings.phone,
          whatsapp: settings.whatsapp,
          email: settings.email,
          address: settings.address,
          hours: settings.hours,
          maps_url: settings.maps_url,
          maps_embed_url: settings.maps_embed_url,
          facebook_url: settings.social.facebook,
          instagram_url: settings.social.instagram,
          youtube_url: settings.social.youtube,
          seo_title: settings.seo_title,
          seo_description: settings.seo_description,
          ga_measurement_id: settings.ga_measurement_id,
          public_base_url: settings.public_base_url,
        }),
      });
      setSettings(updated);
      setNotice({ kind: "success", text: t("admin.settings.saved") });
      reloadSite();
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.settings.saveError"),
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    setPasswordError("");
    if (newPassword !== confirmPassword) {
      setPasswordError(t("admin.settings.mismatch"));
      return;
    }
    setSavingPassword(true);
    try {
      await api<{ ok: boolean }>("/api/admin/password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      clearUser();
      navigate("/admin/login", { replace: true });
    } catch (err) {
      setPasswordError(err instanceof ApiError && err.message ? err.message : t("admin.settings.passwordError"));
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) {
    return <p className="py-12 font-serif text-2xl text-maroon">{t("admin.settings.loading")}</p>;
  }

  return (
    <div>
      <AdminPageHeader
        title={t("admin.settings.title")}
        description={t("admin.settings.description")}
      />

      {notice ? <NoticeBanner kind={notice.kind} message={notice.text} onDismiss={() => setNotice(null)} /> : null}

      {settings ? (
        <form onSubmit={saveSettings} className="grid gap-8">
          <section className="border border-sand bg-cream p-6">
            <h2 className="mb-5 font-serif text-2xl text-maroon">{t("admin.settings.venueIdentity")}</h2>
            <div className="grid gap-5">
              <div>
                <label className="label">{t("admin.settings.venueName")}</label>
                <input
                  type="text"
                  value={settings.site_name}
                  onChange={(e) => setSettings({ ...settings, site_name: e.target.value })}
                  className="field max-w-md min-h-10 bg-ivory py-2 text-sm"
                />
              </div>
              <LocalizedInputs
                label={t("admin.settings.tagline")}
                value={settings.tagline}
                onChange={(tagline) => setSettings({ ...settings, tagline })}
              />
            </div>
          </section>

          <section className="border border-sand bg-cream p-6">
            <h2 className="mb-5 font-serif text-2xl text-maroon">{t("admin.settings.contactLocation")}</h2>
            <div className="grid gap-5">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="label">{t("admin.settings.phone")}</label>
                  <input
                    type="tel"
                    value={settings.phone}
                    onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="label">{t("admin.settings.whatsapp")}</label>
                  <input
                    type="tel"
                    value={settings.whatsapp}
                    onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })}
                    placeholder="919876543210"
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="label">{t("admin.settings.email")}</label>
                  <input
                    type="email"
                    value={settings.email}
                    onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                    placeholder="office@panduranglawns.com"
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
              </div>

              <LocalizedInputs
                label={t("admin.settings.address")}
                value={settings.address}
                onChange={(address) => setSettings({ ...settings, address })}
                multiline
                rows={2}
              />

              <LocalizedInputs
                label={t("admin.settings.visitingHours")}
                value={settings.hours}
                onChange={(hours) => setSettings({ ...settings, hours })}
                placeholderEn={t("admin.settings.hoursPhEn")}
                placeholderMr={t("admin.settings.hoursPhMr")}
              />

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="label">{t("admin.settings.mapsLink")}</label>
                  <input
                    type="url"
                    value={settings.maps_url}
                    onChange={(e) => setSettings({ ...settings, maps_url: e.target.value })}
                    placeholder="https://maps.app.goo.gl/..."
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="label">{t("admin.settings.mapsEmbed")}</label>
                  <input
                    type="text"
                    value={settings.maps_embed_url}
                    onChange={(e) => setSettings({ ...settings, maps_embed_url: e.target.value })}
                    placeholder="https://www.google.com/maps/embed?pb=..."
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="border border-sand bg-cream p-6">
            <h2 className="mb-5 font-serif text-2xl text-maroon">{t("admin.settings.socialSeo")}</h2>
            <div className="grid gap-5">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="label">{t("admin.settings.instagram")}</label>
                  <input
                    type="url"
                    value={settings.social.instagram}
                    onChange={(e) =>
                      setSettings({ ...settings, social: { ...settings.social, instagram: e.target.value } })
                    }
                    placeholder="https://instagram.com/..."
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="label">{t("admin.settings.facebook")}</label>
                  <input
                    type="url"
                    value={settings.social.facebook}
                    onChange={(e) =>
                      setSettings({ ...settings, social: { ...settings.social, facebook: e.target.value } })
                    }
                    placeholder="https://facebook.com/..."
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="label">{t("admin.settings.youtube")}</label>
                  <input
                    type="url"
                    value={settings.social.youtube}
                    onChange={(e) =>
                      setSettings({ ...settings, social: { ...settings.social, youtube: e.target.value } })
                    }
                    placeholder="https://youtube.com/..."
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
              </div>

              <LocalizedInputs
                label={t("admin.settings.seoTitle")}
                value={settings.seo_title}
                onChange={(seo_title) => setSettings({ ...settings, seo_title })}
              />

              <LocalizedInputs
                label={t("admin.settings.seoDescription")}
                value={settings.seo_description}
                onChange={(seo_description) => setSettings({ ...settings, seo_description })}
                multiline
                rows={2}
              />

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="label">{t("admin.settings.publicUrl")}</label>
                  <input
                    type="url"
                    value={settings.public_base_url}
                    onChange={(e) => setSettings({ ...settings, public_base_url: e.target.value })}
                    placeholder="https://panduranglawns.com"
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="label">{t("admin.settings.gaId")}</label>
                  <input
                    type="text"
                    value={settings.ga_measurement_id}
                    onChange={(e) => setSettings({ ...settings, ga_measurement_id: e.target.value })}
                    placeholder="G-XXXXXXXXXX"
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button type="submit" disabled={savingSettings} className="btn-solid min-h-11 px-6 text-xs">
                {savingSettings ? t("admin.common.saving") : t("admin.settings.saveSettings")}
              </button>
            </div>
          </section>
        </form>
      ) : null}

      <section id="password" className="mt-8 border border-sand bg-cream p-6">
        <h2 className="mb-2 font-serif text-2xl text-maroon">{t("admin.settings.changePassword")}</h2>
        <p className="mb-5 text-sm text-muted">{t("admin.settings.passwordPolicy")}</p>

        <NoticeBanner kind="error" message={passwordError} onDismiss={() => setPasswordError("")} />

        <form onSubmit={savePassword} className="grid max-w-md gap-4">
          <div>
            <label className="label">{t("admin.settings.currentPassword")}</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="field min-h-10 bg-ivory py-2 text-sm"
            />
          </div>
          <div>
            <label className="label">{t("admin.settings.newPassword")}</label>
            <input
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="field min-h-10 bg-ivory py-2 text-sm"
            />
          </div>
          <div>
            <label className="label">{t("admin.settings.confirmPassword")}</label>
            <input
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="field min-h-10 bg-ivory py-2 text-sm"
            />
          </div>
          <button type="submit" disabled={savingPassword} className="btn-line mt-2 w-fit min-h-10 px-5 text-xs">
            {savingPassword ? t("admin.settings.updating") : t("admin.settings.updatePassword")}
          </button>
        </form>
      </section>
    </div>
  );
}
