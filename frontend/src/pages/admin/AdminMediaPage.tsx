import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  GripVertical,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useSite } from "../../context/SiteContext";
import { ApiError, api } from "../../lib/api";
import type { AdminMedia, CategoryAdmin, MediaListPayload, PlacementOption, Service } from "../../lib/types";
import { useLang } from "../../lib/useLang";
import { AdminPageHeader, NoticeBanner, moveItem } from "./AdminUi";
import { MediaEditorModal } from "./MediaEditorModal";

export function AdminMediaPage() {
  const { t, L } = useLang();
  const { reload: reloadSite } = useSite();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<AdminMedia[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [placements, setPlacements] = useState<PlacementOption[]>([]);
  const [categories, setCategories] = useState<CategoryAdmin[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterPlacement, setFilterPlacement] = useState("");
  const [filterService, setFilterService] = useState("");
  const [filterPublished, setFilterPublished] = useState("");

  const [showUpload, setShowUpload] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadCategory, setUploadCategory] = useState("");
  const [uploadPlacements, setUploadPlacements] = useState<string[]>([]);
  const [uploadServices, setUploadServices] = useState<number[]>([]);
  const [uploadPublish, setUploadPublish] = useState(false);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [reorderMode, setReorderMode] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  const [editing, setEditing] = useState<AdminMedia | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const pageSize = reorderMode ? 100 : 24;

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      if (q.trim()) params.set("q", q.trim());
      if (filterCategory) params.set("category_id", filterCategory);
      if (filterPlacement) params.set("placement", filterPlacement);
      if (filterService) params.set("service_id", filterService);
      if (filterPublished) params.set("published", filterPublished);
      const res = await api<MediaListPayload>(`/api/admin/media?${params.toString()}`);
      setItems(res.items);
      setTotal(res.total);
      setPlacements(res.placements);
      setCategories(res.categories);
      setServices(res.services);
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.media.loadError"),
      });
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, q, filterCategory, filterPlacement, filterService, filterPublished, t]);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  function resetFilters() {
    setQ("");
    setFilterCategory("");
    setFilterPlacement("");
    setFilterService("");
    setFilterPublished("");
    setPage(1);
    setSelectedIds([]);
  }

  async function uploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (!files.length) return;
    if (files.length > 30) {
      setNotice({ kind: "error", text: t("admin.media.maxFilesError") });
      return;
    }
    setUploading(true);
    setNotice(null);
    try {
      const form = new FormData();
      for (const file of files) form.append("files", file);
      if (uploadCategory) form.append("category_id", uploadCategory);
      if (uploadPlacements.length) form.append("placements", uploadPlacements.join(","));
      if (uploadServices.length) form.append("service_ids", uploadServices.join(","));
      form.append("publish", uploadPublish ? "true" : "false");

      const res = await api<{ items: AdminMedia[] }>("/api/admin/media/upload", {
        method: "POST",
        body: form,
      });
      setNotice({
        kind: "success",
        text:
          res.items.length === 1
            ? t("admin.media.uploadedOne")
            : t("admin.media.uploadedMany", { count: res.items.length }),
      });
      setPage(1);
      await loadMedia();
      reloadSite();
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.media.uploadError"),
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files?.length) {
      uploadFiles(event.dataTransfer.files);
    }
  }

  function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files?.length) {
      uploadFiles(event.target.files);
    }
  }

  function toggleSelect(id: number) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  async function runBulk(action: "publish" | "hide" | "delete") {
    if (!selectedIds.length) return;
    if (action === "delete" && !window.confirm(t("admin.media.confirmBulkDelete", { count: selectedIds.length }))) {
      return;
    }
    try {
      await api<{ ok: boolean }>("/api/admin/media/bulk", {
        method: "POST",
        body: JSON.stringify({ ids: selectedIds, action }),
      });
      setSelectedIds([]);
      setNotice({
        kind: "success",
        text:
          action === "delete"
            ? t("admin.media.bulkDeleted")
            : action === "publish"
              ? t("admin.media.bulkPublished")
              : t("admin.media.bulkHidden"),
      });
      await loadMedia();
      reloadSite();
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.media.bulkError"),
      });
    }
  }

  async function saveOrder() {
    if (!items.length) return;
    setSavingOrder(true);
    try {
      const scope = filterPlacement ? "placement" : filterService ? "service" : "library";
      await api<{ ok: boolean }>("/api/admin/media/reorder", {
        method: "POST",
        body: JSON.stringify({
          ids: items.map((item) => item.id),
          scope,
          placement: filterPlacement || null,
          service_id: filterService ? Number(filterService) : null,
        }),
      });
      setNotice({ kind: "success", text: t("admin.common.orderSaved") });
      setReorderMode(false);
      await loadMedia();
      reloadSite();
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.common.orderError"),
      });
    } finally {
      setSavingOrder(false);
    }
  }

  function reorderByDrop(targetId: number) {
    if (draggedId === null || draggedId === targetId) return;
    setItems((prev) => {
      const from = prev.findIndex((item) => item.id === draggedId);
      const to = prev.findIndex((item) => item.id === targetId);
      if (from < 0 || to < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
    setDraggedId(null);
    setDragOverId(null);
  }

  const canReorder = !q.trim() && !filterCategory && !filterPublished && !(filterPlacement && filterService);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const placementText = (key: string, fallback = key) =>
    t(`admin.media.placementLabels.${key}`, { defaultValue: fallback });

  return (
    <div>
      <AdminPageHeader
        title={t("admin.media.title")}
        description={t("admin.media.description")}
        actions={
          <button
            type="button"
            onClick={() => setShowUpload((v) => !v)}
            className="btn-solid min-h-10 gap-2 px-4 text-xs"
          >
            <Upload className="h-4 w-4" />
            <span>{showUpload ? t("admin.media.hideUploader") : t("admin.media.uploadPhotos")}</span>
          </button>
        }
      />

      {notice ? <NoticeBanner kind={notice.kind} message={notice.text} onDismiss={() => setNotice(null)} /> : null}

      {showUpload ? (
        <section className="mb-8 border border-sand bg-cream p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-serif text-2xl text-maroon">{t("admin.media.uploadHeading")}</h2>
            <p className="text-xs text-muted">{t("admin.media.uploadHint")}</p>
          </div>

          <div className="mb-5 grid gap-5 md:grid-cols-3">
            <div>
              <label htmlFor="upload-cat" className="label">
                {t("admin.media.galleryCategory")}
              </label>
              <select
                id="upload-cat"
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                className="field min-h-10 bg-ivory py-2 text-sm"
              >
                <option value="">{t("admin.media.noneYet")}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {L(cat.name) || cat.slug}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="label">{t("admin.media.placements")}</p>
              <div className="flex flex-wrap gap-2">
                {placements.map((pl) => {
                  const active = uploadPlacements.includes(pl.key);
                  return (
                    <button
                      key={pl.key}
                      type="button"
                      onClick={() =>
                        setUploadPlacements((prev) =>
                          prev.includes(pl.key) ? prev.filter((k) => k !== pl.key) : [...prev, pl.key]
                        )
                      }
                      className={`border px-2.5 py-1 text-xs ${
                        active ? "border-maroon bg-maroon text-ivory" : "border-sand bg-ivory text-ink"
                      }`}
                    >
                      {placementText(pl.key, pl.label)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="label">{t("admin.media.occasionGalleries")}</p>
              <div className="flex flex-wrap gap-2">
                {services.map((srv) => {
                  const active = uploadServices.includes(srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() =>
                        setUploadServices((prev) =>
                          prev.includes(srv.id) ? prev.filter((k) => k !== srv.id) : [...prev, srv.id]
                        )
                      }
                      className={`border px-2.5 py-1 text-xs ${
                        active ? "border-maroon bg-maroon text-ivory" : "border-sand bg-ivory text-ink"
                      }`}
                    >
                      {L(srv.name) || srv.slug}
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={uploadPublish}
                  onChange={(e) => setUploadPublish(e.target.checked)}
                  className="h-4 w-4 accent-maroon"
                />
                <span>{t("admin.media.publishImmediately")}</span>
              </label>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`grid place-items-center border-2 border-dashed p-10 text-center transition-colors ${
              dragging ? "border-maroon bg-maroon/5" : "border-sand bg-ivory"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileInput}
              className="hidden"
            />
            <Upload className="h-8 w-8 text-gold" />
            <p className="mt-3 font-serif text-2xl text-maroon">
              {uploading ? t("admin.media.processing") : t("admin.media.dropTitle")}
            </p>
            <p className="mt-1 text-xs text-muted">{t("admin.media.dropSub")}</p>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="btn-line mt-5 min-h-10 px-5 text-xs"
            >
              {uploading ? t("admin.media.uploading") : t("admin.media.chooseFiles")}
            </button>
          </div>
        </section>
      ) : null}

      <div className="mb-6 grid gap-3 border border-sand bg-cream p-4 md:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t("admin.media.searchPlaceholder")}
            className="field min-h-10 bg-ivory py-2 pl-9 text-sm"
          />
        </div>

        <select
          aria-label={t("admin.media.allCategories")}
          value={filterCategory}
          onChange={(e) => {
            setFilterCategory(e.target.value);
            setFilterPlacement("");
            setFilterService("");
            setPage(1);
          }}
          className="field min-h-10 bg-ivory py-2 text-sm"
        >
          <option value="">{t("admin.media.allCategories")}</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {L(cat.name) || cat.slug}
            </option>
          ))}
        </select>

        <select
          aria-label={t("admin.media.allPlacements")}
          value={filterPlacement}
          onChange={(e) => {
            setFilterPlacement(e.target.value);
            setFilterService("");
            setPage(1);
          }}
          className="field min-h-10 bg-ivory py-2 text-sm"
        >
          <option value="">{t("admin.media.allPlacements")}</option>
          {placements.map((pl) => (
            <option key={pl.key} value={pl.key}>
              {placementText(pl.key, pl.label)}
            </option>
          ))}
        </select>

        <select
          aria-label={t("admin.media.allOccasions")}
          value={filterService}
          onChange={(e) => {
            setFilterService(e.target.value);
            setFilterPlacement("");
            setPage(1);
          }}
          className="field min-h-10 bg-ivory py-2 text-sm"
        >
          <option value="">{t("admin.media.allOccasions")}</option>
          {services.map((srv) => (
            <option key={srv.id} value={srv.id}>
              {L(srv.name) || srv.slug}
            </option>
          ))}
        </select>

        <select
          aria-label={t("admin.media.allStatuses")}
          value={filterPublished}
          onChange={(e) => {
            setFilterPublished(e.target.value);
            setPage(1);
          }}
          className="field min-h-10 bg-ivory py-2 text-sm"
        >
          <option value="">{t("admin.media.allStatuses")}</option>
          <option value="true">{t("admin.media.publishedOnly")}</option>
          <option value="false">{t("admin.media.hiddenOnly")}</option>
        </select>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <span>
            {total === 1 ? t("admin.media.countOne") : t("admin.media.countMany", { count: total })}
          </span>
          {(q || filterCategory || filterPlacement || filterService || filterPublished) ? (
            <button type="button" onClick={resetFilters} className="text-xs text-maroon underline">
              {t("admin.media.clearFilters")}
            </button>
          ) : null}
          {selectedIds.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 border border-sand bg-cream px-3 py-1.5 text-xs text-ink">
              <span className="font-medium">{t("admin.media.selectedCount", { count: selectedIds.length })}</span>
              <button
                type="button"
                onClick={() => runBulk("publish")}
                className="inline-flex items-center gap-1 border border-sand bg-ivory px-2 py-1 hover:border-forest hover:text-forest"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{t("admin.media.publish")}</span>
              </button>
              <button
                type="button"
                onClick={() => runBulk("hide")}
                className="inline-flex items-center gap-1 border border-sand bg-ivory px-2 py-1 hover:border-ink"
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>{t("admin.media.hide")}</span>
              </button>
              <button
                type="button"
                onClick={() => runBulk("delete")}
                className="inline-flex items-center gap-1 border border-sand bg-ivory px-2 py-1 text-maroon hover:border-maroon"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t("admin.common.delete")}</span>
              </button>
              <button type="button" onClick={() => setSelectedIds([])} className="ml-1 text-muted underline">
                {t("admin.media.clear")}
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {items.length > 0 && !reorderMode ? (
            <button
              type="button"
              onClick={() =>
                setSelectedIds((prev) =>
                  prev.length === items.length ? [] : items.map((item) => item.id)
                )
              }
              className="border border-sand bg-cream px-3 py-1.5 text-xs text-ink hover:border-maroon"
            >
              {selectedIds.length === items.length ? t("admin.media.deselectAll") : t("admin.media.selectAllPage")}
            </button>
          ) : null}

          {canReorder && total > 1 && total <= 100 ? (
            reorderMode ? (
              <>
                <button
                  type="button"
                  disabled={savingOrder}
                  onClick={saveOrder}
                  className="btn-solid min-h-9 px-4 text-xs"
                >
                  {savingOrder ? t("admin.common.saving") : t("admin.common.saveOrder")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReorderMode(false);
                    loadMedia();
                  }}
                  className="btn-line min-h-9 px-3 text-xs"
                >
                  {t("admin.common.cancel")}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setPage(1);
                  setReorderMode(true);
                }}
                className="border border-sand bg-cream px-3 py-1.5 text-xs text-maroon hover:border-maroon"
              >
                {filterPlacement
                  ? t("admin.media.reorderPlacement")
                  : filterService
                    ? t("admin.media.reorderOccasion")
                    : t("admin.media.reorderLibrary")}
              </button>
            )
          ) : null}
        </div>
      </div>

      {loading ? (
        <p className="py-12 font-serif text-2xl text-maroon">{t("admin.media.loading")}</p>
      ) : items.length === 0 ? (
        <div className="border border-sand bg-cream p-12 text-center">
          <p className="font-serif text-3xl text-maroon">{t("admin.media.noMatch")}</p>
          <p className="mt-2 text-sm text-muted">{t("admin.media.noMatchSub")}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((asset, index) => {
            const thumb = asset.variants.thumb?.url || asset.variants.medium?.url || "";
            const selected = selectedIds.includes(asset.id);
            const isDropTarget = reorderMode && dragOverId === asset.id && draggedId !== asset.id;
            return (
              <article
                key={asset.id}
                draggable={reorderMode}
                onDragStart={() => {
                  if (!reorderMode) return;
                  setDraggedId(asset.id);
                }}
                onDragOver={(e) => {
                  if (!reorderMode) return;
                  e.preventDefault();
                  setDragOverId(asset.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === asset.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  if (!reorderMode) return;
                  e.preventDefault();
                  reorderByDrop(asset.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`flex flex-col border bg-cream transition-colors ${
                  reorderMode ? "cursor-grab active:cursor-grabbing" : ""
                } ${
                  isDropTarget
                    ? "border-gold ring-2 ring-gold"
                    : selected
                      ? "border-maroon ring-1 ring-maroon"
                      : "border-sand"
                } ${draggedId === asset.id ? "opacity-60" : ""}`}
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-sand/50">
                  <button
                    type="button"
                    onClick={() => (reorderMode ? undefined : setEditing(asset))}
                    className="block h-full w-full text-left"
                  >
                    <img
                      src={thumb}
                      alt={L(asset.alt) || asset.original_filename}
                      style={{ objectPosition: `${asset.focal_x * 100}% ${asset.focal_y * 100}%` }}
                      className="h-full w-full object-cover"
                    />
                  </button>

                  {!reorderMode ? (
                    <button
                      type="button"
                      onClick={() => toggleSelect(asset.id)}
                      aria-label={selected ? t("admin.media.deselectAll") : t("admin.media.selectAllPage")}
                      className={`absolute left-2.5 top-2.5 flex h-6 w-6 items-center justify-center border ${
                        selected
                          ? "border-maroon bg-maroon text-ivory"
                          : "border-ivory/80 bg-ink/40 text-transparent hover:bg-ink/60"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  ) : null}

                  <span
                    className={`absolute right-2.5 top-2.5 px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wider ${
                      asset.is_published ? "bg-forest text-ivory" : "bg-ink/75 text-ivory"
                    }`}
                  >
                    {asset.is_published ? t("admin.common.published") : t("admin.common.hidden")}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <p className="truncate text-sm font-medium text-ink">
                      {L(asset.title) || asset.original_filename}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {asset.native_width} × {asset.native_height}
                      {asset.category_slug ? ` · ${asset.category_slug}` : ""}
                    </p>
                    {asset.placements.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {asset.placements.map((key) => (
                          <span key={key} className="border border-sand bg-ivory px-1.5 py-0.5 text-[0.65rem] text-muted">
                            {placementText(key)}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-sand/70 pt-2.5">
                    {reorderMode ? (
                      <div className="flex w-full items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                          <GripVertical className="h-3.5 w-3.5 text-gold" />
                          <span>{t("admin.media.dragOrMove", { pos: index + 1 })}</span>
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => setItems((prev) => moveItem(prev, index, -1))}
                            aria-label={t("admin.common.moveUp")}
                            className="border border-sand bg-ivory p-1.5 disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === items.length - 1}
                            onClick={() => setItems((prev) => moveItem(prev, index, 1))}
                            aria-label={t("admin.common.moveDown")}
                            className="border border-sand bg-ivory p-1.5 disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {asset.warnings.length > 0 ? (
                          <span
                            title={asset.warnings.join("\n")}
                            className="inline-flex items-center gap-1 text-xs text-maroon"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>
                              {asset.warnings.length === 1
                                ? t("admin.common.noteOne")
                                : t("admin.common.noteMany", { count: asset.warnings.length })}
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs text-forest">{t("admin.common.ready")}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditing(asset)}
                          className="text-xs font-medium uppercase tracking-[0.14em] text-maroon hover:underline"
                        >
                          {t("admin.common.edit")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!reorderMode && totalPages > 1 ? (
        <div className="mt-8 flex items-center justify-between border-t border-sand pt-5 text-sm">
          <span className="text-muted">
            {t("admin.common.pageOf", { page, total: totalPages })}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn-line min-h-9 px-4 text-xs disabled:opacity-40"
            >
              {t("admin.common.previous")}
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn-line min-h-9 px-4 text-xs disabled:opacity-40"
            >
              {t("admin.common.next")}
            </button>
          </div>
        </div>
      ) : null}

      {editing ? (
        <MediaEditorModal
          asset={editing}
          placements={placements}
          categories={categories}
          services={services}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
            setEditing(null);
            setNotice({ kind: "success", text: t("admin.media.updated") });
            reloadSite();
          }}
          onDeleted={(id) => {
            setItems((prev) => prev.filter((item) => item.id !== id));
            setTotal((val) => Math.max(0, val - 1));
            setEditing(null);
            setNotice({ kind: "success", text: t("admin.media.deleted") });
            reloadSite();
          }}
        />
      ) : null}
    </div>
  );
}
