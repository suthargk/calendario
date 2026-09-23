import { useEffect, useState } from "react";

import ar from "./locales/ar";
import bn from "./locales/bn";
import createEventAr from "./locales/createEventAr";
import createEventBn from "./locales/createEventBn";
import createEventDe from "./locales/createEventDe";
import createEventEn from "./locales/createEventEn";
import createEventEs from "./locales/createEventEs";
import createEventFr from "./locales/createEventFr";
import createEventHi from "./locales/createEventHi";
import createEventIt from "./locales/createEventIt";
import createEventJa from "./locales/createEventJa";
import createEventKo from "./locales/createEventKo";
import createEventPt from "./locales/createEventPt";
import createEventTa from "./locales/createEventTa";
import createEventTe from "./locales/createEventTe";
import createEventTr from "./locales/createEventTr";
import createEventZhCN from "./locales/createEventZhCN";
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
import moreAr from "./locales/moreAr";
import moreBn from "./locales/moreBn";
import moreDe from "./locales/moreDe";
import moreEs from "./locales/moreEs";
import moreFr from "./locales/moreFr";
import moreHi from "./locales/moreHi";
import moreIt from "./locales/moreIt";
import moreJa from "./locales/moreJa";
import moreKo from "./locales/moreKo";
import morePt from "./locales/morePt";
import moreTa from "./locales/moreTa";
import moreTe from "./locales/moreTe";
import moreTr from "./locales/moreTr";
import moreZhCN from "./locales/moreZhCN";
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
// {...es, ...overrides}) need that same merged object too. On top of the base
// dictionary each language layers two files: more<Lang>.js (settings, sync and
// search strings added after the base was written) and createEvent<Lang>.js
// (the create-event sheet). pt/it get their own rather than inheriting Spanish.
const en = { ...enCore, ...enExtra, ...createEventEn };
const hi = { ...hiCore, ...hiExtra, ...moreHi, ...createEventHi };
const fr = { ...frCore, ...frExtra, ...moreFr, ...createEventFr };
const de = { ...deCore, ...deExtra, ...moreDe, ...createEventDe };

const translations = {
  en,
  hi,
  es: { ...es, ...moreEs, ...createEventEs },
  fr,
  de,
  pt: { ...pt, ...morePt, ...createEventPt },
  it: { ...it, ...moreIt, ...createEventIt },
  tr: { ...tr, ...moreTr, ...createEventTr },
  ta: { ...ta, ...moreTa, ...createEventTa },
  te: { ...te, ...moreTe, ...createEventTe },
  bn: { ...bn, ...moreBn, ...createEventBn },
  ja: { ...ja, ...moreJa, ...createEventJa },
  ko: { ...ko, ...moreKo, ...createEventKo },
  "zh-CN": { ...zhCN, ...moreZhCN, ...createEventZhCN },
  ar: { ...ar, ...moreAr, ...createEventAr },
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

  // The background service worker has no localStorage, so it reads the
  // language from chrome.storage.local to localize reminder notifications.
  // Mirroring here (rather than in each picker) also covers people who chose
  // a language before that existed, the next time the popup opens.
  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return;
    chrome.storage.local.set({ [LANGUAGE_STORAGE_KEY]: language });
  }, [language]);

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
