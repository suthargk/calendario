import React, { useMemo, useState } from "react";

import { useTranslation } from "../../../i18n";
import { setStorageValue } from "../../../store/services/storage";
import Select from "../../common/Select";

export const OPEN_MODE_STORAGE_KEY = "open_mode";
// Used until the user picks one — mirrors DEFAULT_OPEN_MODE in background/constants.js.
export const DEFAULT_OPEN_MODE = "sidepanel";
// Lets the preview under Extension behavior follow this dropdown.
export const OPEN_MODE_CHANGE_EVENT = "open-mode-change";

// The background worker appends ?view=sidepanel to the side panel's path, so
// this is how the shared index.html knows which surface it's rendered in.
export const isSidePanelView = () =>
  new URLSearchParams(window.location.search).get("view") === "sidepanel";

const buildOpenModeOptions = (t) => [
  { value: "popup", label: t("popupView") },
  { value: "sidepanel", label: t("sidePanelView") },
];

const OpenMode = () => {
  const { t } = useTranslation();
  const openModeOptions = useMemo(() => buildOpenModeOptions(t), [t]);
  const [openMode, setOpenMode] = useState(
    () => localStorage.getItem(OPEN_MODE_STORAGE_KEY) || DEFAULT_OPEN_MODE,
  );

  // The API only exists on Chrome 114+; hide the setting where it can't work
  // (including the localhost dev stub).
  if (typeof chrome === "undefined" || !chrome.sidePanel) return null;

  const handleChange = async (value) => {
    const nextValue = value === "sidepanel" ? "sidepanel" : "popup";
    setOpenMode(nextValue);

    // localStorage feeds this component's own initial render; the background
    // worker can't read it, so the value is mirrored into chrome.storage.local
    // where its onChanged listener re-applies the toolbar-click behaviour.
    localStorage.setItem(OPEN_MODE_STORAGE_KEY, nextValue);
    await setStorageValue(OPEN_MODE_STORAGE_KEY, nextValue);
    window.dispatchEvent(
      new CustomEvent(OPEN_MODE_CHANGE_EVENT, { detail: nextValue }),
    );

    if (nextValue === "sidepanel" && !isSidePanelView()) {
      // Switch surfaces immediately instead of making the user re-click the
      // toolbar icon. sidePanel.open needs a user gesture, which this click
      // handler still counts as.
      try {
        const { id: windowId } = await chrome.windows.getCurrent();
        await chrome.sidePanel.open({ windowId });
      } catch (error) {
        console.error("Calendario: failed to open side panel", error);
      }
      window.close();
    } else if (nextValue === "popup" && isSidePanelView()) {
      // Have the worker open the popup once this panel is gone. Doing it from
      // here doesn't work: the popup closes itself as soon as it loses focus,
      // and closing this panel (below) moves focus — see the listener for
      // CALENDARIO_OPEN_POPUP in background.js.
      try {
        const { id: windowId } = await chrome.windows.getCurrent();
        await chrome.runtime.sendMessage({
          type: "CALENDARIO_OPEN_POPUP",
          windowId,
        });
      } catch (error) {
        console.error("Calendario: failed to request popup", error);
      }
      window.close();
    }
  };

  return (
    <div className="flex justify-between items-start gap-4">
      <div className="min-w-0">
        <h2 className="text-sm dark:text-slate-50">{t("openExtensionIn")}</h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {t("openExtensionInDescription")}
        </p>
      </div>

      <div className="w-[104px] shrink-0">
        <Select
          value={openMode}
          label={t("openExtensionIn")}
          options={openModeOptions}
          onChange={handleChange}
        />
      </div>
    </div>
  );
};

export default OpenMode;
