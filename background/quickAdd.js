/* exported setUpQuickAdd */

/**
 * Two ways to hand Calendario some text from anywhere in Chrome:
 *  - right-click selected text → "Add to Calendario"
 *  - type "cal" + space in the address bar, then what you want
 * Either way the text is left for the app as a pending request (see
 * openAppWithRequest in openEvent.js) and the app opens: Ask takes it when an
 * AI is set up, otherwise the create-event sheet opens with it as the title.
 *
 * Opening the side panel only works inside the click itself, so the menu
 * item's id carries the open mode: the click handler then knows it without
 * the storage read that would cost the gesture. The item is re-made whenever
 * the mode changes.
 */

const QUICK_ADD_MENU_PREFIX = "calendario-quick-add:";

const createQuickAddMenu = async () => {
  if (!chrome.contextMenus) return;
  const mode = await getStorageValue(OPEN_MODE_KEY, DEFAULT_OPEN_MODE);
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: `${QUICK_ADD_MENU_PREFIX}${mode}`,
    title: chrome.i18n.getMessage("contextMenuAdd") || "Add to Calendario",
    contexts: ["selection"],
  });
};

// The omnibox shows text as XML: anything that could read as markup is escaped.
const escapeOmniboxText = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const setUpQuickAdd = () => {
  chrome.runtime.onInstalled.addListener(createQuickAddMenu);
  chrome.runtime.onStartup.addListener(createQuickAddMenu);
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && OPEN_MODE_KEY in changes) createQuickAddMenu();
  });

  chrome.contextMenus?.onClicked.addListener((info, tab) => {
    if (!String(info.menuItemId).startsWith(QUICK_ADD_MENU_PREFIX)) return;
    const text = (info.selectionText || "").trim().slice(0, 2000);
    if (!text) return;
    openAppWithRequest(
      { type: "quick_add", source: "selection", text, pageUrl: tab?.url || "", pageTitle: tab?.title || "" },
      {
        openMode: String(info.menuItemId).slice(QUICK_ADD_MENU_PREFIX.length),
        tabId: tab?.id,
        windowId: tab?.windowId,
      },
    );
  });

  if (!chrome.omnibox) return;
  chrome.omnibox.setDefaultSuggestion({
    description: chrome.i18n.getMessage("omniboxDefault") || "Ask Calendario, for example: lunch with Sam tomorrow at 1",
  });
  chrome.omnibox.onInputChanged.addListener((text) => {
    const typed = text.trim();
    chrome.omnibox.setDefaultSuggestion({
      description: typed
        ? (chrome.i18n.getMessage("omniboxSuggestion", [escapeOmniboxText(typed)]) || `Ask Calendario: ${escapeOmniboxText(typed)}`)
        : chrome.i18n.getMessage("omniboxDefault") || "Ask Calendario, for example: lunch with Sam tomorrow at 1",
    });
  });
  chrome.omnibox.onInputEntered.addListener(async (text) => {
    const typed = text.trim().slice(0, 2000);
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
    const openMode = await getStorageValue(OPEN_MODE_KEY, DEFAULT_OPEN_MODE);
    openAppWithRequest(
      { type: "quick_add", source: "omnibox", text: typed },
      { openMode, tabId: tab?.id, windowId: tab?.windowId },
    );
  });
};
