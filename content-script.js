/**
 * Calendario page launcher (Manifest V3 content script).
 *
 * Injects a small floating pill, docked to the right edge of the page, that
 * opens (or, on a second click, closes) Calendario's side panel for the
 * current tab. The pill has two segments: the icon (always fully visible;
 * click to open/close) and a grip handle that only appears on hover/focus,
 * which is the sole drag target — so dragging and clicking never have to be
 * disambiguated on the same element.
 *
 * The hover/focus trigger lives on a separate, stationary hit-box (`.hit`)
 * rather than on the grip itself, which grows as it's revealed. If :hover
 * were on the animating element directly, the mouse could end up just
 * outside its still-mid-transition bounds and immediately re-trigger the
 * opposite transition, flickering back and forth. The hit-box's size and
 * position never change, so once the cursor is inside it, it stays
 * "hovered" for as long as the cursor physically is, regardless of what's
 * animating inside it.
 *
 * The chosen vertical position is stored as a ratio of viewport height (not
 * raw pixels) in chrome.storage.local so it carries over between
 * pages/sites and stays sane across different window sizes.
 *
 * Runs on every http(s) page (see manifest.json's content_scripts entry), so
 * everything here is scoped to a closed Shadow DOM to avoid leaking styles
 * into (or colliding with styles from) the host page.
 *
 * Only actually shown when the "page launcher" setting is on *and* the
 * extension is set to open in the side panel (see PageLauncher.jsx in the
 * Appearance settings and OPEN_MODE_KEY in background.js) — a launcher whose
 * whole job is opening the side panel doesn't mean much while the toolbar
 * icon is set to open the popup instead. shouldShowLauncher()/mount()/
 * unmount() at the bottom react live to both settings changing, no reload
 * needed.
 *
 * This file intentionally avoids any bundler/import syntax — same reasoning
 * as background.js — so it can be shipped to `dist/` as-is.
 */

