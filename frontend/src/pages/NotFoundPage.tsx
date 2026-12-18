import { Link } from "react-router-dom";
import { useLang } from "../lib/useLang";

export function NotFoundPage() {
  const { t } = useLang();
  return (
    <div className="page py-40">
      <p className="font-serif text-5xl text-maroon">{t("events.missing")}</p>
      <Link to="/" className="btn-line mt-8">
        {t("nav.home")}
      </Link>
    </div>
  );
}
