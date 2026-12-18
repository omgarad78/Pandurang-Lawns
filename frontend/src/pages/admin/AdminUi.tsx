import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { EnquiryStatus, Localized } from "../../lib/types";
import { useLang } from "../../lib/useLang";

export function AdminLangToggle() {
  const { t, lang, setLanguage } = useLang();
  return (
    <div
      className="inline-flex items-center gap-1.5 border border-sand bg-ivory px-2.5 py-1 text-xs text-ink"
      role="group"
      aria-label={t("language.label")}
    >
      <button
        type="button"
        onClick={() => setLanguage("en")}
        aria-pressed={lang === "en"}
        className={`px-1 py-0.5 ${lang === "en" ? "font-medium text-maroon underline decoration-gold underline-offset-4" : "text-muted hover:text-ink"}`}
      >
        EN
      </button>
      <span aria-hidden className="text-sand">/</span>
      <button
        type="button"
        onClick={() => setLanguage("mr")}
        aria-pressed={lang === "mr"}
        className={`px-1 py-0.5 ${lang === "mr" ? "font-medium text-maroon underline decoration-gold underline-offset-4" : "text-muted hover:text-ink"}`}
      >
        मराठी
      </button>
    </div>
  );
}

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-sand pb-6">
      <div>
        <h1 className="font-serif text-4xl text-maroon">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}

export function NoticeBanner({
  kind,
  message,
  onDismiss,
}: {
  kind: "success" | "error" | "warning" | "info";
  message: string;
  onDismiss?: () => void;
}) {
  const { t } = useLang();
  if (!message) return null;
  const styles = {
    success: "border-forest/30 bg-forest/10 text-forest",
    error: "border-maroon/40 bg-maroon/10 text-maroon",
    warning: "border-gold bg-gold/15 text-ink",
    info: "border-sand bg-cream text-ink",
  }[kind];
  const Icon = kind === "success" ? CheckCircle2 : kind === "info" ? Info : AlertCircle;
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`mb-6 flex items-start justify-between gap-3 border px-4 py-3 text-sm ${styles}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss ? (
        <button type="button" onClick={onDismiss} aria-label={t("admin.common.dismiss")} className="opacity-70 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

export function LocalizedInputs({
  label,
  value,
  onChange,
  multiline = false,
  rows = 3,
  placeholderEn = "",
  placeholderMr = "",
  requiredEn = false,
}: {
  label: string;
  value: Localized;
  onChange: (next: Localized) => void;
  multiline?: boolean;
  rows?: number;
  placeholderEn?: string;
  placeholderMr?: string;
  requiredEn?: boolean;
}) {
  const { t } = useLang();
  const fieldClass = multiline ? "field min-h-[5.5rem] py-2.5 text-sm" : "field min-h-10 py-2 text-sm";
  return (
    <div>
      <p className="label">{label}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <span className="mb-1 block text-xs text-muted">
            {t("admin.common.english")}
            {requiredEn ? " *" : ""}
          </span>
          {multiline ? (
            <textarea
              rows={rows}
              value={value.en}
              onChange={(e) => onChange({ ...value, en: e.target.value })}
              placeholder={placeholderEn}
              required={requiredEn}
              className={fieldClass}
            />
          ) : (
            <input
              type="text"
              value={value.en}
              onChange={(e) => onChange({ ...value, en: e.target.value })}
              placeholder={placeholderEn}
              required={requiredEn}
              className={fieldClass}
            />
          )}
        </div>
        <div>
          <span className="mb-1 block text-xs text-muted">{t("admin.common.marathi")}</span>
          {multiline ? (
            <textarea
              rows={rows}
              value={value.mr}
              onChange={(e) => onChange({ ...value, mr: e.target.value })}
              placeholder={placeholderMr}
              className={fieldClass}
            />
          ) : (
            <input
              type="text"
              value={value.mr}
              onChange={(e) => onChange({ ...value, mr: e.target.value })}
              placeholder={placeholderMr}
              className={fieldClass}
            />
          )}
        </div>
      </div>
    </div>
  );
}

const ENQUIRY_CLS: Record<EnquiryStatus, string> = {
  new: "border-maroon/40 bg-maroon/10 text-maroon",
  contacted: "border-gold bg-gold/20 text-ink",
  converted: "border-forest/40 bg-forest/15 text-forest",
  closed: "border-sand bg-sand/50 text-muted",
};

export function EnquiryStatusBadge({ status }: { status: EnquiryStatus }) {
  const { t } = useLang();
  const cls = ENQUIRY_CLS[status] ?? "border-sand bg-cream text-muted";
  return (
    <span className={`inline-block border px-2.5 py-0.5 text-xs font-medium uppercase tracking-wider ${cls}`}>
      {t(`admin.enquiries.statuses.${status}`, { defaultValue: status })}
    </span>
  );
}

export function formatDateTime(iso: string, lang: "en" | "mr" = "en") {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === "mr" ? "mr-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AdminTabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border px-4 py-2 text-xs uppercase tracking-[0.14em] ${
        active ? "border-maroon bg-maroon text-ivory" : "border-sand bg-cream text-ink hover:border-maroon"
      }`}
    >
      {children}
    </button>
  );
}

export function moveItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
}
