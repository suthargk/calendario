import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import CheckedRoundedIcon from "../../../../assets/icons/CheckedRoundedIcon";
import { useTranslation } from "../../../../i18n";
import { fill } from "../../../CreateEvent/repeatLabels";
import ProviderIcon from "../CalendarEventCard/parts/ProviderIcon";
import { noBreak } from "./TimelineCluster";
import { HATCH_CLASS, useEventLook } from "./timelineEventLook";
import { LabelPill, useSurface } from "./TimelineSelection";

const TOAST_MS = 5000;
// Room the label needs above the ghost; any less and it goes underneath.
const LABEL_SPACE_PX = 36;
// Kept at least this far inside the grid's right edge.
const LABEL_EDGE_PX = 4;

// The event being dragged, drawn where it would land: the cell's own look,
// lifted with a shadow, and the new range with its length next to it. A copy
// being dragged out (Alt/Option held) says so in a corner badge.
// top/height/left ease over 100 ms so the 15-minute snapping glides.
const MoveGhost = ({ shape, now }) => {
  const { t } = useTranslation();
  const surface = useSurface();
  const { event, top, height, left, width, laneLeft, range, duration, isCopy } = shape;
  const look = useEventLook(event, now);
  const { summary, provider } = event;
  const isLabelAbove = top >= LABEL_SPACE_PX;
  const labelRef = useRef(null);

  // The label is usually wider than a narrow column's ghost, so it isn't
  // boxed into the ghost's width: it's centered on the ghost, then pushed
  // back inside the timeline (from the rail to the grid's right edge) if
  // that would hang over either side. Set on the DOM, after measuring.
  useLayoutEffect(() => {
    const label = labelRef.current;
    const gridWidth = label.offsetParent?.clientWidth ?? 0;
    const labelWidth = label.offsetWidth;
    const centered = left + width / 2 - labelWidth / 2;
    label.style.left = `${Math.max(
      laneLeft,
      Math.min(centered, gridWidth - labelWidth - LABEL_EDGE_PX),
    )}px`;
  });

  return (
    <div aria-hidden="true" className="pointer-events-none">
      <div
        style={{ ...look.style, top, height, left, width }}
        className={`absolute z-[8] flex flex-col overflow-hidden rounded-lg border border-l-4 px-1.5 py-1 shadow-xl ring-2 ring-blue-500/40 transition-[top,height,left] duration-100 ease-out motion-reduce:transition-none ${look.className}`}
      >
        {look.isHatched && <span className={HATCH_CLASS} />}
        <span className="relative flex min-w-0 items-start gap-1">
          <span className="mt-px">
            <ProviderIcon provider={provider} />
          </span>
          <span className={`min-w-0 truncate ${look.titleClassName}`}>
            {summary || t("noTitle")}
          </span>
        </span>
        {/* Wraps at the dash, like the cells, rather than being cut off. */}
        <span className={`relative mt-0.5 ${look.timeClassName}`}>{noBreak(range)}</span>
        {isCopy && (
          <span className="absolute right-1 top-1 rounded-full bg-blue-500 px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide text-white dark:bg-blue-400 dark:text-slate-900">
            + {t("copyBadge")}
          </span>
        )}
      </div>
      <div
        ref={labelRef}
        style={{ top: isLabelAbove ? top - 6 : top + height + 6 }}
        className={`absolute z-[9] w-max transition-[top,left] duration-100 ease-out motion-reduce:transition-none ${
          isLabelAbove ? "-translate-y-full" : ""
        }`}
      >
        <LabelPill range={range} duration={duration} surface={surface} />
      </div>
    </div>
  );
};

// Subscribes to the move on its own, so a pointer move re-renders only this.
// `project` turns the preview (minutes) into where to draw it and its text.
export const MoveLayer = ({ store, project, now }) => {
  const preview = useSyncExternalStore(store.subscribe, store.get);
  if (!preview) return null;

  const shape = project(preview);
  return (
    <>
      <MoveGhost shape={shape} now={now} />
      <span role="status" className="sr-only">
        {shape.range}
      </span>
    </>
  );
};

// After a drop: "Event updated · 10:30 – 11:00 AM" with an undo, or why it
// couldn't be saved (the event is already back in place by then).
const RescheduleToast = ({ toast, text, onUndo, onDone }) => {
  const { t } = useTranslation();
  const isError = toast.kind === "error";

  useEffect(() => {
    const timer = setTimeout(onDone, TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, onDone]);

  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-4 z-50 flex justify-center">
      <motion.div
        role="status"
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-gray-900/90 py-2 pl-3 pr-4 text-[13px] font-medium text-white shadow-lg backdrop-blur dark:bg-slate-100/95 dark:text-slate-900"
      >
        {isError ? (
          <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
        ) : (
          <CheckedRoundedIcon width={16} height={16} className="shrink-0 text-green-400 dark:text-green-600" />
        )}
        <span className="truncate">{text}</span>
        {!isError && (
          <button
            type="button"
            onClick={onUndo}
            className="ml-1 shrink-0 font-semibold underline underline-offset-2 hover:opacity-80"
          >
            {t("undoLabel")}
          </button>
        )}
      </motion.div>
    </div>
  );
};

export const RescheduleToastHost = ({ toast, formatRange, onUndo, onDone }) => {
  const { t } = useTranslation();

  const getText = () => {
    if (toast.kind === "error") return toast.error.message || t(toast.error.key);
    const template = toast.kind === "copied" ? t("eventDuplicated") : t("eventUpdated");
    return fill(template, { date: formatRange(toast.event) });
  };

  return createPortal(
    <AnimatePresence>
      {toast && (
        <RescheduleToast
          key={toast.id}
          toast={toast}
          text={getText()}
          onUndo={() => {
            onUndo();
            onDone();
          }}
          onDone={onDone}
        />
      )}
    </AnimatePresence>,
    document.querySelector(".app"),
  );
};
