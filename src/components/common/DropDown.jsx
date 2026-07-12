import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import DownChevronIcon from '../../assets/icons/DownChevronIcon';

const DropDown = ({ options, storageKey, onChange }) => {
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
      <div
        className="text-gray-600 dark:text-slate-100 flex items-center cursor-pointer justify-between gap-2 border border-slate-300 dark:border-slate-700 p-1 pl-2 text-sm w-full rounded-md"
        onClick={() => setIsDropDownOpen(!isDropDownOpen)}
      >
        <span className="truncate">{selectedOption?.title}</span>
        <DownChevronIcon width={18} height={18} />
      </div>
      {isDropDownOpen && (
        <div
          ref={menuRef}
          className={[
            "z-10 absolute shadow-md left-0 border border-gray-200 dark:border-slate-700 rounded-md w-full bg-white dark:bg-slate-800 max-h-[180px] overflow-auto",
            menuPlacement === "up" ? "bottom-full mb-1" : "top-full mt-1",
          ].join(" ")}
        >
          {options.map((option) => {
            return (
              <div
                key={option.value || option.title}
                onClick={() => handleSelect(option)}
                className="hover:bg-blue-200 dark:hover:bg-slate-700 p-1 pl-2 text-sm cursor-pointer text-gray-700 dark:text-slate-100"
              >
                {option.title}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DropDown;
