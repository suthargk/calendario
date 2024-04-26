import React, { useState } from "react";
import { createPortal } from "react-dom";

import DownChevronIcon from "../../assets/icons/DownChevronIcon";
import CheckedIcon from "../../assets/icons/CheckedIcon";

const DropDown = ({ options, setOptions, defaultValue }) => {
  const [isDropDownOpen, setIsDropDownOpen] = useState(false);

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
        className="text-gray-500 dark:text-slate-300 flex items-center cursor-pointer justify-between border border-gray-300 dark:border-slate-700 p-1 pl-2 text-sm w-1/2 rounded-md"
        onClick={() => setIsDropDownOpen(!isDropDownOpen)}
      >
        <span>{defaultValue.title}</span>
        <DownChevronIcon width={18} height={18} />
      </div>
      {isDropDownOpen && (
        <div className="z-10 absolute shadow-md top-0 left-0 border border-gray-200 rounded-md w-1/2 bg-white max-h-[120px] overflow-auto dark:bg-slate-800 dark:border-slate-700">
          {options.map((option) => {
            return (
              <div
                onClick={() => {
                  const filteredOption = options.map((filterOption) =>
                    filterOption.id === option.id
                      ? { ...filterOption, default: true }
                      : { ...filterOption, default: false }
                  );
                  setOptions(filteredOption);
                  setIsDropDownOpen(false);
                }}
                className={`hover:bg-gray-100 dark:hover:bg-slate-700 p-1 text-sm cursor-pointer flex items-center gap-1 ${
                  option.default ? "bg-gray-100 dark:bg-slate-700" : ""
                }`}
              >
                <div className="h-4 w-4">
                  {option.default ? (
                    <CheckedIcon className="h-[18px] w-[18px]" />
                  ) : null}
                </div>
                <div key={option.title}>{option.title}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DropDown;
