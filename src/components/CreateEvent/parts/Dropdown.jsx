import { useRef, useState } from "react";

import { AnimatePresence } from "framer-motion";

import AnchoredPopover from "./AnchoredPopover";
import useAccentClasses from "./useAccentClasses";

// A small custom dropdown: an anchored popover listing `options`, each
// highlighted when selected, opened from whatever trigger the caller renders
// (a function-as-children, given `{isOpen, toggle}` to wire up) — the same
// anchored-popover-of-buttons shape TimeField's time picker uses by hand,
// pulled out here since it's now needed in more than one field. Used instead
// of a native <select> wherever a field's own box styling (border, height,
// sitting flush against a sibling field) needs to carry over into the
// trigger, which a native select's platform-drawn control can't do.
const Dropdown = ({ value, options, label, onChange, className = "", children }) => {
  const accent = useAccentClasses();
  const anchorRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div ref={anchorRef} className={className}>
      {children({ isOpen, toggle: () => setIsOpen((open) => !open) })}
      <AnimatePresence>
        {isOpen && (
          <AnchoredPopover
            anchorRef={anchorRef}
            label={label}
            onClose={() => setIsOpen(false)}
            width={Math.max(anchorRef.current?.offsetWidth ?? 0, 140)}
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

export default Dropdown;
