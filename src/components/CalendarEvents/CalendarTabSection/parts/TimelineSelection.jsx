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
const useSurface = () => {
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
// measured and the width eased to it. Fixed-width digits keep the smaller
// changes from wobbling.
const LabelPill = ({ range, duration, dates, surface }) => {
  const contentRef = useRef(null);
  const [width, setWidth] = useState(null);

  useLayoutEffect(() => {
    const next = contentRef.current.offsetWidth;
    setWidth((prev) => (prev === next ? prev : next));
  });

  return (
    <div
      style={{ width: width ?? undefined }}
      className={`${surface} overflow-hidden whitespace-nowrap rounded-xl text-center tabular-nums transition-[width] duration-150 ease-out motion-reduce:transition-none`}
    >
      <div ref={contentRef} className="mx-auto w-max px-3 py-1.5">
        <p className="text-[11px] font-medium leading-tight">
          {range}
          <span className="mx-1.5 opacity-50">·</span>
          <span className="opacity-60">{duration}</span>
        </p>
        {dates && (
          <p className="mt-0.5 text-[9px] text-gray-500 dark:text-slate-300">{dates}</p>
        )}
      </div>
    </div>
  );
};

// A draggable-looking handle at one end of the range, with its time beside it.
const Handle = ({ handle, left, accentBorder, surface }) => (
  <>
    <span
      style={{ top: handle.y, left }}
      className={`absolute z-[7] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-white transition-[top] duration-100 ease-out motion-reduce:transition-none ${accentBorder} ${
        handle.active ? "h-4 w-4" : "h-3.5 w-3.5"
      }`}
    />
    <span
      style={{ top: handle.y, left: left + 14 }}
      className={`${surface} absolute z-[7] -translate-y-1/2 rounded-lg px-2 py-1 text-[10px] font-medium leading-none tabular-nums shadow-md transition-[top] duration-100 ease-out motion-reduce:transition-none`}
    >
      {handle.label}
    </span>
  </>
);

// The range being dragged out (and, for a moment after release, previewed as
// the event it's about to become): a light dashed block, a handle with its
// time at each end, a dashed guide with an arrow toward where the pointer is,
// one label with the range and its duration, and — at the top or bottom of the
// day — what to do to run into the next one.
// top/height ease over 100 ms so the 15-minute snapping glides after the
// pointer instead of jumping.
const SelectionView = ({ shape, left }) => {
  const accent = useAccentClasses();
  const surface = useSurface();
  const {
    top,
    height,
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
    <div aria-hidden="true" className="pointer-events-none">
      <div
        style={{ top, height: Math.max(height, 18), left }}
        className={`absolute right-0 z-[5] rounded-xl border-[1.5px] border-dashed transition-[top,height] duration-100 ease-out motion-reduce:transition-none ${accent.border} ${accent.fill} bg-opacity-10 dark:bg-opacity-20`}
      />

      {/* dashed guide between the handles, arrowed toward the pointer */}
      <div
        style={{
          top: Math.min(lineFrom, lineTo),
          height: Math.abs(lineTo - lineFrom),
          left: left + 14,
        }}
        className={`absolute z-[6] border-l-2 border-dashed transition-[top,height] duration-100 ease-out motion-reduce:transition-none ${accent.border}`}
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
          style={{ top: top + 26, left: left + 30, right: 12 }}
          className={`${surface} absolute z-[6] flex items-start gap-2 rounded-xl p-2.5`}
        >
          <ProviderIcon provider="google" size={16} />
          <div className="min-w-0">
            <p className="text-xs font-medium">(No title)</p>
            <p className="mt-0.5 text-[11px] text-gray-600 dark:text-slate-200">{time}</p>
            {dates && <p className="text-[10px] text-gray-500 dark:text-slate-300">{dates}</p>}
          </div>
        </div>
      ) : (
        <div
          style={{ top: labelY, left }}
          className="absolute right-0 z-[6] flex -translate-y-1/2 justify-center transition-[top] duration-100 ease-out motion-reduce:transition-none"
        >
          <LabelPill range={range} duration={duration} dates={dates} surface={surface} />
        </div>
      )}

      {hint && (
        <div
          style={{ top: hint.top, left }}
          className="absolute right-0 z-[6] flex justify-center"
        >
          <div className={`${surface} flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium`}>
            <Arrow direction={hint.direction} />
            {hint.text}
          </div>
        </div>
      )}
    </div>
  );
};

// Subscribes to the drag's selection on its own, so a pointer move re-renders
// this and nothing else. `project` turns the selection into where and how to
// draw it; it also announces the time to screen readers.
export const SelectionLayer = ({ store, project, left }) => {
  const selection = useSyncExternalStore(store.subscribe, store.get);
  if (!selection) return null;

  const shape = project(selection);
  return (
    <>
      <SelectionView shape={shape} left={left} />
      <span role="status" className="sr-only">
        {shape.time}
        {shape.dates ? `, ${shape.dates}` : ""}
      </span>
    </>
  );
};
