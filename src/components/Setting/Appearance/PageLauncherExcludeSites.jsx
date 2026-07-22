import React, { useContext, useEffect, useState } from "react";

import { AccentColorContext } from "../../../App";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import { bgColor, textColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { getStorageValue, setStorageValue } from "../../../store/services/storage";
import AlertOverlay from "../../common/AlertOverlay";

// Mirrors content-script.js's own copy of this key — that's what actually
// reads the saved list to decide whether to show the launcher on a given
// page.
export const PAGE_LAUNCHER_EXCLUDED_DOMAINS_KEY = "page_launcher_excluded_domains";

// Shares content-script.js's exact default — shown here until the user
// actually hits Save (even with no edits), at which point their save fully
// replaces it there too.
const DEFAULT_EXCLUDED_DOMAINS = [
  "facebook.com",
  "instagram.com",
  "live.com",
  "yahoo.com",
  "notion.so",
  "atlassian.net",
  "asana.com",
  "typeform.com",
  "figma.com",
  "bing.com",
];

// Accepts a bare domain ("example.com") or a pasted URL
// ("https://www.example.com/path") and reduces either to the bare,
// www-stripped domain the content script matches against — so users don't
// have to know which form is "correct".
const normalizeDomain = (value) =>
  value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/^www\./, "");

const PageLauncherExcludeSites = ({ isOpen, setIsOpen }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [domains, setDomains] = useState([]);
  const [inputValue, setInputValue] = useState("");

  // Re-seed the draft list from what's actually saved every time the modal
  // opens, so Cancel (which just closes without saving) reliably discards
  // any in-progress edits instead of leaving them lingering for next time.
  useEffect(() => {
    if (!isOpen) return;
    setInputValue("");
    getStorageValue(PAGE_LAUNCHER_EXCLUDED_DOMAINS_KEY, DEFAULT_EXCLUDED_DOMAINS).then(
      (stored) => {
        setDomains(Array.isArray(stored) ? stored : DEFAULT_EXCLUDED_DOMAINS);
      },
    );
  }, [isOpen]);

  // Returns the list domain would end up added to — lets handleSave commit
  // it too, rather than only reacting to it live in state.
  const withDomainAdded = (list, rawValue) => {
    const domain = normalizeDomain(rawValue);
    if (!domain || list.includes(domain)) return list;
    return [...list, domain];
  };

  const addDomain = () => {
    setDomains((current) => withDomainAdded(current, inputValue));
    setInputValue("");
  };

  const removeDomain = (domain) => {
    setDomains(domains.filter((existing) => existing !== domain));
  };

  const handleSave = () => {
    // Typing a domain and hitting Save directly (without first pressing
    // Enter or the + button to turn it into a chip) would otherwise discard
    // whatever's still sitting in the input — commit it into the list being
    // saved instead of silently dropping it.
    setStorageValue(PAGE_LAUNCHER_EXCLUDED_DOMAINS_KEY, withDomainAdded(domains, inputValue));
    setIsOpen(false);
  };

  return (
    <AlertOverlay
      isAlertOverlayOpen={isOpen}
      setIsAlertOverlayOpen={setIsOpen}
      showCloseButton
      width="w-[320px]"
      title={t("pageLauncherExcludeSitesTitle")}
      body={
        <div className="text-left">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-gray-500 dark:text-slate-400">
              {t("pageLauncherExcludeSitesDescription")}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addDomain();
                  }
                }}
                placeholder={t("pageLauncherExcludeSitesPlaceholder")}
                spellCheck={false}
                autoComplete="off"
                className="flex-1 min-w-0 text-xs px-2.5 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg dark:bg-slate-900 dark:text-slate-200 placeholder:text-gray-400 dark:placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={addDomain}
                disabled={!inputValue.trim()}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-40 ${bgColor[accentColor].dark} ${bgColor[accentColor].darkMode}`}
              >
                {t("add")}
              </button>
            </div>
          </label>

          <div className="mt-3 space-y-1.5 rounded-xl border border-gray-100 dark:border-slate-700 p-2.5 max-h-40 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-gray-500 dark:text-slate-400">
                {t("pageLauncherExcludeSitesListTitle")}
              </p>
              <button
                type="button"
                onClick={() => setDomains(DEFAULT_EXCLUDED_DOMAINS)}
                className={`text-xs underline shrink-0 ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
              >
                {t("pageLauncherResetToDefaults")}
              </button>
            </div>
            {domains.length === 0 ? (
              <p className="text-xs text-gray-400 dark:text-slate-500">
                {t("pageLauncherExcludeSitesEmpty")}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {domains.map((domain) => (
                  <span
                    key={domain}
                    className="flex items-center gap-1.5 max-w-full text-xs font-medium pl-2.5 pr-1.5 py-1 rounded-full bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-300"
                  >
                    <span className="min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">
                      {domain}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeDomain(domain)}
                      aria-label={`${t("pageLauncherRemoveSite")} ${domain}`}
                      className="shrink-0 rounded-full p-0.5 opacity-70 hover:opacity-100"
                    >
                      <CloseSolidIcon className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      }
      footerAction={
        <div className="p-3 flex gap-2">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="flex-1 rounded-xl border border-gray-200 dark:border-slate-600 py-1.5 text-xs font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className={`flex-1 rounded-xl py-1.5 text-xs font-medium text-white ${bgColor[accentColor].dark} ${bgColor[accentColor].darkMode}`}
          >
            {t("save")}
          </button>
        </div>
      }
    />
  );
};

export default PageLauncherExcludeSites;
