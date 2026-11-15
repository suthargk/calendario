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
      margin-bottom: 10px;
      overflow: hidden;
      /* Opening: slides in from the right edge with a slight overshoot. */
      /* "backwards", not "both"/"forwards": a fill that holds the final
         keyframe keeps opacity and transform pinned by the animation, so
         when .leaving arrives they snap to their end values instead of
         transitioning — the card blinked out while only its height eased. */
      animation: calendario-card-in 380ms cubic-bezier(0.22, 1.2, 0.36, 1) backwards;
      /* Closing (see removeCard): the card slides back out while its own
         height and margin collapse to nothing, so the cards below glide up
         into the gap instead of jumping. */
      transition:
        height 260ms cubic-bezier(0.4, 0, 0.2, 1),
        margin-bottom 260ms cubic-bezier(0.4, 0, 0.2, 1),
        padding 260ms cubic-bezier(0.4, 0, 0.2, 1),
        border-width 260ms cubic-bezier(0.4, 0, 0.2, 1),
        opacity 200ms ease-in,
        transform 260ms cubic-bezier(0.4, 0, 0.2, 1);
    }
    .card.leaving {
      height: 0 !important;
      margin-bottom: 0;
      padding-top: 0;
      padding-bottom: 0;
      border-width: 0;
      opacity: 0;
      transform: translateX(40px) scale(0.96);
      pointer-events: none;
      animation: none;
    }
    @keyframes calendario-card-in {
      from { opacity: 0; transform: translateX(48px) scale(0.94); }
      to { opacity: 1; transform: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .card { animation: none; transition: none; }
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
    .actions { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 6px; }
    .actions .open { margin-top: 0; }
    .open.secondary { background: rgba(82, 76, 252, 0.1); color: #453fe0; }
    .open.secondary:hover { background: rgba(82, 76, 252, 0.18); }
    .close:focus-visible, .open:focus-visible { outline: 2px solid #524cfc; outline-offset: 2px; }
    /* Dark theme: applied via the host's data-theme (see applyTheme) rather
       than a prefers-color-scheme media query, so it can follow the app's own
       Light/Dark setting and not only the OS. */
    :host([data-theme="dark"]) .card {
      background: #1e293b;
      color: #f8fafc;
      border-color: rgba(255, 255, 255, 0.1);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    }
    :host([data-theme="dark"]) .brand,
    :host([data-theme="dark"]) .close { color: #94a3b8; }
    :host([data-theme="dark"]) .close:hover { background: rgba(255, 255, 255, 0.1); }
    :host([data-theme="dark"]) .message { color: #cbd5e1; }
    :host([data-theme="dark"]) .open { background: #6d68ff; }
    :host([data-theme="dark"]) .open:hover { background: #7f7aff; }
    :host([data-theme="dark"]) .open.secondary { background: rgba(165, 161, 255, 0.14); color: #c7c4ff; }
    :host([data-theme="dark"]) .open.secondary:hover { background: rgba(165, 161, 255, 0.22); }
    :host([data-theme="dark"]) .close:focus-visible,
    :host([data-theme="dark"]) .open:focus-visible { outline-color: #a5a1ff; }
  `;

  // Kept current in memory because the click handler below must message the
  // worker synchronously — an async storage read first would cost the click
  // its user gesture, which opening the side panel requires. Updated live
  // (not just read once) so switching the setting takes effect on pages that
  // are already open.
  let openMode = DEFAULT_OPEN_MODE;
  chrome.storage.local.get(OPEN_MODE_KEY, (result) => {
    openMode = result?.[OPEN_MODE_KEY] ?? DEFAULT_OPEN_MODE;
  });
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && OPEN_MODE_KEY in changes) {
      openMode = changes[OPEN_MODE_KEY].newValue ?? DEFAULT_OPEN_MODE;
    }
  });

  // "system" | "light" | "dark" — the app's own theme choice, mirrored into
  // chrome.storage.local (src/utils/themePreference.js). "system" follows the
  // OS, which can also change while the card is up.
  let themePreference = "system";
  const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)");
  const applyTheme = () => {
    if (!host) return;
    const isDark =
      themePreference === "dark" ||
      (themePreference === "system" && !!systemDark?.matches);
    host.dataset.theme = isDark ? "dark" : "light";
  };
  chrome.storage.local.get(THEME_PREFERENCE_KEY, (result) => {
    themePreference = result?.[THEME_PREFERENCE_KEY] ?? "system";
    applyTheme();
  });
  systemDark?.addEventListener?.("change", applyTheme);
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && THEME_PREFERENCE_KEY in changes) {
      themePreference = changes[THEME_PREFERENCE_KEY].newValue ?? "system";
      applyTheme();
    }
  });

  const LEAVE_MS = 260; // keep in step with the .card transitions above
  const prefersReducedMotion = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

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

  // Tears the host down once its last card has finished leaving.
  const removeHostIfEmpty = () => {
    if (stack && !stack.children.length) {
      host?.remove();
      host = null;
      stack = null;
    }
  };

  // Plays the closing animation, then removes the card. The height is pinned
  // to its current pixel value first so it has something to transition *from*
  // (height: auto can't be animated).
  const removeCard = (el) => {
    if (el.classList.contains("leaving")) return;
    if (prefersReducedMotion()) {
      el.remove();
      removeHostIfEmpty();
      return;
    }
    el.style.height = `${el.offsetHeight}px`;
    void el.offsetHeight; // commit the pinned height before the class flips
    el.classList.add("leaving");
    setTimeout(() => {
      el.remove();
      removeHostIfEmpty();
    }, LEAVE_MS + 40);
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
    close.addEventListener("click", () => {
      removeCard(el); // instant feedback; storage below tells the other tabs
      dismiss(key);
    });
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

    // Labels come localized from the worker (background/reminderLabels.js);
    // cards published before that fall back to English.
    const labels = card.labels || { join: "Join", snooze: "Snooze 5 min", open: "Open event" };
    const actions = document.createElement("div");
    actions.className = "actions";
    el.appendChild(actions);

    const hasJoin = typeof card.joinUrl === "string" && card.joinUrl.startsWith("https://");
    if (hasJoin) {
      const join = document.createElement("button");
      join.type = "button";
      join.className = "open";
      join.textContent = labels.join;
      join.addEventListener("click", () => {
        window.open(card.joinUrl, "_blank", "noopener");
        removeCard(el);
        dismiss(key);
      });
      actions.appendChild(join);
    }

    const hasLink = typeof card.link === "string" && card.link.startsWith("https://");
    if (card.eventId || hasLink) {
      const open = document.createElement("button");
      open.type = "button";
      open.className = hasJoin ? "open secondary" : "open";
      open.textContent = labels.open;
      open.addEventListener("click", () => {
        // Opens Calendario on this event; only if that can't be done (or
        // this card predates event ids) does it fall back to the event's
        // web page.
        const openWebPage = () => {
          if (hasLink) window.open(card.link, "_blank", "noopener");
        };
        if (!card.eventId) {
          openWebPage();
        } else {
          chrome.runtime.sendMessage(
            {
              type: "CALENDARIO_OPEN_EVENT",
              eventId: card.eventId,
              startMs: card.startMs,
              openMode,
            },
            (response) => {
              void chrome.runtime.lastError;
              if (!response?.opened) openWebPage();
            },
          );
        }
        removeCard(el);
        dismiss(key);
      });
      actions.appendChild(open);
    }

    // The worker swaps this card for a new one in five minutes; removing it
    // from storage there also takes it off every other tab.
    const snooze = document.createElement("button");
    snooze.type = "button";
    snooze.className = "open secondary";
    snooze.textContent = labels.snooze;
    snooze.addEventListener("click", () => {
      removeCard(el);
      chrome.runtime.sendMessage({ type: "CALENDARIO_SNOOZE_REMINDER", key }, () => {
        void chrome.runtime.lastError;
      });
    });
    actions.appendChild(snooze);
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
    applyTheme();
  };

  const render = (cards) => {
    const now = Date.now();
    const live = Object.entries(cards || {}).filter(
      ([, card]) => card && card.expiresAt > now,
    );

    if (!live.length) {
      // Cards animate out; the host goes away once the last one has left.
      [...(stack?.children || [])].forEach(removeCard);
      expiryTimers.forEach(clearTimeout);
      expiryTimers.clear();
      return;
    }

    ensureHost();
    const liveKeys = new Set(live.map(([key]) => key));
    [...stack.children].forEach((el) => {
      if (!liveKeys.has(el.dataset.key)) removeCard(el);
    });
    live.forEach(([key, card]) => {
      if (!stack.querySelector(`[data-key="${CSS.escape(key)}"]:not(.leaving)`)) {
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
