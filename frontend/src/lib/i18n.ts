import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../locales/en.json";
import mr from "../locales/mr.json";

const stored = localStorage.getItem("pandurang-lang");

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    mr: { translation: mr },
  },
  lng: stored === "mr" ? "mr" : "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export function setLanguage(language: "en" | "mr") {
  localStorage.setItem("pandurang-lang", language);
  void i18n.changeLanguage(language);
  document.documentElement.lang = language;
}

document.documentElement.lang = i18n.language.startsWith("mr") ? "mr" : "en";

export default i18n;
