import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import type { Bootstrap } from "../lib/types";

type SiteState = {
  data: Bootstrap | null;
  error: string;
  reload: () => void;
};

const SiteContext = createContext<SiteState | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Bootstrap | null>(null);
  const [error, setError] = useState("");

  const reload = () => {
    setError("");
    api<Bootstrap>("/api/public/bootstrap")
      .then(setData)
      .catch(() => setError("offline"));
  };

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    const id = data?.settings.ga_measurement_id ?? "";
    if (!/^G-[A-Z0-9]+$/.test(id)) return;
    const external = document.createElement("script");
    external.async = true;
    external.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    const inline = document.createElement("script");
    inline.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(id)});`;
    document.head.append(external, inline);
    return () => {
      external.remove();
      inline.remove();
    };
  }, [data?.settings.ga_measurement_id]);

  return <SiteContext.Provider value={{ data, error, reload }}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const value = useContext(SiteContext);
  if (!value) throw new Error("useSite must be used inside SiteProvider");
  return value;
}
