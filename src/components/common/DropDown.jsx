import React, { useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { AccentColorContext } from '../../App';
import DownChevronIcon from '../../assets/icons/DownChevronIcon';
import { outlineColor } from '../../color';

const DropDown = ({ options, storageKey, onChange }) => {
  const { accentColor } = useContext(AccentColorContext);
  const [isDropDownOpen, setIsDropDownOpen] = useState(false);
  const [menuPlacement, setMenuPlacement] = useState("down"); // "down" | "up"
  const [selectedValue, setSelectedValue] = useState(() =>
    storageKey ? localStorage.getItem(storageKey) : null,
  );

  const selectedOption = useMemo(() => {
    return (
      options.find((option) => option.value === selectedValue) ||
      options.find((option) => option.default === true) ||
      options[0]
    );
  }, [options, selectedValue]);

  const rootRef = useRef(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  const maxMenuHeightPx = 180;
  const estimatedMenuHeightPx = useMemo(() => {
    // Used only before we can measure the real menu height.
    const rowHeight = 30; // close to Tailwind text-sm + padding
    return Math.min(maxMenuHeightPx, options.length * rowHeight);
  }, [options.length]);

  const handleSelect = (option) => {
    setSelectedValue(option.value);
    setIsDropDownOpen(false);

    if (storageKey) {
      localStorage.setItem(storageKey, option.value);
    }

    onChange?.(option);
    // The clicked/activated option button is about to unmount with the
    // menu; without this, focus falls back to <body> instead of somewhere
    // useful.
    triggerRef.current?.focus();
  };

  const closeMenu = () => {
    setIsDropDownOpen(false);
    triggerRef.current?.focus();
  };

  useLayoutEffect(() => {
    if (!isDropDownOpen) return;

    const updatePlacement = () => {
      const rootEl = rootRef.current;
      if (!rootEl) return;

      const rootRect = rootEl.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rootRect.bottom;
      const spaceAbove = rootRect.top;

      const measuredMenuHeight = menuRef.current
        ? Math.min(maxMenuHeightPx, menuRef.current.scrollHeight)
        : estimatedMenuHeightPx;

      // Prefer opening down unless it would clip and there's more room above.
      const shouldOpenUp =
        spaceBelow < measuredMenuHeight + 8 && spaceAbove > spaceBelow;

      setMenuPlacement(shouldOpenUp ? "up" : "down");
    };

    updatePlacement();
    window.addEventListener("resize", updatePlacement);
    return () => window.removeEventListener("resize", updatePlacement);
  }, [estimatedMenuHeightPx, isDropDownOpen]);

  return (
    <div className="relative" ref={rootRef}>
      {isDropDownOpen &&
        createPortal(
          <div
            onClick={() => setIsDropDownOpen(false)}
            className="absolute top-0 left-0 bottom-0 right-0"
          ></div>,
          document.querySelector(".app")
        )}
      {/* type="button" (was a plain div): a div with only onClick is
          unreachable via Tab and doesn't respond to Enter/Space, silently
          dropping this control from keyboard nav entirely. */}
      <button
        type="button"
        ref={triggerRef}
        className={`text-gray-600 dark:text-slate-100 flex items-center cursor-pointer justify-between gap-2 border border-slate-300 dark:border-slate-700 p-1 pl-2 text-sm w-full rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        onClick={() => setIsDropDownOpen(!isDropDownOpen)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && isDropDownOpen) {
            e.stopPropagation();
            setIsDropDownOpen(false);
          }
        }}
      >
        <span className="truncate">{selectedOption?.title}</span>
        <DownChevronIcon width={18} height={18} />
      </button>
      {isDropDownOpen && (
        <div
          ref={menuRef}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              closeMenu();
            }
          }}
          className={[
            "z-10 absolute shadow-md left-0 border border-gray-200 dark:border-slate-700 rounded-md w-full bg-white dark:bg-slate-800 max-h-[180px] overflow-auto",
            menuPlacement === "up" ? "bottom-full mb-1" : "top-full mt-1",
          ].join(" ")}
        >
          {options.map((option) => {
            return (
              <button
                type="button"
                key={option.value || option.title}
                onClick={() => handleSelect(option)}
                className={`block w-full text-left hover:bg-blue-200 dark:hover:bg-slate-700 p-1 pl-2 text-sm cursor-pointer text-gray-700 dark:text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
              >
                {option.title}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DropDown;
