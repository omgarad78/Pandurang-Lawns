import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useSite } from "../../context/SiteContext";
import { ApiError, api } from "../../lib/api";
import type { Amenity, CategoryAdmin, Localized, Service, VenueDetail } from "../../lib/types";
import { useLang } from "../../lib/useLang";
import { AdminPageHeader, AdminTabButton, LocalizedInputs, NoticeBanner, moveItem } from "./AdminUi";

type Tab = "venue" | "amenities" | "services" | "categories";

const EMPTY_LOC: Localized = { en: "", mr: "" };

export function AdminVenuePage() {
  const { t } = useLang();
  const { reload: reloadSite } = useSite();
  const [tab, setTab] = useState<Tab>("venue");

  const [details, setDetails] = useState<VenueDetail[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<CategoryAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [v, a, s, c] = await Promise.all([
        api<VenueDetail[]>("/api/admin/venue-details"),
        api<Amenity[]>("/api/admin/amenities"),
        api<Service[]>("/api/admin/services"),
        api<CategoryAdmin[]>("/api/admin/categories"),
      ]);
      setDetails(v);
      setAmenities(a);
      setServices(s);
      setCategories(c);
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.venue.loadError"),
      });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function ok(text: string) {
    setNotice({ kind: "success", text });
    reloadSite();
  }

  function fail(err: unknown, fallback: string) {
    setNotice({ kind: "error", text: err instanceof ApiError && err.message ? err.message : fallback });
  }

  async function reorder(endpoint: string, ids: number[], label: string) {
    try {
      await api<{ ok: boolean }>(endpoint, {
        method: "POST",
        body: JSON.stringify({ ids }),
      });
      ok(t("admin.venue.orderSaved", { label }));
    } catch (err) {
      fail(err, t("admin.common.orderError"));
      loadAll();
    }
  }

  return (
    <div>
      <AdminPageHeader
        title={t("admin.venue.title")}
        description={t("admin.venue.description")}
      />

      {notice ? <NoticeBanner kind={notice.kind} message={notice.text} onDismiss={() => setNotice(null)} /> : null}

      <div className="mb-8 flex flex-wrap gap-2 border-b border-sand pb-4">
        <AdminTabButton active={tab === "venue"} onClick={() => setTab("venue")}>
          {t("admin.venue.tabVenue", { count: details.length })}
        </AdminTabButton>
        <AdminTabButton active={tab === "amenities"} onClick={() => setTab("amenities")}>
          {t("admin.venue.tabAmenities", { count: amenities.length })}
        </AdminTabButton>
        <AdminTabButton active={tab === "services"} onClick={() => setTab("services")}>
          {t("admin.venue.tabServices", { count: services.length })}
        </AdminTabButton>
        <AdminTabButton active={tab === "categories"} onClick={() => setTab("categories")}>
          {t("admin.venue.tabCategories", { count: categories.length })}
        </AdminTabButton>
      </div>

      {loading ? (
        <p className="py-12 font-serif text-2xl text-maroon">{t("admin.common.loading")}</p>
      ) : tab === "venue" ? (
        <VenueDetailsSection
          items={details}
          onChange={(next, msg) => {
            setDetails(next);
            if (msg) ok(msg);
          }}
          onReorder={(next) => {
            setDetails(next);
            reorder("/api/admin/venue-details/reorder", next.map((i) => i.id), t("admin.venue.specOrderLabel"));
          }}
          onError={(err) => fail(err, t("admin.venue.saveError"))}
        />
      ) : tab === "amenities" ? (
        <AmenitiesSection
          items={amenities}
          onChange={(next, msg) => {
            setAmenities(next);
            if (msg) ok(msg);
          }}
          onReorder={(next) => {
            setAmenities(next);
            reorder("/api/admin/amenities/reorder", next.map((i) => i.id), t("admin.venue.facilityOrderLabel"));
          }}
          onError={(err) => fail(err, t("admin.venue.saveError"))}
        />
      ) : tab === "services" ? (
        <ServicesSection
          items={services}
          onChange={(next, msg) => {
            setServices(next);
            if (msg) ok(msg);
          }}
          onReorder={(next) => {
            setServices(next);
            reorder("/api/admin/services/reorder", next.map((i) => i.id), t("admin.venue.occasionOrderLabel"));
          }}
          onError={(err) => fail(err, t("admin.venue.saveError"))}
        />
      ) : (
        <CategoriesSection
          items={categories}
          onChange={(next, msg) => {
            setCategories(next);
            if (msg) ok(msg);
          }}
          onReorder={(next) => {
            setCategories(next);
            reorder("/api/admin/categories/reorder", next.map((i) => i.id), t("admin.venue.categoryOrderLabel"));
          }}
          onError={(err) => fail(err, t("admin.venue.saveError"))}
        />
      )}
    </div>
  );
}

