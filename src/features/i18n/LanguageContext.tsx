// src/context/LanguageContext.tsx
import React, { createContext, useCallback, useEffect, useMemo, useState } from "react";
import translations from "./translations";
import type { Translations } from "./types";

type Lang = "en" | "es";
type LangContext = {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLanguage: () => void;
  t: (key: string) => string;
  get: <T = unknown>(key: string) => T | undefined;
};

const DOCUMENT_TITLES: Record<Lang, string> = {
  es: "Matías Chacón | Desarrollador Full Stack",
  en: "Matías Chacón | Full Stack Developer",
};

// eslint-disable-next-line react-refresh/only-export-components
export const LanguageContext = createContext<LangContext | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem("siteLang");
      if (saved === "en" || saved === "es") return saved as Lang;

      // No saved preference: detectar idioma del sistema.
      // Por defecto mostramos español, salvo que el sistema indique inglés.
      if (typeof navigator !== "undefined") {
        const nav = navigator as Navigator & { userLanguage?: string };
        const sys = (navigator.language || nav.userLanguage || "es").toLowerCase();
        return sys.startsWith("en") ? "en" : "es";
      }

      return "es";
    } catch {
      // Error al leer idioma, usar español por defecto
      return "es";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("siteLang", lang);
    } catch {
      // Error al guardar en localStorage
    }
  }, [lang]);

  // Aplicar atributo lang en <html> por accesibilidad y SEO
  useEffect(() => {
    try {
      if (typeof document !== "undefined") {
        document.documentElement.lang = lang;
        document.title = DOCUMENT_TITLES[lang];
      }
    } catch {
      // Error al modificar el DOM
    }
  }, [lang]);

  // ✅ OPTIMIZACIÓN: useCallback para función estable
  const toggleLanguage = useCallback(() => setLang((prev) => (prev === "en" ? "es" : "en")), []);

  // ✅ OPTIMIZACIÓN: Memoizar las traducciones actuales para evitar accesos repetidos
  const currentTranslations = useMemo(() => translations[lang] as Translations, [lang]);

  // ✅ OPTIMIZACIÓN: useCallback con dependencia memoizada
  const t = useCallback(
    (key: string): string => {
      try {
        const parts = key.split(".");
        let cur: unknown = currentTranslations;
        for (const p of parts) {
          if (!cur) return key;
          cur = (cur as Record<string, unknown>)[p];
        }
        return typeof cur === "string" ? cur : key;
      } catch {
        return key;
      }
    },
    [currentTranslations]
  );

  // ✅ OPTIMIZACIÓN: useCallback con tipado genérico
  const get = useCallback(
    <T = unknown,>(key: string): T | undefined => {
      try {
        const parts = key.split(".");
        let cur: unknown = currentTranslations;
        for (const p of parts) {
          if (cur === undefined) return undefined;
          cur = (cur as Record<string, unknown>)[p];
        }
        return cur as T;
      } catch {
        return undefined;
      }
    },
    [currentTranslations]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLanguage, t, get }),
    [lang, toggleLanguage, t, get]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};