(() => {
  const STORAGE_KEY = "calendario_launcher_top_ratio";
  const OPEN_MODE_KEY = "open_mode"; // mirrors background.js / OpenMode.jsx
  const PAGE_LAUNCHER_ENABLED_KEY = "page_launcher_enabled"; // mirrors PageLauncher.jsx
  const EXCLUDED_DOMAINS_KEY = "page_launcher_excluded_domains"; // mirrors PageLauncherExcludeSites.jsx
  const INTRO_SEEN_KEY = "calendario_launcher_intro_seen";
  // Pre-populated so the launcher stays off busy/work-focused sites out of
  // the box — sites where a floating "open your calendar" icon is more
  // likely to be clutter than useful. Only used until the user actually
  // saves their own list (see PageLauncherExcludeSites.jsx, which shares
  // this exact default), at which point their save fully replaces it.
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
  const ICON_SIZE = 44;
  const GRIP_WIDTH = 26;
  const HIT_WIDTH = ICON_SIZE + GRIP_WIDTH;
  const EDGE_MARGIN = 8;
  const TILT_SENSITIVITY = 3; // deg per px of vertical movement in one pointermove tick
  const TILT_MAX_DEG = 20;

  const createLauncher = () => {
  const host = document.createElement("div");
  host.id = "calendario-launcher-host";
  host.style.all = "initial";
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    .hit {
      all: initial;
      position: fixed;
      right: 0;
      width: ${HIT_WIDTH}px;
      height: ${ICON_SIZE}px;
      z-index: 2147483647;
    }
    .wrap {
      all: initial;
      position: absolute;
      top: 0;
      right: 0;
      height: 100%;
      display: flex;
      align-items: stretch;
      background: #ffffff;
      /* Rounded on the left (facing into the page); sharp on the right,
         where the pill sits flush against the viewport edge — a rounded
         right edge would look like it's floating away from the edge
         instead of docked to it. */
      border-radius: 18px 0 0 18px;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
      overflow: hidden;
      /* Pivot at the docked (right) edge, not the center, so a tilt during
         drag swings the free (icon) end up/down rather than rotating in
         place — see duringDrag/endDrag below. */
      transform-origin: 100% 50%;
      transition: transform 220ms ease-out;
    }
    .wrap.tilting {
      /* Still smoothed (just faster than the release spring-back above),
         not instant — snapping the rotation straight to each pointermove's
         own value made it visibly flick between tilted and level whenever
         a event's movementY happened to be small/zero, which happens
         constantly even mid-drag. */
      transition: transform 90ms ease-out;
    }
    .wrap.intro {
      /* Plays once, ever, the very first time the launcher appears on any
         page (see the INTRO_SEEN_KEY check near the bottom) — a plain
         floating pill with no label is easy to miss the first time it
         shows up, so this draws the eye to it once without nagging on
         every subsequent page load. */
      animation: calendario-intro-pulse 1.1s ease-out 3;
    }
    @keyframes calendario-intro-pulse {
      0% {
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2), 0 0 0 0 rgba(59, 130, 246, 0.5);
      }
      70% {
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2), 0 0 0 10px rgba(59, 130, 246, 0);
      }
      100% {
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2), 0 0 0 0 rgba(59, 130, 246, 0);
      }
    }
    .icon-btn {
      all: initial;
      width: ${ICON_SIZE}px;
      height: ${ICON_SIZE}px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }
    .icon-btn img {
      display: block;
      width: 22px;
      height: 22px;
      pointer-events: none;
      -webkit-user-drag: none;
    }
    .icon-btn.soft-closing {
      animation: calendario-soft-close 220ms ease-out;
    }
    @keyframes calendario-soft-close {
      0% { transform: scale(1); opacity: 1; }
      45% { transform: scale(0.8); opacity: 0.5; }
      100% { transform: scale(1); opacity: 1; }
    }
    .grip {
      all: initial;
      width: 0;
      opacity: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      overflow: hidden;
      cursor: grab;
      color: #9ca3af;
      border-left: 1px solid rgba(0, 0, 0, 0.08);
      touch-action: none;
      user-select: none;
      transition: width 150ms ease-out, opacity 150ms ease-out;
    }
    .hit:hover .grip,
    .hit:focus-within .grip {
      width: ${GRIP_WIDTH}px;
      opacity: 1;
    }
    .grip.dragging {
      cursor: grabbing;
      color: #6b7280;
    }
  `;

  const hit = document.createElement("div");
  hit.className = "hit";

  const wrap = document.createElement("div");
  wrap.className = "wrap";

  const iconBtn = document.createElement("button");
  iconBtn.type = "button";
  iconBtn.className = "icon-btn";
  iconBtn.setAttribute("aria-label", "Open or close Calendario");
  iconBtn.title = "Open/close Calendario";

  const icon = document.createElement("img");
  icon.src = chrome.runtime.getURL("assets/extension_icons/calendario.png");
  icon.alt = "";
  iconBtn.appendChild(icon);

  const grip = document.createElement("div");
  grip.className = "grip";
  grip.setAttribute("role", "button");
  grip.tabIndex = 0;
  grip.setAttribute("aria-label", "Drag to reposition Calendario launcher");
  grip.innerHTML = `
    <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor">
      <circle cx="2" cy="2" r="1.4" /><circle cx="8" cy="2" r="1.4" />
      <circle cx="2" cy="8" r="1.4" /><circle cx="8" cy="8" r="1.4" />
      <circle cx="2" cy="14" r="1.4" /><circle cx="8" cy="14" r="1.4" />
    </svg>
  `;

  const clampTop = (top) =>
    Math.min(
      Math.max(top, EDGE_MARGIN),
      window.innerHeight - ICON_SIZE - EDGE_MARGIN,
    );

  const applyTopRatio = (ratio) => {
    hit.style.top = `${clampTop(ratio * window.innerHeight - ICON_SIZE / 2)}px`;
  };

  // Vertically centered until (if) a stored position loads.
  applyTopRatio(0.5);

  if (chrome.storage?.local) {
    chrome.storage.local.get(STORAGE_KEY, (result) => {
      const ratio = result?.[STORAGE_KEY];
      if (typeof ratio === "number") applyTopRatio(ratio);
    });
  }

  window.addEventListener("resize", () => {
    hit.style.top = `${clampTop(parseFloat(hit.style.top || "0"))}px`;
  });

  iconBtn.addEventListener("mousedown", (event) => {
    // Same fix as the grip's drag handler below: clicking a <button>
    // focuses it by default, which keeps :focus-within (and so the grip)
    // forced open even after the mouse leaves — it wouldn't collapse until
    // something else stole focus. Keyboard users can still reach/focus it
    // via Tab; this only suppresses the focus a mouse click would otherwise
    // grab.
    event.preventDefault();
  });

  iconBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "CALENDARIO_OPEN_SIDE_PANEL" }, (response) => {
      // background.js responds with which action it took as soon as it
      // decides, before the panel is actually closed — this plays right at
      // click time rather than lagging behind that round-trip. Only closing
      // gets the animation; opening already has the panel's own appearance
      // as feedback.
      if (response?.action === "closed") {
        iconBtn.classList.remove("soft-closing");
        void iconBtn.offsetWidth; // restart the animation if clicked again quickly
        iconBtn.classList.add("soft-closing");
      }
    });
  });
  iconBtn.addEventListener("animationend", () => iconBtn.classList.remove("soft-closing"));

  let dragState = null;

  const startDrag = (event) => {
    // Without this, the pointerdown's default mousedown-focuses-the-element
    // behavior leaves .grip focused after the drag ends, which keeps
    // :focus-within (and so the whole pill) forced open even once the mouse
    // has moved away — it wouldn't collapse until something else stole
    // focus. Keyboard users can still reach/focus the grip via Tab; this
    // only suppresses the focus a pointer drag would otherwise grab.
    event.preventDefault();
    dragState = {
      pointerId: event.pointerId,
      startClientY: event.clientY,
      startTop: parseFloat(hit.style.top || "0"),
      velocity: 0,
    };
    grip.setPointerCapture(event.pointerId);
    grip.classList.add("dragging");
    wrap.classList.add("tilting");
  };

  const duringDrag = (event) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    // If the button was released outside the browser window, no pointerup
    // ever reaches the page and dragState is left stuck "dragging" — the
    // next pointermove near the grip (even just a hover, no button held)
    // would otherwise resume dragging it. Treat a buttonless move as the
    // drag having already ended.
    if (event.buttons === 0) {
      finishDrag();
      return;
    }
    const delta = event.clientY - dragState.startClientY;
    hit.style.top = `${clampTop(dragState.startTop + delta)}px`;

    // Tilts the free (icon) end down regardless of which way it's being
    // dragged — magnitude only, faster motion (in either direction) tilts
    // further. Smoothed (exponential moving average) rather than driven
    // directly off this event's own event.movementY: individual pointermove
    // deltas are noisy — often 0 or tiny even mid-drag — and snapping to
    // each one made the tilt visibly flicker between tilted and level.
    dragState.velocity = dragState.velocity * 0.7 + event.movementY * 0.3;
    const tilt = Math.min(
      TILT_MAX_DEG,
      Math.abs(dragState.velocity) * TILT_SENSITIVITY,
    );
    // Pivoting at the right edge (transform-origin: 100% 50%), a *positive*
    // rotate() swings the free left end up, not down — negate it so the
    // icon end always dips down, per the above.
    wrap.style.transform = `rotate(${-tilt}deg)`;
  };

  const finishDrag = () => {
    if (!dragState) return;
    grip.classList.remove("dragging");
    wrap.classList.remove("tilting");
    wrap.style.transform = "rotate(0deg)";
    const top = parseFloat(hit.style.top || "0") + ICON_SIZE / 2;
    chrome.storage?.local?.set({ [STORAGE_KEY]: top / window.innerHeight });
    dragState = null;
  };

  const endDrag = (event) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    finishDrag();
  };

  grip.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    startDrag(event);
  });
  grip.addEventListener("pointermove", duringDrag);
  grip.addEventListener("pointerup", endDrag);
  grip.addEventListener("pointercancel", endDrag);

  // Belt-and-suspenders for releases the grip's own listeners never see:
  // e.g. the pointer leaving the OS window entirely before button-up, or
  // the tab/window losing focus mid-drag (alt-tab, switching tabs). Without
  // these, dragState (and the "dragging"/"tilting" CSS classes) stays stuck
  // until another drag happens to clean it up.
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  window.addEventListener("blur", finishDrag);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) finishDrag();
  });

  wrap.appendChild(iconBtn);
  wrap.appendChild(grip);
  hit.appendChild(wrap);
  shadow.appendChild(style);
  shadow.appendChild(hit);

  chrome.storage.local.get(INTRO_SEEN_KEY, (result) => {
    if (result?.[INTRO_SEEN_KEY]) return;
    chrome.storage.local.set({ [INTRO_SEEN_KEY]: true });
    wrap.classList.add("intro");
    wrap.addEventListener("animationend", () => wrap.classList.remove("intro"));
  });

  return host;
  };

  let host = null;

  // Accepts either a bare domain or a "www."-prefixed one as a match for the
  // same site — mirrors the www-stripping in PageLauncherExcludeSites.jsx's
  // normalizeDomain, so an excluded entry blocks both forms regardless of
  // which one the user typed or the page is actually served from.
  const isHostExcluded = (hostname, excludedDomains) => {
    const host = hostname.toLowerCase().replace(/^www\./, "");
    return excludedDomains.some((raw) => {
      const domain = String(raw).trim().toLowerCase().replace(/^www\./, "");
      if (!domain) return false;
      return host === domain || host.endsWith(`.${domain}`);
    });
  };

  const updateVisibility = () => {
    chrome.storage.local.get(
      [OPEN_MODE_KEY, PAGE_LAUNCHER_ENABLED_KEY, EXCLUDED_DOMAINS_KEY],
      (result) => {
        const openMode = result?.[OPEN_MODE_KEY] ?? "popup";
        const isEnabled = result?.[PAGE_LAUNCHER_ENABLED_KEY] ?? true;
        const excludedDomains = Array.isArray(result?.[EXCLUDED_DOMAINS_KEY])
          ? result[EXCLUDED_DOMAINS_KEY]
          : DEFAULT_EXCLUDED_DOMAINS;
        const shouldShow =
          isEnabled &&
          openMode === "sidepanel" &&
          !isHostExcluded(window.location.hostname, excludedDomains);

        if (shouldShow && !host) {
          host = createLauncher();
          document.documentElement.appendChild(host);
        } else if (!shouldShow && host) {
          host.remove();
          host = null;
        }
      },
    );
  };

  updateVisibility();

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (
      areaName === "local" &&
      (OPEN_MODE_KEY in changes ||
        PAGE_LAUNCHER_ENABLED_KEY in changes ||
        EXCLUDED_DOMAINS_KEY in changes)
    ) {
      updateVisibility();
    }
  });
})();