function OrderButtons({
  index,
  total,
  onMove,
}: {
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
}) {
  const { t } = useLang();
  return (
    <div className="flex gap-1">
      <button
        type="button"
        disabled={index === 0}
        onClick={() => onMove(-1)}
        aria-label={t("admin.common.moveUp")}
        className="border border-sand bg-ivory p-1.5 disabled:opacity-35"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={index === total - 1}
        onClick={() => onMove(1)}
        aria-label={t("admin.common.moveDown")}
        className="border border-sand bg-ivory p-1.5 disabled:opacity-35"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function VenueDetailsSection({
  items,
  onChange,
  onReorder,
  onError,
}: {
  items: VenueDetail[];
  onChange: (next: VenueDetail[], msg: string) => void;
  onReorder: (next: VenueDetail[]) => void;
  onError: (err: unknown) => void;
}) {
  const { t, L } = useLang();
  const [label, setLabel] = useState<Localized>(EMPTY_LOC);
  const [value, setValue] = useState<Localized>(EMPTY_LOC);
  const [isPublished, setIsPublished] = useState(true);
  const [adding, setAdding] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    setAdding(true);
    try {
      const created = await api<VenueDetail>("/api/admin/venue-details", {
        method: "POST",
        body: JSON.stringify({ label, value, is_published: isPublished }),
      });
      setLabel(EMPTY_LOC);
      setValue(EMPTY_LOC);
      onChange([...items, created], t("admin.venue.specAdded"));
    } catch (err) {
      onError(err);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted">{t("admin.venue.blankNote")}</p>

      <form onSubmit={add} className="border border-sand bg-cream p-6">
        <h2 className="mb-4 font-serif text-2xl text-maroon">{t("admin.venue.addSpec")}</h2>
        <div className="grid gap-4">
          <LocalizedInputs
            label={t("admin.venue.specLabel")}
            value={label}
            onChange={setLabel}
            placeholderEn={t("admin.venue.specLabelPhEn")}
            placeholderMr={t("admin.venue.specLabelPhMr")}
          />
          <LocalizedInputs label={t("admin.venue.specValue")} value={value} onChange={setValue} multiline rows={2} />
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-maroon" />
            <span>{t("admin.venue.publishWhenFilled")}</span>
          </label>
        </div>
        <button type="submit" disabled={adding} className="btn-solid mt-4 min-h-10 gap-2 px-5 text-xs">
          <Plus className="h-4 w-4" />
          <span>{adding ? t("admin.common.adding") : t("admin.venue.addSpecBtn")}</span>
        </button>
      </form>

      {items.map((item, idx) => (
        <VenueDetailRow
          key={item.id}
          item={item}
          index={idx}
          total={items.length}
          onMove={(d) => onReorder(moveItem(items, idx, d))}
          onSave={async (draft) => {
            const updated = await api<VenueDetail>(`/api/admin/venue-details/${item.id}`, {
              method: "PUT",
              body: JSON.stringify(draft),
            });
            onChange(items.map((r) => (r.id === updated.id ? updated : r)), t("admin.venue.specSaved"));
          }}
          onDelete={async () => {
            if (!window.confirm(t("admin.venue.confirmDelete", { name: L(item.label) }))) return;
            await api<{ ok: boolean }>(`/api/admin/venue-details/${item.id}`, { method: "DELETE" });
            onChange(items.filter((r) => r.id !== item.id), t("admin.venue.specDeleted"));
          }}
          onError={onError}
        />
      ))}
    </div>
  );
}

function VenueDetailRow({
  item,
  index,
  total,
  onMove,
  onSave,
  onDelete,
  onError,
}: {
  item: VenueDetail;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onSave: (draft: { label: Localized; value: Localized; is_published: boolean }) => Promise<void>;
  onDelete: () => Promise<void>;
  onError: (err: unknown) => void;
}) {
  const { t, L } = useLang();
  const [label, setLabel] = useState(item.label);
  const [value, setValue] = useState(item.value);
  const [isPublished, setIsPublished] = useState(item.is_published);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLabel(item.label);
    setValue(item.value);
    setIsPublished(item.is_published);
  }, [item]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave({ label, value, is_published: isPublished });
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="border border-sand bg-cream p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-serif text-2xl text-maroon">{L(item.label)}</h3>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-maroon" />
            <span>{t("admin.common.published")}</span>
          </label>
          <OrderButtons index={index} total={total} onMove={onMove} />
          <button type="button" onClick={() => onDelete().catch(onError)} aria-label={t("admin.common.delete")} className="text-maroon hover:opacity-75">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid gap-4">
        <LocalizedInputs label={t("admin.venue.specLabel")} value={label} onChange={setLabel} />
        <LocalizedInputs label={t("admin.venue.valueLabel")} value={value} onChange={setValue} multiline rows={2} />
      </div>
      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={saving} className="btn-solid min-h-10 px-5 text-xs">
          {saving ? t("admin.common.saving") : t("admin.common.save")}
        </button>
      </div>
    </form>
  );
}

