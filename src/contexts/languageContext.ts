import { createContext } from "react";
import type { Language, TranslationKey } from "../lib/i18n";

export type LanguageContextType = {
  language: Language;
  toggleLanguage: () => void;
  t: (key: TranslationKey) => string;
};

export const LanguageContext = createContext<LanguageContextType | null>(null);
