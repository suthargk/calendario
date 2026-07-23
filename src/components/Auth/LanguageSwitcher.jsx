import React, { useState } from "react";

import { createPortal } from "react-dom";

import CheckedIcon from "../../assets/icons/CheckedIcon";
import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import GlobeOutlineIcon from "../../assets/icons/GlobeOutlineIcon";
import NextChevron from "../../assets/icons/NextChevron";
import {
  LANGUAGE_CHANGE_EVENT,
  LANGUAGE_STORAGE_KEY,
  languageOptions,
  useTranslation,
} from "../../i18n";

const NATIVE_NAME = {
  en: "English",
  hi: "हिन्दी",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
  it: "Italiano",
  tr: "Türkçe",
  ta: "தமிழ்",
  te: "తెలుగు",
  bn: "বাংলা",
  ja: "日本語",
  ko: "한국어",
  "zh-CN": "简体中文",
  ar: "العربية",
};

const FLAG_EMOJI = {
  en: "🇺🇸",
  hi: "🇮🇳",
  es: "🇪🇸",
  fr: "🇫🇷",
  de: "🇩🇪",
  pt: "🇵🇹",
  it: "🇮🇹",
  tr: "🇹🇷",
  ta: "🇮🇳",
  te: "🇮🇳",
  bn: "🇧🇩",
  ja: "🇯🇵",
  ko: "🇰🇷",
  "zh-CN": "🇨🇳",
  ar: "🇸🇦",
};

const LanguageSwitcher = () => {
  const { t, language: selectedCode } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 border border-gray-200 dark:border-slate-700 rounded-full px-2.5 py-1 text-xs font-medium text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
      >
        <GlobeOutlineIcon width={14} height={14} />
        {selectedCode.toUpperCase()}
        <DownChevronIcon width={12} height={12} />
      </button>

      {isOpen &&
        createPortal(
          <div
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-10"
          />,
          document.querySelector(".app") || document.body,
        )}

      {isOpen && (
        <div className="absolute z-20 top-full right-0 mt-1.5 w-56 max-h-64 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg">
          <p className="px-3 pt-2.5 pb-1.5 text-[11px] font-medium text-gray-400 dark:text-slate-500">
            {t("chooseYourLanguage")}
          </p>

          {languageOptions.map((option) => {
            const isSelected = option.value === selectedCode;

            return (
              <button
                type="button"
                key={option.value}
                onClick={() => {
                  localStorage.setItem(LANGUAGE_STORAGE_KEY, option.value);
                  window.dispatchEvent(
                    new CustomEvent(LANGUAGE_CHANGE_EVENT, { detail: option.value }),
                  );
                  setIsOpen(false);
                }}
                className="flex items-center gap-2 w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-slate-700"
              >
                <span className="w-4 shrink-0 flex justify-center">
                  {isSelected && <CheckedIcon className="text-blue-600 dark:text-blue-400" />}
                </span>
                <span className="shrink-0">{FLAG_EMOJI[option.value]}</span>
                <span className="flex-1 min-w-0 truncate text-gray-700 dark:text-slate-200">
                  {NATIVE_NAME[option.value] || option.title}
                </span>
                <span className="shrink-0 text-[11px] text-gray-400 dark:text-slate-500">
                  {option.value.toUpperCase()}
                </span>
              </button>
            );
          })}

          <div className="flex items-center gap-2 px-3 py-2 border-t border-gray-100 dark:border-slate-700 text-xs text-gray-500 dark:text-slate-400">
            <GlobeOutlineIcon width={13} height={13} />
            <span className="flex-1">{t("moreLanguages")}</span>
            <NextChevron className="w-2 h-3 text-gray-300 dark:text-slate-600" />
          </div>
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
