import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Calendar, Mail, MessageSquare, Phone, Search, Users } from "lucide-react";
import { ApiError, api } from "../../lib/api";
import type { Enquiry, EnquiryListPayload, EnquiryStatus } from "../../lib/types";
import { digits, telHref, useLang } from "../../lib/useLang";
import { AdminPageHeader, EnquiryStatusBadge, NoticeBanner, formatDateTime } from "./AdminUi";

const STATUS_VALUES: EnquiryStatus[] = ["new", "contacted", "converted", "closed"];

export function AdminEnquiriesPage() {
  const { t, lang } = useLang();
  const [items, setItems] = useState<Enquiry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [active, setActive] = useState<Enquiry | null>(null);
  const [editStatus, setEditStatus] = useState<EnquiryStatus>("new");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      if (statusFilter) params.set("status", statusFilter);
      if (q.trim()) params.set("q", q.trim());
      const res = await api<EnquiryListPayload>(`/api/admin/enquiries?${params.toString()}`);
      setItems(res.items);
      setTotal(res.total);
      setActive((current) => {
        if (!res.items.length) return null;
        if (current) {
          const match = res.items.find((item) => item.id === current.id);
          if (match) return match;
        }
        return res.items[0];
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.enquiries.loadError"),
      });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, q, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (active) {
      setEditStatus(active.status);
      setEditNotes(active.admin_notes || "");
    }
  }, [active]);

  async function saveEnquiry(event: FormEvent) {
    event.preventDefault();
    if (!active) return;
    setSaving(true);
    setNotice(null);
    try {
      const updated = await api<Enquiry>(`/api/admin/enquiries/${active.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: editStatus, admin_notes: editNotes }),
      });
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setActive(updated);
      setNotice({ kind: "success", text: t("admin.enquiries.updated", { name: updated.name }) });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof ApiError && err.message ? err.message : t("admin.enquiries.updateError"),
      });
    } finally {
      setSaving(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <AdminPageHeader
        title={t("admin.enquiries.title")}
        description={t("admin.enquiries.description")}
      />

      {notice ? <NoticeBanner kind={notice.kind} message={notice.text} onDismiss={() => setNotice(null)} /> : null}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-sand bg-cream p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setStatusFilter("");
              setPage(1);
            }}
            className={`border px-3 py-1.5 text-xs uppercase tracking-wider ${
              statusFilter === "" ? "border-maroon bg-maroon text-ivory" : "border-sand bg-ivory text-ink"
            }`}
          >
            {t("admin.enquiries.all")}
          </button>
          {STATUS_VALUES.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setStatusFilter(val);
                setPage(1);
              }}
              className={`border px-3 py-1.5 text-xs uppercase tracking-wider ${
                statusFilter === val ? "border-maroon bg-maroon text-ivory" : "border-sand bg-ivory text-ink"
              }`}
            >
              {t(`admin.enquiries.statuses.${val}`)}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t("admin.enquiries.searchPlaceholder")}
            className="field min-h-10 bg-ivory py-2 pl-9 text-sm"
          />
        </div>
      </div>

      {loading ? (
        <p className="py-12 font-serif text-2xl text-maroon">{t("admin.enquiries.loading")}</p>
      ) : items.length === 0 ? (
        <div className="border border-sand bg-cream p-12 text-center">
          <p className="font-serif text-3xl text-maroon">{t("admin.enquiries.noFound")}</p>
          <p className="mt-2 text-sm text-muted">
            {statusFilter || q ? t("admin.enquiries.noFoundFilter") : t("admin.enquiries.noFoundEmpty")}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <div className="divide-y divide-sand border border-sand bg-cream">
              {items.map((item) => {
                const selected = active?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActive(item)}
                    className={`block w-full px-5 py-4 text-left transition-colors ${
                      selected ? "bg-ivory ring-1 ring-inset ring-maroon" : "hover:bg-ivory/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-ink">{item.name}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {item.phone}
                          {item.event_type ? ` · ${item.event_type}` : ""}
                        </p>
                      </div>
                      <EnquiryStatusBadge status={item.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted">
                      {item.event_date ? <span>{t("admin.enquiries.eventPrefix", { date: item.event_date })}</span> : null}
                      {item.guest_count ? <span>{t("admin.enquiries.guestsCount", { count: item.guest_count })}</span> : null}
                      <span>{t("admin.enquiries.received", { date: formatDateTime(item.created_at, lang) })}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {totalPages > 1 ? (
              <div className="mt-4 flex items-center justify-between text-xs text-muted">
                <span>{t("admin.enquiries.pageTotal", { page, pages: totalPages, total })}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="btn-line min-h-9 px-3 text-xs disabled:opacity-40"
                  >
                    {t("admin.common.previous")}
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="btn-line min-h-9 px-3 text-xs disabled:opacity-40"
                  >
                    {t("admin.common.next")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {active ? (
            <div className="h-fit border border-sand bg-cream p-6 lg:sticky lg:top-6">
              <div className="flex items-start justify-between gap-3 border-b border-sand pb-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted">
                    {t("admin.enquiries.enquiryNum", { id: active.id })}
                  </p>
                  <h2 className="mt-1 font-serif text-3xl text-maroon">{active.name}</h2>
                  <p className="mt-1 text-xs text-muted">
                    {t("admin.enquiries.received", { date: formatDateTime(active.created_at, lang) })}
                  </p>
                </div>
                <EnquiryStatusBadge status={active.status} />
              </div>

              <div className="mt-5 grid gap-3 text-sm">
                <div className="flex flex-wrap items-center gap-4">
                  <a href={telHref(active.phone)} className="inline-flex items-center gap-2 text-maroon hover:underline">
                    <Phone className="h-4 w-4" />
                    <span>{active.phone}</span>
                  </a>
                  {digits(active.phone).length >= 10 ? (
                    <a
                      href={`https://wa.me/${digits(active.phone).length === 10 ? `91${digits(active.phone)}` : digits(active.phone)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 border border-forest/30 bg-forest/10 px-2.5 py-1 text-xs text-forest hover:bg-forest hover:text-ivory"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>{t("admin.enquiries.whatsapp")}</span>
                    </a>
                  ) : null}
                </div>

                {active.email ? (
                  <a href={`mailto:${active.email}`} className="inline-flex items-center gap-2 text-ink/80 hover:text-maroon">
                    <Mail className="h-4 w-4 text-muted" />
                    <span>{active.email}</span>
                  </a>
                ) : null}

                <div className="flex flex-wrap gap-5 pt-1 text-xs text-ink/80">
                  {active.event_type ? <span>{t("admin.enquiries.occasionPrefix", { name: active.event_type })}</span> : null}
                  {active.event_date ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-muted" />
                      <span>{active.event_date}</span>
                    </span>
                  ) : null}
                  {active.guest_count ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-muted" />
                      <span>{t("admin.enquiries.guestsCount", { count: active.guest_count })}</span>
                    </span>
                  ) : null}
                </div>

                {active.message ? (
                  <div className="mt-2 border border-sand bg-ivory p-4">
                    <p className="mb-1 text-xs uppercase tracking-[0.14em] text-muted">{t("admin.enquiries.message")}</p>
                    <p className="whitespace-pre-line text-sm text-ink">{active.message}</p>
                  </div>
                ) : null}
              </div>

              <form onSubmit={saveEnquiry} className="mt-6 grid gap-4 border-t border-sand pt-5">
                <div>
                  <label htmlFor="enq-status" className="label">
                    {t("admin.enquiries.statusLabel")}
                  </label>
                  <select
                    id="enq-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as EnquiryStatus)}
                    className="field min-h-10 bg-ivory py-2 text-sm"
                  >
                    {STATUS_VALUES.map((val) => (
                      <option key={val} value={val}>
                        {t(`admin.enquiries.statuses.${val}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="enq-notes" className="label">
                    {t("admin.enquiries.notesLabel")}
                  </label>
                  <textarea
                    id="enq-notes"
                    rows={4}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder={t("admin.enquiries.notesPlaceholder")}
                    className="field min-h-[6rem] bg-ivory py-2.5 text-sm"
                  />
                </div>

                <button type="submit" disabled={saving} className="btn-solid min-h-10 text-xs">
                  {saving ? t("admin.common.saving") : t("admin.enquiries.saveUpdate")}
                </button>
              </form>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
