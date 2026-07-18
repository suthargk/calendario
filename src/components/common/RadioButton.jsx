import React, { useContext } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../App";
import {
  bgColor,
  borderColor,
  outlineColor,
  shadowRadientColor,
  subtleBgColor,
} from "../../color";

const RadioButton = ({
  value,
  label,
  description,
  id,
  groupName,
  onChange,
  className,
  variant = "card",
  isLoading = false,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  // :has(:focus-visible) (rather than peer-focus-visible) since the hidden
  // radio input sits between two visual siblings here (the dot indicator
  // before it, the label text after) — this covers the whole tile regardless
  // of where the input falls in the DOM order, while still only showing the
  // ring for keyboard focus, not a mouse click.
  const focusRingClass = `[&:has(:focus-visible)]:outline [&:has(:focus-visible)]:outline-2 [&:has(:focus-visible)]:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;
  const wrapperClassName =
    variant === "plain"
      ? `flex items-start gap-2.5 cursor-pointer text-left rounded-md ${focusRingClass}`
      : `relative flex items-start gap-2.5 cursor-pointer overflow-hidden rounded-xl border p-3 text-left transition-colors ${focusRingClass} ${
          value
            ? `${borderColor[accentColor].dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
            : "border-gray-200 hover:border-gray-300 dark:border-slate-700 dark:hover:border-slate-600"
        }`;

  return (
    <label
      htmlFor={id}
      className={`${wrapperClassName} ${className || ""}`}
    >
      {isLoading && value && (
        <motion.span
          aria-hidden="true"
          className={`absolute inset-y-0 left-0 ${bgColor[accentColor].light} opacity-20`}
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{ duration: 1.1, ease: "easeInOut", repeat: Infinity }}
        />
      )}
      <motion.div
        animate={value ? { scale: 1.15 } : { scale: 1 }}
        transition={{
          type: "spring",
          velocity: 5,
          mass: 0.5,
        }}
        className={`relative z-10 mt-0.5 w-3.5 h-3.5 shrink-0 rounded-full ${
          value
            ? `border-[4.5px] ${borderColor[accentColor].dark}  bg-white ${shadowRadientColor[accentColor]}`
            : "bg-white border border-gray-300 dark:bg-slate-800 dark:border-slate-600"
        }`}
      />
      {/* sr-only (not hidden/display:none) keeps this reachable via Tab —
          a display:none input can never receive focus, which was silently
          dropping this control from the keyboard nav order entirely. */}
      <input
        className="sr-only"
        id={id}
        type="radio"
        checked={value}
        name={groupName || id}
        onChange={onChange}
      />
      <span className="relative z-10 flex flex-col text-gray-500">
        <span className="text-xs font-medium text-gray-900 dark:text-slate-50">
          {label}
        </span>
        {description && (
          <span className="text-[10px] text-gray-500 dark:text-slate-400">
            {description}
          </span>
        )}
      </span>
    </label>
  );
};

export default RadioButton;
