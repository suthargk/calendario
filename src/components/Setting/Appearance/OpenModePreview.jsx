import React, { useEffect, useState } from "react";

import { useTranslation } from "../../../i18n";
import useAccentClasses from "../../common/useAccentClasses";
import {
  DEFAULT_OPEN_MODE,
  OPEN_MODE_CHANGE_EVENT,
  OPEN_MODE_STORAGE_KEY,
} from "./OpenMode";

const BAR = "rounded-full bg-gray-200 dark:bg-slate-600/70";

const Bars = ({ className = "" }) => (
  <div className={`space-y-1.5 ${className}`}>
    <div className={`h-1.5 w-full ${BAR}`} />
    <div className={`h-1.5 w-2/3 ${BAR}`} />
  </div>
);

// Decorative mock-up of the toolbar-click result: a small window hanging
// under the toolbar icon (popup) or a column docked beside the page (side
// panel). Drawn from divs so it follows the accent color and the theme.
const OpenModePreview = () => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [mode, setMode] = useState(
    () => localStorage.getItem(OPEN_MODE_STORAGE_KEY) || DEFAULT_OPEN_MODE,
  );

  useEffect(() => {
    const onChange = (e) => setMode(e.detail === "sidepanel" ? "sidepanel" : "popup");
    window.addEventListener(OPEN_MODE_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(OPEN_MODE_CHANGE_EVENT, onChange);
  }, []);

  const isSidePanel = mode === "sidepanel";

  return (
    <div className="space-y-2">
      <div
        aria-hidden="true"
        className="rounded-lg bg-gray-100 p-2 dark:bg-slate-900/60"
      >
        <div className="overflow-hidden rounded-md border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          {/* Browser toolbar: nav dots, address bar, and the extension icon
              that the caption below says to click. */}
          <div className="flex items-center gap-1.5 border-b border-gray-200 px-2 py-1.5 dark:border-slate-700">
            <div className={`h-2 w-2 ${BAR}`} />
            <div className={`h-2 w-2 ${BAR}`} />
            <div className={`h-2 flex-1 ${BAR}`} />
            <div className={`h-3.5 w-3.5 rounded ${accent.fill} ring-2 ring-offset-1 ring-offset-white dark:ring-offset-slate-800 ring-gray-200 dark:ring-slate-600`} />
          </div>

          <div className="relative h-[104px]">
            {/* The page itself; the side panel takes a slice of its width. */}
            <div className={`space-y-2 p-2 ${isSidePanel ? "w-[62%]" : "w-full"}`}>
              <div className="h-10 w-3/5 rounded-md bg-gray-200 dark:bg-slate-600/70" />
              <Bars />
              <Bars className="w-1/2" />
            </div>

            {isSidePanel ? (
              <div className="absolute inset-y-0 right-0 w-[38%] space-y-2 border-l border-gray-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-center justify-between">
                  <div className={`h-2 w-1/2 rounded-full ${accent.fill}`} />
                  <div className={`h-2 w-2 ${BAR}`} />
                </div>
                {[0, 1].map((i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <div className={`h-4 w-4 shrink-0 rounded ${accent.soft}`} />
                    <Bars className="flex-1" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="absolute right-2 top-1 w-[48%] space-y-2 rounded-lg border border-gray-200 bg-white p-2 shadow-lg dark:border-slate-600 dark:bg-slate-800">
                <div className={`h-2 w-1/2 rounded-full ${accent.fill}`} />
                <div className={`h-1.5 w-full ${BAR}`} />
                <div className="grid grid-cols-2 gap-1.5">
                  <div className={`h-5 rounded ${accent.soft}`} />
                  <div className={`h-5 rounded ${BAR}`} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-[13px] font-medium dark:text-slate-50">
          {isSidePanel ? t("opensInSidePanel") : t("opensInPopup")}
        </h3>
        <p className="text-[11px] text-gray-600 dark:text-slate-400">
          {isSidePanel
            ? t("opensInSidePanelDescription")
            : t("opensInPopupDescription")}
        </p>
      </div>
    </div>
  );
};

export default OpenModePreview;
