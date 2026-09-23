/**
 * In-page reminder cards (Manifest V3 content script).
 *
 * When an event's reminder comes due, the background worker publishes it to
 * chrome.storage.local under REMINDER_CARDS_KEY (see notifications.js there).
 * This script turns whatever is stored there into a stack of cards in the
 * top-right corner of the page, live — it reacts to storage changes, so the
 * card appears in every open tab at once, and on any page loaded while the
 * reminder is still relevant. Dismissing (or opening) a card deletes its
 * entry, which removes it from every tab.
 *
 * Everything lives in a closed Shadow DOM so the host page's CSS can't touch
 * the card and the card's CSS can't leak into the page — same approach as the
 * launcher (createLauncher.js).
 */

(() => {
  const CARD_STYLE = `
    :host { all: initial; }
    .stack {
      position: fixed;
      top: 16px;
      right: 16px;
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 320px;
      max-width: calc(100vw - 32px);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      box-sizing: border-box;
      padding: 12px 14px;
      border-radius: 14px;
      background: #ffffff;
      color: #111827;
      border: 1px solid rgba(0, 0, 0, 0.08);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.22);
      animation: calendario-card-in 220ms ease-out;
    }
    @keyframes calendario-card-in {
      from { opacity: 0; transform: translateY(-8px) scale(0.98); }
      to { opacity: 1; transform: none; }
    }
    .head { display: flex; align-items: center; gap: 8px; }
    .head img { width: 18px; height: 18px; border-radius: 4px; }
    .brand { flex: 1; font-size: 11px; font-weight: 600; letter-spacing: 0.02em; color: #6b7280; }
    .close {
      all: initial;
      width: 22px; height: 22px;
      display: flex; align-items: center; justify-content: center;
      border-radius: 999px; cursor: pointer; color: #6b7280; font-size: 16px; line-height: 1;
    }
    .close:hover { background: rgba(0, 0, 0, 0.07); }
    .title { margin-top: 8px; font-size: 14px; font-weight: 600; line-height: 1.3; word-break: break-word; }
    .message { margin-top: 2px; font-size: 13px; color: #4b5563; }
    .open {
      all: initial;
      margin-top: 10px;
      display: inline-block;
      padding: 6px 12px;
      border-radius: 8px;
      background: #524cfc;
      color: #ffffff;
      font: 600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      cursor: pointer;
    }
    .open:hover { background: #453fe0; }
    .close:focus-visible, .open:focus-visible { outline: 2px solid #524cfc; outline-offset: 2px; }
    @media (prefers-color-scheme: dark) {
      .card { background: #1e293b; color: #f8fafc; border-color: rgba(255, 255, 255, 0.1); }
      .brand, .close { color: #94a3b8; }
      .close:hover { background: rgba(255, 255, 255, 0.1); }
      .message { color: #cbd5e1; }
    }
  `;

  let host = null;
  let stack = null;
  const expiryTimers = new Map();

  const dismiss = (key) => {
    chrome.storage.local.get(REMINDER_CARDS_KEY, (result) => {
      const cards = { ...(result?.[REMINDER_CARDS_KEY] || {}) };
      delete cards[key];
      chrome.storage.local.set({ [REMINDER_CARDS_KEY]: cards });
    });
  };

  const buildCard = (key, card) => {
    const el = document.createElement("div");
    el.className = "card";
    el.dataset.key = key;
    el.setAttribute("role", "alert");

    const head = document.createElement("div");
    head.className = "head";
    const icon = document.createElement("img");
    icon.src = chrome.runtime.getURL("assets/extension_icons/calendario.png");
    icon.alt = "";
    const brand = document.createElement("span");
    brand.className = "brand";
    brand.textContent = "Calendario";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Dismiss");
    close.addEventListener("click", () => dismiss(key));
    head.append(icon, brand, close);

    // textContent throughout: the title comes from calendar data, so it must
    // never be parsed as HTML.
    const title = document.createElement("div");
    title.className = "title";
    title.textContent = card.title;
    const message = document.createElement("div");
    message.className = "message";
    message.textContent = card.message;
    el.append(head, title, message);

    if (typeof card.link === "string" && card.link.startsWith("https://")) {
      const open = document.createElement("button");
      open.type = "button";
      open.className = "open";
      open.textContent = "Open event";
      open.addEventListener("click", () => {
        window.open(card.link, "_blank", "noopener");
        dismiss(key);
      });
      el.appendChild(open);
    }
    return el;
  };

  const ensureHost = () => {
    if (host) return;
    host = document.createElement("div");
    host.id = "calendario-reminder-host";
    host.style.all = "initial";
    const shadow = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = CARD_STYLE;
    stack = document.createElement("div");
    stack.className = "stack";
    shadow.append(style, stack);
    document.documentElement.appendChild(host);
  };

  const render = (cards) => {
    const now = Date.now();
    const live = Object.entries(cards || {}).filter(
      ([, card]) => card && card.expiresAt > now,
    );

    if (!live.length) {
      host?.remove();
      host = null;
      stack = null;
      expiryTimers.forEach(clearTimeout);
      expiryTimers.clear();
      return;
    }

    ensureHost();
    const liveKeys = new Set(live.map(([key]) => key));
    [...stack.children].forEach((el) => {
      if (!liveKeys.has(el.dataset.key)) el.remove();
    });
    live.forEach(([key, card]) => {
      if (!stack.querySelector(`[data-key="${CSS.escape(key)}"]`)) {
        stack.appendChild(buildCard(key, card));
      }
      // Cards outlive their event by a few minutes at most, even if nobody
      // dismisses them (e.g. laptop lid closed) — re-render when that passes.
      if (!expiryTimers.has(key)) {
        expiryTimers.set(
          key,
          setTimeout(() => {
            expiryTimers.delete(key);
            chrome.storage.local.get(REMINDER_CARDS_KEY, (r) => render(r?.[REMINDER_CARDS_KEY]));
          }, Math.max(1000, card.expiresAt - now)),
        );
      }
    });
  };

  chrome.storage.local.get(REMINDER_CARDS_KEY, (result) =>
    render(result?.[REMINDER_CARDS_KEY]),
  );
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && REMINDER_CARDS_KEY in changes) {
      render(changes[REMINDER_CARDS_KEY].newValue);
    }
  });
})();
