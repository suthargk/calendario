import React, { useContext } from "react";

import { AccentColorContext } from "../../App";
import { subtleBgColor, textColor } from "../../color";
import { useTranslation } from "../../i18n";

// Floating suggestion list for whichever field:value token the caret is
// currently inside (see findTokenAtCaret/index.jsx) — e.g. typing "time:"
// shows Morning/Afternoon/Evening/All-day. Deliberately anchored under the
// whole input rather than at the caret's exact pixel offset: the input has
// no native way to read a caret's on-screen x-position without a hidden
// measuring element, and a fixed anchor point is simpler and still
// unambiguous since only one token can be "active" at a time.
const FieldValueAutocomplete = ({ suggestions, activeIndex, onHover, onSelect, focusRingClass }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div
      id="search-field-autocomplete-listbox"
      role="listbox"
      className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden py-1 max-h-48 overflow-y-auto"
    >
      {suggestions.map((option, index) => (
        <button
          key={option.id}
          id={`search-field-autocomplete-option-${option.id}`}
          type="button"
          role="option"
          aria-selected={index === activeIndex}
          // Keeps focus (and the native caret) in the search input rather
          // than moving it to this button — a plain click would otherwise
          // blur the input first, which unmounts this dropdown (see its
          // isAutocompleteOpen condition in index.jsx) before the click's
          // own onClick handler ever gets to run.
          onMouseDown={(e) => e.preventDefault()}
          onMouseEnter={() => onHover(index)}
          onClick={() => onSelect(option)}
          className={`w-full flex items-center px-3 py-1.5 text-xs text-left ${focusRingClass} ${
            index === activeIndex
              ? `${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} font-medium`
              : "text-gray-600 dark:text-slate-300"
          }`}
        >
          {t(option.labelKey)}
        </button>
      ))}
    </div>
  );
};

export default FieldValueAutocomplete;
