import { useEffect, useId, useState } from "react";

import MapIcon from "../../../assets/icons/MapIcon";
import MapPinIcon from "../../../assets/icons/MapPinIcon";
import SpinnerIcon from "../../../assets/icons/SpinnerIcon";
import { useCreateEvent } from "../CreateEventContext";
import useLocationSuggestions from "../useLocationSuggestions";
import { RowIcon } from "./ui";
import useAccentClasses from "../../common/useAccentClasses";

const ICON = { width: 15, height: 15 };
const BOX =
  "rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800";

// The location row: a text box with Google Places suggestions under it (the
// way Google Calendar's own location field behaves) and an "open in Maps"
// button. Suggestions only need typing, never a pick — whatever is in the box
// is saved as the location either way.
const LocationField = () => {
  const accent = useAccentClasses();
  const { form, setField, t, language } = useCreateEvent();
  const listId = useId();
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  // The address a pick just put in the box. The list stays shut while the box
  // still holds it, instead of searching for the very thing that was chosen.
  const [pickedText, setPickedText] = useState(null);
  const [isDismissed, setIsDismissed] = useState(false);

  const { suggestions, isSearching } = useLocationSuggestions({
    query: form.location,
    language,
    enabled: isFocused && form.location !== pickedText,
  });
  const isOpen = suggestions.length > 0 && !isDismissed;
  const location = form.location.trim();
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;

  // Escape closes just the list. The sheet's own Escape handler listens on
  // the window in the capture phase, ahead of anything on the input, and
  // stands down while an element marked data-anchored-popover is shown —
  // the list carries that marker below.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setIsDismissed(true);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isOpen]);

  const pick = (suggestion) => {
    setField({ location: suggestion.text });
    setPickedText(suggestion.text);
    setActiveIndex(-1);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!suggestions.length) return;
      e.preventDefault();
      setIsDismissed(false);
      const step = e.key === "ArrowDown" ? 1 : -1;
      // Wraps through "nothing highlighted" (-1), so the typed text stays
      // reachable from the keyboard.
      const slots = suggestions.length + 1;
      setActiveIndex((index) => ((index + 1 + step + slots) % slots) - 1);
    } else if (e.key === "Enter" && isOpen && activeIndex >= 0) {
      // Picking, not submitting the sheet.
      e.preventDefault();
      pick(suggestions[activeIndex]);
    }
  };

  return (
    <div className="relative">
      <div className={`${BOX} flex items-center`}>
        <label className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2.5 px-3">
          <RowIcon>
            <MapPinIcon {...ICON} />
          </RowIcon>
          <input
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={isOpen && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off"
            value={form.location}
            onChange={(e) => {
              setField({ location: e.target.value });
              setActiveIndex(-1);
              setIsDismissed(false);
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={onKeyDown}
            placeholder={t("addLocation")}
            aria-label={t("addLocation")}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
          />
          {isSearching && (
            <SpinnerIcon width={13} height={13} className="shrink-0 text-gray-400 dark:text-slate-500" />
          )}
        </label>
        <a
          href={location ? mapsUrl : undefined}
          target="_blank"
          rel="noreferrer"
          aria-label={t("openInMaps")}
          aria-disabled={!location}
          className={`flex h-9 w-10 shrink-0 items-center justify-center border-l border-gray-200 text-gray-500 dark:border-slate-700 dark:text-slate-400 ${
            location ? `hover:${accent.text}` : "pointer-events-none opacity-40"
          }`}
        >
          <MapIcon {...ICON} />
        </a>
      </div>

      {isOpen && (
        <ul
          id={listId}
          role="listbox"
          data-anchored-popover
          aria-label={t("locationSuggestions")}
          className={`absolute inset-x-0 top-full z-30 mt-1 overflow-hidden shadow-lg ${BOX}`}
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.id || suggestion.text}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              // Pressing would blur the box first, closing the list before
              // the click lands on it.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(suggestion)}
              onMouseEnter={() => setActiveIndex(index)}
              className={`flex cursor-pointer items-center gap-2.5 border-t border-gray-100 px-3 py-1.5 first:border-t-0 dark:border-slate-700 ${
                index === activeIndex ? accent.tint : ""
              }`}
            >
              <span className="shrink-0 text-gray-400 dark:text-slate-500">
                <MapPinIcon {...ICON} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium text-gray-900 dark:text-slate-50">
                  {suggestion.mainText}
                </span>
                {suggestion.secondaryText && (
                  <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
                    {suggestion.secondaryText}
                  </span>
                )}
              </span>
            </li>
          ))}
          {/* Google's terms require crediting Places results shown away from
              a Google map. */}
          <li
            aria-hidden="true"
            className="border-t border-gray-100 px-3 py-1 text-right text-[10px] text-gray-400 dark:border-slate-700 dark:text-slate-500"
          >
            {t("poweredByGoogle")}
          </li>
        </ul>
      )}
    </div>
  );
};

export default LocationField;
