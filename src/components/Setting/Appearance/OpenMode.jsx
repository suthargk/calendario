import React, { useMemo } from "react";

import { useTranslation } from "../../../i18n";
import { setStorageValue } from "../../../store/services/storage";
import DropDown from "../../common/DropDown";

export const OPEN_MODE_STORAGE_KEY = "open_mode";

// The background worker appends ?view=sidepanel to the side panel's path, so
// this is how the shared index.html knows which surface it's rendered in.
export const isSidePanelView = () =>
  new URLSearchParams(window.location.search).get("view") === "sidepanel";

const buildOpenModeOptions = (t) => [
  { id: 1, value: "popup", title: t("popupView"), default: true },
  { id: 2, value: "sidepanel", title: t("sidePanelView") },
];

const OpenMode = () => {
  const { t } = useTranslation();
  const openModeOptions = useMemo(() => buildOpenModeOptions(t), [t]);

  // The API only exists on Chrome 114+; hide the setting where it can't work
  // (including the localhost dev stub).
  if (typeof chrome === "undefined" || !chrome.sidePanel) return null;

  const handleChange = async (option) => {
    const nextValue = option?.value === "sidepanel" ? "sidepanel" : "popup";

    // The DropDown persists to localStorage for its own initial render; the
    // background worker can't read localStorage, so mirror the value into
    // chrome.storage.local where its onChanged listener re-applies the
    // toolbar-click behaviour.
    await setStorageValue(OPEN_MODE_STORAGE_KEY, nextValue);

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
      // Closing the panel is all we can do — Chrome doesn't allow opening
      // the action popup programmatically from here. The next toolbar click
      // opens the popup.
      window.close();
    }
  };

  return (
    <div className="space-y-3 pt-2 flex justify-between items-center">
      <div>
        <h2 className="text-sm dark:text-slate-50">{t("openExtensionIn")}</h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {t("openExtensionInDescription")}
        </p>
      </div>

      <div className="min-w-[130px]">
        <DropDown
          options={openModeOptions}
          storageKey={OPEN_MODE_STORAGE_KEY}
          onChange={handleChange}
        />
      </div>
    </div>
  );
};

export default OpenMode;