function AmenitiesSection({
  items,
  onChange,
  onReorder,
  onError,
}: {
  items: Amenity[];
  onChange: (next: Amenity[], msg: string) => void;
  onReorder: (next: Amenity[]) => void;
  onError: (err: unknown) => void;
}) {
  const { t, L } = useLang();
  const [name, setName] = useState<Localized>(EMPTY_LOC);
  const [description, setDescription] = useState<Localized>(EMPTY_LOC);
  const [isPublished, setIsPublished] = useState(true);
  const [adding, setAdding] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    setAdding(true);
    try {
      const created = await api<Amenity>("/api/admin/amenities", {
        method: "POST",
        body: JSON.stringify({ name, description, is_published: isPublished }),
      });
      setName(EMPTY_LOC);
      setDescription(EMPTY_LOC);
      onChange([...items, created], t("admin.venue.facilityAdded"));
    } catch (err) {
      onError(err);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="grid gap-6">
      <form onSubmit={add} className="border border-sand bg-cream p-6">
        <h2 className="mb-4 font-serif text-2xl text-maroon">{t("admin.venue.addFacility")}</h2>
        <div className="grid gap-4">
          <LocalizedInputs
            label={t("admin.venue.facilityName")}
            value={name}
            onChange={setName}
            placeholderEn={t("admin.venue.facilityPhEn")}
            placeholderMr={t("admin.venue.facilityPhMr")}
          />
          <LocalizedInputs label={t("admin.venue.descriptionLabel")} value={description} onChange={setDescription} multiline rows={2} />
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-maroon" />
            <span>{t("admin.content.publishOnSite")}</span>
          </label>
        </div>
        <button type="submit" disabled={adding} className="btn-solid mt-4 min-h-10 gap-2 px-5 text-xs">
          <Plus className="h-4 w-4" />
          <span>{adding ? t("admin.common.adding") : t("admin.venue.addFacilityBtn")}</span>
        </button>
      </form>

      {items.map((item, idx) => (
        <AmenityRow
          key={item.id}
          item={item}
          index={idx}
          total={items.length}
          onMove={(d) => onReorder(moveItem(items, idx, d))}
          onSave={async (draft) => {
            const updated = await api<Amenity>(`/api/admin/amenities/${item.id}`, {
              method: "PUT",
              body: JSON.stringify(draft),
            });
            onChange(items.map((r) => (r.id === updated.id ? updated : r)), t("admin.venue.facilitySaved"));
          }}
          onDelete={async () => {
            if (!window.confirm(t("admin.venue.confirmDelete", { name: L(item.name) }))) return;
            await api<{ ok: boolean }>(`/api/admin/amenities/${item.id}`, { method: "DELETE" });
            onChange(items.filter((r) => r.id !== item.id), t("admin.venue.facilityDeleted"));
          }}
          onError={onError}
        />
      ))}
    </div>
  );
}

