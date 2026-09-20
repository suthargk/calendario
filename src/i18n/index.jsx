import { useEffect, useState } from "react";

import ar from "./locales/ar";
import bn from "./locales/bn";
import createEventEn from "./locales/createEventEn";
import deCore from "./locales/deCore";
import deExtra from "./locales/deExtra";
import enCore from "./locales/enCore";
import enExtra from "./locales/enExtra";
import es from "./locales/es";
import frCore from "./locales/frCore";
import frExtra from "./locales/frExtra";
import hiCore from "./locales/hiCore";
import hiExtra from "./locales/hiExtra";
import it from "./locales/it";
import ja from "./locales/ja";
import ko from "./locales/ko";
import pt from "./locales/pt";
import ta from "./locales/ta";
import te from "./locales/te";
import tr from "./locales/tr";
import zhCN from "./locales/zh-CN";

export const LANGUAGE_STORAGE_KEY = "language";
export const LANGUAGE_CHANGE_EVENT = "language-change";

export const languageOptions = [
  { id: 1, value: "en", title: "English", default: true },
  { id: 2, value: "hi", title: "Hindi - हिन्दी" },
  { id: 3, value: "es", title: "Spanish - Español" },
  { id: 4, value: "fr", title: "French - Français" },
  { id: 5, value: "de", title: "German - Deutsch" },
  { id: 6, value: "pt", title: "Portuguese - Português" },
  { id: 7, value: "it", title: "Italian - Italiano" },
  { id: 8, value: "tr", title: "Turkish - Türkçe" },
  { id: 9, value: "ta", title: "Tamil - தமிழ்" },
  { id: 10, value: "te", title: "Telugu - తెలుగు" },
  { id: 11, value: "bn", title: "Bengali - বাংলা" },
  { id: 12, value: "ja", title: "Japanese - 日本語" },
  { id: 13, value: "ko", title: "Korean - 한국어" },
  { id: 14, value: "zh-CN", title: "Chinese Simplified - 简体中文" },
  { id: 15, value: "ar", title: "Arabic - العربية" },
];

// Each large dictionary here is split into two files (xCore/xExtra) to stay
// under the per-file line budget — `es` is merged in locales/es.js instead
// of inline here, since locales/pt.js and locales/it.js (themselves
// {...es, ...overrides}) need that same merged object too.
const en = { ...enCore, ...enExtra, ...createEventEn };
const hi = { ...hiCore, ...hiExtra };
const fr = { ...frCore, ...frExtra };
const de = { ...deCore, ...deExtra };

const translations = {
  en,
  hi,
  es,
  fr,
  de,
  pt,
  it,
  tr,
  ta,
  te,
  bn,
  ja,
  ko,
  "zh-CN": zhCN,
  ar,
};

export const getCurrentLanguage = () => {
  const storedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  const isSupported = languageOptions.some(
    ({ value }) => value === storedLanguage,
  );

  return isSupported ? storedLanguage : "en";
};

export const translate = (language, key) => {
  return translations[language]?.[key] || translations.en[key] || key;
};

export const useTranslation = () => {
  const [language, setLanguage] = useState(getCurrentLanguage);

  useEffect(() => {
    const handleLanguageChange = (event) => {
      setLanguage(event.detail || getCurrentLanguage());
    };

    window.addEventListener(LANGUAGE_CHANGE_EVENT, handleLanguageChange);

    return () => {
      window.removeEventListener(LANGUAGE_CHANGE_EVENT, handleLanguageChange);
    };
  }, []);

  return {
    language,
    t: (key) => translate(language, key),
  };
};
