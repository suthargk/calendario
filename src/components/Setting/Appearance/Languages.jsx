import React from "react";

import {
  LANGUAGE_CHANGE_EVENT,
  LANGUAGE_STORAGE_KEY,
  languageOptions,
  useTranslation,
} from "../../../i18n";
import Select from "../../common/Select";

const LANGUAGE_SELECT_OPTIONS = languageOptions.map(({ value, title }) => ({
  value,
  label: title,
}));

const Languages = () => {
  const { t, language } = useTranslation();

  const handleChange = (value) => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, value);
    window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGE_EVENT, { detail: value }));
  };

  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-sm dark:text-slate-50">{t("language")}</h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {t("languageDescription")}
        </p>
      </div>

      <div className="w-[150px] shrink-0">
        <Select
          value={language}
          label={t("language")}
          options={LANGUAGE_SELECT_OPTIONS}
          onChange={handleChange}
        />
      </div>
    </div>
  );
};

export default Languages;