function AmenityRow({
  item,
  index,
  total,
  onMove,
  onSave,
  onDelete,
  onError,
}: {
  item: Amenity;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onSave: (draft: { name: Localized; description: Localized; is_published: boolean }) => Promise<void>;
  onDelete: () => Promise<void>;
  onError: (err: unknown) => void;
}) {
  const { t, L } = useLang();
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description);
  const [isPublished, setIsPublished] = useState(item.is_published);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave({ name, description, is_published: isPublished });
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="border border-sand bg-cream p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-serif text-2xl text-maroon">{L(item.name)}</h3>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-maroon" />
            <span>{t("admin.common.published")}</span>
          </label>
          <OrderButtons index={index} total={total} onMove={onMove} />
          <button type="button" onClick={() => onDelete().catch(onError)} aria-label={t("admin.common.delete")} className="text-maroon hover:opacity-75">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid gap-4">
        <LocalizedInputs label={t("admin.venue.nameLabel")} value={name} onChange={setName} />
        <LocalizedInputs label={t("admin.venue.descriptionLabel")} value={description} onChange={setDescription} multiline rows={2} />
      </div>
      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={saving} className="btn-solid min-h-10 px-5 text-xs">
          {saving ? t("admin.common.saving") : t("admin.common.save")}
        </button>
      </div>
    </form>
  );
}

function ServicesSection({
  items,
  onChange,
  onReorder,
  onError,
}: {
  items: Service[];
  onChange: (next: Service[], msg: string) => void;
  onReorder: (next: Service[]) => void;
  onError: (err: unknown) => void;
}) {
  const { t, L } = useLang();
  const [name, setName] = useState<Localized>(EMPTY_LOC);
  const [slug, setSlug] = useState("");
  const [summary, setSummary] = useState<Localized>(EMPTY_LOC);
  const [description, setDescription] = useState<Localized>(EMPTY_LOC);
  const [isPublished, setIsPublished] = useState(true);
  const [adding, setAdding] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    setAdding(true);
    try {
      const created = await api<Service>("/api/admin/services", {
        method: "POST",
        body: JSON.stringify({ name, slug: slug.trim() || null, summary, description, is_published: isPublished }),
      });
      setName(EMPTY_LOC);
      setSlug("");
      setSummary(EMPTY_LOC);
      setDescription(EMPTY_LOC);
      onChange([...items, created], t("admin.venue.occasionAdded"));
    } catch (err) {
      onError(err);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="grid gap-6">
      <form onSubmit={add} className="border border-sand bg-cream p-6">
        <h2 className="mb-4 font-serif text-2xl text-maroon">{t("admin.venue.addOccasion")}</h2>
        <div className="grid gap-4">
          <LocalizedInputs label={t("admin.venue.occasionName")} value={name} onChange={setName} requiredEn />
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="label">{t("admin.venue.urlSlugOptional")}</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={t("admin.venue.slugPlaceholder")}
                className="field min-h-10 bg-ivory py-2 text-sm"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-maroon" />
                <span>{t("admin.content.publishOnSite")}</span>
              </label>
            </div>
          </div>
          <LocalizedInputs label={t("admin.venue.shortSummary")} value={summary} onChange={setSummary} multiline rows={2} />
          <LocalizedInputs label={t("admin.venue.fullDescription")} value={description} onChange={setDescription} multiline rows={3} />
        </div>
        <button type="submit" disabled={adding} className="btn-solid mt-4 min-h-10 gap-2 px-5 text-xs">
          <Plus className="h-4 w-4" />
          <span>{adding ? t("admin.common.adding") : t("admin.venue.addOccasionBtn")}</span>
        </button>
      </form>

      {items.map((item, idx) => (
        <ServiceRow
          key={item.id}
          item={item}
          index={idx}
          total={items.length}
          onMove={(d) => onReorder(moveItem(items, idx, d))}
          onSave={async (draft) => {
            const updated = await api<Service>(`/api/admin/services/${item.id}`, {
              method: "PUT",
              body: JSON.stringify(draft),
            });
            onChange(items.map((r) => (r.id === updated.id ? updated : r)), t("admin.venue.occasionSaved"));
          }}
          onDelete={async () => {
            if (!window.confirm(t("admin.venue.confirmDelete", { name: L(item.name) }))) return;
            await api<{ ok: boolean }>(`/api/admin/services/${item.id}`, { method: "DELETE" });
            onChange(items.filter((r) => r.id !== item.id), t("admin.venue.occasionDeleted"));
          }}
          onError={onError}
        />
      ))}
    </div>
  );
}

