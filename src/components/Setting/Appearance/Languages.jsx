import React from "react";

import {
  LANGUAGE_CHANGE_EVENT,
  LANGUAGE_STORAGE_KEY,
  languageOptions,
  useTranslation,
} from "../../../i18n";
import DropDown from "../../common/DropDown";

const Languages = () => {
  const { t } = useTranslation();

  return (
    <div className="space-y-3 pt-2">
      <div>
        <h2 className="text-sm dark:text-slate-50">{t("language")}</h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {t("languageDescription")}
        </p>
      </div>

      <div>
        <DropDown
          options={languageOptions}
          storageKey={LANGUAGE_STORAGE_KEY}
          onChange={(option) => {
            window.dispatchEvent(
              new CustomEvent(LANGUAGE_CHANGE_EVENT, {
                detail: option.value,
              })
            );
          }}
        />
      </div>
    </div>
  );
};

export default Languages;
