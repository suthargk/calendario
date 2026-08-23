import { useEffect } from "react";

import { NL_CONVERT_DEBOUNCE_MS } from "../searchPageConstants";
import { translateNaturalLanguageQuery } from "../naturalLanguageSearch";

// After typing pauses, recognized phrases in the still-unconfirmed leftover
// text ("next week", "google meet", "with Amit", ...) rewrite themselves
// into the same field:value operator syntax a hand-typed chip uses —
// getConfirmedChips then pills them up on the very next render exactly like
// any other chip, no separate rendering path needed. Skipped while the
// field-value autocomplete dropdown is open — that's a different, higher-
// priority "still editing this token" signal, and firing both at once would
// show contradictory UI for the same word. Idempotent by construction (see
// translateNaturalLanguageQuery): once a phrase converts, the resulting
// tokens confirm into pills and leave the effect nothing left to re-match,
// so this can't loop.
export default function useNaturalLanguageConvert({
  leftoverText,
  isAutocompleteOpen,
  query,
  pushUndoSnapshot,
  isRestoringUndoRef,
  commitLeftoverText,
}) {
  useEffect(() => {
    if (!leftoverText.trim() || isAutocompleteOpen) return;

    const timer = setTimeout(() => {
      const result = translateNaturalLanguageQuery(leftoverText);
      if (
        result.matches.length > 0 &&
        result.query.trim() !== leftoverText.trim()
      ) {
        // Reuses the same undo-stack machinery a chip removal does — an
        // automatic rewrite the user didn't explicitly ask for needs the
        // same one-click way back if it guessed wrong, and
        // isRestoringUndoRef is exactly the signal that tells
        // useUndoHistory's length-based invalidation effect this particular
        // growth is not "new content typed", the same way it already
        // exempts handleUndoClear's own restore.
        pushUndoSnapshot(query, "nlConvert");
        isRestoringUndoRef.current = true;
        commitLeftoverText(result.query);
      }
    }, NL_CONVERT_DEBOUNCE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftoverText, isAutocompleteOpen]);
}