function ServiceRow({
  item,
  index,
  total,
  onMove,
  onSave,
  onDelete,
  onError,
}: {
  item: Service;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onSave: (draft: { name: Localized; slug: string; summary: Localized; description: Localized; is_published: boolean }) => Promise<void>;
  onDelete: () => Promise<void>;
  onError: (err: unknown) => void;
}) {
  const { t, L } = useLang();
  const [name, setName] = useState(item.name);
  const [slug, setSlug] = useState(item.slug);
  const [summary, setSummary] = useState(item.summary);
  const [description, setDescription] = useState(item.description);
  const [isPublished, setIsPublished] = useState(item.is_published);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave({ name, slug, summary, description, is_published: isPublished });
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="border border-sand bg-cream p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl text-maroon">{L(item.name)}</h3>
          <p className="text-xs text-muted">/events/{item.slug}</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-maroon" />
            <span>{t("admin.common.published")}</span>
          </label>
          <OrderButtons index={index} total={total} onMove={onMove} />
          <button type="button" onClick={() => onDelete().catch(onError)} aria-label={t("admin.common.delete")} className="text-maroon hover:opacity-75">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid gap-4">
        <LocalizedInputs label={t("admin.venue.nameLabel")} value={name} onChange={setName} requiredEn />
        <div>
          <label className="label">{t("admin.venue.urlSlug")}</label>
          <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} className="field max-w-sm min-h-10 bg-ivory py-2 text-sm" />
        </div>
        <LocalizedInputs label={t("admin.venue.summaryLabel")} value={summary} onChange={setSummary} multiline rows={2} />
        <LocalizedInputs label={t("admin.venue.descriptionLabel")} value={description} onChange={setDescription} multiline rows={3} />
      </div>
      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={saving} className="btn-solid min-h-10 px-5 text-xs">
          {saving ? t("admin.common.saving") : t("admin.common.save")}
        </button>
      </div>
    </form>
  );
}

