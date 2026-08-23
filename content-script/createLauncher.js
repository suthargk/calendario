/**
 * Calendario page launcher (Manifest V3 content script).
 *
 * Injects a small floating pill, docked to the right edge of the page, that
 * opens (or, on a second click, closes) Calendario's side panel for the
 * current tab. The pill has two segments: the icon (always fully visible;
 * click to open/close) and a grip handle that only appears on hover/focus,
 * which is the sole drag target — so dragging and clicking never have to be
 * disambiguated on the same element (see launcherDrag.js).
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
 * Runs on every http(s) page (see manifest.json's content_scripts entry), so
 * everything here is scoped to a closed Shadow DOM to avoid leaking styles
 * into (or colliding with styles from) the host page.
 *
 * Only actually shown when the "page launcher" setting is on *and* the
 * extension is set to open in the side panel (see PageLauncher.jsx in the
 * Appearance settings and OPEN_MODE_KEY in background.js) — see
 * visibility.js for that check, which reacts live to both settings
 * changing, no reload needed.
 */
/* exported createLauncher */

const createLauncher = () => {
  const host = document.createElement("div");
  host.id = "calendario-launcher-host";
  host.style.all = "initial";
  const shadow = host.attachShadow({ mode: "closed" });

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

  const clampTop = setupLauncherPositioning(hit);

  iconBtn.addEventListener("mousedown", (event) => {
    // Same fix as the grip's drag handler: clicking a <button> focuses it
    // by default, which keeps :focus-within (and so the grip) forced open
    // even after the mouse leaves — it wouldn't collapse until something
    // else stole focus. Keyboard users can still reach/focus it via Tab;
    // this only suppresses the focus a mouse click would otherwise grab.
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

  attachLauncherDrag(hit, wrap, grip, clampTop);

  wrap.appendChild(iconBtn);
  wrap.appendChild(grip);
  hit.appendChild(wrap);
  shadow.appendChild(buildLauncherStyleElement());
  shadow.appendChild(hit);

  chrome.storage.local.get(INTRO_SEEN_KEY, (result) => {
    if (result?.[INTRO_SEEN_KEY]) return;
    chrome.storage.local.set({ [INTRO_SEEN_KEY]: true });
    wrap.classList.add("intro");
    wrap.addEventListener("animationend", () => wrap.classList.remove("intro"));
  });

  return host;
};
