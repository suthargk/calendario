import React, { useState } from "react";
import DropDown from "../../common/DropDown";

const Languages = () => {
  const [options, setOptions] = useState([
    { id: 1, title: "English", default: true },
    { id: 2, title: "Portuguese", default: false },
    { id: 3, title: "German", default: false },
    { id: 4, title: "Turkish", default: false },
    { id: 5, title: "Italian", default: false },
  ])

  return (
    <div className="space-y-3 pt-2">
      <div>
        <h2 className="text-sm dark:text-slate-50">Language</h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          Select the language of the calendar
        </p>
      </div>

      <div>
        <DropDown
          defaultValue={options.find((option) => Boolean(option.default))}
          options={options}
          setOptions={setOptions}
        />
      </div>
    </div>
  );
};

export default Languages;
