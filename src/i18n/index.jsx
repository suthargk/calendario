import { useEffect, useState } from "react";

import aiEn from "./locales/aiEn";
import extrasEn from "./locales/extrasEn";
import extrasEs from "./locales/extrasEs";
import extrasFr from "./locales/extrasFr";
import extrasDe from "./locales/extrasDe";
import extrasPt from "./locales/extrasPt";
import extrasIt from "./locales/extrasIt";
import extrasTr from "./locales/extrasTr";
import extrasJa from "./locales/extrasJa";
import extrasKo from "./locales/extrasKo";
import extrasZhCN from "./locales/extrasZhCN";
import extrasHi from "./locales/extrasHi";
import extrasTa from "./locales/extrasTa";
import extrasTe from "./locales/extrasTe";
import extrasBn from "./locales/extrasBn";
import extrasAr from "./locales/extrasAr";
import aiHi from "./locales/aiHi";
import aiEs from "./locales/aiEs";
import aiFr from "./locales/aiFr";
import aiDe from "./locales/aiDe";
import aiPt from "./locales/aiPt";
import aiIt from "./locales/aiIt";
import aiTr from "./locales/aiTr";
import aiTa from "./locales/aiTa";
import aiTe from "./locales/aiTe";
import aiBn from "./locales/aiBn";
import aiJa from "./locales/aiJa";
import aiKo from "./locales/aiKo";
import aiZhCN from "./locales/aiZhCN";
import aiAr from "./locales/aiAr";
import accountsAr from "./locales/accountsAr";
import accountsBn from "./locales/accountsBn";
import accountsDe from "./locales/accountsDe";
import accountsEn from "./locales/accountsEn";
import accountsEs from "./locales/accountsEs";
import accountsFr from "./locales/accountsFr";
import accountsHi from "./locales/accountsHi";
import accountsIt from "./locales/accountsIt";
import accountsJa from "./locales/accountsJa";
import accountsKo from "./locales/accountsKo";
import accountsPt from "./locales/accountsPt";
import accountsTa from "./locales/accountsTa";
import accountsTe from "./locales/accountsTe";
import accountsTr from "./locales/accountsTr";
import accountsZhCN from "./locales/accountsZhCN";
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
import tasksEn from "./locales/tasksEn";
import tasksHi from "./locales/tasksHi";
import tasksEs from "./locales/tasksEs";
import tasksFr from "./locales/tasksFr";
import tasksDe from "./locales/tasksDe";
import tasksPt from "./locales/tasksPt";
import tasksIt from "./locales/tasksIt";
import tasksTr from "./locales/tasksTr";
import tasksTa from "./locales/tasksTa";
import tasksTe from "./locales/tasksTe";
import tasksBn from "./locales/tasksBn";
import tasksJa from "./locales/tasksJa";
import tasksKo from "./locales/tasksKo";
import tasksZhCN from "./locales/tasksZhCN";
import tasksAr from "./locales/tasksAr";
import timelineEn from "./locales/timelineEn";
import timelineHi from "./locales/timelineHi";
import timelineEs from "./locales/timelineEs";
import timelineFr from "./locales/timelineFr";
import timelineDe from "./locales/timelineDe";
import timelinePt from "./locales/timelinePt";
import timelineIt from "./locales/timelineIt";
import timelineTr from "./locales/timelineTr";
import timelineTa from "./locales/timelineTa";
import timelineTe from "./locales/timelineTe";
import timelineBn from "./locales/timelineBn";
import timelineJa from "./locales/timelineJa";
import timelineKo from "./locales/timelineKo";
import timelineZhCN from "./locales/timelineZhCN";
import timelineAr from "./locales/timelineAr";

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
// (the create-event sheet), then accounts<Lang>.js (connecting multiple
// accounts per provider) and timeline<Lang>.js (the day timeline's options
// and extras), then tasks<Lang>.js (the Tasks tab), then ai<Lang>.js (Ask,
// the AI assistant). pt/it get their own
// rather than inheriting Spanish.
const en = { ...enCore, ...enExtra, ...createEventEn, ...accountsEn, ...timelineEn, ...tasksEn, ...aiEn, ...extrasEn };
const hi = { ...hiCore, ...hiExtra, ...moreHi, ...createEventHi, ...accountsHi, ...timelineHi, ...tasksHi, ...aiHi, ...extrasHi };
const fr = { ...frCore, ...frExtra, ...moreFr, ...createEventFr, ...accountsFr, ...timelineFr, ...tasksFr, ...aiFr, ...extrasFr };
const de = { ...deCore, ...deExtra, ...moreDe, ...createEventDe, ...accountsDe, ...timelineDe, ...tasksDe, ...aiDe, ...extrasDe };

const translations = {
  en,
  hi,
  es: { ...es, ...moreEs, ...createEventEs, ...accountsEs, ...timelineEs, ...tasksEs, ...aiEs, ...extrasEs },
  fr,
  de,
  pt: { ...pt, ...morePt, ...createEventPt, ...accountsPt, ...timelinePt, ...tasksPt, ...aiPt, ...extrasPt },
  it: { ...it, ...moreIt, ...createEventIt, ...accountsIt, ...timelineIt, ...tasksIt, ...aiIt, ...extrasIt },
  tr: { ...tr, ...moreTr, ...createEventTr, ...accountsTr, ...timelineTr, ...tasksTr, ...aiTr, ...extrasTr },
  ta: { ...ta, ...moreTa, ...createEventTa, ...accountsTa, ...timelineTa, ...tasksTa, ...aiTa, ...extrasTa },
  te: { ...te, ...moreTe, ...createEventTe, ...accountsTe, ...timelineTe, ...tasksTe, ...aiTe, ...extrasTe },
  bn: { ...bn, ...moreBn, ...createEventBn, ...accountsBn, ...timelineBn, ...tasksBn, ...aiBn, ...extrasBn },
  ja: { ...ja, ...moreJa, ...createEventJa, ...accountsJa, ...timelineJa, ...tasksJa, ...aiJa, ...extrasJa },
  ko: { ...ko, ...moreKo, ...createEventKo, ...accountsKo, ...timelineKo, ...tasksKo, ...aiKo, ...extrasKo },
  "zh-CN": { ...zhCN, ...moreZhCN, ...createEventZhCN, ...accountsZhCN, ...timelineZhCN, ...tasksZhCN, ...aiZhCN, ...extrasZhCN },
  ar: { ...ar, ...moreAr, ...createEventAr, ...accountsAr, ...timelineAr, ...tasksAr, ...aiAr, ...extrasAr },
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
  // The page's language, for screen readers and hyphenation.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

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
