export const CELL_WIDTH = 52;
export const CELL_HEIGHT = 60;
// Taller when a row of event dots sits under the date (Timeline view, once
// some day in view has events).
export const CELL_HEIGHT_WITH_DOTS = 70;
// The dot row: its height, and the space above it.
export const DOT_ROW_PX = 6;
export const DOT_ROW_GAP_PX = 4;
// Cells in view on each side of the selected date (at the widest layout).
export const VISIBLE_RADIUS = 3;
// How the strip grows and shrinks as the dot row comes and goes.
export const HEIGHT_TRANSITION = { duration: 0.25, ease: [0.16, 1, 0.3, 1] };
// At most this many dots per day: one event gets one, several get two.
export const MAX_DAY_DOTS = 2;
// Cells rendered on each side of the selected date. Must exceed the widest
// layout's visible cells-per-side (3 in the side panel) by enough buffer
// that a slide — up to 3 cells per click, more when clicks accumulate
// mid-animation — never drags an empty edge into view.
export const STRIP_RADIUS = 8;
// Cap on how many cells a single transition slides. Neighboring-day steps
// stay 1:1; long jumps (Today from weeks away, a full-calendar pick) get a
// "fake" capped glide in the right direction instead of scrolling the whole
// distance. Must stay below the strip's hidden buffer so edges never empty.
export const MAX_SLIDE_CELLS = 3;
