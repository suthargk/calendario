/* exported attachLauncherDrag */

// Wires up the grip's drag-to-reposition behavior. `clampTop` (from
// launcherPositioning.js) keeps the pill on-screen; dragState lives in this
// function's own closure since nothing outside drag handling needs it.
const attachLauncherDrag = (hit, wrap, grip, clampTop) => {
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
};
