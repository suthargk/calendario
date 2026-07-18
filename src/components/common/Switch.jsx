import React, { useContext } from 'react';

import { AccentColorContext } from '../../App';
import {
  bgColor,
  borderColor,
  outlineColor,
} from '../../color';

const Switch = ({ id, checked, onChange, disabled }) => {
  const { accentColor } = useContext(AccentColorContext);
  return (
    <label
      htmlFor={id}
      className={`${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
    >
      {/* sr-only (not hidden/display:none) keeps this reachable via Tab —
          a display:none input can never receive focus, which was silently
          dropping this control from the keyboard nav order entirely. peer
          lets the visible track below pick up a focus-visible ring. */}
      <input
        id={id}
        onChange={onChange}
        className="peer sr-only"
        type="checkbox"
        name={id}
        checked={checked}
        disabled={disabled}
      />
      <div
        className={`flex items-center relative duration-300 w-[34px] border rounded-full peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} ${
          checked
            ? `${bgColor[accentColor].dark}  ${borderColor[accentColor].dark} ${bgColor[accentColor].darkMode.dark}  ${borderColor[accentColor].darkMode.dark}  `
            : "bg-gray-200 border-gray-200 dark:bg-slate-600 dark:border-slate-700"
        }`}
      >
        <div
          className={`rounded-full h-4 w-4 bg-white shadow-md duration-300 transform ${
            checked ? "translate-x-full " : "translate-x-0"
          }`}
        ></div>
      </div>
    </label>
  );
};

export default Switch;