function CategoriesSection({
  items,
  onChange,
  onReorder,
  onError,
}: {
  items: CategoryAdmin[];
  onChange: (next: CategoryAdmin[], msg: string) => void;
  onReorder: (next: CategoryAdmin[]) => void;
  onError: (err: unknown) => void;
}) {
  const { t, L } = useLang();
  const [name, setName] = useState<Localized>(EMPTY_LOC);
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState<Localized>(EMPTY_LOC);
  const [isActive, setIsActive] = useState(true);
  const [adding, setAdding] = useState(false);

  async function add(event: FormEvent) {
    event.preventDefault();
    setAdding(true);
    try {
      const created = await api<CategoryAdmin>("/api/admin/categories", {
        method: "POST",
        body: JSON.stringify({ name, slug: slug.trim() || null, description, is_active: isActive }),
      });
      setName(EMPTY_LOC);
      setSlug("");
      setDescription(EMPTY_LOC);
      onChange([...items, created], t("admin.venue.categoryAdded"));
    } catch (err) {
      onError(err);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="grid gap-6">
      <form onSubmit={add} className="border border-sand bg-cream p-6">
        <h2 className="mb-4 font-serif text-2xl text-maroon">{t("admin.venue.addCategory")}</h2>
        <div className="grid gap-4">
          <LocalizedInputs label={t("admin.venue.categoryName")} value={name} onChange={setName} requiredEn />
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="label">{t("admin.venue.urlSlugOptional")}</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={t("admin.venue.slugPlaceholder")}
                className="field min-h-10 bg-ivory py-2 text-sm"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-maroon" />
                <span>{t("admin.venue.activeInGallery")}</span>
              </label>
            </div>
          </div>
          <LocalizedInputs label={t("admin.venue.optionalDescription")} value={description} onChange={setDescription} multiline rows={2} />
        </div>
        <button type="submit" disabled={adding} className="btn-solid mt-4 min-h-10 gap-2 px-5 text-xs">
          <Plus className="h-4 w-4" />
          <span>{adding ? t("admin.common.adding") : t("admin.venue.addCategoryBtn")}</span>
        </button>
      </form>

      {items.map((item, idx) => (
        <CategoryRow
          key={item.id}
          item={item}
          index={idx}
          total={items.length}
          onMove={(d) => onReorder(moveItem(items, idx, d))}
          onSave={async (draft) => {
            const updated = await api<CategoryAdmin>(`/api/admin/categories/${item.id}`, {
              method: "PUT",
              body: JSON.stringify(draft),
            });
            onChange(items.map((r) => (r.id === updated.id ? updated : r)), t("admin.venue.categorySaved"));
          }}
          onDelete={async () => {
            if (!window.confirm(t("admin.venue.confirmDeleteCategory", { name: L(item.name) }))) return;
            await api<{ ok: boolean }>(`/api/admin/categories/${item.id}`, { method: "DELETE" });
            onChange(items.filter((r) => r.id !== item.id), t("admin.venue.categoryDeleted"));
          }}
          onError={onError}
        />
      ))}
    </div>
  );
}

function CategoryRow({
  item,
  index,
  total,
  onMove,
  onSave,
  onDelete,
  onError,
}: {
  item: CategoryAdmin;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onSave: (draft: { name: Localized; slug: string; description: Localized; is_active: boolean }) => Promise<void>;
  onDelete: () => Promise<void>;
  onError: (err: unknown) => void;
}) {
  const { t, L } = useLang();
  const [name, setName] = useState(item.name);
  const [slug, setSlug] = useState(item.slug);
  const [description, setDescription] = useState(item.description);
  const [isActive, setIsActive] = useState(item.is_active);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave({ name, slug, description, is_active: isActive });
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="border border-sand bg-cream p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl text-maroon">{L(item.name)}</h3>
          <p className="text-xs text-muted">{item.slug}</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-maroon" />
            <span>{t("admin.common.active")}</span>
          </label>
          <OrderButtons index={index} total={total} onMove={onMove} />
          <button type="button" onClick={() => onDelete().catch(onError)} aria-label={t("admin.common.delete")} className="text-maroon hover:opacity-75">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid gap-4">
        <LocalizedInputs label={t("admin.venue.nameLabel")} value={name} onChange={setName} requiredEn />
        <div>
          <label className="label">{t("admin.venue.urlSlug")}</label>
          <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} className="field max-w-sm min-h-10 bg-ivory py-2 text-sm" />
        </div>
        <LocalizedInputs label={t("admin.venue.descriptionLabel")} value={description} onChange={setDescription} multiline rows={2} />
      </div>
      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={saving} className="btn-solid min-h-10 px-5 text-xs">
          {saving ? t("admin.common.saving") : t("admin.common.save")}
        </button>
      </div>
    </form>
  );
}
