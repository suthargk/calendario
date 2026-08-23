import { useState } from "react";

import { subtleBgColor, textColor } from "../../color";
import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import FieldValueAutocomplete from "./FieldValueAutocomplete";

// The bordered/rounded/focus-ring bar itself — hosts confirmed-chip pills
// before the trailing <input>, wrapping onto further lines once a row
// fills up. Also renders the colored syntax-highlight overlay that mirrors
// the input's own text (the real text is made transparent whenever there's
// an overlay to show instead — see highlightSegments) and the field-value
// autocomplete dropdown.
const SearchChipInputRow = ({
  isQueryTooLongForIcon,
  isFilterPanelOpen,
  focusRingClass,
  accentColor,
  confirmedChips,
  handleRemoveQueryChip,
  leftoverText,
  commitLeftoverText,
  highlightSegments,
  inputRef,
  handleChipRowKeyDown,
  handleInputKeyDown,
  setCaretIndex,
  setIsInputFocused,
  isAutocompleteOpen,
  autocompleteSuggestions,
  autocompleteActiveIndex,
  setAutocompleteActiveIndex,
  applyAutocompleteSuggestion,
  t,
}) => {
  // Mirrors the input's own internal horizontal scroll position onto the
  // highlight overlay — a native text input scrolls its overflowing text
  // itself (there's no way to hook into that except this event), and
  // without tracking it the colored overlay would drift out of alignment
  // with the real (invisible) text underneath once the query outgrows the
  // input's width.
  const [inputScrollLeft, setInputScrollLeft] = useState(0);

  return (
  <div
    onKeyDown={handleChipRowKeyDown}
    onClick={(e) => {
      // A click on empty space in the bar (not on a chip's own button)
      // should behave like clicking a plain input anywhere inside itself —
      // focus the trailing text field.
      if (e.target === e.currentTarget) inputRef.current?.focus();
    }}
    style={{ borderWidth: 1 }}
    className={`flex flex-wrap items-center gap-0.5 ${isQueryTooLongForIcon ? "pl-2" : "pl-9"} pr-20 py-1.5 border-gray-200 dark:border-slate-700 ${isFilterPanelOpen ? "rounded-t-xl" : "rounded-xl"} w-full dark:bg-slate-800 transition-shadow duration-150 ${focusRingClass}`}
  >
    {confirmedChips.map((chip, index) => (
      <button
        key={`${chip.raw}-${index}`}
        type="button"
        onClick={() => handleRemoveQueryChip(chip)}
        className={`flex items-center gap-1 max-w-full shrink-0 text-[11px] leading-none font-medium pl-2 pr-1.5 py-1 rounded-full ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${focusRingClass}`}
      >
        <span className="min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">
          <span className="text-gray-500 dark:text-slate-400 mr-0.5">
            {chip.field}:
          </span>
          <span
            className={`font-semibold ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
          >
            {chip.value}
          </span>
        </span>
        <CloseSolidIcon className="w-2.5 h-2.5 shrink-0 opacity-70 text-gray-500 dark:text-slate-400" />
      </button>
    ))}
    {/* The live-editable remainder — plain search words, an in-progress
        "field:" token not yet valid enough to confirm, or a completed-but-
        unrecognized one (flagged separately by the did-you-mean banner).
        min-w so it always claims enough room to keep typing in, wrapping
        to its own line once a row of chips leaves less than that free. */}
    <div className="relative flex-1 min-w-[80px]">
      <input
        id="search-events-input"
        ref={inputRef}
        type="text"
        value={leftoverText}
        onChange={(e) => {
          commitLeftoverText(e.target.value);
          setInputScrollLeft(e.target.scrollLeft);
        }}
        onScroll={(e) => setInputScrollLeft(e.currentTarget.scrollLeft)}
        // Fires on every caret move, keyboard or mouse — the single signal
        // findTokenAtCaret needs to know which token (if any) the
        // autocomplete dropdown should be driven by.
        onSelect={(e) => setCaretIndex(e.target.selectionStart)}
        onFocus={() => setIsInputFocused(true)}
        onBlur={() => setIsInputFocused(false)}
        onKeyDown={handleInputKeyDown}
        role="combobox"
        aria-expanded={isAutocompleteOpen}
        aria-autocomplete="list"
        aria-controls="search-field-autocomplete-listbox"
        aria-activedescendant={
          isAutocompleteOpen
            ? `search-field-autocomplete-option-${autocompleteSuggestions[autocompleteActiveIndex]?.id}`
            : undefined
        }
        spellCheck={false}
        autoComplete="off"
        style={{
          // The real text is made invisible whenever there's a colored
          // overlay to show instead — the caret itself stays visible via
          // the caret-* classes below, set explicitly rather than left to
          // "currentColor", which would otherwise resolve against this
          // same (transparent) color and disappear along with the text.
          color: highlightSegments ? "transparent" : undefined,
        }}
        className="block w-full min-w-0 p-0 border-0 bg-transparent text-sm text-gray-600 caret-gray-600 dark:caret-slate-200 placeholder:text-gray-400 dark:placeholder:text-slate-400 dark:text-slate-200 placeholder:font-light placeholder:text-sm focus:outline-none focus:ring-0"
        placeholder={
          confirmedChips.length === 0 ? t("searchEventsPlaceholder") : ""
        }
      />
      {/* Colored mirror of the input's own text, layered on top of it —
          the input's real text is transparent so only this shows.
          pointer-events-none lets clicks/drags fall straight through to
          the real input underneath. Must match the input's font exactly
          (this is a sibling of the input, not a descendant, so it doesn't
          pick that up via inheritance) or the two visibly drift apart;
          inputScrollLeft keeps it aligned once the leftover text outgrows
          the input's width and starts scrolling internally. */}
      {highlightSegments && (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center pointer-events-none text-sm"
        >
          {/* overflow-hidden lives on this inner wrapper rather than the
              one above: overflow clips to a box's own edges, and this
              wrapper's edges are exactly the visible input area, so a
              translated span clips right there instead of bleeding into
              neighboring chips. */}
          <div className="w-full h-full overflow-hidden">
            {/* inline-block, not the default inline: CSS transform has no
                visual effect on non-replaced inline elements. */}
            <span
              className="whitespace-pre inline-block"
              style={{ transform: `translateX(-${inputScrollLeft}px)` }}
            >
              {highlightSegments.map((segment, index) => {
                if (segment.type === "field") {
                  return (
                    <span
                      key={index}
                      className="text-gray-500 dark:text-slate-400"
                    >
                      {segment.text}
                    </span>
                  );
                }
                if (segment.type === "value") {
                  // Color only, deliberately no font-weight change: this
                  // overlay sits on top of the real (invisible, regular-
                  // weight) input text, and the browser still positions
                  // the native caret against that real text's character
                  // widths — a bolder value here would render wider than
                  // the regular-weight text underneath it, making the
                  // visible caret drift out of alignment with the colored
                  // glyphs above it.
                  return (
                    <span
                      key={index}
                      className={`${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
                    >
                      {segment.text}
                    </span>
                  );
                }
                return (
                  <span key={index} className="text-gray-600 dark:text-slate-200">
                    {segment.text}
                  </span>
                );
              })}
            </span>
          </div>
        </div>
      )}
      {isAutocompleteOpen && (
        <FieldValueAutocomplete
          suggestions={autocompleteSuggestions}
          activeIndex={autocompleteActiveIndex}
          onHover={setAutocompleteActiveIndex}
          onSelect={applyAutocompleteSuggestion}
          focusRingClass={focusRingClass}
        />
      )}
    </div>
  </div>
  );
};

export default SearchChipInputRow;
