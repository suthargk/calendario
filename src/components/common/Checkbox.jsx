import { useContext } from "react";

import { AccentColorContext } from "../../App";
import CheckedIcon from "../../assets/icons/CheckedIcon";
import { outlineColor } from "../../color";
import useAccentClasses from "./useAccentClasses";

// The app's checkbox, drawn instead of the browser's own. A real (invisible)
// input sits over the box, so clicks, Space, Tab and a wrapping <label> all
// behave like a native checkbox. `onChange` gets the new checked state.
const Checkbox = ({ checked, onChange, disabled, label, className = "" }) => {
  const accent = useAccentClasses();
  const { accentColor } = useContext(AccentColorContext);
  return (
    <span className={`relative inline-flex h-4 w-4 shrink-0 ${className}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-default"
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none flex h-4 w-4 items-center justify-center rounded-[5px] border-[1.5px] transition-colors peer-disabled:opacity-30 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} ${
          checked
            ? `border-transparent ${accent.solid}`
            : "border-gray-300 bg-white dark:border-slate-500 dark:bg-slate-800"
        }`}
      >
        {checked && <CheckedIcon width={13} height={13} />}
      </span>
    </span>
  );
};

export default Checkbox;
