import React, { useState } from 'react';
import { createPortal } from 'react-dom';

import DownChevronIcon from '../../assets/icons/DownChevronIcon';

const DropDown = ({ options, storageKey, onChange }) => {
  const [isDropDownOpen, setIsDropDownOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState(() => {
    const storedValue = storageKey ? localStorage.getItem(storageKey) : null;

    return (
      options.find((option) => option.value === storedValue) ||
      options.find((option) => option.default === true) ||
      options[0]
    );
  });

  const handleSelect = (option) => {
    setSelectedValue(option);
    setIsDropDownOpen(false);

    if (storageKey) {
      localStorage.setItem(storageKey, option.value);
    }

    onChange?.(option);
  };

  return (
    <div className="relative">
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
        <span className="truncate">{selectedValue.title}</span>
        <DownChevronIcon width={18} height={18} />
      </div>
      {isDropDownOpen && (
        <div className="z-10 absolute shadow-md top-0 left-0 border border-gray-200 dark:border-slate-700 rounded-md w-full bg-white dark:bg-slate-900 max-h-[180px] overflow-auto">
          {options.map((option) => {
            return (
              <div
                key={option.value || option.title}
                onClick={() => handleSelect(option)}
                className="hover:bg-blue-200 dark:hover:bg-slate-800 p-1 pl-2 text-sm cursor-pointer text-gray-700 dark:text-slate-100"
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
