import { useRef, useState } from "react";

import { animate, AnimatePresence, motion } from "framer-motion";

import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import useAccentClasses from "../../common/useAccentClasses";

const TRANSITION = { duration: 0.25, ease: "easeInOut" };

const getScrollParent = (node) => {
  for (let el = node?.parentElement; el; el = el.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
};

// A titled card that folds its content away: icon, title and a line beneath
// on the left, a chevron on the right. Folded, the line beneath can sum up
// what's inside (`foldedSubtitle` — the reminder set, the guests, ...).
//
// `spacerRef` points at an element at the end of the scrolling body. Folding
// shrinks that body, and the browser answers by snapping the scroll position
// up to the new, shorter end — which throws the card down the screen in a
// single frame. So the body's height is held up by the spacer, growing as the
// card shrinks, while the scroll position glides to where it will end up; the
// spacer is gone by the time it matters.
const CollapsibleCard = ({
  icon,
  badge = false,
  title,
  subtitle,
  foldedSubtitle,
  defaultOpen = false,
  spacerRef,
  children,
}) => {
  const accent = useAccentClasses();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const buttonRef = useRef(null);
  const contentRef = useRef(null);

  const toggle = () => {
    if (!isOpen) {
      setIsOpen(true);
      return;
    }

    const body = getScrollParent(buttonRef.current);
    const content = contentRef.current;
    const spacer = spacerRef?.current;
    setIsOpen(false);
    if (!body || !content || !spacer) return;

    const removed = content.offsetHeight;
    const from = body.scrollTop;
    const to = Math.min(
      from,
      Math.max(0, body.scrollHeight - removed - body.clientHeight),
    );
    animate(0, 1, {
      ...TRANSITION,
      onUpdate: (progress) => {
        spacer.style.height = `${removed * progress}px`;
        body.scrollTop = from + (to - from) * progress;
      },
      onComplete: () => {
        spacer.style.height = "0px";
      },
    });
  };

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        onClick={toggle}
        className={`flex w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${accent.focus}`}
      >
        <span
          aria-hidden="true"
          className={`flex h-9 shrink-0 items-center justify-center ${
            badge
              ? `w-9 rounded-lg ${accent.soft} ${accent.text}`
              : "w-6 text-gray-600 dark:text-slate-300"
          }`}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-gray-900 dark:text-slate-50">
            {title}
          </span>
          {/* At most two lines: a folded preview (the event's description,
              say) can be long, with links too wide to wrap anywhere else. */}
          <span className="line-clamp-2 text-[11px] text-gray-500 [overflow-wrap:anywhere] dark:text-slate-400">
            {isOpen ? subtitle : foldedSubtitle ?? subtitle}
          </span>
        </span>
        <DownChevronIcon
          width={16}
          height={16}
          className={`shrink-0 text-gray-500 transition-transform duration-200 dark:text-slate-400 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            ref={contentRef}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={TRANSITION}
            className="overflow-hidden"
          >
            <div className="space-y-2.5 border-t border-gray-200 px-3 pb-3 pt-2.5 dark:border-slate-700">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CollapsibleCard;
