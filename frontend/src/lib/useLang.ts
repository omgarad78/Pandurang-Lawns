import { useTranslation } from "react-i18next";
import type { Localized } from "./types";
import { setLanguage } from "./i18n";

export function useLang() {
  const { t, i18n } = useTranslation();
  const lang: "en" | "mr" = i18n.language.startsWith("mr") ? "mr" : "en";
  const L = (value?: Localized | null) => {
    if (!value) return "";
    return (lang === "mr" ? value.mr : value.en) || value.en || value.mr || "";
  };
  return { t, lang, L, setLanguage };
}

export function digits(value: string) {
  return value.replace(/\D/g, "");
}

export function telHref(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "";
}

export function whatsAppHref(whatsapp: string, lang: "en" | "mr") {
  const number = digits(whatsapp);
  if (!number) return "";
  const text =
    lang === "mr"
      ? "नमस्कार. मला पांडुरंग लॉन्सबद्दल चौकशी करायची आहे."
      : "Namaskar. I would like to enquire about Pandurang Lawns.";
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
