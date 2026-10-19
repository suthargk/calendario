import React, { useContext, useEffect, useState } from "react";

import { AccentColorContext } from "../../../App";
import { textColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { getStorageValue, setStorageValue } from "../../../store/services/storage";
import Switch from "../../common/Switch";
import { DEFAULT_OPEN_MODE, OPEN_MODE_STORAGE_KEY } from "./OpenMode";
import PageLauncherExcludeSites from "./PageLauncherExcludeSites";

export const PAGE_LAUNCHER_ENABLED_KEY = "page_launcher_enabled";

const PageLauncher = () => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [enabled, setEnabled] = useState(true);
  const [isSidePanelMode, setIsSidePanelMode] = useState(false);
  const [isExcludeSitesOpen, setIsExcludeSitesOpen] = useState(false);

  // The API only exists on Chrome 114+ — same gate OpenMode.jsx uses — since
  // this setting only means anything alongside the side panel.
  const isSidePanelSupported = typeof chrome !== "undefined" && !!chrome.sidePanel;

  useEffect(() => {
    if (!isSidePanelSupported) return;

    let cancelled = false;

    (async () => {
      const [storedEnabled, openMode] = await Promise.all([
        getStorageValue(PAGE_LAUNCHER_ENABLED_KEY, true),
        getStorageValue(OPEN_MODE_STORAGE_KEY, DEFAULT_OPEN_MODE),
      ]);
      if (cancelled) return;
      setEnabled(storedEnabled);
      setIsSidePanelMode(openMode === "sidepanel");
    })();

    // Keeps this in sync with the Open Mode dropdown above without a reload
    // — both live in the same settings tab, so switching one should be
    // reflected in the other's enabled/disabled state immediately.
    const onStorageChanged = (changes, areaName) => {
      if (areaName !== "local") return;
      if (OPEN_MODE_STORAGE_KEY in changes) {
        setIsSidePanelMode(changes[OPEN_MODE_STORAGE_KEY].newValue === "sidepanel");
      }
      if (PAGE_LAUNCHER_ENABLED_KEY in changes) {
        setEnabled(Boolean(changes[PAGE_LAUNCHER_ENABLED_KEY].newValue));
      }
    };
    chrome.storage.onChanged.addListener(onStorageChanged);

    return () => {
      cancelled = true;
      chrome.storage.onChanged.removeListener(onStorageChanged);
    };
  }, [isSidePanelSupported]);

  if (!isSidePanelSupported) return null;

  const handleChange = () => {
    const nextValue = !enabled;
    setEnabled(nextValue);
    setStorageValue(PAGE_LAUNCHER_ENABLED_KEY, nextValue);
  };

  return (
    <>
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-sm dark:text-slate-50">{t("pageLauncher")}</h2>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            {isSidePanelMode ? t("pageLauncherDescription") : t("pageLauncherRequiresSidePanel")}
            {isSidePanelMode && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setIsExcludeSitesOpen(true)}
                  className={`underline ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
                >
                  {t("pageLauncherExcludeSites")}
                </button>
              </>
            )}
          </p>
        </div>

        <div className="shrink-0">
          <Switch
            id="page_launcher_enabled"
            onChange={handleChange}
            checked={enabled && isSidePanelMode}
            disabled={!isSidePanelMode}
          />
        </div>
      </div>

      <PageLauncherExcludeSites isOpen={isExcludeSitesOpen} setIsOpen={setIsExcludeSitesOpen} />
    </>
  );
};

export default PageLauncher;
