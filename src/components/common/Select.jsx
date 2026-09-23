import { useRef, useState } from "react";

import { AnimatePresence } from "framer-motion";

import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import AnchoredPopover from "./AnchoredPopover";
import useAccentClasses from "./useAccentClasses";

const FIELD_CLASS =
  "flex h-8 w-full items-center justify-between gap-1 rounded-lg border border-gray-200 bg-white pl-2.5 pr-2 text-left text-[13px] text-gray-900 outline-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50";

// The app's one dropdown: an anchored popover listing `options` (each
// `{value, label}`), the selected one highlighted, opened from a trigger.
//
// By default the trigger is the standard field — a rounded box showing the
// selected label with a chevron — which is what the Settings dropdowns use.
// Pass a function as `children` to draw a different trigger instead (it is
// given `{isOpen, toggle}` to wire up); the create-event sheet does this to
// fit a trigger flush inside a sibling field. Either way it is a controlled
// component: the caller owns `value` and persists whatever `onChange` reports.
//
// Used instead of a native <select> because its own box styling (border,
// height, sitting flush against a sibling field) has to carry over into the
// trigger, which a platform-drawn control can't do, and so every dropdown in
// the app looks and animates the same.
const Select = ({
  value,
  options,
  label,
  onChange,
  className = "",
  // Minimum width of the list, for options wider than the trigger.
  menuMinWidth = 140,
  children,
}) => {
  const accent = useAccentClasses();
  const anchorRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

  const toggle = () => setIsOpen((open) => !open);
  const selected = options.find((option) => option.value === value) ?? options[0];

  return (
    <div ref={anchorRef} className={className}>
      {children ? (
        children({ isOpen, toggle })
      ) : (
        <button
          type="button"
          onClick={toggle}
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          className={`${FIELD_CLASS} ${accent.focus}`}
        >
          <span className="truncate">{selected?.label}</span>
          <DownChevronIcon
            width={14}
            height={14}
            className="shrink-0 text-gray-400 dark:text-slate-500"
          />
        </button>
      )}
      <AnimatePresence>
        {isOpen && (
          <AnchoredPopover
            anchorRef={anchorRef}
            label={label}
            onClose={() => setIsOpen(false)}
            width={Math.max(anchorRef.current?.offsetWidth ?? 0, menuMinWidth)}
          >
            <ul className="max-h-64 space-y-0.5 overflow-y-auto">
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <li key={option.value}>
                    <button
                      type="button"
                      aria-current={isSelected || undefined}
                      onClick={() => {
                        onChange(option.value);
                        setIsOpen(false);
                      }}
                      className={`w-full rounded-md px-2.5 py-1.5 text-left text-[13px] ${accent.focus} ${
                        isSelected
                          ? `${accent.tint} ${accent.text} font-semibold`
                          : "text-gray-900 hover:bg-gray-100 dark:text-slate-50 dark:hover:bg-slate-700"
                      }`}
                    >
                      {option.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </AnchoredPopover>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Select;
