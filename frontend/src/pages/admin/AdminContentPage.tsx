import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useSite } from "../../context/SiteContext";
import { ApiError, api } from "../../lib/api";
import type { Block, Localized, Section, Testimonial } from "../../lib/types";
import { useLang } from "../../lib/useLang";
import { AdminPageHeader, AdminTabButton, LocalizedInputs, NoticeBanner, moveItem } from "./AdminUi";

type Tab = "sections" | "blocks" | "testimonials";

const EMPTY_LOC: Localized = { en: "", mr: "" };

export function AdminContentPage() {
  const { t } = useLang();
  const { reload: reloadSite } = useSite();
  const [tab, setTab] = useState<Tab>("sections");
  const [sections, setSections] = useState<Section[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, b, tm] = await Promise.all([
        api<Section[]>("/api/admin/sections"),
        api<Block[]>("/api/admin/blocks"),
        api<Testimonial[]>("/api/admin/testimonials"),
      ]);
      setSections(s);
      setBlocks(b);
      setTestimonials(tm);
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.content.loadError"),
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

  async function saveSection(section: Section) {
    try {
      const updated = await api<Section>(`/api/admin/sections/${section.id}`, {
        method: "PUT",
        body: JSON.stringify({
          heading: section.heading,
          body: section.body,
          cta_label: section.cta_label,
          cta_href: section.cta_href,
          secondary_cta_label: section.secondary_cta_label,
          secondary_cta_href: section.secondary_cta_href,
          is_enabled: section.is_enabled,
        }),
      });
      setSections((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      const name = t(`admin.content.sectionNames.${updated.key}`, { defaultValue: updated.key });
      ok(t("admin.content.sectionSaved", { name }));
    } catch (err) {
      fail(err, t("admin.content.sectionError"));
    }
  }

  async function reorderSections(next: Section[]) {
    setSections(next);
    try {
      await api<{ ok: boolean }>("/api/admin/sections/reorder", {
        method: "POST",
        body: JSON.stringify({ ids: next.map((item) => item.id) }),
      });
      ok(t("admin.content.sectionsReordered"));
    } catch (err) {
      fail(err, t("admin.content.sectionsReorderError"));
      loadAll();
    }
  }

  async function saveBlock(block: Block) {
    try {
      const updated = await api<Block>(`/api/admin/blocks/${block.key}`, {
        method: "PUT",
        body: JSON.stringify({ title: block.title, body: block.body }),
      });
      setBlocks((prev) => prev.map((item) => (item.key === updated.key ? updated : item)));
      const name = t(`admin.content.blockLabels.${updated.key}`, { defaultValue: updated.key });
      ok(t("admin.content.blockSaved", { name }));
    } catch (err) {
      fail(err, t("admin.content.blockError"));
    }
  }

  return (
    <div>
      <AdminPageHeader
        title={t("admin.content.title")}
        description={t("admin.content.description")}
      />

      {notice ? <NoticeBanner kind={notice.kind} message={notice.text} onDismiss={() => setNotice(null)} /> : null}

      <div className="mb-8 flex flex-wrap gap-2 border-b border-sand pb-4">
        <AdminTabButton active={tab === "sections"} onClick={() => setTab("sections")}>
          {t("admin.content.tabSections")}
        </AdminTabButton>
        <AdminTabButton active={tab === "blocks"} onClick={() => setTab("blocks")}>
          {t("admin.content.tabBlocks")}
        </AdminTabButton>
        <AdminTabButton active={tab === "testimonials"} onClick={() => setTab("testimonials")}>
          {t("admin.content.tabTestimonials", { count: testimonials.length })}
        </AdminTabButton>
      </div>

      {loading ? (
        <p className="py-12 font-serif text-2xl text-maroon">{t("admin.content.loading")}</p>
      ) : tab === "sections" ? (
        <div className="grid gap-6">
          {sections.map((section, index) => (
            <SectionCard
              key={section.id}
              section={section}
              index={index}
              total={sections.length}
              onMove={(delta) => reorderSections(moveItem(sections, index, delta))}
              onSave={saveSection}
            />
          ))}
        </div>
      ) : tab === "blocks" ? (
        <div className="grid gap-6">
          {blocks.map((block) => (
            <BlockCard key={block.key} block={block} onSave={saveBlock} />
          ))}
        </div>
      ) : (
        <TestimonialsPanel
          items={testimonials}
          onChange={(next, msg) => {
            setTestimonials(next);
            ok(msg);
          }}
          onError={(err) => fail(err, t("admin.content.testimonialError"))}
        />
      )}
    </div>
  );
}

function SectionCard({
  section,
  index,
  total,
  onMove,
  onSave,
}: {
  section: Section;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onSave: (next: Section) => Promise<void>;
}) {
  const { t } = useLang();
  const [draft, setDraft] = useState<Section>(section);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(section);
  }, [section]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="border border-sand bg-cream p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-sand pb-4">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">
            {t("admin.content.sectionNum", { num: index + 1 })}
          </p>
          <h2 className="font-serif text-2xl text-maroon">
            {t(`admin.content.sectionNames.${section.key}`, { defaultValue: section.key })}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.is_enabled}
              onChange={(e) => setDraft({ ...draft, is_enabled: e.target.checked })}
              className="h-4 w-4 accent-maroon"
            />
            <span>{t("admin.content.visibleOnHomepage")}</span>
          </label>
          <div className="flex gap-1">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMove(-1)}
              aria-label={t("admin.common.moveUp")}
              className="border border-sand bg-ivory p-1.5 disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={index === total - 1}
              onClick={() => onMove(1)}
              aria-label={t("admin.common.moveDown")}
              className="border border-sand bg-ivory p-1.5 disabled:opacity-35"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5">
        <LocalizedInputs
          label={t("admin.content.heading")}
          value={draft.heading}
          onChange={(heading) => setDraft({ ...draft, heading })}
        />
        <LocalizedInputs
          label={t("admin.content.bodyText")}
          value={draft.body}
          onChange={(body) => setDraft({ ...draft, body })}
          multiline
          rows={2}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <LocalizedInputs
            label={t("admin.content.primaryBtnLabel")}
            value={draft.cta_label}
            onChange={(cta_label) => setDraft({ ...draft, cta_label })}
          />
          <div>
            <label className="label">{t("admin.content.primaryBtnHref")}</label>
            <input
              type="text"
              value={draft.cta_href}
              onChange={(e) => setDraft({ ...draft, cta_href: e.target.value })}
              placeholder="/venue"
              className="field min-h-10 bg-ivory py-2 text-sm md:mt-6"
            />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <LocalizedInputs
            label={t("admin.content.secondaryBtnLabel")}
            value={draft.secondary_cta_label}
            onChange={(secondary_cta_label) => setDraft({ ...draft, secondary_cta_label })}
          />
          <div>
            <label className="label">{t("admin.content.secondaryBtnHref")}</label>
            <input
              type="text"
              value={draft.secondary_cta_href}
              onChange={(e) => setDraft({ ...draft, secondary_cta_href: e.target.value })}
              placeholder="/contact"
              className="field min-h-10 bg-ivory py-2 text-sm md:mt-6"
            />
          </div>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button type="submit" disabled={saving} className="btn-solid min-h-10 px-5 text-xs">
          {saving ? t("admin.common.saving") : t("admin.content.saveSection")}
        </button>
      </div>
    </form>
  );
}

