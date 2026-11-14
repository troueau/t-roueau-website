import { useEffect, useState, ReactNode } from "react";
import { Language, TranslationKey, translations } from "../lib/i18n";
import { LanguageContext } from "./languageContext";

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem("lang") === "en" ? "en" : "fr";
    } catch {
      return "fr";
    }
  });
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const toggleLanguage = () => {
    setLanguage((prev) => {
      const next = prev === "en" ? "fr" : "en";
      try {
        localStorage.setItem("lang", next);
      } catch {
        return next;
      }
      return next;
    });
  };

  const t = (key: TranslationKey) => translations[language][key];

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};
