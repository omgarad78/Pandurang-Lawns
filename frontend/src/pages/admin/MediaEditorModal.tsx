import { useState, type FormEvent, type MouseEvent } from "react";
import { AlertTriangle, ExternalLink, Trash2, X } from "lucide-react";
import { ApiError, api } from "../../lib/api";
import type { AdminMedia, CategoryAdmin, Localized, PlacementOption, Service } from "../../lib/types";
import { useLang } from "../../lib/useLang";
import { LocalizedInputs, NoticeBanner, formatBytes } from "./AdminUi";

export function MediaEditorModal({
  asset,
  placements,
  categories,
  services,
  onClose,
  onSaved,
  onDeleted,
}: {
  asset: AdminMedia;
  placements: PlacementOption[];
  categories: CategoryAdmin[];
  services: Service[];
  onClose: () => void;
  onSaved: (updated: AdminMedia) => void;
  onDeleted: (id: number) => void;
}) {
  const { t, L } = useLang();
  const [title, setTitle] = useState<Localized>(asset.title);
  const [alt, setAlt] = useState<Localized>(asset.alt);
  const [description, setDescription] = useState<Localized>(asset.description);
  const [focalX, setFocalX] = useState(asset.focal_x);
  const [focalY, setFocalY] = useState(asset.focal_y);
  const [categoryId, setCategoryId] = useState<string>(asset.category_id ? String(asset.category_id) : "");
  const [isPublished, setIsPublished] = useState(asset.is_published);
  const [selectedPlacements, setSelectedPlacements] = useState<string[]>(asset.placements);
  const [selectedServices, setSelectedServices] = useState<number[]>(asset.service_ids);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  const previewUrl = asset.variants.large?.url || asset.variants.medium?.url || asset.variants.thumb?.url || "";

  function pickFocalPoint(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    setFocalX(Number(x.toFixed(3)));
    setFocalY(Number(y.toFixed(3)));
  }

  function togglePlacement(key: string) {
    setSelectedPlacements((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]));
  }

  function toggleService(id: number) {
    setSelectedServices((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const updated = await api<AdminMedia>(`/api/admin/media/${asset.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title,
          alt,
          description,
          focal_x: focalX,
          focal_y: focalY,
          category_id: categoryId ? Number(categoryId) : null,
          is_published: isPublished,
          placements: selectedPlacements,
          service_ids: selectedServices,
        }),
      });
      onSaved(updated);
    } catch (err) {
      setError(err instanceof ApiError && err.message ? err.message : t("admin.mediaEditor.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setError("");
    setDeleting(true);
    try {
      await api<{ ok: boolean }>(`/api/admin/media/${asset.id}`, { method: "DELETE" });
      onDeleted(asset.id);
    } catch (err) {
      setError(err instanceof ApiError && err.message ? err.message : t("admin.mediaEditor.deleteError"));
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/60">
      <div className="h-full w-full max-w-3xl overflow-y-auto bg-ivory p-6 shadow-2xl md:p-8">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-sand pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted">{t("admin.mediaEditor.eyebrow")}</p>
            <h2 className="mt-1 font-serif text-3xl text-maroon">{asset.original_filename || `#${asset.id}`}</h2>
            <p className="mt-1 text-xs text-muted">
              {asset.native_width} × {asset.native_height} px · {formatBytes(asset.file_size)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("admin.common.close")}
            className="inline-flex h-10 w-10 items-center justify-center border border-sand bg-cream text-ink hover:border-maroon"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <NoticeBanner kind="error" message={error} onDismiss={() => setError("")} />

        {asset.warnings.length > 0 ? (
          <div className="mb-6 border border-gold bg-gold/15 p-4 text-sm text-ink">
            <div className="flex items-center gap-2 font-medium text-maroon">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{t("admin.mediaEditor.qualityNotes")}</span>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink/85">
              {asset.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <form onSubmit={handleSave} className="grid gap-6">
          {/* Focal point picker */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="label mb-0">{t("admin.mediaEditor.focalPoint")}</p>
              <div className="flex items-center gap-4 text-xs text-muted">
                <span>
                  {Math.round(focalX * 100)}%, {Math.round(focalY * 100)}%
                </span>
                <a
                  href={`/api/media/${asset.id}/original`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-maroon hover:underline"
                >
                  <span>{t("admin.mediaEditor.original")}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
            <div
              onClick={pickFocalPoint}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") setFocalX((v) => Math.max(0, Number((v - 0.05).toFixed(2))));
                if (e.key === "ArrowRight") setFocalX((v) => Math.min(1, Number((v + 0.05).toFixed(2))));
                if (e.key === "ArrowUp") setFocalY((v) => Math.max(0, Number((v - 0.05).toFixed(2))));
                if (e.key === "ArrowDown") setFocalY((v) => Math.min(1, Number((v + 0.05).toFixed(2))));
              }}
              aria-label={t("admin.mediaEditor.focalPoint")}
              className="relative cursor-crosshair overflow-hidden border border-sand bg-sand/40"
            >
              <img src={previewUrl} alt="" className="block max-h-[22rem] w-full object-contain" />
              <span
                aria-hidden
                style={{ left: `${focalX * 100}%`, top: `${focalY * 100}%` }}
                className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ivory bg-maroon/80 shadow"
              />
            </div>
            <p className="mt-1.5 text-xs text-muted">{t("admin.mediaEditor.focalHelp")}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[0.68rem] uppercase tracking-[0.14em] text-muted">
                  {t("admin.mediaEditor.heroPreview")}
                </p>
                <div className="aspect-video overflow-hidden border border-sand bg-sand/40">
                  <img
                    src={previewUrl}
                    alt=""
                    style={{ objectPosition: `${focalX * 100}% ${focalY * 100}%` }}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
              <div>
                <p className="mb-1 text-[0.68rem] uppercase tracking-[0.14em] text-muted">
                  {t("admin.mediaEditor.cardPreview")}
                </p>
                <div className="aspect-[4/3] overflow-hidden border border-sand bg-sand/40">
                  <img
                    src={previewUrl}
                    alt=""
                    style={{ objectPosition: `${focalX * 100}% ${focalY * 100}%` }}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 border border-sand bg-cream p-4 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-maroon"
              />
              <span>{t("admin.mediaEditor.publishedOnSite")}</span>
            </label>

            <div>
              <label htmlFor="media-category" className="label">
                {t("admin.media.galleryCategory")}
              </label>
              <select
                id="media-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="field min-h-10 bg-ivory py-2 text-sm"
              >
                <option value="">{t("admin.mediaEditor.notInGallery")}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {L(cat.name) || cat.slug}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <LocalizedInputs
            label={t("admin.mediaEditor.captionLabel")}
            value={title}
            onChange={setTitle}
            placeholderEn={t("admin.mediaEditor.captionPhEn")}
            placeholderMr={t("admin.mediaEditor.captionPhMr")}
          />

          <LocalizedInputs
            label={t("admin.mediaEditor.altLabel")}
            value={alt}
            onChange={setAlt}
            placeholderEn={t("admin.mediaEditor.altPhEn")}
            placeholderMr={t("admin.mediaEditor.altPhMr")}
          />

          <LocalizedInputs
            label={t("admin.mediaEditor.extendedNote")}
            value={description}
            onChange={setDescription}
            multiline
            rows={2}
          />

          <div className="grid gap-6 md:grid-cols-2">
            <fieldset className="border border-sand bg-cream p-4">
              <legend className="px-1 text-xs uppercase tracking-[0.16em] text-muted">
                {t("admin.mediaEditor.placementsLegend")}
              </legend>
              <div className="mt-2 grid gap-2">
                {placements.map((pl) => (
                  <label key={pl.key} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={selectedPlacements.includes(pl.key)}
                      onChange={() => togglePlacement(pl.key)}
                      className="h-4 w-4 accent-maroon"
                    />
                    <span>{t(`admin.media.placementLabels.${pl.key}`, { defaultValue: pl.label })}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="border border-sand bg-cream p-4">
              <legend className="px-1 text-xs uppercase tracking-[0.16em] text-muted">
                {t("admin.mediaEditor.occasionsLegend")}
              </legend>
              <div className="mt-2 grid gap-2">
                {services.map((srv) => (
                  <label key={srv.id} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={selectedServices.includes(srv.id)}
                      onChange={() => toggleService(srv.id)}
                      className="h-4 w-4 accent-maroon"
                    />
                    <span>{L(srv.name) || srv.slug}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-sand pt-5">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-maroon hover:underline"
              >
                <Trash2 className="h-4 w-4" />
                <span>{t("admin.mediaEditor.deletePhoto")}</span>
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-xs text-maroon">{t("admin.mediaEditor.removePermanently")}</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="bg-maroon px-3 py-1.5 text-xs uppercase tracking-wider text-ivory hover:bg-maroon-deep"
                >
                  {deleting ? t("admin.mediaEditor.deleting") : t("admin.common.confirmDelete")}
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="text-xs text-muted underline">
                  {t("admin.common.cancel")}
                </button>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button type="button" onClick={onClose} className="btn-line min-h-10 px-4 text-xs">
                {t("admin.common.cancel")}
              </button>
              <button type="submit" disabled={saving} className="btn-solid min-h-10 px-5 text-xs">
                {saving ? t("admin.common.saving") : t("admin.mediaEditor.savePhoto")}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