function BlockCard({ block, onSave }: { block: Block; onSave: (next: Block) => Promise<void> }) {
  const { t } = useLang();
  const [draft, setDraft] = useState<Block>(block);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(block);
  }, [block]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="border border-sand bg-cream p-6">
      <div className="mb-4 flex items-center justify-between border-b border-sand pb-3">
        <div>
          <span className="text-xs uppercase tracking-[0.16em] text-muted">{block.group}</span>
          <h2 className="font-serif text-2xl text-maroon">
            {t(`admin.content.blockLabels.${block.key}`, { defaultValue: block.key })}
          </h2>
        </div>
        <button type="submit" disabled={saving} className="btn-solid min-h-10 px-5 text-xs">
          {saving ? t("admin.common.saving") : t("admin.content.saveBlock")}
        </button>
      </div>
      <div className="grid gap-4">
        <LocalizedInputs label={t("admin.content.titleLabel")} value={draft.title} onChange={(title) => setDraft({ ...draft, title })} />
        <LocalizedInputs
          label={t("admin.content.bodyLabel")}
          value={draft.body}
          onChange={(body) => setDraft({ ...draft, body })}
          multiline
          rows={3}
        />
      </div>
    </form>
  );
}

function TestimonialsPanel({
  items,
  onChange,
  onError,
}: {
  items: Testimonial[];
  onChange: (next: Testimonial[], msg: string) => void;
  onError: (err: unknown) => void;
}) {
  const { t } = useLang();
  const [authorName, setAuthorName] = useState("");
  const [eventLabel, setEventLabel] = useState<Localized>(EMPTY_LOC);
  const [quote, setQuote] = useState<Localized>(EMPTY_LOC);
  const [isPublished, setIsPublished] = useState(false);
  const [adding, setAdding] = useState(false);

  async function createItem(event: FormEvent) {
    event.preventDefault();
    setAdding(true);
    try {
      const created = await api<Testimonial>("/api/admin/testimonials", {
        method: "POST",
        body: JSON.stringify({
          author_name: authorName,
          event_label: eventLabel,
          quote,
          is_published: isPublished,
        }),
      });
      setAuthorName("");
      setEventLabel(EMPTY_LOC);
      setQuote(EMPTY_LOC);
      setIsPublished(false);
      onChange([...items, created], t("admin.content.testimonialAdded"));
    } catch (err) {
      onError(err);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="grid gap-8">
      <form onSubmit={createItem} className="border border-sand bg-cream p-6">
        <h2 className="mb-4 font-serif text-2xl text-maroon">{t("admin.content.addTestimonial")}</h2>
        <div className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="label">{t("admin.content.familyName")}</label>
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder={t("admin.content.familyPlaceholder")}
                className="field min-h-10 bg-ivory py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <label className="flex cursor-pointer items-center gap-2.5 pb-2 text-sm">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 accent-maroon"
                />
                <span>{t("admin.content.publishOnSite")}</span>
              </label>
            </div>
          </div>
          <LocalizedInputs
            label={t("admin.content.occasionLabel")}
            value={eventLabel}
            onChange={setEventLabel}
            placeholderEn={t("admin.content.occasionPhEn")}
            placeholderMr={t("admin.content.occasionPhMr")}
          />
          <LocalizedInputs
            label={t("admin.content.wordsShared")}
            value={quote}
            onChange={setQuote}
            multiline
            rows={3}
          />
        </div>
        <button type="submit" disabled={adding} className="btn-solid mt-5 min-h-10 gap-2 px-5 text-xs">
          <Plus className="h-4 w-4" />
          <span>{adding ? t("admin.common.adding") : t("admin.content.addTestimonialBtn")}</span>
        </button>
      </form>

      <div className="grid gap-4">
        {items.map((item) => (
          <TestimonialCard
            key={item.id}
            item={item}
            onSaved={(updated) =>
              onChange(
                items.map((row) => (row.id === updated.id ? updated : row)),
                t("admin.content.testimonialSaved")
              )
            }
            onDeleted={(id) =>
              onChange(
                items.filter((row) => row.id !== id),
                t("admin.content.testimonialDeleted")
              )
            }
            onError={onError}
          />
        ))}
      </div>
    </div>
  );
}

function TestimonialCard({
  item,
  onSaved,
  onDeleted,
  onError,
}: {
  item: Testimonial;
  onSaved: (updated: Testimonial) => void;
  onDeleted: (id: number) => void;
  onError: (err: unknown) => void;
}) {
  const { t } = useLang();
  const [draft, setDraft] = useState(item);
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = await api<Testimonial>(`/api/admin/testimonials/${item.id}`, {
        method: "PUT",
        body: JSON.stringify({
          author_name: draft.author_name,
          event_label: draft.event_label,
          quote: draft.quote,
          is_published: draft.is_published,
        }),
      });
      onSaved(updated);
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm(t("admin.content.confirmDeleteTestimonial", { name: item.author_name }))) return;
    try {
      await api<{ ok: boolean }>(`/api/admin/testimonials/${item.id}`, { method: "DELETE" });
      onDeleted(item.id);
    } catch (err) {
      onError(err);
    }
  }

  return (
    <form onSubmit={save} className="border border-sand bg-cream p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          required
          value={draft.author_name}
          onChange={(e) => setDraft({ ...draft, author_name: e.target.value })}
          className="field max-w-sm min-h-10 bg-ivory py-2 text-sm font-medium"
        />
        <div className="flex items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.is_published}
              onChange={(e) => setDraft({ ...draft, is_published: e.target.checked })}
              className="h-4 w-4 accent-maroon"
            />
            <span>{t("admin.common.published")}</span>
          </label>
          <button
            type="button"
            onClick={remove}
            aria-label={t("admin.common.delete")}
            className="text-maroon hover:opacity-75"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid gap-4">
        <LocalizedInputs
          label={t("admin.content.occasionLabel")}
          value={draft.event_label}
          onChange={(event_label) => setDraft({ ...draft, event_label })}
        />
        <LocalizedInputs
          label={t("admin.content.quoteLabel")}
          value={draft.quote}
          onChange={(quote) => setDraft({ ...draft, quote })}
          multiline
          rows={2}
        />
      </div>
      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={saving} className="btn-solid min-h-10 px-5 text-xs">
          {saving ? t("admin.common.saving") : t("admin.common.save")}
        </button>
      </div>
    </form>
  );
}
