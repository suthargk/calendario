import { useContext, useId } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../../App";
import {
  ACCENT_SELECTED,
  ACCENT_SELECTED_HELPER,
  ACCENT_SOLID,
  accentClass,
} from "../../common/accentStyles";

// The filter sheet's shared controls. Neutral colors come from the design
// mockup (dark) with light counterparts; only a picked option and the
// switch take the user's accent (see accentStyles.js).

// A titled group: "Time of day" on the left, a hint like "Pick any" on the
// right.
export const SheetSection = ({ title, hint, children }) => (
  <section className="space-y-2">
    <div className="flex items-baseline justify-between gap-2">
      <h4 className="text-xs font-semibold text-gray-900 dark:text-slate-50">
        {title}
      </h4>
      {hint && (
        <span className="shrink-0 text-[11px] text-gray-400 dark:text-slate-400">
          {hint}
        </span>
      )}
    </div>
    {children}
  </section>
);

// A small bordered option ("Next week", "Zoom"). `dashed` marks one that
// opens something rather than picking a value ("Custom range…").
export const OptionPill = ({ label, isActive, onClick, dashed, focusRingClass }) => {
  const { accentColor } = useContext(AccentColorContext);
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${dashed && !isActive ? "border-dashed" : ""} ${focusRingClass} ${
        isActive
          ? `${accentClass(ACCENT_SELECTED, accentColor)} text-gray-900 dark:text-white`
          : "border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/5"
      }`}
    >
      {label}
    </button>
  );
};

// A two-line option tile ("Morning / 6AM–12PM"), laid out in a grid row.
export const OptionTile = ({ label, helper, isActive, onClick, focusRingClass }) => {
  const { accentColor } = useContext(AccentColorContext);
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={`min-w-0 px-1 py-1.5 rounded-xl border text-center transition-colors ${focusRingClass} ${
        isActive
          ? accentClass(ACCENT_SELECTED, accentColor)
          : "border-gray-200 bg-white hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
      }`}
    >
      <span
        className={`block truncate text-[11px] font-semibold ${isActive ? "text-gray-900 dark:text-white" : "text-gray-700 dark:text-slate-200"}`}
      >
        {label}
      </span>
      {helper && (
        <span
          className={`block text-[10px] leading-tight mt-0.5 break-words ${isActive ? accentClass(ACCENT_SELECTED_HELPER, accentColor) : "text-gray-400 dark:text-slate-400"}`}
        >
          {helper}
        </span>
      )}
    </button>
  );
};

// A one-of-N switcher ("Any | Today | Tomorrow | Week"). The highlight is
// one pill that slides to the picked option (shared layoutId, unique per
// switcher); when the pick is something outside the strip (a pill below it,
// like "Next week") no option is lit.
export const Segmented = ({ options, activeId, onSelect, focusRingClass }) => {
  const pillId = useId();

  return (
    <div
      role="radiogroup"
      className="grid p-0.5 rounded-xl border border-gray-200 bg-gray-100 dark:border-slate-700 dark:bg-slate-700"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(({ id, label }) => {
        const isActive = id === activeId;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onSelect(id)}
            className={`relative h-7 min-w-0 px-1 rounded-[10px] text-[11px] font-medium transition-colors ${focusRingClass} ${
              isActive
                ? "text-gray-900 dark:text-white"
                : "text-gray-500 hover:text-gray-800 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={pillId}
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
                className="absolute inset-0 rounded-[10px] bg-white shadow-sm dark:bg-slate-900"
              />
            )}
            <span className="relative block truncate">{label}</span>
          </button>
        );
      })}
    </div>
  );
};

// A card with a title, a helper line and an on/off switch.
export const ToggleRow = ({ title, helper, isOn, onToggle, focusRingClass }) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={onToggle}
      className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl border text-left border-gray-200 bg-white hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 ${focusRingClass}`}
    >
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-semibold text-gray-900 dark:text-slate-50">
          {title}
        </span>
        {helper && (
          <span className="block text-[10px] text-gray-500 dark:text-slate-400">{helper}</span>
        )}
      </span>
      <SwitchKnob isOn={isOn} />
    </button>
  );
};

// The on/off switch graphic itself (the clickable element is its row).
export const SwitchKnob = ({ isOn }) => {
  const { accentColor } = useContext(AccentColorContext);
  return (
    <span
      className={`shrink-0 relative w-9 h-5 rounded-full transition-colors ${isOn ? accentClass(ACCENT_SOLID, accentColor) : "bg-gray-200 dark:bg-slate-600"}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${isOn ? "translate-x-4" : ""}`}
      />
    </span>
  );
};

// A wrapping row of pills for one single-value filter: picking another
// replaces it, and the active one turns off on a second click.
export const PillRow = ({ options, chip, onPick, focusRingClass, t }) => (
  <div className="flex flex-wrap gap-1.5">
    {options.map(({ id, labelKey }) => (
      <OptionPill
        key={id}
        label={t(labelKey)}
        isActive={chip?.value === id}
        onClick={() => onPick(id)}
        focusRingClass={focusRingClass}
      />
    ))}
  </div>
);
