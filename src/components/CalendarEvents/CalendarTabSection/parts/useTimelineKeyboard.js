import { useEffect, useRef } from "react";

// Asks the day strip to move the selected day by `detail` days (see
// MinimalisticCalendarBody), so a step past the month's end loads the next
// month the same way clicking the strip would.
export const STEP_DAY_EVENT = "calendario:step-day";
export const stepSelectedDay = (days) =>
  window.dispatchEvent(new CustomEvent(STEP_DAY_EVENT, { detail: days }));

const isEditable = (element) =>
  element?.closest?.("input, textarea, select, [contenteditable='true']");

// Timeline cells in reading order: column by column, top to bottom.
const getCells = (grid) =>
  [...grid.querySelectorAll("[data-event-id]")]
    .map((cell) => ({ cell, rect: cell.getBoundingClientRect() }))
    .sort((a, b) => Math.round(a.rect.left) - Math.round(b.rect.left) || a.rect.top - b.rect.top)
    .map(({ cell }) => cell);

// Keyboard control of the day timeline:
//   ↑ / ↓        focus the previous / next event (Enter then opens it)
//   ← / →        previous / next day
//   Delete, ⌫    delete the focused event (after confirming)
// Keys only count while the user is on the list — not typing somewhere, and
// with no dialog or popup open (`isBlocked`).
export default function useTimelineKeyboard({ gridRef, isBlocked, onDeleteEvent }) {
  const latest = useRef({});
  latest.current = { isBlocked, onDeleteEvent };

  useEffect(() => {
    const onKeyDown = (event) => {
      const grid = gridRef.current;
      if (!grid || latest.current.isBlocked || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (isEditable(target) || document.querySelector("[aria-modal='true']")) return;
      const scroller = grid.closest(".overflow-auto");
      const isOnList =
        target === document.body || target.classList?.contains("app") || scroller?.contains(target);
      if (!isOnList) return;

      const focusedCell = target.closest?.("[data-event-id]");

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const cells = getCells(grid);
        if (!cells.length) return;
        event.preventDefault();
        let next;
        if (focusedCell && cells.includes(focusedCell)) {
          const index = cells.indexOf(focusedCell) + (event.key === "ArrowDown" ? 1 : -1);
          next = cells[Math.min(Math.max(index, 0), cells.length - 1)];
        } else {
          // Starting out: the first event in view.
          const top = scroller?.getBoundingClientRect().top ?? 0;
          next = cells.find((cell) => cell.getBoundingClientRect().bottom > top) ?? cells[0];
        }
        next.focus({ preventScroll: true });
        next.scrollIntoView({ block: "nearest", behavior: "smooth" });
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        stepSelectedDay(event.key === "ArrowRight" ? 1 : -1);
      } else if ((event.key === "Delete" || event.key === "Backspace") && focusedCell) {
        event.preventDefault();
        latest.current.onDeleteEvent(focusedCell.dataset.eventId);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [gridRef]);
}
