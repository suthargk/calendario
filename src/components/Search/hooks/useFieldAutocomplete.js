import { useEffect, useMemo, useState } from "react";

import {
  findTokenAtCaret,
  getFieldValueSuggestions,
  hasFixedVocabulary,
} from "../searchUtils";

// Drives the field-value autocomplete dropdown (see FieldValueAutocomplete)
// and the "unknown value" hint — both keyed off where the caret actually is
// (caretIndex, kept in sync by the input's own onSelect, firing on every
// keyboard/mouse caret move, not just typing) — plus the main search
// input's own keydown handling, since the dropdown intercepts most keys
// while it's open.
export default function useFieldAutocomplete({
  leftoverText,
  commitLeftoverText,
  confirmedChips,
  handleRemoveQueryChip,
  isFilterPanelOpen,
  inputRef,
}) {
  const [caretIndex, setCaretIndex] = useState(0);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [autocompleteActiveIndex, setAutocompleteActiveIndex] = useState(0);
  // Remembers which exact token position the user last hit Escape on, so
  // the dropdown stays closed for that token until they move the caret
  // elsewhere — without this it would reopen on the very next re-render
  // (nothing else about the query/caret changed).
  const [dismissedTokenKey, setDismissedTokenKey] = useState(null);

  // activeToken/caretIndex are read against leftoverText (what the <input>
  // actually contains), not the full query — a raw DOM selectionStart is
  // only ever meaningful relative to whatever string the browser's own
  // input element currently holds.
  const activeToken = useMemo(
    () => findTokenAtCaret(leftoverText, caretIndex),
    [leftoverText, caretIndex],
  );
  const autocompleteSuggestions = useMemo(
    () =>
      activeToken && hasFixedVocabulary(activeToken.field)
        ? getFieldValueSuggestions(activeToken.field, activeToken.value)
        : [],
    [activeToken],
  );
  const activeTokenKey = activeToken
    ? `${activeToken.start}:${activeToken.field}`
    : null;
  const isAutocompleteOpen =
    isInputFocused &&
    !isFilterPanelOpen &&
    autocompleteSuggestions.length > 0 &&
    activeTokenKey !== dismissedTokenKey;

  useEffect(() => {
    setAutocompleteActiveIndex(0);
  }, [activeTokenKey]);

  // Inserts the picked suggestion's id in place of whatever partial value
  // was typed for the active token, with a trailing space so typing
  // continues straight into the next word instead of extending the value
  // that was just completed. The chosen id is always a real vocabulary
  // value, so this new token confirms into a pill on the very next render —
  // no explicit caret bookkeeping needed here, the browser's own default
  // (cursor at the end of whatever's left in the now-shorter <input>) is
  // already the right place to keep typing from.
  const applyAutocompleteSuggestion = (option) => {
    if (!activeToken || !option) return;
    const before = leftoverText.slice(0, activeToken.start);
    const after = leftoverText.slice(activeToken.end).replace(/^\s+/, "");
    commitLeftoverText(`${before}${activeToken.field}:${option.id} ${after}`);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (e) => {
    if (isAutocompleteOpen) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        setAutocompleteActiveIndex((prev) =>
          e.key === "ArrowDown"
            ? (prev + 1) % autocompleteSuggestions.length
            : (prev - 1 + autocompleteSuggestions.length) %
              autocompleteSuggestions.length,
        );
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        applyAutocompleteSuggestion(
          autocompleteSuggestions[autocompleteActiveIndex],
        );
      } else if (e.key === "Escape") {
        // Closes just the dropdown — stopPropagation keeps this from also
        // reaching the window-level Escape handler, which would otherwise
        // clear the whole query/close the page for the same keypress.
        e.stopPropagation();
        setDismissedTokenKey(activeTokenKey);
      }
      return;
    }

    // Backspace against an empty trailing input steps back into the chip
    // row instead of doing nothing — the same "delete the last tag"
    // affordance most chip/tag inputs give, so removing a just-confirmed
    // chip doesn't require reaching for its own small × button.
    if (
      e.key === "Backspace" &&
      leftoverText === "" &&
      confirmedChips.length > 0
    ) {
      e.preventDefault();
      handleRemoveQueryChip(confirmedChips[confirmedChips.length - 1]);
    }
  };

  return {
    caretIndex,
    setCaretIndex,
    isInputFocused,
    setIsInputFocused,
    autocompleteActiveIndex,
    setAutocompleteActiveIndex,
    activeToken,
    autocompleteSuggestions,
    isAutocompleteOpen,
    applyAutocompleteSuggestion,
    handleInputKeyDown,
  };
}
