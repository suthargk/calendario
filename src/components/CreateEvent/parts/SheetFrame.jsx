import { useEffect, useRef } from "react";

import { motion, useDragControls } from "framer-motion";

// The bottom-sheet frame shared by the create/edit sheet (events and tasks)
// and the task detail sheet: the main panel's look and motion, and the
// sheets stacked over it (Repeat, then Custom over that, …).

export const DISMISS_DRAG_PX = 110;

export const PANEL_CLASS =
  "absolute inset-x-[13px] bottom-[13px] top-5 z-30 flex flex-col rounded-[22px] bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.25)] dark:bg-slate-900 dark:shadow-[0_-8px_40px_rgba(0,0,0,0.6)] dark:ring-1 dark:ring-white/10";
export const PANEL_ENTER = { y: "100%" };
export const PANEL_TRANSITION = { type: "spring", damping: 34, stiffness: 380 };

// The Event/Task strip swaps one side of the sheet for the other under a
// panel that's already up. The new side's header, strip and footer hold
// still (the strip's pill slides across on its shared layoutId) and only
// the fields below the strip fade in. True for that first paint only, so a
// view mounted later (back from a picker) fades in as usual.
export const useSwitchEntry = (isSwitch) => {
  const ref = useRef(isSwitch);
  useEffect(() => {
    ref.current = false;
  }, []);
  return ref;
};

export const SwitchFields = ({ switchEntryRef, className, children }) => (
  <motion.div
    initial={switchEntryRef?.current ? { opacity: 0, y: 8 } : false}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.22, ease: "easeOut" }}
    className={className}
  >
    {children}
  </motion.div>
);

// One sheet of the overlay stack (Repeat, then Custom over it): a dimming
// backdrop and the sheet itself. Sheets under the top one stay mounted, so
// they show through behind it instead of the form vanishing back to the
// page below, but nothing in them takes focus or clicks.
export const OverlaySheet = ({ level, isTop, label, onDismiss, isCompact = false, children }) => {
  const dragControls = useDragControls();

  return (
    <>
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onDismiss}
        style={{ zIndex: 31 + level * 2 }}
        className="absolute inset-0 bg-black/30"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 34, stiffness: 380 }}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.5 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > DISMISS_DRAG_PX) onDismiss();
        }}
        style={{ zIndex: 32 + level * 2 }}
        className={`absolute inset-x-[13px] bottom-[13px] flex flex-col rounded-[22px] ${
          isCompact ? "max-h-[calc(100%-20px)]" : "top-5"
        } bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.25)] dark:bg-slate-900 dark:shadow-[0_-8px_40px_rgba(0,0,0,0.6)] dark:ring-1 dark:ring-white/10`}
      >
        <div
          onPointerDown={(e) => dragControls.start(e)}
          className="flex h-5 shrink-0 cursor-grab touch-none items-center justify-center"
        >
          <span className="h-1 w-9 rounded-full bg-gray-300 dark:bg-slate-600" />
        </div>
        <div
          inert={isTop ? undefined : ""}
          className="flex min-h-0 flex-1 flex-col"
        >
          {children}
        </div>
      </motion.div>
    </>
  );
};
