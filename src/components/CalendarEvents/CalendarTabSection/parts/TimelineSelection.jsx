import {
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { AccentColorContext } from "../../../../App";
import { borderColor } from "../../../../color";

import useAccentClasses from "../../../common/useAccentClasses";
import ProviderIcon from "../CalendarEventCard/parts/ProviderIcon";

// The surface every label here shares: deep navy in dark mode, white in light,
// with a border in the accent color.
export const useSurface = () => {
  const { accentColor } = useContext(AccentColorContext);
  const border = borderColor[accentColor];

  return `border ${border.dark} ${border.darkMode.dark} bg-white text-gray-900 shadow-lg dark:bg-slate-900 dark:text-white`;
};

const Arrow = ({ direction, className = "" }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    {direction === "up" ? (
      <path d="M12 19V5M5 12l7-7 7 7" />
    ) : (
      <path d="M12 5v14M5 12l7 7 7-7" />
    )}
  </svg>
);

// The range + duration label. Its text changes on every 15-minute step ("45m"
// becomes "1h 30m"), so the pill's width would jump; instead the text is
// measured and the width eased down to it — but grown at once, since easing
// that way would crop the new text until it caught up. Fixed-width digits
// keep the smaller changes from wobbling.
// `hint`: while a drag is parked at the top or bottom of the day, what to do
// to run into the next one ({ text, direction }), as a last line.
export const LabelPill = ({ range, duration, dates, hint, surface }) => {
  const pillRef = useRef(null);
  const contentRef = useRef(null);
  const [size, setSize] = useState({ width: null, isShrinking: false });

  useLayoutEffect(() => {
    // Plus the pill's own border, or the text's padding gets cropped.
    const pill = pillRef.current;
    const next = contentRef.current.offsetWidth + pill.offsetWidth - pill.clientWidth;
    setSize((prev) =>
      prev.width === next ? prev : { width: next, isShrinking: prev.width !== null && next < prev.width },
    );
  });

  return (
    <div
      ref={pillRef}
      style={{ width: size.width ?? undefined }}
      className={`${surface} overflow-hidden whitespace-nowrap rounded-xl text-center tabular-nums ${
        size.isShrinking ? "transition-[width] duration-150 ease-out motion-reduce:transition-none" : ""
      }`}
    >
      <div ref={contentRef} className="mx-auto w-max px-3 py-1.5">
        <p className="text-[11px] font-medium leading-tight">
          {range}
          <span className="mx-1.5 opacity-50">·</span>
          {/* keyed, so each new value eases in instead of swapping */}
          <span key={duration} className="inline-block animate-tick-in opacity-60 motion-reduce:animate-none">
            {duration}
          </span>
        </p>
        {dates && (
          <p className="mt-0.5 text-[9px] text-gray-500 dark:text-slate-300">{dates}</p>
        )}
        {hint && (
          <p className="mt-1 flex items-center justify-center gap-1 border-t border-gray-200 pt-1 text-[10px] font-medium dark:border-slate-700">
            <Arrow direction={hint.direction} />
            {hint.text}
          </p>
        )}
      </div>
    </div>
  );
};

// Kept at least this far inside the grid's edges.
const LABEL_EDGE_PX = 4;

// A label centered over the lane (`left`/`right`: px from the grid's edges),
// at its own natural width — in a narrow day column it's wider than the
// column, and squeezing it would cut its text off — but pushed back inside
// the grid if it would hang over either edge. Re-placed whenever its width
// changes (the pill eases to fit its text).
const LaneLabel = ({ top, left, right, className = "", children }) => {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const place = () => {
      const gridWidth = element.offsetParent?.clientWidth ?? 0;
      const width = element.offsetWidth;
      const centered = (left + gridWidth - right) / 2 - width / 2;
      element.style.left = `${Math.max(
        LABEL_EDGE_PX,
        Math.min(centered, gridWidth - width - LABEL_EDGE_PX),
      )}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => observer.disconnect();
  }, [left, right]);

  return (
    <div ref={ref} style={{ top }} className={`absolute w-max ${className}`}>
      {children}
    </div>
  );
};

// How everything here follows the snapped range: a soft spring-like ease-out,
// so the edges settle onto the 15-minute grid while the pointer moves freely.
const SETTLE = "duration-[180ms] ease-settle motion-reduce:transition-none";

// Fill strength (light, dark) for a block this tall: a faint wash that
// deepens a little as the range grows.
const FILL_FULL_PX = 240;
const fillFor = (height) => {
  const grow = Math.min(Math.max(height / FILL_FULL_PX, 0), 1);
  return { "--fill-light": 0.07 + grow * 0.07, "--fill-dark": 0.14 + grow * 0.12 };
};

const DOT_SIZE = { small: "h-3 w-3", normal: "h-3.5 w-3.5", active: "h-4 w-4" };

const HandleDot = ({ y, left, size, accentBorder }) => (
  <span
    style={{ top: y, left }}
    className={`absolute z-[7] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-white transition-[top,width,height] ${SETTLE} ${accentBorder} ${DOT_SIZE[size]}`}
  />
);

// A draggable-looking handle at one end of the range, with its time beside it.
const Handle = ({ handle, left, accentBorder, surface }) => (
  <>
    <HandleDot
      y={handle.y}
      left={left}
      size={handle.active ? "active" : "normal"}
      accentBorder={accentBorder}
    />
    <span
      style={{ top: handle.y, left: left + 14 }}
      className={`${surface} absolute z-[7] -translate-y-1/2 rounded-lg px-2 py-1 text-[10px] font-medium leading-none tabular-nums shadow-md transition-[top] ${SETTLE}`}
    >
      {handle.label}
    </span>
  </>
);

// Before the drag starts: a faint line across the lane at the time pressed,
// and the handle the range will grow from.
const PressMarker = ({ y, left, right, accent }) => (
  <div className="animate-press-in motion-reduce:animate-none">
    <div
      style={{ top: y, left, right }}
      className={`absolute z-[5] h-[2px] -translate-y-1/2 rounded-full opacity-30 dark:opacity-40 ${accent.fill}`}
    />
    <HandleDot y={y} left={left} size="small" accentBorder={accent.border} />
  </div>
);

// The range being dragged out (and, for a moment after release, previewed as
// the event it's about to become): a light dashed block, a handle with its
// time at each end, a dashed guide with an arrow toward where the pointer is,
// one label with the range and its duration, and — at the top or bottom of the
// day — what to do to run into the next one.
// top/height settle over 180 ms (see SETTLE) so the 15-minute snapping glides
// after the pointer instead of jumping; on release the block and its card pop
// into place. `left`/`right`: the lane it's drawn in (px from
// the grid's edges) — the day's column when several days are shown.
const SelectionView = ({ shape, left, right }) => {
  const accent = useAccentClasses();
  const surface = useSurface();
  const { top, height, phase } = shape;

  const isPressed = phase === "pressed";
  const isSelected = phase === "selected";

  return (
    <div aria-hidden="true" className="pointer-events-none">
      {/* Mounted (invisible, flat) while pressed too, so the drag grows it
          out of the press line instead of popping it in. */}
      <div
        style={{ top, height: isPressed ? 0 : Math.max(height, 18), left, right }}
        className={`absolute z-[5] overflow-hidden rounded-xl border-[1.5px] border-dashed transition-[top,height,opacity] ${SETTLE} ${accent.border} ${
          isPressed ? "opacity-0" : ""
        } ${isSelected ? "animate-settle motion-reduce:animate-none" : ""}`}
      >
        <div
          style={fillFor(height)}
          className={`absolute inset-0 opacity-[var(--fill-light)] transition-opacity ${SETTLE} dark:opacity-[var(--fill-dark)] ${accent.fill}`}
        />
      </div>

      {isPressed ? (
        <PressMarker y={top} left={left} right={right} accent={accent} />
      ) : (
        <SelectionDetails shape={shape} left={left} right={right} accent={accent} surface={surface} />
      )}
    </div>
  );
};

// Everything drawn over the block once it's an actual range.
const SelectionDetails = ({ shape, left, right, accent, surface }) => {
  const {
    top,
    phase,
    topHandle,
    bottomHandle,
    lineFrom,
    lineTo,
    arrowY,
    arrow,
    labelY,
    time,
    range,
    duration,
    dates,
    hint,
  } = shape;

  return (
    <>

      {/* dashed guide between the handles, arrowed toward the pointer */}
      <div
        style={{
          top: Math.min(lineFrom, lineTo),
          height: Math.abs(lineTo - lineFrom),
          left: left + 14,
        }}
        className={`absolute z-[6] border-l-2 border-dashed transition-[top,height] ${SETTLE} ${accent.border}`}
      />
      <div
        style={{ top: arrowY, left: left + 14 }}
        className={`absolute z-[6] -translate-x-1/2 ${arrow === "down" ? "-translate-y-full" : ""} ${accent.text}`}
      >
        <Arrow direction={arrow} />
      </div>

      {topHandle && <Handle handle={topHandle} left={left} accentBorder={accent.border} surface={surface} />}
      {bottomHandle && <Handle handle={bottomHandle} left={left} accentBorder={accent.border} surface={surface} />}

      {phase === "selected" ? (
        <div
          style={{ top: top + 26, left: left + 30, right: right + 12 }}
          className={`${surface} absolute z-[6] flex origin-top-left animate-pop items-start gap-2 rounded-xl p-2.5 motion-reduce:animate-none`}
        >
          <ProviderIcon provider="google" size={16} />
          <div className="min-w-0">
            <p className="text-xs font-medium">(No title)</p>
            <p className="mt-0.5 text-[11px] text-gray-600 dark:text-slate-200">{time}</p>
            {dates && <p className="text-[10px] text-gray-500 dark:text-slate-300">{dates}</p>}
          </div>
        </div>
      ) : (
        <LaneLabel
          top={labelY}
          left={left}
          right={right}
          className={`z-[6] -translate-y-1/2 transition-[top] ${SETTLE}`}
        >
          <LabelPill range={range} duration={duration} dates={dates} hint={hint} surface={surface} />
        </LaneLabel>
      )}
    </>
  );
};

// Subscribes to the drag's selection on its own, so a pointer move re-renders
// this and nothing else. `project` turns the selection into where and how to
// draw it (including, when it sets them, its own `left`/`right`); it also
// announces the time to screen readers.
export const SelectionLayer = ({ store, project, left }) => {
  const selection = useSyncExternalStore(store.subscribe, store.get);
  if (!selection) return null;

  const shape = project(selection);
  return (
    <>
      <SelectionView shape={shape} left={shape.left ?? left} right={shape.right ?? 0} />
      <span role="status" className="sr-only">
        {shape.time}
        {shape.dates ? `, ${shape.dates}` : ""}
      </span>
    </>
  );
};
