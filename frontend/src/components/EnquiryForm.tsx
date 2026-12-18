import { FormEvent, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import type { Localized } from "../lib/types";
import { digits, useLang } from "../lib/useLang";
import { useSite } from "../context/SiteContext";

export function EnquiryForm() {
  const { data } = useSite();
  const { t, L } = useLang();
  const [params] = useSearchParams();
  const services = data?.services ?? [];
  const requested = params.get("event") ?? "";
  const initial = services.some((item) => item.slug === requested) ? requested : "";
  const [eventType, setEventType] = useState(initial);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Localized | null>(null);
  const [company, setCompany] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const phone = String(form.get("phone") || "").trim();
    const email = String(form.get("email") || "").trim();
    const message = String(form.get("message") || "").trim();
    const date = String(form.get("event_date") || "");
    const guests = String(form.get("guest_count") || "");
    if (name.length < 2 || !phone) {
      setError(t("enquiry.required"));
      return;
    }
    const phoneDigits = digits(phone);
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      setError(t("enquiry.invalidPhone"));
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError(t("enquiry.invalidEmail"));
      return;
    }
    const selected = services.find((item) => item.slug === eventType);
    const label = selected ? selected.name.en || L(selected.name) : eventType === "other" ? "Other" : "";
    setSending(true);
    try {
      const result = await api<{ message: Localized }>("/api/public/enquiries", {
        method: "POST",
        body: JSON.stringify({
          name,
          phone,
          email: email || null,
          event_type: label,
          event_date: date || null,
          guest_count: guests ? Number(guests) : null,
          message,
          company,
        }),
      });
      setDone(result.message);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("enquiry.error"));
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div className="border border-sand bg-cream px-6 py-10" role="status">
        <p className="font-serif text-3xl text-maroon">{t("enquiry.successTitle")}</p>
        <p className="mt-4 leading-relaxed text-ink/80">{L(done) || t("enquiry.successBody")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>
          Company
          <input value={company} onChange={(event) => setCompany(event.target.value)} tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div>
        <label className="label" htmlFor="enquiry-name">
          {t("enquiry.name")}
        </label>
        <input id="enquiry-name" name="name" className="field" autoComplete="name" required />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="enquiry-phone">
            {t("enquiry.phone")}
          </label>
          <input id="enquiry-phone" name="phone" className="field" autoComplete="tel" inputMode="tel" required />
        </div>
        <div>
          <label className="label" htmlFor="enquiry-email">
            {t("enquiry.email")} <span className="normal-case tracking-normal">({t("enquiry.emailHint")})</span>
          </label>
          <input id="enquiry-email" name="email" type="email" className="field" autoComplete="email" />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="enquiry-event">
            {t("enquiry.eventType")}
          </label>
          <select
            id="enquiry-event"
            className="field"
            value={eventType}
            onChange={(event) => setEventType(event.target.value)}
          >
            <option value="">{t("enquiry.select")}</option>
            {services.map((service) => (
              <option key={service.id} value={service.slug}>
                {L(service.name)}
              </option>
            ))}
            <option value="other">{t("enquiry.other")}</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="enquiry-date">
            {t("enquiry.date")}
          </label>
          <input id="enquiry-date" name="event_date" type="date" className="field" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="enquiry-guests">
          {t("enquiry.guests")}
        </label>
        <input id="enquiry-guests" name="guest_count" type="number" min={1} max={20000} className="field" />
      </div>
      <div>
        <label className="label" htmlFor="enquiry-message">
          {t("enquiry.message")}
        </label>
        <textarea id="enquiry-message" name="message" rows={5} className="field py-3" />
      </div>
      {error ? <p className="text-sm text-maroon">{error}</p> : null}
      <button type="submit" className="btn-solid w-full sm:w-auto" disabled={sending}>
        {sending ? t("enquiry.sending") : t("enquiry.submit")}
      </button>
    </form>
  );
}
