/* exported buildLauncherStyleElement */

// The launcher's Shadow DOM stylesheet, kept as a template string function
// (not raw CSS) purely because it needs a few of constants.js's numeric
// values (ICON_SIZE etc.) baked in.
const buildLauncherStyleElement = () => {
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
         place — see the drag handlers in launcherDrag.js. */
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
         page (see the INTRO_SEEN_KEY check in createLauncher.js) — a plain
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
  return style;
};
